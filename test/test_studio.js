// Testovi za LAMBA studio funkcije: spoj sa postoljem, sijalica, vreme, trošak, projekat, poređenje verzija, ispravke.
// node test/test_studio.js <out_dir>
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const NP = require('../src/core.js');

NP.setCodec({ inflateRaw: async (u) => new Uint8Array(zlib.inflateRawSync(u)), deflateRaw: async (u) => new Uint8Array(zlib.deflateRawSync(u)) });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= t;
const outDir = process.argv[2] || '.';

// zatvoreno telo: prizma nad prstenastim isečkom [r0, r1] × [a0, a1] × [z0, z1] (a u radijanima), ili pun valjak (r0 = 0)
function sectorPrism(T, r0, r1, a0, a1, z0, z1, n) {
  const P = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
  for (let k = 0; k < n; k++) {
    const b0 = a0 + ((a1 - a0) * k) / n, b1 = a0 + ((a1 - a0) * (k + 1)) / n;
    const o00 = P(r1, b0, z0), o01 = P(r1, b1, z0), o10 = P(r1, b0, z1), o11 = P(r1, b1, z1);
    T.push([o00, o01, o11], [o00, o11, o10]);
    const i00 = P(r0, b0, z0), i01 = P(r0, b1, z0), i10 = P(r0, b0, z1), i11 = P(r0, b1, z1);
    if (r0 > 0) T.push([i00, i11, i01], [i00, i10, i11]);
    T.push([i00, o01, o00], [i00, i01, o01], [i10, o10, o11], [i10, o11, i11]);
  }
  if (a1 - a0 < 2 * Math.PI - 1e-9) {
    for (const [a, s] of [[a0, 1], [a1, -1]]) {
      const q = [P(r0, a, z0), P(r1, a, z0), P(r1, a, z1), P(r0, a, z1)];
      if (s > 0) T.push([q[0], q[2], q[1]], [q[0], q[3], q[2]]); else T.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
    }
  }
}
function toSTL(T) {
  const buf = Buffer.alloc(84 + 50 * T.length);
  buf.writeUInt32LE(T.length, 80);
  T.forEach((t, i) => t.forEach((v, j) => v.forEach((c, q) => buf.writeFloatLE(c + (q < 2 ? 100 : 0), 84 + 50 * i + 12 + (j * 3 + q) * 4))));
  return buf;
}
// postolje: noga Ø70 do 150 mm (rame), vrat Ø55 do 156 mm, tri zupca Ø61 širine 25° od 152.1 do 155 mm
function baseSTL(teethR, teethW, gapUnder) {
  const T = [], D = Math.PI / 180;
  sectorPrism(T, 0, 35, 0, 2 * Math.PI, 0, 150, 96);
  sectorPrism(T, 0, 27.5, 0, 2 * Math.PI, 150, 156, 96);
  for (let k = 0; k < 3; k++) { const c = k * 120 * D; sectorPrism(T, 27.4, teethR, c - (teethW / 2) * D, c + (teethW / 2) * D, 151.6 + gapUnder, 155, 8); }
  return toSTL(T);
}
const loadBase = (buf, withGrid) => { const tris = NP.parseSTL(new Uint8Array(buf)), g = NP.stlRadialGrid(tris); return Object.assign({ tris, cx: g.cx, cy: g.cy, zmin: g.zmin, H: g.H }, withGrid ? { grid: g.grid, nz: g.nz, nb: g.nb } : {}); };

