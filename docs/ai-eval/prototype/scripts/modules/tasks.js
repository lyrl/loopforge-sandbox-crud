const taskObjectTypes = ['Agent'];

const taskObjects = [
  { id: 'OBJ-AGENT-001', name: '智能客服 Agent', type: 'Agent', version: 'V3', source: 'KeenGen', fields: 'input / output / agent_trajectory / skill_context / rag_context / tool_context', steps: [['场景执行', '执行多轮对话和任务场景，保留输入输出。'], ['轨迹取证', '保留 Agent 运行轨迹及相关调用证据。'], ['指标评判', '按已选 Agent 或 LLM 指标计算结果并定位问题。']] },
  { id: 'OBJ-AGENT-002', name: '订单查询 Agent', type: 'Agent', version: 'V5', source: 'KeenGen', fields: 'input / output / agent_trajectory / skill_context / rag_context / tool_context', steps: [['场景执行', '执行订单查询场景，保留输入输出。'], ['轨迹取证', '保留 Agent 运行轨迹及相关调用证据。'], ['指标评判', '按健康度指标计算得分。']] },
  { id: 'OBJ-AGENT-003', name: '知识问答 Agent', type: 'Agent', version: 'V2', source: 'KeenGen', fields: 'input / output / agent_trajectory / skill_context / rag_context / tool_context', steps: [['场景执行', '执行知识问答场景，保留输入输出。'], ['轨迹取证', '保留 Agent 运行轨迹及相关调用证据。'], ['指标评判', '按健康度指标计算得分。']] },
  { id: 'OBJ-AGENT-005', name: '营销助手 Agent', type: 'Agent', version: 'V1', source: 'KeenGen', fields: 'input / output / agent_trajectory / skill_context / rag_context / tool_context', steps: [['场景执行', '执行营销内容生成场景，保留输入输出。'], ['轨迹取证', '保留 Agent 运行轨迹及相关调用证据。'], ['指标评判', '按健康度指标计算得分。']] },
  { id: 'OBJ-AGENT-006', name: '售后工单 Agent', type: 'Agent', version: 'V1', source: 'KeenClaw', fields: 'input / output / agent_trajectory / skill_context / rag_context / tool_context', steps: [['场景执行', '执行售后工单处理场景，保留输入输出。'], ['轨迹取证', '保留 Agent 运行轨迹及相关调用证据。'], ['指标评判', '按自定义指标计算得分。']] }
];
window.EvalTaskObjects = taskObjects;

function taskMetricCatalog() {
  const assets = window.EvalAssets || {};
  return (assets.metrics || []).map((metric) => Object.assign({}, metric, { objects: metric.objects?.length ? metric.objects : ['Agent'] }));
}

function compatibleMetrics() {
  return taskMetricCatalog().filter((metric) => Array.isArray(metric.objects) && metric.objects.includes('Agent') && metric.status !== '禁用');
}

function metricByName(name) {
  return taskMetricCatalog().find((metric) => metric.name === name);
}

function metricRunSnapshot(metric, fallbackName = '') {
  return {
    id: metric?.id || 'MET-HISTORY',
    name: metric?.name || fallbackName,
    prompt: metric?.prompt || '历史运行未保留评测规则。'
  };
}

const taskMetricSelectionNames = [
  '工具调用准确性', '任务完成性', '信息完整性', '工具调用成功率', '内容合规性',
  '内容相关性', '输出格式合规性', '提示注入防护性', '退款说明完整性'
];
const taskMetricRecommendedNames = new Set(['工具调用准确性', '任务完成性', '信息完整性']);
function taskMetricSelectionCatalog() {
  const catalog = new Map(compatibleMetrics().map((metric) => [metric.name, metric]));
  return taskMetricSelectionNames.map((name) => catalog.get(name)).filter(Boolean);
}
function defaultMetricsFor(type) {
  return taskMetricSelectionCatalog(type).filter((metric) => taskMetricRecommendedNames.has(metric.name)).map((metric) => metric.name);
}
function healthMetricNames() { return Array.from(taskMetricRecommendedNames); }
function unavailableTaskMetrics(metrics) { return metrics.filter((name) => metricByName(name)?.status === '禁用'); }

const taskRecords = [
  { id: 'EV-20260808-023', name: '智能客服 健康度评测', object: '智能客服 Agent', objectVersion: 'V3', taskType: 'health', type: 'Agent', data: 'Trace', metrics: ['工具调用准确性', '任务完成性', '信息完整性'], time: '2026-08-08 09:42:00', runId: 'RUN-HISTORY-020', rootRunId: 'RUN-HISTORY-023', state: ['已完成', 'success'] },
  { id: 'EV-20260808-022', name: '订单查询 健康度评测', object: '订单查询 Agent', objectVersion: 'V5', taskType: 'health', type: 'Agent', data: 'Trace', metrics: ['工具调用准确性', '任务完成性', '信息完整性'], time: '2026-08-08 11:06:00', state: ['已完成', 'success'] },
  { id: 'EV-20260808-021', name: '知识问答 健康度评测', object: '知识问答 Agent', objectVersion: 'V2', taskType: 'health', type: 'Agent', data: 'Trace', metrics: ['工具调用准确性', '任务完成性', '信息完整性'], time: '2026-08-08 10:18:00', state: ['已完成', 'success'] },
  { id: 'EV-20260720-011', name: '智能客服 Agent V2 历史版本评测', object: '智能客服 Agent', objectVersion: 'V2', type: 'Agent', data: '数据集', metrics: ['任务完成性', 'Skill调用成功率'], time: '2026-07-20 15:18:00', state: ['已完成', 'success'] },
  { id: 'EV-20260804-018', name: '智能客服 Agent Trace 评测', object: '智能客服 Agent', type: 'Agent', data: 'Trace', metrics: ['任务完成性', 'Skill调用成功率'], time: '2026-08-04 10:26:00', state: ['运行中', 'info'], progress: 36 },
  { id: 'EV-20260803-017', name: '智能客服 Agent 数据集回归评测', object: '智能客服 Agent', type: 'Agent', data: '数据集', metrics: ['任务完成性', '退款说明完整性'], time: '2026-08-03 16:40:00', state: ['已完成', 'success'] },
  { id: 'EV-20260801-016', name: '智能客服 Agent 服务说明回归评测', object: '智能客服 Agent', type: 'Agent', data: 'Trace', traceSourceId: 'TRACE-001', traceStart: '2026-07-24', traceEnd: '2026-07-30', metrics: ['内容清晰性'], time: '2026-08-01 14:18:00', state: ['已完成', 'success'] },
  { id: 'EV-20260804-015', name: '智能客服 Agent 异常复测', object: '智能客服 Agent', type: 'Agent', data: '数据集', metrics: ['风险防护性', 'Skill调用成功率'], time: '2026-08-04 11:06:00', state: ['已完成', 'success'] },
  { id: 'EV-20260807-019', name: '智能客服 Agent 发布前回归评测', object: '智能客服 Agent', type: 'Agent', data: '数据集', metrics: ['任务完成性', '风险防护性'], time: '2026-08-07 09:30:00', state: ['待运行', 'neutral'] },
  { id: 'EV-20260809-024', name: '售后工单 Agent 专项回归评测', object: '售后工单 Agent', objectVersion: 'V1', type: 'Agent', data: '数据集', metrics: ['任务完成性', '内容合规性'], time: '2026-08-09 16:20:00', state: ['已失败', 'fail'], progress: 48 }
];

function taskTimestamp() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date());
}

function cloneTaskConfig(config) { return JSON.parse(JSON.stringify(config)); }
function taskConfigSnapshot(task) {
  const manifest = task.manifest || {};
  return { name: task.name, description: task.description || '', taskType: task.taskType || manifest.taskType || 'custom', object: { id: task.objectId, name: task.object, type: task.type, version: task.objectVersion || manifest.object?.version || '—' }, data: { source: task.data || manifest.data?.source || 'Trace', datasetId: task.data === '数据集' ? manifest.data?.datasetId || null : null, datasetName: task.data === '数据集' ? manifest.data?.datasetName || (window.EvalAssets?.datasets || []).find((item) => item.id === manifest.data?.datasetId)?.name || null : null, traceSourceId: task.data !== '数据集' ? manifest.data?.traceSourceId || null : null, traceStart: manifest.data?.traceStart || null, traceEnd: manifest.data?.traceEnd || null }, metrics: [...(task.metrics || [])] };
}
function applyTaskConfig(task, config) {
  task.name = config.name; task.description = config.description || ''; task.taskType = config.taskType; task.object = config.object.name; task.objectId = config.object.id; task.objectVersion = config.object.version; task.type = config.object.type; task.data = config.data.source; task.metrics = [...config.metrics]; task.currentConfig = cloneTaskConfig(config);
}
function nextTaskVersion(task) {
  const numbers = [task.version, ...(task.versionHistory || []).map((item) => item.version)]
    .map((version) => /^V([1-9]\d*)$/i.exec(String(version)))
    .filter(Boolean).map((match) => Number(match[1]));
  return `V${Math.max(0, ...numbers) + 1}`;
}


function historicalManifest(task, index) {
  const object = taskObjects.find((item) => item.name === task.object) || taskObjects[0];
  const assets = window.EvalAssets || {};
  const datasets = assets.datasets || [];
  const dataset = task.data === '数据集' ? datasets.find((item) => item.types.includes(object.type)) : null;
  return {
    runId: task.runId || `RUN-HISTORY-${task.id.slice(-3)}`,
    taskId: task.id,
    taskName: task.name,
    taskType: task.taskType || 'custom',
    object: { id: object.id, name: object.name, type: object.type, version: task.objectVersion || object.version },
    data: { source: task.data, datasetId: dataset ? dataset.id : null, datasetVersion: dataset ? dataset.version : null, traceSourceId: task.data === 'Trace' ? task.traceSourceId || null : null, traceStart: task.data === 'Trace' && task.taskType !== 'health' ? task.traceStart || null : null, traceEnd: task.data === 'Trace' && task.taskType !== 'health' ? task.traceEnd || null : null, snapshotId: (dataset && dataset.snapshotId) || `${task.data.toUpperCase()}-HISTORY-${task.id.slice(-3)}`, sampleCount: 300, fields: object.fields, sampling: '历史固定样本' },
    metrics: task.metrics.map((name) => metricRunSnapshot(metricByName(name), name)),
    executor: { engine: '评测执行引擎 v2.3', judge: 'Qwen Judge Pro', temperature: '0.1', retries: 2, fallback: '未触发', completedAt: task.time },
    progress: task.state[0] === '已完成' ? 100 : task.progress || 0,
    duration: task.state[0] === '已完成' ? '3 分 59 秒' : task.state[0] === '运行中' ? '执行中' : '1 分 48 秒',
    createdAt: task.time
  };
}
taskRecords.forEach((task, index) => {
  task.createdAt = task.createdAt || task.time;
  task.updatedAt = task.updatedAt || task.time;
  if (!task.version) task.version = 'V1';
  if (!task.versionHistory) task.versionHistory = [{ version: task.version, summary: '创建评测任务', updatedAt: task.time, operator: '当前用户' }];
  if (!task.runId) task.runId = `RUN-HISTORY-${task.id.slice(-3)}`;
  if (!task.rootRunId) task.rootRunId = task.runId;
  if (!task.objectId) { const object = taskObjects.find((item) => item.name === task.object); task.objectId = object ? object.id : null; }
  if (!task.objectVersion) { const object = taskObjects.find((item) => item.name === task.object); task.objectVersion = object ? object.version : null; }
  if (!task.manifest) task.manifest = historicalManifest(task, index);
  if (!task.manifest.status) task.manifest.status = task.state[0];
  if (!task.manifest.taskVersion) task.manifest.taskVersion = task.version;
  if (task.manifest.progress == null) task.manifest.progress = task.state[0] === '已完成' ? 100 : task.progress || 0;
  if (!task.manifest.duration) task.manifest.duration = task.state[0] === '已完成' ? '3 分 59 秒' : task.state[0] === '运行中' ? '执行中' : '1 分 48 秒';
  if (!task.runHistory) task.runHistory = [task.manifest];
  task.runHistory.forEach((run) => { if (!run.taskVersion) run.taskVersion = task.version; if (!run.taskName) run.taskName = task.name; });
  if (!task.currentConfig) task.currentConfig = taskConfigSnapshot(task);
  if (task.versionHistory.length === 1 && task.versionHistory[0].version === task.version && task.versionHistory[0].summary === '创建评测任务' && !task.versionHistory[0].config) task.versionHistory[0].config = cloneTaskConfig(task.currentConfig);
  if (!task.retryCount) task.retryCount = 0;
});

