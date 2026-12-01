import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditUI} from '../ui-audit.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url));
let server,browser,origin;
before(async()=>{
  server=createServer(async(req,res)=>{
    try{
      const path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace('/appearance/themes/mini-vlook/','/'));
      if(!path.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Outside fixture');
      res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript'})[extname(path)]||'application/octet-stream');
      res.end(await readFile(path));
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));origin=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({headless:true,channel:'msedge'});
});
after(async()=>{await browser?.close();await new Promise(ok=>server?.close(ok));});
async function fixture(count=20,custom=false,width=1280,height=720,deviceScaleFactor=1){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor});
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>console.error('Fixture page error:',e.message));
  await page.goto(`${origin}/tools/fixtures/shell.html?count=${count}${custom?'&custom':''}`);
  await page.waitForFunction(()=>window.ready);
  await page.waitForFunction(()=>hostReflows>=2);
  await page.waitForFunction(()=>document.getElementById('status').hasAttribute('data-mv-status-capsule'));
  return page;
}
async function audit(page,options){const result=await page.evaluate(auditUI,{shell:false,...options});assert.equal(result.ok,true,result.failures.join('\n'));return result;}
async function open(page){await page.locator('#barMore').click();await page.locator('#minivlookToolbarOverflow').waitFor({state:'visible'});}

test('MV-BUG-0024/25: both sides 0/5/20/50 preserve one row and every original command is reachable',async()=>{
  // High DPR is a layout regression input; it does not substitute for CU at 125% app zoom.
  for(const [width,height,dpr] of [[640,720,1],[1280,720,1],[1920,1080,1],[1536,864,1.25]])for(const count of [0,5,20,50]){
    const page=await fixture(count,false,width,height,dpr);
    try{
      await audit(page,{overflow:true});
      const ids=await page.locator('#barMore').getAttribute('data-hideids');
      const hidden=(ids||'').split(',').filter(Boolean);
      if(count===50)assert(hidden.length>0);
      for(const id of hidden.filter(id=>id.startsWith('plugin_'))){
        await open(page);
        assert(await page.evaluate(id=>document.getElementById(id)===originals.get(id),id));
        await page.locator(`#${id}`).click();
        await page.waitForFunction(()=>document.getElementById('minivlookToolbarOverflow').hidden);
        assert.equal(await page.evaluate(id=>counts[id],id),1);
      }
      assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('[id]')].map(n=>n.id)).size),await page.locator('[id]').count());
      // A ResizeObserver can schedule its last native reflow after the preceding
      // audit. Bound the settling phase and require four unchanged frames.
      const stable=await page.evaluate(async()=>{
        let previous=hostReflows,unchanged=0;
        for(let i=0;i<30;i++){
          await new Promise(requestAnimationFrame);
          if(hostReflows===previous)unchanged++;else unchanged=0;
          previous=hostReflows;
          if(unchanged>=4)return previous;
        }
        throw Error('native overflow observer did not settle in 30 frames');
      });
      await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
      assert.equal(await page.evaluate(()=>hostReflows),stable,'observer must settle');
    }finally{await page.close();}
  }
});

test('MV-BUG-0025: custom input/select retain identity, values, focus and editing keys in the popup',async()=>{
  const page=await fixture(20,true,900);
  try{
    await page.evaluate(()=>window.originalInput=originals.get('plugin_fixture_right_custom').querySelector('input'));
    await open(page);await audit(page,{overflow:true});
    const input=page.getByLabel('插件输入');await input.fill('输入仍保留');await input.press('Home');await input.press('ArrowRight');
    assert.equal(await page.locator(':focus').getAttribute('aria-label'),'插件输入');
    await page.getByLabel('插件下拉').selectOption('two');
    await input.press('Escape');await page.locator('#minivlookToolbarOverflow').waitFor({state:'hidden'});
    assert.equal(await page.locator(':focus').getAttribute('id'),'barMore');
    await open(page);
    assert.equal(await input.inputValue(),'输入仍保留');assert.equal(await page.getByLabel('插件下拉').inputValue(),'two');
    assert(await page.evaluate(()=>document.querySelector('[aria-label="插件输入"]')===originalInput));
    await page.getByRole('button',{name:'菜单外部',exact:true}).click();
    assert.equal(await page.locator('#minivlookToolbarOverflow').isVisible(),false);
    assert.equal(await page.locator(':focus').getAttribute('id'),'outside');
  }finally{await page.close();}
});

