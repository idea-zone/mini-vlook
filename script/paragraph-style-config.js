export const paragraphDecorations = Object.freeze({
  q01: '圆双引号', q02: '方双引号', q03: '尖双引号', f01: '圆角半框', f02: '方角半框',
  t01: '三角形', c01: '双圆环', l01: '叶子', m01: '水墨注释圈', m02: '水墨撇',
});

export const paragraphFormats = Object.freeze({
  strong: {label: '段落加粗', sample: '把重点放在段落中央', fields: {}},
  em: {label: '段落斜体', sample: '给旁注和补充说明留出位置', fields: {color: '字色'}},
  mark: {label: '段落高亮', sample: '用引用装饰突出一整段文字', fields: {start: '渐变起始色', end: '渐变结束色', opacity: '装饰透明度 (%)'}},
  u: {label: '段落下划线', sample: '用一条细线分隔上下文', fields: {start: '渐变起始色', end: '渐变结束色', opacity: '分隔线透明度 (%)'}},
});

export function normalizeParagraphStyles(value) {
  return Object.fromEntries(Object.entries(paragraphFormats).map(([kind, {fields}]) => {
    const setting = value?.[kind];
    const mode = ['off', 'custom'].includes(setting?.mode) ? setting.mode : 'theme';
    const decoration = typeof setting?.decoration === 'string' && Object.hasOwn(paragraphDecorations, setting.decoration) ? setting.decoration : null;
    const options = {};
    for (const name of Object.keys(fields)) {
      const entry = setting?.[name];
      if (name === 'opacity') {
        options[name] = Number.isInteger(entry) && entry >= 0 && entry <= 100 ? entry : null;
      } else {
        options[name] = typeof entry === 'string' && /^#[0-9a-f]{6}$/i.test(entry) ? entry.toLowerCase() : null;
      }
    }
    return [kind, {mode, decoration, ...options}];
  }));
}

export const defaultParagraphStyles = Object.freeze(Object.fromEntries(Object.entries(normalizeParagraphStyles())
  .map(([kind, settings]) => [kind, Object.freeze(settings)])));
