// Computer Use workflow: import only inside cua_repl and pass its bound tab.
// No browser connection, DOM mutation, or substitute headless verification.
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
let captureSequence=0;
export function validateFixtureSnapshot(editors,fixture) {
  if(!fixture||!/^\d{14}-[a-z0-9]{7}$/.test(fixture.docId||'')||!fixture.avId||!fixture.title)
    throw Error('Independent fixture identity is required before document actions');
  const matches=editors.filter(e=>e.inViewport&&e.docId===fixture.docId&&e.title===fixture.title&&e.avIds.includes(fixture.avId));
  if(matches.length!==1)throw Error('Independent fixture must be uniquely visible with the expected root, title and AV');
  return matches[0];
}
export function createAppearanceCU(tab,evidence,fixture) {
  const state=()=>tab.getAXState({emit:false});
  async function assertFixture(){
    const editors=await tab.playwright.evaluate(()=>[...document.querySelectorAll('.protyle')].map(e=>{
      const r=e.getBoundingClientRect(),style=getComputedStyle(e);
      return {docId:e.querySelector('.protyle-background')?.dataset.nodeId,
        title:e.querySelector('.protyle-title__input')?.textContent,
        inViewport:r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&style.visibility!=='hidden',
        avIds:[...e.querySelectorAll('[data-av-id]')].map(a=>a.dataset.avId),
        scrollPoint:[Math.max(1,Math.min(innerWidth-1,(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2)),
          Math.max(1,Math.min(innerHeight-1,Math.max(0,r.top)+(Math.min(innerHeight,r.bottom)-Math.max(0,r.top))*.8))]};
    }));
    return validateFixtureSnapshot(editors,fixture);
  }
  const screenshot=async (name,{transient=false}={})=>{
    // IAB can return its preceding compositor frame just after an interaction.
    // Request a fresh capture before saving the next frame as visual evidence.
    // IAB's default capture can clip to the visible panel width despite a wider
    // viewport override. Full-page captures include the complete host layout.
    // A full-page capture can resize the host and legitimately close its
    // resize-sensitive overflow. Narrow transient scenes use the viewport.
    const options={fullPage:!transient};
    await tab.screenshot(options);
    const file=`${name}-${Date.now()}-${++captureSequence}.jpg`;
    await writeFile(`${evidence}/${file}`,await tab.screenshot(options),{flag:'wx'});
    return file;
  };
  async function audit(options){
    const source=(await readFile(new URL('tools/ui-audit.mjs',root),'utf8')).replace('export function auditUI','function auditUI');
    return tab.playwright.evaluate(`(${source})(${JSON.stringify(options)})`);
  }
  async function palette(id){
    if(await tab.playwright.locator('#minivlookToolbar').getAttribute('aria-expanded')!=='true')await tab.playwright.locator('#minivlookToolbar').click();
    await tab.playwright.locator('#minivlookPaletteMenu:not([hidden])').waitFor({state:'visible'});
    await tab.playwright.locator('#'+id).click();
    await tab.playwright.locator(`link[topicfilter="${id}"]`).waitFor({state:'attached',timeoutMs:12000});
    await state();
  }
  async function mode(value){
    if(await tab.playwright.locator('html').getAttribute('data-theme-mode')===value)return;
    await tab.playwright.locator('#barMode').click();
    await tab.playwright.getByRole('button',{name:value==='light'?'明亮':'暗黑',exact:true}).click();
    await tab.playwright.locator(`html[data-theme-mode="${value}"]`).waitFor({state:'attached'});
    // The host rebuilds its theme after this mode change. Reload intentionally
    // and wait for the new theme's actual toolbar before interacting with it.
    await tab.reload();
    await tab.playwright.locator('#minivlookToolbar').waitFor({state:'visible',timeoutMs:20000});
    await state();
  }
  const geometry=()=>tab.playwright.evaluate(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
    zoom:getComputedStyle(document.body).zoom,viewportScale:visualViewport?.scale,
    documentTitle:[...document.querySelectorAll('.protyle-title__input')].find(e=>e.getBoundingClientRect().height>0)?.textContent,
    statusVisible:getComputedStyle(document.getElementById('status')).display!=='none',
    mergedToolbar:document.body.classList.contains('body--toolbar-hide'),
    density:document.documentElement.getAttribute('data-ui-density')||'standard',
    toolbarHeight:document.getElementById('toolbar').getBoundingClientRect().height,
    mode:document.documentElement.dataset.themeMode,palette:document.body.getAttribute('mini-vlook-mode'),
    href:document.querySelector('link[topicfilter]')?.getAttribute('href'),
    t1:getComputedStyle(document.documentElement).getPropertyValue('--ac-t1').trim(),
    t2:getComputedStyle(document.documentElement).getPropertyValue('--ac-t2').trim()}));
  async function run(id,value){
    await assertFixture();
    const stem=id.replace('mvButton','').toLowerCase()+'-'+value;
    await mode(value);await assertFixture();await palette(id);await assertFixture();
    const editor=tab.playwright.locator(`.protyle:has(.protyle-background[data-node-id="${fixture.docId}"])`);
    await editor.getByRole('button',{name:'添加图标',exact:true}).click();await state();
    await tab.pressKey(null,'Escape');
    await assertFixture();
    await editor.getByRole('button',{name:'添加图标',exact:true}).press('Tab');await state();
    const main=await audit({shell:true,documentActions:true,database:true,tabGroups:true,panels:true,separators:true,blocks:true,bottom:true});
    const actual=await geometry();
    const files={main:await screenshot(stem+'-main')};
    await tab.playwright.locator('#minivlookToolbar').click();await state();files.menu=await screenshot(stem+'-menu');
    const menu=await audit({shell:false,menu:true});await tab.pressKey(null,'Escape');
    await assertFixture();
    await editor.getByText('Callout 提示：检查图标、标题与正文。',{exact:true}).click();await state();
    await tab.scroll((await assertFixture()).scrollPoint,'down',1);await state();files.content=await screenshot(stem+'-content');
    const content=await audit({shell:false,blocks:true});
    await tab.pressKey(null,'Alt+p');await state();
    await tab.playwright.getByRole('button',{name:'编辑器',exact:true}).click();
    const spellcheck=tab.playwright.locator('[id="editor.spellcheck"]');
    const originalSpellcheck=await spellcheck.evaluate(e=>e.checked);
    try{await spellcheck.setChecked(!originalSpellcheck);}finally{await spellcheck.setChecked(originalSpellcheck);}
    await tab.playwright.locator('[id="editor.cursorSurroundingLines"]').click();await state();files.settings=await screenshot(stem+'-settings');
    const settings=await audit({shell:false,settings:true});await tab.pressKey(null,'Escape');await state();
    const row={id,mode:value,actual,main,menu,content,settings,files,visualReview:'PENDING'};
    const path=`${evidence}/actual-matrix.json`;
    const rows=JSON.parse(await readFile(path,'utf8'));rows.push(row);await writeFile(path,JSON.stringify(rows,null,2));
    return {id,mode:value,actual,failures:Object.fromEntries(['main','menu','content','settings'].map(k=>[k,row[k].failures]))};
  }
  return {mode,palette,geometry,audit,screenshot,run,assertFixture};
}
