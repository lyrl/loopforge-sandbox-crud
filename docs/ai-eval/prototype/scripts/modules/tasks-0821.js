(function () {
  /* L-B21：任务详情标题行需要 task.name 作为 h1 文案，必须做 HTML 转义。
     注意不能用全局 escape()——那是 URL 编码，会把中文变成 %uXXXX（实测 h1 显示成 %u667A%u80FD…）。 */
  function taskDetailEscape0821(value) {
    return String(value == null || value === '' ? '—' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  function metricDisplay0821(metric) {
    return `${metric.id || 'MET-HISTORY'} · ${metric.name || '历史指标'}`;
  }

  function retestContextNotice() {
    const retest = window.EvalState.retestContext;
    if (!retest) return '';
    const metrics = retest.metrics.map(metricDisplay0821).join('、');
    return `<section class="eval-section retest-context-section"><div class="section-head"><span>异常复测来源</span></div><div class="decision-notice neutral"><b>基于异常运行 ${retest.sourceRunId} 创建复测。</b><p>沿用原对象版本、原指标规则快照与原数据快照；本次仅重跑异常样本范围。</p></div><div class="task-detail-summary"><div><span>原评测对象</span><b>${retest.object.name} · ${retest.object.version}</b></div><div><span>原评测指标</span><b>${metrics}</b></div><div><span>原数据快照</span><b>${retest.datasetSnapshot}</b></div></div></section>`;
  }

  const createAndRunTaskBase0821 = window.createAndRunTask;
  function createAndRunTask() {
    const created = createAndRunTaskBase0821();
    if (!created) return false;
    const selected = typeof selectedTaskRecord === 'function' ? selectedTaskRecord() : null;
    if (selected?.manifest?.metrics) {
      selected.manifest.metrics.forEach((metric) => { delete metric.version; delete metric.scoringReason; delete metric.scoringReasonRules; });
      (selected.runHistory || []).forEach((run) => run.metrics?.forEach((metric) => { delete metric.version; delete metric.scoringReason; delete metric.scoringReasonRules; }));
    }
    window.EvalState.objectVersionForEvaluation = null;
    return true;
  }

  function taskDetailPage0821() {
    const selected = typeof selectedTaskRecord === 'function' ? selectedTaskRecord() : null;
    const task = selected ? taskRecordByReference(selected.id) : null;
    const requestedTab = window.EvalState.taskDetailTab || 'basic';
    const active = ['basic', 'runs', 'versions'].includes(requestedTab) ? requestedTab : 'basic';
    if (active !== requestedTab) window.EvalState.taskDetailTab = active;
    if (!task) return h`<div class="content-narrow eval-page agentloop-task-detail-page">${pageHead('评测任务详情', '', '评测任务')}<section class="eval-section"><div class="empty-state"><b>请先从任务列表选择一条评测任务。</b><p>点击任务名称可直接查看详情。</p><button class="btn" onclick="setRoute('tasks')">返回任务列表</button></div></section></div>`;
    /* 2026-11-04 用户要求：去掉「基本信息 / 运行记录 / 版本记录」选项卡，
       三块内容上下排在同一页（与 metric-detail 的处理一致）。
       规范依据：独立详情页.md:56「分区按业务重要性自上而下排列」、
       :71 相邻分区间距 24px、:103 固定区块顺序 PageHeader > Section(s)。
       三块各自已带 section-head（基本信息 / 运行记录 / 版本记录），无需补标题。
       ⚠ taskDetailTab 状态与 switchTaskDetailTab 保留：任务新建/编辑回跳后仍会写它，
         只是本页不再用它决定显示哪一块。 */
    const content = `${taskBasicInfo(task)}${window.EvalTaskRuns.render(task)}${window.EvalTaskVersions.render(task)}`;
    return h`<div class="content-narrow eval-page agentloop-task-detail-page">${pageHead('评测任务详情', '', '评测任务', taskDetailEscape0821(task.name))}${content}${typeof retestResultComparison === 'function' ? retestResultComparison(task.manifest) : ''}</div>`;
  }

  if (window.EvalAssets?.metrics) window.EvalAssets.metrics.forEach((metric) => delete metric.version);
  window.createAndRunTask = createAndRunTask;
  window.EvalRuntime.register({ tasks: tasksPage, 'task-new': taskNewPage, 'task-detail': taskDetailPage0821, 'task-edit': taskEditPage });
})();

