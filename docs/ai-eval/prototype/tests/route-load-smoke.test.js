const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
let lastHtml = '';
const app = {};
Object.defineProperty(app, 'innerHTML', {
  get: () => lastHtml,
  set: (value) => { lastHtml = value; },
});

const listeners = {};
let context;
const document = {
  querySelector(selector) {
    return selector === '#app' ? app : null;
  },
  querySelectorAll() {
    return [];
  },
  addEventListener(name, handler) {
    listeners[name] = handler;
  },
  body: { appendChild() {} },
  head: {
    appendChild(script) {
      try {
        const rel = script.src.replace(/^\.\//, '');
        vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), context, { filename: rel });
        script.onload();
      } catch (error) {
        script.onerror(error);
      }
    },
  },
  createElement() {
    return {
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      setAttribute() {},
      appendChild() {},
      insertAdjacentElement() {},
      closest() { return null; },
    };
  },
};

const window = {
  document,
  location: { hash: '' },
  addEventListener(name, handler) { listeners[`window:${name}`] = handler; },
  setTimeout,
  clearTimeout,
  confirm: () => true,
};

context = vm.createContext({
  window,
  document,
  location: window.location,
  console,
  setTimeout,
  clearTimeout,
  Promise,
  Map,
  Set,
  Array,
  Number,
  String,
  Object,
  Math,
  Error,
  confirm: () => true,
  setRoute: (route) => { window.location.hash = route; },
});

function load(rel) {
  vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), context, { filename: rel });
}

async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 10));
}

async function render(hash) {
  window.location.hash = hash;
  await context.window.EvalRuntime.render();
  return lastHtml;
}

function need(text, message) {
  if (!lastHtml.includes(text)) throw new Error(`${message || 'Missing expected text'} Expected: ${text}`);
}

function omit(text, message) {
  if (lastHtml.includes(text)) throw new Error(message || `Unexpected: ${text}`);
}

