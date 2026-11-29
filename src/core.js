/* Talas core v2 — non-planar vase putanja, provere, G-code, Bambu .gcode.3mf i STL.
   Bez zavisnosti; isti kod radi u glavnoj niti i u Web Workeru. */
(function (root) {
'use strict';

const DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const fmt = (v, d) => (isFinite(v) ? Number(v).toFixed(d) : '–');

const DEFAULTS = Object.freeze({
  // oblik
  H: 160, profileMode: 'simple', dBot: 140, dTop: 140, bulge: 12, profile: [[0, 140], [0.5, 164], [1, 140]],
  section: 'circle', sides: 6, round: 0.3, lobes: 8, lobeDepth: 0.06, secTwist: 0, stlScale: 1,
  // šara
  pattern: 'waves', wave: 'sine', nWaves: 18, amp: 0.8, twist: 0.5, bandH: 24, rampIn: 8, rampOut: 0,
  noiseScale: 30, noiseSeed: 7, noiseDetail: 3, calibBands: 6, calibStart: 0.25, calibStep: 0.25,
  // reljef
  text: '', textFont: 'sans', textSize: 16, textZ: 60, textAngle: -90, textDepth: 0.6,
  tex: 'none', texDepth: 0.6, texRepU: 6, texRepV: 4,
  // zid i dno
  base: 'bottom', z0: 1.6, doubleWall: false, bottomH: 1.6, hole: 'bayonet', holeD: 55.8, notchD: 62, notches: 3, notchW: 26,
  // štampa
  layer: 0.28, lineW: 0.5, firstH: 0.2, vxy: 80, firstV: 30, cx: 128, cy: 128, seg: 0.8,
  // štampač (P2S; vrednosti iz šablona ih zamenjuju)
  bedW: 256, bedD: 256, bedMargin: 5, maxH: 250, vzMax: 12, flowMax: 12, nozzle: 0.4, filD: 1.75, density: 1.24,
  accel: 5000, accelZ: 1500, jerkXY: 9, jerkZ: 3, travelV: 300,
  // glava: dizna (konus), navlaka/blok, kanal ventilatora
  clearance: 2.5, clearMeasured: false, margin: 0.4, noseR: 3, coneAngle: 40, blockR: 10, ductH: 5, headR: 25, slopeMax: 20,
});
const withDefaults = (p) => Object.assign({}, DEFAULTS, p || {});

function rng(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* ---------------- profil i presek ---------------- */

function radiusAt(p, z) {
  const u = clamp(z / p.H, 0, 1);
  return p.dBot / 2 + (p.dTop / 2 - p.dBot / 2) * u + p.bulge * Math.sin(Math.PI * u) - p.lineW / 2;
}

// monotona kubna interpolacija (Fritsch–Carlson): kriva prolazi kroz tačke i ne pravi lažne izbočine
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
  const s = Math.sin(u);
  if (kind === 'sine') return s;
  const tri = (2 / Math.PI) * Math.asin(clamp(s, -1, 1));
  return kind === 'triangle' ? tri : clamp(1.5 * tri, -1, 1);
}
const ampStart = (p) => (p.pattern === 'calib' ? p.calibStart : p.pattern === 'bands' || p.pattern === 'none' ? 0 : p.amp);
const ampMax = (p) => (p.pattern === 'calib' ? p.calibStart + Math.max(0, Math.round(p.calibBands) - 1) * p.calibStep : p.pattern === 'none' ? 0 : p.amp);

// Rampa mora biti bar 2x amplituda, inače dolina prvog kruga zaroni u dno.
function envelope(p, zb, z0, zTop) {
  const rin = Math.max(p.rampIn, 2 * ampStart(p));
  let e = rin > 0 ? clamp((zb - z0) / rin, 0, 1) : 1;
  if (p.rampOut > 0) e = Math.min(e, clamp((zTop - zb) / Math.max(p.rampOut, 2 * ampMax(p)), 0, 1));
  return e;
}
function reliefEnv(p, zb, z0, zTop) {
  let e = clamp((zb - z0) / Math.max(2, p.rampIn), 0, 1);
  if (p.rampOut > 0) e = Math.min(e, clamp((zTop - zb) / Math.max(2, p.rampOut), 0, 1));
  return e;
}
function calibAmp(p, dz) {
  const b = Math.max(1, p.bandH), nb = Math.max(1, Math.round(p.calibBands));
  const A = (i) => p.calibStart + clamp(i, 0, nb - 1) * p.calibStep;
  const k = Math.floor(dz / b);
  return A(k - 1) + (A(k) - A(k - 1)) * smooth((dz - k * b) / 1.5);
}
function calibBands(pIn) {
  const p = withDefaults(pIn);
  const z0 = p.base === 'own' ? p.bottomH : p.base === 'ring' ? p.firstH : p.z0, out = [];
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
function zOffset(p, th, zb, z0, zTop, nc) {
  if (p.pattern === 'none') return 0;
  const env = envelope(p, zb, z0, zTop);
  if (env <= 0) return 0;
  const N = Math.max(1, Math.round(p.nWaves)), dz = zb - z0, tw = p.twist * DEG;
  switch (p.pattern) {
    case 'twist': return p.amp * env * waveFn(p.wave, N * (th - tw * dz));
    case 'herringbone': {
      const b = Math.max(1, p.bandH), m = ((dz % (2 * b)) + 2 * b) % (2 * b);
      return p.amp * env * waveFn(p.wave, N * (th - tw * (b - Math.abs(m - b))));
    }
    case 'bands': return p.amp * env * (0.5 - 0.5 * Math.cos((TAU * dz) / Math.max(1, p.bandH))) * waveFn(p.wave, N * th);
    case 'lattice': return 0.5 * p.amp * env * (waveFn(p.wave, N * (th - tw * dz)) + waveFn(p.wave, N * (th + tw * dz)));
    case 'noise': {
      let s = 0;
      for (const c of nc.comps) s += c[3] * Math.sin(c[0] * th + c[1] * dz + c[2]);
      return p.amp * env * clamp(s / nc.norm, -1.25, 1.25);
    }
    case 'calib': return calibAmp(p, dz) * env * waveFn(p.wave, N * th);
    default: return p.amp * env * waveFn(p.wave, N * th);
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
  const base = stl
    ? (th, z) => Math.max(2, p.stlScale * stlR(stl, th, (z * stl.H) / p.H) - p.lineW / 2)
    : (th, z) => R(z) * sectionFactor(p, th, z);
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
  return { R, base, rc, relief, stl: !!stl, textActive: !!mask, texActive: !!tex };
}

/* ---------------- putanja ---------------- */

function generate(pIn, assets) {
  const p = withDefaults(pIn);
  const own = p.base === 'own', ring = p.base === 'ring', dw = !!p.doubleWall;
  const h = clamp(p.layer, 0.04, 1), gap = p.lineW * 0.92, rpl = dw ? 2 : 1;
  const z0 = own ? p.bottomH : ring ? p.firstH : p.z0;
  const zTop = Math.max(z0 + h, p.H);
  const S = makeShape(p, assets, z0, zTop);
  const nc = p.pattern === 'noise' ? noiseComps(p) : null;
  let perMax = 0, rMax = 0;
  for (let k = 0; k <= 32; k++) {
    const zz = z0 + ((zTop - z0) * k) / 32;
    let per = 0, px = 0, py = 0;
    for (let j = 0; j <= 720; j++) {
      const th = (TAU * j) / 720, r = S.rc(th, zz), xx = r * Math.cos(th), yy = r * Math.sin(th);
      if (j) per += Math.hypot(xx - px, yy - py);
      px = xx; py = yy;
      if (r > rMax) rMax = r;
    }
    if (per > perMax) perMax = per;
  }
  const n = clamp(Math.ceil(perMax / p.seg), 64, 4000);
  const L = n * rpl;
  const loops = (zTop - z0) / h;
  const sp = Math.floor(loops * L) + 1;
  const pre = ring ? L : 0;
  const N = pre + sp;
  const x = new Float64Array(N), y = new Float64Array(N), z = new Float64Array(N), t = new Float64Array(N);
  const tr = Math.max(4, Math.round(n / 60));
  const wallOff = (rev) => (dw && rev % 2 === 1 ? -gap : 0);
  const offAt = (rev, j, prevOff) => { const cur = wallOff(rev); return j < tr ? prevOff + (cur - prevOff) * smooth(j / tr) : cur; };
  for (let k = 0; k < pre; k++) {
    const rev = Math.floor(k / n), j = k % n, th = (TAU * j) / n;
    const r = S.base(th, p.firstH) + offAt(rev, j, rev ? wallOff(rev - 1) : 0);
    x[k] = p.cx + r * Math.cos(th); y[k] = p.cy + r * Math.sin(th); z[k] = p.firstH; t[k] = p.firstH;
  }
  let reliefStep = 0;
  const rr = S.relief ? new Float32Array(N) : null, rel = S.relief ? new Float32Array(N) : null;
  for (let k = 0; k < sp; k++) {
    const i = pre + k, rev = Math.floor(k / n), j = k % n, th = (TAU * j) / n, zb = z0 + (h * k) / L;
    const prevOff = rev ? wallOff(rev - 1) : ring ? wallOff(rpl - 1) : wallOff(0);
    const r = S.rc(th, zb) + offAt(rev, j, prevOff);
    x[i] = p.cx + r * Math.cos(th); y[i] = p.cy + r * Math.sin(th);
    z[i] = zb + zOffset(p, th, zb, z0, zTop, nc);
    t[i] = i >= L ? z[i] - z[i - L] : z[i] - z0;
    if (rr) {
      rr[i] = r;
      rel[i] = r - S.base(th, zb) - offAt(rev, j, prevOff);
      if (i >= pre + L) { const d = Math.abs(r - rr[i - L]); if (d > reliefStep) reliefStep = d; }
    }
  }
  let overhang = 0;
  for (let a = 0; a < 36; a++) {
    const th = (TAU * a) / 36;
    let prev = S.base(th, z0);
    for (let k = 1; k <= 120; k++) {
      const za = z0 + ((zTop - z0) * (k - 1)) / 120, zc = z0 + ((zTop - z0) * k) / 120, r2 = S.base(th, zc);
      const ang = Math.atan2(Math.abs(r2 - prev), zc - za) / DEG;
      if (ang > overhang) overhang = ang;
      prev = r2;
    }
  }
  const bottom = own ? buildBottom(p, S) : null;
  return {
    p, x, y, z, t, n, L, rpl, pre, z0, zTop, loops, dw, rOut: rMax + p.lineW / 2, overhang, reliefStep, rel, bottom,
    textActive: S.textActive, texActive: S.texActive, stlActive: S.stl,
  };
}

// Sopstveno dno: spoljna kontura, kontura rupe (bajonet) i puna ispuna pod ±45°.
function holeRadius(p, th) {
  if (p.hole === 'none') return 0;
  const base = p.holeD / 2;
  if (p.hole !== 'bayonet' || p.notches < 1) return base;
  const per = TAU / Math.round(p.notches), half = (p.notchW * DEG) / 2;
  let a = ((th % per) + per) % per;
  if (a > per / 2) a -= per;
  return Math.abs(a) <= half ? p.notchD / 2 : base;
}
function buildBottom(p, S) {
  const w = p.lineW, nL = Math.max(1, 1 + Math.round((p.bottomH - p.firstH) / p.layer));
  const hR = nL > 1 ? (p.bottomH - p.firstH) / (nL - 1) : 0;
  const NB = 720;
  const X = [], Y = [], Z = [], T = [], K = [], V = [], LS = [], LZ = [], LH = [];
  const push = (x, y, z, t, k, v) => { X.push(x); Y.push(y); Z.push(z); T.push(t); K.push(k); V.push(v); };
  let minOuter = Infinity;
  for (let l = 0; l < nL; l++) {
    const zl = l === 0 ? p.firstH : p.firstH + l * hR, tl = l === 0 ? p.firstH : hR;
    LS.push(X.length); LZ.push(zl); LH.push(tl);
    const vP = Math.min(l === 0 ? p.firstV : Math.min(p.vxy, 60), p.flowMax / (w * tl));
    const vI = Math.min(l === 0 ? Math.min(2.5 * p.firstV, 80) : Math.min(2 * p.vxy, 150), p.flowMax / (w * tl));
    const ring = (fr) => { const a = []; for (let j = 0; j <= NB; j++) { const th = (TAU * j) / NB, r = fr(th); a.push([p.cx + r * Math.cos(th), p.cy + r * Math.sin(th)]); } return a; };
    const outer = ring((th) => { const r = S.base(th, zl); if (r < minOuter) minOuter = r; return r; });
    push(outer[0][0], outer[0][1], zl, tl, 0, p.travelV);
    for (let j = 1; j <= NB; j++) push(outer[j][0], outer[j][1], zl, tl, 1, vP);
    const hasHole = p.hole !== 'none';
    if (hasHole) {
      const hp = ring((th) => holeRadius(p, th) + w / 2);
      push(hp[0][0], hp[0][1], zl, tl, 0, p.travelV);
      for (let j = 1; j <= NB; j++) push(hp[j][0], hp[j][1], zl, tl, 2, vP);
    }
    const polys = [ring((th) => S.base(th, zl) - 0.85 * w)];
    if (hasHole) polys.push(ring((th) => holeRadius(p, th) + w / 2 + 0.85 * w));
    const ang = (l % 2 ? -45 : 45) * DEG, ux = Math.cos(ang), uy = Math.sin(ang), nx = -uy, ny = ux;
    let omin = Infinity, omax = -Infinity;
    for (const q of polys[0]) { const o = (q[0] - p.cx) * nx + (q[1] - p.cy) * ny; if (o < omin) omin = o; if (o > omax) omax = o; }
    const segsL = [];
    for (let o = omin + w / 2; o < omax; o += w) {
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
    // redosled: uvek najbliži sledeći segment (manje praznih hodova, nema skakanja preko rupe)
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
      push(s[a1], s[a1 + 1], zl, tl, 3, vI);
      qx = s[a1]; qy = s[a1 + 1];
    }
  }
  return {
    x: Float64Array.from(X), y: Float64Array.from(Y), z: Float64Array.from(Z), t: Float32Array.from(T), kind: Uint8Array.from(K), v: Float32Array.from(V),
    layerStart: Int32Array.from(LS), layerZ: Float32Array.from(LZ), layerH: Float32Array.from(LH),
    holeMax: p.hole === 'none' ? 0 : p.hole === 'bayonet' ? Math.max(p.notchD, p.holeD) / 2 : p.holeD / 2, minOuter,
  };
}

/* ---------------- analiza ---------------- */

// Planer kao u firmveru: trapezni profil brzine, ubrzanje (i posebno po Z) i jerk po osama.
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

function analyze(g) {
  const { p, x, y, z, t, pre, L } = g;
  const M = x.length - 1;
  const aFil = Math.PI * (p.filD / 2) ** 2;
  const E = new Float32Array(M), V = new Float32Array(M), F = new Float32Array(M), S = new Float32Array(M), LXY = new Float32Array(M);
  let naive = 0, time0 = 0, len = 0, vol = 0, maxSlope = 0, vzNeed = 0, flowNeed = 0, nCapZ = 0, nCapF = 0;
  let tMin = Infinity, tMax = -Infinity, zMax = -Infinity;
  for (let i = 0; i < M; i++) {
    const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], dz = z[i + 1] - z[i];
    const lxy = Math.max(1e-6, Math.hypot(dx, dy)), adz = Math.abs(dz), l3 = Math.hypot(lxy, dz);
    const ts = Math.max(0, 0.5 * (t[i] + t[i + 1]));
    const v0 = i < pre ? p.firstV : p.vxy;
    let v = v0;
    const sl = Math.atan2(adz, lxy) / DEG;
    S[i] = sl;
    if (sl > maxSlope) maxSlope = sl;
    const vzReq = (v0 * adz) / lxy;
    if (vzReq > vzNeed) vzNeed = vzReq;
    if (vzReq > p.vzMax) { v = (p.vzMax * lxy) / adz; nCapZ++; }
    const fReq = p.lineW * ts * v0;
    if (fReq > flowNeed) flowNeed = fReq;
    if (p.lineW * ts * v > p.flowMax) { v = p.flowMax / (p.lineW * ts); nCapF++; }
    v = Math.max(2, v);
    V[i] = v; LXY[i] = lxy;
    F[i] = ((v * l3) / lxy) * 60;
    E[i] = (p.lineW * ts * lxy) / aFil;
    naive += lxy / v; time0 += lxy / v0; len += lxy; vol += p.lineW * ts * lxy;
    if (i >= pre + L) { if (t[i] < tMin) tMin = t[i]; if (t[i] > tMax) tMax = t[i]; }
  }
  for (let i = 0; i <= M; i++) if (z[i] > zMax) zMax = z[i];
  if (!isFinite(tMin)) tMin = tMax = p.layer;
  const pl = plannerTimes(x, y, z, F, p);
  let bTime = 0, bVol = 0, bLen = 0, bottomE = null, bottomT = null;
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
      } else tt = lxy / p.travelV + (lxy > 2 ? 0.35 : 0) + (B.z[i] !== B.z[i - 1] ? 0.3 : 0);
      bottomT[i] = tt * 1.12; bTime += tt * 1.12;
    }
  }
  const time = pl.total + bTime;
  return {
    E, V, F, S, LXY, T: pl.T, M, time, wallTime: pl.total, naive, time0: time0 + bTime, len: len + bLen,
    vol: vol + bVol, filLen: (vol + bVol) / aFil, mass: ((vol + bVol) / 1000) * p.density, bottomE, bottomT, bottomTime: bTime,
    maxSlope, vzNeed, flowNeed, nCapZ, nCapF, tMin, tMax, zMax: Math.max(zMax, g.bottom ? p.bottomH : 0), overhang: g.overhang,
  };
}