test('MV-BUG-0025: nested plugin menu keeps its anchor, and Escape dismisses the inner popup first',async()=>{
  const page=await fixture(50,false,900);
  try{
    await page.evaluate(()=>{addFixtureButton('right','child',{child:true});hostLayout()});
    await page.waitForFunction(()=>document.getElementById('barMore').dataset.hideids.includes('plugin_fixture_right_child'));
    await open(page);await page.locator('#plugin_fixture_right_child').click();
    await page.locator('#childMenu').waitFor({state:'visible'});
    assert(await page.locator('#minivlookToolbarOverflow').isVisible());
    assert(await page.evaluate(()=>document.getElementById('minivlookToolbarOverflow').contains(document.getElementById('plugin_fixture_right_child'))));
    await page.keyboard.press('Escape');assert.equal(await page.locator('#childMenu').isVisible(),false);assert(await page.locator('#minivlookToolbarOverflow').isVisible());
    await page.keyboard.press('Escape');assert.equal(await page.locator('#minivlookToolbarOverflow').isVisible(),false);
    assert.equal(await page.evaluate(()=>counts.plugin_fixture_right_child),1);
  }finally{await page.close();}
});

test('MV-BUG-0025: dynamic deletion, user visibility, resize and unload restore only surviving controls',async()=>{
  const page=await fixture(20,true,900);
  try{
    await open(page);
    await page.evaluate(()=>document.getElementById('plugin_fixture_right_0').remove());
    await page.waitForFunction(()=>document.getElementById('minivlookToolbarOverflow').hidden);
    assert.equal(await page.locator('#plugin_fixture_right_0').count(),0);
    await page.evaluate(()=>{document.getElementById('plugin_fixture_right_1').dataset.entryHidden='true';window.dispatchEvent(new Event('siyuan-entry-visibility'))});
    await page.waitForFunction(()=>!document.getElementById('barMore').dataset.hideids.split(',').includes('plugin_fixture_right_1'));
    await open(page);assert.equal(await page.locator('#minivlookToolbarOverflow #plugin_fixture_right_1').count(),0);
    await page.setViewportSize({width:1280,height:720});await page.waitForFunction(()=>document.getElementById('minivlookToolbarOverflow').hidden);
    await open(page);
    await page.evaluate(()=>overflow.destroy());
    assert.equal(await page.locator('#minivlookToolbarOverflow').count(),0);
    assert(await page.evaluate(()=>[...originals.values()].filter(n=>n.isConnected).every(n=>n.parentElement===fixtureToolbar)));
    assert.equal(await page.locator('#barMore').getAttribute('aria-controls'),null);
    assert.equal(await page.locator('.minivlook-overflow__label').count(),0);
    assert.equal(await page.locator('#plugin_fixture_right_0').count(),0);
    await page.evaluate(async()=>{const {createToolbarOverflow}=await import('/script/toolbar-overflow.js');overflow=createToolbarOverflow(fixtureToolbar);window.sameController=createToolbarOverflow(fixtureToolbar)===overflow});
    assert(await page.evaluate(()=>sameController));assert.equal(await page.locator('#minivlookToolbarOverflow').count(),1);
    await page.reload();await page.waitForFunction(()=>window.ready);assert.equal(await page.locator('#minivlookToolbarOverflow').count(),1);
  }finally{await page.close();}
});

