function navIcon(name) {
  /* L-B29（2026-11-04）：左侧菜单图标按语义重绘。
     风格对齐线上（ek-keenrag /ai 侧栏）：16×16、线性、1.6px 描边、
     round 端点与拐角、currentColor 描边。

     语义映射（替换前的语义问题）：
       · 评测概览   柱状图          —— 概览看趋势，原来用「方框+折线」偏图表页
       · 评测数据集 数据库/层叠圆柱  —— 原来用「方框+三横线」，读起来是文档
       · 评测指标   仪表盘/半圆刻度  —— 原来用「太阳/射线」，语义不明
       · 评测任务   任务板+勾选标记  —— 原来用「方框+两横线」，与数据集几乎相同
       · 评测报告   文档+迷你柱图    —— 报告是文档形态，内嵌评分图表
     五个图标的轮廓、内部元素与视觉重量均不同，16px 下可区分。 */
  const icons = {
    /* L-B29（2026-11-04 最终版）：左侧菜单图标 = 面状（filled）+ 纯几何构成。
       对齐线上平台（ek-keenrag /ai 侧栏）：实心色块、无描边、白色镂空细节。

       历代问题与修正：
         v1 线状（stroke）  —— 与线上面状风格相反，已废弃
         v2 复杂路径       —— 数据集三层粘连、指标半环过小，16px 下糊
         v3 结构占位失衡    —— 数据集垂直占位 13.4、指标仅 5.9，视觉重量差一倍
         v4 手绘复杂形状    —— 圆角/弧线在 16px 下丢失细节
         本版：只用矩形 / 椭圆 / 圆，尺寸控制在 2–14 安全区内，5 个轮廓互不混淆。

       语义映射：
         评测概览   三根柱（高低错落）        趋势概览
         评测数据集 三层椭圆（间隙 1.6 不粘连） 数据集合
         评测指标   靶心（外实心 + 白环 + 心）  指标度量
         评测任务   清单板 + 勾选行            执行清单
         评测报告   切角文档 + 三根白柱        报告含评分图表 */
    overview: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.8" y="8.2" width="3.5" height="6" rx="0.7"></rect><rect x="6.25" y="1.8" width="3.5" height="12.4" rx="0.7"></rect><rect x="10.7" y="5.9" width="3.5" height="8.3" rx="0.7"></rect></svg>',
    datasets: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.8" y="1.8" width="12.4" height="12.4" rx="1.5"></rect><rect x="1.8" y="5.35" width="12.4" height="1.5" fill="#fff"></rect><rect x="1.8" y="9.35" width="12.4" height="1.5" fill="#fff"></rect></svg>',
    metrics: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.8" y="1.8" width="12.4" height="12.4" rx="1.5"></rect><path fill="#fff" d="M3.1 10.7l2.65-3.2a.64.64 0 0 1 .93-.05l2.1 1.85 2.6-3.4a.64.64 0 0 1 1 .8l-3 3.9a.64.64 0 0 1-.95.06L6.28 8.8l-2.15 2.6a.64.64 0 0 1-1-.7z"></path></svg>',
    tasks: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.8" y="1.8" width="12.4" height="12.4" rx="1.6"></rect><path fill="#fff" d="M4.35 5.45l.82.82 1.5-1.5a.56.56 0 0 1 .79.79L5.17 7.86a.56.56 0 0 1-.79 0L3.56 6.24a.56.56 0 0 1 .79-.79z"></path><rect x="8.5" y="5.5" width="4.2" height="1.35" rx="0.67" fill="#fff"></rect><rect x="4.35" y="9.4" width="8.35" height="1.35" rx="0.67" fill="#fff"></rect></svg>',
    report: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.9 1.8h6.35l4.95 4.95v6.35a1.1 1.1 0 0 1-1.1 1.1H2.9a1.1 1.1 0 0 1-1.1-1.1V2.9a1.1 1.1 0 0 1 1.1-1.1z"></path><rect x="4.3" y="9.5" width="1.9" height="3.3" fill="#fff"></rect><rect x="6.9" y="7.2" width="1.9" height="5.6" fill="#fff"></rect><rect x="9.5" y="8.4" width="1.9" height="4.4" fill="#fff"></rect></svg>',
    objects: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5" r="2.4"></circle><path d="M3.2 13c.6-2.6 2.3-4 4.8-4s4.2 1.4 4.8 4"></path></svg>',
    shield: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2l5 2v3.5c0 3-2 5.2-5 6.5-3-1.3-5-3.5-5-6.5V4z"></path><path d="M6 8l1.4 1.4L10.5 6"></path></svg>',
    analysis: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 13h12M4 11V7M8 11V3M12 11V5"></path></svg>',
    compare: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 5h9M10 3l2 2-2 2M13 11H4M6 9l-2 2 2 2"></path></svg>',
    alert: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2l6 11H2zM8 6v3M8 12h.1"></path></svg>',
    config: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2"></circle><path d="M8 2v1.2M8 12.8V14M2 8h1.2M12.8 8H14M3.8 3.8l.9.9M11.3 11.3l.9.9M12.2 3.8l-.9.9M4.7 11.3l-.9.9"></path></svg>',
    list: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 4h8M5 8h8M5 12h8M2.5 4h.1M2.5 8h.1M2.5 12h.1"></path></svg>',
    governance: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h10v10H3zM5 5h6M5 8h6M5 11h6"></path></svg>',
    tenant: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 13.5h11M3.5 12.5V5.5h9v7M5.2 3h5.6M5.5 8h.1M8 8h.1M10.5 8h.1"></path></svg>',
    platform: '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2.5" y="2.5" width="4" height="4"></rect><rect x="9.5" y="2.5" width="4" height="4"></rect><rect x="2.5" y="9.5" width="4" height="4"></rect><rect x="9.5" y="9.5" width="4" height="4"></rect></svg>',
    approval: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h10v10H3zM5 8l1.7 1.7L11 5.6"></path></svg>',
    user: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="5.5" r="2.2"></circle><path d="M3.8 13c.7-2.1 2.1-3.2 4.2-3.2s3.5 1.1 4.2 3.2"></path></svg>',
    logout: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 3H3.5v10h3M9 5l3 3-3 3M12 8H6"></path></svg>'
  };
  return icons[name] || icons.overview;
}
function topbar() {
  return h`<header class="topbar"><div class="waffle" aria-hidden="true"></div><div class="brand"><span class="brand-mark"></span><span>AI 数据基础设施</span></div><div class="top-divider">|</div><div class="product-title">AI 评测中心</div><div class="top-spacer"></div><div class="top-actions"><select class="tenant-dropdown" aria-label="租户选择"><option>test_tenant（试用租户）</option><option>prod_tenant（正式租户）</option></select><button class="top-svg-btn" aria-label="帮助文档" onclick="showToast('帮助文档已打开')"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 3.5h4c.8 0 1.5.3 1.5 1.1v8c0-.8-.7-1.1-1.5-1.1h-4z"></path><path d="M13.5 3.5h-4c-.8 0-1.5.3-1.5 1.1v8c0-.8.7-1.1 1.5-1.1h4z"></path></svg></button><div class="top-user-entry"><button class="top-user-menu" type="button" aria-label="用户菜单" aria-expanded="false" onclick="toggleUserMenu(event)"><span class="top-avatar">${navIcon('user')}</span><svg class="top-chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5"></path></svg></button><div class="user-popover" role="menu" aria-label="用户菜单"><div class="user-popover-head"><span class="top-avatar">${navIcon('user')}</span><div><b>管理员</b><span>admin</span></div></div><div class="user-popover-grid"><button type="button" role="menuitem" onclick="openUserUtility('租户管理')">${navIcon('tenant')}<span>租户管理</span></button><button type="button" role="menuitem" onclick="openUserUtility('平台管理')">${navIcon('platform')}<span>平台管理</span></button></div><div class="user-popover-section"><button type="button" role="menuitem" onclick="openUserUtility('个人设置')">${navIcon('user')}<span>个人设置</span></button><button type="button" role="menuitem" onclick="openUserUtility('退出登录')">${navIcon('logout')}<span>退出登录</span></button></div></div></div></div></header>`;
}
function navItem(label, route, icon, active) { return `<a class="nav-item ${active ? 'active' : ''}" href="#${route}"><span class="nav-ico">${navIcon(icon)}</span><span class="nav-label">${label}</span></a>`; }
function navGroup(title, icon, children, active) { const isOpen = children.some(item => item[1] === active); return h`<details class="eval-nav-group" ${isOpen ? 'open' : ''}><summary class="eval-nav-parent"><span class="eval-nav-parent-label"><span class="nav-ico">${navIcon(icon)}</span><span>${title}</span></span><i></i></summary>${children.map(([label, route, childIcon]) => navItem(label, route, childIcon, active === route)).join('')}</details>`; }
function sidebar(active) { return h`<aside class="sidebar eval-sidebar"><div class="nav-menu">${navItem('评测概览', 'overview', 'overview', active === 'overview')}${navItem('评测数据集', 'datasets', 'datasets', active === 'datasets')}${navItem('评测指标', 'metrics', 'metrics', active === 'metrics')}${navItem('评测任务', 'tasks', 'tasks', active === 'tasks')}${navItem('评测报告', 'reports', 'report', active === 'reports')}</div><button class="nav-collapse" title="折叠菜单" aria-label="折叠菜单" onclick="toggleSidebar()"></button></aside>`; }
function layout(active, main) { return `<div class="app">${topbar()}<div class="shell">${sidebar(active)}<main class="main">${main}</main></div>${routeDots()}</div>`; }
function navActiveRoute(route) { const map = { 'analysis-overview': 'overview', 'trace-source-detail': 'trace-sources', 'trace-source-new': 'trace-sources', 'report-detail': 'reports', 'report-compare': 'reports', 'analysis-compare': 'reports', 'task-new': 'tasks', 'task-detail': 'tasks', 'task-edit': 'tasks', 'metric-detail': 'metrics', 'metric-new': 'metrics', 'metric-edit': 'metrics', 'dataset-detail': 'datasets' }; return map[route] || route; }
function routeDots() { const routes = (window.EvalRuntime?.getRoutes?.() || []).filter((route) => !route.startsWith('trace-source')); return `<div class="route-dots">${routes.map(r => `<button title="${r}" onclick="setRoute('${r}')"></button>`).join('')}</div>`; }function toggleSidebar() { document.querySelector('.app')?.classList.toggle('sidebar-collapsed'); }
function toggleUserMenu(event) { event?.stopPropagation?.(); const entry = document.querySelector('.top-user-entry'); if (!entry) return; const open = entry.classList.toggle('is-open'); entry.querySelector('.top-user-menu')?.setAttribute('aria-expanded', String(open)); }
function openUserUtility(label) { document.querySelector('.top-user-entry')?.classList.remove('is-open'); showToast(`${label}已打开`); }
if (!window.__evalUserMenuBound) { document.addEventListener('click', event => { if (!event.target?.closest?.('.top-user-entry')) document.querySelector('.top-user-entry')?.classList.remove('is-open'); }); window.__evalUserMenuBound = true; }
window.toggleSidebar = toggleSidebar;
window.toggleUserMenu = toggleUserMenu;
window.openUserUtility = openUserUtility;


