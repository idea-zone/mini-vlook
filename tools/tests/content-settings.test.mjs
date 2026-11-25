import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeContentStyle,defaultContentStyle} from '../../script/content-style-config.js';
import {colorContrast} from '../../script/control-colors.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url));
let server,browser,origin;
before(async()=>{
 server=createServer(async(req,res)=>{
  try{
   const path=decodeURIComponent(new URL(req.url,'http://fixture').pathname).replace('/appearance/themes/mini-vlook/','/');
   const file=resolve(root,'.'+path);if(!file.startsWith(root+sep)&&!file.startsWith(root))throw Error('Outside fixture');
   res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css'})[extname(file)]||'application/octet-stream');
   res.end(await readFile(file));
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok));origin=`http://127.0.0.1:${server.address().port}`;
 browser=await chromium.launch({headless:true,channel:'msedge'});
});
after(async()=>{await browser?.close();await new Promise(ok=>server?.close(ok));});
async function fixture(config={}){
 const page=await browser.newPage({viewport:{width:1000,height:800}}),writes=[];
 page.on('pageerror',error=>console.error('Content fixture:',error.message));
 await page.addInitScript(v=>{if(!localStorage.getItem('content-test-config'))localStorage.setItem('content-test-config',JSON.stringify(v));},config);
 await page.route('**/api/file/putFile',async route=>{
  const text=route.request().postDataBuffer().toString();const snapshot=JSON.parse(text.match(/\{[\s\S]*\}/)[0]);writes.push(snapshot);
  await route.fulfill({json:{code:0}});
 });
 await page.goto(origin+'/tools/fixtures/content.html');await page.waitForFunction(()=>window.ready);
 return {page,writes};
}
async function open(page){await page.locator('#minivlookToolbar').click();await page.getByRole('menuitem',{name:'内容样式设置',exact:true}).click();}

const channels = value => {
 const n=value.match(/[\d.]+/g).map(Number);
 return value.startsWith('color(srgb ')?n.slice(0,3).map(v=>v*255):n.slice(0,3);
};
function assertTint(actual,ink,paper,ratio) {
 const a=channels(actual),i=channels(ink),p=channels(paper);
 assert(a.every((v,k)=>Math.abs(v-(i[k]*ratio+p[k]*(1-ratio)))<1),'tag tint uses the current palette, within RGB rounding');
}

test('MV-BUG-0056/C72: badge color preferences default to item, validate enums and preserve version one',()=>{
 assert.equal(defaultContentStyle.badgeColorVisibility,'item');
 for(const value of ['always','cursor','item'])assert.equal(normalizeContentStyle({version:1,badgeColorVisibility:value}).badgeColorVisibility,value);
 for(const value of [null,false,'bad',{},1])assert.equal(normalizeContentStyle({badgeColorVisibility:value}).badgeColorVisibility,'item');
 assert.equal(normalizeContentStyle({version:1,font:'book'}).badgeColorVisibility,'item');
});

async function badgeFixture(page){
 await page.evaluate(()=>{
  const editor=document.querySelector('.protyle-wysiwyg');
  editor.insertAdjacentHTML('afterbegin',`<div data-node-id="badge-one"><div contenteditable="true"><span data-type="em">1</span><span data-type="em code">2</span><span id="badge-color" data-type="sub em" style="background:rgb(120,200,190)">RD</span>after</div></div>
   <div data-node-id="badge-two"><div contenteditable="true"><span data-type="em code">单徽章</span><span data-type="em">尾</span><span id="badge-color-two" data-type="em sub">Bu!</span></div></div>
   <div data-node-id="badge-other"><div contenteditable="true">离开编辑段落</div></div>
   <div data-node-id="badge-native"><div contenteditable="true"><span id="ordinary-sub" data-type="em sub">原生下标</span><span data-type="em">普通强调</span><span id="unrelated-sub" data-type="em sub">不是徽章</span></div></div>
   <div class="av" data-node-id="badge-av"><div contenteditable="true"><span data-type="em code">数据库</span><span id="av-color" data-type="em sub">RD</span></div></div>`);
 });
 await page.mouse.move(990,790);
}
const badgeSize=page=>page.locator('#badge-color').evaluate(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height,font:getComputedStyle(e).fontSize,text:e.textContent,bg:getComputedStyle(e).backgroundColor}));

