/* UI: filament i rolne — moje rolne, katalog proizvođača, uvoz profila iz Bambu Studija, slaganje rolne i šablona */
const LS_R = 'talas.rolls.v1';
let ROLLS = (store.get(LS_R) || []).filter((r) => r && r.id && r.s);
const CAT = (typeof CATALOG !== 'undefined' && CATALOG.items) || [];
const CAT_BY_ID = new Map(CAT.map((r) => [r.id, r])), CAT_BY_PROFILE = new Map(CAT.map((r) => [r.profile, r]));
const FIL = { vendor: '', type: '', q: '', limit: 12, form: null };
const SRC_LAB = { p2s: 'Zvanični P2S profil', maker: 'Preporuka proizvođača', mine: 'Moj profil' };
const AMS_SLOTS = [['', 'AMS: nije postavljeno']].concat(['A', 'B', 'C', 'D'].flatMap((u) => [1, 2, 3, 4].map((n) => [u + n, `AMS slot ${u}${n}`]))).concat([['ext', 'Spoljni kalem']]);
const PLATE_SR = { textured: 'Textured PEI', hot: 'Smooth PEI / High Temp', eng: 'Engineering', cool: 'Cool Plate', supertack: 'SuperTack' };
const rid = () => 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clone = (o) => JSON.parse(JSON.stringify(o));

function saveRolls() { store.set(LS_R, ROLLS); }
function findRoll(id) { return (id && (ROLLS.find((r) => r.id === id) || CAT_BY_ID.get(id))) || null; }
function curRoll() { return findRoll(P.filId); }
function tplRoll() { return TPL && TPL.summary && TPL.summary.roll ? TPL.summary.roll : null; }
function filMatch() { return NP.filamentMatch(curRoll(), tplRoll()); }
const slotLab = (s) => (AMS_SLOTS.find((q) => q[0] === s) || ['', ''])[1];
const tplBase = () => (TPL ? TPL.name.replace(/\.gcode\.3mf$|\.3mf$|\.gcode$/i, '') : '');

