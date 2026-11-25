// C75: keep native command nodes, selection and activation. Only layout and
// unmodified grid navigation belong to the theme.
export function createSlashMenu() {
  const menus = new Map();
  const marker = 'data-mv-slash-menu';
  const properties = ['--mv-slash-width','--mv-slash-height','--mv-slash-left','--mv-slash-top','--mv-slash-count'];
  let enabled = true, columns = 4, frame = 0, destroyed = false;
  const visible = node => node?.isConnected && !node.closest('.fn__none,[hidden]') && node.getBoundingClientRect().height > 0;
  const ownsEditor = (menu,editor) => !!editor && !!menu.closest('.protyle') && editor.closest('.protyle')===menu.closest('.protyle');
  const isSlash = menu => menu.matches('.protyle-hint.hint--menu') && menu.closest('.protyle') && !menu.closest('#keyboardToolbar,.av')
    && !menu.querySelector('input:not([type="file"]),.emojis') && menu.querySelector(':scope > div > .b3-list-item[data-value]');
  const selected = record => record.items.find(item => item.node.classList.contains('b3-list-item--focus'));
  function clear(record) {
    if (!record.active) return;
    record.observer.disconnect(); record.resize.disconnect();
    if (record.originalMarker === null) record.menu.removeAttribute(marker);
    else record.menu.setAttribute(marker,record.originalMarker);
    for (const [name,value,priority] of record.originals) {
      if (value) record.menu.style.setProperty(name,value,priority); else record.menu.style.removeProperty(name);
    }
    record.active = false; record.items = []; record.rows = []; record.anchor = null; record.list = null;
    observe(record);
  }
  function observe(record) {
    record.observer.observe(record.menu,{subtree:true,childList:true,characterData:true,attributes:true,
      attributeOldValue:true,attributeFilter:['class','style','hidden','disabled','aria-disabled','data-value']});
  }
  function ensureVisible(record,node) {
    const bounds = record.list.getBoundingClientRect(), item = node.getBoundingClientRect();
    if (item.top < bounds.top) record.list.scrollTop += item.top - bounds.top;
    else if (item.bottom > bounds.bottom) record.list.scrollTop += item.bottom - bounds.bottom;
  }
  function layout(record) {
    const {menu} = record;
    if (!visible(menu) || !isSlash(menu)) {clear(record);return;}
    record.observer.disconnect();
    if (!record.active) {
      record.originalMarker = menu.getAttribute(marker);
      record.originals = properties.map(name=>[name,menu.style.getPropertyValue(name),menu.style.getPropertyPriority(name)]);
      record.active = true; record.goal = null; record.last = null;
    }
    const list = menu.querySelector(':scope > div');
    if (list !== record.list) {record.resize.disconnect();record.list = list;record.resize.observe(menu);record.resize.observe(list);}
    const selection = document.getSelection();
    const focusNode = selection?.focusNode;
    const editor = (focusNode?.nodeType===1?focusNode:focusNode?.parentElement)?.closest('.protyle-wysiwyg');
    if (ownsEditor(menu,editor) && selection?.rangeCount) {
      const bounds = selection.getRangeAt(0).getBoundingClientRect();
      if (bounds.height > 0) record.anchor = {left:bounds.left,top:bounds.top,bottom:bounds.bottom};
    }
    const old = menu.getBoundingClientRect();
    const anchor = record.anchor || {left:parseFloat(menu.style.left)||old.left,top:parseFloat(menu.style.top)||old.top,bottom:parseFloat(menu.style.top)||old.top};
    const viewport = window.visualViewport;
    const vw = viewport?.width || innerWidth, vh = viewport?.height || innerHeight;
    const vx = viewport?.offsetLeft || 0, vy = viewport?.offsetTop || 0;
    const available = Math.max(0,vw-16);
    // 14px shell, up to 16px scrollbar and 8px gaps leave >=180px per cell.
    const count = enabled ? Math.max(1,Math.min(columns,Math.floor((available-22)/188))) : 1;
    const width = Math.min(available,enabled ? count*200+(count-1)*8+30 : 320);
    const below = Math.max(0,vy+vh-8-anchor.bottom-4), above = Math.max(0,anchor.top-vy-12);
    const down = below >= above;
    const height = Math.min(420,Math.max(below,above));
    const set = (name,value) => {if(menu.style.getPropertyValue(name)!==value)menu.style.setProperty(name,value);};
    menu.setAttribute(marker,enabled?'grid':'single');
    set('--mv-slash-count',String(count)); set('--mv-slash-width',`${width}px`); set('--mv-slash-height',`${height}px`);
    set('--mv-slash-left',`${Math.max(vx+8,Math.min(anchor.left,vx+vw-width-8))}px`);
    const actualHeight = menu.getBoundingClientRect().height;
    set('--mv-slash-top',`${Math.max(vy+8,Math.min(down?anchor.bottom+4:anchor.top-actualHeight-4,vy+vh-actualHeight-8))}px`);
    record.rows = []; record.items = [];
    const listLeft = list.getBoundingClientRect().left;
    const cellStep = (list.clientWidth-(count-1)*8)/count+8;
    for (const node of list.children) {
      if (!node.matches('.b3-list-item[data-value]') || node.matches(':disabled,[aria-disabled="true"],.b3-menu__item--readonly') || !visible(node)) continue;
      const bounds = node.getBoundingClientRect();
      let row = record.rows.at(-1);
      if (!row || Math.abs(row.top-bounds.top)>=2) {row={top:bounds.top,items:[]};record.rows.push(row);}
      const item={node,left:bounds.left,row:record.rows.length-1,col:Math.round((bounds.left-listLeft)/cellStep)};
      row.items.push(item);record.items.push(item);
    }
    record.rows.forEach(row=>row.items.sort((a,b)=>a.left-b.left));
    const focus = selected(record);
    if (focus) {if(record.last!==focus.node)record.goal=focus.col;record.last=focus.node;ensureVisible(record,focus.node);}
    observe(record);
  }
  function schedule() {if(!destroyed&&!frame)frame=requestAnimationFrame(()=>{frame=0;for(const record of menus.values())if(record.dirty){record.dirty=false;layout(record);}});}
  function dirty(record) {record.dirty=true;schedule();}
  function register(menu) {
    if (menus.has(menu)) {dirty(menus.get(menu));return;}
    const record = {menu,items:[],rows:[],dirty:true,active:false};
    record.resize = new ResizeObserver(()=>dirty(record));
    record.observer = new MutationObserver(records=>{
      // Selection changes alone don't invalidate the geometry cache.
      const withoutFocus = value => (value||'').split(/\s+/).filter(c=>c && c!=='b3-list-item--focus').sort().join(' ');
      if(records.some(r=>r.type!=='attributes'||r.target===menu||r.attributeName!=='class'||withoutFocus(r.oldValue)!==withoutFocus(r.target.className)))dirty(record);
    });
    menus.set(menu,record);observe(record);schedule();
  }
  const discover = node => {if(node.nodeType!==1)return;if(node.matches('.protyle-hint'))register(node);node.querySelectorAll('.protyle-hint').forEach(register);};
  const discovery = new MutationObserver(records=>{
    for(const r of records)for(const node of r.addedNodes)discover(node);
    for(const [menu,record] of menus)if(!menu.isConnected){clear(record);record.observer.disconnect();record.resize.disconnect();menus.delete(menu);}
  });
  document.querySelectorAll('.protyle-hint').forEach(register);
  discovery.observe(document.body,{subtree:true,childList:true});
  const refresh = () => {for(const record of menus.values())dirty(record);};
  function onKey(event) {
    if (!enabled || event.isComposing || event.keyCode===229 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey
      || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
    const target = event.target instanceof Element ? event.target : event.target?.parentElement;
    const editor = target?.closest('.protyle-wysiwyg');
    if (!editor || target.closest('.av,input,textarea,select') || document.querySelector('.b3-dialog')) return;
    const candidates = [...menus.values()].filter(record=>visible(record.menu)&&isSlash(record.menu)&&ownsEditor(record.menu,editor));
    if(candidates.length!==1)return;
    const record=candidates[0];if(record.dirty||!record.active){record.dirty=false;layout(record);}
    const current=selected(record);if(!current)return;
    if(record.last!==current.node){record.goal=current.col;record.last=current.node;}
    let next=current;
    if(event.key==='Home')next=record.items[0];
    else if(event.key==='End')next=record.items.at(-1);
    else if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
      const row=record.rows[current.row].items,index=row.indexOf(current)+(event.key==='ArrowLeft'?-1:1);
      next=row[index]||current;
    } else {
      const row=record.rows[current.row+(event.key==='ArrowUp'?-1:1)];
      if(row)next=row.items.reduce((best,item)=>Math.abs(item.col-record.goal)<Math.abs(best.col-record.goal)?item:best);
    }
    event.preventDefault();event.stopImmediatePropagation();
    if(!['ArrowUp','ArrowDown'].includes(event.key))record.goal=next.col;
    if(next!==current){current.node.classList.remove('b3-list-item--focus');next.node.classList.add('b3-list-item--focus');}
    record.last=next.node;ensureVisible(record,next.node);
  }
  const onPointer = event => {
    const menu=event.target.closest?.('.protyle-hint');const record=menus.get(menu);
    if(record){record.last=null;record.goal=null;}
  };
  document.addEventListener('keydown',onKey,true);
  document.addEventListener('pointerover',onPointer,true);
  window.addEventListener('resize',refresh);
  window.visualViewport?.addEventListener('resize',refresh);
  return {
    configure(value) {enabled=value.slashMenuEnabled;columns=value.slashMenuColumns;refresh();},
    destroy() {
      destroyed=true;cancelAnimationFrame(frame);discovery.disconnect();
      for(const record of menus.values()){clear(record);record.observer.disconnect();record.resize.disconnect();}menus.clear();
      document.removeEventListener('keydown',onKey,true);document.removeEventListener('pointerover',onPointer,true);
      window.removeEventListener('resize',refresh);window.visualViewport?.removeEventListener('resize',refresh);
    },
  };
}
