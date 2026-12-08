import { useRef } from 'react';
import { Peggy } from '../art/Peggy';
import '../screens/friend.css';
import { HelpList } from './HelpList';
import { ModalPortal, useModalDialog } from './ModalContext';

export type StillMode = 'risk' | 'soft';

interface StillScreenProps {
  open: boolean;
  mode: StillMode;
  onBack: () => void;
  onTryAgain?: () => void;
  onJustVibes?: () => void;
  getReturnFocus?: () => HTMLElement | null;
}

export function StillScreen({
  open,
  mode,
  onBack,
  onTryAgain,
  onJustVibes,
  getReturnFocus,
}: StillScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastOpenModeRef = useRef<StillMode>(mode);
  if (open) {
    lastOpenModeRef.current = mode;
  }

  useModalDialog({
    open,
    containerRef,
    initialFocusRef: headingRef,
    getReturnFocus: () => {
      const fromProp = getReturnFocus?.() ?? null;
      if (fromProp) return fromProp;
      if (lastOpenModeRef.current === 'soft') {
        return (
          document.querySelector<HTMLElement>('.screen-stitch [data-testid="care-tag-heading"]') ??
          document.querySelector<HTMLElement>('.screen-stitch h1')
        );
      }
      return null;
    },
    onClose: onBack,
  });

  const isSoft = mode === 'soft';

  return (
    <ModalPortal open={open}>
      <div
        ref={containerRef}
        className={`still-overlay${isSoft ? ' still-overlay--soft' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="still-screen-title"
        data-testid={isSoft ? 'soft-fail-screen' : 'still-screen'}
      >
        <div className="still-header-bar">
          <div className="still-title-group">
            <Peggy pose="still" size={isSoft ? 56 : 68} />
            <h2
              id="still-screen-title"
              ref={headingRef}
              tabIndex={-1}
              className="still-heading"
            >
              {isSoft ? "The safety check didn't finish" : 'Talk to someone now'}
            </h2>
          </div>
        </div>

        <p className="still-sub" data-testid={isSoft ? 'still-soft-sub' : 'still-risk-sub'}>
          {isSoft
            ? 'Your tag is still private.'
            : 'Your draft is still here. Nothing has been shared.'}
        </p>

        {isSoft && (
          <div className="still-soft-stack">
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={onTryAgain}
              data-testid="soft-try-again"
            >
              Try again
            </button>
            <button
              type="button"
              className="btn btn-full"
              onClick={onBack}
              data-testid="still-back"
            >
              Back to my tag
            </button>
            {onJustVibes && (
              <button
                type="button"
                className="still-vibes-btn"
                onClick={onJustVibes}
                data-testid="soft-just-vibes"
              >
                Start with a ready-made tag
              </button>
            )}
          </div>
        )}

        {isSoft ? (
          <section className="still-support-section" aria-labelledby="still-support-heading">
            <h3 id="still-support-heading" className="still-support-heading">
              Support if you need it
            </h3>
            <HelpList />
          </section>
        ) : (
          <HelpList />
        )}

        {!isSoft && (
          <div className="still-foot-actions">
            <button
              type="button"
              className="still-back-btn"
              onClick={onBack}
              data-testid="still-back"
            >
              Back to draft
            </button>
          </div>
        )}
      </div>
    </ModalPortal>
  );
}
