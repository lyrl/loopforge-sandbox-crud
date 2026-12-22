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
  for (const type of ['health', 'custom']) {
    window.beginNewTask(type);
    await render();
    assert.ok(html.includes('任务基础信息'));
    assert.ok(html.includes('任务名称'));
    assert.ok(html.includes('任务描述'));
    assert.ok(!html.includes('task-form-change-summary'), 'Creation must not require an edit change description');
    assert.ok(!html.includes('评测任务描述'));
    assert.ok(html.includes('health-task-object'), 'Creation must retain object selection');
    assert.ok((html.match(/<input[^>]*name="health-task-object"[^>]*>/g) || []).some((radio) => !/\bdisabled\b/.test(radio)), 'New tasks must retain selectable objects');

    const objectIndex = type === 'health' ? 3 : 0;
    window.EvalTaskForm.update('name', `${type} 自定义名称 <&"`);
    window.EvalTaskForm.update('description', `第一行 <&"\n${type} 第二行`);
    window.selectHealthObject(objectIndex);
    await render();
    assert.ok(html.includes('&lt;&amp;&quot;'), 'Form values must escape HTML');
    assert.equal(window.EvalState.taskFormDescription, `第一行 <&"\n${type} 第二行`);
    if (type === 'custom') {
      window.changeTaskWizardStep(2);
      window.setTaskDataSource('数据集');
      await render();
      window.changeTaskWizardStep(1);
      await render();
      assert.ok(html.includes('custom 自定义名称'), 'Name must persist between steps');
    }
    const initialCount = run('taskRecords.length');
    window.EvalTaskForm.update('name', '   ');
    window.createAndRunTask();
    assert.equal(run('taskRecords.length'), initialCount, 'Blank names must block submission');
    window.EvalTaskForm.update('name', `${type} 保存名称`);
    window.createAndRunTask();
    await render();
    const table = html.match(/<table[^>]*task-basic-info-table[\s\S]*?<\/table>/)?.[0] || '';
    for (const label of ['任务名称', '任务描述', '评测类型', '任务状态', '评测指标', '创建时间', '更新时间']) assert.ok(table.includes(label), `Missing detail field: ${label}`);
    for (const label of ['任务 ID', '对象类型', '对象版本', '评测配置方式', '当前配置快照']) assert.ok(!table.includes(label), `Obsolete detail field: ${label}`);
    assert.ok(table.includes('任务完成性'), 'Details must show metric names instead of only a count');
    assert.ok(table.includes('&lt;&amp;&quot;'), 'Details must escape metadata');
    /* 2026-11-04 用户裁决：单字段行必须跨整行、不得补空单元格——
       「有些空的呢？你给补上呀！只有出现了最后是奇数的啥时候才会空呀？」
       故恢复「长字段跨整行」，并断言该行内不出现空单元格（无空灰块）。 */
    const wideRow = table.match(/<tr>(?:(?!<\/tr>)[\s\S])*?任务描述(?:(?!<\/tr>)[\s\S])*?<\/tr>/)?.[0] || '';
    assert.ok(wideRow.includes('colspan="3"'), 'Long task fields must span a full row');
    assert.equal((wideRow.match(/<(th|td)[\s>]/g) || []).length, 2, 'A long-field row holds exactly one label + one merged value cell (no empty cells)');
    if (type === 'health') {
      assert.ok(!table.includes('轨迹时间范围'), 'Health tasks must not fabricate a manual range');
      assert.ok(!table.includes('样本来源'), 'Health task details must omit the sample source');
    } else {
      assert.ok(table.includes('样本来源'), 'Custom task details must retain the sample source');
      assert.ok(table.includes('评测数据集') && table.includes('金融客服黄金测试集_v1'));
    }
    const taskId = window.EvalState.selectedTaskId;
    const taskQuery = `taskRecords.find(task => task.id === ${JSON.stringify(taskId)})`;
    let task = snapshot(taskQuery);
    assert.equal(task.name, `${type} 保存名称`);
    assert.equal(task.description, `第一行 <&"\n${type} 第二行`);
    assert.equal(task.manifest.taskName, task.name);
    assert.equal(task.manifest.taskDescription, task.description);
    const frozenRun = JSON.stringify(task.manifest);
    const originalObject = JSON.stringify(task.currentConfig.object);
    const originalVersion = task.version;
    window.openTaskEdit(task.runId);
    await render();
    assert.ok(!html.includes('task-object-readonly'), 'Edit must reuse the creation layout');
    assert.match(html, /<textarea id="task-form-change-summary"[^>]*required[^>]*><\/textarea>/, 'Every new edit session must have an empty required change description');
    assert.equal(window.EvalState.taskFormChangeSummary, '');
    for (const fragment of ['选择评测对象', 'health-object-tools', 'health-object-table', 'health-object-pagination']) assert.ok(html.includes(fragment), `Edit object UI missing: ${fragment}`);
    const editObjectRadios = html.match(/<input[^>]*name="health-task-object"[^>]*>/g) || [];
    assert.equal(editObjectRadios.length, run('taskObjects.length'), 'Edit must retain the object list');
    assert.ok(editObjectRadios.every((radio) => /\bdisabled\b/.test(radio)), 'All edit object radios must be disabled');
    assert.equal(editObjectRadios.filter((radio) => /\bchecked\b/.test(radio)).length, 1, 'Original object must remain selected');
    assert.ok(html.includes(`${type} 保存名称`));
    const originalIndex = window.EvalState.taskObjectIndex;
    window.EvalState.healthObjectKeyword = '知识问答';
    window.applyHealthObjectSearch();
    await render();
    assert.ok(html.includes('知识问答 Agent'));
    assert.equal(window.EvalState.taskObjectIndex, originalIndex, 'Searching edit objects must not change the original selection');
    window.resetHealthObjectSearch();
    await render();
    window.selectTaskObject((originalIndex + 1) % run('taskObjects.length'));
    window.selectTaskObjectType('Agent');
    assert.equal(window.EvalState.taskObjectIndex, originalIndex, 'Selection handlers must not change edit object');
    // Saving must also reject object changes introduced through stale selection state.
    window.EvalState.taskObjectIndex = (originalIndex + 1) % run('taskObjects.length');
    window.EvalTaskForm.update('name', `${type} 编辑名称`);
    window.EvalTaskForm.update('description', '编辑后的任务描述');
    const beforeEdit = JSON.stringify(snapshot(taskQuery));
    if (type === 'custom') window.changeTaskWizardStep(2);
    window.saveTaskEdit();
    await render();
    assert.equal(JSON.stringify(snapshot(taskQuery)), beforeEdit, 'Missing change description must block all writes');
    assert.equal(window.EvalState.taskWizardStep, 1, 'Required change description errors must return to the basic information step');
    window.EvalTaskForm.update('changeSummary', '  \n  ');
    window.saveTaskEdit();
    await render();
    assert.equal(JSON.stringify(snapshot(taskQuery)), beforeEdit, 'Whitespace-only change description must block all writes');
    const editSummary = `${type} 修改名称和描述 <&"\n补充说明`;
    window.EvalTaskForm.update('changeSummary', editSummary);
    if (type === 'custom') {
      window.changeTaskWizardStep(2);
      await render();
      window.changeTaskWizardStep(1);
      await render();
      assert.equal(window.EvalState.taskFormChangeSummary, editSummary, 'The draft must survive editing steps');
    }
    window.saveTaskEdit();
    await render();
    task = snapshot(taskQuery);
    assert.equal(task.name, `${type} 编辑名称`);
    assert.equal(task.description, '编辑后的任务描述');
    assert.equal(JSON.stringify(task.currentConfig.object), originalObject, 'Save must preserve original object and version');
    assert.notEqual(task.version, originalVersion, 'Edited metadata must also create a recorded version');
    assert.equal(task.versionHistory[0].summary, editSummary);
    assert.equal(JSON.stringify(task.versionHistory.slice(1)), JSON.stringify(JSON.parse(beforeEdit).versionHistory), 'Previous version records must stay immutable');
    assert.equal(JSON.stringify(task.manifest), frozenRun, 'Historical run snapshots must remain unchanged');
    window.openTaskEdit(task.runId);
    await render();
    assert.ok(html.includes('编辑后的任务描述'), 'Description must reappear after reopening edit');
    assert.equal(window.EvalState.taskFormChangeSummary, '', 'Saved summaries must not be filled into a new edit');
    assert.match(html, /<textarea id="task-form-change-summary"[^>]*><\/textarea>/);
    const beforeNoChange = JSON.stringify(snapshot(taskQuery));
    window.EvalTaskForm.update('changeSummary', '只填写说明，未修改任务内容');
    window.saveTaskEdit();
    await render();
    assert.equal(JSON.stringify(snapshot(taskQuery)), beforeNoChange, 'A note alone must not create an empty version');
    window.setRoute('tasks');
    await render();
    window.openTaskEdit(task.runId);
    await render();
    assert.equal(window.EvalState.taskFormChangeSummary, '', 'Abandoning an edit must not refill its draft on reentry');
    window.EvalTaskForm.update('changeSummary', '尚未保存的说明');
    window.openTaskEdit('RUN-HISTORY-023');
    await render();
    assert.equal(window.EvalState.taskFormChangeSummary, '', 'Change descriptions must not leak across tasks');
    window.openTask(task.runId);
    window.switchTaskDetailTab('versions');
    await render();
    assert.ok(html.includes(`${type} 修改名称和描述 &lt;&amp;&quot;`), 'Version records must safely display the user-authored summary');
    window.openTaskEdit(task.runId);
    await render();
    assert.equal(window.EvalState.taskFormChangeSummary, '');
    assert.equal(window.EvalState.taskObjectIndex, originalIndex);
    window.completeTask(task.runId);
    const completedSnapshot = JSON.stringify(snapshot(taskQuery).manifest);
    const agentQuery = `taskObjects.find(object => object.id === ${JSON.stringify(task.objectId)})`;
    const originalAgentVersion = run(`${agentQuery}.version`);
    run(`${agentQuery}.version = 'V9'`);
    window.startTask(task.runId);
    await render();
    const newRun = snapshot(taskQuery).manifest;
    assert.equal(newRun.object.id, task.objectId, 'Re-run must retain the same Agent');
    assert.equal(newRun.object.version, 'V9', 'Re-run must use current Agent version');
    assert.equal(JSON.stringify(snapshot(`${taskQuery}.runHistory.find(run => run.runId === ${JSON.stringify(task.runId)})`)), completedSnapshot, 'New Agent release must not mutate historical snapshots');
    window.completeTask(newRun.runId);
    assert.equal(snapshot(taskQuery).manifest.status, '已完成');
    assert.equal(JSON.stringify(snapshot(`${taskQuery}.runHistory.find(run => run.runId === ${JSON.stringify(task.runId)})`)), completedSnapshot, 'Completion must update the new run only');
    run(`${agentQuery}.version = ${JSON.stringify(originalAgentVersion)}`);
    assert.equal(snapshot(taskQuery).manifest.object.version, 'V9', 'Run version must be frozen after it starts');
  }
  window.openTaskEdit('RUN-HISTORY-023');
  await render();
  const historicalSelection = [...html.matchAll(/<tr[^>]*>[\s\S]*?<\/tr>/g)].map((match) => match[0]).find((row) => /name="health-task-object"[^>]*\bchecked\b/.test(row)) || '';
  assert.ok(historicalSelection.includes('V3'), 'Editing object list must display the current Agent version');
  assert.ok(!historicalSelection.includes('V2'), 'Editing must not display a historical run version as the current version');
  window.beginNewTask('custom');
  await render();
  window.EvalState.taskTraceStartDate = '2026-07-01';
  window.EvalState.taskTraceEndDate = '2026-07-15';
  window.EvalTaskForm.update('description', 'Trace 配置检查');
  window.createAndRunTask();
  await render();
  let traceTask = snapshot('taskRecords[0]');
  assert.equal(traceTask.currentConfig.data.traceStart, '2026-07-01');
  assert.equal(traceTask.manifest.data.traceEnd, '2026-07-15');
  assert.equal(traceTask.manifest.data.traceSourceId, 'TRACE-001');
  assert.ok(html.includes('2026-07-01 至 2026-07-15'), 'Detail range must match the saved form');
  const createdAt = traceTask.createdAt;
  window.completeTask(traceTask.runId);
  window.startTask(traceTask.runId);
  await render();
  window.openTask(traceTask.runId);
  await render();
  traceTask = snapshot('taskRecords[0]');
  assert.equal(traceTask.createdAt, createdAt, 'Task creation time must not change after a new run');
  let table = html.match(/<table[^>]*task-basic-info-table[\s\S]*?<\/table>/)?.[0] || '';
  assert.ok(table.includes('运行中'), 'Basic information must use latest task status even when a historical run is selected');
  assert.ok(table.includes(createdAt));
  window.openTaskEdit(traceTask.runId);
  await render();
  assert.equal(window.EvalState.taskTraceStartDate, '2026-07-01', 'Edit must restore the saved range');
  assert.equal(window.EvalState.taskTraceEndDate, '2026-07-15');
  window.openTask('RUN-HISTORY-018');
  await render();
  table = html.match(/<table[^>]*task-basic-info-table[\s\S]*?<\/table>/)?.[0] || '';
  assert.ok(table.includes('轨迹时间范围'));
  assert.ok(!table.includes('2026-07-01 至 2026-07-15'), 'Legacy tasks must not inherit another task draft');
  console.log('PASS: required edit descriptions, fresh drafts, user-authored version records, immutable history, fixed Agent identity and dynamic runtime versions');
})().catch((error) => { console.error(error); process.exitCode = 1; });
