import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditManagementUI} from '../management-audit.mjs';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
let browser, server, origin;
before(async()=>{
  server=createServer(async(req,res)=>{
    try{
      const file=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace('/appearance/themes/mini-vlook/','/'));
      if(!file.startsWith(root.endsWith(sep)?root:root+sep))throw Error('Outside fixture');
      res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript'})[extname(file)]||'application/octet-stream');
      res.end(await readFile(file));
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(ok=>server.listen(0,'127.0.0.1',ok));origin=`http://127.0.0.1:${server.address().port}`;
  browser=await chromium.launch({headless:true,channel:'msedge'});
});
after(async()=>{await browser?.close();await new Promise(ok=>server?.close(ok));});

async function fixture() {
  const page = await browser.newPage({viewport:{width:1280,height:720}, reducedMotion:'reduce'});
  await page.route('**/api/file/putFile', route => route.fulfill({json:{code:0}}));
  await page.goto(origin + '/tools/fixtures/management.html');
  await page.waitForFunction(() => window.ready);
  return page;
}

test('MV-BUG-0020/C71: split tab actions have their own fixed lane and never overlap overflowing document tabs',async()=>{
 const page=await fixture();
 try{
 await page.evaluate(()=>{
  const host=document.createElement('style');host.textContent='.layout-tab-bar{list-style:none;align-items:center;overflow:auto;position:relative;padding:0 4px;margin:0}.layout-tab-bar--readonly{flex-shrink:0;min-width:71px;margin-left:-8px}.layout-tab-bar .item{display:flex;flex:0 0 auto;align-items:center;min-height:29px;position:relative;max-width:186px;flex-shrink:0;overflow:hidden;margin:6px 4px}.layout-tab-bar .item--readonly{max-width:none}.layout-tab-bar .item__text{white-space:nowrap;padding:0 8px}.layout-tab-bar .block__icon{width:24px;height:24px}.layout-tab-bar .item__close{width:16px}.fn__flex-1{flex:1}';document.head.prepend(host);
  document.querySelector('#mainScene').innerHTML='<div id="layouts" style="display:flex;gap:6px;width:100%"></div>';
  for(let n=0;n<2;n++)document.querySelector('#layouts').insertAdjacentHTML('beforeend',`<section data-type="wnd" style="flex:1;min-width:0"><div class="fn__flex"><ul class="layout-tab-bar"></ul><ul class="layout-tab-bar layout-tab-bar--readonly fn__flex-1"><li class="item item--readonly"><span class="block__icon" data-type="new" tabindex="0">+</span><span class="fn__flex-1"></span><span class="block__icon" data-type="more" tabindex="0">v</span></li></ul></div><div class="layout-tab-container">Content</div></section>`);
  window.actionClicks={new:0,more:0};document.querySelectorAll('[data-type="new"],[data-type="more"]').forEach(e=>e.onclick=()=>actionClicks[e.dataset.type]++);
 });
 for(const width of [1280,640,320])for(const density of ['standard','compact'])for(const fusion of [false,true])for(const count of [0,1,12]){
  await page.setViewportSize({width,height:720});await page.evaluate(({density,fusion,count})=>{document.documentElement.dataset.uiDensity=density;document.body.classList.toggle('body--toolbar-hide',fusion);document.querySelectorAll('#layouts [data-type="wnd"] .layout-tab-bar:not(.layout-tab-bar--readonly)').forEach(bar=>bar.innerHTML=Array.from({length:count},(_,i)=>`<li class="item ${i===count-1?'item--focus':''}" draggable="true"><span class="item__text">Document ${i} long title</span><span class="item__close">x</span></li>`).join(''))},{density,fusion,count});
  const result=await page.evaluate(()=>Array.from(document.querySelectorAll('#layouts [data-type="wnd"]')).map(w=>{const bar=w.querySelector('.layout-tab-bar'),actions=w.querySelector('.layout-tab-bar--readonly'),a=actions.querySelector('[data-type="new"]'),b=actions.querySelector('[data-type="more"]'),r=e=>e.getBoundingClientRect();return {bar:r(bar).toJSON(),actions:r(actions).toJSON(),new:r(a).toJSON(),more:r(b).toJSON(),window:r(w).toJSON(),hit:[a,b].every(e=>{let q=r(e);return e.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2))}),spill:actions.scrollWidth>actions.clientWidth,scroll:bar.scrollWidth>bar.clientWidth}}));
  for(const r of result){assert(r.bar.right<=r.actions.left+.1,`${width}/${density}/${fusion}/${count} no overlap`);assert(r.new.right<=r.more.left,'actions separate');assert(r.more.right<=r.window.right,'inside own split');assert(r.actions.width<=76,'compact fixed action group');assert(r.new.width>=24&&r.more.width>=24,'hit areas preserved');assert(r.hit,'buttons unobstructed');assert(!r.spill,'action group not clipped');if(count===12)assert(r.scroll,'document list owns overflow');}
 }
 await page.locator('[data-type="new"]').first().click();await page.locator('[data-type="more"]').last().click();assert.deepEqual(await page.evaluate(()=>actionClicks),{new:1,more:1});
 await page.locator('#layouts [data-type="wnd"] .layout-tab-bar:not(.layout-tab-bar--readonly)').first().evaluate(e=>e.scrollLeft=e.scrollWidth);
 assert(await page.locator('[data-type="more"]').first().isVisible());
 }finally{await page.close();}
});

