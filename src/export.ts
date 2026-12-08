import { washIconSvgInner } from './art/WashIcon';
import { formatHeaderTitle, formatLoopIn, splitFooter } from './components/CareTag';
import { deriveAsk } from './names';
import type { CareLabel, CareSymbol } from './types';
import { CHECK_IN, FINE_PRINT, FOOTER, SYMBOL_NAMES } from './types';

const FALLBACK_FONT_STACK = "'SF Pro Rounded', ui-rounded, system-ui, -apple-system, sans-serif";
const FONT_STACK = `'Fredoka', ${FALLBACK_FONT_STACK}`;
const BASE_URL =
  ((import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL || '/').replace(
    /\/?$/,
    '/',
  );
const FREDOKA_FONT_URL = `${BASE_URL}fonts/fredoka-latin.woff2`;
const FONT_FETCH_TIMEOUT_MS = 5000;

let cachedFredokaDataUri: string | null = null;
let fredokaLoadPromise: Promise<string | null> | null = null;
let measureCtx: CanvasRenderingContext2D | null | undefined;

function isValidWoff2(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const header = new Uint8Array(buffer, 0, 4);
  // WOFF2 signature: ASCII "wOF2"
  return header[0] === 0x77 && header[1] === 0x4f && header[2] === 0x46 && header[3] === 0x32;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x2000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function isFredokaLoadedInDocument(): boolean {
  if (typeof document === 'undefined' || !document.fonts) return false;
  for (const face of document.fonts) {
    if (face.family.replace(/['"]/g, '') === 'Fredoka' && face.status === 'loaded') {
      return true;
    }
  }
  return false;
}

async function ensureFredokaInDocument(buffer: ArrayBuffer): Promise<void> {
  if (typeof document === 'undefined' || typeof FontFace === 'undefined' || !document.fonts) return;
  if (isFredokaLoadedInDocument()) return;
  try {
    const face = new FontFace('Fredoka', buffer.slice(0), {
      style: 'normal',
      weight: '300 700',
      stretch: '100%',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
  } catch {
    // Non-fatal: SVG still embeds the @font-face data URI directly
  }
}

/**
 * Fetches the self-hosted Fredoka variable WOFF2 once, caches its base64 data URI
 * in memory, and returns null on any network/offline failure so export falls back cleanly.
 */
async function loadFredokaDataUri(): Promise<string | null> {
  if (cachedFredokaDataUri) return cachedFredokaDataUri;
  if (typeof fetch !== 'function') return null;

  if (!fredokaLoadPromise) {
    fredokaLoadPromise = (async () => {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer =
        controller && typeof globalThis.setTimeout === 'function'
          ? globalThis.setTimeout(() => controller.abort(), FONT_FETCH_TIMEOUT_MS)
          : null;
      try {
        const res = await fetch(FREDOKA_FONT_URL, {
          credentials: 'same-origin',
          signal: controller?.signal,
        });
        if (!res.ok) return null;
        const buffer = await res.arrayBuffer();
        if (!isValidWoff2(buffer)) return null;
        const dataUri = `data:font/woff2;base64,${arrayBufferToBase64(buffer)}`;
        cachedFredokaDataUri = dataUri;
        await ensureFredokaInDocument(buffer);
        return dataUri;
      } catch {
        return null;
      } finally {
        if (timer !== null) globalThis.clearTimeout(timer);
        if (!cachedFredokaDataUri) {
          fredokaLoadPromise = null;
        }
      }
    })();
  }

  return fredokaLoadPromise;
}

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureCtx !== undefined) return measureCtx;
  if (typeof document === 'undefined') {
    measureCtx = null;
    return null;
  }
  try {
    measureCtx = document.createElement('canvas').getContext('2d');
  } catch {
    measureCtx = null;
  }
  return measureCtx;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Estimates character width conservatively for Fredoka / rounded sans fallback
 * when canvas text measurement isn't available, so wrapped lines never clip past
 * the cotton tag's inner red stitch border.
 */
function charWidthUnits(ch: string): number {
  if (ch === ' ') return 0.31;
  if (/[ilI1.,;:'"|!()[\]]/.test(ch)) return 0.3;
  if (/[\u201C\u201D\u2018\u2019]/.test(ch)) return 0.48;
  if (/[WM]/.test(ch)) return 0.96;
  if (/[mw@#%&]/.test(ch)) return 0.84;
  if (/[A-Z]/.test(ch)) return 0.7;
  return 0.58;
}

function measureApproxPx(text: string, fontSize: number, fontWeight = 600): number {
  let units = 0;
  for (const ch of text) units += charWidthUnits(ch);
  const weightScale = fontWeight >= 700 ? 1.03 : fontWeight >= 600 ? 1.0 : 0.97;
  return units * fontSize * weightScale;
}

function measureTextPx(
  text: string,
  fontSize: number,
  fontWeight: number,
  fontStack: string,
  useFredoka: boolean,
): number {
  const ctx = getMeasureContext();
  if (ctx && (!useFredoka || isFredokaLoadedInDocument())) {
    ctx.font = `${fontWeight} ${fontSize}px ${fontStack}`;
    // Small safety margin covers minor kerning/hinting variance between Canvas and SVG
    return ctx.measureText(text).width * (useFredoka ? 1.02 : 1.03);
  }
  return measureApproxPx(text, fontSize, fontWeight);
}

function wrapText(
  text: string,
  maxWidthPx: number,
  fontSize: number,
  fontWeight: number,
  fontStack: string,
  useFredoka: boolean,
): string[] {
  const normalized = text.trim().replace(/\s+/g, ' ');
  if (!normalized) return [''];

  const measure = (s: string) => measureTextPx(s, fontSize, fontWeight, fontStack, useFredoka);
  const words = normalized.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushLongWord = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      if (chunk && measure(chunk + ch) > maxWidthPx) {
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
      if (measure(word) > maxWidthPx) {
        pushLongWord(word);
      } else {
        current = word;
      }
      continue;
    }

    const candidate = `${current} ${word}`;
    if (measure(candidate) <= maxWidthPx) {
      current = candidate;
    } else {
      lines.push(current);
      if (measure(word) > maxWidthPx) {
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
 * Embeds Fredoka via @font-face when a font data URI is available (or cached),
 * and falls back cleanly to the system rounded/sans stack offline.
 * Always includes CHECK_IN, FINE_PRINT, and a 2-line FOOTER sized so the 995 line
 * stays crisp and readable even when previewed ~260px wide in chat.
 */
export function tagSvgString(label: CareLabel, fontDataUri?: string | null): string {
  const resolvedFontUri = fontDataUri === undefined ? cachedFredokaDataUri : fontDataUri;
  const useFredoka = Boolean(resolvedFontUri);
  const activeFontStack = useFredoka ? FONT_STACK : FALLBACK_FONT_STACK;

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
  const moveLines = wrapText(
    `\u201C${label.move.trim()}\u201D`,
    contentW,
    moveFontSize,
    700,
    activeFontStack,
    useFredoka,
  );

  const bodyFontSize = 42;
  const bodyLineH = 54;
  const rawAsk = (label.ask?.trim() || deriveAsk(label)).trim();
  const askText = rawAsk.replace(/^["\u201C]+|["\u201D]+$/g, '').trim();
  let askFontSize = bodyFontSize;
  let askLineH = bodyLineH;
  let askLines: string[] = [];
  if (askText) {
    const quotedAsk = `\u201C${askText}\u201D`;
    askLines = wrapText(quotedAsk, contentW, askFontSize, 600, activeFontStack, useFredoka);
    if (askLines.length > 2) {
      askFontSize = 38;
      askLineH = 49;
      askLines = wrapText(quotedAsk, contentW, askFontSize, 600, activeFontStack, useFredoka);
    }
    if (askLines.length > 2) {
      askFontSize = 35;
      askLineH = 45;
      askLines = wrapText(quotedAsk, contentW, askFontSize, 600, activeFontStack, useFredoka);
    }
  }
  const jioText = label.jio.trim();
  const dontText = label.dont.trim();
  const jioLines = jioText
    ? wrapText(jioText, contentW, bodyFontSize, 600, activeFontStack, useFredoka)
    : [];
  const dontLines = dontText
    ? wrapText(dontText, contentW, bodyFontSize, 600, activeFontStack, useFredoka)
    : [];

  const checkInFontSize = 34;
  const checkInLineH = 44;
  const checkInLines = wrapText(
    CHECK_IN,
    contentW - 12,
    checkInFontSize,
    500,
    activeFontStack,
    useFredoka,
  );

  const fineFontSize = 31;
  const fineLineH = 40;
  const fineLines = wrapText(
    FINE_PRINT,
    contentW - 12,
    fineFontSize,
    500,
    activeFontStack,
    useFredoka,
  );

  const footerLeadFontSize = 40;
  const footerLeadLineH = 52;
  const footerLeadLines =
    measureTextPx(footerLead, footerLeadFontSize, 600, activeFontStack, useFredoka) <= contentW
      ? [footerLead]
      : wrapText(footerLead, contentW, footerLeadFontSize, 600, activeFontStack, useFredoka);

  const footerUrgentFontSize = 48;
  const footerUrgentLineH = 58;
  const footerUrgentLines = footerUrgent
    ? wrapText(footerUrgent, contentW, footerUrgentFontSize, 700, activeFontStack, useFredoka)
    : [];

  // Lay out sections top-to-bottom
  const sections: string[] = [];
  let y = cardY + 78;

  // 1. Header: "{OWNER}'S CARE LABEL" (or "MY CARE LABEL")
  const headerLetterSpacing = 3.2;
  let headerFontSize = 34;
  const headerRawW =
    measureTextPx(headerText, headerFontSize, 700, activeFontStack, useFredoka) +
    Math.max(0, headerText.length - 1) * headerLetterSpacing;
  if (headerRawW > contentW) {
    headerFontSize = Math.max(24, Math.floor((headerFontSize * contentW) / headerRawW));
  }
  sections.push(
    `<text x="${contentX}" y="${y + 22}" font-family="${activeFontStack}" font-size="${headerFontSize}" font-weight="700" letter-spacing="${headerLetterSpacing}" fill="#5D554B">${escapeXml(headerText)}</text>`,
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
    const textW = Math.ceil(
      measureTextPx(labelText, chipFontSize, 700, activeFontStack, useFredoka),
    );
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
      `<text x="${(ix + iconBox + 16).toFixed(1)}" y="${y + 59}" font-family="${activeFontStack}" font-size="${chipFontSize}" font-weight="700" fill="#B33024">${escapeXml(labelText)}</text>`,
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
      `font-family="${activeFontStack}" font-size="${moveFontSize}" font-weight="700" fill="#2B2620"`,
    ),
  );
  y += (moveLines.length - 1) * moveLineH + 52;

  // 4. YOU COULD ASK (friend-voiced opener, directly under the main move)
  if (askLines.length > 0) {
    pushDivider(y);
    y += 50;
    sections.push(
      `<text x="${contentX}" y="${y}" font-family="${activeFontStack}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">YOU COULD ASK</text>`,
    );
    y += 52;
    sections.push(
      renderTextLines(
        askLines,
        contentX,
        y,
        askLineH,
        `font-family="${activeFontStack}" font-size="${askFontSize}" font-weight="600" fill="#2B2620"`,
      ),
    );
    y += (askLines.length - 1) * askLineH + 44;
  }

  // 5. KEEP JIO-ING ME (hidden when empty)
  if (jioText) {
    pushDivider(y);
    y += 50;
    sections.push(
      `<text x="${contentX}" y="${y}" font-family="${activeFontStack}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">KEEP JIO-ING ME</text>`,
    );
    y += 52;
    sections.push(
      renderTextLines(
        jioLines,
        contentX,
        y,
        bodyLineH,
        `font-family="${activeFontStack}" font-size="${bodyFontSize}" font-weight="600" fill="#2B2620"`,
      ),
    );
    y += (jioLines.length - 1) * bodyLineH + 44;
  }

  // 5. PLEASE DON'T (hidden when empty)
  if (dontText) {
    pushDivider(y);
    y += 50;
    sections.push(
      `<text x="${contentX}" y="${y}" font-family="${activeFontStack}" font-size="30" font-weight="700" letter-spacing="2.5" fill="#5D554B">PLEASE DON&apos;T</text>`,
    );
    y += 52;
    sections.push(
      renderTextLines(
        dontLines,
        contentX,
        y,
        bodyLineH,
        `font-family="${activeFontStack}" font-size="${bodyFontSize}" font-weight="600" fill="#2B2620"`,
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
    const loopInLines = wrapText(
      loopInText,
      contentW,
      loopInFontSize,
      500,
      activeFontStack,
      useFredoka,
    );
    sections.push(
      renderTextLines(
        loopInLines,
        contentX,
        y,
        loopInLineH,
        `font-family="${activeFontStack}" font-size="${loopInFontSize}" font-weight="500" fill="#2B2620"`,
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
      `text-anchor="middle" font-family="${activeFontStack}" font-size="${checkInFontSize}" font-weight="500" fill="#5D554B"`,
    ),
  );
  y += (checkInLines.length - 1) * checkInLineH + 46;

  sections.push(
    renderTextLines(
      fineLines,
      centerX,
      y,
      fineLineH,
      `text-anchor="middle" font-family="${activeFontStack}" font-size="${fineFontSize}" font-weight="500" fill="#5D554B"`,
    ),
  );
  y += (fineLines.length - 1) * fineLineH + 54;

  sections.push(
    renderTextLines(
      footerLeadLines,
      centerX,
      y,
      footerLeadLineH,
      `text-anchor="middle" font-family="${activeFontStack}" font-size="${footerLeadFontSize}" font-weight="600" fill="#2B2620"`,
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
        `text-anchor="middle" font-family="${activeFontStack}" font-size="${footerUrgentFontSize}" font-weight="700" fill="#2B2620"`,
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

  const fontDefs = resolvedFontUri
    ? `<defs><style>@font-face{font-family:'Fredoka';font-style:normal;font-weight:300 700;font-stretch:100%;src:url('${resolvedFontUri}') format('woff2');}</style></defs>`
    : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`,
    fontDefs,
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
  const [fontDataUri] = await Promise.all([
    loadFredokaDataUri(),
    typeof document !== 'undefined' && document.fonts?.ready
      ? document.fonts.ready.catch(() => undefined)
      : Promise.resolve(undefined),
  ]);

  const svg = tagSvgString(label, fontDataUri);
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
    if (typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch {
        // Proceed with loaded image if decode rejects
      }
    }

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
