import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { WashIcon } from '../art/WashIcon';
import type { CareLabel, CareSymbol, LoopIn } from '../types';
import { CHECK_IN, FINE_PRINT, FOOTER, LOYALTY, SYMBOL_NAMES } from '../types';
import './CareTag.css';

export interface CareTagProps {
  label: CareLabel;
  stitching?: boolean; // play the stitch-in animation once
  onStitched?: () => void; // fires when the animation ends (immediately if reduced motion)
  size?: 'full' | 'chat' | 'mini'; // full = Stitch screen, chat = sticker in a chat bubble, mini = clothesline
  ramble?: string; // original ramble text shown above the tag and stitched into rows (size=full)
  quick?: boolean; // clip-on animation under 400ms (drop + settle), used for ready-made Just vibes tag
}

const STITCH_DURATION_MS = 4000;
const QUICK_DURATION_MS = 360;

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

export function formatHeaderTitle(owner: string): string {
  const clean = owner.trim() || 'Me';
  if (clean.toLowerCase() === 'me') return 'MY CARE LABEL';
  return `${clean.toUpperCase()}'S CARE LABEL`;
}

export function splitFooter(footer: string): [string, string] {
  const idx = footer.indexOf('Danger');
  if (idx === -1) return [footer.trim(), ''];
  return [footer.slice(0, idx).trim(), footer.slice(idx).trim()];
}

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ThreadGeom {
  id: 'move' | 'jio' | 'dont';
  d: string;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  delaySec: number;
}

