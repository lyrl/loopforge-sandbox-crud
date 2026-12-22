function h(strings, ...values) {
  return strings.reduce((out, part, i) => out + part + (values[i] ?? ""), "");
}

/* ---------------------------------------------------------------------------
   全局提示（STD-COMP-GLOBAL-NOTICE）
   ---------------------------------------------------------------------------
   形态依据双证据：
     · 黄金模板 01-golden-template/screenshots/全局提示示例.png
       —— 白底卡片 + 左侧实心圆形状态图标（图标内为白色字形）+ 深色文字 + 投影；
          六种语义图标色实测：info/question rgb(54,94,223)、success rgb(48,189,130)、
          warning rgb(255,181,31)、error rgb(233,76,53)。
     · CASE-001 `.toast`（05-case-evidence/…/训推后端.html:1167-1191）
       —— 几何与排版取该实现：top 36px、高 32px、字号 12px、内边距 0 12px、
          gap 8px、白底、1px 边框 #E3E6EB、投影 0 4px 14px rgba(29,33,41,.12)。
     · 线上平台实测（用户 2026-11-05 提供截图）：同为白底圆角卡片 + 橙色实心感叹号，
       警告色 rgb(255,181,33)，与黄金模板一致。

   A3-C14 已登记「CASE 只覆盖 Success/Error，Info/Warning/Loading 缺实现」，
   故此处在实现层面补齐 info / success / warning / error 四类（help 与 loading 未被业务调用）。

   ⚠ 圆角取值：CASE 与线上均为 4px；而 A3-EV-019 记「普通矩形圆角引用 STD-RADIUS-GLOBAL=0px」。
     该处按「线上优先」取 4px，冲突登记待回写。 */
const TOAST_ICONS = {
  info: '<svg class="toast__icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"></circle><rect x="7.15" y="7" width="1.7" height="4.6" rx="0.85" fill="#fff"></rect><circle cx="8" cy="4.7" r="1.05" fill="#fff"></circle></svg>',
  success: '<svg class="toast__icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"></circle><path d="M4.9 8.3l2.1 2.1 4-4.4" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
  warning: '<svg class="toast__icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"></circle><rect x="7.15" y="3.9" width="1.7" height="5.1" rx="0.85" fill="#fff"></rect><circle cx="8" cy="11.3" r="1.05" fill="#fff"></circle></svg>',
  error: '<svg class="toast__icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7"></circle><rect x="7.15" y="3.9" width="1.7" height="5.1" rx="0.85" fill="#fff"></rect><circle cx="8" cy="11.3" r="1.05" fill="#fff"></circle></svg>'
};

/* 语义推断：74 处 showToast 调用不逐一改造，按文案关键词归类。
   显式第二参数可覆盖推断结果（showToast(text, 'error')）。 */
function inferToastType(text) {
  const t = String(text || '');
  if (/失败|错误|异常|出错|无法/.test(t)) return 'error';
  if (/不能|不可|请先|禁止|无效|不支持|无权|超出|已是最/.test(t)) return 'warning';
  if (/已|成功|完成|保存/.test(t)) return 'success';
  return 'info';
}

function showToast(text, type) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.innerHTML = '<span class="toast__body"></span>';
    document.body.appendChild(toast);
  }
  const kind = TOAST_ICONS[type] ? type : inferToastType(text);
  toast.className = "toast toast--" + kind;
  const body = toast.querySelector(".toast__body");
  if (body) {
    toast.innerHTML = TOAST_ICONS[kind] + '<span class="toast__body"></span>';
    toast.querySelector(".toast__body").textContent = text;
  } else {
    toast.textContent = text;
  }
  toast.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function toggleAdvancedSearch(button) {
  const box = button.closest(".query-search-box");
  box?.classList.toggle("expanded");
  button.textContent = box?.classList.contains("expanded") ? "收起⌃" : "高级搜索⌄";
}

function toggleSidebar() {
  document.querySelector(".app")?.classList.toggle("sidebar-collapsed");
}

