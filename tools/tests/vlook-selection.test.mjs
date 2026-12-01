import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = fileURLToPath(new URL('../../', import.meta.url));
let server, browser, origin;
before(async () => {
  server = createServer(async (req, res) => {
    if (req.url === '/') { res.end('<!doctype html><body></body>'); return; }
    try {
      const file = resolve(root, '.' + new URL(req.url, 'http://fixture').pathname);
      if (!file.startsWith(root + sep) && !file.startsWith(root)) throw Error('Outside fixture');
      res.setHeader('Content-Type', extname(file) === '.js' ? 'text/javascript' : 'text/plain');
      res.end(await readFile(file));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch({headless: true, channel: 'msedge'});
});
after(async () => { await browser?.close(); await new Promise(ok => server?.close(ok)); });
async function fixture(run) {
  const page = await browser.newPage();
  try {
    await page.goto(origin);
    await page.evaluate(async () => {
      window.theme = {languageMode: 'zh_CN'};
      window.plugin = await import('/script/theme-vlook-plugin.js');
      window.item = new plugin.VlookItemBase();
      item.mdtype1 = 'em'; item.mdtype2 = 'code';
      item.enableColor1 = true;
    });
    return await page.evaluate(run);
  } finally { await page.close(); }
}
test('MV-BUG-0060/C99: editor toolbar follows host mounts and replacements without selection scans', async () => {
  const result = await fixture(async () => {
    const {mountEditorToolbarButtons} = await import('/script/theme-load-tooltipbutton.js');
    const owner = {eventTarget: new EventTarget()};
    plugin.VLookPluginEnter.items = [{name: 'wz-label', tooltip: {isShow: true, title: 'Badge', icon: ''}}];
    document.body.innerHTML = '<div class="protyle"><div class="protyle-toolbar"><button>Host</button></div></div>';
    const first = document.querySelector('.protyle-toolbar');
    const query = document.querySelectorAll;
    let scans = 0;
    document.querySelectorAll = function(selector) {
      if (selector === '.protyle-toolbar') scans++;
      return query.call(this, selector);
    };
    const buttons = toolbar => toolbar.querySelectorAll('[data-type="wz-label"]').length;
    try {
      mountEditorToolbarButtons(owner);
      for (let index = 0; index < 20; index++) document.dispatchEvent(new Event('selectionchange'));
      const second = first.parentElement.cloneNode(false);
      second.innerHTML = '<div class="protyle-toolbar"><button>Second host</button></div>';
      document.body.append(second);
      await Promise.resolve();
      const added = buttons(second.firstElementChild);
      first.innerHTML = '<button>Rebuilt</button>';
      await Promise.resolve();
      const rebuilt = buttons(first);
      second.remove();
      await Promise.resolve();
      const detached = buttons(second.firstElementChild);
      owner.eventTarget.dispatchEvent(new Event('destroy'));
      return {scans, added, rebuilt, detached, destroyed: buttons(first), host: first.textContent};
    } finally {
      document.querySelectorAll = query;
      owner.destroyEditorToolbarButtons?.();
    }
  });
  assert.deepEqual(result, {scans: 1, added: 1, rebuilt: 1, detached: 0, destroyed: 0, host: 'Rebuilt'});
});

test('MV-BUG-0048: all inline predicates reject non-elements', async () => {
  assert.equal(await fixture(() => {
    const nodes = [null, undefined, document.createTextNode('x'), document.createComment('x'), document, document.createDocumentFragment()];
    const methods = ['getVlookSelectedSpanList', 'isEmSub', 'isWithP1Type1', 'isWithP1Type2', 'isMdType1', 'isMdType2', 'isMdType1AndType2'];
    return nodes.every(node => methods.every(method => item[method](node) === null));
  }), true);
});

test('MV-BUG-0052/C96: legacy badges preserve native image controls in Markdown cards',async()=>{
 const result=await fixture(async()=>{
  window.siyuan={config:{system:{workspaceDir:'D:/fixture'}}};
  const {CodeLabelParse}=await import('/script/vlook13/codelabel-parse.js');
  const {config}=await import('/script/vlook13/b320config.js');
  document.body.innerHTML='<div class="protyle-wysiwyg"><div class="bq" data-node-id="20261126110000-abcdefg">'
   + '<div class="p" data-node-id="20261126110001-abcdefg"><div contenteditable="true"><span id="card-image" class="img" data-type="img">'
   + '<span class="protyle-image-container"><img src="/pic/icon.svg#icon2x"></span>'
   + '<span class="protyle-icons"><svg><use href="#iconImage"></use><use href="#iconMore"></use></svg></span>'
   + '</span></div></div><div class="p" data-node-id="20261126110002-abcdefg"><div contenteditable="true">'
   + '<span id="legacy-code" data-type="em code">#旧徽章#</span></div></div></div></div>';
  const image=document.querySelector('#card-image');
  const before=image.outerHTML;
  new CodeLabelParse(config.theme.codelabel.ptype.find(item=>item.typeid==='wz'),document).render();
  return [image.outerHTML===before,document.querySelector('#legacy-code').classList.contains('custom-codelabel-wz')];
 });
 assert.deepEqual(result,[true,true]);
});
test('MV-BUG-0048: menu selection scanning tolerates comments on either side', async () => {
  assert.deepEqual(await fixture(() => {
    document.body.innerHTML = '<p><!--before--><span data-type="em">name</span><!--after--></p>';
    const span = document.querySelector('span');
    window.getSelection().selectAllChildren(span);
    plugin.VLookPluginEnter.items = [item];
    plugin.VLookPluginEnter.MenuShow({target: span});
    return [item.getBlockSelected({target: span}), item.getVlookSelectedSpanList(span)];
  }), [null, null]);
});
test('MV-BUG-0048: valid badges and zero-width sibling traversal still work; ordinary text remains a boundary', async () => {
  assert.deepEqual(await fixture(() => {
    const result = [];
    for (const separator of ['', '\u200b', 'plain text', '<!--boundary-->']) {
      document.body.innerHTML = `<p><span data-type="em">name</span>${separator}<span data-type="em code">value</span></p>`;
      const [name, value] = document.querySelectorAll('span');
      result.push(item.getVlookSelectedSpanList(name)?.length ?? 0);
      result.push(item.isMdType1AndType2(value) === value);
    }
    const color = document.createElement('span'); color.setAttribute('data-type', 'sub em');
    result.push(item.isEmSub(color) === color, color.getAttribute('data-type'));
    return result;
  }), [2, true, 2, true, 0, true, 0, true, true, 'em sub']);
});

async function manualFixture(run) {
 const page=await browser.newPage();
 try{
  await page.goto(origin);
  await page.evaluate(async()=>{
   window.theme={languageMode:'zh_CN',eventTarget:new EventTarget()};
   window.plugin=await import('/script/theme-vlook-plugin.js');
   document.body.innerHTML=`<button id="outside">outside</button><div class="protyle-wysiwyg"><div data-node-id="20261113101010-abcdefg"><div contenteditable="true"><span id="name" data-type="em">name</span><span id="value" data-type="em code">value</span>\u2060<span id="color" data-type="em sub">Gn</span> text <span id="other" data-type="em code">other</span><span id="other-color" data-type="em sub">Bu</span></div></div><div data-node-id="20261113101011-abcdefg"><div contenteditable="true"><span id="solo" data-type="em sub">Rd</span></div></div><div class="av" data-node-id="20261113101012-abcdefg"><div contenteditable="true"><span data-type="em code">av</span><span id="av-color" data-type="em sub">Gn</span></div></div></div>`;
   const {mv}=await import('/script/mv-util.js');window.writes=[];window.fail=false;
   mv.UpdateBlockByDom_API=async(id,html)=>{if(window.fail)throw Error('write failed');writes.push({id,html});return id;};
   plugin.VLookPluginEnter.items=[];plugin.VLookPluginEnter.Init();
   window.pause=()=>new Promise(ok=>setTimeout(ok,20));
   window.focusColor=(id='color')=>{const color=document.getElementById(id);color.parentElement.focus();getSelection().collapse(color.firstChild,color.textContent.length);document.dispatchEvent(new Event('selectionchange'));};
   window.editColor=async(value,id='color')=>{focusColor(id);const color=document.getElementById(id);color.parentElement.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText'}));color.textContent=value;getSelection().collapse(color.firstChild,value.length);color.parentElement.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));await pause();};
   window.leaveColor=async()=>{document.getElementById('outside').focus();document.dispatchEvent(new Event('selectionchange'));await pause();};
  });
  return await page.evaluate(run);
 }finally{await page.close();}
}
test('MV-BUG-0056/C72: manual color text waits for leaving the badge then uses the menu mapping and persists once',async()=>{
 const result=await manualFixture(async()=>{
  await editColor('\u2060rd');const during={style:document.getElementById('name').style.cssText,writes:writes.length};
  const value=document.getElementById('value');getSelection().collapse(value.firstChild,1);document.dispatchEvent(new Event('selectionchange'));await pause();const inside=writes.length;
  await leaveColor();const after={name:document.getElementById('name').style.cssText,text:document.getElementById('color').textContent,writes:[...writes],other:document.getElementById('other').style.cssText};
  await leaveColor();return {during,inside,after,repeat:writes.length};
 });
 assert.deepEqual(result.during,{style:'',writes:0});assert.equal(result.inside,0);assert.equal(result.after.writes.length,1);assert.equal(result.repeat,1);
 assert(result.after.name.includes('--m-ac-rd'));assert.equal(result.after.text,'\u2060rd');assert.equal(result.after.other,'');assert(result.after.writes[0].html.includes('--m-ac-rd'));
});
test('MV-BUG-0056/C72: unchanged codes do not write; invalid codes reset while emphasis, isolated codes and database boundaries survive',async()=>{
 const result=await manualFixture(async()=>{
  for(const value of ['Gn','R','bad']){await editColor(value);await leaveColor();}
  const unchanged=writes.length;
  await editColor('bu!');await leaveColor();const emphasis={style:document.getElementById('name').style.cssText,writes:writes.length};
  await editColor('Rd','solo');await leaveColor();await editColor('Rd','av-color');await leaveColor();
  return {unchanged,emphasis,final:writes.length,solo:document.getElementById('solo').textContent};
 });
 assert.equal(result.unchanged,2);assert.equal(result.emphasis.writes,3);assert(result.emphasis.style.includes('--m-ac-bu'));assert.equal(result.final,3);assert.equal(result.solo,'Rd');
});
test('MV-BUG-0056/C72: composition defers commit; failed saves retry only after re-entry; unload drops pending work',async()=>{
 const result=await manualFixture(async()=>{
  document.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));await editColor('Rd');await leaveColor();const composing=writes.length;
  document.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));await pause();const ended=writes.length;
  window.fail=true;await editColor('Bu');await leaveColor();const failed=writes.length;window.fail=false;await leaveColor();const noLoop=writes.length;
  focusColor();await pause();await leaveColor();const retried=writes.length;
  await editColor('Gn');theme.eventTarget.dispatchEvent(new Event('destroy'));await leaveColor();return {composing,ended,failed,noLoop,retried,unloaded:writes.length};
 });
 assert.deepEqual(result,{composing:0,ended:1,failed:1,noLoop:1,retried:2,unloaded:2});
});

