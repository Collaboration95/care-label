import type { CareLabel, StitchOutcome } from '../src/types';

export const STITCH_CLIENT_TIMEOUT_MS: number;

export function validateLabel(raw: unknown, fallbackOwner: string): CareLabel | null;

export function liveStitch(
  ramble: string,
  resolvedOwner: string,
  opts?: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    endpoint?: string;
  },
): Promise<StitchOutcome>;
