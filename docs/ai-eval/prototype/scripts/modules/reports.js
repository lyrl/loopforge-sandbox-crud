(function () {
  if (window.EvalReports) return;
  const escape = (value) => String(value == null || value === '' ? '—' : value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const format = (value) => typeof value === 'number' && Number.isFinite(value) ? value.toFixed(1) : '—';
  const typeName = (run) => run.taskType === 'health' ? '健康度评测' : '自定义评测';
  const score = (run) => window.EvalReportData.result(run)?.overallScore;
  const selected = () => {
    const values = [...new Set(window.EvalState.selectedReportCompareIds || [])].filter((id) => window.EvalReportData.result(window.EvalReportData.reference(id)?.manifest));
    window.EvalState.selectedReportCompareIds = values;
    return values;
  };

  function query(keyword) {
    if (keyword !== undefined) window.EvalState.reportDraftKeyword = String(keyword);
    window.EvalState.reportKeyword = String(window.EvalState.reportDraftKeyword ?? '').trim();
    window.EvalState.reportType = window.EvalState.reportDraftType || window.EvalState.reportType || 'all';
    window.EvalState.reportListPosition = null;
    window.EvalRuntime.render();
  }

  function reset() {
    Object.assign(window.EvalState, { reportKeyword: '', reportDraftKeyword: '', reportType: 'all', reportDraftType: 'all', reportListPosition: null });
    window.EvalRuntime.render();
  }

  function list() {
    const keyword = window.EvalState.reportKeyword || '';
    const queryText = keyword.toLowerCase();
    const type = window.EvalState.reportType || 'all';
    const records = reportRecords().filter(({ task, manifest: run }) => (type === 'all' || run.taskType === type) && [task.name, run.taskName, run.object?.name, run.runId].some((value) => String(value || '').toLowerCase().includes(queryText)));
    const checked = selected();
    const rows = records.map(({ task, manifest: run }) => {
      const available = Boolean(window.EvalReportData.result(run));
      return `<tr><td><input type="checkbox" data-report-run-id="${escape(run.runId)}" aria-label="选择 ${escape(run.taskName)} ${escape(run.runId)} 用于对比" ${checked.includes(run.runId) ? 'checked' : ''} ${available ? '' : 'disabled title="本次运行未保存评测结果"'} onchange="toggleReportCompareSelection('${escape(run.runId)}', this.checked, this)"></td><td><button type="button" class="link table-primary-link" title="${escape(run.runId)}" onclick="openEvaluationReportDetail('${escape(run.runId)}')">${escape(run.runId)}</button></td><td><button type="button" class="link table-primary-link" title="${escape(task.name)}" onclick="openTask('${escape(task.id)}')">${escape(task.name)}</button></td><td>${escape(run.taskVersion)}</td><td>${typeName(run)}</td><td title="${escape(run.object?.name)}">${escape(run.object?.name)}</td><td>${escape(run.object?.version)}</td><td>${format(score(run))}</td><td>${escape(run.executor?.completedAt)}</td></tr>`;
    }).join('');
    const compareTools = `<div class="report-list-tools"><span data-report-selected-count>已选 ${checked.length} / 2 份报告</span><button class="btn primary" data-report-compare onclick="compareSelectedReports()" ${checked.length === 2 ? '' : 'disabled'}>对比分析</button></div>`;
    const search = `<div class="query-search-box report-query-box"><div class="query-filter query-primary"><div class="query-fields"><label class="query-field"><span>搜索关键词</span><input class="form-control" value="${window.EvalReportData.escape(window.EvalState.reportDraftKeyword ?? keyword)}" placeholder="请输入运行 ID/所属任务/评测对象" oninput="window.EvalState.reportDraftKeyword = this.value" onkeydown="if(event.key === 'Enter') window.EvalReports.query()"></label><label class="query-field"><span>评测类型</span><select class="form-control" onchange="window.EvalState.reportDraftType = this.value">${[['all', '全部'], ['health', '健康度评测'], ['custom', '自定义评测']].map(([value, label]) => `<option value="${value}" ${(window.EvalState.reportDraftType || type) === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label></div><div class="query-search-actions"><button class="btn primary" onclick="window.EvalReports.query()">查询</button><button class="btn" onclick="resetReportObjectSearch()">重置</button></div>${compareTools}</div></div>`;
    return `<div class="content-narrow eval-page report-list-page">${pageHead('评测报告')}${search}<div class="table-scroll"><table class="table eval-table report-table" ${records.length ? '' : 'data-no-pagination="true"'}><colgroup>${[52, 200, 240, 85, 110, 150, 105, 100, 174].map((width) => `<col style="width:${width}px">`).join('')}</colgroup><thead><tr><th>选择</th><th>运行 ID</th><th>所属任务</th><th>任务版本</th><th>评测类型</th><th>评测对象</th><th>对象版本</th><th>综合得分</th><th>完成时间</th></tr></thead><tbody>${rows || '<tr><td colspan="9" class="empty-cell">暂无符合条件的评测报告</td></tr>'}</tbody></table></div></div>`;
  }

  function toggle(runId, checked, checkbox) {
    if (!window.EvalReportData.result(window.EvalReportData.reference(runId)?.manifest)) { if (checkbox) checkbox.checked = false; return; }
    const values = selected().filter((id) => id !== runId);
    if (checked && values.length === 2) { if (checkbox) checkbox.checked = false; showToast('最多选择两份报告进行对比'); return; }
    if (checked) values.push(runId);
    window.EvalState.selectedReportCompareIds = values;
    const count = document.querySelector('[data-report-selected-count]');
    const button = document.querySelector('[data-report-compare]');
    if (count) count.textContent = `已选 ${values.length} / 2 份报告`;
    if (button) button.disabled = values.length !== 2;
    document.querySelectorAll('[data-report-run-id]').forEach((box) => { box.checked = values.includes(box.dataset.reportRunId); });
  }

  function compare() {
    const values = selected();
    if (values.length !== 2) { showToast('请选择两份已完成的评测报告'); return; }
    window.EvalReportComparison.open(values[0], values[1]);
  }

  function openRun(runId = window.EvalState.selectedReportRunId) {
    const reference = taskRunReference(runId);
    if (!reference) { setRoute('reports'); return; }
    window.EvalState.selectedTaskId = reference.task.id;
    window.EvalState.selectedRunId = reference.manifest.runId;
    window.EvalState.taskDetailTab = 'runs';
    setRoute('task-detail');
  }

  function back() {
    const origin = window.EvalState.reportReturn;
    if (origin?.route === 'task-detail') { openRun(origin.runId); return; }
    if (origin?.route === 'overview') { setRoute('overview'); return; }
    if (origin?.route === 'report-compare') { setRoute('report-compare'); return; }
    window.EvalState.restoreReportListPosition = Boolean(window.EvalState.reportListPosition);
    setRoute('reports');
  }

  function restoreListPosition() {
    if (!window.EvalState.restoreReportListPosition) return;
    const position = window.EvalState.reportListPosition;
    const table = document.querySelector('.report-table');
    window.EvalState.restoreReportListPosition = false;
    if (!position || !table?.dataset.tableId) return;
    changeTablePageSize(table.dataset.tableId, position.size);
    changeTablePage(table.dataset.tableId, position.page);
  }

  function basicRows(run) {
    /* 2026-11-04 用户要求（与任务详情页同一规则）：
       · 能配对的字段一律成对，右半栏不留空；
       · 单字段行跨整行，不补空单元格；
       · 「任务描述」是长文本、本就独占一行 → 固定放**最后一栏**。
       顺序：名称/类型 → 对象/对象版本 → 任务版本/运行ID → 样本/完成时间
             → [样本来源/评测数据集] → **任务描述（末栏，跨整行）** */
    const rows = [
      [['任务名称', run.taskName], ['评测类型', typeName(run)]],
      [['评测对象', run.object?.name], ['对象版本', run.object?.version]],
      [['任务版本', run.taskVersion], ['运行 ID', run.runId]],
      [['评测样本', run.data?.sampleCount != null ? `${run.data.sampleCount} 条` : null], ['完成时间', run.executor?.completedAt]]
    ];
    if (run.taskType !== 'health' && ['Trace', '数据集'].includes(run.data?.source)) {
      rows.push(run.data.source === '数据集'
        ? [['样本来源', '数据集'], ['评测数据集', run.data.datasetName]]
        : [['样本来源', 'Trace'], ['轨迹时间范围', run.data.traceStart && run.data.traceEnd ? `${run.data.traceStart} 至 ${run.data.traceEnd}` : null]]);
    }
    rows.push([['任务描述', run.taskDescription]]);
    return rows;
  }

  function exportData(runId) {
    const run = window.EvalReportData.reference(runId)?.manifest;
    const result = window.EvalReportData.result(run);
    if (!run || !result) return null;
    return JSON.parse(JSON.stringify({ title: `${run.taskName || '评测报告'} · 评测报告`, runId: run.runId,
      basic: basicRows(run), overallScore: result.overallScore, metrics: result.metrics }));
  }

  function basicInfo(run) {
    /* 2026-11-04 用户裁决：单字段行（任务描述）**跨整行**，不补空单元格。
       此前按 contracts:132「empty slots filled with empty cells」补了空格，
       导致右侧出现大片空档（用户截图指出「这个能不能改啊？说多少次呀？」）。
       正确理解：该条只用于「配对后末尾剩奇数额」补最后一格，不是给单字段行填空格。
       值列 colspan=3，与任务详情页 task-basic-info.js 的 wide() 同一写法。 */
    const rows = basicRows(run).map((row) => {
      if (row.length === 1) {
        const [label, value] = row[0];
        return `<tr><th>${label}</th><td colspan="3">${escape(value)}</td></tr>`;
      }
      return `<tr>${row.map(([label, value]) => `<th>${label}</th><td>${escape(value)}</td>`).join('')}</tr>`;
    });
    return `<section class="eval-section report-basic-section"><div class="section-head"><span>基本信息</span></div><div class="table-scroll"><table class="table compact-table report-basic-table" data-no-pagination="true"><colgroup><col style="width:110px"><col><col style="width:110px"><col></colgroup><tbody>${rows.join('')}</tbody></table></div></section>`;
  }

  function overview(result, run) {
    const circumference = 301.59;
    const overall = Math.max(0, Math.min(100, result.overallScore));
    /* 2026-11-04 用户要求：面板整体高度 200px、圆环缩小、环下补一行说明小字。
       说明文字只拼真实字段（指标项数 / 样本数），缺样本数时只显示项数，不编造。
       ⚠ 必须用 <p> 而非 <div>：原型 styles.css:7393
         `.report-score-orbit > div { position:absolute }` 会把所有直接 div 子元素
         绝对定位到环心，说明文字会与「综合得分 / 82.7」叠在一起。 */
    // 样本数不在 result（= run.report）里，要从 run.data.sampleCount 取
    const sampleCount = Number(run?.data?.sampleCount);
    const summaryParts = [`${result.metrics.length} 项指标`];
    if (Number.isFinite(sampleCount) && sampleCount > 0) summaryParts.push(`${sampleCount} 条样本`);
    /* 结构说明：圆环与环内文字必须同属一个定位容器。
       原型 styles.css:7393 的 `.report-score-orbit > div { position:absolute }` 让文字块
       以**整个 orbit**（含下方说明行）为锚 → 与圆环中心错开。
       这里给圆环套一层 <span class="report-score-ring"> 作为独立锚点，
       文字块改为相对该 span 定位，说明文字则作为独立一行排在下面。
       ⚠ 锚点必须用 <span> 而非 <div>：否则会被原型那条 `> div` 选择器误命中而绝对定位。 */
    const ring = `<div class="report-score-orbit" aria-label="综合得分 ${format(overall)} 分"><span class="report-score-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle class="report-score-track" cx="60" cy="60" r="48"></circle><circle class="report-score-value" cx="60" cy="60" r="48" stroke-dasharray="${circumference * overall / 100} ${circumference}" transform="rotate(-90 60 60)"></circle></svg><div><span>综合得分</span><strong>${format(overall)}</strong><small>/ 100</small></div></span><p class="report-score-orbit-note">${summaryParts.join(' · ')}</p></div>`;
    const bars = result.metrics.map((metric) => `<div><span title="${escape(metric.name)}">${escape(metric.name)}</span><i><em style="width:${Math.max(0, Math.min(100, metric.score))}%"></em></i><b>${format(metric.score)}</b></div>`).join('');
    return `<section class="eval-section report-score-overview"><div class="section-head"><span>评测得分</span></div><div class="report-score-layout">${ring}<div class="report-score-evidence"><div class="report-score-evidence-head"><b>指标得分</b></div><div class="report-bar-chart">${bars}</div></div></div></section>`;
  }

  function scoringDetails(run, result, offline = false) {
    const samplesColumn = offline ? '' : '<col style="width:100px">';
    const samplesHeader = offline ? '' : '<th>问题样本</th>';
    const rows = result.metrics.map((metric, index) => {
      const examples = Array.isArray(metric.examples) && metric.examples.length;
      const action = offline ? '' : `<td>${examples ? `<button class="link" onclick="window.EvalReportEvidence.open('${escape(run.runId)}', ${index})">查看样本</button>` : '<span title="本次运行未保存问题样本">—</span>'}</td>`;
      return `<tr><td>${escape(metric.name)}</td><td>${format(metric.score)}</td><td>${escape(metric.reason)}</td><td>${escape(metric.suggestion)}</td>${action}</tr>`;
    }).join('');
    return `<section class="eval-section report-metrics-section"><div class="section-head"><span>评分明细</span></div><div class="table-scroll"><table class="table compact-table report-metrics-table" ${offline ? 'data-no-pagination="true"' : ''}><colgroup><col style="width:170px"><col style="width:90px"><col><col>${samplesColumn}</colgroup><thead><tr><th>评测指标</th><th>得分</th><th>评分理由</th><th>优化建议</th>${samplesHeader}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }

  function exportContent(runId) {
    const run = window.EvalReportData.reference(runId)?.manifest;
    const result = window.EvalReportData.result(run);
    if (!run || !result) return null;
    const evidence = result.metrics.map((metric) => {
      const examples = Array.isArray(metric.examples) ? metric.examples.filter((item) => item && typeof item.input === 'string' && typeof item.output === 'string' && typeof item.reason === 'string') : [];
      if (!examples.length) return '';
      return `<section class="report-export-evidence"><h3>${escape(metric.name)}</h3>${examples.map((item, index) => {
        const fields = [['样本输入', item.input], ['实际输出', item.output]];
        if (item.expectedOutput != null && item.expectedOutput !== '') fields.push(['参考输出', item.expectedOutput]);
        fields.push(['扣分原因', item.reason]);
        return `<article class="report-export-sample"><h4>样本 ${index + 1}</h4><dl>${fields.map(([key, value]) => `<div><dt>${key}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl></article>`;
      }).join('')}</section>`;
    }).join('');
    return basicInfo(run) + overview(result, run) + scoringDetails(run, result, true) + (evidence ? `<section class="eval-section"><div class="section-head"><span>问题样本</span></div>${evidence}</section>` : '');
  }

  function detail() {
    const runId = window.EvalState.selectedReportRunId;
    const reference = window.EvalReportData.reference(runId);
    if (!reference) {
      const pending = taskRunReference(runId);
      const message = pending ? (pending.manifest.status === '运行中' ? '本次运行尚未完成，暂无评测报告' : '本次运行未生成评测报告') : '报告不存在或已不可用';
      return `<div class="content-narrow eval-page report-detail-page">${pageHead('评测报告详情', '', '评测报告')}<div class="empty-state"><b>${message}</b><button class="btn" onclick="${pending ? 'window.EvalReports.openRun()' : "setRoute('reports')"}">${pending ? '返回运行记录' : '返回评测报告'}</button></div></div>`;
    }
    const run = reference.manifest;
    const result = window.EvalReportData.result(run);
    const fromRun = window.EvalState.reportReturn?.route === 'task-detail';
    const downloadButton = result ? '<button class="btn primary" title="下载 PDF 报告" onclick="window.EvalReportDownload.download(undefined, this)">下载报告</button>' : '';
    const actions = `${downloadButton}<button class="btn" onclick="window.EvalReports.back()">${fromRun ? '返回运行记录' : window.EvalState.reportReturn?.route === 'overview' ? '返回评测概览' : window.EvalState.reportReturn?.route === 'report-compare' ? '返回报告对比' : '返回评测报告'}</button>`;
    const scores = result ? overview(result, run) + scoringDetails(run, result) : '<section class="eval-section"><div class="empty-state">本次运行未保存评测结果</div></section>';
    return `<div class="content-narrow eval-page report-detail-page">${pageHead('评测报告详情', actions, '评测报告', escape(run.taskName))}${basicInfo(run)}${scores}</div>`;
  }

  window.EvalReports = { list, detail, query, reset, toggle, compare, openRun, back, restoreListPosition, exportContent, exportData };
  window.searchReportObjects = query;
  window.resetReportObjectSearch = reset;
  window.toggleReportCompareSelection = toggle;
  window.compareSelectedReports = compare;
  window.EvalRuntime.register({ reports: list, 'report-detail': detail });
})();
