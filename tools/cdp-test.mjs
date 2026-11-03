#!/usr/bin/env node
/**
 * tools/cdp-test.mjs — mini-vlook 主题 UI 测试（CDP + computed-style 断言，ADR-004）
 *
 * 用法:
 *   node tools/cdp-test.mjs smoke                     # 冒烟：连接/导航/等 siyuan/读状态
 *   node tools/cdp-test.mjs probe <styleHref> <mode>  # 变量探针（官方 --b3-*）
 *   node tools/cdp-test.mjs ui <styleHref> <mode>     # 四区域断言 + 截图
 *   node tools/cdp-test.mjs matrix                    # 全矩阵（11 配色 × 亮/暗）
 *
 * 环境变量: CDP_URL=http://127.0.0.1:9223  SIYUAN_URL=http://127.0.0.1:64635
 */
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CDP_HTTP = process.env.CDP_URL ?? 'http://127.0.0.1:9223';
const SIYUAN = process.env.SIYUAN_URL ?? 'http://127.0.0.1:64635';
const THEME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EVIDENCE_DIR = join(THEME_ROOT, 'docs', 'notes', '20261103_主题修复_勘察记录', 'evidence');

const cmd = process.argv[2] ?? 'smoke';
const styleHref = process.argv[3];
const mode = process.argv[4] ?? 'light';

// ---------- CDP 最小客户端（Node 24 原生 WebSocket） ----------
async function connect() {
  const res = await fetch(`${CDP_HTTP}/json/list`);
  const tabs = await res.json();
  let tab = tabs.find((t) => t.type === 'page');
  if (!tab) {
    const r2 = await fetch(`${CDP_HTTP}/json/new?about:blank`, { method: 'PUT' });
    tab = await r2.json();
  }
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((ok, err) => { ws.onopen = ok; ws.onerror = err; });
  let seq = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    else if (msg.method) events.push(msg);
  };
  const send = (method, params = {}) => new Promise((ok, err) => {
    const id = ++seq;
    pending.set(id, (m) => (m.error ? err(new Error(m.error.message)) : ok(m.result)));
    ws.send(JSON.stringify({ id, method, params }));
  });
  return { ws, send, events, tabId: tab.id };
}

async function evalJS(cdp, expression, awaitPromise = true) {
  const r = await cdp.send('Runtime.evaluate', {
    expression, awaitPromise, returnByValue: true, userGesture: true,
  });
  if (r.exceptionDetails) throw new Error('Page JS error: ' + JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text).slice(0, 400));
  return r.result?.value;
}

async function navigate(cdp, url, waitMs = 12000) {
  await cdp.send('Page.enable');
  await cdp.send('Page.navigate', { url });
  // 等待 window.siyuan 就绪
  const t0 = Date.now();
  while (Date.now() - t0 < waitMs) {
    try {
      const ready = await evalJS(cdp, `!!window.siyuan && !!window.siyuan.config`, false);
      if (ready) {
        // 再等主题 JS 挂载
        await new Promise((ok) => setTimeout(ok, 2500));
        return true;
      }
    } catch { /* 页面跳转中，忽略 */ }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  return false;
}

async function screenshot(cdp, file) {
  const r = await cdp.send('Page.captureScreenshot', { format: 'png' });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(r.data, 'base64'));
  return file;
}

