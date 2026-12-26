// Pingraph core: turns a function, points or bars into a page of dots in millimetres. No DOM.
import { braille } from './braille.js';

// Sizes in mm. Braille cell: BANA "Size and Spacing of Braille Characters" range (2.3-2.5 within a cell).
export const PAGE = { w: 297, h: 210, margin: 14 };
export const DOT = 2.5, CELL = 6.2, CELL_H = 5, GAP = 6.4; // GAP: 1/4 inch between different elements
const LINE = 3, CURVE = 3;                                 // distance between neighbouring dots on a line

// Messages are codes; js/words.js turns them into sentences.
export function fail(code, arg = '') { const e = new Error(code); e.arg = arg; throw e; }

// ---------- expressions ----------
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, exp: Math.exp };
export function compile(src) {
  const s = src.toLowerCase().replace(/^\s*(y|f\(x\))\s*=/, '').replace(/[−–]/g, '-').replace(/[·×]/g, '*').replace(/²/g, '^2').replace(/³/g, '^3').replace(/,(?=\d)/g, '.');
  const T = s.match(/\d+\.?\d*|\.\d+|[a-z]+|[-+*/^()|]|\S/g) || []; let i = 0;
  const err = fail;
  const starts = () => i < T.length && (/^[\d.a-z]/.test(T[i]) || T[i] === '(');
  function sum() { let a = prod(); while (T[i] === '+' || T[i] === '-') { const o = T[i++], l = a, r = prod(); a = o === '+' ? x => l(x) + r(x) : x => l(x) - r(x); } return a; }
  function prod() { let a = unary(); for (;;) { if (T[i] === '*' || T[i] === '/') { const o = T[i++], l = a, r = unary(); a = o === '*' ? x => l(x) * r(x) : x => l(x) / r(x); } else if (starts()) { const l = a, r = pow(); a = x => l(x) * r(x); } else return a; } }
  function unary() { if (T[i] === '-') { i++; const a = unary(); return x => -a(x); } if (T[i] === '+') { i++; return unary(); } return pow(); }
  function pow() { const b = atom(); if (T[i] === '^') { i++; const e = unary(); return x => Math.pow(b(x), e(x)); } return b; }
  function atom() {
    const t = T[i++]; if (t === undefined) err('eEnd');
    if (/^[\d.]/.test(t)) { const v = +t; return () => v; }
    if (t === 'x') return x => x; if (t === 'pi') return () => Math.PI; if (t === 'e') return () => Math.E;
    if (t === '(') { const a = sum(); if (T[i++] !== ')') err('eBracket'); return a; }
    if (FN[t]) { const f = FN[t]; if (T[i] !== '(') err('eFn', t); i++; const a = sum(); if (T[i++] !== ')') err('eBracket'); return x => f(a(x)); }
    err('eWord', t);
  }
  if (!T.length) err('eEmpty');
  const f = sum(); if (i < T.length) err('ePlace', T[i]); return f;
}

// ---------- axes ----------
export function ticks(lo, hi, most) {
  const raw = (hi - lo) / most, p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(k => k * p).find(k => k >= raw - 1e-12);
  const out = []; for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toPrecision(10) || 0);
  return out;
}
export const label = v => String(+v.toPrecision(6));
const cellsWide = n => (n - 1) * CELL + DOT;

function put(dots, cells, x, y, kind) { // x, y: centre of dot 1 of the first cell
  cells.forEach((c, i) => { for (const d of c) { const n = d - 1; dots.push({ x: x + i * CELL + (n > 2 ? DOT : 0), y: y + (n % 3) * DOT, t: 'braille', kind }); } });
}
// Dots at equal steps along a polyline, the last one moved onto its end.
export function walk(P, step) {
  const out = [P[0]]; let left = step;
  for (let i = 1; i < P.length; i++) {
    let [ax, ay] = P[i - 1]; const [bx, by] = P[i]; let d = Math.hypot(bx - ax, by - ay);
    while (d >= left) { const k = left / d; ax += (bx - ax) * k; ay += (by - ay) * k; out.push([ax, ay]); d -= left; left = step; }
    left -= d;
  }
  return out;
}

