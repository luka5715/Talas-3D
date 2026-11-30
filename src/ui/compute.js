/* UI: proračun u Web Workeru, reljef (tekst i slika), pokazatelji, provere, razmotan zid */
const WORKER_GLUE = `
const assets = {};
const bufs = (o, acc) => { if (!o || typeof o !== 'object') return acc; if (ArrayBuffer.isView(o)) { if (!acc.includes(o.buffer)) acc.push(o.buffer); return acc; } for (const k in o) bufs(o[k], acc); return acc; };
self.onmessage = (e) => {
  const m = e.data;
  try {
    if (m.type === 'asset') { if (m.value) assets[m.name] = m.value; else delete assets[m.name]; return; }
    if (m.type === 'stl') { const r = NP.stlRadialGrid(NP.parseSTL(new Uint8Array(m.buf))); self.postMessage({ type: 'stl', id: m.id, r }, r.contour ? [r.grid.buffer, r.contour.data.buffer] : [r.grid.buffer]); return; }
    if (m.type === 'gen') {
      const g = NP.generate(m.p, assets), a = NP.analyze(g), hc = NP.headCheck(g, 2500);
      const tr = bufs({ x: g.x, y: g.y, z: g.z, t: g.t, lay: g.lay, prev: g.prev, w: g.revWall, b: g.bottom, r: g.rel, me: g.me, d: g.drop, mw: g.mw, sw: g.w, rs: g.revStart, sg: g.seg, vq: g.vq, fq: g.fq }, []);
      bufs(a, tr);
      self.postMessage({ type: 'gen', id: m.id, g, a, hc }, tr);
      return;
    }
    if (m.type === 'cmp') {
      const out = m.variants.map((v) => {
        const g = NP.generate(Object.assign({}, m.p, v.o), assets), a = NP.analyze(g);
        return { label: v.label, time: a.time, mass: a.mass, wall: g.dw ? 2 * g.p.lineW * 0.96 : g.p.lineW, dwEnd: g.dwEnd };
      });
      self.postMessage({ type: 'cmp', id: m.id, out });
      return;
    }
    if (m.type === 'mesh') { NP.geometry3mf(m.p, assets).then((r) => self.postMessage({ type: 'mesh', id: m.id, r }, [r.bytes.buffer]), (err) => self.postMessage({ type: 'err', id: m.id, msg: String(err.message || err) })); return; }
    if (m.type === 'joint') { self.postMessage({ type: 'joint', id: m.id, j: NP.jointMeasure(m.p, assets, assets.base || null, { seat: m.seat }) }); return; }
    if (m.type === 'whatif') {
      const t0 = NP.analyze(NP.generate(m.p, assets)).time;
      const out = m.variants.map((v) => { const a = NP.analyze(NP.generate(Object.assign({}, m.p, v.o), assets)); return { label: v.label, time: a.time, d: a.time - t0, mass: a.mass }; });
      self.postMessage({ type: 'whatif', id: m.id, t0, out });
      return;
    }
    if (m.type === 'cmpver') {
      const ab = Object.assign({}, assets, m.assetsB || {});
      if (m.noStlB) delete ab.stl;
      if (m.noTexB) delete ab.tex;
      if (!m.textB) delete ab.mask;
      const ga = NP.generate(m.pa, assets), aa = NP.analyze(ga), gb = NP.generate(m.pb, ab), bb = NP.analyze(gb);
      // razlika = trenutni dizajn minus druga verzija (šta se promenilo u odnosu na nju)
      const diff = NP.diffVersions(m.pb, ab, m.pa, assets, { ta: bb.time, tb: aa.time, ma: bb.mass, mb: aa.mass });
      const delta = NP.pathDelta(ga, assets, m.pb, ab);
      for (let i = 0; i < delta.length; i++) delta[i] = -delta[i];
      const secB = NP.shadeSection(m.pb, ab, 0);
      self.postMessage({ type: 'cmpver', id: m.id, diff, delta, secB, n: ga.x.length }, [delta.buffer]);
      return;
    }
  } catch (err) { self.postMessage({ type: 'err', id: m.id, msg: String((err && err.message) || err) }); }
};`;

