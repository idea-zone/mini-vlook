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

test('C86: only complete native paragraphs use theme layout, with VLOOK tails and quote boundaries',async()=>{
 const {page}=await fixture();
 try{
  const initial=await page.evaluate(()=>{
   const editor=document.querySelector('.protyle-wysiwyg');
   const paragraph=(id,html,editable=true)=>`<div class="p" data-node-id="c86-${id}" data-type="NodeParagraph"><div contenteditable="${editable}" id="c86-${id}">${html}</div></div>`;
   editor.innerHTML=paragraph('strong','\u200b<span data-type="strong">整段加粗</span><span data-type="text strong">分段</span>\u2060')+
    paragraph('em','<em>整段斜体 <strong>局部加粗</strong></em>')+
    paragraph('mark','<span data-type="mark">全段高亮全段高亮全段高亮全段高亮全段高亮全段高亮</span>',false)+
    paragraph('u','<u>整段下划线</u>')+
    paragraph('color-mark','<span data-type="mark">高亮强调</span><span data-type="em sub">Ro!</span>')+
    paragraph('color-u','<span data-type="u">下划线强调</span>_<span data-type="sub">Pu!</span>_')+
    paragraph('bad-tail','<span data-type="strong">普通下标</span><span data-type="em sub">文本</span>')+
    paragraph('space','<span data-type="strong">保留原格式</span>　')+
    paragraph('plain-space','<span data-type="strong">保留原格式</span> ')+
    paragraph('partial','<strong>局部加粗</strong> 普通正文')+
    paragraph('comment','<strong>加粗</strong><!-- boundary -->')+
    paragraph('mixed','<strong>加粗</strong><em>斜体</em>')+
    paragraph('ambiguous','<strong><em>两种格式覆盖整段</em></strong>')+
    paragraph('badge','<span data-type="em">徽章</span><span data-type="em code">值</span><span data-type="em sub">Rd</span>')+
    paragraph('phonetic','<span data-type="em sup">注音</span>')+
    '<div class="bq" data-type="NodeBlockquote">'+paragraph('quote-u','<u>引用内的下划线</u>')+paragraph('quote-em','<em>引用内的斜体</em>')+'</div>'+
    '<div class="av">'+paragraph('database','<strong>数据库内容</strong>')+'</div>'+
    '<div data-type="NodeListItem">'+paragraph('list','<strong>列表内容</strong>')+'</div>'+
    '<div class="table">'+paragraph('table','<mark>表格内容</mark>')+'</div>'+
    '<div data-type="NodeHeading"><div id="c86-heading" contenteditable="true"><strong>标题</strong></div></div>';
   editor.style.fontSize='16px';
   document.getElementById('c86-mark').style.width='160px';
   window.c86Inspect=(id)=>{
    const e=document.getElementById('c86-'+id), s=getComputedStyle(e), before=getComputedStyle(e,'::before'), ink=getComputedStyle(e.firstElementChild);
    return {font:s.fontSize,alignment:s.textAlign,top:s.borderTopWidth,line:s.backgroundSize,gradient:s.backgroundImage,mask:before.maskImage,opacity:before.opacity,color:ink.color,shadow:ink.boxShadow,fill:ink.backgroundColor,underline:ink.borderBottomWidth,height:e.offsetHeight,width:e.offsetWidth,scrollWidth:e.scrollWidth};
   };
   return editor.innerHTML;
  });
  await page.waitForFunction(()=>c86Inspect('strong').font==='18px');
  const inspect=ids=>page.evaluate(ids=>Object.fromEntries(ids.map(id=>[id,c86Inspect(id)])),ids);
  const active=await inspect(['strong','em','mark','u','quote-u','color-mark','color-u']);
  assert.equal(active.strong.alignment,'center');
  assert.equal(active.em.alignment,'start');assert.equal(active.em.top,'1px');
  assert.equal(active.mark.font,'20px');assert.equal(active.mark.alignment,'center');assert.match(active.mark.mask,/data:image\/svg/);assert.equal(active.mark.opacity,'0.3');
  assert(active.mark.height>80);assert.equal(active.mark.width,active.mark.scrollWidth);assert.equal(active.mark.fill,'rgba(0, 0, 0, 0)');assert.equal(active.mark.shadow,'none');
  assert.equal(active.u.font,'18px');assert.match(active.u.line,/ 3px$/);assert.match(active.u.gradient,/linear-gradient/);
  assert.match(active['quote-u'].line,/ 3px$/);
  assert.match(active['color-mark'].shadow,/inset/);assert.equal(active['color-mark'].font,'20px');
  assert.equal(active['color-u'].underline,'2px');assert.match(active['color-u'].line,/ 3px$/);
  const inactive=await inspect(['bad-tail','space','plain-space','partial','comment','mixed','ambiguous','badge','phonetic','quote-em','database','list','table','heading']);
  for(const [id,value] of Object.entries(inactive)) assert.equal(value.font,'16px',id);
  assert.equal(await page.locator('.protyle-wysiwyg').evaluate(e=>e.innerHTML),initial);
  await page.locator('#c86-space').evaluate(e=>e.lastChild.data='');
  await page.waitForFunction(()=>c86Inspect('space').font==='18px');
  await page.locator('#c86-space').evaluate(e=>e.append('　'));
  await page.waitForFunction(()=>c86Inspect('space').font==='16px');
  const stored=await page.locator('#c86-space').evaluate(e=>e.parentElement.outerHTML);
  await page.reload();await page.waitForFunction(()=>window.ready);
  await page.locator('.protyle-wysiwyg').evaluate((e,html)=>e.insertAdjacentHTML('afterbegin',html),stored);
  await page.waitForFunction(()=>document.querySelector('style[data-mv-badge-color-visibility]').textContent.includes('mv-paragraph-u'));
  assert.notEqual(await page.locator('#c86-space').evaluate(e=>getComputedStyle(e).textAlign),'center');
 }finally{await page.close();}
});

