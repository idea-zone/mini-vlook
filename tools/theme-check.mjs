#!/usr/bin/env node
/**
 * tools/theme-check.mjs — mini-vlook 变量链三层覆盖静态校验器（契约 C1）
 *
 * 用法:
 *   node tools/theme-check.mjs                 # 校验，输出缺口清单，exit 0/1
 *   node tools/theme-check.mjs --json          # 以 JSON 输出
 *   node tools/theme-check.mjs --official <dir>  # 官方主题目录（默认 ../../../conf/appearance/themes）
 *
 * 校验内容（对应 contracts/variables-chain.md C1）:
 *   1) 悬空引用扫描：styles/ 全部 CSS + theme.css 中 var(--X) 引用必须可解析
 *      （:root 定义全局可见；html[data-theme-mode="dark"] 块内定义仅 dark 作用域可见）
 *   2) 官方覆盖：daylight(light)/midnight(dark) 定义的全部 --b3-* 必须在本主题可解析
 *   3) 逐配色完备性：每个 vlook-30 文件必须自行定义「变量链需要从 VLOOK 层获取」的变量
 *      （运行时仅激活一套配色，因此对每套配色独立判定）
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss } from './css-parse.mjs';

const args = process.argv.slice(2);
function argOf(flag, dflt) {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
}
const asJson = args.includes('--json');

const THEME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STYLES_DIR = join(THEME_ROOT, 'styles');
const OFFICIAL_DIR = argOf('--official', resolve(THEME_ROOT, '..', '..', '..', 'conf', 'appearance', 'themes'));

/** 由宿主（思源核心）在运行时定义、主题内不必定义的变量 */
const HOST_DEFINED = new Set(['--b3-font-size-editor']);

/** 收集主题内全部 CSS 文件 */
function listCssFiles() {
  const files = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.css')) files.push(p);
    }
  };
  walk(STYLES_DIR);
  const themeCss = join(THEME_ROOT, 'theme.css');
  if (existsSync(themeCss)) files.push(themeCss);
  return files;
}

function officialVars() {
  const out = { light: new Set(), dark: new Set() };
  const dl = join(OFFICIAL_DIR, 'daylight', 'theme.css');
  const mn = join(OFFICIAL_DIR, 'midnight', 'theme.css');
  if (existsSync(dl)) {
    const p = parseCss(readFileSync(dl, 'utf8'));
    for (const name of [...p.defs.light.keys(), ...p.defs.dark.keys()]) {
      if (name.startsWith('--b3-')) out.light.add(name);
    }
  }
  if (existsSync(mn)) {
    const p = parseCss(readFileSync(mn, 'utf8'));
    for (const name of [...p.defs.light.keys(), ...p.defs.dark.keys()]) {
      if (name.startsWith('--b3-')) out.dark.add(name);
    }
  }
  return out;
}

const rel = (p) => relative(THEME_ROOT, p).replace(/\\/g, '/');

// ---------- main ----------
const files = listCssFiles();
const parsed = new Map();
for (const f of files) parsed.set(f, parseCss(readFileSync(f, 'utf8')));

// 全局可解析集合：:root（light 上下文）定义对 light/dark 都可见；dark 块定义仅 dark 可见
const rootDefs = new Set();
const darkOnlyDefs = new Set();
for (const p of parsed.values()) {
  for (const name of p.defs.light.keys()) rootDefs.add(name);
  for (const name of p.defs.dark.keys()) darkOnlyDefs.add(name);
}
function resolvable(name, scope) {
  return rootDefs.has(name) || (scope === 'dark' && darkOnlyDefs.has(name));
}

const gaps = { dangling: [], missingOfficial: [], perThemeMissing: [], syntax: [] };
for (const [file, p] of parsed) {
  for (const error of p.errors) gaps.syntax.push({ file: rel(file), error });
}

// 1) 悬空引用
for (const [f, p] of parsed) {
  const seen = new Set();
  for (const r of p.refs) {
    const key = r.scope + ':' + r.name;
    if (seen.has(key)) continue;
    seen.add(key);
    if (HOST_DEFINED.has(r.name)) continue;
    if (!resolvable(r.name, r.scope)) {
      gaps.dangling.push({ file: rel(f), scope: r.scope, name: r.name });
    }
  }
}

