/* Talas core — non-planar vase putanja, provere, G-code i Bambu .gcode.3mf. Bez zavisnosti. */
(function (root) {
'use strict';

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const DEFAULTS = Object.freeze({
  // oblik
  H: 160, dBot: 140, dTop: 140, bulge: 12,
  section: 'circle', sides: 6, round: 0.3, lobes: 8, lobeDepth: 0.06, secTwist: 0,
  // šara
  pattern: 'waves', wave: 'sine', nWaves: 18, amp: 0.8, twist: 0.5, bandH: 24, rampIn: 8, rampOut: 0,
  // štampa
  base: 'bottom', z0: 1.6, layer: 0.28, lineW: 0.5, firstH: 0.2, vxy: 80, firstV: 30, cx: 128, cy: 128, seg: 0.8,
  // štampač i glava (P2S; vzMax je pretpostavka dok se ne učita šablon)
  bedW: 256, bedD: 256, bedMargin: 5, maxH: 250, vzMax: 12, flowMax: 12, nozzle: 0.4, filD: 1.75, density: 1.24,
  clearance: 2.5, clearMeasured: false, margin: 0.4, headR: 20, slopeMax: 20,
});

const withDefaults = (p) => Object.assign({}, DEFAULTS, p || {});

/* ---------------- oblik ---------------- */

// poluprečnik centralne linije zida na visini z (bez preseka)
function radiusAt(p, z) {
  const u = clamp(z / p.H, 0, 1);
  return p.dBot / 2 + (p.dTop / 2 - p.dBot / 2) * u + p.bulge * Math.sin(Math.PI * u) - p.lineW / 2;
}

function sectionFactor(p, th, z) {
  const rot = p.secTwist * DEG * z;
  if (p.section === 'polygon') {
    const n = Math.max(3, Math.round(p.sides)), seg = (2 * Math.PI) / n;
    let a = (th - rot) % seg;
    if (a < 0) a += seg;
    const poly = Math.cos(Math.PI / n) / Math.cos(a - Math.PI / n);
    return (1 - p.round) * poly + p.round;
  }
  if (p.section === 'flower') return 1 + p.lobeDepth * Math.cos(Math.round(p.lobes) * (th - rot));
  return 1;
}

function waveFn(kind, u) {
  const s = Math.sin(u);
  if (kind === 'sine') return s;
  const tri = (2 / Math.PI) * Math.asin(clamp(s, -1, 1));
  return kind === 'triangle' ? tri : clamp(1.5 * tri, -1, 1);
}

// pomeraj po Z za tačku na uglu th i osnovnoj visini zb
function zOffset(p, th, zb, z0, zTop) {
  if (p.pattern === 'none' || !(p.amp > 0)) return 0;
  let env = p.rampIn > 0 ? clamp((zb - z0) / p.rampIn, 0, 1) : 1;
  if (p.rampOut > 0) env = Math.min(env, clamp((zTop - zb) / p.rampOut, 0, 1));
  const N = Math.max(1, Math.round(p.nWaves)), dz = zb - z0;
  let phase = N * th, amp = p.amp * env;
  if (p.pattern === 'twist') phase = N * (th - p.twist * DEG * dz);
  else if (p.pattern === 'herringbone') {
    const b = Math.max(1, p.bandH), m = ((dz % (2 * b)) + 2 * b) % (2 * b);
    phase = N * (th - p.twist * DEG * (b - Math.abs(m - b)));
  } else if (p.pattern === 'bands') amp *= 0.5 - 0.5 * Math.cos((2 * Math.PI * dz) / Math.max(1, p.bandH));
  return amp * waveFn(p.wave, phase);
}

/* ---------------- putanja ---------------- */

function generate(pIn) {
  const p = withDefaults(pIn);
  const ring = p.base === 'ring';
  const h = clamp(p.layer, 0.04, 1);
  const z0 = ring ? p.firstH : p.z0;
  const zTop = Math.max(z0 + h, p.H);
  let perMax = 0, rMax = 0;
  for (let k = 0; k <= 32; k++) {
    const zz = z0 + ((zTop - z0) * k) / 32, R = radiusAt(p, zz);
    let per = 0, px = 0, py = 0;
    for (let j = 0; j <= 720; j++) {
      const th = (2 * Math.PI * j) / 720, r = R * sectionFactor(p, th, zz);
      const xx = r * Math.cos(th), yy = r * Math.sin(th);
      if (j) per += Math.hypot(xx - px, yy - py);
      px = xx; py = yy;
      if (r > rMax) rMax = r;
    }
    if (per > perMax) perMax = per;
  }
  const n = clamp(Math.ceil(perMax / p.seg), 64, 4000);
  const loops = (zTop - z0) / h;
  const sp = Math.floor(loops * n) + 1;
  const pre = ring ? n : 0;
  const N = pre + sp;
  const x = new Float64Array(N), y = new Float64Array(N), z = new Float64Array(N), t = new Float64Array(N);
  for (let j = 0; j < pre; j++) {
    const th = (2 * Math.PI * j) / n, r = radiusAt(p, p.firstH) * sectionFactor(p, th, p.firstH);
    x[j] = p.cx + r * Math.cos(th); y[j] = p.cy + r * Math.sin(th); z[j] = p.firstH; t[j] = p.firstH;
  }
  for (let k = 0; k < sp; k++) {
    const i = pre + k, th = (2 * Math.PI * k) / n, zb = z0 + (h * k) / n;
    const r = radiusAt(p, zb) * sectionFactor(p, th, zb);
    x[i] = p.cx + r * Math.cos(th); y[i] = p.cy + r * Math.sin(th);
    z[i] = zb + zOffset(p, th, zb, z0, zTop);
    t[i] = i >= n ? z[i] - z[i - n] : z[i] - z0;
  }
  return { p, x, y, z, t, n, pre, z0, zTop, loops, rOut: rMax + p.lineW / 2 };
}

/* ---------------- analiza ---------------- */

function analyze(g) {
  const { p, x, y, z, t, n, pre } = g;
  const M = x.length - 1;
  const aFil = Math.PI * (p.filD / 2) ** 2;
  const E = new Float32Array(M), V = new Float32Array(M), F = new Float32Array(M), S = new Float32Array(M), LXY = new Float32Array(M);
  let time = 0, time0 = 0, len = 0, vol = 0, maxSlope = 0, vzNeed = 0, flowNeed = 0, nCapZ = 0, nCapF = 0;
  let tMin = Infinity, tMax = -Infinity, zMax = -Infinity;
  const steadyFrom = pre + n;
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
    time += lxy / v; time0 += lxy / v0; len += lxy; vol += p.lineW * ts * lxy;
    if (i >= steadyFrom) { if (t[i] < tMin) tMin = t[i]; if (t[i] > tMax) tMax = t[i]; }
  }
  for (let i = 0; i <= M; i++) if (z[i] > zMax) zMax = z[i];
  if (!isFinite(tMin)) tMin = tMax = p.layer;
  let overhang = 0;
  for (let k = 0; k < 200; k++) {
    const za = g.z0 + ((g.zTop - g.z0) * k) / 200, zb = g.z0 + ((g.zTop - g.z0) * (k + 1)) / 200;
    const ang = Math.atan2(Math.abs(radiusAt(p, zb) - radiusAt(p, za)), zb - za) / DEG;
    if (ang > overhang) overhang = ang;
  }
  return {
    E, V, F, S, LXY, M, time, time0, len, vol, filLen: vol / aFil, mass: (vol / 1000) * p.density,
    maxSlope, vzNeed, flowNeed, nCapZ, nCapF, tMin, tMax, zMax, overhang,
  };
}

// Koliko je već odštampan materijal viši od vrha dizne u krugu headR oko nje.
function headCheck(g, samples) {
  const { p, x, y, z, n, pre } = g;
  const N = x.length;
  const K = Math.min(24, Math.ceil((2 * Math.max(p.amp, 0)) / p.layer) + 2);
  const R2 = p.headR * p.headR;
  const start = pre + n;
  const step = Math.max(1, Math.floor((N - start) / (samples || 3000)));
  const allowed = p.clearance - p.margin;
  let worst = 0, worstI = -1;
  const flagged = [];
  for (let i = start; i < N; i += step) {
    const jmin = Math.max(0, i - (K + 1) * n), xi = x[i], yi = y[i], zi = z[i];
    let r = 0;
    for (let j = jmin; j < i; j++) {
      const dz = z[j] - zi;
      if (dz <= r) continue;
      const dx = x[j] - xi, dy = y[j] - yi;
      if (dx * dx + dy * dy <= R2) r = dz;
    }
    if (r > worst) { worst = r; worstI = i; }
    if (r > allowed) flagged.push(i);
  }
  return { worst, worstI, flagged, allowed, step };
}

const fmt = (v, d) => (isFinite(v) ? Number(v).toFixed(d) : '–');

function checks(g, a, hc, tplState) {
  const p = g.p, out = [];
  const add = (id, level, title, detail) => out.push({ id, level, title, detail });
  const r = g.rOut;
  const fits = p.cx - r >= p.bedMargin && p.cx + r <= p.bedW - p.bedMargin && p.cy - r >= p.bedMargin && p.cy + r <= p.bedD - p.bedMargin;
  add('bed', fits ? 'ok' : 'err', 'Ploča', `najširi deo Ø${fmt(2 * r, 1)} mm` + (fits ? ', staje' : `, ne staje uz marginu ${p.bedMargin} mm`));
  add('height', a.zMax <= p.maxH ? 'ok' : 'err', 'Visina', `${fmt(a.zMax, 1)} od ${fmt(p.maxH, 0)} mm`);
  const hl = hc.worst > hc.allowed ? 'err' : p.clearMeasured ? 'ok' : 'warn';
  add('head', hl, 'Sudar glave', `materijal do ${fmt(hc.worst, 2)} mm iznad vrha dizne u krugu ${fmt(p.headR, 0)} mm, dozvoljeno ${fmt(hc.allowed, 2)} mm` +
    (p.clearMeasured ? '' : '. Izbočenje dizne nije izmereno.'));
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
  if (!tplState) add('tpl', 'info', 'Šablon', 'Učitaj isečen .gcode.3mf iz Bambu Studija da bi export bio spreman za štampu.');
  else {
    const t = tplState;
    if (t.errors.length) add('tpl', 'err', 'Šablon', t.errors.join(' '));
    else add('tpl', t.warnings.length ? 'warn' : 'ok', 'Šablon', t.warnings.length ? t.warnings.join(' ') : 'start, dno i kraj prepoznati');
    if (t.footprint != null) add('foot', t.footprint <= p.lineW * 0.6 ? 'ok' : 'err', 'Zid na dnu',
      `odstupanje od ivice dna ${fmt(t.footprint, 2)} mm` + (t.footprint <= p.lineW * 0.6 ? '' : '. Klikni „Uskladi sa dnom" ili promeni prečnik i presek.'));
  }
  return out;
}

/* ---------------- G-code zida ---------------- */

function paramsLine(p) {
  const keys = ['H', 'dBot', 'dTop', 'bulge', 'section', 'sides', 'round', 'lobes', 'lobeDepth', 'secTwist', 'pattern', 'wave', 'nWaves', 'amp',
    'twist', 'bandH', 'rampIn', 'rampOut', 'base', 'z0', 'layer', 'lineW', 'vxy', 'cx', 'cy'];
  const o = {};
  for (const k of keys) o[k] = p[k];
  return '; talas_params = ' + JSON.stringify(o);
}

function wallLines(g, a, o) {
  o = o || {};
  const { p, x, y, z, n, pre } = g;
  const f3 = (v) => v.toFixed(3), f5 = (v) => v.toFixed(5);
  const L = ['; ===== TALAS: non-planar zid, pocetak =====', paramsLine(p), 'G90', 'M83'];
  if (o.accel > 0) L.push(`M204 S${Math.round(o.accel)}`);
  if (!(o.retracted > 0.2)) L.push('G1 E-0.8 F1800');
  const unretract = o.retracted > 0.2 ? Math.min(o.retracted, 2) : 0.8;
  const lift = Math.max(o.startZ || 0, z[0]) + 0.6;
  L.push(`G1 Z${f3(lift)} F600`, `G1 X${f3(x[0])} Y${f3(y[0])} F12000`, `G1 Z${f3(z[0])} F600`, `G1 E${f5(unretract)} F1800`);
  let elapsed = 0, lastF = -1, layers = 0;
  for (let i = 0; i < a.M; i++) {
    if (i % n === 0) {
      const li = i / n;
      let zl = -Infinity;
      const e = Math.min(x.length, i + n + 1);
      for (let j = i; j < e; j++) if (z[j] > zl) zl = z[j];
      L.push('; CHANGE_LAYER', `; Z_HEIGHT: ${zl.toFixed(2)}`, `; LAYER_HEIGHT: ${(li < pre / n ? p.firstH : p.layer).toFixed(2)}`);
      if (o.m73L) L.push(`M73 L${(o.layerBase || 0) + li + 1}`);
      if (o.m991) L.push(`M991 S0 P${(o.layerBase || 0) + li}`);
      if (o.timeTotal > 0) {
        const done = (o.timeBefore || 0) + elapsed;
        L.push(`M73 P${clamp(Math.floor((100 * done) / o.timeTotal), 0, 99)} R${Math.max(0, Math.round((o.timeTotal - done) / 60))}`);
      }
      L.push('; FEATURE: Outer wall', `; LINE_WIDTH: ${(li < pre / n ? Math.max(p.lineW, 0.5) : p.lineW).toFixed(2)}`);
      lastF = -1;
      layers++;
    }
    const Fi = Math.round(a.F[i] / 10) * 10;
    let s = `G1 X${f3(x[i + 1])} Y${f3(y[i + 1])} Z${f3(z[i + 1])} E${f5(a.E[i])}`;
    if (Fi !== lastF) { s += ` F${Fi}`; lastF = Fi; }
    L.push(s);
    elapsed += a.LXY[i] / a.V[i];
  }
  const zEnd = Math.min(a.zMax + 1, o.zCap || Infinity);
  L.push('; ===== TALAS: non-planar zid, kraj =====', 'G1 E-0.8 F1800', `G1 Z${f3(zEnd)} F600`);
  return { lines: L, layers, zEnd };
}

function wallOnlyGcode(g, a) {
  const w = wallLines(g, a, {});
  return ['; TALAS — SAMO ZID, BEZ START/END G-KODA.', '; NE STAMPATI OVAKO: sluzi za proveru putanje. Za stampu koristi export u .gcode.3mf sa sablonom.']
    .concat(w.lines).join('\n') + '\n';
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
  o.accel = numOf(cfg, 'outer_wall_acceleration') || numOf(cfg, 'default_acceleration') || null;
  o.spiral = numOf(cfg, 'spiral_mode');
  o.relE = numOf(cfg, 'use_relative_e_distances');
  return o;
}

// Jedan prolaz kroz G-code: konfiguracija, slojevi, pozicije, ekstruzija, M73.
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
        const nx = 'X' in w ? (abs ? w.X : X + w.X) : X;
        const ny = 'Y' in w ? (abs ? w.Y : Y + w.Y) : Y;
        const nz = 'Z' in w ? (abs ? w.Z : Z + w.Z) : Z;
        const de = 'E' in w ? w.E : 0;
        const arc = code[1] === '2' || code[1] === '3';
        const xy = nx !== X || ny !== Y || arc;
        if (de > 0 && xy) {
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

// Tačke spoljnog zida jednog sloja (sa interpolacijom lukova), za poravnanje zida sa dnom.
function layerOutline(sc, from, to) {
  const pts = [];
  let feature = '', anyOuter = false;
  const raw = [];
  for (let i = from; i < to; i++) {
    const s = sc.lines[i];
    const fm = /^;\s*FEATURE:\s*(.*)$/.exec(s);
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
      const w = parseWords(code.slice(2));
      const cx = x0 + (w.I || 0), cy = y0 + (w.J || 0), rr = Math.hypot(x0 - cx, y0 - cy);
      let a0 = Math.atan2(y0 - cy, x0 - cx), a1 = Math.atan2(y1 - cy, x1 - cx);
      const cw = code[1] === '2';
      let sweep = a1 - a0;
      if (cw && sweep >= 0) sweep -= 2 * Math.PI;
      if (!cw && sweep <= 0) sweep += 2 * Math.PI;
      const steps = Math.max(2, Math.ceil((Math.abs(sweep) * rr) / 0.5));
      for (let k = 0; k <= steps; k++) { const a = a0 + (sweep * k) / steps; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    } else {
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.5));
      for (let k = 0; k <= steps; k++) pts.push([x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps]);
    }
  }
  return pts;
}

