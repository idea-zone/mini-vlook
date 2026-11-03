#!/usr/bin/env node
/**
 * tools/palette-sync.mjs — mini-vlook 配色补洞与同步工具
 *
 * 用法:
 *   node tools/palette-sync.mjs --fill           # 变量链补洞 dry-run（默认）
 *   node tools/palette-sync.mjs --fill --apply   # 补洞并写入
 *   node tools/palette-sync.mjs --sync <family> [--apply]   # 配色同步（T006）
 *     family: fancy | geek | hope | joint | solaris | thinking | x-bug320 | x-aurora | x-frost
 *
 * fill 阶段（对应 tasks.md T002 与 contracts/variables-chain.md C1/C2）:
 *   A. 配置层修复：my-theme-config(-dk).css / custom-plugin13/vlook13-config.css 的
 *      悬空引用与笔误（.var()、--key-*-dk、--m-d-fc-dk、--ac-bk-fade-dk、--d-f-c-dk、--v-theme1）
 *   B. vlook-30 逐文件补洞：字体别名 / 前景别名 / h-box-shadow / tbl-* /
 *      x-aurora|x-frost 的 theme-alt 套件 / owl 的 fd|fd-bd|tt 与 kbd|std-code 套件
 *
 * 值来源优先级：bak/vlook-27-<family>.css 同名值 → 主题自身基色推导 → 中性兜底。
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss, extractVar, withAlphaSuffix, rgbTriplet, darken, rgbaStr } from './css-parse.mjs';

const THEME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VLOOK_DIR = join(THEME_ROOT, 'styles', 'vlook');
const BAK_DIR = join(THEME_ROOT, 'bak');
const BACKUP_DIR = join(THEME_ROOT, 'tools', '.backup');

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const FILL = args.includes('--fill');
const syncIdx = args.indexOf('--sync');
const SYNC_FAMILY = syncIdx >= 0 ? args[syncIdx + 1] : null;

const ACCENTS = ['gd', 'pk', 'ye', 'lm', 'aq', 'la', 'bn', 'ro', 'rd', 'og', 'gn', 'cy', 'bu', 'vn', 'gy', 'pu', 'wn', 'ol', 'mn', 'se', 'wt', 'bk', 't1', 't2'];

const V27 = {
  fancy: 'vlook-27-fancy.css',
  geek: 'vlook-27-geek.css',
  hope: 'vlook-27-hope.css',
  joint: 'vlook-27-joint.css',
  owl: 'vlook-27-owl.css',
  solaris: 'vlook-27-solaris.css',
  thinking: 'vlook-27-thinking.css',
  'x-bug320': 'vlook-27-x-bug320.css',
};

const NEUTRAL = {
  '--tbl-h-bd-lg': '#96989b',
  '--tbl-h-bd-dk': '#898b8e',
  '--tbl-td-bg-lg': 'rgba(176, 178, 180, 0.2)',
  '--tbl-td-bg-dk': 'rgba(112, 114, 116, 0.2)',
};

const report = { applied: [], skipped: [], warnings: [] };
function log(...a) { console.log(...a); }

function familyOf(file) {
  const m = /vlook-30-(.+)\.css$/.exec(file);
  return m ? m[1] : null;
}

function v27Value(family, name) {
  const f = V27[family];
  if (!f) return null;
  const p = join(BAK_DIR, f);
  if (!existsSync(p)) return null;
  return extractVar(readFileSync(p, 'utf8'), name);
}

/** 在匹配选择器的块内（优先包含 anchorVar 的块）插入声明 */
function insertIntoBlock(text, selectorRe, anchorVar, lines) {
  if (!lines.length) return { text, where: null };
  const re = new RegExp(selectorRe, 'g');
  let target = null;
  let m;
  while ((m = re.exec(text)) !== null) {
    const open = text.indexOf('{', m.index);
    if (open < 0) break;
    // 找配对闭括号
    let depth = 0, i = open;
    for (; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') { depth--; if (depth === 0) break; }
    }
    const body = text.slice(open, i);
    if (!target || (anchorVar && body.includes(anchorVar) && !text.slice(target.open, target.close).includes(anchorVar))) {
      target = { open, close: i, body };
    }
    if (anchorVar && body.includes(anchorVar)) { target = { open, close: i, body }; break; }
  }
  if (!target) return { text, where: null };
  // 前一条声明可能省略行尾分号（CSS 允许块内最后一条省略），
  // 若 target.close 前最后一个非空白字符不是 ; { }，需先补分号再插入，
  // 否则新增行会被并入前一条声明的值，导致两败俱伤。
  // 前一条声明可能省略行尾分号（CSS 允许块内最后一条省略），
  // 若 target.close 前最后一个非空白字符不是 ; { }，需把分号追加到该行末尾再插入，
  // 否则新增行会被并入前一条声明的值，导致两败俱伤。
  let k = target.close - 1;
  while (k >= 0 && (text[k] === ' ' || text[k] === '\t' || text[k] === '\n' || text[k] === '\r')) k--;
  let head = '';
  if (k >= 0 && text[k] !== ';' && text[k] !== '{' && text[k] !== '}') {
    head = text.slice(k + 1, target.close); // 保留原有行尾空白/换行
    // 分号直接追加到最后一个非空白字符之后，避免产生孤立的 ";" 行
    return {
      text: text.slice(0, k + 1) + ';' + head + lines.map((l) => '  ' + l).join('\n') + '\n' + text.slice(target.close),
      where: text.slice(0, target.open).split('\n').length,
    };
  }
  const insertion = '\n' + lines.map((l) => '  ' + l).join('\n') + '\n';
  return { text: text.slice(0, target.close) + insertion + text.slice(target.close), where: text.slice(0, target.open).split('\n').length };
}

