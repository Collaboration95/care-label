import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { friendCardTitle } from '../names';
import { formatCheckInStamp, isRecentCheckIn, isSeededFriend, loadCheckInsMap } from '../store';
import type { Friend } from '../types';
import { SYMBOL_NAMES } from '../types';
import './friend.css';

interface ClotheslineScreenProps {
  friends: Friend[];
  scripted: boolean;
  justSavedId: string | null;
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
  scripted,
  justSavedId,
  onSelectFriend,
  onBack,
}: ClotheslineScreenProps) {
  const title = scripted ? "Jie Wen's clothesline" : 'Clothesline';
  const checkIns = loadCheckInsMap();
  const savedFriends = friends.filter((f) => !isSeededFriend(f.id));
  const seededFriends = friends.filter((f) => isSeededFriend(f.id));
  const savedRows = chunkIntoPairs(savedFriends);
  const seededRows = chunkIntoPairs(seededFriends);

  function renderTier(row: Friend[], rowIndex: number, isTopTier: boolean, keyPrefix: string) {
    return (
      <div
        key={`${keyPrefix}-${rowIndex}`}
        className={`pole-tier${isTopTier ? ' is-top' : ''}`}
      >
        {isTopTier && (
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
            const displayName = friendCardTitle(friend.label.owner);
            const isJustSaved = friend.id === justSavedId;
            const checkedInRecently = isRecentCheckIn(checkIns[friend.id]);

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
                  {isJustSaved && (
                    <span className="mini-tag-chip" data-testid="just-saved-chip">
                      Just saved
                    </span>
                  )}
                  <span className="mini-tag-name">{displayName}</span>
                  <span className="mini-tag-sym">
                    <WashIcon symbol={primarySym} size={20} />
                    <span>{SYMBOL_NAMES[primarySym]}</span>
                  </span>
                  <p className="mini-tag-pref">&ldquo;{friend.label.move}&rdquo;</p>
                  {checkedInRecently && (
                    <span
                      className="mini-tag-checkin"
                      data-testid="clothesline-checkin-mark"
                    >
                      {formatCheckInStamp(checkIns[friend.id] as number)}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <section
      className="screen screen-clothesline"
      aria-label={title}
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

      <h1 className="screen-headline" tabIndex={-1}>
        {title}
      </h1>

      {friends.length === 0 ? (
        <div className="clothesline-empty">
          <Peggy pose="idle" size={76} />
          <p className="voice">No tags hanging yet.</p>
        </div>
      ) : (
        <div className="pole-scene">
          {savedRows.map((row, idx) => renderTier(row, idx, idx === 0, 'saved'))}

          {seededRows.length > 0 && (
            <>
              <div className="clothesline-group-label" data-testid="example-tags-label">
                Example tags
              </div>
              {seededRows.map((row, idx) =>
                renderTier(row, idx + savedRows.length, savedRows.length === 0 && idx === 0, 'seeded'),
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
