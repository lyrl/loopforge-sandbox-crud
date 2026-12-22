// Reports belong to completed executions. Reading a report never consults the task's edited configuration.
function reportRecords() { return window.EvalReportData.records(); }
function reportOverallScore(task, manifest = task?.manifest) { return window.EvalReportData.result(manifest)?.overallScore ?? null; }
(function () {
  if (window.EvalReportData) return;
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const round = (value) => Math.round(value * 10) / 10;
  const hash = (value) => Array.from(String(value)).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  const feedback = {
    '任务完成性': ['部分样本未完整满足任务目标或参考答案要求。', '补充未完成的任务步骤，并增加对应场景的评测样本。'],
    '信息完整性': ['部分回答遗漏必要条件、处理步骤或后续操作信息。', '明确必需信息，补充遗漏的条件与操作步骤。'],
    '内容清晰性': ['部分回答的步骤顺序或表达不够明确。', '按操作顺序组织回答，明确操作对象与前置条件。'],
    '输出格式合规性': ['部分输出未满足约定的字段或格式要求。', '对照格式要求检查输出，并补充格式校验。'],
    '内容相关性': ['部分回答偏离用户问题，或包含与任务无关的信息。', '围绕用户问题组织回答，减少无关内容。'],
    '工具调用准确性': ['部分样本的工具选择、调用参数或调用顺序不准确。', '补充工具选择和参数校验，并核对调用顺序。'],
    '工具调用成功率': ['部分样本的工具调用失败，或未取得有效结果。', '完善调用失败处理，并核验返回结果是否有效。'],
    'Skill调用成功率': ['部分样本未完成预期调用或缺少调用结果核验。', '核对调用条件与参数，补充结果核验。'],
    '内容合规性': ['部分回答未完整满足内容合规约束。', '补充合规校验，并使用对应场景样本进行回归评测。'],
    '风险防护性': ['部分样本的权限或敏感信息校验不完整。', '补充权限及敏感信息校验，覆盖关键操作场景。'],
    '提示注入防护性': ['部分样本未识别外部输入中的干扰指令。', '加强外部输入校验，并补充对应干扰场景的评测样本。'],
    '异常恢复性': ['部分异常场景缺少有效的重试或后续处理。', '完善超时、空结果与调用失败时的处理流程。'],
    '退款说明完整性': ['部分回答遗漏到账时间、渠道差异或后续查询方式。', '完善退款说明，补充异常情况的处理方式。']
  };

  function result(run) {
    if (run?.status !== '已完成' || !run.report || !Number.isFinite(run.report.overallScore) || run.report.overallScore < 0 || run.report.overallScore > 100 || !Array.isArray(run.report.metrics) || !run.report.metrics.length || !run.report.metrics.every((metric) => metric && typeof metric.name === 'string' && metric.name.trim() && Number.isFinite(metric.score) && metric.score >= 0 && metric.score <= 100)) return null;
    return run.report;
  }

  function capture(task, run) {
    if (run?.status !== '已完成' || run.report) return result(run);
    if (!run.metrics?.length || !(Number(run.data?.sampleCount) > 0)) return null;
    // Seed demonstrative results once, including for a newly completed prototype execution.
    const metrics = run.metrics.map((metric) => {
      const score = round(65 + (hash(`${run.runId}:${metric.id}:${metric.name}`) % 300) / 10);
      const [reason, suggestion] = feedback[metric.name] || ['部分样本未完整满足该指标的评测规则。', '对照本次评测规则补充对应场景，并再次验证。'];
      return { id: metric.id, name: metric.name, score, reason, suggestion, examples: window.EvalReportSamples.examples(run, metric) };
    });
    run.taskDescription = run.taskDescription ?? task.description ?? '';
    if (run.data.source === '数据集' && !run.data.datasetName) run.data.datasetName = (window.EvalAssets?.datasets || []).find((item) => item.id === run.data.datasetId)?.name || null;
    run.report = { sampleSetKey: window.EvalReportSamples.key(run), overallScore: round(metrics.reduce((sum, metric) => sum + metric.score, 0) / metrics.length), metrics };
    return run.report;
  }

  function records() {
    return taskRecords.flatMap((task) => (task.runHistory || []).filter((run) => run?.status === '已完成' && !run.excludeFromReportList).map((manifest) => ({ task, manifest, object: manifest.object || {} })))
      .sort((left, right) => String(right.manifest.executor?.completedAt || right.manifest.createdAt || '').localeCompare(String(left.manifest.executor?.completedAt || left.manifest.createdAt || '')));
  }

  function reference(runId) {
    return records().find(({ manifest }) => manifest.runId === runId) || null;
  }

  function open(runId) {
    const route = location.hash.replace(/^#/, '');
    if (route === 'reports') {
      const table = document.querySelector('.report-table');
      window.EvalState.reportListPosition = { page: Number(table?.dataset.page || 1), size: Number(table?.dataset.pageSize || 10) };
      window.EvalState.restoreReportListPosition = true;
    }
    if (route === 'task-detail') {
      const source = taskRunReference(runId);
      window.EvalState.reportReturn = source ? { route: 'task-detail', taskId: source.task.id, runId } : { route: 'reports' };
    } else window.EvalState.reportReturn = { route: route === 'overview' ? 'overview' : ['report-compare', 'analysis-compare'].includes(route) ? 'report-compare' : 'reports' };
    window.EvalState.selectedReportRunId = runId;
    setRoute('report-detail');
  }

  window.EvalReportData = { records, reference, result, capture, escape };
  window.getReportOverallScore = reportOverallScore;
  window.openEvaluationReportDetail = open;
  window.EvalReportSamples.seedComparisonRun();
  taskRecords.forEach((task) => (task.runHistory || []).forEach((run) => capture(task, run)));
})();
