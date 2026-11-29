{
const NP = window.NP;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bez pamćenja */ } },
};
const LS_P = 'talas.params.v1', LS_U = 'talas.presets.v1';
const fmt = NP.fmt;

const PRESETS = [
  { name: 'Abažur – talasi', p: { H: 160, dBot: 140, dTop: 140, bulge: 12, section: 'circle', pattern: 'waves', wave: 'sine', nWaves: 18, amp: 0.8, rampIn: 8, rampOut: 0, base: 'bottom' } },
  { name: 'Vaza – twist', p: { H: 180, dBot: 90, dTop: 110, bulge: 18, section: 'circle', pattern: 'twist', wave: 'sine', nWaves: 12, amp: 0.9, twist: 0.6, rampIn: 8, rampOut: 6, base: 'bottom' } },
  { name: 'Riblja kost', p: { H: 140, dBot: 120, dTop: 120, bulge: 6, section: 'circle', pattern: 'herringbone', wave: 'triangle', nWaves: 16, amp: 0.7, twist: 0.8, bandH: 20, rampIn: 8, rampOut: 0, base: 'bottom' } },
  { name: 'Cvet sa trakama', p: { H: 150, dBot: 110, dTop: 130, bulge: 10, section: 'flower', lobes: 9, lobeDepth: 0.07, secTwist: 0.25, pattern: 'bands', wave: 'sine', nWaves: 27, amp: 0.7, bandH: 30, rampIn: 8, rampOut: 0, base: 'bottom' } },
  { name: 'Test prsten 30 mm', p: { H: 30, dBot: 80, dTop: 80, bulge: 0, section: 'circle', pattern: 'waves', wave: 'sine', nWaves: 12, amp: 0.5, rampIn: 4, rampOut: 0, base: 'ring' } },
];

let P = Object.assign({}, NP.DEFAULTS, PRESETS[0].p, store.get(LS_P) || {});
let G = null, A = null, HC = null, CH = [];
let TPL = null;
const fromTpl = new Set();
const hist = [], fut = [];
let colorMode = 'height';

/* ---------- šema kontrola ---------- */
const waveOn = (p) => p.pattern !== 'none';
const SCHEMA = [
  { sec: 'Oblik', open: true, items: [
    { k: 'H', l: 'Visina', min: 10, max: 250, step: 1, u: 'mm' },
    { k: 'dBot', l: 'Prečnik dole', min: 20, max: 246, step: 0.5, u: 'mm' },
    { k: 'dTop', l: 'Prečnik gore', min: 10, max: 246, step: 0.5, u: 'mm' },
    { k: 'bulge', l: 'Ispupčenje', min: -40, max: 40, step: 0.5, u: 'mm' },
    { k: 'section', l: 'Presek', type: 'seg', opts: [['circle', 'Krug'], ['polygon', 'Poligon'], ['flower', 'Cvet']] },
    { k: 'sides', l: 'Broj strana', min: 3, max: 12, step: 1, u: '', show: (p) => p.section === 'polygon' },
    { k: 'round', l: 'Zaobljenje', min: 0, max: 1, step: 0.05, u: '', show: (p) => p.section === 'polygon' },
    { k: 'lobes', l: 'Latice', min: 3, max: 24, step: 1, u: '', show: (p) => p.section === 'flower' },
    { k: 'lobeDepth', l: 'Dubina latica', min: 0, max: 0.25, step: 0.005, u: '', show: (p) => p.section === 'flower' },
    { k: 'secTwist', l: 'Uvrtanje preseka', min: -1.5, max: 1.5, step: 0.05, u: '°/mm', show: (p) => p.section !== 'circle' },
  ] },
  { sec: 'Šara', open: true, items: [
    { k: 'pattern', l: 'Šara', type: 'select', opts: [['waves', 'Paralelni talasi'], ['twist', 'Twist (dijagonalno)'], ['herringbone', 'Riblja kost'], ['bands', 'Trake'], ['none', 'Bez šare']] },
    { k: 'wave', l: 'Oblik talasa', type: 'seg', opts: [['sine', 'Sinus'], ['triangle', 'Trougao'], ['trapezoid', 'Trapez']], show: waveOn },
    { k: 'nWaves', l: 'Talasa po krugu', min: 2, max: 60, step: 1, u: '', show: waveOn },
    { k: 'amp', l: 'Amplituda', min: 0, max: 3, step: 0.05, u: 'mm', show: waveOn },
    { k: 'twist', l: 'Pomeraj talasa', min: 0, max: 3, step: 0.05, u: '°/mm', show: (p) => p.pattern === 'twist' || p.pattern === 'herringbone' },
    { k: 'bandH', l: 'Visina trake', min: 4, max: 80, step: 1, u: 'mm', show: (p) => p.pattern === 'herringbone' || p.pattern === 'bands' },
    { k: 'rampIn', l: 'Ulaz talasa', min: 0, max: 30, step: 0.5, u: 'mm', show: waveOn },
    { k: 'rampOut', l: 'Ravan obod', min: 0, max: 30, step: 0.5, u: 'mm', show: waveOn },
  ] },
  { sec: 'Štampa', items: [
    { k: 'base', l: 'Dno', type: 'seg', opts: [['bottom', 'Iz šablona'], ['ring', 'Bez dna']] },
    { k: 'z0', l: 'Vrh dna', min: 0.2, max: 10, step: 0.04, u: 'mm', show: (p) => p.base === 'bottom' },
    { k: 'layer', l: 'Visina sloja', min: 0.08, max: 0.36, step: 0.01, u: 'mm' },
    { k: 'lineW', l: 'Širina linije', min: 0.3, max: 0.9, step: 0.01, u: 'mm' },
    { k: 'vxy', l: 'Brzina', min: 10, max: 300, step: 5, u: 'mm/s' },
    { k: 'firstV', l: 'Brzina prvog sloja', min: 10, max: 100, step: 5, u: 'mm/s', show: (p) => p.base === 'ring' },
    { k: 'cx', l: 'Centar X', min: 0, max: 256, step: 0.5, u: 'mm' },
    { k: 'cy', l: 'Centar Y', min: 0, max: 256, step: 0.5, u: 'mm' },
  ] },
  { sec: 'Štampač i glava', help: 'Izmeri šublerom, na hladnoj glavi, koliko vrh dizne viri ispod najniže tačke glave (navlaka, ventilator, kućište). Dok to ne upišeš, provera sudara je samo okvirna.', items: [
    { k: 'clearance', l: 'Dizna viri ispod glave', min: 0.5, max: 8, step: 0.1, u: 'mm' },
    { k: 'clearMeasured', l: 'Izmereno na mom štampaču', type: 'check' },
    { k: 'margin', l: 'Rezerva', min: 0, max: 2, step: 0.1, u: 'mm' },
    { k: 'headR', l: 'Poluprečnik glave', min: 5, max: 40, step: 1, u: 'mm' },
    { k: 'slopeMax', l: 'Najveći nagib', min: 5, max: 45, step: 1, u: '°' },
    { k: 'vzMax', l: 'Z brzina, najviše', min: 2, max: 60, step: 0.5, u: 'mm/s' },
    { k: 'flowMax', l: 'Protok, najviše', min: 3, max: 40, step: 0.5, u: 'mm³/s' },
    { k: 'maxH', l: 'Najveća visina', min: 50, max: 320, step: 1, u: 'mm' },
    { k: 'density', l: 'Gustina filamenta', min: 0.9, max: 1.6, step: 0.01, u: 'g/cm³' },
  ] },
];

