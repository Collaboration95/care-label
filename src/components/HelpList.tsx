import '../screens/friend.css';

export function HelpList() {
  return (
    <div className="help-list" data-testid="help-list">
      <a className="help-row help-row-urgent" href="tel:995" data-testid="help-995">
        <span className="help-row-main">Call 995 · Immediate danger</span>
      </a>

      <div className="help-group" data-testid="help-sos-row">
        <span className="help-group-label">SOS · CareText</span>
        <div className="help-btn-pair">
          <a
            className="help-btn"
            href="tel:1767"
            aria-label="Call SOS 1767"
            data-testid="help-sos"
          >
            Call 1767
          </a>
          <a
            className="help-btn"
            href="https://wa.me/6591511767"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp SOS CareText 9151 1767"
            data-testid="help-caretext"
          >
            WhatsApp 9151 1767
          </a>
        </div>
      </div>

      <div className="help-group" data-testid="help-mindline-row">
        <span className="help-group-label">mindline</span>
        <div className="help-btn-pair">
          <a
            className="help-btn"
            href="tel:1771"
            aria-label="Call mindline 1771"
            data-testid="help-mindline"
          >
            Call 1771
          </a>
          <a
            className="help-btn"
            href="https://wa.me/6566691771"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp mindline 6669 1771"
            data-testid="help-mindline-wa"
          >
            WhatsApp 6669 1771
          </a>
        </div>
      </div>
    </div>
  );
}
