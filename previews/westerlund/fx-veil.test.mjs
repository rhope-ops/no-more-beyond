// The shields of the fight are code for the graphics card, and node can't build it. This test reads the text: no kind of shield may give
// a name twice. Two of them did (Federation, and the ships of the visitors and No More Beyond): their shields never showed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(new URL('./fx-veil.js', import.meta.url), 'utf8');
const shut = (s) => { for (let was = ''; was !== s;) { was = s; s = s.replace(/\([^()]*\)/g, ''); } return s; }; // without what stands in brackets
const names = (code) => [...shut(code).matchAll(/\b(?:float|int|vec[234]|mat3)\s+([^;{}]+);/g)].flatMap((m) => m[1].split(',').map((x) => x.trim().match(/^\w+/)?.[0]).filter(Boolean));
const looks = text.slice(text.indexOf('const LOOK = {'), text.indexOf('const FRAG = ')), main = text.slice(text.indexOf('void main(){', text.indexOf('const FRAG = '))).split('gl_FragColor')[0].replace('${LOOK[kind]}', '');
const kinds = Object.fromEntries([...looks.matchAll(/^ {2}(\w+): (['`])([\s\S]*?)\2,$/gm)].map((m) => [m[1], m[3]]));

test('1: every kind of shield names each of its values once', () => {
  assert.deepEqual(Object.keys(kinds).sort(), ['bow', 'chord', 'iron', 'panes', 'scales', 'store']);
  assert.ok(names(main).includes('e') && names(main).includes('x'), names(main).join(' '));
  for (const [kind, code] of Object.entries(kinds)) {
    const all = [...names(main), ...names(code)], twice = all.filter((n, i) => all.indexOf(n) !== i);
    assert.deepEqual(twice, [], kind);
  }
});