function getOffsetRelativeTo(el: HTMLElement, ancestor: HTMLElement): BoxRect {
  let x = 0;
  let y = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== ancestor) {
    x += cur.offsetLeft;
    y += cur.offsetTop;
    cur = cur.offsetParent as HTMLElement | null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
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

export function CareTag({
  label,
  stitching = false,
  onStitched,
  size = 'full',
  ramble,
  quick = false,
}: CareTagProps) {
  const maskId = `ct-stitch-mask-${useId().replace(/:/g, '')}`;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rambleRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const moveRowRef = useRef<HTMLDivElement | null>(null);
  const jioRowRef = useRef<HTMLDivElement | null>(null);
  const dontRowRef = useRef<HTMLDivElement | null>(null);

  const onStitchedRef = useRef(onStitched);
  onStitchedRef.current = onStitched;

  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());
  const [done, setDone] = useState<boolean>(() => !stitching || size !== 'full' || prefersReducedMotion());
  const hasFiredRef = useRef(false);

  const defaultDims =
    size === 'mini' ? { w: 162, h: 150 } : size === 'chat' ? { w: 320, h: 380 } : { w: 342, h: 460 };
  const [dims, setDims] = useState(defaultDims);
  const [stageDims, setStageDims] = useState({ w: 342, h: 560 });
  const [threads, setThreads] = useState<ThreadGeom[]>([]);

  const isQuickMode = Boolean(quick);
  const rambleTrimmed = ramble?.trim() || '';
  const showRambleNote = size === 'full' && !isQuickMode && rambleTrimmed.length > 0;

  // Measure card perimeter & ramble-to-row thread anchor points using layout offsets (immune to CSS transforms)
  useLayoutEffect(() => {
    const cardEl = cardRef.current;
    if (!cardEl) return;

    const measure = () => {
      const w = cardEl.offsetWidth;
      const h = cardEl.offsetHeight;
      if (w > 0 && h > 0) {
        setDims((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }

      const stageEl = stageRef.current;
      const noteEl = rambleRef.current;
      const moveEl = moveRowRef.current;
      const jioEl = jioRowRef.current;
      const dontEl = dontRowRef.current;

      if (showRambleNote && stageEl && noteEl && moveEl && jioEl && dontEl) {
        const sw = stageEl.offsetWidth;
        const sh = stageEl.offsetHeight;
        if (sw > 0 && sh > 0) {
          setStageDims((prev) => (prev.w === sw && prev.h === sh ? prev : { w: sw, h: sh }));
          const note = getOffsetRelativeTo(noteEl, stageEl);
          const move = getOffsetRelativeTo(moveEl, stageEl);
          const jio = getOffsetRelativeTo(jioEl, stageEl);
          const dont = getOffsetRelativeTo(dontEl, stageEl);

          const sy = note.y + note.h - 2;
          const leftTrack = Math.max(10, move.x - 7);
          const rightTrack = Math.min(sw - 10, jio.x + jio.w + 7);

          // Thread 1 (Move): starts left-center of note, gentle S-curve to start of Move quote
          const t1sx = note.x + note.w * 0.34;
          const t1ex = move.x + 6;
          const t1ey = move.y + 22;
          const t1d = `M ${t1sx.toFixed(1)} ${sy.toFixed(1)} C ${(t1sx - 24).toFixed(1)} ${(sy + (t1ey - sy) * 0.36).toFixed(1)}, ${leftTrack.toFixed(1)} ${(t1ey - (t1ey - sy) * 0.34).toFixed(1)}, ${t1ex.toFixed(1)} ${t1ey.toFixed(1)}`;

          // Thread 2 (Jio): starts right side of note, sweeps cleanly down right seam into Keep jio-ing me
          const t2sx = note.x + note.w * 0.76;
          const t2ex = jio.x + jio.w - 6;
          const t2ey = jio.y + 20;
          const t2d = `M ${t2sx.toFixed(1)} ${sy.toFixed(1)} C ${rightTrack.toFixed(1)} ${(sy + (t2ey - sy) * 0.22).toFixed(1)}, ${rightTrack.toFixed(1)} ${(t2ey - (t2ey - sy) * 0.2).toFixed(1)}, ${t2ex.toFixed(1)} ${t2ey.toFixed(1)}`;

          // Thread 3 (Don't): starts left side of note, sweeps cleanly down left seam into Please don't
          const t3sx = note.x + note.w * 0.14;
          const t3ex = dont.x + 6;
          const t3ey = dont.y + 20;
          const t3d = `M ${t3sx.toFixed(1)} ${sy.toFixed(1)} C ${leftTrack.toFixed(1)} ${(sy + (t3ey - sy) * 0.24).toFixed(1)}, ${leftTrack.toFixed(1)} ${(t3ey - (t3ey - sy) * 0.2).toFixed(1)}, ${t3ex.toFixed(1)} ${t3ey.toFixed(1)}`;

          setThreads([
            { id: 'move', d: t1d, sx: t1sx, sy, ex: t1ex, ey: t1ey, delaySec: 1.45 },
            { id: 'jio', d: t2d, sx: t2sx, sy, ex: t2ex, ey: t2ey, delaySec: 2.05 },
            { id: 'dont', d: t3d, sx: t3sx, sy, ex: t3ex, ey: t3ey, delaySec: 2.65 },
          ]);
        }
      } else {
        setThreads([]);
      }
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(cardEl);
    if (stageRef.current) ro.observe(stageRef.current);
    if (rambleRef.current) ro.observe(rambleRef.current);
    return () => ro.disconnect();
  }, [size, label, showRambleNote, rambleTrimmed]);

  // Listen for live reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Orchestrate the 4s stitch timeline (or <400ms quick clip-on) and fire onStitched once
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

    hasFiredRef.current = false;
    setDone(false);
    const duration = quick ? QUICK_DURATION_MS : STITCH_DURATION_MS;
    const timer = window.setTimeout(fireOnce, duration);
    return () => window.clearTimeout(timer);
  }, [stitching, reduced, size, quick]);

  const isFullStitch = stitching && size === 'full' && !isQuickMode && !reduced && !done;
  const isQuickAnim = stitching && size === 'full' && isQuickMode && !reduced && !done;

  const inset = size === 'mini' ? 5 : size === 'chat' ? 6 : 7;
  const innerRadius = size === 'mini' ? 8 : size === 'chat' ? 10 : 12;
  const dashArray = size === 'mini' ? '4.5 4' : size === 'chat' ? '5 4.5' : '6 5';
  const stitchStroke = size === 'mini' ? 1.3 : size === 'chat' ? 1.45 : 1.75;
  const perimeterPath = buildPerimeterPath(dims.w, dims.h, inset, innerRadius);

  const showLoopIn = label.loopIn.kind !== 'none' && label.shareLoopIn === true;
  const loopInText = showLoopIn ? formatLoopIn(label.loopIn) : null;
  const chosenSymbols: CareSymbol[] = label.mine.length > 0 ? label.mine : ['listen'];
  const ownerDisplay = label.owner.trim() || 'Me';
  const headerTitle = formatHeaderTitle(ownerDisplay);
  const [footerLead, footerUrgent] = splitFooter(FOOTER);
  const iconSize = size === 'mini' ? 20 : 28;

  const rowStyle = (delaySec: number): CSSProperties =>
    ({ '--row-delay': `${delaySec}s` }) as CSSProperties;

  const stageClass = [
    'care-tag-stage',
    isFullStitch ? 'is-stitching' : '',
    isQuickAnim ? 'is-quick' : '',
    showRambleNote ? 'has-ramble' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={stageRef}
      className={stageClass}
      data-size={size}
      data-stitching={isFullStitch || isQuickAnim ? 'true' : 'false'}
    >
      {/* Handwritten-feeling ramble note card above the tag during/after transformation */}
      {showRambleNote && (
        <div
          ref={rambleRef}
          className={`care-tag__ramble${isFullStitch ? '' : ' is-settled'}`}
          aria-label="Your original note"
          data-testid="care-tag-ramble"
        >
          <p className="care-tag__ramble-text">&ldquo;{rambleTrimmed}&rdquo;</p>
        </div>
      )}

      <div className="care-tag__card-wrap">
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
            {isFullStitch && (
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
              mask={isFullStitch ? `url(#${maskId})` : undefined}
            />
          </svg>

          {/* Silver needle traveling around the inner stitch perimeter */}
          {isFullStitch && (
            <span
              className="care-tag__needle"
              style={{ offsetPath: `path('${perimeterPath}')` }}
              aria-hidden="true"
            >
              <SilverNeedle />
            </span>
          )}

          {/* Header: "{OWNER}'S CARE LABEL" (or "MY CARE LABEL"); plain name at mini size */}
          <header className="care-tag__head">
            <div className="care-tag__head-content">
              <span className="care-tag__owner">
                {size === 'mini' ? ownerDisplay : headerTitle}
              </span>
            </div>
            {isFullStitch && <SewUnderline />}
          </header>

          {/* Chosen wash symbol(s): ONE compact row of ONLY the chosen symbols */}
          <div
            className="care-tag__syms"
            role="group"
            aria-label="Preferred care symbols"
          >
            {chosenSymbols.map((sym) => (
              <span key={sym} className="care-tag__sym-chip">
                <WashIcon symbol={sym} size={iconSize} />
                <span className="care-tag__sym-name">{SYMBOL_NAMES[sym]}</span>
              </span>
            ))}
          </div>

          {/* The Move (big & scannable) */}
          <div ref={moveRowRef} className="care-tag__row care-tag__row--move" style={rowStyle(1.62)}>
            <div className="care-tag__row-inner">
              <p className="care-tag__move">&ldquo;{label.move}&rdquo;</p>
            </div>
            {isFullStitch && <SewUnderline />}
          </div>

          {/* Full & Chat rows: KEEP JIO-ING ME, PLEASE DON'T, optional WHO I'D WANT LOOPED IN */}
          {size !== 'mini' && (
            <>
              <div ref={jioRowRef} className="care-tag__row care-tag__row--jio" style={rowStyle(2.22)}>
                <div className="care-tag__row-inner">
                  <span className="care-tag__k">Keep jio-ing me</span>
                  <p className="care-tag__v">{label.jio}</p>
                </div>
                {isFullStitch && <SewUnderline />}
              </div>

              <div ref={dontRowRef} className="care-tag__row care-tag__row--dont" style={rowStyle(2.82)}>
                <div className="care-tag__row-inner">
                  <span className="care-tag__k">Please don&apos;t</span>
                  <p className="care-tag__v">{label.dont}</p>
                </div>
                {isFullStitch && <SewUnderline />}
              </div>

              {loopInText && (
                <div className="care-tag__row care-tag__row--loopin" style={rowStyle(3.15)}>
                  <div className="care-tag__row-inner">
                    <span className="care-tag__k">Who I&apos;d want looped in</span>
                    <span className="care-tag__loopin-val">{loopInText}</span>
                    {size === 'full' && <span className="care-tag__k-note">{LOYALTY}</span>}
                  </div>
                  {isFullStitch && <SewUnderline />}
                </div>
              )}

              {/* Footer: CHECK_IN + FINE_PRINT + 2-line FOOTER (always readable at chat & full sizes) */}
              <footer className="care-tag__foot">
                <p className="care-tag__checkin">{CHECK_IN}</p>
                <p className="care-tag__fine">{FINE_PRINT}</p>
                <p className="care-tag__safety">
                  <span className="care-tag__safety-lead">{footerLead}</span>
                  {footerUrgent && (
                    <strong className="care-tag__safety-urgent">{footerUrgent}</strong>
                  )}
                </p>
              </footer>
            </>
          )}
        </article>
      </div>

      {/* Red running-stitch threads drawn from ramble note into move / jio / dont rows */}
      {showRambleNote && isFullStitch && threads.length > 0 && (
        <svg
          className="care-tag__threads-svg"
          viewBox={`0 0 ${stageDims.w} ${stageDims.h}`}
          aria-hidden="true"
        >
          <defs>
            {threads.map((t) => (
              <mask key={t.id} id={`${maskId}-thread-${t.id}`}>
                <path
                  className="care-tag__thread-mask"
                  style={{ '--thread-delay': `${t.delaySec}s` } as CSSProperties}
                  d={t.d}
                  pathLength={1000}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={14}
                  strokeLinecap="round"
                />
              </mask>
            ))}
          </defs>
          {threads.map((t) => (
            <g key={t.id} className="care-tag__thread-group">
              <circle
                className="care-tag__thread-dot"
                style={{ '--dot-delay': `${t.delaySec}s` } as CSSProperties}
                cx={t.sx}
                cy={t.sy}
                r={4}
                fill="#B33024"
              />
              <path
                d={t.d}
                fill="none"
                stroke="#B33024"
                strokeWidth={4}
                strokeDasharray="8 6"
                strokeLinecap="round"
                mask={`url(#${maskId}-thread-${t.id})`}
              />
              <circle
                className="care-tag__thread-dot"
                style={{ '--dot-delay': `${(t.delaySec + 0.44).toFixed(2)}s` } as CSSProperties}
                cx={t.ex}
                cy={t.ey}
                r={4}
                fill="#B33024"
              />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
