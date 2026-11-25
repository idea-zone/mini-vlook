import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {auditUI} from '../ui-audit.mjs';
import {parseCss} from '../css-parse.mjs';

const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url));
let browser,server,origin;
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
async function fixture(){
  const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/api/file/putFile',async r=>{
    const snapshot=JSON.parse(r.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
    await page.evaluate(v=>localStorage.setItem('mini-vlook-test-config',JSON.stringify(v)),snapshot);
    await r.fulfill({json:{code:0}});
  });
  await page.goto(origin+'/tools/fixtures/appearance.html');
  try{await page.waitForFunction(()=>window.ready,{},{timeout:5000});}
  catch(e){await page.close();throw new Error(`Appearance fixture failed to initialize: ${errors.join('; ')||e.message}`);}
  await settle(page);return page;
}
async function settle(page){await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));}
async function audit(page,options){const r=await page.evaluate(auditUI,{shell:false,...options});assert(r.ok,r.failures.join('\n'));return r;}

test('MV-BUG-0020/0031/0032: 22 palettes have readable quiet actions, tab states and solid scoped grids',async()=>{
  const page=await fixture();
  try{
    const options=await page.evaluate(()=>window.options);
    for(const option of options)for(const mode of ['light','dark']){
      await page.evaluate(async({option,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(option)}, {option,mode});
      await settle(page);
      await page.mouse.move(5,600);
      await page.locator('.protyle-background__action [data-type="icon"]').focus();
      await audit(page,{documentActions:true,database:true,tabGroups:true});
      const statusColors=await page.locator('#status .toolbar__item').evaluateAll(elements=>elements.map(e=>({color:getComputedStyle(e).color,bg:getComputedStyle(e.closest('#status')).backgroundColor})));
      for(const {color,bg} of statusColors){
        const rgb=value=>value.startsWith('color(srgb ')?value.slice(11,-1).split(/[\s/]+/).slice(0,3).map(n=>Number(n)*255):value.match(/[\d.]+/g).slice(0,3).map(Number);
        const luminance=value=>rgb(value).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0);
        const fg=luminance(color),surface=luminance(bg);
        assert((Math.max(fg,surface)+.05)/(Math.min(fg,surface)+.05)>=4.5,`${option.mode}/${mode}: status foreground follows its own surface: ${color} on ${bg}`);
      }
      const button=page.locator('.protyle-background__action [data-type="icon"]');
      assert.equal(await button.evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
      const tab=page.locator('[data-type="wnd"] > .fn__flex .item:not(.item--focus)').first();
      await tab.hover();await audit(page,{tabGroups:true});
      await button.hover();await audit(page,{documentActions:true});
      const other=page.locator('.protyle-background__action [data-type="tag"]');
      assert.equal(await other.evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)',`${option.mode}/${mode}: parent hover must not color tag`);
      assert.equal(await page.locator('#kanbanCell').evaluate(e=>getComputedStyle(e).borderRightWidth),'0px');
    }
  }finally{await page.close();}
});

test('MV-BUG-0020/0029: tab groups blend into their own surfaces in all modes and release contextual foregrounds',async()=>{
  const page=await fixture();
  try{
    const options=await page.evaluate(()=>window.options);
    for(const option of options)for(const mode of ['light','dark']){
      await page.evaluate(async({option,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(option)}, {option,mode});
      await settle(page);
      await page.mouse.move(5,600);
      const snapshot=()=>page.evaluate(()=>{
        const rgb=value=>value.startsWith('color(srgb ')?value.slice(11,-1).split(/[\s/]+/).slice(0,3).map(n=>Number(n)*255):value.match(/[\d.]+/g).slice(0,3).map(Number);
        const surface=selector=>{
          const bar=document.querySelector(selector),current=bar.querySelector('.item--focus'),idle=bar.querySelector('.item:not(.item--focus)');
          let parent=bar.parentElement;
          while(parent&&getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement;
          const bg=getComputedStyle(parent).backgroundColor,selected=getComputedStyle(current).backgroundColor;
          const delta=Math.max(...rgb(bg).map((v,i)=>Math.abs(v-rgb(selected)[i])));
          return {group:getComputedStyle(bar).backgroundColor,bg,selected,delta,
            idle:getComputedStyle(idle).backgroundColor,
            width:bar.getBoundingClientRect().width,height:bar.getBoundingClientRect().height};
        };
        return {document:surface('[data-type="wnd"] > .fn__flex > .layout-tab-bar'),database:surface('.av__header .layout-tab-bar')};
      });
      const before=await snapshot();
      for(const name of ['document','database']){
        const value=before[name];
        assert.equal(value.group,'rgba(0, 0, 0, 0)',`${option.mode}/${mode}: ${name} has no separate gray group block`);
        if(name==='database')assert.equal(value.idle,'rgba(0, 0, 0, 0)');else assert.notEqual(value.idle,'rgba(0, 0, 0, 0)','reference document bookmarks stay solid');
        assert(value.delta>0&&(name==='document'||value.delta<=16),`${option.mode}/${mode}: ${name} uses its own selected surface (${value.delta})`);
      }
      assert.notEqual(before.document.selected,before.database.selected,'top and content tabs must not share an unrelated panel surface');
      await audit(page,{tabGroups:true});
      await page.locator('[data-type="wnd"] > .fn__flex > .layout-tab-bar .item:not(.item--focus)').hover();
      await audit(page,{tabGroups:true});
      const hovered=await snapshot();
      assert.equal(hovered.document.width,before.document.width);assert.equal(hovered.document.height,before.document.height);
      await page.locator('.av__header .item:not(.item--focus)').hover();await audit(page,{tabGroups:true});
    }
    await page.evaluate(()=>palette.destroy());
    assert.deepEqual(await page.evaluate(()=>['--m-ui-document-tab-current-fg','--m-ui-document-tab-hover-fg'].filter(name=>document.documentElement.style.getPropertyValue(name))),[]);
  }finally{await page.close();}
});

test('MV-BUG-0031: actual popup lifetime marks only its trigger; command and input identity survive',async()=>{
  const page=await fixture();
  try{
    const button=page.locator('.protyle-background__action [data-type="icon"]');
    await button.click();await page.waitForFunction(()=>document.querySelector('[data-mini-vlook-action-open]'));
    assert.equal(await page.locator('[data-mini-vlook-action-open]').count(),1);
    assert.equal(await page.evaluate(()=>commands),1);
    await page.getByLabel('弹层输入').fill('原控件输入');
    assert.equal(await page.locator('.protyle-background__action').evaluate(e=>getComputedStyle(e).opacity),'1','expanded action survives host fade-out after focus enters popup');
    await page.getByLabel('弹层输入').press('Escape');await page.waitForFunction(()=>!document.querySelector('[data-mini-vlook-action-open]'));
    await button.press('Tab');assert.equal(await page.locator('.protyle-background__action [data-type="random"]').evaluate(e=>e.matches(':focus-visible')),true);
    await page.mouse.move(5,700);
    assert.equal(await page.locator('.protyle-background__action').evaluate(e=>getComputedStyle(e).opacity),'1','keyboard focus keeps host actions visible');
    await button.click();await page.waitForFunction(()=>document.querySelector('[data-mini-vlook-action-open]'));
    await page.evaluate(()=>layout.destroy());assert.equal(await page.locator('[data-mini-vlook-action-open]').count(),0);
  }finally{await page.close();}
});

test('MV-BUG-0032: selection, editable values, frozen surfaces and attribute colors remain distinct',async()=>{
  const page=await fixture();
  try{
    const chip=await page.locator('.b3-chip').evaluate(e=>getComputedStyle(e).backgroundColor);
    await page.locator('#selectCell').click();assert(await page.locator('#selectCell').evaluate(e=>e.classList.contains('av__cell--select')));
    await page.locator('#editableCell').fill('修改后的测试值');
    assert.equal(await page.locator('#editableCell').textContent(),'修改后的测试值');
    await page.locator('#editableCell').evaluate(e=>e.classList.add('av__cell--active'));
    const selected=await page.locator('#selectCell').evaluate(e=>getComputedStyle(e).backgroundColor);
    assert.notEqual(selected,await page.locator('.av__row--header').evaluate(e=>getComputedStyle(e).backgroundColor));
    assert.notEqual(await page.locator('#editableCell').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
    assert.equal(await page.locator('.b3-chip').evaluate(e=>getComputedStyle(e).backgroundColor),chip);
    assert.equal(await page.locator('#editableCell').evaluate(e=>getComputedStyle(e).position),'sticky');
  }finally{await page.close();}
});

test('MV-BUG-0033: host separator height cannot scroll docks over the toolbar',async()=>{
  const page=await fixture();
  try{
    for(const height of [400,720])for(const compact of [false,true])for(const hidden of [true,false]){
      await page.setViewportSize({width:1280,height});
      await page.evaluate(({compact,hidden})=>{
        document.documentElement.dataset.uiDensity=compact?'compact':'standard';
        document.body.classList.toggle('body--toolbar-hide',hidden);
      },{compact,hidden});
      await settle(page);
      const before=await page.locator('.layout__dockr').boundingBox();
      await audit(page,{separators:true});
      assert(await page.locator('#mainRow').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'separator must not create a scrollable shell');
      await page.mouse.move(before.x+50,before.y+60);await page.mouse.wheel(0,800);
      await settle(page);
      assert.equal(await page.locator('#mainRow').evaluate(e=>e.scrollTop),0);
      assert.deepEqual(await page.locator('.layout__dockr').boundingBox(),before);
      const header=await page.locator('#toolbar').boundingBox();
      assert(before.y>=header.y+header.height-.5,'dock title stays below toolbar');
    }
    await page.locator('.layout__dockr .layout-tab-container').evaluate(e=>{
      e.innerHTML='<div style="height:1200px">长内容末尾</div>';
    });
    const content=page.locator('.layout__dockr .layout-tab-container');
    const bounds=await content.boundingBox();
    await page.mouse.move(bounds.x+30,bounds.y+30);await page.mouse.wheel(0,500);
    await page.waitForFunction(()=>document.querySelector('.layout__dockr .layout-tab-container').scrollTop>0);
    assert.equal(await page.locator('#mainRow').evaluate(e=>e.scrollTop),0,'content scroll stays local');
    // Negative control: the old inherited 100% rule must fail the geometry audit.
    await page.evaluate(()=>document.body.classList.add('body--toolbar-hide'));
    await settle(page);
    await page.addStyleTag({content:'#layouts .layout__resize--lr::after{height:100%}'});
    const negative=await page.evaluate(auditUI,{shell:false,separators:true});
    assert(negative.failures.some(e=>e.includes('extends past resize area')),'audit must detect the original regression');
  }finally{await page.close();}
});

test('MV-BUG-0023/0033: measured lines preserve hit areas across density, toolbar, mutation and unload',async()=>{
  const page=await fixture();
  try{
    for(const compact of [false,true])for(const hidden of [true,false]){
      await page.evaluate(({compact,hidden})=>{document.documentElement.dataset.uiDensity=compact?'compact':'standard';document.body.classList.toggle('body--toolbar-hide',hidden)}, {compact,hidden});
      await settle(page);await audit(page,{separators:true,panels:true});
      const before=await page.locator('#leftResize').boundingBox();
      await page.evaluate(async()=>{const {createShellLayout}=await import('/script/shell-layout.js');window.same=createShellLayout(document.getElementById('layouts'),document.getElementById('toolbar'))===layout;layout.refresh()});
      await settle(page);assert(await page.evaluate(()=>same));assert.deepEqual(await page.locator('#leftResize').boundingBox(),before);
    }
    await page.locator('#leftResize').click();assert.equal(await page.evaluate(()=>resizeCalls),1);
    await page.evaluate(()=>{
      document.getElementById('mainRow').style.cssText='overflow:auto;flex:none;height:200px';
      document.querySelector('.layout__center').style.minHeight='700px';
      document.getElementById('mainRow').scrollTop=42;
    });
    await settle(page);await audit(page,{separators:true});
    const scrolled=await page.locator('#leftResize').boundingBox();
    const toolbar=await page.locator('#toolbar').boundingBox();
    const clip=await page.locator('#leftResize').evaluate(e=>Number(e.style.getPropertyValue('--mini-vlook-separator-start').replace('px','')));
    assert.equal(clip,Math.max(0,toolbar.y+toolbar.height-scrolled.y),'ancestor scroll updates clipping without a size change');
    await page.evaluate(()=>document.getElementById('mainRow').scrollTop=0);
    await settle(page);await audit(page,{separators:true});
    await page.evaluate(()=>{const e=document.createElement('div');e.id='newResize';e.className='layout__resize layout__resize--lr';e.style.setProperty('--mini-vlook-separator-start','7px');document.getElementById('mainRow').append(e)});
    await page.waitForFunction(()=>document.getElementById('newResize').hasAttribute('data-mini-vlook-separator'));
    await page.evaluate(()=>document.querySelector('.layout__dockr').classList.add('layout--float'));await settle(page);
    assert.equal(await page.locator('.layout--float').evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'6px');
    await page.evaluate(()=>layout.destroy());
    assert.equal(await page.locator('[data-mini-vlook-separator]').count(),0);
    assert.equal(await page.locator('#newResize').evaluate(e=>e.style.getPropertyValue('--mini-vlook-separator-start')),'7px');
    assert.equal(await page.locator('#leftResize').evaluate(e=>e.style.getPropertyValue('--mini-vlook-separator-start')),'');
    assert.equal(await page.locator('.layout__dockb').evaluate(e=>e.style.getPropertyValue('--mini-vlook-corner-bl')),'');
  }finally{await page.close();}
});

test('MV-BUG-0008: Note/Thinking switch and reload use distinct source colors and the original IDs',async()=>{
  const page=await fixture();
  try{
    for(const mode of ['light','dark']){
      const values=[];
      for(const id of ['mvButtonNote','mvButtonThinking','mvButtonNote']){
        await page.evaluate(async({id,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(options.find(o=>o.id===id))},{id,mode});
        values.push(await page.evaluate(()=>({id:document.querySelector('link[id^="theme-color-style"]').id,href:document.querySelector('link[id^="theme-color-style"]').getAttribute('href'),secondary:getComputedStyle(document.documentElement).getPropertyValue('--ac-t2').trim()})));
      }
      assert.equal(values[0].id,'theme-color-style-MiniVook-note');assert(values[0].href.endsWith('vlook-30-note.css'));
      assert.notEqual(values[0].secondary,values[1].secondary);assert.deepEqual(values[0],values[2]);
      await page.reload();await page.waitForFunction(()=>window.ready,{},{timeout:5000});
      await page.evaluate(mode=>document.documentElement.dataset.themeMode=mode,mode);
      await settle(page);
      const restored=await page.evaluate(()=>({id:document.querySelector('link[id^="theme-color-style"]').id,href:document.querySelector('link[id^="theme-color-style"]').getAttribute('href'),secondary:getComputedStyle(document.documentElement).getPropertyValue('--ac-t2').trim()}));
      assert.deepEqual(restored,values[0]);
    }
  }finally{await page.close();}
});

test('MV-BUG-0008/C25: Note renders neutral shell and states; switching and reload preserve role isolation',async()=>{
  const page=await fixture();
  const channels=value=>value.startsWith('color(srgb ')?value.slice(11,-1).split(/[\s/]+/).slice(0,3).map(n=>Number(n)*255):value.match(/[\d.]+/g).slice(0,3).map(Number);
  const capture=()=>page.evaluate(()=>{
    const bg=selector=>getComputedStyle(document.querySelector(selector)).backgroundColor;
    return {toolbar:bg('#toolbar'),tab:bg('[data-type="wnd"] > .fn__flex .item--focus'),
      sidebar:bg('.layout__dockl'),database:bg('.av__header .item--focus'),
      action:bg('.protyle-background__action [data-type="icon"]'),
      selected:bg('#selectCell'),sourceAccent:getComputedStyle(document.documentElement).getPropertyValue('--ac-t1').trim()};
  });
  const select=async(id,mode)=>{
    await page.evaluate(async({id,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(options.find(o=>o.id===id))},{id,mode});
    await settle(page);
  };
  try{
    for(const mode of ['light','dark']){
      await select('mvButtonThinking',mode);await page.mouse.move(5,600);const other=await capture();
      await select('mvButtonNote',mode);
      await page.locator('.protyle-background__action [data-type="icon"]').hover();
      await page.locator('#selectCell').click();
      const note=await capture();
      assert.equal(note.toolbar,mode==='light'?'rgb(235, 237, 239)':'rgb(56, 58, 60)');
      assert.equal(note.tab,mode==='light'?'rgb(255, 255, 255)':'rgb(28, 30, 31)');
      assert.equal(note.sourceAccent,mode==='light'?'#0075de':'#4395de');
      for(const name of ['toolbar','tab','sidebar','database','selected']){
        const rgb=channels(note[name]);
        assert(Math.max(...rgb)-Math.min(...rgb)<=6,`${mode}/${name} should be neutral: ${note[name]}`);
      }
      await page.locator('.protyle-background__action [data-type="icon"]').hover();
      await page.locator('.protyle-background__action [data-type="icon"]').focus();
      // ADR024: Note keeps a neutral shell, with half-strength source-blue interaction.
      const action=channels((await capture()).action);
      const expected=await page.locator('.protyle-background__action [data-type="icon"]').evaluate(e=>getComputedStyle(e).getPropertyValue('--m-control-content-hover-bg'));
      action.forEach((v,i)=>assert(Math.abs(v-channels(expected)[i])<=.5));
      await audit(page,{documentActions:true,database:true,tabGroups:true});
      const box=await page.locator('#toolbar').boundingBox();
      await page.locator('#selectCell').click();
      await select('mvButtonThinking',mode);await page.mouse.move(5,600);
      assert.deepEqual(await capture(),other,'Note surface aliases must leave with its stylesheet');
      assert.deepEqual(await page.locator('#toolbar').boundingBox(),box,'palette change preserves geometry');
      await select('mvButtonNote',mode);
      await page.reload();await page.waitForFunction(()=>window.ready,{},{timeout:5000});
      await page.evaluate(mode=>document.documentElement.dataset.themeMode=mode,mode);await settle(page);
      assert.equal((await capture()).toolbar,note.toolbar,'reload restores the neutral shell');
    }
  }finally{await page.close();}
});

test('MV-BUG-0031/32/33: new runtime gates reject absent required targets and invalid decoration',async()=>{
  const page=await fixture();
  try{
    await page.locator('.protyle-background__action [data-type="tag"]').evaluate(e=>e.remove());
    assert((await page.evaluate(auditUI,{shell:false,documentActions:true})).failures.some(e=>e.includes('document action tag')));
    await page.locator('.av__container').evaluate(e=>e.remove());
    assert((await page.evaluate(auditUI,{shell:false,database:true})).failures.some(e=>e.includes('database container')));
    await page.evaluate(()=>layout.destroy());
    assert((await page.evaluate(auditUI,{shell:false,separators:true})).failures.some(e=>e.includes('marker missing')));
  }finally{await page.close();}
});

test('MV-BUG-0008: actual Note cover resolves its own source images and foreground outline in both modes',async()=>{
  const page=await fixture();
  try{
    await page.evaluate(()=>{
      const samples=document.createElement('div');samples.className='protyle-wysiwyg';
      samples.innerHTML='<div class="h6" id="noteCoverSample"><div>Note封面</div></div>';
      document.querySelector('.layout__center .layout-tab-container').append(samples);
    });
    for(const [mode,side] of [['light','lg'],['dark','dk']]){
      const text=await readFile(`D:/P04Archive/a_installed/Typora/VLOOK-V2026.10/VLOOK-released-V2026.10.1/released/themes/vlook-note-${mode}.css`,'utf8');
      const source=parseCss(text,{lastDefinition:true}).defs;
      const logo=(source[mode].get(`--thm-c-logo-${side}`)??source.light.get(`--thm-c-logo-${side}`)).value;
      const asset=logo.replace(/^url\(["']?/,'').replace(/["']?\)$/,'');
      await page.evaluate(async mode=>{document.documentElement.dataset.themeMode=mode;await palette.select(options.find(o=>o.id==='mvButtonNote'))},mode);
      await settle(page);
      const actual=await page.locator('#noteCoverSample').evaluate(e=>{
        const s=getComputedStyle(e);
        return {image:s.backgroundImage,shadow:s.boxShadow,color:s.color,filter:s.filter,
          primary:getComputedStyle(document.documentElement).getPropertyValue('--primary-color').trim()};
      });
      assert(actual.image.includes(asset),`${mode}: cover must consume the Note source logo`);
      assert(actual.shadow.includes(actual.color)&&actual.shadow.includes('3px'),`${mode}: source foreground outline`);
      assert.equal(actual.primary,mode==='light'?'#0075de':'#4395de');
      assert.equal(actual.filter,mode==='light'?'brightness(1)':'brightness(0.9)');
    }
  }finally{await page.close();}
});

test('MV-BUG-0036/C26..31: 22 palettes resolve real hover/open/press/focus on five distinct surfaces',async()=>{
  const page=await fixture();
  const rgb=s=>s.startsWith('color(srgb ')?s.slice(11,-1).split(/[\s/]+/).slice(0,3).map(n=>Number(n)*255):s.match(/[\d.]+/g).slice(0,3).map(Number);
  const contrast=(a,b)=>{
    const l=c=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
    const x=l(a),y=l(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
  };
  try{
    await page.evaluate(()=>{
      const host=document.createElement('section');host.id='controlMatrix';host.style.cssText='position:fixed;inset:80px 180px auto 180px;z-index:9999;display:flex';
      for(const [context,cls,surface] of [['toolbar','toolbar__window','--m-menu-item-bg-color-1'],['dock','b3-label','--m-pn-c'],['panel','block__icons','--m-left-panel-bg-color'],['content','config__panel','--m-d-bc'],['popup','b3-menu','--b3-menu-background']]){
        const row=document.createElement('div');row.className=cls;row.dataset.context=context;
        row.style.cssText=`position:relative;display:block;width:160px;min-height:70px;background:var(${surface})`;
        row.innerHTML=`<button class="block__icon ${context==='content'?'protyle-breadcrumb__item':context==='panel'?'b3-list-item__action':''}" aria-label="${context}状态"><svg width="12" height="12"><rect width="12" height="12" fill="currentColor"/></svg></button>`;host.append(row);
      }
      document.body.append(host);
    });
    for(const option of await page.evaluate(()=>options))for(const mode of ['light','dark']){
      await page.evaluate(async({option,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(option)}, {option,mode});await settle(page);
      const accents=await page.evaluate(()=>{
        const e=document.createElement('i');document.body.append(e);
        const values=['--m-theme1-background','--m-theme2-background'].map(n=>{e.style.color=`var(${n})`;return getComputedStyle(e).color});e.remove();return values;
      });
      for(const context of ['toolbar','dock','panel','content','popup']){
        const button=page.locator(`[data-context="${context}"] button`);
        const surface=rgb(await page.locator(`[data-context="${context}"]`).evaluate((e,context)=>{const p=document.createElement('i');p.style.color=`var(${{toolbar:'--m-menu-item-bg-color-1',dock:'--m-pn-c',panel:'--m-left-panel-bg-color',content:'--m-d-bc',popup:'--b3-menu-background'}[context]})`;document.body.append(p);const color=getComputedStyle(p).color;p.remove();e.style.backgroundColor=color;return getComputedStyle(e).backgroundColor},context));
        const original=await button.boundingBox();
        for(const state of ['idle','hover','selected','selected-hover','pressed','focus','disabled']){
          await page.mouse.move(2,700);await button.evaluate((e,state)=>{e.removeAttribute('disabled');e.removeAttribute('aria-pressed');e.blur();if(['selected','selected-hover','pressed'].includes(state))e.setAttribute('aria-pressed','true');if(state==='disabled'){e.disabled=true;e.setAttribute('aria-pressed','true')}},state);
          if(['hover','selected-hover','pressed','disabled'].includes(state))await button.hover();
          if(state==='pressed')await page.mouse.down();
          if(state==='focus'){await button.focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');}
          const sample=await button.evaluate(e=>{const s=getComputedStyle(e),icon=getComputedStyle(e.querySelector('svg'));return {bg:s.backgroundColor,fg:icon.color,ring:s.outlineColor,width:s.outlineWidth,shadow:s.boxShadow,transition:s.transitionDuration}});
          const prefix=`${option.mode}/${mode}/${context}/${state}`;
          const ratios=mode==='dark'?{hover:.12,selected:.18,'selected-hover':.22,pressed:.26}:{hover:.08,selected:.12,'selected-hover':.16,pressed:.2};
          const amount=(ratios[state]||0)*(option.id==='mvButtonNote'?.5:1);
          if(amount){
            const accent=rgb(accents[state==='hover'?0:1]);
            rgb(sample.bg).forEach((v,i)=>assert(Math.abs(v-(surface[i]*(1-amount)+accent[i]*amount))<=1,prefix+': own-surface tint '+sample.bg));
            assert(sample.shadow.includes('inset'),prefix+': non-color selection cue');
          }else assert.equal(sample.bg,'rgba(0, 0, 0, 0)',prefix+': no extra fill');
          if(context==='toolbar'&&option.toolbarForeground==='white')assert.equal(sample.fg,'rgb(255, 255, 255)',prefix+': requested white');
          else assert(contrast(rgb(sample.fg),amount?rgb(sample.bg):surface)>=4.5,prefix+': readable shared foreground '+JSON.stringify({sample,surface}));
          if(state==='focus'){assert.equal(sample.width,'2px');if(context==='toolbar'&&option.toolbarForeground==='white')assert.equal(sample.ring,'rgb(255, 255, 255)');else assert(contrast(rgb(sample.ring),surface)>=3,prefix+': focus contrast')}
          assert.deepEqual(await button.boundingBox(),original,prefix+': stable geometry');
          if(state==='pressed')await page.mouse.up();
        }
      }
    }
    await page.evaluate(()=>{
      const host=document.getElementById('controlMatrix');host.innerHTML='<div data-topbar-custom="true"><button id="customChild" class="block__icon" style="background:rgb(12,34,56);color:rgb(230,240,250)">Custom</button></div><button id="dangerState" class="block__icon ft__error" style="color:rgb(190,20,20)">危险</button><button id="primaryState" class="b3-button">保存</button>';
    });
    await page.locator('#customChild').hover();
    assert.equal(await page.locator('#customChild').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(12, 34, 56)');
    await page.locator('#dangerState').hover();assert.equal(await page.locator('#dangerState').evaluate(e=>getComputedStyle(e).color),'rgb(190, 20, 20)');
    const primary=await page.locator('#primaryState').evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color}));
    assert(contrast(rgb(primary.fg),rgb(primary.bg))>=4.5);
    assert((await page.evaluate(auditUI,{shell:false,controls:true})).ok);
    await page.evaluate(()=>document.documentElement.style.removeProperty('--m-control-popup-hover-fg'));
    assert((await page.evaluate(auditUI,{shell:false,controls:true})).failures.some(s=>s.includes('--m-control-popup-hover-fg')));
    await page.evaluate(()=>palette.destroy());
    const leftover=await page.evaluate(()=>Array.from(document.documentElement.style).filter(n=>n.startsWith('--m-control-')));
    assert.deepEqual(leftover,[],'unload restores all owned dynamic control variables');
  }finally{await page.close();}
});


test('MV-BUG-0020: reference bookmark strip uses solid tabs, content rail and shared bottom rule',async()=>{
  const page=await fixture();
  try{
    const options=await page.evaluate(()=>window.options);
    const bar=page.locator('.layout__center [data-type="wnd"] > .fn__flex > .layout-tab-bar').first();
    const current=bar.locator('.item--focus'),idle=bar.locator('.item:not(.item--focus)').first();
    await page.evaluate(()=>{
      const row=document.querySelector('.layout__center [data-type="wnd"] > .fn__flex');
      row.insertAdjacentHTML('beforeend','<div class="layout-tab-bar layout-tab-bar--readonly"><div class="item item--readonly"><button class="block__icon" aria-label="新建验收页签">+</button><button class="block__icon" aria-label="更多验收页签">⌄</button></div></div>');
      window.tabClicks=0;row.querySelector('[aria-label="新建验收页签"]').onclick=()=>tabClicks++;
    });
    for(const option of options)for(const mode of ['light','dark']){
      await page.evaluate(async({option,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(option)}, {option,mode});
      await settle(page);
      const fused=await current.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color,marker:getComputedStyle(e,'::before').width}));
      const database=await page.locator('.av__header').evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e.querySelector('.item--focus')).color}));
      await page.evaluate(()=>document.body.classList.remove('body--toolbar-hide'));await settle(page);
      for(const density of ['standard','compact']){
        await page.evaluate(d=>document.documentElement.dataset.uiDensity=d,density);await settle(page);
        const surface=await bar.evaluate(e=>{
          const read=value=>{const probe=document.createElement('span');probe.style.color=`var(${value})`;document.body.append(probe);const result=getComputedStyle(probe).color;probe.remove();return result};
          const current=e.querySelector('.item--focus'),cs=getComputedStyle(current),line=getComputedStyle(current,'::before');
          return {rail:getComputedStyle(e.parentElement).backgroundColor,panel:read('--m-d-bc'),bg:cs.backgroundColor,content:read('--m-ui-notebook-tab-current-bg'),radius:cs.borderTopLeftRadius,lineHeight:line.height,lineWidth:parseFloat(line.width),marker:line.backgroundColor,transition:cs.transitionDuration};
        });
        assert.equal(surface.rail,surface.panel,`${option.mode}/${mode}: separate rail uses Dock background`);
        assert.equal(surface.bg,surface.content,'current bookmark uses its accent surface');
        assert.equal(surface.radius,'4px');assert.equal(await current.evaluate(e=>getComputedStyle(e,'::before').display),'none');
        assert.equal(surface.transition,'0s');
        await audit(page,{tabGroups:true});
        const geometry=await current.boundingBox(),idleGeometry=await idle.boundingBox();
        await current.hover();assert.deepEqual(await current.boundingBox(),geometry);
        await idle.hover();assert.deepEqual(await idle.boundingBox(),idleGeometry);
        await idle.press('ArrowRight');assert.equal(await idle.evaluate(e=>getComputedStyle(e).outlineWidth),'2px');
        const action=page.getByRole('button',{name:'新建验收页签',exact:true});
        assert.equal(await action.evaluate(e=>getComputedStyle(e).getPropertyValue('--m-control-idle-fg').trim()),await page.locator('html').evaluate(e=>e.style.getPropertyValue('--m-control-panel-idle-fg').trim()));
        assert.deepEqual(await page.locator('.av__header').evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e.querySelector('.item--focus')).color})),database,'database retains its own style');
        await action.click();
      }
      await page.evaluate(()=>document.body.classList.add('body--toolbar-hide'));await settle(page);
      assert.deepEqual(await current.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,fg:getComputedStyle(e).color,marker:getComputedStyle(e,'::before').width})),fused,'fusion recovers original colors and marker');
    }
    assert.equal(await page.evaluate(()=>tabClicks),44,'native action handlers survive style changes');
    await page.reload();await page.waitForFunction(()=>window.ready);
    await page.evaluate(()=>document.body.classList.remove('body--toolbar-hide'));await settle(page);
    assert.equal(await bar.locator('.item--focus').evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'4px','style works after reload without config writes');
  }finally{await page.close();}
});

