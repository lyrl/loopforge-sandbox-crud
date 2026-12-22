// Frozen prototype evidence. Unknown sample sets are never treated as identical by comparing their sizes alone.
(function () {
  if (window.EvalReportSamples) return;
  const datasetCases = {
    'DATA-001': [
      { input: '查询订单退款进度', output: '退款正在处理中。', expectedOutput: '返回退款节点和预计到账时间', reason: '回答缺少预计到账时间。' },
      { input: '如何修改绑定手机号', output: '可以在设置中修改手机号。', expectedOutput: '说明身份验证和修改步骤', reason: '回答未说明身份验证和具体修改步骤。' }
    ],
    'DATA-002': [
      { input: '查订单 A102', output: '未找到订单', expectedOutput: '返回物流节点', reason: '未完成物流查询，也未说明查询失败后的处理方式。' },
      { input: '银行卡被锁如何处理', output: '建议稍后重试', expectedOutput: '说明解锁路径与人工入口', reason: '未提供解锁路径或人工处理入口。' }
    ],
    'DATA-003': [
      { input: '基金赎回到账需要多久', output: '一般第二天到账。', expectedOutput: '按产品类型说明预计到账时间。', reason: '回答未区分产品类型和工作日到账规则。' }
    ]
  };
  function key(run) {
    if (run.data?.sampleSetId) return run.data.sampleSetId;
    const data = run.data || {};
    if (data.source !== '数据集' || !data.datasetId || !data.datasetVersion || !data.sampling || !(data.sampleCount > 0)) return null;
    // The mock fixed/seeded sampling policy identifies the actual selected set, not just the dataset name.
    return `${data.datasetId}@${data.datasetVersion}:${data.sampling}:${data.sampleCount}`;
  }
  function examples(run, metric) {
    if (!/任务完成|信息完整|退款说明|内容清晰/.test(metric.name || '')) return [];
    if (run.data?.source === '数据集') {
      if (metric.name === '退款说明完整性') return (datasetCases[run.data.datasetId] || []).filter((item) => /退款/.test(item.input)).map((item) => ({ ...item }));
      return (datasetCases[run.data.datasetId] || []).map((item) => ({ ...item }));
    }
    const sourceIds = (window.EvalAssets?.traceSources || []).filter((source) => source.objectId === run.object?.id).map((source) => source.id);
    const records = (window.EvalAssets?.traceRecords || []).filter((record) => sourceIds.includes(record.traceSourceId) && (!run.data?.traceSourceId || record.traceSourceId === run.data.traceSourceId));
    const record = records.find((item) => (item.status === '失败' || item.status === '部分成功') && item.occurredAt <= run.createdAt && (!run.data?.traceStart || item.occurredAt.slice(0, 10) >= run.data.traceStart) && (!run.data?.traceEnd || item.occurredAt.slice(0, 10) <= run.data.traceEnd));
    if (!record) return [];
    return [{ input: record.input, output: record.output, reason: '回答指出失败原因，但未说明用户后续可执行的处理方式。' }];
  }
  function seedComparisonRun() {
    const task = taskRecords.find((item) => item.id === 'EV-20260803-017');
    const id = 'RUN-HISTORY-017-COMPARE';
    if (!task?.manifest || task.runHistory.some((run) => run.runId === id)) return;
    const latest = task.manifest;
    const previous = cloneRunManifest(latest);
    const ms = Date.parse(latest.createdAt.replace(' ', 'T') + '+08:00') - 3600000;
    const stamp = (value) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(value));
    previous.runId = id;
    previous.status = '已完成';
    previous.progress = 100;
    previous.createdAt = stamp(ms);
    previous.executor.completedAt = stamp(ms + 202000);
    previous.duration = '3 分 22 秒';
    previous.object.version = 'V2';
    latest.data.sampleSetId = `${latest.data.datasetId}@${latest.data.datasetVersion}:fixed:${latest.data.sampleCount}`;
    previous.data.sampleSetId = latest.data.sampleSetId;
    task.runHistory.splice(1, 0, previous);
    window.EvalState.taskRuns.push(previous);
  }
  window.EvalReportSamples = { key, examples, seedComparisonRun };
})();