test('MV-BUG-0056/C72: dot reveals on hover, caret and selection; IME stays open and note DOM never changes',async()=>{
 const {page}=await fixture({mvOptionContentStyle:{version:1,badgeColorVisibility:'cursor'}});
 try{
 await badgeFixture(page);
 const original=await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML);
 assert.equal((await badgeSize(page)).width,6);
 assert.equal((await badgeSize(page)).height,6);
 await page.locator('[data-node-id="badge-one"] > div').hover();
 assert((await badgeSize(page)).width>6);
 await page.locator('#badge-color').click();await page.mouse.move(990,790);
 await page.waitForFunction(()=>document.querySelector('#badge-color').getBoundingClientRect().width>6);
 await page.keyboard.press('End');await page.keyboard.press('ArrowLeft');
 await page.waitForFunction(()=>document.querySelector('#badge-color').getBoundingClientRect().width>6);
 assert((await badgeSize(page)).width>6,'keyboard caret remains editable');
 await page.evaluate(()=>document.querySelector('#badge-color').dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));
 await page.locator('[data-node-id="badge-other"] > div').click();await page.mouse.move(990,790);
 assert((await badgeSize(page)).width>6,'composition does not collapse midway');
 await page.evaluate(()=>document.querySelector('#badge-color').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));
 await page.waitForFunction(()=>document.querySelector('#badge-color').getBoundingClientRect().width===6);
 await page.evaluate(()=>{
  const a=document.querySelector('#badge-color'),b=document.querySelector('#badge-color-two');
  a.parentElement.focus();const r=document.createRange();r.setStart(a.firstChild,0);r.setEnd(b.firstChild,2);getSelection().removeAllRanges();getSelection().addRange(r);
 });
 await page.waitForFunction(()=>document.querySelector('#badge-color-two').getBoundingClientRect().width>6);
 assert((await badgeSize(page)).width>6);
 await page.locator('#outside').click();
 await page.waitForFunction(()=>document.querySelector('#badge-color').getBoundingClientRect().width===6);
 assert.equal(await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML),original);
 assert.equal((await badgeSize(page)).text,'RD');
 for(const id of ['ordinary-sub','unrelated-sub','av-color'])assert(await page.locator('#'+id).evaluate(e=>getComputedStyle(e).fontSize!=='0px'));
 await page.evaluate(()=>content.destroy());
 assert.equal(await page.locator('style[data-mv-badge-color-visibility]').count(),0);
 assert((await badgeSize(page)).width>6);
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: badge display preview, cancel, default, failure retry, saving lock and reload',async()=>{
 const {page,writes}=await fixture({mvOptionOther:'keep',mvOptionContentStyle:{version:1,font:'book'}});
 try{
 await badgeFixture(page);await open(page);
 const field=page.getByLabel('徽章色号显示',{exact:true});assert.equal(await field.inputValue(),'item');
 await field.selectOption('always');assert((await badgeSize(page)).width>6);
 await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal((await badgeSize(page)).width,6);
 await open(page);await field.selectOption('always');await page.getByRole('button',{name:'恢复默认',exact:true}).click();assert.equal(await field.inputValue(),'item');
 await field.selectOption('always');
 await page.route('**/api/file/putFile',r=>r.fulfill({status:500,body:'failed'}));
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByRole('status').filter({hasText:'保存失败'}).waitFor();
 assert.equal(await field.inputValue(),'always');assert(await field.isEnabled());
 await page.unroute('**/api/file/putFile');
 let release,arrive;const arrived=new Promise(ok=>arrive=ok),gate=new Promise(ok=>release=ok);
 await page.route('**/api/file/putFile',async r=>{const value=JSON.parse(r.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);writes.push(value);arrive();await gate;await page.evaluate(v=>localStorage.setItem('content-test-config',JSON.stringify(v)),value);await r.fulfill({json:{code:0}});});
 await page.getByRole('button',{name:'保存',exact:true}).click();await arrived;assert(await field.isDisabled());release();
 await page.locator('[role="dialog"]').waitFor({state:'detached'});
 assert.equal(writes.at(-1).mvOptionOther,'keep');assert.equal(writes.at(-1).mvOptionContentStyle.badgeColorVisibility,'always');
 await page.reload();await page.waitForFunction(()=>window.ready);assert.equal(await page.locator('html').getAttribute('data-mv-content-badge-color-visibility'),'always');
 await page.evaluate(()=>content.destroy());assert.equal(await page.locator('html').getAttribute('data-mv-content-badge-color-visibility'),null);
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: badge dots preserve palette color and native shape in 11 palettes, modes and densities',async()=>{
 const {page}=await fixture();
 try{
 await badgeFixture(page);
 for(const mode of ['light','dark'])for(const density of ['standard','compact']){
  await page.locator('html').evaluate((e,v)=>{e.dataset.themeMode=v.mode;e.dataset.uiDensity=v.density;},{mode,density});
  for(const id of await page.evaluate(()=>options.map(o=>o.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
   const dot=await badgeSize(page);assert.equal(dot.width,6,`${id}/${mode}/${density}`);assert.equal(dot.height,6);assert.equal(dot.bg,'rgb(120, 200, 190)');
   await page.locator('html').evaluate(e=>e.setAttribute('data-mv-content-badge-color-visibility','always'));
   const full=await badgeSize(page);assert(full.width>6);assert.equal(full.bg,dot.bg);assert.equal(full.text,dot.text);
   for(const visibility of ['cursor','item']){
    await page.locator('html').evaluate((e,v)=>e.setAttribute('data-mv-content-badge-color-visibility',v),visibility);
    assert.equal((await badgeSize(page)).width,6);
    await page.locator('#badge-color').hover();assert((await badgeSize(page)).width>6);
    await page.mouse.move(990,790);
   }
  }
 }
 }finally{await page.close();}
});

async function multiBadges(page){
 await badgeFixture(page);
 await page.locator('[data-node-id="badge-one"] > div').evaluate(e=>e.innerHTML=`<span id="name-a" data-type="em">A</span><span id="value-a" data-type="em code">1</span><span id="badge-color" data-type="em sub" style="background:rgb(120,200,190)">RD</span> 分隔文字 <span id="name-b" data-type="em">B</span><span id="value-b" data-type="em code">2</span><span id="badge-b" data-type="em">尾</span><span id="color-b" data-type="em sub">Bu!</span> 结束文字`);
 await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
}
const widths=page=>page.evaluate(()=>['badge-color','color-b'].map(id=>document.getElementById(id).getBoundingClientRect().width));
async function caret(page,id,offset){
 await page.evaluate(({id,offset})=>{const e=document.getElementById(id);e.parentElement.focus();getSelection().collapse(e.firstChild,offset);},{id,offset});
 await page.mouse.move(990,790);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
}
test('MV-BUG-0056/C72: item hover and caret expand only their own badge, including trailing text and selection',async()=>{
 const {page}=await fixture();
 try{
 await multiBadges(page);const original=await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML);
 assert.deepEqual(await widths(page),[6,6]);
 for(const id of ['name-a','value-a','badge-color']){
  await page.locator('#'+id).hover();const w=await widths(page);assert(w[0]>6);assert.equal(w[1],6);
 }
 for(const id of ['name-b','value-b','badge-b','color-b']){
  await page.locator('#'+id).hover();const w=await widths(page);assert.equal(w[0],6);assert(w[1]>6);
 }
 await caret(page,'value-a',1);assert((await widths(page))[0]>6);assert.equal((await widths(page))[1],6);
 await page.locator('#name-b').hover();assert((await widths(page)).every(w=>w>6),'mouse and keyboard can reveal different badges');
 await caret(page,'color-b',0);assert.equal((await widths(page))[0],6);assert((await widths(page))[1]>6);
 await page.evaluate(()=>document.getElementById('color-b').dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true})));
 await page.locator('[data-node-id="badge-other"] > div').click();await page.mouse.move(990,790);
 assert((await widths(page))[1]>6,'single badge remains expanded during composition');
 await page.evaluate(()=>document.getElementById('color-b').dispatchEvent(new CompositionEvent('compositionend',{bubbles:true})));
 await page.waitForFunction(()=>document.getElementById('color-b').getBoundingClientRect().width===6);
 await page.evaluate(()=>{const e=document.getElementById('badge-color');e.parentElement.focus();getSelection().collapse(e.nextSibling,0);});
 await page.waitForFunction(()=>document.getElementById('badge-color').getBoundingClientRect().width>6);
 assert.equal((await widths(page))[1],6,'adjacent text boundary reveals only its badge');

 await page.evaluate(()=>{const a=document.getElementById('name-a'),b=document.getElementById('color-b');a.parentElement.focus();const r=document.createRange();r.setStart(a.firstChild,0);r.setEnd(b.firstChild,1);getSelection().removeAllRanges();getSelection().addRange(r);});
 await page.waitForFunction(()=>['badge-color','color-b'].every(id=>document.getElementById(id).getBoundingClientRect().width>6));
 await page.locator('#outside').click();await page.mouse.move(990,790);await page.waitForFunction(()=>document.getElementById('badge-color').getBoundingClientRect().width===6);
 assert.equal(await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML),original);
 await page.locator('[data-node-id="badge-one"] > div').evaluate(e=>e.style.width='140px');
 await page.locator('#name-b').hover();assert.equal((await widths(page))[0],6);assert((await widths(page))[1]>6,'wrapped badge remains local');
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: three modes have distinct same-paragraph hover behavior and old cursor preference survives',async()=>{
 const {page}=await fixture({mvOptionContentStyle:{version:1,badgeColorVisibility:'cursor'}});
 try{
 await multiBadges(page);assert.equal(await page.locator('html').getAttribute('data-mv-content-badge-color-visibility'),'cursor');
 await page.locator('#name-a').hover();assert((await widths(page)).every(w=>w>6));
 await page.mouse.move(990,790);assert.deepEqual(await widths(page),[6,6]);
 await open(page);await page.getByLabel('徽章色号显示',{exact:true}).selectOption('item');await page.getByRole('button',{name:'取消',exact:true}).click();
 assert.equal(await page.locator('html').getAttribute('data-mv-content-badge-color-visibility'),'cursor');
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: thousand-badge selection uses local candidates with no mousemove or geometry loop',async()=>{
 const {page}=await fixture();
 try{
 const metrics=await page.evaluate(async()=>{
  const editor=document.querySelector('.protyle-wysiwyg');editor.innerHTML=Array.from({length:1000},(_,i)=>`<div data-node-id="perf-${i}"><div contenteditable="true"><span data-type="em">name${i}</span><span data-type="em code">value</span><span data-type="em sub">RD</span></div></div>`).join('');
  const original=Element.prototype.querySelectorAll;let visits=0;
  Element.prototype.querySelectorAll=function(selector){const nodes=original.call(this,selector);if(selector.includes('span[data-type'))visits+=nodes.length;return nodes;};
  const values=[];
  try{for(let i=0;i<30;i++){
   const editable=editor.children[i].firstElementChild;editable.focus();getSelection().collapse(editable.firstElementChild.firstChild,1);
   const start=performance.now();document.dispatchEvent(new Event('selectionchange'));await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));values.push(performance.now()-start);
  }}finally{Element.prototype.querySelectorAll=original;}
  return {visits,samples:values.length,median:values.sort((a,b)=>a-b)[15],max:Math.max(...values)};
 });
 assert(metrics.visits<=60,`selection inspects local badges: ${metrics.visits}`);
 console.log('C72 thousand-badge performance (includes two animation frames):',JSON.stringify(metrics));
 const source=await readFile(resolve(root,'script/badge-color-visibility.js'),'utf8');assert(!source.includes("addEventListener('mousemove'"));assert(!source.includes('getBoundingClientRect'));
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: color-code caret contrasts with its chip in every palette and mode without changing the editor caret',async()=>{
 const {page}=await fixture();
 try{
 await multiBadges(page);
 await page.locator('#badge-color').evaluate(e=>e.style.removeProperty('background'));
 const original=await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML);
 for(const mode of ['light','dark'])for(const density of ['standard','compact']){
  await page.locator('html').evaluate((e,v)=>{e.dataset.themeMode=v.mode;e.dataset.uiDensity=v.density;},{mode,density});
  for(const id of await page.evaluate(()=>options.map(o=>o.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
   for(const visibility of ['always','cursor','item']){
    await page.locator('html').evaluate((e,v)=>e.setAttribute('data-mv-content-badge-color-visibility',v),visibility);
    await caret(page,'badge-color',0);await caret(page,'badge-color',1);
    assert((await badgeSize(page)).width>6);
    const colors=await page.locator('#badge-color').evaluate(e=>({caret:getComputedStyle(e).caretColor,bg:getComputedStyle(e).backgroundColor}));
    assert.equal(colors.caret,'rgb(32, 33, 36)');
    assert(await page.locator('[data-node-id="badge-other"] > div').evaluate(e=>getComputedStyle(e).caretColor===getComputedStyle(e.closest('.protyle')).caretColor),'ordinary editor caret unchanged');
    assert(colorContrast(channels(colors.caret),channels(colors.bg))>=3,`${id}/${mode}/${density}/${visibility}: visible caret`);
   }
  }
 }
 await page.locator('html').evaluate(e=>e.dataset.themeMode='light');
 await page.evaluate(()=>controller.select(options[0],false));
 await caret(page,'badge-color',0);await caret(page,'badge-color',1);
 assert((await badgeSize(page)).width>6);
 const clip=await page.locator('[data-node-id="badge-one"]').boundingBox();
 await page.screenshot({path:resolve(root,'.cache/badge-caret-proof.png'),caret:'initial',clip});
 assert.equal(await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML),original);
 assert.equal(await page.locator('#av-color').evaluate(e=>getComputedStyle(e).caretColor===getComputedStyle(e.parentElement).caretColor),true);
 await page.evaluate(()=>content.destroy());
 assert.equal(await page.locator('#badge-color').evaluate(e=>getComputedStyle(e).caretColor===getComputedStyle(e.parentElement).caretColor),true);
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: invalid and deleted codes regain native palette defaults for multi-part and single badges',async()=>{
 const {page}=await fixture();
 try{
 await page.evaluate(async()=>{
  theme.languageMode='zh_CN';
  const {mv}=await import('/script/mv-util.js');mv.UpdateBlockByDom_API=async()=>true;
  const {VLookPluginEnter}=await import('/script/theme-vlook-plugin.js');VLookPluginEnter.items=[];VLookPluginEnter.Init();
  document.querySelector('.protyle-wysiwyg').innerHTML='<div data-node-id="20261114121212-abcdefg"><div contenteditable="true" id="reset-editor"></div></div>';
  window.resetSnapshot=()=>['reset-name','reset-value','reset-single'].map(id=>{const s=getComputedStyle(document.getElementById(id));return [s.color,s.backgroundColor];});
  window.resetEdit=async(id,value,remove=false)=>{
   const c=document.getElementById(id),editable=c.parentElement;editable.focus();getSelection().collapse(c.firstChild,0);
   editable.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:remove?'deleteContentBackward':'insertText'}));
   if(remove){c.remove();getSelection().collapse(editable,0);}else{c.textContent=value;getSelection().collapse(c.firstChild,value.length);}
   editable.dispatchEvent(new InputEvent('input',{bubbles:true}));document.getElementById('outside').focus();document.dispatchEvent(new Event('selectionchange'));
   await new Promise(ok=>setTimeout(ok,10));
  };
 });
 for(const mode of ['light','dark'])for(const density of ['standard','compact']){
  await page.locator('html').evaluate((e,v)=>{e.dataset.themeMode=v.mode;e.dataset.uiDensity=v.density;},{mode,density});
  for(const id of await page.evaluate(()=>options.map(o=>o.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
   for(const action of ['invalid','delete']){
    const result=await page.evaluate(async action=>{
     document.getElementById('reset-editor').innerHTML='<span id="reset-name" data-type="em">1</span><span id="reset-value" data-type="em code">2</span><span id="reset-color" data-type="em sub">Rd</span> / <span id="reset-single" data-type="em code">single</span><span id="reset-single-color" data-type="em sub">Bu</span>';
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));const before=resetSnapshot();await resetEdit('reset-color','Rd!');await resetEdit('reset-single-color','Gn!');
     await resetEdit('reset-color','invalid',action==='delete');await resetEdit('reset-single-color','invalid',action==='delete');
     return {before,after:resetSnapshot()};
    },action);
    assert.deepEqual(result.after,result.before,`${id}/${mode}/${density}/${action}: theme defaults restored`);
   }
  }
 }
 }finally{await page.close();}
});