function ctlHTML(it) {
  const id = 'c-' + it.k;
  const tag = `<span class="tag" data-tag="${it.k}" hidden>iz šablona</span>`;
  if (it.type === 'seg') return `<div class="ctl" data-k="${it.k}"><span class="lab">${esc(it.l)}${tag}</span><div class="seg" role="group" aria-label="${esc(it.l)}">` +
    it.opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="false">${esc(l)}</button>`).join('') + '</div></div>';
  if (it.type === 'select') return `<div class="ctl" data-k="${it.k}"><label for="${id}">${esc(it.l)}${tag}</label><select id="${id}">` +
    it.opts.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('') + '</select></div>';
  if (it.type === 'check') return `<div class="ctl" data-k="${it.k}"><label class="chk" for="${id}"><input type="checkbox" id="${id}"> ${esc(it.l)}</label></div>`;
  return `<div class="ctl" data-k="${it.k}"><label for="${id}">${esc(it.l)}${tag}</label><div class="row">` +
    `<input type="range" id="r-${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" aria-label="${esc(it.l)}">` +
    `<input type="number" id="${id}" min="${it.min}" max="${it.max}" step="${it.step}" inputmode="decimal"><span class="u">${esc(it.u || '')}</span></div></div>`;
}
$('#ctls').innerHTML = SCHEMA.map((s) => `<details${s.open ? ' open' : ''}><summary>${esc(s.sec)}</summary>` +
  (s.help ? `<p class="help">${esc(s.help)}</p>` : '') + s.items.map(ctlHTML).join('') + '</details>').join('');
const ITEMS = SCHEMA.flatMap((s) => s.items);

function syncControls() {
  for (const it of ITEMS) {
    const box = document.querySelector(`.ctl[data-k="${it.k}"]`);
    if (!box) continue;
    box.hidden = it.show ? !it.show(P) : false;
    const v = P[it.k];
    if (it.type === 'seg') box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    else if (it.type === 'select') box.querySelector('select').value = v;
    else if (it.type === 'check') box.querySelector('input').checked = !!v;
    else {
      const r = box.querySelector('input[type=range]'), n = box.querySelector('input[type=number]');
      if (document.activeElement !== n) n.value = +Number(v).toFixed(4);
      r.value = v;
    }
    const tag = box.querySelector(`[data-tag="${it.k}"]`);
    if (tag) tag.hidden = !fromTpl.has(it.k);
  }
  $('#undo').disabled = !hist.length;
  $('#redo').disabled = !fut.length;
}

let snapPending = null;
function snapshot() { if (!snapPending) snapPending = JSON.stringify(P); }
function commit() {
  if (snapPending && snapPending !== JSON.stringify(P)) { hist.push(snapPending); if (hist.length > 120) hist.shift(); fut.length = 0; }
  snapPending = null;
  syncControls();
}
function setParam(k, v, opts) {
  const it = ITEMS.find((i) => i.k === k);
  if (it && it.min != null) { v = Number(v); if (!isFinite(v)) return; v = Math.min(it.max, Math.max(it.min, v)); }
  P[k] = v;
  fromTpl.delete(k);
  if (k === 'base' && TPL) { planTemplate(); if (P.base === 'bottom' && TPL.plan.outline) alignToBottom(false); }
  syncControls();
  schedule(opts && opts.now ? 0 : 90);
}

$('#ctls').addEventListener('input', (e) => {
  const box = e.target.closest('.ctl');
  if (!box) return;
  snapshot();
  const k = box.dataset.k;
  if (e.target.type === 'range' || e.target.type === 'number') {
    if (e.target.type === 'number' && e.target.value === '') return;
    setParam(k, e.target.value);
  } else if (e.target.tagName === 'SELECT') { setParam(k, e.target.value); commit(); }
  else if (e.target.type === 'checkbox') { setParam(k, e.target.checked); commit(); }
});
$('#ctls').addEventListener('change', () => commit());
$('#ctls').addEventListener('click', (e) => {
  const b = e.target.closest('.seg button');
  if (!b) return;
  snapshot();
  setParam(b.closest('.ctl').dataset.k, b.dataset.v);
  commit();
});

/* ---------- račun ---------- */
let timer = 0;
function schedule(ms) { clearTimeout(timer); timer = setTimeout(recompute, ms); }
function recompute() {
  try {
    G = NP.generate(P); A = NP.analyze(G); HC = NP.headCheck(G, 2500);
  } catch (err) { toast('Greška u proračunu: ' + err.message); return; }
  const tplState = TPL ? { errors: TPL.plan.errors, warnings: TPL.plan.warnings, footprint: NP.footprint(G, TPL.plan) } : null;
  CH = NP.checks(G, A, HC, tplState);
  renderKpis(); renderChecks(); drawUnroll();
  if (view) { view.setPath(); view.draw(); }
  store.set(LS_P, P);
}

const hm = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
function renderKpis() {
  const slow = A.time0 > 0 ? Math.round((100 * (A.time - A.time0)) / A.time0) : 0;
  const k = [
    [hm(A.time), slow > 0 ? `vreme zida, +${slow}% zbog limita` : 'vreme zida'],
    [`${fmt(A.mass, 0)} g`, `${fmt(A.filLen / 1000, 1)} m filamenta`],
    [fmt(G.loops, 0), 'krugova spirale'],
    [`${fmt(A.maxSlope, 1)}°`, 'najveći nagib'],
    [`${fmt(P.pattern === 'none' ? 0 : 2 * P.amp, 2)} mm`, 'vrh–dolina'],
    [`${fmt(A.zMax, 1)} mm`, 'visina'],
  ];
  $('#kpis').innerHTML = k.map(([b, s]) => `<div class="kpi"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('');
}
const LVL = { ok: 'U redu', info: 'Info', warn: 'Pažnja', err: 'Greška' };
function renderChecks() {
  $('#checks').innerHTML = CH.map((c) => `<li><span class="lvl ${c.level}">${LVL[c.level]}</span><div><b>${esc(c.title)}</b><p>${esc(c.detail)}</p></div></li>`).join('');
}

