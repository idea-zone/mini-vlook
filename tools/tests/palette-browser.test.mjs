import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditUI } from '../ui-audit.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
let server, browser, origin;
before(async () => {
  server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://test').pathname).replace('/appearance/themes/mini-vlook/', '/');
      const file = resolve(root, '.' + path);
      if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw Error('Outside fixture');
      res.setHeader('Content-Type', ({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.mjs':'text/javascript'})[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch {res.writeHead(404);res.end();}
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({ headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {channel:'msedge'}) });
});
after(async () => { await browser?.close(); await new Promise(ok => server?.close(ok)); });

async function fixture() {
  const page=await browser.newPage({ viewport:{width:1280,height:720},reducedMotion:'reduce' });
  const writes=[];
  await page.route('**/api/file/putFile',async route=>{
    const body=route.request().postDataBuffer().toString();
    const json=body.match(/\{[\s\S]*\}/)?.[0];
    const snapshot=JSON.parse(json);writes.push(snapshot);
    await page.evaluate(v=>localStorage.setItem('mini-vlook-test-config',JSON.stringify(v)),snapshot);
    await route.fulfill({json:{code:0}});
  });
  await page.goto(origin+'/tools/fixtures/palette.html');
  await page.waitForFunction(()=>window.ready);
  return {page,writes};
}
async function select(page,id){return page.evaluate(id=>controller.select(options.find(o=>o.id===id)),id);}
async function active(page){return page.evaluate(()=>document.querySelector('link[id^="theme-color-style"]')?.getAttribute('topicfilter'));}
function channels(value){
  if(value==='transparent')return [0,0,0,0];
  const values=value.match(/[\d.]+/g)?.map(Number);
  if(!values)throw Error(`Unknown computed color: ${value}`);
  if(value.startsWith('color(srgb'))return [...values.slice(0,3).map(v=>v*255),values[3]??1];
  return [...values.slice(0,3),values[3]??1];
}
function contrastRatio(a,b){
  const luminance=c=>channels(c).slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((v,n,i)=>v+n*[.2126,.7152,.0722][i],0);
  const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
function checkChromeInk(option,colors,min,message){
  if(option.toolbarForeground==='white')assert.equal(colors.color,'rgb(255, 255, 255)',message+': requested white');
  else {
    if(option.toolbarForeground==='graphite')assert.equal(colors.color,'rgb(48, 42, 29)',message+': stable graphite');
    assert(contrastRatio(colors.color,colors.background)>=min,message);
  }
}
function renderedColors(e){
  const parse=value=>{
    const n=value.match(/[\d.]+/g)?.map(Number);
    return value.startsWith('color(srgb ')?[...n.slice(0,3).map(v=>v*255),n[3]??1]:[...n.slice(0,3),n[3]??1];
  };
  const layers=[];
  for(let p=e;p;p=p.parentElement){
    const c=parse(getComputedStyle(p).backgroundColor);layers.push(c);
    if(c[3]===1)break;
  }
  let bg=layers.pop();
  while(layers.length){const c=layers.pop();bg=c.slice(0,3).map((v,i)=>v*c[3]+bg[i]*(1-c[3]));}
  return {color:getComputedStyle(e).color,background:`rgb(${bg.slice(0,3).join(',')})`};
}

test('default, real labels, keyboard navigation, same selection, outside close and viewport scrolling',async()=>{
  const {page,writes}=await fixture();
  try{
    assert.equal(await active(page),'mvButtonBug320');assert.equal(writes.length,0);
    assert.equal(await page.getByRole('menuitemradio',{includeHidden:true}).count(),11);
    const trigger=page.locator('#minivlookToolbar');
    await trigger.press('ArrowDown');assert.equal(await page.locator(':focus').getAttribute('id'),'mvButtonBug320');
    await page.keyboard.press('End');assert.equal(await page.locator(':focus').getAttribute('id'),'minivlookContentSettings');
    await page.keyboard.press('ArrowDown');assert.equal(await page.locator(':focus').getAttribute('id'),'mvButtonBug320');
    await page.keyboard.press('ArrowUp');assert.equal(await page.locator(':focus').getAttribute('id'),'minivlookContentSettings');
    await page.keyboard.press('Home');await page.keyboard.press('Space');
    assert.equal(await active(page),'mvButtonBug320');assert.equal(writes.length,0);assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    await trigger.click();await trigger.click();assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    await trigger.click();await page.keyboard.press('Escape');assert.equal(await page.locator(':focus').getAttribute('id'),'minivlookToolbar');
    await trigger.press('ArrowUp');assert.equal(await page.locator(':focus').getAttribute('id'),'minivlookContentSettings');
    await page.keyboard.press('Tab');assert.equal(await trigger.getAttribute('aria-expanded'),'false');
    await trigger.click();await page.locator('#outside').click();assert.equal(await trigger.getAttribute('aria-expanded'),'false');assert.equal(await page.locator(':focus').getAttribute('id'),'outside');
    await page.setViewportSize({width:320,height:200});await trigger.click();
    const bounds=await page.locator('#minivlookPaletteMenu').boundingBox();assert(bounds.x>=8&&bounds.y>=8&&bounds.x+bounds.width<=312&&bounds.y+bounds.height<=192);
    assert(await page.locator('#minivlookPaletteMenu').evaluate(e=>e.scrollHeight>e.clientHeight));
  }finally{await page.close();}
});

test('successful selection saves one complete snapshot and reload restores it',async()=>{
  const {page,writes}=await fixture();
  try{
    await page.locator('#minivlookToolbar').click();await page.locator('#mvButtonNote').press('Enter');
    await page.waitForFunction(()=>document.body.getAttribute('mini-vlook-mode')==='note');
    await page.waitForFunction(()=>localStorage.getItem('mini-vlook-test-config')?.includes('"mvButtonNote":"1"'));
    assert.equal(writes.length,1);assert.equal(writes[0].mvButtonNote,'1');assert.equal(Object.values(writes[0]).filter(v=>v==='1').length,1);
    await select(page,'mvButtonNote');assert.equal(writes.length,1);
    await page.reload();await page.waitForFunction(()=>window.ready);assert.equal(await active(page),'mvButtonNote');
  }finally{await page.close();}
});

test('MV-BUG-0060: tooltip suppression follows the body-level palette menu through close and unload', async () => {
  const {page} = await fixture();
  try {
    const trigger = page.locator('#minivlookToolbar');
    await page.evaluate(() => {
      document.body.insertAdjacentHTML('beforeend', '<div id="tooltip">Native tooltip</div>');
      document.getElementById('minivlookToolbar').setAttribute('aria-expanded', 'true');
    });
    const tooltip = page.locator('#tooltip');
    const visibility = () => tooltip.evaluate(node => getComputedStyle(node).visibility);
    assert.equal(await visibility(), 'visible', 'a hidden menu does not suppress native tooltips');
    await trigger.click();
    assert.equal(await visibility(), 'hidden');
    await tooltip.evaluate(node => node.replaceWith(node.cloneNode(true)));
    assert.equal(await visibility(), 'hidden', 'a recreated native tooltip is also suppressed');
    await page.keyboard.press('Escape');
    assert.equal(await visibility(), 'visible');
    await trigger.click();
    assert.equal(await visibility(), 'hidden');
    await page.evaluate(() => controller.destroy());
    assert.equal(await visibility(), 'visible');
  } finally { await page.close(); }
});

test('CSS load failure and stale completion preserve the active theme; last request wins',async()=>{
  const {page,writes}=await fixture();
  try{
    await page.route('**/vlook-30-note.css',r=>r.abort());
    assert.equal(await select(page,'mvButtonNote'),false);assert.equal(await active(page),'mvButtonBug320');assert.equal(writes.length,0);
    assert.equal(await page.locator('link[data-mini-vlook-pending]').count(),0);
    await page.unroute('**/vlook-30-note.css');
    let release, reached;const arrived=new Promise(ok=>reached=ok);
    await page.route('**/vlook-30-note.css',async r=>{reached();await new Promise(ok=>release=ok);try{await r.continue();}catch{}});
    const pending=select(page,'mvButtonNote');await arrived;
    assert.equal(await active(page),'mvButtonBug320');
    assert.equal(await select(page,'mvButtonFrost'),true);release();assert.equal(await pending,false);
    assert.equal(await active(page),'mvButtonFrost');assert.equal(writes.length,1);
    assert.equal(await page.locator('link[id^="theme-color-style"]').count(),1);
  }finally{await page.close();}
});

test('a stalled stylesheet times out without changing colors or config and can be retried',{timeout:20000},async()=>{
  const {page,writes}=await fixture();
  let release;
  try{
    let reached;const arrived=new Promise(ok=>reached=ok);
    await page.route('**/vlook-30-note.css',async r=>{reached();await new Promise(ok=>release=ok);try{await r.continue();}catch{}});
    await page.locator('#minivlookToolbar').click();
    const pending=select(page,'mvButtonNote');await arrived;
    assert.equal(await active(page),'mvButtonBug320');
    assert.equal(await pending,false);
    assert.equal(await active(page),'mvButtonBug320');assert.equal(writes.length,0);
    assert.equal(await page.locator('link[data-mini-vlook-pending]').count(),0);
    assert.match(await page.locator('[role=status]').textContent(),/加载失败/);
    assert.equal(await page.locator('#minivlookToolbar').getAttribute('aria-expanded'),'true');
    release();await page.unroute('**/vlook-30-note.css');
    assert.equal(await select(page,'mvButtonNote'),true);
    assert.equal(await active(page),'mvButtonNote');assert.equal(writes.length,1);
  }finally{release?.();await page.close();}
});

test('serialized writes, failed persistence retry and lifecycle cleanup',async()=>{
  const {page,writes}=await fixture();
  try{
    await page.unroute('**/api/file/putFile');
    let release, reached;const arrived=new Promise(ok=>reached=ok);let calls=0,inFlight=0,maxFlight=0;
    await page.route('**/api/file/putFile',async r=>{
      const n=++calls;maxFlight=Math.max(maxFlight,++inFlight);if(n===1){reached();await new Promise(ok=>release=ok);}inFlight--;
      await r.fulfill({json:{code:n===3?1:0,msg:'test save failure'}});
    });
    const first=select(page,'mvButtonNote');await arrived;
    const second=select(page,'mvButtonFrost');await page.waitForFunction(()=>document.body.getAttribute('mini-vlook-mode')==='Frost');
    assert.equal(calls,1);release();await Promise.all([first,second]);assert.equal(calls,2);assert.equal(maxFlight,1);
    await select(page,'mvButtonHope');assert.match(await page.locator('[role=status]').textContent(),/保存失败/);
    await select(page,'mvButtonHope');assert.equal(calls,4);
    await page.evaluate(async()=>{const {createPalette}=await import('/script/theme-palette.js');window.controller=createPalette(options);controller.mount();controller.mount();await controller.restore();});
    assert.equal(await page.locator('#minivlookToolbar').count(),1);assert.equal(await page.locator('#minivlookPaletteMenu').count(),1);
    let releasePending, pendingReached;const pendingArrived=new Promise(ok=>pendingReached=ok);
    await page.route('**/vlook-30-note.css',async r=>{pendingReached();await new Promise(ok=>releasePending=ok);try{await r.continue();}catch{}});
    const unloading=select(page,'mvButtonNote');await pendingArrived;
    await page.evaluate(()=>window.theme.eventTarget.dispatchEvent(new Event('destroy')));
    assert.equal(await unloading,false);releasePending();
    assert.equal(await page.locator('#minivlookToolbar,#minivlookPaletteMenu,link[data-mini-vlook-pending],link[id^="theme-color-style"]').count(),0);
    const residual=await page.evaluate(()=>['--m-ui-on-theme1','--m-ui-on-theme2','--m-ui-on-toolbar','--m-ui-theme1-rgb','--m-ui-theme2-rgb','--m-ui-on-tab','--m-ui-on-tab-active','--m-ui-on-nav-active','--m-ui-on-counter','--m-ui-on-counter-hover'].filter(name=>document.documentElement.style.getPropertyValue(name)));
    assert.deepEqual(residual,[]);
  }finally{await page.close();}
});

test('runtime checks reject missing settings, content samples, obscured and overflowing menus',async()=>{
  const {page}=await fixture();
  try{
    await select(page,'mvButtonNote'); // Keep the general contrast negative outside C39's explicit white policy.
    let result=await page.evaluate(auditUI,{shell:false,settings:true});
    assert.equal(result.ok,false);assert(result.failures.some(s=>s.includes('actual settings dialog')));
    await page.locator('#barWorkspace').evaluate(e=>{e.style.background='black';e.querySelector('.toolbar__text').style.color='black';});
    result=await page.evaluate(auditUI,{shell:true});assert(result.failures.some(s=>s.includes('workspace-label: contrast 1.00')));
    await page.locator('#barWorkspace').evaluate(e=>{e.removeAttribute('style');e.querySelector('.toolbar__text').removeAttribute('style');});
    result=await page.evaluate(auditUI,{shell:false,titlebar:true});assert.equal(result.ok,true,JSON.stringify(result.failures));
    await page.locator('#barWorkspace').evaluate(e=>e.style.color=getComputedStyle(e.parentElement).backgroundColor);
    result=await page.evaluate(auditUI,{shell:false,titlebar:true});assert(result.failures.some(s=>s.includes('native caption color: contrast 1.00')));
    await page.locator('#barWorkspace').evaluate(e=>e.removeAttribute('style'));
    await page.locator('.layout-tab-bar').first().evaluate(e=>e.style.setProperty('background-image','linear-gradient(red,blue)','important'));
    result=await page.evaluate(auditUI,{shell:false,titlebar:true});assert(result.failures.some(s=>s.includes('document image in title bar')));
    await page.locator('.layout-tab-bar').first().evaluate(e=>e.removeAttribute('style'));
    await page.locator('.layout-tab-bar').first().evaluate(e=>e.parentElement.style.setProperty('background','transparent','important'));
    result=await page.evaluate(auditUI,{shell:false,titlebar:true});assert.equal(result.ok,false);assert(result.failures.some(s=>s.includes('missing contextual surface')));
    await page.locator('.layout-tab-bar').first().evaluate(e=>e.parentElement.removeAttribute('style'));
    await page.locator('.layout-tab-bar').first().evaluate(e=>e.style.setProperty('background','gray','important'));
    result=await page.evaluate(auditUI,{shell:false,titlebar:true});assert.equal(result.ok,false);assert(result.failures.some(s=>s.includes('opaque group block')));
    await page.locator('.layout-tab-bar').first().evaluate(e=>e.removeAttribute('style'));
    result=await page.evaluate(auditUI,{shell:false,blocks:true});
    assert.equal(result.ok,true,JSON.stringify(result.failures));
    await page.locator('[data-type="NodeCodeBlock"]').evaluate(e=>e.remove());
    result=await page.evaluate(auditUI,{shell:false,blocks:true});assert.equal(result.ok,false);assert(result.failures.some(s=>s.includes('block code')));
    await page.locator('#minivlookToolbar').click();
    result=await page.evaluate(auditUI,{shell:false,menu:true});assert.equal(result.ok,true,JSON.stringify(result.failures));
    await page.evaluate(()=>{const cover=document.createElement('div');cover.id='cover';cover.style.cssText='position:fixed;inset:0;z-index:10000;background:white';document.body.append(cover);});
    result=await page.evaluate(auditUI,{shell:false,menu:true});assert.equal(result.ok,false);assert(result.failures.some(s=>s.includes('obscured')));
    await page.locator('#cover').evaluate(e=>e.remove());await page.locator('#minivlookPaletteMenu').evaluate(e=>e.style.left='-40px');
    result=await page.evaluate(auditUI,{shell:false,menu:true});assert.equal(result.ok,false);assert(result.failures.some(s=>s.includes('outside viewport')));
  }finally{await page.close();}
});

test('11 palettes × 2 modes resolve source colors, readable menu and keycaps in Chromium',async()=>{
  const {page}=await fixture();
  const reference=await browser.newPage();
  const results=[];
  const base='D:/P04Archive/a_installed/Typora/VLOOK-V2026.10';
  const custom={'bug320':'vlook-x-bug320.css',Aurora:'vlook-x-siyuan-aurora.css',Frost:'vlook-x-siyuan-frost.css'};
  try{
    const options=await page.evaluate(()=>window.options);
    for(const option of options)for(const mode of ['light','dark']){
      await select(page,option.id);await page.evaluate(mode=>document.documentElement.dataset.themeMode=mode,mode);
      await page.locator('#minivlookToolbar').click();
      await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--m-ui-on-theme2')!=='');
      let check=await page.evaluate(auditUI,{shell:false,titlebar:true,menu:true,blocks:true});
      assert.equal(check.ok,true,`${option.mode}/${mode}: ${check.failures.join('; ')}`);
      const other=page.locator('.minivlook-palette__item[aria-checked="false"]').first();
      await other.hover();
      check=await page.evaluate(auditUI,{shell:false,menu:true});
      assert.equal(check.ok,true,`${option.mode}/${mode}: hovered menu ${check.failures.join('; ')}`);
      await page.keyboard.press('ArrowDown');
      const focused=await page.locator('.minivlook-palette__item:focus-visible').evaluate(renderedColors);
      assert(contrastRatio(focused.color,focused.background)>=4.5,`${option.mode}/${mode}: focused menu text`);
      const helpers=await page.locator('.fixture-helper,.fixture-placeholder').evaluateAll(es=>es.map(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e.parentElement).backgroundColor})));
      for(const e of helpers)assert(contrastRatio(e.color,e.background)>=4.5,`${option.mode}/${mode}: helper text ${JSON.stringify(e)}`);
      await page.locator('.b3-select').press('Tab');
      const switchFocus=await page.locator('.b3-switch').evaluate(e=>({focused:e.matches(':focus-visible'),outline:getComputedStyle(e).outlineStyle,width:getComputedStyle(e).outlineWidth}));
      assert.deepEqual(switchFocus,{focused:true,outline:'solid',width:'2px'},`${option.mode}/${mode}: switch keyboard focus`);
      const focusColors=await page.locator('.b3-switch').evaluate(e=>({color:getComputedStyle(e).outlineColor,background:getComputedStyle(e.closest('.fixture-surface')).backgroundColor}));
      assert(contrastRatio(focusColors.color,focusColors.background)>=3,`${option.mode}/${mode}: switch focus contrast`);
      await page.locator('#minivlookToolbar').click();
      const checked=await page.locator('.b3-select option:checked').evaluate(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e).backgroundColor}));
      assert(contrastRatio(checked.color,checked.background)>=4.5,`${option.mode}/${mode}: selected option ${JSON.stringify(checked)}`);
      const accents=await page.evaluate(()=>{
        const p=document.createElement('i');document.body.append(p);
        const colors=['--b3-theme-primary','--m-theme2-background'].map(name=>{p.style.color=`var(${name})`;return getComputedStyle(p).color;});p.remove();return colors;
      });
      assert(channels(accents[0]).every((v,i)=>Math.abs(v-channels(accents[1])[i])<.001),`${option.mode}/${mode}: primary ${accents[0]} != accent ${accents[1]}`);
      const workspace=await page.locator('#barWorkspace .toolbar__text').evaluate(renderedColors);
      checkChromeInk(option,workspace,4.5,`${option.mode}/${mode}: workspace badge`);
      await page.locator('#barWorkspace').hover();
      const hoveredWorkspace=await page.locator('#barWorkspace .toolbar__text').evaluate(renderedColors);
      checkChromeInk(option,hoveredWorkspace,4.5,`${option.mode}/${mode}: hovered workspace badge`);
      const captionOnHover=await page.evaluate(auditUI,{shell:false,titlebar:true});
      assert.equal(captionOnHover.ok,true,`${option.mode}/${mode}: hovered caption ${captionOnHover.failures.join('; ')}`);
      await page.locator('#toolbarEdit').hover();
      const fallback=await page.locator('#windowControls .toolbar__item').evaluateAll(es=>es.map(e=>({color:getComputedStyle(e).color,background:getComputedStyle(e.closest('#toolbar')).backgroundColor})));
      assert.equal(fallback.length,3);
      for(const e of fallback)checkChromeInk(option,e,3,`${option.mode}/${mode}: fallback caption contrast`);
      if(option.mode==='Aurora')assert.notEqual(await page.locator('.protyle').evaluate(e=>getComputedStyle(e).backgroundImage),'none','editor texture retained');
      for(const e of await page.locator('.fixture-tab-pane .item__text').all()){
        const colors=await e.evaluate(renderedColors);
        checkChromeInk(option,colors,4.5,`${option.mode}/${mode}: solid notebook tab foreground`);
      }
      for(const e of await page.locator('.fixture-config-side .b3-list-item__text').all()){
        const c=await e.evaluate(renderedColors);assert(contrastRatio(c.color,c.background)>=4.5,'settings retains its surface policy');
      }
      let compared=0;
      if(option.mode!=='owl'){
        const file=custom[option.mode]?`${base}/${custom[option.mode]}`:`${base}/VLOOK-released-V2026.10.1/released/themes/vlook-${option.mode}-${mode}.css`;
        await reference.emulateMedia({colorScheme:mode});await reference.setContent(`<style>${await readFile(file,'utf8')}</style><span id="probe"></span>`);
        const side=mode==='dark'?'dk':'lg';
        const names=[['--d-bc','--db'],['--d-fc','--df'],['--pn-c','--pn-c'],['--ac-t1','--ac-t1'],['--ac-t2','--ac-t2'],['--kbd-c','--kbd-c'],['--h-bg-end','--h-bg-end']];
        for(const [target,source] of names){
          const expected=await reference.evaluate(({name})=>{const p=document.getElementById('probe');p.style.color=`var(${name})`;return getComputedStyle(p).color;},{name:source+'-'+side});
          const actual=await page.evaluate(({name})=>{const p=document.createElement('i');p.style.color=`var(${name})`;document.body.append(p);const value=getComputedStyle(p).color;p.remove();return value;},{name:target+'-'+side});
          assert(channels(actual).every((v,i)=>Math.abs(v-channels(expected)[i])<.001),`${option.mode}/${mode}/${target}: ${actual} != ${expected}`);compared++;
        }
      }
      results.push({palette:option.mode,mode,compared,ok:check.ok,measurements:check.measurements});
      if(process.env.EVIDENCE_DIR){await mkdir(process.env.EVIDENCE_DIR,{recursive:true});await page.screenshot({path:resolve(process.env.EVIDENCE_DIR,`${option.mode}-${mode}-fixture.png`),fullPage:true});}
      await page.locator('#minivlookToolbar').click();
    }
    if(process.env.EVIDENCE_DIR)await writeFile(resolve(process.env.EVIDENCE_DIR,'computed-matrix.json'),JSON.stringify(results,null,2));
  }finally{await reference.close();await page.close();}
});

