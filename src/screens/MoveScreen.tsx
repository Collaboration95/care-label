import { useEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { CareTag } from '../components/CareTag';
import { HeavySheet } from '../components/HeavySheet';
import { ModalPortal, useModalDialog } from '../components/ModalContext';
import { defaultAskForSymbol } from '../demo';
import { friendRef, possessive } from '../names';
import { toShareableLabel } from '../share';
import type { Friend } from '../types';
import { FOOTER, SYMBOL_NAMES } from '../types';
import './friend.css';

interface MoveScreenProps {
  friend: Friend;
  onToggleDidIt: (friendId: string) => void;
  onRemoveFriend: (friendId: string) => void;
  onOpenSafety: () => void;
  onBack: () => void;
}

export function MoveScreen({
  friend,
  onToggleDidIt,
  onRemoveFriend,
  onOpenSafety,
  onBack,
}: MoveScreenProps) {
  const { label } = friend;
  const primarySym = label.mine[0] ?? 'listen';
  const initialReply = label.ask?.trim() || defaultAskForSymbol(primarySym);

  const [reply, setReply] = useState(initialReply);
  const [heavyOpen, setHeavyOpen] = useState(false);
  const [fullTagOpen, setFullTagOpen] = useState(false);

  const heavyBtnRef = useRef<HTMLButtonElement>(null);
  const fullLabelBtnRef = useRef<HTMLButtonElement>(null);
  const fullTagSheetRef = useRef<HTMLElement>(null);
  const fullTagHeadingRef = useRef<HTMLHeadingElement>(null);

  useModalDialog({
    open: fullTagOpen,
    containerRef: fullTagSheetRef,
    initialFocusRef: fullTagHeadingRef,
    getReturnFocus: () => fullLabelBtnRef.current,
    onClose: () => setFullTagOpen(false),
  });

  useEffect(() => {
    setReply(label.ask?.trim() || defaultAskForSymbol(label.mine[0] ?? 'listen'));
    setHeavyOpen(false);
    setFullTagOpen(false);
  }, [friend.id, label.ask, label.mine]);

  const done = Boolean(friend.didIt);
  const waHref = `https://wa.me/?text=${encodeURIComponent(reply.trim() || initialReply)}`;
  const ownerRef = friendRef(label.owner);
  const ownerPossessive = possessive(label.owner);

  const dangerMarker = ' Danger now?';
  const markerIdx = FOOTER.indexOf(dangerMarker);
  const footerLead = markerIdx >= 0 ? FOOTER.slice(0, markerIdx) : FOOTER;
  const footerDanger = markerIdx >= 0 ? FOOTER.slice(markerIdx + 1) : 'Danger now? Call 995.';

  return (
    <section className="screen screen-move" aria-label="Move card" data-testid="screen-move">
      <div className="screen-top-bar">
        <button
          type="button"
          className="back-btn"
          onClick={onBack}
          data-testid="back-btn"
        >
          ← Back
        </button>
        <button
          type="button"
          className="remove-tag-btn"
          onClick={() => onRemoveFriend(friend.id)}
          data-testid="remove-tag-btn"
        >
          Remove
        </button>
      </div>

      <h1 className="screen-headline" data-testid="move-who">
        Ask {ownerRef}
      </h1>

      <div className="move-stack">
        <article className="card move-card" data-testid="move-card">
          <div className="move-sym-chip">
            <WashIcon symbol={primarySym} size={26} />
            <span className="move-sym-name">{SYMBOL_NAMES[primarySym]}</span>
          </div>

          <p className="move-quote">&ldquo;{label.move}&rdquo;</p>

          <div className="suggested-reply-box">
            <label htmlFor="suggested-reply" className="control-k">
              Suggested reply
            </label>
            <textarea
              id="suggested-reply"
              className="suggested-reply-input"
              rows={2}
              maxLength={160}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              data-testid="suggested-reply"
            />
          </div>

          <div className="move-links-row">
            <button
              ref={heavyBtnRef}
              type="button"
              className="heavy-link"
              aria-expanded={heavyOpen}
              onClick={() => setHeavyOpen(true)}
              data-testid="heavy-btn"
            >
              This feels heavy
            </button>
            <button
              ref={fullLabelBtnRef}
              type="button"
              className="full-label-link"
              aria-expanded={fullTagOpen}
              onClick={() => setFullTagOpen(true)}
              data-testid="full-label-btn"
            >
              Full label
            </button>
          </div>

          <div className="move-footer-box">
            <p className="safety-footer">
              <span>{footerLead}</span>
              <strong className="safety-footer-danger">{footerDanger}</strong>
            </p>
          </div>
        </article>

        <div className="btn-row move-actions">
          <a
            className="btn btn-primary"
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wa-btn"
          >
            Open WhatsApp
          </a>
          <button
            type="button"
            className={`btn${done ? ' btn-done' : ''}`}
            aria-pressed={done}
            onClick={() => onToggleDidIt(friend.id)}
            data-testid="did-it-btn"
          >
            I checked in
          </button>
        </div>
      </div>

      {done && (
        <div className="payoff-peggy" data-testid="move-confirmation">
          <Peggy pose="nod" size={76} />
          <p className="voice" aria-live="polite" data-testid="move-voice">
            Marked as checked in.
          </p>
        </div>
      )}

      <HeavySheet
        open={heavyOpen}
        label={label}
        onClose={() => setHeavyOpen(false)}
        onOpenSafety={onOpenSafety}
        getReturnFocus={() => heavyBtnRef.current}
      />

      <ModalPortal open={fullTagOpen}>
        <div
          className="sheet-scrim"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFullTagOpen(false);
          }}
        >
          <aside
            ref={fullTagSheetRef}
            className="full-tag-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="full-tag-title"
            data-testid="full-label-sheet"
          >
            <div className="heavy-head">
              <h2
                id="full-tag-title"
                ref={fullTagHeadingRef}
                tabIndex={-1}
                className="heavy-title"
              >
                {ownerPossessive} label
              </h2>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => setFullTagOpen(false)}
                aria-label="Close"
                data-testid="full-label-close"
              >
                ✕
              </button>
            </div>
            <div className="full-tag-scroll">
              <CareTag label={toShareableLabel(label)} size="full" />
            </div>
          </aside>
        </div>
      </ModalPortal>
    </section>
  );
}