test('MV-BUG-0058: native fused title rows give spare width to SiYuan’s drag region', async () => {
  const page = await fixture();
  try {
    await page.evaluate(() => {
      document.documentElement.dataset.frontend = 'desktop';
      document.body.classList.add('body--toolbar-hide');
      const host = document.createElement('style');
      host.textContent = `
        .layout-tab-bar { list-style: none; align-items: center; margin: 0; padding: 0 4px; }
        .layout-tab-bar .item { display: flex; align-items: center; flex: 0 0 auto; }
        .fn__none { display: none !important; }
      `;
      document.head.prepend(host);
      const pane = marker => `
        <div class="${marker}" style="flex:1;min-width:0">
          <section data-type="wnd"><div class="fn__flex">
            <ul class="layout-tab-bar fn__flex"></ul>
            <ul class="layout-tab-bar layout-tab-bar--readonly fn__flex-1" style="min-width:56px;margin-right:90px">
              <li class="item item--readonly">
                <button class="block__icon" data-type="new">+</button>
                <span class="fn__flex-1" style="align-self:stretch;-webkit-app-region:${marker ? 'drag' : 'none'}"></span>
                <button class="block__icon" data-type="more">⌄</button>
              </li>
            </ul>
          </div><div class="layout-tab-container">Content</div></section>
        </div>`;
      const layouts = document.querySelector('#layouts');
      layouts.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:max-content';
      layouts.innerHTML = pane('layout__wnd--center') + pane('layout__wnd--center') + pane('');
      window.headerClicks = [];
      document.querySelector('#layouts').addEventListener('click', event => {
        window.headerClicks.push(event.target.closest('[data-type]')?.dataset.type);
      });
    });
    const panes = page.locator('#layouts > div');
    const fused = page.locator('#layouts > .layout__wnd--center');
    for (const width of [1280, 640]) {
      await page.setViewportSize({width, height:720});
      for (const density of ['standard', 'compact']) {
        await page.evaluate(density => { document.documentElement.dataset.uiDensity = density; }, density);
        for (const count of [0, 1, 12]) {
          await panes.evaluateAll((elements, count) => {
            for (const pane of elements) {
              pane.querySelector('.layout-tab-bar').innerHTML = Array.from({length:count}, (_, i) =>
                `<li class="item" data-type="tab-header" draggable="true"><span>Document ${i}</span><button type="button" class="item__close" data-type="close">×</button></li>`
              ).join('');
              pane.querySelector('[data-type="new"]').classList.toggle('fn__none', count === 0);
            }
          }, count);
          const results = await fused.evaluateAll(elements => elements.map(pane => {
            const bar = pane.querySelector('.layout-tab-bar');
            const actions = bar.nextElementSibling;
            const spacer = actions.querySelector('.item--readonly > .fn__flex-1');
            const buttons = [...actions.querySelectorAll('button:not(.fn__none)')];
            const visible = [...buttons, ...bar.querySelectorAll('.item__close')].filter(element => {
              const rect = element.getBoundingClientRect();
              return element.closest('.layout-tab-bar').getBoundingClientRect().right >= rect.right;
            });
            const box = element => element.getBoundingClientRect();
            return {
              spacer: box(spacer).toJSON(), actions: box(actions).toJSON(),
              bar: box(bar).toJSON(), width: pane.clientWidth,
              firstAction: box(buttons[0]).left, lastAction: box(buttons.at(-1)).right,
              buttonGap: buttons.length === 2 ? box(buttons[1]).left - box(buttons[0]).right : 0,
              region: getComputedStyle(spacer).webkitAppRegion,
              scrolls: bar.scrollWidth > bar.clientWidth,
              clickable: visible.every(element => {
                const rect = box(element);
                return element.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
              }),
            };
          }));
          assert.equal(results.length, 2);
          for (const result of results) {
            assert.equal(result.region, 'drag');
            if (count < 2) {
              assert(result.spacer.width > 16, `spare title width remains draggable at ${width}/${density}/${count}: ${result.spacer.width}`);
              assert(result.spacer.height >= result.bar.height - 3, 'drag region spans the title row');
            } else {
              assert(result.scrolls, 'document bar owns overflowing tabs');
              assert.equal(result.spacer.width, 0);
              assert.equal(result.actions.width, 60);
            }
            assert(result.bar.right <= result.actions.left + 0.1);
            assert(result.spacer.right <= result.firstAction + 0.1);
            assert.equal(result.buttonGap, count ? 4 : 0);
            assert(Math.abs(result.lastAction - result.bar.left - result.width + 94) < 1, 'caption reserve');
            assert(result.clickable);
          }
        }
      }
    }
    const dragRegion = fused.first().locator('.item--readonly > .fn__flex-1');
    await page.setViewportSize({width:1280,height:720});
    await fused.first().locator('.layout-tab-bar').first().evaluate(bar => {
      while (bar.children.length > 1) bar.lastElementChild.remove();
    });
    const dragBounds = await dragRegion.boundingBox();
    await dragRegion.evaluate(element => { element.style.webkitAppRegion = ''; });
    assert.equal(await dragRegion.evaluate(element => getComputedStyle(element).webkitAppRegion), 'none');
    assert.deepEqual(await dragRegion.boundingBox(), dragBounds, 'host tab drags temporarily suspend window dragging without reflow');
    for (const selector of ['[data-type="new"]', '[data-type="more"]', '[data-type="close"]']) {
      await fused.first().locator(selector).click();
    }
    assert.deepEqual(await page.evaluate(() => window.headerClicks), ['new', 'more', 'close']);
    assert.equal(await panes.last().locator('.item--readonly > .fn__flex-1').isVisible(), false);
    await page.evaluate(() => { document.documentElement.dataset.frontend = 'browser-desktop'; });
    assert.equal(await dragRegion.isVisible(), false);
    await page.evaluate(() => {
      document.documentElement.dataset.frontend = 'desktop';
      document.body.classList.remove('body--toolbar-hide');
    });
    assert.equal(await dragRegion.isVisible(), false);
  } finally {
    await page.close();
  }
});

