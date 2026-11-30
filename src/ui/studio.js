/* UI: LAMBA studio — spoj i sklop sa postoljem, sijalica, projekat i verzije, poređenje, vreme, biblioteka uzoraka, ispravke, trošak */
const today = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}.`; };
const smoothScroll = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/* ---------- spoj: sačuvani spojevi i zaključavanje ---------- */
const LS_J = 'talas.joints.v1';
const joints = () => store.get(LS_J) || [];
const sameJoint = (a, b) => NP.JOINT_KEYS.every((k) => a[k] === b[k]);
function renderJoints() {
  const sel = $('#jointSel');
  if (!sel) return;
  const js = joints(), cur = js.findIndex((j) => j.name === P.jointName);
  sel.innerHTML = '<option value="">— izaberi sačuvan spoj —</option>' + js.map((j, k) => `<option value="${k}">${esc(j.name)}${j.verified ? ' ✓' : ''}</option>`).join('');
  sel.value = cur >= 0 ? String(cur) : '';
  $('#jointLock').textContent = P.jointLock ? 'Otključaj spoj' : 'Zaključaj spoj';
  const j = js[cur], ver = $('#jointVer');
  ver.checked = !!(j && j.verified); ver.disabled = !j;
  const dims = `rupa Ø${fmt(P.holeD, 1)}` + (P.hole === 'bayonet' ? `, zarezi Ø${fmt(P.notchD, 1)} × ${P.notches} po ${fmt(P.notchW, 0)}°` : '') + `, dno ${fmt(P.bottomH, 2)} mm, zazor ${fmt(P.bayClear, 2)} mm`;
  $('#jointInfo').textContent = P.jointLock
    ? `Zaključano${P.jointName ? `: ${P.jointName}` : ''} (${dims}). Širinu, visinu i talase menjaš slobodno.` + (j && j.verified ? ` Proveren na štampi ${j.verifiedAt || ''}` : '') + (j && !sameJoint(j.params, P) ? ' Mere se razlikuju od sačuvanih.' : '')
    : `Nije zaključano (${dims}). Preset ili promena dna menjaju i spoj.`;
}
$('#jointSel').addEventListener('change', (e) => {
  const j = joints()[+e.target.value];
  if (!j) return;
  snapshot();
  Object.assign(P, j.params, { jointName: j.name, jointLock: true });
  commit(); renderJoints(); if (TPL) renderTplInfo(); schedule(0);
  toast(`Spoj „${j.name}" primenjen i zaključan.`);
});
$('#jointSave').addEventListener('click', () => {
  if (P.base !== 'own' || P.hole === 'none') { toast('Spoj se čuva za sopstveno dno sa rupom ili bajonetom (Zid i dno → Sopstveno).'); return; }
  const name = $('#jointName').value.trim() || P.jointName || `Spoj ${joints().length + 1}`;
  const old = joints().find((j) => j.name === name), keepVer = old && sameJoint(old.params, P);
  const js = joints().filter((j) => j.name !== name);
  js.push({ name, params: NP.pick(P, NP.JOINT_KEYS), verified: !!(keepVer && old.verified), verifiedAt: keepVer ? old.verifiedAt : '', saved: today() });
  store.set(LS_J, js);
  snapshot(); P.jointName = name; P.jointLock = true; commit();
  $('#jointName').value = '';
  renderJoints();
  toast(`Spoj „${name}" sačuvan i zaključan.`);
});
$('#jointLock').addEventListener('click', () => {
  if (!P.jointLock && (P.base !== 'own' || P.hole === 'none')) { toast('Zaključava se sopstveno dno sa rupom ili bajonetom.'); return; }
  snapshot(); P.jointLock = !P.jointLock; commit(); renderJoints();
});
$('#jointVer').addEventListener('change', (e) => {
  const js = joints(), k = js.findIndex((j) => j.name === P.jointName);
  if (k < 0) return;
  js[k].verified = e.target.checked; js[k].verifiedAt = e.target.checked ? today() : '';
  store.set(LS_J, js); renderJoints();
});

/* ---------- postolje (STL) ---------- */
async function setBase(name, bytes) {
  const tris = NP.parseSTL(bytes), g = await stlAsync(bytes.slice().buffer);
  BASE = { name, bytes, tris, cx: g.cx, cy: g.cy, zmin: g.zmin, H: g.H, grid: g.grid, nz: g.nz, nb: g.nb, rmax: g.rmax };
  setAsset('base', { tris, cx: g.cx, cy: g.cy, zmin: g.zmin, H: g.H, grid: g.grid, nz: g.nz, nb: g.nb });
  renderBaseInfo(); scheduleAsm(0);
}
function renderBaseInfo() {
  $('#baseInfo').textContent = BASE ? `${BASE.name}: Ø${fmt(2 * BASE.rmax, 1)} × ${fmt(BASE.H, 1)} mm, ${(BASE.tris.length / 9).toLocaleString('sr-RS')} trouglova. Osa je sredina modela.` : 'Bez postolja se meri samo abažur, grlo i sijalica.';
  $('#baseClear').hidden = !BASE;
}
async function loadBaseFile(f) {
  try { toast('Učitavam postolje…'); await setBase(f.name, new Uint8Array(await f.arrayBuffer())); toast('Postolje učitano. Presek je u kartici „Presek sklopa".'); showDock('asm', !mobile()); }
  catch (err) { toast('Postolje nije učitano: ' + (err.message || err)); }
}
$('#baseDrop').addEventListener('click', () => $('#baseFile').click());
$('#baseDrop').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#baseFile').click(); } });
$('#baseFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) loadBaseFile(f); });
$('#baseDrop').addEventListener('dragover', (e) => e.preventDefault());
$('#baseDrop').addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) loadBaseFile(f); });
$('#baseClear').addEventListener('click', () => { BASE = null; setAsset('base', null); renderBaseInfo(); scheduleAsm(0); });