test('detached title bar keeps host density and readable tabs in every palette and mode',async()=>{
  const {page}=await fixture();
  try{
    await page.evaluate(()=>{
      controller.destroy();
      document.documentElement.dataset.frontend='desktop-window';document.body.className='body--window body--windows';
      document.documentElement.classList.add('window-controls-overlay');
      const toolbar=document.getElementById('toolbar');toolbar.removeAttribute('id');toolbar.className='toolbar__window';
      toolbar.innerHTML='<div class="toolbar__window-drag"></div><div id="pinWindow" class="toolbar__item"><svg></svg></div><div class="window-controls-overlay__placeholder"></div>';
      const density=document.createElement('style');density.textContent='.layout-tab-bar {height:34px}';document.head.append(density);
    });
    await page.evaluate(async()=>{const {createPalette}=await import('/script/theme-palette.js');window.controller=createPalette(options);await controller.restore();controller.mount();controller.mount();});
    assert.equal(await page.locator('#minivlookToolbar').count(),1);
    assert.equal(await page.locator('#toolbarEdit,#windowControls').count(),0,'must use the actual detached anchor');
    for(const option of await page.evaluate(()=>options))for(const mode of ['light','dark']){
      await select(page,option.id);await page.evaluate(mode=>document.documentElement.dataset.themeMode=mode,mode);
      await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--m-ui-on-tab')!=='');
      const result=await page.evaluate(auditUI,{shell:true,titlebar:true});assert.equal(result.ok,true,`${option.mode}/${mode}: ${result.failures.join('; ')}`);
      await page.locator('#minivlookToolbar').press('Enter');
      const menu=await page.evaluate(auditUI,{shell:false,menu:true});assert.equal(menu.ok,true,`${option.mode}/${mode}: detached menu ${menu.failures.join('; ')}`);
      await page.keyboard.press('Escape');
      const badge=await page.locator('#minivlookToolbar svg').evaluate(renderedColors);
      checkChromeInk(option,badge,3,`${option.mode}/${mode}: detached palette icon`);
      const geometry=await page.locator('#minivlookToolbar').evaluate(e=>{const b=e.getBoundingClientRect(),s=e.querySelector('svg').getBoundingClientRect();return {height:b.height,width:b.width,offset:Math.abs(s.top+s.height/2-b.top-b.height/2)};});
      assert.deepEqual(geometry,{height:24,width:24,offset:0},'palette badge stays centered despite host WCO control minimum height');
      assert.equal(await page.locator('.layout-tab-bar').first().evaluate(e=>getComputedStyle(e).height),'34px','host compact density must win');
      const tabs=await Promise.all((await page.locator('.layout-tab-bar .item__text').all()).map(e=>e.evaluate(renderedColors)));
      for(const e of tabs)checkChromeInk(option,e,4.5,`${option.mode}/${mode}: detached tab text`);
    }
  }finally{await page.close();}
});

