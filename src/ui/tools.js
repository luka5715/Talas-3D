/* UI: šablon, editor krive, STL/slika/tekst, kalibracija, pregled G-koda, export, serija, preseti, PWA */
const view = makeView();

/* ---------- prikaz: Izgled (lampa sa svetlom iznutra), Putanja (boje po visini, nagibu, brzini, debljini), G-code ---------- */
let lastLook = 'render', lookOpen = false;
function setMode(m) {
  if (m === 'path') m = 'design';
  viewMode = m === 'render' ? (view && view.hasSurface ? 'render' : 'design') : m;
  if (viewMode !== 'gcode') lastLook = viewMode;
  const top = viewMode === 'render' ? 'render' : viewMode === 'gcode' ? 'gcode' : 'path';
  $('#vmode').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === top)));
  $('#cmode').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === colorMode)));
  $('#subLook').hidden = viewMode !== 'render';
  $('#subPath').hidden = viewMode !== 'design';
  $('#rpanel').hidden = viewMode !== 'render' || !lookOpen;
  $('#lookMore').setAttribute('aria-expanded', String(viewMode === 'render' && lookOpen));
  syncLight();
  $('#progLab').textContent = viewMode === 'gcode' ? 'Korak' : 'Do visine';
  updateProgOut();
  if (view) { view.legend(); view.setGhost(); view.draw(); }
}
function syncLight() { const on = $('#rOn').checked; $('#lightSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'on') === on))); }
function updateProgOut() {
  const v = +$('#prog').value;
  if (v >= 1000) { $('#progOut').textContent = 'sve'; return; }
  if (viewMode === 'gcode' && REVIEW) { const k = Math.max(1, Math.round((REVIEW.sim.n * v) / 1000)); $('#progOut').textContent = `linija ${REVIEW.sim.line[k - 1]}`; return; }
  if (G && A) $('#progOut').textContent = `${fmt(G.z0 + ((A.zMax - G.z0) * v) / 1000, 0)} mm`;
}
$('#vmode').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const m = b.dataset.m;
  if (m === 'render') { if (view && !view.hasSurface) toast('Ovaj pregledač ne podržava render, pa je prikazana putanja.'); setMode('render'); return; }
  if (m === 'gcode') { if (REVIEW) setMode('gcode'); else startReview(); return; }
  setMode('design');
});
$('#cmode').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  colorMode = b.dataset.m;
  if (view && G) view.colors();
  setMode('design');
});
$('#lightSeg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  $('#rOn').checked = b.dataset.v === 'on';
  syncLight();
  if (view) view.draw();
});
$('#lookMore').addEventListener('click', () => { lookOpen = !lookOpen; setMode('render'); });
$('#prog').addEventListener('input', () => { if (ANIM.on) animSeek(+$('#prog').value / 1000); else { updateProgOut(); if (view) { view.setGhost(); view.draw(); } } });

/* ---------- animacija štampe: vreme iz planera (Putanja, Izgled) ili redom kroz G-code ---------- */
const ANIM = { on: false, t: 0, f: 1, last: 0, cum: null, cumFor: null };
function animCum() {
  if (!G || !A) return null;
  if (ANIM.cumFor !== G) { const N = G.x.length, c = new Float64Array(N); for (let i = 1; i < N; i++) c[i] = c[i - 1] + (A.T[i - 1] || 0); ANIM.cum = c; ANIM.cumFor = G; }
  return ANIM.cum;
}
const animSpeed = () => Math.max(1, +$('#animSpeed').value || 100);
function animShow(f, i) {
  ANIM.f = f;
  $('#prog').value = Math.round(f * 1000);
  if (viewMode === 'gcode') $('#progOut').textContent = REVIEW ? `linija ${REVIEW.sim.line[Math.max(0, Math.min(REVIEW.sim.n - 1, Math.round(REVIEW.sim.n * f) - 1))]}` : '';
  else if (G && A && i != null) $('#progOut').textContent = `${hm(ANIM.t)} · ${fmt(G.z[Math.min(G.x.length - 1, i)], 0)} mm`;
  if (view) { view.setProg(f); view.headAt(viewMode === 'design' || viewMode === 'gcode' ? (viewMode === 'gcode' ? 0 : i) : -1); }
}
function animSeek(f) {
  f = Math.max(0, Math.min(1, f));
  const c = viewMode === 'gcode' ? null : animCum();
  if (c) { const i = Math.min(c.length - 1, Math.round(f * (c.length - 1))); ANIM.t = c[i]; animShow(f, i); }
  else { ANIM.t = f * Math.max(60, A ? A.time : 3600); animShow(f, 0); }
}
function animFrame(ts) {
  if (!ANIM.on) return;
  const dt = ANIM.last ? Math.min(0.1, (ts - ANIM.last) / 1000) : 0;
  ANIM.last = ts;
  ANIM.t += dt * animSpeed();
  const c = viewMode === 'gcode' ? null : animCum();
  if (c) {
    const N = c.length, total = c[N - 1];
    let lo = 0, hi = N - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (c[mid] < ANIM.t) lo = mid + 1; else hi = mid; }
    animShow(lo / Math.max(1, N - 1), lo);
    if (ANIM.t >= total) return animStop(true);
  } else {
    const total = Math.max(60, A ? A.time : 3600), f = ANIM.t / total;
    animShow(Math.min(1, f), 0);
    if (f >= 1) return animStop(true);
  }
  requestAnimationFrame(animFrame);
}
function animStart() {
  if (!view || !G) return;
  if (ANIM.f >= 0.999 || +$('#prog').value >= 1000) animSeek(0); else animSeek(+$('#prog').value / 1000);
  ANIM.on = true; ANIM.last = 0;
  $('#animBtn').setAttribute('aria-pressed', 'true'); $('#animBtn').setAttribute('aria-label', 'Zaustavi animaciju'); $('#animIco').setAttribute('d', 'M7 5h4v14H7zM13 5h4v14h-4z');
  requestAnimationFrame(animFrame);
}
function animStop(end) {
  ANIM.on = false;
  $('#animBtn').setAttribute('aria-pressed', 'false'); $('#animBtn').setAttribute('aria-label', 'Pusti animaciju štampe'); $('#animIco').setAttribute('d', 'M8 5v14l11-7z');
  if (view) { view.setProg(null); view.headAt(-1); }
  if (end) $('#prog').value = 1000;
  updateProgOut();
  if (view) { view.setGhost(); view.draw(); }
}
$('#animBtn').addEventListener('click', () => (ANIM.on ? animStop(false) : animStart()));
$('#ghost').addEventListener('change', () => { if (view) { view.setGhost(); view.draw(); } });
$('#resetView').addEventListener('click', () => view && view.reset());
['rBase', 'rGlow', 'rOn'].forEach((id) => $('#' + id).addEventListener('input', () => { syncLight(); if (view) view.draw(); }));
$('#rSave').addEventListener('click', async () => {
  if (!view) return;
  const png = await view.capture(1600, 1600, 'render');
  if (png) saveFile(baseName() + '-render.png', png);
});