function toggleWizardStep(step) {
  document.querySelectorAll(".wizard-step").forEach((node) => node.classList.toggle("active", node.dataset.step === step));
  document.querySelectorAll(".wizard-body").forEach((node) => node.hidden = node.dataset.step !== step);
  document.querySelector("[data-summary-step]").textContent = step;
  document.querySelector(".wizard-layout")?.setAttribute("data-current-step", step);
}

function metric(label, value, sub, cls = "") {
  return `<div class="eval-metric ${cls}"><span>${label}</span><b>${value}</b><em>${sub}</em></div>`;
}

function status(label, type = "info") {
  return `<span class="status ${type}">${label}</span>`;
}

function switchControl({ checked = false, onChange = "", onLabel = "启用", offLabel = "禁用", ariaLabel = "切换状态", disabled = false, locked = false } = {}) {
  const enabled = Boolean(checked);
  const click = disabled || locked ? "" : `onclick="${onChange}"`;
  const stateLabel = enabled ? onLabel : offLabel;
  return `<button class="status-switch ${enabled ? "is-on" : ""} ${locked ? "is-locked" : ""}" type="button" role="switch" aria-checked="${enabled}" aria-label="${ariaLabel}" ${disabled || locked ? 'aria-disabled="true" disabled' : click}><span class="status-switch-track"><i></i></span><span>${stateLabel}</span></button>`;
}

function progress(pct) {
  return `<div class="eval-progress"><span style="width:${pct}%"></span></div>`;
}

function filterBar(fields, action = "", options = {}) {
  const [primary, ...advanced] = fields;
  const hideAdvanced = Boolean(options.hideAdvanced);
  return `<div class="query-search-box">
    <div class="query-filter query-primary">
      <div class="query-fields">${primary || filterInput("搜索关键词", "请输入")}</div>
      <div class="query-search-actions">
        <button class="btn primary" onclick="showToast('已查询')">查询</button>
        <button class="btn" onclick="showToast('已重置')">重置</button>
        ${hideAdvanced ? "" : '<button class="link advanced-toggle" onclick="toggleAdvancedSearch(this)">高级搜索⌄</button>'}
      </div>
      <div class="query-actions">${action}</div>
    </div>
    ${hideAdvanced ? "" : `<div class="query-filter query-advanced">${advanced.join("")}</div>`}
  </div>`;
}

function filterInput(label, placeholder = "请输入") {
  return `<label class="query-field"><span>${label}</span><input placeholder="${placeholder}" /></label>`;
}

function filterSelect(label, value = "请选择") {
  const options = value.split(/\s*\/\s*/).filter(Boolean);
  return `<label class="query-field"><span>${label}</span><select>${options.map((item) => `<option>${item}</option>`).join("")}</select></label>`;
}

function filterDateRange(label) {
  return `<label class="query-field query-date"><span>${label}</span><input placeholder="请选择日期" /><em>-</em><input placeholder="请选择日期" /></label>`;
}

function select(label, width = "") {
  const parts = label.split("：");
  const prefix = parts.length > 1 ? `${parts[0]}：` : "";
  const value = parts.length > 1 ? parts.slice(1).join("：") : label;
  const shouldSplit = value.includes(" / ") && !/v\d/i.test(value);
  const options = shouldSplit ? value.split(/\s*\/\s*/).filter(Boolean).map((item) => `${prefix}${item}`) : [`${prefix}${value}`];
  return `<select class="select native-select ${width}" aria-label="${label}">${options.map((item) => `<option>${item}</option>`).join("")}</select>`;
}

function choiceSelect(label, current, width = "") {
  const parts = label.split("：");
  const prefix = parts.length > 1 ? `${parts[0]}：` : "";
  const value = parts.length > 1 ? parts.slice(1).join("：") : label;
  const shouldSplit = value.includes(" / ") && !/v\d/i.test(value);
  const options = shouldSplit ? value.split(/\s*\/\s*/).filter(Boolean).map((item) => `${prefix}${item}`) : [`${prefix}${value}`];
  return `<select class="select native-select ${width}" aria-label="${label}">${options.map((item) => `<option ${item === current ? "selected" : ""}>${item}</option>`).join("")}</select>`;
}

