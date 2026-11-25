import test from 'node:test';
import assert from 'node:assert/strict';
import {accessibleColor,colorContrast,deriveControlColors,controlContexts} from '../../script/control-colors.js';

test('MV-BUG-0036/C28: contrast repair takes the first readable 5% step, with black/white fallback',()=>{
  const bg=[240,240,240],preferred=[180,160,190],fallback=[20,20,20];
  const actual=accessibleColor(bg,preferred,fallback);
  assert(colorContrast(bg,actual)>=4.5);
  const step=(actual[0]-preferred[0])/(fallback[0]-preferred[0]);
  assert(Math.abs(step*20-Math.round(step*20))<1e-8);
  const previous=preferred.map((v,i)=>v+(fallback[i]-v)*(step-.05));
  assert(colorContrast(bg,previous)<4.55);
  assert.deepEqual(accessibleColor([255,255,255],[240,240,240],[230,230,230]),[0,0,0]);
  assert.throws(()=>accessibleColor(bg,[NaN,1,2],fallback),/Invalid/);
});

test('MV-BUG-0036/C26..28: every state and surface is required; Note halves tint without changing primary',()=>{
  const input={accent1:[20,100,200],accent2:[90,30,170],foreground:[20,20,20],
    surfaces:Object.fromEntries(controlContexts.map(c=>[c,[250,248,246]]))};
  const normal=deriveControlColors(input),note=deriveControlColors({...input,scale:.5});
  const rgb=s=>s.match(/[\d.]+/g).map(Number);
  for(const c of controlContexts)for(const [state,amount] of [['hover',.08],['selected',.12],['selected-hover',.16],['pressed',.2]]){
    const source=state==='hover'?input.accent1:input.accent2,bg=rgb(normal[`--m-control-${c}-${state}-bg`]);
    bg.forEach((v,i)=>assert(Math.abs(v-(source[i]*amount+input.surfaces[c][i]*(1-amount)))<1e-5));
    const half=rgb(note[`--m-control-${c}-${state}-bg`]);
    half.forEach((v,i)=>assert(Math.abs(v-(bg[i]+input.surfaces[c][i])/2)<1e-5));
    assert(colorContrast(bg,rgb(normal[`--m-control-${c}-${state}-fg`]))>=4.5);
  }
  assert.equal(normal['--m-control-primary-idle-bg'],note['--m-control-primary-idle-bg']);
  const broken={...input,surfaces:{...input.surfaces}};delete broken.surfaces.popup;
  assert.throws(()=>deriveControlColors(broken),/Invalid control palette/);
});

test('MV-BUG-0036/C39: explicit toolbar ink affects every top state and leaves other surfaces intact',()=>{
  const input={accent1:[208,135,112],accent2:[150,110,160],foreground:[20,20,20],
    surfaces:Object.fromEntries(controlContexts.map(c=>[c,[208,135,112]]))};
  const original=deriveControlColors(input),white=deriveControlColors({...input,toolbarForeground:[255,255,255]});
  for(const [name,value] of Object.entries(white)){
    if(name.startsWith('--m-control-toolbar-')&&!name.endsWith('-bg'))assert.equal(value,'rgb(255, 255, 255)');
    else assert.equal(value,original[name],name+': isolated foreground policy');
  }
  assert.throws(()=>deriveControlColors({...input,toolbarForeground:[NaN,255,255]}),/Invalid toolbar foreground/);
});
