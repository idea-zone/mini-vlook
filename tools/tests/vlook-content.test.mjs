import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
let browser;
before(async()=>browser=await chromium.launch({headless:true,channel:'msedge'}));
after(async()=>browser?.close());
const css=readFileSync('styles/vlook-content.css','utf8');
async function fixture(mode='light') {
 const page=await browser.newPage();
 await page.setContent(`<html data-theme-mode="${mode}"><style>:root{--b3-font-size-editor:16px} .tabs-tab{padding:8px} .tabs-header{display:flex} .callout-info{display:flex} .callout-title{flex:1} .protyle-wysiwyg{width:300px} [hidden]{display:none}</style><div class="layout-tab-bar"><button id="host">host tab</button></div><div class="protyle-wysiwyg"><div data-type="NodeHeading"><div spellcheck="false">Heading</div></div><div class="callout" data-subtype="NOTE"><div class="callout-info"><span class="callout-title">A long title that wraps to multiple lines without crossing into the content below it</span></div><div class="callout-content">Body text</div></div><div class="bq">Quote</div><div class="bq" custom-bqcolor="red" style="background:rgb(255,0,0)">Custom quote</div><div class="tabs"><div class="tabs-header"><div class="tabs-list"><button class="tabs-tab" aria-selected="true">First</button><button class="tabs-tab" aria-selected="false">Second</button></div></div><div class="tabs"><div class="tabs-list"><button class="tabs-tab" aria-selected="true">Nested</button></div></div></div><div class="code-block"><div class="hljs">const a = 1;</div></div><table><thead><tr><th>Header</th></tr></thead><tbody><tr><td contenteditable>Editable</td></tr></tbody></table><div custom-f="card"><span data-type="a">Card link</span></div></div></html>`);
 for(const name of ['styles/vlook/vlook-30-x-bug320.css','styles/my-theme-config.css','styles/my-theme-config-dk.css','styles/theme-conifg.css','styles/theme-conifg-dk.css','styles/custom-f-callout.css','styles/custom-f-card.css','styles/v-block-para-style.css']) await page.addStyleTag({path:resolve(name)});
 return page;
}
for(const mode of ['light','dark']) test(`content computed styles and nested tab isolation (${mode})`,async()=>{
 const page=await fixture(mode);
 try {
 const before=await page.locator('#host').evaluate(e=>({color:getComputedStyle(e).color,rect:e.getBoundingClientRect().toJSON()}));
 await page.addStyleTag({content:css});
 const value=await page.evaluate(()=>{
 const root=getComputedStyle(document.documentElement),get=s=>getComputedStyle(document.querySelector(s));
 return {font:get('[spellcheck]').fontFamily,expected:root.getPropertyValue('--v-f-fm-title').trim(),code:get('.hljs').backgroundColor,selected:get('.tabs-tab').backgroundColor,idle:get('.tabs-tab[aria-selected="false"]').backgroundColor,nested:get('.tabs .tabs .tabs-tab').backgroundColor,custom:get('[custom-bqcolor]').backgroundColor,header:document.querySelector('.callout-info').getBoundingClientRect().bottom,body:document.querySelector('.callout-content').getBoundingClientRect().top,card:get('[custom-f="card"]').backgroundColor,host:{color:get('#host').color,rect:document.querySelector('#host').getBoundingClientRect().toJSON()},tableOverflow:get('table').overflow};
 });
 assert(value.font && value.font!=='Times New Roman');
 assert.equal(value.code,mode==='light'?'rgb(255, 255, 255)':'rgb(0, 0, 0)');
 assert.notEqual(value.selected,value.idle); assert.equal(value.nested,value.selected);
 assert.equal(value.custom,'rgb(255, 0, 0)'); assert(value.body>=value.header);
 assert.deepEqual(value.host,before); assert.notEqual(value.tableOverflow,'hidden');
 await page.locator('td').fill('Edited'); assert.equal(await page.locator('td').innerText(),'Edited');
 await page.locator('.tabs-tab').first().focus(); assert.equal(await page.locator('.tabs-tab').first().evaluate(e=>getComputedStyle(e).outlineStyle),'solid');
 }finally{await page.close()}
});
test('entry imports content adapter',()=>assert(readFileSync('theme.css','utf8').includes('./styles/vlook-content.css')));