/* razmotan zid */
const unrollSvg = $('#unrollSvg');
function drawUnroll() {
  if (!G) return;
  const W = unrollSvg.clientWidth, H = unrollSvg.clientHeight;
  if (!W || !H) return;
  const N = Math.max(1, Math.round(P.nWaves)), n = G.n;
  const span = P.pattern === 'none' ? Math.ceil(n / 4) : Math.min(n, Math.ceil((3 * n) / N));
  const zMid = G.z0 + (G.zTop - G.z0) * 0.5;
  const L0 = Math.max(0, Math.floor((zMid - G.z0) / P.layer) - 4);
  const rows = 8, base = G.pre + L0 * n;
  if (base + rows * n + span >= G.x.length) return;
  const s = [0];
  for (let k = 1; k < span; k++) s.push(s[k - 1] + Math.hypot(G.x[base + k] - G.x[base + k - 1], G.y[base + k] - G.y[base + k - 1]));
  let z0 = Infinity, z1 = -Infinity;
  for (let r = 0; r < rows; r++) for (let k = 0; k < span; k++) { const v = G.z[base + r * n + k]; if (v < z0) z0 = v; if (v > z1) z1 = v; }
  const pad = { l: 38, r: 10, t: 10, b: 24 }, sMax = s[span - 1] || 1, zr = Math.max(z1 - z0, 0.5);
  const X = (v) => pad.l + ((W - pad.l - pad.r) * v) / sMax, Y = (v) => H - pad.b - ((H - pad.t - pad.b) * (v - z0)) / zr;
  const narrow = W < 420;
  let out = '';
  const ticksZ = 3;
  for (let i = 0; i <= ticksZ; i++) {
    const v = z0 + (zr * i) / ticksZ, y = Y(v);
    out += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${(v - z0).toFixed(1)}</text>`;
  }
  const stepS = sMax > 60 ? 20 : sMax > 24 ? 10 : 5;
  if (!narrow) for (let v = 0; v <= sMax; v += stepS) out += `<text x="${X(v)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${v}</text>`;
  for (let r = 0; r < rows; r++) {
    let d = '';
    for (let k = 0; k < span; k++) d += (k ? 'L' : 'M') + X(s[k]).toFixed(1) + ' ' + Y(G.z[base + r * n + k]).toFixed(1);
    out += `<path d="${d}" fill="none" stroke="var(--slate)" stroke-opacity="${0.45 + (0.55 * r) / rows}" stroke-width="1.6"/>`;
  }
  unrollSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  unrollSvg.innerHTML = out;
  const lam = sMax / Math.min(3, span / (n / N));
  $('#unrollCap').textContent = P.pattern === 'none'
    ? `Ravna spirala, ${rows} susednih krugova na sredini visine. Z u mm, dužina po obimu u mm.`
    : `${rows} susednih krugova na sredini visine. Talasna dužina ≈ ${fmt(lam, 1)} mm, vrh–dolina ${fmt(2 * P.amp, 2)} mm. Z u mm, dužina po obimu u mm.`;
}
const roU = new ResizeObserver(() => drawUnroll());
roU.observe($('#unroll'));

/* ---------- WebGL pregled ---------- */
function colorOf(v) {
  const pr = $('#probe');
  pr.style.color = `var(${v})`;
  const m = /(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/.exec(getComputedStyle(pr).color);
  return m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [0.3, 0.4, 0.5];
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function makeView() {
  const cv = $('#gl');
  const gl = cv.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false });
  if (!gl) { $('#nogl').hidden = false; return null; }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec3 c;uniform mat4 m;uniform float n,f;varying vec3 vc;varying float vd;void main(){vec4 q=m*vec4(p,1.0);gl_Position=q;vc=c;vd=clamp((q.w-n)/(f-n),0.0,1.0);}'));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 vc;varying float vd;uniform vec3 bg;void main(){gl_FragColor=vec4(mix(vc,bg,vd*0.6),1.0);}'));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const loc = { p: gl.getAttribLocation(prog, 'p'), c: gl.getAttribLocation(prog, 'c'), m: gl.getUniformLocation(prog, 'm'), n: gl.getUniformLocation(prog, 'n'), f: gl.getUniformLocation(prog, 'f'), bg: gl.getUniformLocation(prog, 'bg') };
  const B = { pp: gl.createBuffer(), pc: gl.createBuffer(), gp: gl.createBuffer(), gc: gl.createBuffer(), tp: gl.createBuffer(), tc: gl.createBuffer(), mp: gl.createBuffer() };
  let nPts = 0, nGrid = 0, nTpl = 0, nMesh = 0, meshStep = 1, pal = null, frame = 0;
  const cam = { yaw: -2.2, pitch: 0.42, dist: 420, tx: 128, ty: 128, tz: 80 };
  const FOV = 35 * Math.PI / 180;

  function palette() {
    pal = { bg: colorOf('--view'), p0: colorOf('--path0'), p1: colorOf('--path1'), ok: colorOf('--ok'), warn: colorOf('--warn'), err: colorOf('--red'), grid: colorOf('--grid'), tpl: colorOf('--tplc'), slate: colorOf('--slate'), fill: colorOf('--fill') };
  }
  function bind(buf, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); }
  function setGrid() {
    const W = P.bedW, D = P.bedD, pts = [], step = 16;
    for (let x = 0; x <= W + 1e-6; x += step) pts.push(x, 0, 0, x, D, 0);
    for (let y = 0; y <= D + 1e-6; y += step) pts.push(0, y, 0, W, y, 0);
    nGrid = pts.length / 3;
    bind(B.gp, new Float32Array(pts));
    const c = new Float32Array(pts.length);
    for (let i = 0; i < nGrid; i++) c.set(pal.grid, i * 3);
    bind(B.gc, c);
  }
  function setTemplate() {
    nTpl = 0;
    if (!TPL || !TPL.segs || P.base === 'ring') { return; }
    bind(B.tp, TPL.segs);
    nTpl = TPL.segs.length / 3;
    const c = new Float32Array(TPL.segs.length);
    for (let i = 0; i < nTpl; i++) c.set(pal.tpl, i * 3);
    bind(B.tc, c);
  }
  function colors() {
    const N = G.x.length, c = new Float32Array(N * 3);
    const zmin = G.z0, zr = Math.max(1e-6, A.zMax - G.z0);
    for (let i = 0; i < N; i++) {
      const s = Math.min(i, A.M - 1);
      let col;
      if (colorMode === 'slope') { const u = A.S[s] / P.slopeMax; col = u <= 0.75 ? mix3(pal.ok, pal.warn, u / 0.75) : u <= 1 ? mix3(pal.warn, pal.err, (u - 0.75) / 0.25) : pal.err; }
      else if (colorMode === 'speed') { const u = Math.min(1, A.V[s] / (i < G.pre ? P.firstV : P.vxy)); col = mix3(pal.warn, pal.slate, u); }
      else if (colorMode === 'thick') { const u = (G.t[i] - P.layer) / (0.25 * P.layer); col = u < 0 ? mix3(pal.p1, pal.slate, Math.min(1, -u)) : mix3(pal.p1, pal.warn, Math.min(1, u)); }
      else col = mix3(pal.p0, pal.p1, (G.z[i] - zmin) / zr);
      c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2];
    }
    const span = Math.ceil(HC.step / 2) + 2;
    for (const f of HC.flagged) for (let j = Math.max(0, f - span); j < Math.min(N, f + span); j++) c.set(pal.err, j * 3);
    bind(B.pc, c);
    legend();
  }
  function legend() {
    const css = (a) => `rgb(${a.map((v) => Math.round(v * 255)).join(',')})`;
    const L = {
      height: [`linear-gradient(90deg,${css(pal.p0)},${css(pal.p1)})`, 'dole', 'gore'],
      slope: [`linear-gradient(90deg,${css(pal.ok)},${css(pal.warn)} 75%,${css(pal.err)})`, '0°', `${P.slopeMax}°`],
      speed: [`linear-gradient(90deg,${css(pal.warn)},${css(pal.slate)})`, 'usporeno', 'puna brzina'],
      thick: [`linear-gradient(90deg,${css(pal.slate)},${css(pal.p1)},${css(pal.warn)})`, 'tanje', 'deblje'],
    }[colorMode];
    $('#legend').innerHTML = `<span>${L[1]}</span><i style="background:${L[0]}"></i><span>${L[2]}</span>` + (HC.flagged.length ? '<span style="color:var(--red)">crveno: rizik sudara</span>' : '');
  }
  function setPath() {
    const N = G.x.length, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = G.x[i]; pos[i * 3 + 1] = G.y[i]; pos[i * 3 + 2] = G.z[i]; }
    bind(B.pp, pos);
    nPts = N;
    // neprovidna površina zida (skriva zadnju stranu), trake od po meshStep krugova
    const n = G.n, loops = Math.floor((N - 1) / n);
    meshStep = Math.max(1, Math.round(1.1 / P.layer));
    const bands = Math.max(0, Math.floor((loops - 1) / meshStep));
    const mesh = new Float32Array(bands * n * 18);
    let o = 0;
    for (let b = 0; b < bands; b++) {
      for (let j = 0; j < n; j++) {
        const i0 = b * meshStep * n + j, i2 = i0 + meshStep * n;
        if (i2 + 1 >= N) break;
        for (const i of [i0, i0 + 1, i2, i0 + 1, i2 + 1, i2]) { mesh[o++] = G.x[i]; mesh[o++] = G.y[i]; mesh[o++] = G.z[i]; }
      }
    }
    bind(B.mp, mesh.subarray(0, o));
    nMesh = o / 3;
    colors();
    setGrid();
    setTemplate();
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function eyePos() { const cp = Math.cos(cam.pitch); return [cam.tx + cam.dist * cp * Math.cos(cam.yaw), cam.ty + cam.dist * cp * Math.sin(cam.yaw), cam.tz + cam.dist * Math.sin(cam.pitch)]; }
  function matrix() {
    const e = eyePos(), t = [cam.tx, cam.ty, cam.tz];
    const f = norm(sub(t, e)), s = norm(cross(f, [0, 0, 1])), u = cross(s, f);
    const V = [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1];
    const asp = cv.width / Math.max(1, cv.height), near = cam.dist * 0.05, far = cam.dist * 4, k = 1 / Math.tan(FOV / 2);
    const Pm = [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    const M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let i = 0; i < 4; i++) v += Pm[i * 4 + r] * V[c * 4 + i]; M[c * 4 + r] = v; }
    return M;
  }
  function attrs(pb, cb) {
    gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.enableVertexAttribArray(loc.c); gl.vertexAttribPointer(loc.c, 3, gl.FLOAT, false, 0, 0);
  }
  function draw() {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; drawNow(); });
  }
  function drawNow() {
    if (!G || !pal) return;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(pal.bg[0], pal.bg[1], pal.bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(loc.m, false, matrix());
    gl.uniform1f(loc.n, cam.dist * 0.6); gl.uniform1f(loc.f, cam.dist * 1.6);
    gl.uniform3fv(loc.bg, pal.bg);
    gl.depthFunc(gl.LEQUAL);
    attrs(B.gp, B.gc); gl.drawArrays(gl.LINES, 0, nGrid);
    if (nTpl) { attrs(B.tp, B.tc); gl.drawArrays(gl.LINES, 0, nTpl); }
    const prog = +$('#prog').value / 1000, count = Math.max(2, Math.round(nPts * prog));
    if (nMesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, B.mp); gl.enableVertexAttribArray(loc.p); gl.vertexAttribPointer(loc.p, 3, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(loc.c); gl.vertexAttrib3fv(loc.c, pal.fill);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4);
      const bandsShown = Math.floor(count / (G.n * meshStep));
      gl.drawArrays(gl.TRIANGLES, 0, Math.min(nMesh, Math.max(0, bandsShown - 1) * G.n * 6));
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    attrs(B.pp, B.pc);
    const pxPerMm = cv.height / 2 / (Math.tan(FOV / 2) * cam.dist);
    const k = Math.max(1, Math.ceil(3.6 / Math.max(1e-6, P.layer * pxPerMm)));
    if (k === 1) gl.drawArrays(gl.LINE_STRIP, 0, count);
    else {
      const n = G.n;
      for (let s = 0; s < count; s += n * k) gl.drawArrays(gl.LINE_STRIP, s, Math.min(n + 1, count - s));
      const last = Math.max(0, count - n - 1);
      gl.drawArrays(gl.LINE_STRIP, last, count - last);
    }
  }
  function fit() {
    cam.tx = P.cx; cam.ty = P.cy; cam.tz = (A ? A.zMax : P.H) * 0.45;
    const R = Math.max(G ? G.rOut : P.dBot / 2, (A ? A.zMax : P.H) * 0.62);
    cam.dist = (R * 1.35) / Math.tan(FOV / 2);
  }
  function reset() { cam.yaw = -2.2; cam.pitch = 0.42; fit(); draw(); }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    draw();
  }
  new ResizeObserver(resize).observe(cv);
  const ptr = new Map();
  let pinch = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); });
  cv.addEventListener('pointermove', (e) => {
    const q = ptr.get(e.pointerId);
    if (!q) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    q.x = e.clientX; q.y = e.clientY;
    if (ptr.size === 1) {
      if (q.b === 2 || q.sh) {
        const e2 = eyePos(), f = norm(sub([cam.tx, cam.ty, cam.tz], e2)), s = norm(cross(f, [0, 0, 1])), u = cross(s, f);
        const k = (2 * cam.dist * Math.tan(FOV / 2)) / cv.clientHeight;
        cam.tx += (-dx * s[0] + dy * u[0]) * k; cam.ty += (-dx * s[1] + dy * u[1]) * k; cam.tz += (-dx * s[2] + dy * u[2]) * k;
      } else { cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.3, Math.min(1.5, cam.pitch + dy * 0.008)); }
    } else if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) cam.dist = Math.max(30, Math.min(3000, (cam.dist * pinch) / d));
      pinch = d;
    }
    draw();
  });
  const up = (e) => { ptr.delete(e.pointerId); pinch = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.max(30, Math.min(3000, cam.dist * Math.exp(e.deltaY * 0.0012))); draw(); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('dblclick', reset);
  const rePal = () => { palette(); if (G) { colors(); setGrid(); setTemplate(); } draw(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rePal);
  new MutationObserver(rePal).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  palette();
  async function snapshotPNG(size) {
    drawNow();
    const c2 = document.createElement('canvas');
    c2.width = c2.height = size;
    const x = c2.getContext('2d'), s = Math.min(cv.width, cv.height);
    x.drawImage(cv, (cv.width - s) / 2, (cv.height - s) / 2, s, s, 0, 0, size, size);
    const blob = await new Promise((res) => c2.toBlob(res, 'image/png'));
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  }
  return { setPath, colors, draw, reset, fit, snapshotPNG, setTemplate };
}
const view = makeView();

$('#cmode').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  colorMode = b.dataset.m;
  $('#cmode').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  if (view && G) { view.colors(); view.draw(); }
});
$('#prog').addEventListener('input', (e) => {
  const v = +e.target.value;
  $('#progOut').textContent = v >= 1000 ? 'sve' : `${fmt(G.z0 + ((A.zMax - G.z0) * v) / 1000, 0)} mm`;
  if (view) view.draw();
});
$('#resetView').addEventListener('click', () => view && view.reset());

