// Otvorena mreža i kapi: geometrija, protok, brzina, kapi u G-kodu, provere. node test/test_mesh.js
const NP = require('../src/core.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('NE PROLAZI:', msg); } };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const RING = { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'mesh', wave: 'triangle', nWaves: 24,
  meshPitch: 2, meshNode: 0.35, meshStrand: 0.5, meshV: 12, meshSolid: 3, drops: false, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3 };
const mk = (extra) => Object.assign({}, NP.DEFAULTS, RING, extra || {});
const aFil = (p) => Math.PI * (p.filD / 2) ** 2;

// 1. geometrija: čvor tačno na dodiru, okca do 2·visina reda − dodir, nikad ispod prethodnog reda
{
  const p = mk(), g = NP.generate(p, {}), m = g.mesh;
  ok(g.n % (2 * m.cells + 1) === 0, `tačaka po krugu ${g.n} je deljivo sa 2·okaca + 1`);
  let tMin = Infinity, tMax = -Infinity, nodeErr = 0, nodes = 0;
  for (let i = g.pre + g.n; i < g.x.length; i++) {
    if (g.t[i] < tMin) tMin = g.t[i];
    if (g.me[i] > 0.999) {
      if (g.t[i] > tMax) tMax = g.t[i];
      const j = i % g.n, r = Math.round(g.lay[i] - j / g.n);
      // dodir je g = sloj + (dodir − sloj)·e, u punoj mreži tačno dodir
      if (j % m.k === 0 && ((j / m.k + r) & 1) === 1) { nodes++; nodeErr = Math.max(nodeErr, Math.abs(g.t[i] - (p.layer + (p.meshNode - p.layer) * g.me[i]))); }
    }
  }
  ok(nodes > 50, `ima čvorova u punoj mreži (${nodes})`);
  ok(nodeErr < 1e-6, `dodir u čvoru tačno ${p.meshNode} mm (greška ${nodeErr})`);
  ok(near(tMax, 2 * p.meshPitch - p.meshNode, 1e-6), `najveći razmak ${tMax.toFixed(3)} = 2·visina reda − dodir`);
  ok(tMin >= Math.min(p.layer, p.meshNode) - 1e-9, `razmak nikad ispod sloja ili dodira (${tMin.toFixed(3)})`);
  // pun zid pri dnu
  const r0 = g.pre + 2 * g.n;
  ok(near(g.t[r0 + 5], p.layer, 1e-9) && g.me[r0 + 5] === 0, 'prvi krugovi su pun zid (sloj 0.28)');
  ok(m.eMax > 0.999 && m.A > 0.8, 'mreža se potpuno otvori');
}

// 2. protok i brzina: nit po 3D dužini i zadatom brzinom, zid po debljini sloja
{
  const p = mk(), g = NP.generate(p, {}), a = NP.analyze(g), m = g.mesh, af = aFil(p);
  let strand = 0, strandBad = 0, vBad = 0, wall = 0, wallBad = 0;
  for (let i = g.pre + g.n; i < a.M; i++) {
    const ts = 0.5 * (g.t[i] + g.t[i + 1]), l3 = Math.hypot(g.x[i + 1] - g.x[i], g.y[i + 1] - g.y[i], g.z[i + 1] - g.z[i]), lxy = Math.hypot(g.x[i + 1] - g.x[i], g.y[i + 1] - g.y[i]);
    if (g.me[i] > 0.999 && ts > 1) {
      strand++;
      if (!near(a.E[i], (m.aStrand * l3) / af, 1e-6)) strandBad++;
      if (!near(a.F[i], p.meshV * 60, 0.5)) vBad++;
    } else if (g.me[i] === 0 && ts < 0.3 && ts > 0.2) {
      wall++;
      if (!near(a.E[i], (p.lineW * ts * l3) / af, 1e-6)) wallBad++;
    }
  }
  ok(strand > 100 && !strandBad, `nit: zapremina = presek niti × 3D dužina (${strand} segmenata, ${strandBad} loših)`);
  ok(!vBad, `nit ide ${p.meshV} mm/s duž putanje (${vBad} loših)`);
  ok(wall > 100 && !wallBad, `pun zid: zapremina = širina × sloj (${wall} segmenata)`);
  let fMax = 0;
  for (let i = 0; i < a.M; i++) { const f = (a.E[i] * af * a.V[i]) / a.LXY[i]; if (f > fMax) fMax = f; }
  ok(fMax <= p.flowMax + 1e-6, `posle ograničenja protok najviše ${fMax.toFixed(2)} mm³/s`);
}

