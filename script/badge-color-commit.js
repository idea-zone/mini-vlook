// C74: native Markdown conversion can replace every inline node after input.
// Keep an edit-block baseline, observe only roots containing pending user edits,
// and reconcile declared color values after the editing selection leaves a badge.
export function createBadgeColorCommit({resolveGroups, apply, normalizeValue = value => value, owner=window.theme}) {
  owner?.destroyBadgeColorCommit?.();
  const sessions=new Set();let timer,expiry,composing=false,destroyed=false;
  const clean=node=>node?.textContent.replace(/[\u200b-\u200d\u2060\ufeff]/g,'').trim() || '';
  const blockFor=node=>node?.closest?.('[data-node-id]');
  const element=node=>node?.nodeType===1?node:node?.parentElement;
  function mutations(records){
    for(const session of sessions)if(records.some(r=>{
      if(!session.root.contains(r.target))return false;
      if(blockFor(element(r.target))?.getAttribute('data-node-id')===session.id)return true;
      const selector=`[data-node-id="${CSS.escape(session.id)}"]`;
      return [...r.addedNodes,...r.removedNodes].some(node=>node.nodeType===1&&(node.matches(selector)||node.querySelector(selector)));
    })){session.changed=true;session.revision++;touch(session);}
    if(records.length)schedule();
  }
  const observer=new MutationObserver(mutations);
  function watch(){
    mutations(observer.takeRecords());
    observer.disconnect();
    for(const root of new Set([...sessions].map(s=>s.root)))if(root.isConnected)
      observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-type','data-node-id']});
  }
  function locate(session){return session.root.isConnected?session.root.querySelector(`[data-node-id="${CSS.escape(session.id)}"]`):null;}
  function snapshot(session){
    const block=locate(session);if(!block)return [];
    return resolveGroups(block).map(record=>({
      ...record,
      value:normalizeValue(record.color ? clean(record.color) : null, record),
      fingerprint:record.source ?? clean(record.code),
    }));
  }
  function notifyColorCommit(session) {
    locate(session)?.dispatchEvent(new Event('mv-vlook-color-commit', {bubbles:true}));
  }
  function prune(){
    clearTimeout(expiry);expiry=undefined;const now=Date.now();let next=Infinity,removed=false;
    for(const session of sessions){
      const editing=session.pending&&match(snapshot(session),session.baseline).some(({group,baseline})=>group.value!==baseline.value&&holds(group));
      if(!session.root.isConnected || (session.until<=now&&!session.saving&&!editing&&!session.baseline.some(g=>g.failed))){sessions.delete(session);removed=true;}
      else if(session.until>now)next=Math.min(next,session.until);
    }
    if(removed)watch();if(Number.isFinite(next))expiry=setTimeout(prune,Math.max(1,next-now));
  }
  function touch(session){session.until=Date.now()+5000;clearTimeout(expiry);expiry=setTimeout(prune,5000);}
  function remember(event,before){
    const target=element(event.target),selection=document.getSelection();
    if(!target?.closest('.protyle-wysiwyg') || target.closest('.av'))return;
    const focus=element(selection?.focusNode);
    const candidates=new Set([blockFor(target),blockFor(focus)].filter(Boolean));
    if(before && selection?.rangeCount&&!selection.isCollapsed){
      const range=selection.getRangeAt(0),scope=element(range.commonAncestorContainer);
      for(const editable of scope.querySelectorAll('[data-node-id] > [contenteditable="true"]'))
        if(range.intersectsNode(editable))candidates.add(blockFor(editable));
    }
    for(const block of candidates){
      const root=block.closest('.protyle-wysiwyg');if(!root || block.closest('.av'))continue;
      const id=block.getAttribute('data-node-id');if(!id)continue;
      let session=[...sessions].find(s=>s.root===root&&s.id===id);
      if(!session){
        session={root,id,baseline:[],revision:0,changed:false,pending:false};
        if(before)session.baseline=snapshot(session);
        sessions.add(session);watch();
      }
      if(!before){session.revision++;session.changed=true;}
      touch(session);
    }
  }
  function holds(group){
    const selection=document.getSelection();
    return !!(selection?.rangeCount&&document.activeElement?.closest('.protyle-wysiwyg')&&group.spans.some(s=>selection.getRangeAt(0).intersectsNode(s.dom)));
  }
  function match(groups,old){
    const used=new Set();
    return groups.map((group,i)=>{
      let baseline=old.find(g=>!used.has(g)&&g.kind===group.kind&&g.code===group.code);
      if(!baseline && old.length===groups.length && old[i]?.kind===group.kind && !used.has(old[i]))baseline=old[i];
      if(!baseline){const candidates=old.filter(g=>!used.has(g)&&g.kind===group.kind&&g.fingerprint===group.fingerprint);if(candidates.length===1)baseline=candidates[0];}
      if(!baseline)baseline={...group,value:null};
      used.add(baseline);return {group,baseline};
    });
  }
  async function flush(){
    timer=undefined;if(destroyed||composing)return;
    for(const session of sessions){
      if(session.saving || (!session.changed&&!session.pending))continue;
      session.changed=false;
      const groups=snapshot(session);
      // Retain the bounded session through transient empty DOM during native spin.
      if(!groups.length)continue;
      const pairs=match(groups,session.baseline);session.baseline=pairs.map(p=>p.baseline);session.pending=false;
      const revision=session.revision;let saved=false;
      for(const {group,baseline} of pairs){
        if(destroyed || revision!==session.revision){session.changed=true;break;}
        if(group.value===baseline.value)continue;
        session.pending=true;
        if(holds(group)){baseline.failed=false;continue;}
        if(baseline.failed)continue;
        session.saving=true;const menuVersion=baseline.menuVersion;
        try{
          await apply(group.color,group);
          saved=true;
          if(menuVersion===baseline.menuVersion){
            baseline.value=group.value;
            notifyColorCommit(session);
          }
        }catch(error){
          baseline.failed=true;
          console.warn('[Mini-VLOOK] Manual badge color save failed; re-enter to retry',error);
        }finally{session.saving=false;if(!destroyed)touch(session);}
      }
      session.pending=pairs.some(({group,baseline})=>group.value!==baseline.value);
      // Once a user edit has committed, later host/remote replacements are not
      // new manual edits. The next capture event takes a fresh baseline.
      if(saved&&!session.pending&&!session.changed&&revision===session.revision){sessions.delete(session);watch();}
      if(session.changed)schedule();
    }
  }
  function schedule(){if(!destroyed&&timer===undefined)timer=setTimeout(flush,0);}
  const onBefore=event=>remember(event,true);
  const onInput=event=>{remember(event,false);schedule();};
  const onKey=event=>{if(['Backspace','Delete','Enter'].includes(event.key)||(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey))onBefore(event);};
  const onStart=event=>{composing=true;onBefore(event);};
  const onEnd=event=>{composing=false;onInput(event);};
  // Capture runs before SiYuan's own keyboard/cut handlers remove or replace nodes.
  for(const name of ['beforeinput','paste','cut','drop'])document.addEventListener(name,onBefore,true);
  document.addEventListener('keydown',onKey,true);document.addEventListener('input',onInput,true);
  document.addEventListener('compositionstart',onStart,true);document.addEventListener('compositionend',onEnd,true);
  document.addEventListener('selectionchange',schedule);document.addEventListener('focusout',schedule);
  function destroy(){
    destroyed=true;clearTimeout(timer);clearTimeout(expiry);observer.disconnect();sessions.clear();
    for(const name of ['beforeinput','paste','cut','drop'])document.removeEventListener(name,onBefore,true);
    document.removeEventListener('keydown',onKey,true);document.removeEventListener('input',onInput,true);
    document.removeEventListener('compositionstart',onStart,true);document.removeEventListener('compositionend',onEnd,true);
    document.removeEventListener('selectionchange',schedule);document.removeEventListener('focusout',schedule);
    owner?.eventTarget?.removeEventListener('destroy',destroy);
    if(owner?.destroyBadgeColorCommit===destroy)delete owner.destroyBadgeColorCommit;
  }
  if(owner)owner.destroyBadgeColorCommit=destroy;
  owner?.eventTarget?.addEventListener('destroy',destroy,{once:true});
  return {destroy,
    appliedValues(block) {
      const session = [...sessions].find(s => s.id === block.dataset.nodeId && s.root.contains(block));
      if (!session) return new Map();
      return new Map(match(snapshot(session), session.baseline)
        .filter(({group, baseline}) => group.value !== baseline.value)
        .map(({group, baseline}) => [group.code, baseline.value]));
    },
    forget(color){
    for(const session of sessions){
      const groups=snapshot(session),pair=match(groups,session.baseline).find(p=>p.group.color===color);
      if(pair){pair.baseline.value=pair.group.value;pair.baseline.failed=false;pair.baseline.menuVersion=(pair.baseline.menuVersion||0)+1;
        if(!session.baseline.includes(pair.baseline))session.baseline.push(pair.baseline);session.changed=true;session.revision++;notifyColorCommit(session);schedule();}
    }
  }};
}