test('C86: all paragraph parameters preview, follow palettes, save, cancel, retry and unload',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,spacing:'compact'}});
 try{
  const stored = await page.evaluate(()=>{
   const editor=document.querySelector('.protyle-wysiwyg');
   const html=['strong','em','mark','u'].map(kind=>`<div data-node-id="c86-demo-${kind}" data-type="NodeParagraph"><div id="c86-doc-${kind}" contenteditable="true"><${kind}>段落</${kind}></div></div>`).join('');
   editor.innerHTML=html;
   return html;
  });
  await open(page);
  const mode=kind=>page.locator(`[name="paragraph-${kind}-mode"]`);
  const setting=(kind,key)=>page.locator(`[name="paragraph-${kind}-${key}"]`);
  const chooser=kind=>page.locator(`[data-paragraph-format="${kind}"] details`);
  const decoration=(kind,value)=>page.locator(`[name="paragraph-${kind}-decoration"][value="${value}"]`);
  for(const kind of ['strong','em','mark','u']) assert.equal(await mode(kind).inputValue(),'theme');
  const paint=(kind,id,pseudo='')=>page.locator(id==='demo'?`[data-mv-paragraph-demo="${kind}"]`:`#c86-doc-${kind}`).evaluate((element,pseudo)=>{
   const style=getComputedStyle(element,pseudo||null);
   return {color:getComputedStyle(element.firstElementChild).color,mask:style.maskImage,opacity:style.opacity,background:style.backgroundImage,alignment:style.textAlign};
  },pseudo);
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c86-doc-mark'),'::before').maskImage!=='none');
  await mode('mark').selectOption('custom');
  await chooser('mark').locator('summary').click();
  const maskPairs=new Map();
  for(const value of ['q01','q02','q03','c01','l01','f01','f02','t01','m01','m02']){
   await decoration('mark',value).check();
   const before=await paint('mark','demo','::before'),after=await paint('mark','demo','::after');
   assert.notEqual(before.mask,'none');assert.notEqual(after.mask,'none');maskPairs.set(value,[before.mask,after.mask]);
   assert.deepEqual(await paint('mark','doc','::before'),before);
  }
  assert.equal(new Set([...maskPairs.values()].map(pair=>pair.join(''))).size,10);
  for(const [kind,chosen] of [['strong','q03'],['em','c01'],['u','f02']]){
   assert.equal((await paint(kind,'doc','::before')).mask,'none');
   await mode(kind).selectOption('custom');await chooser(kind).locator('summary').click();
   assert.equal(await chooser(kind).getByRole('radio').count(),11);
   for(const [value,pair] of maskPairs){
    const input=decoration(kind,value);
    await input.check();
    const before=await paint(kind,'doc','::before'),after=await paint(kind,'doc','::after');
    assert.deepEqual([before.mask,after.mask],pair);
    const swatch=await input.locator('..').locator('.mv-paragraph-settings__swatch').evaluate(e=>[getComputedStyle(e,'::before').maskImage,getComputedStyle(e,'::after').maskImage]);
    assert.deepEqual(swatch,pair);
   }
   await decoration(kind,'').check();assert.equal((await paint(kind,'doc','::after')).mask,'none');
   await decoration(kind,chosen).check();
  }
  await setting('mark','start').fill('#112233');await setting('mark','end').fill('#aabbcc');await setting('mark','opacity').fill('65');
  await mode('em').selectOption('custom');await setting('em','color').fill('#234567');
  await mode('u').selectOption('custom');await setting('u','start').fill('#123456');await setting('u','end').fill('#abcdef');await setting('u','opacity').fill('0');
  await mode('strong').selectOption('off');
  assert.notEqual((await paint('strong','doc')).alignment,'center');
  assert.equal((await paint('em','doc')).color,'rgb(35, 69, 103)');
  assert.match((await paint('u','doc')).background,/\/ 0\)/);
  assert.match((await paint('mark','doc','::before')).background,/17, 34, 51/);
  assert.equal((await paint('mark','doc','::before')).opacity,'0.65');
  await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal(writes.length,0);
  assert.equal((await paint('strong','doc')).alignment,'center');
  const defaultMasks=new Map();
  for(const [palette,expected] of [['fancy','q01'],['note','q01'],['geek','q02'],['joint','f01'],['hope','f02'],['solaris','f02'],['thinking','l01'],['Aurora','q01']]){
   await page.evaluate(palette=>controller.select(options.find(option=>option.mode===palette),false),palette);
   await page.waitForFunction(palette=>document.body.getAttribute('mini-vlook-mode')===palette,palette);
   const current=await paint('mark','doc','::before');
   if(defaultMasks.has(expected)) assert.equal(current.mask,defaultMasks.get(expected));
   defaultMasks.set(expected,current.mask);
   assert.equal(current.opacity,palette==='thinking'?'0.8':'0.3');
  }
  assert.equal(new Set(defaultMasks.values()).size,5);
  const light=await paint('mark','doc','::before');
  await page.evaluate(()=>document.documentElement.dataset.themeMode='dark');
  const dark=await paint('mark','doc','::before');
  assert.notEqual(dark.color,light.color);assert.equal(dark.mask,light.mask);
  const darkGradient=await page.locator('#c86-doc-mark').evaluate(element=>{
   const probe=document.createElement('span');element.append(probe);
   probe.style.backgroundImage='linear-gradient(135deg,var(--m-theme1-background),var(--m-theme2-background))';
   const gradient=getComputedStyle(probe).backgroundImage;probe.remove();return gradient;
  });
  assert.equal(dark.background,darkGradient);
  await page.setViewportSize({width:355,height:720});
  await open(page);
  for(const [kind,value] of [['strong','q03'],['em','c01'],['mark','l01'],['u','f02']]){
   await mode(kind).selectOption('custom');await chooser(kind).locator('summary').click();
   await decoration(kind,value).check();
   await chooser(kind).locator('summary').click();
  }
  await setting('mark','opacity').fill('52');
  await page.route('**/api/file/putFile',r=>r.fulfill({status:500,body:'failed'}));
  await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByRole('status').filter({hasText:'保存失败'}).waitFor();
  assert.equal(await setting('mark','opacity').inputValue(),'52');
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);writes.push(snapshot);
   await page.evaluate(v=>localStorage.setItem('content-test-config',JSON.stringify(v)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await page.getByRole('button',{name:'保存',exact:true}).click();await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes[0].mvOptionContentStyle.paragraphStyles.mark,{mode:'custom',decoration:'l01',start:null,end:null,opacity:52});
  assert.deepEqual(Object.values(writes[0].mvOptionContentStyle.paragraphStyles).map(value=>value.decoration),['q03','c01','l01','f02']);
  await page.reload();await page.waitForFunction(()=>window.ready);
  await page.locator('.protyle-wysiwyg').evaluate((editor,html)=>editor.innerHTML=html,stored);
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c86-doc-mark'),'::before').opacity==='0.52');
  for(const [kind,value] of [['strong','q03'],['em','c01'],['mark','l01'],['u','f02']]){
   const before=await paint(kind,'doc','::before'),after=await paint(kind,'doc','::after');
   assert.deepEqual([before.mask,after.mask],maskPairs.get(value));
  }
  assert.match((await paint('u','doc')).background,/linear-gradient/);
  await open(page);await page.getByRole('button',{name:'恢复默认',exact:true}).click();assert.equal(await mode('mark').inputValue(),'theme');
  await page.keyboard.press('Escape');assert.equal((await paint('mark','doc','::before')).opacity,'0.52');
  await page.evaluate(()=>content.destroy());assert.equal(await page.locator('html').getAttribute('data-mv-paragraph-mark'),null);
  assert.equal(await page.locator('html').getAttribute('data-mv-paragraph-strong-decoration'),null);
  assert.equal(await page.locator('style[data-mv-paragraph-settings],style[data-mv-badge-color-visibility]').count(),0);
  assert.equal((await paint('mark','doc','::before')).mask,'none');
 }finally{await page.close();}
});

