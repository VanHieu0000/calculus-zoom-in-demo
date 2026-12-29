import katex from 'katex';
import Lenis from 'lenis';
import { Sheet } from './field.js';
import { Ribbon } from './ribbon.js';
import { BANK, MISCONCEPTIONS, GROUPS } from './questions.js';
import { createSession, answer, nextQuestion, update, PRIOR, NAMED } from './engine.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const tex = (t, big) => katex.renderToString(t, { displayMode: !!big, throwOnError: false });
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const span = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pct = p => Math.round(p * 100) + '%';
const byId = Object.fromEntries(MISCONCEPTIONS.map(m => [m.id, m]));
const IDS = MISCONCEPTIONS.map(m => m.id);

/* ---------- smooth scroll ---------- */
const lenis = calm ? null : new Lenis({ lerp: 0.11 });
const goTo = el => lenis ? lenis.scrollTo(el, { offset: el.id === 'top' ? 0 : 0, duration: 1.4 }) : el.scrollIntoView();
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const el = $(a.getAttribute('href')); if (!el) return;
  e.preventDefault(); goTo(el); history.replaceState(null, '', a.getAttribute('href'));
}));

/* ---------- progress of a pinned section, 0..1 ---------- */
const prog = el => { const r = el.getBoundingClientRect(); return { p: clamp(-r.top / (r.height - innerHeight)), on: r.bottom > 0 && r.top < innerHeight, r }; };
const caps = root => $$(`${root} [data-cap]`).map(el => { const [a, b] = el.dataset.cap.split(' ').map(Number); return { el, a, b }; });
function showCaps(list, p) {
  for (const { el, a, b } of list) {
    const i = a === 0 ? 1 : span(p, a - 0.05, a), o = b > 1 ? 0 : span(p, b, b + 0.05), v = i * (1 - o);
    el.style.opacity = v; el.style.visibility = v < 0.01 ? 'hidden' : 'visible';
    el.style.scale = calm ? 1 : lerp(0.9, 1, i) + o * 0.25; // text comes closer, then passes the camera
  }
}

/* ---------- 1. zoom into a curve ---------- */
const phone = innerWidth < 860;
let ribbon, terrain, born = 0, spin = 0, mx = 0, my = 0, sx = 0, sy = 0;
// The writing on the strip is drawn with KaTeX's fonts, so wait for them first.
Promise.all(['italic 40px KaTeX_Math', '40px KaTeX_Main', '40px KaTeX_Size2'].map(f => document.fonts.load(f, 'x∫'))).catch(() => {}).then(() => {
  try { ribbon = new Ribbon($('#field'), phone); born = performance.now(); } catch { document.documentElement.classList.add('no-gl'); }
});
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; } }, { passive: true });
$('#eqL').innerHTML = tex(String.raw`\tfrac{d}{dx}\sin(x^2)=\cos(x^2)`);
$('#eqR').innerHTML = tex(String.raw`\cdot\,2x`);
const zoomCaps = caps('#zoom'), zoomEl = $('#zoom'), ans = $('#answer'), line = $('#limeLine'), gap = $('#gap');
const YAW = -1.00; // the angle where the knot looks fullest
let lastT = 0, lastKey = '', slow = 0;
function drawZoom(t) {
  const { p, on } = prog(zoomEl), dt = Math.min(50, t - lastT); lastT = t;
  if (!on) return;
  const portrait = innerWidth < innerHeight;
  showCaps(zoomCaps, p);
  // in, pause where the step can be read, then all the way in
  const zr = portrait ? 0.24 : 0.265, z = p < 0.34 ? zr * span(p, 0.1, 0.34) : p < 0.48 ? zr + 0.03 * (p - 0.34) / 0.14 : lerp(zr + 0.03, 1, clamp((p - 0.48) / 0.3) ** 1.25), land = span(p, 0.8, 0.86);
  $('.scope').style.opacity = 1 - span(p, 0.79, 0.83);
  $('#veil').style.opacity = 1 - span(p, 0.1, 0.18);
  if (ribbon && land < 1) {
    ribbon.resize();
    if (!calm) spin += dt * 0.00012;
    sx = lerp(sx, mx, 0.05); sy = lerp(sy, my, 0.05);
    const s = 1 - span(z, 0.02, 0.24), w = calm ? 1 : span(t - born, 0, 2600);
    const view = { z, spin: calm ? YAW : YAW + 0.4 * Math.sin(spin) + sx * 0.5, tilt: calm ? 0 : sy * 0.3, x: portrait ? 0 : 0.23 * s, y: portrait ? -0.17 * s : 0, write: w, portrait };
    const key = [z.toFixed(5), z < 0.28 ? view.spin.toFixed(4) + view.tilt.toFixed(4) : '', w.toFixed(3), ribbon.w, ribbon.h].join();
    if (key !== lastKey) {
      lastKey = key;
      slow = dt > 42 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 14 && (ribbon.level || 0) < 2) { ribbon.easeOff(); slow = 0; }
    } else return finishZoom(p, land);
    const { zoom, bend } = ribbon.frame(view);
    $('#mag').textContent = '×' + Math.round(zoom);
    $('#bend').textContent = bend > 0.1 ? Math.round(bend * 100) + '%' : (bend * 100).toFixed(1) + '%';
  }
  finishZoom(p, land);
}
function finishZoom(p, land) {
  $('#field').style.opacity = 1 - land;
  // The straight line lands in the student's work and marks the missing factor.
  ans.style.opacity = span(p, 0.83, 0.89);
  const g = gap.getBoundingClientRect(), st = ans.getBoundingClientRect(), k = span(p, 0.8, 0.91);
  line.style.opacity = p > 0.8 ? 1 : 0;
  line.style.transform = `translate(${lerp(0, g.left - st.left, k)}px,${lerp(st.height / 2 - 2, g.bottom - st.top, k)}px)`;
  line.style.width = lerp(st.width, g.width, k) + 'px';
  const w2 = span(p, 0.925, 0.96); $('#eqR').style.opacity = w2; $('#eqR').style.scale = lerp(1.7, 1, w2);
  $('.verdict').style.opacity = span(p, 0.95, 0.985);
}

