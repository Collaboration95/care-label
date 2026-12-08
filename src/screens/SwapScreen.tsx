import { useMemo, useRef, useState } from 'react';
import { WashIcon } from '../art/WashIcon';
import { CareTag } from '../components/CareTag';
import { Qr } from '../components/Qr';
import { labelToPng } from '../export';
import { possessive } from '../names';
import { buildShareUrl, toShareableLabel } from '../share';
import type { CareLabel, CareSymbol } from '../types';
import { CHECK_IN, FINE_PRINT, FOOTER, SYMBOL_NAMES } from '../types';

const ALL_SYMBOLS: CareSymbol[] = ['listen', 'sort', 'distract'];

interface SwapScreenProps {
  label: CareLabel;
  scripted: boolean;
  embed: boolean;
  onBack: () => void;
  onViewAsFriend: () => void;
  onSeeClothesline: () => void;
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

export function SwapScreen({
  label,
  scripted,
  embed,
  onBack,
  onViewAsFriend,
  onSeeClothesline,
}: SwapScreenProps) {
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [note, setNote] = useState('');
  const qrPanelRef = useRef<HTMLDivElement | null>(null);

  const isEmbed =
    embed ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('embed') === '1');
  const shareableLabel = useMemo(() => toShareableLabel(label), [label]);
  const shareUrl = useMemo(() => buildShareUrl(shareableLabel), [shareableLabel]);
  const ownerDisplay = shareableLabel.owner.trim() || 'Me';
  const ownerPossessive = possessive(shareableLabel.owner);
  const slug =
    ownerDisplay
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'me';
  const filename = `care-label-${slug}.png`;
  const dangerIdx = FOOTER.indexOf('Danger');
  const footerLead = dangerIdx === -1 ? FOOTER : FOOTER.slice(0, dangerIdx).trim();
  const footerUrgent = dangerIdx === -1 ? '' : FOOTER.slice(dangerIdx).trim();