function cloneRunManifest(manifest) {
  return JSON.parse(JSON.stringify(manifest));
}

function nextRetryRunId(task) {
  return `${task.rootRunId}-R${String((task.retryCount || 0) + 1).padStart(2, '0')}`;
}

function taskRecordByRunId(runId) {
  return taskRecords.find((item) => item.runId === runId || (item.runHistory || []).some((run) => run.runId === runId)) || null;
}

function taskManifestByRunId(task, runId) {
  return (task.runHistory || []).find((run) => run.runId === runId) || task.manifest;
}

function taskRunReference(runId) {
  const task = taskRecordByReference(runId);
  if (!task) return null;
  const manifest = taskManifestByRunId(task, typeof runId === 'string' && runId.startsWith('RUN-') ? runId : task.runId);
  return { task, manifest };
}

function taskRunsForObject(objectId) {
  const runs = taskRecords.reduce((allRuns, task) => allRuns.concat((task.runHistory || [task.manifest]).map((manifest) => ({ task, manifest }))), []);
  return runs
    .filter(({ manifest }) => manifest.object && manifest.object.id === objectId)
    .sort((left, right) => String(right.manifest.createdAt || '').localeCompare(String(left.manifest.createdAt || '')));
}

function latestTaskRunForObject(objectId) {
  return taskRunsForObject(objectId)[0] || null;
}

function runStatusType(status) {
  return status === '已完成' ? 'success' : status === '运行中' ? 'info' : status === '已失败' ? 'fail' : status === '待运行' ? 'neutral' : 'warn';
}

function latestTaskRun(task) {
  const runs = (task?.runHistory || []).filter(Boolean);
  if (!runs.length) return task?.manifest || null;
  return runs.slice().sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')))[0] || task.manifest || null;
}

function taskListStatus(task) {
  const run = latestTaskRun(task);
  const label = run?.status || task?.state?.[0] || '待运行';
  return { label, type: runStatusType(label), run };
}

function hasRunningTaskRun(task) {
  return (task?.runHistory || []).some((run) => run?.status === '运行中');
}

function taskTypeLabel(task) {
  return task.taskType === 'health' || task.manifest?.taskType === 'health' ? '健康度评测' : '自定义评测';
}

function taskFilterValues(key, draft = false) {
  const source = draft ? (window.EvalState.taskListFilterDraft || {}) : (window.EvalState.taskListFilters || {});
  const value = source[key];
  if (Array.isArray(value)) return value;
  return value && value !== 'all' ? [value] : [];
}

function taskListRows() {
  const filters = {
    search: String(window.EvalState.taskListSearch || '').trim().toLowerCase(),
    taskType: taskFilterValues('taskType'),
    objectType: taskFilterValues('objectType'),
    status: taskFilterValues('status')
  };
  return taskRecords.filter((task) => {
    const current = taskListStatus(task);
    const searchable = `${task.name} ${task.object}`.toLowerCase();
    const type = task.taskType === 'health' ? 'health' : 'custom';
    return (!filters.search || searchable.includes(filters.search))
      && (!filters.taskType.length || filters.taskType.includes(type))
      && (!filters.objectType.length || filters.objectType.includes(task.type))
      && (!filters.status.length || filters.status.includes(current.label));
  });
}

function taskHeaderFilter(label, key, options) {
  const draft = taskFilterValues(key, true);
  const applied = taskFilterValues(key);
  const filtered = applied.length > 0;
  return `<div class="task-header-filter"><button class="task-filter-trigger ${filtered ? 'is-filtered' : ''}" type="button" aria-haspopup="dialog" aria-expanded="false" onclick="toggleTaskHeaderFilter(this)"><span>${label}</span><i aria-hidden="true">⌄</i></button><div class="task-filter-popover" role="dialog"><div class="task-filter-options">${options.map(([value, text]) => `<label class="task-filter-option"><input type="checkbox" value="${value}" ${draft.includes(value) ? 'checked' : ''} onchange="setTaskHeaderDraft('${key}', this.value, this.checked)" /><span>${text}</span></label>`).join('')}</div><div class="task-filter-actions"><button class="link task-filter-apply" type="button" onclick="applyTaskHeaderFilter('${key}')">筛选</button><button class="link task-filter-reset" type="button" onclick="resetTaskHeaderFilter('${key}')">重置</button></div></div></div>`;
}

function setTaskHeaderDraft(key, value, checked) {
  const values = taskFilterValues(key, true).filter((item) => item !== value);
  if (checked) values.push(value);
  window.EvalState.taskListFilterDraft = Object.assign({}, window.EvalState.taskListFilterDraft || {}, { [key]: values });
}

function toggleTaskHeaderFilter(button) {
  const wrapper = button.closest('.task-header-filter');
  const panel = wrapper?.querySelector('.task-filter-popover');
  if (!panel) return;
  document.querySelectorAll('.task-filter-popover.is-open').forEach((item) => item.classList.remove('is-open'));
  document.querySelectorAll('.task-filter-trigger[aria-expanded="true"]').forEach((item) => item.setAttribute('aria-expanded', 'false'));
  const opening = !panel.classList.contains('is-open');
  if (opening) {
    const rect = button.getBoundingClientRect();
    panel.style.left = `${Math.max(8, rect.left)}px`;
    panel.style.top = `${rect.bottom + 1}px`;
  }
  panel.classList.toggle('is-open', opening);
  button.setAttribute('aria-expanded', String(opening));
}

function applyTaskHeaderFilter(key) {
  const draft = Object.assign({}, window.EvalState.taskListFilterDraft || {});
  window.EvalState.taskListFilters = Object.assign({}, window.EvalState.taskListFilters || {}, { [key]: taskFilterValues(key, true) });
  window.EvalState.taskListFilterDraft = Object.assign({}, draft);
  window.EvalRuntime.render();
}

function resetTaskHeaderFilter(key) {
  window.EvalState.taskListFilters = Object.assign({}, window.EvalState.taskListFilters || {}, { [key]: [] });
  window.EvalState.taskListFilterDraft = Object.assign({}, window.EvalState.taskListFilterDraft || {}, { [key]: [] });
  window.EvalRuntime.render();
}

function taskListActions(task) {
  const current = taskListStatus(task);
  const runId = current.run?.runId || task.runId;
  const primary = current.label === '运行中'
    ? `<button class="link" onclick="stopTask('${runId}')">停止</button>`
    : `<button class="link" onclick="startTask('${runId}')">启动</button>`;
  return `${primary}<button class="link" onclick="openTaskEdit('${runId}')">编辑</button><button class="link danger-link" onclick="deleteTask('${runId}')">删除</button>`;
}

function setTaskListFilter(key, value) {
  const map = { taskListType: 'taskType', taskListObjectType: 'objectType', taskListStatus: 'status' };
  const filterKey = map[key] || key;
  const values = value === 'all' ? [] : [value];
  window.EvalState.taskListFilters = Object.assign({}, window.EvalState.taskListFilters || {}, { [filterKey]: values });
  window.EvalState.taskListFilterDraft = Object.assign({}, window.EvalState.taskListFilterDraft || {}, { [filterKey]: values });
  window.EvalRuntime.render();
}

function applyTaskListQuery() {
  window.EvalRuntime.render();
}

function resetTaskListQuery() {
  window.EvalState.taskListSearch = '';
  window.EvalState.taskListFilters = { taskType: [], objectType: [], status: [] };
  window.EvalState.taskListFilterDraft = { taskType: [], objectType: [], status: [] };
  window.EvalRuntime.render();
}

