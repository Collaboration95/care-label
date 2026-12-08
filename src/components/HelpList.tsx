export function HelpList() {
  return (
    <div className="help-list" data-testid="help-list">
      <a className="help-row" href="tel:995" data-testid="help-995">
        <span className="help-row-main">995</span>
        <span className="help-row-sub">danger now</span>
      </a>
      <a className="help-row" href="tel:1767" data-testid="help-sos">
        <span className="help-row-main">SOS 1767</span>
        <span className="help-row-sub">24/7 call</span>
      </a>
      <a
        className="help-row"
        href="https://wa.me/6591511767"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="help-caretext"
      >
        <span className="help-row-main">SOS CareText</span>
        <span className="help-row-sub">WhatsApp 9151 1767</span>
      </a>
      <a className="help-row" href="tel:1771" data-testid="help-mindline">
        <span className="help-row-main">mindline 1771</span>
        <span className="help-row-sub">24/7 · WA 6669 1771</span>
      </a>
    </div>
  );
}
