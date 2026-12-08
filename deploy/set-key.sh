#!/usr/bin/env bash
set -euo pipefail

# set-key.sh — Read OPENAI_API_KEY from local .env.local and write it to
# /etc/care-label.env (mode 600, root:root) on yih-care-label over SSH stdin.
# Never passes the key on the command line, never echoes it, never logs it.

export AWS_PROFILE="rewind-terraform-apply"
export AWS_REGION="ap-southeast-1"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=guard.sh
source "${SCRIPT_DIR}/guard.sh"

guard_resource_name "$INSTANCE_NAME" "$STATIC_IP_NAME"

ENV_FILE="${REPO_ROOT}/.env.local"
if [ ! -f "$ENV_FILE" ]; then
  echo "ERROR: ${ENV_FILE} not found. Create it with OPENAI_API_KEY first." >&2
  exit 1
fi

# Extract OPENAI_API_KEY in pure bash without sourcing or echoing the file.
openai_key=""
while IFS= read -r raw_line || [ -n "$raw_line" ]; do
  line="${raw_line%$'\r'}"
  line="${line#"${line%%[![:space:]]*}"}"
  case "$line" in
    ""|\#*) continue ;;
    export\ *)
      line="${line#export }"
      line="${line#"${line%%[![:space:]]*}"}"
      ;;
  esac
  case "$line" in
    *=*) ;;
    *) continue ;;
  esac
  k="${line%%=*}"
  v="${line#*=}"
  k="${k%"${k##*[![:space:]]}"}"
  if [ "$k" = "OPENAI_API_KEY" ]; then
    v="${v#"${v%%[![:space:]]*}"}"
    v="${v%"${v##*[![:space:]]}"}"
    case "$v" in
      \"*\")
        if [ "${#v}" -ge 2 ]; then
          v="${v#\"}"
          v="${v%\"}"
        fi
        ;;
      \'*\')
        if [ "${#v}" -ge 2 ]; then
          v="${v#\'}"
          v="${v%\'}"
        fi
        ;;
    esac
    openai_key="$v"
  fi
done < "$ENV_FILE"

if [ -z "$openai_key" ]; then
  echo "ERROR: OPENAI_API_KEY is missing or empty in ${ENV_FILE}." >&2
  exit 1
fi

STATIC_IP="${HOST:-$(get_care_label_ip)}"
ssh_base_opts

echo "==> Writing OPENAI_API_KEY to /etc/care-label.env on ${STATIC_IP} over SSH stdin..."
REMOTE_CMD='sudo bash -c '\''set -euo pipefail; umask 077; tmp=$(mktemp /etc/care-label.env.XXXXXX); cleanup() { rm -f "$tmp"; }; trap cleanup EXIT; cat > "$tmp"; chown root:root "$tmp"; chmod 600 "$tmp"; mv -f "$tmp" /etc/care-label.env; trap - EXIT; if [ -f /opt/care-label/server/index.mjs ]; then systemctl restart care-label.service; systemctl is-active --quiet care-label.service; echo "[remote] Updated /etc/care-label.env (mode 600, root) and restarted care-label.service."; else echo "[remote] Updated /etc/care-label.env (mode 600, root). Run ./deploy/ship.sh to deploy and start care-label.service."; fi'\'''
DOMAIN="${DOMAIN:-$(ip_to_sslip_domain "$STATIC_IP")}"
{ printf '%s=%s\n' 'OPENAI_API_KEY' "$openai_key"; printf 'ALLOWED_ORIGINS=https://%s,http://localhost:5184,http://127.0.0.1:5184,http://localhost:8787\n' "$DOMAIN"; } | ssh "${SSH_OPTS[@]}" "${SSH_USER}@${STATIC_IP}" "$REMOTE_CMD"

# Clear key from shell variable immediately.
unset openai_key
echo "==> Done."
