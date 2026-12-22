function versionHistoryOf(record, fallbackSummary = '初始版本') {
  const history = Array.isArray(record?.versionHistory) ? record.versionHistory : [];
  if (history.length) return history;
  const match = String(record?.version || 'v1.0').match(/^v(\d+)(?:\.(\d+))?$/i);
  if (!match) return [{ version: record?.version || 'v1.0', summary: fallbackSummary, updatedAt: record?.updatedAt || record?.createdAt || '—', operator: record?.owner || '系统' }];
  const major = Number(match[1]);
  const minor = Number(match[2] || 0);
  const current = { version: `v${major}.${minor}`, summary: fallbackSummary, updatedAt: record?.updatedAt || record?.createdAt || '—', operator: record?.owner || '系统' };
  const previous = Array.from({ length: minor }, (_, index) => ({ version: `v${major}.${minor - index - 1}`, summary: '历史版本快照', updatedAt: '历史归档', operator: '系统' }));
  const base = major > 1 ? [{ version: `v${major - 1}.0`, summary: '主版本基线', updatedAt: '历史归档', operator: '系统' }] : [];
  return [current, ...previous, ...base];
}

function nextMinorVersion(version) {
  const match = String(version || '').match(/^v(\d+)(?:\.(\d+))?$/i);
  if (!match) return 'v1.0';
  return `v${match[1]}.${Number(match[2] || 0) + 1}`;
}

function recordVersion(record, { version = nextMinorVersion(record?.version), summary = '配置更新', updatedAt, operator = '当前用户' } = {}) {
  return {
    ...record,
    version,
    updatedAt: updatedAt || record?.updatedAt || '—',
    versionHistory: [{ version, summary, updatedAt: updatedAt || record?.updatedAt || '—', operator }, ...versionHistoryOf(record)]
  };
}

function renderVersionHistory(record, fallbackSummary) {
  const rows = versionHistoryOf(record, fallbackSummary);
  return `<section class="eval-section version-history-section"><div class="section-head"><span>版本记录</span></div><div class="table-scroll"><table class="table compact-table" data-no-pagination="true"><thead><tr><th>版本</th><th>变更说明</th><th>操作人</th><th>变更时间</th></tr></thead><tbody>${rows.map((item, index) => `<tr><td><b>${item.version}</b>${index === 0 ? '<span class="tag version-current-tag">当前</span>' : ''}</td><td>${item.summary}</td><td>${item.operator}</td><td>${item.updatedAt}</td></tr>`).join('')}</tbody></table></div></section>`;
}

window.EvalVersioning = { versionHistoryOf, nextMinorVersion, recordVersion, renderVersionHistory };