test('MV-BUG-0056/C72: edits made during a pending save remain dirty and commit the newest code on the next leave',async()=>{
 const result=await manualFixture(async()=>{
  const {mv}=await import('/script/mv-util.js');let release;let first=true;
  mv.UpdateBlockByDom_API=async(id,html)=>{writes.push({id,html});if(first){first=false;await new Promise(ok=>release=ok);}return id;};
  await editColor('Rd');await leaveColor();await editColor('Bu');const pending=writes.length;release();await pause();const stillEditing=writes.length;
  await leaveColor();const final=writes.length;
  await editColor('Gn');document.getElementById('color').remove();await leaveColor();return {pending,stillEditing,final,removed:writes.length,style:document.getElementById('name').style.cssText,html:writes.at(-1).html};
 });
 assert.equal(result.pending,1);assert.equal(result.stillEditing,1);assert.equal(result.final,2);assert.equal(result.removed,3);assert.equal(result.style,'');assert(!result.html.includes('--m-ac-bu'));
});

test('MV-BUG-0056/C72: invalid or empty manual codes restore CSS defaults on leave while preserving unrelated formatting',async()=>{
 const result=await manualFixture(async()=>{
  const name=document.getElementById('name'),value=document.getElementById('value');
  name.style.fontWeight='700';value.style.borderBottom='1px solid red';
  const defaults={name:name.style.cssText,value:value.style.cssText};
  await editColor('Rd');await leaveColor();const colored=name.style.cssText;
  await editColor('not-a-color');const during=name.style.cssText;await leaveColor();
  const invalid={name:name.style.cssText,value:value.style.cssText,text:document.getElementById('color').textContent};
  await editColor('Bu!');await leaveColor();await editColor('');await leaveColor();
  return {defaults,colored,during,invalid,empty:{name:name.style.cssText,value:value.style.cssText,text:document.getElementById('color').textContent},writes:writes.length};
 });
 assert.equal(result.during,result.colored);assert.equal(result.invalid.name,result.defaults.name);assert.equal(result.invalid.value,result.defaults.value);assert.equal(result.invalid.text,'not-a-color');
 assert.equal(result.empty.name,result.defaults.name);assert.equal(result.empty.value,result.defaults.value);assert.equal(result.empty.text,'');assert.equal(result.writes,4);
});
test('MV-BUG-0056/C72: deleting the entire code node restores only its surviving badge after leaving',async()=>{
 const result=await manualFixture(async()=>{
  await editColor('Rd!');await leaveColor();focusColor();
  const color=document.getElementById('color'),editable=color.parentElement;
  const range=document.createRange();range.selectNode(color);getSelection().removeAllRanges();getSelection().addRange(range);
  editable.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'deleteContentBackward'}));
  color.remove();getSelection().collapse(document.getElementById('value').firstChild,1);
  editable.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'deleteContentBackward'}));await pause();
  const during=document.getElementById('name').style.cssText;await leaveColor();
  return {during,after:document.getElementById('name').style.cssText,value:document.getElementById('value').style.cssText,other:document.getElementById('other').style.cssText,html:writes.at(-1).html,writes:writes.length};
 });
 assert(result.during.includes('--m-ac-rd'));assert.equal(result.after,'');assert.equal(result.value,'');assert.equal(result.other,'');assert.equal(result.writes,2);assert(!result.html.includes('id="color"'));
});

