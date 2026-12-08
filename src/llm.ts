// Client LLM + safety adapter for Care Label.
import type { CareLabel, CareSymbol, StitchOutcome } from './types';
import { isDemoRamble, scriptedStitch } from './demo';
import { screen, screenLabel } from './safety';

const VALID_SYMBOLS = new Set<CareSymbol>(['listen', 'sort', 'distract']);
const STITCH_CLIENT_TIMEOUT_MS = 6500;
const CHECK_CLIENT_TIMEOUT_MS = 6500;
const TRANSCRIBE_CLIENT_TIMEOUT_MS = 12000;
const HEALTH_TIMEOUT_MS = 2000;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

let cachedLivePromise: Promise<boolean> | null = null;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === 'AbortError';
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function validateLabel(raw: unknown, fallbackOwner: string): CareLabel | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  if (!Array.isArray(obj.mine) || obj.mine.length < 1 || obj.mine.length > 2) return null;
  const mine: CareSymbol[] = [];
  for (const item of obj.mine) {
    if (typeof item !== 'string' || !VALID_SYMBOLS.has(item as CareSymbol)) return null;
    if (!mine.includes(item as CareSymbol)) mine.push(item as CareSymbol);
  }
  if (mine.length < 1 || mine.length > 2) return null;

  const move = typeof obj.move === 'string' ? obj.move.trim() : '';
  const jio = typeof obj.jio === 'string' ? obj.jio.trim() : '';
  const dont = typeof obj.dont === 'string' ? obj.dont.trim() : '';
  if (!move || !jio || !dont) return null;
  if (move.length > 120 || jio.length > 120 || dont.length > 120) return null;

  const rawOwner = typeof obj.owner === 'string' ? obj.owner.trim() : '';
  const owner = fallbackOwner || rawOwner || 'Me';

  return {
    owner: owner.slice(0, 40),
    mine,
    move,
    jio,
    dont,
    loopIn: { kind: 'none' },
    source: obj.source === 'vibes' ? 'vibes' : 'ramble',
  };
}

export async function stitch(
  ramble: string,
  opts: { demo: boolean; owner?: string },
): Promise<StitchOutcome> {
  try {
    const trimmed = typeof ramble === 'string' ? ramble.trim() : '';

    // 1. Client deterministic pre-screen runs FIRST (even on short text like "kms").
    const pre = screen(trimmed);
    if (pre.level === 'clear') return { ok: false, reason: 'risk' };
    if (pre.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };

    if (opts.owner) {
      const ownerScreen = screen(opts.owner);
      if (ownerScreen.level === 'clear') return { ok: false, reason: 'risk' };
      if (ownerScreen.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };
    }

    if (trimmed.length < 8) return { ok: false, reason: 'unclear' };

    const clientScreenPassed = true;
    const resolvedOwner = opts.owner?.trim() || (isDemoRamble(trimmed) ? 'Kai' : 'Me');

    // 2. Scripted demo path.
    if (opts.demo) {
      await delay(600);
      const label = scriptedStitch(trimmed, resolvedOwner);
      const draftCheck = screenLabel(label);
      if (draftCheck.level === 'clear') return { ok: false, reason: 'risk' };
      if (draftCheck.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };
      return { ok: true, label, mode: 'scripted' };
    }

    // 3. Live path via POST /api/stitch (6.5 s timeout).
    let res: Response;
    try {
      res = await fetchWithTimeout(
        '/api/stitch',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ramble: trimmed, owner: resolvedOwner }),
        },
        STITCH_CLIENT_TIMEOUT_MS,
      );
    } catch (err) {
      // Network error or timeout -> fall back to scriptedStitch ONLY IF client screen passed.
      if (clientScreenPassed && (isAbortError(err) || err instanceof TypeError)) {
        const fallback = scriptedStitch(trimmed, resolvedOwner);
        const fallbackCheck = screenLabel(fallback);
        if (fallbackCheck.level === 'none') {
          return { ok: true, label: fallback, mode: 'scripted' };
        }
      }
      return { ok: false, reason: 'check-failed' };
    }

    // 429 (rate limited / busy) or 5xx (503 no-key, 502 upstream error, 504 timeout) ->
    // fall back to scripted output ONLY IF the client safety screen passed.
    if (res.status === 429 || res.status >= 500) {
      if (clientScreenPassed) {
        const fallback = scriptedStitch(trimmed, resolvedOwner);
        const fallbackCheck = screenLabel(fallback);
        if (fallbackCheck.level === 'none') {
          return { ok: true, label: fallback, mode: 'scripted' };
        }
      }
      return { ok: false, reason: 'check-failed' };
    }

    if (!res.ok) {
      return { ok: false, reason: 'check-failed' };
    }

    const data = (await res.json()) as {
      label?: unknown;
      blocked?: string;
    };

    if (data && data.blocked) {
      return {
        ok: false,
        reason: data.blocked === 'ambiguous' ? 'ambiguous' : 'risk',
      };
    }

    const label = validateLabel(data?.label, resolvedOwner);
    if (!label) return { ok: false, reason: 'check-failed' };

    // Final client-side deterministic check on the returned draft before release.
    const finalScreen = screenLabel(label);
    if (finalScreen.level === 'clear') return { ok: false, reason: 'risk' };
    if (finalScreen.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };

    return { ok: true, label, mode: 'live' };
  } catch {
    return { ok: false, reason: 'check-failed' };
  }
}