async function boundaryFixture(page){
 await page.evaluate(()=>{
  document.querySelector('.protyle-wysiwyg').innerHTML='<div data-node-id="boundary"><div contenteditable="true" id="boundary-editor"><span id="bh" data-type="em">head</span>普通文本 <span id="bc" data-type="em code">code</span> 普通文本 <span id="bi" data-type="em">italic</span> 分隔 <span id="bs" data-type="em code">single</span> <span id="bt" data-type="em sub">Rd</span></div></div>';
 });
 await page.mouse.move(990,790);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
}
test('MV-BUG-0048/C73: text barriers preserve italic and independent badges; edits rebuild only legal groups without note markers',async()=>{
 const {page}=await fixture();
 try{
 await boundaryFixture(page);const original=await page.locator('#boundary-editor').evaluate(e=>e.innerHTML);
 const initial=await page.evaluate(()=>Object.fromEntries(['bh','bc','bi','bs','bt'].map(id=>{const e=document.getElementById(id),s=getComputedStyle(e);return [id,{bg:s.backgroundColor,radius:s.borderRadius,width:e.getBoundingClientRect().width}];})));
 assert.equal(initial.bh.bg,'rgba(0, 0, 0, 0)');assert.equal(initial.bi.bg,'rgba(0, 0, 0, 0)');assert.equal(initial.bc.bg,initial.bs.bg);assert.equal(initial.bc.radius,'5px');assert(initial.bt.width>6,'separated color is not badge metadata');
 await page.locator('#boundary-editor').evaluate(e=>{e.childNodes[1].data='\u2060';e.childNodes[3].data='\u200b';});
 await page.waitForFunction(()=>getComputedStyle(document.getElementById('bh')).backgroundColor!=='rgba(0, 0, 0, 0)');
 assert.notEqual(await page.locator('#bi').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
 await page.locator('#boundary-editor').evaluate((e,html)=>e.innerHTML=html,original);
 await page.waitForFunction(()=>getComputedStyle(document.getElementById('bh')).backgroundColor==='rgba(0, 0, 0, 0)');
 assert.equal(await page.locator('#boundary-editor').evaluate(e=>e.innerHTML),original);
 await page.evaluate(()=>content.destroy());assert.equal(await page.locator('style[data-mv-badge-color-visibility]').count(),0);
 }finally{await page.close();}
});
test('MV-BUG-0048/C73: eight shapes retain palette roles across 11 palettes, modes and densities',async()=>{
 const {page}=await fixture();
 try{
 await page.evaluate(()=>{
  document.querySelector('.protyle-wysiwyg').innerHTML=Array.from({length:8},(_,i)=>`<div data-node-id="shape-${i}"><div id="shape-${i}" contenteditable="true">${i&1?'<span data-type="em">head</span>':''}<span data-type="em code">core</span>${i&2?'<span data-type="em">tail</span>':''}${i&4?'<span data-type="em sub">Rd</span>':''} 普通文本 <span class="plain-italic" data-type="em">plain</span> 间隔 <span class="independent" data-type="em code">independent</span></div></div>`).join('');
 });
 await page.mouse.move(990,790);await page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
 for(const mode of ['light','dark'])for(const density of ['standard','compact']){
  await page.locator('html').evaluate((e,v)=>{e.dataset.themeMode=v.mode;e.dataset.uiDensity=v.density;},{mode,density});
  for(const id of await page.evaluate(()=>options.map(o=>o.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
   const values=await page.evaluate(()=>{const probe=document.createElement('i');probe.style.backgroundColor='var(--theme-wzline-valueBgColor)';document.body.append(probe);const expectedBg=getComputedStyle(probe).backgroundColor;probe.remove();return Array.from({length:8},(_,i)=>{
    const scope=document.getElementById('shape-'+i),core=scope.querySelector('[data-type="em code"]'),color=scope.querySelector('[data-type="em sub"]');
    return {expectedBg,core:getComputedStyle(core).borderRadius,left:getComputedStyle(core).borderTopLeftRadius,right:getComputedStyle(core).borderTopRightRadius,bg:getComputedStyle(core).backgroundColor,plain:getComputedStyle(scope.querySelector('.plain-italic')).backgroundColor,independent:getComputedStyle(scope.querySelector('.independent')).borderRadius,color:color?.getBoundingClientRect().width};
   });});
   values.forEach((v,i)=>{assert.equal(v.plain,'rgba(0, 0, 0, 0)',`${id}/${mode}/${density}/${i}`);assert.equal(v.left,i&1?'0px':'5px');assert.equal(v.right,i&2?'0px':'5px');if(i&3)assert.equal(v.bg,v.expectedBg);assert.equal(v.independent,'5px');if(i&4)assert.equal(v.color,6);if(!(i&3))assert.equal(v.core,'5px');});
  }
 }
 }finally{await page.close();}
});
test('MV-BUG-0048/C73: thousand-badge structural parsing is incremental and never writes to note nodes',async()=>{
 const {page}=await fixture();
 try{
 const metrics=await page.evaluate(async()=>{
  const editor=document.querySelector('.protyle-wysiwyg'),desc=Object.getOwnPropertyDescriptor(Node.prototype,'childNodes');let scans=[];
  Object.defineProperty(Node.prototype,'childNodes',{...desc,get(){if(this.nodeType===1&&this.hasAttribute('data-probe-scope'))scans.push(this.getAttribute('data-probe-scope'));return desc.get.call(this);}});
  try{
   const start=performance.now();editor.innerHTML=Array.from({length:1000},(_,i)=>`<div data-node-id="boundary-perf-${i}"><div contenteditable="true" data-probe-scope="${i}"><span data-type="em">name</span><span data-type="em code">value</span><span data-type="em sub">Rd</span></div></div>`).join('');
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
   const initialMs=performance.now()-start,initialScans=scans.length;scans=[];
   const scope=editor.children[500].firstElementChild,original=scope.innerHTML;const localStart=performance.now();scope.firstElementChild.firstChild.data='edited';
   await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
   return {initialMs,initialScans,localMs:performance.now()-localStart,localScopes:[...new Set(scans)],localScans:scans.length,attributes:[...scope.attributes].map(a=>a.name),original};
  }finally{Object.defineProperty(Node.prototype,'childNodes',desc);}
 });
 assert.equal(metrics.initialScans,1000);assert.deepEqual(metrics.localScopes,['500']);assert.equal(metrics.localScans,1);assert.deepEqual(metrics.attributes,['contenteditable','data-probe-scope']);
 console.log('C73 structural performance (two animation frames included):',JSON.stringify({...metrics,original:undefined}));
 }finally{await page.close();}
});

test('MV-BUG-0048/C73: scope-rule fallback preserves boundaries without requiring a newer browser',async()=>{
 const {page}=await fixture();
 try{
 await page.evaluate(async()=>{
  content.destroy();const native=CSSStyleSheet.prototype.insertRule;
  CSSStyleSheet.prototype.insertRule=function(rule,...args){if(rule.startsWith('@scope'))throw new DOMException('unsupported');return native.call(this,rule,...args);};
  try{const {createContentStyle}=await import('/script/content-style.js');window.content=createContentStyle();}finally{CSSStyleSheet.prototype.insertRule=native;}
 });
 await boundaryFixture(page);
 assert.equal(await page.locator('#bi').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');
 await page.locator('#boundary-editor').evaluate(e=>{e.childNodes[1].data='';e.childNodes[3].data='';});
 await page.waitForFunction(()=>getComputedStyle(document.getElementById('bh')).backgroundColor!=='rgba(0, 0, 0, 0)');
 }finally{await page.close();}
});

test('MV-BUG-0055: reference defaults and boolean normalization preserve old version-one preferences',()=>{
 assert.equal(defaultContentStyle.blockRefStyle,'reference');assert.equal(defaultContentStyle.blockRefBrackets,false);
 for(const blockRefStyle of ['link','reference','button'])assert.equal(normalizeContentStyle({version:1,blockRefStyle}).blockRefStyle,blockRefStyle);
 for(const blockRefBrackets of [true,false])assert.equal(normalizeContentStyle({blockRefBrackets}).blockRefBrackets,blockRefBrackets);
 for(const blockRefBrackets of ['true','false',1,null,{}])assert.equal(normalizeContentStyle({blockRefBrackets}).blockRefBrackets,false);
 assert.deepEqual(normalizeContentStyle({font:'book',blockRefStyle:'bad',blockRefBrackets:'true'}),{...defaultContentStyle,font:'book'});
});

test('MV-BUG-0055/0036: reference controls preview, cancel, reset, save, reload and clean up; entry remains keyboard accessible',async()=>{
 const {page,writes}=await fixture({mvOptionOther:'keep',mvOptionContentStyle:{version:1,font:'book'}});
 try{
 await page.locator('#minivlookToolbar').click();const entry=page.getByRole('menuitem',{name:'内容样式设置',exact:true});
 assert.equal(await entry.evaluate(e=>getComputedStyle(e).justifyContent),'flex-start');assert.equal(await entry.evaluate(e=>e.getBoundingClientRect().height),30);assert.equal(await entry.locator('svg').count(),1);assert.equal(await entry.evaluate(e=>getComputedStyle(e).borderTopStyle),'solid');
 assert.equal(await entry.locator('svg').evaluate(e=>getComputedStyle(e).width),'16px');
 await page.keyboard.press('End');assert(await entry.evaluate(e=>e===document.activeElement));await page.keyboard.press('Enter');
 assert.equal(await page.getByLabel('块引用样式',{exact:true}).inputValue(),'reference');
 const toggle=page.getByRole('switch',{name:'块引用显示 [[ 和 ]]',exact:true});assert(!(await toggle.isChecked()));
 await page.getByLabel('块引用样式',{exact:true}).selectOption('button');await toggle.check();
 assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-style'),'button');assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-brackets'),'true');
 await toggle.focus();await page.keyboard.press('Tab');assert(await page.getByRole('button',{name:'恢复默认',exact:true}).evaluate(e=>e===document.activeElement));
 await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal(writes.length,0);assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-brackets'),'false');
 assert(await page.locator('#minivlookToolbar').evaluate(e=>e===document.activeElement));
 await open(page);await page.getByLabel('块引用样式',{exact:true}).selectOption('link');await toggle.check();
 await page.getByRole('button',{name:'恢复默认',exact:true}).click();assert.equal(await page.getByLabel('块引用样式',{exact:true}).inputValue(),'reference');assert(!(await toggle.isChecked()));
 await page.getByLabel('块引用样式',{exact:true}).selectOption('link');await toggle.check();
 await page.route('**/api/file/putFile',r=>r.fulfill({status:500,body:'failed'}));
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByRole('status').filter({hasText:'保存失败'}).waitFor();assert(await toggle.isEnabled());assert(await toggle.isChecked());
 await page.unroute('**/api/file/putFile');
 let release,arrive;const gate=new Promise(ok=>release=ok),arrived=new Promise(ok=>arrive=ok);
 await page.route('**/api/file/putFile',async r=>{arrive();await gate;const v=JSON.parse(r.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);writes.push(v);await page.evaluate(v=>localStorage.setItem('content-test-config',JSON.stringify(v)),v);await r.fulfill({json:{code:0}});});
 await page.getByRole('button',{name:'保存',exact:true}).click();await arrived;assert(await toggle.isDisabled());await page.keyboard.press('Escape');assert.equal(await page.locator('[role="dialog"]').count(),1);release();
 await page.locator('[role="dialog"]').waitFor({state:'detached'});assert.equal(writes.length,1);assert.equal(writes[0].mvOptionOther,'keep');assert.equal(writes[0].mvOptionContentStyle.blockRefBrackets,true);
 await page.reload();await page.waitForFunction(()=>window.ready);assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-style'),'link');assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-brackets'),'true');
 await page.evaluate(()=>content.destroy());assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-brackets'),null);assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-style'),null);
 }finally{await page.close();}
});

