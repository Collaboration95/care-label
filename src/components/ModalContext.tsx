import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';

interface ModalContextValue {
  overlayRoot: HTMLDivElement | null;
  registerModal: (id: string) => void;
  unregisterModal: (id: string) => void;
  isTopModal: (id: string) => boolean;
  hasOpenModal: () => boolean;
}

export const ModalContext = createContext<ModalContextValue | null>(null);

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
  );
}

function isInsideInert(el: HTMLElement): boolean {
  let cur: HTMLElement | null = el;
  while (cur) {
    if (cur.inert) return true;
    cur = cur.parentElement;
  }
  return false;
}

interface UseModalDialogOptions {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  getReturnFocus?: () => HTMLElement | null;
  onClose?: () => void;
}

const DEFAULT_STACK_KEY = {};
interface ModalStackEntry {
  id: string;
  containerRef: RefObject<HTMLElement | null>;
  overlayRoot: HTMLDivElement | null;
}

const modalStacks = new WeakMap<object, ModalStackEntry[]>();

function getStack(overlayRoot: HTMLDivElement | null): ModalStackEntry[] {
  const key = overlayRoot ?? DEFAULT_STACK_KEY;
  let stack = modalStacks.get(key);
  if (!stack) {
    stack = [];
    modalStacks.set(key, stack);
  }
  return stack;
}

function getModalInertElements(entry: ModalStackEntry): HTMLElement[] {
  const dialogEl = entry.containerRef.current;
  if (!dialogEl) return [];
  const targets: HTMLElement[] = [dialogEl];
  const { overlayRoot } = entry;
  if (overlayRoot && overlayRoot.contains(dialogEl)) {
    let cur: HTMLElement | null = dialogEl;
    while (cur && cur.parentElement !== overlayRoot) {
      cur = cur.parentElement;
    }
    if (cur && cur !== dialogEl) {
      targets.push(cur);
    }
  }
  return targets;
}

function setElementsInert(elements: HTMLElement[], hidden: boolean): void {
  for (const el of elements) {
    el.inert = hidden;
    if (hidden) {
      el.setAttribute('aria-hidden', 'true');
    } else {
      el.removeAttribute('aria-hidden');
    }
  }
}

function syncModalStack(overlayRoot: HTMLDivElement | null): void {
  const stack = getStack(overlayRoot);
  const topIndex = stack.length - 1;
  for (let i = 0; i < stack.length; i++) {
    const isTop = i === topIndex;
    setElementsInert(getModalInertElements(stack[i]), !isTop);
  }
}

function pushModalEntry(entry: ModalStackEntry): void {
  const stack = getStack(entry.overlayRoot);
  const existingIdx = stack.findIndex((item) => item.id === entry.id);
  if (existingIdx !== -1) {
    stack.splice(existingIdx, 1);
  }
  stack.push(entry);
  syncModalStack(entry.overlayRoot);
}

function removeModalEntry(entry: ModalStackEntry): void {
  const stack = getStack(entry.overlayRoot);
  const idx = stack.findIndex((item) => item.id === entry.id);
  if (idx !== -1) {
    stack.splice(idx, 1);
  }
  setElementsInert(getModalInertElements(entry), false);
  syncModalStack(entry.overlayRoot);
}

export function useModalDialog({
  open,
  containerRef,
  initialFocusRef,
  getReturnFocus,
  onClose,
}: UseModalDialogOptions): HTMLDivElement | null {
  const ctx = useContext(ModalContext);
  const modalId = useId();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const getReturnFocusRef = useRef(getReturnFocus);
  getReturnFocusRef.current = getReturnFocus;

  useLayoutEffect(() => {
    if (!open) return;

    const overlayRoot = ctx?.overlayRoot ?? null;
    const entry: ModalStackEntry = { id: modalId, containerRef, overlayRoot };

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ctx?.registerModal(modalId);
    pushModalEntry(entry);

    const frame = window.requestAnimationFrame(() => {
      if (ctx && !ctx.isTopModal(modalId)) return;
      const target = initialFocusRef?.current;
      if (target) {
        target.focus({ preventScroll: true });
      } else if (containerRef.current) {
        const focusables = getFocusableElements(containerRef.current);
        (focusables[0] ?? containerRef.current).focus({ preventScroll: true });
      }
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (ctx && !ctx.isTopModal(modalId)) return;

      if (e.key === 'Escape' && onCloseRef.current) {
        e.preventDefault();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && containerRef.current) {
        const focusables = getFocusableElements(containerRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!active || !containerRef.current.contains(active) || !focusables.includes(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }

        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);

    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', onKeyDown);
      const wasTop = ctx ? ctx.isTopModal(modalId) : true;
      ctx?.unregisterModal(modalId);
      removeModalEntry(entry);

      if (!wasTop) return;

      const resolveTarget = (): HTMLElement | null => {
        const custom = getReturnFocusRef.current?.() ?? null;
        if (custom && custom.isConnected && !isInsideInert(custom)) {
          return custom;
        }
        const prev = previousFocusRef.current;
        if (prev && prev.isConnected && !isInsideInert(prev)) {
          return prev;
        }
        return null;
      };

      const initialTarget = resolveTarget();
      if (initialTarget) {
        initialTarget.focus({ preventScroll: true });
      }

      window.setTimeout(() => {
        const target = resolveTarget();
        if (!target || document.activeElement === target) return;
        const canRestore =
          !ctx?.hasOpenModal() ||
          (Boolean(target.closest('[role="dialog"]')) &&
            (!document.activeElement ||
              document.activeElement === document.body ||
              !document.activeElement.closest('[role="dialog"]')));
        if (canRestore) {
          target.focus({ preventScroll: true });
        }
      }, 0);
    };
  }, [open, ctx, modalId, containerRef, initialFocusRef]);

  return ctx?.overlayRoot ?? null;
}

export function ModalPortal({
  open,
  children,
}: {
  open: boolean;
  children: ReactNode;
}) {
  const ctx = useContext(ModalContext);
  if (!open) return null;
  if (ctx?.overlayRoot) {
    return createPortal(children, ctx.overlayRoot);
  }
  return <>{children}</>;
}
