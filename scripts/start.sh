#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "缺少 .env，请先 cp .env.example .env 并设置 APP_SECRET" >&2
  exit 1
fi

exec node --env-file-if-exists=.env src/server.js
