// C73: only editor boundary markers may disappear between badge members.
const boundaryText = /^[\u200b-\u200d\u2060\ufeff]*$/;
const types = node => node?.nodeType === 1 ? (node.getAttribute('data-type') || '').trim().split(/\s+/).sort().join(' ') : '';
// `text` is an existing editor metadata token, not a specialized widget type.
export const isBadgeCode = node => ['code em','code em text'].includes(types(node));
export const isBadgeText = node => ['em','em text'].includes(types(node));
export const isBadgeColor = node => types(node) === 'em sub';
export function parseBadgeGroups(parent) {
  if (!parent || parent.closest?.('.av')) return [];
  const nodes = [...parent.childNodes].filter(n => n.nodeType !== 3 || !boundaryText.test(n.data));
  const groups = [];
  for (let i=0;i<nodes.length;i++) {
    let head=null, code=nodes[i];
    if (isBadgeText(code) && isBadgeCode(nodes[i+1])) { head=code; code=nodes[++i]; }
    if (!isBadgeCode(code)) continue;
    const tail=isBadgeText(nodes[i+1]) ? nodes[++i] : null;
    const color=isBadgeColor(nodes[i+1]) ? nodes[++i] : null;
    const members=[head,code,tail,color].filter(Boolean);
    groups.push({head,code,tail,color,members});
  }
  return groups;
}
export function findBadgeGroup(node) {
  if (node?.nodeType !== 1 || node.closest('.av')) return null;
  return parseBadgeGroups(node.parentElement).find(g=>g.members.includes(node)) || null;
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
