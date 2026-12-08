import { useCallback, useEffect, useRef, useState } from 'react';
import { DEMO_LABEL, DEMO_RAMBLE, HEAVY_RAMBLE } from '../demo';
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
// Visible typing durations & automation polling cadence/timeouts.
const SAFETY_TYPE_DURATION_MS = 1500;
const AUTOPLAY_TYPE_DURATION_MS = 1200;
const TYPE_MIN_STEP = 2;
const POLL_MS = 120;
const AUTOPLAY_POLL_MS = 60;
const BASKET_WAIT_MS = 6000;
const SAMPLE_TYPE_WAIT_MS = 6000;
const STITCH_WAIT_MS = 20000;
const PREVIEW_WAIT_MS = 10000;
const AUTOPLAY_PRE_SAMPLE_MS = 100;
const AUTOPLAY_POST_RAMBLE_MS = 240;
const AUTOPLAY_POST_STITCH_MS = 1750;
const AUTOPLAY_POST_PREVIEW_MS = 2100;
const REDUCED_BEAT_MS = 180;

type OwnerScreen = 'basket' | 'stitch' | 'swap' | 'still';
type FocusState = 'idle' | 'stitch' | 'handoff' | 'safety';
type RunKind = 'autoplay' | 'safety';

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
  const [stitchCallout, setStitchCallout] = useState<StitchCallout | null>(null);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isLiveRef = useRef<boolean>(isLive);
  isLiveRef.current = isLive;

  const runSeqRef = useRef<number>(0);
  const pendingRunRef = useRef<PendingRun | null>(null);
  const activeRunIdRef = useRef<number>(0);
  const activeRunKindRef = useRef<RunKind | null>(null);
  const timersRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const cancelCallbacksRef = useRef<Set<() => void>>(new Set());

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
        80,
      );
      if (previewOutcome !== 'ready') return;

      // Hold on Preview, then tap "Show on Jie Wen's phone" to trigger handoff + chat sequence.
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
        activeRunIdRef.current = 0;
        activeRunKindRef.current = null;
        try {
          shareBtn.click();
        } catch {
          // Ignore if iframe unloaded/navigated during cancellation.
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
              setIframeKey((k) => k + 1);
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
      setSafetyDemo(false);
      setStitchCallout(null);
      setReceivedLabel(data.label);
      setPayoffVisible(false);
      setHandoff(true);
      setSendCount((n) => n + 1);
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [cancelAutomation]);

  useEffect(() => {
    const poll = () => {
      const ctx = getIframeContext(iframeRef.current);
      if (!ctx) return;
      const { doc } = ctx;

      if (doc.querySelector('[data-testid="still-screen"], [data-testid="soft-fail-screen"]')) {
        setOwnerScreen('still');
        setHandoff(false);
        setStitchCallout(null);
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
          setStitchCallout(null);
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

      setOwnerScreen('basket');
      setHandoff(false);
      setStitchCallout(null);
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
    startPendingRun();
  }, [startPendingRun]);

  function resetStage(armRunKind: RunKind | null = null) {
    cancelAutomation();
    if (armRunKind) {
      const nextRunId = ++runSeqRef.current;
      pendingRunRef.current = { id: nextRunId, kind: armRunKind };
      activeRunIdRef.current = nextRunId;
      activeRunKindRef.current = armRunKind;
    }
    setSafetyDemo(armRunKind === 'safety');
    setStitchCallout(null);
    setReceivedLabel(null);
    setSendCount(0);
    setThreadRunning(false);
    setPayoffVisible(false);
    setOwnerScreen('basket');
    setHandoff(false);
    setIframeKey((k) => k + 1);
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
    resetStage(null);
  }

  function handleSafetyGate() {
    resetStage('safety');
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
        className={focusState === 'stitch' ? 'stage-headline stage-headline--stitch' : 'stage-headline'}
        style={headlineStyle}
        data-testid="stage-headline"
        data-visible="true"
      >
        <h1 key={storyHeadline} className="stage-headline-text">
          {storyHeadline}
        </h1>
        {!isSafety && !handoff && focusState === 'stitch' && stitchCallout && (
          <div
            className="stage-callout"
            data-testid="stage-callout"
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
            <p className="stage-callout-result" data-testid="stage-callout-result">
              {stitchCallout.result}
            </p>
          </div>
        )}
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
