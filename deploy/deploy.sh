#!/usr/bin/env bash
# deploy/deploy.sh [git-ref] : build Care Label and redeploy ONLY Care Label to the shared yih host.
#
#   deploy/deploy.sh            build the current working tree
#   deploy/deploy.sh <ref>      build a clean export of <ref> (branch, tag or SHA; origin/<ref> wins)
#
# Live at https://care-label.54-251-104-130.sslip.io/ (host: Lightsail instance yih-care-label,
# static IP 54.251.104.130). Writes only /opt/yih/care-label, /etc/yih/care-label.env,
# /etc/caddy/sites/care-label.caddy and yih-care-label.service; reloads Caddy (never restarts it)
# and restarts only yih-care-label. Keys come from .env.local and are never printed.
#
# Env overrides: SSH_KEY, ENV_SRC (default: main checkout's .env.local),
# SKIP_PUBLIC_CHECK=1, YIH_HOST (ssh target IP, debugging only).
set -euo pipefail

SLUG=care-label
PORT=3001
APP_USER=carelabel
HEALTH_PATH='/api/health'
START_CMD='/usr/bin/node server/index.mjs'
REMOTE_NPM_CI=0                 # 1 = run npm ci on the host when package-lock.json changes
CADDY_PROXY_OPTS=''
SECRET_SCAN='scripts/secret-scan.sh'
SSH_KEY_DEFAULT='$MAIN_ROOT/deploy/.ssh/yih-care-label-key.pem'
EXTRA_ENV='ALLOWED_ORIGINS=https://care-label.54-251-104-130.sslip.io,http://localhost:5184,http://127.0.0.1:5184,http://localhost:8787'   # non-secret lines appended to the env file
SYNC_PATHS=(dist server package.json package-lock.json)

# ---------------------------------------------------------------------------
# Everything below is identical in care-label, plus-one and hi-lite.
# It only ever touches /opt/yih/$SLUG, /etc/yih/$SLUG.env,
# /etc/caddy/sites/$SLUG.caddy and yih-$SLUG.service on the shared host.
# It makes no AWS calls.
# ---------------------------------------------------------------------------
PUBLIC_IP=54.251.104.130                      # static IP yih-hi-lite-ip, attached to instance yih-care-label
HOST_IP="${YIH_HOST:-$PUBLIC_IP}"             # override only for debugging
DOMAIN="${SLUG}.${PUBLIC_IP//./-}.sslip.io"
SERVICE="yih-${SLUG}"
APP_DIR="/opt/yih/${SLUG}"
KNOWN_HOSTS="$HOME/.ssh/known_hosts_yih_shared"

die() { echo "error: $*" >&2; exit 1; }
log() { echo "==> $*" >&2; }

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$DEPLOY_DIR/.." && pwd)"
# The main checkout (worktrees share it) holds the gitignored .env.local and keys.
MAIN_ROOT="$(cd "$REPO_ROOT" && cd "$(git rev-parse --git-common-dir)/.." && pwd)"
SSH_KEY="${SSH_KEY:-$(eval echo "$SSH_KEY_DEFAULT")}"
ENV_SRC="${ENV_SRC:-$MAIN_ROOT/.env.local}"

REF="${1:-}"
case "$REF" in -h|--help) sed -n '2,20p' "$0"; exit 0;; esac
[ -z "$REF" ] || [[ "$REF" =~ ^[A-Za-z0-9._/-]+$ ]] || die "bad ref '$REF'"
[ -f "$SSH_KEY" ] || die "missing SSH key $SSH_KEY"
chmod 600 "$SSH_KEY"

SSH_OPTS=(-i "$SSH_KEY" -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new
  -o "UserKnownHostsFile=$KNOWN_HOSTS" -o BatchMode=yes -o ConnectTimeout=15 -o ServerAliveInterval=30)
rssh() { ssh "${SSH_OPTS[@]}" "ubuntu@$HOST_IP" "$@"; }

# 1. Build ------------------------------------------------------------------
BUILD_DIR="$REPO_ROOT"
TMP_BUILD=""
cleanup() { [ -z "$TMP_BUILD" ] || rm -rf "$TMP_BUILD"; }
trap cleanup EXIT
if [ -n "$REF" ]; then
  git -C "$REPO_ROOT" fetch --quiet origin || log "git fetch failed; using local refs"
  SHA="$(git -C "$REPO_ROOT" rev-parse --verify --quiet "origin/$REF^{commit}" \
      || git -C "$REPO_ROOT" rev-parse --verify --quiet "$REF^{commit}")" || die "unknown ref '$REF'"
  TMP_BUILD="$(mktemp -d)"
  git -C "$REPO_ROOT" archive "$SHA" | tar -x -C "$TMP_BUILD"
  BUILD_DIR="$TMP_BUILD"
  LABEL="$REF@${SHA:0:7}"
