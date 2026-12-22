(function () {
  if (window.EvalReportComparison) return;
  const available = () => reportRecords().filter(({ manifest }) => window.EvalReportData.result(manifest));
  const reference = (id) => available().find(({ manifest }) => manifest.runId === id) || null;
  const metricKey = (metric) => metric?.id && metric.id !== 'MET-HISTORY' ? metric.id : `name:${metric?.name || ''}`;
  const rule = (run, key) => {
    const metric = (Array.isArray(run?.metrics) ? run.metrics : []).find((item) => metricKey(item) === key);
    const prompt = (typeof metric?.prompt === 'string' ? metric.prompt : '').replace(/\r\n/g, '\n').trim();
    return !prompt || /历史运行未保留/.test(prompt) ? null : prompt;
  };
  function evaluate(left, right) {
    const a = left?.manifest, b = right?.manifest;
    const ar = window.EvalReportData.result(a), br = window.EvalReportData.result(b);
    if (!a || !b || !ar || !br || a.runId === b.runId) return null;
    const am = new Map(ar.metrics.map((item) => [metricKey(item), item]));
    const bm = new Map(br.metrics.map((item) => [metricKey(item), item]));
    const aCount = Number(a.data?.sampleCount), bCount = Number(b.data?.sampleCount);
    const knownSamples = Boolean(ar.sampleSetKey && br.sampleSetKey && Number.isFinite(aCount) && Number.isFinite(bCount) && aCount > 0 && bCount > 0);
    const sameSamples = knownSamples && ar.sampleSetKey === br.sampleSetKey && aCount === bCount;
    const sameType = a.taskType === b.taskType;
    const validScore = (value) => Number.isFinite(value) && value >= 0 && value <= 100;
    const higher = (leftScore, rightScore) => { const leftValid = validScore(leftScore), rightValid = validScore(rightScore); if (!leftValid && !rightValid) return 'equal'; if (!rightValid) return 'left'; if (!leftValid) return 'right'; return leftScore === rightScore ? 'equal' : leftScore > rightScore ? 'left' : 'right'; };
    const keys = [...new Set([...am.keys(), ...bm.keys()])];
    const rows = keys.map((key) => {
      const l = am.get(key), r = bm.get(key);
      const lr = rule(a, key), rr = rule(b, key);
      return { key, name: r?.name || l?.name, left: l?.score ?? null, right: r?.score ?? null, higher: higher(l?.score, r?.score) };
    });
    const sameMetrics = keys.every((key) => am.has(key) && bm.has(key));
    const commonKeys = keys.filter((key) => am.has(key) && bm.has(key));
    const knownRules = commonKeys.every((key) => rule(a, key) && rule(b, key));
    const sameRules = knownRules && commonKeys.every((key) => rule(a, key) === rule(b, key));
    const comparable = sameSamples && sameMetrics && sameRules && sameType;
    const comparedRows = rows.filter((row) => validScore(row.left) && validScore(row.right));
    const leftOnlyMetricCount = keys.filter((key) => am.has(key) && !bm.has(key)).length;
    const rightOnlyMetricCount = keys.filter((key) => !am.has(key) && bm.has(key)).length;
    const differences = [
      !sameType && '评测类型不同',
      !sameSamples && (knownSamples ? '评测样本不同' : '未确认两次评测使用相同样本'),
      !sameMetrics && '评测指标不同',
      (!knownRules ? '评测规则未完整保存' : !sameRules && '评测规则不同')
    ].filter(Boolean);
    return {
      left,
      right,
      rows,
      comparable,
      differences,
      commonMetricCount: commonKeys.length,
      comparedMetricCount: comparedRows.length,
      leftOnlyMetricCount,
      rightOnlyMetricCount,
      singleSideMetricCount: leftOnlyMetricCount + rightOnlyMetricCount,
      leftHigherCount: comparedRows.filter((row) => row.higher === 'left').length,
      rightHigherCount: comparedRows.filter((row) => row.higher === 'right').length,
      equalScoreCount: comparedRows.filter((row) => row.higher === 'equal').length,
      overallHigher: higher(ar.overallScore, br.overallScore),
      leftScore: ar.overallScore,
      rightScore: br.overallScore
    };
  }
  function rememberList() {
    const table = document.querySelector('.report-table');
    window.EvalState.reportListPosition = { page: Number(table?.dataset.page || 1), size: Number(table?.dataset.pageSize || 10) };
    window.EvalState.restoreReportListPosition = true;
  }
  function open(leftId, rightId) {
    if (location.hash.replace(/^#/, '') === 'reports') rememberList();
    window.EvalState.compareBaselineReportId = leftId || null;
    window.EvalState.compareTargetReportId = rightId || null;
    window.EvalState.compareSearchExecuted = Boolean(reference(leftId) && reference(rightId) && leftId !== rightId);
    setRoute('report-compare');
  }
  function back() {
    window.EvalState.restoreReportListPosition = true;
    setRoute('reports');
  }
  window.EvalReportComparison = { available, reference, evaluate, open, back };
})();
