/* UI: pregled za odluku — cela lampa iz četiri ugla, upaljeno ili ugašeno, samo silueta */
let standMemo = '';
// postolje u 3D: učitani STL na izmerenom naleganju, ili probno postolje za lampu sa rupom u dnu
function standFor() {
  if (BASE) return { base: BASE, seat: JM && JM.seat != null ? JM.seat : BASE.H, real: true };
  if (P.base === 'own' && P.hole !== 'none') { const b = NP.standIn(P, ASSETS); return { base: b, seat: b.H, real: false }; }
  return null;
}
function refreshStand() {
  if (!view) return;
  let s = null;
  try { s = standFor(); } catch (e) { s = null; }
  const key = s ? [s.real ? s.base.name + ':' + s.base.tris.length : 'probno:' + s.base.H.toFixed(2) + ':' + s.base.rim.toFixed(3), s.seat.toFixed(3), P.cx, P.cy].join('|') : '';
  if (key !== standMemo) { standMemo = key; view.setStand(s ? s.base : null, s ? s.seat : 0); }
  $('#rStandBox').hidden = !s; $('#rStandColBox').hidden = !s;
  $('#rStandLab').textContent = s && !s.real ? 'Probno postolje' : 'Postolje';
  return s;
}
['rStand', 'rStandCol'].forEach((id) => $('#' + id).addEventListener('input', () => view && view.draw()));

