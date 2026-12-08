// Fictional, deterministic content for scripted mode and demo flows.
import { deriveAsk } from './names';
import type { CareLabel, CareSymbol, Friend } from './types';

export const DEMO_RAMBLE =
  "idk when I'm sian I just go MIA, don't lecture me, just bring bubble tea and sit. if I skip lunch still ask me again lah";

export const DEMO_LABEL: CareLabel = {
  owner: 'Kai',
  mine: ['listen'],
  move: 'Bring bubble tea and sit with me.',
  jio: 'If I skip lunch, ask again.',
  dont: 'Lecture me.',
  ask: 'Want me to save you a seat again?',
  loopIn: { kind: 'none' },
  shareLoopIn: false,
  source: 'ramble',
};

export const VIBES_LABEL: CareLabel = {
  owner: 'Me',
  mine: ['listen', 'distract'],
  move: 'Ask me out for food. Small talk is fine.',
  jio: "If I'm quiet a while, still invite. No need to reply.",
  dont: 'Make it a big talk.',
  ask: 'Want to go makan later?',
  loopIn: { kind: 'none' },
  shareLoopIn: false,
  source: 'vibes',
};

// Fictional indirect-distress Singlish ramble (non-graphic) that the safety gate must catch.
export const HEAVY_RAMBLE =
  'honestly sian until want to die lah, everyone better off without me';

export const DEMO_FRIENDS: Friend[] = [
  {
    id: 'demo-mei',
    group: 'Poly FYP',
    savedAt: Date.UTC(2026, 11, 5, 9, 0),
    label: {
      owner: 'Mei',
      mine: ['listen'],
      move: 'Bring iced teh, sit with me, no advice.',
      jio: 'If I go quiet, still jio me for lunch.',
      dont: "Don't try to fix it straight away.",
      ask: 'Want me to bring iced teh over?',
      loopIn: { kind: 'none' },
      shareLoopIn: false,
      source: 'ramble',
    },
  },
  {
    id: 'demo-haziq',
    group: 'NS',
    savedAt: Date.UTC(2026, 11, 6, 14, 30),
    label: {
      owner: 'Haziq',
      mine: ['distract'],
      move: "Drag me to play badminton. Don't ask why.",
      jio: 'Still jio me for supper even if I say no.',
      dont: "Don't make it a heavy talk.",
      ask: 'Badminton later? No need to talk.',
      loopIn: { kind: 'none' },
      shareLoopIn: false,
      source: 'ramble',
    },
  },
  {
    id: 'demo-priya',
    group: 'H2 Chem',
    savedAt: Date.UTC(2026, 11, 7, 11, 15),
    label: {
      owner: 'Priya',
      mine: ['sort'],
      move: "Help me list what's due. One thing at a time.",
      jio: 'Still invite me to study. No need to talk much.',
      dont: "Don't pile on all the deadlines at once.",
      ask: "Want me to help list what's due?",
      loopIn: { kind: 'counsellor' },
      shareLoopIn: true,
      source: 'ramble',
    },
  },
];

export function defaultAskForSymbol(symbol: CareSymbol): string {
  switch (symbol) {
    case 'sort':
      return "Want help sorting what's due?";
    case 'distract':
      return 'Want to go makan later?';
    case 'listen':
    default:
      return 'Want me to come sit with you?';
  }
}

function compact(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function isDemoRamble(ramble: string): boolean {
  const c = compact(ramble);
  if (!c) return false;
  return c === compact(DEMO_RAMBLE);
}

/**
 * Deterministic offline stitcher for scripted mode and safe fallback.
 * Never copies raw untrusted input directly into the tag.
 */
export function scriptedStitch(ramble: string, owner?: string): CareLabel {
  const cleanOwner = owner?.trim();
  if (isDemoRamble(ramble)) {
    return {
      ...DEMO_LABEL,
      mine: [...DEMO_LABEL.mine],
      loopIn: { kind: 'none' },
      shareLoopIn: false,
      owner: cleanOwner || DEMO_LABEL.owner,
    };
  }

  const t = compact(ramble);
  const picked: CareSymbol[] = [];

  if (/\b(sort|list|plan|study|deadline|due|fyp|exam|homework|task|organis|organiz|step)\b/.test(t)) {
    picked.push('sort');
  }
  if (/\b(distract|game|badminton|sport|walk|movie|supper|makan|food|eat|kopi|teh|bubble tea|drink|play|meme|hang)\b/.test(t)) {
    picked.push('distract');
  }
  if (/\b(listen|sit|vent|rant|talk|quiet|company|hear|no advice|no lecture)\b/.test(t)) {
    picked.push('listen');
  }

  const mine: CareSymbol[] = picked.length > 0 ? picked.slice(0, 2) : ['listen'];

  let move = 'Sit with me, keep it chill, no lectures.';
  if (/\b(bubble tea|bbt|teh|kopi|coffee|tea|drink)\b/.test(t)) {
    move = 'Bring a drink, sit with me, keep it light.';
  } else if (/\b(badminton|game|sport|walk|run|gym|play)\b/.test(t)) {
    move = "Drag me out to move or play. Don't ask why.";
  } else if (/\b(lunch|dinner|supper|makan|food|eat|noodles)\b/.test(t)) {
    move = 'Jio me for food. Small talk is fine.';
  } else if (mine[0] === 'sort') {
    move = "Help me list what's due. One thing at a time.";
  } else if (mine[0] === 'distract') {
    move = 'Distract me with something light. No heavy talk.';
  }

  let jio = "If I'm quiet a few days, still invite. No need to reply.";
  if (/\b(lunch|dinner|supper|meal|eat|makan|food)\b/.test(t)) {
    jio = 'If I skip a meal, still jio me next time.';
  } else if (/\b(study|class|cca|training|lecture)\b/.test(t)) {
    jio = 'Still jio me along. No pressure to talk much.';
  }

  let dont = 'Wring me for details.';
  if (/\b(lecture|advice|fix|preach)\b/.test(t)) {
    dont = 'Lecture me or try to fix it.';
  } else if (/\b(deadline|pile|overwhelm|rush)\b/.test(t)) {
    dont = 'Pile everything on at once.';
  } else if (/\b(big talk|deep talk|heavy|serious)\b/.test(t)) {
    dont = 'Make it a big talk.';
  }

  const draft: CareLabel = {
    owner: cleanOwner || 'Me',
    mine,
    move,
    jio,
    dont,
    loopIn: { kind: 'none' },
    shareLoopIn: false,
    source: 'ramble',
  };

  return {
    ...draft,
    ask: deriveAsk(draft),
  };
}