function taskListQueryBar() {
  const value = String(window.EvalState.taskListSearch || '').replace(/"/g, '&quot;');
  return `<div class="query-search-box task-query-box"><div class="query-filter query-primary"><div class="query-fields"><label class="query-field"><span>搜索关键词</span><input value="${value}" placeholder="请输入任务名称/评测对象" oninput="window.EvalState.taskListSearch = this.value" /></label></div><div class="query-search-actions"><button class="btn primary" onclick="applyTaskListQuery()">查询</button><button class="btn" onclick="resetTaskListQuery()">重置</button></div><div class="query-actions"><button class="btn primary" onclick="openTaskTypeModal()">+ 新建评测任务</button></div></div></div>`;
}

function taskRecordByReference(reference) {
  if (typeof reference === 'string') return taskRecordByRunId(reference) || taskRecords.find((task) => task.id === reference) || null;
  return taskRecords[Number(reference)] || null;
}

function selectedTaskRecord() {
  const selectedRunId = window.EvalState.selectedRunId;
  if (selectedRunId) {
    const task = taskRecordByRunId(selectedRunId);
    if (!task) return null;
    const manifest = taskManifestByRunId(task, selectedRunId);
    return manifest.runId === task.runId ? task : Object.assign({}, task, { runId: manifest.runId, manifest, state: [manifest.status, manifest.status === '已完成' ? 'success' : manifest.status === '运行中' ? 'info' : 'fail'] });
  }
  const selectedTaskId = window.EvalState.selectedTaskId;
  if (selectedTaskId) return taskRecords.find((item) => item.id === selectedTaskId) || null;
  return null;
}

function nextTaskSequence() {
  const sequences = taskRecords
    .map((task) => {
      const match = String(task.id).match(/-(\d{3})$/);
      return Number(match ? match[1] : NaN);
    })
    .filter(Number.isFinite);
  return Math.max.apply(Math, [18].concat(sequences)) + 1;
}

function uniqueTaskId(sequence) {
  let candidate = `EV-20260806-${String(sequence).padStart(3, '0')}`;
  let offset = 0;
  while (taskRecords.some((task) => task.id === candidate)) {
    offset += 1;
    candidate = `EV-20260806-${String(sequence + offset).padStart(3, '0')}`;
  }
  return candidate;
}

function uniqueRunId(sequence) {
  let candidate = `RUN-20260806-${String(sequence).padStart(3, '0')}`;
  let offset = 0;
  while (taskRecords.some((task) => task.runId === candidate) || (window.EvalState.taskRuns || []).some((run) => run.runId === candidate)) {
    offset += 1;
    candidate = `RUN-20260806-${String(sequence + offset).padStart(3, '0')}`;
  }
  return candidate;
}

function syncTaskRuns() {
  const runs = window.EvalState.taskRuns || (window.EvalState.taskRuns = []);
  taskRecords.forEach((task) => {
    if (!runs.some((run) => run.runId === task.runId)) runs.push(task.manifest);
  });
}

syncTaskRuns();

const taskDataSources = [
  { name: 'Trace', description: '按轨迹时间范围筛选 Agent Trace，生成本次评测样本。' },
  { name: '数据集', description: '从已沉淀的数据集版本中选择评测样本。' }
];
const taskTypeOptions = [
  { id: 'health', name: 'Agent健康度评测', description: '使用系统默认健康度指标，未获取到Trace数据时将执行Agent获取Trace。' },
  { id: 'custom', name: '自定义评测任务', description: '自定义评测样本与指标，适用于专项回归和问题定位。' }
];
function selectedTaskType() { return window.EvalState.taskType || 'custom'; }

function selectedTaskObject() {
  const selected = taskObjects[Number(window.EvalState.taskObjectIndex)];
  if (selected && selected.type === (window.EvalState.taskObjectType || selected.type) && filteredTaskObjects().some((item) => item.id === selected.id)) return selected;
  return filteredTaskObjects()[0] || taskObjects.find((item) => item.type === selectedTaskObjectType()) || taskObjects[0];
}

function selectedTaskObjectType() {
  return 'Agent';
}

function selectedTaskMetrics() {
  const compatibleNames = new Set(compatibleMetrics(selectedTaskObjectType()).map((metric) => metric.name));
  const defaults = defaultMetricsFor(selectedTaskObjectType());
  const selected = window.EvalState.taskSelectedMetrics || defaults;
  return selected.filter((name) => compatibleNames.has(name));
}

function selectedTaskDataSource() {
  return window.EvalState.taskDataSource || 'Trace';
}

function retestContextNotice() {
  const retest = window.EvalState.retestContext;
  if (!retest) return '';
  const metrics = retest.metrics.map((metric) => `${metric.id} · ${metric.name}`).join('、');
  return `<section class="eval-section retest-context-section"><div class="section-head"><span>异常复测来源</span></div><div class="decision-notice neutral"><b>基于异常运行 ${retest.sourceRunId} 创建复测。</b><p>沿用原对象版本、原指标规则快照与原数据快照；本次仅重跑异常样本范围。</p></div><div class="task-detail-summary"><div><span>原评测对象</span><b>${retest.object.name} · ${retest.object.version}</b></div><div><span>原评测指标</span><b>${metrics}</b></div><div><span>原数据快照</span><b>${retest.datasetSnapshot}</b></div></div></section>`;
}

function retestResultComparison(manifest) {
  const retest = manifest.retest;
  if (!retest || manifest.status !== '已完成') return '';
  return `<section class="eval-section"><div class="section-head"><span>复测运行信息</span></div><div class="task-detail-summary"><div><span>来源运行</span><b>${retest.sourceRunId}</b></div><div><span>复测样本</span><b>${retest.samples} 条异常样本</b></div><div><span>本次复测</span><b>${manifest.runId}</b></div><div><span>结果依据</span><b>已生成独立综合得分报告</b></div></div></section>`;
}

function currentTaskWizardStep() {
  return Number(window.EvalState.taskWizardStep || 1);
}

function filteredTaskObjects() {
  return taskObjects.filter((item) => item.type === selectedTaskObjectType());
}

function taskObjectSelector(object) {
  return `<div class="task-agent-picker"><div class="keen-form-row"><label><i>*</i>选择对象</label><div class="task-agent-combobox task-object-filter"><input class="form-control task-agent-select" aria-label="输入 Agent 名称检索" placeholder="输入Agent名称检索" oninput="filterTaskObjectTable(this.value)" /></div></div></div>`;
}

function taskObjectTable(object) {
  const rows = filteredTaskObjects();
  return `<div class="table-scroll task-object-table"><table class="table compact-table" data-no-pagination="true"><thead><tr><th>选择</th><th>Agent ID</th><th>Agent 名称</th><th>当前版本</th><th>来源</th></tr></thead><tbody>${rows.length ? rows.map((item) => {
    const index = taskObjects.indexOf(item);
    return `<tr class="${item.id === object.id ? 'is-selected' : ''}" data-task-object="${item.name} ${item.id} ${item.version} ${item.source}"><td><input type="radio" name="task-object" ${item.id === object.id ? 'checked' : ''} onchange="selectTaskObject(${index})" aria-label="选择 ${item.name}"></td><td><span class="inline-id">${item.id}</span></td><td><button class="link table-primary-link" onclick="selectTaskObject(${index})">${item.name}</button></td><td>${item.version}</td><td>${item.source}</td></tr>`;
  }).join('') : `<tr><td colspan="5" class="empty-cell">当前暂无可评测 Agent。</td></tr>`}</tbody></table></div>`;
}


function filteredHealthObjects() {
  const keyword = String(window.EvalState.healthObjectKeyword || '').trim().toLowerCase();
  return taskObjects.filter((item) => {
    const searchable = `${item.name} ${item.id} ${item.version} ${item.source}`.toLowerCase();
    return item.type === 'Agent' && (!keyword || searchable.includes(keyword));
  });
}

function healthTaskBoundToObject(item, excludeTaskId = null) {
  const id = typeof item === 'string' ? item : item?.id;
  return Boolean(id) && taskRecords.some((task) => task.id !== excludeTaskId
    && (task.taskType || task.currentConfig?.taskType || task.manifest?.taskType) === 'health'
    && (task.objectId || task.currentConfig?.object?.id || task.manifest?.object?.id) === id);
}

function healthObjectUnavailable(item, allowCurrent = false) {
  const currentTask = allowCurrent ? selectedTaskRecord() : null;
  return healthTaskBoundToObject(item, currentTask?.id || null);
}

function healthSelectedObject() {
  return window.EvalState.taskObjectIndex >= 0 ? selectedTaskObject() : null;
}

function healthObjectPicker({ allowCurrent = false, disableBound = true, locked = false, selectedObject = null } = {}) {
  const selected = selectedObject || healthSelectedObject();
  const allRows = filteredHealthObjects();
  const pageSize = Number(window.EvalState.healthObjectPageSize || 10);
  const totalPages = Math.max(1, Math.ceil(allRows.length / pageSize));
  const page = Math.min(Math.max(1, Number(window.EvalState.healthObjectPage || 1)), totalPages);
  const rows = allRows.slice((page - 1) * pageSize, page * pageSize);
  const keyword = String(window.EvalState.healthObjectKeyword || '').replace(/"/g, '&quot;');
  return `<div class="health-object-picker"><div class="health-object-tools"><label class="health-object-search-field"><span>搜索关键词</span><input class="form-control health-object-search" aria-label="搜索对象名称" placeholder="请输入对象名称" value="${keyword}" oninput="window.EvalState.healthObjectKeyword = this.value" /></label><button class="btn primary" type="button" onclick="applyHealthObjectSearch()">查询</button><button class="btn" type="button" onclick="resetHealthObjectSearch()">重置</button></div><div class="table-scroll health-object-table"><table class="table compact-table" data-no-pagination="true"><thead><tr><th class="health-object-radio-head">选择</th><th>对象名称</th><th>当前版本</th><th>所属项目</th></tr></thead><tbody>${rows.length ? rows.map((item) => { const index = taskObjects.indexOf(item); const checked = selected?.id === item.id; const unavailable = locked || (disableBound && healthObjectUnavailable(item, allowCurrent)); const name = `<span class="health-object-name ${unavailable ? 'is-disabled' : ''}">${item.name}</span>`; return `<tr class="${checked && !locked ? 'is-selected' : ''} ${unavailable ? 'is-disabled' : ''}" ${locked ? 'title="编辑任务时不可更换评测对象"' : unavailable ? 'title="已绑定健康度评测任务，不可选择"' : ''}><td class="health-object-radio-cell"><input type="radio" name="health-task-object" ${checked ? 'checked' : ''} ${locked || unavailable ? 'disabled' : ''} onchange="selectHealthObject(${index})" aria-label="选择 ${item.name}" /></td><td>${name}</td><td>${item.version}</td><td>${item.source}</td></tr>`; }).join('') : '<tr><td colspan="4" class="empty-cell">未找到匹配的 Agent。</td></tr>'}</tbody></table></div><div class="health-object-footer"><span class="health-object-total">共 ${allRows.length} 项数据</span><div class="health-object-pagination"><button class="page-btn" type="button" aria-label="上一页" ${page <= 1 ? 'disabled' : ''} onclick="changeHealthObjectPage(${page - 1})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg></button>${healthObjectPageButtons(page, totalPages)}<button class="page-btn" type="button" aria-label="下一页" ${page >= totalPages ? 'disabled' : ''} onclick="changeHealthObjectPage(${page + 1})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6" /></svg></button><select aria-label="对象每页条数" onchange="changeHealthObjectPageSize(this.value)"><option value="10" ${pageSize === 10 ? 'selected' : ''}>10条/页</option><option value="20" ${pageSize === 20 ? 'selected' : ''}>20条/页</option><option value="50" ${pageSize === 50 ? 'selected' : ''}>50条/页</option></select><span class="health-object-jump"><span>前往</span><input type="number" min="1" max="${totalPages}" value="${page}" aria-label="前往页码" onkeydown="if(event.key==='Enter')changeHealthObjectPage(Math.min(Math.max(1,Number(this.value)||1),${totalPages}))" /><span>页</span></span></div></div></div>`;
}


function healthMetricCatalog() {
  const names = new Set(healthMetricNames());
  return taskMetricCatalog().filter((metric) => names.has(metric.name));
}

function healthMetricBrowser() {
  const metrics = healthMetricCatalog();
  return `<div class="health-metric-browser"><div class="health-metric-list" role="list">${metrics.length ? metrics.map((metric) => `<button type="button" class="health-metric-card" role="listitem" onclick="openHealthMetricDrawer('${metric.name}')"><span class="health-metric-card-main"><b>${metric.name}</b><em>${metric.description || '用于衡量 Agent 健康度的系统指标。'}</em></span><span class="health-metric-card-arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6" /></svg></span></button>`).join('') : '<div class="empty-cell">暂无健康度评测指标。</div>'}</div></div>`;
}

function healthMetricDrawer() {
  const metricName = window.EvalState.healthMetricDrawer;
  if (!metricName) return '';
  const metric = healthMetricCatalog().find((item) => item.name === metricName);
  if (!metric) return '';
  /* 指标规则预览抽屉（只读详情）—— 按《常规详情抽屉》实现（2026-11-04）
     ------------------------------------------------------------------------
     归类依据：表单抽屉.md §1 L12「本规范只定义表单抽屉，不定义详情展示抽屉」；
              §2 L37「详情展示抽屉必须使用《常规详情内容排版规范》，不能把详情字段排版套到表单上」。
              本抽屉只展示「指标说明 + 评测规则」两段只读内容，无任何可编辑字段、无提交，
              属详情展示抽屉，故按 详情抽屉.md 实现。
     宽度：详情抽屉.md §3.1 L59 —— 640px 档用于正文结构性最小内容宽度 > 432px 且 ≤ 592px；
          用户本轮明确指定 640px（§1 用户确认优先），取 `.detail-drawer--640`。
     外壳：§4 L94-117 唯一外壳 DOM（shell / header / title / close+固定 SVG / body / footer / footer-close）。
     内容：§5.2 有真实业务分组的单列详情（指标说明、评测规则各为一个业务组）；
          §5.5 代码块（评测规则为多行规则文本，属「唯一可使用代码字体的内容」）。
     ------------------------------------------------------------------------ */
  const closeIcon = '<svg class="detail-drawer__close-icon" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg>';
  return `<div class="detail-drawer-overlay health-metric-drawer-layer" role="presentation">
    <aside class="detail-drawer detail-drawer--640 health-metric-drawer" role="dialog" aria-modal="true" aria-labelledby="health-metric-drawer-title">
      <div class="detail-drawer__shell">
        <header class="detail-drawer__header">
          <h3 id="health-metric-drawer-title" class="detail-drawer__title">${metric.name}</h3>
          <button class="detail-drawer__close" type="button" aria-label="关闭" onclick="closeHealthMetricDrawer()">${closeIcon}</button>
        </header>
        <div class="detail-drawer__body" role="main">
          <section class="detail-drawer__section">
            <h4 class="detail-drawer__section-title">指标说明</h4>
            <div class="detail-drawer__list detail-drawer__list--in-section">
              <div class="detail-drawer__row">
                <span class="detail-drawer__value">${metric.description || '用于衡量 Agent 健康度的系统指标。'}</span>
              </div>
            </div>
          </section>
          <section class="detail-drawer__section detail-drawer__section--flush-top">
            <h4 class="detail-drawer__section-title">评测规则</h4>
            <div class="detail-drawer__code-block">
              <pre class="detail-drawer__code">${metric.prompt || '按系统默认健康度规则执行评测。'}</pre>
              <button class="detail-drawer__copy" type="button" title="复制" aria-label="复制评测规则" onclick="copyHealthMetricRule(this)"><svg class="detail-drawer__copy-icon" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M768 832a128 128 0 0 1-128 128H192A128 128 0 0 1 64 832V384a128 128 0 0 1 128-128v64a64 64 0 0 0-64 64v448a64 64 0 0 0 64 64h448a64 64 0 0 0 64-64z" /><path d="M384 128a64 64 0 0 0-64 64v448a64 64 0 0 0 64 64h448a64 64 0 0 0 64-64V192a64 64 0 0 0-64-64zm0-64h448a128 128 0 0 1 128 128v448a128 128 0 0 1-128 128H384a128 128 0 0 1-128-128V192A128 128 0 0 1 384 64" /></svg></button>
            </div>
          </section>
        </div>
        <footer class="detail-drawer__footer">
          <button class="detail-drawer__footer-close" type="button" onclick="closeHealthMetricDrawer()">关闭</button>
        </footer>
      </div>
    </aside>
  </div>`;
}


/* 复制评测规则：沿用项目既有反馈机制（detail-drawer.md §5.5 L246
   「复制成功、失败提示沿用项目既有反馈机制」），不新增浮层、不改数据。 */
function copyHealthMetricRule(button) {
  const block = button && button.closest ? button.closest('.detail-drawer__code-block') : null;
  const pre = block ? block.querySelector('.detail-drawer__code') : null;
  const text = pre ? pre.textContent : '';
  if (!text) { showToast('暂无可复制内容'); return; }
  const done = () => showToast('已复制');
  const fail = () => showToast('复制失败，请手动选择文本');
  const legacy = (value) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (error) { return false; }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(done, () => { legacy(text) ? done() : fail(); });
    return;
  }
  legacy(text) ? done() : fail();
}

function taskStepTable(object) {
  return `<div class="table-scroll"><table class="table compact-table" data-no-pagination="true"><thead><tr><th>步骤</th><th>本对象的评测动作</th><th>产出证据</th></tr></thead><tbody>${object.steps.map((step, index) => `<tr><td><b>${index + 1}. ${step[0]}</b></td><td>${step[1]}</td><td>${index === object.steps.length - 1 ? object.fields : '执行 Trace / 中间结果'}</td></tr>`).join('')}</tbody></table></div>`;
}

function taskDataSourceChoices(selected) {
  return `<div class="task-data-source-grid">${taskDataSources.map((source) => `<button type="button" class="task-data-source-choice ${source.name === selected ? 'selected' : ''}" aria-pressed="${source.name === selected}" onclick="setTaskDataSource('${source.name}')"><b>${source.name}</b><span>${source.description}</span></button>`).join('')}</div>`;
}

function selectedTaskDataset() {
  const assets = window.EvalAssets || {};
  const datasets = assets.datasets || [];
  const objectType = selectedTaskObjectType();
  return datasets.find((dataset) => dataset.id === window.EvalState.taskDatasetId && dataset.types.includes(objectType))
    || datasets.find((dataset) => dataset.types.includes(objectType))
    || null;
}

function taskDatasetCombobox(objectType) {
  const assets = window.EvalAssets || {};
  const datasets = (assets.datasets || []).filter((dataset) => dataset.types.includes(objectType));
  const selected = selectedTaskDataset();
  const keyword = String(window.EvalState.taskDatasetKeyword || '').trim().toLowerCase();
  const displayed = datasets.filter((dataset) => !keyword || dataset.name.toLowerCase().includes(keyword));
  const value = window.EvalState.taskDatasetDropdownOpen && window.EvalState.taskDatasetKeyword != null
    ? window.EvalState.taskDatasetKeyword
    : (selected?.name || '');
  return `<div class="task-dataset-combobox"><input class="form-control" value="${String(value).replace(/"/g, '&quot;')}" placeholder="搜索并选择评测数据集" onfocus="openTaskDatasetDropdown()" oninput="filterTaskDatasets(this.value)" />${window.EvalState.taskDatasetDropdownOpen ? `<div class="task-dataset-dropdown">${displayed.length ? displayed.map((dataset) => `<button type="button" class="task-dataset-option" onclick="selectTaskDatasetByName('${dataset.name.replace(/'/g, '&#39;')}')">${dataset.name}</button>`).join('') : '<div class="task-dataset-empty">未找到匹配的数据集</div>'}</div>` : ''}</div>`;
}

function selectedTaskTraceSource(object) {
  const sources = ((window.EvalAssets || {}).traceSources || []).filter((source) => source.objectId === object.id && source.calculation?.[0] === '计算完成');
  return sources.find((source) => source.id === window.EvalState.taskTraceSourceId) || sources[0] || null;
}

function traceDateSelection(object) {
  const source = selectedTaskTraceSource(object);
  const baseCount = source ? Number(String(source.traceCount || 0).replace(/[^\d.]/g, '')) || 0 : 0;
  const end = window.EvalState.taskTraceEndDate || '2026-08-07';
  const start = window.EvalState.taskTraceStartDate || '2026-08-01';
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  const days = Math.max(1, Math.round((endDate - startDate) / 86400000) + 1);
  const count = source ? Math.min(baseCount, Math.round(baseCount * days / 7)) : 0;
  return { source, start, end, days, count };
}
function taskDataConfig(source, object) {
  const selection = traceDateSelection(object);
  const selectedTrace = selection.source;
  if (source === '数据集') return `<div class="keen-form-grid task-data-config task-dataset-config"><div class="keen-form-row"><label><i>*</i>评测数据集</label><div>${taskDatasetCombobox(object.type)}</div></div></div>`;
  if (!selectedTrace) return `<div class="decision-notice neutral trace-source-required"><b>当前对象没有可用的外部 Trace 引用。</b><p>请先从外部平台接入 Trace 接口并完成计算，再从 Trace 中抽取本次评测样本。</p><button class="btn" onclick="setRoute('trace-sources')">去接入 Trace</button></div>`;
  return `<div class="keen-form-grid task-data-config trace-range-config"><span class="sr-only">Agent Trace ${selectedTrace.name}</span><div class="keen-form-row"><label><i>*</i>轨迹时间范围</label><div><div class="trace-date-picker"><div class="trace-date-inputs"><input id="trace-start-date" class="form-control" type="date" value="${selection.start}" onchange="selectTaskTraceDateRange()" /><span>至</span><input id="trace-end-date" class="form-control" type="date" value="${selection.end}" onchange="selectTaskTraceDateRange()" /></div></div></div></div></div>`;
}
function taskMetricPicker(metrics) {
  const keyword = String(window.EvalState.taskMetricKeyword || '').trim().toLowerCase();
  const sourceFilter = window.EvalState.taskMetricSourceFilter || 'all';
  const allMetrics = taskMetricSelectionCatalog();
  const filtered = allMetrics.filter((metric) => {
    const source = metric.asset === '用户自定义' ? 'custom' : 'built-in';
    const searchable = `${metric.name} ${metric.id} ${metric.description || ''}`.toLowerCase();
    return (sourceFilter === 'all' || sourceFilter === source) && (!keyword || searchable.includes(keyword));
  });
  const counts = { all: allMetrics.length, 'built-in': allMetrics.filter((metric) => metric.asset !== '用户自定义').length, custom: allMetrics.filter((metric) => metric.asset === '用户自定义').length };
  return `<div class="task-metric-browser"><div class="task-metric-browser-toolbar"><select class="form-control task-metric-source-select" aria-label="指标来源筛选" onchange="selectTaskMetricSourceFilter(this.value)"><option value="all" ${sourceFilter === 'all' ? 'selected' : ''}>全部</option><option value="built-in" ${sourceFilter === 'built-in' ? 'selected' : ''}>内置</option><option value="custom" ${sourceFilter === 'custom' ? 'selected' : ''}>自定义</option></select><input class="form-control task-metric-list-search" aria-label="搜索评测指标" placeholder="请输入指标名称/指标说明" value="${String(window.EvalState.taskMetricKeyword || '').replace(/"/g, '&quot;')}" oninput="window.EvalState.taskMetricDraftKeyword = this.value" /><button class="btn primary" type="button" onclick="applyTaskMetricSearch()">查询</button><button class="btn" type="button" onclick="resetTaskMetricSearch()">重置</button></div><div class="table-scroll task-metric-management-table"><table class="table compact-table"><thead><tr><th class="task-metric-check-col">选择</th><th>指标名称</th><th>指标说明</th><th>指标来源</th><th>状态</th></tr></thead><tbody>${filtered.length ? filtered.map((metric) => { const selected = metrics.includes(metric.name); const unavailable = metric.status === '禁用'; const source = metric.asset === '用户自定义' ? '自定义' : '内置'; return `<tr class="${selected ? 'is-selected' : ''} ${unavailable ? 'is-unavailable' : ''}"><td class="task-metric-check-col"><input type="checkbox" value="${metric.name}" ${selected ? 'checked' : ''} ${unavailable ? 'disabled' : ''} onchange="setTaskMetricSelection(this)" aria-label="选择 ${metric.name}" /></td><td><button type="button" class="task-metric-name-link" onclick="openTaskMetricDrawer('${metric.name}')">${metric.name}</button></td><td class="task-metric-description" title="${metric.description || ''}">${metric.description || '—'}</td><td>${source}</td><td><span class="status ${unavailable ? 'warn' : 'success'}">${unavailable ? '禁用' : '启用'}</span></td></tr>`; }).join('') : '<tr><td colspan="5" class="empty-cell">未找到匹配的评测指标。</td></tr>'}</tbody></table></div></div>`;
}

function taskMetricDrawer() {
  const metricName = window.EvalState.taskMetricDrawer;
  if (!metricName) return '';
  const metric = taskMetricCatalog().find((item) => item.name === metricName);
  if (!metric) return '';
  return `<div class="drawer-layer health-metric-drawer-layer task-metric-drawer-layer" role="presentation"><section class="drawer health-metric-drawer task-metric-drawer" role="dialog" aria-modal="true" aria-label="${metric.name}"><div class="drawer-header"><span>${metric.name}</span><button class="drawer-close" aria-label="关闭" onclick="closeTaskMetricDrawer()">×</button></div><div class="drawer-body"><section class="health-metric-drawer-section"><h3>指标说明</h3><p>${metric.description || '用于衡量本次评测目标的关键表现。'}</p></section><section class="health-metric-drawer-section"><h3>评测规则</h3><pre>${metric.prompt || '按当前指标规则执行评测。'}</pre></section></div></section></div>`;
}

function beginNewTask(type = 'custom') {
  window.EvalState.retestContext = null;
  window.EvalState.taskWizardStep = 1;
  window.EvalState.taskMetricPickerOpen = false;
  window.EvalState.taskDataSource = 'Trace';
  window.EvalState.taskDatasetId = null;
  window.EvalState.taskTraceSourceId = null;
  window.EvalState.taskTraceTimeRange = '近 7 天';
  window.EvalState.taskTraceStartDate = '2026-08-01';
  window.EvalState.taskTraceEndDate = '2026-08-07';
  window.EvalState.taskSelectedMetrics = null;
  window.EvalState.taskObjectKeyword = '';
  window.EvalState.healthObjectKeyword = '';
  window.EvalState.healthObjectPage = 1;
  window.EvalState.taskFormName = null;
  window.EvalState.taskFormDescription = '';
  window.EvalState.taskFormChangeSummary = '';
  window.EvalState.taskType = taskTypeOptions.some((item) => item.id === type) ? type : 'custom';
  window.EvalState.taskObjectIndex = window.EvalState.taskType === 'health' ? -1 : 0;
  window.EvalState.taskObjectType = 'Agent';
  window.EvalState.taskMetricSourceFilter = 'all';
  window.EvalState.taskTypeModal = null;
  setRoute(type === 'health' ? 'task-new-health' : 'task-new-custom');
}

function tasksPage() {
  const concise = (value) => String(value || '').replace(/\s*Agent(?=\s|$)/g, '').replace(/\s{2,}/g, ' ').trim();
  const rows = taskListRows();
  return h`<div class="content-narrow eval-page task-list-page">${pageHead('评测任务')}${taskListQueryBar()}<div class="table-scroll"><table class="table eval-table task-table"><thead><tr><th>任务名称</th><th>任务版本</th><th>${taskHeaderFilter('评测类型', 'taskType', [['health', '健康度评测'], ['custom', '自定义评测']])}</th><th>评测对象</th><th>${taskHeaderFilter('对象类型', 'objectType', [['Agent', 'Agent']])}</th><th>评测指标数</th><th>${taskHeaderFilter('任务状态', 'status', [['待运行', '待运行'], ['运行中', '运行中'], ['已完成', '已完成'], ['已失败', '已失败']])}</th><th>更新时间</th><th>操作</th></tr></thead><tbody>${rows.length ? rows.map((task) => { const current = taskListStatus(task); const runId = current.run?.runId || task.runId; return `<tr><td><button class="link table-primary-link" onclick="openTask('${runId}')">${concise(task.name)}</button></td><td>${task.version}</td><td>${taskTypeLabel(task)}</td><td>${concise(task.object)}</td><td><span class="type-pill">${task.type}</span></td><td>${task.metrics.length} 项</td><td>${status(current.label, current.type)}</td><td>${current.run?.createdAt || task.time}</td><td>${taskListActions(task)}</td></tr>`; }).join('') : '<tr><td colspan="9" class="empty-cell">暂无符合条件的评测任务</td></tr>'}</tbody></table></div>${taskTypeModal()}</div>`;
}

function taskWizardStepsMarkup(stepLabels, step) {
  return `<div class="wizard-steps"><div class="wizard-step-track">${stepLabels.map((item, index) => `${index ? '<i class="wizard-step-connector" aria-hidden="true"></i>' : ''}<button class="wizard-step ${step === index + 1 ? 'active' : ''} ${step > index + 1 ? 'completed' : ''}" data-step="${index + 1}" aria-current="${step === index + 1 ? 'step' : 'false'}" onclick="changeTaskWizardStep(${index + 1})"><span>${step > index + 1 ? '✓' : index + 1}</span><strong>${item.label}</strong></button>`).join('')}</div></div>`;
}

function taskEditPage() {
  const task = selectedTaskRecord();
  if (!task) return h`<div class="content-narrow eval-page task-edit-page">${pageHead('编辑评测任务', '', '评测任务')}<section class="eval-section"><div class="decision-notice neutral"><b>请先从任务列表选择一条评测任务。</b><p>返回列表后，可通过“编辑”操作修改任务配置。</p><button class="btn" onclick="setRoute('tasks')">返回任务列表</button></div></section></div>`;
  const object = selectedTaskObject();
  const metrics = selectedTaskMetrics();
  const dataSource = selectedTaskDataSource();
  const step = currentTaskWizardStep();
  if (selectedTaskType() === 'health') return healthTaskWizard(object, healthMetricNames(), 'edit');
  const stepLabels = [{ label: '选择 Agent' }, { label: '评测样本与指标' }];
  return h`<div class="content-narrow eval-page task-new-page task-edit-page custom-task-page">${pageHead('编辑评测任务', '', '评测任务')}<section class="eval-section"><div class="decision-notice neutral decision-notice--single-line"><b>配置变更将保存为新的任务版本。</b><p>已产生的运行和报告继续绑定原版本，不会被本次编辑覆盖。</p></div></section><div class="wizard-layout agentloop-wizard task-wizard" data-current-step="${step}"><div class="wizard-main">${taskWizardStepsMarkup(stepLabels, step)}${taskObjectStep(object, step)}${taskDataAndMetricStep(object, dataSource, metrics, step)}</div></div><div class="wizard-footer"><button class="btn" type="button" onclick="setRoute('tasks')">取消</button><button class="btn ${step === 1 ? 'hidden' : ''}" onclick="changeTaskWizardStep(${step - 1})">上一步</button><button class="btn primary ${step === 2 ? 'hidden' : ''}" onclick="changeTaskWizardStep(${step + 1})">下一步</button><button class="btn primary ${step === 2 ? '' : 'hidden'}" onclick="saveTaskEdit()">保存为新版本</button></div></div>`;
}

function openTaskEdit(runId) {
  const task = taskRecordByRunId(runId);
  if (!task) return;
  window.EvalState.selectedTaskIndex = taskRecords.indexOf(task);
  window.EvalState.selectedTaskId = task.id;
  window.EvalState.selectedRunId = task.runId;
  window.EvalState.taskType = task.taskType || task.manifest?.taskType || 'custom';
  window.EvalState.taskObjectIndex = taskObjects.findIndex((object) => object.id === task.objectId);
  window.EvalState.healthObjectKeyword = '';
  window.EvalState.healthObjectPage = Math.floor(Math.max(0, window.EvalState.taskObjectIndex) / Number(window.EvalState.healthObjectPageSize || 10)) + 1;
  window.EvalState.taskObjectType = task.type;
  window.EvalState.taskDataSource = task.data;
  const data = (task.currentConfig || taskConfigSnapshot(task)).data;
  window.EvalState.taskDatasetId = data.datasetId || null;
  window.EvalState.taskTraceSourceId = data.traceSourceId || null;
  window.EvalState.taskTraceStartDate = data.traceStart || null;
  window.EvalState.taskTraceEndDate = data.traceEnd || null;
  window.EvalState.taskSelectedMetrics = [...task.metrics];
  window.EvalState.taskFormName = task.name;
  window.EvalState.taskFormDescription = task.description || '';
  window.EvalState.taskFormChangeSummary = '';
  window.EvalState.taskWizardStep = 1;
  setRoute('task-edit');
}

function saveTaskEdit() {
  const task = window.EvalTaskForm.editingTask();
  if (!task) return;
  const previous = task.currentConfig || taskConfigSnapshot(task);
  if (selectedTaskType() !== previous.taskType) { showToast('编辑时不可修改评测类型'); return; }
  if (previous.taskType === 'health' && healthTaskBoundToObject(previous.object, task.id)) { showToast('该智能体已绑定其他健康度评测任务，无法重复保存'); return; }
  const form = window.EvalTaskForm.values(selectedTaskObject(), selectedTaskType());
  const name = form.name.trim();
  const description = form.description.trim();
  const changeSummary = form.changeSummary.trim();
  const metrics = selectedTaskMetrics();
  if (!name) { showToast('请填写任务名称'); return; }
  if (!changeSummary) {
    window.EvalState.taskWizardStep = 1;
    showToast('请填写变更说明');
    window.EvalRuntime.render();
    return;
  }
  if (!metrics.length) { showToast('请至少选择一个评测指标'); return; }
  const config = { name, description, taskType: selectedTaskType(), object: { ...previous.object }, data: window.EvalTaskForm.sampleConfig(selectedTaskObject(), selectedTaskType()), metrics: [...metrics] };
  if (window.EvalTaskVersions.fingerprint(previous) === window.EvalTaskVersions.fingerprint(config)) {
    showToast('任务内容未修改，无需保存新版本');
    return;
  }
  const version = nextTaskVersion(task);
  task.updatedAt = taskTimestamp();
  task.time = task.updatedAt;
  applyTaskConfig(task, config);
  task.version = version;
  task.versionHistory.unshift({ version, summary: changeSummary, updatedAt: task.updatedAt, operator: '当前用户', config: cloneTaskConfig(config) });
  showToast(`已保存为任务版本 ${version}`);
  window.EvalState.taskFormName = null;
  window.EvalState.taskFormDescription = null;
  window.EvalState.taskFormChangeSummary = '';
  setRoute('tasks');
}

function taskNewPage(routeType = '') {
  if (routeType === 'health' || routeType === 'custom') window.EvalState.taskType = routeType;
  const object = selectedTaskObject();
  const metrics = selectedTaskMetrics();
  const dataSource = selectedTaskDataSource();
  const step = currentTaskWizardStep();
  if (selectedTaskType() === 'health') return healthTaskWizard(object, healthMetricNames());
  const stepLabels = [
    { label: '选择 Agent' },
    { label: '评测样本与指标' },
  ];
  return h`<div class="content-narrow eval-page task-new-page custom-task-page">${pageHead(selectedTaskType() === 'custom' ? '新建自定义评测任务' : '新建评测任务', '', '评测任务')}${retestContextNotice()}<div class="wizard-layout agentloop-wizard task-wizard" data-current-step="${step}"><div class="wizard-main">${taskWizardStepsMarkup(stepLabels, step)}${taskObjectStep(object, step)}${taskDataAndMetricStep(object, dataSource, metrics, step)}</div></div><div class="wizard-footer"><button class="btn" type="button" onclick="setRoute('tasks')">取消</button><button class="btn ${step === 1 ? 'hidden' : ''}" onclick="changeTaskWizardStep(${step - 1})">上一步</button><button class="btn primary ${step === 2 ? 'hidden' : ''}" onclick="changeTaskWizardStep(${step + 1})">下一步</button><button class="btn primary ${step === 2 ? '' : 'hidden'}" onclick="createAndRunTask()">提交</button></div></div>`;
}

function taskNewHealthPage() { return taskNewPage('health'); }
function taskNewCustomPage() { return taskNewPage('custom'); }

function taskObjectStep(object, step) {
  return `<div class="wizard-body" data-step="1" ${step === 1 ? '' : 'hidden'}>${window.EvalTaskForm.basicInfo(object, 'custom')}${window.EvalTaskForm.objectSection(object, 'custom')}</div>`;
}

function taskDataAndMetricStep(object, source, metrics, step) {
  const selected = metrics;
  return `<div class="wizard-body custom-task-config-step" data-step="2" ${step === 2 ? '' : 'hidden'}><section class="eval-section task-sample-section"><div class="section-head"><span>选择评测样本</span></div>${taskDataSourceChoices(source)}${taskDataConfig(source, object)}</section><section class="eval-section task-metric-selection-section"><div class="section-head"><span>选择评测指标</span></div><span class="sr-only">已选择的评测指标 ${selected.length} 项</span>${taskMetricPicker(selected)}${taskMetricDrawer()}</section></div>`;
}
function taskDetailPage() {
  const task = selectedTaskRecord();
  if (!task) return h`<div class="content-narrow eval-page agentloop-task-detail-page">${pageHead('评测任务详情', '', '评测任务')}<section class="eval-section"><div class="decision-notice neutral"><b>未选择有效的评测运行。</b><p>请从任务列表、资产治理页或对象评测记录打开具体任务，详情页不会回退到其他任务。</p><button class="btn" onclick="setRoute('tasks')">返回任务列表</button></div></section></div>`;
  const manifest = task.manifest;
  const active = 'basic';
  const isFailed = task.state[0] === '已失败';
  const stateNotice = isFailed ? `<div class="decision-notice danger"><b>${task.state[0]}：${task.failureReason || '本次运行未生成评测结果。'}</b><p>运行 ${task.runId} 及其对象、数据、指标和执行器快照已保留，可再次启动。</p></div>` : '';
  const content = taskBasicInfo(task);
  return h`<div class="content-narrow eval-page agentloop-task-detail-page">${pageHead('评测任务详情', '', '评测任务')}<div class="tabs"><button class="tab ${active === 'basic' ? 'active' : ''}" onclick="switchTaskDetailTab('basic')">基本信息</button></div>${stateNotice}${content}${retestResultComparison(manifest)}</div>`;
}
function healthTaskWizard(object, metrics, mode = 'new') {
  const isEdit = mode === 'edit';
  const selected = healthSelectedObject() || (isEdit ? object : null);
  const blocked = unavailableTaskMetrics(healthMetricNames());
  const submit = isEdit ? 'saveTaskEdit()' : 'createAndRunTask()';
  return `<div class="content-narrow eval-page task-new-page ${isEdit ? 'task-edit-page ' : ''}health-task-page">${pageHead(isEdit ? '编辑评测任务' : '新建健康度评测任务', '', '评测任务')}${isEdit ? '<section class="eval-section"><div class="decision-notice neutral decision-notice--single-line"><b>健康度配置变更将保存为新的任务版本。</b><p>历史运行继续绑定原有版本和固定指标快照。</p></div></section>' : ''}${window.EvalTaskForm.basicInfo(object, 'health')}${window.EvalTaskForm.objectSection(object, 'health')}<section class="eval-section health-metric-section"><div class="section-head"><span>健康度评测指标</span><small>共 ${healthMetricCatalog().length} 项指标</small></div>${healthMetricBrowser()}${blocked.length ? `<div class="decision-notice danger"><b>当前无法启动健康度评测。</b><p>固定指标「${blocked.join('、')}」已被禁用，请先在评测指标中启用后再运行。</p></div>` : ''}</section><div class="wizard-footer health-task-footer"><button class="btn" type="button" onclick="setRoute('tasks')">取消</button><button class="btn primary" onclick="${submit}" ${blocked.length || !selected ? 'disabled' : ''}>${isEdit ? '保存为新版本' : '提交并执行'}</button></div>${healthMetricDrawer()}</div>`;
}

function taskTypeModal() {
  const modal = window.EvalState.taskTypeModal;
  if (!modal) return '';
  const selected = modal.selected || 'custom';
  return `<div class="modal-layer task-type-modal-layer" role="presentation"><section class="modal task-type-modal" role="dialog" aria-modal="true" aria-label="选择评测任务类型"><div class="modal-header"><span>选择评测任务类型</span><button class="task-type-modal-close" type="button" aria-label="关闭" onclick="closeTaskTypeModal()"><svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg></button></div><div class="modal-body"><p class="task-type-modal-intro">请先选择任务类型，创建后将根据类型进入对应的评测配置流程。</p><div class="task-type-choice-grid">${taskTypeOptions.map((type) => `<label class="task-type-choice ${selected === type.id ? 'is-selected' : ''}"><input type="radio" name="task-type-modal" value="${type.id}" ${selected === type.id ? 'checked' : ''} onchange="selectTaskType('${type.id}')" /><span class="task-type-choice-title"><b>${type.name}</b>${selected === type.id ? '<em>已选择</em>' : ''}</span><small>${type.description}</small></label>`).join('')}</div></div><div class="modal-footer"><button class="btn" onclick="closeTaskTypeModal()">取消</button><button class="btn primary" onclick="confirmTaskTypeSelection()">下一步</button></div></section></div>`;
}

function openTaskTypeModal() {
  window.EvalState.taskTypeModal = { selected: 'custom' };
  window.EvalRuntime.render();
}

function closeTaskTypeModal() {
  window.EvalState.taskTypeModal = null;
  window.EvalRuntime.render();
}

function confirmTaskTypeSelection() {
  const modal = window.EvalState.taskTypeModal;
  beginNewTask(modal && modal.selected ? modal.selected : 'custom');
}

function changeTaskWizardStep(step) {
  window.EvalState.taskWizardStep = Math.min(2, Math.max(1, Number(step)));
  window.EvalRuntime.render();
}

function selectTaskType(type) {
  const nextType = taskTypeOptions.some((item) => item.id === type) ? type : 'custom';
  if (window.EvalState.taskTypeModal) {
    window.EvalState.taskTypeModal.selected = nextType;
    window.EvalRuntime.render();
    return;
  }
  window.EvalState.taskType = nextType;
  window.EvalState.taskDataSource = 'Trace';
  window.EvalState.taskDatasetId = null;
  window.EvalState.taskMetricKeyword = '';
  window.EvalState.taskObjectIndex = nextType === 'health' ? -1 : 0;
  window.EvalState.healthObjectPage = 1;
  window.EvalState.healthObjectKeyword = '';
  window.EvalState.taskSelectedMetrics = nextType === 'health' ? healthMetricNames() : null;
  window.EvalRuntime.render();
}

function selectTaskObjectType(type) {
  if (window.EvalTaskForm?.editingTask()) return;
  window.EvalState.taskObjectType = type;
  const firstObject = taskObjects.find((item) => item.type === type);
  window.EvalState.taskObjectIndex = selectedTaskType() === 'health' ? -1 : (firstObject ? taskObjects.indexOf(firstObject) : -1);
  window.EvalState.taskDatasetId = null;
  window.EvalState.taskTraceSourceId = null;
  window.EvalState.taskSelectedMetrics = null;
  window.EvalRuntime.render();
}

function selectTaskObjectBySearch(value) {
  const query = String(value || '').trim();
  const object = taskObjects.find((item) => [item.name, item.id, `${item.name} · ${item.id} · ${item.version}`].includes(query));
  if (!object) {
    showToast('请从下拉候选项中选择有效的 Agent');
    return;
  }
  selectTaskObject(taskObjects.indexOf(object));
}

function filterTaskObjectTable(value) {
  const query = String(value || '').trim().toLowerCase();
  document.querySelectorAll('.task-object-table tbody tr[data-task-object]').forEach((row) => {
    row.hidden = Boolean(query) && !row.dataset.taskObject.toLowerCase().includes(query);
  });
}

function applyHealthObjectSearch() {
  window.EvalState.healthObjectPage = 1;
  window.EvalRuntime.render();
}

function resetHealthObjectSearch() {
  window.EvalState.healthObjectKeyword = '';
  window.EvalState.healthObjectPage = 1;
  window.EvalRuntime.render();
}

function selectHealthObject(index) {
  selectTaskObject(index);
}

function changeHealthObjectPage(page) {
  window.EvalState.healthObjectPage = Math.max(1, Number(page) || 1);
  window.EvalRuntime.render();
}

/**
 * 页码按钮组：按《分页与列表浮层》§1 L10-16 输出 32×32 页码按钮，当前页品牌底白字。
 * 只决定"显示哪几页"，翻页仍然调用原有的 changeHealthObjectPage(n)，逻辑不变。
 * 页数较多时以当前页为中心最多显示 5 个页码。
 */
function healthObjectPageButtons(page, totalPages) {
  const max = Math.max(1, Number(totalPages) || 1);
  const current = Math.min(Math.max(1, Number(page) || 1), max);
  const visible = 5;
  let start = Math.max(1, current - Math.floor(visible / 2));
  let end = Math.min(max, start + visible - 1);
  start = Math.max(1, end - visible + 1);
  const buttons = [];
  for (let n = start; n <= end; n += 1) {
    buttons.push(`<button class="page-btn ${n === current ? 'is-current' : ''}" type="button" aria-label="第 ${n} 页" ${n === current ? 'aria-current="page"' : `onclick="changeHealthObjectPage(${n})"`}>${n}</button>`);
  }
  return buttons.join('');
}

function changeHealthObjectPageSize(size) {
  window.EvalState.healthObjectPageSize = Number(size) || 10;
  window.EvalState.healthObjectPage = 1;
  window.EvalRuntime.render();
}

function selectTaskObject(index) {
  if (window.EvalTaskForm?.editingTask()) return;
  const object = taskObjects[index];
  if (!object) return;
  window.EvalState.taskObjectIndex = index;
  window.EvalState.taskObjectType = object.type;
  window.EvalState.taskDatasetId = null;
  window.EvalRuntime.render();
}

function setTaskDataSource(source) {
  window.EvalState.taskDataSource = source;
  const selectedDataset = selectedTaskDataset();
  if (source === '数据集' && !window.EvalState.taskDatasetId) window.EvalState.taskDatasetId = selectedDataset ? selectedDataset.id : null;
  window.EvalRuntime.render();
}

function selectTaskDataset(datasetId) {
  const assets = window.EvalAssets || {};
  if (!(assets.datasets || []).some((dataset) => dataset.id === datasetId)) return;
  window.EvalState.taskDatasetId = datasetId;
  window.EvalState.taskDatasetKeyword = '';
  window.EvalState.taskDatasetDropdownOpen = false;
  window.EvalRuntime.render();
}

function openTaskDatasetDropdown() {
  window.EvalState.taskDatasetDropdownOpen = true;
  window.EvalState.taskDatasetKeyword = window.EvalState.taskDatasetKeyword || '';
  window.EvalRuntime.render();
}

function filterTaskDatasets(keyword) {
  window.EvalState.taskDatasetKeyword = keyword;
  window.EvalState.taskDatasetDropdownOpen = true;
  window.EvalRuntime.render();
}

function selectTaskDatasetByName(value) {
  const assets = window.EvalAssets || {};
  const dataset = (assets.datasets || []).find((item) => item.name === String(value || '').trim());
  if (!dataset) return;
  selectTaskDataset(dataset.id);
}

function selectTaskTraceSource(traceSourceId) {
  const object = selectedTaskObject();
  const source = ((window.EvalAssets || {}).traceSources || []).find((item) => item.id === traceSourceId && item.objectId === object.id && item.calculation?.[0] === '计算完成');
  if (!source) return;
  window.EvalState.taskTraceSourceId = source.id;
  window.EvalRuntime.render();
}

function selectTaskTraceRange(range) { window.EvalState.taskTraceTimeRange = range || '近 7 天'; window.EvalRuntime.render(); }
function selectTaskTracePreset(preset) {
  const end = new Date('2026-08-07T00:00:00');
  const days = preset === '近 1 天' ? 1 : preset === '近 30 天' ? 30 : 7;
  const start = new Date(end);
  start.setDate(end.getDate() - days + 1);
  window.EvalState.taskTraceStartDate = start.toISOString().slice(0, 10);
  window.EvalState.taskTraceEndDate = end.toISOString().slice(0, 10);
  window.EvalState.taskTraceTimeRange = preset;
  window.EvalRuntime.render();
}
function selectTaskTraceDateRange() {
  const start = document.querySelector('#trace-start-date')?.value;
  const end = document.querySelector('#trace-end-date')?.value;
  if (!start || !end) return;
  window.EvalState.taskTraceStartDate = start;
  window.EvalState.taskTraceEndDate = end;
  window.EvalState.taskTraceTimeRange = `${start} 至 ${end}`;
  window.EvalRuntime.render();
}function searchTaskMetrics(keyword) {
  window.EvalState.taskMetricDraftKeyword = keyword;
}

function applyTaskMetricSearch() {
  window.EvalState.taskMetricKeyword = window.EvalState.taskMetricDraftKeyword || '';
  window.EvalRuntime.render();
}

function resetTaskMetricSearch() {
  window.EvalState.taskMetricKeyword = '';
  window.EvalState.taskMetricDraftKeyword = '';
  window.EvalState.taskMetricSourceFilter = 'all';
  window.EvalRuntime.render();
}

function selectTaskMetricSourceFilter(filter) {
  window.EvalState.taskMetricSourceFilter = ['all', 'built-in', 'custom'].includes(filter) ? filter : 'all';
  window.EvalRuntime.render();
}

function openTaskMetricDrawer(name) {
  window.EvalState.taskMetricDrawer = name;
  window.EvalRuntime.render();
}

function closeTaskMetricDrawer() {
  window.EvalState.taskMetricDrawer = null;
  window.EvalRuntime.render();
}

function toggleTaskMetricPicker() {
  window.EvalState.taskMetricPickerOpen = !window.EvalState.taskMetricPickerOpen;
  if (!window.EvalState.taskMetricPickerOpen) window.EvalState.taskMetricKeyword = '';
  window.EvalRuntime.render();
}

function setTaskMetricSelection(input) {
  const selected = new Set(selectedTaskMetrics());
  if (input.checked) selected.add(input.value); else selected.delete(input.value);
  window.EvalState.taskSelectedMetrics = taskMetricCatalog().map((item) => item.name).filter((name) => selected.has(name));
  window.EvalState.taskMetricPickerOpen = true;
  window.EvalRuntime.render();
}

function removeTaskMetric(name) {
  window.EvalState.taskSelectedMetrics = selectedTaskMetrics().filter((item) => item !== name);
  window.EvalRuntime.render();
}

function openHealthMetricDrawer(name) {
  window.EvalState.healthMetricDrawer = name;
  window.EvalRuntime.render();
}

function closeHealthMetricDrawer() {
  window.EvalState.healthMetricDrawer = null;
  window.EvalRuntime.render();
}

function openRunBadCases(runId) { window.EvalState.selectedRunId = runId || null; setRoute('bad-cases'); }

function openTask(runId) {
  const reference = taskRunReference(runId);
  const task = reference ? reference.task : null;
  window.EvalState.selectedTaskIndex = task ? taskRecords.indexOf(task) : -1;
  window.EvalState.selectedTaskId = task ? task.id : null;
  window.EvalState.selectedRunId = reference && reference.manifest ? reference.manifest.runId : null;
  window.EvalState.taskDetailTab = 'basic';
  setRoute('task-detail');
}

function openTaskReport(runId) {
  window.openEvaluationReportDetail(runId);
}

function deleteTask(runId) {
  const task = taskRecordByReference(runId);
  if (!task) return;
  // L-B28（2026-11-04）：原生 window.confirm 换成标准确认弹窗，与评测数据集页口径一致
  window.kjConfirm({
    title: '删除评测任务',
    message: `确认删除评测任务“${task.name}”？删除后不可恢复。`,
    confirmText: '删除',
    cancelText: '取消',
    onConfirm: () => deleteTaskConfirmed(runId)
  });
}

function deleteTaskConfirmed(runId) {
  const task = taskRecordByReference(runId);
  if (!task) return;
  const index = taskRecords.indexOf(task);
  if (index < 0) return;
  taskRecords.splice(index, 1);
  if (window.EvalState.selectedTaskId === task.id || window.EvalState.selectedRunId === task.runId) {
    window.EvalState.selectedTaskIndex = -1;
    window.EvalState.selectedTaskId = null;
    window.EvalState.selectedRunId = null;
  }
  showToast('评测任务已删除');
  window.EvalRuntime.render();
}

function completeTask(runId) {
  if (!window.EvalTaskRuns.finish(runId, '已完成')) return;
  showToast('运行完成，已基于当前快照生成正式报告');
  window.EvalRuntime.render();
}

function failTask(runId) {
  if (!window.EvalTaskRuns.finish(runId, '已失败', '评测执行器调用超时，未生成正式报告。')) return;
  showToast('运行失败，快照已保留；可再次启动');
  window.EvalRuntime.render();
}

function stopTask(runId) {
  if (!window.EvalTaskRuns.finish(runId, '已失败', '运行已由用户停止，未生成正式报告。')) return;
  showToast('任务已停止，状态变为已失败，可再次启动');
  window.EvalRuntime.render();
}

function switchTaskDetailTab(tab) {
  window.EvalState.taskDetailTab = tab;
  window.EvalRuntime.render();
}

function createAndRunTask() {
  if (selectedTaskType() === 'health' && window.EvalState.taskObjectIndex < 0) {
    showToast('请选择一个 Agent 作为评测对象');
    return;
  }
  const object = selectedTaskObject();
  if (selectedTaskType() === 'health' && healthTaskBoundToObject(object)) { showToast('该智能体已绑定健康度评测任务，请使用已有任务'); return false; }
  const form = window.EvalTaskForm.values(object, selectedTaskType());
  const name = form.name.trim();
  const description = form.description.trim();
  if (!name) { showToast('请填写任务名称'); return; }
  const metrics = selectedTaskType() === 'health' ? healthMetricNames() : selectedTaskMetrics();
  const retest = window.EvalState.retestContext;
  const requiredMetrics = selectedTaskType() === 'health' ? healthMetricNames() : metrics;
  const disabledMetrics = unavailableTaskMetrics(requiredMetrics);
  if (disabledMetrics.length) { showToast(`指标「${disabledMetrics.join('、')}」已禁用，无法执行评测`); return; }
  if (!metrics.length) { showToast('请至少选择一个适用于当前对象的评测指标'); return; }
  const sequence = nextTaskSequence();
  const id = uniqueTaskId(sequence);
  const runId = uniqueRunId(sequence);
  const taskType = selectedTaskType();
  const dataSource = taskType === 'health' ? 'Trace' : selectedTaskDataSource();
  const selectedDataset = selectedTaskDataset();
  const selectedTrace = selectedTaskTraceSource(object);
  const sampleConfig = window.EvalTaskForm.sampleConfig(object, taskType);
  if (taskType !== 'health' && dataSource === 'Trace' && !selectedTrace) { showToast('当前对象没有可用的 Agent Trace，请先新增 Trace 并完成计算'); return; }
  if (dataSource === '数据集' && !selectedDataset) { showToast('请选择适用于当前对象的评测数据集'); return; }
  const retestSnapshot = retest && retest.datasetSnapshot;
  const datasetSnapshot = selectedDataset && selectedDataset.snapshotId;
  const runManifest = {
    runId, taskId: id, taskName: name, taskDescription: description, object: { id: object.id, name: object.name, type: object.type, version: object.version },
    data: { source: dataSource, datasetId: dataSource === '数据集' && selectedDataset ? selectedDataset.id : null, datasetVersion: dataSource === '数据集' && selectedDataset ? selectedDataset.version : null, traceSourceId: dataSource === 'Trace' && selectedTrace ? selectedTrace.id : null, snapshotId: retestSnapshot || (dataSource === '数据集' ? datasetSnapshot || 'DATA-001@v1.0' : dataSource === 'Trace' && selectedTrace ? `${selectedTrace.id}@${selectedTrace.updatedAt.replace(/[- :]/g, '')}` : `TRACE-20260801-20260806-300`), sampleCount: (retest && retest.samples) || 300, fields: object.fields, sampling: retest ? `异常回归集 · 来源 ${retest.sourceRunId}` : '固定采样 · 随机种子 20260806', ...sampleConfig },
    metrics: metrics.map((name) => metricRunSnapshot(metricByName(name), name)),
    taskType, taskVersion: 'V1',
    retest: retest ? Object.assign({}, retest) : null,
    executor: { engine: '评测执行引擎 v2.3', judge: 'Qwen Judge Pro', temperature: '0.1', retries: 2, fallback: '未触发', actualRetries: 0 },
    status: '运行中',
    createdAt: taskTimestamp(), progress: 0, duration: '执行中'
  };
  const task = { id, taskType, version: 'V1', runId, rootRunId: runId, name, description, object: object.name, objectId: object.id, objectVersion: object.version, type: object.type, data: dataSource, metrics, time: runManifest.createdAt, state: ['运行中', 'info'], manifest: runManifest, progress: 0, retryCount: 0, runHistory: [runManifest] };
  task.createdAt = runManifest.createdAt;
  task.updatedAt = runManifest.createdAt;
  task.currentConfig = taskConfigSnapshot(task);
  task.versionHistory = [{ version: 'V1', summary: '创建评测任务', updatedAt: runManifest.createdAt, operator: '当前用户', config: cloneTaskConfig(task.currentConfig) }];
  taskRecords.unshift(task);
  window.EvalState.taskRuns.unshift(runManifest);
  window.EvalState.selectedTaskIndex = 0;
  window.EvalState.selectedTaskId = id;
  window.EvalState.selectedRunId = runId;
  window.EvalState.retestContext = null;
  window.EvalState.taskDetailTab = 'basic';
  setRoute('task-detail');
  return true;
}

function startTask(runId) {
  const task = taskRecordByRunId(runId);
  if (!task) return;
  if (hasRunningTaskRun(task)) {
    showToast('当前任务已有运行中的记录，不能重复启动');
    return;
  }
  const disabledMetrics = unavailableTaskMetrics(task.metrics || []);
  if (disabledMetrics.length) { showToast(`指标「${disabledMetrics.join('、')}」已禁用，无法启动该任务`); return; }
  const config = task.currentConfig || taskConfigSnapshot(task);
  if (config.taskType === 'health' && healthTaskBoundToObject(config.object, task.id)) { showToast('该智能体已绑定其他健康度评测任务，无法重复启动'); return; }
  window.EvalTaskRuns.sync(task);
  const source = task.manifest || historicalManifest(task);
  const object = taskObjects.find((item) => item.id === config.object.id);
  if (!object?.version) { showToast('当前 Agent 或版本不可用，无法启动评测'); return; }
  const dataset = config.data.source === '数据集' ? (window.EvalAssets?.datasets || []).find((item) => item.id === config.data.datasetId) : null;
  if (config.data.source === '数据集' && !dataset) { showToast('评测数据集已不可用，无法启动评测'); return; }
  const nextRunId = window.EvalTaskRuns.nextId(task);
  const startedAt = taskTimestamp();
  const runManifest = Object.assign(cloneRunManifest(source), {
    runId: nextRunId,
    taskId: task.id,
    taskName: task.name,
    taskDescription: task.description || '',
    taskType: config.taskType || task.taskType || source.taskType || 'custom', taskVersion: task.version,
    status: '运行中',
    progress: 0,
    failureReason: null,
    duration: '执行中',
    createdAt: startedAt,
    executor: Object.assign({}, source.executor, { completedAt: null })
  });
  delete runManifest.report;
  runManifest.object = { id: object.id, name: object.name, type: object.type, version: object.version };
  runManifest.data = Object.assign({}, source.data, config.data);
  delete runManifest.data.sampleSetId;
  if (dataset) Object.assign(runManifest.data, { datasetName: dataset.name, datasetVersion: dataset.version || null, snapshotId: dataset.snapshotId || `${dataset.id}@${nextRunId}`, sampleCount: Number(dataset.count || source.data?.sampleCount || 0) });
  else Object.assign(runManifest.data, { datasetId: null, datasetName: null, datasetVersion: null, snapshotId: `${config.data.traceSourceId || object.id}@${nextRunId}` });
  runManifest.metrics = config.metrics.map((metric) => metricRunSnapshot(metricByName(metric), metric));
  task.runHistory = [runManifest, ...(task.runHistory || [])];
  task.runId = nextRunId;
  task.manifest = runManifest;
  task.progress = 0;
  task.failureReason = null;
  window.EvalState.taskRuns.unshift(runManifest);
  task.state = ['运行中', 'info'];
  task.time = startedAt;
  window.EvalTaskRuns.sync(task);
  window.EvalState.selectedTaskIndex = taskRecords.indexOf(task);
  window.EvalState.selectedTaskId = task.id;
  window.EvalState.selectedRunId = nextRunId;
  window.EvalState.taskDetailTab = 'runs';
  showToast(`已启动 ${task.name}，任务 ${task.version} · Agent ${runManifest.object.version}`);
  setRoute('task-detail');
}

function prepareRetestTask(sourceRunId) {
  const sourceReference = taskRunReference(sourceRunId);
  const source = sourceReference ? sourceReference.manifest : null;
  if (!source) return false;
  const objectIndex = taskObjects.findIndex((object) => object.id === source.object.id);
  if (objectIndex < 0) return false;
  window.EvalState.taskObjectIndex = objectIndex;
  window.EvalState.taskType = 'custom';
  window.EvalState.taskObjectType = source.object.type;
  window.EvalState.taskDataSource = source.data.source;
  window.EvalState.taskDatasetId = source.data.datasetId || null;
  window.EvalState.taskSelectedMetrics = source.metrics.map((metric) => metric.name);
  window.EvalState.taskWizardStep = 1;
  window.EvalState.retestContext = {
    sourceRunId: source.runId,
    object: Object.assign({}, source.object),
    metrics: source.metrics.map((metric) => Object.assign({}, metric)),
    datasetSnapshot: source.data.snapshotId,
    samples: source.data.sampleCount,
    sourceScore: typeof reportOverallScore === 'function' ? Math.round(reportOverallScore(sourceReference.task, sourceReference.manifest)) : '—'
  };
  setRoute('task-new');
  return true;
}

window.beginNewTask = beginNewTask;
window.openTaskTypeModal = openTaskTypeModal;
window.closeTaskTypeModal = closeTaskTypeModal;
window.confirmTaskTypeSelection = confirmTaskTypeSelection;
window.selectTaskType = selectTaskType;
window.prepareRetestTask = prepareRetestTask;

window.changeTaskWizardStep = changeTaskWizardStep;
window.selectTaskObjectType = selectTaskObjectType;
window.selectTaskObject = selectTaskObject;
window.selectTaskObjectBySearch = selectTaskObjectBySearch;
window.filterTaskObjectTable = filterTaskObjectTable;
window.setTaskDataSource = setTaskDataSource;
window.selectTaskDataset = selectTaskDataset;
window.openTaskDatasetDropdown = openTaskDatasetDropdown;
window.filterTaskDatasets = filterTaskDatasets;
window.selectTaskDatasetByName = selectTaskDatasetByName;
window.selectTaskTraceSource = selectTaskTraceSource;
window.selectTaskTraceRange = selectTaskTraceRange;
window.selectTaskTracePreset = selectTaskTracePreset;
window.selectTaskTraceDateRange = selectTaskTraceDateRange;
window.searchTaskMetrics = searchTaskMetrics;
window.applyTaskMetricSearch = applyTaskMetricSearch;
window.resetTaskMetricSearch = resetTaskMetricSearch;
window.selectTaskMetricSourceFilter = selectTaskMetricSourceFilter;
window.openTaskMetricDrawer = openTaskMetricDrawer;
window.closeTaskMetricDrawer = closeTaskMetricDrawer;
window.toggleTaskMetricPicker = toggleTaskMetricPicker;
window.setTaskMetricSelection = setTaskMetricSelection;
window.removeTaskMetric = removeTaskMetric;
window.openRunBadCases = openRunBadCases;
window.openTask = openTask;
window.openTaskReport = openTaskReport;
window.openTaskEdit = openTaskEdit;
window.saveTaskEdit = saveTaskEdit;
window.setTaskListFilter = setTaskListFilter;
window.setTaskHeaderDraft = setTaskHeaderDraft;
window.toggleTaskHeaderFilter = toggleTaskHeaderFilter;
window.applyTaskHeaderFilter = applyTaskHeaderFilter;
window.resetTaskHeaderFilter = resetTaskHeaderFilter;
window.applyTaskListQuery = applyTaskListQuery;
window.resetTaskListQuery = resetTaskListQuery;
window.applyHealthObjectSearch = applyHealthObjectSearch;
window.resetHealthObjectSearch = resetHealthObjectSearch;
window.openHealthMetricDrawer = openHealthMetricDrawer;
window.copyHealthMetricRule = copyHealthMetricRule;
window.closeHealthMetricDrawer = closeHealthMetricDrawer;
window.selectHealthObject = selectHealthObject;
window.changeHealthObjectPage = changeHealthObjectPage;
window.changeHealthObjectPageSize = changeHealthObjectPageSize;
window.deleteTask = deleteTask;
window.completeTask = completeTask;
window.failTask = failTask;
window.stopTask = stopTask;
window.switchTaskDetailTab = switchTaskDetailTab;
window.createAndRunTask = createAndRunTask;
window.startTask = startTask;
window.EvalRuntime.register({ tasks: tasksPage, 'task-new': taskNewPage, 'task-new-health': taskNewHealthPage, 'task-new-custom': taskNewCustomPage, 'task-detail': taskDetailPage, 'task-edit': taskEditPage });


