/* ---------- 2. lens opens on the student ---------- */
const doubt = $('#doubt'), lens = $('.lens');
function drawDoubt() {
  const { p, on } = prog(doubt); if (!on) return;
  const k = span(p, 0, 0.7);
  lens.style.clipPath = `circle(${lerp(20, 105, k)}% at ${phone ? 50 : 37}% ${phone ? 34 : 42}%)`;
  lens.firstElementChild.style.transform = `scale(${lerp(1.5, 1, k)})`;
}

/* ---------- 3. four kinds of mistake ---------- */
const r = String.raw, bad = t => `<span class="bad">${tex(t)}</span>`;
$('#kinds').innerHTML = [
  ['Concept', r`\frac{d}{dx}\,2^x = `, r`x\,2^{x-1}`, 'The idea itself is off. The power rule was used where the variable is in the exponent.'],
  ['Rule choice', r`\frac{d}{dx}\bigl(x^2\sin x\bigr) = `, r`2x\cos x`, 'The right pieces, joined the wrong way. A product does not split into two derivatives.'],
  ['Prerequisite algebra', r`\sqrt{x^2+9} = `, r`x+3`, 'The calculus never had a chance. A root was split across a sum before it began.'],
  ['Notation', r`\sin^2 x = `, r`\sin(x^2)`, 'Good work on the wrong expression. A small exponent was read in the wrong place.'],
].map(([h, a, b, t]) => `<li><h3>${h}</h3><div class="m">${tex(a)} ${bad(b)}</div><p>${t}</p></li>`).join('');

/* ---------- tangles: probability drawn as disorder ---------- */
function tanglePath(p, seed, W, H, t = 0) {
  let d = ''; const n = 120;
  for (let i = 0; i <= n; i++) {
    const x = i / n, env = Math.sin(Math.PI * x) ** 0.6, a = p ** 1.3;
    const y = Math.sin(x * 23 + seed + t) * 0.5 + Math.sin(x * 47 + seed * 2.3 - t * 1.4) * 0.32 + Math.sin(x * 91 + seed * 4.1) * 0.18;
    const back = Math.sin(x * 61 + seed) * a * 0.035; // lets the line loop over itself
    d += (i ? 'L' : 'M') + ((x + back * env) * W).toFixed(1) + ' ' + (H / 2 + y * a * env * H * 0.5).toFixed(1);
  }
  return d;
}
class Tangle {
  constructor(path, seed, W, H, p) { Object.assign(this, { path, seed, W, H, p, to: p }); this.draw(); }
  draw() { this.path.setAttribute('d', tanglePath(this.p, this.seed, this.W, this.H)); }
  tick() { if (Math.abs(this.p - this.to) < 0.0008) return; this.p = calm ? this.to : lerp(this.p, this.to, 0.09); this.draw(); }
}

