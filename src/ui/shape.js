/* UI: silueta — presek po visini, dubina rebara i talasa po visini, gornji rub, prelaz abažur–postolje */
const SK_KINDS = [[0, 'Krug'], [1, 'Oval'], [2, 'Poligon'], [3, 'Latice']];
const SK_COLS = ['--mut', '--slate', '--warn', '--ok', '--red', '--tplc'];
// parametri a i b za svaku vrstu: [oznaka, min, max, korak, podrazumevano, prikazni množilac, jedinica]
const SK_PAR = {
  1: [['bok/front', 0.3, 1, 0.01, 0.9, 1, '×'], null],
  2: [['strana', 3, 12, 1, 6, 1, ''], ['zaobljeno', 0, 1, 0.05, 0.3, 1, '']],
  3: [['latica', 2, 24, 1, 3, 1, ''], ['dubina', 0, 40, 0.5, 0.06, 100, '%']],
};
let skHover = -1;
const skKeys = () => NP.cleanKeys(P.secKeys);
const skName = (i, n) => (n === 1 ? 'Presek' : i === 0 ? 'Dole' : i === n - 1 ? 'Vrh' : n === 3 ? 'Sredina' : `Presek ${i + 1}`);
const shapeBox = (id) => { const el = $(id); return el && !el.closest('[hidden]') && el.clientWidth ? el : null; };