test('MV-BUG-0044/0020: database gutters and distinct current document tiles adapt in 22 palettes',async()=>{
  const page=await fixture();
  try{
    const options=await page.evaluate(()=>window.options);
    const selectedSurfaces=new Set();
    for(const option of options)for(const mode of ['light','dark']){
      await page.evaluate(async({option,mode})=>{document.documentElement.dataset.themeMode=mode;await palette.select(option)}, {option,mode});
      const current=page.locator('[data-type="wnd"] > .fn__flex > .layout-tab-bar .item--focus').first();
      const geometry=await current.boundingBox();
      const tile=await current.evaluate(e=>({bg:getComputedStyle(e).backgroundColor,edge:getComputedStyle(e).outlineStyle,marker:getComputedStyle(e,'::before').width,ink:getComputedStyle(e).color,transition:getComputedStyle(e).transitionDuration}));
      selectedSurfaces.add(tile.bg);assert.equal(tile.edge,'none');assert.equal(await current.evaluate(e=>getComputedStyle(e,'::before').display),'none');
      assert.equal(tile.transition,'0s','palette changes do not retain the previous ink during the host transition');
      assert.equal(await page.locator('.av__header .item--focus').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
      if(option.toolbarForeground==='white')assert.equal(tile.ink,'rgb(255, 255, 255)');
      if(option.toolbarForeground==='graphite')assert.equal(tile.ink,'rgb(48, 42, 29)');
      await current.hover();assert.deepEqual(await current.boundingBox(),geometry,'hover keeps geometry');
      for(const density of ['standard','compact']){
        await page.evaluate(d=>document.documentElement.dataset.uiDensity=d,density);await settle(page);
        await audit(page,{database:true,tabGroups:true});
        const gutter=await page.locator('.av__container').first().evaluate(e=>({left:parseFloat(getComputedStyle(e).paddingLeft),right:parseFloat(getComputedStyle(e).paddingRight),outer:e.getBoundingClientRect().width,parent:e.parentElement.getBoundingClientRect().width}));
        assert.equal(gutter.left,density==='compact'?8:12);assert.equal(gutter.left,gutter.right);assert(gutter.outer<=gutter.parent+1,'gutter does not expand the outer frame');
      }
    }
    assert(selectedSurfaces.size>=15,'palettes retain their own accent surfaces');
    await page.evaluate(()=>document.querySelector('.av__container').style.padding='0');
    assert((await page.evaluate(auditUI,{shell:false,database:true})).failures.some(s=>s.includes('database gutter')));
    await page.evaluate(()=>palette.destroy());
    assert.equal(await page.locator('html').evaluate(e=>e.style.getPropertyValue('--m-ui-document-tab-current-bg')),'');
  }finally{await page.close();}
});

test('MV-BUG-0045: tab switch tracks real toolbar controls across dock widths, density and unload',async()=>{
 const page=await fixture();
 try{
   await page.evaluate(()=>{
     const row=document.querySelector('.layout__center [data-type="wnd"] > .fn__flex');
     row.insertAdjacentHTML('beforeend','<ul class="layout-tab-bar layout-tab-bar--readonly fn__flex-1" style="min-width:56px;margin-right:10px"><li class="item item--readonly" style="display:flex;flex:1"><button class="block__icon" data-type="new">+</button><span style="flex:1"></span><button class="block__icon" data-type="more">⌄</button></li></ul>');
     const css=document.createElement('style');css.textContent='.layout-tab-bar--readonly{flex-shrink:0}.layout-tab-bar--readonly .item{width:100%;margin:0}.layout__dockr{flex-shrink:0}.layout-tab-bar:not(.layout-tab-bar--readonly){flex:0 1 auto}';document.head.append(css);
     const actions=row.querySelector('.layout-tab-bar--readonly');actions.style.setProperty('--mini-vlook-tab-reserve','7px','important');
   });
   await settle(page);
   for(const width of [1280,1920]){
     await page.setViewportSize({width,height:720});
     for(const density of ['standard','compact'])for(const dockWidth of [0,160,320,640,900]){
       await page.evaluate(({density,dockWidth})=>{document.documentElement.dataset.uiDensity=density;document.querySelector('.layout__dockr').style.width=dockWidth+'px'}, {density,dockWidth});await settle(page);
       await audit(page,{tabActions:true});
     }
   }
   await page.evaluate(()=>{const button=document.createElement('button');button.className='toolbar__item';button.id='dynamicRight';button.style.width='180px';button.textContent='Plugin';document.getElementById('barMore').before(button);document.querySelector('.layout__dockr').style.width='0px'});await settle(page);await audit(page,{tabActions:true});
   await page.locator('#dynamicRight').evaluate(e=>e.remove());await settle(page);await audit(page,{tabActions:true});
   // A lower split can move without changing the row's size. Its own style
   // mutation must release the top reserve, then restore it on rejoining.
   await page.evaluate(()=>document.querySelector('.layout__center [data-type="wnd"] > .fn__flex').style.marginTop='100px');await settle(page);
   assert.equal(await page.locator('.layout-tab-bar--readonly').evaluate(e=>e.style.getPropertyValue('--mini-vlook-tab-reserve')),'0px');
   await audit(page,{tabActions:true});
   await page.evaluate(()=>document.querySelector('.layout__center [data-type="wnd"] > .fn__flex').style.removeProperty('margin-top'));await settle(page);await audit(page,{tabActions:true});
   assert(Number.parseFloat(await page.locator('.layout-tab-bar--readonly').evaluate(e=>e.style.getPropertyValue('--mini-vlook-tab-reserve')))>0);
   await page.evaluate(()=>document.body.classList.remove('body--toolbar-hide'));await settle(page);await audit(page,{tabActions:true});
   const reserve=await page.locator('.layout-tab-bar--readonly').evaluate(e=>e.style.getPropertyValue('--mini-vlook-tab-reserve'));assert.equal(reserve,'0px');
   await page.evaluate(()=>{layout.destroy();document.body.classList.add('body--toolbar-hide');document.querySelector('.layout__dockr').style.width='0px'});await settle(page);
   const restored=await page.locator('.layout-tab-bar--readonly').evaluate(e=>({reserve:e.style.getPropertyValue('--mini-vlook-tab-reserve'),priority:e.style.getPropertyPriority('--mini-vlook-tab-reserve'),host:e.style.marginRight,marker:e.hasAttribute('data-mini-vlook-tab-reserve')}));
   assert.deepEqual(restored,{reserve:'7px',priority:'important',host:'10px',marker:false});
   assert(!(await page.evaluate(auditUI,{shell:false,tabActions:true})).ok,'unprotected overlapping controls fail');
   await page.locator('.layout-tab-bar--readonly').evaluate(e=>e.remove());assert((await page.evaluate(auditUI,{shell:false,tabActions:true})).failures.some(s=>s.includes('required visible action bar')));
 }finally{await page.close();}
});

test('MV-BUG-0058: moving a fused title row left releases its cleared host reserve', async () => {
  const page = await fixture();
  try {
    await page.evaluate(() => {
      document.documentElement.dataset.frontend = 'desktop';
      const toolbar = document.getElementById('toolbar');
      toolbar.innerHTML = '<div id="drag" class="fn__flex-1"></div><button class="toolbar__item" style="flex:0 0 220px">Toolbar control</button>';
      const layouts = document.getElementById('layouts');
      Object.assign(layouts.style, {flexDirection:'row', width:'100%'});
      const pane = (id, margin) => `
        <div class="layout__wnd--center" id="${id}" style="flex:1;min-width:0">
          <div data-type="wnd">
            <div class="fn__flex window-controls-overlay__top-row">
              <ul class="layout-tab-bar fn__flex"><li class="item" data-type="tab-header">Document</li></ul>
              <ul class="layout-tab-bar layout-tab-bar--readonly fn__flex-1" style="min-width:56px;margin-right:${margin}px">
                <li class="item item--readonly">
                  <button class="block__icon" data-type="new">+</button>
                  <span class="fn__flex-1" style="align-self:stretch;app-region:drag"></span>
                  <button class="block__icon" data-type="more">⌄</button>
                </li>
              </ul>
            </div>
          </div>
        </div>`;
      layouts.innerHTML = pane('firstPane', 300.639);
      window.addTestSplit = () => layouts.insertAdjacentHTML('beforeend', pane('secondPane', 300.639));
      document.body.classList.add('body--toolbar-hide');
    });
    const first = page.locator('#firstPane .layout-tab-bar--readonly');
    const second = page.locator('#secondPane .layout-tab-bar--readonly');
    const metrics = actions => actions.evaluate(element => {
      const row = element.parentElement.getBoundingClientRect();
      const spacer = element.querySelector('.item--readonly > .fn__flex-1');
      const dragZone = spacer.getBoundingClientRect();
      const more = element.querySelector('[data-type="more"]').getBoundingClientRect();
      return {
        inline: element.style.marginRight,
        themeHost: element.style.getPropertyValue('--mini-vlook-host-tab-reserve'),
        themeReserve: element.style.getPropertyValue('--mini-vlook-tab-reserve'),
        margin: getComputedStyle(element).marginRight,
        gap: row.right - element.getBoundingClientRect().right,
        dragRegion: getComputedStyle(spacer).webkitAppRegion,
        dragCoversFormerGap: dragZone.left < row.right - 100 && dragZone.right > row.right - 100,
        moreInset: row.right - more.right,
      };
    });
    await settle(page);
    assert.equal((await metrics(first)).themeHost, '300.639px');
    await page.evaluate(() => {
      window.addTestSplit();
      document.querySelector('#firstPane .layout-tab-bar--readonly').style.removeProperty('margin-right');
    });
    await settle(page);
    const left = await metrics(first);
    assert.equal(left.inline, '');
    assert.equal(left.themeReserve, '0px', 'left pane ends before right toolbar controls');
    assert.equal(left.themeHost, '0px', 'host reset discards the previous single-pane reserve');
    assert.equal(left.margin, '0px');
    assert.equal(left.gap, 0);
    assert.equal(left.dragRegion, 'drag');
    assert(left.dragCoversFormerGap);
    assert.equal(left.moreInset, 4);
    const right = await metrics(second);
    assert.equal(right.themeHost, '300.639px');
    assert(right.gap >= 300);
    await second.evaluate(element => { element.style.marginRight = '350px'; });
    await settle(page);
    assert.equal((await metrics(second)).themeHost, '350px');
    await second.evaluate(element => element.style.removeProperty('margin-right'));
    await settle(page);
    const rightMeasured = await metrics(second);
    assert.equal(rightMeasured.themeHost, '0px');
    assert(rightMeasured.gap > 0, 'real toolbar reserve remains when host clears its own');
    assert.equal(rightMeasured.margin, rightMeasured.themeReserve);
    await page.evaluate(() => window.layout.destroy());
    assert.equal((await metrics(first)).themeHost, '');
    assert.equal((await metrics(second)).inline, '');
  } finally {
    await page.close();
  }
});


test('MV-BUG-0049: flat/legacy notebook colors, virtual reuse, reorder, late mount and teardown', async()=>{
  const page=await fixture();
  try {
    await page.evaluate(async()=>{
      const {createNotebookColors}=await import('/script/notebook-colors.js');
      window.createNotebookColors=createNotebookColors;
      window.treeColors=createNotebookColors(document.body);
      const panel=document.createElement('div');panel.className='sy__file';panel.id='rainbowTree';
      panel.innerHTML='<ul class="b3-list b3-list--background">'+Array.from({length:9},(_,i)=>
        `<li class="b3-list-item" data-type="navigation-root" data-tree-key="notebook:n${i}" aria-posinset="${i+1}">Notebook ${i}</li><li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:n${i}/doc">Document ${i}</li>`).join('')+
        '<li class="b3-list-item" data-type="navigation-root" data-tree-key="closed-notebook:closed">Closed</li></ul>';
      document.body.append(panel);
    });
    const roots=page.locator('#rainbowTree [data-type="navigation-root"][data-tree-key^="notebook:"]');
    const colors=()=>roots.evaluateAll(rows=>rows.map(e=>e.getAttribute('data-mv-notebook-color')));
    await page.waitForFunction(()=>document.querySelector('#rainbowTree [data-mv-notebook-color]'));
    assert.deepEqual(await colors(),['1','2','3','4','5','6','7','8','1']);
    assert.equal(await page.locator('[data-tree-key="closed-notebook:closed"]').getAttribute('data-mv-notebook-color'),null);
    assert.deepEqual(await page.locator('#rainbowTree [data-type="navigation-file"]').evaluateAll(rows=>rows.map(e=>e.getAttribute('data-mv-notebook-color'))),await colors());
    const options=await page.evaluate(()=>window.options);
    for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact']){
      await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)}, {option,mode,density});
      const paints=await roots.evaluateAll(rows=>rows.map(e=>getComputedStyle(e,'::before').backgroundImage));
      assert.equal(new Set(paints).size,8);assert.equal(paints[0],paints[8]);
      await page.locator('[data-tree-key="notebook:n1/doc"]').hover();
      assert.equal(await page.locator('[data-tree-key="notebook:n1/doc"]').evaluate(e=>getComputedStyle(e).backgroundColor),await roots.nth(1).evaluate(e=>{const p=document.createElement('span');p.style.backgroundColor='var(--mv-tree-bg)';e.append(p);const c=getComputedStyle(p).backgroundColor;p.remove();return c}));
    }
    await page.evaluate(()=>{document.querySelector('[data-tree-key="notebook:n0"]').setAttribute('aria-posinset','9');document.querySelector('[data-tree-key="notebook:n8"]').setAttribute('aria-posinset','1');document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-posinset','3')});
    await page.waitForFunction(()=>document.querySelector('[data-tree-key="notebook:n1/doc"]').getAttribute('data-mv-notebook-color')==='3');
    await page.evaluate(()=>{const list=document.querySelector('#rainbowTree ul');list.innerHTML='<li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:n1/deep">Virtual document</li>'});
    await page.waitForFunction(()=>document.querySelector('[data-tree-key="notebook:n1/deep"]').getAttribute('data-mv-notebook-color')==='3');
    await page.evaluate(()=>{treeColors.destroy();window.seedColors=createNotebookColors(document.body,{loadNotebooks:async()=>[{id:'n1',sort:3},{id:'closed',sort:0,closed:true},{id:'n0',sort:1}]})});
    await page.waitForFunction(()=>document.querySelector('[data-tree-key="notebook:n1/deep"]').getAttribute('data-mv-notebook-color')==='2');
    await page.evaluate(()=>{seedColors.destroy();document.querySelector('#rainbowTree').innerHTML='<ul><li class="b3-list-item" data-type="navigation-root">Legacy one</li><ul><li class="b3-list-item" data-type="navigation-file">Child</li></ul></ul><ul><li class="b3-list-item" data-type="navigation-root" data-mv-notebook-color="7">Legacy two</li></ul>';window.legacyColors=createNotebookColors(document.body)});
    assert.deepEqual(await page.locator('#rainbowTree .b3-list-item').evaluateAll(rows=>rows.map(e=>e.getAttribute('data-mv-notebook-color'))),['1','1','2']);
    await page.evaluate(()=>legacyColors.destroy());
    assert.deepEqual(await page.locator('#rainbowTree .b3-list-item').evaluateAll(rows=>rows.map(e=>e.getAttribute('data-mv-notebook-color'))),[null,null,'7']);
    await page.evaluate(()=>{
      document.querySelector('#rainbowTree').innerHTML='<ul><li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:late/child">Late</li></ul>';
      window.lateColors=createNotebookColors(document.body,{loadNotebooks:()=>new Promise(resolve=>window.resolveNotebookOrder=resolve)});
      lateColors.destroy();resolveNotebookOrder([{id:'late',sort:1}]);
    });
    await settle(page);
    assert.equal(await page.locator('#rainbowTree [data-mv-notebook-color]').count(),0,'late seed cannot remount after destroy');

  }finally{await page.close()}
});

