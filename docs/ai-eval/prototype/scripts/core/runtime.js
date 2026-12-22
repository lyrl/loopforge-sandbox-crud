(() => {
  const app = document.querySelector("#app");
  /* 动态模块的缓存戳：模块由本文件动态插入 <script>，index.html 里没有它们的引用，
    静态 bust-cache 管不到 → 浏览器会继续用旧文件。
     做法：每个模块按自身内容哈希取版本（MODULE_VERSIONS 由 tools/bust-cache.js 每次构建重写），
     任一模块改动只失效它自己；ASSET_VERSION 作为兜底（取 runtime.js 自身的 ?v=）。 */
  const ASSET_VERSION = (() => {
    try {
      const src = (document.currentScript && document.currentScript.src) || "";
      const m = /[?&]v=([a-f0-9]+)/.exec(src);
      return m ? m[1] : "";
    } catch (error) { return ""; }
  })();
  const MODULE_VERSIONS = {
    "./scripts/modules/analysis.js": "d3a3c1c7",
    "./scripts/modules/config-datasets.js": "da4d2fb7",
    "./scripts/modules/metrics-0821.js": "3bd1b6e6",
    "./scripts/modules/overview-charts.js": "d2d68c4d",
    "./scripts/modules/overview.js": "0df36ddb",
    "./scripts/modules/report-download.js": "f5bde07d",
    "./scripts/modules/report-evidence.js": "692e01f0",
    "./scripts/modules/report-pdf.js": "64f2e9de",
    "./scripts/modules/report-picker.js": "b6581ae7",
    "./scripts/modules/reports.js": "7fd47fd3",
    "./scripts/modules/task-basic-info.js": "c7047725",
    "./scripts/modules/task-form.js": "6e1ec3ca",
    "./scripts/modules/task-runs.js": "28610a8c",
    "./scripts/modules/task-versions.js": "bb32b3f5",
    "./scripts/modules/tasks-0821.js": "165657e0",
    "./scripts/modules/tasks.js": "b4caaafb",
    "./scripts/modules/trace-sources.js": "2111cd9c",
    "./scripts/shared/evaluation-activity.js": "f251a43b",
    "./scripts/shared/evaluation-assets.js": "c4025815",
    "./scripts/shared/overview-data.js": "9cb6056d",
    "./scripts/shared/report-comparison.js": "7d1167e9",
    "./scripts/shared/report-data.js": "7cd154e7",
    "./scripts/shared/report-samples.js": "1406e1f2",
    "./scripts/shared/version-history.js": "15ed0170"
  };
  function withVersion(src) {
    /* 版本号只为 HTTP 缓存失效服务；单元测试（vm 环境、从磁盘读文件）没有 protocol，
       不应被追加查询串，否则 path.join 会找不到文件。 */
    const overHttp = typeof location !== "undefined" && /^https?:$/.test(location.protocol || "");
    if (!overHttp) return src;
    const v = MODULE_VERSIONS[src] || ASSET_VERSION;
    if (!v) return src;
    return src + (src.indexOf("?") >= 0 ? "&" : "?") + "v=" + v;
  }
  const pages = {};
  const scriptLoads = new Map();
  let renderVersion = 0;

  const routeModules = {
    overview: ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/shared/overview-data.js", "./scripts/modules/overview-charts.js", "./scripts/modules/overview.js"],
    "trace-sources": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/trace-sources.js"],
    "trace-source-detail": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/trace-sources.js"],
    "trace-source-new": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/trace-sources.js"],
    tasks: ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/tasks-0821.js"],
    reports: ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/tasks-0821.js", "./scripts/modules/report-evidence.js", "./scripts/modules/report-pdf.js", "./scripts/modules/report-download.js", "./scripts/modules/reports.js"],
    "report-detail": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/tasks-0821.js", "./scripts/modules/report-evidence.js", "./scripts/modules/report-pdf.js", "./scripts/modules/report-download.js", "./scripts/modules/reports.js"],
    "task-new": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/task-form.js", "./scripts/modules/tasks-0821.js"],
    "task-new-health": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/task-form.js", "./scripts/modules/tasks-0821.js"],
    "task-new-custom": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/task-form.js", "./scripts/modules/tasks-0821.js"],
    "task-detail": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/task-basic-info.js", "./scripts/modules/tasks-0821.js"],
    "task-edit": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/task-form.js", "./scripts/modules/tasks-0821.js"],
    "analysis-overview": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/shared/overview-data.js", "./scripts/modules/overview-charts.js", "./scripts/modules/overview.js"],
    "analysis-compare": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/report-picker.js", "./scripts/modules/analysis.js"],
    "report-compare": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/tasks.js", "./scripts/modules/task-runs.js", "./scripts/modules/task-versions.js", "./scripts/shared/report-samples.js", "./scripts/shared/report-data.js", "./scripts/shared/evaluation-activity.js", "./scripts/shared/report-comparison.js", "./scripts/modules/report-picker.js", "./scripts/modules/analysis.js"],
    metrics: ["./scripts/shared/evaluation-assets.js", "./scripts/modules/metrics-0821.js"],
    "metric-detail": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/metrics-0821.js"],
    "metric-new": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/metrics-0821.js"],
    "metric-edit": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/metrics-0821.js"],
    datasets: ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/config-datasets.js"],
    "dataset-detail": ["./scripts/shared/evaluation-assets.js", "./scripts/shared/version-history.js", "./scripts/modules/config-datasets.js"],
    "dataset-new": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/config-datasets.js"],
    "dataset-edit": ["./scripts/shared/evaluation-assets.js", "./scripts/modules/config-datasets.js"],
  };

  function getRoutes() { return Object.keys(routeModules); }
  function currentRoute() {
    const route = location.hash.replace("#", "");
    if (route === "analysis-overview") return "overview";
    return routeModules[route] ? route : "overview";
  }
  function setRoute(route) { location.hash = route; }
  function loadScript(src) {
    if (scriptLoads.has(src)) return scriptLoads.get(src);
    const preloaded = Array.from(document.scripts || []).find((script) => script.dataset && script.dataset.evalModule === src);
    if (preloaded) {
      const promise = Promise.resolve();
      scriptLoads.set(src, promise);
      return promise;
    }
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      let settled = false;
      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        callback(value);
      };
      const timeoutId = setTimeout(() => {
        if (script.parentNode) script.parentNode.removeChild(script);
        finish(reject, new Error(`模块加载超时：${src}`));
      }, 8000);
      script.async = false;
      script.onload = () => finish(resolve);
      script.onreadystatechange = () => {
        if (script.readyState === "loaded" || script.readyState === "complete") finish(resolve);
      };
      script.onerror = () => finish(reject, new Error(`模块加载失败：${src}`));
      script.src = withVersion(src);
      document.head.appendChild(script);
    });
    scriptLoads.set(src, promise);
    promise.catch(() => scriptLoads.delete(src));
    return promise;
  }
  async function render() {
    const version = ++renderVersion;
    const route = currentRoute();
    window.EvalOverviewCharts?.dispose();
    app.innerHTML = layout(navActiveRoute(route), `<div class="content-narrow eval-page"><div class="page-loading">正在加载页面…</div></div>`);
    try {
      for (const src of routeModules[route]) await loadScript(src);
      if (version !== renderVersion) return;
      const page = pages[route];
      if (!page) throw new Error(`页面未注册：${route}`);
      app.innerHTML = layout(navActiveRoute(route), page());
      relocatePageActions();
      normalizeSectionHeadings();
      enhanceTableSemantics();
      enhanceTablePagination();
      if (route === "overview") window.EvalOverview?.mount();
      if (route === "reports") window.EvalReports?.restoreListPosition();
    } catch (error) {
      if (version !== renderVersion) return;
      app.innerHTML = layout(navActiveRoute(route), `<div class="content-narrow eval-page"><section class="eval-section"><b>页面加载失败</b><p>${error.message}</p></section></div>`);
      console.error(error);
    }
  }
  window.EvalRuntime = { register(routePages) { Object.assign(pages, routePages); }, getRoutes, render };
  window.setRoute = setRoute;
  window.EvalState = { selectedDatasetIndex: 0, selectedMetricIndex: 0, selectedTaskIndex: 0, taskDetailTab: "basic", taskRunState: "running", taskRuns: [] };
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button.hasAttribute("onclick") || button.classList.contains("wizard-step")) return;
    showToast("操作已触发");
  });
  window.addEventListener("hashchange", render);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render, { once: true });
  else render();
})();
