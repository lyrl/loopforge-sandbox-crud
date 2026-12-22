const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const drawn = [], canvases = [];
let encodeFailure = false;
const jpeg = new Uint8Array([255, 216, 255, 217]);
const document = {
  createElement(type) {
    assert.equal(type, 'canvas');
    const ctx = {
      setTransform() {}, fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
      measureText(value) { return { width: Array.from(value).reduce((n, char) => n + (char.charCodeAt(0) > 255 ? 12 : 7), 0) }; },
      fillText(value, x, y) {
        assert.ok(x >= 44 && x <= 750, `Text outside horizontal margin: ${value}`);
        assert.ok(y >= 44 && y <= 1093, `Text outside page: ${value}`);
        drawn.push(String(value));
      }
    };
    const canvas = { width: 0, height: 0, getContext: () => ctx, toBlob(callback, type) {
      assert.equal(type, 'image/jpeg');
      callback(encodeFailure ? null : new Blob([jpeg], { type }));
    } };
    canvases.push(canvas);
    return canvas;
  }
};
const window = {};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname, '../scripts/modules/report-pdf.js'), 'utf8'), { window, document, TextEncoder, Uint8Array, setTimeout });
const metric = index => ({ name: `测试指标${index}`, score: 82.5, reason: '评分依据。'.repeat(index === 1 ? 1000 : 15), suggestion: '优化回答并保留关键信息。'.repeat(8), examples: index === 15 ? [
  { input: '含中文的完整输入', output: '实际输出的完整内容', expectedOutput: '应有的参考回答', reason: '遗漏重要信息' },
  { input: 'Trace 输入', output: 'Trace 输出', reason: '执行超时' }
] : [] });
const data = { title: '智能客服 Agent 评测报告', runId: 'RUN-PDF-TEST', basic: [
  [['任务名称', '智能客服'], ['完成时间', '2026-10-19 14:18:00']],
  [['任务描述', '很长的任务描述。'.repeat(400)]],
  [['样本来源', 'Trace'], ['轨迹时间范围', '2026-07-24 至 2026-07-30']]
], overallScore: 82.5, metrics: Array.from({ length: 15 }, (_, i) => metric(i + 1)) };

(async () => {
  const before = JSON.stringify(data);
  const bytes = await window.EvalReportPdf.create(data);
  const pdf = Buffer.from(bytes).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.endsWith('%%EOF\n'));
  const count = Number(pdf.match(/\/Type \/Pages \/Count (\d+)/)[1]);
  assert.ok(count > 3, 'Long descriptions/results must span pages');
  assert.equal((pdf.match(/\/Subtype \/Image/g) || []).length, count);
  assert.equal((pdf.match(/\/MediaBox \[0 0 595.28 841.89\]/g) || []).length, count);
  const xrefOffset = Number(pdf.match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.slice(xrefOffset, xrefOffset + 4), 'xref', 'xref offset must count bytes rather than characters');
  const xref = pdf.slice(xrefOffset).split('\n');
  const total = Number(xref[1].split(' ')[1]);
  for (let i = 1; i < total; i++) {
    const offset = Number(xref[i + 2].slice(0, 10));
    assert.ok(pdf.slice(offset).startsWith(`${i} 0 obj\n`), `Invalid PDF object offset ${i}`);
  }
  for (const value of ['智能客服', '2026-10-19 14:18:00', '测试指标15', '含中文的完整输入', '实际输出的完整内容', '应有的参考回答', 'Trace 输入', '执行超时']) assert.ok(drawn.join('').includes(value), `Missing content: ${value}`);
  assert.equal(drawn.filter(value => value === '参考输出').length, 1, 'Trace examples must not invent reference answers');
  assert.ok(drawn.filter(value => value === '评分理由').length > 1, 'Metric headers repeat on continued pages');
  assert.equal((drawn.join('').match(/评分依据。/g) || []).length, 1210, 'Oversized table cells must not lose any text at page breaks');
  assert.equal((drawn.join('').match(/很长的任务描述。/g) || []).length, 400);
  assert.equal(JSON.stringify(data), before);
  assert.ok(canvases.every(canvas => canvas.width === 0 && canvas.height === 0), 'Release canvas memory');
  encodeFailure = true;
  await assert.rejects(window.EvalReportPdf.create(data), /Page encoding failed/);
  assert.ok(canvases.every(canvas => canvas.width === 0 && canvas.height === 0));
  await assert.rejects(window.EvalReportPdf.create(null), /Report data unavailable/);
  console.log('PASS: genuine PDF structure, A4 pages, complete long content, repeated headers, optional samples and resource cleanup');
})().catch(error => { console.error(error); process.exitCode = 1; });
