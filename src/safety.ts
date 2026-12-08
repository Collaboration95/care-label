// STUB — owned by the AI slice. Deterministic, runs before any LLM call and on every edited draft.
import type { SafetyResult } from './types';

export function screen(text: string): SafetyResult {
  const t = text.toLowerCase();
  if (/kill myself|suicide|end it all|hurt myself|self harm/.test(t)) return { level: 'clear' };
  if (/want to die|so done|can't do this anymore/.test(t)) return { level: 'ambiguous' };
  return { level: 'none' };
}
