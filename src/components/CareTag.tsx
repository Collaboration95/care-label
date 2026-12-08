import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { WashIcon } from '../art/WashIcon';
import { deriveAsk } from '../names';
import type { CareLabel, CareSymbol, LoopIn } from '../types';
import { CHECK_IN, FINE_PRINT, FOOTER, SYMBOL_NAMES } from '../types';
import './CareTag.css';

export interface CareTagProps {
  label: CareLabel;
  pending?: boolean; // inline checking beat: show ramble note + empty cotton tag (no rows revealed)
  stitching?: boolean; // play the stitch-in animation once
  onStitched?: () => void; // fires when the animation ends (immediately if reduced motion)
  size?: 'full' | 'chat' | 'mini'; // full = Stitch screen, chat = sticker in a chat bubble, mini = clothesline
  ramble?: string; // original ramble text shown above the tag and stitched into rows (size=full)
  quick?: boolean; // clip-on animation under 400ms (drop + settle), used for ready-made Just vibes tag
  showAsk?: boolean; // show "YOU COULD ASK" friend-voiced opener row (default false)
}

type RowId = 'move' | 'jio' | 'dont';

// Sequential single-thread sewing timeline after check resolves (~3.30s for 3 rows):
//   0.00–0.48s: perimeter stitch + silver needle (0.50s)
//   0.24–0.48s: header wipe; 0.34–0.56s: symbol chip stamp
//   Per active row (740 ms beat stride, zero overlap between threads):
//     +0.00–0.12s (120 ms): source phrase activates (2px solid #B33024 underline + light red bg)
//     +0.12–0.46s (340 ms): 5px red thread draws down left gutter into row
//     +0.46s:               row reveals on contact (240 ms wipe); thread holds contact for 120 ms
//     +0.58–0.70s (120 ms): thread fades out & phrase transitions to DONE (1px dotted muted underline)
//                           completely before the next beat starts (+0.74s)
//   After last row: footer fades in, gentle settle, onStitched() fires once (~3.30s) and holds
//   with all phrases in DONE state.
const QUICK_DURATION_MS = 360;

const BEAT_START_SEC = 0.56;
const PHRASE_HIGHLIGHT_SEC = 0.12;
const THREAD_DRAW_SEC = 0.34;
const THREAD_CONTACT_HOLD_SEC = 0.12;
const THREAD_FADE_SEC = 0.12;
const BEAT_GAP_SEC = 0.04;
const BEAT_STRIDE_SEC =
  PHRASE_HIGHLIGHT_SEC + THREAD_DRAW_SEC + THREAD_CONTACT_HOLD_SEC + THREAD_FADE_SEC + BEAT_GAP_SEC;

const THREAD_TICK_ON = 2.5;
const THREAD_TICK_OFF = 10;
const THREAD_TICK_PERIOD = THREAD_TICK_ON + THREAD_TICK_OFF;

const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'am',
  'im',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'by',
  'with',
  'from',
  'as',
  'it',
  'its',
  'that',
  'this',
  'these',
  'those',
  'or',
  'but',
  'and',
  'so',
  'if',
  'when',
  'then',
  'than',
  'while',
  'just',
  'very',
  'really',
  'like',
  'still',
  'also',
  'too',
  'up',
  'out',
  'about',
  'into',
  'over',
  'after',
  'all',
  'some',
  'any',
  'i',
  'me',
  'my',
  'mine',
  'you',
  'your',
  'we',
  'us',
  'our',
  'they',
  'them',
  'go',
  'get',
  'got',
  'make',
  'do',
  'does',
  'did',
  'lah',
  'leh',
  'lor',
  'meh',
  'sia',
  'ah',
  'idk',
  'uh',
  'um',
  'please',
]);

interface WordToken {
  raw: string;
  norm: string;
  start: number;
  end: number;
}

interface PhraseMatch {
  id: RowId;
  start: number;
  end: number;
  text: string;
  overlap: number;
}

