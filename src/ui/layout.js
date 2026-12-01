/* UI: raspored — radni prostori, kartice ispod pregleda, stanje provera, pretraga podešavanja, osnovno/sve, telefon */
const WS = [['oblik', 'Oblik', 'Profil, presek po visini, rebra i gornji rub'], ['sara', 'Šara', 'Talas po Z, tekst i tekstura'], ['lampa', 'Lampa', 'Dno, bajonet, postolje, grlo i sijalica'],
  ['filament', 'Filament', 'Rolne, katalog i hlađenje'], ['stampa', 'Štampa', 'Šablon, export, sloj, brzina, uzorak i glava'], ['projekat', 'Projekat', 'Preseti, verzije, uzorci i trošak']];
const WSN = Object.fromEntries(WS.map((w) => [w[0], w[1]]));
const saveUI = () => store.set('talas.ui.v1', { ws: UI.ws, adv: UI.adv, dock: UI.dock, gstep: UI.gstep, open: UI.open, shut: UI.shut, more: UI.more });
const mobile = () => matchMedia('(max-width: 900px)').matches;

/* ---------- vodič: korak po korak ----------
   Pet koraka od polaznog dizajna do štampe. Vodič ne pravi svoje kontrole: prikazuje iste opcije kao radni prostori,
   ali samo glavne opcije tog koraka (keys = tačno ove, secs = glavne opcije tih sekcija, show = još i ovi blokovi). */
const GUIDE = [
  { id: 'dizajn', t: 'Polazni dizajn', s: 'Dizajn', d: 'Izaberi nešto slično onome što praviš. Sve posle možeš da promeniš.', keys: [], more: 'projekat', moreT: 'Svi preseti' },
  { id: 'oblik', t: 'Oblik', s: 'Oblik', d: 'Visina, širina i presek. Pregled se menja odmah.', secs: ['Oblik'], more: 'oblik' },
  { id: 'sara', t: 'Šara', s: 'Šara', d: 'Izaberi šaru, pa broj i visinu talasa.', secs: ['Šara'], more: 'sara' },
  { id: 'zid', t: 'Zid i dno', s: 'Zid i dno', d: 'Dno i otvor za grlo, jedan ili dva zida, gornji rub.', keys: ['base', 'bottomH', 'hole', 'holeD', 'doubleWall', 'dwZone', 'rim', 'rimH'], more: 'lampa' },
  { id: 'stampa', t: 'Štampa', s: 'Štampa', d: 'Učitaj fajl isečen u Bambu Studiju, pa pregledaj i preuzmi G-kod.', keys: ['layer', 'vxy'], show: ['#tplSec'], more: 'stampa' },
];
function guideOn() { return UI.ws === 'vodic' && !UI.all; }
function guideStep() { return guideOn() ? GUIDE[Math.min(GUIDE.length - 1, Math.max(0, UI.gstep | 0))] : null; }
function guideHas(st, it) {
  if (it.type === 'custom' && /^np/.test(it.id)) return false;
  if (st.keys && st.keys.includes(it.k)) return true;
  return !!st.secs && st.secs.includes(it.sec) && !it.adv && !it.grp.fold;
}
// naslov koraka, traka koraka i dugmad
function guideHead() {
  const st = guideStep();
  if (!st) return;
  const i = GUIDE.indexOf(st);
  $('#wsTitle').textContent = `${i + 1}. ${st.t}`;
  $('#wsSub').textContent = st.d;
  $('#gSteps').innerHTML = GUIDE.map((g, k) => `<li class="${k === i ? 'cur' : k < i ? 'done' : ''}"><button type="button" data-gs="${k}" ${k === i ? 'aria-current="step"' : ''} title="${esc(g.t)}"><i>${k < i ? '✓' : k + 1}</i><span>${esc(g.s)}</span></button></li>`).join('');
  $('#gPrev').disabled = i === 0;
  $('#gNext').textContent = i === GUIDE.length - 1 ? 'Pregled štampe' : 'Dalje ›';
  $('#gMore').textContent = st.moreT || `Sve opcije: ${WSN[st.more]}`;
}
// posle svake promene: sakrij sekcije i radne prostore u kojima korak nema nijednu opciju (i vrati ih kad vodič nije uključen)
function guideSync() {
  const st = guideStep(), on = !!st;
  document.body.classList.toggle('guide', on);
  if (on) document.body.dataset.gstep = st.id; else delete document.body.dataset.gstep;
  document.querySelectorAll('#ctls [data-gh]').forEach((e) => e.removeAttribute('data-gh'));
  if (!on) document.querySelectorAll('#ctls details[data-gopen]').forEach((d) => { d.open = false; d.removeAttribute('data-gopen'); });
  $('#guideBar').hidden = !on; $('#guideNav').hidden = !on; $('#gstart').hidden = !(on && st.id === 'dizajn');
  if (!on) return;
  const keep = (st.show || []).map((q) => $(q)).filter(Boolean);
  document.querySelectorAll('#ctls .wsp').forEach((w) => {
    let any = false;
    w.querySelectorAll(':scope > details').forEach((d) => {
      const vis = keep.includes(d) || [...d.querySelectorAll('.grp')].some((g) => !g.hidden);
      if (!vis) { d.setAttribute('data-gh', '1'); return; }
      any = true;
      if (!d.open) { d.open = true; d.setAttribute('data-gopen', '1'); }
    });
    w.hidden = !any;
  });
  $('#panel').style.setProperty('--pheadH', $('#panel .phead').offsetHeight + 'px');
}
function guideGo(i) {
  UI.gstep = Math.min(GUIDE.length - 1, Math.max(0, i)); saveUI();
  guideHead(); syncControls();
  $('#panel').scrollTop = 0;
  drawProfileEditor(); syncShape();
  if (guideStep().id === 'dizajn') renderStart();
}
$('#gSteps').addEventListener('click', (e) => { const b = e.target.closest('[data-gs]'); if (b) guideGo(+b.dataset.gs); });
$('#gPrev').addEventListener('click', () => guideGo(UI.gstep - 1));
$('#gNext').addEventListener('click', () => { if (UI.gstep >= GUIDE.length - 1) { if (TPL) closeSheet(); startReview(); } else guideGo(UI.gstep + 1); });
$('#gMore').addEventListener('click', () => { const st = guideStep(); if (st) showWs(st.more, { open: true }); });