/* ---------- 4. practice ---------- */
const TOTAL = 8, sheet = $('#sheet');
$('#tangles').innerHTML = MISCONCEPTIONS.map(m => `<li data-m="${m.id}"><div><span>${m.name}</span><b></b></div><svg viewBox="0 0 600 60" preserveAspectRatio="none" aria-hidden="true"><path/></svg></li>`).join('');
const bars = Object.fromEntries(IDS.map((id, i) => [id, new Tangle($(`#tangles [data-m=${id}] path`), i * 1.7 + 1, 600, 60, PRIOR)]));
let S, current, auto = 0;
function paintBars() {
  for (const id of IDS) {
    bars[id].to = S.p[id];
    const li = $(`#tangles [data-m=${id}]`);
    li.querySelector('b').textContent = pct(S.p[id]);
    li.classList.toggle('named', S.p[id] >= NAMED);
  }
  youChanged();
}
const stepsBar = () => `<div class="steps" aria-hidden="true">${Array.from({ length: TOTAL }, (_, i) => `<i class="${S.history[i] ? (S.history[i].tag === 'right' ? 'ok' : 'no') : ''}"></i>`).join('')}</div>`;
function start() { S = createSession(IDS); paintBars(); ask(); }
function stopAuto() { clearTimeout(auto); auto = 0; }
function ask() {
  current = nextQuestion(S, BANK);
  sheet.innerHTML = `<div class="bar"><span>Question ${S.asked.length + 1} of ${TOTAL}</span>${stepsBar()}</div>
    <div class="ask in">${tex(current.ask, true)}</div>
    <div class="opts">${current.options.map((o, i) => `<button data-i="${i}">${tex(o.tex)}</button>`).join('')}</div>
    <div class="after"></div>
    <div class="foot">${S.asked.length ? '' : '<button class="link" data-act="auto">Watch a sample student who drops inner derivatives</button>'}</div>`;
}
function pick(i) {
  const o = current.options[i], res = answer(S, current, o);
  sheet.querySelectorAll('.opts button').forEach((b, k) => {
    b.disabled = true;
    if (current.options[k].tag === 'right') b.classList.add('answer-ok');
    if (k === i) { b.classList.add('picked'); b.insertAdjacentHTML('beforeend', `<span class="tagline">${auto ? 'Their' : 'Your'} answer</span>`); }
  });
  sheet.querySelector('.steps').outerHTML = stepsBar();
  sheet.querySelector('.foot').innerHTML = '';
  const m = byId[o.tag];
  let h, t, f = current.why;
  if (o.tag === 'right') { h = 'Right.'; t = S.p[current.about] > 0.3 ? 'One more like this and the suspicion is gone.' : 'That line just got straighter.'; }
  else if (m) {
    h = res.justNamed === m.id ? `Found it: ${m.name.toLowerCase()}.` : S.named.has(m.id) ? `Again: ${m.name.toLowerCase()}.` : `This looks like: ${m.name.toLowerCase()}.`;
    t = m.what; if (S.named.has(m.id)) f = m.fix;
  } else { h = 'Not quite.'; t = 'This one does not match a known pattern, so it only counts as a weak signal.'; }
  const ch = m ? o.tag : current.about, last = S.asked.length >= TOTAL;
  sheet.querySelector('.after').innerHTML = `<div class="fb in"><h3>${h}</h3><p>${t}</p><div class="m">${tex(f)}</div><p class="moved">${byId[ch].name}: ${pct(res.before[ch])} to <b>${pct(res.after[ch])}</b></p><button class="btn" data-act="${last ? 'finish' : 'next'}">${last ? 'See the result' : S.named.size ? 'Practise the next one' : 'Next question'}</button></div>`;
  paintBars();
}
function finish() {
  const right = S.history.filter(x => x.tag === 'right').length;
  const top = IDS.filter(id => S.named.has(id)).sort((a, b) => S.p[b] - S.p[a]);
  const body = top.length
    ? top.slice(0, 2).map(id => `<h3>${byId[id].name}</h3><p>${byId[id].what}</p><div class="m">${tex(byId[id].fix)}</div>`).join('')
    : '<h3>No repeated pattern found</h3><p>Nothing crossed the line needed to name a misconception. Run it again and pick the wrong answers on purpose to see it react.</p>';
  sheet.innerHTML = `<div class="bar"><span>${right} of ${TOTAL} right</span>${stepsBar()}</div>
    <div class="ask in"><h2 style="font-size:clamp(2rem,3.6vw,3.6rem)">${top.length ? (top.length > 1 ? 'It was not everything. It was these.' : 'It was not everything. It was this.') : 'Your lines are nearly straight.'}</h2></div>
    <div class="done">${body}<button class="btn" data-act="class">See it in the class view</button><button class="link" data-act="again">Start again</button></div>`;
}
function autoplay() {
  const i = current.options.findIndex(o => o.tag === 'chain');
  pick(i >= 0 ? i : current.options.findIndex(o => o.tag === 'right'));
  auto = setTimeout(() => { if (S.asked.length >= TOTAL) { stopAuto(); finish(); } else { ask(); sheet.querySelector('.foot').innerHTML = '<button class="link" data-act="stop">Stop and answer yourself</button>'; auto = setTimeout(autoplay, 1100); } }, 2300);
}
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.i) { stopAuto(); return pick(+b.dataset.i); }
  const a = b.dataset.act;
  if (a === 'auto') { auto = 1; autoplay(); return; }
  stopAuto();
  if (a === 'next') ask(); else if (a === 'finish') finish(); else if (a === 'again') start();
  else if (a === 'class') goTo($('#class')); else if (a === 'stop') sheet.querySelector('.foot').innerHTML = '';
});

