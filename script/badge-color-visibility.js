import {badgeContainsSelection, isInlineColorKind, parseVlookColorGroups} from './badge-groups.js';
import {resolveVlookColor, VLookPluginEnter} from './theme-vlook-plugin.js';
import {addParagraphRules, paragraphContext, paragraphDemoRules, paragraphFormat} from './paragraph-style.js';

function inlineColorStyle(kind, {key, emphasis, colors}) {
  const colorName = key.toLowerCase().replace(/!$/, '');
  if (kind === 'inline-mark') {
    const tint = emphasis ? `color-mix(in srgb, ${colors.nameBgColor} 45%, transparent)`
      : `var(--ac-${colorName}-fd, ${colors.onlyValueBgColor})`;
    const band = `box-shadow:0 -.625em 0 0 ${tint} inset!important;`;
    return emphasis ? `${band}background-color:transparent!important;-webkit-box-decoration-break:clone;box-decoration-break:clone;` : band;
  }

  let style = '';
  if (emphasis) {
    const ink = kind === 'inline-u' ? `var(--mv-inline-underline-ink-${colorName}, ${colors.nameColor})` : colors.nameColor;
    style = `color:${ink}!important;background-color:${colors.nameBgColor}!important;`;
  } else {
    style = `color:${colors.onlyValueColor}!important;`;
  }
  if (kind === 'inline-u') {
    style += `border-bottom:${emphasis ? 2 : 1}px solid currentColor!important;padding-inline:0!important;text-decoration-line:none!important;`;
    if (emphasis) style += '-webkit-box-decoration-break:clone;box-decoration-break:clone;';
  }
  if (kind === 'inline-sup' || kind === 'inline-sub') {
    style += 'opacity:1!important;';
  }
  return style;
}

