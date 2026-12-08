#!/usr/bin/env bash
set -euo pipefail

# ship.sh — Build Care Label locally, run secret-scan.sh, rsync production files
# to yih-care-label (never .env*), install prod deps, restart care-label.service,
# and verify https://<domain>/ and https://<domain>/api/health.
#
# Usage: ./deploy/ship.sh [domain]

export AWS_PROFILE="rewind-terraform-apply"
export AWS_REGION="ap-southeast-1"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=guard.sh
source "${SCRIPT_DIR}/guard.sh"

guard_resource_name "$INSTANCE_NAME" "$STATIC_IP_NAME"

STATIC_IP="${HOST:-$(get_care_label_ip)}"
ssh_base_opts

if [ -n "${1:-}" ]; then
  DOMAIN="$1"
else
  remote_domain="$(ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" 'cat /etc/care-label.domain 2>/dev/null || true' || true)"
  if [ -n "$remote_domain" ]; then
    DOMAIN="$remote_domain"
  else
    DOMAIN="$(ip_to_sslip_domain "$STATIC_IP")"
  fi
fi

cd "$REPO_ROOT"

echo "==> Installing dependencies and building locally..."
npm ci
npm run build

echo "==> Running secret scan (aborting on any finding)..."
bash "${REPO_ROOT}/scripts/secret-scan.sh"

if [ ! -d "${REPO_ROOT}/dist" ]; then
  echo "ERROR: dist/ not found after npm run build." >&2
  exit 1
fi
if [ ! -f "${REPO_ROOT}/server/index.mjs" ]; then
  echo "ERROR: server/index.mjs not found." >&2
  exit 1
fi

SSH_CMD="ssh -i $(printf '%q' "$SSH_KEY_PATH") -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=15"

echo "==> Syncing dist/, server/, package.json, package-lock.json to ${STATIC_IP}:/opt/care-label/..."
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" 'sudo install -d -m 755 -o carelabel -g carelabel /opt/care-label /opt/care-label/dist /opt/care-label/server'

rsync -az --delete \
  --exclude='.env' \
  --exclude='.env*' \
  -e "$SSH_CMD" \
  --rsync-path="sudo rsync" \
  "${REPO_ROOT}/dist/" \
  "${SSH_USER}@${STATIC_IP}:/opt/care-label/dist/"

rsync -az --delete \
  --exclude='.env' \
  --exclude='.env*' \
  -e "$SSH_CMD" \
  --rsync-path="sudo rsync" \
  "${REPO_ROOT}/server/" \
  "${SSH_USER}@${STATIC_IP}:/opt/care-label/server/"

rsync -az \
  --exclude='.env' \
  --exclude='.env*' \
  -e "$SSH_CMD" \
  --rsync-path="sudo rsync" \
  "${REPO_ROOT}/package.json" \
  "${REPO_ROOT}/package-lock.json" \
  "${SSH_USER}@${STATIC_IP}:/opt/care-label/"

echo "==> Installing production dependencies and restarting care-label.service..."
ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" 'sudo bash -s' <<'REMOTE_EOF'
set -euo pipefail
chown -R carelabel:carelabel /opt/care-label
cd /opt/care-label
sudo -u carelabel env npm_config_cache=/tmp/carelabel-npm-cache npm ci --omit=dev
rm -rf /tmp/carelabel-npm-cache
systemctl daemon-reload
systemctl restart care-label.service
sleep 2
if ! systemctl is-active --quiet care-label.service; then
  echo "[remote] ERROR: care-label.service failed to start:" >&2
  journalctl -u care-label.service -n 25 --no-pager >&2
  exit 1
fi
echo "[remote] care-label.service is active."
REMOTE_EOF

echo "==> Verifying https://${DOMAIN}/ and https://${DOMAIN}/api/health..."
# Allow brief retries on first deploy while Caddy finishes ACME/Let's Encrypt issuance.
root_status=""
attempt=0
while [ "$attempt" -lt 10 ]; do
  root_status="$(curl -fsS -o /dev/null -w '%{http_code}' "https://${DOMAIN}/" 2>/dev/null || true)"
  if [ "$root_status" = "200" ]; then
    break
  fi
  echo "    Waiting for HTTPS (attempt $((attempt + 1))/10)..."
  sleep 3
  attempt=$((attempt + 1))
done

if [ "$root_status" != "200" ]; then
  echo "ERROR: GET https://${DOMAIN}/ did not return HTTP 200 (got '${root_status:-error}')." >&2
  exit 1
fi

health_body="$(curl -fsS "https://${DOMAIN}/api/health")"

echo "    GET https://${DOMAIN}/           -> HTTP ${root_status}"
echo "    GET https://${DOMAIN}/api/health -> ${health_body}"
echo "==> Ship complete: https://${DOMAIN}/"