function search(placeholder) {
  return `<div class="input search"><input placeholder="${placeholder}" /><span>⌕</span></div>`;
}

function breadcrumb(title, parent = "", actions = "") {
  if (!parent) return "";
  const routes = {
    "任务管理": "tasks",
    "评测任务": "tasks",
    "评测报告": "reports",
    "评测对象": "objects",
    "评测指标": "metrics",
    "评测数据集": "datasets",
    "Trace执行轨迹": "trace-sources",
    "对比分析": "analysis-compare",
    "异常与复测": "bad-cases"
  };
  const parentRoute = routes[parent];
  /* 2026-11-05 用户指出「面包屑那块你自己看着对吗」。
     规范 独立详情页.md:62 原文：「文案固定格式『当前位置：父级页面名 | 当前页名』；
     分隔符用 <span class="breadcrumb-sep">|</span>，左右各 6px 边距」。
     改前三个问题：
       ① 模板里「当前位置： 」后面留了一个**多余空格**（`当前位置： `），
          与「父级名」之间实际间距变成 text 空格 + span 6px，比规范宽；
       ② 分隔符是裸 `<span>|</span>`，**没有 breadcrumb-sep 类**，不命中规范样式；
       ③ 分隔符后还有一个尾随空格（`</span> `），同样多出间距。
     → 去掉所有空格，分隔符改用规范类名，间距完全交给 CSS（左右各 6px）。 */
  const SEP = '<span class="breadcrumb-sep">|</span>';
  const parentNode = parentRoute
    ? `<button class="breadcrumb-link" onclick="setRoute('${parentRoute}')">${parent}</button>${SEP}`
    : parent ? `<span>${parent}</span>${SEP}` : "";
  return `<div class="page-breadcrumb${actions ? " has-actions" : ""}"><div class="breadcrumb-path">当前位置：${parentNode}${title}</div>${actions ? `<div class="breadcrumb-actions">${actions}</div>` : ""}</div>`;
}

// L-B20（2026-11-03）：独立详情页页头改为两段式「面包屑条 + 标题行」。
// 规范依据：03-页面模板/独立详情页.md:61「页头为**面包屑条 + 标题行**两段」；
//          :63「h1 14px/600、行高 20px；标题行外边距 18px 0 16px」；
//          :64「页面级操作与标题同行右对齐」；
//          contracts/detail-page.json:72-81 pageTitleContract。
// 白名单只列四个独立详情页：列表 / 表单 / 概览 / task-detail / task-edit 的输出保持原样。
const DETAIL_PAGE_ROUTES = {
  "dataset-detail": true,
  "metric-detail": true,
  "report-detail": true,
  "trace-source-detail": true,
  "task-detail": true
};

// L-B21（2026-11-03）：表单页编辑路由补页面标题行。
// 规范依据：03-页面模板/表单页.md:530「DOM 顺序 | 面包屑 → 页面标题 → 分区头 → 字段网格 → 底部操作区」；
//          :526「模板负责的部分（创建页与编辑页必须逐项相同）」；
//          :531「页头 | 盒模型与内边距 21px 24px 0；面包屑 12px、标题 14px / 600、外边距 18px 0 16px」；
//          05-验收/表单页验收清单.md:83「两页的页头盒模型与排版…逐项一致」。
// 原实现对 -edit 一律只输出面包屑，导致编辑页比创建页少一整行标题、面包屑与首个分区头间距为 0。
// 白名单只列两个表单编辑路由；-detail 继续走上面的详情页两段式；其余路由输出保持原样。
const FORM_EDIT_ROUTES = {
  "dataset-edit": true,
  "metric-edit": true,
  // 健康度任务编辑页是单页整页表单（非向导），同样必须有标题行（表单页.md §11 L530）
  "task-edit": true
};

