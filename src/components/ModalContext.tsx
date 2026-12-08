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

interface UseModalDialogOptions {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  onClose?: () => void;
}

export function useModalDialog({
  open,
  containerRef,
  initialFocusRef,
  onClose,
}: UseModalDialogOptions): HTMLDivElement | null {
  const ctx = useContext(ModalContext);
  const modalId = useId();
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useLayoutEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ctx?.registerModal(modalId);

    const frame = window.requestAnimationFrame(() => {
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
      ctx?.unregisterModal(modalId);

      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        window.setTimeout(() => {
          if (prev.isConnected && !ctx?.hasOpenModal()) {
            prev.focus({ preventScroll: true });
          }
        }, 0);
      }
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
