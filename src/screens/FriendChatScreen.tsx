import { CareTag } from '../components/CareTag';
import { DEMO_LABEL } from '../demo';
import { deriveAsk, friendRef, friendSaveTagText, isAnon } from '../names';
import { toShareableLabel } from '../share';
import type { CareLabel } from '../types';
import './friend.css';

interface FriendChatScreenProps {
  label: CareLabel;
  onBack: () => void;
  onReply: (label: CareLabel) => void;
  onSaveTag: (label: CareLabel) => void;
}

export function FriendChatScreen({
  label,
  onBack,
  onReply,
  onSaveTag,
}: FriendChatScreenProps) {
  const baseLabel = toShareableLabel(label);
  const shareableLabel = {
    ...baseLabel,
    owner: isAnon(baseLabel.owner) ? 'A friend' : baseLabel.owner.trim(),
  };
  const ownerRef = friendRef(shareableLabel.owner);
  const ownerSender = ownerRef.charAt(0).toUpperCase() + ownerRef.slice(1);
  const saveLabelText = friendSaveTagText(shareableLabel.owner);
  const suggestedReply = shareableLabel.ask?.trim() || deriveAsk(shareableLabel);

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

      <h1 className="screen-headline" tabIndex={-1}>
        Jie Wen&apos;s chat
      </h1>

      <div className="chat-frame" data-testid="friend-chat-frame">
        <div className="chat-body friend-chat-body">
          {shareableLabel.move === DEMO_LABEL.move && (
            <div className="chat-msg-in" data-testid="friend-chat-older-msg">
              <span className="chat-sender">{ownerSender}</span>
              <p className="chat-text">skip lunch today ya</p>
            </div>
          )}

          <div className="chat-tag-in">
            <div className="chat-tag-bubble">
              <CareTag label={shareableLabel} size="chat" />
            </div>
          </div>

          <div className="friend-reply-preview" data-testid="friend-chat-reply-preview">
            <span className="friend-reply-kicker">Suggested reply</span>
            <p className="chat-text">{suggestedReply}</p>
          </div>
        </div>
      </div>

      <div className="friend-chat-actions">
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => onReply(shareableLabel)}
          data-testid="reply-friend-btn"
        >
          Reply to {ownerRef}
        </button>
        <button
          type="button"
          className="btn btn-full"
          onClick={() => onSaveTag(shareableLabel)}
          data-testid="save-clothesline-btn"
        >
          {saveLabelText}
        </button>
      </div>
    </section>
  );
}
