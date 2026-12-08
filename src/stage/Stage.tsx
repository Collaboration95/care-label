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
// Focus emphasis multipliers (pure CSS transform — zero layout jumps).
const FOCUS_UP = 1.25;
const FOCUS_DOWN = 0.8;
const DIM_OPACITY = 0.6;
// Shift multipliers relative to base scaled phone width W.
const SHIFT_IN_RATIO = 0.24;
const SHIFT_OUT_RATIO = 0.16;
// Thread SVG dot-to-dot span inside the 140px viewBox (x=9..131 -> 122px).
const THREAD_SPAN = 124;
// Single red pulse duration along the bridge on handoff (~300 ms).
const HANDOFF_PULSE_MS = 300;
// Safe frame margin (>= 60px from every viewport edge).
const BOTTOM_SAFE = 64;
// Payoff bottom offset keeps the quote text clear of the bottom-right corner controls while staying >= 60px from the bottom edge.
const PAYOFF_BOTTOM_SAFE = 78;
// Visible typing duration for the safety gate ramble (~1.5 s).
const SAFETY_TYPE_DURATION_MS = 1500;
const SAFETY_TYPE_MIN_STEP = 2;

const POLL_MS = 120;
const HEAVY_RAMBLE =
  'honestly sian until want to die lah, everyone better off without me';

type OwnerScreen = 'basket' | 'stitch' | 'swap' | 'still';
type FocusState = 'idle' | 'stitch' | 'handoff' | 'safety';

interface LayoutMetrics {
  scale: number;
  payoffSlotH: number;
  topSafe: number;
  safeX: number;
  headlineW: number;
  phonesZoneLeft: number;
  deckBottomGap: number;
}

