import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { DEMO_LABEL, DEMO_RAMBLE, HEAVY_RAMBLE } from '../demo';
import type { CareLabel } from '../types';
import { FriendChat, resolveAsk, type ChatPhase } from './FriendChat';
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
// Narrow screen (< 900px) layout constants.
const NARROW_BREAKPOINT = 900;
const NARROW_GUTTER = 16;
const NARROW_CONTROLS_H = 44;
// Payoff cross-fade final caption text.
const PAYOFF_REPLY_TEXT = 'See you at lunch.';
// Headline sequential fade & callout fade-out timings (ms).
const HEADLINE_FADE_OUT_MS = 100;
const HEADLINE_FADE_IN_MS = 120;
const CALLOUT_FADEOUT_MS = 200;
const SAFETY_POST_CUT_MS = 120;

const HEADLINE_IDLE = 'A few words on a calm day.';
const HEADLINE_STITCH = 'Peggy stitches them into a tag.';
const HEADLINE_SWAP = 'Kai checks what Jie Wen will see.';
const HEADLINE_HANDOFF = 'A friend reads it next lunch.';
const HEADLINE_SAFETY = 'The draft stays private. Help comes first.';
// Visible typing durations & automation polling cadence/timeouts.
const SAFETY_TYPE_DURATION_MS = 1500;
const AUTOPLAY_TYPE_DURATION_MS = 1200;
const TYPE_MIN_STEP = 2;
const POLL_MS = 50;
const AUTOPLAY_POLL_MS = 60;
const BASKET_WAIT_MS = 6000;
const SAMPLE_TYPE_WAIT_MS = 6000;
const STITCH_WAIT_MS = 20000;
const PREVIEW_WAIT_MS = 10000;
const AUTOPLAY_PRE_SAMPLE_MS = 100;
const AUTOPLAY_POST_RAMBLE_MS = 240;
const AUTOPLAY_POST_STITCH_MS = 1750;
const AUTOPLAY_POST_PREVIEW_MS = 1850;
const AUTOPLAY_SHARE_PRESS_MS = 250;
const REDUCED_BEAT_MS = 180;

type OwnerScreen = 'basket' | 'stitch' | 'swap' | 'still';
type FocusState = 'idle' | 'stitch' | 'handoff' | 'safety';
type RunKind = 'autoplay' | 'safety';
type PayoffStage = 'none' | 'ask' | 'reply';
type IframeSlotRole = 'active' | 'staging';

type HeadlinePhase = 'idle' | 'exiting' | 'entering';

interface IframeSlot {
  id: number;
  src: string;
  role: IframeSlotRole;
}

interface PendingRun {
  id: number;
  kind: RunKind;
}

interface StitchCallout {
  phrase: string;
  result: string;
}

const SCRIPTED_CALLOUT: StitchCallout = {
  phrase: 'bring bubble tea and sit',
  result: 'Bring bubble tea and sit with me.',
};

