/* =============================================================================
   监控概览 · 筛选控件表现层增强（B6-TPL-STD-005）

   只做「把原生控件升级为模板登记的自定义控件外观」，不碰业务：
     1. 快捷时间范围 → 分段控件（监控概览 §5.1），点击回写 select.value 并派发原生 change
     2. 评测类型     → 自定义触发器 + 7px CSS 三角 + list-popover（按钮与表单控件 §2）
     3. 每页条数     → select 保持 96×32 可见，补 chevron 与 list-popover（分页与列表浮层 §2）
     4. 趋势面板头右侧「聚合说明」（监控概览 §7:119）：从业务模型 granularity 取粒度，
        渲染「按日聚合 / 按周聚合 / 按月聚合」；不新增、不伪造业务数据。

   保留：原生 <select> 仍留在 DOM 内，作为唯一取值与事件源；选中后执行
        select.value = … 再 dispatchEvent(new Event('change', { bubbles:true }))，
        原有内联 onchange 拿到同一个 this，状态与重渲染链路完全不变。

   作用域门：.eval-page.evaluation-overview —— 非本页不做任何事。
   与已验收的常规列表页增强层（scripts/shared/list-enhance.js）同一做法与同一套类名词汇。

   依据：
   - 04-formal-templates/03-页面模板/监控概览.md §5.1:81-86 / §10:158
   - 04-formal-templates/02-组件/按钮与表单控件.md §2:24-38
   - 04-formal-templates/02-组件/分页与列表浮层.md §2:18-27
   - 10-ai-execution-layer/A1-decision-record.md A1-C30:408（筛选控件 160px）
   ============================================================================= */