function backup(path) {
  if (!existsSync(path)) return null; // 新建文件无需备份
  mkdirSync(BACKUP_DIR, { recursive: true });
  const dest = join(BACKUP_DIR, path.split(/[\\/]/).pop() + '.' + Date.now() + '.bak');
  copyFileSync(path, dest);
  return dest;
}

function save(path, text, tag) {
  if (!APPLY) { log(`  [dry-run] ${tag}: 将写入 ${path}`); return; }
  backup(path);
  writeFileSync(path, text, 'utf8');
  report.applied.push(tag + ' -> ' + path);
  log(`  [applied] ${tag}`);
}

/** 简单文本替换（幂等：含目标即替换并返回 true） */
function replaceOnce(text, from, to, tag, file) {
  if (!text.includes(from)) {
    if (text.includes(to)) { report.skipped.push(`${tag}: 已修复`); return text; }
    report.warnings.push(`${tag}: 未找到目标文本 (${file})`);
    return text;
  }
  return text.split(from).join(to);
}

// ---------------- A. 配置层修复 ----------------
function fillConfigLayer() {
  log('== A. 配置层修复 ==');
  let p = join(THEME_ROOT, 'styles', 'my-theme-config.css');
  let t = readFileSync(p, 'utf8');
  t = replaceOnce(t, '--m-inline-strong-color: .var(--m-d-fc);', '--m-inline-strong-color: var(--m-d-fc);', 'my-config: strong 色笔误', p);
  save(p, t, 'my-theme-config.css');

  p = join(THEME_ROOT, 'styles', 'my-theme-config-dk.css');
  t = readFileSync(p, 'utf8');
  t = replaceOnce(t, '--m-inline-strong-color: .var(--m-d-fc);', '--m-inline-strong-color: var(--m-d-fc);', 'my-config-dk: strong 色笔误', p);
  t = replaceOnce(t, '--m-key-reflect: var(--key-reflect-dk);', '--m-key-reflect: var(--kbd-reflect-dk);', 'my-config-dk: key-reflect-dk→kbd-reflect-dk', p);
  t = replaceOnce(t, '--m-key-shadow: var(--key-shadow-dk);', '--m-key-shadow: var(--kbd-sd-dk);', 'my-config-dk: key-shadow-dk→kbd-sd-dk', p);
  t = replaceOnce(t, '--m-ac-bk-fade: var(--ac-bk-fade-dk);', '--m-ac-bk-fade: var(--ac-bk-fd-bd-dk);', 'my-config-dk: ac-bk-fade-dk→ac-bk-fd-bd-dk', p);
  t = replaceOnce(t, '--m-block-code-color: var(--m-d-fc-dk);', '--m-block-code-color: var(--m-d-fc);', 'my-config-dk: m-d-fc-dk→m-d-fc', p);
  t = replaceOnce(t, '--m-d-f-c: var(--v-d-f-c-dk);', '--m-d-f-c: var(--v-d-f-c);', 'my-config-dk: v-d-f-c-dk→v-d-f-c', p);
  t = replaceOnce(t, 'var(--d-f-c-dk)', 'var(--d-f-c)', 'my-config-dk: d-f-c-dk→d-f-c', p);
  save(p, t, 'my-theme-config-dk.css');

  p = join(THEME_ROOT, 'styles', 'custom-plugin13', 'vlook13-config.css');
  t = readFileSync(p, 'utf8');
  t = replaceOnce(t, '--v-block-del-color: var(--d-f-c-alt);', '--v-block-del-color: #6670a9;', 'vlook13: del 色→字面值(原注释)', p);
  t = replaceOnce(t, 'var(--d-f-c-dk)', 'var(--m-d-fc)', 'vlook13: d-f-c-dk→m-d-fc', p);
  t = replaceOnce(t, 'var(--v-theme1)', 'var(--ac-t1)', 'vlook13: v-theme1→ac-t1', p);
  save(p, t, 'vlook13-config.css');
}

