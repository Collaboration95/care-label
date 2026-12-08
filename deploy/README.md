# Care Label — AWS Lightsail Deployment

Deploys the Care Label Vite PWA (`dist/`) and Node 22 server (`server/index.mjs`, port `8787`) behind Caddy with automatic Let's Encrypt HTTPS on AWS Lightsail in `ap-southeast-1` (Singapore).

## Safety & Guard Rules

The target AWS account hosts other unrelated Lightsail instances. Every script in `deploy/` enforces these rules in code:

1. **Explicit AWS profile and region:** `AWS_PROFILE=rewind-terraform-apply` and `--region ap-southeast-1` are exported at the top and passed explicitly on every `aws` CLI call.
2. **Strict resource-name prefix guard:** `guard_resource_name()` in `deploy/guard.sh` is called before every mutating AWS call and aborts immediately unless every resource name starts with `yih-care-label`.
3. **Zero reuse / zero global listing:** Scripts create a dedicated key pair (`yih-care-label-key`), instance (`yih-care-label`), and static IP (`yih-care-label-ip`). They never list or touch other instances, never touch the account's default key pair, and tag taggable resources with `project=yih-2026`.
4. **No secrets in git or builds:** `deploy/.ssh/` is gitignored (`deploy/.gitignore`), `deploy/ship.sh` runs `scripts/secret-scan.sh` before rsyncing and excludes `.env*`, and `deploy/set-key.sh` streams `OPENAI_API_KEY` from local `.env.local` over SSH stdin directly into root-only `/etc/care-label.env` (mode `600`).

## Cost & Sizing (`ap-southeast-1`)

Chosen via `AWS_PROFILE=rewind-terraform-apply aws lightsail get-bundles --region ap-southeast-1`:

| Resource | Spec | Cost (USD) |
|---|---|---|
| Lightsail instance (`yih-care-label`) | Bundle `micro_3_0` — 1 GB RAM, 2 vCPU, 40 GB SSD, 2 TB/mo transfer, 1 public IPv4 (`ubuntu_24_04`) | **$7.00 / month** (~$0.0096 / hr) |
| Static IP (`yih-care-label-ip`) | Attached to `yih-care-label` | **$0.00 / month** while attached ($0.005/hr only if left unattached) |
| Key pair (`yih-care-label-key`) | Dedicated SSH key pair | **$0.00** |
| HTTPS (`sslip.io` + Caddy Let's Encrypt) | Automatic TLS cert for `<ip-with-dashes>.sslip.io` | **$0.00** |

*Why `micro_3_0`?* `nano_3_0` ($5/mo) only has 0.5 GB RAM (tight for Node 22 + `npm ci` + Caddy), and `micro_ipv6_3_0` ($5/mo) has 0 public IPv4 addresses (cannot attach a static IPv4 address). `micro_3_0` ($7/mo) is the cheapest IPv4-capable Linux bundle with ≥ 1 GB RAM.

## Prerequisites

- AWS CLI configured with profile `rewind-terraform-apply`
- Local Node.js 20+ and `npm`
- Local `.env.local` (gitignored, chmod 600) containing `OPENAI_API_KEY` (required for live AI; skip `set-key.sh` if running scripted demo mode only)

## Deploy: 4 Commands in Order

Run from the repository root:

```bash
# 1. Provision AWS Lightsail resources (idempotent)
./deploy/create.sh

# 2. Install Node 22 LTS, Caddy, systemd unit, and HTTPS Caddyfile on the instance
#    Optional: pass a custom domain that points to the static IP, e.g. ./deploy/bootstrap.sh carelabel.example.com
./deploy/bootstrap.sh

# 3. Push OPENAI_API_KEY from local .env.local into /etc/care-label.env over SSH stdin
./deploy/set-key.sh

# 4. Build locally, run secret-scan.sh, rsync app, install prod deps, restart, and curl health checks
./deploy/ship.sh
```

### What Each Command Does

1. **`./deploy/create.sh`** — Idempotently creates `yih-care-label-key` (saves PEM to gitignored `deploy/.ssh/yih-care-label-key.pem` mode `600`), creates Ubuntu 24.04 `micro_3_0` instance `yih-care-label` in `ap-southeast-1a`, allocates and attaches static IP `yih-care-label-ip`, opens TCP ports `22`, `80`, `443` on `yih-care-label` only, and writes non-secret names/ARNs/IP/bundle/date to `deploy/RESOURCES.md`.
2. **`./deploy/bootstrap.sh [domain]`** — Connects via SSH and installs Node.js 22 LTS (NodeSource) and Caddy (official apt repo), creates system user `carelabel` and `/opt/care-label`, creates root-owned mode-`600` `/etc/care-label.env`, installs and enables `care-label.service` (`PORT=8787`, `Restart=always`), and configures Caddy with `encode zstd gzip` + `reverse_proxy 127.0.0.1:8787` + automatic HTTPS for `<static-ip-with-dashes>.sslip.io` (or your custom `[domain]`).
3. **`./deploy/set-key.sh`** — Reads `OPENAI_API_KEY` from local `.env.local` and streams it over SSH stdin into root-only `/etc/care-label.env` (mode `600`, atomic `mv`) without ever placing it on a command line or echoing it, then restarts `care-label.service` if the app is already deployed.
4. **`./deploy/ship.sh [domain]`** — Runs `npm ci && npm run build` locally, runs `scripts/secret-scan.sh` (aborts on any finding), rsyncs `dist/`, `server/`, `package.json`, and `package-lock.json` (never `.env*`), runs `npm ci --omit=dev` as `carelabel`, restarts `care-label.service`, and verifies `GET https://<domain>/` and `GET https://<domain>/api/health`.

For subsequent code deploys, re-run only `./deploy/ship.sh`. For key rotation, update `.env.local` and re-run `./deploy/set-key.sh`.

## Teardown (Touches ONLY `yih-care-label*` Resources)

Run these commands explicitly to remove only Care Label resources without touching anything else in the AWS account:

```bash
export AWS_PROFILE=rewind-terraform-apply
export AWS_REGION=ap-southeast-1

# 1. Detach and release the static IP (yih-care-label-ip ONLY)
AWS_PROFILE=rewind-terraform-apply aws lightsail detach-static-ip \
  --region ap-southeast-1 \
  --static-ip-name yih-care-label-ip

AWS_PROFILE=rewind-terraform-apply aws lightsail release-static-ip \
  --region ap-southeast-1 \
  --static-ip-name yih-care-label-ip

# 2. Delete the instance (yih-care-label ONLY)
AWS_PROFILE=rewind-terraform-apply aws lightsail delete-instance \
  --region ap-southeast-1 \
  --instance-name yih-care-label

# 3. Delete the dedicated key pair (yih-care-label-key ONLY)
AWS_PROFILE=rewind-terraform-apply aws lightsail delete-key-pair \
  --region ap-southeast-1 \
  --key-pair-name yih-care-label-key

# 4. Remove local private key copy
rm -rf deploy/.ssh
```