test('MV-BUG-0025: keyboard traversal preserves order, supports div commands, and cleans temporary attributes',async()=>{
  const page=await fixture(20,false,900);
  try{
    await page.evaluate(()=>{const n=addFixtureButton('right','div');const d=document.createElement('div');[...n.attributes].forEach(a=>d.setAttribute(a.name,a.value));d.innerHTML=n.innerHTML;d.onclick=n.onclick;n.replaceWith(d);originals.set(d.id,d);hostLayout()});
    await page.locator('#barMore').press('ArrowDown');await page.locator('#minivlookToolbarOverflow').waitFor({state:'visible'});
    await page.keyboard.press('End');assert.equal(await page.locator(':focus').getAttribute('id'),'barPlugins');
    await page.keyboard.press('Home');const first=await page.locator(':focus').getAttribute('id');
    await page.keyboard.press('ArrowUp');assert.equal(await page.locator(':focus').getAttribute('id'),'barPlugins');
    await page.keyboard.press('Home');assert.equal(await page.locator(':focus').getAttribute('id'),first);
    await page.locator('#plugin_fixture_right_div').press('Space');await page.waitForFunction(()=>document.getElementById('minivlookToolbarOverflow').hidden);
    assert.equal(await page.evaluate(()=>counts.plugin_fixture_right_div),1);
    assert.equal(await page.locator('#plugin_fixture_right_div').getAttribute('tabindex'),null);
    assert.equal(await page.locator('#plugin_fixture_right_div').getAttribute('role'),null);
  }finally{await page.close();}
});

