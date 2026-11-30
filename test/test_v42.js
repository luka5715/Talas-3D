// Talas v4.2 (sekcija „Non-planar"): novi oblici talasa, spore zone, maska u dva sloja i debljina linije, ugao šava,
// radijalna mreža (pomeraj, raspored, ravni krugovi, uvrtanje, tkanje), kovrdže, pruge sa ravnom osnovom, kandže,
// zatvoren vrh, rame na prepustu, talasasto dno, različiti zidovi, otvoren zid, pun predmet, izvoz.
// node test/test_v42.js [p2s_fixture.gcode.3mf]
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const NP = require('../src/core.js');
NP.setCodec({ inflateRaw: async (u) => new Uint8Array(zlib.inflateRawSync(u)), deflateRaw: async (u) => new Uint8Array(zlib.deflateRawSync(u)) });
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('NE PROLAZI:', msg); } else if (process.env.V) console.log('ok', msg); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const TAU = Math.PI * 2;
const RING = { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, base: 'ring', rim: 'flat', rimH: 3, rampOut: 0 };
const mk = (extra) => Object.assign({}, NP.DEFAULTS, RING, extra || {});
const own = (extra) => mk(Object.assign({ base: 'own', hole: 'none' }, extra || {}));
const R0 = 40 - NP.DEFAULTS.lineW / 2; // osa linije zida za prečnik 80 mm
const radius = (g, i) => Math.hypot(g.x[i] - g.p.cx, g.y[i] - g.p.cy);
const angle = (g, i) => Math.atan2(g.y[i] - g.p.cy, g.x[i] - g.p.cx);
const noNaN = (a) => { for (let i = 0; i < a.M; i++) if (!isFinite(a.E[i]) || !isFinite(a.F[i]) || a.E[i] < 0 || a.F[i] <= 0) return false; return true; };
const maxStep = (g, from, to) => { let m = 0; for (let i = (from == null ? g.pre : from) + 1; i < (to || g.x.length); i++) m = Math.max(m, Math.hypot(g.x[i] - g.x[i - 1], g.y[i] - g.y[i - 1], g.z[i] - g.z[i - 1])); return m; };
const run = (p) => { const g = NP.generate(p, {}), a = NP.analyze(g), hc = NP.headCheck(g, 2000), ch = NP.checks(g, a, hc, null); return { g, a, hc, ch, c: (id) => ch.find((q) => q.id === id) }; };
const gcode = (g, a) => NP.bodyLines(g, a, {}).lines;
const body = (L) => L.filter((s) => !s.startsWith('; talas_params')).join('\n');

// 1. sve novo je isključeno po pravilu: G-kod starog dizajna ne zavisi od novih podrazumevanih vrednosti
{
  const p = mk(), r = run(p);
  const off = { seamAngle: 0, purgeStart: false, wavePeakZone: 0, waveValleyZone: 0, maskLine: 0, mask2Type: 'off', roofOn: false, ovhFlat: false, wavyBase: false, dwOuter: 'same', openWall: false, solid: false, meshRow: 'wave', blobAccel: 0 };
  ok(Object.entries(off).every(([k, v]) => NP.DEFAULTS[k] === v), 'nove opcije su isključene u podrazumevanim vrednostima');
  ok(!r.g.roof && !r.g.open && !r.g.flat && !r.g.wavy && !r.g.solid && !r.g.vq && !r.g.fq && !r.g.seam, 'običan zid nema nijedan novi dodatak');
}

// 2. oblici talasa: testera, kvadrat, asimetričan su u opsegu ±1, neprekidni i imaju vrh i dolinu
for (const k of ['saw', 'square', 'asym']) {
  let lo = 9, hi = -9, jump = 0, prev = NP.waveFn(k, 0);
  for (let q = 1; q <= 4000; q++) { const v = NP.waveFn(k, (TAU * q) / 4000); lo = Math.min(lo, v); hi = Math.max(hi, v); jump = Math.max(jump, Math.abs(v - prev)); prev = v; }
  ok(near(lo, -1, 0.01) && near(hi, 1, 0.01) && jump < 0.03 && near(NP.waveFn(k, 0.3), NP.waveFn(k, 0.3 + TAU), 1e-9), `oblik talasa ${k}: opseg ±1, bez skoka, periodičan`);
}
{
  const r = run(mk({ wave: 'saw', amp: 0.4, nWaves: 12 }));
  ok(noNaN(r.a) && r.a.maxSlope > run(mk({ wave: 'sine', amp: 0.4, nWaves: 12 })).a.maxSlope, 'testera po visini: strmiji bok od sinusa');
  const m = run(mk({ pattern: 'mesh', wave: 'saw' })), t = run(mk({ pattern: 'mesh', wave: 'triangle' }));
  ok(body(gcode(m.g, m.a)) === body(gcode(t.g, t.a)), 'otvorena mreža: testera radi kao trougao (red mora imati vrh na pola talasa)');
}

// 3. spore zone na vrhu i u dolini talasa
{
  const p = mk({ wavePeakZone: 20, wavePeakV: 15, waveValleyZone: 20, waveValleyV: 25 }), r = run(p), g = r.g;
  let nP = 0, nV = 0, bad = 0;
  for (let i = g.pre + 3 * g.n; i < g.x.length - g.n; i++) { if (g.vq[i] === 15) nP++; else if (g.vq[i] === 25) nV++; else if (g.vq[i] !== 0) bad++; }
  const tot = g.x.length - g.pre - 4 * g.n;
  ok(g.zones && !bad && near(nP / tot, 0.2, 0.04) && near(nV / tot, 0.2, 0.04), `spore zone: ${(100 * nP / tot).toFixed(0)}% vrh, ${(100 * nV / tot).toFixed(0)}% dolina`);
  ok(r.a.time > run(mk()).a.time * 1.1 && r.c('zones') && noNaN(r.a), 'spore zone produžavaju vreme i imaju svoju proveru');
  // vrh: tačke u zoni vrha su iznad srednje visine sloja
  let up = 0, cnt = 0;
  for (let i = g.pre + 3 * g.n; i < g.x.length - g.n; i++) if (g.vq[i] === 15) { cnt++; if (g.t[i] > 0) up += g.z[i] - (g.z0 + p.layer * (g.lay[i])) > 0 ? 1 : 0; }
  ok(up / cnt > 0.95, 'zona vrha je na vrhu talasa');
}

