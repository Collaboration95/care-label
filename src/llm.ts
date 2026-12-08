// Client LLM + safety adapter for Care Label.
import type { CareLabel, StitchOutcome } from './types';
import { isDemoRamble, scriptedStitch } from './demo';
import { screen, screenLabel } from './safety';
import { liveStitch } from '../server/stitch-client.mjs';

const CHECK_CLIENT_TIMEOUT_MS = 6500;
const TRANSCRIBE_CLIENT_TIMEOUT_MS = 12000;
const HEALTH_TIMEOUT_MS = 2000;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;

let cachedLivePromise: Promise<boolean> | null = null;
let lastScrubbedCount = 0;

export function lastScrubCount(): number {
  return lastScrubbedCount;
}

const MONTH_NAME_OVERLAP = new Set(['april', 'may', 'june', 'august']);

const COMMON_CAP_WORDS = new Set([
  // Pronoun / contraction bases
  'i', 'im', 'ive', 'ill', 'id',
  'it', 'he', 'she', 'we', 'they', 'you', 'that', 'this', 'what', 'there', 'here', 'let',
  // Days of the week
  'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
  'mon', 'tue', 'tues', 'wed', 'thu', 'thurs', 'fri', 'sat', 'sun',
  // Months
  'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august',
  'september', 'october', 'november', 'december',
  'jan', 'feb', 'mar', 'apr', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec',
  // Singapore / youth / school / everyday acronyms & terms
  'cca', 'ns', 'fyp', 'singapore', 'mrt', 'lrt', 'jc', 'ite', 'poly', 'god',
  'sg', 'sgp', 'hdb', 'bto', 'bmt', 'saf', 'ippt', 'ocs', 'scs', 'mc', 'loa', 'ot',
  'psle', 'gp', 'pw', 'h1', 'h2', 'h3', 'pe', 'sec', 'pri', 'uni', 'jb',
  'ntu', 'nus', 'smu', 'sit', 'sutd', 'suss', 'sp', 'np', 'tp', 'rp', 'nyp',
  'mia', 'idk', 'tbh', 'omg', 'wtf', 'lol', 'lmao', 'smh', 'fyi', 'imo', 'imho',
  'brb', 'gtg', 'afk', 'dm', 'pm', 'ig', 'wa', 'fb', 'yt', 'tt', 'sms', 'sos',
  'ok', 'okay', 'bbt', 'kfc', 'macs', 'mcd', 'grab',
  'netflix', 'spotify', 'youtube', 'whatsapp', 'telegram', 'instagram', 'tiktok',
  'discord', 'zoom', 'teams', 'google', 'apple',
  'english', 'chinese', 'malay', 'tamil', 'singlish', 'hokkien', 'cantonese', 'mandarin',
  'allah', 'jesus', 'buddha', 'christ', 'lord',
  'christmas', 'cny', 'hari', 'raya', 'deepavali', 'vesak',
  'midterms', 'finals', 'prelims', 'semester', 'sem',
  'chem', 'bio', 'phys', 'math', 'maths', 'lit', 'hist', 'geog', 'econs', 'econ',
  'cs', 'ai', 'ui', 'ux', 'exam', 'exams', 'test', 'quiz', 'lab',
  'today', 'tomorrow', 'tonight', 'weekend', 'morning', 'afternoon', 'evening',
  'lah', 'leh', 'lor', 'sia', 'sian', 'jio', 'makan', 'kopi', 'teh', 'bro', 'sis',
  // Food, drink, brands and places teens name (not people)
  'milo', 'koi', 'liho', 'chagee', 'gongcha', 'gong', 'cha', 'playmade', 'boba', 'matcha',
  'koufu', 'foodfare', 'mixue', 'heytea', 'tealive', 'sharetea', 'fairprice', 'ntuc', 'cheers', '7-eleven',
  'yakun', 'toastbox', 'kopitiam', 'starbucks', 'mcdonalds', 'jollibee', 'popeyes', 'subway',
  'mala', 'prata', 'nasi', 'lemak', 'laksa', 'bandung', 'ribena', 'yakult', 'pokka', 'oreo',
  'roblox', 'valorant', 'minecraft', 'genshin', 'pokemon', 'nintendo', 'switch', 'xbox', 'ps5',
  'iphone', 'android', 'reddit', 'snapchat', 'twitch', 'steam', 'uniqlo', 'daiso', 'popular',
  'orchard', 'bugis', 'jurong', 'tampines', 'woodlands', 'sentosa', 'punggol', 'sengkang',
  'yishun', 'bishan', 'clementi', 'changi', 'causeway', 'somerset', 'vivo', 'jewel', 'nex',
]);

