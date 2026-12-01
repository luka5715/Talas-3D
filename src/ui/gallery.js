/* UI: galerija preseta — mala slika lampe iz istog ugla, naziv i mere (Ø × visina).
   Isti spisak i ista primena kao meni „Preseti" gore i pretraga (Ctrl+K). */
const TAU2 = Math.PI * 2;
function presetItems() {
  return userPresets().map((x, i) => ({ id: 'u' + i, name: x.name, p: x.p, user: true }))
    .concat(PRESETS.map((x, i) => ({ id: 'b' + i, name: x.name, p: x.p, user: false })));
}
function applyPresetId(id) {
  const it = presetItems().find((x) => x.id === id);
  if (!it || !it.p) return false;
  applyPreset(it.p);
  return true;
}

// slika: pun oblik (presek, rebra, profil) osenčen iz ugla odozgo, preko njega slojevi sa talasom po Z (malo naglašenim da se vidi i u maloj slici)
const GAL = { cache: new Map(), queue: [], running: false, seen: false };
const THUMB_W = 200, THUMB_H = 240;
function thumbParams(p) { return sanitize(Object.assign({}, NP.DEFAULTS, { text: '', tex: 'none' }, p, { sample: false })); }
// otvorena mreža: prava putanja (ređe tačke), zadnja strana bleda, prednja tamna, kapi kao tačke
function drawMeshThumb(cv, p) {
  const g = NP.generate(Object.assign({}, p, { seg: 2.4 }), {}), N = g.x.length, ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, THUMB_W, THUMB_H);
  let zMax = 0;
  for (let i = 0; i < N; i++) if (g.z[i] > zMax) zMax = g.z[i];
  const rMax = g.rOut, al = 0.32, ca = Math.cos(al), sa = Math.sin(al), psi = 0.5, cp = Math.cos(psi), sp = Math.sin(psi), pad = 12;
  const s = Math.min((THUMB_W - 2 * pad) / (2 * rMax), (THUMB_H - 2 * pad) / (zMax * ca + 2 * rMax * sa));
  const cx = THUMB_W / 2, cy = THUMB_H / 2 + (s * zMax * ca) / 2;
  const proj = (i) => { const x = g.x[i] - p.cx, y = g.y[i] - p.cy, xr = x * cp - y * sp, yr = x * sp + y * cp; return [cx + s * xr, cy - s * (g.z[i] * ca + yr * sa), yr < 0]; };
  // radijalna mreža: crta se par susednih slojeva na svakih nekoliko, da se vide preseci; kapi: niti su bleđe
  const rad = g.mesh && g.mesh.kind === 'radial', blob = g.mesh && g.mesh.kind === 'blobs', stride = rad ? Math.max(3, Math.round(2.2 / p.layer)) : 1;
  const skip = (i) => rad && i >= g.pre && Math.floor(g.lay[i] + 1e-6) % stride > 1;
  for (const front of [false, true]) {
    ctx.strokeStyle = blob ? (front ? 'rgba(78,58,40,0.35)' : 'rgba(78,58,40,0.12)') : front ? 'rgba(78,58,40,0.9)' : 'rgba(78,58,40,0.3)'; ctx.lineWidth = front ? 1.15 : 0.9;
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i < N; i++) {
      const q = proj(i);
      if (q[2] !== front || skip(i)) { pen = false; continue; }
      if (pen) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); pen = true; }
    }
    ctx.stroke();
    if (g.drop) {
      ctx.fillStyle = front ? 'rgb(120,62,38)' : 'rgba(120,62,38,0.35)';
      for (let i = 0; i < N; i++) if (g.drop[i] > 0) { const q = proj(i); if (q[2] !== front) continue; ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.3, s * Math.cbrt((3 * g.drop[i]) / (4 * Math.PI))), 0, TAU2); ctx.fill(); }
    }
  }
  return { D: 2 * rMax, H: zMax };
}
function drawThumb(cv, pIn) {
  if (['mesh', 'radial', 'blobs'].includes(pIn.pattern)) return drawMeshThumb(cv, NP.withDefaults(pIn));
  const p = NP.withDefaults(pIn), z0 = NP.designZ0(p), zTop = Math.max(z0 + 1, p.H);
  const S = NP.makeShape(p, {}, z0, zTop), nc = p.pattern === 'noise' ? NP.noiseComps(p) : null, w = p.lineW, mk = NP.maskFn(p, {}, z0, zTop), RT = NP.rimTopFn(p, S, z0, zTop);
  // kos ili talasast rub: z se spušta u zoni pri vrhu
  const zRim = (th, z) => (RT ? z + RT.dh(th) * Math.max(0, Math.min(1, (z - RT.zs) / RT.zt)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, (z - RT.zs) / RT.zt))) : z);
  const NZ = 36, NA = 96, R = new Float32Array((NZ + 1) * NA);
  let rMax = 1;
  for (let k = 0; k <= NZ; k++) {
    const z = Math.max(0.01, (zTop * k) / NZ);
    for (let j = 0; j < NA; j++) { const rr = Math.max(1, S.rc((TAU2 * j) / NA, z) + w / 2); R[k * NA + j] = rr; if (rr > rMax) rMax = rr; }
  }
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, THUMB_W, THUMB_H);
  const al = 0.32, ca = Math.cos(al), sa = Math.sin(al), psi = 0.5, cp = Math.cos(psi), sp = Math.sin(psi);
  const amp = p.pattern === 'none' ? 0 : Math.max(0.2, p.pattern === 'calib' ? p.calibStart + (p.calibBands - 1) * p.calibStep : p.amp);
  const hTot = zTop * ca + 2 * rMax * sa + 2 * amp, pad = 12;
  const s = Math.min((THUMB_W - 2 * pad) / (2 * rMax), (THUMB_H - 2 * pad) / hTot);
  const cx = THUMB_W / 2, cy = THUMB_H / 2 + (s * zTop * ca) / 2;
  // tačka sveta -> [x ekrana, y ekrana, dubina]; kamera gleda niz +y' i malo odozgo
  const proj = (x, y, z) => { const xr = x * cp - y * sp, yr = x * sp + y * cp; return [cx + s * xr, cy - s * (z * ca + yr * sa), yr * ca - z * sa]; };
  const pt = (k, j) => { const th = (TAU2 * (j % NA)) / NA, r = R[k * NA + (j % NA)], z = zRim(th, (zTop * k) / NZ); return [r * Math.cos(th), r * Math.sin(th), z]; };
  const V = [0, -ca, sa], L = (() => { const l = [-0.5, -0.7, 0.55], n = Math.hypot(...l); return l.map((v) => v / n); })();
  const quads = [];
  for (let k = 0; k < NZ; k++) for (let j = 0; j < NA; j++) {
    const a = pt(k, j), b = pt(k, j + 1), c = pt(k + 1, j + 1), d = pt(k + 1, j);
    // normala u koordinatama kamere (posle okreta oko z)
    const rot = (q) => [q[0] * cp - q[1] * sp, q[0] * sp + q[1] * cp, q[2]];
    const A = rot(a), B = rot(b), D = rot(d), C = rot(c);
    const u = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], v = [D[0] - B[0], D[1] - B[1], D[2] - B[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const nl = Math.hypot(...n) || 1; n = n.map((x) => x / nl);
    const mx = (A[0] + C[0]) / 2, my = (A[1] + C[1]) / 2;
    if (n[0] * mx + n[1] * my < 0) n = n.map((x) => -x);   // spolja
    const face = n[0] * V[0] + n[1] * V[1] + n[2] * V[2];
    const pa = proj(...a), pb = proj(...b), pc = proj(...c), pd = proj(...d);
    quads.push({ pts: [pa, pb, pc, pd], depth: (pa[2] + pb[2] + pc[2] + pd[2]) / 4, n, out: face > 0 });
  }
  quads.sort((q1, q2) => q2.depth - q1.depth);
  // dno (ako postoji) se vidi kroz gornji otvor
  if (p.base !== 'ring') {
    ctx.beginPath();
    for (let j = 0; j <= NA; j++) { const q = proj(...pt(0, j)); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    ctx.fillStyle = 'rgb(196,184,166)'; ctx.fill();
  }
  for (const q of quads) {
    const nn = q.out ? q.n : q.n.map((x) => -x), dif = Math.max(0, nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2]);
    const t = q.out ? 0.58 + 0.42 * dif : 0.5 + 0.28 * dif;
    const col = q.out ? [244, 236, 224] : [226, 210, 186];
    const f = `rgb(${Math.round(col[0] * t)},${Math.round(col[1] * t)},${Math.round(col[2] * t)})`;
    ctx.beginPath(); ctx.moveTo(q.pts[0][0], q.pts[0][1]);
    for (let i = 1; i < 4; i++) ctx.lineTo(q.pts[i][0], q.pts[i][1]);
    ctx.closePath(); ctx.fillStyle = f; ctx.fill(); ctx.strokeStyle = f; ctx.lineWidth = 0.7; ctx.stroke();
  }
  // slojevi sa talasom po Z, samo na prednjoj strani
  const NL = 26, gap = zTop / (NL + 1), X = amp > 0 ? (0.55 * gap) / Math.max(0.6, amp) * Math.min(2.2, amp / 0.6) : 0;
  ctx.lineWidth = 1.1; ctx.strokeStyle = 'rgba(70,55,40,0.28)';
  const NS = 192;
  for (let m = 1; m <= NL; m++) {
    const zb = gap * m;
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= NS; i++) {
      const th = (TAU2 * i) / NS, front = Math.sin(th + psi) < -0.04;
      if (!front) { pen = false; continue; }
      const r = S.rc(th, zb) + w / 2, dz = X ? X * NP.zOffset(p, th, zb, z0, zTop, nc, mk) : 0, zr = zRim(th, zb);
      if (RT && zr + dz > zRim(th, zTop)) { pen = false; continue; }
      const q = proj(r * Math.cos(th), r * Math.sin(th), Math.min(zTop, Math.max(0, zr + dz)));
      if (pen) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); pen = true; }
    }
    ctx.stroke();
  }
  // gornji rub
  ctx.beginPath();
  for (let j = 0; j <= NA; j++) { const q = proj(...pt(NZ, j)); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
  ctx.strokeStyle = 'rgba(70,55,40,0.35)'; ctx.lineWidth = 1.2; ctx.stroke();
  return { D: 2 * rMax, H: zTop };
}
function thumbKey(p) { return JSON.stringify(p); }
function pumpThumbs() {
  if (GAL.running) return;
  const next = GAL.queue.shift();
  if (!next) return;
  GAL.running = true;
  const run = () => {
    try {
      const r = drawThumb(next.cv, next.q);
      GAL.cache.set(next.key, { cv: next.cv, r });
      if (next.cv.isConnected && next.card) next.card.querySelector('span').textContent = `Ø ${Math.round(r.D)} × ${Math.round(next.q.H)} mm`;
    } catch (e) { /* slika nije obavezna */ }
    GAL.running = false;
    pumpThumbs();
  };
  if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 400 }); else setTimeout(run, 16);
}
// polazni dizajni u prvom koraku vodiča: nekoliko ugrađenih preseta koji pokrivaju glavne vrste (isti crtež kao u galeriji)
const START = ['Abažur – talasi', 'Abažur – kupola sa bajonetom', 'Vaza – twist', 'Organski šum', 'Riblja kost', 'Abažur – otvorena mreža', 'Abažur – ljuske', 'Test prsten 30 mm'];
function renderStart() {
  const box = $('#gstartGal');
  if (!box) return;
  if (!box.childElementCount) {
    for (const name of START) {
      const it = presetItems().find((x) => !x.user && x.name === name);
      if (!it) continue;
      const q = thumbParams(it.p), key = 's:' + thumbKey(q), el = document.createElement('div');
      el.className = 'pcard';
      el.innerHTML = `<button class="pmain" type="button" data-pid="${it.id}" title="${esc(`Kreni od „${it.name}"`)}"><b>${esc(it.name)}</b><span>${Math.round(q.H)} mm visine</span></button>`;
      const cv = document.createElement('canvas');
      cv.width = THUMB_W; cv.height = THUMB_H; cv.setAttribute('aria-hidden', 'true');
      el.querySelector('.pmain').insertBefore(cv, el.querySelector('.pmain').firstChild);
      GAL.queue.push({ cv, q, key, card: el, start: true });
      box.appendChild(el);
    }
  }
  pumpThumbs();
}
$('#gstartGal').addEventListener('click', (e) => {
  const b = e.target.closest('[data-pid]');
  if (!b) return;
  // stanje vodiča ostaje: preset menja samo dizajn
  applyPresetId(b.dataset.pid);
  $('#gstartGal').querySelectorAll('.pcard').forEach((c) => c.classList.toggle('on', c.contains(b)));
});
function renderGallery() {
  const box = $('#pgal');
  if (!box) return;
  const items = presetItems(), mine = items.filter((x) => x.user), built = items.filter((x) => !x.user);
  GAL.queue = GAL.queue.filter((q) => q.start);
  const card = (it) => {
    const q = thumbParams(it.p), key = thumbKey(q), hit = GAL.cache.get(key);
    const el = document.createElement('div');
    el.className = 'pcard';
    el.innerHTML = `<button class="pmain" type="button" data-pid="${it.id}" title="${esc(`Primeni preset „${it.name}"`)}"><b>${esc(it.name)}</b><span>${hit ? `Ø ${Math.round(hit.r.D)} × ${Math.round(q.H)} mm` : `${Math.round(q.H)} mm visine`}</span></button>` +
      (it.user ? `<button class="pdel" type="button" data-pdel="${it.id}" aria-label="Obriši preset ${esc(it.name)}" title="Obriši">×</button>` : '');
    let cv = hit ? hit.cv : null;
    if (!cv) { cv = document.createElement('canvas'); cv.width = THUMB_W; cv.height = THUMB_H; GAL.queue.push({ cv, q, key, card: el }); }
    cv.setAttribute('aria-hidden', 'true');
    const btn = el.querySelector('.pmain');
    btn.insertBefore(cv, btn.firstChild);
    return el;
  };
  box.innerHTML = '';
  if (mine.length) { box.insertAdjacentHTML('beforeend', '<h3>Moji preseti</h3>'); mine.forEach((it) => box.appendChild(card(it))); box.insertAdjacentHTML('beforeend', '<h3>Ugrađeni</h3>'); }
  built.forEach((it) => box.appendChild(card(it)));
  if (GAL.seen) pumpThumbs();
}
// slike se crtaju tek kad je galerija na ekranu (radni prostor Projekat ili ?ws=all)
if ('IntersectionObserver' in window) new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { GAL.seen = true; pumpThumbs(); } }).observe($('#pgal'));
else GAL.seen = true;
$('#pgal').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-pdel]');
  if (del) {
    const i = +del.dataset.pdel.slice(1), u = userPresets(), it = u[i];
    if (!it || !(await confirmDlg(`Obrisati preset „${it.name}"?`, ['Briše se samo iz ovog pregledača. Ugrađeni preseti ostaju.'], 'Obriši'))) return;
    u.splice(i, 1); store.set(LS_U, u); fillPresets(); toast(`Preset „${it.name}" obrisan.`);
    return;
  }
  const b = e.target.closest('[data-pid]');
  if (b) applyPresetId(b.dataset.pid);
});