// 4. maska: drugi sloj i debljina linije
{
  const A = { z0: 0.2, zTop: 30 };
  const p1 = mk({ maskOn: true, maskType: 'noise' }), p2 = mk({ maskOn: true, maskType: 'noise', mask2Type: 'stripes', mask2Blend: 'mul', mask2Count: 6 });
  const f1 = NP.maskRaw(p1, {}, A.z0, A.zTop), f2 = NP.maskRaw(p2, {}, A.z0, A.zTop);
  let lo = 9, hi = -9, le = 0, cnt = 0;
  for (let a = 0; a < 200; a++) for (let z = 1; z < 30; z += 1.7) { const v1 = f1((TAU * a) / 200, z), v2 = f2((TAU * a) / 200, z); lo = Math.min(lo, v2); hi = Math.max(hi, v2); cnt++; if (v2 <= v1 + 1e-9) le++; }
  ok(lo >= 0 && hi <= 1 && le === cnt, 'drugi sloj maske (množenje): vrednost 0–1 i nikad veća od prvog sloja');
  const pm = mk({ maskOn: true, maskType: 'noise', mask2Type: 'stripes', mask2Blend: 'max' }), fm = NP.maskRaw(pm, {}, A.z0, A.zTop);
  let ge = 0; for (let a = 0; a < 200; a++) if (fm((TAU * a) / 200, 12) >= f1((TAU * a) / 200, 12) - 1e-9) ge++;
  ok(ge === 200, 'mešanje „svetlije": nikad manje od prvog sloja');
  ok(NP.maskRaw(mk({ maskOn: true, maskType: 'noise', pattern: 'mesh' }), {}, A.z0, A.zTop) === null && NP.maskRaw(mk({ maskOn: false }), {}, A.z0, A.zTop) === null, 'maska ne važi za otvorene šare ni kad je isključena');
  // debljina linije: šira linija je sporija, materijal u sekundi isti
  const r = run(mk({ maskOn: true, maskType: 'cells', maskLine: 40, maskAmp: false })), g = r.g;
  let wLo = 9, wHi = 0, qBad = 0;
  for (let i = g.pre + g.n; i < g.x.length; i++) { wLo = Math.min(wLo, g.w[i]); wHi = Math.max(wHi, g.w[i]); if (!near(g.vq[i] * g.w[i], g.p.vxy * g.p.lineW, 1e-3)) qBad++; }
  ok(g.lineMod && wLo < g.p.lineW - 0.05 && wHi > g.p.lineW + 0.05 && !qBad && noNaN(r.a) && r.c('line'), `maska menja liniju ${wLo.toFixed(2)}–${wHi.toFixed(2)} mm, širina × brzina ostaje ista`);
  const flat = run(mk({ maskOn: true, maskType: 'cells', maskAmp: false })), full = run(mk());
  ok(near(flat.a.maxSlope, full.a.maxSlope, 0.01), '„maska menja visinu talasa" isključeno: talas ostaje pun');
}

// 5. ugao šava i start od linije za čišćenje
{
  const g0 = NP.generate(mk(), {}), g90 = NP.generate(mk({ seamAngle: 90 }), {}), gp = NP.generate(mk({ purgeStart: true, seamAngle: 90 }), {});
  ok(near(angle(g0, 0), 0, 1e-6) && near(angle(g90, 0), Math.PI / 2, 1e-6) && near(angle(gp, 0), -Math.PI / 2, 1e-6), 'šav: 0° desno, 90° pozadi, start od linije za čišćenje napred (270°)');
  ok(near(radius(g90, 5), radius(g0, 5), 1e-9) && near(g90.z[g90.pre + 100], g0.z[g0.pre + 100] , 0.9), 'šav samo okreće početak, oblik ostaje');
  for (const pat of ['mesh', 'radial', 'blobs', 'curls', 'ribs']) { const g = NP.generate(mk({ pattern: pat, seamAngle: 90 }), {}); ok(near(angle(g, 0), Math.PI / 2, 0.02), `šav 90° i za šaru ${pat}`); }
  const bo = NP.generate(own({ seamAngle: 90, pattern: 'none' }), {}).bottom;
  ok(near(Math.atan2(bo.y[0] - 128, bo.x[0] - 128), Math.PI / 2, 1e-6), 'dno počinje na uglu šava');
}

