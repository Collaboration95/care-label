import { useRef } from 'react';
import { friendRef } from '../names';
import '../screens/friend.css';
import type { CareLabel, LoopIn } from '../types';
import { ModalPortal, useModalDialog } from './ModalContext';

interface HeavySheetProps {
  open: boolean;
  label: CareLabel;
  onClose: () => void;
  onOpenSafety: () => void;
  getReturnFocus?: () => HTMLElement | null;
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

export function HeavySheet({
  open,
  label,
  onClose,
  onOpenSafety,
  getReturnFocus,
}: HeavySheetProps) {
  const containerRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useModalDialog({
    open,
    containerRef,
    initialFocusRef: headingRef,
    getReturnFocus:
      getReturnFocus ?? (() => document.querySelector<HTMLElement>('[data-testid="heavy-btn"]')),
    onClose,
  });

  const sharedContact = label.shareLoopIn ? formatSharedLoopIn(label.loopIn) : null;
  const ownerRef = friendRef(label.owner);
  const ownerSentence = ownerRef.charAt(0).toUpperCase() + ownerRef.slice(1);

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
          <div className="heavy-top-row">
            <a className="heavy-995-btn" href="tel:995" data-testid="heavy-995">
              Immediate danger? Call 995
            </a>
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

          <h2
            id="heavy-sheet-title"
            ref={headingRef}
            tabIndex={-1}
            className="heavy-title"
          >
            Worried about {ownerRef}?
          </h2>

          <div
            className="heavy-contact-box"
            data-testid={sharedContact ? 'heavy-loopin' : 'heavy-loopin-empty'}
          >
            {sharedContact ? (
              <>
                <p className="heavy-contact-main">
                  {ownerSentence} chose: {sharedContact}
                </p>
                <p className="heavy-contact-sub">
                  Ask {ownerRef} to reach out together.
                </p>
              </>
            ) : (
              <p className="heavy-contact-main">
                You can ask someone you trust for help.
              </p>
            )}
          </div>

          <div className="heavy-actions">
            <button
              type="button"
              className="btn btn-full"
              onClick={onOpenSafety}
              data-testid="heavy-to-safety"
            >
              See support options
            </button>
          </div>
        </aside>
      </div>
    </ModalPortal>
  );
}
