const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const now = Date.parse('2026-10-19T12:00:00+08:00');
const run = (id, createdAt, status, taskType = 'custom', completedAt = null) => ({ runId: id, createdAt, status, taskType, executor: { completedAt }, report: status === '已完成' ? { overallScore: 80 } : null });
const tasks = [
  { id: 'A', name: '退款回归', runHistory: [run('A19', '2026-10-19 11:58:00', '运行中'), run('A18', '2026-10-18 09:00:00', '已完成', 'custom', '2026-10-18 09:03:00'), run('A13', '2026-10-13 00:00:00', '已完成', 'custom', '2026-10-14 00:00:00')] },
  { id: 'B', name: '工具调用', runHistory: [run('B19', '2026-10-19 10:00:00', '已失败', 'custom', '2026-10-19 10:01:00'), run('B12', '2026-10-12 23:59:59', '已完成')] },
  { id: 'C', name: '健康度', runHistory: [run('C16', '2026-10-16 10:00:00', '已完成', 'health'), run('C-old', '2026-09-01 10:00:00', '已失败', 'health')] },
  { id: 'D', name: '历史失败任务', runHistory: [run('D-old', '2026-09-30 10:00:00', '已失败')] },
  { id: 'E', name: '未启动', runHistory: [], manifest: { status: '待运行' } },
  { id: 'F', name: '未来和异常数据', runHistory: [run('future', '2026-10-20 00:00:00', '已完成'), run('invalid', '', '已完成'), run('A18', '2026-10-18 09:00:00', '已完成')] }
];
const context = vm.createContext({ window: { EvalReportData: { result: run => run.report } }, taskRecords: tasks,
  latestTaskRun: task => task.runHistory.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] || task.manifest });
vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../scripts/shared/overview-data.js'), 'utf8'), context);
const api = context.window.EvalOverviewData;
const before = JSON.stringify(tasks);
let model = api.build({ start: '2026-10-13', end: '2026-10-19', type: 'all' }, now);
assert.equal(model.counts.total, 5);
assert.equal(model.counts.completed, 3);
assert.equal(model.counts.failed, 1);
assert.equal(model.counts.running, 1);
assert.equal(model.counts.successRate, 75);
assert.equal(model.trend.reduce((sum, day) => sum + day.total, 0), model.counts.total);
assert.equal(model.trend.reduce((sum, day) => sum + day.completed, 0), model.counts.completed);
assert.equal(model.failureGroups.reduce((sum, task) => sum + task.count, 0), model.counts.failed);
assert.equal(model.trend[0].total, 1, 'Inclusive midnight start boundary');
assert.equal(model.asOf, '2026-10-19 12:00:00');
assert.equal(api.stamp(model.end - 1), '2026-10-19 12:00:00', 'Today is capped at the actual current time');
model = api.build({ start: '2026-10-13', end: '2026-10-19', type: 'custom' }, now);
assert.equal(model.counts.total, 4);
assert.equal(model.counts.successRate, 66.7);
model = api.build({ start: '2026-10-18', end: '2026-10-18' }, now);
assert.equal(model.counts.total, 1);
assert.equal(model.counts.successRate, 100);
model = api.build({ start: '2026-01-01', end: '2026-01-31' }, now);
assert.equal(model.counts.total, 0);
assert.equal(model.counts.successRate, null, 'No ended executions cannot produce a zero success rate');
assert.ok(model.trend.every(item => item.total === 0));
assert.equal(api.build({ start: '2026-08-01', end: '2026-10-19' }, now).granularity, 'week');
assert.equal(api.build({ start: '2025-10-01', end: '2026-10-19' }, now).granularity, 'month');
assert.throws(() => api.build({ start: '2026-10-20', end: '2026-10-19' }, now), /开始日期/);
assert.throws(() => api.build({ start: '2026-02-30', end: '2026-10-19' }, now), /有效/);
assert.throws(() => api.build({ end: '2026-10-20' }, now), /今天/);
context.taskRecords = [{ id: 'R', runHistory: [run('running', '2026-10-19 11:00:00', '运行中')] }];
assert.equal(api.build({}, now).counts.successRate, null);
context.taskRecords = [{ id: 'R', name: '失败', runHistory: [run('failed', '2026-10-19 11:00:00', '已失败')] }];
assert.equal(api.build({}, now).counts.successRate, 0);
assert.equal(JSON.stringify(tasks), before, 'Overview aggregation must never change run snapshots');
console.log('PASS: Shanghai date boundaries, start cohorts, real denominators, chart reconciliation, current-state scope, empty/future/duplicate cases and read-only aggregation');