test('MV-BUG-0022/23/24: menu child surfaces, panel joins and ordinary/custom toolbar styles',async()=>{
  const page=await fixture(5,false,1280);
  try{
    await page.evaluate(()=>document.getElementById('nativeMenu').classList.remove('fn__none'));
    await page.locator('#nativeMenu .b3-menu__item').first().hover();
    await audit(page,{nativeMenu:true,panels:true});
    assert.equal(await page.locator('#plugin_fixture_left_0').evaluate(n=>getComputedStyle(n).backgroundColor),'rgba(0, 0, 0, 0)');
    await page.locator('#plugin_fixture_left_0').evaluate(n=>n.style.backgroundColor='rgb(12, 34, 56)');
    assert.equal(await page.locator('#plugin_fixture_left_0').evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(12, 34, 56)');
    await page.evaluate(()=>document.querySelector('.layout__dockr').classList.add('layout--float'));
    assert.notEqual(await page.locator('.layout--float').evaluate(n=>getComputedStyle(n).borderTopLeftRadius),'0px');
  }finally{await page.close();}
});

test('MV-BUG-0026: arbitrary status/dock nodes, full/partial hidden status, and scrolling without collisions',async()=>{
  const page=await fixture(0,false,1280);
  try{
    for(const count of [0,5,20,50]){
      await page.evaluate(count=>configureBottom(count),count);await audit(page,{bottom:true});
      if(count===50){
        assert(await page.locator('#status').evaluate(n=>n.scrollWidth>n.clientWidth));
        await page.locator('#status').evaluate(n=>n.scrollLeft=n.scrollWidth);
        const last=page.locator('#status .fixture-status').last();assert(await last.isVisible());
        assert(await last.evaluate(n=>{const r=n.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}));
      }
      await page.evaluate(()=>document.getElementById('statusHelp').dataset.entryHidden='true');await audit(page,{bottom:true});
      await page.evaluate(()=>document.getElementById('status').classList.add('fn__none'));await audit(page,{bottom:true});
    }
  }finally{await page.close();}
});

test('MV-BUG-0029/30: content views stay readable in 22 palettes, and theme commands use native overflow',async()=>{
  const page=await fixture(0,false,1280);
  try{
    await page.evaluate(async()=>{
      window.theme.elements=new Set();window.theme.clientMode='desktop';
      window.siyuan={config:{system:{workspaceDir:'/fixture'}}};
      const {toolbarItemInit}=await import('/script/vlook13/ui.js');
      toolbarItemInit({id:'fixture-plugin-parse',index:1,enable:true,label:{other:'解析'},icon:'#iconFixture'},()=>counts.own=(counts.own||0)+1);
      toolbarItemInit({id:'fixture-plugin-render',index:0,enable:true,label:{other:'渲染'},icon:'#iconFixture'},()=>counts.render=(counts.render||0)+1);
      palette.mount();hostLayout();
    });
    const ids=['minivlookToolbar','fixture-plugin-render','fixture-plugin-parse'];
    await page.waitForFunction(()=>Boolean(document.getElementById('drag').compareDocumentPosition(document.getElementById('minivlookToolbar'))&Node.DOCUMENT_POSITION_FOLLOWING));
    const originals=await page.evaluate(ids=>{window.themeOriginals=ids.map(id=>document.getElementById(id));return ids},ids);
    for(let n=0;n<3;n++)await page.evaluate(()=>window.dispatchEvent(new CustomEvent('siyuan-topbar-change')));
    await page.waitForFunction(ids=>{
      const children=[...document.getElementById('toolbar').children].map(e=>e.id),more=children.indexOf('barMore');
      return children[more-1]==='minivlookToolbar'&&themeOriginals.every((e,i)=>e===document.getElementById(ids[i]));
    },originals);
    const options=await page.evaluate(async()=> (await import('/script/theme-load-switchbutton.js')).themeColorOptions);
    for(const option of options)for(const mode of ['light','dark']){
      await page.evaluate(async({option,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(option)}, {option,mode});
      await audit(page,{contentViews:true});
    }
    // Expanded controls force each own entry into the host's overflow without
    // assuming which small icon the native priority scan hides first.
    await page.evaluate(ids=>{configure(20);ids.forEach(id=>document.getElementById(id).style.minWidth='500px')},ids);
    await page.setViewportSize({width:640,height:720});
    await page.waitForFunction(()=>document.getElementById('barMore').dataset.hideids.split(',').includes('minivlookToolbar'));
    await open(page);await page.locator('#minivlookToolbar').click();await page.locator('#minivlookPaletteMenu').waitFor({state:'visible'});
    assert(await page.locator('#minivlookToolbarOverflow').isVisible());
    await page.keyboard.press('Escape');assert.equal(await page.locator('#minivlookPaletteMenu').isVisible(),false);assert(await page.locator('#minivlookToolbarOverflow').isVisible());
    await page.keyboard.press('Escape');assert.equal(await page.locator('#minivlookToolbarOverflow').isVisible(),false);
    await open(page);await page.locator('#fixture-plugin-parse').click();await page.waitForFunction(()=>counts.own===1);
    await open(page);await page.locator('#fixture-plugin-render').click();await page.waitForFunction(()=>counts.render===1);
    await page.evaluate(ids=>ids.forEach(id=>document.getElementById(id).style.removeProperty('min-width')),ids);
    await page.setViewportSize({width:1280,height:720});
    await page.waitForFunction(ids=>ids.every(id=>document.getElementById(id).parentElement.id==='toolbar'),ids);
    assert(await page.evaluate(ids=>themeOriginals.every((e,i)=>e===document.getElementById(ids[i]))&&
      Boolean(document.getElementById('drag').compareDocumentPosition(document.getElementById('minivlookToolbar'))&Node.DOCUMENT_POSITION_FOLLOWING),ids));
  }finally{await page.close();}
});

test('MV-BUG-0027: absent prerequisites, occlusion, bounds and collisions are real audit failures',async()=>{
  const page=await fixture(20,false,900);
  try{
    assert.equal((await page.evaluate(auditUI,{shell:false,nativeMenu:true,settings:true})).ok,false);
    await open(page);
    await page.evaluate(()=>{const cover=document.createElement('div');cover.id='cover';cover.style='position:fixed;inset:0;z-index:99999;background:white';document.body.append(cover)});
    assert((await page.evaluate(auditUI,{shell:false,overflow:true})).failures.some(s=>s.includes('obscured')));
    await page.locator('#cover').evaluate(n=>n.remove());
    await page.locator('#minivlookToolbarOverflow').evaluate(n=>n.style.left='-30px');
    assert((await page.evaluate(auditUI,{shell:false,overflow:true})).failures.some(s=>s.includes('outside viewport')));
    await page.evaluate(()=>{overflow.close();document.getElementById('status').style.cssText='position:absolute;right:0;bottom:60px;width:100px;height:70px'});
    assert.equal((await page.evaluate(auditUI,{shell:false,bottom:true})).ok,false);
    await page.locator('#status').evaluate(n=>n.remove());
    assert((await page.evaluate(auditUI,{shell:false,bottom:true})).failures.some(s=>s.includes('required element missing')));
  }finally{await page.close();}
});


test('MV-BUG-0026/0034 C76: 44 palettes/densities use a 24px capsule and hide only to Dock',async()=>{
 const page=await fixture(0,false,1280);await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>configureBottom(0));
 try{
  const options=await page.evaluate(async()=> (await import('/script/theme-load-switchbutton.js')).themeColorOptions);
  for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact']){
   await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)}, {option,mode,density});
   await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
   const m=await page.evaluate(()=>{const s=document.getElementById('status'),r=s.getBoundingClientRect(),c=document.querySelector('.layout__center').getBoundingClientRect();return {height:r.height,right:c.right-r.right,bottom:c.bottom-r.bottom,radius:getComputedStyle(s).borderRadius,border:getComputedStyle(s).borderTopWidth,layout:document.getElementById('layouts').getBoundingClientRect().bottom,viewport:innerHeight}});
   assert.equal(m.height,24);assert.equal(m.radius,'12px');assert.equal(m.border,'0px');assert.equal(m.right,8);assert.equal(m.bottom,14);assert.equal(m.layout,m.viewport-8);
   await audit(page,{bottom:true});
   await page.locator('#status').evaluate(e=>e.classList.add('fn__none'));
   assert(await page.locator('#barDock').isVisible());assert.equal(await page.locator('#statusHelp').isVisible(),false);assert.equal(await page.locator('.status__counter').isVisible(),false);
   await page.locator('#status').evaluate(e=>e.classList.remove('fn__none'));
  }
 }finally{await page.close()}
});

