import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { WashIcon } from '../art/WashIcon';
import type { CareLabel, CareSymbol, LoopIn } from '../types';
import { FINE_PRINT, FOOTER, LOYALTY, SYMBOL_NAMES } from '../types';
import './CareTag.css';

export interface CareTagProps {
  label: CareLabel;
  stitching?: boolean; // play the stitch-in animation once
  onStitched?: () => void; // fires when the animation ends (immediately if reduced motion)
  size?: 'full' | 'chat' | 'mini'; // full = Stitch screen, chat = sticker in a chat bubble, mini = clothesline
}

const ALL_SYMBOLS: CareSymbol[] = ['listen', 'sort', 'distract'];
const STITCH_DURATION_MS = 4000;

export function formatLoopIn(loopIn: LoopIn): string | null {
  switch (loopIn.kind) {
    case 'none':
      return null;
    case 'counsellor':
      return 'School counsellor';
    case 'mindline':
      return 'mindline 1771';
    case 'adult':
      return loopIn.name.trim() || 'Trusted adult';
  }
}

/**
 * Clockwise rounded-rectangle perimeter starting at top-center,
 * used both for the SVG inner running stitch and the silver needle's offset-path.
 */
function buildPerimeterPath(width: number, height: number, inset: number, radius: number): string {
  const left = inset;
  const top = inset;
  const right = Math.max(left + 2, width - inset);
  const bottom = Math.max(top + 2, height - inset);
  const maxR = Math.min((right - left) / 2, (bottom - top) / 2);
  const r = Math.max(0, Math.min(radius, maxR));
  const cx = (left + right) / 2;

  return [
    `M ${cx.toFixed(1)} ${top.toFixed(1)}`,
    `H ${(right - r).toFixed(1)}`,
    `A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${right.toFixed(1)} ${(top + r).toFixed(1)}`,
    `V ${(bottom - r).toFixed(1)}`,
    `A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(right - r).toFixed(1)} ${bottom.toFixed(1)}`,
    `H ${(left + r).toFixed(1)}`,
    `A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${left.toFixed(1)} ${(bottom - r).toFixed(1)}`,
    `V ${(top + r).toFixed(1)}`,
    `A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(left + r).toFixed(1)} ${top.toFixed(1)}`,
    `H ${cx.toFixed(1)}`,
  ].join(' ');
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function SewUnderline() {
  return (
    <svg
      className="care-tag__sew-underline"
      viewBox="0 0 280 4"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line
        x1="1"
        y1="2"
        x2="279"
        y2="2"
        stroke="#B33024"
        strokeWidth="2"
        strokeDasharray="6 5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SilverNeedle() {
  return (
    <svg viewBox="0 0 50 26" fill="none" aria-hidden="true">
      {/* Trailing red thread coming out of needle eye */}
      <path
        d="M12 13 C7.5 8 4 18 1 13"
        stroke="#B33024"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      {/* Sleek silver needle body (flat fills, crisp ink stroke, no gradients) */}
      <path
        d="M11 10.6 L41 12.1 L47.5 13 L41 13.9 L11 15.4 C9 15.4 8.2 14.3 8.2 13 C8.2 11.7 9 10.6 11 10.6 Z"
        fill="#E5E9EF"
        stroke="#2B2620"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Subtle metallic highlight along upper bevel */}
      <line x1="17" y1="12.1" x2="39" y2="12.6" stroke="#FFFFFF" strokeWidth="1" strokeLinecap="round" />
      {/* Eye of the needle */}
      <ellipse cx="13.2" cy="13" rx="2.4" ry="1.05" fill="#FFFDF7" stroke="#2B2620" strokeWidth="1" />
      {/* Red thread loop passing through the eye */}
      <path d="M14.2 13 C12 11.8 10.5 13 8.8 12.8" stroke="#B33024" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

export function CareTag({ label, stitching = false, onStitched, size = 'full' }: CareTagProps) {
  const maskId = `ct-stitch-mask-${useId().replace(/:/g, '')}`;
  const cardRef = useRef<HTMLElement | null>(null);
  const onStitchedRef = useRef(onStitched);
  onStitchedRef.current = onStitched;

  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());
  const [done, setDone] = useState<boolean>(() => !stitching || size !== 'full' || prefersReducedMotion());
  const hasFiredRef = useRef(false);

  // Measure the card so the SVG inner running stitch & needle path fit to the exact pixel
  const defaultDims =
    size === 'mini' ? { w: 150, h: 204 } : size === 'chat' ? { w: 262, h: 388 } : { w: 342, h: 520 };
  const [dims, setDims] = useState(defaultDims);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const measure = () => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      if (w > 0 && h > 0) {
        setDims((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size, label]);

  // Listen for live reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Orchestrate the 4s stitch timeline and fire onStitched exactly once (even under StrictMode)
  useEffect(() => {
    if (!stitching) {
      hasFiredRef.current = false;
      setDone(true);
      return;
    }

    const fireOnce = () => {
      setDone(true);
      if (hasFiredRef.current) return;
      hasFiredRef.current = true;
      onStitchedRef.current?.();
    };

    if (reduced || size !== 'full') {
      fireOnce();
      return;
    }

    setDone(false);
    const timer = window.setTimeout(fireOnce, STITCH_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [stitching, reduced, size]);

  const isAnimating = stitching && size === 'full' && !reduced && !done;
  const inset = size === 'mini' ? 5 : size === 'chat' ? 6 : 7;
  const innerRadius = size === 'mini' ? 8 : size === 'chat' ? 10 : 12;
  const dashArray = size === 'mini' ? '4.5 4' : size === 'chat' ? '5 4.5' : '6 5';
  const stitchStroke = size === 'mini' ? 1.3 : size === 'chat' ? 1.45 : 1.75;
  const perimeterPath = buildPerimeterPath(dims.w, dims.h, inset, innerRadius);

  const loopInText = formatLoopIn(label.loopIn);
  const mineSet = new Set(label.mine);
  const ownerDisplay = label.owner.trim() || 'Me';
  const iconSize = size === 'mini' ? 18 : size === 'chat' ? 24 : 38;

  const rowStyle = (delaySec: number): CSSProperties =>
    ({ '--row-delay': `${delaySec}s` }) as CSSProperties;

  return (
    <div
      className={`care-tag-stage${isAnimating ? ' is-stitching' : ''}`}
      data-size={size}
      data-stitching={isAnimating ? 'true' : 'false'}
    >
      <article
        ref={cardRef}
        className="care-tag"
        aria-label={`Care label for ${ownerDisplay}`}
      >
        {/* Sewn top hanger loop / tab */}
        <div className="care-tag__loop" aria-hidden="true">
          <svg className="care-tag__loop-tack" viewBox="0 0 34 4" fill="none">
            <line
              x1="2"
              y1="2"
              x2="32"
              y2="2"
              stroke="#B33024"
              strokeWidth="1.6"
              strokeDasharray="4 3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Inner red running stitch SVG border */}
        <svg
          className="care-tag__border-svg"
          viewBox={`0 0 ${dims.w} ${dims.h}`}
          aria-hidden="true"
        >
          {isAnimating && (
            <defs>
              <mask id={maskId}>
                <path
                  className="care-tag__mask-path"
                  d={perimeterPath}
                  pathLength={1000}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={10}
                  strokeLinecap="round"
                />
              </mask>
            </defs>
          )}
          <path
            d={perimeterPath}
            fill="none"
            stroke="#B33024"
            strokeWidth={stitchStroke}
            strokeDasharray={dashArray}
            strokeLinecap="round"
            opacity={0.85}
            mask={isAnimating ? `url(#${maskId})` : undefined}
          />
        </svg>

        {/* Silver needle traveling around the inner stitch perimeter (0.5s–1.6s) */}
        {isAnimating && (
          <span
            className="care-tag__needle"
            style={{ offsetPath: `path('${perimeterPath}')` }}
            aria-hidden="true"
          >
            <SilverNeedle />
          </span>
        )}

        {/* Header: CARE LABEL · {OWNER} + "your words" pill when source=ramble */}
        <header className="care-tag__head">
          <div
            className="care-tag__head-content"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: size === 'mini' ? 'center' : 'space-between',
              gap: 8,
              width: '100%',
            }}
          >
            <span className="care-tag__owner">
              {size === 'mini' ? ownerDisplay : `CARE LABEL · ${ownerDisplay}`}
            </span>
            {size !== 'mini' && label.source === 'ramble' && (
              <span className="care-tag__pill">your words</span>
            )}
          </div>
          {isAnimating && <SewUnderline />}
        </header>

        {/* Wash symbols */}
        {size === 'mini' ? (
          <div className="care-tag__mini-syms" aria-label="Preferred care symbols">
            {(label.mine.length > 0 ? label.mine : (['listen'] as CareSymbol[])).map((sym) => (
              <span key={sym} className="care-tag__mini-chip">
                <WashIcon symbol={sym} size={iconSize} />
                <span>{SYMBOL_NAMES[sym]}</span>
              </span>
            ))}
          </div>
        ) : (
          <div className="care-tag__wash-grid" role="group" aria-label="Care symbols">
            {ALL_SYMBOLS.map((sym) => {
              const isMine = mineSet.has(sym);
              return (
                <div
                  key={sym}
                  className={`care-tag__wash-tile${isMine ? ' is-mine' : ''}`}
                  aria-current={isMine ? 'true' : undefined}
                >
                  {isMine && <span className="care-tag__wash-dot" aria-hidden="true" />}
                  <WashIcon symbol={sym} size={iconSize} />
                  <span className="care-tag__wash-name">{SYMBOL_NAMES[sym]}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* The Move (big, 17px/700, in quotes) */}
        <div className="care-tag__row" style={rowStyle(2.52)}>
          <div className="care-tag__row-inner">
            <p className="care-tag__move">&ldquo;{label.move}&rdquo;</p>
          </div>
          {isAnimating && <SewUnderline />}
        </div>

        {/* Full & Chat rows: KEEP JIO-ING ME, PLEASE DON'T, optional WHO I'D WANT LOOPED IN */}
        {size !== 'mini' && (
          <>
            <div className="care-tag__row" style={rowStyle(2.84)}>
              <div className="care-tag__row-inner">
                <span className="care-tag__k">Keep jio-ing me</span>
                <p className="care-tag__v">{label.jio}</p>
              </div>
              {isAnimating && <SewUnderline />}
            </div>

            <div className="care-tag__row" style={rowStyle(3.14)}>
              <div className="care-tag__row-inner">
                <span className="care-tag__k">Please don&apos;t</span>
                <p className="care-tag__v">{label.dont}</p>
              </div>
              {isAnimating && <SewUnderline />}
            </div>

            {loopInText && (
              <div className="care-tag__row" style={rowStyle(3.36)}>
                <div className="care-tag__row-inner">
                  <span className="care-tag__k">Who I&apos;d want looped in</span>
                  <span className="care-tag__loopin-val">{loopInText}</span>
                  {size === 'full' && <span className="care-tag__k-note">{LOYALTY}</span>}
                </div>
                {isAnimating && <SewUnderline />}
              </div>
            )}
          </>
        )}

        {/* Footer: FINE_PRINT + FOOTER */}
        <footer className="care-tag__foot">
          <p className="care-tag__fine">{FINE_PRINT}</p>
          <p className="care-tag__safety">{FOOTER}</p>
        </footer>
      </article>
    </div>
  );
}