test('MV-BUG-0048/C73: all eight badge shapes share one parser and barriers cannot be crossed',async()=>{
 const result=await fixture(async()=>{
  const {parseVlookColorGroups}=await import('/script/badge-groups.js');
  const results=[];
  for(const head of [false,true])for(const tail of [false,true])for(const color of [false,true]){
   document.body.innerHTML=`<p>${head?'<span data-type="em">head</span>':''}<span data-type="em code">core</span>${tail?'<span data-type="em">tail</span>':''}${color?'<span data-type="sub em">Rd</span>':''}</p>`;
   const group=parseVlookColorGroups(document.querySelector('p'))[0];
   results.push(group.members.length===1+Number(head)+Number(tail)+Number(color) && group.members.every(node=>item.getVlookSelectedSpanList(node)?.map(s=>s.dom).every((dom,i)=>dom===group.members[i])));
  }
  for(const barrier of [' ','ordinary text','\t','\n','&nbsp;','　','<!--boundary-->','<br>']){
   document.body.innerHTML=`<p><span data-type="em code">first</span>${barrier}<span data-type="em">italic</span>${barrier}<span data-type="em code">second</span>${barrier}<span data-type="em sub">Rd</span></p>`;
   const groups=parseVlookColorGroups(document.querySelector('p')).filter(group=>group.kind==='badge');
   results.push(groups.length===2&&groups.every(g=>g.members.length===1)&&item.getVlookSelectedSpanList(document.querySelector('[data-type="em"]'))===null);
  }
  for(const boundary of ['','\u200b','\u200c\u200d\u2060\ufeff']){
   document.body.innerHTML=`<p><span data-type="em">head</span>${boundary}<span data-type="code em">core</span>${boundary}<span data-type="em">tail</span>${boundary}<span data-type="em sub">Rd</span></p>`;
   results.push(parseVlookColorGroups(document.querySelector('p'))[0].members.length===4);
  }
  document.body.innerHTML='<p><span data-type="em code">a</span><span data-type="em">tail</span><span data-type="em code">b</span></p>';
  const adjacent=parseVlookColorGroups(document.querySelector('p'));results.push(adjacent.length===2&&adjacent[0].members.length===2&&adjacent[1].members.length===1);
  document.body.innerHTML='<p><span data-type="em text">head</span><span data-type="text code em">code</span></p>';results.push(parseVlookColorGroups(document.querySelector('p'))[0].members.length===2);
  document.body.innerHTML='<p><span data-type="em code chked">special</span><span data-type="em">ordinary</span></p>';
  const [checkbox]=parseVlookColorGroups(document.querySelector('p'));
  results.push(checkbox.kind==='checkbox' && checkbox.members.length===1 && item.getVlookSelectedSpanList(checkbox.code)===null);
  return results;
 });
 assert(result.every(Boolean),JSON.stringify(result));
});