function renderSkRows(force) {
  const box = $('#skList');
  if (!box || (!force && box.contains(document.activeElement))) return;
  // redovi su uvek u redosledu po visini; P.secKeys se drži u istom redosledu da indeks reda odgovara
  const ks = skKeys(), n = ks.length;
  P.secKeys = ks.map((q) => q.slice());
  box.innerHTML = ks.map((k, i) => {
    const par = SK_PAR[k[1]] || [null, null];
    const num = (f, d, v) => `<label>${esc(d[0])} <input type="number" data-f="${f}" min="${d[1]}" max="${d[2]}" step="${d[3]}" value="${+(v * d[5]).toFixed(3)}" inputmode="decimal">${d[6] ? ' ' + d[6] : ''}</label>`;
    return `<div class="skrow" data-i="${i}"><span class="skname"><i style="background:var(${SK_COLS[i % SK_COLS.length]})"></i>${esc(skName(i, n))}</span>` +
      `<label>na <input type="number" data-f="0" min="0" max="100" step="1" value="${Math.round(k[0] * 1000) / 10}" inputmode="decimal"> %</label>` +
      `<select data-f="1" aria-label="Vrsta preseka">${SK_KINDS.map(([v, l]) => `<option value="${v}"${v === k[1] ? ' selected' : ''}>${l}</option>`).join('')}</select>` +
      (par[0] ? num(2, par[0], k[2]) : '') + (par[1] ? num(3, par[1], k[3]) : '') +
      (k[1] ? `<label>zaokret <input type="number" data-f="4" min="-180" max="180" step="1" value="${Math.round(k[4])}" inputmode="decimal"> °</label>` : '') +
      (n > 1 ? `<button class="btn sm quiet" type="button" data-del="${i}" aria-label="Ukloni presek">×</button>` : '') + '</div>';
  }).join('');
}
function drawSecKeys(noRows) {
  const svg = shapeBox('#skSvg');
  if (!svg) return;
  if (!noRows) renderSkRows(false);
  const W = svg.clientWidth, H = svg.clientHeight, ks = skKeys(), outs = [];
  let rMax = 1;
  for (const k of ks) { const o = NP.outlineAt(P, ASSETS, Math.max(0.01, k[0] * P.H), 180); outs.push(o); for (let j = 0; j < o.length; j += 2) rMax = Math.max(rMax, Math.hypot(o[j], o[j + 1])); }
  const k = (Math.min(W, H) / 2 - 16) / rMax, cx = W / 2, cy = H / 2;
  const path = (o) => { let d = ''; for (let j = 0; j < o.length; j += 2) d += (j ? 'L' : 'M') + (cx + o[j] * k).toFixed(1) + ' ' + (cy - o[j + 1] * k).toFixed(1); return d + 'Z'; };
  let s = `<line x1="${cx}" x2="${cx}" y1="6" y2="${H - 6}" stroke="var(--line)" stroke-dasharray="3 4"/><line x1="6" x2="${W - 6}" y1="${cy}" y2="${cy}" stroke="var(--line)" stroke-dasharray="3 4"/>`;
  outs.forEach((o, i) => {
    const hot = i === skHover;
    s += `<path d="${path(o)}" fill="none" stroke="var(${SK_COLS[i % SK_COLS.length]})" stroke-width="${hot ? 3 : 1.6}"${hot || skHover < 0 ? '' : ' opacity=".45"'}/>`;
  });
  s += `<text x="${cx}" y="${H - 4}" text-anchor="middle" font-size="11" fill="var(--mut)">spreda</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = s;
  const info = $('#skInfo');
  if (info) info.textContent = ks.map((q, i) => `${skName(i, ks.length)} ${fmt(q[0] * P.H, 0)} mm`).join(' · ');
}
function skSet(ks, rows) {
  P.secKeys = ks.map((q) => [Math.round(q[0] * 1000) / 1000, q[1], Math.round(q[2] * 1000) / 1000, Math.round(q[3] * 10000) / 10000, Math.round(q[4] * 10) / 10]);
  onParamChanged('secKeys');
  if (rows) renderSkRows(true);
  drawSecKeys();
  schedule(90);
}
document.addEventListener('input', (e) => {
  const inp = e.target.closest && e.target.closest('#skList input[data-f]');
  if (!inp || inp.value === '') return;
  const i = +inp.closest('.skrow').dataset.i, f = +inp.dataset.f, ks = (Array.isArray(P.secKeys) ? P.secKeys : []).map((q) => q.slice()), v = Number(inp.value);
  if (!isFinite(v) || !ks[i]) return;
  snapshot();
  const lim = (a, b) => Math.min(b, Math.max(a, v));
  if (f === 0) ks[i][0] = lim(0, 100) / 100;
  else if (f === 4) ks[i][4] = lim(-180, 180);
  else { const d = (SK_PAR[ks[i][1]] || [])[f - 2]; if (!d) return; ks[i][f] = Math.min(d[2], Math.max(d[1], v)) / d[5]; }
  // redosled po visini se sredi kad se polje napusti, da se red ne pomera dok kucaš
  P.secKeys = ks;
  onParamChanged('secKeys');
  drawSecKeys(true);
  schedule(90);
});
document.addEventListener('change', (e) => {
  const el = e.target.closest && e.target.closest('#skList [data-f]');
  if (!el) return;
  const i = +el.closest('.skrow').dataset.i, f = +el.dataset.f, raw = (Array.isArray(P.secKeys) ? P.secKeys : []).map((q) => q.slice());
  if (f === 1 && raw[i]) {
    snapshot();
    const kind = +el.value, par = SK_PAR[kind] || [null, null];
    raw[i][1] = kind; raw[i][2] = par[0] ? par[0][4] : 1; raw[i][3] = par[1] ? par[1][4] : 0;
  }
  // redovi se ponovo crtaju samo ako se promenio redosled ili vrsta, da klik na sledeće polje ne propadne
  const sorted = raw.slice().sort((a, b) => a[0] - b[0]);
  skSet(sorted, f === 1 || sorted.some((q, j) => q !== raw[j]));
  commit();
});
document.addEventListener('click', (e) => {
  if (e.target.id === 'skAdd') {
    const ks = skKeys().map((q) => q.slice());
    let gi = 0, gap = -1;
    for (let i = 0; i + 1 < ks.length; i++) if (ks[i + 1][0] - ks[i][0] > gap) { gap = ks[i + 1][0] - ks[i][0]; gi = i; }
    snapshot();
    if (ks.length === 1) ks.push(ks[0][0] < 0.5 ? [1, 0, 1, 0, 0] : [0, 0, 1, 0, 0]);
    else ks.splice(gi + 1, 0, [(ks[gi][0] + ks[gi + 1][0]) / 2].concat(ks[gi].slice(1)));
    skSet(ks.sort((a, b) => a[0] - b[0]), true);
    commit();
    return;
  }
  const del = e.target.closest && e.target.closest('#skList [data-del]');
  if (del) { const ks = skKeys(); if (ks.length < 2) return; snapshot(); ks.splice(+del.dataset.del, 1); skSet(ks, true); commit(); }
});
document.addEventListener('pointerover', (e) => {
  const row = e.target.closest && e.target.closest('#skList .skrow'), i = row ? +row.dataset.i : -1;
  if (i !== skHover && (row || (e.target.closest && !e.target.closest('#skList')))) { skHover = i; drawSecKeys(true); }
});

/* ---------- kriva dubine po visini: velika rebra, fina rebra, talas po Z ---------- */
let dcKey = 'ribCurve', dcDrag = -1;
const DC_LAB = { ribCurve: 'Velika rebra', fineCurve: 'Fina rebra', waveCurve: 'Talas po Z' };
function dcGeom() {
  const svg = $('#dcSvg'), W = svg.clientWidth, H = svg.clientHeight, pad = { l: 34, r: 12, t: 12, b: 24 };
  const X = (m) => pad.l + ((W - pad.l - pad.r) * m) / 1.5, Y = (u) => H - pad.b - (H - pad.t - pad.b) * u;
  const toM = (px) => ((px - pad.l) / (W - pad.l - pad.r)) * 1.5, toU = (py) => (H - pad.b - py) / (H - pad.t - pad.b);
  return { svg, W, H, pad, X, Y, toM, toU, pts: NP.cleanCurve(P[dcKey]) };
}
function curvePath(g, pts) {
  const f = NP.monotone(pts);
  let d = '';
  for (let s = 0; s <= 100; s++) { const u = s / 100; d += (s ? 'L' : 'M') + g.X(Math.max(0, Math.min(1.5, f(u)))).toFixed(1) + ' ' + g.Y(u).toFixed(1); }
  return d;
}
function drawDepthCurves() {
  const svg = shapeBox('#dcSvg');
  $('#dcTab') && $('#dcTab').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === dcKey)));
  const wb = $('#dcWaveBox');
  if (wb) { wb.hidden = dcKey !== 'waveCurve'; $('#dcWaveOn').checked = !!P.waveCurveOn; }
  if (!svg) return;
  const g = dcGeom();
  let s = `<line x1="${g.X(1)}" x2="${g.X(1)}" y1="${g.pad.t}" y2="${g.H - g.pad.b}" stroke="var(--line)" stroke-dasharray="4 4"/>` +
    `<line x1="${g.X(0)}" x2="${g.X(0)}" y1="${g.pad.t}" y2="${g.H - g.pad.b}" stroke="var(--line)"/>`;
  const lab = (x, y, t, a) => `<text x="${x}" y="${y}" font-size="11" text-anchor="${a || 'middle'}" fill="var(--mut)">${esc(t)}</text>`;
  s += lab(g.X(0), g.H - 6, '0') + lab(g.X(1), g.H - 6, '1×') + lab(g.X(1.5) - 2, g.H - 6, '1,5×', 'end');
  s += lab(g.pad.l - 5, g.Y(0) + 4, '0', 'end') + lab(g.pad.l - 5, g.Y(1) + 4, fmt(P.H, 0), 'end');
  // visina najšireg dela i ključnih preseka, da se vidi gde je kriva na lampi
  try {
    const st = NP.designStats(P, ASSETS), uz = st.maxZ / Math.max(1, P.H);
    s += `<line x1="${g.X(0)}" x2="${g.X(1.5)}" y1="${g.Y(uz)}" y2="${g.Y(uz)}" stroke="var(--line)" stroke-dasharray="2 5"/>` + lab(g.X(1.5) - 2, g.Y(uz) - 4, `najšire, ${fmt(st.maxZ, 0)} mm`, 'end');
  } catch (e) { /* bez oznake */ }
  if (P.section === 'blend') for (const k of skKeys()) if (k[0] > 0.01 && k[0] < 0.99) s += `<line x1="${g.X(0)}" x2="${g.X(0) + 10}" y1="${g.Y(k[0])}" y2="${g.Y(k[0])}" stroke="var(--slate)" stroke-width="2"/>`;
  for (const key of Object.keys(DC_LAB)) if (key !== dcKey) s += `<path d="${curvePath(g, NP.cleanCurve(P[key]))}" fill="none" stroke="var(--mut)" stroke-width="1" stroke-dasharray="5 4" opacity=".6"/>`;
  s += `<path d="${curvePath(g, g.pts)}" fill="none" stroke="var(--slate)" stroke-width="2.2"/>`;
  g.pts.forEach((q, i) => {
    s += `<circle cx="${g.X(q[1])}" cy="${g.Y(q[0])}" r="16" fill="transparent" data-i="${i}" style="cursor:grab"/>`;
    s += `<circle cx="${g.X(q[1])}" cy="${g.Y(q[0])}" r="6" fill="var(--bg)" stroke="var(--slate)" stroke-width="2.4" pointer-events="none"/>`;
  });
  svg.setAttribute('viewBox', `0 0 ${g.W} ${g.H}`);
  svg.innerHTML = s;
  const f = NP.monotone(g.pts);
  let mx = 0, uz = 0;
  for (let k = 0; k <= 200; k++) { const v = f(k / 200); if (v > mx) { mx = v; uz = k / 200; } }
  const at = `${fmt(uz * P.H, 0)} mm`;
  let t = '';
  if (dcKey === 'ribCurve') t = P.ribDepth ? `${P.ribN} velikih rebara, najdublje ${fmt(Math.abs(P.ribDepth) * mx, 1)} mm na ${at}.` : 'Postavi dubinu velikih rebara iznad, pa kriva menja oblik.';
  else if (dcKey === 'fineCurve') t = P.fineDepth ? `${P.fineN} finih rebara, najdublje ${fmt(Math.abs(P.fineDepth) * mx, 2)} mm na ${at}.` : 'Postavi dubinu finih rebara iznad, pa kriva menja oblik.';
  else t = P.pattern === 'none' ? 'Šara je isključena.' : P.waveCurveOn ? `Talas po Z najviše ${fmt(P.amp * mx, 2)} mm na ${at}; oblik zida se ne menja.` : 'Kriva je sačuvana, ali amplituda talasa je ista po celoj visini dok ne uključiš kvačicu.';
  $('#dcInfo').textContent = t;
}
function dcSet(pts) {
  P[dcKey] = pts.map((q) => [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000]);
  if (dcKey === 'waveCurve' && !P.waveCurveOn) P.waveCurveOn = true;
  onParamChanged(dcKey);
  drawDepthCurves();
  schedule(60);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('#dcTab button');
  if (b) { dcKey = b.dataset.v; drawDepthCurves(); }
});
document.addEventListener('change', (e) => {
  if (e.target.id !== 'dcWaveOn') return;
  snapshot(); P.waveCurveOn = e.target.checked; commit(); schedule(0);
});
document.addEventListener('pointerdown', (e) => {
  const svg = e.target.closest && e.target.closest('#dcSvg');
  if (!svg) return;
  const g = dcGeom(), r = svg.getBoundingClientRect(), hit = e.target.dataset && e.target.dataset.i != null ? +e.target.dataset.i : -1;
  snapshot();
  if (hit >= 0) { dcDrag = hit; svg.setPointerCapture(e.pointerId); e.preventDefault(); return; }
  const u = Math.min(0.99, Math.max(0.01, g.toU(e.clientY - r.top))), m = Math.min(1.5, Math.max(0, g.toM(e.clientX - r.left)));
  if (g.pts.some((q) => Math.abs(q[0] - u) < 0.03)) return;
  const pts = g.pts.concat([[u, m]]).sort((a, b) => a[0] - b[0]);
  dcSet(pts);
  dcDrag = pts.findIndex((q) => q[0] === u);
  svg.setPointerCapture(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (dcDrag < 0) return;
  const g = dcGeom(), r = g.svg.getBoundingClientRect(), pts = g.pts.map((q) => q.slice()), i = dcDrag;
  if (i >= pts.length) return;
  let u = g.toU(e.clientY - r.top);
  const m = Math.min(1.5, Math.max(0, g.toM(e.clientX - r.left)));
  if (i === 0) u = 0; else if (i === pts.length - 1) u = 1; else u = Math.min(pts[i + 1][0] - 0.01, Math.max(pts[i - 1][0] + 0.01, u));
  pts[i] = [u, m];
  dcSet(pts);
});
document.addEventListener('pointerup', () => { if (dcDrag >= 0) { dcDrag = -1; commit(); drawDepthCurves(); } });
document.addEventListener('dblclick', (e) => {
  if (!e.target.closest || !e.target.closest('#dcSvg') || e.target.dataset.i == null) return;
  const pts = NP.cleanCurve(P[dcKey]), i = +e.target.dataset.i;
  if (pts.length <= 2 || i === 0 || i === pts.length - 1) { toast('Krajnje tačke ostaju; dodaj tačku klikom na prazno.'); return; }
  snapshot(); pts.splice(i, 1); dcSet(pts); commit();
});

/* ---------- gornji rub: pogled odozgo i slobodan otvor ---------- */
function drawRim() {
  const svg = shapeBox('#rimSvg');
  if (!svg) return;
  let ri, st;
  try { ri = NP.rimInfo(P, ASSETS); st = NP.designStats(P, ASSETS); } catch (e) { return; }
  const W = svg.clientWidth, H = svg.clientHeight, wide = NP.outlineAt(P, ASSETS, Math.max(0.01, st.maxZ), 180), bulb = NP.bulbOf(P);
  let rMax = st.maxD / 2;
  for (let j = 0; j < ri.outer.length; j += 2) rMax = Math.max(rMax, Math.hypot(ri.outer[j], ri.outer[j + 1]));
  const k = (Math.min(W, H) / 2 - 18) / rMax, cx = W / 2, cy = H / 2;
  const path = (o) => { let d = ''; for (let j = 0; j < o.length; j += 2) d += (j ? 'L' : 'M') + (cx + o[j] * k).toFixed(1) + ' ' + (cy - o[j + 1] * k).toFixed(1); return d + 'Z'; };
  let s = `<path d="${path(wide)}" fill="none" stroke="var(--line)" stroke-width="1.2" stroke-dasharray="4 4"/>`;
  s += `<path d="${path(ri.outer)}${path(ri.inner)}" fill="color-mix(in srgb,var(--slate) 40%,transparent)" fill-rule="evenodd" stroke="var(--slate)" stroke-width="1"/>`;
  const lamp = P.base === 'own' && P.hole !== 'none';
  if (lamp) s += `<circle cx="${cx}" cy="${cy}" r="${(bulb.D / 2) * k}" fill="color-mix(in srgb,#ffd27a 35%,transparent)" stroke="#c58a12" stroke-width="1.2"/>`;
  const ok = !lamp || ri.free >= bulb.D + 2 * P.bulbMargin;
  s += `<circle cx="${cx}" cy="${cy}" r="${(ri.free / 2) * k}" fill="none" stroke="var(${ok ? '--ok' : '--red'})" stroke-width="1.6" stroke-dasharray="5 3"/>`;
  const a = ri.thFree, lx = cx + Math.cos(a) * (ri.free / 2) * k, ly = cy - Math.sin(a) * (ri.free / 2) * k, mx = cx - Math.cos(a) * (ri.free / 2) * k, my = cy + Math.sin(a) * (ri.free / 2) * k;
  s += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${lx.toFixed(1)}" y2="${ly.toFixed(1)}" stroke="var(${ok ? '--ok' : '--red'})" stroke-width="1.2"/>`;
  s += `<text x="${cx}" y="${cy - 6}" text-anchor="middle" font-size="12" fill="var(--ink)" paint-order="stroke" stroke="var(--bg)" stroke-width="3">otvor Ø${fmt(ri.free, 1)}</text>`;
  s += `<text x="${cx}" y="${H - 4}" text-anchor="middle" font-size="11" fill="var(--mut)">spreda · isprekidano: najširi deo Ø${fmt(st.maxD, 0)}</text>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = s;
  const parts = [];
  if (P.rim === 'wave') parts.push(P.pattern === 'none' ? 'Rub je ravan (bez šare).' : P.rampOut > 0 ? `Talas se smiruje u poslednjih ${fmt(P.rampOut, 1)} mm.` : `Rub prati talas: ivica ide gore-dole ${fmt(ri.edgeWave, 1)} mm.`);
  else if (P.rim === 'flat') parts.push(`Ravan rub: talas i reljef se smiruju u poslednjih ${fmt(P.rimH, 1)} mm.`);
  else { const ang = Math.atan((1.5 * P.rimIn) / Math.max(0.5, P.rimH)) / (Math.PI / 180); parts.push(`Rub je uvučen ${fmt(P.rimIn, 1)} mm u poslednjih ${fmt(P.rimH, 1)} mm, nagib do ${fmt(ang, 0)}°${ang > 45 ? ' (strmo: povećaj visinu ruba)' : ''}.`); }
  parts.push(`Slobodan otvor Ø${fmt(ri.free, 1)} mm (krug na osi)` + (ri.reach - ri.free > 1 ? `, iznutra do Ø${fmt(ri.reach, 1)}` : '') + `, spolja Ø${fmt(ri.outD, 1)}.`);
  if (lamp) parts.push(ok ? `${bulb.name} Ø${fmt(bulb.D, 0)} prolazi, ${fmt((ri.free - bulb.D) / 2, 1)} mm po strani.` : `${bulb.name} Ø${fmt(bulb.D, 0)} ne prolazi kroz otvor sa rezervom za prste.`);
  $('#rimInfo').textContent = parts.join(' ');
}

/* ---------- prelaz abažur – postolje ---------- */
const JOIN_LAB = { flush: 'u istoj liniji', over: 'abažur prelazi preko', reveal: 'vidi se obod postolja' };
let joinMemo = null;
function joinState() {
  if (!BASE) return null;
  const seat = JM && JM.seat != null ? JM.seat : BASE.H;
  if (!joinMemo || joinMemo.base !== BASE || Math.abs(joinMemo.seat - seat) > 1e-6) joinMemo = { base: BASE, seat, j0: NP.junctionTarget(BASE, seat, 'flush', 0) };
  if (!joinMemo.j0) return null;
  const rb = joinMemo.j0.rb, g = Math.max(0, P.joinGap);
  return { rb, seat, target: P.joinStyle === 'over' ? rb + g : P.joinStyle === 'reveal' ? rb - g : rb, cur: NP.bottomOuter(P, ASSETS) };
}
function renderJoin() {
  const el = $('#joinInfo'), btn = $('#joinApply');
  if (!el || el.closest('[hidden]') || !el.clientWidth) return;
  if (P.base === 'bottom') { el.textContent = 'Dno iz šablona određuje prečnik dna abažura. Prelaz se podešava za sopstveno dno ili bez dna.'; btn.disabled = true; return; }
  if (!BASE) { el.textContent = 'Učitaj STL postolja da se izmeri obod. Do tada „Pregled za odluku" crta probno postolje sa ovim prelazom.'; btn.disabled = true; return; }
  const j = joinState();
  if (!j) { el.textContent = 'Na visini naleganja nema oboda postolja.'; btn.disabled = true; return; }
  const d = j.cur - j.rb, now = Math.abs(d) < 0.05 ? 'u istoj liniji sa obodom' : d > 0 ? `prelazi preko oboda ${fmt(d, 2)} mm po strani` : `obod postolja se vidi ${fmt(-d, 2)} mm po strani`;
  el.textContent = `Obod postolja Ø${fmt(2 * j.rb, 1)} (gornjih 8 mm do naleganja). Dno abažura Ø${fmt(2 * j.cur, 1)}: ${now}. Za „${JOIN_LAB[P.joinStyle]}" dno treba Ø${fmt(2 * j.target, 1)}.`;
  btn.disabled = Math.abs(j.cur - j.target) < 0.02;
}
document.addEventListener('click', (e) => {
  if (e.target.id !== 'joinApply') return;
  const j = joinState();
  if (!j) return;
  const patch = NP.bottomPatch(P, ASSETS, j.target);
  snapshot();
  Object.assign(P, patch);
  for (const k of Object.keys(patch)) fromTpl.delete(k);
  onParamChanged('profile');
  commit(); schedule(0);
  toast(`Dno abažura Ø${fmt(2 * j.target, 1)}: ${JOIN_LAB[P.joinStyle]}.`);
});

/* osvežavanje svih blokova siluete, najviše jednom po frejmu */
let shapeRaf = 0;
function syncShape() {
  if (shapeRaf) return;
  shapeRaf = requestAnimationFrame(() => { shapeRaf = 0; try { drawSecKeys(); drawDepthCurves(); drawRim(); renderJoin(); } catch (e) { console.warn(e); } });
}
new ResizeObserver(() => syncShape()).observe($('#ctls'));
$('#ctls').addEventListener('toggle', () => syncShape(), true);
