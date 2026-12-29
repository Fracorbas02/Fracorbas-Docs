#!/usr/bin/env bash
set -euo pipefail

DOCS_REPO=$(dirname "$(dirname "$(realpath "${BASH_SOURCE[0]}")")")
WORKSPACE=$(dirname "$DOCS_REPO")
PORTFOLIO_REPO="$WORKSPACE/portfolio"
GOPHER_REPO="$WORKSPACE/gopher"

for tool in node npm python3 git; do
  if ! command -v "$tool" >/dev/null 2>&1; then
    printf 'Outil requis introuvable : %s\n' "$tool" >&2
    exit 1
  fi
done

for repo in "$PORTFOLIO_REPO" "$GOPHER_REPO"; do
  if [[ ! -d "$repo/.git" ]]; then
    printf 'Dépôt voisin introuvable : %s\n' "$repo" >&2
    printf 'Attendu : Fracorbas-Docs, portfolio et gopher dans le même dossier parent.\n' >&2
    exit 1
  fi
done

npm --prefix "$DOCS_REPO" run build
node "$DOCS_REPO/tools/generate-portfolio-snapshots.mjs"
python3 "$GOPHER_REPO/tools/build.py" --docs-only

printf '\nFichiers à relire avant commit :\n'
git -C "$PORTFOLIO_REPO" status --short
git -C "$GOPHER_REPO" status --short