  async function handleShareLabel() {
    setBusy(true);
    setNote('');
    try {
      const isInIframe = typeof window !== 'undefined' && window.parent !== window;
      if (isEmbed || isInIframe) {
        window.parent.postMessage(
          { type: 'care-label:sent', label: shareableLabel },
          window.location.origin,
        );
        if (isEmbed) {
          setShared(true);
          return;
        }
      }

      const blob = await labelToPng(shareableLabel);
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      const canShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        try {
          await navigator.share({
            files: [file],
            title: `${ownerPossessive} Care Label`,
          });
          setShared(true);
          setNote('Shared.');
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            setNote('');
          } else {
            triggerDownload(blob, filename);
            setShared(true);
            setNote('Image saved to share.');
          }
        }
      } else {
        triggerDownload(blob, filename);
        setShared(true);
        setNote('Image saved to share.');
      }
    } catch {
      setNote('Could not prepare image.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveImage() {
    setBusy(true);
    setNote('');
    try {
      const blob = await labelToPng(shareableLabel);
      triggerDownload(blob, filename);
      setNote('Image saved.');
    } catch {
      setNote('Could not export image.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyLink() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = shareUrl;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        tmp.remove();
      }
      setNote('Link copied.');
    } catch {
      setNote('Could not copy link.');
    }
  }

  function handleToggleQr() {
    setShowQr((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => {
          qrPanelRef.current?.scrollIntoView({ block: 'nearest' });
        });
      }
      return next;
    });
  }

  function handlePrint() {
    window.print();
  }

  return (
    <section className="screen screen-swap" aria-label="Preview and share" data-testid="screen-swap">
      <div className="swap-top-row">
        <button
          type="button"
          className="back-btn"
          onClick={onBack}
          data-testid="back-btn"
        >
          ← Back
        </button>
        <h1 className="screen-headline">{ownerPossessive} preview</h1>
        <span className="swap-top-spacer" aria-hidden="true" />
      </div>

      <div className="swap-preview-wrap" data-testid="swap-preview">
        <div className="swap-preview-bubble">
          <CareTag label={shareableLabel} size="chat" />
        </div>
      </div>

      <div className="swap-actions">
        <div className="swap-share-block">
          <button
            type="button"
            className={`btn btn-full ${isEmbed && shared ? 'btn-done' : 'btn-primary'}`}
            disabled={busy}
            onClick={handleShareLabel}
            data-testid="share-label-btn"
          >
            {isEmbed
              ? shared
                ? "Shown on Jie Wen's phone ✓"
                : "Show on Jie Wen's phone"
              : 'Share label'}
          </button>
          <p className="honest-note">Friends can forward images.</p>
        </div>

        <div className="swap-secondary-block">
          <div className="swap-secondary-row">
            <button
              type="button"
              className="pill-btn swap-sec-btn"
              disabled={busy}
              onClick={handleSaveImage}
              data-testid="save-image-btn"
            >
              Save image
            </button>
            <button
              type="button"
              className="pill-btn swap-sec-btn"
              onClick={handleCopyLink}
              data-testid="copy-link-btn"
            >
              Copy link
            </button>
            <button
              type="button"
              className={`pill-btn swap-sec-btn${showQr ? ' is-active' : ''}`}
              aria-expanded={showQr}
              onClick={handleToggleQr}
              data-testid="show-qr-btn"
            >
              {showQr ? 'Hide QR' : 'Show QR'}
            </button>
            <button
              type="button"
              className="pill-btn swap-sec-btn"
              onClick={handlePrint}
              data-testid="print-btn"
            >
              Print
            </button>
          </div>
          <p className="honest-note">Anyone with the link can read it.</p>
        </div>

        {showQr && (
          <div ref={qrPanelRef} className="swap-qr-panel" data-testid="swap-qr-panel">
            <Qr
              value={shareUrl}
              size={200}
              caption="Scan to save this tag."
              label={`QR code for ${ownerPossessive} care label`}
            />
          </div>
        )}

        {note && (
          <p className="swap-feedback" aria-live="polite" data-testid="swap-status">
            {note}
          </p>
        )}

        {!isEmbed &&
          (scripted ? (
            <button
              type="button"
              className="btn btn-full swap-friend-btn"
              onClick={onViewAsFriend}
              data-testid="view-as-friend-btn"
            >
              View as Jie Wen →
            </button>
          ) : (
            shared && (
              <div className="swap-live-done" data-testid="swap-live-done">
                <span className="swap-live-status">Shared.</span>
                <button
                  type="button"
                  className="plain-link-btn"
                  onClick={onSeeClothesline}
                  data-testid="see-clothesline-btn"
                >
                  See your clothesline
                </button>
              </div>
            )
          ))}
      </div>

      <div className="print-kit" aria-hidden="true" data-testid="print-kit">
        <div className="print-kit__half print-kit__half--owner">
          <CareTag label={shareableLabel} size="full" />
        </div>

        <div className="print-kit__cut">
          <span>Cut or fold here · fill in the blank tag for a friend</span>
        </div>

        <div className="print-kit__half print-kit__half--blank">
          <div className="blank-tag-wrap">
            <article className="blank-tag">
              <div className="blank-tag__loop">
                <span className="blank-tag__loop-tack" />
              </div>

              <header className="blank-tag__head">
                <span className="blank-tag__owner">______&apos;S CARE LABEL</span>
              </header>

              <div className="blank-tag__syms">
                {ALL_SYMBOLS.map((sym) => (
                  <div key={sym} className="blank-tag__sym-box">
                    <span className="blank-tag__tick" />
                    <WashIcon symbol={sym} size={22} />
                    <span className="blank-tag__sym-name">{SYMBOL_NAMES[sym]}</span>
                  </div>
                ))}
              </div>

              <div className="blank-tag__row">
                <span className="blank-tag__k">What helps</span>
                <div className="blank-tag__line" />
                <div className="blank-tag__line" />
              </div>

              <div className="blank-tag__row">
                <span className="blank-tag__k">Keep jio-ing me</span>
                <div className="blank-tag__line" />
                <div className="blank-tag__line" />
              </div>

              <div className="blank-tag__row">
                <span className="blank-tag__k">Please don&apos;t</span>
                <div className="blank-tag__line" />
              </div>

              <footer className="blank-tag__foot">
                <p className="blank-tag__checkin">{CHECK_IN}</p>
                <p className="blank-tag__fine">{FINE_PRINT}</p>
                <p className="blank-tag__safety">
                  <span className="blank-tag__safety-lead">{footerLead}</span>
                  {footerUrgent && (
                    <strong className="blank-tag__safety-urgent">{footerUrgent}</strong>
                  )}
                </p>
              </footer>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