test('C86: editing a paragraph reclassifies only that paragraph without marking note DOM', async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   const doc=document.querySelector('.protyle-wysiwyg');
   doc.innerHTML=Array.from({length:1000},(_,i)=>`<div data-type="NodeParagraph" data-node-id="c86-perf-${i}"><div id="c86-perf-${i}" contenteditable="true"><span data-type="strong">整段</span></div></div>`).join('');
  });
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c86-perf-999')).textAlign==='center');
  const local=await page.evaluate(async()=>{
   const get=Object.getOwnPropertyDescriptor(Node.prototype,'childNodes').get, seen=new Set();
   Object.defineProperty(Node.prototype,'childNodes',{configurable:true,get(){
    if(this.id?.startsWith('c86-perf-')) seen.add(this.id);
    return get.call(this);
   }});
   const editor=document.querySelector('#c86-perf-500');
   editor.append('　');
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   Object.defineProperty(Node.prototype,'childNodes',{configurable:true,get});
   return {seen:[...seen],attrs:editor.getAttributeNames(),changed:getComputedStyle(editor).textAlign,other:getComputedStyle(document.querySelector('#c86-perf-501')).textAlign};
  });
  assert.deepEqual(local.seen,['c86-perf-500']);assert.deepEqual(local.attrs,['id','contenteditable']);
  assert.notEqual(local.changed,'center');assert.equal(local.other,'center');
 }finally{await page.close();}
});

test('C86: invalid paragraph modes and unsafe values normalize independently',()=>{
 const value=normalizeContentStyle({version:1,paragraphStyles:{strong:{mode:'bad',decoration:'q01'},em:{mode:'custom',color:'url(x)'},mark:{mode:'custom',decoration:'constructor',start:'#AABBCC',end:'#abc',opacity:101},u:{mode:'off',opacity:0}}});
 assert.deepEqual(value.paragraphStyles,{strong:{mode:'theme',decoration:'q01'},em:{mode:'custom',decoration:null,color:null},mark:{mode:'custom',decoration:null,start:'#aabbcc',end:null,opacity:null},u:{mode:'off',decoration:null,start:null,end:null,opacity:0}});
 assert.deepEqual(normalizeContentStyle({font:'book'}).paragraphStyles,defaultContentStyle.paragraphStyles);
});

