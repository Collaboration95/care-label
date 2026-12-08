import { Peggy } from '../art/Peggy';
import { CareTag } from '../components/CareTag';
import type { Friend } from '../types';

interface ClotheslineScreenProps {
  friends: Friend[];
  onSelectFriend: (friend: Friend) => void;
}

function chunkIntoPairs<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += 2) {
    rows.push(items.slice(i, i + 2));
  }
  return rows;
}

export function ClotheslineScreen({ friends, onSelectFriend }: ClotheslineScreenProps) {
  const rows = chunkIntoPairs(friends);

  return (
    <section
      className="screen screen-clothesline"
      aria-label="Clothesline"
      data-testid="screen-clothesline"
    >
      <p className="voice">Tap a friend&apos;s tag.</p>

      <div className="pole-scene">
        {rows.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className={`pole-tier${rowIndex === 0 ? ' is-top' : ''}`}
          >
            {rowIndex === 0 && (
              <div className="pole-peggy" aria-hidden="true">
                <Peggy pose="clip" size={74} />
              </div>
            )}
            <div className={`bamboo-pole${rowIndex % 2 === 1 ? ' tilt-alt' : ''}`} aria-hidden="true">
              <span className="bamboo-node node-1" />
              <span className="bamboo-node node-2" />
            </div>
            <div className="hang-row">
              {row.map((friend, colIndex) => (
                <button
                  key={friend.id}
                  type="button"
                  className={`hang-slot${(rowIndex + colIndex) % 2 === 0 ? ' tilt-left' : ' tilt-right'}`}
                  onClick={() => onSelectFriend(friend)}
                  data-testid={`clothesline-tag-${friend.id}`}
                >
                  <span className="wood-peg" aria-hidden="true" />
                  <div className="hang-tag-inner">
                    <CareTag label={friend.label} size="mini" />
                    {friend.group && <span className="hang-group">{friend.group}</span>}
                  </div>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
