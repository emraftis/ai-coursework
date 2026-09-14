#!/usr/bin/env bash
#
# Starts the Banking Transactions API.
#
#   ./demo/run.sh          # start on port 3000
#   PORT=4000 ./demo/run.sh
#
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js is not installed. Install Node 18 or newer and try again." >&2
  exit 1
fi

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$NODE_MAJOR" -lt 18 ]; then
  echo "Error: Node 18 or newer is required (found $(node -v))." >&2
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "Installing dependencies..."
  npm install
fi

echo "Starting the Banking Transactions API on port ${PORT:-3000}..."
echo "Press Ctrl-C to stop."
echo
exec npm start