else
  LABEL="worktree@$(git -C "$REPO_ROOT" rev-parse --short HEAD)"
  [ -z "$(git -C "$REPO_ROOT" status --porcelain --untracked-files=no)" ] || LABEL="$LABEL+dirty"
fi
log "building $SLUG ($LABEL) in $BUILD_DIR"
if [ -n "$TMP_BUILD" ] || [ ! -d "$BUILD_DIR/node_modules" ]; then
  (cd "$BUILD_DIR" && npm ci --no-audit --no-fund --loglevel=error)
fi
(cd "$BUILD_DIR" && npm run build)
for p in "${SYNC_PATHS[@]}"; do [ -e "$BUILD_DIR/$p" ] || die "missing build output: $p"; done

# 2. Secret check: no literal key value from .env.local may ship in dist/.
if [ -f "$ENV_SRC" ]; then
  while IFS= read -r line; do
    val="${line#*=}"; val="${val%\"}"; val="${val#\"}"; val="${val%\'}"; val="${val#\'}"
    [ "${#val}" -ge 12 ] || continue
    if grep -rqF -- "$val" "$BUILD_DIR/dist"; then die "a key value from .env.local is in dist/; refusing to ship"; fi
  done < <(grep -E '^(export )?[A-Z0-9_]*(KEY|TOKEN|SECRET)[A-Z0-9_]*=' "$ENV_SRC" || true)
fi
if [ -z "$REF" ] && [ -n "${SECRET_SCAN:-}" ] && [ -f "$REPO_ROOT/$SECRET_SCAN" ]; then
  log "running $SECRET_SCAN"
  (cd "$REPO_ROOT" && bash "$SECRET_SCAN")
fi

# 3. Env file: OPENAI_* / ELEVENLABS_* lines from .env.local plus EXTRA_ENV -> /etc/yih/$SLUG.env (root, 600).
if [ -f "$ENV_SRC" ]; then
  log "updating /etc/yih/$SLUG.env from .env.local (values not printed)"
  { grep -E '^(export )?(OPENAI|ELEVENLABS)_[A-Z0-9_]*=' "$ENV_SRC" | sed 's/^export //' || true
    [ -z "$EXTRA_ENV" ] || printf '%s\n' "$EXTRA_ENV"; } | rssh \
    "sudo install -d -m 755 -o root -g root /etc/yih && sudo sh -c 'umask 077; cat > /etc/yih/$SLUG.env.tmp' && sudo chown root:root /etc/yih/$SLUG.env.tmp && sudo chmod 600 /etc/yih/$SLUG.env.tmp && sudo mv -f /etc/yih/$SLUG.env.tmp /etc/yih/$SLUG.env"
else
  log "no $ENV_SRC; keeping the server's existing /etc/yih/$SLUG.env"
fi

# 4. Sync files.
log "syncing ${SYNC_PATHS[*]} -> $HOST_IP:$APP_DIR"
rssh "sudo install -d -m 755 /opt/yih && (id -u $APP_USER >/dev/null 2>&1 || sudo useradd --system --home-dir $APP_DIR --shell /usr/sbin/nologin --user-group $APP_USER) && sudo install -d -m 755 -o $APP_USER -g $APP_USER $APP_DIR"
ssh_cmd="ssh"; for o in "${SSH_OPTS[@]}"; do ssh_cmd+=" $(printf '%q' "$o")"; done
(cd "$BUILD_DIR" && rsync -az --delete --relative \
  --exclude='.env*' --exclude='node_modules' --exclude='.git' \
  -e "$ssh_cmd" --rsync-path="sudo rsync" \
  "${SYNC_PATHS[@]}" "ubuntu@$HOST_IP:$APP_DIR/")

