import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {defaultContentStyle,normalizeContentStyle} from '../../script/content-style-config.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url));
let server,browser,origin;
before(async()=>{
 server=createServer(async(req,res)=>{try{
  const path=decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace('/appearance/themes/mini-vlook/','/');
  const file=resolve(root,'.'+path);if(!file.startsWith(root))throw Error('Outside fixture');
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404);res.end();}});
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));origin=`http://127.0.0.1:${server.address().port}`;
 browser=await chromium.launch({headless:true,channel:'msedge'});
});
after(async()=>{await browser?.close();await new Promise(ok=>server?.close(ok));});
async function settle(page){await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));}
async function fixture(){
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 await page.goto(origin+'/tools/fixtures/content.html?sandbox');await page.waitForFunction(()=>window.ready);
 await page.addStyleTag({content:'.fn__none{display:none!important}.protyle-hint{position:fixed;display:flex;flex-direction:column;max-height:402px;padding:8px 0;min-width:320px;background:var(--b3-menu-background)}.b3-list-item{display:flex;align-items:center;border:0;background:transparent;color:inherit;text-align:left}.b3-list-item__graphic{width:14px;height:14px;margin-right:6px}.b3-list-item__meta{margin-left:8px}.b3-menu__separator{height:1px}.protyle-hint>div{flex:1;overflow:auto}'});
 await page.evaluate(()=>{
  const protyle=document.querySelector('.protyle');
  protyle.insertAdjacentHTML('beforeend','<div id="slash" class="protyle-hint hint--menu" style="left:80px;top:120px;--untouched:7"><div style="flex:1;overflow:auto"></div></div>');
  protyle.insertAdjacentHTML('afterbegin','<div class="protyle-title"><div class="protyle-wysiwyg" contenteditable="true">title</div></div>');
  window.menu=document.getElementById('slash');window.list=menu.firstElementChild;
  window.command=(i)=>`<button data-id="c${i}" data-value="${i}" class="b3-list-item b3-list-item--two${i===0?' b3-list-item--focus':''}" style="width:calc(100% - 16px)"><div class="b3-list-item__first"><svg class="b3-list-item__graphic"></svg><span class="b3-list-item__text">命令${i} 超长插件名称ABCDEFGHIJKLMNOPQRSTUVWXYZ</span><span class="b3-list-item__meta">Ctrl+Shift+Alt+M</span></div></button>`;
  window.populate=(n=90,separator=true)=>{list.innerHTML=Array.from({length:n},(_,i)=>(separator&&i===9?'<button class="b3-menu__separator"></button>':'')+command(i)).join('');};populate();
  window.editor=protyle.querySelector(':scope > .protyle-wysiwyg');window.input=editor.querySelector('[contenteditable]');input.id='slash-input';
  window.executed=[];window.nativeKeys=[];
  // Native fixture deliberately uses one-dimensional navigation. A theme miss
  // therefore yields a different target; Enter resolves the host focus marker.
  editor.addEventListener('keydown',e=>{
   if(menu.classList.contains('fn__none'))return;
   nativeKeys.push(e.key);const items=[...list.querySelectorAll('.b3-list-item')],focus=list.querySelector('.b3-list-item--focus');
   if(e.key==='Enter'){executed.push(focus?.dataset.id);menu.classList.add('fn__none');e.preventDefault();}
   if(e.key==='Escape'){menu.classList.add('fn__none');e.preventDefault();}
   if(['ArrowUp','ArrowDown'].includes(e.key)&&focus){let i=items.indexOf(focus)+(e.key==='ArrowDown'?1:-1);focus.classList.remove('b3-list-item--focus');items[(i+items.length)%items.length].classList.add('b3-list-item--focus');e.preventDefault();}
  });
  menu.addEventListener('click',e=>{const item=e.target.closest('.b3-list-item');if(item)executed.push(item.dataset.id);});
 });await settle(page);return page;
}
async function openSettings(page){await page.evaluate(()=>content.open(document.getElementById('outside')));}
async function configure(page,columns=4,enabled=true){
 await openSettings(page);await page.getByRole('switch',{name:'多栏显示',exact:true}).setChecked(true);
 await page.getByLabel('显示列数',{exact:true}).selectOption(String(columns));
 await page.getByRole('switch',{name:'多栏显示',exact:true}).setChecked(enabled);
 await page.getByRole('button',{name:'保存',exact:true}).click();await settle(page);
}
const focus=page=>page.locator('#slash .b3-list-item--focus').getAttribute('data-id');
async function press(page,key){await page.locator('#slash-input').press(key);}

test('MV-BUG-0057/C75: strict defaults, six integer settings, legacy config and invalid values',()=>{
 assert.equal(defaultContentStyle.slashMenuEnabled,true);assert.equal(defaultContentStyle.slashMenuColumns,4);
 for(let i=1;i<=6;i++)assert.equal(normalizeContentStyle({slashMenuColumns:i}).slashMenuColumns,i);
 for(const value of [0,7,2.5,'4',null,false,{},NaN])assert.equal(normalizeContentStyle({slashMenuColumns:value}).slashMenuColumns,4);
 assert.equal(normalizeContentStyle({version:1,font:'book'}).font,'book');assert.equal(normalizeContentStyle({slashMenuEnabled:false}).slashMenuEnabled,false);
});

