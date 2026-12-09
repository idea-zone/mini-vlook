import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {normalizeContentStyle,defaultContentStyle,contentStyleOptions} from '../../script/content-style-config.js';
import {blendColor,colorContrast} from '../../script/control-colors.js';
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
const settingsTab = (page, name) => page.getByRole('tab', {name, exact:true});
async function open(page, tab){
 await page.locator('#minivlookToolbar').click();
 await page.getByRole('menuitem',{name:'内容样式设置',exact:true}).click();
 if(tab) await settingsTab(page,tab).click();
}

test('C98: four settings tabs share one draft and support keyboard navigation', async () => {
 const {page,writes} = await fixture();
 try {
  await open(page);
  const dialog = page.getByRole('dialog', {name:'内容样式设置'});
  const tabs = dialog.getByRole('tab');
  const basic = settingsTab(page,'基础设置');
  const panel = name => dialog.getByRole('tabpanel',{name,exact:true});
  const font = page.getByLabel('字体组合',{exact:true});
  const table = page.getByLabel('表格',{exact:true});
  const save = dialog.getByRole('button',{name:'保存',exact:true});
  assert.deepEqual(await tabs.allTextContents(),['基础设置','块级样式','行内组件','段落样式']);
  assert.equal(await dialog.getByRole('tabpanel').count(),1);
  const fields = await dialog.locator('[role="tabpanel"] [name]').evaluateAll(controls =>
   [...new Set(controls.map(control => control.name).filter(name => !name.startsWith('paragraph-')))].sort());
  assert.deepEqual(fields,Object.keys(contentStyleOptions).sort());
  assert(await basic.evaluate(tab => tab === document.activeElement));
  assert(await panel('基础设置').getByLabel('显示列数').isVisible());
  assert.equal(await table.isVisible(),false);
  await font.selectOption('book');
  await basic.press('ArrowRight');
  assert.equal(await settingsTab(page,'块级样式').getAttribute('aria-selected'),'true');
  await page.keyboard.press('Tab');
  assert(await table.evaluate(control => control === document.activeElement));
  await table.selectOption('modern');
  await settingsTab(page,'块级样式').press('End');
  assert(await panel('段落样式').getByLabel('段落加粗样式').isVisible());
  await page.keyboard.press('ArrowRight');
  assert(await panel('基础设置').isVisible());
  assert.equal(await font.inputValue(),'book');
  await basic.press('Shift+Tab');
  assert(await save.evaluate(button => button === document.activeElement));
  await page.keyboard.press('Tab');
  assert(await basic.evaluate(tab => tab === document.activeElement));
  await dialog.getByRole('button',{name:'恢复默认'}).click();
  assert.equal(await font.inputValue(),'theme');
  await basic.press('ArrowRight');
  assert.equal(await table.inputValue(),'theme');
  await table.selectOption('modern');
  await settingsTab(page,'块级样式').press('Home');
  await font.selectOption('book');
  await save.click();
  await dialog.waitFor({state:'detached'});
  assert.equal(writes.length,1);
  assert.equal(writes[0].mvOptionContentStyle.font,'book');
  assert.equal(writes[0].mvOptionContentStyle.table,'modern');
  assert.deepEqual(Object.keys(writes[0].mvOptionContentStyle).sort(),Object.keys(defaultContentStyle).sort());
 } finally { await page.close(); }
});

test('C98: section headers distinguish and identify settings groups in light, dark and narrow views', async () => {
 const {page} = await fixture({mvButtonBug320:'1'});
 try {
  await open(page);
  const groups = {
   '块级样式':['表格设置','列表转表格','有序列表编号样式','GitHub Style Alert','引述块','页签组'],
   '基础设置':['正文外观','斜杠菜单'],
   '行内组件':['单级标签样式','多级标签样式','键帽','计数任务','按钮链接','块引用'],
   '段落样式':['段落加粗','段落斜体','段落高亮','段落下划线'],
  };
  for (const {mode,width} of [{mode:'light',width:1000},{mode:'dark',width:320}]) {
   await page.setViewportSize({width,height:480});
   await page.locator('html').evaluate((element,value)=>element.dataset.themeMode=value,mode);
   for (const [tab,names] of Object.entries(groups)) {
    await settingsTab(page,tab).click();
    const panel = page.getByRole('tabpanel',{name:tab,exact:true});
    for (const name of names) {
     const group = panel.getByRole('group',{name,exact:true});
     const header = await group.locator('legend').evaluate(element => {
      const css = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const fieldset = element.parentElement.getBoundingClientRect();
      return {ink:css.color,bg:css.backgroundColor,weight:Number(css.fontWeight),accent:parseFloat(css.borderInlineStartWidth),width:rect.width,groupWidth:fieldset.width};
     });
     assert(header.weight >= 600 && header.accent >= 3, name);
     assert(Math.abs(header.width-header.groupWidth) <= 1, name);
     assert(colorContrast(channels(header.ink),channels(header.bg)) >= 4.5, `${mode} ${name}`);
    }
   }
  }
 } finally { await page.close(); }
});

test('C98: save reveals invalid input on a hidden tab and retains the rest of the draft', async () => {
 const {page,writes} = await fixture();
 try {
  await open(page,'段落样式');
  await page.locator('[name="paragraph-em-mode"]').selectOption('custom');
  const color = page.locator('[name="paragraph-em-color"]');
  await color.fill('#123');
  await settingsTab(page,'基础设置').click();
  const font = page.getByLabel('字体组合',{exact:true});
  await font.selectOption('book');
  const save = page.getByRole('button',{name:'保存',exact:true});
  await save.click();
  assert.equal(writes.length,0);
  assert.equal(await settingsTab(page,'段落样式').getAttribute('aria-selected'),'true');
  assert(await color.evaluate(input => input === document.activeElement));
  await color.fill('#123456');
  await settingsTab(page,'基础设置').click();
  assert.equal(await font.inputValue(),'book');
  await save.click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.equal(writes[0].mvOptionContentStyle.paragraphStyles.em.color,'#123456');
 } finally { await page.close(); }
});

test('C98: settings use tones of the active dialog surface across all palettes and modes', async () => {
 const {page} = await fixture();
 try {
  await open(page);
  const dialog = page.getByRole('dialog',{name:'内容样式设置'});
  const paletteIds = await page.evaluate(()=>options.map(({id})=>id));
  for (const mode of ['light','dark']) {
   const sectionColors = new Set();
   for (const id of paletteIds) {
    await page.evaluate(async ({id,mode}) => {
     document.documentElement.dataset.themeMode = mode;
     await controller.select(options.find(option => option.id === id),false);
    },{id,mode});
    const colors = await dialog.evaluate(element => {
     const readColor = (node, property) => getComputedStyle(node)[property];
     const probe = document.createElement('span');
     element.append(probe);
     const token = name => {
      probe.style.color = `var(${name})`;
      return readColor(probe,'color');
     };
     const legend = element.querySelector('#mv-content-panel-basic legend');
     const selected = element.querySelector('[role="tab"][aria-selected="true"]');
     const values = {
      panel:readColor(element,'backgroundColor'),
      surface:token('--b3-theme-surface'),
      primary:token('--m-theme1-background'),
      group:readColor(legend,'backgroundColor'),
      groupInk:readColor(legend,'color'),
      indicator:readColor(legend,'borderInlineStartColor'),
      tab:readColor(selected,'backgroundColor'),
      tabInk:readColor(selected,'color'),
      tabRule:readColor(selected.parentElement,'borderBottomColor'),
      footerRule:readColor(element.querySelector('.mv-content-settings__footer'),'borderTopColor'),
     };
     probe.remove();
     return values;
    });
    assert.deepEqual(channels(colors.panel),channels(colors.surface),`${id}/${mode} uses the host surface`);
    assertTint(colors.group,colors.primary,colors.surface,0.08);
    assertTint(colors.tab,colors.primary,colors.surface,0.14);
    assert.equal(colors.tabRule,colors.footerRule);
    assert(colorContrast(channels(colors.groupInk),channels(colors.group)) >= 4.5,`${id}/${mode} section text`);
    assert(colorContrast(channels(colors.tabInk),channels(colors.tab)) >= 4.5,`${id}/${mode} active tab text`);
    assert(colorContrast(channels(colors.indicator),channels(colors.tab)) >= 3,`${id}/${mode} selection indicator`);
    sectionColors.add(colors.group);
   }
   assert(sectionColors.size > 1,`${mode} palettes tint the dialog differently`);
  }
 } finally { await page.close(); }
});

test('C98: only the title drags, viewport bounds stay reachable, and panel scrolling keeps actions visible', async () => {
 const {page,writes} = await fixture();
 try {
  await open(page,'块级样式');
  const dialog = page.getByRole('dialog');
  const header = dialog.locator('.b3-dialog__header');
  const save = dialog.getByRole('button',{name:'保存',exact:true});
  const panel = dialog.getByRole('tabpanel',{name:'块级样式'});
  const original = await dialog.boundingBox();
  const actions = await save.boundingBox();
  await panel.evaluate(element => { element.scrollTop = element.scrollHeight; });
  assert((await panel.evaluate(element => element.scrollTop)) > 0);
  assert.deepEqual(await save.boundingBox(),actions);
  assert.deepEqual(await dialog.boundingBox(),original);
  const {x,y} = await header.boundingBox();
  await page.mouse.move(x+60,y+20);
  await page.mouse.down({button:'right'});
  await page.mouse.move(x+140,y+50,{steps:3});
  await page.mouse.up({button:'right'});
  assert.deepEqual(await dialog.boundingBox(),original);
  await page.mouse.move(x+60,y+20);
  await page.mouse.down();
  await page.mouse.move(x+140,y+50,{steps:3});
  assert.deepEqual(await dialog.boundingBox(),{...original,x:original.x+80,y:original.y+30});
  await page.mouse.move(999,799,{steps:4});
  await page.mouse.up();
  const bounded = await dialog.boundingBox();
  assert.equal(bounded.x+bounded.width,988);
  assert.equal(bounded.y+bounded.height,788);
  await page.mouse.move(20,20);
  assert.deepEqual(await dialog.boundingBox(),bounded);
  await page.setViewportSize({width:320,height:480});
  const resized = await dialog.boundingBox();
  assert.deepEqual(resized,{x:12,y:12,width:296,height:456});
  assert((await save.boundingBox()).y < 468);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(writes.length,0);
  await page.setViewportSize({width:1000,height:800});
  await open(page);
  assert.deepEqual(await page.getByRole('dialog').boundingBox(),original);
 } finally { await page.close(); }
});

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
  await open(page,'段落样式');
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
  await open(page,'段落样式');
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
  await open(page,'段落样式');await page.getByRole('button',{name:'恢复默认',exact:true}).click();assert.equal(await mode('mark').inputValue(),'theme');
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

test('C95: link-button preferences preview, save, reload, reset and destroy', async () => {
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,linkButtonStyle:'invalid',radius:'square'}});
 try{
  const attr=()=>page.evaluate(()=>[
   document.documentElement.dataset.mvContentLinkButtonStyle,document.documentElement.dataset.mvContentLinkButtonRadius,
  ]);
  assert.deepEqual(await attr(),['flat','theme']);
  await open(page,'行内组件');
  const texture=page.getByLabel('链接样式质感');
  const corners=page.getByLabel('链接按钮圆角');
  assert.deepEqual(await texture.locator('option').allTextContents(),['扁平','渐变','轻浮雕','立体','立体_UP']);
  assert.deepEqual(await corners.locator('option').allTextContents(),['主题默认','圆角矩形','胶囊／体育场形状']);
  const standard=page.locator('.mv-link-button-settings__sample [data-type="a kbd"]');
  assert.equal(await standard.evaluate(e=>getComputedStyle(e).borderRadius),'0px');
  await texture.selectOption('gradient');
  await corners.selectOption('capsule');
  assert.deepEqual(await attr(),['gradient','capsule']);
  assert.equal(await standard.evaluate(e=>getComputedStyle(e).borderRadius),'999px');
  assert.equal(writes.length,0);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.deepEqual(await attr(),['flat','theme']);
  await open(page,'行内组件');
  await texture.selectOption('beveled-up');await corners.selectOption('rounded');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog',{name:'内容样式设置'}).waitFor({state:'hidden'});
  assert.equal(writes.length,1);
  const saved=writes[0].mvOptionContentStyle;
  assert.deepEqual([saved.version,saved.linkButtonStyle,saved.linkButtonRadius,saved.radius],[1,'beveled-up','rounded','square']);
  await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),writes[0]);
  await page.reload();await page.waitForFunction(()=>window.ready);
  assert.deepEqual(await attr(),['beveled-up','rounded']);
  await open(page,'行内组件');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.deepEqual(await attr(),['flat','theme']);
  await page.evaluate(()=>content.destroy());
  assert.deepEqual(await attr(),[undefined,undefined]);
 }finally{await page.close();}
});

test('C95: native buttons and rendered preview keep link, image and card boundaries', async () => {
 const {page}=await fixture();
 try{
  await page.route('**/assets/mv-test-icon.svg',route=>route.fulfill({
   contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16" fill="blue"/></svg>',
  }));
  await page.route('**/assets/mv-test-icon.png',route=>route.fulfill({
   contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jOTsAAAAASUVORK5CYII=','base64'),
  }));
  const original=await page.evaluate(()=>{
   const editor=document.querySelector('.protyle-wysiwyg');
   // SiYuan 3.8.12 Lute Md2BlockDOM and ProtylePreviewStr shapes.
   editor.insertAdjacentHTML('afterbegin',
     '<div id="c95-native" class="p" data-type="NodeParagraph" data-node-id="20261126080000-abcdefg"><div contenteditable="true" spellcheck="false">\u200b'
    + '<span id="c95-standard" data-type="a kbd" data-href="https://example.com">\u2060打开</span>\u200b '
    + '<span id="c95-secondary" data-type="em a kbd" data-href="https://example.com">\u2060✨ 次要</span>\u200b '
    + '<span id="c95-super" data-type="strong a kbd" data-href="siyuan://blocks/20261126080000-abcdefg">\u2060超级</span>\u200b'
    + '</div></div>'
    + '<div class="p" data-type="NodeParagraph" data-node-id="20261126080001-abcdefg" style="text-align:right"><div id="c95-author-align" contenteditable="true"><span data-type="a kbd" data-href="https://example.com">右对齐</span></div></div>'
    + '<div class="p" data-type="NodeParagraph" data-node-id="20261126080002-abcdefg"><div id="c95-mixed" contenteditable="true">'
    + '<span class="img" contenteditable="false" data-type="img"><img id="c95-outside-image" src="/assets/mv-test-icon.svg"></span>\u200b'
    + '<span id="c95-icon" data-type="a kbd" data-href="https://example.com">\u2060打开 ![图标](assets/mv-test-icon.svg)</span> '
    + '<span id="c95-icon-only" data-type="a kbd" data-href="https://example.com">![导航图标](assets/mv-test-icon.png)</span> '
    + '<span id="c95-failed" data-type="a kbd" data-href="https://example.com">![加载回退](assets/not-found.svg)</span> '
    + '<span id="c95-plain-link" data-type="a" data-href="https://example.com">普通链接</span> '
    + '<span id="c95-keycap" data-type="kbd">Ctrl</span><span id="c95-sub" data-type="sub">Rd</span></div></div>'
    + '<div class="av"><div contenteditable="true"><span id="c95-av" data-type="a kbd" data-href="https://example.com">数据库</span></div></div>');
   const preview=document.createElement('section');
   preview.className='b3-typography';
   preview.id='c95-preview';
   preview.style.maxWidth='235px';
   preview.innerHTML='<blockquote custom-f="card card.list"><h6>图标和摘要</h6><p>摘要可换行。</p>'
    + '<p><em><a id="c95-rendered" href="#c95-target"><span data-type="kbd">![图标](assets/mv-test-icon.svg) 打开</span></a></em></p></blockquote>'
    + '<blockquote custom-f="card"><h6>第二张</h6><p><a id="c95-rendered-saved" href="#c95-target" data-type="strong a kbd">跳到目标</a><span data-type="em sub">Rd!</span></p></blockquote>'
    + '<p id="c95-target">目标</p>';
   editor.after(preview);
   return document.getElementById('c95-mixed').innerHTML;
  });
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c95-icon-only'),'::before').backgroundImage.includes('mv-test-icon.png'));
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c95-rendered span'),'::before').backgroundImage.includes('mv-test-icon.svg'));
  const types=await page.evaluate(()=>{
   const style=(id,pseudo)=>getComputedStyle(document.querySelector(id),pseudo);
   const box=element=>element.getBoundingClientRect();
   const cards=[...document.querySelectorAll('#c95-preview blockquote')];
   return {
    align:['#c95-native > div','#c95-author-align','#c95-mixed'].map(id=>style(id).textAlign),
    standard:style('#c95-standard').backgroundColor,secondary:style('#c95-secondary').backgroundColor,
    super:[style('#c95-super').borderTopColor,style('#c95-super').borderBottomColor],
    alt:style('#c95-icon-only','::before').content,failed:style('#c95-failed','::after').content,
    unaffected:['#c95-plain-link','#c95-keycap','#c95-sub','#c95-av'].map(id=>style(id).display),
    image:[style('#c95-outside-image').display,style('#c95-icon','::after').content],
    preview:[style('#c95-rendered').display,style('#c95-rendered-saved').display,style('#c95-rendered-saved + span').display],
    cards:cards.every(card=>box(card).width<=235)&&box(cards[1]).top>box(cards[0]).top,
   };
  });
  assert.deepEqual(types.align,['center','right','start']);
  assert.notEqual(types.standard,types.secondary);
  assert.notEqual(...types.super);
  assert.match(types.alt,/导航图标/);
  assert.equal(types.failed,'"加载回退"');
  assert(types.unaffected.every(display=>display!=='inline-flex'));
  assert.notEqual(types.image[0],'none');
  assert.equal(types.image[1],'"打开"');
  assert.deepEqual(types.preview,['inline-flex','inline-flex','none']);
  assert(types.cards);
  await page.locator('#c95-rendered').focus();
  assert.equal(await page.locator('#c95-rendered').evaluate(e=>getComputedStyle(e).outlineWidth),'2px');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>location.hash==='#c95-target');
  await page.evaluate(()=>{
   const label=document.getElementById('c95-icon');
   label.parentElement.focus();getSelection().collapse(label.firstChild,2);
  });
  await page.waitForFunction(()=>parseFloat(getComputedStyle(document.querySelector('#c95-icon')).fontSize)>0);
  assert.equal(await page.locator('#c95-mixed').innerHTML(),original);
  await page.locator('#outside').focus();
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c95-icon')).fontSize==='0px');
 }finally{await page.close();}
});

