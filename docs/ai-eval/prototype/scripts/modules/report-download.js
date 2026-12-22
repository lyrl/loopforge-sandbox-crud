(function () {
  if (window.EvalReportDownload) return;
  const styles = `
    *{box-sizing:border-box}body{margin:0;background:#fff;color:#344054;font:14px/1.7 -apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei",sans-serif}
    main{max-width:1200px;margin:0 auto;padding:32px}h1{margin:0 0 28px;font-size:24px;color:#1d2939}h3{margin:20px 0 10px;font-size:16px}h4{margin:0 0 10px;font-size:14px}
    .eval-section{margin-bottom:28px}.section-head{margin:0 0 14px;padding-left:10px;border-left:3px solid #365edf;color:#344054;font-weight:600;font-size:16px}
    .table-scroll{width:100%;overflow:visible}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #e4e7ec;padding:10px 12px;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}th{background:#f7f8fa;font-weight:500;color:#667085}
    .report-basic-table th,.report-basic-table td{vertical-align:middle}.report-score-layout{display:grid;grid-template-columns:200px minmax(0,1fr);gap:28px;align-items:center}
    .report-score-orbit{position:relative;display:grid;place-items:center;min-height:220px}.report-score-orbit svg{position:absolute;width:160px;height:160px;inset:50% auto auto 50%;transform:translate(-50%,-50%)}.report-score-orbit circle{fill:none;stroke-width:7}.report-score-track{stroke:#e9eef8}.report-score-value{stroke:#365edf}
    .report-score-orbit>div{position:relative;display:flex;flex-direction:column;align-items:center}.report-score-orbit span,.report-score-orbit small{color:#667085;font-size:12px}.report-score-orbit strong{font-size:30px;line-height:1.3;color:#173b79}
    .report-score-evidence{min-width:0}.report-score-evidence-head{margin-bottom:18px}.report-bar-chart{display:grid;gap:16px}.report-bar-chart>div{display:grid;grid-template-columns:150px minmax(0,1fr) 48px;align-items:center;gap:12px;font-size:13px}.report-bar-chart i{height:7px;background:#eef2f7;border-radius:8px;overflow:hidden}.report-bar-chart em{display:block;height:100%;background:#365edf;border-radius:8px}.report-bar-chart b{text-align:right}
    .report-export-sample{padding:16px;border:1px solid #eaecf0;margin-bottom:14px;border-radius:3px}.report-export-sample dl{margin:0}.report-export-sample dl>div{margin:0 0 12px}.report-export-sample dl>div:last-child{margin-bottom:0}.report-export-sample dt{color:#667085;margin-bottom:4px}.report-export-sample dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
    @media(max-width:700px){main{padding:16px}.report-score-layout{grid-template-columns:1fr}.report-bar-chart>div{grid-template-columns:120px minmax(0,1fr) 44px}th,td{padding:8px}}
    @media print{@page{size:A4;margin:14mm}body{font-size:12px}main{max-width:none;padding:0}h1{font-size:20px}thead{display:table-header-group}tr,.report-export-sample{break-inside:avoid}.report-score-layout{grid-template-columns:170px minmax(0,1fr)}.report-score-orbit{min-height:180px}.report-bar-chart>div{grid-template-columns:105px minmax(0,1fr) 40px}th,td{padding:7px 9px;font-size:11px}.eval-section{margin-bottom:20px}}
  `;
  function safeName(value) {
    return Array.from(String(value || '评测报告').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().replace(/[. ]+$/g, '')).slice(0, 48).join('') || '评测报告';
  }
  function build(runId = window.EvalState.selectedReportRunId) {
    const run = window.EvalReportData.reference(runId)?.manifest;
    if (!window.EvalReportData.result(run)) return null;
    const body = window.EvalReports?.exportContent(runId);
    if (!body) return null;
    const title = `${run.taskName || '评测报告'} · 评测报告`;
    return { filename: `${safeName(run.taskName)}_${safeName(run.runId)}_评测报告.pdf`, data: window.EvalReports.exportData(runId), html: `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><title>${window.EvalReportData.escape(title)}</title><style>${styles}</style></head><body><main><h1>${window.EvalReportData.escape(title)}</h1>${body}</main></body></html>` };
  }
  const pending = new Set();
  async function download(runId = window.EvalState.selectedReportRunId, button) {
    if (pending.has(runId)) return false;
    let link, url;
    const originalLabel = button?.textContent;
    pending.add(runId);
    if (button) { button.disabled = true; button.textContent = '生成中…'; }
    try {
      const report = build(runId);
      if (!report) { showToast('本次运行没有可下载的评测报告'); return false; }
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL?.createObjectURL || !URL.revokeObjectURL || !window.EvalReportPdf) { showToast('当前浏览器暂不支持 PDF 报告下载'); return false; }
      const bytes = await window.EvalReportPdf.create(report.data);
      url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      link = document.createElement('a');
      link.hidden = true;
      link.href = url;
      link.download = report.filename;
      document.body.appendChild(link);
      link.click();
      showToast('PDF 报告已开始下载');
      return true;
    } catch (error) {
      showToast('PDF 报告下载失败，请重试');
      return false;
    } finally {
      pending.delete(runId);
      if (button) { button.disabled = false; button.textContent = originalLabel; }
      link?.remove();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  window.EvalReportDownload = { build, download };
})();
