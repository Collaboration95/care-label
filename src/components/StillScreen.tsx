import { useRef } from 'react';
import { Peggy } from '../art/Peggy';
import { HelpList } from './HelpList';
import { ModalPortal, useModalDialog } from './ModalContext';

export type StillMode = 'risk' | 'soft';

interface StillScreenProps {
  open: boolean;
  mode: StillMode;
  onBack: () => void;
  onTryAgain?: () => void;
  onJustVibes?: () => void;
}

export function StillScreen({
  open,
  mode,
  onBack,
  onTryAgain,
  onJustVibes,
}: StillScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useModalDialog({
    open,
    containerRef,
    initialFocusRef: headingRef,
    onClose: onBack,
  });

  const isSoft = mode === 'soft';

  return (
    <ModalPortal open={open}>
      <div
        ref={containerRef}
        className="still-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="still-screen-title"
        data-testid={isSoft ? 'soft-fail-screen' : 'still-screen'}
      >
        <div className="still-header-bar">
          <div className="still-title-group">
            <Peggy pose="still" size={68} />
            <h2
              id="still-screen-title"
              ref={headingRef}
              tabIndex={-1}
              className="still-heading"
            >
              {isSoft ? "Couldn't check that one." : 'Talk to someone now'}
            </h2>
          </div>
        </div>

        {isSoft && (
          <div className="btn-row still-soft-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={onTryAgain}
              data-testid="soft-try-again"
            >
              Try again
            </button>
            <button
              type="button"
              className="btn"
              onClick={onJustVibes}
              data-testid="soft-just-vibes"
            >
              Just vibes
            </button>
          </div>
        )}

        <HelpList />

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
      </div>
    </ModalPortal>
  );
}