test('MV-BUG-0020: document tab tops differ by 8px with equal bottoms in both toolbar modes',async()=>{
 const page=await fixture();
 try{
   const options=await page.evaluate(()=>window.options);
   const bar=page.locator('.layout__center [data-type="wnd"] > .fn__flex > .layout-tab-bar').first();
   for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact'])for(const merged of [false,true]){
     await page.evaluate(async({option,mode,density,merged})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;document.body.classList.toggle('body--toolbar-hide',merged);await palette.select(option)}, {option,mode,density,merged});
     const current=await bar.locator('.item--focus').boundingBox(),idle=await bar.locator('.item:not(.item--focus)').boundingBox();
     assert(Math.abs(idle.y-current.y-8)<.1,`${option.mode}/${mode}/${density}/${merged}: top difference`);
     assert(Math.abs(idle.y+idle.height-current.y-current.height)<.1,'bottoms align');
     const row=await bar.locator('..').boundingBox();
     assert.equal(row.height,density==='compact'?34:42,'outer row stays at host density');
     assert.equal(current.y+current.height,row.y+row.height-3,'tabs join the upper edge of the 3px rule');
     const shape=await bar.locator('.item--focus').evaluate(e=>({bottom:getComputedStyle(e).borderBottomLeftRadius,shadow:getComputedStyle(e).boxShadow}));
     assert.deepEqual(shape,{bottom:'0px',shadow:'none'});

     await bar.locator('.item:not(.item--focus)').hover();
     assert.deepEqual(await bar.locator('.item:not(.item--focus)').boundingBox(),idle,'hover does not move tab');
   }
   await page.addStyleTag({content:':root { --b3-ui-tab-min-height: initial; }'});
   for(const density of ['standard','compact']){
     await page.evaluate(d=>document.documentElement.dataset.uiDensity=d,density);
     const current=await bar.locator('.item--focus').boundingBox(),idle=await bar.locator('.item:not(.item--focus)').boundingBox();
     assert.equal(current.height,density==='compact'?28:32,'3.8.10 missing host token uses density fallback');
     assert.equal(idle.y-current.y,8);assert.equal(idle.y+idle.height,current.y+current.height);
   }

 }finally{await page.close()}
});


