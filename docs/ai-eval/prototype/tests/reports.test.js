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
  const references = snapshot('reportRecords()');
  assert.ok(references.length > 10, 'Existing completed reports must be visible before searching');
  assert.ok(html.includes('report-table') && html.includes('请输入运行 ID/所属任务/评测对象'));
  assert.ok(!html.includes('请先选择评测对象') && !html.includes('示例检索'));
  for (const text of ['<th>对象 ID</th>', '<th>对象类型</th>', '报告 ID', 'RPT-', '查看报告</button>']) assert.ok(!html.includes(text), `Unnecessary list content: ${text}`);
  assert.deepEqual([...html.matchAll(/<th>(.*?)<\/th>/g)].map(match => match[1]), ['选择', '运行 ID', '所属任务', '任务版本', '评测类型', '评测对象', '对象版本', '综合得分', '完成时间']);
  const firstCells = [...html.match(/<tbody><tr>([\s\S]*?)<\/tr>/)[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(match => match[1]);
  assert.ok(firstCells[1].includes(`openEvaluationReportDetail('${references[0].manifest.runId}')`), 'The first data column must link the run ID to its report');
  assert.ok(firstCells[2].includes(`openTask('${references[0].task.id}')`), 'The owning task must navigate to task detail, not report detail');
  assert.ok(firstCells[3].includes(references[0].manifest.taskVersion));
  window.openTask(references[0].task.id);
  await render();
  assert.equal(window.location.hash, '#task-detail');
  assert.equal(window.EvalState.selectedTaskId, references[0].task.id);
  assert.equal(window.EvalState.taskDetailTab, 'basic');
  await render('reports');
  for (const [index, reference] of references.entries()) {
    assert.equal(reference.manifest.status, '已完成');
    if (index) assert.ok(reference.manifest.executor.completedAt <= references[index - 1].manifest.executor.completedAt);
    assert.deepEqual(reference.manifest.report.metrics.map(metric => metric.name), reference.manifest.metrics.map(metric => metric.name));
  }
  assert.ok(new Set(references.map(reference => reference.manifest.report.overallScore)).size > 1, 'Different runs must have saved, distinct mock results');
  window.searchReportObjects('订单查询');
  await render();
  const filtered = html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1];
  assert.ok(filtered.includes('订单查询'));
  assert.ok(!filtered.includes('智能客服'));
  assert.ok(html.includes('value="订单查询"'));
  window.EvalState.reportDraftType = 'custom';
  window.EvalState.reportDraftKeyword = '';
  window.EvalReports.query();
  await render();
  assert.ok(!html.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].includes('健康度评测'));
  window.searchReportObjects('不存在的评测任务');
  await render();
  assert.ok(html.includes('暂无符合条件的评测报告'));
  window.resetReportObjectSearch();
  await render();
  assert.equal(window.EvalState.reportKeyword, '');
  assert.equal(window.EvalState.reportType, 'all');

  for (const reference of references.filter(({ manifest }) => manifest.taskType === 'custom' && manifest.data.source === 'Trace')) {
    assert.match(reference.manifest.data.traceStart, /^\d{4}-\d{2}-\d{2}$/, 'Custom Trace reports must retain their captured time range');
    assert.match(reference.manifest.data.traceEnd, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(reference.manifest.data.traceStart <= reference.manifest.data.traceEnd);
    assert.equal(reference.manifest.data.datasetId, null, 'Trace snapshots must not carry unrelated dataset references');
  }
  window.openEvaluationReportDetail('RUN-HISTORY-016');
  await render();
  assert.ok(html.includes('2026-07-24 至 2026-07-30'), 'Legacy Trace mock report must display its saved historical time range');
  assert.ok(window.EvalReportDownload.build('RUN-HISTORY-016').html.includes('2026-07-24 至 2026-07-30'));
  const historicalTrace = snapshot("taskRecordByRunId('RUN-HISTORY-016')");
  assert.equal(historicalTrace.currentConfig.data.traceStart, '2026-07-24');
  assert.equal(historicalTrace.versionHistory[0].config.data.traceEnd, '2026-07-30');
  const priorRange = JSON.stringify(historicalTrace.runHistory.map(execution => [execution.data.traceStart, execution.data.traceEnd]));
  run("taskRecordByRunId('RUN-HISTORY-016').currentConfig.data.traceStart = '2026-08-01'; taskRecordByRunId('RUN-HISTORY-016').currentConfig.data.traceEnd = '2026-08-07'");
  await render();
  assert.ok(html.includes('2026-07-24 至 2026-07-30'), 'Historical report must never borrow the task current range');
  assert.equal(JSON.stringify(snapshot("taskRecordByRunId('RUN-HISTORY-016').runHistory.map(execution => [execution.data.traceStart, execution.data.traceEnd])")), priorRange);
  run("taskRecordByRunId('RUN-HISTORY-016').currentConfig.data.traceStart = '2026-07-24'; taskRecordByRunId('RUN-HISTORY-016').currentConfig.data.traceEnd = '2026-07-30'");

  const oldId = 'RUN-HISTORY-017-H04';
  const oldQuery = `taskRecords.find(task => task.id === 'EV-20260803-017').runHistory.find(run => run.runId === '${oldId}')`;
  const saved = snapshot(oldQuery);
  window.openEvaluationReportDetail(oldId);
  await render();
  assert.ok(html.includes('评分明细') && html.includes('基本信息'));
  assert.ok(html.includes('客服异常任务优化集_0717'));
  assert.ok(html.includes('V1'));
  assert.ok(html.includes(saved.report.overallScore.toFixed(1)));
  const scores = html.match(/<table[^>]*report-metrics-table[\s\S]*?<\/table>/)[0];
  assert.equal((scores.match(/<tbody>([\s\S]*?)<\/tbody>/)[1].match(/<tr>/g) || []).length, saved.metrics.length);
  assert.ok(!scores.includes('退款说明完整性'), 'A historical report must not borrow newly added task metrics');
  for (const text of ['指标编码', '风险等级', '评测方法', 'Judge', '已归档', '24 条异常', '通过率', '需关注问题与优化建议', 'MET-SYS-']) assert.ok(!html.includes(text), `Report must omit unrelated or undefined content: ${text}`);
  const frozenHtml = html;
  const taskQuery = "taskRecords.find(task => task.id === 'EV-20260803-017')";
  const original = snapshot(taskQuery);
  run(`${taskQuery}.name = '不应污染历史报告的新名称'; ${taskQuery}.description = '新的描述'; ${taskQuery}.metrics = ['未参与此次评测的指标']; ${taskQuery}.version = 'V987'`);
  const agent = "taskObjects.find(object => object.id === 'OBJ-AGENT-001')";
  const agentVersion = run(`${agent}.version`);
  run(`${agent}.version = 'V99'`);
  await render();
  assert.equal(html, frozenHtml, 'Editing task configuration or releasing the Agent must not change a historical report');
  assert.equal(JSON.stringify(snapshot(oldQuery)), JSON.stringify(saved));
  run(`${taskQuery}.name = ${JSON.stringify(original.name)}; ${taskQuery}.description = ${JSON.stringify(original.description || '')}; ${taskQuery}.metrics = ${JSON.stringify(original.metrics)}; ${taskQuery}.version = ${JSON.stringify(original.version)}; ${agent}.version = ${JSON.stringify(agentVersion)}`);

  window.openTask(oldId);
  window.switchTaskDetailTab('runs');
  await render();
  window.openEvaluationReportDetail(oldId);
  await render();
  assert.ok(html.includes('返回运行记录'));
  window.EvalReports.back();
  await render();
  assert.equal(window.location.hash, '#task-detail');
  assert.equal(window.EvalState.taskDetailTab, 'runs');
  assert.equal(window.EvalState.selectedRunId, oldId);

  await render('reports');
  const ids = references.map(reference => reference.manifest.runId);
  window.toggleReportCompareSelection(ids[0], true);
  window.toggleReportCompareSelection(ids[1], true);
  const listHtml = html;
  const third = { checked: true };
  window.toggleReportCompareSelection(ids[2], true, third);
  assert.equal(third.checked, false);
  assert.equal(html, listHtml, 'Selecting reports must not reset list pagination');
  assert.equal(window.EvalState.selectedReportCompareIds.length, 2);
  window.compareSelectedReports();
  await render();
  assert.equal(window.location.hash, '#report-compare');
  const comparison = snapshot(`reportComparisonData(window.EvalReportData.reference('${ids[0]}'), window.EvalReportData.reference('${ids[1]}'))`);
  for (const [name, value] of comparison.metrics) {
    const metric = references[0].manifest.report.metrics.find(metric => metric.name === name);
    if (metric) assert.equal(value, metric.score, 'Comparison score must exactly match its report');
  }
  window.EvalState.compareBaselineReportId = 'MISSING-RUN';
  await render();
  assert.ok(html.includes('选择两份报告后查看对比结果'), 'A missing selected report must never be replaced with an unrelated report');

  window.openEvaluationReportDetail('RUN-HISTORY-018');
  await render();
  assert.ok(html.includes('本次运行尚未完成'));
  assert.ok(!html.includes('report-score-orbit'));
  window.openEvaluationReportDetail('RUN-HISTORY-024');
  await render();
  assert.ok(html.includes('本次运行未生成评测报告'));
  window.openEvaluationReportDetail('NO-SUCH-RUN');
  await render();
  assert.ok(html.includes('报告不存在或已不可用'));
  window.openTaskReport(oldId);
  await render();
  assert.equal(window.location.hash, '#report-detail', 'Legacy report entries must open the real report route');
  assert.ok(html.includes('评分明细'));

  const reportCopy = JSON.stringify(saved.report);
  run(`delete ${oldQuery}.report`);
  window.openEvaluationReportDetail(oldId);
  await render();
  assert.ok(html.includes('本次运行未保存评测结果'));
  assert.ok(!html.includes('report-score-orbit'), 'Missing saved results must not produce invented scores');
  run(`${oldQuery}.report = ${reportCopy}`);
  run(`${oldQuery}.report.overallScore = 0; ${oldQuery}.report.metrics.forEach(metric => metric.score = 0)`);
  await render();
  assert.ok(html.includes('<strong>0.0</strong>'), 'A zero score must not be treated as missing');
  run(`${oldQuery}.report = ${reportCopy}`);

  const health = snapshot("taskRecords.find(task => task.id === 'EV-20260808-023')");
  const beforeReports = JSON.stringify(health.runHistory);
  run(`${agent}.version = 'V10'`);
  window.startTask(health.runId);
  const active = snapshot("taskRecords.find(task => task.id === 'EV-20260808-023')");
  assert.ok(!active.manifest.report, 'A new execution must not inherit a prior report');
  assert.ok(!snapshot('reportRecords().map(reference => reference.manifest.runId)').includes(active.runId));
  window.completeTask(active.runId);
  const completed = snapshot("taskRecords.find(task => task.id === 'EV-20260808-023')");
  assert.ok(completed.manifest.report);
  assert.equal(completed.manifest.object.version, 'V10');
  run(`${agent}.version = ${JSON.stringify(agentVersion)}`);
  const orderedVersions = snapshot("healthReportsForAgent('OBJ-AGENT-001').map(reference => reportVersion(reference))");
  assert.ok(orderedVersions.includes('V10') && orderedVersions.includes('V2'));
  assert.ok(orderedVersions.indexOf('V2') < orderedVersions.indexOf('V10'), 'Agent versions must sort numerically rather than alphabetically');
  assert.equal(JSON.stringify(completed.runHistory.slice(1)), beforeReports);
  window.openEvaluationReportDetail(completed.runId);
  await render();
  assert.ok(html.includes(completed.manifest.report.overallScore.toFixed(1)));
  assert.ok(!html.includes('样本来源'), 'Health report context must not reintroduce the hidden sample source');

  // The same common pagination controls are restored after returning from report detail.
  const originalQuery = document.querySelector;
  const fakeRows = Array.from({ length: 24 }, () => ({ hidden: false }));
  const table = { dataset: { page: '2', pageSize: '10', tableId: 'report-position-test' }, querySelectorAll: () => fakeRows };
  window.EvalState.restoreReportListPosition = false;
  const pager = { innerHTML: '' };
  document.querySelector = selector => ['.report-table', 'table[data-table-id="report-position-test"]'].includes(selector) ? table : selector === '.table-pagination[data-for-table="report-position-test"]' ? pager : originalQuery(selector);
  await render('reports');
  window.openEvaluationReportDetail(oldId);
  await render();
  window.EvalReports.back();
  await render();
  assert.equal(table.dataset.page, '2');
  assert.equal(table.dataset.pageSize, '10');
  assert.equal(fakeRows.filter(row => !row.hidden).length, 10);
  document.querySelector = originalQuery;
  const userText = '<script>shouldNotRun()</script> & "';
  run(`${oldQuery}.taskDescription = ${JSON.stringify(userText)}`);
  window.openEvaluationReportDetail(oldId);
  await render();
  assert.ok(html.includes('&lt;script&gt;shouldNotRun()&lt;/script&gt;'));
  assert.ok(!html.includes(userText));
  for (const route of ['overview', 'tasks', 'reports', 'analysis-compare']) await render(route);
  console.log('PASS: default report list, search/filter, frozen results, score consistency, comparison guards, return navigation, pagination, missing/zero results and report lifecycle');
})().catch(error => { console.error(error); process.exitCode = 1; });