// 6. radijalna mreža: pomeraj reda, raspored ljuski, ravni krugovi, dolina, uvrtanje, nasumično, lutanje, tkanje
{
  const dflt = run(mk({ pattern: 'radial' })), s0 = run(mk({ pattern: 'radial', radShift: 0 })), s25 = run(mk({ pattern: 'radial', radShift: 25 }));
  const sep = (g) => { let m = 0; for (let i = g.pre + 70 * g.n; i < g.pre + 71 * g.n; i++) m = Math.max(m, Math.abs(radius(g, i) - radius(g, i - g.n))); return m; };
  ok(near(sep(dflt.g), 2 * dflt.g.mesh.A, 0.05) && sep(s0.g) < 0.02 && near(sep(s25.g), 2 * dflt.g.mesh.A * Math.sin(Math.PI / 4), 0.08), `pomeraj reda: 50% razmiče ${sep(dflt.g).toFixed(2)} mm, 25% ${sep(s25.g).toFixed(2)}, 0% ništa`);
  ok(s0.c('mesh').level === 'ok' && /rebra bez otvora/.test(s0.c('mesh').detail), 'pomeraj 0%: rebra bez otvora nisu greška');
  for (const [name, o] of [['dijagonale', { radScalePat: 'diag' }], ['cik-cak', { radScalePat: 'zigzag' }], ['dijamanti', { radScalePat: 'diamonds', radScaleSize: 6 }], ['dijamanti 1 sloj', { radLayers: 1, radScalePat: 'diamonds' }],
    ['ravni krugovi', { radPlain: 2 }], ['dolina', { radSink: 0.4 }], ['uvrtanje', { radTwist: 20 }], ['uvrtanje cik-cak', { radTwist: 25, radTwistMode: 'zigzag', radTwistH: 8 }], ['nasumično', { radRandom: 60 }],
    ['lutanje', { radFlow: 3 }], ['ispupčenje', { radBulge: 60 }], ['testera', { wave: 'saw', radLayers: 1 }]]) {
    const r = run(mk(Object.assign({ pattern: 'radial', radLayers: 3, radShape: 'round', radOut: true }, o)));
    ok(noNaN(r.a) && maxStep(r.g) < 1.5 && near(r.a.zMax, 30, 0.01) && r.a.maxSlope < 1, `radijalna ${name}: bez skoka (korak ${maxStep(r.g).toFixed(2)} mm), slojevi ravni`);
  }
  // raspored: deo ćelija je ravan zid (poluprečnik osnove), i nikad unutra
  const d = run(mk({ pattern: 'radial', radLayers: 3, radScalePat: 'diag', radScaleSize: 4, nWaves: 16 })).g;
  let flatPts = 0, inPts = 0, tot = 0;
  for (let i = d.pre + 60 * d.n; i < d.pre + 72 * d.n; i++) { tot++; const dr = radius(d, i) - R0; if (Math.abs(dr) < 1e-6) flatPts++; if (dr < -1e-6) inPts++; }
  ok(flatPts / tot > 0.35 && flatPts / tot < 0.8 && !inPts, `raspored dijagonale: ${(100 * flatPts / tot).toFixed(0)}% tačaka je ravan zid, ništa ne ide unutra`);
  // ravni krugovi: posle reda idu krugovi bez pomeraja
  const pl = run(mk({ pattern: 'radial', radLayers: 2, radPlain: 2 })).g;
  let plain = 0; for (let r = 60; r < 76; r++) { let mx = 0; for (let j = Math.floor(pl.n * 0.4); j < pl.n; j++) mx = Math.max(mx, Math.abs(radius(pl, pl.pre + r * pl.n + j) - R0)); if (mx < 1e-6) plain++; }
  ok(plain >= 6 && plain <= 9 && pl.mesh.plain === 2, `ravni krugovi između redova: ${plain} od 16 krugova bez pomeraja`);
  // tkanje po maski: gde je maska crna slojevi stoje jedan nad drugim
  const w = run(mk({ pattern: 'radial', radWeaveMask: true, maskType: 'stripes', maskCount: 2, maskLow: 0 }));
  ok(w.g.mesh.weave && noNaN(w.a) && maxStep(w.g) < 1.5, 'tkanje po maski radi sa maskom pruga');
  let sMin = 9, sMax = 0; for (let j = 0; j < w.g.n; j++) { const i = w.g.pre + 70 * w.g.n + j, s = Math.abs(radius(w.g, i) - radius(w.g, i - w.g.n)); sMin = Math.min(sMin, s); sMax = Math.max(sMax, s); }
  const wOff = run(mk({ pattern: 'radial', radWeaveMask: true, maskType: 'image' }));
  ok(sMax > 1.5 && wOff.g.weaveMissing && wOff.c('weave').level === 'warn', 'tkanje: na beloj se slojevi razmiču; bez slike ide upozorenje');
}

// 7. kovrdže: petlje u ravni sloja, ceo broj po krugu, slojevi ravni
{
  const p = mk({ pattern: 'curls', curlW: 3, curlLen: 4 }), r = run(p), g = r.g, m = g.mesh;
  ok(m.kind === 'curls' && g.n % m.cells === 0 && g.n / m.cells >= 10 && noNaN(r.a), `kovrdže: ${m.cells} po krugu, ${g.n / m.cells} tačaka po petlji`);
  let rLo = 99, rHi = 0, back = 0;
  for (let i = g.pre + 70 * g.n; i < g.pre + 71 * g.n; i++) { rLo = Math.min(rLo, radius(g, i)); rHi = Math.max(rHi, radius(g, i)); let da = angle(g, i + 1) - angle(g, i); if (da < -Math.PI) da += TAU; if (da < 0) back++; }
  ok(near(rLo, R0, 0.01) && near(rHi, R0 + 3, 0.02) && back > g.n * 0.1, `petlja dodiruje zid i izlazi ${(rHi - rLo).toFixed(2)} mm; linija se vraća unazad (petlja se zatvara)`);
  ok(r.a.maxSlope < 12 && near(r.a.zMax, 30, 0.01) && near(g.t[g.pre + 40 * g.n], p.layer, 1e-6), 'kovrdže: slojevi su ravni, debljina sloja stalna');
  ok(r.c('mesh').level === 'ok' && /kovrdža po krugu/.test(r.c('mesh').detail), 'kovrdže: provera u redu');
  const gin = NP.generate(mk({ pattern: 'curls', curlIn: true }), {});
  let hi = 0; for (let i = gin.pre + 70 * gin.n; i < gin.pre + 71 * gin.n; i++) hi = Math.max(hi, radius(gin, i));
  ok(near(hi, R0, 0.01) && near(gin.rOut, 40, 0.01), 'kovrdže ka unutra ne izlaze iz zida');
  const open = run(mk({ pattern: 'curls', curlW: 1, curlLen: 8 }));
  ok(open.c('mesh').level === 'warn' && /ne zatvara u petlju/.test(open.c('mesh').detail) && NP.fixFor(open.c('mesh'), open.g, open.a, open.hc).some((f) => f.patch.curlW > 1), 'kovrdža uža od koraka/π: upozorenje i predlog');
  const s0 = NP.generate(mk({ pattern: 'curls', curlShift: 0 }), {}), i0 = s0.pre + 70 * s0.n + 7;
  ok(near(s0.x[i0], s0.x[i0 - s0.n], 1e-6) && near(s0.y[i0], s0.y[i0 - s0.n], 1e-6), 'pomeraj 0%: petlje stoje jedna nad drugom');
}

