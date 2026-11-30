// Talas v4.0: kapi u stubovima, radijalna mreža i ljuske, redovi mreže, nadvišenje i toranj, spora zona, pruge debljine,
// kos rub, dupli zid sa razmakom, drugi talas i maska, tanji slojevi na prepustu, pravi obris STL-a, kružno dno, izvoz.
// node test/test_v4.js [p2s_fixture.gcode.3mf] [hooked.stl] [hooked_twist.stl]   (STL fajlove pravi test/make_hooked.py; uvrnuti: drugi argument 60)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const NP = require('../src/core.js');
NP.setCodec({ inflateRaw: async (u) => new Uint8Array(zlib.inflateRawSync(u)), deflateRaw: async (u) => new Uint8Array(zlib.deflateRawSync(u)) });
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('NE PROLAZI:', msg); } else if (process.env.V) console.log('ok', msg); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const clampI = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const RING = { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, base: 'ring', rim: 'flat', rimH: 3, rampOut: 0 };
const mk = (extra) => Object.assign({}, NP.DEFAULTS, RING, extra || {});
const aFil = (p) => Math.PI * (p.filD / 2) ** 2;
const radius = (g, i) => Math.hypot(g.x[i] - g.p.cx, g.y[i] - g.p.cy);
const noNaN = (a) => { for (let i = 0; i < a.M; i++) if (!isFinite(a.E[i]) || !isFinite(a.F[i]) || a.E[i] < 0) return false; return true; };
const maxStep = (g, from) => { let m = 0; for (let i = (from || g.pre) + 1; i < g.x.length; i++) m = Math.max(m, Math.hypot(g.x[i] - g.x[i - 1], g.y[i] - g.y[i - 1], g.z[i] - g.z[i - 1])); return m; };

// 1. kapi u stubovima: kap u mestu (vertikalno, zadata zapremina), skok stalnim protokom, ravni vrhovi, linije na vrhu
{
  const p = mk({ pattern: 'blobs', blobSpacing: 3.5, blobH: 1, blobTime: 0.8, blobFlow: 3, blobRise: 0.6, blobHopV: 120, blobTop: 2, meshSolid: 2 });
  const g = NP.generate(p, {}), a = NP.analyze(g), B = g.mesh, af = aFil(p);
  ok(B.kind === 'blobs' && g.seg && g.revStart && noNaN(a), 'kapi: putanja sa delovima i početkom svakog kruga');
  let blobs = 0, volBad = 0, tBad = 0, hopV = 0, hopT = 0;
  for (let i = 0; i < a.M; i++) {
    const vert = g.x[i + 1] === g.x[i] && g.y[i + 1] === g.y[i] && g.z[i + 1] > g.z[i];
    if (g.drop[i + 1] > 0) {
      blobs++;
      if (!vert) volBad++;
      const full = near(g.drop[i + 1], B.vol, 1e-4);
      if (full && !near(a.E[i] * af, B.vol, 1e-4)) volBad++;
      if (full && !near(a.T[i], B.time, 0.05)) tBad++;
    } else if (g.seg.vol[i] !== g.seg.vol[i]) { hopV += a.E[i] * af; hopT += a.T[i]; }
  }
  ok(blobs === a.nBlobs && blobs > 1000 && !volBad, `kap je uspravan pokret sa ${B.vol.toFixed(2)} mm³ (${blobs} kapi)`);
  ok(!tBad, 'kap traje zadato vreme (planer)');
  ok(near(hopV / hopT, p.blobFlow, 0.01), `skok vuče nit istim protokom: ${(hopV / hopT).toFixed(3)} mm³/s`);
  ok(near(a.time, a.wallTime + a.bottomTime, 1e-6) && a.breakdown.blobs > 0.5 * a.wallTime, 'vreme: kapi su veći deo zida');
  // vrhovi stubova na istoj visini
  const tops = new Map();
  for (let i = 1; i < g.x.length; i++) if (g.drop[i] > 0) tops.set(Math.round(Math.atan2(g.y[i] - p.cy, g.x[i] - p.cx) * 1000), g.z[i]);
  let tMin = Infinity, tMax = -Infinity;
  for (const z of tops.values()) { tMin = Math.min(tMin, z); tMax = Math.max(tMax, z); }
  ok(tops.size === B.nb && tMax - tMin <= 0.15 * p.blobH + 0.11, `vrhovi ${B.nb} stubova izravnani: ${tMin.toFixed(2)}–${tMax.toFixed(2)} mm`);
  // linije na vrhu kreću kod poslednjeg stuba (nema niti preko otvora)
  const RS = g.revStart, c0 = RS[RS.length - p.blobTop];
  ok(Math.hypot(g.x[c0] - g.x[c0 - 1], g.y[c0] - g.y[c0 - 1]) < 2 * B.spacing, 'prva linija na vrhu počinje kod poslednjeg stuba');
  ok(a.zMax <= p.H + 1e-6 && a.zMax > p.H - 2 * p.layer, `visina ${a.zMax.toFixed(2)} mm`);
  // G-code: kap = G1 X Y Z E F (isti X i Y), sporo; simulacija je vidi kao istiskivanje
  const L = NP.bodyLines(g, a, {}).lines;
  let vertG = 0, lastXY = '';
  for (const s of L) { const m = /^G1 X([\d.]+) Y([\d.]+) Z([\d.]+) E([\d.]+)/.exec(s); if (m) { const xy = m[1] + ' ' + m[2]; if (xy === lastXY) vertG++; lastXY = xy; } }
  ok(vertG === blobs, `G-code ima ${vertG} uspravnih kapi`);
  ok(!L.some((s) => /^G1 E[\d.]+ F(\d+)$/.test(s) && !/ F1800$/.test(s)), 'kapi u stubovima nemaju posebno istiskivanje u mestu (sve je u pokretu)');
  const sim = NP.simulateGcode(NP.bodyOnlyGcode(g, a), { maxH: 250 });
  ok(sim.stats.extr >= a.M - 5, `simulacija: kapi i skokovi su istiskivanje (${sim.stats.extr} od ${a.M})`);
  ok(new Set(L.filter((s) => /^M106 /.test(s))).size >= 1 && L.some((s) => s === `M106 S${Math.round(p.blobFan * 2.55 * 10) / 10}`), 'ventilator za kapi');
  // raspored ventilatora po stvarnoj visini kruga
  const fs2 = NP.fanSchedule(g, a, 0);
  ok(fs2.every((r, k) => k === 0 || r.z0 >= fs2[k - 1].z0 - 1e-6), 'raspored ventilatora raste po visini');
  // provera
  const ch = NP.checks(g, a, NP.headCheck(g), null);
  ok(ch.find((c) => c.id === 'blobs' && c.level === 'ok'), 'provera „Kapi u stubovima" u redu');
}
// 1b. dijamanti: susedni stubovi se preklope najviše do 0,8 prečnika, glava ne silazi u susednu kap
{
  const p = mk({ pattern: 'blobs', blobPattern: 'diamonds', blobAmp: 5, blobPeriod: 12, H: 30 });
  const g = NP.generate(p, {}), a = NP.analyze(g), hc = NP.headCheck(g), B = g.mesh;
  ok(B.nb % 2 === 0, `dijamanti: paran broj stubova (${B.nb})`);
  let dMin = Infinity, prev = -1;
  for (let i = 1; i < g.x.length; i++) if (g.drop[i] > 0) { if (prev >= 0 && near(g.z[i], g.z[prev], 0.05)) dMin = Math.min(dMin, Math.hypot(g.x[i] - g.x[prev], g.y[i] - g.y[prev])); prev = i; }
  ok(dMin >= 0.8 * B.d - 0.05, `najbliži susedni stubovi ${dMin.toFixed(2)} mm (kap Ø${B.d.toFixed(2)})`);
  ok(hc.worstEx <= 0, `dijamanti: bez sudara glave (${hc.worstEx.toFixed(2)})`);
  for (const pat of ['lean', 'zigzag', 'wave', 'drops']) { const gg = NP.generate(mk({ pattern: 'blobs', blobPattern: pat }), {}), aa = NP.analyze(gg); ok(noNaN(aa) && aa.nBlobs > 500, `raspored ${pat}`); }
}

