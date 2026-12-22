(function () {
  const evaluationMetrics = (window.EvalAssets?.metrics || []).map((metric) => ({
    ...metric,
    asset: metric.asset || (String(metric.id || '').startsWith('MET-CUS-') ? '用户自定义' : '系统预置'),
    objects: metric.objects?.length ? metric.objects : ['Agent']
  }));
  evaluationMetrics.sort((left, right) => {
    const leftRank = left.asset === '用户自定义' ? 0 : 1;
    const rightRank = right.asset === '用户自定义' ? 0 : 1;
    return leftRank - rightRank;
  });
  function nextCustomMetricId() {
    const used = new Set(evaluationMetrics.map((metric) => metric.id));
    let number = 101;
    while (used.has(`MET-CUS-${String(number).padStart(3, '0')}`)) number += 1;
    return `MET-CUS-${String(number).padStart(3, '0')}`;
  }
  function persistMetricWithoutVersion(metric) {
    const assets = window.EvalAssets || (window.EvalAssets = {});
    assets.metrics = assets.metrics || [];
    const existing = assets.metrics.find((item) => item.id === metric.id);
    const normalized = { id: metric.id, name: metric.name, description: metric.description, objects: metric.objects || ['Agent'], prompt: metric.prompt || '', asset: metric.asset || existing?.asset || '用户自定义', status: metric.status || '启用', updatedAt: metric.updatedAt };
    const index = assets.metrics.findIndex((item) => item.id === normalized.id);
    if (index >= 0) assets.metrics[index] = normalized; else assets.metrics.unshift(normalized);
  }
  function getMetric0821(index) { return evaluationMetrics[index] || evaluationMetrics[0]; }
  evaluationMetrics.forEach((metric) => { delete metric.version; delete metric.versionHistory; delete metric.scoringReason; delete metric.scoringReasonRules; persistMetricWithoutVersion(metric); });
  function metricObjectTags0821(objects = []) { return (objects.length ? objects : ['Agent']).map((object) => `<span class="tag">${object}</span>`).join(''); }
  function metricStatusSwitch0821(metric, index) {
    const enabled = metric.status === '启用';
    return switchControl({
      checked: enabled,
      onChange: `toggleMetricStatus(${index})`,
      ariaLabel: `${metric.name}状态`,
      disabled: metric.asset === '系统预置',
      locked: metric.asset === '系统预置',
      onLabel: '启用',
      offLabel: '禁用'
    });
  }
  function metricActions0821(metric, index) { return metric.asset === '用户自定义' ? `<button class="link" onclick="editMetric(${index})">编辑</button><button class="link danger-link" onclick="deleteMetric(${index})">删除</button>` : ''; }

  function metricSource0821(metric) { return metric.asset === '用户自定义' ? 'custom' : 'built-in'; }
  function metricFilterBar0821() {
    const keyword = String(window.EvalState.metricKeyword || '');
    const source = window.EvalState.metricSource || 'all';
    const statusValue = window.EvalState.metricStatus || 'all';
    return `<div class="query-search-box metric-query-box"><div class="query-filter query-primary"><div class="query-fields"><label class="query-field"><span>搜索关键词</span><input class="form-control" value="${String(keyword).replace(/"/g, '&quot;')}" placeholder="请输入指标名称/指标说明" oninput="window.EvalState.metricDraftKeyword = this.value" onkeydown="if(event.key === 'Enter') applyMetricFilters0821()" /></label><label class="query-field"><span>指标来源</span><select class="form-control" onchange="window.EvalState.metricSource = this.value"><option value="all" ${source === 'all' ? 'selected' : ''}>全部</option><option value="built-in" ${source === 'built-in' ? 'selected' : ''}>内置</option><option value="custom" ${source === 'custom' ? 'selected' : ''}>自定义</option></select></label><label class="query-field"><span>状态</span><select class="form-control" onchange="window.EvalState.metricStatus = this.value"><option value="all" ${statusValue === 'all' ? 'selected' : ''}>全部</option><option value="enabled" ${statusValue === 'enabled' ? 'selected' : ''}>启用</option><option value="disabled" ${statusValue === 'disabled' ? 'selected' : ''}>禁用</option></select></label></div><div class="query-search-actions"><button class="btn primary" onclick="applyMetricFilters0821()">查询</button><button class="btn" onclick="resetMetricFilters0821()">重置</button></div><div class="query-actions"><button class="btn primary" onclick="newMetric()">+ 新建评测指标</button></div></div></div>`;
  }
  function filteredMetrics0821() {
    const keyword = String(window.EvalState.metricKeyword || '').trim().toLowerCase();
    const source = window.EvalState.metricSource || 'all';
    const statusValue = window.EvalState.metricStatus || 'all';
    return evaluationMetrics.filter((metric) => {
      const searchable = `${metric.name || ''} ${metric.description || ''}`.toLowerCase();
      return (!keyword || searchable.includes(keyword)) && (source === 'all' || metricSource0821(metric) === source) && (statusValue === 'all' || (statusValue === 'enabled' ? metric.status === '启用' : metric.status === '禁用'));
    });
  }

  // 列表正文：metricsPage 与「抽屉页背景」共用同一段，避免两套列表实现
  function metricListBody0821() {
    return h`${pageHead('评测指标', '', '评测指标')}${metricFilterBar0821()}<section class="eval-section"><div class="section-head"><span>指标清单</span><small>指标为当前有效规则；修改后即时生效，不维护版本记录。</small></div><div class="table-scroll"><table class="table eval-table metric-table table-fixed-action"><thead><tr><th>指标名称</th><th>指标说明</th><th>指标来源</th><th>适用对象</th><th>状态</th><th>最近更新</th><th>操作</th></tr></thead><tbody>${filteredMetrics0821().map((metric) => { const index = evaluationMetrics.indexOf(metric); return `<tr><td><button class="link table-primary-link" onclick="openMetricDetail(${index})">${metric.name}</button></td><td class="metric-description-cell" title="${metric.description}">${metric.description}</td><td>${metric.asset === '用户自定义' ? '自定义' : '内置'}</td><td><div class="metric-object-tags">${metricObjectTags0821(metric.objects)}</div></td><td>${metricStatusSwitch0821(metric, index)}</td><td>${metric.updatedAt || '2026-08-21 10:00:00'}</td><td>${metricActions0821(metric, index)}</td></tr>`; }).join('') || '<tr><td colspan="7" class="empty-cell">未找到匹配的评测指标</td></tr>'}</tbody></table></div></section>`;
  }

  function metricsPage() {
    return h`<div class="content-narrow eval-page metric-page">${metricListBody0821()}</div>`;
  }

  function metricBasicPanel0821(metric) {
    const source = metric.asset === '用户自定义' ? '自定义' : '内置';
    const fields = [['指标名称', metric.name], ['指标来源', source], ['适用对象', `<div class="metric-object-tags">${metricObjectTags0821(metric.objects)}</div>`], ['状态', status(metric.status, metric.status === '启用' ? 'success' : 'warn')]];
    const rows = []; for (let i = 0; i < fields.length; i += 2) rows.push(`<tr><th>${fields[i][0]}</th><td>${fields[i][1]}</td><th>${fields[i + 1][0]}</th><td>${fields[i + 1][1]}</td></tr>`);
    /* 2026-11-04 用户指出：末行用 colspan=3 跨列，导致该行三根竖线消失、与外层断线。
       规范：contracts/detail-page.json:132「layout: table-layout fixed; two-column variant
       th 15% / td 35%; three-column variant th 14% / td 19.33%; **empty slots filled with empty cells**」；
       参考实现 独立详情页参考实现.html:340-346 用 <colgroup> 定 15/35/15/35 且不写 colspan。
       改为「空位补空单元格」：th + td + 空 th + 空 td，竖线贯通。 */
    rows.push(`<tr><th class="metric-description-label">指标说明</th><td class="metric-description-detail">${metric.description || '—'}</td><th class="metric-empty-cell"></th><td class="metric-empty-cell"></td></tr>`);
    return `<section class="eval-section"><div class="section-head"><span>基本信息</span></div><div class="table-scroll"><table class="table compact-table metric-basic-info-table" data-no-pagination="true"><colgroup><col class="metric-kv-col-label" /><col class="metric-kv-col-value" /><col class="metric-kv-col-label" /><col class="metric-kv-col-value" /></colgroup><tbody>${rows.join('')}</tbody></table></div></section>`;
  }
  /* 复制图标：详情抽屉.md:236/:246 要求「使用项目已有 CopyDocument 图标，不得自行绘制」，
     此处直接采用 03-页面模板/详情抽屉参考实现.html:329 登记的同一条 SVG path。
     按钮参数（24×24、距右上各 8px、无边框无底色无投影）见 detail-standard.css 的 L-B28。 */
  var COPY_ICON_0821 = '<svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="M768 832a128 128 0 0 1-128 128H192A128 128 0 0 1 64 832V384a128 128 0 0 1 128-128v64a64 64 0 0 0-64 64v448a64 64 0 0 0 64 64h448a64 64 0 0 0 64-64z" /><path d="M384 128a64 64 0 0 0-64 64v448a64 64 0 0 0 64 64h448a64 64 0 0 0 64-64V192a64 64 0 0 0-64-64zm0-64h448a128 128 0 0 1 128 128v448a128 128 0 0 1-128 128H384a128 128 0 0 1-128-128V192A128 128 0 0 1 384 64" /></svg>';

  function metricRulePanel0821(metric) {
    var text = metric.prompt || '暂无评测规则。';
    return `<section class="eval-section"><div class="section-head"><span>评测规则</span></div><div class="metric-rule-block"><pre>${text}</pre><button class="detail-copy" type="button" title="复制" aria-label="复制评测规则" onclick="copyMetricRule0821(this)">${COPY_ICON_0821}</button></div></section>`;
  }

  /* 复制：成功/失败沿用项目既有 showToast（详情抽屉.md:246「沿用项目既有反馈机制」），
     不新增浮层、不改变任何结构。navigator.clipboard 不可用时退回 execCommand，
     两条路径都不改变原有数据与事件。 */
  function copyMetricRule0821(button) {
    var block = button && button.closest ? button.closest('.metric-rule-block') : null;
    var pre = block ? block.querySelector('pre') : null;
    var text = pre ? pre.textContent : '';
    if (!text) { showToast('暂无可复制内容'); return; }
    var done = function () { showToast('已复制'); };
    var fail = function () { showToast('复制失败，请手动选择文本'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy0821(text) ? done() : fail(); });
      return;
    }
    legacyCopy0821(text) ? done() : fail();
  }

  function legacyCopy0821(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (error) { return false; }
  }
  window.copyMetricRule0821 = copyMetricRule0821;

  function metricDetailPage() {
    const metric = getMetric0821(window.EvalState.selectedMetricIndex || 0);
    if (!metric) return h`<div class="content-narrow eval-page">${pageHead('评测指标详情', '', '评测配置')}<section class="eval-section"><div class="empty-state">未找到评测指标。</div></section></div>`;
    /* 2026-11-04 用户要求：去掉「基本信息 / 评测规则」选项卡，两个分区上下排列。
       规范依据：独立详情页.md:103 固定区块顺序为 PageHeader(Breadcrumb+Title) > Section(s)，
       多个分区自上而下排列（:56「分区按业务重要性自上而下排列」）、
       分区间距 24px（:71 sectionToSectionGap）。
       切换状态与 switchMetricDetailTab 保留（保存/新建后仍会写 metricDetailTab），
       只是本页不再用它决定显示哪一块，两块始终同时可见。 */
    return h`<div class="content-narrow eval-page metric-detail-page">${pageHead(metric.name, '', '评测指标')}${metricBasicPanel0821(metric)}${metricRulePanel0821(metric)}</div>`;
  }

  /* 抽屉关闭 SVG：表单抽屉.md §4.3 L156-164 指定的固定图标，
     明确「不得使用文字 ×、字体图标、系统默认图标」。 */
  const DRAWER_CLOSE_ICON = '<svg class="form-drawer__close-icon" viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg>';

  /**
   * 评测指标的创建 / 编辑 —— 按《常规表单抽屉》实现（2026-11-04）
   *
   * 结构依据 表单抽屉.md §12 L706-742「唯一推荐 DOM」：
   *   overlay > aside.form-drawer(role=dialog) > header + main.body > form > item + footer
   * 尺寸依据 §4.1 L74：常规表单先测量结构性最小宽度再选最小常规档。
   *   本表单最宽结构 = Label 上限 96 + 间距 8 + 控件 316 = 420px ≤ 432 → 取 480px 档。
   * 字段集合、字段顺序、默认值、data-metric-field 绑定、onclick 全部保持原样，
   * 只替换呈现结构与类名（§1 L22-29：保留字段/顺序/默认值/校验/提交/取消）。
   */
  function metricFormPage(mode) {
    const isEdit = mode === 'edit';
    const metric = isEdit ? getMetric0821(window.EvalState.selectedMetricIndex || 0) : { id: nextCustomMetricId(), name: '', description: '', objects: ['Agent'], prompt: '' };
    const objectOptions = ['Agent'];
    const objectSelection = objectOptions.map((object) => `<button type="button" class="selection-tag ${metric.objects?.includes(object) ? 'selected' : ''}" data-metric-object="${object}" onclick="toggleMetricObject0821(this)">${object}</button>`).join('');
    const title = isEdit ? '编辑评测指标' : '新建评测指标';
    const submitText = isEdit ? '保存' : '创建';

    const drawer = `
      <div class="form-drawer__overlay" role="presentation">
        <aside class="form-drawer form-drawer--480" role="dialog" aria-modal="true" aria-labelledby="metric-drawer-title">
          <header class="form-drawer__header">
            <h3 id="metric-drawer-title" class="form-drawer__title">${title}</h3>
            <button class="form-drawer__close" type="button" aria-label="关闭" onclick="setRoute('metrics')">${DRAWER_CLOSE_ICON}</button>
          </header>
          <!-- 模板 §12 此处为 <main>；本应用外壳本身已在 <main> 内，嵌套 <main> 会被 HTML 解析器强制闭合
                 并把抽屉节点抛出 .eval-page 作用域，故改用等价语义的 div[role=main]。 -->
          <div class="form-drawer__body" role="main">
            <form class="form-drawer__form" onsubmit="return false">
              <div class="form-drawer__item">
                <label for="metric-field-name"><span class="form-drawer__required">*</span>指标名称</label>
                <div class="form-drawer__control">
                  <input id="metric-field-name" type="text" data-metric-field="name" value="${metric.name}" placeholder="请输入指标名称，例如：内容完整性" />
                </div>
              </div>
              <div class="form-drawer__item">
                <label for="metric-field-description"><span class="form-drawer__required">*</span>指标说明</label>
                <div class="form-drawer__control">
                  <textarea id="metric-field-description" data-metric-field="description" placeholder="说明评测目标、适用场景和判定边界">${metric.description}</textarea>
                </div>
              </div>
              <div class="form-drawer__item">
                <label id="metric-field-objects-label"><span class="form-drawer__required">*</span>适用对象</label>
                <div class="form-drawer__control">
                  <div class="metric-object-picker" role="group" aria-labelledby="metric-field-objects-label">${objectSelection}</div>
                </div>
              </div>
              <div class="form-drawer__item">
                <label for="metric-field-prompt"><span class="form-drawer__required">*</span>评测规则</label>
                <div class="form-drawer__control">
                  <textarea id="metric-field-prompt" class="form-drawer__textarea-code" data-metric-field="prompt" placeholder="输入评测角色、判定标准、评分规则和输出 JSON 约束">${metric.prompt || ''}</textarea>
                </div>
              </div>
            </form>
          </div>
          <footer class="form-drawer__footer">
            <button class="form-drawer__button form-drawer__button--primary" type="button" onclick="saveMetricForm('${mode}')">${submitText}</button>
            <button class="form-drawer__button" type="button" onclick="setRoute('metrics')">取消</button>
          </footer>
        </aside>
      </div>`;

    // 抽屉打开时背景是评测指标列表（保持「从列表进入、关闭回列表」的原有语义）
    return h`<div class="content-narrow eval-page metric-page metric-drawer-page">${metricListBody0821()}${drawer}</div>`;
  }

  function saveMetricForm(mode) {
    const value = (name) => document.querySelector(`[data-metric-field="${name}"]`)?.value.trim() || '';
    const objects = Array.from(document.querySelectorAll('[data-metric-object].selected')).map((element) => element.dataset.metricObject);
    const current = mode === 'edit' ? getMetric0821(window.EvalState.selectedMetricIndex || 0) : null;
    const payload = { id: current?.id || nextCustomMetricId(), name: value('name'), description: value('description'), objects, prompt: value('prompt'), updatedAt: '2026-08-25 10:35:00' };
    if (!payload.name || !payload.description || !objects.length || !payload.prompt) { showToast('请填写名称、说明、适用对象和评测规则'); return; }
    if (mode === 'new') { const created = { ...payload, asset: '用户自定义', status: '启用' }; evaluationMetrics.unshift(created); persistMetricWithoutVersion(created); window.EvalState.selectedMetricIndex = 0; }
    else { Object.assign(current, payload); delete current.scoringReason; delete current.scoringReasonRules; persistMetricWithoutVersion(current); }
    window.EvalState.metricDetailTab = 'basic'; setRoute('metric-detail');
  }
  function switchMetricDetailTab(tab) { window.EvalState.metricDetailTab = tab; window.EvalRuntime.render(); }
  function newMetric() { window.EvalState.selectedMetricIndex = -1; setRoute('metric-new'); }
  function openMetricDetail(index) { window.EvalState.selectedMetricIndex = Number(index); window.EvalState.metricDetailTab = 'basic'; setRoute('metric-detail'); }
  function editMetric(index) { window.EvalState.selectedMetricIndex = Number(index); setRoute('metric-edit'); }
  function toggleMetricStatus(index) { const metric = getMetric0821(index); if (!metric || metric.asset === '系统预置') return; metric.status = metric.status === '启用' ? '禁用' : '启用'; metric.updatedAt = '2026-08-24 10:35:00'; persistMetricWithoutVersion(metric); window.EvalRuntime.render(); }
  function toggleMetricObject0821(button) { button.classList.toggle('selected'); }
  function applyMetricFilters0821() { window.EvalState.metricKeyword = String(window.EvalState.metricDraftKeyword || '').trim(); window.EvalRuntime.render(); }
  function resetMetricFilters0821() { Object.assign(window.EvalState, { metricKeyword: '', metricDraftKeyword: '', metricSource: 'all', metricStatus: 'all' }); window.EvalRuntime.render(); }
  function retireMetric(index) { toggleMetricStatus(index); }
  function deleteMetric(index) {
    const metric = evaluationMetrics[index];
    if (!metric || metric.asset === '系统预置') return;
    const references = typeof taskRecords === 'undefined' ? [] : taskRecords.filter((task) => (task.metrics || []).includes(metric.name));
    if (references.length) { showToast(`指标「${metric.name}」已被 ${references.length} 个评测任务引用，不能删除`); return; }
    // L-B28（2026-11-04）：原生 window.confirm 换成标准确认弹窗，与评测数据集页口径一致
    // 依据：确认弹窗.md §3「标题＝动作＋对象类型」、§5「确认文案必须写出对象名称」、
    //       §54「按钮顺序：取消在左、主操作在右」、§110-113 主按钮用动作词。
    window.kjConfirm({
      title: '删除评测指标',
      message: `确认删除评测指标“${metric.name}”？删除后不再用于新任务，历史报告仍保留。`,
      confirmText: '删除',
      cancelText: '取消',
      onConfirm: () => deleteMetricConfirmed0821(index)
    });
  }

  function deleteMetricConfirmed0821(index) {
    const metric = evaluationMetrics[index];
    if (!metric) return;
    evaluationMetrics.splice(index, 1);
    const assets = window.EvalAssets?.metrics || [];
    const assetIndex = assets.findIndex((item) => item.id === metric.id);
    if (assetIndex >= 0) assets.splice(assetIndex, 1);
    showToast('评测指标已删除，历史任务和报告仍可追溯。');
    window.EvalRuntime.render();
  }

  window.newMetric = newMetric; window.openMetricDetail = openMetricDetail; window.editMetric = editMetric; window.saveMetricForm = saveMetricForm; window.switchMetricDetailTab = switchMetricDetailTab; window.toggleMetricStatus = toggleMetricStatus; window.toggleMetricObject0821 = toggleMetricObject0821; window.applyMetricFilters0821 = applyMetricFilters0821; window.resetMetricFilters0821 = resetMetricFilters0821; window.retireMetric = retireMetric; window.deleteMetric = deleteMetric;
  window.EvalRuntime.register({ metrics: metricsPage, 'metric-detail': metricDetailPage, 'metric-new': () => metricFormPage('new'), 'metric-edit': () => metricFormPage('edit') });
})();