// ---------------- B. vlook-30 补洞 ----------------
function fillColorThemes() {
  log('== B. vlook-30 变量补洞 ==');
  const files = ['fancy', 'geek', 'hope', 'joint', 'owl', 'solaris', 'thinking', 'x-bug320', 'x-aurora', 'x-frost']
    .map((f) => join(VLOOK_DIR, `vlook-30-${f}.css`))
    .filter((p) => existsSync(p));

  for (const p of files) {
    const family = familyOf(p);
    const text = readFileSync(p, 'utf8');
    const { defs } = parseCss(text);
    const lightAdds = [];
    const darkAdds = [];

    // 1) 字体别名
    if (!defs.light.has('--v-f-fm-title')) {
      lightAdds.push('--v-f-fm-title: var(--v-f-fm-h);');
      if (defs.light.has('--v-f-fm-h-local')) lightAdds.push('--v-f-fm-title-local: var(--v-f-fm-h-local);');
    }
    if (!defs.light.has('--v-f-fm-subtitle')) {
      const stt = defs.light.has('--v-f-fm-stt') || defs.light.has('--v-f-fm-stt-local');
      lightAdds.push(stt ? '--v-f-fm-subtitle: var(--v-f-fm-stt);' : '--v-f-fm-subtitle: var(--v-f-fm-h);');
      if (stt && defs.light.has('--v-f-fm-stt-local')) lightAdds.push('--v-f-fm-subtitle-local: var(--v-f-fm-stt-local);');
    }

    // 2) 前景别名（var(--d-fc) 随模式自动切换）
    if (!defs.light.has('--d-f-c')) lightAdds.push('--d-f-c: var(--d-fc);');
    if (!defs.light.has('--v-d-f-c')) lightAdds.push('--v-d-f-c: var(--d-fc);');

    // 3) h-box-shadow / tbl（值：v27 同名 → 主题基色推导 → 中性兜底）
    const v27 = V27[family] ? v27Value.bind(null, family) : () => null;
    const ownAc = (n) => extractVar(text, n);

    function valueOf(name, deriveFrom, alpha) {
      const v = v27(name);
      if (v) return v;
      if (deriveFrom) {
        const base = ownAc(deriveFrom);
        const derived = base && rgbaStr(base, alpha);
        if (derived) return derived;
      }
      return NEUTRAL[name] ?? null;
    }
    const hLg = valueOf('--h-box-shadow-lg', '--ac-t1-lg', 0.2);
    const hDk = valueOf('--h-box-shadow-dk', '--ac-t1-dk', 0.2);
    const tblHLg = valueOf('--tbl-h-bd-lg', null);
    const tblHDk = valueOf('--tbl-h-bd-dk', null);
    const tblTLg = valueOf('--tbl-td-bg-lg', null);
    const tblTDk = valueOf('--tbl-td-bg-dk', null);

    // 逐名补齐（开关与值独立判断，避免重复定义；dark 块内定义仅 dark 作用域可见，
    // 但 :root 值全局可见，因此值已存在于 light 定义时不再重复添加）
    function ensurePair(name, vLg, vDk) {
      const hasLg = defs.light.has(`${name}-lg`) || defs.dark.has(`${name}-lg`);
      const hasDk = defs.light.has(`${name}-dk`) || defs.dark.has(`${name}-dk`);
      if (!defs.light.has(name) && hasLg) lightAdds.push(`${name}: var(${name}-lg);`);
      if (!hasLg && vLg) lightAdds.push(`${name}-lg: ${vLg};`, `${name}: var(${name}-lg);`);
      if (!defs.dark.has(name) && hasDk) darkAdds.push(`${name}: var(${name}-dk);`);
      if (!hasDk && vDk) { darkAdds.push(`${name}-dk: ${vDk};`, `${name}: var(${name}-dk);`); }
    }
    if (!defs.light.has('--h-box-shadow') || !defs.light.has('--h-box-shadow-lg') || !defs.dark.has('--h-box-shadow') || !defs.light.has('--h-box-shadow-dk')) {
      ensurePair('--h-box-shadow', hLg, hDk);
    }
    if (!defs.light.has('--tbl-h-bd') || !defs.light.has('--tbl-h-bd-lg') || !defs.dark.has('--tbl-h-bd') || !defs.light.has('--tbl-h-bd-dk')) {
      ensurePair('--tbl-h-bd', tblHLg, tblHDk);
    }
    if (!defs.light.has('--tbl-td-bg') || !defs.light.has('--tbl-td-bg-lg') || !defs.dark.has('--tbl-td-bg') || !defs.light.has('--tbl-td-bg-dk')) {
      ensurePair('--tbl-td-bg', tblTLg, tblTDk);
    }

    // 4) x-aurora / x-frost：theme-alt 套件（亮色侧缺失）
    if ((family === 'x-aurora' || family === 'x-frost') && !defs.light.has('--v-theme1-alt')) {
      const t1 = rgbTriplet(ownAc('--ac-t1-lg'));
      const t2 = rgbTriplet(ownAc('--ac-t2-lg'));
      if (t1 && t2) {
        lightAdds.push(
          `--v-theme1-alt-lg: ${t1};`, '--v-theme1-alt: var(--v-theme1-alt-lg);',
          `--v-theme2-alt-lg: ${t2};`, '--v-theme2-alt: var(--v-theme2-alt-lg);',
          '--v-theme1-on-background-lg: var(--ac-t1-a-lg);', '--v-theme1-on-background: var(--v-theme1-on-background-lg);',
          '--v-theme2-on-background-lg: var(--ac-t2-a-lg);', '--v-theme2-on-background: var(--v-theme2-on-background-lg);',
        );
      } else {
        report.warnings.push(`${family}: 无法推导 theme-alt 三元组（缺 ac-t1/t2-lg）`);
      }
    }

    // 5) owl：kbd / std-code / accent fd|fd-bd|tt 套件
    if (family === 'owl') {
      if (!defs.light.has('--kbd-bg')) {
        lightAdds.push('--kbd-bg: #484a4c;', '--kbd-bg-dk: #d8dadc;', '--kbd-sd: #000;', '--kbd-sd-dk: #a2a7ac;', '--kbd-reflect: #7a7d80;', '--kbd-reflect-dk: #fff;');
      }
      if (!defs.light.has('--std-code-sd')) {
        lightAdds.push('--std-code-sd-lg: var(--pn-c-a-lg);', '--std-code-sd: var(--std-code-sd-lg);');
      }
      if (!defs.dark.has('--std-code-sd')) {
        darkAdds.push('--std-code-sd-dk: var(--pn-c-a-dk);', '--std-code-sd: var(--std-code-sd-dk);');
      }
      for (const a of ACCENTS) {
        const lgV = ownAc(`--ac-${a}-lg`);
        const dkV = ownAc(`--ac-${a}-dk`);
        const baseLg = lgV ?? (a === 'wt' ? '#ffffff' : null);
        if (!baseLg) { report.warnings.push(`owl: --ac-${a}-lg 缺失，跳过其变体`); continue; }
        if (!defs.light.has(`--ac-${a}-fd`)) {
          const fLg = withAlphaSuffix(baseLg, '40');
          if (fLg) {
            lightAdds.push(`--ac-${a}-fd-lg: ${fLg};`, `--ac-${a}-fd: var(--ac-${a}-fd-lg);`);
            const fDk = dkV && withAlphaSuffix(dkV, '40');
            if (fDk) lightAdds.push(`--ac-${a}-fd-dk: ${fDk};`);
          }
        }
        if (!defs.light.has(`--ac-${a}-fd-bd`)) {
          const bLg = withAlphaSuffix(baseLg, '73');
          const bDk = withAlphaSuffix(baseLg, '33');
          if (bLg && bDk) {
            lightAdds.push(`--ac-${a}-fd-bd-lg: ${bLg};`, `--ac-${a}-fd-bd: var(--ac-${a}-fd-bd-lg);`, `--ac-${a}-fd-bd-dk: ${bDk};`);
          }
        }
        if (!defs.light.has(`--ac-${a}-tt`)) {
          const ttLg = darken(baseLg, 0.94);
          if (ttLg) {
            lightAdds.push(`--ac-${a}-tt-lg: ${ttLg};`, `--ac-${a}-tt: var(--ac-${a}-tt-lg);`, '--ac-' + a + '-tt-dk: var(--d-fc-dk);');
          }
        }
      }
    }

    if (!lightAdds.length && !darkAdds.length) {
      log(`  ${family}: 无需补洞`);
      continue;
    }
    let out = text;
    let where1 = null, where2 = null;
    if (lightAdds.length) {
      const r = insertIntoBlock(out, ':root\\s*\\{', '--d-bc-lg', lightAdds);
      out = r.text; where1 = r.where;
    }
    if (darkAdds.length) {
      const r = insertIntoBlock(out, 'html\\[data-theme-mode=["\']?dark["\']?\\]\\s*\\{', '--d-fc', darkAdds);
      out = r.text; where2 = r.where;
    }
    if (where1 == null && lightAdds.length) report.warnings.push(`${family}: 未找到 :root 块`);
    if (where2 == null && darkAdds.length) report.warnings.push(`${family}: 未找到 dark 块`);
    save(p, out, `vlook-30-${family}.css 补洞(light:${lightAdds.length} dark:${darkAdds.length})`);
  }
}

