import { useCallback, useEffect, useRef, useState } from 'react';
import type { CareLabel } from '../types';
import { FriendChat, resolveAsk } from './FriendChat';
import './Stage.css';

// Unscaled phone frame dimensions (px):
// 390×800 internal layout + 2.5px border on each side, plus 8px solid offset shadow.
const PHONE_W = 395;
const PHONE_H = 805;
const PHONE_SHADOW = 8;
const THREAD_GAP = 140;
// Caption (~30px line height) + 12px gap above each phone.
const CAPTION_BLOCK_H = 42;
// Focus emphasis multipliers (pure CSS transform — zero layout jumps).
const FOCUS_UP = 1.25;
const FOCUS_DOWN = 0.8;
const DIM_OPACITY = 0.6;
// Shift multipliers relative to base scaled phone width W.
const SHIFT_IN_RATIO = 0.24;
const SHIFT_OUT_RATIO = 0.16;
// Thread SVG dot-to-dot span inside the 140px viewBox (x=9..131 -> 122px).
const THREAD_SPAN = 124;

const POLL_MS = 250;
const HEAVY_RAMBLE =
  'honestly sian until want to die lah, everyone better off without me';

type OwnerScreen = 'basket' | 'stitch' | 'swap' | 'still';
type FocusState = 'idle' | 'stitch' | 'handoff';

function readIsLive(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('live') === '1';
}

function computePayoffHeight(vh: number): number {
  return vh <= 920 ? 84 : 98;
}

