# Care Label: deploy

[**Live app ↗**](https://care-label.18-139-127-128.sslip.io/) · [**Hackathon projects ↗**](https://18-139-127-128.sslip.io/arcade/#projects)

## Shared hosting

The three apps share the Singapore Lightsail server that hosts the arcade. Caddy routes each HTTPS hostname to a separate Node service.

| App | Live app | Check |
| --- | --- | --- |
| Care Label | [Open](https://care-label.18-139-127-128.sslip.io/) | [API health](https://care-label.18-139-127-128.sslip.io/api/health) |
| Plus-One | [Open](https://plus-one.18-139-127-128.sslip.io/) | [Health](https://plus-one.18-139-127-128.sslip.io/healthz) |
| Hi-Lite | [Open](https://hi-lite.18-139-127-128.sslip.io/) | [Printable card](https://hi-lite.18-139-127-128.sslip.io/card.html) |

## Earlier deployment scripts

The original scripts and resource inventory in this directory refer to the retired YIH host. Keep them for historical reference. Use the local development instructions in the [project README](../README.md) to run this project.