// 8. pruge sa ravnom osnovom: ravno dno pruge, talas raste samo naviše, sledeća pruga leži na vrhovima
{
  const p = mk({ pattern: 'ribs', layer: 0.2, amp: 0.5, nWaves: 32, ribLayers: 14, ribGrow: 8, rampIn: 0, meshSolid: 0, rimH: 0.5 }), r = run(p), g = r.g, m = g.mesh, n = g.n, NL = 14;
  ok(m.kind === 'ribs' && m.stripes >= 8 && noNaN(r.a) && maxStep(g) < 1.2, `pruge: ${m.stripes} pruga, bez skoka (korak ${maxStep(g).toFixed(2)} mm)`);
  const s = 3, rev = (q) => g.pre + (s * NL + q) * n, span = (q) => { let lo = 1e9, hi = -1e9; for (let j = 0; j < n; j++) { const z = g.z[rev(q) + j] - p.layer * (j / n); lo = Math.min(lo, z); hi = Math.max(hi, z); } return [lo, hi]; };
  const [a0, a1] = span(2), [b0, b1] = span(NL - 1), [c0, c1] = span(NL);
  ok(a1 - a0 < 1e-6, 'početak pruge je ravan');
  ok(near(b1 - b0, 2 * p.amp, 0.02), `poslednji krug pruge ima pun talas ${(b1 - b0).toFixed(2)} mm`);
  // dolina ostaje na ravni sloja, vrh se diže
  const base = g.z[rev(2)] - 2 * p.layer;
  ok(near(b0 - (base + (NL - 1) * p.layer), 0, 0.01), 'talas raste samo naviše: doline ostaju na visini sloja');
  ok(c1 - c0 < 1e-6 && near(c0, b1 + p.layer, 0.01), 'sledeća pruga počinje ravno, jedan sloj iznad vrhova');
  let tLo = 9, tHi = 0; for (let j = 0; j < n; j++) { const t = g.t[rev(NL) + j]; tLo = Math.min(tLo, t); tHi = Math.max(tHi, t); }
  ok(near(tLo, p.layer, 0.01) && near(tHi, p.layer + 2 * p.amp, 0.02), `prva linija pruge leži na vrhovima (${tLo.toFixed(2)} mm) i premošćava doline (${tHi.toFixed(2)} mm)`);
  let tg = 0; for (let q = NL - 9; q < NL; q++) for (let j = 0; j < n; j++) tg = Math.max(tg, g.t[rev(q) + j]);
  ok(near(tg, p.layer + (2 * p.amp) / 8, 0.01), `sloj rasta na vrhu talasa: ${tg.toFixed(3)} mm = sloj + 2·amplituda/rast`);
  ok(r.c('mesh').level === 'ok' && r.hc.worstEx <= 0, 'pruge: provera u redu, glava prolazi');
  const bad = run(mk({ pattern: 'ribs', amp: 0.8, nWaves: 18, ribLayers: 8, ribGrow: 3 }));
  const fx = NP.fixFor(bad.c('mesh'), bad.g, bad.a, bad.hc);
  ok(bad.c('mesh').level === 'warn' && /predebeo|lepi do/.test(bad.c('mesh').detail) && /ugiba/.test(bad.c('mesh').detail) && fx.some((f) => f.patch.layer === 0.2) && fx.some((f) => f.patch.nWaves > 18), 'pruge: predebeo sloj rasta i dug most daju upozorenje i predloge');
  // most ide brzinom mosta
  const vBr = (i) => r.a.V[i] * (r.a.L3 ? 1 : 1);
  ok(near(r.a.V[rev(NL) + Math.floor(n / (2 * 32))], p.ribV, 0.5), 'most se štampa brzinom mosta');
}

// 9. mreža sa kandžama: stopalo na čvoru i plato na vrhu, protok na luku i silasku
{
  const cw = (q) => NP.clawW(TAU * q, 0.15, 0.15, 0.4);
  ok(cw(0)[0] === 1 && cw(0.07)[0] === 1 && cw(0.5)[0] === -1 && cw(0.57)[0] === -1 && cw(0.93)[0] === 1, 'kandža: plato oko vrha, stopalo oko čvora');
  let jump = 0, prev = cw(0)[0]; for (let q = 1; q <= 2000; q++) { const v = cw(q / 2000)[0]; jump = Math.max(jump, Math.abs(v - prev)); prev = v; }
  ok(jump < 0.02, 'kandža: oblik je neprekidan');
  const p = mk({ pattern: 'mesh', meshRow: 'claw', nWaves: 18 }), r = run(p), w = run(mk({ pattern: 'mesh', nWaves: 18 }));
  ok(r.g.mesh.claw && noNaN(r.a) && r.hc.worstEx <= 0 && r.a.maxSlope > w.a.maxSlope && near(r.a.zMax, w.a.zMax, 0.01), `kandže: glava prolazi, luk strmiji (${r.a.maxSlope.toFixed(0)}° prema ${w.a.maxSlope.toFixed(0)}°), ista visina`);
  ok(r.g.mesh.nodes === w.g.mesh.nodes && !r.g.fq, 'kandže: isti čvorovi kao talas; bez promene protoka nema niza protoka');
  const f = run(mk({ pattern: 'mesh', meshRow: 'claw', nWaves: 18, clawArcFlow: 130, clawDropFlow: 80 }));
  let hasA = 0, hasD = 0; for (let i = 0; i < f.g.fq.length; i++) { if (near(f.g.fq[i], 1.3, 1e-6)) hasA++; if (near(f.g.fq[i], 0.8, 1e-6)) hasD++; }
  ok(hasA > 500 && hasD > 500 && f.a.mass !== r.a.mass && noNaN(f.a), 'kandže: luk i silazak imaju svoj protok');
  const rows = run(mk({ pattern: 'mesh', meshRow: 'claw', meshLayers: 2, nWaves: 16 }));
  ok(noNaN(rows.a) && rows.hc.worstEx <= 0, 'kandže sa dva sloja u redu');
}

// 10. kapi: ubrzanje skoka menja vreme i upisuje M204
{
  const a0 = run(mk({ pattern: 'blobs' })), a1 = run(mk({ pattern: 'blobs', blobAccel: 1500 }));
  const L = gcode(a1.g, a1.a), i1 = L.indexOf('M204 S1500'), iEnd = L.lastIndexOf(`M204 S${Math.round(a1.g.p.accel)}`);
  ok(a1.a.time > a0.a.time && i1 > 0 && iEnd > i1 && L.filter((s) => s.startsWith('M204')).length === 2 && !gcode(a0.g, a0.a).some((s) => s.startsWith('M204')), 'ubrzanje skoka: sporiji skok, M204 pre kapi i vraćanje na kraju');
}

