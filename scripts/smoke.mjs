// Opens the list page and checks that what it shows came from /api/v1.
// argv: <page url> <output dir>. Exit 0 pass, 1 product check failed, 2 browser unavailable.
// SMOKE_API_MATCH: substring picking which GET is "the list" (default: first successful GET).
// SMOKE_MIN_NAMES: how many named items that list must return (default 2, the template PRD's seed).
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [url, out] = process.argv.slice(2);
const API_MATCH = process.env.SMOKE_API_MATCH || '';
const MIN_NAMES = Number(process.env.SMOKE_MIN_NAMES ?? 2);
console.log(`[smoke] url=${url} apiMatch=${API_MATCH || '(first GET)'} minNames=${MIN_NAMES}`);
const ERROR_TEXT = /请求失败|加载失败|Failed to fetch|NetworkError|Internal Server Error/;

let browser;
try {
  // A chromium the platform already ships (AGENTFLOW_CHROMIUM) avoids a download.
  const executablePath = process.env.SMOKE_CHROMIUM || process.env.AGENTFLOW_CHROMIUM || undefined;
  console.log(`[smoke] chromium=${executablePath || 'playwright-bundled'}`);
  browser = await chromium.launch({ executablePath });
} catch (e) {
  console.log(`[smoke] ENV chromium launch failed: ${e.message.split('\n')[0]}`);
  process.exit(2);
}

const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const apiCalls = [];
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('response', async (r) => {
  if (!r.url().includes('/api/v1/')) return;
  let body = null;
  try { body = await r.json(); } catch { /* non-JSON */ }
  apiCalls.push({ method: r.request().method(), url: r.url(), status: r.status(), body });
});

await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
await page.waitForTimeout(1000);
await page.screenshot({ path: `${out}/list.png`, fullPage: true });
const text = await page.innerText('body');

// Names in the first successful GET response: any object with a string `name`.
const names = [];
const collect = (v) => {
  if (Array.isArray(v)) v.forEach(collect);
  else if (v && typeof v === 'object') {
    if (typeof v.name === 'string') names.push(v.name);
    Object.values(v).forEach(collect);
  }
};
const listCall = apiCalls.find((c) => c.method === 'GET' && c.status === 200 && c.body && c.url.includes(API_MATCH));
if (listCall) collect(listCall.body);

const failures = [];
if (!apiCalls.length) failures.push('页面没有发出任何 /api/v1 请求（数据不是来自接口）');
for (const c of apiCalls.filter((c) => c.status >= 400)) failures.push(`接口 ${c.method} ${c.url} 返回 ${c.status}`);
if (apiCalls.length && !listCall) failures.push(`没有成功的 /api/v1 GET 列表响应${API_MATCH ? `（匹配 ${API_MATCH}）` : ''}`);
if (listCall && names.length < MIN_NAMES) failures.push(`列表接口 ${listCall.url} 只返回 ${names.length} 条带 name 的数据，要求至少 ${MIN_NAMES} 条`);
const missing = names.filter((n) => !text.includes(n));
if (missing.length) failures.push(`接口返回但页面没显示：${missing.join('、')}`);
const err = text.match(ERROR_TEXT);
if (err) failures.push(`页面出现错误提示「${err[0]}」`);
for (const e of pageErrors) failures.push(`页面脚本报错：${e}`);

const summary = {
  pass: failures.length === 0,
  failures,
  apiCalls: apiCalls.map(({ method, url, status }) => ({ method, url, status })),
  namesFromApi: names,
  screenshot: `${out}/list.png`,
};
writeFileSync(`${out}/smoke-result.json`, JSON.stringify(summary, null, 2));
console.log(`[smoke] ${summary.pass ? 'PASS' : 'FAIL'} ${JSON.stringify(summary)}`);
await browser.close();
process.exit(summary.pass ? 0 : 1);
