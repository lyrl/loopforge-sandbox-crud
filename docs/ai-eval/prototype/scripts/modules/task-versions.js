// Task configuration versions are independent of execution snapshots and live Agent releases.
(function () {
  if (window.EvalTaskVersions) return;
  const escape = (value) => String(value == null || value === '' ? '—' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const metricNames = (config) => [...new Set((config.metrics || []).map((metric) => typeof metric === 'string' ? metric : metric.name).filter(Boolean))].sort();
  const canonical = () => taskRecordByReference(window.EvalState.selectedTaskId || selectedTaskRecord()?.id);
  let selection = { taskId: null, versions: [] };
  let layer = null;
  let trigger = null;
  let overflow = '';
  let overlayContext = null;

  function fingerprint(config) {
    const data = config.data || {};
    return JSON.stringify({ name: String(config.name || '').trim(), description: String(config.description || '').trim(), taskType: config.taskType, objectId: config.object?.id, source: config.taskType === 'health' ? null : data.source,
      samples: data.source === '数据集' ? { datasetId: data.datasetId } : config.taskType === 'health' ? null : { start: data.traceStart || null, end: data.traceEnd || null },
      metrics: metricNames(config) });
  }

  function fields(config) {
    const data = config.data || {};
    const rows = [['任务名称', config.name], ['任务描述', config.description || ''], ['评测对象', config.object?.name, config.object?.id]];
    if (config.taskType !== 'health') {
      rows.push(['样本来源', data.source]);
      if (data.source === '数据集') rows.push(['评测数据集', data.datasetName || data.datasetId, data.datasetId]);
      else rows.push(['轨迹时间范围', data.traceStart && data.traceEnd ? `${data.traceStart} 至 ${data.traceEnd}` : null]);
    }
    rows.push(['评测指标', metricNames(config).join('\n')]);
    return rows;
  }

  function selected(task) {
    if (selection.taskId !== task.id) selection = { taskId: task.id, versions: [] };
    selection.versions = selection.versions.filter((version) => task.versionHistory.some((item) => item.version === version && item.config));
    return selection.versions;
  }

  function rollbackIssue(task, item) {
    if (!item?.config) return '该版本未保存配置，无法回滚';
    if (item.version === task.version) return '当前版本无需回滚';
    const config = item.config;
    if (!String(config.name || '').trim()) return '历史版本的任务名称缺失，无法回滚';
    const current = task.currentConfig || taskConfigSnapshot(task);
    if (config.object?.id !== current.object.id || config.taskType !== current.taskType) return '历史版本的评测对象或任务类型不匹配';
    if (!taskObjects.some((object) => object.id === current.object.id)) return '评测对象已不可用';
    if (!metricNames(config).length || metricNames(config).some((name) => !metricByName(name) || metricByName(name).status === '禁用')) return '历史版本包含不可用的评测指标';
    if (config.taskType !== 'health' && !['Trace', '数据集'].includes(config.data?.source)) return '历史版本的样本来源不可用';
    if (config.data?.source === '数据集' && !(window.EvalAssets?.datasets || []).some((dataset) => dataset.id === config.data.datasetId)) return '历史版本引用的数据集已不可用';
    if (config.taskType !== 'health' && config.data?.source === 'Trace' && (!config.data.traceStart || !config.data.traceEnd || config.data.traceStart > config.data.traceEnd)) return '历史版本的轨迹时间范围不完整';
    if (fingerprint(current) === fingerprint(config)) return '该版本与当前配置一致，无需回滚';
    return '';
  }

  function render(task) {
    const checked = selected(task);
    const history = task.versionHistory || [];
    const rows = history.map((item) => {
      const current = item.version === task.version;
      const unavailable = !item.config;
      const issue = rollbackIssue(task, item);
      const view = `<button type="button" class="link" ${unavailable ? 'disabled title="该版本未保存配置"' : `onclick="window.EvalTaskVersions.view('${escape(item.version)}')"`}>${escape(item.version)}</button>`;
      const action = current ? '—' : `<button type="button" class="link" ${issue ? `disabled title="${escape(issue)}"` : `onclick="rollbackTaskVersion('${escape(item.version)}')"`}>回滚</button>`;
      return `<tr><td><input type="checkbox" aria-label="选择任务版本 ${escape(item.version)} 用于对比" ${checked.includes(item.version) ? 'checked' : ''} ${unavailable ? 'disabled title="该版本未保存配置"' : ''} onchange="toggleTaskVersionCompareSelection('${escape(item.version)}', this.checked, this)" /></td><td><span class="task-version-inline-tags">${view}${current ? '<span class="tag version-current-tag">当前</span>' : ''}</span></td><td class="task-version-summary">${escape(item.summary)}</td><td>${escape(item.operator)}</td><td>${escape(item.updatedAt)}</td><td>${action}</td></tr>`;
    }).join('');
    /* 2026-11-04 用户要求：「那个版本对比的按钮，你放在标题的右侧。有个右对齐的位置。」
       → 按钮从独立工具条移到 section-head 内右侧，与分区标题同行右对齐。
       规范：独立详情页.md:69 分区头为「竖条 + 标题」；按钮作为分区头右侧的操作位
       （同 .detail-header 的「标题左 / 操作右」结构，页面级与分区级一致）。 */
    return `<section class="eval-section task-version-history-section"><div class="section-head"><span>版本记录</span><button class="btn primary" type="button" data-task-version-compare onclick="runTaskVersionCompare()" ${checked.length === 2 ? '' : 'disabled'}>版本对比</button></div><div class="table-scroll"><table class="table compact-table task-version-table" ${history.length ? '' : 'data-no-pagination="true"'}><colgroup><col style="width:60px"><col style="width:150px"><col><col style="width:110px"><col style="width:180px"><col style="width:90px"></colgroup><thead><tr><th>选择</th><th>任务版本</th><th>变更说明</th><th>操作人</th><th>变更时间</th><th>操作</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="empty-cell">暂无版本记录</td></tr>'}</tbody></table></div></section>`;
  }

  function toggle(version, checked, checkbox) {
    const task = canonical();
    if (!task?.versionHistory.some((item) => item.version === version && item.config)) return;
    const values = selected(task).filter((value) => value !== version);
    if (checked && values.length === 2) {
      if (checkbox) checkbox.checked = false;
      showToast('最多选择两个任务版本进行对比');
      return;
    }
    if (checked) values.push(version);
    selection.versions = values;
    const button = document.querySelector('[data-task-version-compare]');
    if (button) button.disabled = values.length !== 2;
  }

  function close() {
    if (!layer) return;
    layer.remove();
    layer = null;
    overlayContext = null;
    document.removeEventListener('keydown', onKeydown);
    if (document.body.style) document.body.style.overflow = overflow;
    if (trigger?.isConnected !== false) trigger?.focus?.();
    trigger = null;
  }

  function onKeydown(event) {
    if (event.key === 'Escape') { event.preventDefault(); close(); return; }
    if (event.key !== 'Tab' || !layer) return;
    const controls = Array.from(layer.querySelectorAll('button:not([disabled]), input:not([disabled])'));
    const first = controls[0], last = controls[controls.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }

  function open(title, body, context, footer = '') {
    close();
    trigger = document.activeElement;
    const modal = context.kind === 'rollback';
    const host = document.createElement('div');
    host.className = modal ? 'modal-layer task-version-confirm-layer' : 'drawer-layer task-version-drawer-layer';
    host.setAttribute('role', 'presentation');
    /* 详情抽屉 §4 L94-117 唯一外壳：shell / header / title / close(固定 SVG) / body / footer。
       关闭按钮不得使用文字 x（§4 L117），必须用该节固定 SVG。 */
    const CLOSE_SVG = '<svg class="task-version-close-icon" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg>';
    // 抽屉形态补 Footer「关闭」按钮（§4.1 L126）；modal 形态沿用原 footer。
    const drawerFooter = `<div class="drawer-footer"><button class="btn" type="button" onclick="window.EvalTaskVersions.close()">关闭</button></div>`;
    host.innerHTML = `<section class="${modal ? 'modal task-version-confirm' : 'drawer task-version-drawer'}" role="dialog" aria-modal="true" aria-label="${escape(title)}" tabindex="-1"><div class="${modal ? 'modal-header' : 'drawer-header'}"><span>${escape(title)}</span><button class="task-version-close" type="button" aria-label="关闭${escape(title)}" onclick="window.EvalTaskVersions.close()">${CLOSE_SVG}</button></div><div class="${modal ? 'modal-body' : 'drawer-body'}">${body}</div>${modal ? (footer ? `<div class="modal-footer">${footer}</div>` : '') : drawerFooter}</section>`;
    host.onclick = (event) => { if (event.target === host) close(); };
    layer = host;
    overlayContext = context;
    overflow = document.body.style?.overflow || '';
    if (document.body.style) document.body.style.overflow = 'hidden';
    document.body.appendChild(host);
    document.addEventListener('keydown', onKeydown);
    /* 打开后焦点进入抽屉（详情抽屉 §6.4 L295「打开后焦点进入抽屉，关闭后返回触发按钮」）。
       焦点落在抽屉容器（tabindex=-1）而非首个按钮：容器不显示焦点框，
       既满足「焦点已在抽屉内、Tab 不会跑回页面」，又不会一打开就出现蓝色按钮外框。 */
    const dialogEl = host.querySelector('[role="dialog"]');
    if (dialogEl) dialogEl.focus({ preventScroll: true });
  }

  function view(version) {
    const task = canonical();
    const item = task?.versionHistory.find((record) => record.version === version);
    if (!item?.config) { showToast('该版本未保存配置，无法查看'); return; }
    const rows = fields(item.config).map(([key, value]) => `<tr><th>${escape(key)}</th><td>${escape(value)}</td></tr>`).join('');
    open(`版本配置 ${item.version}`, `<table class="task-version-config-table"><tbody>${rows}</tbody></table>`, { kind: 'view', taskId: task.id });
  }

  function compare() {
    const task = canonical();
    if (!task) return;
    const values = selected(task);
    if (values.length !== 2) { showToast('请选择两个不同的任务版本'); return; }
    const entries = values.map((version) => task.versionHistory.find((item) => item.version === version));
    if (entries.some((item) => !item?.config)) { showToast('所选版本的配置未保存，无法对比'); return; }
    const [left, right] = entries;
    const valuesOf = (config) => new Map(fields(config).map(([key, value, identity]) => [key, { value, identity: identity ?? value ?? '' }]));
    const before = valuesOf(left.config), after = valuesOf(right.config);
    const keys = [...new Set([...before.keys(), ...after.keys()])];
    const changed = (key) => (before.get(key)?.identity || '') !== (after.get(key)?.identity || '');
    const rows = keys.map((key) => `<tr class="${changed(key) ? 'is-changed' : ''}"><th>${escape(key)}</th><td>${escape(before.get(key)?.value)}</td><td>${escape(after.get(key)?.value)}</td></tr>`).join('');
    const different = keys.some(changed);
    const body = `<div class="task-version-compare-tools"><label><input type="checkbox" onchange="window.EvalTaskVersions.onlyChanges(this.checked)">仅看差异</label></div><div class="table-scroll"><table class="task-version-config-table task-version-diff-table"><colgroup><col style="width:120px"><col><col></colgroup><thead><tr><th>配置项</th><th>${escape(left.version)}</th><th>${escape(right.version)}</th></tr></thead><tbody>${rows}<tr data-no-version-differences hidden><td colspan="3" class="empty-cell">未发现配置差异</td></tr></tbody></table></div>`;
    open('版本对比', body, { kind: 'compare', taskId: task.id, different });
  }

  function onlyChanges(checked) {
    if (overlayContext?.kind !== 'compare') return;
    layer.querySelectorAll('.task-version-diff-table tbody tr:not([data-no-version-differences])').forEach((row) => { row.hidden = checked && !row.classList.contains('is-changed'); });
    const empty = layer.querySelector('[data-no-version-differences]');
    if (empty) empty.hidden = !checked || overlayContext.different;
  }

  function requestRollback(version) {
    const task = canonical();
    const item = task?.versionHistory.find((record) => record.version === version);
    if (!task) return;
    const issue = rollbackIssue(task, item);
    if (issue) { showToast(issue); return; }
    /* 2026-11-04 用户指出「按照规范调整」——原实现用的是私有 .modal 外壳：
       × 关闭按钮 + Header 分割线 + Footer 分割线 + 圆角 6px + 两段正文 + 600px 宽，
       违反《确认弹窗》的多条禁止项（确认弹窗.md:27 禁止详情展示、:29 禁止 × 与分割线、
       :24 正文只用一段、:64 面板 420px）。
       改法：改用平台已合规的 kjConfirm（ui.js，样式在 form-standard.css 的 .kj-confirm-dialog），
       正文合并为一段，明确写出被操作对象（版本号）与后果，主按钮用动作词「确认回滚」。
       原「点击后由业务侧执行」的语义不变：onConfirm 仍调用同一套回滚逻辑。 */
    const next = nextTaskVersion(task);
    const message = `将使用 ${escape(version)} 的评测配置生成 ${escape(next)}；当前运行及历史报告不受影响，配置在下次启动时生效。`;
    window.kjConfirm({
      title: '确认回滚',
      message,
      confirmText: '确认回滚',
      cancelText: '取消',
      onConfirm: () => {
        // 复用原有回滚执行逻辑（校验、生成新版本、toast、重渲染都在 confirmRollback 内）
        overlayContext = { kind: 'rollback', taskId: task.id, version, currentVersion: task.version };
        confirmRollback();
      }
    });
  }

  function confirmRollback() {
    const context = overlayContext;
    const task = context?.kind === 'rollback' ? taskRecordByReference(context.taskId) : null;
    if (!task) return;
    const item = task.versionHistory.find((record) => record.version === context.version);
    const issue = task.version !== context.currentVersion ? '当前配置已更新，请重新选择回滚版本' : rollbackIssue(task, item);
    if (issue) { close(); showToast(issue); return; }
    const config = cloneTaskConfig(item.config);
    const current = task.currentConfig || taskConfigSnapshot(task);
    config.description = config.description || '';
    config.object = cloneTaskConfig(current.object);
    const newVersion = nextTaskVersion(task), now = taskTimestamp();
    applyTaskConfig(task, config);
    task.version = newVersion;
    task.updatedAt = now;
    task.versionHistory.unshift({ version: newVersion, summary: `从 ${item.version} 回滚生成`, updatedAt: now, operator: '当前用户', config: cloneTaskConfig(config) });
    close();
    selection = { taskId: task.id, versions: [] };
    showToast(`已生成任务版本 ${newVersion}，下次启动生效`);
    window.EvalRuntime.render();
  }

  function seedExamples() {
    const task = taskRecords.find((record) => record.id === 'EV-20260803-017');
    if (!task || task.versionHistory.length !== 1 || task.runHistory.length < 5) return;
    const current = cloneTaskConfig(task.currentConfig);
    const datasets = window.EvalAssets?.datasets || [];
    if (!datasets.some((item) => item.id === current.data.datasetId) || !datasets.some((item) => item.id === 'DATA-002')) return;
    const initial = cloneTaskConfig(current), middle = cloneTaskConfig(current);
    initial.data.datasetId = 'DATA-002';
    initial.data.datasetName = (window.EvalAssets.datasets || []).find((item) => item.id === 'DATA-002')?.name;
    initial.metrics = ['任务完成性'];
    middle.metrics = ['任务完成性'];
    const definitions = [
      { version: 'V3', config: current, summary: '增加退款说明完整性指标', updatedAt: task.runHistory[1].createdAt },
      { version: 'V2', config: middle, summary: '调整评测数据集', updatedAt: task.runHistory[3].createdAt },
      { version: 'V1', config: initial, summary: '创建评测任务', updatedAt: task.runHistory[4].createdAt }
    ];
    applyExamples(task, definitions);
  }

  function applyExamples(task, definitions) {
    task.versionHistory = definitions.map((item) => ({ ...item, operator: '当前用户', config: cloneTaskConfig(item.config) }));
    applyTaskConfig(task, definitions[0].config);
    task.version = definitions[0].version;
    task.updatedAt = definitions[0].updatedAt;
    task.runHistory.forEach((run, index) => {
      const entry = definitions[index < 2 ? 0 : index < 4 ? 1 : 2];
      run.taskVersion = entry.version;
      const dataset = (window.EvalAssets.datasets || []).find((item) => item.id === entry.config.data.datasetId);
      run.data = { ...run.data, ...entry.config.data, datasetVersion: dataset?.version || null,
        snapshotId: dataset ? `${dataset.id}@${dataset.version}-${run.runId}` : `${entry.config.data.traceSourceId}@${run.runId}` };
      run.metrics = entry.config.metrics.map((name) => metricRunSnapshot(metricByName(name), name));
    });
  }

  function seedTraceExamples() {
    const task = taskRecords.find((record) => record.id === 'EV-20260804-018');
    if (!task || task.versionHistory.length !== 1 || task.runHistory.length < 5) return;
    if (!metricByName('任务完成性') || !metricByName('工具调用成功率')) return;
    const current = cloneTaskConfig(task.currentConfig);
    current.data = { source: 'Trace', datasetId: null, datasetName: null, traceSourceId: 'TRACE-001', traceStart: '2026-08-04', traceEnd: '2026-08-07' };
    current.metrics = ['任务完成性', '工具调用成功率'];
    const middle = cloneTaskConfig(current), initial = cloneTaskConfig(current);
    middle.metrics = ['任务完成性'];
    initial.metrics = ['任务完成性'];
    initial.data.traceStart = '2026-08-01';
    initial.data.traceEnd = '2026-08-03';
    applyExamples(task, [
      { version: 'V3', config: current, summary: '增加工具调用成功率指标', updatedAt: task.runHistory[1].createdAt },
      { version: 'V2', config: middle, summary: '调整轨迹时间范围', updatedAt: task.runHistory[3].createdAt },
      { version: 'V1', config: initial, summary: '创建评测任务', updatedAt: task.runHistory.at(-1).createdAt }
    ]);
  }

  window.EvalTaskVersions = { render, fingerprint, rollbackIssue, view, compare, toggle, close, onlyChanges, requestRollback, confirmRollback };
  window.toggleTaskVersionCompareSelection = toggle;
  window.runTaskVersionCompare = compare;
  window.compareTaskVersion = (version) => toggle(version, true);
  window.clearTaskVersionCompare = close;
  window.rollbackTaskVersion = requestRollback;
  window.addEventListener('hashchange', close);
  seedExamples();
  seedTraceExamples();
})();
