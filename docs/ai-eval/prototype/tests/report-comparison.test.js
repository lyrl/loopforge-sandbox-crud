const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
let html = '';
let context;
const app = {};
Object.defineProperty(app, 'innerHTML', { get: () => html, set: (value) => { html = value; } });
const document = {
  querySelector: (selector) => selector === '#app' ? app : null,
  querySelectorAll: () => [],
  addEventListener() {},
  body: { appendChild() {} },
  head: {
    appendChild(script) {
      try {
        const relative = script.src.replace(/^\.\//, '');
        vm.runInContext(fs.readFileSync(path.join(root, relative), 'utf8'), context, { filename: relative });
        script.onload();
      } catch (error) { script.onerror(error); }
    }
  },
  createElement: () => ({ classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, appendChild() {}, closest() { return null; } })
};
const window = { document, location: { hash: '' }, addEventListener() {}, confirm: () => true };
context = vm.createContext({ window, document, location: window.location, console, setTimeout, clearTimeout, Promise,
  setRoute: (route) => { window.location.hash = `#${route}`; } });
for (const file of ['scripts/core/ui.js', 'scripts/core/shell.js', 'scripts/core/runtime.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const run = (code) => vm.runInContext(code, context);
const snapshot = (code) => JSON.parse(JSON.stringify(run(code)));
async function render(route) {
  if (route) window.location.hash = `#${route}`;
  await window.EvalRuntime.render();
  assert.ok(!html.includes('页面加载失败'), `${route || window.location.hash} must load`);
}

(async () => {
  await render('reports');
  const engine = window.EvalReportComparison;
  const left = snapshot("window.EvalReportComparison.reference('RUN-HISTORY-017-COMPARE')");
  const right = snapshot("window.EvalReportComparison.reference('RUN-HISTORY-017')");
  const copy = value => JSON.parse(JSON.stringify(value));
  let model = engine.evaluate(left, right);
  assert.ok(model.comparable, 'Same fixed samples and saved rules must allow a controlled regression comparison');
  assert.ok(model.rows.every(row => ['left', 'right', 'equal'].includes(row.higher)));
  const otherAgent = copy(right);
  otherAgent.manifest.object = { ...otherAgent.manifest.object, id: 'OBJ-AGENT-002', name: '订单查询 Agent', version: 'V10' };
  otherAgent.manifest.taskVersion = 'V10';
  assert.ok(engine.evaluate(left, otherAgent).comparable, 'Different Agents and task versions are allowed under identical evaluation conditions');
  const changedRule = copy(right);
  changedRule.manifest.metrics[0].prompt += '\n补充新的评测要求';
  model = engine.evaluate(left, changedRule);
  assert.equal(model.comparable, false);
  assert.ok(['left', 'right', 'equal'].includes(model.rows[0].higher));
  assert.ok(['left', 'right', 'equal'].includes(model.rows[1].higher), 'Unchanged common rules retain score highlighting');
  assert.ok(model.differences.includes('评测规则不同'));
  const missingRule = copy(right);
  delete missingRule.manifest.metrics[0].prompt;
  assert.ok(['left', 'right', 'equal'].includes(engine.evaluate(left, missingRule).rows[0].higher));
  const malformedRule = copy(right);
  malformedRule.manifest.metrics = [null];
  assert.equal(engine.evaluate(left, malformedRule).comparable, false);
  const differentMetrics = copy(right);
  differentMetrics.manifest.metrics.pop();
  differentMetrics.manifest.report.metrics.pop();
  model = engine.evaluate(left, differentMetrics);
  assert.equal(model.comparable, false);
  assert.ok(model.leftOnlyMetricCount > 0);
  assert.ok(['left', 'right', 'equal'].includes(model.rows[0].higher));
  assert.ok(!model.differences.some(value => value.includes('规则')), 'Metric set changes must not falsely claim that shared rules changed');
  const differentSamples = copy(right);
  differentSamples.manifest.report.sampleSetKey = 'ANOTHER-SAMPLE-SET';
  model = engine.evaluate(left, differentSamples);
  assert.equal(model.comparable, false);
  assert.ok(model.rows.every(row => ['left', 'right', 'equal'].includes(row.higher)));
  const unknownSamples = copy(right);
  delete unknownSamples.manifest.report.sampleSetKey;
  assert.ok(engine.evaluate(left, unknownSamples).differences.some(value => value.includes('未确认')));
  const differentCount = copy(right);
  differentCount.manifest.data.sampleCount++;
  assert.equal(engine.evaluate(left, differentCount).comparable, false);
  const missingData = copy(right);
  delete missingData.manifest.data;
  assert.equal(engine.evaluate(left, missingData).comparable, false);
  const otherType = copy(right);
  otherType.manifest.taskType = 'health';
  assert.equal(engine.evaluate(left, otherType).comparable, false);
  assert.ok(engine.evaluate(left, otherType).rows.every(row => row.higher === (row.left > row.right ? 'left' : 'right')), 'Different evaluation types still highlight the higher score');
  assert.ok(engine.evaluate(left, otherType).differences.includes('评测类型不同'));
  assert.equal(engine.evaluate(left, left), null);
  const broken = copy(right);
  broken.manifest.report.metrics[0] = null;
  assert.equal(engine.evaluate(left, broken), null);
  const frozen = JSON.stringify(snapshot('taskRecords'));
  window.openEvaluationReportDetail(right.manifest.runId);
  await render();
  assert.ok(!html.includes('window.EvalReportComparison.fromReport(') && !html.includes('>对比报告</button>'), 'Report detail must not expose another comparison entry');
  window.openTask(right.manifest.runId);
  window.switchTaskDetailTab('runs');
  await render();
  assert.ok(!html.includes('task-run-ledger-tools') && !html.includes('window.EvalReportComparison.fromTask('), 'Task run records must not expose another comparison entry');
  await render('reports');
  window.toggleReportCompareSelection(left.manifest.runId, true);
  window.toggleReportCompareSelection(right.manifest.runId, true);
  window.compareSelectedReports();
  await render();
  assert.equal(window.location.hash, '#report-compare');
  assert.equal(window.EvalState.compareBaselineReportId, left.manifest.runId);
  assert.equal(window.EvalState.compareTargetReportId, right.manifest.runId);
  assert.ok(html.includes('报告 A 综合得分') && html.includes('报告 B 综合得分') && html.includes('指标对比'));
  assert.ok(!html.includes('分差（B − A）') && !html.includes('综合得分差') && !html.includes('结果差值'));
  assert.ok(html.includes('score-higher'));
  assert.ok(html.includes('对比结论'));
  assert.ok(html.includes('整体结论') && html.includes('指标结果') && html.includes('指标覆盖'));
  assert.ok(!html.includes('<th>对比结论</th>'));
  assert.ok(!html.includes('报告 B 未配置该指标') && !html.includes('报告 A 未配置该指标') && !html.includes('两份报告得分相同'));
  assert.ok(html.indexOf('指标对比') < html.indexOf('对比结论'), 'Overall conclusion must appear below metric comparison');
  assert.ok(html.includes('report-comparison-markdown') && !html.includes('report-comparison-conclusion-stats'));
  assert.ok(!html.includes('（基准）') && !html.includes('（对照）'));
  assert.ok(!html.includes('请结合报告信息阅读分数') && !html.includes('report-comparison-notice'));
  assert.ok(!html.includes('onclick="window.EvalReportComparison.back()"'), 'Remove the top-right return button');
  assert.ok(!html.includes('<datalist') && html.includes('更换报告'));
  for (const value of ['报告 A', '报告 B', left.manifest.runId, right.manifest.runId, '所属任务', '对象版本', '任务版本']) assert.ok(html.includes(value), `Selection identity/rules missing ${value}`);
  assert.ok(!html.includes('analysis-compare-tabs') && !html.includes('健康度对比</button>'));
  assert.ok(!html.includes('href="#analysis-compare"'), 'Comparison must not remain a primary sidebar menu');
  assert.equal(run("navActiveRoute('report-compare')"), 'reports');
  assert.ok(html.includes(left.manifest.report.overallScore.toFixed(1)));
  assert.ok(!html.includes('>交换</button>'), 'Remove manual report swapping from the comparison page');
  window.openEvaluationReportDetail(left.manifest.runId);
  await render();
  assert.ok(html.includes('返回报告对比'));
  assert.ok(!html.includes('window.EvalReportComparison.fromReport('));
  window.EvalReports.back();
  await render();
  assert.equal(window.location.hash, '#report-compare');
  engine.back();
  await render();
  assert.equal(window.location.hash, '#reports', 'Comparison back must return to its sole source, the report list');
  assert.equal(JSON.stringify(snapshot('taskRecords')), frozen, 'Comparison and navigation must not modify task or report snapshots');
  const unknown = engine.reference('RUN-HISTORY-021');
  window.resetCompareSearch();
  await render('report-compare');
  window.selectCompareReportInput('target', unknown.manifest.runId);
  await render();
  assert.equal(window.EvalState.compareBaselineReportId, null);
  assert.ok(html.includes('选择两份报告后查看对比结果'));
  assert.equal(window.selectCompareReportInput('baseline', unknown.manifest.runId), false);
  await render();
  assert.equal(window.EvalState.compareBaselineReportId, null, 'Duplicate report selection must be rejected');
  window.runCompareSearch();
  assert.equal(window.EvalState.compareSearchExecuted, false);
  engine.open(left.manifest.runId, right.manifest.runId);
  await render();
  const picker = window.EvalReportPicker;
  const originalCreate = document.createElement;
  const originalQuery = document.querySelector;
  const toast = { classList: { add() {}, remove() {} } };
  document.querySelector = selector => selector === '.toast' ? toast : originalQuery(selector);
  const layers = [];
  const listeners = new Map();
  document.body.style = { overflow: 'auto' };
  document.addEventListener = (type, listener) => listeners.set(type, listener);
  document.removeEventListener = type => listeners.delete(type);
  document.createElement = () => {
    const body = { innerHTML: '' }, confirm = { disabled: false }, selectedLabel = { textContent: '' };
    const layer = { markup: '', body, confirm, selectedLabel, set innerHTML(value) { this.markup = value; }, get innerHTML() { return this.markup; },
      querySelector(selector) { return ({ '.drawer-body': body, '[data-report-picker-confirm]': confirm, '[data-report-picker-selected]': selectedLabel, '[data-report-picker-search]': { focus() {} } })[selector] || null; },
      remove() { layers.splice(layers.indexOf(this), 1); } };
    layers.push(layer);
    return layer;
  };
  assert.equal(window.EvalComparisonPage.select('baseline', left.manifest.runId), true);
  assert.equal(window.EvalState.compareSearchExecuted, true, 'Confirming the existing selection keeps its result');
  const selectedBefore = window.EvalState.compareBaselineReportId;
  assert.equal(picker.open('baseline'), true);
  assert.equal(document.body.style.overflow, 'hidden');
  assert.ok(layers[0].innerHTML.includes('请输入运行 ID/所属任务/评测对象'));
  assert.ok(layers[0].innerHTML.includes('另一侧已选择此报告'));
  assert.ok(layers[0].innerHTML.includes('对象版本') && layers[0].innerHTML.includes('完成时间'));
  assert.equal(picker.choose(right.manifest.runId), false, 'The report selected on the other side cannot be selected again');
  picker.draft(unknown.manifest.runId);
  picker.search();
  assert.ok(layers[0].body.innerHTML.includes(unknown.manifest.runId));
  assert.ok(!layers[0].body.innerHTML.includes(`<td>${left.manifest.runId}</td>`));
  picker.choose(unknown.manifest.runId);
  assert.ok(layers[0].selectedLabel.textContent.includes(unknown.manifest.runId));
  assert.equal(window.EvalState.compareBaselineReportId, selectedBefore);
  assert.equal(window.EvalState.compareSearchExecuted, true, 'Searching/selecting a draft must preserve the current comparison until confirmation');
  picker.close();
  assert.equal(layers.length, 0);
  assert.equal(document.body.style.overflow, 'auto');
  assert.equal(window.EvalState.compareBaselineReportId, selectedBefore, 'Cancel keeps the original selection');
  picker.open('baseline');
  picker.filter('health');
  assert.ok(!layers[0].body.innerHTML.includes(`<td>${left.manifest.runId}</td>`));
  picker.reset();
  assert.ok(layers[0].body.innerHTML.includes(`<td>${left.manifest.runId}</td>`));
  picker.choose(unknown.manifest.runId);
  assert.equal(picker.confirm(), true);
  await render();
  assert.equal(layers.length, 0);
  assert.equal(window.EvalState.compareBaselineReportId, unknown.manifest.runId);
  assert.equal(window.EvalState.compareSearchExecuted, false, 'Confirmed changes must hide stale comparison results');
  assert.ok(!html.includes('class="report-comparison-result"'));
  picker.open('target');
  let prevented = false;
  listeners.get('keydown')({ key: 'Escape', preventDefault() { prevented = true; } });
  assert.ok(prevented && layers.length === 0);
  assert.equal(document.body.style.overflow, 'auto');
  document.createElement = originalCreate;
  document.querySelector = originalQuery;
  window.resetCompareSearch();
  await render('analysis-compare');
  assert.ok(html.includes('报告对比') && !html.includes('analysis-compare-tabs'), 'Legacy comparison URLs must resolve to the unified page');
  assert.equal(window.EvalState.compareBaselineReportId, null);
  assert.equal(window.EvalState.compareTargetReportId, null);
  console.log('PASS: explicit report identities, searchable picker, cancel/confirm/duplicate guards, comparison rules, frozen snapshots and legacy routes');
})().catch(error => { console.error(error); process.exitCode = 1; });
