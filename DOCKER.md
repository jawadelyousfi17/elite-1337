# Self-hosting with Docker (optional)

Production runs on **Vercel + Neon**. Nothing here is needed for that. Use this only to run everything on one machine of your own.

`docker-compose.yml` starts four containers:

| Service | Image | Role |
|---|---|---|
| `app` | built from `Dockerfile` | Next.js standalone server on port 3000 (internal only) |
| `postgres` | `postgres:17-alpine` | Database for feedback and experiments (internal only) |
| `neon-proxy` | `ghcr.io/timowilhelm/local-neon-http-proxy` | Lets the app's Neon HTTP driver talk to plain Postgres |
| `caddy` | `caddy:2-alpine` | Reverse proxy on ports 80/443 with automatic HTTPS |

Why the proxy: the app uses Neon's HTTP driver (`src/lib/db.ts`), which can't open a normal Postgres connection. The proxy speaks Neon's HTTP protocol in front of Postgres. Compose gives it the network alias `db.localtest.me` and sets `DATABASE_HTTP_ENDPOINT` so the driver uses it. Tables are created by the app on first use.

## Run it

You need Docker with the Compose plugin. If `docker compose version` says `unknown flag` or `not a docker command`, install it first: on Ubuntu/Debian `sudo apt install docker-compose-plugin` (from Docker's apt repository), or reinstall Docker with `curl -fsSL https://get.docker.com | sh`.

```sh
cp .env.docker.example .env.docker      # gitignored; fill in every value
docker compose --env-file .env.docker up -d --build
docker compose --env-file .env.docker logs -f app
```

Or with the `Makefile` shortcuts: `make env`, fill in `.env.docker`, then `make up` and `make logs`. Run `make` to list them all (`down`, `update`, `backup`, `restore FILE=...`, `psql`, `logs-caddy`, `clean`...). `make backup` writes to `backups/` (gitignored).

- `DOMAIN` is the bare domain (`example.com`). Both it and `www.DOMAIN` must point at the machine (DNS A records) for Caddy to get Let's Encrypt certificates. `www.DOMAIN` is the main address; the bare domain redirects to it. Use `localhost` to try it locally (Caddy issues a local certificate; your browser will warn).
- `SITE_URL` is the public URL, `https://www.DOMAIN`. Register `SITE_URL/api/auth/callback/42` as a redirect URI in your 42 application.
- Use a **separate 42 application** from production: the 1,200 requests/hour budget is per application.
- Ports 80/443 can be changed with `HTTP_PORT` / `HTTPS_PORT`.

## Data and updates

- Postgres data lives in the `pgdata` volume, the app's data cache (rankings, stats) in `next-cache`, certificates in `caddy-data`. A restart keeps all three, so the rankings are not downloaded again.
- Update: `./scripts/deploy-docker.sh` (pulls main, rebuilds, keeps the old app serving during the build). Or deploy on every push, below.
- Back up the database: `docker compose --env-file .env.docker exec postgres pg_dump -U elite elite > backup.sql`.
- Remove everything, including data: `docker compose --env-file .env.docker down -v`.

## Deploy on every push (optional)

`.github/workflows/deploy-vps.yml` runs after each push to `main` and SSHes into the server, which runs `scripts/deploy-docker.sh`. Without the secrets below it skips itself.

1. Make a key just for deploys and pin it to the script, so it can do nothing else. On the server:
   ```sh
   ssh-keygen -t ed25519 -N "" -C github-deploy -f deploy_key
   echo "command=\"$HOME/elite-1337/scripts/deploy-docker.sh\",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding $(cat deploy_key.pub)" >> ~/.ssh/authorized_keys
   ```
2. In GitHub → Settings → Secrets and variables → Actions, add `VPS_HOST` (server IP), `VPS_USER` (`ubuntu`), `VPS_SSH_KEY` (contents of `deploy_key`) and `VPS_KNOWN_HOSTS` (output of `ssh-keyscan -t ed25519 <server IP>`). Then delete `deploy_key` from the server.
3. Port 22 must be reachable from GitHub. Run it by hand from the Actions tab (Run workflow) to test.