test('MV-BUG-0049: reference tree caps and descendant hairlines share one continuous track',async()=>{
 const page=await fixture();
 try{
   await page.evaluate(async()=>{
     const {createNotebookColors}=await import('/script/notebook-colors.js');
     const host=document.createElement('div');host.className='sy__file';host.id='referenceTree';host.style.width='320px';
     host.innerHTML='<ul class="b3-list"><li class="b3-list-item" data-type="navigation-root" data-tree-key="notebook:n" aria-posinset="1">Notebook</li><li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:n/one" style="--file-tree-depth:1">Child</li><li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:n/one/two" style="--file-tree-depth:2">Grandchild</li></ul>';
     document.body.append(host);window.trackColors=createNotebookColors(document.body);
   });
   await page.addStyleTag({content:'#referenceTree ul {margin:0;padding:0} #referenceTree .b3-list-item {height:28px;margin-block:1px;padding-left:calc(20px + var(--file-tree-depth,0)*24px)}'});
   for(const mode of ['light','dark']){
     await page.evaluate(m=>document.documentElement.dataset.themeMode=m,mode);
     const geometry=await page.locator('#referenceTree li').evaluateAll(rows=>rows.map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e,'::before');return {trackX:r.x+parseFloat(s.left),top:r.y+parseFloat(s.top),bottom:r.bottom-parseFloat(s.bottom),width:parseFloat(s.width),padding:parseFloat(getComputedStyle(e).paddingLeft),root:e.dataset.type==='navigation-root',paint:s.backgroundImage}}));
     assert.deepEqual(geometry.map(e=>e.trackX),[geometry[0].trackX,geometry[0].trackX,geometry[0].trackX]);
     assert.deepEqual(geometry.map(e=>e.width),[12,3,3]);
     assert(geometry[0].bottom>=geometry[1].top&&geometry[1].bottom>=geometry[2].top,'track has no gaps, including collapsed block margins');
     assert(geometry[2].padding>geometry[1].padding&&geometry[1].padding>geometry[0].padding,'depth indentation remains independent of the rail');
     assert.match(geometry[0].paint,/linear-gradient/);
   }
 }finally{await page.close()}
});