// ---------------- C. 配色同步（T006） ----------------
// 旧名(vlook-30) → 新名(2026.10.1) 映射表；同名直接取值。
// 依据 design.md「旧 → 新映射表」与值锚点探测（db/df 改名，其余同名保留）。
const SYNC_MAP = {
  '--d-bc-lg': '--db-lg', '--d-bc-dk': '--db-dk',
  '--d-fc-lg': '--df-lg', '--d-fc-dk': '--df-dk',
  '--d-fc-a-lg': '--df-a-lg', '--d-fc-a-dk': '--df-a-dk',
  '--d-cb-lg': '--d-cb-lg', '--d-cb-dk': '--d-cb-dk',
  '--d-bi-lg': '--d-bi-lg', '--d-bi-dk': '--d-bi-dk',
  '--pn-c-lg': '--pn-c-lg', '--pn-c-dk': '--pn-c-dk',
  '--pn-c-a-lg': '--pn-c-a-lg', '--pn-c-a-dk': '--pn-c-a-dk',
  '--code-bg-lg': '--code-bg-lg', '--code-bg-dk': '--code-bg-dk',
  '--code-t-lg': '--code-t-lg', '--code-t-dk': '--code-t-dk',
  '--bq-bg-lg': '--bq-bg-lg', '--bq-bg-dk': '--bq-bg-dk',
  '--toc-h-num-c-lg': '--toc-h-num-c-lg', '--toc-h-num-c-dk': '--toc-h-num-c-dk',
  '--img-bd-invert-lg': '--img-bd-invert-lg', '--img-bd-invert-dk': '--img-bd-invert-dk',
  '--std-code-sd-lg': '--std-code-sd-lg', '--std-code-sd-dk': '--std-code-sd-dk',
  '--h-bg-start-lg': '--h-bg-start-lg', '--h-bg-start-dk': '--h-bg-start-dk',
  '--h-bg-end-lg': '--h-bg-end-lg', '--h-bg-end-dk': '--h-bg-end-dk',
  '--kbd-bg-lg': '--kbd-bg-lg', '--kbd-bg-dk': '--kbd-bg-dk',
};
// 强调色系（同名）：基础值 + 常用变体
for (const a of ACCENTS) {
  for (const suf of ['-lg', '-dk', '-a-lg', '-a-dk', '-fd-lg', '-fd-dk', '-fd-bd-lg', '-fd-bd-dk', '-tt-lg', '-tt-dk']) {
    SYNC_MAP[`--ac-${a}${suf}`] = `--ac-${a}${suf}`;
  }
}

