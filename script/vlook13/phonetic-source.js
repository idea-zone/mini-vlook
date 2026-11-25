export const codePhoneticPattern = '^.?\\{(.*)\\}\\s*\\((.*)\\)$';

const pattern = new RegExp(codePhoneticPattern);
const originalSources = new WeakMap();

export function codePhoneticSource(node) {
  if (!node?.matches('span[data-type="code"]') || node.closest('[custom-f~="pg"]')) return null;
  const rendered = node.classList.contains('vk-pg') && node.firstElementChild?.tagName === 'RUBY';
  if (rendered) return originalSources.get(node) ?? null;

  const source = node.innerHTML;
  const match = pattern.exec(source);
  return match?.[1]?.trim() && match[2]?.trim() ? source : null;
}

export function rememberCodePhoneticSource(node, source) {
  originalSources.set(node, source);
}

export function restoreCodePhoneticSource(node, source) {
  node.innerHTML = source;
  node.classList.remove('vk-pg');
  if (!node.className) node.removeAttribute('class');
  node.removeAttribute('custom-codelabel-pg-text');
  node.removeAttribute('custom-codelabel-pg-data');
}

export function colorBlockHTML(block) {
  const rendered = [...block.querySelectorAll('span.vk-pg[data-type="code"]')];
  if (rendered.length === 0) return block.outerHTML;

  const copy = block.cloneNode(true);
  copy.querySelectorAll('span.vk-pg[data-type="code"]').forEach((node, index) => {
    const source = originalSources.get(rendered[index]);
    if (source !== undefined) restoreCodePhoneticSource(node, source);
  });
  return copy.outerHTML;
}
