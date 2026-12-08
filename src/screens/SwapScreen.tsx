import { useState } from 'react';
import { Peggy } from '../art/Peggy';
import { CareTag } from '../components/CareTag';
import { labelToPng } from '../export';
import { buildShareUrl } from '../share';
import type { CareLabel } from '../types';

const RECIPIENTS = [
  { id: 'jw', name: 'Jie Wen', group: 'FYP', initials: 'JW' },
  { id: 'hz', name: 'Haziq', group: 'NS', initials: 'HZ' },
  { id: 'pr', name: 'Priya', group: 'Hall', initials: 'PR' },
] as const;

interface SwapScreenProps {
  label: CareLabel;
  scripted: boolean;
  onSaveToClothesline: (label: CareLabel) => void;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SwapScreen({ label, scripted, onSaveToClothesline }: SwapScreenProps) {
  const [pickedId, setPickedId] = useState<string | null>(scripted ? RECIPIENTS[0].id : null);
  const [status, setStatus] = useState('Owner-only · link stays in #fragment');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const picked = RECIPIENTS.find((r) => r.id === pickedId) ?? null;
  const slug = label.owner.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'me';
  const filename = `care-label-${slug}.png`;

  async function handleSavePng() {
    setBusy(true);
    try {
      const blob = await labelToPng(label);
      triggerDownload(blob, filename);
      setStatus('Saved PNG with 995 footer.');
    } catch {
      setStatus('Could not export PNG.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSendSticker() {
    const isEmbed = new URLSearchParams(window.location.search).get('embed') === '1';
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'care-label:sent', label }, window.location.origin);
    }
    if (isEmbed) {
      setSent(true);
      setStatus(picked ? `Sent to ${picked.name}.` : 'Sent.');
      return;
    }

    setBusy(true);
    try {
      const blob = await labelToPng(label);
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      const canShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        try {
          await navigator.share({ files: [file], title: `${label.owner}'s Care Label` });
          setStatus(picked ? `Shared with ${picked.name}.` : 'Sticker shared.');
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setStatus('Owner-only · link stays in #fragment');
          } else {
            triggerDownload(blob, filename);
            setStatus('Sticker downloaded to send.');
          }
        }
      } else {
        triggerDownload(blob, filename);
        setStatus(picked ? `Sticker ready for ${picked.name}.` : 'Sticker downloaded to send.');
      }
    } catch {
      setStatus('Could not prepare sticker.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    const url = buildShareUrl(label);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = url;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      setStatus('Copied · Owner-only · link stays in #fragment');
    } catch {
      setStatus('Owner-only · link stays in #fragment');
    }
  }

  return (
    <section className="screen screen-swap" aria-label="Swap" data-testid="screen-swap">
      <div className="screen-head-inline">
        <Peggy pose="idle" size={52} />
        <p className="voice">Only who you pick.</p>
      </div>

      <div className="friend-chips" role="group" aria-label="Pick a friend">
        {RECIPIENTS.map((r) => {
          const isPicked = pickedId === r.id;
          return (
            <button
              key={r.id}
              type="button"
              className={`chip${isPicked ? ' is-picked' : ''}`}
              aria-pressed={isPicked}
              onClick={() => setPickedId(isPicked ? null : r.id)}
              data-testid={`friend-chip-${r.id}`}
            >
              {r.name} · {r.group}
            </button>
          );
        })}
      </div>

      <div className="chat-frame" data-testid="chat-frame">
        <div className="chat-bar">
          <span className="chat-who">
            <span className="chat-av" aria-hidden="true">
              {picked ? picked.initials : '?'}
            </span>
            <span>{picked ? `${picked.name} · Private chat` : 'Private chat'}</span>
          </span>
          <span className="owner-pill">Owner-only</span>
        </div>

        <div className="chat-body">
          <div className="wa-bubble">
            <div className="wa-sticker">
              <CareTag label={label} size="chat" />
            </div>
            <span className="wa-meta">9:14 pm ✓✓</span>
          </div>

          <div className="friend-import-row">
            <span className="friend-import-label">Friend side</span>
            <button
              type="button"
              className="import-btn"
              onClick={() => onSaveToClothesline(label)}
              data-testid="save-clothesline-btn"
            >
              Save to my clothesline +
            </button>
          </div>
        </div>
      </div>

      <div className="swap-actions">
        <div className="btn-row">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={handleSavePng}
            data-testid="save-png-btn"
          >
            Save PNG
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={handleSendSticker}
            data-testid="send-sticker-btn"
          >
            {sent ? 'Sent ✓' : 'Send sticker →'}
          </button>
        </div>

        <div className="swap-link-row">
          <button
            type="button"
            className="pill-btn"
            onClick={handleCopyLink}
            data-testid="copy-link-btn"
          >
            Copy link
          </button>
          <p className="status-note" aria-live="polite" data-testid="swap-status">
            {status}
          </p>
        </div>
      </div>
    </section>
  );
}
