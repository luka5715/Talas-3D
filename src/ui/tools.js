/* UI: šablon, editor krive, STL/slika/tekst, kalibracija, pregled G-koda, export, serija, preseti, PWA */
const view = makeView();

/* ---------- režimi prikaza ---------- */
function setMode(m) {
  viewMode = m === 'render' ? (view && view.hasSurface ? 'render' : 'design') : m;
  $('#cmode').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(viewMode === 'design' ? b.dataset.m === colorMode : b.dataset.m === viewMode)));
  $('#rpanel').hidden = viewMode !== 'render';
  $('#progLab').textContent = viewMode === 'gcode' ? 'Korak' : 'Do visine';
  updateProgOut();
  if (view) { view.legend(); view.setGhost(); view.draw(); }
}
function updateProgOut() {
  const v = +$('#prog').value;
  if (v >= 1000) { $('#progOut').textContent = 'sve'; return; }
  if (viewMode === 'gcode' && REVIEW) { const k = Math.max(1, Math.round((REVIEW.sim.n * v) / 1000)); $('#progOut').textContent = `linija ${REVIEW.sim.line[k - 1]}`; return; }
  if (G && A) $('#progOut').textContent = `${fmt(G.z0 + ((A.zMax - G.z0) * v) / 1000, 0)} mm`;
}
$('#cmode').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const m = b.dataset.m;
  if (m === 'render') { if (view && !view.hasSurface) toast('Ovaj pregledač ne podržava render.'); setMode('render'); return; }
  if (m === 'gcode') { if (REVIEW) setMode('gcode'); else startReview(); return; }
  colorMode = m;
  if (view && G) view.colors();
  setMode('design');
});
$('#prog').addEventListener('input', () => { updateProgOut(); if (view) { view.setGhost(); view.draw(); } });
$('#ghost').addEventListener('change', () => { if (view) { view.setGhost(); view.draw(); } });
$('#resetView').addEventListener('click', () => view && view.reset());
['rBase', 'rGlow', 'rOn'].forEach((id) => $('#' + id).addEventListener('input', () => view && view.draw()));
$('#rSave').addEventListener('click', async () => {
  if (!view) return;
  const png = await view.capture(1600, 1600, 'render');
  if (png) saveFile(baseName() + '-render.png', png);
});