/* ---------------- glava ---------------- */

// Najveća dozvoljena visina materijala iznad vrha dizne na udaljenosti d od njene ose.
// Ispod samog vrha (d < 0.6 mm) je zrno koje se upravo istiskuje; konus dizne bez rezerve, blok i ventilator sa rezervom.
function headAllowed(p, d) {
  if (d < 0.6) return Infinity;
  if (d <= p.noseR) return Math.min(p.clearance - p.margin, (d - 0.25) * Math.tan(clamp(p.coneAngle, 5, 85) * DEG));
  if (d <= p.blockR) return p.clearance - p.margin;
  return p.ductH - p.margin;
}
function headCheck(g, samples) {
  const { p, x, y, z, n, pre, L } = g;
  const N = x.length;
  const K = Math.min(48, (Math.ceil((2 * Math.max(ampMax(p), 0)) / p.layer) + 2) * g.rpl);
  const R2 = p.headR * p.headR;
  const start = pre + L;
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
  return { worstEx, worstRise, worstI, worstJ, worstD, worstAllowed, flagged, step, allowed: p.clearance - p.margin, worst: worstRise };
}

/* ---------------- provere ---------------- */

function checks(g, a, hc, tplState) {
  const p = g.p, out = [];
  const add = (id, level, title, detail) => out.push({ id, level, title, detail });
  const r = g.rOut;
  const fits = p.cx - r >= p.bedMargin && p.cx + r <= p.bedW - p.bedMargin && p.cy - r >= p.bedMargin && p.cy + r <= p.bedD - p.bedMargin;
  add('bed', fits ? 'ok' : 'err', 'Ploča', `najširi deo Ø${fmt(2 * r, 1)} mm` + (fits ? ', staje' : `, ne staje uz marginu ${p.bedMargin} mm`));
  add('height', a.zMax <= p.maxH ? 'ok' : 'err', 'Visina', `${fmt(a.zMax, 1)} od ${fmt(p.maxH, 0)} mm`);
  if (p.pattern === 'calib') add('calib', 'info', 'Kalibracija', 'Gornje trake namerno prelaze granicu glave. Prati štampu i zaustavi je kad dizna počne da struže, pa upiši poslednju čistu traku.');
  const hl = hc.worstEx > 0 ? (p.pattern === 'calib' ? 'warn' : 'err') : p.clearMeasured ? 'ok' : 'warn';
  add('head', hl, 'Sudar glave', hc.worstEx > 0
    ? `materijal ${fmt(hc.worstAllowed + hc.worstEx, 2)} mm iznad vrha dizne na ${fmt(hc.worstD, 1)} mm od nje; tu je dozvoljeno ${fmt(hc.worstAllowed, 2)} mm sa rezervom, višak ${fmt(hc.worstEx, hc.worstEx < 0.01 ? 3 : 2)} mm`
    : `najviši materijal u krugu ${fmt(p.headR, 0)} mm je ${fmt(hc.worstRise, 2)} mm iznad vrha dizne, glava ga prelazi` + (p.clearMeasured ? '' : '. Mere glave nisu izmerene.'));
  add('slope', a.maxSlope <= p.slopeMax ? 'ok' : 'warn', 'Nagib putanje', `najviše ${fmt(a.maxSlope, 1)}°, granica ${fmt(p.slopeMax, 0)}°`);
  add('vz', a.nCapZ ? 'info' : 'ok', 'Z brzina', a.nCapZ
    ? `${fmt(p.vxy, 0)} mm/s traži do ${fmt(a.vzNeed, 1)} mm/s po Z, pa se ${fmt((100 * a.nCapZ) / a.M, 0)}% putanje usporava na ${fmt(p.vzMax, 1)}`
    : `najviše ${fmt(a.vzNeed, 1)} mm/s, limit ${fmt(p.vzMax, 1)}`);
  add('flow', a.nCapF ? 'info' : 'ok', 'Protok', a.nCapF
    ? `do ${fmt(a.flowNeed, 1)} mm³/s, iznad limita ${fmt(p.flowMax, 1)}, pa se ${fmt((100 * a.nCapF) / a.M, 0)}% putanje usporava`
    : `najviše ${fmt(a.flowNeed, 1)} mm³/s, limit ${fmt(p.flowMax, 1)}`);
  const tLo = Math.max(0.06, 0.45 * p.layer), tHi = 0.8 * p.nozzle;
  add('thick', a.tMin < tLo || a.tMax > tHi ? 'warn' : 'ok', 'Debljina sloja', `${fmt(a.tMin, 3)}–${fmt(a.tMax, 3)} mm, preporuka ${fmt(tLo, 2)}–${fmt(tHi, 2)}`);
  add('ovh', a.overhang <= 45 ? 'ok' : a.overhang <= 60 ? 'warn' : 'err', 'Nagib zida', `najviše ${fmt(a.overhang, 0)}° od vertikale`);
  if (g.textActive || g.texActive) {
    const lim = 0.45 * p.lineW;
    add('relief', g.reliefStep <= lim ? 'ok' : 'warn', 'Reljef', `najveći skok između slojeva ${fmt(g.reliefStep, 2)} mm, granica ${fmt(lim, 2)}` + (g.reliefStep <= lim ? '' : '. Smanji dubinu ili povećaj slova.'));
  }
  if (p.text && !g.textActive) add('text', 'info', 'Tekst', 'Pripremam slova…');
  if (g.bottom) {
    const B = g.bottom, okHole = !B.holeMax || B.holeMax + 2.5 * p.lineW < B.minOuter;
    add('bottom', okHole ? 'ok' : 'err', 'Dno', okHole ? `${B.layerStart.length} slojeva do ${fmt(p.bottomH, 2)} mm` + (B.holeMax ? `, rupa do Ø${fmt(2 * B.holeMax, 1)} mm` : '') : 'rupa je preblizu ivici dna');
  }
  if (p.section === 'stl' && !g.stlActive) add('stl', 'err', 'STL', 'Učitaj STL fajl za oblik.');
  if (!tplState) add('tpl', 'info', 'Šablon', 'Učitaj isečen .gcode.3mf iz Bambu Studija da bi export bio spreman za štampu.');
  else {
    const t = tplState;
    if (t.errors.length) add('tpl', 'err', 'Šablon', t.errors.join(' '));
    else add('tpl', t.warnings.length ? 'warn' : 'ok', 'Šablon', t.warnings.length ? t.warnings.join(' ') : 'start, dno i kraj prepoznati');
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
  let layer = o.layerBase || 0, elapsed = 0, curZ = o.startZ || 0;
  let retracted = o.retracted > 0.2 ? Math.min(o.retracted, 2) : 0;
  const FT = Math.round(p.travelV * 60);
  const head = (zl, hl) => {
    out.push('; CHANGE_LAYER', `; Z_HEIGHT: ${zl.toFixed(2)}`, `; LAYER_HEIGHT: ${hl.toFixed(2)}`);
    if (o.m73L) out.push(`M73 L${layer + 1}`);
    if (o.m991) out.push(`M991 S0 P${layer}`);
    if (o.timeTotal > 0) {
      const done = (o.timeBefore || 0) + elapsed;
      out.push(`M73 P${clamp(Math.floor((100 * done) / o.timeTotal), 0, 99)} R${Math.max(0, Math.round((o.timeTotal - done) / 60))}`);
    }
    layer++;
  };
  const travel = (tx, ty, tz, hop) => {
    if (retracted < 0.2) { out.push('G1 E-0.8 F1800'); retracted = 0.8; }
    out.push(`G1 Z${f3(Math.max(curZ, tz) + hop)} F600`, `G1 X${f3(tx)} Y${f3(ty)} F${FT}`, `G1 Z${f3(tz)} F600`, `G1 E${f5(retracted)} F1800`);
    curZ = tz; retracted = 0;
  };
  if (g.bottom) {
    const B = g.bottom, nb = B.x.length;
    let li = 0, feat = '';
    for (let i = 0; i < nb; i++) {
      if (li < B.layerStart.length && i === B.layerStart[li]) { head(B.layerZ[li], B.layerH[li]); feat = ''; li++; }
      if (!B.kind[i]) {
        const d = i ? Math.hypot(B.x[i] - B.x[i - 1], B.y[i] - B.y[i - 1]) : 99, newZ = !i || B.z[i] !== curZ;
        if (newZ || d > 2) travel(B.x[i], B.y[i], B.z[i], newZ ? 0.6 : 0.4);
        else out.push(`G1 X${f3(B.x[i])} Y${f3(B.y[i])} F${FT}`);
        elapsed += a.bottomT[i];
        continue;
      }
      const fe = B.kind[i] === 1 ? 'Outer wall' : B.kind[i] === 2 ? 'Inner wall' : 'Bottom surface';
      if (fe !== feat) { out.push(`; FEATURE: ${fe}`, `; LINE_WIDTH: ${p.lineW.toFixed(2)}`); feat = fe; }
      out.push(`G1 X${f3(B.x[i])} Y${f3(B.y[i])} E${f5(a.bottomE[i])} F${Math.round(B.v[i] * 60)}`);
      elapsed += a.bottomT[i];
    }
  }
  travel(x[0], y[0], z[0], 0.6);
  let lastF = -1;
  for (let i = 0; i < a.M; i++) {
    if (i % n === 0) {
      let zl = -Infinity;
      const e = Math.min(x.length, i + n + 1);
      for (let j = i; j < e; j++) if (z[j] > zl) zl = z[j];
      head(zl, i < pre ? p.firstH : p.layer);
      out.push('; FEATURE: Outer wall', `; LINE_WIDTH: ${p.lineW.toFixed(2)}`);
      lastF = -1;
    }
    const Fi = Math.round(a.F[i] / 10) * 10;
    let s = `G1 X${f3(x[i + 1])} Y${f3(y[i + 1])} Z${f3(z[i + 1])} E${f5(a.E[i])}`;
    if (Fi !== lastF) { s += ` F${Fi}`; lastF = Fi; }
    out.push(s);
    elapsed += a.T[i];
  }
  const zEnd = Math.min(a.zMax + 1, o.zCap || Infinity);
  out.push('; ===== TALAS: non-planar zid, kraj =====', 'G1 E-0.8 F1800', `G1 Z${f3(zEnd)} F600`);
  return { lines: out, layers: layer - (o.layerBase || 0), zEnd };
}

function bodyOnlyGcode(g, a) {
  return ['; TALAS — SAMO PUTANJA, BEZ START/END G-KODA.', '; NE STAMPATI OVAKO: sluzi za proveru. Za stampu koristi export u .gcode.3mf sa sablonom.']
    .concat(bodyLines(g, a, {}).lines).join('\n') + '\n';
}

/* ---------------- šablon (Bambu G-code) ---------------- */

function parseWords(code) {
  const o = {}, re = /([A-Z])\s*(-?\d*\.?\d+)/g;
  let m;
  while ((m = re.exec(code))) if (!(m[1] in o)) o[m[1]] = parseFloat(m[2]);
  return o;
}
const numOf = (cfg, k) => {
  const v = cfg[k];
  if (v == null) return null;
  const f = parseFloat(String(v).split(',')[0]);
  return isFinite(f) ? f : null;
};
function machineFromConfig(cfg) {
  const o = {};
  const set = (k, v) => { if (v != null && isFinite(v) && v > 0) o[k] = v; };
  set('layer', numOf(cfg, 'layer_height'));
  set('firstH', numOf(cfg, 'initial_layer_print_height'));
  set('nozzle', numOf(cfg, 'nozzle_diameter'));
  set('filD', numOf(cfg, 'filament_diameter'));
  set('density', numOf(cfg, 'filament_density'));
  set('flowMax', numOf(cfg, 'filament_max_volumetric_speed'));
  set('vzMax', numOf(cfg, 'machine_max_speed_z'));
  set('maxH', numOf(cfg, 'printable_height'));
  set('accel', numOf(cfg, 'outer_wall_acceleration') || numOf(cfg, 'default_acceleration'));
  set('accelZ', numOf(cfg, 'machine_max_acceleration_z'));
  set('jerkXY', numOf(cfg, 'machine_max_jerk_x'));
  set('jerkZ', numOf(cfg, 'machine_max_jerk_z'));
  set('travelV', numOf(cfg, 'travel_speed'));
  const lw = numOf(cfg, 'outer_wall_line_width') || numOf(cfg, 'line_width');
  if (lw && lw > 0.1 && lw < 2) o.lineW = lw;
  if (cfg.printable_area) {
    const pts = String(cfg.printable_area).split(',').map((s) => s.split('x').map(Number)).filter((q) => q.length === 2 && q.every(isFinite));
    if (pts.length >= 3) {
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
      o.bedW = Math.max(...xs) - Math.min(...xs); o.bedD = Math.max(...ys) - Math.min(...ys);
      o.bedCx = (Math.max(...xs) + Math.min(...xs)) / 2; o.bedCy = (Math.max(...ys) + Math.min(...ys)) / 2;
    }
  }
  o.spiral = numOf(cfg, 'spiral_mode');
  o.relE = numOf(cfg, 'use_relative_e_distances');
  return o;
}

function scanGcode(text) {
  const lines = text.split(/\r?\n/);
  const NL = lines.length;
  const cfg = {}, hdr = {};
  const xAt = new Float32Array(NL), yAt = new Float32Array(NL), zAt = new Float32Array(NL), eAt = new Float32Array(NL);
  const extr = new Uint8Array(NL);
  const layers = [], m73 = [];
  let inCfg = false, inHdr = false, abs = true, relE = null, X = 0, Y = 0, Z = 0;
  let firstLayer = -1, spiral = -1, lastExtr = -1, maxExtrZ = -Infinity, hasM73L = false, hasM991 = false, g380 = 0;
  for (let i = 0; i < NL; i++) {
    const s = lines[i];
    if (s.charCodeAt(0) === 59) {
      if (s.startsWith('; CONFIG_BLOCK_START')) inCfg = true;
      else if (s.startsWith('; CONFIG_BLOCK_END')) inCfg = false;
      else if (s.startsWith('; HEADER_BLOCK_START')) inHdr = true;
      else if (s.startsWith('; HEADER_BLOCK_END')) inHdr = false;
      else if (/^;\s*(CHANGE_LAYER|LAYER_CHANGE)\b/.test(s)) { layers.push(i); if (firstLayer < 0) firstLayer = i; }
      else if (inCfg) { const m = /^;\s*([^=]+?)\s*=\s*(.*)$/.exec(s); if (m) cfg[m[1]] = m[2]; }
      else if (inHdr) { const m = /^;\s*([^:]+?)\s*:\s*(.*)$/.exec(s); if (m) hdr[m[1]] = m[2]; }
      xAt[i] = X; yAt[i] = Y; zAt[i] = Z;
      continue;
    }
    const sc = s.indexOf(';');
    const code = (sc >= 0 ? s.slice(0, sc) : s).trim().toUpperCase();
    if (code) {
      if (/^G90(\s|$)/.test(code)) abs = true;
      else if (/^G91(\s|$)/.test(code)) abs = false;
      else if (/^M83(\s|$)/.test(code)) relE = true;
      else if (/^M82(\s|$)/.test(code)) relE = false;
      else if (/^M73(\s|$)/.test(code)) {
        const w = parseWords(code.slice(3));
        if ('R' in w && 'P' in w) m73.push({ i, P: w.P, R: w.R });
        if ('L' in w) hasM73L = true;
      } else if (/^M991(\s|$)/.test(code)) hasM991 = true;
      else if (/^G380(\s|$)/.test(code)) g380++;
      else if (/^G[0-3](\s|$)/.test(code)) {
        const w = parseWords(code.slice(2));
        const nx = 'X' in w ? (abs ? w.X : X + w.X) : X, ny = 'Y' in w ? (abs ? w.Y : Y + w.Y) : Y, nz = 'Z' in w ? (abs ? w.Z : Z + w.Z) : Z;
        const de = 'E' in w ? w.E : 0, arc = code[1] === '2' || code[1] === '3';
        if (de > 0 && (nx !== X || ny !== Y || arc)) {
          extr[i] = 1; lastExtr = i;
          if (nz > maxExtrZ) maxExtrZ = nz;
          if (spiral < 0 && firstLayer >= 0 && 'Z' in w && Math.abs(nz - Z) > 1e-4) spiral = i;
        }
        eAt[i] = de; X = nx; Y = ny; Z = nz;
      }
    }
    xAt[i] = X; yAt[i] = Y; zAt[i] = Z;
  }
  return { lines, cfg, hdr, xAt, yAt, zAt, eAt, extr, layers, m73, relE, firstLayer, spiral, lastExtr, maxExtrZ, hasM73L, hasM991, g380 };
}

function layerOutline(sc, from, to) {
  const pts = [], raw = [];
  let feature = '', anyOuter = false;
  for (let i = from; i < to; i++) {
    const s = sc.lines[i], fm = /^;\s*FEATURE:\s*(.*)$/.exec(s);
    if (fm) { feature = fm[1].trim().toLowerCase(); continue; }
    if (!sc.extr[i]) continue;
    const outer = feature.indexOf('outer wall') >= 0 || feature.indexOf('external perimeter') >= 0;
    if (outer) anyOuter = true;
    raw.push({ i, outer });
  }
  for (const r of raw) {
    if (anyOuter && !r.outer) continue;
    const i = r.i, x0 = sc.xAt[i - 1], y0 = sc.yAt[i - 1], x1 = sc.xAt[i], y1 = sc.yAt[i];
    const code = sc.lines[i].split(';')[0].trim().toUpperCase();
    if (code[1] === '2' || code[1] === '3') {
      const w = parseWords(code.slice(2)), cx = x0 + (w.I || 0), cy = y0 + (w.J || 0), rr = Math.hypot(x0 - cx, y0 - cy);
      const a0 = Math.atan2(y0 - cy, x0 - cx), a1 = Math.atan2(y1 - cy, x1 - cx), cw = code[1] === '2';
      let sweep = a1 - a0;
      if (cw && sweep >= 0) sweep -= TAU;
      if (!cw && sweep <= 0) sweep += TAU;
      const steps = Math.max(2, Math.ceil((Math.abs(sweep) * rr) / 0.5));
      for (let k = 0; k <= steps; k++) { const an = a0 + (sweep * k) / steps; pts.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]); }
    } else {
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
      for (let k = 0; k <= steps; k++) pts.push([x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps]);
    }
  }
  return pts;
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

