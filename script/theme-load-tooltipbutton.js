import {VLookPluginEnter} from './theme-vlook-plugin.js';

const toolbarSelector = '.protyle-toolbar';

export function mountEditorToolbarButtons(owner = window.theme) {
  owner.destroyEditorToolbarButtons?.();
  const mounted = new Map();

  function append(toolbar) {
    if (!toolbar.isConnected) return;
    const previous = mounted.get(toolbar);
    if (previous?.every(node => node.parentNode === toolbar)) return;
    previous?.forEach(node => {
      if (node.parentNode === toolbar) node.remove();
    });
    const fragment = VLookPluginEnter.ToolBarShow();
    mounted.set(toolbar, [...fragment.childNodes]);
    toolbar.append(fragment);
  }

  function collect(node, toolbars) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches(toolbarSelector)) toolbars.add(node);
    if (node.firstElementChild) node.querySelectorAll(toolbarSelector).forEach(toolbar => toolbars.add(toolbar));
  }

  const observer = new MutationObserver(records => {
    const toolbars = new Set();
    for (const {target, addedNodes, removedNodes} of records) {
      if (target.matches?.(toolbarSelector)) toolbars.add(target);
      for (const node of addedNodes) collect(node, toolbars);
      for (const node of removedNodes) collect(node, toolbars);
    }
    for (const toolbar of toolbars) {
      if (toolbar.isConnected) append(toolbar);
      else {
        mounted.get(toolbar)?.forEach(node => {
          if (node.parentNode === toolbar) node.remove();
        });
        mounted.delete(toolbar);
      }
    }
  });
  document.querySelectorAll(toolbarSelector).forEach(append);
  observer.observe(document.body, {childList: true, subtree: true});
  function destroy() {
    observer.disconnect();
    for (const nodes of mounted.values()) nodes.forEach(node => node.remove());
    mounted.clear();
    owner.eventTarget?.removeEventListener('destroy', destroy);
    if (owner.destroyEditorToolbarButtons === destroy) delete owner.destroyEditorToolbarButtons;
  }
  owner.destroyEditorToolbarButtons = destroy;
  owner.eventTarget?.addEventListener('destroy', destroy, {once: true});
}
