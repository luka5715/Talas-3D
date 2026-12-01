/* Talas core v4 — non-planar vase putanja, provere, G-code, Bambu .gcode.3mf, STL i 3MF geometrija.
   Bez zavisnosti; isti kod radi u glavnoj niti i u Web Workeru. Šabloni se čitaju kao bajtovi (i 120 MB). */
(function (root) {
'use strict';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const fmt = (v, d) => (isFinite(v) ? Number(v).toFixed(d) : '–');
const hmShort = (sec) => { const m = Math.round(sec / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };

const DEFAULTS0 = {
  // oblik
  H: 160, profileMode: 'simple', dBot: 140, dTop: 140, bulge: 12, profile: [[0, 140], [0.5, 164], [1, 140]],
  section: 'circle', sides: 6, round: 0.3, lobes: 8, lobeDepth: 0.06, secTwist: 0, stlScale: 1,
  // šara
  pattern: 'waves', wave: 'sine', nWaves: 18, amp: 0.8, twist: 0.5, bandH: 24, rampIn: 8, rampOut: 0,
  noiseScale: 30, noiseSeed: 7, noiseDetail: 3, calibBands: 6, calibStart: 0.25, calibStep: 0.25,
  // otvorena mreža: visina reda (uspon po krugu), dodir u čvoru, nit, brzina niti, pun zid pri dnu; kapi u čvorovima
  meshPitch: 2, meshNode: 0.35, meshStrand: 0.5, meshV: 12, meshSolid: 3, drops: false, dropVol: 1.5, dropThin: 55,
  // mreža: ventilator, spora zona oko čvorova i vrhova, više materijala u čvoru, nadvišenje vrha (i toranj za njega), redovi od više slojeva
  meshFan: 100, meshSlow: 0, meshNodeV: 6, meshNodeFlow: 100, meshOver: 0, meshOverCal: false, meshLayers: 1,
  // kapi u stubovima: razmak, uspon po krugu, trajanje kapi, stalan protok, podizanje tokom kapi, skok, ventilator, raspored stubova, linije na vrhu
  blobSpacing: 3.5, blobH: 1, blobTime: 0.8, blobFlow: 3, blobRise: 0.6, blobHopV: 120, blobFan: 100, blobPattern: 'straight', blobAmp: 3, blobPeriod: 24, blobDrift: 0.3, blobTop: 2,
  // radijalna mreža (talas napolje i unutra) i ljuske (više slojeva po redu)
  radAmp: 1.2, radOut: false, radLayers: 1, radShape: 'full', radV: 12, radFan: 80,
  // drugi talas i maska talasa (šum, ćelije, pruge, prelaz, tačka ili slika)
  wave2On: false, wave2N: 7, wave2Mix: 40,
  maskOn: false, maskType: 'noise', maskScale: 30, maskSeed: 3, maskLow: 0, maskInvert: false, maskCount: 6, maskAngle: 0, maskZ: 80, maskR: 30,
  // reljef
  text: '', textFont: 'sans', textSize: 16, textZ: 60, textAngle: -90, textDepth: 0.6,
  tex: 'none', texDepth: 0.6, texRepU: 6, texRepV: 4,
  // zid i dno
  base: 'bottom', z0: 1.6, keepLayers: 0, stack: false, doubleWall: false, dwZone: 0,
  bottomH: 1.6, hole: 'bayonet', holeD: 55.8, notchD: 62, notches: 3, notchW: 26, bayClear: 0,
  // uzorak dela abažura
  sample: false, sampleZ: 60, sampleH: 25,
  // presek po visini: [u, vrsta, a, b, ugao°]; vrsta 0 krug, 1 oval (a = odnos), 2 poligon (a = strane, b = zaobljenje), 3 latice (a = broj, b = dubina)
  secKeys: [[0, 0, 1, 0, 0], [0.5, 1, 0.9, 0, 0], [1, 3, 3, 0.06, 0]],
  // radijalna rebra: velika i fina, dubina u mm (+ napolje, − udubljenja), kriva dubine po visini
  ribN: 6, ribDepth: 0, ribShape: 'soft', ribTwist: 0, ribCurve: [[0, 1], [1, 1]],
  fineN: 60, fineDepth: 0, fineShape: 'sharp', fineCurve: [[0, 1], [1, 0]],
  waveCurveOn: false, waveCurve: [[0, 1], [1, 1]],
  // gornji rub: talas, ravan ili blago uvučen; prelaz na postolje
  rim: 'wave', rimH: 8, rimIn: 4, joinStyle: 'flush', joinGap: 1.5,
  // oblik gornje ivice: ravna, kos rez, sedlo, talasi ili iz STL modela; slojevi se postepeno naginju u zoni pri vrhu
  rimTop: 'flat', rimTopAmp: 10, rimTopN: 3, rimTopAngle: 0, rimTopZone: 0,
  // STL: najdalja tačka po uglu ili pravi obris svakog preseka (nabori)
  stlMode: 'radial',
  // dno: prati zid ili kružno, malo šire od zida
  bottomShape: 'wall', bottomMargin: 1,
  // dupli zid sa razmakom (0 = spojeni zidovi) i pomerenim talasom unutrašnjeg zida
  dwSpace: 0, dwPhase: 0,
  // pruge debljine: naizmenično uža i šira linija (u providnom filamentu svetlije i tamnije pruge)
  stripes: false, stripeW: 0.9, stripeA: 3, stripeB: 3, stripeV: 25, stripeSpiral: 0, stripeTrans: 0.3, stripeAlign: 'out',
  // tanji slojevi gde zid jako leži (prepust)
  ovhThin: false, ovhThinFrom: 35, ovhThinMin: 60,
  // sklop: grlo, sijalica, naleganje na postolje, zaključan spoj
  // rolna za ovaj model (podešavanja su u biblioteci rolni i u projektu)
  filId: '', filName: '',
  holder: 'aling', holderTop: 25, bulb: 'A60', bulbD: 60, bulbL: 108, bulbMargin: 0, seatAuto: true, seatZ: 0, jointName: '', jointLock: false,
  // štampa
  layer: 0.28, lineW: 0.5, firstH: 0.2, vxy: 80, firstV: 30, cx: 128, cy: 128, seg: 0.8,
  // hlađenje i temperatura posle prvog sloja (iz aktivnog filamenta kad se učita šablon)
  fanOff: 1, fanMin: 100, fanMax: 100, fanCoolTime: 100, fanRamp: 0, fanAuto: true, fanWall: 100,
  ovhOn: true, ovhFan: 100, ovhThr: 50, slowOn: true, minLayerTime: 8, minSpeed: 20, temp2: 0, bed2: 0,
  // štampač (P2S; vrednosti iz šablona ih zamenjuju)
  bedW: 256, bedD: 256, bedMargin: 5, maxH: 250, vzMax: 20, flowMax: 12, nozzle: 0.4, filD: 1.75, density: 1.24,
  accel: 2000, accelZ: 500, jerkXY: 9, jerkZ: 3, travelV: 500,
  // glava: dizna (konus), blok, ventilator
  clearance: 2.5, clearMeasured: false, margin: 0.4, noseR: 3, coneAngle: 40, blockR: 10, ductH: 5, headR: 25, slopeMax: 20,
};
// v4.2, sekcija „Non-planar": sve je podrazumevano isključeno, pa stari dizajni daju istu putanju
const DEFAULTS = Object.freeze(Object.assign(DEFAULTS0, {
  seamAngle: 0, wavePeakZone: 0, wavePeakV: 20, waveValleyZone: 0, waveValleyV: 20,
  maskAmp: true, maskLine: 0, mask2Type: 'off', mask2Blend: 'mul', mask2Op: 100, mask2Scale: 30, mask2Seed: 5, mask2Count: 6, mask2Angle: 0,
  blobAccel: 0,
  radShift: 50, radTwist: 0, radTwistMode: 'straight', radTwistH: 20, radRandom: 0, radSeed: 1, radBulge: 0, radWeaveMask: false, radFlow: 0, radFlowSize: 40,
  radScalePat: 'all', radScaleSize: 4, radScaleInv: false, radPlain: 0, radSink: 0,
  curlW: 3, curlLen: 4, curlV: 25, curlFan: 100, curlShift: 50, curlIn: false,
  ribLayers: 14, ribGrow: 8, ribV: 12, ribFan: 100,
  meshRow: 'wave', clawFoot: 15, clawTop: 15, clawSkew: 20, clawArcFlow: 100, clawDropFlow: 100,
  roofOn: false, roofIncline: 8, roofSpacing: 85, roofFlow: 105, roofV: 20, roofMinV: 8, roofFan: 100, roofHole: 4, roofShoulder: 4, roofStitch: 0.3, roofStitchN: 24,
  ovhFlat: false, wavyBase: false, wavyFlat: 60, dwOuter: 'same',
  openWall: false, slotAngle: 180, slotWidth: 20, slotBlobs: false, slotBlobVol: 1.5,
  purgeStart: false,
  solid: false, solidPerims: 2, solidInfill: 15, solidTop: 4, solidV: 60, solidSkinV: 25,
}));
const withDefaults = (p) => Object.assign({}, DEFAULTS, p || {});
const slojeva = (n) => { const d = n % 10, dd = n % 100; return d === 1 && dd !== 11 ? 'sloj' : d >= 2 && d <= 4 && (dd < 12 || dd > 14) ? 'sloja' : 'slojeva'; };

function rng(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------------- profil i presek ---------------- */

function radiusAt(p, z) {
  const u = clamp(z / p.H, 0, 1);
  return p.dBot / 2 + (p.dTop / 2 - p.dBot / 2) * u + p.bulge * Math.sin(Math.PI * u) - p.lineW / 2;
}
function monotone(pts) {
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), n = xs.length;
  if (n === 1) return () => ys[0];
  const d = new Array(n - 1), m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / Math.max(1e-9, xs[i + 1] - xs[i]);
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
    const hh = xs[hi] - xs[lo], t = (x - xs[lo]) / hh, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * hh * m[lo] + (-2 * t3 + 3 * t2) * ys[hi] + (t3 - t2) * hh * m[hi];
  };
}
function cleanProfile(pr) {
  const pts = (Array.isArray(pr) ? pr : []).filter((q) => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]))
    .map((q) => [clamp(+q[0], 0, 1), clamp(+q[1], 5, 400)]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const q of pts) if (!out.length || q[0] - out[out.length - 1][0] > 1e-4) out.push(q);
  return out.length >= 2 ? out : [[0, 140], [1, 140]];
}
function profileFn(p) {
  if (p.profileMode === 'curve') {
    const f = monotone(cleanProfile(p.profile));
    return (z) => f(clamp(z / p.H, 0, 1)) / 2 - p.lineW / 2;
  }
  return (z) => radiusAt(p, z);
}
// kriva množioca po visini (0–1 visine → 0–1.5), za dubinu rebara i amplitudu talasa
function cleanCurve(pr) {
  const pts = (Array.isArray(pr) ? pr : []).filter((q) => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1]))
    .map((q) => [clamp(+q[0], 0, 1), clamp(+q[1], 0, 1.5)]).sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const q of pts) if (!out.length || q[0] - out[out.length - 1][0] > 1e-4) out.push(q);
  if (!out.length) return [[0, 1], [1, 1]];
  if (out[0][0] > 0) out.unshift([0, out[0][1]]);
  if (out[out.length - 1][0] < 1) out.push([1, out[out.length - 1][1]]);
  return out;
}
const CURVES = new WeakMap();
function curveOf(p, key) {
  let m = CURVES.get(p);
  if (!m) { m = {}; CURVES.set(p, m); }
  const c = m[key];
  if (c && c.ref === p[key]) return c.f;
  const f = monotone(cleanCurve(p[key])), g = (u) => clamp(f(clamp(u, 0, 1)), 0, 1.5);
  m[key] = { ref: p[key], f: g };
  return g;
}
// jedan presek odozgo: množilac poluprečnika u pravcu t (rad), 1 = profil
function secOne(k, t) {
  t -= (k[4] || 0) * DEG;
  switch (k[1]) {
    case 1: { const q = clamp(k[2], 0.3, 1), c = Math.cos(t), s = Math.sin(t); return q / Math.sqrt(q * q * c * c + s * s); }
    case 2: {
      const n = Math.max(3, Math.round(k[2])), rnd = clamp(k[3], 0, 1), seg = TAU / n;
      const a = ((t % seg) + seg) % seg;
      return (1 - rnd) * (Math.cos(Math.PI / n) / Math.cos(a - Math.PI / n)) + rnd;
    }
    case 3: return 1 + clamp(k[3], 0, 0.4) * Math.cos(Math.max(1, Math.round(k[2])) * t);
    default: return 1;
  }
}
function cleanKeys(keys) {
  const ks = (Array.isArray(keys) ? keys : []).filter((k) => Array.isArray(k) && k.length >= 2 && isFinite(k[0]))
    .map((k) => [clamp(+k[0], 0, 1), clamp(Math.round(+k[1] || 0), 0, 3), +k[2] || 0, +k[3] || 0, +k[4] || 0]).sort((a, b) => a[0] - b[0]);
  return ks.length ? ks : [[0, 0, 1, 0, 0]];
}
// presek koji se menja po visini: ključni preseci se glatko pretapaju
function sectionFn(p) {
  if (p.section !== 'blend') return (th, z) => sectionFactor(p, th, z);
  const keys = cleanKeys(p.secKeys), H = Math.max(1, p.H), tw = p.secTwist * DEG;
  return (th, z) => {
    const t = th - tw * z, u = clamp(z / H, 0, 1);
    if (u <= keys[0][0]) return secOne(keys[0], t);
    for (let i = 0; i + 1 < keys.length; i++) if (u <= keys[i + 1][0]) {
      const f = smooth((u - keys[i][0]) / Math.max(1e-6, keys[i + 1][0] - keys[i][0]));
      return (1 - f) * secOne(keys[i], t) + f * secOne(keys[i + 1], t);
    }
    return secOne(keys[keys.length - 1], t);
  };
}
// radijalna rebra: oblik (1 u sredini rebra, 0 u žlebu) i zbir velikih i finih, u mm
function ribShape(kind, phi) {
  if (kind === 'sharp') return Math.abs(Math.cos(phi / 2));
  if (kind === 'tri') { const a = ((((phi + Math.PI) % TAU) + TAU) % TAU) - Math.PI; return 1 - Math.abs(a) / Math.PI; }
  return 0.5 + 0.5 * Math.cos(phi);
}
function ribsFn(p) {
  const big = p.ribDepth && p.ribN >= 1, fine = p.fineDepth && p.fineN >= 1;
  if (!big && !fine) return null;
  const rc = big ? curveOf(p, 'ribCurve') : null, fc = fine ? curveOf(p, 'fineCurve') : null, H = Math.max(1, p.H), tw = p.ribTwist * DEG;
  const nB = Math.max(1, Math.round(p.ribN)), nF = Math.max(1, Math.round(p.fineN));
  return (th, z) => {
    const u = z / H;
    let r = 0;
    if (big) r += p.ribDepth * rc(u) * ribShape(p.ribShape, nB * (th - tw * z));
    if (fine) r += p.fineDepth * fc(u) * ribShape(p.fineShape, nF * (th - tw * z));
    return r;
  };
}
function sectionFactor(p, th, z) {
  const rot = p.secTwist * DEG * z;
  if (p.section === 'polygon') {
    const n = Math.max(3, Math.round(p.sides)), seg = TAU / n;
    let a = (th - rot) % seg;
    if (a < 0) a += seg;
    return (1 - p.round) * (Math.cos(Math.PI / n) / Math.cos(a - Math.PI / n)) + p.round;
  }
  if (p.section === 'flower') return 1 + p.lobeDepth * Math.cos(Math.round(p.lobes) * (th - rot));
  return 1;
}
function stlR(s, th, zz) {
  const fz = clamp(zz / s.H, 0, 1) * (s.nz - 1), l = Math.min(s.nz - 2, Math.floor(fz)), wz = fz - l;
  const fb = ((((th / TAU) % 1) + 1) % 1) * s.nb, b = Math.floor(fb) % s.nb, b2 = (b + 1) % s.nb, wb = fb - Math.floor(fb);
  const g = s.grid, nb = s.nb;
  const r0 = g[l * nb + b] * (1 - wb) + g[l * nb + b2] * wb, r1 = g[(l + 1) * nb + b] * (1 - wb) + g[(l + 1) * nb + b2] * wb;
  return r0 * (1 - wz) + r1 * wz;
}
function sampleWrap(img, u, v) {
  const W = img.w, Hh = img.h, d = img.data;
  const fx = ((((u % 1) + 1) % 1) * W) - 0.5, fy = ((((v % 1) + 1) % 1) * Hh) - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), wx = fx - x0, wy = fy - y0;
  const X = (q) => ((q % W) + W) % W, Y = (q) => ((q % Hh) + Hh) % Hh;
  const a = d[Y(y0) * W + X(x0)], b = d[Y(y0) * W + X(x0 + 1)], c = d[Y(y0 + 1) * W + X(x0)], e = d[Y(y0 + 1) * W + X(x0 + 1)];
  return (a * (1 - wx) + b * wx) * (1 - wy) + (c * (1 - wx) + e * wx) * wy;
}
function sampleClamp(img, u, v) {
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
  const W = img.w, d = img.data, fx = u * (W - 1), fy = v * (img.h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(img.h - 1, y0 + 1), wx = fx - x0, wy = fy - y0;
  return (d[y0 * W + x0] * (1 - wx) + d[y0 * W + x1] * wx) * (1 - wy) + (d[y1 * W + x0] * (1 - wx) + d[y1 * W + x1] * wx) * wy;
}
const textKey = (p) => `${p.text}|${p.textFont}|${p.textSize}`;

/* ---------------- šare ---------------- */

function waveFn(kind, u) {
  if (kind === 'saw') { let q = (u - Math.PI / 2) / TAU; q -= Math.floor(q); return q < 0.2 ? 1 - 10 * q : -1 + 2.5 * (q - 0.2); }
  if (kind === 'asym') return Math.sin(u + 0.55 * Math.cos(u));
  const s = Math.sin(u);
  if (kind === 'square') return clamp(5 * (2 / Math.PI) * Math.asin(clamp(s, -1, 1)), -1, 1);
  if (kind === 'sine') return s;
  const tri = (2 / Math.PI) * Math.asin(clamp(s, -1, 1));
  return kind === 'triangle' ? tri : clamp(1.5 * tri, -1, 1);
}
// Otvorena mreža: red dodiruje prethodni samo u čvorovima. Po krugu ide nWaves + ½ talasa, pa je svaki sledeći red pomeren
// za pola talasa: doline sedaju na vrhove prethodnog reda (čvor), a između su okca. A = (visina reda − dodir) / 2.
function meshInfo(p) {
  if (p.pattern === 'curls') {
    // kovrdže: linija pravi petlje u ravni sloja; slojevi su ravni
    const w = p.lineW, h = clamp(p.layer, 0.04, 1);
    return { kind: 'curls', node: 0, pitch: h, A: clamp(p.curlW, 0.4, 20) / 2, cells: 2, d: w, aS: 2 * w * h, aStrand: 2 * w * h, v: clamp(p.curlV, 1, 200), solid: Math.max(0, p.meshSolid), drop: 0, layers: 1 };
  }
  if (p.pattern === 'ribs') {
    const w = p.lineW, h = clamp(p.layer, 0.04, 1), aS = (Math.PI / 4) * w * w;
    return { kind: 'ribs', node: h, pitch: h, A: clamp(p.amp, 0, 5), cells: Math.max(2, Math.round(p.nWaves)), d: w, aS, aStrand: aS, v: clamp(p.ribV, 1, 200), solid: Math.max(0, p.meshSolid), drop: 0,
      layers: clamp(Math.round(p.ribLayers), 3, 60), grow: clamp(Math.round(p.ribGrow), 1, 30) };
  }
  if (p.pattern === 'radial') {
    // radijalna mreža: slojevi su ravni, a linija ide napolje i unutra; susedni krugovi se seku u čvorovima
    const w = p.lineW, h = clamp(p.layer, 0.04, 1);
    return { kind: 'radial', node: 0, pitch: h, A: clamp(p.radAmp, 0, 10), cells: Math.max(2, Math.round(p.nWaves)), d: w, aS: 2 * w * h, aStrand: 2 * w * h, v: clamp(p.radV, 1, 200),
      solid: Math.max(0, p.meshSolid), drop: 0, layers: clamp(Math.round(p.radLayers), 1, 12) };
  }
  const node = clamp(p.meshNode, 0.05, 3), pitch = Math.max(node + 0.1, clamp(p.meshPitch, 0.3, 10)), d = clamp(p.meshStrand, 0.2, 2);
  const aS = (Math.PI / 4) * d * d, thin = p.drops ? clamp(p.dropThin, 10, 100) / 100 : 1;
  return { kind: 'mesh', node, pitch, A: (pitch - node) / 2, cells: Math.max(2, Math.round(p.nWaves)), d, aS, aStrand: aS * thin, v: clamp(p.meshV, 1, 200), solid: Math.max(0, p.meshSolid),
    drop: p.drops ? clamp(p.dropVol, 0.05, 20) : 0, layers: clamp(Math.round(p.meshLayers), 1, 6),
    slow: clamp(p.meshSlow, 0, 100) / 100, nodeV: clamp(p.meshNodeV, 1, 200), nodeFlow: clamp(p.meshNodeFlow, 50, 300) / 100, over: clamp(p.meshOver, 0, 3), overCal: !!p.meshOverCal };
}
// kapi u stubovima: stalan protok, kap dok dizna stoji (i polako se diže), tanka nit dok brzo skače do sledećeg stuba
function blobInfo(p, perMax) {
  const flow = clamp(p.blobFlow, 0.5, 30), time = clamp(p.blobTime, 0.05, 10), vol = flow * time, d = Math.cbrt((6 * vol) / Math.PI);
  let nb = Math.max(3, Math.round(perMax / clamp(p.blobSpacing, 0.5, 50)));
  if ((p.blobPattern === 'diamonds' || p.blobPattern === 'drops') && nb % 2) nb++;
  return { kind: 'blobs', flow, time, vol, d, nb, spacing: perMax / nb, blobH: clamp(p.blobH, 0.1, 5), rise: clamp(p.blobRise, 0, 5), hopV: clamp(p.blobHopV, 5, 500),
    top: clamp(Math.round(p.blobTop), 0, 10), solid: Math.max(0, p.meshSolid), thread: flow / clamp(p.blobHopV, 5, 500), accel: p.blobAccel > 0 ? clamp(p.blobAccel, 100, 30000) : 0 };
}
const openPattern = (p) => p.pattern === 'mesh' || p.pattern === 'radial' || p.pattern === 'blobs' || p.pattern === 'curls' || p.pattern === 'ribs';
const symWave = (k) => (k === 'saw' || k === 'asym' ? 'triangle' : k);
// red sa kandžama: ravno stopalo na čvoru, luk naviše, plato na vrhu i silazak sa povlačenjem; vrh je na fazi 0, stopalo na π
function clawW(ph, fT, fF, k) {
  let q = ph / TAU; q -= Math.floor(q);
  const a = fT / 2, b = 0.5 - fF / 2, c = 0.5 + fF / 2, d = 1 - fT / 2;
  if (q <= a || q >= d) return [1, 2];
  if (q >= b && q <= c) return [-1, 1];
  if (q < b) { const u = (q - a) / Math.max(1e-6, b - a); return [1 - 2 * Math.pow(u, 1 + k), 4]; }
  const u = (q - c) / Math.max(1e-6, d - c);
  return [-1 + 2 * Math.pow(u, 1 / (1 + k)), 3];
}
const flatPat = (p) => p.pattern === 'radial' || p.pattern === 'blobs' || p.pattern === 'curls';
const ampStart = (p) => (p.pattern === 'calib' ? p.calibStart : p.pattern === 'bands' || p.pattern === 'none' ? 0 : p.pattern === 'mesh' ? meshInfo(p).A : flatPat(p) ? 0 : p.amp);
const ampMax = (p) => (p.pattern === 'calib' ? p.calibStart + Math.max(0, Math.round(p.calibBands) - 1) * p.calibStep : p.pattern === 'none' ? 0 : p.pattern === 'mesh' ? meshInfo(p).A : flatPat(p) ? 0 : p.amp);
function envelope(p, zb, z0, zTop) {
  const rin = Math.max(p.rampIn, 2 * ampStart(p)), rout = rimFade(p);
  let e = rin > 0 ? clamp((zb - z0) / rin, 0, 1) : 1;
  if (p.wavyBase) { const wv = wavyInfo(p); if (wv) e = wv.e0 + (1 - wv.e0) * e; }
  if (rout > 0) e = Math.min(e, clamp((zTop - zb) / Math.max(rout, 2 * ampMax(p)), 0, 1));
  if (p.waveCurveOn) e *= curveOf(p, 'waveCurve')(zb / Math.max(1, p.H));
  return e;
}
// koliko mm pri vrhu se talas i reljef smiruju: ravan i uvučen rub imaju svoju visinu, rub koji prati talas koristi „smirivanje pri vrhu"
const rimFade = (p) => (p.rim === 'flat' || p.rim === 'inset' ? Math.max(0.5, p.rimH) : p.rampOut);
function reliefEnv(p, zb, z0, zTop) {
  let e = clamp((zb - z0) / Math.max(2, p.rampIn), 0, 1);
  const rout = rimFade(p);
  if (rout > 0) e = Math.min(e, clamp((zTop - zb) / Math.max(2, rout), 0, 1));
  return e;
}
function calibAmp(p, dz) {
  const b = Math.max(1, p.bandH), nb = Math.max(1, Math.round(p.calibBands));
  const A = (i) => p.calibStart + clamp(i, 0, nb - 1) * p.calibStep;
  const k = Math.floor(dz / b);
  return A(k - 1) + (A(k) - A(k - 1)) * smooth((dz - k * b) / 1.5);
}
// ugao šava i početka putanje; „start od linije za čišćenje" okreće ga ka prednjoj ivici ploče (−Y), gde je ta linija
const seamOf = (p) => (p.purgeStart ? 270 : p.seamAngle || 0) * DEG;
// Talasasto dno: talas zida kreće već od dna. Slojevi dna (osim prvog) pri ivici postaju deblji na vrhu talasa i tanji u dolini,
// pa gornja površina dna ima oblik prvog kruga zida. Koliko talasa staje zavisi od toga koliko sloj dna sme da se menja.
const _wavy = new WeakMap();
function wavyInfo(p) {
  if (!p.wavyBase || p.base !== 'own' || p.sample || p.solid || openPattern(p) || p.pattern === 'none' || p.pattern === 'calib' || p.pattern === 'bands') return null;
  let v = _wavy.get(p);
  if (v !== undefined) return v;
  const nL = Math.max(1, 1 + Math.round((p.bottomH - p.firstH) / p.layer)), hR = nL > 1 ? (p.bottomH - p.firstH) / (nL - 1) : 0;
  const d = Math.min(hR - Math.max(0.06, 0.45 * hR), 0.8 * p.nozzle - hR), A0 = Math.max(0, (nL - 1) * d), amp = Math.max(0, p.amp);
  v = A0 > 0.02 && amp > 0.02 ? { e0: Math.min(1, A0 / amp), A0: Math.min(A0, amp), cap: A0, nL, flat: clamp(p.wavyFlat, 0, 95) / 100 } : null;
  _wavy.set(p, v);
  return v;
}
const designZ0 = (p) => (p.base === 'own' ? p.bottomH : p.base === 'ring' ? p.firstH : p.z0);
function calibBands(pIn) {
  const p = withDefaults(pIn), z0 = p.sample ? p.firstH : designZ0(p), out = [];
  for (let i = 0; i < Math.round(p.calibBands); i++) {
    const a = p.calibStart + i * p.calibStep;
    out.push({ i: i + 1, z0: z0 + i * p.bandH, z1: z0 + (i + 1) * p.bandH, amp: a, pp: 2 * a });
  }
  return out;
}
function noiseComps(p) {
  const r = rng(p.noiseSeed), det = clamp(Math.round(p.noiseDetail), 1, 6), K = 2 + 2 * det, comps = [];
  let norm = 0;
  for (let k = 0; k < K; k++) {
    const n = (2 + Math.floor(r() * (1 + 2 * det))) * (r() < 0.5 ? -1 : 1);
    const m = (TAU / Math.max(4, p.noiseScale)) * (0.4 + 1.2 * r()) * (r() < 0.5 ? -1 : 1);
    const a = 1 / (1 + 0.45 * k);
    comps.push([n, m, r() * TAU, a]);
    norm += a;
  }
  return { comps, norm: norm * 0.55 };
}
// drugi talas: deo amplitude ide na talas sa drugim brojem po krugu; ukupna visina ostaje ista
function wave2(p, u, N) {
  const m = clamp(p.wave2Mix, 0, 100) / 100, N2 = Math.max(1, Math.round(p.wave2N));
  return (1 - m) * waveFn(p.wave, u) + m * waveFn(p.wave, (u * N2) / N);
}
// Maska: bela = 1, crna = 0. Slojevi: šum, ćelije, pruge, prelaz po visini, svetla tačka ili slika iz teksture.
// Drugi sloj se meša sa prvim (množi, sabira, oduzima, svetlije, tamnije, prosek) uz zadatu jačinu.
function maskLayer(type, o, p, assets, z0, zTop) {
  const sc = Math.max(2, o.scale), R0 = Math.max(10, Math.max(p.dBot, p.dTop) / 2), C = TAU * R0, H = Math.max(1, zTop - z0);
  switch (type) {
    case 'noise': {
      const r = rng(o.seed), comps = [];
      let norm = 0;
      for (let k = 0; k < 8; k++) {
        const nTh = Math.max(1, Math.round((C / sc) * (0.5 + r()))) * (r() < 0.5 ? -1 : 1), m = (TAU / sc) * (0.4 + 1.2 * r()) * (r() < 0.5 ? -1 : 1), a = 1 / (1 + 0.5 * k);
        comps.push([nTh, m, r() * TAU, a]); norm += a;
      }
      return (th, z) => { let q = 0; for (const c of comps) q += c[3] * Math.sin(c[0] * th + c[1] * (z - z0) + c[2]); return 0.5 + (0.9 * q) / norm; };
    }
    case 'cells': {
      const ns = Math.max(3, Math.round(C / sc)), cs = C / ns, nzc = Math.max(1, Math.ceil(H / sc)), czs = H / nzc, seed = Math.floor(o.seed) * 7919;
      const hash = (a, b) => { let q = (a * 374761393 + b * 668265263 + seed) | 0; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
      return (th, z) => {
        const q = ((((th / TAU) % 1) + 1) % 1) * C, v = z - z0, ci = Math.floor(q / cs), cj = Math.floor(v / czs);
        let d1 = Infinity;
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const ii = ci + di, jj = cj + dj, iw = ((ii % ns) + ns) % ns;
          const d = Math.hypot(q - (ii + hash(iw, jj)) * cs, v - (jj + hash(iw + 977, jj + 131)) * czs);
          if (d < d1) d1 = d;
        }
        return 1 - smooth(d1 / (0.6 * Math.min(cs, czs)));
      };
    }
    case 'stripes': { const N = Math.max(1, Math.round(o.count)), tl = Math.tan(clamp(o.angle, -80, 80) * DEG) / R0; return (th, z) => 0.5 + 0.5 * Math.cos(N * (th - tl * (z - z0))); }
    case 'gradient': return (th, z) => (z - z0) / H;
    case 'spot': {
      const a0 = o.angle * DEG, rr = Math.max(2, p.maskR);
      return (th, z) => { let d = th - a0; d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI; return 1 - smooth(Math.hypot(d * R0, z - p.maskZ) / rr); };
    }
    case 'image': { const img = assets && assets.tex; return img ? (th, z) => sampleWrap(img, th / TAU, 1 - (z - z0) / H) / 255 : null; }
    default: return null;
  }
}
function maskRaw(p, assets, z0, zTop, force) {
  if (!force && (!p.maskOn || p.pattern === 'calib' || openPattern(p))) return null;
  const f1 = maskLayer(p.maskType, { scale: p.maskScale, seed: p.maskSeed, count: p.maskCount, angle: p.maskAngle }, p, assets, z0, zTop);
  if (!f1) return null;
  const f2 = p.mask2Type && p.mask2Type !== 'off' ? maskLayer(p.mask2Type, { scale: p.mask2Scale, seed: p.mask2Seed, count: p.mask2Count, angle: p.mask2Angle }, p, assets, z0, zTop) : null;
  const inv = !!p.maskInvert, op = clamp(p.mask2Op, 0, 100) / 100, bl = p.mask2Blend;
  return (th, z) => {
    let m = clamp(f1(th, z), 0, 1);
    if (f2) {
      const b = clamp(f2(th, z), 0, 1), q = bl === 'add' ? m + b : bl === 'sub' ? m - b : bl === 'max' ? Math.max(m, b) : bl === 'min' ? Math.min(m, b) : bl === 'mix' ? (m + b) / 2 : m * b;
      m = clamp(m + (q - m) * op, 0, 1);
    }
    return inv ? 1 - m : m;
  };
}
// maska amplitude talasa: bela = puna amplituda, crna = deo amplitude (maskLow)
function maskFn(p, assets, z0, zTop) {
  if (p.pattern === 'none' || p.maskAmp === false) return null;
  const f = maskRaw(p, assets, z0, zTop);
  if (!f) return null;
  const lo = clamp(p.maskLow, 0, 100) / 100;
  return (th, z) => lo + (1 - lo) * f(th, z);
}
function zOffset(p, th, zb, z0, zTop, nc, mk) {
  if (p.pattern === 'none' || flatPat(p) || p.pattern === 'ribs') return 0;
  let env = envelope(p, zb, z0, zTop);
  if (env <= 0) return 0;
  if (mk) env *= mk(th, zb);
  const N = Math.max(1, Math.round(p.nWaves)), dz = zb - z0, tw = p.twist * DEG;
  const W = p.wave2On && p.wave2Mix > 0 ? (u) => wave2(p, u, N) : (u) => waveFn(p.wave, u);
  switch (p.pattern) {
    case 'twist': return p.amp * env * W(N * (th - tw * dz));
    case 'herringbone': {
      const b = Math.max(1, p.bandH), m = ((dz % (2 * b)) + 2 * b) % (2 * b);
      return p.amp * env * W(N * (th - tw * (b - Math.abs(m - b))));
    }
    case 'bands': return p.amp * env * (0.5 - 0.5 * Math.cos((TAU * dz) / Math.max(1, p.bandH))) * W(N * th);
    case 'lattice': return 0.5 * p.amp * env * (W(N * (th - tw * dz)) + W(N * (th + tw * dz)));
    case 'noise': {
      let s = 0;
      for (const c of nc.comps) s += c[3] * Math.sin(c[0] * th + c[1] * dz + c[2]);
      return p.amp * env * clamp(s / nc.norm, -1.25, 1.25);
    }
    case 'calib': return calibAmp(p, dz) * env * waveFn(p.wave, N * th);
    case 'mesh': { const m = meshInfo(p); return m.A * env * waveFn(p.wave, (m.cells + 0.5) * th + (Math.PI * dz) / m.pitch + Math.PI / 2); }
    default: return p.amp * env * W(N * th);
  }
}

/* ---------------- oblik zida ---------------- */

function makeShape(p, assets, z0, zTop) {
  assets = assets || {};
  const pf = profileFn(p);
  const zMax = Math.max(p.H, zTop) + 1, NT = 2048, tab = new Float64Array(NT + 1);
  for (let k = 0; k <= NT; k++) tab[k] = pf((zMax * k) / NT);
  const R = (z) => { const f = clamp(z / zMax, 0, 1) * NT, k = Math.min(NT - 1, Math.floor(f)); return tab[k] + (tab[k + 1] - tab[k]) * (f - k); };
  const stl = p.section === 'stl' && assets.stl ? assets.stl : null;
  const SF = sectionFn(p), RB = ribsFn(p);
  // uvučen gornji rub: poluprečnik se glatko smanji za rimIn u poslednjih rimH mm
  const zt = Math.max(p.H, 1), rimA = p.rim === 'inset' ? Math.max(0, p.rimIn) : 0, rimH = Math.max(1, p.rimH);
  const inset = rimA > 0 ? (z) => rimA * smooth((z - (zt - rimH)) / rimH) : () => 0;
  const base0 = stl
    ? (th, z) => Math.max(2, p.stlScale * stlR(stl, th, (z * stl.H) / p.H) - p.lineW / 2 - inset(z))
    : (th, z) => (R(z) - inset(z)) * SF(th, z);
  const base = RB ? (th, z) => Math.max(2, base0(th, z) + RB(th, z)) : base0;
  // pravi obris iz STL-a (tačke po dužini obrisa) i visina gornje ivice modela po uglu
  let cpt = null, stlRim = null, cLen = 0;
  if (stl && stl.contour) {
    const C = stl.contour, CM = C.M, nzC = C.nz, D = C.data, sc = p.stlScale;
    cLen = C.lenMax * sc;
    const at = (l, m) => (l * CM + (((m % CM) + CM) % CM)) * 2;
    cpt = (u, z, w) => {
      const fz = clamp(z / p.H, 0, 1) * (nzC - 1), l = Math.min(nzC - 2, Math.floor(fz)), wz = fz - l;
      const fu = ((((u % 1) + 1) % 1)) * CM, m = Math.floor(fu), wu = fu - m;
      const P = (dm) => { const a = at(l, m + dm), b = at(l + 1, m + dm); return [D[a] * (1 - wz) + D[b] * wz, D[a + 1] * (1 - wz) + D[b + 1] * wz]; };
      const p0 = P(0), p1 = P(1), pa = P(-1), pb = P(2), x = p0[0] + (p1[0] - p0[0]) * wu, y = p0[1] + (p1[1] - p0[1]) * wu;
      const tx = pb[0] - pa[0], ty = pb[1] - pa[1], tl = Math.hypot(tx, ty) || 1, iw = (w || 0) / 2;
      // obris ide suprotno od kazaljke, unutra je (−ty, tx): zid se uvuče za pola linije da spoljna ivica prati model
      return [sc * x - (ty / tl) * iw, sc * y + (tx / tl) * iw];
    };
  }
  if (stl && stl.rim) {
    // visina gornje ivice modela po uglu; najviša tačka je na H
    const RM = stl.rim, nb = RM.length, kz = p.H / stl.H;
    let top = 0;
    for (let b = 0; b < nb; b++) if (RM[b] > top) top = RM[b];
    stlRim = (th) => { const f = ((((th / TAU) % 1) + 1) % 1) * nb, b = Math.floor(f) % nb, b2 = (b + 1) % nb, wb = f - Math.floor(f); return p.H + (RM[b] * (1 - wb) + RM[b2] * wb - top) * kz; };
  }
  const mask = p.text && assets.mask && assets.mask.key === textKey(p) ? assets.mask : null;
  const tex = p.tex === 'image' && assets.tex ? assets.tex : null;
  const relief = !!(mask || tex);
  const ac = p.textAngle * DEG;
  const rc = (th, z) => {
    let r = base(th, z);
    if (!relief) return r;
    const e = reliefEnv(p, z, z0, zTop);
    if (e <= 0) return r;
    if (tex) r += e * p.texDepth * (sampleWrap(tex, (th / TAU) * p.texRepU, 1 - ((z - z0) / Math.max(1, zTop - z0)) * p.texRepV) / 255 - 0.5);
    if (mask) {
      let d = th - ac;
      d = ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
      const u = (d * r) / mask.wmm + 0.5, v = 0.5 - (z - p.textZ) / mask.hmm;
      if (u >= 0 && u <= 1 && v >= 0 && v <= 1) r += e * p.textDepth * (sampleClamp(mask, u, v) / 255);
    }
    return r;
  };
  return { R, base, rc, relief, stl: !!stl, textActive: !!mask, texActive: !!tex, cpt, stlRim, cLen };
}

// Najizraženiji deo dizajna za uzorak: prozor visine sampleH sa najvećom amplitudom i reljefom.
function sampleBest(pIn, assets) {
  const p = withDefaults(pIn), z0 = designZ0(p), zTop = Math.max(z0 + 1, p.H), h = Math.max(2, p.sampleH);
  const nc = p.pattern === 'noise' ? noiseComps(p) : null, S = makeShape(p, assets, z0, zTop);
  const steps = Math.max(2, Math.ceil(zTop - z0)), val = new Float64Array(steps + 1);
  for (let k = 0; k <= steps; k++) {
    const z = z0 + ((zTop - z0) * k) / steps;
    let a = 0, rr = 0, lean = 0;
    for (let j = 0; j < 24; j++) {
      const th = (TAU * j) / 24;
      a = Math.max(a, Math.abs(zOffset(p, th, z, z0, zTop, nc)));
      if (S.relief) rr = Math.max(rr, Math.abs(S.rc(th, z) - S.base(th, z)));
      lean = Math.max(lean, (S.base(th, Math.min(zTop, z + 1)) - S.base(th, Math.max(z0, z - 1))) / 2);
    }
    // rebra: koliko su na ovoj visini duboka (kriva dubine po visini)
    const u = z / Math.max(1, p.H), rib = (p.ribDepth ? Math.abs(p.ribDepth) * curveOf(p, 'ribCurve')(u) : 0) + (p.fineDepth ? Math.abs(p.fineDepth) * curveOf(p, 'fineCurve')(u) : 0);
    // talas, reljef i rebra su najvažniji; kod jednakih prednost ima prepust (zid se širi naviše), pa sredina visine
    val[k] = a + rr + 0.5 * rib + 0.05 * Math.max(0, lean) - 1e-6 * Math.abs(z - (z0 + zTop) / 2);
  }
  const win = Math.max(1, Math.round((h / (zTop - z0)) * steps));
  let best = z0, bestV = -1;
  for (let k = 0; k + win <= steps; k++) {
    let s = 0;
    for (let q = k; q <= k + win; q++) s += val[q];
    if (s > bestV + 1e-9) { bestV = s; best = z0 + ((zTop - z0) * k) / steps; }
  }
  return Math.round(best * 10) / 10;
}

/* ---------------- putanja ---------------- */

// pravi obris STL-a važi za jedan zid (dupli zid i otvoreni načini koriste najdalju tačku po uglu)
const contourOn = (p, S) => p.section === 'stl' && p.stlMode === 'contour' && !!S.cpt && !p.doubleWall && !openPattern(p);
function holeRadius(p, th) {
  if (p.hole === 'none') return 0;
  const c = p.bayClear || 0, base = p.holeD / 2 + c;
  if (p.hole !== 'bayonet' || p.notches < 1) return base;
  const per = TAU / Math.round(p.notches), half = (p.notchW * DEG) / 2;
  let a = ((th % per) + per) % per;
  if (a > per / 2) a -= per;
  return Math.abs(a) <= half ? p.notchD / 2 + c : base;
}

// Spirala kao niz obrtaja: jedan zid (obrtaj = sloj) ili dupli (spoljni + unutrašnji po sloju, ceo predmet ili donja zona).
function generate(pIn, assets) {
  const g = generateWall(pIn, assets), p = g.p;
  return p.roofOn ? addRoof(g) : g;
}
function generateWall(pIn, assets) {
  const p = withDefaults(pIn);
  const sample = !!p.sample;
  const own = !sample && p.base === 'own', ring = sample || p.base === 'ring';
  // dupli zid sa razmakom: zidovi su odvojeni, spaja ih rebro na šavu
  const spaced = !!p.doubleWall && p.dwSpace > p.lineW;
  const h = clamp(p.layer, 0.04, 1), gap = spaced ? p.dwSpace : p.lineW * 0.92;
  const z0D = designZ0(p), zTopD = Math.max(z0D + h, p.H);
  const S = makeShape(p, assets, z0D, zTopD);
  const z0 = sample ? p.firstH : z0D;
  const zTop = sample ? p.firstH + Math.max(2, p.sampleH) : zTopD;
  const zs = sample ? clamp(p.sampleZ, z0D, Math.max(z0D, zTopD - 1)) - z0 : 0;
  const rampS = Math.max(3, 2 * ampMax(p));
  const nc = p.pattern === 'noise' ? noiseComps(p) : null;
  // gornja granica duplog zida u lokalnim koordinatama (zb); Infinity = ceo predmet
  const dwTop = !p.doubleWall ? -Infinity : p.dwZone > 0 ? z0D + p.dwZone - zs : Infinity;
  let perMax = 0, rMax = 0;
  for (let k = 0; k <= 32; k++) {
    const zz = z0 + ((zTop - z0) * k) / 32;
    let per = 0, px = 0, py = 0;
    for (let j = 0; j <= 720; j++) {
      const th = (TAU * j) / 720, r = S.rc(th, zz + zs), xx = r * Math.cos(th), yy = r * Math.sin(th);
      if (j) per += Math.hypot(xx - px, yy - py);
      px = xx; py = yy;
      if (r > rMax) rMax = r;
    }
    if (per > perMax) perMax = per;
  }
  if (p.solid && own) return generateSolid(p, S, assets || {}, { h, z0, zTop, rMax });
  if (p.pattern === 'mesh') return generateMesh(p, S, assets || {}, { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rampS, rMax, perMax });
  if (p.pattern === 'radial' || p.pattern === 'curls') return generateRadial(p, S, assets || {}, { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rampS, rMax, perMax });
  if (p.pattern === 'ribs') return generateRibs(p, S, assets || {}, { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rampS, rMax, perMax });
  if (p.pattern === 'blobs') return generateBlobs(p, S, assets || {}, { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rMax, perMax });
  // pravi obris iz STL-a: tačke idu po dužini obrisa (nabori ostaju), talas se raspoređuje po toj dužini
  const cpt = contourOn(p, S) ? S.cpt : null;
  if (cpt) perMax = Math.max(perMax, S.cLen);
  const mk = maskFn(p, assets, z0D, zTopD);
  // maska menja debljinu linije: bela = tanja i brža, crna = deblja i sporija (materijal u sekundi ostaje isti)
  const lineK = p.maskLine > 0 && !p.doubleWall ? maskRaw(p, assets, z0D, zTopD) : null, lineS = clamp(p.maskLine, 0, 60) / 100;
  // spore zone na vrhu i u dolini talasa (obični talasi po Z)
  const zoneOn = (p.wavePeakZone > 0 || p.waveValleyZone > 0) && ['waves', 'twist', 'herringbone', 'lattice'].includes(p.pattern) && p.amp > 0;
  const cPeak = p.wavePeakZone > 0 ? Math.cos(Math.PI * clamp(p.wavePeakZone, 0, 100) / 100) : 2, cVal = p.waveValleyZone > 0 ? Math.cos(Math.PI * clamp(p.waveValleyZone, 0, 100) / 100) : 2;
  const seam = seamOf(p), wavy = own && !cpt ? wavyInfo(p) : null;
  // kos ili talasast rub: u zoni pri vrhu slojevi se postepeno naginju do oblika ruba
  const RT = sample ? null : rimTopFn(p, S, z0D, zTopD);
  const rimDH = RT ? RT.dh : null, rimZS = RT ? RT.zs : Infinity, rimZT = RT ? RT.zt : 1, rimMax = RT ? RT.max : 0;
  // pruge debljine: šira linija u trakama slojeva (ili u spiralnim trakama)
  const stripeW = p.stripes && !p.doubleWall && !cpt ? stripeFn(p) : null;
  // tanji slojevi gde zid jako leži
  const thinK = p.ovhThin || p.ovhFlat ? leanThin(p, S, z0, zTop, zs) : null;
  // rame na prepustu: gde zid leži gotovo ravno, krug se samo pomera ka spolja; linija tada leži uz prethodnu, pa dobija
  // materijal za traku širine koraka (ne za tanak sloj)
  const flatT = p.ovhFlat ? h * Math.min(1, (h * Math.tan(clamp(p.ovhThinFrom, 5, 80) * DEG)) / p.lineW) : 0;
  // otvoren zid: prorez po visini, slojevi idu napred-nazad od ivice do ivice proreza
  const open = !!p.openWall && !p.doubleWall && !sample;
  const slotW = open ? clamp(p.slotWidth, 1, 0.7 * perMax) / (perMax / TAU) : 0, slotA = (p.slotAngle || 0) * DEG;
  // dupli zid sa različitim zidovima: spoljni zid sa šarom u ravni, ili talasi samo na jednom zidu (samo kad su zidovi razmaknuti)
  const dwo = p.doubleWall && !cpt && p.dwOuter && p.dwOuter !== 'same' ? p.dwOuter : null, dwRad = dwo === 'radial', dwZ = spaced && (dwo === 'plain' || dwo === 'inplain') ? dwo : null;
  const dwAr = dwRad ? clamp(p.radAmp, 0, 10) : 0, dwNr = Math.max(2, Math.round(p.nWaves)), dwSh = TAU * clamp(p.radShift, 0, 100) / 100;
  const Nw = p.pattern === 'none' || p.pattern === 'noise' ? 0 : Math.round(p.nWaves);
  const n = clamp(Math.max(Math.ceil(perMax / p.seg), Nw > 60 ? 8 * Nw : 0), 64, 4000);
  // Plan obrtaja. Dupli sloj = spoljni obrtaj (uspon s) + unutrašnji (uspon h − s), oba debljine h.
  // Pri izlasku iz zone duplog zida s raste od h/2 do h kroz MTR slojeva: debljina ostaje između h i h·(1 + 1/(2·MTR)),
  // a spoljni zid se na kraju bez skoka nastavlja kao jedna spirala.
  const MTR = 4, revs = [];
  if (ring) {
    revs.push({ wall: 0, z: p.firstH, rise: 0, pre: true, layer: -1 });
    if (z0 < dwTop - 1e-9) revs.push({ wall: 1, z: p.firstH, rise: 0, pre: true, layer: -1 });
  }
  let zb = z0, guard = 0, lk = 0, nFlat = 0;
  const hO = open && !thinK ? (zTop - z0) / Math.max(1, Math.round((zTop - z0) / h)) : h;
  while (zb < zTop - 1e-9 && guard++ < 200000) {
    const kT = thinK ? thinK(zb) : 1;
    let hh = thinK ? h * kT : hO;
    if (open) { hh = Math.min(hh, zTop - zb); if (hh < 0.6 * h * kT) break; }
    const fl = flatT > 0 && h * kT < flatT;
    if (fl) nFlat++;
    if (zb < dwTop - 1e-9) {
      let s = hh / 2;
      if (isFinite(dwTop)) { const left = Math.ceil((dwTop - zb) / h - 1e-9); if (left <= MTR) s = hh / 2 + ((hh / 2) * (MTR - left + 1)) / MTR; }
      revs.push({ wall: 0, z: zb, rise: s, layer: lk, dbl: true });
      revs.push({ wall: 1, z: zb + s, rise: hh - s, layer: lk, dbl: true });
    } else revs.push(fl ? { wall: 0, z: zb, rise: hh, layer: lk, flat: true } : { wall: 0, z: zb, rise: hh, layer: lk });
    zb += hh; lk++;
  }
  const pre = revs.filter((r) => r.pre).length * n;
  const NN = revs.length * n + 1;
  const x = new Float64Array(NN), y = new Float64Array(NN), z = new Float64Array(NN), t = new Float64Array(NN), lay = new Float32Array(NN), prev = new Int32Array(NN).fill(-1);
  const rel = S.relief ? new Float32Array(NN) : null, rr = S.relief ? new Float32Array(NN) : null;
  // prelaz na drugi zid: kod zidova sa razmakom nit preko razmaka ide bar 1,6 razmaka po obimu
  const tr = spaced ? Math.max(4, Math.round(n / 60), Math.ceil((1.6 * gap * n) / Math.max(1, perMax))) : Math.max(4, Math.round(n / 60));
  const phaseIn = spaced && p.dwPhase ? (clamp(p.dwPhase, 0, 100) / 100) * (TAU / Math.max(1, Math.round(p.nWaves))) : 0, trP = Math.max(tr, Math.round(n / 12));
  const wArr = stripeW || lineK ? new Float32Array(NN) : null, vqArr = zoneOn || lineK ? new Float32Array(NN) : null;
  const dropArr = open && p.slotBlobs ? new Float32Array(NN) : null, slotVol = clamp(p.slotBlobVol, 0.2, 10);
  let radAdd = 0;
  const wLo = Math.min(p.lineW, 0.75 * p.nozzle), wHi = Math.max(p.lineW, 2 * p.nozzle);
  let wMaxP = p.lineW;
  const lastStart = [-1, -1];
  let reliefStep = 0, reliefStepZ = 0, reliefStepI = -1, N = 0, prevWall = revs.length ? revs[0].wall : 0, anyDbl = false;
  for (let r = 0; r < revs.length && N < NN - 1; r++) {
    const rv = revs[r], cur = rv.wall ? -gap : 0, from = r ? (prevWall ? -gap : 0) : cur;
    if (rv.wall) anyDbl = true;
    for (let j = 0; j < n; j++) {
      const zbp = open ? rv.z + rv.rise : rv.z + (rv.rise * j) / n;
      if (!rv.pre && zbp > zTop + 1e-9) break;
      const i = N++, th = open ? slotA + slotW / 2 + ((TAU - slotW) * (r & 1 ? n - 1 - j : j)) / (n - 1) : (TAU * j) / n + seam, off = j < tr ? from + (cur - from) * smooth(j / tr) : cur;
      const zd = zbp + zs;
      const rs = rimDH && !rv.pre ? rimDH(th) * smooth((zd - rimZS) / rimZT) : 0;
      let ws = 0;
      if (wArr) {
        let wi = rv.pre || !stripeW ? p.lineW : stripeW(rv.layer + j / n, j / n);
        if (stripeW) ws = p.stripeAlign === 'in' ? (wi - p.lineW) / 2 : p.stripeAlign === 'center' ? 0 : -(wi - p.lineW) / 2;
        if (lineK && !rv.pre) { wi = clamp(wi * (1 + lineS * (1 - 2 * lineK(th, zd))), wLo, wHi); vqArr[i] = (p.vxy * p.lineW) / wi; if (wi > wMaxP) wMaxP = wi; }
        wArr[i] = wi;
      }
      let rad = 0;
      if (cpt) { const q = cpt(open ? (((th / TAU) % 1) + 1) % 1 : (((j / n + seam / TAU) % 1) + 1) % 1, zd + rs, p.lineW); x[i] = p.cx + q[0]; y[i] = p.cy + q[1]; rad = Math.hypot(q[0], q[1]); }
      else {
        rad = (rv.pre ? S.base(th, zd) : rs ? S.rc(th, zd + rs) : S.rc(th, zd)) + off + ws;
        if (dwRad && rv.dbl && !rv.wall) {
          // spoljni zid: talas u ravni samo ka spolja, u dolini dodiruje unutrašnji zid; oko šava i pri dnu i vrhu zone se gasi
          const bl = j < trP ? smooth(j / trP) : j > n - trP ? 1 - smooth((j - (n - trP)) / trP) : 1;
          const e = smooth(clamp((zd - z0D - 1) / Math.max(1, p.rampIn), 0, 1)) * (isFinite(dwTop) ? smooth(clamp((dwTop + zs - zd - MTR * h) / 3, 0, 1)) : 1);
          const add = dwAr * e * bl * (1 + Math.cos(dwNr * th + dwSh * rv.layer));
          rad += add; if (add > radAdd) radAdd = add;
        }
        x[i] = p.cx + rad * Math.cos(th); y[i] = p.cy + rad * Math.sin(th);
      }
      // pomeren talas unutrašnjeg zida; oko šava (rebro) oba zida imaju srednju fazu, pa se slojevi rebra lepo slažu
      let thW = th;
      if (phaseIn) { const wPh = rv.wall ? phaseIn : 0, bl = j < trP ? 1 - smooth(j / trP) : j > n - trP ? smooth((j - (n - trP)) / trP) : 0; thW = th + wPh + (phaseIn / 2 - wPh) * bl; }
      let zo = rv.pre ? 0 : zOffset(p, thW, zd, z0D, zTopD, nc, mk) * (sample ? clamp((zbp - z0) / rampS, 0, 1) : 1);
      if (dwZ && rv.dbl) { const k0 = (dwZ === 'plain') === !rv.wall ? 0 : 1, bl = j < trP ? 1 - smooth(j / trP) : j > n - trP ? smooth((j - (n - trP)) / trP) : 0; zo *= k0 + (0.5 - k0) * bl; }
      z[i] = rv.pre ? p.firstH : zbp + rs + zo;
      if (zoneOn && !rv.pre) {
        const A = p.amp * envelope(p, zd, z0D, zTopD) * (mk ? mk(thW, zd) : 1);
        if (A > 0.05) { const q = zo / A; if (q > cPeak) vqArr[i] = clamp(p.wavePeakV, 2, 300); else if (q < -cVal) vqArr[i] = clamp(p.waveValleyV, 2, 300); }
      }
      const pv = lastStart[rv.wall] >= 0 ? lastStart[rv.wall] + (open ? n - 1 - j : j) : -1;
      prev[i] = pv;
      t[i] = rv.pre ? p.firstH : pv >= 0 ? z[i] - z[pv] : z[i] - z0;
      if (wavy && pv < 0 && !rv.pre) t[i] -= zOffset(p, thW, z0D, z0D, zTopD, nc, mk);
      if (rv.flat && t[i] < flatT) t[i] = flatT;
      if (dropArr && !rv.pre && j === 0 && lastStart[0] >= 0) dropArr[i] = slotVol;
      lay[i] = rv.pre ? -1 : rv.layer + (rv.dbl ? 0.5 * (rv.wall + j / n) : j / n);
      if (rr && !cpt) {
        rr[i] = rad; rel[i] = rad - S.base(th, zd) - off;
        if (pv >= 0 && !revs[r].pre) { const d = Math.abs(rad - rr[pv]); if (d > reliefStep) { reliefStep = d; reliefStepZ = zd; reliefStepI = i; } }
      }
    }
    lastStart[rv.wall] = N - n;
    prevWall = rv.wall;
  }
  const cut = (a) => a.slice(0, N);
  let overhang = 0, ovhZ = z0, ovhTh = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let pr = S.base(th, z0 + zs);
    for (let k = 1; k <= 120; k++) {
      const za = z0 + ((zTop - z0) * (k - 1)) / 120, zc = z0 + ((zTop - z0) * k) / 120, r2 = S.base(th, zc + zs);
      const ang = Math.atan2(Math.abs(r2 - pr), zc - za) / DEG;
      if (ang > overhang) { overhang = ang; ovhZ = (za + zc) / 2; ovhTh = th; }
      pr = r2;
    }
  }
  const bottom = own ? buildBottom(p, S, wavy ? { wavy, zo: (th) => zOffset(p, th, z0D, z0D, zTopD, nc, mk) } : null) : null;
  const L = p.doubleWall && !(p.dwZone > 0) ? 2 * n : n;
  const nRev = Math.ceil(N / n), revWall = new Uint8Array(nRev);
  for (let r = 0; r < nRev && r < revs.length; r++) revWall[r] = revs[r].wall;
  const dwEnd = isFinite(dwTop) && anyDbl ? dwTop + zs : anyDbl ? zTopD : 0;
  let rOut = rMax + p.lineW / 2;
  if (stripeW && p.stripeAlign !== 'out') rOut += (p.stripeAlign === 'in' ? 1 : 0.5) * Math.max(0, p.stripeW - p.lineW);
  if (bottom && bottom.circleR) rOut = Math.max(rOut, bottom.circleR + p.lineW / 2);
  const out = {
    p, x: cut(x), y: cut(y), z: cut(z), t: cut(t), lay: cut(lay), prev: cut(prev), revWall, n, L, rpl: anyDbl ? 2 : 1, pre, z0, zTop, zs, dwEnd,
    loops: thinK ? revs.filter((rv) => !rv.pre && !rv.wall).length : (zTop - z0) / h, dw: anyDbl, rOut, overhang, ovhZ, ovhTh, reliefStep, reliefStepZ, reliefStepI, rel: rel && !cpt ? cut(rel) : null, bottom,
    textActive: S.textActive && !cpt, texActive: S.texActive && !cpt, stlActive: S.stl, stlLoss: S.stl && assets.stl ? assets.stl.lossFrac || 0 : 0, sample,
  };
  if (wArr) out.w = cut(wArr);
  if (dropArr) out.drop = cut(dropArr);
  if (open) out.open = { a: slotA, w: slotW, mm: slotW * (perMax / TAU), layers: revs.filter((rv) => !rv.pre).length };
  if (nFlat) out.flat = { revs: nFlat, t: flatT };
  if (wavy) out.wavy = { A0: wavy.A0, cap: wavy.cap, e0: wavy.e0, flat: wavy.flat };
  if (dwRad) { out.dwOuter = { kind: 'radial', A: dwAr, n: dwNr }; out.rOut += radAdd; } else if (dwZ) out.dwOuter = { kind: dwZ };
  else if (dwo) out.dwOuter = { kind: dwo, off: true };
  if (stripeW) out.stripesOn = true;
  if (vqArr) out.vq = cut(vqArr);
  if (lineK) { out.lineMod = { s: lineS, wMax: wMaxP }; out.rOut += (wMaxP - p.lineW) / 2; }
  if (zoneOn) out.zones = true;
  if (seam) out.seam = seam;
  if (thinK) out.varRise = true;
  if (rimDH) out.rim = { zone: rimZT, max: rimMax, mode: p.rimTop };
  if (cpt) {
    out.contour = true; out.stlLoss = 0;
    // zid ide tačno po obrisu modela, pa se dodaci koji menjaju poluprečnik ne primenjuju
    const skip = [];
    if (p.text) skip.push('tekst');
    if (p.tex === 'image') skip.push('tekstura');
    if (p.ribDepth || p.fineDepth) skip.push('rebra');
    if (p.rim === 'inset') skip.push('uvučen rub');
    if (skip.length) out.contourSkip = skip;
  }
  // maska iz slike bez učitane slike nema efekta
  if (p.maskOn && p.maskType === 'image' && !mk && p.pattern !== 'calib' && p.pattern !== 'none') out.maskMissing = true;
  if (spaced) out.spaced = { gap, tr };
  return out;
}
// Pun predmet: slojevi sa perimetrima i ispunom od dna do vrha (ravni, kao iz slajsera), a gornje kore mogu da prate
// talasastu površinu. Sve to ide kroz isti put kao dno; „zid" je samo spoljni perimetar poslednjeg sloja, koji se štampa poslednji.
function generateSolid(p, S, assets, o) {
  const { h, z0, zTop, rMax } = o, w = p.lineW;
  const nS = Math.max(1, Math.round((zTop - z0) / h)), hS = (zTop - z0) / nS, top = clamp(Math.round(p.solidTop), 0, Math.max(0, nS - 1));
  // gornja površina: talas po krugu koji raste od ravne sredine ka ivici; kore mogu da ga prime samo koliko sloj sme da se menja
  const d = Math.min(hS - Math.max(0.06, 0.45 * hS), 0.8 * p.nozzle - hS), cap = Math.max(0, top * d), amp = p.pattern === 'none' ? 0 : Math.max(0, p.amp), A0 = Math.min(cap, amp);
  const N = Math.max(1, Math.round(p.nWaves)), flat = clamp(p.wavyFlat, 0, 95) / 100;
  const rTop = (th) => S.rc(th, zTop);
  const zo = A0 > 0.02 ? (x, y) => { const dx = x - p.cx, dy = y - p.cy, th = Math.atan2(dy, dx), f = smooth(clamp((Math.hypot(dx, dy) / Math.max(1, rTop(th)) - flat) / Math.max(0.02, 1 - flat), 0, 1)); return f > 0 ? f * A0 * waveFn(p.wave, N * th) : 0; } : null;
  const bottom = buildBottom(p, S, { solid: { n: nS, h: hS, perims: clamp(Math.round(p.solidPerims), 1, 8), dens: clamp(p.solidInfill, 3, 100) / 100, top, v: clamp(p.solidV, 5, 300), skinV: clamp(p.solidSkinV, 5, 300), zo } });
  const R = bottom.topRing, n = R.length - 1;
  const x = new Float64Array(n + 1), y = new Float64Array(n + 1), z = new Float64Array(n + 1), t = new Float64Array(n + 1), lay = new Float32Array(n + 1), prev = new Int32Array(n + 1).fill(-1);
  for (let j = 0; j <= n; j++) { x[j] = R[j][0]; y[j] = R[j][1]; z[j] = R[j][2]; t[j] = R[j][3]; lay[j] = Math.min(0.999, j / n); }
  let overhang = 0, ovhZ = z0, ovhTh = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let pr = S.base(th, z0);
    for (let k = 1; k <= 120; k++) {
      const za = z0 + ((zTop - z0) * (k - 1)) / 120, zc = z0 + ((zTop - z0) * k) / 120, r2 = S.base(th, zc);
      const ang = Math.atan2(Math.abs(r2 - pr), zc - za) / DEG;
      if (ang > overhang) { overhang = ang; ovhZ = (za + zc) / 2; ovhTh = th; }
      pr = r2;
    }
  }
  let slopeTop = 0;
  if (zo) for (let a = 0; a < 720; a++) { const th = (TAU * a) / 720, r = rTop(th), q0 = zo(p.cx + r * Math.cos(th), p.cy + r * Math.sin(th)), q1 = zo(p.cx + r * Math.cos(th + 0.01), p.cy + r * Math.sin(th + 0.01)); slopeTop = Math.max(slopeTop, Math.atan2(Math.abs(q1 - q0), r * 0.01) / DEG); }
  return {
    p, x, y, z, t, lay, prev, revWall: new Uint8Array(2), n, L: n, rpl: 1, pre: 0, z0, zTop, zs: 0, dwEnd: 0, loops: 1, dw: false, rOut: rMax + w / 2, overhang, ovhZ, ovhTh,
    reliefStep: 0, reliefStepZ: 0, reliefStepI: -1, rel: null, bottom, textActive: S.textActive, texActive: S.texActive, stlActive: S.stl, stlLoss: S.stl && assets.stl ? assets.stl.lossFrac || 0 : 0, sample: false,
    solid: { layers: nS, h: hS, perims: clamp(Math.round(p.solidPerims), 1, 8), dens: clamp(p.solidInfill, 3, 100), top, A0, cap, amp, slopeTop, pts: bottom.x.length, slowed: bottom.slowed || 0 },
    vq: new Float32Array(n + 1).fill(Math.min(clamp(p.solidSkinV, 5, 300), clamp(p.solidV, 5, 300))),
  };
}
// Zatvoren vrh: spirala se posle zida nastavlja ka sredini. Obris je poslednji krug zida umanjen ka osi; po krugu se pomera
// ka unutra za korak (deo širine linije, ili sloj / tan nagiba ako je to manje) i diže za korak · tan nagiba. Prvih nekoliko
// krugova (rame) prelaze postepeno iz zida u krov. Linija leži uz prethodnu, pa je presek uvek širina × sloj.
function addRoof(g) {
  const p = g.p, n = g.n, N0 = g.x.length;
  if (!p.roofOn || g.sample || g.mesh || g.seg || g.open || N0 - g.pre < 2 * n) return g;
  if (g.dw && g.dwEnd >= g.zTop + g.zs - 1e-6) return g;
  const h = clamp(p.layer, 0.04, 1), w = p.lineW, al = clamp(p.roofIncline, 0, 75) * DEG;
  const di = Math.min(w * clamp(p.roofSpacing, 40, 100) / 100, al > 1e-3 ? h / Math.tan(al) : Infinity), dz = di * Math.tan(al);
  const b0 = N0 - n;
  let Rmax = 0;
  for (let j = 0; j < n; j++) Rmax = Math.max(Rmax, Math.hypot(g.x[b0 + j] - p.cx, g.y[b0 + j] - p.cy));
  const rHole = Math.max(clamp(p.roofHole, 0, 2 * Rmax) / 2, 0.6 * w), sh = clamp(Math.round(p.roofShoulder), 0, 30);
  if (Rmax <= rHole + di) return g;
  const revs = Math.ceil((Rmax - rHole) / di) + sh + 1, NN = N0 + revs * n;
  const grow = (a, T) => { const b = new T(NN); b.set(a); return b; };
  const x = grow(g.x, Float64Array), y = grow(g.y, Float64Array), z = grow(g.z, Float64Array), t = grow(g.t, Float64Array), lay = grow(g.lay, Float32Array), prev = grow(g.prev, Int32Array);
  const vq = g.vq ? grow(g.vq, Float32Array) : new Float32Array(NN), fq = new Float32Array(NN), wA = g.w ? grow(g.w, Float32Array) : null, rel = g.rel ? grow(g.rel, Float32Array) : null;
  const flow = clamp(p.roofFlow, 50, 200) / 100, v = clamp(p.roofV, 2, 300), vMin = Math.min(v, clamp(p.roofMinV, 1, 300));
  const st = clamp(p.roofStitch, 0, 1.5), stN = Math.max(3, Math.round(p.roofStitchN)), lay0 = g.lay[N0 - 1], zTop0 = g.z[N0 - 1];
  // oblik ruba (talas, kos rub) bez uspona spirale; ka sredini se smanjuje zajedno sa obrisom, pa nagib putanje ostaje isti
  const zA = g.z[b0], shape = new Float64Array(n);
  let shM = 0;
  for (let j = 0; j < n; j++) { shape[j] = g.z[b0 + j] - zA - (h * j) / n; shM += shape[j] / n; }
  let N = N0, I = 0, Z = 0, zEnd = zTop0;
  for (let m = 0; N < NN; m++) {
    const u = (m + 1) / n, tau = sh > 0 ? smooth(clamp(u / sh, 0, 1)) : 1;
    I += (tau * di) / n; Z += ((1 - tau) * h + tau * dz) / n;
    const sc = 1 - I / Rmax;
    if (sc * Rmax < rHole) break;
    const b = b0 + (m % n), bx = g.x[b] - p.cx, by = g.y[b] - p.cy, rb = Math.hypot(bx, by) || 1, i = N++;
    // šavovi: linija se naizmenično malo zavlači u prethodni krug i bolje se drži
    const stc = st > 0 && tau > 0.5 ? (st * Math.max(0, Math.sin((TAU * stN * m) / n))) / rb : 0;
    x[i] = p.cx + bx * (sc + stc); y[i] = p.cy + by * (sc + stc); z[i] = zA + h + shM + (shape[m % n] - shM) * sc + Z - h / n;
    t[i] = h; prev[i] = i - n; lay[i] = lay0 + u;
    const rr = rb * sc;
    vq[i] = vMin + (v - vMin) * clamp(rr / 8, 0, 1); fq[i] = flow;
    if (wA) wA[i] = w;
    if (z[i] > zEnd) zEnd = z[i];
  }
  if (N - N0 < n) return g;
  const cut = (a) => a.slice(0, N), nRev = Math.ceil(N / n), rw = new Uint8Array(nRev);
  rw.set(g.revWall.subarray(0, Math.min(g.revWall.length, nRev)));
  const out = Object.assign({}, g, { x: cut(x), y: cut(y), z: cut(z), t: cut(t), lay: cut(lay), prev: cut(prev), vq: cut(vq), fq: cut(fq), revWall: rw });
  if (wA) out.w = cut(wA);
  if (rel) out.rel = cut(rel);
  out.loops = g.loops + (N - N0) / n;
  out.noOvhFrom = N0;
  out.fanLay = { from: Math.floor(lay0 + 1e-6) + 1, fan: clamp(p.roofFan, 0, 100) };
  out.roof = { from: N0, revs: Math.round((N - N0) / n), step: di, rise: dz, incl: clamp(p.roofIncline, 0, 75), zEnd, hole: rHole > 0.6 * w + 1e-6 ? rHole : 0, span: Rmax - rHole, z0: zTop0 };
  return out;
}
// Oblik gornje ivice: najviša tačka ostaje na visini H, a ivica se spušta za najviše rimTopAmp (slojevi tu postaju tanji, nikad deblji).
// Zona se bira sama: najtanji sloj (h · (1 − 1,5 · spust / zona)) ostaje iznad preporučenog minimuma. Vraća { dh(ugao), zs, zt, max } ili null.
function rimTopFn(p, S, z0D, zTopD) {
  if (!p.rimTop || p.rimTop === 'flat') return null;
  const h = clamp(p.layer, 0.04, 1), a = Math.max(0, p.rimTopAmp), a0 = p.rimTopAngle * DEG, Nl = Math.max(1, Math.round(p.rimTopN)), dip = (c) => (-a * (1 - c)) / 2;
  let dh = null;
  if (p.rimTop === 'slant') dh = (th) => dip(Math.cos(th - a0));
  else if (p.rimTop === 'saddle') dh = (th) => dip(Math.cos(2 * (th - a0)));
  else if (p.rimTop === 'waves') dh = (th) => dip(Math.cos(Nl * (th - a0)));
  else if (p.rimTop === 'stl' && S.stlRim) dh = (th) => Math.min(0, S.stlRim(th) - p.H);
  if (!dh) return null;
  let max = 0;
  for (let q = 0; q < 720; q++) max = Math.max(max, Math.abs(dh((TAU * q) / 720)));
  if (!(max > 0.01)) return null;
  const tLo = Math.max(0.06, 0.45 * h), auto = Math.max(10, (1.5 * max) / (0.95 * Math.max(0.05, 1 - tLo / h)));
  const zt = Math.max(2, Math.min(zTopD - z0D, p.rimTopZone > 0 ? p.rimTopZone : auto));
  return { dh, zs: zTopD - zt, zt, max };
}
// pruge debljine: koordinata duž spirale (sloj + deo kruga); q spiralnih pruga po krugu
function stripeFn(p) {
  const A = Math.max(1, Math.round(p.stripeA)), B = Math.max(1, Math.round(p.stripeB)), P = A + B, T = clamp(p.stripeTrans, 0.05, P / 2), q = Math.round(p.stripeSpiral);
  const wA = p.lineW, wB = clamp(p.stripeW, 0.2, 3);
  return (lay, fr) => {
    const s = lay + q * P * fr, u = ((s % P) + P) % P;
    const b = clamp(smooth((u - A) / T + 0.5) - smooth((u - P) / T + 0.5) + 1 - smooth(u / T + 0.5), 0, 1);
    return wA + (wB - wA) * b;
  };
}
// tanji slojevi na prepustu: iznad ugla ovhThinFrom sloj se tanji tako da korak ka spolja po sloju ostane kao na tom uglu
// (debljina · tan ugla = stalno), ali ne ispod ovhThinMin % sloja. Ugao je najveći nagib po obimu na svakih 0,5 mm visine.
function leanThin(p, S, z0, zTop, zs) {
  const dz = 0.5, nZ = Math.max(2, Math.ceil((zTop - z0) / dz) + 1), k = new Float32Array(nZ), from = clamp(p.ovhThinFrom, 5, 80), mn = p.ovhFlat ? 0.1 : clamp(p.ovhThinMin, 20, 100) / 100;
  for (let q = 0; q < nZ; q++) {
    const zc = z0 + q * dz + zs;
    let lean = 0;
    for (let a = 0; a < 36; a++) { const th = (TAU * a) / 36, d = S.base(th, zc + dz / 2) - S.base(th, zc - dz / 2), ang = Math.atan2(Math.abs(d), dz) / DEG; if (ang > lean) lean = ang; }
    k[q] = lean <= from ? 1 : Math.max(mn, Math.tan(from * DEG) / Math.tan(Math.min(89, lean) * DEG));
  }
  const sm = new Float32Array(nZ);
  for (let q = 0; q < nZ; q++) { let m = 1; for (let d = -2; d <= 2; d++) { const qq = q + d; if (qq >= 0 && qq < nZ && k[qq] < m) m = k[qq]; } sm[q] = m; }
  return (zb) => sm[clamp(Math.round((zb - z0) / dz), 0, nZ - 1)];
}

// Otvorena mreža kao jedna spirala. Linija vrhova U (po uglu) raste po krugu za g + 2A, a red je z = U(prethodni) + g + A·(1 + w):
// red uvek sedne na vrhove prethodnog reda tačno na dodiru g, i kad A i g rastu (ulaz talasa) ili opadaju (rub).
// Pri dnu (pun zid) i u ravnom rubu A = 0 i g = sloj, pa je to običan zid koji drži mrežu.
// Tačaka po krugu ima k·(2·okaca + 1), pa svaki čvor pada tačno na tačku putanje (tu idu kapi).
function generateMesh(p, S, assets, o) {
  const { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rampS, rMax, perMax } = o;
  const M = meshInfo(p), L = M.layers, seam = L === 1, rows = L > 1, sa = seamOf(p), wv = symWave(p.wave);
  // red sa kandžama umesto talasa: stopalo i plato kao deo talasa, luk i silazak sa svojim protokom
  const claw = p.meshRow === 'claw', cT = clamp(p.clawTop, 0, 45) / 100, cF = clamp(p.clawFoot, 0, 45) / 100, cK = clamp(p.clawSkew, 0, 100) / 50;
  const cArc = clamp(p.clawArcFlow, 30, 300) / 100, cDrop = clamp(p.clawDropFlow, 30, 300) / 100;
  // jedan sloj po redu: okaca + ½ talasa po krugu, pa je svaki krug pola talasa pomeren.
  // Mreža sa redovima od L slojeva: okaca + 1/(2L) talasa po krugu, pa se posle L krugova talas okrene; prvi sloj reda
  // se diže nad slojem ispod (dodir u čvoru), a ostali leže na njemu.
  const K2 = seam ? 2 * M.cells + 1 : 2 * L * M.cells + 1;
  const k = rows ? clamp(Math.ceil(perMax / K2 / p.seg), 1, Math.max(1, Math.floor(4000 / K2))) : clamp(Math.ceil(perMax / K2 / p.seg), 2, Math.max(2, Math.floor(4000 / K2)));
  const n = K2 * k, kL = k * L;
  // prvi sloj reda R je krug R·L; prelaz u njega i iz njega traje tri talasa (blago, da glava prođe), a dva prelaza na istom uglu se dopunjuju do celog sloja
  const bW = Math.max(4, Math.min(6 * kL, Math.floor(n / 2)));
  const betaR = (m, R) => clamp(smooth((m - R * L * n) / bW + 0.5) - smooth((m - (R * L + 1) * n) / bW + 0.5), 0, 1);
  const rin = Math.max(p.rampIn, 2 * M.A, 1), rf = rimFade(p), rout = rf > 0 ? Math.max(rf, 2 * M.A) : 0;
  const envM = (zd, zb) => {
    let e = clamp((zd - z0D - M.solid) / rin, 0, 1);
    if (rout > 0) e = Math.min(e, clamp((zTopD - zd) / rout, 0, 1));
    if (p.waveCurveOn) e *= curveOf(p, 'waveCurve')(zd / Math.max(1, p.H));
    if (sample) e *= clamp((zb - z0) / rampS, 0, 1);
    return smooth(e);
  };
  // nadvišenje vrha da nit sedne kad se ugne; toranj: četiri dela visine sa 0, ⅓, ⅔ i punim nadvišenjem
  const zM0 = z0D + M.solid + rin, zM1 = zTopD - rout;
  const overAt = M.over > 0 ? (M.overCal ? (zd) => (M.over * clamp(Math.floor((4 * (zd - zM0)) / Math.max(1, zM1 - zM0)), 0, 3)) / 3 : () => M.over) : null;
  const slow = M.slow;
  const revMax = Math.ceil((zTop - z0) / h) + 3, NN = (revMax + (ring ? 1 : 0)) * n + 1;
  const x = new Float64Array(NN), y = new Float64Array(NN), z = new Float64Array(NN), t = new Float64Array(NN), lay = new Float32Array(NN), prev = new Int32Array(NN).fill(-1);
  const me = new Float32Array(NN), drop = M.drop > 0 ? new Float32Array(NN) : null;
  // nadvišen vrh se slegne na zamišljenu visinu: debljina sledećeg reda se meri od nje
  const zDes = overAt ? new Float64Array(NN) : null;
  // oznake: 1 = oko čvora, 2 = oko vrha (spora zona i više materijala u čvoru)
  // (spora zona je zadati deo niti: pola oko čvorova, pola oko vrhova)
  const mw = slow > 0 || M.nodeFlow !== 1 ? new Uint8Array(NN) : null, zoneW = slow > 0 ? slow / 4 : 0.075;
  const fq = claw && (cArc !== 1 || cDrop !== 1) ? new Float32Array(NN) : null;
  let N = 0, last = -1;
  if (ring) {
    for (let j = 0; j < n; j++) {
      const i = N++, th = (TAU * j) / n + sa, rad = S.base(th, z0 + zs);
      x[i] = p.cx + rad * Math.cos(th); y[i] = p.cy + rad * Math.sin(th); z[i] = p.firstH; t[i] = p.firstH; lay[i] = -1;
    }
    last = 0;
  }
  const pre = ring ? n : 0, U = new Float64Array(n), ZR = new Float64Array(n);
  for (let j = 0; j < n; j++) U[j] = z0 + (h * (j - n)) / n;
  if (rows) ZR.set(U);
  // redovi: po uglu se pamti linija vrhova prethodnog reda (Uc), vrh materijala na početku reda (Tref) i dodir i amplituda reda.
  // Prvi sloj cilja apsolutnu visinu Uc + dodir + A·(1 + w), pa se odstupanja ne prenose iz reda u red.
  const Uc = rows ? Float64Array.from(U) : null, Tref = rows ? new Float64Array(n) : null, eRow = rows ? new Float64Array(n) : null;
  const gRow = rows ? new Float64Array(n) : null, ARow = rows ? new Float64Array(n) : null, rowAt = rows ? new Int32Array(n).fill(-1) : null;
  // uglovi pred šavom počinju svaki red jedan krug ranije (linija vrhova im je sloj niža); njihov nulti red je kao da je
  // počeo u krugu pre prvog. Amplituda i dodir reda računaju se na visini reda bez uspona spirale (spir), pa su isti
  // po celom krugu i linija vrhova ostaje neprekidna i preko šava.
  const spir = rows ? new Float64Array(n) : null;
  if (rows) for (let j = 0; j < n; j++) {
    if (betaR(j - n, 0) > 0) { rowAt[j] = 0; Uc[j] = U[j] - h; Tref[j] = U[j] - h; gRow[j] = h; }
    spir[j] = Uc[j] - (z0 - h);
  }
  let nodes = 0, done = false, eMax = 0;
  for (let r = 0; r < revMax && !done && N + n < NN; r++) {
    const start = N;
    const phR = rows ? (Math.PI * ((r * K2) % (2 * L))) / L : 0;
    for (let j = 0; j < n; j++) {
      const ph = rows ? phR + (Math.PI * j) / kL : (Math.PI * j) / k + Math.PI * r, th = (TAU * j) / n + sa;
      let w, cz = 0;
      if (claw) { const c = clawW(ph, cT, cF, cK); w = c[0]; cz = c[1]; } else w = waveFn(wv, ph + Math.PI / 2);
      let zz, e, rad, b = 1;
      if (rows) {
        // prvi sloj reda cilja visinu Uc + dodir + A·(1 + w): doline sedaju na vrhove reda ispod; ostali slojevi leže na njemu.
        // Oko šava se prvi sloj deli na dva kruga (težine b i 1 − b), a zbir je uvek jedan prvi sloj i L − 1 običnih.
        const zP = ZR[j];
        if (zP + h > zTop + 1e-9) { done = true; break; }
        const m = r * n + j, R0 = Math.floor(m / (L * n)), bA = betaR(m, R0), bB = betaR(m, R0 + 1), R = bB > bA ? R0 + 1 : R0;
        b = Math.max(bA, bB);
        if (b > 0 && R !== rowAt[j]) {
          if (rowAt[j] >= 0) Uc[j] += gRow[j] + 2 * ARow[j] + (L - 1) * h;
          rowAt[j] = R; Tref[j] = zP;
          const zRow = Uc[j] - spir[j] + h, eR = envM(zRow + zs, zRow);
          eRow[j] = eR; gRow[j] = h + (M.node - h) * eR; ARow[j] = M.A * eR;
        }
        e = eRow[j];
        const zd = zP + (b > 0 ? b * (Uc[j] + gRow[j] + ARow[j] * (1 + w) - Tref[j]) : 0) + (1 - b) * h, ov = overAt && b > 0 ? overAt(zd + zs) * e * b : 0;
        ZR[j] = zd; zz = zd + (ov ? ov * ((1 + w) / 2) ** 3 : 0);
        rad = S.base(th, zd + zs);
      } else {
        // jedan sloj po redu: dolina sedne na vrh prethodnog reda (čvor), između ide kroz vazduh
        e = envM(U[j] + h + zs, U[j] + h);
        const g = h + (M.node - h) * e, A = M.A * e, zb = U[j] + g;
        if (zb > zTop + 1e-9) { done = true; break; }
        const ov = overAt ? overAt(zb + zs) * e : 0;
        ZR[j] = zb + A * (1 + w);
        zz = ZR[j] + (ov ? ov * ((1 + w) / 2) ** 3 : 0);
        U[j] = zb + 2 * A;
        rad = S.base(th, ZR[j] + zs);
      }
      const i = N++;
      x[i] = p.cx + rad * Math.cos(th); y[i] = p.cy + rad * Math.sin(th); z[i] = zz;
      const pv = last >= 0 ? last + j : -1;
      if (zDes) { zDes[i] = ZR[j]; prev[i] = pv; t[i] = pv >= 0 ? zz - zDes[pv] : zz - z0; }
      else { prev[i] = pv; t[i] = pv >= 0 ? zz - z[pv] : zz - z0; }
      lay[i] = r + j / n; me[i] = e;
      if (e > eMax) eMax = e;
      if (fq && e > 0.3 && b > 0.5 && cz > 2) fq[i] = cz === 3 ? cArc : cDrop;
      if (mw && e > 0.3 && b > 0.5) { const ps = ((ph % TAU) + TAU) % TAU, dT = Math.abs(ps - Math.PI) / TAU, dC = Math.min(ps, TAU - ps) / TAU; mw[i] = dT < zoneW ? 1 : dC < zoneW ? 2 : 0; }
      if (drop && (rows ? b > 0.99 && (r * n + j) % (2 * kL) === kL : j % k === 0 && ((j / k + r) & 1) === 1)) {
        const dv = M.drop * smooth((e - 0.5) / 0.4);
        if (dv > 0.02 * M.drop) { drop[i] = dv; nodes++; }
      }
    }
    last = start;
  }
  const cut = (a) => a.slice(0, N);
  let overhang = 0, ovhZ = z0, ovhTh = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let pr = S.base(th, z0 + zs);
    for (let q = 1; q <= 120; q++) {
      const za = z0 + ((zTop - z0) * (q - 1)) / 120, zc = z0 + ((zTop - z0) * q) / 120, r2 = S.base(th, zc + zs);
      const ang = Math.atan2(Math.abs(r2 - pr), zc - za) / DEG;
      if (ang > overhang) { overhang = ang; ovhZ = (za + zc) / 2; ovhTh = th; }
      pr = r2;
    }
  }
  const bottom = own ? buildBottom(p, S) : null, lam = perMax / (seam ? M.cells + 0.5 : M.cells + 1 / (2 * L));
  return {
    p, x: cut(x), y: cut(y), z: cut(z), t: cut(t), lay: cut(lay), prev: cut(prev), revWall: new Uint8Array(Math.ceil(N / n) + 1), n, L: n, rpl: 1, pre, z0, zTop, zs, dwEnd: 0,
    loops: (N - pre) / n, dw: false, rOut: rMax + Math.max(p.lineW, M.d) / 2, overhang, ovhZ, ovhTh, reliefStep: 0, reliefStepZ: 0, reliefStepI: -1, rel: null, bottom,
    textActive: false, texActive: false, stlActive: S.stl, stlLoss: S.stl && assets.stl ? assets.stl.lossFrac || 0 : 0, sample,
    me: cut(me), drop: drop ? cut(drop) : null, mw: mw ? cut(mw) : null, fq: fq ? cut(fq) : null, seam: sa || 0,
    mesh: Object.assign({}, M, { n, k, nodes, eMax, cellW: lam, holeH: Math.max(0, 2 * M.pitch - M.node - M.d), bridge: Math.hypot(lam / 2, 2 * M.A), claw }),
  };
}

// Šare u ravni sloja (XY): radijalna mreža, ljuske i trake, kovrdže. Slojevi su ravna spirala sa usponom sloja, a linija se
// pomera napolje i unutra ili pravi petlje. Faza talasa zavisi od neprekidne koordinate sloja u = krug + j/n, ili se menja
// po redovima uz kratak prelaz na početku reda, pa na šavu nema skoka.
function generateRadial(p, S, assets, o) {
  const { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rampS, rMax, perMax } = o;
  const M0 = meshInfo(p), curls = M0.kind === 'curls', L = M0.layers, sa = seamOf(p);
  const plain = curls ? 0 : clamp(Math.round(p.radPlain), 0, 20), Lc = L + plain;
  const cells = curls ? Math.max(3, Math.round(perMax / clamp(p.curlLen, 0.6, 30))) : M0.cells, M = Object.assign({}, M0, { cells });
  const lam = perMax / cells, R0 = perMax / TAU, sF = curls ? clamp(p.curlShift, 0, 100) / 100 : clamp(p.radShift, 0, 100) / 100;
  // tkanje po maski: bela = susedni slojevi pomereni (mreža), crna = slojevi jedan nad drugim (rebra)
  const wm = !curls && p.radWeaveMask ? maskRaw(p, assets, z0D, zTopD, true) : null;
  const rnd = !curls && p.radRandom > 0 ? clamp(p.radRandom, 0, 100) / 100 : 0;
  const hashR = (row) => { let q = (Math.imul(row + 11, 374761393) + Math.floor(p.radSeed) * 668265263) | 0; q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296 - 0.5; };
  // neprekidna faza (bez redova): ceo broj talasa + pomeraj po krugu; inače ceo broj talasa i pomeraj na početku reda
  const pat = curls ? 'all' : p.radScalePat, cont = curls || (Lc === 1 && !wm && !rnd && pat === 'all'), outOnly = !curls && (p.radOut || pat !== 'all');
  let k, n;
  if (curls) {
    // petlja traži bar 10 tačaka; kod visokih predmeta broj tačaka po petlji se smanjuje da putanja ne pređe oko 700 hiljada tačaka
    k = clamp(Math.ceil(lam / Math.max(0.15, p.seg / 3)), 12, 20);
    const revs = Math.max(1, Math.ceil((zTop - z0) / h));
    if (revs * cells * k > 700000) k = Math.max(10, Math.floor(700000 / (revs * cells)));
    if (cells * k > 4000) k = Math.max(8, Math.floor(4000 / cells));
    n = cells * k;
  }
  else { const K2 = cont ? 2 * cells + 1 : 2 * cells; k = clamp(Math.ceil(perMax / K2 / p.seg), 2, Math.max(2, Math.floor(4000 / K2))); n = K2 * k; }
  const rin = Math.max(p.rampIn, 2 * M.A, 1), rf = rimFade(p), rout = rf > 0 ? Math.max(rf, 2 * M.A) : 0;
  const envM = (zd, zb) => {
    let e = clamp((zd - z0D - M.solid) / rin, 0, 1);
    if (rout > 0) e = Math.min(e, clamp((zTopD - zd) / rout, 0, 1));
    if (p.waveCurveOn) e *= curveOf(p, 'waveCurve')(zd / Math.max(1, p.H));
    if (sample) e *= clamp((zb - z0) / rampS, 0, 1);
    return smooth(e);
  };
  const trN = Math.max(2, Math.round(Lc > 1 ? n * 0.25 : (2 * n) / cells));
  const tw = curls ? 0 : Math.tan(clamp(p.radTwist, -60, 60) * DEG), twH = Math.max(2, p.radTwistH), zig = p.radTwistMode === 'zigzag';
  const flowF = !curls && p.radFlow > 0 ? maskLayer('noise', { scale: Math.max(5, p.radFlowSize), seed: Math.floor(p.radSeed) + 17 }, p, assets, z0D, zTopD) : null, flowK = flowF ? (TAU * p.radFlow) / lam : 0;
  const sink = curls ? 0 : clamp(p.radSink, 0, 5), bulge = clamp(p.radBulge, -80, 200) / 100, pSize = Math.max(2, Math.round(p.radScaleSize)), pInv = !!p.radScaleInv;
  const patOn = (c, row) => {
    let on = true;
    if (pat === 'diag') on = (((c + row) % pSize) + pSize) % pSize < pSize / 2;
    else if (pat === 'zigzag') { const m = ((row % (2 * pSize)) + 2 * pSize) % (2 * pSize), tz = Math.abs(m - pSize); on = (((c + tz) % pSize) + pSize) % pSize < pSize / 2; }
    else if (pat === 'diamonds') on = Math.abs((((c % pSize) + pSize) % pSize) - pSize / 2) + Math.abs((((row % pSize) + pSize) % pSize) - pSize / 2) < pSize / 2;
    return on !== pInv;
  };
  const rowPh = (row) => (wm ? 0 : TAU * sF * row) + (rnd ? TAU * rnd * hashR(row) : 0);
  const revMax = Math.ceil((zTop - z0) / h) + 3, NN = (revMax + (ring ? 1 : 0)) * n + 1;
  const x = new Float64Array(NN), y = new Float64Array(NN), z = new Float64Array(NN), t = new Float64Array(NN), lay = new Float32Array(NN), prev = new Int32Array(NN).fill(-1), me = new Float32Array(NN);
  let N = 0, last = -1;
  if (ring) {
    for (let j = 0; j < n; j++) {
      const i = N++, th = (TAU * j) / n + sa, rad = S.base(th, z0 + zs);
      x[i] = p.cx + rad * Math.cos(th); y[i] = p.cy + rad * Math.sin(th); z[i] = p.firstH; t[i] = p.firstH; lay[i] = -1;
    }
    last = 0;
  }
  const pre = ring ? n : 0;
  let done = false, eMax = 0, radMax = 0;
  for (let r = 0; r < revMax && !done && N + n < NN; r++) {
    const start = N, row = Math.floor(r / Lc), q = r % Lc;
    for (let j = 0; j < n; j++) {
      const u = r + j / n, th0 = (TAU * j) / n, th = th0 + sa, zz = z0 + h * u;
      if (zz > zTop + 1e-9) { done = true; break; }
      const e = envM(zz + zs, zz), bl = !cont && q === 0 && row > 0 && j < trN ? 1 - smooth(j / trN) : 0;
      let ph = cells * th0;
      if (cont) ph += TAU * sF * u;
      else if (wm) { const sg = (row % 2 ? 1 : -1) * (1 - 2 * bl); ph += sg * Math.PI * sF * wm(th, zz + zs); }
      else { const pc = rowPh(row); ph += bl > 0 ? pc - (pc - rowPh(row - 1)) * bl : pc; }
      if (tw) { const dz = zz - z0, m2 = ((dz % (2 * twH)) + 2 * twH) % (2 * twH); ph -= (cells * tw * (zig ? twH - Math.abs(m2 - twH) : dz)) / R0; }
      if (flowF) ph += flowK * (2 * flowF(th, zz + zs) - 1);
      const rb = S.base(th, zz + zs);
      let rad, tha = th;
      if (curls) {
        // petlja: krug prečnika širine kovrdže koji dodiruje zid i ide napolje (ili unutra)
        const a = M.A * e, dir = p.curlIn ? -1 : 1;
        rad = rb + dir * a * (1 - Math.cos(ph)); tha = th + (a * Math.sin(ph)) / Math.max(5, rb);
      } else {
        const w = waveFn(p.wave, ph + Math.PI / 2);
        // unutar reda: zaobljena ljuska se smanjuje, ispupčenje je najveće u sredini; ravni krugovi između redova nemaju pomeraj
        let K = 1;
        if (L > 1) { const f = Math.min(1, (q + j / n) / L); if (p.radShape === 'round') K = 1 - f * f; if (bulge) K *= Math.max(0, 1 + bulge * Math.sin(Math.PI * f)); }
        if (q >= L) K = q === L && j < trN ? K * (1 - smooth(j / trN)) : 0;
        if (bl > 0 && (p.radShape === 'round' || plain > 0) && Lc > 1) K *= 1 - bl;
        if (pat !== 'all') { const c = Math.floor((ph + Math.PI) / TAU), cm = ((c % cells) + cells) % cells; K *= bl > 0 ? (patOn(cm, row) ? 1 - bl : 0) + (patOn(cm, row - 1) ? bl : 0) : patOn(cm, row) ? 1 : 0; }
        rad = rb + M.A * e * K * (outOnly ? 1 + w : w) - (sink ? sink * e * (K > 0 ? 1 : 0) * ((1 - w) / 2) ** 4 : 0);
      }
      if (rad > radMax) radMax = rad;
      const i = N++;
      x[i] = p.cx + rad * Math.cos(tha); y[i] = p.cy + rad * Math.sin(tha); z[i] = zz;
      const pv = last >= 0 ? last + j : -1;
      prev[i] = pv; t[i] = pv >= 0 ? zz - z[pv] : zz - z0;
      lay[i] = u; me[i] = e;
      if (e > eMax) eMax = e;
    }
    last = start;
  }
  const cut = (a) => a.slice(0, N);
  let overhang = 0, ovhZ = z0, ovhTh = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let pr = S.base(th, z0 + zs);
    for (let q = 1; q <= 120; q++) {
      const za = z0 + ((zTop - z0) * (q - 1)) / 120, zc = z0 + ((zTop - z0) * q) / 120, r2 = S.base(th, zc + zs);
      const ang = Math.atan2(Math.abs(r2 - pr), zc - za) / DEG;
      if (ang > overhang) { overhang = ang; ovhZ = (za + zc) / 2; ovhTh = th; }
      pr = r2;
    }
  }
  const bottom = own ? buildBottom(p, S) : null;
  return {
    p, x: cut(x), y: cut(y), z: cut(z), t: cut(t), lay: cut(lay), prev: cut(prev), revWall: new Uint8Array(Math.ceil(N / n) + 1), n, L: n, rpl: 1, pre, z0, zTop, zs, dwEnd: 0,
    loops: (N - pre) / n, dw: false, rOut: Math.max(rMax, radMax) + p.lineW / 2, overhang, ovhZ, ovhTh, reliefStep: 0, reliefStepZ: 0, reliefStepI: -1, rel: null, bottom,
    textActive: false, texActive: false, stlActive: S.stl, stlLoss: S.stl && assets.stl ? assets.stl.lossFrac || 0 : 0, sample,
    me: cut(me), drop: null, mw: null, seam: sa || 0, weaveMissing: !!p.radWeaveMask && !curls && !wm,
    mesh: Object.assign({}, M, { n, k, nodes: 0, eMax, cellW: cont && !curls ? perMax / (cells + sF) : lam, holeH: L * h, bridge: lam / 2, trN, shift: sF, plain, pat, outOnly, weave: !!wm }),
  };
}
// Pruge sa ravnom osnovom: pruga od N slojeva počinje ravno, u poslednjim slojevima talas raste samo naviše (doline ostaju
// ravne), a sledeća pruga počinje ravnom linijom koja leži na vrhovima; između vrhova ostaju otvori. Visina zavisi od
// neprekidne koordinate sloja u, a vrh talasa je na šavu, pa spirala nema skok ni na prelazu iz pruge u prugu.
function generateRibs(p, S, assets, o) {
  const { sample, own, ring, h, z0, zTop, zs, z0D, zTopD, rampS, rMax, perMax } = o;
  const M = meshInfo(p), NL = M.layers, G = Math.min(M.grow, NL - 2), cells = M.cells, sa = seamOf(p), wv = p.wave;
  const k = clamp(2 * Math.ceil(perMax / cells / p.seg / 2), 8, Math.max(8, 2 * Math.floor(2000 / cells))), n = cells * k;
  const rin = Math.max(p.rampIn, 1), rf = rimFade(p), rout = rf > 0 ? Math.max(rf, 2 * M.A) : 0;
  const envS = (zb) => {
    let e = clamp((zb + zs - z0D - M.solid) / rin, 0, 1);
    if (rout > 0) e = Math.min(e, clamp((zTopD - (zb + zs) - (NL * h + 2 * M.A)) / rout, 0, 1));
    if (p.waveCurveOn) e *= curveOf(p, 'waveCurve')((zb + zs) / Math.max(1, p.H));
    if (sample) e *= clamp((zb - z0) / rampS, 0, 1);
    return smooth(e);
  };
  // osnove pruga: svaka sledeća je viša za N slojeva i punu visinu talasa prethodne
  const Zs = [z0], As = [];
  for (let s = 0; s < 5000; s++) { const A = M.A * envS(Zs[s]); As.push(A); const nz = Zs[s] + NL * h + 2 * A; if (nz > zTop + 1e-9) break; Zs.push(nz); }
  const nS = As.length, revMax = nS * NL + 2, NN = (revMax + (ring ? 1 : 0)) * n + 1;
  const x = new Float64Array(NN), y = new Float64Array(NN), z = new Float64Array(NN), t = new Float64Array(NN), lay = new Float32Array(NN), prev = new Int32Array(NN).fill(-1), me = new Float32Array(NN);
  let N = 0, last = -1;
  if (ring) {
    for (let j = 0; j < n; j++) {
      const i = N++, th = (TAU * j) / n + sa, rad = S.base(th, z0 + zs);
      x[i] = p.cx + rad * Math.cos(th); y[i] = p.cy + rad * Math.sin(th); z[i] = p.firstH; t[i] = p.firstH; lay[i] = -1;
    }
    last = 0;
  }
  const pre = ring ? n : 0;
  let done = false, eMax = 0, bridges = 0;
  for (let r = 0; r < revMax && !done && N + n < NN; r++) {
    const start = N;
    for (let j = 0; j < n; j++) {
      const u = r + j / n, s = Math.min(nS - 1, Math.floor(u / NL)), v = u - s * NL, th0 = (TAU * j) / n, th = th0 + sa;
      // talas raste kroz G slojeva i pun je ceo poslednji krug pruge; vrh talasa je na uglu šava
      const A = As[s], a = A * clamp((v - (NL - G - 1)) / G, 0, 1), w = waveFn(wv, cells * th0 + Math.PI / 2);
      const zz = Zs[s] + h * v + a * (1 + w);
      if (Zs[s] + h * v > zTop + 1e-9) { done = true; break; }
      const rad = S.base(th, Zs[s] + h * v + zs), i = N++;
      x[i] = p.cx + rad * Math.cos(th); y[i] = p.cy + rad * Math.sin(th); z[i] = zz;
      const pv = last >= 0 ? last + j : -1;
      prev[i] = pv; t[i] = pv >= 0 ? zz - z[pv] : zz - z0;
      lay[i] = u;
      // prvi krug pruge ide kroz vazduh između vrhova prethodne
      const air = s > 0 && v < 1 && As[s - 1] > 0.05 ? As[s - 1] / Math.max(0.05, M.A) : 0;
      me[i] = air; if (air > eMax) eMax = air;
      if (air > 0.3 && j % k === k / 2) bridges++;
    }
    last = start;
  }
  const cut = (a) => a.slice(0, N);
  let overhang = 0, ovhZ = z0, ovhTh = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let pr = S.base(th, z0 + zs);
    for (let q = 1; q <= 120; q++) {
      const za = z0 + ((zTop - z0) * (q - 1)) / 120, zc = z0 + ((zTop - z0) * q) / 120, r2 = S.base(th, zc + zs);
      const ang = Math.atan2(Math.abs(r2 - pr), zc - za) / DEG;
      if (ang > overhang) { overhang = ang; ovhZ = (za + zc) / 2; ovhTh = th; }
      pr = r2;
    }
  }
  const bottom = own ? buildBottom(p, S) : null, lam = perMax / cells;
  return {
    p, x: cut(x), y: cut(y), z: cut(z), t: cut(t), lay: cut(lay), prev: cut(prev), revWall: new Uint8Array(Math.ceil(N / n) + 1), n, L: n, rpl: 1, pre, z0, zTop, zs, dwEnd: 0,
    loops: (N - pre) / n, dw: false, rOut: rMax + p.lineW / 2, overhang, ovhZ, ovhTh, reliefStep: 0, reliefStepZ: 0, reliefStepI: -1, rel: null, bottom,
    textActive: false, texActive: false, stlActive: S.stl, stlLoss: S.stl && assets.stl ? assets.stl.lossFrac || 0 : 0, sample,
    me: cut(me), drop: null, mw: null, seam: sa || 0,
    mesh: Object.assign({}, M, { n, k, nodes: bridges, eMax, cellW: lam, holeH: 2 * M.A, bridge: lam, stripes: nS, grow: G }),
  };
}

// Kapi u stubovima: pun zid pri dnu, pa po krugu nb kapi. Kap: dizna stoji i polako se diže dok istiskuje stalnim protokom;
// zatim brzo skoči do sledećeg stuba i istim protokom izvuče tanku nit. Stubovi idu pravo, nagnuto, cik-cak, talasasto
// ili u parovima koji se ukrštaju (dijamanti, kapljice). Na vrhu ravne linije zatvaraju stubove.
function generateBlobs(p, S, assets, o) {
  const { sample, own, ring, h, z0, zTop, zs, rMax, perMax } = o;
  const B = blobInfo(p, perMax), nW = clamp(Math.ceil(perMax / p.seg), 64, 4000), w = p.lineW, nb = B.nb, sa = seamOf(p);
  const X = [], Y = [], Z = [], T = [], LAY = [], PREV = [], ME = [], DROP = [], RS = [], SVOL = [], SFLOW = [], SV = [];
  const add = (x, y, zz, t, lay, prev, me, drop, vol, flow, v) => {
    if (X.length) { SVOL.push(vol); SFLOW.push(flow); SV.push(v); }
    X.push(x); Y.push(y); Z.push(zz); T.push(t); LAY.push(lay); PREV.push(prev); ME.push(me); DROP.push(drop);
  };
  const at = (th, zz) => { const r = S.base(th, zz + zs); return [p.cx + r * Math.cos(th), p.cy + r * Math.sin(th), r]; };
  const lxyTo = (x, y) => (X.length ? Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]) : 0);
  let pre = 0, lastStart = -1;
  if (ring) {
    RS.push(0);
    for (let j = 0; j < nW; j++) { const th = (TAU * j) / nW + sa, q = at(th, z0); add(q[0], q[1], p.firstH, p.firstH, -1, -1, 0, 0, w * p.firstH * lxyTo(q[0], q[1]), NaN, p.firstV); }
    pre = nW; lastStart = 0;
  }
  // pun zid pri dnu
  const roomTop = (B.top + 0.75) * h + Math.max(0.05, B.rise) + B.blobH + h;
  const zA = Math.min(z0 + Math.max(h, B.solid), Math.max(z0 + h, zTop - roomTop));
  let r = 0, zLast = z0;
  for (; r < 10000; r++) {
    if (z0 + h * r >= zA - 1e-9) break;
    const start = X.length;
    RS.push(start);
    for (let j = 0; j < nW; j++) {
      const th = (TAU * j) / nW + sa, zz = z0 + h * (r + j / nW), q = at(th, zz), pv = lastStart >= 0 ? lastStart + j : -1, t = pv >= 0 ? zz - Z[pv] : zz - z0;
      const tt = Math.max(0.05, t);
      add(q[0], q[1], zz, t, r + j / nW, pv, 0, 0, w * tt * lxyTo(q[0], q[1]), NaN, Math.min(p.vxy, p.flowMax / (w * tt)));
      zLast = zz;
    }
    lastStart = start;
  }
  const wallRevs = r, wallStart = lastStart;
  // stubovi kapi; vrhovi svih stubova se izravnaju na zEnd (poslednja kap je manja), iznad su ravne linije
  const base0 = zLast + h, rise = Math.max(0.05, B.rise), vBlob = rise / B.time;
  const zEnd = Math.max(base0 + rise, zTop - (B.top + 0.75) * h);
  const offMM = (kk, zb, rr) => {
    const u = (zb - base0) / Math.max(1, p.blobPeriod), A = p.blobAmp, sgn = kk % 2 ? -1 : 1, tri = (2 / Math.PI) * Math.asin(Math.sin(TAU * u));
    // dijamanti i kapljice: susedni stubovi se u čvoru preklope (0,8 prečnika kapi), ali dizna ne silazi u susednu kap
    const Ad = Math.min(A, Math.max(0, (B.spacing - 0.8 * B.d) / 2));
    switch (p.blobPattern) {
      case 'lean': return p.blobDrift * rr;
      case 'zigzag': return A * tri;
      case 'wave': return A * Math.sin(TAU * u);
      case 'diamonds': return sgn * Ad * tri;
      case 'drops': return sgn * Ad * Math.sin(TAU * u);
      default: return 0;
    }
  };
  const colIdx = new Int32Array(nb).fill(-1), fin = new Uint8Array(nb);
  let blobs = 0, blobT = 0, blobV = 0, rb = 0, left = nb, lastTop = -1;
  for (; rb < 100000 && left > 0; rb++) {
    const startRev = X.length;
    let started = false;
    for (let kk = 0; kk < nb; kk++) {
      if (fin[kk]) continue;
      let zb = base0 + B.blobH * (rb + kk / nb), rz = rise, f = 1;
      if (zb + rise > zEnd + 1e-9) {
        const top0 = colIdx[kk] >= 0 ? Z[colIdx[kk] + 1] : zLast;
        f = clamp((zEnd - top0) / B.blobH, 0, 1);
        fin[kk] = 1; left--;
        if (f < 0.15) continue;
        zb = Math.max(top0 + 0.1, zEnd - rise); rz = Math.max(0.05, zEnd - zb);
      }
      const thc = (TAU * (kk + 0.5)) / nb + sa, rr0 = S.base(thc, zb + zs), th = thc + offMM(kk, zb, rb) / Math.max(5, rr0);
      if (!started) { RS.push(startRev); started = true; }
      let pv = colIdx[kk] >= 0 ? colIdx[kk] + 1 : -1;
      if (pv < 0 && wallStart >= 0) {
        pv = wallStart + (Math.round((((((th - sa) / TAU) % 1) + 1) % 1) * nW) % nW);
        // zid je spirala sa usponom sloja, a kapi sa usponom kapi: bez ovoga bi prva kap kasnijih stubova visila iznad zida
        // (kap puni visinu od zida do svog vrha, pa joj je zapremina srazmerna toj visini)
        const top = zb + rz, zw = Z[pv], zb1 = Math.min(zb, zw + clamp(B.blobH - rise, 0.1, 2 * h + 0.2));
        if (zb1 < zb - 1e-9 && top > zb1 + 0.05) { f *= clamp((top - zw) / B.blobH, 1, 3); zb = zb1; rz = top - zb1; }
      }
      const q = at(th, zb);
      // skok do baze kapi (stalan protok vuče tanku nit), pa kap dok se dizna polako diže
      add(q[0], q[1], zb, pv >= 0 ? zb - Z[pv] : h, wallRevs + rb + kk / nb, pv, 1, 0, NaN, B.flow, B.hopV);
      colIdx[kk] = X.length - 1;
      const bv = B.vol * f, bt = B.time * f;
      add(q[0], q[1], zb + rz, rz, wallRevs + rb + (kk + 0.5) / nb, X.length - 1, 1, bv, bv, NaN, rz / bt);
      lastTop = X.length - 1;
      blobs++; blobT += bt; blobV += bv;
    }
  }
  // ravne linije na vrhu spajaju stubove; počinju kod poslednjeg stuba, prva premošćava sporo
  if (B.top > 0 && lastTop >= 0) {
    const th0 = Math.atan2(Y[lastTop] - p.cy, X[lastTop] - p.cx), lr = wallRevs + rb;
    for (let c = 0; c < B.top; c++) {
      const start = X.length;
      RS.push(start);
      for (let j = 0; j < nW; j++) {
        const th = th0 + (TAU * (j + 1)) / nW, zz = zEnd + 0.75 * h + h * (c + j / nW), q = at(th, zz);
        let pv = -1, best = Infinity;
        if (c === 0) for (let kk = 0; kk < nb; kk++) { const ci = colIdx[kk]; if (ci < 0) continue; const d = Math.hypot(X[ci] - q[0], Y[ci] - q[1]); if (d < best) { best = d; pv = ci + 1; } }
        else pv = start - nW + j;
        const t = pv >= 0 ? clamp(zz - Z[pv], 0.05, 2 * h) : h;
        add(q[0], q[1], zz, t, lr + c + j / nW, pv, 0, 0, w * h * lxyTo(q[0], q[1]), NaN, c ? Math.min(p.vxy, 30) : clamp(p.meshV, 1, 60));
      }
    }
  }
  const N = X.length;
  let overhang = 0, ovhZ = z0, ovhTh = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let pr = S.base(th, z0 + zs);
    for (let qz = 1; qz <= 120; qz++) {
      const za = z0 + ((zTop - z0) * (qz - 1)) / 120, zc = z0 + ((zTop - z0) * qz) / 120, r2 = S.base(th, zc + zs);
      const ang = Math.atan2(Math.abs(r2 - pr), zc - za) / DEG;
      if (ang > overhang) { overhang = ang; ovhZ = (za + zc) / 2; ovhTh = th; }
      pr = r2;
    }
  }
  const bottom = own ? buildBottom(p, S) : null, nMax = Math.max(nW, 2 * nb);
  return {
    p, x: Float64Array.from(X), y: Float64Array.from(Y), z: Float64Array.from(Z), t: Float64Array.from(T), lay: Float32Array.from(LAY), prev: Int32Array.from(PREV),
    revWall: new Uint8Array(RS.length + 1), n: nMax, L: nW, rpl: 1, pre, z0, zTop, zs, dwEnd: 0, loops: RS.length - (ring ? 1 : 0), dw: false,
    rOut: rMax + Math.max(w, B.d) / 2, overhang, ovhZ, ovhTh, reliefStep: 0, reliefStepZ: 0, reliefStepI: -1, rel: null, bottom,
    textActive: false, texActive: false, stlActive: S.stl, stlLoss: S.stl && assets.stl ? assets.stl.lossFrac || 0 : 0, sample,
    me: Float32Array.from(ME), drop: Float32Array.from(DROP), revStart: Int32Array.from(RS), seam: sa || 0,
    seg: { vol: Float32Array.from(SVOL), flow: Float32Array.from(SFLOW), v: Float32Array.from(SV) },
    mesh: Object.assign({}, B, { n: nMax, k: 1, cells: nb, nodes: blobs, blobT, blobV, zEnd, eMax: blobs ? 1 : 0, cellW: B.spacing, holeH: B.blobH, bridge: B.spacing, pitch: B.blobH, aStrand: B.thread, A: 0, node: 0, layers: 1 }),
  };
}

function buildBottom(p, S, opt) {
  const w = p.lineW, nB = Math.max(1, 1 + Math.round((p.bottomH - p.firstH) / p.layer));
  const hR = nB > 1 ? (p.bottomH - p.firstH) / (nB - 1) : 0;
  // pun predmet: iznad dna slojevi sa perimetrima i ispunom do vrha; poslednjih nekoliko su pune kore
  const sol = opt && opt.solid ? opt.solid : null, nS = sol ? sol.n : 0, hS = sol ? sol.h : 0, nL = nB + nS;
  const NB = sol ? 360 : 720, sm = seamOf(p), wavy = opt && opt.wavy ? opt.wavy : null;
  // talasasta površina: mod(x, y) = pomeraj gornje površine na tom mestu; sloj dobija svoj deo
  let modK = 0, modT = 0, modF = null;
  const rWall = (th) => S.base(th, p.bottomH);
  // kružno dno: krug malo širi od najšireg dela zida na dnu; zid stoji na njemu i kad presek ima šiljke ili nabore
  let circleR = 0;
  if (p.bottomShape === 'circle') { for (let j = 0; j < NB; j++) circleR = Math.max(circleR, S.base((TAU * j) / NB, p.bottomH)); circleR += Math.max(0, p.bottomMargin); }
  // pravi obris iz STL-a: dno prati isti obris kao zid (i nabore)
  const C = !circleR && contourOn(p, S) ? S.cpt : null;
  const X = [], Y = [], Z = [], T = [], K = [], V = [], LS = [], LZ = [], LH = [];
  let topRing = null;
  const SPR = [], SLP = [];
  let slowed = 0;
  let slL = 0;
  const pushP = (x, y, z, t, k, v) => {
    if (modF && modK) {
      const m = modF(x, y); z += m * modK; t = Math.max(0.04, t + m * modT);
      if (k) { const q = X.length - 1, d = Math.hypot(x - X[q], y - Y[q]); if (d > 0.2) { const sl = Math.abs(z - Z[q]) / d; if (sl > slL) slL = sl; } }
    }
    X.push(x); Y.push(y); Z.push(z); T.push(t); K.push(k); V.push(v);
  };
  let minOuter = Infinity, np = false, skinLayers = 0;
  for (let l = 0; l < nL; l++) {
    const body = l >= nB, skin = body && l >= nL - sol.top, sparse = body && !skin;
    const zl = l === 0 ? p.firstH : body ? p.bottomH + (l - nB + 1) * hS : p.firstH + l * hR, tl = l === 0 ? p.firstH : body ? hS : hR;
    if (l) SLP.push(slL);
    slL = 0;
    LS.push(X.length); LZ.push(zl); LH.push(tl); SPR.push(sparse ? 1 : 0);
    // talasasto dno: slojevi iznad prvog dele talas; pun predmet: kore pri vrhu dele oblik gornje površine
    modK = 0; modT = 0; modF = null;
    if (wavy && !body && l > 0 && nB > 1) { modK = l / (nB - 1); modT = 1 / (nB - 1); modF = (x, y) => { const dx = x - p.cx, dy = y - p.cy, th = Math.atan2(dy, dx), f = smooth(clamp((Math.hypot(dx, dy) / Math.max(1, rWall(th)) - wavy.flat) / Math.max(0.02, 1 - wavy.flat), 0, 1)); return f > 0 ? f * opt.zo(th) : 0; }; }
    if (skin && sol.top > 0 && sol.zo) { const q = l - (nL - sol.top) + 1; modK = q / sol.top; modT = 1 / sol.top; modF = sol.zo; }
    if (modF) np = true;
    if (skin) skinLayers++;
    const push = pushP;
    const vP = Math.min(l === 0 ? p.firstV : body ? Math.min(sol.v, skin ? sol.skinV : 1e9) : Math.min(p.vxy, 60), p.flowMax / (w * tl));
    const vI = Math.min(l === 0 ? Math.min(2.5 * p.firstV, 80) : skin ? sol.skinV : body ? Math.min(1.5 * sol.v, 200) : Math.min(2 * p.vxy, 150), p.flowMax / (w * tl));
    const ring = (fr) => { const a = []; for (let j = 0; j <= NB; j++) { const th = (TAU * j) / NB + sm, r = fr(th); a.push([p.cx + r * Math.cos(th), p.cy + r * Math.sin(th)]); } return a; };
    const ringC = (iw) => { const a = []; for (let j = 0; j <= NB; j++) { const q = C((((j / NB + sm / TAU) % 1) + 1) % 1, zl, iw); a.push([p.cx + q[0], p.cy + q[1]]); } return a; };
    const rOutF = (th) => (circleR && !body ? circleR : body ? S.rc(th, zl) : S.base(th, zl));
    const outer = C ? ringC(w) : ring((th) => { const r = rOutF(th); if (r < minOuter) minOuter = r; return r; });
    if (C) for (const q of outer) minOuter = Math.min(minOuter, Math.hypot(q[0] - p.cx, q[1] - p.cy));
    // spoljni perimetar poslednjeg sloja punog predmeta ide kao „zid" (štampa se poslednji)
    if (!(sol && l === nL - 1)) {
      push(outer[0][0], outer[0][1], zl, tl, 0, p.travelV);
      for (let j = 1; j <= NB; j++) push(outer[j][0], outer[j][1], zl, tl, 1, vP);
    } else topRing = outer.map((q) => { const m = modF ? modF(q[0], q[1]) : 0; return [q[0], q[1], zl + m * modK, Math.max(0.04, tl + m * modT)]; });
    const nPer = body && !C ? Math.max(1, sol.perims) : 1;
    for (let k = 1; k < nPer; k++) {
      const pr = ring((th) => rOutF(th) - k * w);
      push(pr[0][0], pr[0][1], zl, tl, 0, p.travelV);
      for (let j = 1; j <= NB; j++) push(pr[j][0], pr[j][1], zl, tl, 2, vP);
    }
    const hasHole = p.hole !== 'none';
    if (hasHole) {
      const hp = ring((th) => holeRadius(p, th) + w / 2);
      push(hp[0][0], hp[0][1], zl, tl, 0, p.travelV);
      for (let j = 1; j <= NB; j++) push(hp[j][0], hp[j][1], zl, tl, 2, vP);
    }
    const polys = [C ? ringC(2.7 * w) : ring((th) => rOutF(th) - (nPer - 1) * w - 0.85 * w)];
    if (hasHole) polys.push(ring((th) => holeRadius(p, th) + w / 2 + 0.85 * w));
    const ang = (l % 2 ? -45 : 45) * DEG, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    const sp = sparse ? w / clamp(sol.dens, 0.03, 1) : w, sub = modF ? 1.5 : 0;
    let omin = Infinity, omax = -Infinity;
    for (const q of polys[0]) { const o = (q[0] - p.cx) * nx + (q[1] - p.cy) * ny; if (o < omin) omin = o; if (o > omax) omax = o; }
    const segsL = [];
    for (let o = omin + (sparse ? (((l >> 1) % 2) * sp) / 2 + w / 2 : w / 2); o < omax; o += sp) {
      const ts = [];
      for (const poly of polys) {
        for (let j = 0; j < poly.length - 1; j++) {
          const a = poly[j], b = poly[j + 1];
          const oa = (a[0] - p.cx) * nx + (a[1] - p.cy) * ny - o, ob = (b[0] - p.cx) * nx + (b[1] - p.cy) * ny - o;
          if (oa < 0 !== ob < 0) {
            const f = oa / (oa - ob);
            ts.push((a[0] + (b[0] - a[0]) * f - p.cx) * ux + (a[1] + (b[1] - a[1]) * f - p.cy) * uy);
          }
        }
      }
      ts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < ts.length; k += 2) if (ts[k + 1] - ts[k] > 0.3)
        segsL.push([p.cx + ts[k] * ux + o * nx, p.cy + ts[k] * uy + o * ny, p.cx + ts[k + 1] * ux + o * nx, p.cy + ts[k + 1] * uy + o * ny]);
    }
    let qx = X[X.length - 1], qy = Y[Y.length - 1];
    const used = new Uint8Array(segsL.length);
    for (let c = 0; c < segsL.length; c++) {
      let best = 0, bd = Infinity, rev = false;
      for (let k = 0; k < segsL.length; k++) {
        if (used[k]) continue;
        const s = segsL[k], d0 = (s[0] - qx) ** 2 + (s[1] - qy) ** 2, d1 = (s[2] - qx) ** 2 + (s[3] - qy) ** 2;
        if (d0 < bd) { bd = d0; best = k; rev = false; }
        if (d1 < bd) { bd = d1; best = k; rev = true; }
      }
      used[best] = 1;
      const s = segsL[best], a0 = rev ? 2 : 0, a1 = rev ? 0 : 2;
      push(s[a0], s[a0 + 1], zl, tl, 0, p.travelV);
      if (sub) { const len = Math.hypot(s[a1] - s[a0], s[a1 + 1] - s[a0 + 1]), m = Math.max(1, Math.ceil(len / sub)); for (let q = 1; q < m; q++) push(s[a0] + ((s[a1] - s[a0]) * q) / m, s[a0 + 1] + ((s[a1 + 1] - s[a0 + 1]) * q) / m, zl, tl, 3, vI); }
      push(s[a1], s[a1 + 1], zl, tl, 3, vI);
      qx = s[a1]; qy = s[a1 + 1];
    }
    // pun predmet: sloj kraći od najkraćeg vremena sloja se usporava (kao kod zida), ali ne ispod najmanje brzine
    if (body && p.slowOn && p.minLayerTime > 0) {
      const s0 = LS[l];
      let tl2 = 0;
      for (let i = s0 + 1; i < X.length; i++) if (K[i]) tl2 += Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) / V[i];
      if (tl2 > 0 && tl2 < p.minLayerTime) { const f = tl2 / p.minLayerTime; for (let i = s0 + 1; i < X.length; i++) if (K[i]) V[i] = Math.max(Math.min(V[i], p.minSpeed), V[i] * f); slowed++; }
    }
  }
  SLP.push(slL);
  return {
    x: Float64Array.from(X), y: Float64Array.from(Y), z: Float64Array.from(Z), t: Float32Array.from(T), kind: Uint8Array.from(K), v: Float32Array.from(V),
    layerSlope: np ? Float32Array.from(SLP) : null, slowed,
    layerStart: Int32Array.from(LS), layerZ: Float32Array.from(LZ), layerH: Float32Array.from(LH),
    holeMax: p.hole === 'none' ? 0 : (p.hole === 'bayonet' ? Math.max(p.notchD, p.holeD) / 2 : p.holeD / 2) + (p.bayClear || 0), minOuter, circleR,
    np, nB, topRing, skinLayers, sparse: sol ? Uint8Array.from(SPR) : null, layerTop: np ? Float32Array.from(LS.map((s0, l) => { const e = l + 1 < LS.length ? LS[l + 1] : Z.length; let m = 0; for (let q = s0; q < e; q++) if (Z[q] > m) m = Z[q]; return m; })) : null,
  };
}

/* ---------------- analiza ---------------- */

function plannerTimes(x, y, z, F, p) {
  const M = x.length - 1, Tm = new Float32Array(Math.max(0, M));
  if (M < 1) return { T: Tm, total: 0 };
  const Ls = new Float64Array(M), Ac = new Float64Array(M), Vn = new Float64Array(M), ux = new Float64Array(M), uy = new Float64Array(M), uz = new Float64Array(M);
  for (let i = 0; i < M; i++) {
    const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], dz = z[i + 1] - z[i], l = Math.max(1e-6, Math.sqrt(dx * dx + dy * dy + dz * dz));
    Ls[i] = l; ux[i] = dx / l; uy[i] = dy / l; uz[i] = dz / l; Vn[i] = F[i] / 60;
    Ac[i] = Math.abs(uz[i]) > 1e-6 ? Math.min(p.accel, p.accelZ / Math.abs(uz[i])) : p.accel;
  }
  const J = new Float64Array(M + 1);
  for (let i = 1; i < M; i++) {
    let v = Math.min(Vn[i - 1], Vn[i]);
    const ax = Math.abs(ux[i] - ux[i - 1]), ay = Math.abs(uy[i] - uy[i - 1]), az = Math.abs(uz[i] - uz[i - 1]);
    if (ax > 1e-9) v = Math.min(v, p.jerkXY / ax);
    if (ay > 1e-9) v = Math.min(v, p.jerkXY / ay);
    if (az > 1e-9) v = Math.min(v, p.jerkZ / az);
    J[i] = v;
  }
  for (let i = M - 1; i >= 0; i--) J[i] = Math.min(J[i], Math.sqrt(J[i + 1] * J[i + 1] + 2 * Ac[i] * Ls[i]));
  for (let i = 0; i < M; i++) J[i + 1] = Math.min(J[i + 1], Math.sqrt(J[i] * J[i] + 2 * Ac[i] * Ls[i]));
  let total = 0;
  for (let i = 0; i < M; i++) {
    const a = Ac[i], v0 = J[i], v1 = J[i + 1], vm = Math.max(Vn[i], v0, v1), l = Ls[i];
    const da = (vm * vm - v0 * v0) / (2 * a), dd = (vm * vm - v1 * v1) / (2 * a);
    let tt;
    if (da + dd <= l) tt = (vm - v0) / a + (vm - v1) / a + (l - da - dd) / vm;
    else { const vp = Math.sqrt(Math.max(0, (2 * a * l + v0 * v0 + v1 * v1) / 2)); tt = (vp - v0) / a + (vp - v1) / a; }
    Tm[i] = tt; total += tt;
  }
  return { T: Tm, total };
}

// Ventilator dela (%), kao u Bambu profilu: ugašen u prvih fanOff slojeva, pa između fanMin i fanMax prema vremenu sloja,
// a za sloj sa prepustom većim od ovhThr % širine linije ovhFan.
// Kapi: istiskivanje u mestu ovom brzinom (mm³/s), sporije od punog protoka da se kap formira ispod dizne.
const dropRate = (p) => Math.max(0.5, Math.min(p.flowMax, 4));
function fanFor(p, layerNo, layerTime, ovh) {
  if (layerNo <= p.fanOff) return 0;
  // niti u vazduhu se stvrdnu samo uz jak ventilator (svaki otvoren način ima svoj)
  if (p.pattern === 'mesh') return clamp(p.meshFan, 0, 100);
  if (p.pattern === 'radial') return clamp(p.radFan, 0, 100);
  if (p.pattern === 'curls') return clamp(p.curlFan, 0, 100);
  if (p.pattern === 'ribs') return clamp(p.ribFan, 0, 100);
  if (p.pattern === 'blobs') return clamp(p.blobFan, 0, 100);
  let f = p.fanWall;
  if (p.fanAuto) {
    const lo = p.minLayerTime, hi = Math.max(lo + 1e-6, p.fanCoolTime);
    f = layerTime >= hi ? p.fanMin : layerTime <= lo ? p.fanMax : p.fanMax - ((p.fanMax - p.fanMin) * (layerTime - lo)) / (hi - lo);
    if (p.ovhOn && ovh != null && 100 * ovh >= p.ovhThr) f = p.ovhFan;
  }
  if (p.fanRamp > p.fanOff + 1 && layerNo < p.fanRamp) f *= (layerNo - p.fanOff) / (p.fanRamp - p.fanOff);
  return clamp(f, 0, 100);
}
// Raspored ventilatora po slojevima za prikaz: [{from, to, z0, z1, fan}]; layerBase = broj zadržanih slojeva šablona.
function fanSchedule(g, a, layerBase) {
  const p = g.p, runs = [], base = layerBase || 0, nb = g.bottom ? g.bottom.layerStart.length : 0;
  const push = (no, z, f) => {
    const q = runs[runs.length - 1], fr = Math.round(f);
    if (q && q.fan === fr) { q.to = no; q.z1 = z; } else runs.push({ from: no, to: no, z0: z, z1: z, fan: fr });
  };
  for (let k = 0; k < nb; k++) push(base + k + 1, g.bottom.layerZ[k], fanFor(p, base + k + 1, 1e9, 0));
  const LT = a.layerTime, OV = a.layerOvh, pre = g.pre > 0 ? 1 : 0;
  for (let k = pre ? 0 : 1; k < LT.length; k++) {
    if (!(LT[k] > 0)) continue;
    const no = base + nb + (pre ? k + 1 : k), z = k === 0 ? p.firstH : a.layerZ && (g.varRise || g.seg) ? a.layerZ[k] : g.mesh ? g.z[Math.min(g.z.length - 1, g.pre + (k - 1) * g.n)] : g.z0 + k * p.layer;
    push(no, Math.min(z, a.zMax), a.layerFan && a.layerFan[k] >= 0 && no > p.fanOff ? a.layerFan[k] : fanFor(p, no, LT[k], OV[k]));
  }
  return runs;
}

function analyze(g) {
  if (g.seg) return analyzeSeg(g);
  const { p, x, y, z, t, pre, lay } = g;
  const M = x.length - 1;
  const aFil = Math.PI * (p.filD / 2) ** 2;
  const E = new Float32Array(M), V = new Float32Array(M), F = new Float32Array(M), S = new Float32Array(M), LXY = new Float32Array(M), L3 = new Float32Array(M);
  let time0 = 0, len = 0, vol = 0, maxSlope = 0, vzNeed = 0, flowNeed = 0, nCapZ = 0, nCapF = 0;
  let tMin = Infinity, tMax = -Infinity, zMax = -Infinity, iSlope = 0, iTmin = -1, iTmax = -1, iZmax = 0, iRmax = 0, rMaxP = 0, ovhPath = 0, iOvh = -1;
  let tNom = 0, tZcap = 0, tFcap = 0;
  const steadyFrom = pre + 2 * g.L, mesh = g.mesh || null, me = g.me, W = g.w || null, MW = g.mw || null;
  // pruge: šira linija ide brzinom stripeV (između: srazmerno širini)
  const wB = W ? clamp(p.stripeW, 0.2, 3) : 0, sV = W ? clamp(p.stripeV, 2, 500) : 0, stripesOn = !!g.stripesOn, VQ = g.vq || null, FQ = g.fq || null;
  const noOvh = g.noOvhFrom >= 0 ? g.noOvhFrom : Infinity;
  for (let i = 0; i < M; i++) {
    const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], dz = z[i + 1] - z[i];
    const lxy = Math.max(1e-6, Math.hypot(dx, dy)), adz = Math.abs(dz), l3 = Math.hypot(lxy, dz);
    const ts = Math.max(0, 0.5 * (t[i] + t[i + 1]));
    // otvoren zid: na ivici proreza glava se samo podigne za sloj (čist Z pomeraj, bez materijala)
    if (g.open && (i + 1) % g.n === 0) { const l = Math.max(l3, 1e-6), vz = Math.max(1, Math.min(p.vzMax, p.vxy)); S[i] = 0; V[i] = vz; LXY[i] = l; L3[i] = l; tNom += l / vz; time0 += l / vz; continue; }
    // mreža: nit ide zadatom brzinom duž svoje 3D putanje (v0 je XY deo te brzine); oko čvora i vrha sporije
    const zone = MW ? MW[i + 1] || MW[i] : 0;
    let v0 = i < pre ? p.firstV : mesh && (me[i] > 0.02 || ts > 1.5 * p.layer) ? ((zone && mesh.slow > 0 ? mesh.nodeV : mesh.v) * lxy) / l3 : p.vxy;
    const wi = W ? 0.5 * (W[i] + W[i + 1]) : p.lineW;
    if (W && stripesOn && i >= pre && Math.abs(wB - p.lineW) > 1e-6) v0 += (sV - v0) * clamp((wi - p.lineW) / (wB - p.lineW), 0, 1);
    if (VQ && i >= pre) { const q = VQ[i + 1] || VQ[i]; if (q > 0) v0 = mesh ? (q * lxy) / l3 : q; }
    let v = v0;
    const sl = Math.atan2(adz, lxy) / DEG;
    S[i] = sl;
    if (sl > maxSlope) { maxSlope = sl; iSlope = i; }
    const vzReq = (v0 * adz) / lxy;
    if (vzReq > vzNeed) vzNeed = vzReq;
    if (vzReq > p.vzMax) { v = (p.vzMax * lxy) / adz; nCapZ++; }
    const vZ = v;
    // presek: zid = širina × debljina sloja; nit mreže u vazduhu ima stalan presek, a zapremina ide po 3D dužini
    const ar = (mesh ? Math.min(p.lineW * ts, mesh.aStrand) : wi * ts) * (zone === 1 ? mesh.nodeFlow : 1) * (FQ ? FQ[i + 1] || FQ[i] || 1 : 1), lf = mesh ? l3 / lxy : 1;
    const fReq = ar * v0 * lf;
    if (fReq > flowNeed) flowNeed = fReq;
    if (ar * v * lf > p.flowMax) { v = p.flowMax / (ar * lf); nCapF++; }
    V[i] = Math.max(2, v); LXY[i] = lxy; L3[i] = l3;
    tNom += lxy / v0; tZcap += lxy / vZ - lxy / v0; tFcap += lxy / V[i] - lxy / vZ;
    E[i] = (ar * lxy * lf) / aFil;
    time0 += lxy / v0; len += lxy; vol += ar * lxy * lf;
    if (i >= steadyFrom) { if (t[i] < tMin) { tMin = t[i]; iTmin = i; } if (t[i] > tMax) { tMax = t[i]; iTmax = i; } }
  }
  for (let i = 0; i <= M; i++) {
    if (z[i] > zMax) { zMax = z[i]; iZmax = i; }
    const r = (x[i] - p.cx) ** 2 + (y[i] - p.cy) ** 2;
    if (r > rMaxP) { rMaxP = r; iRmax = i; }
  }
  if (!isFinite(tMin)) tMin = tMax = p.layer;
  // hlađenje: svaki sloj traje bar minLayerTime (kao u Bambu profilu), ali ne sporije od minSpeed
  const nLay = Math.max(1, Math.ceil(g.loops) + 2), layerTime = new Float64Array(nLay + 1), layerOvh = new Float32Array(nLay + 1);
  const li = (i) => (i < pre ? 0 : 1 + Math.min(nLay - 1, Math.floor(lay[i] + 1e-6)));
  for (let i = 0; i < M; i++) layerTime[li(i)] += LXY[i] / V[i];
  const layerZ = new Float32Array(nLay + 1).fill(NaN);
  for (let i = 0; i < M; i++) { const k = li(i); if (layerZ[k] !== layerZ[k]) layerZ[k] = z[i]; }
  // deo putanje sa svojim ventilatorom (krov): g.fanLay = { from: sloj, fan: % }
  const layerFan = g.fanLay ? new Float32Array(nLay + 1).fill(-1) : null;
  if (layerFan) for (let k = 1 + Math.floor(g.fanLay.from); k <= nLay; k++) layerFan[k] = g.fanLay.fan;
  // prepust: koliko se zid po sloju pomeri ka spolja, kao deo širine linije, i ugao od vertikale
  if (g.prev) {
    const pr = g.prev;
    for (let i = pre; i <= M; i++) {
      const j = pr[i];
      if (j < 0) continue;
      const d = Math.hypot(x[i] - p.cx, y[i] - p.cy) - Math.hypot(x[j] - p.cx, y[j] - p.cy);
      if (i >= noOvh) continue;
      if (d > 0) { const k = li(Math.min(i, M - 1)), r = d / p.lineW; if (r > layerOvh[k]) layerOvh[k] = r; }
      if (i > pre + 2 * g.L) { const ang = Math.atan2(Math.abs(d), Math.max(0.02, t[i])) / DEG; if (ang > ovhPath) { ovhPath = ang; iOvh = i; } }
    }
  }
  let nSlow = 0, vSlowest = Infinity, tCapped = 0;
  for (let i = 0; i < M; i++) tCapped += LXY[i] / V[i];
  if (p.slowOn && p.minLayerTime > 0) {
    const fac = new Float64Array(nLay + 1).fill(1), cnt = new Int32Array(nLay + 1);
    for (let i = 0; i < M; i++) cnt[li(i)]++;
    // poslednji obrtaj je obično nepotpun: ispod njega je pun sloj od pre jednog obrtaja, pa se meri kao ceo
    let last = nLay;
    while (last > 0 && !cnt[last]) last--;
    const eff = (k) => (k === last && k > 0 && cnt[k - 1] > cnt[k] ? (layerTime[k] * cnt[k - 1]) / cnt[k] : layerTime[k]);
    for (let k = 0; k <= nLay; k++) { const tk = eff(k); if (layerTime[k] > 0 && tk < p.minLayerTime) { fac[k] = tk / p.minLayerTime; nSlow++; } }
    if (nSlow) {
      layerTime.fill(0);
      for (let i = 0; i < M; i++) {
        const k = li(i);
        if (fac[k] < 1) { V[i] = Math.max(Math.min(V[i], p.minSpeed), V[i] * fac[k]); if (V[i] < vSlowest) vSlowest = V[i]; }
        layerTime[k] += LXY[i] / V[i];
      }
    }
  }
  let naive = 0;
  for (let i = 0; i < M; i++) { F[i] = ((V[i] * L3[i]) / LXY[i]) * 60; naive += LXY[i] / V[i]; }
  const pl = plannerTimes(x, y, z, F, p), accelT = pl.total - naive;
  // kapi: istiskivanje u mestu, u čvoru mreže
  let dropT = 0, dropV = 0, nDrops = 0;
  if (g.drop) {
    const rate = dropRate(p);
    for (let i = 1; i <= M; i++) if (g.drop[i] > 0) { const tt = g.drop[i] / rate; pl.T[i - 1] += tt; dropT += tt; dropV += g.drop[i]; nDrops++; }
    pl.total += dropT; vol += dropV;
  }
  const { bTime, bVol, bLen, bottomE, bottomT, bExt, bTr } = bottomStats(g, p, aFil);
  // kuda odlazi vreme: dno, zid punom brzinom, i koliko dodaju ograničenja (zbir = ukupno vreme)
  const breakdown = { bottomExt: bExt, bottomTravel: bTr, wallNominal: tNom, zCap: tZcap, flowCap: tFcap, cooling: naive - tCapped, accel: accelT };
  if (dropT > 0) breakdown.drops = dropT;
  return {
    E, V, F, S, LXY, T: pl.T, M, time: pl.total + bTime, wallTime: pl.total, naive, time0: time0 + bTime, len: len + bLen,
    vol: vol + bVol, filLen: (vol + bVol) / aFil, mass: ((vol + bVol) / 1000) * p.density, wallMass: (vol / 1000) * p.density, bottomE, bottomT, bottomTime: bTime,
    maxSlope, vzNeed, flowNeed, nCapZ, nCapF, tMin, tMax, zMax: Math.max(zMax, g.bottom ? p.bottomH : 0), overhang: g.overhang,
    layerTime: Float32Array.from(layerTime), layerOvh, layerZ, layerFan, nSlow, vSlowest: isFinite(vSlowest) ? vSlowest : 0,
    breakdown, ovhPath, at: { slope: iSlope, tMin: iTmin, tMax: iTmax, zMax: iZmax, rMax: iRmax, ovh: iOvh },
    dropT, dropV, nDrops,
  };
}
// dno: vreme i istiskivanje (zajedničko za zid i kapi)
function bottomStats(g, p, aFil) {
  let bTime = 0, bVol = 0, bLen = 0, bottomE = null, bottomT = null, bExt = 0, bTr = 0;
  if (g.bottom) {
    const B = g.bottom, nb = B.x.length;
    bottomE = new Float32Array(nb); bottomT = new Float32Array(nb);
    for (let i = 1; i < nb; i++) {
      const lxy = Math.hypot(B.x[i] - B.x[i - 1], B.y[i] - B.y[i - 1]);
      let tt;
      if (B.kind[i]) {
        const vv = p.lineW * B.t[i] * lxy;
        bVol += vv; bottomE[i] = vv / aFil; bLen += lxy;
        tt = lxy / B.v[i];
      } else tt = lxy / p.travelV + (lxy > 2 ? 0.35 : 0) + ((B.np ? Math.abs(B.z[i] - B.z[i - 1]) > 0.6 : B.z[i] !== B.z[i - 1]) ? 0.3 : B.np && B.z[i] !== B.z[i - 1] ? 0.08 : 0);
      bottomT[i] = tt * 1.12; bTime += tt * 1.12;
      if (B.kind[i]) bExt += tt * 1.12; else bTr += tt * 1.12;
    }
  }
  return { bTime, bVol, bLen, bottomE, bottomT, bExt, bTr };
}
// Analiza putanje sa zadatim delovima (kapi u stubovima): svaki deo ima svoju brzinu po 3D dužini i ili zadatu zapreminu
// (kap, zid, linije) ili stalan protok (skok: zapremina = protok × stvarno vreme poteza iz planera, sa ubrzanjem).
function analyzeSeg(g) {
  const { p, x, y, z, t, pre, lay } = g, SG = g.seg, M = x.length - 1, aFil = Math.PI * (p.filD / 2) ** 2;
  const E = new Float32Array(M), V = new Float32Array(M), F = new Float32Array(M), S = new Float32Array(M), LXY = new Float32Array(M), L3 = new Float32Array(M);
  let maxSlope = 0, iSlope = 0, vzNeed = 0, flowNeed = 0, nCapZ = 0, nCapF = 0, tNom = 0, zMax = -Infinity, iZmax = 0, rMaxP = 0, iRmax = 0;
  const fMax = p.flowMax;
  for (let i = 0; i < M; i++) {
    const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], dz = z[i + 1] - z[i], lxy = Math.hypot(dx, dy), adz = Math.abs(dz), l3 = Math.max(1e-6, Math.hypot(lxy, dz));
    let v = Math.max(0.05, SG.v[i]);
    tNom += l3 / v;
    if (lxy > 0.05) { const sl = Math.atan2(adz, lxy) / DEG; S[i] = sl; if (sl > maxSlope && !(g.drop && g.drop[i + 1] > 0)) { maxSlope = sl; iSlope = i; } } else S[i] = 90;
    const vz = (v * adz) / l3;
    if (vz > vzNeed) vzNeed = vz;
    if (vz > p.vzMax) { v = (p.vzMax * l3) / adz; nCapZ++; }
    const vol = SG.vol[i];
    if (vol === vol && vol > 0) {
      const fr = (vol * v) / l3;
      if (fr > flowNeed) flowNeed = fr;
      if (fr > fMax) { v = (fMax * l3) / vol; nCapF++; }
    }
    V[i] = v; LXY[i] = l3; L3[i] = l3; F[i] = v * 60;
  }
  for (let i = 0; i <= M; i++) {
    if (z[i] > zMax) { zMax = z[i]; iZmax = i; }
    const r = (x[i] - p.cx) ** 2 + (y[i] - p.cy) ** 2;
    if (r > rMaxP) { rMaxP = r; iRmax = i; }
  }
  // ubrzanje skoka: skok kreće i staje iz mesta, pa sa malim ubrzanjem traje duže i nit je deblja
  const pl = plannerTimes(x, y, z, F, g.mesh && g.mesh.accel ? Object.assign({}, p, { accel: g.mesh.accel }) : p);
  let vol = 0, len = 0, naive = 0, tBlob = 0, tHop = 0, tRest = 0, flowCut = 0;
  for (let i = 0; i < M; i++) {
    const v0 = SG.vol[i], fl = SG.flow[i];
    let vv;
    if (v0 === v0) vv = Math.max(0, v0);
    else { const q = Math.min(fl, fMax); if (fl > fMax) flowCut++; vv = q * pl.T[i]; if (fl > flowNeed) flowNeed = fl; }
    E[i] = vv / aFil; vol += vv; len += LXY[i]; naive += LXY[i] / V[i];
    if (g.drop && g.drop[i + 1] > 0) tBlob += pl.T[i]; else if (v0 !== v0) tHop += pl.T[i]; else tRest += pl.T[i];
  }
  const nLay = Math.max(1, Math.ceil(g.loops) + 2), layerTime = new Float64Array(nLay + 1), layerOvh = new Float32Array(nLay + 1), layerZ = new Float32Array(nLay + 1).fill(NaN);
  const li = (i) => (i < pre ? 0 : 1 + Math.min(nLay - 1, Math.floor(lay[i] + 1e-6)));
  for (let i = 0; i < M; i++) { const k = li(i); layerTime[k] += pl.T[i]; if (layerZ[k] !== layerZ[k]) layerZ[k] = z[i]; }
  const bs = bottomStats(g, p, aFil), bTime = bs.bTime, bVol = bs.bVol;
  const breakdown = { bottomExt: bs.bExt, bottomTravel: bs.bTr, wallNominal: tRest, blobs: tBlob, hops: tHop };
  const m = g.mesh || {};
  return {
    E, V, F, S, LXY, T: pl.T, M, time: pl.total + bTime, wallTime: pl.total, naive, time0: tNom + bTime, len: len + bs.bLen,
    vol: vol + bVol, filLen: (vol + bVol) / aFil, mass: ((vol + bVol) / 1000) * p.density, wallMass: (vol / 1000) * p.density, bottomE: bs.bottomE, bottomT: bs.bottomT, bottomTime: bTime,
    maxSlope, vzNeed, flowNeed, nCapZ, nCapF, tMin: p.layer, tMax: p.layer, zMax: Math.max(zMax, g.bottom ? p.bottomH : 0), overhang: g.overhang,
    layerTime: Float32Array.from(layerTime), layerOvh, layerZ, nSlow: 0, vSlowest: 0,
    breakdown, ovhPath: 0, at: { slope: iSlope, tMin: -1, tMax: -1, zMax: iZmax, rMax: iRmax, ovh: -1 },
    dropT: 0, dropV: 0, nDrops: 0, blobT: tBlob, blobV: m.blobV || 0, nBlobs: m.nodes || 0, hopT: tHop, flowCut,
  };
}

/* ---------------- glava ---------------- */

function headAllowed(p, d) {
  if (d < 0.6) return Infinity;
  if (d <= p.noseR) return Math.min(p.clearance - p.margin, (d - 0.25) * Math.tan(clamp(p.coneAngle, 5, 85) * DEG));
  if (d <= p.blockR) return p.clearance - p.margin;
  return p.ductH - p.margin;
}
function headCheck(g, samples) {
  const { p, x, y, z, n, pre } = g;
  const N = x.length;
  const hK = g.varRise ? (p.layer * clamp(p.ovhThinMin, 20, 100)) / 100 : p.layer;
  const K = Math.min(64, (Math.ceil((2 * Math.max(ampMax(p), 0)) / hK) + 2) * g.rpl);
  const R2 = p.headR * p.headR;
  const start = pre + g.L;
  const step = Math.max(1, Math.floor((N - start) / (samples || 3000)));
  let worstEx = -Infinity, worstRise = 0, worstI = -1, worstJ = -1, worstD = 0, worstAllowed = 0;
  const flagged = [];
  for (let i = start; i < N; i += step) {
    const jmin = Math.max(0, i - (K + 1) * n), xi = x[i], yi = y[i], zi = z[i];
    let ex = -Infinity, exJ = -1, exD = 0, exA = 0, rise = 0;
    for (let j = jmin; j < i; j++) {
      const dz = z[j] - zi;
      if (dz <= 0) continue;
      const dx = x[j] - xi, dy = y[j] - yi, d2 = dx * dx + dy * dy;
      if (d2 > R2) continue;
      const d = Math.sqrt(d2), al = headAllowed(p, d), e = dz - al;
      if (dz > rise) rise = dz;
      if (e > ex) { ex = e; exJ = j; exD = d; exA = al; }
    }
    if (rise > worstRise) worstRise = rise;
    if (ex > worstEx) { worstEx = ex; worstI = i; worstJ = exJ; worstD = exD; worstAllowed = exA; }
    if (ex > 0) flagged.push(i);
  }
  return { worstEx, worstRise, worstI, worstJ, worstD, worstAllowed, worstZ: worstI >= 0 ? z[worstI] : 0, flagged, step, allowed: p.clearance - p.margin, worst: worstRise };
}

/* ---------------- provere ---------------- */

// Prva tačka putanje blizu ugla th i visine z (za pokazivanje mesta u pregledu).
function pointNear(g, th, z) {
  const n = g.n, revs = Math.floor((g.x.length - 1) / n) + 1;
  let r = 0;
  while (r + 1 < revs && g.z[(r + 1) * n] <= z) r++;
  const tq = th - (g.seam || 0), j = Math.round((((tq % TAU) + TAU) % TAU) / TAU * n) % n;
  return Math.min(g.x.length - 1, r * n + j);
}
function checks(g, a, hc, tplState) {
  const p = g.p, out = [];
  const add = (id, level, title, detail, zAt) => out.push({ id, level, title, detail, z: zAt });
  const at = (i) => { const c = out[out.length - 1]; if (c && i != null && i >= 0) { c.i = i; c.z = g.z[i]; } };
  const r = g.rOut;
  const fits = p.cx - r >= p.bedMargin && p.cx + r <= p.bedW - p.bedMargin && p.cy - r >= p.bedMargin && p.cy + r <= p.bedD - p.bedMargin;
  add('bed', fits ? 'ok' : 'err', 'Ploča', `najširi deo Ø${fmt(2 * r, 1)} mm` + (fits ? ', staje' : `, ne staje uz marginu ${p.bedMargin} mm`)); at(a.at && a.at.rMax);
  add('height', a.zMax <= p.maxH ? 'ok' : 'err', 'Visina', `${fmt(a.zMax, 1)} od ${fmt(p.maxH, 0)} mm`); at(a.at && a.at.zMax);
  if (g.sample) add('sample', 'info', 'Uzorak', `isečak ${fmt(g.zs + g.z0, 1)}–${fmt(g.zs + g.zTop, 1)} mm iz dizajna, štampa se bez dna`);
  if (p.pattern === 'calib') add('calib', 'info', 'Kalibracija', 'Gornje trake namerno prelaze granicu glave. Prati štampu i zaustavi je kad dizna počne da struže, pa upiši poslednju čistu traku.');
  const hl = hc.worstEx > 0 ? (p.pattern === 'calib' ? 'warn' : 'err') : p.clearMeasured ? 'ok' : 'warn';
  add('head', hl, 'Sudar glave', hc.worstEx > 0
    ? `na ${fmt(hc.worstZ, 1)} mm visine materijal je ${fmt(hc.worstAllowed + hc.worstEx, 2)} mm iznad vrha dizne, ${fmt(hc.worstD, 1)} mm od nje; dozvoljeno je ${fmt(hc.worstAllowed, 2)} mm sa rezervom`
    : `najviši materijal u krugu ${fmt(p.headR, 0)} mm je ${fmt(hc.worstRise, 2)} mm iznad vrha dizne, glava ga prelazi` + (p.clearMeasured ? '' : '. Mere glave nisu potvrđene.'), hc.worstEx > 0 ? hc.worstZ : undefined);
  at(hc.worstI);
  if (g.mesh && g.mesh.kind === 'blobs') add('slope', 'ok', 'Skokovi', `nit između stubova, najviše ${fmt(a.maxSlope, 0)}° nagiba`);
  else if (g.mesh) add('slope', a.maxSlope <= 60 ? 'ok' : 'warn', 'Nagib niti', `najviše ${fmt(a.maxSlope, 1)}°` + (a.maxSlope <= 60 ? '; sudar dizne sa niti proverava „Sudar glave"' : '; strme niti se kidaju, smanji visinu reda ili broj okaca'));
  else add('slope', a.maxSlope <= p.slopeMax ? 'ok' : 'warn', 'Nagib putanje', `najviše ${fmt(a.maxSlope, 1)}°, granica ${fmt(p.slopeMax, 0)}°`);
  at(a.at && a.at.slope);
  add('vz', a.nCapZ ? 'info' : 'ok', 'Z brzina', a.nCapZ
    ? `${fmt(p.vxy, 0)} mm/s traži do ${fmt(a.vzNeed, 1)} mm/s po Z, pa se ${fmt((100 * a.nCapZ) / a.M, 0)}% putanje usporava na ${fmt(p.vzMax, 1)}`
    : `najviše ${fmt(a.vzNeed, 1)} mm/s, limit ${fmt(p.vzMax, 1)}`);
  add('flow', a.nCapF ? 'info' : 'ok', 'Protok', a.nCapF
    ? `do ${fmt(a.flowNeed, 1)} mm³/s, iznad limita ${fmt(p.flowMax, 1)}, pa se ${fmt((100 * a.nCapF) / a.M, 0)}% putanje usporava`
    : `najviše ${fmt(a.flowNeed, 1)} mm³/s, limit ${fmt(p.flowMax, 1)}`);
  const fanTxt = g.mesh ? `${fmt(fanFor(p, p.fanOff + 1, 1e9, 0), 0)}% (niti u vazduhu)` : p.fanAuto ? `${fmt(p.fanMin, 0)}–${fmt(p.fanMax, 0)}% prema vremenu sloja` : `${fmt(p.fanWall, 0)}%`;
  add('cool', 'info', 'Hlađenje', `ventilator ugašen u prvih ${p.fanOff} sl., zatim ${fanTxt}` +
    (p.slowOn ? (a.nSlow ? `; ${a.nSlow} slojeva usporeno da traju bar ${fmt(p.minLayerTime, 0)} s (najsporije ${fmt(a.vSlowest, 0)} mm/s)` : `; svi slojevi traju bar ${fmt(p.minLayerTime, 0)} s`) : '; bez usporavanja zbog hlađenja') +
    (p.temp2 > 0 ? `; od 2. sloja dizna ${fmt(p.temp2, 0)} °C` : ''));
  if (g.mesh && g.mesh.kind === 'curls') {
    // kovrdže: petlja se zatvara kad je šira od koraka/π; petlje susednih kovrdža ne treba da se preklapaju više od pola
    const m = g.mesh, wC = 2 * m.A, loop = m.A > m.cellW / TAU, dense = wC > 1.6 * m.cellW, far = wC > 8;
    add('mesh', !loop || dense || far ? 'warn' : 'ok', 'Kovrdže', `${m.cells} kovrdža po krugu, širine ${fmt(wC, 1)} mm na svakih ${fmt(m.cellW, 2)} mm, ${p.curlIn ? 'ka unutra' : 'ka spolja'}, ${fmt(m.v, 0)} mm/s` +
      (!loop ? '; linija se ne zatvara u petlju (samo talas): povećaj širinu ili smanji korak' : '') + (dense ? '; petlje se preklapaju sa susednim, pa se materijal gomila' : '') +
      (far ? '; petlja visi daleko od zida i bez oslonca se spušta' : '') + (m.shift > 0 ? `; svaki sloj pomeren za ${fmt(100 * m.shift, 0)}% koraka` : '; petlje stoje jedna nad drugom'));
  } else if (g.mesh && g.mesh.kind === 'ribs') {
    // pruge sa ravnom osnovom: talas raste kroz slojeve rasta (sloj na vrhu je deblji), a prva linija sledeće pruge premošćava doline
    const m = g.mesh, tTop = p.layer + (2 * m.A) / m.grow, tLim = 0.7 * p.lineW, thick = tTop > tLim + 1e-6, long = m.cellW > 10, none = !(m.A > 0.05) || m.eMax < 0.3;
    const gNeed = tLim > p.layer + 0.01 ? Math.ceil((2 * m.A) / (tLim - p.layer)) : 0;
    add('mesh', none || thick || long ? 'warn' : 'ok', 'Pruge sa ravnom osnovom', none ? 'nema talasa: visina talasa je nula ili je predmet prenizak za jednu prugu'
      : `${m.stripes} ${m.stripes === 1 ? 'pruga' : 'pruga'} od ${m.layers} ${slojeva(m.layers)}, talas ${fmt(2 * m.A, 1)} mm raste kroz ${m.grow} ${slojeva(m.grow)}; otvor ${fmt(m.cellW, 1)} × ${fmt(2 * m.A, 1)} mm, most ${fmt(m.v, 0)} mm/s` +
        (thick ? `; sloj na vrhu talasa je ${fmt(tTop, 2)} mm, a linija se lepi do oko ${fmt(tLim, 2)} mm: ` + (gNeed && gNeed <= 30 ? `stavi bar ${gNeed} ${slojeva(gNeed)} rasta ili smanji visinu talasa` : 'smanji visinu sloja ili visinu talasa') : '') +
        (long ? `; most od ${fmt(m.cellW, 1)} mm se ugiba, povećaj broj talasa` : ''));
  } else if (g.mesh && g.mesh.kind === 'radial') {
    // radijalna mreža: susedni slojevi se razmiču napolje i unutra; otvor postoji tek kad se razmaknu više od širine linije
    const m = g.mesh, sh = m.shift == null ? 0.5 : m.shift, sep = 2 * m.A * m.eMax * (m.outOnly && m.layers > 1 ? 1 : Math.abs(Math.sin(Math.PI * sh))), opens = sep > 1.1 * p.lineW, ribsOnly = !m.weave && (sh < 0.12 || sh > 0.88) && m.layers === 1;
    if (g.weaveMissing) add('weave', 'warn', 'Tkanje po maski', 'maska nije izabrana ili slika nije učitana, pa se koristi običan pomeraj redova');
    if (ribsOnly) add('mesh', 'ok', 'Radijalna šara', `${m.cells} talasa po krugu, slojevi jedan nad drugim (rebra bez otvora), dubina ${fmt(2 * m.A * m.eMax, 2)} mm`);
    else add('mesh', !opens || m.bridge > 12 ? 'warn' : 'ok', 'Radijalna mreža', opens
      ? `${m.cells} talasa po krugu; susedni ${m.layers > 1 ? 'redovi' : 'slojevi'} se razmiču do ${fmt(sep, 2)} mm i seku u čvorovima, između njih ${m.layers > 1 ? 'prvi sloj reda' : 'sloj'} premošćava do ${fmt(m.bridge, 1)} mm` +
        (m.layers > 1 ? `; ljuske od ${m.layers} ${slojeva(m.layers)}` : '') + (m.bridge > 12 ? '; dug most se ugiba' : '')
      : `slojevi se razmiču samo ${fmt(sep, 2)} mm, a linija je ${fmt(p.lineW, 2)} mm, pa se ne razdvajaju (zid je samo talasast)`);
  } else if (g.mesh && g.mesh.kind === 'blobs') {
    // kapi u stubovima: kap ne sme da spoji susedne stubove, a protok ne sme preko limita filamenta
    const m = g.mesh, merge = m.d > 0.9 * m.spacing, over = m.flow > p.flowMax, dT = Math.sqrt((4 * m.thread) / Math.PI);
    add('blobs', merge || over ? 'warn' : 'ok', 'Kapi u stubovima', `${m.nb} stubova na ${fmt(m.spacing, 1)} mm, kap ${fmt(m.vol, 1)} mm³ (oko Ø${fmt(m.d, 1)} mm) za ${fmt(m.time, 2)} s; ` +
      `${a.nBlobs} kapi (${hmShort(a.blobT)}); nit pri skoku oko Ø${fmt(dT, 2)} mm` + (merge ? '; kapi su šire od razmaka pa se stubovi spajaju' : '') +
      (over ? `; protok ${fmt(m.flow, 1)} mm³/s je iznad limita ${fmt(p.flowMax, 1)}, skok vuče manje` : '') + (m.top ? `; ${m.top} ${m.top === 1 ? 'linija' : 'linije'} na vrhu` : ''));
  } else if (g.mesh) {
    // mreža: redovi moraju da se dodiruju u čvoru, okca i niti ne smeju biti predugački
    const m = g.mesh, noHoles = !(m.A > 0.05) || m.eMax < 0.5, apart = m.node >= 0.9 * m.d;
    const lvl = noHoles || apart ? 'err' : m.node > 0.7 * m.d || m.bridge > 9 || m.holeH > 7 ? 'warn' : 'ok';
    add('mesh', lvl, 'Mreža', noHoles ? 'nema okaca: visina reda je manja od dodira u čvoru ili je predmet prenizak za ulaz talasa'
      : `${m.cells} okaca po krugu, okce oko ${fmt(m.cellW, 1)} × ${fmt(m.holeH, 1)} mm; redovi se dodiruju na ${fmt(m.node, 2)} mm (nit Ø${fmt(m.d, 2)} mm)` +
        (apart ? ', pa se ne spajaju' : '') + `; nit od čvora do vrha ${fmt(m.bridge, 1)} mm` + (m.bridge > 9 ? ', duga nit se ugiba' : '') +
        (a.nDrops ? `; ${a.nDrops} kapi po ${fmt(m.drop, 1)} mm³ (${hmShort(a.dropT)})` : '') +
        (m.layers > 1 ? `; red od ${m.layers} ${slojeva(m.layers)}` : '') +
        (m.over > 0 ? (m.overCal ? `; toranj nadvišenja 0–${fmt(m.over, 2)} mm u 4 dela` : `; vrh nadvišen ${fmt(m.over, 2)} mm`) : '') +
        (m.slow > 0 ? `; oko čvorova i vrhova ${fmt(m.nodeV, 0)} mm/s` : '') + (m.nodeFlow !== 1 ? `; u čvoru ${fmt(100 * m.nodeFlow, 0)}% materijala` : ''));
  } else {
    const tLo = g.flat ? Math.min(Math.max(0.06, 0.45 * p.layer), g.flat.t - 0.004) : Math.max(0.06, 0.45 * p.layer), tHi = 0.8 * p.nozzle;
    add('thick', a.tMin < tLo || a.tMax > tHi ? 'warn' : 'ok', 'Debljina sloja', `${fmt(a.tMin, 3)}–${fmt(a.tMax, 3)} mm, preporuka ${fmt(tLo, 2)}–${fmt(tHi, 2)}`);
    if (a.at) at(a.tMin < tLo ? a.at.tMin : a.tMax > tHi ? a.at.tMax : null);
  }
  const lattice = g.dwOuter && g.dwOuter.kind === 'radial';
  const ovh = g.mesh || lattice ? a.overhang : g.contour ? a.ovhPath || 0 : Math.max(a.overhang, a.ovhPath || 0);
  if (g.wavy) add('wavy', g.wavy.e0 < 0.5 || (g.bottom && g.bottom.layerSlope && Math.max(...g.bottom.layerSlope) > Math.tan(22 * DEG)) ? 'warn' : 'info', 'Talasasto dno', `talas kreće od dna sa ±${fmt(g.wavy.A0, 2)} mm (${fmt(100 * g.wavy.e0, 0)}% visine talasa); sredina dna do ${fmt(100 * g.wavy.flat, 0)}% poluprečnika ostaje ravna` +
    (g.wavy.e0 < 0.999 ? `. Slojevi dna mogu da prime najviše ±${fmt(g.wavy.cap, 2)} mm: tanji sloj ili deblje dno daju više.` : '') +
    (g.bottom && g.bottom.layerSlope ? `. Nagib gornje površine dna do ${fmt(Math.atan(Math.max(...g.bottom.layerSlope)) / DEG, 0)}°` + (Math.max(...g.bottom.layerSlope) > Math.tan(22 * DEG) ? ': strmo, dizna struže susedne linije; smanji amplitudu ili broj talasa' : '') : ''));
  if (p.wavyBase && !g.wavy && !g.solid && p.base === 'own' && !g.sample) add('wavy', 'warn', 'Talasasto dno', g.mesh || p.pattern === 'none' || p.pattern === 'calib' || p.pattern === 'bands' ? 'radi samo sa talasima po visini (talasi, uvrtanje, riblja kost, rešetka, šum)' : g.contour ? 'ne radi sa pravim obrisom iz STL-a' : 'slojevi dna su predebeli da prime talas: smanji visinu sloja ispod 0,8 × dizna');
  if (g.solid) {
    const so = g.solid;
    add('solid', so.slopeTop > 22 ? 'warn' : 'info', 'Pun predmet', `${so.layers} slojeva po ${fmt(so.h, 2)} mm, ${so.perims} ${so.perims === 1 ? 'perimetar' : 'perimetra'}, ispuna ${fmt(so.dens, 0)}%, ${so.top} ${so.top === 1 ? 'puna kora' : 'pune kore'} na vrhu` +
      (so.A0 > 0.02 ? `; gornja površina je talasasta ±${fmt(so.A0, 2)} mm (nagib do ${fmt(so.slopeTop, 0)}°)` + (so.A0 < so.amp - 0.01 ? `, kore mogu da prime najviše ±${fmt(so.cap, 2)} mm` : '') : '; gornja površina je ravna') +
      (so.slowed ? `; ${so.slowed} kratkih slojeva usporeno da traju bar ${fmt(p.minLayerTime, 0)} s` : '') +
      (so.slopeTop > 22 ? '; strma površina: dizna struže susedne linije, smanji visinu ili broj talasa' : '') + '. Šara zida se ne koristi; zid se ne štampa kao vaza.');
  }
  if (p.solid && !g.solid) add('solid', 'warn', 'Pun predmet', g.sample ? 'ne radi u probnom uzorku' : 'traži sopstveno dno (Osnova: dno iz Talasa)');
  if (g.flat) add('flat', 'info', 'Rame na prepustu', `${g.flat.revs} krugova gde zid leži gotovo ravno: krug se pomera ka spolja a diže se malo, linija dobija materijal kao za sloj od ${fmt(g.flat.t, 2)} mm. Linija tu visi uz prethodnu, pa se površina odozdo spušta; hlađenje na 100%.`);
  if (g.open) add('open', 'info', 'Otvoren zid', `prorez ${fmt(g.open.mm, 0)} mm na ${fmt(((g.open.a / DEG) % 360 + 360) % 360, 0)}°, ${g.open.layers} slojeva napred-nazad` + (g.drop ? `, kap ${fmt(clamp(p.slotBlobVol, 0.2, 10), 1)} mm³ na svakom okretu` : '') + '; ivice proreza su jedna linija, pa su osetljive');
  if (p.openWall && !g.open && !g.mesh) add('open', 'warn', 'Otvoren zid', p.doubleWall ? 'ne radi sa duplim zidom, pa je zid zatvoren' : 'ne radi u probnom uzorku, pa je zid zatvoren');
  if (g.dwOuter) add('dwOuter', g.dwOuter.off ? 'warn' : 'info', 'Različiti zidovi', g.dwOuter.off ? 'talasi samo na jednom zidu traže razmak između zidova veći od širine linije; sada su oba zida ista'
    : g.dwOuter.kind === 'radial' ? `spoljni zid ima ${g.dwOuter.n} talasa u ravni, do ${fmt(2 * g.dwOuter.A, 1)} mm od unutrašnjeg; u dolini se zidovi dodiruju` : g.dwOuter.kind === 'plain' ? 'spoljni zid je ravan, talasi su samo na unutrašnjem' : 'unutrašnji zid je ravan, talasi su samo na spoljnom');
  if (g.roof) add('roof', g.roof.incl < 20 && g.roof.span > 25 ? 'warn' : 'info', 'Zatvoren vrh', `${g.roof.revs} krugova ka sredini, korak ${fmt(g.roof.step, 2)} mm, uspon ${fmt(g.roof.rise, 2)} mm po krugu (${fmt(g.roof.incl, 0)}°), do visine ${fmt(g.roof.zEnd, 1)} mm` +
    (g.roof.hole > 0.5 ? `; u sredini ostaje otvor Ø${fmt(2 * g.roof.hole, 1)} mm` : '; zatvoren do sredine') + (g.roof.incl < 20 && g.roof.span > 25 ? `; ${fmt(g.roof.span, 0)} mm gotovo ravnog krova visi u vazduhu i spušta se, povećaj nagib` : ''));
  if (p.roofOn && !g.roof && !g.sample) add('roof', 'warn', 'Zatvoren vrh', g.mesh ? 'ne radi sa otvorenim šarama (mreža, kapi, kovrdže)' : g.open ? 'ne radi sa otvorenim zidom' : 'ne radi kad dupli zid ide do vrha; ograniči visinu duplog zida');
  add('ovh', ovh <= 45 ? 'ok' : ovh <= 60 ? 'warn' : 'err', 'Nagib zida', `najviše ${fmt(ovh, 0)}° od vertikale` + (!g.contour && (a.ovhPath || 0) > a.overhang + 1 ? ' (na rebrima ili reljefu)' : ''));
  if (!g.mesh && (g.contour || (a.ovhPath || 0) > a.overhang) && a.at && a.at.ovh >= 0) at(a.at.ovh); else if (g.ovhZ != null && !g.seg && !g.contour) at(pointNear(g, g.ovhTh, g.ovhZ - g.zs));
  if (g.textActive || g.texActive) {
    const lim = 0.45 * p.lineW, okR = g.reliefStep <= lim;
    add('relief', okR ? 'ok' : 'warn', 'Reljef', `najveći skok između slojeva ${fmt(g.reliefStep, 2)} mm` + (okR ? `, granica ${fmt(lim, 2)}` : ` na ${fmt(g.reliefStepZ, 1)} mm visine, granica ${fmt(lim, 2)}. Smanji dubinu ili povećaj slova.`), okR ? undefined : g.reliefStepZ);
    at(g.reliefStepI);
  }
  if (p.text && !g.textActive && !g.contour) add('text', 'info', 'Tekst', 'Pripremam slova…');
  if (g.maskMissing) add('mask', 'warn', 'Maska talasa', 'nema slike za masku: učitaj je u „Tekst i tekstura" (Slika za teksturu ili masku)');
  if (p.rimTop === 'stl' && !g.rim && !g.mesh && !g.sample) add('rim', g.stlActive ? 'info' : 'warn', 'Gornji rub', g.stlActive ? 'gornja ivica modela je ravna, pa je i rub ravan' : 'za ivicu iz modela izaberi presek STL i učitaj model');
  if (g.rim) add('rim', 'info', 'Gornji rub', `${{ slant: 'kos rez', saddle: 'sedlo', waves: 'talasi', stl: 'iz modela' }[g.rim.mode] || g.rim.mode}: spušta se do ${fmt(g.rim.max, 1)} mm, prelaz u gornjih ${fmt(g.rim.zone, 0)} mm`);
  if (g.lineMod) add('line', 'info', 'Debljina linije po maski', `linija ${fmt(p.lineW * (1 - g.lineMod.s), 2)}–${fmt(g.lineMod.wMax, 2)} mm (bela tanja i brža, crna deblja i sporija); u providnom filamentu se slika vidi pri svetlu`);
  if (g.zones) add('zones', 'info', 'Spore zone talasa', (p.wavePeakZone > 0 ? `vrh ${fmt(p.wavePeakZone, 0)} % talasa na ${fmt(p.wavePeakV, 0)} mm/s` : '') + (p.wavePeakZone > 0 && p.waveValleyZone > 0 ? ', ' : '') + (p.waveValleyZone > 0 ? `dolina ${fmt(p.waveValleyZone, 0)} % na ${fmt(p.waveValleyV, 0)} mm/s` : ''));
  if (g.stripesOn) {
    const wB = p.stripeW, bad = wB > 2 * p.nozzle || wB < 0.6 * p.nozzle, q = Math.round(p.stripeSpiral);
    add('stripes', bad ? 'warn' : 'info', 'Pruge', `${Math.round(p.stripeA)} + ${Math.round(p.stripeB)} ${slojeva(Math.round(p.stripeB))}, šira linija ${fmt(wB, 2)} mm na ${fmt(p.stripeV, 0)} mm/s` +
      (q ? `, ${Math.abs(q)} spiralnih pruga` : '') + (bad ? `; za diznu ${fmt(p.nozzle, 1)} linija treba da bude ${fmt(0.6 * p.nozzle, 2)}–${fmt(2 * p.nozzle, 2)} mm` : ''));
  } else if (p.stripes) add('stripes', 'info', 'Pruge', 'ne rade uz dupli zid, pravi obris ni otvorene načine');
  if (g.spaced) add('dw', g.spaced.gap > 8 ? 'warn' : 'info', 'Dupli zid', `dva zida na ${fmt(g.spaced.gap, 1)} mm, spojeni kosim rebrom na šavu` + (p.dwPhase ? `; unutrašnji talas pomeren ${fmt(p.dwPhase, 0)}% (moare)` : '') + (g.spaced.gap > 8 ? '; dug prelaz preko razmaka se ugiba' : ''));
  if (g.varRise) add('thin', 'info', 'Prepust', `slojevi se tanje gde zid leži više od ${fmt(p.ovhThinFrom, 0)}°, najtanji ${fmt(a.tMin, 2)} mm`);
  if (g.bottom) {
    const B = g.bottom, okHole = !B.holeMax || B.holeMax + 2.5 * p.lineW < B.minOuter;
    add('bottom', okHole ? 'ok' : 'err', 'Dno', okHole ? `${B.nB || B.layerStart.length} slojeva do ${fmt(p.bottomH, 2)} mm` + (B.holeMax ? `, rupa do Ø${fmt(2 * B.holeMax, 1)} mm` : '') + (B.circleR ? `, kružno Ø${fmt(2 * B.circleR, 1)} mm` : '') : 'rupa je preblizu ivici dna');
  }
  if (p.section === 'stl' && !g.stlActive) add('stl', 'err', 'STL', 'Učitaj STL fajl za oblik.');
  if (g.contour) add('stlC', g.contourSkip ? 'warn' : 'info', 'STL', 'pravi obris svakog preseka (nabori ostaju), talas ide po dužini obrisa' + (g.contourSkip ? `; uz pravi obris se ne primenjuje: ${g.contourSkip.join(', ')}` : ''));
  else if (p.section === 'stl' && p.stlMode === 'contour' && g.stlActive) add('stlC', 'info', 'STL', 'pravi obris ne radi uz dupli zid ni otvorene načine, pa se koristi najdalja tačka po uglu');
  if (g.stlActive && g.stlLoss > 0.01) add('stlLoss', 'warn', 'STL', `oko ${fmt(100 * g.stlLoss, 0)}% preseka ima unutrašnje delove ili duboka udubljenja koje Talas ne štampa; štampa se samo spoljni obris.`);
  if (!tplState) add('tpl', 'info', 'Šablon', 'Učitaj isečen .gcode.3mf iz Bambu Studija da bi export bio spreman za štampu.');
  else {
    const t = tplState;
    if (t.errors.length) add('tpl', 'err', 'Šablon', t.errors.join(' '));
    else add('tpl', t.warnings.length ? 'warn' : 'ok', 'Šablon', (t.keptMsg || 'Šablon učitan') + (t.warnings.length ? '. ' + t.warnings.join(' ') : '; start i kraj su prepoznati.'));
    if (t.footprint != null) add('foot', t.footprint <= p.lineW * 0.6 ? 'ok' : 'err', 'Zid na dnu',
      `odstupanje od ivice dna ${fmt(t.footprint, 2)} mm` + (t.footprint <= p.lineW * 0.6 ? '' : '. Klikni „Uskladi sa dnom" ili promeni oblik.'));
  }
  return out;
}

/* ---------------- G-code ---------------- */

function paramsLine(p) {
  const o = {};
  for (const k of Object.keys(DEFAULTS)) if (typeof p[k] !== 'object') o[k] = p[k];
  if (p.profileMode === 'curve') o.profile = p.profile;
  return '; talas_params = ' + JSON.stringify(o).replace(/\n/g, ' ');
}

function bodyLines(g, a, o) {
  o = o || {};
  const { p, x, y, z, n, pre } = g;
  const f3 = (v) => v.toFixed(3), f5 = (v) => v.toFixed(5);
  const out = ['; ===== TALAS: non-planar zid, pocetak =====', paramsLine(p), 'G90', 'M83'];
  if (o.accel > 0) out.push(`M204 S${Math.round(o.accel)}`);
  let layer = o.layerBase || 0, elapsed = 0, curZ = o.startZ || 0, fanS = -1, tempsDone = false;
  let retracted = o.retracted > 0.2 ? Math.min(o.retracted, 2) : 0;
  const FT = Math.round(p.travelV * 60), fanLog = [];
  const head = (zl, hl, lt, ovh, fo) => {
    out.push('; CHANGE_LAYER', `; Z_HEIGHT: ${zl.toFixed(2)}`, `; LAYER_HEIGHT: ${hl.toFixed(2)}`);
    const no = layer + 1;
    // pomoćni ventilatori i hlađenje komore kao u šablonu za isti broj sloja (layer_change_gcode štampača)
    if (o.aux && o.aux[no]) for (const s of o.aux[no]) out.push(s);
    if (o.m73L) out.push(`M73 L${no}`);
    if (o.m991) out.push(`M991 S0 P${layer}`);
    if (o.timeTotal > 0) {
      const done = (o.timeBefore || 0) + elapsed;
      out.push(`M73 P${clamp(Math.floor((100 * done) / o.timeTotal), 0, 99)} R${Math.max(0, Math.round((o.timeTotal - done) / 60))}`);
    }
    const s = Math.round((fo >= 0 && no > p.fanOff ? fo : fanFor(p, no, lt, ovh)) * 2.55 * 10) / 10;
    if (s !== fanS) { out.push(`M106 S${s}`); fanS = s; fanLog.push([no, zl, s]); }
    if (no >= 2 && !tempsDone) {
      if (p.temp2 > 0) out.push(`M104 S${Math.round(p.temp2)}`);
      if (p.bed2 > 0) out.push(`M140 S${Math.round(p.bed2)}`);
      tempsDone = true;
    }
    layer++;
  };
  const travel = (tx, ty, tz, hop, zFloor) => {
    if (retracted < 0.2) { out.push('G1 E-0.8 F1800'); retracted = 0.8; }
    out.push(`G1 Z${f3(Math.max(curZ, tz, zFloor || 0) + hop)} F600`, `G1 X${f3(tx)} Y${f3(ty)} F${FT}`, `G1 Z${f3(tz)} F600`, `G1 E${f5(retracted)} F1800`);
    curZ = tz; retracted = 0;
  };
  if (g.bottom) {
    const B = g.bottom, nb = B.x.length;
    let li = 0, feat = '', zHi = 0, zHiPrev = 0, npTol = 0;
    for (let i = 0; i < nb; i++) {
      if (li < B.layerStart.length && i === B.layerStart[li]) {
        head(B.layerZ[li], B.layerH[li], 1e9, 0); feat = ''; li++;
        // talasast sloj: susedne linije su na nagibu, pa je materijal pored dizne malo viši od nje; simulacija to dobija kao toleranciju
        if (B.np) { const tol = Math.min(0.8, 2.2 * Math.max(B.layerSlope[li - 1], li > 1 ? B.layerSlope[li - 2] : 0)); if (tol !== npTol) { out.push(`; TALAS_NP_TOL ${tol.toFixed(3)}`); npTol = tol; } }
        // talasast sloj: najviša tačka sloja (i prethodnog), da prazan hod ne zakači vrh talasa
        if (B.np) { const e = li < B.layerStart.length ? B.layerStart[li] : nb; let m = 0; for (let q = i; q < e; q++) if (B.z[q] > m) m = B.z[q]; zHi = Math.max(m, li > 1 ? zHiPrev : 0); zHiPrev = m; }
      }
      if (!B.kind[i]) {
        const d = i ? Math.hypot(B.x[i] - B.x[i - 1], B.y[i] - B.y[i - 1]) : 99, newZ = !i || (B.np ? Math.abs(B.z[i] - curZ) > 0.6 : B.z[i] !== curZ);
        if (newZ || d > 2) travel(B.x[i], B.y[i], B.z[i], newZ ? 0.6 : 0.4, zHi);
        else if (B.np && Math.abs(B.z[i] - curZ) > 5e-4) { out.push(`G1 Z${f3(Math.max(curZ, B.z[i]) + 0.2)} F600`, `G1 X${f3(B.x[i])} Y${f3(B.y[i])} F${FT}`, `G1 Z${f3(B.z[i])} F600`); curZ = B.z[i]; }
        else out.push(`G1 X${f3(B.x[i])} Y${f3(B.y[i])} F${FT}`);
        elapsed += a.bottomT[i];
        continue;
      }
      const fe = B.kind[i] === 1 ? 'Outer wall' : B.kind[i] === 2 ? 'Inner wall' : li > B.nB && B.sparse && B.sparse[li - 1] ? 'Sparse infill' : li > B.nB ? 'Top surface' : 'Bottom surface';
      if (fe !== feat) { out.push(`; FEATURE: ${fe}`, `; LINE_WIDTH: ${p.lineW.toFixed(2)}`); feat = fe; }
      if (B.np && Math.abs(B.z[i] - curZ) > 5e-4) { out.push(`G1 X${f3(B.x[i])} Y${f3(B.y[i])} Z${f3(B.z[i])} E${f5(a.bottomE[i])} F${Math.round(B.v[i] * 60)}`); curZ = B.z[i]; }
      else out.push(`G1 X${f3(B.x[i])} Y${f3(B.y[i])} E${f5(a.bottomE[i])} F${Math.round(B.v[i] * 60)}`);
      elapsed += a.bottomT[i];
    }
  }
  travel(x[0], y[0], z[0], 0.6, g.bottom && g.bottom.np ? Math.max(...g.bottom.layerTop) : 0);
  if (g.bottom && g.bottom.np) out.push('; TALAS_NP_TOL 0');
  let lastF = -1;
  const LT = a.layerTime, OV = a.layerOvh, bucket = (i) => (i < pre ? 0 : 1 + Math.min(LT.length - 2, Math.floor(g.lay[i] + 1e-6)));
  const RW = g.revWall, DR = g.seg ? null : g.drop, aFil = Math.PI * (p.filD / 2) ** 2, dropF = Math.max(1, Math.round((dropRate(p) / aFil) * 60));
  const RSt = g.revStart || null, fine = !!(g.seg || g.mw), hopAcc = g.seg && g.mesh && g.mesh.accel ? Math.round(g.mesh.accel) : 0;
  let ri = 0, accSet = false;
  for (let i = 0; i < a.M; i++) {
    if (RSt ? ri < RSt.length && i === RSt[ri] : i % n === 0) {
      const r = RSt ? ri++ : i / n;
      if (!RW || !RW[r]) {
        // novi sloj: spoljni obrtaj i, ako je dupli, unutrašnji posle njega
        let e;
        if (RSt) e = Math.min(x.length, (ri < RSt.length ? RSt[ri] : x.length) + 1);
        else {
          e = i + n;
          while (RW && e / n < RW.length && RW[e / n]) e += n;
          e = Math.min(x.length, e + 1);
        }
        let zl = -Infinity;
        for (let j = i; j < e; j++) if (z[j] > zl) zl = z[j];
        const b = bucket(i);
        head(zl, i < pre ? p.firstH : p.layer, LT ? LT[b] : 1e9, OV ? OV[b] : 0, a.layerFan ? a.layerFan[b] : -1);
        out.push('; FEATURE: Outer wall', `; LINE_WIDTH: ${p.lineW.toFixed(2)}`);
      } else out.push('; FEATURE: Inner wall', `; LINE_WIDTH: ${p.lineW.toFixed(2)}`);
      lastF = -1;
    }
    const Fi = fine && a.F[i] < 600 ? Math.max(1, Math.round(a.F[i])) : Math.round(a.F[i] / 10) * 10;
    if (hopAcc && !accSet && g.drop && g.drop[i + 2] > 0) { out.push(`M204 S${hopAcc}`); accSet = true; }
    let s = `G1 X${f3(x[i + 1])} Y${f3(y[i + 1])} Z${f3(z[i + 1])} E${f5(a.E[i])}`;
    if (Fi !== lastF) { s += ` F${Fi}`; lastF = Fi; }
    out.push(s);
    if (DR && DR[i + 1] > 0) { out.push(`G1 E${f5(DR[i + 1] / aFil)} F${dropF}`); lastF = -1; }
    elapsed += a.T[i];
  }
  const zEnd = Math.min(a.zMax + 1, o.zCap || Infinity);
  if (accSet) out.push(`M204 S${Math.round(o.accel > 0 ? o.accel : p.accel)}`);
  out.push('; ===== TALAS: non-planar zid, kraj =====', 'G1 E-0.8 F1800', `G1 Z${f3(zEnd)} F600`);
  return { lines: out, layers: layer - (o.layerBase || 0), zEnd, fanLog };
}
function bodyOnlyGcode(g, a) {
  return ['; TALAS — SAMO PUTANJA, BEZ START/END G-KODA.', '; NE STAMPATI OVAKO: sluzi za proveru. Za stampu koristi export u .gcode.3mf sa sablonom.']
    .concat(bodyLines(g, a, {}).lines).join('\n') + '\n';
}

/* ---------------- konfiguracija i aktivni filament ---------------- */

function parseWords(code) {
  const o = {}, re = /([A-Z])\s*(-?\d*\.?\d+)/g;
  let m;
  while ((m = re.exec(code))) if (!(m[1] in o)) o[m[1]] = parseFloat(m[2]);
  return o;
}
const cfgList = (cfg, k, sep) => (cfg[k] == null ? null : String(cfg[k]).split(sep).map((s) => s.trim().replace(/^"|"$/g, '')));
function cfgNum(cfg, k, idx) {
  const a = cfgList(cfg, k, /[,;]/);
  if (!a || !a.length) return null;
  const f = parseFloat(a[Math.min(Math.max(0, idx || 0), a.length - 1)]);
  return isFinite(f) ? f : null;
}
function cfgStr(cfg, k, idx) {
  const a = cfgList(cfg, k, ';');
  return a && a.length ? a[Math.min(Math.max(0, idx || 0), a.length - 1)] : null;
}
// Indeks filamenta koji se stvarno štampa: slice_info (<filament id="N">), pa „; filament: N" iz zaglavlja.
function filamentIndex(hdr, sliceInfo) {
  if (sliceInfo) {
    const ids = [...String(sliceInfo).matchAll(/<filament\s+id="(\d+)"([^>]*)>/g)].map((m) => ({ id: +m[1], g: parseFloat((/used_g="([\d.]+)"/.exec(m[2]) || [])[1] || '0') }));
    if (ids.length) { ids.sort((a, b) => b.g - a.g); return { index: ids[0].id - 1, count: ids.length, source: 'slice_info' }; }
  }
  const h = hdr && hdr.filament;
  if (h) { const ids = String(h).split(/[,;\s]+/).map(Number).filter((v) => v > 0); if (ids.length) return { index: ids[0] - 1, count: ids.length, source: 'header' }; }
  return { index: 0, count: 1, source: 'default' };
}
const PLATE_KEYS = { 'Textured PEI Plate': 'textured_plate_temp', 'Cool Plate': 'cool_plate_temp', 'Engineering Plate': 'eng_plate_temp', 'High Temp Plate': 'hot_plate_temp', 'Smooth PEI Plate': 'hot_plate_temp', 'Supertack Plate': 'supertack_plate_temp', 'Cool Plate (SuperTack)': 'supertack_plate_temp' };
function machineFromConfig(cfg, fi) {
  const idx = fi ? fi.index : 0, o = {};
  const set = (k, v) => { if (v != null && isFinite(v) && v > 0) o[k] = v; };
  set('layer', cfgNum(cfg, 'layer_height'));
  set('firstH', cfgNum(cfg, 'initial_layer_print_height'));
  set('nozzle', cfgNum(cfg, 'nozzle_diameter'));
  set('vzMax', cfgNum(cfg, 'machine_max_speed_z'));
  set('maxH', cfgNum(cfg, 'printable_height'));
  set('accel', cfgNum(cfg, 'outer_wall_acceleration') || cfgNum(cfg, 'default_acceleration'));
  set('accelZ', cfgNum(cfg, 'machine_max_acceleration_z'));
  set('jerkXY', cfgNum(cfg, 'machine_max_jerk_x'));
  set('jerkZ', cfgNum(cfg, 'machine_max_jerk_z'));
  set('travelV', cfgNum(cfg, 'travel_speed'));
  const lw = cfgNum(cfg, 'outer_wall_line_width') || cfgNum(cfg, 'line_width');
  if (lw && lw > 0.1 && lw < 2) o.lineW = lw;
  if (cfg.printable_area) {
    const pts = String(cfg.printable_area).split(',').map((s) => s.split('x').map(Number)).filter((q) => q.length === 2 && q.every(isFinite));
    if (pts.length >= 3) {
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      o.bedW = Math.max(...xs) - Math.min(...xs); o.bedD = Math.max(...ys) - Math.min(...ys);
      o.bedCx = (Math.max(...xs) + Math.min(...xs)) / 2; o.bedCy = (Math.max(...ys) + Math.min(...ys)) / 2;
    }
  }
  // filament koji se stvarno koristi
  set('filD', cfgNum(cfg, 'filament_diameter', idx));
  set('density', cfgNum(cfg, 'filament_density', idx));
  set('flowMax', cfgNum(cfg, 'filament_max_volumetric_speed', idx));
  const num = (k) => cfgNum(cfg, k, idx);
  const plate = PLATE_KEYS[String(cfg.curr_bed_type || '').trim()] || 'hot_plate_temp';
  o.filament = {
    index: idx, count: fi ? fi.count : 1, source: fi ? fi.source : 'default',
    name: (cfgStr(cfg, 'filament_settings_id', idx) || cfgStr(cfg, 'filament_type', idx) || '–').replace(/\s*\([^()]*\.3mf\)\s*$/i, ''), type: cfgStr(cfg, 'filament_type', idx) || '',
    flowMax: num('filament_max_volumetric_speed'), density: num('filament_density'), temp: num('nozzle_temperature'), temp0: num('nozzle_temperature_initial_layer'),
    fanMin: num('fan_min_speed'), fanMax: num('fan_max_speed'), fanOff: num('close_fan_the_first_x_layers'), fanCoolTime: num('fan_cooling_layer_time'),
    fanRamp: num('full_fan_speed_layer'), slowTime: num('slow_down_layer_time'), slowMin: num('slow_down_min_speed'), slowOn: num('slow_down_for_layer_cooling'),
    ovhOn: num('enable_overhang_bridge_fan'), ovhFan: num('overhang_fan_speed'), ovhThr: num('overhang_fan_threshold'),
    bed: cfgNum(cfg, plate, idx), bed0: cfgNum(cfg, plate + '_initial_layer', idx), plate: cfg.curr_bed_type || '',
    vendor: (cfgStr(cfg, 'filament_vendor', idx) || '').replace(/^"|"$/g, ''), color: (cfgStr(cfg, 'filament_colour', idx) || '').replace(/^"|"$/g, '').slice(0, 7),
  };
  o.printer = String(cfg.printer_model || '').replace(/^"|"$/g, '').trim();
  o.spiral = cfgNum(cfg, 'spiral_mode');
  o.relE = cfgNum(cfg, 'use_relative_e_distances');
  return o;
}
// Parametri hlađenja/temperature za P iz aktivnog filamenta.
function coolingFromFilament(f) {
  const o = {};
  if (!f) return o;
  if (f.fanOff != null) o.fanOff = Math.max(0, Math.round(f.fanOff));
  if (f.fanMin != null) o.fanMin = f.fanMin;
  if (f.fanMax != null) o.fanMax = f.fanMax;
  if (f.fanCoolTime != null) o.fanCoolTime = f.fanCoolTime;
  if (f.fanRamp != null) o.fanRamp = Math.max(0, Math.round(f.fanRamp));
  if (f.slowTime != null) o.minLayerTime = f.slowTime;
  if (f.slowMin != null) o.minSpeed = f.slowMin;
  if (f.slowOn != null) o.slowOn = f.slowOn > 0;
  if (f.ovhOn != null) o.ovhOn = f.ovhOn > 0;
  if (f.ovhFan != null) o.ovhFan = f.ovhFan;
  if (f.ovhThr != null) o.ovhThr = f.ovhThr;
  if (f.temp && f.temp0 && f.temp !== f.temp0) o.temp2 = f.temp; else o.temp2 = 0;
  if (f.bed && f.bed0 && f.bed !== f.bed0) o.bed2 = f.bed; else o.bed2 = 0;
  o.fanAuto = true;
  return o;
}

/* ---------------- skener G-koda nad bajtovima ---------------- */

const enc8 = (s) => { const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
const PT = {
  change: enc8('; CHANGE_LAYER'), change2: enc8(';LAYER_CHANGE'), zh: enc8('; Z_HEIGHT:'), lh: enc8('; LAYER_HEIGHT:'), feat: enc8('; FEATURE:'),
  talasA: enc8('; ===== TALAS: non-planar zid, p'), talasB: enc8('; ===== TALAS: non-planar zid, k'), npTol: enc8('; TALAS_NP_TOL '),
  cfgA: enc8('; CONFIG_BLOCK_START'), cfgB: enc8('; CONFIG_BLOCK_END'), wipeA: enc8('; WIPE_START'), wipeB: enc8('; WIPE_END'),
};
function startsB(u8, s, e, pat) { if (e - s < pat.length) return false; for (let k = 0; k < pat.length; k++) if (u8[s + k] !== pat[k]) return false; return true; }
let NI = 0;
function numB(u8, i, e) {
  while (i < e && (u8[i] === 32 || u8[i] === 9)) i++;
  let sign = 1;
  if (u8[i] === 45) { sign = -1; i++; } else if (u8[i] === 43) i++;
  let v = 0, div = 1, seen = false, c;
  while (i < e && (c = u8[i]) >= 48 && c <= 57) { v = v * 10 + (c - 48); i++; seen = true; }
  if (i < e && u8[i] === 46) { i++; while (i < e && (c = u8[i]) >= 48 && c <= 57) { v = v * 10 + (c - 48); div *= 10; i++; seen = true; } }
  NI = i;
  return seen ? (sign * v) / div : NaN;
}
let MX = NaN, MY = NaN, MZ = NaN, ME = NaN, MI = NaN, MJ = NaN, MP = NaN, MR = NaN, ML = NaN;
function wordsB(u8, i, e) {
  MX = MY = MZ = ME = MI = MJ = MP = MR = ML = NaN;
  while (i < e) {
    let c = u8[i];
    if (c === 59) break;
    if (c >= 97 && c <= 122) c -= 32;
    if (c >= 65 && c <= 90) {
      const v = numB(u8, i + 1, e);
      i = NI > i ? NI : i + 1;
      switch (c) {
        case 88: MX = v; break; case 89: MY = v; break; case 90: MZ = v; break; case 69: ME = v; break;
        case 73: MI = v; break; case 74: MJ = v; break; case 80: MP = v; break; case 82: MR = v; break; case 76: ML = v; break;
      }
    } else i++;
  }
}
// Komanda u liniji: vraća 'G'|'M' kod kao broj (npr. G1 → 1001, M73 → 2073), -1 ako nije čista komanda; CI = indeks posle komande.
let CI = 0;
function cmdB(u8, i, e) {
  const c0 = u8[i];
  if (c0 !== 71 && c0 !== 77) return -1;
  let j = i + 1, num = 0, dig = false;
  while (j < e && u8[j] >= 48 && u8[j] <= 57) { num = num * 10 + u8[j] - 48; j++; dig = true; }
  if (!dig || (j < e && u8[j] !== 32 && u8[j] !== 59 && u8[j] !== 9)) return -1;
  CI = j;
  return (c0 === 71 ? 1000 : 2000) + num;
}

function scanBytes(u8, onProgress) {
  const N = u8.length, td = new TextDecoder();
  const cfg = {}, hdr = {}, layers = [], m73 = [];
  let inCfg = false, inHdr = false, abs = true, relE = null, X = 0, Y = 0, Z = 0, eCum = 0, since = 0, maxExtrZ = -Infinity;
  let lastExtrEnd = -1, lastExtrLine = -1, spiralLayer = -1, hasM73L = false, hasM991 = false, g380 = 0, line = 0, firstLayer = -1, cur = -1;
  let hdrMaxZ = null, hdrLayers = null, zAtLast = 0, eAtLast = 0, s = 0, nextProg = 0;
  while (s < N) {
    let e = u8.indexOf(10, s);
    if (e < 0) e = N;
    let le = e;
    if (le > s && u8[le - 1] === 13) le--;
    line++;
    let i = s;
    while (i < le && (u8[i] === 32 || u8[i] === 9)) i++;
    if (i < le) {
      const c0 = u8[i];
      if (c0 === 59) {
        if (startsB(u8, i, le, PT.change) || startsB(u8, i, le, PT.change2)) {
          cur = layers.length;
          layers.push({ off: s, line, z: NaN, h: NaN, x: X, y: Y, zPos: Z, retracted: Math.max(0, -since), eBefore: eCum, maxExtrZ: isFinite(maxExtrZ) ? maxExtrZ : 0, extLen: 0, zLen: 0 });
          if (firstLayer < 0) firstLayer = cur;
        } else if (cur >= 0 && isNaN(layers[cur].z) && startsB(u8, i, le, PT.zh)) layers[cur].z = numB(u8, i + PT.zh.length, le);
        else if (cur >= 0 && isNaN(layers[cur].h) && startsB(u8, i, le, PT.lh)) layers[cur].h = numB(u8, i + PT.lh.length, le);
        else if (cur < 0 || inCfg || startsB(u8, i, le, PT.cfgA)) {
          const str = td.decode(u8.subarray(i, le));
          if (str.startsWith('; CONFIG_BLOCK_START')) inCfg = true;
          else if (str.startsWith('; CONFIG_BLOCK_END')) inCfg = false;
          else if (str.startsWith('; HEADER_BLOCK_START')) inHdr = true;
          else if (str.startsWith('; HEADER_BLOCK_END')) inHdr = false;
          else if (inCfg) { const m = /^;\s*([^=]+?)\s*=\s*(.*)$/.exec(str); if (m) cfg[m[1]] = m[2]; }
          else if (inHdr) {
            const m = /^;\s*([^:]+?)\s*:\s*(.*)$/.exec(str);
            if (m) hdr[m[1]] = m[2];
            if (str.startsWith('; max_z_height:')) hdrMaxZ = { off: s, end: le };
            if (str.startsWith('; total layer number:')) hdrLayers = { off: s, end: le };
          }
        }
      } else {
        const cmd = cmdB(u8, i, le);
        if (cmd >= 1000 && cmd <= 1003) {
          wordsB(u8, CI, le);
          const nx = isNaN(MX) ? X : abs ? MX : X + MX, ny = isNaN(MY) ? Y : abs ? MY : Y + MY, nz = isNaN(MZ) ? Z : abs ? MZ : Z + MZ;
          const de = isNaN(ME) ? 0 : ME, arc = cmd >= 1002;
          if (de > 0 && (nx !== X || ny !== Y || arc)) {
            eCum += de; since = 0; lastExtrEnd = Math.min(N, e + 1); lastExtrLine = line;
            if (nz > maxExtrZ) maxExtrZ = nz;
            if (cur >= 0) { const d = Math.hypot(nx - X, ny - Y), Lc = layers[cur]; Lc.extLen += d; if (Math.abs(nz - Z) > 1e-4) Lc.zLen += d; }
            zAtLast = nz; eAtLast = eCum;
          } else if (de !== 0) since += de;
          X = nx; Y = ny; Z = nz;
        } else if (cmd === 1090) abs = true;
        else if (cmd === 1091) abs = false;
        else if (cmd === 1380) g380++;
        else if (cmd === 2083) relE = true;
        else if (cmd === 2082) relE = false;
        else if (cmd === 2073) {
          wordsB(u8, CI, le);
          if (!isNaN(MP) && !isNaN(MR)) m73.push({ off: s, end: le, P: MP, R: MR });
          if (!isNaN(ML)) hasM73L = true;
        } else if (cmd === 2991) hasM991 = true;
      }
    }
    s = e + 1;
    if (onProgress && s >= nextProg) { onProgress(Math.min(1, s / N)); nextProg = s + N / 40; }
  }
  // Spiral vase: ako profil kaže (spiral_mode), to važi; iz putanje samo kad podatka nema, i tada sloj mora većinom da raste po Z
  // (kratka rampa šava, npr. scarf seam, nije spirala).
  const sm = cfg.spiral_mode != null ? parseFloat(cfg.spiral_mode) : NaN, spiralBy = isNaN(sm) ? 'path' : 'config';
  if (sm !== 0) {
    const thr = sm === 1 ? 0.5 : 0.8;
    for (let k = Math.max(0, firstLayer); k < layers.length; k++) { const L = layers[k]; if (L.extLen > 5 && L.zLen / L.extLen >= thr) { spiralLayer = k; break; } }
  }
  return { u8, cfg, hdr, layers, m73, relE, firstLayer, spiralLayer, spiralBy, lastExtrEnd, lastExtrLine, maxExtrZ, hasM73L, hasM991, g380, hdrMaxZ, hdrLayers, lines: line, zAtLast, eAtLast };
}
// kompatibilnost: skener nad tekstom (testovi, mali šabloni)
function scanGcode(text) { return scanBytes(new TextEncoder().encode(text)); }

// Ivica jednog sloja (spoljni zid), sa lukovima, od zapisa sloja li do bajta endOff.
function layerOutlineBytes(sc, li, endOff) {
  const u8 = sc.u8, L = sc.layers[li];
  let X = L.x, Y = L.y, Z = L.zPos, abs = true, s = L.off, feature = '', anyOuter = false;
  const all = [], outer = [];
  const td = new TextDecoder();
  while (s < endOff) {
    let e = u8.indexOf(10, s);
    if (e < 0 || e > endOff) e = endOff;
    let i = s;
    while (i < e && (u8[i] === 32 || u8[i] === 9)) i++;
    if (i < e) {
      if (u8[i] === 59) { if (startsB(u8, i, e, PT.feat)) feature = td.decode(u8.subarray(i + PT.feat.length, e)).trim().toLowerCase(); }
      else {
        const cmd = cmdB(u8, i, e);
        if (cmd >= 1000 && cmd <= 1003) {
          wordsB(u8, CI, e);
          const nx = isNaN(MX) ? X : abs ? MX : X + MX, ny = isNaN(MY) ? Y : abs ? MY : Y + MY, nz = isNaN(MZ) ? Z : abs ? MZ : Z + MZ;
          const de = isNaN(ME) ? 0 : ME, arc = cmd >= 1002;
          if (de > 0 && (nx !== X || ny !== Y || arc)) {
            const isOuter = feature.indexOf('outer wall') >= 0 || feature.indexOf('external perimeter') >= 0;
            if (isOuter) anyOuter = true;
            const dst = isOuter ? outer : all;
            if (arc) {
              const cx = X + (MI || 0), cy = Y + (MJ || 0), rr = Math.hypot(X - cx, Y - cy);
              const a0 = Math.atan2(Y - cy, X - cx), a1 = Math.atan2(ny - cy, nx - cx), cw = cmd === 1002;
              let sweep = a1 - a0;
              if (cw && sweep >= 0) sweep -= TAU;
              if (!cw && sweep <= 0) sweep += TAU;
              const steps = Math.max(2, Math.ceil((Math.abs(sweep) * rr) / 0.5));
              for (let k = 0; k <= steps; k++) { const an = a0 + (sweep * k) / steps; dst.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]); }
            } else {
              const steps = Math.max(1, Math.ceil(Math.hypot(nx - X, ny - Y) / 0.5));
              for (let k = 0; k <= steps; k++) dst.push([X + ((nx - X) * k) / steps, Y + ((ny - Y) * k) / steps]);
            }
          }
          X = nx; Y = ny; Z = nz;
        } else if (cmd === 1090) abs = true; else if (cmd === 1091) abs = false;
      }
    }
    s = e + 1;
  }
  return anyOuter ? outer : all;
}
// Segmenti ekstruzije zadržanog dela šablona (za 3D prikaz), proređeni do maxSegs.
function keptSegments(sc, endOff, maxSegs) {
  const u8 = sc.u8;
  if (sc.firstLayer < 0 || endOff <= sc.layers[sc.firstLayer].off) return new Float32Array(0);
  const walk = (fn) => {
    let L = sc.layers[sc.firstLayer], X = L.x, Y = L.y, Z = L.zPos, abs = true, s = L.off;
    while (s < endOff) {
      let e = u8.indexOf(10, s);
      if (e < 0 || e > endOff) e = endOff;
      let i = s;
      while (i < e && (u8[i] === 32 || u8[i] === 9)) i++;
      if (i < e && u8[i] !== 59) {
        const cmd = cmdB(u8, i, e);
        if (cmd >= 1000 && cmd <= 1003) {
          wordsB(u8, CI, e);
          const nx = isNaN(MX) ? X : abs ? MX : X + MX, ny = isNaN(MY) ? Y : abs ? MY : Y + MY, nz = isNaN(MZ) ? Z : abs ? MZ : Z + MZ;
          if (!isNaN(ME) && ME > 0 && (nx !== X || ny !== Y)) fn(X, Y, nx, ny, nz);
          X = nx; Y = ny; Z = nz;
        } else if (cmd === 1090) abs = true; else if (cmd === 1091) abs = false;
      }
      s = e + 1;
    }
  };
  let cnt = 0;
  walk(() => { cnt++; });
  const stride = Math.max(1, Math.ceil(cnt / (maxSegs || 300000))), out = new Float32Array(Math.ceil(cnt / stride) * 6 + 6);
  let k = 0, o = 0;
  walk((x0, y0, x1, y1, z1) => { if (k++ % stride === 0) { out[o++] = x0; out[o++] = y0; out[o++] = z1; out[o++] = x1; out[o++] = y1; out[o++] = z1; } });
  return out.slice(0, o);
}

// Komande pomoćnih ventilatora i hlađenja komore iz uvoda sloja šablona (do prvog pokreta), po broju sloja (1, 2, …).
// Bambu ih piše iz layer_change_gcode štampača; deo ventilatora za model (M106 bez P i P1) postavlja Talas sam.
const AUX_RE = /^(M106\s+P(?:[2-9]|\d\d+)\b|M142\b|M622(?:\.1)?\b|M623\b|M1002\s+judge_flag\b)/i;
function auxFanCmds(sc, maxLayers) {
  const u8 = sc.u8, out = {}, td = new TextDecoder(), F = sc.firstLayer;
  if (F < 0) return out;
  for (let k = 0; k < (maxLayers || 40) && F + k < sc.layers.length; k++) {
    const L = sc.layers[F + k], end = F + k + 1 < sc.layers.length ? sc.layers[F + k + 1].off : u8.length, keep = [];
    let s = L.off, guard = 0, wipe = false;
    while (s < end && guard++ < 400) {
      let e = u8.indexOf(10, s);
      if (e < 0 || e > end) e = end;
      let i = s;
      while (i < e && (u8[i] === 32 || u8[i] === 9)) i++;
      if (i < e && u8[i] === 59) {
        if (startsB(u8, i, e, PT.wipeA)) wipe = true;
        else if (startsB(u8, i, e, PT.wipeB)) wipe = false;
      }
      if (wipe) { s = e + 1; continue; }
      if (i < e && u8[i] !== 59) {
        const cmd = cmdB(u8, i, e);
        if (cmd >= 1000 && cmd <= 1003) { wordsB(u8, CI, e); if (!isNaN(MX) || !isNaN(MY)) break; }
        else {
          const str = td.decode(u8.subarray(i, e)).replace(/\r$/, '');
          if (AUX_RE.test(str)) keep.push(str.trim());
        }
      } else if (i < e && (startsB(u8, i, e, PT.feat))) break;
      s = e + 1;
    }
    // prazne uslovne blokove (M622 … M623 bez komandi) izbaci
    const clean = [];
    for (let q = 0; q < keep.length; q++) {
      if (/^M622\.1\b/i.test(keep[q]) && /^M1002/i.test(keep[q + 1] || '') && /^M622\b/i.test(keep[q + 2] || '') && /^M623\b/i.test(keep[q + 3] || '')) { q += 3; continue; }
      clean.push(keep[q]);
    }
    if (clean.length) out[k + 1] = clean;
  }
  return out;
}

function solve3(A, b) {
  const M = A.map((r, i) => r.concat([b[i]]));
  for (let c = 0; c < 3; c++) {
    let piv = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r;
    if (Math.abs(M[piv][c]) < 1e-12) return null;
    [M[c], M[piv]] = [M[piv], M[c]];
    for (let r = 0; r < 3; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; }
  }
  return [M[0][3] / M[0][0], M[1][3] / M[1][1], M[2][3] / M[2][2]];
}
function fitCircle(pts) {
  if (pts.length < 8) return null;
  let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  for (const [px, py] of pts) { if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py; }
  const c0x = (bx0 + bx1) / 2, c0y = (by0 + by1) / 2;
  let rmax = 0;
  for (const [px, py] of pts) rmax = Math.max(rmax, Math.hypot(px - c0x, py - c0y));
  const outer = pts.filter(([px, py]) => Math.hypot(px - c0x, py - c0y) >= 0.85 * rmax);
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sz = 0, sxz = 0, syz = 0;
  const m = outer.length;
  for (const [px0, py0] of outer) {
    const px = px0 - c0x, py = py0 - c0y, zz = px * px + py * py;
    sxx += px * px; sxy += px * py; syy += py * py; sx += px; sy += py; sz += zz; sxz += px * zz; syz += py * zz;
  }
  const sol = solve3([[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, m]], [-sxz, -syz, -sz]);
  if (!sol) return null;
  const cx = -sol[0] / 2 + c0x, cy = -sol[1] / 2 + c0y;
  const r = Math.sqrt(Math.max(0, (sol[0] * sol[0] + sol[1] * sol[1]) / 4 - sol[2]));
  let rms = 0;
  for (const [px, py] of outer) rms += (Math.hypot(px - cx, py - cy) - r) ** 2;
  return { cx, cy, r, rms: Math.sqrt(rms / m), outer };
}

// opts.mode: 'bottom' (deo šablona ostaje) ili 'ring' (samo start i kraj).
// Za 'bottom': opts.stack (ceo predmet ostaje, izričito), opts.keepLayers (broj zadržanih slojeva) ili spiral vase šablon.
function planTemplate(sc, opts) {
  opts = typeof opts === 'string' ? { mode: opts } : opts || {};
  const mode = opts.mode || 'bottom', errors = [], warnings = [], notes = [];
  const fi = filamentIndex(sc.hdr, opts.sliceInfo);
  const mc = machineFromConfig(sc.cfg, fi);
  if (fi.count > 1) warnings.push(`Ploča koristi ${fi.count} filamenta; Talas štampa samo filament ${fi.index + 1}.`);
  if (sc.relE === false || mc.relE === 0) errors.push('Šablon koristi apsolutni E (M82), to još nije podržano.');
  if (sc.firstLayer < 0) errors.push('Nema oznaka slojeva (; CHANGE_LAYER). Da li je fajl iz Bambu Studija?');
  if (sc.lastExtrEnd < 0) errors.push('U šablonu nema ekstruzije.');
  if (sc.g380) notes.push(`G380 komandi: ${sc.g380} (ne diram ih).`);
  const Ls = sc.layers, F = sc.firstLayer;
  let cut = -1, kind = mode, needsChoice = false;
  if (!errors.length) {
    if (mode === 'ring') cut = F;
    else if (opts.stack) { cut = Ls.length; kind = 'stack'; warnings.push(`Zid počinje na ${fmt(sc.maxExtrZ, 2)} mm, iznad celog predmeta iz šablona.`); }
    else if (opts.keepLayers > 0) cut = Math.min(Ls.length, F + Math.round(opts.keepLayers));
    else if (sc.spiralLayer >= 0) cut = sc.spiralLayer;
    else { needsChoice = true; errors.push('Šablon nije u spiral vase modu: izaberi do kog sloja zadržavaš dno, ili „Samo start i kraj".'); }
  }
  const choices = [];
  for (let k = F; k >= 0 && k < Ls.length && choices.length < 60 && Ls[k].z <= 12; k++) choices.push({ keep: k - F + 1, z: Ls[k].z });
  if (needsChoice || errors.length) return { errors, warnings, notes, mc, fi, needsChoice, choices, kind, layersKept: 0, keptMsg: '' };
  const stackAll = cut >= Ls.length;
  const cutOff = stackAll ? sc.lastExtrEnd : Ls[cut].off, cutEndOff = sc.lastExtrEnd;
  const z0 = mode === 'ring' ? 0 : stackAll ? sc.maxExtrZ : Ls[cut].maxExtrZ;
  if (mode !== 'ring' && z0 <= 0) errors.push('Ispod mesta sečenja nema ekstruzije: šablon nema dno. Izaberi „Sopstveno" ili „Bez dna".');
  const retracted = stackAll ? 0 : Ls[cut].retracted, zAtCut = stackAll ? sc.zAtLast : Ls[cut].zPos, keptE = stackAll ? sc.eAtLast : Ls[cut].eBefore;
  const layersKept = mode === 'ring' ? 0 : (stackAll ? Ls.length : cut) - F;
  let outline = null;
  if (!errors.length && mode !== 'ring' && layersKept > 0) {
    const last = (stackAll ? Ls.length : cut) - 1;
    const fit = fitCircle(layerOutlineBytes(sc, last, cutOff));
    if (fit) outline = { pts: fit.outer.length > 4000 ? fit.outer.filter((q, k) => k % Math.ceil(fit.outer.length / 4000) === 0) : fit.outer, cx: fit.cx, cy: fit.cy, r: fit.r, rms: fit.rms, circular: fit.rms < 0.25 };
    else warnings.push('Ne mogu da nađem ivicu dna.');
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  if (outline) { outline.cx = r3(outline.cx); outline.cy = r3(outline.cy); outline.r = r3(outline.r); }
  const keptMsg = mode === 'ring' ? 'Iz šablona se koriste samo start i kraj' : `Zadržavaš ${layersKept} ${slojeva(layersKept)} šablona do ${fmt(z0, 2)} mm`;
  return {
    errors, warnings, notes, mc, fi, needsChoice: false, choices, kind, cutOff, cutEndOff, z0: r3(z0), retracted: r3(retracted), zAtCut: r3(zAtCut),
    keptE, layersKept, outline, keptMsg, cutLayer: cut, aux: auxFanCmds(sc, 40),
  };
}

function footprint(g, plan) {
  if (!plan || !plan.outline || g.p.base !== 'bottom' || g.sample) return null;
  const { pts, cx, cy } = plan.outline;
  const bins = new Float64Array(360).fill(-1);
  const binOf = (px, py) => Math.floor(((((Math.atan2(py - cy, px - cx) / DEG) % 360) + 360) % 360)) % 360;
  for (const [px, py] of pts) { const b = binOf(px, py), r = Math.hypot(px - cx, py - cy); if (r > bins[b]) bins[b] = r; }
  for (let pass = 0; pass < 2; pass++)
    for (let b = 0; b < 360; b++) if (bins[b] < 0) { const l = bins[(b + 359) % 360], r = bins[(b + 1) % 360]; if (l >= 0 || r >= 0) bins[b] = Math.max(l, r); }
  let worst = 0;
  const step = Math.max(1, Math.floor(g.n / 720));
  for (let k = 0; k < g.n; k += step) {
    const i = g.pre + k, b = binOf(g.x[i], g.y[i]);
    if (bins[b] < 0) continue;
    worst = Math.max(worst, Math.abs(Math.hypot(g.x[i] - cx, g.y[i] - cy) - bins[b]));
  }
  return worst;
}

function matchBottom(pIn, fitR, z0, assets) {
  const q = withDefaults(pIn);
  if (q.section === 'stl' && assets && assets.stl) {
    let m = 0;
    for (let j = 0; j < 72; j++) m += stlR(assets.stl, (TAU * j) / 72, (z0 * assets.stl.H) / q.H);
    return { stlScale: Math.round(((fitR + q.lineW / 2) / (m / 72)) * 10000) / 10000 };
  }
  if (q.profileMode === 'curve') {
    const pr = cleanProfile(q.profile).map((r) => r.slice());
    for (let it = 0; it < 5; it++) { const r = profileFn(Object.assign({}, q, { profile: pr }))(z0); pr[0][1] += 2 * (fitR - r); }
    pr[0][1] = Math.round(pr[0][1] * 100) / 100;
    return { profile: pr };
  }
  const u = clamp(z0 / q.H, 0, 1);
  return { dBot: Math.round(((2 * (fitR - (q.dTop / 2) * u - q.bulge * Math.sin(Math.PI * u) + q.lineW / 2)) / (1 - u)) * 100) / 100 };
}

// Spajanje u bajtovima: početak šablona (sa izmenama M73/zaglavlja), naša putanja, kraj šablona sa pomerenim Z.
function assemble(sc, plan, g, a) {
  const u8 = sc.u8, p = g.p, enc = new TextEncoder(), td = new TextDecoder();
  const zCap = plan.mc.maxH || p.maxH;
  const tm = sc.m73, Rfirst = tm.length ? tm[0].R : null;
  let Rcut = null, Rend = null;
  for (const m of tm) { if (m.off < plan.cutOff) Rcut = m.R; if (m.off >= plan.cutEndOff && Rend == null) Rend = m.R; }
  if (Rend == null) Rend = 0;
  const wallMin = a.time / 60, timed = Rfirst != null && Rcut != null;
  const elapsedCut = timed ? Math.max(0, Rfirst - Rcut) : 0, total = timed ? elapsedCut + wallMin + Rend : null;
  const m73 = (el) => `M73 P${clamp(Math.floor((100 * el) / total), 0, 100)} R${Math.max(0, Math.round(total - el))}`;
  const body = bodyLines(g, a, {
    layerBase: plan.layersKept, m73L: sc.hasM73L, m991: sc.hasM991, timeBefore: elapsedCut * 60, timeTotal: total ? total * 60 : 0,
    accel: plan.mc.accel || p.accel, retracted: plan.retracted, startZ: plan.zAtCut, zCap, aux: plan.aux,
  });
  const edits = [];
  if (timed) for (const m of tm) if (m.off < plan.cutOff) edits.push({ off: m.off, end: m.end, text: m73(Rfirst - m.R) });
  if (sc.hdrMaxZ && sc.hdrMaxZ.off < plan.cutOff) edits.push({ off: sc.hdrMaxZ.off, end: sc.hdrMaxZ.end, text: `; max_z_height: ${a.zMax.toFixed(2)}` });
  if (sc.hdrLayers && sc.hdrLayers.off < plan.cutOff) edits.push({ off: sc.hdrLayers.off, end: sc.hdrLayers.end, text: `; total layer number: ${plan.layersKept + body.layers}` });
  edits.sort((x, y) => x.off - y.off);
  const chunks = [];
  let pos = 0;
  for (const ed of edits) { chunks.push(u8.subarray(pos, ed.off)); chunks.push(enc.encode(ed.text)); pos = ed.end; }
  chunks.push(u8.subarray(pos, plan.cutOff));
  chunks.push(enc.encode(body.lines.join('\n') + '\n'));
  // kraj šablona
  const endLines = td.decode(u8.subarray(plan.cutEndOff)).split('\n'), outEnd = [];
  const delta = a.zMax - sc.maxExtrZ, floor = Math.min(body.zEnd, zCap);
  let absPos = true, shifted = 0, floored = 0, skipped = 0, headPart = true, inWipe = false, wipeSkipped = 0;
  const examples = [];
  for (let q = 0; q < endLines.length; q++) {
    let s = endLines[q];
    // brisanje dizne posle poslednjeg sloja šablona vodi na njegove koordinate, a Talas je već uvukao filament i podigao glavu
    if (q < 60 && /^;\s*WIPE_START/.test(s)) { inWipe = true; wipeSkipped++; continue; }
    if (inWipe) { wipeSkipped++; if (/^;\s*WIPE_END/.test(s)) inWipe = false; continue; }
    if (headPart && (/^;\s*stop printing object/i.test(s) || /^M625(\s|;|$)/.test(s.trim()))) { skipped++; continue; }
    if (headPart && s.trim() && !s.startsWith(';')) headPart = false;
    const k = s.indexOf(';');
    let code = k >= 0 ? s.slice(0, k) : s;
    const comment = k >= 0 ? s.slice(k) : '', cu = code.trim().toUpperCase();
    if (/^G90(\s|$)/.test(cu)) absPos = true;
    else if (/^G91(\s|$)/.test(cu)) absPos = false;
    else if (absPos && /^G[0-3](\s|$)/.test(cu) && /Z\s*-?\d*\.?\d+/i.test(code)) {
      code = code.replace(/([Zz])\s*(-?\d*\.?\d+)/, (m0, zc, v) => {
        const zv = parseFloat(v);
        let z1 = Math.min(zv + delta, zCap);
        if (z1 < floor) { z1 = floor; floored++; }
        shifted++;
        if (examples.length < 4) examples.push([zv, z1]);
        return zc + z1.toFixed(3);
      });
      s = code + comment;
    } else if (timed && /^M73\s+P\d+\s+R\d+/.test(cu)) s = m73(elapsedCut + wallMin + (Rend - parseWords(cu.slice(3)).R));
    outEnd.push(s);
  }
  chunks.push(enc.encode(outEnd.join('\n')));
  let size = 0;
  for (const c of chunks) size += c.length;
  const bytes = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) { bytes.set(c, o); o += c.length; }
  return {
    bytes,
    get text() { return td.decode(bytes); },
    info: { delta, shifted, floored, skipped, wipeSkipped, examples, totalMin: total, wallMin, elapsedCut, Rend, layers: plan.layersKept + body.layers, zEnd: body.zEnd, fanLog: body.fanLog },
  };
}

/* ---------------- simulacija celog G-koda ---------------- */

// Segmenti za pregled + provera praznih hodova celom glavom (konus, blok, ventilator) prema mapi visine.
// Delovi: 0 start i servis (pre prvog sloja: linija za čišćenje, brisanje), 3 zadržani slojevi šablona, 1 Talas, 2 kraj.
// Proverava se sve od prvog sloja modela; start se samo prikazuje, jer tu dizna namerno prelazi preko linije za čišćenje.
function simulateGcode(input, o) {
  o = o || {};
  const u8 = typeof input === 'string' ? new TextEncoder().encode(input) : input, NB = u8.length;
  const maxH = o.maxH || Infinity, head = o.head || null, maxShow = o.maxShow || 1500000;
  const est = NB / 26, stride0 = Math.max(1, Math.ceil(est / maxShow));
  let cap = 1 << 17, pos = new Float32Array(cap * 6), kind = new Uint8Array(cap), sec = new Uint8Array(cap), flag = new Uint8Array(cap), lineNo = new Int32Array(cap), n = 0;
  const grow = () => {
    cap *= 2;
    const np = new Float32Array(cap * 6); np.set(pos); pos = np;
    const nk = new Uint8Array(cap); nk.set(kind); kind = nk;
    const ns = new Uint8Array(cap); ns.set(sec); sec = ns;
    const nf = new Uint8Array(cap); nf.set(flag); flag = nf;
    const nl = new Int32Array(cap); nl.set(lineNo); lineNo = nl;
  };
  const G0 = -20, GW = 340, hmap = new Float32Array(GW * GW), CB = 8, CG = Math.ceil(GW / CB), coarse = new Float32Array(CG * CG);
  let hTop = 0;
  const cellOf = (x, y) => { const i = Math.floor(x - G0), j = Math.floor(y - G0); return i < 0 || j < 0 || i >= GW || j >= GW ? -1 : j * GW + i; };
  let kern = null;
  if (head) {
    kern = [];
    const R = Math.ceil(head.headR);
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > head.headR) continue;
      kern.push(dy * GW + dx, d < 1 ? 0.05 : Math.max(0.05, headAllowed(head, d)), dx, dy);
    }
  }
  const KR = head ? Math.ceil(head.headR) : 0;
  const st = { extr: 0, travel: 0, flagged: 0, high: 0, headHits: 0, hitsTpl: 0, hitsOwn: 0, checked: 0, examples: [], maxZ: 0, finalZ: 0, lines: 0, eTotal: 0 };
  let abs = true, X = 0, Y = 0, Z = 0, section = 0, ctr0 = 0, li = 0, npTol = 0;
  const travelHit = (x0, y0, z0, x1, y1, z1) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    // početna tačka se ne proverava: glava je već tu (npr. na kraju zida, među sopstvenim talasima); proverava se kuda ide
    for (let q = 1; q <= steps; q++) {
      const f = q / steps, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, zt = z0 + (z1 - z0) * f;
      if (zt >= hTop + 0.05) continue;
      const c = cellOf(x, y);
      if (c < 0) continue;
      if (!kern) { if (hmap[c] > zt + 0.05 + npTol) return hmap[c]; continue; }
      const ci = c % GW, cj = (c - ci) / GW;
      // brzo odbacivanje: najviši materijal u blokovima 8 mm oko glave nije iznad vrha dizne
      const bi0 = Math.max(0, (ci - KR) >> 3), bi1 = Math.min(CG - 1, (ci + KR) >> 3), bj0 = Math.max(0, (cj - KR) >> 3), bj1 = Math.min(CG - 1, (cj + KR) >> 3);
      let cm = 0;
      for (let bj = bj0; bj <= bj1; bj++) for (let bi = bi0; bi <= bi1; bi++) { const v = coarse[bj * CG + bi]; if (v > cm) cm = v; }
      if (cm <= zt + 0.05 + npTol) continue;
      for (let k = 0; k < kern.length; k += 4) {
        const ii = ci + kern[k + 2], jj = cj + kern[k + 3];
        if (ii < 0 || jj < 0 || ii >= GW || jj >= GW) continue;
        const hv = hmap[c + kern[k]];
        if (hv > zt + kern[k + 1] + npTol) return hv;
      }
    }
    return 0;
  };
  const mark = (x0, y0, x1, y1, z1) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
    for (let q = 0; q <= steps; q++) {
      const c = cellOf(x0 + ((x1 - x0) * q) / steps, y0 + ((y1 - y0) * q) / steps);
      if (c >= 0 && z1 > hmap[c]) { hmap[c] = z1; const ci = c % GW, b = (((c - ci) / GW) >> 3) * CG + (ci >> 3); if (z1 > coarse[b]) coarse[b] = z1; }
    }
    if (z1 > hTop) hTop = z1;
  };
  const seg = (x0, y0, z0, x1, y1, z1, k) => {
    let f = 0, under = 0;
    if (k === 2 && section !== 0) {
      st.checked++;
      under = travelHit(x0, y0, z0, x1, y1, z1);
      if (under > 0) { f = 1; st.headHits++; if (section === 3) st.hitsTpl++; else st.hitsOwn++; }
    }
    if (Math.max(z0, z1) > maxH + 1e-6) { f = 1; st.high++; }
    if (f) { st.flagged++; if (st.examples.length < 6) st.examples.push({ line: li, z: Math.min(z0, z1), zPrinted: under, sec: section }); }
    if (k === 1) mark(x0, y0, x1, y1, z1);
    if ((section === 0 || section === 3) && !f && stride0 > 1 && ctr0++ % stride0 !== 0) return;
    if (n >= cap) grow();
    const b = n * 6;
    pos[b] = x0; pos[b + 1] = y0; pos[b + 2] = z0; pos[b + 3] = x1; pos[b + 4] = y1; pos[b + 5] = z1;
    kind[n] = k; sec[n] = section; lineNo[n] = li; flag[n] = f;
    n++;
  };
  let s = 0, nextProg = 0;
  while (s < NB) {
    let e = u8.indexOf(10, s);
    if (e < 0) e = NB;
    let le = e;
    if (le > s && u8[le - 1] === 13) le--;
    li++;
    let i = s;
    while (i < le && (u8[i] === 32 || u8[i] === 9)) i++;
    if (i < le) {
      if (u8[i] === 59) {
        if (startsB(u8, i, le, PT.talasA)) section = 1;
        else if (startsB(u8, i, le, PT.talasB)) { section = 2; npTol = 0; }
        // talasasti slojevi dna iz Talasa: dozvoljena razlika visine pored dizne (nagib površine)
        else if (section === 1 && startsB(u8, i, le, PT.npTol)) { let t = ''; for (let q = i + PT.npTol.length; q < le; q++) t += String.fromCharCode(u8[q]); const v = parseFloat(t); npTol = v > 0 && v <= 0.8 ? v : 0; }
        else if (section === 0 && (startsB(u8, i, le, PT.change) || startsB(u8, i, le, PT.change2))) section = 3;
      } else {
        const cmd = cmdB(u8, i, le);
        if (cmd === 1090) abs = true;
        else if (cmd === 1091) abs = false;
        else if (cmd >= 1000 && cmd <= 1003) {
          wordsB(u8, CI, le);
          const nx = isNaN(MX) ? X : abs ? MX : X + MX, ny = isNaN(MY) ? Y : abs ? MY : Y + MY, nz = isNaN(MZ) ? Z : abs ? MZ : Z + MZ;
          const e2 = isNaN(ME) ? 0 : ME, arc = cmd >= 1002, moved = nx !== X || ny !== Y || nz !== Z || arc;
          if (moved) {
            const ext = e2 > 0 && (nx !== X || ny !== Y || arc || (section === 1 && nz !== Z)), kk = ext ? 1 : 2;
            if (arc) {
              const cx = X + (MI || 0), cy = Y + (MJ || 0), rr = Math.hypot(X - cx, Y - cy);
              const a0 = Math.atan2(Y - cy, X - cx), a1 = Math.atan2(ny - cy, nx - cx), cw = cmd === 1002;
              let sw = a1 - a0;
              if (cw && sw >= 0) sw -= TAU;
              if (!cw && sw <= 0) sw += TAU;
              const steps = Math.max(2, Math.ceil((Math.abs(sw) * rr) / 2));
              let px = X, py = Y, pz = Z;
              for (let q = 1; q <= steps; q++) {
                const an = a0 + (sw * q) / steps, qx = cx + rr * Math.cos(an), qy = cy + rr * Math.sin(an), qz = Z + ((nz - Z) * q) / steps;
                seg(px, py, pz, qx, qy, qz, kk); px = qx; py = qy; pz = qz;
              }
            } else seg(X, Y, Z, nx, ny, nz, kk);
            if (ext) st.extr++; else st.travel++;
          }
          if (e2 > 0) st.eTotal += e2;
          X = nx; Y = ny; Z = nz;
          if (Z > st.maxZ) st.maxZ = Z;
        }
      }
    }
    s = e + 1;
    if (o.onProgress && s >= nextProg) { o.onProgress(Math.min(1, s / NB)); nextProg = s + NB / 40; }
  }
  st.finalZ = Z; st.lines = li; st.stride0 = stride0;
  return { pos: pos.slice(0, n * 6), kind: kind.slice(0, n), sec: sec.slice(0, n), flag: flag.slice(0, n), line: lineNo.slice(0, n), n, stats: st };
}

/* ---------------- STL ---------------- */

function parseSTL(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length >= 84) {
    const n = dv.getUint32(80, true);
    if (84 + 50 * n === u8.length && n > 0) {
      const tris = new Float32Array(n * 9);
      for (let i = 0; i < n; i++) { const o = 84 + 50 * i + 12; for (let k = 0; k < 9; k++) tris[i * 9 + k] = dv.getFloat32(o + 4 * k, true); }
      return tris;
    }
  }
  const txt = new TextDecoder().decode(u8), re = /vertex\s+([-+\deE.]+)\s+([-+\deE.]+)\s+([-+\deE.]+)/g, v = [];
  let m;
  while ((m = re.exec(txt))) v.push(+m[1], +m[2], +m[3]);
  if (v.length < 9) throw new Error('STL nije prepoznat.');
  return new Float32Array(v.slice(0, Math.floor(v.length / 9) * 9));
}

// Spoljni poluprečnik oko vertikalne ose (tabela nz × nb) + koliko preseka ima unutrašnje delove (to se gubi) + ivice za prikaz.
function stlRadialGrid(tris) {
  const T = tris.length / 9;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < tris.length; i += 3) {
    const x = tris[i], y = tris[i + 1], z = tris[i + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  const H = z1 - z0;
  if (!(H > 1)) throw new Error('STL je prenizak ili prazan.');
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, nb = 720, nz = clamp(Math.ceil(H / 0.5) + 1, 40, 700);
  const lo = z0 + Math.min(0.05, H * 0.001), hi = z1 - Math.min(0.05, H * 0.001), dzL = (hi - lo) / (nz - 1);
  const grid = new Float32Array(nz * nb).fill(-1), gmin = new Float32Array(nz * nb).fill(Infinity), rim = new Float32Array(nb).fill(-1), segs = new Array(nz);
  const put = (l, x, y) => {
    const r = Math.hypot(x, y), b = Math.floor((((Math.atan2(y, x) + TAU) % TAU) / TAU) * nb) % nb, k = l * nb + b;
    if (r > grid[k]) grid[k] = r;
    if (r < gmin[k]) gmin[k] = r;
    const zr = lo + l * dzL - z0;
    if (zr > rim[b]) rim[b] = zr;
  };
  const P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let t = 0; t < T; t++) {
    const o = t * 9;
    for (let v = 0; v < 3; v++) { P[v][0] = tris[o + v * 3] - cx; P[v][1] = tris[o + v * 3 + 1] - cy; P[v][2] = tris[o + v * 3 + 2]; }
    const zlo = Math.min(P[0][2], P[1][2], P[2][2]), zhi = Math.max(P[0][2], P[1][2], P[2][2]);
    const la = Math.max(0, Math.ceil((zlo - lo) / dzL)), lb = Math.min(nz - 1, Math.floor((zhi - lo) / dzL));
    for (let l = la; l <= lb; l++) {
      const zl = lo + l * dzL, q = [];
      for (let e = 0; e < 3; e++) {
        const a = P[e], b = P[(e + 1) % 3];
        if ((a[2] - zl) * (b[2] - zl) < 0 || (a[2] === zl && b[2] !== zl)) {
          const f = (zl - a[2]) / (b[2] - a[2] || 1e-12);
          q.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
        }
      }
      if (q.length < 2) { for (const pp of q) put(l, pp[0], pp[1]); continue; }
      (segs[l] || (segs[l] = [])).push(q[0][0], q[0][1], q[1][0], q[1][1]);
      const [p0, p1] = q, steps = Math.max(1, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.4));
      for (let s = 0; s <= steps; s++) put(l, p0[0] + ((p1[0] - p0[0]) * s) / steps, p0[1] + ((p1[1] - p0[1]) * s) / steps);
    }
  }
  let lost = 0, filled = 0;
  for (let k = 0; k < grid.length; k++) if (grid[k] >= 0) { filled++; if (grid[k] - gmin[k] > 3) lost++; }
  for (let l = 0; l < nz; l++) {
    const row = l * nb;
    let any = false;
    for (let b = 0; b < nb; b++) if (grid[row + b] >= 0) { any = true; break; }
    if (!any) continue;
    for (let pass = 0; pass < 2; pass++)
      for (let b = 0; b < nb; b++) if (grid[row + b] < 0) {
        let dl = 1;
        while (dl < nb / 2 && grid[row + ((b - dl + nb) % nb)] < 0 && grid[row + ((b + dl) % nb)] < 0) dl++;
        grid[row + b] = Math.max(grid[row + ((b - dl + nb) % nb)], grid[row + ((b + dl) % nb)]);
      }
  }
  for (let l = 0; l < nz; l++) if (grid[l * nb] < 0) {
    let d = 1, src = -1;
    while (src < 0 && d < nz) { if (l - d >= 0 && grid[(l - d) * nb] >= 0) src = l - d; else if (l + d < nz && grid[(l + d) * nb] >= 0) src = l + d; d++; }
    if (src >= 0) grid.copyWithin(l * nb, src * nb, src * nb + nb);
  }
  let rmax = 0, rmin = Infinity;
  for (let i = 0; i < grid.length; i++) { if (grid[i] > rmax) rmax = grid[i]; if (grid[i] >= 0 && grid[i] < rmin) rmin = grid[i]; }
  // ivice originalnog modela za preklop u pregledu (relativno: centar ose, z od dna)
  const maxT = 24000, stride = Math.max(1, Math.ceil(T / maxT)), edges = new Float32Array(Math.ceil(T / stride) * 18);
  let eo = 0;
  for (let t = 0; t < T; t += stride) {
    const o = t * 9;
    for (let v = 0; v < 3; v++) {
      const a = o + v * 3, b = o + ((v + 1) % 3) * 3;
      edges[eo++] = tris[a] - cx; edges[eo++] = tris[a + 1] - cy; edges[eo++] = tris[a + 2] - z0;
      edges[eo++] = tris[b] - cx; edges[eo++] = tris[b + 1] - cy; edges[eo++] = tris[b + 2] - z0;
    }
  }
  // gornja ivica po uglu (za kos rub iz modela); prazni uglovi uzimaju suseda
  for (let b = 0; b < nb; b++) if (rim[b] < 0) { let d = 1; while (d < nb / 2 && rim[(b + d) % nb] < 0 && rim[(b - d + nb) % nb] < 0) d++; rim[b] = Math.max(rim[(b + d) % nb], rim[(b - d + nb) % nb], 0); }
  return { grid, nz, nb, H, cx, cy, zmin: z0, rmax, rmin, tris: T, sizeX: x1 - x0, sizeY: y1 - y0, lossFrac: filled ? lost / filled : 0, edges: edges.slice(0, eo), rim, contour: stlContours(segs, nz) };
}
// Pravi obris svakog preseka: duži preseka se spoje u petlje, uzme se najveća (spoljna), okrene suprotno od kazaljke
// i ravnomerno rasporedi po dužini. Prvi nivo počinje gde obris seče +X osu, a svaki sledeći na mestu najbližem početku
// nivoa ispod, pa početak prati model i kad je uvrnut ili podsečen. Nivoi bez obrisa uzimaju najbliži.
function stlContours(segs, nz) {
  const CM = 1024, data = new Float32Array(nz * CM * 2), ok = new Uint8Array(nz);
  let lenMax = 0, px = NaN, py = NaN;
  for (let l = 0; l < nz; l++) {
    const sg = segs[l];
    if (!sg || sg.length < 12) continue;
    const loop = outerLoop(sg);
    if (!loop) continue;
    const m = loop.length / 2, cum = new Float64Array(m + 1);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m; cum[i + 1] = cum[i] + Math.hypot(loop[2 * j] - loop[2 * i], loop[2 * j + 1] - loop[2 * i + 1]); }
    const L = cum[m];
    if (!(L > 1)) continue;
    let s0 = 0;
    if (px === px) {
      // najbliža tačka obrisa početku nivoa ispod
      let best = Infinity;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, ax = loop[2 * i], ay = loop[2 * i + 1], dx = loop[2 * j] - ax, dy = loop[2 * j + 1] - ay, l2 = dx * dx + dy * dy;
        const f = l2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0, d = (ax + dx * f - px) ** 2 + (ay + dy * f - py) ** 2;
        if (d < best) { best = d; s0 = cum[i] + (cum[i + 1] - cum[i]) * f; }
      }
    } else {
      // prvi nivo: presek sa +X osom (y iz − u +), najdalji od ose
      let bx = -Infinity;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, ya = loop[2 * i + 1], yb = loop[2 * j + 1];
        if (ya <= 0 && yb > 0) { const f = -ya / (yb - ya), xc = loop[2 * i] + (loop[2 * j] - loop[2 * i]) * f; if (xc > bx) { bx = xc; s0 = cum[i] + (cum[i + 1] - cum[i]) * f; } }
      }
    }
    let i = 0;
    for (let k = 0; k < CM; k++) {
      const s = (s0 + (L * k) / CM) % L;
      while (cum[i + 1] < s) i++;
      while (i > 0 && cum[i] > s) i--;
      const j = (i + 1) % m, f = (s - cum[i]) / Math.max(1e-12, cum[i + 1] - cum[i]), o = (l * CM + k) * 2;
      data[o] = loop[2 * i] + (loop[2 * j] - loop[2 * i]) * f; data[o + 1] = loop[2 * i + 1] + (loop[2 * j + 1] - loop[2 * i + 1]) * f;
    }
    ok[l] = 1; px = data[l * CM * 2]; py = data[l * CM * 2 + 1];
    if (L > lenMax) lenMax = L;
  }
  let any = false;
  for (let l = 0; l < nz; l++) if (ok[l]) { any = true; break; }
  if (!any) return null;
  for (let l = 0; l < nz; l++) if (!ok[l]) {
    let d = 1, src = -1;
    while (src < 0 && d < nz) { if (l - d >= 0 && ok[l - d]) src = l - d; else if (l + d < nz && ok[l + d]) src = l + d; d++; }
    data.copyWithin(l * CM * 2, src * CM * 2, (src + 1) * CM * 2);
  }
  return { M: CM, nz, data, lenMax };
}
function outerLoop(sg) {
  const ns = sg.length / 4, key = (x, y) => Math.round(x * 500) * 4000037 + Math.round(y * 500);
  const adj = new Map(), add = (k, s) => { const a = adj.get(k); if (a) a.push(s); else adj.set(k, [s]); };
  for (let s = 0; s < ns; s++) { add(key(sg[4 * s], sg[4 * s + 1]), s); add(key(sg[4 * s + 2], sg[4 * s + 3]), s); }
  const used = new Uint8Array(ns);
  let best = null, bestA = 0;
  for (let s0 = 0; s0 < ns; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    const pts = [sg[4 * s0], sg[4 * s0 + 1]];
    let cx = sg[4 * s0 + 2], cy = sg[4 * s0 + 3], guard = 0;
    while (guard++ < ns) {
      pts.push(cx, cy);
      const a = adj.get(key(cx, cy)), kc = key(cx, cy);
      let nx = -1;
      if (a) for (const s of a) if (!used[s]) { nx = s; break; }
      if (nx < 0) break;
      used[nx] = 1;
      if (key(sg[4 * nx], sg[4 * nx + 1]) === kc) { cx = sg[4 * nx + 2]; cy = sg[4 * nx + 3]; } else { cx = sg[4 * nx]; cy = sg[4 * nx + 1]; }
    }
    if (pts.length < 8) continue;
    let A = 0;
    for (let i = 0; i < pts.length; i += 2) { const j = (i + 2) % pts.length; A += pts[i] * pts[j + 1] - pts[j] * pts[i + 1]; }
    A /= 2;
    if (Math.abs(A) > Math.abs(bestA)) { bestA = A; best = pts; }
  }
  if (!best) return null;
  if (bestA < 0) { const r = []; for (let i = best.length - 2; i >= 0; i -= 2) r.push(best[i], best[i + 1]); best = r; }
  return best;
}

/* ---------------- 3MF sa geometrijom (za proveru proporcija u Bambu Studiju) ---------------- */

function shapeMesh(pIn, assets) {
  const p = withDefaults(pIn), z0D = designZ0(p), zTopD = Math.max(z0D + 1, p.H), S0 = makeShape(p, assets, z0D, zTopD);
  // isti opseg kao generate(): uzorak stoji na ploči, a poluprečnik i zidovi se uzimaju sa visine sampleZ naviše
  const sample = !!p.sample, zShift = sample ? clamp(p.sampleZ, z0D, Math.max(z0D, zTopD - 1)) - p.firstH : 0;
  const zTop = sample ? p.firstH + Math.max(2, p.sampleH) : zTopD, dzOf = (zl) => (sample ? Math.max(zl, p.firstH) + zShift : zl);
  const S = { rc: (th, zl) => S0.rc(th, dzOf(zl)) };
  const w = p.lineW, nt = 240, own = !sample && p.base === 'own', dz = 0.5;
  const V = [], Tr = [];
  const ringAt = (fr, zz) => { const s = V.length / 3; for (let j = 0; j < nt; j++) { const th = (TAU * j) / nt, r = Math.max(0.5, fr(th)); V.push(r * Math.cos(th), r * Math.sin(th), zz); } return s; };
  const quad = (a, b, flip) => { for (let j = 0; j < nt; j++) { const j1 = (j + 1) % nt, A = a + j, A1 = a + j1, B0 = b + j, B1 = b + j1; if (!flip) Tr.push(A, A1, B1, A, B1, B0); else Tr.push(A, B1, A1, A, B0, B1); } };
  const dwIn = (zz) => (p.doubleWall && (!(p.dwZone > 0) || dzOf(zz) < z0D + p.dwZone) ? 0.92 * w : 0);
  const outerR = (zz) => (th) => S.rc(th, zz) + w / 2, innerR = (zz) => (th) => S.rc(th, zz) - w / 2 - dwIn(zz);
  const zs = [];
  for (let zz = 0; zz < zTop; zz += dz) zs.push(zz);
  zs.push(zTop);
  const outer = zs.map((zz) => ringAt(outerR(Math.max(zz, 0.01)), zz));
  for (let k = 0; k + 1 < outer.length; k++) quad(outer[k], outer[k + 1], false);
  const zIn0 = own ? p.bottomH : 0, ins = zs.filter((zz) => zz >= zIn0 - 1e-9);
  if (ins[0] > zIn0 + 1e-9) ins.unshift(zIn0);
  const inner = ins.map((zz) => ringAt(innerR(Math.max(zz, 0.01)), zz));
  for (let k = 0; k + 1 < inner.length; k++) quad(inner[k], inner[k + 1], true);
  // poklopci: vrh gleda gore, dno dole; ivice se poklapaju sa trakama zidova u suprotnom smeru
  quad(outer[outer.length - 1], inner[inner.length - 1], false);
  if (!own) quad(inner[0], outer[0], false);
  else if (p.hole === 'none') {
    const c0 = V.length / 3; V.push(0, 0, 0); const c1 = V.length / 3; V.push(0, 0, p.bottomH);
    const b0 = outer[0];
    for (let j = 0; j < nt; j++) { const j1 = (j + 1) % nt; Tr.push(c0, b0 + j1, b0 + j); Tr.push(c1, inner[0] + j, inner[0] + j1); }
  } else {
    const hb = ringAt((th) => holeRadius(p, th), 0), ht = ringAt((th) => holeRadius(p, th), p.bottomH);
    quad(hb, outer[0], false);
    quad(inner[0], ht, false);
    quad(hb, ht, true);
  }
  return { verts: Float32Array.from(V), tris: Uint32Array.from(Tr) };
}
async function geometry3mf(pIn, assets) {
  const m = shapeMesh(pIn, assets), enc = new TextEncoder(), parts = [];
  parts.push('<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Title">Talas</metadata>\n<resources>\n<object id="1" type="model" name="Talas abazur"><mesh><vertices>');
  for (let i = 0; i < m.verts.length; i += 3) parts.push(`<vertex x="${m.verts[i].toFixed(3)}" y="${m.verts[i + 1].toFixed(3)}" z="${m.verts[i + 2].toFixed(3)}"/>`);
  parts.push('</vertices><triangles>');
  for (let i = 0; i < m.tris.length; i += 3) parts.push(`<triangle v1="${m.tris[i]}" v2="${m.tris[i + 1]}" v3="${m.tris[i + 2]}"/>`);
  parts.push('</triangles></mesh></object>\n</resources>\n<build><item objectid="1"/></build>\n</model>\n');
  const files = [
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'],
    ['3D/3dmodel.model', parts.join('')],
  ];
  const t = dosTime(new Date()), out = [];
  for (const [name, txt] of files) {
    const data = enc.encode(txt), comp = await codec.deflateRaw(data);
    out.push({ name, flags: 0x0800, method: 8, time: t.time, date: t.date, crc: crc32(data), usize: data.length, raw: comp });
  }
  return { bytes: writeZip(out), verts: m.verts.length / 3, tris: m.tris.length / 3 };
}

/* ---------------- ZIP / MD5 / CRC32 ---------------- */

const CRC_T = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = (() => { const k = new Int32Array(64); for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0; return k; })();
function md5(u8) {
  const len = u8.length, total = (((len + 8) >>> 6) + 1) * 64;
  const buf = new Uint8Array(total);
  buf.set(u8); buf[len] = 0x80;
  const dv = new DataView(buf.buffer);
  dv.setUint32(total - 8, (len * 8) >>> 0, true);
  dv.setUint32(total - 4, Math.floor((len * 8) / 4294967296), true);
  let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
  const M = new Int32Array(16);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) M[i] = dv.getInt32(off + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, gI;
      if (i < 16) { F = (B & C) | (~B & D); gI = i; }
      else if (i < 32) { F = (D & B) | (~D & C); gI = (5 * i + 1) & 15; }
      else if (i < 48) { F = B ^ C ^ D; gI = (3 * i + 5) & 15; }
      else { F = C ^ (B | ~D); gI = (7 * i) & 15; }
      F = (F + A + MD5_K[i] + M[gI]) | 0;
      A = D; D = C; C = B;
      B = (B + ((F << MD5_S[i]) | (F >>> (32 - MD5_S[i])))) | 0;
    }
    a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
  }
  const out = new Uint8Array(16), o = new DataView(out.buffer);
  o.setInt32(0, a0, true); o.setInt32(4, b0, true); o.setInt32(8, c0, true); o.setInt32(12, d0, true);
  return Array.from(out, (b) => b.toString(16).padStart(2, '0')).join('');
}

const codec = {
  async inflateRaw(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); },
  async deflateRaw(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); },
};
const setCodec = (c) => Object.assign(codec, c);
const utf8d = (u8) => new TextDecoder('utf-8').decode(u8);

function readZip(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 22 - 65535); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('Ovo nije ZIP/3MF fajl.');
  let cnt = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
  if (cnt === 0xffff || cdOff === 0xffffffff) {
    const loc = eocd - 20;
    if (loc >= 0 && dv.getUint32(loc, true) === 0x07064b50) {
      const z = Number(dv.getBigUint64(loc + 8, true));
      if (dv.getUint32(z, true) === 0x06064b50) { cnt = Number(dv.getBigUint64(z + 32, true)); cdOff = Number(dv.getBigUint64(z + 48, true)); }
    }
  }
  const entries = [];
  let o = cdOff;
  for (let k = 0; k < cnt; k++) {
    if (dv.getUint32(o, true) !== 0x02014b50) throw new Error('Oštećen ZIP (centralni direktorijum).');
    const flags = dv.getUint16(o + 8, true), method = dv.getUint16(o + 10, true), time = dv.getUint16(o + 12, true), date = dv.getUint16(o + 14, true);
    const crc = dv.getUint32(o + 16, true);
    let csize = dv.getUint32(o + 20, true), usize = dv.getUint32(o + 24, true);
    const nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true), ext = dv.getUint32(o + 38, true);
    let loff = dv.getUint32(o + 42, true);
    const name = utf8d(u8.subarray(o + 46, o + 46 + nl));
    let xp = o + 46 + nl;
    const xe = xp + xl;
    while (xp + 4 <= xe) {
      const id = dv.getUint16(xp, true), sz = dv.getUint16(xp + 2, true);
      if (id === 1) {
        let q = xp + 4;
        if (usize === 0xffffffff) { usize = Number(dv.getBigUint64(q, true)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(dv.getBigUint64(q, true)); q += 8; }
        if (loff === 0xffffffff) { loff = Number(dv.getBigUint64(q, true)); q += 8; }
      }
      xp += 4 + sz;
    }
    if (dv.getUint32(loff, true) !== 0x04034b50) throw new Error('Oštećen ZIP (lokalno zaglavlje).');
    const ds = loff + 30 + dv.getUint16(loff + 26, true) + dv.getUint16(loff + 28, true);
    entries.push({ name, flags, method, time, date, crc, csize, usize, ext, raw: u8.subarray(ds, ds + csize) });
    o += 46 + nl + xl + cl;
  }
  return entries;
}

function writeZip(entries) {
  const enc = new TextEncoder(), names = entries.map((e) => enc.encode(e.name));
  let size = 22;
  entries.forEach((e, k) => { size += 76 + 2 * names[k].length + e.raw.length; });
  const out = new Uint8Array(size), dv = new DataView(out.buffer), offs = [];
  let o = 0;
  entries.forEach((e, k) => {
    offs.push(o);
    dv.setUint32(o, 0x04034b50, true); dv.setUint16(o + 4, 20, true); dv.setUint16(o + 6, e.flags & 0x0800, true); dv.setUint16(o + 8, e.method, true);
    dv.setUint16(o + 10, e.time, true); dv.setUint16(o + 12, e.date, true); dv.setUint32(o + 14, e.crc >>> 0, true);
    dv.setUint32(o + 18, e.raw.length, true); dv.setUint32(o + 22, e.usize, true); dv.setUint16(o + 26, names[k].length, true); dv.setUint16(o + 28, 0, true);
    out.set(names[k], o + 30); o += 30 + names[k].length;
    out.set(e.raw, o); o += e.raw.length;
  });
  const cd = o;
  entries.forEach((e, k) => {
    dv.setUint32(o, 0x02014b50, true); dv.setUint16(o + 4, 20, true); dv.setUint16(o + 6, 20, true); dv.setUint16(o + 8, e.flags & 0x0800, true);
    dv.setUint16(o + 10, e.method, true); dv.setUint16(o + 12, e.time, true); dv.setUint16(o + 14, e.date, true); dv.setUint32(o + 16, e.crc >>> 0, true);
    dv.setUint32(o + 20, e.raw.length, true); dv.setUint32(o + 24, e.usize, true); dv.setUint16(o + 28, names[k].length, true);
    dv.setUint16(o + 30, 0, true); dv.setUint16(o + 32, 0, true); dv.setUint16(o + 34, 0, true); dv.setUint16(o + 36, 0, true);
    dv.setUint32(o + 38, e.ext || 0, true); dv.setUint32(o + 42, offs[k], true);
    out.set(names[k], o + 46); o += 46 + names[k].length;
  });
  dv.setUint32(o, 0x06054b50, true); dv.setUint16(o + 4, 0, true); dv.setUint16(o + 6, 0, true);
  dv.setUint16(o + 8, entries.length, true); dv.setUint16(o + 10, entries.length, true);
  dv.setUint32(o + 12, o - cd, true); dv.setUint32(o + 16, cd, true); dv.setUint16(o + 20, 0, true);
  return out.subarray(0, o + 22);
}
function dosTime(d) {
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}
function zipMany(files) {
  const t = dosTime(new Date());
  return writeZip(files.map((f) => ({ name: f.name, flags: 0x0800, method: 0, time: t.time, date: t.date, crc: crc32(f.bytes), usize: f.bytes.length, raw: f.bytes })));
}
const zipOne = (name, bytes) => zipMany([{ name, bytes }]);
async function entryData(e) {
  if (e.method === 0) return e.raw;
  if (e.method === 8) return codec.inflateRaw(e.raw);
  throw new Error(`Nepodržana kompresija (${e.method}) za ${e.name}`);
}

async function openTemplate(bytes, fileName) {
  if (/\.gcode$/i.test(fileName || '')) return { kind: 'gcode', fileName, gbytes: bytes, sliceInfo: null };
  const entries = readZip(bytes);
  const ge = entries.find((e) => /^Metadata\/plate_\d+\.gcode$/.test(e.name));
  if (!ge) throw new Error('U fajlu nema G-koda. U Bambu Studiju: Slice, pa File → Export → Export plate sliced file.');
  const gbytes = await entryData(ge);
  const me = entries.find((e) => e.name === ge.name + '.md5');
  let md5Upper = true;
  if (me) { const s = utf8d(await entryData(me)).trim(); md5Upper = s === s.toUpperCase(); }
  const si = entries.find((e) => e.name === 'Metadata/slice_info.config');
  return { kind: '3mf', fileName, entries, gcodeName: ge.name, gbytes, md5Upper, hasMd5: !!me, sliceInfo: si ? utf8d(await entryData(si)) : null };
}
function updateSliceInfo(xml, v) {
  if (!xml) return xml;
  const rep = (re, val) => { xml = xml.replace(re, (m0, a, b) => a + val + b); };
  rep(/(<metadata key="prediction" value=")[^"]*(")/, String(Math.round(v.predictionSec)));
  rep(/(<metadata key="weight" value=")[^"]*(")/, v.weightG.toFixed(2));
  rep(/(<filament [^>]*?used_m=")[^"]*(")/, v.usedM.toFixed(2));
  rep(/(<filament [^>]*?used_g=")[^"]*(")/, v.usedG.toFixed(2));
  return xml;
}
async function build3mf(tf, gcode, ex) {
  ex = ex || {};
  const enc = new TextEncoder(), gbytes = typeof gcode === 'string' ? enc.encode(gcode) : gcode, sum = md5(gbytes);
  const repl = new Map([[tf.gcodeName, gbytes]]);
  if (tf.hasMd5) repl.set(tf.gcodeName + '.md5', enc.encode(tf.md5Upper ? sum.toUpperCase() : sum));
  if (ex.sliceInfo) repl.set('Metadata/slice_info.config', enc.encode(ex.sliceInfo));
  if (ex.thumb) { const tn = tf.gcodeName.replace(/\.gcode$/, '.png'); if (tf.entries.some((e) => e.name === tn)) repl.set(tn, ex.thumb); }
  const now = dosTime(new Date()), out = [];
  for (const e of tf.entries) {
    if (!repl.has(e.name)) { out.push(e); continue; }
    const data = repl.get(e.name), comp = await codec.deflateRaw(data);
    out.push({ name: e.name, flags: e.flags & 0x0800, method: 8, time: now.time, date: now.date, crc: crc32(data), usize: data.length, ext: e.ext, raw: comp });
  }
  return { bytes: writeZip(out), md5: sum };
}

/* ---------------- sklop: presek, spoj sa postoljem, grlo i sijalica ---------------- */

const TALAS_VERSION = '4.3';
// mere spoja abažura i postolja: kad je spoj zaključan, ove vrednosti ostaju iste dok se menja oblik
const JOINT_KEYS = ['base', 'bottomH', 'hole', 'holeD', 'notchD', 'notches', 'notchW', 'bayClear'];
const pick = (o, keys) => { const r = {}; for (const k of keys) r[k] = o[k]; return r; };

// Zid na visini z: najmanji unutrašnji i najveći spoljni poluprečnik po obimu (nA uglova).
function wallRadii(p, S, z, nA) {
  const w = p.lineW, z0D = designZ0(p);
  const dw = p.doubleWall && (!(p.dwZone > 0) || z < z0D + p.dwZone) ? 0.92 * w : 0;
  let rin = Infinity, rout = 0, thIn = 0, thOut = 0;
  for (let k = 0; k < nA; k++) {
    const th = (TAU * k) / nA, rc = S.rc(th, Math.max(0.01, z));
    if (rc - w / 2 - dw < rin) { rin = rc - w / 2 - dw; thIn = th; }
    if (rc + w / 2 > rout) { rout = rc + w / 2; thOut = th; }
  }
  return { rin, rout, thIn, thOut };
}
const shapeOf = (pIn, assets) => { const p = withDefaults(pIn), z0D = designZ0(p), zTop = Math.max(z0D + 1, p.H); return { p, z0D, zTop, S: makeShape(p, assets || {}, z0D, zTop) }; };

// Presek abažura ravni kroz osu pod uglom th: spoljna i unutrašnja ivica zida (r, z) i ploča dna.
function shadeSection(pIn, assets, th) {
  const { p, z0D, zTop, S } = shapeOf(pIn, assets), w = p.lineW;
  const nZ = clamp(Math.ceil(zTop / 0.5), 24, 700), outer = new Float32Array(2 * (nZ + 1)), inner = new Float32Array(2 * (nZ + 1));
  for (let k = 0; k <= nZ; k++) {
    const z = (zTop * k) / nZ, rc = S.rc(th, Math.max(0.01, z));
    const dw = p.doubleWall && (!(p.dwZone > 0) || z < z0D + p.dwZone) ? 0.92 * w : 0;
    outer[2 * k] = rc + w / 2; outer[2 * k + 1] = z; inner[2 * k] = rc - w / 2 - dw; inner[2 * k + 1] = z;
  }
  const plate = p.base === 'own' ? { r0: p.hole === 'none' ? 0 : holeRadius(p, th), r1: S.rc(th, p.bottomH) - w / 2, z0: 0, z1: p.bottomH } : null;
  return { th, outer, inner, plate, H: zTop, amp: ampMax(p) };
}

// Presek STL-a ravni kroz vertikalnu osu (cx, cy) pod uglom th: duži [r0, z0, r1, z1], r < 0 je suprotna strana (th + π).
// Temena tačno na ravni se računaju kao „iznad" (polu-otvoren test), pa presek kroz ivice mreže nije prazan.
function stlSection(tris, cx, cy, zmin, th) {
  const ux = Math.cos(th), uy = Math.sin(th), nx = -uy, ny = ux, out = [];
  for (let o = 0; o < tris.length; o += 9) {
    const q = [];
    for (let e = 0; e < 3; e++) {
      const i = o + e * 3, j = o + ((e + 1) % 3) * 3;
      const di = (tris[i] - cx) * nx + (tris[i + 1] - cy) * ny, dj = (tris[j] - cx) * nx + (tris[j + 1] - cy) * ny;
      if (di >= 0 !== dj >= 0) {
        const f = di / (di - dj), x = tris[i] + (tris[j] - tris[i]) * f, y = tris[i + 1] + (tris[j + 1] - tris[i + 1]) * f, z = tris[i + 2] + (tris[j + 2] - tris[i + 2]) * f;
        q.push((x - cx) * ux + (y - cy) * uy, z - zmin);
      }
    }
    if (q.length >= 4) out.push(q[0], q[1], q[2], q[3]);
  }
  return Float32Array.from(out);
}

// Presek trouglova sa ravni z (iznad dna STL-a): poziva fn(x0, y0, x1, y1) za svaku duž, koordinate oko ose.
function stlSliceZ(tris, cx, cy, zmin, zl, fn) {
  for (let o = 0; o < tris.length; o += 9) {
    const za = tris[o + 2] - zmin, zb = tris[o + 5] - zmin, zc = tris[o + 8] - zmin;
    if ((za < zl && zb < zl && zc < zl) || (za >= zl && zb >= zl && zc >= zl)) continue;
    const q = [];
    for (let e = 0; e < 3; e++) {
      const i = o + e * 3, j = o + ((e + 1) % 3) * 3, z1 = tris[i + 2] - zmin, z2 = tris[j + 2] - zmin;
      if (z1 >= zl !== z2 >= zl) { const f = (zl - z1) / (z2 - z1); q.push(tris[i] + (tris[j] - tris[i]) * f - cx, tris[i + 1] + (tris[j + 1] - tris[i + 1]) * f - cy); }
    }
    if (q.length >= 4) fn(q[0], q[1], q[2], q[3]);
  }
}
// Najveći poluprečnik u ravni z (svi uglovi), tačno: kod duži je najdalja tačka uvek na kraju.
function stlRmaxAt(base, zl) {
  let m = -1;
  stlSliceZ(base.tris, base.cx, base.cy, base.zmin, zl, (x0, y0, x1, y1) => { const r = Math.max(Math.hypot(x0, y0), Math.hypot(x1, y1)); if (r > m) m = r; });
  return m;
}
// Najveći poluprečnik po uglu (nb uglova) u ravni z; korak uzorkovanja prati ugaonu rezoluciju, pa nema praznih uglova.
function stlRingAt(base, zl, nb) {
  const out = new Float32Array(nb).fill(-1), dA = TAU / nb;
  stlSliceZ(base.tris, base.cx, base.cy, base.zmin, zl, (x0, y0, x1, y1) => {
    const rmin = Math.max(1, Math.min(Math.hypot(x0, y0), Math.hypot(x1, y1))), step = Math.max(0.01, 0.45 * rmin * dA);
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 0; k <= steps; k++) {
      const x = x0 + ((x1 - x0) * k) / steps, y = y0 + ((y1 - y0) * k) / steps, r = Math.hypot(x, y);
      const b = Math.floor((((Math.atan2(y, x) + TAU) % TAU) / TAU) * nb) % nb;
      if (r > out[b]) out[b] = r;
    }
  });
  return out;
}

// Najveći poluprečnik materijala oko ose po visini i uglu (mreža), u opsegu [zLo, zHi] iznad dna STL-a.
function stlGridRange(tris, cx, cy, zmin, zLo, zHi, dz, nb) {
  const nz = Math.max(2, Math.round((zHi - zLo) / dz) + 1), grid = new Float32Array(nz * nb).fill(-1), base = { tris, cx, cy, zmin };
  for (let l = 0; l < nz; l++) grid.set(stlRingAt(base, zLo + l * dz, nb), l * nb);
  return { grid, nz, nb, zLo, dz, z: (l) => zLo + l * dz };
}

// Spoj abažura (sopstveno dno sa rupom ili bajonetom) i postolja iz STL-a.
// base = { tris, cx, cy, zmin, H }; o.seat = ručno zadata visina naleganja (mm iznad dna postolja).
function jointMeasure(pIn, assets, base, o) {
  o = o || {};
  const { p, S } = shapeOf(pIn, assets), w = p.lineW, NB = 720, out = { notes: [] };
  const z0D = designZ0(p), dwB = p.doubleWall && (!(p.dwZone > 0) || p.bottomH < z0D + p.dwZone) ? 0.92 * w : 0;
  let hMin = Infinity, hMax = 0, ring = Infinity, ringTh = 0;
  for (let b = 0; b < NB; b++) {
    const th = (TAU * b) / NB, hr = p.base === 'own' && p.hole !== 'none' ? holeRadius(p, th) : 0;
    hMin = Math.min(hMin, hr); hMax = Math.max(hMax, hr);
    const rr = S.rc(th, p.bottomH) - w / 2 - dwB - hr;
    if (rr < ring) { ring = rr; ringTh = th; }
  }
  Object.assign(out, { own: p.base === 'own', plate: p.bottomH, holeD: 2 * hMin, notchD: 2 * hMax, ring, ringTh, bayonet: p.hole === 'bayonet' && hMax > hMin + 0.05 });
  if (!base || !out.own || p.hole === 'none') return out;
  // brza procena iz grube mreže postolja (ako je ima), tačno tek pri polovljenju
  if (base.grid && !base.levelMax) {
    const lm = new Float32Array(base.nz).fill(-1);
    for (let l = 0; l < base.nz; l++) for (let b = 0; b < base.nb; b++) if (base.grid[l * base.nb + b] > lm[l]) lm[l] = base.grid[l * base.nb + b];
    base.levelMax = lm;
  }
  const LM = base.levelMax, eps = Math.min(0.05, base.H * 0.001), dzL = LM ? (base.H - 2 * eps) / (LM.length - 1) : 1;
  const quick = LM ? (z) => { const l = Math.floor((z - eps) / dzL); return Math.max(LM[clamp(l, 0, LM.length - 1)], LM[clamp(l + 1, 0, LM.length - 1)]); } : (z) => stlRmaxAt(base, z);
  const exact = (z) => stlRmaxAt(base, z);
  // granica između dva nivoa, tačno (polovljenjem): najviša/najniža visina gde je postolje šire od r
  const refine = (zA, zB, r, wantTop) => {
    let a = zA, b = zB;
    for (let k = 0; k < 14; k++) { const m = (a + b) / 2, wide = exact(m) >= r; if (wantTop ? wide : !wide) a = m; else b = m; }
    return wantTop ? a : b;
  };
  // naleganje: abažur se spušta dok ne naiđe na deo postolja širi od kruga zareza (zupci prolaze kroz zareze)
  let seat = o.seat != null && isFinite(o.seat) ? +o.seat : null;
  const auto = seat == null;
  if (auto) {
    for (let z = base.H; z >= 0; z -= 0.25) if (quick(z) >= hMax) {
      let zz = z, guard = 0;
      while (zz >= 0 && exact(zz) < hMax && guard++ < 8) zz -= 0.25;
      if (exact(Math.max(0, zz)) >= hMax) { seat = refine(Math.max(0, zz), Math.min(base.H, zz + 0.25), hMax, true); break; }
      z = zz;
    }
    if (seat == null) { seat = 0; out.notes.push('Ništa na postolju nije šire od rupe: abažur bi propao do stola.'); }
  }
  const top = seat + p.bottomH;
  // na čemu abažur stoji: pun obod (rame) ili samo ispusti (zupci veći od zareza)
  const below = stlRingAt(base, Math.max(0, seat - 0.05), NB);
  let cover = 0, rBlock = 0;
  for (let b = 0; b < NB; b++) if (below[b] >= hMax) { cover++; rBlock = Math.max(rBlock, below[b]); }
  out.cover = cover / NB;
  // radijalni zazor u ploči (najuža rupa prema najširem postolju u visini ploče; ne zavisi od okreta)
  let radial = Infinity, radZ = seat, radR = 0;
  for (let z = seat + 0.05; z <= top - 0.05 + 1e-9; z += 0.1) { const r = stlRmaxAt(base, z); if (r < 0) continue; if (hMin - r < radial) { radial = hMin - r; radZ = z; radR = r; } }
  if (!isFinite(radial)) radial = null;
  // zupci iznad ploče: najniža visina gde je postolje šire od rupe
  let teethZ = null;
  for (let z = top; z <= base.H; z += 0.25) if (quick(z) > hMin + 0.02) {
    let zz = z, guard = 0;
    while (zz <= base.H && exact(zz) <= hMin + 0.02 && guard++ < 8) zz += 0.25;
    if (zz <= base.H && exact(zz) > hMin + 0.02) { teethZ = refine(Math.max(top, zz - 0.25), zz, hMin + 0.02, false); break; }
    z = zz;
  }
  const runsAt = (ringR, thr) => {
    const runs = [];
    let start = -1, rT = 0;
    const first = ringR.findIndex((v) => v <= thr);
    if (first < 0) return { runs: [[0, NB]], rT: Math.max(...ringR) };
    for (let k = 0; k <= NB; k++) {
      const b = (first + k) % NB, v = k < NB && ringR[b] > thr;
      if (v) { if (start < 0) start = k; rT = Math.max(rT, ringR[b]); } else if (start >= 0) { runs.push([start, k]); start = -1; }
    }
    return { runs, rT };
  };
  let teeth = null;
  if (teethZ != null) {
    const { runs, rT } = runsAt(stlRingAt(base, Math.min(base.H - 0.01, teethZ + 0.3), NB), hMin + 0.02), widths = runs.map((r) => (Math.max(1, r[1] - r[0] - 1) * 360) / NB);
    teeth = { count: widths.length, width: widths.length ? Math.max(...widths) : 0, r: rT, passR: hMax - rT, passW: p.notchW - (widths.length ? Math.max(...widths) : 0) };
  } else if (out.cover < 0.9 && cover > 0) {
    // abažur se zaustavio na ispustima: to su zupci koji ne prolaze kroz zareze
    const { runs } = runsAt(below, hMax - 1e-6), widths = runs.map((r) => (Math.max(1, r[1] - r[0] - 1) * 360) / NB);
    teeth = { count: widths.length, width: widths.length ? Math.max(...widths) : 0, r: rBlock, passR: hMax - rBlock, passW: p.notchW - (widths.length ? Math.max(...widths) : 0), blocking: true };
  }
  Object.assign(out, { seat, seatAuto: auto, top, radial, radZ, radR, teethZ, axial: teethZ != null ? teethZ - top : null, teeth, depth: base.H - top, baseH: base.H });
  if (teeth && teeth.blocking) out.notes.push(`Abažur staje na ispuste na ${fmt(seat, 1)} mm (${fmt(100 * out.cover, 0)} % obima): zupci su veći od zareza (Ø${fmt(2 * rBlock, 1)} prema Ø${fmt(2 * hMax, 1)}).`);
  if (radial != null && radial < 0) out.notes.push(`Postolje je u visini ploče šire od rupe za ${fmt(-radial, 2)} mm.`);
  if (teeth && !teeth.blocking && (teeth.passR < 0 || teeth.passW < 0)) out.notes.push('Zupci ne prolaze kroz zareze: veći su od zareza.');
  if (out.axial != null && out.axial < 0.05) out.notes.push('Ispod zubaca nema mesta za ploču dna.');
  return out;
}

// Grla E27 (spoljni navoj): obod dole, navoj, prsten koji steže; mere u mm.
const HOLDERS = {
  aling: { name: 'Aling-Conel E27, spoljni navoj', rimD: 50, rimH: 3, threadD: 39, ringD: 54, ringH: 6, ringAt: 10, H: 42 },
  plain: { name: 'E27 bez prstena (Ø40)', rimD: 40, rimH: 0, threadD: 40, ringD: 0, ringH: 0, ringAt: 0, H: 45 },
};
const BULBS = {
  A60: { name: 'A60 (klasična)', type: 'A', D: 60, L: 108 },
  A67: { name: 'A67', type: 'A', D: 67, L: 120 },
  ST64: { name: 'ST64 (Edison)', type: 'ST', D: 64, L: 140 },
  G80: { name: 'G80 (kugla)', type: 'G', D: 80, L: 120 },
  G95: { name: 'G95 (kugla)', type: 'G', D: 95, L: 135 },
  G125: { name: 'G125 (kugla)', type: 'G', D: 125, L: 170 },
};
const E27_CAP = 25;
const bulbOf = (p) => (p.bulb === 'custom' || !BULBS[p.bulb] ? { name: 'Moja sijalica', type: 'A', D: p.bulbD, L: p.bulbL } : BULBS[p.bulb]);
// Profil stakla sijalice: poluprečnik u zavisnosti od visine iznad vrha grla sijalice (h od 0 do Hg).
function bulbProfile(b) {
  const R = b.D / 2, Hg = Math.max(12, b.L - E27_CAP), rn = Math.min(R, 15);
  if (b.type === 'G') {
    const hc = Hg - R, hn = hc - Math.sqrt(Math.max(0, R * R - rn * rn));
    return { R, Hg, hw: hc, r: (h) => (h < 0 || h > Hg ? 0 : h < hn ? rn : Math.sqrt(Math.max(0, R * R - (h - hc) ** 2))) };
  }
  const hw = (b.type === 'ST' ? 0.5 : 0.6) * Hg;
  return { R, Hg, hw, r: (h) => (h < 0 || h > Hg ? 0 : h <= hw ? rn + (R - rn) * Math.sin((Math.PI / 2) * smooth(h / hw)) : R * Math.sqrt(Math.max(0, 1 - ((h - hw) / (Hg - hw)) ** 2))) };
}
// Da li sijalica može da se zameni kroz gornji otvor i koliko je udaljena od zida.
// holderTop = vrh grla (početak stakla) iznad dna abažura; margin = rezerva za prste po strani.
function bulbCheck(pIn, assets, bulb, holderTop, margin) {
  const { p, zTop, S } = shapeOf(pIn, assets), prof = bulbProfile(bulb), zg = holderTop, m = margin || 0;
  let pass = Infinity, passZ = zTop, passD = 0, seated = Infinity, seatedZ = zg;
  for (let z = Math.max(0, zg); z <= zTop + 1e-9; z += 0.5) {
    const rin = wallRadii(p, S, z, 72).rin, h = z - zg;
    const need = (h >= prof.hw ? prof.R : prof.r(h)) + m;
    if (rin - need < pass) { pass = rin - need; passZ = z; passD = 2 * rin; }
    if (h <= prof.Hg) { const sv = rin - prof.r(h); if (sv < seated) { seated = sv; seatedZ = z; } }
  }
  const topD = 2 * wallRadii(p, S, zTop, 144).rin;
  return { ok: pass >= 0, pass, passZ, passD, topD, seated, seatedZ, bulbTop: zg + prof.Hg, sticksOut: zg + prof.Hg - zTop, D: bulb.D, R: prof.R, hw: prof.hw, Hg: prof.Hg, profile: prof };
}

// Obris spoljne ivice zida na visini z (za pogled odozgo): [x0, y0, x1, y1, …] oko ose, mm.
function outlineAt(pIn, assets, z, n) {
  const { p, S } = shapeOf(pIn, assets), N = n || 240, out = new Float32Array(2 * N), w = p.lineW;
  for (let j = 0; j < N; j++) { const th = (TAU * j) / N, r = S.rc(th, Math.max(0.01, z)) + w / 2; out[2 * j] = r * Math.cos(th); out[2 * j + 1] = r * Math.sin(th); }
  return out;
}
// Gornji rub: obris spolja i iznutra na vrhu, slobodan otvor (krug na osi koji prolazi) i najveća unutrašnja mera.
function rimInfo(pIn, assets) {
  const { p, zTop, S } = shapeOf(pIn, assets), w = p.lineW, N = 360, outer = new Float32Array(2 * N), inner = new Float32Array(2 * N);
  const z0D = designZ0(p), dw = p.doubleWall && (!(p.dwZone > 0) || zTop < z0D + p.dwZone) ? 0.92 * w : 0;
  let rinMin = Infinity, rinMax = 0, routMax = 0, thMin = 0;
  for (let j = 0; j < N; j++) {
    const th = (TAU * j) / N, rc = S.rc(th, zTop), ro = rc + w / 2, ri = rc - w / 2 - dw;
    outer[2 * j] = ro * Math.cos(th); outer[2 * j + 1] = ro * Math.sin(th); inner[2 * j] = ri * Math.cos(th); inner[2 * j + 1] = ri * Math.sin(th);
    if (ri < rinMin) { rinMin = ri; thMin = th; }
    rinMax = Math.max(rinMax, ri); routMax = Math.max(routMax, ro);
  }
  const amp = p.pattern === 'none' ? 0 : p.rim === 'wave' ? ampMax(p) : 0;
  return { outer, inner, free: 2 * rinMin, reach: 2 * rinMax, outD: 2 * routMax, thFree: thMin, H: zTop, edgeWave: 2 * amp, rim: p.rim };
}
// Prelaz abažura na postolje: željeni spoljni poluprečnik dna abažura prema obodu postolja na visini naleganja.
// style: 'flush' u ravni, 'over' abažur prelazi preko, 'reveal' obod postolja ostaje vidljiv (linija senke).
// Obod postolja = najveći poluprečnik u gornjih 8 mm ispod naleganja (zaobljen obod se vidi i odozgo i sa strane).
function junctionTarget(base, seat, style, gap) {
  let rb = -1;
  for (let k = 0; k <= 32; k++) rb = Math.max(rb, stlRmaxAt(base, Math.max(0, seat - 0.15 - (8 * k) / 32)));
  if (!(rb > 0)) return null;
  const g = Math.max(0, gap || 0);
  return { rb, target: style === 'over' ? rb + g : style === 'reveal' ? rb - g : rb };
}
// Najveći spoljni poluprečnik dna abažura (z ≈ 0).
function bottomOuter(pIn, assets) {
  const { p, S } = shapeOf(pIn, assets), rw = wallRadii(p, S, 0.01, 144).rout;
  if (p.base !== 'own' || p.bottomShape !== 'circle') return rw;
  let r = 0;
  for (let j = 0; j < 720; j++) r = Math.max(r, S.base((TAU * j) / 720, p.bottomH));
  return Math.max(rw, r + Math.max(0, p.bottomMargin) + p.lineW / 2);
}
// Probno postolje za pregled cele lampe dok nije učitan pravi STL: usko, okretno, sa glatkim zaobljenim obodom.
// Obod se slaže sa prelazom (u ravni, abažur preko, vidljiv obod). Isti oblik kao BASE: { tris, cx, cy, zmin, H, rmax }.
function standIn(pIn, assets) {
  const p = withDefaults(pIn), rs = bottomOuter(p, assets), g = Math.max(0, p.joinGap);
  const rt = Math.max(12, p.joinStyle === 'over' ? rs - g : p.joinStyle === 'reveal' ? rs + g : rs), H = clamp(0.9 * p.H, 80, 200);
  // profil (r, z) odozdo: stopa, vrat, rame i zaobljen obod na vrhu; ravan vrh na kom abažur naleže
  const rr = Math.min(0.25 * rt, 6), prof = [[0, 0], [0.82 * rt, 0], [0.86 * rt, 4], [0.7 * rt, 14], [0.42 * rt, 0.32 * H], [0.38 * rt, 0.55 * H], [0.5 * rt, 0.78 * H], [0.86 * rt, 0.94 * H - rr], [rt, H - rr]];
  for (let k = 1; k <= 8; k++) { const a = (Math.PI / 2) * (k / 8); prof.push([rt - rr + rr * Math.cos(a), H - rr + rr * Math.sin(a)]); }
  prof.push([0, H]);
  const N = 96, T = [];
  const P3 = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, z0] = prof[i], [r1, z1] = prof[i + 1];
    for (let k = 0; k < N; k++) {
      const a0 = (TAU * k) / N, a1 = (TAU * (k + 1)) / N;
      T.push(P3(r0, a0, z0), P3(r1, a0, z1), P3(r1, a1, z1), P3(r0, a0, z0), P3(r1, a1, z1), P3(r0, a1, z0));
    }
  }
  const tris = new Float32Array(T.length * 3);
  T.forEach((v, i) => tris.set(v, i * 3));
  return { tris, cx: 0, cy: 0, zmin: 0, H, rmax: Math.max(rt, 0.86 * rt), rim: rt, standIn: true };
}
// Sredina stakla sijalice iznad dna abažura (za svetlo u renderu).
function bulbCenter(pIn) { const p = withDefaults(pIn), prof = bulbProfile(bulbOf(p)); return p.holderTop + 0.55 * prof.Hg; }

// Izmena parametara tako da najveći spoljni poluprečnik dna (z = 0) bude targetR (nekoliko koraka, kao kod usklađivanja sa šablonom).
function bottomPatch(pIn, assets, targetR) {
  const p0 = withDefaults(pIn);
  const measure = (patch) => {
    const p = Object.assign({}, p0, patch), S = shapeOf(p, assets).S;
    let r = 0;
    for (let j = 0; j < 144; j++) r = Math.max(r, S.rc((TAU * j) / 144, 0.01) + p.lineW / 2);
    return r;
  };
  let patch = p0.section === 'stl' && assets && assets.stl ? { stlScale: p0.stlScale } : p0.profileMode === 'curve' ? { profile: cleanProfile(p0.profile) } : { dBot: p0.dBot };
  for (let it = 0; it < 8; it++) {
    const r = measure(patch), err = targetR - r;
    if (Math.abs(err) < 0.004) break;
    if (patch.stlScale != null) patch = { stlScale: (patch.stlScale * targetR) / Math.max(1, r) };
    else if (patch.profile) { const pr = patch.profile.map((q) => q.slice()); pr[0][1] = clamp(pr[0][1] + 2 * err, 5, 400); patch = { profile: pr }; }
    else patch = { dBot: clamp(patch.dBot + 2 * err, 20, 246) };
  }
  if (patch.stlScale != null) patch.stlScale = Math.round(patch.stlScale * 10000) / 10000;
  if (patch.dBot != null) patch.dBot = Math.round(patch.dBot * 100) / 100;
  if (patch.profile) patch.profile[0][1] = Math.round(patch.profile[0][1] * 100) / 100;
  return patch;
}

/* ---------------- filament: rolne, katalog, Bambu profili, slaganje sa šablonom ---------------- */

// polja rolne ↔ ključevi Bambu profila (isti nazivi kao u CONFIG_BLOCK-u isečenog fajla)
const FIL_MAP = [['temp', 'nozzle_temperature'], ['temp0', 'nozzle_temperature_initial_layer'], ['tLo', 'nozzle_temperature_range_low'], ['tHi', 'nozzle_temperature_range_high'],
  ['flowMax', 'filament_max_volumetric_speed'], ['density', 'filament_density'], ['diameter', 'filament_diameter'], ['flowRatio', 'filament_flow_ratio'],
  ['fanOff', 'close_fan_the_first_x_layers'], ['fanMin', 'fan_min_speed'], ['fanMax', 'fan_max_speed'], ['fanCoolTime', 'fan_cooling_layer_time'], ['fanRamp', 'full_fan_speed_layer'],
  ['slowTime', 'slow_down_layer_time'], ['slowMin', 'slow_down_min_speed'], ['slowOn', 'slow_down_for_layer_cooling'], ['ovhOn', 'enable_overhang_bridge_fan'], ['ovhFan', 'overhang_fan_speed'],
  ['ovhThr', 'overhang_fan_threshold'], ['chamber', 'chamber_temperatures'], ['hrc', 'required_nozzle_HRC']];
const BED_KEYS = { textured: 'textured_plate_temp', hot: 'hot_plate_temp', eng: 'eng_plate_temp', cool: 'cool_plate_temp', supertack: 'supertack_plate_temp' };
const plateKey = (plate) => { const k = PLATE_KEYS[String(plate || '').trim()] || 'hot_plate_temp'; return Object.keys(BED_KEYS).find((b) => BED_KEYS[b] === k) || 'hot'; };
const makeId = () => 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1e8).toString(36);
// vrednost iz Bambu profila: niz po varijanti ekstrudera ili običan tekst
function pv(v, vi) {
  if (v == null) return null;
  const a = Array.isArray(v) ? v : [v];
  if (!a.length) return null;
  return String(a[Math.min(Math.max(0, vi || 0), a.length - 1)]).trim().replace(/^"|"$/g, '');
}
function pnum(v, vi) { const t = pv(v, vi); if (t == null || t === '' || t === 'nil') return null; const f = parseFloat(t.replace('%', '')); return isFinite(f) ? f : null; }
function filSettings(get) {
  const s = { beds: {}, beds0: {} };
  for (const [k, key] of FIL_MAP) { const v = get(key); if (v != null) s[k] = v; }
  for (const b of Object.keys(BED_KEYS)) { const v = get(BED_KEYS[b]), v0 = get(BED_KEYS[b] + '_initial_layer'); if (v != null) s.beds[b] = v; if (v0 != null) s.beds0[b] = v0; }
  return s;
}
// Bambu profil sa nasleđivanjem: roditelj (inherits) pa include šabloni pa sam profil. ext(name) daje roditelja kog nema u fajlovima.
function resolveProfile(name, byName, ext, seen) {
  seen = seen || new Set();
  if (seen.has(name)) throw new Error(`Profil „${name}" nasleđuje sam sebe.`);
  seen.add(name);
  const d = byName.get(name) || (ext && ext(name));
  if (!d) { const e = new Error(`Nedostaje osnovni profil „${name}". Učitaj ga zajedno sa ovim fajlom (u Bambu Studiju: izaberi taj profil, pa File → Export → Export Preset).`); e.missing = name; throw e; }
  const par = d.inherits ? String(Array.isArray(d.inherits) ? d.inherits[0] : d.inherits).trim() : '';
  const out = Object.assign({}, par ? resolveProfile(par, byName, ext, seen) : {});
  for (const inc of [].concat(d.include || [])) { const t = byName.get(inc) || (ext && ext(inc)); if (t) for (const k of Object.keys(t)) if (!['name', 'inherits', 'include', 'from', 'instantiation', 'type', 'setting_id'].includes(k)) out[k] = t[k]; }
  for (const k of Object.keys(d)) if (k !== 'include') out[k] = d[k];
  return out;
}
// Rolna iz razrešenog Bambu profila; vrednosti za „Direct Drive Standard" (obična dizna P2S).
function rollFromProfileMap(map, meta) {
  meta = meta || {};
  const variants = [].concat(map.filament_extruder_variant || []).map(String), vi = Math.max(0, variants.findIndex((v) => /Direct Drive Standard/i.test(v)));
  const name = pv(map.name) || pv(map.filament_settings_id) || 'Filament';
  const compat = [].concat(map.compatible_printers || []).map(String).filter(Boolean);
  const nz = compat.map((c) => /(\d+(?:\.\d+)?)\s*nozzle/.exec(c)).filter(Boolean).map((m) => +m[1]);
  return {
    id: meta.id || makeId(), name: meta.name || name.replace(/\s*@.*$/, ''), profile: name, product: name.replace(/\s*@.*$/, ''),
    vendor: pv(map.filament_vendor) || '', type: (pv(map.filament_type) || '').toUpperCase(), source: meta.source || 'mine', srcNote: meta.srcNote || '',
    printer: meta.printer != null ? meta.printer : (compat[0] || '').replace(/\s+\d+(?:\.\d+)?\s*nozzle.*$/i, ''), nozzle: meta.nozzle != null ? meta.nozzle : nz.length ? nz[0] : null,
    color: meta.color || (pv(map.default_filament_colour) || '').slice(0, 7), s: filSettings((k) => pnum(map[k], vi)),
  };
}
// Rolna iz isečenog fajla: aktivni filament iz CONFIG_BLOCK-a (vrednosti su po filamentu na ploči).
function rollFromConfig(cfg, fi, meta) {
  meta = meta || {};
  const idx = fi ? fi.index : 0, str = (k) => String(cfgStr(cfg, k, idx) || '').replace(/^"|"$/g, '').trim();
  const profile = str('filament_settings_id').replace(/\s*\([^()]*\.3mf\)\s*$/i, '') || str('filament_type') || 'Filament';
  const pm = String(cfg.printer_model || '').replace(/^"|"$/g, '').trim();
  return {
    id: meta.id || makeId(), name: meta.name || profile.replace(/\s*@.*$/, ''), profile, product: profile.replace(/\s*@.*$/, ''), vendor: str('filament_vendor'), type: str('filament_type').toUpperCase(),
    source: 'mine', srcNote: meta.file ? `sačuvano iz ${meta.file}` : '', printer: pm, nozzle: cfgNum(cfg, 'nozzle_diameter'), plate: String(cfg.curr_bed_type || '').replace(/^"|"$/g, '').trim(),
    color: (str('filament_colour') || '').slice(0, 7), filIndex: idx, filCount: fi ? fi.count : 1, s: filSettings((k) => cfgNum(cfg, k, idx)),
  };
}
// Bambu profil (ključevi i nizovi) iz rolne, da uvezen korisnički profil može da nasledi rolnu iz kataloga.
function profileMapFromRoll(r) {
  const m = { name: r.profile, filament_vendor: [r.vendor], filament_type: [r.type], from: 'system' };
  for (const [k, key] of FIL_MAP) if (r.s[k] != null) m[key] = [String(r.s[k]) + (k === 'ovhThr' ? '%' : '')];
  for (const b of Object.keys(BED_KEYS)) { if (r.s.beds && r.s.beds[b] != null) m[BED_KEYS[b]] = [String(r.s.beds[b])]; if (r.s.beds0 && r.s.beds0[b] != null) m[BED_KEYS[b] + '_initial_layer'] = [String(r.s.beds0[b])]; }
  if (r.printer) m.compatible_printers = [`${r.printer}${r.nozzle ? ` ${r.nozzle} nozzle` : ''}`];
  return m;
}
const isFilamentProfile = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && (o.type === 'filament' || o.filament_type != null || o.filament_settings_id != null || o.nozzle_temperature != null);
// Uvoz profila iz Bambu Studija: više JSON objekata odjednom, roditelji iz istih fajlova ili iz kataloga (catalogByName).
function importFilamentProfiles(objs, catalogByName) {
  const byName = new Map(), rolls = [], errors = [];
  const list = [].concat(objs || []).filter(isFilamentProfile);
  for (const o of list) if (o.name) byName.set(String(o.name), o);
  const ext = (n) => (catalogByName && catalogByName.get(n) ? profileMapFromRoll(catalogByName.get(n)) : null);
  // profil koji drugi u istom uvozu nasleđuju je samo osnova, ne posebna rolna
  const parents = new Set(list.map((o) => (o.inherits ? String(Array.isArray(o.inherits) ? o.inherits[0] : o.inherits).trim() : '')).filter(Boolean));
  for (const o of list) {
    if (o.instantiation === 'false' || o.instantiation === false) continue;
    if (o.name && parents.has(String(o.name)) && list.length > 1) continue;
    const name = String(o.name || pv(o.filament_settings_id) || '');
    try {
      const map = name && byName.has(name) ? resolveProfile(name, byName, ext) : Object.assign({}, o);
      rolls.push(rollFromProfileMap(map, { source: 'mine', srcNote: 'uvezeno iz Bambu Studija' + (o.inherits ? `, nasleđuje „${pv(o.inherits)}"` : '') }));
    } catch (e) { errors.push({ name, missing: e.missing || null, msg: e.message }); }
  }
  return { rolls, errors };
}
const filFamily = (t) => String(t || '').toUpperCase().replace(/[-+ ].*$/, '');
// Da li rolna odgovara filamentu iz šablona. Vraća najgori nivo i poruke.
function filamentMatch(roll, tpl) {
  const items = [], add = (level, text) => items.push({ level, text });
  if (!roll) return { level: 'ok', items };
  const rs = roll.s || {};
  if (!tpl) {
    add('info', `Rolna „${roll.name}" (${roll.profile}). Učitaj šablon isečen sa ovim profilom; start šablona određuje zagrevanje.`);
    return { level: 'info', items };
  }
  const ts = tpl.s || {}, ta = String(roll.type || '').toUpperCase(), tb = String(tpl.type || '').toUpperCase(), np = (x) => String(x || '').trim().toLowerCase();
  if (ta && tb && filFamily(ta) !== filFamily(tb))
    add('err', `Rolna je ${ta}, a šablon je isečen za ${tb} („${tpl.profile}"). Start šablona zagreva diznu na ${fmt(ts.temp0 != null ? ts.temp0 : ts.temp, 0)} °C i ploču za ${tb}, pa izbor rolne nije dovoljan. U Bambu Studiju izaberi „${roll.profile}", iseci bilo koji predmet i učitaj taj šablon.`);
  else if (ta && tb && ta !== tb) add('warn', `Rolna je ${ta}, a šablon ${tb} („${tpl.profile}"); proveri temperature i dizne.`);
  else if (np(roll.profile) !== np(tpl.profile)) add('warn', `Isti materijal (${ta || tb}), drugi profil: šablon „${tpl.profile}", rolna „${roll.profile}".`);
  if (roll.nozzle && tpl.nozzle && Math.abs(roll.nozzle - tpl.nozzle) > 0.01) add('err', `Profil rolne je za diznu ${roll.nozzle} mm, a šablon za ${tpl.nozzle} mm.`);
  if (roll.printer && tpl.printer && np(roll.printer) !== np(tpl.printer)) add('warn', `Profil rolne je za ${roll.printer}, a šablon za ${tpl.printer}.`);
  const same = filFamily(ta) === filFamily(tb) || !ta || !tb;
  const t0 = ts.temp0 != null ? ts.temp0 : ts.temp, r0 = rs.temp0 != null ? rs.temp0 : rs.temp;
  if (same && t0 != null && r0 != null && Math.abs(t0 - r0) >= 5)
    add('warn', `Prvi sloj ide na ${fmt(t0, 0)} °C iz starta šablona, a rolna traži ${fmt(r0, 0)} °C` + (rs.temp != null && Math.abs(rs.temp - t0) >= 1 ? `; od drugog sloja Talas prebacuje na ${fmt(rs.temp, 0)} °C.` : '.'));
  const pk = plateKey(tpl.plate), rb = rs.beds ? rs.beds[pk] : null, tb0 = ts.beds0 && ts.beds0[pk] != null ? ts.beds0[pk] : ts.beds ? ts.beds[pk] : null;
  if (rb === 0) add('err', `Profil rolne ne dozvoljava ploču „${tpl.plate}" (temperatura 0).`);
  else if (same && rb != null && tb0 != null && Math.abs(rb - tb0) >= 5) add('warn', `Ploča „${tpl.plate}": start šablona greje na ${fmt(tb0, 0)} °C, rolna traži ${fmt(rb, 0)} °C; od drugog sloja Talas prebacuje na ${fmt(rb, 0)} °C.`);
  if ((rs.hrc || 0) > 3) add('warn', 'Abrazivan filament: treba kaljena dizna.');
  if (!items.length) add('ok', `Šablon je isečen sa istim profilom („${tpl.profile}").`);
  const rank = { ok: 0, info: 1, warn: 2, err: 3 }, level = items.reduce((m, q) => (rank[q.level] > rank[m] ? q.level : m), 'ok');
  return { level, items };
}
// Parametri Talasa iz rolne: protok, gustina, hlađenje i temperature od drugog sloja (posle starta iz šablona).
function rollPatch(roll, tpl) {
  const s = roll.s || {}, o = {};
  if (s.flowMax > 0) o.flowMax = s.flowMax;
  if (s.density > 0) o.density = s.density;
  Object.assign(o, coolingFromFilament({ fanOff: s.fanOff, fanMin: s.fanMin, fanMax: s.fanMax, fanCoolTime: s.fanCoolTime, fanRamp: s.fanRamp, slowTime: s.slowTime, slowMin: s.slowMin, slowOn: s.slowOn, ovhOn: s.ovhOn, ovhFan: s.ovhFan, ovhThr: s.ovhThr, temp: s.temp, temp0: s.temp0 }));
  delete o.bed2;
  const pk = plateKey(tpl ? tpl.plate : roll.plate), rb = s.beds ? s.beds[pk] : null, rb0 = s.beds0 ? s.beds0[pk] : null;
  if (tpl) {
    const ts = tpl.s || {}, t0 = ts.temp0 != null ? ts.temp0 : ts.temp, b0 = ts.beds0 && ts.beds0[plateKey(tpl.plate)] != null ? ts.beds0[plateKey(tpl.plate)] : null;
    o.temp2 = s.temp != null && t0 != null && Math.abs(s.temp - t0) >= 1 ? s.temp : 0;
    o.bed2 = rb != null && rb > 0 && b0 != null && Math.abs(rb - b0) >= 1 ? rb : 0;
  } else o.bed2 = rb != null && rb0 != null && rb > 0 && rb !== rb0 ? rb : 0;
  return o;
}

/* ---------------- vreme, trošak, projekat, verzije, ispravke ---------------- */

// Varijante koje vredi preračunati: koliko bi jedna promena uštedela.
function whatIfVariants(pIn) {
  const p = withDefaults(pIn), v = [];
  v.push({ label: `Brzina ${fmt(p.vxy, 0)} → ${fmt(p.vxy + 20, 0)} mm/s`, o: { vxy: p.vxy + 20 } });
  const lMax = Math.min(0.8 * p.nozzle, p.layer + 0.04);
  if (lMax > p.layer + 0.005) v.push({ label: `Sloj ${fmt(p.layer, 2)} → ${fmt(lMax, 2)} mm`, o: { layer: Math.round(lMax * 100) / 100 } });
  if (p.slowOn) v.push({ label: 'Bez usporavanja kratkih slojeva (lošije hlađenje)', o: { slowOn: false } });
  v.push({ label: `Protok ${fmt(p.flowMax, 0)} → ${fmt(p.flowMax * 1.5, 0)} mm³/s (HF dizna ili filament)`, o: { flowMax: p.flowMax * 1.5 } });
  if (p.doubleWall) v.push({ label: 'Jedan zid umesto duplog', o: { doubleWall: false } });
  if (p.doubleWall && !(p.dwZone > 0)) v.push({ label: 'Dupli zid samo do 15 mm', o: { dwZone: 15 } });
  if (p.pattern === 'blobs') {
    v.push({ label: `Kap ${fmt(p.blobTime, 2)} → ${fmt(p.blobTime * 0.75, 2)} s (manje kapi)`, o: { blobTime: Math.round(p.blobTime * 75) / 100 } });
    v.push({ label: `Uspon po kapi ${fmt(p.blobH, 2)} → ${fmt(p.blobH * 1.25, 2)} mm`, o: { blobH: Math.round(p.blobH * 125) / 100 } });
    v.push({ label: `Razmak stubova ${fmt(p.blobSpacing, 1)} → ${fmt(p.blobSpacing * 1.25, 1)} mm`, o: { blobSpacing: Math.round(p.blobSpacing * 12.5) / 10 } });
  }
  if (p.pattern === 'mesh' || p.pattern === 'radial') v.push({ label: `Brzina niti ${fmt(p.pattern === 'mesh' ? p.meshV : p.radV, 0)} → ${fmt((p.pattern === 'mesh' ? p.meshV : p.radV) + 5, 0)} mm/s`, o: p.pattern === 'mesh' ? { meshV: p.meshV + 5 } : { radV: p.radV + 5 } });
  return v;
}

// Trošak jedne lampe i serije (RSD). sum = { mass (g), time (s) } abažura; c = podešavanja cena.
function costCalc(sum, c) {
  c = c || {};
  const waste = 1 + (+c.waste || 0) / 100, n = Math.max(1, Math.round(+c.batch || 1));
  const shadeFil = ((sum.mass * waste) / 1000) * (+c.filKg || 0), baseFil = (((+c.baseG || 0) * waste) / 1000) * (+c.baseKg || 0);
  const hours = sum.time / 3600 + (+c.baseH || 0), machine = hours * (+c.printerHour || 0);
  const parts = (c.parts || []).reduce((a, q) => a + (+q.rsd || 0), 0), labor = ((+c.assemblyMin || 0) / 60) * (+c.hourRate || 0);
  const piece = shadeFil + baseFil + machine + parts + labor;
  return { shadeFil, baseFil, machine, parts, labor, piece, hours, n, batch: piece * n, batchHours: hours * n, missing: !(+c.filKg > 0) };
}

// Otisak putanje: ako se posle izmene generatora razlikuje, odobrena verzija se više ne štampa isto.
function fingerprint(g, a) {
  return { pts: g.x.length, zMax: Math.round(a.zMax * 1000) / 1000, mass: Math.round(a.mass * 100) / 100, time: Math.round(a.time), len: Math.round(a.len) };
}
const sameFingerprint = (f1, f2) => !!f1 && !!f2 && f1.pts === f2.pts && Math.abs(f1.zMax - f2.zMax) < 0.002 && Math.abs(f1.mass - f2.mass) < 0.02 && Math.abs(f1.time - f2.time) <= 1;

// Projektni fajl .talas: ZIP sa project.json, izvorima (STL, slika), šablonom i fotografijama štampe.
async function packProject(proj, files) {
  const enc = new TextEncoder(), t = dosTime(new Date()), out = [];
  const all = [{ name: 'project.json', bytes: enc.encode(JSON.stringify(proj, null, 1)) }].concat(files || []);
  for (const f of all) {
    const deflate = !/\.(jpe?g|png|webp|3mf|zip)$/i.test(f.name), raw = deflate ? await codec.deflateRaw(f.bytes) : f.bytes;
    out.push({ name: f.name, flags: 0x0800, method: deflate ? 8 : 0, time: t.time, date: t.date, crc: crc32(f.bytes), usize: f.bytes.length, raw });
  }
  return writeZip(out);
}
async function unpackProject(bytes) {
  let ents;
  try { ents = readZip(bytes); } catch (e) { throw new Error('Ovo nije Talas projekat (.talas).'); }
  const files = {};
  for (const e of ents) files[e.name] = await entryData(e);
  if (!files['project.json']) throw new Error('Ovo nije Talas projekat (.talas).');
  const proj = JSON.parse(utf8d(files['project.json']));
  if (!proj || proj.app !== 'talas') throw new Error('Ovo nije Talas projekat (.talas).');
  return { proj, files };
}

// Glavne mere dizajna za poređenje verzija.
function designStats(pIn, assets) {
  const { p, zTop, S } = shapeOf(pIn, assets);
  let maxD = 0, maxZ = 0;
  for (let k = 0; k <= 160; k++) { const z = (zTop * k) / 160, wr = wallRadii(p, S, z, 72); if (2 * wr.rout > maxD) { maxD = 2 * wr.rout; maxZ = z; } }
  const top = wallRadii(p, S, zTop, 144);
  return { H: zTop, topD: 2 * top.rin, bottomD: 2 * bottomOuter(p, assets), maxD, maxZ, amp: ampMax(p), nWaves: p.nWaves, pattern: p.pattern, walls: p.doubleWall ? (p.dwZone > 0 ? 3 : 2) : 1, dwZone: p.dwZone, joint: pick(p, JOINT_KEYS) };
}
function diffVersions(pa, aa, pb, ab, extra) {
  const A = designStats(pa, aa), B = designStats(pb, ab), rows = [];
  const num = (label, a, b, unit, d, tol) => { if (Math.abs(b - a) > (tol || 0.05)) rows.push({ label, a: fmt(a, d) + unit, b: fmt(b, d) + unit, delta: (b > a ? '+' : '−') + fmt(Math.abs(b - a), d) + unit, d: b - a }); };
  num('Visina', A.H, B.H, ' mm', 1);
  num('Gornji otvor', A.topD, B.topD, ' mm', 1);
  num('Najširi deo', A.maxD, B.maxD, ' mm', 1);
  num('Visina najšireg dela', A.maxZ, B.maxZ, ' mm', 0, 1.5);
  num('Prečnik dna', A.bottomD, B.bottomD, ' mm', 1);
  num('Amplituda talasa', A.amp, B.amp, ' mm', 2, 0.005);
  const patLab = (k) => ({ waves: 'paralelni talasi', twist: 'twist', herringbone: 'riblja kost', lattice: 'mreža (dijamanti)', noise: 'organski šum', bands: 'trake', mesh: 'otvorena mreža', radial: 'radijalna mreža', blobs: 'kapi u stubovima', curls: 'kovrdže', ribs: 'pruge sa ravnom osnovom', calib: 'kalibracija', none: 'bez šare' }[k] || k);
  if (A.pattern !== B.pattern) rows.push({ label: 'Šara', a: patLab(A.pattern), b: patLab(B.pattern), delta: 'promenjena' });
  else num('Talasa po krugu', A.nWaves, B.nWaves, '', 0, 0.5);
  if (pa.pattern === 'mesh' && pb.pattern === 'mesh') {
    num('Visina reda mreže', pa.meshPitch, pb.meshPitch, ' mm', 1, 0.05);
    num('Dodir u čvoru', pa.meshNode, pb.meshNode, ' mm', 2, 0.01);
    num('Debljina niti', pa.meshStrand, pb.meshStrand, ' mm', 2, 0.01);
    if (!!pa.drops !== !!pb.drops) rows.push({ label: 'Kapi u čvorovima', a: pa.drops ? 'da' : 'ne', b: pb.drops ? 'da' : 'ne', delta: 'promenjeno' });
    else if (pa.drops) num('Veličina kapi', pa.dropVol, pb.dropVol, ' mm³', 1, 0.05);
  }
  const wl = (s) => (s.walls === 1 ? 'jedan' : s.walls === 2 ? 'dupli' : `dupli do ${fmt(s.dwZone, 0)} mm`);
  if (A.walls !== B.walls || (A.walls === 3 && A.dwZone !== B.dwZone)) rows.push({ label: 'Zid', a: wl(A), b: wl(B), delta: 'promenjen' });
  // silueta: presek po visini, rebra, gornji rub, prelaz na postolje
  const qa = withDefaults(pa), qb = withDefaults(pb), J = (v) => JSON.stringify(v);
  const secLab = (q) => (q.section === 'blend' ? `po visini, ${cleanKeys(q.secKeys).length} preseka` : { circle: 'krug', polygon: 'poligon', flower: 'cvet', stl: 'STL' }[q.section] || q.section);
  if (secLab(qa) !== secLab(qb) || (qa.section === 'blend' && qb.section === 'blend' && J(cleanKeys(qa.secKeys)) !== J(cleanKeys(qb.secKeys)))) rows.push({ label: 'Presek', a: secLab(qa), b: secLab(qb), delta: 'promenjen' });
  const ribRow = (label, n, d, c, sh) => {
    const lab = (q) => (q[d] ? `${q[n]} × ${fmt(q[d], 1)} mm, ${{ soft: 'meko', sharp: 'oštar žleb', tri: 'trougao' }[q[sh]] || q[sh]}` : 'bez');
    if ((qa[d] || qb[d]) && (lab(qa) !== lab(qb) || J(cleanCurve(qa[c])) !== J(cleanCurve(qb[c])) || qa.ribTwist !== qb.ribTwist)) rows.push({ label, a: lab(qa), b: lab(qb), delta: lab(qa) === lab(qb) ? 'druga kriva ili uvrtanje' : 'promenjena' });
  };
  ribRow('Velika rebra', 'ribN', 'ribDepth', 'ribCurve', 'ribShape');
  ribRow('Fina rebra', 'fineN', 'fineDepth', 'fineCurve', 'fineShape');
  const rimLab = (q) => ({ wave: 'prati talas', flat: `ravan, ${fmt(q.rimH, 1)} mm`, inset: `uvučen ${fmt(q.rimIn, 1)} mm` }[q.rim] || q.rim);
  if (rimLab(qa) !== rimLab(qb)) rows.push({ label: 'Gornji rub', a: rimLab(qa), b: rimLab(qb), delta: 'promenjen' });
  // opcije iz v4: opis jedne i druge verzije; red se prikaže samo kad se opisi razlikuju
  const opt = (label, f) => { const a = f(qa), b = f(qb); if (a !== b) rows.push({ label, a, b, delta: 'promenjeno' }); };
  const open = (q) => openPattern(q), both = (k) => qa.pattern === k && qb.pattern === k;
  if (both('mesh')) opt('Mreža: red i čvor', (q) => `${Math.round(q.meshLayers)} sl. u redu` + (q.meshOver > 0 ? `, nadvišenje ${fmt(q.meshOver, 2)} mm${q.meshOverCal ? ' (toranj)' : ''}` : '') + (q.meshSlow > 0 ? `, spora zona ${fmt(q.meshSlow, 0)}%` : '') + (q.meshNodeFlow !== 100 ? `, čvor ${fmt(q.meshNodeFlow, 0)}%` : ''));
  if (both('radial')) opt('Radijalna mreža', (q) => `±${fmt(q.radAmp, 2)} mm${q.radOut ? ', samo napolje' : ''}, ${Math.round(q.radLayers)} sl.${q.radLayers > 1 ? (q.radShape === 'round' ? ', zaobljene ljuske' : ', ravne ljuske') : ''}`);
  if (both('blobs')) opt('Kapi u stubovima', (q) => `${{ straight: 'pravo', lean: 'nagnuto', zigzag: 'cik-cak', wave: 'talasasto', diamonds: 'dijamanti', drops: 'kapljice' }[q.blobPattern] || q.blobPattern}, razmak ${fmt(q.blobSpacing, 1)} mm, uspon ${fmt(q.blobH, 2)} mm, kap ${fmt(q.blobFlow * q.blobTime, 1)} mm³, ${Math.round(q.blobTop)} linije na vrhu`);
  opt('Oblik gornje ivice', (q) => (open(q) || q.rimTop === 'flat' ? 'ravna' : q.rimTop === 'stl' ? 'iz modela' : `${{ slant: 'kos rez', saddle: 'sedlo', waves: `talasi × ${Math.round(q.rimTopN)}` }[q.rimTop]}, ${fmt(q.rimTopAmp, 1)} mm`));
  opt('Pruge debljine', (q) => (q.stripes && !q.doubleWall && !open(q) ? `${Math.round(q.stripeA)} + ${Math.round(q.stripeB)} sl., ${fmt(q.stripeW, 2)} mm` + (Math.round(q.stripeSpiral) ? `, spirala × ${Math.abs(Math.round(q.stripeSpiral))}` : '') : 'bez'));
  opt('Drugi talas i maska', (q) => { const z = !open(q) && q.pattern !== 'none' && q.pattern !== 'calib', t = []; if (z && q.wave2On && q.pattern !== 'noise') t.push(`drugi talas × ${Math.round(q.wave2N)}, ${fmt(q.wave2Mix, 0)}%`); if (z && q.maskOn) t.push(`maska: ${{ noise: 'šum', cells: 'ćelije', stripes: 'pruge', gradient: 'prelaz', spot: 'tačka', image: 'slika' }[q.maskType] || q.maskType}`); return t.join('; ') || 'bez'; });
  opt('Razmak duplog zida', (q) => (q.doubleWall && !open(q) && q.dwSpace > q.lineW ? `${fmt(q.dwSpace, 1)} mm` + (q.dwPhase ? `, talas pomeren ${fmt(q.dwPhase, 0)}%` : '') : 'spojeni ili jedan zid'));
  // opcije iz v4.2 (Non-planar)
  if (both('radial')) opt('Radijalna mreža: šara', (q) => `pomeraj ${fmt(q.radShift, 0)}%` + (q.radTwist ? `, uvrtanje ${fmt(q.radTwist, 0)}°${q.radTwistMode === 'zigzag' ? ' cik-cak' : ''}` : '') + (q.radRandom > 0 ? `, nasumično ${fmt(q.radRandom, 0)}%` : '') +
    (q.radWeaveMask ? ', tkanje po maski' : '') + (q.radFlow > 0 ? `, lutanje ${fmt(q.radFlow, 1)} mm` : '') + (q.radScalePat !== 'all' ? `, ${{ diag: 'dijagonale', zigzag: 'cik-cak', diamonds: 'dijamanti' }[q.radScalePat] || q.radScalePat}` : '') +
    (q.radPlain > 0 ? `, ${Math.round(q.radPlain)} ravna kruga` : '') + (q.radSink > 0 ? `, dolina −${fmt(q.radSink, 1)} mm` : '') + (q.radBulge ? `, ispupčenje ${fmt(q.radBulge, 0)}%` : ''));
  if (both('curls')) opt('Kovrdže', (q) => `${fmt(q.curlW, 1)} × ${fmt(q.curlLen, 1)} mm, ${q.curlIn ? 'unutra' : 'napolje'}, pomeraj ${fmt(q.curlShift, 0)}%, ${fmt(q.curlV, 0)} mm/s`);
  if (both('ribs')) opt('Pruge sa ravnom osnovom', (q) => `${Math.round(q.ribLayers)} sl., rast ${Math.round(q.ribGrow)} sl., most ${fmt(q.ribV, 0)} mm/s`);
  if (both('mesh')) opt('Mreža: oblik reda', (q) => (q.meshRow === 'claw' ? `kandže, stopalo ${fmt(q.clawFoot, 0)}%, plato ${fmt(q.clawTop, 0)}%, kosina ${fmt(q.clawSkew, 0)}%` : 'talas'));
  opt('Šav', (q) => (q.purgeStart ? 'ka liniji za čišćenje' : `${fmt(q.seamAngle || 0, 0)}°`));
  opt('Spore zone talasa', (q) => (!open(q) && (q.wavePeakZone > 0 || q.waveValleyZone > 0) ? `vrh ${fmt(q.wavePeakZone, 0)}% na ${fmt(q.wavePeakV, 0)} mm/s, dolina ${fmt(q.waveValleyZone, 0)}% na ${fmt(q.waveValleyV, 0)} mm/s` : 'ne'));
  opt('Maska: linija i drugi sloj', (q) => { const t = []; if (q.maskOn && !open(q)) { if (q.maskLine > 0) t.push(`linija ±${fmt(q.maskLine, 0)}%`); if (q.mask2Type !== 'off') t.push(`drugi sloj ${q.mask2Type} (${q.mask2Blend})`); if (q.maskAmp === false) t.push('bez uticaja na talas'); } return t.join(', ') || 'ne'; });
  opt('Zatvoren vrh', (q) => (q.roofOn && !open(q) ? `nagib ${fmt(q.roofIncline, 0)}°, razmak ${fmt(q.roofSpacing, 0)}%, otvor Ø${fmt(q.roofHole, 0)} mm` : 'ne'));
  opt('Rame na prepustu', (q) => (q.ovhFlat && !open(q) ? 'da' : 'ne'));
  opt('Talasasto dno', (q) => (q.wavyBase && q.base === 'own' && !open(q) ? `ravna sredina ${fmt(q.wavyFlat, 0)}%` : 'ne'));
  opt('Različiti zidovi', (q) => (q.doubleWall && !open(q) && q.dwOuter !== 'same' ? { radial: 'spoljni sa šarom u ravni', plain: 'spoljni ravan', inplain: 'unutrašnji ravan' }[q.dwOuter] || q.dwOuter : 'isti'));
  opt('Otvoren zid', (q) => (q.openWall && !q.doubleWall && !open(q) ? `prorez ${fmt(q.slotWidth, 0)} mm na ${fmt(q.slotAngle, 0)}°${q.slotBlobs ? ', kapi na ivicama' : ''}` : 'ne'));
  opt('Pun predmet', (q) => (q.solid && q.base === 'own' ? `${Math.round(q.solidPerims)} perim., ispuna ${fmt(q.solidInfill, 0)}%, ${Math.round(q.solidTop)} kore` : 'ne'));
  opt('Tanji slojevi na prepustu', (q) => (q.ovhThin && !open(q) ? `od ${fmt(q.ovhThinFrom, 0)}°, do ${fmt(q.ovhThinMin, 0)}%` : 'ne'));
  opt('Oblik dna', (q) => (q.base !== 'own' ? '—' : q.bottomShape === 'circle' ? `krug, +${fmt(q.bottomMargin, 1)} mm` : 'prati zid'));
  if (qa.section === 'stl' && qb.section === 'stl') opt('STL', (q) => (q.stlMode === 'contour' ? 'pravi obris' : 'najdalja tačka'));
  if (extra) { num('Vreme štampe', extra.ta / 60, extra.tb / 60, ' min', 0, 0.5); num('Masa', extra.ma, extra.mb, ' g', 1, 0.05); }
  const jointSame = JOINT_KEYS.every((k) => A.joint[k] === B.joint[k]);
  rows.push({ label: 'Spoj sa postoljem', a: '', b: '', delta: jointSame ? 'isti' : 'promenjen' });
  return { rows, jointSame, A, B };
}
// Razlika druge verzije za svaku tačku putanje: radijalno (oblik, reljef) i po Z (talas), mm; NaN iznad vrha druge verzije.
function pathDelta(g, assetsA, pb, assetsB) {
  const a = shapeOf(g.p, assetsA), b = shapeOf(pb, assetsB), N = g.x.length, d = new Float32Array(N);
  const ncA = a.p.pattern === 'noise' ? noiseComps(a.p) : null, ncB = b.p.pattern === 'noise' ? noiseComps(b.p) : null, zs = g.zs || 0;
  for (let i = 0; i < N; i++) {
    const dx = g.x[i] - a.p.cx, dy = g.y[i] - a.p.cy, th = (Math.atan2(dy, dx) + TAU) % TAU;
    const zb = i < g.pre ? a.p.firstH + zs : g.z0 + (g.lay[i] >= 0 ? g.lay[i] : 0) * a.p.layer + zs;
    if (zb > b.zTop + 1e-6) { d[i] = NaN; continue; }
    const dr = b.S.rc(th, Math.max(0.01, zb)) - a.S.rc(th, Math.max(0.01, zb));
    const dzw = zOffset(b.p, th, zb, b.z0D, b.zTop, ncB) - zOffset(a.p, th, zb, a.z0D, a.zTop, ncA);
    d[i] = Math.abs(dr) > Math.abs(dzw) ? dr : dzw;
  }
  return d;
}

// Predlog ispravke za proveru: [{ label, patch }] ili [{ label, action }]; patch se probno primenjuje.
function fixFor(c, g, a, hc) {
  const p = g.p, r2 = (v) => Math.round(v * 100) / 100, out = [];
  if (c.id === 'head' && hc.worstEx > 0 && p.pattern === 'mesh') {
    const nw = Math.max(2, Math.floor(p.nWaves * 0.8));
    out.push({ label: `Okaca po krugu ${p.nWaves} → ${nw}`, patch: { nWaves: nw } });
    out.push({ label: `Visina reda ${fmt(p.meshPitch, 1)} → ${fmt(r2(Math.max(p.meshNode + 0.3, p.meshPitch * 0.8)), 1)} mm`, patch: { meshPitch: r2(Math.max(p.meshNode + 0.3, p.meshPitch * 0.8)) } });
  }
  if (c.id === 'mesh' && c.level !== 'ok' && g.mesh && g.mesh.kind === 'ribs') {
    const m = g.mesh, tLim = 0.7 * p.lineW;
    if (p.layer + (2 * m.A) / m.grow > tLim + 1e-6) {
      const gN = tLim > p.layer + 0.01 ? Math.ceil((2 * m.A) / (tLim - p.layer)) : 0;
      if (gN && gN <= 30) out.push({ label: `Slojeva rasta ${m.grow} → ${gN}`, patch: { ribGrow: gN, ribLayers: Math.max(Math.round(p.ribLayers), gN + 4) } });
      const aN = r2(Math.max(0.1, (m.grow * (tLim - p.layer)) / 2));
      if (tLim > p.layer + 0.01 && aN < p.amp) out.push({ label: `Visina talasa ${fmt(p.amp, 2)} → ${fmt(aN, 2)} mm`, patch: { amp: aN } });
      if (p.layer > 0.2) out.push({ label: `Visina sloja ${fmt(p.layer, 2)} → 0,20 mm`, patch: { layer: 0.2 } });
    }
    if (m.cellW > 10) { const nw = Math.ceil(p.nWaves * (m.cellW / 8)); out.push({ label: `Talasa po krugu ${p.nWaves} → ${nw}`, patch: { nWaves: nw } }); }
    return out;
  }
  if (c.id === 'mesh' && c.level !== 'ok' && g.mesh && g.mesh.kind === 'curls') {
    const m = g.mesh, wC = 2 * m.A;
    if (!(m.A > m.cellW / TAU)) out.push({ label: `Širina kovrdže ${fmt(p.curlW, 1)} → ${fmt(r2(Math.max(1, 0.75 * m.cellW)), 1)} mm`, patch: { curlW: r2(Math.max(1, 0.75 * m.cellW)) } });
    if (wC > 1.6 * m.cellW) out.push({ label: `Korak kovrdža ${fmt(p.curlLen, 1)} → ${fmt(r2(wC / 0.75), 1)} mm`, patch: { curlLen: r2(wC / 0.75) } });
    if (wC > 8) out.push({ label: `Širina kovrdže ${fmt(p.curlW, 1)} → 6,0 mm`, patch: { curlW: 6 } });
    return out;
  }
  // gornja ivica: spusti kos ili talasast rub toliko da glava prođe pored višeg dela
  if (c.id === 'head' && hc.worstEx > 0 && g.rim && hc.worstZ > g.zTop + g.zs - g.rim.zone - 1 && p.rimTopAmp > 0.5) {
    const k = clamp((hc.worstAllowed / Math.max(0.05, hc.worstAllowed + hc.worstEx)) * 0.9, 0.2, 0.95), aN = Math.max(0.5, Math.floor(p.rimTopAmp * k * 2) / 2);
    if (aN < p.rimTopAmp) out.push({ label: `Spusti rub ${fmt(p.rimTopAmp, 1)} → ${fmt(aN, 1)} mm da glava prođe`, patch: { rimTopAmp: aN } });
  }
  if (c.id === 'roof' && c.level === 'warn' && g.roof) out.push({ label: `Nagib krova ${fmt(p.roofIncline, 0)} → 35°`, patch: { roofIncline: 35 } });
  if (c.id === 'wavy' && c.level === 'warn' && p.layer > 0.2) out.push({ label: `Visina sloja ${fmt(p.layer, 2)} → 0,20 mm`, patch: { layer: 0.2 } });
  if (c.id === 'mesh' && c.level !== 'ok' && g.mesh) {
    const m = g.mesh;
    if (m.node >= 0.7 * m.d) out.push({ label: `Dodir u čvoru ${fmt(m.node, 2)} → ${fmt(r2(0.6 * m.d), 2)} mm`, patch: { meshNode: r2(0.6 * m.d) } });
    if (!(m.A > 0.05)) out.push({ label: `Visina reda ${fmt(p.meshPitch, 1)} → ${fmt(r2(m.node + 1.6), 1)} mm`, patch: { meshPitch: r2(m.node + 1.6) } });
    if (m.bridge > 9) { const nw = Math.ceil(p.nWaves * (m.bridge / 8)); out.push({ label: `Okaca po krugu ${p.nWaves} → ${nw}`, patch: { nWaves: nw } }); }
    if (m.holeH > 7) out.push({ label: `Visina reda ${fmt(p.meshPitch, 1)} → ${fmt(r2((7 + m.node + m.d) / 2), 1)} mm`, patch: { meshPitch: r2((7 + m.node + m.d) / 2) } });
  }
  if (c.id === 'mesh' && c.level !== 'ok' && g.mesh && g.mesh.kind === 'radial') {
    const m = g.mesh;
    if (2 * m.A * m.eMax <= 1.1 * p.lineW) out.push({ label: `Pomeraj ${fmt(p.radAmp, 2)} → ${fmt(r2(0.8 * p.lineW + 0.1), 2)} mm`, patch: { radAmp: r2(0.8 * p.lineW + 0.1) } });
    if (m.bridge > 12) { const nw = Math.ceil(p.nWaves * (m.bridge / 10)); out.push({ label: `Okaca po krugu ${p.nWaves} → ${nw}`, patch: { nWaves: nw } }); }
  }
  if (c.id === 'blobs' && c.level !== 'ok' && g.mesh) {
    const m = g.mesh;
    if (m.d > 0.9 * m.spacing) out.push({ label: `Razmak stubova ${fmt(p.blobSpacing, 1)} → ${fmt(r2(1.4 * m.d), 1)} mm`, patch: { blobSpacing: r2(1.4 * m.d) } });
    if (m.flow > p.flowMax) out.push({ label: `Protok ${fmt(p.blobFlow, 1)} → ${fmt(r2(p.flowMax), 1)} mm³/s`, patch: { blobFlow: r2(p.flowMax), blobTime: r2((p.blobTime * p.blobFlow) / p.flowMax) } });
  }
  if (c.id === 'stripes' && c.level === 'warn') out.push({ label: `Šira linija ${fmt(p.stripeW, 2)} → ${fmt(r2(clamp(p.stripeW, 0.6 * p.nozzle, 2 * p.nozzle)), 2)} mm`, patch: { stripeW: r2(clamp(p.stripeW, 0.6 * p.nozzle, 2 * p.nozzle)) } });
  if (c.id === 'thick' && c.level !== 'ok' && g.rim && p.rimTopZone > 0) out.push({ label: 'Visina prelaza ruba: sama', patch: { rimTopZone: 0 } });
  if (c.id === 'head' && hc.worstEx > 0 && p.pattern !== 'calib' && p.pattern !== 'mesh' && p.amp > 0) {
    const k = hc.worstAllowed / Math.max(1e-6, hc.worstAllowed + hc.worstEx);
    out.push({ label: `Amplituda ${fmt(p.amp, 2)} → ${fmt(r2(p.amp * k * 0.95), 2)} mm`, patch: { amp: r2(p.amp * k * 0.95) } });
  }
  if (c.id === 'slope' && a.maxSlope > p.slopeMax && p.amp > 0 && p.pattern !== 'mesh') {
    const k = Math.tan(p.slopeMax * DEG) / Math.tan(a.maxSlope * DEG);
    out.push({ label: `Amplituda ${fmt(p.amp, 2)} → ${fmt(r2(p.amp * k * 0.95), 2)} mm`, patch: { amp: r2(p.amp * k * 0.95) } });
    const nw = Math.max(2, Math.floor(p.nWaves * k));
    if (nw < p.nWaves) out.push({ label: `Talasa po krugu ${p.nWaves} → ${nw}`, patch: { nWaves: nw } });
  }
  if (c.id === 'thick' && c.level !== 'ok') {
    if (['twist', 'herringbone', 'lattice'].includes(p.pattern)) out.push({ label: `Pomeraj talasa ${fmt(p.twist, 2)} → ${fmt(r2(p.twist * 0.7), 2)} °/mm`, patch: { twist: r2(p.twist * 0.7) } });
    out.push({ label: `Ulaz talasa ${fmt(p.rampIn, 1)} → ${fmt(Math.max(p.rampIn * 1.5, p.rampIn + 4), 1)} mm`, patch: { rampIn: Math.round(Math.max(p.rampIn * 1.5, p.rampIn + 4) * 2) / 2 } });
  }
  if (c.id === 'relief' && c.level !== 'ok' && g.reliefStep > 0) {
    const k = ((0.45 * p.lineW) / g.reliefStep) * 0.9;
    if (g.textActive) out.push({ label: `Reljef slova ${fmt(p.textDepth, 2)} → ${fmt(r2(p.textDepth * k), 2)} mm`, patch: { textDepth: r2(p.textDepth * k) } });
    if (g.texActive) out.push({ label: `Dubina teksture ${fmt(p.texDepth, 2)} → ${fmt(r2(p.texDepth * k), 2)} mm`, patch: { texDepth: r2(p.texDepth * k) } });
  }
  if (c.id === 'ovh' && c.level !== 'ok' && p.profileMode === 'simple' && p.section !== 'stl' && Math.abs(p.bulge) > 0.5)
    out.push({ label: `Ispupčenje ${fmt(p.bulge, 1)} → ${fmt(r2(p.bulge * 0.6), 1)} mm`, patch: { bulge: r2(p.bulge * 0.6) } });
  // nagib sa rebara: bok rebra je strm zbog dubine (i uvrtanja); obe veličine nagib menjaju srazmerno
  if (c.id === 'ovh' && c.level !== 'ok' && (p.ribDepth || p.fineDepth) && (a.ovhPath || 0) >= a.overhang - 0.5) {
    const k = Math.tan(43 * DEG) / Math.tan(Math.max(44, a.ovhPath) * DEG);
    if (p.ribTwist) out.push({ label: `Uvrtanje rebara ${fmt(p.ribTwist, 2)} → ${fmt(r2(p.ribTwist * k), 2)} °/mm`, patch: { ribTwist: r2(p.ribTwist * k) } });
    if (p.ribDepth) out.push({ label: `Dubina velikih rebara ${fmt(p.ribDepth, 1)} → ${fmt(r2(p.ribDepth * k), 1)} mm`, patch: { ribDepth: r2(p.ribDepth * k) } });
    if (p.fineDepth) out.push({ label: `Dubina finih rebara ${fmt(p.fineDepth, 2)} → ${fmt(r2(p.fineDepth * k), 2)} mm`, patch: { fineDepth: r2(p.fineDepth * k) } });
  }
  if (c.id === 'bed' && c.level === 'err') {
    const room = Math.min(p.cx, p.bedW - p.cx, p.cy, p.bedD - p.cy) - p.bedMargin, k = (room / g.rOut) * 0.995;
    if (k > 0.2 && k < 1) {
      const patch = { dBot: r2(p.dBot * k), dTop: r2(p.dTop * k), bulge: r2(p.bulge * k), stlScale: Math.round(p.stlScale * k * 10000) / 10000 };
      if (p.profileMode === 'curve') patch.profile = cleanProfile(p.profile).map((q) => [q[0], r2(q[1] * k)]);
      out.push({ label: `Smanji prečnik ${fmt(100 * (1 - k), 1)} % da stane na ploču`, patch });
    }
  }
  if (c.id === 'height' && c.level === 'err') out.push({ label: `Visina ${fmt(p.H, 0)} → ${fmt(Math.floor(p.maxH - ampMax(p) - 1), 0)} mm`, patch: { H: Math.floor(p.maxH - ampMax(p) - 1) } });
  if (c.id === 'foot' && c.level === 'err') out.push({ label: 'Uskladi sa dnom iz šablona', action: 'align' });
  if (c.id === 'vz' && a.nCapZ) out.push({ label: `Brzina ${fmt(p.vxy, 0)} → ${fmt(Math.floor((p.vxy * p.vzMax) / a.vzNeed), 0)} mm/s (bez Z ograničenja)`, patch: { vxy: Math.max(10, Math.floor((p.vxy * p.vzMax) / a.vzNeed)) } });
  if (c.id === 'flow' && a.nCapF) out.push({ label: `Brzina ${fmt(p.vxy, 0)} → ${fmt(Math.floor((p.vxy * p.flowMax) / a.flowNeed), 0)} mm/s (bez ograničenja protoka)`, patch: { vxy: Math.max(10, Math.floor((p.vxy * p.flowMax) / a.flowNeed)) } });
  return out;
}

/* ---------------- ceo export jednog predmeta (worker, serija, testovi) ---------------- */

const errLevel = (c, p) => c.level === 'err' && !(c.id === 'head' && p.pattern === 'calib');
// T = { tf, sc, plans: { bottom, ring } }; vraća proveren .gcode.3mf ili razloge zašto nije napravljen.
async function exportJob(T, params, assets, o) {
  o = o || {};
  const prog = o.onProgress || (() => {});
  const g = generate(params, assets), p = g.p, a = analyze(g), hc = headCheck(g);
  const plan = g.sample || p.base !== 'bottom' ? T.plans.ring : T.plans.bottom;
  const zMax = a.zMax;
  if (!plan) return { ok: false, reasons: ['Šablon: nema plana za ovaj način dna.'], zMax, a };
  const tplState = { errors: plan.errors, warnings: plan.warnings, keptMsg: plan.keptMsg, footprint: footprint(g, plan) };
  const ch = checks(g, a, hc, tplState), reasons = ch.filter((c) => errLevel(c, p)).map((c) => `${c.title}: ${c.detail}`);
  const sum = { time: a.time, mass: a.mass, filLen: a.filLen, zMax, nSlow: a.nSlow, layers: Math.round(g.loops) };
  if (reasons.length && !o.force) return { ok: false, reasons, checks: ch, zMax, sum };
  prog(0.15, 'Spajam sa šablonom');
  const asm = assemble(T.sc, plan, g, a);
  prog(0.35, 'Simuliram ceo G-code');
  const sim = simulateGcode(asm.bytes, { maxH: plan.mc.maxH || p.maxH, head: p, maxShow: o.maxShow || 800000, onProgress: (f) => prog(0.35 + 0.45 * f, 'Simuliram ceo G-code') });
  const st = sim.stats;
  const ex = (sec) => { const e = st.examples.find((q) => (sec === 3 ? q.sec === 3 : q.sec !== 3) && q.zPrinted > 0); return e ? ` (linija ${e.line}, Z ${fmt(e.z, 2)} mm, materijal do ${fmt(e.zPrinted, 2)} mm)` : ''; };
  if (st.hitsOwn) reasons.push(`Simulacija: ${st.hitsOwn} praznih hodova prolazi kroz odštampano${ex(1)}`);
  if (st.hitsTpl) reasons.push(`Simulacija: ${st.hitsTpl} praznih hodova u zadržanom delu šablona prolazi kroz odštampano${ex(3)}`);
  if (st.high) reasons.push(`Simulacija: ${st.high} pokreta iznad visine štampača`);
  if (st.finalZ < zMax - 1e-3) reasons.push(`Simulacija: glava se na kraju spušta na ${fmt(st.finalZ, 2)} mm, ispod vrha ${fmt(zMax, 2)} mm`);
  const out = { ok: !reasons.length, reasons, checks: ch, zMax, sum, info: asm.info, sim: o.keepSim ? sim : { stats: st }, plan: { kind: plan.kind, keptMsg: plan.keptMsg, layersKept: plan.layersKept } };
  if (!out.ok && !o.force) return out;
  if (T.tf.kind === 'gcode') { out.bytes = asm.bytes; out.ext = '.gcode'; prog(1, 'Gotovo'); return out; }
  prog(0.85, 'Pakujem .gcode.3mf');
  out.ext = '.gcode.3mf';
  const usedM = a.filLen / 1000 + (plan.keptE || 0) / 1000, usedG = a.mass + ((plan.keptE || 0) * Math.PI * (p.filD / 2) ** 2 / 1000) * p.density;
  const sliceInfo = updateSliceInfo(T.tf.sliceInfo, { predictionSec: (asm.info.totalMin || a.time / 60) * 60, weightG: usedG, usedM, usedG });
  const res = await build3mf(T.tf, asm.bytes, { sliceInfo, thumb: o.thumb });
  out.bytes = res.bytes; out.md5 = res.md5; out.usedG = usedG;
  prog(1, 'Gotovo');
  return out;
}

const API = {
  DEFAULTS, withDefaults, meshInfo, blobInfo, openPattern, maskFn, maskRaw, clawW, seamOf, wavyInfo, stripeFn, rimTopFn, analyzeSeg, radiusAt, monotone, cleanProfile, profileFn, sectionFactor, waveFn, zOffset, envelope, calibBands, noiseComps, designZ0,
  slojeva, makeShape, sampleBest, generate, holeRadius, analyze, plannerTimes, fanFor, fanSchedule, headAllowed, headCheck, checks, textKey, exportJob, auxFanCmds,
  TALAS_VERSION, JOINT_KEYS, HOLDERS, BULBS, bulbOf, wallRadii, cleanCurve, curveOf, secOne, cleanKeys, sectionFn, ribShape, ribsFn, outlineAt, rimInfo, junctionTarget, bottomPatch, bottomOuter, standIn, bulbCenter, rimFade, FIL_MAP, BED_KEYS, plateKey, resolveProfile, rollFromProfileMap, rollFromConfig, profileMapFromRoll, importFilamentProfiles, filamentMatch, rollPatch, filFamily, pnum, shadeSection, stlSection, stlSliceZ, stlRmaxAt, stlRingAt, stlGridRange, jointMeasure, bulbProfile, bulbCheck, whatIfVariants, costCalc,
  fingerprint, sameFingerprint, packProject, unpackProject, designStats, diffVersions, pathDelta, fixFor, pointNear, pick,
  bodyLines, bodyOnlyGcode, wallOnlyGcode: bodyOnlyGcode, parseWords, cfgNum, cfgStr, filamentIndex, machineFromConfig, coolingFromFilament,
  scanBytes, scanGcode, layerOutlineBytes, keptSegments, planTemplate, footprint, matchBottom, assemble,
  simulateGcode, parseSTL, stlRadialGrid, stlR, shapeMesh, geometry3mf, crc32, md5, readZip, writeZip, zipOne, zipMany, openTemplate, updateSliceInfo, build3mf,
  setCodec, entryData, fmt,
};
root.NP = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
