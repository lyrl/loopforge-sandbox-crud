const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
let html = '', context;
const app = {};
Object.defineProperty(app, 'innerHTML', { get: () => html, set(value) { html = value; } });
const charts = [], listeners = new Map();
let resizeCount = 0, observed = 0, disconnected = 0;
const rootNode = { isConnected: true }, chartNodes = { trend: {}, failure: {} };
const document = {
  querySelector(selector) {
    if (selector === '#app') return app;
    if (selector === '.evaluation-overview' && html.includes('evaluation-overview')) return rootNode;
    const match = selector.match(/^\[data-overview-chart="(trend|failure)"\]$/);
    return match && html.includes(`data-overview-chart="${match[1]}"`) ? chartNodes[match[1]] : null;
  },
  querySelectorAll: () => [], addEventListener() {}, body: { appendChild() {} },
  head: { appendChild(script) {
    try { const file = script.src.replace(/^\.\//, ''); vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file }); script.onload(); }
    catch (error) { script.onerror(error); }
  } },
  createElement: () => ({ classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, remove() {}, appendChild() {}, closest() { return null; } })
};
const window = { document, location: { hash: '#overview' }, addEventListener(type, fn) { listeners.set(type, fn); }, removeEventListener(type) { listeners.delete(type); }, confirm: () => true,
  echarts: { init(node, theme, options) {
    assert.equal(options.renderer, 'svg');
    const chart = { node, disposed: false, handlers: {}, setOption(option) { this.option = option; }, on(type, fn) { this.handlers[type] = fn; }, resize() { resizeCount++; }, dispose() { this.disposed = true; }, isDisposed() { return this.disposed; } };
    charts.push(chart); return chart;
  } }
};
context = vm.createContext({ window, document, location: window.location, console, setTimeout, clearTimeout, Promise,
  setRoute: route => { window.location.hash = '#' + route; },
  ResizeObserver: class { constructor(fn) { this.callback = fn; } observe() { observed++; } disconnect() { disconnected++; } } });
for (const file of ['scripts/core/ui.js', 'scripts/core/shell.js', 'scripts/core/runtime.js']) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
const run = code => vm.runInContext(code, context);
const snapshot = code => JSON.parse(JSON.stringify(run(code)));
async function render(route) {
  if (route) window.location.hash = '#' + route;
  await window.EvalRuntime.render(); await Promise.resolve();
  assert.ok(!html.includes('页面加载失败'), route || window.location.hash);
}
(async () => {
  await render('overview');
  const data = window.EvalOverviewData, page = window.EvalOverview, chartApi = window.EvalOverviewCharts;
  const model = data.build();
  assert.ok(model.counts.total > 10 && model.counts.failed > 0 && model.counts.running > 0, 'Recent mock runs must make operational scenarios reviewable');
  for (const value of ['统计时间', '发起运行', '执行成功率', '运行趋势', '失败运行分布', '运行记录']) assert.ok(html.includes(value), value);
  assert.ok(!html.includes('>刷新</button>') && !html.includes('>新建评测任务</button>') && !html.includes('当前待处理任务'));
  assert.ok(!html.includes('北京时间') && !html.includes('按运行开始时间统计') && !html.includes('overview-scope'));
  assert.ok(!html.includes('点击查看运行记录') && !html.includes('按所属任务 · 最多展示 5 项') && !html.includes('与上方统计时间、评测类型一致'));
  for (const value of ['较昨日', '智能体健康度情况', '亚健康', '累计评测任务', 'multi-line-chart']) assert.ok(!html.includes(value), `Removed ungrounded content: ${value}`);
  const frozen = JSON.stringify(snapshot('taskRecords'));
  const option = chartApi.trendOption(model);
  assert.equal(option.series.reduce((sum, series) => sum + series.data.reduce((a, b) => a + b, 0), 0), model.counts.total);
  assert.equal(option.series[1].data.reduce((a, b) => a + b, 0), model.counts.failed);
  assert.equal(chartApi.failureOption(model).series[0].data.reduce((a, b) => a + b, 0), model.failureGroups.slice(0, 5).reduce((a, b) => a + b.count, 0));
  assert.equal(charts.filter(chart => !chart.disposed).length, 2);
  listeners.get('resize')(); assert.ok(resizeCount >= 2 && observed > 0);
  const bucket = model.trend.find(item => item.total > 0);
  page.drill({ bucket: bucket.key, status: '已失败' }); await render();
  assert.ok(html.includes('清除筛选'));
  assert.equal(charts.filter(chart => !chart.disposed).length, 2, 'Redraw disposes old chart instances');
  page.type('health'); page.query(); await render();
  assert.ok(html.includes('所选时间内暂无运行'), 'No recent health runs must not turn into fabricated chart data');
  assert.equal(charts.filter(chart => !chart.disposed).length, 0);
  page.reset(); await render();
  assert.equal(charts.filter(chart => !chart.disposed).length, 2);
  assert.ok(disconnected > 0);
  await render('overview');
  const completed = data.build().cohort.find(item => item.hasReport);
  const failed = data.build().cohort.find(item => item.run.status === '已失败');
  page.openRun(failed.run.runId); await render();
  assert.equal(window.location.hash, '#task-detail');
  assert.equal(window.EvalState.selectedRunId, failed.run.runId);
  assert.equal(window.EvalState.taskDetailTab, 'runs');
  await render('overview'); page.openReport(completed.run.runId); await render();
  assert.equal(window.location.hash, '#report-detail');
  assert.ok(html.includes('返回评测概览'));
  window.EvalReports.back(); await render();
  assert.equal(window.location.hash, '#overview');
  assert.equal(JSON.stringify(snapshot('taskRecords')), frozen, 'Filters, charts and navigation must not modify tasks/reports');
  const all = snapshot('taskRecords');
  all.forEach(task => {
    assert.ok(task.runHistory.filter(run => run.status === '运行中').length <= 1);
    if (task.runHistory.length) assert.equal(task.state[0], task.runHistory.slice().sort((a,b) => b.createdAt.localeCompare(a.createdAt))[0].status);
  });
  assert.equal(all.filter(task => task.taskType === 'health' && task.objectId === 'OBJ-AGENT-001').length, 1);
  const originalAppend = document.head.appendChild;
  const originalEngine = window.echarts;
  delete window.echarts;
  document.head.appendChild = script => script.src.includes('/vendor/') ? script.onerror() : originalAppend(script);
  await render('overview'); await Promise.resolve(); await Promise.resolve();
  assert.ok(chartNodes.trend.innerHTML.includes('重新加载'));
  assert.ok(html.includes('执行成功率') && !html.includes('页面加载失败'), 'A chart-load failure cannot block the overview');
  window.echarts = originalEngine;
  await chartApi.retry();
  assert.equal(charts.filter(chart => !chart.disposed).length, 2, 'Retry must recover charts without reloading data');
  delete window.echarts;
  let pendingScript;
  document.head.appendChild = script => script.src.includes('/vendor/') ? (pendingScript = script) : originalAppend(script);
  await render('overview');
  assert.ok(pendingScript);
  await render('tasks');
  window.echarts = originalEngine; pendingScript.onload();
  await Promise.resolve(); await Promise.resolve();
  assert.equal(charts.filter(chart => !chart.disposed).length, 0, 'Late library loading after navigation must not create detached charts');
  document.head.appendChild = originalAppend;
  // Exercise the actual bundled ECharts renderer, independently of DOM stubs.
  const echarts = require('../scripts/vendor/echarts/echarts.min.js');
  echarts.setPlatformAPI({ measureText(text) { return { width: Array.from(text).reduce((width, char) => width + (char.charCodeAt(0) > 255 ? 12 : 7), 0) }; } });
  for (const [name, option] of [['trend', chartApi.trendOption(model)], ['failure', chartApi.failureOption(model)]]) {
    const chart = echarts.init(null, null, { renderer: 'svg', ssr: true, width: name === 'trend' ? 850 : 520, height: 280 });
    chart.setOption({ ...option, animation: false });
    const svg = chart.renderToSVGString();
    assert.ok(svg.startsWith('<svg') && svg.includes('<path'));
    if (process.env.OVERVIEW_CHART_QA_DIR) fs.writeFileSync(path.join(process.env.OVERVIEW_CHART_QA_DIR, name + '.svg'), svg);
    chart.dispose();
  }
  console.log('PASS: overview routing, meaningful shared mocks, reconciled ECharts data/real SVG output, filter/navigation loops and chart disposal');
})().catch(error => { console.error(error); process.exitCode = 1; });
