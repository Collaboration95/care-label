import { useEffect, useState } from 'react';
import type { CareLabel } from '../types';
import { FriendChat } from './FriendChat';
import './Stage.css';

// Unscaled stage composition dimensions (px):
// Two phones (395×805 incl. 2.5px border) + 200px centre thread bridge + 44px captions + 8px solid shadow.
const STAGE_W = 990;
const STAGE_H = 857;
const MARGIN_X = 88;
const MARGIN_Y = 96;

function computeScale(): number {
  if (typeof window === 'undefined') return 1;
  const availW = Math.max(320, window.innerWidth - MARGIN_X);
  const availH = Math.max(320, window.innerHeight - MARGIN_Y);
  return Math.min(1, availW / STAGE_W, availH / STAGE_H);
}

function isCareLabel(value: unknown): value is CareLabel {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.owner === 'string' &&
    Array.isArray(v.mine) &&
    typeof v.move === 'string' &&
    typeof v.jio === 'string' &&
    typeof v.dont === 'string'
  );
}

export function Stage() {
  const [scale, setScale] = useState<number>(computeScale);
  const [iframeKey, setIframeKey] = useState(0);
  const [receivedLabel, setReceivedLabel] = useState<CareLabel | null>(null);
  const [sendCount, setSendCount] = useState(0);

  useEffect(() => {
    const onResize = () => setScale(computeScale());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as { type?: unknown; label?: unknown } | null;
      if (!data || data.type !== 'care-label:sent') return;
      if (!isCareLabel(data.label)) return;
      setReceivedLabel(data.label);
      setSendCount((n) => n + 1);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  function handleReplay() {
    setReceivedLabel(null);
    setSendCount(0);
    setIframeKey((k) => k + 1);
  }

  const deckStyle = scale >= 0.999 ? undefined : { transform: `scale(${scale.toFixed(4)})` };

  return (
    <div className="stage-root" data-testid="stage-root">
      <div className="stage-deck" style={deckStyle}>
        <section className="stage-col" aria-label="Kai · calm day">
          <h2 className="stage-caption">Kai · calm day</h2>
          <div className="stage-phone stage-phone--left" data-testid="stage-left-phone">
            <iframe
              key={iframeKey}
              src="/?demo=1&clean=1&embed=1"
              title="Kai's phone — Care Label"
              className="stage-iframe"
              data-testid="stage-left-iframe"
            />
          </div>
        </section>

        <div className="stage-thread" aria-hidden="true">
          <svg
            className="stage-thread-svg"
            width="200"
            height="28"
            viewBox="0 0 200 28"
            fill="none"
          >
            <line
              x1="6"
              y1="14"
              x2="194"
              y2="14"
              stroke="#B33024"
              strokeWidth="2.5"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
            <circle cx="5" cy="14" r="3.5" fill="#B33024" />
            <circle cx="195" cy="14" r="3.5" fill="#B33024" />
          </svg>
        </div>

        <section className="stage-col" aria-label="Jie Wen · next lunch">
          <h2 className="stage-caption">Jie Wen · next lunch</h2>
          <div className="stage-phone stage-phone--right" data-testid="stage-right-phone">
            <FriendChat receivedLabel={receivedLabel} sendCount={sendCount} />
          </div>
        </section>
      </div>

      <span className="stage-demo-label" data-testid="stage-demo-label">
        Dramatised demo
      </span>

      <button
        type="button"
        className="stage-replay-btn"
        onClick={handleReplay}
        data-testid="stage-replay-btn"
      >
        Replay
      </button>
    </div>
  );
}