test('MV-BUG-0060/C99: word count updates do not remeasure a stable layout', async () => {
  const page = await fixture(0);
  try {
    const measured = await page.evaluate(async () => {
      const status = document.getElementById('status');
      const counter = status.querySelector('.status__counter');
      const settle = async () => {
        for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
      };
      configureBottom(0);
      counter.textContent = '100 words';
      status.style.setProperty('width', '180px', 'important');
      await settle();
      const layouts = document.getElementById('layouts');
      const read = layouts.getBoundingClientRect.bind(layouts);
      let count = 0;
      layouts.getBoundingClientRect = () => { count++; return read(); };
      try {
        counter.textContent = '101 words';
        await settle();
        counter.firstChild.data = '102 words';
        await settle();
        const duringTyping = count;
        status.classList.add('fn__none');
        await settle();
        return {duringTyping, visibilityRefreshed: count > duringTyping};
      } finally {
        delete layouts.getBoundingClientRect;
      }
    });
    assert.deepEqual(measured, {duringTyping: 0, visibilityRefreshed: true});
  } finally { await page.close(); }
});

test('MV-BUG-0026: status icons share the text centerline in the native toolbar box', async () => {
  const page = await fixture(0);
  try {
    await page.evaluate(() => {
      const host = document.createElement('style');
      host.textContent = ':where(.status) > .toolbar__item { align-items: normal; justify-content: normal; line-height: 16px; }';
      document.head.append(host);
      for (const button of document.querySelectorAll('#status > :is(#statusHelp, #barDock)')) {
        button.innerHTML = '<svg><use href="#iconFixture"></use></svg>';
      }
    });
    const status = page.locator('#status');
    for (const [width, density] of [[1280, 'standard'], [360, 'compact']]) {
      await page.setViewportSize({width, height:720});
      await page.evaluate(density => { document.documentElement.dataset.uiDensity = density; }, density);
      const visible = await status.evaluate(bar => {
        const centerY = element => {
          const rect = element.getBoundingClientRect();
          return rect.top + rect.height / 2;
        };
        return {
          center: centerY(bar.querySelector('.status__counter')),
          icons: [...bar.querySelectorAll(':scope > :is(#statusHelp, #barDock) > svg')].map(icon => ({
            y: centerY(icon),
            x: icon.getBoundingClientRect().left - icon.parentElement.getBoundingClientRect().left,
            height: icon.getBoundingClientRect().height,
          })),
        };
      });
      assert.equal(visible.icons.length, 2);
      for (const icon of visible.icons) {
        assert.equal(icon.height, 12);
        assert.equal(icon.y, visible.center, 'native SVG and counter are centered on the same line');
        assert.equal(icon.x, 6, 'SVG is centered inside its 24px click target');
      }
    }
    await status.evaluate(bar => bar.classList.add('fn__none'));
    const dock = page.locator('#barDock');
    assert(await dock.isVisible());
    assert.equal(await page.locator('#statusHelp').isVisible(), false);
    assert.equal(await dock.evaluate(button => {
      const icon = button.querySelector('svg').getBoundingClientRect();
      return icon.top - button.getBoundingClientRect().top;
    }), 6);
  } finally {
    await page.close();
  }
});

