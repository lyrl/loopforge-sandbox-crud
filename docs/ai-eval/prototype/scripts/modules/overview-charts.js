(function () {
  if (window.EvalOverviewCharts) return;
  // 图表配色只引用设计 Token（监控概览.md:121「折线颜色只能引用 Token…禁止页面私有色板」；
  // contracts/monitor-overview.json:204-210 seriesColors）。
  // 此前 #00a870 / #e45b65 是页面私有色（用户 2026-11-04 指出非规范色值）。
  const TOKEN = {
    success: '#30bd82',   // --kj-color-success
    danger: '#e94c35',    // --kj-color-danger
    brand: '#365edf',     // --kj-color-brand
    border: '#e5e6eb',    // --kj-color-border
    annotation: 'rgba(39, 48, 75, 0.45)', // --kj-color-text-annotation
  };
  const colors = { completed: TOKEN.success, failed: TOKEN.danger, running: TOKEN.brand };
  const TOOLTIP_STYLE = {
    backgroundColor: 'rgba(16, 24, 40, 0.94)',
    borderWidth: 0,
    padding: [8, 12],
    borderRadius: 4,
    textStyle: { color: '#ffffff', fontSize: 12, lineHeight: 18 },
    extraCssText: 'box-shadow: 0 8px 24px rgba(16, 24, 40, 0.16); max-width: 640px;',
  };

  const escape = value => window.EvalReportData.escape(String(value));
  let loading = null, generation = 0, instances = [], observer = null, active = null;
  const resize = () => instances.forEach(chart => { if (!chart.isDisposed()) chart.resize(); });
  function load() {
    if (window.echarts) return Promise.resolve(window.echarts);
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => { script.remove(); reject(new Error('图表组件加载超时')); }, 8000);
      script.src = './scripts/vendor/echarts/echarts.min.js';
      script.onload = () => { clearTimeout(timer); window.echarts ? resolve(window.echarts) : reject(new Error('图表组件不可用')); };
      script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('图表组件加载失败')); };
      document.head.appendChild(script);
    }).catch(error => { loading = null; throw error; });
    return loading;
  }
  function trendOption(model) {
    return {
      animationDuration: 250, color: [colors.completed, colors.failed, colors.running],
      aria: { enabled: true, description: '按运行开始日期分组的评测次数；颜色表示运行当前状态。' },
      textStyle: { fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif', color: TOKEN.annotation, fontSize: 12 },
      legend: { top: 0, right: 6, itemWidth: 6, itemHeight: 6, itemGap: 16, icon: 'circle', selectedMode: false, textStyle: { color: TOKEN.annotation, fontSize: 12 } },
      grid: { left: 48, right: 18, top: 44, bottom: 34 },
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', confine: true, axisPointer: { type: 'shadow' }, formatter(items) {
        const bucket = model.trend[items[0]?.dataIndex];
        if (!bucket) return '';
        const dates = `${window.EvalOverviewData.dayKey(bucket.start)} 至 ${window.EvalOverviewData.dayKey(bucket.end - 1)}`;
        return `${escape(dates)}<br>${items.map(item => `${item.marker}${escape(item.seriesName)}：${item.value} 次`).join('<br>')}<br>合计：${bucket.total} 次`;
      } },
      xAxis: { type: 'category', data: model.trend.map(item => item.label), axisTick: { show: false }, axisLine: { lineStyle: { color: TOKEN.border } }, axisLabel: { hideOverlap: true } },
      yAxis: { type: 'value', name: '次', minInterval: 1, axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: TOKEN.border } } },
      series: [['已完成', 'completed'], ['已失败', 'failed'], ['运行中', 'running']].map(([name, field]) => ({ name, type: 'bar', stack: 'runs', barMaxWidth: 24,
        emphasis: { focus: 'series' }, data: model.trend.map(item => item[field]) }))
    };
  }
  function failureOption(model) {
    const groups = model.failureGroups.slice(0, 5);
    return {
      animationDuration: 250, color: [colors.failed], aria: { enabled: true, description: '所选时间内，执行失败次数最多的五个任务。' },
      textStyle: { fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif', color: TOKEN.annotation, fontSize: 12 },
      grid: { left: 165, right: 32, top: 16, bottom: 34 },
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', confine: true, axisPointer: { type: 'shadow' }, formatter(items) {
        const group = groups[items[0]?.dataIndex];
        return group ? `${escape(group.name)}<br>失败运行：${group.count} 次` : '';
      } },
      xAxis: { type: 'value', minInterval: 1, name: '次', axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: TOKEN.border } } },
      yAxis: { type: 'category', inverse: true, data: groups.map(item => item.name), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { width: 146, overflow: 'truncate', formatter: value => value.replace(/\s*Agent\s*/g, ' ').trim() } },
      series: [{ name: '失败运行', type: 'bar', barMaxWidth: 18, itemStyle: { borderRadius: 0 }, label: { show: true, position: 'right', color: TOKEN.annotation }, data: groups.map(item => item.count) }]
    };
  }
  function dispose() {
    generation++;
    observer?.disconnect(); observer = null;
    window.removeEventListener?.('resize', resize);
    instances.forEach(chart => chart.dispose()); instances = [];
    active = null;
  }
  async function mount(model) {
    dispose(); active = model;
    const token = generation;
    const root = document.querySelector('.evaluation-overview');
    const trend = document.querySelector('[data-overview-chart="trend"]');
    const failure = document.querySelector('[data-overview-chart="failure"]');
    const nodes = [trend, failure].filter(Boolean);
    if (!root || !nodes.length) return;
    nodes.forEach(node => { node.innerHTML = '<span class="overview-chart-loading">正在加载图表…</span>'; });
    try {
      const echarts = await load();
      if (token !== generation || root.isConnected === false) return;
      for (const [node, option, click] of [
        [trend, trendOption(model), event => { const bucket = model.trend[event.dataIndex]; if (bucket) window.EvalOverview.drill({ bucket: bucket.key }); }],
        [failure, failureOption(model), event => { const group = model.failureGroups[event.dataIndex]; if (group) window.EvalOverview.drill({ taskId: group.taskId, status: '已失败' }); }]
      ]) {
        if (!node) continue;
        node.innerHTML = '';
        const chart = echarts.init(node, null, { renderer: 'svg' });
        instances.push(chart); chart.setOption(option); chart.on('click', click);
      }
      if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(resize); observer.observe(root); }
      window.addEventListener('resize', resize);
    } catch (error) {
      if (token !== generation) return;
      instances.forEach(chart => chart.dispose()); instances = [];
      observer?.disconnect(); observer = null;
      window.removeEventListener?.('resize', resize);
      nodes.forEach(node => { node.innerHTML = '<div class="overview-chart-empty"><b>图表暂时不可用</b><button class="link" onclick="window.EvalOverviewCharts.retry()">重新加载</button></div>'; });
    }
  }
  function retry() { return active ? mount(active) : Promise.resolve(); }
  window.EvalOverviewCharts = { mount, dispose, retry, trendOption, failureOption };
})();
