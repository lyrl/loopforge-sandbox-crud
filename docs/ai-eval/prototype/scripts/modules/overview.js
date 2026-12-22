(function () {
  if (window.EvalOverview) return;
  const escape = value => window.EvalReportData.escape(value == null || value === '' ? '—' : value);
  const attr = value => window.EvalReportData.escape(JSON.stringify(value));
  const state = () => window.EvalState;
  let model = null;
  function filters() {
    if (!state().overviewFilters) state().overviewFilters = window.EvalOverviewData.defaults();
    if (!state().overviewDraft) state().overviewDraft = { ...state().overviewFilters };
    return state().overviewFilters;
  }
  function filterBar() {
    const draft = state().overviewDraft;
    const today = window.EvalOverviewData.defaults().end;
    return `<div class="overview-filter"><label><span>统计时间</span><select class="form-control overview-range-select" aria-label="统计时间" onchange="window.EvalOverview.preset(this.value)">${[['7', '近 7 天'], ['30', '近 30 天'], ['custom', '自定义']].map(([value, label]) => `<option value="${value}" ${draft.preset === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><div class="overview-date-range"><input class="form-control" type="date" aria-label="统计开始日期" max="${today}" value="${draft.start}" onchange="window.EvalOverview.date('start', this.value)"><span>至</span><input class="form-control" type="date" aria-label="统计结束日期" max="${today}" value="${draft.end}" onchange="window.EvalOverview.date('end', this.value)"></div><label><span>评测类型</span><select class="form-control" aria-label="评测类型" onchange="window.EvalOverview.type(this.value)">${[['all', '全部'], ['health', '健康度评测'], ['custom', '自定义评测']].map(([value, label]) => `<option value="${value}" ${draft.type === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><div class="overview-filter-actions"><button class="btn primary" onclick="window.EvalOverview.query()">查询</button><button class="btn" onclick="window.EvalOverview.reset()">重置</button></div></div>`;
  }
  function statistics() {
    const c = model.counts;
    const cards = [
      ['发起运行', c.total, '次', `其中运行中 ${c.running} 次`, {}, ''],
      ['已完成', c.completed, '次', '', { status: '已完成' }, 'is-success'],
      ['已失败', c.failed, '次', '含执行异常和手动停止', { status: '已失败' }, 'is-danger'],
      ['执行成功率', c.successRate == null ? '—' : c.successRate.toFixed(1), c.successRate == null ? '' : '%', `已完成 / 已结束（${c.completed} / ${c.completed + c.failed}）`, null, '']
    ];
    return `<div class="overview-statistics">${cards.map(([label, value, unit, note, drill, tone]) => `<${drill ? 'button' : 'div'} class="overview-stat ${tone}" ${drill ? `type="button" onclick="window.EvalOverview.drill(${attr(drill)})"` : ''}><span class="overview-stat-label">${label}</span><span class="overview-stat-value"><strong>${value}</strong><span>${unit}</span></span><span class="overview-stat-note">${note}</span></${drill ? 'button' : 'div'}>`).join('')}</div>`;
  }
  function charts() {
    const trend = model.cohort.length ? '<div class="overview-chart" data-overview-chart="trend" role="img" aria-label="评测运行趋势"></div>' : '<div class="overview-chart-empty"><b>所选时间内暂无运行</b><span>可调整统计时间或发起评测</span></div>';
    const failures = model.failureGroups.length ? '<div class="overview-chart" data-overview-chart="failure" role="img" aria-label="失败运行按所属任务分布"></div>' : `<div class="overview-chart-empty"><b>${model.cohort.length ? '所选时间内暂无失败运行' : '暂无失败运行数据'}</b><span>${model.cohort.length ? '已完成和运行中的记录可在下方查看' : '调整统计时间后查看'}</span></div>`;
    return `<div class="overview-charts"><section class="overview-chart-section"><div class="overview-section-heading"><h2>运行趋势</h2></div>${trend}</section><section class="overview-chart-section"><div class="overview-section-heading"><h2>失败运行分布</h2></div>${failures}</section></div>`;
  }
  function duration(item) {
    if (item.run.status === '运行中') return '执行中';
    if (item.seconds == null) return '—';
    const s = item.seconds;
    return `${s >= 3600 ? `${Math.floor(s / 3600)} 小时 ` : ''}${s >= 60 ? `${Math.floor(s % 3600 / 60)} 分 ` : ''}${s % 60} 秒`;
  }
  function records() {
    const selection = state().overviewDrill || {};
    const bucket = model.trend.find(item => item.key === selection.bucket);
    const rows = model.cohort.filter(item => (!selection.status || item.run.status === selection.status) && (!selection.taskId || item.task.id === selection.taskId) && (!bucket || item.startMs >= bucket.start && item.startMs < bucket.end));
    const labels = [selection.status, selection.taskId && model.cohort.find(item => item.task.id === selection.taskId)?.task.name, bucket && `${window.EvalOverviewData.dayKey(bucket.start)} 至 ${window.EvalOverviewData.dayKey(bucket.end - 1)}`].filter(Boolean);
    const body = rows.map(item => {
      const { task, run } = item;
      const tone = run.status === '已完成' ? 'success' : run.status === '已失败' ? 'fail' : 'info';
      return `<tr><td><button class="link table-primary-link" onclick="window.EvalOverview.${item.hasReport ? 'openReport' : 'openRun'}('${escape(run.runId)}')">${escape(run.runId)}</button></td><td><button class="link table-primary-link" title="${escape(task.name)}" onclick="openTask('${escape(task.id)}')">${escape(task.name)}</button></td><td>${run.taskType === 'health' ? '健康度评测' : '自定义评测'}</td><td title="${escape(run.object?.name)}">${escape(run.object?.name)}</td><td><span class="status ${tone}">${run.status}</span></td><td>${escape(run.createdAt)}</td><td>${escape(run.executor?.completedAt)}</td><td>${duration(item)}</td></tr>`;
    }).join('');
    return `<section class="overview-records" id="overview-run-records"><div class="overview-section-heading"><div class="overview-heading-group"><h2>运行记录</h2>${labels.length ? `<span class="overview-record-filter">${escape(labels.join(' · '))}</span><button class="link" onclick="window.EvalOverview.drill({})">清除筛选</button>` : ''}</div></div><div class="table-scroll"><table class="table compact-table overview-records-table" ${rows.length ? '' : 'data-no-pagination="true"'}><colgroup>${[200, 230, 106, 145, 88, 174, 174, 110].map(width => `<col style="width:${width}px">`).join('')}</colgroup><thead><tr>${['运行 ID', '所属任务', '评测类型', '评测对象', '运行状态', '开始时间', '结束时间', '耗时'].map(label => `<th>${label}</th>`).join('')}</tr></thead><tbody>${body || '<tr><td colspan="8" class="empty-cell">暂无符合条件的运行记录</td></tr>'}</tbody></table></div></section>`;
  }
  function page() {
    model = window.EvalOverviewData.build(filters());
    return `<div class="content-narrow eval-page evaluation-overview">${pageHead('评测概览')}${filterBar()}${statistics()}${charts()}${records()}</div>`;
  }
  function preset(value) {
    if (!['7', '30', 'custom'].includes(value)) return;
    if (value !== 'custom') state().overviewDraft = { ...window.EvalOverviewData.defaults(Date.now(), Number(value)), type: state().overviewDraft.type };
    else state().overviewDraft.preset = value;
    window.EvalRuntime.render();
  }
  function date(field, value) {
    if (!['start', 'end'].includes(field)) return;
    state().overviewDraft[field] = value; state().overviewDraft.preset = 'custom';
    const select = document.querySelector('.overview-range-select'); if (select) select.value = 'custom';
  }
  function type(value) { state().overviewDraft.type = value; }
  function query() {
    try { window.EvalOverviewData.build(state().overviewDraft); }
    catch (error) { showToast(error.message); return false; }
    state().overviewFilters = { ...state().overviewDraft }; state().overviewDrill = {};
    window.EvalRuntime.render(); return true;
  }
  function reset() { state().overviewFilters = window.EvalOverviewData.defaults(); state().overviewDraft = { ...state().overviewFilters }; state().overviewDrill = {}; window.EvalRuntime.render(); }
  function drill(selection) { state().overviewDrill = selection || {}; state().overviewScrollRecords = true; window.EvalRuntime.render(); }
  function openRun(runId) {
    const ref = taskRunReference(runId); if (!ref) { showToast('运行记录不存在'); return; }
    state().selectedTaskId = ref.task.id; state().selectedRunId = runId; state().taskDetailTab = 'runs'; setRoute('task-detail');
  }
  function openReport(runId) { window.openEvaluationReportDetail(runId); }
  function mount() {
    window.EvalOverviewCharts.mount(model);
    if (state().overviewScrollRecords) { document.querySelector('#overview-run-records')?.scrollIntoView?.({ block: 'start' }); state().overviewScrollRecords = false; }
  }
  window.EvalOverview = { page, mount, preset, date, type, query, reset, drill, openRun, openReport };
  window.openEvaluationRun = openRun;
  window.openEvaluationReport = openReport;
  window.selectOverviewTimeRange = value => preset(value.includes('30') ? '30' : '7');
  window.EvalRuntime.register({ overview: page });
})();