/* ---------- radni prostori ---------- */
function showWs(ws, opts) {
  opts = opts || {};
  const guide = ws === 'vodic' && !UI.all;
  if (!guide && !WSN[ws]) ws = 'oblik';
  const changed = UI.ws !== ws;
  UI.ws = ws; saveUI();
  document.querySelectorAll('.wsp').forEach((el) => { el.hidden = !UI.all && !guide && el.dataset.ws !== ws; });
  document.querySelectorAll('#rail [data-ws]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ws === ws)));
  if (guide) guideHead();
  else { $('#wsTitle').textContent = WSN[ws]; $('#wsSub').textContent = WS.find((w) => w[0] === ws)[2]; }
  if (changed && !opts.keepScroll) $('#panel').scrollTop = 0;
  if (opts.open) openSheet();
  if (opts.init) return;
  // vodič i grupe zavise od radnog prostora, pa se vidljivost opcija računa ponovo
  syncControls();
  // crteži u panelu se crtaju tek kad su vidljivi
  drawProfileEditor(); syncShape();
  if (ws === 'filament') renderFil();
  if (guide && guideStep().id === 'dizajn') renderStart();
}
// telefon: podešavanja su list preko donjeg dela ekrana; 3D se tada smanji iznad lista da se promena vidi odmah
let sheetY = 0;
function openSheet() {
  if (!mobile() || UI.all || document.body.classList.contains('sheet')) return;
  sheetY = window.scrollY;
  document.body.classList.add('sheet'); $('#rail').classList.add('sheet');
  window.scrollTo(0, 0);
}
function closeSheet() {
  if (!document.body.classList.contains('sheet')) return;
  document.body.classList.remove('sheet'); $('#rail').classList.remove('sheet');
  if (mobile()) window.scrollTo(0, sheetY);
}
$('#rail').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ws]');
  if (!b) return;
  if (mobile() && document.body.classList.contains('sheet') && UI.ws === b.dataset.ws) { closeSheet(); return; }
  showWs(b.dataset.ws, { open: true });
});
$('#sheetClose').addEventListener('click', closeSheet);