test('MV-BUG-0055: 264 theme/reference combinations wrap without line-height changes or altering native references and exclusions',async()=>{
 const {page}=await fixture();
 try{
 await page.evaluate(()=>{
  const host=document.createElement('style');host.textContent='.ref-fixture *{transition:none!important;animation:none!important}.ref-fixture{width:230px;line-height:26px;font-size:16px}.ref-fixture [data-type~="block-ref"]{padding-bottom:2px;background-image:repeating-linear-gradient(to right,red 0 6px,transparent 6px 9px);background-position:left bottom;background-size:9px 1px;background-repeat:repeat-x}';document.head.prepend(host);
  document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('beforeend','<section class="ref-fixture"><div data-node-id="refs"><span id="staticRef" data-type="block-ref" data-id="static" data-subtype="s">静态引用</span><span id="dynamicRef" data-type="block-ref" data-id="dynamic" data-subtype="d">Dynamic 动态引用</span><br><span id="longRef" data-type="block-ref" data-id="long">超长引用文字 Long reference without changing native text 超长引用文字</span><div class="table__cell-rich"><span id="cellRef" data-type="block-ref" data-id="cell">单元格引用</span></div><span id="pdfRef" data-type="file-annotation-ref">PDF</span><span id="virtualRef" data-type="virtual-block-ref">虚拟</span><span id="avRef" class="av__celltext" data-type="block-ref">数据库名称</span><span id="badgeRef" class="custom-codelabel-wz" data-type="block-ref" custom-codelabel-wz-title="Badge" custom-codelabel-wz-msg="Message">徽章</span><span id="customRef" data-type="block-ref" style="color:rgb(200,0,0);background:rgb(255,240,0)">自定义色</span></div></section>');
  window.refElement=document.querySelector('#staticRef');window.refClicks=0;refElement.onclick=()=>window.refClicks++;
 });
 const options=await page.evaluate(()=>window.options);let count=0;
 for(const mode of ['light','dark'])for(const option of options)for(const density of ['standard','compact']){
  await page.evaluate(async({mode,option,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density;await controller.select(option,false)},{mode,option,density});
  const excluded=await page.locator('#pdfRef,#virtualRef,#avRef,#badgeRef').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e);return [s.cssText,s.border,s.padding,s.background,s.color,getComputedStyle(e,'::before').content,getComputedStyle(e,'::after').content]}));
  for(const style of ['link','reference','button'])for(const brackets of [false,true]){
   await open(page);await page.getByLabel('块引用样式',{exact:true}).selectOption(style);await page.getByRole('switch',{name:'块引用显示 [[ 和 ]]',exact:true}).setChecked(brackets);
   const result=await page.evaluate(()=>['staticRef','dynamicRef','longRef','cellRef'].map(id=>{const e=document.getElementById(id),s=getComputedStyle(e),before=getComputedStyle(e,'::before'),after=getComputedStyle(e,'::after');const probe=document.createElement('i');probe.style.color='var('+(document.documentElement.dataset.mvContentBlockRefStyle==='link'?'--a-c':'--m-d-fc')+')';e.parentElement.append(probe);const expected=getComputedStyle(probe).color;probe.style.color='var(--a-c)';const ink=getComputedStyle(probe).color;probe.style.color='var(--m-d-bc)';const paper=getComputedStyle(probe).color;probe.remove();return {id,expected,ink,paper,line:s.lineHeight,border:s.borderTopWidth,bg:s.backgroundColor,image:s.backgroundImage,before:before.content,after:after.content,pseudoBg:before.backgroundColor,text:e.textContent,rects:e.getClientRects().length,width:Math.max(...Array.from(e.getClientRects()).map(r=>r.width)),parent:document.querySelector('.ref-fixture').clientWidth,color:s.color,underline:s.textDecorationLine,thickness:s.textDecorationThickness,offset:s.textUnderlineOffset,repeat:s.backgroundRepeat,clone:s.boxDecorationBreak,position:before.position,top:before.top}}));
   for(const r of result){if(style==='button')assertTint(r.bg,r.ink,r.paper,mode==='dark'?.1:.06);assert.equal(r.color,r.expected,'palette reference foreground');assert.equal(r.line,'26px');assert.equal(r.border,style==='button'?'1px':'0px');assert.equal(r.before,brackets?'"[["':'none');assert.equal(r.after,brackets?'"]]"':'none');assert.equal(r.pseudoBg,'rgba(0, 0, 0, 0)');assert(r.width<=r.parent+12,'wrapped inline fits');assert.equal(r.image.startsWith('repeating-linear-gradient'),style==='reference');if(style==='link'){assert.equal(r.bg,'rgba(0, 0, 0, 0)');assert(r.image.includes('data:image/svg+xml'),'theme SVG icon');assert.equal(r.underline,'underline');assert.equal(r.thickness,'1px');assert.equal(r.repeat,'no-repeat');assert.equal(r.clone,'slice');}if(brackets){assert.equal(r.position,'relative');assert(Math.abs(parseFloat(r.top)+.96)<.02,'brackets raised without moving reference');}}
   assert(result.find(r=>r.id==='longRef').rects>1,'long reference wraps');
   assert.deepEqual(await page.locator('#pdfRef,#virtualRef,#avRef,#badgeRef').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e);return [s.cssText,s.border,s.padding,s.background,s.color,getComputedStyle(e,'::before').content,getComputedStyle(e,'::after').content]})),excluded,'unrelated native/badge surfaces remain');
   assert.equal(await page.locator('#customRef').evaluate(e=>getComputedStyle(e).color),'rgb(200, 0, 0)');assert.equal(await page.locator('#customRef').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 240, 0)');
   assert(await page.evaluate(()=>refElement===document.querySelector('#staticRef')&&refElement.dataset.id==='static'&&document.querySelector('#dynamicRef').dataset.subtype==='d'));
   await page.getByRole('button',{name:'取消',exact:true}).click();
   if(!brackets){
    await page.locator('html').evaluate((e,style)=>{e.dataset.mvContentBlockRefStyle=style},style);
    const ref=page.locator('#staticRef'),geometry=e=>{const r=e.getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height}},box=await ref.evaluate(geometry);await ref.hover();assert.deepEqual(await ref.evaluate(geometry),box,'hover never shifts reference geometry');
    const hover=await ref.evaluate((e,style)=>{const probe=document.createElement('i');probe.style.color='var('+(style==='link'?'--a-o-c':'--m-d-fc')+')';document.body.append(probe);const expected=getComputedStyle(probe).color;probe.remove();return {color:getComputedStyle(e).color,expected,bg:getComputedStyle(e).backgroundColor,image:getComputedStyle(e).backgroundImage}},style);assert.equal(hover.color,hover.expected,'palette hover foreground');if(style==='button')assertTint(hover.bg,result[0].ink,result[0].paper,mode==='dark'?.18:.14);if(style==='link'){const svg=decodeURIComponent(hover.image.slice(hover.image.indexOf(',')+1,-2));const ink=channels(hover.color).map(Math.round).join(',');assert(svg.includes('stroke="rgb('+ink+')"'),'hover SVG follows text ink');}
   }
   count++;
  }
 }
 assert.equal(count,264);await page.locator('#staticRef').click();assert.equal(await page.evaluate(()=>window.refClicks),1);
 }finally{await page.close();}
});
test('MV-BUG-0055/C69: fonts, sizes and weights preserve line boxes; SVGs decode and palette unload restores owned variables',async()=>{
 const {page}=await fixture();
 try{
 await page.evaluate(()=>{
  document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('beforeend','<section id="fontCases" style="width:800px"><p id="plainCase" data-node-id="fonts-plain">中文 Reference 文本</p><p id="refCase" data-node-id="fonts">中文 <span data-type="block-ref" data-id="font-ref">Reference 文本</span></p></section>');
 });
 let cases=0;
 for(const font of ['inherit','Arial, sans-serif','var(--v-f-fm-text-book)','monospace'])for(const size of [12,16,24])for(const weight of [400,700])for(const style of ['link','reference','button'])for(const brackets of [false,true]){
  await page.evaluate(({font,size,weight,style,brackets})=>{
   const section=document.querySelector('#fontCases');Object.assign(section.style,{fontFamily:font,fontSize:size+'px',fontWeight:String(weight),lineHeight:'1.8'});
   document.documentElement.dataset.mvContentBlockRefStyle=style;document.documentElement.dataset.mvContentBlockRefBrackets=String(brackets);
  },{font,size,weight,style,brackets});
  const result=await page.evaluate(()=>{
   const e=document.querySelector('#refCase span'),s=getComputedStyle(e),b=getComputedStyle(e,'::before'),a=getComputedStyle(e,'::after');
   return {ref:document.querySelector('#refCase').getBoundingClientRect().height,plain:document.querySelector('#plainCase').getBoundingClientRect().height,font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,bfont:b.fontFamily,afont:a.fontFamily,bsize:b.fontSize,asize:a.fontSize,bweight:b.fontWeight,aweight:a.fontWeight,bline:b.lineHeight,aline:a.lineHeight,top:b.top,atop:a.top};
  });
  assert.equal(result.ref,result.plain,`${font}/${size}/${weight}/${style}/${brackets} keeps the line box`);
  for(const prefix of ['b','a'])for(const key of ['font','size','weight','line'])assert.equal(result[prefix+key],result[key]);
  assert(Math.abs(parseFloat(result.top)+size*.06)<.02);assert.equal(result.top,result.atop);cases++;
 }
 assert.equal(cases,144);
 for(const name of ['--mv-ref-link-icon','--mv-ref-link-icon-hover']){
  const decoded=await page.evaluate(async name=>{const v=getComputedStyle(document.documentElement).getPropertyValue(name).trim(),img=new Image();img.src=v.slice(5,-2);await img.decode();return [img.naturalWidth,img.naturalHeight]},name);
  assert.deepEqual(decoded,[24,24],'embedded SVG is a valid image');
 }
 await page.evaluate(async()=>{
  controller.destroy();document.documentElement.style.setProperty('--mv-ref-link-icon','url("original.svg")','important');
  const {createPalette}=await import('/script/theme-palette.js');window.controller=createPalette(options);await controller.restore();
 });
 assert.notEqual(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--mv-ref-link-icon')),'url("original.svg")');
 await page.evaluate(()=>controller.destroy());
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--mv-ref-link-icon')),'url("original.svg")');
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyPriority('--mv-ref-link-icon')),'important');
 assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--mv-ref-link-icon-hover')),'');
 }finally{await page.close();}
});

