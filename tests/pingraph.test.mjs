import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { braille } from '../js/braille.js';
import { layout, compile, ticks, mirror, walk, describe, readShape, trace, PAGE } from '../js/graph.js';
import { WORDS } from '../js/words.js';
const fx = JSON.parse(fs.readFileSync(new URL('./braille.fixture.json', import.meta.url)));
const G = (fns, x, more = {}) => ({ type: 'function', fns, x, y: null, title: 'graph', lang: 'en', ...more });
const S = (rows, title = 'shape', lang = 'en') => ({ type: 'shape', shape: readShape(rows), title, lang });
export const CASES = [G(['x^2-4'], [-5, 5]), G(['sin(x)'], [0, 6.3]), G(['1/x'], [-5, 5]), G(['2^x'], [-3, 4]), G(['tan(x)'], [-3, 3]), G(['x^2', 'x+2'], [-3, 3]), G(['1000x'], [0, 100]), G(['-0.02x'], [0, 1]), G(['5'], [0, 10]), G(['ln(x)'], [-1, 10]), G(['abs(x)'], [-4, 4]), G(['sqrt(x)'], [0, 9]),
  { type: 'points', data: [[0, 90], [5, 71], [10, 58], [15, 49], [20, 42], [30, 33]], join: true, title: 'cooling', lang: 'en' },
  { type: 'points', data: [[1, 2], [2, 3], [3, 2.5], [4, 5]], join: false, title: 'точки', lang: 'ru' },
  { type: 'bars', data: [['jan', 16], ['feb', 15], ['mar', 18], ['apr', 21], ['may', 35], ['jun', 37]], title: 'rain, mm', lang: 'en' },
  { type: 'bars', data: [['a', -5], ['b', 8], ['c', 0]], title: 'plus and minus', lang: 'en' },
  S('A, 0, 0\nB, 7, 0\nC, 2, 4\nH, 2, 0\nA-B-C-A\nC-H', 'triangle'), S('A, 0, 0\nB, 6, 0\nC, 6, 4\nD, 0, 4\nA-B-C-D-A\nA-C\nB-D', 'rectangle'), S('O, 0, 0, 3\nA, 3, 0\nO-A', 'circle'), S('А, 0, 0\nБ, 3, 0\nВ, 0, 4', '', 'ru'), S('A 0 0\nB 4 0\nC 6 3\nD 4 6\nE 0 6\nF -2 3', 'hexagon'), S('A -30 0\nB 30 0\nC 25 4', 'thin')];
