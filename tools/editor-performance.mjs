import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Measure the same isolated editor mutations with Daylight, a Git baseline
// and the workspace version. The SiYuan server supplies read-only CSS assets.
const [baseline, blockCount = '120'] = process.argv.slice(2);
if (!baseline || !/^[a-z\d][a-z\d._/-]*$/i.test(baseline) ||
    !/^\d+$/.test(blockCount) || Number(blockCount) < 40) {
  throw new Error('Usage: node tools/editor-performance.mjs <baseline-ref> [blocks-per-editor, >=40]');
}
const {chromium} = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url);
const siyuan = process.env.SIYUAN_URL ?? 'http://127.0.0.1:6806';
async function readHost(path) {
  const response = await fetch(new URL(path, siyuan), {signal:AbortSignal.timeout(10_000)});
  if (!response.ok) throw new Error(`SiYuan ${path} returned ${response.status}`);
  return response.text();
}
const official = await readHost('/appearance/themes/daylight/theme.css');
const html = await readHost('/stage/build/desktop/');
const basePaths = [...new Set(html.match(/\/stage\/build\/desktop\/base\.[a-z\d]+\.css/g))];
const bases = await Promise.all(basePaths.map(readHost));
if (!bases.some(css => css.includes('.protyle'))) throw Error('Installed SiYuan editor styles are required');
const changed = ['badge-color-visibility.js', 'status-capsule.js', 'theme-load-tooltipbutton.js'];
const old = new Map(changed.map(file => [file, execFileSync('git', ['show', baseline + ':script/' + file], {
  encoding:'utf8', cwd:fileURLToPath(root),
})]));
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://fixture').pathname.slice(1);
  if (path === 'base.css') { res.setHeader('Content-Type','text/css'); return res.end(bases.join('\n')); }
  if (path === 'daylight.css') { res.setHeader('Content-Type','text/css'); return res.end(official); }
  const [variant, ...parts] = path.split('/');
  const file = parts.join('/');
  if (!['default', 'before', 'after'].includes(variant)) { res.writeHead(404); return res.end(); }
  if (!file) {
    res.setHeader('Content-Type','text/html');
    return res.end('<!doctype html><html data-theme-mode="light" data-frontend="browser-desktop"><meta charset="utf-8">'
      + '<link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/daylight.css">'
      + (variant === 'default' ? '' : '<link rel="stylesheet" href="theme.css">')
      + '<div id="toolbar"></div><div id="layouts" class="layout">'
      + '<div class="layout__center"><div data-type="wnd"><div class="fn__flex"><ul class="layout-tab-bar"></ul></div>'
      + '<div class="layout-tab-container" id="tabs"></div></div></div></div>'
      + '<div id="status" class="status"><div class="status__counter">100 words</div></div>');
  }
  try {
    if (file.includes('..') || file.includes('%') || !/^(theme\.css$|(?:script|styles|assets|icon)\/)/.test(file)) {
      res.writeHead(404);
      return res.end();
    }
    const data = variant === 'before' && file.startsWith('script/') && old.has(parts.at(-1))
      ? old.get(parts.at(-1)) : readFileSync(new URL(file, root));
    res.setHeader('Content-Type', file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'application/octet-stream');
    res.end(data);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
let browser;
const results = [];
try {
  browser = await chromium.launch({headless:true, channel:'msedge'});
  for (let round = 0; round < 3; round++) {
    const variants = round === 1 ? ['after', 'before', 'default'] : ['default', 'before', 'after'];
    for (const variant of variants) for (const rate of [0, 10]) {
      const page = await browser.newPage({viewport:{width:1280,height:800}});
      try {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        await page.goto('http://127.0.0.1:' + server.address().port + '/' + variant + '/');
        await page.evaluate(async ({variant,rate,blockCount}) => {
          window.theme = {config:{}, eventTarget:new EventTarget()};
          window.siyuan = {config:{system:{workspaceDir:'/fixture'}}};
          const tabs = document.getElementById('tabs');
          const counter = document.querySelector('.status__counter').firstChild;
          const pause = () => new Promise(requestAnimationFrame);
          function editor(serial) {
            const container = document.createElement('div');
            container.className = 'protyle';
            container.innerHTML = '<div class="protyle-toolbar fn__none"></div><div class="protyle-content"><div class="protyle-wysiwyg">'
              + Array.from({length:blockCount}, (_, index) => '<div class="p" data-type="NodeParagraph" data-node-id="doc-'+serial+'-'+index+'">'
                + '<div contenteditable="true" spellcheck="false">'+(rate && index % rate === 0
                  ? '<span data-type="em">label</span><span data-type="em code">badge</span><span data-type="em sub">Gn</span>'
                  : 'Ordinary paragraph with enough text to resemble editor content ' + index) + '</div>'
                + '<div class="protyle-attr"></div></div>').join('') + '</div></div>';
            return container;
          }
          tabs.append(editor(0),editor(1));
          tabs.firstElementChild.hidden = true;
          window.warmup = async () => { for(let i=0;i<6;i++) await pause(); };
          if (variant !== 'default') {
            const {createShellLayout} = await import('./script/shell-layout.js');
            const {createContentStyle} = await import('./script/content-style.js');
            const {VLookPluginEnter} = await import('./script/theme-vlook-plugin.js');
            const toolbar = await import('./script/theme-load-tooltipbutton.js');
            VLookPluginEnter.items = [{name:'wz-label',tooltip:{isShow:true,title:'Badge',icon:''}}];
            createContentStyle();
            createShellLayout(document.getElementById('layouts'), document.getElementById('toolbar'));
            if (variant === 'before') {
              toolbar.appendToolbarBtn();
              document.addEventListener('selectionchange', () => toolbar.appendToolbarBtn());
            } else toolbar.mountEditorToolbarButtons();
          }
          await window.warmup();
          window.run = async phase => {
            const durations = [];
            for (let i=0;i<(phase==='edit'?36:8);i++) {
              await pause();
              const start = performance.now();
              if (phase==='edit') {
                const block = tabs.lastElementChild.querySelector('.protyle-wysiwyg').children[1+i];
                const line = block.firstElementChild;
                line.focus({preventScroll:true});
                const selection = getSelection();
                selection.collapse(line, line.childNodes.length);
                if (line.firstChild.nodeType === 3) line.firstChild.data += '!';
                else line.firstElementChild.firstChild.data += '!';
                if (i % 6 === 0) block.lastElementChild.append(document.createElement('span'));
                counter.data = 101+i+' words';
              } else {
                tabs.lastElementChild.hidden = true;
                tabs.firstElementChild.remove();
                tabs.append(editor(i+2));
              }
              await pause(); await pause();
              durations.push(performance.now()-start);
            }
            return durations;
          };
        }, {variant,rate,blockCount:Number(blockCount)});
        for (const phase of ['edit','switch']) {
          const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({name,value})=>[name,value]));
          const start = await read();
          const times = await page.evaluate(phase => window.run(phase),phase);
          const end = await read();
          const work = Object.fromEntries(['TaskDuration','ScriptDuration','RecalcStyleDuration','LayoutDuration'].map(name=>[name,1000*(end[name]-start[name])/times.length]));
          results.push({variant,rate,phase,work,times});
        }
      } finally { await page.close(); }
    }
  }
  for (const variant of ['default','before','after']) for (const rate of [0,10]) for (const phase of ['edit','switch']) {
    const subset = results.filter(item => item.variant===variant&&item.rate===rate&&item.phase===phase);
    const times = subset.flatMap(item => item.times).sort((a,b)=>a-b);
    const median = key => subset.map(item=>item.work[key]).sort((a,b)=>a-b)[Math.floor(subset.length/2)].toFixed(2);
    console.log(JSON.stringify({variant,rate,phase,taskMs:median('TaskDuration'),scriptMs:median('ScriptDuration'),styleMs:median('RecalcStyleDuration'),layoutMs:median('LayoutDuration'),p50:times[Math.floor(times.length*.5)].toFixed(1),p95:times[Math.floor(times.length*.95)].toFixed(1)}));
  }
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
