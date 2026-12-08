import { useRef } from 'react';
import { Peggy } from '../art/Peggy';
import '../screens/friend.css';
import { HelpList } from './HelpList';
import { ModalPortal, useModalDialog } from './ModalContext';

interface SafetySheetProps {
  open: boolean;
  onClose: () => void;
  getReturnFocus?: () => HTMLElement | null;
}

export function SafetySheet({ open, onClose, getReturnFocus }: SafetySheetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useModalDialog({
    open,
    containerRef,
    initialFocusRef: headingRef,
    getReturnFocus,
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

        <p className="still-sub" data-testid="safety-sub">
          Choose a call or a message.
        </p>

        <HelpList />
      </div>
    </ModalPortal>
  );
}