test('C95: the actual export-preview footnote structure preserves a linked icon, color and navigation',async()=>{
 const {page}=await fixture();
 try{
  await page.addStyleTag({content:'.protyle-preview > .b3-typography {display:flex;flex-direction:column}'});
  const asset='/assets/export-preview-fixture-long-icon-name.svg';
  await page.route('**'+asset,route=>route.fulfill({
   contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="6"/></svg>',
  }));
  const original=await page.evaluate(asset=>{
   const protyle=document.querySelector('.protyle');
   const editor=protyle.querySelector('.protyle-wysiwyg');
   editor.before(Object.assign(document.createElement('div'),{className:'protyle-wysiwyg'}));
   const href='siyuan://blocks/20261126080200-abcdefg';
   editor.insertAdjacentHTML('afterbegin',
    '<div data-node-id="20261126080100-abcdefg" data-type="NodeParagraph"><div contenteditable="true">'
    + '<span data-type="a kbd" data-href="'+href+'">![测试图标]('+asset+') 打开</span> '
    + '<span data-type="em a kbd" data-href="'+href+'">次要按钮</span></div></div>'
    + '<div data-node-id="20261126080101-abcdefg" data-type="NodeParagraph"><div contenteditable="true"><span data-type="kbd">Ctrl</span></div></div>');
   protyle.insertAdjacentHTML('beforeend',
    '<div class="protyle-preview"><div class="b3-typography" id="c95-footnotes">'
    + '<p id="20261126080100-abcdefg"><span id="c95-abbreviated" data-type="kbd">![测试图标](/assets/export-preview....</span>'
    + '<sup class="footnotes-ref"><a href="#footnotes-def-1">1</a></sup> '
    + '<a id="c95-empty" data-type="em a kbd" href="">次要按钮</a><sup class="footnotes-ref"><a href="#footnotes-def-1">1</a></sup>'
    + '<span id="c95-preview-color" data-type="em sub">Rd!</span></p>'
    + '<p id="20261126080101-abcdefg"><span id="c95-unrelated" data-type="kbd">Ctrl</span><sup class="footnotes-ref"><a href="#footnotes-def-1">1</a></sup></p>'
    + '<blockquote custom-f="card card.list"><p>一</p></blockquote><blockquote custom-f="card"><p>二</p></blockquote>'
    + '<h1><span id="footnotes-def-1"></span>目标</h1></div></div>');
   return editor.firstElementChild.innerHTML;
  },asset);
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c95-abbreviated'),'::before').backgroundImage.includes('export-preview-fixture'));
  const state=await page.evaluate(()=>{
   const q=id=>document.getElementById(id);
   const cardList=[...q('c95-footnotes').querySelectorAll('blockquote')];
   return {iconLink:q('c95-abbreviated').parentElement.getAttribute('href'),otherLink:q('c95-empty').getAttribute('href'),
    caption:getComputedStyle(q('c95-abbreviated'),'::after').content,regular:q('c95-unrelated').parentElement.tagName,
    color:getComputedStyle(q('c95-empty')).getPropertyValue('--mv-link-button-color').trim()===
     getComputedStyle(document.documentElement).getPropertyValue('--m-ac-rd').trim(),
    tail:getComputedStyle(q('c95-preview-color')).display,sideBySide:cardList[1].getBoundingClientRect().left>cardList[0].getBoundingClientRect().left};
  });
  assert.deepEqual(state,{iconLink:'#footnotes-def-1',otherLink:'#footnotes-def-1',caption:'"打开"',regular:'P',
   color:true,tail:'none',sideBySide:true});
  await page.setViewportSize({width:375,height:800});
  const cards=await page.locator('#c95-footnotes blockquote').evaluateAll(elements=>elements.map(e=>e.getBoundingClientRect().toJSON()));
  assert(cards[1].top>=cards[0].bottom);
  await page.locator('#c95-empty').click();
  await page.waitForFunction(()=>location.hash==='#footnotes-def-1');
  assert.equal(await page.locator('.protyle-wysiwyg > [data-node-id="20261126080100-abcdefg"]').innerHTML(),original);
  await page.evaluate(()=>content.destroy());
  assert.equal(await page.locator('#c95-empty').getAttribute('href'),'');
  assert.equal(await page.locator('#c95-abbreviated').evaluate(node=>node.parentElement.tagName),'P');
 }finally{await page.close();}
});

test('C95: all palette, mode, texture and radius combinations paint readable link buttons',async()=>{
 const {page}=await fixture();
 try{
  await page.locator('.protyle-wysiwyg').evaluate(editor=>{
   editor.insertAdjacentHTML('afterbegin','<div data-node-id="20261126080000-abcdefg" data-type="NodeParagraph"><div contenteditable="true">'
    + '<span id="c95-matrix-default" data-type="a kbd" data-href="https://example.com">标准按钮</span> '
    + '<span id="c95-matrix-normal" data-type="a kbd" data-href="https://example.com">红色常规</span><span data-type="em sub">Rd</span> '
    + '<span id="c95-matrix-emphasis" data-type="em a kbd" data-href="https://example.com">黄色强调</span><span data-type="em sub">Ye!</span> '
    + '<span id="c95-matrix-theme" data-type="strong a kbd" data-href="https://example.com">主题色号</span><span data-type="em sub">T1!</span></div></div>');
  });
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c95-matrix-theme')).getPropertyValue('--mv-link-button-color'));
  await open(page,'行内组件');
  const palettes=await page.evaluate(()=>options.map(option=>option.id));
  let combinations=0;
  const fills=new Set();
  for(const palette of palettes){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),palette);
   for(const mode of ['light','dark']){
    const results=await page.evaluate(async mode=>{
     const root=document.documentElement;
     root.dataset.themeMode=mode;
     await new Promise(requestAnimationFrame);
     const paint=e=>{
      const s=getComputedStyle(e);
      return {ink:s.color,bg:s.backgroundColor,image:s.backgroundImage,shadow:s.boxShadow,radius:s.borderRadius,border:s.borderColor};
     };
     const buttons=[...document.querySelectorAll('[id^="c95-matrix-"],.mv-link-button-settings__sample span')];
     return ['flat','gradient','raised','beveled','beveled-up'].flatMap(texture=>['theme','rounded','capsule'].map(radius=>{
      root.dataset.mvContentLinkButtonStyle=texture;
      root.dataset.mvContentLinkButtonRadius=radius;
      return {texture,radius,expected:getComputedStyle(root).getPropertyValue('--vlook-content-small-radius').trim(),paint:buttons.map(paint)};
     }));
    },mode);
    const effects=new Set();
    for(const {texture,radius,expected,paint} of results){
     combinations++;
     assert.deepEqual(paint[0],paint[4],palette+'/'+mode+' sample matches body');
     fills.add(paint[0].bg);
     const label=palette+'/'+mode+'/'+texture+'/'+radius;
     assert.equal(paint[0].radius,{theme:expected==='0'?'0px':expected,rounded:'6px',capsule:'999px'}[radius],label);
     assert.equal(paint[0].image!=='none',texture==='gradient',label);
     assert.equal(paint[0].shadow!=='none',['raised','beveled','beveled-up'].includes(texture),label);
     assert.deepEqual(paint[1],{...paint[0],ink:paint[1].ink},label+' only changes the ink');
     for(const swatch of paint.filter((_,i)=>i!==1)){
      const stops=swatch.image.match(/color\(srgb [^)]+\)|rgb\([^)]+\)/g)??[];
      for(const surface of [swatch.bg,...stops]){
       assert(colorContrast(channels(swatch.ink),channels(surface))>=4.5,label+' '+JSON.stringify(swatch));
      }
     }
     effects.add(paint[0].image+paint[0].shadow);
    }
    assert.equal(effects.size,5);
   }
  }
  assert.equal(combinations,330);
  assert(fills.size>10);
 }finally{await page.close();}
});

test('C97: a regular button code paints the selected foreground on every variant and interaction surface',async()=>{
 const {page}=await fixture({mvOptionContentStyle:{version:1,linkButtonStyle:'gradient'}});
 try{
  await page.evaluate(()=>{
   const editor=document.querySelector('.protyle-wysiwyg');
   const preview=document.createElement('div');
   preview.className='b3-typography';
   preview.id='c97-preview';
   editor.after(preview);
   const ref=document.createElement('span');
   ref.id='c97-color';
   ref.style.color='var(--m-ac-rd)';
   document.body.append(ref);
   for(const type of ['a kbd','em a kbd','strong a kbd']){
    const name=type.replaceAll(' ','-');
    const row=(tag,link)=>['plain','regular','emphasis'].map(kind=>
     '<'+tag+' id="c97-'+tag+'-'+kind+'-'+name+'" '+link+'="#example" data-type="'+type+'">按钮</'+tag+'>'
      +(kind==='plain'?'':'<span data-type="em sub">'+(kind==='regular'?'Rd':'Rd!')+'</span> ')
    ).join(' ');
    editor.insertAdjacentHTML('afterbegin','<div data-type="NodeParagraph" data-node-id="c97-'+name+'"><div contenteditable="true">'+row('span','data-href')+'</div></div>');
    preview.insertAdjacentHTML('beforeend','<p>'+row('a','href')+'</p>');
   }
  });
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c97-a-regular-a-kbd')).color===getComputedStyle(document.querySelector('#c97-color')).color);
  const selected=await page.locator('#c97-color').evaluate(e=>getComputedStyle(e).color);
  const read=locator=>locator.evaluate(e=>{
   const s=getComputedStyle(e);
   return {ink:s.color,background:s.background,border:s.borderColor,shadow:s.boxShadow};
  });
  for(const tag of ['span','a']){
   for(const type of ['a-kbd','em-a-kbd','strong-a-kbd']){
    const plain=page.locator('#c97-'+tag+'-plain-'+type);
    const regular=page.locator('#c97-'+tag+'-regular-'+type);
    const emphasis=page.locator('#c97-'+tag+'-emphasis-'+type);
    assert.deepEqual(await read(regular),{...await read(plain),ink:selected});
    assert.notEqual((await read(emphasis)).background,(await read(plain)).background);
    await plain.hover();
    const hover=await read(plain);
    await regular.hover();
    assert.deepEqual(await read(regular),{...hover,ink:selected});
   }
  }
 }finally{await page.close();}
});

test('C96: the default-on centering switch previews, cancels, persists, resets and honors manual alignment', async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,linkButtonAutoCenter:'false'}});
 try{
  const mount=()=>page.evaluate(()=>{
   const editor=document.querySelector('.protyle-wysiwyg');
   const link='<span data-type="a kbd" data-href="#target">按钮</span><span data-type="em sub">Rd</span>';
   const p=(id,content,style='')=>'<div data-type="NodeParagraph" data-node-id="c96-'+id+'" class="p" '+style
    +'><div contenteditable="true" id="c96-'+id+'">'+content+'</div></div>';
   editor.insertAdjacentHTML('afterbegin',p('only',link)+p('mixed',link+' 正文')+p('manual',link,'style="text-align:right"'));
   editor.after(Object.assign(document.createElement('div'),{className:'b3-typography',
    innerHTML:'<p id="c96-preview"><a data-type="a kbd" href="#target">预览按钮</a></p>'}));
  });
  const values=()=>page.evaluate(()=>['only','mixed','manual','preview'].map(id=>getComputedStyle(document.getElementById('c96-'+id)).textAlign));
  const centered=['center','start','right','center'];
  const original=['start','start','right','start'];
  await mount();
  await page.waitForFunction(()=>getComputedStyle(document.getElementById('c96-only')).textAlign==='center');
  assert.deepEqual(await values(),centered);
  await open(page,'行内组件');
  const toggle=page.getByRole('switch',{name:'只含按钮的段落自动居中'});
  await toggle.uncheck();
  assert.deepEqual(await values(),original);
  assert.equal(writes.length,0);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.deepEqual(await values(),centered);
  await open(page,'行内组件');
  await toggle.uncheck();
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog',{name:'内容样式设置'}).waitFor({state:'hidden'});
  assert.equal(writes.length,1);
  assert.equal(writes[0].mvOptionContentStyle.linkButtonAutoCenter,false);
  await page.evaluate(snapshot=>localStorage.setItem('content-test-config',JSON.stringify(snapshot)),writes[0]);
  await page.reload();await page.waitForFunction(()=>window.ready);await mount();
  assert.deepEqual(await values(),original);
  await open(page,'行内组件');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.deepEqual(await values(),centered);
  await page.evaluate(()=>content.destroy());
  assert.deepEqual(await values(),original);
 }finally{await page.close();}
});

