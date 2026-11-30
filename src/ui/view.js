/* UI: WebGL pregled — putanja, render sa svetlom, ceo G-code i glava */
let viewMode = 'design';
const DEGR = Math.PI / 180;
function colorOf(v) {
  const pr = $('#probe');
  pr.style.color = `var(${v})`;
  const m = /(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/.exec(getComputedStyle(pr).color);
  return m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [0.3, 0.4, 0.5];
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hex3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const css3 = (a) => `rgb(${a.map((v) => Math.round(v * 255)).join(',')})`;

function makeView() {
  const cv = $('#gl');
  const gl = cv.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false });
  if (!gl) { $('#nogl').hidden = false; return null; }
  const U32 = gl.getExtension('OES_element_index_uint'), DER = gl.getExtension('OES_standard_derivatives');
  const program = (vs, fs) => {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
    return pr;
  };
  const LP = program('attribute vec3 p;attribute vec3 c;uniform mat4 m;uniform float n,f;varying vec3 vc;varying float vd;void main(){vec4 q=m*vec4(p,1.0);gl_Position=q;vc=c;vd=clamp((q.w-n)/(f-n),0.0,1.0);}',
    'precision mediump float;varying vec3 vc;varying float vd;uniform vec3 bg;uniform float fog;void main(){gl_FragColor=vec4(mix(vc,bg,vd*fog),1.0);}');
  const SP = program('attribute vec3 p;attribute vec3 nrm;attribute float lay;attribute float slp;uniform mat4 m;varying vec3 vp;varying vec3 vn;varying float vl;varying float vs;void main(){vp=p;vn=nrm;vl=lay;vs=slp;gl_Position=m*vec4(p,1.0);}',
    (DER ? '#extension GL_OES_standard_derivatives : enable\n#define DER 1\n' : '#define DER 0\n') +
    `precision highp float;varying vec3 vp;varying vec3 vn;varying float vl;varying float vs;uniform vec3 eye;uniform vec3 bulb;uniform vec3 keyDir;uniform vec3 base;uniform vec3 glow;uniform float glowOn;uniform float sil;
void main(){if(sil>0.5){gl_FragColor=vec4(0.0,0.0,0.0,1.0);return;}vec3 N=normalize(vn);vec3 V=normalize(eye-vp);float facing=dot(N,V);if(facing<0.0){N=-N;facing=-facing;}
#if DER
float fw=fwidth(vl);
#else
float fw=1.0;
#endif
float ra=0.12*clamp(1.0-fw*1.5,0.0,1.0);float ridge=(1.0-ra+ra*cos(6.2831853*vl))*(1.0+clamp(vs*1.8,-0.38,0.38));
vec3 L=normalize(keyDir);float diff=max(dot(N,L),0.0);vec3 col=base*(0.30+0.70*diff)*ridge;
vec3 H=normalize(L+V);col+=vec3(0.08)*pow(max(dot(N,H),0.0),48.0);
if(glowOn>0.5){vec3 Lb=bulb-vp;float d=length(Lb);float fall=1.0/(1.0+d*d*0.00016);float through=0.45+0.55*abs(dot(N,Lb/d));
col=col*0.35+glow*base*(through*fall*1.8)*ridge+glow*0.10*fall*(1.0-facing);}
gl_FragColor=vec4(col,1.0);}`);
  // puna tela: postolje, ploča dna abažura, sijalica (bakar, opal, staklo)
  const OP = program('attribute vec3 p;attribute vec3 nrm;uniform mat4 m;varying vec3 vp;varying vec3 vn;void main(){vp=p;vn=nrm;gl_Position=m*vec4(p,1.0);}',
    `precision highp float;varying vec3 vp;varying vec3 vn;uniform vec3 eye;uniform vec3 keyDir;uniform vec3 col;uniform vec3 bulb;uniform vec3 glow;uniform float glowOn;uniform float spec;uniform float emis;uniform float sil;uniform float through;
void main(){if(sil>0.5){gl_FragColor=vec4(0.0,0.0,0.0,1.0);return;}if(emis>0.5){gl_FragColor=vec4(col,1.0);return;}
vec3 N=normalize(vn);vec3 V=normalize(eye-vp);if(dot(N,V)<0.0)N=-N;vec3 L=normalize(keyDir);float diff=max(dot(N,L),0.0);
vec3 H=normalize(L+V);float sp=pow(max(dot(N,H),0.0),36.0);vec3 c=col*(0.28+0.72*diff)+spec*mix(vec3(1.0),col,0.45)*sp;
if(glowOn>0.5){vec3 Lb=bulb-vp;float d=length(Lb);float fall=1.0/(1.0+d*d*0.00012);float lb=max(dot(N,Lb/d),0.0);
c=c*0.38+glow*col*(0.16+0.22*max(N.z,0.0)+lb*fall*1.1+through*fall*0.9)+spec*glow*0.3*pow(max(dot(N,normalize(Lb/d+V)),0.0),24.0)*fall;}
gl_FragColor=vec4(c,1.0);}`);
  const L3 = { p: gl.getAttribLocation(OP, 'p'), nrm: gl.getAttribLocation(OP, 'nrm'), m: gl.getUniformLocation(OP, 'm') };
  for (const u of ['eye', 'keyDir', 'col', 'bulb', 'glow', 'glowOn', 'spec', 'emis', 'sil', 'through']) L3[u] = gl.getUniformLocation(OP, u);
  const L1 = { p: gl.getAttribLocation(LP, 'p'), c: gl.getAttribLocation(LP, 'c'), m: gl.getUniformLocation(LP, 'm'), n: gl.getUniformLocation(LP, 'n'), f: gl.getUniformLocation(LP, 'f'), bg: gl.getUniformLocation(LP, 'bg'), fog: gl.getUniformLocation(LP, 'fog') };
  const L2 = { p: gl.getAttribLocation(SP, 'p'), nrm: gl.getAttribLocation(SP, 'nrm'), lay: gl.getAttribLocation(SP, 'lay'), slp: gl.getAttribLocation(SP, 'slp'), m: gl.getUniformLocation(SP, 'm'), eye: gl.getUniformLocation(SP, 'eye'),
    bulb: gl.getUniformLocation(SP, 'bulb'), keyDir: gl.getUniformLocation(SP, 'keyDir'), base: gl.getUniformLocation(SP, 'base'), glow: gl.getUniformLocation(SP, 'glow'), glowOn: gl.getUniformLocation(SP, 'glowOn'), sil: gl.getUniformLocation(SP, 'sil') };
  const B = {};
  for (const k of ['pp', 'pc', 'mp', 'gp', 'gc', 'tp', 'tc', 'bp', 'bc', 'hp', 'hc', 'sp', 'sn', 'sl', 'ss', 'qp', 'qc', 'op', 'oc', 'xp', 'xc', 'np', 'nn', 'up', 'un', 'dp', 'dn']) B[k] = gl.createBuffer();
  const SI = gl.createBuffer();
  let nOv = 0, ovIdx = null, nPts = 0, nGrid = 0, nTpl = 0, nBot = 0, nMesh = 0, nGhost = 0, nSurf = 0, surfFor = null, nG = 0, meshStep = 1, pal = null, frame = 0, sim = null;
  let meshAt = null, nStl = 0, focusI = -1, focusBad = false, nStand = 0, nBulbM = 0, nPlate = 0, standInfo = null, rOverride = null, progOverride = null, ghostForce = false;
  const cam = { yaw: -1.8, pitch: 0.38, dist: 420, tx: 128, ty: 128, tz: 80 };
  const FOV = 35 * DEGR;

  function palette() {
    pal = { bg: colorOf('--view'), p0: colorOf('--path0'), p1: colorOf('--path1'), ok: colorOf('--ok'), warn: colorOf('--warn'), err: colorOf('--red'),
      grid: colorOf('--grid'), tpl: colorOf('--tplc'), slate: colorOf('--slate'), fill: colorOf('--fill') };
  }
  const bind = (buf, data, target) => { gl.bindBuffer(target || gl.ARRAY_BUFFER, buf); gl.bufferData(target || gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); };
  const solid = (n, c) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); return a; };
  function setGrid() {
    const pts = [], W = P.bedW, D = P.bedD;
    for (let x = 0; x <= W + 1e-6; x += 16) pts.push(x, 0, 0, x, D, 0);
    for (let y = 0; y <= D + 1e-6; y += 16) pts.push(0, y, 0, W, y, 0);
    nGrid = pts.length / 3;
    bind(B.gp, new Float32Array(pts)); bind(B.gc, solid(nGrid, pal.grid));
  }
  function setTemplate() {
    nTpl = 0;
    if (!TPL || !TPL.segs || P.base !== 'bottom' || P.sample || !TPL.segs.length) return;
    bind(B.tp, TPL.segs); nTpl = TPL.segs.length / 3; bind(B.tc, solid(nTpl, pal.tpl));
  }
  // originalni STL (ivice trouglova) preko putanje: šta Talas štampa, a šta se gubi
  function setStl() {
    nStl = 0;
    const s = ASSETS.stl;
    if (!s || !s.edges || P.section !== 'stl' || !$('#stlOv').checked || P.sample) return;
    const e = s.edges, out = new Float32Array(e.length), kz = P.H / s.H, kr = P.stlScale;
    for (let i = 0; i < e.length; i += 3) { out[i] = P.cx + e[i] * kr; out[i + 1] = P.cy + e[i + 1] * kr; out[i + 2] = e[i + 2] * kz; }
    bind(B.xp, out); nStl = out.length / 3; bind(B.xc, solid(nStl, mix3(pal.bg, pal.warn, 0.6)));
  }
  function setBottom() {
    nBot = 0;
    if (!G || !G.bottom) return;
    const Bt = G.bottom;
    let cnt = 0;
    for (let i = 1; i < Bt.x.length; i++) if (Bt.kind[i]) cnt++;
    // pun predmet ima stotine slojeva: nizovi se pune direktno
    const pts = new Float32Array(6 * cnt), cols = new Float32Array(6 * cnt), cF = mix3(pal.p0, pal.p1, 0.55);
    let o = 0;
    for (let i = 1; i < Bt.x.length; i++) {
      if (!Bt.kind[i]) continue;
      pts[o] = Bt.x[i - 1]; pts[o + 1] = Bt.y[i - 1]; pts[o + 2] = Bt.np && Bt.kind[i - 1] ? Bt.z[i - 1] : Bt.z[i]; pts[o + 3] = Bt.x[i]; pts[o + 4] = Bt.y[i]; pts[o + 5] = Bt.z[i];
      const c = Bt.kind[i] === 3 ? cF : pal.p0;
      cols[o] = c[0]; cols[o + 1] = c[1]; cols[o + 2] = c[2]; cols[o + 3] = c[0]; cols[o + 4] = c[1]; cols[o + 5] = c[2];
      o += 6;
    }
    nBot = pts.length / 3;
    bind(B.bp, pts); bind(B.bc, cols);
  }
  // pruge: 0 = uža linija, 1 = šira
  const wU = (i) => (G.w && Math.abs(P.stripeW - P.lineW) > 1e-6 ? Math.min(1, Math.max(0, (G.w[i] - P.lineW) / (P.stripeW - P.lineW))) : 0);
  function colors() {
    const N = G.x.length, c = new Float32Array(N * 3), zmin = G.z0, zr = Math.max(1e-6, A.zMax - G.z0);
    const relRef = Math.max(0.15, P.text ? Math.abs(P.textDepth) : 0, P.tex === 'image' ? P.texDepth / 2 : 0);
    for (let i = 0; i < N; i++) {
      const s = Math.min(i, A.M - 1);
      let col;
      if (colorMode === 'diff' && DIFF && DIFF.delta && DIFF.delta.length === N) {
        const dv = DIFF.delta[i];
        col = !isFinite(dv) ? mix3(pal.bg, pal.tpl, 0.6) : Math.abs(dv) < 0.15 ? mix3(pal.bg, pal.tpl, 0.25) : dv > 0 ? mix3(pal.warn, pal.err, Math.min(1, (Math.abs(dv) - 0.15) / 3)) : mix3(pal.slate, pal.p0, Math.min(1, (Math.abs(dv) - 0.15) / 3));
      } else if (colorMode === 'slope') { const u = A.S[s] / P.slopeMax; col = u <= 0.75 ? mix3(pal.ok, pal.warn, u / 0.75) : u <= 1 ? mix3(pal.warn, pal.err, (u - 0.75) / 0.25) : pal.err; }
      else if (colorMode === 'speed') col = mix3(pal.warn, pal.slate, Math.min(1, A.V[s] / (i < G.pre ? P.firstV : P.vxy)));
      else if (colorMode === 'thick' && G.w) col = mix3(pal.p1, pal.warn, wU(i));
      else if (colorMode === 'thick') { const u = (G.t[i] - P.layer) / (0.25 * P.layer); col = u < 0 ? mix3(pal.p1, pal.slate, Math.min(1, -u)) : mix3(pal.p1, pal.warn, Math.min(1, u)); }
      else {
        col = mix3(pal.p0, pal.p1, (G.z[i] - zmin) / zr);
        if (G.rel) col = mix3(col, pal.warn, Math.min(1, Math.abs(G.rel[i]) / relRef) * 0.9);
        if (G.w) col = mix3(col, pal.warn, 0.55 * wU(i));
      }
      c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2];
    }
    const span = Math.ceil(HC.step / 2) + 2;
    for (const f of HC.flagged) for (let j = Math.max(0, f - span); j < Math.min(N, f + span); j++) c.set(pal.err, j * 3);
    bind(B.pc, c);
    legend();
  }
  // trouglovi (9 brojeva po trouglu) u bafer sa normalom po trouglu; f(x, y, z) → [x, y, z]
  function solidMesh(tris, bp, bn, f) {
    const n = tris.length / 9, pos = new Float32Array(n * 9), fn = new Float32Array(n * 3), nrm = new Float32Array(n * 9);
    const at = new Map(), key = (x, y, z) => `${Math.round(x * 200)},${Math.round(y * 200)},${Math.round(z * 200)}`, keys = new Array(n * 3);
    for (let t = 0; t < n; t++) {
      const v = [0, 1, 2].map((q) => f(tris[t * 9 + q * 3], tris[t * 9 + q * 3 + 1], tris[t * 9 + q * 3 + 2]));
      const nn = norm(cross(sub(v[1], v[0]), sub(v[2], v[0])));
      fn.set(nn, t * 3);
      for (let q = 0; q < 3; q++) {
        pos.set(v[q], t * 9 + q * 3);
        const k = key(v[q][0], v[q][1], v[q][2]);
        keys[t * 3 + q] = k;
        let l = at.get(k);
        if (!l) at.set(k, (l = []));
        l.push(t);
      }
    }
    const crease = Math.cos(35 * DEGR);
    for (let t = 0; t < n; t++) for (let q = 0; q < 3; q++) {
      let sx = 0, sy = 0, sz = 0;
      for (const u of at.get(keys[t * 3 + q])) {
        const d = fn[u * 3] * fn[t * 3] + fn[u * 3 + 1] * fn[t * 3 + 1] + fn[u * 3 + 2] * fn[t * 3 + 2];
        // isti ili suprotno okrenut trougao (lice uz lice) se računa kao isti pravac
        if (Math.abs(d) >= crease) { const sg = d < 0 ? -1 : 1; sx += sg * fn[u * 3]; sy += sg * fn[u * 3 + 1]; sz += sg * fn[u * 3 + 2]; }
      }
      const l = Math.hypot(sx, sy, sz) || 1;
      nrm[t * 9 + q * 3] = sx / l; nrm[t * 9 + q * 3 + 1] = sy / l; nrm[t * 9 + q * 3 + 2] = sz / l;
    }
    bind(bp, pos); bind(bn, nrm);
    return n * 3;
  }
  // postolje ispod abažura: osa postolja na osu abažura, naleganje (seat, od dna postolja) na z = 0
  function setStand(base, seat) {
    nStand = 0; standInfo = null;
    if (!base || !base.tris || !base.tris.length) { draw(); return; }
    const dz = -(base.zmin || 0) - seat;
    nStand = solidMesh(base.tris, B.np, B.nn, (x, y, z) => [x - base.cx + P.cx, y - base.cy + P.cy, z + dz]);
    standInfo = { zLo: -seat, zHi: (base.H || 0) - seat, r: base.rmax || 0, standIn: !!base.standIn };
    draw();
  }
  const lamp = () => P.base === 'own' && P.hole !== 'none';
  function lathe(prof, N, cx, cy) {
    const T = [];
    for (let i = 0; i + 1 < prof.length; i++) for (let k = 0; k < N; k++) {
      const a0 = (2 * Math.PI * k) / N, a1 = (2 * Math.PI * (k + 1)) / N, [r0, z0] = prof[i], [r1, z1] = prof[i + 1];
      const P0 = [cx + r0 * Math.cos(a0), cy + r0 * Math.sin(a0), z0], P1 = [cx + r1 * Math.cos(a0), cy + r1 * Math.sin(a0), z1];
      const P2 = [cx + r1 * Math.cos(a1), cy + r1 * Math.sin(a1), z1], P3 = [cx + r0 * Math.cos(a1), cy + r0 * Math.sin(a1), z0];
      T.push(...P0, ...P1, ...P2, ...P0, ...P2, ...P3);
    }
    return new Float32Array(T);
  }
  // sijalica iz profila (staklo počinje na vrhu grla) i ploča dna abažura sa rupom
  function setFixtures() {
    nBulbM = 0; nPlate = 0;
    if (!G) return;
    if (lamp()) {
      const pr = NP.bulbProfile(NP.bulbOf(P)), prof = [];
      for (let k = 0; k <= 24; k++) { const h = (pr.Hg * k) / 24; prof.push([Math.max(0.01, pr.r(h)), P.holderTop + h]); }
      prof.push([0, P.holderTop + pr.Hg]);
      nBulbM = solidMesh(lathe(prof, 40, P.cx, P.cy), B.up, B.un, (x, y, z) => [x, y, z]);
    }
    if (P.base === 'own') {
      const N = 120, T = [], zt = P.bottomH;
      let out = NP.outlineAt(P, ASSETS, Math.max(0.01, P.bottomH), N);
      const Bt = G.bottom;
      if (Bt && (Bt.circleR || G.contour)) {
        // spoljni krug dna (prvih 720 tačaka posle početka sloja), proređen na N
        const s0 = Bt.layerStart[0] + 1, M = 720;
        out = new Float64Array(2 * N);
        for (let k = 0; k < N; k++) { const j = s0 + Math.floor((k * M) / N); out[2 * k] = Bt.x[j] - P.cx; out[2 * k + 1] = Bt.y[j] - P.cy; }
        if (Bt.circleR) for (let k = 0; k < N; k++) { const a = (2 * Math.PI * k) / N, r = Bt.circleR + P.lineW / 2; out[2 * k] = r * Math.cos(a); out[2 * k + 1] = r * Math.sin(a); }
      }
      for (let k = 0; k < N; k++) {
        const j = (k + 1) % N, a0 = (2 * Math.PI * k) / N, a1 = (2 * Math.PI * (k + 1)) / N;
        const h0 = P.hole === 'none' ? 0 : NP.holeRadius(P, a0), h1 = P.hole === 'none' ? 0 : NP.holeRadius(P, a1);
        const o0 = [P.cx + out[2 * k], P.cy + out[2 * k + 1]], o1 = [P.cx + out[2 * j], P.cy + out[2 * j + 1]];
        const i0 = [P.cx + h0 * Math.cos(a0), P.cy + h0 * Math.sin(a0)], i1 = [P.cx + h1 * Math.cos(a1), P.cy + h1 * Math.sin(a1)];
        for (const z of [0, zt]) T.push(...i0, z, ...o0, z, ...o1, z, ...i0, z, ...o1, z, ...i1, z);
        T.push(...o0, 0, ...o1, 0, ...o1, zt, ...o0, 0, ...o1, zt, ...o0, zt);
        if (h0 > 0) T.push(...i0, 0, ...i1, 0, ...i1, zt, ...i0, 0, ...i1, zt, ...i0, zt);
      }
      nPlate = solidMesh(new Float32Array(T), B.dp, B.dn, (x, y, z) => [x, y, z]);
    }
  }
  function setPath() {
    const N = G.x.length, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = G.x[i]; pos[i * 3 + 1] = G.y[i]; pos[i * 3 + 2] = G.z[i]; }
    bind(B.pp, pos);
    nPts = N; focusI = -1;
    // zaklon za linije iza zida: trake na svakih meshStep slojeva, spojene po istom zidu (prev), i kod duplog zida u zoni
    meshStep = Math.max(1, Math.round(1.1 / P.layer));
    const pv = G.prev, lay = G.lay, low = new Int32Array(N);
    for (let i = 0; i < N; i++) { let j = i; for (let q = 0; q < meshStep && j >= 0; q++) j = pv[j]; low[i] = j; }
    const mesh = new Float32Array(Math.ceil(N / meshStep + 2 * G.n) * 18), at = new Int32Array(Math.ceil(N / meshStep + 2 * G.n));
    let o = 0, nq = 0;
    for (let i = 0; i + 1 < N && o + 18 <= mesh.length; i++) {
      const L0 = Math.floor(lay[i]);
      if (L0 < 1 || L0 % meshStep) continue;
      const a = low[i];
      const b = low[i + 1];
      if (a < 0 || (b !== a + 1 && b !== a - 1) || b < 0) continue;
      for (const q of [a, b, i, b, i + 1, i]) { mesh[o++] = G.x[q]; mesh[o++] = G.y[q]; mesh[o++] = G.z[q]; }
      at[nq++] = i;
    }
    // otvorena mreža se vidi kroz okca: bez zaklona
    bind(B.mp, G.mesh ? new Float32Array(0) : mesh.subarray(0, o));
    nMesh = G.mesh ? 0 : o / 3; meshAt = G.mesh ? new Int32Array(0) : at.subarray(0, nq);
    surfFor = null;
    colors(); setGrid(); setTemplate(); setBottom(); setStl(); setGhost(); setFixtures(); legend();
  }
  // otvorena mreža: niti kao cevčice, kapi kao kuglice; indeksi idu redom po putanji, pa „Do visine" seče na pravom mestu
  function setStrands() {
    const N = G.x.length, x = G.x, y = G.y, z = G.z, m = G.mesh, K = 6, TW = Math.PI * 2;
    const rS = Math.max(0.18, Math.sqrt(m.aStrand / Math.PI)), rW = Math.max(0.15, P.lineW / 2);
    const SA = 5, SO = 8, sphV = (SA + 1) * (SO + 1), sphI = SA * SO * 6;
    let nd = 0;
    if (G.drop) for (let i = 0; i < N; i++) if (G.drop[i] > 0) nd++;
    const nv = N * K + nd * sphV, pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), lay = new Float32Array(nv), slp = new Float32Array(nv);
    const idx = new Uint32Array(Math.max(0, N - 1) * K * 6 + nd * sphI);
    let io = 0, so = N * K;
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
      let tx = x[b] - x[a], ty = y[b] - y[a], tz = z[b] - z[a];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let rx = x[i] - P.cx, ry = y[i] - P.cy, rz = 0;
      const d = rx * tx + ry * ty; rx -= d * tx; ry -= d * ty; rz = -d * tz;
      const rl = Math.hypot(rx, ry, rz) || 1; rx /= rl; ry /= rl; rz /= rl;
      const vx = ty * rz - tz * ry, vy = tz * rx - tx * rz, vz = tx * ry - ty * rx;
      const rad = i >= G.pre && (G.me[i] > 0.02 || G.t[i] > 1.5 * P.layer) ? rS : rW;
      for (let q = 0; q < K; q++) {
        const an = (TW * q) / K, c = Math.cos(an), s = Math.sin(an), nx = c * rx + s * vx, ny = c * ry + s * vy, nz = c * rz + s * vz, o = (i * K + q) * 3;
        pos[o] = x[i] + rad * nx; pos[o + 1] = y[i] + rad * ny; pos[o + 2] = z[i] + rad * nz;
        nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz;
      }
      if (i > 0) {
        const p0 = (i - 1) * K, p1 = i * K;
        for (let q = 0; q < K; q++) { const q1 = (q + 1) % K; idx[io++] = p0 + q; idx[io++] = p0 + q1; idx[io++] = p1 + q; idx[io++] = p0 + q1; idx[io++] = p1 + q1; idx[io++] = p1 + q; }
      }
      if (G.drop && G.drop[i] > 0) {
        const r = Math.cbrt((3 * G.drop[i]) / (4 * Math.PI)), base = so, zc = m.kind === 'blobs' ? z[i] - 0.55 * r : z[i];
        for (let la = 0; la <= SA; la++) {
          const ph = (Math.PI * la) / SA - Math.PI / 2, cp = Math.cos(ph), sp = Math.sin(ph);
          for (let lo = 0; lo <= SO; lo++) {
            const th = (TW * lo) / SO, nx = cp * Math.cos(th), ny = cp * Math.sin(th), nz = sp, o = so * 3;
            pos[o] = x[i] + r * nx; pos[o + 1] = y[i] + r * ny; pos[o + 2] = zc + r * nz * 0.85;
            nrm[o] = nx; nrm[o + 1] = ny; nrm[o + 2] = nz; so++;
          }
        }
        for (let la = 0; la < SA; la++) for (let lo = 0; lo < SO; lo++) {
          const v0 = base + la * (SO + 1) + lo, v1 = v0 + SO + 1;
          idx[io++] = v0; idx[io++] = v0 + 1; idx[io++] = v1; idx[io++] = v0 + 1; idx[io++] = v1 + 1; idx[io++] = v1;
        }
      }
    }
    bind(B.sp, pos); bind(B.sn, nrm); bind(B.sl, lay); bind(B.ss, slp); bind(SI, idx.subarray(0, io), gl.ELEMENT_ARRAY_BUFFER);
    nSurf = io; surfFor = G;
    return true;
  }
  function setSurface() {
    if (!U32 || !G) return false;
    if (surfFor === G) return true;
    if (G.mesh) return setStrands();
    const N = G.x.length, x = G.x, y = G.y, z = G.z, pv = G.prev, nxt = new Int32Array(N).fill(-1);
    for (let i = 0; i < N; i++) if (pv[i] >= 0) nxt[pv[i]] = i;
    const pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), lay = new Float32Array(N), slp = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = x[i]; pos[i * 3 + 1] = y[i]; pos[i * 3 + 2] = z[i];
      lay[i] = i < G.pre ? 0 : G.lay[i];
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), c = pv[i] >= 0 ? pv[i] : i, d = nxt[i] >= 0 ? nxt[i] : c === i ? Math.min(N - 1, i + G.n) : i;
      const tx = x[b] - x[a], ty = y[b] - y[a], tz = z[b] - z[a], vx = x[d] - x[c], vy = y[d] - y[c], vz = z[d] - z[c];
      slp[i] = tz / (Math.hypot(tx, ty) || 1) - (G.w ? 0.2 * wU(i) : 0);
      let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx;
      if (nx * (x[i] - P.cx) + ny * (y[i] - P.cy) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1;
      nrm[i * 3] = nx / l; nrm[i * 3 + 1] = ny / l; nrm[i * 3 + 2] = nz / l;
    }
    const idx = new Uint32Array(N * 6);
    let o = 0;
    for (let i = 0; i + 1 < N; i++) {
      const q = pv[i];
      if (q >= 0 && pv[i + 1] === q + 1) { idx[o++] = q; idx[o++] = q + 1; idx[o++] = i; idx[o++] = q + 1; idx[o++] = i + 1; idx[o++] = i; }
      // otvoren zid: slojevi idu napred-nazad, pa je tačka ispod sledeće jedna unazad
      else if (q >= 1 && pv[i + 1] === q - 1) { idx[o++] = q; idx[o++] = i; idx[o++] = q - 1; idx[o++] = q - 1; idx[o++] = i; idx[o++] = i + 1; }
    }
    bind(B.sp, pos); bind(B.sn, nrm); bind(B.sl, lay); bind(B.ss, slp); bind(SI, idx.subarray(0, o), gl.ELEMENT_ARRAY_BUFFER);
    nSurf = o; surfFor = G;
    return true;
  }
  function setGcode(s) {
    sim = s;
    const n = s.n, c = new Float32Array(n * 6), zr = Math.max(1, s.stats.maxZ);
    // 0 start i servis (samo prikaz), 3 zadržani deo šablona, 1 Talas, 2 kraj
    const faint = mix3(pal.bg, pal.warn, 0.35), service = mix3(pal.bg, pal.tpl, 0.5);
    const trCol = (sec) => (sec === 0 ? service : sec === 3 ? faint : pal.warn);
    for (let i = 0; i < n; i++) {
      const k = s.kind[i], sec = s.sec[i];
      let col;
      if (s.flag[i]) col = pal.err;
      else if (k === 1) col = sec === 1 ? mix3(pal.p0, pal.p1, s.pos[i * 6 + 5] / zr) : sec === 0 ? service : pal.tpl;
      else col = trCol(sec);
      c.set(col, i * 6); c.set(col, i * 6 + 3);
    }
    bind(B.qp, s.pos); bind(B.qc, c);
    nG = n * 2;
    const op = [], oc = [], oi = [];
    for (let i = 0; i < n; i++) if (s.flag[i] || (s.kind[i] === 2 && Math.hypot(s.pos[i * 6 + 3] - s.pos[i * 6], s.pos[i * 6 + 4] - s.pos[i * 6 + 1], s.pos[i * 6 + 5] - s.pos[i * 6 + 2]) > 3)) {
      for (let q = 0; q < 6; q++) op.push(s.pos[i * 6 + q]);
      const col = s.flag[i] ? pal.err : trCol(s.sec[i]);
      oc.push(...col, ...col); oi.push(i);
    }
    bind(B.op, new Float32Array(op)); bind(B.oc, new Float32Array(oc));
    nOv = oi.length; ovIdx = Int32Array.from(oi);
    legend();
  }
  function ghostAt(px, py, pz, bad) {
    const pts = [], lv = [[0.35, 0.02], [P.noseR, Math.min(P.clearance, (P.noseR - 0.25) * Math.tan(P.coneAngle * DEGR))], [P.noseR, P.clearance],
      [P.blockR, P.clearance], [P.blockR, P.ductH], [P.headR, P.ductH], [P.headR, P.ductH + 22]];
    for (const [r, h] of lv) for (let k = 0; k < 36; k++) {
      const a0 = (2 * Math.PI * k) / 36, a1 = (2 * Math.PI * (k + 1)) / 36;
      pts.push(px + r * Math.cos(a0), py + r * Math.sin(a0), pz + h, px + r * Math.cos(a1), py + r * Math.sin(a1), pz + h);
    }
    for (let i = 0; i < lv.length - 1; i++) for (let k = 0; k < 8; k++) {
      const a = (2 * Math.PI * k) / 8;
      pts.push(px + lv[i][0] * Math.cos(a), py + lv[i][0] * Math.sin(a), pz + lv[i][1], px + lv[i + 1][0] * Math.cos(a), py + lv[i + 1][0] * Math.sin(a), pz + lv[i + 1][1]);
    }
    nGhost = pts.length / 3;
    bind(B.hp, new Float32Array(pts)); bind(B.hc, solid(nGhost, bad ? pal.err : pal.slate));
  }
  function setGhost() {
    nGhost = 0;
    if (!$('#ghost').checked && !ghostForce) return;
    if (viewMode === 'gcode' && sim) {
      const k = Math.max(0, Math.min(sim.n - 1, Math.round(sim.n * (progOverride != null ? progOverride : $('#prog').value / 1000)) - 1));
      ghostAt(sim.pos[k * 6 + 3], sim.pos[k * 6 + 4], sim.pos[k * 6 + 5], !!sim.flag[k]);
    } else if (G && focusI >= 0 && focusI < G.x.length) ghostAt(G.x[focusI], G.y[focusI], G.z[focusI], focusBad);
    else if (G && HC) {
      const i = HC.worstI >= 0 ? HC.worstI : Math.floor(G.x.length / 2);
      ghostAt(G.x[i], G.y[i], G.z[i], HC.worstEx > 0);
    }
  }
  function legend() {
    const el = $('#legend');
    // u Izgledu legenda ne treba: lampa je sama sebi objašnjenje
    el.hidden = viewMode === 'render';
    if (viewMode === 'render') return;
    if (viewMode === 'gcode') {
      const sw = (c, t) => `<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:8px;background:${css3(c)}"></i>${t}</span>`;
      el.innerHTML = sw(pal.p0, 'Talas: zid i dno') + sw(pal.tpl, 'šablon') + sw(mix3(pal.bg, pal.tpl, 0.5), 'start i servis') + sw(pal.warn, 'prazan hod') + sw(pal.err, 'rizik');
      return;
    }
    const sw2 = (c, t) => `<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:8px;background:${css3(c)}"></i>${t}</span>`;
    const extra = (nTpl ? sw2(pal.tpl, 'zadržano iz šablona') : '') + (nStl ? sw2(pal.warn, 'original (STL)') : '');
    if (colorMode === 'diff' && DIFF) {
      const sw = (c, t) => `<span style="display:inline-flex;align-items:center;gap:4px"><i style="width:14px;height:8px;background:${css3(c)}"></i>${t}</span>`;
      el.innerHTML = `<span>sada prema ${esc(DIFF.nameB)}:</span>` + sw(mix3(pal.bg, pal.tpl, 0.25), 'isto') + sw(pal.warn, 'šire ili više') + sw(pal.slate, 'uže ili niže') + sw(mix3(pal.bg, pal.tpl, 0.6), 'nema u njoj');
      return;
    }
    const L = {
      height: [`linear-gradient(90deg,${css3(pal.p0)},${css3(pal.p1)})`, 'dole', 'gore'],
      slope: [`linear-gradient(90deg,${css3(pal.ok)},${css3(pal.warn)} 75%,${css3(pal.err)})`, '0°', `${P.slopeMax}°`],
      speed: [`linear-gradient(90deg,${css3(pal.warn)},${css3(pal.slate)})`, 'usporeno', 'puna brzina'],
      thick: [`linear-gradient(90deg,${css3(pal.slate)},${css3(pal.p1)},${css3(pal.warn)})`, 'tanje', 'deblje'],
    }[colorMode] || ['', '', ''];
    el.innerHTML = `<span>${L[1]}</span><i style="background:${L[0]}"></i><span>${L[2]}</span>` + extra + (HC && HC.flagged.length ? '<span style="color:var(--red)">crveno: rizik sudara</span>' : '');
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const eyePos = () => { const cp = Math.cos(cam.pitch); return [cam.tx + cam.dist * cp * Math.cos(cam.yaw), cam.ty + cam.dist * cp * Math.sin(cam.yaw), cam.tz + cam.dist * Math.sin(cam.pitch)]; };
  function matrix() {
    const e = eyePos(), t = [cam.tx, cam.ty, cam.tz], f = norm(sub(t, e)), s = norm(cross(f, [0, 0, 1])), u = cross(s, f);
    const V = [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1];
    const asp = cv.width / Math.max(1, cv.height), near = cam.dist * 0.05, far = cam.dist * 4, k = 1 / Math.tan((cam.fov || FOV) / 2);
    const Pm = [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
    const M = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let v = 0; for (let i = 0; i < 4; i++) v += Pm[i * 4 + r] * V[c * 4 + i]; M[c * 4 + r] = v; }
    return { M, e, s, u, f };
  }
  function lines(pb, cb, mode, first, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.enableVertexAttribArray(L1.p); gl.vertexAttribPointer(L1.p, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.enableVertexAttribArray(L1.c); gl.vertexAttribPointer(L1.c, 3, gl.FLOAT, false, 0, 0);
    gl.drawArrays(mode, first, count);
  }
  function draw() { if (!frame) frame = requestAnimationFrame(() => { frame = 0; drawNow(); }); }
  function drawNow(modeOverride) {
    if (!G || !pal) return;
    const mode = modeOverride || viewMode, mt = matrix();
    const rOpt = rOverride || { base: hex3($('#rBase').value), glow: hex3($('#rGlow').value), on: $('#rOn').checked, sil: false,
      stand: !$('#rStandBox').hidden && $('#rStand').checked, standCol: hex3($('#rStandCol').value) };
    const bg = mode === 'render' ? (rOpt.sil ? [1, 1, 1] : rOpt.on ? [0.075, 0.085, 0.1] : [0.9, 0.91, 0.92]) : pal.bg;
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clearColor(bg[0], bg[1], bg[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    const prog = progOverride != null ? progOverride : +$('#prog').value / 1000;
    if (mode === 'render' && setSurface()) {
      const keyDir = norm([mt.s[0] * -0.6 + mt.u[0] * 0.8 - mt.f[0] * 0.5, mt.s[1] * -0.6 + mt.u[1] * 0.8 - mt.f[1] * 0.5, mt.s[2] * -0.6 + mt.u[2] * 0.8 - mt.f[2] * 0.5]);
      const bulbPos = lamp() ? [P.cx, P.cy, NP.bulbCenter(P)] : [P.cx, P.cy, G.z0 + Math.min(60, (A.zMax - G.z0) * 0.35)];
      const solid = (bp, bn, n, col, o) => {
        if (!n) return;
        gl.useProgram(OP);
        gl.uniformMatrix4fv(L3.m, false, mt.M); gl.uniform3fv(L3.eye, mt.e); gl.uniform3fv(L3.keyDir, keyDir); gl.uniform3fv(L3.col, col);
        gl.uniform3fv(L3.bulb, bulbPos); gl.uniform3fv(L3.glow, rOpt.glow); gl.uniform1f(L3.glowOn, rOpt.on ? 1 : 0);
        gl.uniform1f(L3.spec, o.spec || 0); gl.uniform1f(L3.emis, o.emis ? 1 : 0); gl.uniform1f(L3.sil, rOpt.sil ? 1 : 0); gl.uniform1f(L3.through, o.through || 0);
        gl.disableVertexAttribArray(L1.c);
        gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.enableVertexAttribArray(L3.p); gl.vertexAttribPointer(L3.p, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, bn); gl.enableVertexAttribArray(L3.nrm); gl.vertexAttribPointer(L3.nrm, 3, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, n);
        gl.disableVertexAttribArray(L3.nrm);
      };
      if (rOpt.stand) solid(B.np, B.nn, nStand, rOpt.standCol, { spec: 0.7 });
      if (prog >= 0.999) {
        solid(B.dp, B.dn, nPlate, rOpt.base, { spec: 0.05, through: 1 });
        solid(B.up, B.un, nBulbM, rOpt.on ? mix3(rOpt.glow, [1, 1, 1], 0.6) : [0.93, 0.93, 0.91], { emis: rOpt.on, spec: 0.4 });
      }
      gl.useProgram(SP);
      gl.disableVertexAttribArray(L1.c);
      gl.uniformMatrix4fv(L2.m, false, mt.M);
      gl.uniform3fv(L2.eye, mt.e);
      gl.uniform3fv(L2.bulb, bulbPos);
      gl.uniform3fv(L2.keyDir, keyDir);
      gl.uniform3fv(L2.base, rOpt.base); gl.uniform3fv(L2.glow, rOpt.glow); gl.uniform1f(L2.glowOn, rOpt.on ? 1 : 0); gl.uniform1f(L2.sil, rOpt.sil ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.sp); gl.enableVertexAttribArray(L2.p); gl.vertexAttribPointer(L2.p, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.sn); gl.enableVertexAttribArray(L2.nrm); gl.vertexAttribPointer(L2.nrm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.sl); gl.enableVertexAttribArray(L2.lay); gl.vertexAttribPointer(L2.lay, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.ss); gl.enableVertexAttribArray(L2.slp); gl.vertexAttribPointer(L2.slp, 1, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, SI);
      const tri = Math.min(nSurf, Math.floor((Math.round(nPts * prog) * nSurf) / Math.max(1, nPts) / 3) * 3);
      gl.drawElements(gl.TRIANGLES, tri, gl.UNSIGNED_INT, 0);
      gl.disableVertexAttribArray(L2.nrm); gl.disableVertexAttribArray(L2.lay); gl.disableVertexAttribArray(L2.slp);
      return;
    }
    gl.useProgram(LP);
    gl.uniformMatrix4fv(L1.m, false, mt.M);
    gl.uniform1f(L1.n, cam.dist * 0.6); gl.uniform1f(L1.f, cam.dist * 1.6);
    gl.uniform3fv(L1.bg, bg); gl.uniform1f(L1.fog, mode === 'gcode' ? 0.35 : 0.6);
    lines(B.gp, B.gc, gl.LINES, 0, nGrid);
    if (mode === 'gcode' && sim) {
      const shown = Math.max(1, Math.round((nG * prog) / 2));
      lines(B.qp, B.qc, gl.LINES, 0, shown * 2);
      if (nOv) {
        let lo = 0, hi = nOv;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (ovIdx[mid] < shown) lo = mid + 1; else hi = mid; }
        gl.disable(gl.DEPTH_TEST); lines(B.op, B.oc, gl.LINES, 0, lo * 2); gl.enable(gl.DEPTH_TEST);
      }
    } else {
      if (nTpl) lines(B.tp, B.tc, gl.LINES, 0, nTpl);
      if (nBot) lines(B.bp, B.bc, gl.LINES, 0, nBot);
      const count = Math.max(2, Math.round(nPts * prog));
      if (nMesh) {
        gl.bindBuffer(gl.ARRAY_BUFFER, B.mp); gl.enableVertexAttribArray(L1.p); gl.vertexAttribPointer(L1.p, 3, gl.FLOAT, false, 0, 0);
        gl.disableVertexAttribArray(L1.c); gl.vertexAttrib3fv(L1.c, pal.fill);
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.5, 4);
        let lo = 0, hi = meshAt.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (meshAt[mid] < count - 1) lo = mid + 1; else hi = mid; }
        gl.drawArrays(gl.TRIANGLES, 0, Math.min(nMesh, lo * 6));
        gl.disable(gl.POLYGON_OFFSET_FILL);
      }
      if (nStl) { gl.disable(gl.DEPTH_TEST); lines(B.xp, B.xc, gl.LINES, 0, nStl); gl.enable(gl.DEPTH_TEST); }
      gl.bindBuffer(gl.ARRAY_BUFFER, B.pp); gl.enableVertexAttribArray(L1.p); gl.vertexAttribPointer(L1.p, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, B.pc); gl.enableVertexAttribArray(L1.c); gl.vertexAttribPointer(L1.c, 3, gl.FLOAT, false, 0, 0);
      const pxPerMm = cv.height / 2 / (Math.tan(FOV / 2) * cam.dist);
      const k = Math.max(1, Math.ceil(3.6 / Math.max(1e-6, (G.mesh ? G.mesh.pitch : P.layer / G.rpl) * pxPerMm)));
      if (k === 1) gl.drawArrays(gl.LINE_STRIP, 0, count);
      else {
        const n = G.n;
        for (let s = 0; s < count; s += n * k) gl.drawArrays(gl.LINE_STRIP, s, Math.min(n + 1, count - s));
        const last = Math.max(0, count - n - 1);
        gl.drawArrays(gl.LINE_STRIP, last, count - last);
      }
    }
    if (nGhost) { gl.disable(gl.DEPTH_TEST); lines(B.hp, B.hc, gl.LINES, 0, nGhost); gl.enable(gl.DEPTH_TEST); }
  }
  // animacija štampe: prikaz do dela f (0–1) i glava na tački i, bez pomeranja kamere
  function setProg(f) { progOverride = f == null ? null : Math.max(0, Math.min(1, f)); draw(); }
  function headAt(i) {
    ghostForce = i != null && i >= 0;
    if (G && ghostForce && i < G.x.length) { focusI = i; focusBad = false; } else if (!ghostForce) focusI = -1;
    setGhost(); draw();
  }
  // pokaži tačku putanje: kamera na nju, glava iznad nje
  function focus(i, bad) {
    if (!G || i == null || i < 0 || i >= G.x.length) return;
    cam.tx = G.x[i]; cam.ty = G.y[i]; cam.tz = G.z[i];
    const dx = G.x[i] - P.cx, dy = G.y[i] - P.cy;
    if (Math.hypot(dx, dy) > 1) { cam.yaw = Math.atan2(dy, dx); cam.pitch = 0.25; }
    cam.dist = Math.max(60, Math.min(cam.dist, 140));
    focusI = i; focusBad = !!bad;
    setGhost(); draw();
  }
  function fit() {
    cam.tx = P.cx; cam.ty = P.cy; cam.tz = (A ? A.zMax : P.H) * 0.45;
    const R = Math.max(G ? G.rOut : P.dBot / 2, (A ? A.zMax : P.H) * 0.62);
    cam.dist = (R * 1.35) / Math.tan(FOV / 2);
  }
  function reset() { cam.yaw = -1.8; cam.pitch = 0.38; fit(); draw(); }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(cv.clientWidth * dpr); cv.height = Math.round(cv.clientHeight * dpr);
    draw();
  }
  new ResizeObserver(resize).observe(cv);
  const ptr = new Map();
  let pinch = 0;
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button, sh: e.shiftKey }); });
  cv.addEventListener('pointermove', (e) => {
    const q = ptr.get(e.pointerId);
    if (!q) return;
    const dx = e.clientX - q.x, dy = e.clientY - q.y;
    q.x = e.clientX; q.y = e.clientY;
    if (ptr.size === 1) {
      if (q.b === 2 || q.sh) {
        const f = norm(sub([cam.tx, cam.ty, cam.tz], eyePos())), s = norm(cross(f, [0, 0, 1])), u = cross(s, f), k = (2 * cam.dist * Math.tan(FOV / 2)) / cv.clientHeight;
        cam.tx += (-dx * s[0] + dy * u[0]) * k; cam.ty += (-dx * s[1] + dy * u[1]) * k; cam.tz += (-dx * s[2] + dy * u[2]) * k;
      } else { cam.yaw -= dx * 0.008; cam.pitch = Math.max(-1.3, Math.min(1.5, cam.pitch + dy * 0.008)); }
    } else if (ptr.size === 2) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch) cam.dist = Math.max(30, Math.min(3000, (cam.dist * pinch) / d));
      pinch = d;
    }
    draw();
  });
  const up = (e) => { ptr.delete(e.pointerId); pinch = 0; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = Math.max(30, Math.min(3000, cam.dist * Math.exp(e.deltaY * 0.0012))); draw(); }, { passive: false });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('dblclick', reset);
  const rePal = () => { palette(); if (G) { colors(); setGrid(); setTemplate(); setBottom(); setStl(); setGhost(); } if (sim) setGcode(sim); draw(); };
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rePal);
  new MutationObserver(rePal).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  palette();
  async function capture(w, h, mode) {
    const ow = cv.width, oh = cv.height;
    cv.width = w; cv.height = h;
    drawNow(mode);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    cv.width = ow; cv.height = oh;
    drawNow();
    return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
  }
  // spec: { yaw, pitch, dist, fov, tx, ty, tz }; o: { on, sil, stand, base, glow, standCol }
  let shotQ = Promise.resolve();
  function shot(spec, w, h, o) {
    const run = shotQ.then(() => shotNow(spec, w, h, o));
    shotQ = run.catch(() => {});
    return run;
  }
  async function shotNow(spec, w, h, o) {
    const keep = Object.assign({}, cam), ow = cv.width, oh = cv.height;
    Object.assign(cam, spec); rOverride = o; progOverride = 1;
    cv.width = w; cv.height = h;
    let blob = null;
    try {
      drawNow('render');
      blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    } finally {
      Object.assign(cam, keep); cam.fov = keep.fov; rOverride = null; progOverride = null;
      cv.width = ow; cv.height = oh;
      drawNow();
    }
    return blob;
  }
  const bounds = () => ({ zLo: Math.min(0, standInfo ? standInfo.zLo : 0), zHi: Math.max(A ? A.zMax : P.H, standInfo ? standInfo.zHi : 0), r: Math.max(G ? G.rOut : P.dBot / 2, standInfo ? standInfo.r : 0), stand: standInfo });
  return { setPath, colors, setGcode, setGhost, setStl, setTemplate, legend, draw, drawNow, reset, fit, focus, capture, shot, setStand, bounds, setProg, headAt, hasSurface: !!U32 };
}