(async () => {
  // 1. spoj abažura i postolja (bajonet kao na LAMBA lampi: rupa Ø55.8, zarezi Ø62 26°, ploča 1.6)
  const P = Object.assign({}, NP.DEFAULTS, { base: 'own', hole: 'bayonet', H: 150, profileMode: 'curve', profile: [[0, 150], [0.35, 170], [0.75, 152], [1, 112]] });
  const good = baseSTL(30.5, 25, 0.5);
  fs.writeFileSync(path.join(outDir, 'postolje.stl'), good);
  const base = loadBase(good);
  let t0 = Date.now();
  const j = NP.jointMeasure(P, {}, base);
  console.log('spoj', Date.now() - t0, 'ms', JSON.stringify({ seat: j.seat, radial: j.radial, axial: j.axial, teeth: j.teeth, depth: j.depth, ring: j.ring, notes: j.notes }));
  ok(near(j.seat, 150, 0.01) && j.seatAuto && j.cover > 0.99, `naleganje nađeno na ${j.seat.toFixed(3)} mm (rame noge, pun obod)`);
  ok(near(j.radial, 27.9 - 27.5, 0.01), `radijalni zazor u ploči ${j.radial.toFixed(3)} mm`);
  ok(near(j.axial, 0.5, 0.01), `razmak ispod zubaca ${j.axial.toFixed(3)} mm`);
  ok(j.teeth && j.teeth.count === 3 && near(j.teeth.width, 25, 1) && near(j.teeth.passR, 0.5, 0.01) && j.teeth.passW > 0, `zupci: ${j.teeth.count} × ${j.teeth.width.toFixed(1)}°, kroz zareze prolaze sa ${j.teeth.passR.toFixed(2)} mm i ${j.teeth.passW.toFixed(1)}°`);
  ok(near(j.depth, 156 - 151.6, 0.01) && j.ring > 10 && !j.notes.length, `postolje viri ${j.depth.toFixed(2)} mm iznad dna, prsten oko rupe ${j.ring.toFixed(1)} mm`);
  const jg = NP.jointMeasure(P, {}, loadBase(good, true));
  ok(near(jg.seat, j.seat, 1e-6) && near(jg.axial, j.axial, 1e-6) && near(jg.radial, j.radial, 1e-6), `sa grubom mrežom isti rezultat (naleganje ${jg.seat.toFixed(3)}, razmak ${jg.axial.toFixed(3)})`);
  const bad = NP.jointMeasure(P, {}, loadBase(baseSTL(31.5, 28, 0.5)));
  ok(bad.teeth && bad.teeth.blocking && bad.teeth.passR < 0 && near(bad.seat, 155, 0.01) && bad.notes.some((n) => /staje na ispuste/.test(n)), `zupci veći od zareza: ${bad.notes.join(' | ')}`);
  const flat = NP.jointMeasure(P, {}, loadBase(baseSTL(30.5, 25, 0)));
  ok(near(flat.axial, 0, 0.01) && flat.notes.some((n) => /nema mesta/.test(n)), `zupci bez razmaka iznad ploče: ${flat.notes.join(' | ')}`);
  const tight = NP.jointMeasure(Object.assign({}, P, { bayClear: -0.6 }), {}, base);
  ok(tight.radial < 0 && tight.notes.some((n) => /šire od rupe/.test(n)), `zazor −0.6: preklapanje ${tight.radial.toFixed(2)} mm`);
  const sec = NP.stlSection(base.tris, base.cx, base.cy, base.zmin, 0), sh = NP.shadeSection(P, {}, 0);
  let rmaxSec = 0; for (let i = 0; i < sec.length; i += 2) rmaxSec = Math.max(rmaxSec, Math.abs(sec[i]));
  ok(sec.length > 40 && near(rmaxSec, 35, 0.05) && sh.plate && near(sh.plate.r0, 31, 1e-6), `presek: postolje do r ${rmaxSec.toFixed(2)}, ploča od ${sh.plate.r0} mm (zarez na 0°)`);

  // 2. sijalica: kroz gornji otvor i razmak od zida
  const A60 = NP.BULBS.A60, G125 = NP.BULBS.G125;
  const bOk = NP.bulbCheck(P, {}, A60, 25, 0);
  ok(bOk.ok && near(bOk.topD, 112 - 0.5, 0.6) && bOk.seated > 20, `A60 u kupoli: prolazi (rezerva ${bOk.pass.toFixed(1)} mm, otvor Ø${bOk.topD.toFixed(1)}), od zida ${bOk.seated.toFixed(1)} mm`);
  const Pn = Object.assign({}, P, { profile: [[0, 150], [0.4, 170], [0.85, 90], [1, 50]] });
  const bNo = NP.bulbCheck(Pn, {}, A60, 25, 0);
  ok(!bNo.ok && bNo.passD < 60 && bNo.passZ > 100, `A60 kroz otvor Ø${bNo.topD.toFixed(1)}: ne prolazi, najuže Ø${bNo.passD.toFixed(1)} na ${bNo.passZ.toFixed(0)} mm`);
  const bG = NP.bulbCheck(Object.assign({}, P, { profile: [[0, 150], [1, 150]], H: 60 }), {}, G125, 25, 0);
  ok(bG.ok && bG.sticksOut > 0, `G125 u niskom valjku: prolazi, viri ${bG.sticksOut.toFixed(0)} mm iznad`);
  const pr = NP.bulbProfile(A60);
  ok(near(pr.r(pr.hw), 30, 1e-6) && pr.r(0) === 15 && near(pr.r(pr.Hg), 0, 1e-6), 'profil A60: Ø60 na najširem, vrat Ø30, vrh 0');

  // 3. kuda odlazi vreme i šta vredi menjati
  const g = NP.generate(P), a = NP.analyze(g), b = a.breakdown;
  const sum = Object.values(b).reduce((x, y) => x + y, 0);
  ok(near(sum, a.time, 1e-6) && b.cooling > 0 && b.bottomExt > 0, `vreme: dno ${(b.bottomExt / 60).toFixed(0)} + zid ${(b.wallNominal / 60).toFixed(0)} + hlađenje ${(b.cooling / 60).toFixed(0)} + ostalo = ${(a.time / 60).toFixed(0)} min`);
  const wv = NP.whatIfVariants(P);
  const res = wv.map((v) => ({ label: v.label, d: (NP.analyze(NP.generate(Object.assign({}, P, v.o))).time - a.time) / 60 }));
  console.log(res.map((r) => `${r.label}: ${r.d >= 0 ? '+' : ''}${r.d.toFixed(1)} min`).join(' | '));
  ok(res.length >= 3 && res.find((r) => /Sloj/.test(r.label)).d < -1, 'šta-ako: deblji sloj štedi vreme');
  const fast = res.find((r) => /Brzina/.test(r.label));
  ok(Math.abs(fast.d) < Math.abs(res.find((r) => /Sloj/.test(r.label)).d), `brzina +20 donosi manje (${fast.d.toFixed(1)} min) jer kratke slojeve koči hlađenje`);

  // 4. trošak u RSD
  const c = NP.costCalc({ mass: 100, time: 3 * 3600 }, { filKg: 3000, baseG: 200, baseKg: 2500, baseH: 4, printerHour: 20, parts: [{ name: 'grlo', rsd: 250 }, { name: 'kabl', rsd: 400 }], assemblyMin: 30, hourRate: 1000, waste: 10, batch: 5 });
  ok(near(c.shadeFil, 330, 1e-6) && near(c.baseFil, 550, 1e-6) && near(c.machine, 140, 1e-6) && near(c.parts, 650, 0) && near(c.labor, 500, 1e-6) && near(c.piece, 2170, 1e-6) && near(c.batch, 10850, 1e-6), `trošak: ${c.piece.toFixed(0)} RSD po lampi, ${c.batch.toFixed(0)} RSD za 5`);
  ok(NP.costCalc({ mass: 50, time: 3600 }, {}).missing, 'bez cene filamenta: označeno da fali');

  // 5. projektni fajl: tačno ista verzija posle otvaranja
  const fp = NP.fingerprint(g, a);
  const proj = { app: 'talas', format: 1, talas: NP.TALAS_VERSION, name: 'LAMBA_Twist', version: 4, params: P, fingerprint: fp, prints: [{ date: '2026-11-29', min: 145, note: 'zazor odgovara bakarnom postolju', ok: true, photo: 'foto/1.jpg' }] };
  const files = [{ name: 'izvor/postolje.stl', bytes: new Uint8Array(good) }, { name: 'foto/1.jpg', bytes: new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]) }];
  const talas = await NP.packProject(proj, files);
  fs.writeFileSync(path.join(outDir, 'LAMBA_Twist_V04.talas'), talas);
  const back = await NP.unpackProject(talas);
  const g2 = NP.generate(back.proj.params), a2 = NP.analyze(g2);
  ok(back.proj.name === 'LAMBA_Twist' && back.files['izvor/postolje.stl'].length === good.length && back.files['foto/1.jpg'][2] === 1, `.talas: ${talas.length} B, projekat i fajlovi vraćeni`);
  ok(NP.sameFingerprint(fp, NP.fingerprint(g2, a2)), `ponovljivo: ista putanja posle otvaranja (${fp.pts} tačaka, ${fp.mass} g)`);
  let notTalas = '';
  try { await NP.unpackProject(NP.zipOne('a.txt', new Uint8Array([1]))); } catch (e) { notTalas = e.message; }
  ok(/nije Talas/.test(notTalas), 'tuđ ZIP odbijen');

  // 6. poređenje dve verzije
  const P13 = Object.assign({}, P, { H: 160, amp: 0.6, profile: [[0, 150], [0.35, 176], [0.75, 152], [1, 108]] });
  const dv = NP.diffVersions(P, {}, P13, {}, { ta: a.time, tb: a.time + 28 * 60, ma: a.mass, mb: a.mass + 4 });
  console.log(dv.rows.map((r) => `${r.label}: ${r.a} → ${r.b} (${r.delta})`).join(' | '));
  ok(dv.jointSame && dv.rows.some((r) => r.label === 'Gornji otvor' && r.d < 0) && dv.rows.some((r) => r.label === 'Najširi deo' && r.d > 0) && dv.rows.some((r) => r.label === 'Vreme štampe'), 'razlike: otvor manji, najširi deo veći, spoj isti, vreme');
  ok(!NP.diffVersions(P, {}, Object.assign({}, P, { bayClear: 0.2 }), {}).jointSame, 'promena zazora = spoj promenjen');
  const d0 = NP.pathDelta(g, {}, P, {});
  let m0 = 0; for (const v of d0) if (isFinite(v)) m0 = Math.max(m0, Math.abs(v));
  const d1 = NP.pathDelta(g, {}, P13, {});
  let m1 = 0, nanTop = 0; for (const v of d1) { if (isFinite(v)) m1 = Math.max(m1, Math.abs(v)); else nanTop++; }
  ok(m0 < 1e-9 && m1 > 2 && nanTop === 0, `razlika po tački: ista verzija ${m0.toFixed(4)} mm, V13 do ${m1.toFixed(1)} mm`);
  const dShort = NP.pathDelta(g, {}, Object.assign({}, P, { H: 120 }), {});
  let nan = 0; for (const v of dShort) if (!isFinite(v)) nan++;
  ok(nan > 1000, `kraća verzija: ${nan} tačaka iznad njenog vrha označeno`);

  // 7. upozorenje → mesto i probna ispravka
  const Ph = Object.assign({}, NP.DEFAULTS, { amp: 1.6, nWaves: 24, clearance: 2.0, ductH: 3, clearMeasured: true, H: 60, base: 'own' });
  const gh = NP.generate(Ph), ah = NP.analyze(gh), hh = NP.headCheck(gh), ch = NP.checks(gh, ah, hh, null);
  const head = ch.find((x) => x.id === 'head'), slope = ch.find((x) => x.id === 'slope');
  ok(head.level === 'err' && head.i >= 0 && near(gh.z[head.i], head.z, 1e-9), `sudar glave ima mesto: tačka ${head.i}, ${head.z.toFixed(1)} mm`);
  const fx = NP.fixFor(head, gh, ah, hh);
  const Pf = Object.assign({}, Ph, fx[0].patch), gf = NP.generate(Pf), hf = NP.headCheck(gf);
  ok(fx.length && hf.worstEx <= 0, `ispravka „${fx[0].label}": sudar nestaje (višak ${hf.worstEx.toFixed(2)} mm)`);
  const fs2 = NP.fixFor(slope, gh, ah, hh);
  const as2 = NP.analyze(NP.generate(Object.assign({}, Ph, fs2[0].patch)));
  ok(slope.level === 'warn' && as2.maxSlope <= Ph.slopeMax + 0.01, `nagib ${ah.maxSlope.toFixed(1)}° → ${as2.maxSlope.toFixed(1)}° posle „${fs2[0].label}"`);
  const Pb = Object.assign({}, P, { profile: [[0, 150], [0.5, 262], [1, 140]] }), gb = NP.generate(Pb), ab = NP.analyze(gb), cb = NP.checks(gb, ab, NP.headCheck(gb), null).find((x) => x.id === 'bed');
  const fb = NP.fixFor(cb, gb, ab, NP.headCheck(gb)), gbf = NP.generate(Object.assign({}, Pb, fb[0].patch));
  ok(cb.level === 'err' && cb.i >= 0 && NP.checks(gbf, NP.analyze(gbf), NP.headCheck(gbf), null).find((x) => x.id === 'bed').level === 'ok', `ploča: „${fb[0].label}" i staje`);

  console.log(fails ? `\n${fails} TEST(OVA) PALO` : '\nSVI TESTOVI PROŠLI');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
