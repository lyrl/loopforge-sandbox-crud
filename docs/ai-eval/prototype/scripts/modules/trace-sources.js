function traceSourceCatalog() {
  const assets = window.EvalAssets || {};
  return assets.traceSources || [];
}

function traceRecordCatalog() {
  const assets = window.EvalAssets || {};
  return assets.traceRecords || [];
}

function traceObjectName(objectId) {
  const objects = window.EvalTaskObjects || [];
  return objects.find((item) => item.id === objectId)?.name || objectId;
}

function traceSourceById(id) {
  return traceSourceCatalog().find((item) => item.id === id) || null;
}

function traceEscape(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function traceRecordsForSource(sourceId) {
  return traceRecordCatalog().filter((record) => record.traceSourceId === sourceId);
}

function traceSourceId() {
  const sequence = traceSourceCatalog()
    .map((item) => Number(String(item.id).match(/(\d+)$/)?.[1]))
    .filter(Number.isFinite);
  return `TRACE-${String(Math.max.apply(Math, [0].concat(sequence)) + 1).padStart(3, '0')}`;
}

function traceSourcesPage() {
  const traces = traceSourceCatalog();
  return h`<div class="content-narrow eval-page trace-sources-page">
    ${pageHead('Trace执行轨迹')}
    ${filterBar([filterInput('搜索关键词', '名称 / ID / 关联对象'), filterSelect('计算状态', '全部 / 计算完成 / 计算中')], `<button class="btn primary" onclick="openTraceSourceForm()">+ 新增 Trace</button>`)}
    <div class="table-scroll"><table class="table eval-table trace-source-table"><thead><tr><th>Trace ID</th><th>名称</th><th>关联对象</th><th>会话数</th><th>轨迹数量</th><th>成功率</th><th>平均耗时</th><th>计算状态</th><th>最近更新</th><th>操作</th></tr></thead><tbody>${traces.map((source) => traceSourceRow(source)).join('')}</tbody></table></div>
  </div>`;
}

function traceSourceRow(source) {
  return `<tr><td><span class="inline-id">${traceEscape(source.id)}</span></td><td><button class="link table-primary-link trace-source-name" onclick="openTraceSourceDetail('${source.id}')">${traceEscape(source.name)}</button></td><td>${traceEscape(traceObjectName(source.objectId))}</td><td>${source.sessionCount || '—'}</td><td>${source.traceCount || '—'}</td><td>${source.successRate || '—'}</td><td>${source.avgDuration || '—'}</td><td>${status(source.calculation[0], source.calculation[1])}</td><td>${traceEscape(source.updatedAt)}</td><td><button class="link" onclick="openTraceSourceForm('${source.id}')">编辑</button></td></tr>`;
}

function openTraceSourceDetail(id) {
  if (!traceSourceById(id)) return;
  window.EvalState.selectedTraceSourceId = id;
  window.EvalState.traceSourceDetailTab = 'records';
  setRoute('trace-source-detail');
}

function traceSourceDetailPage() {
  const source = traceSourceById(window.EvalState.selectedTraceSourceId);
  if (!source) return h`<div class="content-narrow eval-page trace-source-detail-page">${pageHead('Trace 详情', '', 'Trace执行轨迹')}<section class="eval-section"><div class="empty-state">未选择有效的 Trace。</div></section></div>`;
  const activeTab = window.EvalState.traceSourceDetailTab === 'basic' ? 'basic' : 'records';
  const content = activeTab === 'basic' ? traceSourceInfo(source) : traceSourceRecords(source);
  return h`<div class="content-narrow eval-page trace-source-detail-page">${pageHead('Trace 详情', '', 'Trace执行轨迹', traceEscape(source.name))}
    <div class="view-tabs trace-source-detail-tabs"><button class="${activeTab === 'basic' ? 'active' : ''}" onclick="switchTraceSourceDetailTab('basic')">基础信息</button><button class="${activeTab === 'records' ? 'active' : ''}" onclick="switchTraceSourceDetailTab('records')">轨迹记录</button></div>
    ${content}
  </div>`;
}

function traceSourceInfo(source) {
  return `<section class="eval-section trace-source-info-section"><div class="section-head"><span>基础信息</span></div><div class="dataset-info-grid trace-source-info-grid"><div><span>Trace Name</span><b>${traceEscape(source.name)}</b></div><div><span>关联对象</span><b>${traceEscape(traceObjectName(source.objectId))}</b></div><div><span>计算状态</span><b>${status(source.calculation[0], source.calculation[1])}</b></div><div><span>会话数</span><b>${source.sessionCount || '—'}</b></div><div><span>轨迹数量</span><b>${source.traceCount || '—'} 条</b></div><div><span>成功率</span><b>${source.successRate || '—'}</b></div><div><span>平均耗时</span><b>${source.avgDuration || '—'}</b></div><div><span>P95 耗时</span><b>${source.p95Duration || '—'}</b></div><div><span>工具调用次数</span><b>${source.toolCalls || '—'}</b></div><div><span>Token 消耗</span><b>${source.tokenUsage || '—'}</b></div><div><span>轨迹时间范围</span><b>${traceEscape(source.timeRange)}</b></div><div><span>最近计算</span><b>${traceEscape(source.updatedAt)}</b></div><div class="dataset-info-wide"><span>常用工具</span><b>${traceEscape(source.topTools || '—')}</b></div><div class="dataset-info-wide"><span>最近异常</span><b>${traceEscape(source.lastError || '—')}</b></div></div></section>`;
}

function traceSourceRecords(source) {
  const records = traceRecordsForSource(source.id);
  if (!records.length) return `<section class="eval-section trace-records-section"><div class="empty-state">当前 Trace 尚未生成可查看的记录。</div></section>`;
  return `<section class="eval-section trace-records-section"><div class="section-head"><span>轨迹记录</span></div><div class="table-scroll"><table class="table compact-table trace-record-table" data-no-pagination="true"><thead><tr><th>Trace Record ID</th><th>Session ID</th><th>Input</th><th>Output</th><th>Context</th><th>步骤数</th><th>工具调用</th><th>Token</th><th>状态</th><th>发生时间</th><th>耗时</th><th>异常</th></tr></thead><tbody>${records.map((record) => `<tr><td><span class="inline-id">${traceEscape(record.id)}</span></td><td><span class="inline-id">${traceEscape(record.sessionId || '—')}</span></td><td title="${traceEscape(record.input)}">${traceEscape(record.input)}</td><td title="${traceEscape(record.output)}">${traceEscape(record.output)}</td><td title="${traceEscape(record.context)}">${traceEscape(record.context)}</td><td>${record.steps || '—'}</td><td title="${traceEscape(record.tools)}">${traceEscape(record.tools || '—')}</td><td>${record.tokens || '—'}</td><td>${status(record.status || '未知', record.statusType || 'info')}</td><td>${traceEscape(record.occurredAt)}</td><td>${traceEscape(record.duration)}</td><td title="${traceEscape(record.error)}">${traceEscape(record.error || '—')}</td></tr>`).join('')}</tbody></table></div></section>`;
}

function switchTraceSourceDetailTab(tab) {
  window.EvalState.traceSourceDetailTab = tab === 'basic' ? 'basic' : 'records';
  window.EvalRuntime.render();
}

function openTraceSourceForm(id) {
  const source = traceSourceById(id);
  window.EvalState.traceSourceDraftId = source?.id || null;
  setRoute('trace-source-new');
}

function traceSourceFormPage() {
  const source = traceSourceById(window.EvalState.traceSourceDraftId);
  const defaults = source || { name: '', objectId: 'OBJ-AGENT-001', traceCount: '', timeRange: '2026-08-01 至 2026-08-07' };
  const objects = window.EvalTaskObjects || [];
  return h`<div class="content-narrow eval-page trace-source-form-page">${pageHead(source ? '编辑 Trace' : '新增 Trace', '', 'Trace执行轨迹')}<section class="eval-section object-form"><div class="section-head"><span>Trace 信息</span></div><div class="keen-form-grid"><div class="keen-form-row"><label><i>*</i>Trace Name</label><div><input id="trace-source-name" class="form-control" value="${defaults.name}" /></div></div><div class="keen-form-row"><label><i>*</i>评测对象</label><div><select id="trace-source-object" class="form-control native-select">${objects.map((object) => `<option value="${object.id}" ${object.id === defaults.objectId ? 'selected' : ''}>${object.name} · ${object.id}</option>`).join('')}</select></div></div><div class="keen-form-row"><label>轨迹数量</label><div><input id="trace-source-count" class="form-control" value="${defaults.traceCount}" placeholder="例如：10,000" /></div></div><div class="keen-form-row"><label>轨迹时间范围</label><div><input id="trace-source-time-range" class="form-control" value="${defaults.timeRange}" /></div></div></div></section><div class="form-footer"><button class="btn" onclick="setRoute('trace-sources')">取消</button><button class="btn primary" onclick="saveTraceSource()">保存</button></div></div>`;
}

function saveTraceSource() {
  const name = document.querySelector('#trace-source-name')?.value.trim();
  const objectId = document.querySelector('#trace-source-object')?.value;
  const traceCount = document.querySelector('#trace-source-count')?.value.trim();
  const timeRange = document.querySelector('#trace-source-time-range')?.value.trim();
  if (!name || !objectId) { showToast('请填写 Trace Name 并选择评测对象'); return; }
  const source = traceSourceById(window.EvalState.traceSourceDraftId);
  const values = { name, objectId, traceCount: traceCount || '0', timeRange: timeRange || '未设置', updatedAt: '2026-08-07 10:40:00' };
  if (source) Object.assign(source, values);
  else traceSourceCatalog().push(Object.assign({ id: traceSourceId(), calculation: ['计算完成', 'success'] }, values));
  showToast(source ? 'Trace 已更新' : 'Trace 已新增');
  setRoute('trace-sources');
}

window.openTraceSourceDetail = openTraceSourceDetail;
window.switchTraceSourceDetailTab = switchTraceSourceDetailTab;
window.openTraceSourceForm = openTraceSourceForm;
window.saveTraceSource = saveTraceSource;
window.EvalRuntime.register({ 'trace-sources': traceSourcesPage, 'trace-source-detail': traceSourceDetailPage, 'trace-source-new': traceSourceFormPage });