// ---------- shapes ----------
// One entry per line: "A, 0, 0" is a corner, "O, 0, 0, 3" a circle. "A-B-C-A" says how corners are joined; every later path is a light line.
export function readShape(text) {
  const pts = [], circles = [], paths = [], n = '([-−–]?\\d+(?:\\.\\d+)?)', sep = '(?:\\s*[;,]\\s*|\\s+)', row = new RegExp(`^(\\p{L}\\d?)${sep}${n}${sep}${n}(?:${sep}${n})?$`, 'u');
  for (const r of text.split('\n').map(r => r.trim()).filter(Boolean)) {
    const m = r.match(row), v = m && m.slice(2).filter(q => q !== undefined).map(q => +q.replace(/[−–]/, '-'));
    if (m) { if ([...pts, ...circles].some(p => p.n === m[1])) fail('eTwice', m[1]); if (v.length === 3) { if (!(v[2] > 0)) fail('eShape', r); circles.push({ n: m[1], x: v[0], y: v[1], r: v[2] }); } else pts.push({ n: m[1], x: v[0], y: v[1] }); }
    else if (/^\p{L}\d?(\s*[-−–]\s*\p{L}\d?)+$/u.test(r)) paths.push(r.split(/\s*[-−–]\s*/)); else fail('eShape', r);
  }
  const all = [...pts, ...circles], at = k => all.find(p => p.n === k) || fail('ePoint', k); paths.forEach(p => p.forEach(at));
  if (!circles.length && pts.length < 2) fail('eCorners');
  // With no outline given, corners that only end a light line (the foot of a height) are left out of it.
  let outline = pts.length > 1 ? [...pts.map(p => p.n), ...(pts.length > 2 ? [pts[0].n] : [])] : [], light = paths;
  if (paths.length && (paths[0].length > 2 || !circles.length && paths[0].length === pts.length)) { outline = paths[0]; light = paths.slice(1); } else if (circles.length && paths.length) outline = [];
  return { pts, circles, outline, light, at };
}
function layoutShape(spec, dots, notes, y0) {
  const S = spec.shape, M = PAGE.margin, all = [...S.pts, ...S.circles], room = 17, B = t => braille(t, spec.lang || 'en');
  const lo = k => Math.min(...S.pts.map(p => p[k]), ...S.circles.map(c => c[k] - c.r)), hi = k => Math.max(...S.pts.map(p => p[k]), ...S.circles.map(c => c[k] + c.r));
  const w = hi('x') - lo('x'), h = hi('y') - lo('y'); if (!(w > 0 || h > 0)) fail('eCorners');
  const box = { left: M + room, right: PAGE.w - M - room, top: y0 - 4 + (y0 > M ? 0 : 4) + room - 6, bottom: PAGE.h - M - room }, k = Math.min((box.right - box.left) / (w || 1e-9), (box.bottom - box.top) / (h || 1e-9));
  const cx = (lo('x') + hi('x')) / 2, cy = (lo('y') + hi('y')) / 2, sx = v => (box.left + box.right) / 2 + (v - cx) * k, sy = v => (box.top + box.bottom) / 2 - (v - cy) * k, P = n => { const p = S.at(n); return [sx(p.x), sy(p.y)]; };
  const edge = (a, b, t, kind) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / CURVE)); if (d < 8) fail('eClose'); for (let i = 0; i <= n; i++) dots.push({ x: a[0] + (b[0] - a[0]) * i / n, y: a[1] + (b[1] - a[1]) * i / n, t, kind }); };
  for (let i = 1; i < S.outline.length; i++) edge(P(S.outline[i - 1]), P(S.outline[i]), 'big', 'side');
  for (const c of S.circles) { const n = Math.round(2 * Math.PI * c.r * k / CURVE); if (c.r * k < 10) fail('eClose'); for (let i = 0; i < n; i++) dots.push({ x: sx(c.x) + c.r * k * Math.cos(2 * Math.PI * i / n), y: sy(c.y) - c.r * k * Math.sin(2 * Math.PI * i / n), t: 'big', kind: 'side' }); dots.push({ x: sx(c.x), y: sy(c.y), t: 'big', kind: 'side' }); }
  for (const p of S.light) for (let i = 1; i < p.length; i++) edge(P(p[i - 1]), P(p[i]), 'small', 'light');
  // Each letter goes to the nearest free place around its corner, away from the middle of the shape first.
  const lines = [...dots], mx = (box.left + box.right) / 2, my = (box.top + box.bottom) / 2;
  for (const p of all) {
    const [x, y] = P(p.n), c = B(p.n); if (c.skipped.length) { notes.push(['nLetter', p.n]); continue; }
    if ((spec.lang || 'en') === 'en' && /\p{Lu}/u.test(p.n)) c.cells.unshift('6'); // capital sign: a lone dot for "a" is easy to miss
    const W = cellsWide(c.cells.length), out = Math.atan2(y - my, x - mx); let best = null;
    for (let r = 8; r <= 26 && !best; r += 1) for (let q = 0; q < 24; q++) {
      const a = out + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * Math.PI / 12, t = []; put(t, c.cells, x + Math.cos(a) * r - W / 2, y + Math.sin(a) * r - CELL_H / 2, 'label');
      if (t.every(d => d.x >= 8 && d.x <= PAGE.w - 8 && d.y >= 8 && d.y <= PAGE.h - 10 && lines.every(o => Math.hypot(o.x - d.x, o.y - d.y) >= GAP))) { best = t; break; }
    }
    if (best) { dots.push(...best); lines.push(...best); } else notes.push(['nRoom', p.n]);
  }
  return { dots: thin(dots), notes, box, sx, sy, k };
}

