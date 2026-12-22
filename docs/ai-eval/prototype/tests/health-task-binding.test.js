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
  const healthy = snapshot("taskRecords.filter(task => task.taskType === 'health')");
  assert.equal(new Set(healthy.map(task => task.objectId)).size, healthy.length, 'Each Agent must own at most one health task');
  const query = "taskRecords.find(task => task.objectId === 'OBJ-AGENT-001' && task.taskType === 'health')";
  const get = () => snapshot(query);
  let bound = get();
  assert.equal(bound.runHistory.length, 15, 'All previous health runs must be kept under the single task');
  assert.ok(['V1', 'V2', 'V3'].every(version => bound.runHistory.some(execution => execution.object.version === version)));
  assert.ok(bound.runHistory.some(execution => execution.runId === 'RUN-HISTORY-023'));
  assert.ok(bound.runHistory.some(execution => execution.runId === 'RUN-HISTORY-020'));
  assert.ok(bound.runHistory.every(execution => execution.taskId === bound.id));
  assert.equal(snapshot("taskRecordByRunId('RUN-HISTORY-023')").id, snapshot("taskRecordByRunId('RUN-HISTORY-020')").id);
  const agentQuery = "taskObjects.find(object => object.id === 'OBJ-AGENT-001')";
  const originalVersion = run(`${agentQuery}.version`);
  run(`${agentQuery}.version = 'V10'`);
  const versionsBefore = JSON.stringify(get().runHistory);
  const originalState = get().state;
  const originalStatus = get().manifest.status;
  for (const status of ['待运行', '运行中', '已完成', '已失败']) {
    run(`${query}.state = [${JSON.stringify(status)}, 'neutral']; ${query}.manifest.status = ${JSON.stringify(status)}`);
    window.beginNewTask('health');
    await render();
    const row = [...html.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)].map(match => match[0]).find(value => value.includes('智能客服 Agent'));
    assert.ok(row.includes('disabled') && row.includes('已绑定健康度评测任务'), 'Existing binding must disable Agent selection regardless of version or task state');
    assert.ok(row.includes('V10'));
    const before = JSON.stringify(snapshot('taskRecords'));
    const registry = JSON.stringify(snapshot('window.EvalState.taskRuns'));
    window.EvalState.taskObjectIndex = 0; // Simulate stale/tampered selection state bypassing the disabled radio.
    window.EvalTaskForm.update('name', '不应创建的重复健康度任务');
    assert.equal(window.createAndRunTask(), false);
    assert.equal(JSON.stringify(snapshot('taskRecords')), before, 'Submission guard must reject duplicate health tasks without writes');
    assert.equal(JSON.stringify(snapshot('window.EvalState.taskRuns')), registry);
  }
  run(`${query}.state = ${JSON.stringify(originalState)}; ${query}.manifest.status = ${JSON.stringify(originalStatus)}`);
  window.startTask(bound.runId);
  bound = get();
  assert.equal(bound.state[0], '运行中');
  assert.equal(bound.manifest.object.version, 'V10');
  assert.equal(JSON.stringify(bound.runHistory.slice(1)), versionsBefore, 'Re-running the existing task must preserve historical Agent versions and reports');
  const count = bound.runHistory.length;
  window.startTask(bound.runId);
  assert.equal(get().runHistory.length, count, 'The original single-running-instance restriction must remain intact');
  window.stopTask(bound.runId);
  window.startTask(bound.runId);
  assert.equal(get().state[0], '运行中');
  assert.equal(snapshot("taskRecords.filter(task => task.objectId === 'OBJ-AGENT-001' && task.taskType === 'health')").length, 1);
  window.completeTask(get().runId);

  // Block legacy duplicate records at edit and launch boundaries as well.
  const duplicate = get();
  duplicate.id = 'EV-HEALTH-DUPLICATE';
  duplicate.runId = 'RUN-HEALTH-DUPLICATE';
  duplicate.state = ['待运行', 'neutral'];
  duplicate.runHistory = [];
  duplicate.manifest.runId = duplicate.runId;
  duplicate.manifest.status = '待运行';
  run(`taskRecords.push(${JSON.stringify(duplicate)})`);
  window.openTaskEdit(get().runId);
  await render();
  window.EvalTaskForm.update('name', '不应保存的重复绑定');
  window.EvalTaskForm.update('changeSummary', '修改说明');
  let before = JSON.stringify(get());
  window.saveTaskEdit();
  assert.equal(JSON.stringify(get()), before);
  window.startTask(get().runId);
  assert.equal(JSON.stringify(get()), before);
  run("taskRecords.splice(taskRecords.findIndex(task => task.id === 'EV-HEALTH-DUPLICATE'), 1)");
  window.saveTaskEdit();
  await render();
  assert.equal(get().name, '不应保存的重复绑定', 'An edit of the sole bound task must not conflict with itself');

  // Custom evaluations remain independent and can use an Agent with a health task.
  window.beginNewTask('custom');
  await render();
  window.EvalTaskForm.update('name', '已有健康度任务的自定义评测');
  assert.equal(window.createAndRunTask(), true);
  await render();
  const custom = snapshot('taskRecords[0]');
  assert.equal(custom.taskType, 'custom');
  assert.equal(custom.objectId, 'OBJ-AGENT-001');
  window.openTaskEdit(custom.runId);
  await render();
  window.EvalState.taskType = 'health';
  window.EvalTaskForm.update('changeSummary', '不允许改变任务类型');
  before = JSON.stringify(snapshot('taskRecords'));
  window.saveTaskEdit();
  assert.equal(JSON.stringify(snapshot('taskRecords')), before, 'Task type tampering must not create another health binding');

  // Binding is based on ID, rather than a display name or release version.
  const otherAgent = "taskObjects.find(object => object.id === 'OBJ-AGENT-005')";
  run(`${otherAgent}.name = ${agentQuery}.name`);
  window.beginNewTask('health');
  await render();
  window.selectHealthObject(3);
  window.EvalTaskForm.update('name', '另一个同名智能体的健康度任务');
  assert.equal(window.createAndRunTask(), true);
  await render();
  const other = snapshot('taskRecords[0]');
  assert.equal(other.objectId, 'OBJ-AGENT-005');
  assert.equal(other.taskType, 'health');
  window.beginNewTask('health');
  await render();
  window.EvalState.taskObjectIndex = 3;
  assert.equal(window.createAndRunTask(), false);
  window.deleteTask(other.runId);
  await render();
  window.beginNewTask('health');
  await render();
  window.selectHealthObject(3);
  assert.equal(window.createAndRunTask(), true, 'Deleting the old task releases that Agent binding');
  run(`${agentQuery}.version = ${JSON.stringify(originalVersion)}`);
  const final = snapshot("taskRecords.filter(task => task.taskType === 'health')");
  assert.equal(new Set(final.map(task => task.objectId)).size, final.length);
  console.log('PASS: version-independent health-task uniqueness, merged historical runs, create/edit/start guards, status independence, custom task isolation and binding release');
})().catch(error => { console.error(error); process.exitCode = 1; });