const DV = { on: true, sil: false, stand: true, urls: [], busy: 0, shots: [] };
function dvViews() {
  const b = view.bounds(), st = DV.stand && b.stand ? b.stand : null;
  const zLo = st ? st.zLo : 0, zHi = Math.max(A ? A.zMax : P.H, st ? st.zHi : 0), R = Math.max(G ? G.rOut : P.dBot / 2, st ? st.r : 0);
  const Hs = zHi - zLo, tz = (zLo + zHi) / 2, far = 3000, fovFor = (half, d) => 2 * Math.atan(half / d);
  const base = { tx: P.cx, ty: P.cy, tz };
  // sedeća osoba: oči oko 60 cm iznad stola na kom je lampa, oko 1,8 m daleko, malo sa strane
  const ch = tz - zLo, horiz = 1800, rise = 600 - ch, dSeat = Math.hypot(horiz, rise);
  return [
    { id: 'front', name: 'Spreda', spec: Object.assign({ yaw: -Math.PI / 2, pitch: 0, dist: far, fov: fovFor(0.58 * Math.max(Hs, 2 * R), far) }, base) },
    { id: 'side', name: 'Sa boka', spec: Object.assign({ yaw: 0, pitch: 0, dist: far, fov: fovFor(0.58 * Math.max(Hs, 2 * R), far) }, base) },
    { id: 'top', name: 'Odozgo', spec: Object.assign({ yaw: -Math.PI / 2, pitch: 1.5621, dist: far, fov: fovFor(1.14 * R, far) }, base) },
    { id: 'seat', name: 'Iz ugla sedeće osobe', spec: Object.assign({ yaw: -Math.PI / 2 + 0.61, pitch: Math.atan2(rise, horiz), dist: dSeat, fov: fovFor(0.62 * Math.max(Hs, 2 * R), dSeat) }, base) },
  ];
}
function dvSummary(s) {
  const parts = [];
  try {
    const st = NP.designStats(P, ASSETS), ri = NP.rimInfo(P, ASSETS);
    parts.push(`Ø${fmt(st.maxD, 0)} × ${fmt(A ? A.zMax : P.H, 0)} mm`, `otvor Ø${fmt(ri.free, 0)}`, { wave: 'rub prati talas', flat: 'ravan rub', inset: 'uvučen rub' }[P.rim] || '');
  } catch (e) { /* bez mera */ }
  if (s) parts.push(s.real ? `postolje: ${s.base.name}` : 'probno postolje (nije tvoj STL)', `prelaz: ${JOIN_LAB[P.joinStyle]}${P.joinStyle !== 'flush' ? ` ${fmt(P.joinGap, 1)} mm` : ''}`);
  if (A) parts.push(hm(A.time), `${fmt(A.mass, 0)} g`);
  return parts.filter(Boolean).join(' · ');
}
async function renderDecide() {
  if (!view || !G) return;
  const my = ++DV.busy, s = refreshStand();
  $('#dvStandBox').hidden = !s;
  $('#dvStandLab').textContent = s && !s.real ? 'Probno postolje' : 'Postolje';
  $('#dvSum').textContent = dvSummary(DV.stand ? s : null);
  const o = { on: DV.on, sil: DV.sil, stand: DV.stand && !!s, base: hex3($('#dvShade').value), glow: hex3($('#rGlow').value), standCol: hex3($('#dvStandCol').value) };
  const vs = dvViews(), grid = $('#dvGrid'), shots = [];
  grid.setAttribute('aria-busy', 'true');
  for (const v of vs) {
    if (my !== DV.busy) return;
    const blob = await view.shot(v.spec, 900, 900, o);
    if (my !== DV.busy) return;
    shots.push({ name: v.name, blob });
  }
  for (const u of DV.urls) URL.revokeObjectURL(u);
  DV.urls = shots.map((x) => (x.blob ? URL.createObjectURL(x.blob) : ''));
  DV.shots = shots;
  grid.innerHTML = shots.map((x, i) => `<figure><img src="${DV.urls[i]}" alt="${esc(x.name)}"><figcaption>${esc(x.name)}</figcaption></figure>`).join('');
  grid.removeAttribute('aria-busy');
}
function openDecide() {
  if (!view || !view.hasSurface) { toast('Pregled za odluku traži WebGL sa punim mrežama, a ovaj pregledač ga nema.'); return; }
  $('#dvShade').value = $('#rBase').value; $('#dvStandCol').value = $('#rStandCol').value;
  $('#dvSil').checked = DV.sil; $('#dvStand').checked = DV.stand;
  $('#dvLight').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'on') === DV.on)));
  DV.open = true;
  showDlg($('#decide'));
  renderDecide();
}
function closeDecide() {
  if (!DV.open) return;
  DV.open = false;
  hideDlg($('#decide')); DV.busy++; for (const u of DV.urls) URL.revokeObjectURL(u); DV.urls = []; $('#dvGrid').innerHTML = '';
}
$('#decideBtn').addEventListener('click', openDecide);
$('#dvClose').addEventListener('click', closeDecide);
$('#decide').addEventListener('click', (e) => { if (e.target.id === 'decide') closeDecide(); });
// Esc zatvara <dialog> sam; ovde se samo oslobode slike
$('#decide').addEventListener('close', closeDecide);
$('#dvLight').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  DV.on = b.dataset.v === 'on';
  $('#dvLight').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  renderDecide();
});
$('#dvSil').addEventListener('change', (e) => { DV.sil = e.target.checked; renderDecide(); });
$('#dvStand').addEventListener('change', (e) => { DV.stand = e.target.checked; renderDecide(); });
let dvTimer = 0;
['dvShade', 'dvStandCol'].forEach((id) => $('#' + id).addEventListener('input', () => { clearTimeout(dvTimer); dvTimer = setTimeout(renderDecide, 200); }));
// sve četiri slike na jednom listu, sa merama, za odluku ili za slanje
$('#dvSave').addEventListener('click', async () => {
  if (!DV.shots.length) return;
  const S = 900, pad = 24, head = 96, cv = document.createElement('canvas');
  cv.width = 2 * S + 3 * pad; cv.height = head + 2 * S + 3 * pad + 40;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, cv.width, cv.height);
  c.fillStyle = '#1d232b'; c.font = '600 34px system-ui, sans-serif';
  c.fillText((($('#projName') && $('#projName').value.trim()) || 'Talas') + ' – pregled za odluku', pad, 50);
  c.font = '22px system-ui, sans-serif'; c.fillStyle = '#5b6570';
  c.fillText(`${$('#dvSum').textContent}${DV.sil ? ' · silueta' : DV.on ? ' · upaljeno' : ' · ugašeno'} · ${new Date().toLocaleDateString('sr-RS')}`, pad, 84);
  for (let i = 0; i < DV.shots.length; i++) {
    const x = pad + (i % 2) * (S + pad), y = head + pad + Math.floor(i / 2) * (S + pad + 20);
    if (DV.shots[i].blob) { const bm = await createImageBitmap(DV.shots[i].blob); c.drawImage(bm, x, y, S, S); }
    c.fillStyle = '#1d232b'; c.font = '600 22px system-ui, sans-serif';
    c.fillText(DV.shots[i].name, x, y + S + 18 + 4);
  }
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  if (blob) saveFile(baseName() + '-odluka.png', new Uint8Array(await blob.arrayBuffer()));
});
