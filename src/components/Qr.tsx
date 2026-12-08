import { useEffect, useState } from 'react';
// @ts-expect-error qrcode 1.5.4 does not ship TypeScript declarations
import QRCode from 'qrcode';

interface QrCodeLib {
  toString(
    text: string,
    options: {
      type: 'svg';
      margin?: number;
      errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
      color?: { dark?: string; light?: string };
    },
  ): Promise<string>;
}

const qrLib = QRCode as QrCodeLib;

export interface QrProps {
  value: string;
  size?: number;
  caption?: string;
  label?: string;
}

export function Qr({
  value,
  size = 200,
  caption = 'Scan to save this tag.',
  label = 'QR code for care label share link',
}: QrProps) {
  const [svg, setSvg] = useState<string>('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    qrLib
      .toString(value, {
        type: 'svg',
        margin: 1,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#2B2620',
          light: '#FFFDF7',
        },
      })
      .then((markup) => {
        if (!cancelled) {
          setSvg(markup);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSvg('');
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className="qr-card" data-testid="qr-card">
      <div
        className="qr-frame"
        style={{ width: size, height: size }}
        role="img"
        aria-label={label}
        data-testid="qr-svg-wrap"
      >
        {svg ? (
          <div
            className="qr-svg"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ) : (
          <span className="qr-loading">
            {failed ? 'Could not render QR.' : 'Preparing QR…'}
          </span>
        )}
      </div>
      {caption && (
        <p className="qr-caption" data-testid="qr-caption">
          {caption}
        </p>
      )}
    </div>
  );
}