function pageHead(title, action = "", parent = "", heading = "") {
  const route = location.hash.replace("#", "") || "overview";
  if (route === 'report-detail' && parent === '评测任务') parent = '评测报告';
  const isContextPage = /(?:-edit|-detail)$/.test(route);
  if (DETAIL_PAGE_ROUTES[route]) {
    const head = heading || title;
    const actions = action ? `<div class="detail-page-actions">${action}</div>` : "";
    return `${breadcrumb(title, parent)}<header class="detail-header"><h1 class="detail-page-title">${head}</h1>${actions}</header>`;
  }
  // 表单页编辑路由：与创建页同构，输出面包屑 + 标题行（表单页.md:530）。
  if (FORM_EDIT_ROUTES[route]) {
    return `${breadcrumb(title, parent)}<div class="page-head"><h2 class="page-title">${title}</h2><div class="head-actions"></div></div>`;
  }
  // Detail and edit pages use the breadcrumb as their only title row.
  if (isContextPage) return breadcrumb(title, parent, action);
  const actionStash = action ? `<div class="page-action-stash" aria-hidden="true">${action}</div>` : "";
  return `${breadcrumb(title, parent)}<div class="page-head"><h2 class="page-title">${title}</h2><div class="head-actions"></div></div>${actionStash}`;
}

function relocatePageActions() {
  const stash = document.querySelector(".page-action-stash");
  if (!stash) return;
  let controls = document.querySelector(".query-search-box");
  if (!controls) {
    controls = document.createElement("div");
    controls.className = "query-search-box action-only";
    controls.innerHTML = '<div class="query-filter query-primary"><div class="query-actions"></div></div>';
    document.querySelector(".page-head")?.insertAdjacentElement("afterend", controls);
  }
  const actions = controls.querySelector(".query-actions");
  if (actions) actions.insertAdjacentHTML("beforeend", stash.innerHTML);
  stash.remove();
}

function normalizeSectionHeadings() {
  // Headings distinguish sibling groups; a single group inherits its page, tab,
  // or wizard-step context and should not repeat that context as a section title.
  const scopes = document.querySelectorAll('.eval-page, .form-editor-body, .wizard-body');
  scopes.forEach((scope) => {
    // L-B20（2026-11-03）：独立详情页的分区头是模板强制结构，不参与「唯一分区去重」。
    // 规范：独立详情页.md:69「分区头：品牌色竖条 + 文字…」、:70「分区头到分区内容：16px」。
    // 原实现在详情页把唯一分区的头删掉，导致数据集详情的「数据预览」头消失。
    if (scope.classList && (
      scope.classList.contains('dataset-detail-page') ||
      scope.classList.contains('metric-detail-page') ||
      scope.classList.contains('report-detail-page') ||
      scope.classList.contains('trace-source-detail-page') ||
      scope.classList.contains('agentloop-task-detail-page')
    )) return;
    const sections = Array.from(scope.children).filter((child) => child.matches?.('.eval-section, .setting-section'));
    if (sections.length !== 1) return;
    sections[0].querySelector(':scope > .section-head')?.remove();
  });
}