test('C96: the three official Markdown card structures render without block attributes', async()=>{
 const {page}=await fixture();
 try{
  await page.route('**/pic/*.svg*',route=>route.fulfill({
   contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="14"/></svg>',
  }));
  await page.addStyleTag({content:'.protyle{max-width:840px} .protyle-preview > .b3-typography {display:flex;flex-direction:column}'});
  await page.evaluate(()=>{
   const editor=document.querySelector('.protyle-wysiwyg');
   const root=document.createElement('div');
   root.className='protyle-preview';
   root.innerHTML='<div class="b3-typography" id="c96-cards-preview"></div>';
   editor.after(root);
   const preview=root.firstElementChild;
   // SiYuan’s Lute shapes for the upstream icon2x paragraph, bold title,
   // linked-image paragraph, raw kbd image and underlined summary.
   const image='<img src="pic/head.svg?fill=text&amp;darksrc=invert#icon2x" data-src="pic/head.svg?fill=text&amp;darksrc=invert#icon2x" alt="标志">';
   const wrapper=markup=>'<span data-type="img" class="img" contenteditable="false"><span> </span><span>'+markup+'</span><span> </span></span>';
   const para=(native,line)=>native?'<div class="p" data-type="NodeParagraph"><div contenteditable="true">'+line+'</div></div>':'<p>'+line+'</p>';
   const card=(native,id,style='simple',attr='')=>{
    const p=line=>para(native,line), open=native?'<div class="bq"':'<blockquote';
    const close=native?'</div>':'</blockquote>';
    const link=(label,type)=>{
     const fragment=[type==='em a kbd'?'#目标位置':'#target','data-type="'+type+'"'];
     return native?'<span data-href="'+fragment[0]+'" '+fragment[1]+'>'+label+'</span>'
      :'<a href="'+fragment[0]+'" '+fragment[1]+'>'+label+'</a>';
    };
    const summary=style==='simple'?'':p(style==='emphasis'?'<span data-type="u">下划线摘要</span>':'摘要内容');
    const action=style==='simple'?wrapper('<img src="pic/more.svg?fill=text#icon">')+link('文字链接','a')
     :link('跳转 ![](pic/more.svg?fill=text)',style==='emphasis'?'strong a kbd':'em a kbd');
    return open+' id="'+id+'" '+attr+'>'+p(wrapper(image))+p('<span data-type="strong">标题</span>')+summary+p(action)+close;
   };
   for(const [kind,container] of [['native',editor],['preview',preview]]){
    const native=kind==='native', prefix='c96-'+kind+'-';
    const hr=native?'<div class="hr" data-type="NodeThematicBreak"><div></div></div>':'<hr>';
    container.innerHTML=hr+hr+card(native,prefix+'first')+card(native,prefix+'second')+card(native,prefix+'third')
     +hr+card(native,prefix+'summary','summary')+card(native,prefix+'summary2','summary')
     +hr+card(native,prefix+'emphasis','emphasis')
     +card(native,prefix+'attribute','simple','custom-f="card"')
     +card(native,prefix+'ordinary').replaceAll('#icon2x','#figure')
     +(native?'<div id="target">目标</div>':'<h2 id="rendered-target-id" style="margin-block-start:350px">目标位置</h2>');
   }
  });
  await page.waitForFunction(()=>document.querySelectorAll('[data-mv-vlook-link-card]').length===12);
  const measurements=()=>page.evaluate(()=>['native','preview'].map(kind=>{
   const keys=['first','second','third','summary','summary2','emphasis','attribute','ordinary'];
   return keys.map(key=>{
    const e=document.getElementById('c96-'+kind+'-'+key);
    return {kind:e.getAttribute('data-mv-vlook-link-card'),cols:e.getAttribute('data-mv-vlook-link-card-columns'),
     custom:e.getAttribute('custom-f'),x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,width:e.getBoundingClientRect().width,
     available:e.parentElement.clientWidth,icon:parseFloat(getComputedStyle(e.querySelector('img')).width)};
   });
  }));
  for (const group of await measurements()){
   assert.deepEqual(group.map(e=>e.kind),['simple','simple','simple','summary','summary','emphasis',null,null]);
   assert.deepEqual(group.map(e=>e.cols),['3','3','3','2','2','2',null,null]);
   assert(group[0].x<group[1].x&&group[1].x<group[2].x);
   assert.equal(group[0].y,group[2].y);
   assert.equal(group[3].y,group[4].y);
   assert.equal(group[0].icon,32);
   assert.equal(group[6].custom,'card');
   assert(group.slice(0,6).every(e=>e.custom===null));
  }
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c96-preview-summary a'),'::before').backgroundImage.includes('/pic/more.svg'));
  await page.setViewportSize({width:355,height:800});
  for(const group of await measurements()){
   assert(group[0].y<group[1].y&&group[1].y<group[2].y);
   assert(group.slice(0,6).every(e=>e.width<=e.available));
  }
  const previewLink=page.locator('#c96-preview-summary a');
  await previewLink.click();
  const heading=await page.locator('#rendered-target-id').evaluate(e=>e.getBoundingClientRect().top);
  assert(heading>=0&&heading<800);
  assert.equal(new URL(page.url()).hash,'');
  await page.evaluate(()=>document.querySelector('#c96-native-first img').setAttribute('data-src','pic/head.svg'));
  await page.waitForFunction(()=>!document.getElementById('c96-native-first').hasAttribute('data-mv-vlook-link-card'));
  assert.equal(await page.locator('#c96-native-second').getAttribute('data-mv-vlook-link-card-columns'),'1');
  await page.evaluate(()=>content.destroy());
  assert.equal(await page.locator('[data-mv-vlook-link-card]').count(),0);
  assert.equal(await page.locator('#c96-native-attribute').getAttribute('custom-f'),'card');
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
 await badgeFixture(page);await open(page,'行内组件');
 const field=page.getByLabel('VLOOK 色号显示',{exact:true});assert.equal(await field.inputValue(),'item');
 await field.selectOption('always');assert((await badgeSize(page)).width>6);
 await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal((await badgeSize(page)).width,6);
 await open(page,'行内组件');await field.selectOption('always');await page.getByRole('button',{name:'恢复默认',exact:true}).click();assert.equal(await field.inputValue(),'item');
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
 await open(page,'行内组件');await page.getByLabel('VLOOK 色号显示',{exact:true}).selectOption('item');await page.getByRole('button',{name:'取消',exact:true}).click();
 assert.equal(await page.locator('html').getAttribute('data-mv-content-badge-color-visibility'),'cursor');
 }finally{await page.close();}
});

test('MV-BUG-0056/C72: thousand-badge selection uses local candidates with no mousemove or geometry loop',async()=>{
 const {page}=await fixture();
 try{
 const metrics=await page.evaluate(async()=>{
  const editor=document.querySelector('.protyle-wysiwyg');editor.innerHTML=Array.from({length:1000},(_,i)=>`<div data-node-id="perf-${i}"><div contenteditable="true"><span data-type="em">name${i}</span><span data-type="em code">value</span><span data-type="em sub">RD</span></div></div>`).join('');
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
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
   const values=await page.evaluate(()=>{const probe=document.createElement('i');probe.style.backgroundColor='color-mix(in srgb,var(--theme-wzline-nameBgColor) 0%,var(--m-d-bc))';document.body.append(probe);const expectedBg=getComputedStyle(probe).backgroundColor;probe.remove();return Array.from({length:8},(_,i)=>{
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

test('MV-BUG-0060/C99: plain edits and block replacement leave the dynamic stylesheet intact', async () => {
 const {page} = await fixture();
 try {
  const result = await page.evaluate(async () => {
   const editor = document.querySelector('.protyle-wysiwyg');
   const plain = index => '<div data-type="NodeParagraph" data-node-id="plain-' + index
    + '"><div contenteditable="true">Plain text</div><div class="protyle-attr"></div></div>';
   editor.innerHTML = '<div data-node-id="badge"><div contenteditable="true">'
    + '<span data-type="em">label</span><span data-type="em code">value</span></div></div>'
    + Array.from({length: 1000}, (_, index) => plain(index)).join('');
   const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
   await settle();
   const style = document.querySelector('style[data-mv-badge-color-visibility]');
   const initialSheet = style.sheet;
   const changed = editor.children[500];
   const query = document.querySelectorAll;
   let documentScans = 0;
   document.querySelectorAll = function(selector) {
    if (selector.includes('[contenteditable]')) documentScans++;
    return query.call(this, selector);
   };
   try {
    changed.firstElementChild.firstChild.data += 'a';
    changed.lastElementChild.append(document.createElement('span'));
    await settle();
    changed.outerHTML = plain(1001);
    await settle();
    return {documentScans, sameSheet: style.sheet === initialSheet,
     badge: getComputedStyle(editor.querySelector('[data-type="em code"]')).borderTopStyle};
   } finally {
    document.querySelectorAll = query;
   }
  });
  assert.deepEqual(result, {documentScans: 0, sameSheet: true, badge: 'solid'});
 } finally { await page.close(); }
});

test('MV-BUG-0060/C99: identical block IDs in different panes keep their own styles through moves', async () => {
 const {page} = await fixture();
 try {
  const result = await page.evaluate(async () => {
   const markup = (label, divider) => '<div class="protyle"><div class="protyle-wysiwyg">'
    + '<div data-node-id="same-block"><div contenteditable="true">'
    + '<span data-type="em">' + label + '</span>' + divider
    + '<span data-type="em code">value</span></div></div></div></div>';
   const panes = document.createElement('section');
   panes.innerHTML = markup('Badge', '') + markup('Ordinary italic', ' separated ');
   document.body.prepend(panes);
   const [badge, plain] = panes.children;
   const displays = () => [badge, plain].map(pane => getComputedStyle(pane.querySelector('span')).display);
   const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
   await settle();
   const initial = displays();
   panes.prepend(plain);
   await settle();
   const moved = displays();
   badge.remove();
   await settle();
   return {initial, moved, remaining: getComputedStyle(plain.querySelector('span')).display};
  });
  assert.deepEqual(result, {initial: ['inline-block', 'inline'], moved: ['inline-block', 'inline'], remaining: 'inline'});
 } finally { await page.close(); }
});

async function useDirectBadges(page) {
 await page.evaluate(async () => {
  content.destroy();
  const {createBadgeColorVisibility} = await import('/script/badge-color-visibility.js');
  document.documentElement.dataset.mvContentBadgeColorVisibility = 'item';
  window.content = createBadgeColorVisibility({directTargets:true});
 });
}

test('MV-BUG-0060: the default uses direct targets only with the verified SiYuan host version', async () => {
 const {page} = await fixture();
 try {
  const results = await page.evaluate(async () => {
   content.destroy();
   document.querySelector('.protyle-wysiwyg').innerHTML = '<div data-node-id="host-test"><div contenteditable="true">'
    + '<span data-type="em code">Badge label</span></div></div>';
   const {createBadgeColorVisibility} = await import('/script/badge-color-visibility.js');
   return [undefined,'3.8.11','3.8.12','3.8.13'].map(kernelVersion=>{
    window.siyuan.config = {system:{kernelVersion}};
    const badgeColors = createBadgeColorVisibility();
    const direct = !!document.querySelector('.protyle-wysiwyg span[data-mv-badge-render]');
    badgeColors.destroy();
    return direct;
   });
  });
  assert.deepEqual(results,[false,false,true,false]);
 } finally { await page.close(); }
});

test('MV-BUG-0060: direct badge selectors isolate split panes, clones and detached nodes', async () => {
 const {page} = await fixture();
 try {
  await useDirectBadges(page);
  const result = await page.evaluate(async () => {
   const attr = 'data-mv-badge-render';
   const settle = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
   const editor = document.querySelector('.protyle-wysiwyg');
   const block = '<div class="p" data-type="NodeParagraph" data-node-id="same-id"><div contenteditable="true">'
    + '<span data-type="em">Label</span><span data-type="em code">Badge</span><span data-type="em sub">RD</span></div></div>';
   editor.innerHTML = block + '<div data-node-id="plain"><div contenteditable="true">Plain</div></div>';
   const first = editor.firstElementChild;
   const core = first.querySelector('[data-type="em code"]');
   await settle();
   const original = core.getAttribute(attr);
   let duringCopy;
   first.addEventListener('copy',()=>{duringCopy=first.querySelectorAll(`[${attr}]`).length;},{once:true});
   core.dispatchEvent(new Event('copy',{bubbles:true}));
   await settle();
   const afterCopy = core.getAttribute(attr) === original;
   const other = editor.cloneNode(false), clone = first.cloneNode(true);
   other.append(clone);
   document.body.append(other);
   await settle();
   const copy = clone.querySelector('[data-type="em code"]');
   const independent = !!original && !!copy.getAttribute(attr) && copy.getAttribute(attr) !== original;
   const painted = [core,copy].map(node=>getComputedStyle(node).borderTopLeftRadius);
   const plain = editor.lastElementChild.querySelectorAll(`[${attr}]`).length;
   const clonedOutside = clone.cloneNode(true);
   document.body.append(clonedOutside);
   document.body.append(first);
   await settle();
   const moved = first.querySelectorAll(`[${attr}]`).length;
   other.remove();
   await settle();
   const detached = other.querySelectorAll(`[${attr}]`).length;
   content.destroy();
   return {independent,painted,plain,moved,detached,duringCopy,afterCopy,left:document.querySelectorAll(`[${attr}]`).length};
  });
  assert.deepEqual(result,{independent:true,painted:['0px','0px'],plain:0,moved:0,detached:0,duringCopy:0,afterCopy:true,left:0});
 } finally { await page.close(); }
});

test('MV-BUG-0060: scrolling past a rendered chart preserves its output and styles newly mounted badges', async () => {
 const {page} = await fixture();
 try {
  await useDirectBadges(page);
  await page.evaluate(() => {
   const editor = document.querySelector('.protyle-wysiwyg');
   editor.style.cssText = 'height:240px;overflow:auto';
   editor.innerHTML = '<div class="render-node" data-type="NodeCodeBlock" data-subtype="flowchart" data-node-id="flow">'
    + '<div contenteditable="false"><svg width="160" height="320"><path stroke="black" d="M0 0L100 100"/></svg></div></div>'
    + '<div class="h1" data-node-id="heading" data-type="NodeHeading"><div contenteditable="true">mini-vlook 扩展</div></div>';
   editor.addEventListener('scroll', () => {
    editor.querySelector('svg').insertAdjacentHTML('beforeend', '<path stroke="black" d="M20 0L120 100"/>');
    editor.insertAdjacentHTML('beforeend', '<div data-node-id="mounted" data-type="NodeParagraph"><div contenteditable="true">'
     + '<span data-type="em">Badge</span><span data-type="em code">Value</span><span data-type="em sub">Rd</span></div></div>');
   }, {once:true});
   editor.scrollTop = 160;
  });
  const chart = page.locator('[data-node-id="flow"] svg');
  await chart.locator('path').nth(1).waitFor({state:'attached'});
  assert.equal(await chart.locator('path').count(), 2);
  assert.equal(await chart.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(255, 255, 255)');
  const chip = page.locator('[data-node-id="mounted"] [data-type="em sub"]');
  await page.waitForFunction(() => document.querySelector('[data-node-id="mounted"] [data-type="em sub"]')?.offsetWidth === 6);
  assert.match(await chip.getAttribute('data-mv-badge-render'), /^\d+$/);
  await page.locator('[data-node-id="mounted"] [data-type="em code"]').hover();
  assert((await chip.boundingBox()).width > 6);
  await page.mouse.move(980,780);
  await page.evaluate(() => {
   const chip = document.querySelector('[data-node-id="mounted"] [data-type="em sub"]');
   chip.parentElement.focus();
   getSelection().collapse(chip.firstChild,1);
  });
  await page.waitForFunction(() => document.querySelector('[data-node-id="mounted"] [data-type="em sub"]')?.offsetWidth > 6);
 } finally { await page.close(); }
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
 const startSpacing = await entry.evaluate(e=>e.querySelector('svg').getBoundingClientRect().left-e.getBoundingClientRect().left);
 assert(startSpacing>=0 && startSpacing<=12);assert.equal(await entry.evaluate(e=>e.getBoundingClientRect().height),30);assert.equal(await entry.locator('svg').count(),1);assert.equal(await entry.evaluate(e=>getComputedStyle(e).borderTopStyle),'solid');
 assert.equal(await entry.locator('svg').evaluate(e=>getComputedStyle(e).width),'16px');
 await page.keyboard.press('End');assert(await entry.evaluate(e=>e===document.activeElement));await page.keyboard.press('Enter');
 await settingsTab(page,'行内组件').click();
 assert.equal(await page.getByLabel('块引用样式',{exact:true}).inputValue(),'reference');
 const toggle=page.getByRole('switch',{name:'块引用显示 [[ 和 ]]',exact:true});assert(!(await toggle.isChecked()));
 await page.getByLabel('块引用样式',{exact:true}).selectOption('button');await toggle.check();
 assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-style'),'button');assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-brackets'),'true');
 await toggle.focus();await page.keyboard.press('Tab');assert(await page.getByRole('button',{name:'恢复默认',exact:true}).evaluate(e=>e===document.activeElement));
 await page.getByRole('button',{name:'取消',exact:true}).click();assert.equal(writes.length,0);assert.equal(await page.locator('html').getAttribute('data-mv-content-block-ref-brackets'),'false');
 assert(await page.locator('#minivlookToolbar').evaluate(e=>e===document.activeElement));
 await open(page,'行内组件');await page.getByLabel('块引用样式',{exact:true}).selectOption('link');await toggle.check();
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
   await open(page,'行内组件');await page.getByLabel('块引用样式',{exact:true}).selectOption(style);await page.getByRole('switch',{name:'块引用显示 [[ 和 ]]',exact:true}).setChecked(brackets);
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
 await open(page,'块级样式');await page.getByLabel('提示块',{exact:true}).selectOption('flat-up');await page.getByRole('button',{name:'恢复默认',exact:true}).click();
 assert.equal(await page.getByLabel('提示块',{exact:true}).inputValue(),'emphasis');await page.keyboard.press('Escape');assert.equal(writes.length,0);
 }finally{await page.close();}
});
test('C87/C91: quote style, quote width and alert preview and persist independently',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,quote:'flat-up',alert:'soft'}});
 try{
  const quote=page.getByLabel('引述块样式',{exact:true}), alert=page.getByLabel('提示块',{exact:true});
  const width=page.getByLabel('引述块宽度',{exact:true});
  const root=page.locator('html');
  assert.equal(normalizeContentStyle({alert:'split'}).alert,'emphasis');
  assert.equal(normalizeContentStyle({alert:'unknown'}).alert,'emphasis');
  assert.equal(normalizeContentStyle({alert:'theme'}).alert,'emphasis');
  for(const legacy of ['flat','theme',['flat'],null])assert.equal(normalizeContentStyle({quote:legacy}).quote,'standard');
  assert.equal(normalizeContentStyle({quote:'emphasis'}).quote,'simple');
  assert.equal(normalizeContentStyle({quoteWidth:['fit']}).quoteWidth,'document');
  await open(page,'块级样式');
  assert.deepEqual(await quote.locator('option').allTextContents(),['线框','标准','渐变','简约']);
  assert.deepEqual(await alert.locator('option').allTextContents(),['简约','扁平','扁平_up','强调']);
  assert.deepEqual(await width.locator('option').allTextContents(),['与文档宽度保持一致','适应内容宽度并居中']);
  assert.equal(await quote.inputValue(),'gradient');
  assert.equal(await width.inputValue(),'document');
  assert.equal(await alert.inputValue(),'flat-up');
  assert.equal(writes.length,0);
  await quote.selectOption('simple');
  await width.selectOption('fit');
  assert.equal(await root.getAttribute('data-mv-content-quote'),'simple');
  assert.equal(await root.getAttribute('data-mv-content-quote-width'),'fit');
  assert.equal(await root.getAttribute('data-mv-content-alert'),'flat-up');
  assert.equal(await page.locator('.mv-quote-settings__sample blockquote').evaluate(e=>getComputedStyle(e).borderInlineStartWidth),'4px');
  await alert.selectOption('emphasis');
  assert.equal(await page.locator('.mv-alert-settings__sample .callout-info').evaluate(e=>getComputedStyle(e).backgroundColor),
   await page.locator('.protyle-wysiwyg .callout[data-subtype="IMPORTANT"] > .callout-info').evaluate(e=>getComputedStyle(e).backgroundColor));
  await page.waitForFunction(()=>{
   const title=document.querySelector('.mv-alert-settings__sample .callout-title');
   return getComputedStyle(title).color===getComputedStyle(title.parentElement).color && getComputedStyle(title).opacity==='1';
  });
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await root.getAttribute('data-mv-content-quote'),'gradient');
  assert.equal(await root.getAttribute('data-mv-content-quote-width'),'document');
  assert.equal(await root.getAttribute('data-mv-content-alert'),'flat-up');
  assert.equal(writes.length,0);
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'块级样式');
  await quote.selectOption('outline');
  await width.selectOption('fit');
  await alert.selectOption('emphasis');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes.map(({mvOptionContentStyle:style})=>[style.version,style.quote,style.quoteWidth,style.alert]),
   [[1,'outline','fit','emphasis']]);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'块级样式');
  assert.equal(await quote.inputValue(),'outline');
  assert.equal(await width.inputValue(),'fit');
  assert.equal(await alert.inputValue(),'emphasis');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.equal(await quote.inputValue(),'standard');
  assert.equal(await width.inputValue(),'document');
  assert.equal(await alert.inputValue(),'emphasis');
  await page.keyboard.press('Escape');
  assert.equal(await root.getAttribute('data-mv-content-quote'),'outline');
  assert.equal(await root.getAttribute('data-mv-content-quote-width'),'fit');
  await page.evaluate(()=>content.destroy());
  assert.equal(await root.getAttribute('data-mv-content-quote'),null);
  assert.equal(await root.getAttribute('data-mv-content-quote-width'),null);
  assert.equal(await root.getAttribute('data-mv-content-alert'),null);
 }finally{await page.close();}
});

