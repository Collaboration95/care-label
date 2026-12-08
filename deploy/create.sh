#!/usr/bin/env bash
set -euo pipefail

# create.sh — Idempotently provision Care Label on AWS Lightsail (ap-southeast-1).
# Creates ONLY resources starting with "yih-care-label", tagged project=yih-2026:
#   - Key pair:   yih-care-label-key  (saved to deploy/.ssh/yih-care-label-key.pem, gitignored)
#   - Instance:   yih-care-label      (micro_3_0: $7/mo, 1 GB RAM, Ubuntu 24.04 LTS)
#   - Static IP:  yih-care-label-ip   (attached to yih-care-label)
#   - Firewall:   ports 22, 80, 443 TCP on yih-care-label only
# Writes non-secret inventory to deploy/RESOURCES.md.

export AWS_PROFILE="rewind-terraform-apply"
export AWS_REGION="ap-southeast-1"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=guard.sh
source "${SCRIPT_DIR}/guard.sh"

# Validate all configured names up front before any AWS call.
guard_resource_name "$INSTANCE_NAME" "$STATIC_IP_NAME" "$KEY_PAIR_NAME"

mkdir -p "$SSH_DIR"
chmod 700 "$SSH_DIR"

# 1. Key pair: yih-care-label-key
echo "==> Checking Lightsail key pair: ${KEY_PAIR_NAME}"
if AWS_PROFILE=rewind-terraform-apply aws lightsail get-key-pair \
  --region ap-southeast-1 \
  --key-pair-name "$KEY_PAIR_NAME" >/dev/null 2>&1; then
  echo "    Key pair '${KEY_PAIR_NAME}' already exists."
  if [ ! -f "$SSH_KEY_PATH" ]; then
    echo "WARNING: '${KEY_PAIR_NAME}' exists in AWS, but local key '${SSH_KEY_PATH}' is missing." >&2
    echo "         AWS only returns the private key at creation time. Provide SSH_KEY_PATH or recreate '${KEY_PAIR_NAME}'." >&2
  fi
else
  echo "    Creating key pair '${KEY_PAIR_NAME}'..."
  (
    umask 077
    guard_resource_name "$KEY_PAIR_NAME"
    AWS_PROFILE=rewind-terraform-apply aws lightsail create-key-pair \
      --region ap-southeast-1 \
      --key-pair-name "$KEY_PAIR_NAME" \
      --tags "$PROJECT_TAG" \
      --query 'privateKeyBase64' \
      --output text > "$SSH_KEY_PATH"
  )
  chmod 600 "$SSH_KEY_PATH"
  echo "    Saved private key to ${SSH_KEY_PATH} (mode 600, gitignored)."
fi

# 2. Instance: yih-care-label
echo "==> Checking Lightsail instance: ${INSTANCE_NAME}"
if AWS_PROFILE=rewind-terraform-apply aws lightsail get-instance \
  --region ap-southeast-1 \
  --instance-name "$INSTANCE_NAME" >/dev/null 2>&1; then
  echo "    Instance '${INSTANCE_NAME}' already exists."
else
  echo "    Creating instance '${INSTANCE_NAME}' (${BUNDLE_ID}, ${BLUEPRINT_ID}, ${AVAILABILITY_ZONE})..."
  guard_resource_name "$INSTANCE_NAME" "$KEY_PAIR_NAME"
  AWS_PROFILE=rewind-terraform-apply aws lightsail create-instances \
    --region ap-southeast-1 \
    --instance-names "$INSTANCE_NAME" \
    --availability-zone "$AVAILABILITY_ZONE" \
    --blueprint-id "$BLUEPRINT_ID" \
    --bundle-id "$BUNDLE_ID" \
    --key-pair-name "$KEY_PAIR_NAME" \
    --tags "$PROJECT_TAG" >/dev/null
fi

echo "==> Waiting for instance '${INSTANCE_NAME}' to reach state 'running'..."
state=""
attempt=0
while [ "$attempt" -lt 36 ]; do
  state="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-instance \
    --region ap-southeast-1 \
    --instance-name "$INSTANCE_NAME" \
    --query 'instance.state.name' \
    --output text)"
  if [ "$state" = "running" ]; then
    echo "    Instance '${INSTANCE_NAME}' is running."
    break
  fi
  echo "    Current state: ${state} (waiting 5s...)"
  sleep 5
  attempt=$((attempt + 1))
done
if [ "$state" != "running" ]; then
  echo "ERROR: Instance '${INSTANCE_NAME}' did not reach 'running' state (last state: ${state})." >&2
  exit 1
fi

# 3. Static IP: yih-care-label-ip (optional; the account is at its static-IP quota, so default off)
if [ "${USE_STATIC_IP:-0}" = "1" ]; then
# 3. Static IP: yih-care-label-ip
echo "==> Checking Lightsail static IP: ${STATIC_IP_NAME}"
if AWS_PROFILE=rewind-terraform-apply aws lightsail get-static-ip \
  --region ap-southeast-1 \
  --static-ip-name "$STATIC_IP_NAME" >/dev/null 2>&1; then
  echo "    Static IP '${STATIC_IP_NAME}' already exists."
else
  echo "    Allocating static IP '${STATIC_IP_NAME}'..."
  guard_resource_name "$STATIC_IP_NAME"
  AWS_PROFILE=rewind-terraform-apply aws lightsail allocate-static-ip \
    --region ap-southeast-1 \
    --static-ip-name "$STATIC_IP_NAME" >/dev/null