test('MV-BUG-0056/C83: native text formats paint existing codes in both modes and share chip visibility',async()=>{
 const {page}=await fixture();
 try {
  await page.evaluate(()=>{
   const container=document.querySelector('.protyle-wysiwyg');
   const formats=['strong','em','mark','u'];
   container.innerHTML=`<div data-node-id="format-colors"><div id="format-colors" contenteditable="true">${formats.map(type=>
    `<span id="${type}-base" data-type="${type}">Default</span> / <span id="${type}-regular" data-type="${type}">Regular</span>\u2060<span id="${type}-chip" data-type="em sub">rd</span> / <span id="${type}-emphasis" data-type="${type}">Emphasis</span><span data-type="em sub">Rd!</span>`
   ).join(' / ')} / <span id="invalid-format" data-type="strong">Index</span><span id="invalid-chip" data-type="em sub">invalid</span></div></div>`;
  });
  const widths=()=>page.evaluate(()=>['strong','em','mark','u','invalid'].map(type=>document.getElementById(`${type}-chip`).getBoundingClientRect().width));
  await page.waitForFunction(()=>document.getElementById('strong-chip').getBoundingClientRect().width===6);
  assert.deepEqual((await widths()).map(width=>width===6),[true,true,true,true,false]);
  await page.locator('#strong-regular').hover();
  assert.deepEqual((await widths()).map(width=>width>6),[true,false,false,false,true]);
  await page.locator('html').evaluate(element=>element.dataset.mvContentBadgeColorVisibility='cursor');
  assert((await widths()).every(width=>width>6));
  await page.locator('html').evaluate(element=>element.dataset.mvContentBadgeColorVisibility='always');
  await page.mouse.move(980,780);
  assert((await widths()).every(width=>width>6));
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((element,mode)=>element.dataset.themeMode=mode,mode);
   const {formats,accent,invalid,untouched}=await page.evaluate(()=>{
    const style=id=>getComputedStyle(document.getElementById(id));
    const formats=['strong','em','mark','u'].map(type=>['base','regular','emphasis'].map(suffix=>{
     const s=style(`${type}-${suffix}`);
     return {color:s.color,background:s.backgroundColor,shadow:s.boxShadow,line:s.borderBottomColor,weight:s.fontWeight,italic:s.fontStyle,border:s.borderBottomWidth};
    }));
    return {formats,accent:style('strong-chip').backgroundColor,invalid:style('invalid-format').color,untouched:!document.querySelector('#format-colors [style]')};
   });
   for(const [i,[base,regular,emphasis]] of formats.entries()){
    assert.equal(regular.color,i===2?base.color:accent);
    assert.equal(regular.background,base.background);
    assert.equal(emphasis.background,i===2?base.background:accent);
    if(i!==3) assert.equal(emphasis.color,i===2?base.color:'rgb(255, 255, 255)');
    for(const styled of [regular,emphasis]){
     assert.equal(styled.weight,base.weight);
     assert.equal(styled.italic,base.italic);
    }
    assert.equal(regular.border,base.border);
    assert.equal(emphasis.border,i===3?'2px':base.border);
   }
   assert.notEqual(formats[2][1].shadow,formats[2][0].shadow);
   assert.notEqual(formats[2][2].shadow,formats[2][1].shadow);
   assert.equal(formats[3][1].line,accent);
   assert.equal(formats[3][2].line,formats[3][2].color);
   assert.equal(invalid,formats[0][0].color);
   assert(untouched);
  }
 }finally{await page.close();}
});