test('MV-BUG-0056/C74: first appended color is discovered after asynchronous native conversion with the caret outside its span',async()=>{
 const result=await manualFixture(async()=>{
  const old=document.getElementById('color'),editable=old.parentElement;old.remove();editable.focus();getSelection().collapse(document.getElementById('value').firstChild,1);
  editable.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText'}));
  editable.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));await pause();
  document.getElementById('value').insertAdjacentHTML('afterend','<span id="fresh-color" data-type="em sub">rd</span>');getSelection().collapse(document.getElementById('value').firstChild,1);document.dispatchEvent(new Event('selectionchange'));await pause();
  const during={style:document.getElementById('name').style.cssText,writes:writes.length};
  await leaveColor();return {during,style:document.getElementById('name').style.cssText,text:document.getElementById('fresh-color').textContent,writes:writes.length,html:writes[0]?.html};
 });
 assert.deepEqual(result.during,{style:'',writes:0});assert(result.style.includes('--m-ac-rd'));assert.equal(result.text,'rd');assert.equal(result.writes,1);assert(result.html.includes('fresh-color'));
});
test('MV-BUG-0056/C74: whole Markdown is converted by a swallowed keydown with no input event and applies on native caret exit',async()=>{
 const result=await manualFixture(async()=>{
  const editable=document.getElementById('value').parentElement;editable.textContent='*`badge`*_~rd~_';editable.focus();getSelection().collapse(editable.firstChild,editable.textContent.length);
  editable.addEventListener('keydown',event=>{event.preventDefault();event.stopPropagation();setTimeout(()=>{
   editable.innerHTML='<span id="complete-code" data-type="em code">badge</span><span id="complete-color" data-type="em sub">rd</span>\u200b';getSelection().collapse(editable.lastChild,1);
  },0);},{once:true});
  editable.dispatchEvent(new KeyboardEvent('keydown',{key:'_',bubbles:true,cancelable:true}));await pause();await pause();
  return {style:document.getElementById('complete-code').style.cssText,text:document.getElementById('complete-color').textContent,writes:writes.length};
 });
 assert(result.style.includes('--m-ac-rd'));assert.equal(result.text,'rd');assert.equal(result.writes,1);
});
test('MV-BUG-0056/C74: native keydown deletion replaces all nodes without input and still resets only the surviving badge',async()=>{
 const result=await manualFixture(async()=>{
  await editColor('Rd');await leaveColor();focusColor();
  const editable=document.getElementById('color').parentElement;
  editable.addEventListener('keydown',event=>{event.preventDefault();event.stopPropagation();
   const clone=editable.cloneNode(true);clone.querySelector('#color').remove();editable.innerHTML=clone.innerHTML;getSelection().collapse(document.getElementById('value').firstChild,1);
  },{once:true});
  editable.dispatchEvent(new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true}));await pause();
  const during=document.getElementById('name').style.cssText;await leaveColor();
  return {during,style:document.getElementById('name').style.cssText,other:document.getElementById('other').style.cssText,writes:writes.length,html:writes.at(-1)?.html};
 });
 assert(result.during.includes('--m-ac-rd'));assert.equal(result.style,'');assert.equal(result.other,'');assert.equal(result.writes,2);assert(!result.html.includes('id="color"'));
});

test('MV-BUG-0056/C74: a paused editing caret keeps its deferred color beyond the native conversion timeout',async()=>{
 const result=await manualFixture(async()=>{
  await editColor('Rd');await new Promise(ok=>setTimeout(ok,5200));
  const during=writes.length;await leaveColor();return {during,writes:writes.length,style:document.getElementById('name').style.cssText};
 });
 assert.equal(result.during,0);assert.equal(result.writes,1);assert(result.style.includes('--m-ac-rd'));
});

test('MV-BUG-0056/C74: completed edits do not recolor later host replacements without a new editing event',async()=>{
 const result=await manualFixture(async()=>{
  await editColor('Rd');await leaveColor();
  const editable=document.getElementById('color').parentElement;
  editable.innerHTML='<span id="replacement" data-type="em code">remote</span><span data-type="em sub">Bu</span>';
  await pause();await pause();return {writes:writes.length,style:document.getElementById('replacement').style.cssText};
 });
 assert.deepEqual(result,{writes:1,style:''});
});

