#!/bin/sh
# Updates a Docker self-hosted server to the latest main (see DOCKER.md). Run by the "Deploy to VPS" workflow over SSH.
set -eu
cd "$(dirname "$0")/.."

if docker compose version >/dev/null 2>&1; then COMPOSE="docker compose"; else COMPOSE="docker-compose"; fi

git fetch --quiet origin main
OLD=$(git rev-parse HEAD)
git merge --ff-only --quiet origin/main
echo "Deploying $(git log --oneline -1)"

# The old app keeps serving while the new image builds; only the swap at the end restarts it. An unchanged image is a no-op.
$COMPOSE --env-file .env.docker up -d --build --remove-orphans
# Old images pile up after each build; the disk is small.
docker image prune -f >/dev/null
if ! git diff --quiet "$OLD" HEAD -- docker/Caddyfile; then
  $COMPOSE --env-file .env.docker exec -T caddy caddy reload --config /etc/caddy/Caddyfile
fi
$COMPOSE --env-file .env.docker ps
