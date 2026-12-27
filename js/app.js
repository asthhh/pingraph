import { layout, describe, mirror, readShape, trace, PAGE, fail } from './graph.js';
import { WORDS } from './words.js';
import { Feel, TALK } from './feel.js'; import { places } from './places.js';
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Day length on the 21st of each month at 51.2 N, from the sunrise equation (sun's upper edge on the horizon, with refraction).
const day = m => { const r = Math.PI / 180, n = Math.floor(30.44 * (m - 1)) + 21, d = Math.asin(.39779 * Math.sin((278.97 + .985647 * (n - 1) + 1.914 * Math.sin((n - 3) * .9856 * r)) * r)), p = 51.17 * r; return Math.round(Math.acos((Math.sin(-.833 * r) - Math.sin(p) * Math.sin(d)) / (Math.cos(p) * Math.cos(d))) / r / 7.5 * 10) / 10; };
const EX = {
  exParabola: { type: 'function', f: ['x^2 - 4', ''], x: [-5, 5], name: { en: 'parabola', ru: 'парабола', kk: 'парабола' } },
  exWave: { type: 'function', f: ['sin(x)', ''], x: [-6, 6], name: { en: 'sine wave', ru: 'синусоида', kk: 'синусоида' } },
  exTwo: { type: 'function', f: ['x^2', 'x + 2'], x: [-3, 3], name: { en: 'curve and line', ru: 'кривая и прямая', kk: 'қисық және түзу' } },
  exBreak: { type: 'function', f: ['1/x', ''], x: [-5, 5], name: { en: 'one over x', ru: 'гипербола', kk: 'гипербола' } },
  exDay: { type: 'points', join: true, rows: () => Array.from({ length: 12 }, (_, i) => `${i + 1}, ${day(i + 1)}`).join('\n'), name: { en: 'day length, hours', ru: 'длина дня, часы', kk: 'күн ұзақтығы, сағат' } },
  exTriangle: { type: 'shape', rows: l => l === 'en' ? 'A, 0, 0\nB, 7, 0\nC, 2, 4\nH, 2, 0\nA-B-C-A\nC-H' : 'А, 0, 0\nБ, 7, 0\nВ, 2, 4\nГ, 2, 0\nА-Б-В-А\nВ-Г', name: { en: 'triangle', ru: 'треугольник', kk: 'үшбұрыш' } },
  exCircle: { type: 'shape', rows: l => l === 'en' ? 'O, 0, 0, 3\nA, 3, 0\nO-A' : 'О, 0, 0, 3\nА, 3, 0\nО-А', name: { en: 'circle', ru: 'окружность', kk: 'шеңбер' } },
  exGravity: { type: 'bars', rows: l => ({ en: 'moon, 1.6\nmars, 3.7\nvenus, 8.9\nearth, 9.8\nsaturn, 10.4', ru: 'луна, 1.6\nмарс, 3.7\nвенера, 8.9\nземля, 9.8\nсатурн, 10.4', kk: 'ай, 1.6\nмарс, 3.7\nшолпан, 8.9\nжер, 9.8\nсатурн, 10.4' }[l]), name: { en: 'gravity', ru: 'притяжение', kk: 'тартылыс' } },
};
let ui = 'en', back = false, now = null; const W = () => WORDS[ui];
const kind = () => document.querySelector('[name=type]:checked').value, setKind = v => { document.querySelector(`[name=type][value=${v}]`).checked = true; };
const num = s => { const v = Number(String(s).trim().replace(/[−–]/g, '-').replace(/^(-?)(\d*)pi$/i, (_, a, b) => a + (b || 1) * Math.PI).replace(',', '.')); return String(s).trim() === '' || !Number.isFinite(v) ? NaN : v; };

function load(key) {
  const e = EX[key], l = $('blang').value; setKind(e.type);
  if (e.f) { [$('f1').value, $('f2').value] = e.f; [$('x0').value, $('x1').value] = e.x; $('y0').value = $('y1').value = ''; } else { $('rows').value = e.rows(l); $('join').checked = !!e.join; }
  $('title').value = e.name[l];
}
function read() {
  const type = kind(), s = { type, title: $('title').value.trim(), lang: $('blang').value };
  if (type === 'function') {
    s.fns = [$('f1').value, $('f2').value].filter((v, i) => !i || v.trim()); s.x = [num($('x0').value), num($('x1').value)]; if (s.x.some(Number.isNaN)) fail('eRange');
    const y = [num($('y0').value), num($('y1').value)]; s.y = y.some(Number.isNaN) ? null : y; if (s.y && y[1] <= y[0]) fail('eY');
  } else if (type === 'shape') s.shape = readShape($('rows').value);
  else {
    s.join = $('join').checked;
    s.data = $('rows').value.split('\n').map(r => r.trim()).filter(Boolean).map(r => {
      const m = r.match(/^(.*?)(?:\s*[;,\t]\s*|\s+)(-?[−–]?\d+(?:[.,]\d+)?)$/) || fail('eRow', r); const v = num(m[2]), a = type === 'points' ? num(m[1]) : m[1].trim();
      if (Number.isNaN(v) || a === '' || Number.isNaN(a)) fail('eRow', r); return [a, v];
    });
  }
  return s;
}
const R = { big: .95, braille: .75, small: .5 }, f2 = v => +v.toFixed(2);
const wrap = (body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.w} ${PAGE.h}" ${extra}>${body}</svg>`;
// Lit from the top left: each dot is a small dome with a shadow, the way raised paper looks under a lamp.
const relief = dots => `<defs><radialGradient id="d" cx=".34" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#dbe7e9"/><stop offset="1" stop-color="#5f7a82"/></radialGradient></defs>` +
  dots.map(d => { const r = { big: 1.25, braille: 1, small: .8 }[d.t]; return `<circle cx="${f2(d.x + r * .4)}" cy="${f2(d.y + r * .45)}" r="${r}" fill="#0e2229" opacity=".55"/><circle cx="${f2(d.x)}" cy="${f2(d.y)}" r="${r}" fill="url(#d)"/>`; }).join('');
const ink = dots => dots.map(d => `<circle cx="${f2(d.x)}" cy="${f2(d.y)}" r="${R[d.t]}"/>`).join('');
function backPage(dots, title) { // all wording stays in the margins, clear of the dots
  const t = (x, y, s, a = 'start') => `<text x="${x}" y="${y}" font-size="3.1" text-anchor="${a}" font-family="Commissioner,sans-serif" fill="#33474e">${esc(s)}</text>`;
  const y = PAGE.h - 5.2;
  return ink(mirror(dots)) + t(14, 9, W().pageTop) + t(110, 9, title.slice(0, 60)) +
    `<path d="M14 ${y - 1.5}v3M14 ${y}h100M114 ${y - 1.5}v3" stroke="#33474e" stroke-width=".3" fill="none"/>` + t(117, y + 1, W().pageRuler) + t(PAGE.w - 14, y + 1, W().pageKey, 'end');
}
function draw() {
  hush();
  const w = W(), type = kind();
  $('fnBox').hidden = type !== 'function'; $('dataBox').hidden = type === 'function'; $('joinBox').hidden = type !== 'points'; $('shapeHelp').hidden = type !== 'shape'; $('rowsLabel').textContent = type === 'shape' ? w.rowsShape : type === 'bars' ? w.rowsBars : w.rowsPoints;
  try {
    const spec = read(), L = layout(spec); now = { spec, L };
    $('front').innerHTML = wrap(relief(L.dots), `role="img" aria-label="${esc(w.sheetFront)}"`); $('back').innerHTML = wrap(backPage(L.dots, spec.title), `role="img" aria-label="${esc(w.sheetBack)}"`);
    $('error').textContent = ''; $('notes').innerHTML = [w.dots(L.dots.length, Math.max(1, Math.round(L.dots.length / 60))), ...L.notes.map(([k, a]) => typeof w[k] === 'function' ? w[k](a) : w[k])].map(s => `<p>${esc(s)}</p>`).join('');
    $('words').innerHTML = describe(spec, L, w).map(s => `<p>${esc(s)}</p>`).join('');
  } catch (e) { if (!w[e.message]) throw e; now = null; $('error').textContent = typeof w[e.message] === 'function' ? w[e.message](e.arg) : w[e.message]; $('notes').innerHTML = $('words').innerHTML = ''; $('front').innerHTML = $('back').innerHTML = ''; }
  for (const b of ['print', 'printFront', 'svg', 'copy', 'listen', 'feel']) $(b).disabled = !now;
  $('side').textContent = back ? w.back : w.front; $('card').classList.toggle('back', back); $('front').setAttribute('aria-hidden', back); $('back').setAttribute('aria-hidden', !back);
}
// ---------- sound ----------
let playing = null; // { ctx, id }
function hush() { if (playing) { cancelAnimationFrame(playing.id); playing.ctx.close(); playing = null; document.getElementById('finger')?.remove(); } $('listen').textContent = W().listen; }
function listen() {
  if (playing) return hush(); if (!now) return; if (back) { back = false; draw(); }
  const T = trace(now.spec, now.L), ctx = new (window.AudioContext || window.webkitAudioContext)(), osc = ctx.createOscillator(), vol = ctx.createGain(), pan = ctx.createStereoPanner(), t0 = ctx.currentTime + .15, end = T.at(-1).t;
  osc.type = 'triangle'; vol.gain.value = 0; osc.connect(vol).connect(pan).connect(ctx.destination); osc.frequency.value = T[0].hz; let on = false;
  T.forEach((p, i) => { const t = t0 + p.t; if (p.on) { const jump = !on || !T[i - 1].on; osc.frequency[jump ? 'setValueAtTime' : 'linearRampToValueAtTime'](p.hz, t); pan.pan[jump ? 'setValueAtTime' : 'linearRampToValueAtTime'](p.pan, t); } if (p.on !== on) { vol.gain.setTargetAtTime(p.on ? .22 : 0, t, .015); on = p.on; } });
  if (now.spec.type === 'function' && now.L.X[0] < 0 && now.L.X[1] > 0) { const z = now.L.sx(0); T.forEach((p, i) => { if (i && T[i - 1].x < z && p.x >= z) { const c = ctx.createOscillator(), g = ctx.createGain(); c.type = 'square'; c.frequency.value = 1400; g.gain.setValueAtTime(0, t0 + p.t); g.gain.linearRampToValueAtTime(.12, t0 + p.t + .003); g.gain.exponentialRampToValueAtTime(.0005, t0 + p.t + .05); c.connect(g).connect(ctx.destination); c.start(t0 + p.t); c.stop(t0 + p.t + .06); } }); }
  osc.start(); $('listen').textContent = W().stop;
  $('front').querySelector('svg').insertAdjacentHTML('beforeend', '<circle id="finger" r="5" fill="none" stroke="#b3261e" stroke-width="1.3" opacity="0"/>'); const ring = $('finger'); playing = { ctx, id: 0 };
  const step = () => { const t = ctx.currentTime - t0; if (t > end + .2) return hush(); let i = T.findIndex(p => p.t > t); i = Math.max(0, (i < 0 ? T.length : i) - 1); const p = T[i]; ring.setAttribute('cx', p.x); ring.setAttribute('cy', p.y); ring.setAttribute('opacity', p.on ? 1 : 0); playing.id = requestAnimationFrame(step); }; step();
}
// The voice speaks only if this device has one for the language; the words are always on the screen.
const quiet = () => window.speechSynthesis?.cancel(), voice = t => { quiet(); const S = window.speechSynthesis; if (!S || (ui !== 'en' && !S.getVoices().some(v => v.lang.toLowerCase().startsWith(ui)))) return; const u = new SpeechSynthesisUtterance(t.replace(/(^|[\s(=:,])[-−](?=\d)/g, `$1${ui === 'en' ? 'minus' : 'минус'} `)); /* some voices skip the sign */ u.lang = { en: 'en-US', ru: 'ru-RU', kk: 'kk-KZ' }[ui]; S.speak(u); };
function feel() { if (!now) return; hush(); const { spec, L } = now; new Feel({ dots: L.dots, marks: places(spec, L), origin: spec.type === 'shape' ? { x: 0, y: PAGE.h } : { x: L.box.left, y: L.box.bottom } }, $('feelBox'), { draw: x => wrap(relief(L.dots) + x), voice, hush: quiet, W: TALK[ui] }).open(); }
function speak() {
  document.documentElement.lang = ui; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = W()[e.dataset.t]; });
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === ui)); const v = $('example').value;
  $('example').innerHTML = Object.keys(EX).map(k => `<option value="${k}">${W()[k]}</option>`).join(''); if (v) $('example').value = v; $('y0').placeholder = $('y1').placeholder = W().auto;
}
const FIELDS = ['f1', 'f2', 'x0', 'x1', 'y0', 'y1', 'rows', 'title', 'blang'];
function link() { const p = new URLSearchParams({ type: kind(), ui, join: $('join').checked ? 1 : 0 }); FIELDS.forEach(k => $(k).value && p.set(k, $(k).value)); return location.href.split('#')[0] + '#' + p; }
function open() {
  const p = new URLSearchParams(location.hash.slice(1)); if (!p.get('type')) return false;
  if (WORDS[p.get('ui')]) ui = p.get('ui'); if (['function', 'points', 'bars', 'shape'].includes(p.get('type'))) setKind(p.get('type')); $('join').checked = p.get('join') === '1';
  FIELDS.forEach(k => { $(k).value = p.get(k) ?? ''; }); if (!WORDS[$('blang').value]) $('blang').value = 'en'; return true;
}
let wait; $('form').addEventListener('input', e => { if (e.target.id === 'example') return; clearTimeout(wait); wait = setTimeout(draw, e.target.type === 'radio' ? 0 : 200); });
$('form').addEventListener('submit', e => e.preventDefault());
$('example').addEventListener('change', e => { load(e.target.value); draw(); });
document.querySelectorAll('[name=type]').forEach(r => r.addEventListener('change', () => { if (kind() !== 'function') { const k = { bars: 'exGravity', points: 'exDay', shape: 'exTriangle' }[kind()]; $('example').value = k; load(k); draw(); } else if (!$('f1').value || Object.values(EX).some(e => Object.values(e.name).includes($('title').value))) { $('example').value = 'exParabola'; load('exParabola'); draw(); } }));
document.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
  const k = $('example').value, l = $('blang').value, same = EX[k].name[l] === $('title').value && (EX[k].type === 'function' || EX[k].rows(l) === $('rows').value);
  ui = b.dataset.lang; if (same) { $('blang').value = ui; load(k); } speak(); draw(); try { localStorage.setItem('pingraph-ui', ui); } catch {}
}));
$('listen').addEventListener('click', listen); $('feel').addEventListener('click', feel); window.speechSynthesis?.getVoices(); $('turn').addEventListener('click', () => { back = !back; draw(); });
const paper = side => { $('paper').innerHTML = wrap(side === 'back' ? backPage(now.L.dots, now.spec.title) : ink(now.L.dots)); };
$('print').addEventListener('click', () => { paper('back'); print(); }); $('printFront').addEventListener('click', () => { paper('front'); print(); });
$('svg').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([wrap(ink(now.L.dots), `width="${PAGE.w}mm" height="${PAGE.h}mm"`)], { type: 'image/svg+xml' })); a.download = 'pingraph.svg'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
$('copy').addEventListener('click', async () => { const u = link(); try { await navigator.clipboard.writeText(u); } catch { history.replaceState(null, '', u); } $('copy').textContent = W().copied; setTimeout(() => { $('copy').textContent = W().copy; }, 1800); });
addEventListener('beforeprint', () => { if (now && !$('paper').innerHTML) paper('back'); }); addEventListener('afterprint', () => { $('paper').innerHTML = ''; });
addEventListener('hashchange', () => { if (open()) { speak(); draw(); } });
try { const s = localStorage.getItem('pingraph-ui'); if (WORDS[s]) ui = s; } catch {}
const shared = open(); speak(); if (!shared) { $('blang').value = ui; load('exParabola'); } draw();