/* ---------- 5. one hint, two hints ---------- */
let bp = PRIOR, seen = 0;
const big = new Tangle($('#bigTangle path'), 2.2, 1200, 220, PRIOR);
function paintBig() {
  big.to = bp; $('#bigP').textContent = pct(bp);
  $('#bigS').textContent = !seen ? 'Starting guess, before any answer' : bp >= NAMED ? 'Enough to name it' : bp > PRIOR ? 'A suspicion, so ask again' : 'Probably fine, move on';
}
$('.push').addEventListener('click', e => {
  const ev = e.target.dataset.ev; if (!ev) return;
  if (ev === 'reset') { bp = PRIOR; seen = 0; } else { bp = update(bp, ev); seen++; }
  paintBig();
});
paintBig();

/* ---------- 6. page, desk, hall ---------- */
const out = $('#out'), outCaps = caps('#out');
const L = [ // focus point in each picture, and its width relative to the next picture out
  { el: $('#l0'), a: [0.47, 0.57], r: 0.26 },
  { el: $('#l1'), a: [0.56, 0.3], r: 0.2 },
  { el: $('#l2'), a: [0.385, 0.5], r: 1 },
];
function drawOut() {
  const { p, on } = prog(out); if (!on) return;
  showCaps(outCaps, p);
  const vw = innerWidth, vh = innerHeight, W = Math.max(vw, vh * 16 / 9), H = W * 9 / 16;
  const home = L.map(({ a }) => { const x = clamp(vw / 2 - a[0] * W, vw - W, 0), y = clamp(vh / 2 - a[1] * H, vh - H, 0); return [x + a[0] * W, y + a[1] * H]; });
  const t = span(p, 0.08, 0.42) + span(p, 0.5, 0.86); // 0 page, 1 desk, 2 hall
  const n = Math.min(1, Math.floor(t)), f = t - n;
  const s = Math.exp(lerp(0, Math.log(L[n].r), f)); // picture n shrinks from 1 to its size inside n+1
  const k = (s - L[n].r) / (1 - L[n].r);
  const fx = lerp(home[n + 1][0], home[n][0], k), fy = lerp(home[n + 1][1], home[n][1], k);
  L.forEach((l, i) => {
    const vis = i === n || i === n + 1; l.el.style.visibility = vis ? 'visible' : 'hidden'; if (!vis) return;
    const sc = i === n ? s : s / L[n].r;
    l.el.style.width = W + 'px'; l.el.style.height = H + 'px';
    l.el.style.transform = `translate(${fx - l.a[0] * W * sc}px,${fy - l.a[1] * H * sc}px) scale(${sc})`;
    l.el.classList.toggle('full', i === n && s > 0.995);
    l.el.style.opacity = i === n ? 1 - span(1 - s, 0.12, 0.62) : 1;
  });
}