test('MV-BUG-0055/C70: official iconRef geometry and perceptible tag hover, press and focus preserve native spans',async()=>{
 const {page}=await fixture({mvOptionContentStyle:{version:1,blockRefStyle:'button'}});
 try{
 await page.evaluate(()=>{
  document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('beforeend','<div class="state-ref-case" data-node-id="state-case" style="position:fixed;left:30px;top:80px;width:500px;line-height:28px;font-size:16px"><span id="stateRef" data-type="block-ref" data-id="native-target" tabindex="0">块引用 Reference</span> <a id="externalRef" href="https://b3log.org/siyuan/">官方网站普通链接</a></div>');
  const st=document.createElement('style');st.textContent='#stateRef{transition:none!important}';document.head.append(st);
  window.stateRef=document.querySelector('#stateRef');window.stateClicks=0;stateRef.onclick=()=>stateClicks++;
 });
 const ref=page.locator('#stateRef'),options=await page.evaluate(()=>window.options);
 const metrics=()=>ref.evaluate(e=>{const s=getComputedStyle(e),probe=document.createElement('i');e.parentElement.append(probe);probe.style.color='var(--a-c)';const ink=getComputedStyle(probe).color;probe.style.color='var(--m-d-bc)';const paper=getComputedStyle(probe).color;probe.remove();return {bg:s.backgroundColor,edge:s.borderTopColor,outline:s.outlineStyle,ink,paper,rect:{width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}}});
 for(const mode of ['light','dark'])for(const option of options){
  await page.evaluate(async({mode,option})=>{document.documentElement.dataset.themeMode=mode;await controller.select(option,false)},{mode,option});
  await page.mouse.move(900,10);await ref.evaluate(e=>e.blur());const idle=await metrics();assertTint(idle.bg,idle.ink,idle.paper,mode==='dark'?.1:.06);
  await ref.hover();const hover=await metrics();assertTint(hover.bg,hover.ink,hover.paper,mode==='dark'?.18:.14);assert.notEqual(hover.edge,idle.edge);assert.deepEqual(hover.rect,idle.rect);
  await page.mouse.down();const pressed=await metrics();assertTint(pressed.bg,pressed.ink,pressed.paper,mode==='dark'?.26:.22);assert.notEqual(pressed.bg,hover.bg);assert.deepEqual(pressed.rect,idle.rect);await page.mouse.up();
  await page.mouse.move(900,10);await page.keyboard.press('Tab');await ref.focus();assert.equal(await ref.evaluate(e=>getComputedStyle(e).outlineStyle),'solid','keyboard focus ring');
  const icon=await page.evaluate(()=>decodeURIComponent(getComputedStyle(document.documentElement).getPropertyValue('--mv-ref-link-icon').trim().slice(5,-2)));
  assert(icon.includes('<circle cx="6" cy="19" r="3"/>'));assert(icon.includes('<path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15"/>'));assert(icon.includes('<circle cx="18" cy="5" r="3"/>'),'unmodified official iconRef geometry');
  assert.equal(await page.locator('#externalRef').evaluate(e=>getComputedStyle(e).backgroundImage),'none');assert(await page.evaluate(()=>stateRef===document.querySelector('#stateRef')&&stateRef.dataset.id==='native-target'));
 }
 assert.equal(await page.evaluate(()=>stateClicks),22);
 }finally{await page.close();}
});

