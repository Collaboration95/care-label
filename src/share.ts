import type { CareLabel, CareSymbol, LoopIn } from './types';

const VALID_SYMBOLS: ReadonlySet<CareSymbol> = new Set(['listen', 'sort', 'distract']);

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function normalizeLoopIn(raw: unknown): LoopIn {
  if (!raw || typeof raw !== 'object') return { kind: 'none' };
  const obj = raw as Record<string, unknown>;
  if (obj.kind === 'counsellor') return { kind: 'counsellor' };
  if (obj.kind === 'mindline') return { kind: 'mindline' };
  if (obj.kind === 'adult') {
    return { kind: 'adult', name: typeof obj.name === 'string' ? obj.name.slice(0, 60) : '' };
  }
  return { kind: 'none' };
}

/**
 * Strip unconsented loopIn preferences before rendering a shared tag,
 * exporting a PNG, posting to a parent frame, or encoding a share URL.
 */
export function toShareableLabel(label: CareLabel): CareLabel {
  const shared = Boolean(label.shareLoopIn) && label.loopIn.kind !== 'none';
  return {
    ...label,
    mine: [...label.mine],
    loopIn: shared ? label.loopIn : { kind: 'none' },
    shareLoopIn: shared,
  };
}

function normalizeLabel(raw: unknown): CareLabel | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.owner !== 'string' ||
    typeof obj.move !== 'string' ||
    typeof obj.jio !== 'string' ||
    typeof obj.dont !== 'string'
  ) {
    return null;
  }
  const rawMine = Array.isArray(obj.mine) ? obj.mine : [];
  const mine = rawMine
    .filter((s): s is CareSymbol => typeof s === 'string' && VALID_SYMBOLS.has(s as CareSymbol))
    .slice(0, 2);
  if (mine.length === 0) mine.push('listen');

  const parsedLoopIn = normalizeLoopIn(obj.loopIn);
  const shareLoopIn = obj.shareLoopIn === true && parsedLoopIn.kind !== 'none';
  const ask =
    typeof obj.ask === 'string' && obj.ask.trim().length > 0
      ? obj.ask.trim().slice(0, 140)
      : undefined;

  return {
    owner: obj.owner.trim().slice(0, 32) || 'Friend',
    mine,
    move: obj.move.trim().slice(0, 140),
    jio: obj.jio.trim().slice(0, 140),
    dont: obj.dont.trim().slice(0, 140),
    ask,
    loopIn: shareLoopIn ? parsedLoopIn : { kind: 'none' },
    shareLoopIn,
    source: obj.source === 'vibes' ? 'vibes' : 'ramble',
  };
}

export function encodeLabel(label: CareLabel): string {
  const safe = toShareableLabel(label);
  const json = JSON.stringify(safe);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeLabel(hashOrPayload: string): CareLabel | null {
  if (!hashOrPayload) return null;
  let payload = hashOrPayload.trim();
  if (payload.startsWith('#')) payload = payload.slice(1);
  if (payload.startsWith('l=')) {
    payload = payload.slice(2);
  } else {
    const match = payload.match(/(?:^|&)l=([^&]+)/);
    if (match) payload = match[1];
  }
  if (!payload) return null;

  try {
    const bytes = base64UrlToBytes(payload);
    const json = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(json);
    return normalizeLabel(parsed);
  } catch {
    return null;
  }
}

export function buildShareUrl(label: CareLabel): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#l=${encodeLabel(label)}`;
}
