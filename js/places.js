// The places on a sheet that a finger would look for: ends, hills, valleys, zeros, corners, bars.
import { compile, label } from './graph.js';
export function places(spec, L) {
  const out = [], add = (kind, name, x, y, more = {}) => out.push({ kind, name, x, y, ...more });
  if (spec.type === 'function') spec.fns.forEach((src, c) => {
    const f = compile(src), N = 2000, curve = spec.fns.length > 1 ? c + 1 : 0, put = (k, X) => add(k, curve ? `curve ${curve}: ${k}` : k, L.sx(X), L.sy(f(X)), { curve }); let on = false, dir = 0, px = 0;
    const zero = (a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; Math.sign(f(m)) === Math.sign(f(a)) ? a = m : b = m; } return (a + b) / 2; };
    for (let k = 0; k <= N; k++) { const x = L.X[0] + (L.X[1] - L.X[0]) * k / N, y = f(x), ok = Number.isFinite(y) && y >= L.Y[0] - 1e-9 && y <= L.Y[1] + 1e-9;
      if (ok && !on) { put('start', x); on = true; dir = 0; } else if (ok) { const s = Math.sign(Math.round((y - f(px)) * 1e9)); if (s && dir && s !== dir) put(dir > 0 ? 'high' : 'low', px); if (s) dir = s; if (y === 0 && f(px) !== 0) put('zero', x); else if (f(px) * y < 0) put('zero', zero(px, x)); }
      if (on && (!ok || k === N)) { put('end', ok ? x : px); on = false; } px = x; }
  });
  else if (spec.type === 'shape') { const S = spec.shape; [...S.pts, ...S.circles].forEach(p => add(p.r ? 'centre' : 'corner', p.n, L.sx(p.x), L.sy(p.y))); }
  else spec.data.forEach((d, i) => { const w = (L.box.right - L.box.left - 6.4) / spec.data.length; spec.type === 'bars' ? add('value', String(d[0]), L.box.left + 6.4 + w * i + (w - 6.4) / 2, L.sy(d[1])) : add('value', `x = ${label(d[0])}`, L.sx(d[0]), L.sy(d[1]), { x0: label(d[0]) }); });
  return out;
}
