const bridgeAttribute = 'data-mv-gutter-bridge';
const bridgeWidth = '--mv-gutter-bridge-width';
const columnLayouts = `:is(
  [data-type="NodeBlockquote"]:is([custom-f~="card"],[data-mv-vlook-link-card]),
  .sb[data-sb-layout="col"] > [data-node-id],
  .protyle-wysiwyg:not([custom-f~="bc"]) .hr + .list:is([data-subtype="o"],[data-subtype="t"],[data-subtype="u"]) > .li,
  .hr + .bq,
  .hr + .bq + .bq,
  .hr + .hr + .bq + .bq + .bq,
  .hr + .hr + .hr + .bq + .bq + .bq + .bq
)[data-node-id]`;

function hideBridge(gutter) {
  if (!gutter.hasAttribute(bridgeAttribute)) return;
  gutter.removeAttribute(bridgeAttribute);
  gutter.style.removeProperty(bridgeWidth);
}

function findHoverSource(target) {
  const row = target.closest('.av__body .av__row[data-id]');
  const table = row?.closest('.av[data-node-id][data-av-type="table"]');
  const anchor = table ? row : target.closest(columnLayouts);
  if (!anchor) return;
  const root = target.closest('.protyle-wysiwyg');
  if (!root?.contains(anchor)) return;
  const editor = root.closest('.protyle');
  const gutter = editor?.querySelector(':scope > .protyle-gutters');
  if (!gutter) return;

  return { anchor, editor, gutter, table };
}

function hasAnchorButton({ anchor, gutter, table }) {
  if (table) {
    const tableId = CSS.escape(table.dataset.nodeId);
    const rowId = CSS.escape(anchor.dataset.id);
    return gutter.querySelector(
      `:scope > button[data-type="NodeAttributeViewRowMenu"][data-node-id="${tableId}"][data-row-id="${rowId}"]`
    );
  }

  // SiYuan can show just the paragraph mark, without a button for the outer column.
  const buttons = gutter.querySelectorAll(
    ':scope > button[data-node-id]:not([data-row-id],.protyle-gutters__line,.protyle-gutters__plus)'
  );
  return Array.from(buttons).some(({dataset: {nodeId}}) =>
    nodeId === anchor.dataset.nodeId || anchor.querySelector(`[data-node-id="${CSS.escape(nodeId)}"]`)
  );
}

export function createGutterHover() {
  let active;
  const observer = new MutationObserver(syncBridge);

  function syncBridge() {
    if (!active) return;
    const { anchor, gutter } = active;
    if (!anchor.isConnected || gutter.classList.contains('fn__none') ||
        !hasAnchorButton(active)) {
      hideBridge(gutter);
      return;
    }

    const source = anchor.getBoundingClientRect();
    const controls = gutter.getBoundingClientRect();
    const leftGap = source.left - controls.right;
    const rightGap = controls.left - source.right;
    const side = leftGap > 0 ? 'right' : 'left';
    const gap = Math.max(leftGap, rightGap);
    if (!controls.width || !controls.height || !gutter.offsetWidth ||
        gap <= 0 || gap > controls.width ||
        source.bottom <= controls.top || source.top >= controls.bottom) {
      hideBridge(gutter);
      return;
    }

    // Only fill the space up to the source edge. The native buttons stay in place.
    const width = `${gap * gutter.offsetWidth / controls.width}px`;
    if (gutter.getAttribute(bridgeAttribute) !== side) gutter.setAttribute(bridgeAttribute, side);
    if (gutter.style.getPropertyValue(bridgeWidth) !== width) gutter.style.setProperty(bridgeWidth, width);
  }

  function clear() {
    if (!active) return;
    observer.disconnect();
    hideBridge(active.gutter);
    active.editor.removeEventListener('scroll', clear, true);
    active = undefined;
  }

  function onMouseOver(event) {
    if (!(event.target instanceof Element)) return;
    if (active?.gutter.contains(event.target)) return;
    const source = findHoverSource(event.target);
    if (source?.anchor === active?.anchor) return;
    clear();
    if (!source) return;

    active = source;
    observer.observe(source.gutter, {
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });
    source.editor.addEventListener('scroll', clear, { capture: true, passive: true });
    syncBridge();
  }

  function onMouseOut(event) {
    if (!event.relatedTarget) clear();
  }

  document.addEventListener('mouseover', onMouseOver);
  document.addEventListener('mouseout', onMouseOut);
  window.addEventListener('resize', clear);
  window.addEventListener('blur', clear);
  return { destroy() {
    clear();
    document.removeEventListener('mouseover', onMouseOver);
    document.removeEventListener('mouseout', onMouseOut);
    window.removeEventListener('resize', clear);
    window.removeEventListener('blur', clear);
  } };
}