test('MV-BUG-0061: the native Flowchart canvas stays readable in both modes', async () => {
 const page = await browser.newPage();
 try {
  const graphic = '<svg width="120" height="80"><defs><marker id="arrow"><use href="#arrow-shape" fill="black"/></marker>'
    + '<path id="arrow-shape" d="M0 0L5 5L0 10Z"/></defs>'
    + '<rect class="flowchart" fill="#ffffff" stroke="#000000" width="60" height="20"/>'
    + '<text class="flowchartt" fill="#000000">Start</text>'
    + '<path stroke="#000000" fill="none" d="M30 20L30 60" marker-end="url(#arrow)"/>'
    + '<rect class="flowchart" fill="#ffd678" width="60" height="20" y="60"/></svg>';
  const block = subtype => `<div class="render-node" data-subtype="${subtype}">
   <div class="protyle-icons"><svg width="16" height="16"></svg></div>
   <div contenteditable="false" spin="1"><div>${graphic}</div></div></div>`;
  const surfaces = ['protyle-wysiwyg','b3-typography','table__cell-rich','mindmap-view__content'];
  await page.setContent(`<style>
    :is(.protyle-wysiwyg,.b3-typography,.table__cell-rich,.mindmap-view__content)
    [data-subtype="flowchart"] [contenteditable="false"] svg {
     background: var(--b3-theme-on-primary); border-radius: 5px;
    }
   </style>${surfaces.map(surface => `<div class="${surface}">${block('flowchart')}${block('mermaid')}</div>`).join('')}`);
  await page.addStyleTag({content:css});
  for (const mode of ['light','dark']) {
   await page.evaluate(mode => {
    document.documentElement.dataset.themeMode = mode;
    document.documentElement.style.setProperty('--b3-theme-on-primary', '#000');
   }, mode);
   const diagrams = await page.locator('[data-subtype="flowchart"] > [spin="1"] svg').evaluateAll(svgs => svgs.map(svg => ({
    canvas: getComputedStyle(svg).backgroundColor,
    radius: getComputedStyle(svg).borderRadius,
    label: getComputedStyle(svg.querySelector('text')).fill,
    line: getComputedStyle(svg.querySelector('[marker-end]')).stroke,
    arrow: getComputedStyle(svg.querySelector('marker use')).fill,
    custom: getComputedStyle(svg.lastElementChild).fill,
   })));
   assert.equal(diagrams.length, surfaces.length);
   for (const diagram of diagrams) assert.deepEqual(diagram, {
    canvas:'rgb(255, 255, 255)', radius:'5px', label:'rgb(0, 0, 0)',
    line:'rgb(0, 0, 0)', arrow:'rgb(0, 0, 0)', custom:'rgb(255, 214, 120)',
   });
   const otherBackgrounds = await page.locator('[data-subtype="mermaid"] svg,.protyle-icons svg')
    .evaluateAll(svgs => svgs.map(svg => getComputedStyle(svg).backgroundColor));
   assert(otherBackgrounds.every(color => color === 'rgba(0, 0, 0, 0)'));
  }
 } finally { await page.close(); }
});

test('MV-BUG-0053: superblock columns and nested blocks have no decorative border while content styles survive',async()=>{
 const page=await browser.newPage();
 try{
  await page.setContent('<style>:root{--m-theme1-alt-0-6:purple}.sb{display:flex}.sb[data-sb-layout="row"]{flex-direction:column}</style><div class="protyle-wysiwyg"><div data-node-id="outer" class="sb" data-sb-layout="col"><div data-node-id="left" class="sb" data-sb-layout="row"><div data-node-id="text" style="color:rgb(255,0,0);background:rgb(255,230,200);text-align:center">Text</div><div class="protyle-attr"></div></div><div data-node-id="right" class="sb" data-sb-layout="row"><div data-node-id="nested" class="sb" data-sb-layout="col"><div data-node-id="deep">Nested</div><div class="protyle-attr"></div></div></div><div class="protyle-attr"></div></div></div>');
  await page.addStyleTag({content:readFileSync('styles/v-block-inline-style.css','utf8')});
  for(const mode of ['light','dark']) for(const density of ['standard','compact']){
   await page.evaluate(({mode,density})=>{document.documentElement.dataset.themeMode=mode;document.documentElement.dataset.uiDensity=density},{mode,density});
   const result=await page.evaluate(()=>({borders:Array.from(document.querySelectorAll('.sb,.sb[data-sb-layout="col"]>div')).map(e=>getComputedStyle(e).borderTopWidth),flex:getComputedStyle(document.querySelector('[data-node-id="outer"]')).display,color:getComputedStyle(document.querySelector('[data-node-id="text"]')).color,background:getComputedStyle(document.querySelector('[data-node-id="text"]')).backgroundColor,align:getComputedStyle(document.querySelector('[data-node-id="text"]')).textAlign}));
   assert(result.borders.every(v=>v==='0px'),'no column or nested dashed frame');assert.equal(result.flex,'flex');assert.equal(result.color,'rgb(255, 0, 0)');assert.equal(result.background,'rgb(255, 230, 200)');assert.equal(result.align,'center');
  }
 }finally{await page.close()}
});
