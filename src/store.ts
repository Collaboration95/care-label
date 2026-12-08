import type { CareLabel, Friend } from './types';
import { DEMO_FRIENDS } from './demo';

const FRIENDS_KEY = 'care-label:friends:v1';
const DID_IT_KEY = 'care-label:didit:v1';
const DRAFT_KEY = 'care-label:draft:v1';
const EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;

// Fallback demo friends only used while AI slice stub has DEMO_FRIENDS = [].
const FALLBACK_DEMO_FRIENDS: Friend[] = [
  {
    id: 'demo-jw',
    group: 'Poly FYP',
    savedAt: Date.now(),
    label: {
      owner: 'Jie Wen',
      mine: ['listen'],
      move: 'Bring iced teh, sit with me, no advice.',
      jio: "If I'm quiet 3 days, still invite. No need to reply.",
      dont: 'Wring me for details.',
      loopIn: { kind: 'counsellor' },
      source: 'ramble',
    },
  },
  {
    id: 'demo-hz',
    group: 'NS book-in',
    savedAt: Date.now(),
    label: {
      owner: 'Haziq',
      mine: ['distract'],
      move: 'Send a dumb meme or jio supper after.',
      jio: "If I'm quiet a few days, still jio me out.",
      dont: 'Ask me to talk feelings.',
      loopIn: { kind: 'mindline' },
      source: 'ramble',
    },
  },
  {
    id: 'demo-pr',
    group: 'H2 Chem',
    savedAt: Date.now(),
    label: {
      owner: 'Priya',
      mine: ['sort'],
      move: 'Sit beside me while I list 2 things.',
      jio: 'Still ask me to study even if I pass once.',
      dont: "Tell me it's fine.",
      loopIn: { kind: 'adult', name: 'Ms Tan · Counsellor' },
      source: 'ramble',
    },
  },
];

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

export function saveFriendLabel(label: CareLabel, group?: string): Friend {
  const saved = loadSavedFriends();
  const slug = label.owner.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'friend';
  const id = `saved-${slug}`;
  const now = Date.now();
  const entry: Friend = {
    id,
    label: { ...label, mine: [...label.mine] },
    group: group || (label.source === 'vibes' ? 'Just vibes' : 'Saved tag'),
    savedAt: now,
  };
  const next = [...saved.filter((f) => f.id !== id), entry];
  safeSet(FRIENDS_KEY, JSON.stringify(next));
  return entry;
}

export function removeSavedFriend(id: string): void {
  const saved = loadSavedFriends();
  const next = saved.filter((f) => f.id !== id);
  safeSet(FRIENDS_KEY, JSON.stringify(next));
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

export function getAllFriends(): Friend[] {
  const base = DEMO_FRIENDS.length > 0 ? DEMO_FRIENDS : FALLBACK_DEMO_FRIENDS;
  const saved = loadSavedFriends();
  const didItMap = loadDidItMap();
  const byId = new Map<string, Friend>();

  for (const f of base) {
    byId.set(f.id, { ...f, didIt: didItMap[f.id] ?? f.didIt });
  }
  for (const f of saved) {
    byId.set(f.id, { ...f, didIt: didItMap[f.id] ?? f.didIt });
  }
  return [...byId.values()];
}

export function savePrivateDraft(text: string): void {
  safeSet(DRAFT_KEY, text);
}

export function loadPrivateDraft(): string {
  return safeGet(DRAFT_KEY) || '';
}