test('C87: all four styles render on legacy alerts and native callouts in both modes',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('afterbegin',`
    <div id="legacy" class="bq" custom-bqstyle="IMPORTANT"><div class="p"><div contenteditable="true">Important</div></div><div class="p"><div contenteditable="true">Legacy body</div></div></div>
    <div id="styled" class="callout" data-subtype="NOTE" style="background:rgb(255,0,0)"><div class="callout-info">Explicit style</div></div>
    <div id="preview" class="b3-typography"><blockquote>Preview quote</blockquote></div>`);
  });
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((html,value)=>html.dataset.themeMode=value,mode);
   const results=await page.evaluate(()=>{
    const root=document.documentElement;
    const style=(selector,pseudo=null)=>getComputedStyle(document.querySelector(selector),pseudo);
    const native='.protyle-wysiwyg .callout[data-subtype="IMPORTANT"]';
    const scoped=['#legacy',native];
    return ['simple','flat','flat-up','emphasis'].map(preset=>{
     root.dataset.mvContentAlert=preset;
     return {blocks:scoped.map(selector=>{
      const css=style(selector);
      return [css.borderInlineStartWidth,css.borderBlockStartWidth,css.backgroundColor,css.backgroundImage];
     }), titles:[style('#legacy > .p').backgroundColor,style(native+' > .callout-info').backgroundColor],
     icon:style('#legacy [contenteditable]','::before').maskImage,
     custom:[style('[custom-bqcolor]').backgroundColor,style('#styled').backgroundColor,
      style('#styled > .callout-info').backgroundColor,style('#preview blockquote').backgroundColor],
     noteRail:style('.protyle-wysiwyg .callout[data-subtype="NOTE"]:not(#styled)').borderInlineStartColor,
     importantRail:style(native).borderInlineStartColor};
    });
   });
   for(const [index,[side,top]] of [[0,['4px','1px']],[1,['1px','1px']],[2,['1px','2px']]]){
    assert(results[index].blocks.every(([actualSide,actualTop])=>actualSide===side && actualTop===top),JSON.stringify(results[index].blocks));
    assert.deepEqual(results[index].titles,['rgba(0, 0, 0, 0)','rgba(0, 0, 0, 0)']);
   }
   assert.notEqual(results[0].blocks[1][2],results[1].blocks[1][2]);
   assert.notEqual(results[1].blocks[1][2],results[2].blocks[1][2]);
   assert.notEqual(results[0].noteRail,results[0].importantRail);
   assert.deepEqual(results[3].blocks.map(block=>block[0]),['1px','1px']);
   assert(results[3].titles.every(color=>color!=='rgba(0, 0, 0, 0)'));
   assert(results[3].icon.startsWith('url('));
   assert(results.every(result=>JSON.stringify(result.custom)===JSON.stringify(results[0].custom)));
   const body=page.locator('#legacy > .p:nth-child(2) > div');
   await page.locator('#legacy').evaluate(e=>e.setAttribute('fold','1'));
   assert.equal(await body.evaluate(e=>getComputedStyle(e).display),'none');
   await page.locator('#legacy').evaluate(e=>e.removeAttribute('fold'));
   assert.notEqual(await body.evaluate(e=>getComputedStyle(e).display),'none');
  }
 }finally{await page.close();}
});
test('C91: quote bodies and samples share four theme-aware shapes, with simple list quotes',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('afterbegin',`
    <div class="bq" id="c91-quote" data-node-id="c91-quote" data-type="NodeBlockquote"><div class="p">普通引述</div></div>
    <div class="list" data-type="NodeList" data-subtype="o"><div class="li" data-type="NodeListItem"><div class="bq" id="c91-list" data-node-id="c91-list" data-type="NodeBlockquote">列表引述</div></div></div>
    <div class="bq" id="c91-local-color" custom-bqcolor="red" style="background-color:rgb(255, 240, 210);border:2px solid red">自定义颜色</div>
    <div class="b3-typography"><blockquote id="c91-preview">预览引述</blockquote><ul><li><blockquote id="c91-preview-list">预览列表引述</blockquote></li></ul></div>`);
  });
  await open(page,'块级样式');
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((html,value)=>html.dataset.themeMode=value,mode);
   const outlines=new Set(),fills=new Set();
   for(const palette of await page.evaluate(()=>options.map(option=>option.id))){
    await page.evaluate(id=>controller.select(options.find(option=>option.id===id),false),palette);
    const result=await page.evaluate(()=>{
     const root=document.documentElement;
     const selectors=['#c91-quote','#c91-preview','.mv-quote-settings__sample blockquote','#c91-list','#c91-preview-list'];
     const paint=selector=>{
      const s=getComputedStyle(document.querySelector(selector));
      return {ink:s.color,bg:s.backgroundColor,image:s.backgroundImage,start:s.borderInlineStartWidth,edge:s.borderTopColor,rail:s.borderInlineStartColor};
     };
     return Object.fromEntries(['outline','standard','gradient','simple'].map(style=>{
      root.dataset.mvContentQuote=style;
      return [style,{blocks:selectors.map(paint),local:paint('#c91-local-color')}];
     }));
    });
    for(const {blocks:[editor,preview,sample,nested,nestedPreview],local} of Object.values(result)){
     assert.deepEqual(preview,editor);
     assert.deepEqual(sample,editor);
     assert.deepEqual(nested,result.simple.blocks[0]);
     assert.deepEqual(nestedPreview,nested);
     assert.equal(local.bg,'rgb(255, 240, 210)');
     assert.equal(local.edge,'rgb(255, 0, 0)');
    }
    const outline=result.outline.blocks[0],standard=result.standard.blocks[0];
    const gradient=result.gradient.blocks[0],simple=result.simple.blocks[0];
    assert.equal(outline.start,'1px');
    assert.notEqual(outline.edge,'rgba(0, 0, 0, 0)');
    assert.equal(standard.edge,'rgba(0, 0, 0, 0)');
    assert.notEqual(standard.bg,outline.bg);
    assert(gradient.image.startsWith('linear-gradient'));
    assert.equal(simple.start,'4px');
    assert.equal(simple.image,'none');
    assert(colorContrast(channels(standard.ink),channels(standard.bg))>=4.5,`${palette}/${mode}: readable quote text`);
    outlines.add(outline.edge);
    fills.add(standard.bg);
   }
   assert(outlines.size>1 && fills.size>1,`${mode}: quote paint follows the selected palette`);
  }
 }finally{await page.close();}
});

test('C91: quote width fits and centers within the document or list while respecting explicit sizing',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('afterbegin',`
    <div class="bq" id="c91-short"><div class="p">短引述</div></div>
    <div class="bq" id="c91-long"><div class="p">${'LongQuoteWithoutSpaces'.repeat(10)}</div></div>
    <div class="list" data-subtype="o"><div class="li"><div class="bq" id="c91-list-width">列表引述</div></div></div>
    <div class="bq" id="c91-explicit-width" style="width:144px">手动宽度</div>
    <div class="bq" id="c91-alert-width" custom-bqstyle="NOTE"><div class="p"><div contenteditable="true">NOTE</div></div></div>
    <div class="hr"></div><div class="bq" id="c91-column-a">第一栏</div><div class="bq" id="c91-column-b">第二栏</div>`);
  });
  await page.setViewportSize({width:390,height:720});
  await open(page,'块级样式');
  const width=page.getByLabel('引述块宽度',{exact:true});
  const metrics=()=>page.evaluate(()=>{
   const ids=['c91-short','c91-long','c91-list-width','c91-explicit-width','c91-alert-width','c91-column-a','c91-column-b'];
   const nodes=ids.map(id=>document.getElementById(id));
   nodes.push(document.querySelector('.mv-quote-settings__sample blockquote'));
   return nodes.map(el=>{
    const rect=el.getBoundingClientRect(),parent=el.parentElement,style=getComputedStyle(parent);
    const start=parent.getBoundingClientRect().left+parseFloat(style.borderLeftWidth)+parseFloat(style.paddingLeft);
    const available=parent.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    return {width:rect.width,available,left:rect.left-start,right:start+available-rect.right,scroll:el.scrollWidth};
   });
  });
  const full=await metrics();
  for(const index of [0,1,2,7])assert(Math.abs(full[index].width-full[index].available)<2);
  await width.selectOption('fit');
  const fit=await metrics();
  for(const index of [0,2,7]){
   assert(fit[index].width<full[index].width);
   assert(Math.abs(fit[index].left-fit[index].right)<2,'compact blocks are centered');
  }
  assert(fit[1].width<=fit[1].available+1);
  assert(fit[1].scroll<=fit[1].width+1);
  for(const index of [3,4,5,6])assert.deepEqual(fit[index],full[index],'manual, alert and column layouts keep their own sizing');
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await page.locator('html').getAttribute('data-mv-content-quote-width'),'document');
 }finally{await page.close();}
});

test('C46: failed writes retain draft, retry saves one subtree, reload restores and unload releases owned state',async()=>{
 const {page,writes}=await fixture({Savor:1,mvButtonBug320:'1',mvOptionOther:'keep'});
 try{
 await page.route('**/api/file/putFile',r=>r.fulfill({status:500,body:'failed'}));
 await open(page);await page.getByLabel('字体组合',{exact:true}).selectOption('book');await settingsTab(page,'块级样式').click();await page.getByLabel('表格',{exact:true}).selectOption('modern');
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
function headerContrast(ink,fill,surface){
 const opacity=fill.startsWith('rgba(')?Number(fill.slice(fill.lastIndexOf(',')+1,-1)):1;
 return colorContrast(channels(ink),blendColor(channels(fill),channels(surface),opacity));
}

test('C88: table options preview, cancel, save, reload, reset and read legacy preferences',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,table:'striped',alert:'flat'}});
 try{
  const setting=page.getByLabel('表格',{exact:true});
  const root=page.locator('html');
  assert.equal(normalizeContentStyle({table:'lines'}).table,'simple');
  assert.equal(normalizeContentStyle({table:['flat']}).table,'theme');
  assert.equal(normalizeContentStyle({table:'unknown'}).table,'theme');
  await open(page,'块级样式');
  assert.deepEqual(await setting.locator('option').allTextContents(),['主题默认','书籍','简洁','现代','扁平','高比对','三线表']);
  assert.equal(await setting.inputValue(),'modern');
  assert.equal(writes.length,0);
  const board=page.getByRole('table',{name:'表格样式示例'});
  await setting.selectOption('theme');
  const paint=cell=>[getComputedStyle(cell).color,getComputedStyle(cell).backgroundColor];
  const samplePaint=await board.locator('th').first().evaluate(paint);
  assert.deepEqual(samplePaint,await page.locator('.protyle-wysiwyg table th').first().evaluate(paint));
  const sampleSurface=await board.evaluate(table=>getComputedStyle(table).backgroundColor);
  assert(headerContrast(...samplePaint,sampleSurface)>=4.5,'default preview header contrast');
  await setting.selectOption('three-line');
  await page.addStyleTag({content:'.b3-typography table th:not([align]) { text-align: start; }'});
  assert.equal(await board.locator('th').first().evaluate(e=>getComputedStyle(e).textAlign),'center');
  const borders=table=>[getComputedStyle(table).borderTopWidth,getComputedStyle(table.tHead.rows[0].cells[0]).borderBottomWidth,getComputedStyle(table).borderBottomWidth];
  assert.deepEqual(await board.evaluate(borders),['2px','1px','2px']);
  assert.deepEqual(await page.locator('.protyle-wysiwyg table').evaluate(borders),await board.evaluate(borders));
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await root.getAttribute('data-mv-content-table'),'modern');
  assert.equal(writes.length,0);
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'块级样式');
  await setting.selectOption('three-line');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes.map(({mvOptionContentStyle:style})=>[style.version,style.table,style.alert]),[[1,'three-line','flat']]);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'块级样式');
  assert.equal(await setting.inputValue(),'three-line');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.equal(await setting.inputValue(),'theme');
  await page.keyboard.press('Escape');
  assert.equal(await root.getAttribute('data-mv-content-table'),'three-line');
  await page.evaluate(()=>content.destroy());
  assert.equal(await root.getAttribute('data-mv-content-table'),null);
 }finally{await page.close();}
});

test('C89: tag choices are independent and follow preview, cancel, save, reload and reset',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,table:'book',multiTagStyle:['capsule']}});
 try{
  const single=page.getByRole('group',{name:'单级标签样式'});
  const multi=page.getByRole('group',{name:'多级标签样式'});
  const selected=async group=>{const choice=group.locator('input:checked');return choice.inputValue();};
  const values=()=>page.locator('html').evaluate(root=>[root.dataset.mvContentSingleTagStyle,root.dataset.mvContentMultiTagStyle]);
  await open(page,'行内组件');
  assert.deepEqual(await single.locator('input').evaluateAll(inputs=>inputs.map(input=>input.value)),['standard','outline']);
  assert.deepEqual(await multi.locator('input').evaluateAll(inputs=>inputs.map(input=>input.value)),['standard','capsule','dynamic','dynamic-capsule']);
  assert.deepEqual([await selected(single),await selected(multi)],['standard','standard']);
  await single.getByRole('radio',{name:'线框'}).check();
  assert.deepEqual(await values(),['outline','standard']);
  await multi.getByRole('radio',{name:'活力+胶囊',exact:true}).check();
  assert.deepEqual(await values(),['outline','dynamic-capsule']);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.deepEqual(await values(),['standard','standard']);
  assert.equal(writes.length,0);
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'行内组件');
  await single.getByRole('radio',{name:'线框'}).check();
  await multi.getByRole('radio',{name:'胶囊',exact:true}).check();
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.equal(writes.length,1);
  const {version,table,singleTagStyle,multiTagStyle}=writes[0].mvOptionContentStyle;
  assert.deepEqual([version,table,singleTagStyle,multiTagStyle],[1,'book','outline','capsule']);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'行内组件');
  assert.deepEqual([await selected(single),await selected(multi)],['outline','capsule']);
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.deepEqual([await selected(single),await selected(multi)],['standard','standard']);
  await page.keyboard.press('Escape');
  assert.deepEqual(await values(),['outline','capsule']);
  await page.evaluate(()=>content.destroy());
  assert.deepEqual(await values(),[undefined,undefined]);
 }finally{await page.close();}
});

