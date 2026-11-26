import {codePhoneticSource} from './vlook13/phonetic-source.js';

// C73: only editor boundary markers may disappear between group members.
export const isVlookBoundary = text => /^[\u200b-\u200d\u2060\ufeff]*$/.test(text);
export const isVlookBoundaryText = node => node?.nodeType === 3 && isVlookBoundary(node.data);
const types = node => node?.tagName === 'SPAN' ? (node.getAttribute('data-type') || '').trim().split(/\s+/).filter(type => type !== 'text').sort().join(' ') : '';
const singleTypes = new Map([
  ['code em', 'badge'],
  ['code count em', 'count'],
  ['chked code em', 'checkbox'],
  ['code em unchk', 'checkbox'],
  ['em strong', 'scratch'],
  ['em strong wzCoatHide', 'scratch'],
  ['em strong wzCoatShow', 'scratch'],
  ['mark strong', 'progress'],
  ['em mark', 'steps'],
  ['em sup', 'sup-phonetic'],
]);
const inlineTypes = new Map([
  ['strong', 'inline-strong'],
  ['em', 'inline-em'],
  ['mark', 'inline-mark'],
  ['u', 'inline-u'],
  ['sup', 'inline-sup'],
  ['sub', 'inline-sub'],
]);
const inlineKinds = new Set(inlineTypes.values());
export const isInlineColorKind = kind => inlineKinds.has(kind);
export const usesInlineColorTail = kind => isInlineColorKind(kind) || kind === 'link-button';
export const isBadgeColor = node => types(node) === 'em sub';
const openUnderscore = /^[\u200b-\u200d\u2060\ufeff]*_[\u200b-\u200d\u2060\ufeff]*$/;
const closeUnderscore = /^[\u200b-\u200d\u2060\ufeff]*_(?!_)/;

export function readInlineColorTail(nodes, index, preview = false) {
  const next = nodes[index + 1];
  if (isBadgeColor(next) || (preview && next?.matches?.('em:has(> sub:only-child)')
    && next.textContent === next.firstElementChild.textContent)) return {color: next};

  // Lute can preserve the two Markdown delimiters as literal text.
  const sub = nodes[index + 2], close = nodes[index + 3];
  if (next?.nodeType === 3 && openUnderscore.test(next.data) && (types(sub) === 'sub' || (preview && sub?.tagName === 'SUB'))
    && close?.nodeType === 3 && closeUnderscore.test(close.data)) return {color: sub, delimiters: [next, close]};
  return {color: null};
}

const buttonTypes = new Set(['a kbd', 'a em kbd', 'a kbd strong', 'a em kbd strong']);
function inlineColorKind(node, type = types(node)) {
  return buttonTypes.has(type) && node.getAttribute('data-href')?.trim() ? 'link-button' : inlineTypes.get(type);
}

export function normalizeInlineColorTail({color, delimiters}) {
  if (!delimiters) return;
  const [open, close] = delimiters;
  color.setAttribute('data-type', 'em sub');
  open.remove();
  close.deleteData(close.data.indexOf('_'), 1);
}

function componentKind(node, type = types(node)) {
  if (type === 'code') return codePhoneticSource(node) ? 'code-phonetic' : null;
  return singleTypes.get(type) ?? null;
}

export function vlookColorKind(node) {
  const type = types(node);
  return componentKind(node, type) ?? inlineColorKind(node, type) ?? null;
}

export function isVlookColorHead(kind, node) {
  const type = types(node);
  if (kind === 'badge') return type === 'em';
  if (kind === 'count') return type === 'count em';
  if (kind === 'checkbox') return type === 'chked em' || type === 'em unchk';
  return kind === 'scratch' && ['em', 'em wzCoatHide', 'em wzCoatShow'].includes(type);
}

export function parseVlookColorGroups(parent) {
  if (!parent || parent.closest?.('.av')) return [];
  const nodes = [...parent.childNodes].filter(n => !isVlookBoundaryText(n));
  const groupsAt = new Map();
  const claimed = new Set();
  // Existing components claim their cores, heads and tails before plain italic
  // spans can become colorable text in their own right.
  for (let i = 0; i < nodes.length; i++) {
    const start = i;
    let head = null, code = nodes[i], kind = componentKind(code);
    if (!kind) {
      const next = nodes[i + 1];
      kind = componentKind(next);
      if (!kind || !isVlookColorHead(kind, code)) continue;
      if (kind === 'checkbox' && (types(code) === 'chked em') !== (types(next) === 'chked code em')) continue;
      head = code;
      code = nodes[++i];
    }
    const tail = kind === 'badge' && isVlookColorHead(kind, nodes[i + 1]) ? nodes[++i] : null;
    const color = isBadgeColor(nodes[i + 1]) ? nodes[++i] : null;
    const members = [head, code, tail, color].filter(Boolean);
    groupsAt.set(start, {kind, head, code, tail, color, members});
    for (const member of members) claimed.add(member);
  }

  const groups = [];
  for (let i = 0; i < nodes.length; i++) {
    const component = groupsAt.get(i);
    if (component) groups.push(component);
    const code = nodes[i];
    if (claimed.has(code)) continue;
    const kind = inlineColorKind(code);
    if (!kind) continue;
    if (kind === 'link-button' && parent.closest?.('[data-type="NodeAttributeView"],[data-type="NodeHTMLBlock"],.html-block')) continue;
    let color = null;
    let delimiters;
    if (!claimed.has(nodes[i + 1])) {
      ({color, delimiters} = readInlineColorTail(nodes, i));
      if (color) i += delimiters ? 3 : 1;
    }
    groups.push({kind, head: null, code, tail: null, color, delimiters, members: color ? [code, color] : [code]});
  }
  return groups;
}

export function findVlookColorGroup(node) {
  const member = node?.closest?.('span[data-type]');
  if (!member) return null;
  return parseVlookColorGroups(member.parentElement).find(group => group.members.includes(member)) ?? null;
}
export function badgeContainsSelection(group, selection) {
  if (!selection?.rangeCount) return false;
  const range=selection.getRangeAt(0),node=selection.focusNode,offset=selection.focusOffset;
  if (!selection.isCollapsed) return group.members.some(member=>range.intersectsNode(member));
  const first=group.members[0],last=group.members.at(-1);
  const bounds=document.createRange();bounds.setStartBefore(first);bounds.setEndAfter(last);
  if (bounds.comparePoint(node,offset)===0) return true;
  return node.nodeType===3 && ((offset===0 && node.previousSibling===last) || (offset===node.length && node.nextSibling===first));
}
