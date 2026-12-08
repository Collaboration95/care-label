# AWS resources: Care Label

No secrets in this file. Care Label's own instance `yih-care-label` became the shared host;
static IP `yih-care-label-ip` was never created (quota full).

## Shared host (since 2026-12-08 21:40 SGT)

All three yih apps run on one instance. AWS profile `rewind-terraform-apply`, region `ap-southeast-1`.

| Type | Name | Details |
|---|---|---|
| Lightsail instance | `yih-care-label` | `micro_3_0` (1 GB RAM, 2 vCPU, 40 GB, US$7/mo), `ubuntu_24_04`, ap-southeast-1a, tag `project=yih-2026`, firewall TCP 22/80/443. 2 GB swap. |
| Lightsail static IP | `yih-hi-lite-ip` | 54.251.104.130, **attached to `yih-care-label`** (moved from `yih-hi-lite`). Keep it: every URL depends on it. |
| Lightsail key pair | `yih-care-label-key` | the instance's launch key |

On the host: Caddy (`/etc/caddy/Caddyfile` = landing page + `import /etc/caddy/sites/*.caddy`),
landing page `/var/www/yih/index.html`, and per app `/opt/yih/<slug>`, `/etc/yih/<slug>.env` (600),
`/etc/caddy/sites/<slug>.caddy`, `yih-<slug>.service`:

| App | URL | Port | user |
|---|---|---|---|
| landing | https://54-251-104-130.sslip.io/ | (static) | caddy |
| care-label | https://care-label.54-251-104-130.sslip.io/ | 3001 | `carelabel` |
| plus-one | https://plus-one.54-251-104-130.sslip.io/ | 3002 | `plusone` |
| hi-lite | https://hi-lite.54-251-104-130.sslip.io/ | 3003 | `hilite` |

## Safe to delete after the hackathon

Still RUNNING but unused; nothing points at them. Delete only after the event:

| Type | Name | Notes |
|---|---|---|
| Lightsail instance | `yih-plus-one` | `nano_3_0`, public IP 56.10.183.89 (old plus-one URL) |
| Lightsail instance | `yih-hi-lite` | `nano_3_0`, now dynamic IP 47.128.152.13 (lost the static IP) |
| Lightsail key pairs | `yih-plus-one-key`, `yih-hi-lite-key` | Not needed by Lightsail any more; the private keys stay authorized on the shared host for deploys. |

```sh
export AWS_PROFILE=rewind-terraform-apply AWS_REGION=ap-southeast-1
aws lightsail delete-instance --instance-name yih-plus-one
aws lightsail delete-instance --instance-name yih-hi-lite
# Whole stack, only when every app is retired:
#   aws lightsail detach-static-ip --static-ip-name yih-hi-lite-ip && aws lightsail release-static-ip --static-ip-name yih-hi-lite-ip
#   aws lightsail delete-instance --instance-name yih-care-label
```
