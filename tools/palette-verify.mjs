#!/usr/bin/env node
/**
 * tools/palette-verify.mjs — 契约 C3 抽样验证：同步后配色值与源一致
 * 用法: node tools/palette-verify.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractVar } from './css-parse.mjs';

const THEME_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VLOOK_DIR = join(THEME_ROOT, 'styles', 'vlook');
const REL = 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\VLOOK-released-V2026.10.1\\released\\themes';
const CUSTOM = {
  'x-bug320': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-bug320.css',
  'x-aurora': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-siyuan-aurora.css',
  'x-frost': 'D:\\P04Archive\\a_installed\\Typora\\VLOOK-V2026.10\\vlook-x-siyuan-frost.css',
};
const SAMPLE = ['--d-bc-lg', '--d-fc-lg', '--d-fc-dk', '--pn-c-lg', '--ac-t1-lg', '--ac-t2-lg', '--ac-gd-lg', '--ac-bu-lg', '--ac-rd-lg', '--ac-gn-lg', '--ac-pk-lg', '--ac-ye-lg', '--code-t-lg', '--bq-bg-lg', '--h-bg-start-lg'];

const families = ['fancy', 'geek', 'hope', 'joint', 'solaris', 'thinking', 'x-bug320', 'x-aurora', 'x-frost'];
let fail = 0;
for (const f of families) {
  const cur = readFileSync(join(VLOOK_DIR, `vlook-30-${f}.css`), 'utf8');
  const srcPath = CUSTOM[f] ?? join(REL, `vlook-${f}-light.css`);
  const src = readFileSync(srcPath, 'utf8');
  const mismatches = [];
  let checked = 0;
  for (const name of SAMPLE) {
    const srcName = name.replace(/^--d-bc/, '--db').replace(/^--d-fc/, '--df');
    const cv = extractVar(cur, name);
    const sv = extractVar(src, srcName);
    if (cv == null || sv == null) continue;
    checked++;
    if (cv.replace(/\s+/g, ' ').trim() !== sv.replace(/\s+/g, ' ').trim()) {
      mismatches.push(`${name}: cur=${cv} src=${sv}`);
    }
  }
  const ok = mismatches.length === 0 && checked >= 10;
  if (!ok) fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${f} (checked=${checked}${mismatches.length ? ', mismatch=' + mismatches.length : ''})`);
  for (const m of mismatches) console.log('   ' + m);
}
process.exit(fail ? 1 : 0);
