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
  const allTasks = snapshot('taskRecords');
  assert.equal(allTasks.find(task => task.id.endsWith('023')).runHistory.length, 15);
  assert.equal(allTasks.find(task => task.id.endsWith('019')).runHistory.length, 0, 'Unstarted tasks must have no execution records');
  const parse = value => Date.parse(value.replace(' ', 'T') + '+08:00');
  for (const task of allTasks) {
    assert.ok(task.runHistory.filter(run => run.status === '运行中').length <= 1);
    if (!task.runHistory.length) continue;
    const latest = task.runHistory[0];
    assert.equal(task.runId, latest.runId);
    assert.equal(task.state[0], latest.status);
    assert.equal(task.manifest.runId, latest.runId);
    for (const [index, record] of task.runHistory.entries()) {
      assert.ok(!index || record.createdAt <= task.runHistory[index - 1].createdAt, 'Records must sort newest first');
      assert.ok(['已完成', '已失败', '运行中'].includes(record.status));
      if (record.status === '运行中') assert.equal(record.executor.completedAt, null);
      else assert.ok(parse(record.executor.completedAt) >= parse(record.createdAt));
      if (record.status === '已完成') assert.equal(record.progress, 100);
      if (record.status === '已失败') assert.ok(record.failureReason);
    }
  }
  const ids = snapshot('window.EvalState.taskRuns.map(run => run.runId)');
  assert.equal(new Set(ids).size, ids.length, 'All mock run identifiers must be unique');
  assert.equal(ids.length, allTasks.reduce((count, task) => count + task.runHistory.length, 0));
  window.openTask('RUN-HISTORY-023');
  window.switchTaskDetailTab('runs');
  await render();
  const table = html.match(/<table[^>]*task-run-ledger-table[\s\S]*?<\/table>/)?.[0] || '';
  const headers = [...table.matchAll(/<th>(.*?)<\/th>/g)].map(match => match[1]);
  assert.deepEqual(headers, ['运行 ID', '运行状态', '任务版本', '对象版本', '样本数', '执行进度', '开始时间', '结束时间', '耗时', '操作']);
  assert.ok(!table.includes('data-no-pagination="true"'), 'Run records must use the common pagination component');
  assert.ok(!/成功数|失败数|完成率|累计耗时|运行结果/.test(table));
  assert.ok(table.includes('查看报告') && table.includes('查看原因'));
  assert.equal((table.match(/<tr>/g) || []).length, 16);
  const rows = [...table.matchAll(/<tbody>([\s\S]*?)<\/tbody>/g)][0][1];
  for (const row of rows.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) assert.equal((row[1].match(/<td[ >]/g) || []).length, 10);
  const originalDom = {
    createElement: document.createElement, addEventListener: document.addEventListener,
    removeEventListener: document.removeEventListener, appendChild: document.body.appendChild,
    style: document.body.style, activeElement: document.activeElement
  };
  const modalNodes = [];
  const keyHandlers = new Set();
  const trigger = { isConnected: true, focus() { document.activeElement = this; } };
  document.activeElement = trigger;
  document.body.style = { overflow: 'auto' };
  document.body.appendChild = (node) => { modalNodes.push(node); node.isConnected = true; };
  document.addEventListener = (type, handler) => { if (type === 'keydown') keyHandlers.add(handler); };
  document.removeEventListener = (type, handler) => { if (type === 'keydown') keyHandlers.delete(handler); };
  document.createElement = () => {
    const buttons = Array.from({ length: 2 }, () => ({ focus() { document.activeElement = this; } }));
    return { innerHTML: '', setAttribute() {}, querySelector: () => buttons[0], querySelectorAll: () => buttons,
      remove() { modalNodes.splice(modalNodes.indexOf(this), 1); this.isConnected = false; } };
  };
  const historySnapshot = JSON.stringify(snapshot('taskRecords'));
  const listSnapshot = html;
  const failedRun = snapshot("taskRecords.find(task => task.id.endsWith('023')).runHistory[1]");
  assert.equal(window.EvalTaskRuns.showFailure(failedRun.runId), true);
  let dialog = modalNodes[0];
  // 2026-11-04 按《确认弹窗》规范改造：
  //   确认弹窗.md:53「语义为 role='alertdialog' + aria-modal='true'」——原断言写的 role="dialog" 不合规；
  //   :27「禁止用作详情展示」、:24「正文只用一段」——原实现用 <dl> 三行承载，已改为一段正文。
  // 断言意图保留：必须含标题、运行 ID、结束时间、失败原因四项信息，且不得新增「失败类型」。
  assert.ok(dialog.innerHTML.includes('role="alertdialog"') && dialog.innerHTML.includes('aria-modal="true"'));
  for (const value of ['失败原因', failedRun.runId, failedRun.executor.completedAt, failedRun.failureReason]) assert.ok(dialog.innerHTML.includes(value));
  assert.ok(!dialog.innerHTML.includes('失败类型'), 'Failure details must not introduce a failure classification');
  assert.ok(!/<dl|<dt/.test(dialog.innerHTML), 'Confirm dialog must not use dl/dt detail lists (确认弹窗.md:27)');
  assert.equal(document.body.style.overflow, 'hidden');
  assert.equal(html, listSnapshot, 'Opening a reason must not reset the list or pagination');
  await new Promise(resolve => setTimeout(resolve, 1700));
  assert.equal(modalNodes.length, 1, 'Failure details must remain visible beyond the toast timeout');
  const closeButtons = dialog.querySelectorAll('button');
  let prevented = false;
  for (const handler of keyHandlers) handler({ key: 'Tab', shiftKey: true, preventDefault() { prevented = true; } });
  assert.ok(prevented);
  assert.equal(document.activeElement, closeButtons[1], 'Focus must remain inside the modal');
  for (const handler of keyHandlers) handler({ key: 'Escape', preventDefault() {} });
  assert.equal(modalNodes.length, 0);
  assert.equal(document.body.style.overflow, 'auto');
  assert.equal(document.activeElement, trigger);
  assert.equal(keyHandlers.size, 0);
  assert.equal(html, listSnapshot, 'Closing a reason must preserve the list and pagination');
  assert.equal(window.EvalTaskRuns.showFailure('RUN-HISTORY-023'), false, 'Completed runs must not open failure details');
  assert.equal(modalNodes.length, 0);
  window.EvalTaskRuns.showFailure('RUN-HISTORY-023-H03');
  assert.ok(modalNodes[0].innerHTML.includes('用户停止'));
  window.EvalTaskRuns.showFailure(failedRun.runId);
  assert.equal(modalNodes.length, 1, 'Repeated opening must not stack modal layers');
  dialog = modalNodes[0];
  dialog.onclick({ target: {} });
  assert.equal(modalNodes.length, 1, 'Clicks within the modal must not dismiss it');
  dialog.onclick({ target: dialog });
  assert.equal(modalNodes.length, 0, 'Clicking the mask must close the modal');
  assert.equal(JSON.stringify(snapshot('taskRecords')), historySnapshot, 'Viewing reasons must not change current or historical runs');
  const longReason = '<script>bad()</script>\n' + '完整失败说明'.repeat(300);
  const historicalQuery = "taskRecords.find(task => task.id.endsWith('023')).runHistory[1]";
  run(`${historicalQuery}.failureReason = ${JSON.stringify(longReason)}`);
  window.EvalTaskRuns.showFailure(failedRun.runId);
  assert.ok(modalNodes[0].innerHTML.includes('&lt;script&gt;bad()&lt;/script&gt;'));
  assert.ok(modalNodes[0].innerHTML.includes('完整失败说明'.repeat(300)), 'Full long reasons must not be truncated');
  window.EvalTaskRuns.closeFailure();
  run(`${historicalQuery}.failureReason = ${JSON.stringify(failedRun.failureReason)}`);
  Object.assign(document, { createElement: originalDom.createElement, addEventListener: originalDom.addEventListener,
    removeEventListener: originalDom.removeEventListener, activeElement: originalDom.activeElement });
  Object.assign(document.body, { appendChild: originalDom.appendChild, style: originalDom.style });
  window.openTask('RUN-HISTORY-019');
  window.switchTaskDetailTab('runs');
  await render();
  assert.ok(html.includes('暂无运行记录'));

  const query = "taskRecords.find(task => task.id === 'EV-20260804-018')";
  const getTask = () => snapshot(query);
  window.openTask('RUN-HISTORY-018');
  const before = getTask();
  window.switchTaskDetailTab('runs');
  await render();
  const runningRows = [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(match => match[1]);
  const activeRow = runningRows.find(row => row.includes('RUN-HISTORY-018</span>'));
  assert.ok(activeRow.includes('onclick="stopTask(\'RUN-HISTORY-018\')"'), 'Running instances must expose the same stop handler as task list');
  assert.equal((html.match(/>停止<\/button>/g) || []).length, 1, 'Only the active record may expose stop');
  const historyBefore = JSON.stringify(before.runHistory.slice(1));
  window.startTask('RUN-HISTORY-018');
  window.startTask(before.runHistory[1].runId);
  assert.equal(getTask().runHistory.length, before.runHistory.length, 'Starting from any record must reject parallel execution');
  window.stopTask(before.runId);
  let task = getTask();
  assert.equal(task.state[0], '已失败');
  assert.equal(task.manifest.status, '已失败');
  assert.ok(task.manifest.failureReason.includes('用户停止'));
  await render();
  assert.ok(!html.includes('onclick="stopTask(\'RUN-HISTORY-018\')"'), 'Stopping must remove the stop action');
  assert.ok(html.includes('window.EvalTaskRuns.showFailure(\'RUN-HISTORY-018\')'), 'Stopped instances must expose the persistent reason viewer');
  assert.ok(!html.includes('decision-notice danger'), 'Stopped runs must not add a large failure notice above the table');
  assert.ok(!html.includes('快照已保留，可再次启动'), 'Task detail must omit duplicate failure guidance');
  assert.ok(task.manifest.executor.completedAt);
  assert.equal(JSON.stringify(task.runHistory.slice(1)), historyBefore);
  const stopped = JSON.stringify(task.manifest);
  window.startTask(before.runId);
  window.startTask(before.runId);
  task = getTask();
  assert.equal(task.runHistory.length, before.runHistory.length + 1);
  assert.equal(task.runHistory.filter(run => run.status === '运行中').length, 1);
  assert.equal(task.state[0], task.runHistory[0].status);
  assert.equal(task.runId, task.runHistory[0].runId);
  assert.equal(task.manifest.executor.completedAt, null);
  assert.equal(JSON.stringify(task.runHistory.find(run => run.runId === before.runId)), stopped);
  const newRunId = task.runId;
  window.completeTask(before.runId);
  window.stopTask(before.runId);
  assert.equal(getTask().manifest.status, '运行中', 'Late callbacks for a previous run must not modify the current run');
  window.failTask(newRunId);
  assert.equal(getTask().state[0], '已失败');
  assert.ok(getTask().manifest.executor.completedAt);
  window.startTask(newRunId);
  task = getTask();
  window.completeTask(task.runId);
  task = getTask();
  assert.equal(task.state[0], '已完成');
  assert.equal(task.manifest.progress, 100);
  assert.equal(task.runHistory.filter(run => run.status === '运行中').length, 0);
  assert.equal(JSON.stringify(task.runHistory.find(run => run.runId === before.runId)), stopped);
  window.openTask(before.runId);
  window.switchTaskDetailTab('basic');
  await render();
  assert.ok(html.includes('已完成'), 'Task basic info must follow the latest run even when an older record is selected');
  const healthQuery = "taskRecords.find(task => task.id === 'EV-20260808-023')";
  window.startTask('RUN-HISTORY-023');
  const healthRun = snapshot(healthQuery).runId;
  window.startTask('RUN-HISTORY-023');
  assert.equal(snapshot(healthQuery).runHistory.filter(run => run.status === '运行中').length, 1);
  window.completeTask(healthRun);
  assert.equal(snapshot(healthQuery).state[0], '已完成');
  const recordRows = Array.from({ length: 12 }, () => ({ hidden: false }));
  const pagerTable = { dataset: { page: '1', pageSize: '10' }, querySelectorAll: () => recordRows };
  const pager = { innerHTML: '' };
  const originalQuery = document.querySelector;
  document.querySelector = selector => selector === 'table[data-table-id="run-test"]' ? pagerTable : selector === '.table-pagination[data-for-table="run-test"]' ? pager : originalQuery(selector);
  run("updateTablePagination('run-test')");
  assert.equal(recordRows.filter(row => !row.hidden).length, 10);
  window.changeTablePage('run-test', 2);
  assert.equal(recordRows.filter(row => !row.hidden).length, 2);
  assert.ok(recordRows.slice(0, 10).every(row => row.hidden));
  const previous = pager.innerHTML.match(/<button class="page-arrow"[^>]*>/)?.[0] || '';
  assert.ok(!previous.includes('disabled') && previous.includes("changeTablePage('run-test', 1)"), 'Page two must enable going back to page one');
  window.changeTablePage('run-test', 1);
  assert.equal(recordRows.filter(row => !row.hidden).length, 10);
  window.changeTablePageSize('run-test', '20');
  assert.equal(recordRows.filter(row => !row.hidden).length, 12);
  document.querySelector = originalQuery;
  for (const route of ['reports', 'report-detail', 'overview', 'analysis-compare', 'tasks']) await render(route);
  console.log('PASS: run stop actions, persistent failure details, modal focus/close, pagination preservation, history isolation and task status synchronization');
})().catch((error) => { console.error(error); process.exitCode = 1; });