/* ---------- 7. the class as a landscape ---------- */
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (let i = 0; i < 20; i++) rnd();
const RATE = { chain: 0.44, product: 0.2, power: 0.27, limit: 0.34, algebra: 0.5, notation: 0.13 };
const CLASS = Array.from({ length: 36 }, () => Object.fromEntries(IDS.map(id => [id, rnd() < RATE[id] ? 0.76 + rnd() * 0.2 : 0.04 + rnd() * rnd() * 0.6])));
const stuck = id => CLASS.filter(s => s[id] >= NAMED).length;
const order = [...IDS].sort((a, b) => stuck(b) - stuck(a));
const colX = i => -3 + i * 1.2;
const you = Object.fromEntries(IDS.map(id => [id, PRIOR]));
let sel = order[0], hx = colX(IDS.indexOf(sel)), yaw = 0, yawTo = 0, terrainDirty = true, lastQ = -1;
function youChanged() { terrainDirty = true; const c = $$('#rows .cells'); c.forEach(el => el.lastElementChild.style.setProperty('--p', S.p[el.dataset.m])); }
function fillTerrain() {
  const { nx } = terrain;
  terrain.fill((i, j, o) => {
    const x = (i / (nx - 1) - 0.5) * 8.4, row = j === 36 ? you : CLASS[j];
    let y = 0.03 * Math.sin(x * 9 + j * 2.1) + 0.02 * Math.sin(x * 23 + j);
    for (let m = 0; m < 6; m++) { const d = x - colX(m); if (Math.abs(d) < 1) y += row[IDS[m]] * 1.25 * Math.exp(-d * d / (0.05 + (j * 7 % 5) * 0.006)); }
    o[0] = x; o[1] = y; o[2] = (j - 36) * 0.125 + 2.1;
  });
}
const classEl = $('#class'), cvT = $('#terrain');
const bump = (() => { let made = false; return () => { if (made) return; made = true; try { terrain = new Sheet(cvT, phone ? 181 : 301, 37, 36); } catch { /* the table below shows the same data */ } }; })();
function drawTerrain() {
  const { p, on, r: box } = prog(classEl); if (!on) return;
  bump(); if (!terrain) return;
  let moving = false;
  for (const id of IDS) { const d = S.p[id] - you[id]; if (Math.abs(d) > 0.002) { you[id] += calm ? d : d * 0.08; terrainDirty = moving = true; } }
  const tx = colX(IDS.indexOf(sel));
  if (Math.abs(tx - hx) > 0.002) { hx = calm ? tx : lerp(hx, tx, 0.1); moving = true; }
  if (Math.abs(yawTo - yaw) > 0.0005) { yaw = lerp(yaw, yawTo, 0.12); moving = true; }
  const enter = clamp(1 - box.top / innerHeight), q = p + enter;
  if (!terrainDirty && !moving && Math.abs(q - lastQ) < 1e-5 && terrain.w === cvT.clientWidth) return;
  lastQ = q; terrain.resize();
  if (terrainDirty) { fillTerrain(); terrainDirty = false; }
  const portrait = innerWidth < innerHeight, k = span(p, 0, 0.62), cam = terrain.camera, d = portrait ? 1.75 : 1;
  const a = yaw + lerp(-0.1, 0.42, k), dist = lerp(1.7, 8.3 * d, k), hgt = lerp(0.35, 3.7 * d, k);
  const cx = lerp(-1.2, 0, k), cz = lerp(2.1, 0, k);
  cam.position.set(cx + Math.sin(a) * dist, hgt, cz + Math.cos(a) * dist);
  cam.up.set(0, 1, 0); cam.lookAt(cx, lerp(0.35, 0.3, k), cz);
  terrain.shift(portrait ? 0 : lerp(0, 0.13, k), portrait ? 0.06 : lerp(0, 0.015, k));
  terrain.uni.hx.value = hx; terrain.uni.a.value = lerp(0.15, 1, k);
  terrain.limeMat.linewidth = lerp(5, 3, k);
  terrain.render();
  for (const el of [$('.class-copy'), $('.ridge')]) { const v = span(p, 0.4, 0.62); el.style.opacity = v; el.style.visibility = v < 0.01 ? 'hidden' : 'visible'; }
}
let drag = null;
cvT.addEventListener('pointerdown', e => { drag = { x: e.clientX, y0: yawTo }; cvT.setPointerCapture(e.pointerId); });
cvT.addEventListener('pointermove', e => { if (drag) yawTo = clamp(drag.y0 - (e.clientX - drag.x) * 0.004, -1.1, 0.5); });
for (const t of ['pointerup', 'pointercancel']) cvT.addEventListener(t, () => { drag = null; });
cvT.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') yawTo = clamp(yawTo - 0.15, -1.1, 0.5); if (e.key === 'ArrowRight') yawTo = clamp(yawTo + 0.15, -1.1, 0.5); });