const SOURCES = {
  released: (family, side) => join('D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\VLOOK-released-V2026.10.1\\released\\themes', `vlook-${family}-${side}.css`),
  custom: {
    'x-bug320': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-bug320.css',
    'x-aurora': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-siyuan-aurora.css',
    'x-frost': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-siyuan-frost.css',
  },
};

/** 在所有匹配选择器的块内做「同名定义值替换」（按文档位置从后往前，偏移不失效；anchorVar 仅作日志用途） */
function replaceInBlock(text, selectorRe, anchorVar, pairs) {
  const re = new RegExp(selectorRe, 'g');
  const blocks = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const open = text.indexOf('{', m.index);
    if (open < 0) break;
    let depth = 0, i = open;
    for (; i < text.length; i++) {
      if (text[i] === '{') depth++;
      else if (text[i] === '}') { depth--; if (depth === 0) break; }
    }
    const body = text.slice(open, i);
    blocks.push({ open, close: i, body, anchor: !!(anchorVar && body.includes(anchorVar)) });
  }
  if (!blocks.length) return { text, replaced: 0 };
  // 关键：按文档位置降序（从后往前）处理。
  // 每次替换会改变文本长度；从后往前时，更靠前的块偏移不受影响。
  blocks.sort((a, b) => b.open - a.open);
  let replaced = 0;
  for (const b of blocks) {
    let seg = text.slice(b.open, b.close);
    let segReplaced = 0;
    for (const [name, value] of pairs) {
      const defRe = new RegExp('([ \\t]*' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*)([^;{}\\n]+)(;?)');
      const dm = defRe.exec(seg);
      if (!dm) continue; // 只替换已存在定义
      if (dm[2].trim() === value) continue; // 值一致
      seg = seg.slice(0, dm.index) + dm[1] + value + dm[3] + seg.slice(dm.index + dm[0].length);
      segReplaced++;
    }
    if (segReplaced) {
      text = text.slice(0, b.open) + seg + text.slice(b.close);
      replaced += segReplaced;
    }
  }
  return { text, replaced };
}

