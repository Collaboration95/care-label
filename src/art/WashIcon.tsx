// STUB — owned by the art slice.
import type { CareSymbol } from '../types';

export function WashIcon({ symbol, size = 32 }: { symbol: CareSymbol; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
      {symbol === 'listen' && <path d="M6 16h28l-4 16H10z" />}
      {symbol === 'sort' && <rect x="8" y="8" width="24" height="24" rx="2" />}
      {symbol === 'distract' && <><rect x="6" y="6" width="28" height="28" rx="3" /><circle cx="20" cy="20" r="9" /></>}
    </svg>
  );
}
