// STUB — owned by the art slice. The stitch animation (the wow) lives here.
import type { CareLabel } from '../types';
import { FOOTER, FINE_PRINT, SYMBOL_NAMES } from '../types';

export interface CareTagProps {
  label: CareLabel;
  stitching?: boolean; // play the stitch-in animation once
  onStitched?: () => void; // fires when the animation ends (immediately if reduced motion)
  size?: 'full' | 'chat' | 'mini'; // full = Stitch screen, chat = sticker in a chat bubble, mini = clothesline
}

export function CareTag({ label, size = 'full' }: CareTagProps) {
  return (
    <div data-size={size} style={{ border: '2px solid #2B2620', borderRadius: 16, padding: 16, background: '#FFFDF7', maxWidth: 340 }}>
      <b>CARE LABEL · {label.owner}</b>
      <p>{label.mine.map((s) => SYMBOL_NAMES[s]).join(' · ')}</p>
      <p>{label.move}</p>
      <p>{label.jio}</p>
      <p>{label.dont}</p>
      <small>{FINE_PRINT} {FOOTER}</small>
    </div>
  );
}
