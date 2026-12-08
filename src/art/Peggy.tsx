// Peggy — the Care Label mascot. A plump olive-backed sunbird whose beak is a
// wooden clothes-peg, trailing a red thread. Drawn in a 120×120 viewBox.
// Static pose geometry lives in the SVG; Peggy.css only adds motion.
import { useId } from 'react';
import './Peggy.css';

export type PeggyPose = 'idle' | 'stitch' | 'clip' | 'nod' | 'still';

type Palette = {
  ink: string; back: string; backShade: string; belly: string; bellyShade: string;
  wood: string; woodShade: string; metal: string; thread: string; cream: string; shadow: string;
};

const WARM: Palette = {
  ink: '#2B2620', back: '#7E8F3A', backShade: '#5F6E28', belly: '#F2C94C', bellyShade: '#E0AE2E',
  wood: '#D0A978', woodShade: '#B98E5C', metal: '#C9C4B8', thread: '#B33024', cream: '#FFFDF7', shadow: '#2B2620',
};
const STILL: Palette = {
  ink: '#4A453E', back: '#C9C4B8', backShade: '#9C978C', belly: '#E7E3DA', bellyShade: '#D6D1C6',
  wood: '#E7E3DA', woodShade: '#C9C4B8', metal: '#C9C4B8', thread: '#9C978C', cream: '#FFFDF7', shadow: '#4A453E',
};

// Shift every coordinate pair of an absolute M/C/L/Z path (used to cut rim-shade crescents).
const shift = (d: string, dx: number, dy: number) => {
  let i = 0;
  return d.replace(/-?\d+(?:\.\d+)?/g, (n) => String(+(+n + (i++ % 2 ? dy : dx)).toFixed(2)));
};

// Silhouette: round body with a soft crown, forehead bulge and a full chest.
const BODY =
  'M58 23C76 23 89 35 90.5 53C98 65 97 87 83 96.5C71 104.5 41 104.5 29 96C16.5 87 14 68 21.5 56' +
  'C25.5 49 29.5 42 34 36.5C40 28 48 23 58 23Z';
const BODY_SHADE = BODY + shift(BODY, -7, -6);
// Yellow throat + belly (clipped to the body).
const BELLY = 'M74 55A35 31 0 1 1 73.9 55Z';
// Folded wing (teardrop, tip toward the tail) + its shade crescent.
const WING = 'M52 57C63 60 66 79 55 88C46 95 31 93 22 86C29 83 33 74 36 67C40 60 45 56 52 57Z';
const WING_SHADE = WING + shift(WING, -3, -5);
// Wing tucked across the chest (nod): root at the side, tip at the heart.
const WING_TUCK = 'M45 58C57 57 70 66 80 79C68 86 52 90 42 85C35 80 35 63 45 58Z';
const WING_TUCK_SHADE = WING_TUCK + shift(WING_TUCK, -1, -5);
const TAIL = 'M26 78C19 75 11 72 5.5 72.5C4 77 8 84 13 87C18 90 24 91 29 89Z';

const THREADS: Record<PeggyPose, string> = {
  idle: 'M110 60C118 61 119.5 70 113 74.5C106.5 79 107 89 116 88.5',
  stitch: 'M110 60C119 62 119 75 110 78C100 81 99 70 107 69C114 68 118 78 113 85C111 88 109 89.5 108.5 91.5',
  clip: 'M110 60C117 64 118 80 113 90C111 94 109.5 97.5 108.5 100.5',
  nod: 'M110 60C118 61 119.5 70 113 74.5C106.5 79 107 89 116 88.5',
  still: 'M110 61C110.6 67 110.6 74 110 83',
};