// The page as sound: where a finger would be at each moment. Pitch follows height, left and right follow the sheet.
export function trace(spec, L) {
  const out = [], { box } = L; let t = 0; const add = (x, y, on = true, dt = 0) => { out.push({ t, x, y, on, pan: Math.max(-1, Math.min(1, (x - box.left) / (box.right - box.left) * 2 - 1)), hz: 220 * 2 ** (2 * Math.max(0, Math.min(1, (box.bottom - y) / (box.bottom - box.top)))) }); t += dt; };
  if (spec.type === 'function') spec.fns.forEach((src, c) => { if (c) t += .5; const f = compile(src), N = 160; for (let i = 0; i <= N; i++) { const x = L.X[0] + (L.X[1] - L.X[0]) * i / N, y = f(x), on = Number.isFinite(y) && y >= L.Y[0] - 1e-9 && y <= L.Y[1] + 1e-9; add(L.sx(x), on ? L.sy(y) : box.bottom, on, 4 / N); } add(out.at(-1).x, out.at(-1).y, false); });
  else if (spec.type === 'shape') { const S = spec.shape, run = P => { for (const [x, y] of walk(P, 3)) add(x, y, true, .025); add(out.at(-1).x, out.at(-1).y, false, .3); }, at = n => { const p = S.at(n); return [L.sx(p.x), L.sy(p.y)]; };
    if (S.outline.length) run(S.outline.map(at)); for (const c of S.circles) run(Array.from({ length: 181 }, (_, i) => [L.sx(c.x) + c.r * L.k * Math.sin(i * Math.PI / 90), L.sy(c.y) - c.r * L.k * Math.cos(i * Math.PI / 90)])); for (const p of S.light) run(p.map(at)); }
  else { const P = spec.type === 'points' ? [...spec.data].sort((a, b) => a[0] - b[0]).map(d => [L.sx(d[0]), L.sy(d[1])]) : spec.data.map((d, i) => [box.left + GAP + (box.right - box.left - GAP) / spec.data.length * (i + .5), L.sy(d[1])]); for (const [x, y] of P) { add(x, y, true, .3); add(x, y, false, .12); } }
  return out;
}