test('host tab geometry aligns the sidebar and editor at both densities without selected-tab jumps',async()=>{
  const {page}=await fixture();
  try{
    await page.evaluate(()=>document.body.classList.add('body--toolbar-hide'));
    for(const width of [1280,1920])for(const density of ['default','compact']){
      await page.setViewportSize({width,height:720});
      await page.evaluate(d=>document.documentElement.dataset.uiDensity=d,density);
      const expected=density==='compact'?34:42;
      const bars=await page.locator('.fixture-tab-pane > .fn__flex').boundingBox();
      assert.equal(bars.height,expected,`${width}/${density}: host row height`);
      const sizes=await page.locator('.fixture-tab-pane .item').evaluateAll(es=>es.map(e=>({height:e.getBoundingClientRect().height,idle:!e.matches('.item--focus,.item--readonly'),readonly:e.matches('.item--readonly')})));
      assert(sizes.every(e=>e.height===(e.readonly?28:(density==='compact'?28:32)-(e.idle?8:0))),'bookmark heights and independent 28px action group preserve the host row');
      const result=await page.evaluate(auditUI,{shell:false,topChrome:true});assert(result.ok,JSON.stringify(result.failures));
      await page.locator('.fixture-tab-pane .item').first().click();
      assert.equal((await page.locator('.fixture-tab-pane > .fn__flex').boundingBox()).height,expected);
    }
    await page.evaluate(()=>{
      document.documentElement.dataset.uiDensity='default';
      document.querySelector('.item--readonly').style.minHeight='42px';
      document.querySelector('.item--readonly').style.marginBottom='0px';
      document.querySelector('.layout-tab-bar--readonly').style.height='51px';
    });
    let result=await page.evaluate(auditUI,{shell:false,topChrome:true});
    assert(!result.ok&&result.failures.some(s=>s.includes('top alignment: sidebar/editor differ by 9.00px')),`must reject the original 9px regression: ${JSON.stringify(result)}`);
    await page.locator('.item--readonly,.layout-tab-bar--readonly').evaluateAll(es=>es.forEach(e=>e.removeAttribute('style')));
    await page.locator('.layout__dockl').evaluate(e=>e.remove());
    await page.locator('#minivlookToolbar').evaluate(e=>e.remove());
    result=await page.evaluate(auditUI,{shell:false,topChrome:true});
    assert(!result.ok&&result.failures.some(s=>s.includes('top sidebar'))&&result.failures.some(s=>s.includes('top button minivlookToolbar')));
  }finally{await page.close();}
});

