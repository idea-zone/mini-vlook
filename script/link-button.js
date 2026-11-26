import {isVlookBoundaryText, readInlineColorTail} from './badge-groups.js';

const previewAnchor = 'a[href]:not([href=""]):is([data-type~="kbd"],:has(> :is(kbd,span[data-type~="kbd"])))';
export const previewButtonLink = '.b3-typography :is(' + previewAnchor + ')';
export const linkButtonExclusions = '.av,[data-type="NodeAttributeView"],[data-type="NodeHTMLBlock"],.html-block';
const nativeButtonLink = 'span[data-type~="a"][data-type~="kbd"][data-href]';
const footnoteButton = ':is(span[data-type~="kbd"],a[data-type~="kbd"][href=""]):has(+ sup.footnotes-ref > a[href^="#footnotes-def-"])';
const colorNames = /^[a-z0-9]+$/;
const trimBoundary = text => text.replace(/^[\u200b\u2060\ufeff]+|[\u200b\u2060\ufeff]+$/g, '');

function previewLinkOf(element) {
  if (element.matches(previewAnchor)) return element;
  if (!element.matches('em,strong,b,i') || element.children.length !== 1) return null;
  const onlyLink = [...element.childNodes].every(node=>node===element.firstElementChild || isVlookBoundaryText(node));
  return onlyLink && element.firstElementChild.matches(previewAnchor) ? element.firstElementChild : null;
}

// SiYuan keeps the image Markdown as text inside its combined link/keycap mark.
// An image rendered beside the link belongs to the surrounding paragraph.
function iconSource(text) {
  const source = trimBoundary(text);
  const match = /(?<![\\\x60])!\[([^\]\r\n]*)\]\(((?:\\[()]|[^()\s\\])+)\)/.exec(source);
  if (!match) return null;
  const path = match[2].replace(/\\([()])/g, '$1');
  if (/[\u0000-\u001f\u007f]/.test(path)) return null;
  try {
    const url = new URL(path.startsWith('assets/') ? '/' + path : path, document.baseURI);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || !/\.(?:svg|png)$/i.test(url.pathname)) return null;
    if (/^\/?assets\//.test(path) && !url.pathname.startsWith('/assets/')) return null;
    const caption = (source.slice(0, match.index) + source.slice(match.index + match[0].length)).trim();
    return {url: url.href, caption, alt: match[1].trim() || caption || '打开链接', after: !!source.slice(0, match.index).trim()};
  } catch {
    return null;
  }
}