test('MV-BUG-0026 C77: one 8px outer bottom gap survives hidden status, split/dock layouts and narrow windows',async()=>{
 const page=await fixture(0,false,1280);
 try{
  await page.evaluate(()=>{const l=document.getElementById('layouts'),row=document.createElement('div');row.style='display:flex;flex:1;min-height:0;overflow:auto';l.before(row);row.append(l);});
  for(const width of [1280,640,360]){
   await page.setViewportSize({width,height:720});
   for(const state of ['normal','merged','window','hidden','absent']){
    await page.evaluate(state=>{
     if(!document.getElementById('status')&&window.gapStatus)document.body.append(window.gapStatus);
     document.body.classList.toggle('body--toolbar-hide',state==='merged');
     document.body.classList.toggle('body--window',state==='window');
     document.getElementById('status')?.classList.toggle('fn__none',state==='hidden');
     if(state==='absent'){window.gapStatus=document.getElementById('status');window.gapStatus?.remove();}
    },state);
    await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
    assert.equal(await page.locator('#layouts').evaluate(e=>innerHeight-e.getBoundingClientRect().bottom),8);
    assert.equal(await page.locator('#layouts').evaluate(e=>e.scrollHeight<=e.clientHeight),true);
    if(state!=='absent')assert.equal(await page.locator('#status').evaluate(e=>innerHeight-e.getBoundingClientRect().bottom),22);
   }
  }
  await page.evaluate(()=>{document.body.classList.add('body--mobile');});
  assert.equal(await page.locator('#layouts').evaluate(e=>getComputedStyle(e).marginBottom),'0px');
 }finally{await page.close()}
});

test('C76: narrow overflow keeps Dock reachable, focus scrolls, native fixed menus escape clipping',async()=>{
 const page=await fixture(0,false,640);
 try{
  await page.evaluate(()=>configureBottom(50));
  const last=page.locator('#status .fixture-status').last();await last.focus();
  const result=await last.evaluate(e=>{const r=e.getBoundingClientRect(),s=e.parentElement.getBoundingClientRect(),d=document.getElementById('barDock').getBoundingClientRect();return {l:r.left,r:r.right,sl:s.left,dr:d.left,scroll:e.parentElement.scrollLeft,hit:document.elementFromPoint(d.left+d.width/2,d.top+d.height/2)?.closest('#barDock')?.id}});
  assert(result.scroll>0);assert(result.l>=result.sl);assert(result.r<=result.dr);assert.equal(result.hit,'barDock');
  await page.evaluate(()=>{window.dockOriginal=document.getElementById('barDock');dockOriginal.onclick=event=>{if(event.target.closest('#dockPopup'))return;const m=document.createElement('div');m.className='b3-menu';m.id='dockPopup';m.style.cssText='position:fixed;right:20px;bottom:70px';m.innerHTML='<button>Dock action</button>';dockOriginal.append(m)};});
  await page.locator('#barDock').click();await page.locator('#dockPopup button').click();
  assert(await page.locator('#dockPopup button').evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}));
  await page.locator('#dockPopup').evaluate(e=>e.remove());
  await page.locator('#status').evaluate(e=>e.classList.add('fn__none'));
  assert(await page.evaluate(()=>document.getElementById('barDock')===dockOriginal));
  await page.locator('#barDock').evaluate(e=>e.remove());assert.equal(await page.locator('#status').isVisible(),false);
 }finally{await page.close()}
});