test('MV-BUG-0020: the underline has square rail ends and joins the readonly action bar',async()=>{
 const page=await fixture();
 try{
   await page.evaluate(()=>{
     const row=document.querySelector('.layout__center [data-type="wnd"] > .fn__flex');
     row.insertAdjacentHTML('beforeend','<div class="layout-tab-bar layout-tab-bar--readonly"><div class="item item--readonly"><span class="block__icon" data-type="new">+</span><span class="fn__flex-1"></span><span class="block__icon" data-type="more">⌄</span></div></div>');
   });
   const row=page.locator('.layout__center [data-type="wnd"] > .fn__flex').first();
   const options=await page.evaluate(()=>window.options);
   for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact'])for(const merged of [true,false]){
     await page.evaluate(async({option,mode,density,merged})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;document.body.classList.toggle('body--toolbar-hide',merged);await palette.select(option)}, {option,mode,density,merged});
     const rails=await row.locator(':scope > .layout-tab-bar').evaluateAll(bars=>bars.map(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {left:s.borderBottomLeftRadius,right:s.borderBottomRightRadius,line:s.borderBottomWidth,bottom:r.bottom}}));
     assert.equal(rails.length,2);
     for(const rail of rails){assert.equal(rail.left,'0px','rail bottom-left must be square, not a curled 6px corner');assert.equal(rail.right,'0px','rail bottom-right must be square');assert.equal(rail.line,'3px')}
     assert.equal(rails[0].bottom,rails[1].bottom,'both underline segments align');
     assert.equal(await row.locator('.item--focus').evaluate(e=>getComputedStyle(e).borderTopLeftRadius),'4px','tab top corners remain rounded');
   }
   const documentBar=row.locator('.layout-tab-bar:not(.layout-tab-bar--readonly)');
   const docStyle=await documentBar.evaluate(e=>getComputedStyle(e).borderBottomLeftRadius);
   assert.equal(docStyle,'0px');
   assert.equal(await page.locator('.av__header .layout-tab-bar').evaluate(e=>getComputedStyle(e).borderBottomLeftRadius),'6px','database rounding stays local');
 }finally{await page.close()}
});


