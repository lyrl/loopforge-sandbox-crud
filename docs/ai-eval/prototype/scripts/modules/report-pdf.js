(function () {
  if (window.EvalReportPdf) return;
  const W = 794, H = 1123, M = 44, BOTTOM = H - 62, WIDTH = W - M * 2;
  const ink = '#344054', muted = '#667085', blue = '#365edf', border = '#e4e7ec';
  const text = value => value == null || value === '' ? '—' : String(value);
  const score = value => Number.isFinite(value) ? value.toFixed(1) : '—';
  const utf16 = value => 'FEFF' + Array.from(String(value).split(''), char => char.charCodeAt(0).toString(16).padStart(4, '0')).join('');

  // Each page embeds its own high-resolution image so Chinese rendering uses the
  // browser's fonts without requiring an external font service or PDF library.
  function pack(pages, title) {
    const encode = value => new TextEncoder().encode(value);
    const chunks = [], offsets = [0];
    let length = 0;
    const append = value => { const bytes = typeof value === 'string' ? encode(value) : value; chunks.push(bytes); length += bytes.length; };
    const object = (id, value) => { offsets[id] = length; append(`${id} 0 obj\n`); append(value); append('\nendobj\n'); };
    append('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
    pages.forEach((page, i) => {
      const id = 3 + i * 3;
      object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
      offsets[id + 1] = length;
      append(`${id + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.bytes.length} >>\nstream\n`);
      append(page.bytes);
      append('\nendstream\nendobj\n');
      const commands = 'q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
      object(id + 2, `<< /Length ${encode(commands).length} >>\nstream\n${commands}endstream`);
    });
    const infoId = 3 + pages.length * 3;
    object(infoId, `<< /Title <${utf16(title)}> /Producer (AgentOS) >>`);
    const xref = length;
    append(`xref\n0 ${infoId + 1}\n0000000000 65535 f \n`);
    for (let id = 1; id <= infoId; id++) append(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
    append(`trailer\n<< /Size ${infoId + 1} /Root 1 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    return bytes;
  }

  async function create(data) {
    if (!data || !Array.isArray(data.metrics)) throw new Error('Report data unavailable');
    const canvas = document.createElement('canvas');
    canvas.width = W * 2; canvas.height = H * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.width = canvas.height = 0; throw new Error('Canvas unavailable'); }
    const pages = [];
    let y = M, hasContent = false;
    const font = (size = 13, bold = false) => { ctx.font = `${bold ? '600' : '400'} ${size}px "Microsoft YaHei", "PingFang SC", "Hiragino Sans GB", sans-serif`; ctx.textBaseline = 'top'; };
    function start() {
      ctx.setTransform(2, 0, 0, 2, 0, 0);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      y = M; hasContent = false;
    }
    async function flush() {
      if (!hasContent) return;
      ctx.strokeStyle = border; ctx.beginPath(); ctx.moveTo(M, H - 44); ctx.lineTo(W - M, H - 44); ctx.stroke();
      font(10); ctx.fillStyle = muted;
      ctx.fillText(text(data.runId), M, H - 30);
      const pageLabel = `第 ${pages.length + 1} 页`;
      ctx.fillText(pageLabel, W - M - ctx.measureText(pageLabel).width, H - 30);
      const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Page encoding failed')), 'image/jpeg', 0.94));
      pages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height });
      start();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    async function ensure(height) { if (hasContent && y + height > BOTTOM) await flush(); }
    function wrap(value, width, size = 13, bold = false) {
      font(size, bold);
      const lines = [];
      for (const paragraph of text(value).replace(/\r\n?/g, '\n').split('\n')) {
        let line = '';
        for (const char of Array.from(paragraph)) {
          if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = ''; }
          line += char;
        }
        lines.push(line);
      }
      return lines;
    }
    async function paragraph(value, options = {}) {
      const { size = 13, bold = false, color = ink, gap = 12, indent = 0 } = options;
      const lineHeight = size * 1.65;
      for (const line of wrap(value, WIDTH - indent, size, bold)) {
        await ensure(lineHeight);
        font(size, bold); ctx.fillStyle = color; ctx.fillText(line, M + indent, y);
        y += lineHeight; hasContent = true;
      }
      y += gap;
    }
    async function heading(label, small = false) {
      await ensure(86);
      if (!small) { ctx.fillStyle = blue; ctx.fillRect(M, y + 2, 3, 18); }
      await paragraph(label, { size: small ? 14 : 16, bold: true, indent: small ? 0 : 11, gap: 14 });
    }
    async function row(cells, widths, repeatHeader) {
      const lines = cells.map((cell, i) => wrap(cell.value, widths[i] - 20, 12, cell.label));
      const count = Math.max(...lines.map(items => items.length));
      let offset = 0;
      // Split oversized rows into page-sized fragments; never clip long reasons.
      while (offset < count) {
        const totalHeight = (count - offset) * 20 + 18;
        if (y + totalHeight > BOTTOM && hasContent && totalHeight <= BOTTOM - M - (repeatHeader ? 38 : 0)) {
          await flush();
          if (repeatHeader) await repeatHeader();
        }
        let capacity = Math.floor((BOTTOM - y - 18) / 20);
        if (capacity < 1) { await flush(); if (repeatHeader) await repeatHeader(); capacity = Math.floor((BOTTOM - y - 18) / 20); }
        const take = Math.min(count - offset, capacity), height = take * 20 + 18;
        let x = M;
        cells.forEach((cell, i) => {
          ctx.fillStyle = cell.label ? '#f7f8fa' : '#fff'; ctx.fillRect(x, y, widths[i], height);
          ctx.strokeStyle = border; ctx.lineWidth = 0.7; ctx.strokeRect(x, y, widths[i], height);
          font(12, cell.label); ctx.fillStyle = cell.label ? muted : ink;
          lines[i].slice(offset, offset + take).forEach((line, index) => ctx.fillText(line, x + 10, y + 9 + index * 20));
          x += widths[i];
        });
        y += height; hasContent = true; offset += take;
        if (offset < count) { await flush(); if (repeatHeader) await repeatHeader(); }
      }
    }
    try {
      start();
      await paragraph(data.title, { size: 23, bold: true, gap: 20 });
      await heading('基本信息');
      for (const pairs of data.basic) {
        const cells = pairs.flatMap(([label, value]) => [{ value: label, label: true }, { value }]);
        await row(cells, pairs.length === 1 ? [102, WIDTH - 102] : [102, WIDTH / 2 - 102, 102, WIDTH / 2 - 102]);
      }
      y += 26;
      await heading('评测得分');
      await paragraph(`综合得分  ${score(data.overallScore)} / 100`, { size: 22, bold: true, color: blue, gap: 18 });
      for (const metric of data.metrics) {
        const labels = wrap(metric.name, 190, 12);
        const height = Math.max(30, labels.length * 19 + 8);
        if (height > BOTTOM - M) {
          await paragraph(`${text(metric.name)}  ${score(metric.score)} / 100`);
          continue;
        }
        await ensure(height);
        font(12); ctx.fillStyle = ink;
        labels.forEach((line, i) => ctx.fillText(line, M, y + i * 19));
        ctx.fillStyle = '#eef2f7'; ctx.fillRect(M + 210, y + 5, WIDTH - 270, 8);
        ctx.fillStyle = blue; ctx.fillRect(M + 210, y + 5, (WIDTH - 270) * Math.max(0, Math.min(100, metric.score || 0)) / 100, 8);
        ctx.fillText(score(metric.score), W - M - 40, y);
        y += height; hasContent = true;
      }
      y += 18;
      await heading('评分明细');
      const widths = [124, 58, (WIDTH - 182) / 2, (WIDTH - 182) / 2];
      const tableHeader = () => row(['评测指标', '得分', '评分理由', '优化建议'].map(value => ({ value, label: true })), widths);
      await tableHeader();
      for (const metric of data.metrics) await row([metric.name, score(metric.score), metric.reason, metric.suggestion].map(value => ({ value })), widths, tableHeader);
      const evidence = data.metrics.map(metric => ({ ...metric, examples: (Array.isArray(metric.examples) ? metric.examples : []).filter(item => item && typeof item.input === 'string' && typeof item.output === 'string' && typeof item.reason === 'string') })).filter(metric => metric.examples.length);
      if (evidence.length) { y += 26; await heading('问题样本'); }
      for (const metric of evidence) {
        await heading(metric.name, true);
        for (const [index, item] of metric.examples.entries()) {
          await heading(`样本 ${index + 1}`, true);
          const fields = [['样本输入', item.input], ['实际输出', item.output]];
          if (item.expectedOutput != null && item.expectedOutput !== '') fields.push(['参考输出', item.expectedOutput]);
          fields.push(['扣分原因', item.reason]);
          for (const [label, value] of fields) {
            await ensure(52);
            await paragraph(label, { size: 12, color: muted, gap: 3 });
            await paragraph(value);
          }
          y += 10;
        }
      }
      await flush();
      return pack(pages, data.title);
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  window.EvalReportPdf = { create };
})();