for (const l of Object.keys(fx)) test(`braille matches liblouis: ${l}, ${fx[l].length} strings`, () => { for (const [w, d] of fx[l]) assert.deepEqual(braille(w, l).cells, d, w); });
test('characters without a cell are reported, not guessed', () => assert.deepEqual(braille('5 ₸', 'ru').skipped, ['₸']));
test('formulas', () => {
  const v = (s, x) => compile(s)(x);
  assert.equal(v('-x^2', 3), -9); assert.equal(v('2x(x+1)', 2), 12); assert.equal(v('2^-1', 0), .5); assert.equal(v('2^3^2', 0), 512); assert.equal(v('y = x² - 4', 1), -3); assert.equal(v('1/2x', 4), 2);
  for (const bad of ['', 'x+', 'sin x', '(x', 'alert(1)', 'x)', 'constructor', '__proto__']) assert.throws(() => compile(bad), Error, bad);
});
test('ticks are round and complete', () => { assert.deepEqual(ticks(-5, 5, 5), [-4, -2, 0, 2, 4]); assert.deepEqual(ticks(0, .3, 3), [0, .1, .2, .3]); });
test('the back is the exact mirror image, on every sample page', () => { for (const c of CASES) { const L = layout(c).dots, back = mirror(L); assert.equal(back.length, L.length); L.forEach((d, i) => { assert.ok(Math.abs(back[i].x - (PAGE.w - d.x)) < 1e-9); assert.equal(back[i].y, d.y); assert.equal(back[i].t, d.t); }); } });
test('dots along a line are evenly spaced', () => { const P = walk([[0, 0], [30, 0], [30, 30]], 3); for (let i = 1; i < P.length; i++) assert.ok(Math.abs(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) - 3) < 1e-6); });
test('every page: inside the paper, no tearing, clear braille', () => {
  CASES.forEach((c, k) => {
    const { dots } = layout(c); assert.ok(dots.length > 100, `case ${k}`);
    for (const d of dots) assert.ok(d.x >= 7 && d.x <= PAGE.w - 7 && d.y >= 7 && d.y <= PAGE.h - 7, `case ${k}: outside ${JSON.stringify(d)}`);
    for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) {
      const a = dots[i], b = dots[j], r = Math.hypot(a.x - b.x, a.y - b.y); assert.ok(r >= 1.9, `case ${k}: ${r.toFixed(2)} mm ${a.kind} ${b.kind}`);
      if ((a.t === 'braille') !== (b.t === 'braille')) assert.ok(r >= 6, `case ${k}: braille ${r.toFixed(2)} mm from ${a.t === 'braille' ? b.kind : a.kind}`);
    }
  });
});
test('curve dots lie on the curve', () => { const L = layout(CASES[0]); for (const d of L.dots.filter(d => d.kind === 'curve0')) { const x = L.X[0] + (d.x - L.box.left) / (L.box.right - L.box.left) * (L.X[1] - L.X[0]); assert.ok(Math.abs(L.sy(x * x - 4) - d.y) < .1); } });
test('no line is drawn across a break', () => { const L = layout(CASES[2]); assert.ok(!L.dots.some(d => d.kind === 'curve0' && Math.abs(d.x - L.sx(0)) < 1.5)); });
test('description names the turning point', () => { const c = CASES[0], t = describe(c, layout(c), WORDS.en)[0]; assert.match(t, /lowest point near x = 0, y = -4/); });
test('every message exists in every language', () => { const src = fs.readFileSync(new URL('../js/graph.js', import.meta.url), 'utf8'); const codes = [...new Set([...src.matchAll(/'([en][A-Z][A-Za-z]+)'/g)].map(m => m[1]))]; assert.ok(codes.length > 15); for (const l in WORDS) { for (const c of codes) assert.ok(WORDS[l][c], l + ' ' + c); assert.deepEqual(Object.keys(WORDS[l]).sort(), Object.keys(WORDS.en).sort()); } });
test('shapes: angles and lengths are right, and scale is equal both ways', () => {
  const c = S('A, 0, 0\nB, 3, 0\nC, 0, 4'), L = layout(c), t = describe(c, L, WORDS.en).join(' '); assert.match(t, /AB = 3, BC = 5, CA = 4/); assert.match(t, /A = 90°, B = 53.1°, C = 36.9°/); assert.ok(Math.abs((L.sx(1) - L.sx(0)) - (L.sy(0) - L.sy(1))) < 1e-9);
  assert.equal(layout({ ...c, title: '' }).dots.filter(d => d.t === 'braille').length, 3 + 1 + 2 + 2); // three capital signs, a, b, c
  for (const bad of ['', 'A, 0', 'A, 0, 0', 'A, 0, 0\nA, 1, 1', 'A, 0, 0\nB, 1, 1\nA-Z', 'O, 0, 0, -1']) assert.throws(() => readShape(bad), Error, bad);
});
test('every corner gets its letter', () => { for (const c of CASES.filter(c => c.type === 'shape')) assert.deepEqual(layout(c).notes, []); });
test('sound: higher is higher, left is left, a break is silent', () => {
  const p = CASES[0], T = trace(p, layout(p)).filter(q => q.on), low = T.reduce((a, b) => b.hz < a.hz ? b : a); assert.ok(Math.abs(low.pan) < .02 && T[0].pan === -1 && T.at(-1).pan === 1 && T[0].hz > low.hz * 2);
  const b = CASES[2]; assert.ok(trace(b, layout(b)).some(q => !q.on && Math.abs(q.pan) < .05)); for (const c of CASES) { const q = trace(c, layout(c)); assert.ok(q.length > 1 && q.every((v, i) => Number.isFinite(v.hz) && v.hz >= 219 && v.hz <= 881 && (!i || v.t >= q[i - 1].t))); }
});
import { met, way, there, goals, TALK } from '../js/feel.js'; import { places } from '../js/places.js'; import { layout as lay, readShape as shape } from '../js/graph.js';
test('in the dark, a finger that only follows the words finds every place, in three languages', () => {
  const specs = [{ type: 'function', fns: ['x^2 - 4'], x: [-5, 5], y: null }, { type: 'function', fns: ['x^2', 'x + 2'], x: [-3, 3], y: null }, { type: 'bars', data: [['moon', 1.6], ['mars', 3.7], ['earth', 9.8]] }, { type: 'points', join: true, data: [[1, 4], [2, 9], [3, 2]] }, { type: 'shape', shape: shape('A, 0, 0\nB, 7, 0\nC, 2, 4\nA-B-C-A') }];
  for (const l of ['en', 'ru', 'kk']) { const W = TALK[l]; for (const spec of specs) { const L = lay({ ...spec, title: '', lang: 'en' }), g = goals({ marks: places(spec, L) }); if (!g.length) throw new Error('no places'); let at = [20, 30]; for (const m of g) { if (/undefined/.test(W.place(m))) throw new Error(W.place(m)); let k = 0; while (!there(at, [m.x, m.y]) && k++ < 12) { const w = way(at, [m.x, m.y], W).toLowerCase(), v = d => w.includes(W.little(W.dirs[d])) ? 5 : +(w.match(new RegExp(`${W.dirs[d]} ([\\d.]+)`))?.[1] ?? 0) * 10; at = [at[0] + v('right') - v('left'), at[1] + v('down') - v('up')]; } if (!there(at, [m.x, m.y])) throw new Error(`${l} ${m.name}`); const near = Math.min(...L.dots.map(d => Math.hypot(d.x - m.x, d.y - m.y))); if (near > 4) throw new Error(`${m.name} has no dot, ${near}`); } } }
});