test('MV-BUG-0056/C84: screenshot color roles and geometry match across both modes',async()=>{
 const {page}=await fixture();
 try {
  await page.evaluate(()=>{
   const container=document.querySelector('.protyle-wysiwyg');
   const formats=[['strong','Rd'],['em','Bu'],['mark','Ro'],['u','Pu'],['sup','Gn'],['sub','Gn']];
   container.innerHTML=`<div data-node-id="reference-colors"><div id="reference-colors" contenteditable="true">
    ${formats.map(([type,code])=>`<span id="c84-${type}-default" data-type="${type}">Example</span> <span id="c84-${type}" data-type="${type}">Example</span><span id="c84-${type}-tail" data-type="em sub">${code}</span>`).join(' · ')}
   </div></div><div data-node-id="reference-wrap"><div id="reference-wrap" contenteditable="true" style="width:110px"><span id="c84-wrap" data-type="u">Underlined text wraps on multiple lines</span><span data-type="em sub">Pu</span></div></div>`;
  });
  const visibleWidths=()=>page.evaluate(()=>['sup','sub'].map(type=>document.getElementById(`c84-${type}-tail`).getBoundingClientRect().width));
  await page.waitForFunction(()=>document.getElementById('c84-sub-tail').getBoundingClientRect().width===6);
  await page.locator('#c84-sup').hover();
  assert.deepEqual((await visibleWidths()).map(n=>n>6),[true,false]);
  const display=value=>page.locator('html').evaluate((el,value)=>el.dataset.mvContentBadgeColorVisibility=value,value);
  await display('cursor');
  assert((await visibleWidths()).every(n=>n>6));
  await display('always');
  await page.mouse.move(985,780);
  assert((await visibleWidths()).every(n=>n>6));
  const inspect=()=>page.evaluate(()=>{
   const get=id=>document.getElementById(`c84-${id}`);
   const styles=e=>{const s=getComputedStyle(e);return {
    color:s.color,background:s.backgroundColor,shadow:s.boxShadow,line:s.borderBottomColor,border:s.borderBottomWidth,
    padding:[s.paddingInlineStart,s.paddingInlineEnd],decoration:s.textDecorationLine,weight:s.fontWeight,italic:s.fontStyle,
    opacity:s.opacity,vertical:s.verticalAlign,fontSize:s.fontSize,top:s.top,
   };};
   const sample=Object.fromEntries(['strong','em','mark','u','sup','sub'].map(type=>[type,styles(get(type))]));
   const defaults=Object.fromEntries(Object.keys(sample).map(type=>[type,styles(get(`${type}-default`))]));
   const aliases={strong:'--m-ac-rd',em:'--m-ac-bu',mark:'--ac-ro-fd',u:'--m-ac-pu',sup:'--m-ac-gn',sub:'--m-ac-gn'};
   const probe=document.createElement('span');document.getElementById('reference-colors').after(probe);
   const palette=Object.fromEntries(Object.entries(aliases).map(([type,key])=>{probe.style.color=`var(${key})`;return [type,getComputedStyle(probe).color];}));
   probe.remove();
   const wrapped=get('wrap'), range=new Range();range.selectNodeContents(wrapped);
   const measure=rects=>[...rects].map(r=>[r.x,r.width]);
   return {sample,defaults,palette,wrap:[measure(wrapped.getClientRects()),measure(range.getClientRects())]};
  });
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((el,mode)=>el.dataset.themeMode=mode,mode);
   const {sample,defaults,palette,wrap}=await inspect();
   const {strong,em,mark,u,sup,sub}=sample;
   for(const type of ['strong','em','u','sup','sub']) assert.equal(sample[type].color,palette[type]);
   if(mode==='light'){
    assert.deepEqual([strong.color,em.color,u.color,sup.color],['rgb(208, 16, 16)','rgb(32, 130, 240)','rgb(148, 32, 176)','rgb(41, 169, 83)']);
    assert.equal(palette.mark,'rgba(228, 64, 201, 0.25)');
   }
   assert.equal(strong.weight,defaults.strong.weight);
   assert.equal(em.italic,defaults.em.italic);
   assert.equal(mark.color,defaults.mark.color);
   assert.equal(mark.shadow,`${palette.mark} 0px -${parseFloat(mark.fontSize)*.625}px 0px 0px inset`);
   assert.deepEqual([u.border,u.line,u.padding,u.decoration],['1px',u.color,['0px','0px'],'none']);
   assert(wrap[0].length>1);
   assert.deepEqual(wrap[0],wrap[1]);
   for(const [type,style] of [['sup',sup],['sub',sub]]){
    assert.equal(style.opacity,'1');
    assert.deepEqual([style.vertical,style.fontSize,style.top],[defaults[type].vertical,defaults[type].fontSize,defaults[type].top]);
   }
  }
  await page.evaluate(()=>{for(const type of ['mark','u','sup','sub'])document.getElementById(`c84-${type}-tail`).textContent+='!';});
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c84-u')).borderBottomWidth==='2px');
  const emphasis=await inspect();
  assert.equal(emphasis.sample.mark.background,'rgba(0, 0, 0, 0)');
  assert.notEqual(emphasis.sample.mark.shadow,'none');
  for(const type of ['u','sup','sub']) assert.notEqual(emphasis.sample[type].background,'rgba(0, 0, 0, 0)');
  await page.evaluate(()=>{for(const type of ['mark','u','sup','sub'])document.getElementById(`c84-${type}-tail`).textContent=document.getElementById(`c84-${type}-tail`).textContent.slice(0,-1);});
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c84-u')).borderBottomWidth==='1px');
  assert.equal((await inspect()).sample.sub.background,'rgba(0, 0, 0, 0)');
  await page.evaluate(()=>{
   for(const type of ['mark','u','sup','sub']) document.getElementById(`c84-${type}-tail`).remove();
  });
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c84-sub')).opacity!=='1');
  const reset=await inspect();
  for(const type of ['mark','u','sup','sub']) assert.deepEqual(reset.sample[type],reset.defaults[type]);
 }finally{await page.close();}
});