test('11 palettes × 2 modes have quiet idle tabs/buttons and readable hover, focus, press and open states',async()=>{
  const {page}=await fixture();
  try{
    await page.evaluate(()=>document.body.classList.add('body--toolbar-hide'));
    for(const option of await page.evaluate(()=>options))for(const mode of ['light','dark']){
      await select(page,option.id);await page.evaluate(m=>document.documentElement.dataset.themeMode=m,mode);
      await page.locator('#outside').click();
      const idleTab=await page.locator('.layout-tab-bar .item:not(.item--focus):not(.item--readonly)').evaluate(e=>getComputedStyle(e).backgroundColor);
      assert.equal(channels(idleTab)[3],1,`${option.mode}/${mode}: inactive bookmark has a solid surface`);
      const active=await page.locator('.layout-tab-bar .item--focus').evaluate(e=>getComputedStyle(e).boxShadow);
      assert.equal(active,'none',`${option.mode}/${mode}: flat current bookmark has no card shadow`);
      assert.doesNotMatch(active,/inset/,`${option.mode}/${mode}: no former inset underline`);
      for(const id of ['minivlookToolbar']){
        const button=page.locator('#'+id),icon=button.locator('svg');
        const idle=await button.evaluate(e=>getComputedStyle(e).backgroundColor);
        assert.equal(channels(idle)[3],0,`${option.mode}/${mode}/${id}: transparent idle`);
        for(const state of ['hover','focus','press']){
          if(state==='hover')await button.hover();
          if(state==='focus'){await page.locator('#outside').hover();await button.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');}
          if(state==='press'){await button.hover();await page.mouse.down();}
          const c=await icon.evaluate(renderedColors);
          checkChromeInk(option,c,3,`${option.mode}/${mode}/${id}/${state}: icon foreground`);
          const cs=await button.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,outline:getComputedStyle(e).outlineStyle,parent:getComputedStyle(e).color}));
          assert.equal(channels(cs.bg)[3],state==='focus'?0:1,`${option.mode}/${mode}/${id}/${state}: state surface`);
          if(state==='focus')assert.equal(cs.outline,'solid');
          if(state==='press')await page.mouse.up();
        }
        if(id==='minivlookToolbar'){
          // The pressed state above opens the real menu; its open surface must stay readable.
          if(await button.getAttribute('aria-expanded')==='false')await button.click();
          const c=await icon.evaluate(renderedColors);checkChromeInk(option,c,3,'open palette trigger');
          const result=await page.evaluate(auditUI,{shell:false,menu:true,topChrome:true});assert(result.ok,JSON.stringify(result.failures));
          await page.keyboard.press('Escape');
        }
        await page.locator('#outside').click();
      }
      const tab=page.locator('.layout-tab-bar .item:not(.item--focus):not(.item--readonly)');
      await tab.hover();const c=await tab.locator('.item__text').evaluate(renderedColors);
      checkChromeInk(option,c,4.5,`${option.mode}/${mode}: hovered tab foreground`);
    }
  }finally{await page.close();}
});

