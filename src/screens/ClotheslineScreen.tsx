import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import type { Friend } from '../types';
import { SYMBOL_NAMES } from '../types';

interface ClotheslineScreenProps {
  friends: Friend[];
  onSelectFriend: (friend: Friend) => void;
  onBack: () => void;
}

function chunkIntoPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export function ClotheslineScreen({
  friends,
  onSelectFriend,
  onBack,
}: ClotheslineScreenProps) {
  const rows = chunkIntoPairs(friends);

  return (
    <section
      className="screen screen-clothesline"
      aria-label="Clothesline"
      data-testid="screen-clothesline"
    >
      <div className="screen-top-bar">
        <button
          type="button"
          className="back-btn"
          onClick={onBack}
          data-testid="back-btn"
        >
          ← Back
        </button>
      </div>

      <h1 className="screen-headline">Clothesline</h1>

      {rows.length === 0 ? (
        <div className="clothesline-empty">
          <Peggy pose="idle" size={76} />
          <p className="voice">No tags hanging yet.</p>
        </div>
      ) : (
        <div className="pole-scene">
          {rows.map((row, rowIndex) => (
            <div
              key={rowIndex}
              className={`pole-tier${rowIndex === 0 ? ' is-top' : ''}`}
            >
              {rowIndex === 0 && (
                <div className="pole-peggy" aria-hidden="true">
                  <Peggy pose="clip" size={72} />
                </div>
              )}
              <div
                className={`bamboo-pole${rowIndex % 2 === 1 ? ' tilt-alt' : ''}`}
                aria-hidden="true"
              >
                <span className="bamboo-node node-1" />
                <span className="bamboo-node node-2" />
              </div>
              <div className="hang-row">
                {row.map((friend, colIndex) => {
                  const primarySym = friend.label.mine[0] ?? 'listen';
                  return (
                    <button
                      key={friend.id}
                      type="button"
                      className={`hang-slot${(rowIndex + colIndex) % 2 === 0 ? ' tilt-left' : ' tilt-right'}`}
                      onClick={() => onSelectFriend(friend)}
                      data-testid={`clothesline-tag-${friend.id}`}
                    >
                      <span className="wood-peg" aria-hidden="true" />
                      <div className="mini-tag-card">
                        <span className="mini-tag-name">{friend.label.owner}</span>
                        <span className="mini-tag-sym">
                          <WashIcon symbol={primarySym} size={20} />
                          <span>{SYMBOL_NAMES[primarySym]}</span>
                        </span>
                        <p className="mini-tag-pref">&ldquo;{friend.label.move}&rdquo;</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
