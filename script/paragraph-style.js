import { isInlineColorKind, isVlookBoundary, isVlookBoundaryText } from './badge-groups.js';
import { paragraphFormats } from './paragraph-style-config.js';

const formatBits = {strong: 1, em: 2, mark: 4, u: 8};
const inlineTags = new Set(['SPAN', 'STRONG', 'B', 'EM', 'I', 'MARK', 'U', 'A', 'S', 'DEL', 'CODE', 'SUB', 'SUP', 'KBD', 'SMALL', 'BR']);
const tagFormats = {STRONG: 1, B: 1, EM: 2, I: 2, MARK: 4, U: 8};

export function paragraphContext(scope) {
  const block = scope.parentElement;
  if (!block?.matches('[data-type="NodeParagraph"]') || block.firstElementChild !== scope) return null;
  if (block.closest('.av,.list,.table,[data-type="NodeAttributeView"],[data-type="NodeList"],[data-type="NodeListItem"],[data-type="NodeTable"],table')) return null;
  return block.closest('.bq,blockquote,[data-type="NodeBlockquote"]') ? 'quote' : 'body';
}

export function paragraphFormat(scope, context, groups, appliedColor) {
  if (!context || groups.some(group => !isInlineColorKind(group.kind))) return null;
  const children = [...scope.childNodes].filter(node => !isVlookBoundaryText(node));
  const lastGroup = groups.at(-1);
  if (lastGroup?.color && appliedColor(lastGroup)) {
    const {code, color, delimiters} = lastGroup;
    if (delimiters) {
      const [open, close] = delimiters;
      const remainder = close.data.replace('_', '');
      if (isVlookBoundary(remainder) && children.at(-1) === close && children.at(-3) === open && children.at(-4) === code) children.splice(-3);
    } else if (children.at(-1) === color && children.at(-2) === code) {
      children.pop();
    }
  }
  let common = 15, hasText = false;
  function visit(node, inherited) {
    if (isVlookBoundaryText(node)) return;
    if (node.nodeType === 3) {
      hasText = true;
      common &= inherited;
      return;
    }
    if (!inlineTags.has(node.tagName)) {
      common = 0;
      return;
    }
    const formats = (node.getAttribute('data-type') || '').split(/\s+/);
    const mask = formats.reduce((bits, format) => bits | (formatBits[format] || 0), inherited | (tagFormats[node.tagName] || 0));
    if (node.tagName === 'BR' || !node.firstChild) common &= mask;
    for (const child of node.childNodes) visit(child, mask);
  }
  for (const child of children) {
    visit(child, 0);
    if (!common) return null;
  }
  const kind = hasText && Object.keys(formatBits).find(key => formatBits[key] === common);
  return kind && (context === 'body' || kind === 'u') ? kind : null;
}

export const paragraphModeAttribute = kind => `data-mv-paragraph-${kind}`;
export const paragraphDecorationAttribute = kind => `${paragraphModeAttribute(kind)}-decoration`;

export function paragraphOverrides(styles) {
  const values = {};
  for (const [kind, setting] of Object.entries(styles)) {
    if (setting.mode !== 'custom') continue;
    for (const [name, value] of Object.entries(setting)) {
      if (name === 'mode' || value === null) continue;
      if (name === 'decoration') {
        for (const end of ['before', 'after']) values[`--mv-paragraph-${kind}-${end}`] = `var(--mv-paragraph-${value}-${end})`;
      } else {
        values[`--mv-paragraph-${kind}-${name}`] = name === 'opacity' ? String(value / 100) : value;
      }
    }
  }
  return values;
}

const typography = 'box-sizing:border-box;min-width:0;overflow-wrap:anywhere;';
const dividerOpacity = 'calc(100% * var(--mv-paragraph-u-opacity,.4))';
const dividerColor = (side, theme) => `color-mix(in srgb,var(--mv-paragraph-u-${side},var(--m-theme${theme}-background)) ${dividerOpacity},transparent)`;
const dividerGradient = `linear-gradient(90deg,${dividerColor('start', 1)},${dividerColor('end', 2)})`;
const markStart = 'var(--mv-paragraph-mark-start,var(--m-theme1-background))';
const markEnd = 'var(--mv-paragraph-mark-end,var(--m-theme2-background))';

// Reused for the live samples and the editor's generated scope rules.
export function addParagraphRules(add, scope, kind, paintedMarks = []) {
  const attribute = paragraphModeAttribute(kind);
  const rule = `html[${attribute}]:not([${attribute}="off"]) ${scope}`;
  const text = `${rule} :is(${kind},span[data-type~="${kind}"])`;
  if (kind === 'strong') {
    add(rule, `${typography}font-size:1.125em;text-align:center;padding-block:.5em .75em;margin-top:1em;`);
  } else if (kind === 'em') {
    add(rule, `${typography}font-size:1.125em;padding-block:.5em;margin-block:1em;border-block:1px solid var(--m-pn-c);`);
    add(`${text}:not([data-type~="sub"])`, 'color:var(--mv-paragraph-em-color,var(--m-d-fc-a));');
  } else if (kind === 'u') {
    add(rule, `${typography}font-size:1.125em;text-align:center;padding-block:.75em 1.5em;margin-top:.5em;background-image:${dividerGradient};background-position:center bottom .45em;background-repeat:no-repeat;background-size:min(calc(100px + 10%),100%) 3px;`);
    add(text, 'border-bottom:none;padding-inline:0;text-decoration-line:none;');
  } else {
    add(rule, `${typography}font-size:1.25em;text-align:center;padding-block:1em 1.5em;margin-top:1em;`);
    add(text, 'background-color:transparent;');
    const unpainted = paintedMarks.length ? `${text}:not(:where(${paintedMarks.join(',')}))` : text;
    add(unpainted, 'box-shadow:none!important;');
  }

  const highlighted = kind === 'mark';
  const decorated = highlighted ? rule : `html[${attribute}="custom"][${paragraphDecorationAttribute(kind)}] ${scope}`;
  const start = highlighted ? markStart : 'var(--m-theme1-background)';
  const endColor = highlighted ? markEnd : 'var(--m-theme2-background)';
  const opacity = highlighted ? 'var(--mv-paragraph-mark-opacity,var(--mv-paragraph-theme-mark-opacity,.3))' : '.3';
  add(decorated, 'position:relative;padding-inline:clamp(22px,12%,50px);');
  for (const end of ['before', 'after']) {
    const before = end === 'before';
    const geometry = before ? 'inset-inline-start:2%;top:.7em;' : 'inset-inline-end:2%;bottom:.45em;';
    const gradient = `linear-gradient(135deg,${before ? start : endColor},${before ? endColor : start})`;
    const mask = highlighted ? `var(--mv-paragraph-mark-${end},var(--mv-paragraph-theme-mark-${end},var(--mv-paragraph-q01-${end})))` : `var(--mv-paragraph-${kind}-${end})`;
    add(`${decorated}::${end}`, `content:"";position:absolute;${geometry}width:min(40px,9%);aspect-ratio:4/3;opacity:${opacity};background:${gradient};mask:${mask} center / contain no-repeat;pointer-events:none;`);
  }
}

export function paragraphDemoRules() {
  const rules = [];
  for (const kind of Object.keys(paragraphFormats)) {
    addParagraphRules((selector, declarations) => rules.push(`${selector}{${declarations}}`), `[data-mv-paragraph-demo="${kind}"]`, kind);
  }
  return rules.join('');
}
