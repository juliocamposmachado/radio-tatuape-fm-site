#!/usr/bin/env bash
# Publica o preview da branch musinho em /musinho/ no gh-pages.
# Produção (raiz do gh-pages) não é tocada: só a subpasta musinho/.
# Uso: bash scripts/publicar-preview-musinho.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if [ "$BRANCH" != "musinho" ]; then
  echo "ERRO: rode a partir da branch musinho (atual: $BRANCH)" >&2
  exit 1
fi
GHPAGES="${GHPAGES_DIR:-$HOME/workspace/site-edits/ghpages}"
npx vite build --base=/radio-tatuape-fm-site/musinho/
mkdir -p "$GHPAGES/musinho"
rsync -a --delete dist/ "$GHPAGES/musinho/"
cp "$GHPAGES/musinho/index.html" "$GHPAGES/musinho/404.html"
cd "$GHPAGES"
git add musinho
if git diff --cached --quiet; then
  echo "Preview já estava igual; nada a publicar."
else
  git commit -m "Preview laboratorio do Musinho (branch musinho)"
  git push origin gh-pages
fi
echo "Preview: https://juliocamposmachado.github.io/radio-tatuape-fm-site/musinho/"
