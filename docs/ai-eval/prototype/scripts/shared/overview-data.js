(function () {
  if (window.EvalOverviewData) return;
  const DAY = 86400000, OFFSET = 8 * 3600000;
  const dayKey = ms => new Date(ms + OFFSET).toISOString().slice(0, 10);
  function parseTime(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)) return NaN;
    const ms = Date.parse(value.replace(' ', 'T') + '+08:00');
    return Number.isFinite(ms) && stamp(ms) === value ? ms : NaN;
  }
  function dayStart(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
    const ms = Date.parse(`${value}T00:00:00+08:00`);
    return Number.isFinite(ms) && dayKey(ms) === value ? ms : NaN;
  }
  const stamp = ms => new Date(ms + OFFSET).toISOString().slice(0, 19).replace('T', ' ');
  function defaults(now = Date.now(), days = 7) { return { start: dayKey(now - (days - 1) * DAY), end: dayKey(now), type: 'all', preset: String(days) }; }
  function records() {
    const seen = new Set();
    return taskRecords.flatMap(task => (task.runHistory || []).filter(run => {
      if (!run?.runId || seen.has(run.runId) || !['已完成', '已失败', '运行中'].includes(run.status)) return false;
      seen.add(run.runId); return true;
    }).map(run => {
      const startMs = parseTime(run.createdAt), endMs = parseTime(run.executor?.completedAt);
      return { task, run, startMs, endMs, seconds: Number.isFinite(endMs) && endMs >= startMs ? Math.floor((endMs - startMs) / 1000) : null,
        hasReport: Boolean(window.EvalReportData.result(run)) };
    })).sort((a, b) => b.startMs - a.startMs);
  }
  function buckets(start, end) {
    const days = Math.ceil((end - start) / DAY);
    const mode = days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
    const list = [];
    for (let cursor = start; cursor < end;) {
      let next = cursor + (mode === 'week' ? 7 : 1) * DAY;
      if (mode === 'month') {
        const month = new Date(cursor + OFFSET);
        next = Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1) - OFFSET;
      }
      next = Math.min(next, end);
      list.push({ key: dayKey(cursor), label: mode === 'month' ? dayKey(cursor).slice(0, 7) : mode === 'week' ? `${dayKey(cursor).slice(5)}~${dayKey(next - 1).slice(5)}` : dayKey(cursor).slice(5),
        start: cursor, end: next, completed: 0, failed: 0, running: 0, total: 0 });
      cursor = next;
    }
    return { mode, list };
  }
  function build(filters = {}, now = Date.now()) {
    const options = { ...defaults(now), ...filters };
    const start = dayStart(options.start), endDay = dayStart(options.end);
    if (!Number.isFinite(start) || !Number.isFinite(endDay)) throw new Error('请选择有效的统计日期');
    if (start > endDay) throw new Error('开始日期不能晚于结束日期');
    if (options.end > dayKey(now)) throw new Error('统计日期不能晚于今天');
    if (!['all', 'health', 'custom'].includes(options.type)) throw new Error('请选择有效的评测类型');
    const end = Math.min(endDay + DAY, now + 1);
    const all = records();
    const matchesType = run => options.type === 'all' || run.taskType === options.type;
    const cohort = all.filter(item => Number.isFinite(item.startMs) && item.startMs >= start && item.startMs < end && matchesType(item.run));
    const counts = { total: cohort.length, completed: 0, failed: 0, running: 0 };
    const trend = buckets(start, endDay + DAY);
    const tasks = new Map();
    for (const item of cohort) {
      const field = { '已完成': 'completed', '已失败': 'failed', '运行中': 'running' }[item.run.status];
      counts[field]++;
      const bucket = trend.list.find(bucket => item.startMs >= bucket.start && item.startMs < bucket.end);
      if (bucket) { bucket[field]++; bucket.total++; }
      if (field === 'failed') {
        const group = tasks.get(item.task.id) || { taskId: item.task.id, name: item.task.name, count: 0 };
        group.count++; tasks.set(item.task.id, group);
      }
    }
    const ended = counts.completed + counts.failed;
    counts.successRate = ended ? Math.round(counts.completed / ended * 1000) / 10 : null;
    const failureGroups = [...tasks.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    return { options, start, end, asOf: stamp(now), counts, cohort, trend: trend.list, granularity: trend.mode, failureGroups };
  }
  window.EvalOverviewData = { build, defaults, records, parseTime, dayKey, stamp, DAY };
})();
