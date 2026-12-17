#!/usr/bin/env sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)"
ESBUILD="$ROOT/node_modules/.bin/esbuild"
if [ ! -x "$ESBUILD" ]; then
  echo "esbuild not found; run npm install first" >&2
  exit 1
fi
cd "$ROOT"
"$ESBUILD" vendor/css-what/dist/index.js \
  --bundle \
  --format=cjs \
  --platform=neutral \
  --target=es2020 \
  --outfile=vendor/css-what/dist/cjs/index.cjs