function fitCircle(pts) {
  if (pts.length < 8) return null;
  let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  for (const [px, py] of pts) { if (px < bx0) bx0 = px; if (px > bx1) bx1 = px; if (py < by0) by0 = py; if (py > by1) by1 = py; }
  const c0x = (bx0 + bx1) / 2, c0y = (by0 + by1) / 2;
  let rmax = 0;
  for (const [px, py] of pts) rmax = Math.max(rmax, Math.hypot(px - c0x, py - c0y));
  const outer = pts.filter(([px, py]) => Math.hypot(px - c0x, py - c0y) >= 0.85 * rmax);
  // Kåsa: x²+y² + Dx + Ey + F = 0
  let sxx = 0, sxy = 0, syy = 0, sx = 0, sy = 0, sz = 0, sxz = 0, syz = 0;
  const m = outer.length;
  for (const [px0, py0] of outer) {
    const px = px0 - c0x, py = py0 - c0y, zz = px * px + py * py;
    sxx += px * px; sxy += px * py; syy += py * py; sx += px; sy += py; sz += zz; sxz += px * zz; syz += py * zz;
  }
  const A = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, m]], b = [-sxz, -syz, -sz];
  const sol = solve3(A, b);
  if (!sol) return null;
  const cx = -sol[0] / 2 + c0x, cy = -sol[1] / 2 + c0y;
  const r = Math.sqrt(Math.max(0, (sol[0] * sol[0] + sol[1] * sol[1]) / 4 - sol[2]));
  let rms = 0;
  for (const [px, py] of outer) rms += (Math.hypot(px - cx, py - cy) - r) ** 2;
  return { cx, cy, r, rms: Math.sqrt(rms / m), outer };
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