function enhanceTableSemantics() {
  const primaryColumns = {
    "任务名称": "task-detail",
    "数据集名称": "dataset-detail",
    "指标名称": "metric-detail",
    "任务": "task-detail",
  };

  document.querySelectorAll(".eval-page table.table").forEach((table) => {
    const headers = [...table.querySelectorAll("thead th")].map((cell) => cell.textContent.trim());
    const primaryIndex = headers.findIndex((header) => primaryColumns[header]);
    const actionIndex = headers.findIndex((header) => /^(操作|处置|建议动作)$/.test(header));

    if (primaryIndex >= 0) {
      table.querySelectorAll("tbody tr").forEach((row) => {
        const cell = row.cells[primaryIndex];
        if (!cell) return;
        cell.classList.add("table-primary-cell");
        const existingLink = cell.querySelector("a, button");
        if (existingLink) {
          existingLink.classList.add("table-primary-link");
          return;
        }
        const text = cell.textContent.trim();
        if (!text) return;
        const route = primaryColumns[headers[primaryIndex]];
        cell.innerHTML = `<button class="table-primary-link" type="button" onclick="setRoute('${route}')" aria-label="查看 ${text} 详情">${cell.innerHTML}</button>`;
      });
    }

    if (actionIndex >= 0) {
      // 统一表格规范：操作列固定在最右侧，其余列由表格容器横向滚动。
      if (actionIndex !== headers.length - 1) {
        table.querySelectorAll("tr").forEach((row) => {
          const cell = row.children[actionIndex];
          if (cell) row.appendChild(cell);
        });
      }
      if (!table.parentElement?.classList.contains("table-scroll")) {
        const wrapper = document.createElement("div");
        wrapper.className = "table-scroll";
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }
      table.classList.add("table-fixed-action");
      table.querySelectorAll("tbody tr").forEach((row) => {
        const cell = row.cells[row.cells.length - 1];
        if (!cell) return;
        cell.classList.add("table-action-cell");
        cell.querySelectorAll("button, a").forEach((action) => action.classList.add("table-action-link"));
      });
    }
  });
}
function enhanceTablePagination() {
  document.querySelectorAll(".eval-page table.table").forEach((table, index) => {
    if (table.dataset.paginationReady || table.dataset.noPagination === "true") return;
    const rows = [...table.querySelectorAll("tbody tr")];
    if (!rows.length) return;
    if (!table.parentElement?.classList.contains("table-scroll")) {
      const wrapper = document.createElement("div");
      wrapper.className = "table-scroll";
      table.parentNode.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    }
    const id = `eval-table-${index}`;
    table.dataset.tableId = id;
    table.dataset.page = "1";
    table.dataset.pageSize = "10";
    table.dataset.paginationReady = "true";
    const pager = document.createElement("div");
    pager.className = "table-pagination";
    pager.dataset.forTable = id;
    table.parentElement.insertAdjacentElement("afterend", pager);
    updateTablePagination(id);
  });
}

