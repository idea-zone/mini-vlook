#!/usr/bin/env node
/**
 * tools/palette-verify.mjs — 配色一致性验证（契约 C3）
 * 用法:
 *   node tools/palette-verify.mjs            # 抽样（15 变量/文件）
 *   node tools/palette-verify.mjs --full     # 全量（SYNC_MAP 全部 ~250 变量/文件）
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss } from './css-parse.mjs';
import { verifyNotePalette } from './note-palette.mjs';

const THEME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VLOOK_DIR = join(THEME_ROOT, 'styles', 'vlook');
const REL = 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\VLOOK-released-V2026.10.1\\released\\themes';
const CUSTOM = {
  'x-bug320': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-bug320.css',
  'x-aurora': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-siyuan-aurora.css',
  'x-frost': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-siyuan-frost.css',
};

const ACCENTS = ['gd', 'pk', 'ye', 'lm', 'aq', 'la', 'bn', 'ro', 'rd', 'og', 'gn', 'cy', 'bu', 'vn', 'gy', 'pu', 'wn', 'ol', 'mn', 'se', 'wt', 'bk', 't1', 't2'];
const SAMPLE = ['--d-bc-lg', '--d-fc-lg', '--d-fc-dk', '--pn-c-lg', '--ac-t1-lg', '--ac-t2-lg', '--ac-gd-lg', '--ac-bu-lg', '--ac-rd-lg', '--ac-gn-lg', '--ac-pk-lg', '--ac-ye-lg', '--code-t-lg', '--bq-bg-lg', '--h-bg-start-lg'];
// 全量清单：与 palette-sync SYNC_MAP 一致 + 额外的块级覆盖（-fd/-fd-bd/-tt/-a 变体常在非锚点块）
function fullList() {
  const base = [
    '--d-bc-lg', '--d-bc-dk', '--d-fc-lg', '--d-fc-dk', '--d-fc-a-lg', '--d-fc-a-dk',
    '--d-cb-lg', '--d-cb-dk', '--d-bi-lg', '--d-bi-dk',
    '--pn-c-lg', '--pn-c-dk', '--pn-c-a-lg', '--pn-c-a-dk',
    '--code-bg-lg', '--code-bg-dk', '--code-t-lg', '--code-t-dk',
    '--bq-bg-lg', '--bq-bg-dk', '--toc-h-num-c-lg', '--toc-h-num-c-dk',
    '--img-bd-invert-lg', '--img-bd-invert-dk', '--std-code-sd-lg', '--std-code-sd-dk',
    '--h-bg-start-lg', '--h-bg-start-dk', '--h-bg-end-lg', '--h-bg-end-dk',
    '--kbd-bg-lg', '--kbd-bg-dk',
    '--kbd-c-lg', '--kbd-c-dk',
  ];
  for (const a of ACCENTS) {
    for (const suf of ['-lg', '-dk', '-a-lg', '-a-dk', '-fd-lg', '-fd-dk', '-fd-bd-lg', '-fd-bd-dk', '-tt-lg', '-tt-dk']) {
      base.push(`--ac-${a}${suf}`);
    }
  }
  return base;
}

const FULL = process.argv.includes('--full');
const LIST = FULL ? fullList() : SAMPLE;

/** 与 palette-sync 的引用翻译对齐：cur 里的旧体系引用名 → 新体系名（仅用于值比对归一化） */
const TRANSLATE = [
  ['--d-fc-a-lg', '--df-a-lg'], ['--d-fc-a-dk', '--df-a-dk'],
  ['--d-fc-lg', '--df-lg'], ['--d-fc-dk', '--df-dk'],
  ['--d-fc', '--df'],
  ['--d-bc-lg', '--db-lg'], ['--d-bc-dk', '--db-dk'],
  ['--d-bc', '--db'],
];
function normalize(value) {
  let v = value.replaceAll('var(--df02)', 'color-mix(in srgb, var(--df) 20%, transparent)').replace(/\s+/g, ' ').trim();
  for (const [from, to] of TRANSLATE) {
    v = v.replace(new RegExp('(?<![\\w-])' + from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])', 'g'), to);
  }
  return v;
}

const families = ['fancy', 'geek', 'hope', 'joint', 'solaris', 'thinking', 'note', 'x-bug320', 'x-aurora', 'x-frost'];
let fail = 0;
for (const f of families) {
  const cur = readFileSync(join(VLOOK_DIR, `vlook-30-${f}.css`), 'utf8');
  const srcPath = CUSTOM[f] ?? join(REL, `vlook-${f}-light.css`);
  const srcDarkPath = CUSTOM[f] ?? join(REL, `vlook-${f}-dark.css`);  const src = readFileSync(srcPath, 'utf8');
  const srcDark = readFileSync(srcDarkPath, 'utf8');
  const currentVars = parseCss(cur, { lastDefinition: true }).defs;
  const lightVars = parseCss(src, { lastDefinition: true }).defs;
  const darkVars = parseCss(srcDark, { lastDefinition: true }).defs;
  const mismatches = [];
  let checked = 0;
  for (const name of LIST) {
    const srcName = name.replace(/^--d-bc/, '--db').replace(/^--d-fc/, '--df');
    const side = name.endsWith('-dk') ? 'dark' : 'light';
    const sourceVars = side === 'dark' ? darkVars : lightVars;
    const cv = (currentVars[side].get(name) ?? currentVars.light.get(name))?.value;
    const sv = (sourceVars[side].get(srcName) ?? sourceVars.light.get(srcName))?.value;
    if (cv == null || sv == null) { mismatches.push(`${name}: missing ${cv == null ? 'target' : 'source'}`); continue; }
    checked++;
    if (normalize(cv) !== normalize(sv)) {
      mismatches.push(`${name}: cur=${cv.slice(0, 40)} src=${sv.slice(0, 40)}`);
    }
  }
  const minChecked = FULL ? 200 : 10;
  const ok = mismatches.length === 0 && checked >= minChecked;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${f}${FULL ? ' [full]' : ''} (checked=${checked}${mismatches.length ? ', mismatch=' + mismatches.length : ''})`);
  for (const m of mismatches.slice(0, 8)) console.log('   ' + m);
  if (mismatches.length > 8) console.log(`   ... 共 ${mismatches.length} 条`);
}
try {
  const result=verifyNotePalette(
    readFileSync(join(VLOOK_DIR,'vlook-30-note.css'),'utf8'),
    readFileSync(join(VLOOK_DIR,'vlook-30-fancy.css'),'utf8'),
    Object.fromEntries(['light','dark','shared'].map(mode=>[mode,readFileSync(join(REL,`vlook-note${mode==='shared'?'':'-'+mode}.css`),'utf8')])));
  console.log(`${result.ok?'PASS':'FAIL'} note identity/legacy/modes/consumer audit (checked=${result.checked})`);
  if(!result.ok){fail++;for(const message of result.failures.slice(0,15))console.log('   '+message);}
} catch(error) { fail++;console.error('FAIL Note required source audit:',error.message); }
process.exit(fail ? 1 : 0);
