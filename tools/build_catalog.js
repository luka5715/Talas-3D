// Pravi src/catalog.json: zvanični P2S 0.4 profili iz Bambu Studija i preporuke AzureFilm.
// node tools/build_catalog.js <BambuStudio>/resources/profiles/BBL/filament "<commit datum>"
const fs = require('fs');
const path = require('path');
const NP = require('../src/core.js');

const [dir, rev] = process.argv.slice(2);
if (!dir) { console.error('node tools/build_catalog.js <BambuStudio>/resources/profiles/BBL/filament "<commit datum>"'); process.exit(1); }
const files = [];
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.json')) files.push(p); } };
walk(dir);
const byName = new Map();
for (const f of files) {
  let o;
  try { o = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }
  if (o && typeof o === 'object' && o.name) byName.set(o.name, o);
}
const TARGET = 'Bambu Lab P2S 0.4 nozzle', items = [];
for (const [name, o] of byName) {
  if (o.instantiation !== 'true' || o.type !== 'filament') continue;
  const map = NP.resolveProfile(name, byName);
  if (!(map.compatible_printers || []).includes(TARGET)) continue;
  const r = NP.rollFromProfileMap(map, { id: 'bbl:' + name, source: 'p2s', srcNote: `Bambu Studio, profili ${rev || ''}`.trim(), printer: 'Bambu Lab P2S', nozzle: 0.4 });
  if (!r.type || r.s.temp == null) continue;
  items.push(r);
}
const byProfile = new Map(items.map((r) => [r.profile, r]));
const az = JSON.parse(fs.readFileSync(path.join(__dirname, 'azurefilm.json'), 'utf8'));
for (const a of az.items) {
  const base = byProfile.get(a.base);
  if (!base) { console.error('nema osnovnog profila', a.base); process.exit(1); }
  const s = JSON.parse(JSON.stringify(base.s));
  s.temp = a.nozzle; s.temp0 = a.nozzle; s.tLo = null; s.tHi = null;
  for (const b of ['textured', 'hot', 'eng']) { s.beds[b] = a.bed; s.beds0[b] = a.bed; }
  for (const b of ['cool', 'supertack']) { delete s.beds[b]; delete s.beds0[b]; }
  s.makerFlow = a.flow; s.flowMax = Math.min(base.s.flowMax, a.flow); s.makerChamber = a.chamber; s.dry = a.dry;
  if (a.hard) s.hard = a.hard;
  delete s.tLo; delete s.tHi; delete s.chamber;
  items.push({
    id: 'az:' + a.product.toLowerCase().replace(/[^a-z0-9+]+/g, '-'), name: 'AzureFilm ' + a.product, profile: 'AzureFilm ' + a.product, product: 'AzureFilm ' + a.product, vendor: 'AzureFilm', type: a.type,
    source: 'maker', srcNote: `temperature: azurefilm.com (${az.checked}); protok, gustina i hlađenje: ${base.profile}`, url: a.url, printer: 'Bambu Lab P2S', nozzle: 0.4,
    base: base.profile, bedNote: a.bedNote || '', nozzleNote: a.nozzleNote || '', s,
  });
}
// redosled: proizvođač, materijal, naziv
const vOrder = (v) => ({ 'Bambu Lab': 0, AzureFilm: 1, Generic: 2 }[v] != null ? { 'Bambu Lab': 0, AzureFilm: 1, Generic: 2 }[v] : 3);
items.sort((x, y) => vOrder(x.vendor) - vOrder(y.vendor) || x.type.localeCompare(y.type) || x.name.localeCompare(y.name));
// rolne iz kataloga ne nose prazna polja
for (const r of items) { for (const k of Object.keys(r.s)) if (r.s[k] == null) delete r.s[k]; }
const out = { built: new Date().toISOString().slice(0, 10), bambuStudio: rev || '', azurefilm: az.checked, printer: TARGET, items };
fs.writeFileSync(path.join(__dirname, '..', 'src', 'catalog.json'), JSON.stringify(out));
const cnt = {};
for (const r of items) cnt[r.vendor] = (cnt[r.vendor] || 0) + 1;
console.log('katalog:', items.length, JSON.stringify(cnt), (JSON.stringify(out).length / 1024).toFixed(1) + ' KB');