const HONORIFIC_SET = new Set(['mr', 'mrs', 'ms', 'miss', 'mdm', 'dr', 'prof']);
const HANDLE_RE = /(^|[\s([{"'“‘,;:/-])@([A-Za-z0-9_](?:[A-Za-z0-9_.-]*[A-Za-z0-9_])?)/g;
const PERSONAL_TRIGGER_RE =
  /(?:^|[\s,;:([{"'“‘-])my\s+(?:friend|bf|gf|mum|mom|dad|sister|brother)(?:,)?\s+$/i;
const GENERAL_TRIGGER_RE = /(?:^|[\s,;:([{"'“‘-])(?:tell|with)\s+$/i;
const SENTENCE_START_RE = /^[\s"'“‘(\[-]*$/;
const AFTER_SENTENCE_END_RE = /[.!?\n]["'”’)\]]*\s+["'“‘(\[]*$/;
const HONORIFIC_BEFORE_RE = /(?:^|[\s,;:([{"'“‘-])(?:Mr|Mrs|Ms|Miss|Mdm|Dr|Prof)\.\s+$/;
const TITLE_WORD_RE = /^[A-Z][a-z]+(?:-[A-Z][a-z]+)*$/;
const TRIGGER_CAP_WORD_RE = /^[A-Z][A-Za-z]+(?:-[A-Z]?[A-Za-z]+)*$/;
const WORD_TOKEN_RE = /[A-Za-z]+(?:['’][A-Za-z]+|-[A-Za-z]+)*/g;

/**
 * Scrubs @handles and likely third-party names before sending a ramble to /api/stitch in live mode.
 */
export function scrubNames(text: string): { text: string; removed: number } {
  if (!text) return { text: '', removed: 0 };

  let removed = 0;

  // 1. Replace @handles (preserving surrounding whitespace/punctuation)
  const afterHandles = text.replace(HANDLE_RE, (_match, prefix: string) => {
    removed += 1;
    return `${prefix}[name]`;
  });

  // 2. Scan word tokens for trigger-preceded and mid-sentence capitalised names
  const tokens: Array<{ value: string; start: number; end: number }> = [];
  for (const m of afterHandles.matchAll(WORD_TOKEN_RE)) {
    if (m.index !== undefined) {
      tokens.push({ value: m[0], start: m.index, end: m.index + m[0].length });
    }
  }

  let out = '';
  let cursor = 0;
  let lastScrubbedEnd = -1;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (tok.start < cursor) continue;

    const before = afterHandles.slice(0, tok.start);

    // Split optional possessive "'s" / "’s" so "Kai's" becomes "[name]'s".
    let base = tok.value;
    let possessiveSuffix = '';
    const possMatch = tok.value.match(/^(.+?)(['’]s)$/);
    if (possMatch) {
      base = possMatch[1];
      possessiveSuffix = possMatch[2];
    }

    // Skip contractions like "I'm", "Don't", "Can't" (apostrophes other than possessive "'s").
    if (base.includes("'") || base.includes('’')) {
      continue;
    }

    // Handle honorific + following capitalised name (e.g. "Mr Tan", "Mrs. Lim")
    const lowerBase = base.toLowerCase();
    if (
      !possessiveSuffix &&
      HONORIFIC_SET.has(lowerBase) &&
      /^[A-Z]/.test(base) &&
      i + 1 < tokens.length
    ) {
      const nextTok = tokens[i + 1];
      const gap = afterHandles.slice(tok.end, nextTok.start);
      const nextPoss = nextTok.value.match(/^(.+?)(['’]s)$/);
      const nextBase = nextPoss ? nextPoss[1] : nextTok.value;
      const nextSuffix = nextPoss ? nextPoss[2] : '';
      if (
        /^\.?\s+$/.test(gap) &&
        !nextBase.includes("'") &&
        !nextBase.includes('’') &&
        TRIGGER_CAP_WORD_RE.test(nextBase) &&
        !COMMON_CAP_WORDS.has(nextBase.toLowerCase())
      ) {
        const isStart =
          SENTENCE_START_RE.test(before) || AFTER_SENTENCE_END_RE.test(before);
        const isTrigger =
          PERSONAL_TRIGGER_RE.test(before) || GENERAL_TRIGGER_RE.test(before);
        if (!isStart || isTrigger) {
          out += afterHandles.slice(cursor, tok.start) + `[name]${nextSuffix}`;
          cursor = nextTok.end;
          lastScrubbedEnd = nextTok.end;
          removed += 1;
          i += 1;
          continue;
        }
      }
    }

    const isPersonalTrigger = PERSONAL_TRIGGER_RE.test(before);
    const isGeneralTrigger = !isPersonalTrigger && GENERAL_TRIGGER_RE.test(before);
    const isTriggered = isPersonalTrigger || isGeneralTrigger;
    const isSentenceInitial =
      !HONORIFIC_BEFORE_RE.test(before) &&
      (SENTENCE_START_RE.test(before) || AFTER_SENTENCE_END_RE.test(before));

    const isCommonWord =
      COMMON_CAP_WORDS.has(lowerBase) &&
      !(isPersonalTrigger && MONTH_NAME_OVERLAP.has(lowerBase));

    const matchesCap = isTriggered
      ? TRIGGER_CAP_WORD_RE.test(base)
      : !isSentenceInitial && TITLE_WORD_RE.test(base);

    if (!matchesCap || isCommonWord) {
      continue;
    }

    // Merge consecutive capitalised name words (e.g. "Jie Wen") into a single "[name]"
    const between = lastScrubbedEnd >= 0 ? afterHandles.slice(lastScrubbedEnd, tok.start) : '';
    if (lastScrubbedEnd === cursor && /^[ \t]+$/.test(between) && !out.endsWith("'s") && !out.endsWith('’s')) {
      out += possessiveSuffix;
      cursor = tok.end;
      lastScrubbedEnd = tok.end;
    } else {
      out += afterHandles.slice(cursor, tok.start) + `[name]${possessiveSuffix}`;
      cursor = tok.end;
      lastScrubbedEnd = tok.end;
      removed += 1;
    }
  }

  out += afterHandles.slice(cursor);
  return { text: out, removed };
}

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

    const resolvedOwner = opts.owner?.trim() || (isDemoRamble(trimmed) ? 'Kai' : 'Me');

    // 2. Scripted demo path (unchanged).
    if (opts.demo) {
      lastScrubbedCount = 0;
      await delay(600);
      const label = scriptedStitch(trimmed, resolvedOwner);
      const draftCheck = screenLabel(label);
      if (draftCheck.level === 'clear') return { ok: false, reason: 'risk' };
      if (draftCheck.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };
      return { ok: true, label, mode: 'scripted' };
    }

    // 3. Live path via POST /api/stitch (scrub third-party names before network send;
    //    fails closed on timeout/network/5xx/429/invalid JSON; never falls back to a scripted tag).
    const { text: scrubbedRamble, removed } = scrubNames(trimmed);
    lastScrubbedCount = removed;
    return await liveStitch(scrubbedRamble, resolvedOwner);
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