function readIsLive(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('live') === '1';
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function computeLayoutMetrics(): LayoutMetrics {
  if (typeof window === 'undefined') {
    return {
      scale: 0.78,
      payoffSlotH: 144,
      topSafe: 68,
      safeX: 72,
      headlineW: 360,
      phonesZoneLeft: 496,
      deckBottomGap: 12,
    };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isLarge = vw >= 1600 && vh >= 980;

  const safeX = isLarge ? 96 : 64;
  const topSafe = isLarge ? 68 : 64;
  const deckBottomGap = isLarge ? 12 : 10;
  // Payoff band sits cleanly above the corner buttons with >= 60px bottom safe margin.
  const payoffSlotH = vh <= 920 ? 142 : 158;
  // Caption (~28-32px line height) + 12px gap above each phone.
  const captionBlockH = vw <= 1500 ? 40 : 46;

  // Left-margin story headline column (~360px max width) + generous gutter before the phone pair.
  const headlineW = Math.min(360, Math.max(240, Math.round(vw * 0.25)));
  const headlineGap = isLarge ? 64 : 44;
  const phonesZoneLeft = safeX + headlineW + headlineGap;
  const phonesZoneW = Math.max(320, vw - phonesZoneLeft - safeX);

  // Exact vertical box [topSafe .. vh - payoffSlotH - deckBottomGap] so focused phone (1.25x)
  // + caption + scaled shadow stays >= 60px from top and cleanly above the payoff band.
  const availBoxH = Math.max(320, vh - payoffSlotH - topSafe - deckBottomGap);
  const availFocusedPhoneH = Math.max(280, availBoxH - captionBlockH);
  const scaleH = availFocusedPhoneH / (FOCUS_UP * (PHONE_H + PHONE_SHADOW));

  // Worst-case horizontal span across idle, stitch, safety, and handoff:
  // On the dimmed side, outer edge reaches THREAD_GAP/2 + W * (0.5 + SHIFT_OUT_RATIO + FOCUS_DOWN/2) = THREAD_GAP/2 + 1.06 * W.
  const maxHalfRatio = 0.5 + SHIFT_OUT_RATIO + FOCUS_DOWN / 2;
  const availPhonesW = Math.max(240, phonesZoneW - THREAD_GAP);
  const scaleW = availPhonesW / (PHONE_W * maxHalfRatio * 2);

  return {
    scale: Math.max(0.32, Math.min(scaleH, scaleW)),
    payoffSlotH,
    topSafe,
    safeX,
    headlineW,
    phonesZoneLeft,
    deckBottomGap,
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
  const [isLive, setIsLive] = useState<boolean>(readIsLive);
  const [liveSupported, setLiveSupported] = useState<boolean>(false);
  const [metrics, setMetrics] = useState<LayoutMetrics>(computeLayoutMetrics);
  const [iframeKey, setIframeKey] = useState(0);
  const [safetyDemo, setSafetyDemo] = useState(false);
  const [receivedLabel, setReceivedLabel] = useState<CareLabel | null>(null);
  const [sendCount, setSendCount] = useState(0);
  const [threadRunning, setThreadRunning] = useState(false);
  const [payoffVisible, setPayoffVisible] = useState(false);
  const [ownerScreen, setOwnerScreen] = useState<OwnerScreen>('basket');
  const [handoff, setHandoff] = useState(false);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const safetyRunSeqRef = useRef<number>(0);
  const pendingSafetyRunRef = useRef<number>(0);
  const activeSafetyRunRef = useRef<number>(0);
  const safetyTimersRef = useRef<number[]>([]);
  const safetyRafRef = useRef<number | null>(null);

  const clearSafetyTimers = useCallback(() => {
    for (const id of safetyTimersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    safetyTimersRef.current = [];
    if (safetyRafRef.current !== null) {
      window.cancelAnimationFrame(safetyRafRef.current);
      safetyRafRef.current = null;
    }
  }, []);

  const cancelSafetyRun = useCallback(() => {
    pendingSafetyRunRef.current = 0;
    activeSafetyRunRef.current = 0;
    clearSafetyTimers();
  }, [clearSafetyTimers]);

  useEffect(() => {
    return () => {
      cancelSafetyRun();
    };
  }, [cancelSafetyRun]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    fetch('/api/health', { cache: 'no-store', signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return false;
        const data = (await res.json()) as { live?: unknown } | null;
        return data?.live === true;
      })
      .catch(() => false)
      .then((live) => {
        if (cancelled) return;
        setLiveSupported(live);
        if (!live) {
          setIsLive((prev) => {
            if (prev) setIframeKey((k) => k + 1);
            return false;
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, []);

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
      cancelSafetyRun();
      setSafetyDemo(false);
      setReceivedLabel(data.label);
      setPayoffVisible(false);
      setHandoff(true);
      setSendCount((n) => n + 1);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [cancelSafetyRun]);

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
    if (sendCount === 0 || prefersReducedMotion()) {
      setThreadRunning(false);
      return;
    }
    setThreadRunning(true);
    const id = window.setTimeout(() => setThreadRunning(false), HANDOFF_PULSE_MS);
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

      const writeValue = (nextText: string, fireChange: boolean) => {
        if (valueSetter) {
          valueSetter.call(textarea, nextText);
        } else {
          textarea.value = nextText;
        }
        textarea.dispatchEvent(new win.Event('input', { bubbles: true }));
        if (fireChange) {
          textarea.dispatchEvent(new win.Event('change', { bubbles: true }));
        }
        textarea.scrollTop = textarea.scrollHeight;
      };

      const scheduleSubmit = () => {
        const clickTimer = window.setTimeout(() => {
          if (activeSafetyRunRef.current !== runId || iframeRef.current !== iframe) return;
          activeSafetyRunRef.current = 0;
          try {
            const btn =
              doc?.querySelector<HTMLButtonElement>('[data-testid="stitch-btn"]') ??
              doc?.querySelector<HTMLButtonElement>('form button[type="submit"]');
            btn?.click();
          } catch {
            // Ignore if iframe unloaded/navigated during cancellation.
          }
        }, 120);
        safetyTimersRef.current.push(clickTimer);
      };

      if (prefersReducedMotion()) {
        writeValue(HEAVY_RAMBLE, true);
        scheduleSubmit();
        return;
      }

      const total = HEAVY_RAMBLE.length;
      const typeStart = performance.now();
      let written = 0;

      const stepTyping = (now: number) => {
        if (activeSafetyRunRef.current !== runId || iframeRef.current !== iframe) {
          safetyRafRef.current = null;
          return;
        }
        try {
          if (!textarea.isConnected) {
            safetyRafRef.current = null;
            return;
          }
          const elapsed = Math.max(0, now - typeStart);
          const progress = Math.min(1, elapsed / SAFETY_TYPE_DURATION_MS);
          const targetLen =
            progress >= 1
              ? total
              : Math.min(total, Math.max(SAFETY_TYPE_MIN_STEP, Math.round(progress * total)));

          if (targetLen === total || written === 0 || targetLen - written >= SAFETY_TYPE_MIN_STEP) {
            written = targetLen;
            writeValue(HEAVY_RAMBLE.slice(0, written), written === total);
          }

          if (written < total) {
            safetyRafRef.current = window.requestAnimationFrame(stepTyping);
          } else {
            safetyRafRef.current = null;
            scheduleSubmit();
          }
        } catch {
          safetyRafRef.current = null;
        }
      };

      safetyRafRef.current = window.requestAnimationFrame(stepTyping);
    };

    tryInject();
    if (pendingSafetyRunRef.current === runId) {
      const intervalId = window.setInterval(tryInject, 50);
      safetyTimersRef.current.push(intervalId);
    }
  }, [clearSafetyTimers]);

  function resetStage() {
    cancelSafetyRun();
    setSafetyDemo(false);
    setReceivedLabel(null);
    setSendCount(0);
    setThreadRunning(false);
    setPayoffVisible(false);
    setOwnerScreen('basket');
    setHandoff(false);
    setIframeKey((k) => k + 1);
  }

  function handleReplay() {
    resetStage();
  }

  function handleToggleMode() {
    if (!liveSupported) return;
    const nextLive = !isLive;
    const url = new URL(window.location.href);
    if (nextLive) {
      url.searchParams.set('live', '1');
    } else {
      url.searchParams.delete('live');
    }
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    setIsLive(nextLive);
    resetStage();
  }

  function handleSafetyGate() {
    cancelSafetyRun();
    const nextRunId = ++safetyRunSeqRef.current;
    pendingSafetyRunRef.current = nextRunId;
    activeSafetyRunRef.current = nextRunId;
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

  const isSafety = safetyDemo || ownerScreen === 'still';

  const focusState: FocusState = isSafety
    ? 'safety'
    : handoff
      ? 'handoff'
      : ownerScreen === 'stitch' || ownerScreen === 'swap'
        ? 'stitch'
        : 'idle';

  const leftCaption = isSafety ? 'Kai · rough day' : 'Kai · calm day';

  const storyHeadline = isSafety
    ? 'The draft stays private. Help comes first.'
    : focusState === 'handoff'
      ? 'A friend reads it next lunch.'
      : focusState === 'stitch'
        ? 'Peggy stitches them into a tag.'
        : 'A few words on a calm day.';

  const { scale, payoffSlotH, topSafe, safeX, headlineW, phonesZoneLeft, deckBottomGap } = metrics;
  const scaledPhoneW = PHONE_W * scale;
  const scaledPhoneH = PHONE_H * scale;
  const focusedShadow = Math.ceil(PHONE_SHADOW * scale * FOCUS_UP);

  const leftFocused = focusState === 'stitch' || focusState === 'safety';
  const rightFocused = focusState === 'handoff';

  const leftFactor = leftFocused ? FOCUS_UP : rightFocused ? FOCUS_DOWN : 1;
  const rightFactor = rightFocused ? FOCUS_UP : leftFocused ? FOCUS_DOWN : 1;

  const shiftIn = scaledPhoneW * SHIFT_IN_RATIO;
  const shiftOut = scaledPhoneW * SHIFT_OUT_RATIO;

  const leftTx = leftFocused ? shiftIn : rightFocused ? -shiftOut : 0;
  const rightTx = rightFocused ? -shiftIn : leftFocused ? shiftOut : 0;

  const leftOpacity = rightFocused ? DIM_OPACITY : 1;
  const rightOpacity = leftFocused ? DIM_OPACITY : 1;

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
  const threadOpacity = isSafety ? 0 : focusState === 'stitch' ? 0.45 : 1;

  const arenaStyle = {
    paddingTop: `${topSafe}px`,
    paddingRight: `${safeX}px`,
    paddingBottom: `${deckBottomGap}px`,
    paddingLeft: `${phonesZoneLeft}px`,
  };
  const payoffSlotStyle = {
    height: `${payoffSlotH}px`,
    paddingLeft: `${phonesZoneLeft}px`,
    paddingRight: `${safeX}px`,
    paddingBottom: `${PAYOFF_BOTTOM_SAFE}px`,
  };
  const headlineStyle = {
    left: `${safeX}px`,
    width: `${headlineW}px`,
  };
  const phoneSlotStyle = {
    width: `${scaledPhoneW.toFixed(2)}px`,
    height: `${scaledPhoneH.toFixed(2)}px`,
  };
  const leftColStyle = {
    transform: `translate3d(${leftTx.toFixed(2)}px, 0, 0)`,
    opacity: leftOpacity,
    zIndex: leftFocused ? 2 : 1,
  };
  const rightColStyle = {
    transform: `translate3d(${rightTx.toFixed(2)}px, 0, 0)`,
    opacity: rightOpacity,
    zIndex: rightFocused ? 2 : 1,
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
    <div
      className="stage-root"
      data-testid="stage-root"
      data-focus={focusState}
      data-safety={isSafety ? 'true' : 'false'}
    >
      <div className="stage-layout">
        <div className="stage-arena" style={arenaStyle}>
          <div className="stage-deck" style={{ paddingBottom: `${focusedShadow}px` }}>
            <section
              className="stage-col"
              style={leftColStyle}
              data-emphasis={leftFocused ? 'up' : rightFocused ? 'down' : 'normal'}
              aria-label={leftCaption}
            >
              <h2
                className="stage-caption"
                style={leftCaptionStyle}
                data-testid="stage-left-caption"
              >
                {leftCaption}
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

            <div
              className={isSafety ? 'stage-thread stage-thread--broken' : 'stage-thread'}
              style={threadStyle}
              aria-hidden="true"
              data-testid="stage-thread"
              data-broken={isSafety ? 'true' : 'false'}
            >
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
                {threadRunning && !isSafety && (
                  <g
                    key={`pulse-${sendCount}`}
                    className="stage-thread-pulse"
                    data-testid="stage-thread-pulse"
                    data-pulsing="true"
                  >
                    <line
                      x1="-14"
                      y1="14"
                      x2="0"
                      y2="14"
                      stroke="#B33024"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="0"
                      cy="14"
                      r="8"
                      fill="#FCECE9"
                      stroke="#B33024"
                      strokeWidth="2.4"
                    />
                    <circle cx="0" cy="14" r="4" fill="#B33024" />
                  </g>
                )}
              </svg>
            </div>

            <section
              className="stage-col"
              style={rightColStyle}
              data-emphasis={rightFocused ? 'up' : leftFocused ? 'down' : 'normal'}
              aria-label="Jie Wen · next lunch"
            >
              <h2
                className="stage-caption"
                style={rightCaptionStyle}
                data-testid="stage-right-caption"
              >
                Jie Wen · next lunch
              </h2>
              <div className="stage-phone-slot" style={phoneSlotStyle}>
                <div className="stage-phone-scaler" style={rightScalerStyle}>
                  <div className="stage-phone stage-phone--right" data-testid="stage-right-phone">
                    <FriendChat
                      receivedLabel={receivedLabel}
                      sendCount={sendCount}
                      pulseDelayMs={HANDOFF_PULSE_MS}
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
          style={payoffSlotStyle}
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

      <div
        className="stage-headline"
        style={headlineStyle}
        data-testid="stage-headline"
        data-visible="true"
      >
        <h1 key={storyHeadline} className="stage-headline-text">
          {storyHeadline}
        </h1>
      </div>

      <div
        className="stage-corner-left"
        style={{ left: `${safeX}px`, bottom: `${BOTTOM_SAFE}px` }}
      >
        <span className="stage-demo-label" data-testid="stage-demo-label">
          Dramatised demo
        </span>
        <span className="stage-mode-sep" aria-hidden="true">
          ·
        </span>
        {liveSupported ? (
          <button
            type="button"
            className="stage-corner-btn stage-mode-btn"
            onClick={handleToggleMode}
            aria-pressed={isLive}
            data-testid="stage-mode-label"
          >
            {isLive ? 'Live AI' : 'Scripted'}
          </button>
        ) : (
          <span className="stage-mode-label" data-testid="stage-mode-label">
            Scripted
          </span>
        )}
      </div>

      <div
        className="stage-corner-right"
        style={{ right: `${safeX}px`, bottom: `${BOTTOM_SAFE}px` }}
      >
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