function cssString(text) {
  return '"' + text.replace(/["\\\u0000-\u001f\u007f]/g, char => '\\' + char.codePointAt(0).toString(16) + ' ') + '"';
}

export function createLinkButtonIcons() {
  const images = new WeakMap();
  return (label, invalidate, source = label.textContent) => {
    const icon = iconSource(source);
    if (!icon) return '';
    let load = images.get(label);
    if (load?.url !== icon.url) {
      const image = new Image();
      load = {url: icon.url, loaded: false};
      images.set(label, load);
      image.onload = () => {
        if (images.get(label) !== load) return;
        load.loaded = true;
        invalidate();
      };
      image.src = icon.url;
    }
    const caption = icon.caption || (load.loaded ? '' : icon.alt);
    const iconAlt = icon.caption ? '' : icon.alt;
    const imageCSS = load.loaded ? '--mv-link-icon-image:url(' + cssString(icon.url) + ');' +
      '--mv-link-icon-generated:"" / ' + cssString(iconAlt) + ';' : '';
    return '--mv-link-icon-font:0px;--mv-link-icon-caption:' + (caption ? cssString(caption) : 'none') + ';' +
      '--mv-link-icon-order:' + (icon.after ? '1' : '-1') + ';' + imageCSS;
  };
}

export function linkButtonColorStyle({key, emphasis, colors}) {
  if (!emphasis) return '--mv-link-button-foreground:' + colors.onlyValueColor + ';';
  const name = key.toLowerCase().replace(/!$/, '');
  if (!colorNames.test(name)) return '';
  return '--mv-link-button-color:' + colors.nameBgColor + ';' +
    '--mv-link-button-color-ink:var(--mv-inline-underline-ink-' + name + ',' + colors.nameColor + ');' +
    '--mv-link-button-secondary-fill:var(--mv-link-button-color);--mv-link-button-secondary-ink:var(--mv-link-button-color-ink);';
}

// The desktop export-preview renderer turns internal links into footnotes. Use
// its own fragment target and recover abbreviated labels from the hidden editor.
export function createPreviewFootnoteLinks() {
  const links = new Map();
  function scan() {
    for (const link of links.keys()) if (!link.isConnected) links.delete(link);
    const rows = new Set([...document.querySelectorAll('.protyle-preview .b3-typography [id] > ' + footnoteButton)]
      .map(node => node.parentElement));
    for (const row of rows) {
      if (row.closest(linkButtonExclusions)) continue;
      const original = row.closest('.protyle')?.querySelector('.protyle-wysiwyg [data-node-id="' + CSS.escape(row.id) + '"]');
      const source = original ? [...original.querySelectorAll(nativeButtonLink)].filter(node=>node.closest('[data-node-id]')===original) : [];
      const candidates = [...row.children].filter(node => node.matches(footnoteButton) || previewLinkOf(node));
      if (!source.length || candidates.length !== source.length) continue;
      for (const [index, candidate] of candidates.entries()) {
        if (!candidate.matches(footnoteButton)) continue;
        const native = source[index];
        const href = native.getAttribute('data-href');
        const raw = trimBoundary(native.textContent);
        const label = trimBoundary(candidate.textContent);
        const excerpt = label.replace(/(?:\.{3,}|…)$/, '');
        if (!href.startsWith('siyuan://blocks/') || (raw !== label && (excerpt === label || !raw.startsWith(excerpt)))) continue;
        const footnote = candidate.nextElementSibling;
        const target = footnote.querySelector(':scope > a[href^="#footnotes-def-"]').getAttribute('href');
        if (!row.closest('.b3-typography').querySelector('#' + CSS.escape(target.slice(1)))) continue;
        const link = candidate.tagName === 'A' ? candidate : document.createElement('a');
        link.setAttribute('href', target);
        if (link !== candidate) {
          link.setAttribute('data-type', native.getAttribute('data-type'));
          candidate.before(link);
          link.append(candidate);
        }
        links.set(link,{footnote,source:raw,restore:()=>{
          if (link === candidate) link.setAttribute('href','');
          else if (candidate.parentElement === link) link.replaceWith(candidate);
        }});
      }
    }
  }
  return {scan, get:link=>links.get(link), destroy(){ for (const entry of links.values()) entry.restore(); links.clear(); }};
}

export function previewButtonGroups(scope, footnotes) {
  const nodes = [...scope.childNodes].filter(node => !isVlookBoundaryText(node));
  return nodes.flatMap((node, index) => {
    if (node.nodeType !== 1) return [];
    const link = previewLinkOf(node);
    if (!link) return [];
    const label = link.querySelector(':scope > :is(kbd,span[data-type~="kbd"])') ?? link;
    const native = footnotes.get(link);
    const tailIndex = native && nodes[index+1] === native.footnote ? index+1 : index;
    return [{kind:'link-button',code:node,link,label,source:native?.source,footnote:native?.footnote,
      ...readInlineColorTail(nodes, tailIndex, true)}];
  });
}

export function isButtonOnlyParagraph(scope, groups, isColor) {
  const buttons = groups.filter(group => group.kind === 'link-button');
  if (!buttons.length || !(scope.matches('p') || scope.parentElement.matches('[data-type="NodeParagraph"]'))) return false;
  const members = new Set(buttons.map(({code}) => code));
  const closers = new Set();
  for (const group of buttons) {
    if (group.footnote) members.add(group.footnote);
    if (!group.color || !isColor(group.color.textContent)) continue;
    members.add(group.color);
    if (group.delimiters) {
      members.add(group.delimiters[0]);
      closers.add(group.delimiters[1]);
    }
  }
  return [...scope.childNodes].every(node => members.has(node) || (node.nodeType === 3 &&
    /^[\s\u200b-\u200d\u2060\ufeff]*$/.test(closers.has(node) ? node.data.replace('_', '') : node.data)));
}