/* ---------- reakcije na promenu parametara ---------- */
function onParamChanged(k) {
  if (k === '*' || k === 'text' || k === 'textFont' || k === 'textSize') refreshMask(k === '*');
  if (TPL && k === 'base') { if (P.base === 'bottom' && TPL.plans.bottom.outline) alignToBottom(false); }
  if (TPL && (k === 'base' || k === 'sample' || k === '*')) renderTplInfo();
  if (REVIEW) closeReview();
}

/* ---------- prilagođeni blokovi u panelu ---------- */
function syncCustom() {
  const cal = NP.calibBands(P);
  const ct = $('#calT');
  if (ct) ct.innerHTML = '<tr><th>Traka</th><th>Visina</th><th>Amplituda</th><th>Vrh–dolina</th></tr>' +
    cal.map((b) => `<tr><td>${b.i}</td><td>${fmt(b.z0, 1)}–${fmt(b.z1, 1)} mm</td><td>${fmt(b.amp, 2)} mm</td><td>${fmt(b.pp, 2)} mm</td></tr>`).join('');
  const cr = $('#calRes');
  if (cr && document.activeElement !== cr) {
    cr.innerHTML = '<option value="">Izaberi poslednju čistu traku…</option>' + cal.map((b) => `<option value="${b.pp}">Traka ${b.i}: vrh–dolina ${fmt(b.pp, 2)} mm</option>`).join('');
    cr.value = '';
  }
  const si = $('#stlInfo');
  const cOk = ASSETS.stl && ASSETS.stl.contour && P.stlMode === 'contour';
  if (si) si.textContent = ASSETS.stl ? `${ASSETS.stl.name}: Ø${fmt(2 * ASSETS.stl.rmax * P.stlScale, 1)} × ${fmt(P.H, 1)} mm, ${ASSETS.stl.tris} trouglova. ` +
    (cOk ? `Talas štampa pravi obris svakog preseka (nabori ostaju), obim do ${fmt(ASSETS.stl.contour.lenMax * P.stlScale, 0)} mm.`
      : 'Talas štampa najdalju tačku oko ose u svakom pravcu' + (ASSETS.stl.lossFrac > 0.01 ? `; ~${fmt(100 * ASSETS.stl.lossFrac, 0)}% preseka ima unutrašnje delove ili duboke nabore koji se gube (uključi „Original" u pregledu ili „Pravi obris").` : '.')) : 'Nije učitan STL.';
  $('#stlOvBox').hidden = !(ASSETS.stl && P.section === 'stl');
  const smi = $('#sampleInfo');
  if (smi) smi.textContent = `Isečak ${fmt(P.sampleZ, 1)}–${fmt(Math.min(P.H, P.sampleZ + P.sampleH), 1)} mm od ${fmt(P.H, 0)} mm. Štampa se kao prsten sa ravnim prvim slojem; talas se uvodi u prvih ${fmt(Math.max(3, 2 * (P.pattern === 'calib' ? P.calibStart + (P.calibBands - 1) * P.calibStep : P.amp)), 1)} mm.`;
  const ti = $('#texInfo');
  if (ti && ASSETS.tex) ti.textContent = `Slika: ${ASSETS.tex.name}. Svetlo ide napolje, tamno unutra.`;
  drawProfileEditor();
  syncShape();
}
document.addEventListener('change', (e) => {
  if (e.target.id !== 'calRes' || !e.target.value) return;
  snapshot();
  P.clearance = Math.round((+e.target.value + P.margin) * 100) / 100;
  P.ductH = Math.max(P.ductH, P.clearance);
  P.clearMeasured = true;
  ['clearance', 'ductH'].forEach((k) => fromTpl.delete(k));
  commit(); schedule(0);
  toast(`Granica postavljena: vrh–dolina do ${fmt(+e.target.value, 2)} mm.`);
});

