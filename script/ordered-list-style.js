const actionSelector = '.protyle-action--order';
const firstLevelAction = `.protyle-wysiwyg .list[data-subtype="o"]:not(.li *, .av *, .table__cell-rich *)
  > .li[data-subtype="o"] > ${actionSelector}`;
const numberAttribute = 'data-mv-order-number';

export function createOrderedListStyle() {
  const originals = new Map();
  let active = false;

  function restore(action) {
    if (!originals.has(action)) return;
    const original = originals.get(action);
    if (original === null) action.removeAttribute(numberAttribute);
    else action.setAttribute(numberAttribute, original);
    originals.delete(action);
  }

  function update(action) {
    // The live action is renumbered by SiYuan, including when content is moved.
    const number = action.isConnected && action.matches(firstLevelAction)
      ? action.textContent.trim().match(/^(\d+)[.)]?$/)?.[1] : null;
    if (!number) {
      restore(action);
      return;
    }
    if (!originals.has(action)) originals.set(action, action.getAttribute(numberAttribute));
    if (action.getAttribute(numberAttribute) !== number) action.setAttribute(numberAttribute, number);
  }

  function collect(node, actions) {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.matches(actionSelector)) actions.add(node);
    for (const action of node.querySelectorAll(actionSelector)) actions.add(action);
  }

  const observer = new MutationObserver(records => {
    const actions = new Set();
    for (const record of records) {
      const target = record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target;
      const action = target?.closest(actionSelector);
      if (action) actions.add(action);
      if (record.type === 'attributes') collect(record.target, actions);
      for (const node of record.addedNodes) collect(node, actions);
      for (const node of record.removedNodes) collect(node, actions);
    }
    for (const action of actions) update(action);
  });

  function destroy() {
    active = false;
    observer.disconnect();
    for (const action of originals.keys()) restore(action);
  }

  return {
    configure(style) {
      const decorate = style !== 'standard';
      if (decorate === active) return;
      if (!decorate) {
        destroy();
        return;
      }
      active = true;
      document.querySelectorAll(firstLevelAction).forEach(update);
      observer.observe(document.body, {
        subtree: true, childList: true, characterData: true,
        attributes: true, attributeFilter: ['data-subtype'],
      });
    },
    destroy,
  };
}
