#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/site/app.js"
{
  cat "$ROOT/tools/app-parts/01-core.js"
  echo
  cat "$ROOT/tools/app-parts/02-ui-main.js"
  echo
  cat "$ROOT/tools/app-parts/03-ui-pages.js"
  echo
  cat "$ROOT/tools/app-parts/04-actions.js"
  echo
  cat "$ROOT/tools/app-parts/05-v2.js"
  echo
  cat "$ROOT/tools/app-parts/06-v3.js"
} > "$OUT"
# sanity: skip-boot hook and v2 hook present
grep -q '__JEB_SKIP_BOOT' "$OUT"
grep -q '__jebV2' "$OUT"
wc -c "$OUT"