test('MV-BUG-0056/C81: five component types share menu, deferred edits, resets and saved source', async () => {
 const results = await manualFixture(async () => {
  const {VLookPluginEnter: enter} = plugin;
  window.siyuan = {config:{system:{workspaceDir:'fixture'}}};
  const {CodeLabelParse} = await import('/script/vlook13/codelabel-parse.js');
  const {config} = await import('/script/vlook13/b320config.js');
  const {RenderVLook13} = await import('/script/vlook13/codelabel-custom.js');
  const {restoreCodePhoneticSource} = await import('/script/vlook13/phonetic-source.js');
  const pg = config.theme.codelabel.ptype.find(p => p.typeid === 'pg');
  const block = document.getElementById('value').closest('[data-node-id]');
  const editor = block.firstElementChild;
  document.body.insertAdjacentHTML('beforeend', '<div id="commonMenu"><div class="b3-menu__items"></div></div>');
  theme.elements = new Set();
  block.classList.add('protyle-wysiwyg--select');
  block.dataset.type = 'NodeParagraph';
  const {ClickMonitor} = await import('/script/theme-load-menubutton.js');
  ClickMonitor();
  const menu = document.querySelector('.b3-menu__items');
  const results = [];
  for (const [kind, sourceType, value, property] of [
   ['progress','mark strong','120','--theme-wzline-pgbar-nameBgColor'],
   ['steps','mark em','计划 &gt; 完成','--mv-vlook-steps-bg'],
   ['scratch','strong wzCoatHide em','答案','--theme-wzline-coating-nameBgColor'],
   ['sup-phonetic','sup em','yīn','--mv-vlook-phonetic-fg'],
   ['code-phonetic','code','{音&amp;符}(yīn)','--mv-vlook-phonetic-fg'],
  ]) {
   const hint = kind === 'scratch' ? '<span id="hint" data-type="em wzCoatShow">提示</span>\u2060' : '';
   editor.innerHTML = `${hint}<span id="core" data-type="${sourceType}" style="font-weight:600">${value}</span>\u2060`;
   const renderPg = () => { if (kind === 'code-phonetic') new CodeLabelParse(pg, block).render(); };
   renderPg();
   const getCore = () => document.getElementById('core');
   const style = () => getCore().style.getPropertyValue(property);
   const choose = async color => {
    menu.replaceChildren();
    const target = editor.querySelector('rt, #hint') ?? getCore();
    target.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:2}));
    await pause();
    const choices = [...menu.querySelectorAll('button[id="wzselect"]')];
    const button = menu.querySelector(`button[custom-attr-value="${color}"]`);
    if (button) await button.onclick({currentTarget:button});
    return choices.length;
   };
   const firstMenuCount = await choose('Rd');
   const code = getCore().nextElementSibling;
   code.id = 'widget-color';
   const first = {style:style(), text:code.textContent};
   const secondMenuCount = await choose('Bu!');
   const emphasis = {style:style(), text:code.textContent, count:editor.querySelectorAll('[data-type="em sub"]').length};
   const saved = writes.at(-1).html;
   if (kind === 'scratch') {
    focusColor('widget-color');
    getSelection().collapse(document.getElementById('hint').firstChild, 1);
    document.getElementById('outside').click();
    await pause();
    results.push(getCore().getAttribute('data-type').includes('wzCoatHide'));
    document.getElementById('hint').click();
    await pause();
    results.push(getCore().getAttribute('data-type').includes('wzCoatShow'));
   }
   if (kind === 'code-phonetic') {
    getCore().querySelector('rt').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
    results.push(getCore().innerHTML === value && style().includes('--m-ac-bu'));
   }
   const reloaded = new DOMParser().parseFromString(saved, 'text/html').getElementById('core');
   results.push(firstMenuCount === 2 && secondMenuCount === 2, first.style.includes('--m-ac-rd') && first.text === 'Rd');
   results.push(emphasis.style.includes('--m-ac-bu') && emphasis.text === 'Bu!' && emphasis.count === 1);
   results.push(reloaded.innerHTML === value && reloaded.style.getPropertyValue(property) === emphasis.style);
   if (kind === 'code-phonetic') results.push(!saved.includes('<ruby') && !reloaded.classList.contains('vk-pg'));
   renderPg();
   await editColor('gN', 'widget-color');
   results.push(style() === emphasis.style);
   await leaveColor();
   results.push(style().includes('--m-ac-gn') && code.textContent === 'gN');
   await editColor('invalid', 'widget-color');
   await leaveColor();
   results.push(style() === '' && code.textContent === 'invalid' && getCore().style.fontWeight === '600');
   await choose('Rd!');
   focusColor('widget-color');
   editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'deleteContentBackward'}));
   const replacement = editor.cloneNode(true);
   replacement.querySelector('#widget-color').remove();
   if (kind === 'code-phonetic') {
    restoreCodePhoneticSource(replacement.querySelector('#core'), value);
    config.theme.codelabel.render.enable = true;
    RenderVLook13();
   }
   editor.innerHTML = replacement.innerHTML;
   await leaveColor();
   results.push(style() === '' && !document.getElementById('widget-color'));
   if (kind === 'code-phonetic') results.push(getCore().querySelector('rt')?.textContent === 'yīn');
   results.push(enter.ResolveColorGroups(block)[0]?.kind === kind);
  }
  return results;
 });
 assert(results.every(Boolean), JSON.stringify(results));
});

test('MV-BUG-0056/C81: mixed native conversion applies each first code after IME without crossing group boundaries',async()=>{
 const result=await manualFixture(async()=>{
  const editor=document.getElementById('value').parentElement;
  const block=editor.parentElement;
  editor.textContent='composition';editor.focus();getSelection().collapse(editor.firstChild,1);
  editor.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true}));
  editor.innerHTML='<span id="progress" data-type="strong mark">50</span>\u200b<span data-type="em sub">rD</span><span id="steps" data-type="em mark">A &gt; B</span><span data-type="em sub">Bu!</span><span id="sup" data-type="em sup">zhù</span> <span data-type="em sub">Gn</span><span data-type="code">plain</span><span data-type="em sub">Rd</span>';
  await pause();const during=writes.length;
  getSelection().collapse(document.getElementById('sup').firstChild,0);
  editor.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));
  await leaveColor();await pause();
  const colors=[...editor.querySelectorAll('span[id]')].map(node=>node.style.cssText);
  const {resolve, promise}=Promise.withResolvers();
  const {mv}=await import('/script/mv-util.js');
  const write=mv.UpdateBlockByDom_API;
  let failed=0;
  mv.UpdateBlockByDom_API=async(...args)=>{if(failed++===0){resolve();throw Error('fixture');}return write(...args);};
  const tail=editor.querySelector('#progress + span');tail.id='retry';
  await editColor('Gn','retry');await leaveColor();await promise;
  const beforeRetry=writes.length;
  focusColor('retry');await pause();await leaveColor();
  const afterRetry=writes.length;
  await editColor('Bu','retry');theme.eventTarget.dispatchEvent(new Event('destroy'));await leaveColor();
  return {during,colors,beforeRetry,afterRetry,afterDestroy:writes.length,kinds:plugin.VLookPluginEnter.ResolveColorGroups(block).map(g=>[g.kind,g.color?.textContent])};
 });
 assert.equal(result.during,0);
 assert(result.colors[0].includes('--m-ac-rd'));assert(result.colors[1].includes('--m-ac-bu'));assert.equal(result.colors[2],'');
 assert.equal(result.afterRetry,result.beforeRetry+1);assert.equal(result.afterDestroy,result.afterRetry);
 assert.deepEqual(result.kinds,[['progress','Bu'],['steps','Bu!'],['sup-phonetic',undefined]]);
});