/* editor krive profila */
let peDrag = -1, peFrozen = 0;
function peGeom() {
  const svg = $('#peSvg'), W = svg.clientWidth, H = svg.clientHeight, pts = NP.cleanProfile(P.profile);
  const dMax = peFrozen || Math.max(60, ...pts.map((q) => q[1])) * 1.15, pad = { l: 30, r: 10, t: 12, b: 22 };
  const X = (d) => pad.l + (W - pad.l - pad.r) * (0.5 + d / dMax), Y = (u) => H - pad.b - (H - pad.t - pad.b) * u;
  const toD = (px) => ((px - pad.l) / (W - pad.l - pad.r) - 0.5) * dMax, toU = (py) => (H - pad.b - py) / (H - pad.t - pad.b);
  return { svg, W, H, pts, dMax, X, Y, toD, toU, pad };
}
function drawProfileEditor() {
  const svg = $('#peSvg');
  if (!svg || svg.closest('[hidden]') || !svg.clientWidth) return;
  const g = peGeom(), f = NP.monotone(g.pts);
  let right = '', left = '';
  for (let k = 0; k <= 100; k++) { const u = k / 100, d = f(u); right += `${k ? 'L' : 'M'}${g.X(d / 2).toFixed(1)} ${g.Y(u).toFixed(1)}`; left = `L${g.X(-d / 2).toFixed(1)} ${g.Y(u).toFixed(1)}` + left; }
  let out = `<line x1="${g.X(0)}" x2="${g.X(0)}" y1="${g.pad.t}" y2="${g.H - g.pad.b}" stroke="var(--line)" stroke-dasharray="4 4"/>`;
  out += `<path d="${right}${left.replace(/^L/, 'L')}Z" fill="color-mix(in srgb,var(--slate) 12%,transparent)" stroke="none"/>`;
  out += `<path d="${right}" fill="none" stroke="var(--slate)" stroke-width="2"/>`;
  out += `<text x="${g.pad.l - 4}" y="${g.Y(0) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">0</text><text x="${g.pad.l - 4}" y="${g.Y(1) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${fmt(P.H, 0)}</text>`;
  g.pts.forEach((q, i) => {
    out += `<circle cx="${g.X(q[1] / 2)}" cy="${g.Y(q[0])}" r="18" fill="transparent" data-i="${i}" style="cursor:grab"/>`;
    out += `<circle cx="${g.X(q[1] / 2)}" cy="${g.Y(q[0])}" r="6.5" fill="var(--bg)" stroke="var(--slate)" stroke-width="2.5" pointer-events="none"/>`;
  });
  svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
  svg.innerHTML = out;
  $('#peInfo').textContent = `${g.pts.length} tačaka · najširi Ø${fmt(Math.max(...g.pts.map((q) => q[1])), 1)} mm · visina ${fmt(P.H, 0)} mm`;
}
function peSet(pts) { P.profile = pts.map((q) => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 10) / 10]); fromTpl.delete('profile'); onParamChanged('profile'); drawProfileEditor(); schedule(60); }
document.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest && e.target.closest('#peSvg');
  if (!svg) return;
  const g = peGeom(), r = svg.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
  const hit = e.target.dataset && e.target.dataset.i != null ? +e.target.dataset.i : -1;
  snapshot();
  peFrozen = g.dMax;
  if (hit >= 0) { peDrag = hit; svg.setPointerCapture(e.pointerId); e.preventDefault(); return; }
  const u = Math.min(0.99, Math.max(0.01, g.toU(py))), d = Math.max(10, Math.abs(g.toD(px)) * 2);
  if (g.pts.some((q) => Math.abs(q[0] - u) < 0.03)) return;
  const pts = g.pts.concat([[u, d]]).sort((a, b) => a[0] - b[0]);
  peSet(pts);
  peDrag = pts.findIndex((q) => q[0] === u);
  svg.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (peDrag < 0) return;
  const g = peGeom(), r = g.svg.getBoundingClientRect(), pts = g.pts.map((q) => q.slice()), i = peDrag;
  if (i >= pts.length) return;
  let u = g.toU(e.clientY - r.top);
  const d = Math.min(246, Math.max(10, Math.abs(g.toD(e.clientX - r.left)) * 2));
  if (i === 0) u = 0; else if (i === pts.length - 1) u = 1; else u = Math.min(pts[i + 1][0] - 0.01, Math.max(pts[i - 1][0] + 0.01, u));
  pts[i] = [u, d];
  peSet(pts);
});
document.addEventListener('pointerup', () => { if (peDrag >= 0 || peFrozen) { peDrag = -1; peFrozen = 0; commit(); drawProfileEditor(); } });
document.addEventListener('dblclick', (e) => {
  if (!e.target.closest || !e.target.closest('#peSvg') || e.target.dataset.i == null) return;
  const pts = NP.cleanProfile(P.profile), i = +e.target.dataset.i;
  if (pts.length <= 2 || i === 0 || i === pts.length - 1) { toast('Krajnje tačke ostaju; dodaj tačku klikom na prazno.'); return; }
  snapshot(); pts.splice(i, 1); peSet(pts); commit();
});
new ResizeObserver(() => drawProfileEditor()).observe($('#ctls'));

/* STL i slika */
async function loadSTL(file) {
  try {
    toast('Učitavam STL…');
    const buf = await file.arrayBuffer();
    RAW.stl = { name: file.name, bytes: new Uint8Array(buf.slice(0)) };
    const r = await stlAsync(buf);
    r.name = file.name;
    setAsset('stl', r);
    snapshot();
    P.section = 'stl'; P.stlScale = 1; P.H = Math.round(r.H * 10) / 10;
    if (TPL && P.base === 'bottom' && TPL.plans.bottom.outline) alignToBottom(false);
    commit(); fitted = false; schedule(0);
    toast(`STL učitan: ${fmt(r.H, 1)} mm visine, Ø${fmt(2 * r.rmax, 1)} mm` + (r.lossFrac > 0.01 ? `. Oko ${fmt(100 * r.lossFrac, 0)}% preseka ima unutrašnje delove koje Talas ne štampa.` : '.'));
  } catch (err) { toast('STL nije učitan: ' + (err.message || err)); }
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#stlDrop')) $('#stlFile').click();
  if (e.target.closest('#texBtn')) $('#texFile').click();
});
document.addEventListener('change', async (e) => {
  if (e.target.id === 'stlFile' && e.target.files[0]) { const f = e.target.files[0]; e.target.value = ''; loadSTL(f); }
  if (e.target.id === 'texFile' && e.target.files[0]) {
    const f = e.target.files[0];
    e.target.value = '';
    try { setAsset('tex', await loadTexture(f)); RAW.tex = { name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) }; snapshot(); P.tex = 'image'; commit(); schedule(0); }
    catch (err) { toast('Slika nije učitana.'); }
  }
});
document.addEventListener('dragover', (e) => { if (e.target.closest && e.target.closest('#stlDrop')) e.preventDefault(); });
document.addEventListener('drop', (e) => {
  if (!e.target.closest || !e.target.closest('#stlDrop')) return;
  e.preventDefault();
  const f = e.dataTransfer.files[0];
  if (f) loadSTL(f);
});

/* ---------- šablon u drugom workeru (veliki fajlovi, napredak, otkazivanje) ---------- */
const TW = { w: null, id: 0, pending: new Map(), local: false };
function twMsg(m) {
  const cb = TW.pending.get(m.id);
  if (!cb) return;
  if (m.type === 'prog') { if (cb.onProg) cb.onProg(m.f, m.msg); return; }
  TW.pending.delete(m.id);
  if (m.type === 'err') cb.reject(new Error(m.msg)); else cb.resolve(m);
}
function twLocal() {
  // rezerva bez Workera: isti kod u glavnoj niti (pregled stoji dok posao traje)
  const fake = { onmessage: null, postMessage: (m) => setTimeout(() => twMsg(m), 0) };
  TALAS_TPLW(fake, NP);
  TW.w = { postMessage: (m) => fake.onmessage({ data: m }), terminate() {} };
  TW.local = true;
  for (const k of Object.keys(ASSETS)) TW.w.postMessage({ type: 'asset', name: k, value: ASSETS[k] });
  for (const [, cb] of TW.pending) TW.w.postMessage(cb.msg);
}
function twStart() {
  try {
    const src = document.getElementById('core').textContent + '\n(' + TALAS_TPLW.toString() + ')(self, self.NP);\n';
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    w.onmessage = (e) => twMsg(e.data);
    w.onerror = (e) => { if (e.preventDefault) e.preventDefault(); if (TW.w === w) twLocal(); };
    TW.w = w; TW.local = false;
    for (const k of Object.keys(ASSETS)) w.postMessage({ type: 'asset', name: k, value: ASSETS[k] });
  } catch (e) { twLocal(); }
}
function twCall(msg, onProg) {
  if (!TW.w) twStart();
  const id = ++TW.id;
  msg.id = id;
  return new Promise((resolve, reject) => { TW.pending.set(id, { resolve, reject, onProg, msg }); TW.w.postMessage(msg); });
}
function twAsset(name, value) { if (TW.w) TW.w.postMessage({ type: 'asset', name, value: value || null }); }
function twCancel() {
  if (TW.w && !TW.local) TW.w.terminate();
  TW.w = null;
  for (const [, cb] of TW.pending) cb.reject(new Error('cancel'));
  TW.pending.clear();
  twStart();
  if (TPL) reopenTemplate();
}
let busy = false;
function showProg(f, msg, cancel) {
  $('#tplProg').hidden = false;
  $('#tplBar').value = Math.max(0, Math.min(1, f || 0));
  $('#tplMsg').textContent = msg || '';
  $('#tplCancel').hidden = !cancel || TW.local;
}
function hideProg() { $('#tplProg').hidden = true; }
$('#tplCancel').addEventListener('click', () => { twCancel(); toast('Otkazano.'); });
async function job(fn) {
  if (busy) { toast('Sačekaj da se završi trenutni posao ili ga otkaži.'); return; }
  busy = true;
  try { await fn(); }
  catch (err) { if (err.message !== 'cancel') toast(err.message || String(err)); }
  finally { busy = false; hideProg(); }
}

