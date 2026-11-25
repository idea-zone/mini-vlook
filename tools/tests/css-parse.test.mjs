import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parseCss, scopedValue, extractVar, replaceVariables } from '../css-parse.mjs';

test('final source definitions and dark scope override earlier values', () => {
  const css = ':root{--db-lg:#fff;--x:1}:root{--db-lg:#fcfcfd}html[data-theme-mode="dark"]{--x:2}';
  assert.equal(extractVar(css, '--db-lg'), '#fcfcfd');
  assert.equal(scopedValue(css, '--x', 'dark'), '2');
  assert.equal(scopedValue(css, '--db-lg', 'dark'), '#fcfcfd');
  assert.equal(extractVar(css, '--missing'), null);
});

test('data URLs, quoted structural characters and comments survive replacement', () => {
  const url = 'url(data:image/png;base64,AAAB+/==)';
  const css = `/* --image:fake; */:root{--image:${url};--quoted:"/* ; } */";--image:${url}}`;
  const defs = parseCss(css, { lastDefinition: true }).defs.light;
  assert.equal(defs.get('--image').value, url);
  assert.equal(defs.get('--quoted').value, '"/* ; } */"');
  const next = replaceVariables(css, new Map([['--image', 'url("data:image/svg+xml;a;b")']]));
  assert.equal(next.replaced, 2);
  assert(next.text.startsWith('/* --image:fake; */'));
  assert.equal(parseCss(next.text).errors.length, 0);
  assert.equal(replaceVariables(next.text, new Map([['--image', 'url("data:image/svg+xml;a;b")']])).replaced, 0);
});

test('old truncated URL tails are rejected instead of passing partial values', () => {
  const css = ':root{--image:none;base64,AAAB==);--other:#fff}';
  assert.match(parseCss(css).errors.join(), /Unexpected \)/);
  assert.throws(() => replaceVariables(css, new Map([['--image', 'none']])), /Invalid CSS/);
});

test('all shipped palettes have balanced syntax and complete bitmap values', () => {
  const dir = new URL('../../styles/vlook/', import.meta.url);
  const files = readdirSync(dir).filter(f => /^vlook-30-.+\.css$/.test(f));
  assert.equal(files.length, 11);
  for (const file of files) {
    const parsed = parseCss(readFileSync(new URL(file, dir), 'utf8'), { lastDefinition: true });
    assert.deepEqual(parsed.errors, [], file);
    for (const side of ['lg', 'dk']) {
      const value = parsed.defs.light.get(`--d-bi-${side}`)?.value;
      assert(value && (value === 'none' || /^url\(.+\)$/.test(value)), `${file}/${side}`);
    }
  }
});
