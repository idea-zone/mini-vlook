// C76: original status nodes/events remain host-owned. Geometry is refreshed by
// the shell's existing frame scheduler, never by polling the editor.
export function createStatusCapsule(layouts, refresh) {
  const doc=layouts.ownerDocument, win=doc.defaultView;
  const names=['--mv-status-right','--mv-status-bottom','--mv-status-max-width'];
  const editors=new Map();
  let status, original, center;
  const visible=e=>e?.isConnected&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0;
  const save=(e,keys)=>keys.map(k=>[k,e.style.getPropertyValue(k),e.style.getPropertyPriority(k)]);
  const restore=(e,values)=>values.forEach(([k,v,p])=>v?e.style.setProperty(k,v,p):e.style.removeProperty(k));
  const attr=(e,k,v)=>v===null?e.removeAttribute(k):e.setAttribute(k,v);
  const set=(e,k,v)=>{if(e.style.getPropertyValue(k)!==v)e.style.setProperty(k,v);};
  const resize=new win.ResizeObserver(refresh);
  const observer=new win.MutationObserver(refresh);
  const discovery=new win.MutationObserver(changes=>{
    if(changes.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.id==='status'||n.querySelector?.('#status')))))refresh();
  });
  discovery.observe(doc.body,{childList:true,subtree:true});
  const editorObserver=new win.MutationObserver(changes=>{
    if(changes.some(r=>r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches('.protyle-wysiwyg')||n.querySelector('.protyle-wysiwyg')))
      ||r.type==='attributes'&&r.target.matches('.protyle-wysiwyg')&&r.target.style.paddingBottom!==editors.get(r.target)?.inline))refresh();
  });
  editorObserver.observe(layouts,{subtree:true,childList:true,attributes:true,attributeFilter:['style']});
  function release() {
    observer.disconnect();resize.disconnect();center=null;
    if(status&&original){restore(status,original.styles);attr(status,'data-mv-status-capsule',original.marker);}
    status=null;original=null;
  }
  function restoreEditor(e,r){restore(e,r.styles);attr(e,'data-mv-status-clearance',r.marker);}
  function update() {
    const next=doc.getElementById('status');
    if(next!==status){release();status=next;if(status){
      original={marker:status.getAttribute('data-mv-status-capsule'),styles:save(status,names)};
      status.setAttribute('data-mv-status-capsule','');
      // Counter text can change on every edit. ResizeObserver already covers size changes.
      observer.observe(status,{attributes:true,attributeFilter:['class','hidden']});
      resize.observe(status);
    }}
    const nextCenter=layouts.querySelector('.layout__center');
    if(center!==nextCenter){if(center)resize.unobserve(center);center=nextCenter;if(center)resize.observe(center);}
    if(status){
      const viewport=win.visualViewport, w=viewport?.width||win.innerWidth,h=viewport?.height||win.innerHeight;
      const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0;
      const r=visible(center)?center.getBoundingClientRect():{left:x,right:x+w,bottom:y+h};
      const right=Math.min(x+w-8,Math.max(x+32,r.right-8));
      const left=Math.max(x+8,Math.min(r.left+8,right-24));
      set(status,names[0],`${win.innerWidth-right}px`);
      set(status,names[1],`${Math.max(win.innerHeight-(y+h)+14,win.innerHeight-r.bottom+14)}px`);
      set(status,names[2],`${Math.max(24,right-left)}px`);
    }
    const roots=new Set(status&&visible(status)?layouts.querySelectorAll('.protyle-content > .protyle-wysiwyg'):[]);
    for(const [e,r] of editors)if(!roots.has(e)){restoreEditor(e,r);editors.delete(e);}
    for(const e of roots){
      if(!editors.has(e))editors.set(e,{marker:e.getAttribute('data-mv-status-clearance'),styles:save(e,['--mv-status-editor-padding']),base:win.getComputedStyle(e).paddingBottom});
      const r=editors.get(e);r.inline=e.style.paddingBottom;
      set(e,'--mv-status-editor-padding',r.inline||r.base);
      if(!e.hasAttribute('data-mv-status-clearance'))e.setAttribute('data-mv-status-clearance','');
    }
  }
  function onFocus(event){
    if(!status?.contains(event.target)||event.target.closest('.b3-menu'))return;
    const dock=status.querySelector('#barDock'), r=status.getBoundingClientRect(), item=event.target.getBoundingClientRect();
    const end=event.target===dock?r.right-5:(visible(dock)?dock.getBoundingClientRect().left-4:r.right-5);
    if(item.right>end)status.scrollLeft+=item.right-end;
    else if(item.left<r.left+5)status.scrollLeft-=r.left+5-item.left;
  }
  doc.addEventListener('focusin',onFocus,true);
  win.visualViewport?.addEventListener('resize',refresh);
  return {update,destroy(){release();discovery.disconnect();editorObserver.disconnect();
    doc.removeEventListener('focusin',onFocus,true);win.visualViewport?.removeEventListener('resize',refresh);
    for(const [e,r] of editors)restoreEditor(e,r);editors.clear();
  }};
}