interface LayoutMetrics {
  isNarrow: boolean;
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

function readAutoplay(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('autoplay') === '1';
}

// ?record=1: clean frame for screen recording (corner controls hidden, mode shown as plain text).
const IS_RECORD = new URLSearchParams(window.location.search).get('record') === '1';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getIframeContext(
  iframe: HTMLIFrameElement | null,
): { doc: Document; win: Window & typeof globalThis } | null {
  if (!iframe) return null;
  try {
    const doc = iframe.contentDocument;
    const win = iframe.contentWindow as (Window & typeof globalThis) | null;
    if (!doc || !win || !doc.body) return null;
    return { doc, win };
  } catch {
    return null;
  }
}

function getAccessibleName(el: HTMLElement): string {
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();
  const labelledBy = el.getAttribute('aria-labelledby');
  if (labelledBy) {
    const joined = labelledBy
      .split(/\s+/)
      .map((id) => el.ownerDocument?.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (joined) return joined;
  }
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function findButton(
  doc: Document,
  testId: string | null,
  nameRe?: RegExp,
): HTMLButtonElement | null {
  if (testId) {
    const byId = doc.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
    if (byId && (!nameRe || nameRe.test(getAccessibleName(byId)))) {
      return byId;
    }
  }
  if (nameRe) {
    const buttons = doc.querySelectorAll<HTMLButtonElement>('button');
    for (const btn of buttons) {
      if (nameRe.test(getAccessibleName(btn))) {
        return btn;
      }
    }
  }
  return null;
}

function stripQuotes(text: string): string {
  return text.replace(/^[\s“"']+|[\s”"']+$/g, '').trim();
}

function isMoveRowRevealed(doc: Document, win: Window): boolean {
  const slot = doc.querySelector<HTMLElement>('.care-tag-slot');
  const stage = doc.querySelector<HTMLElement>('.care-tag-stage');
  if (!stage) return false;
  if (stage.getAttribute('data-pending') === 'true') return false;

  const moveInner = doc.querySelector<HTMLElement>('.care-tag__row--move .care-tag__row-inner');
  if (!moveInner) return false;

  // If StitchScreen already marked the tag stitched (reduced motion, quick clip-on, or completed),
  // the move row is already revealed.
  if (slot?.getAttribute('data-stitched') === 'true') {
    return true;
  }

  // Wait for CareTag's .is-stitching class to attach on initial render unless reduced motion is active.
  if (!stage.classList.contains('is-stitching')) {
    return prefersReducedMotion();
  }

  // Prefer Web Animations API: triggers on the exact frame the move-row wipe exits its delay.
  if (typeof moveInner.getAnimations === 'function') {
    const anims = moveInner.getAnimations();
    for (const anim of anims) {
      const timing = anim.effect?.getComputedTiming();
      if (!timing) continue;
      if (typeof timing.localTime === 'number' && typeof timing.delay === 'number') {
        if (timing.localTime >= timing.delay) {
          return true;
        }
      } else if (typeof timing.progress === 'number' && timing.progress > 0) {
        return true;
      }
    }
    if (anims.length > 0) {
      return false;
    }
  }

  // Fallback: inspect computed clip-path and opacity of .care-tag__row--move .care-tag__row-inner.
  const cs = win.getComputedStyle(moveInner);
  const clip = cs.clipPath || '';
  if (!clip || clip === 'none') {
    return true;
  }
  const match = clip.match(/inset\([^)]*?\s+([0-9.]+)%/);
  if (match) {
    const rightPct = parseFloat(match[1]);
    if (!Number.isNaN(rightPct) && rightPct < 99.5) {
      return true;
    }
  }
  const opacity = parseFloat(cs.opacity);
  if (!Number.isNaN(opacity) && opacity > 0.4) {
    return true;
  }
  return false;
}

function iframeUrlForMode(live: boolean): string {
  return live ? '/?clean=1&embed=1' : '/?demo=1&clean=1&embed=1';
}

function computeLayoutMetrics(): LayoutMetrics {
  if (typeof window === 'undefined') {
    return {
      isNarrow: false,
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

  if (vw < NARROW_BREAKPOINT) {
    const safeX = NARROW_GUTTER;
    const payoffSlotH = vw <= 480 ? 58 : 66;
    const headlineReserve = vw <= 480 ? 78 : 56;
    const captionReserve = 28;
    const availPhoneH = Math.max(
      240,
      vh - headlineReserve - captionReserve - payoffSlotH - NARROW_CONTROLS_H - 20,
    );
    const scaleH = availPhoneH / (PHONE_H + PHONE_SHADOW);
    const availPhoneW = Math.max(200, vw - safeX * 2);
    const scaleW = availPhoneW / PHONE_W;

    return {
      isNarrow: true,
      scale: Math.max(0.32, Math.min(1, scaleH, scaleW)),
      payoffSlotH,
      topSafe: 0,
      safeX,
      headlineW: availPhoneW,
      phonesZoneLeft: safeX,
      deckBottomGap: 8,
    };
  }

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
    isNarrow: false,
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
  const [iframeSlots, setIframeSlots] = useState<IframeSlot[]>(() => [
    { id: 1, src: iframeUrlForMode(readIsLive()), role: 'active' },
  ]);
  const [activeIframeId, setActiveIframeId] = useState<number>(1);
  const [safetyDemo, setSafetyDemo] = useState(false);
  const [safetySwitch, setSafetySwitch] = useState(false);
  const [receivedLabel, setReceivedLabel] = useState<CareLabel | null>(null);
  const [sendCount, setSendCount] = useState(0);
  const [threadRunning, setThreadRunning] = useState(false);
  const [payoffStage, setPayoffStage] = useState<PayoffStage>('none');
  const [ownerScreen, setOwnerScreen] = useState<OwnerScreen>('basket');
  const [handoff, setHandoff] = useState(false);
  const [stitchCallout, setStitchCallout] = useState<StitchCallout | null>(null);
  const [calloutResultRevealed, setCalloutResultRevealed] = useState(false);
  const [calloutExiting, setCalloutExiting] = useState(false);
  const [displayedHeadline, setDisplayedHeadline] = useState<string>(HEADLINE_IDLE);
  const [headlinePhase, setHeadlinePhase] = useState<HeadlinePhase>('idle');
  const [headlineAnimKey, setHeadlineAnimKey] = useState<number>(0);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const iframeIdSeqRef = useRef<number>(1);
  const activeSlotIdRef = useRef<number>(1);
  const slotElsRef = useRef<Map<number, HTMLIFrameElement>>(new Map());
  const isLiveRef = useRef<boolean>(isLive);
  isLiveRef.current = isLive;

  const runSeqRef = useRef<number>(0);
  const pendingRunRef = useRef<PendingRun | null>(null);
  const activeRunIdRef = useRef<number>(0);
  const activeRunKindRef = useRef<RunKind | null>(null);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const cancelCallbacksRef = useRef<Set<() => void>>(new Set());
  const safetySwitchTimerRef = useRef<number | null>(null);
  const calloutExitTimerRef = useRef<number | null>(null);
  const headlineTimerRef = useRef<number | null>(null);
  const targetHeadlineRef = useRef<string>(HEADLINE_IDLE);
  const headlinePhaseRef = useRef<HeadlinePhase>('idle');
  headlinePhaseRef.current = headlinePhase;

  const clearHeadlineTimer = useCallback(() => {
    if (headlineTimerRef.current !== null) {
      window.clearTimeout(headlineTimerRef.current);
      headlineTimerRef.current = null;
    }
  }, []);

  const clearCalloutExitTimer = useCallback(() => {
    if (calloutExitTimerRef.current !== null) {
      window.clearTimeout(calloutExitTimerRef.current);
      calloutExitTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearCalloutExitTimer();
      clearHeadlineTimer();
    };
  }, [clearCalloutExitTimer, clearHeadlineTimer]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timersRef.current = [];
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (safetySwitchTimerRef.current !== null) {
      window.clearTimeout(safetySwitchTimerRef.current);
      safetySwitchTimerRef.current = null;
    }
    if (cancelCallbacksRef.current.size > 0) {
      const callbacks = Array.from(cancelCallbacksRef.current);
      cancelCallbacksRef.current.clear();
      for (const cb of callbacks) {
        cb();
      }
    }
  }, []);

  const cancelAutomation = useCallback(() => {
    pendingRunRef.current = null;
    activeRunIdRef.current = 0;
    activeRunKindRef.current = null;
    clearTimers();
  }, [clearTimers]);

  const isRunActive = useCallback((runId: number, iframe: HTMLIFrameElement): boolean => {
    return activeRunIdRef.current === runId && iframeRef.current === iframe;
  }, []);

  const waitMs = useCallback(
    (runId: number, ms: number, iframe: HTMLIFrameElement): Promise<boolean> => {
      if (!isRunActive(runId, iframe)) return Promise.resolve(false);
      if (ms <= 0) return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          cancelCallbacksRef.current.delete(onCancel);
          resolve(ok);
        };
        const onCancel = () => finish(false);
        cancelCallbacksRef.current.add(onCancel);
        const id = window.setTimeout(() => {
          finish(isRunActive(runId, iframe));
        }, ms);
        timersRef.current.push(id);
      });
    },
    [isRunActive],
  );

  const pollFor = useCallback(
    <T,>(
      runId: number,
      iframe: HTMLIFrameElement,
      check: (doc: Document, win: Window & typeof globalThis) => T | null,
      timeoutMs: number,
      intervalMs: number = AUTOPLAY_POLL_MS,
    ): Promise<T | null> => {
      if (!isRunActive(runId, iframe)) return Promise.resolve(null);
      return new Promise<T | null>((resolve) => {
        let settled = false;
        let intervalId = 0;
        const startedAt = Date.now();

        const finish = (value: T | null) => {
          if (settled) return;
          settled = true;
          if (intervalId) window.clearInterval(intervalId);
          cancelCallbacksRef.current.delete(onCancel);
          resolve(value);
        };
        const onCancel = () => finish(null);

        const tick = () => {
          if (!isRunActive(runId, iframe)) {
            finish(null);
            return;
          }
          const ctx = getIframeContext(iframe);
          if (ctx) {
            try {
              const found = check(ctx.doc, ctx.win);
              if (found !== null) {
                finish(found);
                return;
              }
            } catch {
              // Ignore transient DOM access errors while iframe transitions.
            }
          }
          if (Date.now() - startedAt >= timeoutMs) {
            finish(null);
          }
        };

        cancelCallbacksRef.current.add(onCancel);
        tick();
        if (!settled) {
          intervalId = window.setInterval(tick, intervalMs);
          timersRef.current.push(intervalId);
        }
      });
    },
    [isRunActive],
  );

  const typeIntoTextarea = useCallback(
    (
      runId: number,
      iframe: HTMLIFrameElement,
      textarea: HTMLTextAreaElement,
      win: Window & typeof globalThis,
      text: string,
      durationMs: number,
    ): Promise<boolean> => {
      if (!isRunActive(runId, iframe)) return Promise.resolve(false);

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

      if (prefersReducedMotion() || durationMs <= 0) {
        try {
          if (!textarea.isConnected) return Promise.resolve(false);
          writeValue(text, true);
          return Promise.resolve(true);
        } catch {
          return Promise.resolve(false);
        }
      }

      return new Promise<boolean>((resolve) => {
        let settled = false;
        const total = text.length;
        const typeStart = performance.now();
        let written = 0;

        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          cancelCallbacksRef.current.delete(onCancel);
          resolve(ok);
        };
        const onCancel = () => finish(false);
        cancelCallbacksRef.current.add(onCancel);

        const stepTyping = (now: number) => {
          if (!isRunActive(runId, iframe)) {
            rafRef.current = null;
            finish(false);
            return;
          }
          try {
            if (!textarea.isConnected) {
              rafRef.current = null;
              finish(false);
              return;
            }
            const elapsed = Math.max(0, now - typeStart);
            const progress = Math.min(1, elapsed / durationMs);
            const targetLen =
              progress >= 1
                ? total
                : Math.min(total, Math.max(TYPE_MIN_STEP, Math.round(progress * total)));

            if (targetLen === total || written === 0 || targetLen - written >= TYPE_MIN_STEP) {
              written = targetLen;
              writeValue(text.slice(0, written), written === total);
            }

            if (written < total) {
              rafRef.current = window.requestAnimationFrame(stepTyping);
            } else {
              rafRef.current = null;
              finish(true);
            }
          } catch {
            rafRef.current = null;
            finish(false);
          }
        };

        rafRef.current = window.requestAnimationFrame(stepTyping);
      });
    },
    [isRunActive],
  );

  const runSafetyTake = useCallback(
    async (runId: number, iframe: HTMLIFrameElement) => {
      const basket = await pollFor(
        runId,
        iframe,
        (doc, win) => {
          const textarea =
            doc.querySelector<HTMLTextAreaElement>('[data-testid="ramble-input"]') ??
            doc.querySelector<HTMLTextAreaElement>('textarea');
          const stitchBtn =
            findButton(doc, 'stitch-btn') ??
            findButton(doc, null, /^stitch$/i) ??
            doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
          if (!textarea || !stitchBtn) return null;
          return { doc, win, textarea, stitchBtn };
        },
        5000,
        50,
      );
      if (!basket) return;

      const typed = await typeIntoTextarea(
        runId,
        iframe,
        basket.textarea,
        basket.win,
        HEAVY_RAMBLE,
        SAFETY_TYPE_DURATION_MS,
      );
      if (!typed) return;

      const ok = await waitMs(runId, 120, iframe);
      if (!ok) return;

      const ctx = getIframeContext(iframe);
      if (!ctx) return;
      activeRunIdRef.current = 0;
      activeRunKindRef.current = null;
      try {
        const btn =
          findButton(ctx.doc, 'stitch-btn') ??
          findButton(ctx.doc, null, /^stitch$/i) ??
          ctx.doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
        if (btn && !btn.disabled) btn.click();
      } catch {
        // Ignore if iframe unloaded/navigated during cancellation.
      }
    },
    [pollFor, typeIntoTextarea, waitMs],
  );

  const runAutoplayTake = useCallback(
    async (runId: number, iframe: HTMLIFrameElement) => {
      const reduced = prefersReducedMotion();

      // 1. Wait for Basket screen.
      const basket = await pollFor(
        runId,
        iframe,
        (doc, win) => {
          const textarea =
            doc.querySelector<HTMLTextAreaElement>('[data-testid="ramble-input"]') ??
            doc.querySelector<HTMLTextAreaElement>('textarea');
          const stitchBtn =
            findButton(doc, 'stitch-btn') ??
            findButton(doc, null, /^stitch$/i) ??
            doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
          if (!textarea || !stitchBtn) return null;
          return { doc, win, textarea, stitchBtn };
        },
        BASKET_WAIT_MS,
      );
      if (!basket) return;

      if (!(await waitMs(runId, reduced ? 0 : AUTOPLAY_PRE_SAMPLE_MS, iframe))) return;

      // 2. Populate demo sample ramble (app's own sample button in scripted mode, else type visibly over ~1.2s).
      const liveMode = isLiveRef.current;
      const sampleBtn = !liveMode
        ? (findButton(basket.doc, 'voice-btn', /play example|sample/i) ??
          findButton(basket.doc, null, /play example|use sample|sample/i))
        : null;

      if (sampleBtn && sampleBtn.isConnected && !sampleBtn.disabled) {
        try {
          sampleBtn.click();
        } catch {
          return;
        }
        const sampleReady = await pollFor(
          runId,
          iframe,
          (doc) => {
            const ta =
              doc.querySelector<HTMLTextAreaElement>('[data-testid="ramble-input"]') ??
              doc.querySelector<HTMLTextAreaElement>('textarea');
            const btn =
              findButton(doc, 'stitch-btn') ??
              findButton(doc, null, /^stitch$/i) ??
              doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
            const voice = findButton(doc, 'voice-btn');
            if (!ta || !btn) return null;
            if (voice?.getAttribute('data-typing') === 'true') return null;
            if (!ta.value.trim() || btn.disabled) return null;
            return true;
          },
          SAMPLE_TYPE_WAIT_MS,
        );
        if (!sampleReady) return;
      } else {
        const typed = await typeIntoTextarea(
          runId,
          iframe,
          basket.textarea,
          basket.win,
          DEMO_RAMBLE,
          AUTOPLAY_TYPE_DURATION_MS,
        );
        if (!typed) return;

        const submitReady = await pollFor(
          runId,
          iframe,
          (doc) => {
            const ta =
              doc.querySelector<HTMLTextAreaElement>('[data-testid="ramble-input"]') ??
              doc.querySelector<HTMLTextAreaElement>('textarea');
            const btn =
              findButton(doc, 'stitch-btn') ??
              findButton(doc, null, /^stitch$/i) ??
              doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
            if (!ta || !btn || !ta.value.trim() || btn.disabled) return null;
            return true;
          },
          2000,
        );
        if (!submitReady) return;
      }

      // 3. Submit Basket -> start Stitch.
      if (!(await waitMs(runId, reduced ? REDUCED_BEAT_MS : AUTOPLAY_POST_RAMBLE_MS, iframe))) {
        return;
      }
      {
        const ctx = getIframeContext(iframe);
        if (!ctx) return;
        const submitBtn =
          findButton(ctx.doc, 'stitch-btn') ??
          findButton(ctx.doc, null, /^stitch$/i) ??
          ctx.doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
        if (!submitBtn || submitBtn.disabled) return;
        try {
          submitBtn.click();
        } catch {
          return;
        }
      }

      // 4. Wait for Stitch to complete and "Preview my tag" to become enabled (poll up to 20s for Live AI).
      const stitchOutcome = await pollFor<'ready' | 'stopped'>(
        runId,
        iframe,
        (doc) => {
          if (doc.querySelector('[data-testid="still-screen"], [data-testid="soft-fail-screen"]')) {
            return 'stopped';
          }
          if (doc.querySelector('[data-testid="stitch-checking"]')) {
            return null;
          }
          const previewBtn =
            findButton(doc, 'looks-right-btn') ?? findButton(doc, null, /preview my tag/i);
          if (!previewBtn || previewBtn.disabled) return null;
          return 'ready';
        },
        STITCH_WAIT_MS,
        80,
      );
      if (stitchOutcome !== 'ready') return;

      // Hold so audience can read the stitched tag + phrase->row callout before Preview.
      if (!(await waitMs(runId, reduced ? REDUCED_BEAT_MS : AUTOPLAY_POST_STITCH_MS, iframe))) {
        return;
      }
      {
        const ctx = getIframeContext(iframe);
        if (!ctx) return;
        const previewBtn =
          findButton(ctx.doc, 'looks-right-btn') ?? findButton(ctx.doc, null, /preview my tag/i);
        if (!previewBtn || previewBtn.disabled) return;
        try {
          previewBtn.click();
        } catch {
          return;
        }
      }

      // 5. Wait for Preview screen and "Show on Jie Wen's phone" button.
      const previewOutcome = await pollFor<'ready' | 'stopped'>(
        runId,
        iframe,
        (doc) => {
          if (doc.querySelector('[data-testid="still-screen"], [data-testid="soft-fail-screen"]')) {
            return 'stopped';
          }
          const shareBtn =
            findButton(doc, 'share-label-btn') ??
            findButton(doc, null, /show on jie wen|share label/i);
          if (!shareBtn || shareBtn.disabled) return null;
          return 'ready';
        },
        PREVIEW_WAIT_MS,
        50,
      );
      if (previewOutcome !== 'ready') return;

      // Update immediately so the Preview headline cross-fade and callout fade-out start without poll lag.
      setOwnerScreen('swap');

      // Hold on Preview, then visibly press "Show on Jie Wen's phone" before tapping to trigger handoff.
      if (!(await waitMs(runId, reduced ? REDUCED_BEAT_MS : AUTOPLAY_POST_PREVIEW_MS, iframe))) {
        return;
      }
      {
        const ctx = getIframeContext(iframe);
        if (!ctx) return;
        const shareBtn =
          findButton(ctx.doc, 'share-label-btn') ??
          findButton(ctx.doc, null, /show on jie wen|share label/i);
        if (!shareBtn || shareBtn.disabled) return;

        if (!reduced) {
          const prevTransform = shareBtn.style.transform;
          const prevBoxShadow = shareBtn.style.boxShadow;
          const prevBackground = shareBtn.style.backgroundColor;
          const prevPressedAttr = shareBtn.getAttribute('data-stage-pressed');

          const restoreBtnStyle = () => {
            try {
              shareBtn.style.transform = prevTransform;
              shareBtn.style.boxShadow = prevBoxShadow;
              shareBtn.style.backgroundColor = prevBackground;
              if (prevPressedAttr === null) {
                shareBtn.removeAttribute('data-stage-pressed');
              } else {
                shareBtn.setAttribute('data-stage-pressed', prevPressedAttr);
              }
            } catch {
              // Ignore if iframe unloaded/navigated during cancellation.
            }
          };

          try {
            shareBtn.setAttribute('data-stage-pressed', 'true');
            shareBtn.style.transform = 'translateY(3px)';
            shareBtn.style.boxShadow = 'none';
            shareBtn.style.backgroundColor = 'var(--red-dark)';

            const held = await waitMs(runId, AUTOPLAY_SHARE_PRESS_MS, iframe);
            if (!held) return;
            if (!shareBtn.isConnected || shareBtn.disabled) return;

            activeRunIdRef.current = 0;
            activeRunKindRef.current = null;
            shareBtn.click();
          } catch {
            // Ignore if iframe unloaded/navigated during cancellation.
          } finally {
            restoreBtnStyle();
          }
        } else {
          activeRunIdRef.current = 0;
          activeRunKindRef.current = null;
          try {
            shareBtn.click();
          } catch {
            // Ignore if iframe unloaded/navigated during cancellation.
          }
        }
      }
    },
    [pollFor, typeIntoTextarea, waitMs],
  );

  const startPendingRun = useCallback(() => {
    const pending = pendingRunRef.current;
    const iframe = iframeRef.current;
    if (!pending || !iframe) return;

    pendingRunRef.current = null;
    clearTimers();

    if (pending.kind === 'safety') {
      void runSafetyTake(pending.id, iframe);
    } else {
      void runAutoplayTake(pending.id, iframe);
    }
  }, [clearTimers, runAutoplayTake, runSafetyTake]);

  useEffect(() => {
    if (!readAutoplay()) {
      return () => {
        cancelAutomation();
      };
    }

    const nextRunId = ++runSeqRef.current;
    pendingRunRef.current = { id: nextRunId, kind: 'autoplay' };
    activeRunIdRef.current = nextRunId;
    activeRunKindRef.current = 'autoplay';

    const ctx = getIframeContext(iframeRef.current);
    if (ctx && ctx.doc.readyState === 'complete' && ctx.doc.body.childElementCount > 0) {
      startPendingRun();
    }

    return () => {
      cancelAutomation();
    };
  }, [cancelAutomation, startPendingRun]);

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
            if (prev) {
              const resumeAutoplay =
                activeRunKindRef.current === 'autoplay' || pendingRunRef.current?.kind === 'autoplay';
              cancelAutomation();
              if (resumeAutoplay) {
                const nextRunId = ++runSeqRef.current;
                pendingRunRef.current = { id: nextRunId, kind: 'autoplay' };
                activeRunIdRef.current = nextRunId;
                activeRunKindRef.current = 'autoplay';
              }
              const nextId = ++iframeIdSeqRef.current;
              activeSlotIdRef.current = nextId;
              setActiveIframeId(nextId);
              setIframeSlots([{ id: nextId, src: iframeUrlForMode(false), role: 'active' }]);
            }
            return false;
          });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [cancelAutomation]);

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
      cancelAutomation();
      clearCalloutExitTimer();
      setSafetyDemo(false);
      setSafetySwitch(false);
      setStitchCallout(null);
      setCalloutResultRevealed(false);
      setCalloutExiting(false);
      setReceivedLabel(data.label);
      setPayoffStage('none');
      setHandoff(true);
      setSendCount((n) => n + 1);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [cancelAutomation, clearCalloutExitTimer]);

  useEffect(() => {
    const poll = () => {
      const ctx = getIframeContext(iframeRef.current);
      if (!ctx) return;
      const { doc } = ctx;

      if (doc.querySelector('[data-testid="still-screen"], [data-testid="soft-fail-screen"]')) {
        clearCalloutExitTimer();
        setOwnerScreen('still');
        setHandoff(false);
        setStitchCallout(null);
        setCalloutResultRevealed(false);
        setCalloutExiting(false);
        return;
      }

      if (
        doc.querySelector(
          '[data-testid="stitch-controls"], [data-testid="stitch-controls-pending"], .care-tag-slot',
        )
      ) {
        setOwnerScreen('stitch');
        setHandoff(false);

        const isPending = Boolean(
          doc.querySelector('[data-testid="stitch-checking"]') ||
            doc.querySelector('.care-tag-stage[data-pending="true"]'),
        );
        if (isPending) {
          clearCalloutExitTimer();
          setStitchCallout(null);
          setCalloutResultRevealed(false);
          setCalloutExiting(false);
          return;
        }

        const rawMove = stripQuotes(doc.querySelector('.care-tag__move')?.textContent ?? '');
        const rawPhrase = stripQuotes(
          doc.querySelector('[data-phrase-row="move"]')?.textContent ?? '',
        );
        const hasRambleNote = Boolean(doc.querySelector('[data-testid="care-tag-ramble"]'));

        if (rawMove && rawMove.toLowerCase() === DEMO_LABEL.move.toLowerCase()) {
          setStitchCallout((prev) =>
            prev &&
            prev.phrase === SCRIPTED_CALLOUT.phrase &&
            prev.result === SCRIPTED_CALLOUT.result
              ? prev
              : SCRIPTED_CALLOUT,
          );
        } else if (rawPhrase && rawMove) {
          setStitchCallout((prev) =>
            prev && prev.phrase === rawPhrase && prev.result === rawMove
              ? prev
              : { phrase: rawPhrase, result: rawMove },
          );
        } else if (hasRambleNote && !isLiveRef.current) {
          setStitchCallout((prev) =>
            prev &&
            prev.phrase === SCRIPTED_CALLOUT.phrase &&
            prev.result === SCRIPTED_CALLOUT.result
              ? prev
              : SCRIPTED_CALLOUT,
          );
        }
        return;
      }

      if (doc.querySelector('[data-testid="screen-swap"]')) {
        setOwnerScreen('swap');
        return;
      }

      clearCalloutExitTimer();
      setOwnerScreen('basket');
      setHandoff(false);
      setStitchCallout(null);
      setCalloutResultRevealed(false);
      setCalloutExiting(false);
    };

    poll();
    const id = window.setInterval(poll, POLL_MS);
    return () => window.clearInterval(id);
  }, [activeIframeId, clearCalloutExitTimer]);

  // Poll via rAF inside the left iframe to reveal the callout result text at the exact frame
  // the CareTag stitch thread lands on the `move` row.
  useEffect(() => {
    if (!stitchCallout) {
      setCalloutResultRevealed(false);
      return;
    }
    if (calloutResultRevealed) return;

    let rafId = 0;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const ctx = getIframeContext(iframeRef.current);
      if (ctx && isMoveRowRevealed(ctx.doc, ctx.win)) {
        setCalloutResultRevealed(true);
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    tick();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [stitchCallout, calloutResultRevealed, activeIframeId]);

  useEffect(() => {
    if (sendCount === 0 || prefersReducedMotion()) {
      setThreadRunning(false);
      return;
    }
    setThreadRunning(true);
    const id = window.setTimeout(() => setThreadRunning(false), HANDOFF_PULSE_MS);
    return () => window.clearTimeout(id);
  }, [sendCount]);

  const handleChatPhaseChange = useCallback((phase: ChatPhase) => {
    if (phase >= 4) {
      setPayoffStage('reply');
    } else if (phase >= 3) {
      setPayoffStage('ask');
    } else {
      setPayoffStage('none');
    }
  }, []);

  const handleIframeLoad = useCallback(
    (slotId: number) => {
      if (slotId === activeSlotIdRef.current) {
        startPendingRun();
      }
    },
    [startPendingRun],
  );

  function resetStage(armRunKind: RunKind | null = null, liveOverride?: boolean) {
    cancelAutomation();
    const nextLive = liveOverride ?? isLiveRef.current;
    const nextSrc = iframeUrlForMode(armRunKind === 'safety' ? false : nextLive);
    if (armRunKind) {
      const nextRunId = ++runSeqRef.current;
      pendingRunRef.current = { id: nextRunId, kind: armRunKind };
      activeRunIdRef.current = nextRunId;
      activeRunKindRef.current = armRunKind;
    }
    const nextId = ++iframeIdSeqRef.current;
    activeSlotIdRef.current = nextId;
    setActiveIframeId(nextId);
    setIframeSlots([{ id: nextId, src: nextSrc, role: 'active' }]);
    setSafetyDemo(armRunKind === 'safety');
    setSafetySwitch(false);
    clearHeadlineTimer();
    const resetHeadline = armRunKind === 'safety' ? HEADLINE_SAFETY : HEADLINE_IDLE;
    targetHeadlineRef.current = resetHeadline;
    setDisplayedHeadline(resetHeadline);
    setHeadlinePhase('idle');
    clearCalloutExitTimer();
    setStitchCallout(null);
    setCalloutResultRevealed(false);
    setCalloutExiting(false);
    setReceivedLabel(null);
    setSendCount(0);
    setThreadRunning(false);
    setPayoffStage('none');
    setOwnerScreen('basket');
    setHandoff(false);
  }

  function handleReplay() {
    resetStage('autoplay');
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
    resetStage(null, nextLive);
  }

  const prepareSafetyTransition = useCallback(
    async (runId: number, stagingId: number, stagingSrc: string) => {
      const startedAt = Date.now();
      const readyIframe = await new Promise<HTMLIFrameElement | null>((resolve) => {
        let settled = false;
        let rafId = 0;

        const finish = (el: HTMLIFrameElement | null) => {
          if (settled) return;
          settled = true;
          if (rafId) window.cancelAnimationFrame(rafId);
          cancelCallbacksRef.current.delete(onCancel);
          resolve(el);
        };
        const onCancel = () => finish(null);
        cancelCallbacksRef.current.add(onCancel);

        const check = () => {
          if (activeRunIdRef.current !== runId) {
            finish(null);
            return;
          }
          const el = slotElsRef.current.get(stagingId) ?? null;
          const ctx = getIframeContext(el);
          if (ctx) {
            try {
              const textarea =
                ctx.doc.querySelector<HTMLTextAreaElement>('[data-testid="ramble-input"]') ??
                ctx.doc.querySelector<HTMLTextAreaElement>('textarea');
              const stitchBtn =
                findButton(ctx.doc, 'stitch-btn') ??
                findButton(ctx.doc, null, /^stitch$/i) ??
                ctx.doc.querySelector<HTMLButtonElement>('form button[type="submit"]');
              if (textarea && stitchBtn) {
                finish(el);
                return;
              }
            } catch {
              // Ignore transient DOM access while iframe mounts.
            }
          }
          if (Date.now() - startedAt >= BASKET_WAIT_MS) {
            finish(el);
            return;
          }
          rafId = window.requestAnimationFrame(check);
        };

        rafId = window.requestAnimationFrame(check);
      });

      if (!readyIframe || activeRunIdRef.current !== runId) return;

      // Finish any entrance animation (.screen-stage screenIn) on the hidden staging Basket so it is fully opaque before the cut.
      const readyCtx = getIframeContext(readyIframe);
      if (readyCtx) {
        const animEls = readyCtx.doc.querySelectorAll<HTMLElement>('.screen-stage, .screen');
        for (const el of animEls) {
          if (typeof el.getAnimations !== 'function') continue;
          for (const anim of el.getAnimations()) {
            try {
              const timing = anim.effect?.getComputedTiming();
              if (timing?.iterations !== Infinity) {
                anim.finish();
              }
            } catch {
              // Ignore non-finishing animations.
            }
          }
        }
      }

      // Wait two animation frames inside the staging iframe window so the rough-day Basket is painted before the cut.
      const rafWin = readyCtx?.win ?? window;
      const painted = await new Promise<boolean>((resolve) => {
        let settled = false;
        let raf1 = 0;
        let raf2 = 0;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          if (raf1) rafWin.cancelAnimationFrame(raf1);
          if (raf2) rafWin.cancelAnimationFrame(raf2);
          cancelCallbacksRef.current.delete(onCancel);
          resolve(ok);
        };
        const onCancel = () => finish(false);
        cancelCallbacksRef.current.add(onCancel);
        raf1 = rafWin.requestAnimationFrame(() => {
          if (activeRunIdRef.current !== runId) {
            finish(false);
            return;
          }
          raf2 = rafWin.requestAnimationFrame(() => {
            finish(activeRunIdRef.current === runId);
          });
        });
      });

      if (!painted || activeRunIdRef.current !== runId) return;

      const reduced = prefersReducedMotion();
      iframeRef.current = readyIframe;
      activeSlotIdRef.current = stagingId;
      setActiveIframeId(stagingId);

      // Clean cut: replace iframe, captions, headline, phones, payoff, and right chat in the same frame.
      setIframeSlots([{ id: stagingId, src: stagingSrc, role: 'active' }]);
      if (reduced) {
        setSafetySwitch(false);
      } else {
        setSafetySwitch(true);
        safetySwitchTimerRef.current = window.setTimeout(() => {
          safetySwitchTimerRef.current = null;
          setSafetySwitch(false);
        }, SAFETY_POST_CUT_MS);
      }

      clearCalloutExitTimer();
      setSafetyDemo(true);
      setOwnerScreen('basket');
      setHandoff(false);
      setReceivedLabel(null);
      setSendCount(0);
      setThreadRunning(false);
      setPayoffStage('none');
      setStitchCallout(null);
      setCalloutResultRevealed(false);
      setCalloutExiting(false);

      if (!reduced) {
        if (!(await waitMs(runId, SAFETY_POST_CUT_MS, readyIframe))) return;
      }

      void runSafetyTake(runId, readyIframe);
    },
    [clearCalloutExitTimer, runSafetyTake, waitMs],
  );

  function handleSafetyGate() {
    cancelAutomation();
    const runId = ++runSeqRef.current;
    activeRunIdRef.current = runId;
    activeRunKindRef.current = 'safety';

    const stagingSrc = iframeUrlForMode(false);
    const stagingId = ++iframeIdSeqRef.current;

    // Keep the current shot completely intact while the new Basket iframe mounts behind it.
    setIframeSlots((prev) => {
      const currentActive = prev.find((slot) => slot.role === 'active');
      if (!currentActive) {
        return [{ id: stagingId, src: stagingSrc, role: 'staging' }];
      }
      return [currentActive, { id: stagingId, src: stagingSrc, role: 'staging' }];
    });

    void prepareSafetyTransition(runId, stagingId, stagingSrc);
  }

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
    ? HEADLINE_SAFETY
    : focusState === 'handoff'
      ? HEADLINE_HANDOFF
      : ownerScreen === 'swap'
        ? HEADLINE_SWAP
        : focusState === 'stitch'
          ? HEADLINE_STITCH
          : HEADLINE_IDLE;

  useLayoutEffect(() => {
    const prevTarget = targetHeadlineRef.current;
    const changed = prevTarget !== storyHeadline;
    targetHeadlineRef.current = storyHeadline;

    // Instant swap on Safety gate cut, safety mode, or reduced motion (same frame as phones change).
    if (safetySwitch || isSafety || prefersReducedMotion()) {
      clearHeadlineTimer();
      setDisplayedHeadline(storyHeadline);
      setHeadlinePhase('idle');
      return;
    }

    if (!changed) return;

    // If a fade-out is already underway, let it finish and swap into the latest target headline.
    if (headlinePhaseRef.current === 'exiting' && headlineTimerRef.current !== null) {
      return;
    }

    // Sequential fade: fade out outgoing headline (100ms), then swap text and fade in incoming (120ms).
    clearHeadlineTimer();
    setHeadlinePhase('exiting');
    setHeadlineAnimKey((k) => k + 1);

    headlineTimerRef.current = window.setTimeout(() => {
      const nextText = targetHeadlineRef.current;
      setDisplayedHeadline(nextText);
      setHeadlinePhase('entering');
      setHeadlineAnimKey((k) => k + 1);

      headlineTimerRef.current = window.setTimeout(() => {
        headlineTimerRef.current = null;
        setHeadlinePhase('idle');
      }, HEADLINE_FADE_IN_MS);
    }, HEADLINE_FADE_OUT_MS);
  }, [storyHeadline, safetySwitch, isSafety, clearHeadlineTimer]);

  useLayoutEffect(() => {
    if (ownerScreen === 'swap' && !isSafety && !handoff) {
      if (!stitchCallout) return;
      if (prefersReducedMotion()) {
        clearCalloutExitTimer();
        setStitchCallout(null);
        setCalloutResultRevealed(false);
        setCalloutExiting(false);
        return;
      }
      if (!calloutExiting) {
        setCalloutExiting(true);
        clearCalloutExitTimer();
        calloutExitTimerRef.current = window.setTimeout(() => {
          calloutExitTimerRef.current = null;
          setStitchCallout(null);
          setCalloutResultRevealed(false);
          setCalloutExiting(false);
        }, CALLOUT_FADEOUT_MS);
      }
      return;
    }

    if (ownerScreen === 'stitch' && !isSafety && !handoff) {
      if (calloutExiting) {
        clearCalloutExitTimer();
        setCalloutExiting(false);
      }
      return;
    }

    if (calloutExiting || calloutExitTimerRef.current !== null) {
      clearCalloutExitTimer();
      setCalloutExiting(false);
    }
  }, [ownerScreen, isSafety, handoff, stitchCallout, calloutExiting, clearCalloutExitTimer]);

  const {
    isNarrow,
    scale,
    payoffSlotH,
    topSafe,
    safeX,
    headlineW,
    phonesZoneLeft,
    deckBottomGap,
  } = metrics;
  const scaledPhoneW = PHONE_W * scale;
  const scaledPhoneH = PHONE_H * scale;
  const focusedShadow = Math.ceil(PHONE_SHADOW * scale * (isNarrow ? 1 : FOCUS_UP));

  const leftFocused = focusState === 'stitch' || focusState === 'safety';
  const rightFocused = focusState === 'handoff';
  const showRightOnNarrow = focusState === 'handoff';

  const leftFactor = isNarrow ? 1 : leftFocused ? FOCUS_UP : rightFocused ? FOCUS_DOWN : 1;
  const rightFactor = isNarrow ? 1 : rightFocused ? FOCUS_UP : leftFocused ? FOCUS_DOWN : 1;

  const shiftIn = scaledPhoneW * SHIFT_IN_RATIO;
  const shiftOut = scaledPhoneW * SHIFT_OUT_RATIO;

  const leftTx = isNarrow ? 0 : leftFocused ? shiftIn : rightFocused ? -shiftOut : 0;
  const rightTx = isNarrow ? 0 : rightFocused ? -shiftIn : leftFocused ? shiftOut : 0;

  const leftOpacity = isNarrow ? 1 : rightFocused ? DIM_OPACITY : 1;
  const rightOpacity = isNarrow ? 1 : leftFocused ? DIM_OPACITY : 1;

  const leftCaptionDy = isNarrow ? 0 : -((leftFactor - 1) * scaledPhoneH) / 2;
  const rightCaptionDy = isNarrow ? 0 : -((rightFactor - 1) * scaledPhoneH) / 2;

  // Keep the red connecting thread centred in the live gap between the two phone bezels.
  const leftRightEdge =
    -THREAD_GAP / 2 - scaledPhoneW / 2 + leftTx + (leftFactor * scaledPhoneW) / 2;
  const rightLeftEdge =
    THREAD_GAP / 2 + scaledPhoneW / 2 + rightTx - (rightFactor * scaledPhoneW) / 2;
  const liveGap = Math.max(40, rightLeftEdge - leftRightEdge);
  const threadTx = (leftRightEdge + rightLeftEdge) / 2;
  const threadScale = Math.min(1, Math.max(0.5, (liveGap - 16) / THREAD_SPAN));
  const threadOpacity = isSafety ? 0 : focusState === 'stitch' ? 0.45 : 1;

  const arenaStyle = isNarrow
    ? {
        paddingTop: '4px',
        paddingRight: `${NARROW_GUTTER}px`,
        paddingBottom: `${deckBottomGap}px`,
        paddingLeft: `${NARROW_GUTTER}px`,
      }
    : {
        paddingTop: `${topSafe}px`,
        paddingRight: `${safeX}px`,
        paddingBottom: `${deckBottomGap}px`,
        paddingLeft: `${phonesZoneLeft}px`,
      };
  const payoffSlotStyle = isNarrow
    ? {
        height: `${payoffSlotH}px`,
        paddingLeft: `${NARROW_GUTTER}px`,
        paddingRight: `${NARROW_GUTTER}px`,
        paddingBottom: '6px',
      }
    : {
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
    zIndex: isNarrow ? (showRightOnNarrow ? 1 : 2) : leftFocused ? 2 : 1,
  };
  const rightColStyle = {
    transform: `translate3d(${rightTx.toFixed(2)}px, 0, 0)`,
    opacity: rightOpacity,
    zIndex: isNarrow ? (showRightOnNarrow ? 2 : 1) : rightFocused ? 2 : 1,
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

  const leftCornerContent = (
    <>
      <span className="stage-demo-label" data-testid="stage-demo-label">
        Dramatised demo
      </span>
      <span className="stage-mode-sep" aria-hidden="true">
        ·
      </span>
      {liveSupported && !IS_RECORD ? (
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
    </>
  );

  const rightCornerContent = (
    <span style={IS_RECORD ? { display: 'contents', visibility: 'hidden' } : { display: 'contents' }}>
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
    </span>
  );

  const renderHeadlineText = (text: string) => {
    const idx = text.indexOf('Jie Wen');
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <span className="stage-nowrap">Jie Wen</span>
        {text.slice(idx + 'Jie Wen'.length)}
      </>
    );
  };

  const headlineStack = (
    <div className="stage-headline-stack">
      <h1
        key={headlineAnimKey}
        className={
          headlinePhase === 'exiting'
            ? 'stage-headline-text stage-headline-text--exiting'
            : headlinePhase === 'entering'
              ? 'stage-headline-text stage-headline-text--entering'
              : 'stage-headline-text'
        }
      >
        {renderHeadlineText(displayedHeadline)}
      </h1>
    </div>
  );

  const isStitchHeadlineAnchor =
    displayedHeadline === HEADLINE_STITCH ||
    displayedHeadline === HEADLINE_SWAP ||
    (!isSafety && !handoff && focusState === 'stitch' && Boolean(stitchCallout));

  return (
    <div
      className={isNarrow ? 'stage-root stage-root--narrow' : 'stage-root'}
      data-testid="stage-root"
      data-focus={focusState}
      data-safety={isSafety ? 'true' : 'false'}
      data-safety-switch={safetySwitch ? 'true' : 'false'}
      data-narrow={isNarrow ? 'true' : 'false'}
    >
      <div className="stage-layout">
        {isNarrow && (
          <div
            className="stage-headline stage-headline--narrow"
            data-testid="stage-headline"
            data-visible="true"
          >
            {headlineStack}
          </div>
        )}

        <div className="stage-arena" style={arenaStyle}>
          <div className="stage-deck" style={{ paddingBottom: `${focusedShadow}px` }}>
            <section
              className={
                isNarrow && showRightOnNarrow
                  ? 'stage-col stage-col--narrow-hidden'
                  : 'stage-col'
              }
              style={leftColStyle}
              data-emphasis={
                isNarrow
                  ? showRightOnNarrow
                    ? 'hidden'
                    : 'normal'
                  : leftFocused
                    ? 'up'
                    : rightFocused
                      ? 'down'
                      : 'normal'
              }
              aria-hidden={isNarrow && showRightOnNarrow ? true : undefined}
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
                    {iframeSlots.map((slot) => {
                      const isActiveSlot = slot.role === 'active';
                      return (
                        <iframe
                          key={slot.id}
                          ref={(el) => {
                            if (el) {
                              slotElsRef.current.set(slot.id, el);
                              if (slot.id === activeSlotIdRef.current) {
                                iframeRef.current = el;
                              }
                            } else {
                              slotElsRef.current.delete(slot.id);
                              if (iframeRef.current && slot.id === activeSlotIdRef.current) {
                                iframeRef.current = null;
                              }
                            }
                          }}
                          src={slot.src}
                          onLoad={() => handleIframeLoad(slot.id)}
                          title="Kai's phone — Care Label"
                          className={`stage-iframe stage-iframe-layer stage-iframe-layer--${slot.role}`}
                          data-testid={isActiveSlot ? 'stage-left-iframe' : undefined}
                          aria-hidden={isActiveSlot ? undefined : true}
                          tabIndex={isActiveSlot ? undefined : -1}
                        />
                      );
                    })}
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
              className={
                isNarrow && !showRightOnNarrow
                  ? 'stage-col stage-col--narrow-hidden'
                  : 'stage-col'
              }
              style={rightColStyle}
              data-emphasis={
                isNarrow
                  ? showRightOnNarrow
                    ? 'normal'
                    : 'hidden'
                  : rightFocused
                    ? 'up'
                    : leftFocused
                      ? 'down'
                      : 'normal'
              }
              aria-hidden={isNarrow && !showRightOnNarrow ? true : undefined}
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
                      onPhaseChange={handleChatPhaseChange}
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="stage-payoff-slot" style={payoffSlotStyle} aria-live="polite">
          {payoffStage !== 'none' && (
            <figure
              key={`payoff-${sendCount}`}
              className="stage-payoff"
              data-testid="stage-payoff"
              data-payoff-stage={payoffStage}
            >
              <div className="stage-payoff-quote-stack">
                <blockquote
                  className={
                    payoffStage === 'ask'
                      ? 'stage-payoff-quote stage-payoff-quote--active'
                      : 'stage-payoff-quote stage-payoff-quote--hidden'
                  }
                  data-testid={
                    payoffStage === 'ask' ? 'stage-payoff-quote' : 'stage-payoff-quote-ask'
                  }
                  aria-hidden={payoffStage !== 'ask'}
                >
                  &ldquo;{resolvedAsk}&rdquo;
                </blockquote>
                <blockquote
                  className={
                    payoffStage === 'reply'
                      ? 'stage-payoff-quote stage-payoff-quote--active'
                      : 'stage-payoff-quote stage-payoff-quote--hidden'
                  }
                  data-testid={
                    payoffStage === 'reply' ? 'stage-payoff-quote' : 'stage-payoff-quote-reply'
                  }
                  aria-hidden={payoffStage !== 'reply'}
                >
                  &ldquo;{PAYOFF_REPLY_TEXT}&rdquo;
                </blockquote>
              </div>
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

        {isNarrow && (
          <footer className="stage-narrow-controls" data-testid="stage-narrow-controls">
            <div className="stage-narrow-controls-left">{leftCornerContent}</div>
            <div className="stage-narrow-controls-right">{rightCornerContent}</div>
          </footer>
        )}
      </div>

      {!isNarrow && (
        <div
          className={
            isStitchHeadlineAnchor ? 'stage-headline stage-headline--stitch' : 'stage-headline'
          }
          style={headlineStyle}
          data-testid="stage-headline"
          data-visible="true"
        >
          {headlineStack}
          {!isSafety && !handoff && focusState === 'stitch' && stitchCallout && (
            <div
              className={calloutExiting ? 'stage-callout stage-callout--exiting' : 'stage-callout'}
              data-testid="stage-callout"
              data-result-revealed={calloutResultRevealed ? 'true' : 'false'}
              data-exiting={calloutExiting ? 'true' : 'false'}
              aria-hidden={calloutExiting ? true : undefined}
              aria-label={`${stitchCallout.phrase} becomes ${stitchCallout.result}`}
            >
              <p className="stage-callout-source" data-testid="stage-callout-source">
                &ldquo;{stitchCallout.phrase}&rdquo;
              </p>
              <svg
                className="stage-callout-stitch"
                width="16"
                height="36"
                viewBox="0 0 16 36"
                fill="none"
                aria-hidden="true"
              >
                <circle cx="8" cy="4" r="3" fill="#B33024" />
                <line
                  x1="8"
                  y1="8"
                  x2="8"
                  y2="28"
                  stroke="#B33024"
                  strokeWidth="2.5"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
                <circle cx="8" cy="32" r="3" fill="#B33024" />
              </svg>
              <p
                className={
                  calloutResultRevealed
                    ? 'stage-callout-result stage-callout-result--revealed'
                    : 'stage-callout-result'
                }
                data-testid="stage-callout-result"
                data-revealed={calloutResultRevealed ? 'true' : 'false'}
                aria-hidden={!calloutResultRevealed}
              >
                {stitchCallout.result}
              </p>
            </div>
          )}
        </div>
      )}

      {!isNarrow && (
        <>
          <div
            className="stage-corner-left"
            style={{ left: `${safeX}px`, bottom: `${BOTTOM_SAFE}px` }}
          >
            {leftCornerContent}
          </div>

          <div
            className="stage-corner-right"
            style={{ right: `${safeX}px`, bottom: `${BOTTOM_SAFE}px` }}
          >
            {rightCornerContent}
          </div>
        </>
      )}
    </div>
  );
}