/* ---------- presek sklopa: abažur, postolje, grlo, sijalica ---------- */
let asmTimer = 0, asmReq = 0, JM = null, BC = null;
function scheduleAsm(ms) { clearTimeout(asmTimer); asmTimer = setTimeout(runAsm, ms == null ? 150 : ms); }
async function runAsm() {
  if (!G) return;
  const my = ++asmReq, p = plain();
  try { BC = NP.bulbCheck(p, ASSETS, NP.bulbOf(p), p.holderTop, p.bulbMargin); } catch (e) { BC = null; }
  let j = null;
  const seat = p.seatAuto ? null : p.seatZ;
  try { j = (await workerOr({ type: 'joint', p, seat }, () => ({ j: NP.jointMeasure(p, ASSETS, BASE, { seat }) }))).j; } catch (e) { j = null; }
  if (my !== asmReq) return;
  JM = j;
  drawAsm(); renderAsmInfo(); syncShape(); refreshStand();
}
const svgPts = (arr, X, Y, sgn) => { let d = ''; for (let i = 0; i < arr.length; i += 2) d += (i ? 'L' : 'M') + X(sgn * arr[i]).toFixed(1) + ' ' + Y(arr[i + 1]).toFixed(1); return d; };
function drawAsm() {
  const svg = $('#asmSvg'), W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H || !G) return;
  const th = (+$('#asmAng').value * Math.PI) / 180, p = P;
  const sA = NP.shadeSection(p, ASSETS, th), sB = NP.shadeSection(p, ASSETS, th + Math.PI);
  const seat = BASE && JM && JM.seat != null ? JM.seat : 0;
  const hd = NP.HOLDERS[p.holder] || NP.HOLDERS.aling, hTop = seat + p.holderTop, hBot = hTop - hd.H;
  const bulb = NP.bulbOf(p), prof = NP.bulbProfile(bulb);
  let rMax = Math.max(bulb.D / 2, hd.rimD / 2, hd.ringD / 2, BASE ? BASE.rmax : 0);
  for (const s of [sA, sB]) for (let i = 0; i < s.outer.length; i += 2) rMax = Math.max(rMax, s.outer[i]);
  let z0 = Math.min(0, hBot), z1 = Math.max(seat + sA.H + sA.amp, BASE ? BASE.H : 0, hTop + prof.Hg);
  let r0 = -rMax - 4, r1 = rMax + 4;
  const zoom = $('#asmZoom').checked && p.base === 'own' && p.hole !== 'none';
  if (zoom) {
    const hr = NP.holeRadius(p, th);
    r0 = hr - 10; r1 = hr + 14; z0 = seat - 5; z1 = seat + Math.max(10, p.bottomH + 8);
  }
  // uvećan prelaz abažur – postolje: spoljna ivica dna i obod postolja
  const js = !zoom && $('#asmJoin').checked && BASE ? joinState() : null;
  if (js) { r0 = js.rb - 16; r1 = js.rb + 12; z0 = seat - 12; z1 = seat + 16; }
  const pad = 14, padTop = 30, k = Math.min((W - 2 * pad) / (r1 - r0), (H - pad - padTop) / (z1 - z0));
  const ox = (W - k * (r1 - r0)) / 2, oy = pad + (H - pad - padTop - k * (z1 - z0)) / 2;
  const X = (r) => ox + (r - r0) * k, Y = (z) => H - oy - (z - z0) * k;
  let o = `<defs><clipPath id="asmClip"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#asmClip)">`;
  o += `<line x1="${X(0)}" x2="${X(0)}" y1="${Y(z0)}" y2="${Y(z1)}" stroke="var(--line)" stroke-dasharray="5 5"/>`;
  o += `<line x1="${X(r0)}" x2="${X(r1)}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/>`;
  // postolje
  if (BASE) {
    const bs = NP.stlSection(BASE.tris, BASE.cx, BASE.cy, BASE.zmin, th);
    let d = '';
    for (let i = 0; i < bs.length; i += 4) d += `M${X(bs[i]).toFixed(1)} ${Y(bs[i + 1]).toFixed(1)}L${X(bs[i + 2]).toFixed(1)} ${Y(bs[i + 3]).toFixed(1)}`;
    o += `<path d="${d}" stroke="var(--mut)" stroke-width="1.3" fill="none"/>`;
  }
  // grlo
  const rect = (ra, rb, za, zb, cls) => `<path d="M${X(ra)} ${Y(za)}H${X(rb)}V${Y(zb)}H${X(ra)}Z" ${cls}/>`;
  const hs = 'fill="color-mix(in srgb,var(--ink) 22%,transparent)" stroke="var(--ink)" stroke-width="1"';
  if (hd.rimH) o += rect(-hd.rimD / 2, hd.rimD / 2, hBot, hBot + hd.rimH, hs);
  o += rect(-hd.threadD / 2, hd.threadD / 2, hBot + hd.rimH, hTop, hs);
  if (hd.ringD) o += rect(-hd.ringD / 2, hd.ringD / 2, hBot + hd.ringAt, hBot + hd.ringAt + hd.ringH, hs);
  // abažur: zid (traka između spoljne i unutrašnje ivice) i ploča dna, obe strane
  const wall = (s, sg) => {
    const out = s.outer, inn = s.inner, n = out.length;
    let d = '';
    for (let i = 0; i < n; i += 2) d += (i ? 'L' : 'M') + X(sg * out[i]).toFixed(1) + ' ' + Y(seat + out[i + 1]).toFixed(1);
    for (let i = n - 2; i >= 0; i -= 2) d += 'L' + X(sg * inn[i]).toFixed(1) + ' ' + Y(seat + inn[i + 1]).toFixed(1);
    return `<path d="${d}Z" fill="color-mix(in srgb,var(--slate) 35%,transparent)" stroke="var(--slate)" stroke-width="1"/>`;
  };
  o += wall(sA, 1) + wall(sB, -1);
  for (const [s, sg] of [[sA, 1], [sB, -1]]) if (s.plate) o += rect(sg * s.plate.r0, sg * s.plate.r1, seat, seat + p.bottomH, 'fill="color-mix(in srgb,var(--slate) 45%,transparent)" stroke="var(--slate)" stroke-width="1"');
  // druga verzija (poređenje): spoljna ivica isprekidano
  if (DIFF && DIFF.secB) o += `<path d="${svgPts(DIFF.secB.outer, X, (z) => Y(seat + z), 1)}" fill="none" stroke="var(--warn)" stroke-width="1.6" stroke-dasharray="6 4"/>`;
  // sijalica u grlu
  const bz = (h) => hTop + h;
  let bd = '';
  for (let s = 0; s <= 60; s++) { const h = (prof.Hg * s) / 60; bd += (s ? 'L' : 'M') + X(prof.r(h)).toFixed(1) + ' ' + Y(bz(h)).toFixed(1); }
  for (let s = 60; s >= 0; s--) { const h = (prof.Hg * s) / 60; bd += 'L' + X(-prof.r(h)).toFixed(1) + ' ' + Y(bz(h)).toFixed(1); }
  const bulbOk = !BC || BC.ok;
  o += `<path d="${bd}" fill="color-mix(in srgb,#ffd27a 30%,transparent)" stroke="${bulbOk ? '#c58a12' : 'var(--red)'}" stroke-width="1.4"/>`;
  // oznake
  const lab = (x, y, t, anchor, col) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="11" text-anchor="${anchor || 'start'}" fill="${col || 'var(--mut)'}" paint-order="stroke" stroke="var(--bg)" stroke-width="3">${esc(t)}</text>`;
  if (BC && !zoom) {
    const zt = seat + sA.H;
    o += `<line x1="${X(-BC.topD / 2)}" x2="${X(BC.topD / 2)}" y1="${Y(zt) - 8}" y2="${Y(zt) - 8}" stroke="var(--mut)"/>` + lab(X(0), Y(zt) - 12, `otvor Ø${fmt(BC.topD, 1)}`, 'middle');
    const zp = seat + BC.passZ, col = BC.ok ? 'var(--ok)' : 'var(--red)';
    o += `<line x1="${X(-BC.passD / 2)}" x2="${X(BC.passD / 2)}" y1="${Y(zp)}" y2="${Y(zp)}" stroke="${col}" stroke-width="1.5" stroke-dasharray="3 3"/>` + lab(X(0), Y(zp) + 15, `najuže pri vađenju Ø${fmt(BC.passD, 1)}`, 'middle', col);
  }
  if (js) {
    const d = js.cur - js.rb, t = Math.abs(d) < 0.05 ? 'u istoj liniji' : d > 0 ? `abažur preko ${fmt(d, 2)} mm` : `vidi se obod ${fmt(-d, 2)} mm`;
    o += `<line x1="${X(js.rb)}" x2="${X(js.rb)}" y1="${Y(z0)}" y2="${Y(seat)}" stroke="var(--mut)" stroke-dasharray="3 3"/><line x1="${X(js.cur)}" x2="${X(js.cur)}" y1="${Y(seat)}" y2="${Y(z1)}" stroke="var(--slate)" stroke-dasharray="3 3"/>`;
    o += lab(X(r0) + 4, Y(z1) + 14, `dno abažura Ø${fmt(2 * js.cur, 1)} · obod postolja Ø${fmt(2 * js.rb, 1)} · ${t}`, 'start', 'var(--ink)');
  }
  if (BASE && JM && JM.seat != null) {
    o += `<line x1="${X(r0)}" x2="${X(r1)}" y1="${Y(JM.seat)}" y2="${Y(JM.seat)}" stroke="var(--red)" stroke-width="1" stroke-dasharray="2 4"/>` + lab(X(r1) - 4, Y(JM.seat) - 4, `naleganje ${fmt(JM.seat, 2)} mm`, 'end', 'var(--red)');
    if (zoom && JM.radial != null) { const hr = NP.holeRadius(p, th); o += lab(X(hr) + 3, Y(seat + p.bottomH / 2) + 4, `zazor u rupi ${fmt(JM.radial, 2)} (najuže mesto)`, 'start', JM.radial < 0 ? 'var(--red)' : 'var(--ok)'); }
    if (zoom && JM.axial != null) o += lab(X(NP.holeRadius(p, th)) + 3, Y(JM.teethZ) - 4, `ispod zubaca ${fmt(JM.axial, 2)}`, 'start', JM.axial < 0.05 ? 'var(--red)' : 'var(--ok)');
  }
  o += '</g>';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = o;
  $('#asmAngOut').textContent = `${$('#asmAng').value}°`;
}
const dd = (k, v, cls) => `<dt>${esc(k)}</dt><dd${cls ? ` class="${cls}"` : ''}>${esc(v)}</dd>`;
function renderAsmInfo() {
  const p = P, el = $('#asmInfo');
  let h = '<h3>Spoj sa postoljem</h3><dl class="kv">';
  if (JM && JM.own) {
    h += dd('Rupa / zarezi', `Ø${fmt(JM.holeD, 1)}` + (JM.bayonet ? ` / Ø${fmt(JM.notchD, 1)} × ${p.notches}, ${fmt(p.notchW, 0)}°` : ''));
    h += dd('Materijal oko rupe', `${fmt(JM.ring, 1)} mm`, JM.ring < 2 * p.lineW ? 'errt' : '');
    if (BASE && JM.seat != null) {
      h += dd('Naleganje', `${fmt(JM.seat, 2)} mm ${JM.seatAuto ? '(nađeno samo)' : '(ručno)'}`);
      if (JM.radial != null) h += dd('Radijalni zazor u ploči', `${fmt(JM.radial, 2)} mm`, JM.radial < 0 ? 'errt' : '');
      if (JM.axial != null) h += dd('Razmak ispod zubaca', `${fmt(JM.axial, 2)} mm`, JM.axial < 0.05 ? 'errt' : '');
      if (JM.teeth) h += dd('Zupci', `${JM.teeth.count} × ${fmt(JM.teeth.width, 1)}°, ` + (JM.teeth.passR >= 0 && JM.teeth.passW >= 0 ? `prolaze kroz zareze (${fmt(JM.teeth.passR, 2)} mm, ${fmt(JM.teeth.passW, 1)}°)` : 'ne prolaze kroz zareze'), JM.teeth.passR < 0 || JM.teeth.passW < 0 ? 'errt' : '');
      h += dd('Postolje iznad dna abažura', `${fmt(JM.depth, 2)} mm`);
    } else if (!BASE) h += dd('Postolje', 'nije učitano');
  } else h += dd('Dno', p.base === 'own' ? 'bez rupe' : 'nije sopstveno, spoj se ne meri');
  const jl = joints().find((j) => j.name === p.jointName);
  h += dd('Spoj', p.jointLock ? `zaključan${p.jointName ? `: ${p.jointName}` : ''}${jl && jl.verified ? ' ✓ proveren' : ''}` : 'nije zaključan');
  h += '</dl>';
  if (JM && JM.notes.length) h += `<ul class="msgs">${JM.notes.map((n) => `<li class="err">${esc(n)}</li>`).join('')}</ul>`;
  const bulb = NP.bulbOf(p);
  h += `<h3>Sijalica: ${esc(bulb.name)}, Ø${fmt(bulb.D, 0)} × ${fmt(bulb.L, 0)} mm</h3><dl class="kv">`;
  if (BC) {
    h += dd('Zamena kroz gornji otvor', BC.ok ? `prolazi, rezerva ${fmt(BC.pass, 1)} mm po strani` : `ne prolazi: fali ${fmt(-BC.pass, 1)} mm po strani`, BC.ok ? '' : 'errt');
    h += dd('Gornji otvor', `Ø${fmt(BC.topD, 1)} mm`);
    h += dd('Najuže mesto pri vađenju', `Ø${fmt(BC.passD, 1)} na ${fmt(BC.passZ, 0)} mm`);
    h += dd('Najbliže zidu', `${fmt(BC.seated, 1)} mm, na ${fmt(BC.seatedZ, 0)} mm`, BC.seated < 10 ? 'errt' : '');
    if (BC.sticksOut > 0) h += dd('Viri iznad abažura', `${fmt(BC.sticksOut, 0)} mm`);
  }
  h += '</dl>';
  if (BC && BC.seated < 10) h += '<p class="mini errt">Sijalica je bliže od 10 mm zidu: kod PETG i PLA koristi LED sijalicu male snage.</p>';
  el.innerHTML = h;
}
$('#asmAng').addEventListener('input', () => drawAsm());
$('#asmZoom').addEventListener('change', () => { if ($('#asmZoom').checked) $('#asmJoin').checked = false; drawAsm(); });
$('#asmJoin').addEventListener('change', () => { if ($('#asmJoin').checked) $('#asmZoom').checked = false; drawAsm(); });
$('#asmSnap').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const per = 360 / Math.max(1, Math.round(P.notches));
  $('#asmAng').value = b.dataset.a === 'notch' ? 0 : Math.round(per / 2);
  drawAsm();
});
new ResizeObserver(() => drawAsm()).observe($('#asm'));

/* ---------- provere: mesto u pregledu i probna ispravka ---------- */
function showPlace(c) {
  if (viewMode !== 'design') setMode('design');
  $('#ghost').checked = true;
  $('#prog').value = 1000; updateProgOut();
  if (view) view.focus(c.i, c.level === 'err');
  $('#view').scrollIntoView({ behavior: smoothScroll(), block: 'nearest' });
  toast(`${c.title}: ${fmt(c.z, 1)} mm visine. Glava je iznad tog mesta.`);
}
const trialStats = () => ({ time: A.time, mass: A.mass, err: CH.filter((c) => c.level === 'err').length, warn: CH.filter((c) => c.level === 'warn').length });
function applyFix(f) {
  if (f.action === 'align') { alignToBottom(true); return; }
  if (TRIAL) P = sanitize(JSON.parse(TRIAL.orig));
  TRIAL = { orig: JSON.stringify(P), label: f.label, before: TRIAL ? TRIAL.before : trialStats(), pending: true };
  Object.assign(P, f.patch);
  onParamChanged('fix'); syncControls(); schedule(0);
  $('#trial').hidden = false; $('#trialMsg').textContent = `Probno: ${f.label}…`;
}
function renderTrial() {
  if (!TRIAL) { $('#trial').hidden = true; return; }
  const b = TRIAL.before, a = trialStats(), dm = (a.time - b.time) / 60, dg = a.mass - b.mass;
  $('#trialMsg').textContent = `Probno: ${TRIAL.label} · ` + (Math.abs(dm) < 0.5 ? 'vreme isto' : `vreme ${dm > 0 ? '+' : '−'}${fmt(Math.abs(dm), 0)} min`) + ' · ' +
    (Math.abs(dg) < 0.05 ? 'masa ista' : `masa ${dg > 0 ? '+' : '−'}${fmt(Math.abs(dg), 1)} g`) + ` · greške ${b.err} → ${a.err}, upozorenja ${b.warn} → ${a.warn}`;
  $('#trial').hidden = false;
}
$('#trialKeep').addEventListener('click', () => { if (!TRIAL) return; hist.push(TRIAL.orig); fut.length = 0; TRIAL = null; renderTrial(); syncControls(); toast('Izmena zadržana (Poništi je vraća).'); });
$('#trialUndo').addEventListener('click', () => { if (!TRIAL) return; P = sanitize(JSON.parse(TRIAL.orig)); TRIAL = null; renderTrial(); onParamChanged('fix'); syncControls(); schedule(0); });
$('#checks').addEventListener('click', (e) => {
  const sb = e.target.closest('[data-show]'), fb = e.target.closest('[data-fix]');
  if (sb) { const c = CH[+sb.dataset.show]; if (c) showPlace(c); }
  if (fb) { const [k, j] = fb.dataset.fix.split(':').map(Number), f = FIXES[k] && FIXES[k][j]; if (f) applyFix(f); }
});

/* ---------- šta troši vreme ---------- */
const TPARTS = [['bottomExt', 'dno', '--path0'], ['bottomTravel', 'prazni hodovi dna', '--tplc'], ['wallNominal', 'zid punom brzinom', '--path1'], ['cooling', 'usporavanje zbog hlađenja', '--slate'],
  ['zCap', 'ograničenje brzine po Z', '--warn'], ['flowCap', 'ograničenje protoka', '--red'], ['accel', 'ubrzanja i usporenja', '--mut'], ['drops', 'kapi u čvorovima', '--path0'],
  ['blobs', 'kapi u stubovima', '--path0'], ['hops', 'skokovi između stubova', '--warn']];
function renderTime() {
  if (!A || (!UI.all && UI.dock !== 'time')) return;
  const b = A.breakdown, tot = Math.max(1, A.time);
  $('#tBar').innerHTML = TPARTS.filter(([k]) => b[k] > 0.5).map(([k, l, c]) => `<i style="width:${((100 * b[k]) / tot).toFixed(2)}%;background:var(${c})" title="${esc(l)}"></i>`).join('');
  $('#tLeg').innerHTML = TPARTS.filter(([k]) => b[k] > 0.5).map(([k, l, c]) => `<li><i style="background:var(${c})"></i>${esc(l)}: ${hm(b[k])} (${fmt((100 * b[k]) / tot, 0)} %)</li>`).join('');
}
$('#kpis').addEventListener('click', (e) => { if (e.target.id === 'timeBtn') { $('#whatIfT').hidden = true; $('#whatIfNote').textContent = ''; showDock('time', true); } });
$('#whatIfRun').addEventListener('click', async () => {
  const p = plain(), variants = NP.whatIfVariants(p), tb = $('#whatIfT');
  tb.hidden = false; tb.innerHTML = '<tr><td>Računam…</td></tr>';
  try {
    const m = await workerOr({ type: 'whatif', p, variants }, () => { const t0 = NP.analyze(NP.generate(p, ASSETS)).time; return { t0, out: variants.map((v) => { const a = NP.analyze(NP.generate(Object.assign({}, p, v.o), ASSETS)); return { label: v.label, time: a.time, d: a.time - t0 }; }) }; });
    tb.innerHTML = '<tr><th>Jedna promena</th><th>Ušteda</th><th>Ukupno</th></tr>' + m.out.map((r) => `<tr><td>${esc(r.label)}</td><td class="${r.d < -60 ? 'okt' : ''}">${r.d <= -30 ? '−' + hm(-r.d) : r.d >= 30 ? '+' + hm(r.d) : 'skoro ništa'}</td><td>${hm(r.time)}</td></tr>`).join('');
    const sp = m.out.find((r) => /^Brzina/.test(r.label)), b = A.breakdown;
    const why = b.cooling > b.wallNominal * 0.2 ? 'kratke slojeve koči najkraće vreme sloja (hlađenje)' : b.flowCap > 60 ? 'brzinu ograničava protok' : b.zCap > 60 ? 'brzinu ograničava kretanje po Z' : 'većina vremena je dno';
    $('#whatIfNote').textContent = sp && Math.abs(sp.d) < 60 ? `Veća brzina ovde skoro ništa ne donosi: ${why}.` : 'Ušteda je za svaku promenu posebno, ne zbirno.';
  } catch (err) { tb.innerHTML = `<tr><td>${esc(err.message)}</td></tr>`; }
});

/* ---------- projekat: .talas, verzije, odobrenje, zapisnik štampe ---------- */
const LS_PROJ = 'talas.project.v1';
let PHOTOS = {}, PHOTO_PENDING = null;
PROJ = Object.assign({ name: '', version: 1, prints: [], approved: null, history: [], created: today() }, store.get(LS_PROJ) || {});
const saveProjMeta = () => store.set(LS_PROJ, PROJ);
const vtag = (v) => `V${String(v).padStart(2, '0')}`;
const projFileName = () => `${slug(PROJ.name || 'Talas')}_${vtag(PROJ.version)}.talas`;
async function shrinkPhoto(file, max) {
  const bmp = await createImageBitmap(file), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  return new Uint8Array(await blob.arrayBuffer());
}
function fpStatus() {
  if (!PROJ.approved || !G || !A) return '';
  return NP.sameFingerprint(PROJ.approved.fp, NP.fingerprint(G, A)) ? ' · putanja ista kao odobrena' : ' · izmenjeno posle odobrenja';
}
function renderProj() {
  if (document.activeElement !== $('#projName')) $('#projName').value = PROJ.name || '';
  $('#projInfo').textContent = `${vtag(PROJ.version)}` + (PROJ.saved ? ` · sačuvano ${PROJ.saved}` : ' · nije sačuvano') +
    (PROJ.approved ? ` · odobrena ${vtag(PROJ.approved.version)} (${PROJ.approved.date})` : ' · nije odobrena') + fpStatus() + ` · Talas ${NP.TALAS_VERSION}`;
}
$('#projName').addEventListener('input', (e) => { PROJ.name = e.target.value.trim(); saveProjMeta(); renderProj(); });
function projectJSON() {
  const j = joints().find((x) => x.name === P.jointName) || null;
  return {
    app: 'talas', format: 1, talas: NP.TALAS_VERSION, name: PROJ.name || 'Talas', version: PROJ.version, created: PROJ.created, saved: today(),
    params: plain(), joint: j, filament: TPL ? TPL.summary.mc.filament : null, roll: curRoll(), printer: TPL ? TPL.summary.cfg.printer_model || null : null,
    template: TPL ? { name: TPL.name, file: 'sablon/' + TPL.name } : null,
    assets: { stl: RAW.stl ? 'izvor/' + RAW.stl.name : null, tex: RAW.tex ? 'izvor/' + RAW.tex.name : null, base: BASE ? 'postolje/' + BASE.name : null },
    fingerprint: G && A ? NP.fingerprint(G, A) : null, summary: A ? { timeMin: Math.round(A.time / 60), massG: Math.round(A.mass * 10) / 10, zMax: A.zMax } : null,
    approved: PROJ.approved, prints: PROJ.prints, history: PROJ.history,
  };
}
async function projectFiles(json) {
  const files = [];
  if (RAW.stl && json.assets.stl) files.push({ name: json.assets.stl, bytes: RAW.stl.bytes });
  if (RAW.tex && json.assets.tex) files.push({ name: json.assets.tex, bytes: RAW.tex.bytes });
  if (BASE && json.assets.base) files.push({ name: json.assets.base, bytes: BASE.bytes });
  if (TPL && TPL.file && json.template) files.push({ name: json.template.file, bytes: new Uint8Array(await TPL.file.arrayBuffer()) });
  for (const pr of PROJ.prints) if (pr.photo && PHOTOS[pr.photo]) files.push({ name: pr.photo, bytes: PHOTOS[pr.photo] });
  const enc = new TextEncoder();
  for (const [k, nm] of [['mask', 'maska'], ['tex', 'tekstura']]) {
    const a = ASSETS[k];
    if (!a || (k === 'mask' && !P.text) || (k === 'tex' && P.tex !== 'image' && !(P.maskOn && P.maskType === 'image'))) continue;
    const meta = Object.assign({}, a); delete meta.data;
    files.push({ name: `izvor/${nm}.json`, bytes: enc.encode(JSON.stringify(meta)) }, { name: `izvor/${nm}.bin`, bytes: a.data });
  }
  return files;
}
// izračunata maska teksta i tekstura iz projekta (ako su sačuvane), da reljef bude tačno isti
function storedAsset(files, nm) {
  if (!files[`izvor/${nm}.json`] || !files[`izvor/${nm}.bin`]) return null;
  return Object.assign(JSON.parse(new TextDecoder().decode(files[`izvor/${nm}.json`])), { data: files[`izvor/${nm}.bin`] });
}
function saveProject(newVersion) {
  return job(async () => {
    if (!PROJ.name) PROJ.name = ($('#projName').value.trim() || 'Talas');
    if (newVersion) { PROJ.history.push({ version: PROJ.version, saved: PROJ.saved || today() }); PROJ.version++; PROJ.approved = null; }
    showProg(0.3, 'Pakujem projekat', false);
    const json = projectJSON(), bytes = await NP.packProject(json, await projectFiles(json));
    PROJ.saved = today(); saveProjMeta(); renderProj();
    await saveFile(projFileName(), bytes);
  });
}
$('#projSave').addEventListener('click', () => saveProject(false));
$('#projNew').addEventListener('click', () => saveProject(true));
$('#projApprove').addEventListener('click', () => {
  if (!G || !A) return;
  PROJ.approved = { version: PROJ.version, date: today(), fp: NP.fingerprint(G, A), talas: NP.TALAS_VERSION };
  saveProjMeta(); renderProj();
  toast(`${vtag(PROJ.version)} odobrena. Sačuvaj projekat da odobrenje ostane u fajlu.`);
});
$('#projOpen').addEventListener('click', () => $('#projFile').click());
$('#projFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) openProject(f); });
async function assetsFrom(proj, files) {
  const out = {};
  if (proj.assets && proj.assets.stl && files[proj.assets.stl]) { const r = await stlAsync(files[proj.assets.stl].slice().buffer); r.name = proj.assets.stl.split('/').pop(); out.stl = r; out.stlRaw = { name: r.name, bytes: files[proj.assets.stl] }; }
  if (proj.assets && proj.assets.tex && files[proj.assets.tex]) { const nm = proj.assets.tex.split('/').pop(); out.texRaw = { name: nm, bytes: files[proj.assets.tex] }; out.tex = storedAsset(files, 'tekstura') || await loadTexture(new File([files[proj.assets.tex]], nm)); }
  out.mask = storedAsset(files, 'maska');
  return out;
}
function openProject(file) {
  return job(async () => {
    showProg(0.05, 'Otvaram projekat', false);
    const { proj, files } = await NP.unpackProject(new Uint8Array(await file.arrayBuffer()));
    snapshot();
    P = sanitize(Object.assign({}, NP.DEFAULTS, proj.params));
    const as = await assetsFrom(proj, files);
    setAsset('stl', as.stl || null); RAW.stl = as.stlRaw || null;
    setAsset('tex', as.tex || null); RAW.tex = as.texRaw || null;
    if (as.mask && P.text) setAsset('mask', as.mask); else if (P.text) setAsset('mask', makeMask(P)); else setAsset('mask', null);
    if (proj.assets && proj.assets.base && files[proj.assets.base]) await setBase(proj.assets.base.split('/').pop(), files[proj.assets.base]);
    else { BASE = null; setAsset('base', null); renderBaseInfo(); }
    if (proj.joint && proj.joint.name) { const js = joints().filter((x) => x.name !== proj.joint.name); js.push(proj.joint); store.set(LS_J, js); }
    rollFromProject(proj.roll);
    PHOTOS = {};
    for (const k of Object.keys(files)) if (k.startsWith('foto/')) PHOTOS[k] = files[k];
    PROJ = { name: proj.name, version: proj.version || 1, prints: proj.prints || [], approved: proj.approved || null, history: proj.history || [], created: proj.created || today(), saved: proj.saved || '' };
    saveProjMeta();
    if (proj.template && files[proj.template.file]) await loadTemplateInner(new File([files[proj.template.file]], proj.template.name), { keep: true });
    else { TPL = null; renderTplInfo(); }
    PROJ.verify = proj.approved ? proj.approved.fp : proj.fingerprint;
    PROJ.verifyLabel = proj.approved ? `odobrenom ${vtag(proj.approved.version)}` : `sačuvanom ${vtag(PROJ.version)}`;
    PROJ.verifyTalas = proj.talas;
    if (REVIEW) closeReview();
    commit(); fitted = false; schedule(0);
    if (TPL) renderTplInfo();
    renderProj(); renderLog(); renderJoints();
    toast(`Otvoren ${proj.name} ${vtag(PROJ.version)}.`);
  });
}
function renderLog() {
  const ul = $('#plog');
  for (const img of ul.querySelectorAll('img[data-url]')) URL.revokeObjectURL(img.dataset.url);
  ul.innerHTML = PROJ.prints.map((pr, k) => {
    const url = pr.photo && PHOTOS[pr.photo] ? URL.createObjectURL(new Blob([PHOTOS[pr.photo]], { type: 'image/jpeg' })) : '';
    const est = pr.estMin ? ` (Talas: ${hm(pr.estMin * 60)})` : '';
    return `<li>${url ? `<img src="${url}" data-url="${url}" alt="Fotografija štampe">` : '<span></span>'}<div><b>${esc(pr.date)} · ${vtag(pr.version || PROJ.version)} · ${pr.ok ? 'uspelo' : 'nije uspelo'}</b><br>${pr.min ? `vreme ${hm(pr.min * 60)}${est}` : ''}${pr.note ? `<br>${esc(pr.note)}` : ''}${pr.photo && !PHOTOS[pr.photo] ? '<br><span class="mini">fotografija je u .talas fajlu</span>' : ''} <button class="btn sm quiet" type="button" data-logdel="${k}">Obriši</button></div></li>`;
  }).join('') || '<li><span></span><span class="mini">Još nema zapisa. Posle štampe upiši stvarno vreme, napomenu i fotografiju.</span></li>';
}
$('#logPhotoBtn').addEventListener('click', () => $('#logPhoto').click());
$('#logPhoto').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try { PHOTO_PENDING = await shrinkPhoto(f, 1600); $('#logPhotoName').textContent = `${f.name}, ${fmt(PHOTO_PENDING.length / 1024, 0)} KB`; }
  catch (err) { toast('Fotografija nije učitana.'); }
});
$('#logAdd').addEventListener('click', () => {
  const t = $('#logTime').value.trim(), m = /^(\d+)\s*[:h.]\s*(\d{1,2})/.exec(t), min = m ? +m[1] * 60 + +m[2] : /^\d+$/.test(t) ? +t : 0;
  const pr = { date: today(), version: PROJ.version, min, estMin: A ? Math.round(A.time / 60) : null, note: $('#logNote').value.trim(), ok: $('#logOk').checked, photo: null };
  if (PHOTO_PENDING) { pr.photo = `foto/${Date.now()}.jpg`; PHOTOS[pr.photo] = PHOTO_PENDING; }
  PROJ.prints.unshift(pr); saveProjMeta();
  PHOTO_PENDING = null; $('#logPhotoName').textContent = ''; $('#logTime').value = ''; $('#logNote').value = '';
  renderLog();
  toast(pr.photo ? 'Dodato u zapisnik. Sačuvaj projekat da fotografija ostane.' : 'Dodato u zapisnik.');
});
$('#plog').addEventListener('click', (e) => {
  const b = e.target.closest('[data-logdel]');
  if (!b) return;
  const pr = PROJ.prints.splice(+b.dataset.logdel, 1)[0];
  if (pr && pr.photo) delete PHOTOS[pr.photo];
  saveProjMeta(); renderLog();
});

/* ---------- poređenje sa drugom verzijom ---------- */
$('#projCmp').addEventListener('click', () => $('#cmpFile').click());
$('#cmpFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) compareWith(f); });
function compareWith(file) {
  return job(async () => {
    showProg(0.1, 'Otvaram drugu verziju', false);
    const { proj, files } = await NP.unpackProject(new Uint8Array(await file.arrayBuffer()));
    const pb = sanitize(Object.assign({}, NP.DEFAULTS, proj.params)), as = await assetsFrom(proj, files), assetsB = {};
    if (as.stl) assetsB.stl = as.stl;
    if (as.tex) assetsB.tex = as.tex;
    if (pb.text) assetsB.mask = as.mask || makeMask(pb);
    showProg(0.4, 'Poredim', false);
    const msg = { type: 'cmpver', pa: plain(), pb, assetsB, noStlB: !as.stl, noTexB: !as.tex, textB: !!pb.text };
    const m = await workerOr(msg, () => {
      const ab = Object.assign({}, ASSETS, assetsB);
      if (!as.stl) delete ab.stl; if (!as.tex) delete ab.tex; if (!pb.text) delete ab.mask;
      const ga = NP.generate(msg.pa, ASSETS), aa = NP.analyze(ga), gb = NP.generate(pb, ab), bb = NP.analyze(gb), delta = NP.pathDelta(ga, ASSETS, pb, ab).map((v) => -v);
      return { diff: NP.diffVersions(pb, ab, msg.pa, ASSETS, { ta: bb.time, tb: aa.time, ma: bb.mass, mb: aa.mass }), delta, secB: NP.shadeSection(pb, ab, 0), n: ga.x.length };
    });
    DIFF = { nameB: `${proj.name} ${vtag(proj.version || 1)}`, rows: m.diff.rows, jointSame: m.diff.jointSame, delta: m.delta, secB: m.secB, n: m.n };
    colorMode = 'diff';
    if (view && G) { view.colors(); view.reset(); }
    setMode('design');
    renderDiff(); drawAsm();
    showDock('diff', true);
  });
}
function renderDiff() {
  $('#dtDiff').hidden = !DIFF;
  if (!DIFF) { $('#diffCard').hidden = true; if (UI.dock === 'diff') showDock('checks'); return; }
  $('#diffCard').hidden = false;
  $('#diffTitle').textContent = `Trenutni dizajn prema ${DIFF.nameB}`;
  $('#diffT').innerHTML = `<tr><th>Šta</th><th>${esc(DIFF.nameB)}</th><th>Sada</th><th>Promena</th></tr>` +
    DIFF.rows.map((r) => `<tr><td>${esc(r.label)}</td><td>${esc(r.a)}</td><td>${esc(r.b)}</td><td>${esc(r.delta)}</td></tr>`).join('') +
    (DIFF.rows.length <= 1 ? '<tr><td colspan="4">Oblik i šara su isti.</td></tr>' : '');
}
$('#diffClose').addEventListener('click', () => { DIFF = null; renderDiff(); if (colorMode === 'diff') colorMode = 'height'; if (view && G) { view.colors(); view.draw(); } setMode('design'); drawAsm(); });

/* ---------- biblioteka uzoraka (IndexedDB, ostaje u pregledaču) ---------- */
const IDB = { db: null, urls: [] };
function idb() {
  return new Promise((res, rej) => {
    if (IDB.db) return res(IDB.db);
    if (!window.indexedDB) return rej(new Error('Ovaj pregledač ne čuva biblioteku.'));
    const rq = indexedDB.open('talas', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('samples', { keyPath: 'id', autoIncrement: true });
    rq.onsuccess = () => { IDB.db = rq.result; res(IDB.db); };
    rq.onerror = () => rej(rq.error || new Error('Biblioteka nije dostupna.'));
  });
}
const idbReq = (mode, fn) => idb().then((db) => new Promise((res, rej) => { const st = db.transaction('samples', mode).objectStore('samples'), rq = fn(st); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }));
const libAll = () => idbReq('readonly', (s) => s.getAll());
const libPut = (rec) => idbReq('readwrite', (s) => s.put(rec));
const libDel = (id) => idbReq('readwrite', (s) => s.delete(id));
let LIBP = { off: null, on: null }, LIBSEL = new Set(), LIBCACHE = [];
const jpg = (bytes) => URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
async function libRender() {
  const grid = $('#libGrid');
  for (const u of IDB.urls) URL.revokeObjectURL(u);
  IDB.urls = [];
  try { LIBCACHE = (await libAll()).sort((a, b) => b.id - a.id); }
  catch (err) { grid.innerHTML = `<p class="mini">${esc(err.message || 'Biblioteka nije dostupna.')}</p>`; return; }
  grid.innerHTML = LIBCACHE.map((r) => {
    const uo = r.off ? jpg(r.off) : '', un = r.on ? jpg(r.on) : '';
    if (uo) IDB.urls.push(uo); if (un) IDB.urls.push(un);
    return `<div class="libcard"><div class="pair">${uo ? `<img src="${uo}" alt="Ugašeno">` : '<span></span>'}${un ? `<img src="${un}" alt="Upaljeno">` : '<span></span>'}</div><b>${esc(r.filament || 'filament?')}</b><span>${esc(r.meta || '')}</span>${r.note ? `<span>${esc(r.note)}</span>` : ''}<span class="mini">${esc(r.date)}</span><label><input type="checkbox" data-libsel="${r.id}" ${LIBSEL.has(r.id) ? 'checked' : ''}> uporedi</label><button class="btn quiet" type="button" data-libdel="${r.id}">Obriši</button></div>`;
  }).join('') || '<p class="mini">Biblioteka je prazna.</p>';
  $('#libCmp').disabled = LIBSEL.size !== 2;
}
function libPrefill() {
  if (!$('#libFil').value && TPL) $('#libFil').value = TPL.summary.mc.filament.name;
  if (!$('#libMeta').value) $('#libMeta').value = `${P.doubleWall ? (P.dwZone > 0 ? `dupli zid do ${fmt(P.dwZone, 0)} mm` : 'dupli zid') : 'jedan zid'}, linija ${fmt(P.lineW, 2)} mm, sloj ${fmt(P.layer, 2)} mm, ${NP.bulbOf(P).name}`;
}
const libPhotoLabel = () => { $('#libPhotos').textContent = `Ugašeno: ${LIBP.off ? 'izabrano' : '—'} · Upaljeno: ${LIBP.on ? 'izabrano' : '—'}`; };
for (const [btn, inp, key] of [['#libOffBtn', '#libOff', 'off'], ['#libOnBtn', '#libOn', 'on']]) {
  $(btn).addEventListener('click', () => { libPrefill(); $(inp).click(); });
  $(inp).addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try { LIBP[key] = await shrinkPhoto(f, 1400); libPhotoLabel(); } catch (err) { toast('Fotografija nije učitana.'); }
  });
}
$('#libAdd').addEventListener('click', async () => {
  if (!LIBP.off && !LIBP.on) { toast('Izaberi bar jednu fotografiju uzorka.'); return; }
  libPrefill();
  try {
    await libPut({ date: today(), filament: $('#libFil').value.trim(), meta: $('#libMeta').value.trim(), note: $('#libNote').value.trim(), project: PROJ.name ? `${PROJ.name} ${vtag(PROJ.version)}` : '', off: LIBP.off, on: LIBP.on });
    LIBP = { off: null, on: null }; libPhotoLabel(); $('#libNote').value = '';
    await libRender(); toast('Uzorak sačuvan u biblioteci.');
  } catch (err) { toast('Uzorak nije sačuvan: ' + (err.message || err)); }
});
$('#libGrid').addEventListener('change', (e) => {
  const c = e.target.closest('[data-libsel]');
  if (!c) return;
  const id = +c.dataset.libsel;
  if (c.checked) { LIBSEL.add(id); if (LIBSEL.size > 2) { LIBSEL.delete([...LIBSEL][0]); libRender(); } } else LIBSEL.delete(id);
  $('#libCmp').disabled = LIBSEL.size !== 2;
});
$('#libGrid').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-libdel]');
  if (!b) return;
  if (!(await confirmDlg('Obrisati uzorak?', ['Fotografije i podaci uzorka se brišu iz ovog pregledača.'], 'Obriši'))) return;
  LIBSEL.delete(+b.dataset.libdel); await libDel(+b.dataset.libdel); libRender();
});
$('#libCmp').addEventListener('click', () => {
  const rs = LIBCACHE.filter((r) => LIBSEL.has(r.id));
  if (rs.length !== 2) return;
  const urls = [];
  const fig = (bytes, cap) => { if (!bytes) return `<figure><figcaption>${esc(cap)}: nema fotografije</figcaption></figure>`; const u = jpg(bytes); urls.push(u); return `<figure style="margin:0"><img src="${u}" alt="${esc(cap)}"><figcaption>${esc(cap)}</figcaption></figure>`; };
  $('#vTitle').textContent = 'Poređenje uzoraka';
  $('#vBody').innerHTML = `<div class="vgrid">${rs.map((r) => `<div><b>${esc(r.filament || '')}</b><p class="mini">${esc(r.meta || '')}${r.note ? ' · ' + esc(r.note) : ''}</p></div>`).join('')}` +
    rs.map((r) => fig(r.off, 'ugašeno')).join('') + rs.map((r) => fig(r.on, 'upaljeno')).join('') + '</div>';
  const vw = $('#viewer'), done = () => { vw.removeEventListener('close', done); hideDlg(vw); for (const u of urls) URL.revokeObjectURL(u); };
  vw.addEventListener('close', done);
  showDlg(vw);
  $('#vClose').onclick = done;
});
$('#viewer').addEventListener('click', (e) => { if (e.target.id === 'viewer') hideDlg($('#viewer')); });
$('#libExp').addEventListener('click', async () => {
  try {
    const all = await libAll(), files = [], meta = [];
    for (const r of all) {
      const m = { id: r.id, date: r.date, filament: r.filament, meta: r.meta, note: r.note, project: r.project };
      if (r.off) { m.off = `uzorci/${r.id}-ugaseno.jpg`; files.push({ name: m.off, bytes: r.off }); }
      if (r.on) { m.on = `uzorci/${r.id}-upaljeno.jpg`; files.push({ name: m.on, bytes: r.on }); }
      meta.push(m);
    }
    files.unshift({ name: 'biblioteka.json', bytes: new TextEncoder().encode(JSON.stringify({ app: 'talas-biblioteka', v: 1, samples: meta }, null, 1)) });
    await saveFile('talas-biblioteka.zip', NP.zipMany(files));
  } catch (err) { toast('Izvoz nije uspeo: ' + (err.message || err)); }
});
$('#libImp').addEventListener('click', () => $('#libFile').click());
$('#libFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const ents = NP.readZip(new Uint8Array(await f.arrayBuffer())), files = {};
    for (const en of ents) files[en.name] = await NP.entryData(en);
    const j = JSON.parse(new TextDecoder().decode(files['biblioteka.json']));
    let n = 0;
    for (const m of j.samples || []) { await libPut({ date: m.date, filament: m.filament, meta: m.meta, note: m.note, project: m.project, off: m.off ? files[m.off] : null, on: m.on ? files[m.on] : null }); n++; }
    await libRender(); toast(`Uvezeno ${n} uzoraka.`);
  } catch (err) { toast('To nije Talas biblioteka (.zip).'); }
});

/* ---------- trošak lampe (RSD) ---------- */
const LS_COST = 'talas.cost.v1';
let COST = Object.assign({ filKg: 0, waste: 5, baseG: 0, baseH: 0, baseKg: 0, printerHour: 0, assemblyMin: 0, hourRate: 0, batch: 10,
  parts: [{ name: 'Grlo E27', rsd: 0 }, { name: 'Kabl sa utikačem', rsd: 0 }, { name: 'Prekidač', rsd: 0 }, { name: 'Ambalaža', rsd: 0 }] }, store.get(LS_COST) || {});
const COSTF = [['filKg', 'Filament abažura, RSD/kg'], ['waste', 'Otpad i čišćenje, %'], ['baseG', 'Postolje: masa, g'], ['baseH', 'Postolje: štampa, h'], ['baseKg', 'Filament postolja, RSD/kg'],
  ['printerHour', 'Struja i habanje, RSD/h'], ['assemblyMin', 'Sklapanje, min'], ['hourRate', 'Moj rad, RSD/h'], ['batch', 'Serija, komada']];
const rsd = (v) => `${Math.round(v).toLocaleString('sr-RS')} RSD`;
function renderCostInputs() {
  $('#costIn').innerHTML = COSTF.map(([k, l]) => `<span class="lh"><label for="cost-${k}">${esc(l)}</label>${infoBtn('cost-' + k, l)}</span><input type="number" id="cost-${k}" data-cost="${k}" min="0" step="any" inputmode="decimal" value="${+COST[k] || 0}">`).join('') +
    COST.parts.map((q, i) => `<span class="lh"><label for="cost-p${i}">${esc(q.name)}, RSD</label>${infoBtn('cost-part', q.name)}</span><input type="number" id="cost-p${i}" data-part="${i}" min="0" step="any" inputmode="decimal" value="${+q.rsd || 0}">`).join('');
}
function renderCost() {
  if (!A || !$('#costSec').open) return;
  const c = NP.costCalc({ mass: A.mass, time: A.time }, COST);
  $('#costT').innerHTML = [['Filament abažura', `${fmt(A.mass * (1 + COST.waste / 100), 0)} g`, c.shadeFil], ['Filament postolja', `${fmt(COST.baseG * (1 + COST.waste / 100), 0)} g`, c.baseFil],
    ['Štampač', `${fmt(c.hours, 1)} h`, c.machine], ['Delovi', '', c.parts], ['Sklapanje', `${fmt(COST.assemblyMin, 0)} min`, c.labor]]
    .map(([l, q, v]) => `<tr><td>${esc(l)}</td><td>${esc(q)}</td><td>${rsd(v)}</td></tr>`).join('') +
    `<tr><th>Jedna lampa</th><th>${fmt(c.hours, 1)} h štampe</th><th>${rsd(c.piece)}</th></tr><tr><th>Serija od ${c.n}</th><th>${fmt(c.batchHours, 0)} h štampe</th><th>${rsd(c.batch)}</th></tr>` +
    (c.missing ? '<tr><td colspan="3" class="errt">Upiši cenu filamenta abažura (RSD/kg).</td></tr>' : '');
}
$('#costIn').addEventListener('input', (e) => {
  const t = e.target, v = Math.max(0, +t.value || 0);
  if (t.dataset.cost) COST[t.dataset.cost] = v; else if (t.dataset.part != null) COST.parts[+t.dataset.part].rsd = v; else return;
  store.set(LS_COST, COST); renderCost();
});
$('#costSec').addEventListener('toggle', () => renderCost());
$('#costWalls').addEventListener('click', async () => {
  const z = P.dwZone > 0 ? P.dwZone : 15, p = plain(), tb = $('#costWT');
  const variants = [{ label: 'Jedan zid', o: { doubleWall: false } }, { label: `Dupli do ${fmt(z, 0)} mm`, o: { doubleWall: true, dwZone: z } }, { label: 'Dupli ceo', o: { doubleWall: true, dwZone: 0 } }];
  tb.hidden = false; tb.innerHTML = '<tr><td>Računam…</td></tr>';
  try {
    const m = await workerOr({ type: 'cmp', p, variants }, () => ({ out: variants.map((v) => { const a = NP.analyze(NP.generate(Object.assign({}, p, v.o), ASSETS)); return { label: v.label, time: a.time, mass: a.mass }; }) }));
    const base = NP.costCalc(m.out[0], COST).piece;
    tb.innerHTML = '<tr><th>Zid</th><th>Masa</th><th>Štampa</th><th>Po lampi</th></tr>' + m.out.map((r) => { const c = NP.costCalc(r, COST).piece; return `<tr><td>${esc(r.label)}</td><td>${fmt(r.mass, 0)} g</td><td>${hm(r.time)}</td><td>${rsd(c)}${c > base + 0.5 ? ` (+${rsd(c - base)})` : ''}</td></tr>`; }).join('');
  } catch (err) { tb.innerHTML = `<tr><td>${esc(err.message)}</td></tr>`; }
});

/* ---------- posle svakog proračuna ---------- */
function afterRecompute() {
  renderJoints();
  if ($('#filSec').open) renderFil(); else renderFilNow();
  refreshStand();
  scheduleAsm();
  renderTime();
  renderCost();
  if (TRIAL) { TRIAL.pending = false; renderTrial(); }
  if (DIFF && G && DIFF.n !== G.x.length) { DIFF.delta = null; if (colorMode === 'diff') { colorMode = 'height'; if (view) view.colors(); } }
  if (PROJ.verify && G && A) {
    const same = NP.sameFingerprint(PROJ.verify, NP.fingerprint(G, A));
    toast(same ? `Putanja je ista kao u ${PROJ.verifyLabel}.` : `Pažnja: putanja se razlikuje od ${PROJ.verifyLabel}` + (PROJ.verifyTalas && PROJ.verifyTalas !== NP.TALAS_VERSION ? ` (napravljena u Talas ${PROJ.verifyTalas}, sada ${NP.TALAS_VERSION}).` : '.'));
    PROJ.verify = null;
  }
  renderProj();
}

/* ---------- start ---------- */
fillPresets();
startWorker();
twStart();
renderJoints(); renderBaseInfo(); renderCostInputs(); renderProj(); renderLog(); libRender(); renderFil();
syncControls();
// početni ekran: lampa kakva će biti (Izgled, sijalica upaljena); tehnički prikaz je na jedan klik (Putanja)
setMode(view && view.hasSurface ? 'render' : 'design');
if (P.text) refreshMask(true); else schedule(0);