function computeLayoutMetrics(): { scale: number; payoffH: number } {
  if (typeof window === 'undefined') {
    return { scale: 0.9, payoffH: 98 };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const payoffH = computePayoffHeight(vh);
  const padY = Math.max(12, Math.min(20, Math.round(vh * 0.015)));
  const padX = Math.max(32, Math.round(vw * 0.03));

  // Reserve vertical headroom so the focused phone (1.25×) + caption + shadow
  // never crops at the top or collides with the payoff band at 1920×1080 or 1440×900.
  const arenaH = Math.max(360, vh - payoffH);
  const availFocusedPhoneH = Math.max(320, arenaH - padY * 2 - CAPTION_BLOCK_H);
  const scaleH = availFocusedPhoneH / (FOCUS_UP * (PHONE_H + PHONE_SHADOW));

  // Reserve horizontal headroom for focused (1.25×) + dimmed (0.8×) + thread gap.
  const availPhonesW = Math.max(320, vw - padX * 2 - THREAD_GAP);
  const scaleW = availPhonesW / (PHONE_W * (FOCUS_UP + FOCUS_DOWN));

  return {
    scale: Math.max(0.35, Math.min(scaleH, scaleW)),
    payoffH,
  };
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
  const [isLive] = useState<boolean>(readIsLive);
  const [metrics, setMetrics] = useState(computeLayoutMetrics);
  const [iframeKey, setIframeKey] = useState(0);
  const [safetyDemo, setSafetyDemo] = useState(false);
  const [receivedLabel, setReceivedLabel] = useState<CareLabel | null>(null);
  const [sendCount, setSendCount] = useState(0);
  const [threadRunning, setThreadRunning] = useState(false);
  const [payoffVisible, setPayoffVisible] = useState(false);
  const [ownerScreen, setOwnerScreen] = useState<OwnerScreen>('basket');
  const [handoff, setHandoff] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pendingSafetyRunRef = useRef<number>(0);
  const safetyTimersRef = useRef<number[]>([]);

  const clearSafetyTimers = useCallback(() => {
    for (const id of safetyTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    safetyTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      pendingSafetyRunRef.current = 0;
      clearSafetyTimers();
    };
  }, [clearSafetyTimers]);

  useEffect(() => {
    const onResize = () => setMetrics(computeLayoutMetrics());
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
      setPayoffVisible(false);
      setHandoff(true);
      setSendCount((n) => n + 1);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    const poll = () => {
      const iframe = iframeRef.current;
      if (!iframe) return;
      let doc: Document | null = null;
      try {
        doc = iframe.contentDocument;
      } catch {
        return;
      }
      if (!doc || !doc.body) return;

      if (doc.querySelector('[data-testid="still-screen"], [data-testid="soft-fail-screen"]')) {
        setOwnerScreen('still');
        setHandoff(false);
        return;
      }

      if (
        doc.querySelector(
          '[data-testid="stitch-controls"], [data-testid="stitch-controls-pending"], .care-tag-slot',
        )
      ) {
        setOwnerScreen('stitch');
        setHandoff(false);
        return;
      }

      if (doc.querySelector('[data-testid="screen-swap"]')) {
        setOwnerScreen('swap');
        return;
      }

      setOwnerScreen('basket');
      setHandoff(false);
    };

    poll();
    const id = window.setInterval(poll, POLL_MS);
    return () => window.clearInterval(id);
  }, [iframeKey]);

  useEffect(() => {
    if (sendCount === 0) {
      setThreadRunning(false);
      return;
    }
    setThreadRunning(true);
    const id = window.setTimeout(() => setThreadRunning(false), 820);
    return () => window.clearTimeout(id);
  }, [sendCount]);

  const handleReplyLanded = useCallback((landed: boolean) => {
    setPayoffVisible(landed);
  }, []);

  const handleIframeLoad = useCallback(() => {
    const runId = pendingSafetyRunRef.current;
    if (!runId) return;

    clearSafetyTimers();
    const startedAt = Date.now();

    const tryInject = () => {
      if (pendingSafetyRunRef.current !== runId) {
        clearSafetyTimers();
        return;
      }

      const iframe = iframeRef.current;
      if (!iframe) return;
      let doc: Document | null = null;
      let win: (Window & typeof globalThis) | null = null;
      try {
        doc = iframe.contentDocument;
        win = iframe.contentWindow as (Window & typeof globalThis) | null;
      } catch {
        return;
      }
      if (!doc || !win) return;

      const textarea =
        doc.querySelector<HTMLTextAreaElement>('[data-testid="ramble-input"]') ??
        doc.querySelector<HTMLTextAreaElement>('textarea');
      const stitchBtn =
        doc.querySelector<HTMLButtonElement>('[data-testid="stitch-btn"]') ??
        doc.querySelector<HTMLButtonElement>('form button[type="submit"]');

      if (!textarea || !stitchBtn) {
        if (Date.now() - startedAt > 5000) {
          pendingSafetyRunRef.current = 0;
          clearSafetyTimers();
        }
        return;
      }

      pendingSafetyRunRef.current = 0;
      clearSafetyTimers();

      const proto = win.HTMLTextAreaElement?.prototype;
      const valueSetter = proto
        ? Object.getOwnPropertyDescriptor(proto, 'value')?.set
        : undefined;
      if (valueSetter) {
        valueSetter.call(textarea, HEAVY_RAMBLE);
      } else {
        textarea.value = HEAVY_RAMBLE;
      }
      textarea.dispatchEvent(new win.Event('input', { bubbles: true }));
      textarea.dispatchEvent(new win.Event('change', { bubbles: true }));

      const clickTimer = window.setTimeout(() => {
        if (iframeRef.current !== iframe) return;
        const btn =
          doc?.querySelector<HTMLButtonElement>('[data-testid="stitch-btn"]') ??
          doc?.querySelector<HTMLButtonElement>('form button[type="submit"]');
        btn?.click();
      }, 120);
      safetyTimersRef.current.push(clickTimer);
    };

    tryInject();
    if (pendingSafetyRunRef.current === runId) {
      const intervalId = window.setInterval(tryInject, 50);
      safetyTimersRef.current.push(intervalId);
    }
  }, [clearSafetyTimers]);

  function handleReplay() {
    pendingSafetyRunRef.current = 0;
    clearSafetyTimers();
    setSafetyDemo(false);
    setReceivedLabel(null);
    setSendCount(0);
    setThreadRunning(false);
    setPayoffVisible(false);
    setOwnerScreen('basket');
    setHandoff(false);
    setIframeKey((k) => k + 1);
  }

  function handleSafetyGate() {
    clearSafetyTimers();
    const nextRunId = Date.now();
    pendingSafetyRunRef.current = nextRunId;
    setSafetyDemo(true);
    setReceivedLabel(null);
    setSendCount(0);
    setThreadRunning(false);
    setPayoffVisible(false);
    setOwnerScreen('basket');
    setHandoff(false);
    setIframeKey((k) => k + 1);
  }

  const leftIframeSrc =
    safetyDemo || !isLive ? '/?demo=1&clean=1&embed=1' : '/?clean=1&embed=1';
  const resolvedAsk = resolveAsk(receivedLabel);

  const focusState: FocusState = handoff
    ? 'handoff'
    : ownerScreen === 'stitch' || ownerScreen === 'swap'
      ? 'stitch'
      : 'idle';

  const { scale, payoffH } = metrics;
  const scaledPhoneW = PHONE_W * scale;
  const scaledPhoneH = PHONE_H * scale;
  const scaledShadow = Math.round(PHONE_SHADOW * scale);

  const leftFactor =
    focusState === 'stitch' ? FOCUS_UP : focusState === 'handoff' ? FOCUS_DOWN : 1;
  const rightFactor =
    focusState === 'handoff' ? FOCUS_UP : focusState === 'stitch' ? FOCUS_DOWN : 1;

  const shiftIn = scaledPhoneW * SHIFT_IN_RATIO;
  const shiftOut = scaledPhoneW * SHIFT_OUT_RATIO;

  const leftTx =
    focusState === 'stitch' ? shiftIn : focusState === 'handoff' ? -shiftOut : 0;
  const rightTx =
    focusState === 'handoff' ? -shiftIn : focusState === 'stitch' ? shiftOut : 0;

  const leftOpacity = focusState === 'handoff' ? DIM_OPACITY : 1;
  const rightOpacity = focusState === 'stitch' ? DIM_OPACITY : 1;

  const leftCaptionDy = -((leftFactor - 1) * scaledPhoneH) / 2;
  const rightCaptionDy = -((rightFactor - 1) * scaledPhoneH) / 2;

  // Keep the red connecting thread centred in the live gap between the two phone bezels.
  const leftRightEdge =
    -THREAD_GAP / 2 - scaledPhoneW / 2 + leftTx + (leftFactor * scaledPhoneW) / 2;
  const rightLeftEdge =
    THREAD_GAP / 2 + scaledPhoneW / 2 + rightTx - (rightFactor * scaledPhoneW) / 2;
  const liveGap = Math.max(40, rightLeftEdge - leftRightEdge);
  const threadTx = (leftRightEdge + rightLeftEdge) / 2;
  const threadScale = Math.min(1, Math.max(0.5, (liveGap - 16) / THREAD_SPAN));
  const threadOpacity =
    ownerScreen === 'still' ? 0.25 : focusState === 'stitch' ? 0.45 : 1;

  const phoneSlotStyle = {
    width: `${scaledPhoneW.toFixed(2)}px`,
    height: `${scaledPhoneH.toFixed(2)}px`,
  };
  const leftColStyle = {
    transform: `translate3d(${leftTx.toFixed(2)}px, 0, 0)`,
    opacity: leftOpacity,
    zIndex: focusState === 'stitch' ? 2 : 1,
  };
  const rightColStyle = {
    transform: `translate3d(${rightTx.toFixed(2)}px, 0, 0)`,
    opacity: rightOpacity,
    zIndex: focusState === 'handoff' ? 2 : 1,
  };
  const leftCaptionStyle = {
    transform: `translate3d(0, ${leftCaptionDy.toFixed(2)}px, 0)`,
  };
  const rightCaptionStyle = {
    transform: `translate3d(0, ${rightCaptionDy.toFixed(2)}px, 0)`,
  };
  const leftScalerStyle = {
    transform: `translate(-50%, -50%) scale(${(scale * leftFactor).toFixed(5)})`,
  };
  const rightScalerStyle = {
    transform: `translate(-50%, -50%) scale(${(scale * rightFactor).toFixed(5)})`,
  };
  const threadStyle = {
    height: `${scaledPhoneH.toFixed(2)}px`,
    transform: `translate3d(${threadTx.toFixed(2)}px, 0, 0) scale(${threadScale.toFixed(4)})`,
    opacity: threadOpacity,
  };

  return (
    <div className="stage-root" data-testid="stage-root" data-focus={focusState}>
      <div className="stage-layout">
        <div className="stage-arena">
          <div className="stage-deck" style={{ paddingBottom: `${scaledShadow}px` }}>
            <section
              className="stage-col"
              style={leftColStyle}
              data-emphasis={
                focusState === 'stitch' ? 'up' : focusState === 'handoff' ? 'down' : 'normal'
              }
              aria-label="Kai · calm day"
            >
              <h2 className="stage-caption" style={leftCaptionStyle}>
                Kai · calm day
              </h2>
              <div className="stage-phone-slot" style={phoneSlotStyle}>
                <div className="stage-phone-scaler" style={leftScalerStyle}>
                  <div className="stage-phone stage-phone--left" data-testid="stage-left-phone">
                    <iframe
                      ref={iframeRef}
                      key={iframeKey}
                      src={leftIframeSrc}
                      onLoad={handleIframeLoad}
                      title="Kai's phone — Care Label"
                      className="stage-iframe"
                      data-testid="stage-left-iframe"
                    />
                  </div>
                </div>
              </div>
            </section>

            <div className="stage-thread" style={threadStyle} aria-hidden="true">
              <svg
                className="stage-thread-svg"
                width="140"
                height="28"
                viewBox="0 0 140 28"
                fill="none"
              >
                <line
                  key={`thread-${sendCount}`}
                  className={
                    threadRunning
                      ? 'stage-thread-line stage-thread-line--running'
                      : 'stage-thread-line'
                  }
                  x1="10"
                  y1="14"
                  x2="130"
                  y2="14"
                  stroke="#B33024"
                  strokeWidth="2.5"
                  strokeDasharray="8 6"
                  strokeLinecap="round"
                  data-testid="stage-thread-line"
                  data-running={threadRunning ? 'true' : 'false'}
                />
                <circle cx="9" cy="14" r="3.5" fill="#B33024" />
                <circle cx="131" cy="14" r="3.5" fill="#B33024" />
              </svg>
            </div>

            <section
              className="stage-col"
              style={rightColStyle}
              data-emphasis={
                focusState === 'handoff' ? 'up' : focusState === 'stitch' ? 'down' : 'normal'
              }
              aria-label="Jie Wen · next lunch"
            >
              <h2 className="stage-caption" style={rightCaptionStyle}>
                Jie Wen · next lunch
              </h2>
              <div className="stage-phone-slot" style={phoneSlotStyle}>
                <div className="stage-phone-scaler" style={rightScalerStyle}>
                  <div className="stage-phone stage-phone--right" data-testid="stage-right-phone">
                    <FriendChat
                      receivedLabel={receivedLabel}
                      sendCount={sendCount}
                      onReplyLanded={handleReplyLanded}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        <div
          className="stage-payoff-slot"
          style={{ height: `${payoffH}px` }}
          aria-live="polite"
        >
          {payoffVisible && (
            <figure
              key={`payoff-${sendCount}`}
              className="stage-payoff"
              data-testid="stage-payoff"
            >
              <blockquote className="stage-payoff-quote" data-testid="stage-payoff-quote">
                &ldquo;{resolvedAsk}&rdquo;
              </blockquote>
              <svg
                className="stage-payoff-stitch"
                width="132"
                height="10"
                viewBox="0 0 132 10"
                fill="none"
                aria-hidden="true"
              >
                <line
                  x1="4"
                  y1="5"
                  x2="128"
                  y2="5"
                  stroke="#B33024"
                  strokeWidth="3"
                  strokeDasharray="10 7"
                  strokeLinecap="round"
                />
              </svg>
            </figure>
          )}
        </div>
      </div>

      <div className="stage-corner-left">
        <span className="stage-demo-label" data-testid="stage-demo-label">
          Dramatised demo
        </span>
        <span className="stage-mode-sep" aria-hidden="true">
          ·
        </span>
        <span className="stage-mode-label" data-testid="stage-mode-label">
          {isLive ? 'Live AI' : 'Scripted'}
        </span>
      </div>

      <div className="stage-corner-right">
        <button
          type="button"
          className="stage-corner-btn"
          onClick={handleSafetyGate}
          data-testid="stage-safety-gate-btn"
        >
          Safety gate
        </button>
        <span className="stage-mode-sep" aria-hidden="true">
          ·
        </span>
        <button
          type="button"
          className="stage-corner-btn stage-replay-btn"
          onClick={handleReplay}
          data-testid="stage-replay-btn"
        >
          Replay
        </button>
      </div>
    </div>
  );
}