test('MV-BUG-0054: VLOOK separators keep palette geometry, 8px margins and adaptive ink without host height', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      const host=document.createElement('style');host.textContent='.protyle-wysiwyg [data-node-id]{padding:4px;margin:2px 0}.protyle-wysiwyg [data-node-id].hr>div{padding-left:100%;position:relative;min-height:1.625em}.protyle-wysiwyg{font-size:16px}.hr-case{display:flow-root;width:400px}.b3-typography hr{margin:24px 0;padding:8px}';document.head.prepend(host);
      document.querySelector('#mainScene').hidden=true;
      document.body.insertAdjacentHTML('beforeend','<main id="hrFixture" style="position:fixed;inset:20px;overflow:auto;background:var(--m-d-bc)"><div class="protyle-wysiwyg"><section class="hr-case"><div class="p" data-node-id="before">Before</div><div class="hr" data-node-id="line"><div></div></div><div class="hr" data-node-id="second"><div></div></div><div class="h2" data-node-id="after">After</div></section><section class="sb hr-case" data-node-id="super"><div class="hr" data-node-id="nested"><div></div></div></section><section class="bq hr-case"><div class="hr" data-node-id="quoted"><div></div></div></section></div><div class="b3-typography hr-case"><hr id="previewHr"><hr class="v-column" style="visibility:hidden;margin:0;padding:0;border:0;height:0"></div></main>');
      window.hrClicks=0;document.querySelector('[data-node-id="line"]').onclick=()=>window.hrClicks++;
    });
    const options=await page.evaluate(()=>window.options),metrics=[];
    for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact'])for(const spacing of ['standard','compact','relaxed']) {
      await page.evaluate(async({option,mode,density,spacing})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;document.documentElement.dataset.mvContentSpacing=spacing;await palette.select(option)},{option,mode,density,spacing});
      const family=option.mode.toLowerCase(),thickness=({fancy:4,joint:6,note:1})[family]||2;
      const result=await page.evaluate(()=>Array.from(document.querySelectorAll('#hrFixture .hr,#previewHr')).map(e=>{let s=getComputedStyle(e),inner=e.classList.contains('hr')?e.firstElementChild:null,p=inner?getComputedStyle(inner,'::after'):s;return {height:e.getBoundingClientRect().height,width:e.getBoundingClientRect().width,parent:e.parentElement.clientWidth-parseFloat(getComputedStyle(e.parentElement).paddingLeft)-parseFloat(getComputedStyle(e.parentElement).paddingRight),center:e.getBoundingClientRect().left-e.parentElement.getBoundingClientRect().left-parseFloat(getComputedStyle(e.parentElement).borderLeftWidth)-parseFloat(getComputedStyle(e.parentElement).paddingLeft),mt:s.marginTop,mb:s.marginBottom,pad:s.padding,min:inner?getComputedStyle(inner).minHeight:'0px',innerPadding:inner?getComputedStyle(inner).padding:'0px',line:p.borderBottomWidth,style:p.borderBottomStyle,image:p.backgroundImage,paint:p.borderBottomColor,top:inner?p.top:'0px',overflow:document.querySelector('#hrFixture').scrollWidth>document.querySelector('#hrFixture').clientWidth}}));
      for(const r of result){
        assert.equal(r.height,thickness,`${option.mode}/${mode}/${density}/${spacing} height`);
        assert.equal(r.mt,'8px');assert.equal(r.mb,'8px');assert.equal(r.pad,'0px');assert.equal(r.min,'0px');assert.equal(r.innerPadding,'0px');
        assert(Math.abs(r.width/r.parent-(family==='joint'?.5:1))<.01,'palette line width '+JSON.stringify({family,mode,density,spacing,r}));assert(!r.overflow,'no horizontal spill');assert(Math.abs(r.center-(r.parent-r.width)/2)<1,'line centered within parent content');
        if(family==='thinking')assert(r.image.startsWith('linear-gradient('),'Thinking fades at both ends');
        else {assert.equal(r.line,thickness+'px');assert.equal(r.style,family==='geek'?'dashed':'solid');assert(r.paint.endsWith(', 0.1)')||r.paint.includes('/ 0.1'),'line uses 10% ink');}
        assert.equal(r.top,'0px','no legacy 13px offset');
      }
      metrics.push({family,mode,density,spacing,height:result[0].height});
    }
    const line=page.locator('[data-node-id="line"]'),before=await line.boundingBox();await line.hover();
    assert.deepEqual(await line.boundingBox(),before,'hover does not change geometry');
    assert.equal(await line.evaluate(e=>getComputedStyle(e).getPropertyValue('--vlook-hr-paint').trim()),await line.evaluate(e=>getComputedStyle(e).getPropertyValue('--a-o-c').trim()));
    await line.click();assert.equal(await page.evaluate(()=>window.hrClicks),1,'native line node retains its handler');
    assert.equal(metrics.length,132);
  } finally {await page.close()}
});