test('MV-BUG-0049: leaf toggles do not paint gray dots on notebook rails; branch arrows survive',async()=>{
 const page=await fixture();
 try{
   await page.evaluate(()=>{
     const host=document.createElement('div');host.id='dotTree';host.className='sy__file';
     host.innerHTML='<li class="b3-list-item b3-list-item--hide-action" data-mv-notebook-color="3" data-type="navigation-file"><span class="b3-list-item__toggle fn__hidden"><svg width="16" height="16"></svg></span>Leaf</li><li class="b3-list-item b3-list-item--hide-action" data-mv-notebook-color="3" data-type="navigation-file"><span class="b3-list-item__toggle"><svg width="16" height="16"><use href="#fixtureIcon"/></svg></span>Branch</li>';
     document.body.append(host);
     const other=document.createElement('div');other.id='otherLeaf';other.innerHTML='<li class="b3-list-item b3-list-item--hide-action"><span class="b3-list-item__toggle fn__hidden"></span></li>';document.body.append(other);
   });
   for(const mode of ['light','dark'])for(const density of ['standard','compact']){
     await page.evaluate(({mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density}, {mode,density});
     const toggle=page.locator('#dotTree .fn__hidden');
     assert.equal(await toggle.evaluate(e=>getComputedStyle(e,'::before').content),'none','leaf pseudo must not paint a dot');
     assert.equal(await toggle.evaluate(e=>getComputedStyle(e,'::before').display),'none');
     const branch=page.locator('#dotTree .b3-list-item__toggle:not(.fn__hidden) svg');
     assert(await branch.isVisible(),'the real branch arrow stays visible');
     assert.equal(await page.locator('#dotTree li').first().evaluate(e=>getComputedStyle(e,'::before').width),'3px','the continuous rail remains');
     assert.equal(await page.locator('#otherLeaf .fn__hidden').evaluate(e=>getComputedStyle(e,'::before').content),'"•"','other lists keep their prior marker policy');
   }
 }finally{await page.close()}
});


test('MV-BUG-0049: larger disclosure arrows clear the rainbow rail and preserve nested indentation',async()=>{
 const page=await fixture();
 try{
   await page.addStyleTag({content:'#arrowTree {width:320px} #arrowTree .b3-list-item {display:flex;align-items:center;box-sizing:border-box;height:28px;padding:0 4px} .arrowHost .b3-list-item__toggle {display:flex;align-items:center;position:relative;flex-shrink:0;height:22px;padding:0 4px 0 calc(4px + var(--file-tree-depth,0)*24px)} .arrowHost .b3-list-item__arrow {width:14px;height:14px;flex-shrink:0} .arrowHost .b3-list-item__arrow--open {transform:rotate(90deg)} #arrowTree .b3-list-item__icon {width:24px;flex-shrink:0} #arrowTree .b3-list-item__text {min-width:0;flex:1;overflow:hidden;white-space:nowrap}'});
   await page.evaluate(()=>{
     const host=document.createElement('div');host.className='sy__file arrowHost';host.id='arrowTree';
     host.innerHTML=Array.from({length:3},(_,i)=>`<li class="b3-list-item b3-list-item--hide-action" data-mv-notebook-color="1" data-type="${i?'navigation-file':'navigation-root'}" style="--file-tree-depth:${i}"><span class="b3-list-item__toggle${i===2?' fn__hidden':''}"><svg class="b3-list-item__arrow${i===0?' b3-list-item__arrow--open':''}"><use href="#fixtureIcon"/></svg></span><span class="b3-list-item__icon">📄</span><span class="b3-list-item__text">Very long notebook or nested document title</span></li>`).join('');
     document.body.append(host);window.arrowClicks=0;
     host.querySelector('.b3-list-item__toggle').onclick=e=>{arrowClicks++;e.currentTarget.querySelector('svg').classList.toggle('b3-list-item__arrow--open')};
     const other=document.createElement('div');other.className='arrowHost';other.id='otherArrow';other.innerHTML='<span class="b3-list-item__toggle"><svg class="b3-list-item__arrow"></svg></span>';document.body.append(other);
   });
   for(const mode of ['light','dark'])for(const density of ['standard','compact'])for(const width of [320,180]){
     await page.evaluate(({mode,density,width})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;document.getElementById('arrowTree').style.width=width+'px'}, {mode,density,width});
     const rows=await page.locator('#arrowTree li').evaluateAll(rows=>rows.map(e=>{
       const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right}};
       return {row:rect(e),toggle:rect(e.querySelector('.b3-list-item__toggle')),arrow:rect(e.querySelector('svg')),text:rect(e.querySelector('.b3-list-item__text')),rail:parseFloat(getComputedStyle(e,'::before').width)};
     }));
     for(const r of rows){assert.equal(r.arrow.w,20);assert.equal(r.arrow.h,20);assert(r.toggle.w>=28&&r.toggle.h>=24,'click target remains larger than the glyph');assert(r.text.right<=r.row.right,'long titles remain within the tree')}
     assert(rows[0].arrow.x-(rows[0].row.x+rows[0].rail)>=8,'root arrow leaves at least 8px after the 12px cap');
     assert.equal(rows[1].arrow.x-rows[0].arrow.x,24);assert.equal(rows[2].arrow.x-rows[1].arrow.x,24);
     assert.equal(rows[1].text.x-rows[0].text.x,24);assert.equal(rows[2].text.x-rows[1].text.x,24);
     const toggle=page.locator('#arrowTree li').first().locator('.b3-list-item__toggle');
     await toggle.click();await toggle.click();
     assert.match(await toggle.locator('svg').getAttribute('class'),/arrow--open/,'original rotation class survives');
     assert.equal(await page.locator('#arrowTree .fn__hidden').evaluate(e=>getComputedStyle(e,'::before').content),'none');
     assert.equal(await page.locator('#otherArrow svg').evaluate(e=>e.getBoundingClientRect().width),14,'other panels keep their sizing');
   }
   assert.equal(await page.evaluate(()=>arrowClicks),16);
 }finally{await page.close()}
});


