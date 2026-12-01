import {createStatusCapsule} from './status-capsule.js';
// MV-BUG-0023/0033: measure decoration, never change the host's resize hit areas.
const controllers = new WeakMap();
const offsetName = '--mini-vlook-separator-start';
const orientationName = 'data-mini-vlook-separator';
const actionName = 'data-mini-vlook-action-open';
const actionSelector = '.protyle-background__action > .b3-button:is([data-type="tag"],[data-type="icon"],[data-type="random"])';
const popupSelector = '.b3-dialog,.b3-menu,.protyle-util,.emojis';

export function createShellLayout(layouts, toolbar) {
  if (!layouts) return null;
  const previous = controllers.get(layouts);
  if (previous && !previous.destroyed) return previous;
  const doc = layouts.ownerDocument, win = doc.defaultView;
  let destroyed = false, frame = 0, actionTimer = 0, activeAction, activePopup;
  const records = new Map(), panels = new Map(), cleanups = [];
  const tabReserves = new Map();
  const reserveNames = ['--mini-vlook-tab-reserve','--mini-vlook-host-tab-reserve'];
  const reserveAttribute = 'data-mini-vlook-tab-reserve';
  const cornerNames = ['--mini-vlook-corner-bl','--mini-vlook-corner-br'];
  const visible = e => !!e?.isConnected && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().height > 0
    && win.getComputedStyle(e).visibility !== 'hidden';
  const restoreAttribute = (e, name, value) => value === null ? e.removeAttribute(name) : e.setAttribute(name, value);
  function restore(e, record) {
    if (record.value) e.style.setProperty(offsetName, record.value, record.priority);
    else e.style.removeProperty(offsetName);
    restoreAttribute(e, orientationName, record.orientation);
    resizeObserver.unobserve(e);
  }
  function clearAction() {
    win.clearTimeout(actionTimer);
    if (activeAction) restoreAttribute(activeAction.node, actionName, activeAction.original);
    activeAction = activePopup = undefined;
    popupObserver.disconnect();
  }
  function measure() {
    frame = 0;
    if (destroyed) return;
    statusCapsule.update();
    const nodes = new Set(layouts.querySelectorAll('.layout__resize'));
    for (const [e, record] of records) if (!nodes.has(e)) { restore(e, record); records.delete(e); }
    const tr = visible(toolbar) ? toolbar.getBoundingClientRect() : null;
    const actionBars = new Set(layouts.querySelectorAll('[data-type="wnd"] > .fn__flex > .layout-tab-bar--readonly'));
    const toolbarChildren = toolbar ? [...toolbar.children] : [];
    const dragIndex = toolbarChildren.findIndex(e => e.id === 'drag');
    const protectedControls = dragIndex < 0 ? [] : toolbarChildren.slice(dragIndex + 1)
      .filter(e => !['toolbarTitle','minivlookToolbarOverflow'].includes(e.id) && visible(e))
      .map(e => e.getBoundingClientRect());
    const reserveValues = [...actionBars].filter(visible).map(e => {
      const row = e.parentElement.getBoundingClientRect();
      const overlaps = doc.body.classList.contains('body--toolbar-hide') && tr && row.top < tr.bottom && row.bottom > tr.top;
      const boundaries = overlaps ? protectedControls.filter(r => r.top < row.bottom && r.bottom > row.top).map(r => r.left) : [];
      // SiYuan clears the inline margin when the row no longer needs its reserve.
      // The computed margin already includes our override and would carry it forward.
      const host = e.style.marginRight || '0px';
      return {e, reserve:boundaries.length ? Math.max(0, row.right - Math.min(...boundaries) + 8) : 0, host};
    });
    const bounds = layouts.getBoundingClientRect();
    // Read the complete batch before writing to avoid interleaving layout reads/writes.
    const values = [...nodes].map(e => {
      const r = e.getBoundingClientRect();
      const vertical = e.classList.contains('layout__resize--lr') ||
        (!e.parentElement.classList.contains('fn__flex-column') && win.getComputedStyle(e.parentElement).flexDirection !== 'column');
      const crosses = tr && r.top < tr.bottom && r.bottom > tr.top && r.right > tr.left && r.left < tr.right;
      return {e, orientation: vertical ? 'vertical' : 'horizontal',
        start: vertical && crosses ? Math.max(0, Math.min(r.height, tr.bottom - r.top)) : 0};
    });
    const panelNodes = new Set(layouts.querySelectorAll('.layout__dockl,.layout__dockr,.layout__dockb,.layout__center,[data-type="wnd"] > .layout-tab-container'));
    const corners = [...panelNodes].map(e => {
      const r=e.getBoundingClientRect();
      const bottom=r.height>0 && Math.abs(r.bottom-bounds.bottom)<=4;
      return {e, values:[bottom && Math.abs(r.left-bounds.left)<=4 ? '6px':'0px',
        bottom && Math.abs(r.right-bounds.right)<=4 ? '6px':'0px']};
    });
    for (const [e, original] of tabReserves) if (!actionBars.has(e)) {
      restoreReserve(e, original); tabReserves.delete(e);
    }
    for (const {e,reserve,host} of reserveValues) {
      if (!tabReserves.has(e)) {
        tabReserves.set(e, {attribute:e.getAttribute(reserveAttribute), row:e.parentElement,
          styles:reserveNames.map(name=>[name,e.style.getPropertyValue(name),e.style.getPropertyPriority(name)])});
        resizeObserver.observe(e); resizeObserver.observe(e.parentElement);
      }
      for (const [name,value] of [[reserveNames[0],`${reserve}px`],[reserveNames[1],host]])
        if (e.style.getPropertyValue(name)!==value) e.style.setProperty(name,value);
      if (!e.hasAttribute(reserveAttribute)) e.setAttribute(reserveAttribute,'');
    }
    for (const {e, orientation, start} of values) {
      if (!records.has(e)) {
        records.set(e, {value:e.style.getPropertyValue(offsetName), priority:e.style.getPropertyPriority(offsetName),
          orientation:e.getAttribute(orientationName)});
        resizeObserver.observe(e);
      }
      const value = `${start}px`;
      if (e.style.getPropertyValue(offsetName) !== value) e.style.setProperty(offsetName, value);
      if (e.getAttribute(orientationName) !== orientation) e.setAttribute(orientationName, orientation);
    }
    const restoreCorners=(e, original)=>original.forEach(([name,value,priority])=>{
      if (value) e.style.setProperty(name,value,priority); else e.style.removeProperty(name);
    });
    for (const [e, original] of panels) if (!panelNodes.has(e)) { restoreCorners(e,original); panels.delete(e); }
    for (const {e,values} of corners) {
      if (!panels.has(e)) panels.set(e,cornerNames.map(name=>[name,e.style.getPropertyValue(name),e.style.getPropertyPriority(name)]));
      values.forEach((value,i)=>{if(e.style.getPropertyValue(cornerNames[i])!==value)e.style.setProperty(cornerNames[i],value);});
    }
    if (activeAction) {
      if (!activeAction.node.isConnected || !visible(activeAction.node)) clearAction();
      else {
        if (!activePopup) activePopup = [...doc.querySelectorAll(popupSelector)].find(e => visible(e) && !activeAction.before.has(e));
        if (visible(activePopup)) activeAction.node.setAttribute(actionName, '');
        else if (activePopup) clearAction();
      }
    }
  }
  function restoreReserve(e, original) {
    original.styles.forEach(([name,value,priority])=>{
      if(value)e.style.setProperty(name,value,priority);else e.style.removeProperty(name);
    });
    restoreAttribute(e,reserveAttribute,original.attribute);
    resizeObserver.unobserve(e); resizeObserver.unobserve(original.row);
  }
  function refresh() { if (!destroyed && !frame) frame = win.requestAnimationFrame(measure); }
  const statusCapsule = createStatusCapsule(layouts, refresh);
  const resizeObserver = new win.ResizeObserver(refresh);
  resizeObserver.observe(layouts);
  if (toolbar) resizeObserver.observe(toolbar);
  const layoutObserver = new win.MutationObserver(changes => {
    if (changes.some(r => !r.target.closest?.('.layout-tab-container') &&
      (r.type === 'childList' || r.target.matches?.('.layout__resize,.layout__dockl,.layout__dockr,.layout__dockb,[data-type="wnd"],[data-type="wnd"] > .fn__flex,.layout__center,.layout-tab-bar--readonly')))) refresh();
  });
  layoutObserver.observe(layouts, {subtree:true,childList:true,attributes:true,attributeFilter:['class','style']});
  const chromeObserver = new win.MutationObserver(refresh);
  chromeObserver.observe(doc.documentElement, {attributes:true,attributeFilter:['data-ui-density','data-theme-mode','style']});
  chromeObserver.observe(doc.body, {attributes:true,attributeFilter:['class','style']});
  if (toolbar) chromeObserver.observe(toolbar, {childList:true,subtree:true,attributes:true,attributeFilter:['class','style','hidden']});
  const popupObserver = new win.MutationObserver(refresh);
  const listen = (target, event, fn) => {
    target.addEventListener(event, fn, true); cleanups.push(() => target.removeEventListener(event, fn, true));
  };
  listen(win, 'resize', refresh);
  // Focus can scroll a flex ancestor without resizing it. Its splitter moves
  // relative to the overlaid toolbar, so size observation alone is insufficient.
  listen(doc, 'scroll', event => {
    // Editor wheel events are frequent and do not change the shell geometry.
    // Only refresh when the scrolled node owns one of the measured layout
    // elements. This keeps dock/splitter protection while removing a geometry
    // read/write from every document scroll frame.
    const target = event.target;
    if (!target || target === doc) return;
    for (const element of records.keys()) {
      if (target.contains?.(element)) { refresh(); break; }
    }
  });
  listen(doc, 'click', event => {
    const node = event.target.closest?.(actionSelector);
    if (node) {
      clearAction();
      activeAction = {node, original:node.getAttribute(actionName), before:new Set([...doc.querySelectorAll(popupSelector)].filter(visible))};
      actionTimer = win.setTimeout(() => { if (!activePopup) clearAction(); }, 2000);
      popupObserver.observe(doc.body, {childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
      refresh();
    } else if (activeAction && !event.target.closest?.(popupSelector)) clearAction();
  });
  listen(doc, 'keydown', event => { if (event.key === 'Escape') refresh(); });
  const controller = {refresh, get destroyed() { return destroyed; }, destroy() {
    if (destroyed) return;
    destroyed = true; win.cancelAnimationFrame(frame);
    statusCapsule.destroy();
    layoutObserver.disconnect(); chromeObserver.disconnect(); popupObserver.disconnect(); resizeObserver.disconnect();
    cleanups.forEach(fn => fn()); clearAction();
    for (const [e, record] of records) restore(e, record);
    for (const [e, original] of panels) original.forEach(([name,value,priority])=>{
      if(value)e.style.setProperty(name,value,priority);else e.style.removeProperty(name);
    });
    panels.clear();
    for (const [e,original] of tabReserves) restoreReserve(e,original);
    tabReserves.clear();
    records.clear(); controllers.delete(layouts);
  }};
  controllers.set(layouts, controller); refresh();
  return controller;
}

export function mountShellLayout(owner = window.theme) {
  if (!owner) return;
  owner.destroyShellLayout?.();
  let controller;
  const pending = new MutationObserver(() => mount());
  function mount() {
    const layouts = document.getElementById('layouts');
    const toolbar = document.getElementById('toolbar') || document.querySelector('.toolbar__window');
    if (!layouts || (!toolbar && !document.getElementById('status'))) return false;
    controller = createShellLayout(layouts, toolbar);
    pending.disconnect(); return true;
  }
  if (!mount()) pending.observe(document.body, {childList:true,subtree:true});
  const destroy = () => { pending.disconnect(); controller?.destroy(); owner.eventTarget?.removeEventListener('destroy', destroy); };
  owner.destroyShellLayout = destroy;
  owner.eventTarget?.addEventListener('destroy', destroy, {once:true});
}