function syncFamily(family, dryRun) {
  const file = join(VLOOK_DIR, `vlook-30-${family}.css`);
  if (!existsSync(file)) { report.warnings.push(`sync: ${family} 文件不存在`); return; }
  let srcLightPath, srcDarkPath;
  if (SOURCES.custom[family]) {
    srcLightPath = SOURCES.custom[family];
    srcDarkPath = SOURCES.custom[family];
  } else {
    srcLightPath = SOURCES.released(family, 'light');
    srcDarkPath = SOURCES.released(family, 'dark');
  }
  if (!existsSync(srcLightPath) || !existsSync(srcDarkPath)) {
    report.warnings.push(`sync: ${family} 源文件缺失 (${srcLightPath})`);
    return;
  }
  const srcLight = readFileSync(srcLightPath, 'utf8');
  const srcDark = readFileSync(srcDarkPath, 'utf8');

  // 组装替换对：v30 文件的所有 -lg/-dk 值定义都在 :root（dark 块只有开关），统一在 :root 内替换
  const pairs = [];
  const missing = [];
  for (const [oldName, srcName] of Object.entries(SYNC_MAP)) {
    const src = oldName.endsWith('-dk') ? srcDark : srcLight;
    const v = extractVar(src, srcName);
    if (v == null) { missing.push(srcName); continue; }
    pairs.push([oldName, v]);
  }
  // 同名开关（--X: var(--X-lg)）不替换（结构不变），仅替换 -lg/-dk 值定义。

  let text = readFileSync(file, 'utf8');
  const r1 = replaceInBlock(text, ':root\\s*\\{', '--d-bc-lg', pairs);
  text = r1.text;

  // 引用翻译：同步值内引用的新体系变量名 → 本文件旧体系命名（最长优先 + 词边界）
  const TRANSLATE = [
    ['--df-a-lg', '--d-fc-a-lg'], ['--df-a-dk', '--d-fc-a-dk'],
    ['--df-lg', '--d-fc-lg'], ['--df-dk', '--d-fc-dk'],
    ['--df', '--d-fc'],
    ['--db-lg', '--d-bc-lg'], ['--db-dk', '--d-bc-dk'],
    ['--db', '--d-bc'],
  ];
  let translated = 0;
  for (const [from, to] of TRANSLATE) {
    const re = new RegExp('(?<![\\w-])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])', 'g');
    text = text.replace(re, () => { translated++; return to; });
  }

  const tag = `sync ${family} (values:${r1.replaced}, refsTranslated:${translated}${missing.length ? ', srcMissing:' + missing.length : ''})`;
  if (dryRun) { log(`  [dry-run] ${tag}`); }
  else save(file, text, tag);
  if (missing.length) report.warnings.push(`sync ${family}: 源缺 ${missing.join(', ')}`);
}

