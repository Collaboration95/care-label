// STUB — owned by the AI slice. Fictional, deterministic content for scripted mode.
import type { CareLabel, Friend } from './types';

export const DEMO_RAMBLE =
  "idk when I'm sian I just go MIA, don't lecture me, just bring bubble tea and sit. if I skip lunch still ask me again lah";

export const DEMO_LABEL: CareLabel = {
  owner: 'Kai',
  mine: ['listen'],
  move: 'Bring bubble tea, sit with me, no lectures.',
  jio: "If I'm quiet 3 days, still invite. No need to reply.",
  dont: "Don't wring me for details.",
  loopIn: { kind: 'none' },
  source: 'ramble',
};

export const VIBES_LABEL: CareLabel = {
  owner: 'Me',
  mine: ['listen', 'distract'],
  move: 'Ask me out for food. Small talk is fine.',
  jio: "If I'm quiet a while, still invite. No need to reply.",
  dont: "Don't make it a big talk.",
  loopIn: { kind: 'none' },
  source: 'vibes',
};

export const DEMO_FRIENDS: Friend[] = [];