function updateTablePagination(id) {
  const table = document.querySelector(`table[data-table-id="${id}"]`);
  const pager = document.querySelector(`.table-pagination[data-for-table="${id}"]`);
  if (!table || !pager) return;
  const rows = [...table.querySelectorAll("tbody tr")];
  const renderedTotal = rows.length;
  const total = Number(table.dataset.total || renderedTotal);
  const previewOnly = table.dataset.previewOnly === "true";
  const fixedPageSize = Number(table.dataset.fixedPageSize || 0);
  const pageSize = fixedPageSize || Number(table.dataset.pageSize || 10);
  const maxPage = previewOnly ? 1 : Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Number(table.dataset.page || 1)), maxPage);
  table.dataset.page = String(page);
  rows.forEach((row, index) => {
    row.hidden = index < (page - 1) * pageSize || index >= page * pageSize;
  });
  const pages = Array.from({ length: Math.min(maxPage, 5) }, (_, i) => i + 1);
  const previewTip = previewOnly && total > renderedTotal ? '<span class="table-preview-note">当前展示代表性数据</span>' : '';

  // L-B25（2026-11-04）：分页结构四层统一，对齐线上真实平台（ek-keenrag /vector 实测）。
  //
  // 依据《分页与列表浮层》：
  //   §1 L10「左侧显示总数；右侧显示**页码、每页条数和**业务需要时的跳页」
  //      → 顺序固定为 [上一页][页码…][下一页] → 每页条数 → 跳页
  //   §1 L11「页码、上一页、下一页均为 32px × 32px」
  //   §1 L13「控件间距引用 --kj-pagination-control-gap」(8px)
  //   §2 L20「触发器宽 96px」，文字「N条/页」是**一个触发器**，不是「每页 [N] 条」三段
  //   §3 L32「跳页 输入框宽 40px、高 Control Height，文字居中」
  //   旧 Arco 分页的「‹ ›」是字符箭头，§1 L15 明确「不使用字符箭头」
  //
  // 四层共用同一结构（原先只有表单页用新结构，导致四类页面分页各不相同）：
  //   列表 / 详情 / 表单 / 概览 → 全部走这一套。
  //
  // 业务事件不变：翻页仍调 changeTablePage、改条数仍调 changeTablePageSize、
  //              跳页走新增的 commitTableJump（只改 data-page 后重渲染，不碰数据）。

  const arrowPrev = `<button class="page-arrow" ${previewOnly || page === 1 ? "disabled" : ""} ${previewOnly ? '' : `onclick="changeTablePage('${id}', ${page - 1})"`} aria-label="上一页"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg></button>`;
  const arrowNext = `<button class="page-arrow" ${previewOnly || page === maxPage ? "disabled" : ""} ${previewOnly ? '' : `onclick="changeTablePage('${id}', ${page + 1})"`} aria-label="下一页"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18l6-6-6-6"></path></svg></button>`;
  const pageButtons = pages.map((item) => `<button class="page-num ${item === page ? "active" : ""}" ${previewOnly ? 'disabled' : `onclick="changeTablePage('${id}', ${item})"`} aria-label="第 ${item} 页" ${item === page ? 'aria-current="page"' : ''}>${item}</button>`).join("");

  // 每页条数：触发器文字「N条/页」，宽 96px（§2）
  const sizeOptions = [10, 20, 50, 100]
    .map((size) => `<option value="${size}" ${pageSize === size ? "selected" : ""}>${size}条/页</option>`)
    .join("");
  const sizeControl = fixedPageSize
    ? `<span class="page-size-fixed">${fixedPageSize}条/页</span>`
    : `<span class="page-size-select"><select aria-label="每页条数" onchange="changeTablePageSize('${id}', this.value)">${sizeOptions}</select></span>`;

  // 跳页：前往 [40px 输入框] 页（§3）。只接受正整数并夹在真实总页数内。
  const jumpControl = previewOnly
    ? ""
    : `<span class="table-pagination-jump"><span>前往</span><input type="number" min="1" max="${maxPage}" value="${page}" aria-label="前往页码" onkeydown="if(event.key==='Enter')commitTableJump('${id}',this)"><span>页</span></span>`;

  const rightInner = `${arrowPrev}${pageButtons}${arrowNext}${sizeControl}${jumpControl}`;

  pager.innerHTML = `
    <div class="table-pagination-left">
      <span>共 ${total} 项数据</span>${previewTip}
    </div>
    <div class="table-pagination-right">
      ${rightInner}
    </div>`;
}
function changeTablePage(id, page) {
  const table = document.querySelector(`table[data-table-id="${id}"]`);
  if (!table) return;
  table.dataset.page = String(page);
  updateTablePagination(id);
}

// L-B25（2026-11-04）跳页：《分页与列表浮层》§3
//   「只接受正整数并限制在真实总页数范围内；非法值不改变当前页」。
// 只写 data-page 再重渲染，不碰数据、不碰请求、不碰筛选条件。
function commitTableJump(id, input) {
  const table = document.querySelector(`table[data-table-id="${id}"]`);
  if (!table || !input) return;
  const raw = String(input.value ?? "").trim();
  const n = Number(raw);
  const rows = [...table.querySelectorAll("tbody tr")];
  const total = Number(table.dataset.total || rows.length);
  const pageSize = Number(table.dataset.fixedPageSize || table.dataset.pageSize || 10);
  const maxPage = Math.max(1, Math.ceil(total / pageSize));
  // 非正整数、或超出真实总页数 → 不改当前页，回填当前值
  if (!/^\d+$/.test(raw) || n < 1 || n > maxPage) {
    input.value = table.dataset.page || "1";
    return;
  }
  table.dataset.page = String(n);
  updateTablePagination(id);
}

function changeTablePageSize(id, size) {
  const table = document.querySelector(`table[data-table-id="${id}"]`);
  if (!table) return;
  table.dataset.pageSize = String(size);
  table.dataset.page = "1";
  updateTablePagination(id);
}