test('MV-BUG-0032: database actions and row details use their own content surfaces in every palette', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      document.body.insertAdjacentHTML('beforeend','<div id="databaseSurface" style="position:fixed;inset:20px;z-index:10;background:var(--m-d-bc)"><div class="av" data-av-type="table"><div class="av__row av__row--header"><div class="block__icons"><button class="block__icon" data-type="av-header-more">More</button><button class="block__icon" data-type="av-header-add">Add</button></div></div></div><div class="protyle-db-row"><div class="block__icons"><button class="block__icon" disabled>Previous</button><button class="block__icon">Next</button></div><div class="custom-attr protyle-db-row__body"><div data-type="NodeAttributeView"><div class="custom-attr__avheader">Database</div><div class="block__icons av__row"><div class="block__logo">Key</div><div class="custom-attr__avvalue"><input class="b3-text-field b3-text-field--text" value="original"></div></div><button class="b3-button b3-button--cancel">Add field</button></div></div></div></div>');
    });
    const options=await page.evaluate(()=>window.options);
    for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact']) {
      await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)},{option,mode,density});
      const result=await page.evaluate(()=>{
        const css=s=>getComputedStyle(document.querySelector(s));
        return {header:css('#databaseSurface .av__row--header').backgroundColor,actions:css('#databaseSurface .av__row--header > .block__icons').backgroundColor,root:css('#databaseSurface').backgroundColor,navigation:css('.protyle-db-row > .block__icons').backgroundColor,row:css('.protyle-db-row__body .av__row').backgroundColor,ink:css('.protyle-db-row__body .av__row').getPropertyValue('--m-control-idle-fg').trim(),expected:css('.protyle-db-row').getPropertyValue('--m-control-content-idle-fg').trim()};
      });
      assert.equal(result.actions,result.header,option.mode+'/'+mode+'/'+density+' header action surface');
      assert.equal(result.navigation,result.root,'entry navigation matches content');
      assert(['rgba(0, 0, 0, 0)',result.root].includes(result.row),'field row has no cold panel fill');
      assert.equal(result.ink,result.expected,'entry controls use content foreground roles');
    }
    const input=page.locator('.protyle-db-row input');await input.fill('Editable field');assert.equal(await input.inputValue(),'Editable field');
    assert.equal(await input.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
    assert(await page.locator('.protyle-db-row button[disabled]').isDisabled());
    const button=page.locator('[data-type="av-header-add"]'),bounds=await button.boundingBox();await button.hover();assert.deepEqual(await button.boundingBox(),bounds,'hover keeps header geometry');
  } finally {await page.close()}
});

test('MV-BUG-0052: legacy badge parsing leaves native database controls intact and still renders content badges', async () => {
  const page=await fixture();
  try {
    const result=await page.evaluate(async()=>{
      window.siyuan={config:{system:{workspaceDir:'/fixture'},appearance:{mode:0}}};
      const {CodeLabelParse}=await import('/script/vlook13/codelabel-parse.js');
      const {config}=await import('/script/vlook13/b320config.js');
      const fixture=document.createElement('div');fixture.className='protyle-wysiwyg';
      fixture.innerHTML='<div data-node-id="db" class="av"><span class="av__primary-container"><svg><use href="#iconLine"></use></svg><span class="av__celltext">native-notes-one</span><button data-type="av-row-open"><svg><use href="#iconOpen"></use></svg></button></span></div><div data-node-id="content"><span data-type="code" id="badgeProbe">#Tip#</span></div>';
      document.body.append(fixture);const native=fixture.querySelector('.av'),before=native.innerHTML,button=native.querySelector('button');
      new CodeLabelParse(config.theme.codelabel.ptype.find(p=>p.typeid==='wz'),fixture).render();
      return {unchanged:before===native.innerHTML,identity:button===native.querySelector('button'),badge:fixture.querySelector('#badgeProbe').classList.contains('custom-codelabel-wz')};
    });
    assert(result.unchanged,'AV markup cannot be treated as badge source');
    assert(result.identity,'native open button identity survives');
    assert(result.badge,'ordinary content badges still render');
  } finally {await page.close()}
});