/* ---------- 8. instructor view ---------- */
$('#chips').innerHTML = order.map(id => `<button data-m="${id}">${byId[id].short}</button>`).join('');
$('#rows').innerHTML = order.map(id => `<button data-m="${id}"><b>${byId[id].name}</b><span>${stuck(id)} of 36 students</span><span class="cells" data-m="${id}" aria-hidden="true">${CLASS.map(s => `<i style="--p:${s[id].toFixed(2)}"></i>`).join('')}<i style="--p:${PRIOR}"></i></span></button>`).join('');
function select(id) {
  sel = id;
  $$('#chips button,#rows button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === id));
  const m = byId[id], n = stuck(id), q = BANK.filter(x => x.about === id).at(-1);
  $('#ridgeText').textContent = `${n} of 36 students: ${m.name.toLowerCase()}`;
  $('#lesson').innerHTML = `<h3>${n >= 9 ? 'Open the next class with this' : `Send practice to these ${n} students`}</h3>
    <p>${GROUPS[m.group]} mistake, ${n} of 36 students. Put this on the board and ask for answers before explaining.</p>
    <div class="m q">${tex(q.ask)}</div><p>Then show the one line that clears it.</p><div class="m">${tex(m.fix)}</div>`;
}
for (const s of ['#chips', '#rows']) $(s).addEventListener('click', e => { const b = e.target.closest('button'); if (b) select(b.dataset.m); });

start(); select(sel);

/* ---------- 9. the end: the tangle pulls straight ---------- */
const endEl = $('#oh'), flood = $('#flood'), endT = new Tangle($('#endTangle path'), 3.4, 1200, 220, 1);
function drawEnd() {
  const { p, on } = prog(endEl); if (!on) return;
  endT.to = 1 - span(p, 0.08, 0.46);
  // Zoom into the straight line until it is all you can see.
  const k = span(p, 0.58, 0.98), h = innerHeight;
  flood.style.opacity = p > 0.57 ? 1 : 0;
  flood.style.transform = `scaleY(${Math.exp(lerp(Math.log(5 / h), Math.log(1.02), k))})`;
}

/* ---------- media, nav, loop ---------- */
const io = new IntersectionObserver(es => es.forEach(({ target: v, isIntersecting }) => {
  if (!isIntersecting) return v.pause();
  if (!v.src) v.src = v.dataset.src;
  if (!calm) v.play().catch(() => {});
}), { rootMargin: '30%' });
$$('video').forEach(v => io.observe(v));
const nav = $('.nav'), papers = $$('.practice,.engine,.desk,.end'); let lastY = 0;
addEventListener('scroll', () => {
  const y = scrollY; if (Math.abs(y - lastY) > 6) { nav.classList.toggle('hide', y > lastY && y > 200); lastY = y; }
  nav.classList.toggle('on-paper', papers.some(s => { const b = s.getBoundingClientRect(); return b.top < 40 && b.bottom > 40; }));
}, { passive: true });
const loupe = $('.loupe'), tangles = [...Object.values(bars), big, endT];
let vw = innerWidth, vh = innerHeight;
function frame(t) {
  lenis?.raf(t);
  vw = innerWidth; vh = innerHeight;
  drawZoom(t); drawDoubt(); drawOut(); drawTerrain(); drawEnd();
  if (!calm) { const b = loupe.getBoundingClientRect(); if (b.top < vh && b.bottom > 0) loupe.style.setProperty('--z', lerp(1.05, 1.7, clamp(1 - b.top / vh))); }
  tangles.forEach(x => x.tick());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