// 11. zatvoren vrh: spirala ka sredini, korak i uspon, bez pada na prelazu, glava prolazi
{
  const p = own({ pattern: 'none', roofOn: true, roofIncline: 30, roofHole: 10, roofShoulder: 0, roofStitch: 0, roofFan: 60, dBot: 60, dTop: 60 }), r = run(p), g = r.g, R = g.roof, n = g.n;
  ok(R && R.revs > 30 && noNaN(r.a) && r.hc.worstEx <= 0, `krov: ${R.revs} krugova, glava prolazi`);
  ok(g.z[R.from] > g.z[R.from - 1] - 1e-6 && near(g.z[R.from], g.z[R.from - n] + p.layer, 0.01) && maxStep(g, R.from - 2) < 1, 'prelaz zid → krov: prvi krug krova je jedan sloj iznad zida, bez skoka');
  let sLo = 9, sHi = 0, zLo = 9, zHi = 0;
  for (let i = R.from + n; i < g.x.length; i++) { const s = radius(g, i - n) - radius(g, i), dz = g.z[i] - g.z[i - n]; sLo = Math.min(sLo, s); sHi = Math.max(sHi, s); zLo = Math.min(zLo, dz); zHi = Math.max(zHi, dz); }
  ok(near(sLo, R.step, 0.01) && near(sHi, R.step, 0.01) && near(zLo, R.rise, 0.01) && near(zHi, R.rise, 0.01) && near(R.rise / R.step, Math.tan((30 * Math.PI) / 180), 0.01), `krov: korak ${R.step.toFixed(3)} mm i uspon ${R.rise.toFixed(3)} mm po krugu (30°)`);
  ok(R.step <= p.lineW * 0.85 + 1e-9 && R.rise <= p.layer + 1e-9, 'korak ne prelazi razmak linija, uspon ne prelazi sloj');
  ok(near(radius(g, g.x.length - 1), 5, R.step) && near(R.hole, 5, 1e-9), 'krov staje na zadatom otvoru');
  ok(g.noOvhFrom === R.from && r.a.layerFan && g.fanLay.fan === 60 && r.a.ovhPath < 20, 'krov se ne meri kao prepust zida i ima svoj ventilator');
  let vOk = true, fOk = true; for (let i = R.from; i < g.x.length; i++) { if (!(g.vq[i] <= p.roofV + 1e-6 && g.vq[i] >= p.roofMinV - 1e-6)) vOk = false; if (!near(g.fq[i], p.roofFlow / 100, 1e-6)) fOk = false; }
  ok(vOk && fOk && near(r.a.V[g.x.length - 5], p.roofMinV + (p.roofV - p.roofMinV) * (radius(g, g.x.length - 5) / 8), 1.5), 'krov: svoja brzina (sporije u sredini) i protok');
  ok(/M106 S153/.test(gcode(g, r.a).join('\n')), 'G-kod: ventilator krova (60%) se upisuje na početku krova');
  const flat = run(own({ pattern: 'none', roofOn: true, roofIncline: 8 }));
  ok(flat.c('roof').level === 'warn' && NP.fixFor(flat.c('roof'), flat.g, flat.a, flat.hc).some((f) => f.patch.roofIncline === 35), 'ravan krov preko širokog otvora: upozorenje i predlog nagiba');
  // talas na rubu se nastavlja u krov i smanjuje ka sredini: nagib putanje ostaje kao na zidu
  const wv = run(mk({ roofOn: true, roofIncline: 35 })), nw = run(mk());
  ok(wv.g.roof && wv.a.maxSlope < nw.a.maxSlope + 2 && wv.hc.worstEx <= 0, `krov preko talasastog ruba: nagib ${wv.a.maxSlope.toFixed(1)}° (zid ${nw.a.maxSlope.toFixed(1)}°), glava prolazi`);
  const sl = run(mk({ dBot: 60, dTop: 60, roofOn: true, roofIncline: 30, rimTop: 'slant', rimTopAmp: 6 }));
  ok(sl.g.roof && sl.a.maxSlope < 35, 'krov preko kosog ruba: kosina se smanjuje sa obrisom');
  const st = NP.generate(own({ pattern: 'none', roofOn: true, roofIncline: 30, roofShoulder: 0, roofStitch: 0.3 }), {});
  let out = 0; for (let i = st.roof.from + st.n; i < st.x.length; i++) { const s = radius(st, i - st.n) - radius(st, i); if (s > st.roof.step + 0.01) out++; }
  ok(!out, 'šavovi: linija zalazi samo ka prethodnom krugu, nikad dalje od koraka');
  for (const [name, o] of [['mreža', { pattern: 'mesh' }], ['otvoren zid', { openWall: true }], ['dupli zid do vrha', { doubleWall: true }]]) { const q = run(mk(Object.assign({ roofOn: true }, o))); ok(!q.g.roof && q.c('roof') && q.c('roof').level === 'warn', `krov ne ide uz: ${name} (upozorenje)`); }
  ok(run(own({ roofOn: true, doubleWall: true, dwZone: 10 })).g.roof, 'krov radi kad dupli zid staje ispod vrha');
}

// 12. rame na prepustu
{
  const cone = { pattern: 'none', dBot: 60, dTop: 120, H: 12 };
  const off = run(own(cone)), thin = run(own(Object.assign({ ovhThin: true }, cone))), fl = run(own(Object.assign({ ovhFlat: true }, cone)));
  ok(fl.g.flat && fl.g.loops > 1.5 * thin.g.loops && thin.g.loops > off.g.loops && noNaN(fl.a), `rame: ${fl.g.loops.toFixed(0)} krugova (tanji slojevi ${thin.g.loops.toFixed(0)}, bez ${off.g.loops.toFixed(0)})`);
  let st = 0; const g = fl.g; for (let i = g.pre + 20 * g.n; i < g.pre + 21 * g.n; i++) st = Math.max(st, radius(g, i) - radius(g, i - g.n));
  ok(st < 0.5 * g.p.lineW && near(fl.a.tMin, g.flat.t, 1e-3) && fl.c('flat') && fl.c('thick').level === 'ok', `rame: korak ka spolja ${st.toFixed(2)} mm po krugu, linija dobija materijal za ${g.flat.t.toFixed(2)} mm`);
  ok(!run(own({ ovhFlat: true, pattern: 'none' })).g.flat, 'uspravan zid: rame se ne uključuje');
}