test('MV-BUG-0036: detached review fullscreen joins the window controls and restores embedded content colors', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      document.documentElement.dataset.frontend='desktop-window';document.body.className='body--window body--windows body--win32';
      document.querySelector('#layouts').insertAdjacentHTML('beforeend','<div class="layout-tab-container" id="detachedReview"><div data-id="review"><div class="card__main"><div class="block__icons"><button class="block__icon"><svg></svg></button></div></div></div>');
      document.body.insertAdjacentHTML('beforeend','<div class="toolbar__window" id="reviewCaption"><div class="toolbar__item">Caption</div></div>');
    });
    const options=await page.evaluate(()=>window.options);
    const header=page.locator('#detachedReview .card__main > .block__icons');
    for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact']) {
      await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)},{option,mode,density});
      for(const fullscreen of [false,true,false]) {
        await page.locator('#detachedReview .card__main').evaluate((e,full)=>e.classList.toggle('fullscreen',full),fullscreen);
        const result=await header.evaluate((e,full)=>{
          const style=getComputedStyle(e),probe=document.createElement('span');
          probe.style.backgroundColor=full?'var(--m-control-toolbar-idle-bg)':'var(--m-d-bc)';e.append(probe);
          const expected=getComputedStyle(probe).backgroundColor;probe.remove();
          return {bg:style.backgroundColor,expected,caption:getComputedStyle(document.querySelector('#reviewCaption')).backgroundColor,alias:style.getPropertyValue('--m-control-idle-fg').trim(),ink:style.getPropertyValue(full?'--m-control-toolbar-idle-fg':'--m-control-content-idle-fg').trim(),radius:style.borderTopRightRadius};
        },fullscreen);
        assert.equal(result.bg,result.expected,`${option.mode}/${mode}/${density}/${fullscreen}`);
        assert.equal(result.alias,result.ink,'foreground role follows the same fullscreen transition');
        if(fullscreen){assert.equal(result.bg,result.caption,'full header meets the window controls without a color seam');assert.equal(result.radius,'0px','fullscreen header has no rounded gap');}
      }
    }
  } finally {await page.close()}
});

test('MV-BUG-0036: embedded flashcard tabs use content surfaces while dialogs and fullscreen retain toolbar roles', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      document.querySelector('#layouts').insertAdjacentHTML('beforeend','<div class="layout-tab-container" id="embeddedFixture"><div data-id="review"><div class="card__main"><div class="block__icons"><button class="block__icon" data-type="filter"><svg></svg></button></div></div></div></div>');
    });
    const header=page.locator('#embeddedFixture .card__main > .block__icons');
    const options=await page.evaluate(()=>window.options);
    for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact']) {
      await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)},{option,mode,density});
      const paint=await header.evaluate(e=>{const probe=document.createElement('span');probe.style.backgroundColor='var(--m-d-bc)';e.append(probe);const expected=getComputedStyle(probe).backgroundColor;probe.remove();return {bg:getComputedStyle(e).backgroundColor,expected,round:getComputedStyle(e).borderTopLeftRadius,ink:getComputedStyle(e).getPropertyValue('--m-control-idle-fg').trim(),role:getComputedStyle(e).getPropertyValue('--m-control-content-idle-fg').trim(),line:getComputedStyle(e).borderBottomWidth}});
      assert.equal(paint.bg,paint.expected,option.mode+'/'+mode+'/'+density);
      assert.equal(paint.ink,paint.role);
      assert.equal(paint.round,'0px');
      assert.equal(paint.line,'1px');
      const button=header.locator('button');await button.hover();
      const hovered=await button.evaluate(e=>({alias:getComputedStyle(e).getPropertyValue('--m-control-hover-fg').trim(),role:getComputedStyle(e).getPropertyValue('--m-control-content-hover-fg').trim()}));
      assert.equal(hovered.alias,hovered.role);
      await page.locator('#embeddedFixture .card__main').evaluate(e=>e.classList.add('fullscreen'));
      const full=await header.evaluate(e=>({alias:getComputedStyle(e).getPropertyValue('--m-control-idle-fg').trim(),role:getComputedStyle(e).getPropertyValue('--m-control-toolbar-idle-fg').trim()}));
      assert.equal(full.alias,full.role,'fullscreen switches back to toolbar roles');
      await page.locator('#embeddedFixture .card__main').evaluate(e=>e.classList.remove('fullscreen'));
    }
  } finally {await page.close()}
});