(async () => {
  load('scripts/core/ui.js');
  load('scripts/core/shell.js');
  load('scripts/core/runtime.js');
  await settle();

  const routes = [
    '', '#overview', '#trace-sources', '#trace-source-detail', '#trace-source-new',
    '#tasks', '#reports', '#task-new', '#task-new-health', '#task-new-custom', '#task-detail', '#task-edit', '#analysis-overview', '#analysis-compare', '#bad-cases',
    '#metrics', '#metric-detail', '#metric-new', '#metric-edit',
    '#datasets', '#dataset-detail', '#dataset-new', '#dataset-edit',
  ];
  const forbiddenRoutes = ['#report', '#templates', '#template-edit', '#connector-new', '#connector-edit', '#metric-governance', '#governance', '#quality-gates', '#quality-gate-detail', '#quality-gate-new', '#quality-gate-edit', '#quality-gate-blocked', '#override-request', '#approvals', '#tools', '#engine-config', '#automation-edit'];

  for (const hash of routes) {
    const html = await render(hash);
    if (html.includes('页面加载失败') || !html.includes('eval-page')) {
      throw new Error(`Route ${hash || '#overview'} did not render a normal page`);
    }
  }

  for (const hash of forbiddenRoutes) {
    await render(hash);
    need('评测概览', `Removed route ${hash} should fall back to the evaluation overview`);
    omit('质量门禁');
    omit('发布准入');
    omit('Override');
    omit('审批中心');
  }

  window.EvalState.selectedTaskIndex = -1;
  window.EvalState.selectedTaskId = null;
  window.EvalState.selectedRunId = null;
  await render('#task-detail');
  need('请先从任务列表选择一条评测任务。', 'Task detail must guide users back to the list when no task has been selected.');
  omit('页面加载失败', 'Direct task-detail navigation must not enter the runtime failure state.');

  await render('#overview');
  for (const text of ['评测数据集', '数据集', '评测报告']) need(text, 'Evaluation navigation must expose the dataset and report entries.');
  need('href="#reports"', 'The sidebar must expose the evaluation report list.');
  omit('href="#objects"', 'The sidebar must replace the top-level object entry with evaluation reports.');

  await render('#reports');
  for (const text of ['评测报告', '搜索关键词', '请输入运行 ID/所属任务/评测对象', '所属任务', '评测类型', '评测对象', '对象版本', '任务版本', '运行 ID', '综合得分', '完成时间']) need(text, 'Report list must expose completed run reports without a mandatory initial search.');
  context.window.searchReportObjects('智能客服 Agent');
  await render('#reports');
  need('智能客服 Agent', 'Report search must retain the matched evaluation object.');
  context.window.resetReportObjectSearch();
  await render('#reports');
  for (const text of ['报告 ID', 'RPT-', '<th>对象 ID</th>', '<th>对象类型</th>', '请先选择评测对象']) omit(text, 'Report list must not expose unrelated identifiers, constant types or a false empty state.');
  omit('评测对象管理', 'Report list must not present the removed object-management entry.');
  for (const route of ['#objects', '#object-detail', '#object-new', '#object-sync', '#object-version-new']) { await render(route); need('评测概览', `Removed object route ${route} must fall back to the evaluation overview.`); }
  await render('#dataset-trace-detail'); need('评测概览', 'Removed dataset trace route must fall back to the evaluation overview.');

  await render('#tasks');
  context.window.openTaskTypeModal();
  await context.window.EvalRuntime.render();
  for (const text of ['选择评测任务类型', 'Agent健康度评测', '自定义评测任务', '使用系统默认健康度指标，未获取到Trace数据时将执行Agent获取Trace。', '自定义评测样本与指标']) need(text, 'New evaluation task must ask for a task type in a modal before opening the wizard.');
  need('task-type-modal', 'Task type selection must use a modal dialog.');
  context.window.selectTaskType('custom');
  await context.window.EvalRuntime.render();
  need('自定义评测任务', 'Task type modal must support selecting the custom evaluation type.');
  context.window.confirmTaskTypeSelection();
  if (window.location.hash !== 'task-new-custom') throw new Error(`Custom task type must route to task-new-custom, got ${window.location.hash}`);
  await render('#task-new-custom');
  need('新建自定义评测任务', 'Custom evaluation tasks must use a dedicated route and title.');
  need('custom-task-page', 'Custom task wizard must use the centered two-step layout.');
  need('data-step="2"', 'Custom task wizard must merge sample and metric configuration into step two.');
  for (const text of ['选择 Agent', '评测样本与指标', '评测指标', '选择评测样本', '任务基础信息', '任务描述', '选择评测对象']) need(text, 'Task wizard must collect task basics and Agent selection after task type confirmation.');
  omit('评测任务类型', 'Task type must be selected before entering the wizard, not repeated in step one.');
  need('<textarea', 'Task description must use a multi-line text area');
  need('task-description-textarea', 'Task description must use the wider task-specific layout');
  omit('name="task-object-type"', 'Task wizard must not offer object types.');
  for (const text of ['评测配置摘要', 'agentloop-summary', '选择评估指标', '评估器']) omit(text, 'Task wizard must not retain the old summary or evaluator wording');

  need('health-object-picker', 'Custom task object selection must reuse the compact object picker.');
  need('所属项目', 'Custom task object picker must expose the project column.');

  context.window.changeTaskWizardStep(2);
  await context.window.EvalRuntime.render();
  for (const text of ['选择评测样本', 'Trace', '数据集', 'Agent Trace', '轨迹时间范围']) need(text, 'The second step must choose one of the two supported data sources');
  omit('可采样数量', 'Trace configuration must not expose a sample-count field.');
  omit('最大样本数', 'Trace configuration must not expose a max-sample field.');
  omit('评测路径', 'The task wizard must not expose a pseudo evaluation path.');
  omit('对象轨迹采样', 'Task sample acquisition must use Trace or dataset instead of legacy trajectory sampling');
  omit('Log', 'Task sample acquisition must not expose Log as a data source');
  omit('评测数据三选一', 'The redundant data-source notice must be removed');
  context.window.setTaskDataSource('数据集');
  await context.window.EvalRuntime.render();
  need('评测数据集', 'Dataset selection must update the sample configuration');
  need('搜索并选择评测数据集', 'Dataset selection must support searchable dropdown input.');
  context.window.openTaskDatasetDropdown();
  await context.window.EvalRuntime.render();
  need('task-dataset-dropdown', 'Dataset selection must render a same-width searchable dropdown.');
  omit('数据版本', 'Dataset data configuration must not require an additional version selection');

  context.window.changeTaskWizardStep(2);
  await context.window.EvalRuntime.render();
  for (const text of ['选择评测指标', '已选择的评测指标', '评测指标', '全部', '内置', '自定义', '请输入指标名称/指标说明', '指标来源', '状态', '工具调用准确性', '任务完成性', '信息完整性', '工具调用成功率', '内容合规性', '内容相关性', '输出格式合规性', '提示注入防护性', '退款说明完整性']) need(text, 'The combined sample and metric step must configure the management-list metric selector');
  need('task-metric-management-table', 'Metric selection must use the common management-list table.');
  omit('适用对象', 'Task metric management list must remove the applicable-object column.');
  omit('最近更新', 'Task metric management list must remove the last-updated column.');
  omit('<th>操作</th>', 'Task metric management list must remove the operation column.');
  need('task-metric-name-link', 'Metric names must open the detail drawer as links.');
  need('请输入指标名称/指标说明', 'Metric selection must expose a scoped search');
  need('校验工具选择、参数传递、调用顺序与返回结果是否准确匹配任务目标。', 'Metric rows must surface the metric description.');
  need('Agent', 'Metric management rows must identify the applicable object.');
  for (const text of ['风险防护性', 'Skill调用成功率', '异常恢复性', '内容清晰性', '+ 添加评测指标', '指标类型', '指标编码']) omit(text, 'Metric selection must only expose the nine metrics from the reference layout.');
  omit('选择要求', 'Metric selection must not expose template-specific selection requirements.');
  omit('<th>需要字段</th>', 'Metric selection must not expose metric input fields in the selection list.');
  omit('<th>版本</th>', 'Metric selection must not expose metric versions.');
  need('data-current-step="2"', 'Combined sample and metric step must remain on step two');
  context.window.setTaskMetricSelection({ checked: true, value: '退款说明完整性' });
  await context.window.EvalRuntime.render();
  need('退款说明完整性', 'The metric selector must add a selected evaluation metric');
  context.window.removeTaskMetric('退款说明完整性');
  await context.window.EvalRuntime.render();
  if (context.window.EvalState.taskSelectedMetrics.includes('退款说明完整性')) throw new Error('Selected evaluation metrics must support removal');

  context.window.openTaskTypeModal();
  context.window.selectTaskType('health');
  context.window.confirmTaskTypeSelection();
  if (window.location.hash !== 'task-new-health') throw new Error(`Health task type must route to task-new-health, got ${window.location.hash}`);
  await context.window.EvalRuntime.render();
  need('新建健康度评测任务', 'Health evaluation tasks must use a dedicated route and title.');
  for (const text of ['选择评测对象', '对象类型', 'health-object-picker', 'health-object-type', 'health-object-table', '当前版本', '所属项目', '营销助手 Agent', '请输入对象名称', '健康度评测指标', 'health-metric-browser', 'health-metric-list', '健康度评测指标', '共 3 项指标', '提交并执行']) need(text, 'Health evaluation must merge object selection and default metric browsing into one page.');
  omit('全部项目', 'Health object list must not expose a project selector.');
  need('已绑定健康度评测任务，不可选择', 'Agents already bound to a health evaluation task must be disabled.');
  omit('table-primary-link health-object-name', 'Health object names must not be links.');
  omit('health-object-help', 'Disabled health objects must not show a separate help icon.');
  need('title="已绑定健康度评测任务，不可选择"', 'Disabled health object rows must expose the reason on row hover.');
  omit('Agent Team', 'Health object type must no longer be represented as list tabs.');
  omit('请输入指标名称/指标说明', 'Fixed health metrics must not expose a selection search field.');
  omit('已核实', 'Health metrics must not introduce a verification concept.');
  omit('系统固定指标', 'Health metrics must not expose implementation-oriented helper copy.');
  omit('点击卡片查看详情', 'Health metrics must not expose redundant helper copy.');
  need('onclick="openHealthMetricDrawer(\'任务完成性\')"', 'Health metric cards must open a detail drawer.');
  omit('评测方法', 'Health metric drawer must not expose evaluation method.');
  omit('health-metric-drawer-tag', 'Health metric drawer must not expose internal category tags.');
  omit('结果质量', 'Health metric cards must not expose internal metric categories.');
  omit('执行轨迹', 'Health metric cards must not expose internal metric categories.');
  omit('<select class="form-control health-object-type"', 'Health object type must use radio controls instead of a select.');
  need('type="radio" name="health-object-type"', 'Health object type must render as a radio control.');
  omit('请选择一个 Agent 作为本次健康度评测对象', 'Health object selection must not show redundant helper copy.');
  omit('已选择对象', 'Health object selection must use the radio state without a redundant selected-object summary.');
  for (const text of ['选择 Agent', '下一步', '评测样本', '数据集配置', 'task-agent-select']) omit(text, 'Health evaluation must not keep the old two-step wizard or custom sample configuration.');
  context.window.EvalState.healthObjectKeyword = '不存在的 Agent';
  context.window.applyHealthObjectSearch();
  await context.window.EvalRuntime.render();
  need('未找到匹配的 Agent', 'Health object search must show an empty state for unmatched keywords.');
  context.window.resetHealthObjectSearch();
  await context.window.EvalRuntime.render();
  context.window.selectTaskType('custom');
  await context.window.EvalRuntime.render();

  await render('#trace-sources');
  for (const text of ['Trace执行轨迹', 'Trace ID', '<th>名称</th>', '关联对象', '轨迹数量', '计算状态', "onclick=\"openTraceSourceDetail('TRACE-001')\"", "onclick=\"openTraceSourceForm('TRACE-001')\""]) need(text, 'Trace execution list must retain the requested navigation title and Chinese table headers.');
  omit('<th>Trace Name</th>', 'Trace Name is a form and detail field, not a list table header.');
  for (const text of ['Trace 是运行观测数据', '<th>环境</th>', '采样环境', '>生产<', '>预发<', '>测试<']) omit(text, 'Trace execution management must not expose explanatory copy or environment concepts.');
  omit('查看详情', 'Trace names already link to details, so row actions must not repeat the detail entry.');
  context.window.openTraceSourceDetail('TRACE-001');
  await render('#trace-source-detail');
  for (const text of ['Trace执行轨迹', "onclick=\"setRoute('trace-sources')\"", 'Trace 详情', '基础信息', '轨迹记录', 'Trace Record ID', 'Input', 'Output', 'Context', 'TR-20260807-001', '查询订单 A20260807001 的退款进度']) need(text, 'Trace detail must return to its list and expose each trace record input, output and context.');
  omit('采样信息', 'Sampling information must be merged into the basic information tab.');
  context.window.switchTraceSourceDetailTab('basic');
  await render('#trace-source-detail');
  for (const text of ['轨迹时间范围', '最近计算', '2026-08-07 10:24:00']) need(text, 'Trace basic information must include the sampling range and latest calculation time.');
  context.window.openTraceSourceForm('TRACE-001');
  await render('#trace-source-new');
  for (const text of ['Trace执行轨迹', "onclick=\"setRoute('trace-sources')\"", '编辑 Trace', 'Trace Name', '智能客服会话轨迹']) need(text, 'An existing Trace must open in the editable form with a breadcrumb back to its list.');

  await render('#task-new-custom');
  context.window.selectTaskObjectType('Agent');
  context.window.setTaskDataSource('Trace');
  context.window.changeTaskWizardStep(2);
  await context.window.EvalRuntime.render();
  for (const text of ['Trace', '智能客服会话轨迹', 'Agent Trace', '轨迹时间范围']) need(text, 'Task trajectory sampling must only use calculated trajectories associated with the chosen object.');
  for (const text of ['生产', '预发', '测试']) omit(text, 'Task trajectory sampling must not expose environment concepts.');

  await render('#metrics');
  for (const text of ['搜索关键词', '请输入指标名称/指标说明', '指标名称', '指标说明', '指标来源', '内置', '自定义', '适用对象', '不维护版本记录', '删除', 'role="switch"', 'Agent', '任务完成性', '风险防护性', 'Skill调用成功率', '异常恢复性', '提示注入防护性']) need(text, 'Metric list must search by name/description, expose metric source and applicable objects, expose complete actions, and include the richer metric library.');
  omit('>查看</button>', 'Built-in metrics must keep the operation cell empty.');
  omit('<th>指标编码</th>', 'Metric list must not expose metric codes as a table column.');
  omit('<th>评测方法</th>', 'Metric list must not expose evaluation methods as a table column.');
  omit('评测方法', 'Metric filters must use applicable object instead of evaluation method.');
  omit('LLM', 'Metric list applicable-object filter must only expose Agent.');
  omit('引用数', 'Metric list must not expose the removed reference-count column.');
  need('table-fixed-action', 'Metric actions must remain fixed at the right edge when the table scrolls horizontally.');
  if (lastHtml.indexOf('退款说明完整性') > lastHtml.indexOf('任务完成性')) throw new Error('Custom metrics must appear before system preset metrics.');
  omit('系统预置</span>', 'System metrics must leave the action cell blank.');
  omit('<th>输入要求</th>', 'Metric list must keep input requirements on detail/configuration pages, not in the list.');
  omit('<th>输出 Schema</th>', 'Metric list must keep output schema on detail/configuration pages, not in the list.');
  omit('评分理由', 'Metric list must not show score reasons.');
  omit('归档', 'Metric list must not expose archive as a metric lifecycle action.');

  await render('#metric-new');
  for (const text of ['新建评测指标', '指标名称', '指标说明', '适用对象', '评测规则', '请输入指标名称，例如：内容完整性', '说明评测目标、适用场景和判定边界', '输入评测角色、判定标准、评分规则和输出 JSON 约束']) need(text, 'New metric form must expose the simplified required fields and placeholders.');
  need('<i>*</i>适用对象', 'New metric form must mark applicable object as required.');
  omit('请选择被评测的业务对象', 'New metric form must not show the redundant applicable-object helper text.');
  omit('指标编码', 'New metric form must hide generated metric codes.');
  omit('评测方法', 'New metric form must hide evaluation method configuration.');
  omit('输入要求', 'New metric form must hide input requirements configuration.');
  omit('输出 Schema', 'New metric form must hide output schema configuration.');
  omit('评测规则 / Judge Prompt', 'New metric form must use the simplified 评测规则 label.');

  await render('#metric-detail');
  for (const text of ['基本信息', '评测规则', '指标名称', '指标来源', '适用对象', '状态', '指标说明']) need(text, 'Metric detail must expose the simplified basic information and rule tabs.');
  if (!lastHtml.includes('>内置<') && !lastHtml.includes('>自定义<')) throw new Error('Metric detail must display a normalized metric source.');
  omit('指标编码', 'Metric detail basic information must not show metric codes.');
  omit('评测方法', 'Metric detail basic information must not show evaluation methods.');
  omit('输入要求', 'Metric detail basic information must not show input requirements.');
  omit('输出 Schema', 'Metric detail basic information must not show output schema.');
  need('metric-description-detail', 'Metric detail description must occupy a dedicated full-width row.');
  omit('当前有效规则', 'Metric detail must not expose the editable current-rule control bar.');
  omit('detail-control-bar', 'Metric detail must remain a read-only detail page without a control bar.');
  omit('评分理由', 'Metric detail must not show score reasons.');
  omit('版本记录', 'Metric detail must remove metric version history.');
  omit('引用与发布');
  omit('质量门禁');
  omit('Override');
  context.window.switchMetricDetailTab('rule');
  await context.window.EvalRuntime.render();
  for (const text of ['评测规则', '退款服务完整性裁判', '# 评分锚点', '本次运行的报告内容']) need(text, 'Metric detail must expose the saved evaluation rule and report-only score reason boundary.');

  await render('#metric-edit');
  need('评测规则', 'Metric configuration must retain the evaluation rule field.');
  for (const text of ['<label>输入要求</label>', '<label>输出 Schema</label>', 'Prompt 评测规则', '评测规则 / Judge Prompt', '评审 Prompt']) omit(text, 'Metric configuration must use the simplified evaluation rule label.');
  omit('规则校验脚本', 'Metric configuration must not expose a secondary script-based rule.');
  omit('评分理由', 'Metric configuration must not collect score reasons.');

  await render('#datasets');
  for (const text of ['数据集名称', '数据集描述', '条数', '更新时间', '金融客服黄金测试集_v1', '操作', '删除']) need(text, 'Dataset list must expose name, description, count, and edit/delete actions');
  need('请输入数据集名称/数据集描述', 'Dataset list search must support dataset name and description.');
  omit('数据集 ID', 'Dataset list must not expose dataset IDs.');
  omit('<th>版本</th>', 'Dataset list must not expose dataset versions as a list column.');
  omit('<th>字段</th>', 'Dataset list must not expose dataset fields as a list column.');
  omit('高级搜索', 'Dataset list must not expose advanced search.');
  omit('来源', 'Dataset list must not expose the removed source column.');
  omit('数据集是版本化、可复用的评测样本资产', 'Dataset lists must start directly with the table after filters.');
  await render('#dataset-new');
  for (const text of ['新建数据集', '基础信息', '上传数据文件', '选择文件', '上传文件', '拖拽到此区域', '模板下载', 'Excel', 'CSV', '数据预览', '前 10 条样例数据', '创建数据集']) need(text, 'New dataset must use a single-page local file upload and preview flow.');
  need('<textarea', 'Dataset description must use a multiline textarea.');
  omit('<small>上传后展示前 10 条样例数据</small>', 'Dataset preview heading must not show the redundant top-right helper text.');
  omit('请按模板填写后上传', 'Dataset upload must not retain the outer pale upload panel copy.');
  omit('dataset-new-upload-panel', 'Dataset upload must not render the removed outer upload panel.');
  for (const text of ['Trace 数据', '可视化创建', 'JSONL', '下一步', '上一步', '字段名称', '新增字段']) omit(text, 'New dataset must remove legacy source choices and step-based field configuration.');
  need('onclick="saveNewDataset()" disabled', 'New dataset creation must remain disabled until a file is selected.');
  context.window.updateDatasetDraft('name', 'CSV预览测试集');
  context.window.selectDatasetNewFile({ files: [{ name: 'preview.csv', size: 128 }], value: '' });
  await render('#dataset-new');
  for (const text of ['preview.csv', 'input', 'expected_output', 'tag']) need(text, 'New dataset must show the uploaded file and parsed preview.');
  for (const text of ['文件：', '预览 2 条', '识别字段 3 个', '每页']) omit(text, 'New dataset preview must not show metadata or pagination above/below the table.');
  need('data-no-pagination="true"', 'New dataset preview must render without pagination.');
  omit('onclick="saveNewDataset()" disabled', 'New dataset creation must enable after a valid file is selected.');
  await render('#dataset-detail');
  for (const text of ['数据集名称', '数据集描述', '数据预览', '金融客服黄金测试集_v1']) need(text, 'Dataset detail must merge the dataset summary and preview.');
  omit('dataset-detail-tabs', 'Dataset detail must not render separate tabs.');
  omit('基础信息', 'Dataset detail must not render a separate basic-information tab.');
  omit('版本记录', 'Dataset detail must remove the version-history tab.');
  omit('>数量<', 'Dataset detail must not show the dataset count summary.');
  omit('>字段<', 'Dataset detail must not show a separate field summary.');
  need('data-total="1320"', 'Dataset detail preview must retain the standard pagination data contract.');
  need('data-total="1320"', 'Dataset detail preview must retain the total data count for pagination.');
  omit('data-preview-only="true"', 'Dataset detail preview must use the normal editable page-size pagination.');
  omit('data-fixed-page-size="10"', 'Dataset detail preview must allow changing page size.');
  need('dataset-preview-table', 'Dataset detail preview must use the shared paginated table component.');
  omit('\u6570\u636e\u6765\u6e90', 'Dataset detail must not expose the removed source field.');
  omit('\u6570\u636e\8840\u7f18\u4e0e\u5feb\u7167', 'Dataset detail must not expose the removed lineage section.');
  omit('\u65b0\u589e\u8bb0\u5f55', 'Dataset detail must not expose record creation controls.');
  omit('\u6279\u91cf\u4e0a\u4f20', 'Dataset detail must not expose batch upload controls.');
  omit('dataset-detail-modal', 'Dataset detail must not render an editing modal.');
  context.window.editDataset(0);
  await render('#dataset-edit');
  omit('name="dataset-source"', 'Dataset editing must not expose source radio controls.');
  omit('\u6570\u636e\u96c6\u5c5e\u6027', 'Dataset editing must not render the old readonly attributes section.');
  omit('\u6570\u636e\u6765\u6e90', 'Dataset editing must move data import into the second step.');
  need('\u57fa\u7840\u4fe1\u606f', 'Dataset editing must retain basic information fields.');
  need('<textarea', 'Dataset editing description must use a multiline textarea.');
  need('\u7f16\u8f91\u6570\u636e', 'Dataset editing must expose editable data on the same page.');
  need('\u4fdd\u5b58', 'Dataset editing must expose a direct save action.');
  omit('\u4e0b\u4e00\u6b65', 'Dataset editing must not use a two-step flow.');
  context.window.updateDatasetDraft('description', '\u7248\u672c\u9012\u589e\u56de\u5f52\u6821\u9a8c');
  need('添加数据', 'Dataset editing must expose the add-data drawer action.');
  need('删除', 'Dataset editing must retain row deletion actions.');
  context.window.openDatasetAppendDrawer();
  await render('#dataset-edit');
  for (const text of ['添加数据', '选择文件', '上传文件', '拖拽到此区域', '添加方式', '追加', '覆盖', '确认添加']) need(text, 'Add-data drawer must expose the shared upload component and add mode choices.');
  need('dataset-append-drawer-layer', 'Add-data drawer must render its own overlay layer.');
  context.window.selectDatasetAppendFile({ files: [{ name: 'batch.csv', size: 128 }], value: '' });
  await render('#dataset-edit');
  need('文件已选择', 'Add-data drawer must show the selected file.');
  context.window.selectDatasetAppendMode('overwrite');
  context.window.confirmDatasetAppend();
  await render('#dataset-edit');
  need('待保存文件', 'Dataset editing must retain the pending import after closing the drawer.');
  need('覆盖', 'Dataset editing must retain the selected import mode.');
  context.window.updateDatasetEditRow(0, 'input', '\u7f16\u8f91\u6570\u636e\u7248\u672c\u6821\u9a8c');
  context.window.saveDatasetForm('edit');
  await render('#datasets');
  if (context.window.__evaluationDatasets?.[0]?.version !== 'v1.1') throw new Error('Editing a dataset must preserve its ID and increment its internal version.');
  context.window.editDataset(0);
  context.window.EvalState.datasetDraft.editFiles = [{ name: 'batch.csv', schemaText: 'input / expected_output / tag' }];
  context.window.saveDatasetForm('edit');
  await render('#datasets');
  need('v1.2', 'Editing dataset data or importing a file must create a new snapshot version');
  omit('\u8d28\u91cf\u95e8\u7981');

  await render('#overview');
  for (const text of ['统计时间', '评测类型', '发起运行', '已完成', '已失败', '执行成功率', '运行趋势', '失败运行分布', '运行记录', '运行 ID', '所属任务', '运行状态']) need(text, 'Overview must focus on time-scoped evaluation execution and run findings.');
  for (const text of ['样本通过率', '执行完成率', '评测指标覆盖率', '待处理运行', '待处理问题', '当前待处理任务', '新建评测任务', '刷新']) omit(text, 'Overview must not aggregate unrelated indicators or expose redundant actions.');
  for (const text of ['质量门禁', '发布成功率', '待发布对象', '审批']) omit(text, 'Overview must not include quality-admission concepts');
  omit('结果已生成', 'Recent evaluation tasks must not use a generic result-generated status.');

  await render('#datasets');
  need('评测数据集', 'Dataset navigation must be a first-level entry.');
  omit('>评测数据<', 'Dataset navigation must not retain the previous grouped label.');
  omit('当前位置：', 'Top-level dataset list should not repeat the navigation label in a breadcrumb.');

  await render('#tasks');
  for (const text of ['评测对象', '对象类型', '评测类型', '任务状态', '评测指标数', '任务版本', '更新时间', '编辑', '删除', 'table-primary-link', '请输入任务名称/评测对象', 'task-filter-trigger', 'task-filter-options', 'task-filter-actions', '筛选', '重置']) need(text, 'Task list must expose the revised search, custom header filters, task status and detail entry.');
  omit('<select aria-label="评测类型筛选"', 'Task type filtering must use the custom header popover instead of a native select.');
  omit('任务 ID', 'Task list must remove task IDs from the table.');
  omit('评测对象版本', 'Task list must remove object versions from the table.');
  omit('高级搜索', 'Task list must not expose advanced search.');
  omit('已取消', 'Task status model must not expose the removed cancelled state.');
  omit('当前位置：', 'Top-level evaluation-object list should not repeat the navigation label in a breadcrumb.');
  need("onclick=\"openTaskEdit('RUN-HISTORY-019')\"", 'Pending tasks must expose an editable task action.');
  need("onclick=\"openTaskEdit('RUN-HISTORY-018')\"", 'Running tasks must expose the same edit action as every other task.');
  need("onclick=\"startTask('RUN-HISTORY-019')\"", 'Pending tasks must expose a start action.');
  need('售后工单', 'Task list must include an additional failed custom-task sample.');
  need("onclick=\"startTask('RUN-HISTORY-024')\"", 'Failed tasks must expose a start action.');
  need("onclick=\"stopTask('RUN-HISTORY-018')\"", 'Running tasks must expose a stop action.');
  need('onclick="openTask(\'RUN-HISTORY-018\')"', 'Task names must open task detail directly.');
  context.window.setTaskListFilter('taskListStatus', '运行中');
  await render('#tasks');
  need('智能客服 Trace 评测', 'Task status filter must retain the matching running task.');
  omit('智能客服 发布前回归评测', 'Task status filter must remove non-matching tasks.');
  context.window.resetTaskListQuery();
  await render('#tasks');
  omit("<button class=\"link\" onclick=\"openTask('RUN-HISTORY-018')\">查看运行</button>", 'The action cell must not repeat the task-detail entry.');
  omit("<button class=\"link\" onclick=\"openTaskReport('RUN-HISTORY-017')\">查看报告</button>", 'The action cell must not contain a separate report entry.');
  omit('关联质量门禁');
  context.window.openTaskEdit('RUN-HISTORY-019');
  await render('#task-edit');
  for (const text of ['编辑评测任务', '智能客服 Agent 发布前回归评测', '保存']) need(text, 'Pending tasks must open an editable task configuration page.');
  context.window.openTaskEdit('RUN-HISTORY-018');
  await render('#task-edit');
  for (const text of ['编辑评测任务', '智能客服 Agent Trace 评测', '保存']) need(text, 'The edit action must open a task form for a running task as well.');

  context.window.openTask('RUN-HISTORY-018');
  await render('#task-detail');
  for (const text of ['基本信息', '任务名称', '任务描述', '评测类型', '任务状态', '任务版本', '评测对象', '样本来源', '轨迹时间范围', '评测指标', '创建时间', '更新时间']) need(text, 'Task basic information must expose object-version, data-snapshot and metric-rule configuration.');
  omit('detail-control-bar', 'Task detail must remain a read-only detail page without a control bar.');
  omit('基于原快照重试', 'Task detail must not expose retry controls.');
  omit('取消运行', 'Task detail must not expose cancel controls.');
  omit('评测模板', 'Task basic information must not retain evaluation-template configuration.');
  omit('评测配置方式', 'Task information must not retain redundant configuration summaries.');
  omit('当前配置快照', 'Task information must not retain duplicate snapshot summaries.');
  omit('<th>运行 ID</th>', 'Task basic information table must not include the run identifier.');
  omit('>运行概况<', 'Task detail must not retain a separate run-overview tab.');
  omit('>运行快照<', 'Task detail must not retain a separate run-snapshot tab.');
  context.window.switchTaskDetailTab('runs');
  await render('#task-detail');
  for (const text of ['运行记录', '运行状态', '样本数', '执行进度', '36%', '已处理 108 / 300 条', '开始时间', '结束时间', '耗时', 'RUN-HISTORY-018']) need(text, "Run records must show each run's own execution metrics.");
  for (const text of ['<th>成功数</th>', '<th>失败数</th>', '<th>完成率</th>']) omit(text, 'Run records must omit redundant execution counters.');
  omit('run-ledger-summary', 'Run records must not render a task-level global summary block.');
  omit('指标得分分析', 'Task details must not embed a completed evaluation report.');
  context.window.failTask('RUN-HISTORY-018');
  await render('#task-detail');
  need('已失败', 'A failed run must update the task status.');
  omit('decision-notice danger', 'Task detail must not show a large failure notice.');
  context.window.startTask('RUN-HISTORY-018');
  await render('#task-detail');
  context.window.switchTaskDetailTab('runs');
  await render('#task-detail');
  for (const text of ['运行记录', 'RUN-HISTORY-018', 'RUN-HISTORY-018-R07', '对象版本', '执行进度', '结束时间', '耗时', '执行中']) need(text, "Run records must retain every run and its own execution metrics.");
  omit('>来源运行<', 'Run records must not expose a source-run column.');
  omit('>运行快照<', 'Run records must not expose the removed run-snapshot tab.');
  omit('运行快照与历史', 'Run records must not expose the removed run-snapshot panel.');

  await render('#bad-cases');
  need('评测概览', 'Removed bad-case route must fall back to the evaluation overview.');
  omit('异常分析', 'Removed bad-case route must not expose the retired analysis workspace.');

  await render('#analysis-overview');
  need('评测概览', 'The legacy analysis overview route must converge to the single evaluation overview.');
  omit('高风险对象 Top N', 'The legacy analysis overview must not keep a second global dashboard.');

  context.window.openTaskReport('RUN-HISTORY-017');
  await render('#report-detail');
  for (const text of ['数据集回归评测', 'RUN-HISTORY-017', '评测报告详情', '基本信息', '评测得分', '评分明细', '综合得分', '评分理由', '优化建议']) need(text, 'Completed runs must show their saved report and consistent metric scores.');
  for (const text of ['指标编码', '通过率', '风险等级', '已归档 24 条异常样本', '需关注问题与优化建议']) omit(text, 'Reports must omit undefined fields and duplicate suggestions.');
  need('report-score-orbit', 'Report summary must display the saved score.');

  await render('#tasks');
  context.window.deleteTask('RUN-HISTORY-011');
  await render('#tasks');
  omit('EV-20260720-011', 'Deleting a task must remove it from the task list.');

  window.EvalState.selectedRunId = 'RUN-UNKNOWN';
  window.EvalState.selectedTaskId = null;
  await render('#report');
  need('评测概览', 'The removed report route must fall back to the evaluation overview.');

  console.log(`Evaluation-center smoke test passed for ${routes.length} routes; removed ${forbiddenRoutes.length} legacy routes.`);
})().catch((error) => {
  console.error(error.stack || error);
  process.exit(1);
});



