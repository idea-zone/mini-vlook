// MV-BUG-0062: 预置色板线框（行内代码色号）静态回归。
// 纯 Node，无需浏览器：校验 v-color-codes.css 覆盖全部 23 种色号的常规/强调规则，
// 且强调字色遵循 VLOOK 官方（ye/pk/gd 黑字、bk 正文底字色、其余白字）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../../styles/v-color-codes.css', import.meta.url), 'utf8');

const COLORS = ['rd','ye','og','t1','t2','gd','pk','lm','aq','la','bn','ro','gn','cy','bu','vn','gy','pu','wn','ol','mn','se','bk'];
const DARK_INK = { ye: '#000', pk: '#000', gd: '#000', bk: 'var(--d-bc)', t1: '#f8e8dd' };

const ruleBody = (selector) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(escaped + '\\s*\\{([^}]*)\\}').exec(css);
  return match ? match[1] : '';
};

const base = ':is(code:not(.hljs), span[data-type~="code"])';

test('base tag box uses VLOOK tag font, radius and padding', () => {
  const body = ruleBody(`${base}[custom-tag-color]`);
  assert.match(body, /font-family:\s*var\(--v-f-fm-tag\)/);
  assert.match(body, /font-weight:\s*var\(--v-f-w-bd\)/);
  assert.match(body, /border-radius:\s*var\(--v-r-tag\) var\(--v-r-tag-xc\)/);
  assert.match(body, /padding:\s*4px 6px/);
});

test('normal outline tags use document background and colored border', () => {
  const body = ruleBody(`${base}[custom-tag-color="rd"]:not([custom-tag-em])`);
  assert.match(body, /background:\s*var\(--d-bc\)\s*!important/);
  assert.match(body, /border:\s*1px solid currentColor\s*!important/);
  assert.match(body, /box-shadow:\s*none\s*!important/);
});

for (const color of COLORS) {
  test(`${color}: normal color mapping remains defined`, () => {
    const body = ruleBody(`${base}[custom-tag-color="${color}"]:not([custom-tag-em])`);
    assert(body, `${color} normal rule present`);
    assert.match(body, new RegExp(`color:\\s*var\\(--ac-${color}(?:-tt)?\\)`));
    assert.match(body, /background:\s*var\(--d-bc\)\s*!important/);
    assert.match(body, /border:\s*1px solid currentColor\s*!important/);
    assert.match(body, /box-shadow:\s*none\s*!important/);
  });

  test(`${color}: emphasis = solid fill + official ink, no ring`, () => {
    const body = ruleBody(`${base}[custom-tag-color="${color}"][custom-tag-em]`);
    assert(body, `${color} emphasis rule present`);
    assert.match(body, new RegExp(`background:\\s*var\\(--ac-${color}\\)\\s*!important`));
    assert.match(body, /box-shadow:\s*none/);
    const ink = DARK_INK[color] || '#fff';
    assert.match(body, new RegExp(`color:\\s*${ink.replace(/[()]/g, '\\$&')}\\s*!important`), `${color} ink ${ink}`);
  });
}

test('every referenced accent variable is defined somewhere in the shipped theme', () => {
  const files = ['styles/vlook/vlook-30-x-bug320.css', 'styles/my-theme-config.css', 'styles/my-theme-config-dk.css'];
  const theme = files.map(f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8')).join('\n');
  for (const color of COLORS) {
    for (const suffix of ['', '-a', '-fade-bd', '-tt']) {
      const name = `--ac-${color}${suffix}`;
      assert.match(theme, new RegExp(`${name}:`), `${name} defined`);
    }
  }
});
