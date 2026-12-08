export const STITCH_SYSTEM_PROMPT: string;
export function buildStitchMessages(
  ramble: string,
): Array<{ role: 'system' | 'user'; content: string }>;