// mode: 'bottom' (dno iz šablona) ili 'ring' (samo start i kraj; važi i za sopstveno dno)
function planTemplate(sc, mode) {
  const errors = [], warnings = [], notes = [];
  const mc = machineFromConfig(sc.cfg);
  if (sc.relE === false || mc.relE === 0) errors.push('Šablon koristi apsolutni E (M82), to još nije podržano.');
  if (sc.firstLayer < 0) errors.push('Nema oznaka slojeva (; CHANGE_LAYER). Da li je fajl iz Bambu Studija?');
  if (sc.lastExtr < 0) errors.push('U šablonu nema ekstruzije.');
  if (sc.g380) notes.push(`G380 komandi: ${sc.g380} (ne diram ih).`);
  let cutStart = -1, z0 = 0, kind = mode;
  if (!errors.length) {
    if (mode === 'ring') { cutStart = sc.firstLayer; z0 = 0; }
    else if (sc.spiral >= 0) {
      cutStart = sc.firstLayer;
      for (const li of sc.layers) if (li <= sc.spiral) cutStart = li;
      for (let i = 0; i < cutStart; i++) if (sc.extr[i] && sc.zAt[i] > z0) z0 = sc.zAt[i];
      if (z0 <= 0) errors.push('Spirala počinje odmah: šablon nema dno. Izaberi „Sopstveno" ili „Bez dna".');
    } else {
      cutStart = sc.lastExtr + 1; z0 = sc.maxExtrZ; kind = 'stack';
      warnings.push('Šablon nije u spiral vase modu: zid počinje iznad celog predmeta.');
    }
  }
  const cutEnd = sc.lastExtr + 1;
  if (cutStart > cutEnd) errors.push('Neočekivan raspored šablona (početak posle kraja).');
  let retracted = 0, zAtCut = 0, keptE = 0, layersKept = 0;
  if (cutStart > 0) {
    zAtCut = sc.zAt[cutStart - 1];
    for (let i = cutStart - 1; i >= 0 && !sc.extr[i]; i--) retracted -= sc.eAt[i];
    retracted = Math.max(0, retracted);
    for (let i = 0; i < cutStart; i++) if (sc.eAt[i] > 0) keptE += sc.eAt[i];
    for (const li of sc.layers) if (li < cutStart) layersKept++;
  }
  let outline = null;
  if (!errors.length && kind !== 'ring' && cutStart > 0) {
    let from = 0;
    for (const li of sc.layers) if (li < cutStart) from = li;
    const fit = fitCircle(layerOutline(sc, from, cutStart));
    if (fit) outline = { pts: fit.outer, cx: fit.cx, cy: fit.cy, r: fit.r, rms: fit.rms, circular: fit.rms < 0.25 };
    else warnings.push('Ne mogu da nađem ivicu dna.');
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  if (outline) { outline.cx = r3(outline.cx); outline.cy = r3(outline.cy); outline.r = r3(outline.r); }
  return { errors, warnings, notes, mc, cutStart, cutEnd, z0: r3(z0), kind, retracted: r3(retracted), zAtCut: r3(zAtCut), keptE, layersKept, outline };
}

function footprint(g, plan) {
  if (!plan || !plan.outline || g.p.base !== 'bottom') return null;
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

// Vraća izmene parametara tako da centralna linija zida na visini z0 ima poluprečnik fitR.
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

function assemble(sc, plan, g, a) {
  const lines = sc.lines, p = g.p;
  const zCap = plan.mc.maxH || p.maxH;
  const tm = sc.m73, Rfirst = tm.length ? tm[0].R : null;
  let Rcut = null, Rend = null;
  for (const m of tm) { if (m.i < plan.cutStart) Rcut = m.R; if (m.i >= plan.cutEnd && Rend == null) Rend = m.R; }
  if (Rend == null) Rend = 0;
  const wallMin = a.time / 60, timed = Rfirst != null && Rcut != null;
  const elapsedCut = timed ? Math.max(0, Rfirst - Rcut) : 0;
  const total = timed ? elapsedCut + wallMin + Rend : null;
  const m73 = (el) => `M73 P${clamp(Math.floor((100 * el) / total), 0, 100)} R${Math.max(0, Math.round(total - el))}`;
  const body = bodyLines(g, a, {
    layerBase: plan.layersKept, m73L: sc.hasM73L, m991: sc.hasM991, timeBefore: elapsedCut * 60,
    timeTotal: total ? total * 60 : 0, accel: plan.mc.accel || p.accel, retracted: plan.retracted, startZ: plan.zAtCut, zCap,
  });
  const out = [];
  for (let i = 0; i < plan.cutStart; i++) {
    let s = lines[i];
    if (timed && /^M73\s+P\d+\s+R\d+/.test(s)) s = m73(Rfirst - parseWords(s.split(';')[0].slice(3)).R);
    else if (s.startsWith('; max_z_height:')) s = `; max_z_height: ${a.zMax.toFixed(2)}`;
    else if (s.startsWith('; total layer number:')) s = `; total layer number: ${plan.layersKept + body.layers}`;
    out.push(s);
  }
  for (const s of body.lines) out.push(s);
  const delta = a.zMax - sc.maxExtrZ, floor = Math.min(body.zEnd, zCap);
  let absPos = true, shifted = 0, floored = 0, skipped = 0, headPart = true;
  const examples = [];
  for (let i = plan.cutEnd; i < lines.length; i++) {
    let s = lines[i];
    if (headPart && (/^;\s*stop printing object/i.test(s) || /^M625(\s|;|$)/.test(s.trim()))) { skipped++; continue; }
    if (headPart && s.trim() && !s.startsWith(';')) headPart = false;
    const k = s.indexOf(';');
    let code = k >= 0 ? s.slice(0, k) : s;
    const comment = k >= 0 ? s.slice(k) : '', cu = code.trim().toUpperCase();
    if (/^G90(\s|$)/.test(cu)) absPos = true;
    else if (/^G91(\s|$)/.test(cu)) absPos = false;
    else if (absPos && /^G[01](\s|$)/.test(cu) && /Z\s*-?\d*\.?\d+/i.test(code)) {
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
    out.push(s);
  }
  return {
    text: out.join('\n') + '\n',
    info: { delta, shifted, floored, skipped, examples, totalMin: total, wallMin, elapsedCut, Rend, layers: plan.layersKept + body.layers, zEnd: body.zEnd },
  };
}

/* ---------------- simulacija celog G-koda ---------------- */

// Pretvara gotov G-code u segmente za pregled i obeležava prazne hodove niže od već odštampanog.
function simulateGcode(text, o) {
  o = o || {};
  const maxH = o.maxH || Infinity;
  let cap = 1 << 17, pos = new Float32Array(cap * 6), kind = new Uint8Array(cap), sec = new Uint8Array(cap), flag = new Uint8Array(cap), lineNo = new Int32Array(cap), n = 0;
  const grow = () => {
    cap *= 2;
    const np = new Float32Array(cap * 6); np.set(pos); pos = np;
    const nk = new Uint8Array(cap); nk.set(kind); kind = nk;
    const ns = new Uint8Array(cap); ns.set(sec); sec = ns;
    const nf = new Uint8Array(cap); nf.set(flag); flag = nf;
    const nl = new Int32Array(cap); nl.set(lineNo); lineNo = nl;
  };
  let abs = true, X = 0, Y = 0, Z = 0, section = 0;
  const st = { extr: 0, travel: 0, flagged: 0, high: 0, examples: [], maxZ: 0, finalZ: 0, lines: 0, eTotal: 0 };
  // mapa visine odštampanog materijala, ćelije 1 mm (od -20 do 320 mm)
  const G0 = -20, GW = 340, hmap = new Float32Array(GW * GW);
  const cellOf = (x, y) => { const i = Math.floor(x - G0), j = Math.floor(y - G0); return i < 0 || j < 0 || i >= GW || j >= GW ? -1 : j * GW + i; };
  const walk = (x0, y0, z0, x1, y1, z1, fn) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
    for (let q = 0; q <= steps; q++) { const f = q / steps, c = cellOf(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); if (c >= 0 && fn(c, z0 + (z1 - z0) * f)) return true; }
    return false;
  };
  const seg = (x0, y0, z0, x1, y1, z1, k, li) => {
    if (n >= cap) grow();
    const b = n * 6;
    pos[b] = x0; pos[b + 1] = y0; pos[b + 2] = z0; pos[b + 3] = x1; pos[b + 4] = y1; pos[b + 5] = z1;
    kind[n] = k; sec[n] = section; lineNo[n] = li;
    let f = 0, under = 0;
    if (k === 2 && section >= 1 && walk(x0, y0, z0, x1, y1, z1, (c, zz) => { if (hmap[c] > zz + 0.05) { under = hmap[c]; return true; } return false; })) f = 1;
    if (Math.max(z0, z1) > maxH + 1e-6) { f = 1; st.high++; }
    if (f) { st.flagged++; if (st.examples.length < 6) st.examples.push({ line: li, z: Math.min(z0, z1), zPrinted: under }); }
    if (k === 1) walk(x0, y0, z0, x1, y1, z1, (c, zz) => { if (zz > hmap[c]) hmap[c] = zz; return false; });
    flag[n] = f;
    n++;
  };
  let i0 = 0, li = 0;
  const len = text.length;
  while (i0 < len) {
    let i1 = text.indexOf('\n', i0);
    if (i1 < 0) i1 = len;
    const s = text.slice(i0, i1);
    i0 = i1 + 1; li++;
    if (s.charCodeAt(0) === 59) { if (s.indexOf('TALAS:') >= 0) section = s.indexOf('pocetak') >= 0 ? 1 : 2; continue; }
    const k = s.indexOf(';'), code = (k >= 0 ? s.slice(0, k) : s).trim().toUpperCase();
    if (!code) continue;
    if (/^G90(\s|$)/.test(code)) { abs = true; continue; }
    if (/^G91(\s|$)/.test(code)) { abs = false; continue; }
    if (!/^G[0-3](\s|$)/.test(code)) continue;
    const w = parseWords(code.slice(2));
    const nx = 'X' in w ? (abs ? w.X : X + w.X) : X, ny = 'Y' in w ? (abs ? w.Y : Y + w.Y) : Y, nz = 'Z' in w ? (abs ? w.Z : Z + w.Z) : Z;
    const e = 'E' in w ? w.E : 0, arc = code[1] === '2' || code[1] === '3', moved = nx !== X || ny !== Y || nz !== Z || arc;
    if (moved) {
      const ext = e > 0 && (nx !== X || ny !== Y || arc), kk = ext ? 1 : 2;
      if (arc) {
        const cx = X + (w.I || 0), cy = Y + (w.J || 0), rr = Math.hypot(X - cx, Y - cy);
        const a0 = Math.atan2(Y - cy, X - cx), a1 = Math.atan2(ny - cy, nx - cx), cw = code[1] === '2';
        let sw = a1 - a0;
        if (cw && sw >= 0) sw -= TAU;
        if (!cw && sw <= 0) sw += TAU;
        const steps = Math.max(2, Math.ceil((Math.abs(sw) * rr) / 2));
        let px = X, py = Y, pz = Z;
        for (let q = 1; q <= steps; q++) {
          const an = a0 + (sw * q) / steps, qx = cx + rr * Math.cos(an), qy = cy + rr * Math.sin(an), qz = Z + ((nz - Z) * q) / steps;
          seg(px, py, pz, qx, qy, qz, kk, li); px = qx; py = qy; pz = qz;
        }
      } else seg(X, Y, Z, nx, ny, nz, kk, li);
      if (ext) st.extr++;
      else st.travel++;
    }
    if (e > 0) st.eTotal += e;
    X = nx; Y = ny; Z = nz;
    if (Z > st.maxZ) st.maxZ = Z;
  }
  st.finalZ = Z; st.lines = li;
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

// Spoljni poluprečnik modela u funkciji ugla i visine (tabela nz × nb), oko ose kroz centar.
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
  const grid = new Float32Array(nz * nb).fill(-1);
  const put = (l, x, y) => {
    const r = Math.hypot(x, y);
    const b = Math.floor((((Math.atan2(y, x) + TAU) % TAU) / TAU) * nb) % nb, k = l * nb + b;
    if (r > grid[k]) grid[k] = r;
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
      const [p0, p1] = q, steps = Math.max(1, Math.ceil(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / 0.4));
      for (let s = 0; s <= steps; s++) put(l, p0[0] + ((p1[0] - p0[0]) * s) / steps, p0[1] + ((p1[1] - p0[1]) * s) / steps);
    }
  }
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
  return { grid, nz, nb, H, cx, cy, zmin: z0, rmax, rmin, tris: T, sizeX: x1 - x0, sizeY: y1 - y0 };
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
// ZIP od već gotovih fajlova (bez dodatne kompresije)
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
  if (/\.gcode$/i.test(fileName || '')) return { kind: 'gcode', fileName, text: utf8d(bytes) };
  const entries = readZip(bytes);
  const ge = entries.find((e) => /^Metadata\/plate_\d+\.gcode$/.test(e.name));
  if (!ge) throw new Error('U fajlu nema G-koda. U Bambu Studiju: Slice, pa File → Export → Export plate sliced file.');
  const text = utf8d(await entryData(ge));
  const me = entries.find((e) => e.name === ge.name + '.md5');
  let md5Upper = true;
  if (me) { const s = utf8d(await entryData(me)).trim(); md5Upper = s === s.toUpperCase(); }
  const si = entries.find((e) => e.name === 'Metadata/slice_info.config');
  return { kind: '3mf', fileName, entries, gcodeName: ge.name, text, md5Upper, hasMd5: !!me, sliceInfo: si ? utf8d(await entryData(si)) : null };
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

async function build3mf(tf, gcodeText, ex) {
  ex = ex || {};
  const enc = new TextEncoder(), gbytes = enc.encode(gcodeText), sum = md5(gbytes);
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

const API = {
  DEFAULTS, withDefaults, radiusAt, monotone, cleanProfile, profileFn, sectionFactor, waveFn, zOffset, envelope, calibBands, noiseComps,
  makeShape, generate, holeRadius, analyze, plannerTimes, headAllowed, headCheck, checks, textKey,
  bodyLines, bodyOnlyGcode, wallOnlyGcode: bodyOnlyGcode, parseWords, machineFromConfig, scanGcode, planTemplate, footprint, matchBottom, assemble,
  simulateGcode, parseSTL, stlRadialGrid, stlR, crc32, md5, readZip, writeZip, zipOne, zipMany, openTemplate, updateSliceInfo, build3mf,
  setCodec, entryData, fmt,
};
root.NP = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
