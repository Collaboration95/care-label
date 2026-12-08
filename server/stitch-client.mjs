// Pure live-stitch client adapter shared by src/llm.ts and scripts/safety-test.mjs.
// Fails closed on every error, timeout, 5xx, 429, or invalid response — never falls back to scripted output.
import { screenMany, labelFields } from './safety.mjs';

const VALID_SYMBOLS = new Set(['listen', 'sort', 'distract']);
const MAX_FIELD_CHARS = 120;
const MAX_ASK_CHARS = 80;
export const STITCH_CLIENT_TIMEOUT_MS = 6500;

export function validateLabel(raw, fallbackOwner) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  if (!Array.isArray(raw.mine) || raw.mine.length < 1 || raw.mine.length > 2) return null;
  const mine = [];
  for (const item of raw.mine) {
    if (typeof item !== 'string' || !VALID_SYMBOLS.has(item)) return null;
    if (!mine.includes(item)) mine.push(item);
  }
  if (mine.length < 1 || mine.length > 2) return null;

  const move = typeof raw.move === 'string' ? raw.move.replace(/\s+/g, ' ').trim() : '';
  const jio = typeof raw.jio === 'string' ? raw.jio.replace(/\s+/g, ' ').trim() : '';
  if (!move || !jio) return null;
  if (move.length > MAX_FIELD_CHARS || jio.length > MAX_FIELD_CHARS) return null;

  let dont = '';
  if (raw.dont !== undefined && raw.dont !== null) {
    if (typeof raw.dont !== 'string') return null;
    dont = raw.dont.replace(/\s+/g, ' ').trim();
    if (dont.length > MAX_FIELD_CHARS) return null;
  }

  const ask = typeof raw.ask === 'string' ? raw.ask.replace(/\s+/g, ' ').trim() : '';
  if (!ask || ask.length > MAX_ASK_CHARS || !ask.endsWith('?')) return null;

  const rawOwner = typeof raw.owner === 'string' ? raw.owner.trim() : '';
  const owner = (typeof fallbackOwner === 'string' && fallbackOwner.trim()) || rawOwner || 'Me';

  return {
    owner: owner.slice(0, 40),
    mine,
    move,
    jio,
    dont,
    ask,
    loopIn: { kind: 'none' },
    source: raw.source === 'vibes' ? 'vibes' : 'ramble',
  };
}

export async function liveStitch(
  ramble,
  resolvedOwner,
  {
    fetchImpl = globalThis.fetch,
    timeoutMs = STITCH_CLIENT_TIMEOUT_MS,
    endpoint = '/api/stitch',
  } = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ramble, owner: resolvedOwner }),
      signal: controller.signal,
    });
  } catch {
    return { ok: false, reason: 'timeout' };
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 429) {
    return { ok: false, reason: 'check-failed' };
  }

  if (res.status >= 500) {
    return { ok: false, reason: 'timeout' };
  }

  if (!res.ok) {
    if (res.status === 400) {
      try {
        const errBody = await res.json();
        if (errBody?.error === 'ramble-too-short') {
          return { ok: false, reason: 'unclear' };
        }
      } catch {
        // Fall through to check-failed
      }
    }
    return { ok: false, reason: 'check-failed' };
  }

  let data;
  try {
    data = await res.json();
  } catch {
    return { ok: false, reason: 'check-failed' };
  }

  if (data && data.blocked) {
    return {
      ok: false,
      reason: data.blocked === 'ambiguous' ? 'ambiguous' : 'risk',
    };
  }

  if (data && data.unclear === true) {
    return { ok: false, reason: 'unclear' };
  }

  const label = validateLabel(data?.label, resolvedOwner);
  if (!label) return { ok: false, reason: 'check-failed' };

  const finalScreen = screenMany(labelFields(label));
  if (finalScreen.level === 'clear') return { ok: false, reason: 'risk' };
  if (finalScreen.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };

  return { ok: true, label, mode: 'live' };
}