function curPlan() { return TPL ? (P.sample || P.base !== 'bottom' ? TPL.plans.ring : TPL.plans.bottom) : null; }
const slojeva = NP.slojeva;
function alignToBottom(user) {
  const pl = TPL && TPL.plans.bottom, o = pl && pl.outline;
  if (!o) return;
  if (user) snapshot();
  P.cx = o.cx; P.cy = o.cy; P.z0 = pl.z0;
  if (user && o.circular && P.section !== 'stl') P.section = 'circle';
  Object.assign(P, NP.matchBottom(P, o.r, pl.z0, ASSETS));
  ['cx', 'cy', 'z0', 'dBot', 'stlScale'].forEach((k) => fromTpl.add(k));
  if (user) { commit(); fitted = false; schedule(0); }
}
function applyMachine() {
  const mc = TPL.summary.mc;
  for (const k of ['vzMax', 'flowMax', 'maxH', 'density', 'filD', 'nozzle', 'firstH', 'bedW', 'bedD', 'accel', 'accelZ', 'jerkXY', 'jerkZ', 'travelV']) if (mc[k] != null) { P[k] = mc[k]; fromTpl.add(k); }
  const cool = NP.coolingFromFilament(mc.filament);
  for (const k of Object.keys(cool)) { P[k] = cool[k]; fromTpl.add(k); fromRoll.delete(k); }
  if (P.base !== 'bottom' && mc.bedCx != null) { P.cx = mc.bedCx; P.cy = mc.bedCy; }
  reapplyRoll();
}
async function openInWorker(file, onProg) {
  const buf = await file.arrayBuffer();
  return twCall({ type: 'open', buf, name: file.name, opts: { keepLayers: P.keepLayers, stack: P.stack } }, onProg);
}
function loadTemplate(file, opts) { return job(() => loadTemplateInner(file, opts)); }
// opts.keep: šablon iz projekta, parametri (dno, hlađenje, mašina) ostaju kakvi su sačuvani
async function loadTemplateInner(file, opts) {
  opts = opts || {};
  showProg(0, 'Otvaram ' + file.name, true);
  if (!opts.keep) { P.keepLayers = 0; P.stack = false; }
  const m = await openInWorker(file, (f, msg) => showProg(f, msg, true));
  if (!opts.keep) snapshot();
  TPL = { file, name: file.name, summary: m.summary, plans: m.plans, segs: m.plans.segs, last: null };
  const vase = m.summary.spiralLayer >= 0, f = m.summary.mc.filament;
  if (!opts.keep) {
    applyMachine();
    if (P.base === 'bottom' && vase && TPL.plans.bottom.outline) alignToBottom(false);
  }
  if (REVIEW) closeReview();
  if (!opts.keep) { commit(); fitted = false; schedule(0); }
  renderTplInfo();
  if (opts.keep) return;
  if (P.base === 'bottom' && !vase) {
    showPrint();
    toast(`Šablon nije spiral vase (${m.summary.layers} ${slojeva(m.summary.layers)}). Izaberi do kog sloja zadržavaš dno ili „Samo start i kraj".`);
  } else toast(`Šablon učitan. Filament ${f.index + 1}: ${f.name}, ${fmt(f.flowMax, 0)} mm³/s.`);
}
// posle otkazivanja novi worker nema šablon: učitaj ga ponovo iz istog fajla
async function reopenTemplate() {
  const file = TPL.file;
  busy = true;
  showProg(0, 'Ponovo učitavam šablon', false);
  try { const m = await openInWorker(file, (f, msg) => showProg(f, 'Ponovo učitavam šablon: ' + msg, false)); TPL.plans = m.plans; TPL.segs = m.plans.segs; renderTplInfo(); }
  catch (err) { if (err.message !== 'cancel') { TPL = null; renderTplInfo(); schedule(0); toast('Šablon treba ponovo učitati.'); } }
  finally { busy = false; hideProg(); }
}
function cutValue() {
  if (P.base === 'own') return 'own';
  if (P.base === 'ring') return 'ring';
  if (P.stack) return 'stack';
  if (P.keepLayers > 0) return 'keep:' + P.keepLayers;
  return TPL && TPL.summary.spiralLayer >= 0 ? 'vase' : '';
}
function renderCut() {
  const box = $('#cutBox'), sel = $('#tplCut');
  box.hidden = !TPL;
  if (!TPL) return;
  const S = TPL.summary, b = TPL.plans.bottom, cur = cutValue(), opts = [];
  if (!cur) opts.push(['', 'Izaberi šta zadržavaš iz šablona…']);
  opts.push(['own', 'Samo start i kraj · Talas pravi dno'], ['ring', 'Samo start i kraj · bez dna']);
  if (S.spiralLayer >= 0) opts.push(['vase', 'Dno iz šablona, do početka spirale']);
  else for (const c of b.choices) opts.push(['keep:' + c.keep, `Zadrži ${c.keep} ${slojeva(c.keep)} dna, do ${fmt(c.z, 2)} mm`]);
  opts.push(['stack', `Ceo predmet iz šablona, zid od ${fmt(S.maxExtrZ, 2)} mm`]);
  if (P.keepLayers > 0 && !opts.some((o) => o[0] === cur)) opts.push([cur, `Zadrži ${P.keepLayers} ${slojeva(P.keepLayers)}`]);
  sel.innerHTML = opts.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('');
  sel.value = cur;
  const pl = curPlan();
  $('#cutMsg').textContent = pl ? (pl.errors.length ? pl.errors[0] : pl.keptMsg) : '';
  $('#cutMsg').className = 'mini' + (pl && pl.errors.length ? ' errt' : '');
}
$('#tplCut').addEventListener('change', (e) => job(async () => {
  const v = e.target.value, n = { keepLayers: 0, stack: false, base: 'bottom' };
  if (P.jointLock && v !== 'own') { toast(`Spoj „${P.jointName || 'bez naziva'}" je zaključan na sopstveno dno sa rupom. Otključaj ga u „Spoj i sklop".`); renderCut(); return; }
  if (v === 'own' || v === 'ring') n.base = v;
  else { n.stack = v === 'stack'; n.keepLayers = v.startsWith('keep:') ? +v.slice(5) : 0; }
  showProg(0.5, 'Plan dna', false);
  // novi plan pa tek onda parametri: proračun nikad ne vidi dno bez plana
  const m = await twCall({ type: 'plan', opts: { keepLayers: n.keepLayers, stack: n.stack } });
  snapshot();
  Object.assign(P, n);
  TPL.plans = m.plans; TPL.segs = m.plans.segs;
  if (P.base === 'bottom' && TPL.plans.bottom.outline) alignToBottom(false);
  else if (TPL.summary.mc.bedCx != null && P.base !== 'bottom') { P.cx = TPL.summary.mc.bedCx; P.cy = TPL.summary.mc.bedCy; }
  if (REVIEW) closeReview();
  commit(); renderTplInfo(); fitted = false; schedule(0);
}));
function renderTplInfo() {
  const box = $('#tplInfo');
  renderCut();
  const pl = curPlan();
  $('#align').hidden = !(pl && pl.outline && P.base === 'bottom' && !P.sample);
  $('#expFil').textContent = TPL ? `Export za filament ${TPL.summary.mc.filament.index + 1}: ${TPL.summary.mc.filament.name}` + (curRoll() ? ` · rolna ${curRoll().name}` : '') + ` · ${fmt(P.flowMax, 1)} mm³/s · ${fmt(P.density, 2)} g/cm³` : '';
  if (typeof renderFil === 'function') renderFil();
  if (!TPL) { box.innerHTML = ''; return; }
  const S = TPL.summary, c = S.cfg, mc = S.mc, f = mc.filament;
  const rows = [['Fajl', `${TPL.name} · ${fmt(S.size / 1e6, 1)} MB G-koda, ${S.lines.toLocaleString('sr-RS')} linija`],
    ['Štampač', c.printer_model || c.printer_settings_id || '–'],
    ['Filament', `${f.index + 1}${f.count > 1 ? ` od ${f.count}` : ''}: ${f.name}${f.type ? ` (${f.type})` : ''}`],
    ['Protok i gustina', `${fmt(f.flowMax, 1)} mm³/s · ${fmt(f.density, 2)} g/cm³`],
    ['Temperature', `dizna ${fmt(f.temp0, 0)}/${fmt(f.temp, 0)} °C · ploča ${fmt(f.bed0, 0)}/${fmt(f.bed, 0)} °C`],
    ['Ventilator u profilu', `ugašen ${fmt(f.fanOff, 0)} sl., ${fmt(f.fanMin, 0)}–${fmt(f.fanMax, 0)} %, sloj bar ${fmt(f.slowTime, 0)} s`],
    ['Mlaznica, sloj', `${fmt(mc.nozzle, 1)} mm · ${c.layer_height || '–'} mm`], ['Spiral vase', (S.spiralLayer >= 0 ? 'da' : `ne, ${S.layers} ${slojeva(S.layers)} do ${fmt(S.maxExtrZ, 2)} mm`) + (S.spiralBy === 'config' ? ' (iz profila)' : ' (iz putanje)')],
    ['Z: brzina, ubrzanje', `${fmt(mc.vzMax, 0)} mm/s · ${fmt(mc.accelZ, 0)} mm/s²`]];
  if (pl && pl.outline && P.base === 'bottom') rows.push(['Ivica dna', `Ø${fmt(2 * pl.outline.r, 2)} mm u ${fmt(pl.outline.cx, 1)} / ${fmt(pl.outline.cy, 1)}` + (pl.outline.circular ? '' : `, nije krug (±${fmt(pl.outline.rms, 1)} mm)`)]);
  if (TPL.last) rows.push(['Kraj, Z pomeren', `${TPL.last.shifted} komandi` + (TPL.last.examples.length ? `, npr. ${TPL.last.examples.slice(0, 2).map((e) => `${fmt(e[0], 1)}→${fmt(e[1], 1)}`).join(', ')}` : '')]);
  const msgs = pl ? [...pl.errors.slice(1).map((m) => ['err', m]), ...pl.warnings.map((m) => ['warn', m]), ...pl.notes.map((m) => ['', m])] : [];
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
// polje za šablon: u vodiču ostaje vodič, na poslednjem koraku; inače radni prostor Štampa
function showPrint() {
  $('#tplSec').open = true;
  if (guideOn()) { guideGo(GUIDE.length - 1); openSheet(); } else showWs('stampa', { open: true });
}
function flashTemplate() {
  showPrint();
  drop.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  drop.classList.remove('flash'); void drop.offsetWidth; drop.classList.add('flash');
  toast('Prvo učitaj šablon: isečen .gcode.3mf iz Bambu Studija.');
}
function planReady() {
  if (!TPL) { flashTemplate(); return false; }
  const pl = curPlan();
  if (pl.errors.length) { showPrint(); $('#tplCut').focus(); toast('Šablon: ' + pl.errors[0]); return false; }
  return true;
}

/* ---------- preuzimanje ---------- */
const inClaude = () => !!(window.claude && typeof window.claude.use === 'function');
async function saveFile(name, data) {
  if (inClaude()) {
    let dl = null;
    try { dl = await window.claude.use('downloads'); } catch (e) { dl = null; }
    if (!dl) { toast('Preuzimanje ovde nije dostupno. Otvori alat na luka5715.github.io/Talas-3D.'); return false; }
    let fname = name, bytes = data;
    if (!/\.(json|txt|zip|csv|md|png)$/i.test(name)) { bytes = NP.zipOne(name, data); fname = name.replace(/\.(gcode\.3mf|gcode|3mf)$/i, '') + '.zip'; }
    try { await dl.save({ filename: fname, data: new Blob([bytes]) }); toast(fname !== name ? `Sačuvano kao ${fname}. Raspakuj ga i dobićeš ${name}.` : `Sačuvano: ${fname}`); return true; }
    catch (err) {
      const code = err && err.code;
      toast(code === 'declined' ? 'Preuzimanje otkazano.' : code === 'rate_limited' ? 'Sačekaj trenutak pa probaj ponovo.' : code === 'host_unavailable' ? 'Ova aplikacija ne može da čuva fajlove. Otvori alat u pregledaču.' : 'Preuzimanje nije uspelo.');
      return false;
    }
  }
  const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
  toast(`Preuzeto: ${name}`);
  return true;
}
const PRE = 'Pre prve štampe pregledaj fajl i u Bambu Studiju: dno, prelaz na zid i podizanje glave na kraju. Prvi put budi pored štampača.';
const setNote = () => { $('#dlNote').textContent = (inClaude() ? 'U Claude prikazu fajl stiže kao .zip; raspakuj ga i dobićeš .gcode.3mf. ' : '') + PRE; };
setNote(); setTimeout(setNote, 1500);
const baseName = () => (TPL ? TPL.name.replace(/\.gcode\.3mf$|\.3mf$|\.gcode$/i, '') : 'talas') + '-talas';
function confirmDlg(title, items, yes) {
  return new Promise((res) => {
    $('#mTitle').textContent = title;
    $('#mBody').innerHTML = `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
    $('#mYes').textContent = yes || 'Ipak nastavi';
    const m = $('#modal');
    let fin = false;
    // Esc ili zatvaranje prozora znači „Odustani"
    const done = (v) => { if (fin) return; fin = true; m.removeEventListener('close', onClose); hideDlg(m); $('#mYes').onclick = $('#mNo').onclick = null; res(v); };
    const onClose = () => done(false);
    m.addEventListener('close', onClose);
    $('#mYes').onclick = () => done(true); $('#mNo').onclick = () => done(false);
    showDlg(m);
    // bezbedniji izbor je podrazumevan: Enter ne preuzima fajl sa problemom
    $('#mNo').focus();
  });
}
// rolna i šablon: ista provera pre svakog izvoza koji ide na štampač (pojedinačni, serija imena, probni prstenovi)
async function filamentOk(yes) {
  const fm = curRoll() ? filMatch() : null;
  if (!fm || fm.level !== 'err') return true;
  return confirmDlg('Šablon nije za ovu rolnu', fm.items.filter((q) => q.level === 'err').map((q) => q.text)
    .concat(['Bezbednije je da u Bambu Studiju iseciš model sa profilom rolne i učitaš taj šablon, ili da u „Filament i rolne" izabereš filament iz šablona.']), yes || 'Ipak preuzmi');
}
const plain = () => JSON.parse(JSON.stringify(P));

/* ---------- pregled celog G-koda pre preuzimanja (u workeru, sa napretkom) ---------- */
function startReview() {
  if (busy || !G) return;
  if (!planReady()) return;
  return job(async () => {
    showProg(0.01, 'Pravim ceo G-code', true);
    const thumb = view ? await view.capture(512, 512, 'design') : null;
    const m = await twCall({ type: 'export', p: plain(), view: true, force: true, thumb }, (f, msg) => showProg(f, msg, true));
    const r = m.r;
    TPL.last = r.info || null; renderTplInfo();
    REVIEW = { r, sim: r.sim };
    $('#prog').value = 1000;
    if (view) view.setGcode(r.sim);
    setMode('gcode');
    renderReview();
    showReview();
  });
}
// pregled je spreman: na telefonu se list sa podešavanjima zatvara (inače prekriva dugme za preuzimanje), pa skrol i fokus na naslov
function showReview() {
  closeSheet();
  requestAnimationFrame(() => {
    $('#review').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: mobile() ? 'start' : 'nearest' });
    $('#rvTitle').focus({ preventScroll: true });
  });
}
function fanText(log) {
  if (!log || !log.length) return '–';
  const t = ([no, , s]) => `${no}. sl. ${s ? Math.round(s / 2.55) + ' %' : 'ugašen'}`;
  if (log.length <= 8) return log.map(t).join(' · ');
  // šablon koji menja ventilator na svakom sloju: početak i sažetak umesto stotinu stavki
  const rest = log.slice(5), vals = rest.map((x) => Math.round(x[2] / 2.55)), lo = Math.min(...vals), hi = Math.max(...vals);
  return log.slice(0, 5).map(t).join(' · ') + ` · zatim još ${rest.length} promena, ${lo === hi ? lo + ' %' : `${lo}–${hi} %`}`;
}
function renderReview() {
  const r = REVIEW.r, s = r.sim.stats, info = r.info || {}, warns = (r.checks || []).filter((c) => c.level === 'warn');
  const bad = !r.ok;
  $('#review').hidden = false;
  $('#review').classList.toggle('bad', bad);
  const filBad = !!curRoll() && filMatch().level === 'err';
  $('#review').classList.toggle('bad', bad || filBad);
  $('#rvTitle').textContent = bad || filBad ? 'Pregled G-koda: ima problema' : warns.length ? 'Pregled G-koda: spremno, uz napomene' : 'Pregled G-koda: spremno';
  const f = TPL.summary.mc.filament, roll = curRoll(), fm = filMatch();
  const rows = [['Linija', s.lines.toLocaleString('sr-RS')], ['Ekstruzija / prazni hodovi', `${s.extr.toLocaleString('sr-RS')} / ${s.travel.toLocaleString('sr-RS')}`],
    ['Vreme štampe', hm((info.totalMin || r.sum.time / 60) * 60)], ['Filament', `${f.name} · ${fmt(f.flowMax, 1)} mm³/s · ${fmt(f.density, 2)} g/cm³`],
    ['Potrošnja', `${fmt(r.usedG || r.sum.mass, 0)} g, ${fmt(s.eTotal / 1000, 1)} m`], ['Šablon', r.plan ? r.plan.keptMsg : '–'],
    ['Ventilator', fanText(info.fanLog)], ['Najviši Z / Z na kraju', `${fmt(s.maxZ, 1)} / ${fmt(s.finalZ, 1)} mm`],
    ['Z pomeren u kraju', `${info.shifted || 0} komandi (G0–G3)` + (info.wipeSkipped ? `, brisanje šablona izbačeno` : '')], ['Slojeva', String(info.layers || '–')]];
  if (roll) rows.push(['Rolna', `${roll.name} · ${roll.profile}` + (roll.slot ? ` · ${slotLab(roll.slot)}, u šablonu filament ${f.index + 1}` : '')]);
  rows.push(['Provereni prazni hodovi', `${(s.checked || 0).toLocaleString('sr-RS')}, od prvog sloja do kraja; start i servis se samo prikazuju`]);
  if (s.stride0 > 1) rows.push(['Prikaz šablona', `svaki ${s.stride0}. pokret; provera je puna`]);
  $('#rvStats').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  const items = [];
  if (!s.headHits && !s.high) items.push(['ok', `Prazni hodovi od prvog sloja do kraja (${r.plan && r.plan.layersKept ? 'zadržani deo šablona, ' : ''}dolazak, prelaz sa dna na zid, parkiranje) ne prolaze kroz odštampano; provereno celom glavom: dizna, blok i ventilator.`]);
  for (const t of r.reasons) items.push(['err', t]);
  if (roll) for (const q of fm.items) if (q.level === 'err' || q.level === 'warn') items.push([q.level, `Filament: ${q.text}`]);
  for (const c of warns) items.push(['warn', `${c.title}: ${c.detail}`]);
  $('#rvList').innerHTML = items.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('');
  $('#rvSave').textContent = 'Preuzmi ' + (r.ext || '.gcode.3mf');
  syncExp();
}
function closeReview() {
  REVIEW = null;
  $('#review').hidden = true;
  if (viewMode === 'gcode') setMode(lastLook);
  syncExp();
}
// glavna akcija: „Pregled štampe" dok fajl nije napravljen, „Preuzmi .gcode.3mf" kad je pregled spreman
function syncExp() {
  const ready = !!REVIEW, ext = ready ? REVIEW.r.ext || '.gcode.3mf' : '';
  $('#expLong').textContent = ready ? 'Preuzmi ' + ext : 'Pregled štampe';
  $('#expShort').textContent = ready ? 'Preuzmi' : 'Pregled';
  $('#exp').title = ready ? 'Preuzmi fajl iz pregleda' : 'Sklopi ceo G-code, proveri ga i tek onda preuzmi';
  $('#exp').classList.toggle('ready', ready);
}
async function saveReviewed() {
  if (!REVIEW || busy) return;
  const r = REVIEW.r;
  if (!r.ok && !(await confirmDlg('G-code ima problema', r.reasons, 'Ipak preuzmi'))) return;
  if (!(await filamentOk('Ipak preuzmi'))) return;
  if (!r.bytes) { toast('Fajl nije napravljen.'); return; }
  await saveFile(baseName() + (P.sample ? '-uzorak' : '') + (r.ext || '.gcode.3mf'), r.bytes);
}
$('#exp').addEventListener('click', () => (REVIEW ? saveReviewed() : startReview()));
$('#exp2').addEventListener('click', startReview);
$('#rvSave').addEventListener('click', saveReviewed);
$('#rvBack').addEventListener('click', closeReview);
$('#expWall').addEventListener('click', () => G && saveFile(baseName() + '-putanja.gcode', new TextEncoder().encode(NP.bodyOnlyGcode(G, A))));
$('#expShape').addEventListener('click', () => job(async () => {
  showProg(0.3, 'Pravim 3MF oblik', false);
  const m = await workerOr({ type: 'mesh', p: plain() }, async () => ({ r: await NP.geometry3mf(plain(), ASSETS) }));
  await saveFile(baseName() + (P.sample ? '-uzorak' : '') + '-oblik.3mf', m.r.bytes);
  toast(`3MF oblik: ${m.r.tris.toLocaleString('sr-RS')} trouglova. U Bambu Studiju služi samo za proporcije, ne za štampu.`);
}));

/* ---------- serija porudžbina i probni prstenovi: svaka stavka prolazi proveru i simulaciju ---------- */
const TR = { š: 's', đ: 'dj', č: 'c', ć: 'c', ž: 'z', Š: 'S', Đ: 'Dj', Č: 'C', Ć: 'C', Ž: 'Z' };
const slug = (s) => (s.replace(/[šđčćžŠĐČĆŽ]/g, (c) => TR[c]).normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'ime');
function parseNames(txt) {
  const out = [];
  for (const line of txt.split(/\r?\n/)) {
    let v = line.split(/[;,\t]/)[0].trim().replace(/^"|"$/g, '').trim();
    if (!v || (!out.length && /^(ime|name|naziv)$/i.test(v))) continue;
    out.push(v.slice(0, 40));
  }
  return out;
}
$('#batchLoad').addEventListener('click', () => $('#batchFile').click());
$('#batchFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (f) { $('#batchNames').value = parseNames(await f.text()).join('\n'); updateBatchCount(); }
});
function updateBatchCount() { const n = parseNames($('#batchNames').value).length; $('#batchRun').textContent = n ? `Napravi seriju (${n})` : 'Napravi seriju'; }
$('#batchNames').addEventListener('input', updateBatchCount);
function renderReport(el, rep) {
  const okN = rep.filter((r) => r.ok).length;
  el.innerHTML = `<b>${okN} od ${rep.length} prošlo proveru i simulaciju${okN < rep.length ? '; u .zip idu samo one' : ''}.</b>` +
    `<ul class="msgs">${rep.map((r) => `<li class="${r.ok ? 'ok' : 'err'}">${esc(r.name)}: ${r.ok ? `${fmt(r.zMax, 1)} mm, ${hm(r.time)}, ${fmt(r.mass, 0)} g` : `${fmt(r.zMax, 1)} mm, ${esc(r.reasons.join(' · '))}`}</li>`).join('')}</ul>`;
}
async function runBatch(items, el, zipBase) {
  if (!(await filamentOk('Ipak napravi .zip')) || busy) return;
  return job(async () => {
    el.textContent = '';
    const thumb = view ? await view.capture(512, 512, 'design') : null;
    const m = await twCall({ type: 'batch', p: plain(), items, thumb }, (f, msg) => { showProg(f, msg, true); el.textContent = msg; });
    renderReport(el, m.report);
    if (m.zip) await saveFile(`${zipBase}-${m.report.filter((r) => r.ok).length}.zip`, m.zip);
    else toast('Nijedna stavka nije prošla proveru, .zip nije napravljen.');
  });
}
$('#batchRun').addEventListener('click', () => {
  if (busy || !planReady()) return;
  const names = parseNames($('#batchNames').value);
  if (!names.length) { toast('Upiši bar jedno ime, jedno po redu.'); return; }
  if (names.length > 40) { toast('Najviše 40 imena po seriji, zbog memorije pregledača.'); return; }
  const p = plain(), used = new Set();
  const items = names.map((nm) => {
    let base = slug(nm), k = 2;
    while (used.has(base)) base = `${slug(nm)}-${k++}`;
    used.add(base);
    return { name: nm, file: base, o: { text: nm }, mask: makeMask(Object.assign({}, p, { text: nm })) };
  });
  runBatch(items, $('#batchStatus'), 'serija');
});
// Non-planar: dugme za gotov način menja šaru i njene opcije (može da se vrati sa „Poništi")
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-npmode]');
  if (!b) return;
  const m = NP_MODES[+b.dataset.npmode];
  if (!m) return;
  snapshot();
  Object.assign(P, m.p(P));
  onParamChanged('*'); commit(); schedule(0);
  toast(`Način: ${m.name}. Podešavanja su u sekciji „Non-planar" i „Šara".`);
});
document.addEventListener('click', (e) => {
  if (e.target.id !== 'ringRun' || busy) return;
  if (!TPL) { flashTemplate(); return; }
  const items = [-0.2, 0, 0.2, 0.4].map((c) => ({ name: `zazor ${c > 0 ? '+' : c < 0 ? '−' : ''}${fmt(Math.abs(c), 1)} mm`, file: `prsten-zazor-${c < 0 ? 'm' : 'p'}${fmt(Math.abs(c), 1)}`, o: ringParams(P, c), mask: null }));
  runBatch(items, $('#ringStatus'), 'probni-prstenovi');
});

/* ---------- poređenje zidova, uzorak, STL original ---------- */
document.addEventListener('click', (e) => {
  if (e.target.id === 'cmpRun') {
    const z = P.dwZone > 0 ? P.dwZone : 15, p = plain();
    const variants = [{ label: 'Jedan zid', o: { doubleWall: false } }, { label: `Dupli do ${fmt(z, 0)} mm`, o: { doubleWall: true, dwZone: z } }, { label: 'Dupli ceo', o: { doubleWall: true, dwZone: 0 } }];
    const tb = $('#cmpT');
    tb.hidden = false; tb.innerHTML = '<tr><td>Računam…</td></tr>';
    workerOr({ type: 'cmp', p, variants }, () => ({ out: variants.map((v) => { const g = NP.generate(Object.assign({}, p, v.o), ASSETS), a = NP.analyze(g); return { label: v.label, time: a.time, mass: a.mass, wall: g.dw ? 2 * g.p.lineW * 0.96 : g.p.lineW }; }) }))
      .then((m) => { tb.innerHTML = '<tr><th>Zid</th><th>Vreme</th><th>Masa</th><th>Na spoju</th></tr>' + m.out.map((r) => `<tr><td>${esc(r.label)}</td><td>${hm(r.time)}</td><td>${fmt(r.mass, 0)} g</td><td>${fmt(r.wall, 2)} mm</td></tr>`).join(''); })
      .catch((err) => { tb.innerHTML = `<tr><td>${esc(err.message)}</td></tr>`; });
  }
  if (e.target.id === 'sampleBestBtn') { snapshot(); P.sampleZ = NP.sampleBest(P, ASSETS); commit(); schedule(0); }
});
$('#stlOv').addEventListener('change', () => { if (view) { view.setStl(); view.legend(); view.draw(); } });

/* ---------- preseti ---------- */
function userPresets() { return store.get(LS_U) || []; }
function fillPresets() {
  const u = userPresets();
  $('#preset').innerHTML = '<option value="">Preseti…</option><optgroup label="Ugrađeni">' + PRESETS.map((p, i) => `<option value="b${i}">${esc(p.name)}</option>`).join('') + '</optgroup>' +
    (u.length ? '<optgroup label="Moji">' + u.map((p, i) => `<option value="u${i}">${esc(p.name)}</option>`).join('') + '</optgroup>' : '');
  $('#preset').value = '';
  renderGallery();
}
function applyPreset(p) {
  snapshot();
  const keep = {};
  for (const k of MACHINE) keep[k] = P[k];
  if (TPL && (p.base || 'bottom') === 'bottom') for (const k of ['cx', 'cy', 'z0']) keep[k] = P[k];
  for (const k of COOL) keep[k] = P[k];
  if (P.jointLock) for (const k of NP.JOINT_KEYS.concat(['jointLock', 'jointName'])) keep[k] = P[k];
  keep.filId = P.filId; keep.filName = P.filName;
  if (TPL) { keep.keepLayers = P.keepLayers; keep.stack = P.stack; }
  P = sanitize(Object.assign({}, NP.DEFAULTS, { text: '', tex: P.tex }, p, keep));
  if (TPL) { if (P.base === 'bottom' && TPL.plans.bottom.outline) alignToBottom(false); renderTplInfo(); }
  onParamChanged('*');
  commit(); fitted = false; schedule(0);
}
$('#preset').addEventListener('change', (e) => {
  const v = e.target.value;
  if (v) applyPresetId(v);
  e.target.value = '';
});
$('#psave').addEventListener('click', () => {
  const name = $('#pname').value.trim() || `Preset ${userPresets().length + 1}`;
  const u = userPresets().filter((x) => x.name !== name);
  u.push({ name, p: JSON.parse(JSON.stringify(P)) });
  store.set(LS_U, u);
  fillPresets();
  $('#pname').value = '';
  toast(`Preset „${name}" sačuvan u ovom pregledaču.`);
});
$('#pexp').addEventListener('click', () => saveFile(baseName() + '.json', new TextEncoder().encode(JSON.stringify({ app: 'talas', v: 2, params: P }, null, 1))));
$('#pimp').addEventListener('click', () => $('#presetFile').click());
$('#presetFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    applyPreset(sanitize(Object.assign({}, NP.DEFAULTS, j && j.params ? j.params : j)));
    toast('Preset uvezen.');
  } catch (err) { toast('To nije ispravan preset (.json).'); }
});
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const el = document.activeElement;
  if (el && /INPUT|SELECT|TEXTAREA/.test(el.tagName) && el.type !== 'range') return;
  if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
});