let worker = null, wid = 0;
const pending = new Map();
function startWorker() {
  try {
    const src = document.getElementById('core').textContent + '\n' + WORKER_GLUE;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    worker = new Worker(url);
    worker.onmessage = (e) => {
      const m = e.data, cb = pending.get(m.id);
      if (!cb) return;
      pending.delete(m.id);
      if (m.type === 'err') cb.reject(new Error(m.msg)); else cb.resolve(m);
    };
    worker.onerror = (e) => {
      e.preventDefault && e.preventDefault();
      worker = null;
      for (const [, cb] of pending) cb.reject(new Error('noworker'));
      pending.clear();
    };
    for (const k of Object.keys(ASSETS)) worker.postMessage({ type: 'asset', name: k, value: ASSETS[k] });
  } catch (e) { worker = null; }
}
function wcall(msg, transfer) {
  if (!worker) return Promise.reject(new Error('noworker'));
  const id = ++wid;
  msg.id = id;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); worker.postMessage(msg, transfer || []); });
}
async function computeAsync(p) {
  if (worker) {
    try { return await wcall({ type: 'gen', p }); }
    catch (e) { if (e.message !== 'noworker') throw e; }
  }
  const g = NP.generate(p, ASSETS), a = NP.analyze(g);
  return { g, a, hc: NP.headCheck(g, 2500) };
}
// pomoćni proračuni (poređenje zidova, 3MF oblik) u istom workeru, uz rezervu u glavnoj niti
async function workerOr(msg, local) {
  if (worker) {
    try { return await wcall(msg); }
    catch (e) { if (e.message !== 'noworker') throw e; }
  }
  return local();
}
async function stlAsync(buf) {
  if (worker) {
    try { return (await wcall({ type: 'stl', buf }, [buf])).r; }
    catch (e) { if (e.message !== 'noworker') throw e; }
  }
  return NP.stlRadialGrid(NP.parseSTL(new Uint8Array(buf)));
}
function setAsset(name, value) {
  if (value) ASSETS[name] = value; else delete ASSETS[name];
  if (worker) worker.postMessage({ type: 'asset', name, value: value || null });
  twAsset(name, value);
}