test('MV-BUG-0056/C85: emphasis follows wrapped text and every palette keeps the underline visible',async()=>{
 const {page}=await fixture({badgeColorVisibility:'always'});
 try {
  const palettes=await page.evaluate(async()=>{
   const {vlookEmphasisColorNames}=await import('/script/theme-vlook-plugin.js');
   const formatText='This line wraps onto several lines';
   const wrap=(type,code)=>`<div data-node-id="c85-${type}"><div contenteditable="true" style="width:120px"><span id="c85-${type}" data-type="${type}">${formatText}</span><span id="c85-${type}-tail" data-type="em sub">${code}!</span></div></div>`;
   const samples=vlookEmphasisColorNames.map(name=>`<span class="c85-ink" data-type="u">${name}</span><span data-type="em sub">${name}!</span>`);
   document.querySelector('.protyle-wysiwyg').innerHTML=wrap('mark','Ro')+wrap('u','Pu')+
    `<div data-node-id="c85-colors"><div contenteditable="true">${samples.join(' · ')}</div></div>`+
    '<div data-node-id="c85-default"><div contenteditable="true"><span id="c85-mark-default" data-type="mark">Plain</span> <span id="c85-u-default" data-type="u">Plain</span></div></div>';
   return options.map(o=>o.id);
  });
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c85-u')).borderBottomWidth==='2px');
  const getStyles=()=>page.evaluate(()=>{
   const styles=e=>{const s=getComputedStyle(e);return {text:s.color,bg:s.backgroundColor,shadow:s.boxShadow,border:s.borderBottomWidth,line:s.borderBottomColor,
    padding:[s.paddingInlineStart,s.paddingInlineEnd],decoration:s.textDecorationLine,fragment:s.boxDecorationBreak||s.webkitBoxDecorationBreak};};
   const get=id=>document.getElementById(`c85-${id}`);
   const widths=e=>{
    const range=new Range();range.selectNodeContents(e);
    const measure=rects=>[...rects].map(r=>[r.x,r.width]);
    return [measure(e.getClientRects()),measure(range.getClientRects())];
   };
   return {mark:styles(get('mark')),under:styles(get('u')),plainMark:styles(get('mark-default')),plainUnder:styles(get('u-default')),
    fragments:[widths(get('mark')),widths(get('u'))],colors:[...document.querySelectorAll('.c85-ink')].map(styles)};
  });
  for(const id of palettes) for(const mode of ['light','dark']){
   await page.evaluate(async({id,mode})=>{
    document.documentElement.dataset.themeMode=mode;
    await controller.select(options.find(o=>o.id===id),false);
    await new Promise(requestAnimationFrame);
   },{id,mode});
   const {mark,under,plainMark,fragments,colors}=await getStyles();
   assert.equal(mark.text,plainMark.text);
   assert.equal(mark.bg,'rgba(0, 0, 0, 0)');
   assert.match(mark.shadow,/\/ 0\.45\) 0px -10px 0px 0px inset$/);
   assert.equal(mark.fragment,'clone');
   for(const [boxes,text] of fragments){
    assert(boxes.length>1);
    assert.deepEqual(boxes,text);
   }
   for(const {bg,line,border,padding,decoration,text,fragment} of [under,...colors]){
    assert.deepEqual([border,padding,decoration,line,fragment],['2px',['0px','0px'],'none',text,'clone']);
    const bgChannels=channels(bg);
    const ink=channels(line);
    assert(colorContrast(bgChannels,ink)>=4.5,`${id} ${mode}: ${line} on ${bg}`);
    const stronger=colorContrast(bgChannels,[0,0,0])>=colorContrast(bgChannels,[255,255,255]) ? [0,0,0] : [255,255,255];
    assert.deepEqual(ink,stronger);
   }
  }
  await page.evaluate(()=>{for(const id of ['mark','u']){
   const tail=document.getElementById(`c85-${id}-tail`);tail.textContent=tail.textContent.slice(0,-1);
  }});
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c85-u')).borderBottomWidth==='1px');
  const regular=await getStyles();
  assert.equal(regular.under.bg,'rgba(0, 0, 0, 0)');
  assert.doesNotMatch(regular.mark.shadow,/\/ 0\.45\)/);
  await page.evaluate(()=>{for(const id of ['mark','u'])document.getElementById(`c85-${id}-tail`).remove();});
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c85-u')).paddingInlineStart!=='0px');
  const reset=await getStyles();
  assert.deepEqual(reset.mark,reset.plainMark);
  assert.deepEqual(reset.under,reset.plainUnder);
  await page.evaluate(()=>controller.destroy());
  assert.equal(await page.locator('html').evaluate(el=>el.style.getPropertyValue('--mv-inline-underline-ink-ye')),'');
 }finally{await page.close();}
});

test('MV-BUG-0056/C83: edits keep the committed color until leaving, then save only native markup',async()=>{
 const {page}=await fixture();
 try {
  const result=await page.evaluate(async()=>{
   const {VLookPluginEnter: enter}=await import('/script/theme-vlook-plugin.js');
   const {mv}=await import('/script/mv-util.js');
   const saved=[];
   mv.UpdateBlockByDom_API=async(id,html)=>{saved.push({id,html});};
   enter.Init();
   const container=document.querySelector('.protyle-wysiwyg');
   container.innerHTML='<div data-node-id="20261125163000-abcdefg"><div contenteditable="true"><span id="native-bold" data-type="strong" style="color:rgb(12,34,56)">Bold</span><span id="native-code" data-type="em sub">Rd!</span> / <span id="native-italic" data-type="em">Italic</span></div></div>';
   const editor=container.querySelector('[contenteditable]');
   const get=id=>document.getElementById(id);
   const color=id=>{const s=getComputedStyle(get(id));return [s.color,s.backgroundColor];};
   const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const event=(name,inputType)=>editor.dispatchEvent(new InputEvent(name,{bubbles:true,inputType}));
   const place=id=>{editor.focus();getSelection().collapse(get(id).firstChild,1);};
   const leave=async()=>{get('outside').focus();document.dispatchEvent(new Event('selectionchange'));await frame();};
   const edit=async value=>{
    place('native-code');event('beforeinput','insertText');get('native-code').textContent=value;
    getSelection().collapse(get('native-code').firstChild,1);event('input','insertText');await frame();
   };
   await frame();
   const opened=color('native-bold');
   const italicDefault=color('native-italic');
   const writesOnOpen=saved.length;
   await edit('Rd');const duringRegular=color('native-bold');
   await leave();const regular=color('native-bold');
   await edit('invalid');const duringInvalid=color('native-bold');
   await leave();const invalid=color('native-bold');
   await edit('Bu!');await leave();
   place('native-code');event('beforeinput','deleteContentBackward');
   editor.innerHTML=editor.innerHTML.replace('<span id="native-code" data-type="em sub">Bu!</span>','');
   getSelection().collapse(get('native-bold').firstChild,1);event('input','deleteContentBackward');await frame();
   const duringDeletion=color('native-bold');
   await leave();const deleted=color('native-bold');
   place('native-italic');event('beforeinput','insertText');
   get('native-italic').insertAdjacentHTML('afterend','<span id="first-tail" data-type="em sub">Bu</span>');
   getSelection().collapse(get('first-tail').firstChild,1);event('input','insertText');await frame();
   const duringFirst=color('native-italic');
   await leave();const first=color('native-italic');
   const last=saved.at(-1).html;
   container.innerHTML=last;await frame();
   return {opened,italicDefault,writesOnOpen,duringRegular,regular,duringInvalid,invalid,duringDeletion,deleted,duringFirst,first,reloaded:color('native-italic'),saved:saved.length,last};
  });
  const {opened,italicDefault,duringRegular,regular,duringInvalid,invalid,duringDeletion,deleted,duringFirst,first,reloaded}=result;
  assert.equal(result.writesOnOpen,0);
  assert.deepEqual(duringRegular,opened);
  assert.equal(regular[0],opened[1]);
  assert.equal(regular[1],'rgba(0, 0, 0, 0)');
  assert.deepEqual(duringInvalid,regular);
  assert.equal(invalid[0],'rgb(12, 34, 56)');
  assert.notEqual(duringDeletion[1],deleted[1]);
  assert.deepEqual(deleted,invalid);
  assert.deepEqual(duringFirst,italicDefault);
  assert.notDeepEqual(first,italicDefault);
  assert.deepEqual(reloaded,first);
  assert.equal(result.saved,5);
  assert(!result.last.includes('--mv-'));
  assert(!result.last.includes('id="native-code"'));
  assert.match(result.last,/data-type="em sub">Bu<\/span>/);
 }finally{await page.close();}
});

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
 const field=page.getByLabel('VLOOK 色号显示',{exact:true});assert.equal(await field.inputValue(),'item');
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