function runSync() {
  log('== C. 配色同步 ==');
  const families = ['fancy', 'geek', 'hope', 'joint', 'solaris', 'thinking', 'x-bug320', 'x-aurora', 'x-frost'];
  for (const f of families) syncFamily(f, !APPLY);
}

// ---------------- D. note 主题移植（T007, ADR-003） ----------------
function deriveNote(dryRun) {
  log('== D. note 主题移植 ==');
  const skeletonPath = join(VLOOK_DIR, 'vlook-30-fancy.css');
  const srcLightPath = SOURCES.released('note', 'light');
  const srcDarkPath = SOURCES.released('note', 'dark');
  for (const p of [skeletonPath, srcLightPath, srcDarkPath]) {
    if (!existsSync(p)) { report.warnings.push(`note: 源缺失 ${p}`); return; }
  }
  const srcLight = readFileSync(srcLightPath, 'utf8');
  const srcDark = readFileSync(srcDarkPath, 'utf8');

  let text = readFileSync(skeletonPath, 'utf8');

  // :root 内全部 -lg/-dk 值定义：优先按 SYNC_MAP 改名映射（--d-bc→--db 等），否则同名取值
  const { defs } = parseCss(text);
  const lightPairs = [];
  const darkPairs = [];
  const noteMissing = [];
  for (const name of defs.light.keys()) {
    if (!name.endsWith('-lg') && !name.endsWith('-dk')) continue;
    const srcName = SYNC_MAP[name] ?? name;
    const src = name.endsWith('-dk') ? srcDark : srcLight;
    const v = extractVar(src, srcName);
    if (v == null) { noteMissing.push(name); continue; }
    if (name.endsWith('-dk')) darkPairs.push([name, v]);
    else lightPairs.push([name, v]);
  }
  // note 特有处理：思源适配的 --v-theme*-alt RGB 三元组从 note 强调色重算（源无此变量）
  for (const [altName, acName] of [['--v-theme1-alt-lg', '--ac-t1-lg'], ['--v-theme2-alt-lg', '--ac-t2-lg'], ['--v-theme1-alt-dk', '--ac-t1-dk'], ['--v-theme2-alt-dk', '--ac-t2-dk']]) {
    const idx = noteMissing.indexOf(altName);
    if (idx < 0) continue;
    const t = rgbTriplet(extractVar(srcLight, acName) ?? extractVar(srcDark, acName));
    if (!t) { report.warnings.push(`note: 无法推导 ${altName}`); continue; }
    noteMissing.splice(idx, 1);
    if (altName.endsWith('-dk')) darkPairs.push([altName, t]);
    else lightPairs.push([altName, t]);
  }

  const r1 = replaceInBlock(text, ':root\\s*\\{', '--d-bc-lg', lightPairs);
  text = r1.text;
  // note 的 -dk 值定义同样落在 :root（与骨架结构一致），dark 块开关不动
  const r2 = replaceInBlock(text, ':root\\s*\\{', '--d-bc-lg', darkPairs);
  text = r2.text;

  // 引用翻译（新名 → 旧名）
  const TRANSLATE = [
    ['--df-a-lg', '--d-fc-a-lg'], ['--df-a-dk', '--d-fc-a-dk'],
    ['--df-lg', '--d-fc-lg'], ['--df-dk', '--d-fc-dk'],
    ['--df', '--d-fc'],
    ['--db-lg', '--d-bc-lg'], ['--db-dk', '--d-bc-dk'],
    ['--db', '--d-bc'],
  ];
  let translated = 0;
  for (const [from, to] of TRANSLATE) {
    const re = new RegExp('(?<![\\w-])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])', 'g');
    text = text.replace(re, () => { translated++; return to; });
  }

  // 头部标注来源
  text = text.replace(/^\/\*[^\n]*\*\//, `/* mini-vlook note 配色 — 派生自 VLOOK 2026.10.1 vlook-note-light/dark（fancy 结构骨架，tools/palette-sync.mjs --derive-note 生成） */`);

  const outPath = join(VLOOK_DIR, 'vlook-30-note.css');
  const tag = `derive note (light:${r1.replaced} darkValues:${r2.replaced} refsTranslated:${translated}, srcMissing:${noteMissing.length})`;
  if (dryRun) log(`  [dry-run] ${tag} -> ${outPath}`);
  else save(outPath, text, tag);
  if (noteMissing.length) report.warnings.push(`note: 源取不到（保留骨架值）: ${noteMissing.join(', ')}`);

  // switchbutton 注册
  const sbPath = join(THEME_ROOT, 'script', 'theme-load-switchbutton.js');
  let sb = readFileSync(sbPath, 'utf8');
  if (!sb.includes('mvButtonNote')) {
    const anchor = `  {
    id: "mvButtonSolaris",`;
    const noteEntry = `  {
    id: "mvButtonNote",
    label: "Note 配色",
    styleId: "theme-color-style-MiniVook-note",
    href: "/appearance/themes/mini-vlook/styles/vlook/vlook-30-note.css",
    mode: "note",
  },
${anchor}`;
    sb = sb.replace(anchor, noteEntry);
    if (dryRun) log('  [dry-run] switchbutton: 注册 mvButtonNote');
    else save(sbPath, sb, 'theme-load-switchbutton.js 注册 note');
  } else {
    report.skipped.push('switchbutton: 已注册 note');
  }
}

// ---------------- main ----------------
if (FILL) {
  fillConfigLayer();
  fillColorThemes();
  log('\n== 汇总 ==');
  log(`applied: ${report.applied.length}, skipped: ${report.skipped.length}, warnings: ${report.warnings.length}`);
  for (const w of report.warnings) log('  [warn] ' + w);
} else if (SYNC_FAMILY) {
  if (SYNC_FAMILY === 'all') runSync();
  else syncFamily(SYNC_FAMILY, !APPLY);
  log(`\napplied: ${report.applied.length}, warnings: ${report.warnings.length}`);
  for (const w of report.warnings) log('  [warn] ' + w);
} else if (args.includes('--derive-note')) {
  deriveNote(!APPLY);
  log(`\napplied: ${report.applied.length}, skipped: ${report.skipped.length}, warnings: ${report.warnings.length}`);
  for (const w of report.warnings) log('  [warn] ' + w);
} else {
  log('用法: node tools/palette-sync.mjs --fill [--apply] | --sync <family|all> [--apply] | --derive-note [--apply]');
  process.exit(2);
}