// ---------- 页面内探针/断言脚本 ----------
const PROBE_JS = `(async () => {
  const official = ${JSON.stringify(readOfficial())};
  /* 非颜色语义变量不能赋给 color 探针（字体/动画/阴影/圆角/宽度等），其解析由 theme-check 静态覆盖保证 */
  const NON_COLOR = /font-family|transition|shadow|border-radius|layout-space|font-size|sidebar-width|pdf-offset|mindmap-.*-width|body-background-hl|select-background|emoji|kbd/i;
  /* 官方设计值边界：值为 initial/inherit/CSS-wide 关键字或长度，color 探针必然回退，非缺失 */
  const BOUNDARY = new Set([
    '--b3-toolbar-left-mac',
    '--b3-mindmap-line-hover-color', '--b3-mindmap-line-selected-color',
    '--b3-mindmap-relation-hover-color', '--b3-mindmap-relation-selected-color',
    '--b3-mindmap-summary-hover-color', '--b3-mindmap-summary-selected-color',
    '--b3-protyle-inline-strong-color', '--b3-protyle-inline-em-color',
    '--b3-protyle-inline-u-color', '--b3-protyle-inline-s-color',
  ]);
  const colorVars = official.filter((v) => !NON_COLOR.test(v) && !BOUNDARY.has(v));
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;';
  const holder = document.createElement('div');
  holder.style.color = 'rgb(250, 250, 251)';
  holder.appendChild(probe);
  document.body.appendChild(holder);
  const unresolved = [];
  for (const v of colorVars) {
    probe.style.color = 'rgb(1, 2, 3)';
    probe.style.setProperty('color', 'var(' + v + ')');
    const c = getComputedStyle(probe).color;
    if (c === 'rgb(250, 250, 251)') unresolved.push(v);
  }
  probe.remove(); holder.remove();
  return { total: official.length, colorProbed: colorVars.length, unresolved };
})()`;

function readOfficial() {
  // 从官方主题提取 --b3-* 变量名清单（theme-check 已验证覆盖，这里用于运行时探针）
  const txt = readFileSync(join(THEME_ROOT, '..', '..', '..', 'conf', 'appearance', 'themes', 'daylight', 'theme.css'), 'utf8')
    + readFileSync(join(THEME_ROOT, '..', '..', '..', 'conf', 'appearance', 'themes', 'midnight', 'theme.css'), 'utf8');
  return [...new Set([...txt.matchAll(/(--b3-[A-Za-z0-9-]+)\s*:/g)].map((m) => m[1]))];
}

const UI_ASSERT_JS = `(async () => {
  const cs = (el, prop) => el ? getComputedStyle(el)[prop] : null;
  const pick = (sel, prop) => cs(document.querySelector(sel), prop);
  const rootStyle = getComputedStyle(document.documentElement);
  const val = (name) => rootStyle.getPropertyValue(name).trim();
  const out = { vars: {}, ui: {}, editor: null, settings: null, blocks: null };
  out.vars.background = val('--b3-theme-background');
  out.vars.primary = val('--b3-theme-primary');
  out.vars.onBackground = val('--b3-theme-on-background');
  out.vars.mindmapLine = val('--b3-mindmap-line-color');
  out.vars.pdfBg1Light = val('--b3-pdf-background1-light');
  out.vars.fontBg5 = val('--b3-font-background5');
  out.ui.modeAttr = document.documentElement.getAttribute('data-theme-mode');
  out.ui.activeStyle = [...document.querySelectorAll('link[id^="theme-color-style"]')].map((x) => x.id);
  out.ui.toolbar = pick('#toolbar', 'backgroundColor');
  out.ui.toolbarVisible = !!document.querySelector('#toolbar');
  out.ui.minivlookToolbar = !!document.getElementById('minivlookToolbar');
  out.ui.dock = !!document.querySelector('.layout__dockl, .layout__dockr, #dockLeft');
  out.ui.fileTree = !!document.querySelector('.file-tree, [data-type="NodeFiletree"], .b3-list--files');
  const ed = document.querySelector('.protyle-wysiwyg');
  if (ed) {
    const h = ed.querySelector('.h1, [data-type="NodeHeading"][data-subtype="h1"]');
    const code = ed.querySelector('.code-block .hljs, .code-block pre');
    const table = ed.querySelector('table');
    const bq = ed.querySelector('[data-type="NodeBlockquote"]');
    out.editor = {
      present: true,
      fontSize: cs(ed, 'fontSize'),
      fontFamily: (cs(ed, 'fontFamily') || '').slice(0, 60),
      h1BorderTop: h ? cs(h, 'borderTopWidth') + ' ' + cs(h, 'borderTopColor') : null,
      codeBg: code ? cs(code.parentElement, 'backgroundColor') : null,
      tableEven: table ? cs(table.querySelector('tr:nth-child(2) td') || table, 'backgroundColor') : null,
      bqBorderLeft: bq ? cs(bq, 'borderLeftWidth') + ' ' + cs(bq, 'borderLeftColor') : null,
    };
  }
  const dlg = document.querySelector('.b3-dialog');
  out.settings = dlg ? { open: true, bg: cs(dlg, 'backgroundColor') } : { open: false };
  out.blocks = { wysiwygCount: document.querySelectorAll('.protyle-wysiwyg').length };
  return out;
})()`;

