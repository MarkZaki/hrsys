# HR System hosting and domain budget

**Estimate date:** 21 November 2026  
**Budget exchange rate:** USD 1 = **EGP 54**, rounded from the Central Bank of Egypt's latest listed USD sell rate of EGP 53.7753 (17 November 2026). The card or bank settlement rate may differ.

## Recommendation

Use one **DigitalOcean Basic Droplet** in Frankfurt with **1 vCPU, 2 GiB RAM, 50 GiB SSD, and 2,000 GiB monthly transfer**. Run the production web build, Fastify API, and PostgreSQL on that server for the current small team and demo-sized dataset. This keeps the frontend, API, and database on one bill and is a reasonable starting point for a few HR users and dozens of employees. Enable **daily Droplet backups** because this app holds employee and pay data.

Register an available brand **`.com` domain** with **Cloudflare Registrar**. Cloudflare's current price is at cost, and its Registrar requires Cloudflare nameservers; Cloudflare DNS is free. Use Caddy with **Let's Encrypt** for free HTTPS certificates. Configure a transactional SMTP provider for invitations and password resets; Amazon SES is included below as a low-volume estimate.

## Cost estimate

| Item | Provider / plan | USD | EGP | Billing |
| --- | --- | ---: | ---: | --- |
| App + API + PostgreSQL host | DigitalOcean Basic Droplet, 2 GiB / 1 vCPU | $12.00 | **648** | Monthly |
| Daily server backups | DigitalOcean, 30% of Droplet price | $3.60 | **194** | Monthly |
| `.com` domain | Cloudflare Registrar, registration and renewal | $11.17 | **603** | Per year |
| DNS | Cloudflare Free | $0 | **0** | No charge |
| HTTPS certificate | Let's Encrypt | $0 | **0** | No charge |
| Outbound app email (estimate) | Amazon SES, 1,000 messages/month | $0.10 | **5** | Usage-based, monthly |

### Totals

- **Hosting with daily backups:** about **EGP 842/month**.
- **Domain renewal:** about **EGP 603/year**.
- **First year, excluding email and taxes:** about **EGP 10,712** (12 × EGP 842.40 + EGP 603.18).
- **First year with 1,000 SES emails/month:** about **EGP 10,777**. At this rate, each additional 1,000 outbound messages is about EGP 5.40.
- The first-year cost is also the approximate following-year cost at today's prices, since Cloudflare lists the same `.com` registration and renewal price. Provider prices, exchange rates, bank fees, and applicable taxes can change.

## Backup note

DigitalOcean daily backups are restorable server images. Also schedule PostgreSQL database dumps to separate storage and test a restore before storing real HR data. Cloudflare R2's Standard free tier currently includes 10 GB-month of storage, 1 million Class A operations, and 10 million Class B operations per month; a small compressed database backup set should fit at **EGP 0** while it stays within those limits. R2 backup automation is not part of the current development setup and would need to be configured.

## When to scale up

Start on the 2 GiB Droplet and monitor memory, disk, and response time. If Docker, PostgreSQL, and the API compete for memory or the number of active users grows, resize to the **4 GiB / 2 vCPU Basic Droplet ($24/month)**. With daily backups that is about **EGP 1,685/month**, before the domain and email.

This is a low-cost single-server setup, so a host outage takes the app and database offline together. The current Compose configuration is for development; production deployment still needs production secrets, firewall rules, a reverse proxy/HTTPS setup, automated database backups, and a tested restore procedure. DigitalOcean Droplets are unmanaged, so server updates and operations are the team's responsibility.

## Price sources

- [DigitalOcean Basic Droplet sizes and prices](https://www.digitalocean.com/pricing/droplets) — 2 GiB / 1 vCPU at $12/month; 4 GiB / 2 vCPU at $24/month; Frankfurt is an available region.
- [DigitalOcean backup pricing](https://docs.digitalocean.com/products/backups/details/pricing/) — daily backups cost 30% of the Droplet price.
- [Cloudflare Registrar `.com` pricing](https://pricing.registrar.cloudflare.com/?q=com) — $11.17 registration and renewal; [Registrar pricing policy](https://developers.cloudflare.com/registrar/faq/) explains at-cost pricing and its nameserver requirement.
- [Cloudflare DNS pricing](https://developers.cloudflare.com/dns/faq/) — free DNS service.
- [Let's Encrypt FAQ](https://letsencrypt.org/docs/faq/) — certificates are free.
- [Amazon SES pricing](https://aws.amazon.com/ses/pricing/) — outbound email at $0.10 per 1,000 messages with no minimum usage fee.
- [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/) — current Standard free-tier limits.
- [Central Bank of Egypt exchange rates](https://www.cbe.org.eg/en/economic-research/statistics/exchange-rates) — USD sell rate used for the EGP estimate.
