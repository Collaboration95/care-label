import { useRef } from 'react';
import type { CareLabel, LoopIn } from '../types';
import { ModalPortal, useModalDialog } from './ModalContext';

interface HeavySheetProps {
  open: boolean;
  label: CareLabel;
  onClose: () => void;
  onOpenSafety: () => void;
}

function formatSharedLoopIn(loopIn: LoopIn): string | null {
  switch (loopIn.kind) {
    case 'counsellor':
      return 'School counsellor';
    case 'mindline':
      return 'mindline 1771';
    case 'adult':
      return loopIn.name.trim() || 'A trusted adult';
    case 'none':
    default:
      return null;
  }
}

export function HeavySheet({ open, label, onClose, onOpenSafety }: HeavySheetProps) {
  const containerRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useModalDialog({
    open,
    containerRef,
    initialFocusRef: headingRef,
    onClose,
  });

  const sharedContact = label.shareLoopIn ? formatSharedLoopIn(label.loopIn) : null;

  return (
    <ModalPortal open={open}>
      <div
        className="sheet-scrim"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        data-testid="heavy-sheet"
      >
        <aside
          ref={containerRef}
          className="heavy-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby="heavy-sheet-title"
        >
          <div className="heavy-head">
            <h2
              id="heavy-sheet-title"
              ref={headingRef}
              tabIndex={-1}
              className="heavy-title"
            >
              Worried about {label.owner}?
            </h2>
            <button
              type="button"
              className="sheet-close-btn"
              onClick={onClose}
              aria-label="Close"
              data-testid="heavy-close"
            >
              ✕
            </button>
          </div>

          <div className="heavy-contact-box" data-testid={sharedContact ? 'heavy-loopin' : 'heavy-loopin-empty'}>
            {sharedContact ? (
              <>
                <p className="heavy-contact-main">
                  {label.owner} chose: {sharedContact}
                </p>
                <p className="heavy-contact-sub">
                  Ask {label.owner} to reach out together.
                </p>
              </>
            ) : (
              <p className="heavy-contact-main">
                {label.owner} hasn&apos;t shared a contact.
              </p>
            )}
          </div>

          <div className="heavy-actions">
            <button
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => {
                onClose();
                onOpenSafety();
              }}
              data-testid="heavy-to-safety"
            >
              Talk to someone now
            </button>
            <a className="heavy-danger-line" href="tel:995">
              Danger now? Call 995.
            </a>
          </div>
        </aside>
      </div>
    </ModalPortal>
  );
}
