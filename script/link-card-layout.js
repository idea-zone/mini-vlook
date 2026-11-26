import {linkButtonExclusions} from './link-button.js';

const contentRoot = '.protyle-wysiwyg,.b3-typography';
const quoteSelector = '.bq,blockquote';
const paragraphSelector = '.p,p';
const linkSelector = 'a[href]:not([href=""]),span[data-type~="a"][data-href]:not([data-href=""])';
const divider = 'hr,.hr,[data-type="NodeThematicBreak"]';
const cardAttribute = 'data-mv-vlook-link-card';
const columnsAttribute = 'data-mv-vlook-link-card-columns';
const whitespace = /^[\s\u200b-\u200d\u2060\ufeff]*$/;

function lineOf(block) {
  return block.matches('p') ? block : block.querySelector(':scope > :is([contenteditable],[spellcheck])');
}

function onlyMark(line, selector) {
  if (!line) return null;
  const nodes = [...line.childNodes].filter(node => node.nodeType !== 3 || !whitespace.test(node.data));
  return nodes.length === 1 && nodes[0].matches?.(selector) ? nodes[0] : null;
}

function cardStyle(quote) {
  // The guide uses an icon paragraph, a bold title and a final link paragraph.
  // The image variant identifies intent without interpreting normal blockquotes.
  const blocks = [...quote.children].filter(node => !node.matches('.protyle-attr'));
  if (blocks.length < 3 || blocks.some(node => !node.matches(paragraphSelector))) return null;
  const lines = blocks.map(lineOf).filter(line => line && (!whitespace.test(line.textContent) || line.querySelector('img')));
  const icon = onlyMark(lines[0], 'img,span[data-type~="img"]');
  const image = icon?.matches('img') ? icon : icon?.querySelector('img');
  const path = image?.getAttribute('data-src') || image?.getAttribute('src') || '';
  if (!/#icon(?:2x)?(?=#|$)/i.test(path) || !onlyMark(lines[1], 'strong,b,span[data-type~="strong"]')) return null;
  const link = lines.at(-1)?.querySelector(linkSelector);
  if (lines.length < 3 || !link) return null;
  const summary = lines.slice(2,-1);
  if (summary.some(line => onlyMark(line, 'u,span[data-type~="u"]'))) return 'emphasis';
  return summary.length ? 'summary' : 'simple';
}

function followCardHeading(event) {
  const link = event.target?.closest?.(linkSelector);
  if (event.button !== 0 || !link?.closest('[' + cardAttribute + ']')) return;
  const href = link.getAttribute('href') || link.getAttribute('data-href');
  if (!href.startsWith('#') || href.length === 1) return;
  if (link.isContentEditable && !event.ctrlKey && !event.metaKey) return;
  const root = link.closest(contentRoot);
  if (!root) return;
  let title;
  try { title = decodeURIComponent(href.slice(1)); } catch { return; }
  if (root.querySelector('#' + CSS.escape(title))) return;
  // SiYuan gives rendered headings a block ID, while VLOOK examples link
  // to the Markdown heading text. Keep exact IDs and duplicate names native.
  const matches = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6,[data-type="NodeHeading"]')].filter(heading => {
    const label = heading.querySelector(':scope > [spellcheck]') ?? heading;
    return label.textContent.trim() === title;
  });
  if (matches.length !== 1) return;
  event.preventDefault();
  event.stopPropagation();
  matches[0].scrollIntoView({block:'start'});
}

export function createVlookLinkCardLayout() {
  const cards = new Map();
  let frame;
  const dirtyRoots = new Set();

  function restore(quote) {
    const [card, columns] = cards.get(quote);
    for (const [attribute,value] of [[cardAttribute,card],[columnsAttribute,columns]]) {
      if (value === null) quote.removeAttribute(attribute);
      else quote.setAttribute(attribute,value);
    }
    cards.delete(quote);
  }

  function leadingColumns(quote) {
    let previous = quote.previousElementSibling;
    let columns = 1;
    while (previous?.matches(divider) && columns < 5) {
      columns++;
      previous = previous.previousElementSibling;
    }
    return String(columns);
  }

  function update() {
    frame = undefined;
    for (const quote of cards.keys()) if (!quote.isConnected || !quote.closest(contentRoot)) restore(quote);
    for (const root of dirtyRoots) {
      if (!root.isConnected) continue;
      const layouts = new Map();
      for (const quote of root.querySelectorAll(quoteSelector)) {
        if (quote.closest(contentRoot) !== root) continue;
        const style = !quote.closest(linkButtonExclusions + ',.table__cell-rich,[custom-f],[custom-bqstyle]:not([custom-bqstyle=""]),[custom-bqcolor]')
          && cardStyle(quote);
        if (style) layouts.set(quote,style);
        else if (cards.has(quote)) restore(quote);
      }
      const widths = new Map();
      for (const [quote,style] of layouts) {
        if (!cards.has(quote)) cards.set(quote,[quote.getAttribute(cardAttribute),quote.getAttribute(columnsAttribute)]);
        const columns = widths.get(quote.previousElementSibling) ?? leadingColumns(quote);
        widths.set(quote,columns);
        if (quote.getAttribute(cardAttribute) !== style) quote.setAttribute(cardAttribute,style);
        if (quote.getAttribute(columnsAttribute) !== columns) quote.setAttribute(columnsAttribute,columns);
      }
    }
    dirtyRoots.clear();
  }

  const structure = quoteSelector + ',' + divider;
  const containsStructure = node => node.nodeType === 1 && (node.matches(structure) || node.querySelector(structure));
  const observer = new MutationObserver(records => {
    let detached = false;
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      const root = target?.closest(contentRoot);
      if (root && (target.closest(quoteSelector) || [...record.addedNodes,...record.removedNodes].some(containsStructure))) dirtyRoots.add(root);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1 || !containsStructure(node)) continue;
        if (node.matches(contentRoot)) dirtyRoots.add(node);
        node.querySelectorAll(contentRoot).forEach(surface => dirtyRoots.add(surface));
      }
      detached ||= [...record.removedNodes].some(containsStructure);
    }
    if ((dirtyRoots.size || detached) && frame === undefined) frame = requestAnimationFrame(update);
  });
  document.querySelectorAll(contentRoot).forEach(root=>dirtyRoots.add(root));
  update();
  observer.observe(document.body,{childList:true,characterData:true,subtree:true,attributes:true,
    attributeFilter:['src','data-src','data-type','href','data-href','custom-f','custom-bqstyle','custom-bqcolor']});
  document.addEventListener('click',followCardHeading,true);
  return {destroy(){
    observer.disconnect();
    document.removeEventListener('click',followCardHeading,true);
    if (frame !== undefined) cancelAnimationFrame(frame);
    dirtyRoots.clear();
    for (const quote of cards.keys()) restore(quote);
  }};
}
