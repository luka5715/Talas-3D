// Testovi novih delova jezgra: node test/test_v2.js <fixture.gcode.3mf> <out_dir>
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const NP = require('../src/core.js');

NP.setCodec({ inflateRaw: async (u) => new Uint8Array(zlib.inflateRawSync(u)), deflateRaw: async (u) => new Uint8Array(zlib.deflateRawSync(u)) });
let fails = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fails++; };
const near = (a, b, t) => Math.abs(a - b) <= t;
const steadyT = (g) => { let lo = Infinity, hi = -Infinity; for (let i = g.pre + g.L * 40; i < g.x.length; i++) { lo = Math.min(lo, g.t[i]); hi = Math.max(hi, g.t[i]); } return [lo, hi]; };
const minT = (g) => { let lo = Infinity; for (let i = g.pre; i < g.x.length; i++) lo = Math.min(lo, g.t[i]); return lo; };

(async () => {
  // 1. kriva profila
  const f = NP.monotone([[0, 100], [0.5, 140], [1, 90]]);
  ok(near(f(0), 100, 1e-9) && near(f(0.5), 140, 1e-9) && near(f(1), 90, 1e-9), 'spline prolazi kroz tačke');
  let maxv = 0; for (let u = 0; u <= 1; u += 0.001) maxv = Math.max(maxv, f(u));
  ok(maxv <= 140 + 1e-9, `spline bez preskoka (max ${maxv.toFixed(3)})`);
  const pc = { profileMode: 'curve', profile: [[0, 120], [0.4, 150], [1, 100]], H: 120 };
  const fix = NP.matchBottom(pc, 62, 1.6);
  const rAt = NP.profileFn(NP.withDefaults(Object.assign({}, pc, fix)))(1.6);
  ok(near(rAt, 62, 0.01), `matchBottom za krivu: r(z0) = ${rAt.toFixed(4)}`);

  // 2. rampa se sama produži: amplituda 1.2, rampIn 0 → debljina nikad negativna
  const gR = NP.generate({ amp: 1.2, rampIn: 0, H: 40 });
  ok(minT(gR) >= -1e-9, `rampa: najmanja debljina ${minT(gR).toFixed(3)} ≥ 0`);

  // 3. šare: mreža, šum, kalibracija
  for (const [name, p] of [['mreža', { pattern: 'lattice', twist: 0.6, nWaves: 14 }], ['šum', { pattern: 'noise', amp: 1.0, noiseScale: 35 }]]) {
    const g = NP.generate(Object.assign({ H: 120 }, p)), [lo, hi] = steadyT(g);
    ok(lo > 0.18 && hi < 0.38, `${name}: debljina ${lo.toFixed(3)}–${hi.toFixed(3)}`);
  }
  const pcal = { pattern: 'calib', base: 'ring', H: 37, dBot: 80, dTop: 80, bulge: 0, nWaves: 12, calibBands: 6, calibStart: 0.25, calibStep: 0.25, bandH: 6, rampIn: 3 };
  const gc = NP.generate(pcal), bands = NP.calibBands(pcal);
  ok(bands.length === 6 && near(bands[5].pp, 3.0, 1e-9), 'kalibracija: 6 traka, poslednja vrh–dolina 3.0 mm');
  // amplituda u sredini 4. trake
  let amp4 = 0;
  for (let i = gc.pre; i < gc.x.length; i++) { const zb = gc.z0 + (gc.p.layer * (i - gc.pre)) / gc.L; if (zb > bands[3].z0 + 3 && zb < bands[3].z0 + 4) amp4 = Math.max(amp4, gc.z[i] - zb); }
  ok(near(amp4, 1.0, 0.02), `kalibracija: amplituda u 4. traci ${amp4.toFixed(3)}`);

  // 4. dupli zid
  const gd = NP.generate({ doubleWall: true, H: 60 }), [dlo, dhi] = steadyT(gd);
  ok(gd.L === 2 * gd.n && near(dlo, 0.28, 1e-6) && near(dhi, 0.28, 1e-6), `dupli zid: debljina ${dlo.toFixed(3)}–${dhi.toFixed(3)}`);
  const iOut = gd.pre + 30 * gd.L + Math.floor(gd.n / 2), iIn = iOut + gd.n;
  const zbOf = (i) => gd.z0 + (gd.p.layer * (i - gd.pre)) / gd.L;
  const offO = Math.hypot(gd.x[iOut] - 128, gd.y[iOut] - 128) - NP.radiusAt(gd.p, zbOf(iOut)), offI = Math.hypot(gd.x[iIn] - 128, gd.y[iIn] - 128) - NP.radiusAt(gd.p, zbOf(iIn));
  ok(near(offO - offI, 0.5 * 0.92, 0.01), `dupli zid: razmak ${(offO - offI).toFixed(3)} mm`);

  // 5. sopstveno dno sa bajonetom
  const po = { base: 'own', hole: 'bayonet', H: 80 };
  const go = NP.generate(po), B = go.bottom, ao = NP.analyze(go);
  ok(B && B.layerStart.length === 6, `dno: ${B.layerStart.length} slojeva`);
  ok(near(B.layerZ[5], 1.6, 1e-5), `dno: poslednji sloj na ${B.layerZ[5].toFixed(3)}`);
  let insideHole = 0, outside = 0, extr = 0;
  const pp = NP.withDefaults(po);
  for (let i = 1; i < B.x.length; i++) {
    if (!B.kind[i]) continue;
    extr++;
    const th = Math.atan2(B.y[i] - 128, B.x[i] - 128), r = Math.hypot(B.x[i] - 128, B.y[i] - 128);
    const hr = Math.min(...[-0.02, 0, 0.02].map((d) => NP.holeRadius(pp, (th + d + 2 * Math.PI) % (2 * Math.PI))));
    if (B.kind[i] === 3 && r < hr + 0.5) insideHole++;
    if (r > 70 + 12 * Math.sin(Math.PI * B.z[i] / 80) - 0.25 + 0.01) outside++;
  }
  ok(extr > 1000 && insideHole === 0 && outside === 0, `dno: ${extr} ekstruzija, u rupi ${insideHole}, van konture ${outside}`);
  ok(near(NP.holeRadius(pp, 0), 31, 1e-9) && near(NP.holeRadius(pp, Math.PI / 3), 27.9, 1e-9), 'bajonet: zarez na 0°, puna rupa na 60°');
  ok(ao.bottomTime > 60 && ao.mass > NP.analyze(NP.generate(Object.assign({}, po, { base: 'ring' }))).mass, `dno: vreme ${ao.bottomTime.toFixed(0)} s, masa raste`);

  // 6. reljef: tekst (sintetička maska) i tekstura
  const mw = 200, mh = 60, mdata = new Uint8Array(mw * mh);
  for (let yy = 10; yy < 50; yy++) for (let xx = 20; xx < 180; xx++) mdata[yy * mw + xx] = 255;
  const pt = { text: 'TEST', textSize: 16, textZ: 60, textAngle: 0, textDepth: 0.6, H: 120 };
  const mask = { key: NP.textKey(NP.withDefaults(pt)), data: mdata, w: mw, h: mh, wmm: 50, hmm: 15 };
  const gt = NP.generate(pt, { mask });
  let dmax = 0;
  for (let i = gt.pre; i < gt.x.length; i++) {
    const zb = gt.z0 + (gt.p.layer * (i - gt.pre)) / gt.L, th = Math.atan2(gt.y[i] - 128, gt.x[i] - 128);
    if (Math.abs(zb - 60) < 1 && Math.abs(th) < 0.05) dmax = Math.max(dmax, Math.hypot(gt.x[i] - 128, gt.y[i] - 128) - NP.radiusAt(gt.p, zb));
  }
  ok(near(dmax, 0.6, 0.02) && gt.textActive, `tekst: izdizanje ${dmax.toFixed(3)} mm`);
  ok(gt.reliefStep > 0.25, `tekst bez zamućenja daje oštar skok ${gt.reliefStep.toFixed(2)} (UI zamućuje masku)`);
  const tw = 64, td = new Uint8Array(tw * tw);
  for (let yy = 0; yy < tw; yy++) for (let xx = 0; xx < tw; xx++) td[yy * tw + xx] = 128 + 127 * Math.sin((2 * Math.PI * xx) / tw);
  const gx = NP.generate({ tex: 'image', texDepth: 0.6, H: 80 }, { tex: { data: td, w: tw, h: tw } });
  ok(gx.texActive && gx.reliefStep < 0.2, `tekstura: glatka, skok ${gx.reliefStep.toFixed(3)}`);

  // 7. STL: valjak Ø100 × 50
  const seg = 96, tris = [];
  for (let k = 0; k < seg; k++) {
    const a0 = (2 * Math.PI * k) / seg, a1 = (2 * Math.PI * (k + 1)) / seg;
    const p0 = [50 * Math.cos(a0) + 10, 50 * Math.sin(a0) - 5], p1 = [50 * Math.cos(a1) + 10, 50 * Math.sin(a1) - 5];
    tris.push([p0[0], p0[1], 0], [p1[0], p1[1], 0], [p1[0], p1[1], 50]);
    tris.push([p0[0], p0[1], 0], [p1[0], p1[1], 50], [p0[0], p0[1], 50]);
  }
  const buf = Buffer.alloc(84 + 50 * tris.length / 3);
  buf.writeUInt32LE(tris.length / 3, 80);
  for (let t = 0; t < tris.length / 3; t++) for (let v = 0; v < 3; v++) for (let c = 0; c < 3; c++) buf.writeFloatLE(tris[t * 3 + v][c], 84 + 50 * t + 12 + (v * 3 + c) * 4);
  fs.writeFileSync(path.join(process.argv[3] || '.', 'cyl.stl'), buf);
  const grid = NP.stlRadialGrid(NP.parseSTL(new Uint8Array(buf)));
  ok(near(grid.H, 50, 1e-4) && near(grid.cx, 10, 0.05) && near(grid.cy, -5, 0.05) && near(grid.rmax, 50, 0.02) && grid.rmin > 49.9, `STL: H ${grid.H.toFixed(2)}, r ${grid.rmin.toFixed(3)}–${grid.rmax.toFixed(3)}`);
  const gs = NP.generate({ section: 'stl', H: 50, stlScale: 1.2, base: 'ring' }, { stl: grid });
  const rs = Math.hypot(gs.x[gs.pre + 5000] - 128, gs.y[gs.pre + 5000] - 128);
  ok(gs.stlActive && near(rs, 1.2 * 50 - 0.25, 0.1), `STL oblik: poluprečnik ${rs.toFixed(3)}`);

  // 8. planer
  const g8 = NP.generate({ H: 60 }), a8 = NP.analyze(g8);
  ok(a8.wallTime >= a8.naive * 0.999 && a8.wallTime < a8.naive * 1.2, `planer: ${a8.wallTime.toFixed(0)} s prema naivnih ${a8.naive.toFixed(0)} s`);
  const gp = NP.generate({ H: 60, section: 'polygon', sides: 6, round: 0 }), ap = NP.analyze(gp);
  ok(ap.wallTime > ap.naive * 1.005, `planer: oštri uglovi usporavaju (${(ap.wallTime / ap.naive).toFixed(3)}×)`);

  // 9. glava
  const g9 = NP.generate({ amp: 1.0, H: 60 });
  const okHead = NP.headCheck(Object.assign({}, g9, { p: Object.assign({}, g9.p, { clearance: 4, ductH: 6 }) }));
  const badHead = NP.headCheck(Object.assign({}, g9, { p: Object.assign({}, g9.p, { clearance: 1.2, ductH: 2 }) }));
  ok(okHead.worstEx <= 0 && okHead.flagged.length === 0, `glava 4 mm: bez sudara (višak ${okHead.worstEx.toFixed(2)})`);
  ok(badHead.worstEx > 0 && badHead.flagged.length > 0, `glava 1.2 mm: sudar (višak ${badHead.worstEx.toFixed(2)} na ${badHead.worstD.toFixed(1)} mm)`);
  ok(NP.headAllowed(g9.p, 1) > 0 && NP.headAllowed(g9.p, 1) < NP.headAllowed(g9.p, 5), 'model glave: konus pa blok');

  // 10. ceo tok sa šablonom: sopstveno dno + simulacija G-koda
  const tf = await NP.openTemplate(new Uint8Array(fs.readFileSync(process.argv[2])), 'fixture.gcode.3mf');
  const sc = NP.scanBytes(tf.gbytes), plan = NP.planTemplate(sc, 'ring');
  const asm = NP.assemble(sc, plan, go, ao);
  const sim = NP.simulateGcode(asm.text, { headR: 25, maxH: 256 });
  console.log('simulacija:', sim.n, 'segmenata', JSON.stringify(sim.stats).slice(0, 200));
  ok(sim.stats.flagged === 0, `simulacija: nema rizičnih pokreta (${sim.stats.flagged})`);
  ok(asm.text.includes('; FEATURE: Bottom surface') && asm.text.includes('; FEATURE: Inner wall'), 'G-code ima dno i konturu rupe');
  const bad = asm.text.replace('; ===== TALAS: non-planar zid, kraj =====', '; ===== TALAS: non-planar zid, kraj =====\nG1 Z20 F600\nG1 X128 Y128 F12000');
  const simBad = NP.simulateGcode(bad, { headR: 25, maxH: 256 });
  ok(simBad.stats.flagged >= 1, `simulacija hvata podmetnut spust u print (${simBad.stats.flagged})`);
  const res = await NP.build3mf(tf, asm.text, {});
  fs.writeFileSync(path.join(process.argv[3] || '.', 'out_own.gcode.3mf'), res.bytes);
  const many = NP.zipMany([{ name: 'Ana.gcode.3mf', bytes: res.bytes }, { name: 'Đorđe.gcode.3mf', bytes: res.bytes }]);
  fs.writeFileSync(path.join(process.argv[3] || '.', 'serija.zip'), many);

  console.log(fails ? `\n${fails} TEST(OVA) PALO` : '\nSVI TESTOVI PROŠLI');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
