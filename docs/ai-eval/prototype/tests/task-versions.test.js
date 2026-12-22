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
  await render('tasks');
  for (const object of snapshot('taskObjects')) assert.match(object.version, /^V[1-9]\d*$/, 'Object picker versions must use integer versions');
  for (const record of snapshot('taskRecords')) {
    assert.match(record.version, /^V[1-9]\d*$/, 'Task versions must use uppercase V plus an integer');
    assert.match(record.objectVersion, /^V[1-9]\d*$/);
    assert.match(record.currentConfig.object.version, /^V[1-9]\d*$/);
    for (const version of record.versionHistory) assert.match(version.version, /^V[1-9]\d*$/);
    for (const execution of record.runHistory) {
      assert.match(execution.taskVersion, /^V[1-9]\d*$/);
      assert.match(execution.object.version, /^V[1-9]\d*$/, 'Agent versions must use uppercase V plus an integer');
    }
  }
  const query = "taskRecords.find(task => task.id === 'EV-20260803-017')";
  const task = () => snapshot(query);
  assert.equal(task().version, 'V3');
  assert.equal(task().versionHistory.length, 3);
  for (const record of task().runHistory) {
    const version = task().versionHistory.find(entry => entry.version === record.taskVersion);
    assert.equal(record.data.datasetId, version.config.data.datasetId);
    assert.deepEqual(record.metrics.map(metric => metric.name), version.config.metrics);
  }
  window.openTask('RUN-HISTORY-017');
  window.switchTaskDetailTab('versions');
  await render();
  assert.ok(html.includes('task-version-table'));
  assert.equal((html.match(/version-current-tag/g) || []).length, 1);
  // 2026-11-04：任务详情页去掉选项卡，三块（基本信息/运行记录/版本记录）同页渲染。
  // 基本信息是名值表、本就带 data-no-pagination="true"，整页 HTML 必然包含它。
  // 断言意图不变（版本列表必须支持分页），改为只对「版本记录」分区取片段判定。
  const versionSection = html.match(/<section class="eval-section task-version-history-section"[\s\S]*?<\/section>/)?.[0] || '';
  assert.ok(versionSection, 'Version section must render');
  assert.ok(!versionSection.includes('data-no-pagination="true"'), 'Version list must support common pagination');
  assert.ok(!html.includes('decision-notice'), 'Version list must not have large explanatory banners');
  // 同理：运行记录表本身有「对象版本」列头，整页判定必然命中，收窄到版本记录分区。
  assert.ok(!versionSection.includes('对象版本'), 'Agent release versions must not appear in task configuration versions');
  const initialList = html;
  const originalQuery = document.querySelector;
  const toast = { textContent: '', classList: { add() {}, remove() {} } };
  document.querySelector = selector => selector === '.toast' ? toast : originalQuery(selector);
  const layers = [];
  const events = new Set();
  document.body.style = { overflow: 'auto' };
  document.body.appendChild = node => { layers.push(node); node.isConnected = true; };
  document.addEventListener = (type, fn) => { if (type === 'keydown') events.add(fn); };
  document.removeEventListener = (type, fn) => { if (type === 'keydown') events.delete(fn); };
  document.createElement = () => {
    const controls = Array.from({ length: 3 }, () => ({ focus() { document.activeElement = this; } }));
    const emptyRow = { hidden: true };
    const dataRows = [{ hidden: false, classList: { contains: () => false } }, { hidden: false, classList: { contains: () => true } }];
    return { innerHTML: '', setAttribute() {},
      querySelector: selector => selector === '[data-no-version-differences]' ? emptyRow : controls[0],
      querySelectorAll: selector => selector.startsWith('.task-version-diff-table') ? dataRows : controls,
      remove() { layers.splice(layers.indexOf(this), 1); this.isConnected = false; }, dataRows };
  };
  window.toggleTaskVersionCompareSelection('V1', true);
  window.toggleTaskVersionCompareSelection('V3', true);
  const third = { checked: true };
  window.toggleTaskVersionCompareSelection('V2', true, third);
  assert.equal(third.checked, false, 'Third checkbox must be cleared without resetting list pagination');
  assert.equal(html, initialList);
  window.runTaskVersionCompare();
  assert.equal(layers.length, 1);
  let drawer = layers[0];
  for (const text of ['版本对比', 'V1', 'V3', '评测数据集', '客服异常任务优化集_0717', '金融客服黄金测试集_v1', '退款说明完整性', 'is-changed', '仅看差异']) assert.ok(drawer.innerHTML.includes(text));
  assert.ok(!drawer.innerHTML.includes('对象版本'));
  window.EvalTaskVersions.onlyChanges(true);
  assert.equal(drawer.dataRows[0].hidden, true);
  assert.equal(drawer.dataRows[1].hidden, false);
  window.EvalTaskVersions.onlyChanges(false);
  assert.ok(drawer.dataRows.every(row => !row.hidden));
  window.EvalTaskVersions.close();
  assert.equal(html, initialList);
  assert.equal(document.body.style.overflow, 'auto');
  window.EvalTaskVersions.view('V1');
  assert.ok(layers[0].innerHTML.includes('客服异常任务优化集_0717'));
  assert.ok(!layers[0].innerHTML.includes('金融客服黄金测试集_v1'), 'Version detail must use the selected historical snapshot');
  window.EvalTaskVersions.close();
  window.openTask('RUN-HISTORY-023');
  window.EvalTaskVersions.view('V1');
  assert.ok(!layers[0].innerHTML.includes('样本来源'), 'Health version detail must omit sample source');
  window.EvalTaskVersions.close();
  window.switchTaskDetailTab('versions');
  await render();
  assert.ok(html.includes('data-task-version-compare onclick="runTaskVersionCompare()" disabled'), 'Version selection must not leak across tasks');

  // Select an old execution before rolling back: updates must target the canonical task.
  window.openTask('RUN-HISTORY-017-H04');
  window.switchTaskDetailTab('versions');
  await render();
  let previous = task();
  const oldHistory = JSON.stringify(previous.versionHistory);
  const oldRuns = JSON.stringify(previous.runHistory);
  const oldObject = JSON.stringify(previous.currentConfig.object);
  window.rollbackTaskVersion('V1');
  assert.equal(layers.length, 1);
  assert.ok(layers[0].innerHTML.includes('确认回滚'));
  assert.equal(JSON.stringify(task()), JSON.stringify(previous), 'Requesting rollback must not apply it before confirmation');
  window.EvalTaskVersions.close();
  assert.equal(JSON.stringify(task()), JSON.stringify(previous), 'Cancelling must not apply rollback');
  window.rollbackTaskVersion('V1');
  window.EvalTaskVersions.confirmRollback();
  await render();
  let current = task();
  assert.equal(current.version, 'V4');
  assert.equal(current.currentConfig.data.datasetId, 'DATA-002');
  assert.deepEqual(current.metrics, ['任务完成性']);
  assert.equal(current.name, previous.name);
  assert.equal(current.description, previous.description || '');
  assert.equal(JSON.stringify(current.currentConfig.object), oldObject);
  assert.equal(JSON.stringify(current.versionHistory.slice(1)), oldHistory, 'Rollback must append without overwriting history');
  assert.equal(JSON.stringify(current.runHistory), oldRuns, 'Rollback must not rewrite executions or report snapshots');
  assert.equal(current.state[0], previous.state[0]);
  assert.equal(current.manifest.taskVersion, 'V3', 'Latest run must keep its actual configuration version');
  assert.match(current.updatedAt, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
  window.startTask('RUN-HISTORY-017');
  current = task();
  assert.equal(current.manifest.taskVersion, 'V4');
  assert.equal(current.manifest.data.datasetId, 'DATA-002');
  assert.equal(current.manifest.data.snapshotId, 'DATA-002@v1.1', 'Next execution must capture the newly selected dataset rather than the old snapshot');
  const activeRunId = current.runId;
  const activeSnapshot = JSON.stringify(current.manifest);
  window.rollbackTaskVersion('V3');
  window.EvalTaskVersions.confirmRollback();
  await render();
  assert.equal(task().version, 'V5');
  assert.equal(task().state[0], '运行中');
  assert.equal(JSON.stringify(task().manifest), activeSnapshot, 'Rollback during execution must only affect the next start');
  assert.equal(JSON.stringify(task().runHistory.slice(1)), oldRuns);
  window.completeTask(activeRunId);

  // Every effective edit records the user's change description without altering old versions.
  window.openTaskEdit(activeRunId);
  await render();
  const beforeMetadata = JSON.stringify(task().versionHistory);
  window.EvalTaskForm.update('name', '任务新名称');
  window.EvalTaskForm.update('description', '任务新描述');
  window.EvalTaskForm.update('changeSummary', '更新任务名称和描述');
  window.saveTaskEdit();
  await render();
  assert.equal(task().version, 'V6');
  assert.equal(task().versionHistory[0].summary, '更新任务名称和描述');
  assert.equal(JSON.stringify(task().versionHistory.slice(1)), beforeMetadata);
  window.openTaskEdit(activeRunId);
  await render();
  assert.equal(window.EvalState.taskFormChangeSummary, '');
  const beforeDataset = JSON.stringify(task().versionHistory);
  window.EvalState.taskDatasetId = 'DATA-003';
  window.EvalTaskForm.update('changeSummary', '切换为知识库回归数据集');
  window.saveTaskEdit();
  await render();
  assert.equal(task().version, 'V7');
  assert.equal(task().versionHistory[0].summary, '切换为知识库回归数据集');
  assert.equal(task().currentConfig.data.datasetId, 'DATA-003');
  assert.equal(JSON.stringify(task().versionHistory.slice(1)), beforeDataset);
  window.rollbackTaskVersion('V1');
  window.EvalTaskVersions.confirmRollback();
  await render();
  assert.equal(task().version, 'V8');
  assert.equal(task().name, previous.name, 'Rollback restores versioned task metadata');
  assert.equal(task().description, previous.description || '');
  assert.equal(task().objectId, previous.objectId);
  window.rollbackTaskVersion('V1');
  assert.equal(layers.length, 0, 'Identical configuration must not create redundant versions');
  window.rollbackTaskVersion('V8');
  assert.equal(layers.length, 0, 'Current version cannot roll back to itself');

  // Stale confirmation and missing/unavailable resources must be rejected without writes.
  window.rollbackTaskVersion('V3');
  const actualVersion = task().version;
  run(`${query}.version = 'V90'`);
  const staleState = JSON.stringify(task());
  window.EvalTaskVersions.confirmRollback();
  assert.equal(JSON.stringify(task()), staleState);
  assert.equal(layers.length, 0);
  run(`${query}.version = ${JSON.stringify(actualVersion)}`);
  const missing = { version: 'V99', summary: '历史配置未保存', updatedAt: '2026-07-01 09:00:00', operator: '历史用户' };
  run(`${query}.versionHistory.push(${JSON.stringify(missing)})`);
  window.switchTaskDetailTab('versions');
  await render('task-detail');
  assert.ok(html.includes('该版本未保存配置'));
  window.EvalTaskVersions.view('V99');
  window.rollbackTaskVersion('V99');
  assert.equal(layers.length, 0, 'Missing snapshots must never fall back to current configuration');
  const invalid = snapshot(`${query}.versionHistory.find(record => record.version === 'V3')`);
  run(`${query}.versionHistory.find(record => record.version === 'V3').config.data.datasetId = 'DATA-DELETED'`);
  window.rollbackTaskVersion('V3');
  assert.equal(layers.length, 0);
  run(`${query}.versionHistory.find(record => record.version === 'V3').config = ${JSON.stringify(invalid.config)}`);
  run(`${query}.versionHistory.find(record => record.version === 'V3').config.object.id = 'OBJ-AGENT-002'`);
  window.rollbackTaskVersion('V3');
  assert.equal(layers.length, 0, 'Rollback must not rebind the Agent');
  run(`${query}.versionHistory.find(record => record.version === 'V3').config = ${JSON.stringify(invalid.config)}`);
  run(`${query}.versionHistory.find(record => record.version === 'V3').config.metrics = ['不存在的指标']`);
  window.rollbackTaskVersion('V3');
  assert.equal(layers.length, 0, 'Unavailable historical metrics must block rollback');
  run(`${query}.versionHistory.find(record => record.version === 'V3').config = ${JSON.stringify(invalid.config)}`);
  const seededTrace = snapshot("taskRecords.find(task => task.id === 'EV-20260804-018')");
  assert.equal(seededTrace.versionHistory.length, 3);
  assert.equal(seededTrace.state[0], '运行中');
  for (const record of seededTrace.runHistory) {
    const version = seededTrace.versionHistory.find(entry => entry.version === record.taskVersion);
    assert.equal(record.data.traceStart, version.config.data.traceStart);
    assert.equal(record.data.traceEnd, version.config.data.traceEnd);
    assert.deepEqual(record.metrics.map(metric => metric.name), version.config.metrics);
  }
  window.openTask('RUN-HISTORY-018');
  window.switchTaskDetailTab('versions');
  await render();
  window.toggleTaskVersionCompareSelection('V1', true);
  window.toggleTaskVersionCompareSelection('V3', true);
  window.runTaskVersionCompare();
  for (const text of ['2026-08-01 至 2026-08-03', '2026-08-04 至 2026-08-07', '工具调用成功率']) assert.ok(layers[0].innerHTML.includes(text), 'Trace mock versions must demonstrate visible changes');
  window.EvalTaskVersions.close();
  window.beginNewTask('custom');
  await render();
  window.EvalState.taskTraceStartDate = '2026-07-01';
  window.EvalState.taskTraceEndDate = '2026-07-15';
  window.createAndRunTask();
  await render();
  const traceId = window.EvalState.selectedTaskId;
  const traceQuery = `taskRecords.find(task => task.id === ${JSON.stringify(traceId)})`;
  const traceBefore = snapshot(traceQuery);
  window.openTaskEdit(traceBefore.runId);
  await render();
  window.EvalState.taskTraceStartDate = '2026-08-01';
  window.EvalState.taskTraceEndDate = '2026-08-15';
  window.EvalTaskForm.update('changeSummary', '更新轨迹时间范围');
  window.saveTaskEdit();
  await render();
  assert.equal(snapshot(traceQuery).version, 'V2');
  assert.ok(snapshot(traceQuery).versionHistory[0].summary.includes('轨迹时间范围'));
  window.rollbackTaskVersion('V1');
  window.EvalTaskVersions.confirmRollback();
  await render();
  assert.equal(snapshot(traceQuery).version, 'V3');
  assert.equal(snapshot(traceQuery).currentConfig.data.traceStart, '2026-07-01');
  assert.equal(JSON.stringify(snapshot(traceQuery).manifest), JSON.stringify(traceBefore.manifest), 'Trace rollback must not alter the active execution');
  assert.equal(run("nextTaskVersion({version:'V9', versionHistory:[{version:'V10'}]})"), 'V11');
  assert.equal(run("nextTaskVersion({version:'V10', versionHistory:[{version:'V9'}]})"), 'V11');
  for (const route of ['tasks', 'task-detail', 'reports', 'report-detail', 'overview', 'analysis-compare']) await render(route);
  assert.equal(events.size, 0, 'Closing overlays must remove keyboard handlers');
  console.log('PASS: version snapshots, real diffs, task-scoped selection, confirmed rollback, immutable history, running isolation, metadata policy and missing-resource guards');
})().catch(error => { console.error(error); process.exitCode = 1; });
