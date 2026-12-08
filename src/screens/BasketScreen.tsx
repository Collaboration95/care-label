import { useEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { DEMO_RAMBLE, isDemoRamble } from '../demo';
import { transcribe } from '../llm';
import { loadPrivateDraft, savePrivateDraft } from '../store';

interface BasketScreenProps {
  scripted: boolean;
  initialRamble: string;
  initialHint?: string;
  onStitch: (ramble: string, ownerName: string) => void;
  onJustVibes: () => void;
  onOpenClothesline?: () => void;
}

export function BasketScreen({
  scripted,
  initialRamble,
  initialHint = '',
  onStitch,
  onJustVibes,
  onOpenClothesline,
}: BasketScreenProps) {
  const [ramble, setRamble] = useState(() => {
    if (initialRamble.trim().length > 0) return initialRamble;
    const saved = loadPrivateDraft();
    return saved.trim().length > 0 ? saved : '';
  });
  const [draftRestored, setDraftRestored] = useState(() => {
    if (initialRamble.trim().length > 0) return false;
    return loadPrivateDraft().trim().length > 0;
  });
  const [recording, setRecording] = useState(false);
  const [typing, setTyping] = useState(false);
  const [draftNote, setDraftNote] = useState('');
  const [hint, setHint] = useState(initialHint);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typeTimerRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setHint(initialHint);
  }, [initialHint]);

  useEffect(() => {
    return () => {
      if (typeTimerRef.current !== null) {
        window.clearInterval(typeTimerRef.current);
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
    };
  }, []);

  function stopScriptedTyping() {
    if (typeTimerRef.current !== null) {
      window.clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    setTyping(false);
    setRecording(false);
  }

  async function handleVoiceToggle() {
    setHint('');
    setDraftNote('');
    setDraftRestored(false);

    if (scripted) {
      if (typing) {
        stopScriptedTyping();
        return;
      }
      const target = DEMO_RAMBLE;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (reduced) {
        setRamble(target);
        return;
      }

      setRamble('');
      setRecording(true);
      setTyping(true);
      let idx = 0;
      typeTimerRef.current = window.setInterval(() => {
        idx += 1;
        setRamble(target.slice(0, idx));
        if (idx >= target.length) {
          stopScriptedTyping();
        }
      }, 22);
      return;
    }

    // Live mode: MediaRecorder -> transcribe()
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setHint('Mic unavailable — type instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const text = await transcribe(blob);
        if (text) {
          setRamble((prev) => (prev.trim() ? `${prev.trim()} ${text}` : text));
        } else {
          setHint('Could not hear clearly — type instead.');
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setHint('Mic off — type instead.');
      setRecording(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (typing) return;
    const cleaned = ramble.trim();
    if (!cleaned) {
      setHint(scripted ? 'Type a line or tap Play example.' : 'Type a line or tap Record.');
      textareaRef.current?.focus();
      return;
    }
    setHint('');
    setDraftNote('');
    setDraftRestored(false);
    const defaultOwner = scripted && isDemoRamble(cleaned) ? 'Kai' : 'Me';
    onStitch(cleaned, defaultOwner);
  }

  const hasText = ramble.trim().length > 0;

  function handleClearDraft() {
    if (typing) stopScriptedTyping();
    setRamble('');
    savePrivateDraft('');
    setDraftRestored(false);
    setDraftNote('');
    setHint('');
    textareaRef.current?.focus();
  }

  function handleQuietAction() {
    setHint('');
    setDraftRestored(false);
    if (hasText) {
      savePrivateDraft(ramble.trim());
      setDraftNote('Draft saved');
    } else {
      setDraftNote('No pressure.');
    }
  }

  const voiceLabel = scripted
    ? recording
      ? 'Playing…'
      : 'Play example'
    : recording
      ? 'Listening…'
      : 'Record';

  return (
    <section className="screen screen-basket" aria-label="Basket" data-testid="screen-basket">
      <div className="basket-hero">
        <Peggy pose="idle" size={120} className="basket-peggy" />
        <h1 className="screen-headline basket-headline">Make a care tag for rough days</h1>
      </div>

      <div className="basket-stack">
        <form className="card ramble-card" onSubmit={handleSubmit}>
          <div className="ramble-head">
            <label htmlFor="ramble-input" className="card-title">
              A few words will do
            </label>
            <button
              type="button"
              className={`pill-btn voice-pill${recording ? ' is-rec' : ''}`}
              aria-pressed={recording}
              data-typing={typing ? 'true' : 'false'}
              onClick={handleVoiceToggle}
              data-testid="voice-btn"
            >
              {scripted ? (
                <svg
                  className="play-tri"
                  width="10"
                  height="10"
                  viewBox="0 0 10 10"
                  aria-hidden="true"
                  focusable="false"
                >
                  <polygon points="2,1 9,5 2,9" fill="currentColor" />
                </svg>
              ) : (
                <span className="rec-dot" aria-hidden="true" />
              )}
              <span>{voiceLabel}</span>
            </button>
          </div>
          {!scripted && (
            <p className="basket-rec-note" data-testid="basket-rec-note">
              Recordings go to OpenAI to transcribe.
            </p>
          )}

          <textarea
            id="ramble-input"
            ref={textareaRef}
            className="ramble-input"
            value={ramble}
            onChange={(e) => {
              if (typing) stopScriptedTyping();
              setRamble(e.target.value);
              if (hint) setHint('');
              if (draftNote) setDraftNote('');
              if (draftRestored) setDraftRestored(false);
            }}
            placeholder="When I'm having a rough day, it helps when…"
            rows={3}
            aria-label="When I'm having a rough day, it helps when…"
            data-testid="ramble-input"
          />

          <p className="basket-field-note">
            Leave other people&apos;s names out.
          </p>

          {draftRestored && (
            <p className="draft-restored-note" role="status" data-testid="draft-restored-note">
              <span>Draft restored</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                className="draft-clear-btn"
                onClick={handleClearDraft}
                data-testid="draft-clear-btn"
              >
                Clear
              </button>
            </p>
          )}

          {hint && (
            <p className="inline-hint" role="status">
              {hint}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={typing}
            data-testid="stitch-btn"
          >
            Stitch
          </button>

          {scripted ? (
            <p className="basket-stitch-note">You&apos;ll see your tag before anyone does.</p>
          ) : (
            <p className="basket-stitch-note" data-testid="basket-ai-note">
              AI turns your words into a tag. You choose what to share.
            </p>
          )}
        </form>

        <div className="or-rule" aria-hidden="true">
          or
        </div>

        <button
          type="button"
          className="card vibes-card"
          onClick={() => {
            if (typing) stopScriptedTyping();
            onJustVibes();
          }}
          data-testid="vibes-btn"
        >
          <span className="vibes-copy">
            <span className="vibes-title">Use a ready-made tag</span>
            <span className="vibes-hint" data-testid="vibes-hint">
              No writing needed.
            </span>
          </span>
          <span className="vibes-icons" aria-hidden="true">
            <WashIcon symbol="listen" size={22} />
            <WashIcon symbol="sort" size={22} />
            <WashIcon symbol="distract" size={22} />
          </span>
        </button>

        <div className="pass-row">
          <div className="pass-actions">
            <button
              type="button"
              className="quiet-btn"
              onClick={handleQuietAction}
              data-testid="pass-btn"
            >
              {hasText ? 'Save draft' : 'Pass'}
            </button>
            {onOpenClothesline && (
              <button
                type="button"
                className="quiet-btn basket-clothesline-link"
                onClick={() => {
                  if (typing) stopScriptedTyping();
                  onOpenClothesline();
                }}
                data-testid="basket-clothesline-btn"
              >
                Clothesline
              </button>
            )}
          </div>
          {draftNote && (
            <p className="pass-note" aria-live="polite" data-testid="pass-note">
              {draftNote}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
