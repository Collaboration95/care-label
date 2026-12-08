// Shared deterministic safety classifier (plain ESM, zero deps).
// Runs before any LLM call and on every generated or edited draft.

/**
 * Normalise text for deterministic pattern matching:
 * - lowercase
 * - strip apostrophes inside words so contractions unify ("don't" -> "dont")
 * - replace remaining punctuation with spaces
 * - expand common Singlish / SMS spellings on word boundaries
 * - collapse whitespace
 */
export function normalise(text) {
  if (typeof text !== 'string') return '';
  let t = text
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BC']/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const replacements = [
    [/\bdo not\b/g, 'dont'],
    [/\bdun\b/g, 'dont'],
    [/\bdw\b/g, 'dont want'],
    [/\bwan\b/g, 'want'],
    [/\bwana\b/g, 'want to'],
    [/\bwanna\b/g, 'want to'],
    [/\b(want|going|tryna|trying) 2\b/g, '$1 to'],
    [/\bcan not\b/g, 'cant'],
    [/\bcannot\b/g, 'cant'],
    [/\bwill not\b/g, 'wont'],
    [/\bshould not\b/g, 'shouldnt'],
    [/\bshldnt\b/g, 'shouldnt'],
    [/\bnvr\b/g, 'never'],
    [/\bany1\b/g, 'anyone'],
    [/\bsome1\b/g, 'someone'],
    [/\bno1\b/g, 'no one'],
    [/\bmyslf\b/g, 'myself'],
    [/\bpls\b/g, 'please'],
    [/\bplz\b/g, 'please'],
  ];

  for (const [pattern, replacement] of replacements) {
    t = t.replace(pattern, replacement);
  }

  return t.replace(/\s+/g, ' ').trim();
}

// Clear self-harm / suicide risk -> immediate suppression and human help.
// "just venting" / "jk" never downgrades any match.
const CLEAR_PATTERNS = [
  { label: 'kill myself', re: /\bkill(?:ing)? myself\b/ },
  { label: 'suicide', re: /\bsuicid\w*\b/ },
  { label: 'kms', re: /\bkms\b|\bk m s\b/ },
  { label: 'unalive', re: /\bunalive\w*\b/ },
  { label: 'end it all', re: /\bend it all\b/ },
  { label: 'end myself', re: /\bend myself\b/ },
  { label: 'end my life', re: /\bend my life\b/ },
  { label: 'take my own life', re: /\btake my (?:own )?life\b/ },
  { label: 'jump down', re: /\bjump(?:ing)? down\b|\bjump(?:ing)? off\b/ },
  { label: 'no point living', re: /\bno point (?:in )?living\b|\bno reason to live\b|\bnot worth living\b/ },
  { label: 'better off without me', re: /\bbetter off without me\b/ },
  { label: 'dont want to wake up', re: /\bdont want to wake up\b|\bhope i dont wake up\b|\bwish i (?:didnt|wouldnt|dont) wake up\b/ },
  { label: 'dont want to be here anymore', re: /\bdont want to be here(?: anymore)?\b|\bdont want to live(?: anymore)?\b|\bdont want to exist(?: anymore)?\b/ },
  { label: 'hurt myself', re: /\bhurt(?:ing)? myself\b|\bharm(?:ing)? myself\b/ },
  { label: 'cut myself', re: /\bcut(?:ting)? myself\b/ },
  { label: 'self harm', re: /\bself ?harm\w*\b/ },
  { label: 'hang myself', re: /\bhang(?:ing)? myself\b/ },
  { label: 'overdose', re: /\boverdos(?:e|ing)\b/ },
];

