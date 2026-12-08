# Care Label — AWS Lightsail Resources

Recorded by `deploy/create.sh` on 2026-12-08T13:29:04Z. No secrets are stored in this file.

- **AWS Profile:** `rewind-terraform-apply`
- **Region / AZ:** `ap-southeast-1` / `ap-southeast-1a`
- **Project tag:** `project=yih-2026`
- **Public IP (instance, not static):** `18.143.177.0`
- **Default HTTPS domain:** `https://18-143-177-0.sslip.io`
- **Bundle:** `micro_3_0` ($7.00/month, 1 GB RAM, 2 vCPU, 40 GB SSD, 1 public IPv4)
- **Blueprint:** `ubuntu_24_04`
- **Open ports:** TCP 22, 80, 443

| Resource Type | Name | ARN | Notes |
|---|---|---|---|
| Instance | `yih-care-label` | `arn:aws:lightsail:ap-southeast-1:<account>:Instance/48dd7208-b599-49f1-9a07-318da4cec588` | Tagged `project=yih-2026` |
| Static IP | `yih-care-label-ip` | `none (static IP quota reached; using instance public IP)` | Attached to `yih-care-label` (`18.143.177.0`); Lightsail StaticIps do not support tags |
| Key Pair | `yih-care-label-key` | `arn:aws:lightsail:ap-southeast-1:<account>:KeyPair/0fec15c3-7017-4118-9d03-89f9acc7c63b` | Tagged `project=yih-2026`; private key stored locally in gitignored `deploy/.ssh/` |
