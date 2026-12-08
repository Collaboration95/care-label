import { useEffect, useRef, useState } from 'react';
import { Peggy } from '../art/Peggy';
import { WashIcon } from '../art/WashIcon';
import { DEMO_RAMBLE } from '../demo';
import { transcribe } from '../llm';
import { savePrivateDraft } from '../store';

interface BasketScreenProps {
  scripted: boolean;
  initialRamble: string;
  initialName: string;
  onStitch: (ramble: string, ownerName: string) => void;
  onJustVibes: (ownerName: string) => void;
}

export function BasketScreen({
  scripted,
  initialRamble,
  initialName,
  onStitch,
  onJustVibes,
}: BasketScreenProps) {
  const [ramble, setRamble] = useState(initialRamble);
  const [name, setName] = useState(initialName);
  const [recording, setRecording] = useState(false);
  const [typing, setTyping] = useState(false);
  const [passNote, setPassNote] = useState('');
  const [hint, setHint] = useState('');

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const typeTimerRef = useRef<number | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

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
    setPassNote('');

    if (scripted) {
      if (typing) {
        stopScriptedTyping();
        return;
      }
      const target = DEMO_RAMBLE;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!name.trim()) setName('Kai');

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
      }, 25);
      return;
    }

    // Live mode: MediaRecorder -> transcribe()
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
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
    if (typing) stopScriptedTyping();
    const cleaned = ramble.trim();
    if (!cleaned) {
      setHint('Type a line or tap voice.');
      textareaRef.current?.focus();
      return;
    }
    setHint('');
    setPassNote('');
    const ownerName = name.trim() || (scripted ? 'Kai' : 'Me');
    onStitch(cleaned, ownerName);
  }

  function handlePass() {
    savePrivateDraft(ramble.trim());
    setPassNote('Saved privately.');
    setHint('');
  }

  return (
    <section className="screen screen-basket" aria-label="Basket" data-testid="screen-basket">
      <div className="basket-hero">
        <Peggy pose="idle" size={102} />
        <p className="voice">Spill messy. I&apos;ll stitch neat.</p>
      </div>

      <div className="basket-stack">
        <form className="card ramble-card" onSubmit={handleSubmit}>
          <div className="ramble-head">
            <span className="card-title">Ramble 30 s</span>
            <button
              type="button"
              className={`pill-btn voice-pill${recording ? ' is-rec' : ''}`}
              aria-pressed={recording}
              data-typing={typing ? 'true' : 'false'}
              onClick={handleVoiceToggle}
              data-testid="voice-btn"
            >
              <span className="rec-dot" aria-hidden="true" />
              <span>{recording ? 'listening…' : 'voice'}</span>
            </button>
          </div>

          <textarea
            ref={textareaRef}
            className="ramble-input"
            value={ramble}
            onChange={(e) => {
              if (typing) stopScriptedTyping();
              setRamble(e.target.value);
              if (hint) setHint('');
            }}
            placeholder={"when I'm low I… / what helps / please don't…"}
            rows={3}
            aria-label="When I am low, what helps, please don't"
            data-testid="ramble-input"
          />

          <div className="name-row">
            <label className="name-label" htmlFor="tag-owner-name">
              Name on tag
            </label>
            <input
              id="tag-owner-name"
              type="text"
              className="name-input"
              maxLength={24}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={scripted ? 'Kai' : 'Me'}
              data-testid="name-input"
            />
          </div>

          {hint && (
            <p className="inline-hint" role="status">
              {hint}
            </p>
          )}

          <button type="submit" className="btn btn-primary btn-full" data-testid="stitch-btn">
            Stitch my label
          </button>
        </form>

        <div className="or-rule" aria-hidden="true">
          or
        </div>

        <button
          type="button"
          className="card vibes-card"
          onClick={() => {
            if (typing) stopScriptedTyping();
            onJustVibes(name.trim() || 'Me');
          }}
          data-testid="vibes-btn"
        >
          <span className="vibes-copy">
            <span className="vibes-title">Just vibes</span>
            <span className="vibes-sub">ready-made · no typing</span>
          </span>
          <span className="vibes-icons" aria-hidden="true">
            <WashIcon symbol="listen" size={24} />
            <WashIcon symbol="sort" size={24} />
            <WashIcon symbol="distract" size={24} />
          </span>
        </button>

        <div className="pass-row">
          <button
            type="button"
            className="quiet-btn"
            onClick={handlePass}
            data-testid="pass-btn"
          >
            Pass · keep private draft
          </button>
          <p className="pass-note" aria-live="polite" data-testid="pass-note">
            {passNote}
          </p>
        </div>
      </div>
    </section>
  );
}