// kratak opis podešavanja rolne za karticu i tabelu
function plateOf(r) { const t = tplRoll(); return NP.plateKey(t ? t.plate : r.plate || 'Textured PEI Plate'); }
function rollLine(r) {
  const s = r.s, pk = plateOf(r), b = s.beds ? s.beds[pk] : null;
  const parts = [`${fmt(s.temp, 0)} °C` + (s.temp0 != null && s.temp0 !== s.temp ? ` (prvi sloj ${fmt(s.temp0, 0)})` : '')];
  if (b != null) parts.push(b > 0 ? `ploča ${fmt(b, 0)} °C` : `ploča ${PLATE_SR[pk]}: ne`);
  if (s.flowMax) parts.push(`${fmt(s.flowMax, s.flowMax % 1 ? 1 : 0)} mm³/s`);
  if (s.density) parts.push(`${fmt(s.density, 2)} g/cm³`);
  return parts.join(' · ');
}
function coolText(s) {
  const n = Math.round(s.fanOff || 0), first = n % 10 === 1 && n % 100 !== 11 ? 'prvi' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'prva' : 'prvih';
  const off = s.fanOff != null ? (n > 0 ? `ugašen ${n === 1 ? 'prvi sloj' : `${first} ${n} ${slojeva(n)}`}` : 'od prvog sloja') : '';
  const fan = s.fanMin != null && s.fanMax != null ? (s.fanMin === s.fanMax ? `${fmt(s.fanMax, 0)} %` : `${fmt(s.fanMin, 0)}–${fmt(s.fanMax, 0)} % prema vremenu sloja`) : '';
  return [off, fan, s.slowTime != null ? `sloj bar ${fmt(s.slowTime, 0)} s` : ''].filter(Boolean).join(', ');
}
function rollTable(r) {
  const s = r.s, pk = plateOf(r), b = s.beds ? s.beds[pk] : null, t = tplRoll();
  const rows = [['Filament', r.profile !== r.name ? `${r.profile}` : r.product || r.profile], ['Štampač i dizna', [r.printer || 'nije navedeno', r.nozzle ? `${String(r.nozzle).replace('.', ',')} mm` : ''].filter(Boolean).join(' · ')],
    ['Temperatura dizne', `${fmt(s.temp, 0)} °C` + (s.temp0 != null && s.temp0 !== s.temp ? `, prvi sloj ${fmt(s.temp0, 0)} °C` : '') + (s.tLo != null && s.tHi != null ? ` (opseg ${fmt(s.tLo, 0)}–${fmt(s.tHi, 0)})` : '')],
    ['Ploča', `${t ? t.plate || PLATE_SR[pk] : r.plate || PLATE_SR[pk]} · ` + (b == null ? 'nema podatak' : b > 0 ? `${fmt(b, 0)} °C` : 'ne preporučuje se') + (r.bedNote ? ` (proizvođač: ${r.bedNote})` : '')],
    ['Najveći protok', s.flowMax ? `${fmt(s.flowMax, s.flowMax % 1 ? 1 : 0)} mm³/s` + (s.makerFlow ? ` (proizvođač navodi do ${fmt(s.makerFlow, 0)} mm³/s, za brze hotende)` : '') : '–'],
    ['Gustina', s.density ? `${fmt(s.density, 2)} g/cm³` : '–'], ['Hlađenje', coolText(s) || '–']];
  if (s.makerChamber) rows.push(['Komora (proizvođač)', `${fmt(s.makerChamber, 0)} °C`]);
  else if (s.chamber > 0) rows.push(['Komora', `${fmt(s.chamber, 0)} °C`]);
  if (s.dry) rows.push(['Sušenje', s.dry]);
  if ((s.hrc || 0) > 3 || s.hard) rows.push(['Dizna', `kaljena ${s.hard === 'preporučena' ? 'preporučena' : 'obavezna'}`]);
  if (r.nozzleNote) rows.push(['Napomena', r.nozzleNote]);
  if (r.slot) rows.push(['AMS', slotLab(r.slot) + (t ? ` · u šablonu je filament ${t.filIndex + 1}` : '')]);
  return `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
}
const badge = (r) => `<span class="fbadge src-${r.source}">${esc(SRC_LAB[r.source] || 'Profil')}</span>`;
const swatch = (r) => `<i class="fsw" style="background:${/^#[0-9a-f]{6}$/i.test(r.color || '') ? r.color : 'transparent'}"></i>`;

function renderFilNow() {
  const el = $('#filNow'), r = curRoll(), t = tplRoll();
  if (!r) {
    el.className = 'fnow';
    el.innerHTML = (P.filId ? `<p class="mini errt">Rolna „${esc(P.filName || P.filId)}" više nije u biblioteci.</p>` : '<p class="mini">Za ovaj model nije izabrana rolna.</p>') +
      (t ? `<p class="mini">Koristi se filament iz šablona: <b>${esc(t.profile)}</b> (filament ${t.filIndex + 1}), ${esc(rollLine(t))}.</p>` : '<p class="mini">Izaberi rolnu ispod ili učitaj šablon.</p>');
    return;
  }
  const m = filMatch(), acts = [];
  if (t && (m.level === 'err' || m.level === 'warn')) acts.push('<button class="btn sm" type="button" data-fil="tplpick">Učitaj šablon za ovu rolnu</button>', '<button class="btn sm" type="button" data-fil="usetpl">Koristi filament iz šablona</button>');
  if (!t) acts.push('<button class="btn sm" type="button" data-fil="tplpick">Učitaj šablon</button>');
  acts.push('<button class="btn sm quiet" type="button" data-fil="clear">Ne koristi rolnu</button>');
  el.className = 'fnow lvl-' + m.level;
  el.innerHTML = `<div class="fnhead">${swatch(r)}<b>${esc(r.name)}</b>${badge(r)}</div>` + (r.srcNote ? `<p class="mini">${esc(r.srcNote)}</p>` : '') + rollTable(r) +
    `<ul class="msgs">${m.items.map((q) => `<li class="${q.level === 'info' ? 'warn' : q.level}">${esc(q.text)}</li>`).join('')}</ul><div class="fixes">${acts.join('')}</div>`;
}
function rollCard(r, mine) {
  const active = P.filId === r.id, f = FIL.form && FIL.form.id === r.id ? FIL.form : null;
  let h = `<div class="fcard${active ? ' on' : ''}" data-rid="${esc(r.id)}"><div class="fnhead">${swatch(r)}<b>${esc(r.name)}</b>${badge(r)}</div>`;
  h += `<p class="fsub">${esc([r.vendor, r.type, r.profile !== r.name ? r.profile : ''].filter(Boolean).join(' · '))}</p><p class="fset">${esc(rollLine(r))}${r.s && coolText(r.s) ? ' · ' + esc(coolText(r.s)) : ''}</p>`;
  if (r.srcNote && !mine) h += `<p class="fset">${esc(r.srcNote)}${r.url ? ` · <a href="${esc(r.url)}" target="_blank" rel="noopener">stranica proizvođača</a>` : ''}</p>`;
  if (f) {
    h += `<div class="fform"><input type="text" data-ff="name" maxlength="60" value="${esc(f.name)}" aria-label="Naziv rolne" placeholder="npr. V12 – providni crveni"><input type="color" data-ff="color" value="${esc(/^#[0-9a-f]{6}$/i.test(f.color || '') ? f.color : '#c8c8c8')}" aria-label="Boja rolne">` +
      `<button class="btn sm" type="button" data-fil="formok">Sačuvaj</button><button class="btn sm quiet" type="button" data-fil="formno">Otkaži</button></div>`;
  }
  h += '<div class="fixes">' + (active ? '<span class="fuse">Koristi se za ovaj model</span>' : `<button class="btn sm" type="button" data-fil="use">Koristi za ovaj model</button>`);
  if (mine) {
    h += `<select data-fil="slot" aria-label="AMS slot rolne">${AMS_SLOTS.map(([v, l]) => `<option value="${v}"${(r.slot || '') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    h += `<button class="btn sm quiet" type="button" data-fil="ren">Preimenuj</button><button class="btn sm quiet" type="button" data-fil="del">Obriši</button>`;
  } else h += `<button class="btn sm quiet" type="button" data-fil="add">Dodaj u moje rolne</button>`;
  return h + '</div></div>';
}
function filPass(r) {
  if (FIL.vendor && r.vendor !== FIL.vendor) return false;
  if (FIL.type && NP.filFamily(r.type) !== FIL.type) return false;
  if (FIL.q) { const q = FIL.q.toLowerCase(); if (![r.name, r.profile, r.vendor, r.type, r.srcNote].join(' ').toLowerCase().includes(q)) return false; }
  return true;
}
function renderFilFilters() {
  const all = ROLLS.concat(CAT), vendors = [...new Set(all.map((r) => r.vendor).filter(Boolean))].sort((a, b) => (a === 'Bambu Lab' ? -1 : b === 'Bambu Lab' ? 1 : a === 'AzureFilm' ? -1 : b === 'AzureFilm' ? 1 : a.localeCompare(b)));
  const types = [...new Set(all.map((r) => NP.filFamily(r.type)).filter(Boolean))].sort((a, b) => { const o = ['PLA', 'PETG', 'PCTG', 'ASA', 'ABS', 'TPU', 'PC']; const ia = o.indexOf(a), ib = o.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b); });
  const vs = $('#filVendor'), ts = $('#filType');
  if (document.activeElement !== vs) vs.innerHTML = '<option value="">Svi proizvođači</option>' + vendors.map((v) => `<option${v === FIL.vendor ? ' selected' : ''}>${esc(v)}</option>`).join('');
  if (document.activeElement !== ts) ts.innerHTML = '<option value="">Svi materijali</option>' + types.map((v) => `<option${v === FIL.type ? ' selected' : ''}>${esc(v)}</option>`).join('');
}
function renderFil() {
  if (!$('#filSec')) return;
  renderFilNow();
  renderFilFilters();
  $('#filFromTpl').disabled = !tplRoll();
  // moje rolne su kratka lista i uvek se vide cele; filteri važe za katalog
  $('#filMine').innerHTML = ROLLS.length ? ROLLS.map((r) => rollCard(r, true)).join('') : '<p class="mini">Još nema sačuvanih rolni. Učitaj svoj .gcode.3mf i klikni „Sačuvaj filament iz ovog .gcode.3mf", ili dodaj rolnu iz kataloga.</p>';
  const cat = CAT.filter(filPass);
  $('#filCat').innerHTML = cat.slice(0, FIL.limit).map((r) => rollCard(r, false)).join('') + (cat.length > FIL.limit ? `<button class="btn sm" type="button" data-fil="more">Prikaži još (${cat.length - FIL.limit})</button>` : '') + (cat.length ? '' : '<p class="mini">Nema profila za ovaj filter.</p>');
  $('#filCatInfo').textContent = `${cat.length} od ${CAT.length} profila · Bambu Studio ${CATALOG.bambuStudio || ''} · AzureFilm ${CATALOG.azurefilm || ''}`;
}