# 5. Service + Caddy site on the host; restart only this app, reload Caddy.
log "installing $SERVICE.service and /etc/caddy/sites/$SLUG.caddy, restarting $SERVICE"
printf -v remote_args '%q ' "$SLUG" "$PORT" "$APP_USER" "$START_CMD" "$HEALTH_PATH" "$DOMAIN" "$REMOTE_NPM_CI" "$CADDY_PROXY_OPTS" "$LABEL"
rssh "sudo bash -s -- $remote_args" <<'REMOTE'
set -euo pipefail
SLUG="$1"; PORT="$2"; APP_USER="$3"; START_CMD="$4"; HEALTH_PATH="$5"; DOMAIN="$6"
REMOTE_NPM_CI="$7"; CADDY_PROXY_OPTS="$8"; LABEL="$9"
SERVICE="yih-$SLUG"; APP_DIR="/opt/yih/$SLUG"
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

if [ "$REMOTE_NPM_CI" = 1 ]; then
  sum="$(sha256sum "$APP_DIR/package-lock.json" | cut -d' ' -f1)"
  if [ ! -d "$APP_DIR/node_modules" ] || [ "$(cat "$APP_DIR/.lock-sha" 2>/dev/null)" != "$sum" ]; then
    echo "[host] npm ci (package-lock changed)"
    cache="/tmp/npm-cache-$SLUG"
    (cd "$APP_DIR" && sudo -u "$APP_USER" env HOME="$APP_DIR" npm_config_cache="$cache" \
      npm ci --include=dev --no-audit --no-fund --loglevel=error)
    rm -rf "$cache"
    echo "$sum" > "$APP_DIR/.lock-sha"
  fi
fi

[ -f "/etc/yih/$SLUG.env" ] || { install -d -m 755 /etc/yih; install -m 600 -o root -g root /dev/null "/etc/yih/$SLUG.env"; }

cat > "/etc/systemd/system/$SERVICE.service" <<UNIT
[Unit]
Description=yih $SLUG (port $PORT)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
Group=$APP_USER
WorkingDirectory=$APP_DIR
Environment=NODE_ENV=production
Environment=PORT=$PORT
Environment=HOST=127.0.0.1
EnvironmentFile=/etc/yih/$SLUG.env
ExecStart=$START_CMD
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable "$SERVICE.service" >/dev/null 2>&1
systemctl restart "$SERVICE.service"

ok=0
for _ in $(seq 40); do
  if curl -fs -o /dev/null "http://127.0.0.1:$PORT$HEALTH_PATH"; then ok=1; break; fi
  sleep 1
done
if [ "$ok" != 1 ]; then
  echo "[host] $SERVICE did not answer on :$PORT$HEALTH_PATH" >&2
  journalctl -u "$SERVICE.service" -n 30 --no-pager >&2 || true
  exit 1
fi
echo "[host] $SERVICE healthy on :$PORT"

install -d -m 755 /etc/caddy/sites
site="/etc/caddy/sites/$SLUG.caddy"
new="$(printf '%s {\n\tencode zstd gzip\n\treverse_proxy 127.0.0.1:%s%s\n}\n' "$DOMAIN" "$PORT" "$CADDY_PROXY_OPTS")"
if [ "$(cat "$site" 2>/dev/null)" != "$new" ]; then
  [ -f "$site" ] && cp -f "$site" "$site.bak"
  printf '%s\n' "$new" > "$site"
  if ! caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
    echo "[host] Caddy config invalid; restoring previous $site" >&2
    if [ -f "$site.bak" ]; then mv -f "$site.bak" "$site"; else rm -f "$site"; fi
    exit 1
  fi
  rm -f "$site.bak"
  systemctl reload caddy
  echo "[host] caddy reloaded"
fi
grep -q 'sites/\*\.caddy' /etc/caddy/Caddyfile || echo "[host] WARNING: /etc/caddy/Caddyfile does not import sites/*.caddy" >&2
echo "$(date -u +%FT%TZ) $LABEL" >> "$APP_DIR/../$SLUG.deploys.log"
REMOTE

# 6. Public check from this machine.
if [ "${SKIP_PUBLIC_CHECK:-0}" = 1 ]; then log "skipping public check"; exit 0; fi
log "checking https://$DOMAIN$HEALTH_PATH"
code=""
for _ in $(seq 30); do
  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "https://$DOMAIN$HEALTH_PATH" || true)"
  [ "$code" = 200 ] && break
  sleep 2
done
[ "$code" = 200 ] || die "https://$DOMAIN$HEALTH_PATH returned '$code'"
log "live: https://$DOMAIN/  ($LABEL)"
