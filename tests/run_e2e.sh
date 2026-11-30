#!/usr/bin/env bash
set -euo pipefail
cd /workspace/jebkhata
python3 -m http.server 8765 --bind 127.0.0.1 >/tmp/jeb-http.log 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true' EXIT
for i in 1 2 3 4 5 6 7 8 9 10; do
  curl -sf http://127.0.0.1:8765/tests/runner.html >/dev/null && break
  sleep 0.2
done
# dump the test page after scripts run
google-chrome --headless=new --disable-gpu --no-sandbox --virtual-time-budget=20000 \
  --dump-dom "http://127.0.0.1:8765/tests/runner.html" > /tmp/jeb-e2e.html 2>/tmp/jeb-e2e-chrome.log
python3 - << 'PY'
from pathlib import Path
html = Path('/tmp/jeb-e2e.html').read_text(errors='replace')
# title and pre
import re
title = re.search(r'<title>([^<]*)</title>', html, re.I)
pre = re.search(r'<pre id="out">([\s\S]*?)</pre>', html)
print('TITLE', title.group(1) if title else '?')
print(pre.group(1) if pre else html[-2000:])
if not title or title.group(1).strip() != 'PASS':
    raise SystemExit(1)
print('E2E_OK')
PY
