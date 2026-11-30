// Testovi v3: pravi P2S šablon (V12 bez geometrije modela), filament, hlađenje, dno, kraj, glava, serija, uzorak, dupli zid, 3MF.
// node test/test_v3.js test/p2s_fixture.gcode.3mf <out_dir> [pun_V12.gcode.3mf]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const NP = require('../src/core.js');

NP.setCodec({ inflateRaw: async (u) => new Uint8Array(zlib.inflateRawSync(u)), deflateRaw: async (u) => new Uint8Array(zlib.deflateRawSync(u)) });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= t;
const outDir = process.argv[3] || '.';

function absZAfter(text, marker) {
  const L = text.split('\n'), i0 = L.findIndex((s) => s.includes(marker));
  let abs = true, min = Infinity, n = 0, g3 = [];
  for (let i = i0; i < L.length; i++) {
    const code = L[i].split(';')[0].trim();
    if (/^G91\b/.test(code)) abs = false; else if (/^G90\b/.test(code)) abs = true;
    const m = /^G([0-3])\b.*Z(-?\d*\.?\d+)/.exec(code);
    if (m && abs) { min = Math.min(min, parseFloat(m[2])); n++; if (m[1] === '3' || m[1] === '2') g3.push(parseFloat(m[2])); }
  }
  return { min, n, g3 };
}

