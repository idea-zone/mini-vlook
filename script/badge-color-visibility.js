import {badgeContainsSelection, isInlineColorKind, parseVlookColorGroups, usesInlineColorTail} from './badge-groups.js';
import {resolveVlookColor, VLookPluginEnter} from './theme-vlook-plugin.js';
import {addParagraphRules, paragraphContext, paragraphDemoRules, paragraphFormat} from './paragraph-style.js';
import {createLinkButtonIcons, createPreviewFootnoteLinks, isButtonOnlyParagraph, linkButtonColorStyle, linkButtonExclusions, previewButtonGroups, previewButtonLink} from './link-button.js';

const defaultSingleTagAccent = 'var(--theme-wzline-only-nameColor)';

function addSingleTagRules(add, selector, outline, selected) {
  add(selector, `color:color-mix(in srgb,var(--m-d-fc) 80%,${defaultSingleTagAccent});font-weight:var(--v-f-w-bd);
    background-color:color-mix(in srgb,var(--theme-wzline-only-nameBgColor) var(--mv-tag-single-fill-strength),var(--m-d-bc));`);
  if (!selected) {
    // A standalone color-code label already has its own paint rules.
    add(`${outline}:where(:not([custom-tag-color]))`,
      `color:color-mix(in srgb,var(--m-d-fc) 80%,${defaultSingleTagAccent})!important;
      background-color:transparent!important;box-shadow:inset 0 0 0 1px ${defaultSingleTagAccent};`);
    return;
  }
  const {nameBgColor, nameColor, onlyValueColor} = selected.colors;
  const documentBackground = 'var(--m-d-bc)';
  if (selected.emphasis) {
    const colorName = selected.key.slice(0, -1).toLowerCase();
    const ink = ['ye', 'pk', 'gd'].includes(colorName) ? '#000' : nameColor;
    add(outline, `color:${ink}!important;background-color:${nameBgColor}!important;
      border:1px solid ${documentBackground}!important;box-shadow:none!important;`);
  } else {
    add(outline, `color:${onlyValueColor}!important;background-color:${documentBackground}!important;
      border:1px solid currentColor!important;box-shadow:none!important;`);
  }
}

function addMultiTagRules(add, {head, code, tail}, accent = 'var(--theme-wzline-nameBgColor)') {
  const radius = 'var(--mv-tag-radius)';
  const start = head ? '0' : radius;
  const end = tail ? '0' : radius;
  add(code, `--theme-wzline-valueColor:var(--m-d-fc);
    --theme-wzline-valueBgColor:color-mix(in srgb,${accent} var(--mv-tag-value-tint),var(--m-d-bc));
    color:var(--theme-wzline-valueColor);background-color:var(--theme-wzline-valueBgColor);
    border:1px solid var(--mv-tag-frame,${accent});border-radius:${start} ${end} ${end} ${start};
    padding:3px 5px;`);
  add(`${code}:hover`, 'filter:brightness(1.2);');
  for (const [member, side, offset, corners, shape] of [
    [head, 'start', 'left', `${radius} 0 0 ${radius}`, '0 0,100% 0,0 100%'],
    [tail, 'end', 'right', `0 ${radius} ${radius} 0`, '100% 0,100% 100%,0 100%'],
  ]) {
    if (!member) continue;
    add(code, `border-inline-${side}-color:transparent;padding-inline-${side}:calc(5px + var(--mv-tag-seam));`);
    add(member, `font:var(--v-f-w-text) .875em/1 var(--b3-font-family-code);display:inline-block;position:relative;
      color:var(--theme-wzline-nameColor);background-color:var(--theme-wzline-nameBgColor);
      border:1px solid transparent;border-radius:${corners};padding:3px 5px;margin:0;text-align:inherit;`);
    add(`${member}:hover`, 'filter:brightness(1.2);');
    add(`${member}::after`, `content:var(--mv-tag-seam-content);position:absolute;z-index:1;pointer-events:none;
      inset-block:-1px;${offset}:100%;width:var(--mv-tag-seam);
      background:inherit;clip-path:polygon(${shape});`);
  }
}