let tt = 0;
function toast(msg) {
  const t = $('#toast'), host = openDlg() || document.body;
  if (t.parentElement !== host) host.appendChild(t);
  t.textContent = msg; t.hidden = false;
  clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 4200);
}

/* ---------- instalacija (PWA na GitHub Pages) ---------- */
if (location.hostname.endsWith('github.io') && 'serviceWorker' in navigator) {
  const l = document.createElement('link');
  l.rel = 'manifest'; l.href = 'manifest.webmanifest';
  document.head.appendChild(l);
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; $('#install').hidden = false; });
$('#install').addEventListener('click', async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => {}); installEvt = null; $('#install').hidden = true; });

/* ---------- start ---------- */
window.TALAS_DEBUG = () => ({ worker: !!worker, tplWorker: !!TW.w && !TW.local, P: JSON.parse(JSON.stringify(P)), checks: CH.map((c) => `${c.id}:${c.level}`), review: !!REVIEW, mode: viewMode, n: G ? G.x.length : 0,
  tpl: TPL ? { name: TPL.name, layers: TPL.summary.layers, filament: TPL.summary.mc.filament.name, kept: curPlan() && curPlan().keptMsg, segs: TPL.segs.length / 6 } : null,
  rev: REVIEW ? { ok: REVIEW.r.ok, reasons: REVIEW.r.reasons, stats: REVIEW.r.sim.stats, info: REVIEW.r.info } : null });
// pokretanje je na kraju studio.js
