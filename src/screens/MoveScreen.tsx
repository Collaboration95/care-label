import { useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { HeavySheet } from '../components/HeavySheet';
import type { Friend } from '../types';
import { FOOTER, SYMBOL_NAMES } from '../types';

const DEFAULT_MOVE_OPTION = 'Want me to save you a seat again?';

interface MoveScreenProps {
  friend: Friend;
  onToggleDidIt: (friendId: string) => void;
  onOpenSafety: () => void;
}

export function MoveScreen({ friend, onToggleDidIt, onOpenSafety }: MoveScreenProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [heavyOpen, setHeavyOpen] = useState(false);

  const { label } = friend;
  const primarySym = label.mine[0] ?? 'listen';
  const done = Boolean(friend.didIt);
  const options = [DEFAULT_MOVE_OPTION, label.move];
  const chosenText = options[selectedIdx] ?? options[0];
  const waHref = `https://wa.me/?text=${encodeURIComponent(chosenText)}`;

  return (
    <section className="screen screen-move" aria-label="Move card" data-testid="screen-move">
      <div className="move-stack">
        <article className={`card move-card${done ? ' is-done' : ''}`} data-testid="move-card">
          <div className="move-head">
            <span className="move-who" data-testid="move-who">
              {label.owner}
              {friend.group ? ` · ${friend.group}` : ''}
            </span>
            {done && (
              <span className="done-stamp" data-testid="done-stamp">
                Acted on ✓
              </span>
            )}
          </div>

          <div className="move-sym-chip">
            <WashIcon symbol={primarySym} size={28} />
            <span className="move-sym-name">{SYMBOL_NAMES[primarySym]}</span>
          </div>

          <p className="move-quote">&ldquo;{label.move}&rdquo;</p>
          <p className="move-dont">Please don&apos;t: {label.dont}</p>

          <div className="your-move-box">
            <span className="control-k">Your move</span>
            <div className="move-picks" role="group" aria-label="Pick your move">
              {options.map((text, idx) => {
                const picked = selectedIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`move-pick${picked ? ' is-picked' : ''}`}
                    aria-pressed={picked}
                    onClick={() => setSelectedIdx(idx)}
                    data-testid={`move-opt-${idx}`}
                  >
                    &ldquo;{text}&rdquo;
                  </button>
                );
              })}
            </div>
          </div>

          <div className="move-heavy-row">
            <button
              type="button"
              className="heavy-link"
              aria-expanded={heavyOpen}
              onClick={() => setHeavyOpen(true)}
              data-testid="heavy-btn"
            >
              This feels heavy
            </button>
          </div>

          <div className="move-footer-box">
            <p className="safety-footer">{FOOTER}</p>
          </div>
        </article>

        <div className="btn-row move-actions">
          <a
            className="btn"
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="wa-btn"
          >
            WhatsApp ↗
          </a>
          <button
            type="button"
            className={`btn${done ? ' btn-done' : ' btn-primary'}`}
            onClick={() => onToggleDidIt(friend.id)}
            data-testid="did-it-btn"
          >
            {done ? 'Done · saved ✓' : 'Did it ✓'}
          </button>
        </div>
      </div>

      <div className="payoff-peggy">
        <Peggy pose={done ? 'nod' : 'idle'} size={86} />
        <p className="voice" aria-live="polite" data-testid="move-voice">
          {done ? 'Seat saved.' : 'Their move, tonight.'}
        </p>
      </div>

      <HeavySheet
        open={heavyOpen}
        label={label}
        onClose={() => setHeavyOpen(false)}
        onOpenSafety={onOpenSafety}
      />
    </section>
  );
}