/* ---------- šablon ---------- */
function planTemplate() {
  TPL.plan = NP.planTemplate(TPL.sc, P.base === 'ring' ? 'ring' : 'bottom');
  const sc = TPL.sc, plan = TPL.plan, segs = [];
  if (plan.cutStart > 0 && P.base !== 'ring') {
    for (let i = Math.max(1, sc.firstLayer); i < plan.cutStart; i++) if (sc.extr[i]) segs.push(sc.xAt[i - 1], sc.yAt[i - 1], sc.zAt[i], sc.xAt[i], sc.yAt[i], sc.zAt[i]);
  }
  TPL.segs = new Float32Array(segs);
  renderTplInfo();
}
function alignToBottom(user) {
  const o = TPL.plan.outline;
  if (!o) return;
  if (user) snapshot();
  P.cx = o.cx; P.cy = o.cy; P.z0 = TPL.plan.z0;
  if (user && o.circular) P.section = 'circle';
  P.dBot = NP.matchBottom(P, o.r, TPL.plan.z0);
  ['cx', 'cy', 'z0', 'dBot'].forEach((k) => fromTpl.add(k));
  if (user) { commit(); recompute(); if (view) { view.fit(); view.draw(); } }
}
function applyMachine() {
  const mc = TPL.plan.mc;
  for (const k of ['vzMax', 'flowMax', 'maxH', 'density', 'filD', 'nozzle', 'firstH', 'bedW', 'bedD']) if (mc[k] != null) { P[k] = mc[k]; fromTpl.add(k); }
  if (P.base === 'ring' && mc.bedCx != null) { P.cx = mc.bedCx; P.cy = mc.bedCy; }
}
async function loadTemplate(file) {
  try {
    toast('Učitavam šablon…');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const tf = await NP.openTemplate(bytes, file.name);
    const sc = NP.scanGcode(tf.text);
    snapshot();
    TPL = { tf, sc, name: file.name };
    planTemplate();
    applyMachine();
    if (P.base === 'bottom' && TPL.plan.outline) alignToBottom(false);
    commit();
    recompute();
    if (view) { view.fit(); view.draw(); }
    toast(TPL.plan.errors.length ? 'Šablon učitan, ali ima grešaka. Pogledaj panel.' : 'Šablon učitan.');
  } catch (err) { toast(err.message || String(err)); }
}
function renderTplInfo() {
  const box = $('#tplInfo');
  $('#align').hidden = !(TPL && TPL.plan.outline && P.base === 'bottom');
  if (!TPL) { box.innerHTML = ''; return; }
  const c = TPL.sc.cfg, pl = TPL.plan, mc = pl.mc;
  const strip = (v) => (v == null ? '–' : String(v).replace(/^"|"$/g, ''));
  const rows = [
    ['Fajl', TPL.name],
    ['Štampač', strip(c.printer_model || c.printer_settings_id)],
    ['Filament', strip(c.filament_settings_id || c.filament_type)],
    ['Mlaznica', mc.nozzle ? mc.nozzle + ' mm' : '–'],
    ['Spiral vase', mc.spiral === 1 ? 'da' : mc.spiral === 0 ? 'ne' : '–'],
    ['Z brzina, limit', mc.vzMax ? mc.vzMax + ' mm/s' : 'nije u fajlu'],
    ['Protok, limit', mc.flowMax ? mc.flowMax + ' mm³/s' : '–'],
  ];
  if (P.base === 'bottom') rows.push(['Dno', `${pl.layersKept} slojeva, vrh na ${fmt(pl.z0, 2)} mm`]);
  if (pl.outline) rows.push(['Ivica dna', `Ø${fmt(2 * pl.outline.r, 2)} mm u ${fmt(pl.outline.cx, 1)} / ${fmt(pl.outline.cy, 1)}`]);
  if (TPL.last) rows.push(['Kraj, Z pomeren', `${TPL.last.shifted} komandi, npr. ${TPL.last.examples.map((e) => `${fmt(e[0], 1)}→${fmt(e[1], 1)}`).join(', ')}`]);
  const msgs = [...pl.errors.map((m) => ['err', m]), ...pl.warnings.map((m) => ['warn', m]), ...pl.notes.map((m) => ['', m])];
  box.innerHTML = `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` +
    (msgs.length ? `<ul class="msgs">${msgs.map(([l, m]) => `<li class="${l}">${esc(m)}</li>`).join('')}</ul>` : '');
}
const drop = $('#drop');
drop.addEventListener('click', () => $('#tplFile').click());
drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#tplFile').click(); } });
$('#tplFile').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) loadTemplate(f); e.target.value = ''; });
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('on'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('on'); }));
drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) loadTemplate(f); });
$('#align').addEventListener('click', () => alignToBottom(true));

