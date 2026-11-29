// Testovi za oblikovanje siluete: presek po visini, rebra sa krivom dubine, kriva talasa, gornji rub, prepust, prelaz na postolje.
// node test/test_silhouette.js <out_dir>
const fs = require('fs');
const path = require('path');
const NP = require('../src/core.js');

let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= t;
const D = Math.PI / 180;

// probni model iz predloga: opalni abažur Ø210 × 145, krug dole, šest širokih nabora iznad sredine, vrh u tri latice
const OPAL = {
  H: 145, profileMode: 'curve', profile: [[0, 130], [0.45, 210], [0.8, 196], [1, 168]], section: 'blend',
  secKeys: [[0, 0, 1, 0, 0], [0.55, 0, 1, 0, 0], [1, 3, 3, 0.06, 0]],
  ribN: 6, ribDepth: -4, ribShape: 'soft', ribTwist: 0, ribCurve: [[0, 0], [0.3, 0.35], [0.62, 1], [0.9, 0.45], [1, 0.25]],
  pattern: 'waves', nWaves: 24, amp: 0.5, rampIn: 8, rim: 'flat', rimH: 8, base: 'own', hole: 'bayonet', layer: 0.24,
};

(() => {
  // 1. presek po visini: krug dole, oval u sredini, latice na vrhu
  const p1 = NP.withDefaults({ section: 'blend', H: 100, secKeys: [[0, 0, 1, 0, 0], [0.5, 1, 0.8, 0, 0], [1, 3, 3, 0.1, 0]] });
  const sf = NP.sectionFn(p1);
  let mn0 = 9, mx0 = 0, mn5 = 9, mx5 = 0, mx1 = 0, mn1 = 9;
  for (let k = 0; k < 360; k++) { const th = k * D; mn0 = Math.min(mn0, sf(th, 0)); mx0 = Math.max(mx0, sf(th, 0)); mn5 = Math.min(mn5, sf(th, 50)); mx5 = Math.max(mx5, sf(th, 50)); mn1 = Math.min(mn1, sf(th, 100)); mx1 = Math.max(mx1, sf(th, 100)); }
  ok(near(mn0, 1, 1e-9) && near(mx0, 1, 1e-9), 'dole krug (odgovara postolju)');
  ok(near(mx5, 1, 1e-9) && near(mn5, 0.8, 1e-6) && near(sf(0, 50), 1, 1e-9) && near(sf(90 * D, 50), 0.8, 1e-6), `u sredini oval 1 × ${mn5.toFixed(3)} (spreda širok, sa boka uži)`);
  ok(near(mx1, 1.1, 1e-9) && near(mn1, 0.9, 1e-9) && near(sf(0, 100), 1.1, 1e-9) && near(sf(60 * D, 100), 0.9, 1e-9), 'na vrhu tri latice ±10 %');
  let jump = 0;
  for (let z = 0; z < 100; z += 0.5) jump = Math.max(jump, Math.abs(sf(37 * D, z + 0.5) - sf(37 * D, z)));
  ok(jump < 0.01, `prelaz između preseka je gladak (najveći skok ${jump.toFixed(4)} na 0.5 mm)`);
  const pRot = NP.withDefaults({ section: 'blend', H: 100, secKeys: [[0, 1, 0.8, 0, 90]] });
  ok(near(NP.sectionFn(pRot)(90 * D, 10), 1, 1e-9), 'zaokret preseka (90°)');

  // 2. rebra sa krivom dubine: ravno dole, najdublje iznad sredine, mekše pred otvorom
  const p2 = NP.withDefaults({ H: 100, ribN: 6, ribDepth: -4, ribShape: 'soft', ribCurve: [[0, 0], [0.62, 1], [1, 0.25]], fineN: 60, fineDepth: 0.3, fineShape: 'sharp', fineCurve: [[0, 1], [1, 0]] });
  const rb = NP.ribsFn(p2);
  ok(near(rb(0, 0), 0.3, 1e-9) && near(rb(Math.PI / 60, 0), 0, 1e-9), `dole: velika rebra 0, fina puna (${rb(0, 0).toFixed(3)} na rebru, ${rb(Math.PI / 60, 0).toFixed(3)} u žlebu)`);
  ok(near(rb(0, 62), -4 + 0.3 * 0.38, 1e-6), `iznad sredine: veliko rebro −4 mm, fina blede (${rb(0, 62).toFixed(3)})`);
  ok(near(rb(0, 100), -1, 1e-9) && near(rb(Math.PI / 6, 62), 0.3 * 0.38, 1e-6), `na vrhu velika rebra −1 mm, fina nestala; između velikih rebara samo fina (${rb(Math.PI / 6, 62).toFixed(3)})`);
  ok(near(NP.ribShape('sharp', 0), 1, 1e-12) && near(NP.ribShape('sharp', Math.PI), 0, 1e-12) && near(NP.ribShape('tri', Math.PI / 2), 0.5, 1e-12), 'oblici rebra: mekana, oštri žlebovi, trougao');
  const g2 = NP.generate(Object.assign({}, p2, { pattern: 'none', base: 'ring' }));
  let dMin = 9, dMax = -9;
  const n = g2.n, row = g2.pre + Math.round(((62 - 0.2) / 0.28)) * n;
  for (let j = 0; j < n; j++) { const i = row + j, r = Math.hypot(g2.x[i] - 128, g2.y[i] - 128) - NP.profileFn(g2.p)(g2.z[i]); dMin = Math.min(dMin, r); dMax = Math.max(dMax, r); }
  ok(near(dMin, -4, 0.15) && dMax > 0 && dMax < 0.15, `putanja na 62 mm prati rebra: ${dMin.toFixed(2)} … +${dMax.toFixed(2)} mm`);

  // 2b. kriva amplitude talasa po Z, odvojena od rebara
  const p3 = { H: 100, base: 'ring', pattern: 'waves', amp: 1, rampIn: 0.1, waveCurveOn: true, waveCurve: [[0, 0.2], [0.5, 1], [1, 0.2]], layer: 0.25 };
  const g3 = NP.generate(p3), amps = [];
  for (const zz of [10, 50, 90]) { const r0 = g3.pre + Math.round(((zz - 0.2) / 0.25)) * g3.n; let m = 0; for (let j = 0; j < g3.n; j++) { const i = r0 + j; m = Math.max(m, Math.abs(g3.z[i] - (0.2 + g3.lay[i] * 0.25))); } amps.push(m); }
  ok(amps[0] < 0.5 && near(amps[1], 1, 0.05) && amps[2] < 0.5, `amplituda talasa po krivoj: ${amps.map((v) => v.toFixed(2)).join(' / ')} mm na 10 / 50 / 90 mm`);
  const a3 = NP.analyze(g3);
  ok(a3.tMin > 0.1 && a3.tMax < 0.32, `debljina sloja i dalje u granicama: ${a3.tMin.toFixed(3)}–${a3.tMax.toFixed(3)} mm`);

  // 3. gornji rub: talas, ravan, uvučen
  const base3 = { H: 120, dBot: 140, dTop: 140, bulge: 0, base: 'ring', pattern: 'waves', amp: 0.8, nWaves: 18, layer: 0.28 };
  const topAmp = (o) => { const g = NP.generate(Object.assign({}, base3, o)), last = g.x.length - g.n; let m = 0; for (let i = last; i < g.x.length; i++) m = Math.max(m, Math.abs(g.z[i] - (0.2 + g.lay[i] * 0.28))); return m; };
  const aw = topAmp({ rim: 'wave' }), af = topAmp({ rim: 'flat', rimH: 8 });
  ok(aw > 0.7 && af < 0.05, `rub: talas ${aw.toFixed(2)} mm, ravan ${af.toFixed(3)} mm`);
  const ri = NP.rimInfo(Object.assign({}, base3, { rim: 'inset', rimIn: 4, rimH: 10 }), {}), rw = NP.rimInfo(Object.assign({}, base3, { rim: 'wave' }), {});
  ok(near(rw.free, 140 - 2 * 0.5, 0.01) && near(ri.free, 140 - 2 * 0.5 - 8, 0.01) && ri.edgeWave === 0 && near(rw.edgeWave, 1.6, 1e-9), `slobodan otvor: talas Ø${rw.free.toFixed(1)}, uvučen Ø${ri.free.toFixed(1)}; ivica talasa ${rw.edgeWave} mm`);
  const ro = NP.rimInfo(OPAL, {});
  ok(ro.reach > ro.free + 5 && ro.outD > ro.reach, `opal: slobodan otvor Ø${ro.free.toFixed(1)}, latice iznutra do Ø${ro.reach.toFixed(1)}, spolja Ø${ro.outD.toFixed(1)}`);

  // 4. prepust se meri na stvarnoj putanji (uvrnuta rebra), ne samo na profilu
  // uvrnuta oštra rebra: nagib boka = dubina · ½ · broj · uvrtanje
  const gT = NP.generate({ H: 60, dBot: 140, dTop: 140, bulge: 0, base: 'ring', pattern: 'none', ribN: 6, ribDepth: 8, ribShape: 'sharp', ribTwist: 3, ribCurve: [[0, 1], [1, 1]] }), aT = NP.analyze(gT);
  const cT = NP.checks(gT, aT, NP.headCheck(gT), null).find((c) => c.id === 'ovh'), exp = Math.atan(8 * 0.5 * 6 * 3 * D) / D;
  ok(near(aT.ovhPath, exp, 2) && cT.level === 'warn' && cT.i >= 0, `uvrnuta rebra: putanja ${aT.ovhPath.toFixed(1)}° (račun ${exp.toFixed(1)}°), uzorak profila ${aT.overhang.toFixed(1)}° → ${cT.level}, mesto ${cT.i}`);
  // fina rebra uža od koraka uzorka profila (10°): meri ih samo putanja
  const gF = NP.generate({ H: 60, dBot: 140, dTop: 140, bulge: 0, base: 'ring', pattern: 'none', fineN: 90, fineDepth: 1.2, fineShape: 'sharp', ribTwist: 2, fineCurve: [[0, 1], [1, 1]] }), aF = NP.analyze(gF);
  const cF = NP.checks(gF, aF, NP.headCheck(gF), null).find((c) => c.id === 'ovh');
  console.log(`     fina rebra: putanja ${aF.ovhPath.toFixed(1)}°, uzorak ${aF.overhang.toFixed(1)}° — ${cF.detail}`);
  ok(aF.ovhPath >= aF.overhang - 0.5, 'putanja nikad ne prijavi manje od uzorka profila');

  // 5. prelaz na postolje: u ravni, preko, vidljiv obod (linija senke)
  const T = [], P = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
  for (let k = 0; k < 96; k++) {
    const a0 = (2 * Math.PI * k) / 96, a1 = (2 * Math.PI * (k + 1)) / 96;
    T.push([P(64, a0, 0), P(64, a1, 0), P(64, a1, 120)], [P(64, a0, 0), P(64, a1, 120), P(64, a0, 120)]);
    T.push([P(0, 0, 120), P(64, a1, 120), P(64, a0, 120)], [P(0, 0, 0), P(64, a0, 0), P(64, a1, 0)]);
  }
  const tris = new Float32Array(T.length * 9);
  T.forEach((t, i) => t.forEach((v, j) => v.forEach((c, q) => { tris[i * 9 + j * 3 + q] = c; })));
  const base = { tris, cx: 0, cy: 0, zmin: 0, H: 120 };
  const jr = NP.junctionTarget(base, 120, 'reveal', 1.5), jo = NP.junctionTarget(base, 120, 'over', 2), jf = NP.junctionTarget(base, 120, 'flush', 0);
  ok(near(jf.rb, 64, 0.02) && near(jr.target, 62.5, 0.02) && near(jo.target, 66, 0.02), `postolje Ø${(2 * jf.rb).toFixed(1)}: u ravni Ø${(2 * jf.target).toFixed(1)}, obod vidljiv Ø${(2 * jr.target).toFixed(1)}, preko Ø${(2 * jo.target).toFixed(1)}`);
  for (const pp of [{ profileMode: 'simple', dBot: 140, dTop: 160, bulge: 8 }, OPAL]) {
    const patch = NP.bottomPatch(pp, {}, jr.target), q = Object.assign({}, NP.withDefaults(pp), patch), S = NP.makeShape(q, {}, 0, q.H);
    let r = 0;
    for (let k = 0; k < 144; k++) r = Math.max(r, S.rc((2 * Math.PI * k) / 144, 0.01) + q.lineW / 2);
    ok(near(r, 62.5, 0.01), `${pp === OPAL ? 'opal (kriva)' : 'jednostavan profil'}: dno posle prelaza Ø${(2 * r).toFixed(2)} (${JSON.stringify(patch).slice(0, 60)})`);
  }

  // 6. probni model se štampa bez grešaka
  const go = NP.generate(OPAL), ao = NP.analyze(go), co = NP.checks(go, ao, NP.headCheck(go), null);
  const bad = co.filter((c) => c.level === 'err').map((c) => `${c.title}: ${c.detail}`);
  console.log(co.map((c) => `${c.level.padEnd(4)} ${c.title}: ${c.detail}`).join('\n'));
  ok(!bad.length && near(go.rOut * 2, 210, 1.5) && ao.zMax < 146, `opal Ø${(2 * go.rOut).toFixed(1)} × ${ao.zMax.toFixed(1)} mm, ${(ao.time / 60).toFixed(0)} min, ${ao.mass.toFixed(0)} g, bez grešaka`);
  const st = NP.designStats(OPAL, {});
  ok(near(st.maxD, 210, 1.5) && near(st.bottomD, 130, 0.6), `najširi deo Ø${st.maxD.toFixed(1)} na ${st.maxZ.toFixed(0)} mm, dno Ø${st.bottomD.toFixed(1)}`);
  const m = NP.shapeMesh(OPAL, {});
  ok(m.verts.length > 1000, `3MF oblik prati preseke i rebra (${m.verts.length / 3} temena)`);
  const outl = NP.outlineAt(OPAL, {}, 145, 360);
  let lob = 0; for (let j = 0; j < 360; j++) lob = Math.max(lob, Math.hypot(outl[2 * j], outl[2 * j + 1]));
  ok(lob > 84 + 3, `pogled odozgo na vrhu: latice do Ø${(2 * lob).toFixed(1)}`);
  fs.writeFileSync(path.join(process.argv[2] || '.', 'opal_params.json'), JSON.stringify(OPAL));

  // 6b. uzorak bira deo gde su nabori najdublji (kriva najveća na 62 % visine)
  const sz = NP.sampleBest(Object.assign({}, OPAL, { sample: true, sampleH: 20, pattern: 'none' }), {});
  ok(sz < 0.62 * 145 && sz + 20 > 0.62 * 145, `uzorak 20 mm od ${sz.toFixed(1)} mm obuhvata najdublje nabore (${(0.62 * 145).toFixed(0)} mm)`);

  // 7. rub: „prati talas" koristi smirivanje pri vrhu (stari ravan obod), ravan i uvučen imaju svoju visinu
  const pw = NP.withDefaults({ rim: 'wave', rampOut: 6, amp: 0.8 }), pf = NP.withDefaults({ rim: 'flat', rimH: 8, rampOut: 20, amp: 0.8 });
  ok(near(NP.envelope(pw, 97, 0.2, 100), 0.5, 1e-9) && near(NP.envelope(pf, 96, 0.2, 100), 0.5, 1e-9) && near(NP.envelope(pf, 90, 0.2, 100), 1, 1e-9), 'smirivanje pri vrhu: talas 6 mm (rampOut), ravan rub 8 mm (rimH, rampOut se ne koristi)');

  // 8. kriva se ponovo čita kad UI postavi novi niz u isti objekat
  const pc = NP.withDefaults({ ribCurve: [[0, 1], [1, 1]] }), c1 = NP.curveOf(pc, 'ribCurve')(0.5);
  pc.ribCurve = [[0, 0.2], [1, 0.2]];
  ok(near(c1, 1, 1e-9) && near(NP.curveOf(pc, 'ribCurve')(0.5), 0.2, 1e-9), 'kriva prati novi niz u istom objektu parametara');

  // 9. probno postolje za pregled: obod prema prelazu, naleganje na vrhu
  for (const [js, sg] of [['flush', 0], ['over', -1], ['reveal', 1]]) {
    const q = Object.assign({}, OPAL, { joinStyle: js, joinGap: 1.5 }), b = NP.standIn(q, {}), rs = NP.bottomOuter(q, {}), jt = NP.junctionTarget(b, b.H, js, 1.5);
    ok(near(b.rim, rs + sg * 1.5, 1e-6) && near(jt.target, rs, 0.02) && near(b.H, 130.5, 1e-9), `probno postolje „${js}": obod Ø${(2 * b.rim).toFixed(1)}, dno abažura Ø${(2 * rs).toFixed(1)}, cilj Ø${(2 * jt.target).toFixed(2)}`);
  }
  ok(near(NP.bulbCenter({ holderTop: 25, bulb: 'A60' }), 25 + 0.55 * (108 - 25), 1e-9), 'sredina sijalice za svetlo u renderu');

  // 10. poređenje verzija vidi presek, rebra i rub; ispravka nagiba smanjuje uvrtanje ili dubinu rebara
  const dv = NP.diffVersions(OPAL, {}, Object.assign({}, OPAL, { ribDepth: -5, rim: 'inset', secKeys: [[0, 0, 1, 0, 0], [1, 3, 4, 0.06, 0]] }), {});
  const lab = dv.rows.map((r) => r.label);
  ok(lab.includes('Presek') && lab.includes('Velika rebra') && lab.includes('Gornji rub') && !lab.includes('Fina rebra'), `poređenje: ${dv.rows.filter((r) => ['Presek', 'Velika rebra', 'Gornji rub'].includes(r.label)).map((r) => `${r.label}: ${r.a} → ${r.b}`).join('; ')}`);
  const fx = NP.fixFor(cT, gT, aT, NP.headCheck(gT));
  const tw = fx.find((f) => f.patch && f.patch.ribTwist != null), dp = fx.find((f) => f.patch && f.patch.ribDepth != null);
  const gT2 = NP.generate(Object.assign({}, gT.p, tw.patch)), aT2 = NP.analyze(gT2), gT3 = NP.generate(Object.assign({}, gT.p, dp.patch)), aT3 = NP.analyze(gT3);
  ok(aT2.ovhPath <= 45 && aT3.ovhPath <= 45, `ispravke: ${tw.label} → ${aT2.ovhPath.toFixed(1)}°, ${dp.label} → ${aT3.ovhPath.toFixed(1)}°`);

  console.log(fails ? `\n${fails} TEST(OVA) PALO` : '\nSVI TESTOVI PROŠLI');
  process.exit(fails ? 1 : 0);
})();
