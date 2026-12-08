import { useRef } from 'react';
import { Peggy } from '../art/Peggy';
import { HelpList } from './HelpList';
import { ModalPortal, useModalDialog } from './ModalContext';

interface SafetySheetProps {
  open: boolean;
  onClose: () => void;
}

export function SafetySheet({ open, onClose }: SafetySheetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useModalDialog({
    open,
    containerRef,
    initialFocusRef: headingRef,
    onClose,
  });

  return (
    <ModalPortal open={open}>
      <div
        ref={containerRef}
        className="still-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="safety-sheet-title"
        data-testid="safety-sheet"
      >
        <div className="still-header-bar">
          <div className="still-title-group">
            <Peggy pose="still" size={68} />
            <h2
              id="safety-sheet-title"
              ref={headingRef}
              tabIndex={-1}
              className="still-heading"
            >
              Talk to someone now
            </h2>
          </div>
          <button
            type="button"
            className="still-close-btn"
            onClick={onClose}
            aria-label="Close"
            data-testid="safety-close"
          >
            Close
          </button>
        </div>

        <HelpList />
      </div>
    </ModalPortal>
  );
}
