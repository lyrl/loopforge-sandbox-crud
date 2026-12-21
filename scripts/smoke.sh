#!/usr/bin/env bash
# Front-end smoke check: real backend + built frontend + headless browser.
# Exit 0 only when the list page shows data that came from /api/v1.
# Usage: SMOKE_ROOT=<repo root> bash smoke.sh   (defaults to this script's repo)
# SMOKE_KEEP=1 leaves backend and preview running afterwards, for a human to open
# through the platform dev-server proxy /devpreview/<run>/<web port>/.
# Exit codes: 0 pass, 1 product check failed, 2 environment could not be prepared.
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${SMOKE_ROOT:-$(cd "$HERE/.." && pwd)}"
OUT="${SMOKE_OUT:-$ROOT/smoke-output}"
API_PORT="${SMOKE_API_PORT:-3000}"
WEB_PORT="${SMOKE_WEB_PORT:-4173}"
KEEP="${SMOKE_KEEP:-0}"
mkdir -p "$OUT"
log() { echo "[smoke] $(date -u +%H:%M:%S) $*"; }
started=""
cleanup() { [ "$KEEP" = 1 ] || { [ -n "$started" ] && kill $started 2>/dev/null; }; }
trap cleanup EXIT

wait_http() { # url seconds
  for _ in $(seq 1 "$2"); do curl -s -o /dev/null "$1" && return 0; sleep 1; done
  return 1
}
# Earlier rounds may have left servers running old code: stop whatever holds the port.
free_port() {
  local pids
  pids="$(lsof -ti "tcp:$1" -sTCP:LISTEN 2>/dev/null || fuser "$1/tcp" 2>/dev/null || true)"
  [ -n "$pids" ] && { log "stopping old listener on $1: $pids"; kill $pids 2>/dev/null; sleep 1; }
  return 0
}

log "start root=$ROOT out=$OUT api_port=$API_PORT web_port=$WEB_PORT keep=$KEEP node=$(node -v 2>/dev/null)"

# 1. backend (must listen on $PORT)
cd "$ROOT/backend" || { log "FAIL backend/ missing"; exit 1; }
[ -d node_modules ] || npm ci --no-audit --no-fund >"$OUT/backend-install.log" 2>&1 \
  || { log "FAIL backend npm ci"; tail -20 "$OUT/backend-install.log"; exit 1; }
free_port "$API_PORT"
PORT="$API_PORT" nohup npm start >"$OUT/backend.log" 2>&1 &
started="$started $!"
wait_http "http://127.0.0.1:$API_PORT/" 30 \
  || { log "FAIL backend not listening on $API_PORT after 30s (backend must read PORT)"; tail -20 "$OUT/backend.log"; exit 1; }
log "backend up"

# 2. frontend build + vite preview (vite preview must proxy /api to the backend)
cd "$ROOT/frontend" || { log "FAIL frontend/ missing"; exit 1; }
[ -d node_modules ] || npm ci --no-audit --no-fund >"$OUT/frontend-install.log" 2>&1 \
  || { log "FAIL frontend npm ci"; tail -20 "$OUT/frontend-install.log"; exit 1; }
npm run build >"$OUT/frontend-build.log" 2>&1 \
  || { log "FAIL frontend build"; tail -30 "$OUT/frontend-build.log"; exit 1; }
free_port "$WEB_PORT"
nohup npx vite preview --host 0.0.0.0 --port "$WEB_PORT" --strictPort >"$OUT/preview.log" 2>&1 &
started="$started $!"
wait_http "http://127.0.0.1:$WEB_PORT/" 30 \
  || { log "FAIL vite preview not up on $WEB_PORT"; tail -20 "$OUT/preview.log"; exit 1; }
log "frontend preview up"

# 3. headless browser (installed outside the repo so the product's deps stay untouched)
PW="${SMOKE_PW_DIR:-/tmp/lf-smoke-pw}"
if [ ! -d "$PW/node_modules/playwright" ]; then
  log "installing playwright into $PW"
  mkdir -p "$PW" && npm i --prefix "$PW" --no-audit --no-fund playwright@1.49.1 >"$OUT/pw-install.log" 2>&1 \
    || { log "ENV playwright npm install failed"; tail -20 "$OUT/pw-install.log"; exit 2; }
fi
if [ -z "${SMOKE_CHROMIUM:-}${AGENTFLOW_CHROMIUM:-}" ]; then
  (cd "$PW" && npx playwright install chromium >>"$OUT/pw-install.log" 2>&1) \
    || { log "ENV playwright chromium download failed"; tail -20 "$OUT/pw-install.log"; exit 2; }
fi
NODE_PATH="$PW/node_modules" node "$HERE/smoke.mjs" "http://127.0.0.1:$WEB_PORT/" "$OUT"
rc=$?

# 4. where a human can open the live page
link="(set AGENTFLOW_PUBLIC_URL and AGENTFLOW_RUN_ID to print the link)"
[ -n "${AGENTFLOW_RUN_ID:-}" ] && link="${AGENTFLOW_PUBLIC_URL:-}/devpreview/${AGENTFLOW_RUN_ID}/${WEB_PORT}/"
{
  echo "# 联调预览与冒烟结果"
  echo
  echo "- 结果：$([ $rc = 0 ] && echo 通过 || echo "未通过（rc=$rc）")"
  echo "- 联调页面（真实后端，登录 LoopForge 后打开）：$link"
  echo "- 截图：smoke-output/list.png"
  echo
  echo '```json'
  cat "$OUT/smoke-result.json" 2>/dev/null || echo '{}'
  echo '```'
} >"$OUT/live-preview.md"
log "end rc=$rc link=$link"
[ "$KEEP" = 1 ] && [ $rc = 0 ] && log "servers kept running for review"
exit $rc
