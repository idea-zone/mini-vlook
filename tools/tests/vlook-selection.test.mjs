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
test('MV-BUG-0048: all inline predicates reject non-elements', async () => {
  assert.equal(await fixture(() => {
    const nodes = [null, undefined, document.createTextNode('x'), document.createComment('x'), document, document.createDocumentFragment()];
    const methods = ['getVlookSelectedSpanList', 'isEmSub', 'isWithP1Type1', 'isWithP1Type2', 'isMdType1', 'isMdType2', 'isMdType1AndType2'];
    return nodes.every(node => methods.every(method => item[method](node) === null));
  }), true);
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
  const {parseBadgeGroups}=await import('/script/badge-groups.js');
  const results=[];
  for(const head of [false,true])for(const tail of [false,true])for(const color of [false,true]){
   document.body.innerHTML=`<p>${head?'<span data-type="em">head</span>':''}<span data-type="em code">core</span>${tail?'<span data-type="em">tail</span>':''}${color?'<span data-type="sub em">Rd</span>':''}</p>`;
   const group=parseBadgeGroups(document.querySelector('p'))[0];
   results.push(group.members.length===1+Number(head)+Number(tail)+Number(color) && group.members.every(node=>item.getVlookSelectedSpanList(node)?.map(s=>s.dom).every((dom,i)=>dom===group.members[i])));
  }
  for(const barrier of [' ','ordinary text','\t','\n','&nbsp;','　','<!--boundary-->','<br>']){
   document.body.innerHTML=`<p><span data-type="em code">first</span>${barrier}<span data-type="em">italic</span>${barrier}<span data-type="em code">second</span>${barrier}<span data-type="em sub">Rd</span></p>`;
   const groups=parseBadgeGroups(document.querySelector('p'));
   results.push(groups.length===2&&groups.every(g=>g.members.length===1)&&item.getVlookSelectedSpanList(document.querySelector('[data-type="em"]'))===null);
  }
  for(const boundary of ['','\u200b','\u200c\u200d\u2060\ufeff']){
   document.body.innerHTML=`<p><span data-type="em">head</span>${boundary}<span data-type="code em">core</span>${boundary}<span data-type="em">tail</span>${boundary}<span data-type="em sub">Rd</span></p>`;
   results.push(parseBadgeGroups(document.querySelector('p'))[0].members.length===4);
  }
  document.body.innerHTML='<p><span data-type="em code">a</span><span data-type="em">tail</span><span data-type="em code">b</span></p>';
  const adjacent=parseBadgeGroups(document.querySelector('p'));results.push(adjacent.length===2&&adjacent[0].members.length===2&&adjacent[1].members.length===1);
  document.body.innerHTML='<p><span data-type="em text">head</span><span data-type="text code em">code</span></p>';results.push(parseBadgeGroups(document.querySelector('p'))[0].members.length===2);
  document.body.innerHTML='<p><span data-type="em code chked">special</span><span data-type="em">ordinary</span></p>';results.push(parseBadgeGroups(document.querySelector('p')).length===0);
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