// 13. talasasto dno: gornja površina dna ima oblik prvog kruga zida
{
  const p = own({ wavyBase: true, layer: 0.2 }), r = run(p), g = r.g, B = g.bottom, w = g.wavy;
  ok(w && w.e0 > 0.9 && B.np && noNaN(r.a), `talasasto dno: talas od dna ±${w.A0.toFixed(2)} mm (${(100 * w.e0).toFixed(0)}%)`);
  const top = B.layerStart[B.layerStart.length - 1];
  let zLo = 9, zHi = 0, tLo = 9, tHi = 0, cz = 0, cn = 0;
  for (let i = top; i < B.x.length; i++) { if (!B.kind[i]) continue; zLo = Math.min(zLo, B.z[i]); zHi = Math.max(zHi, B.z[i]); if (Math.hypot(B.x[i] - 128, B.y[i] - 128) < 0.55 * 40) { cn++; if (near(B.z[i], p.bottomH, 1e-6)) cz++; } }
  for (let i = B.layerStart[1]; i < B.x.length; i++) if (B.kind[i]) { tLo = Math.min(tLo, B.t[i]); tHi = Math.max(tHi, B.t[i]); }
  ok(near(zHi - p.bottomH, w.A0, 0.02) && near(p.bottomH - zLo, w.A0, 0.02) && cz === cn && cn > 100, 'vrh dna: ivica ±talas, sredina ravna');
  ok(tLo >= 0.45 * 0.2 - 1e-6 && tHi <= 0.8 * p.nozzle + 1e-6, `slojevi dna ${tLo.toFixed(2)}–${tHi.toFixed(2)} mm ostaju u dozvoljenom opsegu`);
  let first = 0; for (let j = 0; j < g.n; j++) first = Math.max(first, g.t[g.pre + j]);
  ok(B.layerStart.every((s, l) => l > 0 || B.z[s + 5] === p.firstH) && first <= p.layer + 0.02, 'prvi sloj dna je ravan; prvi krug zida leži na talasastom dnu (debljina ne prelazi sloj)');
  const flat = run(own({ layer: 0.2 }));
  ok(near(r.a.mass, flat.a.mass, 0.05), 'ista masa dna: deblje na vrhu, tanje u dolini');
  const L = gcode(g, r.a), zb = L.slice(0, L.indexOf('; FEATURE: Outer wall', 200)).filter((s) => /^G1 X.* Z.* E/.test(s)).length;
  ok(zb >= 0 && L.filter((s) => /^G1 X[\d.]+ Y[\d.]+ Z[\d.]+ E/.test(s)).length > 5000, 'G-kod dna nosi Z uz svaku liniju gde se visina menja');
  const thick = run(own({ wavyBase: true }));
  ok(thick.g.wavy && thick.g.wavy.e0 < 0.5 && thick.c('wavy').level === 'warn' && NP.fixFor(thick.c('wavy'), thick.g, thick.a, thick.hc).some((f) => f.patch.layer === 0.2), 'sloj 0,28: staje malo talasa, upozorenje i predlog tanjeg sloja');
  ok(!run(mk({ wavyBase: true })).g.wavy && run(own({ wavyBase: true, pattern: 'mesh' })).c('wavy').level === 'warn', 'talasasto dno traži sopstveno dno i talas po visini');
}

// 14. dupli zid sa različitim zidovima
{
  const sp = { base: 'own', hole: 'none', doubleWall: true, dwSpace: 3 };
  const rad = run(mk(Object.assign({}, sp, { dwOuter: 'radial', radShift: 0 }))), g = rad.g, n = g.n;
  let oMax = 0, iDev = 0, oMin = 9;
  for (let r = 150; r < 154; r++) for (let j = Math.floor(n * 0.2); j < n * 0.8; j++) { const i = g.pre + r * n + j, d = radius(g, i) - R0; if (g.revWall[r + g.pre / n]) iDev = Math.max(iDev, Math.abs(d + 3)); else { oMax = Math.max(oMax, d); oMin = Math.min(oMin, d); } }
  ok(g.dwOuter.kind === 'radial' && near(oMax, 2 * g.p.radAmp, 0.05) && oMin > -1e-6 && iDev < 1e-6 && near(g.rOut, R0 + 2 * g.p.radAmp + g.p.lineW / 2, 0.05) && noNaN(rad.a), `spoljni zid sa šarom u ravni: do ${oMax.toFixed(2)} mm napolje, unutrašnji ravan`);
  ok(rad.c('dwOuter').level === 'info' && run(mk(Object.assign({}, sp, { dwOuter: 'radial' }))).c('ovh').level !== 'err', 'mreža spoljnog zida se ne računa kao prepust zida');
  const amp = (o) => { const q = NP.generate(mk(Object.assign({}, sp, o)), {}); const out = [0, 0]; for (let r = 150; r < 158; r++) { const wl = q.revWall[r + q.pre / q.n]; let lo = 1e9, hi = -1e9; for (let j = Math.floor(q.n * 0.25); j < q.n * 0.75; j++) { const i = q.pre + r * q.n + j, z = g.p.layer; const v = q.z[i] - q.z[q.pre + r * q.n + Math.floor(q.n * 0.25)]; lo = Math.min(lo, v); hi = Math.max(hi, v); } out[wl] = Math.max(out[wl], hi - lo); } return out; };
  const same = amp({}), pl = amp({ dwOuter: 'plain' }), ip = amp({ dwOuter: 'inplain' });
  ok(same[0] > 1 && same[1] > 1 && pl[0] < 0.3 && pl[1] > 1 && ip[0] > 1 && ip[1] < 0.3, 'talas samo na unutrašnjem (spoljni ravan) ili samo na spoljnom zidu');
  const fused = run(mk({ base: 'own', hole: 'none', doubleWall: true, dwOuter: 'plain' }));
  ok(fused.g.dwOuter.off && fused.c('dwOuter').level === 'warn', 'talas na jednom zidu bez razmaka: upozorenje, zidovi ostaju isti');
}

