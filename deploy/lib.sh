# Shared by the deploy scripts. Sourced, not run.
set -euo pipefail

# Repository root, wherever the script was called from.
cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ ! -f .env.production ]; then
  echo "Missing .env.production — copy .env.production.example and fill it in." >&2
  exit 1
fi

# COMPOSE_PROJECT_NAME can be overridden to run a second, throwaway stack.
dc() {
  docker compose -f docker-compose.prod.yml --env-file .env.production "$@"
}
