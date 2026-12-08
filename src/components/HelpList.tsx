import '../screens/friend.css';

export function HelpList() {
  return (
    <div className="help-list" data-testid="help-list">
      <a className="help-row help-row-urgent" href="tel:995" data-testid="help-995">
        <span className="help-row-main">Call 995 · Immediate danger</span>
      </a>

      <a className="help-row" href="tel:1767" data-testid="help-sos">
        <span className="help-row-main">Call SOS 1767</span>
      </a>

      <a
        className="help-row"
        href="https://wa.me/6591511767"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="help-caretext"
      >
        <span className="help-row-main">WhatsApp SOS CareText · 9151 1767</span>
      </a>

      <div className="help-row-split" data-testid="help-mindline-row">
        <a className="help-row help-row-grow" href="tel:1771" data-testid="help-mindline">
          <span className="help-row-main">Call mindline 1771</span>
        </a>
        <a
          className="help-wa-btn"
          href="https://wa.me/6566691771"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp mindline 6669 1771"
          data-testid="help-mindline-wa"
        >
          WhatsApp mindline
        </a>
      </div>
    </div>
  );
}
