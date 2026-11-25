/**
 * tools/css-parse.mjs — 轻量 CSS 自定义属性解析（无依赖，主题链专用）
 *
 * 约定：
 * - 去注释；字符串字面量内部的结构字符（{}；）不参与块/声明切分
 * - scope: 'light' | 'dark'（处于 html[data-theme-mode="dark"] 块内即 dark）
 * - defs.light = :root 等非 dark 上下文定义；defs.dark = dark 块内定义
 */
export const DARK_SEL = /data-theme-mode\s*=\s*["']?dark/i;

export function stripComments(text) {
  // Keep offsets stable for replacements; comment markers inside strings are data.
  return text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g,
    token => token.startsWith('/*') ? token.replace(/[^\r\n]/g, ' ') : token);
}

function declarations(text) {
  const t = stripComments(text);
  const items = [], errors = [];
  const stack = [];
  let start = 0, quote = null, parentheses = 0;
  function handleDecl(end) {
    const m = /^(\s*)(--[A-Za-z0-9-]+)\s*:\s*([\s\S]*)$/.exec(t.slice(start, end));
    if (!m) return;
    const value = m[3].trim();
    const valueStart = start + m[0].length - m[3].length;
    items.push({ name: m[2], value, start: valueStart, end: valueStart + m[3].trimEnd().length,
      scope: stack.some(s => DARK_SEL.test(s)) ? 'dark' : 'light' });
  }
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quote) {
      if (ch === '\\') { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === '(') { parentheses++; continue; }
    if (ch === ')') { if (parentheses) parentheses--; else errors.push(`Unexpected ) at ${i}`); continue; }
    if (parentheses) continue;
    if (ch === '{') { stack.push(t.slice(start, i).trim()); start = i + 1; }
    else if (ch === '}' || ch === ';') {
      handleDecl(i);
      start = i + 1;
      if (ch === '}') { if (stack.length) stack.pop(); else errors.push(`Unexpected } at ${i}`); }
    }
  }
  if (quote || parentheses || stack.length) errors.push('Unclosed CSS string, function or block');
  handleDecl(t.length);
  return { items, errors };
}

export function parseCss(text, { lastDefinition = false } = {}) {
  const { items, errors } = declarations(text);
  const defs = { light: new Map(), dark: new Map() }, refs = [];
  for (const { name, value, scope } of items) {
    if (lastDefinition || !defs[scope].has(name)) defs[scope].set(name, { value });
    for (const m of value.matchAll(/var\(\s*(--[A-Za-z0-9-]+)/g)) refs.push({ name: m[1], scope });
  }
  return { defs, refs, errors };
}

/** 提取最终 light 定义值（完整 CSS 值，用于值溯源）。 */
export function extractVar(text, name) {
  return parseCss(text, { lastDefinition: true }).defs.light.get(name)?.value ?? null;
}

/** 提取某变量在某作用域（light/dark）的定义值；light 未定义时回退 :root 之外无 */
export function scopedValue(text, name, scope) {
  const { defs } = parseCss(text, { lastDefinition: true });
  const hit = defs[scope].get(name) ?? defs.light.get(name);
  return hit ? hit.value : null;
}

/** Replace every declaration of selected variables, including complete data URLs. */
export function replaceVariables(text, values, { scope } = {}) {
  const { items, errors } = declarations(text);
  if (errors.length) throw new Error(`Invalid CSS: ${errors.join('; ')}`);
  const replacements = items.filter(d => (!scope || d.scope === scope) && values.has(d.name) && values.get(d.name) !== d.value)
    .map(d => ({ ...d, value: values.get(d.name) }));
  for (const r of replacements.reverse()) text = text.slice(0, r.start) + r.value + text.slice(r.end);
  return { text, replaced: replacements.length };
}

// ---------- 颜色工具 ----------
export function parseColor(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  let m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) {
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  m = /^#([0-9a-f]{3})$/i.exec(s);
  if (m) {
    const [r, g, b] = m[1].split('').map((c) => parseInt(c + c, 16));
    return { r, g, b };
  }
  m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(s);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  return null;
}

/** '#rrggbb' + 两位 alpha 后缀（仅接受 6 位 hex，否则原样返回） */
export function withAlphaSuffix(v, aa) {
  const s = (v ?? '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s + aa : null;
}

export function rgbTriplet(v) {
  const c = parseColor(v);
  return c ? `${c.r}, ${c.g}, ${c.b}` : null;
}

/** 乘法调暗（factor<1），返回 hex */
export function darken(v, factor) {
  const c = parseColor(v);
  if (!c) return null;
  const to2 = (n) => Math.max(0, Math.min(255, Math.round(n * factor))).toString(16).padStart(2, '0');
  return '#' + to2(c.r) + to2(c.g) + to2(c.b);
}

export function rgbaStr(v, a) {
  const c = parseColor(v);
  return c ? `rgba(${c.r}, ${c.g}, ${c.b}, ${a})` : null;
}