test('C89: all tag shapes share preview paint, preserve role boundaries and leave note markup intact',async()=>{
 const {page}=await fixture();
 try{
  const original=await page.evaluate(()=>{
   const row=(id,markup)=>`<div class="p" data-node-id="${id}"><div contenteditable="true" id="${id}">${markup}</div></div>`;
   const span=(types,label,extra='')=>`<span data-type="${types}" ${extra}>${label}</span>`;
   const single=span('code text em','单级');
   const head=span('em','标题'),core=span('em code','内容'),tail=span('em','尾部');
   const color=span('em sub','Rd!');
   const colored=span('em code','强调','style="background-color:var(--m-ac-rd);color:white"');
   const editor=document.querySelector('.protyle-wysiwyg');
   editor.innerHTML=row('c89-single',single)+row('c89-pair',head+core)+row('c89-triple',head+core+tail)+row('c89-tail',core+tail)+
    row('c89-colored',colored+color)+row('c89-imported',core+span('em sub','Ye!'))+row('c89-blue',core+span('em sub','Bu!'))+
    row('c89-regular',colored+span('em sub','Rd'))+row('c89-separated',head+'文字'+core)+
    row('c89-unrelated',span('tag','原生')+span('em code count','计数')+span('code','代码'))+
    '<div class="av">'+row('c89-av',head+core)+'</div>';
   return editor.innerHTML;
  });
  const generated=page.locator('style[data-mv-badge-color-visibility]');
  await page.waitForFunction(()=>getComputedStyle(document.querySelector('#c89-pair [data-type="em code"]')).borderLeftStyle==='solid');
  const rules=await generated.textContent();
  await page.addStyleTag({content:'#c89-unrelated span { transition: none !important; }'});
  await open(page,'行内组件');
  const paint=element=>{
   const s=getComputedStyle(element),after=getComputedStyle(element,'::after');
   return {bg:s.backgroundColor,fg:s.color,shadow:s.boxShadow,frame:s.borderTopColor,seam:after.content,
    angle:after.clipPath,radius:[s.borderTopLeftRadius,s.borderTopRightRadius]};
  };
  const root=page.locator('html');
  for(const mode of ['light','dark']){
   await root.evaluate((html,value)=>html.dataset.themeMode=value,mode);
   for(const palette of await page.evaluate(()=>options.map(option=>option.id))){
    await page.evaluate(id=>controller.select(options.find(option=>option.id===id),false),palette);
    const surface=await page.locator('.mv-content-settings').evaluate(dialog=>getComputedStyle(dialog).backgroundColor);
    const unrelated=page.locator('#c89-unrelated span,#c89-av span,#c89-separated span:first-child');
    const before=await unrelated.evaluateAll(elements=>elements.map(element=>getComputedStyle(element).backgroundColor));
    const [red,yellow,blue,documentBackground]=await root.evaluate(html=>{
     const probe=document.createElement('span');
     html.append(probe);
     const colors=['--m-ac-rd','--m-ac-ye','--m-ac-bu','--m-d-bc'].map(name=>{
      probe.style.color=`var(${name})`;
      return getComputedStyle(probe).color;
     });
     probe.remove();
     return colors;
    });
    for(const style of ['standard','outline']){
     await page.locator(`input[name="singleTagStyle"][value="${style}"]`).check();
     const single=await page.locator('#c89-single span').evaluate(paint);
     assert.deepEqual(single,await page.locator(`[data-mv-single-tag-demo="${style}"] > span`).evaluate(paint));
     const colored=await page.locator('#c89-colored span').first().evaluate(paint);
     const border=style==='outline';
     assert.equal(single.bg==='rgba(0, 0, 0, 0)',border);
     const contrast=headerContrast(single.fg,single.bg,surface);
     assert(contrast>=4.5, `${mode}/${palette}/${style}: text contrast ${contrast.toFixed(2)}`);
     const imported=await page.locator('#c89-imported span').first().evaluate(paint);
     const blueTag=await page.locator('#c89-blue span').first().evaluate(paint);
     const regular=await page.locator('#c89-regular span').first().evaluate(paint);
     assert.equal(colored.bg,red,`${mode}/${palette}/${style}: saved Rd! uses its solid accent`);
     assert.equal(colored.fg,'rgb(255, 255, 255)');
     assert.equal(colored.shadow,'none');
     if(border){
      assert.deepEqual([imported.bg,imported.fg,imported.frame,imported.shadow],
       [yellow,'rgb(0, 0, 0)',documentBackground,'none'],`${mode}/${palette}: imported Ye!`);
      assert.deepEqual([blueTag.bg,blueTag.fg,blueTag.frame,blueTag.shadow],
       [blue,'rgb(255, 255, 255)',documentBackground,'none'],`${mode}/${palette}: imported Bu!`);
      assert.equal(colored.frame,documentBackground);
      assert.deepEqual([regular.bg,regular.fg,regular.frame,regular.shadow],
       [documentBackground,red,red,'none']);
     }else{
      assert.deepEqual(imported,single);
      assert.deepEqual(blueTag,single);
     }
    }
    for(const style of ['standard','capsule','dynamic','dynamic-capsule']){
     await page.locator(`input[name="multiTagStyle"][value="${style}"]`).check();
     const pair=page.locator('#c89-pair span');
     const [head,core]=[await pair.nth(0).evaluate(paint),await pair.nth(1).evaluate(paint)];
     const demo=page.locator(`[data-mv-multi-tag-demo="${style}"] > span`);
     assert.deepEqual(await demo.nth(0).evaluate(paint),head);
     assert.deepEqual(await demo.nth(1).evaluate(paint),core);
     assert.equal(core.frame==='rgba(0, 0, 0, 0)',style.includes('capsule'));
     assert.equal(head.seam==='""',style.startsWith('dynamic'));
     assert.deepEqual(core.radius,['0px','5px']);
     assert.deepEqual((await page.locator('#c89-triple span').nth(1).evaluate(paint)).radius,['0px','0px']);
     const trailing=await page.locator('#c89-tail span').last().evaluate(paint);
     assert.equal(trailing.seam,head.seam);
     assert.notEqual(trailing.angle,head.angle);
    }
    assert.deepEqual(await unrelated.evaluateAll(elements=>elements.map(element=>getComputedStyle(element).backgroundColor)),before);
   }
  }
  assert.equal(await generated.textContent(),rules);
  assert.equal(await page.locator('.protyle-wysiwyg').evaluate(editor=>editor.innerHTML),original);
  assert.equal(await page.locator('#c89-colored span').last().evaluate(color=>color.getBoundingClientRect().width),6);
 }finally{await page.close();}
});

for(const directTargets of [false,true]) test(`C89/C101: preset palette badges with ${directTargets?'direct':'path'} selectors honor the declared color`,async()=>{
 const {page}=await fixture({mvOptionContentStyle:{version:1,singleTagStyle:'outline'}});
 try{
  if(directTargets){
   await useDirectBadges(page);
   await page.evaluate(async()=>{
    document.documentElement.dataset.mvContentSingleTagStyle='outline';
    const {createColorCodeTags}=await import('/script/color-code-tags.js');
    createColorCodeTags();
   });
  }
  const samples=[
   {label:'T1',tail:'T1',color:'t1',saved:true},
   {label:'Rd',tail:'Rd',color:'rd'},
   {label:'Ye',tail:'Ye',color:'ye'},
   {label:'Bu',tail:'Bu',color:'bu'},
   {label:'Ye!',tail:'Ye!',color:'ye',emphasis:true},
   {label:'Rd!',tail:'Rd!',color:'rd',emphasis:true,saved:true},
   {label:'Rd!',tail:'Bu',color:'bu'},
   {label:'Bu',color:'bu'},
  ];
  await page.locator('.protyle-wysiwyg').evaluate((editor,samples)=>{
   const tags=samples.map(({label,tail,color,saved})=>{
    const style=saved?` style="color:var(--m-ac-${color});background-color:var(--m-ac-${color}-a)"`:'';
    const chip=tail?`<span data-type="em sub">\u2060${tail}</span>`:'';
    return `<span data-type="em code"${style}>\u2060${label}</span>${chip}`;
   }).join('　');
   editor.insertAdjacentHTML('afterbegin',`<div data-node-id="palette-badges" class="p"><div contenteditable="true">常规　${tags}</div></div>`);
  },samples);
  const tags=page.locator('[data-node-id="palette-badges"] span[data-type~="code"]');
  await tags.last().waitFor({state:'visible'});
  await page.waitForFunction(n=>document.querySelectorAll('[data-node-id="palette-badges"] [custom-tag-color]').length===n,samples.length);
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const paints=await tags.evaluateAll((elements,samples)=>{
   const probe=document.createElement('span');
   document.body.append(probe);
   const getColor=name=>{
    probe.style.color=`var(${name})`;
    return getComputedStyle(probe).color;
   };
   const surface=getColor('--m-d-bc');
   const result=elements.map((element,i)=>{
    const {color,tail,emphasis}=samples[i];
    const accent=getColor(tail?`--m-ac-${color}`:`--ac-${color}`);
    const s=getComputedStyle(element);
    const expected=emphasis?[accent,color==='ye'?'rgb(0, 0, 0)':'rgb(255, 255, 255)',surface,'none']
      :[surface,accent,accent,'none'];
    return {actual:[s.backgroundColor,s.color,s.borderTopColor,s.boxShadow],expected};
   });
   probe.remove();
   return result;
  },samples);
  for(const [i,{actual,expected}] of paints.entries())assert.deepEqual(actual,expected,JSON.stringify(samples[i]));
 }finally{await page.close();}
});

const listStyles=['outline-a','outline-b','outline-c','emphasis-a','emphasis-b','emphasis-c','standard'];

test('C90: ordered-list styles preview, cancel, save, reload and reset',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,orderedListStyle:['outline-a'],singleTagStyle:'outline'}});
 try{
  const root=page.locator('html');
  const current=()=>root.getAttribute('data-mv-content-ordered-list-style');
  assert.equal(normalizeContentStyle({version:1}).orderedListStyle,'standard');
  for(const style of listStyles)assert.equal(normalizeContentStyle({orderedListStyle:style}).orderedListStyle,style);
  await open(page,'块级样式');
  const choices=page.getByRole('group',{name:'有序列表编号样式'});
  assert.deepEqual(await choices.locator('input').evaluateAll(inputs=>inputs.map(input=>input.value)),listStyles);
  assert.equal(await current(),'standard');
  assert(await choices.getByRole('radio',{name:'标准',exact:true}).isChecked());
  await choices.getByRole('radio',{name:'线框A'}).check();
  assert.equal(await current(),'outline-a');
  await page.keyboard.press('Escape');
  assert.equal(await current(),'standard');
  assert.equal(writes.length,0);

  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'块级样式');
  await choices.getByRole('radio',{name:'强调B'}).check();
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes.map(({mvOptionContentStyle:s})=>[s.version,s.orderedListStyle,s.singleTagStyle]),[[1,'emphasis-b','outline']]);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  assert.equal(await current(),'emphasis-b');
  await open(page,'块级样式');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert(await choices.getByRole('radio',{name:'标准',exact:true}).isChecked());
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await current(),'emphasis-b');
  await page.evaluate(()=>content.destroy());
  assert.equal(await current(),null);
 }finally{await page.close();}
});

test('C90: all marker shapes share sample paint and preserve nested lists, numbering and native actions',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   const list=(id,subtype,items)=>`<div class="list" data-type="NodeList" data-node-id="${id}" data-subtype="${subtype}">${items}</div>`;
   const item=(id,subtype,number,descendants='')=>`<div class="li" data-type="NodeListItem" data-node-id="${id}" data-subtype="${subtype}" data-marker="${number}">
      <div id="${id}" class="protyle-action protyle-action--${subtype==='o'?'order':'task'}" contenteditable="false" draggable="true">${number}</div>
      <div class="p" data-node-id="${id}-p"><div contenteditable="true">列表项目</div></div>${descendants}</div>`;
   const editor=document.querySelector('.protyle-wysiwyg');
   editor.insertAdjacentHTML('afterbegin',list('c90-top','o',item('c90-first','o','9.',list('c90-inner','o',item('c90-nested','o','1.')))+item('c90-second','o','10.'))+
    list('c90-task-list','t',item('c90-task','t','',list('c90-under-task','o',item('c90-task-nested','o','1.'))))+
    '<div custom-f="card">'+list('c90-card-list','o',item('c90-card','o','1.'))+'</div>'+
    '<div class="av">'+list('c90-av-list','o',item('c90-av','o','1.'))+'</div>'+
    '<div class="hr"></div>'+list('c90-columns','o',item('c90-column','o','1.')));
   editor.insertAdjacentHTML('afterend','<div class="b3-typography"><ol reversed start="12"><li id="c90-html">项目<ol><li id="c90-html-nested">嵌套</li></ol></li><li value="8">项目</li></ol></div>');
   window.c90Action=document.getElementById('c90-first');
   window.c90Clicks=0;
   window.c90Action.addEventListener('click',()=>window.c90Clicks++);
  });
  await page.addStyleTag({content:'.protyle-wysiwyg .li {position:relative;padding-inline-start:34px}.protyle-wysiwyg .li>.protyle-action {position:absolute;inset-inline-start:0;top:0;width:34px;height:28px;display:grid;place-items:center}'});
  const first=page.locator('#c90-first');
  const preview=page.locator('#c90-html');
  const marker=el=>{
   const own=getComputedStyle(el), badge=getComputedStyle(el,'::before');
   return {content:badge.content,color:badge.color,bg:badge.backgroundColor,border:badge.borderTopColor,radius:badge.borderRadius,
    textColor:own.color,marker:getComputedStyle(el,'::marker').content};
  };
  const look=({color,bg,border,radius})=>({color,bg,border,radius});
  const normal=await first.evaluate(marker);
  const hitbox=await first.boundingBox();
  await first.click();
  await open(page,'块级样式');
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((root,value)=>root.dataset.themeMode=value,mode);
   const outlineColors=new Set(),emphasisColors=new Set();
   for(const palette of await page.evaluate(()=>options.map(option=>option.id))){
    await page.evaluate(id=>controller.select(options.find(option=>option.id===id),false),palette);
    const surface=await page.locator('.mv-content-settings').evaluate(dialog=>getComputedStyle(dialog).backgroundColor);
    const theme=await page.evaluate(()=>{
     const probe=document.createElement('span');
     document.body.append(probe);
     const colors=Object.fromEntries(Object.entries({
      standard:'--ac-t2',outline:'--m-ui-action-fg',edge:'--m-control-content-edge',
      accent:'--m-theme2-background',
     }).map(([role,token])=>{
      probe.style.color=`var(${token})`;
      return [role,getComputedStyle(probe).color];
     }));
     probe.remove();
     return colors;
    });
    const shapes=new Set();
    for(const style of listStyles){
     await page.locator(`input[name="orderedListStyle"][value="${style}"]`).check();
     const rendered=await first.evaluate(marker);
     const sample=await page.locator(`[data-mv-order-demo="${style}"] > span`).first().evaluate(marker);
     if(style==='standard'){
      assert.equal(rendered.content,normal.content);
      assert.equal(sample.content,'"1."');
      assert.equal(sample.color,theme.standard);
      assert.equal(rendered.textColor,theme.standard);
      assert.equal(await first.getAttribute('data-mv-order-number'),null);
      assert.deepEqual(await preview.evaluate(el=>{
       const marker=getComputedStyle(el,'::marker');
       return [marker.content,marker.color];
      }),['normal',theme.standard]);
      continue;
     }
     assert.match(rendered.content,/^"9"/);
     assert.match((await page.locator('#c90-second').evaluate(marker)).content,/^"10"/);
     assert.deepEqual(look(rendered),look(sample));
     assert.equal(rendered.bg==='rgba(0, 0, 0, 0)',style.startsWith('outline'));
     if(style.startsWith('outline')){
      assert.equal(rendered.color,theme.outline);
      assert.equal(rendered.border,theme.edge);
      outlineColors.add(rendered.border);
     }else{
      assert.equal(rendered.color,'rgb(255, 255, 255)',`${palette}/${mode}/${style}: white digits`);
      const accent=channels(theme.accent);
      const strength=Math.max(...channels(rendered.bg))/Math.max(...accent);
      assertTint(rendered.bg,theme.accent,'rgb(0, 0, 0)',strength);
      if(colorContrast([255,255,255],accent)>=4.55)assert.equal(rendered.bg,theme.accent);
      emphasisColors.add(rendered.bg);
     }
     assert(headerContrast(rendered.color,rendered.bg,surface)>=4.5);
     shapes.add(rendered.radius);
     const html=await preview.evaluate(marker);
     assert.deepEqual(look(rendered),look(html));
     assert.match(html.content,/counter\(list-item\)/);
     assert.equal(html.marker,'""');
    }
    assert.equal(shapes.size,3);
   }
   assert(outlineColors.size>1,`${mode}: palette switches update the outline`);
   assert(emphasisColors.size>1,`${mode}: palette switches update the fill`);
  }
  // CSS shaping leaves the original target and hit area available.
  await page.locator('input[name="orderedListStyle"][value="emphasis-c"]').check();
  assert(await first.evaluate(el=>el===window.c90Action && el.draggable && el.textContent==='9.'));
  assert.deepEqual(await first.boundingBox(),hitbox);
  for(const id of ['c90-nested','c90-task-nested','c90-task','c90-av','c90-card','c90-column','c90-html-nested']){
   assert.equal((await page.locator('#'+id).evaluate(marker)).content,'none',id);
  }
  await page.evaluate(()=>{
   const query=document.querySelectorAll.bind(document);
   window.c90Scans=0;
   document.querySelectorAll=selector=>{
    if(selector.includes('.protyle-action--order'))window.c90Scans++;
    return query(selector);
   };
  });
  await page.locator('input[name="orderedListStyle"][value="outline-a"]').check();
  await first.evaluate(action=>action.firstChild.data='2048.');
  await page.waitForFunction(()=>document.getElementById('c90-first').getAttribute('data-mv-order-number')==='2048');
  assert.match((await first.evaluate(marker)).content,/^"2048"/);
  await first.evaluate(action=>action.parentElement.setAttribute('data-subtype','u'));
  await page.waitForFunction(()=>!document.getElementById('c90-first').hasAttribute('data-mv-order-number'));
  await first.evaluate(action=>action.parentElement.setAttribute('data-subtype','o'));
  await page.waitForFunction(()=>document.getElementById('c90-first').getAttribute('data-mv-order-number')==='2048');
  await first.evaluate(action=>{
   window.c90List=action.parentElement.parentElement;
   action.parentElement.remove();
  });
  await page.waitForFunction(()=>!window.c90Action.hasAttribute('data-mv-order-number'));
  await page.evaluate(()=>window.c90List.prepend(window.c90Action.parentElement));
  await page.waitForFunction(()=>document.getElementById('c90-first').hasAttribute('data-mv-order-number'));
  assert.equal(await page.evaluate(()=>window.c90Scans),0,'local updates and another decoration style do not rescan the document');
  await page.getByRole('button',{name:'取消',exact:true}).click();
  await first.click();
  assert.equal(await page.evaluate(()=>window.c90Clicks),2);
  assert.equal(await first.getAttribute('data-mv-order-number'),null);
  assert.equal(await first.textContent(),'2048.');
 }finally{await page.close();}
});

