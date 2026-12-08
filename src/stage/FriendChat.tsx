import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { CareTag } from '../components/CareTag';
import type { CareLabel } from '../types';

export const DEFAULT_ASK = 'Want me to save you a seat again?';

export function resolveAsk(label: CareLabel | null): string {
  const trimmed = label?.ask?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : DEFAULT_ASK;
}

export interface FriendChatProps {
  receivedLabel: CareLabel | null;
  sendCount: number;
  pulseDelayMs?: number;
  onPhaseChange?: (phase: ChatPhase) => void;
  onReplyLanded?: (landed: boolean) => void;
}

// 0: history only (also held while handoff pulse travels along the bridge)
// 1: sticker dropped in (reveals right when pulse arrives)
// 2: "Next day · 12:05" divider + Jie Wen typing dots
// 3: Jie Wen sends receivedLabel.ask (or DEFAULT_ASK)
// 4: Kai replies ("Can, thanks. See you at lunch.")
// 5: Peggy (nod, 72px) pops in under the chat ("See you at lunch.")
export type ChatPhase = 0 | 1 | 2 | 3 | 4 | 5;

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function FriendChat({
  receivedLabel,
  sendCount,
  pulseDelayMs = 300,
  onPhaseChange,
  onReplyLanded,
}: FriendChatProps) {
  const [phase, setPhase] = useState<ChatPhase>(0);
  const messagesRef = useRef<HTMLDivElement>(null);
  const stickerRef = useRef<HTMLDivElement>(null);
  const lastReplyRef = useRef<HTMLDivElement>(null);
  const tailRef = useRef<HTMLDivElement>(null);
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;
  const onReplyLandedRef = useRef(onReplyLanded);
  onReplyLandedRef.current = onReplyLanded;

  const askText = resolveAsk(receivedLabel);
  const kaiReply = 'Can, thanks. See you at lunch.';
  const payoffTrayText = 'See you at lunch.';

  const effectivePhase: ChatPhase = !receivedLabel || sendCount === 0 ? 0 : phase;

  useEffect(() => {
    onPhaseChangeRef.current?.(effectivePhase);
    onReplyLandedRef.current?.(effectivePhase >= 4);
  }, [effectivePhase]);

  useLayoutEffect(() => {
    if (!receivedLabel || sendCount === 0) {
      if (tailRef.current) {
        tailRef.current.style.height = '0px';
      }
      if (messagesRef.current) {
        messagesRef.current.scrollTop = 0;
      }
    }
  }, [receivedLabel, sendCount]);

  useEffect(() => {
    if (!receivedLabel || sendCount === 0) {
      setPhase(0);
      return;
    }

    const reduced = prefersReducedMotion();
    const delay = reduced ? 0 : Math.max(0, pulseDelayMs);
    const timers: number[] = [];

    if (delay === 0) {
      setPhase(1);
    } else {
      setPhase(0);
      timers.push(window.setTimeout(() => setPhase(1), delay));
    }

    timers.push(window.setTimeout(() => setPhase(2), delay + 1500));
    timers.push(window.setTimeout(() => setPhase(3), delay + 2300));
    timers.push(window.setTimeout(() => setPhase(4), delay + 3500));
    timers.push(window.setTimeout(() => setPhase(5), delay + 4050));

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [receivedLabel, sendCount, pulseDelayMs]);

  useEffect(() => {
    const el = messagesRef.current;
    if (!el || phase === 0) return;

    const reduced = prefersReducedMotion();
    const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';

    const alignScroll = () => {
      const tailEl = tailRef.current;
      const stickerEl = stickerRef.current;

      if (phase >= 4 && stickerEl) {
        const stickerTop = stickerEl.offsetTop;
        const prevEl = stickerEl.previousElementSibling as HTMLElement | null;
        const prevBottom = prevEl ? prevEl.offsetTop + prevEl.offsetHeight : 0;
        // Align the tag's top edge cleanly with the top of the chat viewport,
        // guaranteeing zero sliver of any older bubble under the header.
        const desiredTop = Math.max(prevBottom + 2, stickerTop - 8);

        const lastEl = lastReplyRef.current ?? stickerEl;
        const contentBottom = lastEl.offsetTop + lastEl.offsetHeight + 16;
        const fitsFromTagTop = contentBottom - desiredTop <= el.clientHeight;

        if (tailEl) {
          const neededTail = fitsFromTagTop
            ? Math.max(0, desiredTop + el.clientHeight - contentBottom)
            : 0;
          const nextHeight = `${Math.ceil(neededTail)}px`;
          if (tailEl.style.height !== nextHeight) {
            tailEl.style.height = nextHeight;
          }
        }

        const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
        const target = fitsFromTagTop
          ? Math.min(maxScroll, desiredTop)
          : Math.min(maxScroll, Math.max(desiredTop, maxScroll));

        if (Math.abs(el.scrollTop - target) >= 1) {
          el.scrollTo({ top: target, behavior });
        }
        return;
      }

      if (tailEl && tailEl.style.height !== '0px') {
        tailEl.style.height = '0px';
      }

      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      let target = maxScroll;

      if (phase === 1 && stickerEl) {
        const pad = 12;
        const bubbleTop = stickerEl.offsetTop;
        const bubbleBottom = bubbleTop + stickerEl.offsetHeight;
        const minForBottom = Math.max(0, bubbleBottom + pad - el.clientHeight);
        const maxForTop = Math.max(0, bubbleTop - pad);
        target = Math.min(maxScroll, minForBottom <= maxForTop ? minForBottom : maxForTop);
      }

      if (Math.abs(el.scrollTop - target) >= 2) {
        el.scrollTo({ top: target, behavior });
      }
    };

    const raf = window.requestAnimationFrame(alignScroll);
    let ro: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => alignScroll());
      ro.observe(el);
      if (stickerRef.current) {
        ro.observe(stickerRef.current);
      }
    }

    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [phase, sendCount]);

  return (
    <div className="fc-shell" data-testid="friend-chat" data-phase={effectivePhase}>
      <header className="fc-header">
        <span className="fc-back" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path
              d="M11.5 3.5L6 9L11.5 14.5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="fc-avatar" aria-hidden="true">
          K
        </span>
        <div className="fc-peer">
          <span className="fc-name">Kai</span>
        </div>
      </header>

      <div ref={messagesRef} className="fc-messages" aria-live="polite">
        <div className="fc-date-pill">
          <span>Last week</span>
        </div>

        <div className="fc-bubble fc-in">
          <p className="fc-text">skip lunch today ya</p>
          <span className="fc-meta">12:14</span>
        </div>

        <div className="fc-bubble fc-out">
          <p className="fc-text">ok! next time</p>
          <span className="fc-meta">12:16 ✓✓</span>
        </div>

        {effectivePhase >= 1 && receivedLabel && (
          <div
            ref={stickerRef}
            key={`sticker-${sendCount}`}
            className="fc-bubble fc-in fc-sticker-bubble"
            data-testid="chat-sticker"
          >
            <div className="fc-sticker-wrap">
              <CareTag label={receivedLabel} size="chat" showAsk />
            </div>
            <span className="fc-meta">9:14 pm</span>
          </div>
        )}

        {effectivePhase >= 2 && (
          <div className="fc-divider" data-testid="chat-next-day">
            <span>Next day · 12:05</span>
          </div>
        )}

        {effectivePhase === 2 && (
          <div
            className="fc-bubble fc-out fc-typing"
            aria-label="Jie Wen is typing"
            data-testid="chat-typing"
          >
            <span className="fc-typing-dot" />
            <span className="fc-typing-dot" />
            <span className="fc-typing-dot" />
          </div>
        )}

        {effectivePhase >= 3 && (
          <div className="fc-bubble fc-out fc-msg-in" data-testid="chat-jiewen-invite">
            <p className="fc-text">{askText}</p>
            <span className="fc-meta">12:05 ✓✓</span>
          </div>
        )}

        {effectivePhase >= 4 && (
          <div
            ref={lastReplyRef}
            className="fc-bubble fc-in fc-msg-in"
            data-testid="chat-kai-reply"
          >
            <p className="fc-text">{kaiReply}</p>
            <span className="fc-meta">12:06</span>
          </div>
        )}

        <div ref={tailRef} className="fc-scroll-tail" aria-hidden="true" />
      </div>

      {effectivePhase >= 5 ? (
        <footer className="fc-payoff" data-testid="chat-peggy-payoff">
          <Peggy pose="nod" size={72} />
          <p className="fc-payoff-text">{payoffTrayText}</p>
        </footer>
      ) : (
        <div className="fc-composer" aria-hidden="true">
          <div className="fc-composer-input">Message…</div>
          <div className="fc-composer-send">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <path
                d="M3 8H13M13 8L9 4M13 8L9 12"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
