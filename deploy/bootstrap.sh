#!/usr/bin/env bash
set -euo pipefail

# bootstrap.sh — Provision the yih-care-label Lightsail Ubuntu 24.04 instance over SSH.
# Usage: ./deploy/bootstrap.sh [domain]
#   domain defaults to <static-ip-with-dashes>.sslip.io (automatic Let's Encrypt HTTPS).
#
# Installs on the remote instance:
#   - Node.js 22 LTS (NodeSource)
#   - Caddy (official apt repo)
#   - System user `carelabel` and directory `/opt/care-label`
#   - `/etc/care-label.env` (mode 600, root:root)
#   - Systemd unit `care-label.service` (node server/index.mjs, PORT=8787, Restart=always)
#   - `/etc/caddy/Caddyfile` (automatic HTTPS, zstd+gzip, reverse proxy to 127.0.0.1:8787)

export AWS_PROFILE="rewind-terraform-apply"
export AWS_REGION="ap-southeast-1"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=guard.sh
source "${SCRIPT_DIR}/guard.sh"

guard_resource_name "$INSTANCE_NAME" "$STATIC_IP_NAME"

STATIC_IP="${HOST:-$(get_care_label_ip)}"
DOMAIN="${1:-$(ip_to_sslip_domain "$STATIC_IP")}"

ssh_base_opts

echo "==> Waiting for SSH on ${SSH_USER}@${STATIC_IP}..."
attempt=0
while [ "$attempt" -lt 24 ]; do
  if ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" 'true' >/dev/null 2>&1; then
    break
  fi
  echo "    SSH not ready yet (waiting 5s...)"
  sleep 5
  attempt=$((attempt + 1))
done
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" 'true'

echo "==> Bootstrapping ${STATIC_IP} for domain ${DOMAIN}..."
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" "sudo bash -s -- $(printf '%q' "$DOMAIN")" <<'REMOTE_EOF'
set -euo pipefail

DOMAIN="$1"
export DEBIAN_FRONTEND=noninteractive

echo "[remote] Updating apt and installing base packages..."
apt-get update -y
apt-get install -y --no-install-recommends \
  ca-certificates \
  curl \
  gnupg \
  debian-keyring \
  debian-archive-keyring \
  apt-transport-https \
  rsync

echo "[remote] Installing Node.js 22 LTS (NodeSource)..."
if ! command -v node >/dev/null 2>&1 || ! node -v | grep -q '^v22\.'; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
echo "[remote] Node version: $(node -v), npm version: $(npm -v)"

echo "[remote] Installing Caddy (official apt repo)..."
if ! command -v caddy >/dev/null 2>&1; then
  install -d -m 755 /usr/share/keyrings
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' \
    | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' \
    > /etc/apt/sources.list.d/caddy-stable.list
  chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
fi
echo "[remote] Caddy version: $(caddy version)"

echo "[remote] Creating carelabel user and /opt/care-label..."
if ! id -u carelabel >/dev/null 2>&1; then
  useradd --system --home-dir /opt/care-label --shell /usr/sbin/nologin --user-group carelabel
fi
install -d -m 755 -o carelabel -g carelabel /opt/care-label

echo "[remote] Ensuring /etc/care-label.env exists (mode 600, root:root)..."
if [ ! -f /etc/care-label.env ]; then
  install -m 600 -o root -g root /dev/null /etc/care-label.env
else
  chown root:root /etc/care-label.env
  chmod 600 /etc/care-label.env
fi

printf '%s\n' "$DOMAIN" > /etc/care-label.domain
chmod 644 /etc/care-label.domain

echo "[remote] Writing /etc/systemd/system/care-label.service..."
cat > /etc/systemd/system/care-label.service <<'UNIT_EOF'
[Unit]
Description=Care Label Node.js Server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=carelabel
Group=carelabel
WorkingDirectory=/opt/care-label
Environment=NODE_ENV=production
Environment=PORT=8787
EnvironmentFile=/etc/care-label.env
ExecStart=/usr/bin/node /opt/care-label/server/index.mjs
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT_EOF

systemctl daemon-reload
systemctl enable care-label.service
if [ -f /opt/care-label/server/index.mjs ]; then
  systemctl restart care-label.service
fi

echo "[remote] Writing /etc/caddy/Caddyfile for ${DOMAIN}..."
cat > /etc/caddy/Caddyfile <<CADDY_EOF
${DOMAIN} {
    encode zstd gzip
    reverse_proxy 127.0.0.1:8787
}
CADDY_EOF

caddy validate --config /etc/caddy/Caddyfile
systemctl enable caddy
systemctl restart caddy

echo "[remote] Bootstrap complete."
REMOTE_EOF

echo "==> Bootstrap complete for https://${DOMAIN}"
echo "    Next step: ./deploy/set-key.sh"