/* ---------- preuzimanje ---------- */
const inClaude = () => !!(window.claude && typeof window.claude.use === 'function');
async function saveFile(name, data) {
  if (inClaude()) {
    let dl = null;
    try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; }
    if (!dl) { toast('Preuzimanje ovde nije dostupno. Otvori talas.html na računaru.'); return false; }
    let fname = name, bytes = data;
    if (!/\.(json|txt|zip|csv|md|png)$/i.test(name)) { bytes = NP.zipOne(name, data); fname = name.replace(/\.(gcode\.3mf|gcode|3mf)$/i, '') + '.zip'; }
    try { await dl.save({ filename: fname, data: new Blob([bytes]) }); toast(fname.endsWith('.zip') && fname !== name ? `Sačuvano kao ${fname}. Raspakuj ga i dobićeš ${name}.` : `Sačuvano: ${fname}`); return true; }
    catch (err) {
      const code = err && err.code;
      toast(code === 'declined' ? 'Preuzimanje otkazano.' : code === 'rate_limited' ? 'Sačekaj trenutak pa probaj ponovo.' : code === 'host_unavailable' ? 'Ova aplikacija ne može da čuva fajlove. Otvori alat u pregledaču ili na računaru.' : 'Preuzimanje nije uspelo.');
      return false;
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
  toast(`Preuzeto: ${name}`);
  return true;
}
const PRE = 'Pre prve štampe otvori fajl u Bambu Studiju i pogledaj pregled: dno, prelaz na zid i podizanje glave na kraju. Prvi put budi pored štampača.';
const setNote = () => { $('#dlNote').textContent = (inClaude() ? 'U Claude prikazu fajl stiže kao .zip; raspakuj ga i dobićeš .gcode.3mf. ' : '') + PRE; };
setNote();
setTimeout(setNote, 1500);

const baseName = () => (TPL ? TPL.name.replace(/\.gcode\.3mf$|\.3mf$|\.gcode$/i, '') : 'talas') + '-talas';
function confirmDlg(title, items) {
  return new Promise((res) => {
    $('#mTitle').textContent = title;
    $('#mBody').innerHTML = `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
    const m = $('#modal');
    m.hidden = false;
    $('#mYes').focus();
    const done = (v) => { m.hidden = true; $('#mYes').onclick = $('#mNo').onclick = null; res(v); };
    $('#mYes').onclick = () => done(true);
    $('#mNo').onclick = () => done(false);
  });
}
let busy = false;
async function export3mf() {
  if (busy) return;
  if (!TPL) {
    const d = $('#tplSec'); d.open = true;
    drop.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    drop.classList.remove('flash'); void drop.offsetWidth; drop.classList.add('flash');
    toast('Prvo učitaj šablon: isečen .gcode.3mf iz Bambu Studija.');
    return;
  }
  if (TPL.plan.errors.length) { toast('Šablon ima grešku: ' + TPL.plan.errors[0]); return; }
  const bad = CH.filter((c) => c.level === 'err' || c.level === 'warn');
  if (bad.length && !(await confirmDlg('Provere nisu sve u redu', bad.map((c) => `${c.title}: ${c.detail}`)))) return;
  busy = true; $('#exp').disabled = $('#exp2').disabled = true;
  try {
    toast('Pravim G-code…');
    await new Promise((r) => setTimeout(r, 30));
    const asm = NP.assemble(TPL.sc, TPL.plan, G, A);
    TPL.last = asm.info;
    renderTplInfo();
    if (TPL.tf.kind === 'gcode') { await saveFile(baseName() + '.gcode', new TextEncoder().encode(asm.text)); return; }
    const aFil = Math.PI * (P.filD / 2) ** 2, usedMm = TPL.plan.keptE + A.filLen, usedG = ((usedMm * aFil) / 1000) * P.density;
    const sliceInfo = NP.updateSliceInfo(TPL.tf.sliceInfo, { predictionSec: (asm.info.totalMin || A.time / 60) * 60, weightG: usedG, usedM: usedMm / 1000, usedG });
    const thumb = view ? await view.snapshotPNG(512) : null;
    const res = await NP.build3mf(TPL.tf, asm.text, { sliceInfo, thumb });
    await saveFile(baseName() + '.gcode.3mf', res.bytes);
  } catch (err) { toast('Export nije uspeo: ' + (err.message || err)); }
  finally { busy = false; $('#exp').disabled = $('#exp2').disabled = false; }
}
$('#exp').addEventListener('click', export3mf);
$('#exp2').addEventListener('click', export3mf);
$('#expWall').addEventListener('click', () => saveFile(baseName() + '-zid.gcode', new TextEncoder().encode(NP.wallOnlyGcode(G, A))));

/* ---------- preseti, undo ---------- */
function userPresets() { return store.get(LS_U) || []; }
function fillPresets(sel) {
  const u = userPresets();
  $('#preset').innerHTML = '<option value="">Preseti…</option><optgroup label="Ugrađeni">' + PRESETS.map((p, i) => `<option value="b${i}">${esc(p.name)}</option>`).join('') + '</optgroup>' +
    (u.length ? '<optgroup label="Moji">' + u.map((p, i) => `<option value="u${i}">${esc(p.name)}</option>`).join('') + '</optgroup>' : '');
  $('#preset').value = sel || '';
}
const MACHINE = ['vzMax', 'flowMax', 'maxH', 'density', 'filD', 'nozzle', 'firstH', 'bedW', 'bedD', 'clearance', 'clearMeasured', 'margin', 'headR', 'slopeMax'];
function applyPreset(p) {
  snapshot();
  const keep = {};
  for (const k of MACHINE) keep[k] = P[k];
  if (TPL && P.base === 'bottom') for (const k of ['cx', 'cy', 'z0']) keep[k] = P[k];
  P = Object.assign({}, NP.DEFAULTS, p, keep);
  if (TPL) { planTemplate(); if (P.base === 'bottom' && TPL.plan.outline) alignToBottom(false); }
  commit(); recompute();
  if (view) { view.fit(); view.draw(); }
}
$('#preset').addEventListener('change', (e) => {
  const v = e.target.value;
  if (!v) return;
  const p = v[0] === 'b' ? PRESETS[+v.slice(1)].p : (userPresets()[+v.slice(1)] || {}).p;
  if (p) applyPreset(p);
  e.target.value = '';
});
$('#psave').addEventListener('click', () => {
  const name = $('#pname').value.trim() || `Preset ${userPresets().length + 1}`;
  const u = userPresets().filter((x) => x.name !== name);
  u.push({ name, p: Object.assign({}, P) });
  store.set(LS_U, u);
  fillPresets();
  $('#pname').value = '';
  toast(`Preset „${name}" sačuvan u ovom pregledaču.`);
});
$('#pexp').addEventListener('click', () => saveFile(baseName() + '.json', new TextEncoder().encode(JSON.stringify({ app: 'talas', v: 1, params: P }, null, 1))));
$('#pimp').addEventListener('click', () => $('#presetFile').click());
$('#presetFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const p = j && j.params ? j.params : j;
    const clean = {};
    for (const k of Object.keys(NP.DEFAULTS)) if (k in p && typeof p[k] === typeof NP.DEFAULTS[k]) clean[k] = p[k];
    applyPreset(clean);
    toast('Preset uvezen.');
  } catch (err) { toast('To nije ispravan preset (.json).'); }
});
function undo() { if (!hist.length) return; fut.push(JSON.stringify(P)); P = JSON.parse(hist.pop()); afterHist(); }
function redo() { if (!fut.length) return; hist.push(JSON.stringify(P)); P = JSON.parse(fut.pop()); afterHist(); }
function afterHist() { if (TPL) planTemplate(); syncControls(); recompute(); }
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) && document.activeElement.type !== 'range') return;
  if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
});

let tt = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 4200);
}

/* ---------- start ---------- */
fillPresets();
syncControls();
recompute();
if (view) { view.fit(); view.draw(); }
}