function tagDemoRules() {
  const rules = [];
  const add = (selector, body) => rules.push(`${selector}{${body}}`);
  const demo = '.mv-tag-settings__sample';
  addSingleTagRules(add, `${demo}[data-mv-single-tag-demo] > span[data-type]`, `${demo}[data-mv-single-tag-demo="outline"] > span`);
  addMultiTagRules(add, {
    head: `${demo}[data-mv-multi-tag-demo] > .mv-tag-settings__head`,
    code: `${demo}[data-mv-multi-tag-demo] > span[data-type]`,
  });
  return rules.join('');
}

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

const renderAttribute = 'data-mv-badge-render';

// The native clipboard and storage round trips are verified for SiYuan 3.8.12.
export function createBadgeColorVisibility({
  directTargets = window.siyuan?.config?.system?.kernelVersion === '3.8.12',
} = {}) {
  const style=document.createElement('style');style.dataset.mvBadgeColorVisibility='';
  style.textContent='.protyle-wysiwyg span[data-type~="em"][data-type~="sub"]:not(.av *) { caret-color:#202124; }'+paragraphDemoRules()+tagDemoRules();
  document.head.append(style);
  const selectionStyle=document.createElement('style');selectionStyle.dataset.mvBadgeSelection='';document.head.append(selectionStyle);
  const baseCSS=style.textContent, states=new Map(),dirty=new Set();let sheet=style.sheet,rebuildPending=false, editedRules=false;
  const baseRuleCount=sheet.cssRules.length;
  let scoped=true;
  try{const probe=sheet.insertRule('@scope (body) {}',sheet.cssRules.length);sheet.deleteRule(probe);}catch{scoped=false;}
  let frame, destroyed=false, composing=false, discoverNeeded=true, selectionNeeded=true;
  let selectionScope;
  let openRows=new Set(),openCodes=new Set();
  const scopes='.protyle-wysiwyg [contenteditable]';
  const dirtyEditors = new Set();
  const renderIds = new WeakMap();
  const withheldTargets = new Map();
  let nextRenderId = 0;
  let transferFrame;
  let pathContainers = new WeakSet();
  const iconRules = createLinkButtonIcons();
  const previewFootnotes = createPreviewFootnoteLinks();
  const directSelector = node => `[${renderAttribute}="${renderIds.get(node)}"]`;
  function syncRenderTargets(state, targets) {
    for (const node of state.targets) if (!targets.has(node)) {
      if (node.getAttribute(renderAttribute) === renderIds.get(node)) node.removeAttribute(renderAttribute);
    }
    for (const node of targets) {
      const id = renderIds.get(node);
      if (node.getAttribute(renderAttribute) !== id) node.setAttribute(renderAttribute, id);
    }
    state.targets = targets;
  }
  function clearCopiedTargets(root) {
    if (root.nodeType !== 1) return;
    const clear = node => {
      if (node.hasAttribute(renderAttribute) && node.getAttribute(renderAttribute) !== renderIds.get(node)) {
        node.removeAttribute(renderAttribute);
      }
    };
    clear(root);
    if (root.firstElementChild) {
      for (const node of root.querySelectorAll(`[${renderAttribute}]`)) clear(node);
    }
  }
  function withholdTransferTargets() {
    // SiYuan can embed the live block HTML in its rich clipboard format.
    for (const state of states.values()) for (const node of state.targets) {
      const id = renderIds.get(node);
      if (node.getAttribute(renderAttribute) !== id) continue;
      node.removeAttribute(renderAttribute);
      withheldTargets.set(node, {state,id});
    }
    if (!withheldTargets.size || transferFrame !== undefined) return;
    // Trusted input can run microtasks between the capture and editor listeners.
    transferFrame = requestAnimationFrame(() => {
      transferFrame=undefined;
      for (const [node, {state,id}] of withheldTargets) {
        if (state.targets.has(node) && node.closest('.protyle-wysiwyg') && node.isConnected) {
          node.setAttribute(renderAttribute, id);
        }
      }
      withheldTargets.clear();
    });
  }
  function createSelectorCache() {
    const paths = new Map(), positions = new Map();
    function position(element) {
      const parent = element.parentElement;
      pathContainers.add(parent);
      if (!positions.has(parent)) positions.set(parent, new Map([...parent.children].map((child, index) => [child, index + 1])));
      return `:nth-child(${positions.get(parent).get(element)})`;
    }
    function path(element) {
      if (element === document.body) return 'body';
      if (element === document.documentElement) return 'html';
      if (element.id) return `#${CSS.escape(element.id)}`;
      if (!paths.has(element)) paths.set(element, `${path(element.parentElement)} > ${position(element)}`);
      return paths.get(element);
    }
    return element => {
      const block = element.parentElement, root = block.closest('.protyle-wysiwyg');
      const id = block.getAttribute('data-node-id');
      if (!root || id === null) return {prefix: path(element)};
      const anchor = path(root);
      const blockSelector = `[data-node-id="${CSS.escape(id)}"]`;
      const member = '[contenteditable]' + position(element);
      return {prefix: `${anchor} ${blockSelector} > ${member}`, anchor, blockSelector, member};
    };
  }
  function scopeStarts(locations) {
    const starts = [], anchors = new Map();
    for (const {prefix, anchor, blockSelector, member} of locations) {
      if (!anchor) {
        starts.push(prefix);
        continue;
      }
      if (!anchors.has(anchor)) anchors.set(anchor, new Map());
      const children = anchors.get(anchor);
      if (!children.has(member)) children.set(member, []);
      children.get(member).push(blockSelector);
    }
    for (const [anchor, children] of anchors) {
      for (const [member, blocks] of children) {
        const parent = blocks.length === 1 ? blocks[0] : `:is(${blocks.join(',')})`;
        starts.push(`${anchor} ${parent} > ${member}`);
      }
    }
    return starts.join(',');
  }
  function discover(selector, editor) {
    const previews = new Set();
    if (!editor) {
      pathContainers = new WeakSet();
      previewFootnotes.scan();
      for (const link of document.querySelectorAll(previewButtonLink)) {
        if (link.closest('.protyle-wysiwyg,' + linkButtonExclusions)) continue;
        previews.add((link.parentElement.matches('em,strong,b,i') ? link.parentElement : link).parentElement);
      }
    }
    const candidates = editor ? editor.querySelectorAll('[contenteditable]') : document.querySelectorAll(scopes);
    for(const [scope,state] of states){
      if (editor && state.editor !== editor) continue;
      if(!scope.isConnected || (state.preview ? !previews.has(scope) : !scope.matches(scopes) || scope.closest('.av'))){
        if (state.signature) rebuildPending=true;
        if (state.groups.length) selectionNeeded=true;
        if (state.direct) syncRenderTargets(state, new Set());
        states.delete(scope);dirty.delete(scope);
      }
    }
    for(const scope of [...candidates, ...previews]){
      if(scope.closest('.av'))continue;
      const scopeEditor = scope.closest('.protyle-wysiwyg');
      if (editor && scopeEditor !== editor) continue;
      if(!states.has(scope)){
        const preview = previews.has(scope);
        states.set(scope,{rule:null,groups:[],location:null,signature:'',paragraph:null,preview,editor:scopeEditor,
          direct:directTargets && !preview,targets:new Set()});dirty.add(scope);
      }
      const state=states.get(scope),paragraph=state.preview || !scope.firstElementChild ? null : paragraphContext(scope);
      state.editor = scopeEditor;
      if (paragraph !== state.paragraph) { state.paragraph = paragraph; dirty.add(scope); }
      if (state.signature && !state.direct) {
        const location = selector(scope);
        if (location.prefix !== state.location.prefix) {
          rebuildPending = true;
          state.location = location;
          if (!scoped) dirty.add(scope);
          selectionNeeded = true;
        }
      }
    }
  }
  function selectionState(preferredScope) {
    openRows=new Set();openCodes=new Set();
    const selection=document.getSelection();
    if(selection?.rangeCount && document.activeElement?.closest('.protyle-wysiwyg')){
      const range=selection.getRangeAt(0);
      if(selection.isCollapsed){
        const node=selection.focusNode,element=node?.nodeType===1?node:node?.parentElement;
        const scope=element?.closest('[contenteditable]');if(states.get(scope)?.groups.length)openRows.add(scope);
      }else{
        if (preferredScope) {
          const state = states.get(preferredScope);
          if (state?.groups.length && !state.preview && range.intersectsNode(preferredScope)) openRows.add(preferredScope);
        } else {
          for(const [scope,state] of states)if(!state.preview && state.groups.length && range.intersectsNode(scope))openRows.add(scope);
        }
      }
      for(const scope of openRows){
        for(const group of states.get(scope).groups)if(badgeContainsSelection(group,selection))openCodes.add(group.code);
      }
    }
    const selectors=[], editLabels=[];
    for(const scope of openRows){
      const state=states.get(scope);
      if (!state.signature) continue;
      const child = node => state.direct
        ? state.targets.has(node) && directSelector(node)
        : state.location.prefix + ' > :nth-child(' + ([...scope.children].indexOf(node)+1) + ')';
      for (const group of state.groups) {
        if (group.kind === 'link-button' && openCodes.has(group.code)) {
          const label = child(group.code);
          if (label) editLabels.push(label);
        }
      }
      for(const group of state.groups)if(group.color){
        const color=child(group.color);
        if (!color) continue;
        selectors.push(`html[data-mv-content-badge-color-visibility="cursor"] ${color}`);
        if(openCodes.has(group.code))selectors.push(`html[data-mv-content-badge-color-visibility="item"] ${color}`);
      }
    }
    const expand=['display','box-sizing','font-size','line-height','width','height','min-width','padding','margin-inline','vertical-align','border','border-radius','overflow'].map(p=>`${p}:revert-layer!important;`).join('');
    const css=(selectors.length?`@layer mv-badge-collapse-c73 {${selectors.join(',')}{${expand}} ${selectors.flatMap(s=>[s+'::before',s+'::after']).join(',')}{display:revert-layer!important;}}`:'') +
      (editLabels.length ? editLabels.join(',')+'{--mv-link-icon-font:initial!important;--mv-link-icon-caption:none!important;--mv-link-icon-generated:none!important;}' : '');
    if(selectionStyle.textContent!==css)selectionStyle.textContent=css;
  }
  const dot='display:inline-block!important;box-sizing:border-box;font-size:0!important;line-height:0!important;width:6px!important;height:6px!important;min-width:0!important;padding:0!important;margin-inline:3px;vertical-align:middle;border:0;border-radius:50%;overflow:hidden;';
  function render(scope, selector){
    const state=states.get(scope);if(!state)return;
    if (!state.groups.length && !state.paragraph && !state.signature) return;
    const targets = new Set();
    const target = node => {
      targets.add(node);
      if (!renderIds.has(node)) renderIds.set(node, String(++nextRenderId));
      return directSelector(node);
    };
    const location = state.direct ? null : state.location ?? selector(scope);
    const prefix = state.direct ? target(scope) : scoped ? ':scope' : location.prefix;
    const positions = new Map([...scope.children].map((node,i)=>[node,i+1]));
    // Keep the cascade weight of :scope > span[data-type]:nth-child(...).
    const at = node => state.direct ? `span[data-type]:not(:root)${target(node)}` : `${prefix} > span[data-type]:nth-child(${positions.get(node)})`;
    const rules=[];
    const add=(sel,body)=>rules.push(`${sel}{${body}}`);
    const deemphasize = ':not(:where([align],[align] *,[style*="text-align"],[style*="text-align"] *,[custom-align],[custom-align] *))';
    if (isButtonOnlyParagraph(scope, state.groups, resolveVlookColor)) {
      add(prefix + ':where(html:not([data-mv-content-link-button-auto-center="false"]) *)' + deemphasize, 'text-align:center;');
    }
    const block = scope.closest('[data-node-id]');
    const appliedValues = block && state.groups.some(({kind, head, code, tail, color}) =>
      usesInlineColorTail(kind) || (kind === 'badge' && color && (code.style.backgroundColor || (!head && !tail))))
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
      if (kind === 'link-button') {
        const child = node => state.direct ? `:not(:root)${target(node)}` : prefix + ' > :nth-child(' + positions.get(node) + ')';
        const link = !state.preview || group.link === code ? child(code) : child(code) + ' > a';
        const label = !state.preview || group.label === group.link ? link : link + ' > :is(kbd,span[data-type~="kbd"])';
        const icon = iconRules(group.label ?? code, () => {
          if (!destroyed && states.get(scope) === state) { dirty.add(scope); schedule(); }
        }, group.source);
        if (icon) add(label, icon);
        const selected = appliedColor(group);
        if (selected) add(link, linkButtonColorStyle(selected));
        const chip = color && resolveVlookColor(color.textContent);
        if (state.preview) {
          if (chip && !group.delimiters) add(child(color), 'display:none;');
          continue;
        }
        if (!chip || group.delimiters) continue;
        add(at(color), `background-color:${chip.colors.nameBgColor};color:${chip.colors.nameColor};`);
      }
      if (kind === 'badge') {
        const selected = appliedColor(group);
        if (head || tail) {
          const accent = code.style.backgroundColor ? selected?.colors.nameBgColor : undefined;
          addMultiTagRules(add, {head: head && at(head), code: at(code), tail: tail && at(tail)}, accent);
        } else {
          addSingleTagRules(add, at(code), `${at(code)}:where(html[data-mv-content-single-tag-style="outline"] *)`, selected);
        }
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
      const chip = state.direct ? `span${target(color)}` : `span:where([data-type~="sub"]:nth-child(${positions.get(color)}))`;
      const collapsed=[
        `:where(html[data-mv-content-badge-color-visibility="cursor"] ${prefix}:not(:hover)) > ${chip}`,
        `:where(html[data-mv-content-badge-color-visibility="item"] ${prefix}:not(:has(> :is(${hover}):hover))) > ${chip}`,
      ];
      if(collapsed.length){
        rules.push(`@layer mv-badge-collapse-c73 {${collapsed.join(',')}{${dot}} ${collapsed.flatMap(sel=>[`${sel}::before`,`${sel}::after`]).join(',')}{display:none!important;}}`);
      }
    }
    const signature=rules.join('');
    if (state.direct) syncRenderTargets(state, signature ? targets : new Set());
    if(signature===state.signature)return;
    state.location = signature ? location : null;
    state.signature=signature;
    if (!signature || (scoped && !state.direct) || !state.rule) { rebuildPending = true; return; }
    if(!rebuildPending){
      const index=[...sheet.cssRules].indexOf(state.rule);
      sheet.deleteRule(index);sheet.insertRule(ruleText(state),index);state.rule=sheet.cssRules[index];
      editedRules=true;
    }
  }
  const ruleText=state=>`@media all {${state.signature}}`;
  function update(){
    frame=undefined;if(destroyed)return;
    const selector=createSelectorCache();
    if(discoverNeeded){discoverNeeded=false;discover(selector);}
    else for (const editor of dirtyEditors) discover(selector, editor);
    dirtyEditors.clear();
    if(dirty.size)selectionNeeded=true;
    for(const scope of dirty){
      const state=states.get(scope);
      if(!state)continue;
      state.groups=state.preview ? previewButtonGroups(scope, previewFootnotes)
        : scope.firstElementChild ? parseVlookColorGroups(scope) : [];
      state.paragraph = state.preview || !scope.firstElementChild ? null : paragraphContext(scope);
      render(scope, selector);
    }
    dirty.clear();
    if(selectionNeeded && !composing){
      selectionNeeded=false;
      const scope = selectionScope;
      selectionScope = undefined;
      selectionState(scope);
    }
    if(rebuildPending){
      // Parse initial/structural batches once, rather than repeatedly rebuilding
      // the browser rule set for thousands of individual insertRule calls.
      rebuildPending=false;
      const buckets=new Map(), pathRules=[];
      for (const state of states.values()) {
        if (!state.signature) { state.rule=null; continue; }
        if (scoped && !state.direct) {
          if(!buckets.has(state.signature))buckets.set(state.signature,[]);
          buckets.get(state.signature).push(state.location);
        } else pathRules.push(state);
      }
      const css=baseCSS+pathRules.map(ruleText).join('')+
        [...buckets].map(([rules,locations])=>`@scope (${scopeStarts(locations)}) {${rules}}`).join('');
      if (editedRules || style.textContent !== css) style.textContent=css;
      editedRules=false;
      sheet=style.sheet;
      for (let index=0;index<pathRules.length;index++) pathRules[index].rule=sheet.cssRules[baseRuleCount+index];
    }
  }
  const schedule=()=>{if(!destroyed && frame===undefined)frame=requestAnimationFrame(update);};
  const onSelection=event=>{
    selectionNeeded=true;
    if (event?.type === 'input') {
      const target = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
      selectionScope = target?.closest?.('[contenteditable]') || undefined;
    } else selectionScope = undefined;
    schedule();
  };
  function onColorCommit(event) {
    for (const scope of event.target.querySelectorAll('[contenteditable]')) {
      if (states.has(scope)) dirty.add(scope);
    }
    if (dirty.size) schedule();
  }
  const onStart=()=>{selectionState();composing=true;};
  const onEnd=()=>{composing=false;onSelection();};
  const surfaces = '.protyle-wysiwyg,.b3-typography';
  const relevant=node=>node.nodeType===1 && (node.matches(surfaces) || (node.firstElementChild && node.querySelector(surfaces)));
  const observer=new MutationObserver(records=>{
    for(const record of records){
      const target=record.target.nodeType===1?record.target:record.target.parentElement;
      const editor = target?.closest('.protyle-wysiwyg');
      if (directTargets && record.type === 'childList') {
        for (const node of record.addedNodes) clearCopiedTargets(node);
      }
      if (record.attributeName === 'custom-f' && editor) {
        for (const scope of target.querySelectorAll('[contenteditable]')) {
          if (states.has(scope)) dirty.add(scope);
        }
      }
      const scope=target?.closest('[contenteditable]');
      if(scope && editor && !scope.closest('.av')){
        // Plain text edits in a scope with no rendered VLOOK groups cannot
        // change the generated badge rules. Leave that scope out of the
        // frame so ordinary typing does not trigger a full inline parse.
        if (record.type === 'characterData' && states.get(scope)?.groups.length === 0
          && !target.closest('span[data-type],code,[custom-codelabel-wz-title],[custom-codelabel-wz-msg]')) continue;
        if(states.has(scope))dirty.add(scope);else dirtyEditors.add(editor);
        if (record.attributeName === 'contenteditable') dirtyEditors.add(editor);
        selectionNeeded=true;
      }else if(target?.closest('.b3-typography') && !target.closest(linkButtonExclusions)){
        let parent=target;
        while (parent && !states.get(parent)?.preview && !parent.matches('.b3-typography')) parent=parent.parentElement;
        if (states.get(parent)?.preview) dirty.add(parent);
        if (record.type !== 'characterData' || !states.get(parent)?.preview) discoverNeeded=true;
      }else if(record.type === 'attributes'){
        if (['contenteditable','data-node-id','data-type'].includes(record.attributeName) &&
          editor && !target.closest('.protyle-attr,.av')) dirtyEditors.add(editor);
      }else if(record.type === 'childList'){
        const changed = [...record.addedNodes,...record.removedNodes];
        if (changed.some(relevant) || (pathContainers.has(target) && !editor && changed.some(node => node.nodeType === 1))) {
          discoverNeeded=true;
        } else if (editor && !target.closest('.protyle-attr,.av') && changed.some(node => node.nodeType === 1)) {
          dirtyEditors.add(editor);
        }
      }
    }
    if(dirty.size || dirtyEditors.size || discoverNeeded)schedule();
  });
  observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-type','data-node-id','contenteditable','custom-f','href','data-href']});
  for(const event of ['selectionchange','focusin','focusout','input'])document.addEventListener(event,onSelection);
  document.addEventListener('mv-vlook-color-commit',onColorCommit);
  document.addEventListener('compositionstart',onStart);document.addEventListener('compositionend',onEnd);
  const transferEvents = ['copy','cut','dragstart'];
  if (directTargets) for (const event of transferEvents) window.addEventListener(event, withholdTransferTargets, true);
  update();
  return {destroy(){
    destroyed=true;if(frame!==undefined)cancelAnimationFrame(frame);observer.disconnect();
    for(const event of ['selectionchange','focusin','focusout','input'])document.removeEventListener(event,onSelection);
    document.removeEventListener('mv-vlook-color-commit',onColorCommit);
    document.removeEventListener('compositionstart',onStart);document.removeEventListener('compositionend',onEnd);
    if (directTargets) for (const event of transferEvents) window.removeEventListener(event, withholdTransferTargets, true);
    if (transferFrame !== undefined) cancelAnimationFrame(transferFrame);
    withheldTargets.clear();
    for (const state of states.values()) if (state.direct) syncRenderTargets(state, new Set());
    previewFootnotes.destroy();states.clear();dirty.clear();dirtyEditors.clear();style.remove();selectionStyle.remove();
  }};
}
