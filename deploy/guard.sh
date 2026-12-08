#!/usr/bin/env bash
# Shared constants and safety guard for Care Label AWS Lightsail scripts.
# Sourced by deploy/create.sh, deploy/bootstrap.sh, deploy/set-key.sh, deploy/ship.sh.

export AWS_PROFILE="rewind-terraform-apply"
export AWS_REGION="ap-southeast-1"

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${DEPLOY_DIR}/.." && pwd)"

# Hard resource naming prefix — all Lightsail resources MUST start with this prefix.
RESOURCE_PREFIX="yih-care-label"
INSTANCE_NAME="${INSTANCE_NAME:-yih-care-label}"
STATIC_IP_NAME="${STATIC_IP_NAME:-yih-care-label-ip}"
KEY_PAIR_NAME="${KEY_PAIR_NAME:-yih-care-label-key}"
PROJECT_TAG="key=project,value=yih-2026"

# Lightsail ap-southeast-1 sizing (verified via aws lightsail get-bundles / get-blueprints):
# - micro_3_0: $7.00/mo, 1.0 GB RAM, 2 vCPU, 40 GB SSD, 2048 GB transfer, 1 public IPv4
# - ubuntu_24_04: Ubuntu 24.04 LTS
BUNDLE_ID="micro_3_0"
BUNDLE_PRICE_USD="7.00"
BLUEPRINT_ID="ubuntu_24_04"
AVAILABILITY_ZONE="ap-southeast-1a"

SSH_DIR="${DEPLOY_DIR}/.ssh"
SSH_KEY_PATH="${SSH_KEY_PATH:-${SSH_DIR}/${KEY_PAIR_NAME}.pem}"
SSH_USER="ubuntu"

# HARD SAFETY GUARD: abort unless EVERY resource name starts with "yih-care-label".
# Must be called before every mutating AWS Lightsail operation.
guard_resource_name() {
  if [ "$#" -lt 1 ]; then
    echo "SAFETY ABORT: guard_resource_name requires at least one resource name." >&2
    exit 1
  fi
  local name
  for name in "$@"; do
    case "$name" in
      ""|*[[:space:]]*)
        echo "SAFETY ABORT: invalid or empty Lightsail resource name '${name}'." >&2
        exit 1
        ;;
      yih-care-label*)
        ;;
      *)
        echo "SAFETY ABORT: refusing to touch Lightsail resource '${name}' (must start with '${RESOURCE_PREFIX}')." >&2
        exit 1
        ;;
    esac
  done
}

# Read-only lookup of our static IP by its exact guarded name (never lists other instances).
get_care_label_ip() {
  guard_resource_name "$STATIC_IP_NAME"
  local ip
  ip="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-static-ip \
    --region ap-southeast-1 \
    --static-ip-name "$STATIC_IP_NAME" \
    --query 'staticIp.ipAddress' \
    --output text 2>/dev/null || true)"
  if [ -z "$ip" ] || [ "$ip" = "None" ]; then
    guard_resource_name "$INSTANCE_NAME"
    ip="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-instance \
      --region ap-southeast-1 \
      --instance-name "$INSTANCE_NAME" \
      --query 'instance.publicIpAddress' \
      --output text 2>/dev/null || true)"
  fi
  if [ -z "$ip" ] || [ "$ip" = "None" ]; then
    echo "ERROR: Static IP '${STATIC_IP_NAME}' not found in ${AWS_REGION}. Run ./deploy/create.sh first." >&2
    exit 1
  fi
  printf '%s\n' "$ip"
}

# Convert an IPv4 address like 1.2.3.4 to 1-2-3-4.sslip.io for automatic Let's Encrypt HTTPS.
ip_to_sslip_domain() {
  local ip="$1"
  printf '%s.sslip.io\n' "${ip//./-}"
}

require_ssh_key() {
  if [ ! -f "$SSH_KEY_PATH" ]; then
    echo "ERROR: SSH private key not found at ${SSH_KEY_PATH}. Run ./deploy/create.sh first (or set SSH_KEY_PATH)." >&2
    exit 1
  fi
  chmod 600 "$SSH_KEY_PATH"
}

ssh_base_opts() {
  require_ssh_key
  SSH_OPTS=(
    -i "$SSH_KEY_PATH"
    -o StrictHostKeyChecking=accept-new
    -o BatchMode=yes
    -o ConnectTimeout=15
  )
}
