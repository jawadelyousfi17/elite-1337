# Shortcuts for the optional Docker self-hosting (see DOCKER.md). Production runs on Vercel.
ENV_FILE ?= .env.docker
# Compose v2 plugin ("docker compose"), else the standalone "docker-compose" binary.
COMPOSE_BIN := $(shell docker compose version >/dev/null 2>&1 && echo "docker compose" || (command -v docker-compose >/dev/null 2>&1 && echo docker-compose))
COMPOSE = $(if $(COMPOSE_BIN),$(COMPOSE_BIN),$(error Docker Compose is not installed. See DOCKER.md)) --env-file $(ENV_FILE)

.DEFAULT_GOAL := help
.PHONY: help env check-env up down restart build logs logs-caddy ps update backup restore psql shell clean

help: ## Show this list
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'

env: ## Create .env.docker from the template
	@test -f $(ENV_FILE) && echo "$(ENV_FILE) already exists" || (cp .env.docker.example $(ENV_FILE) && echo "Created $(ENV_FILE): fill in every value")

check-env:
	@test -f $(ENV_FILE) || (echo "Missing $(ENV_FILE). Run: make env" && exit 1)

up: check-env ## Build and start everything
	$(COMPOSE) up -d --build

down: check-env ## Stop everything (keeps the data)
	$(COMPOSE) down

restart: check-env ## Restart the containers without rebuilding
	$(COMPOSE) restart

build: check-env ## Rebuild the app image without starting it
	$(COMPOSE) build app

logs: check-env ## Follow the app logs
	$(COMPOSE) logs -f app

logs-caddy: check-env ## Follow the Caddy logs (HTTPS certificates)
	$(COMPOSE) logs -f caddy

ps: check-env ## Show container status
	$(COMPOSE) ps

update: check-env ## Pull the latest code, rebuild and restart
	git pull
	$(COMPOSE) up -d --build

backup: check-env ## Dump the database to backups/<date>.sql
	@mkdir -p backups
	$(COMPOSE) exec -T postgres pg_dump -U elite elite > backups/$$(date +%Y%m%d-%H%M%S).sql
	@ls -t backups/*.sql | head -1

restore: check-env ## Restore a dump: make restore FILE=backups/x.sql
	@test -n "$(FILE)" || (echo "Usage: make restore FILE=backups/x.sql" && exit 1)
	$(COMPOSE) exec -T postgres psql -U elite elite < $(FILE)

psql: check-env ## Open a SQL prompt in the database
	$(COMPOSE) exec postgres psql -U elite elite

shell: check-env ## Open a shell in the app container
	$(COMPOSE) exec app sh

clean: check-env ## Stop and DELETE all data (database, cache, certificates)
	@printf "This deletes the database, the cache and the certificates. Type yes to continue: " && read ans && [ "$$ans" = yes ]
	$(COMPOSE) down -v
