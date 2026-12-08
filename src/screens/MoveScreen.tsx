import { useEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { CareTag } from '../components/CareTag';
import { HeavySheet } from '../components/HeavySheet';
import { ModalPortal, useModalDialog } from '../components/ModalContext';
import { deriveAsk, friendLabelSheetTitle, friendRef } from '../names';
import { toShareableLabel } from '../share';
import {
  formatCheckInStamp,
  getAllFriends,
  getCheckInTimestamp,
  recordCheckIn,
} from '../store';
import type { Friend } from '../types';
import { FOOTER, SYMBOL_NAMES } from '../types';
import './friend.css';

interface MoveScreenProps {
  friend: Friend;
  canRemove?: boolean;
  onRemoveFriend: (friendId: string) => void;
  onOpenSafety: () => void;
  onBack: () => void;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatLocalIcsDate(d: Date): string {
  return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}T${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
}

function formatUtcIcsDate(d: Date): string {
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`;
}

export function buildCheckInIcs(now = new Date()): string {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14, 9, 0, 0);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 14, 9, 30, 0);
  const dateStamp = `${start.getFullYear()}${pad2(start.getMonth() + 1)}${pad2(start.getDate())}`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Care Label//Check-in Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:care-label-${dateStamp}-${now.getTime()}@carelabel.local`,
    `DTSTAMP:${formatUtcIcsDate(now)}`,
    `DTSTART:${formatLocalIcsDate(start)}`,
    `DTEND:${formatLocalIcsDate(end)}`,
    'SUMMARY:Check in with a friend',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];
  return lines.join('\r\n');
}

function triggerIcsDownload(content: string, filename: string) {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildBasketHref(): string {
  if (typeof window === 'undefined') return '/';
  const params = new URLSearchParams(window.location.search);
  const keep = new URLSearchParams();
  if (params.get('demo') === '1') keep.set('demo', '1');
  if (params.get('clean') === '1') keep.set('clean', '1');
  if (params.get('embed') === '1') keep.set('embed', '1');
  const qs = keep.toString();
  return qs ? `/?${qs}` : '/';
}

export function MoveScreen({
  friend,
  canRemove = true,
  onRemoveFriend,
  onOpenSafety,
  onBack,
}: MoveScreenProps) {
  const { label } = friend;
  const primarySym = label.mine[0] ?? 'listen';
  const initialReply = label.ask?.trim() || deriveAsk(label);

  const [reply, setReply] = useState(initialReply);
  const [checkedInAt, setCheckedInAt] = useState<number | undefined>(() =>
    getCheckInTimestamp(friend.id),
  );
  const [stampTick, setStampTick] = useState(0);
  const [reminderSaved, setReminderSaved] = useState(false);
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
    setReply(label.ask?.trim() || deriveAsk(label));
    setCheckedInAt(getCheckInTimestamp(friend.id));
    setReminderSaved(false);
    setHeavyOpen(false);
    setFullTagOpen(false);
  }, [friend.id, label.ask, label.move, label.jio, label.dont]);

  const waHref = `https://wa.me/?text=${encodeURIComponent(reply.trim() || initialReply)}`;
  const basketHref = buildBasketHref();
  const ownerRef = friendRef(label.owner);
  const sheetTitle = friendLabelSheetTitle(label.owner);
  const isSavedInStore = getAllFriends().some((f) => f.id === friend.id);
  const showRemove = canRemove && isSavedInStore;

  const dangerMarker = ' Danger now?';
  const markerIdx = FOOTER.indexOf(dangerMarker);
  const footerLead = markerIdx >= 0 ? FOOTER.slice(0, markerIdx) : FOOTER;
  const footerDanger = markerIdx >= 0 ? FOOTER.slice(markerIdx + 1) : 'Danger now? Call 995.';

  function handleCheckIn() {
    const ts = recordCheckIn(friend.id);
    setCheckedInAt(ts);
    setStampTick((n) => n + 1);
  }

  function handleSaveReminder() {
    const ics = buildCheckInIcs();
    triggerIcsDownload(ics, 'check-in-reminder.ics');
    setReminderSaved(true);
  }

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
        {showRemove && (
          <button
            type="button"
            className="remove-tag-btn"
            onClick={() => onRemoveFriend(friend.id)}
            data-testid="remove-tag-btn"
          >
            Remove from clothesline
          </button>
        )}
      </div>

      <h1 className="screen-headline" tabIndex={-1} data-testid="move-who">
        Ask {ownerRef}
      </h1>

      <div className="move-stack">
        <article className="card move-card" data-testid="move-card">
          <div className="move-card-head">
            <div className="move-sym-chip">
              <WashIcon symbol={primarySym} size={26} />
              <span className="move-sym-name">{SYMBOL_NAMES[primarySym]}</span>
            </div>
            {checkedInAt !== undefined && (
              <span
                key={stampTick}
                className="checkin-stamp"
                role="status"
                aria-live="polite"
                data-testid="checkin-stamp"
              >
                {formatCheckInStamp(checkedInAt)}
              </span>
            )}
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

        <div className="move-actions-stack">
          <a
            className="btn btn-primary btn-full"
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wa-btn"
          >
            Open WhatsApp
          </a>
          <button
            type="button"
            className={`btn btn-full${checkedInAt !== undefined ? ' btn-done' : ''}`}
            onClick={handleCheckIn}
            data-testid="checkin-btn"
          >
            {checkedInAt !== undefined ? 'Log another check-in' : 'I checked in'}
          </button>
          <button
            type="button"
            className={`btn btn-full${reminderSaved ? ' btn-done' : ''}`}
            onClick={handleSaveReminder}
            data-testid="remind-btn"
          >
            Add a calendar reminder
          </button>
        </div>
      </div>

      {reminderSaved && (
        <div className="payoff-peggy" data-testid="move-confirmation">
          <Peggy pose="nod" size={68} />
          <p className="voice" aria-live="polite" data-testid="move-voice">
            Open the calendar file to add your reminder.
          </p>
        </div>
      )}

      <div className="move-nudge-row">
        <a
          href={basketHref}
          className="make-own-link"
          data-testid="make-own-tag-link"
        >
          Make your own tag
        </a>
      </div>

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
                {sheetTitle}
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