test('C76: panel resize, bottom dock, fallback, clearance and unload preserve host values',async()=>{
 const page=await fixture(0,false,1280);
 try{
  await page.evaluate(()=>{configureBottom(0);const content=document.createElement('div');content.className='protyle-content';content.style='height:160px;overflow:auto';content.innerHTML='<div class="protyle-wysiwyg" style="padding-bottom:120px"><p style="height:300px">last</p></div>';document.querySelector('.layout__center').append(content);window.ed=content.firstElementChild;});
  await page.waitForFunction(()=>ed.hasAttribute('data-mv-status-clearance'));assert.equal(await page.evaluate(()=>getComputedStyle(ed).paddingBottom),'120px');
  await page.evaluate(()=>ed.style.paddingBottom='12px');await page.waitForFunction(()=>getComputedStyle(ed).paddingBottom==='46px');
  for(const state of ['normal','merged','window']){
   await page.evaluate(state=>{document.body.classList.toggle('body--toolbar-hide',state==='merged');document.body.classList.toggle('body--window',state==='window');document.querySelector('.layout__dockr').style.width=state==='window'?'240px':'100px';document.querySelector('.layout__center').style.height='500px';},state);
   await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
   assert(await page.evaluate(()=>{const s=document.getElementById('status').getBoundingClientRect(),c=document.querySelector('.layout__center').getBoundingClientRect();return Math.abs(s.right-c.right+8)<1&&Math.abs(s.bottom-c.bottom+14)<1}));
  }
  await page.locator('.layout__center').evaluate(e=>e.classList.remove('layout__center'));await page.evaluate(()=>shell.refresh());
  await page.waitForFunction(()=>document.getElementById('status').style.getPropertyValue('--mv-status-right')==='8px');
  await page.evaluate(()=>shell.destroy());
  assert.equal(await page.locator('#status').getAttribute('data-mv-status-capsule'),null);assert.equal(await page.evaluate(()=>ed.style.paddingBottom),'12px');assert.equal(await page.evaluate(()=>ed.hasAttribute('data-mv-status-clearance')),false);
 }finally{await page.close()}
});

test('C76: real bottom-region resize, split windows, removed editors and toolbarless lifecycle',async()=>{
 const page=await fixture(0,false,1280);
 try{
  await page.evaluate(async()=>{
   configureBottom(0);shell.destroy();document.getElementById('toolbar').remove();
   const center=document.querySelector('.layout__center'), area=document.createElement('div');area.style='display:flex;flex:1;min-width:0;flex-direction:column';center.before(area);area.append(center);
   const bottom=document.createElement('div');bottom.className='layout__dockb';bottom.style='height:100px;flex-shrink:0';area.append(bottom);
   const split=document.createElement('div');split.dataset.type='wnd';center.append(split);
   const content=document.createElement('div');content.className='protyle-content';content.innerHTML='<div class="protyle-wysiwyg" style="padding-bottom:9px">text</div>';split.append(content);window.removedEditor=content.firstElementChild;
   const {mountShellLayout}=await import('/script/shell-layout.js');mountShellLayout(theme);
  });
  await page.waitForFunction(()=>removedEditor.hasAttribute('data-mv-status-clearance'));
  assert(await page.evaluate(()=>{const s=document.getElementById('status').getBoundingClientRect(),b=document.querySelector('.layout__dockb').getBoundingClientRect();return s.bottom===b.top-14}));
  await page.evaluate(()=>removedEditor.parentElement.remove());
  await page.waitForFunction(()=>!removedEditor.hasAttribute('data-mv-status-clearance'));assert.equal(await page.evaluate(()=>removedEditor.style.paddingBottom),'9px');
  await page.evaluate(()=>theme.destroyShellLayout());assert.equal(await page.locator('#status').getAttribute('data-mv-status-capsule'),null);
 }finally{await page.close()}
});
