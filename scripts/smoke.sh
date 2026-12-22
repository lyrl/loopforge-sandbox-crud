#!/usr/bin/env bash
# Front-end smoke check: real backend + built frontend + headless browser.
# Exit 0 only when the list page shows data that came from /api/v1.
# Usage: SMOKE_ROOT=<repo root> bash smoke.sh   (defaults to this script's repo)
# SMOKE_KEEP=1 leaves backend and preview running afterwards, for a human to open
# through the platform dev-server proxy /devpreview/<run>/<web port>/.
# SMOKE_BACKEND_URL=<origin> checks against an already deployed backend (the dev
# environment) instead of starting one: a local forwarder on $SMOKE_API_PORT stands in
# for the backend, so the frontend's own /api proxy reaches the deployed one.
# Exit codes: 0 pass, 1 product check failed, 2 environment could not be prepared.
set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${SMOKE_ROOT:-$(cd "$HERE/.." && pwd)}"
OUT="${SMOKE_OUT:-$ROOT/smoke-output}"
API_PORT="${SMOKE_API_PORT:-3000}"
WEB_PORT="${SMOKE_WEB_PORT:-4173}"
KEEP="${SMOKE_KEEP:-0}"
BACKEND_URL="${SMOKE_BACKEND_URL:-}"
# SMOKE_PAGE: page path after the origin, e.g. "#/metrics" (default: the root page)
mkdir -p "$OUT"
log() { echo "[smoke] $(date -u +%H:%M:%S) $*"; }
started=""
cleanup() { [ "$KEEP" = 1 ] || { [ -n "$started" ] && kill $started 2>/dev/null; }; }
trap cleanup EXIT

wait_http() { # url seconds
  for _ in $(seq 1 "$2"); do curl -s -o /dev/null "$1" && return 0; sleep 1; done
  return 1
}
# Earlier rounds may have left servers running old code. The sandbox has no lsof/fuser,
# so stop them by command line, then insist the port is free.
free_port() { # port pkill-pattern
  if curl -s -o /dev/null "http://127.0.0.1:$1/"; then
    log "port $1 busy, stopping processes matching '$2'"
    pkill -f "$2" 2>/dev/null
    for _ in $(seq 1 10); do curl -s -o /dev/null "http://127.0.0.1:$1/" || return 0; sleep 1; done
    log "ENV port $1 still busy after stopping '$2'"; exit 2
  fi
}
# Headless chromium needs system libraries the sandbox image lacks. The sandbox runs as
# root without setuid/DAC capabilities, so apt must not drop privileges or use its own cache.
ensure_browser_libs() { # chromium binary
  local missing
  missing="$(ldd "$1" 2>/dev/null | grep 'not found' || true)"
  [ -z "$missing" ] && return 0
  log "chromium missing libs, installing with apt: $(echo "$missing" | awk '{print $1}' | tr '\n' ' ')"
  mkdir -p /tmp/aptc/partial
  local apt=(apt-get -o APT::Sandbox::User=root -o Dir::Cache::archives=/tmp/aptc -qq)
  { "${apt[@]}" update && DEBIAN_FRONTEND=noninteractive "${apt[@]}" install -y --no-install-recommends \
      libnss3 libnspr4 libdbus-1-3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libxcomposite1 \
      libxdamage1 libxfixes3 libxrandr2 libgbm1 libxkbcommon0 libasound2 libatspi2.0-0 \
      libpango-1.0-0 libcairo2 fonts-noto-cjk; } >"$OUT/apt.log" 2>&1
  missing="$(ldd "$1" 2>/dev/null | grep 'not found' || true)"
  [ -z "$missing" ] || { log "ENV chromium libs still missing: $missing"; tail -5 "$OUT/apt.log"; exit 2; }
}

log "start root=$ROOT out=$OUT api_port=$API_PORT web_port=$WEB_PORT keep=$KEEP node=$(node -v 2>/dev/null)"

# 1. backend (must listen on $PORT), or a forwarder to the deployed backend
if [ -n "$BACKEND_URL" ]; then
  curl -s -o /dev/null "$BACKEND_URL/" || { log "ENV deployed backend $BACKEND_URL not reachable"; exit 2; }
  free_port "$API_PORT" "node src/server.js|smoke-forwarder"
  SMOKE_FWD_TARGET="$BACKEND_URL" SMOKE_FWD_PORT="$API_PORT" nohup node "$HERE/forwarder.mjs" smoke-forwarder >"$OUT/backend.log" 2>&1 &
  started="$started $!"
  wait_http "http://127.0.0.1:$API_PORT/" 10 \
    || { log "ENV forwarder to $BACKEND_URL not up on $API_PORT"; tail -20 "$OUT/backend.log"; exit 2; }
  log "using deployed backend $BACKEND_URL via forwarder on $API_PORT"
else
  cd "$ROOT/backend" || { log "FAIL backend/ missing"; exit 1; }
  [ -d node_modules ] || npm ci --no-audit --no-fund >"$OUT/backend-install.log" 2>&1 \
    || { log "FAIL backend npm ci"; tail -20 "$OUT/backend-install.log"; exit 1; }
  free_port "$API_PORT" "node src/server.js"
  PORT="$API_PORT" nohup npm start >"$OUT/backend.log" 2>&1 &
  started="$started $!"
  wait_http "http://127.0.0.1:$API_PORT/" 30 \
    || { log "FAIL backend not listening on $API_PORT after 30s (backend must read PORT)"; tail -20 "$OUT/backend.log"; exit 1; }
  log "backend up"
fi

# 2. frontend build + vite preview (vite preview must proxy /api to the backend)
cd "$ROOT/frontend" || { log "FAIL frontend/ missing"; exit 1; }
[ -d node_modules ] || npm ci --no-audit --no-fund >"$OUT/frontend-install.log" 2>&1 \
  || { log "FAIL frontend npm ci"; tail -20 "$OUT/frontend-install.log"; exit 1; }
npm run build >"$OUT/frontend-build.log" 2>&1 \
  || { log "FAIL frontend build"; tail -30 "$OUT/frontend-build.log"; exit 1; }
free_port "$WEB_PORT" "vite preview"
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
  # Only the headless shell (~100 MB) is needed, not full Chrome.
  (cd "$PW" && npx playwright install --only-shell chromium >>"$OUT/pw-install.log" 2>&1) \
    || { log "ENV playwright chromium download failed"; tail -20 "$OUT/pw-install.log"; exit 2; }
  shell="$(ls -d "${PLAYWRIGHT_BROWSERS_PATH:-$HOME/.cache/ms-playwright}"/chromium_headless_shell-*/chrome-linux/headless_shell 2>/dev/null | tail -1)"
  [ -n "$shell" ] && ensure_browser_libs "$shell"
fi
NODE_PATH="$PW/node_modules" node "$HERE/smoke.mjs" "http://127.0.0.1:$WEB_PORT/${SMOKE_PAGE:-}" "$OUT"
rc=$?

# 4. where a human can open the live page
# The run sandbox's hostname is the run id when AGENTFLOW_RUN_ID is not exported.
run_id="${AGENTFLOW_RUN_ID:-$(hostname 2>/dev/null | grep -oE '^run-[0-9]+' || true)}"
link="(run id unknown: open /devpreview/<run id>/${WEB_PORT}/ on the LoopForge host)"
[ -n "$run_id" ] && link="${AGENTFLOW_PUBLIC_URL:-}/devpreview/${run_id}/${WEB_PORT}/"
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
