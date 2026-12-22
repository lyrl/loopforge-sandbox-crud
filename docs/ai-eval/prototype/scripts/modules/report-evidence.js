(function () {
  if (window.EvalReportEvidence) return;
  const escape = (value) => window.EvalReportData.escape(value ?? '—');
  let context = null, layer = null, trigger = null, overflow = '';
  /* 第二层抽屉（样本详情）：点「查看」在列表抽屉之上再叠一层，
     不再用「返回样本列表」充当面包屑（2026-11-04 用户要求）。 */
  let detailLayer = null;
  function resolve() {
    const reference = context && window.EvalReportData.reference(context.runId);
    const metric = window.EvalReportData.result(reference?.manifest)?.metrics[context?.metricIndex];
    const examples = Array.isArray(metric?.examples) ? metric.examples.filter((item) => item && typeof item.input === 'string' && typeof item.output === 'string' && typeof item.reason === 'string') : [];
    return examples.length ? { ...metric, examples } : null;
  }
  function close() {
    if (detailLayer) { detailLayer.remove(); detailLayer = null; }
    if (!layer) return;
    layer.remove(); layer = null; context = null;
    document.removeEventListener('keydown', onKey);
    if (document.body.style) document.body.style.overflow = overflow;
    if (trigger?.isConnected !== false) trigger?.focus?.();
    trigger = null;
  }
  function onKey(event) {
    // 最上层优先：详情抽屉开着时，Escape 只关详情
    const top = detailLayer || layer;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (detailLayer) closeDetail(); else close();
      return;
    }
    if (event.key !== 'Tab' || !top) return;
    const buttons = Array.from(top.querySelectorAll('button:not([disabled])'));
    const first = buttons[0], last = buttons[buttons.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  function content(metric, index = null) {
    const item = Number.isInteger(index) ? metric.examples[index] : null;
    let body;
    if (item) {
      const fields = [['样本输入', item.input], ['实际输出', item.output]];
      if (item.expectedOutput != null && item.expectedOutput !== '') fields.push(['参考输出', item.expectedOutput]);
      fields.push(['扣分原因', item.reason]);
      /* 《详情抽屉》§5.4「运行详情描述表」：Label 列固定 200px 且右对齐、
         每行 min-height 44px、Label 底 bg-soft、1px 外框与行线、圆角 0。
         原 dl/dt/dd 结构（dt 在上、dd 为独立圆角框）不是本文登记的任何正文变体，故改为描述表。 */
      body = `<div class="report-evidence-table-frame"><table class="report-evidence-desc-table"><tbody>${fields.map(([key, value]) => `<tr><th>${key}</th><td>${escape(value)}</td></tr>`).join('')}</tbody></table></div>`;
    } else {
      /* 2026-11-05 用户要求「第一列宽稍微缩一点，后面的列就能展示更多文字」。
         改前 colgroup 是「auto / auto / 96px」，两列按内容自适应，
         「样本输入」列被长文本撑宽、挤压「扣分原因」列，导致扣分原因频繁换行。
         现固定第一列 180px（样本输入通常是短问句），把剩余宽度全部让给扣分原因。 */
      body = `<div class="report-evidence-table-frame"><table class="report-evidence-list-table"><colgroup><col style="width:180px"><col><col style="width:96px"></colgroup><thead><tr><th>样本输入</th><th>扣分原因</th><th>操作</th></tr></thead><tbody>${metric.examples.map((example, i) => `<tr><td><div class="evidence-preview" title="${escape(example.input)}">${escape(example.input)}</div></td><td><div class="evidence-preview" title="${escape(example.reason)}">${escape(example.reason)}</div></td><td><button class="link" onclick="window.EvalReportEvidence.detail(${i})">查看</button></td></tr>`).join('')}</tbody></table></div>`;
    }
    return shell('问题样本', `<p class="report-evidence-metric">评测指标：${escape(metric.name)}</p>${body}`, 'close');
  }
  /* 统一外壳生成（《详情抽屉》§4 L94-117 唯一 DOM）：
     shell / header / title / close(固定 SVG) / body / footer / footer-close */
  function shell(title, body, closeAction) {
    const closeSvg = '<svg viewBox="0 0 1024 1024" aria-hidden="true"><path d="M571.951 512.377l275.876-275.876c15.957-16.52 15.729-42.782-0.513-59.023-16.241-16.242-42.503-16.47-59.024-0.513L512.414 452.798 236.538 176.965A42.114 42.114 0 1 0 176.96 236.5l275.918 275.876L176.96 788.253a42.129 42.129 0 1 0 59.58 59.58l275.875-275.919L788.29 847.832c16.453 16.441 43.118 16.432 59.558-0.02 16.44-16.453 16.431-43.118-0.02-59.559L571.992 512.377h-0.042z" /></svg>';
    const fn = closeAction === 'close' ? 'window.EvalReportEvidence.close()' : 'window.EvalReportEvidence.closeDetail()';
    return `<section class="drawer report-evidence-drawer" role="dialog" aria-modal="true" aria-label="${escape(title)}" tabindex="-1"><div class="drawer-header"><span>${escape(title)}</span><button class="report-evidence-close" type="button" aria-label="关闭${escape(title)}" onclick="${fn}">${closeSvg}</button></div><div class="drawer-body">${body}</div><div class="drawer-footer"><button class="btn" type="button" onclick="${fn}">关闭</button></div></section>`;
  }
  function open(runId, metricIndex) {
    close();
    context = { runId, metricIndex: Number(metricIndex), scroll: 0 };
    const metric = resolve();
    if (!metric) { context = null; showToast('本次运行未保存问题样本'); return false; }
    trigger = document.activeElement;
    layer = document.createElement('div');
    layer.className = 'drawer-layer report-evidence-layer';
    layer.setAttribute('role', 'presentation');
    layer.innerHTML = content(metric);
    const host = layer;
    host.onclick = (event) => { if (event.target === host) close(); };
    overflow = document.body.style?.overflow || '';
    if (document.body.style) document.body.style.overflow = 'hidden';
    document.body.appendChild(host);
    document.addEventListener('keydown', onKey);
    /* 详情抽屉 §6.4 L295「打开后焦点进入抽屉」：焦点落抽屉容器（tabindex=-1），
       既满足焦点在抽屉内，又不让首个按钮出现蓝色焦点外框。 */
    layer.querySelector('[role="dialog"]')?.focus({ preventScroll: true });
    return true;
  }
  /* 点「查看」：在列表抽屉之上再叠一层「样本详情」抽屉（2026-11-04 用户要求）
     ---------------------------------------------------------------------------
     不再把同一个抽屉内容替换成详情 + 「返回样本列表」链接（那等于在抽屉里加面包屑）。
     两层各自是《详情抽屉》§4 L94-117 的完整外壳，各自有标题、关闭图标、Footer 关闭按钮。

     层级：列表 1100 / 详情 1200（详情必须盖住列表）。
     宽度：详情为「运行详情描述表」（§5.4 Label 列固定 200px），
          结构性最小内容宽 = 200 + 可换行的值列，落在 §3.1 L58 的 480px 默认档。
     交互：Escape 与遮罩点击都只关最上层；关闭详情后焦点回到触发它的「查看」按钮。 */
  function detail(index) {
    const metric = resolve();
    if (!metric || !Number.isInteger(index) || !metric.examples[index]) return;
    closeDetail();
    const item = metric.examples[index];
    const fields = [['样本输入', item.input], ['实际输出', item.output]];
    if (item.expectedOutput != null && item.expectedOutput !== '') fields.push(['参考输出', item.expectedOutput]);
    fields.push(['扣分原因', item.reason]);
    /* 《详情抽屉》§3.2 L81 变体选择：本抽屉是「没有业务分组的常规详情」→ `.detail-drawer__list`，
       不是 §5.4 的「运行详情描述表」（那个变体 Label 列固定 200px，适用短值描述表）。
       §5.1 L135「Label 不设固定宽度，Value 紧跟 Label，二者间距为 0；中文冒号由 CSS 自动补全」
       §6.1 L264「Label 不设固定宽度；Value min-width: 0，长文本使用 overflow-wrap: anywhere」
       —— 原实现用 200px 固定 Label 列，480px 档下值列仅剩 229px，4 行全部折成 2 行。 */
    const body = `<div class="detail-drawer__list">${fields.map(([key, value]) => `<div class="detail-drawer__row"><span class="detail-drawer__label">${escape(key)}</span><span class="detail-drawer__value">${escape(value)}</span></div>`).join('')}</div>`;
    detailLayer = document.createElement('div');
    detailLayer.className = 'drawer-layer report-evidence-layer report-evidence-detail-layer';
    detailLayer.setAttribute('role', 'presentation');
    detailLayer.innerHTML = shell('样本详情', body, 'closeDetail');
    detailLayer._trigger = document.activeElement;
    detailLayer.onclick = (event) => { if (event.target === detailLayer) closeDetail(); };
    document.body.appendChild(detailLayer);
    detailLayer.querySelector('[role="dialog"]')?.focus({ preventScroll: true });
  }
  function closeDetail() {
    if (!detailLayer) return;
    const back = detailLayer._trigger;
    detailLayer.remove(); detailLayer = null;
    if (back && back.isConnected !== false) back.focus?.();
  }
  function list() { /* 保留旧接口：详情已改为独立第二层抽屉，列表态无需再还原内容 */ }
  window.EvalReportEvidence = { open, detail, list, close, closeDetail };
  window.addEventListener('hashchange', close);
})();
