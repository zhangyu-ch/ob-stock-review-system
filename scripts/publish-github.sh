#!/usr/bin/env bash
set -euo pipefail

REPO_NAME="${1:-ob-stock-review-system}"
VISIBILITY="${2:-private}"
DESCRIPTION="${3:-Obsidian stock research, AI review, multi-timeframe signals and daily trading review system}"

if ! command -v gh >/dev/null 2>&1; then
  echo "GitHub CLI (gh) is required: https://cli.github.com/" >&2
  exit 2
fi

gh auth status
OWNER="${GITHUB_OWNER:-$(gh api user --jq .login)}"
FULL_NAME="${OWNER}/${REPO_NAME}"

case "$VISIBILITY" in
  private|public|internal) ;;
  *) echo "Visibility must be private, public, or internal." >&2; exit 2 ;;
esac

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "Run this script from the repository root." >&2
  exit 2
fi

if [ -n "$(git status --porcelain)" ]; then
  echo "Working tree is not clean; commit or stash changes before publishing." >&2
  exit 2
fi

if gh repo view "$FULL_NAME" >/dev/null 2>&1; then
  echo "Repository already exists: $FULL_NAME"
  if ! git remote get-url origin >/dev/null 2>&1; then
    git remote add origin "https://github.com/${FULL_NAME}.git"
  fi
  git push -u origin "$(git branch --show-current)"
else
  gh repo create "$FULL_NAME" \
    "--${VISIBILITY}" \
    --description "$DESCRIPTION" \
    --source . \
    --remote origin \
    --push
fi

echo "Published: https://github.com/${FULL_NAME}"