// 2. radijalna mreža: ravni slojevi, susedni se razmiču 2A i seku u čvorovima; ljuske bez skoka
{
  const p = mk({ pattern: 'radial', nWaves: 24, radAmp: 1.2, meshSolid: 3, rampIn: 4 }), g = NP.generate(p, {}), a = NP.analyze(g), n = g.n, m = g.mesh;
  ok(m.kind === 'radial' && n % (2 * m.cells + 1) === 0, 'radijalna: tačaka po krugu deljivo sa 2·talasa + 1');
  let tBad = 0, sepMax = 0, sepLo = Infinity;
  for (let i = g.pre + n; i < g.x.length; i++) if (!near(g.t[i], p.layer, 1e-9)) tBad++;
  ok(!tBad, 'radijalna: svaki sloj je ravan, debljina = sloj');
  for (let r = 0; r + 1 < (g.x.length - g.pre) / n - 1; r++) for (let j = 0; j < n; j++) {
    const i = g.pre + r * n + j;
    if (g.me[i] < 0.999 || g.me[i + n] < 0.999) continue;
    const d = radius(g, i + n) - radius(g, i);
    sepMax = Math.max(sepMax, Math.abs(d)); sepLo = Math.min(sepLo, d);
  }
  ok(near(sepMax, 2 * p.radAmp, 0.02), `susedni slojevi se razmiču do ${sepMax.toFixed(3)} mm (2 × ${p.radAmp})`);
  ok(near(sepLo, -2 * p.radAmp, 0.02), 'i na obe strane, pa se seku u čvorovima');
  let vBad = 0, lat = 0;
  for (let i = g.pre + n; i < a.M; i++) if (g.me[i] > 0.5) { lat++; if (!near(a.F[i] / 60, p.radV, 0.01 * p.radV + 0.2)) vBad++; }
  ok(noNaN(a) && lat > 1000 && !vBad, `radijalna: mreža ide ${p.radV} mm/s (${lat} pokreta)`);
  const L = NP.bodyLines(g, a, {}).lines;
  ok(L.includes(`M106 S${Math.round(p.radFan * 2.55 * 10) / 10}`), 'ventilator radijalne mreže');
  const ch = NP.checks(g, a, NP.headCheck(g), null);
  ok(ch.find((c) => c.id === 'mesh' && /Radijalna/.test(c.title) && c.level === 'ok'), 'provera radijalne mreže u redu');
  ok(!ch.some((c) => c.id === 'ovh' && c.level !== 'ok'), 'pomeraj mreže nije prepust zida');
  // samo napolje: unutrašnja strana ravna
  const go = NP.generate(mk({ pattern: 'radial', radOut: true }), {}), rWall = radius(go, go.pre + 2 * go.n + 7);
  let inMin = Infinity;
  for (let i = go.pre + 3 * go.n; i < go.x.length; i++) inMin = Math.min(inMin, radius(go, i));
  ok(inMin >= rWall - 1e-6, `samo napolje: nijedna tačka unutar zida (${inMin.toFixed(3)} ≥ ${rWall.toFixed(3)})`);
  // ljuske: zaobljen red bez radijalnog skoka
  const gl = NP.generate(mk({ pattern: 'radial', radLayers: 3, radShape: 'round' }), {});
  ok(maxStep(gl) < 1.0, `ljuske: najveći korak ${maxStep(gl).toFixed(2)} mm`);
  // otvori tek kad je pomeraj veći od pola linije
  const gs = NP.generate(mk({ pattern: 'radial', radAmp: 0.2 }), {}), as = NP.analyze(gs), cs = NP.checks(gs, as, NP.headCheck(gs), null);
  ok(cs.find((c) => c.id === 'mesh' && c.level === 'warn') && NP.fixFor(cs.find((c) => c.id === 'mesh'), gs, as, NP.headCheck(gs)).some((f) => f.patch.radAmp > 0.3), 'mali pomeraj: upozorenje i predlog većeg');
}