test('MV-BUG-0057/C75: row navigation, separators, short rows, edges, common scroll and native activation',async()=>{
 const page=await fixture();try{
 await press(page,'ArrowRight');assert.equal(await focus(page),'c1');await press(page,'ArrowDown');assert.equal(await focus(page),'c5');
 await press(page,'ArrowDown');assert.equal(await focus(page),'c8');await press(page,'ArrowUp');assert.equal(await focus(page),'c5');
 await press(page,'Home');await press(page,'ArrowLeft');await press(page,'ArrowUp');assert.equal(await focus(page),'c0');
 await press(page,'ArrowRight');await press(page,'ArrowRight');await press(page,'ArrowRight');await press(page,'ArrowRight');assert.equal(await focus(page),'c3');
 const before=await page.evaluate(()=>({y:scrollY,top:editor.closest('.protyle').scrollTop,rects:[...list.children].slice(0,4).map(e=>e.getBoundingClientRect().top)}));
 for(let i=0;i<18;i++)await press(page,'ArrowDown');
 const after=await page.evaluate(()=>({y:scrollY,top:editor.closest('.protyle').scrollTop,scroll:list.scrollTop,outer:menu.scrollTop,rects:[...list.children].slice(0,4).map(e=>e.getBoundingClientRect().top)}));
 assert(after.scroll>0);assert.equal(after.outer,0);assert.equal(after.y,before.y);assert.equal(after.top,before.top);
 assert(after.rects.every((v,i)=>Math.abs(before.rects[i]-v-after.scroll)<1));
 await press(page,'End');await press(page,'ArrowRight');await press(page,'ArrowDown');assert.equal(await focus(page),'c89');
 assert.deepEqual(await page.evaluate(()=>nativeKeys),[]);
 await press(page,'Enter');assert.deepEqual(await page.evaluate(()=>executed),['c89']);assert(await page.locator('#slash').evaluate(e=>e.classList.contains('fn__none')));
 }finally{await page.close();}
});

