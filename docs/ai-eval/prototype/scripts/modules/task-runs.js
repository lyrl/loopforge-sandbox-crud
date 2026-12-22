(function () {
  if (window.EvalTaskRuns) return;
  const escape = (value) => String(value ?? '—').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const timestampMs = (value) => Date.parse(String(value).replace(' ', 'T') + '+08:00');
  const timestampAt = (value) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(value));
  const shift = (value, seconds) => timestampAt(timestampMs(value) + seconds * 1000);
  const duration = (seconds) => {
    const value = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(value / 3600);
    const minutes = Math.floor((value % 3600) / 60);
    return `${hours ? `${hours} 小时 ` : ''}${minutes ? `${minutes} 分 ` : ''}${value % 60} 秒`;
  };

  function ordered(task) {
    return (task.runHistory || []).filter(Boolean).slice().sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')));
  }

  function sync(task) {
    task.runHistory = ordered(task);
    const latest = task.runHistory[0];
    if (!latest) return;
    task.manifest = latest;
    task.runId = latest.runId;
    task.state = [latest.status, runStatusType(latest.status)];
    task.progress = latest.progress || 0;
    task.failureReason = latest.failureReason || null;
    task.time = latest.executor?.completedAt || latest.createdAt;
  }

  function nextId(task) {
    let index = (task.runHistory || []).length + 1;
    const root = task.rootRunId || task.runId;
    while (true) {
      const id = `${root}-R${String(index++).padStart(2, '0')}`;
      if (!(window.EvalState.taskRuns || []).some((run) => run.runId === id)) return id;
    }
  }

  function finish(reference, nextStatus, reason = '') {
    const task = taskRecordByReference(reference);
    const run = task && ordered(task)[0];
    if (!run || run.status !== '运行中') return false;
    // A delayed response for an earlier execution must never finish the current execution.
    if (typeof reference === 'string' && reference.startsWith('RUN-') && reference !== run.runId) return false;
    const endedAt = taskTimestamp();
    run.status = nextStatus;
    run.failureReason = reason || null;
    run.progress = nextStatus === '已完成' ? 100 : Number(run.progress || 0);
    run.executor = Object.assign({}, run.executor, { completedAt: endedAt });
    run.duration = duration((timestampMs(endedAt) - timestampMs(run.createdAt)) / 1000);
    if (nextStatus === '已完成') window.EvalReportData?.capture(task, run);
    else delete run.report;
    sync(task);
    return true;
  }

  function progress(run) {
    if (run.status === '待运行') return '—';
    const value = run.status === '已完成' ? 100 : Math.max(0, Math.min(100, Number(run.progress || 0)));
    const total = Number(run.data?.sampleCount || 0);
    const processed = Math.min(total, Math.round(total * value / 100));
    return `<span class="run-progress">${value}%</span><small>已处理 ${processed} / ${total} 条</small>`;
  }

  function render(task) {
    const history = ordered(task);
    const rows = history.map((run) => {
      const terminal = ['已完成', '已失败'].includes(run.status);
      const result = run.status === '已失败'
        ? `<span title="${escape(run.failureReason || '执行失败，未生成正式报告。')}">${status('已失败', 'fail')}</span>`
        : status(run.status, runStatusType(run.status));
      const action = run.status === '已完成'
        ? `<button class="link" onclick="openEvaluationReportDetail('${escape(run.runId)}')">查看报告</button>`
        : run.status === '已失败'
          ? `<button class="link" onclick="window.EvalTaskRuns.showFailure('${escape(run.runId)}')">查看原因</button>`
          : run.status === '运行中'
            ? `<button class="link" onclick="stopTask('${escape(run.runId)}')">停止</button>` : '—';
      return `<tr><td><span class="inline-id">${escape(run.runId)}</span></td><td>${result}</td><td>${escape(run.taskVersion)}</td><td>${escape(run.object?.version)}</td><td>${Number(run.data?.sampleCount || 0)} 条</td><td class="run-metric-cell">${progress(run)}</td><td>${escape(run.createdAt)}</td><td>${terminal ? escape(run.executor?.completedAt) : '—'}</td><td>${run.status === '运行中' ? '执行中' : terminal ? escape(run.duration) : '—'}</td><td>${action}</td></tr>`;
    }).join('');
    return `<section class="eval-section task-run-ledger-section"><div class="section-head"><span>运行记录</span></div><div class="table-scroll"><table class="table compact-table task-run-ledger-table" ${history.length ? '' : 'data-no-pagination="true"'}><colgroup>${[190, 96, 80, 100, 80, 130, 168, 168, 100, 94].map((width) => `<col style="width:${width}px">`).join('')}</colgroup><thead><tr><th>运行 ID</th><th>运行状态</th><th>任务版本</th><th>对象版本</th><th>样本数</th><th>执行进度</th><th>开始时间</th><th>结束时间</th><th>耗时</th><th>操作</th></tr></thead><tbody>${rows || '<tr><td colspan="10" class="empty-cell">暂无运行记录</td></tr>'}</tbody></table></div></section>`;
  }

  let failureLayer = null;
  let failureTrigger = null;
  let previousOverflow = '';

  function closeFailure() {
    if (!failureLayer) return;
    failureLayer.remove();
    failureLayer = null;
    document.removeEventListener('keydown', onFailureKeydown);
    if (document.body.style) document.body.style.overflow = previousOverflow;
    if (failureTrigger?.isConnected !== false) failureTrigger?.focus?.();
    failureTrigger = null;
  }

  function onFailureKeydown(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeFailure();
    } else if (event.key === 'Tab' && failureLayer) {
      const buttons = Array.from(failureLayer.querySelectorAll('button'));
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  }

  function showFailure(runId) {
    const reference = taskRunReference(runId);
    const run = reference?.manifest;
    if (run?.status !== '已失败') return false;
    closeFailure();
    failureTrigger = document.activeElement;
    const reason = run.failureReason || '未记录失败原因。';
    const completedAt = run.executor?.completedAt || '—';
    /* 2026-11-04 用户指出「弹窗样式不符合规范」。按《确认弹窗》逐项对照后重做：
       规范原文（确认弹窗.md）：
         :19「一个标题、一段正文、两个按钮；按钮区右对齐。主操作按钮使用主题色」
         :29 禁止「× 关闭按钮、Header 分割线、Footer 分割线、圆角…」
         :30 禁止「用作详情展示」
         :64-72 面板 420px / 内边距 22px / 标题 16-24-700 下间距 20 / 正文 12-18-400
                只用一段 / 按钮区 gap 8 上间距 20 / 按钮高 32 内边距 0-16 圆角 0
                遮罩 rgba(16,24,40,0.38) / 投影 0 10px 30px rgba(0,0,0,0.16)
       原实现的不合规点（实测）：面板 600px、圆角 6px、有 × 关闭、Header 与 Footer 各有
       1px 分割线、内边距 0、标题 14-600、遮罩 rgba(32,42,64,.42)、投影 0 16px 36px、
       按钮圆角 6px 内边距 14px、role=dialog，且正文是 <dl> 三行详情（规范禁止详情展示）。
       改法：直接复用平台已合规的 .kj-confirm-dialog 结构与样式层（ui.js 的 kjConfirm 同一套），
       不再保留 run-failure 私有的弹窗外壳；原 dl 三行合并为「一段正文」（规范 :24「只用一段」）。 */
    const message = `运行 “${escape(run.runId)}” 于 ${escape(String(completedAt))} 失败：${escape(reason)}`;
    const layer = document.createElement('div');
    layer.className = 'kj-confirm-dialog-overlay run-failure-modal-layer';
    layer.setAttribute('role', 'presentation');
    layer.innerHTML = `<div class="kj-confirm-dialog run-failure-modal" role="alertdialog" aria-modal="true" aria-labelledby="run-failure-title" aria-describedby="run-failure-message"><h3 id="run-failure-title" class="kj-confirm-dialog__title">失败原因</h3><p id="run-failure-message" class="kj-confirm-dialog__text">${message}</p><div class="kj-confirm-dialog__actions"><button class="kj-btn" type="button" data-run-failure-cancel>取消</button><button class="kj-btn kj-btn-primary" type="button" data-run-failure-close>关闭</button></div></div>`;
    /* 关闭出口：遮罩点击（规范 :118「点击遮罩取消；点击面板本体不关闭」）、
       取消按钮、主按钮「关闭」。三个出口都只做关闭，不改业务状态。 */
    layer.onclick = (event) => {
      const target = event.target;
      if (target === layer) { closeFailure(); return; }  // 点遮罩关闭
      // target 可能是无 closest 的节点（例如测试桩或非 Element 目标），先判能力再调用
      if (typeof target?.closest !== 'function') return;   // 面板内部点击不关闭
      if (target.closest('[data-run-failure-cancel]')) { closeFailure(); return; }
      if (target.closest('[data-run-failure-close]')) { closeFailure(); }
    };
    failureLayer = layer;
    previousOverflow = document.body.style?.overflow || '';
    if (document.body.style) document.body.style.overflow = 'hidden';
    document.body.appendChild(layer);
    document.addEventListener('keydown', onFailureKeydown);
    /* 初始聚焦：这里**必须**聚焦弹窗内按钮，不能照搬 ui.js 的 kjConfirm「不主动聚焦」。
       原因：本弹窗实现了焦点陷阱（onFailureKeydown 的 Tab 分支按 activeElement 是首/末按钮
       才回绕），若打开时焦点不在弹窗内，Tab 会跑到背后的页面上，陷阱失效。
       必须聚焦**第一个**按钮（取消）：onFailureKeydown 的回绕逻辑是
       「Shift+Tab 且 activeElement === first → 跳到 last」，若初始焦点不在 first，
       首帧按 Shift+Tab 不会回绕，焦点会跑到背后页面，陷阱失效（2026-11-04 实测踩到）。
       focus 用 preventScroll:true，避免聚焦时页面跳动。
       与规范的分歧如实登记：《确认弹窗》§6 L120 写「Enter 默认聚焦主按钮未登记」，
       但同节 :37 又要求「关闭后焦点回到触发按钮」，焦点管理本身是必需的；
       此处按可达性要求执行，聚焦样式由 :focus-visible 控制（鼠标点击不显示 outline）。 */
    // 用 'button' 统一选择器：与 onFailureKeydown 的焦点陷阱保持同一取值口径，
    // 也避免依赖具体的类名层级（弹窗内只有「取消 / 关闭」两颗按钮）。
    const dlgButtons = layer.querySelectorAll('button');
    dlgButtons[0]?.focus?.({ preventScroll: true });
    return true;
  }

  function olderRuns(task, latest, count) {
    return Array.from({ length: count - 1 }, (_, offset) => {
      const index = offset + 1, completed = index % 2 === 0;
      const seconds = completed ? 180 + index * 7 : 65 + index * 9;
      const run = cloneRunManifest(latest);
      run.runId = `${latest.runId}-H${String(index).padStart(2, '0')}`;
      run.createdAt = shift(latest.createdAt, -index * 43200);
      run.status = completed ? '已完成' : '已失败';
      run.progress = completed ? 100 : 18 + (index % 4) * 17;
      run.failureReason = completed ? null : index % 4 === 3 ? '运行已由用户停止，未生成正式报告。' : '评测执行器调用超时，未生成正式报告。';
      run.duration = duration(seconds);
      run.executor.completedAt = shift(run.createdAt, seconds);
      run.object.version = task.objectId === 'OBJ-AGENT-001' && latest.object.version === 'V2' ? 'V1' : latest.object.version;
      run.data.sampleCount = [120, 240, 300, 480, 600][offset % 5];
      run.data.snapshotId = `${latest.data.snapshotId}-H${index}`;
      return run;
    });
  }

  function seedHistory() {
    const counts = { '023': 3, '018': 6, '017': 5, '024': 5, '011': 4 };
    taskRecords.forEach((task) => {
      const latest = task.manifest;
      if (latest.status === '待运行') {
        task.runHistory = [];
        latest.executor.completedAt = null;
        latest.duration = null;
        return;
      }
      if (latest.status === '运行中') latest.createdAt = shift(taskTimestamp(), -98);
      const terminal = ['已完成', '已失败'].includes(latest.status);
      latest.executor.completedAt = terminal ? shift(latest.createdAt, latest.status === '已完成' ? 239 : 108) : null;
      latest.duration = terminal ? duration(latest.status === '已完成' ? 239 : 108) : '执行中';
      latest.failureReason = latest.status === '已失败' ? '评测执行器调用超时，未生成正式报告。' : null;
      latest.excludeFromReportList = false;
      task.runHistory = [latest, ...olderRuns(task, latest, counts[task.id.slice(-3)] || 3)];
      // Versions of one Agent share one health task, while execution IDs and actual versions remain traceable.
      if (task.id === 'EV-20260808-023') {
        const earlier = cloneRunManifest(latest);
        earlier.runId = 'RUN-HISTORY-023';
        earlier.createdAt = '2026-08-01 09:16:00';
        earlier.executor.completedAt = shift(earlier.createdAt, 239);
        earlier.object.version = 'V2';
        task.runHistory.push(earlier, ...olderRuns(task, earlier, 12));
      }
      task.createdAt = task.runHistory.at(-1)?.createdAt || latest.createdAt;
      if (task.versionHistory[0]?.summary === '创建评测任务') task.versionHistory[0].updatedAt = task.createdAt;
      sync(task);
    });
    window.EvalState.taskRuns = taskRecords.flatMap((task) => task.runHistory);
  }

  window.EvalTaskRuns = { ordered, sync, nextId, finish, render, showFailure, closeFailure };
  window.addEventListener('hashchange', closeFailure);
  seedHistory();
})();