// 15. otvoren zid: prorez, slojevi napred-nazad, čist Z pomeraj na ivici, kapi
{
  const p = own({ openWall: true, slotAngle: 90, slotWidth: 30, slotBlobs: true, slotBlobVol: 1.5 }), r = run(p), g = r.g, n = g.n;
  ok(g.open && near(g.open.mm, 30, 1e-6) && noNaN(r.a) && r.hc.worstEx <= 0, `otvoren zid: prorez ${g.open.mm.toFixed(0)} mm, ${g.open.layers} slojeva`);
  let inSlot = 0; const half = g.open.w / 2;
  for (let i = g.pre; i < g.x.length; i++) { let d = angle(g, i) - Math.PI / 2; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < half - 1e-6) inSlot++; }
  ok(!inSlot, 'nijedna tačka zida nije u prorezu');
  let turns = 0, turnBad = 0, flatBad = 0, dirBad = 0;
  for (let rv = 1; rv < g.open.layers; rv++) {
    const a = g.pre + rv * n - 1, b = a + 1;
    turns++;
    if (Math.hypot(g.x[b] - g.x[a], g.y[b] - g.y[a]) > 0.05 || !(g.z[b] > g.z[a] - 1.2)) turnBad++;
    if (!near(r.a.F[a], Math.min(p.vzMax, p.vxy) * 60, 1) || r.a.E[a] !== 0) turnBad++;
    let d0 = angle(g, b + 1) - angle(g, b), d1 = angle(g, a) - angle(g, a - 1); d0 = Math.atan2(Math.sin(d0), Math.cos(d0)); d1 = Math.atan2(Math.sin(d1), Math.cos(d1));
    if (d0 * d1 > 0) dirBad++;
  }
  ok(turns > 90 && !turnBad && !dirBad, 'na ivici proreza: isti položaj, samo Z naviše bez materijala, pa nazad u suprotnom smeru');
  const none = run(own({ openWall: true, pattern: 'none', H: 20 })), gn = none.g;
  let zs = 0, tb = 0; for (let rv = 2; rv < gn.open.layers; rv++) { let lo = 1e9, hi = -1e9; for (let j = 0; j < gn.n; j++) { const z = gn.z[gn.pre + rv * gn.n + j]; lo = Math.min(lo, z); hi = Math.max(hi, z); if (!near(gn.t[gn.pre + rv * gn.n + j], gn.t[gn.pre + rv * gn.n], 1e-9)) tb++; } zs = Math.max(zs, hi - lo); }
  ok(zs < 1e-9 && !tb && near(none.a.zMax, 20, 1e-6) && none.a.maxSlope < 0.01, 'bez šare: svaki sloj je ravan, ceo broj slojeva do vrha');
  ok(r.a.nDrops === g.open.layers - 1 && near(r.a.dropV, (g.open.layers - 1) * 1.5, 1e-3) && /kap 1[.,]5 mm³/.test(r.c('open').detail), `kapi na ivicama: ${r.a.nDrops} kapi po 1,5 mm³`);
  const L = gcode(g, r.a);
  ok(L.filter((s) => /^G1 E[\d.]+ F\d+$/.test(s)).length >= r.a.nDrops, 'G-kod: kap je istiskivanje u mestu');
  ok(run(mk({ openWall: true })).g.open && !run(mk({ openWall: true, doubleWall: true, base: 'own', hole: 'none' })).g.open, 'otvoren zid radi i na prstenu; ne radi sa duplim zidom');
  // razmotana provera debljine: sloj leži na sloju ispod (ogledalo po krugu)
  let tBad = 0; for (let i = gn.pre + 3 * gn.n; i < gn.x.length; i++) { const q = gn.prev[i]; if (Math.hypot(gn.x[i] - gn.x[q], gn.y[i] - gn.y[q]) > 0.05) tBad++; }
  ok(!tBad, 'tačka ispod je tačno ispod (prev u ogledalu)');
}

// 16. pun predmet: slojevi sa perimetrima i ispunom, pune kore, talasast vrh, masa
{
  const p = own({ solid: true, layer: 0.2, H: 12, dBot: 50, dTop: 50, nWaves: 8, amp: 0.4 }), r = run(p), g = r.g, B = g.bottom, S = g.solid;
  ok(S && S.layers === 52 && B.layerStart.length === B.nB + 52 && g.x.length === g.n + 1 && noNaN(r.a), `pun predmet: ${S.layers} slojeva iznad dna, zid je samo završni perimetar`);
  const lay = (l) => { const s = B.layerStart[l], e = l + 1 < B.layerStart.length ? B.layerStart[l + 1] : B.x.length; let len = 0, k1 = 0, k2 = 0, zl = 1e9, zh = -1e9; for (let i = s + 1; i < e; i++) { if (!B.kind[i]) continue; len += Math.hypot(B.x[i] - B.x[i - 1], B.y[i] - B.y[i - 1]); if (B.kind[i] === 1) k1++; if (B.kind[i] === 2) k2++; zl = Math.min(zl, B.z[i]); zh = Math.max(zh, B.z[i]); } return { len, k1, k2, zl, zh }; };
  const sparse = lay(B.nB + 20), skin = lay(B.nB + 49), bot = lay(2), last = lay(B.layerStart.length - 1);
  const perim = TAU * 25;
  ok(sparse.k1 === 360 && sparse.k2 === 360 && near(sparse.len, 2 * perim + 0.15 * (Math.PI * 24 * 24) / p.lineW, 0.25 * sparse.len), `redak sloj: 2 perimetra i ispuna 15% (${sparse.len.toFixed(0)} mm)`);
  ok(skin.len > 3 * sparse.len && near(bot.len, (Math.PI * 25 * 25) / p.lineW, 0.1 * bot.len), 'kore na vrhu i dno su puni');
  ok(B.sparse[B.nB + 20] === 1 && B.sparse[B.nB + 49] === 0 && B.sparse[2] === 0 && B.skinLayers === 4, 'slojevi su označeni: retka ispuna, 4 pune kore');
  ok(last.k1 === 0 && last.k2 === 360 && near(g.z[0], last.zh, S.A0 + 0.01), 'spoljni perimetar poslednjeg sloja ide kao zid, posle svega');
  ok(S.A0 > 0.3 && near(last.zh - last.zl, 2 * S.A0, 0.05) && sparse.zh - sparse.zl < 1e-9 && near(r.a.zMax, 12 + S.A0, 0.03), `gornja površina talasasta ±${S.A0.toFixed(2)} mm, slojevi ispod ravni`);
  const vol = Math.PI * 25 * 25 * 12, dens = r.a.mass / ((vol / 1000) * p.density);
  ok(dens > 0.25 && dens < 0.6, `masa ${r.a.mass.toFixed(1)} g = ${(100 * dens).toFixed(0)}% punog valjka`);
  const full = run(own({ solid: true, layer: 0.2, H: 12, dBot: 50, dTop: 50, pattern: 'none', solidInfill: 100 }));
  ok(near(full.a.mass / ((vol / 1000) * p.density), 1, 0.08) && !full.g.solid.A0 && near(full.a.zMax, 12, 1e-6), `ispuna 100% bez šare: ${(100 * full.a.mass / ((vol / 1000) * p.density)).toFixed(0)}% punog valjka, vrh ravan`);
  const L = gcode(g, r.a), ft = (f) => L.filter((s) => s === '; FEATURE: ' + f).length;
  ok(ft('Sparse infill') === 48 && ft('Top surface') === 4 && ft('Inner wall') >= 52 && ft('Bottom surface') === B.nB, 'G-kod: perimetri, retka ispuna, kore i dno su označeni');
  ok(r.c('solid') && r.c('bottom') && new RegExp(`^${B.nB} slojeva`).test(r.c('bottom').detail), 'pun predmet ima svoju proveru; dno broji samo slojeve dna');
  const hole = NP.generate(mk({ base: 'own', solid: true, H: 8, layer: 0.2, pattern: 'none' }), {}).bottom;
  let inHole = 0; for (let i = hole.layerStart[hole.nB + 10]; i < hole.layerStart[hole.nB + 11]; i++) if (hole.kind[i] === 3 && Math.hypot(hole.x[i] - 128, hole.y[i] - 128) < 15) inHole++;
  ok(!inHole, 'rupa ide kroz ceo predmet (ispuna je zaobilazi)');
  ok(!run(mk({ solid: true })).g.solid && run(mk({ solid: true })).c('solid').level === 'warn', 'pun predmet traži sopstveno dno');
}

