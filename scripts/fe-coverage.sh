#!/bin/sh
# Frontend coverage gate for the AI eval center (docs/ai-eval). Run by the
# p2m-frontend agent's verification gate after each loop iteration; a non-zero
# exit sends the "MISSING" lines back to the agent as the next round's feedback.
# It is a static proxy (routes, API calls, page files, self-check), not proof
# of behaviour: the human 前端点验 gate still checks what the pages do.
# Usage: sh fe-coverage.sh [workspace]   (default $AGENTFLOW_WORKSPACE or /workspace)
WS="${1:-${AGENTFLOW_WORKSPACE:-/workspace}}"
REPO="$(dirname "$(ls -d "$WS"/*/.git 2>/dev/null | head -1)")"
FE="$REPO/frontend"
SRC="$FE/src"
REPORT="$WS/frontend-report.md"
missing=0
miss() { echo "MISSING $*"; missing=$((missing + 1)); }

echo "[fe-coverage] start ws=$WS repo=$REPO"
[ -d "$SRC" ] || { echo "[fe-coverage] FAIL frontend/src not found"; exit 1; }

# 1. Build and type check must pass.
if (cd "$FE" && npm test >/tmp/fe-coverage-npm.log 2>&1); then
  echo "[fe-coverage] npm test exit=0"
else
  miss "npm test 失败（vue-tsc 或 vite build），日志末尾：$(tail -5 /tmp/fe-coverage-npm.log | tr '\n' ' ')"
fi

# 2. Page structure from design.md §4.2: each module has its own pages.
for d in overview datasets metrics tasks reports; do
  n=$(find "$SRC/pages/$d" -name '*.vue' 2>/dev/null | wc -l)
  [ "$n" -gt 0 ] || miss "页面目录 frontend/src/pages/$d/ 下没有 .vue（按 design.md 4.2 拆页面，不要全放 App.vue）"
done

# 3. Routes and API calls every acceptance criterion needs (spec AC-4..AC-15).
need() { grep -rqF -- "$1" "$SRC" || miss "$2（源码里找不到 \`$1\`）"; }
need "datasets/new"        "AC-4 数据集新建页路由 #/datasets/new"
need "/datasets/preview"   "AC-4 上传后调用预览接口取前 10 行"
need "/datasets/template"  "AC-4 模板下载"
need "/data"               "AC-5 添加数据抽屉（追加/覆盖）调用 POST /datasets/:id/data"
need "/status"             "AC-6 指标启用/禁用调用 PATCH /metrics/:id/status"
need "task-new-health"     "AC-7 健康度任务新建页路由"
need "task-new-custom"     "AC-8 自定义任务新建页路由（两步）"
need "/traces/count"       "AC-8 Trace 日期范围样本数检查"
need "/versions/compare"   "AC-9 任务版本对比"
need "/rollback"           "AC-9 版本回滚"
need "/stop"               "AC-9/AC-14 停止运行"
need "reports/compare"     "AC-12 报告对比页路由与接口"
need "/eval-metrics"       "指标接口路径 /api/v1/eval-metrics（docs/specs/api.md）"
# /api/v1/metrics is dropped by browser content blockers (net::ERR_BLOCKED_BY_CONTENT_BLOCKER).
if grep -rqE "api/v1/metrics|['\"\`]/metrics(['\"\`/?]|$)" "$SRC"; then
  miss "前端仍调用旧指标接口 /api/v1/metrics（会被浏览器内容拦截丢弃），全部改为 /api/v1/eval-metrics：$(grep -rnoE "api/v1/metrics|['\"\`]/metrics(['\"\`/?]|$)" "$SRC" | head -3 | tr '\n' ' ')"
fi
need "echarts"             "AC-3 概览趋势/失败分布图表"
need "%PDF"                "AC-11 浏览器端生成 PDF（沿用原型 canvas 方案）"

# 4. The agent's own self-check must not list unmet criteria.
if [ ! -f "$REPORT" ]; then
  miss "缺少 frontend-report.md"
elif grep -q "不满足" "$REPORT"; then
  miss "frontend-report.md 自检仍有「不满足」：$(grep -m3 "不满足" "$REPORT" | tr '\n' ' ')"
fi

if [ "$missing" -gt 0 ]; then
  echo "[fe-coverage] FAIL missing=$missing"
  exit 1
fi
echo "[fe-coverage] PASS"
