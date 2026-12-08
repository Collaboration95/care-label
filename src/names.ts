import type { CareLabel } from './types';

// Owner-name grammar shared by every screen. "Me" (the default) and "A friend" (anonymous share)
// read as anonymous rather than a named person.
export const isAnon = (owner: string) => {
  const clean = owner.trim().toLowerCase();
  return !clean || clean === 'me' || clean === 'a friend';
};

/** "Kai's" / "Your" (for the owner's own views only) */
export const possessive = (owner: string) => (isAnon(owner) ? 'Your' : `${owner.trim()}'s`);

/** "Kai" / "your friend" (use inside sentences about the owner, from a friend's view) */
export const friendRef = (owner: string) => (isAnon(owner) ? 'your friend' : owner.trim());

/** Card title from a friend's view: "Kai" / "From a friend" */
export const friendCardTitle = (owner: string) =>
  isAnon(owner) ? 'From a friend' : owner.trim();

/** Save CTA from a friend's view: "Save Kai's tag for later" / "Save this tag for later" */
export const friendSaveTagText = (owner: string) =>
  isAnon(owner) ? 'Save this tag for later' : `Save ${owner.trim()}'s tag for later`;

/** Shared tag heading from a friend's view: "Kai's care label" / "From a friend" */
export const friendCareLabelTitle = (owner: string) =>
  isAnon(owner) ? 'From a friend' : `${owner.trim()}'s care label`;

/** Full label sheet heading from a friend's view: "Kai's label" / "From a friend" */
export const friendLabelSheetTitle = (owner: string) =>
  isAnon(owner) ? 'From a friend' : `${owner.trim()}'s label`;

const SIMPLE_ASK_VERB_RE =
  /^(?:bring|grab|get|buy|sit|walk|study|hang|come|stay|wait|help|list|sort|check|text|message|call|send|ask|jio|invite|play|watch|eat|order|meet|pick|drop)\b/i;

const COMPLEX_CLAUSE_RE =
  /[,;:"()[\]/]|\b(?:don'?t|do not|never|not|no|if|when|unless|but|though|i|i'?m|i'?ll|i'?ve|i'?d|im|you|your|you'?re|yourself)\b/i;

/**
 * Derive a fresh friend-voiced check-in question from a CareLabel when label.ask is missing or stale.
 */
export function deriveAsk(label: Pick<CareLabel, 'move' | 'jio' | 'dont' | 'mine'>): string {
  const move = (label.move ?? '').trim();
  if (!move) return 'What would help today?';

  if (/\b(?:seats?|lunch)\b/i.test(move)) {
    return 'Want me to save you a seat again?';
  }

  const firstSentence = move.split(/[.!?]/)[0]?.trim() ?? '';
  const cleaned = firstSentence.replace(/^(?:just|please)\s+/i, '').trim();

  if (
    cleaned.length >= 4 &&
    cleaned.length <= 64 &&
    !COMPLEX_CLAUSE_RE.test(cleaned) &&
    SIMPLE_ASK_VERB_RE.test(cleaned)
  ) {
    const words = cleaned.split(/\s+/);
    if (words.length >= 2) {
      const flipped = cleaned
        .replace(/\bmyself\b/gi, 'yourself')
        .replace(/\bme\b/gi, 'you')
        .replace(/\bmy\b/gi, 'your');
      const phrase = flipped.charAt(0).toLowerCase() + flipped.slice(1);
      return `Want me to ${phrase}?`;
    }
  }

  return 'What would help today?';
}
