import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAppearanceCU,validateFixtureSnapshot} from '../cu-appearance.mjs';

const fixture={docId:'20261104072951-fa33479',avId:'20261104072951-5798777',title:'Independent fixture'};
const valid={docId:fixture.docId,title:fixture.title,avIds:[fixture.avId],inViewport:true,scrollPoint:[500,400]};
test('MV-BUG-0035: wrong, offscreen and ambiguous editors fail the identity gate',()=>{
  assert.equal(validateFixtureSnapshot([valid],fixture),valid);
  assert.throws(()=>validateFixtureSnapshot([valid]),/identity is required/);
  for(const editors of [[],[{...valid,docId:'20261029234122-sinpyo0'}],[{...valid,title:'projects1'}],
    [{...valid,avIds:['20261029154122-be164d4']}],[{...valid,inViewport:false}],[valid,{...valid}]])
    assert.throws(()=>validateFixtureSnapshot(editors,fixture),/uniquely visible/);
});

test('MV-BUG-0035: batch rejects an unverified page before any UI action',async()=>{
  let actions=0;
  const tab={playwright:{evaluate:async()=>[{...valid,docId:'20261029234122-sinpyo0'}],locator:()=>{actions++;throw Error('Unexpected UI action');}}};
  const controller=createAppearanceCU(tab,'unused',fixture);
  await assert.rejects(controller.run('mvButtonNote','light'),/uniquely visible/);
  assert.equal(actions,0);
});

test('MV-BUG-0035/0037: screenshots capture full layout and preserve both evidence files',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'mini-vlook-evidence-'));
  try{
    let frame=0;const optionsSeen=[];const controller=createAppearanceCU({screenshot:async options=>{
      optionsSeen.push(options.fullPage);
      return new Uint8Array([++frame]);
    }},folder,fixture);
    const first=await controller.screenshot('same-scene'),second=await controller.screenshot('same-scene');
    assert.notEqual(first,second);
    assert.match(first,/\.jpg$/);
    assert.deepEqual([...await readFile(join(folder,first))],[2]);
    assert.deepEqual([...await readFile(join(folder,second))],[4]);
    await controller.screenshot('narrow-overflow',{transient:true});
    assert.deepEqual(optionsSeen,[true,true,true,true,false,false],
      'wide layouts require full capture; narrow overflow must not trigger a resize');
  }finally{await rm(folder,{recursive:true,force:true});}
});