/* ---------- reljef: maska teksta i slika ---------- */
function boxBlur(src, w, h, r, passes) {
  let a = Float32Array.from(src), b = new Float32Array(a.length);
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += a[y * w + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[y * w + x] = acc / (2 * r + 1);
        acc += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = acc / (2 * r + 1);
        acc += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return Uint8Array.from(a, (v) => Math.round(v));
}
function makeMask(p) {
  if (!p.text) return null;
  const PX = 8, cap = 0.72, fontPx = Math.round((p.textSize / cap) * PX);
  const fam = p.textFont === 'serif' ? '"Source Serif 4", Georgia, serif' : 'Inter, Arial, sans-serif';
  const c = document.createElement('canvas'), x = c.getContext('2d');
  x.font = `700 ${fontPx}px ${fam}`;
  const tw = Math.ceil(x.measureText(p.text).width), pad = Math.round(3 * PX);
  c.width = Math.max(8, tw + 2 * pad); c.height = Math.round(fontPx * 1.45 + 2 * pad);
  const y = c.getContext('2d');
  y.fillStyle = '#000'; y.fillRect(0, 0, c.width, c.height);
  y.fillStyle = '#fff'; y.font = `700 ${fontPx}px ${fam}`; y.textAlign = 'center'; y.textBaseline = 'middle';
  y.fillText(p.text, c.width / 2, c.height / 2 + fontPx * 0.04);
  const img = y.getImageData(0, 0, c.width, c.height).data, raw = new Uint8Array(c.width * c.height);
  for (let i = 0; i < raw.length; i++) raw[i] = img[i * 4];
  const data = boxBlur(raw, c.width, c.height, Math.max(1, Math.round(0.45 * PX)), 3);
  return { key: NP.textKey(p), data, w: c.width, h: c.height, wmm: c.width / PX, hmm: c.height / PX };
}
let maskTimer = 0;
function refreshMask(now) {
  clearTimeout(maskTimer);
  const run = () => { setAsset('mask', P.text ? makeMask(P) : null); schedule(0); };
  if (now) run(); else maskTimer = setTimeout(run, 200);
}
async function loadTexture(file) {
  const bmp = await createImageBitmap(file);
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d'), s = Math.min(bmp.width, bmp.height);
  x.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data, g = new Uint8Array(S * S);
  for (let i = 0; i < g.length; i++) g[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
  return { data: boxBlur(g, S, S, 2, 2), w: S, h: S, name: file.name };
}

/* ---------- proračun ---------- */
let timer = 0, reqId = 0;
function schedule(ms) { clearTimeout(timer); timer = setTimeout(recompute, ms); }
async function recompute() {
  const my = ++reqId;
  $('#busy').hidden = false;
  let res;
  try { res = await computeAsync(JSON.parse(JSON.stringify(P))); }
  catch (err) { if (my === reqId) { $('#busy').hidden = true; toast('Greška u proračunu: ' + err.message); } return; }
  if (my !== reqId) return;
  $('#busy').hidden = true;
  G = res.g; A = res.a; HC = res.hc;
  const pl = curPlan();
  const tplState = pl ? { errors: pl.errors, warnings: pl.warnings, keptMsg: pl.keptMsg, footprint: NP.footprint(G, pl) } : null;
  CH = NP.checks(G, A, HC, tplState);
  const fc = filCheck();
  if (fc) CH.push(fc);
  renderKpis(); renderChecks(); drawUnroll(); syncCustom(); renderCool();
  afterRecompute();
  if (view) {
    view.setPath();
    if (!fitted) { view.fit(); fitted = true; }
    if (viewMode !== 'gcode') view.draw();
  }
  store.set(LS_P, P);
}
let fitted = false;

const hm = (sec) => { const m = Math.round(sec / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };
function renderKpis() {
  const slow = A.time0 > 0 ? Math.round((100 * (A.time - A.time0)) / A.time0) : 0;
  // dok oblikuješ lampu: vreme, masa i mere; podaci o putanji su u kartici Provere
  const k = [
    [hm(A.time), (G.bottom ? 'dno i zid' : 'zid') + (slow > 0 ? `, +${slow}% zbog limita` : '')],
    [`${fmt(A.mass, 0)} g`, `${fmt(A.filLen / 1000, 1)} m filamenta`],
    [`Ø ${fmt(2 * G.rOut, 0)} × ${fmt(A.zMax, 0)}`, 'mm · najširi deo × visina'],
  ];
  $('#kpis').innerHTML = k.map(([b, s], i) => `<div class="kpi"><b>${esc(b)}</b><span>${esc(s)}</span>${i === 0 ? '<button class="btn sm quiet" type="button" id="timeBtn">Šta mi troši vreme?</button>' : ''}</div>`).join('');
  const pp = P.pattern === 'none' ? 0 : 2 * (P.pattern === 'calib' ? P.calibStart + (P.calibBands - 1) * P.calibStep : P.amp);
  const m = G.mesh;
  $('#pathStats').innerHTML = m && m.kind === 'blobs'
    ? `Kapi: <b>${esc(String(m.nb))}</b> stubova na ${esc(fmt(m.spacing, 1))} mm · <b>${esc(String(A.nBlobs))}</b> kapi po ${esc(fmt(m.vol, 1))} mm³ · kapi traju <b>${esc(hm(A.blobT))}</b> · visina <b>${esc(fmt(A.zMax, 1))} mm</b>`
    : G.solid
    ? `Pun predmet: <b>${esc(String(G.solid.layers))}</b> slojeva · ${esc(String(G.solid.perims))} perim. · ispuna <b>${esc(fmt(G.solid.dens, 0))}%</b> · ${esc(String(G.solid.top))} kore` + (G.solid.A0 > 0.02 ? ` · vrh talasast ±${esc(fmt(G.solid.A0, 2))} mm` : '') + ` · visina <b>${esc(fmt(A.zMax, 1))} mm</b>`
    : m && m.kind === 'curls'
    ? `Kovrdže: <b>${esc(fmt(G.loops, 0))}</b> slojeva · <b>${esc(String(m.cells))}</b> po krugu · širina <b>${esc(fmt(2 * m.A, 1))} mm</b> na ${esc(fmt(m.cellW, 2))} mm · visina <b>${esc(fmt(A.zMax, 1))} mm</b>`
    : m && m.kind === 'ribs'
    ? `Pruge: <b>${esc(String(m.stripes))}</b> od ${esc(String(m.layers))} sl. · talas <b>${esc(fmt(2 * m.A, 1))} mm</b> kroz ${esc(String(m.grow))} sl. · otvor ${esc(fmt(m.cellW, 1))} × ${esc(fmt(2 * m.A, 1))} mm · visina <b>${esc(fmt(A.zMax, 1))} mm</b>`
    : m && m.kind === 'radial'
    ? `Radijalna mreža: <b>${esc(fmt(G.loops, 0))}</b> slojeva · ±<b>${esc(fmt(m.A, 2))} mm</b> napolje i unutra · most do <b>${esc(fmt(m.bridge, 1))} mm</b>` + (m.layers > 1 ? ` · ljuske od ${m.layers} sl.` : '') + ` · visina <b>${esc(fmt(A.zMax, 1))} mm</b>`
    : m
    ? `Mreža: <b>${esc(fmt(G.loops, 0))}</b> krugova spirale · okce <b>${esc(fmt(m.cellW, 1))} × ${esc(fmt(m.holeH, 1))} mm</b> · nagib niti do <b>${esc(fmt(A.maxSlope, 0))}°</b>` +
      (A.nDrops ? ` · <b>${esc(String(A.nDrops))}</b> kapi` : '') + (m.layers > 1 ? ` · red od ${m.layers} sl.` : '') + ` · visina <b>${esc(fmt(A.zMax, 1))} mm</b>`
    : `Putanja: <b>${esc(fmt(G.loops, 0))}</b> ${G.dw ? 'slojeva, dupli zid' : 'krugova spirale'} · najveći nagib <b>${esc(fmt(A.maxSlope, 1))}°</b> · vrh–dolina <b>${esc(fmt(pp, 2))} mm</b> · visina <b>${esc(fmt(A.zMax, 1))} mm</b>` +
      (G.roof ? ` · krov ${esc(String(G.roof.revs))} krugova` : '') + (G.open ? ` · prorez ${esc(fmt(G.open.mm, 0))} mm` : '');
}
// raspored ventilatora po slojevima (kao što će biti u G-kodu) i usporavanje kratkih slojeva
function renderCool() {
  const info = $('#coolInfo'), tb = $('#coolT');
  if (!info || !G || !A) return;
  const pl = curPlan(), base = pl && P.base === 'bottom' && !P.sample ? pl.layersKept : 0;
  const runs = NP.fanSchedule(G, A, base);
  tb.innerHTML = '<tr><th>Slojevi</th><th>Visina</th><th>Ventilator</th></tr>' +
    runs.map((r) => `<tr><td>${r.from === r.to ? r.from : `${r.from}–${r.to}`}</td><td>${r.from === r.to ? fmt(r.z0, r.z0 < 10 ? 2 : 1) : `${fmt(r.z0, r.z0 < 10 ? 2 : 1)}–${fmt(r.z1, r.z1 < 10 ? 2 : 1)}`} mm</td><td>${r.fan ? r.fan + ' %' : 'ugašen'}</td></tr>`).join('');
  const f = TPL && TPL.summary.mc.filament;
  info.textContent = (f ? `Filament ${f.index + 1}: ${f.name}. ` : 'Bez šablona: podrazumevano hlađenje. ') +
    (P.slowOn ? (A.nSlow ? `${A.nSlow} slojeva kraćih od ${fmt(P.minLayerTime, 0)} s usporeno, najsporije ${fmt(A.vSlowest, 0)} mm/s.` : `Svi slojevi traju bar ${fmt(P.minLayerTime, 0)} s.`) : 'Kratki slojevi se ne usporavaju.') +
    (base ? ` Prvih ${base} slojeva je iz šablona, sa njegovim hlađenjem.` : '');
}
const LVL = { ok: 'U redu', info: 'Info', warn: 'Pažnja', err: 'Greška' };
// provere: problem ima dugme za mesto u pregledu i predloge ispravke (probno, sa Zadrži/Vrati)
let FIXES = [];
function renderChecks() {
  FIXES = CH.map((c) => (G && A && HC && c.level !== 'ok' ? NP.fixFor(c, G, A, HC) : []));
  $('#checks').innerHTML = CH.map((c, k) => {
    const where = c.level !== 'ok' && c.i != null ? `<button class="btn sm quiet" type="button" data-show="${k}">Prikaži mesto</button>` : '';
    const fx = FIXES[k].map((f, j) => `<button class="btn sm" type="button" data-fix="${k}:${j}">Probaj: ${esc(f.label)}</button>`).join('');
    return `<li><span class="lvl ${c.level}">${LVL[c.level]}</span><div><b>${esc(c.title)}</b><p>${esc(c.detail)}</p>${where || fx ? `<div class="fixes">${where}${fx}</div>` : ''}</div></li>`;
  }).join('');
  renderStatus();
}

const unrollSvg = $('#unrollSvg');
// kapi: pogled sa strane na deo obima (stubovi kapi i niti između njih), na sredini visine
function drawUnrollBlobs(W, H) {
  const m = G.mesh, RS = G.revStart, R0 = 2 * Math.PI * Math.max(10, G.rOut), span = Math.min(R0, 8 * m.spacing);
  const zMid = G.z0 + (A.zMax - G.z0) * 0.5, pts = [];
  let r0 = 0;
  for (let r = 0; r < RS.length; r++) if (G.z[RS[r]] <= zMid) r0 = r;
  for (let r = Math.max(0, r0 - 4); r < Math.min(RS.length, r0 + 4); r++) {
    const a = RS[r], b = r + 1 < RS.length ? RS[r + 1] : G.x.length;
    for (let i = a; i < b; i++) { const th = Math.atan2(G.y[i] - P.cy, G.x[i] - P.cx), sc = (((th / (2 * Math.PI)) % 1) + 1) % 1 * R0; pts.push([sc, G.z[i], G.drop[i] > 0 ? G.drop[i] : 0, i]); }
  }
  const sel = pts.filter((q) => q[0] <= span);
  if (!sel.length) { unrollSvg.innerHTML = ''; return; }
  let z0 = Infinity, z1 = -Infinity;
  for (const q of sel) { if (q[1] < z0) z0 = q[1]; if (q[1] > z1) z1 = q[1]; }
  const pad = { l: 38, r: 10, t: 12, b: 24 }, zr = Math.max(1, z1 - z0), kx = (W - pad.l - pad.r) / span, ky = (H - pad.t - pad.b) / zr, k = Math.min(kx, ky);
  const X = (v) => pad.l + v * k, Y = (v) => H - pad.b - (v - z0) * k;
  let out = '';
  for (let i = 1; i < sel.length; i++) if (sel[i][3] === sel[i - 1][3] + 1 && sel[i][0] >= sel[i - 1][0] - 0.5) out += `<line x1="${X(sel[i - 1][0]).toFixed(1)}" y1="${Y(sel[i - 1][1]).toFixed(1)}" x2="${X(sel[i][0]).toFixed(1)}" y2="${Y(sel[i][1]).toFixed(1)}" stroke="var(--slate)" stroke-opacity="0.5" stroke-width="0.8"/>`;
  for (const q of sel) if (q[2] > 0) out += `<circle cx="${X(q[0]).toFixed(1)}" cy="${Y(q[1] - 0.35 * m.d).toFixed(1)}" r="${Math.max(1.5, (k * m.d) / 2).toFixed(1)}" fill="var(--slate)" fill-opacity="0.75"/>`;
  unrollSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  unrollSvg.innerHTML = out;
  $('#unrollCap').textContent = `Deo obima sa strane na sredini visine: stubovi kapi (oko Ø${fmt(m.d, 1)} mm, razmak ${fmt(m.spacing, 1)} mm) i tanke niti skokova. Dužina po obimu i Z u istoj razmeri.`;
}
// radijalna mreža: pomeraj od zida za nekoliko susednih slojeva (seku se u čvorovima)
function drawUnrollRadial(W, H) {
  const n = G.n, m = G.mesh, nr = Math.floor((G.x.length - G.pre) / n), L0 = Math.max(0, (nr >> 1) - 2), rows = m.kind === 'curls' ? 2 : Math.min(4, Math.max(2, 2 * (m.layers + (m.plain || 0)))), span = Math.min(n, Math.ceil(((m.kind === 'curls' ? 6 : 3) * n) / (m.cells + 0.5)));
  const base = G.pre + L0 * n;
  if (base + rows * n + span >= G.x.length) { unrollSvg.innerHTML = ''; return; }
  const off = (i) => Math.hypot(G.x[i] - P.cx, G.y[i] - P.cy);
  let r0 = Infinity, r1 = -Infinity;
  const s = [0], curls = m.kind === 'curls';
  if (curls) {
    // kovrdže: pogled odozgo, položaj po obimu (ugao × poluprečnik) i pomeraj od zida
    const a0 = Math.atan2(G.y[base] - P.cy, G.x[base] - P.cx), R = Math.max(1, off(base));
    for (let k = 1; k < span; k++) { let da = Math.atan2(G.y[base + k] - P.cy, G.x[base + k] - P.cx) - a0; while (da < -0.5) da += 2 * Math.PI; s.push(da * R); }
  } else
  for (let k = 1; k < span; k++) s.push(s[k - 1] + Math.hypot(G.x[base + k] - G.x[base + k - 1], G.y[base + k] - G.y[base + k - 1]));
  // pomeraj = poluprečnik minus srednji poluprečnik istog ugla u ovim slojevima
  const mean = new Float64Array(span);
  for (let k = 0; k < span; k++) { let a = 0; for (let r = 0; r < rows; r++) a += off(base + r * n + k); mean[k] = a / rows; }
  if (curls) { let mn = Infinity; for (let r = 0; r < rows; r++) for (let k = 0; k < span; k++) mn = Math.min(mn, off(base + r * n + k)); mean.fill(P.curlIn ? mn + 2 * m.A : mn); }
  for (let r = 0; r < rows; r++) for (let k = 0; k < span; k++) { const v = off(base + r * n + k) - mean[k]; if (v < r0) r0 = v; if (v > r1) r1 = v; }
  const pad = { l: 38, r: 10, t: 10, b: 24 }, sMax = Math.max(...s) || 1, rr = Math.max(r1 - r0, 0.5);
  const X = (v) => pad.l + ((W - pad.l - pad.r) * v) / sMax, Y = (v) => H - pad.b - ((H - pad.t - pad.b) * (v - r0)) / rr;
  let out = '';
  for (let i = 0; i <= 2; i++) { const v = r0 + (rr * i) / 2, y = Y(v); out += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${v.toFixed(1)}</text>`; }
  for (let r = 0; r < rows; r++) {
    let d = '';
    for (let k = 0; k < span; k++) d += (k ? 'L' : 'M') + X(s[k]).toFixed(1) + ' ' + Y(off(base + r * n + k) - mean[k]).toFixed(1);
    out += `<path d="${d}" fill="none" stroke="var(--slate)" stroke-opacity="${0.45 + (0.55 * r) / rows}" stroke-width="1.6"/>`;
  }
  unrollSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  unrollSvg.innerHTML = out;
  $('#unrollCap').textContent = curls ? `Dva susedna sloja odozgo, razmotano: petlje širine ${fmt(2 * m.A, 1)} mm na svakih ${fmt(m.cellW, 2)} mm. Gde linija pređe preko sebe, materijal se sabira.`
    : `${rows} susedna sloja odozgo, razmotano: pomeraj napolje (gore) i unutra; gde se linije seku, slojevi se dodiruju. Most između čvorova ≈ ${fmt(m.bridge, 1)} mm.`;
}
function drawUnroll() {
  if (!G) return;
  const W = unrollSvg.clientWidth, H = unrollSvg.clientHeight;
  if (!W || !H) return;
  if (G.mesh && G.mesh.kind === 'blobs') return drawUnrollBlobs(W, H);
  if (G.mesh && (G.mesh.kind === 'radial' || G.mesh.kind === 'curls')) return drawUnrollRadial(W, H);
  const N = Math.max(1, Math.round(P.nWaves)), n = G.n;
  const span = ['none', 'noise'].includes(P.pattern) ? Math.ceil(n / 4) : Math.min(n, Math.ceil((3 * n) / (G.mesh ? N + 0.5 : N)));
  const zMid = G.z0 + (G.zTop - G.z0) * 0.5;
  // mreža: redovi nisu na razmaku sloja, pa se uzima srednji krug spirale
  let L0;
  if (G.mesh) {
    // mreža: redovi nisu na razmaku sloja; uzmi sredinu dela gde je mreža potpuno otvorena
    const full = [], nr = Math.floor((G.x.length - G.pre) / n);
    for (let r = 0; r < nr; r++) if (G.me[G.pre + r * n] >= 0.98 * G.mesh.eMax) full.push(r);
    L0 = Math.max(0, (full.length ? full[full.length >> 1] : nr >> 1) - (G.mesh.kind === 'ribs' ? 4 : 3));
  } else L0 = Math.max(0, Math.floor(((zMid - G.z0) / P.layer) * G.rpl) - 4);
  const rows = G.mesh ? 6 : 8, base = G.pre + L0 * n;
  if (base + rows * n + span >= G.x.length) { unrollSvg.innerHTML = ''; return; }
  const s = [0];
  for (let k = 1; k < span; k++) s.push(s[k - 1] + Math.hypot(G.x[base + k] - G.x[base + k - 1], G.y[base + k] - G.y[base + k - 1]));
  let z0 = Infinity, z1 = -Infinity;
  for (let r = 0; r < rows; r++) for (let k = 0; k < span; k++) { const v = G.z[base + r * n + k]; if (v < z0) z0 = v; if (v > z1) z1 = v; }
  const pad = { l: 38, r: 10, t: 10, b: 24 }, sMax = s[span - 1] || 1, zr = Math.max(z1 - z0, 0.5);
  const X = (v) => pad.l + ((W - pad.l - pad.r) * v) / sMax, Y = (v) => H - pad.b - ((H - pad.t - pad.b) * (v - z0)) / zr;
  let out = '';
  for (let i = 0; i <= 3; i++) {
    const v = z0 + (zr * i) / 3, y = Y(v);
    out += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pad.l - 6}" y="${y + 4}" text-anchor="end" font-size="11" fill="var(--mut)">${(v - z0).toFixed(1)}</text>`;
  }
  const stepS = sMax > 60 ? 20 : sMax > 24 ? 10 : 5;
  if (W >= 420) for (let v = 0; v <= sMax; v += stepS) out += `<text x="${X(v)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${v}</text>`;
  for (let r = 0; r < rows; r++) {
    let d = '';
    for (let k = 0; k < span; k++) d += (k ? 'L' : 'M') + X(s[k]).toFixed(1) + ' ' + Y(G.z[base + r * n + k]).toFixed(1);
    out += `<path d="${d}" fill="none" stroke="var(--slate)" stroke-opacity="${0.45 + (0.55 * r) / rows}" stroke-width="1.6"/>`;
  }
  unrollSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  unrollSvg.innerHTML = out;
  $('#unrollCap').textContent = G.mesh && G.mesh.kind === 'ribs'
    ? `${rows} susednih krugova oko prelaza iz pruge u prugu: talas raste naviše, a ravna linija sledeće pruge leži na vrhovima i premošćava doline (${fmt(G.mesh.cellW, 1)} mm). Z i dužina po obimu u mm.`
    : G.mesh
    ? `${rows} susednih redova mreže na sredini visine: svaki red sedne na vrhove prethodnog u čvoru. Okce ≈ ${fmt(sMax / 3, 1)} mm. Z i dužina po obimu u mm.`
    : ['none', 'noise'].includes(P.pattern)
    ? `${rows} susednih krugova na sredini visine. Z i dužina po obimu u mm.`
    : `${rows} susednih krugova na sredini visine. Talasna dužina ≈ ${fmt(sMax / 3, 1)} mm. Z i dužina po obimu u mm.`;
}
new ResizeObserver(() => drawUnroll()).observe($('#unroll'));