/* ---------- osnovno / sva podešavanja ---------- */
function setAdv(on) {
  UI.adv = !!on; saveUI();
  $('#modeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'all') === UI.adv)));
  syncControls();
}
$('#modeSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setAdv(b.dataset.v === 'all'); });
// grupe: „Još N" otvara sporedne opcije te grupe, naslov grupe koja se otvara je otvara i zatvara, prečica vodi do grupe
const grpById = (id) => { for (const s of SCHEMA) for (const g of s.groups) if (g.id === id) return g; return null; };
const grpByKey = (k) => { for (const s of SCHEMA) for (const g of s.groups) if (grpKey(g) === k) return g; return null; };
function setGrpOpen(g, open) {
  const k = grpKey(g);
  UI.open = UI.open.filter((x) => x !== k); UI.shut = UI.shut.filter((x) => x !== k);
  (open ? UI.open : UI.shut).push(k); saveUI();
}
function jumpGroup(id) {
  const g = grpById(id);
  if (!g || !g.el) return;
  if (UI.ws !== g.ws) showWs(g.ws, { open: true, keepScroll: true }); else openSheet();
  for (let d = g.el.closest('details'); d; d = d.parentElement ? d.parentElement.closest('details') : null) d.open = true;
  setGrpOpen(g, true); syncControls();
  requestAnimationFrame(() => { g.el.scrollIntoView({ behavior: smoothScroll(), block: 'start' }); g.el.classList.remove('flash'); void g.el.offsetWidth; g.el.classList.add('flash'); });
}
$('#ctls').addEventListener('click', (e) => {
  const gm = e.target.closest('[data-gmore]');
  if (gm) { const k = gm.dataset.gmore, on = UI.more.includes(k); UI.more = UI.more.filter((x) => x !== k); if (!on) UI.more.push(k); saveUI(); syncControls(); return; }
  const gf = e.target.closest('[data-gfold]');
  if (gf) { const g = grpByKey(gf.dataset.gfold); if (g) { setGrpOpen(g, !grpOpen(g)); syncControls(); } return; }
  const j = e.target.closest('[data-jump]');
  if (j && j.dataset.jump) jumpGroup(j.dataset.jump);
});

/* ---------- kartice ispod pregleda ---------- */
function showDock(name, scroll, init) {
  const tabs = [...document.querySelectorAll('#dock [data-dock]')];
  if (!tabs.some((t) => t.dataset.dock === name && !t.hidden)) name = 'checks';
  UI.dock = name; saveUI();
  tabs.forEach((t) => t.setAttribute('aria-selected', String(t.dataset.dock === name)));
  document.querySelectorAll('#dock .dpane').forEach((p) => { p.hidden = !UI.all && p.dataset.pane !== name; });
  if (init) return;
  if (name === 'wall') drawUnroll();
  if (name === 'asm') { drawAsm(); renderAsmInfo(); }
  if (name === 'time') renderTime();
  if (scroll) $('#dock').scrollIntoView({ behavior: smoothScroll(), block: 'start' });
}
$('#dock').addEventListener('click', (e) => { const t = e.target.closest('[data-dock]'); if (t) showDock(t.dataset.dock); });
$('#dock .dtabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const tabs = [...document.querySelectorAll('#dock [data-dock]')].filter((t) => !t.hidden), i = tabs.findIndex((t) => t.dataset.dock === UI.dock);
  const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
  showDock(n.dataset.dock); n.focus();
});

/* ---------- stanje provera u gornjoj traci ---------- */
function renderStatus() {
  const err = CH.filter((c) => c.level === 'err').length, warn = CH.filter((c) => c.level === 'warn').length, pill = $('#statusPill');
  const word = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  pill.className = 'pill ' + (err ? 'err' : warn ? 'warn' : 'ok');
  const e1 = `${err} ${word(err, 'greška', 'greške', 'grešaka')}`, w1 = `${warn} ${word(warn, 'upozorenje', 'upozorenja', 'upozorenja')}`;
  const long = err ? e1 + (warn ? ` · ${w1}` : '') : warn ? w1 : 'Sve provere u redu', short = err ? e1 : warn ? w1 : 'U redu';
  // na telefonu samo najvažnije, da gornja traka ne bude šira od ekrana
  $('#statusTxt').innerHTML = `<span class="long">${esc(long)}</span><span class="short">${esc(short)}</span>`;
  pill.title = 'Provere: ' + long;
  const c = $('#dcChecks');
  c.hidden = !(err || warn); c.textContent = err || warn; c.className = 'dcount ' + (err ? 'err' : 'warn');
}
$('#statusPill').addEventListener('click', () => { closeSheet(); showDock('checks', true); });

/* ---------- pretraga podešavanja i radnji (Ctrl+K) ---------- */
const fold = (t) => String(t).toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');
function reveal(el) {
  if (!el) return;
  closePalette();
  const wsEl = el.closest('.wsp');
  if (wsEl && !UI.all && UI.ws !== wsEl.dataset.ws) showWs(wsEl.dataset.ws, { keepScroll: true });
  // sporedna opcija ili opcija u zatvorenoj grupi: otvori samo tu grupu
  const ge = el.closest('.grp'), gg = ge ? grpByKey(ge.dataset.grp) : null;
  if (gg) {
    if (el.closest('[data-adv]') && !advOn() && !UI.more.includes(grpKey(gg))) { UI.more.push(grpKey(gg)); saveUI(); }
    if (gg.fold && !grpOpen(gg)) setGrpOpen(gg, true);
    syncControls();
  } else if (el.closest('[data-adv]') && !advOn()) setAdv(true);
  for (let d = el.closest('details'); d; d = d.parentElement ? d.parentElement.closest('details') : null) d.open = true;
  if (wsEl) openSheet();
  requestAnimationFrame(() => {
    el.scrollIntoView({ behavior: smoothScroll(), block: 'center' });
    el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
    const f = el.querySelector('input[type=number], input[type=text], input[type=search], select, textarea, .seg button[aria-pressed=true], button:not(.info)');
    if (f) f.focus({ preventScroll: true });
  });
}
const ACTIONS = [
  ['Pregled štampe: ceo G-code, provera, pa preuzimanje', 'Radnja', () => startReview()],
  ['Učitaj šablon (.gcode.3mf)', 'Radnja · Štampa', () => { showWs('stampa'); $('#tplFile').click(); }],
  ['Sačuvaj projekat (.talas)', 'Radnja · Projekat', () => $('#projSave').click()],
  ['Otvori projekat', 'Radnja · Projekat', () => $('#projOpen').click()],
  ['Za odluku: cela lampa iz četiri ugla', 'Radnja · Pregled', () => $('#decideBtn').click()],
  ['Izgled: upaljena lampa', 'Prikaz', () => { $('#rOn').checked = true; setMode('render'); }],
  ['Izgled: ugašena lampa', 'Prikaz', () => { $('#rOn').checked = false; setMode('render'); }],
  ['Boje i slika lampe (PNG)', 'Prikaz · Izgled', () => { lookOpen = true; setMode('render'); }],
  ['Animacija štampe: pusti ili zaustavi', 'Prikaz', () => { closeSheet(); if (ANIM.on) animStop(false); else animStart(); }],
  ['Animacija štampe sa glavom (Putanja)', 'Prikaz', () => { closeSheet(); setMode('design'); if (!ANIM.on) animStart(); }],
  ...[['height', 'po visini'], ['slope', 'nagib'], ['speed', 'brzina'], ['thick', 'debljina sloja']].map(([m, t]) => [`Putanja: ${t}`, 'Prikaz', () => { colorMode = m; if (view && G) view.colors(); setMode('design'); }]),
  ['Provere', 'Kartica ispod pregleda', () => { closeSheet(); showDock('checks', true); }],
  ['Zid izbliza', 'Kartica ispod pregleda', () => { closeSheet(); showDock('wall', true); }],
  ['Presek sklopa: abažur, postolje, grlo, sijalica', 'Kartica ispod pregleda', () => { closeSheet(); showDock('asm', true); }],
  ['Šta mi troši vreme', 'Kartica ispod pregleda', () => { closeSheet(); showDock('time', true); }],
  ['Vodič: korak po korak, od dizajna do štampe', 'Radnja', () => { UI.gstep = 0; showWs('vodic', { open: true }); }],
  ['Prikaži sva podešavanja', 'Izgled', () => setAdv(true)],
  ['Samo osnovna podešavanja', 'Izgled', () => setAdv(false)],
  ['Poništi poslednju promenu', 'Radnja', () => undo()],
].concat(WS.map((w) => [`Idi na: ${w[1]}`, w[2], () => showWs(w[0], { open: true })]));
let PAL = [], palSel = 0;
const where = (ws, sec) => WSN[ws] + (sec && sec !== WSN[ws] ? ' · ' + sec : '');
function palIndex() {
  const out = [], seen = new Set(), na = new Set();
  for (const s of SCHEMA) for (const it of s.items) {
    const key = it.k || it.id, box = document.querySelector(it.k ? `.ctl[data-k="${it.k}"]` : `.ctl[data-c="${it.id}"]`);
    seen.add(key);
    if (!box) continue;
    // podešavanje koje sada nema smisla (npr. bajonet dok je dno iz šablona) ne nudimo
    if (it.show && !it.show(P)) { na.add(box); continue; }
    const title = it.l || HELP_T[key] || key, h = HELP[key], opts = it.opts ? it.opts.map((o) => o[1]).join(' ') : '';
    out.push({ title, sub: where(s.ws, s.sec) + (it.adv ? ' · napredno' : ''), tf: fold(title), of: fold(opts), kw: fold([title, s.sec, WSN[s.ws], h ? h.join(' ') : ''].join(' ')), go: () => reveal(box) });
  }
  // ostale ikonice „i": dugmad, prikazi i kartice unutar radnih prostora
  const hiddenNow = (el, stop) => { for (let x = el; x && x !== stop; x = x.parentElement) if (x.hidden && !(x.matches('.ctl[data-adv]') && !na.has(x))) return true; return false; };
  document.querySelectorAll('#ctls .wsp button.info[data-help]').forEach((b) => {
    const key = b.dataset.help, wsEl = b.closest('.wsp');
    if (seen.has(key) || !HELP[key] || hiddenNow(b.parentElement, wsEl)) return;
    seen.add(key);
    const target = b.closest('.lh, .brow, .hrow, .row2, .ctl') || b, ws = wsEl.dataset.ws, sec = b.closest('details') ? b.closest('details').querySelector('summary').textContent : '';
    const title = HELP_T[key] || b.dataset.title || key;
    out.push({ title, sub: where(ws, sec), tf: fold(title), of: '', kw: fold([title, sec, WSN[ws], HELP[key].join(' ')].join(' ')), go: () => reveal(target) });
  });
  for (const [title, sub, fn] of ACTIONS) out.push({ title, sub, tf: fold(title), of: '', kw: fold(title + ' ' + sub), go: () => { closePalette(); fn(); } });
  for (const it of presetItems()) out.push({ title: it.name, sub: it.user ? 'Moj preset' : 'Preset', tf: fold(it.name), of: '', kw: fold(it.name + ' preset ' + (it.user ? 'moj' : '')), go: () => { closePalette(); applyPresetId(it.id); } });
  return out;
}
function palSearch(q) {
  const toks = fold(q).split(/\s+/).filter(Boolean);
  if (!toks.length) return PAL.filter((e) => /^Radnja|^Kartica|^Prikaz/.test(e.sub)).slice(0, 12);
  const res = [];
  for (const e of PAL) {
    let sc = 0;
    for (const t of toks) {
      if (e.tf.startsWith(t) || e.tf.includes(' ' + t)) sc += 4;
      else if (e.tf.includes(t)) sc += 3;
      else if (e.of.includes(t)) sc += 2;
      else if (e.kw.includes(t)) sc += 1;
      else { sc = -1; break; }
    }
    if (sc > 0) res.push([sc, e]);
  }
  return res.sort((a, b) => b[0] - a[0] || a[1].title.length - b[1].title.length).slice(0, 14).map((r) => r[1]);
}
function palRender() {
  const list = palSearch($('#palQ').value);
  palSel = Math.min(palSel, Math.max(0, list.length - 1));
  $('#palList').innerHTML = list.length ? list.map((e, i) => `<li role="option" id="pal${i}" data-i="${i}" aria-selected="${i === palSel}"><b>${esc(e.title)}</b><span>${esc(e.sub)}</span></li>`).join('') : '<li class="none">Ništa ne odgovara pretrazi.</li>';
  $('#palQ').setAttribute('aria-activedescendant', list.length ? 'pal' + palSel : '');
  $('#palList').__list = list;
  const cur = $('#pal' + palSel);
  if (cur) cur.scrollIntoView({ block: 'nearest' });
}
function openPalette() {
  PAL = palIndex(); palSel = 0;
  $('#palette').hidden = false;
  $('#palQ').value = '';
  palRender();
  $('#palQ').focus();
}
function closePalette() { if (!$('#palette').hidden) { $('#palette').hidden = true; } }
$('#searchBtn').addEventListener('click', openPalette);
$('#palQ').addEventListener('input', () => { palSel = 0; palRender(); });
$('#palQ').addEventListener('keydown', (e) => {
  const list = $('#palList').__list || [];
  if (e.key === 'ArrowDown') { e.preventDefault(); palSel = Math.min(list.length - 1, palSel + 1); palRender(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); palSel = Math.max(0, palSel - 1); palRender(); }
  else if (e.key === 'Enter') { e.preventDefault(); if (list[palSel]) list[palSel].go(); }
  else if (e.key === 'Escape') { e.preventDefault(); closePalette(); $('#searchBtn').focus(); }
});
$('#palList').addEventListener('click', (e) => { const li = e.target.closest('li[data-i]'); if (li) { const e2 = ($('#palList').__list || [])[+li.dataset.i]; if (e2) e2.go(); } });
$('#palette').addEventListener('click', (e) => { if (e.target.id === 'palette') closePalette(); });
document.addEventListener('keydown', (e) => {
  const typing = e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
  if (openDlg()) return;  // otvoren prozor (npr. pregled za odluku): ostatak stranice nije dostupan
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if ($('#palette').hidden) openPalette(); else closePalette(); }
  else if (e.key === '/' && !typing && $('#palette').hidden) { e.preventDefault(); openPalette(); }
  else if (e.key === 'Escape' && document.body.classList.contains('sheet') && $('#palette').hidden) closeSheet();
});

/* ---------- početak ---------- */
if (UI.all) document.body.dataset.ws = 'all';
$('#modeSeg').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'all') === UI.adv)));
// posle nadogradnje vodič se jednom otvori sam; na telefonu tada odmah kao list
const GUIDE_NEW = !UI.all && !store.get('talas.guide.v1');
if (GUIDE_NEW) { UI.ws = 'vodic'; UI.gstep = 0; store.set('talas.guide.v1', 1); }
showWs(UI.ws, { init: true, keepScroll: true });
if (GUIDE_NEW && mobile()) setTimeout(openSheet, 600);
if (guideStep() && guideStep().id === 'dizajn') renderStart();
showDock(UI.dock || 'checks', false, true);
window.addEventListener('resize', () => { if (!mobile()) closeSheet(); });
