#!/usr/bin/env bash
# deploy/host-setup.sh : one-time setup of the SHARED yih host (instance yih-care-label,
# static IP 54.251.104.130). Idempotent. Each app then deploys itself with its own
# deploy/deploy.sh. Makes no AWS calls.
#
# Sets up: 2 GB swap, the three repos' deploy keys in ubuntu's authorized_keys,
# the landing page /var/www/yih/index.html, and /etc/caddy/Caddyfile:
#   54-251-104-130.sslip.io -> landing page
#   import /etc/caddy/sites/*.caddy  (one file per app, written by that app's deploy.sh)
#
# Env: CADDYFILE_TARGET (default /etc/caddy/Caddyfile; any other path is written
# without reloading Caddy), YIH_HOST (ssh target), PLUS_ONE_KEY, HI_LITE_KEY.
set -euo pipefail
PUBLIC_IP=54.251.104.130
HOST_IP="${YIH_HOST:-$PUBLIC_IP}"
DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MAIN_ROOT="$(cd "$DEPLOY_DIR/.." && cd "$(git rev-parse --git-common-dir)/.." && pwd)"
PERSONAL="$(cd "$MAIN_ROOT/.." && pwd)"
SSH_KEY="${SSH_KEY:-$MAIN_ROOT/deploy/.ssh/yih-care-label-key.pem}"
PLUS_ONE_KEY="${PLUS_ONE_KEY:-$PERSONAL/plus-one/deploy/.keys/yih-plus-one-key.pem}"
HI_LITE_KEY="${HI_LITE_KEY:-$HOME/.ssh/yih-hi-lite.pem}"
CADDYFILE_TARGET="${CADDYFILE_TARGET:-/etc/caddy/Caddyfile}"
D="${PUBLIC_IP//./-}.sslip.io"

pubkeys=""
for k in "$SSH_KEY" "$PLUS_ONE_KEY" "$HI_LITE_KEY"; do
  [ -f "$k" ] || { echo "warning: $k missing; not authorizing it" >&2; continue; }
  pubkeys+="$(ssh-keygen -y -f "$k") $(basename "$k" .pem)"$'\n'
done

ssh -i "$SSH_KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new \
  -o "UserKnownHostsFile=$HOME/.ssh/known_hosts_yih_shared" -o BatchMode=yes \
  "ubuntu@$HOST_IP" "sudo bash -s -- $(printf '%q ' "$D" "$CADDYFILE_TARGET" "$pubkeys")" <<'REMOTE'
set -euo pipefail
D="$1"; TARGET="$2"; PUBKEYS="$3"

if ! swapon --show=NAME --noheadings | grep -q .; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  sysctl -q vm.swappiness=10; echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
  echo "[host] added 2G swap"
fi

ak=/home/ubuntu/.ssh/authorized_keys
while IFS= read -r line; do
  [ -n "$line" ] || continue
  grep -qF "$(echo "$line" | awk '{print $2}')" "$ak" || { echo "$line" >> "$ak"; echo "[host] authorized $(echo "$line" | awk '{print $3}')"; }
done <<< "$PUBKEYS"

install -d -m 755 /var/www/yih /etc/caddy/sites /etc/yih /opt/yih
cat > /var/www/yih/index.html <<HTML
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>yih 2026</title>
<style>
  body { font: 18px/1.5 system-ui, sans-serif; max-width: 32rem; margin: 3rem auto; padding: 0 1rem; color: #222; background: #fff; }
  a { color: #0645ad; }
  li { margin: .5rem 0; }
  @media (prefers-color-scheme: dark) { body { color: #eee; background: #111; } a { color: #8ab4f8; } }
</style>
</head>
<body>
<h1>yih 2026</h1>
<ul>
  <li><a href="https://care-label.$D/">Care Label</a></li>
  <li><a href="https://plus-one.$D/">Plus-One</a></li>
  <li><a href="https://hi-lite.$D/">Hi-Lite</a></li>
</ul>
</body>
</html>
HTML

cat > "$TARGET" <<CADDY
# Shared yih host. Landing page here; one file per app in /etc/caddy/sites/,
# each written by that app's deploy/deploy.sh.
$D {
	encode zstd gzip
	root * /var/www/yih
	file_server
}

import /etc/caddy/sites/*.caddy
CADDY
caddy validate --config "$TARGET" --adapter caddyfile >/dev/null 2>&1 || { echo "[host] $TARGET invalid" >&2; exit 1; }
if [ "$TARGET" = /etc/caddy/Caddyfile ]; then systemctl reload caddy; echo "[host] caddy reloaded"; else echo "[host] staged $TARGET (caddy not reloaded)"; fi
REMOTE