test('C46: normalization rejects invalid values and unsupported versions without retaining unknown keys',()=>{
 for(const value of [null,[],false,{version:9,font:'book'}])assert.deepEqual(normalizeContentStyle(value),defaultContentStyle);
 assert.deepEqual(normalizeContentStyle({font:'book',paper:'url(evil)',radius:'bad',other:1}),{...defaultContentStyle,font:'book'});
});
test('C46: live preview, cancel, reset, Escape, close and scrim restore committed content only',async()=>{
 const {page,writes}=await fixture({mvButtonNote:'1',Savor:1});
 try{
 const before=await page.locator('#host-tab').evaluate(e=>({font:getComputedStyle(e).fontFamily,rect:e.getBoundingClientRect().toJSON()}));
 await open(page);await page.getByLabel('字体组合',{exact:true}).selectOption('book');await page.getByLabel('纸张纹理',{exact:true}).selectOption('off');
 assert.equal(await page.locator('html').getAttribute('data-mv-content-font'),'book');
 assert.equal(await page.locator('.protyle').evaluate(e=>getComputedStyle(e).backgroundImage),'none');
 assert.deepEqual(await page.locator('#host-tab').evaluate(e=>({font:getComputedStyle(e).fontFamily,rect:e.getBoundingClientRect().toJSON()})),before);
 await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal(await page.locator('html').getAttribute('data-mv-content-font'),'theme');
 for(const close of ['Escape','icon','scrim']){
  await open(page);await page.getByLabel('圆角',{exact:true}).selectOption('soft');
  if(close==='Escape')await page.keyboard.press('Escape');
  else if(close==='icon')await page.locator('.b3-dialog__close').click();
  else await page.locator('.b3-dialog__scrim').click({position:{x:5,y:5}});
  assert.equal(await page.locator('[role="dialog"]').count(),0);assert.equal(await page.locator('html').getAttribute('data-mv-content-radius'),'theme');
 }
 await open(page);await page.getByLabel('提示块',{exact:true}).selectOption('soft');await page.getByRole('button',{name:'恢复默认',exact:true}).click();
 assert.equal(await page.getByLabel('提示块',{exact:true}).inputValue(),'theme');await page.keyboard.press('Escape');assert.equal(writes.length,0);
 }finally{await page.close();}
});
test('C46: failed writes retain draft, retry saves one subtree, reload restores and unload releases owned state',async()=>{
 const {page,writes}=await fixture({Savor:1,mvButtonBug320:'1',mvOptionOther:'keep'});
 try{
 await page.route('**/api/file/putFile',r=>r.fulfill({status:500,body:'failed'}));
 await open(page);await page.getByLabel('字体组合',{exact:true}).selectOption('book');await page.getByLabel('表格',{exact:true}).selectOption('striped');
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByRole('status').filter({hasText:'保存失败'}).waitFor();
 assert.equal(await page.getByLabel('字体组合',{exact:true}).inputValue(),'book');assert.equal(await page.evaluate(()=>theme.config.mvOptionContentStyle),undefined);
 await page.unroute('**/api/file/putFile');
 await page.route('**/api/file/putFile',async r=>{const v=JSON.parse(r.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);writes.push(v);await page.evaluate(v=>localStorage.setItem('content-test-config',JSON.stringify(v)),v);await r.fulfill({json:{code:0}});});
 await page.getByRole('button',{name:'保存',exact:true}).click();await page.locator('[role="dialog"]').waitFor({state:'detached'});
 assert.equal(writes.length,1);assert.equal(writes[0].mvOptionOther,'keep');assert.equal(writes[0].mvButtonBug320,'1');assert.equal(writes[0].mvOptionContentStyle.font,'book');
 await page.reload();await page.waitForFunction(()=>window.ready);
 assert.equal(await page.locator('html').getAttribute('data-mv-content-font'),'book');
 await page.evaluate(()=>{document.documentElement.style.setProperty('--unrelated','keep');content.destroy();});
 assert.equal(await page.locator('html').getAttribute('data-mv-content-font'),null);assert.equal(await page.evaluate(()=>document.documentElement.style.getPropertyValue('--unrelated')),'keep');
 }finally{await page.close();}
});
test('C46: pending save prevents duplicate submits/dismissal and unload cancels late DOM work',async()=>{
 const {page}=await fixture();
 try{
 let release,arrive;const arrived=new Promise(ok=>arrive=ok);const gate=new Promise(ok=>release=ok);let count=0;
 await page.route('**/api/file/putFile',async r=>{count++;arrive();await gate;await r.fulfill({json:{code:0}});});
 await open(page);await page.getByLabel('圆角',{exact:true}).selectOption('soft');await page.getByRole('button',{name:'保存',exact:true}).click();await arrived;
 await page.keyboard.press('Escape');assert.equal(await page.locator('[role="dialog"]').count(),1);assert(await page.getByRole('button',{name:'保存',exact:true}).isDisabled());
 await page.evaluate(()=>content.destroy());assert.equal(await page.locator('[role="dialog"]').count(),0);release();
 await page.waitForFunction(()=>!document.querySelector('[role="dialog"]'));assert.equal(count,1);assert.equal(await page.locator('html').getAttribute('data-mv-content-radius'),null);
 }finally{await page.close();}
});
test('C45/47: 11 palettes × 2 modes constrain long content, preserve editing, explicit colors/fonts and host geometry',async()=>{
 const {page}=await fixture();
 try{
 await page.locator('.protyle').evaluate(e=>e.style.width='240px');
 for(const mode of ['light','dark']){
  await page.locator('html').evaluate((e,v)=>e.dataset.themeMode=v,mode);
  for(const id of await page.evaluate(()=>options.map(o=>o.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
   const v=await page.evaluate(()=>{
    const box=s=>document.querySelector(s).getBoundingClientRect();const style=s=>getComputedStyle(document.querySelector(s));
    return {card:box('[custom-f="card"]').width,cardItem:box('[custom-f="card"] .li').width,content:document.querySelector('.protyle-wysiwyg').clientWidth-32,
     headerBottom:box('.callout-info').bottom,bodyTop:box('.callout-content').top,
     nested:style('.tabs .tabs .tabs-tab').backgroundColor,selected:style('.tabs-tab').backgroundColor,
     code:style('.hljs').fontFamily,custom:style('[custom-bqcolor]').backgroundColor,
     table:style('.table').overflowX,tableWidth:box('table').width,tableBox:box('.table').width,
     codeOverflow:style('.hljs').overflowX,tabsOverflow:style('.tabs-list').overflowX,
     codeWide:document.querySelector('.hljs').scrollWidth>document.querySelector('.hljs').clientWidth,
     tabsWide:document.querySelector('.tabs-list').scrollWidth>document.querySelector('.tabs-list').clientWidth};
   });
   assert(v.card<=v.content+1,`${id}/${mode}: card fits`);assert(v.cardItem<=v.card,`${id}: list item fits`);assert(v.bodyTop>=v.headerBottom,`${id}: title flows`);assert.equal(v.nested,v.selected);assert.equal(v.custom,'rgb(255, 0, 0)');
   assert.equal(v.table,'auto');assert(v.tableWidth>v.tableBox);assert.equal(v.codeOverflow,'auto');assert(v.codeWide);assert.equal(v.tabsOverflow,'auto');assert(v.tabsWide);assert(v.code.length>0);
  }
 }
 await open(page);await page.getByLabel('字体组合',{exact:true}).selectOption('book');await page.getByLabel('表格',{exact:true}).selectOption('striped');
 assert.equal(await page.locator('td[style]').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 0, 0)');
 assert.equal(await page.locator('.p span[style]').evaluate(e=>getComputedStyle(e).fontFamily),'monospace');
 await page.keyboard.press('Escape');await page.locator('td [contenteditable]').fill('编辑后');assert.equal(await page.locator('td [contenteditable]').innerText(),'编辑后');
 await page.setViewportSize({width:320,height:480});await open(page);const b=await page.locator('[role="dialog"]').boundingBox();assert(b.width<=296);assert(b.height<=456);
 }finally{await page.close();}
});
