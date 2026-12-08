// STUB — owned by the art slice.
export type PeggyPose = 'idle' | 'stitch' | 'clip' | 'nod' | 'still';

export function Peggy({ pose = 'idle', size = 96, className }: { pose?: PeggyPose; size?: number; className?: string }) {
  const still = pose === 'still';
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Peggy the sunbird">
      <ellipse cx="50" cy="58" rx="30" ry="26" fill={still ? '#B9B5AC' : '#8A9A3C'} stroke="#2B2620" strokeWidth="3" />
      <circle cx="58" cy="50" r="4" fill="#2B2620" />
      <rect x="72" y="47" width="20" height="6" rx="2" fill="#D0A978" stroke="#2B2620" strokeWidth="2" />
    </svg>
  );
}
