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
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ');
}

export function parseCss(text) {
  const t = stripComments(text);
  const defs = { light: new Map(), dark: new Map() };
  const refs = [];
  const stack = [];
  let buf = '';
  let quote = null;

  function scopeNow() {
    return stack.some((s) => DARK_SEL.test(s)) ? 'dark' : 'light';
  }
  function handleDecl(decl) {
    const m = decl.match(/(?:^|[\s;])(--[A-Za-z0-9-]+)\s*:\s*([^]*)$/);
    if (!m) return;
    const name = m[1];
    const value = m[2].trim();
    const scope = scopeNow();
    const target = scope === 'dark' ? defs.dark : defs.light;
    if (!target.has(name)) target.set(name, { value });
    for (const rm of value.matchAll(/var\(\s*(--[A-Za-z0-9-]+)/g)) {
      refs.push({ name: rm[1], scope });
    }
  }

  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (quote) {
      buf += ch;
      if (ch === '\\' && i + 1 < t.length) { buf += t[i + 1]; i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; buf += ch; continue; }
    if (ch === '{') { stack.push(buf.trim()); buf = ''; continue; }
    if (ch === '}') {
      if (buf.trim()) handleDecl(buf);
      buf = '';
      stack.pop();
      continue;
    }
    if (ch === ';') {
      if (buf.trim()) handleDecl(buf);
      buf = '';
      continue;
    }
    buf += ch;
  }
  if (buf.trim()) handleDecl(buf);
  return { defs, refs };
}

/** 提取文本中某变量的第一处定义值（无作用域区分，用于值溯源） */
export function extractVar(text, name) {
  const m = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*([^;{}]+);').exec(text);
  return m ? m[1].trim() : null;
}

/** 提取某变量在某作用域（light/dark）的定义值；light 未定义时回退 :root 之外无 */
export function scopedValue(text, name, scope) {
  const { defs } = parseCss(text);
  const hit = defs[scope].get(name) ?? defs.light.get(name);
  return hit ? hit.value : null;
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