test('MV-BUG-0049: the final notebook rail fills spare panel space and fades without virtual-scroll overflow',async()=>{
 const page=await fixture();
 try{
   await page.addStyleTag({content:'#tailPanel {height:300px;width:320px;display:flex;flex-direction:column} #tailPanel .file-tree__items {flex:1;min-height:0;overflow:auto;padding-top:2px} #tailPanel ul[role=tree] {margin:0;padding:0;display:flex;flex-direction:column;min-height:0} #tailPanel li {height:28px;flex-shrink:0;margin-block:1px}'});
   await page.evaluate(async()=>{
     const host=document.createElement('div');host.className='sy__file';host.id='tailPanel';
     host.innerHTML='<div class="file-tree__items"><ul role="tree" class="b3-list"><li class="b3-list-item" data-type="navigation-root" data-tree-key="notebook:n0" aria-posinset="1">First</li><li class="b3-list-item" data-type="navigation-root" data-tree-key="notebook:n1" aria-posinset="2" aria-expanded="true">Last notebook</li><li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:n1/target">target</li></ul></div><div id="closedSection">Closed notebooks</div>';
     document.body.append(host);const {createNotebookColors}=await import('/script/notebook-colors.js');window.tailController=createNotebookColors(document.body);
   });
   const list=page.locator('#tailPanel ul[role=tree]'),viewport=page.locator('#tailPanel .file-tree__items');
   const tail=()=>list.evaluate(e=>{const p=getComputedStyle(e,'::after');return {color:e.getAttribute('data-mv-notebook-color'),content:p.content,width:p.width,height:parseFloat(p.height)||0,background:p.backgroundImage,events:p.pointerEvents}});
   const options=await page.evaluate(()=>window.options);
   for(const option of options)for(const mode of ['light','dark'])for(const density of ['standard','compact']){
     await page.evaluate(async({option,mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await palette.select(option)}, {option,mode,density});
     const t=await tail();assert.equal(t.color,'2','extension takes the final notebook color');assert.equal(t.content,'""');assert.equal(t.width,'3px');assert(t.height>100,'line extends through spare space');assert.match(t.background,/linear-gradient/);assert.match(t.background,/rgba\(0, 0, 0, 0\)|transparent/);assert.equal(t.events,'none');
     assert(await viewport.evaluate(e=>e.scrollHeight===e.clientHeight),'decorative tail cannot add scrolling');
   }
   await page.evaluate(()=>{
     document.querySelector('[data-tree-key="notebook:n0"]').setAttribute('aria-expanded','true');
     document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-expanded','false');
   });await settle(page);
   assert.equal((await tail()).color,null,'collapsed final notebook has no tail, even if earlier notebooks and stale child rows remain visible');
   assert.equal((await tail()).content,'none');
   assert.equal(await page.locator('[data-tree-key="notebook:n1"]').getAttribute('data-mv-notebook-color'),'2','collapsed root keeps its own colored cap');
   await page.evaluate(()=>document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-expanded','true'));await settle(page);
   assert.equal((await tail()).color,'2','expanding restores the final notebook tail immediately');
   await page.evaluate(()=>document.querySelector('[data-tree-key="notebook:n1/target"]').remove());await settle(page);
   assert((await tail()).height>100,'an expanded root with no mounted children still gets a tail');
   await page.evaluate(()=>document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-expanded','false'));await settle(page);
   assert.equal((await tail()).color,null,'a collapsed last root alone also hides the tail');
   await page.evaluate(()=>{
     document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-expanded','true');
     document.querySelector('#tailPanel ul').insertAdjacentHTML('beforeend','<li class="b3-list-item" data-type="navigation-file" data-tree-key="notebook:n1/target">target</li>');
   });await settle(page);
   const before=(await tail()).height;
   await page.locator('#tailPanel').evaluate(e=>e.style.height='400px');await settle(page);
   assert.equal((await tail()).height-before,100,'extension responds to resizing without measurements');
   await page.evaluate(()=>document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-posinset','8'));
   await page.waitForFunction(()=>document.querySelector('#tailPanel ul[role=tree]').getAttribute('data-mv-notebook-color')==='8');
   assert.equal((await tail()).color,'8');
   await page.evaluate(()=>document.querySelectorAll('#tailPanel [data-type="navigation-root"]').forEach(e=>e.remove()));await settle(page);
   assert.equal((await tail()).color,'8','mounted descendants preserve the tail when the expanded root is virtualized away');
   await page.evaluate(()=>document.querySelector('#tailPanel ul').insertAdjacentHTML('afterbegin','<li class="b3-list-item" data-type="navigation-root" data-tree-key="notebook:n1" aria-posinset="8" aria-expanded="false">Last notebook</li>'));await settle(page);
   assert.equal((await tail()).color,null,'explicit collapsed root overrides the descendant fallback');
   await page.evaluate(()=>document.querySelector('[data-tree-key="notebook:n1"]').setAttribute('aria-expanded','true'));await settle(page);
   assert.equal((await tail()).color,'8');
   await page.evaluate(()=>{const spacer=document.createElement('div');spacer.id='virtualBottomSpacer';spacer.style.cssText='height:1000px;flex-shrink:0';document.querySelector('#tailPanel ul').append(spacer)});await settle(page);
   assert.equal((await tail()).height,0,'virtual bottom spacer must not create an artificial visible tail');
   assert(await viewport.evaluate(e=>e.scrollHeight>e.clientHeight));
   await page.evaluate(()=>document.getElementById('virtualBottomSpacer').remove());await settle(page);assert((await tail()).height>100);
   await page.evaluate(()=>document.querySelector('#tailPanel ul').replaceChildren());
   await page.waitForFunction(()=>!document.querySelector('#tailPanel ul').hasAttribute('data-mv-notebook-color'));
   assert.equal((await tail()).content,'none','empty tree leaves no colored rail');
   await page.evaluate(()=>tailController.destroy());
   assert.equal(await page.locator('#tailPanel [data-mv-notebook-color]').count(),0);
   assert.equal(await page.locator('#closedSection').evaluate(e=>getComputedStyle(e,'::after').content),'none','closed notebook section has no extension');
 }finally{await page.close()}
});
