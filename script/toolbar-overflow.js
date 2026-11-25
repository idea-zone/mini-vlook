// MV-BUG-0025: use the host's overflow decisions, and operate the original controls.
import {alignThemeToolbar} from './toolbar-placement.js';
const controllers = new WeakMap();
const protectedIds = new Set(['barWorkspace', 'drag', 'barMore', 'windowControls']);
const editing = 'input,textarea,select,[contenteditable="true"],[role="combobox"],[role="slider"]';

export function createToolbarOverflow(toolbar = document.getElementById('toolbar')) {
  if (!toolbar) return null;
  const previous = controllers.get(toolbar);
  if (previous && !previous.destroyed) return previous;
  const more = toolbar.querySelector('#barMore');
  if (!more || !toolbar.querySelector('#drag')) return null;

  const doc = toolbar.ownerDocument, win = doc.defaultView;
  let destroyed = false, notifying = false, frame = 0, actionFrame = 0, records = [];
  const cleanups = [], attributes = ['tabindex', 'role', 'aria-haspopup', 'aria-controls', 'aria-expanded'];
  const originalMore = attributes.map(name => [name, more.getAttribute(name)]);
  const popup = doc.createElement('div');
  popup.id = 'minivlookToolbarOverflow';
  popup.className = 'minivlook-overflow';
  popup.hidden = true;
  popup.tabIndex = -1;
  popup.setAttribute('role', 'dialog');
  popup.setAttribute('aria-label', '更多工具');
  const restoreAttribute = (node, name, value) => value === null ? node.removeAttribute(name) : node.setAttribute(name, value);
  const visible = node => node?.isConnected && !node.closest('[hidden],.fn__none') && node.getBoundingClientRect().height > 0;
  const nestedPopup = () => [...doc.querySelectorAll('.b3-menu,.b3-dialog,.minivlook-palette,.protyle-util')]
    .some(node => !popup.contains(node) && visible(node));
  const listen = (target, event, fn, options) => {
    target.addEventListener(event, fn, options);
    cleanups.push(() => target.removeEventListener(event, fn, options));
  };
  const observe = () => observer.observe(toolbar, {childList:true, subtree:true, attributes:true,
    attributeFilter:['data-hide', 'data-hideids', 'data-entry-hidden', 'data-topbar-empty', 'data-location', 'class']});
  // Disconnect during theme/host reflow writes, avoiding MutationObserver feedback.
  function ownChange(fn) {
    observer.disconnect();
    try { return fn(); } finally { if (!destroyed) observe(); }
  }
  function reflow() {
    if (destroyed || !toolbar.isConnected) return;
    ownChange(() => {
      notifying = true;
      try {
        win.dispatchEvent(new CustomEvent('siyuan-topbar-change'));
        // The host sorts registered entries before barMore, leaving unregistered
        // theme controls on the left. Correct only our nodes after that sort.
        alignThemeToolbar(toolbar);
      }
      finally { notifying = false; }
    });
  }
  function hiddenEntries() {
    const ids = new Set((more.getAttribute('data-hideids') || '').split(',').filter(Boolean));
    return [...toolbar.children].filter(node => ids.has(node.id) && !protectedIds.has(node.id)
      && node.getAttribute('data-hide') === 'true' && node.getAttribute('data-entry-hidden') !== 'true'
      && node.getAttribute('data-topbar-empty') !== 'true');
  }
  function position() {
    const r = more.getBoundingClientRect(), margin = 8;
    popup.style.maxHeight = `${Math.max(32, win.innerHeight - r.bottom - margin * 2)}px`;
    popup.style.left = `${Math.max(margin, Math.min(r.right - popup.offsetWidth, win.innerWidth - popup.offsetWidth - margin))}px`;
    popup.style.top = `${Math.max(margin, Math.min(r.bottom + 4, win.innerHeight - popup.offsetHeight - margin))}px`;
  }
  function close(refocus = false, recalculate = true) {
    win.cancelAnimationFrame(actionFrame);
    actionFrame = 0;
    if (popup.hidden) return;
    const focusedInside = popup.contains(doc.activeElement);
    ownChange(() => {
      for (const record of records) {
        const {node, marker, label, tabindex, role} = record;
        // A plugin/host which has removed or reparented a node owns its new state.
        const ours = popup.contains(node);
        label?.remove();
        node.classList.remove('minivlook-overflow__entry');
        restoreAttribute(node, 'tabindex', tabindex);
        restoreAttribute(node, 'role', role);
        if (ours && marker.parentNode === toolbar && toolbar.isConnected) marker.replaceWith(node);
        else marker.remove();
      }
      records = [];
      popup.hidden = true;
      more.setAttribute('aria-expanded', 'false');
    });
    if (recalculate) reflow();
    if (refocus && focusedInside && visible(more)) more.focus({preventScroll:true});
  }
  function open(last = false) {
    if (destroyed || !popup.hidden) return;
    const entries = hiddenEntries();
    if (!entries.length) return;
    ownChange(() => {
      for (const node of entries) {
        const marker = doc.createComment('mini-vlook overflow position');
        const record = {node, marker, tabindex:node.getAttribute('tabindex'), role:node.getAttribute('role')};
        node.before(marker);
        if (!node.matches('button,input,select,textarea,a[href],[tabindex]')) node.tabIndex = 0;
        if (!record.role && node.classList.contains('toolbar__item') && !node.matches('button') && node.dataset.topbarCustom !== 'true') node.setAttribute('role', 'button');
        node.classList.add('minivlook-overflow__entry');
        const labelText = node.getAttribute('aria-label') || node.getAttribute('title');
        if (labelText && !node.textContent.trim() && node.dataset.topbarCustom !== 'true') {
          record.label = doc.createElement('span');
          record.label.className = 'minivlook-overflow__label';
          record.label.textContent = labelText;
          record.label.setAttribute('aria-hidden', 'true');
          node.append(record.label);
        }
        records.push(record);
        popup.append(node);
      }
      popup.hidden = false;
      more.setAttribute('aria-expanded', 'true');
      position();
    });
    const focus = (last ? records.at(-1) : records[0])?.node;
    focus?.focus({preventScroll:true});
  }
  function refresh(recalculate = true) {
    if (destroyed) return;
    close(false, false);
    if (recalculate) reflow();
  }
  function schedule() {
    if (destroyed || frame) return;
    frame = win.requestAnimationFrame(() => { frame = 0; refresh(); });
  }
  const observer = new MutationObserver(changes => {
    const relevant = changes.some(change => change.type === 'childList'
      ? change.target === toolbar || records.some(({node}) => [...change.removedNodes].some(removed => removed === node || removed.contains?.(node)))
      : change.target === more || change.target.parentNode === toolbar || records.some(({node}) => change.target === node));
    if (relevant) schedule();
  });
  ownChange(() => {
    toolbar.append(popup);
    more.tabIndex = 0;
    more.setAttribute('role', 'button');
    more.setAttribute('aria-haspopup', 'dialog');
    more.setAttribute('aria-controls', popup.id);
    more.setAttribute('aria-expanded', 'false');
  });
  listen(toolbar, 'click', event => {
    if (!more.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (popup.hidden) open(); else close(true);
  }, true);
  listen(more, 'keydown', event => {
    if (!['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!popup.hidden && ['Enter', ' '].includes(event.key)) close(true);
    else open(event.key === 'ArrowUp');
  });
  // Host toolbar mousedown prevents default for caption dragging. Controls here must focus.
  listen(popup, 'mousedown', event => event.stopPropagation());
  listen(popup, 'click', event => {
    const record = records.find(({node}) => node.contains(event.target));
    if (!record || event.target.closest(editing) || record.node.dataset.topbarCustom === 'true') return;
    win.cancelAnimationFrame(actionFrame);
    actionFrame = win.requestAnimationFrame(() => { actionFrame = 0; if (!destroyed && !nestedPopup()) close(true); });
  }, true);
  listen(popup, 'keydown', event => {
    if (event.target.closest(editing)) return;
    const index = records.findIndex(({node}) => node.contains(event.target));
    if (index < 0) return;
    const delta = {ArrowDown:1, ArrowUp:-1}[event.key];
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? records.length - 1
      : delta ? (index + delta + records.length) % records.length : -1;
    if (next >= 0) {
      event.preventDefault();
      event.stopPropagation();
      records[next].node.focus({preventScroll:true});
      records[next].node.scrollIntoView({block:'nearest'});
    } else if (['Enter', ' '].includes(event.key) && !event.target.matches('button,a[href]') && event.target === records[index].node) {
      event.preventDefault();
      records[index].node.click();
    }
  });
  const nestedEscape = new WeakSet();
  listen(doc, 'keydown', event => {
    if (event.key === 'Escape' && nestedPopup()) {
      nestedEscape.add(event);
      // A fast inner Escape must also cancel a pending ordinary-action close.
      win.cancelAnimationFrame(actionFrame);
      actionFrame = 0;
    }
  }, true);
  listen(doc, 'keydown', event => {
    if (event.key !== 'Escape' || popup.hidden || nestedEscape.has(event) || event.defaultPrevented) return;
    event.preventDefault();
    close(true);
  });
  listen(doc, 'pointerdown', event => {
    if (popup.hidden || popup.contains(event.target) || more.contains(event.target) || nestedPopup()) return;
    close(false);
  }, true);
  for (const event of ['siyuan-entry-visibility', 'siyuan-topbar-change']) listen(win, event, () => {
    if (notifying) return;
    close(false, false);
    schedule();
  }, true);
  listen(win, 'resize', () => { close(false, false); schedule(); });
  const resizeObserver = new ResizeObserver(schedule);
  resizeObserver.observe(toolbar);
  function destroy() {
    if (destroyed) return;
    close(false, false);
    reflow();
    destroyed = true;
    observer.disconnect();
    resizeObserver.disconnect();
    win.cancelAnimationFrame(frame);
    cleanups.forEach(cleanup => cleanup());
    popup.remove();
    originalMore.forEach(([name, value]) => restoreAttribute(more, name, value));
    controllers.delete(toolbar);
  }
  const api = {open, close, refresh, destroy, get destroyed() { return destroyed; }};
  controllers.set(toolbar, api);
  schedule();
  return api;
}

export function mountToolbarOverflow(owner = window.theme) {
  if (!owner || owner.env?.isMobileLike || owner.env?.isDetachedWindow) return;
  owner.destroyOverflow?.();
  let controller;
  const mount = () => {
    controller = createToolbarOverflow();
    if (controller) pending.disconnect();
  };
  const pending = new MutationObserver(mount);
  pending.observe(document.body, {childList:true, subtree:true});
  mount();
  owner.destroyOverflow = () => { pending.disconnect(); controller?.destroy(); };
}