// L-B22（2026-11-03）：标准确认弹窗 kjConfirm（替代 window.confirm 与「无确认直接删除」）。
// 规范依据：04-formal-templates/02-组件/确认弹窗.md
//   :19-21「一个标题、一段正文、两个按钮；按钮区右对齐；主操作按钮使用主题色…确认文案必须写出对象名称」
//   :54「按钮顺序固定：次要动作（取消）在左，主操作在右；不使用「确定 / 取消」的反向顺序」
//   :71「遮罩 --kj-color-overlay-backdrop、position:fixed、铺满视口」
//   :110-113 标题「动作 + 对象类型」；正文「确认<动作><对象类型>“对象名称”？+ 后果」；主按钮用动作词
//   :118-120「点击遮罩取消；点击面板本体不关闭；点击取消关闭；点击主按钮触发 confirm 由业务侧执行并关闭」
// 结构由 CSS（form-standard.css「确认弹窗」段）按构件合同着色，JS 只负责挂载与开关。
const KJ_CONFIRM_HTML = (id, title, message, confirmText, cancelText) => `
  <div class="kj-confirm-dialog-overlay" role="presentation" data-kj-confirm-overlay>
    <div class="kj-confirm-dialog" role="alertdialog" aria-modal="true"
         aria-labelledby="kj-confirm-title-${id}" aria-describedby="kj-confirm-message-${id}">
      <h3 id="kj-confirm-title-${id}" class="kj-confirm-dialog__title">${title}</h3>
      <p id="kj-confirm-message-${id}" class="kj-confirm-dialog__text">${message}</p>
      <div class="kj-confirm-dialog__actions">
        <button class="kj-btn" type="button" onclick="void 0" data-kj-confirm-cancel>${cancelText}</button>
        <button class="kj-btn kj-btn-primary" type="button" onclick="void 0" data-kj-confirm-ok>${confirmText}</button>
      </div>
    </div>
  </div>`;

function kjConfirm({ title, message, confirmText = '确定', cancelText = '取消', onConfirm } = {}) {
  const existing = document.querySelector('[data-kj-confirm-overlay]');
  if (existing) existing.remove();
  const id = String(Date.now());
  const holder = document.createElement('div');
  holder.innerHTML = KJ_CONFIRM_HTML(id, title, message, confirmText, cancelText);
  const overlay = holder.firstElementChild;
  document.body.appendChild(overlay);
  const dialog = overlay.querySelector('.kj-confirm-dialog');

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKeydown);
  };
  const onKeydown = (event) => {
    if (event.key === 'Escape') close();
  };

  overlay.addEventListener('click', (event) => {
    // 点击遮罩取消：只有 event.target 就是遮罩本身时才关闭（点击面板本体不关闭）
    if (event.target === overlay) { close(); return; }
    if (event.target.closest('[data-kj-confirm-cancel]')) { close(); return; }
    if (event.target.closest('[data-kj-confirm-ok]')) {
      close();
      if (typeof onConfirm === 'function') onConfirm();  // 由业务侧执行
    }
  });
  // 不能对面板加 stopPropagation：那会连带拦掉上面遮罩委托里的取消/确认按钮点击。
  document.addEventListener('keydown', onKeydown);
  /* 不主动聚焦主按钮。
     《确认弹窗》§6 L120 原文：「Escape 关闭、Enter 默认聚焦主按钮这两项**未登记**；
     需要启用时先走人工决议，再补 §4 状态与验收清单。」
     此前这里调用了 .focus()，导致弹窗一打开主按钮就带 :focus-visible 的 2px 品牌色 outline，
     视觉上是一圈突兀的粗蓝边。按规范移除默认聚焦；键盘用户仍可用 Tab 进入按钮。 */
  return { close };
}

window.kjConfirm = kjConfirm;
window.showToast = showToast;
window.toggleAdvancedSearch = toggleAdvancedSearch;
window.changeTablePage = changeTablePage;
window.changeTablePageSize = changeTablePageSize;
