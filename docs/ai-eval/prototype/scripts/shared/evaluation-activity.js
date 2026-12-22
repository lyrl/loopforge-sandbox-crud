// Recent prototype examples share the task/run/report stores used by all pages.
(function () {
  if (window.EvalActivitySeeded) return;
  window.EvalActivitySeeded = true;
  const clone = value => JSON.parse(JSON.stringify(value));
  const DAY = 86400000, now = Date.now();
  const stamp = ms => new Date(ms + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  const date = stamp(now).slice(0, 10).replaceAll('-', '');
  const examples = [
    ['EV-20260803-017', '智能客服 Agent 退款场景回归', '已完成'],
    ['EV-20260804-018', '智能客服 Agent 工具调用回归', '运行中'],
    ['EV-20260809-024', '售后工单 Agent 内容合规回归', '已失败'],
    ['EV-20260801-016', '智能客服 Agent 服务说明验证', '已完成']
  ];
  examples.forEach(([sourceId, name, status], index) => {
    const source = taskRecords.find(task => task.id === sourceId);
    if (!source) return;
    const sequenceId = String(31 + index).padStart(3, '0');
    const id = `EV-${date}-${sequenceId}`;
    if (taskRecords.some(task => task.id === id)) return;
    const task = clone(source);
    Object.assign(task, { id, name, taskType: 'custom', version: 'V1', description: `针对${source.object}的既有场景执行回归评测。` });
    task.currentConfig = clone(source.currentConfig || taskConfigSnapshot(source));
    Object.assign(task.currentConfig, { name, description: task.description, taskType: 'custom' });
    const offsets = [0, 1, 2, 3, 5, 7, 9, 12, 16, 21, 27];
    task.runHistory = offsets.map((days, sequence) => {
      const run = clone(source.manifest);
      const running = sequence === 0 && status === '运行中';
      const start = now - days * DAY - (running ? 98000 : (12 + index * 5 + sequence * 3) * 60000);
      const runStatus = sequence === 0 ? status : (sequence + index) % 5 === 0 ? '已失败' : '已完成';
      Object.assign(run, { runId: `RUN-${date}-${sequenceId}-${String(sequence + 1).padStart(2, '0')}`, taskId: id, taskName: name,
        taskDescription: task.description, taskVersion: 'V1', taskType: 'custom', status: runStatus, createdAt: stamp(start),
        progress: runStatus === '已完成' ? 100 : runStatus === '运行中' ? 36 : 48,
        failureReason: runStatus === '已失败' ? '评测执行器调用超时，未生成正式报告。' : null, excludeFromReportList: false });
      const seconds = 180 + index * 35 + sequence * 7;
      run.duration = running ? '执行中' : `${Math.floor(seconds / 60)} 分 ${seconds % 60} 秒`;
      run.executor.completedAt = running ? null : stamp(start + seconds * 1000);
      run.data.snapshotId = `${id}:${run.runId}`;
      if (run.data.source === 'Trace') {
        run.data.traceStart = stamp(start - 7 * DAY).slice(0, 10);
        run.data.traceEnd = stamp(start - DAY).slice(0, 10);
      }
      delete run.report;
      window.EvalReportData.capture(task, run);
      return run;
    });
    task.createdAt = task.runHistory.at(-1).createdAt;
    task.updatedAt = task.createdAt;
    task.rootRunId = task.runHistory[0].runId;
    // Configuration and initial version describe the latest intended sample range.
    task.currentConfig.data = { ...task.currentConfig.data, ...clone(task.runHistory[0].data) };
    task.versionHistory = [{ version: 'V1', summary: '创建评测任务', updatedAt: task.createdAt, operator: '当前用户', config: clone(task.currentConfig) }];
    window.EvalTaskRuns.sync(task);
    taskRecords.push(task);
  });
  window.EvalState.taskRuns = taskRecords.flatMap(task => task.runHistory || []);
})();