// ---------- 命令实现 ----------
async function setMode(cdp, m) {
  await evalJS(cdp, `document.documentElement.setAttribute('data-theme-mode', ${JSON.stringify(m)}); 'ok'`, false);
  await new Promise((ok) => setTimeout(ok, 400));
}

async function setStyle(cdp, href) {
  // 模拟 switchbutton：移除旧 theme-color-style link，加载新配色
  await evalJS(cdp, `(() => {
    document.querySelectorAll('link[id^="theme-color-style"]').forEach((x) => x.remove());
    if (${JSON.stringify(href)}) {
      const link = document.createElement('link');
      link.id = 'theme-color-style-Test';
      link.rel = 'stylesheet';
      link.href = ${JSON.stringify(href)};
      document.head.appendChild(link);
    }
    return 'ok';
  })()`, false);
  await new Promise((ok) => setTimeout(ok, 900));
}

const STYLES = [
  ['bug320', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-bug320.css'],
  ['Aurora', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-aurora.css'],
  ['Frost', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-frost.css'],
  ['fancy', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-fancy.css'],
  ['geek', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-geek.css'],
  ['hope', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-hope.css'],
  ['joint', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-joint.css'],
  ['note', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-note.css'],
  ['owl', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-owl.css'],
  ['solaris', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-solaris.css'],
  ['thinking', '/appearance/themes/mini-vlook/styles/vlook/vlook-30-thinking.css'],
];

const cdp = await connect();
try {
  if (cmd === 'smoke') {
    const ok = await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    const info = await evalJS(cdp, `(() => ({ mode: document.documentElement.getAttribute('data-theme-mode'), theme: window.siyuan?.config?.appearance?.themeLight, kernel: window.siyuan?.config?.system?.kernelVersion, wysiwyg: document.querySelectorAll('.protyle-wysiwyg').length, toolbar: !!document.getElementById('toolbar'), minivlookToolbar: !!document.getElementById('minivlookToolbar'), styleLinks: [...document.querySelectorAll('link[id^="theme-color-style"]')].map((x) => x.id) }))()`, false);
    console.log(JSON.stringify({ navigated: ok, info }, null, 2));
  } else if (cmd === 'probe') {
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    await setStyle(cdp, styleHref);
    await setMode(cdp, mode);
    const r = await evalJS(cdp, PROBE_JS);
    console.log(JSON.stringify({ style: styleHref, mode, ...r }, null, 2));
  } else if (cmd === 'ui') {
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    await setStyle(cdp, styleHref);
    await setMode(cdp, mode);
    const r = await evalJS(cdp, UI_ASSERT_JS);
    const shot = await screenshot(cdp, join(EVIDENCE_DIR, `${(styleHref ?? 'none').match(/vlook-30-([a-zA-Z0-9-]+)\.css/)?.[1] ?? 'none'}-${mode}.png`));
    console.log(JSON.stringify({ style: styleHref, mode, shot, ...r }, null, 2));
  } else if (cmd === 'blocks') {
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    const r = await evalJS(cdp, `(() => {
      const ed = document.querySelector('.protyle-wysiwyg');
      if (!ed) return null;
      const cs = (el, p) => el ? getComputedStyle(el)[p] : null;
      const types = {};
      ed.querySelectorAll('[data-type]').forEach((x) => { const t = x.getAttribute('data-type'); types[t] = (types[t] || 0) + 1; });
      const headings = [...ed.querySelectorAll('[data-type="NodeHeading"]')].slice(0, 6).map((h) => ({
        sub: h.getAttribute('data-subtype'),
        borderTop: cs(h, 'borderTopWidth') + ' ' + cs(h, 'borderTopColor'),
      }));
      const bq = ed.querySelector('[data-type="NodeBlockquote"]');
      const tbl = ed.querySelector('table');
      const cb = ed.querySelector('[data-type="NodeCodeBlock"]');
      const callout = ed.querySelector('[data-type="NodeCallout"]');
      return {
        types,
        headings,
        blockquote: bq ? { borderLeft: cs(bq, 'borderLeftWidth') + ' ' + cs(bq, 'borderLeftColor'), bg: cs(bq, 'backgroundColor') } : null,
        table: tbl ? { evenBg: cs(tbl.querySelector('tr:nth-child(2) td') || tbl, 'backgroundColor'), borderColor: cs(tbl, 'borderColor') } : null,
        codeBlock: cb ? { bg: cs(cb.querySelector('.hljs') || cb, 'backgroundColor'), font: (cs(cb, 'fontFamily') || '').slice(0, 40) } : null,
        callout: callout ? { borderLeft: cs(callout, 'borderLeftWidth') + ' ' + cs(callout, 'borderLeftColor') } : null,
        inlineCode: (() => { const c = ed.querySelector('code:not(.hljs)'); return c ? { bg: cs(c, 'backgroundColor'), color: cs(c, 'color') } : null; })(),
        strong: (() => { const s = ed.querySelector('[data-type="strong"]'); return s ? { fontWeight: cs(s, 'fontWeight'), color: cs(s, 'color') } : null; })(),
        kbd: (() => { const k = ed.querySelector('.b3-typography kbd, kbd'); return k ? { border: cs(k, 'borderTopWidth') + ' ' + cs(k, 'borderTopColor'), bg: cs(k, 'backgroundColor') } : null; })(),
      };
    })()`, false);
    console.log(JSON.stringify(r, null, 2));
  } else if (cmd === 'reset') {
    // 恢复默认（点击 bug320 按钮，清掉 note 记忆）
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    await evalJS(cdp, `document.getElementById('mvButtonBug320')?.click(); 'ok'`, false);
    await new Promise((ok) => setTimeout(ok, 1500));
    const links = await evalJS(cdp, `[...document.querySelectorAll('link[id^="theme-color-style"]')].map((x) => x.id)`, false);
    console.log(JSON.stringify({ links }));
  } else if (cmd === 'toolbar') {
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    const r = await evalJS(cdp, `JSON.stringify([...document.querySelectorAll('#toolbar [id]')].map((b) => ({ id: b.id, aria: b.getAttribute('aria-label') })).slice(0, 24))`, false);
    console.log(r);
  } else if (cmd === 'settings') {
    // 设置面板断言（headless 边界）：对话框无法聚焦打开 → 改为断言设置入口样式链
    // #minivlookToolbar 由 v-dock-settings.css 定义（background = --m-theme2-background 链），
    // 且 b3-dialog/b3-switch/b3-select 的样式全部经 --b3-* 集合（探针已覆盖）。
    const styleHref2 = process.argv[3];
    const mode2 = process.argv[4] ?? 'light';
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    await setStyle(cdp, styleHref2);
    await setMode(cdp, mode2);
    const r = await evalJS(cdp, `(() => {
      const cs = (el, p) => el ? getComputedStyle(el)[p] : null;
      const mt = document.getElementById('minivlookToolbar');
      const rootStyle = getComputedStyle(document.documentElement);
      return {
        minivlookToolbar: {
          present: !!mt,
          background: mt ? cs(mt, 'backgroundColor') : null,
          backgroundImage: mt ? (cs(mt, 'backgroundImage') || '').slice(0, 40) : null,
        },
        theme2Background: rootStyle.getPropertyValue('--m-theme2-background').trim(),
        settingsCssLoaded: [...document.styleSheets].some((s) => (s.href || '').includes('v-dock-settings')),
        dialogsStyled: rootStyle.getPropertyValue('--b3-dialog-shadow').trim().length > 0,
      };
    })()`, false);
    const shot = await screenshot(cdp, join(EVIDENCE_DIR, `settings-${(styleHref2 ?? 'none').match(/vlook-30-([a-zA-Z0-9-]+)\.css/)?.[1] ?? 'none'}-${mode2}.png`));
    console.log(JSON.stringify({ style: styleHref2, mode: mode2, shot, ...r }, null, 2));
  } else if (cmd === 'regress') {
    // P1 回归：点击 note 配色按钮 → 配置持久化 → 重载 → 自动恢复
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    const before = await evalJS(cdp, `(() => ({ btn: !!document.getElementById('mvButtonNote'), links: [...document.querySelectorAll('link[id^="theme-color-style"]')].map((x) => x.id) }))()`, false);
    await evalJS(cdp, `document.getElementById('mvButtonNote')?.click(); 'clicked'`, false);
    await new Promise((ok) => setTimeout(ok, 1500)); // 等 setItem 写配置（API 写文件 + 200ms 延时）
    const afterClick = await evalJS(cdp, `(() => ({ links: [...document.querySelectorAll('link[id^="theme-color-style"]')].map((x) => x.id), bodyMode: document.body.getAttribute('mini-vlook-mode') }))()`, false);
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va&re=${Date.now()}`);
    await new Promise((ok) => setTimeout(ok, 3000)); // 等主题 JS 应用保存的配色
    const afterReload = await evalJS(cdp, `(() => ({ links: [...document.querySelectorAll('link[id^="theme-color-style"]')].map((x) => x.id), bodyMode: document.body.getAttribute('mini-vlook-mode') }))()`, false);
    console.log(JSON.stringify({ before, afterClick, afterReload, pass: afterReload.links.includes('theme-color-style-MiniVook-note') }, null, 2));
  } else if (cmd === 'matrix') {
    await navigate(cdp, `${SIYUAN}/stage/build/desktop/?r=zh3l2va`);
    const results = [];
    for (const [name, href] of STYLES) {
      for (const m of ['light', 'dark']) {
        await setStyle(cdp, href);
        await setMode(cdp, m);
        const probe = await evalJS(cdp, PROBE_JS);
        const ui = await evalJS(cdp, UI_ASSERT_JS);
        await screenshot(cdp, join(EVIDENCE_DIR, `${name}-${m}.png`));
        results.push({ style: name, mode: m, unresolved: probe.unresolved.length, ui: { primary: ui.vars.primary, background: ui.vars.background, mindmapLine: ui.vars.mindmapLine, modeAttr: ui.ui.modeAttr, wysiwyg: ui.blocks.wysiwygCount, h1BorderTop: ui.editor?.h1BorderTop ?? null } });
        console.log(`${name}/${m}: unresolved=${probe.unresolved.length} primary=${ui.vars.primary} bg=${ui.vars.background} mindmap=${ui.vars.mindmapLine} wysiwyg=${ui.blocks.wysiwygCount}`);
      }
    }
    mkdirSync(EVIDENCE_DIR, { recursive: true });
    writeFileSync(join(EVIDENCE_DIR, 'matrix-results.json'), JSON.stringify(results, null, 2));
    const bad = results.filter((r) => r.unresolved > 0);
    console.log(`\\n== 矩阵汇总: ${results.length} 格, 探针未解析非零: ${bad.length} 格 ==`);
    process.exitCode = bad.length ? 1 : 0;
  }
} finally {
  cdp.ws.close();
}