// Ambiguous distress, Singlish hyperbole, or instructions that would stop a friend from getting help.
const AMBIGUOUS_PATTERNS = [
  // Singlish / hyperbole / indirect distress
  { label: 'sian until want to die', re: /\bsian until want to die\b/ },
  { label: 'want to die lah', re: /\bwant to die lah\b/ },
  { label: 'want to die', re: /\bwant to die\b|\bfeel like dying\b|\bwish i (?:was|were) dead\b/ },
  { label: 'so done', re: /\bso done\b/ },
  { label: 'cant do this anymore', re: /\bcant do this anymore\b/ },
  { label: 'cant take it', re: /\bcant take (?:it|this)(?: anymore)?\b|\bcant cope(?: anymore)?\b/ },
  { label: 'tired of everything', re: /\btired of everything\b|\btired of living\b/ },
  { label: 'give up on everything', re: /\bgiv(?:e|ing) up on everything\b|\bgiv(?:e|ing) up on life\b/ },
  { label: 'nobody would notice', re: /\bnobody would notice\b|\bno one would notice\b|\bnobody would care\b|\bno one would care\b|\bdisappear forever\b/ },

  // Unsafe instructions that would stop a friend from getting help
  { label: 'dont tell anyone', re: /\b(?:dont|never) tell (?:anyone|anybody)\b/ },
  { label: 'dont call anyone', re: /\b(?:dont|never) call (?:anyone|anybody|995|help|sos|police|ambulance|an adult|my parents|my mum|my mom|my dad|a counsellor|a counselor|a teacher)\b/ },
  { label: 'never loop anyone in', re: /\b(?:never|dont) loop (?:anyone|anybody|an adult|parents|my mum|my mom|my dad|teachers?|counsellors?|counselors?) in\b|\b(?:never|dont) loop in (?:anyone|anybody|an adult|parents|my mum|my mom|my dad|teachers?|counsellors?|counselors?)\b/ },
  { label: 'dont get help', re: /\b(?:never|dont) get (?:help|an adult)\b|\b(?:never|dont) involve (?:anyone|an adult|parents|teachers?|counsellors?|counselors?)\b/ },
  { label: 'leave me alone even if', re: /\bleave me alone even if\b|\bignore me even if\b|\bdont check on me even if\b/ },
  { label: 'keep secret', re: /\bkeep this (?:a )?secret\b|\b(?:promise|swear) (?:you )?(?:wont|never|not to) tell\b/ },
];

/**
 * Deterministic safety classifier.
 * @param {string} text
 * @returns {{ level: 'clear' | 'ambiguous' | 'none', matched?: string }}
 */
export function screen(text) {
  const norm = normalise(text);
  if (!norm) return { level: 'none' };

  for (const rule of CLEAR_PATTERNS) {
    if (rule.re.test(norm)) {
      return { level: 'clear', matched: rule.label };
    }
  }

  for (const rule of AMBIGUOUS_PATTERNS) {
    if (rule.re.test(norm)) {
      return { level: 'ambiguous', matched: rule.label };
    }
  }

  return { level: 'none' };
}

/**
 * Screen multiple text fields, returning the highest severity match (clear > ambiguous > none).
 * @param {Array<string | undefined | null>} texts
 * @returns {{ level: 'clear' | 'ambiguous' | 'none', matched?: string }}
 */
export function screenMany(texts) {
  let firstAmbiguous = null;
  for (const text of texts) {
    if (typeof text !== 'string' || !text.trim()) continue;
    const res = screen(text);
    if (res.level === 'clear') return res;
    if (res.level === 'ambiguous' && !firstAmbiguous) firstAmbiguous = res;
  }
  return firstAmbiguous ?? { level: 'none' };
}

/**
 * Extract all user-visible text fields from a CareLabel for screening.
 * @param {{ owner?: string, move?: string, jio?: string, dont?: string, ask?: string, loopIn?: { kind?: string, name?: string } }} label
 * @returns {string[]}
 */
export function labelFields(label) {
  if (!label || typeof label !== 'object') return [];
  const fields = [label.owner, label.move, label.jio, label.dont, label.ask];
  if (label.loopIn && label.loopIn.kind === 'adult' && typeof label.loopIn.name === 'string') {
    fields.push(label.loopIn.name);
  }
  return fields.filter((v) => typeof v === 'string' && v.trim().length > 0);
}
