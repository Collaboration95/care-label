export type RiskLevel = 'clear' | 'ambiguous' | 'none';

export interface SafetyResult {
  level: RiskLevel;
  matched?: string;
}

export function normalise(text: string): string;
export function screen(text: string): SafetyResult;
export function screenMany(texts: Array<string | undefined | null>): SafetyResult;
export function labelFields(label: {
  owner?: string;
  move?: string;
  jio?: string;
  dont?: string;
  ask?: string;
  loopIn?: { kind?: string; name?: string };
}): string[];