test('MV-BUG-0056/C82: checkbox and counter share menu and editing commits and persist their original actions', async () => {
 const result = await manualFixture(async () => {
  const {VLookPluginEnter: enter} = plugin;
  const block = document.getElementById('value').closest('[data-node-id]');
  const editor = block.firstElementChild;
  editor.innerHTML = '<span id="box" data-type="unchk em">[ ]</span>\u2060<span id="label" data-type="code unchk em">Review</span>'
    + '<span id="number" data-type="count em text">+[2]</span><span id="task" data-type="code count em" style="--theme-wzline-count-nameBgcolor:var(--m-ac-pu);font-weight:600">Count</span>'
    + ' / <span id="orphan" data-type="em count">+[9]</span> <!-- hard boundary --><span id="other" data-type="em code count">Separate</span> <span id="not-color" data-type="em sub">Gn</span>'
    + '<span id="mismatched" data-type="em chked">[x]</span><span data-type="em code unchk">Separate checkbox</span>';
  document.body.insertAdjacentHTML('beforeend','<div id="commonMenu"><div class="b3-menu__items"></div></div>');
  theme.elements = new Set();
  const get = id => document.getElementById(id);
  const menu = document.querySelector('#commonMenu .b3-menu__items');
  const choose = async (id, value) => {
   menu.replaceChildren();
   enter.MenuShow({target:get(id),button:2});
   await pause();
   const button = menu.querySelector(`button[custom-attr-value="${value}"]`);
   if (!button) throw Error('Color menu missing for '+id);
   await button.onclick({currentTarget:button});
  };
  const click = id => enter.WzLabelClick({target:get(id)});
  const style = (id, role) => get(id).style.getPropertyValue(role);
  const fg = '--mv-vlook-count-fg', bg = '--mv-vlook-count-bg', accent = '--theme-wzline-chked-nameBgcolor';
  const colors = () => ['number','task'].map(id => [style(id,fg),style(id,bg)]);
  const baseline = writes.length;
  const legacy = style('task','--theme-wzline-count-nameBgcolor');
  await choose('box','Bu!');
  get('label').nextElementSibling.id = 'box-color';
  await choose('number','Rd!');
  get('task').nextElementSibling.id = 'count-color';
  const emphasized = colors();
  const legacyAfterSelect = style('task','--theme-wzline-count-nameBgcolor');
  const board = await enter.ResolveColorGroups(block).map(group => [group.kind,group.members.map(node=>node.id)]);
  await click('box');
  const checked = get('box').textContent;
  await click('box');
  const unchecked = [get('box').textContent,get('box-color').textContent,style('box',accent),style('label',accent)];
  await click('number');
  await click('count-color');
  await click('orphan');
  await click('mismatched');
  const afterClick = [get('number').textContent,get('orphan').textContent,get('mismatched').textContent,get('count-color').textContent];
  await editColor('rD','count-color');
  const during = colors();
  const beforeRegular = writes.length;
  await leaveColor();
  const regular = colors();
  const regularWrites = writes.length-beforeRegular;
  const saved = new DOMParser().parseFromString(writes.at(-1).html,'text/html');
  const reloaded = ['number','task'].map(id => [saved.getElementById(id).style.getPropertyValue(fg),saved.getElementById(id).style.getPropertyValue(bg)]);
  await editColor('invalid','box-color');
  await leaveColor();
  const invalid = [get('box-color').textContent, style('box',accent),style('label',accent)];
  focusColor('count-color');
  editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'deleteContentBackward'}));
  get('count-color').remove();
  await leaveColor();
  return {baseline,legacy,legacyAfterSelect,board,emphasized,checked,unchecked,afterClick,during,regular,regularWrites,reloaded,invalid,reset:colors(),font:get('task').style.fontWeight};
 });
 assert.equal(result.baseline,0);
 assert.equal(result.legacy,'var(--m-ac-pu)');
 assert.equal(result.legacyAfterSelect,'');
 assert.deepEqual(result.board,[['checkbox',['box','label','box-color']],['count',['number','task','count-color']],['count',['other']],['checkbox',['']]]);
 assert.deepEqual(result.emphasized,Array(2).fill(['#fff','var(--m-ac-rd)']));
 assert.equal(result.checked,'[x]');
 assert.deepEqual(result.unchecked,['[ ]','Bu!','var(--m-ac-bu)','var(--m-ac-bu)']);
 assert.deepEqual(result.afterClick,['+[3]','+[9]','[x]','Rd!']);
 assert.deepEqual(result.during,result.emphasized);
 assert.deepEqual(result.regular,Array(2).fill(['var(--m-ac-rd)','']));
 assert.equal(result.regularWrites,1);
 assert.deepEqual(result.reloaded,result.regular);
 assert.deepEqual(result.invalid,['invalid','','']);
 assert.deepEqual(result.reset,Array(2).fill(['','']));
 assert.equal(result.font,'600');
});

test('MV-BUG-0056/C82: first manually entered tails apply after a native block edit', async () => {
 const result = await manualFixture(async () => {
  const editor = document.getElementById('value').parentElement;
  editor.innerHTML = '<span data-type="em count">+[0]</span><span id="task" data-type="em code count">Count</span> / <span data-type="em unchk">[ ]</span><span id="label" data-type="em code unchk">Review</span>';
  editor.focus();
  getSelection().collapse(document.getElementById('task').firstChild,1);
  editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText'}));
  editor.innerHTML = editor.innerHTML.replace('Count</span>','Count</span>\u200b<span id="new-count" data-type="em sub">Rd</span>')
   .replace('Review</span>','Review</span><span data-type="em sub">Bu!</span>');
  getSelection().collapse(document.getElementById('new-count').firstChild,2);
  editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));
  await pause();
  const during = document.getElementById('task').style.getPropertyValue('--mv-vlook-count-fg');
  await leaveColor();
  return {during, counter:document.getElementById('task').style.getPropertyValue('--mv-vlook-count-fg'), checkbox:document.getElementById('label').style.getPropertyValue('--theme-wzline-chked-nameBgcolor'), saved:writes.length};
 });
 assert.deepEqual(result,{during:'',counter:'var(--m-ac-rd)',checkbox:'var(--m-ac-bu)',saved:2});
});