export function Peggy({ pose = 'idle', size = 96, className }: { pose?: PeggyPose; size?: number; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const bodyClip = `peggy-body-${uid}`;
  const bellyClip = `peggy-belly-${uid}`;
  const wingClip = `peggy-wing-${uid}`;
  const still = pose === 'still';
  const c = still ? STILL : WARM;
  const sw = 3.5; // outline weight at 120px
  const wing = pose === 'nod' ? WING_TUCK : WING;
  const wingShade = pose === 'nod' ? WING_TUCK_SHADE : WING_SHADE;

  // Pose-specific static geometry
  const lean = pose === 'clip' ? 'translate(0 -6) rotate(5 56 100)' : pose === 'stitch' ? 'rotate(4 56 100)' : undefined;
  const wingT =
    pose === 'clip' ? 'rotate(-30 50 58)' :
    still ? 'translate(2 0)' : undefined;

  const cls = ['peggy', `peggy--${pose}`, className].filter(Boolean).join(' ');
  const label = still ? 'Peggy the sunbird, sitting quietly with you' : 'Peggy the sunbird';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className={cls}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label={label}
    >
      <defs>
        <clipPath id={bodyClip}><path d={BODY} /></clipPath>
        <clipPath id={bellyClip}><path d={BELLY} /></clipPath>
        <clipPath id={wingClip}><path d={wing} /></clipPath>
      </defs>

      {pose === 'clip' ? (
        <g className="peggy-pole">
          <rect x="2" y="101" width="116" height="10" rx="5" fill="#CBB585" stroke={c.ink} strokeWidth={3} />
          <path d="M22 102.5V109.5M90 102.5V109.5" stroke={c.ink} strokeWidth={2.4} strokeLinecap="round" />
          <path d="M105.2 102.6L106.2 109.6M108.6 102.6L109.6 109.6" stroke={c.thread} strokeWidth={2.4} strokeLinecap="round" />
        </g>
      ) : (
        <ellipse className="peggy-shadow" cx="57" cy="109" rx="31" ry="5" fill={c.shadow} opacity="0.13" />
      )}

      {/* tiny feet */}
      <g className="peggy-feet" stroke={c.ink} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {pose === 'clip' ? (
          <>
            <path d="M47 95V100M43 104C43.5 100 50.5 99.5 52 104" />
            <path d="M63 95V100M59 104C59.5 100 66.5 99.5 68 104" />
          </>
        ) : (
          <>
            <path d="M47 99V106.5M43.5 106.5H53" />
            <path d="M63 99V106.5M59.5 106.5H69" />
          </>
        )}
      </g>

      <g className="peggy-motion">
      <g className="peggy-bird" transform={lean}>
        <path className="peggy-tail" d={TAIL} fill={c.backShade} stroke={c.ink} strokeWidth={sw} strokeLinejoin="round" />

        {/* far wing, only when wings are out */}
        {pose === 'clip' && (
          <path d="M32 50C24 42 13 40 6.5 44C10 52 19 58 28 60Z" fill={c.backShade} stroke={c.ink} strokeWidth={sw} strokeLinejoin="round" />
        )}

        {/* body: one flat fill + one shade crescent per colour */}
        <g clipPath={`url(#${bodyClip})`}>
          <path d={BODY} fill={c.back} />
          <path d={BODY_SHADE} fill={c.backShade} fillRule="evenodd" />
          <g clipPath={`url(#${bellyClip})`}>
            <path d={BODY} fill={c.belly} />
            <path d={BODY_SHADE} fill={c.bellyShade} fillRule="evenodd" />
          </g>
        </g>
        <path d={BODY} fill="none" stroke={c.ink} strokeWidth={sw} strokeLinejoin="round" />

        {/* gloss + cheek */}
        <path d="M37.5 38C41.5 32 47.5 29 53 28.8" fill="none" stroke={c.cream} strokeWidth={3.6} strokeLinecap="round" opacity="0.6" />
        {!still && <ellipse cx="67" cy="62" rx="5.4" ry="3.3" fill={c.thread} opacity="0.26" />}

        {/* eyes */}
        <g className="peggy-face">
          {pose === 'nod' ? (
            <g fill="none" stroke={c.ink} strokeWidth={3.4} strokeLinecap="round">
              <path d="M55.5 50C57.8 43.8 66.2 43.8 68.5 50" />
              <path d="M75 49.5C76.8 44 83.2 44 85 49.5" />
            </g>
          ) : (
            <g className="peggy-eyes">
              <ellipse cx="62" cy="48" rx={still ? 6.4 : 7.2} ry={still ? 7 : 8.4} fill={c.ink} />
              <ellipse cx="80.5" cy="47" rx={still ? 5.2 : 5.9} ry={still ? 6.6 : 7.8} fill={c.ink} />
              <circle cx="59.6" cy={still ? 45.6 : 44.8} r={still ? 2.4 : 3} fill={c.cream} />
              <circle cx="64.6" cy="51.4" r="1.3" fill={c.cream} />
              <circle cx="78.6" cy={still ? 44.8 : 44.2} r={still ? 2 : 2.4} fill={c.cream} />
              <circle cx="82.6" cy="50.2" r="1.1" fill={c.cream} />
            </g>
          )}
        </g>

        {/* thread, tucked under the peg tip */}
        <path
          className="peggy-thread"
          d={THREADS[pose]}
          fill="none"
          stroke={c.thread}
          strokeWidth={still ? 2.6 : 3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={100}
        />

        {/* clothes-peg beak: two wooden halves, a jaw notch and a tiny spring */}
        <g className="peggy-peg" stroke={c.ink} strokeWidth={2.6} strokeLinejoin="round">
          <path className="peggy-peg-top" d="M85 53.5L108 56C112 56.5 114.5 58 114.5 60H85Z" fill={c.wood} />
          <path className="peggy-peg-bot" d="M85 60H114.5C114.5 62 112 63.5 108 64L85 66.5Z" fill={c.woodShade} />
          <ellipse cx="106" cy="60" rx="2.6" ry="1.7" fill={c.ink} stroke="none" />
          <path d="M98 56.6L103 57.2" stroke={c.woodShade} strokeWidth={1.6} strokeLinecap="round" />
          <path d="M91 55.2L86 54.6" stroke={c.ink} strokeWidth={1.8} strokeLinecap="round" />
          <circle cx="93.5" cy="60" r="3.4" fill={c.metal} strokeWidth={2.2} />
          <path d="M92.3 58.2V61.8M94.7 58.2V61.8" strokeWidth={1.2} strokeLinecap="round" />
        </g>

        {/* stitch: a needle on the end of the thread */}
        {pose === 'stitch' && (
          <g className="peggy-needle" strokeLinecap="round">
            <path d="M107.5 90L116.5 104" stroke={c.ink} strokeWidth={4.6} />
            <path d="M107.5 90L116.5 104" stroke={c.metal} strokeWidth={2} />
            <circle cx="108.6" cy="91.7" r="0.8" fill={c.ink} />
          </g>
        )}

        {/* near wing */}
        <g className="peggy-wing" transform={wingT}>
          <path d={wing} fill={c.back} />
          <path d={wingShade} fill={c.backShade} fillRule="evenodd" clipPath={`url(#${wingClip})`} />
          <path d={wing} fill="none" stroke={c.ink} strokeWidth={sw} strokeLinejoin="round" />
        </g>
      </g>
      </g>
    </svg>
  );
}

export default Peggy;
