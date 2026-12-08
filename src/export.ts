import { washIconSvgInner } from './art/WashIcon';
import { formatHeaderTitle, formatLoopIn, splitFooter } from './components/CareTag';
import { deriveAsk } from './names';
import type { CareLabel, CareSymbol } from './types';
import { CHECK_IN, FINE_PRINT, FOOTER, SYMBOL_NAMES } from './types';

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
 * Estimates character width slightly conservatively so wrapped lines
 * never clip past the cotton tag's inner red stitch border.
 */
function charWidthUnits(ch: string): number {
  if (ch === ' ') return 0.32;
  if (/[ilI1.,;:'"|!()[\]]/.test(ch)) return 0.3;
  if (/[MWmw@#%&]/.test(ch)) return 0.84;
  if (/[A-Z]/.test(ch)) return 0.66;
  return 0.54;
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
 * Always includes CHECK_IN, FINE_PRINT, and a 2-line FOOTER sized so the 995 line
 * stays crisp and readable even when previewed ~260px wide in chat.
 */
export function tagSvgString(label: CareLabel): string {
  const W = 1080;
  const padX = 44;
  const cardX = padX;
  const cardY = 82;
  const cardW = W - padX * 2; // 992
  const innerPadX = 56;
  const contentX = cardX + innerPadX; // 100
  const contentW = cardW - innerPadX * 2; // 880

  const headerText = formatHeaderTitle(label.owner);
  const chosenSymbols: CareSymbol[] = label.mine.length > 0 ? label.mine : ['listen'];
  const showLoopIn = label.loopIn.kind !== 'none' && label.shareLoopIn === true;
  const loopInText = showLoopIn ? formatLoopIn(label.loopIn) : null;
  const [footerLead, footerUrgent] = splitFooter(FOOTER);

  // Pre-wrap every text block so we can compute the exact card height cleanly
  const moveFontSize = 60;
  const moveLineH = 74;
  const moveLines = wrapText(`\u201C${label.move.trim()}\u201D`, contentW, moveFontSize);

  const bodyFontSize = 42;
  const bodyLineH = 54;
  const rawAsk = (label.ask?.trim() || deriveAsk(label)).trim();
  const askText = rawAsk.replace(/^["\u201C]+|["\u201D]+$/g, '').trim();
  let askFontSize = bodyFontSize;
  let askLineH = bodyLineH;
  let askLines: string[] = [];
  if (askText) {
    const quotedAsk = `\u201C${askText}\u201D`;
    askLines = wrapText(quotedAsk, contentW, askFontSize);
    if (askLines.length > 2) {
      askFontSize = 38;
      askLineH = 49;
      askLines = wrapText(quotedAsk, contentW, askFontSize);
    }
    if (askLines.length > 2) {
      askFontSize = 35;
      askLineH = 45;
      askLines = wrapText(quotedAsk, contentW, askFontSize);
    }
  }
  const jioText = label.jio.trim();
  const dontText = label.dont.trim();
  const jioLines = jioText ? wrapText(jioText, contentW, bodyFontSize) : [];
  const dontLines = dontText ? wrapText(dontText, contentW, bodyFontSize) : [];

  const checkInFontSize = 34;
  const checkInLineH = 44;
  const checkInLines = wrapText(CHECK_IN, contentW - 12, checkInFontSize);

  const fineFontSize = 31;
  const fineLineH = 40;
  const fineLines = wrapText(FINE_PRINT, contentW - 12, fineFontSize);

  const footerLeadFontSize = 40;
  const footerLeadLineH = 52;
  const footerLeadLines =
    measureApproxPx(footerLead, footerLeadFontSize) <= contentW
      ? [footerLead]
      : wrapText(footerLead, contentW, footerLeadFontSize);

  const footerUrgentFontSize = 48;
  const footerUrgentLineH = 58;
  const footerUrgentLines = footerUrgent
    ? wrapText(footerUrgent, contentW, footerUrgentFontSize)
    : [];

  // Lay out sections top-to-bottom
  const sections: string[] = [];
  let y = cardY + 78;

  // 1. Header: "{OWNER}'S CARE LABEL" (or "MY CARE LABEL")
  sections.push(
    `<text x="${contentX}" y="${y + 22}" font-family="${FONT_STACK}" font-size="34" font-weight="700" letter-spacing="3.2" fill="#5D554B">${escapeXml(headerText)}</text>`,
  );
  y += 58;

  // 2. Chosen wash symbol(s): ONE compact row of ONLY the chosen symbols
  const chipH = 92;
  const chipGap = 22;
  const iconBox = 56;
  const iconScale = iconBox / 36;
  const chipFontSize = 36;
  let chipX = contentX;

  for (const sym of chosenSymbols) {
    const labelText = SYMBOL_NAMES[sym];
    const textW = Math.ceil(measureApproxPx(labelText, chipFontSize));
    const chipW = Math.min(contentW, 24 + iconBox + 18 + textW + 28);

    if (chipX > contentX && chipX + chipW > contentX + contentW) {
      chipX = contentX;
      y += chipH + 16;
    }

    sections.push(
      `<rect x="${chipX.toFixed(1)}" y="${y}" width="${chipW.toFixed(1)}" height="${chipH}" rx="26" fill="#FCECE9" stroke="#B33024" stroke-width="5" />`,
    );

    const ix = chipX + 22;
    const iy = y + (chipH - iconBox) / 2;
    sections.push(
      `<g transform="translate(${ix.toFixed(1)} ${iy.toFixed(1)}) scale(${iconScale.toFixed(4)})" color="#B33024" stroke="#B33024" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${washIconSvgInner(sym)}</g>`,
    );

    sections.push(
      `<text x="${(ix + iconBox + 16).toFixed(1)}" y="${y + 59}" font-family="${FONT_STACK}" font-size="${chipFontSize}" font-weight="700" fill="#B33024">${escapeXml(labelText)}</text>`,
    );

    chipX += chipW + chipGap;
  }

  y += chipH + 40;

  const pushDivider = (atY: number) => {
    sections.push(
      `<line x1="${contentX}" y1="${atY}" x2="${contentX + contentW}" y2="${atY}" stroke="#D6CEC0" stroke-width="4" stroke-dasharray="14 11" stroke-linecap="round" />`,
    );
  };

  // 3. The Move (big, bold, in quotes)
  pushDivider(y);
  y += 74;
  sections.push(
    renderTextLines(
      moveLines,
      contentX,
      y,
      moveLineH,
      `font-family="${FONT_STACK}" font-size="${moveFontSize}" font-weight="700" fill="#2B2620"`,
    ),
  );
  y += (moveLines.length - 1) * moveLineH + 52;

  // 4. YOU COULD ASK (friend-voiced opener, directly under the main move)
  if (askLines.length > 0) {
    pushDivider(y);
    y += 50;
    sections.push(
      `<text x="${contentX}" y="${y}" font-family="${FONT_STACK}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">YOU COULD ASK</text>`,
    );
    y += 52;
    sections.push(
      renderTextLines(
        askLines,
        contentX,
        y,
        askLineH,
        `font-family="${FONT_STACK}" font-size="${askFontSize}" font-weight="600" fill="#2B2620"`,
      ),
    );
    y += (askLines.length - 1) * askLineH + 44;
  }

  // 5. KEEP JIO-ING ME (hidden when empty)
  if (jioText) {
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
  }

  // 5. PLEASE DON'T (hidden when empty)
  if (dontText) {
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
  }

  // 6. Optional loop-in row in the owner's voice (only when loopIn.kind !== 'none' && shareLoopIn === true)
  if (loopInText) {
    pushDivider(y);
    y += 52;
    const loopInFontSize = 38;
    const loopInLineH = 50;
    const loopInLines = wrapText(loopInText, contentW, loopInFontSize);
    sections.push(
      renderTextLines(
        loopInLines,
        contentX,
        y,
        loopInLineH,
        `font-family="${FONT_STACK}" font-size="${loopInFontSize}" font-weight="500" fill="#2B2620"`,
      ),
    );
    y += (loopInLines.length - 1) * loopInLineH + 44;
  }

  // 7. Footer: CHECK_IN + FINE_PRINT + 2-line FOOTER (40px lead + 48px bold 995 line)
  pushDivider(y);
  y += 54;
  const centerX = W / 2;

  sections.push(
    renderTextLines(
      checkInLines,
      centerX,
      y,
      checkInLineH,
      `text-anchor="middle" font-family="${FONT_STACK}" font-size="${checkInFontSize}" font-weight="500" fill="#5D554B"`,
    ),
  );
  y += (checkInLines.length - 1) * checkInLineH + 46;

  sections.push(
    renderTextLines(
      fineLines,
      centerX,
      y,
      fineLineH,
      `text-anchor="middle" font-family="${FONT_STACK}" font-size="${fineFontSize}" font-weight="500" fill="#5D554B"`,
    ),
  );
  y += (fineLines.length - 1) * fineLineH + 54;

  sections.push(
    renderTextLines(
      footerLeadLines,
      centerX,
      y,
      footerLeadLineH,
      `text-anchor="middle" font-family="${FONT_STACK}" font-size="${footerLeadFontSize}" font-weight="600" fill="#2B2620"`,
    ),
  );
  y += (footerLeadLines.length - 1) * footerLeadLineH + 58;

  if (footerUrgentLines.length > 0) {
    sections.push(
      renderTextLines(
        footerUrgentLines,
        centerX,
        y,
        footerUrgentLineH,
        `text-anchor="middle" font-family="${FONT_STACK}" font-size="${footerUrgentFontSize}" font-weight="700" fill="#2B2620"`,
      ),
    );
    y += (footerUrgentLines.length - 1) * footerUrgentLineH + 64;
  } else {
    y += 16;
  }

  const cardH = y - cardY;
  const H = cardY + cardH + 60;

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
