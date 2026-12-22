#!/usr/bin/env bash
# One-shot deploy on a fresh VPS with Docker + Compose installed.
set -euo pipefail
cd "$(dirname "$0")"
IMAGE=evoapicloud/evolution-api:v2.3.8

if [ ! -f .env ]; then
  cp .env.example .env
  sed -i "s|^AUTHENTICATION_API_KEY=.*|AUTHENTICATION_API_KEY=$(openssl rand -hex 24)|; s|^POSTGRES_PASSWORD=.*|POSTGRES_PASSWORD=$(openssl rand -hex 16)|" .env
  echo ">> Created .env with random secrets. Edit SERVER_URL in .env, then re-run ./deploy.sh"
  exit 0
fi

docker pull "$IMAGE"
docker run --rm --entrypoint node -v "$PWD:/out" "$IMAGE" /out/patch.js
docker compose up -d
echo ">> Up. Test:  curl -H 'apikey: <your key>' http://127.0.0.1:8080/instance/fetchInstances"