// rolna za ovaj model: protok, gustina, hlađenje i temperatura od drugog sloja
function applyRollPatch(r) {
  const patch = NP.rollPatch(r, tplRoll());
  for (const k of Object.keys(patch)) { P[k] = patch[k]; fromTpl.delete(k); fromRoll.add(k); }
  P.filId = r.id; P.filName = r.name;
}
function useRoll(r) {
  snapshot();
  applyRollPatch(r);
  commit(); schedule(0); renderFil();
  const m = filMatch();
  toast(m.level === 'err' ? `Rolna „${r.name}" je izabrana, ali šablon nije za nju. Pogledaj „Filament i rolne".` : `Za ovaj model: ${r.name}.`);
}
// posle učitavanja šablona rolna ostaje izbor; njena podešavanja važe preko filamenta iz šablona
function reapplyRoll() { const r = curRoll(); if (r) applyRollPatch(r); }
function clearRoll() {
  snapshot();
  P.filId = ''; P.filName = '';
  for (const k of fromRoll) fromRoll.delete(k);
  if (TPL) applyMachine();
  commit(); schedule(0); renderFil();
}
function saveTplRoll() {
  const t = tplRoll();
  if (!t) return;
  let r = ROLLS.find((x) => x.profile === t.profile && JSON.stringify(x.s) === JSON.stringify(t.s));
  if (r) { toast(`Ovaj filament je već sačuvan kao „${r.name}".`); useRoll(r); return; }
  r = Object.assign(clone(t), { id: rid(), name: `${tplBase()} – ${t.product}`.replace(/^ – /, ''), created: today() });
  ROLLS.unshift(r); saveRolls();
  FIL.form = { id: r.id, mode: 'ren', name: r.name, color: r.color };
  useRoll(r);
  const inp = document.querySelector(`.fcard[data-rid="${r.id}"] input[data-ff="name"]`);
  if (inp) { inp.focus(); inp.select(); }
}