// C73: cache groups per editable fragment and share identical head-only CSS
// templates. Reparse only changed fragments; never mark persisted note DOM.
export function createBadgeColorVisibility() {
  const style=document.createElement('style');style.dataset.mvBadgeColorVisibility='';
  style.textContent='.protyle-wysiwyg span[data-type~="em"][data-type~="sub"]:not(.av *) { caret-color:#202124; }'+paragraphDemoRules();
  document.head.append(style);
  const selectionStyle=document.createElement('style');selectionStyle.dataset.mvBadgeSelection='';document.head.append(selectionStyle);
  const baseCSS=style.textContent, states=new Map(),dirty=new Set();let sheet=style.sheet,rebuildPending=false;
  const baseRuleCount=sheet.cssRules.length;
  let scoped=true;
  try{const probe=sheet.insertRule('@scope (body) {}',sheet.cssRules.length);sheet.deleteRule(probe);}catch{scoped=false;}
  let frame, destroyed=false, composing=false, discoverNeeded=true, selectionNeeded=true;
  let openRows=new Set(),openCodes=new Set();
  const scopes='.protyle-wysiwyg [contenteditable]';
  function domPath(element) {
    const parts=[];let node=element;
    while(node && node!==document.documentElement){
      if(node===document.body){parts.unshift('body');return parts.join(' > ');}
      if(node.id){parts.unshift(`#${CSS.escape(node.id)}`);return parts.join(' > ');}
      parts.unshift(`:nth-child(${[...node.parentElement.children].indexOf(node)+1})`);node=node.parentElement;
    }
    return `html > ${parts.join(' > ')}`;
  }
  function selector(element) {
    const block=element.parentElement,root=element.closest('.protyle-wysiwyg');
    if(root && block.hasAttribute('data-node-id'))return `${domPath(root)} [data-node-id="${CSS.escape(block.getAttribute('data-node-id'))}"] > :nth-child(${[...block.children].indexOf(element)+1})`;
    return domPath(element);
  }
  function discover() {
    for(const [scope,state] of states){
      if(!scope.isConnected || !scope.matches(scopes) || scope.closest('.av')){
        rebuildPending=true;
        states.delete(scope);dirty.delete(scope);
      }
    }
    for(const scope of document.querySelectorAll(scopes)){
      if(scope.closest('.av'))continue;
      if(!states.has(scope)){
        states.set(scope,{rule:null,groups:[],prefix:'',signature:'',paragraph:null});dirty.add(scope);rebuildPending=true;
      }
      const state=states.get(scope),prefix=selector(scope),paragraph=paragraphContext(scope);
      if (paragraph !== state.paragraph) { state.paragraph = paragraph; dirty.add(scope); }
      if(prefix!==state.prefix){
        if(state.prefix)rebuildPending=true;
        state.prefix=prefix;dirty.add(scope);
      }
    }
  }
  function selectionState() {
    openRows=new Set();openCodes=new Set();
    const selection=document.getSelection();
    if(selection?.rangeCount && document.activeElement?.closest('.protyle-wysiwyg')){
      const range=selection.getRangeAt(0);
      if(selection.isCollapsed){
        const node=selection.focusNode,element=node?.nodeType===1?node:node?.parentElement;
        const scope=element?.closest('[contenteditable]');if(states.has(scope))openRows.add(scope);
      }else{
        for(const scope of states.keys())if(range.intersectsNode(scope))openRows.add(scope);
      }
      for(const scope of openRows){
        for(const group of states.get(scope).groups)if(badgeContainsSelection(group,selection))openCodes.add(group.code);
      }
    }
    const selectors=[];
    for(const scope of openRows){
      const state=states.get(scope);
      for(const group of state.groups)if(group.color){
        const color=`${state.prefix} > :nth-child(${[...scope.children].indexOf(group.color)+1})`;
        selectors.push(`html[data-mv-content-badge-color-visibility="cursor"] ${color}`);
        if(openCodes.has(group.code))selectors.push(`html[data-mv-content-badge-color-visibility="item"] ${color}`);
      }
    }
    const expand=['display','box-sizing','font-size','line-height','width','height','min-width','padding','margin-inline','vertical-align','border','border-radius','overflow'].map(p=>`${p}:revert-layer!important;`).join('');
    const css=selectors.length?`@layer mv-badge-collapse-c73 {${selectors.join(',')}{${expand}} ${selectors.flatMap(s=>[s+'::before',s+'::after']).join(',')}{display:revert-layer!important;}}`:'';
    if(selectionStyle.textContent!==css)selectionStyle.textContent=css;
  }
  const dot='display:inline-block!important;box-sizing:border-box;font-size:0!important;line-height:0!important;width:6px!important;height:6px!important;min-width:0!important;padding:0!important;margin-inline:3px;vertical-align:middle;border:0;border-radius:50%;overflow:hidden;';
  function render(scope){
    const state=states.get(scope);if(!state)return;
    const prefix=scoped?':scope':state.prefix,positions=new Map([...scope.children].map((node,i)=>[node,i+1]));
    const at=node=>`${prefix} > span[data-type]:nth-child(${positions.get(node)})`;
    const rules=[];
    const add=(sel,body)=>rules.push(`${sel}{${body}}`);
    const block = scope.closest('[data-node-id]');
    const appliedValues = block && state.groups.some(group => isInlineColorKind(group.kind))
      ? VLookPluginEnter.manualColors?.appliedValues(block) : null;
    const appliedColor = ({code,color}) => resolveVlookColor((appliedValues?.has(code) ? appliedValues.get(code) : color?.textContent) ?? '');
    const paragraph = paragraphFormat(scope,state.paragraph,state.groups,appliedColor);
    if (paragraph) {
      const paintedMarks = paragraph === 'mark'
        ? state.groups.filter(group => group.kind === 'inline-mark' && appliedColor(group)).map(group => at(group.code)) : [];
      addParagraphRules(add,prefix,paragraph,paintedMarks);
    }
    for(const group of state.groups){
      const {kind,head,code,tail,color,members}=group;
      if(kind === 'badge' && (head || tail)){
        add(at(code),`color:var(--theme-wzline-valueColor);background:var(--theme-wzline-valueBgColor);border-radius:${head?'0':'5px'} ${tail?'0':'5px'} ${tail?'0':'5px'} ${head?'0':'5px'};`);
        add(`${at(code)}:hover`,'filter:brightness(1.5);');
      }
      for(const member of kind === 'badge' ? [head,tail].filter(Boolean) : []){
        add(at(member),`font:var(--v-f-w-text) .875em/1.5 var(--b3-font-family-code);color:var(--theme-wzline-nameColor);background:var(--theme-wzline-nameBgColor);padding:4px 5px;line-height:1;margin:0;display:inline-block;text-align:inherit;border-radius:${member===head?'5px 0 0 5px':'0 5px 5px 0'};`);
        add(`${at(member)}:hover`,'filter:brightness(1.2);');
      }
      if (isInlineColorKind(kind)) {
        const applied = appliedColor(group);
        if (applied) add(at(code), inlineColorStyle(kind, applied));

        const chip = resolveVlookColor(color?.textContent);
        if (!chip || group.delimiters) continue;
        add(at(color), `background-color:${chip.colors.nameBgColor};color:${chip.colors.nameColor};`);
      }
      if(!color)continue;
      if (kind === 'code-phonetic') {
        add(at(color), 'color:var(--theme-wzline-valueColor);background:color-mix(in srgb,var(--theme-wzline-valueBgColor) 35%,white);padding:1px 3px!important;line-height:.8;');
      }
      const hover=members.map(node=>`:nth-child(${positions.get(node)})`).join(',');
      const collapsed=[];
      collapsed.push(`:where(html[data-mv-content-badge-color-visibility="cursor"] ${prefix}:not(:hover) > :nth-child(${positions.get(color)}))`);
      collapsed.push(`:where(html[data-mv-content-badge-color-visibility="item"] ${prefix}:not(:has(> :is(${hover}):hover)) > :nth-child(${positions.get(color)}))`);
      if(collapsed.length){
        rules.push(`@layer mv-badge-collapse-c73 {${collapsed.join(',')}{${dot}} ${collapsed.flatMap(sel=>[`${sel}::before`,`${sel}::after`]).join(',')}{display:none!important;}}`);
      }
    }
    const signature=rules.join('');if(signature===state.signature)return;
    state.signature=signature;
    if(scoped){rebuildPending=true;return;}
    if(state.rule && !rebuildPending){
      const index=[...sheet.cssRules].indexOf(state.rule);
      sheet.deleteRule(index);sheet.insertRule(ruleText(state),index);state.rule=sheet.cssRules[index];
    }
  }
  const ruleText=state=>`${scoped?`@scope (${state.prefix})`:'@media all'} {${state.signature}}`;
  function update(){
    frame=undefined;if(destroyed)return;
    if(discoverNeeded){discoverNeeded=false;discover();}
    if(dirty.size)selectionNeeded=true;
    for(const scope of dirty){const state=states.get(scope);if(state){state.groups=parseVlookColorGroups(scope);render(scope);}}
    dirty.clear();
    if(selectionNeeded && !composing){selectionNeeded=false;selectionState();}
    if(rebuildPending){
      // Parse initial/structural batches once, rather than repeatedly rebuilding
      // the browser rule set for thousands of individual insertRule calls.
      rebuildPending=false;
      if(scoped){
        // Identical layouts share a scope rule. A long note with 1000 equal
        // badges needs one role template instead of 1000 competing templates.
        const buckets=new Map();
        for(const state of states.values())if(state.signature){
          if(!buckets.has(state.signature))buckets.set(state.signature,[]);
          buckets.get(state.signature).push(state.prefix);
        }
        style.textContent=baseCSS+[...buckets].map(([rules,prefixes])=>`@scope (:is(${prefixes.join(',')})) {${rules}}`).join('');
        sheet=style.sheet;
      }else{
        style.textContent=baseCSS+[...states.values()].map(ruleText).join('');sheet=style.sheet;
        let index=baseRuleCount;for(const state of states.values())state.rule=sheet.cssRules[index++];
      }
    }
  }
  const schedule=()=>{if(!destroyed && frame===undefined)frame=requestAnimationFrame(update);};
  const onSelection=()=>{selectionNeeded=true;schedule();};
  function onColorCommit(event) {
    for (const scope of event.target.querySelectorAll('[contenteditable]')) {
      if (states.has(scope)) dirty.add(scope);
    }
    if (dirty.size) schedule();
  }
  const onStart=()=>{selectionState();composing=true;};
  const onEnd=()=>{composing=false;onSelection();};
  const relevant=node=>node?.nodeType===1 && (node.matches('.protyle-wysiwyg') || node.querySelector('.protyle-wysiwyg'));
  const observer=new MutationObserver(records=>{
    for(const record of records){
      const target=record.target.nodeType===1?record.target:record.target.parentElement;
      if (record.attributeName === 'custom-f') {
        if (target?.closest('.protyle-wysiwyg')) {
          for (const scope of states.keys()) if (target.contains(scope)) dirty.add(scope);
        }
      }
      const scope=target?.closest('[contenteditable]');
      if(scope?.closest('.protyle-wysiwyg') && !scope.closest('.av')){
        if(states.has(scope))dirty.add(scope);else discoverNeeded=true;
        selectionNeeded=true;
      }else if(target?.closest('.protyle-wysiwyg') || [...record.addedNodes,...record.removedNodes].some(relevant))discoverNeeded=true;
    }
    if(dirty.size || discoverNeeded)schedule();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-type','data-node-id','contenteditable','custom-f']});
  for(const event of ['selectionchange','focusin','focusout','input'])document.addEventListener(event,onSelection);
  document.addEventListener('mv-vlook-color-commit',onColorCommit);
  document.addEventListener('compositionstart',onStart);document.addEventListener('compositionend',onEnd);
  update();
  return {destroy(){
    destroyed=true;if(frame!==undefined)cancelAnimationFrame(frame);observer.disconnect();
    for(const event of ['selectionchange','focusin','focusout','input'])document.removeEventListener(event,onSelection);
    document.removeEventListener('mv-vlook-color-commit',onColorCommit);
    document.removeEventListener('compositionstart',onStart);document.removeEventListener('compositionend',onEnd);
    states.clear();dirty.clear();style.remove();selectionStyle.remove();
  }};
}