fi

attached_to="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-static-ip \
  --region ap-southeast-1 \
  --static-ip-name "$STATIC_IP_NAME" \
  --query 'staticIp.attachedTo' \
  --output text)"

if [ "$attached_to" = "$INSTANCE_NAME" ]; then
  echo "    Static IP '${STATIC_IP_NAME}' is already attached to '${INSTANCE_NAME}'."
elif [ "$attached_to" = "None" ] || [ -z "$attached_to" ]; then
  echo "    Attaching static IP '${STATIC_IP_NAME}' to '${INSTANCE_NAME}'..."
  guard_resource_name "$STATIC_IP_NAME" "$INSTANCE_NAME"
  AWS_PROFILE=rewind-terraform-apply aws lightsail attach-static-ip \
    --region ap-southeast-1 \
    --static-ip-name "$STATIC_IP_NAME" \
    --instance-name "$INSTANCE_NAME" >/dev/null
else
  echo "SAFETY ABORT: Static IP '${STATIC_IP_NAME}' is attached to unexpected instance '${attached_to}'." >&2
  exit 1
fi

fi

# 4. Firewall ports: 22 (SSH), 80 (HTTP), 443 (HTTPS) on yih-care-label ONLY
echo "==> Setting public ports (22, 80, 443 TCP) on '${INSTANCE_NAME}'..."
guard_resource_name "$INSTANCE_NAME"
AWS_PROFILE=rewind-terraform-apply aws lightsail put-instance-public-ports \
  --region ap-southeast-1 \
  --instance-name "$INSTANCE_NAME" \
  --port-infos \
    fromPort=22,toPort=22,protocol=tcp \
    fromPort=80,toPort=80,protocol=tcp \
    fromPort=443,toPort=443,protocol=tcp >/dev/null

# 5. Collect non-secret metadata for our resources only and write deploy/RESOURCES.md
INSTANCE_ARN="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-instance \
  --region ap-southeast-1 \
  --instance-name "$INSTANCE_NAME" \
  --query 'instance.arn' \
  --output text)"
ACTUAL_BUNDLE="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-instance \
  --region ap-southeast-1 \
  --instance-name "$INSTANCE_NAME" \
  --query 'instance.bundleId' \
  --output text)"
ACTUAL_BLUEPRINT="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-instance \
  --region ap-southeast-1 \
  --instance-name "$INSTANCE_NAME" \
  --query 'instance.blueprintId' \
  --output text)"
STATIC_IP_ARN="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-static-ip \
  --region ap-southeast-1 \
  --static-ip-name "$STATIC_IP_NAME" \
  --query 'staticIp.arn' \
  --output text 2>/dev/null || echo 'none (static IP quota reached; using instance public IP)')"
STATIC_IP_ADDR="$(get_care_label_ip)"
KEY_PAIR_ARN="$(AWS_PROFILE=rewind-terraform-apply aws lightsail get-key-pair \
  --region ap-southeast-1 \
  --key-pair-name "$KEY_PAIR_NAME" \
  --query 'keyPair.arn' \
  --output text)"
DEFAULT_DOMAIN="$(ip_to_sslip_domain "$STATIC_IP_ADDR")"
CREATED_DATE="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

RESOURCES_FILE="${DEPLOY_DIR}/RESOURCES.md"
cat > "$RESOURCES_FILE" <<EOF
# Care Label — AWS Lightsail Resources

Recorded by \`deploy/create.sh\` on ${CREATED_DATE}. No secrets are stored in this file.

- **AWS Profile:** \`${AWS_PROFILE}\`
- **Region / AZ:** \`${AWS_REGION}\` / \`${AVAILABILITY_ZONE}\`
- **Project tag:** \`project=yih-2026\`
- **Static IP:** \`${STATIC_IP_ADDR}\`
- **Default HTTPS domain:** \`https://${DEFAULT_DOMAIN}\`
- **Bundle:** \`${ACTUAL_BUNDLE}\` (\$${BUNDLE_PRICE_USD}/month, 1 GB RAM, 2 vCPU, 40 GB SSD, 1 public IPv4)
- **Blueprint:** \`${ACTUAL_BLUEPRINT}\`
- **Open ports:** TCP 22, 80, 443

| Resource Type | Name | ARN | Notes |
|---|---|---|---|
| Instance | \`${INSTANCE_NAME}\` | \`${INSTANCE_ARN}\` | Tagged \`project=yih-2026\` |
| Static IP | \`${STATIC_IP_NAME}\` | \`${STATIC_IP_ARN}\` | Attached to \`${INSTANCE_NAME}\` (\`${STATIC_IP_ADDR}\`); Lightsail StaticIps do not support tags |
| Key Pair | \`${KEY_PAIR_NAME}\` | \`${KEY_PAIR_ARN}\` | Tagged \`project=yih-2026\`; private key stored locally in gitignored \`deploy/.ssh/\` |
EOF

echo "==> Done! Resource inventory written to ${RESOURCES_FILE}"
echo "    Static IP:      ${STATIC_IP_ADDR}"
echo "    Default domain: https://${DEFAULT_DOMAIN}"
echo "    Next step:      ./deploy/bootstrap.sh"
