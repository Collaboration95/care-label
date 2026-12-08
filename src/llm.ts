// STUB — owned by the AI slice.
import type { CareLabel, StitchOutcome } from './types';
import { DEMO_LABEL } from './demo';
import { screen } from './safety';

export async function stitch(ramble: string, _opts: { demo: boolean }): Promise<StitchOutcome> {
  const s = screen(ramble);
  if (s.level === 'clear') return { ok: false, reason: 'risk' };
  if (s.level === 'ambiguous') return { ok: false, reason: 'ambiguous' };
  return { ok: true, label: DEMO_LABEL, mode: 'scripted' };
}

export async function checkDraft(label: CareLabel, _opts: { demo: boolean }): Promise<{ ok: boolean; reason?: 'risk' | 'ambiguous' | 'check-failed' | 'timeout' }> {
  const s = screen([label.move, label.jio, label.dont].join(' '));
  return s.level === 'none' ? { ok: true } : { ok: false, reason: s.level === 'clear' ? 'risk' : 'ambiguous' };
}

export async function transcribe(_audio: Blob): Promise<string | null> {
  return null;
}

export async function liveAvailable(): Promise<boolean> {
  return false;
}