$('#filSec').addEventListener('click', (e) => {
  const b = e.target.closest('[data-fil]');
  if (!b || b.tagName === 'SELECT') return;
  const card = b.closest('.fcard'), r = card ? findRoll(card.dataset.rid) : null, a = b.dataset.fil;
  if (a === 'use' && r) useRoll(r);
  else if (a === 'add' && r) { FIL.form = { id: r.id, mode: 'add', name: r.name, color: r.color || '#c8c8c8' }; renderFil(); }
  else if (a === 'ren' && r) { FIL.form = { id: r.id, mode: 'ren', name: r.name, color: r.color || '#c8c8c8' }; renderFil(); }
  else if (a === 'formno') { FIL.form = null; renderFil(); }
  else if (a === 'formok' && r) {
    const name = card.querySelector('[data-ff="name"]').value.trim() || r.name, color = card.querySelector('[data-ff="color"]').value;
    if (FIL.form.mode === 'add') {
      const n = Object.assign(clone(r), { id: rid(), name, color, created: today(), srcNote: r.srcNote });
      ROLLS.unshift(n); toast(`Dodato u moje rolne: ${name}.`);
    } else { const m = ROLLS.find((x) => x.id === r.id); if (m) { m.name = name; m.color = color; if (P.filId === m.id) P.filName = name; } }
    FIL.form = null; saveRolls(); renderFil();
  } else if (a === 'del' && r) {
    confirmDlg(`Obrisati rolnu „${r.name}"?`, ['Briše se samo iz biblioteke ovog pregledača; projekti koji je koriste čuvaju svoju kopiju.'], 'Obriši').then((ok) => {
      if (!ok) return;
      ROLLS = ROLLS.filter((x) => x.id !== r.id); saveRolls();
      if (P.filId === r.id) clearRoll(); else renderFil();
    });
  } else if (a === 'more') { FIL.limit += 24; renderFil(); }
  else if (a === 'clear') clearRoll();
  else if (a === 'usetpl') saveTplRoll();
  else if (a === 'tplpick') $('#tplFile').click();
});
$('#filSec').addEventListener('change', (e) => {
  const s = e.target.closest('select[data-fil="slot"]');
  if (!s) return;
  const m = ROLLS.find((x) => x.id === s.closest('.fcard').dataset.rid);
  if (m) { m.slot = s.value; saveRolls(); renderFilNow(); }
});
$('#filFromTpl').addEventListener('click', saveTplRoll);
$('#filVendor').addEventListener('change', (e) => { FIL.vendor = e.target.value; FIL.limit = 12; renderFil(); });
$('#filType').addEventListener('change', (e) => { FIL.type = e.target.value; FIL.limit = 12; renderFil(); });
let filQT = 0;
$('#filQ').addEventListener('input', (e) => { clearTimeout(filQT); filQT = setTimeout(() => { FIL.q = e.target.value.trim(); FIL.limit = 12; renderFil(); }, 150); });
$('#filSec').addEventListener('toggle', () => { if ($('#filSec').open) renderFil(); });