// 3. mreža sa redovima od više slojeva: prvi sloj sedne u čvoru, ostali leže na njemu, spirala bez skoka
for (const Lr of [2, 3]) {
  const p = mk({ pattern: 'mesh', meshLayers: Lr, nWaves: 16, meshPitch: 2, H: 40 }), g = NP.generate(p, {}), a = NP.analyze(g), m = g.mesh, n = g.n, kL = m.k * Lr;
  ok(n % (2 * Lr * m.cells + 1) === 0, `redovi ${Lr}: tačaka po krugu deljivo sa 2·L·okaca + 1`);
  let nodes = 0, nodeErr = 0, stack = 0, stackErr = 0;
  for (let i = g.pre + n; i < g.x.length; i++) {
    if (g.me[i] < 0.999) continue;
    const mm = i - g.pre, r = Math.floor(mm / n);
    if (r % Lr === 0 && mm % (2 * kL) === kL && (mm % n) > 4 * kL && (mm % n) < n - 4 * kL) { nodes++; nodeErr = Math.max(nodeErr, Math.abs(g.t[i] - p.meshNode)); }
    if (r % Lr !== 0 && (mm % n) > 4 * kL && (mm % n) < n - 4 * kL) { stack++; stackErr = Math.max(stackErr, Math.abs(g.t[i] - p.layer)); }
  }
  // (red u kom ulaz talasa još nije na 100 % ima srazmerno drugačiji dodir, zato tolerancija 0,1 µm × 1000)
  ok(nodes > 20 && nodeErr < 1e-4, `redovi ${Lr}: dolina prvog sloja sedne na dodiru ${p.meshNode} (${nodes} čvorova, greška ${nodeErr.toExponential(1)})`);
  ok(stack > 100 && stackErr < 1e-6, `redovi ${Lr}: ostali slojevi leže na prvom (debljina = sloj)`);
  ok(maxStep(g) < 1.2 && a.maxSlope < 35, `redovi ${Lr}: spirala bez skoka (korak ${maxStep(g).toFixed(2)} mm, nagib ${a.maxSlope.toFixed(0)}°)`);
  ok(NP.headCheck(g).worstEx <= 0, `redovi ${Lr}: bez sudara glave`);
}

// 4. nadvišenje vrha, toranj, spora zona i više materijala u čvoru, ventilator mreže
{
  const base = { pattern: 'mesh', nWaves: 20, meshPitch: 2, H: 40, drops: false };
  const g0 = NP.generate(mk(base), {}), g1 = NP.generate(mk(Object.assign({ meshOver: 0.4 }, base)), {});
  let dMax = 0, troughT = Infinity;
  for (let i = 0; i < g0.x.length; i++) dMax = Math.max(dMax, g1.z[i] - g0.z[i]);
  ok(g0.x.length === g1.x.length && near(dMax, 0.4, 1e-6), `nadvišenje vrha: najviše ${dMax.toFixed(3)} mm`);
  for (let i = g1.pre + g1.n; i < g1.x.length; i++) if (g1.me[i] > 0.999) troughT = Math.min(troughT, g1.t[i]);
  ok(near(troughT, 0.35, 1e-3), `sledeći red se meri od zamišljenog vrha (dodir ${troughT.toFixed(3)})`);
  const a1 = NP.analyze(g1);
  ok(noNaN(a1) && Array.from(a1.E).every((e, i) => i < g1.pre || e > 0), 'nadvišenje: svaki pokret istiskuje (nema praznih hodova kroz nit)');
  const gc = NP.generate(mk(Object.assign({ meshOver: 0.6, meshOverCal: true }, base)), {}), lv = new Set();
  for (let i = 0; i < gc.x.length; i++) { const d = gc.z[i] - g0.z[i]; if (d > 0.01 && gc.me[i] > 0.999) lv.add(Math.round((d / 0.6) * 3)); }
  ok(lv.has(1) && lv.has(2) && lv.has(3), `toranj: delovi sa ⅓, ⅔ i punim nadvišenjem (${[...lv].sort().join(', ')})`);
  const pz = mk(Object.assign({ meshSlow: 30, meshNodeV: 6, meshNodeFlow: 140 }, base)), gz = NP.generate(pz, {}), az = NP.analyze(gz), a0 = NP.analyze(g0);
  let z1 = 0, z1Bad = 0, fBad = 0;
  for (let i = gz.pre + gz.n; i < az.M; i++) {
    if (gz.me[i] < 0.999 || !gz.mw) continue;
    const zone = gz.mw[i + 1] || gz.mw[i];
    if (!zone) continue;
    const l3 = Math.hypot(gz.x[i + 1] - gz.x[i], gz.y[i + 1] - gz.y[i], gz.z[i + 1] - gz.z[i]);
    if (az.F[i] > 6 * 60 + 1) fBad++;
    if (zone === 1) { z1++; if (!near(az.E[i], a0.E[i] * 1.4, 1e-6 + 1e-6 * l3)) z1Bad++; }
  }
  ok(z1 > 50 && !fBad, `spora zona: ${pz.meshNodeV} mm/s oko čvorova i vrhova`);
  ok(!z1Bad, 'u čvoru 140 % materijala');
  ok(az.time > a0.time, 'spora zona produži štampu');
  const L = NP.bodyLines(NP.generate(mk(Object.assign({ meshFan: 70 }, base)), {}), a0, {}).lines;
  ok(L.includes('M106 S178.5') && !L.includes('M106 S255'), 'ventilator mreže 70 %');
}