(function () {
  if (window.__overviewEnhanceLoaded) return;
  window.__overviewEnhanceLoaded = true;

  var SCOPE = '.eval-page.evaluation-overview';

  var menu = null;
  var menuCtx = null;

  /* ---------------------------------------------------------------- 菜单 */
  function closeMenu(refocus) {
    if (!menu) return;
    var ctx = menuCtx;
    menu.remove();
    menu = null;
    menuCtx = null;
    if (ctx) {
      ctx.trigger.setAttribute('aria-expanded', 'false');
      if (ctx.wrapper) ctx.wrapper.classList.remove('is-open');
      if (refocus && document.contains(ctx.trigger)) ctx.trigger.focus();
    }
  }

  function placeMenu() {
    if (!menu || !menuCtx) return;
    var rect = menuCtx.trigger.getBoundingClientRect();
    menu.style.left = Math.round(rect.left) + 'px';
    menu.style.width = Math.round(rect.width) + 'px';
    var menuHeight = menu.getBoundingClientRect().height;
    var below = window.innerHeight - rect.bottom - 4;
    /* 分页 §2:25「菜单默认向下弹出，距触发器 4px；下方空间不足时翻转向上」 */
    var top = below >= menuHeight ? rect.bottom + 4 : rect.top - 4 - menuHeight;
    /* 浮层不得被视口裁切（同 §2:25 的翻转让位意图） */
    top = Math.min(Math.max(8, top), Math.max(8, window.innerHeight - menuHeight - 8));
    menu.style.top = Math.round(top) + 'px';
  }

  function openMenu(select, trigger, label, wrapper) {
    closeMenu(false);
    var root = select.closest('.eval-page') || document.body;
    menu = document.createElement('div');
    menu.className = 'popover';
    menu.setAttribute('role', 'listbox');

    Array.prototype.forEach.call(select.options, function (option, index) {
      var item = document.createElement('div');
      var selected = index === select.selectedIndex;
      item.className = 'popover__option' + (selected ? ' is-selected' : '');
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(selected));
      item.textContent = option.text;
      item.addEventListener('mousedown', function (event) { event.preventDefault(); });
      item.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        commit(option, label, select);
      });
      menu.appendChild(item);
    });

    root.appendChild(menu);
    menuCtx = { select: select, trigger: trigger, label: label, wrapper: wrapper };
    placeMenu();
    trigger.setAttribute('aria-expanded', 'true');
    if (wrapper) wrapper.classList.add('is-open');
  }

  function commit(option, label, select) {
    var ctx = menuCtx;
    closeMenu(true);
    if (!option) return;
    if (label) label.textContent = option.text;
    if (select.value === option.value) return;
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* ------------------------------------------------- 1. 快捷范围 → 分段控件 */
  function enhanceRangeSegmented(select) {
    if (select.dataset.overviewSegmented === '1') return;
    select.dataset.overviewSegmented = '1';
    select.classList.add('overview-native-hidden');

    var group = document.createElement('div');
    group.className = 'overview-segmented';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', select.getAttribute('aria-label') || '统计时间');

    Array.prototype.forEach.call(select.options, function (option) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'overview-segmented__item';
      button.setAttribute('aria-pressed', String(option.selected));
      button.dataset.value = option.value;
      button.textContent = option.textContent;
      button.addEventListener('click', function () {
        if (select.value === option.value) return;
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      group.appendChild(button);
    });

    select.parentNode.insertBefore(group, select.nextSibling);
  }

  /* --------------------------------------- 2. 评测类型 → 触发器 + list-popover */
  function enhanceTypeSelect(select) {
    if (select.dataset.overviewDropdown === '1') return;
    select.dataset.overviewDropdown = '1';
    select.classList.add('overview-native-hidden');

    var selected = select.options[select.selectedIndex] || select.options[0];
    var wrapper = document.createElement('span');
    wrapper.className = 'overview-select';

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'overview-select__trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', select.getAttribute('aria-label') || '请选择');

    var label = document.createElement('span');
    label.className = 'overview-select__value';
    label.textContent = selected ? selected.textContent : '';

    trigger.appendChild(label);
    wrapper.appendChild(trigger);

    trigger.addEventListener('mousedown', function (event) { event.preventDefault(); });
    trigger.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (menu && menuCtx && menuCtx.trigger === trigger) { closeMenu(true); return; }
      openMenu(select, trigger, label, wrapper);
    });
    trigger.addEventListener('keydown', function (event) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].indexOf(event.key) === -1) return;
      if (menu && menuCtx && menuCtx.trigger === trigger) return;
      event.preventDefault();
      openMenu(select, trigger, label, wrapper);
    });

    select.parentNode.insertBefore(wrapper, select.nextSibling);
  }

  /* --------------------------------- 3. 每页条数 → select 保持可见 + 自定义菜单 */
  function enhancePageSize(select) {
    if (select.dataset.overviewPageSize === '1') return;
    select.dataset.overviewPageSize = '1';

    var wrapper = document.createElement('span');
    wrapper.className = 'overview-page-size';
    select.parentNode.insertBefore(wrapper, select);
    wrapper.appendChild(select);

    var chevron = document.createElement('span');
    chevron.className = 'overview-page-size__chevron';
    chevron.setAttribute('aria-hidden', 'true');
    wrapper.appendChild(chevron);

    /* 拦掉原生弹层（分页与列表浮层 §2:27 与 按钮与表单控件 §2:38 禁止原生弹层），
       但保留 select 自身的取值、键盘操作与 change 事件。 */
    select.addEventListener('mousedown', function (event) {
      event.preventDefault();
      if (menu && menuCtx && menuCtx.trigger === select) { closeMenu(true); return; }
      openMenu(select, select, null, wrapper);
    });
    select.addEventListener('keydown', function (event) {
      if (['Enter', ' ', 'ArrowDown'].indexOf(event.key) === -1) return;
      if (menu && menuCtx && menuCtx.trigger === select) return;
      event.preventDefault();
      openMenu(select, select, null, wrapper);
    });
  }

  /* --------------------------- 3b. 自定义日期范围 → 已登记下拉浮层视觉（§5.2:93） */
  /*
     §5.2:93「日期选择器浮层属于业务表单控件，使用已登记下拉浮层视觉；
              不得保留浏览器原生 select 或 Element Plus 默认蓝色弹层。」
     §5.2:94「不在页面内自绘第二个日期面板。」
     → 因此隐藏原生 picker indicator，用本页已登记的下拉浮层视觉只画「一个」日期面板；
       选中 / 今天 / 月份切换 / 清除 / 今天 全部取 --kj-color-brand（表单抽屉.md:635）。
     业务真源不变：写入原生 <input type="date"> 的值并派发 change，
     原有 onchange="window.EvalOverview.date('start'|'end', this.value)" 照旧执行。
  */
  var WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
  var datePanel = null;
  var datePanelCtx = null;

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function toKey(date) { return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()); }
  function parseKey(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  function startOfMonth(date) { return new Date(date.getFullYear(), date.getMonth(), 1); }
  function addMonths(date, delta) { return new Date(date.getFullYear(), date.getMonth() + delta, 1); }

  function closeDatePanel(refocus) {
    if (!datePanel) return;
    var ctx = datePanelCtx;
    datePanel.remove();
    datePanel = null;
    datePanelCtx = null;
    if (ctx) {
      ctx.input.setAttribute('aria-expanded', 'false');
      var hitEl = ctx.input.parentElement && ctx.input.parentElement.querySelector('.overview-date-range__hit[data-for="' + ctx.input.dataset.overviewDate + '"]');
      if (hitEl) hitEl.setAttribute('aria-expanded', 'false');
      if (refocus && document.contains(ctx.input)) ctx.input.focus();
    }
  }

  function placeDatePanel() {
    if (!datePanel || !datePanelCtx) return;
    var rect = datePanelCtx.input.getBoundingClientRect();
    var box = datePanel.getBoundingClientRect();
    /* 与已登记下拉浮层一致：距触发器 4px，下方不足则翻转向上，且不被视口裁切 */
    var below = window.innerHeight - rect.bottom - 4;
    var top = below >= box.height ? rect.bottom + 4 : rect.top - 4 - box.height;
    top = Math.min(Math.max(8, top), Math.max(8, window.innerHeight - box.height - 8));
    var left = Math.min(rect.left, window.innerWidth - box.width - 8);
    datePanel.style.top = Math.round(top) + 'px';
    datePanel.style.left = Math.round(Math.max(8, left)) + 'px';
  }

  function selectionFor(input) {
    var member = input.dataset.overviewDate;   /* 'start' | 'end' */
    var range = input.closest('.overview-date-range');
    var startInput = range && range.querySelector('[data-overview-date="start"]');
    var endInput = range && range.querySelector('[data-overview-date="end"]');
    return {
      member: member,
      value: parseKey(input.value),
      min: startInput ? parseKey(startInput.value) : null,
      max: endInput ? parseKey(endInput.value) : (parseKey(input.getAttribute('max')) || null),
      today: parseKey(input.getAttribute('max')) || new Date(),
    };
  }

  function commitDate(input, key) {
    closeDatePanel(true);
    if (!input) return;
    if (input.value === key) return;
    input.value = key;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function renderDatePanel() {
    if (!datePanel || !datePanelCtx) return;
    var input = datePanelCtx.input;
    var info = selectionFor(input);
    var view = datePanelCtx.view;            /* 当前展示月份（Date，指向 1 号） */
    var chosen = info.value;
    var todayKey = toKey(info.today);

    var html = '';
    html += '<div class="overview-datepanel__head">'
      +   '<button type="button" class="overview-datepanel__nav" data-nav="-1" aria-label="上个月">'
      +     '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>'
      +   '</button>'
      +   '<span class="overview-datepanel__title">' + view.getFullYear() + ' 年 ' + (view.getMonth() + 1) + ' 月</span>'
      +   '<button type="button" class="overview-datepanel__nav" data-nav="1" aria-label="下个月">'
      +     '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>'
      +   '</button>'
      + '</div>';

    html += '<div class="overview-datepanel__week">'
      + WEEKDAYS.map(function (label) { return '<span>' + label + '</span>'; }).join('')
      + '</div>';

    var first = startOfMonth(view);
    var gridStart = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay());
    var cells = '';
    for (var i = 0; i < 42; i += 1) {
      var day = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      var key = toKey(day);
      var outside = day.getMonth() !== first.getMonth();
      var disabled = false;
      /* 起止互相约束：开始 ≤ 结束；结束 ≥ 开始。与原生 min/max 语义一致。 */
      if (info.member === 'start' && info.max && day > info.max) disabled = true;
      if (info.member === 'end' && info.min && day < info.min) disabled = true;
      var cls = ['overview-datepanel__cell'];
      if (outside) cls.push('is-outside');
      if (key === todayKey) cls.push('is-today');
      if (chosen && key === toKey(chosen)) cls.push('is-selected');
      cells += '<button type="button" class="' + cls.join(' ') + '"'
        + ' data-date="' + key + '"'
        + (disabled ? ' disabled aria-disabled="true"' : '')
        + ' aria-selected="' + String(Boolean(chosen) && key === toKey(chosen)) + '">'
        + day.getDate() + '</button>';
    }
    html += '<div class="overview-datepanel__grid">' + cells + '</div>';

    html += '<div class="overview-datepanel__foot">'
      +   '<button type="button" class="overview-datepanel__action" data-action="clear">清除</button>'
      +   '<button type="button" class="overview-datepanel__action" data-action="today">今天</button>'
      + '</div>';

    datePanel.innerHTML = html;
  }

  function openDatePanel(input) {
    closeMenu(false);
    closeDatePanel(false);
    var root = input.closest('.eval-page') || document.body;
    datePanel = document.createElement('div');
    datePanel.className = 'popover overview-datepanel';
    datePanel.setAttribute('role', 'dialog');
    datePanel.setAttribute('aria-label', '选择日期');

    var info = selectionFor(input);
    datePanelCtx = { input: input, view: startOfMonth(info.value || info.today) };
    renderDatePanel();

    datePanel.addEventListener('mousedown', function (event) { event.preventDefault(); });
    datePanel.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      var nav = event.target.closest('[data-nav]');
      if (nav) { datePanelCtx.view = addMonths(datePanelCtx.view, Number(nav.getAttribute('data-nav'))); renderDatePanel(); placeDatePanel(); return; }
      var action = event.target.closest('[data-action]');
      if (action) {
        var kind = action.getAttribute('data-action');
        if (kind === 'clear') { commitDate(datePanelCtx.input, ''); return; }
        /* 今天：不越过业务上限（原生 max 属性），越界时取上限当天 */
        var info2 = selectionFor(datePanelCtx.input);
        var todayKey = toKey(info2.today);
        if (info2.max && toKey(info2.max) < todayKey) todayKey = toKey(info2.max);
        commitDate(datePanelCtx.input, todayKey);
        return;
      }
      var cell = event.target.closest('[data-date]');
      if (cell && !cell.disabled) commitDate(datePanelCtx.input, cell.getAttribute('data-date'));
    });

    root.appendChild(datePanel);
    placeDatePanel();
    input.setAttribute('aria-expanded', 'true');
    var hitNow = input.parentElement && input.parentElement.querySelector('.overview-date-range__hit[data-for="' + input.dataset.overviewDate + '"]');
    if (hitNow) hitNow.setAttribute('aria-expanded', 'true');
  }

  function enhanceDateRange(input) {
    if (input.dataset.overviewDateEnhanced === '1') return;
    input.dataset.overviewDateEnhanced = '1';
    input.setAttribute('aria-haspopup', 'dialog');
    input.setAttribute('aria-expanded', 'false');
    input.setAttribute('autocomplete', 'off');
    /* readOnly 让 Chrome 不再把 input 内部子字段（年 / 月 / 日）变成可聚焦可高亮的编辑单元，
       从而彻底消除「点击后某一数字被蓝底高亮」的原生态。
       值仍由 JS 写入并派发 change，业务链路不变；键盘可达性改用外层的 role=button 承载。 */
    input.readOnly = true;
    input.tabIndex = -1;

    /* 与 input 同尺寸的透明命中区：承接点击 / 键盘，视觉上仍显示 input 里的日期文本。 */
    var range = input.closest('.overview-date-range');
    if (range && !range.querySelector('.overview-date-range__hit[data-for="' + input.dataset.overviewDate + '"]')) {
      var hit = document.createElement('button');
      hit.type = 'button';
      hit.className = 'overview-date-range__hit';
      hit.dataset.for = input.dataset.overviewDate;
      hit.setAttribute('aria-haspopup', 'dialog');
      hit.setAttribute('aria-expanded', 'false');
      hit.setAttribute('aria-label', input.getAttribute('aria-label') || '选择日期');
      hit.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (datePanel && datePanelCtx && datePanelCtx.input === input) { closeDatePanel(true); return; }
        openDatePanel(input);
      });
      input.insertAdjacentElement('afterend', hit);
      input.classList.add('overview-date-range__value');
      input.dataset.overviewDateHit = '1';
    }
    /* 原生 picker 触发点已被 CSS 隐藏（::-webkit-calendar-picker-indicator），
       这里再吞掉默认行为，确保不弹出浏览器原生日历（§5.2:93）。 */
    input.addEventListener('click', function (event) {
      event.preventDefault();
      if (datePanel && datePanelCtx && datePanelCtx.input === input) { closeDatePanel(true); return; }
      openDatePanel(input);
    });
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      openDatePanel(input);
    });
    /* 双击会进入原生 date 的子字段编辑态并高亮出蓝底，与自绘面板的选中态混淆；
       本控件只用于「点开面板选日期」，不提供手输，故吞掉双击与选择起点。 */
    input.addEventListener('dblclick', function (event) { event.preventDefault(); });
    input.addEventListener('select', function (event) {
      if (input.selectionStart !== input.selectionEnd) input.setSelectionRange(0, 0);
    });
    input.addEventListener('mousedown', function (event) {
      /* 只允许从容器打开面板；阻止原生 date 内部子字段被聚焦选中 */
      if (event.detail > 1) event.preventDefault();
    });
  }

  /* ------------------------------------------- 4. 面板头右侧聚合说明（§7:119） */
  /* 参考实现：<header class="chart-panel__header"><h2>调用趋势</h2><span class="chart-panel__meta">按小时聚合</span></header>
     即一段 12/18/400/annotation 的极短说明文字，说明当前图表的聚合粒度。
     本页粒度来自业务模型（overview-data.js build() 返回 granularity: day|week|month），不伪造。 */
  var GRANULARITY_LABEL = { day: '按日聚合', week: '按周聚合', month: '按月聚合' };
  var lastGranularity = null;

  /* 粒度来源优先级：
     ① 图表 mount 时拿到的业务模型；
     ② 兜底：用当前筛选条件重新调用业务数据层 build()（纯函数，只读，不改 state），
        取同一个 granularity 字段。二者都取不到时不渲染，绝不写死文案。 */
  function currentGranularity() {
    if (lastGranularity) return lastGranularity;
    var data = window.EvalOverviewData;
    if (!data || typeof data.build !== 'function') return null;
    try {
      var filters = (window.EvalState && window.EvalState.overviewFilters) || data.defaults();
      var model = data.build(filters);
      return model && model.granularity ? model.granularity : null;
    } catch (error) {
      return null;
    }
  }

  function annotatePanelMeta() {
    var label = GRANULARITY_LABEL[currentGranularity()];
    if (!label) return;
    Array.prototype.forEach.call(
      document.querySelectorAll(SCOPE + ' .overview-chart-section > .overview-section-heading'),
      function (heading) {
        var meta = heading.querySelector('.overview-panel-meta');
        if (!meta) {
          meta = document.createElement('span');
          meta.className = 'overview-panel-meta';
          heading.appendChild(meta);
        }
        if (meta.textContent !== label) meta.textContent = label;
      }
    );
  }

  /* 柱体粗细统一：与上方「运行构成」横条（10px 轨道）保持同一视觉重量（2026-11-04 用户要求）。
     做法是包装 trendOption / failureOption 的返回值，只覆盖 barMaxWidth，不改模块源码、
     不改 series 结构、不改数据与事件。 */
  var BAR_MAX_WIDTH = {
    trend: 10,   /* 运行趋势：堆叠柱，实测原 24px */
    failure: 10,  /* 失败运行分布：横向柱，实测原 17.5px */
  };

  function applyUnifiedBarWidth(option, kind) {
    if (!option || !Array.isArray(option.series)) return option;
    var target = BAR_MAX_WIDTH[kind];
    if (!target) return option;
    option.series.forEach(function (series) {
      if (series && series.type === 'bar') {
        series.barMaxWidth = target;
        series.barWidth = target;
      }
    });
    return option;
  }

  /* 模块内部是直接调用自己的 trendOption/failureOption 再 echarts.init，
     外部包装导出函数影响不到它，所以只能在实例建好后做一次部分 setOption
     （只覆盖 barMaxWidth / barWidth，其余配置与事件原样保留）。 */
  function unifyBarWidths() {
    var echarts = window.echarts;
    if (!echarts || typeof echarts.getInstanceByDom !== 'function') return;
    Array.prototype.forEach.call(
      document.querySelectorAll('.evaluation-overview [data-overview-chart]'),
      function (node) {
        var chart = echarts.getInstanceByDom(node);
        if (!chart) return;
        var option = chart.getOption();
        if (!option || !Array.isArray(option.series)) return;
        var patch = option.series
          .filter(function (series) { return series && series.type === 'bar'; })
          .map(function () {
            return { barMaxWidth: BAR_MAX_WIDTH.trend, barWidth: BAR_MAX_WIDTH.trend };
          });
        if (patch.length) chart.setOption({ series: patch }, false);
      }
    );
  }

  /* 包装 EvalOverviewCharts.mount：取业务模型的 granularity + 统一柱体粗细，
     不改变调用签名与返回值（mount 是 async，在其 resolve 后动手）。 */
  function hookChartModule() {
    var charts = window.EvalOverviewCharts;
    if (!charts || charts.__overviewMetaHooked) return Boolean(charts);
    charts.__overviewMetaHooked = true;

    var originalMount = charts.mount;
    charts.mount = function (model) {
      lastGranularity = model && model.granularity ? model.granularity : lastGranularity;
      var result = originalMount.apply(this, arguments);
      var finish = function () {
        annotatePanelMeta();
        unifyBarWidths();
      };
      if (result && typeof result.then === 'function') {
        return result.then(function (value) { finish(); return value; },
                            function (error) { finish(); throw error; });
      }
      finish();
      return result;
    };

    /* 页面首次 mount 往往发生在本 hook 安装之前（脚本加载早于图表异步渲染），
       此时上面的 wrapper 不会被调用，实例仍是模块原始的 24 / 18px。
       所以在 hook 成功后主动补一次，并按 60ms 重试直到图表实例出现（最多 5s）。 */
    var tries = 0;
    var timer = window.setInterval(function () {
      tries += 1;
      var echarts = window.echarts;
      var ready = false;
      if (echarts && typeof echarts.getInstanceByDom === 'function') {
        ready = Array.prototype.some.call(
          document.querySelectorAll('.evaluation-overview [data-overview-chart]'),
          function (node) { return Boolean(echarts.getInstanceByDom(node)); }
        );
      }
      if (ready) unifyBarWidths();
      if ((ready && tries > 3) || tries > 80) window.clearInterval(timer);
    }, 60);

    return true;
  }

  var hookTimer = window.setInterval(function () {
    if (hookChartModule()) window.clearInterval(hookTimer);
  }, 50);
  window.setTimeout(function () { window.clearInterval(hookTimer); }, 8000);

  /* ===========================================================
     5. 整体概览 → 两块可视化（2026-11-04 用户指定 F 方案）
        左块：已结束运行构成（三条横条）
        右块：执行成功率（圆环左 + 说明右）
        数值全部从原有 4 张卡读取，不硬编码；点击下钻沿用原 onclick。
     =========================================================== */
  /* getAttribute('onclick') 返回的是已解析的引号；写回 innerHTML 必须重新转义，
     否则 onclick="...drill({"status":"已完成"})" 会在第一个引号处被截断（曾导致下钻失效）。 */
  /* 平台唯一空态图形（空状态 §1：omniloom/frontend/src/assets/images/empty-state.png，
     194 × 117、MD5 d00791219cdc4c137a00ef326ed79106、描边 rgb(217,217,217)）。
     本仓库已随原型提供同一份二进制：prototype/assets/images/empty-state.png（MD5 逐字节一致）。
     §1「不得新增第二张空态图」，故全页只引用这一张。 */
  var EMPTY_ICON_SRC = './assets/images/empty-state.png';

  function emptyStateHtml(text) {
    return '<div class="empty-state">'
      + '<img class="empty-icon" src="' + EMPTY_ICON_SRC + '" alt="" />'
      + '<span>' + (text || '') + '</span>'
      + '</div>';
  }

  function escAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function parseNum(text) {
    var m = String(text || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }

  function readStatCard(card) {
    var label = card.querySelector('.overview-stat-label');
    var strong = card.querySelector('.overview-stat-value strong');
    var unit = card.querySelector('.overview-stat-value > span');
    var note = card.querySelector('.overview-stat-note');
    return {
      label: label ? label.textContent.trim() : '',
      value: strong ? strong.textContent.trim() : '',
      unit: unit ? unit.textContent.trim() : '',
      note: note ? note.textContent.trim() : '',
      onclick: card.getAttribute('onclick'),
    };
  }

  function svgRing(pct, size, stroke, color) {
    var r = (size - stroke) / 2;
    var c = 2 * Math.PI * r;
    var offset = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    var cx = size / 2;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">'
      + '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="var(--kj-color-bg-soft)" stroke-width="' + stroke + '"/>'
      + '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="' + stroke + '"'
      + ' stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + offset.toFixed(1) + '"/>'
      + '</svg>';
  }

  function enhanceStatistics(root) {
    var box = root.querySelector('.overview-statistics');
    if (!box || box.dataset.overviewViz === '1') return;
    var cards = Array.prototype.slice.call(box.children);
    if (cards.length !== 4) return;

    var start = readStatCard(cards[0]);
    var done = readStatCard(cards[1]);
    var fail = readStatCard(cards[2]);
    var rate = readStatCard(cards[3]);

    var total = parseNum(start.value);
    var completed = parseNum(done.value);
    var failed = parseNum(fail.value);
    var rateValue = parseNum(rate.value);
    var runningMatch = start.note.match(/运行中\s*(\d+)/);
    var running = runningMatch ? parseInt(runningMatch[1], 10) : null;
    // 已结束：优先取成功率卡备注里的分母「（17 / 24）」
    var endedMatch = rate.note.match(/[（(]\s*\d+\s*\/\s*(\d+)\s*[)）]/);
    var ended = endedMatch ? parseInt(endedMatch[1], 10)
      : (completed != null && failed != null ? completed + failed : null);

    /* 2026-11-04 修：原判断 `|| !ended` 在「已结束 = 0」（例如筛到 0 数据的评测类型）时直接 return，
       导致重建被跳过、页面回落到旧的 4 张指标卡样式。空数据必须同样渲染两块面板。 */
    if (total == null || completed == null || failed == null || ended == null) return;

    var hasData = ended > 0;
    var compPct = hasData ? completed / ended * 100 : 0;
    var failPct = hasData ? failed / ended * 100 : 0;
    var fmt1 = function (n) { return (Math.round(n * 10) / 10).toFixed(1); };

    var rows = '';
    rows += '<div class="overview-bar-row overview-bar-row--stack">'
      + '<span class="overview-bar-row__label">已结束</span>'
      + '<span class="overview-bar-row__track">'
      + '<i class="is-success" style="width:' + compPct.toFixed(2) + '%"></i>'
      + '<i class="is-danger" style="width:' + failPct.toFixed(2) + '%"></i>'
      + '</span>'
      + '<span class="overview-bar-row__value"><b>' + ended + '</b><em>次</em></span>'
      + '</div>';

    if (done.onclick) {
      rows += '<button type="button" class="overview-bar-row is-action" onclick="' + escAttr(done.onclick) + '">'
        + '<span class="overview-bar-row__label">已完成</span>'
        + '<span class="overview-bar-row__track"><i class="is-success" style="width:' + compPct.toFixed(2) + '%"></i></span>'
        + '<span class="overview-bar-row__value"><b>' + completed + '</b><em>次 · ' + fmt1(compPct) + '%</em></span>'
        + '</button>';
    }
    if (fail.onclick) {
      rows += '<button type="button" class="overview-bar-row is-action" onclick="' + escAttr(fail.onclick) + '">'
        + '<span class="overview-bar-row__label">已失败</span>'
        + '<span class="overview-bar-row__track"><i class="is-danger" style="width:' + failPct.toFixed(2) + '%"></i></span>'
        + '<span class="overview-bar-row__value"><b>' + failed + '</b><em>次 · ' + fmt1(failPct) + '%</em></span>'
        + '</button>';
    }

    var footLeft = start.onclick
      ? '<button type="button" class="overview-viz__footlink" onclick="' + escAttr(start.onclick) + '">' + start.label + ' ' + total + ' 次</button>'
      : '<span>' + start.label + ' ' + total + ' 次</span>';
    var footRight = running != null
      ? '<span>其中运行中 ' + running + ' 次（未结束，不进成功率分母）</span>'
      : '';

    var ringPct = rateValue == null ? compPct : rateValue;

    var leftBody;
    if (!hasData) {
      leftBody = '<div class="overview-viz__body overview-viz__body--empty">'
        + emptyStateHtml('所选时间内暂无已结束的运行')
        + '</div>';
    } else {
      leftBody = '<div class="overview-viz__body">'
        + '<div class="overview-bars">' + rows + '</div>'
        + '<div class="overview-viz__foot">' + footLeft + footRight + '</div>'
        + '</div>';
    }

    var rightBody;
    if (!hasData) {
      rightBody = '<div class="overview-viz__body overview-viz__body--empty">'
        + emptyStateHtml('暂无成功率数据')
        + '</div>';
    } else {
      rightBody = '<div class="overview-viz__body">'
        + '<div class="overview-ring-row">'
        +   '<div class="overview-ring">'
        +     svgRing(ringPct, 140, 9, 'var(--kj-color-brand)')
        +     '<span class="overview-ring__center"><b>' + rate.value + '</b><i>' + (rate.unit || '') + '</i></span>'
        +   '</div>'
        +   '<div class="overview-ring-desc">'
        +     '<span class="overview-ring-desc__item"><i class="overview-dot is-success"></i>已完成 <b>' + completed + '</b></span>'
        +     '<span class="overview-ring-desc__item"><i class="overview-dot is-danger"></i>已失败 <b>' + failed + '</b></span>'
        +     '<span class="overview-ring-desc__total">共 ' + ended + ' 次已结束</span>'
        +   '</div>'
        + '</div>'
        + '</div>';
    }

    var html = ''
      + '<section class="overview-viz__panel">'
      +   '<header class="overview-viz__head">'
      +     '<h3 class="overview-viz__title">已结束运行构成</h3>'
      +     '<span class="overview-viz__meta">共 ' + ended + ' 次</span>'
      +   '</header>'
      +   leftBody
      + '</section>'
      + '<section class="overview-viz__panel">'
      +   '<header class="overview-viz__head">'
      +     '<h3 class="overview-viz__title">' + rate.label + '</h3>'
      +   '</header>'
      +   rightBody
      + '</section>';
    box.innerHTML = html;
    box.dataset.overviewViz = '1';
    box.classList.add('overview-viz');
  }

  /* ===========================================================
     6. 空态补图（空状态 §1 / §1.1 / §6）
        页面里三处「没有内容」的地方此前只有文字，缺平台唯一空态图形：
          · 运行记录表格空行  td.empty-cell
          · 运行趋势空态      .overview-chart-empty
          · 失败运行分布空态  .overview-chart-empty
        规范要求图形节点固定 class="empty-icon" alt=""、文案节点 span，
        容器 .empty-state 只承担 图形 100px + 8px 间距 + 12/18 annotation 居中。
        业务文案原样保留（不新增、不改写第二套文案）。
     =========================================================== */
  var EMPTY_ICON_CLASS = 'empty-icon';

  function ensureEmptyIcon(container, textNode) {
    if (!container) return;
    if (container.dataset.overviewEmptyIcon === '1') return;
    var existing = container.querySelector('img.' + EMPTY_ICON_CLASS);
    if (existing) { container.dataset.overviewEmptyIcon = '1'; return; }

    var wrap = document.createElement('div');
    wrap.className = 'empty-state';

    var img = document.createElement('img');
    img.className = EMPTY_ICON_CLASS;
    img.setAttribute('src', EMPTY_ICON_SRC);
    img.setAttribute('alt', '');
    wrap.appendChild(img);

    /* 文案节点：表格空行是裸文本，图表空态已有 b + span。
       规范优先用 span；已有 span 直接复用，裸文本包成 span，保证只出一份文案。 */
    if (textNode && textNode.nodeType === 3) {
      var span = document.createElement('span');
      span.textContent = textNode.textContent.trim();
      textNode.parentNode.replaceChild(span, textNode);
      wrap.appendChild(span);
    } else if (textNode) {
      var inner = document.createElement('span');
      inner.textContent = textNode.textContent.trim();
      wrap.appendChild(inner);
    }

    container.textContent = '';
    container.appendChild(wrap);
    container.dataset.overviewEmptyIcon = '1';
  }

  function decorateEmptyStates(root) {
    /* ① 运行记录表格空行：<td class="empty-cell">文案</td> */
    Array.prototype.forEach.call(
      root.querySelectorAll('.overview-records .table td.empty-cell'),
      function (cell) {
        if (cell.dataset.overviewEmptyIcon === '1') return;
        var raw = (cell.textContent || '').trim();
        if (!raw) return;
        var wrap = document.createElement('div');
        wrap.className = 'empty-state';
        var img = document.createElement('img');
        img.className = EMPTY_ICON_CLASS;
        img.setAttribute('src', EMPTY_ICON_SRC);
        img.setAttribute('alt', '');
        wrap.appendChild(img);
        var span = document.createElement('span');
        span.textContent = raw;
        wrap.appendChild(span);
        cell.textContent = '';
        cell.appendChild(wrap);
        cell.dataset.overviewEmptyIcon = '1';
        cell.classList.add('empty-cell--empty');
      }
    );

    /* ② 图表空态：<div class="overview-chart-empty"><b>标题</b><span>说明</span></div> */
    Array.prototype.forEach.call(
      root.querySelectorAll('.overview-chart-empty'),
      function (box) {
        if (box.dataset.overviewEmptyIcon === '1') return;
        var title = box.querySelector('b');
        var desc = box.querySelector('span');
        var wrap = document.createElement('div');
        wrap.className = 'empty-state';
        var img = document.createElement('img');
        img.className = EMPTY_ICON_CLASS;
        img.setAttribute('src', EMPTY_ICON_SRC);
        img.setAttribute('alt', '');
        wrap.appendChild(img);
        /* 《空状态》§1.1 结构合同：文案节点使用 **一个 span**，不额外套 p / div，也不允许出现
           第二个文案节点。原实现把 <b>标题</b> 和 <span>说明</span> 一起塞进容器，渲染成两行，
           违反合同。
           用户 2026-11-05 裁决「合并」：把标题与说明拼成一句，用一个 span 承载，信息不丢失。
           拼接规则：标题以「。」结尾时直接接说明，否则用「，」连接；
           说明已以句末标点结尾时不再补「。」。 */
        var titleText = ((title ? title.textContent : '') || '').trim().replace(/[。.]$/, '');
        var descText = ((desc ? desc.textContent : '') || '').trim();
        var joined = titleText && descText ? titleText + '，' + descText : (titleText || descText);
        var text = document.createElement('span');
        text.textContent = joined;
        wrap.appendChild(text);
        box.textContent = '';
        box.appendChild(wrap);
        box.dataset.overviewEmptyIcon = '1';
      }
    );
  }

  /* -------------------------------------------------------------- 统一入口 */
  function enhance() {
    var root = document.querySelector(SCOPE);
    if (!root) return;

    var rangeSelect = root.querySelector('.overview-filter select.overview-range-select');
    if (rangeSelect) enhanceRangeSegmented(rangeSelect);

    Array.prototype.forEach.call(
      root.querySelectorAll('.overview-date-range input[type="date"]'),
      function (input, index) {
        var member = index === 0 ? 'start' : 'end';
        input.dataset.overviewDate = member;
        enhanceDateRange(input);
      }
    );

    var typeSelect = root.querySelector('.overview-filter label:nth-of-type(2) select');
    if (typeSelect) enhanceTypeSelect(typeSelect);

    /* 每页条数增强已交由 scripts/shared/list-enhance.js 统一处理
       （2026-11-04 起 ui.js 原生输出 SVG 箭头与分页结构，list-enhance 同时覆盖 .table-pagination select）。
       本层若再包一层会形成 .page-size > .overview-page-size > select 的重复嵌套与两套触发器。 */
    // enhancePageSize(...) 已停用

    enhanceStatistics(root);
    decorateEmptyStates(root);
    annotatePanelMeta();

    /* 分段控件选中态跟随 select（预设切换会整页重渲染，这里兜底同步） */
    Array.prototype.forEach.call(root.querySelectorAll('.overview-segmented'), function (group) {
      var label = group.parentElement;
      var select = label && label.querySelector('select');
      if (!select) return;
      Array.prototype.forEach.call(group.children, function (button) {
        button.setAttribute('aria-pressed', String(button.dataset.value === select.value));
      });
    });
  }

  function bindGlobalDismiss() {
    if (window.__overviewMenuBound) return;
    window.__overviewMenuBound = true;
    document.addEventListener('click', function (event) {
      if (datePanel && !datePanel.contains(event.target)
          && !(datePanelCtx && datePanelCtx.input.contains(event.target))) {
        closeDatePanel(false);
      }
      if (!menu) return;
      if (menu.contains(event.target)) return;
      if (menuCtx && menuCtx.trigger && menuCtx.trigger.contains(event.target)) return;
      closeMenu(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (datePanel) closeDatePanel(true);
      if (menu) closeMenu(true);
    });
    window.addEventListener('resize', function () { closeDatePanel(false); closeMenu(false); });
    document.addEventListener('scroll', function (event) {
      if (datePanel && !datePanel.contains(event.target)) closeDatePanel(false);
      if (!menu) return;
      if (menu.contains(event.target)) return;
      closeMenu(false);
    }, true);
  }

  function start() {
    bindGlobalDismiss();
    enhance();
    var app = document.getElementById('app');
    if (!app || typeof MutationObserver === 'undefined') return;
    var scheduled = false;
    new MutationObserver(function () {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(function () {
        scheduled = false;
        enhance();
      });
    }).observe(app, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }

  window.__overviewEnhance = { enhance: enhance };
})();