// uvoz profila iz Bambu Studija: JSON fajlovi (i više odjednom, sa osnovnim profilom) ili .zip / paket preseta
async function readProfileFiles(fileList) {
  const objs = [];
  for (const f of fileList) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
      for (const en of NP.readZip(bytes)) if (/\.json$/i.test(en.name)) { try { objs.push(JSON.parse(new TextDecoder().decode(await NP.entryData(en)))); } catch (err) { /* nije JSON */ } }
    } else { try { const j = JSON.parse(new TextDecoder().decode(bytes)); objs.push(...(Array.isArray(j) ? j : [j])); } catch (err) { /* nije JSON */ } }
  }
  return objs;
}
$('#filImpBtn').addEventListener('click', () => $('#filImpFile').click());
$('#filImpFile').addEventListener('change', async (e) => {
  const fl = [...e.target.files]; e.target.value = '';
  if (!fl.length) return;
  try {
    const res = NP.importFilamentProfiles(await readProfileFiles(fl), CAT_BY_PROFILE);
    for (const r of res.rolls) { r.id = rid(); r.created = today(); ROLLS.unshift(r); }
    saveRolls(); renderFil();
    if (res.errors.length) await confirmDlg(res.rolls.length ? `Uvezeno ${res.rolls.length}, ali ne sve` : 'Profil nije uvezen', res.errors.map((q) => `${q.name || 'profil'}: ${q.msg}`), 'U redu');
    else toast(res.rolls.length ? `Uvezeno u moje rolne: ${res.rolls.map((r) => r.name).join(', ')}.` : 'U fajlu nema profila filamenta.');
  } catch (err) { toast('Profil nije uvezen: ' + (err.message || err)); }
});
$('#filExp').addEventListener('click', () => saveFile('talas-rolne.json', new TextEncoder().encode(JSON.stringify({ app: 'talas', kind: 'rolne', v: 1, rolls: ROLLS }, null, 1))));
$('#filImp').addEventListener('click', () => $('#filImpRolls').click());
$('#filImpRolls').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  try {
    const j = JSON.parse(await f.text()), list = (j && j.rolls) || [];
    let n = 0;
    for (const r of list) if (r && r.id && r.s) { ROLLS = ROLLS.filter((x) => x.id !== r.id); ROLLS.push(r); n++; }
    saveRolls(); renderFil(); toast(`Uvezeno ${n} rolni.`);
  } catch (err) { toast('To nije fajl sa rolnama (.json).'); }
});

// provera u listi provera i pre preuzimanja
function filCheck() {
  const r = curRoll();
  if (!r) return null;
  const m = filMatch(), first = m.items.find((q) => q.level === m.level) || m.items[0];
  return { id: 'fil', level: m.level, title: 'Filament', detail: `${r.name}: ${first ? first.text : ''}` };
}
// projekat donosi svoju rolnu i na uređaj koji je nema
function rollFromProject(pr) {
  if (!pr || !pr.id || !pr.s || findRoll(pr.id)) return;
  ROLLS.push(Object.assign(clone(pr), { srcNote: (pr.srcNote ? pr.srcNote + '; ' : '') + 'iz projekta' }));
  saveRolls();
}