// Analiza šablona za izabrani način dna: gde se seče, šta ostaje, kako se pomera kraj.
function planTemplate(sc, mode) {
  const errors = [], warnings = [], notes = [];
  const mc = machineFromConfig(sc.cfg);
  if (sc.relE === false || mc.relE === 0) errors.push('Šablon koristi apsolutni E (M82), to još nije podržano.');
  if (sc.firstLayer < 0) errors.push('Nema oznaka slojeva (; CHANGE_LAYER). Da li je fajl iz Bambu Studija?');
  if (sc.lastExtr < 0) errors.push('U šablonu nema ekstruzije.');
  if (sc.g380) notes.push(`G380 komandi: ${sc.g380} (ne diram ih).`);
  let cutStart = -1, z0 = 0, kind = mode;
  if (!errors.length) {
    if (mode === 'ring') {
      cutStart = sc.firstLayer;
      z0 = 0;
    } else if (sc.spiral >= 0) {
      cutStart = sc.firstLayer;
      for (const li of sc.layers) if (li <= sc.spiral) cutStart = li;
      for (let i = 0; i < cutStart; i++) if (sc.extr[i] && sc.zAt[i] > z0) z0 = sc.zAt[i];
      if (z0 <= 0) errors.push('Spirala počinje odmah: šablon nema dno. Izaberi „Bez dna".');
    } else {
      cutStart = sc.lastExtr + 1;
      z0 = sc.maxExtrZ;
      kind = 'stack';
      warnings.push('Šablon nije u spiral vase modu: zid počinje iznad celog predmeta.');
    }
  }
  const cutEnd = sc.lastExtr + 1;
  if (cutStart > cutEnd) errors.push('Neočekivan raspored šablona (početak posle kraja).');
  // stanje filamenta i položaj na mestu sečenja
  let retracted = 0, zAtCut = 0, keptE = 0, layersKept = 0;
  if (cutStart > 0) {
    zAtCut = sc.zAt[cutStart - 1];
    for (let i = cutStart - 1; i >= 0 && !sc.extr[i]; i--) retracted -= sc.eAt[i];
    retracted = Math.max(0, retracted);
    for (let i = 0; i < cutStart; i++) if (sc.eAt[i] > 0) keptE += sc.eAt[i];
    for (const li of sc.layers) if (li < cutStart) layersKept++;
  }
  // obris dna (poslednji sloj pre sečenja)
  let outline = null;
  if (!errors.length && kind !== 'ring' && cutStart > 0) {
    let from = 0;
    for (const li of sc.layers) if (li < cutStart) from = li;
    const pts = layerOutline(sc, from, cutStart);
    const fit = fitCircle(pts);
    if (fit) outline = { pts: fit.outer, cx: fit.cx, cy: fit.cy, r: fit.r, rms: fit.rms, circular: fit.rms < 0.25 };
    else warnings.push('Ne mogu da nađem ivicu dna.');
  }
  const r3 = (v) => Math.round(v * 1000) / 1000;
  if (outline) { outline.cx = r3(outline.cx); outline.cy = r3(outline.cy); outline.r = r3(outline.r); }
  return { errors, warnings, notes, mc, cutStart, cutEnd, z0: r3(z0), kind, retracted: r3(retracted), zAtCut: r3(zAtCut), keptE, layersKept, outline };
}