test('delayed detached toolbar mounts once and unloading cancels the pending observer',async()=>{
  const {page}=await fixture();
  try{
    await page.evaluate(async()=>{
      controller.destroy();document.getElementById('toolbar').remove();
      const {createPalette}=await import('/script/theme-palette.js');window.controller=createPalette(options);
      controller.mount();controller.mount();
    });
    assert.equal(await page.locator('#minivlookToolbar,#minivlookPaletteMenu').count(),0);
    await page.evaluate(()=>{const bar=document.createElement('div');bar.className='toolbar__window';bar.innerHTML='<div class="toolbar__window-drag"></div><div id="pinWindow" class="toolbar__item"><svg></svg></div>';document.body.append(bar);});
    await page.locator('#minivlookToolbar').waitFor();
    assert.equal(await page.locator('#minivlookToolbar').count(),1);assert.equal(await page.locator('#minivlookPaletteMenu').count(),1);
    await page.evaluate(async()=>{
      controller.destroy();document.querySelector('.toolbar__window').remove();
      const {createPalette}=await import('/script/theme-palette.js');window.controller=createPalette(options);controller.mount();controller.destroy();
      const bar=document.createElement('div');bar.className='toolbar__window';bar.innerHTML='<div id="pinWindow" class="toolbar__item"></div>';document.body.append(bar);
    });
    assert.equal(await page.locator('#minivlookToolbar,#minivlookPaletteMenu').count(),0);
  }finally{await page.close();}
});

