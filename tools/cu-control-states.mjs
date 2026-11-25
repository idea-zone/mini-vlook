// Run only in cua_repl with its existing tab. DOM reads, locator UI actions, no app API.
import {readFile,writeFile} from 'node:fs/promises';
import {createAppearanceCU} from './cu-appearance.mjs';
export function createControlCU(tab,evidence){
  const appearance=createAppearanceCU(tab,evidence);
  const state=()=>tab.getAXState({emit:false});
  async function run(id,mode){
    await appearance.mode(mode);await appearance.palette(id);
    // Focus actions without modifying the existing document or database.
    await tab.playwright.getByRole('button',{name:'添加图标',exact:true}).press('Tab');await state();
    const main=await appearance.audit({shell:true,documentActions:true,database:true,tabGroups:true,panels:true,separators:true,bottom:true,controls:true});
    const actual=await appearance.geometry(),stem=id.replace('mvButton','').toLowerCase()+'-'+mode;
    const files={main:await appearance.screenshot(stem+'-main')};
    await tab.playwright.locator('#minivlookToolbar').click();await state();
    const menu=await appearance.audit({shell:false,menu:true,controls:true});files.menu=await appearance.screenshot(stem+'-menu');
    await tab.pressKey(null,'Escape');await state();
    await tab.playwright.locator('.av__header [data-type="av-filter"]').click();await state();
    const databasePopup=await tab.playwright.locator('.av__filter-panel').evaluate(e=>({visible:e.getBoundingClientRect().height>0,rect:e.getBoundingClientRect().toJSON()}));
    files.database=await appearance.screenshot(stem+'-database');
    await tab.pressKey(null,'Escape');await state();
    await tab.pressKey(null,'Alt+p');await state();
    await tab.playwright.getByRole('button',{name:'编辑器',exact:true}).click();
    const spell=tab.playwright.locator('[id="editor.spellcheck"]'),original=await spell.evaluate(e=>e.checked);
    try{await spell.setChecked(!original);}finally{await spell.setChecked(original);}
    await tab.playwright.locator('[id="editor.cursorSurroundingLines"]').click();await state();
    const settings=await appearance.audit({shell:false,settings:true,controls:true});files.settings=await appearance.screenshot(stem+'-settings');
    await tab.pressKey(null,'Escape');await state();
    const row={id,mode,actual,main,menu,settings,databasePopup,files,visualReview:'PENDING'};
    const file=evidence+'/control-matrix.json';let rows=[];try{rows=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
    rows.push(row);await writeFile(file,JSON.stringify(rows,null,2));
    return {id,mode,files,failures:{main:main.failures,menu:menu.failures,settings:settings.failures},databasePopup:databasePopup.visible};
  }
  return {...appearance,run};
}
