// Deterministic safety classifier. Runs before any LLM call and on every generated or edited draft.
// Implementation shared with server/safety.mjs so client and server rules stay identical.
import type { CareLabel, SafetyResult } from './types';
import {
  screen as rawScreen,
  screenMany as rawScreenMany,
  labelFields as rawLabelFields,
} from '../server/safety.mjs';

export function screen(text: string): SafetyResult {
  return rawScreen(text);
}

export function screenMany(texts: Array<string | undefined | null>): SafetyResult {
  return rawScreenMany(texts);
}

export function screenLabel(label: CareLabel): SafetyResult {
  return rawScreenMany(rawLabelFields(label));
}
