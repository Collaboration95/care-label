import type { ReactNode } from 'react';
import type { Screen } from '../types';

const SCREENS: { id: Screen; label: string }[] = [
  { id: 'basket', label: 'Basket' },
  { id: 'stitch', label: 'Stitch' },
  { id: 'swap', label: 'Swap' },
  { id: 'clothesline', label: 'Clothesline' },
  { id: 'move', label: 'Move' },
];

interface ShellProps {
  screen: Screen;
  onNavigate: (screen: Screen) => void;
  onOpenSafety: () => void;
  showDemoBadge: boolean;
  isStill?: boolean;
  hidePager?: boolean;
  children: ReactNode;
}

export function Shell({
  screen,
  onNavigate,
  onOpenSafety,
  showDemoBadge,
  isStill = false,
  hidePager = false,
  children,
}: ShellProps) {
  const isEmbed =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('embed') === '1';

  return (
    <div className={`page-stage${isEmbed ? ' is-embed' : ''}`}>
      <main className={`phone${isStill ? ' is-still' : ''}`} data-testid="phone-shell">
        <header className="shell-header">
          <span className="wordmark">Care Label</span>
          {showDemoBadge && (
            <span className="demo-badge" data-testid="demo-badge">
              demo
            </span>
          )}
        </header>

        <div className="phone-viewport">{children}</div>

        {!isStill && (
          <footer className="shell-footer">
            {!hidePager && (
              <nav className="progress-dots" aria-label="Flow steps">
                {SCREENS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="dot"
                    aria-label={item.label}
                    aria-current={screen === item.id ? 'step' : undefined}
                    onClick={() => onNavigate(item.id)}
                    data-testid={`dot-${item.id}`}
                  />
                ))}
              </nav>
            )}
            <button
              type="button"
              className="safety-link"
              onClick={onOpenSafety}
              data-testid="open-safety"
            >
              talk to a person now
            </button>
          </footer>
        )}
      </main>
    </div>
  );
}
