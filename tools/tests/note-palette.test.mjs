import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseCss,replaceVariables} from '../css-parse.mjs';
import {buildNotePalette,verifyNotePalette} from '../note-palette.mjs';

const skeleton=readFileSync(new URL('../../styles/vlook/vlook-30-fancy.css',import.meta.url),'utf8');
const current=readFileSync(new URL('../../styles/vlook/vlook-30-note.css',import.meta.url),'utf8');
const sourceDir='D:/P04Archive/a_installed/Typora/VLOOK-V2026.10/VLOOK-released-V2026.10.1/released/themes/';
const sources=Object.fromEntries(['light','dark','shared'].map(mode=>[mode,readFileSync(`${sourceDir}vlook-note${mode==='shared'?'':'-'+mode}.css`,'utf8')]));

test('MV-BUG-0008: Note identity, legacy aliases and dark switches follow its own sources',()=>{
  const defs=parseCss(current,{lastDefinition:true}).defs;
  const value=(name,mode='light')=>(defs[mode].get(name)??defs.light.get(name))?.value;
  assert.equal(value('--v-theme-name'),'"vlook-note"');
  assert.equal(value('--v-theme-version'),'"V2026.10.1"');
  assert.equal(value('--h-box-shadow-lg'),'#0003');
  assert.equal(value('--h-box-shadow-dk','dark'),'#eceeef33');
  assert.equal(value('--v-menu-item-bg-color-1','dark'),'var(--pn-c-dk)');
  assert.equal(value('--v-theme2-on-background','dark'),'var(--v-theme2-on-background-dk)');
  assert.equal(value('--ac-t2-lg'),'#005bab');
  assert.equal(value('--conver-font-bg-color1'),'var(--ac-wt)');
  assert(!current.includes('"vlook-fancy"'));
  const result=verifyNotePalette(current,skeleton,sources);
  assert.equal(result.ok,true,result.failures.join('\n'));assert(result.checked>500);
});

test('MV-BUG-0008: unsuffixed and cover consumers use independent Note colors and assets',()=>{
  const generated=buildNotePalette(skeleton,sources).css;
  const defs=parseCss(generated,{lastDefinition:true}).defs;
  const value=(name,mode='light')=>(defs[mode].get(name)??defs.light.get(name))?.value;
  for(const [mode,side] of [['light','lg'],['dark','dk']]) {
    const source=parseCss(sources[mode],{lastDefinition:true}).defs;
    for(const name of ['--thm-c-logo','--thm-point','--thm-imgsrc','--thm-bc-bg']) {
      const sourceName=`${name}-${side}`;
      assert.equal(value(name,mode),`var(${sourceName})`);
      assert.equal(value(sourceName,mode),(source[mode].get(sourceName)??source.light.get(sourceName)).value);
    }
    assert.equal(value('--primary-color',mode),mode==='light'?'#0075de':'#4395de');
  }
  assert.equal(value('--conver-box-shadow'),'0 0 0 3px var(--d-fc) inset');
  assert.equal(value('--conver-bg-image-1'),'var(--thm-c-logo), var(--thm-point), var(--thm-imgsrc)');
  assert.equal(value('--conver-font-color1'),'var(--d-fc)');
  assert.equal(value('--v-input-focus-sd'),'0 0 0 3px var(--ac-t1-fd)');
  assert.doesNotMatch(generated,/#d36c28|128,\s*100,\s*169/i);
  assert.equal(buildNotePalette(generated,sources).css,generated);
  const missing=sources.light.replace(/--thm-c-logo-lg(?=\s*:)/g,'--missing-note-logo-lg');
  assert.throws(()=>buildNotePalette(skeleton,{...sources,light:missing}),/missing required light --thm-c-logo-lg/);
  const changed=replaceVariables(generated,new Map([['--conver-box-shadow','0 0 0 2px purple inset']])).text;
  assert(verifyNotePalette(changed,skeleton,sources).failures.some(s=>s.includes('--conver-box-shadow')));
});

test('MV-BUG-0008: required source gaps, shared-source disagreement and missing targets fail',()=>{
  assert.throws(()=>buildNotePalette(skeleton,{...sources,dark:sources.dark.replace(/--h-box-sd-dk\s*:\s*[^;]+;/g,'')}),/missing explicit mapping|missing required/);
  const changed=replaceVariables(sources.light,new Map([['--ac-t1-lg','#ffffff']])).text;
  assert.throws(()=>buildNotePalette(skeleton,{...sources,light:changed}),/shared source mismatch/);
  const broken=current.replace(/--h-box-shadow-dk\s*:\s*[^;]+;/g,'');
  assert(verifyNotePalette(broken,skeleton,sources).failures.some(s=>s.includes('--h-box-shadow-dk')));
});

test('MV-BUG-0008: deriving Note is idempotent, including mode-specific replacements',()=>{
  const first=buildNotePalette(skeleton,sources).css;
  assert.equal(buildNotePalette(first,sources).css,first);
  const sample=':root { --x: light; } html[data-theme-mode="dark"] { --x: dark; }';
  const changed=replaceVariables(sample,new Map([['--x','new-dark']]),{scope:'dark'}).text;
  assert.equal(parseCss(changed).defs.light.get('--x').value,'light');
  assert.equal(parseCss(changed).defs.dark.get('--x').value,'new-dark');
});

test('MV-BUG-0008/C25: Note shell is neutral without erasing source blue accents',()=>{
  const generated=buildNotePalette(skeleton,sources).css;
  const defs=parseCss(generated,{lastDefinition:true}).defs;
  for(const [mode,side] of [['light','lg'],['dark','dk']]){
    const value=name=>(defs[mode].get(name)??defs.light.get(name))?.value;
    assert.equal(value('--v-menu-item-bg-color-1'),`var(--pn-c-${side})`);
    assert.equal(value('--v-menu-item-bg-color-2'),`var(--ac-t2-${side})`);
    assert.equal(value(`--ac-t1-${side}`),mode==='light'?'#0075de':'#4395de');
    assert.equal(value('--m-ui-document-tab-current-bg'),'var(--d-bc)');
    for(const name of ['--m-left-panel-bg-color','--m-ui-document-tab-hover-bg','--m-ui-tab-current-bg',
      '--m-ui-action-hover-bg','--m-ui-action-active-bg','--m-ui-av-hover-bg','--m-ui-av-selected-bg']){
      assert(value(name),`required neutral role ${name}`);
      assert.doesNotMatch(value(name),/--ac-|--m-theme/);
    }
    const missing=sources[mode].replace(new RegExp(`--pn-c-${side}(?=\\s*:)`,'g'),'--missing-note-panel');
    assert.throws(()=>buildNotePalette(skeleton,{...sources,[mode]:missing}),/missing required|missing explicit mapping/);
  }
  const changed=replaceVariables(generated,new Map([['--v-menu-item-bg-color-1','var(--ac-t1)']])).text;
  assert(verifyNotePalette(changed,skeleton,sources).failures.some(s=>s.includes('--v-menu-item-bg-color-1')));
});
