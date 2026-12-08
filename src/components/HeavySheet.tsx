import { useEffect } from 'react';
import type { CareLabel } from '../types';
import { FOOTER, LOYALTY } from '../types';

interface HeavySheetProps {
  open: boolean;
  label: CareLabel;
  onClose: () => void;
  onOpenSafety: () => void;
}

export function HeavySheet({ open, label, onClose, onOpenSafety }: HeavySheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const { loopIn } = label;

  return (
    <div
      className="sheet-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-testid="heavy-sheet"
    >
      <aside className="heavy-sheet" role="dialog" aria-modal="true" aria-label="Who they would want looped in">
        <div className="heavy-head">
          <div>
            <h2 className="heavy-title">Who I&apos;d want looped in</h2>
            <p className="heavy-loyalty">{LOYALTY}</p>
          </div>
          <button
            type="button"
            className="pill-btn heavy-close"
            onClick={onClose}
            aria-label="Close"
            data-testid="heavy-close"
          >
            ✕
          </button>
        </div>

        <div className="heavy-list">
          {loopIn.kind === 'counsellor' && (
            <div className="heavy-item is-picked" data-testid="heavy-loopin">
              <strong>School counsellor</strong>
              <span>Loop them in with {label.owner}</span>
            </div>
          )}
          {loopIn.kind === 'mindline' && (
            <a className="heavy-item is-picked" href="tel:1771" data-testid="heavy-loopin">
              <strong>mindline 1771</strong>
              <span>24/7 · WA 6669 1771</span>
            </a>
          )}
          {loopIn.kind === 'adult' && (
            <div className="heavy-item is-picked" data-testid="heavy-loopin">
              <strong>Trusted adult</strong>
              <span>{loopIn.name.trim() || 'Trusted adult they name'}</span>
            </div>
          )}
          {loopIn.kind === 'none' && (
            <div className="heavy-item" data-testid="heavy-loopin-empty">
              <strong>Not set on this tag</strong>
              <span>Ask {label.owner}, or reach out directly</span>
            </div>
          )}
          {loopIn.kind !== 'mindline' && (
            <a className="heavy-item" href="tel:1771">
              <strong>mindline 1771</strong>
              <span>24/7 · WA 6669 1771</span>
            </a>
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
            Talk to a person now →
          </button>
          <p className="safety-footer">{FOOTER}</p>
        </div>
      </aside>
    </div>
  );
}