test('C90: list text follows the theme with contrast on the ordinary and table-list surfaces',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   const item=(id,content,nested='')=>`<div class="li" data-type="NodeListItem" data-node-id="${id}"><div class="p" data-node-id="${id}-p"><div contenteditable="true" id="${id}">${content}</div></div>${nested}</div>`;
   const list=(id,kind,content,attr='')=>`<div class="list" data-type="NodeList" data-subtype="${kind}" data-node-id="${id}" ${attr}>${content}</div>`;
   const editor=document.querySelector('.protyle-wysiwyg');
   editor.insertAdjacentHTML('afterbegin',
    list('ink-ordered','o',item('ink-first','一级列表 <span id="ink-explicit" style="color:rgb(209, 43, 95)">显式颜色</span>',
     list('ink-nested','u',item('ink-child','嵌套列表'))))+
    list('ink-task-list','t',item('ink-task','任务列表'))+
    list('ink-table','o',item('ink-header','列表表头')+item('ink-row','列表正文'),'custom-f="bg"')+
    '<div class="av">'+list('ink-db','o',item('ink-excluded','数据库'))+'</div>');
   editor.insertAdjacentHTML('afterend','<div class="b3-typography"><ol><li id="ink-html">一级列表<ul><li><p id="ink-html-child">嵌套列表</p></li></ul></li></ol></div>');
  });
  await open(page,'块级样式');
  const o=page.locator('html');
  for(const mode of ['light','dark']){
   const paints=new Set();
   await o.evaluate((root,value)=>root.dataset.themeMode=value,mode);
   for(const palette of await page.evaluate(()=>options.map(option=>option.id))){
    await page.evaluate(id=>controller.select(options.find(option=>option.id===id),false),palette);
    const paint=await page.evaluate(()=>{
     const color=id=>getComputedStyle(document.getElementById(id)).color;
     const sample=document.querySelector('[data-mv-order-demo="standard"] > span');
     const header=document.getElementById('ink-header');
     const probe=document.createElement('span');
     document.body.append(probe);
     probe.style.color='var(--m-d-bc)';
     const surface=getComputedStyle(probe).color;
     probe.remove();
     return {
      normal:['ink-first','ink-child','ink-task','ink-html','ink-html-child','ink-row'].map(color),
      sample:getComputedStyle(sample).color,
      dialog:getComputedStyle(sample.closest('.mv-content-settings')).backgroundColor,
      header:color('ink-header'),headerBg:getComputedStyle(header.closest('.li')).backgroundColor,
      explicit:color('ink-explicit'),excluded:color('ink-excluded'),
      docInk:getComputedStyle(document.querySelector('.protyle-wysiwyg > .p > div')).color,surface,
     };
    });
    assert(headerContrast(paint.header,paint.headerBg,paint.surface)>=4.5,`${palette}/${mode}: table-list header contrast`);
    assert(paint.normal.every(ink=>ink===paint.sample),`${palette}/${mode}: list items and settings sample use the same foreground`);
    assert(colorContrast(channels(paint.sample),channels(paint.surface))>=4.5);
    assert(colorContrast(channels(paint.sample),channels(paint.dialog))>=4.5);
    assert.equal(paint.explicit,'rgb(209, 43, 95)');
    assert.equal(paint.excluded,paint.docInk,'database text keeps its own paragraph foreground');
    paints.add(paint.sample);
   }
   assert(paints.size>1,`${mode}: list text changes with the palette`);
  }
 }finally{await page.close();}
});

test('C88: all seven table shapes render in both modes while preserving explicit formatting and editing',async()=>{
 const {page}=await fixture();
 try{
  await page.locator('.table').evaluate(block=>{
   const table=block.querySelector('table');
   table.tHead.rows[0].cells[1].style='background-color:rgb(120, 30, 150); color:rgb(250, 240, 245); text-align:right';
   table.tHead.rows[0].style.height='42px';
   table.style.width='691px';
   block.setAttribute('colgroup','240px|250px|201px');
   block.insertAdjacentHTML('afterend','<div data-av-type="table"><table id="c88-database"><thead><tr><th>Database</th></tr></thead></table></div>');
  });
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((html,value)=>html.dataset.themeMode=value,mode);
   for(const id of await page.evaluate(()=>options.map(option=>option.id))){
    await page.evaluate(id=>controller.select(options.find(option=>option.id===id),false),id);
    const shapes=await page.evaluate(()=>{
     const root=document.documentElement,block=document.querySelector('.protyle-wysiwyg > .table'),table=block.querySelector('table');
     const head=table.tHead.rows[0].cells[0], [first,second]=Array.from(table.tBodies[0].rows,row=>row.cells[0]);
     return Object.fromEntries(['theme','book','simple','modern','flat','contrast','three-line'].map(preset=>{
      root.dataset.mvContentTable=preset;
      const t=getComputedStyle(table), h=getComputedStyle(head), body=getComputedStyle(first), stripe=getComputedStyle(second);
      const author=getComputedStyle(table.tHead.rows[0].cells[1]), db=getComputedStyle(document.querySelector('#c88-database th'));
      return [preset, {table:[t.borderTopWidth,t.borderBottomWidth,t.borderLeftWidth,t.borderCollapse],head:[h.borderBottomWidth,h.backgroundColor,h.color,h.borderTopLeftRadius],
       body:[body.borderRightWidth,body.borderBottomWidth,body.borderRightColor,body.backgroundColor,body.fontFamily],stripe:stripe.backgroundColor,
       surface:t.backgroundColor,width:table.getBoundingClientRect().width,height:table.tHead.rows[0].getBoundingClientRect().height,overflow:getComputedStyle(block).overflowX,
       author:[author.backgroundColor,author.color,author.textAlign],db:[db.backgroundColor,db.borderBottomWidth]}];
     }));
    });
    assert.deepEqual(shapes.book.table,['2px','2px','2px','collapse']);
    assert(shapes.book.body[4].includes('Times New Roman'));
    assert.deepEqual(shapes.simple.table,['1px','1px','1px','collapse']);
    assert.notEqual(shapes.book.body[2],shapes.simple.body[2]);
    assert.equal(shapes.modern.table[3],'separate');
    assert.equal(shapes.modern.body[0],'1px');
    assert.notEqual(shapes.modern.body[3],shapes.modern.stripe);
    assert.equal(shapes.flat.table[3],'separate');
    assert.equal(shapes.flat.body[0],'0px');
    assert.notEqual(shapes.flat.body[3],shapes.flat.stripe);
    assert.notEqual(shapes.modern.head[1],shapes.flat.head[1]);
    assert(headerContrast(shapes.theme.head[2],shapes.theme.head[1],shapes.theme.surface)>=4.5,`${id}/${mode}: theme header contrast`);
    assert(colorContrast(channels(shapes.contrast.head[1]),channels(shapes.contrast.head[2]))>=4.5,`${id}/${mode}: contrast header`);
    assert.deepEqual(shapes['three-line'].table,['2px','2px','0px','collapse']);
    assert.equal(shapes['three-line'].head[0],'1px');
    assert.deepEqual(shapes['three-line'].body.slice(0,2),['0px','0px']);
    for(const shape of Object.values(shapes)){
     assert.deepEqual(shape.author,['rgb(120, 30, 150)','rgb(250, 240, 245)','right']);
     assert.deepEqual(shape.db,shapes.theme.db);
     assert.equal(shape.width,691);
     assert.equal(shape.height,42);
     assert.equal(shape.overflow,'auto');
    }
   }
  }
  const cell=page.locator('.table td [contenteditable]');
  await cell.fill('保留编辑');
  assert.equal(await cell.innerText(),'保留编辑');
 }finally{await page.close();}
});

test('C94: keycap and counter textures preview, save and restore independently',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,keycapStyle:'flat-inverse',counterStyle:'invalid'}});
 try{
  const keyboard=page.getByLabel('键帽质感',{exact:true});
  const counter=page.getByLabel('计数任务质感',{exact:true});
  const labels=['扁平','扁平_反转','立体','立体_反转'];
  const preferences=()=>page.locator('html').evaluate(root=>[
   root.getAttribute('data-mv-content-keycap-style'),root.getAttribute('data-mv-content-counter-style')
  ]);
  for(const key of ['keycapStyle','counterStyle']){
   for(const value of [null,undefined,['flat'],'constructor','bad'])assert.equal(normalizeContentStyle({[key]:value})[key],'raised');
  }
  await open(page,'行内组件');
  for(const setting of [keyboard,counter])assert.deepEqual(await setting.locator('option').allTextContents(),labels);
  assert.deepEqual(await preferences(),['flat-inverse','raised']);
  await counter.selectOption('flat');
  assert.deepEqual(await preferences(),['flat-inverse','flat']);
  await keyboard.selectOption('raised-inverse');
  assert.deepEqual(await preferences(),['raised-inverse','flat']);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.deepEqual(await preferences(),['flat-inverse','raised']);
  assert.equal(writes.length,0);
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'行内组件');
  await counter.selectOption('raised-inverse');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes.map(({mvOptionContentStyle:s})=>[s.version,s.keycapStyle,s.counterStyle]),[[1,'flat-inverse','raised-inverse']]);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'行内组件');
  assert.deepEqual([await keyboard.inputValue(),await counter.inputValue()],['flat-inverse','raised-inverse']);
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.deepEqual(await preferences(),['raised','raised']);
  await page.keyboard.press('Escape');
  assert.deepEqual(await preferences(),['flat-inverse','raised-inverse']);
  await page.evaluate(()=>content.destroy());
  assert.deepEqual(await preferences(),[null,null]);
 }finally{await page.close();}
});

test('C94: four textures are distinct and readable in both modes without replacing counter colors',async()=>{
 const {page}=await fixture();
 try{
  const original=await page.locator('.protyle-wysiwyg').evaluate(editor=>{
   editor.insertAdjacentHTML('afterbegin',`<div class="p" data-node-id="c94" data-type="NodeParagraph"><div contenteditable="true">
    <span id="c94-key" data-type="kbd">Ctrl</span> <kbd id="c94-html-key">Shift</kbd>
    <span id="c94-button" data-type="em count">+[3]</span><span id="c94-label" data-type="em code count">待处理</span>
    <span id="c94-regular" data-type="em code count" style="--mv-vlook-count-fg:#102030">常规</span>
    <span id="c94-emphasis" data-type="em code count" style="--mv-vlook-count-fg:#fff; --mv-vlook-count-bg:#a02032">强调</span>
    <span id="c94-old" data-type="em code count" style="--theme-wzline-count-nameBgcolor:#294c82">已保存色号</span>
    <span id="c94-legacy" class="vk-todo"><button type="button" custom-codelabel-todo-count="2">旧计数</button></span>
    <span data-type="code" id="c94-code">inline code</span>
   </div></div>`);
   return editor.firstElementChild.innerHTML;
  });
  await open(page,'行内组件');
  assert(await page.locator('.mv-keycap-settings__sample kbd').first().isVisible());
  assert(await page.locator('.mv-counter-settings__sample [data-type~="count"]').first().isVisible());
  const swatches=new Set();
  for(const palette of await page.evaluate(()=>options.map(option=>option.id))){
   await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),palette);
   const modes=await page.evaluate(()=>{
    const root=document.documentElement;
    const paint=selector=>{
     const s=getComputedStyle(document.querySelector(selector));
     return {ink:s.color,bg:s.backgroundColor,image:s.backgroundImage,edge:s.borderTopColor,bottom:s.borderBottomColor,shadow:s.boxShadow,width:s.borderTopWidth};
    };
    const selectors={key:'#c94-key',htmlKey:'#c94-html-key',keySample:'.mv-keycap-settings__sample kbd',
     button:'#c94-button',label:'#c94-label',counterSample:'.mv-counter-settings__sample [data-type~="count"]:not([data-type~="code"])',
     regular:'#c94-regular',emphasis:'#c94-emphasis',old:'#c94-old',legacy:'#c94-legacy button',code:'#c94-code'};
    return Object.fromEntries(['light','dark'].map(mode=>{
     root.dataset.themeMode=mode;
     const styles=Object.fromEntries(['flat','flat-inverse','raised','raised-inverse'].map(value=>{
      root.dataset.mvContentKeycapStyle=value;
      root.dataset.mvContentCounterStyle=value;
      return [value,Object.fromEntries(Object.entries(selectors).map(([name,selector])=>[name,paint(selector)]))];
     }));
     root.dataset.mvContentKeycapStyle='raised-inverse';
     root.dataset.mvContentCounterStyle='flat';
     return [mode,{styles,independent:{key:paint(selectors.key),button:paint(selectors.button)}}];
    }));
   });
   for(const [mode,{styles,independent}] of Object.entries(modes)){
    assert.deepEqual(independent.key,styles['raised-inverse'].key);
    assert.deepEqual(independent.button,styles.flat.button);
    for(const [value,shape] of Object.entries(styles)){
     assert.deepEqual(shape.key,shape.htmlKey);
     assert.deepEqual(shape.key,shape.keySample);
     assert.deepEqual(shape.button,shape.counterSample);
     assert.deepEqual(shape.button,shape.label);
     assert.deepEqual(shape.code,styles.flat.code);
     assert.equal(shape.legacy.bg,shape.button.bg);
     assert.equal(shape.emphasis.bg,'rgb(160, 32, 50)');
     assert.equal(shape.emphasis.ink,'rgb(255, 255, 255)');
     assert.equal(shape.old.ink,'rgb(41, 76, 130)');
     assert.equal(shape.regular.bg,shape.button.bg);
     assert.notEqual(shape.regular.ink,shape.button.ink);
     for(const cap of [shape.key,shape.button,shape.regular]){
      assert(colorContrast(channels(cap.ink),channels(cap.bg))>=4.5,`${palette}/${mode}/${value}: readable keycaps`);
      assert.equal(cap.width,'2px');
     }
     const raised=value.startsWith('raised');
     for(const cap of [shape.key,shape.button,shape.emphasis]){
      assert.equal(cap.shadow==='none',!raised);
      assert.equal(cap.edge===cap.bottom,!raised);
      assert.equal(cap.image==='none',!raised);
     }
    }
    assert.notEqual(styles.raised.key.bg,styles['raised-inverse'].key.bg);
    assert.equal(styles.flat.key.bg,styles.raised.key.bg);
    assert.equal(styles['flat-inverse'].key.bg,styles['raised-inverse'].key.bg);
   }
   for(const kind of ['key','button']){
    assert(channels(modes.light.styles.flat[kind].bg).every(channel=>channel>220));
    assert(channels(modes.dark.styles['flat-inverse'][kind].bg).every(channel=>channel>220));
    assert(channels(modes.dark.styles.flat[kind].bg).every(channel=>channel<80));
    assert(channels(modes.light.styles['flat-inverse'][kind].bg).every(channel=>channel<80));
   }
   swatches.add(modes.light.styles.flat.key.bg);
  }
  assert(swatches.size>1,'keycap surfaces follow the palette');
  assert.equal(await page.locator('[data-node-id="c94"]').innerHTML(),original);
 }finally{await page.close();}
});