type NoteSegment =
  | { kind: 'text'; text: string }
  | { kind: 'phrase'; id: RowId; text: string };

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface ThreadGeom {
  id: RowId;
  d: string;
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  delaySec: number;
  fadeDelaySec: number;
  dashOffset: number;
}

function normalizeWord(raw: string): string {
  const clean = raw.toLowerCase().replace(/'/g, '');
  if (clean.length >= 5 && clean.endsWith('s') && !clean.endsWith('ss')) {
    return clean.slice(0, -1);
  }
  return clean;
}

function tokenizeWords(text: string): WordToken[] {
  const tokens: WordToken[] = [];
  const re = /[A-Za-z0-9]+(?:'[A-Za-z0-9]+)*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    tokens.push({
      raw: match[0],
      norm: normalizeWord(match[0]),
      start: match.index,
      end: match.index + match[0].length,
    });
  }
  return tokens;
}

export function findRamblePhrases(
  ramble: string,
  rows: { id: RowId; text: string }[],
): Map<RowId, PhraseMatch> {
  const result = new Map<RowId, PhraseMatch>();
  const tokens = tokenizeWords(ramble);
  if (tokens.length === 0) return result;

  const hasBoundaryAfter: boolean[] = tokens.map((tok, idx) => {
    if (idx === tokens.length - 1) return true;
    const between = ramble.slice(tok.end, tokens[idx + 1].start);
    return /[,.;:!?\n—–]/.test(between);
  });

  const startsClean = (i: number) => i === 0 || hasBoundaryAfter[i - 1];
  const endsClean = (j: number) => j === tokens.length - 1 || hasBoundaryAfter[j];

  const claimed: Array<{ start: number; end: number }> = [];
  const overlapsClaimed = (start: number, end: number) =>
    claimed.some((c) => start < c.end && end > c.start);

  for (const row of rows) {
    const trimmed = row.text.trim();
    if (!trimmed) continue;

    // For "Please don't" rows whose body omits "don't" (e.g. "Lecture me."), include "don't"
    // so phrases like "don't lecture me" match their full semantic meaning.
    const query =
      row.id === 'dont' && !/\b(don'?t|do not|never|no)\b/i.test(trimmed)
        ? `don't ${trimmed}`
        : trimmed;

    const queryTokens = tokenizeWords(query);
    const rowAll = new Set(queryTokens.map((t) => t.norm));
    const rowContent = new Set(
      queryTokens.map((t) => t.norm).filter((w) => !STOPWORDS.has(w)),
    );
    if (rowContent.size < 2) continue;

    let best: { i: number; j: number; overlap: number; score: number } | null = null;

    for (let i = 0; i < tokens.length; i++) {
      for (let len = 3; len <= 8 && i + len <= tokens.length; len++) {
        const j = i + len - 1;
        const spanStart = tokens[i].start;
        const spanEnd = tokens[j].end;
        if (overlapsClaimed(spanStart, spanEnd)) continue;

        let punctCrossings = 0;
        for (let k = i; k < j; k++) {
          if (hasBoundaryAfter[k]) punctCrossings++;
        }

        const cleanStart = startsClean(i);
        const cleanEnd = endsClean(j);
        // Prefer 4-8 words; allow a 3-word window only when it is a clean clause (no internal punctuation)
        if (len === 3 && (punctCrossings > 0 || (!cleanStart && !cleanEnd))) continue;

        const matchedContent = new Set<string>();
        const matchedAll = new Set<string>();
        let firstM = -1;
        let lastM = -1;

        for (let k = i; k <= j; k++) {
          const w = tokens[k].norm;
          if (rowContent.has(w)) matchedContent.add(w);
          if (rowAll.has(w)) {
            matchedAll.add(w);
            if (firstM === -1) firstM = k;
            lastM = k;
          }
        }

        if (matchedContent.size < 2 || firstM === -1) continue;

        const leadExtra = firstM - i;
        const trailExtra = j - lastM;
        const fullClause = cleanStart && cleanEnd && punctCrossings === 0 ? 1 : 0;
        const inPreferredLen = len >= 4 && len <= 8 ? 1 : 0;

        const score =
          matchedContent.size * 1000 -
          punctCrossings * 320 +
          matchedAll.size * 45 +
          fullClause * 40 +
          (cleanStart ? 18 : 0) +
          (cleanEnd ? 12 : 0) +
          inPreferredLen * 10 -
          trailExtra * 35 -
          leadExtra * 14 -
          (len > 6 ? (len - 6) * 2 : 0);

        if (!best || score > best.score) {
          best = { i, j, overlap: matchedContent.size, score };
        }
      }
    }

    if (best) {
      const start = tokens[best.i].start;
      const end = tokens[best.j].end;
      claimed.push({ start, end });
      result.set(row.id, {
        id: row.id,
        start,
        end,
        text: ramble.slice(start, end),
        overlap: best.overlap,
      });
    }
  }

  return result;
}

function buildNoteSegments(ramble: string, phrases: Map<RowId, PhraseMatch>): NoteSegment[] {
  const sorted = Array.from(phrases.values()).sort((a, b) => a.start - b.start);
  if (sorted.length === 0) return [{ kind: 'text', text: ramble }];

  const segments: NoteSegment[] = [];
  let cursor = 0;
  for (const p of sorted) {
    if (p.start > cursor) {
      segments.push({ kind: 'text', text: ramble.slice(cursor, p.start) });
    }
    segments.push({ kind: 'phrase', id: p.id, text: ramble.slice(p.start, p.end) });
    cursor = p.end;
  }
  if (cursor < ramble.length) {
    segments.push({ kind: 'text', text: ramble.slice(cursor) });
  }
  return segments;
}

export function formatLoopIn(loopIn: LoopIn | null | undefined): string | null {
  if (!loopIn) return null;
  switch (loopIn.kind) {
    case 'none':
      return null;
    case 'counsellor':
      return "If you're worried, you can ask my school counsellor.";
    case 'mindline':
      return "If you're worried, you can reach out to mindline 1771.";
    case 'adult': {
      const clean = loopIn.name.trim().replace(/\.+$/, '');
      return clean
        ? `If you're worried, you can ask ${clean}.`
        : "If you're worried, you can ask a trusted adult.";
    }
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

function measureSvgPathLength(d: string): number {
  if (typeof document === 'undefined') return 0;
  const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  pathEl.setAttribute('d', d);
  return pathEl.getTotalLength();
}

function getOffsetRelativeTo(el: HTMLElement, ancestor: HTMLElement): BoxRect {
  let x = 0;
  let y = 0;
  let cur: HTMLElement | null = el;
  while (cur && cur !== ancestor) {
    x += cur.offsetLeft;
    y += cur.offsetTop;
    const parent = cur.offsetParent as HTMLElement | null;
    if (parent && parent !== ancestor) {
      x += parent.clientLeft;
      y += parent.clientTop;
    }
    cur = parent;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

function measurePhraseAnchor(
  spanEl: HTMLElement,
  stageEl: HTMLElement,
): { sx: number; sy: number } | null {
  const stageRect = stageEl.getBoundingClientRect();
  if (stageRect.width <= 0 || stageRect.height <= 0) return null;
  const scaleX = stageEl.offsetWidth > 0 ? stageRect.width / stageEl.offsetWidth : 1;
  const scaleY = stageEl.offsetHeight > 0 ? stageRect.height / stageEl.offsetHeight : 1;

  const rects = Array.from(spanEl.getClientRects()).filter((r) => r.width > 1 && r.height > 1);
  if (rects.length === 0) return null;

  // Pick the bottom-most visual line fragment of the phrase (or widest if on the same line)
  let anchor = rects[0];
  for (let i = 1; i < rects.length; i++) {
    const r = rects[i];
    if (r.bottom > anchor.bottom + 2 || (Math.abs(r.bottom - anchor.bottom) <= 2 && r.width > anchor.width)) {
      anchor = r;
    }
  }

  return {
    sx: (anchor.left + anchor.width / 2 - stageRect.left) / scaleX,
    sy: (anchor.bottom - stageRect.top) / scaleY + 1,
  };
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
  pending = false,
  stitching = false,
  onStitched,
  size = 'full',
  ramble,
  quick = false,
  showAsk = false,
}: CareTagProps) {
  const maskId = `ct-stitch-mask-${useId().replace(/:/g, '')}`;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rambleRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const moveRowRef = useRef<HTMLDivElement | null>(null);
  const jioRowRef = useRef<HTMLDivElement | null>(null);
  const dontRowRef = useRef<HTMLDivElement | null>(null);
  const phraseRefs = useRef<Record<RowId, HTMLSpanElement | null>>({
    move: null,
    jio: null,
    dont: null,
  });

  const onStitchedRef = useRef(onStitched);
  onStitchedRef.current = onStitched;

  const [reduced, setReduced] = useState<boolean>(() => prefersReducedMotion());
  const [done, setDone] = useState<boolean>(
    () => !pending && (!stitching || size !== 'full' || prefersReducedMotion()),
  );
  const hasFiredRef = useRef(false);

  const defaultDims =
    size === 'mini' ? { w: 162, h: 150 } : size === 'chat' ? { w: 320, h: 380 } : { w: 342, h: 400 };
  const [dims, setDims] = useState(defaultDims);
  const [stageDims, setStageDims] = useState({ w: 342, h: 520 });
  const [threads, setThreads] = useState<ThreadGeom[]>([]);

  const isQuickMode = Boolean(quick) && !pending;
  const rambleTrimmed = ramble?.trim() || '';
  const showRambleNote = size === 'full' && !isQuickMode && rambleTrimmed.length > 0;

  const rawAsk = (label.ask?.trim() || deriveAsk(label)).trim();
  const askText = rawAsk.replace(/^["\u201C]+|["\u201D]+$/g, '').trim();
  const hasAsk = showAsk && askText.length > 0;
  const jioText = label.jio.trim();
  const dontText = label.dont.trim();
  const hasJio = jioText.length > 0;
  const hasDont = dontText.length > 0;

  const timingPlan = useMemo(() => {
    const activeRows: RowId[] = ['move'];
    if (hasJio) activeRows.push('jio');
    if (hasDont) activeRows.push('dont');

    const rows: Record<
      RowId,
      { phraseDelay: number; threadDelay: number; rowDelay: number; fadeDelay: number }
    > = {
      move: { phraseDelay: 0.56, threadDelay: 0.68, rowDelay: 1.02, fadeDelay: 1.14 },
      jio: { phraseDelay: 1.3, threadDelay: 1.42, rowDelay: 1.76, fadeDelay: 1.88 },
      dont: { phraseDelay: 2.04, threadDelay: 2.16, rowDelay: 2.5, fadeDelay: 2.62 },
    };

    activeRows.forEach((id, idx) => {
      const phraseDelay = Number((BEAT_START_SEC + idx * BEAT_STRIDE_SEC).toFixed(2));
      const threadDelay = Number((phraseDelay + PHRASE_HIGHLIGHT_SEC).toFixed(2));
      const rowDelay = Number((threadDelay + THREAD_DRAW_SEC).toFixed(2));
      const fadeDelay = Number((rowDelay + THREAD_CONTACT_HOLD_SEC).toFixed(2));
      rows[id] = { phraseDelay, threadDelay, rowDelay, fadeDelay };
    });

    const lastId = activeRows[activeRows.length - 1];
    const lastFadeEnd = Number((rows[lastId].fadeDelay + THREAD_FADE_SEC).toFixed(2));
    const loopInDelay = Number((lastFadeEnd + 0.04).toFixed(2));
    const footerDelay = Number((lastFadeEnd + 0.04).toFixed(2));
    const rambleSoftenDelay = Number((lastFadeEnd + 0.06).toFixed(2));
    const settleDelay = Number((lastFadeEnd + 0.26).toFixed(2));
    const totalMs = Math.round((settleDelay + 0.3) * 1000);

    return { rows, loopInDelay, footerDelay, rambleSoftenDelay, settleDelay, totalMs };
  }, [hasJio, hasDont]);

  const matchedPhrases = useMemo(() => {
    if (!showRambleNote || pending) return new Map<RowId, PhraseMatch>();
    const rows: { id: RowId; text: string }[] = [{ id: 'move', text: label.move }];
    if (hasJio) rows.push({ id: 'jio', text: jioText });
    if (hasDont) rows.push({ id: 'dont', text: dontText });
    return findRamblePhrases(rambleTrimmed, rows);
  }, [showRambleNote, pending, rambleTrimmed, label.move, hasJio, jioText, hasDont, dontText]);

  const noteSegments = useMemo(
    () => buildNoteSegments(rambleTrimmed, matchedPhrases),
    [rambleTrimmed, matchedPhrases],
  );

  // Measure card perimeter & phrase-to-row thread paths (via left gutter, never through text)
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

      if (showRambleNote && !pending && stageEl && noteEl && moveEl) {
        const sw = stageEl.offsetWidth;
        const sh = stageEl.offsetHeight;
        if (sw > 0 && sh > 0) {
          setStageDims((prev) => (prev.w === sw && prev.h === sh ? prev : { w: sw, h: sh }));

          const stageRect = stageEl.getBoundingClientRect();
          const scaleY = sh > 0 && stageRect.height > 0 ? stageRect.height / sh : 1;
          const noteRect = noteEl.getBoundingClientRect();
          const noteBottom = (noteRect.bottom - stageRect.top) / scaleY;

          const card = getOffsetRelativeTo(cardEl, stageEl);
          const move = getOffsetRelativeTo(moveEl, stageEl);

          // Left gutter sits cleanly OUTSIDE the left edge of both the ramble note and the cotton tag,
          // keeping the 5px thread visually distinct from the inner red running-stitch border.
          const textLeft = move.x;
          const gutterX = Math.max(4, card.x - 10);
          const hookEndX = Math.max(card.x + 9, textLeft - 6);
          const hookRadius = Math.max(5, Math.min(8, hookEndX - gutterX - 2));
          const gapY = noteBottom + Math.max(6, Math.min(11, (card.y - noteBottom) * 0.48));
          const cardEntryY = card.y + 8;
          const noteTiltSlope = Math.tan(Math.PI / 180);

          const buildPhraseThread = (id: RowId, rowEl: HTMLElement): ThreadGeom | null => {
            const spanEl = phraseRefs.current[id];
            if (!spanEl) return null;
            const anchor = measurePhraseAnchor(spanEl, stageEl);
            if (!anchor) return null;

            const row = getOffsetRelativeTo(rowEl, stageEl);
            const ey = row.y + 7 + Math.min(20, (row.h - 7) / 2);
            const { sx, sy } = anchor;

            const isBottomLine = sy >= noteBottom - 18;
            const cornerY = Math.max(cardEntryY + 4, ey - hookRadius);
            const hookStartX = Math.min(hookEndX, gutterX + hookRadius);

            let entryD: string;
            const dx = sx - gutterX;

            if (dx <= 16) {
              // Phrase already near the left gutter: smooth S-curve down into gutterX
              const targetY = isBottomLine ? cardEntryY : Math.min(cardEntryY, sy + 18);
              const midY = sy + (targetY - sy) * 0.5;
              entryD = `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${midY.toFixed(1)}, ${gutterX.toFixed(1)} ${midY.toFixed(1)}, ${gutterX.toFixed(1)} ${targetY.toFixed(1)}`;
            } else if (isBottomLine) {
              // Bottom line of note: drop into the open gap below note, glide left, curve down left gutter
              const dropY = Math.max(sy + 4.5, gapY);
              const r1 = Math.min(10, Math.max(4, dropY - sy), dx * 0.35);
              const r2 = Math.min(10, Math.max(5, cardEntryY - dropY + 4), dx * 0.35);
              const turnDownY = Math.min(cornerY - 4, dropY + r2);
              entryD = [
                `M ${sx.toFixed(1)} ${sy.toFixed(1)}`,
                `Q ${sx.toFixed(1)} ${dropY.toFixed(1)} ${(sx - r1).toFixed(1)} ${dropY.toFixed(1)}`,
                `H ${(gutterX + r2).toFixed(1)}`,
                `Q ${gutterX.toFixed(1)} ${dropY.toFixed(1)} ${gutterX.toFixed(1)} ${turnDownY.toFixed(1)}`,
              ].join(' ');
            } else {
              // Upper line of note: glide parallel to the -1deg tilted inter-line lane out to the left gutter,
              // then curve cleanly down outside the note & card into the target row
              const startTrackY = sy + 2.8;
              const r1 = Math.min(7, dx * 0.2);
              const r2 = Math.min(9, dx * 0.25);
              const laneEndX = gutterX + r2;
              const laneEndY = startTrackY + Math.max(0, sx - r1 - laneEndX) * noteTiltSlope;
              const turnDownY = Math.min(cornerY - 4, laneEndY + r2);
              entryD = [
                `M ${sx.toFixed(1)} ${sy.toFixed(1)}`,
                `Q ${sx.toFixed(1)} ${startTrackY.toFixed(1)} ${(sx - r1).toFixed(1)} ${startTrackY.toFixed(1)}`,
                `L ${laneEndX.toFixed(1)} ${laneEndY.toFixed(1)}`,
                `Q ${gutterX.toFixed(1)} ${laneEndY.toFixed(1)} ${gutterX.toFixed(1)} ${turnDownY.toFixed(1)}`,
              ].join(' ');
            }

            const entryLen = measureSvgPathLength(entryD);
            const dashOffset =
              (THREAD_TICK_PERIOD - (entryLen % THREAD_TICK_PERIOD)) % THREAD_TICK_PERIOD;

            const d = [
              entryD,
              `V ${cornerY.toFixed(1)}`,
              `Q ${gutterX.toFixed(1)} ${ey.toFixed(1)} ${hookStartX.toFixed(1)} ${ey.toFixed(1)}`,
              `H ${hookEndX.toFixed(1)}`,
            ].join(' ');

            const timing = timingPlan.rows[id];
            return {
              id,
              d,
              sx,
              sy,
              ex: hookEndX,
              ey,
              delaySec: timing.threadDelay,
              fadeDelaySec: timing.fadeDelay,
              dashOffset,
            };
          };

          const nextThreads: ThreadGeom[] = [];
          const moveThread = buildPhraseThread('move', moveEl);
          if (moveThread) nextThreads.push(moveThread);
          if (jioEl) {
            const jioThread = buildPhraseThread('jio', jioEl);
            if (jioThread) nextThreads.push(jioThread);
          }
          if (dontEl) {
            const dontThread = buildPhraseThread('dont', dontEl);
            if (dontThread) nextThreads.push(dontThread);
          }
          setThreads(nextThreads);
        }
      } else {
        setThreads([]);
      }
    };

    measure();
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) measure();
    });

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        cancelled = true;
      };
    }
    const ro = new ResizeObserver(measure);
    ro.observe(cardEl);
    if (stageRef.current) ro.observe(stageRef.current);
    if (rambleRef.current) ro.observe(rambleRef.current);
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [size, label, pending, stitching, showRambleNote, rambleTrimmed, matchedPhrases, timingPlan, showAsk]);

  // Listen for live reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Orchestrate the ~3.3s stitch timeline (or <400ms quick clip-on) and fire onStitched once
  useEffect(() => {
    if (pending) {
      hasFiredRef.current = false;
      setDone(false);
      return;
    }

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
    const duration = quick ? QUICK_DURATION_MS : timingPlan.totalMs;
    const timer = window.setTimeout(fireOnce, duration);
    return () => window.clearTimeout(timer);
  }, [pending, stitching, reduced, size, quick, timingPlan.totalMs]);

  const isFullStitch = !pending && stitching && size === 'full' && !isQuickMode && !reduced && !done;
  const isQuickAnim = !pending && stitching && size === 'full' && isQuickMode && !reduced && !done;
  const showStaticDone = !pending && !isFullStitch;

  const inset = size === 'mini' ? 5 : 6;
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
    pending ? 'is-pending' : '',
    isFullStitch ? 'is-stitching' : '',
    isQuickAnim ? 'is-quick' : '',
    showRambleNote ? 'has-ramble' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const stageStyle = {
    '--phrase-highlight-dur': `${PHRASE_HIGHLIGHT_SEC}s`,
    '--thread-draw-dur': `${THREAD_DRAW_SEC}s`,
    '--thread-fade-dur': `${THREAD_FADE_SEC}s`,
    '--footer-delay': `${timingPlan.footerDelay}s`,
    '--ramble-soften-delay': `${timingPlan.rambleSoftenDelay}s`,
    '--settle-delay': `${timingPlan.settleDelay}s`,
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={stageClass}
      style={stageStyle}
      data-size={size}
      data-pending={pending ? 'true' : 'false'}
      data-stitching={isFullStitch || isQuickAnim ? 'true' : 'false'}
    >
      {/* Handwritten-feeling ramble note card above the tag during checking, stitching, and settled */}
      {showRambleNote && (
        <div
          ref={rambleRef}
          className={`care-tag__ramble${showStaticDone ? ' is-settled' : ''}`}
          aria-label="Your original note"
          data-testid="care-tag-ramble"
        >
          <p className="care-tag__ramble-text">
            &ldquo;
            {pending
              ? rambleTrimmed
              : noteSegments.map((seg, idx) =>
                  seg.kind === 'text' ? (
                    <span key={`t-${idx}`}>{seg.text}</span>
                  ) : (
                    <span
                      key={seg.id}
                      ref={(el) => {
                        phraseRefs.current[seg.id] = el;
                      }}
                      className={`care-tag__phrase${showStaticDone ? ' is-done' : ''}`}
                      data-phrase-row={seg.id}
                      style={
                        {
                          '--phrase-delay': `${timingPlan.rows[seg.id].phraseDelay}s`,
                          '--phrase-done-delay': `${timingPlan.rows[seg.id].fadeDelay}s`,
                        } as CSSProperties
                      }
                    >
                      {seg.text}
                    </span>
                  ),
                )}
            &rdquo;
          </p>
        </div>
      )}

      <div className="care-tag__card-wrap">
        <article
          ref={cardRef}
          className={`care-tag${pending ? ' is-pending' : ''}`}
          aria-label={pending ? 'Checking safety before stitching' : `Care label for ${ownerDisplay}`}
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

          {pending && (
            <div className="care-tag__checking" data-testid="stitch-checking">
              <span className="stitch-checking-dot" aria-hidden="true" />
              <span>Checking safety…</span>
            </div>
          )}

          {!pending && (
            <>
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
                        strokeLinecap="butt"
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
                  {size === 'mini' ? (
                    <span className="care-tag__owner">{ownerDisplay}</span>
                  ) : (
                    <h2
                      className="care-tag__owner"
                      tabIndex={size === 'full' ? -1 : undefined}
                      data-testid={size === 'full' ? 'care-tag-heading' : undefined}
                    >
                      {headerTitle}
                    </h2>
                  )}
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
              <div
                ref={moveRowRef}
                className="care-tag__row care-tag__row--move"
                style={rowStyle(timingPlan.rows.move.rowDelay)}
              >
                <div className="care-tag__row-inner">
                  <p className="care-tag__move">&ldquo;{label.move}&rdquo;</p>
                </div>
                {isFullStitch && <SewUnderline />}
              </div>

              {/* Full & Chat rows: optional YOU COULD ASK, KEEP JIO-ING ME, PLEASE DON'T, optional WHO I'D WANT LOOPED IN */}
              {size !== 'mini' && (
                <>
                  {hasAsk && (
                    <div
                      className="care-tag__row care-tag__row--ask"
                      data-testid="care-tag-ask"
                    >
                      <div className="care-tag__row-inner">
                        <span className="care-tag__k">You could ask</span>
                        <p className="care-tag__v care-tag__ask">&ldquo;{askText}&rdquo;</p>
                      </div>
                    </div>
                  )}

                  {hasJio && (
                    <div
                      ref={jioRowRef}
                      className="care-tag__row care-tag__row--jio"
                      style={rowStyle(timingPlan.rows.jio.rowDelay)}
                    >
                      <div className="care-tag__row-inner">
                        <span className="care-tag__k">Keep jio-ing me</span>
                        <p className="care-tag__v">{jioText}</p>
                      </div>
                      {isFullStitch && <SewUnderline />}
                    </div>
                  )}

                  {hasDont && (
                    <div
                      ref={dontRowRef}
                      className="care-tag__row care-tag__row--dont"
                      style={rowStyle(timingPlan.rows.dont.rowDelay)}
                    >
                      <div className="care-tag__row-inner">
                        <span className="care-tag__k">Please don&apos;t</span>
                        <p className="care-tag__v">{dontText}</p>
                      </div>
                      {isFullStitch && <SewUnderline />}
                    </div>
                  )}

                  {loopInText && (
                    <div
                      className="care-tag__row care-tag__row--loopin"
                      style={rowStyle(timingPlan.loopInDelay)}
                      data-testid="care-tag-loopin"
                    >
                      <div className="care-tag__row-inner">
                        <p className="care-tag__loopin">{loopInText}</p>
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
            </>
          )}
        </article>
      </div>

      {/* 5px solid red threads with subtle stitch ticks drawn one at a time from phrase -> row */}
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
                  strokeWidth={16}
                  strokeLinecap="butt"
                />
              </mask>
            ))}
          </defs>
          {threads.map((t) => (
            <g
              key={t.id}
              className="care-tag__thread-group"
              data-thread-row={t.id}
              style={
                {
                  '--thread-delay': `${t.delaySec}s`,
                  '--thread-fade-delay': `${t.fadeDelaySec}s`,
                } as CSSProperties
              }
            >
              <path
                d={t.d}
                fill="none"
                stroke="#B33024"
                strokeWidth={5}
                strokeLinecap="round"
                strokeLinejoin="round"
                mask={`url(#${maskId}-thread-${t.id})`}
              />
              <path
                d={t.d}
                fill="none"
                stroke="#FCECE9"
                strokeWidth={1.6}
                strokeDasharray={`${THREAD_TICK_ON} ${THREAD_TICK_OFF}`}
                strokeDashoffset={t.dashOffset}
                strokeLinecap="round"
                opacity={0.78}
                mask={`url(#${maskId}-thread-${t.id})`}
              />
              <circle
                className="care-tag__thread-dot"
                style={{ '--dot-delay': `${t.delaySec}s` } as CSSProperties}
                cx={t.sx}
                cy={t.sy}
                r={4.2}
                fill="#B33024"
                stroke="#FFFDF7"
                strokeWidth={1.5}
              />
              <circle
                className="care-tag__thread-dot"
                style={
                  {
                    '--dot-delay': `${(t.delaySec + THREAD_DRAW_SEC - 0.02).toFixed(2)}s`,
                  } as CSSProperties
                }
                cx={t.ex}
                cy={t.ey}
                r={3.8}
                fill="#B33024"
                stroke="#FFFDF7"
                strokeWidth={1.2}
              />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}
