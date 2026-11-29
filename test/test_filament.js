// Testovi za rolne i katalog filamenata: node test/test_filament.js [p2s_fixture.gcode.3mf] [BambuStudio/resources/profiles/BBL/filament]
const fs = require('fs');
const path = require('path');
const NP = require('../src/core.js');
const CAT = require('../src/catalog.json');

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const byProfile = new Map(CAT.items.map((r) => [r.profile, r]));

(async () => {
  const fx = process.argv[2] || path.join(__dirname, 'p2s_fixture.gcode.3mf'), bbl = process.argv[3];
  const tf = await NP.openTemplate(new Uint8Array(fs.readFileSync(fx)), path.basename(fx));
  const sc = NP.scanBytes(tf.gbytes), fi = NP.filamentIndex(sc.hdr, tf.sliceInfo);

  // 1. rolna iz isečenog fajla: vrednosti iz tvog profila (aktivni filament 2)
  const v12 = NP.rollFromConfig(sc.cfg, fi, { file: 'V12.gcode.3mf' }), s = v12.s;
  ok(v12.profile === 'AzureFilm PETG HS @BBL P2S' && v12.vendor === 'AzureFilm' && v12.type === 'PETG' && v12.color === '#C82132', `filament: ${v12.profile}, ${v12.vendor}, ${v12.type}, boja ${v12.color}`);
  ok(v12.printer === 'Bambu Lab P2S' && v12.nozzle === 0.4 && v12.plate === 'Textured PEI Plate' && v12.filIndex === 1, `štampač ${v12.printer} · ${v12.nozzle} mm · ${v12.plate} · filament ${v12.filIndex + 1}`);
  ok(s.temp === 240 && s.temp0 === 240 && s.beds.textured === 80 && s.flowMax === 10 && s.density === 1.27 && s.fanOff === 2 && s.fanMin === 30 && s.fanMax === 40, `240 °C, ploča 80 °C, 10 mm³/s, 1,27 g/cm³, ventilator ugašen 2 sloja pa 30–40 %`);
  ok(v12.srcNote === 'sačuvano iz V12.gcode.3mf' && v12.source === 'mine', 'poreklo: Moj profil, sačuvano iz V12');
  const mc = NP.machineFromConfig(sc.cfg, fi);
  ok(mc.printer === 'Bambu Lab P2S' && mc.filament.vendor === 'AzureFilm' && mc.filament.color === '#C82132', 'šablon: model štampača, proizvođač i boja filamenta');

  // 2. katalog: zvanični P2S 0.4 profili (obična dizna) i AzureFilm preporuke
  const asa = byProfile.get('Bambu ASA @BBL P2S 0.4 nozzle'), pla = byProfile.get('Bambu PLA Basic @BBL P2S');
  ok(asa && asa.source === 'p2s' && asa.type === 'ASA' && asa.s.temp === 270 && asa.s.beds.textured === 100 && asa.s.flowMax === 18 && asa.s.density === 1.05, `Bambu ASA P2S 0.4: ${asa.s.temp} °C, ploča ${asa.s.beds.textured} °C, ${asa.s.flowMax} mm³/s (Direct Drive Standard, ne High Flow 25/35)`);
  ok(pla && pla.s.flowMax === 21 && pla.s.beds.cool === 35 && pla.s.slowTime === 4, `Bambu PLA Basic P2S: ${pla.s.flowMax} mm³/s, Cool Plate ${pla.s.beds.cool} °C`);
  const az = CAT.items.filter((r) => r.vendor === 'AzureFilm'), azSilk = byProfile.get('AzureFilm PLA Silk'), azPet = byProfile.get('AzureFilm PETG Hyper Speed Transparent');
  ok(az.length === 30 && az.every((r) => r.source === 'maker' && r.url && /azurefilm\.com/.test(r.url) && r.s.flowMax <= byProfile.get(r.base).s.flowMax && r.s.makerFlow > 0), `AzureFilm: ${az.length} proizvoda, protok nikad iznad Generic P2S profila`);
  ok(azSilk.s.temp === 220 && azSilk.s.beds.textured === 50 && azSilk.s.flowMax === 7.5 && /Generic PLA Silk/.test(azSilk.srcNote), `AzureFilm PLA Silk: 220 °C, 50 °C, ${azSilk.s.flowMax} mm³/s (${azSilk.srcNote})`);
  ok(azPet.s.temp === 255 && azPet.s.beds.textured === 65 && azPet.s.makerFlow === 85 && azPet.s.flowMax === 16, `AzureFilm PETG HS Transparent: 255/65 °C, proizvođač ${azPet.s.makerFlow} → P2S ${azPet.s.flowMax} mm³/s`);
  const asaAll = CAT.items.filter((r) => NP.filFamily(r.type) === 'ASA').map((r) => r.name);
  ok(asaAll.includes('Bambu ASA') && asaAll.includes('AzureFilm ASA Original') && asaAll.includes('AzureFilm ASA Prime') && asaAll.includes('Generic ASA'), `filter ASA: ${asaAll.join(', ')}`);

  // 3. slaganje rolne i šablona
  const mAsa = NP.filamentMatch(asa, v12);
  ok(mAsa.level === 'err' && /ASA/.test(mAsa.items[0].text) && /PETG/.test(mAsa.items[0].text) && /240 °C/.test(mAsa.items[0].text), `ASA rolna, PETG šablon → greška: ${mAsa.items[0].text.slice(0, 110)}…`);
  ok(NP.filamentMatch(v12, v12).level === 'ok', 'ista rolna kao šablon → u redu');
  const mPet = NP.filamentMatch(azPet, v12);
  ok(mPet.level === 'warn' && mPet.items.some((q) => /drugi profil/.test(q.text)) && mPet.items.some((q) => /255 °C/.test(q.text)) && mPet.items.some((q) => /Ploča/.test(q.text)), `isti PETG, drugi profil: ${mPet.items.map((q) => q.text.split(':')[0]).join(' | ')}`);
  const cool = Object.assign({}, v12, { plate: 'Cool Plate' });
  ok(NP.filamentMatch(asa, cool).items.some((q) => q.level === 'err' && /Cool Plate/.test(q.text)), 'ploča sa temperaturom 0 u profilu → greška');
  const cf = byProfile.get('Bambu PLA-CF @BBL P2S 0.4 nozzle');
  ok(NP.filamentMatch(cf, Object.assign({}, v12, { type: 'PLA', profile: 'Bambu PLA Basic @BBL P2S' })).items.some((q) => /kaljena/.test(q.text)), 'CF filament traži kaljenu diznu');
  ok(NP.filamentMatch(v12, Object.assign({}, v12, { nozzle: 0.6 })).level === 'err', 'druga dizna (0,6) → greška');
  ok(NP.filamentMatch(v12, null).level === 'info', 'bez šablona → podsetnik da treba šablon');

  // 4. parametri iz rolne: protok, gustina, hlađenje, temperature od drugog sloja
  const pp = NP.rollPatch(azPet, v12);
  ok(pp.flowMax === 16 && pp.density === 1.28 && pp.fanOff === 3 && pp.minLayerTime === 25 && pp.temp2 === 255 && pp.bed2 === 65, `AzureFilm PETG HS Transparent na V12 šablonu: ${JSON.stringify({ flow: pp.flowMax, temp2: pp.temp2, bed2: pp.bed2, fanOff: pp.fanOff, minLayerTime: pp.minLayerTime })}`);
  const p0 = NP.rollPatch(v12, v12);
  ok(p0.temp2 === 0 && p0.bed2 === 0 && p0.flowMax === 10, 'ista rolna kao šablon: bez promene temperature posle prvog sloja');
  const hf = byProfile.get('Bambu PETG HF @BBL P2S 0.4 nozzle'), ph = NP.rollPatch(hf, null);
  ok(ph.temp2 === 245 && hf.s.temp0 === 230, `bez šablona: prvi sloj ${hf.s.temp0} °C, posle ${ph.temp2} °C (kao u profilu)`);
  const g1 = NP.generate(Object.assign({ H: 80, base: 'ring' }, NP.rollPatch(v12, v12))), g2 = NP.generate(Object.assign({ H: 80, base: 'ring' }, NP.rollPatch(pla, null)));
  const a1 = NP.analyze(g1), a2 = NP.analyze(g2);
  ok(a1.time >= a2.time, `vreme prati protok rolne: 10 mm³/s ${(a1.time / 60).toFixed(0)} min, 21 mm³/s ${(a2.time / 60).toFixed(0)} min`);

  // 5. uvoz korisničkog profila iz Bambu Studija: nasleđivanje iz kataloga, iz istih fajlova, ili poruka šta fali
  const user = { type: 'filament', name: 'AzureFilm PETG HS Moj', inherits: 'Generic PETG HF @BBL P2S 0.4 nozzle', from: 'User', filament_settings_id: ['AzureFilm PETG HS Moj'], filament_vendor: ['AzureFilm'],
    nozzle_temperature: ['240'], nozzle_temperature_initial_layer: ['240'], textured_plate_temp: ['80'], textured_plate_temp_initial_layer: ['80'], filament_max_volumetric_speed: ['10'] };
  const r1 = NP.importFilamentProfiles([user], byProfile);
  const u = r1.rolls[0];
  ok(r1.rolls.length === 1 && !r1.errors.length && u.s.temp === 240 && u.s.beds.textured === 80 && u.s.flowMax === 10 && u.s.fanMin === 20 && u.s.density === 1.28 && u.vendor === 'AzureFilm' && u.type === 'PETG' && u.printer === 'Bambu Lab P2S',
    `korisnički profil nasleđuje „Generic PETG HF @BBL P2S 0.4 nozzle" iz kataloga: ${u.s.temp} °C, ${u.s.flowMax} mm³/s, ventilator ${u.s.fanMin}–${u.s.fanMax} %`);
  const orphan = Object.assign({}, user, { name: 'Moj X1C', inherits: 'Generic PETG @BBL X1C' });
  const r2 = NP.importFilamentProfiles([orphan], byProfile);
  ok(!r2.rolls.length && r2.errors.length === 1 && r2.errors[0].missing === 'Generic PETG @BBL X1C' && /Učitaj ga zajedno/.test(r2.errors[0].msg), `bez osnovnog profila: ${r2.errors[0].msg.slice(0, 70)}…`);
  const base = { type: 'filament', name: 'Generic PETG @BBL X1C', inherits: 'fdm_filament_pet', instantiation: 'true', filament_type: ['PETG'], filament_vendor: ['Generic'], compatible_printers: ['Bambu Lab X1 Carbon 0.4 nozzle'], fan_min_speed: ['20'], fan_max_speed: ['40'] };
  const common = { type: 'filament', name: 'fdm_filament_pet', instantiation: 'false', filament_density: ['1.27'], nozzle_temperature: ['250'], filament_max_volumetric_speed: ['12'], filament_extruder_variant: ['Direct Drive Standard', 'Direct Drive High Flow'] };
  const r3 = NP.importFilamentProfiles([orphan, base, common], byProfile);
  const o3 = r3.rolls.find((r) => r.profile === 'Moj X1C');
  ok(!r3.errors.length && o3 && o3.s.temp === 240 && o3.s.density === 1.27 && o3.s.fanMax === 40 && o3.printer === 'Bambu Lab X1 Carbon' && r3.rolls.length === 1, `sa osnovnim profilom u istom uvozu: ${o3.s.temp} °C, ${o3.s.density} g/cm³, štampač ${o3.printer}; osnovni profili nisu posebne rolne`);
  ok(NP.filamentMatch(o3, v12).items.some((q) => /X1 Carbon/.test(q.text)), 'profil za drugi štampač → upozorenje');
  const variant = NP.rollFromProfileMap({ name: 'V', filament_type: ['PLA'], filament_extruder_variant: ['Direct Drive High Flow', 'Direct Drive Standard'], filament_max_volumetric_speed: ['40', '21'], nozzle_temperature: ['230', '220'] }, {});
  ok(variant.s.flowMax === 21 && variant.s.temp === 220, 'vrednost za „Direct Drive Standard" i kad nije prva u nizu');

  // 6. pravi fajlovi iz Bambu Studija (ako je repozitorijum dostupan): isti rezultat kao katalog
  if (bbl && fs.existsSync(bbl)) {
    const read = (n) => JSON.parse(fs.readFileSync(path.join(bbl, n + '.json'), 'utf8'));
    const only = NP.importFilamentProfiles([read('Bambu ASA @BBL P2S 0.4 nozzle')], new Map());
    ok(!only.rolls.length && only.errors[0].missing === 'Bambu ASA @base', `sam P2S fajl bez osnovnog: traži „${only.errors[0].missing}"`);
    const full = NP.importFilamentProfiles(['Bambu ASA @BBL P2S 0.4 nozzle', 'Bambu ASA @base', 'fdm_filament_asa', 'fdm_filament_common', 'fdm_filament_template_direct_dual_e3d'].map(read), new Map());
    const fr = full.rolls.find((r) => r.profile === 'Bambu ASA @BBL P2S 0.4 nozzle');
    ok(fr && full.rolls.length === 1 && JSON.stringify(fr.s) === JSON.stringify(asa.s), 'sa osnovnim profilima: jedna rolna, ista podešavanja kao u katalogu');
  } else console.log('     (bez Bambu Studio repozitorijuma: preskočena provera sa pravim fajlovima)');

  console.log(fails ? `\n${fails} TEST(OVA) PALO` : '\nSVI TESTOVI PROŠLI');
  process.exit(fails ? 1 : 0);
})();
