// Report comparison is a contextual report page; the old navigation route remains compatible.
function completedReportOptions() { return window.EvalReportComparison.available(); }
function reportVersion(reference) { return reference?.manifest.object?.version || '—'; }
function healthReportsForAgent(agentId) {
  return completedReportOptions().filter(({ manifest }) => manifest.taskType === 'health' && manifest.object?.id === agentId)
    .sort((left, right) => reportVersion(left).localeCompare(reportVersion(right), undefined, { numeric: true }));
}
function reportComparisonData(left, right) {
  const model = window.EvalReportComparison.evaluate(left, right);
  if (!model) return { commonMetrics: [], onlyBaseline: [], onlyTarget: [], metrics: [] };
  return { commonMetrics: model.rows.filter((row) => row.left != null && row.right != null).map((row) => row.name),
    onlyBaseline: model.rows.filter((row) => row.right == null).map((row) => row.name), onlyTarget: model.rows.filter((row) => row.left == null).map((row) => row.name),
    metrics: model.rows.map((row) => [row.name, row.left, row.right, row.higher]) };
}
(function () {
  const escape = (value) => window.EvalReportData.escape(value ?? '—');
  const number = (value) => Number.isFinite(value) ? value.toFixed(1) : '—';
  const stateKey = (side) => side === 'baseline' ? 'compareBaselineReportId' : 'compareTargetReportId';
  const current = (side) => window.EvalReportComparison.reference(window.EvalState[stateKey(side)]);
  const typeName = run => run.taskType === 'health' ? '健康度评测' : '自定义评测';
  function input(side, title) {
    const run = current(side)?.manifest;
    const fields = run ? [['所属任务', run.taskName], ['评测对象', run.object?.name], ['对象版本', run.object?.version], ['任务版本', run.taskVersion], ['评测类型', typeName(run)], ['完成时间', run.executor?.completedAt]] : [];
    /* 2026-11-05 用户指出「报告下面的英文字段到底归属上面还是下面，你这样放着你自己看行吗」。
       改前 RUN ID 是一个孤立的蓝色链接按钮，夹在「报告 A」标题与字段列表之间：
       距上标题 14px、距下字段 0px —— 视觉上既像标题的副标题、又像操作按钮，
       完全看不出它是「这份报告的运行 ID」这条数据。
       改法：把 RUN ID 降为字段列表的**第一行**，与其它字段完全同构（label + value），
       归属由结构本身表达，不再靠间距暗示；链接能力保留（值仍是可点按钮）。 */
    const runIdRow = run
      ? `<div><dt>运行 ID</dt><dd><button class="link report-comparison-run" type="button" onclick="openEvaluationReportDetail('${escape(run.runId)}')">${escape(run.runId)}</button></dd></div>`
      : '';
    return `<section class="report-comparison-selection"><div class="report-comparison-selection-head"><b>${title}</b><button class="link" type="button" onclick="window.EvalReportPicker.open('${side}')">${run ? '更换报告' : '选择报告'}</button></div>${run ? `<dl class="report-comparison-summary">${runIdRow}${fields.map(([label, value]) => `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>` : `<button type="button" class="report-comparison-empty-selection" onclick="window.EvalReportPicker.open('${side}')">选择一份已完成的评测报告</button>`}</section>`;
  }
  function metadata(model) {
    const a = model.left.manifest, b = model.right.manifest;
    const type = (run) => run.taskType === 'health' ? '健康度评测' : '自定义评测';
    const rows = [['运行 ID', a.runId, b.runId], ['所属任务', a.taskName, b.taskName], ['评测类型', type(a), type(b)], ['评测对象', a.object?.name, b.object?.name], ['对象版本', a.object?.version, b.object?.version], ['任务版本', a.taskVersion, b.taskVersion], ['评测样本', a.data?.sampleCount != null ? `${a.data.sampleCount} 条` : '—', b.data?.sampleCount != null ? `${b.data.sampleCount} 条` : '—'], ['完成时间', a.executor?.completedAt, b.executor?.completedAt]];
    if (a.taskType !== 'health' || b.taskType !== 'health') {
      const scope = (run) => run.taskType === 'health' ? '—' : run.data?.source === '数据集' ? run.data.datasetName || '—' : run.data?.traceStart && run.data?.traceEnd ? `${run.data.traceStart} 至 ${run.data.traceEnd}` : '—';
      rows.push(['评测数据集 / 轨迹时间范围', scope(a), scope(b)]);
    }
    return `<section class="eval-section"><div class="section-head"><span>报告信息</span><div class="report-comparison-links"><button class="link" onclick="openEvaluationReportDetail('${escape(a.runId)}')">查看报告 A</button><button class="link" onclick="openEvaluationReportDetail('${escape(b.runId)}')">查看报告 B</button></div></div><div class="table-scroll"><table class="table compact-table report-comparison-context-table" data-no-pagination="true"><colgroup><col style="width:160px"><col style="width:calc(50% - 160px)"><col style="width:50%"></colgroup><thead><tr><th>对比项</th><th>报告 A</th><th>报告 B</th></tr></thead><tbody>${rows.map(([key, left, right]) => `<tr class="${left !== right ? 'is-different' : ''}"><th>${key}</th><td>${escape(left)}</td><td>${escape(right)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }
  function comparisonDifferenceLabel(value) {
    return ({
      '评测样本不同': '评测样本范围不同',
      '未确认两次评测使用相同样本': '样本范围未确认',
      '评测规则未完整保存': '评测规则信息不完整'
    })[value] || value;
  }
  function conclusion(model) {
    const overall = model.comparable
      ? `两份报告在 ${model.comparedMetricCount} 项共同指标上具备直接比较条件。`
      : model.comparedMetricCount
        ? `两份报告有 ${model.comparedMetricCount} 项共同指标，但比较条件不完全一致，结果适合用于定位差异。`
        : '两份报告没有足够的共同指标，暂时无法形成有效的整体判断。';
    const scoreSummary = `报告 A 在 ${model.leftHigherCount} 项指标上得分更高，报告 B 在 ${model.rightHigherCount} 项指标上得分更高，${model.equalScoreCount} 项指标得分相同。`;
    const coverage = model.singleSideMetricCount ? `另有 ${model.singleSideMetricCount} 项指标仅在一份报告中配置，无法进行两侧比较。` : '两份报告的指标覆盖范围一致。';
    /* 2026-11-05 用户要求「对比结论按照内容换行，你不要都堆一行」。
       改前是把四段「标签：内容」用空格连成一个文本流，靠浏览器自动折行 →
       四段挤在一起、读不出分界（用户截图可见）。
       现改为**每段一个 <p>**，标签加粗、内容跟在后面，四段各占一行。
       同时修掉文案重复：「比较条件：比较条件包括：」→ 只保留外层前缀。 */
    const condition = model.differences.length ? `${model.differences.map(comparisonDifferenceLabel).join('、')}。` : '';
    const lines = [
      ['整体结论', overall],
      ['指标结果', scoreSummary],
      ['指标覆盖', coverage]
    ];
    if (condition) lines.push(['比较条件', condition]);
    const rendered = lines.map(([label, text]) => `<p><strong>${label}：</strong>${escape(text)}</p>`).join('');
    return `<section class="eval-section report-comparison-conclusion"><div class="section-head"><span>对比结论</span></div><div class="report-comparison-markdown">${rendered}</div></section>`;
  }
  function results(model) {
    const scoreClass = side => model.overallHigher === side ? 'score-higher' : '';
    const rows = model.rows.map((row) => {
      const leftClass = row.higher === 'left' ? 'score-higher' : '';
      const rightClass = row.higher === 'right' ? 'score-higher' : '';
      return `<tr><td>${escape(row.name)}</td><td class="${leftClass}">${number(row.left)}</td><td class="${rightClass}">${number(row.right)}</td></tr>`;
    }).join('');
    return `<div class="report-comparison-result"><section class="report-comparison-score"><div class="${scoreClass('left')}"><span>报告 A 综合得分</span><b>${number(model.leftScore)}</b>${model.overallHigher === 'left' && Number.isFinite(model.leftScore) && Number.isFinite(model.rightScore) ? '<small>较高</small>' : ''}</div><div class="${scoreClass('right')}"><span>报告 B 综合得分</span><b>${number(model.rightScore)}</b>${model.overallHigher === 'right' && Number.isFinite(model.leftScore) && Number.isFinite(model.rightScore) ? '<small>较高</small>' : ''}</div></section>${metadata(model)}<section class="eval-section"><div class="section-head"><span>指标对比</span></div><div class="table-scroll"><table class="table compact-table report-comparison-metrics-table" data-no-pagination="true"><colgroup><col style="width:160px"><col style="width:calc(50% - 160px)"><col style="width:50%"></colgroup><thead><tr><th>评测指标</th><th>报告 A 得分</th><th>报告 B 得分</th></tr></thead><tbody>${rows}</tbody></table></div></section>${conclusion(model)}</div>`;
  }
  function page() {
    const left = current('baseline'), right = current('target');
    const model = window.EvalState.compareSearchExecuted ? window.EvalReportComparison.evaluate(left, right) : null;
    const enabled = left && right && left.manifest.runId !== right.manifest.runId;
    const empty = `<div class="empty-state report-comparison-prompt" ${model ? 'hidden' : ''}><b>选择两份报告后查看对比结果</b></div>`;
    return `<div class="content-narrow eval-page report-comparison-page">${breadcrumb('报告对比', '评测报告')}<section class="report-comparison-controls">${input('baseline', '报告 A')}${input('target', '报告 B')}</section><div class="report-comparison-toolbar"><div class="report-comparison-actions"><button class="btn primary" data-compare-action ${enabled ? '' : 'disabled'} onclick="runCompareSearch()">对比分析</button><button class="btn" onclick="resetCompareSearch()">重置</button></div></div>${empty}${model ? results(model) : ''}</div>`;
  }
  function select(side, runId) {
    if (!['baseline', 'target'].includes(side)) return false;
    const found = window.EvalReportComparison.reference(runId);
    if (!found) { showToast('报告不存在或未保存评测结果'); return false; }
    const otherSide = side === 'baseline' ? 'target' : 'baseline';
    if (current(otherSide)?.manifest.runId === runId) { showToast('请选择两份不同的评测报告'); return false; }
    if (current(side)?.manifest.runId === runId) return true;
    window.EvalState[stateKey(side)] = found.manifest.runId;
    window.EvalState.compareSearchExecuted = false;
    window.EvalRuntime.render();
    return true;
  }
  function compare() {
    const a = current('baseline'), b = current('target');
    if (!a || !b) { showToast('请选择两份有效的评测报告'); return; }
    if (a.manifest.runId === b.manifest.runId) { showToast('请选择两份不同的评测报告'); return; }
    window.EvalState.compareSearchExecuted = true;
    window.EvalRuntime.render();
  }
  function reset() {
    window.EvalState.compareBaselineReportId = null;
    window.EvalState.compareTargetReportId = null;
    window.EvalState.compareSearchExecuted = false;
    window.EvalRuntime.render();
  }
  window.EvalComparisonPage = { page, select, compare, reset };
  window.selectCompareReportInput = select;
  window.runCompareSearch = compare;
  window.resetCompareSearch = reset;
  window.EvalRuntime.register({ 'analysis-compare': page, 'report-compare': page });
})();