// spec: { type:'function'|'points'|'bars', fns:[src], x:[lo,hi], y:[lo,hi]|null, data:[[x,y]|[name,value]], join, title, lang, grid }
export function layout(spec) {
  const dots = [], notes = [], lang = spec.lang || 'en', M = PAGE.margin, B = t => braille(t, lang).cells;
  const title = braille(spec.title || '', lang);
  if (title.skipped.length) notes.push(['nSkipped', [...new Set(title.skipped)].join(' ')]);
  let y0 = M;
  const most = Math.floor((PAGE.w - 2 * M - DOT) / CELL) + 1;
  if (title.cells.length > most) { notes.push(['nTitle', most]); title.cells.length = most; }
  if (title.cells.length) { put(dots, title.cells, M, y0, 'title'); y0 += CELL_H + GAP + 4; }

  if (spec.type === 'shape') return layoutShape(spec, dots, notes, y0);

  // ranges
  let curves = [], X = spec.x, Y = spec.y;
  if (spec.type === 'function') {
    if (!(X[1] > X[0])) fail('eRange');
    curves = spec.fns.map(compile);
    if (!Y) {
      const v = []; for (const f of curves) for (let k = 0; k <= 400; k++) { const q = f(X[0] + (X[1] - X[0]) * k / 400); if (Number.isFinite(q)) v.push(q); }
      if (!v.length) fail('eNoValues');
      v.sort((a, b) => a - b); let lo = v[0], hi = v.at(-1);
      const a = v[Math.floor(v.length * .05)], b = v[Math.floor(v.length * .95)];
      if (hi - lo > 6 * (b - a) && b > a) { lo = a - (b - a) * .2; hi = b + (b - a) * .2; notes.push(['nInfinity']); }
      if (hi - lo < 1e-9) { lo -= 1; hi += 1; } Y = [Math.min(lo, 0), Math.max(hi, 0)];
      const st = ticks(...Y, 5); const s = st[1] - st[0] || 1; Y = [Math.floor(Y[0] / s + 1e-9) * s, Math.ceil(Y[1] / s - 1e-9) * s];
    }
  } else {
    const v = spec.data.map(d => d[1]); if (v.length < 2) fail('eRows');
    let lo = Math.min(0, ...v), hi = Math.max(0, ...v); if (spec.type === 'points' && lo === 0 && Math.min(...v) > hi * .5) { lo = Math.min(...v) - (hi - Math.min(...v)) * .3; notes.push(['nZero']); }
    if (hi === lo) hi = lo + 1; const st = ticks(lo, hi, 5), s = st[1] - st[0]; Y = [Math.floor(lo / s + 1e-9) * s, Math.ceil(hi / s - 1e-9) * s];
    if (spec.type === 'points') { const xs = spec.data.map(d => d[0]); X = [Math.min(...xs), Math.max(...xs)]; if (X[0] === X[1]) fail('eSameX'); const t = ticks(...X, 6), q = t[1] - t[0]; X = [Math.floor(X[0] / q + 1e-9) * q, Math.ceil(X[1] / q - 1e-9) * q]; }
  }
  if (!(Y[1] > Y[0])) fail('eY');

  // frame: number labels stay outside the plot, so they can never touch a curve
  const h0 = PAGE.h - y0 - M - CELL_H - GAP - 4;
  const yt = ticks(...Y, Math.max(2, Math.min(6, Math.floor(h0 / (CELL_H + GAP)) - 1))), yl = yt.map(v => B(label(v)));
  const left = M + cellsWide(Math.max(...yl.map(c => c.length))) + GAP + 4, right = PAGE.w - M - 8, top = y0 + CELL_H / 2, bottom = PAGE.h - M - CELL_H - GAP - 4;
  const sy = v => bottom - (v - Y[0]) / (Y[1] - Y[0]) * (bottom - top);
  const line = (a, b, kind, step = LINE) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let i = 0; i <= n; i++) dots.push({ x: a[0] + (b[0] - a[0]) * i / n, y: a[1] + (b[1] - a[1]) * i / n, t: 'small', kind }); };
  line([left, top], [left, bottom], 'axis'); line([left, bottom], [right, bottom], 'axis');
  yt.forEach((v, i) => { const w = cellsWide(yl[i].length), y = sy(v); dots.push({ x: left - LINE, y, t: 'small', kind: 'axis' }); put(dots, yl[i], left - 4 - GAP - w, y - CELL_H / 2, 'label'); });

  let sx, xt = [];
  if (spec.type !== 'bars') {
    sx = v => left + (v - X[0]) / (X[1] - X[0]) * (right - left);
    for (let n = 8; n >= 1; n--) { // the most ticks whose braille labels keep their distance
      xt = ticks(...X, n); const w = xt.map(v => cellsWide(B(label(v)).length));
      if (xt.every((v, i) => (!i || sx(v) - w[i] / 2 - (sx(xt[i - 1]) + w[i - 1] / 2) >= GAP) && sx(v) + w[i] / 2 <= PAGE.w - M / 2)) break;
    }
    xt.forEach(v => { const c = B(label(v)); dots.push({ x: sx(v), y: bottom + LINE, t: 'small', kind: 'axis' }); put(dots, c, sx(v) - cellsWide(c.length) / 2, bottom + 4 + GAP - DOT / 2, 'label'); });
    if (Y[0] < 0 && Y[1] > 0) line([left + LINE, sy(0)], [right, sy(0)], 'zero', 6);
    if (X[0] < 0 && X[1] > 0) line([sx(0), top], [sx(0), bottom - LINE], 'zero', 6);
  }

  const segs = [];
  if (spec.type === 'function') {
    curves.forEach((f, c) => {
      let run = []; const N = 3000, flush = () => { if (run.length > 1) segs.push({ c, P: run }); run = []; }; let py = null;
      for (let k = 0; k <= N; k++) {
        const x = X[0] + (X[1] - X[0]) * k / N, y = f(x), ok = Number.isFinite(y) && y >= Y[0] - 1e-9 && y <= Y[1] + 1e-9;
        if (!ok || (py !== null && Math.abs(y - py) > (Y[1] - Y[0]) * .5)) { flush(); py = null; if (!ok) continue; }
        run.push([sx(x), sy(y)]); py = y;
      }
      flush();
    });
    if (!segs.length) fail('eOutside');
    for (const { c, P } of segs) for (const [x, y] of walk(P, c ? CURVE * 2 : CURVE)) dots.push({ x, y, t: 'big', kind: 'curve' + c });
  } else if (spec.type === 'points') {
    const P = [...spec.data].sort((a, b) => a[0] - b[0]).map(d => [sx(d[0]), sy(d[1])]);
    if (spec.join) for (let i = 1; i < P.length; i++) walk([P[i - 1], P[i]], CURVE).forEach(([x, y]) => { if (P.every(q => Math.hypot(q[0] - x, q[1] - y) >= 4.5)) dots.push({ x, y, t: 'small', kind: 'join' }); });
    for (const [x, y] of P) { dots.push({ x, y, t: 'big', kind: 'point' }); for (const [a, b] of [[DOT, 0], [-DOT, 0], [0, DOT], [0, -DOT]]) dots.push({ x: x + a, y: y + b, t: 'big', kind: 'point' }); }
  } else {
    const n = spec.data.length, slot = (right - left - GAP) / n, w = Math.min(slot - GAP, 34);
    if (w < 6) fail('eBars');
    if (Y[0] < 0) line([left + LINE, sy(0)], [right, sy(0)], 'zero', 6);
    // Names that feel the same once they are cut, such as "week 1" and "week 2", become numbers from left to right.
    const cells = Math.max(1, Math.floor((slot - GAP - DOT) / CELL) + 1), cut = spec.data.map(d => B(d[0]).slice(0, cells).join('|')), numbered = new Set(cut).size < new Set(spec.data.map(d => d[0])).size;
    if (numbered) notes.push(['nNumbered']);
    spec.data.forEach(([name, v], i) => {
      const a = left + GAP + slot * i + (slot - GAP - w) / 2, b = a + w, y = sy(v), z = sy(0);
      if (Math.abs(z - y) > 1) { const e = v > 0 ? z - LINE : z + LINE; const P = v > 0 ? [[a, Math.max(e, y)], [a, y], [b, y], [b, Math.max(e, y)]] : [[a, Math.min(e, y)], [a, y], [b, y], [b, Math.min(e, y)]];
        for (let k = 1; k < 4; k++) { const [p, q] = [P[k - 1], P[k]], m = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / CURVE)); for (let j = k === 1 ? 0 : 1; j <= m; j++) dots.push({ x: p[0] + (q[0] - p[0]) * j / m, y: p[1] + (q[1] - p[1]) * j / m, t: 'big', kind: 'bar' }); } }
      if (Math.abs(z - y) <= 1 && !notes.some(q => q[0] === 'nFlat')) notes.push(['nFlat']);
      const fit = Math.max(1, Math.floor((slot - GAP - DOT) / CELL) + 1), c = B(numbered ? String(i + 1) : name); if (c.length > fit) { c.length = fit; if (!notes.some(s => s[0] === 'nNames')) notes.push(['nNames']); }
      put(dots, c, (a + b) / 2 - cellsWide(c.length) / 2, bottom + 4 + GAP - DOT / 2, 'label');
    });
  }
  return { dots: thin(dots), notes, X, Y, xt, yt, box: { left, right, top, bottom }, sx, sy };
}

