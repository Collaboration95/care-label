// Shared contract. Every slice imports from here. Change only via the orchestrator.

export type CareSymbol = 'listen' | 'sort' | 'distract';

export const SYMBOL_NAMES: Record<CareSymbol, string> = {
  listen: 'Just Listen', // hand-wash bowl
  sort: 'Help Me Sort', // fold square
  distract: 'Distract Me', // tumble circle
};

export type LoopIn =
  | { kind: 'none' }
  | { kind: 'counsellor' }
  | { kind: 'mindline' }
  | { kind: 'adult'; name: string };

export interface CareLabel {
  owner: string; // first name or nickname, e.g. "Kai"
  mine: CareSymbol[]; // 1–2 highlighted symbols
  move: string; // one move in their own words, e.g. "Bring iced teh, sit with me, no advice."
  jio: string; // keep jio-ing me line, e.g. "If I'm quiet 3 days, still invite. No need to reply."
  dont: string; // please don't line, e.g. "Don't wring me for details."
  loopIn: LoopIn; // starts { kind: 'none' }; never pre-filled
  shareLoopIn?: boolean; // owner opted in to show loopIn on the shared tag (default false)
  ask?: string; // friend-voiced offer, e.g. "Want me to save you a seat again?"
  source: 'ramble' | 'vibes';
}

// Fixed copy. Never paraphrase these.
export const FOOTER = 'Everyday preference. Ask what helps today. Danger now? Call 995.';
export const FINE_PRINT = 'A care label, not a diagnosis.';
export const CHECK_IN = "If I'm quiet much longer than usual, or you're worried, check in today and loop someone in.";
export const LOYALTY = 'Bringing in an adult is loyalty, not snitching.';

export type RiskLevel = 'clear' | 'ambiguous' | 'none';

export interface SafetyResult {
  level: RiskLevel;
  matched?: string;
}

// Result of the gated stitch pipeline (pre-screen → stitch → draft check).
export type StitchOutcome =
  | { ok: true; label: CareLabel; mode: 'live' | 'scripted' }
  | { ok: false; reason: 'risk' | 'ambiguous' | 'check-failed' | 'timeout' | 'unclear' };

export interface Friend {
  id: string;
  label: CareLabel;
  group?: string; // e.g. "Poly FYP"
  savedAt: number;
  didIt?: number; // timestamp of the reader's own "Did it" tap (local only)
}

export type Screen = 'basket' | 'stitch' | 'swap' | 'clothesline' | 'move';