test('MV-BUG-0056/C81: five component color chips share all modes and use the component color roles', async () => {
 const {page} = await fixture();
 try {
  await page.evaluate(async () => {
   window.siyuan.config = {system:{workspaceDir:'fixture'}};
   const {CodeLabelParse} = await import('/script/vlook13/codelabel-parse.js');
   const {config} = await import('/script/vlook13/b320config.js');
   const row = document.querySelector('.protyle-wysiwyg');
   row.innerHTML = `<div id="color-block" data-node-id="20261125143000-abcdefg"><div contenteditable="true">
    <span id="progress" data-type="strong mark">120</span>\u200b<span data-type="em sub">Rd</span>
    <span id="steps" data-type="em mark">A &gt; B</span><span data-type="sub em">Bu!</span>
    <span id="scratch" data-type="em strong wzCoatShow">answer</span><span data-type="em sub">Gn</span>
    <span id="sup" data-type="em sup">yīn</span><span data-type="em sub">Gn</span>
    <span id="ruby" data-type="code">{音}(yīn)</span><span data-type="em sub">Bu</span>
    <span id="isolated" data-type="em sup">ordinary</span> <span data-type="em sub">Gn</span>
   </div></div>`;
   new CodeLabelParse(config.theme.codelabel.ptype.find(item => item.typeid === 'pg'), row).render();
  });
  const modeAttr = 'data-mv-content-badge-color-visibility';
  const ids = ['progress','steps','scratch','sup','ruby'];
  const size = () => page.evaluate(ids => ids.map(id => document.getElementById(id).nextElementSibling.getBoundingClientRect().width), ids);
  const display = async mode => page.locator('html').evaluate((root, [attr, value]) => root.setAttribute(attr, value), [modeAttr, mode]);
  await page.waitForFunction(() => document.querySelector('#ruby + span').getBoundingClientRect().width === 6);
  assert.deepEqual(await size(), [6,6,6,6,6]);
  for (const [index, id] of ids.entries()) {
   await page.locator(id === 'ruby' ? '#ruby rt' : '#' + id).hover();
   assert.deepEqual((await size()).map(n => n > 6), ids.map((_, i) => i === index), id);
  }
  await page.mouse.move(950, 780);
  await caret(page,'sup',1);
  assert.deepEqual((await size()).map(n => n > 6), [false,false,false,true,false]);
  await page.locator('#outside').focus();
  await display('cursor');
  await page.locator('#progress').hover();
  assert((await size()).every(n => n > 6));
  await display('always');
  await page.mouse.move(950, 780);
  assert((await size()).every(n => n > 6));
  const styles = await page.evaluate(() => {
   const steps = document.getElementById('steps');
   steps.style.cssText = '--wz-stepwise-text:"A 〉B";--mv-vlook-steps-bg:#234567;--mv-vlook-steps-fg:#f0f1f2';
   const sup = document.getElementById('sup');
   const ruby = document.getElementById('ruby');
   const rubyColorBefore = getComputedStyle(ruby).color;
   for (const element of [sup,ruby]) element.style.setProperty('--mv-vlook-phonetic-fg','#567890');
   return [getComputedStyle(steps,'::before').backgroundColor, getComputedStyle(steps,'::before').color,
    getComputedStyle(steps,'::after').borderLeftColor, getComputedStyle(sup).color,
    getComputedStyle(ruby.querySelector('rt')).color, getComputedStyle(ruby).color === rubyColorBefore];
  });
  assert.deepEqual(styles,['rgb(35, 69, 103)','rgb(240, 241, 242)','rgb(35, 69, 103)','rgb(86, 120, 144)','rgb(86, 120, 144)',true]);
  await display('item');
  await page.locator('#color-block').evaluate(block => block.setAttribute('custom-f','pg'));
  await page.waitForFunction(() => document.querySelector('#ruby + span').getBoundingClientRect().width > 6);
  assert.equal((await size())[0], 6);
  assert(await page.locator('#isolated + span').evaluate(el => el.getBoundingClientRect().width > 6));
 } finally { await page.close(); }
});

