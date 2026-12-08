import { useCallback, useEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { CareTag } from '../components/CareTag';
import { ModalPortal, useModalDialog } from '../components/ModalContext';
import { lastScrubCount } from '../llm';
import { deriveAsk } from '../names';
import { toShareableLabel } from '../share';
import type { CareLabel, CareSymbol, LoopIn } from '../types';
import { SYMBOL_NAMES } from '../types';

const ALL_SYMBOLS: CareSymbol[] = ['listen', 'sort', 'distract'];

// Track the last completed stitchRunId so coming back from preview doesn't replay the stitch.
let lastCompletedStitchRunId: number | null = null;

interface StitchScreenProps {
  label: CareLabel;
  stitchRunId: number;
  gating?: boolean;
  checking: boolean;
  onChange: (next: CareLabel) => void;
  onApprove: (label: CareLabel) => void;
  onBack: () => void;
  onEditDone?: (label: CareLabel) => void;
  ramble?: string;
}

export function StitchScreen({
  label,
  stitchRunId,
  gating = false,
  checking,
  onChange,
  onApprove,
  onBack,
  onEditDone,
  ramble,
}: StitchScreenProps) {
  const alreadyCompleted = !gating && lastCompletedStitchRunId === stitchRunId;
  const [stitching, setStitching] = useState(!gating && !alreadyCompleted);
  const [stitched, setStitched] = useState(alreadyCompleted);
  const [editing, setEditing] = useState(false);
  const [loopSkipped, setLoopSkipped] = useState(false);
  const [adultName, setAdultName] = useState(
    label.loopIn.kind === 'adult' ? label.loopIn.name : '',
  );
  const [askDraft, setAskDraft] = useState(() =>
    label.ask?.trim() ? label.ask : deriveAsk(label),
  );
  const [editHasMoreBelow, setEditHasMoreBelow] = useState(false);
  const stitchRunIdRef = useRef(stitchRunId);
  stitchRunIdRef.current = stitchRunId;
  const fallbackTimerRef = useRef<number | null>(null);
  const editSheetRef = useRef<HTMLElement>(null);
  const editBodyRef = useRef<HTMLDivElement>(null);
  const editFooterRef = useRef<HTMLDivElement>(null);
  const editHeadingRef = useRef<HTMLHeadingElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  const consentCheckRef = useRef<HTMLLabelElement>(null);
  const wasEditingRef = useRef(false);
  const prevLoopKindRef = useRef<LoopIn['kind']>(label.loopIn.kind);

  useModalDialog({
    open: editing,
    containerRef: editSheetRef,
    initialFocusRef: editHeadingRef,
    onClose: () => setEditing(false),
  });

  useEffect(() => {
    if (wasEditingRef.current && !editing) {
      window.setTimeout(() => {
        editBtnRef.current?.focus({ preventScroll: true });
      }, 0);
    }
    wasEditingRef.current = editing;
  }, [editing]);

  const updateEditScrollCue = useCallback(() => {
    const body = editBodyRef.current;
    const footer = editFooterRef.current;
    if (!body) {
      setEditHasMoreBelow(false);
      return;
    }
    const lastChild = body.lastElementChild as HTMLElement | null;
    if (lastChild && footer) {
      const lastRect = lastChild.getBoundingClientRect();
      const footerRect = footer.getBoundingClientRect();
      setEditHasMoreBelow(lastRect.bottom > footerRect.top + 2);
      return;
    }
    setEditHasMoreBelow(body.scrollHeight - body.scrollTop - body.clientHeight > 2);
  }, []);

  useEffect(() => {
    if (!editing) {
      setEditHasMoreBelow(false);
      return;
    }
    const rafId = window.requestAnimationFrame(updateEditScrollCue);
    window.addEventListener('resize', updateEditScrollCue);
    const body = editBodyRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined' && body
        ? new ResizeObserver(() => updateEditScrollCue())
        : null;
    if (ro && body) {
      ro.observe(body);
      if (body.lastElementChild) ro.observe(body.lastElementChild);
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateEditScrollCue);
      ro?.disconnect();
    };
  }, [editing, label.loopIn.kind, label.move, label.jio, updateEditScrollCue]);

  useEffect(() => {
    if (
      editing &&
      label.loopIn.kind !== 'none' &&
      prevLoopKindRef.current !== label.loopIn.kind
    ) {
      window.requestAnimationFrame(() => {
        consentCheckRef.current?.scrollIntoView({ block: 'nearest' });
        updateEditScrollCue();
      });
    }
    prevLoopKindRef.current = label.loopIn.kind;
  }, [editing, label.loopIn.kind, updateEditScrollCue]);

  const handleStitched = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    lastCompletedStitchRunId = stitchRunIdRef.current;
    setStitching(false);
    setStitched(true);
  }, []);

  useEffect(() => {
    setEditing(false);
    setLoopSkipped(false);
    setAdultName(label.loopIn.kind === 'adult' ? label.loopIn.name : '');

    if (gating) {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      setStitching(false);
      setStitched(false);
      return;
    }

    if (lastCompletedStitchRunId === stitchRunId) {
      setStitching(false);
      setStitched(true);
      const focusTimer = window.setTimeout(() => {
        editBtnRef.current?.focus();
      }, 0);
      return () => {
        window.clearTimeout(focusTimer);
      };
    }

    setStitching(true);
    setStitched(false);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    fallbackTimerRef.current = window.setTimeout(
      () => {
        handleStitched();
      },
      reduced ? 40 : 4200,
    );

    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stitchRunId, gating, handleStitched]);

  function openEdit() {
    setAskDraft(label.ask?.trim() ? label.ask : deriveAsk(label));
    setEditing(true);
  }

  function toggleSymbol(sym: CareSymbol) {
    const has = label.mine.includes(sym);
    let nextMine: CareSymbol[];
    if (has) {
      if (label.mine.length <= 1) return;
      nextMine = label.mine.filter((s) => s !== sym);
    } else if (label.mine.length < 2) {
      nextMine = [...label.mine, sym];
    } else {
      nextMine = [label.mine[1], sym];
    }
    onChange({ ...label, mine: nextMine });
  }

  function pickLoop(kind: 'counsellor' | 'mindline' | 'adult' | 'skip') {
    if (kind === 'skip') {
      setLoopSkipped(true);
      onChange({ ...label, loopIn: { kind: 'none' }, shareLoopIn: false });
      return;
    }

    setLoopSkipped(false);
    let nextLoop: LoopIn;
    if (label.loopIn.kind === kind) {
      nextLoop = { kind: 'none' };
      onChange({ ...label, loopIn: nextLoop, shareLoopIn: false });
      return;
    } else if (kind === 'adult') {
      nextLoop = { kind: 'adult', name: adultName };
    } else {
      nextLoop = { kind };
    }
    // Keep shareLoopIn unchecked until user explicitly opts in.
    onChange({
      ...label,
      loopIn: nextLoop,
      shareLoopIn: false,
    });
  }

  const isVibes = label.source === 'vibes';
  const headline = isVibes ? 'Ready-made tag' : 'Sound like you?';
  const previewLabel = toShareableLabel(label);
  const hasLoopChoice = label.loopIn.kind !== 'none';
  const showNamesNote = !gating && label.source === 'ramble' && lastScrubCount() > 0;
  const statusAnnouncement = gating
    ? 'Checking safety…'
    : stitched
      ? 'Tag ready to review.'
      : 'Stitching your tag';

  return (
    <section className="screen screen-stitch" aria-label="Stitch care label" data-testid="screen-stitch">
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="stitch-status"
      >
        {statusAnnouncement}
      </div>

      <div className="stitch-top-row">
        <button
          type="button"
          className="back-btn"
          disabled={gating}
          onClick={onBack}
          data-testid="back-btn"
        >
          ← Back
        </button>
        <div className="screen-head-inline stitch-head-inline">
          <Peggy pose="stitch" size={38} />
          {!gating && (
            <h1 className="screen-headline" tabIndex={-1}>
              {headline}
            </h1>
          )}
        </div>
      </div>

      {showNamesNote && (
        <p className="stitch-privacy-note" data-testid="names-scrubbed-note">
          Names stay on your phone.
        </p>
      )}

      <div className="care-tag-slot" data-stitched={stitched ? 'true' : 'false'}>
        <CareTag
          label={previewLabel}
          size="full"
          pending={gating}
          stitching={!gating && stitching}
          quick={!gating && isVibes}
          ramble={gating ? ramble : isVibes ? undefined : ramble}
          onStitched={handleStitched}
        />
      </div>

      <div className="stitch-loop-row" data-testid="stitch-loop-row">
        <div className="stitch-loop-head">
          <span className="stitch-loop-label">Who could a friend ask?</span>
          <span className="stitch-loop-opt">Optional</span>
        </div>
        <div
          className="stitch-loop-chips"
          role="group"
          aria-label="Who could a friend ask?"
        >
          <button
            type="button"
            className={`chip chip-compact${label.loopIn.kind === 'counsellor' ? ' is-picked' : ''}`}
            aria-pressed={label.loopIn.kind === 'counsellor'}
            disabled={!stitched}
            onClick={() => pickLoop('counsellor')}
            data-testid="stitch-loop-counsellor"
          >
            School counsellor
          </button>
          <button
            type="button"
            className={`chip chip-compact${label.loopIn.kind === 'mindline' ? ' is-picked' : ''}`}
            aria-pressed={label.loopIn.kind === 'mindline'}
            disabled={!stitched}
            onClick={() => pickLoop('mindline')}
            data-testid="stitch-loop-mindline"
          >
            mindline 1771
          </button>
          <button
            type="button"
            className={`chip chip-compact${label.loopIn.kind === 'adult' ? ' is-picked' : ''}`}
            aria-pressed={label.loopIn.kind === 'adult'}
            disabled={!stitched}
            onClick={() => pickLoop('adult')}
            data-testid="stitch-loop-adult"
          >
            A trusted adult
          </button>
        </div>

        <p className="stitch-loop-reassure" data-testid="stitch-loop-reassure">
          Choosing someone here won&apos;t contact them.
        </p>

        {hasLoopChoice && (
          <label
            className="consent-check consent-check-compact"
            data-testid="stitch-share-loopin-label"
          >
            <input
              type="checkbox"
              checked={Boolean(label.shareLoopIn)}
              onChange={(e) =>
                onChange({ ...label, shareLoopIn: e.target.checked })
              }
              data-testid="stitch-share-loopin-checkbox"
            />
            <span>Show this choice on my shared tag</span>
          </label>
        )}

        {label.loopIn.kind === 'adult' && (
          <input
            type="text"
            className="adult-input adult-input-compact"
            maxLength={40}
            value={adultName}
            onChange={(e) => {
              const next = e.target.value;
              setAdultName(next);
              onChange({ ...label, loopIn: { kind: 'adult', name: next } });
            }}
            placeholder="Name a trusted adult"
            aria-label="Name a trusted adult"
            data-testid="stitch-loop-adult-name"
          />
        )}
      </div>

      <div
        className="btn-row stitch-action-row"
        data-testid={stitched ? 'stitch-controls' : 'stitch-controls-pending'}
      >
        <button
          ref={editBtnRef}
          type="button"
          className="btn"
          disabled={!stitched}
          onClick={openEdit}
          data-testid="edit-toggle"
        >
          Edit
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!stitched || checking}
          onClick={() => onApprove(label)}
          data-testid="looks-right-btn"
        >
          {checking ? 'Checking…' : 'Preview my tag →'}
        </button>
      </div>

      <ModalPortal open={editing}>
        <div
          className="sheet-scrim"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditing(false);
          }}
        >
          <aside
            ref={editSheetRef}
            className="edit-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-sheet-title"
            data-testid="edit-panel"
          >
            <div className="heavy-head">
              <h2
                id="edit-sheet-title"
                ref={editHeadingRef}
                tabIndex={-1}
                className="heavy-title"
              >
                Edit tag
              </h2>
              <button
                type="button"
                className="sheet-close-btn"
                onClick={() => {
                  setEditing(false);
                  onEditDone?.(label);
                }}
                aria-label="Close"
                data-testid="edit-close"
              >
                ✕
              </button>
            </div>

            <div
              ref={editBodyRef}
              className="edit-sheet-body"
              onScroll={updateEditScrollCue}
            >
              <div className="edit-field">
                <label htmlFor="edit-owner">Name on tag</label>
                <input
                  id="edit-owner"
                  type="text"
                  maxLength={20}
                  value={label.owner}
                  placeholder="Me"
                  onChange={(e) => onChange({ ...label, owner: e.target.value })}
                  data-testid="edit-owner"
                />
              </div>

              <div className="edit-field">
                <span className="edit-field-label">Pick up to 2</span>
                <div className="sym-grid" role="group" aria-label="Toggle your care icons">
                  {ALL_SYMBOLS.map((sym) => {
                    const picked = label.mine.includes(sym);
                    return (
                      <button
                        key={sym}
                        type="button"
                        className={`sym-btn${picked ? ' is-mine' : ''}`}
                        aria-pressed={picked}
                        onClick={() => toggleSymbol(sym)}
                        data-testid={`sym-${sym}`}
                      >
                        <WashIcon symbol={sym} size={26} />
                        <span>{SYMBOL_NAMES[sym]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="edit-field">
                <label htmlFor="edit-move">What helps</label>
                <textarea
                  id="edit-move"
                  rows={1}
                  maxLength={120}
                  value={label.move}
                  onChange={(e) => onChange({ ...label, move: e.target.value })}
                  data-testid="edit-move"
                />
              </div>

              <div className="edit-field">
                <label htmlFor="edit-jio">Keep jio-ing me</label>
                <textarea
                  id="edit-jio"
                  rows={1}
                  maxLength={120}
                  value={label.jio}
                  onChange={(e) => onChange({ ...label, jio: e.target.value })}
                  data-testid="edit-jio"
                />
              </div>

              <div className="edit-field">
                <label htmlFor="edit-dont">Please don&apos;t</label>
                <input
                  id="edit-dont"
                  type="text"
                  maxLength={100}
                  value={label.dont}
                  onChange={(e) => onChange({ ...label, dont: e.target.value })}
                  data-testid="edit-dont"
                />
              </div>

              <div className="edit-field">
                <label htmlFor="edit-ask">You could ask</label>
                <input
                  id="edit-ask"
                  type="text"
                  maxLength={80}
                  value={askDraft}
                  placeholder={deriveAsk(label)}
                  onChange={(e) => {
                    const next = e.target.value;
                    setAskDraft(next);
                    onChange({ ...label, ask: next.trim() ? next : undefined });
                  }}
                  data-testid="edit-ask"
                />
              </div>

              <div className="edit-loop-section">
                <h3 className="edit-loop-heading">Who could a friend ask for help?</h3>
                <p className="edit-loop-helper">
                  Optional. Choosing someone here won&apos;t contact them.
                </p>
                <div
                  className="loop-chips"
                  role="group"
                  aria-label="Who could a friend ask for help?"
                >
                  <button
                    type="button"
                    className={`chip${label.loopIn.kind === 'counsellor' ? ' is-picked' : ''}`}
                    aria-pressed={label.loopIn.kind === 'counsellor'}
                    onClick={() => pickLoop('counsellor')}
                    data-testid="loop-counsellor"
                  >
                    School counsellor
                  </button>
                  <button
                    type="button"
                    className={`chip${label.loopIn.kind === 'mindline' ? ' is-picked' : ''}`}
                    aria-pressed={label.loopIn.kind === 'mindline'}
                    onClick={() => pickLoop('mindline')}
                    data-testid="loop-mindline"
                  >
                    mindline 1771
                  </button>
                  <button
                    type="button"
                    className={`chip${label.loopIn.kind === 'adult' ? ' is-picked' : ''}`}
                    aria-pressed={label.loopIn.kind === 'adult'}
                    onClick={() => pickLoop('adult')}
                    data-testid="loop-adult"
                  >
                    A trusted adult
                  </button>
                  <button
                    type="button"
                    className={`chip${loopSkipped && label.loopIn.kind === 'none' ? ' is-picked' : ''}`}
                    aria-pressed={loopSkipped && label.loopIn.kind === 'none'}
                    onClick={() => pickLoop('skip')}
                    data-testid="loop-skip"
                  >
                    Skip
                  </button>
                </div>

                {hasLoopChoice && (
                  <label
                    ref={consentCheckRef}
                    className="consent-check"
                    data-testid="share-loopin-label"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(label.shareLoopIn)}
                      onChange={(e) =>
                        onChange({ ...label, shareLoopIn: e.target.checked })
                      }
                      data-testid="share-loopin-checkbox"
                    />
                    <span>Show this choice on my shared tag</span>
                  </label>
                )}

                {label.loopIn.kind === 'adult' && (
                  <input
                    type="text"
                    className="adult-input"
                    maxLength={40}
                    value={adultName}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAdultName(next);
                      onChange({ ...label, loopIn: { kind: 'adult', name: next } });
                    }}
                    placeholder="Name a trusted adult"
                    aria-label="Name a trusted adult"
                    data-testid="loop-adult-name"
                  />
                )}
              </div>
            </div>

            <div
              ref={editFooterRef}
              className={`edit-sheet-footer${editHasMoreBelow ? ' has-more-below' : ''}`}
              data-testid="edit-footer"
            >
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => {
                  setEditing(false);
                  onEditDone?.(label);
                }}
                data-testid="edit-done"
              >
                Done
              </button>
            </div>
          </aside>
        </div>
      </ModalPortal>
    </section>
  );
}