// Where a dashed zero line, an axis or a second curve meets something more important, the less important dots go.
const RANK = { braille: 5, curve0: 4, bar: 4, side: 4, point: 4, curve1: 3, axis: 2, join: 1, light: 1, zero: 0 };
const rank = d => d.t === 'braille' ? 5 : RANK[d.kind];
function thin(dots) {
  const S = [...dots].sort((a, b) => rank(b) - rank(a)), kept = [], grid = new Map(), key = (x, y) => x + ',' + y, G = 5;
  for (const d of S) {
    const gx = Math.floor(d.x / G), gy = Math.floor(d.y / G); let ok = true;
    for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) for (const o of grid.get(key(gx + i, gy + j)) || []) {
      const r = Math.hypot(o.x - d.x, o.y - d.y), same = o.kind === d.kind;
      if (r < (same ? 1.9 : rank(d) < rank(o) && d.kind !== 'axis' && d.kind !== 'curve1' ? 4.4 : 2.2)) { ok = false; break; }
    }
    if (!ok) continue; kept.push(d); const k = key(gx, gy); grid.has(k) ? grid.get(k).push(d) : grid.set(k, [d]);
  }
  return kept;
}

export const mirror = dots => dots.map(d => ({ ...d, x: PAGE.w - d.x }));