test('MV-BUG-0051: fullscreen small-window headers retain host caption reserves across window modes', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      // Host 3.8.10 rules precede theme CSS, as in the actual application.
      const host=document.createElement('style');
      host.textContent=`.fullscreen{position:fixed;inset:0}.fullscreen>.block__icons,.fullscreen>.protyle-breadcrumb{display:flex;align-items:center;height:42px;box-sizing:border-box}
      :where(html[data-frontend=desktop]) body.body--windows .fullscreen>.block__icons,:where(html[data-frontend=desktop]) body.body--windows .fullscreen>.protyle-breadcrumb,:where(html[data-frontend=desktop-window]) body.body--windows .fullscreen>.block__icons,:where(html[data-frontend=desktop-window]) body.body--windows .fullscreen>.protyle-breadcrumb{padding-right:calc(var(--b3-fullscreen-controls-width) + 8px)}
      body.body--window .fullscreen>.block__icons,body.body--window .fullscreen>.protyle-breadcrumb{padding-right:42px}
      body.body--window:not(.body--mac) .fullscreen>.block__icons,body.body--window:not(.body--mac) .fullscreen>.protyle-breadcrumb{padding-right:168px}
      html.window-controls-overlay .body--windows .fullscreen>.block__icons,html.window-controls-overlay .body--windows .fullscreen>.protyle-breadcrumb{padding-right:calc(var(--b3-window-controls-width) + 8px)}
      .fixture-drag{flex:1;min-width:0}.fixture-action{width:24px;height:24px;flex-shrink:0}#fixtureCaption{position:fixed;right:0;top:0;height:42px;width:var(--fixture-caption-width);z-index:502}`;
      document.head.prepend(host);
      document.querySelector('#mainScene').hidden=true;
      document.body.insertAdjacentHTML('beforeend','<div id="windowFixture" class="fullscreen"><div class="block__icons"><span>Title</span><span class="fixture-drag"></span><button class="block__icon fixture-action">A</button><button class="block__icon fixture-action">B</button></div></div><div id="fixtureCaption">Caption</div>');
    });
    for(const width of [640,1920]) for(const density of ['standard','compact'])
      for(const kind of ['card__main','graph','editor'])
        for(const [frontend,body,overlay,reserve,expected] of [
          ['desktop-window','body--windows body--win32 body--window',false,160,168],
          ['desktop-window','body--windows body--win32 body--window body--maximize',false,160,168],
          ['desktop','body--windows body--win32',false,138,146],
          ['desktop-window','body--windows body--win32 body--window',true,184,192],
          ['desktop-window','body--mac body--window',false,34,42],
        ]) {
          await page.setViewportSize({width,height:720});
          await page.evaluate(({frontend,body,overlay,reserve,density,kind})=>{
            document.documentElement.dataset.frontend=frontend;
            document.documentElement.dataset.uiDensity=density;
            document.documentElement.classList.toggle('window-controls-overlay',overlay);
            document.body.className=body;
            document.documentElement.style.setProperty('--b3-fullscreen-controls-width',reserve+'px');
            document.documentElement.style.setProperty('--b3-window-controls-width',reserve+'px');
            document.documentElement.style.setProperty('--fixture-caption-width',reserve+'px');
            document.querySelector('#windowFixture').className='fullscreen '+kind;
            document.querySelector('#windowFixture > div').className=kind==='editor'?'protyle-breadcrumb':'block__icons';
          },{frontend,body,overlay,reserve,density,kind});
          const result=await page.locator('#windowFixture > div').evaluate(e=>({padding:parseFloat(getComputedStyle(e).paddingRight),right:e.lastElementChild.getBoundingClientRect().right,caption:document.querySelector('#fixtureCaption').getBoundingClientRect().left}));
          assert.equal(result.padding,expected,`${kind}/${frontend}/${body}/${overlay}/${density}/${width}`);
          assert(result.right<=result.caption-8,'business buttons do not collide with host caption');
        }
  } finally {await page.close()}
});

test('MV-BUG-0036: flashcard header uses toolbar ink for every state and content ink in detached windows', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      document.body.insertAdjacentHTML('beforeend','<div id="flashFixture" class="card__main" style="position:fixed;inset:20px;z-index:20"><div class="block__icons"><div class="block__logo">Flashcards</div><button class="block__icon" data-type="filter"><svg></svg></button></div></div>');
    });
    const options=await page.evaluate(()=>window.options);
    const glyph=page.locator('#flashFixture > .block__icons:first-child .block__icon');
    for(const option of options) for(const mode of ['light','dark']) for(const density of ['standard','compact']) {
      await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)}, {option,mode,density});
      const header=await glyph.evaluate(e=>({alias:getComputedStyle(e).getPropertyValue('--m-control-idle-fg').trim(),expected:getComputedStyle(e).getPropertyValue('--m-control-toolbar-idle-fg').trim(),bg:getComputedStyle(e.parentElement).backgroundColor,token:getComputedStyle(e).getPropertyValue('--m-control-toolbar-idle-bg').trim()}));
      assert.equal(header.alias,header.expected,option.mode+'/'+mode+'/'+density);
      const numbers=s=>s.match(/[\d.]+/g).slice(0,3).map(Number);
      assert(numbers(header.bg).every((n,i)=>Math.abs(n-numbers(header.token)[i])<1),'header background matches toolbar role');
      for(const state of ['hover','selected','pressed','focus']) {
        await page.evaluate(state=>{let e=document.querySelector('#flashFixture [data-type="filter"]');e.classList.toggle('block__icon--active',state==='selected')},state);
        if(state==='hover')await glyph.hover();
        if(state==='pressed')await page.mouse.down();
        if(state==='focus')await glyph.focus();
        const ink=await glyph.evaluate(e=>({actual:getComputedStyle(e).color,svg:getComputedStyle(e.querySelector('svg')).color,expected:getComputedStyle(e).getPropertyValue('--m-control-toolbar-'+(e.matches(':active')?'pressed':e.classList.contains('block__icon--active')?'selected-hover':e.matches(':hover')?'hover':'idle')+'-fg').trim()}));
        assert(numbers(ink.actual).every((n,i)=>Math.abs(n-numbers(ink.expected)[i])<1),'state ink follows toolbar role within browser RGB rounding');
        assert.equal(ink.svg,ink.actual);
        await page.mouse.up();
      }
    }
    await page.evaluate(()=>{document.documentElement.dataset.frontend='desktop-window';document.body.classList.add('body--window')});
    const detached=await glyph.evaluate(e=>({ink:getComputedStyle(e).getPropertyValue('--m-control-idle-fg').trim(),expected:getComputedStyle(e).getPropertyValue('--m-control-content-idle-fg').trim()}));
    assert.equal(detached.ink,detached.expected);
  } finally {await page.close()}
});

