# Local infrastructure

`docker-compose.yml` runs only the stateful/support services needed in development:

- PostgreSQL on `127.0.0.1:5432` (override with `POSTGRES_HOST_PORT`).
- Mailpit SMTP on `127.0.0.1:1025` and inbox UI on `127.0.0.1:8025` (override with `MAILPIT_SMTP_HOST_PORT` and `MAILPIT_WEB_HOST_PORT`).

Start the full app with `py scripts/dev.py` from the repository root. That launcher runs migrations/seeding and starts the API and web servers on the host. Normal `docker compose down` preserves the `pgdata` volume; `docker compose down -v` deletes it.
