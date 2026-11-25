#!/usr/bin/env node
/**
 * tools/cdp-test.mjs — mini-vlook 主题 UI 测试（CDP + computed-style 断言，ADR-007；须补充 Computer Use）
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
import { auditUI } from './ui-audit.mjs';

const CDP_HTTP = process.env.CDP_URL ?? 'http://127.0.0.1:9223';
const SIYUAN = process.env.SIYUAN_URL ?? 'http://127.0.0.1:64635';
const THEME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const EVIDENCE_DIR = resolve(process.env.EVIDENCE_DIR || join(THEME_ROOT, 'docs/notes/20261103_详细设计_布局与配色/evidence'));
const PAGE_URL = process.env.SIYUAN_PAGE_URL || `${SIYUAN}/stage/build/desktop/?r=zh3l2va`;

const cmd = process.argv[2] ?? 'smoke';
const styleHref = process.argv[3];
const mode = process.argv[4] ?? 'light';

// ---------- CDP 最小客户端（Node 24 原生 WebSocket） ----------
async function connect() {
  const res = await fetch(`${CDP_HTTP}/json/list`);
  const tabs = await res.json();
  let tab = tabs.find(t => t.type === 'page' && t.url.startsWith(SIYUAN));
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
    const timer = setTimeout(() => { pending.delete(id); err(new Error(`${method}: timed out`)); }, 15000);
    pending.set(id, m => { clearTimeout(timer); m.error ? err(new Error(m.error.message)) : ok(m.result); });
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
  throw new Error('SiYuan did not initialize');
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

async function waitFor(cdp, expression, label) {
  const start=Date.now();
  while(Date.now()-start<12000){
    if(await evalJS(cdp,expression))return;
    await new Promise(ok=>setTimeout(ok,100));
  }
  throw new Error(`${label}: prerequisite not reached`);
}
async function setMode(cdp,value){
  await evalJS(cdp,`document.documentElement.dataset.themeMode=${JSON.stringify(value)}`);
  await new Promise(ok=>setTimeout(ok,50));
}
async function key(cdp,key,code,modifiers=0){
  await cdp.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,modifiers});
  await cdp.send('Input.dispatchKeyEvent',{type:'keyUp',key,code,modifiers});
}
async function openSettings(cdp){
  if(await evalJS(cdp,`!!document.querySelector('.b3-dialog [role="dialog"]')`))return;
  await key(cdp,'p','KeyP',1);
  await waitFor(cdp,`!!document.querySelector('.b3-dialog [role="dialog"] input.b3-text-field')`,'actual settings');
}
async function closeSettings(cdp){
  if(await evalJS(cdp,`!!document.querySelector('.b3-dialog [role="dialog"]')`))await key(cdp,'Escape','Escape');
}
async function setStyle(cdp,href){
  if(!href)return;
  const id=await evalJS(cdp,`(async()=>{const {themeColorOptions}=await import('/appearance/themes/mini-vlook/script/theme-load-switchbutton.js');return themeColorOptions.find(o=>o.href===${JSON.stringify(href)})?.id;})()`);
  if(!id)throw Error(`Unknown palette href: ${href}`);
  await evalJS(cdp,`document.getElementById(${JSON.stringify(id)}).click()`);
  await waitFor(cdp,`document.querySelector('link[topicfilter=${JSON.stringify(id)}]')?.media==='all' && !document.querySelector('link[data-mini-vlook-pending]')`,'palette load');
  return id;
}
async function audit(cdp,options){
  return evalJS(cdp,`(${auditUI.toString()})(${JSON.stringify(options)})`);
}
async function openMenu(cdp){
  await evalJS(cdp,`(()=>{const t=document.getElementById('minivlookToolbar');if(!t)throw Error('Missing palette trigger');if(t.getAttribute('aria-expanded')!=='true')t.click();})()`);
}

const cdp=await connect();
let original;
try{
  await navigate(cdp,PAGE_URL);
  await waitFor(cdp,`!!document.getElementById('minivlookPaletteMenu')`,'theme initialization');
  original=await evalJS(cdp,`({mode:document.documentElement.dataset.themeMode,config:JSON.parse(JSON.stringify(window.theme.config)),href:document.querySelector('link[id^="theme-color-style"]')?.getAttribute('href')})`);
  const results=[];
  const run=async(name,options)=>{
    const check=await audit(cdp,options);
    const probe=await evalJS(cdp,PROBE_JS);
    if(probe.unresolved.length)check.failures.push(`Unresolved colors: ${probe.unresolved.join(',')}`);
    check.ok=check.failures.length===0;
    const shot=await screenshot(cdp,join(EVIDENCE_DIR,name+'.png'));
    results.push({name,...check,probe,shot});
    console.log(`${check.ok?'PASS':'FAIL'} ${name}: ${check.failures.join('; ')}`);
  };
  const name=(styleHref||'current').match(/vlook-30-(.+)\.css/)?.[1]||'current';
  if(cmd==='matrix'){
    const palettes=await evalJS(cdp,`(async()=>{const {themeColorOptions}=await import('/appearance/themes/mini-vlook/script/theme-load-switchbutton.js');return themeColorOptions;})()`);
    for(const option of palettes)for(const m of ['light','dark']){
      await closeSettings(cdp);await setStyle(cdp,option.href);await setMode(cdp,m);await openMenu(cdp);
      await run(`${option.mode}-${m}-main`,{menu:true,blocks:true});
      await key(cdp,'Escape','Escape');await openSettings(cdp);
      await run(`${option.mode}-${m}-settings`,{settings:true});
    }
  }else if(['smoke','probe','ui','settings','blocks'].includes(cmd)){
    await setStyle(cdp,styleHref);await setMode(cdp,mode);
    if(cmd==='settings')await openSettings(cdp);
    if(cmd==='ui')await openMenu(cdp);
    await run(`${name}-${mode}-${cmd}`,{settings:cmd==='settings',menu:cmd==='ui',blocks:cmd==='blocks'});
  }else if(cmd==='toolbar'){
    console.log(JSON.stringify(await audit(cdp,{}),null,2));
  }else if(cmd==='regress'){
    await setStyle(cdp,'/appearance/themes/mini-vlook/styles/vlook/vlook-30-note.css');
    await waitFor(cdp,`(async()=>{const response=await fetch('/api/file/getFile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:'/data/snippets/MiniVlook.config.json'})});if(!response.ok)return false;const saved=await response.json();return saved.mvButtonNote==='1';})()`,'persisted palette before reload');
    await navigate(cdp,PAGE_URL);await waitFor(cdp,`document.body.getAttribute('mini-vlook-mode')==='note'`,'saved palette reload');
    await run('note-reload',{});
  }else if(cmd==='reset'){
    await setStyle(cdp,'/appearance/themes/mini-vlook/styles/vlook/vlook-30-x-bug320.css');
  }else throw Error(`Unknown command: ${cmd}`);
  mkdirSync(EVIDENCE_DIR,{recursive:true});writeFileSync(join(EVIDENCE_DIR,`${cmd}-results.json`),JSON.stringify(results,null,2));
  if(results.some(r=>!r.ok))process.exitCode=1;
}catch(error){console.error(error);process.exitCode=1;}
finally{
  try{
    if(original && cmd!=='reset'){
      await closeSettings(cdp);await setStyle(cdp,original.href);await setMode(cdp,original.mode);
      await evalJS(cdp,`(async()=>{window.theme.config=${JSON.stringify(original.config)};const {setItems}=await import('/appearance/themes/mini-vlook/script/config.js');await setItems({});})()`);
    }
  }catch(error){console.error('Restore failed:',error);process.exitCode=1;}
  cdp.ws.close();
}
