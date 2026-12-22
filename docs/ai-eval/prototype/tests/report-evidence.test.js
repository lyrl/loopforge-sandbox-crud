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
  assert.ok(html.includes('<th>问题样本</th>') && html.includes('查看样本'));
  const snapshotBefore = JSON.stringify(snapshot('taskRecords'));
  const pageBefore = html;
  const originalQuery = document.querySelector;
  const toast = { textContent: '', classList: { add() {}, remove() {} } };
  document.querySelector = selector => selector === '.toast' ? toast : originalQuery(selector);
  const layers = [], handlers = new Set();
  const trigger = { isConnected: true, focus() { document.activeElement = this; } };
  document.activeElement = trigger;
  document.body.style = { overflow: 'auto' };
  document.body.appendChild = node => { layers.push(node); node.isConnected = true; };
  document.addEventListener = (type, handler) => { if (type === 'keydown') handlers.add(handler); };
  document.removeEventListener = (type, handler) => { if (type === 'keydown') handlers.delete(handler); };
  document.createElement = () => {
    const buttons = Array.from({ length: 3 }, () => ({ focus() { document.activeElement = this; } }));
    const body = { scrollTop: 48 };
    return { innerHTML: '', className: '', setAttribute() {}, querySelector: selector => selector === '.drawer-body' ? body : buttons[0], querySelectorAll: () => buttons,
      remove() { layers.splice(layers.indexOf(this), 1); this.isConnected = false; } };
  };
  assert.equal(window.EvalReportEvidence.open('RUN-HISTORY-017', 0), true);
  assert.equal(layers.length, 1);
  assert.ok(layers[0].innerHTML.includes('role="dialog"') && layers[0].innerHTML.includes('任务完成性'));
  assert.ok(layers[0].innerHTML.includes('查询订单退款进度'));
  assert.equal(document.body.style.overflow, 'hidden');
  window.EvalReportEvidence.detail(0);
  assert.equal(layers.length, 1, 'Sample details must reuse one drawer instead of stacking layers');
  for (const text of ['样本输入', '实际输出', '参考输出', '扣分原因', '退款正在处理中。', '预计到账时间']) assert.ok(layers[0].innerHTML.includes(text));
  assert.ok(!layers[0].innerHTML.includes('失败类型'));
  window.EvalReportEvidence.list();
  assert.ok(layers[0].innerHTML.includes('report-evidence-table'));
  assert.equal(layers[0].querySelector('.drawer-body').scrollTop, 48);
  assert.equal(html, pageBefore, 'Evidence navigation must preserve report state and list pagination');
  const controls = layers[0].querySelectorAll();
  let prevented = false;
  for (const handler of handlers) handler({ key: 'Tab', shiftKey: true, preventDefault() { prevented = true; } });
  assert.ok(prevented && document.activeElement === controls[2]);
  for (const handler of handlers) handler({ key: 'Escape', preventDefault() {} });
  assert.equal(layers.length, 0);
  assert.equal(handlers.size, 0);
  assert.equal(document.body.style.overflow, 'auto');
  assert.equal(document.activeElement, trigger);
  assert.equal(JSON.stringify(snapshot('taskRecords')), snapshotBefore, 'Viewing samples must never alter frozen run snapshots');
  const olderHealth = snapshot("window.EvalReportData.reference('RUN-HISTORY-023')");
  assert.ok(olderHealth.manifest.report.metrics.every(metric => !metric.examples?.length), 'Trace evidence that occurred after an old run must never be borrowed');
  const health = snapshot("window.EvalReportData.reference('RUN-HISTORY-020')");
  const healthIndex = health.manifest.report.metrics.findIndex(metric => metric.examples?.length);
  assert.ok(healthIndex >= 0, 'Health mock must contain a stored Trace example when evidence exists');
  window.EvalReportEvidence.open(health.manifest.runId, healthIndex);
  window.EvalReportEvidence.detail(0);
  assert.ok(layers[0].innerHTML.includes('实际输出'));
  assert.ok(!layers[0].innerHTML.includes('参考输出'), 'Trace examples without reference output must not invent one');
  window.EvalReportEvidence.close();
  const noExamples = health.manifest.report.metrics.findIndex(metric => !metric.examples?.length);
  assert.ok(noExamples >= 0);
  assert.equal(window.EvalReportEvidence.open(health.manifest.runId, noExamples), false, 'Missing evidence must not fall back to examples from another metric');
  assert.equal(layers.length, 0);
  assert.equal(window.EvalReportEvidence.open('RUN-HISTORY-018', 0), false);
  assert.equal(window.EvalReportEvidence.open('NO-SUCH-REPORT', 0), false);
  const query = "taskRecords.find(task => task.id === 'EV-20260803-017').manifest.report.metrics[0].examples[0]";
  const original = snapshot(query);
  const userText = '<script>notExecuted()</script>\n长文本';
  run(`${query}.input = ${JSON.stringify(userText)}`);
  window.EvalReportEvidence.open('RUN-HISTORY-017', 0);
  window.EvalReportEvidence.detail(0);
  assert.ok(layers[0].innerHTML.includes('&lt;script&gt;notExecuted()&lt;/script&gt;'));
  assert.ok(!layers[0].innerHTML.includes(userText));
  window.EvalReportEvidence.close();
  run(`${query}.input = ${JSON.stringify(original.input)}`);
  assert.equal(JSON.stringify(snapshot('taskRecords')), snapshotBefore);
  console.log('PASS: frozen sample evidence, single drawer navigation, optional reference output, focus/close, pagination preservation and missing-evidence guards');
})().catch(error => { console.error(error); process.exitCode = 1; });
