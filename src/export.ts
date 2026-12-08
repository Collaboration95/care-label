import { washIconSvgInner } from './art/WashIcon';
import { formatLoopIn } from './components/CareTag';
import type { CareLabel, CareSymbol } from './types';
import { FINE_PRINT, FOOTER, LOYALTY, SYMBOL_NAMES } from './types';

const ALL_SYMBOLS: CareSymbol[] = ['listen', 'sort', 'distract'];
const FONT_STACK = "'Fredoka', 'SF Pro Rounded', ui-rounded, system-ui, -apple-system, sans-serif";

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Estimates character width slightly conservatively for Fredoka so wrapped lines
 * never clip past the cotton tag's inner red stitch border.
 */
function charWidthUnits(ch: string): number {
  if (ch === ' ') return 0.34;
  if (/[ilI1.,;:'"|!()[\]]/.test(ch)) return 0.32;
  if (/[MWmw@#%&]/.test(ch)) return 0.86;
  if (/[A-Z]/.test(ch)) return 0.68;
  return 0.56;
}

function measureApproxPx(text: string, fontSize: number): number {
  let units = 0;
  for (const ch of text) units += charWidthUnits(ch);
  return units * fontSize;
}

function wrapText(text: string, maxWidthPx: number, fontSize: number): string[] {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (!normalized) return [''];

  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushLongWord = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      if (chunk && measureApproxPx(chunk + ch, fontSize) > maxWidthPx) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    current = chunk;
  };

  for (const word of words) {
    if (!current) {
      if (measureApproxPx(word, fontSize) > maxWidthPx) {
        pushLongWord(word);
      } else {
        current = word;
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (measureApproxPx(candidate, fontSize) <= maxWidthPx) {
      current = candidate;
    } else {
      lines.push(current);
      if (measureApproxPx(word, fontSize) > maxWidthPx) {
        pushLongWord(word);
      } else {
        current = word;
      }
    }
  }

  if (current) lines.push(current);
  return lines;
}

function renderTextLines(
  lines: string[],
  x: number,
  startY: number,
  lineHeight: number,
  attrs: string,
): string {
  return lines
    .map((line, i) => `<text x="${x}" y="${startY + i * lineHeight}" ${attrs}>${escapeXml(line)}</text>`)
    .join('');
}

/**
 * Builds a standalone 1080px-wide SVG string of the finished cotton care tag.
 * Always includes FINE_PRINT and FOOTER sized to remain readable in chat previews.
 */
export function tagSvgString(label: CareLabel): string {
  const W = 1080;
  const padX = 52;
  const cardX = padX;
  const cardY = 82;
  const cardW = W - padX * 2; // 976
  const innerPadX = 62;
  const contentX = cardX + innerPadX; // 114
  const contentW = cardW - innerPadX * 2; // 852

  const ownerDisplay = (label.owner.trim() || 'Me').toUpperCase();
  const mineSet = new Set(label.mine);
  const loopInText = formatLoopIn(label.loopIn);

  // Pre-wrap every text block so we can compute the exact card height cleanly
  const moveFontSize = 52;
  const moveLineH = 66;
  const moveLines = wrapText(`\u201C${label.move.trim()}\u201D`, contentW, moveFontSize);

  const bodyFontSize = 42;
  const bodyLineH = 55;
  const jioLines = wrapText(label.jio.trim(), contentW, bodyFontSize);
  const dontLines = wrapText(label.dont.trim(), contentW, bodyFontSize);

  const fineFontSize = 33;
  const fineLineH = 44;
  const fineLines = wrapText(FINE_PRINT, contentW, fineFontSize);

  const footerFontSize = 38;
  const footerLineH = 50;
  const footerLines = wrapText(FOOTER, contentW - 12, footerFontSize);

  // Lay out sections top-to-bottom
  const sections: string[] = [];
  let y = cardY + 76;

  // 1. Header: CARE LABEL · OWNER + optional "your words" pill
  const headerText = `CARE LABEL \u00B7 ${ownerDisplay}`;
  sections.push(
    `<text x="${contentX}" y="${y + 24}" font-family="${FONT_STACK}" font-size="33" font-weight="700" letter-spacing="3" fill="#5D554B">${escapeXml(headerText)}</text>`,
  );

  if (label.source === 'ramble') {
    const pillW = 210;
    const pillH = 52;
    const pillX = contentX + contentW - pillW;
    const pillY = y - 14;
    sections.push(
      `<rect x="${pillX}" y="${pillY}" width="${pillW}" height="${pillH}" rx="26" fill="#FCECE9" stroke="#B33024" stroke-width="4" />`,
      `<text x="${pillX + pillW / 2}" y="${pillY + 36}" text-anchor="middle" font-family="${FONT_STACK}" font-size="30" font-weight="700" fill="#B33024">your words</text>`,
    );
  }

  y += 66;

  // 2. Wash symbols grid (3 equal tiles)
  const tileGap = 24;
  const tileW = (contentW - tileGap * 2) / 3; // 268
  const tileH = 246;

  ALL_SYMBOLS.forEach((sym, idx) => {
    const tx = contentX + idx * (tileW + tileGap);
    const ty = y;
    const isMine = mineSet.has(sym);
    const tileFill = isMine ? '#FCECE9' : '#F6F2E8';
    const tileStroke = isMine ? '#B33024' : '#D6CEBE';
    const tileStrokeW = isMine ? 5 : 4;
    const fg = isMine ? '#B33024' : '#665E53';

    sections.push(
      `<rect x="${tx.toFixed(1)}" y="${ty}" width="${tileW.toFixed(1)}" height="${tileH}" rx="34" fill="${tileFill}" stroke="${tileStroke}" stroke-width="${tileStrokeW}" />`,
    );

    if (isMine) {
      sections.push(
        `<circle cx="${(tx + tileW - 26).toFixed(1)}" cy="${ty + 26}" r="11" fill="#B33024" />`,
      );
    }

    // Center the 36x36 WashIcon scaled to 114x114
    const iconBox = 114;
    const scale = iconBox / 36;
    const ix = tx + (tileW - iconBox) / 2;
    const iy = ty + 36;
    sections.push(
      `<g transform="translate(${ix.toFixed(1)} ${iy.toFixed(1)}) scale(${scale.toFixed(4)})" color="${fg}" stroke="${fg}" fill="none" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${washIconSvgInner(sym)}</g>`,
    );

    sections.push(
      `<text x="${(tx + tileW / 2).toFixed(1)}" y="${ty + 206}" text-anchor="middle" font-family="${FONT_STACK}" font-size="31" font-weight="700" fill="${fg}">${escapeXml(SYMBOL_NAMES[sym])}</text>`,
    );
  });

  y += tileH + 40;

  const pushDivider = (atY: number) => {
    sections.push(
      `<line x1="${contentX}" y1="${atY}" x2="${contentX + contentW}" y2="${atY}" stroke="#D6CEC0" stroke-width="4" stroke-dasharray="14 11" stroke-linecap="round" />`,
    );
  };

  // 3. The Move (big, bold, in quotes)
  pushDivider(y);
  y += 66;
  sections.push(
    renderTextLines(
      moveLines,
      contentX,
      y,
      moveLineH,
      `font-family="${FONT_STACK}" font-size="${moveFontSize}" font-weight="700" fill="#2B2620"`,
    ),
  );
  y += (moveLines.length - 1) * moveLineH + 48;

  // 4. KEEP JIO-ING ME
  pushDivider(y);
  y += 50;
  sections.push(
    `<text x="${contentX}" y="${y}" font-family="${FONT_STACK}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">KEEP JIO-ING ME</text>`,
  );
  y += 52;
  sections.push(
    renderTextLines(
      jioLines,
      contentX,
      y,
      bodyLineH,
      `font-family="${FONT_STACK}" font-size="${bodyFontSize}" font-weight="600" fill="#2B2620"`,
    ),
  );
  y += (jioLines.length - 1) * bodyLineH + 44;

  // 5. PLEASE DON'T
  pushDivider(y);
  y += 50;
  sections.push(
    `<text x="${contentX}" y="${y}" font-family="${FONT_STACK}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">PLEASE DON&apos;T</text>`,
  );
  y += 52;
  sections.push(
    renderTextLines(
      dontLines,
      contentX,
      y,
      bodyLineH,
      `font-family="${FONT_STACK}" font-size="${bodyFontSize}" font-weight="600" fill="#2B2620"`,
    ),
  );
  y += (dontLines.length - 1) * bodyLineH + 44;

  // 6. Optional WHO I'D WANT LOOPED IN
  if (loopInText) {
    pushDivider(y);
    y += 50;
    sections.push(
      `<text x="${contentX}" y="${y}" font-family="${FONT_STACK}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">WHO I&apos;D WANT LOOPED IN</text>`,
    );
    y += 24;
    const badgeLines = wrapText(loopInText, contentW - 72, 36);
    const badgeText = badgeLines[0] || loopInText;
    const badgeLineH = 44;
    const badgeH = badgeLines.length === 1 ? 64 : 24 + badgeLines.length * badgeLineH;
    const maxLinePx = Math.max(...badgeLines.map((l) => measureApproxPx(l, 36)));
    const badgeW = Math.min(contentW, Math.max(240, Math.ceil(maxLinePx) + 72));
    sections.push(
      `<rect x="${contentX}" y="${y}" width="${badgeW}" height="${badgeH}" rx="32" fill="#EFE7D6" stroke="#2B2620" stroke-width="4" />`,
      badgeLines.length === 1
        ? `<text x="${contentX + badgeW / 2}" y="${y + 44}" text-anchor="middle" font-family="${FONT_STACK}" font-size="36" font-weight="700" fill="#2B2620">${escapeXml(badgeText)}</text>`
        : renderTextLines(
            badgeLines,
            contentX + 36,
            y + 46,
            badgeLineH,
            `font-family="${FONT_STACK}" font-size="36" font-weight="700" fill="#2B2620"`,
          ),
    );
    y += badgeH + 34;
    sections.push(
      `<text x="${contentX}" y="${y}" font-family="${FONT_STACK}" font-size="27" font-weight="500" fill="#5D554B">${escapeXml(LOYALTY)}</text>`,
    );
    y += 38;
  }

  // 7. Footer: FINE_PRINT + FOOTER (large & readable when shrunk in chat)
  pushDivider(y);
  y += 56;
  const centerX = W / 2;
  sections.push(
    renderTextLines(
      fineLines,
      centerX,
      y,
      fineLineH,
      `text-anchor="middle" font-family="${FONT_STACK}" font-size="${fineFontSize}" font-weight="600" fill="#5D554B"`,
    ),
  );
  y += fineLines.length * fineLineH + 14;
  sections.push(
    renderTextLines(
      footerLines,
      centerX,
      y,
      footerLineH,
      `text-anchor="middle" font-family="${FONT_STACK}" font-size="${footerFontSize}" font-weight="700" fill="#2B2620"`,
    ),
  );
  y += (footerLines.length - 1) * footerLineH + 64;

  const cardH = y - cardY;
  const H = cardY + cardH + 64;

  // Sewn hanger loop centered at top of tag
  const loopW = 188;
  const loopH = 42;
  const loopX = (W - loopW) / 2;
  const loopY = cardY - loopH + 4;

  const innerInset = 22;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    // Warm cream backdrop
    `<rect width="${W}" height="${H}" fill="#FBF6EC" />`,
    // Solid ink offset shadow (no blur)
    `<rect x="${cardX}" y="${cardY + 12}" width="${cardW}" height="${cardH}" rx="52" fill="#2B2620" />`,
    // Sewn hanger tab/loop at top center
    `<path d="M ${loopX} ${cardY + 4} V ${loopY + 24} Q ${loopX} ${loopY} ${loopX + 24} ${loopY} H ${loopX + loopW - 24} Q ${loopX + loopW} ${loopY} ${loopX + loopW} ${loopY + 24} V ${cardY + 4} Z" fill="#EFE7D6" stroke="#2B2620" stroke-width="6" stroke-linejoin="round" />`,
    `<line x1="${loopX + 38}" y1="${cardY - 12}" x2="${loopX + loopW - 38}" y2="${cardY - 12}" stroke="#B33024" stroke-width="5" stroke-dasharray="12 9" stroke-linecap="round" />`,
    // Main cotton card
    `<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="52" fill="#FFFDF7" stroke="#2B2620" stroke-width="6" />`,
    // Inner running stitch border
    `<rect x="${cardX + innerInset}" y="${cardY + innerInset}" width="${cardW - innerInset * 2}" height="${cardH - innerInset * 2}" rx="34" fill="none" stroke="#B33024" stroke-width="5" stroke-dasharray="18 14" stroke-linecap="round" opacity="0.85" />`,
    // Tag content
    ...sections,
    `</svg>`,
  ].join('');
}

/**
 * Renders the finished care tag SVG to a real 1080px-wide image/png Blob via canvas.
 */
export async function labelToPng(label: CareLabel): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Fall back gracefully if font loading rejects offline
    }
  }

  const svg = tagSvgString(label);
  const widthMatch = svg.match(/\bwidth="(\d+)"/);
  const heightMatch = svg.match(/\bheight="(\d+)"/);
  const width = widthMatch ? Number(widthMatch[1]) : 1080;
  const height = heightMatch ? Number(heightMatch[1]) : 1480;

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to load care tag SVG image'));
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');

    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/png'),
    );
    if (!pngBlob) throw new Error('Canvas PNG export returned null');
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