test('C93: table width previews and persists independently from table style',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,table:'book'}});
 try{
  await page.addStyleTag({content:'.mv-table-settings__sample { display: flex; flex-direction: column; }'});
  const width=page.getByLabel('表格宽度',{exact:true});
  const style=page.getByLabel('表格',{exact:true});
  const sample=page.getByRole('table',{name:'表格样式示例'});
  const root=page.locator('html');
  const attribute='data-mv-content-table-width';
  for(const value of [undefined,null,['full'],'constructor','100%'])assert.equal(normalizeContentStyle({tableWidth:value}).tableWidth,'auto');
  assert.equal(normalizeContentStyle({tableWidth:'full'}).tableWidth,'full');
  await open(page,'块级样式');
  assert.deepEqual(await width.locator('option').allTextContents(),['根据内容自适应','左右顶边（100%）']);
  assert.equal(await width.inputValue(),'auto');
  const sizes=()=>sample.evaluate(table=>[table.getBoundingClientRect().width,table.parentElement.clientWidth]);
  const [auto,available]=await sizes();
  assert(auto<available);
  await width.selectOption('full');
  assert.equal(await root.getAttribute(attribute),'full');
  assert.deepEqual(await sizes(),[available,available]);
  assert.equal(await style.inputValue(),'book');
  await style.selectOption('modern');
  assert.equal(await width.inputValue(),'full');
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await root.getAttribute(attribute),'auto');
  assert.equal(writes.length,0);
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'块级样式');
  await width.selectOption('full');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes.map(({mvOptionContentStyle:s})=>[s.version,s.tableWidth,s.table]),[[1,'full','book']]);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'块级样式');
  assert.equal(await width.inputValue(),'full');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.equal(await width.inputValue(),'auto');
  await page.keyboard.press('Escape');
  assert.equal(await root.getAttribute(attribute),'full');
  await page.evaluate(()=>content.destroy());
  assert.equal(await root.getAttribute(attribute),null);
 }finally{await page.close();}
});

test('C93: native and rendered tables fit content or align to both edges while preserving manual sizes and local overflow',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   const columns='<colgroup><col style="min-width:60px"><col style="min-width:60px"></colgroup>';
   const row=(text,style='')=>`<table ${style}>${columns}<tbody><tr><td><div contenteditable="true">${text}</div></td><td>Item</td></tr></tbody></table>`;
   const native=(id,table)=>`<div id="${id}" class="table" data-type="NodeTable" data-node-id="${id}" colgroup="min-width: 60px;|min-width: 60px;"><div class="c93-scroll">${table}</div></div>`;
   document.querySelector('.protyle-wysiwyg').insertAdjacentHTML('afterbegin',
    native('c93-short',row('Short'))+native('c93-medium',row('A wider column of content'))+
    native('c93-long',row('UnbrokenTableCell'.repeat(18)))+
    native('c93-inline',row('Manual','style="width: 144px"'))+
    native('c93-fixed',row('Wide').replace('min-width:60px','min-width:420px'))+
    `<div id="c93-preview" class="b3-typography">${row('Preview')}</div>`+
    `<div id="c93-database" class="av">${row('Database')}</div>`+
    `<div id="c93-html" data-type="NodeHTMLBlock">${row('HTML block')}</div>`);
  });
  await page.addStyleTag({content:`
   .c93-scroll { overflow-x: auto; }
   .protyle-wysiwyg [data-node-id].table { padding: 4px; }
   .protyle-wysiwyg [data-node-id].table table { display: inline-table; min-width: 0; }
   .protyle-wysiwyg [id^="c93-"] table td { min-width: 0; }
   #c93-preview { display: flex; flex-direction: column; }`});
  const original=await page.locator('#c93-short').innerHTML();
  const sizes=()=>page.evaluate(()=>Object.fromEntries(['short','medium','long','inline','fixed','preview','database','html'].map(id=>{
   const table=document.querySelector(`#c93-${id} table`);
   const parent=table.parentElement;
   const rect=table.getBoundingClientRect(),container=parent.getBoundingClientRect();
   return [id,{width:rect.width,available:parent.clientWidth,scroll:parent.scrollWidth,left:rect.left-container.left,right:container.right-rect.right}];
  })));
  const auto=await sizes();
  assert(auto.short.width<auto.medium.width);
  assert(auto.medium.width<auto.medium.available);
  assert(auto.preview.width<auto.preview.available);
  assert.equal(auto.short.left,0);
  await open(page,'块级样式');
  await page.getByLabel('表格宽度',{exact:true}).selectOption('full');
  const full=await sizes();
  for(const id of ['short','medium','long','preview']){
   assert(Math.abs(full[id].width-full[id].available)<1,`${id}: fills available space`);
   assert(Math.abs(full[id].left)<1 && Math.abs(full[id].right)<1,`${id}: both edges aligned`);
  }
  for(const id of ['inline','database','html'])assert.deepEqual(full[id],auto[id]);
  await page.locator('.protyle').evaluate(editor=>editor.style.width='240px');
  const narrow=await sizes();
  assert.equal(narrow.short.width,narrow.short.available);
  assert.equal(narrow.long.width,narrow.long.available);
  assert(narrow.fixed.width>narrow.fixed.available);
  assert.equal(narrow.fixed.scroll,Math.round(narrow.fixed.width));
  assert.equal(await page.locator('#c93-short').innerHTML(),original);
  assert.equal(await page.locator('#c93-fixed col').first().getAttribute('style'),'min-width:420px');
  await page.keyboard.press('Escape');
  const cell=page.locator('#c93-short [contenteditable]').first();
  await cell.fill('Edit a cell');
  assert.equal(await cell.innerText(),'Edit a cell');
 }finally{await page.close();}
});

test('C92: tab styles use the content setting lifecycle and accept only four values',async()=>{
 const {page,writes}=await fixture({mvOptionContentStyle:{version:1,table:'book'}});
 try{
  const setting=page.getByLabel('页签样式',{exact:true});
  const root=page.locator('html');
  const attribute='data-mv-content-tabs-style';
  for(const value of [undefined,null,['modern'],'constructor','other'])assert.equal(normalizeContentStyle({tabsStyle:value}).tabsStyle,'standard');
  for(const value of ['standard','modern','simple','simple-up'])assert.equal(normalizeContentStyle({tabsStyle:value}).tabsStyle,value);
  await open(page,'块级样式');
  assert.deepEqual(await setting.locator('option').allTextContents(),['标准','现代','简约','简约_UP']);
  assert.equal(await setting.inputValue(),'standard');
  await setting.selectOption('modern');
  assert.equal(await root.getAttribute(attribute),'modern');
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await root.getAttribute(attribute),'standard');
  assert.equal(writes.length,0);
  await page.unroute('**/api/file/putFile');
  await page.route('**/api/file/putFile',async route=>{
   const snapshot=JSON.parse(route.request().postDataBuffer().toString().match(/\{[\s\S]*\}/)[0]);
   writes.push(snapshot);
   await page.evaluate(value=>localStorage.setItem('content-test-config',JSON.stringify(value)),snapshot);
   await route.fulfill({json:{code:0}});
  });
  await open(page,'块级样式');
  await setting.selectOption('simple-up');
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog').waitFor({state:'detached'});
  assert.deepEqual(writes.map(({mvOptionContentStyle:s})=>[s.version,s.tabsStyle,s.table]),[[1,'simple-up','book']]);
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'块级样式');
  assert.equal(await setting.inputValue(),'simple-up');
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.equal(await setting.inputValue(),'standard');
  await page.keyboard.press('Escape');
  assert.equal(await root.getAttribute(attribute),'simple-up');
  await page.evaluate(()=>content.destroy());
  assert.equal(await root.getAttribute(attribute),null);
 }finally{await page.close();}
});

test('C92: native tab groups and previews share four palette-aware shapes without styling host and embedded tabs',async()=>{
 const {page}=await fixture();
 try{
  await page.evaluate(()=>{
   const group=document.querySelector('.protyle-wysiwyg > .tabs');
   group.dataset.type='NodeTabs';
   group.dataset.tabsReady='true';
   group.dataset.tabsOrientation='horizontal';
   const preview=group.cloneNode(true);
   const wrapper=document.createElement('div');
   wrapper.className='b3-typography';
   preview.id='c92-html-preview';
   wrapper.append(preview);
   group.after(wrapper);
   for(const [id,attributes] of [['c92-database','class="av"'],['c92-html','data-type="NodeHTMLBlock"']]){
    group.insertAdjacentHTML('afterend',`<div ${attributes}><div id="${id}" class="tabs">${group.firstElementChild.outerHTML}</div></div>`);
   }
  });
  await page.addStyleTag({content:`
   :is(.protyle-wysiwyg,.b3-typography) .tabs-header { display: none; }
   :is(.protyle-wysiwyg,.b3-typography) .tabs[data-tabs-ready="true"][data-tabs-orientation="horizontal"] > .tabs-header {
    display: flex;
    border-radius: 6px 6px 0 0;
    border-color: rgb(220, 220, 220);
   }`});
  await open(page,'块级样式');
  assert(await page.locator('.mv-tabs-settings__sample .tabs-header').isVisible());
  for(const mode of ['light','dark']){
   await page.locator('html').evaluate((html,value)=>html.dataset.themeMode=value,mode);
   const paletteEdges=new Set();
   for(const id of await page.evaluate(()=>options.map(o=>o.id))){
    await page.evaluate(id=>controller.select(options.find(o=>o.id===id),false),id);
    const appearances=await page.evaluate(()=>{
     const root=document.documentElement;
     const group=selector=>{
      const strip=document.querySelector(`${selector} > .tabs-header`);
      const header=getComputedStyle(strip);
      const tab=el=>{
       const style=getComputedStyle(el);
       return {bg:style.backgroundColor,ink:style.color,radius:style.borderRadius,edge:style.borderTopColor,mark:style.boxShadow};
      };
      return {strip:[header.backgroundColor,header.backgroundImage,header.borderRadius,header.borderBottomColor],
       selected:tab(strip.querySelector('[aria-selected="true"]')),
       idle:tab(strip.querySelector('[aria-selected="false"]:not([data-mv-tab-demo-hover])'))};
     };
     return Object.fromEntries(['standard','modern','simple','simple-up'].map(style=>{
      root.dataset.mvContentTabsStyle=style;
      const body=group('.protyle-wysiwyg > .tabs');
      const hover=getComputedStyle(document.querySelector('[data-mv-tab-demo-hover]'));
      return [style,{body,sample:group('.mv-tabs-settings__sample > .tabs'),preview:group('#c92-html-preview'),
       hover:[hover.color,hover.backgroundColor],host:getComputedStyle(document.querySelector('#host-tab')).backgroundColor,
       excluded:[group('#c92-database'),group('#c92-html')]}];
     }));
    });
    for(const [style,{body,sample,preview,hover,host,excluded}] of Object.entries(appearances)){
     assert.deepEqual(sample,body);
     assert.deepEqual(preview,body);
     assert.equal(host,appearances.standard.host);
     assert.deepEqual(excluded,appearances.standard.excluded);
     assert(colorContrast(channels(body.selected.ink),channels(body.selected.bg))>=4.5,`${id}/${mode}/${style}: selected contrast`);
     assert(colorContrast(channels(hover[0]),channels(hover[1]))>=4.5,`${id}/${mode}/${style}: hover contrast`);
     if(style==='standard')assert(colorContrast(channels(body.idle.ink),channels(body.idle.bg))>=4.5,`${id}/${mode}: idle contrast`);
    }
    const {standard,modern,simple,'simple-up':up}=appearances;
    assert.notEqual(standard.body.selected.edge,'rgba(0, 0, 0, 0)');
    assert.equal(standard.body.selected.mark,'none');
    assert.notEqual(modern.body.strip[2],standard.body.strip[2]);
    assert.equal(new Set(modern.body.selected.radius.split(' ')).size,1);
    assert.equal(simple.body.selected.radius,'0px');
    assert.match(simple.body.selected.mark,/0px -3px 0px 0px inset$/);
    assert.match(up.body.selected.mark,/0px 3px 0px 0px inset$/);
    assert.match(up.body.strip[1],/^linear-gradient/);
    paletteEdges.add(standard.body.selected.edge);
   }
   assert(paletteEdges.size>1,`${mode}: tab paint updates with the active palette`);
  }
 }finally{await page.close();}
});

test('C92: narrow content keeps tab scrolling, native controls and keyboard focus in every style',async()=>{
 const {page}=await fixture();
 try{
  const editor=page.locator('.protyle-wysiwyg');
  const tabs=editor.locator(':scope > .tabs > .tabs-header');
  await tabs.evaluate(header=>header.insertAdjacentHTML('beforeend','<button class="tabs-control" type="button">+</button>'));
  await page.locator('.protyle').evaluate(e=>e.style.width='240px');
  const original=await editor.innerHTML();
  for(const style of ['standard','modern','simple','simple-up']){
   await page.locator('html').evaluate((html,value)=>html.dataset.mvContentTabsStyle=value,style);
   const state=await tabs.evaluate(header=>{
    const list=header.querySelector('.tabs-list');
    const control=header.querySelector('.tabs-control');
    return {overflow:getComputedStyle(list).overflowX,scroll:list.scrollWidth>list.clientWidth,
     visible:control.getBoundingClientRect().right<=header.getBoundingClientRect().right,
     selected:[...list.children].map(tab=>tab.getAttribute('aria-selected'))};
   });
   assert.deepEqual(state,{overflow:'auto',scroll:true,visible:true,selected:['true','false','false']});
  }
  const first=tabs.getByRole('button',{name:'方案一'});
  const idle=tabs.getByRole('button',{name:'长标题 Long tab name'});
  await first.press('Tab');
  assert.equal(await idle.evaluate(tab=>[tab===document.activeElement,getComputedStyle(tab).outlineStyle].join(' ')),'true solid');
  const resting=await idle.evaluate(tab=>getComputedStyle(tab).backgroundColor);
  await idle.hover();
  assert.notEqual(await idle.evaluate(tab=>getComputedStyle(tab).backgroundColor),resting);
  assert.equal(await editor.innerHTML(),original);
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
 await open(page);await page.getByLabel('字体组合',{exact:true}).selectOption('book');await settingsTab(page,'块级样式').click();await page.getByLabel('表格',{exact:true}).selectOption('modern');
 assert.equal(await page.locator('td[style]').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 0, 0)');
 assert.equal(await page.locator('.p span[style]').evaluate(e=>getComputedStyle(e).fontFamily),'monospace');
 await page.keyboard.press('Escape');await page.locator('td [contenteditable]').fill('编辑后');assert.equal(await page.locator('td [contenteditable]').innerText(),'编辑后');
 await page.setViewportSize({width:320,height:480});await open(page);const b=await page.locator('[role="dialog"]').boundingBox();assert(b.width<=296);assert(b.height<=456);
 }finally{await page.close();}
});

async function mountListTableFixture(page) {
 return page.evaluate(() => {
  const editor = document.querySelector('.protyle-wysiwyg');
  const item = (id, text, extra = '') =>
   `<div class="li" data-type="NodeListItem" data-node-id="${id}">
     <div class="protyle-action" draggable="true" aria-label="列表拖柄"></div>
     <div class="p" data-type="NodeParagraph" data-node-id="${id}-paragraph">
       <div contenteditable="true">${text}</div>
     </div>${extra}
    </div>`;
  const nested = (id, items) => `<div class="list" data-type="NodeList" data-node-id="${id}" data-subtype="u">${items}</div>`;
  const list = (id, property = '') =>
   `<div class="list" id="${id}" data-type="NodeList" data-node-id="${id}" data-subtype="u" ${property}>
     ${item(id+'-head','阶段', nested(id+'-header-list',item(id+'-header-cell','状态')))}
     ${item(id+'-row','准备', nested(id+'-nested',item(id+'-nested-a','待处理')+item(id+'-nested-b','完成')))}
     ${item(id+'-tail','复核')}
    </div>`;
  editor.insertAdjacentHTML('afterbegin', list('converted-list','custom-f="bg"') + list('unconverted-list')
   + '<div id="list-table-html-frame" data-type="NodeHTMLBlock">HTML</div>');
 });
}

