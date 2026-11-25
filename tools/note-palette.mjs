import {parseCss, replaceVariables, rgbTriplet} from './css-parse.mjs';

// MV-BUG-0008 / ADR-016: legacy names and every adapter-only color are explicit.
const sourceName = name => name.replace(/^--d-bc/, '--db').replace(/^--d-fc/, '--df')
  .replace(/^--pn-fd-/, '--pn-').replace(/^--fd-/, '--df-')
  .replace(/^--h-box-shadow/, '--h-box-sd').replace(/^--thm-fav-logo/, '--thm-fav');
const translate = value => value.replaceAll('var(--df02)', 'color-mix(in srgb, var(--d-fc) 20%, transparent)')
  .replace(/--df(?=[\s),-])/g, '--d-fc').replace(/--db(?=[\s),-])/g, '--d-bc');
const valueAt = (defs, name, mode) => (defs[mode]?.get(name) ?? defs.light.get(name))?.value;
const opposite = side => side === 'lg' ? 'dk' : 'lg';

export function buildNotePalette(skeleton, texts) {
  // Rebuild the generated extension rather than accumulating mode overrides.
  skeleton=skeleton.replace(/\n\/\* Note consumer sources: begin \*\/[\s\S]*?\/\* Note consumer sources: end \*\/\n?/g,'');
  const inputs = Object.fromEntries(['light','dark','shared'].map(mode => {
    if (!texts[mode]) throw Error(`Note source missing: ${mode}`);
    const parsed=parseCss(texts[mode], {lastDefinition:true});
    if(parsed.errors.length) throw Error(`Invalid Note source ${mode}: ${parsed.errors.join('; ')}`);
    return [mode, parsed.defs];
  }));
  const parsed = parseCss(skeleton, {lastDefinition:true});
  if(parsed.errors.length)throw Error(`Invalid adapter skeleton: ${parsed.errors.join('; ')}`);
  const defs=parsed.defs, values=new Map(), provenance=[];
  function read(name, mode) {
    const result=valueAt(inputs[mode],name,mode);
    if (result === undefined) throw Error(`Note source missing required ${mode} ${name}`);
    const shared=valueAt(inputs.shared,name,mode);
    // Side-specific constants must agree with the universal Note source too.
    if (/-(lg|dk)$/.test(name) && (shared===undefined || shared!==result))
      throw Error(`Note shared source mismatch ${mode} ${name}`);
    return result;
  }
  const allNames=new Set([...defs.light.keys(),...defs.dark.keys()]);
  for(const name of allNames) {
    const side=/-((?:lg|dk))$/.exec(name)?.[1];
    if(!side)continue;
    const mode=side==='lg'?'light':'dark';
    let mapped=sourceName(name), value;
    const original=valueAt(inputs[mode],mapped,mode);
    if(original!==undefined) value=read(mapped,mode);
    else if (/^--v-theme[12]-alt-/.test(name)) {
      mapped=`--ac-t${name.includes('theme1')?'1':'2'}-${side}`;
      value=rgbTriplet(read(mapped,mode));
      if(!value)throw Error(`Note source invalid RGB ${mapped}`);
    } else if (/^--v-theme[12]-on-background-/.test(name)) {
      mapped=`--ac-t${name.includes('theme1')?'1':'2'}-a-${side}`;
      read(mapped,mode); value=`var(${mapped})`;
    } else if (/^--v-fl-i-sd-/.test(name)) {
      mapped=`--v-fl-sd-${opposite(side)}`; value=read(mapped,mode);
    } else if (/^--kbd-(?:bg-i|reflect(?:-i)?|sd(?:-i)?)-/.test(name)) {
      const keySide=name.includes('-i-')?opposite(side):side;
      mapped=`--kbd-${name.includes('bg-i')?'bg':'shd'}-${keySide}`;
      const modern=read(mapped,mode);
      // New VLOOK keycaps use one outline, without the old bevel colors.
      value=name.includes('bg-i')?modern:modern.match(/#[\da-f]{3,8}\b/ig)?.at(-1);
      if(!value)throw Error(`Note source invalid key outline ${mapped}`);
    } else if (/^--tbl-h-bd-/.test(name)) {
      mapped=`--pn-c-a-${side}`; read(mapped,mode); value=`var(${mapped})`;
    } else if (/^--tbl-td-bg-/.test(name)) {
      mapped=`--tbl-row-g-alpha-${side}`;
      const alpha=Number(read(mapped,mode));
      if(!(alpha>=0&&alpha<=1))throw Error(`Invalid Note table alpha ${mapped}`);
      value=`color-mix(in srgb, var(--d-fc-${side}) ${alpha*100}%, var(--d-bc-${side}))`;
    } else throw Error(`Note adapter missing explicit mapping: ${name}`);
    values.set(name,translate(value)); provenance.push({name,mode,source:mapped});
  }
  const required=['--d-bc-lg','--d-bc-dk','--d-fc-lg','--d-fc-dk','--ac-t1-lg','--ac-t1-dk','--ac-t2-lg','--ac-t2-dk',
    '--h-box-shadow-lg','--h-box-shadow-dk','--v-theme1-alt-lg','--v-theme1-alt-dk'];
  for (const name of required) if(!values.has(name))throw Error(`Note adapter missing required target ${name}`);
  // C25: source accents stay blue, but they are not the Note shell surface.
  for (const [mode,side] of [['light','lg'],['dark','dk']])
    for (const name of ['--db','--df','--pn-c']) read(`${name}-${side}`,mode);
  let css=replaceVariables(skeleton,values).text;
  const common=new Map([
    ['--v-theme-name',read('--v-theme-name','shared')],
    ['--v-theme-desc',read('--v-theme-desc','shared')],
    ['--v-theme-version',read('--v-theme-version','shared')],
    ['--v-r-s',read('--v-r-s','light')],['--v-r-b',read('--v-r-b','light')],
    // Decorative Fancy-only art has no Note equivalent.
    ['--thm-c-coffee','none'],['--thm-c-bread','none'],
    // SiYuan cover colors follow Note's foreground/white surface roles.
    ['--conver-font-color1','var(--d-fc)'],['--conver-font-bg-color1','var(--ac-wt)'],
    ['--conver-sub-color','var(--d-fc-a)'],['--conver-sup-color','var(--d-fc-a)'],
    ['--conver-code-color','var(--ac-t2-a)'],['--conver-code-bg-color','var(--ac-t2)'],
    ['--conver-strong-color','var(--ac-t2)'],['--conver-em-color','var(--ac-t2)'],
    ['--conver-font-color2','var(--d-fc)'],['--conver-font-bg-color2','var(--ac-wt)'],
    // The Note cover rules use a foreground outline, not the Fancy/old adapter tint.
    ['--conver-box-shadow','0 0 0 3px var(--d-fc) inset'],
    ['--conver-bg-image-1','var(--thm-c-logo), var(--thm-point), var(--thm-imgsrc)'],
    ['--conver-bg-image-2','var(--thm-bc-bg), var(--thm-imgsrc), var(--thm-bc-pn), var(--thm-bc-pn-l), var(--thm-bc-pn-r)'],
    ['--conver-background-size1',read('--thm-c-bg-size','light')],
    ['--conver-background-position1',read('--thm-c-bg-pos','light')],
    ['--conver-background-repeat1','no-repeat, repeat, no-repeat'],
    ['--conver-background-size2',read('--thm-bc-bg-size','light')],
    ['--conver-background-position2',read('--thm-bc-bg-pos','light')],
    ['--conver-background-repeat2','no-repeat, no-repeat, no-repeat, no-repeat, no-repeat'],
    ['--thm-c-logo','var(--thm-c-logo-lg)'],
    ['--primary-color',read('--primary-color','light')],
    ['--v-input-focus-sd',translate(read('--v-input-focus-sd','light'))],
  ]);
  for(const name of ['--thm-c-bg-size','--thm-c-bg-pos','--thm-bc-bg-size','--thm-bc-bg-pos','--thm-c-t-pd'])
    common.set(name,read(name,'light'));
  css=replaceVariables(css,common).text;
  for(const [mode,side] of [['light','lg'],['dark','dk']]) {
    const switches=new Map();
    for(const n of [1,2]) {
      switches.set(`--v-theme${n}-on-background`,`var(--v-theme${n}-on-background-${side})`);
      switches.set(`--v-menu-item-bg-color-${n}`,n===1?`var(--pn-c-${side})`:`var(--ac-t${n}-${side})`);
      switches.set(`--v-menu-item-color-${n}`,`var(--ac-t${n}-a-${side})`);
    }
    css=replaceVariables(css,switches,{scope:mode}).text;
  }
  // Emit in both scopes: the host's dark adapter has higher specificity than :root.
  const neutralUI=new Map([
    ['--m-control-tint-scale','0.5'],
    ['--b3-body-background','var(--pn-c)'],
    ['--m-left-panel-bg-color','color-mix(in srgb, var(--d-bc) 65%, var(--pn-c))'],
    ['--m-ui-document-tab-current-bg','var(--d-bc)'],
    ['--m-ui-document-tab-hover-bg','color-mix(in srgb, var(--d-fc) 4%, var(--pn-c))'],
    ['--m-ui-tab-current-bg','color-mix(in srgb, var(--pn-c) 50%, var(--d-bc))'],
    ['--m-ui-tab-hover-bg','color-mix(in srgb, var(--pn-c) 30%, var(--d-bc))'],
    ['--m-ui-action-hover-bg','var(--m-control-content-hover-bg)'],
    ['--m-ui-action-active-bg','var(--m-control-content-selected-bg)'],
    ['--m-ui-av-hover-bg','color-mix(in srgb, var(--d-fc) 3%, var(--d-bc))'],
    ['--m-ui-av-selected-bg','color-mix(in srgb, var(--d-fc) 8%, var(--d-bc))'],
    ['--b3-av-hover','var(--m-ui-av-hover-bg)'],
    ['--b3-av-background-hl','var(--m-ui-av-selected-bg)'],
  ]);
  const consumerRoot=new Map([
    ['--v-brightness-dk','var(--v-cover-dark)'],
    ['--conver-em-bg-color','var(--ac-t2-fd)'],
    ...neutralUI,
  ]);
  // These assets have no counterparts in the old Fancy compatibility structure.
  // Require both sources and their shared counterparts before emitting aliases.
  const coverRoles=['--thm-c-logo','--thm-point','--thm-imgsrc','--thm-bc-bg'];
  for(const name of coverRoles)for(const [mode,side] of [['light','lg'],['dark','dk']]) {
    const source=`${name}-${side}`;
    consumerRoot.set(source,read(source,mode));
    provenance.push({name:source,mode,source});
  }
  for(const name of ['--thm-bc-pn','--thm-bc-pn-l','--thm-bc-pn-r'])consumerRoot.set(name,read(name,'light'));
  for(const name of coverRoles)consumerRoot.set(name,`var(${name}-lg)`);
  const consumerDark=new Map([...coverRoles.map(name=>[name,`var(${name}-dk)`]),...neutralUI]);
  consumerDark.set('--primary-color',read('--primary-color','dark'));
  const block=(selector,variables)=>`${selector} {\n${[...variables].map(([name,value])=>`  ${name}: ${value};`).join('\n')}\n}`;
  css+=`\n/* Note consumer sources: begin */\n${block(':root',consumerRoot)}\n${block('html[data-theme-mode="dark"]',consumerDark)}\n/* Note consumer sources: end */\n`;
  css=css.replace(/^\/\*[^\n]*\*\//,'/* mini-vlook Note — VLOOK 2026.10.1 light/dark/shared; explicit legacy adapters, tools/palette-sync.mjs --derive-note */');
  return {css,provenance};
}

export function verifyNotePalette(actual, skeleton, sources) {
  const {css,provenance}=buildNotePalette(skeleton,sources);
  const expected=parseCss(css,{lastDefinition:true}).defs;
  const current=parseCss(actual,{lastDefinition:true}).defs;
  const failures=[];
  for(const mode of ['light','dark'])for(const [name,{value}] of expected[mode]) {
    if(current[mode].get(name)?.value!==value) failures.push(`${mode} ${name}: missing or differs from source/explicit adapter`);
  }
  return {ok:!failures.length,failures,checked:[...expected.light.keys()].length+[...expected.dark.keys()].length,provenance};
}