test('MV-BUG-0036/C39: white chrome persists across reload, rejects black regressions and releases with palette/unload',async()=>{
  const {page}=await fixture();
  try{
    for(const id of ['mvButtonBug320','mvButtonAurora','mvButtonFrost'])for(const mode of ['light','dark']){
      await select(page,id);await page.evaluate(m=>document.documentElement.dataset.themeMode=m,mode);
      await page.locator('#outside').click();
      const result=await page.evaluate(auditUI,{shell:false,titlebar:true});
      assert(result.ok,JSON.stringify(result.failures));
      assert.equal(result.measurements.caption.policy,'requested-white-toolbar');
      await page.locator('#barWorkspace .toolbar__text').evaluate(e=>e.style.color='black');
      const wrong=await page.evaluate(auditUI,{shell:true,titlebar:true});
      assert(wrong.failures.some(s=>s.includes('requested white')),'black text must fail the explicit color policy');
      await page.locator('#barWorkspace .toolbar__text').evaluate(e=>e.style.color='');
    }
    await page.reload();await page.waitForFunction(()=>window.ready);
    assert.equal(await active(page),'mvButtonFrost');
    assert.equal(await page.locator('#minivlookToolbar svg').evaluate(e=>getComputedStyle(e).color),'rgb(255, 255, 255)');
    await select(page,'mvButtonNote');
    assert.notEqual(await page.locator('#minivlookToolbar svg').evaluate(e=>getComputedStyle(e).color),'rgb(255, 255, 255)');
    await select(page,'mvButtonAurora');
    await page.evaluate(()=>controller.destroy());
    assert.equal(await page.locator('html').evaluate(e=>e.style.getPropertyValue('--m-ui-on-toolbar')),'');
    assert.equal(await page.locator('html').evaluate(e=>e.style.getPropertyValue('--m-control-toolbar-idle-fg')),'');
  }finally{await page.close();}
});

