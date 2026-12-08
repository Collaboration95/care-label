import { useEffect, useMemo, useRef, useState } from 'react';
import { WashIcon } from '../art/WashIcon';
import { CareTag } from '../components/CareTag';
import { ModalPortal, useModalDialog } from '../components/ModalContext';
import { Qr } from '../components/Qr';
import '../components/sheets.css';
import { labelToPng } from '../export';
import { isAnon, possessive } from '../names';
import { buildShareUrl, toShareableLabel } from '../share';
import type { CareLabel, CareSymbol } from '../types';
import { CHECK_IN, FINE_PRINT, FOOTER, SYMBOL_NAMES } from '../types';

const ALL_SYMBOLS: CareSymbol[] = ['listen', 'sort', 'distract'];
const SHARE_TIMEOUT_MS = 8000;

function isFinePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: fine)').matches
  );
}

function isAbortError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: unknown }).name === 'AbortError'
  );
}

interface SwapScreenProps {
  label: CareLabel;
  scripted: boolean;
  embed: boolean;
  canEditOwner: boolean;
  onOwnerChange: (owner: string) => void;
  onBack: () => void;
  onViewAsFriend: () => void;
  onSeeClothesline: () => void;
}

function detectCanSharePng(): boolean {
  if (isFinePointer()) {
    return false;
  }
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof navigator.canShare !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([0])], 'care-label.png', { type: 'image/png' });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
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
  canEditOwner,
  onOwnerChange,
  onBack,
  onViewAsFriend,
  onSeeClothesline,
}: SwapScreenProps) {
  const [shareBusy, setShareBusy] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [shared, setShared] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [note, setNote] = useState('');
  const [nameInput, setNameInput] = useState(() =>
    isAnon(label.owner) ? '' : label.owner.trim().slice(0, 20),
  );
  const canShareImage = useMemo(() => detectCanSharePng(), []);
  const showQrBtnRef = useRef<HTMLButtonElement | null>(null);
  const qrSheetRef = useRef<HTMLElement | null>(null);
  const qrHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const mountedRef = useRef(true);
  const shareTimerRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (shareTimerRef.current !== null) {
        window.clearTimeout(shareTimerRef.current);
        shareTimerRef.current = null;
      }
    };
  }, []);

  useModalDialog({
    open: showQr,
    containerRef: qrSheetRef,
    initialFocusRef: qrHeadingRef,
    getReturnFocus: () => showQrBtnRef.current,
    onClose: () => setShowQr(false),
  });

  const isEmbed =
    embed ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('embed') === '1');
  const showNameRow = canEditOwner || isAnon(label.owner);
  const shareableLabel = useMemo(() => {
    const base = toShareableLabel(label);
    const trimmedName = base.owner.trim().slice(0, 20);
    return {
      ...base,
      owner: isAnon(trimmedName) ? 'A friend' : trimmedName,
    };
  }, [label]);
  const shareUrl = useMemo(() => buildShareUrl(shareableLabel), [shareableLabel]);
  const ownerDisplay = shareableLabel.owner.trim() || 'A friend';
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
  const shareButtonText = canShareImage ? 'Share image' : 'Download tag';
  const showSaveImageBtn = canShareImage && !isEmbed;

  async function handleShareLabel() {
    setShareBusy(true);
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
      if (!mountedRef.current) return;

      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      const canShareFiles =
        !isFinePointer() &&
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        try {
          const sharePromise = navigator.share({
            files: [file],
            title: `${ownerPossessive} Care Label`,
          });
          // Swallow late rejections if timeout wins so no unhandledrejection fires.
          sharePromise.catch(() => {});

          const outcome = await Promise.race<'shared' | 'timeout'>([
            sharePromise.then(() => 'shared'),
            new Promise<'timeout'>((resolve) => {
              shareTimerRef.current = window.setTimeout(() => {
                shareTimerRef.current = null;
                resolve('timeout');
              }, SHARE_TIMEOUT_MS);
            }),
          ]);

          if (shareTimerRef.current !== null) {
            window.clearTimeout(shareTimerRef.current);
            shareTimerRef.current = null;
          }
          if (!mountedRef.current) return;

          if (outcome === 'shared') {
            setShared(true);
            setNote('Shared.');
          } else {
            triggerDownload(blob, filename);
            setShared(true);
            setNote('Tag downloaded.');
          }
        } catch (err) {
          if (shareTimerRef.current !== null) {
            window.clearTimeout(shareTimerRef.current);
            shareTimerRef.current = null;
          }
          if (!mountedRef.current) return;

          if (isAbortError(err)) {
            setNote('');
          } else {
            triggerDownload(blob, filename);
            setShared(true);
            setNote('Tag downloaded.');
          }
        }
      } else {
        triggerDownload(blob, filename);
        setShared(true);
        setNote('Tag downloaded.');
      }
    } catch {
      if (mountedRef.current) setNote('Could not prepare image.');
    } finally {
      if (mountedRef.current) setShareBusy(false);
    }
  }

  async function handleSaveImage() {
    setSaveBusy(true);
    setNote('');
    try {
      const blob = await labelToPng(shareableLabel);
      if (!mountedRef.current) return;
      triggerDownload(blob, filename);
      setNote('Image saved.');
    } catch {
      if (mountedRef.current) setNote('Could not export image.');
    } finally {
      if (mountedRef.current) setSaveBusy(false);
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

  function handleOpenQr() {
    setShowQr(true);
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
        <CareTag label={shareableLabel} size="chat" showAsk />
      </div>

      <div className="swap-actions">
        {showNameRow && (
          <div className="swap-name-row" data-testid="swap-name-row">
            <label htmlFor="swap-name-input" className="swap-name-label">
              Name on tag (optional)
            </label>
            <input
              id="swap-name-input"
              type="text"
              className="swap-name-input"
              maxLength={20}
              placeholder="e.g. Kai"
              autoComplete="given-name"
              value={nameInput}
              onChange={(e) => {
                const raw = e.target.value.slice(0, 20);
                setNameInput(raw);
                onOwnerChange(raw);
              }}
              data-testid="swap-name-input"
            />
          </div>
        )}

        <div className="swap-share-block">
          {isEmbed ? (
            <button
              type="button"
              className={`btn btn-full ${shared ? 'btn-done' : 'btn-primary'}`}
              disabled={shareBusy}
              onClick={handleShareLabel}
              data-testid="share-label-btn"
            >
              {shared ? "Shown on Jie Wen's phone ✓" : "Show on Jie Wen's phone"}
            </button>
          ) : scripted ? (
            <>
              <button
                type="button"
                className="btn btn-primary btn-full swap-friend-btn"
                onClick={onViewAsFriend}
                data-testid="view-as-friend-btn"
              >
                View as Jie Wen →
              </button>
              <button
                type="button"
                className="btn btn-full swap-secondary-primary-btn"
                disabled={shareBusy}
                onClick={handleShareLabel}
                data-testid="share-label-btn"
              >
                {shareButtonText}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-full"
              disabled={shareBusy}
              onClick={handleShareLabel}
              data-testid="share-label-btn"
            >
              {shareButtonText}
            </button>
          )}
          <p className="honest-note">Friends can forward images.</p>
        </div>

        <div className="swap-more-block">
          <button
            type="button"
            className={`swap-more-toggle${moreOpen ? ' is-open' : ''}`}
            aria-expanded={moreOpen}
            aria-controls="swap-more-panel"
            onClick={() => setMoreOpen((open) => !open)}
            data-testid="more-share-btn"
          >
            <span>More ways to share</span>
            <svg
              className="swap-more-chevron"
              width="12"
              height="12"
              viewBox="0 0 12 12"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M2.5 4.25L6 7.75L9.5 4.25"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          {moreOpen && (
            <div
              id="swap-more-panel"
              className="swap-more-panel"
              data-testid="more-share-panel"
            >
              <div className={`swap-more-row${showSaveImageBtn ? ' is-four' : ''}`}>
                {showSaveImageBtn && (
                  <button
                    type="button"
                    className="pill-btn swap-sec-btn"
                    disabled={saveBusy}
                    onClick={handleSaveImage}
                    data-testid="save-image-btn"
                  >
                    Save image
                  </button>
                )}
                <button
                  type="button"
                  className="pill-btn swap-sec-btn"
                  onClick={handleCopyLink}
                  data-testid="copy-link-btn"
                >
                  Copy link
                </button>
                <button
                  ref={showQrBtnRef}
                  type="button"
                  className={`pill-btn swap-sec-btn${showQr ? ' is-active' : ''}`}
                  aria-expanded={showQr}
                  aria-haspopup="dialog"
                  onClick={handleOpenQr}
                  data-testid="show-qr-btn"
                >
                  Show QR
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
          )}
        </div>

        {note && (
          <p className="swap-feedback" aria-live="polite" data-testid="swap-status">
            {note}
          </p>
        )}

        {!isEmbed && !scripted && shared && (
          <div className="swap-live-done" data-testid="swap-live-done">
            {!note && (
              <span className="swap-live-status">
                {canShareImage ? 'Shared.' : 'Saved.'}
              </span>
            )}
            <button
              type="button"
              className="plain-link-btn"
              onClick={onSeeClothesline}
              data-testid="see-clothesline-btn"
            >
              See your clothesline
            </button>
          </div>
        )}
      </div>

      <div className="print-kit" aria-hidden="true" data-testid="print-kit">
        <div className="print-kit__half print-kit__half--owner">
          <CareTag label={shareableLabel} size="full" />
        </div>

        <div className="print-kit__cut">
          <span>Cut or fold here. Give the blank tag to a friend to fill in for themselves.</span>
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

              <div className="blank-tag__row blank-tag__row--optional" data-testid="blank-tag-loopin">
                <span className="blank-tag__k">Who could a friend ask? (optional)</span>
                <span className="blank-tag__inline-line" aria-hidden="true" />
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

      <ModalPortal open={showQr}>
        <div
          className="sheet-scrim qr-sheet-scrim"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowQr(false);
          }}
          data-testid="qr-sheet-scrim"
        >
          <aside
            ref={qrSheetRef}
            className="qr-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-sheet-title"
            data-testid="qr-sheet"
          >
            <h2
              id="qr-sheet-title"
              ref={qrHeadingRef}
              tabIndex={-1}
              className="qr-sheet-title"
            >
              Scan to view this tag
            </h2>
            <Qr
              value={shareUrl}
              size={240}
              caption=""
              label={`QR code for ${ownerPossessive} care label`}
            />
            <button
              type="button"
              className="btn btn-full"
              onClick={() => setShowQr(false)}
              data-testid="qr-close-btn"
            >
              Close
            </button>
          </aside>
        </div>
      </ModalPortal>
    </section>
  );
}
