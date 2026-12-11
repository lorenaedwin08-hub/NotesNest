#!/usr/bin/env bash
set -Eeuo pipefail

# Start NotesNest on macOS.
# Run from Terminal with: ./start-macos.sh

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed."
  echo "Install the current Node.js LTS release from https://nodejs.org/ and run this script again."
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm was not found. Reinstall Node.js (which includes npm), then try again."
  exit 1
fi

NODE_MAJOR="$(node -p 'Number(process.versions.node.split(".")[0])')"
if [[ "$NODE_MAJOR" -lt 20 ]]; then
  echo "NotesNest recommends Node.js 20 or newer."
  echo "Current version: $(node --version)"
  echo "Update Node.js from https://nodejs.org/ and run this script again."
  exit 1
fi

echo "Node.js: $(node --version)"
echo "npm: $(npm --version)"

if [[ ! -d "node_modules" ]]; then
  echo "Installing project dependencies..."
  npm ci
fi

if [[ ! -f ".env.local" ]]; then
  echo
  echo "Note: .env.local was not found."
  echo "Add your private Supabase and Gemini settings to .env.local if you use those services."
fi

echo
echo "Starting NotesNest at http://localhost:3000"
echo "Keep this Terminal window open while using the app."
echo "Press Ctrl+C to stop the development server."
echo

exec npm run dev
