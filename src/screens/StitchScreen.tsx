import { useCallback, useEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { CareTag } from '../components/CareTag';
import type { CareLabel, CareSymbol, LoopIn } from '../types';
import { LOYALTY, SYMBOL_NAMES } from '../types';

const ALL_SYMBOLS: CareSymbol[] = ['listen', 'sort', 'distract'];

interface StitchScreenProps {
  label: CareLabel;
  stitchRunId: number;
  checking: boolean;
  onChange: (next: CareLabel) => void;
  onApprove: (label: CareLabel) => void;
}

export function StitchScreen({
  label,
  stitchRunId,
  checking,
  onChange,
  onApprove,
}: StitchScreenProps) {
  const [stitching, setStitching] = useState(true);
  const [stitched, setStitched] = useState(false);
  const [editing, setEditing] = useState(false);
  const [adultName, setAdultName] = useState(
    label.loopIn.kind === 'adult' ? label.loopIn.name : '',
  );
  const fallbackTimerRef = useRef<number | null>(null);

  const handleStitched = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    setStitching(false);
    setStitched(true);
  }, []);

  useEffect(() => {
    setStitching(true);
    setStitched(false);
    setEditing(false);

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    // Fallback ensures controls appear even when running against the stub CareTag that does not fire onStitched.
    fallbackTimerRef.current = window.setTimeout(
      () => {
        handleStitched();
      },
      reduced ? 40 : 5200,
    );

    return () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [stitchRunId, handleStitched]);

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

  function toggleLoop(kind: 'counsellor' | 'mindline' | 'adult') {
    let nextLoop: LoopIn;
    if (label.loopIn.kind === kind) {
      nextLoop = { kind: 'none' };
    } else if (kind === 'adult') {
      nextLoop = { kind: 'adult', name: adultName };
    } else {
      nextLoop = { kind };
    }
    onChange({ ...label, loopIn: nextLoop });
  }

  const voiceLine = label.source === 'vibes' ? 'Just vibes? Also valid.' : 'Stitched in your words.';

  return (
    <section className="screen screen-stitch" aria-label="Stitch care label" data-testid="screen-stitch">
      <div className="stitch-head">
        <div className="screen-head-inline">
          <Peggy pose="stitch" size={60} />
          <p className="voice">{voiceLine}</p>
        </div>
        {stitched && (
          <button
            type="button"
            className={`pill-btn${editing ? ' is-active' : ''}`}
            aria-expanded={editing}
            onClick={() => setEditing((prev) => !prev)}
            data-testid="edit-toggle"
          >
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </div>

      <div className="stitch-scroll">
        <div className="care-tag-slot" data-stitched={stitched ? 'true' : 'false'}>
          <CareTag
            label={label}
            size="full"
            stitching={stitching}
            onStitched={handleStitched}
          />
        </div>

        {stitched && (
          <div className="stitch-controls" data-testid="stitch-controls">
            <div className="control-block">
              <div className="control-head">
                <span className="control-k">Pick up to 2</span>
              </div>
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
                      <WashIcon symbol={sym} size={28} />
                      <span>{SYMBOL_NAMES[sym]}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {editing && (
              <div className="card edit-panel" data-testid="edit-panel">
                <div className="edit-field">
                  <label htmlFor="edit-move">What helps</label>
                  <textarea
                    id="edit-move"
                    rows={2}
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
                    rows={2}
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
              </div>
            )}

            <div className="control-block loop-block">
              <div className="control-head">
                <span className="control-k">Who I&apos;d want looped in</span>
              </div>
              <p className="loyalty-line">{LOYALTY}</p>
              <div className="loop-chips" role="group" aria-label="Who I would want looped in">
                <button
                  type="button"
                  className={`chip${label.loopIn.kind === 'counsellor' ? ' is-picked' : ''}`}
                  aria-pressed={label.loopIn.kind === 'counsellor'}
                  onClick={() => toggleLoop('counsellor')}
                  data-testid="loop-counsellor"
                >
                  School counsellor
                </button>
                <button
                  type="button"
                  className={`chip${label.loopIn.kind === 'mindline' ? ' is-picked' : ''}`}
                  aria-pressed={label.loopIn.kind === 'mindline'}
                  onClick={() => toggleLoop('mindline')}
                  data-testid="loop-mindline"
                >
                  mindline 1771
                </button>
                <button
                  type="button"
                  className={`chip${label.loopIn.kind === 'adult' ? ' is-picked' : ''}`}
                  aria-pressed={label.loopIn.kind === 'adult'}
                  onClick={() => toggleLoop('adult')}
                  data-testid="loop-adult"
                >
                  Trusted adult
                </button>
              </div>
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
                  placeholder="Name a trusted adult (optional)"
                  aria-label="Name a trusted adult"
                  data-testid="loop-adult-name"
                />
              )}
            </div>
          </div>
        )}
      </div>

      <div className="screen-cta">
        <button
          type="button"
          className="btn btn-primary btn-full"
          disabled={!stitched || checking}
          onClick={() => onApprove(label)}
          data-testid="looks-right-btn"
        >
          {checking ? 'Checking…' : 'Looks right →'}
        </button>
      </div>
    </section>
  );
}
