import { Peggy } from '../art/Peggy';
import { friendCareLabelTitle, friendRef } from '../names';
import type { CareLabel } from '../types';
import { CareTag } from './CareTag';

interface SharedTagViewProps {
  label: CareLabel;
  onAsk: () => void;
  onSave: () => void;
  onDismiss: () => void;
}

export function SharedTagView({ label, onAsk, onSave, onDismiss }: SharedTagViewProps) {
  const ownerRef = friendRef(label.owner);
  const heading = friendCareLabelTitle(label.owner);

  return (
    <section
      className="screen shared-view"
      aria-label="Shared care label"
      data-testid="shared-tag-view"
    >
      <div className="screen-head-inline">
        <Peggy pose="idle" size={56} />
        <h1 className="screen-headline" tabIndex={-1}>
          {heading}
        </h1>
      </div>
      <div className="shared-tag-wrap">
        <CareTag label={label} size="full" />
      </div>
      <div className="shared-actions">
        <button
          type="button"
          className="btn btn-primary btn-full"
          onClick={onAsk}
          data-testid="shared-ask-btn"
        >
          Ask {ownerRef} now
        </button>
        <button
          type="button"
          className="btn btn-full"
          onClick={onSave}
          data-testid="shared-save-btn"
        >
          Save to my clothesline
        </button>
        <button
          type="button"
          className="quiet-btn"
          onClick={onDismiss}
          data-testid="shared-dismiss-btn"
        >
          Make my own
        </button>
      </div>
    </section>
  );
}
