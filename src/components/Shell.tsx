import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Screen } from '../types';
import { ModalContext } from './ModalContext';

const STEPS: Screen[] = ['basket', 'stitch', 'swap', 'clothesline', 'move'];

interface ShellProps {
  screen: Screen;
  onOpenSafety: () => void;
  showDemoBadge: boolean;
  isStill?: boolean;
  hidePager?: boolean;
  children: ReactNode;
}

export function Shell({
  screen,
  onOpenSafety,
  showDemoBadge,
  isStill = false,
  hidePager = false,
  children,
}: ShellProps) {
  const phoneRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);
  const [overlayRoot, setOverlayRoot] = useState<HTMLDivElement | null>(null);
  const modalStackRef = useRef<string[]>([]);
  const [modalCount, setModalCount] = useState(0);

  useLayoutEffect(() => {
    const phoneEl = phoneRef.current;
    if (!phoneEl) return;

    if (isStill) {
      phoneEl.style.setProperty('--shell-footer-h', '0px');
      return;
    }

    const footerEl = footerRef.current;
    if (!footerEl) return;

    const updateHeight = () => {
      const h = Math.ceil(footerEl.getBoundingClientRect().height);
      if (h > 0) {
        phoneEl.style.setProperty('--shell-footer-h', `${h}px`);
      }
    };

    updateHeight();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateHeight);
    ro.observe(footerEl);
    return () => ro.disconnect();
  }, [isStill, hidePager]);

  const registerModal = useCallback((id: string) => {
    if (!modalStackRef.current.includes(id)) {
      modalStackRef.current = [...modalStackRef.current, id];
      if (contentRef.current) {
        contentRef.current.inert = true;
      }
      setModalCount(modalStackRef.current.length);
    }
  }, []);

  const unregisterModal = useCallback((id: string) => {
    modalStackRef.current = modalStackRef.current.filter((item) => item !== id);
    const nextCount = modalStackRef.current.length;
    if (nextCount === 0 && contentRef.current) {
      // Remove inert synchronously so focus restoration succeeds immediately.
      contentRef.current.inert = false;
    }
    setModalCount(nextCount);
  }, []);

  const isTopModal = useCallback((id: string) => {
    const stack = modalStackRef.current;
    return stack.length > 0 && stack[stack.length - 1] === id;
  }, []);

  const hasOpenModal = useCallback(() => {
    return modalStackRef.current.length > 0;
  }, []);

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.inert = modalCount > 0;
    }
  }, [modalCount]);

  const modalCtx = useMemo(
    () => ({
      overlayRoot,
      registerModal,
      unregisterModal,
      isTopModal,
      hasOpenModal,
    }),
    [overlayRoot, registerModal, unregisterModal, isTopModal, hasOpenModal],
  );

  const isEmbed =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('embed') === '1';

  return (
    <ModalContext.Provider value={modalCtx}>
      <div className={`page-stage${isEmbed ? ' is-embed' : ''}`}>
        <main ref={phoneRef} className={`phone${isStill ? ' is-still' : ''}`} data-testid="phone-shell">
          <div
            ref={contentRef}
            className="phone-content"
            aria-hidden={modalCount > 0 ? 'true' : undefined}
          >
            <header className="shell-header">
              <span className="wordmark">Care Label</span>
              {showDemoBadge && (
                <span className="demo-badge" data-testid="demo-badge">
                  demo
                </span>
              )}
            </header>

            <div className="phone-viewport">{children}</div>

            {!isStill && (
              <footer ref={footerRef} className="shell-footer">
                {!hidePager && (
                  <div className="progress-dots" aria-hidden="true">
                    {STEPS.map((step) => (
                      <span
                        key={step}
                        className={`dot${screen === step ? ' is-current' : ''}`}
                        data-testid={`dot-${step}`}
                      />
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  className="safety-link"
                  onClick={onOpenSafety}
                  data-testid="open-safety"
                >
                  talk to a person now
                </button>
              </footer>
            )}
          </div>

          <div ref={setOverlayRoot} className="phone-overlays" />
        </main>
      </div>
    </ModalContext.Provider>
  );
}