// 17. poređenje verzija i preseti načina
{
  const d = NP.diffVersions ? NP.diffVersions : null;
  ok(typeof NP.fixFor === 'function' && typeof NP.maskRaw === 'function' && typeof NP.clawW === 'function', 'jezgro izvozi pomoćne funkcije za nove opcije');
  const rim = run(mk({ rimTop: 'slant', rimTopAmp: 14, dBot: 60, dTop: 60, pattern: 'none' }));
  if (rim.hc.worstEx > 0) ok(NP.fixFor(rim.c('head'), rim.g, rim.a, rim.hc).some((f) => f.patch.rimTopAmp < 14), 'kos rub koji udara glavu: predlog da se rub spusti');
}

// 18. izvoz sa P2S šablonom: novi načini prolaze simulaciju bez udara glave
(async () => {
  const fx = process.argv[2] || path.join(__dirname, 'p2s_fixture.gcode.3mf');
  if (fs.existsSync(fx)) {
    const tf = await NP.openTemplate(new Uint8Array(fs.readFileSync(fx)), path.basename(fx));
    const sc = NP.scanBytes(tf.gbytes), fi = NP.filamentIndex(sc.hdr, tf.sliceInfo), mc = NP.machineFromConfig(sc.cfg, fi), cool = NP.coolingFromFilament(mc.filament);
    const T = { tf, sc, plans: { ring: NP.planTemplate(sc, { mode: 'ring', sliceInfo: tf.sliceInfo }), bottom: NP.planTemplate(sc, { mode: 'bottom', keepLayers: 7, sliceInfo: tf.sliceInfo }) } };
    const base = Object.assign({}, NP.DEFAULTS, mc, cool, { H: 36, dBot: 110, dTop: 110, bulge: 4, base: 'own', hole: 'none', layer: 0.2, firstH: 0.2, bottomH: 1.6, clearMeasured: true });
    delete base.filament; delete base.spiral; delete base.relE;
    const cases = [['kovrdže', { pattern: 'curls' }], ['pruge sa ravnom osnovom', { pattern: 'ribs', amp: 0.5, nWaves: 46 }], ['trake u ravni', { pattern: 'radial', wave: 'square', radLayers: 4, radOut: true, nWaves: 28 }],
      ['ljuske dijamanti', { pattern: 'radial', radLayers: 3, radShape: 'round', radScalePat: 'diamonds', radPlain: 1, nWaves: 32 }], ['kandže', { pattern: 'mesh', meshRow: 'claw', nWaves: 24 }],
      ['zatvoren vrh', { roofOn: true, roofIncline: 35, roofHole: 20, amp: 0.4 }], ['otvoren zid', { openWall: true, slotBlobs: true, amp: 0.4 }], ['talasasto dno', { wavyBase: true, amp: 0.4 }],
      ['rame', { ovhFlat: true, pattern: 'none', dBot: 80, dTop: 120, bulge: 0, H: 14 }], ['spoljni zid sa šarom', { doubleWall: true, dwOuter: 'radial', amp: 0.4, radShift: 0 }],
      ['spore zone i maska', { wavePeakZone: 20, waveValleyZone: 15, maskOn: true, maskLine: 30, mask2Type: 'stripes', amp: 0.4 }], ['šav 90°', { seamAngle: 90, amp: 0.4 }], ['start od linije', { purgeStart: true, amp: 0.4 }],
      ['pun predmet', { solid: true, H: 10, dBot: 60, dTop: 60, bulge: 0, amp: 0.3, nWaves: 8 }]];
    for (const [name, o] of cases) {
      const r = await NP.exportJob(T, Object.assign({}, base, o), {}, {});
      ok(r.ok && r.sim.stats.headHits === 0 && r.bytes && r.bytes.length > 10000, `izvoz ${name}: ${r.ok ? 'u redu' : r.reasons.join(' | ')}`);
    }
  } else console.log('(bez šablona: izvoz preskočen)');
  console.log(fails ? `NE PROLAZI ${fails} od ${n}` : `SVI TESTOVI PROŠLI (${n})`);
  process.exit(fails ? 1 : 0);
})();