// Radijalno poređenje prvog kruga zida sa ivicom dna iz šablona.
function footprint(g, plan) {
  if (!plan || !plan.outline || g.p.base === 'ring') return null;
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

// Prečnik dole koji daje traženi poluprečnik centralne linije na visini z0.
function matchBottom(p, fitR, z0) {
  const u = clamp(z0 / p.H, 0, 1);
  const d = (2 * (fitR - (p.dTop / 2) * u - p.bulge * Math.sin(Math.PI * u) + p.lineW / 2)) / (1 - u);
  return Math.round(d * 100) / 100;
}

// Spajanje: start + dno iz šablona, naš zid, kraj šablona sa pomerenim Z.
function assemble(sc, plan, g, a) {
  const lines = sc.lines, p = g.p;
  const zCap = plan.mc.maxH || p.maxH;
  const tm = sc.m73;
  const Rfirst = tm.length ? tm[0].R : null;
  let Rcut = null, Rend = null;
  for (const m of tm) { if (m.i < plan.cutStart) Rcut = m.R; if (m.i >= plan.cutEnd && Rend == null) Rend = m.R; }
  if (Rend == null) Rend = 0;
  const wallMin = a.time / 60;
  const timed = Rfirst != null && Rcut != null;
  const elapsedCut = timed ? Math.max(0, Rfirst - Rcut) : 0;
  const total = timed ? elapsedCut + wallMin + Rend : null;
  const m73 = (el) => `M73 P${clamp(Math.floor((100 * el) / total), 0, 100)} R${Math.max(0, Math.round(total - el))}`;
  const wall = wallLines(g, a, {
    layerBase: plan.layersKept, m73L: sc.hasM73L, m991: sc.hasM991, timeBefore: elapsedCut * 60,
    timeTotal: total ? total * 60 : 0, accel: plan.mc.accel, retracted: plan.retracted, startZ: plan.zAtCut, zCap,
  });
  const out = [];
  for (let i = 0; i < plan.cutStart; i++) {
    let s = lines[i];
    if (timed && /^M73\s+P\d+\s+R\d+/.test(s)) s = m73(Rfirst - parseWords(s.split(';')[0].slice(3)).R);
    else if (s.startsWith('; max_z_height:')) s = `; max_z_height: ${a.zMax.toFixed(2)}`;
    else if (s.startsWith('; total layer number:')) s = `; total layer number: ${plan.layersKept + wall.layers}`;
    out.push(s);
  }
  for (const s of wall.lines) out.push(s);
  const delta = a.zMax - sc.maxExtrZ;
  const floor = Math.min(wall.zEnd, zCap);
  let absPos = true, shifted = 0, floored = 0, skipped = 0, head = true;
  const examples = [];
  for (let i = plan.cutEnd; i < lines.length; i++) {
    let s = lines[i];
    // zatvaranje objekta iz poslednjeg sloja šablona nema svoj M624 (izbačen je sa spiralom)
    if (head && (/^;\s*stop printing object/i.test(s) || /^M625(\s|;|$)/.test(s.trim()))) { skipped++; continue; }
    if (head && s.trim() && !s.startsWith(';')) head = false;
    const sc2 = s.indexOf(';');
    let code = sc2 >= 0 ? s.slice(0, sc2) : s;
    const comment = sc2 >= 0 ? s.slice(sc2) : '';
    const cu = code.trim().toUpperCase();
    if (/^G90(\s|$)/.test(cu)) absPos = true;
    else if (/^G91(\s|$)/.test(cu)) absPos = false;
    else if (absPos && /^G[01](\s|$)/.test(cu) && /Z\s*-?\d*\.?\d+/i.test(code)) {
      code = code.replace(/([Zz])\s*(-?\d*\.?\d+)/, (m0, zc, v) => {
        const z0v = parseFloat(v);
        let z1 = Math.min(z0v + delta, zCap);
        if (z1 < floor) { z1 = floor; floored++; }
        shifted++;
        if (examples.length < 4) examples.push([z0v, z1]);
        return zc + z1.toFixed(3);
      });
      s = code + comment;
    } else if (timed && /^M73\s+P\d+\s+R\d+/.test(cu)) {
      s = m73(elapsedCut + wallMin + (Rend - parseWords(cu.slice(3)).R));
    }
    out.push(s);
  }
  return {
    text: out.join('\n') + '\n',
    info: { delta, shifted, floored, skipped, examples, totalMin: total, wallMin, elapsedCut, Rend, layers: plan.layersKept + wall.layers, zEnd: wall.zEnd },
  };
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
    const nl = dv.getUint16(o + 28, true), xl = dv.getUint16(o + 30, true), cl = dv.getUint16(o + 32, true);
    const ext = dv.getUint32(o + 38, true);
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
  const enc = new TextEncoder();
  const names = entries.map((e) => enc.encode(e.name));
  let size = 22;
  entries.forEach((e, k) => { size += 76 + 2 * names[k].length + e.raw.length; });
  const out = new Uint8Array(size), dv = new DataView(out.buffer);
  let o = 0;
  const offs = [];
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

// ZIP sa jednim nekompresovanim fajlom (za preuzimanje gde .3mf/.gcode nisu dozvoljeni)
function zipOne(name, bytes) {
  const t = dosTime(new Date());
  return writeZip([{ name, flags: 0x0800, method: 0, time: t.time, date: t.date, crc: crc32(bytes), usize: bytes.length, raw: bytes }]);
}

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
  const enc = new TextEncoder();
  const gbytes = enc.encode(gcodeText);
  const sum = md5(gbytes);
  const repl = new Map([[tf.gcodeName, gbytes]]);
  if (tf.hasMd5) repl.set(tf.gcodeName + '.md5', enc.encode(tf.md5Upper ? sum.toUpperCase() : sum));
  if (ex.sliceInfo) repl.set('Metadata/slice_info.config', enc.encode(ex.sliceInfo));
  if (ex.thumb) { const tn = tf.gcodeName.replace(/\.gcode$/, '.png'); if (tf.entries.some((e) => e.name === tn)) repl.set(tn, ex.thumb); }
  const now = dosTime(new Date());
  const out = [];
  for (const e of tf.entries) {
    if (!repl.has(e.name)) { out.push(e); continue; }
    const data = repl.get(e.name);
    const comp = await codec.deflateRaw(data);
    out.push({ name: e.name, flags: e.flags & 0x0800, method: 8, time: now.time, date: now.date, crc: crc32(data), usize: data.length, ext: e.ext, raw: comp });
  }
  return { bytes: writeZip(out), md5: sum };
}

const API = {
  DEFAULTS, withDefaults, radiusAt, sectionFactor, waveFn, zOffset, generate, analyze, headCheck, checks,
  wallLines, wallOnlyGcode, parseWords, machineFromConfig, scanGcode, planTemplate, footprint, matchBottom, assemble,
  crc32, md5, readZip, writeZip, zipOne, openTemplate, updateSliceInfo, build3mf, setCodec, entryData, fmt,
};
root.NP = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