// 2) 官方 --b3-* 覆盖
const off = officialVars();
for (const scope of ['light', 'dark']) {
  for (const name of off[scope]) {
    if (!resolvable(name, scope)) gaps.missingOfficial.push({ scope, name });
  }
}
gaps.missingOfficial.sort((a, b) => a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name));

// 3) 逐配色完备性：链文件消费、但只有 vlook-30 层能提供的变量
const isVlook = (f) => /vlook-30-.+\.css$/.test(f);
const isChainLayer = (f) => /my-theme-config(-dk)?\.css$|theme-conifg(-dk)?\.css$/.test(f);
// my-config/conifg 自身定义（含 dark）——链内自供给
const chainSelf = new Set();
for (const [f, p] of parsed) {
  if (!isChainLayer(f)) continue;
  for (const n of p.defs.light.keys()) chainSelf.add(n);
  for (const n of p.defs.dark.keys()) chainSelf.add(n);
}
// 链消费集合（light / dark 分开）
const chainConsumers = { light: new Map(), dark: new Map() }; // name -> 消费文件列表
for (const [f, p] of parsed) {
  if (!isChainLayer(f)) continue;
  for (const r of p.refs) {
    if (chainSelf.has(r.name)) continue; // 链内可解析
    if (r.name.startsWith('--b3-')) continue; // 官方覆盖检查（第 2 项）负责
    if (!chainConsumers[r.scope].has(r.name)) chainConsumers[r.scope].set(r.name, []);
    chainConsumers[r.scope].get(r.name).push(rel(f));
  }
}
for (const [f, p] of parsed) {
  if (!isVlook(f)) continue;
  const ownLight = new Set(p.defs.light.keys());
  const ownDark = new Set([...p.defs.light.keys(), ...p.defs.dark.keys()]);
  for (const [name, users] of chainConsumers.light) {
    if (!ownLight.has(name)) gaps.perThemeMissing.push({ file: rel(f), scope: 'light', name, users: [...new Set(users)] });
  }
  for (const [name, users] of chainConsumers.dark) {
    if (!ownDark.has(name)) gaps.perThemeMissing.push({ file: rel(f), scope: 'dark', name, users: [...new Set(users)] });
  }
}
gaps.perThemeMissing.sort((a, b) => a.file.localeCompare(b.file) || a.scope.localeCompare(b.scope) || a.name.localeCompare(b.name));

const fail = gaps.dangling.length + gaps.missingOfficial.length + gaps.perThemeMissing.length + gaps.syntax.length > 0;
const summary = {
  ok: !fail,
  themeRoot: THEME_ROOT,
  filesChecked: files.length,
  dangling: gaps.dangling.length,
  missingOfficial: gaps.missingOfficial.length,
  perThemeMissing: gaps.perThemeMissing.length,
  syntax: gaps.syntax.length,
  details: gaps,
};
if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
} else {
  console.log(`theme-check: files=${files.length} dangling=${gaps.dangling.length} missingOfficial=${gaps.missingOfficial.length} perThemeMissing=${gaps.perThemeMissing.length} syntax=${gaps.syntax.length}`);
  for (const g of gaps.syntax) console.log(`  ${g.file}: ${g.error}`);
  if (gaps.dangling.length) {
    console.log('\n[悬空引用]');
    for (const g of gaps.dangling) console.log(`  ${g.file} (${g.scope}) ${g.name}`);
  }
  if (gaps.missingOfficial.length) {
    console.log('\n[官方 --b3-* 缺失]');
    for (const g of gaps.missingOfficial) console.log(`  (${g.scope}) ${g.name}`);
  }
  if (gaps.perThemeMissing.length) {
    console.log('\n[逐配色缺失（链需要 vlook-30 层提供）]');
    let lastFile = '';
    for (const g of gaps.perThemeMissing) {
      if (g.file !== lastFile) { console.log(`  ${g.file}:`); lastFile = g.file; }
      console.log(`    (${g.scope}) ${g.name}  <- ${g.users.join(', ')}`);
    }
  }
}
process.exit(fail ? 1 : 0);