test('MV-BUG-0056/C82: counter keycaps and unchecked outlines retain their geometry in three color-code modes', async () => {
 const {page} = await fixture();
 try {
  await page.evaluate(async () => {
   const row = document.querySelector('.protyle-wysiwyg');
   row.innerHTML = `<div class="p" data-node-id="20261125153000-abcdefg"><div contenteditable="true">
    <span id="number" data-type="em count">+[2]</span><span id="task" data-type="em code count">Count</span><span id="count-tail" data-type="em sub">Rd!</span> /
    <span id="box" data-type="em unchk">[ ]</span><span id="label" data-type="em code unchk">Review</span>\u200b<span id="check-tail" data-type="em sub">Bu</span> /
    <span id="separate" data-type="em code count">Separate</span> <span id="outside-tail" data-type="em sub">Gn</span>
   </div></div>`;
   const {VLookPluginEnter: enter} = await import('/script/theme-vlook-plugin.js');
   const {mv} = await import('/script/mv-util.js');
   mv.UpdateBlockByDom_API = async () => true;
   theme.languageMode = 'zh_CN';
   theme.elements = new Set();
   enter.Init();
   document.body.insertAdjacentHTML('beforeend','<div id="commonMenu"><div class="b3-menu__items"></div></div>');
   window.selectWidgetColor = async (id, regular, value) => {
    const item = enter.items.find(item => item.colorGroupKind === (id === 'task' ? 'count' : 'checkbox'));
    const block = row.querySelector('[data-node-id]');
    const spans = item.getVlookSelectedSpanList(document.getElementById(id));
    const action = regular ? item.setColor1 : item.setColor2;
    await enter.SetColorBase(block.dataset.nodeId,item,spans,action,regular,value);
   };
  });
  const widths = () => page.evaluate(() => ['count-tail','check-tail','outside-tail'].map(id => document.getElementById(id).getBoundingClientRect().width));
  const modeAttr = 'data-mv-content-badge-color-visibility';
  const display = mode => page.locator('html').evaluate((el,[attr,value]) => el.setAttribute(attr,value), [modeAttr,mode]);
  await page.waitForFunction(() => document.getElementById('count-tail').getBoundingClientRect().width === 6);
  assert.deepEqual((await widths()).map(n=>n===6),[true,true,false]);
  await page.locator('#number').hover();
  assert.deepEqual((await widths()).map(n=>n>6),[true,false,true]);
  await caret(page,'label',2);
  assert.deepEqual((await widths()).map(n=>n>6),[false,true,true]);
  await page.locator('#outside').focus();
  await display('cursor');
  await page.locator('#number').hover();
  assert((await widths()).every(n=>n>6));
  await display('always');
  await page.mouse.move(950,780);
  assert((await widths()).every(n=>n>6));
  const roles = () => page.evaluate(() => {
   const style = (id,pseudo) => getComputedStyle(document.getElementById(id),pseudo);
   const caps = ['number','task'].map(id => {
    const s = style(id);
    return {color:s.color,bg:s.backgroundColor,top:s.borderTopColor,bottom:s.borderBottomColor,shadow:s.boxShadow,width:s.borderTopWidth,radius:s.borderTopLeftRadius,font:s.font};
   });
   return {caps,box:style('box').borderTopColor,label:style('label').borderTopColor,icon:style('box','::before').backgroundColor,boxBg:style('box').backgroundColor,accent:style('label').color};
  });
  for (const mode of ['light','dark']) {
   await page.locator('html').evaluate((el,value) => {el.dataset.themeMode=value;},mode);
   await page.evaluate(() => {
    for(const id of ['box','label','number','task'])document.getElementById(id).removeAttribute('style');
   });
   const baseline = await roles();
   await page.evaluate(() => selectWidgetColor('task',false,'Rd!'));
   const emphasized = await roles();
   await page.evaluate(() => selectWidgetColor('task',true,'Rd'));
   const regular = await roles();
   assert.notEqual(emphasized.caps[0].top,emphasized.caps[0].bottom);
   for (const [i,cap] of baseline.caps.entries()) {
    assert.notEqual(emphasized.caps[i].bg,cap.bg);
    assert.notEqual(emphasized.caps[i].shadow,cap.shadow);
    assert.notEqual(regular.caps[i].color,cap.color);
    assert.deepEqual({...regular.caps[i],color:cap.color},cap);
    assert.equal(emphasized.caps[i].radius,cap.radius);
    assert.equal(emphasized.caps[i].width,cap.width);
   }
   await page.evaluate(() => selectWidgetColor('label',true,'Bu'));
   const colored = await roles();
   assert.equal(colored.box,colored.accent);
   assert.equal(colored.label,colored.accent);
   assert.notEqual(colored.box,baseline.box);
   assert.equal(colored.boxBg,baseline.boxBg);
   assert.equal(colored.icon,baseline.icon);
  }
 } finally { await page.close(); }
});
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
 await open(page);await page.getByLabel('VLOOK 色号显示',{exact:true}).selectOption('item');await page.getByRole('button',{name:'取消',exact:true}).click();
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
