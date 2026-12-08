import { useEffect } from 'react';
import { Peggy } from '../art/Peggy';
import { HelpList } from './HelpList';

interface SafetySheetProps {
  open: boolean;
  onClose: () => void;
}

export function SafetySheet({ open, onClose }: SafetySheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="still-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Talk to a person now"
      data-testid="safety-sheet"
    >
      <div className="still-top">
        <button
          type="button"
          className="plain-link-btn"
          onClick={onClose}
          data-testid="safety-close"
        >
          Close
        </button>
      </div>
      <div className="still-body">
        <div className="still-hero">
          <Peggy pose="still" size={108} />
          <p className="still-heading">Someone is here right now.</p>
        </div>
        <HelpList />
      </div>
    </div>
  );
}