test('MV-BUG-0056/C83: native format menus preserve existing component ownership and ordinary subscripts', async () => {
 const result = await manualFixture(async () => {
  const {VLookPluginEnter: enter} = plugin;
  const block = document.getElementById('value').closest('[data-node-id]');
  block.firstElementChild.innerHTML = [
   '<span id="head" data-type="em">head</span>\u2060<span id="badge" data-type="em code">badge</span><span id="foot" data-type="em">tail</span><span data-type="em sub">Rd</span>',
   '<span id="bold" data-type="text strong">bold</span><span id="ordinary" data-type="em sub">index</span>',
   '<span id="italic" data-type="em">italic</span>\u200b<span id="italic-color" data-type="sub em">Bu</span>',
   '<span id="highlight" data-type="mark">highlight</span><!-- gap --><span id="highlight-gap" data-type="em sub">Rd</span>',
   '<span id="underline" data-type="u">underline</span> <span id="underline-gap" data-type="em sub">Rd</span>',
   '<span id="combo" data-type="strong u">combined</span><span data-type="em sub">Pu</span>',
  ].join(' / ');
  document.querySelector('.av [contenteditable]').innerHTML = '<span id="av-mark" data-type="mark">database</span><span data-type="em sub">Rd</span>';
  document.body.insertAdjacentHTML('beforeend','<div id="commonMenu"><div class="b3-menu__items"></div></div><div data-readonly="true" class="protyle-wysiwyg"><div contenteditable="true"><span id="readonly-mark" data-type="mark">read only</span></div></div>');
  theme.elements = new Set();
  const get = id => document.getElementById(id);
  const menu = document.querySelector('#commonMenu .b3-menu__items');
  const open = async (id, button = 2) => {
   menu.replaceChildren();
   getSelection().selectAllChildren(get('bold'));
   enter.MenuShow({target:get(id),button});
   await pause();
   return menu.querySelector('button[custom-attr-value="Bu!"]');
  };
  const ownership = enter.ResolveColorGroups(block).map(group => [group.kind,group.members.map(node=>node.id)]);
  const excluded = [];
  for (const id of ['ordinary','highlight-gap','underline-gap','combo','av-mark','readonly-mark']) excluded.push(!await open(id));
  excluded.push(!await open('bold',0));
  for (const id of ['bold','italic-color','highlight','underline']) {
   const button = await open(id);
   if (!button) throw Error(`Color menu missing for ${id}`);
   await button.onclick({currentTarget:button});
  }
  const saved = new DOMParser().parseFromString(writes.at(-1).html,'text/html');
  return {ownership,excluded,writes:writes.length,values:['bold','italic','highlight','underline'].map(id=>saved.getElementById(id).nextElementSibling.textContent),ordinary:saved.getElementById('ordinary').textContent,tailCount:saved.querySelectorAll('[data-type~="sub"]').length};
 });
 assert.deepEqual(result.ownership,[
  ['badge',['head','badge','foot','']],['inline-strong',['bold','ordinary']],['inline-em',['italic','italic-color']],
  ['inline-mark',['highlight']],['inline-u',['underline']],
 ]);
 assert(result.excluded.every(Boolean));
 assert.equal(result.writes,4);
 assert.deepEqual(result.values,Array(4).fill('Bu!'));
 assert.equal(result.ordinary,'index');
 assert.equal(result.tailCount,9);
});

test('MV-BUG-0056/C83: native underscore syntax saves as an italic subscript without consuming adjacent text', async () => {
 const result = await manualFixture(async () => {
  const {VLookPluginEnter: enter} = plugin;
  const editor = document.getElementById('value').parentElement;
  editor.innerHTML = '<span data-type="strong" id="native">Typed</span> / <span data-type="u">Boundary</span> _\u200b<span data-type="sub" id="separate">Rd</span>\u200b_';
  editor.focus();
  getSelection().collapse(document.getElementById('native').firstChild,1);
  editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText'}));
  editor.innerHTML = editor.innerHTML.replace('Typed</span>','Typed</span>_\u200b<span id="new-sub" data-type="sub">\u2060Bu</span>\u200b_');
  getSelection().collapse(document.getElementById('new-sub').firstChild,2);
  editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));
  await pause();
  const before = [document.getElementById('new-sub').getAttribute('data-type'), writes.length];
  await leaveColor();
  const saved = new DOMParser().parseFromString(writes.at(-1).html,'text/html');
  return {before, type:saved.getElementById('new-sub').getAttribute('data-type'), value:saved.getElementById('new-sub').textContent,
   following:saved.getElementById('new-sub').nextSibling.textContent, excluded:saved.getElementById('separate').getAttribute('data-type'),
   groups:enter.ResolveColorGroups(editor.parentElement).map(group=>[group.kind,group.color?.id]), writes:writes.length};
 });
 assert.deepEqual(result,{before:['sub',0],type:'em sub',value:'\u2060Bu',following:'\u200b / ',excluded:'sub',groups:[['inline-strong','new-sub'],['inline-u',undefined],['inline-sub',undefined]],writes:1});
});

test('MV-BUG-0056/C95: button color uses the shared menu, manual commit and deletion', async () => {
 const result=await manualFixture(async()=>{
  const {VLookPluginEnter: enter}=plugin;
  const editor=document.getElementById('value').parentElement;
  const url='siyuan://blocks/20261126080000-abcdefg';
  editor.innerHTML='<span id="button" data-type="em kbd a" data-title="导航" data-href="'+url+'">去往目标</span>'
   + '<span id="ordinary-sub" data-type="sub">注</span> · <span id="plain-link" data-type="a" data-href="https://example.com">普通链接</span>';
  document.body.insertAdjacentHTML('beforeend','<div id="commonMenu"><div class="b3-menu__items"></div></div>');
  theme.elements=new Set();
  const get=id=>document.getElementById(id);
  const menu=document.querySelector('#commonMenu .b3-menu__items');
  const {ClickMonitor}=await import('/script/theme-load-menubutton.js');
  ClickMonitor();
  editor.addEventListener('contextmenu',event=>event.stopPropagation());
  const open=async id=>{
   menu.replaceChildren();
   get(id).dispatchEvent(new MouseEvent('contextmenu',{button:2,bubbles:true}));
   await pause();
   return menu.querySelector('button[custom-attr-value="Rd!"]');
  };
  const ordinary=await open('plain-link');
  const choose=await open('button');
  if(!choose)throw Error('Missing button link color menu');
  await choose.onclick({currentTarget:choose});
  const color=get('button').nextElementSibling;
  color.id='new-color';
  await editColor('bU','new-color');
  const during=enter.manualColors.appliedValues(editor.parentElement).get(get('button'));
  await leaveColor();
  const changed=color.textContent;
  await editColor('invalid','new-color');
  await leaveColor();
  const invalid=[color.textContent,enter.manualColors.appliedValues(editor.parentElement).get(get('button'))??null];
  await editColor('bU','new-color');
  await leaveColor();
  focusColor('new-color');
  editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'deleteContentBackward'}));
  color.remove();
  getSelection().collapse(get('button').firstChild,1);
  editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'deleteContentBackward'}));
  await pause();
  const beforeDelete=enter.manualColors.appliedValues(editor.parentElement).get(get('button'));
  await leaveColor();
  const saved=new DOMParser().parseFromString(writes.at(-1).html,'text/html');
  return {ordinary:!!ordinary,during,changed,invalid,beforeDelete,
   writes:writes.map(write=>write.id),href:saved.getElementById('button').dataset.href,title:saved.getElementById('button').dataset.title,
   type:saved.getElementById('button').dataset.type,sub:saved.getElementById('ordinary-sub').textContent,tail:!!saved.getElementById('new-color')};
 });
 assert.deepEqual(result,{ordinary:false,during:'Rd!',changed:'bU',invalid:['invalid',null],beforeDelete:'Bu',writes:Array(5).fill('20261113101010-abcdefg'),
  href:'siyuan://blocks/20261126080000-abcdefg',title:'导航',type:'em kbd a',sub:'注',tail:false});
});