test('MV-BUG-0036: settings secondary actions retain a visible edge through interaction states', async () => {
  const page=await fixture();
  try {
    await page.evaluate(()=>{
      showScene('settings');
      document.querySelector('.config-items').insertAdjacentHTML('beforeend','<button id="settingsAction" class="b3-button b3-button--outline">Open browser</button><button id="settingsCancel" class="b3-button b3-button--cancel" disabled>Cancel</button><button id="settingsText" class="b3-button b3-button--text">Text</button>');
    });
    const options=await page.evaluate(()=>window.options);
    for(const option of options) for(const mode of ['light','dark']) for(const density of ['standard','compact']) {
      await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)}, {option,mode,density});
      const action=page.locator('#settingsAction');
      const edge=await action.evaluate(e=>({width:getComputedStyle(e).borderTopWidth,style:getComputedStyle(e).borderTopStyle,color:getComputedStyle(e).borderTopColor,bg:getComputedStyle(e.closest('.config-items')).backgroundColor}));
      assert.equal(edge.width,'1px',option.mode+'/'+mode+'/'+density);
      assert.equal(edge.style,'solid');
      assert.notEqual(edge.color,edge.bg,'visible against settings background');
      const bounds=await action.boundingBox();
      await action.hover();
      assert.deepEqual(await action.boundingBox(),bounds,'hover does not move layout');
      assert.equal(await action.evaluate(e=>getComputedStyle(e).borderTopWidth),'1px');
      await action.focus();
      assert.equal(await action.evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
      assert(await page.locator('#settingsCancel').isDisabled());
      assert.equal(await page.locator('#settingsCancel').evaluate(e=>getComputedStyle(e).borderTopWidth),'1px');
      assert.equal(await page.locator('#settingsText').evaluate(e=>getComputedStyle(e).borderTopWidth),'0px','text buttons remain distinct');
    }
  } finally {await page.close()}
});

