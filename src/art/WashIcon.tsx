import type { CareSymbol } from '../types';

export interface WashIconProps {
  symbol: CareSymbol;
  size?: number;
  className?: string;
}

/**
 * Raw inner SVG markup on a 36x36 viewBox, shared by <WashIcon /> and SVG/PNG export.
 * All paths use stroke="currentColor" and fill="none" with round caps/joins (ISO laundry style).
 */
export function washIconSvgInner(symbol: CareSymbol): string {
  switch (symbol) {
    case 'listen':
      // Hand-wash bowl: trapezoidal wash tub, gentle water ripples, open hand dipping in
      return [
        '<path d="M4 16.5 L7.8 29.2 Q8.2 30.5 9.6 30.5 H26.4 Q27.8 30.5 28.2 29.2 L32 16.5" />',
        '<path d="M5.6 21 Q8.8 18.6 12 20.8" />',
        '<path d="M24 20.8 Q27.2 18.6 30.4 21" />',
        '<path d="M12.5 14 L15.1 22.5 C15.8 24.4 18.9 25 21.1 23.3 L25.8 13.4" />',
        '<path d="M16 9.2 L17.8 17.6 M19.5 7.8 L20.4 16.8 M22.9 9.3 L22.9 16.3" />',
      ].join('');
    case 'sort':
      // Fold square: ISO square with crisp diagonal fold line and parallel corner crease
      return [
        '<rect x="5.5" y="5.5" width="25" height="25" rx="3.2" />',
        '<path d="M6.6 29.4 L29.4 6.6" />',
        '<path d="M6.4 16.6 L16.6 6.4" />',
      ].join('');
    case 'distract':
      // Tumble circle: ISO square with tumble circle inside and gentle-cycle dot
      return [
        '<rect x="5.5" y="5.5" width="25" height="25" rx="3.2" />',
        '<circle cx="18" cy="18" r="8.2" />',
        '<path d="M18 18h0.01" stroke-width="3.4" />',
      ].join('');
  }
}

export function WashIcon({ symbol, size = 32, className }: WashIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {symbol === 'listen' && (
        <>
          <path d="M4 16.5 L7.8 29.2 Q8.2 30.5 9.6 30.5 H26.4 Q27.8 30.5 28.2 29.2 L32 16.5" />
          <path d="M5.6 21 Q8.8 18.6 12 20.8" />
          <path d="M24 20.8 Q27.2 18.6 30.4 21" />
          <path d="M12.5 14 L15.1 22.5 C15.8 24.4 18.9 25 21.1 23.3 L25.8 13.4" />
          <path d="M16 9.2 L17.8 17.6 M19.5 7.8 L20.4 16.8 M22.9 9.3 L22.9 16.3" />
        </>
      )}
      {symbol === 'sort' && (
        <>
          <rect x="5.5" y="5.5" width="25" height="25" rx="3.2" />
          <path d="M6.6 29.4 L29.4 6.6" />
          <path d="M6.4 16.6 L16.6 6.4" />
        </>
      )}
      {symbol === 'distract' && (
        <>
          <rect x="5.5" y="5.5" width="25" height="25" rx="3.2" />
          <circle cx="18" cy="18" r="8.2" />
          <path d="M18 18h0.01" strokeWidth={3.4} />
        </>
      )}
    </svg>
  );
}