// 5. pruge debljine: šira linija u trakama, sporije, više materijala; spiralne pruge; poravnanje spolja
{
  const p = mk({ pattern: 'none', H: 20, stripes: true, stripeW: 0.8, stripeA: 3, stripeB: 3, stripeV: 25, stripeTrans: 0.2, stripeAlign: 'out' });
  const g = NP.generate(p, {}), a = NP.analyze(g), n = g.n, af = aFil(p);
  ok(g.w && g.w.length === g.x.length, 'pruge: širina po tački');
  const lw = [];
  for (let r = 1; r < Math.floor((g.x.length - g.pre) / n); r++) lw.push(g.w[g.pre + r * n + (n >> 1)]);
  ok(lw.filter((w) => near(w, 0.8, 1e-3)).length > 0.4 * lw.length && lw.filter((w) => near(w, p.lineW, 1e-3)).length > 0.4 * lw.length, 'pola slojeva uža, pola šira linija');
  let eBad = 0, vBad = 0;
  for (let i = g.pre + 2 * n; i < a.M; i++) {
    const wi = 0.5 * (g.w[i] + g.w[i + 1]), ts = 0.5 * (g.t[i] + g.t[i + 1]), lxy = Math.hypot(g.x[i + 1] - g.x[i], g.y[i + 1] - g.y[i]);
    if (!near(a.E[i], (wi * ts * lxy) / af, 1e-7)) eBad++;
    if (near(wi, 0.8, 1e-4) && a.V[i] > p.stripeV + 0.01) vBad++;
  }
  ok(!eBad, 'zapremina = širina × sloj × dužina');
  ok(!vBad, `šira linija ide najviše ${p.stripeV} mm/s`);
  // poravnanje spolja: spoljna ivica (r + w/2) ista za obe širine
  let edge = [];
  for (let r = 1; r < 12; r++) { const i = g.pre + r * n + 10; edge.push(radius(g, i) + g.w[i] / 2); }
  ok(Math.max(...edge) - Math.min(...edge) < 0.01, 'spolja ravno: spoljna ivica se ne pomera');
  const gsp = NP.generate(mk({ pattern: 'none', H: 20, stripes: true, stripeSpiral: 3 }), {}), around = new Set();
  for (let j = 0; j < gsp.n; j += 8) around.add(gsp.w[gsp.pre + 10 * gsp.n + j] > 0.7 ? 1 : 0);
  ok(around.size === 2, 'spiralne pruge menjaju širinu i oko kruga');
  const c = NP.checks(g, a, NP.headCheck(g), null).find((x) => x.id === 'stripes');
  ok(c && c.level === 'info', 'provera pruga');
}

// 6. kos rub: najviša tačka na H, najniža H − spust, slojevi u zoni tanji ali iznad minimuma
for (const mode of ['slant', 'saddle', 'waves']) {
  const p = mk({ H: 80, pattern: 'none', rimTop: mode, rimTopAmp: 10, rimTopN: 4, rimTopAngle: 30, base: 'own', hole: 'none' });
  const g = NP.generate(p, {}), a = NP.analyze(g), n = g.n;
  let zHi = -Infinity, zLo = Infinity, thHi = 0;
  const last = g.x.length - n;
  for (let i = last; i < g.x.length; i++) { const zr = g.z[i] - ((i - last) / n) * p.layer; if (zr > zHi) { zHi = zr; thHi = Math.atan2(g.y[i] - p.cy, g.x[i] - p.cx); } if (zr < zLo) zLo = zr; }
  ok(near(zHi - zLo, 10, 0.3), `${mode}: ivica se spušta ${(zHi - zLo).toFixed(2)} mm`);
  if (mode === 'slant') ok(near(((thHi - 30 * Math.PI / 180 + 3 * Math.PI) % TAU) - Math.PI, 0, 0.05), 'kos rez: najviše mesto na zadatom uglu');
  ok(a.zMax <= p.H + 1e-6, `${mode}: ništa iznad visine H`);
  ok(a.tMin >= 0.45 * p.layer - 1e-6 && a.tMax <= p.layer + 1e-6, `${mode}: debljina ${a.tMin.toFixed(3)}–${a.tMax.toFixed(3)} mm (sloj nikad deblji)`);
  ok(g.rim && g.rim.zone >= 10, `${mode}: prelaz u gornjih ${g.rim.zone.toFixed(0)} mm`);
}

// 7. dupli zid sa razmakom: unutrašnji zid na razmaku, pomeren talas, šav bez skoka i bez sudara
{
  const p = mk({ H: 40, pattern: 'waves', nWaves: 12, amp: 0.6, doubleWall: true, dwSpace: 3, dwPhase: 50, base: 'own', hole: 'none' });
  const g = NP.generate(p, {}), a = NP.analyze(g), n = g.n;
  const r0 = Math.round((g.x.length - g.pre) / n / 2) & ~1, io = g.pre + r0 * n + (n >> 1), ii = io + n;
  ok(g.spaced && g.revWall[r0] === 0 && g.revWall[r0 + 1] === 1 && near(radius(g, io) - radius(g, ii), 3, 0.05), `unutrašnji zid ${(radius(g, io) - radius(g, ii)).toFixed(2)} mm unutra`);
  const zOff = (i, wall) => NP.zOffset(Object.assign({}, g.p), Math.atan2(g.y[i] - p.cy, g.x[i] - p.cx) + (wall ? (0.5 * TAU) / 12 : 0), 20, NP.designZ0(g.p), p.H, null);
  ok(near(zOff(io, 0), -zOff(io, 1), 1e-9), 'unutrašnji talas je pomeren pola talasa (moare)');
  ok(maxStep(g) < 2.5 && a.maxSlope < 20, `šav: korak ${maxStep(g).toFixed(2)} mm, nagib ${a.maxSlope.toFixed(1)}°`);
  ok(NP.headCheck(g).worstEx <= 0, 'dupli zid sa razmakom: bez sudara glave');
  ok(NP.checks(g, a, NP.headCheck(g), null).find((c) => c.id === 'dw'), 'provera duplog zida');
}