test('C102: independent list-table style and default full-width switch share the preview and save lifecycle', async () => {
 const {page,writes} = await fixture({mvOptionContentStyle:{version:1,table:'simple',tableWidth:'auto'}});
 try {
  await mountListTableFixture(page);
  const root = page.locator('html');
  const list = page.locator('#converted-list');
  await open(page, '块级样式');
  const group = page.getByRole('group',{name:'列表转表格',exact:true});
  const style = group.getByRole('combobox',{name:'列表转表格样式'});
  const fullWidth = group.getByRole('switch',{name:'宽度 100%'});
  const sample = group.getByLabel('列表转表格样式示例');
  assert.deepEqual(await style.locator('option').allTextContents(),Object.values(contentStyleOptions.table.values));
  assert.equal(await style.inputValue(),'theme');
  assert(await fullWidth.isChecked());
  assert.equal(normalizeContentStyle({listTable:'invalid',listTableFullWidth:'false'}).listTable,'theme');
  assert.equal(normalizeContentStyle({listTable:'invalid',listTableFullWidth:'false'}).listTableFullWidth,true);
  const wide = (await list.boundingBox()).width;
  const previewWide = (await sample.boundingBox()).width;

  await style.selectOption('three-line');
  await fullWidth.uncheck();
  assert((await list.boundingBox()).width < wide);
  assert((await sample.boundingBox()).width < previewWide);
  assert.equal(await root.getAttribute('data-mv-content-list-table-full-width'),'false');
  await style.selectOption('book');
  assert.equal(await fullWidth.isChecked(),false);
  assert.equal(await root.getAttribute('data-mv-content-table'),'simple');
  assert.equal(await root.getAttribute('data-mv-content-table-width'),'auto');
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await root.getAttribute('data-mv-content-list-table'),'theme');
  assert.equal((await list.boundingBox()).width,wide);
  assert.equal(writes.length,0);

  await open(page, '块级样式');
  await style.selectOption('contrast');
  await fullWidth.uncheck();
  await page.getByRole('button',{name:'保存',exact:true}).click();
  await page.getByRole('dialog',{name:'内容样式设置'}).waitFor({state:'detached'});
  const saved = writes.at(-1).mvOptionContentStyle;
  assert.equal(saved.listTable,'contrast');
  assert.equal(saved.listTableFullWidth,false);
  assert.equal(saved.table,'simple');
  await page.evaluate(config => localStorage.setItem('content-test-config',JSON.stringify(config)),writes.at(-1));
  await page.reload();
  await page.waitForFunction(()=>window.ready);
  await open(page,'块级样式');
  assert.equal(await style.inputValue(),'contrast');
  assert.equal(await fullWidth.isChecked(),false);
  await page.getByRole('button',{name:'恢复默认',exact:true}).click();
  assert.equal(await style.inputValue(),'theme');
  assert(await fullWidth.isChecked());
  await page.getByRole('button',{name:'取消',exact:true}).click();
  await page.evaluate(()=>window.content.destroy());
  assert.equal(await root.getAttribute('data-mv-content-list-table'),null);
  assert.equal(await root.getAttribute('data-mv-content-list-table-full-width'),null);
 } finally { await page.close(); }
});

test('C102: six presets style converted lists in both modes while preserving the HTML frame and list nodes', async () => {
 const {page} = await fixture();
 try {
  await mountListTableFixture(page);
  // SiYuan rounds editor blocks independently of the list-table frame.
  await page.addStyleTag({content:'.protyle-wysiwyg [data-node-id] { border-radius: 6px; }'});
  await open(page,'块级样式');
  const style = page.getByRole('combobox',{name:'列表转表格样式'});
  const originalList = page.locator('#unconverted-list');
  for (const mode of ['light','dark']) {
   await page.locator('html').evaluate((el,value)=>el.dataset.themeMode=value,mode);
   for (const palette of await page.evaluate(()=>options.map(option=>option.id))) {
    await page.evaluate(id=>controller.select(options.find(option=>option.id===id),false),palette);
    const original = await originalList.evaluate(el=>({display:getComputedStyle(el).display,border:getComputedStyle(el).borderTopWidth}));
    const paints = {};
    for (const preset of Object.keys(contentStyleOptions.table.values)) {
     await style.selectOption(preset);
     const paint = await page.evaluate(() => {
      const list = document.getElementById('converted-list');
      const css = el => getComputedStyle(el);
      const frame = el => [css(el).borderTopColor,css(el).borderTopWidth,css(el).borderBottomColor,css(el).borderBottomWidth];
      const dividerCorners = (el, selector, width) => [...el.querySelectorAll(selector)]
       .map(node=>css(node))
       .filter(style=>parseFloat(style[width])>0)
       .map(style=>style.borderRadius);
      const dividers = el => [
       dividerCorners(el,'.li + .li, :scope > .li:nth-child(2 of .li)','borderBlockStartWidth'),
       dividerCorners(el,'.li > :is([data-node-id], [data-type]) ~ :is(.p, .list)','borderInlineStartWidth'),
      ];
      const header = list.firstElementChild;
      const body = list.children[1];
      const last = list.children[2];
      const preview = document.querySelector('.mv-list-table-settings__sample > .list');
      return {
       frame:frame(list),htmlFrame:frame(document.getElementById('list-table-html-frame')),previewFrame:frame(preview),
       outerCorners:[css(list).borderRadius,css(preview).borderRadius],
       themeCorner:css(list).getPropertyValue('--m-v-r-b'),
       dividers:dividers(list),previewDividers:dividers(preview),
       sides:[css(list).borderLeftWidth,css(list).borderRightWidth],
       header:css(header).backgroundColor,previewHeader:css(preview.firstElementChild).backgroundColor,
       headerInk:css(header.querySelector('[contenteditable]')).color,
       rowRule:css(body).borderTopWidth,lastRule:css(last).borderTopWidth,cellRule:css(body.querySelector('.list')).borderInlineStartWidth,
       stripe:css(last).backgroundColor,body:css(body).backgroundColor,font:css(body.querySelector('[contenteditable]')).fontFamily,
       surface:css(document.querySelector('.mv-content-settings')).backgroundColor,
       nativeTableRule:css(document.querySelector('.protyle-wysiwyg table th')).borderTopWidth,
      };
     });
     const label = `${palette}/${mode}/${preset}`;
     assert.deepEqual(paint.frame,paint.htmlFrame,label);
     assert.deepEqual(paint.previewFrame,paint.frame,label);
     assert.equal(paint.outerCorners[0],paint.outerCorners[1],label);
     assert.equal(parseFloat(paint.outerCorners[0]),parseFloat(paint.themeCorner),label);
     if (['book','simple','contrast','three-line'].includes(preset)) {
      for (const [horizontal,vertical] of [paint.dividers,paint.previewDividers]) {
       assert(horizontal.length>0,label);
       assert.equal(vertical.length>0,preset!=='three-line',label);
       assert([...horizontal,...vertical].every(radius=>radius==='0px'),`${label}: ${horizontal} / ${vertical}`);
      }
     }
     assert.deepEqual(paint.sides,['0px','0px'],label);
     assert.equal(paint.header,paint.previewHeader,label);
     assert(headerContrast(paint.headerInk,paint.header,paint.surface)>=4.5,label);
     assert.deepEqual(await originalList.evaluate(el=>({display:getComputedStyle(el).display,border:getComputedStyle(el).borderTopWidth})),original,label);
     paints[preset] = paint;
    }
    assert.equal(paints.theme.header,'rgba(0, 0, 0, 0)');
    assert.deepEqual([paints.theme.rowRule,paints.theme.lastRule,paints.theme.cellRule],['0px','0px','0px']);
    assert.equal(paints.book.rowRule,'2px');
    assert.notEqual(paints.book.font,paints.simple.font);
    assert.equal(paints.simple.cellRule,'1px');
    assert.notEqual(paints.modern.stripe,paints.modern.body);
    assert.notEqual(paints.flat.stripe,paints.flat.body);
    assert.notEqual(paints.modern.header,paints.flat.header);
    assert.notEqual(paints.contrast.header,paints.simple.header);
    assert.deepEqual([paints['three-line'].rowRule,paints['three-line'].lastRule,paints['three-line'].cellRule],['1px','0px','0px']);
    assert.equal(new Set(Object.values(paints).map(paint=>paint.nativeTableRule)).size,1);
   }
  }
  await page.getByRole('button',{name:'取消',exact:true}).click();
  const list = page.locator('#converted-list');
  const nested = list.locator('[data-node-id="converted-list-nested-a"] [contenteditable]');
  await nested.fill('编辑后的内容');
  assert.equal(await nested.innerText(),'编辑后的内容');
  assert.equal(await list.locator('.protyle-action').first().getAttribute('draggable'),'true');
  await originalList.evaluate(el=>el.setAttribute('custom-f','bg'));
  assert.equal(await originalList.evaluate(el=>getComputedStyle(el).display),'grid');
  await page.locator('.protyle').evaluate(el=>el.style.width='230px');
  const narrow = await list.evaluate(el=>({
   width:el.getBoundingClientRect().width,max:el.parentElement.clientWidth,scroll:getComputedStyle(el).overflowX,
  }));
  assert(narrow.width <= narrow.max);
  assert.equal(narrow.scroll,'auto');
 } finally { await page.close(); }
});

async function mountHoverFixture(page, {layout = 'attribute-card', paragraphOnly = false} = {}) {
 await page.evaluate(({layout, paragraphOnly}) => {
  const editor = document.createElement('div');
  editor.className = 'protyle hover-fixture';
  editor.style.cssText = 'position:fixed;inset:80px auto auto 50px;width:560px;height:310px;z-index:100;';
  const attributes = {
   'attribute-card': 'data-type="NodeBlockquote" custom-f="card"',
   'vlook-card': 'class="bq" data-type="NodeBlockquote" data-mv-vlook-link-card="summary"',
   'native-columns': 'class="sb" data-sb-layout="row" data-type="NodeSuperBlock"',
   'quote-columns': 'class="bq" data-type="NodeBlockquote"',
   'list-columns': 'class="li" data-type="NodeListItem"',
  };
  const column = (suffix, left) =>
   `<div data-hover-source data-node-id="card-${suffix}" ${attributes[layout]} style="left:${left}px;top:14px">
     <div data-node-id="paragraph-${suffix}" data-type="NodeParagraph">Paragraph ${suffix}</div>
    </div>`;
  const columns = column('a', 70) + column('b', 260);
  const markup = {
   'attribute-card': columns,
   'vlook-card': columns,
   'native-columns': `<div class="sb" data-node-id="native-columns" data-sb-layout="col">${columns}</div>`,
   'quote-columns': `<div class="hr"></div>${columns}`,
   'list-columns': `<div class="hr"></div><div class="list" data-subtype="u">${columns}</div>`,
  };
  editor.innerHTML = `
   <style>
    .hover-fixture > .protyle-wysiwyg { position:relative; height:100%; background:white; }
    .hover-fixture [data-hover-source] { position:absolute; width:176px; height:34px; }
    .hover-fixture > .protyle-gutters {
     position:absolute; display:flex; width:44px; height:34px; z-index:2; padding:0; margin:0;
    }
    .hover-fixture > .protyle-gutters.fn__none { display:none; }
    .hover-fixture > .protyle-gutters > button { flex:1; min-width:0; padding:0; }
   </style>
   <div class="protyle-wysiwyg">
    ${markup[layout]}
    <div class="av" data-node-id="table" data-av-type="table"><div class="av__body">
     <div data-hover-source class="av__row" data-id="row-a" style="left:87px;top:90px">Row A</div>
     <div data-hover-source class="av__row" data-id="row-b" style="left:87px;top:124px">Row B</div>
    </div></div>
    <div data-hover-source data-node-id="ordinary" style="left:70px;top:205px">Ordinary paragraph</div>
   </div>
   <div class="protyle-gutters fn__none"></div>`;
  document.body.append(editor);
  const gutter = editor.querySelector('.protyle-gutters');
  // Model the host's routing when the mouse enters the source, the native gutter or the gap.
  editor.addEventListener('mouseover', e => {
   if (gutter.contains(e.target)) return;
   const source = e.target.closest('[data-hover-source]');
   if (!source) {
    gutter.classList.add('fn__none');
    return;
   }
   const {left, top} = source.getBoundingClientRect();
   const editorRect = editor.getBoundingClientRect();
   const gap = source.dataset.id ? 17 : 14;
   gutter.style.left = `${left - editorRect.left - 44 - gap}px`;
   gutter.style.top = `${top - editorRect.top}px`;
   if (source.dataset.id) {
    const rowId = source.dataset.id;
    gutter.innerHTML = `<button data-type="NodeAttributeViewRow" data-node-id="table" data-row-id="${rowId}">+</button>
     <button data-type="NodeAttributeViewRowMenu" data-node-id="table" data-row-id="${rowId}">row</button>`;
   } else if (source.dataset.nodeId !== 'ordinary') {
    const paragraph = `<button data-type="NodeParagraph" data-node-id="${source.firstElementChild.dataset.nodeId}">para</button>`;
    if (layout === 'list-columns') {
     gutter.innerHTML = `<button data-type="NodeListItem" data-node-id="${source.dataset.nodeId}">item</button>`;
    } else {
     gutter.innerHTML = paragraphOnly ? paragraph
      : `<button data-type="NodeBlockquote" data-node-id="${source.dataset.nodeId}">card</button>${paragraph}`;
    }
   } else {
    gutter.innerHTML = '<button data-type="NodeParagraph" data-node-id="ordinary">para</button>';
   }
   gutter.classList.remove('fn__none');
  });
  gutter.addEventListener('contextmenu', e => {
   const button = e.target.closest('button');
   if (button) gutter.dataset.menuTarget = button.dataset.rowId ?? button.dataset.nodeId;
   e.preventDefault();
  });
 }, {layout, paragraphOnly});
 return page.locator('.hover-fixture > .protyle-gutters');
}

async function reachGutter(page, source, icon) {
 const box = await source.boundingBox();
 const y = box.y + 17;
 await page.mouse.move(box.x + 16, y);
 const button = await icon.boundingBox();
 assert(button, 'the native button appeared');
 const gapX = (button.x + button.width + box.x) / 2;
 await page.mouse.move(gapX, y, {steps: 9});
 assert(await page.evaluate(({x,y}) => document.elementFromPoint(x,y).matches('.protyle-gutters'), {x:gapX,y}),
  'the path across the gap belongs to the active gutter');
 assert(await icon.isVisible(), 'the original native target stays visible in the gap');
 await page.mouse.move(button.x + button.width / 2, y, {steps: 6});
 await page.mouse.click(button.x + button.width / 2, y, {button:'right'});
}

test('MV-BUG-0063: card gutter reaches the right block across a column gap',async()=>{
 const {page} = await fixture();
 try {
  const gutter = await mountHoverFixture(page);
  for (const suffix of ['b','a']) {
   await reachGutter(page, page.locator(`.hover-fixture [data-node-id="card-${suffix}"]`),
    gutter.locator(`[data-node-id="paragraph-${suffix}"]`));
   assert.equal(await gutter.getAttribute('data-menu-target'), `paragraph-${suffix}`);
  }
  await page.locator('.hover-fixture [data-node-id="ordinary"]').hover();
  assert.equal(await gutter.getAttribute('data-mv-gutter-bridge'), null);
  await gutter.locator('[data-node-id="ordinary"]').click({button:'right'});
  assert.equal(await gutter.getAttribute('data-menu-target'), 'ordinary');
 } finally { await page.close(); }
});

test('MV-BUG-0063: database gutter keeps each row handle and clears on scroll and unload',async()=>{
 const {page} = await fixture();
 try {
  const gutter = await mountHoverFixture(page);
  for (const id of ['row-b','row-a']) {
   await reachGutter(page, page.locator(`.hover-fixture [data-id="${id}"]`),
    gutter.locator(`[data-type="NodeAttributeViewRowMenu"][data-row-id="${id}"]`));
   assert.equal(await gutter.getAttribute('data-menu-target'), id);
  }
  await gutter.evaluate(el => el.previousElementSibling.dispatchEvent(new Event('scroll')));
  assert.equal(await gutter.getAttribute('data-mv-gutter-bridge'), null);
  await page.locator('.hover-fixture [data-id="row-b"]').hover();
  assert.equal(await gutter.getAttribute('data-mv-gutter-bridge'), 'right');
  await page.evaluate(() => window.content.destroy());
  assert.equal(await gutter.getAttribute('data-mv-gutter-bridge'), null);
  assert.equal(await gutter.evaluate(el => el.style.getPropertyValue('--mv-gutter-bridge-width')), '');
  await page.locator('.hover-fixture [data-id="row-a"]').hover();
  assert.equal(await gutter.getAttribute('data-mv-gutter-bridge'), null);
 } finally { await page.close(); }
});

for (const layout of ['attribute-card', 'vlook-card', 'native-columns', 'quote-columns', 'list-columns']) {
 test(`MV-BUG-0063: ${layout} follows the native block mark without an outer container mark`, async () => {
  const {page} = await fixture();
  try {
   const gutter = await mountHoverFixture(page, {layout, paragraphOnly:true});
   const column = page.locator('.hover-fixture [data-hover-source][data-node-id="card-b"]');
   const expected = layout === 'list-columns' ? 'card-b' : 'paragraph-b';
   await reachGutter(page, column, gutter.locator(`[data-node-id="${expected}"]`));
   assert.equal(await gutter.getAttribute('data-menu-target'), expected);

   // A host update to a different column should immediately release the current gap.
   await gutter.evaluate((element, id) => {
    element.innerHTML = `<button data-type="NodeParagraph" data-node-id="${id}">other</button>`;
   }, 'paragraph-a');
   assert.equal(await gutter.getAttribute('data-mv-gutter-bridge'), null);
  } finally { await page.close(); }
 });
}