test('MV-BUG-0056/C84: adjacent native scripts own separate tails and preserve phonetics and ordinary subscripts', async () => {
 const result = await manualFixture(async () => {
  const {VLookPluginEnter: enter} = plugin;
  const block = document.getElementById('value').closest('[data-node-id]');
  const editor = block.firstElementChild;
  editor.innerHTML = '<span id="upper" data-type="sup">upper</span>\u200b<span id="lower" data-type="text sub">lower</span>'
   + ' · <span id="phonetic" data-type="em sup">yīn</span><span id="phonetic-color" data-type="em sub">Rd</span>'
   + ' · <span id="index" data-type="sub">index</span><!-- boundary --><span id="loose-tail" data-type="em sub">Bu</span>';
  document.body.insertAdjacentHTML('beforeend','<div id="commonMenu"><div class="b3-menu__items"></div></div>');
  theme.elements = new Set();
  const get = id => document.getElementById(id);
  const menu = document.querySelector('#commonMenu .b3-menu__items');
  const open = async (id, value) => {
   menu.replaceChildren();
   enter.MenuShow({target:get(id),button:2});
   await pause();
   return menu.querySelector(`button[custom-attr-value="${value}"]`);
  };
  const choose = async (id, value) => {
   const action = await open(id,value);
   if (!action) throw Error(`Color menu missing for ${id}`);
   await action.onclick({currentTarget:action});
  };
  const noLooseMenu = !await open('loose-tail','Bu');
  await choose('upper','Gn');
  get('upper').nextElementSibling.id = 'upper-tail';
  await choose('lower','Bu!');
  get('lower').nextElementSibling.id = 'lower-tail';
  await choose('upper-tail','Ro');
  await choose('phonetic','Cy');
  const ownership = () => enter.ResolveColorGroups(block).map(group=>[group.kind,group.code.id,group.color?.textContent]);
  const chosen = ownership();
  await editColor('Gn','lower-tail');
  const during = writes.length;
  await leaveColor();
  focusColor('upper-tail');
  editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'deleteContentBackward'}));
  get('upper-tail').remove();
  await leaveColor();
  const saved = new DOMParser().parseFromString(writes.at(-1).html,'text/html');
  return {noLooseMenu, chosen, during, after:ownership(), writes:writes.length,
   types:['upper','lower','lower-tail','phonetic','index','loose-tail'].map(id=>saved.getElementById(id).getAttribute('data-type')),
   savedValue:saved.getElementById('lower-tail').textContent, phoneticStyle:get('phonetic').style.getPropertyValue('--mv-vlook-phonetic-fg')};
 });
 assert(result.noLooseMenu);
 assert.deepEqual(result.chosen,[['inline-sup','upper','Ro'],['inline-sub','lower','Bu!'],['sup-phonetic','phonetic','Cy'],['inline-sub','index',undefined]]);
 assert.deepEqual(result.after,[['inline-sup','upper',undefined],['inline-sub','lower','Gn'],['sup-phonetic','phonetic','Cy'],['inline-sub','index',undefined]]);
 assert.equal(result.during,4);
 assert.equal(result.writes,6);
 assert.deepEqual(result.types,['sup','text sub','em sub','em sup','sub','em sub']);
 assert.equal(result.savedValue,'Gn');
 assert.equal(result.phoneticStyle,'var(--m-ac-cy)');
});

test('MV-BUG-0056/C84: native split syntax for adjacent upper and lower scripts saves both original formats', async () => {
 const result = await manualFixture(async () => {
  const {VLookPluginEnter: enter} = plugin;
  const editor = document.getElementById('value').parentElement;
  editor.innerHTML = '<span id="upper" data-type="sup">upper</span><span id="lower" data-type="sub">lower</span>';
  editor.focus();
  getSelection().collapse(editor.lastElementChild.firstChild,2);
  editor.dispatchEvent(new InputEvent('beforeinput',{bubbles:true,inputType:'insertText'}));
  editor.innerHTML = '<span id="upper" data-type="sup">upper</span>\u200b_\u200b<span data-type="sub">\u2060Gn</span>\u200b_\u200b'
   + '<span id="lower" data-type="sub">lower</span>\u200b_\u200b<span data-type="sub">\u2060Bu!</span>\u200b_\u200b';
  getSelection().collapse(editor.lastElementChild.firstChild,2);
  editor.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));
  await pause();
  await leaveColor();
  return {writes:writes.length, groups:enter.ResolveColorGroups(editor.parentElement).map(group=>[
   group.kind,group.code.getAttribute('data-type'),group.color?.getAttribute('data-type'),group.color?.textContent,
  ]), strayDelimiters:editor.textContent.includes('_')};
 });
 assert.deepEqual(result,{writes:2,groups:[['inline-sup','sup','em sub','\u2060Gn'],['inline-sub','sub','em sub','\u2060Bu!']],strayDelimiters:false});
});
