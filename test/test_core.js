// Testovi jezgra: node test/test_core.js <fixture.gcode.3mf> <out_dir>
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const NP = require('../src/core.js');

NP.setCodec({ inflateRaw: async (u) => new Uint8Array(zlib.inflateRawSync(u)), deflateRaw: async (u) => new Uint8Array(zlib.deflateRawSync(u)) });

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) fails++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

(async () => {
  // 1. MD5 i CRC32 prema Node crypto/zlib
  for (const n of [0, 1, 55, 56, 63, 64, 65, 1000, 123457, 3e6]) {
    const buf = crypto.randomBytes(n);
    const u = new Uint8Array(buf);
    ok(NP.md5(u) === crypto.createHash('md5').update(buf).digest('hex'), `md5 n=${n}`);
    ok(NP.crc32(u) === zlib.crc32(buf), `crc32 n=${n}`);
  }

  // 2. generator, podrazumevano (dno 1.6, 18 talasa, A 0.8)
  let t0 = Date.now();
  const g = NP.generate({});
  const a = NP.analyze(g);
  const hc = NP.headCheck(g);
  console.log('generate+analyze+head ms', Date.now() - t0, 'points', g.x.length, 'n', g.n);
  ok(near(a.tMin, 0.28 - 0.8 / (8 / 0.28), 0.01), `debljina min ${a.tMin.toFixed(3)} (rampa)`);
  ok(Math.abs(a.maxSlope - 11.6) < 1.0, `max nagib ${a.maxSlope.toFixed(2)}`);
  ok(near(hc.worst, 1.6, 0.05), `glava: uspon ${hc.worst.toFixed(3)} ≈ 2A = 1.6`);
  ok(a.zMax <= 160.8 + 1e-6 && a.zMax > 160.6, `zMax ${a.zMax.toFixed(3)}`);
  const ch = NP.checks(g, a, hc, null);
  console.log(ch.map((c) => `${c.level.padEnd(4)} ${c.title}: ${c.detail}`).join('\n'));

  // steady debljina mora biti tačno h posle rampe
  let maxDev = 0;
  for (let i = g.pre + g.n * 30; i < g.x.length; i++) maxDev = Math.max(maxDev, Math.abs(g.t[i] - 0.28));
  ok(maxDev < 1e-9, `paralelni talasi: debljina konstantna (odstupanje ${maxDev.toExponential(2)})`);

  // twist: debljina varira ali ograničeno
  const g2 = NP.generate({ pattern: 'twist', twist: 0.5 }); const a2 = NP.analyze(g2);
  ok(a2.tMax > 0.30 && a2.tMax < 0.33, `twist debljina max ${a2.tMax.toFixed(3)}`);
  const g3 = NP.generate({ pattern: 'herringbone', twist: 1, bandH: 20 }); const a3 = NP.analyze(g3);
  console.log('riblja kost debljina', a3.tMin.toFixed(3), a3.tMax.toFixed(3), 'nagib', a3.maxSlope.toFixed(1));
  const g4 = NP.generate({ section: 'flower', lobes: 8, lobeDepth: 0.08, secTwist: 0.3, base: 'ring' }); const a4 = NP.analyze(g4);
  ok(g4.pre === g4.n && g4.z[0] === 0.2, 'ring: prvi krug ravan na 0.2');
  ok(Math.abs(g4.t[g4.n + 5] - (g4.z[g4.n + 5] - 0.2)) < 1e-9, 'ring: prvi spiralni krug meri od 0.2');
  console.log('cvet: rOut', g4.rOut.toFixed(2), 'tačaka', g4.x.length, 'masa', a4.mass.toFixed(1));

  // E zapremina: zbir E * A_fil ≈ vol
  const aFil = Math.PI * 0.875 ** 2;
  let eSum = 0; for (let i = 0; i < a.M; i++) eSum += a.E[i];
  ok(near(eSum * aFil, a.vol, 1e-3 * a.vol), 'E zbir odgovara zapremini');

  // samo zid
  t0 = Date.now();
  const body = NP.wallOnlyGcode(g, a);
  console.log('wall gcode ms', Date.now() - t0, 'MB', (body.length / 1e6).toFixed(1));

  // 3. šablon
  const fx = process.argv[2], outDir = process.argv[3] || '.';
  const bytes = new Uint8Array(fs.readFileSync(fx));
  const tf = await NP.openTemplate(bytes, path.basename(fx));
  ok(tf.gcodeName === 'Metadata/plate_1.gcode' && tf.hasMd5 && tf.md5Upper, 'šablon otvoren, md5 uppercase');
  const sc = NP.scanBytes(tf.gbytes);
  const plan = NP.planTemplate(sc, 'bottom');
  console.log('plan', { errors: plan.errors, warnings: plan.warnings, cutOff: plan.cutOff, cutEndOff: plan.cutEndOff, z0: plan.z0, kept: plan.layersKept, retracted: plan.retracted, zAtCut: plan.zAtCut });
  ok(!plan.errors.length, 'plan bez grešaka');
  ok(near(plan.z0, 1.6, 1e-6), `z0 = ${plan.z0}`);
  ok(plan.layersKept === 6, `sačuvano slojeva ${plan.layersKept}`);
  ok(near(plan.retracted, 0.8, 1e-6), `uvučeno ${plan.retracted}`);
  ok(plan.outline && near(plan.outline.cx, 128, 0.01) && near(plan.outline.cy, 128, 0.01) && near(plan.outline.r, 69.79, 0.02),
    `ivica dna ${plan.outline && [plan.outline.cx, plan.outline.cy, plan.outline.r].map((v) => v.toFixed(3))}`);
  ok(plan.mc.vzMax === 12 && plan.mc.flowMax === 21 && plan.mc.maxH === 256 && plan.mc.bedW === 256, 'mašina iz CONFIG_BLOCK-a');

  // usklađivanje sa dnom
  const p = Object.assign({}, NP.DEFAULTS, { cx: plan.outline.cx, cy: plan.outline.cy, z0: plan.z0, vzMax: plan.mc.vzMax, flowMax: plan.mc.flowMax, maxH: plan.mc.maxH });
  Object.assign(p, NP.matchBottom(p, plan.outline.r, plan.z0));
  const gt = NP.generate(p), at = NP.analyze(gt);
  const fp = NP.footprint(gt, plan);
  ok(fp < 0.1, `zid naleže na dno: odstupanje ${fp.toFixed(4)} mm (dBot ${p.dBot})`);
  const gbad = NP.generate(Object.assign({}, p, { dBot: p.dBot + 3 }));
  ok(NP.footprint(gbad, plan) > 1.4, 'pogrešan prečnik se prijavljuje');

  // spajanje
  t0 = Date.now();
  const asm = NP.assemble(sc, plan, gt, at);
  console.log('assemble ms', Date.now() - t0, asm.info);
  const outLines = asm.text.split('\n');
  // posle zida nijedan apsolutni Z ne sme biti ispod vrha zida
  const iWallEnd = outLines.findIndex((s) => s.includes('TALAS: non-planar zid, kraj'));
  let minZAfter = Infinity, absPos = true;
  for (let i = iWallEnd; i < outLines.length; i++) {
    const code = outLines[i].split(';')[0].trim();
    if (/^G91/.test(code)) absPos = false; else if (/^G90/.test(code)) absPos = true;
    const m = /^G[01]\b.*Z(-?\d*\.?\d+)/.exec(code);
    if (m && absPos) minZAfter = Math.min(minZAfter, parseFloat(m[1]));
  }
  ok(minZAfter >= at.zMax, `kraj: najniži Z posle zida ${minZAfter.toFixed(2)} ≥ vrh ${at.zMax.toFixed(2)}`);
  ok(outLines.some((s) => /^M17 X0\.8 Y0\.8 Z0\.5/.test(s)), 'M17 Z (struja motora) nije diran');
  // M73: P raste, R opada
  let lastP = -1, lastR = Infinity, mono = true, cnt = 0;
  for (const s of outLines) { const m = /^M73 P(\d+) R(\d+)/.exec(s); if (m) { cnt++; const P = +m[1], R = +m[2]; if (P < lastP || R > lastR) mono = false; lastP = P; lastR = R; } }
  ok(mono && cnt > 10, `M73 monotono (${cnt} linija), ukupno ${asm.info.totalMin.toFixed(1)} min`);
  ok(outLines.filter((s) => s === '; CHANGE_LAYER').length === asm.info.layers, `broj slojeva ${asm.info.layers}`);
  ok(outLines.some((s) => s.startsWith('; max_z_height: ' + at.zMax.toFixed(2))), 'header max_z_height ažuriran');
  // spirala šablona je izbačena
  const tplSpiralLeft = outLines.slice(0, outLines.findIndex((s) => s.includes('TALAS: non-planar zid, pocetak'))).some((s) => /^G1 X[\d.]+ Y[\d.]+ Z[\d.]+ E/.test(s));
  ok(!tplSpiralLeft, 'nijedna spiralna linija šablona pre zida');

  // 4. 3mf
  const sliceInfo = NP.updateSliceInfo(tf.sliceInfo, { predictionSec: asm.info.totalMin * 60, weightG: 99.5, usedM: 31.2, usedG: 99.5 });
  ok(/prediction" value="\d+"/.test(sliceInfo) && sliceInfo.includes('used_g="99.50"'), 'slice_info ažuriran');
  t0 = Date.now();
  const res = await NP.build3mf(tf, asm.text, { sliceInfo });
  console.log('build3mf ms', Date.now() - t0, 'KB', (res.bytes.length / 1024).toFixed(0));
  fs.writeFileSync(path.join(outDir, 'out_bottom.gcode.3mf'), res.bytes);
  fs.writeFileSync(path.join(outDir, 'expected_md5.txt'), res.md5.toUpperCase());

  // 5. bez dna (ring) sa istim šablonom
  const planR = NP.planTemplate(sc, 'ring');
  ok(!planR.errors.length && planR.cutLayer === sc.firstLayer && planR.layersKept === 0, 'ring plan');
  const gr = NP.generate(Object.assign({}, p, { base: 'ring', H: 30, dBot: 80, dTop: 80, bulge: 0 })), ar = NP.analyze(gr);
  const asmR = NP.assemble(sc, planR, gr, ar);
  const linesR = asmR.text.split('\n');
  ok(!linesR.slice(0, linesR.findIndex((s) => s.includes('TALAS: non-planar zid, pocetak'))).some((s) => s === '; CHANGE_LAYER'), 'ring: šablon bez slojeva pre zida');
  const resR = await NP.build3mf(tf, asmR.text, {});
  fs.writeFileSync(path.join(outDir, 'out_ring.gcode.3mf'), resR.bytes);
  // zipOne
  fs.writeFileSync(path.join(outDir, 'wrapped.zip'), NP.zipOne('abazur.gcode.3mf', res.bytes));

  console.log(fails ? `\n${fails} TEST(OVA) PALO` : '\nSVI TESTOVI PROŠLI');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
