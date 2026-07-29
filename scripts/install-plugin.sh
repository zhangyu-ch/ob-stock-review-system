#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 /path/to/ObsidianVault" >&2
  exit 2
fi
VAULT="$(cd "$1" && pwd)"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="$ROOT/apps/obsidian-plugin/release/ob-stock-review"
TARGET="$VAULT/.obsidian/plugins/ob-stock-review"

node "$ROOT/apps/obsidian-plugin/scripts/build.mjs"
node "$ROOT/apps/obsidian-plugin/scripts/package.mjs"
mkdir -p "$TARGET"
cp "$SOURCE/main.js" "$SOURCE/manifest.json" "$SOURCE/styles.css" "$SOURCE/versions.json" "$TARGET/"
echo "Installed to $TARGET"
echo "Open Obsidian → Settings → Community plugins → enable 'OB Stock Review'."
