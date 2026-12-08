import type { CareLabel, Friend } from './types';
import { DEMO_FRIENDS } from './demo';
import { isAnon } from './names';

const FRIENDS_KEY = 'care-label:friends:v1';
const DISMISSED_KEY = 'care-label:dismissed:v1';
const DID_IT_KEY = 'care-label:didit:v1';
const CHECK_INS_KEY = 'care-label:checkins:v1';
const DRAFT_KEY = 'care-label:draft:v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRY_MS = 30 * DAY_MS;
export const CHECK_IN_RECENT_MS = 14 * DAY_MS;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

export function loadSavedFriends(): Friend[] {
  const raw = safeGet(FRIENDS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    const valid = parsed.filter(
      (item): item is Friend =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as Friend).id === 'string' &&
        typeof (item as Friend).savedAt === 'number' &&
        now - (item as Friend).savedAt <= EXPIRY_MS &&
        Boolean((item as Friend).label),
    );
    if (valid.length !== parsed.length) {
      safeSet(FRIENDS_KEY, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

function loadDismissedIds(): Set<string> {
  const raw = safeGet(DISMISSED_KEY);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

function saveDismissedIds(ids: Set<string>): void {
  safeSet(DISMISSED_KEY, JSON.stringify([...ids]));
}

const SEEDED_FRIEND_IDS = new Set(DEMO_FRIENDS.map((f) => f.id));

export function isSeededFriend(id: string): boolean {
  return SEEDED_FRIEND_IDS.has(id);
}

function shortContentHash(input: string): string {
  // Deterministic 32-bit FNV-1a hash formatted as 8 lowercase hex chars.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function normalizeHashField(value: string): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

export function friendIdForLabel(
  label: Pick<CareLabel, 'owner' | 'move' | 'jio' | 'dont'>,
): string {
  const ownerKey = isAnon(label.owner ?? '') ? '' : normalizeHashField(label.owner);
  const content = [
    ownerKey,
    normalizeHashField(label.move),
    normalizeHashField(label.jio),
    normalizeHashField(label.dont),
  ].join('\u001f');
  return `saved-${shortContentHash(content)}`;
}

export function friendIdForOwner(owner: string): string {
  if (isAnon(owner)) return 'saved-friend';
  const slug =
    owner
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'friend';
  return `saved-${slug}`;
}

export function saveFriendLabel(label: CareLabel, group?: string): Friend {
  const saved = loadSavedFriends();
  const id = friendIdForLabel(label);
  const now = Date.now();
  const entry: Friend = {
    id,
    label: { ...label, mine: [...label.mine] },
    group: group || (label.source === 'vibes' ? 'Just vibes' : 'Saved tag'),
    savedAt: now,
  };
  const next = [entry, ...saved.filter((f) => f.id !== id)];
  safeSet(FRIENDS_KEY, JSON.stringify(next));

  const dismissed = loadDismissedIds();
  if (dismissed.delete(id)) {
    saveDismissedIds(dismissed);
  }
  return entry;
}

export function removeSavedFriend(id: string): void {
  const saved = loadSavedFriends();
  const next = saved.filter((f) => f.id !== id);
  if (next.length !== saved.length) {
    safeSet(FRIENDS_KEY, JSON.stringify(next));
  } else {
    const dismissed = loadDismissedIds();
    dismissed.add(id);
    saveDismissedIds(dismissed);
  }

  const didIt = loadDidItMap();
  if (id in didIt) {
    delete didIt[id];
    safeSet(DID_IT_KEY, JSON.stringify(didIt));
  }

  const checkIns = loadRawCheckInsMap();
  if (id in checkIns) {
    delete checkIns[id];
    safeSet(CHECK_INS_KEY, JSON.stringify(checkIns));
  }
}

function getActiveFriendIds(): Set<string> {
  const saved = loadSavedFriends();
  const dismissed = loadDismissedIds();
  const active = new Set<string>();
  for (const f of saved) {
    active.add(f.id);
  }
  for (const f of DEMO_FRIENDS) {
    if (!dismissed.has(f.id)) {
      active.add(f.id);
    }
  }
  return active;
}

function loadRawCheckInsMap(): Record<string, number> {
  const raw = safeGet(CHECK_INS_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function loadCheckInsMap(now = Date.now()): Record<string, number> {
  const rawMap = loadRawCheckInsMap();
  const entries = Object.entries(rawMap);
  if (entries.length === 0) return {};

  const activeIds = getActiveFriendIds();
  const valid: Record<string, number> = {};
  let pruned = false;

  for (const [id, ts] of entries) {
    if (activeIds.has(id) && now - ts <= EXPIRY_MS) {
      valid[id] = ts;
    } else {
      pruned = true;
    }
  }

  if (pruned) {
    safeSet(CHECK_INS_KEY, JSON.stringify(valid));
  }
  return valid;
}

export function getCheckInTimestamp(friendId: string, now = Date.now()): number | undefined {
  return loadCheckInsMap(now)[friendId];
}

export function recordCheckIn(friendId: string, now = Date.now()): number {
  const map = loadCheckInsMap(now);
  if (getActiveFriendIds().has(friendId)) {
    map[friendId] = now;
    safeSet(CHECK_INS_KEY, JSON.stringify(map));
  }
  return now;
}

export function isRecentCheckIn(timestamp: number | undefined, now = Date.now()): boolean {
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return false;
  return now - timestamp <= CHECK_IN_RECENT_MS;
}

export function formatCheckInStamp(timestamp: number, now = Date.now()): string {
  const startOfDay = (ms: number) => {
    const d = new Date(ms);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const diffDays = Math.max(0, Math.round((startOfDay(now) - startOfDay(timestamp)) / DAY_MS));
  if (diffDays === 0) return 'Checked in today';
  if (diffDays === 1) return 'Checked in yesterday';
  return `Checked in ${diffDays} days ago`;
}

export function loadDidItMap(): Record<string, number> {
  const raw = safeGet(DID_IT_KEY);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const now = Date.now();
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && now - v <= EXPIRY_MS) {
        out[k] = v;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function toggleDidIt(friendId: string): number | undefined {
  const map = loadDidItMap();
  let nextVal: number | undefined;
  if (map[friendId]) {
    delete map[friendId];
    nextVal = undefined;
  } else {
    nextVal = Date.now();
    map[friendId] = nextVal;
  }
  safeSet(DID_IT_KEY, JSON.stringify(map));
  return nextVal;
}

/**
 * Saved tags appear first (most recently saved first), demo tags after.
 */
export function getAllFriends(): Friend[] {
  const saved = loadSavedFriends().sort((a, b) => b.savedAt - a.savedAt);
  const dismissed = loadDismissedIds();
  const didItMap = loadDidItMap();
  const byId = new Map<string, Friend>();

  for (const f of saved) {
    byId.set(f.id, { ...f, didIt: didItMap[f.id] ?? f.didIt });
  }
  for (const f of DEMO_FRIENDS) {
    if (dismissed.has(f.id)) continue;
    if (!byId.has(f.id)) {
      byId.set(f.id, { ...f, didIt: didItMap[f.id] ?? f.didIt });
    }
  }
  return [...byId.values()];
}

export function savePrivateDraft(text: string): void {
  safeSet(DRAFT_KEY, text);
}

export function loadPrivateDraft(): string {
  return safeGet(DRAFT_KEY) || '';
}
