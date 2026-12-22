(function () {
  if (window.EvalReportPicker) return;
  const escape = value => window.EvalReportData.escape(value ?? '—');
  const key = side => side === 'baseline' ? 'compareBaselineReportId' : 'compareTargetReportId';
  let state = null, layer = null, trigger = null, overflow = '';
  function close() {
    if (!layer) return;
    layer.remove(); layer = null; state = null;
    document.removeEventListener('keydown', onKey);
    if (document.body.style) document.body.style.overflow = overflow;
    if (trigger?.isConnected !== false) trigger?.focus?.();
    trigger = null;
  }
  function onKey(event) {
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab' || !layer) return;
    const controls = [...layer.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled])')].filter(control => !control.closest('[hidden]'));
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  function candidates() {
    const query = (state?.query || '').toLowerCase();
    return window.EvalReportComparison.available().filter(({ task, manifest: run }) =>
      (!state.type || run.taskType === state.type) && [run.runId, run.taskName, task.name, run.object?.name].some(value => String(value || '').toLowerCase().includes(query)));
  }
  function content() {
    const otherId = window.EvalState[key(state.side === 'baseline' ? 'target' : 'baseline')];
    const rows = candidates().map(({ manifest: run }) => {
      const disabled = run.runId === otherId;
      return `<tr ${disabled ? 'class="report-picker-disabled" title="另一侧已选择此报告"' : ''}><td><input type="radio" name="report-picker-run" aria-label="选择 ${escape(run.runId)}" value="${escape(run.runId)}" ${state.selected === run.runId ? 'checked' : ''} ${disabled ? 'disabled' : ''} onchange="window.EvalReportPicker.choose(this.value)"></td><td>${escape(run.runId)}</td><td title="${escape(run.taskName)}">${escape(run.taskName)}</td><td>${run.taskType === 'health' ? '健康度评测' : '自定义评测'}</td><td>${escape(run.object?.name)}</td><td>${escape(run.object?.version)}</td><td>${escape(run.taskVersion)}</td><td>${window.EvalReportData.result(run).overallScore.toFixed(1)}</td><td>${escape(run.executor?.completedAt)}</td></tr>`;
    }).join('');
    const cols = [56, 180, 200, 104, 140, 80, 80, 84, 168];
    return `<div class="query-search-box"><div class="query-filter query-primary"><div class="query-fields"><label class="query-field"><span>搜索关键词</span><input class="form-control" data-report-picker-search value="${escape(state.draft)}" placeholder="请输入运行 ID/所属任务/评测对象" oninput="window.EvalReportPicker.draft(this.value)" onkeydown="if(event.key === 'Enter') window.EvalReportPicker.search()"></label><label class="query-field"><span>评测类型</span><select class="form-control" onchange="window.EvalReportPicker.filter(this.value)">${[['', '全部'], ['health', '健康度评测'], ['custom', '自定义评测']].map(([value, label]) => `<option value="${value}" ${state.type === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div><div class="query-search-actions"><button class="btn primary" onclick="window.EvalReportPicker.search()">查询</button><button class="btn" onclick="window.EvalReportPicker.reset()">重置</button></div></div></div><div class="table-scroll"><table class="table compact-table report-picker-table" ${rows ? '' : 'data-no-pagination="true"'}><colgroup>${cols.map(width => `<col style="width:${width}px">`).join('')}</colgroup><thead><tr>${['选择', '运行 ID', '所属任务', '评测类型', '评测对象', '对象版本', '任务版本', '综合得分', '完成时间'].map(label => `<th>${label}</th>`).join('')}</tr></thead><tbody>${rows || '<tr><td colspan="9" class="empty-cell">暂无符合条件的报告</td></tr>'}</tbody></table></div>`;
  }
  function render() {
    if (!layer) return;
    const body = layer.querySelector('.drawer-body');
    if (body) body.innerHTML = content();
    const confirm = layer.querySelector('[data-report-picker-confirm]');
    if (confirm) confirm.disabled = !state.selected;
    enhanceTablePagination();
  }
  function open(side) {
    if (!['baseline', 'target'].includes(side)) return false;
    close();
    const label = side === 'baseline' ? '报告 A' : '报告 B';
    state = { side, selected: window.EvalState[key(side)] || null, draft: '', query: '', type: '' };
    trigger = document.activeElement;
    layer = document.createElement('div');
    layer.className = 'drawer-layer report-picker-layer';
    layer.innerHTML = `<section class="drawer report-picker-drawer" role="dialog" aria-modal="true" aria-label="选择${label}"><div class="drawer-header"><span>选择${label}</span><button type="button" class="report-picker-close" aria-label="关闭报告选择" onclick="window.EvalReportPicker.close()"><svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg></button></div><div class="drawer-body eval-page">${content()}</div><div class="drawer-footer"><span class="report-picker-selected" data-report-picker-selected>${state.selected ? `已选择：${escape(state.selected)}` : ''}</span><button class="btn" onclick="window.EvalReportPicker.close()">取消</button><button class="btn primary" data-report-picker-confirm ${state.selected ? '' : 'disabled'} onclick="window.EvalReportPicker.confirm()">确定</button></div></section>`;
    const host = layer;
    host.onclick = event => { if (event.target === host) close(); };
    overflow = document.body.style?.overflow || '';
    if (document.body.style) document.body.style.overflow = 'hidden';
    document.body.appendChild(layer);
    document.addEventListener('keydown', onKey);
    enhanceTablePagination();
    layer.querySelector('[data-report-picker-search]')?.focus();
    return true;
  }
  function choose(runId) {
    if (!state || !window.EvalReportComparison.reference(runId)) return false;
    const otherId = window.EvalState[key(state.side === 'baseline' ? 'target' : 'baseline')];
    if (runId === otherId) { showToast('请选择两份不同的评测报告'); return false; }
    state.selected = runId;
    const button = layer.querySelector('[data-report-picker-confirm]');
    if (button) button.disabled = false;
    const label = layer.querySelector('[data-report-picker-selected]');
    if (label) label.textContent = `已选择：${runId}`;
    return true;
  }
  function confirm() {
    if (!state?.selected || !window.EvalReportComparison.reference(state.selected)) { showToast('请选择有效的评测报告'); return false; }
    const { side, selected } = state;
    if (selected === window.EvalState[key(side === 'baseline' ? 'target' : 'baseline')]) { showToast('请选择两份不同的评测报告'); return false; }
    close();
    return window.EvalComparisonPage.select(side, selected);
  }
  function draft(value) { if (state) state.draft = String(value); }
  function search() { if (state) { state.query = state.draft.trim(); render(); } }
  function filter(value) { if (state) { state.type = ['', 'health', 'custom'].includes(value) ? value : ''; render(); } }
  function reset() { if (state) { state.draft = ''; state.query = ''; state.type = ''; render(); } }
  window.EvalReportPicker = { open, close, choose, confirm, draft, search, filter, reset };
  window.addEventListener('hashchange', close);
})();
