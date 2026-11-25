// MV-BUG-0049: notebook identity survives SiYuan's flat, virtualized tree rows.
const attribute = 'data-mv-notebook-color';
const controllers = new WeakMap();
export function createNotebookColors(container = document.body, {loadNotebooks} = {}) {
  controllers.get(container)?.destroy();
  const win = container.ownerDocument.defaultView;
  const originals = new Map();
  let orders = new WeakMap();
  const fallback = new Map();
  let loading = false;
  async function loadOrder() {
    if (!loadNotebooks || loading || destroyed) return;
    loading = true;
    try {
      const notebooks = await loadNotebooks();
      if (destroyed) return;
      fallback.clear();
      notebooks.filter(n => !n.closed).sort((a,b) => a.sort - b.sort)
        .forEach((n,index) => fallback.set(`notebook:${n.id}`, index + 1));
      refresh();
    } catch (error) {
      // DOM metadata remains usable when the optional virtualization seed fails.
      console.warn('[Mini-VLOOK] notebook color order unavailable', error);
    } finally { loading = false; }
  }
  let frame = 0, destroyed = false;
  function set(row, value) {
    if (!originals.has(row)) originals.set(row, row.getAttribute(attribute));
    if (row.getAttribute(attribute) !== value) row.setAttribute(attribute, value);
  }
  function restore(row, value) {
    if (value === null) row.removeAttribute(attribute); else row.setAttribute(attribute, value);
    originals.delete(row);
  }
  function refresh() {
    frame = 0;
    if (destroyed) return;
    const active = new Set();
    for (const panel of container.querySelectorAll('.sy__file')) {
      let order = orders.get(panel);
      if (!order) orders.set(panel, order = new Map());
      const roots = [...panel.querySelectorAll('[data-type="navigation-root"]')]
        .filter(row => !row.dataset.treeKey || row.dataset.treeKey.startsWith('notebook:'));
      const key = row => row.dataset.treeKey?.split('/')[0];
      roots.forEach((root, index) => {
        const position = Number(root.getAttribute('aria-posinset')) || index + 1;
        if (key(root)) order.set(key(root), position);
      });
      // Legacy trees nest rows below each notebook; new trees share one ul.
      let position = 0;
      for (const row of panel.querySelectorAll('.b3-list-item')) {
        if (row.dataset.type === 'navigation-root' && roots.includes(row)) {
          position = Number(row.getAttribute('aria-posinset')) || roots.indexOf(row) + 1;
        }
        if (!['navigation-root', 'navigation-file'].includes(row.dataset.type)) continue;
        if (row.dataset.treeKey && !row.dataset.treeKey.startsWith('notebook:')) continue;
        const parentRoot = row.closest('ul')?.querySelector(':scope > [data-type="navigation-root"]');
        const ordinal = key(row) ? order.get(key(row)) || fallback.get(key(row)) :
          parentRoot ? roots.indexOf(parentRoot) + 1 : position;
        if (!ordinal) { void loadOrder(); continue; }
        set(row, String((ordinal - 1) % 8 + 1)); active.add(row);
      }
      // A generated flex tail fills only spare viewport space. Reuse the last
      // row's color and the existing restoration map, including virtual reuse.
      for (const list of panel.querySelectorAll(':scope > .file-tree__items > ul[role="tree"]')) {
        const last = [...list.querySelectorAll(':scope > .b3-list-item')].at(-1);
        const root = last && (last.dataset.type === 'navigation-root' ? last :
          [...list.querySelectorAll(':scope > [data-type="navigation-root"]')]
            .find(row => key(row) && key(row) === key(last)));
        // Rendered descendants imply an expanded root when virtualization has
        // unmounted it; an explicit collapsed root always takes precedence.
        const expanded = root ? root.getAttribute('aria-expanded') === 'true' : last?.dataset.type === 'navigation-file';
        if (last && active.has(last) && expanded) {
          set(list, last.getAttribute(attribute)); active.add(list);
        }
      }
    }
    for (const [row, value] of originals) if (!active.has(row)) restore(row, value);
  }
  const observer = new win.MutationObserver(records => {
    // Reordering/closing a root can shift cached off-screen notebooks as well.
    if (records.some(r => r.type === 'attributes' && r.attributeName === 'aria-posinset' &&
      r.target.matches('.sy__file [data-type="navigation-root"]'))) {
      orders = new WeakMap(); fallback.clear();
    }
    if (!records.some(r => r.target.nodeType === 1 &&
      (r.target.closest('.sy__file') || [...r.addedNodes, ...r.removedNodes].some(n =>
        n.nodeType === 1 && (n.matches('.sy__file') || n.querySelector('.sy__file')))))) return;
    if (!frame) frame = win.requestAnimationFrame(refresh);
  });
  observer.observe(container, {childList:true, subtree:true, attributes:true,
    attributeFilter:['data-tree-key', 'data-type', 'aria-posinset', 'aria-expanded']});
  const controller = {refresh, destroy() {
    if (destroyed) return;
    destroyed = true; observer.disconnect(); win.cancelAnimationFrame(frame);
    for (const [row, value] of originals) restore(row, value);
    controllers.delete(container);
  }};
  controllers.set(container, controller); refresh(); return controller;
}

export function mountNotebookColors(owner = window.theme) {
  if (!owner) return;
  owner.destroyNotebookColors?.();
  const controller = createNotebookColors(document.body, {loadNotebooks: async () => {
    const response = await fetch('/api/notebook/lsNotebooks', {method:'POST',
      headers:{'Content-Type':'application/json'}, body:'{}'});
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    const result = await response.json();
    if (result.code !== 0 || !Array.isArray(result.data?.notebooks)) throw Error('Invalid notebook list');
    return result.data.notebooks;
  }});
  const destroy = () => {
    controller.destroy(); owner.eventTarget?.removeEventListener('destroy', destroy);
  };
  owner.destroyNotebookColors = destroy;
  owner.eventTarget?.addEventListener('destroy', destroy, {once:true});
}
