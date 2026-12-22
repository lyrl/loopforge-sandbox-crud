/* =============================================================================
   常规列表页 · 结构增强层（表现层专用，不改变业务语义）

   做三件事，全部只在 5 个常规列表页生效：
   1. 固定操作列：把表内最后一列“操作”拆成 .table-frame > (.table-scroll + .actions-rail)
      兄弟结构，横向滚动只发生在 .table-scroll，操作轨道恒在右侧且不再压住数据列；
      轨道宽度按当前渲染行的最大自然操作组合测量（16 + 内容宽 + 24），无溢出时隐藏左侧渐隐。
   2. 下拉控件：原生 <select> 只保留为取值与事件源（display:none），在其位置放一个符合
      设计系统的触发器 + 菜单；选中后写回 select.value 并派发原生 change，
      原有 onchange / 状态更新 / 重渲染链路完全不变。
   3. 行状态同步：分页隐藏行、Hover 行与操作轨道逐行对齐。

   约束：不修改任何 scripts/modules/*.js、不改变路由、字段、请求、状态与事件绑定。
   ============================================================================= */
(function () {
  'use strict';
  if (window.__kjListEnhance) return;
  window.__kjListEnhance = true;

  var FADE = 8;

  /* ---------- 页面识别 ---------- */
  function isListRoot(root) {
    if (!root || !root.classList || !root.classList.contains('eval-page')) return false;
    if (!root.querySelector(':scope > .query-search-box')) return false;
    return Boolean(root.querySelector('.eval-table'));
  }

  function listRoots() {
    return Array.prototype.filter.call(document.querySelectorAll('.eval-page'), isListRoot);
  }

  /* ---------- 1. 固定操作轨道 ---------- */
  function buildRail(table) {
    if (table.dataset.kjRail === 'done') return false;
    var scroll = table.closest('.table-scroll');
    if (!scroll || !scroll.parentElement) return false;
    if (scroll.parentElement.classList.contains('table-frame')) {
      table.dataset.kjRail = 'done';
      return false;
    }
    var head = table.tHead && table.tHead.rows[0];
    var body = table.tBodies && table.tBodies[0];
    if (!head || !body) return false;

    var headCells = Array.prototype.slice.call(head.cells);
    var actionIndex = -1;
    for (var i = 0; i < headCells.length; i += 1) {
      if (headCells[i].textContent.trim() === '操作') { actionIndex = i; break; }
    }
    if (actionIndex < 0) return false;

    var rows = Array.prototype.slice.call(body.rows);
    var frame = document.createElement('div');
    frame.className = 'table-frame';
    scroll.parentNode.insertBefore(frame, scroll);
    frame.appendChild(scroll);

    var rail = document.createElement('div');
    rail.className = 'actions-rail';
    var railHead = document.createElement('div');
    railHead.className = 'actions-rail__header';
    railHead.textContent = headCells[actionIndex].textContent.trim() || '操作';
    rail.appendChild(railHead);

    rows.forEach(function (row, index) {
      var railRow = document.createElement('div');
      railRow.className = 'actions-rail__row action-row';
      railRow.dataset.kjRow = String(index);
      /* 空态行（整行只有一个跨列 td.empty-cell）必须登记为 actions-rail-empty。
         《空状态》§4 L4：「固定操作列必须提供同高占位行（actions-rail-empty），
         保持表头、行和底线几何一致。」此前只做到了「同高」，缺这个可定位的类名。 */
      if (row.cells.length === 1 && row.cells[0].classList.contains('empty-cell')) {
        railRow.classList.add('actions-rail-empty');
      }
      var content = document.createElement('div');
      content.className = 'actions-content';
      var cell = row.cells[actionIndex];
      if (cell) {
        content.innerHTML = cell.innerHTML;
        /* 迁移到轨道后不再使用表格内的按钮类（其 margin/配色只适用于单元格），
           标签与点击处理保持不变 */
        Array.prototype.forEach.call(content.querySelectorAll('button, a'), function (node) {
          var danger = node.classList.contains('danger-link');
          node.classList.remove('table-action-link');
          node.classList.remove('danger-link');
          node.classList.remove('link');
          node.classList.add('action-button');
          if (danger) node.classList.add('action-button--danger');
        });
        /* 空态行只有一个 colspan 单元格，此时 actionIndex 取不到，不会被误删 */
        if (row.cells.length > 1) cell.remove();
      }
      applyMoreActions(content);
      railRow.appendChild(content);
      row.dataset.kjRow = String(index);
      rail.appendChild(railRow);
    });

    if (headCells[actionIndex].parentNode) headCells[actionIndex].remove();
    /* 空态行按原列数生成 colspan；移除操作列后同步减一，保持列数语义正确 */
    Array.prototype.forEach.call(table.querySelectorAll('td[colspan], th[colspan]'), function (cell) {
      var span = parseInt(cell.getAttribute('colspan'), 10);
      if (span > 1) cell.setAttribute('colspan', String(span - 1));
    });
    table.classList.remove('table-fixed-action');
    frame.appendChild(rail);
    table.dataset.kjRail = 'done';
    return true;
  }

  function measureRail(frame) {
    var rail = frame.querySelector('.actions-rail');
    if (!rail) return;
    var widest = 0;
    Array.prototype.forEach.call(rail.querySelectorAll('.actions-content'), function (node) {
      var width = node.getBoundingClientRect().width;
      if (width > widest) widest = width;
    });
    if (widest < 24) widest = 24;
    var current = frame.style.getPropertyValue('--actions-content-width');
    if (current !== widest + 'px') frame.style.setProperty('--actions-content-width', widest + 'px');
  }

  function syncRows(frame) {
    var rows = frame.querySelectorAll('.table-scroll tbody tr');
    var railRows = frame.querySelectorAll('.actions-rail__row');
    var lastVisibleRow = null;
    var lastVisibleRail = null;

    Array.prototype.forEach.call(rows, function (row, index) {
      var railRow = railRows[index];
      if (!railRow) return;
      railRow.hidden = Boolean(row.hidden);
      if (row.hidden) return;
      lastVisibleRow = row;
      lastVisibleRail = railRow;
      var height = row.getBoundingClientRect().height;
      if (height > 0 && railRow.style.height !== height + 'px') railRow.style.height = height + 'px';
    });

    /* 分页把后续行 hidden 之后，最后一个可见行不是 :last-child，
       它的下边框会与表格外框的下边框叠加成 2px（表格与分页之间出现粗线）。
       这里按“当前实际渲染的最后一行”标记，由样式撤掉该行的下边框。 */
    Array.prototype.forEach.call(rows, function (row) {
      row.classList.toggle('is-last-visible', row === lastVisibleRow);
    });
    Array.prototype.forEach.call(railRows, function (railRow) {
      railRow.classList.toggle('is-last-visible', railRow === lastVisibleRail);
    });
  }

  function syncOverflow(frame) {
    var scroll = frame.querySelector('.table-scroll');
    var rail = frame.querySelector('.actions-rail');
    if (!scroll || !rail) return;
    rail.classList.toggle('has-horizontal-overflow', scroll.scrollWidth > scroll.clientWidth + 1);
  }

  function bindScrollbar(frame) {
    var scroll = frame.querySelector('.table-scroll');
    if (!scroll || scroll.dataset.kjScrollbar === '1') return;
    scroll.dataset.kjScrollbar = '1';
    var timer = null;
    scroll.addEventListener('scroll', function () {
      scroll.classList.add('is-scrolling');
      window.clearTimeout(timer);
      timer = window.setTimeout(function () { scroll.classList.remove('is-scrolling'); }, 800);
    });
  }

  function bindHover(frame) {
    if (frame.dataset.kjHover === '1') return;
    frame.dataset.kjHover = '1';
    var rows = Array.prototype.slice.call(frame.querySelectorAll('.table-scroll tbody tr'));
    var railRows = Array.prototype.slice.call(frame.querySelectorAll('.actions-rail__row'));
    function set(index, on) {
      if (rows[index]) rows[index].classList.toggle('is-hover', on);
      if (railRows[index]) railRows[index].classList.toggle('is-hover', on);
    }
    rows.forEach(function (row, index) {
      row.addEventListener('mouseenter', function () { set(index, true); });
      row.addEventListener('mouseleave', function () { set(index, false); });
    });
    railRows.forEach(function (railRow, index) {
      railRow.addEventListener('mouseenter', function () { set(index, true); });
      railRow.addEventListener('mouseleave', function () { set(index, false); });
    });
  }

  function observeFrame(frame) {
    if (frame.dataset.kjObserved === '1') return;
    frame.dataset.kjObserved = '1';
    var refresh = function () {
      window.requestAnimationFrame(function () {
        measureRail(frame);
        syncRows(frame);
        syncOverflow(frame);
      });
    };
    if (window.ResizeObserver) {
      var observer = new ResizeObserver(refresh);
      observer.observe(frame);
      var scroll = frame.querySelector('.table-scroll');
      if (scroll) observer.observe(scroll);
    }
    refresh();
  }

  /* 分页把后续行 hidden 之后，最后一个可见行不再等于 :last-child，
     它的下边框会与表格外框下边框叠加成 2px。这里按当前实际渲染行标记。 */
  function markLastVisibleRow(table) {
    var rows = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
    var last = null;
    rows.forEach(function (row) {
      row.classList.remove('is-last-visible');
      if (!row.hidden) last = row;
    });
    if (last) last.classList.add('is-last-visible');
  }

  /* 空态行被表格语义增强误当成“名称列”，文案被包成了详情链接（整行空态可点进详情）。
     空状态只是文案，不应带链接语义与跳转，这里还原为纯文本。 */
  function cleanEmptyCells(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.table td.empty-cell'), function (cell) {
      var link = cell.querySelector('.table-primary-link');
      if (link) cell.textContent = link.textContent;
    });
  }

  function enhanceTables(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.eval-table'), function (table) {
      if (buildRail(table)) {
        var frame = table.closest('.table-frame');
        if (frame) {
          measureRail(frame);
          syncRows(frame);
          syncOverflow(frame);
          bindHover(frame);
          bindScrollbar(frame);
          observeFrame(frame);
        }
        return;
      }
      var existing = table.closest('.table-frame');
      if (existing) {
        Array.prototype.forEach.call(existing.querySelectorAll('.actions-content'), applyMoreActions);
        measureRail(existing);
        syncRows(existing);
        syncOverflow(existing);
        observeFrame(existing);
      }
    });
  }

  /* ---------- 2. 下拉控件（原生 select 仅作取值/事件源） ---------- */
  var menu = null;
  var menuCtx = null;
  var activeIndex = -1;

  function currentText(select) {
    var option = select.options[select.selectedIndex];
    return option ? option.text : '';
  }

  function setActive(index) {
    if (!menu) return;
    var items = menu.children;
    if (!items.length) return;
    activeIndex = (index + items.length) % items.length;
    Array.prototype.forEach.call(items, function (item, itemIndex) {
      item.classList.toggle('is-active', itemIndex === activeIndex);
    });
    var active = items[activeIndex];
    if (active && document.activeElement && menu.contains(document.activeElement)) active.focus({ preventScroll: true });
  }

  function closeMenu(refocus) {
    if (!menu) return;
    var ctx = menuCtx;
    menu.remove();
    menu = null;
    menuCtx = null;
    activeIndex = -1;
    if (ctx) {
      ctx.trigger.setAttribute('aria-expanded', 'false');
      if (refocus && document.contains(ctx.trigger)) ctx.trigger.focus();
    }
  }

  function commit(index) {
    var ctx = menuCtx;
    if (!ctx) return;
    var select = ctx.select;
    var label = ctx.label;
    var option = select.options[index];
    closeMenu(true);
    if (!option) return;
    select.value = option.value;
    if (label) label.textContent = option.text;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /* 菜单定位：等宽对齐触发器，距触发器恒为 4px；下方空间不足时向上翻转 */
  /* 菜单与触发器等宽（B6 §3.6「默认等宽」）。 */
  function placeMenu() {
    if (!menu || !menuCtx) return;
    var rect = menuCtx.trigger.getBoundingClientRect();
    menu.style.left = Math.round(rect.left) + 'px';
    menu.style.width = Math.round(rect.width) + 'px';
    var triggerRect = menuCtx.trigger.getBoundingClientRect();
    var menuHeight = menu.getBoundingClientRect().height;
    var below = window.innerHeight - triggerRect.bottom - 4;
    menu.style.top = (below >= menuHeight
      ? triggerRect.bottom + 4
      : Math.max(8, triggerRect.top - 4 - menuHeight)) + 'px';
  }

  function openMenu(select, trigger, label) {
    closeMenu(false);
    var rect = trigger.getBoundingClientRect();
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
      item.tabIndex = -1;
      item.addEventListener('mouseenter', function () { setActive(index); });
      item.addEventListener('mousedown', function (event) { event.preventDefault(); });
      item.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        commit(index);
      });
      menu.appendChild(item);
    });
    root.appendChild(menu);
    menuCtx = { select: select, trigger: trigger, label: label };
    placeMenu();
    setActive(select.selectedIndex);
    var current = menu.children[select.selectedIndex];
    if (current) current.focus({ preventScroll: true });
    trigger.setAttribute('aria-expanded', 'true');
  }

  function enhanceSelect(select) {
    if (select.dataset.kjSelect === 'done') return;
    var parent = select.parentElement;
    if (!parent) return;
    if (!select.closest('.query-search-box') && !select.closest('.table-pagination') && !select.closest('.health-object-pagination')) return;

    select.dataset.kjSelect = 'done';
    /* 模板唯一类名词汇：筛选组为 filter-unit + filter-select-trigger，
       每页条数为 page-size + page-size__trigger（常规列表页参考实现）。 */
    var isPageSize = Boolean(select.closest('.page-size-select, .health-object-pagination'));
    var wrapper = document.createElement('span');
    wrapper.className = isPageSize ? 'page-size' : 'filter-unit';
    parent.insertBefore(wrapper, select);
    wrapper.appendChild(select);
    select.style.display = 'none';
    select.setAttribute('aria-hidden', 'true');
    select.tabIndex = -1;

    var trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = isPageSize ? 'page-size__trigger' : 'filter-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    var label = document.createElement('span');
    label.className = 'trigger-label';
    label.textContent = currentText(select);

    var arrow = document.createElement('span');
    arrow.className = isPageSize ? 'page-size__arrow' : 'filter-select-trigger__arrow';
    arrow.setAttribute('aria-hidden', 'true');

    trigger.appendChild(label);
    trigger.appendChild(arrow);
    wrapper.appendChild(trigger);

    trigger.addEventListener('mousedown', function (event) { event.preventDefault(); });
    trigger.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (menu && menuCtx && menuCtx.trigger === trigger) { closeMenu(true); return; }
      openMenu(select, trigger, label);
    });
    trigger.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
        if (menu && menuCtx && menuCtx.trigger === trigger) return;
        event.preventDefault();
        openMenu(select, trigger, label);
      }
    });
  }

  function enhanceSelects(root) {
    /* 2026-11-04：健康度任务的对象选择器分页（.health-object-pagination）也使用同一套
       自定义触发器 + 顶层浮层，与列表页/表单页共用同一个组件实现，
       不另写第二套（《分页与列表浮层》§2 L19：不得使用浏览器原生 <select> 弹层）。 */
    Array.prototype.forEach.call(root.querySelectorAll('.query-search-box select, .table-pagination select, .health-object-pagination select'), function (select) {
      enhanceSelect(select);
    });
  }

  document.addEventListener('keydown', function (event) {
    if (!menu) return;
    var count = menu.children.length;
    if (event.key === 'Escape') { event.preventDefault(); closeMenu(true); return; }
    if (event.key === 'Tab') { closeMenu(false); return; }
    if (!count) return;
    if (event.key === 'ArrowDown') { event.preventDefault(); setActive(activeIndex + 1); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setActive(activeIndex - 1); }
    else if (event.key === 'Home') { event.preventDefault(); setActive(0); }
    else if (event.key === 'End') { event.preventDefault(); setActive(count - 1); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); commit(activeIndex); }
  }, true);

  document.addEventListener('mousedown', function (event) {
    if (!menu) return;
    if (menu.contains(event.target)) return;
    if (menuCtx && menuCtx.trigger.contains(event.target)) return;
    closeMenu(false);
  }, true);

  /* 表头筛选弹层：合同要求点击外部、Escape 关闭（分页与列表浮层 §4.1）。
     原脚本只处理了「点击另一个触发器」，这里补全关闭路径，不改筛选/重置提交逻辑。 */
  function closeHeaderFilters(refocus) {
    Array.prototype.forEach.call(document.querySelectorAll('.task-filter-popover.is-open'), function (panel) {
      panel.classList.remove('is-open');
      var trigger = panel.parentElement && panel.parentElement.querySelector('.task-filter-trigger');
      if (!trigger) return;
      trigger.setAttribute('aria-expanded', 'false');
      if (refocus) trigger.focus();
    });
  }

  document.addEventListener('click', function (event) {
    if (event.target.closest && event.target.closest('.task-header-filter')) return;
    closeHeaderFilters(false);
  }, true);

  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    closeHeaderFilters(true);
  }, true);

  window.addEventListener('resize', function () { placeMenu(); });
  window.addEventListener('scroll', function (event) {
    if (!menu || (event.target && menu.contains(event.target))) return;
    var rect = menuCtx.trigger.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) closeMenu(false);
    else placeMenu();
  }, true);

  /* ---------- 2.5 表头筛选图标：替换为内联 SVG（基础交互规则 §6；组件索引；参考实现） ---------- */
  function enhanceHeaderFilterIcons(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.task-filter-trigger i'), function (icon) {
      if (icon.dataset.kjIcon === '1') return;
      icon.dataset.kjIcon = '1';
      icon.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'
        + '<path d="M4 6h16M7 12h10M10 18h4" /></svg>';
    });
  }

  /* ---------- 3. 分页箭头：替换为完整 SVG 图标（分页与列表浮层 §1） ---------- */
  /* 分页与列表浮层 §1：「上一页/下一页使用完整 SVG 或项目图标组件，不使用字符箭头」。
     本函数原先只在列表页根上调用；详情页（dataset/metric/report/trace/task-detail）
     同样是 .table-pagination .page-arrow 结构，故一并复用，不写第二套实现。 */
  function enhanceArrows(root) {
    /* ⚠ 必须按「每个分页器」分组判定上/下一页，不能在整个 root 上按全局 index 判断。
       2026-11-04 踩到：任务详情页三块合并到一页后，同一 root 下同时存在
       「运行记录」和「版本记录」两个分页器 → arrows 共 4 颗，
       旧写法 `index === arrows.length - 1` 只把整个 root 的最后一颗当下一页，
       运行记录的「下一页」被错判成上一页，渲染成左箭头（用户截图指出「页码不符合规范」）。
       规范：分页与列表浮层.md:16「上一页/下一页使用完整 SVG，不使用字符箭头」——
       方向画错等于两个都是「上一页」，属实现错误。 */
    var pagers = root.querySelectorAll('.table-pagination');
    Array.prototype.forEach.call(pagers, function (pager) {
      var arrows = pager.querySelectorAll('.page-arrow');
      Array.prototype.forEach.call(arrows, function (button, index) {
        if (button.dataset.kjArrow === '1') return;
        button.dataset.kjArrow = '1';
        var next = index === arrows.length - 1;
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'
          + (next ? 'M9 18l6-6-6-6' : 'M15 18l-6-6 6-6')
          + '" /></svg>';
      });
    });
  }

  /* ---------- 4. 省略承载（常规列表页 §7；Tooltip §1.1） ---------- */
  function prepareEllipsis(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.dataset-description-cell, .metric-description-cell'), function (cell) {
      if (cell.querySelector('.cell-ellipsis')) return;
      var text = cell.textContent.trim();
      if (!text) return;
      cell.textContent = '';
      var span = document.createElement('span');
      span.className = 'cell-ellipsis';
      span.textContent = text;
      cell.appendChild(span);
      cell.removeAttribute('title');
    });
    Array.prototype.forEach.call(root.querySelectorAll('.table-primary-link'), function (link) {
      link.removeAttribute('title');
    });
    Array.prototype.forEach.call(root.querySelectorAll('.table td[title]'), function (cell) {
      if (cell.querySelector('.table-primary-link')) cell.removeAttribute('title');
    });
  }

  /* ---------- 5. 空状态（空状态 §1.1 / §3） ---------- */
  function enhanceEmptyState(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.table td.empty-cell'), function (cell) {
      if (cell.dataset.kjEmpty === '1') return;
      cell.dataset.kjEmpty = '1';
      var text = cell.textContent.trim();
      cell.textContent = '';
      cell.classList.add('empty-cell--empty');
      var wrap = document.createElement('div');
      wrap.className = 'empty-state';
      var icon = document.createElement('img');
      icon.className = 'empty-icon';
      icon.setAttribute('alt', '');
      icon.src = './assets/images/empty-state.png';
      var label = document.createElement('span');
      label.textContent = text;
      wrap.appendChild(icon);
      wrap.appendChild(label);
      cell.appendChild(wrap);
    });
  }

  /* ---------- 6. 省略目标的可聚焦性（Tooltip §1.1：tabindex 只加在实际省略的节点） ---------- */
  function syncEllipsisTargets(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.cell-ellipsis'), function (span) {
      span.tabIndex = span.scrollWidth > span.clientWidth + 1 ? 0 : -1;
    });
  }

  /* ---------- 7. 溢出提示（Tooltip §2-§4，移植参考实现） ---------- */
  var tooltip = null;
  var tooltipContent = null;
  var tooltipTimer = 0;

  function ensureTooltip() {
    if (tooltip) return;
    tooltip = document.createElement('div');
    tooltip.className = 'dataset-overflow-tooltip';
    tooltip.id = 'overflow-tooltip';
    tooltip.setAttribute('role', 'tooltip');
    tooltipContent = document.createElement('div');
    tooltipContent.className = 'dataset-overflow-tooltip__content';
    tooltip.appendChild(tooltipContent);
    document.body.appendChild(tooltip);
    tooltip.addEventListener('mouseenter', function () { window.clearTimeout(tooltipTimer); });
    tooltip.addEventListener('mouseleave', scheduleTooltipHide);
    tooltip.addEventListener('click', function (event) { event.stopPropagation(); });
    document.addEventListener('click', hideTooltip);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape') hideTooltip(); });
    window.addEventListener('scroll', hideTooltip, { passive: true });
  }

  function hideTooltip() {
    if (!tooltip) return;
    window.clearTimeout(tooltipTimer);
    tooltip.classList.remove('is-open');
  }

  function scheduleTooltipHide() {
    window.clearTimeout(tooltipTimer);
    tooltipTimer = window.setTimeout(hideTooltip, 80);
  }

  function showTooltip(trigger) {
    ensureTooltip();
    if (trigger.scrollWidth <= trigger.clientWidth + 1) return;
    window.clearTimeout(tooltipTimer);
    tooltipContent.textContent = trigger.dataset.fullValue || trigger.textContent.trim();
    tooltip.style.visibility = 'hidden';
    tooltip.classList.add('is-open');
    var triggerRect = trigger.getBoundingClientRect();
    var tooltipRect = tooltip.getBoundingClientRect();
    var inset = 12;
    var left = Math.min(
      Math.max(inset, triggerRect.left),
      Math.max(inset, window.innerWidth - tooltipRect.width - inset)
    );
    var top = triggerRect.bottom + 6;
    if (top + tooltipRect.height > window.innerHeight - inset) {
      top = Math.max(inset, triggerRect.top - tooltipRect.height - 6);
    }
    tooltip.style.left = left + 'px';
    tooltip.style.top = top + 'px';
    tooltip.style.visibility = 'visible';
  }

  function tooltipTriggerOf(node) {
    if (!node || !node.closest) return null;
    var el = node.closest('.table-primary-link, .cell-ellipsis');
    if (!el) return null;
    var root = el.closest('.eval-page');
    return root && isListRoot(root) ? el : null;
  }

  document.addEventListener('mouseover', function (event) {
    var trigger = tooltipTriggerOf(event.target);
    if (trigger) showTooltip(trigger);
  }, true);
  document.addEventListener('mouseout', function (event) {
    if (tooltipTriggerOf(event.target)) scheduleTooltipHide();
  }, true);
  document.addEventListener('focusin', function (event) {
    var trigger = tooltipTriggerOf(event.target);
    if (trigger) showTooltip(trigger);
  }, true);
  document.addEventListener('focusout', function () { hideTooltip(); }, true);

  /* ---------- 8. 可见操作 >3：前两个 + ··· 与更多菜单（表格与固定操作列 §3） ---------- */
  var moreMenu = null;
  var moreCtx = null;

  function closeMoreMenu() {
    if (!moreMenu) return;
    moreMenu.remove();
    moreMenu = null;
    moreCtx = null;
  }

  function openMoreMenu(trigger, items) {
    closeMoreMenu();
    var root = trigger.closest('.eval-page');
    if (!root) return;
    moreMenu = document.createElement('div');
    moreMenu.className = 'more-menu';
    moreMenu.setAttribute('role', 'menu');
    items.forEach(function (node) { moreMenu.appendChild(node); });
    root.appendChild(moreMenu);
    var rect = trigger.getBoundingClientRect();
    var menuRect = moreMenu.getBoundingClientRect();
    moreMenu.style.left = Math.round(Math.min(rect.left, window.innerWidth - menuRect.width - 12)) + 'px';
    moreMenu.style.top = Math.round(Math.min(rect.bottom + 4, window.innerHeight - menuRect.height - 12)) + 'px';
    moreCtx = { trigger: trigger };
  }

  function applyMoreActions(content) {
    if (!content || content.querySelector('.more-trigger')) return;
    var actions = Array.prototype.slice.call(content.children);
    if (actions.length <= 3) return;
    var rest = actions.slice(2);
    rest.forEach(function (node) { node.remove(); });
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'more-trigger';
    more.setAttribute('aria-label', '更多操作');
    more.textContent = '\u00b7\u00b7\u00b7';
    more.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (moreMenu && moreCtx && moreCtx.trigger === more) { closeMoreMenu(); return; }
      openMoreMenu(more, rest);
    });
    content.appendChild(more);
  }

  document.addEventListener('click', function (event) {
    if (!moreMenu) return;
    if (moreMenu.contains(event.target)) return;
    if (moreCtx && moreCtx.trigger.contains(event.target)) return;
    closeMoreMenu();
  }, true);
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeMoreMenu();
  }, true);
  window.addEventListener('scroll', closeMoreMenu, true);

  /* ---------- 8.5 独立详情页：末条可见行标记（A1-C29） ----------
     A1-C29 第 2 条要求「最后一行」按当前实际渲染的可见行判定、禁止 :last-child。
     详情页没有分页与操作轨道，增强层此前只认列表页根，因此这些表拿不到 is-last-visible。
     这里补一个只认四个详情页根的分支：给每张表最后一条可见行打类，
     由 styles/detail-standard.css 撤掉该行下边线（底边线只由 .table-scroll 外框提供）。
     只改类名，不动内容、事件与业务状态。 */
  var DETAIL_ROOTS = ['dataset-detail-page', 'metric-detail-page', 'report-detail-page', 'trace-source-detail-page', 'agentloop-task-detail-page'];

  function isDetailRoot(root) {
    if (!root || !root.classList || !root.classList.contains('eval-page')) return false;
    for (var i = 0; i < DETAIL_ROOTS.length; i += 1) {
      if (root.classList.contains(DETAIL_ROOTS[i])) return true;
    }
    return false;
  }

  function detailRoots() {
    return Array.prototype.filter.call(document.querySelectorAll('.eval-page'), isDetailRoot);
  }

  /* 概览页 / 表单页不在 isListRoot 的判定里（它们没有 .query-search-box 顶部筛选行，
     或表格不是 .eval-table），因此这些页面的分页每页条数 select 一直没被接管，
     导致原生 select 的四个选项全部平铺在分页条里。
     《按钮与表单控件》§2 明文「禁止使用浏览器原生 <select> 弹层作为正式页面交付」，
     故把它们纳入：只要页面里有 .table-pagination，就接管其中的 select。 */
  function isPagerRoot(root) {
    if (!root || !root.classList || !root.classList.contains('eval-page')) return false;
    if (isListRoot(root) || isDetailRoot(root)) return false; /* 已由各自分支处理 */
    /* 2026-11-04：健康度任务页的对象选择器分页（.health-object-pagination）也用同一套
       自定义触发器 + 浮层，与列表页/详情页/概览页/表单页共用一份实现。 */
    return Boolean(root.querySelector('.table-pagination select, .health-object-pagination select'));
  }

  function pagerRoots() {
    return Array.prototype.filter.call(document.querySelectorAll('.eval-page'), isPagerRoot);
  }

  function markDetailLastVisibleRow(table) {
    var rows = Array.prototype.slice.call(table.querySelectorAll('tbody tr'));
    var last = null;
    rows.forEach(function (row) {
      row.classList.remove('is-last-visible');
      if (!row.hidden) last = row;
    });
    if (last) last.classList.add('is-last-visible');
  }

  function markDetailVisibleRows(root) {
    Array.prototype.forEach.call(root.querySelectorAll('table.table'), markDetailLastVisibleRow);
  }

  /* ---------- 9. 渲染后统一执行 ---------- */
  var scheduled = false;
  function enhanceAll() {
    if (menuCtx && (!document.contains(menuCtx.select) || !document.contains(menuCtx.trigger))) closeMenu(false);
    detailRoots().forEach(function (root) {
      markDetailVisibleRows(root);
      enhanceArrows(root);
      /* 每页条数：按钮与表单控件.md §2「禁止使用浏览器原生 <select> 弹层作为正式页面交付；
         触发器、Chevron、菜单和选项必须使用同一套自定义实现」。
         enhanceSelect 的守卫是「在 .query-search-box 或 .table-pagination 内」，
         详情页分页正是后者，因此直接复用同一份实现，不写第二套。 */
      enhanceSelects(root);
    });
    pagerRoots().forEach(function (root) {
      /* 概览页 / 表单页：只接管分页里的 select 与箭头，不碰其它结构 */
      enhanceSelects(root);
      enhanceArrows(root);
    });
    listRoots().forEach(function (root) {
      enhanceSelects(root);
      prepareEllipsis(root);
      enhanceEmptyState(root);
      enhanceTables(root);
      Array.prototype.forEach.call(root.querySelectorAll('.eval-table'), markLastVisibleRow);
      cleanEmptyCells(root);
      enhanceArrows(root);
      enhanceHeaderFilterIcons(root);
      syncEllipsisTargets(root);
    });
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    /* 放到下一帧执行：增强层自身会改动 DOM，同步执行会与观察器互相触发；
       rAF 合并后只跑一次，页面重渲染到增强完成之间最多一帧。 */
    window.requestAnimationFrame(function () {
      scheduled = false;
      enhanceAll();
    });
  }

  /* 渲染链路：enhanceTablePagination 是 render() 里同步调用的最后一步表格处理，
     在其后同步增强一次，可让首次绘制前就完成结构迁移（不闪旧结构）。
     后续分页/筛选引起的局部更新仍由 MutationObserver + rAF 兜底。 */
  if (typeof window.enhanceTablePagination === 'function' && !window.enhanceTablePagination.__kjWrapped) {
    var originalPagination = window.enhanceTablePagination;
    var wrappedPagination = function () {
      var result = originalPagination.apply(this, arguments);
      try { enhanceAll(); } catch (error) { /* 增强失败不影响页面渲染 */ }
      return result;
    };
    wrappedPagination.__kjWrapped = true;
    window.enhanceTablePagination = wrappedPagination;
  }

  /* 与参考实现同名的集成测试钩子：重跑一次测量与结构同步 */
  window.syncStandardListMeasurements = function () {
    enhanceAll();
  };

  var app = document.getElementById('app');
  if (app && window.MutationObserver) {
    new MutationObserver(schedule).observe(app, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden'],
    });
  }
  document.addEventListener('DOMContentLoaded', function () { enhanceAll(); });
  if (document.readyState !== 'loading') enhanceAll();
})();
