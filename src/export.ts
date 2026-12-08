// STUB — owned by the art slice. Renders a label to a PNG (SVG string → canvas), footer included.
import type { CareLabel } from './types';

export function tagSvgString(label: CareLabel): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="960"><rect width="720" height="960" fill="#FFFDF7"/><text x="40" y="80" font-size="40">${label.owner}</text></svg>`;
}

export async function labelToPng(label: CareLabel): Promise<Blob> {
  const svg = new Blob([tagSvgString(label)], { type: 'image/svg+xml' });
  return svg; // stub
}