// 8. drugi talas i maska
{
  const p0 = mk({ H: 60, pattern: 'waves', nWaves: 18, amp: 0.8 }), z0 = NP.designZ0(p0);
  const pw = Object.assign({}, p0, { wave2On: true, wave2N: 7, wave2Mix: 40 });
  let m0 = 0, m2 = 0, diff = 0;
  for (let j = 0; j < 720; j++) { const th = (TAU * j) / 720, a = NP.zOffset(p0, th, 30, z0, 60, null), b = NP.zOffset(pw, th, 30, z0, 60, null); m0 = Math.max(m0, Math.abs(a)); m2 = Math.max(m2, Math.abs(b)); diff = Math.max(diff, Math.abs(a - b)); }
  ok(m2 <= 0.8 + 1e-9 && diff > 0.2, `drugi talas: menja šaru (${diff.toFixed(2)}), visina ostaje do ${m2.toFixed(2)} mm`);
  for (const type of ['noise', 'cells', 'stripes', 'gradient', 'spot']) {
    const pm = Object.assign({}, p0, { maskOn: true, maskType: type, maskLow: 20, maskZ: 30, maskR: 30 }), f = NP.maskFn(pm, {}, z0, 60);
    let lo = 1, hi = 0;
    for (let j = 0; j < 360; j++) for (let k = 0; k <= 20; k++) { const v = f((TAU * j) / 360, z0 + (k * (60 - z0)) / 20); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    ok(lo >= 0.2 - 1e-9 && hi <= 1 + 1e-9 && hi - lo > 0.3, `maska ${type}: ${lo.toFixed(2)}–${hi.toFixed(2)}`);
  }
  const gm = NP.generate(Object.assign({}, p0, { maskOn: true, maskType: 'gradient', maskLow: 0 }), {}), am = NP.analyze(gm);
  ok(noNaN(am) && am.tMax < NP.analyze(NP.generate(p0, {})).tMax + 1e-6, 'maska: putanja ispravna, talas nigde jači');
  const inv = NP.maskFn(Object.assign({}, p0, { maskOn: true, maskType: 'gradient', maskInvert: true }), {}, z0, 60);
  ok(inv(0, z0) > 0.99 && inv(0, 60) < 0.01, 'obrnuta maska');
}

// 9. tanji slojevi na prepustu: korak napolje po sloju ostaje kao na zadatom uglu
{
  const p = mk({ H: 60, profileMode: 'simple', dBot: 40, dTop: 160, bulge: 0, pattern: 'none', ovhThin: true, ovhThinFrom: 35, ovhThinMin: 50, base: 'own', hole: 'none' });
  const g = NP.generate(p, {}), a = NP.analyze(g), lean = Math.atan2(60, 60), k = Math.max(0.5, Math.tan(35 * Math.PI / 180) / Math.tan(lean));
  ok(g.varRise && near(a.tMin, p.layer * k, 0.01), `prepust 45°: sloj ${a.tMin.toFixed(3)} mm (${(100 * k).toFixed(0)} % sloja)`);
  const g2 = NP.generate(Object.assign({}, p, { ovhThin: false }), {});
  ok(g.loops > g2.loops * 1.3, `više krugova: ${g.loops} umesto ${Math.round(g2.loops)}`);
  ok(NP.checks(g, a, NP.headCheck(g), null).find((c) => c.id === 'thin'), 'provera prepusta');
}

// 10. kružno dno
{
  const p = mk({ H: 20, section: 'polygon', sides: 5, round: 0.1, base: 'own', hole: 'none', bottomShape: 'circle', bottomMargin: 1.5 });
  const g = NP.generate(p, {}), B = g.bottom, S = NP.makeShape(p, {}, p.bottomH, p.H);
  let rMax = 0;
  for (let j = 0; j < 720; j++) rMax = Math.max(rMax, S.base((TAU * j) / 720, p.bottomH));
  ok(B.circleR && near(B.circleR, rMax + 1.5, 1e-6), `krug Ø${(2 * B.circleR).toFixed(1)} = najširi deo zida + 2 × 1,5 mm`);
  let rr = [];
  for (let i = B.layerStart[0] + 1; i <= B.layerStart[0] + 720; i++) rr.push(Math.hypot(B.x[i] - p.cx, B.y[i] - p.cy));
  ok(Math.max(...rr) - Math.min(...rr) < 1e-6, 'spoljni krug dna je pravi krug');
  ok(g.rOut >= B.circleR, 'ploča proverava širinu kruga');
}

// 11. pravi obris STL-a: zid ide kroz podsečene zareze, dno prati isti obris
{
  const stlPath = process.argv[3] || path.join(__dirname, 'out', 'hooked.stl');
  if (fs.existsSync(stlPath)) {
    const st = NP.stlRadialGrid(NP.parseSTL(fs.readFileSync(stlPath)));
    ok(st.contour && st.contour.lenMax > 400 && st.lossFrac > 0.1, `STL: obris ${st.contour && st.contour.lenMax.toFixed(0)} mm, najdalja tačka gubi ${(100 * st.lossFrac).toFixed(0)} %`);
    const p = mk({ H: 40, section: 'stl', pattern: 'waves', nWaves: 30, amp: 0.4, base: 'own', hole: 'none' });
    const gr = NP.generate(Object.assign({}, p, { stlMode: 'radial' }), { stl: st }), gc = NP.generate(Object.assign({}, p, { stlMode: 'contour' }), { stl: st });
    ok(gc.contour && !gr.contour && gc.stlLoss === 0, 'pravi obris uključen');
    // u zarezima (ugao 30–40° u svakom zubu) obris ide dublje od najdalje tačke
    const minAt = (g) => { let m = Infinity; const r0 = Math.floor((g.x.length - g.pre) / g.n / 2); for (let j = 0; j < g.n; j++) { const i = g.pre + r0 * g.n + j, a = ((Math.atan2(g.y[i] - 128, g.x[i] - 128) * 180) / Math.PI + 360) % 60; if (a > 31 && a < 39) m = Math.min(m, radius(g, i)); } return m; };
    ok(minAt(gc) < minAt(gr) - 4, `u zarezu: obris ${minAt(gc).toFixed(1)} mm, najdalja tačka ${minAt(gr).toFixed(1)} mm`);
    const ac = NP.analyze(gc), B = gc.bottom;
    ok(noNaN(ac) && maxStep(gc, gc.pre + gc.n) < 2.5, 'obris: putanja bez skoka');
    // dno: spoljni krug dna = prvi krug zida (u okviru pola linije)
    let dMax = 0;
    for (let q = 1; q <= 720; q += 9) { const i = B.layerStart[B.layerStart.length - 1] + q; let dm = Infinity; for (let j = 0; j < gc.n; j++) dm = Math.min(dm, Math.hypot(B.x[i] - gc.x[j], B.y[i] - gc.y[j])); dMax = Math.max(dMax, dm); }
    ok(dMax < 0.6, `dno prati obris (najveće odstupanje ${dMax.toFixed(2)} mm)`);
    const gd = NP.generate(Object.assign({}, p, { stlMode: 'contour', doubleWall: true }), { stl: st });
    ok(!gd.contour, 'uz dupli zid: najdalja tačka');
    // gornja ivica iz STL-a (ravan vrh): bez spuštanja
    ok(!NP.generate(Object.assign({}, p, { rimTop: 'stl' }), { stl: st }).rim, 'ravan vrh modela: ivica ostaje ravna');
  } else console.log('(bez STL fajla za pravi obris: preskočeno)');
}

// 13. ispravke posle pregleda koda (v4.1)
{
  const rmaxP = (g) => { let m = 0; for (let i = 0; i < g.x.length; i++) m = Math.max(m, radius(g, i)); return m; };
  // radijalna mreža: najširi deo uključuje pomeraj napolje, pa provera ploče vidi stvarnu širinu
  for (const o of [{ radAmp: 1.2 }, { radAmp: 2.5, radOut: true }]) {
    const g = NP.generate(mk(Object.assign({ pattern: 'radial' }, o)), {});
    ok(near(g.rOut, rmaxP(g) + g.p.lineW / 2, 1e-6), `radijalna ${JSON.stringify(o)}: najširi deo Ø${(2 * g.rOut).toFixed(1)} = najdalja tačka + pola linije`);
  }
  {
    const p = mk({ pattern: 'radial', radAmp: 2.5, radOut: true, dBot: 241, dTop: 241, H: 20 }), g = NP.generate(p, {}), a = NP.analyze(g);
    ok(NP.checks(g, a, NP.headCheck(g), null).find((c) => c.id === 'bed').level === 'err', 'radijalna Ø241 + 2 × 2,5 mm napolje: ploča prijavi da ne staje');
  }
  // maska ne dira kalibraciju ni otvorene načine; pomeren talas samo uz razmaknute zidove
  {
    const sameZ = (a, b) => { if (a.z.length !== b.z.length) return false; for (let i = 0; i < a.z.length; i++) if (a.z[i] !== b.z[i]) return false; return true; };
    ok(sameZ(NP.generate(mk({ pattern: 'calib', H: 40 }), {}), NP.generate(mk({ pattern: 'calib', H: 40, maskOn: true, maskType: 'gradient' }), {})), 'kalibracija: maska talasa nema uticaja');
    ok(NP.maskFn(mk({ pattern: 'calib', maskOn: true }), {}, 0, 40) === null && NP.maskFn(mk({ pattern: 'mesh', maskOn: true }), {}, 0, 40) === null && NP.maskFn(mk({ pattern: 'waves', maskOn: true }), {}, 0, 40) !== null, 'maska postoji samo za šare kod kojih se vidi');
    const b = { H: 30, pattern: 'waves', nWaves: 12, amp: 0.6, doubleWall: true, dwSpace: 0 };
    ok(sameZ(NP.generate(mk(Object.assign({ dwPhase: 0 }, b)), {}), NP.generate(mk(Object.assign({ dwPhase: 50 }, b)), {})), 'spojeni dupli zid: pomeraj talasa unutrašnjeg zida nema uticaja');
    const gm = NP.generate(mk({ pattern: 'waves', maskOn: true, maskType: 'image' }), {}), am = NP.analyze(gm);
    ok(NP.checks(gm, am, NP.headCheck(gm), null).find((c) => c.id === 'mask' && c.level === 'warn'), 'maska iz slike bez slike: upozorenje');
    const gr = NP.generate(mk({ pattern: 'waves', rimTop: 'stl' }), {}), ar = NP.analyze(gr);
    ok(NP.checks(gr, ar, NP.headCheck(gr), null).find((c) => c.id === 'rim' && c.level === 'warn'), 'ivica iz STL-a bez STL-a: upozorenje');
  }
  // kapi: prva kap svakog stuba je tik iznad zida; pun zid ne prelazi visinu
  {
    const g = NP.generate(mk({ pattern: 'blobs' }), {}), B = g.mesh, seen = new Set(), gaps = [];
    for (let i = 1; i < g.x.length - 1; i++) if (g.drop[i + 1] > 0) {
      const key = Math.round(Math.atan2(g.y[i] - g.p.cy, g.x[i] - g.p.cx) * 1000);
      if (seen.has(key)) continue;
      seen.add(key); gaps.push(g.z[i] - g.z[g.prev[i]]);
    }
    ok(gaps.length >= B.nb - 1 && Math.max(...gaps) <= B.blobH - B.rise + 1e-6, `prva kap stuba ${Math.min(...gaps).toFixed(2)}–${Math.max(...gaps).toFixed(2)} mm iznad zida (u stubu ${(B.blobH - B.rise).toFixed(2)})`);
    const a = NP.analyze(g);
    ok(noNaN(a) && a.nBlobs === B.nodes, 'kapi: putanja ispravna posle izmene prve kapi');
    const gs = NP.generate(mk({ pattern: 'blobs', H: 20, meshSolid: 30 }), {}), as = NP.analyze(gs);
    ok(as.zMax <= 20 + 1e-6 && as.nBlobs >= gs.mesh.nb, `pun zid 30 mm uz visinu 20 mm: ${as.zMax.toFixed(2)} mm, ${as.nBlobs} kapi`);
  }
  // redovi mreže: svi redovi imaju zadatu visinu talasa, i kad je ulaz talasa kratak; glava prolazi i sa 24 okca
  for (const [Lr, rampIn] of [[2, 4], [3, 4], [4, 4], [3, 12]]) {
    const p = mk({ H: 60, pattern: 'mesh', meshLayers: Lr, nWaves: 16, meshPitch: 2, rampIn }), g = NP.generate(p, {}), m = g.mesh, n = g.n, per = 2 * m.k * Lr;
    let lo = Infinity, hi = -Infinity, rows = 0;
    for (let r = 0; r < Math.floor((g.x.length - g.pre) / n); r += Lr) {
      const a = g.pre + r * n + Math.floor(n * 0.4);
      if (g.me[a] < 0.999 || a + 2 * per >= g.x.length) continue;
      let l2 = Infinity, h2 = -Infinity;
      for (let i = a; i < a + per; i++) { let s = 0; for (let q = -per / 2; q < per / 2; q++) s += g.z[i + q]; const d = g.z[i] - s / per; if (d < l2) l2 = d; if (d > h2) h2 = d; }
      rows++; lo = Math.min(lo, h2 - l2); hi = Math.max(hi, h2 - l2);
    }
    ok(rows >= 8 && near(lo, 2 * m.A, 0.03) && near(hi, 2 * m.A, 0.03), `redovi ${Lr}, ulaz ${rampIn} mm: visina talasa ${lo.toFixed(2)}–${hi.toFixed(2)} mm u ${rows} redova (zadato ${(2 * m.A).toFixed(2)})`);
  }
  for (const Lr of [2, 3]) {
    const g = NP.generate(mk({ H: 40, pattern: 'mesh', meshLayers: Lr, nWaves: 24, meshPitch: 2, dBot: 120, dTop: 120 }), {}), a = NP.analyze(g);
    ok(NP.headCheck(g).worstEx <= 0 && a.maxSlope < 30, `redovi ${Lr}, 24 okca: bez sudara glave, nagib ${a.maxSlope.toFixed(0)}°`);
  }
  // spora zona: zadati deo niti
  {
    const g = NP.generate(mk({ H: 40, pattern: 'mesh', nWaves: 12, meshSlow: 30, dBot: 120, dTop: 120 }), {});
    let z = 0, all = 0;
    for (let i = g.pre; i < g.x.length; i++) if (g.me[i] > 0.999) { all++; if (g.mw[i]) z++; }
    ok(near(z / all, 0.3, 0.1), `spora zona 30 %: sporo ide ${((100 * z) / all).toFixed(0)} % niti`);
  }
  // više od 60 talasa: bar 8 tačaka po talasu; do 60 kao pre
  {
    const g120 = NP.generate(mk({ pattern: 'waves', nWaves: 120, amp: 0.3 }), {}), g60 = NP.generate(mk({ pattern: 'waves', nWaves: 60, amp: 0.3 }), {});
    const g18 = NP.generate(mk({ pattern: 'waves', nWaves: 18, amp: 0.3 }), {});
    ok(g120.n >= 960 && g60.n === g18.n, `120 talasa: ${g120.n} tačaka po krugu; 60 talasa kao i 18: ${g60.n}`);
  }
  // kružno dno je spoljna mera dna; poređenje verzija vidi nove opcije
  {
    const p = mk({ H: 60, section: 'polygon', sides: 5, base: 'own', hole: 'none', bottomShape: 'circle', bottomMargin: 3 }), g = NP.generate(p, {});
    ok(near(NP.bottomOuter(p, {}), g.bottom.circleR + p.lineW / 2, 1e-6), `prelaz na postolje meri krug dna Ø${(2 * NP.bottomOuter(p, {})).toFixed(1)}`);
    const a0 = Object.assign({}, NP.DEFAULTS, { H: 150 }), b0 = Object.assign({}, a0, { rimTop: 'slant', rimTopAmp: 20, stripes: true, base: 'own', bottomShape: 'circle', maskOn: true, ovhThin: true });
    const labels = NP.diffVersions(a0, {}, b0, {}).rows.map((r) => r.label);
    ok(['Oblik gornje ivice', 'Pruge debljine', 'Drugi talas i maska', 'Tanji slojevi na prepustu', 'Oblik dna'].every((l) => labels.includes(l)), 'poređenje verzija: rub, pruge, maska, prepust i oblik dna');
    const rb = NP.diffVersions(Object.assign({}, a0, { pattern: 'blobs' }), {}, Object.assign({}, a0, { pattern: 'blobs', blobPattern: 'diamonds' }), {}).rows;
    ok(rb.find((r) => r.label === 'Kapi u stubovima' && /dijamanti/.test(r.b)), 'poređenje verzija: raspored kapi');
    ok(NP.diffVersions(a0, {}, Object.assign({}, a0, { pattern: 'radial' }), {}).rows.find((r) => r.label === 'Šara' && r.b === 'radijalna mreža'), 'poređenje verzija: naziv šare');
  }
  // pravi obris: prvi sloj (prsten, uzorak) ide po obrisu; dodaci koji menjaju poluprečnik se prijave; uvrnut model
  const stlPath = process.argv[3] || path.join(__dirname, 'out', 'hooked.stl'), twPath = process.argv[4] || path.join(__dirname, 'out', 'hooked_twist.stl');
  if (fs.existsSync(stlPath)) {
    const st = NP.stlRadialGrid(NP.parseSTL(fs.readFileSync(stlPath)));
    for (const extra of [{ base: 'ring' }, { base: 'ring', sample: true, sampleZ: 20, sampleH: 20 }]) {
      const g = NP.generate(mk(Object.assign({ H: 60, section: 'stl', stlMode: 'contour', pattern: 'none' }, extra)), { stl: st });
      let far = 0;
      for (let j = 0; j < g.n; j += 2) { const i = g.pre + j; let dm = Infinity; for (let k = 0; k < g.pre; k++) dm = Math.min(dm, Math.hypot(g.x[i] - g.x[k], g.y[i] - g.y[k])); if (dm > 0.5) far++; }
      ok(g.contour && g.pre > 0 && far === 0, `pravi obris, ${extra.sample ? 'uzorak' : 'samo prsten'}: zid leži na prvom sloju`);
    }
    const mW = 64, mask = { key: NP.textKey(mk({ text: 'LAMBA' })), w: mW, h: 16, data: new Uint8Array(mW * 16).fill(255) };
    const pT = mk({ H: 60, section: 'stl', stlMode: 'contour', pattern: 'none', text: 'LAMBA', ribDepth: 2, rim: 'inset' });
    mask.key = NP.textKey(pT);
    const gT = NP.generate(pT, { stl: st, mask }), aT = NP.analyze(gT), cT = NP.checks(gT, aT, NP.headCheck(gT), null), cS = cT.find((c) => c.id === 'stlC');
    ok(!gT.textActive && cS && cS.level === 'warn' && /tekst/.test(cS.detail) && /rebra/.test(cS.detail) && /uvučen rub/.test(cS.detail), 'pravi obris: tekst, rebra i uvučen rub se prijave kao neprimenjeni');
    ok(!cT.some((c) => c.id === 'relief' || c.id === 'text'), 'pravi obris: nema provere reljefa ni „Pripremam slova"');
  }
  if (fs.existsSync(twPath)) {
    const st = NP.stlRadialGrid(NP.parseSTL(fs.readFileSync(twPath))), C = st.contour, CM = C.M;
    let jump = 0;
    for (let l = 0; l + 1 < C.nz; l++) jump = Math.max(jump, Math.hypot(C.data[l * CM * 2] - C.data[(l + 1) * CM * 2], C.data[l * CM * 2 + 1] - C.data[(l + 1) * CM * 2 + 1]));
    ok(jump < 1.5, `uvrnut model: početak obrisa se između nivoa pomera najviše ${jump.toFixed(2)} mm`);
    const g = NP.generate(mk({ H: 60, section: 'stl', stlMode: 'contour', pattern: 'none', base: 'own', hole: 'none' }), { stl: st }), a = NP.analyze(g);
    let offMax = 0, stepMax = 0;
    for (let i = g.pre + g.n; i < g.x.length; i += 5) {
      const l = clampI(Math.round((g.z[i] / 60) * (C.nz - 1)), 0, C.nz - 1), b = l * CM * 2;
      let dm = Infinity;
      for (let k = 0; k < CM; k++) dm = Math.min(dm, Math.hypot(g.x[i] - g.p.cx - C.data[b + 2 * k], g.y[i] - g.p.cy - C.data[b + 2 * k + 1]));
      offMax = Math.max(offMax, dm);
      const pv = g.prev[i]; if (pv >= 0) stepMax = Math.max(stepMax, Math.hypot(g.x[i] - g.x[pv], g.y[i] - g.y[pv]));
    }
    ok(offMax < 1 && stepMax < 1, `uvrnut model: zid do ${offMax.toFixed(2)} mm od obrisa, pomak sloj na sloj do ${stepMax.toFixed(2)} mm`);
    const ch = NP.checks(g, a, NP.headCheck(g), null), ov = ch.find((c) => c.id === 'ovh');
    ok(ov && ov.level !== 'err' && !ch.some((c) => c.level === 'err'), `uvrnut model: nagib zida ${ov && ov.detail}, bez grešaka u proverama`);
  } else console.log('(bez uvrnutog STL fajla: preskočeno)');
}

// 12. izvoz sa P2S šablonom: kapi, radijalna mreža, redovi, pruge, kos rub i dupli zid prolaze simulaciju bez udara
(async () => {
  const fx = process.argv[2] || path.join(__dirname, 'p2s_fixture.gcode.3mf');
  if (fs.existsSync(fx)) {
    const tf = await NP.openTemplate(new Uint8Array(fs.readFileSync(fx)), path.basename(fx));
    const sc = NP.scanBytes(tf.gbytes), fi = NP.filamentIndex(sc.hdr, tf.sliceInfo), mc = NP.machineFromConfig(sc.cfg, fi), cool = NP.coolingFromFilament(mc.filament);
    const T = { tf, sc, plans: { ring: NP.planTemplate(sc, { mode: 'ring', sliceInfo: tf.sliceInfo }), bottom: NP.planTemplate(sc, { mode: 'bottom', keepLayers: 7, sliceInfo: tf.sliceInfo }) } };
    const base = Object.assign({}, NP.DEFAULTS, mc, cool, { H: 36, dBot: 110, dTop: 110, bulge: 4, base: 'own', layer: 0.24, firstH: 0.2, bottomH: 1.64, clearMeasured: true });
    delete base.filament; delete base.spiral; delete base.relE;
    const cases = [['kapi', { pattern: 'blobs' }], ['kapi dijamanti', { pattern: 'blobs', blobPattern: 'diamonds' }], ['radijalna', { pattern: 'radial', nWaves: 36 }],
      ['ljuske', { pattern: 'radial', nWaves: 30, radLayers: 3, radShape: 'round', radOut: true }], ['redovi', { pattern: 'mesh', meshLayers: 2, nWaves: 20 }],
      ['toranj', { pattern: 'mesh', meshOver: 0.4, meshOverCal: true, nWaves: 20, meshSlow: 25 }], ['pruge', { stripes: true, stripeW: 0.75 }],
      ['kos rub', { pattern: 'none', rimTop: 'saddle', rimTopAmp: 6 }], ['moare', { doubleWall: true, dwSpace: 3, dwPhase: 50, amp: 0.5 }], ['kružno dno', { bottomShape: 'circle', section: 'polygon', sides: 6 }]];
    for (const [name, o] of cases) {
      const r = await NP.exportJob(T, Object.assign({}, base, o), {}, {});
      ok(r.ok && r.sim.stats.headHits === 0 && r.bytes && r.bytes.length > 10000, `izvoz ${name}: ${r.ok ? 'u redu' : r.reasons.join(' | ')}`);
    }
  } else console.log('(bez šablona: izvoz preskočen)');
  console.log(fails ? `NE PROLAZI ${fails} od ${n}` : `SVI TESTOVI PROŠLI (${n})`);
  process.exit(fails ? 1 : 0);
})();