test('MV-BUG-0050: agent composer follows panel surface without document paper in all palettes and densities', async () => {
  const page = await fixture();
  try {
    // Native 3.8.10 composer reuses .protyle, including the global important paper rule.
    await page.locator('.plugin-standard').evaluate(e => e.insertAdjacentHTML('beforeend', `<div class="agent-chat"><div class="agent-chat__input-area" style="border:1px solid; padding:8px"><div class="agent-chat__composer-host protyle-lite-fragment protyle"><div class="protyle-content"><div class="protyle-wysiwyg" contenteditable="true"><div class="p"><div contenteditable="true" placeholder="输入消息，/技能...">Draft</div></div></div></div></div><button type="button">Model</button><button type="button" disabled>Send</button></div></div><div id="documentPaper" class="protyle">Document</div>`));
    const options = await page.evaluate(() => window.options);
    for (const option of options) for (const mode of ['light','dark']) for (const density of ['standard','compact']) {
      await page.evaluate(async ({option,mode,density}) => {
        document.documentElement.dataset.themeMode=mode;
        document.documentElement.dataset.uiDensity=density;
        await palette.select(option);
      }, {option,mode,density});
      const paint = await page.locator('.agent-chat__input-area').evaluate(e => {
        const css=n=>getComputedStyle(n), host=e.querySelector('.agent-chat__composer-host');
        return {area:css(e).backgroundColor, host:css(host).backgroundColor, paper:css(host).backgroundImage,
          panel:css(e.closest('.dockPanel')).backgroundColor, document:css(document.querySelector('#documentPaper')).backgroundImage,
          token:css(host).getPropertyValue('--m-d-bi').trim()};
      });
      assert.equal(paint.paper,'none',`${option.mode}/${mode}/${density} composer has no paper`);
      assert.equal(paint.host,paint.panel);
      assert.equal(paint.area,paint.panel);
      assert.equal(paint.document.replaceAll('"',''),paint.token.replaceAll('"',''),'document retains its palette paper');
    }
    const draft=page.locator('.agent-chat__input-area [placeholder]');
    await draft.fill('Editable draft');
    assert.equal(await draft.textContent(),'Editable draft');
    assert.equal(await page.locator('.agent-chat__input-area').evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
    assert(await page.locator('.agent-chat__input-area button[disabled]').isDisabled());
    await page.setViewportSize({width:720,height:720});
    const box=await page.locator('.agent-chat__input-area').boundingBox();
    assert(box.x>=0 && box.x+box.width<=720,'narrow composer stays in panel');
  } finally {await page.close();}
});

test('MV-BUG-0039..0042: 22 palettes give standard/custom docks and management pages readable local surfaces', async () => {
  const page = await fixture();
  try {
    const options = await page.evaluate(() => window.options);
    for (const option of options) for (const mode of ['light', 'dark']) {
      await page.evaluate(async ({option,mode}) => {document.documentElement.dataset.themeMode=mode; await palette.select(option);}, {option,mode});
      for (const scene of ['main','settings','history','template']) {
        await page.evaluate(scene => showScene(scene), scene);
        const result = await page.evaluate(auditManagementUI, scene);
        assert(result.ok, option.mode+'/'+mode+'/'+scene+': '+result.failures.join(', '));
      }
      await page.evaluate(() => showScene('settings'));
      const groupSurface=await page.locator('[data-key="dialog-setting"] .config-items').first().evaluate(e=>({group:getComputedStyle(e).backgroundColor,content:getComputedStyle(e.closest('.config__tab-wrap')).backgroundColor}));
      assert.equal(groupSurface.group,groupSurface.content,'settings groups follow content surface');
      for (const density of ['standard','compact']) {
        await page.evaluate(density=>document.documentElement.dataset.uiDensity=density,density);
        const navigationSurface=await page.locator('[data-key="dialog-setting"] .config__side').evaluate(e=>({navigation:getComputedStyle(e).backgroundColor,content:getComputedStyle(e.parentElement.querySelector('.config__tab-wrap')).backgroundColor,idle:getComputedStyle(e).getPropertyValue('--m-control-idle-bg').trim(),expected:getComputedStyle(e).getPropertyValue('--m-control-content-idle-bg').trim()}));
        assert.equal(navigationSurface.navigation,navigationSurface.content,'MV-BUG-0040: settings navigation follows its content surface');
        assert.equal(navigationSurface.idle,navigationSurface.expected,'settings navigation controls use content roles');
      }

      const field = page.locator('#fixtureInput');
      await field.fill('kept state');
      await page.locator('#fixtureSwitch').check();
      await page.locator('#fixtureSelect').selectOption('two');
      assert.equal(await field.inputValue(), 'kept state');
      assert(await page.locator('#fixtureSwitch').isChecked());
      assert.equal(await page.locator('#fixtureSelect').inputValue(), 'two');
      await page.locator('#fixtureInput').focus();
      assert.equal(await field.evaluate(e=>getComputedStyle(e).outlineStyle), 'solid');
      assert.equal(await page.locator('#semanticDanger').evaluate(e=>getComputedStyle(e).color), 'rgb(190, 40, 40)');
      await page.evaluate(() => showScene('history'));
      const selected = page.locator('.history__side .b3-list-item--focus');
      const before = await selected.boundingBox();
      await selected.hover();
      assert.deepEqual(await selected.boundingBox(), before);
      const row = page.locator('.history__side .b3-list-item:not(.b3-list-item--focus)');
      await row.hover();
      const hover = await row.evaluate(e => ({paint:getComputedStyle(e).backgroundColor, token:getComputedStyle(e).getPropertyValue('--m-control-panel-hover-bg')}));
      const channels = value => value.match(/[\d.]+/g).slice(0,3).map(Number);
      assert(channels(hover.paint).every((n,i)=>Math.abs(n-channels(hover.token)[i])<1));
      await page.evaluate(() => showScene('template'));
      const corners = await page.locator('.b3-dialog:has(.template-manager) .b3-dialog__header').evaluate(e => ({
        header: getComputedStyle(e).borderTopLeftRadius,
        shell: getComputedStyle(e.closest('.b3-dialog__container')).borderTopLeftRadius,
      }));
      assert.equal(corners.header, corners.shell, 'template header follows the exposed shell corners');
      await page.locator('.template-manager__source').fill('independent template');
      await page.locator('#fixturePreview').click();
      assert.equal(await page.locator('.template-manager__preview').textContent(), 'independent template');
    }
    await page.setViewportSize({width:720,height:720});
    for (const scene of ['settings','history','template']) {
      await page.evaluate(scene => showScene(scene), scene);
      const result=await page.evaluate(auditManagementUI,scene);
      assert(result.ok, scene+': '+result.failures.join(', '));
    }
  } finally {await page.close();}
});

test('MV-BUG-0039/C38: missing surfaces, occlusion and outside-window dialogs fail; unload restores priorities', async () => {
  const page=await fixture();
  try {
    await page.locator('.plugin-standard').evaluate(e=>e.style.backgroundColor='rgb(255, 0, 0)');
    assert(!(await page.evaluate(auditManagementUI,'main')).ok, 'inspect every Dock, including the custom panel after the native panel');
    await page.locator('.plugin-standard').evaluate(e=>e.style.backgroundColor='');
    await page.evaluate(()=>showScene('settings'));
    await page.locator('.config__side').evaluate(e=>e.hidden=true);
    assert(!(await page.evaluate(auditManagementUI,'settings')).ok);
    await page.locator('.config__side').evaluate(e=>e.hidden=false);
    await page.locator('[data-key="dialog-setting"] .b3-dialog__container').evaluate(e=>e.style.transform='translateX(1400px)');
    assert(!(await page.evaluate(auditManagementUI,'settings')).ok);
    await page.locator('[data-key="dialog-setting"] .b3-dialog__container').evaluate(e=>e.style.transform='');
    await page.evaluate(()=>{const cover=document.createElement('div');cover.id='cover';cover.style='position:fixed;inset:0;z-index:99999;background:white';document.body.append(cover)});
    assert(!(await page.evaluate(auditManagementUI,'settings')).ok);
    await page.locator('#cover').evaluate(e=>e.remove());
    await page.evaluate(()=>{
      showScene('history');
      const action=document.createElement('button');action.textContent='Hover-only preview action';
      action.style='opacity:0;pointer-events:none';document.querySelector('.history__text').append(action);
    });
    assert((await page.evaluate(auditManagementUI,'history')).ok, 'hidden preview actions are not visible management controls');
    await page.evaluate(()=>showScene('template'));
    await page.locator('.template-manager__source').evaluate(e=>{e.disabled=true;e.style.pointerEvents='none'});
    assert((await page.evaluate(auditManagementUI,'template')).ok, 'an intentionally disabled source is visible without a clickable hit target');
    const result=await page.evaluate(async()=>{
      palette.destroy();document.documentElement.style.setProperty('--m-ui-content-muted','rgb(1, 2, 3)','important');
      const {createPalette}=await import('/script/theme-palette.js');
      const next=createPalette(options);await next.restore();next.destroy();
      return [document.documentElement.style.getPropertyValue('--m-ui-content-muted'),document.documentElement.style.getPropertyPriority('--m-ui-content-muted')];
    });
    assert.deepEqual(result,['rgb(1, 2, 3)','important']);
  } finally {await page.close();}
});
