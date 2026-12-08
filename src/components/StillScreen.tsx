import { Peggy } from '../art/Peggy';
import { HelpList } from './HelpList';

interface StillScreenProps {
  onBack: () => void;
}

export function StillScreen({ onBack }: StillScreenProps) {
  return (
    <section
      className="still-overlay"
      aria-label="Get a person"
      data-testid="still-screen"
    >
      <div className="still-top">
        <button
          type="button"
          className="plain-link-btn"
          onClick={onBack}
          data-testid="still-back"
        >
          ← Back
        </button>
      </div>
      <div className="still-body">
        <div className="still-hero">
          <Peggy pose="still" size={108} />
          <p className="still-heading">Let&apos;s get a person.</p>
        </div>
        <HelpList />
      </div>
    </section>
  );
}