(async () => {
  const fx = process.argv[2];
  const tf = await NP.openTemplate(new Uint8Array(fs.readFileSync(fx)), path.basename(fx));
  let t0 = Date.now();
  const sc = NP.scanBytes(tf.gbytes);
  console.log('scan ms', Date.now() - t0, 'slojeva', sc.layers.length, 'linija', sc.lines);
  ok(sc.layers.length === 12 && sc.firstLayer === 0 && sc.spiralLayer === -1, `šablon: 12 slojeva, nije spiral vase (spiralLayer ${sc.spiralLayer})`);
  ok(near(sc.maxExtrZ, 2.84, 1e-6), `vrh šablona ${sc.maxExtrZ}`);
  ok(sc.cfg.spiral_mode === '0' && /PETG/.test(sc.cfg.filament_type), 'CONFIG_BLOCK pročitan');

  // 1. aktivni filament
  const fi = NP.filamentIndex(sc.hdr, tf.sliceInfo);
  ok(fi.index === 1 && fi.source === 'slice_info', `aktivni filament: ${fi.index + 1} (${fi.source})`);
  const mc = NP.machineFromConfig(sc.cfg, fi), f = mc.filament;
  console.log('filament', JSON.stringify(f));
  ok(mc.flowMax === 10 && mc.density === 1.27, `protok ${mc.flowMax} mm³/s, gustina ${mc.density} (ne 12/1.24 iz filamenta 1)`);
  ok(f.name === 'AzureFilm PETG HS @BBL P2S' && f.type === 'PETG' && f.temp === 240, `ime ${f.name}, ${f.type}, ${f.temp} °C`);
  ok(mc.vzMax === 20 && mc.accelZ === 500 && mc.accel === 1500 && mc.travelV === 1000 && mc.lineW === 0.52, `P2S: vz ${mc.vzMax}, az ${mc.accelZ}, a ${mc.accel}, travel ${mc.travelV}, linija ${mc.lineW}`);
  ok(f.bed === 80 && f.plate === 'Textured PEI Plate', `ploča ${f.plate}, ${f.bed} °C`);
  const cool = NP.coolingFromFilament(f);
  ok(cool.fanOff === 2 && cool.fanMin === 30 && cool.fanMax === 40 && cool.fanCoolTime === 30 && cool.minLayerTime === 12 && cool.minSpeed === 20, `hlađenje: ${JSON.stringify(cool)}`);
  ok(cool.ovhThr === 10 && cool.ovhFan === 60 && cool.temp2 === 0, 'prepust 10 % → 60 %, temperatura se ne menja posle 1. sloja');
  ok(NP.filamentIndex({ filament: '3' }, null).index === 2, 'filament iz zaglavlja kad nema slice_info');

  // 2. izbor dna za šablon koji nije vase
  const pB = NP.planTemplate(sc, { mode: 'bottom', sliceInfo: tf.sliceInfo });
  ok(pB.needsChoice && pB.errors.length === 1 && pB.choices.length === 12, `bez izbora nema tihog slaganja: ${pB.errors[0]}`);
  ok(pB.choices[6].keep === 7 && near(pB.choices[6].z, 1.64, 1e-6), `izbor 7 slojeva do ${pB.choices[6].z}`);
  const p7 = NP.planTemplate(sc, { mode: 'bottom', keepLayers: 7, sliceInfo: tf.sliceInfo });
  ok(!p7.errors.length && p7.layersKept === 7 && near(p7.z0, 1.64, 1e-6), `zadržano 7 slojeva, dno do ${p7.z0}`);
  ok(p7.keptMsg === 'Zadržavaš 7 slojeva šablona do 1.64 mm', p7.keptMsg);
  ok(p7.outline && p7.outline.circular && near(p7.outline.r, 70 - 0.26, 0.02) && near(p7.outline.cx, 128, 0.01), `ivica dna r ${p7.outline && p7.outline.r}`);
  ok(near(p7.retracted, 0, 1e-6) && near(p7.zAtCut, 1.64, 1e-6), `na sečenju: uvučeno ${p7.retracted}, Z ${p7.zAtCut}`);
  const pS = NP.planTemplate(sc, { mode: 'bottom', stack: true, sliceInfo: tf.sliceInfo });
  ok(pS.kind === 'stack' && near(pS.z0, 2.84, 1e-6) && pS.layersKept === 12 && pS.warnings.some((w) => /iznad celog/.test(w)), `slaganje na ceo predmet samo izričito (${pS.keptMsg})`);
  const pR = NP.planTemplate(sc, { mode: 'ring', sliceInfo: tf.sliceInfo });
  ok(!pR.errors.length && pR.layersKept === 0 && pR.keptMsg === 'Iz šablona se koriste samo start i kraj', pR.keptMsg);
  ok(pR.aux[1] && pR.aux[1].some((s) => /^M106 P10 S0/.test(s)) && pR.aux[3] && pR.aux[1].length === 5 && !pR.aux[4], `pomoćni ventilator po sloju iz šablona: ${JSON.stringify(pR.aux[1])}`);

  // 3. hlađenje u sopstvenom dnu i zidu (PETG profil)
  const P = Object.assign({}, NP.DEFAULTS, mc, cool, { H: 40, dBot: 140, dTop: 140, bulge: 0, base: 'own', hole: 'bayonet', layer: 0.24, firstH: 0.2, bottomH: 1.64 });
  delete P.filament; delete P.spiral; delete P.relE;
  const g = NP.generate(P), a = NP.analyze(g);
  const per = 2 * Math.PI * (70 - 0.26);
  let ltMin = Infinity;
  for (let k = 1; k < a.layerTime.length - 1; k++) if (a.layerTime[k + 1] > 0) ltMin = Math.min(ltMin, a.layerTime[k]);
  ok(a.nSlow > 100 && a.vSlowest >= 20 && a.vSlowest < per / 12 + 0.5 && ltMin >= 12 - 1e-6, `min. vreme sloja 12 s: ${a.nSlow} slojeva usporeno na prosečno ${(per / 12).toFixed(1)} mm/s, najkraći sloj ${ltMin.toFixed(2)} s`);
  const T = { tf, sc, plans: { ring: pR, bottom: p7 } };
  const res = await NP.exportJob(T, P, {}, { keepSim: true });
  console.log('export', res.ok, res.reasons, res.info && { delta: res.info.delta.toFixed(2), shifted: res.info.shifted, floored: res.info.floored, wipe: res.info.wipeSkipped, fan: res.info.fanLog });
  ok(res.ok && res.bytes && res.bytes.length > 1000, 'export ring + sopstveno dno prošao proveru i simulaciju');
  const txt = new TextDecoder().decode(await NP.entryData(NP.readZip(res.bytes).find((e) => e.name === 'Metadata/plate_1.gcode')));
  const body = txt.slice(txt.indexOf('TALAS: non-planar zid, pocetak'), txt.indexOf('TALAS: non-planar zid, kraj'));
  const fans = [...body.matchAll(/^M106 S([\d.]+)/gm)].map((m) => +m[1]);
  ok(fans[0] === 0 && fans.includes(76.5) && fans[fans.length - 1] === 102, `ventilator: ${fans.join(' → ')} (ugašen 2 sloja, dno 30 %, zid 40 %)`);
  const layersTxt = body.split('; CHANGE_LAYER');
  ok(/M106 S0/.test(layersTxt[1]) && !/M106 S/.test(layersTxt[2]) && /M106 S76\.5/.test(layersTxt[3]) && /M106 P10 S0/.test(layersTxt[2]), 'ventilator se pali tek u 3. sloju, pomoćni po šablonu u 1–3');
  ok(/M106 P10 S0/.test(layersTxt[1]) && /M622 J0/.test(layersTxt[1]), 'pomoćni ventilator u 1. sloju kao u šablonu');
  ok(!/M104/.test(body), 'PETG 240/240 °C: nema promene temperature');
  ok(!/; WIPE_START/.test(txt.slice(txt.indexOf('TALAS: non-planar zid, kraj'))) && res.info.wipeSkipped >= 5, `brisanje šablona posle zida izbačeno (${res.info.wipeSkipped} linija)`);
  const zz = absZAfter(txt, 'TALAS: non-planar zid, kraj');
  ok(zz.min >= a.zMax - 1e-6 && zz.g3.length === 1 && zz.g3[0] >= a.zMax + 1 - 1e-6, `kraj: najniži Z ${zz.min.toFixed(2)} ≥ vrh ${a.zMax.toFixed(2)}, G3 Z ${zz.g3[0]}`);
  ok(/M1003 S0/.test(txt.slice(txt.indexOf('TALAS: non-planar zid, kraj'))), 'M1003 S0 (powerloss) ostaje u kraju');
  ok(res.sim.stats.headHits === 0 && res.sim.stats.flagged === 0, `simulacija celom glavom: ${res.sim.stats.headHits} sudara`);
  fs.writeFileSync(path.join(outDir, 'v3_own_petg.gcode.3mf'), res.bytes);

  // temperatura posle prvog sloja kad je različita
  const g2 = NP.generate(Object.assign({}, P, { temp2: 250, bed2: 75, H: 10 })), a2 = NP.analyze(g2);
  const b2 = NP.bodyLines(g2, a2, {}).lines.join('\n').split('; CHANGE_LAYER');
  ok(!/M104/.test(b2[1]) && /M104 S250/.test(b2[2]) && /M140 S75/.test(b2[2]), 'M104/M140 posle prvog sloja');

  // prepust: zid koji se širi pali ventilator za prepust (60 %)
  const gO = NP.generate(Object.assign({}, P, { profileMode: 'simple', dBot: 120, dTop: 160, bulge: 0, H: 40 })), aO = NP.analyze(gO);
  const fO = NP.bodyLines(gO, aO, {}).fanLog;
  ok(fO.some((q) => q[2] === 153), `prepust ${(100 * aO.layerOvh[20]).toFixed(0)} % širine linije → M106 S153 (${JSON.stringify(fO)})`);
  const sch = NP.fanSchedule(g, a, 0);
  ok(sch.length === 3 && sch[0].fan === 0 && sch[0].to === 2 && sch[1].fan === 30 && sch[2].fan === 40, `raspored: ${sch.map((r) => `${r.from}–${r.to}: ${r.fan}%`).join(', ')}`);

  // 4. dno iz šablona (7 slojeva) i Z pomeranje G3
  const Pb = Object.assign({}, P, { base: 'bottom', z0: p7.z0, cx: p7.outline.cx, cy: p7.outline.cy });
  Object.assign(Pb, NP.matchBottom(Pb, p7.outline.r, p7.z0));
  const rb = await NP.exportJob(T, Pb, {}, { keepSim: true });
  ok(rb.ok, `dno iz šablona: ${rb.reasons.join('; ') || 'ok'}`);
  const tb = new TextDecoder().decode(await NP.entryData(NP.readZip(rb.bytes).find((e) => e.name === 'Metadata/plate_1.gcode')));
  ok(tb.includes('; layer 7 gotov') && !tb.includes('; layer 8 gotov'), 'zadržano tačno 7 slojeva šablona');
  ok(tb.includes('; total layer number: ' + rb.info.layers) && tb.includes('; max_z_height: ' + rb.zMax.toFixed(2)), `zaglavlje: ${rb.info.layers} slojeva, vrh ${rb.zMax.toFixed(2)}`);
  const zb = absZAfter(tb, 'TALAS: non-planar zid, kraj');
  ok(zb.min >= rb.zMax - 1e-6 && zb.g3[0] >= rb.zMax, `G3 Z ${zb.g3[0]} posle zida`);
  let lp = -1, lr = 1e9, mono = true;
  for (const m of tb.matchAll(/^M73 P(\d+) R(\d+)/gm)) { if (+m[1] < lp || +m[2] > lr) mono = false; lp = +m[1]; lr = +m[2]; }
  ok(mono, 'M73 monotono');
  const bodyB = tb.slice(tb.indexOf('TALAS: non-planar zid, pocetak'));
  // red sa parametrima raste sa svakom novom opcijom, pa se prvih 4000 znakova broji posle njega
  const afterParams = bodyB.slice(bodyB.indexOf('\n', bodyB.indexOf('talas_params')));
  ok(/^M106 S102/m.test(afterParams.slice(0, 4000)), 'zid na dnu iz šablona: ventilator 40 % od prvog sloja zida (sloj 8)');
  // stari kod je pomerao samo G0/G1: G3 Z bi ostao na 3.24, ispod zida
  const oldStyle = tb.replace(/^G3 Z[\d.]+ (I1\.217)/m, 'G3 Z3.24 $1');
  ok(NP.simulateGcode(oldStyle, { maxH: 256, head: Pb }).stats.headHits > 0, 'simulacija hvata G3 spust u zid (stara greška)');

  // 5. glava u praznom hodu: bočni prolaz pored zida
  const wall = ['; ===== TALAS: non-planar zid, pocetak =====', 'G90', 'M83', 'G1 X158 Y128 Z0.2 F3000'];
  for (let k = 0; k < 160; k++) for (let j = 1; j <= 60; j++) { const th = (2 * Math.PI * j) / 60, zz2 = 0.2 + 0.25 * (k + j / 60); wall.push(`G1 X${(128 + 30 * Math.cos(th)).toFixed(3)} Y${(128 + 30 * Math.sin(th)).toFixed(3)} Z${zz2.toFixed(3)} E0.03`); }
  wall.push('; ===== TALAS: non-planar zid, kraj =====', 'G1 Z41 F600', 'G1 X200 Y128 F12000', 'G1 Z20 F600', 'G1 X200 Y40 F12000', 'G1 X166 Y40', 'G1 X166 Y200 F12000');
  const head = Object.assign({}, NP.DEFAULTS);
  const sTip = NP.simulateGcode(wall.join('\n'), { maxH: 256 }), sHead = NP.simulateGcode(wall.join('\n'), { maxH: 256, head });
  ok(sTip.stats.flagged === 0 && sHead.stats.headHits > 0, `bočni prolaz 8 mm od zida na Z 20: samo vrh ${sTip.stats.flagged}, cela glava ${sHead.stats.headHits}`);
  const far = wall.slice(0, -3).concat(['G1 X200 Y40 F12000', 'G1 X236 Y40']);
  ok(NP.simulateGcode(far.join('\n'), { maxH: 256, head }).stats.headHits === 0, 'spuštanje i prolaz 42 mm od zida su bezbedni');

  // 5b. isti prolaz u zadržanom delu šablona (posle prvog sloja) se proverava; start pre prvog sloja se samo prikazuje
  const wallOnly = wall.slice(4, wall.indexOf('; ===== TALAS: non-planar zid, kraj ====='));
  const pass = wall.slice(wall.indexOf('; ===== TALAS: non-planar zid, kraj =====') + 1);
  const kept = ['G90', 'M83', '; CHANGE_LAYER', '; Z_HEIGHT: 0.2', 'G1 X158 Y128 Z0.2 F3000'].concat(wallOnly, pass, ['; ===== TALAS: non-planar zid, pocetak =====', '; ===== TALAS: non-planar zid, kraj =====']);
  const sKept = NP.simulateGcode(kept.join('\n'), { maxH: 256, head });
  const sStart = NP.simulateGcode(['G90', 'M83', 'G1 X158 Y128 Z0.2 F3000'].concat(wallOnly, pass).join('\n'), { maxH: 256, head });
  ok(sKept.stats.hitsTpl > 0 && sKept.stats.hitsOwn === 0 && sStart.stats.headHits === 0 && sStart.stats.checked === 0,
    `zadržani deo šablona: ${sKept.stats.hitsTpl} sudara (proverava se); start pre prvog sloja: ${sStart.stats.checked} provera (samo prikaz)`);

  // 5c. spiral vase: profil odlučuje; kratka rampa šava (scarf) nije spirala
  const mk = (cfgLine, ramp, spiralFrom) => {
    const L = (cfgLine ? ['; CONFIG_BLOCK_START', cfgLine, '; CONFIG_BLOCK_END'] : []).concat(['G90', 'M83']);
    for (let k = 0; k < 8; k++) {
      const z = 0.2 + 0.24 * k;
      L.push('; CHANGE_LAYER', `; Z_HEIGHT: ${z.toFixed(2)}`, `G1 Z${z.toFixed(2)}`, 'G1 X198 Y128 F12000', '; FEATURE: Outer wall');
      if (ramp && k === 1) L.push(`G1 X197.9 Y131 Z${(z - 0.12).toFixed(2)} E.05`, `G1 X197.6 Y134 Z${z.toFixed(2)} E.05`);
      for (let j = 1; j <= 120; j++) { const th = (2 * Math.PI * j) / 120; L.push(`G1 X${(128 + 70 * Math.cos(th)).toFixed(3)} Y${(128 + 70 * Math.sin(th)).toFixed(3)}${spiralFrom != null && k >= spiralFrom ? ` Z${(z + (0.24 * j) / 120).toFixed(3)}` : ''} E.1`); }
    }
    return NP.scanGcode(L.join('\n'));
  };
  const s0 = mk('; spiral_mode = 0', true), sN = mk(null, true), s1 = mk('; spiral_mode = 1', false, 3), sP = mk(null, false, 3), s0v = mk('; spiral_mode = 0', false, 3);
  ok(s0.spiralLayer === -1 && s0.spiralBy === 'config' && NP.planTemplate(s0, { mode: 'bottom' }).needsChoice, 'spiral_mode = 0 + rampa šava: nije spirala, traži se izbor dna');
  ok(sN.spiralLayer === -1 && sN.spiralBy === 'path', 'bez spiral_mode: kratka rampa nije spirala');
  ok(s1.spiralLayer === 3 && sP.spiralLayer === 3 && s0v.spiralLayer === -1, `prava spirala: iz profila ${s1.spiralLayer}, iz putanje ${sP.spiralLayer}; profil 0 ima prednost (${s0v.spiralLayer})`);

  // 6. serija: samo proverene stavke
  const items = [{ name: 'Ana', o: {} }, { name: 'Previsok', o: { H: 300 } }, { name: 'Strmi talasi', o: { amp: 3, nWaves: 30, clearance: 1.2, ductH: 2, clearMeasured: true } }];
  const rep = [];
  for (const it of items) { const r = await NP.exportJob(T, Object.assign({}, P, it.o), {}); rep.push({ name: it.name, ok: r.ok, reasons: r.reasons, zMax: r.zMax, bytes: r.bytes }); }
  console.log(rep.map((r) => `${r.name}: ${r.ok ? 'ok' : r.reasons.join(' | ')} (${r.zMax.toFixed(1)} mm)`).join('\n'));
  ok(rep[0].ok && !rep[1].ok && !rep[2].ok && rep[1].reasons.some((s) => /Visina/.test(s)) && rep[2].reasons.some((s) => /Sudar glave/.test(s)) && !rep[1].bytes, 'serija: previsok i sudar odbijeni sa razlogom, bez fajla');

  // 7. uzorak dela abažura
  const Pd = Object.assign({}, P, { base: 'own', profileMode: 'curve', profile: [[0, 150], [0.5, 176], [1, 120]], H: 160, amp: 0.8, nWaves: 18 });
  const gd = NP.generate(Pd), gs = NP.generate(Object.assign({}, Pd, { sample: true, sampleZ: 80, sampleH: 25 })), as = NP.analyze(gs);
  ok(gs.sample && !gs.bottom && gs.pre === gs.n && near(gs.zTop - gs.z0, 25, 1e-9), `uzorak: ravan prvi krug, visina ${(gs.zTop - gs.z0).toFixed(1)} mm`);
  const pf = NP.profileFn(NP.withDefaults(Pd)), rs = Math.hypot(gs.x[gs.pre + 3] - 128, gs.y[gs.pre + 3] - 128);
  ok(near(rs, pf(80), 0.05), `uzorak počinje prečnikom dizajna na 80 mm: ${(2 * rs).toFixed(2)} prema ${(2 * pf(80)).toFixed(2)}`);
  let ampTop = 0;
  for (let i = gs.x.length - gs.n; i < gs.x.length; i++) ampTop = Math.max(ampTop, Math.abs(gs.z[i] - (gs.z0 + (gs.lay[i] * 0.24))));
  ok(near(ampTop, 0.8, 0.05) && as.tMin >= -1e-9 && as.zMax < 27, `uzorak: talas ${ampTop.toFixed(2)} mm kao na abažuru, vrh ${as.zMax.toFixed(1)}`);
  const best = NP.sampleBest(Pd, {});
  ok(best > 1.64 + 8 && best < 160 - 25, `najizraženiji deo: od ${best} mm (posle ulaza talasa, ceo isečak u abažuru)`);
  const rsm = await NP.exportJob(T, Object.assign({}, Pd, { sample: true, sampleZ: best, sampleH: 25 }), {}, { keepSim: true });
  ok(rsm.ok && rsm.plan.kind === 'ring' && rsm.sim.stats.headHits === 0, `uzorak: export sa start/kraj šablona, bez lažnog sudara na kraju (${rsm.reasons.join('; ') || 'ok'})`);
  // 3MF oblik uzorka ima istu visinu i isti početni prsten kao putanja
  const Ps = Object.assign({}, Pd, { sample: true, sampleZ: 80, sampleH: 25 }), gsm = NP.generate(Ps), asm2 = NP.analyze(gsm), ms = NP.shapeMesh(Ps, {});
  let mz = 0, rb0 = Infinity, rb1 = 0;
  for (let i = 0; i < ms.verts.length; i += 3) { mz = Math.max(mz, ms.verts[i + 2]); if (ms.verts[i + 2] === 0) { const r = Math.hypot(ms.verts[i], ms.verts[i + 1]); rb0 = Math.min(rb0, r); rb1 = Math.max(rb1, r); } }
  const rPath = Math.hypot(gsm.x[3] - 128, gsm.y[3] - 128);
  ok(near(mz, 0.2 + 25, 1e-6) && Math.abs(asm2.zMax - mz) <= 0.8 + 0.05 && near(rb1, rPath + 0.25, 0.05), `3MF uzorka: visina ${mz.toFixed(2)} (putanja ${asm2.zMax.toFixed(2)} sa talasom), spoljni prsten ${rb1.toFixed(2)} = putanja ${rPath.toFixed(2)} + pola linije`);
  void gd;

  // 8. dupli zid samo u donjoj zoni (bez talasa: čista geometrija prelaza; sa talasima: debljina posle rampe)
  const Pw = Object.assign({}, P, { H: 40, doubleWall: true, dwZone: 10, amp: 0.8 });
  const gw = NP.generate(Pw), aw = NP.analyze(gw);
  const gf = NP.generate(Object.assign({}, Pw, { pattern: 'none' }));
  const thick = (G, zFrom) => { let lo = Infinity, hi = 0; for (let i = 0; i < G.x.length; i++) if (G.z[i] >= zFrom && G.prev[i] >= 0) { lo = Math.min(lo, G.t[i]); hi = Math.max(hi, G.t[i]); } return [lo, hi]; };
  const [flo, fhi] = thick(gf, 1.64 + 0.48), [wlo, whi] = thick(gw, 1.64 + 8 + 0.8);
  ok(flo >= 0.24 - 1e-6 && fhi <= 0.24 * (1 + 1 / 8) + 1e-6, `zona duplog zida: debljina ${flo.toFixed(3)}–${fhi.toFixed(3)} (prelaz bez tankih mesta)`);
  ok(wlo >= 0.24 - 1e-6 && whi <= 0.24 * (1 + 1 / 8) + 1e-6, `sa talasima posle rampe: ${wlo.toFixed(3)}–${whi.toFixed(3)}`);
  let zJump = 0, lastOuter = -1;
  for (let r = 0; r < gf.revWall.length; r++) if (!gf.revWall[r]) {
    const i = r * gf.n;
    if (lastOuter >= 0 && gf.z[i] > 11.64 + 0.24) zJump = Math.max(zJump, gf.z[i] - gf.z[lastOuter]);
    lastOuter = Math.min(gf.x.length - 1, i + gf.n - 1);
  }
  ok(zJump <= 0.24 / gf.n + 1e-9 && gf.revWall.slice(-10).every((w) => !w), `iznad zone spoljni zid je jedna spirala (skok ${zJump.toFixed(5)})`);
  const a1 = NP.analyze(NP.generate(Object.assign({}, Pw, { doubleWall: false }))), a2w = NP.analyze(NP.generate(Object.assign({}, Pw, { dwZone: 0 })));
  console.log(`1 zid ${(a1.time / 60).toFixed(0)} min ${a1.mass.toFixed(1)} g | zona 10 mm ${(aw.time / 60).toFixed(0)} min ${aw.mass.toFixed(1)} g | 2 zida ${(a2w.time / 60).toFixed(0)} min ${a2w.mass.toFixed(1)} g`);
  ok(a1.mass < aw.mass && aw.mass < a2w.mass && a1.time < aw.time && aw.time < a2w.time, 'poređenje: zona je između jednog i dva zida');
  const bw = NP.bodyLines(gw, aw, {}).lines.join('\n');
  ok((bw.match(/; FEATURE: Inner wall/g) || []).length > 30 && (bw.match(/; CHANGE_LAYER/g) || []).length === Math.round(gw.loops) + gw.bottom.layerStart.length, 'jedan CHANGE_LAYER po sloju i kad je zid dupli');

  // 9. bajonet sa zazorom i probni prsten
  const pc = NP.withDefaults({ bayClear: 0.3 });
  ok(near(NP.holeRadius(pc, Math.PI / 3), 55.8 / 2 + 0.3, 1e-9) && near(NP.holeRadius(pc, 0), 62 / 2 + 0.3, 1e-9), 'zazor bajoneta širi rupu i zareze');
  const gr = NP.generate({ base: 'own', H: 6, pattern: 'none', bayClear: 0.2, dBot: 120, dTop: 120, bulge: 0 });
  ok(gr.bottom && near(gr.bottom.holeMax, 31.2, 1e-9), 'probni prsten: dno sa bajonetom + nizak zid');

  // 10. 3MF sa geometrijom
  const gm = await NP.geometry3mf(Object.assign({}, Pd, { H: 60 }), {});
  const ent = NP.readZip(gm.bytes), mdl = new TextDecoder().decode(await NP.entryData(ent.find((e) => e.name === '3D/3dmodel.model')));
  const V = [...mdl.matchAll(/<vertex x="([-\d.]+)" y="([-\d.]+)" z="([-\d.]+)"/g)].map((m) => [+m[1], +m[2], +m[3]]);
  const Tr = [...mdl.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)].map((m) => [+m[1], +m[2], +m[3]]);
  const edges = new Map();
  let vol = 0;
  for (const [i, j, k] of Tr) {
    for (const [u, v] of [[i, j], [j, k], [k, i]]) edges.set(u + ',' + v, (edges.get(u + ',' + v) || 0) + 1);
    const A = V[i], B = V[j], C = V[k];
    vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
  }
  let open = 0;
  for (const [k] of edges) { const [u, v] = k.split(','); if (!edges.has(v + ',' + u)) open++; }
  ok(ent.some((e) => e.name === '[Content_Types].xml') && V.length === gm.verts && open === 0 && vol > 0, `3MF: ${gm.verts} temena, ${gm.tris} trouglova, zatvoren, zapremina ${(vol / 1000).toFixed(1)} cm³`);
  fs.writeFileSync(path.join(outDir, 'talas_oblik.3mf'), gm.bytes);

  // 11. STL sa unutrašnjim zidom: upozorenje šta se gubi
  const tube = [];
  const N = 96, Hh = 40;
  for (let k = 0; k < N; k++) {
    const a0 = (2 * Math.PI * k) / N, a1 = (2 * Math.PI * (k + 1)) / N;
    for (const [r, flip] of [[50, false], [40, true]]) {
      const p00 = [r * Math.cos(a0), r * Math.sin(a0), 0], p01 = [r * Math.cos(a1), r * Math.sin(a1), 0], p10 = [p00[0], p00[1], Hh], p11 = [p01[0], p01[1], Hh];
      tube.push(flip ? [p00, p11, p01] : [p00, p01, p11], flip ? [p00, p10, p11] : [p00, p11, p10]);
    }
  }
  const buf = Buffer.alloc(84 + 50 * tube.length);
  buf.writeUInt32LE(tube.length, 80);
  tube.forEach((t, i) => t.forEach((v, j) => v.forEach((c, q) => buf.writeFloatLE(c, 84 + 50 * i + 12 + (j * 3 + q) * 4))));
  fs.writeFileSync(path.join(outDir, 'tube.stl'), buf);
  const sg = NP.stlRadialGrid(NP.parseSTL(new Uint8Array(buf)));
  const gst = NP.generate({ section: 'stl', H: 40, base: 'ring' }, { stl: sg }), ast = NP.analyze(gst);
  const cst = NP.checks(gst, ast, NP.headCheck(gst), null).find((c) => c.id === 'stlLoss');
  ok(sg.lossFrac > 0.9 && cst && cst.level === 'warn' && sg.edges.length > 1000, `STL cev: ${Math.round(100 * sg.lossFrac)} % preseka ima unutrašnji zid → ${cst && cst.detail}`);

  // 12. pun V12 (opciono): brzina i memorija
  const full = process.argv[4];
  if (full && fs.existsSync(full)) {
    const m0 = process.memoryUsage().rss;
    t0 = Date.now();
    const tfF = await NP.openTemplate(new Uint8Array(fs.readFileSync(full)), path.basename(full));
    const tOpen = Date.now() - t0;
    t0 = Date.now();
    const scF = NP.scanBytes(tfF.gbytes);
    const tScan = Date.now() - t0;
    console.log(`V12: otvaranje ${tOpen} ms, skeniranje ${tScan} ms, ${scF.lines} linija, ${scF.layers.length} slojeva, RSS +${((process.memoryUsage().rss - m0) / 1e6).toFixed(0)} MB`);
    ok(scF.layers.length === 875 && near(scF.maxExtrZ, 209.96, 1e-6) && scF.spiralLayer === -1, `V12: 875 slojeva, vrh ${scF.maxExtrZ}`);
    const pF = NP.planTemplate(scF, { mode: 'bottom', sliceInfo: tfF.sliceInfo });
    ok(pF.needsChoice && pF.mc.flowMax === 10 && pF.mc.filament.name.startsWith('AzureFilm PETG'), `V12: traži izbor dna, filament ${pF.mc.filament.name.slice(0, 40)}…`);
    const pF7 = NP.planTemplate(scF, { mode: 'bottom', keepLayers: 7, sliceInfo: tfF.sliceInfo });
    console.log('V12 dno 7 slojeva:', pF7.keptMsg, pF7.outline && { r: pF7.outline.r, rms: pF7.outline.rms, circular: pF7.outline.circular });
    const pFR = NP.planTemplate(scF, { mode: 'ring', sliceInfo: tfF.sliceInfo });
    const PF = Object.assign({}, NP.DEFAULTS, pFR.mc, NP.coolingFromFilament(pFR.mc.filament), { H: 160, base: 'own', layer: 0.24 });
    delete PF.filament; delete PF.spiral; delete PF.relE;
    t0 = Date.now();
    const rF = await NP.exportJob({ tf: tfF, sc: scF, plans: { ring: pFR, bottom: pF7 } }, PF, {});
    console.log(`V12 export (ring + sopstveno dno, 160 mm): ${Date.now() - t0} ms, ${rF.ok ? 'ok' : rF.reasons.join('; ')}, ${(rF.bytes ? rF.bytes.length / 1e6 : 0).toFixed(1)} MB`);
    ok(rF.ok, 'V12: export prošao proveru i simulaciju');
    t0 = Date.now();
    const sF = NP.simulateGcode(tfF.gbytes, { maxH: 256, head: PF, maxShow: 800000 });
    console.log(`V12 cela simulacija: ${Date.now() - t0} ms, ${sF.n} segmenata za prikaz (svaki ${sF.stats.stride0}.), ${sF.stats.extr + sF.stats.travel} pokreta, ${sF.stats.checked} praznih hodova proveren celom glavom`);
    ok(sF.n <= 900000 && sF.stats.stride0 > 1, 'prikaz proređen, provera puna');
    ok(sF.stats.checked > 10000 && sF.stats.headHits === 0, `V12: svih 875 slojeva provereno celom glavom, ${sF.stats.headHits} lažnih sudara`);
    ok(scF.spiralBy === 'config', 'V12: spiral vase iz profila (spiral_mode = 0)');
    ok(scF.layers.length && NP.keptSegments(scF, pF7.cutOff, 200000).length > 0, 'segmenti zadržanog dna za prikaz');
  } else console.log('(pun V12 fajl nije zadat, preskačem test brzine)');

  console.log(fails ? `\n${fails} TEST(OVA) PALO` : '\nSVI TESTOVI PROŠLI');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