test('MV-BUG-0057/C75: filtering, plugins, hidden/disabled commands, resize and unrelated hints',async()=>{
 const page=await fixture();try{
 await page.evaluate(()=>{populate(7,false);list.children[1].disabled=true;list.children[2].classList.add('fn__none');});await settle(page);
 await press(page,'ArrowRight');assert.equal(await focus(page),'c3');
 await page.evaluate(()=>{list.insertAdjacentHTML('beforeend',command(7));});await settle(page);await press(page,'End');assert.equal(await focus(page),'c7');
 await configure(page,6);await page.setViewportSize({width:390,height:650});await settle(page);
 assert.equal(await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--mv-slash-count')),'1');
 const dimensions=await page.locator('#slash').evaluate(e=>({left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right,sw:e.scrollWidth,cw:e.clientWidth,ls:e.firstElementChild.scrollWidth,lc:e.firstElementChild.clientWidth}));
 assert(dimensions.left>=8&&dimensions.right<=382);assert(dimensions.sw<=dimensions.cw);assert(dimensions.ls<=dimensions.lc);
 await page.setViewportSize({width:1440,height:900});await settle(page);assert.equal(await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--mv-slash-count')),'6');
 await page.evaluate(()=>{menu.classList.remove('hint--menu');populate(4,false);});await settle(page);
 assert.equal(await page.locator('#slash').getAttribute('data-mv-slash-menu'),null);await press(page,'ArrowDown');assert.equal(await focus(page),'c1');
 await page.evaluate(()=>{menu.classList.add('hint--menu');menu.insertAdjacentHTML('afterbegin','<input class="b3-text-field">');});await settle(page);
 assert.equal(await page.locator('#slash').getAttribute('data-mv-slash-menu'),null);
 await page.evaluate(()=>{menu.querySelector('input').remove();menu.classList.add('fn__none');});await settle(page);
 await page.evaluate(()=>menu.classList.remove('fn__none'));await settle(page);
 await page.setViewportSize({width:600,height:600});await settle(page);
 assert.equal(await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--mv-slash-count')),'2');
 await page.evaluate(()=>document.body.append(menu));await settle(page);
 assert.equal(await page.locator('#slash').getAttribute('data-mv-slash-menu'),null);
 }finally{await page.close();}
});

test('MV-BUG-0057/C75: settings preview, cancel, defaults, failed save, reload and unload',async()=>{
 const page=await fixture();try{
 const original=await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--untouched'));
 await openSettings(page);await page.getByLabel('显示列数',{exact:true}).selectOption('6');await settle(page);
 assert.equal(await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--mv-slash-count')),'6');
 await page.getByRole('switch',{name:'多栏显示',exact:true}).uncheck();assert.equal(await page.getByLabel('显示列数',{exact:true}).isEnabled(),false);
 await page.getByRole('button',{name:'取消',exact:true}).click();await settle(page);assert.equal(await page.locator('#slash').getAttribute('data-mv-slash-menu'),'grid');
 assert.equal(await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--mv-slash-count')),'4');
 await configure(page,3,false);assert.equal(await page.locator('#slash').getAttribute('data-mv-slash-menu'),'single');
 await press(page,'ArrowUp');assert.equal(await focus(page),'c89');
 await page.reload();await page.waitForFunction(()=>window.ready);assert.equal(await page.evaluate(()=>content.value.slashMenuEnabled),false);assert.equal(await page.evaluate(()=>content.value.slashMenuColumns),3);
 await openSettings(page);await page.getByRole('button',{name:'恢复默认',exact:true}).click();assert.equal(await page.getByRole('switch',{name:'多栏显示',exact:true}).isChecked(),true);assert.equal(await page.getByLabel('显示列数',{exact:true}).inputValue(),'4');
 await page.evaluate(()=>{window.savedFetch=fetch;window.fetch=async(url,init)=>url==='/api/file/putFile'?new Response('{"code":1,"msg":"test failure"}',{headers:{'Content-Type':'application/json'}}):savedFetch(url,init);});
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByRole('status').filter({hasText:'保存失败'}).waitFor();
 assert.equal(await page.evaluate(()=>content.value.slashMenuEnabled),false);await page.evaluate(()=>window.fetch=savedFetch);await page.getByRole('button',{name:'保存',exact:true}).click();
 await page.waitForFunction(()=>content.value.slashMenuEnabled===true);
 await page.evaluate(()=>content.destroy());assert.equal(await page.locator('html').getAttribute('data-mv-slash-enabled'),null);assert.equal(original,'7');
 }finally{await page.close();}
});

test('MV-BUG-0057/C75: modifiers, composition, multiple editor identity and teardown preserve host events and nodes',async()=>{
 const page=await fixture();try{
 const result=await page.evaluate(()=>{
  input.focus();const events=[];
  for(const opts of [{key:'ArrowRight',isComposing:true},{key:'ArrowRight',ctrlKey:true},{key:'ArrowRight',shiftKey:true}]){
   const e=new KeyboardEvent('keydown',{bubbles:true,cancelable:true,...opts});input.dispatchEvent(e);events.push(e.defaultPrevented);
  }return events;
 });assert.deepEqual(result,[false,false,false]);
 await page.evaluate(()=>{const other=document.createElement('div');other.className='protyle';other.innerHTML='<div class="protyle-wysiwyg"><div contenteditable="true" id="other-input">other</div></div>';document.body.append(other);});
 await page.locator('#other-input').press('ArrowRight');assert.equal(await focus(page),'c0');
 const nodes=await page.evaluate(()=>{window.originalButtons=[...list.children];return originalButtons.length;});
 await configure(page,2);await page.evaluate(()=>content.destroy());
 assert.equal(await page.locator('#slash').getAttribute('data-mv-slash-menu'),null);
 assert(await page.evaluate(()=>originalButtons.every((e,i)=>e===list.children[i])));assert.equal(await page.locator('#slash').evaluate(e=>e.style.getPropertyValue('--untouched')),'7');
 assert.equal(await page.locator('#slash > div > *').count(),nodes);await press(page,'ArrowDown');assert.equal(await focus(page),'c1');
 }finally{await page.close();}
});

test('MV-BUG-0057/C75: all 308 palette/mode/density/column states fit vertically with readable native actions',async()=>{
 const page=await fixture();try{
 for(const mode of ['light','dark'])for(const density of ['standard','compact']){
  await page.locator('html').evaluate((e,v)=>{e.dataset.themeMode=v.mode;e.dataset.uiDensity=v.density;},{mode,density});
  for(const id of await page.evaluate(()=>options.map(o=>o.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
   for(const count of [1,2,3,4,5,6,0]){
    await configure(page,count||4,count!==0);
    const result=await page.evaluate(()=>{
     const r=menu.getBoundingClientRect(),l=list.getBoundingClientRect(),items=[...list.querySelectorAll('.b3-list-item')],rects=items.slice(0,6).map(e=>e.getBoundingClientRect());
     const style=getComputedStyle(items[0]),parent=getComputedStyle(menu);
     return {right:r.right,left:r.left,bottom:r.bottom,top:r.top,sw:list.scrollWidth,cw:list.clientWidth,mw:menu.scrollWidth,mc:menu.clientWidth,scroll:list.scrollHeight>list.clientHeight,columns:Number(menu.style.getPropertyValue('--mv-slash-count')),heights:rects.map(r=>r.height),bg:style.backgroundColor,fg:style.color,paper:parent.backgroundColor,overflow:getComputedStyle(list).overflowY,outer:getComputedStyle(menu).overflowY};
    });
    assert(result.left>=8&&result.right<=1432&&result.top>=8&&result.bottom<=892,JSON.stringify({id,mode,density,count,result}));
    assert(result.sw<=result.cw&&result.mw<=result.mc);assert(result.scroll);assert.equal(result.columns,count||1);assert(result.heights.every(h=>h===30));assert.equal(result.overflow,'auto');assert.equal(result.outer,'hidden');assert.notEqual(result.fg,result.bg);
   }
  }
 }
 }finally{await page.close();}
});
