// MV-BUG-0062: 预置色板线框（行内代码色号）浏览器回归。
// 需要 Playwright + Chromium/Edge。校验：色号被标记并着色、强调实底、普通行内代码不被误伤。
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
let server, browser, origin;
before(async () => {
  server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://test').pathname).replace('/appearance/themes/mini-vlook/', '/');
      const file = resolve(root, '.' + path);
      if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Outside fixture');
      res.setHeader('Content-Type', ({ '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.mjs': 'text/javascript' })[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' }) });
});
after(async () => { await browser?.close(); await new Promise(ok => server?.close(ok)); });

async function open() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
  await page.goto(origin + '/tools/fixtures/color-codes.html');
  await page.waitForFunction(() => window.ready);
  return page;
}
const read = (page, block, index) => page.evaluate(({ block, index }) => {
  const span = document.querySelector(`[data-node-id="${block}"] span[data-type="code"]:nth-of-type(${index})`)
    || [...document.querySelectorAll(`[data-node-id="${block}"] span[data-type="code"]`)][index - 1];
  if (!span) return null;
  const cs = getComputedStyle(span);
  return { tag: span.getAttribute('custom-tag-color'), em: span.hasAttribute('custom-tag-em'), color: cs.color, bg: cs.backgroundColor, border: cs.borderTopColor, box: cs.boxShadow };
}, { block, index });

const RED = 'rgb(219, 60, 60)'; // 仅示例；断言用非通用值比对

test('常规色号：标记并使用文档底色与各自彩色边框', async () => {
  const page = await open();
  try {
    const t1 = await read(page, '20261127130001-colorcp', 1);
    const gd = await read(page, '20261127130001-colorcp', 2);
    const documentBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(t1.tag, 't1');
    assert.equal(t1.em, false);
    assert.notEqual(t1.color, gd.color, '不同色号文字色应不同');
    assert.notEqual(t1.border, gd.border, '不同色号边框应不同');
    assert.equal(t1.border, t1.color, '常规边框跟随当前文字色');
    assert.equal(t1.bg, documentBackground, '常规标签使用文档底色');
    assert.equal(gd.bg, documentBackground, '常规标签使用文档底色');
    assert.equal(t1.box, 'none', '常规标签不保留内描边');
  } finally { await page.close(); }
});

test('强调色号：实色填充、无 inset 描边、字色随色号', async () => {
  const page = await open();
  try {
    const t1 = await read(page, '20261127130002-colorcp', 1);
    const ye = await read(page, '20261127130002-colorcp', 4);
    const documentBackground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    assert.equal(t1.em, true);
    assert.equal(ye.em, true);
    assert.equal(t1.tag, 't1');
    assert.equal(ye.tag, 'ye');
    assert.equal(t1.border, documentBackground, '强调边框使用公共边框色');
    assert.equal(t1.box, 'none', '强调不保留 inset 描边');
    // 浅色 ye 强调用黑字；t1 强调用白字
    assert.equal(ye.color, 'rgb(0, 0, 0)');
    assert.notEqual(t1.color, ye.color);
  } finally { await page.close(); }
});

test('普通行内代码不被误伤', async () => {
  const page = await open();
  try {
    const plain = await page.evaluate(() => [...document.querySelectorAll('[data-node-id="20261127130003-colorcp"] span[data-type="code"]')].map(s => s.getAttribute('custom-tag-color')));
    assert.deepEqual(plain, [null, null, null], '非色号代码不应带 custom-tag-color');
  } finally { await page.close(); }
});

test('编辑改写色号后标记随之更新', async () => {
  const page = await open();
  try {
    const result = await page.evaluate(async () => {
      const span = document.querySelector('[data-node-id="20261127130001-colorcp"] span[data-type="code"]');
      span.textContent = 'Rd';
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const after = span.getAttribute('custom-tag-color');
      span.textContent = 'notacolor';
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      return { after, cleared: span.getAttribute('custom-tag-color') };
    });
    assert.equal(result.after, 'rd');
    assert.equal(result.cleared, null);
  } finally { await page.close(); }
});
