// MV-BUG-0038 / C33. Run inside the overflow controller's disconnected reflow.
const themeEntries = ['minivlookToolbar'];
export function alignThemeToolbar(toolbar) {
  const more = toolbar?.querySelector(':scope > #barMore');
  const drag = toolbar?.querySelector(':scope > #drag');
  if (!more || !drag) return;
  // Only direct children: popup controls remain owned by their existing markers.
  const nodes = themeEntries.map(id => [...toolbar.children].find(node => node.id === id)).filter(Boolean);
  let anchor = more;
  for (const node of nodes.reverse()) {
    if (node.nextElementSibling !== anchor) toolbar.insertBefore(node, anchor);
    anchor = node;
  }
}