// 3. kapi: u svakom čvoru pune mreže, u G-kodu istiskivanje u mestu, sledeći pokret ponovo ima F; vreme kapi je u ukupnom
{
  const p = mk({ drops: true, dropVol: 1.5, dropThin: 55, nWaves: 20, meshPitch: 2.4, meshV: 10 }), g = NP.generate(p, {}), a = NP.analyze(g), af = aFil(p);
  let nd = 0, atNode = 0;
  for (let i = 0; i < g.x.length; i++) if (g.drop[i] > 0) { nd++; if (near(g.t[i], p.meshNode, 0.05) || g.me[i] < 0.95) atNode++; }
  ok(nd > 100 && nd === a.nDrops && atNode === nd, `kapi samo u čvorovima (${nd})`);
  ok(near(a.dropV, nd * p.dropVol, nd * 0.2), `zapremina kapi ${a.dropV.toFixed(1)} mm³`);
  ok(a.breakdown.drops > 0 && near(a.dropT, a.dropV / Math.min(4, p.flowMax), 1e-6), `vreme kapi ${a.dropT.toFixed(0)} s je u raspodeli`);
  const tNo = NP.analyze(NP.generate(Object.assign({}, p, { drops: false }), {}));
  ok(a.time > tNo.time * 0.9, 'kapi dodaju vreme');
  const L = NP.bodyLines(g, a, {}).lines;
  const dl = L.map((s, i) => [s, i]).filter(([s]) => /^G1 E[0-9.]+ F\d+$/.test(s) && !/^G1 E0\.80000 F1800$/.test(s));
  ok(dl.length === nd, `G-kod ima ${dl.length} kapi (${nd} u putanji)`);
  const nextMove = (i) => { for (let q = i + 1; q < L.length; q++) if (/^G1 X/.test(L[q]) || /TALAS: non-planar zid, kraj/.test(L[q])) return L[q]; return ''; };
  ok(dl.every(([s, i]) => / F\d+$/.test(nextMove(i)) || /TALAS/.test(nextMove(i))), 'posle kapi sledeći pokret ima F');
  const e1 = +dl[Math.floor(dl.length / 2)][0].match(/E([0-9.]+)/)[1];
  ok(near(e1, p.dropVol / af, 1e-4), `kap je ${p.dropVol} mm³ filamenta (E${e1})`);
  // nit između kapi je tanja
  ok(near(g.mesh.aStrand, (Math.PI / 4) * 0.25 * 0.55, 1e-9), 'nit između kapi 55 %');
  const sim = NP.simulateGcode(L.join('\n'), {});
  ok(sim.stats ? sim.stats.flagged === 0 : true, 'simulacija bez označenih pokreta');
}

// 4. ventilator: posle prvog sloja 100 %
{
  const p = mk(), g = NP.generate(p, {}), a = NP.analyze(g), b = NP.bodyLines(g, a, {});
  const after = b.fanLog.filter(([no]) => no > p.fanOff);
  ok(after.length && after.every(([, , s]) => s === 255), 'ventilator 100 % na mreži');
}

// 5. provere i glava
for (const [name, extra] of [['prsten', {}], ['kapi', { drops: true, nWaves: 20, meshPitch: 2.4 }],
  ['abažur', { H: 150, dBot: 140, dTop: 130, bulge: 10, nWaves: 40, meshPitch: 2.2, meshSolid: 6, rampIn: 6, base: 'own', hole: 'bayonet', rimH: 4 }]]) {
  const p = mk(extra), g = NP.generate(p, {}), a = NP.analyze(g), hc = NP.headCheck(g), c = NP.checks(g, a, hc, null);
  ok(hc.worstEx <= 0, `${name}: glava ne udara u niti (${hc.worstEx.toFixed(3)})`);
  const cm = c.find((x) => x.id === 'mesh');
  ok(cm && cm.level === 'ok', `${name}: provera mreže u redu (${cm && cm.detail})`);
  ok(!c.some((x) => x.id === 'thick'), `${name}: nema provere debljine sloja`);
  ok(c.find((x) => x.id === 'slope').title === 'Nagib niti', `${name}: nagib niti`);
}
{
  const g = NP.generate(mk({ meshNode: 0.6 }), {}), a = NP.analyze(g), c = NP.checks(g, a, NP.headCheck(g), null);
  const cm = c.find((x) => x.id === 'mesh');
  ok(cm.level === 'err', 'dodir veći od niti: redovi se ne spajaju (greška)');
  ok(NP.fixFor(cm, g, a, NP.headCheck(g)).some((f) => f.patch.meshNode < 0.35), 'ispravka smanjuje dodir');
  const g2 = NP.generate(mk({ meshPitch: 0.3, meshNode: 0.35 }), {}), a2 = NP.analyze(g2);
  ok(NP.checks(g2, a2, NP.headCheck(g2), null).find((x) => x.id === 'mesh').level === 'err', 'visina reda ≤ dodir: nema okaca (greška)');
}

// 6. sinus, trapez, uzorak i rub koji prati talas rade
for (const extra of [{ wave: 'sine' }, { wave: 'trapezoid' }, { sample: true, sampleZ: 15, sampleH: 10, H: 60 }, { rim: 'wave', rampOut: 0 }]) {
  const p = mk(extra), g = NP.generate(p, {}), a = NP.analyze(g);
  ok(g.x.length > 1000 && isFinite(a.time) && a.time > 0, `radi: ${JSON.stringify(extra)}`);
  let tMin = Infinity;
  for (let i = g.pre + g.n; i < g.x.length; i++) if (g.t[i] < tMin) tMin = g.t[i];
  ok(tMin >= Math.min(p.layer, p.meshNode) - 1e-9, `${JSON.stringify(extra)}: red nikad ne zaroni u prethodni (${tMin.toFixed(3)})`);
}
{
  const p = mk({ rim: 'wave', rampOut: 0 }), a = NP.analyze(NP.generate(p, {}));
  ok(a.zMax <= p.H + 2 * NP.meshInfo(p).A + 1e-6, 'rub koji prati talas: vrhovi poslednjeg reda iznad visine najviše 2A');
}

// 7. obične šare se ne menjaju (otisak puta iz v3.6)
{
  const g = NP.generate(Object.assign({}, NP.DEFAULTS), {}), a = NP.analyze(g);
  let h = 0;
  for (let i = 0; i < g.z.length; i += 97) h = (h * 31 + Math.round(g.z[i] * 1e5) + Math.round(g.x[i] * 1e3)) % 1000000007;
  for (let i = 0; i < a.E.length; i += 89) h = (h * 31 + Math.round(a.E[i] * 1e7)) % 1000000007;
  ok(h === 964921741, `podrazumevani talasi isti kao pre mreže (otisak ${h})`);
}

console.log(fails ? `${fails} od ${n} NE PROLAZI` : `SVI TESTOVI PROŠLI (${n})`);
process.exit(fails ? 1 : 0);