/* ---------- reakcije na promenu parametara ---------- */
function onParamChanged(k) {
  if (k === '*' || k === 'text' || k === 'textFont' || k === 'textSize') refreshMask(k === '*');
  if (TPL && (k === 'base' || k === '*')) { planTemplate(); if (k === 'base' && P.base === 'bottom' && TPL.plan.outline) alignToBottom(false); }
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
  if (si) si.textContent = ASSETS.stl ? `${ASSETS.stl.name}: Ø${fmt(2 * ASSETS.stl.rmax * P.stlScale, 1)} × ${fmt(P.H, 1)} mm, ${ASSETS.stl.tris} trouglova` : 'Nije učitan STL.';
  const ti = $('#texInfo');
  if (ti && ASSETS.tex) ti.textContent = `Slika: ${ASSETS.tex.name}. Svetlo ide napolje, tamno unutra.`;
  drawProfileEditor();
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
    const r = await stlAsync(await file.arrayBuffer());
    r.name = file.name;
    setAsset('stl', r);
    snapshot();
    P.section = 'stl'; P.stlScale = 1; P.H = Math.round(r.H * 10) / 10;
    if (TPL && P.base === 'bottom' && TPL.plan.outline) alignToBottom(false);
    commit(); fitted = false; schedule(0);
    toast(`STL učitan: ${fmt(r.H, 1)} mm visine, Ø${fmt(2 * r.rmax, 1)} mm.`);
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
    try { setAsset('tex', await loadTexture(f)); snapshot(); P.tex = 'image'; commit(); schedule(0); }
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

/* ---------- šablon ---------- */
function planTemplate() {
  TPL.plan = NP.planTemplate(TPL.sc, P.base === 'bottom' ? 'bottom' : 'ring');
  const sc = TPL.sc, plan = TPL.plan, segs = [];
  if (plan.cutStart > 0 && P.base === 'bottom') for (let i = Math.max(1, sc.firstLayer); i < plan.cutStart; i++) if (sc.extr[i]) segs.push(sc.xAt[i - 1], sc.yAt[i - 1], sc.zAt[i], sc.xAt[i], sc.yAt[i], sc.zAt[i]);
  TPL.segs = new Float32Array(segs);
  renderTplInfo();
}
function alignToBottom(user) {
  const o = TPL.plan.outline;
  if (!o) return;
  if (user) snapshot();
  P.cx = o.cx; P.cy = o.cy; P.z0 = TPL.plan.z0;
  if (user && o.circular && P.section !== 'stl') P.section = 'circle';
  Object.assign(P, NP.matchBottom(P, o.r, TPL.plan.z0, ASSETS));
  ['cx', 'cy', 'z0', 'dBot', 'stlScale'].forEach((k) => fromTpl.add(k));
  if (user) { commit(); fitted = false; schedule(0); }
}
function applyMachine() {
  const mc = TPL.plan.mc;
  for (const k of ['vzMax', 'flowMax', 'maxH', 'density', 'filD', 'nozzle', 'firstH', 'bedW', 'bedD', 'accel', 'accelZ', 'jerkXY', 'jerkZ', 'travelV']) if (mc[k] != null) { P[k] = mc[k]; fromTpl.add(k); }
  if (P.base !== 'bottom' && mc.bedCx != null) { P.cx = mc.bedCx; P.cy = mc.bedCy; }
}
async function loadTemplate(file) {
  try {
    toast('Učitavam šablon…');
    const tf = await NP.openTemplate(new Uint8Array(await file.arrayBuffer()), file.name);
    const sc = NP.scanGcode(tf.text);
    snapshot();
    TPL = { tf, sc, name: file.name };
    planTemplate(); applyMachine();
    if (P.base === 'bottom' && TPL.plan.outline) alignToBottom(false);
    if (REVIEW) closeReview();
    commit(); fitted = false; schedule(0);
    toast(TPL.plan.errors.length ? 'Šablon učitan, ali ima grešaka. Pogledaj panel.' : 'Šablon učitan.');
  } catch (err) { toast(err.message || String(err)); }
}
function renderTplInfo() {
  const box = $('#tplInfo');
  $('#align').hidden = !(TPL && TPL.plan.outline && P.base === 'bottom');
  if (!TPL) { box.innerHTML = ''; return; }
  const c = TPL.sc.cfg, pl = TPL.plan, mc = pl.mc, strip = (v) => (v == null ? '–' : String(v).replace(/^"|"$/g, ''));
  const rows = [['Fajl', TPL.name], ['Štampač', strip(c.printer_model || c.printer_settings_id)], ['Filament', strip(c.filament_settings_id || c.filament_type)],
    ['Mlaznica', mc.nozzle ? mc.nozzle + ' mm' : '–'], ['Spiral vase', mc.spiral === 1 ? 'da' : mc.spiral === 0 ? 'ne' : '–'],
    ['Z brzina, limit', mc.vzMax ? mc.vzMax + ' mm/s' : 'nije u fajlu'], ['Protok, limit', mc.flowMax ? mc.flowMax + ' mm³/s' : '–']];
  if (P.base === 'bottom') rows.push(['Dno iz šablona', `${pl.layersKept} slojeva, vrh na ${fmt(pl.z0, 2)} mm`]);
  else rows.push(['Iz šablona se koristi', 'samo start i kraj']);
  if (pl.outline && P.base === 'bottom') rows.push(['Ivica dna', `Ø${fmt(2 * pl.outline.r, 2)} mm u ${fmt(pl.outline.cx, 1)} / ${fmt(pl.outline.cy, 1)}`]);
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
function flashTemplate() {
  $('#tplSec').open = true;
  drop.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  drop.classList.remove('flash'); void drop.offsetWidth; drop.classList.add('flash');
  toast('Prvo učitaj šablon: isečen .gcode.3mf iz Bambu Studija.');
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
function sliceInfoFor(a, asm) {
  const aFil = Math.PI * (P.filD / 2) ** 2, usedMm = TPL.plan.keptE + a.filLen, usedG = ((usedMm * aFil) / 1000) * P.density;
  return NP.updateSliceInfo(TPL.tf.sliceInfo, { predictionSec: (asm.info.totalMin || a.time / 60) * 60, weightG: usedG, usedM: usedMm / 1000, usedG });
}
function confirmDlg(title, items, yes) {
  return new Promise((res) => {
    $('#mTitle').textContent = title;
    $('#mBody').innerHTML = `<ul>${items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>`;
    $('#mYes').textContent = yes || 'Ipak nastavi';
    const m = $('#modal');
    m.hidden = false; $('#mYes').focus();
    const done = (v) => { m.hidden = true; $('#mYes').onclick = $('#mNo').onclick = null; res(v); };
    $('#mYes').onclick = () => done(true); $('#mNo').onclick = () => done(false);
  });
}

/* ---------- pregled celog G-koda pre preuzimanja ---------- */
let busy = false;
async function startReview() {
  if (busy || !G) return;
  if (!TPL) { flashTemplate(); return; }
  if (TPL.plan.errors.length) { toast('Šablon ima grešku: ' + TPL.plan.errors[0]); return; }
  busy = true;
  try {
    toast('Pravim i proveravam ceo G-code…');
    await new Promise((r) => setTimeout(r, 30));
    const asm = NP.assemble(TPL.sc, TPL.plan, G, A);
    TPL.last = asm.info; renderTplInfo();
    const sim = NP.simulateGcode(asm.text, { maxH: P.maxH });
    REVIEW = { asm, sim, g: G, a: A };
    $('#prog').value = 1000;
    if (view) view.setGcode(sim);
    setMode('gcode');
    renderReview();
    $('#review').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' });
  } catch (err) { toast('Pregled nije uspeo: ' + (err.message || err)); }
  finally { busy = false; }
}
function renderReview() {
  const s = REVIEW.sim.stats, info = REVIEW.asm.info, errs = CH.filter((c) => c.level === 'err'), warns = CH.filter((c) => c.level === 'warn');
  const bad = s.flagged > 0 || errs.length > 0;
  $('#review').hidden = false;
  $('#review').classList.toggle('bad', bad);
  $('#rvTitle').textContent = bad ? 'Pregled G-koda: ima problema' : warns.length ? 'Pregled G-koda: spremno, uz napomene' : 'Pregled G-koda: spremno';
  const aFil = Math.PI * (P.filD / 2) ** 2;
  const rows = [['Linija', s.lines.toLocaleString('sr-RS')], ['Ekstruzija / prazni hodovi', `${s.extr.toLocaleString('sr-RS')} / ${s.travel.toLocaleString('sr-RS')}`],
    ['Vreme štampe', hm((info.totalMin || A.time / 60) * 60)], ['Filament', `${fmt(s.eTotal / 1000, 1)} m, ${fmt((s.eTotal * aFil) / 1000 * P.density, 0)} g`],
    ['Najviši Z', `${fmt(s.maxZ, 1)} mm`], ['Z na kraju', `${fmt(s.finalZ, 1)} mm`], ['Z pomeren u završnom delu', `${info.shifted} komandi`], ['Slojeva', String(info.layers)]];
  $('#rvStats').innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
  const items = [];
  if (s.flagged) items.push(['err', `${s.flagged} pokreta ide niže od već odštampanog ili iznad maksimalne visine. Prvi: linija ${s.examples[0].line}, Z ${fmt(s.examples[0].z, 2)} mm, materijal do ${fmt(s.examples[0].zPrinted, 2)} mm.`]);
  else items.push(['ok', 'Nijedan prazan hod ne prolazi kroz odštampani deo, a nijedan pokret ne ide iznad maksimalne visine.']);
  for (const c of errs) items.push(['err', `${c.title}: ${c.detail}`]);
  for (const c of warns) items.push(['warn', `${c.title}: ${c.detail}`]);
  $('#rvList').innerHTML = items.map(([l, t]) => `<li class="${l}">${esc(t)}</li>`).join('');
}
function closeReview() {
  REVIEW = null;
  $('#review').hidden = true;
  if (viewMode === 'gcode') setMode('design');
}
async function saveReviewed() {
  if (!REVIEW || busy) return;
  const s = REVIEW.sim.stats, problems = CH.filter((c) => c.level === 'err').map((c) => `${c.title}: ${c.detail}`);
  if (s.flagged) problems.unshift(`${s.flagged} rizičnih pokreta u G-kodu`);
  if (problems.length && !(await confirmDlg('G-code ima problema', problems, 'Ipak preuzmi'))) return;
  busy = true;
  try {
    if (TPL.tf.kind === 'gcode') { await saveFile(baseName() + '.gcode', new TextEncoder().encode(REVIEW.asm.text)); return; }
    const thumb = view ? await view.capture(512, 512, 'design') : null;
    const res = await NP.build3mf(TPL.tf, REVIEW.asm.text, { sliceInfo: sliceInfoFor(REVIEW.a, REVIEW.asm), thumb });
    await saveFile(baseName() + '.gcode.3mf', res.bytes);
  } catch (err) { toast('Export nije uspeo: ' + (err.message || err)); }
  finally { busy = false; }
}
$('#exp').addEventListener('click', startReview);
$('#exp2').addEventListener('click', startReview);
$('#rvSave').addEventListener('click', saveReviewed);
$('#rvBack').addEventListener('click', closeReview);
$('#expWall').addEventListener('click', () => G && saveFile(baseName() + '-putanja.gcode', new TextEncoder().encode(NP.bodyOnlyGcode(G, A))));

/* ---------- serija porudžbina ---------- */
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
$('#batchRun').addEventListener('click', async () => {
  if (busy) return;
  if (!TPL) { flashTemplate(); return; }
  if (TPL.plan.errors.length) { toast('Šablon ima grešku: ' + TPL.plan.errors[0]); return; }
  const names = parseNames($('#batchNames').value);
  if (!names.length) { toast('Upiši bar jedno ime, jedno po redu.'); return; }
  if (names.length > 40) { toast('Najviše 40 imena po seriji, zbog memorije pregledača.'); return; }
  busy = true;
  const files = [], notes = [], keepMask = ASSETS.mask || null, st = $('#batchStatus');
  try {
    for (let i = 0; i < names.length; i++) {
      st.textContent = `${i + 1} / ${names.length}: ${names[i]}`;
      const p = JSON.parse(JSON.stringify(P));
      p.text = names[i];
      setAsset('mask', makeMask(p));
      const r = await computeAsync(p);
      const ch = NP.checks(r.g, r.a, r.hc, { errors: [], warnings: [], footprint: NP.footprint(r.g, TPL.plan) }).filter((c) => c.level === 'err');
      if (ch.length) notes.push(`${names[i]}: ${ch[0].title.toLowerCase()}`);
      const asm = NP.assemble(TPL.sc, TPL.plan, r.g, r.a);
      let base = slug(names[i]), k = 2;
      while (files.some((f) => f.name.startsWith(base + '.'))) base = `${slug(names[i])}-${k++}`;
      if (TPL.tf.kind === 'gcode') files.push({ name: base + '.gcode', bytes: new TextEncoder().encode(asm.text) });
      else files.push({ name: base + '.gcode.3mf', bytes: (await NP.build3mf(TPL.tf, asm.text, { sliceInfo: sliceInfoFor(r.a, asm) })).bytes });
    }
    st.textContent = `Gotovo: ${files.length} fajlova.` + (notes.length ? ` Proveri: ${notes.join('; ')}.` : '');
    await saveFile(`serija-${files.length}.zip`, NP.zipMany(files));
  } catch (err) { st.textContent = 'Serija nije završena: ' + (err.message || err); }
  finally { setAsset('mask', keepMask); busy = false; }
});

/* ---------- preseti ---------- */
function userPresets() { return store.get(LS_U) || []; }
function fillPresets() {
  const u = userPresets();
  $('#preset').innerHTML = '<option value="">Preseti…</option><optgroup label="Ugrađeni">' + PRESETS.map((p, i) => `<option value="b${i}">${esc(p.name)}</option>`).join('') + '</optgroup>' +
    (u.length ? '<optgroup label="Moji">' + u.map((p, i) => `<option value="u${i}">${esc(p.name)}</option>`).join('') + '</optgroup>' : '');
  $('#preset').value = '';
}
function applyPreset(p) {
  snapshot();
  const keep = {};
  for (const k of MACHINE) keep[k] = P[k];
  if (TPL && (p.base || 'bottom') === 'bottom') for (const k of ['cx', 'cy', 'z0']) keep[k] = P[k];
  P = sanitize(Object.assign({}, NP.DEFAULTS, { text: '', tex: P.tex }, p, keep));
  if (TPL) { planTemplate(); if (P.base === 'bottom' && TPL.plan.outline) alignToBottom(false); }
  onParamChanged('*');
  commit(); fitted = false; schedule(0);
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
  const t = $('#toast');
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
window.TALAS_DEBUG = () => ({ worker: !!worker, P: JSON.parse(JSON.stringify(P)), checks: CH.map((c) => `${c.id}:${c.level}`), review: !!REVIEW, mode: viewMode, n: G ? G.x.length : 0 });
fillPresets();
startWorker();
syncControls();
setMode('design');
if (P.text) refreshMask(true); else schedule(0);
