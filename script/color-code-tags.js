// MV-BUG-0062: 预置色板线框（行内代码色号）。
// 把内容刚好是一个色号的「行内代码」标记为 custom-tag-color / custom-tag-em，
// 由 styles/v-color-codes.css（移植 VLOOK .v-tag）按色号渲染。
// 沿用主题既有 custom-codelabel-* 的属性标记做法：不改文本、不新增节点，
// Markdown 重渲染丢弃属性后由观察器重新标注。
import { resolveVlookColor } from './theme-vlook-plugin.js';

const SURFACES = '.protyle-wysiwyg,.b3-typography';
// 行内代码在所有渲染通道下的等价选择器。
const INLINE_CODE = 'code:not(.hljs), span[data-type~="code"]';
const COLOR_TOKEN = /^[\u200b-\u200d\u2060\ufeff]*([A-Za-z0-9]{2})(!)?[\u200b-\u200d\u2060\ufeff]*$/;

// 只在「纯文本节点、且文本是一个完整色号」时认领，避免误伤普通行内代码。
function colorOf(element) {
  if (element.closest('.av, [data-readonly="true"], .code-block, pre, .html-block')) return null;
  // 只接受单一文本子节点（行内代码不应含其它元素）。
  if (element.children.length) return null;
  const match = COLOR_TOKEN.exec(element.textContent || '');
  if (!match) return null;
  const raw = match[1] + (match[2] ? '!' : '');
  const resolved = resolveVlookColor(raw);
  if (!resolved) return null;
  return { color: resolved.key.toLowerCase(), emphasis: resolved.emphasis };
}

function sync(element) {
  const found = colorOf(element);
  if (!found) {
    if (element.hasAttribute('custom-tag-color')) element.removeAttribute('custom-tag-color');
    if (element.hasAttribute('custom-tag-em')) element.removeAttribute('custom-tag-em');
    return;
  }
  const color = found.color.replace(/!$/, '');
  if (element.getAttribute('custom-tag-color') !== color) element.setAttribute('custom-tag-color', color);
  if (found.emphasis) {
    if (!element.hasAttribute('custom-tag-em')) element.setAttribute('custom-tag-em', '');
  } else if (element.hasAttribute('custom-tag-em')) {
    element.removeAttribute('custom-tag-em');
  }
}

export function createColorCodeTags() {
  let frame = undefined, destroyed = false;

  function sweep(root) {
    if (root.nodeType !== 1) return;
    if (root.matches(INLINE_CODE)) sync(root);
    for (const element of root.querySelectorAll?.(INLINE_CODE) || []) sync(element);
  }

  function update() {
    frame = undefined;
    if (destroyed) return;
    for (const surface of document.querySelectorAll(SURFACES)) sweep(surface);
  }

  const schedule = () => { if (!destroyed && frame === undefined) frame = requestAnimationFrame(update); };

  const observer = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      const surface = target?.closest(SURFACES);
      if (!surface) continue;
      if (record.type === 'characterData') {
        const code = target?.closest?.(INLINE_CODE);
        if (code) sync(code);
        continue;
      }
      if (record.type === 'attributes') {
        if (record.attributeName === 'custom-tag-color' || record.attributeName === 'custom-tag-em') continue;
        if (target.matches?.(INLINE_CODE)) sync(target);
        continue;
      }
      // childList: 新插入/替换的节点，或已标注节点被文本编辑改写。
      for (const node of record.addedNodes) if (node.nodeType === 1) sweep(node);
      if (target.matches?.(INLINE_CODE)) sync(target);
    }
  });

  observer.observe(document.body, {
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: ['data-type', 'class'],
  });
  update();

  return {
    destroy() {
      destroyed = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      observer.disconnect();
      for (const element of document.querySelectorAll('[custom-tag-color]')) {
        element.removeAttribute('custom-tag-color');
        element.removeAttribute('custom-tag-em');
      }
    },
  };
}
