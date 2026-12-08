import { CareTag } from '../components/CareTag';
import { toShareableLabel } from '../share';
import type { CareLabel } from '../types';

interface FriendChatScreenProps {
  label: CareLabel;
  onBack: () => void;
  onSaveTag: (label: CareLabel) => void;
}

export function FriendChatScreen({ label, onBack, onSaveTag }: FriendChatScreenProps) {
  const shareableLabel = toShareableLabel(label);
  const ownerDisplay = shareableLabel.owner.trim() || 'Kai';

  return (
    <section
      className="screen screen-friend-chat"
      aria-label="Jie Wen's chat"
      data-testid="screen-friend-chat"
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

      <h1 className="screen-headline">Jie Wen&apos;s chat</h1>

      <div className="chat-frame" data-testid="friend-chat-frame">
        <div className="chat-body friend-chat-body">
          <div className="chat-msg-in" data-testid="friend-chat-older-msg">
            <span className="chat-sender">{ownerDisplay}</span>
            <p className="chat-text">skip lunch today ya</p>
          </div>

          <div className="chat-tag-in">
            <div className="chat-tag-bubble">
              <CareTag label={shareableLabel} size="chat" />
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-primary btn-full"
        onClick={() => onSaveTag(shareableLabel)}
        data-testid="save-clothesline-btn"
      >
        Save {ownerDisplay}&apos;s tag +
      </button>
    </section>
  );
}