export async function checkDraft(
  label: CareLabel,
  opts: { demo: boolean },
): Promise<{ ok: boolean; reason?: 'risk' | 'ambiguous' | 'check-failed' | 'timeout' }> {
  try {
    const local = screenLabel(label);
    if (local.level === 'clear') return { ok: false, reason: 'risk' };
    if (local.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };

    if (opts.demo) return { ok: true };

    let res: Response;
    try {
      res = await fetchWithTimeout(
        '/api/check',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ label }),
        },
        CHECK_CLIENT_TIMEOUT_MS,
      );
    } catch (err) {
      if (isAbortError(err)) return { ok: false, reason: 'timeout' };
      return { ok: false, reason: 'check-failed' };
    }

    if (res.status === 504) return { ok: false, reason: 'timeout' };
    if (res.status === 429) return { ok: false, reason: 'check-failed' };

    let data: { ok?: unknown; reason?: unknown } | null = null;
    try {
      data = (await res.json()) as { ok?: unknown; reason?: unknown };
    } catch {
      return { ok: false, reason: 'check-failed' };
    }

    if (res.ok && data?.ok === true) return { ok: true };

    if (
      data?.reason === 'risk' ||
      data?.reason === 'ambiguous' ||
      data?.reason === 'timeout' ||
      data?.reason === 'check-failed'
    ) {
      return { ok: false, reason: data.reason };
    }

    return { ok: false, reason: 'check-failed' };
  } catch {
    return { ok: false, reason: 'check-failed' };
  }
}

export async function transcribe(audio: Blob): Promise<string | null> {
  try {
    if (!audio || audio.size === 0 || audio.size > MAX_AUDIO_BYTES) return null;
    const res = await fetchWithTimeout(
      '/api/transcribe',
      {
        method: 'POST',
        headers: { 'content-type': audio.type || 'audio/webm' },
        body: audio,
      },
      TRANSCRIBE_CLIENT_TIMEOUT_MS,
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { text?: unknown };
    if (typeof data?.text !== 'string') return null;
    const text = data.text.trim();
    return text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

export async function liveAvailable(): Promise<boolean> {
  if (!cachedLivePromise) {
    cachedLivePromise = (async () => {
      try {
        const res = await fetchWithTimeout('/api/health', { method: 'GET' }, HEALTH_TIMEOUT_MS);
        if (res.status === 429) {
          cachedLivePromise = null;
          return false;
        }
        if (!res.ok) return false;
        const data = (await res.json()) as { live?: unknown };
        return data?.live === true;
      } catch {
        return false;
      }
    })();
  }
  return cachedLivePromise;
}
