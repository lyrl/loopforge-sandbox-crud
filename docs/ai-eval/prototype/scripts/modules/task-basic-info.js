// Task-level configuration only; run snapshots remain in run records and reports.
function taskBasicInfo(selectedTask) {
  const task = taskRecords.find((item) => item.id === selectedTask.id) || selectedTask;
  const config = task.currentConfig || taskConfigSnapshot(task);
  const data = config.data || {};
  const object = config.object || {};
  const health = config.taskType === 'health';
  const state = taskListStatus(task);
  const escape = (value) => String(value == null || value === '' ? '—' : value)
    .replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const time = (value) => escape(value && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value) ? `${value}:00` : value);
  const pair = (leftLabel, leftValue, rightLabel, rightValue) =>
    `<tr><th>${leftLabel}</th><td>${leftValue}</td><th>${rightLabel}</th><td>${rightValue}</td></tr>`;
  /* 单字段行（任务描述 / 评测对象 / 评测指标）**跨整行**，不补空格。
     2026-11-04 用户裁决：「有些空的呢？你给补上呀！只有出现了最后是奇数的啥时候才会空呀？」
       · 字段成对时（任务名称/任务版本、评测类型/任务状态、创建时间/更新时间）走 pair() 两列；
       · 字段本身只有一对时，值直接占满整行（colspan=3），该行不出现空灰块；
       · 只有当「配对后剩余字段数为奇数」时，末尾才补一个空单元格
         （contracts/detail-page.json:132「empty slots filled with empty cells」的本意）。
     此前把单字段行拆成「值 + 2 个空单元格」是误读：那会让表格中间出现 3 处成片的空灰块，
     看起来像数据缺失；用户明确要求填满。 */
  const wide = (label, value) => `<tr><th>${label}</th><td colspan="3" class="task-info-long-value">${value}</td></tr>`;
  /* 末尾奇数额外补格：当前字段清单为偶数（见下方 rows），此函数留作奇数场景使用，
     保证「只有最后是奇数时才出现空格」这条规则有唯一实现点。 */
  const padOdd = (cells) => (cells.length % 4 === 2
    ? `${cells.join('')}<th class="task-info-empty-cell"></th><td class="task-info-empty-cell"></td>`
    : cells.join(''));
  /* 2026-11-04 用户要求：「把任务描述放在最后一栏」，并指出
     「上面空了两行」——我把评测对象、评测指标各拆成跨整行，导致右侧两处大片空白。
     正确做法：**能配对的字段一律配对填满右半栏**，只有任务描述（长文本）单独占最后一栏。
       名称/版本 → 类型/状态 → 对象/指标 → [样本来源/数据集] → 创建/更新 → **任务描述（末栏）**
     这样上方每行都是左右两对，右侧不再出现空档；只有最后一行是单字段，
     且它是长文本、本来就该独占整行。 */
  const metrics = (config.metrics || []).map((metric) => typeof metric === 'string' ? metric : metric.name).filter(Boolean);
  const metricsHtml = metrics.length
    ? `<div class="task-info-metrics">${metrics.map((name) => `<span>${escape(name)}</span>`).join('')}</div>`
    : '—';
  const rows = [
    pair('任务名称', escape(task.name), '任务版本', escape(task.version)),
    pair('评测类型', health ? '健康度评测' : '自定义评测', '任务状态', status(escape(state.label), state.type)),
    /* 评测对象与评测指标配成一行：两者都是短值，右半栏放得下，避免各占一行留空 */
    pair('评测对象', escape(object.name || task.object), '评测指标', metricsHtml)
  ];
  if (!health) {
    if (data.source === '数据集') {
      const dataset = (window.EvalAssets?.datasets || []).find((item) => item.id === data.datasetId);
      rows.push(pair('样本来源', '数据集', '评测数据集', escape(dataset?.name || data.datasetName)));
    } else {
      const range = data.traceStart && data.traceEnd ? escape(`${data.traceStart} 至 ${data.traceEnd}`) : '—';
      rows.push(pair('样本来源', 'Trace', '轨迹时间范围', range));
    }
  }
  rows.push(pair('创建时间', time(task.createdAt), '更新时间', time(task.updatedAt || task.createdAt)));
  rows.push(wide('任务描述', escape(task.description)));
  return `<section class="eval-section task-basic-info-section"><div class="section-head"><span>基本信息</span></div><div class="table-scroll"><table class="table compact-table task-basic-info-table" data-no-pagination="true"><colgroup><col class="task-info-label-col" /><col /><col class="task-info-label-col" /><col /></colgroup><tbody>${rows.join('')}</tbody></table></div></section>`;
}