test('MV-BUG-0043/C41: legacy commands keep keyboard behavior without buttons or duplicate listeners',async()=>{
  const {page}=await fixture();
  try{
    const setup=async()=>page.evaluate(async()=>{
      window.siyuan={config:{system:{workspaceDir:'/fixture'},appearance:{mode:0}}};
      const {config}=await import('/script/vlook13/b320config.js');
      const {CodeLabelParse}=await import('/script/vlook13/codelabel-parse.js');
      const {mv}=await import('/script/domex.js');
      const {RenderVLook13}=await import('/script/vlook13/codelabel-custom.js');
      const {toolbarItemInit}=await import('/script/vlook13/ui.js');
      window.theme.elements=new Set();window.theme.clientMode='desktop';
      window.siyuan={config:{system:{workspaceDir:'/fixture'}}};
      window.legacyCalls=[];
      CodeLabelParse.prototype.render=function(){legacyCalls.push(this);};
      config.theme.codelabel.ptype=config.theme.codelabel.ptype.slice(0,1);config.theme.codelabel.render.enable=true;
      mv.GetSiyuanBlock=()=>document.getElementById('outside');
      for(const id of ['toolbar-theme-style-codelabel','toolbar-theme-style-codelabelrender']){
        toolbarItemInit({id,index:0,enable:true,label:{other:'Retired'},icon:'#iconTheme'},()=>{});
      }
      window.legacyConfig=config;window.initLegacy=RenderVLook13;
      RenderVLook13();RenderVLook13();
      toolbarItemInit({id:'fixture-new-plugin',index:1,enable:true,label:{other:'Plugin'},icon:'#iconTheme'},()=>{});
    });
    await setup();await page.waitForFunction(()=>legacyCalls.length===1);
    assert.equal(await page.locator('[id^="toolbar-theme-style-codelabel"]').count(),0);
    await page.evaluate(()=>legacyCalls.length=0);
    await page.keyboard.press('Control+Alt+0');
    assert.equal(await page.evaluate(()=>legacyConfig.theme.codelabel.render.enable),false);
    await page.keyboard.press('a');assert.equal(await page.evaluate(()=>legacyCalls.length),0);
    await page.keyboard.press('Control+0');await page.waitForFunction(()=>legacyCalls.length===1);
    await page.evaluate(()=>legacyCalls.length=0);
    await page.keyboard.press('Control+Alt+0');
    assert.equal(await page.evaluate(()=>legacyConfig.theme.codelabel.render.enable),true);
    await page.waitForFunction(()=>legacyCalls.length===1);
    const synchronous = await page.evaluate(() => {
      legacyCalls.length = 0;
      document.body.dispatchEvent(new KeyboardEvent('keyup', {key:'a', bubbles:true}));
      return legacyCalls.length;
    });
    assert.equal(synchronous,0,'ordinary key handling is deferred out of the key event');
    await page.waitForFunction(()=>legacyCalls.length===1);
    await page.evaluate(()=>{legacyCalls.length=0;theme.eventTarget.dispatchEvent(new Event('destroy'));});
    await page.keyboard.press('Control+Alt+0');await page.keyboard.press('Control+0');
    assert.equal(await page.evaluate(()=>legacyCalls.length),0,'unload removes hotkeys');
    await page.evaluate(()=>{initLegacy();theme.eventTarget.dispatchEvent(new Event('destroy'));});
    await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>legacyCalls.length),0,'unload cancels scheduled render');
    await page.reload();await page.waitForFunction(()=>window.ready);await setup();
    await page.waitForFunction(()=>legacyCalls.length===1);
    assert.equal(await page.locator('[id^="toolbar-theme-style-codelabel"]').count(),0,'reload does not recreate retired controls');
  }finally{await page.close();}
});
