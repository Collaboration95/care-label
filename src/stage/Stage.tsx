import { useEffect, useState } from 'react';
import type { CareLabel } from '../types';
import { FriendChat } from './FriendChat';
import './Stage.css';

// Unscaled phone frame dimensions (px):
// 390×800 internal layout + 2.5px border on each side, plus 8px solid offset shadow.
const PHONE_W = 395;
const PHONE_H = 805;
const PHONE_SHADOW = 8;
const THREAD_GAP = 140;
// 28px Fredoka caption (~32px line height) + 12px gap above each phone.
const CAPTION_BLOCK_H = 44;

function computeScale(): number {
  if (typeof window === 'undefined') return 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const padY = Math.max(24, Math.min(40, Math.round(vh * 0.0315)));
  const padX = Math.max(32, Math.round(vw * 0.03));
  const availPhoneH = Math.max(320, vh - padY * 2 - CAPTION_BLOCK_H);
  const availPhonesW = Math.max(320, vw - padX * 2 - THREAD_GAP);
  const scaleH = availPhoneH / (PHONE_H + PHONE_SHADOW);
  const scaleW = availPhonesW / (PHONE_W * 2);
  return Math.max(0.35, Math.min(scaleH, scaleW));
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

  const scaledPhoneW = PHONE_W * scale;
  const scaledPhoneH = PHONE_H * scale;
  const scaledShadow = Math.round(PHONE_SHADOW * scale);
  const phoneSlotStyle = {
    width: `${scaledPhoneW.toFixed(2)}px`,
    height: `${scaledPhoneH.toFixed(2)}px`,
  };
  const phoneScalerStyle = {
    transform: `scale(${scale.toFixed(5)})`,
  };

  return (
    <div className="stage-root" data-testid="stage-root">
      <div className="stage-deck" style={{ paddingBottom: `${scaledShadow}px` }}>
        <section className="stage-col" aria-label="Kai · calm day">
          <h2 className="stage-caption">Kai · calm day</h2>
          <div className="stage-phone-slot" style={phoneSlotStyle}>
            <div className="stage-phone-scaler" style={phoneScalerStyle}>
              <div className="stage-phone stage-phone--left" data-testid="stage-left-phone">
                <iframe
                  key={iframeKey}
                  src="/?demo=1&clean=1&embed=1"
                  title="Kai's phone — Care Label"
                  className="stage-iframe"
                  data-testid="stage-left-iframe"
                />
              </div>
            </div>
          </div>
        </section>

        <div
          className="stage-thread"
          style={{ height: `${scaledPhoneH.toFixed(2)}px` }}
          aria-hidden="true"
        >
          <svg
            className="stage-thread-svg"
            width="140"
            height="28"
            viewBox="0 0 140 28"
            fill="none"
          >
            <line
              x1="10"
              y1="14"
              x2="130"
              y2="14"
              stroke="#B33024"
              strokeWidth="2.5"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
            <circle cx="9" cy="14" r="3.5" fill="#B33024" />
            <circle cx="131" cy="14" r="3.5" fill="#B33024" />
          </svg>
        </div>

        <section className="stage-col" aria-label="Jie Wen · next lunch">
          <h2 className="stage-caption">Jie Wen · next lunch</h2>
          <div className="stage-phone-slot" style={phoneSlotStyle}>
            <div className="stage-phone-scaler" style={phoneScalerStyle}>
              <div className="stage-phone stage-phone--right" data-testid="stage-right-phone">
                <FriendChat receivedLabel={receivedLabel} sendCount={sendCount} />
              </div>
            </div>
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