// A plain-words description, so a blind teacher can check the page before anyone pricks it. W: phrases from js/words.js
export function describe(spec, L, W) {
  const n = v => label(Math.abs(v) < 5e-3 ? 0 : +v.toFixed(2));
  if (spec.type === 'shape') {
    const S = spec.shape, P = S.outline.map(S.at), len = (a, b) => n(Math.hypot(a.x - b.x, a.y - b.y)), closed = P.length > 3 && P[0] === P.at(-1), out = [];
    if (P.length > 1) out.push(`${W.dShape((closed ? P.slice(0, -1) : P).map(p => p.n).join(', '), closed)} ${W.dSides} ${P.slice(1).map((p, i) => `${P[i].n}${p.n} = ${len(P[i], p)}`).join(', ')}.`);
    if (closed) out.push(`${W.dAngles} ${P.slice(0, -1).map((p, i) => { const a = P[(i || P.length - 1) - 1], b = P[i + 1], q = Math.abs(Math.atan2((a.x - p.x) * (b.y - p.y) - (a.y - p.y) * (b.x - p.x), (a.x - p.x) * (b.x - p.x) + (a.y - p.y) * (b.y - p.y))) * 180 / Math.PI; return `${p.n} = ${n(Math.round(q * 10) / 10)}°`; }).join(', ')}.`);
    for (const c of S.circles) out.push(W.dCircle(c.n, n(c.r))); for (const p of S.light) out.push(W.dLight(p.join(', '), p.slice(1).map((q, i) => `${p[i]}${q} = ${len(S.at(p[i]), S.at(q))}`).join(', ')));
    return out;
  }
  if (spec.type !== 'function') {
    const d = spec.data, hi = d.reduce((a, b) => b[1] > a[1] ? b : a), lo = d.reduce((a, b) => b[1] < a[1] ? b : a), w = spec.type === 'bars' ? r => r[0] : r => 'x = ' + n(r[0]);
    return [W.dData(d.length, spec.type === 'bars', w(hi), n(hi[1]), w(lo), n(lo[1])), d.map(r => `${w(r)}: ${n(r[1])}`).join('; ') + '.'];
  }
  return spec.fns.map((src, c) => {
    const f = compile(src), N = 2000, st = (L.X[1] - L.X[0]) / N, P = [];
    for (let k = 0; k <= N; k++) { const x = L.X[0] + st * k, y = f(x); P.push([x, y, Number.isFinite(y) && y >= L.Y[0] - 1e-9 && y <= L.Y[1] + 1e-9]); }
    const out = []; let dir = 0, on = false, flat = 0;
    P.forEach(([x, y, ok], i) => {
      if (ok && !on) { out.push(W.dStart(n(x), n(y))); on = true; dir = 0; }
      else if (!ok && on) { out.push(W.dLeave(n(P[i - 1][0]))); on = false; return; }
      if (!ok || !i || !P[i - 1][2]) return;
      const s = Math.sign(Math.round((y - P[i - 1][1]) * 1e9));
      if (!s) flat++;
      if (s && s !== dir) { if (dir) out.push((dir > 0 ? W.dHigh : W.dLow)(n(P[i - 1][0]), n(P[i - 1][1]))); out.push(s > 0 ? W.dUp : W.dDown); dir = s; }
    });
    if (flat > N * .98) out.push(W.dFlat);
    if (on) out.push(W.dEnd(n(P[N][0]), n(P[N][1])));
    return `${W.dCurve(spec.fns.length > 1 ? c + 1 : 0)}${out.slice(0, 24).join(', ')}.`;
  });
}
