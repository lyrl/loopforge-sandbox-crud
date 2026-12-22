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
  window.openEvaluationReportDetail('RUN-HISTORY-017');
  await render();
  assert.ok(html.includes('下载报告') && html.includes('下载 PDF 报告'));
  const download = window.EvalReportDownload;
  const query = "taskRecords.find(task => task.id === 'EV-20260803-017').runHistory.find(execution => execution.runId === 'RUN-HISTORY-017')";
  const record = snapshot(query);
  const before = JSON.stringify(snapshot('taskRecords'));
  const report = download.build();
  assert.match(report.filename, /RUN-HISTORY-017_评测报告\.pdf$/);
  assert.ok(report.html.startsWith('<!doctype html>'));
  for (const text of ['charset="utf-8"', '<style>', '基本信息', '任务名称', '对象版本', 'RUN-HISTORY-017', record.taskName, record.object.version, record.taskVersion, record.report.overallScore.toFixed(1), '评分理由', '优化建议', '问题样本', '实际输出', '参考输出', '扣分原因']) assert.ok(report.html.includes(text), `Export is missing ${text}`);
  for (const metric of record.report.metrics) {
    assert.ok(report.html.includes(metric.name));
    assert.ok(report.html.includes(metric.score.toFixed(1)));
    assert.ok(report.html.includes(metric.reason));
  }
  assert.ok(report.html.includes('@media print'));
  assert.ok(!/<script|onclick=|<link|<iframe|fetch\(/i.test(report.html), 'Downloaded reports must be self-contained and have no live UI handlers or external dependencies');
  assert.ok(!report.html.includes('查看样本') && !report.html.includes('table-pagination'));
  assert.equal(JSON.stringify(snapshot('taskRecords')), before, 'Building an export must not mutate report snapshots');

  const oldId = 'RUN-HISTORY-017-H04';
  const old = download.build(oldId);
  run("taskRecords.find(task => task.id === 'EV-20260803-017').name = '修改后的实时任务名称'");
  assert.equal(download.build(oldId).html, old.html, 'Historical exports must not use edited live task data');
  run(`taskRecords.find(task => task.id === 'EV-20260803-017').name = ${JSON.stringify(record.taskName)}`);
  const originalMetrics = record.report.metrics;
  run(`${query}.report.metrics = ${JSON.stringify(Array.from({ length: 15 }, (_, i) => ({ ...originalMetrics[0], name: `下载完整性测试指标${i + 1}`, id: `TEST-${i}`, examples: [] })))}`);
  const full = download.build('RUN-HISTORY-017');
  assert.ok(full.html.includes('下载完整性测试指标15'), 'Downloads must contain all results, including rows beyond the first table page');
  const exportedRows = full.html.match(/<table[^>]*report-metrics-table[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/)[1];
  assert.equal((exportedRows.match(/<tr>/g) || []).length, 15, 'All metric result rows must be included independently of UI pagination');
  run(`${query}.report.metrics = ${JSON.stringify(originalMetrics)}`);

  const health = download.build('RUN-HISTORY-020');
  assert.ok(health.html.includes('实际输出'));
  assert.ok(!health.html.includes('参考输出'), 'Trace exports must not invent reference output');
  assert.ok(!health.html.includes('样本来源'), 'Health exports must keep the agreed field visibility');
  assert.equal(download.build('RUN-HISTORY-018'), null);
  assert.equal(download.build('RUN-HISTORY-024'), null);
  assert.equal(download.build('NOT-A-REPORT'), null);
  const saved = snapshot(`${query}.report`);
  run(`delete ${query}.report`);
  assert.equal(download.build('RUN-HISTORY-017'), null, 'Missing results must not produce a fake report');
  run(`${query}.report = ${JSON.stringify(saved)}`);
  const unsafe = '测试/报告:*?"<>|\n<script>alert(1)</script>';
  run(`${query}.taskName = ${JSON.stringify(unsafe)}; ${query}.taskDescription = ${JSON.stringify(unsafe)}`);
  const safe = download.build('RUN-HISTORY-017');
  assert.ok(!/[\\/:*?"<>|\r\n]/.test(safe.filename));
  assert.ok(safe.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!safe.html.includes('<script>'));
  run(`${query}.taskName = ${JSON.stringify(record.taskName)}; ${query}.taskDescription = ${JSON.stringify(record.taskDescription || '')}`);

  const originalQuery = document.querySelector;
  const toast = { textContent: '', classList: { add() {}, remove() {} } };
  document.querySelector = selector => selector === '.toast' ? toast : originalQuery(selector);
  const urls = [], revoked = [], links = [];
  let clicked = 0;
  context.Blob = Blob;
  context.URL = { createObjectURL(blob) { const url = `blob:test-${urls.length}`; urls.push({ url, blob }); return url; }, revokeObjectURL(url) { revoked.push(url); } };
  document.createElement = () => {
    const link = { click() { clicked++; }, remove() { links.splice(links.indexOf(this), 1); } };
    return link;
  };
  document.body.appendChild = link => links.push(link);
  const originalTimeout = context.setTimeout;
  const cleanup = [];
  context.setTimeout = (fn, ms) => ms === 1000 ? cleanup.push(fn) : originalTimeout(fn, ms);
  const originalPdf = window.EvalReportPdf;
  let generatedData;
  window.EvalReportPdf = { async create(data) { generatedData = data; return new TextEncoder().encode('%PDF-1.4\n%%EOF'); } };
  const button = { disabled: false, textContent: '下载报告' };
  assert.equal(await download.download('RUN-HISTORY-017', button), true);
  assert.equal(generatedData.runId, record.runId);
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, '下载报告');
  assert.equal(clicked, 1);
  assert.equal(links.length, 0, 'Temporary anchors must be removed after download');
  assert.equal(urls[0].blob.type, 'application/pdf');
  assert.ok((await urls[0].blob.text()).startsWith('%PDF-1.4'));
  assert.equal(links[0], undefined);
  assert.equal(revoked.length, 0, 'Object URLs must remain valid long enough to start downloading');
  cleanup.splice(0).forEach(fn => fn());
  assert.deepEqual(revoked, ['blob:test-0']);
  document.createElement = () => ({ click() { throw new Error('Blocked download'); }, remove() { links.splice(links.indexOf(this), 1); } });
  assert.equal(await download.download('RUN-HISTORY-017'), false);
  assert.equal(links.length, 0);
  cleanup.splice(0).forEach(fn => fn());
  assert.deepEqual(revoked, ['blob:test-0', 'blob:test-1'], 'Failed downloads must still release resources');
  assert.equal(await download.download('RUN-HISTORY-018'), false);
  assert.equal(urls.length, 2, 'Unavailable reports must not create downloadable files');
  assert.equal(JSON.stringify(snapshot('taskRecords')), before);
  let release;
  window.EvalReportPdf = { create: () => new Promise(resolve => { release = resolve; }) };
  const first = download.download('RUN-HISTORY-017', button);
  assert.equal(button.disabled, true);
  assert.equal(await download.download('RUN-HISTORY-017'), false, 'Repeated clicks must not generate duplicate files');
  document.createElement = () => ({ click() {}, remove() { links.splice(links.indexOf(this), 1); } });
  release(new TextEncoder().encode('%PDF-1.4\n%%EOF'));
  assert.equal(await first, true);
  assert.equal(button.disabled, false);
  window.EvalReportPdf = { async create() { throw new Error('Encoding failed'); } };
  assert.equal(await download.download('RUN-HISTORY-017', button), false);
  assert.equal(button.disabled, false);
  assert.equal(button.textContent, '下载报告');
  window.EvalReportPdf = originalPdf;
  if (process.env.REPORT_PDF_QA_DATA) fs.writeFileSync(process.env.REPORT_PDF_QA_DATA, JSON.stringify(download.build('RUN-HISTORY-017').data));
  console.log('PASS: complete frozen report content, PDF filenames/MIME, download cleanup, duplicate click guard and failure recovery');
})().catch(error => { console.error(error); process.exitCode = 1; });
