/* UI: stanje, preseti, kontrole, undo */
const NP = window.NP;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bez pamćenja */ } },
};
/* modalni prozori: <dialog> otvoren sa showModal() je u gornjem sloju, iznad gornje trake, panela i navigacije na telefonu */
function showDlg(d) {
  if (d.open) return;
  d.hidden = false;
  try { d.showModal(); } catch (e) { d.setAttribute('open', ''); }
}
function hideDlg(d) {
  d.hidden = true;
  if (d.open) { try { d.close(); } catch (e) { d.removeAttribute('open'); } }
}
const openDlg = () => document.querySelector('dialog[open]');
document.querySelectorAll('dialog.modal').forEach((d) => d.addEventListener('close', () => { d.hidden = true; }));
const LS_P = 'talas.params.v3', LS_P2 = 'talas.params.v2', LS_U = 'talas.presets.v1';
const fmt = NP.fmt;
const MACHINE = ['vzMax', 'flowMax', 'maxH', 'density', 'filD', 'nozzle', 'firstH', 'bedW', 'bedD', 'accel', 'accelZ', 'jerkXY', 'jerkZ', 'travelV',
  'clearance', 'clearMeasured', 'margin', 'noseR', 'coneAngle', 'blockR', 'ductH', 'headR', 'slopeMax'];
// hlađenje i temperature dolaze iz aktivnog filamenta u šablonu; preset ih ne menja
const COOL = ['fanOff', 'fanMin', 'fanMax', 'fanCoolTime', 'fanRamp', 'fanAuto', 'fanWall', 'ovhOn', 'ovhFan', 'ovhThr', 'slowOn', 'minLayerTime', 'minSpeed', 'temp2', 'bed2'];

const PRESETS = [
  { name: 'Abažur – talasi', p: { H: 160, profileMode: 'simple', dBot: 140, dTop: 140, bulge: 12, section: 'circle', pattern: 'waves', wave: 'sine', nWaves: 18, amp: 0.8, rampIn: 8, base: 'bottom' } },
  { name: 'Abažur – kupola sa bajonetom', p: { H: 150, profileMode: 'curve', profile: [[0, 150], [0.35, 170], [0.75, 152], [1, 112]], section: 'circle', pattern: 'waves', nWaves: 20, amp: 0.7, rampIn: 8, base: 'own', hole: 'bayonet' } },
  { name: 'Vaza – twist', p: { H: 180, profileMode: 'simple', dBot: 90, dTop: 110, bulge: 18, section: 'circle', pattern: 'twist', nWaves: 12, amp: 0.9, twist: 0.6, rampIn: 8, rampOut: 6, base: 'own', hole: 'none' } },
  { name: 'Riblja kost', p: { H: 140, profileMode: 'simple', dBot: 120, dTop: 120, bulge: 6, section: 'circle', pattern: 'herringbone', wave: 'triangle', nWaves: 16, amp: 0.7, twist: 0.8, bandH: 20, rampIn: 8 } },
  { name: 'Mreža (dijamanti)', p: { H: 150, profileMode: 'simple', dBot: 120, dTop: 130, bulge: 10, section: 'circle', pattern: 'lattice', nWaves: 14, amp: 0.8, twist: 0.6, rampIn: 8 } },
  { name: 'Organski šum', p: { H: 150, profileMode: 'simple', dBot: 110, dTop: 120, bulge: 14, section: 'circle', pattern: 'noise', amp: 1.0, noiseScale: 35, noiseSeed: 7, noiseDetail: 3, rampIn: 8 } },
  { name: 'Cvet sa trakama', p: { H: 150, profileMode: 'simple', dBot: 110, dTop: 130, bulge: 10, section: 'flower', lobes: 9, lobeDepth: 0.07, secTwist: 0.25, pattern: 'bands', nWaves: 27, amp: 0.7, bandH: 30, rampIn: 8, base: 'own', hole: 'none' } },
  { name: 'Dupli zid – vaza', p: { H: 160, profileMode: 'simple', dBot: 100, dTop: 90, bulge: 16, section: 'circle', pattern: 'waves', nWaves: 14, amp: 0.7, doubleWall: true, base: 'own', hole: 'none' } },
  { name: 'Abažur sa natpisom', p: { H: 150, profileMode: 'simple', dBot: 140, dTop: 130, bulge: 8, section: 'circle', pattern: 'waves', nWaves: 24, amp: 0.4, text: 'Talas', textSize: 22, textZ: 80, textDepth: 0.6, base: 'own', hole: 'bayonet' } },
  { name: 'Kalibracija amplitude', p: { H: 37, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', pattern: 'calib', wave: 'sine', nWaves: 12, calibBands: 6, calibStart: 0.25, calibStep: 0.25, bandH: 6, rampIn: 3, base: 'ring', text: '', tex: 'none', doubleWall: false } },
  { name: 'Probni prsten – mreža', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'mesh', wave: 'triangle', nWaves: 24,
    meshPitch: 2, meshNode: 0.35, meshStrand: 0.5, meshV: 12, meshSolid: 3, drops: false, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Probni prsten – kapi', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'mesh', wave: 'triangle', nWaves: 20,
    meshPitch: 2.4, meshNode: 0.35, meshStrand: 0.5, meshV: 10, meshSolid: 3, drops: true, dropVol: 1.5, dropThin: 55, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Abažur – otvorena mreža', p: { H: 150, profileMode: 'simple', dBot: 140, dTop: 130, bulge: 10, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'mesh', wave: 'triangle', nWaves: 40,
    meshPitch: 2.2, meshNode: 0.35, meshStrand: 0.5, meshV: 12, meshSolid: 6, drops: false, rampIn: 6, rampOut: 0, base: 'own', bottomH: 1.6, hole: 'bayonet', rim: 'flat', rimH: 4, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Probni prsten – kapi u stubovima', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'blobs',
    blobSpacing: 3.5, blobH: 1, blobTime: 0.8, blobFlow: 3, blobRise: 0.6, blobHopV: 120, blobPattern: 'straight', blobTop: 2, meshSolid: 2, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Abažur – kapi, dijamanti', p: { H: 140, profileMode: 'simple', dBot: 130, dTop: 120, bulge: 10, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'blobs',
    blobSpacing: 4, blobH: 1, blobTime: 0.8, blobFlow: 3, blobRise: 0.6, blobHopV: 120, blobPattern: 'diamonds', blobAmp: 3, blobPeriod: 16, blobTop: 3, meshSolid: 5, base: 'own', bottomH: 1.6, hole: 'bayonet', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Probni prsten – radijalna mreža', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'radial', wave: 'sine', nWaves: 30,
    radAmp: 1.2, radOut: false, radLayers: 1, radV: 15, radFan: 80, meshSolid: 3, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Abažur – ljuske', p: { H: 150, profileMode: 'simple', dBot: 140, dTop: 125, bulge: 12, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'radial', wave: 'sine', nWaves: 36,
    radAmp: 1.4, radOut: true, radLayers: 3, radShape: 'round', radV: 18, radFan: 80, meshSolid: 6, rampIn: 6, rampOut: 0, base: 'own', bottomH: 1.6, hole: 'bayonet', rim: 'flat', rimH: 4, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Abažur – pruge debljine', p: { H: 150, profileMode: 'simple', dBot: 140, dTop: 140, bulge: 10, section: 'circle', pattern: 'none', rampIn: 0, base: 'own', hole: 'bayonet',
    stripes: true, stripeW: 0.8, stripeA: 4, stripeB: 4, stripeV: 30, stripeSpiral: 0, stripeTrans: 0.5, stripeAlign: 'out', text: '', tex: 'none', doubleWall: false } },
  { name: 'Abažur – kos rub', p: { H: 160, profileMode: 'simple', dBot: 140, dTop: 130, bulge: 10, section: 'circle', pattern: 'waves', wave: 'sine', nWaves: 18, amp: 0.4, rampIn: 8, rim: 'wave', rampOut: 6,
    rimTop: 'slant', rimTopAmp: 20, rimTopAngle: 0, rimTopZone: 0, base: 'own', hole: 'bayonet', text: '', tex: 'none', doubleWall: false } },
  { name: 'Abažur – dvostruki zid, moare', p: { H: 150, profileMode: 'simple', dBot: 140, dTop: 140, bulge: 8, section: 'circle', pattern: 'waves', wave: 'sine', nWaves: 24, amp: 0.6, rampIn: 8,
    doubleWall: true, dwZone: 0, dwSpace: 3, dwPhase: 50, base: 'own', hole: 'bayonet', text: '', tex: 'none' } },
  { name: 'Abažur – talas sa maskom', p: { H: 150, profileMode: 'simple', dBot: 140, dTop: 135, bulge: 10, section: 'circle', pattern: 'waves', wave: 'sine', nWaves: 22, amp: 0.8, rampIn: 8,
    wave2On: true, wave2N: 7, wave2Mix: 35, maskOn: true, maskType: 'cells', maskScale: 28, maskSeed: 3, maskLow: 10, base: 'own', hole: 'bayonet', text: '', tex: 'none', doubleWall: false } },
  { name: 'Mreža – toranj za nadvišenje', p: { H: 60, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'mesh', wave: 'triangle', nWaves: 20,
    meshPitch: 2, meshNode: 0.35, meshStrand: 0.5, meshV: 12, meshSolid: 3, meshOver: 0.4, meshOverCal: true, drops: false, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Probni prsten – kovrdže', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'curls', curlW: 3, curlLen: 4, curlShift: 0, curlV: 25, meshSolid: 3, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Probni prsten – pruge sa ravnom osnovom', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'ribs', wave: 'sine', nWaves: 32, amp: 0.5, layer: 0.2, ribLayers: 14, ribGrow: 8, ribV: 12, meshSolid: 2, rampIn: 2, rampOut: 0, base: 'ring', rim: 'flat', rimH: 2, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Probni prsten – mreža sa kandžama', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'mesh', meshRow: 'claw', wave: 'triangle', nWaves: 18, meshPitch: 2, meshNode: 0.35, meshStrand: 0.5, meshV: 12, meshSolid: 3, drops: false, rampIn: 4, rampOut: 0, base: 'ring', rim: 'flat', rimH: 3, text: '', tex: 'none', doubleWall: false, waveCurveOn: false } },
  { name: 'Proba – zatvoren vrh (kupa)', p: { H: 25, profileMode: 'simple', dBot: 60, dTop: 60, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'waves', wave: 'sine', nWaves: 10, amp: 0.4, rampIn: 4, rampOut: 0, rim: 'wave', roofOn: true, roofIncline: 35, roofHole: 10, base: 'ring', text: '', tex: 'none', doubleWall: false } },
  { name: 'Proba – otvoren zid', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'waves', wave: 'sine', nWaves: 12, amp: 0.5, rampIn: 4, openWall: true, slotAngle: 90, slotWidth: 20, slotBlobs: true, slotBlobVol: 1.5, base: 'ring', text: '', tex: 'none', doubleWall: false } },
  { name: 'Proba – pun disk, talasast vrh', p: { H: 6, profileMode: 'simple', dBot: 60, dTop: 60, bulge: 0, section: 'circle', ribDepth: 0, fineDepth: 0, pattern: 'waves', wave: 'sine', nWaves: 8, amp: 0.4, layer: 0.2, solid: true, solidPerims: 2, solidInfill: 15, solidTop: 4, wavyFlat: 40, base: 'own', hole: 'none', bottomH: 1, text: '', tex: 'none', doubleWall: false } },
  { name: 'Test prsten 30 mm', p: { H: 30, profileMode: 'simple', dBot: 80, dTop: 80, bulge: 0, section: 'circle', pattern: 'waves', nWaves: 12, amp: 0.5, rampIn: 4, base: 'ring', text: '', tex: 'none', doubleWall: false } },
  { name: 'Abažur – dupli zid na spoju', p: { H: 160, profileMode: 'simple', dBot: 140, dTop: 140, bulge: 12, section: 'circle', pattern: 'waves', nWaves: 18, amp: 0.8, rampIn: 8, base: 'own', hole: 'bayonet', doubleWall: true, dwZone: 15 } },
  { name: 'LAMBA Opal – 6 nabora (proba)', p: { H: 145, profileMode: 'curve', profile: [[0, 130], [0.45, 210], [0.8, 196], [1, 168]], section: 'blend',
    secKeys: [[0, 0, 1, 0, 0], [0.55, 0, 1, 0, 0], [1, 3, 3, 0.06, 0]], secTwist: 0, ribN: 6, ribDepth: -4, ribShape: 'soft', ribTwist: 0,
    ribCurve: [[0, 0], [0.3, 0.35], [0.62, 1], [0.9, 0.45], [1, 0.25]], fineDepth: 0, waveCurveOn: false, pattern: 'waves', wave: 'sine', nWaves: 24, amp: 0.5, rampIn: 8, rampOut: 0,
    rim: 'flat', rimH: 8, base: 'own', hole: 'bayonet', joinStyle: 'reveal', joinGap: 1.5, text: '', tex: 'none', doubleWall: false } },
  { name: 'Probni prsten bajoneta', p: { H: 6, profileMode: 'simple', dBot: 76, dTop: 76, bulge: 0, section: 'circle', pattern: 'none', rampIn: 0, base: 'own', hole: 'bayonet', bottomH: 1.6, text: '', tex: 'none', doubleWall: false } },
];
// probni prsten: samo dno sa rupom/bajonetom i nizak zid; prečnik prati rupu
const ringParams = (p, c) => ({ H: 6, profileMode: 'simple', section: 'circle', dBot: Math.max(p.notchD, p.holeD) + 14, dTop: Math.max(p.notchD, p.holeD) + 14, bulge: 0,
  pattern: 'none', rampIn: 0, rampOut: 0, base: 'own', text: '', tex: 'none', doubleWall: false, sample: false, bayClear: c });

// Non-planar: gotovi načini (dugmad u sekciji „Non-planar"); menjaju samo šaru i njene opcije, oblik ostaje
const npCount = (q, mm) => Math.max(6, Math.min(120, Math.round((Math.PI * Math.max(q.dBot, q.dTop)) / mm)));
const NP_MODES = [
  { name: 'Kovrdže', p: () => ({ pattern: 'curls', openWall: false, roofOn: false, solid: false }) },
  { name: 'Pruge sa ravnom osnovom', p: (q) => ({ pattern: 'ribs', wave: 'sine', layer: 0.2, amp: 0.5, ribLayers: 14, ribGrow: 8, nWaves: npCount(q, 7.5), openWall: false, roofOn: false, solid: false }) },
  { name: 'Trake u ravni', p: (q) => ({ pattern: 'radial', nWaves: npCount(q, 12), wave: 'square', radLayers: 4, radShape: 'full', radOut: true, radShift: 50, radScalePat: 'all', radPlain: 0, solid: false }) },
  { name: 'Ljuske – dijamanti', p: (q) => ({ pattern: 'radial', nWaves: 4 * Math.max(2, Math.round(npCount(q, 10) / 4)), wave: 'sine', radLayers: 3, radShape: 'round', radOut: true, radShift: 50, radScalePat: 'diamonds', radScaleSize: 4, solid: false }) },
  { name: 'Mreža sa kandžama', p: (q) => ({ pattern: 'mesh', meshRow: 'claw', nWaves: npCount(q, 14), solid: false }) },
  { name: 'Zatvoren vrh', p: () => ({ roofOn: true, roofIncline: 35, openWall: false, solid: false }) },
  { name: 'Otvoren zid', p: () => ({ openWall: true, doubleWall: false, roofOn: false, solid: false }) },
];
function sanitize(src) {
  const o = {};
  for (const k of Object.keys(NP.DEFAULTS)) {
    const d = NP.DEFAULTS[k], v = src[k];
    if (Array.isArray(d)) o[k] = Array.isArray(v) ? v.map((r) => (Array.isArray(r) ? r.slice() : r)) : d.map((r) => r.slice());
    else o[k] = v !== undefined && typeof v === typeof d ? v : d;
  }
  return o;
}
const oldP = store.get(LS_P) ? null : store.get(LS_P2);
if (oldP) for (const k of MACHINE.concat(COOL)) if (k !== 'clearance' && k !== 'clearMeasured' && k !== 'ductH') delete oldP[k];
let P = sanitize(Object.assign({}, NP.DEFAULTS, PRESETS[0].p, store.get(LS_P) || oldP || {}));
P.sample = false;
let G = null, A = null, HC = null, CH = [], TPL = null, REVIEW = null;
// LAMBA studio: postolje (STL), poređenje sa drugom verzijom, probna ispravka, projekat
let BASE = null, DIFF = null, TRIAL = null, PROJ = null;
const RAW = { stl: null, tex: null };
const ASSETS = {};
const fromTpl = new Set(), fromRoll = new Set();
const hist = [], fut = [];
let colorMode = 'height';

/* ---------- šema kontrola ---------- */
const simpleShape = (p) => p.profileMode === 'simple' && p.section !== 'stl';
const waveOn = (p) => p.pattern !== 'none' && p.pattern !== 'noise';
const meshOn = (p) => p.pattern === 'mesh';
const radOn = (p) => p.pattern === 'radial', blobOn = (p) => p.pattern === 'blobs', curlOn = (p) => p.pattern === 'curls', ribsOn = (p) => p.pattern === 'ribs';
const openOn = (p) => meshOn(p) || radOn(p) || blobOn(p) || curlOn(p) || ribsOn(p);
// Non-planar sekcija: pun zid (bez otvorenih šara i uzorka), maska i za tkanje radijalne mreže
const wallOn = (p) => !openOn(p) && !p.sample && !(p.solid && p.base === 'own');
const maskUse = (p) => (zWave(p) && p.maskOn) || (radOn(p) && p.radWeaveMask);
const roofOn = (p) => wallOn(p) && p.roofOn, slotOn = (p) => wallOn(p) && !p.doubleWall && p.openWall, solidOn = (p) => p.base === 'own' && p.solid && !p.sample;
const mask2K = (...t) => (p) => zWave(p) && p.maskOn && t.includes(p.mask2Type);
const blobMove = (p) => blobOn(p) && ['zigzag', 'wave', 'diamonds', 'drops'].includes(p.blobPattern);
// drugi talas i maska rade uz šare koje pomeraju zid po Z
const zWave = (p) => !openOn(p) && p.pattern !== 'none' && p.pattern !== 'calib';
const zWave2 = (p) => zWave(p) && p.pattern !== 'noise';
// oblik gornje ivice važi za pun zid (otvoreni načini imaju svoj rub), a slika se učitava i za masku talasa
const rimTopOn = (p) => !p.sample && !openOn(p);
const texImg = (p) => p.tex === 'image' || (zWave(p) && p.maskOn && p.maskType === 'image');
const maskK = (...t) => (p) => maskUse(p) && t.includes(p.maskType);
const stripeOn = (p) => p.stripes && !p.doubleWall && !openOn(p);
const own = (p) => p.base === 'own';
const fanA = (p) => p.fanAuto, slowA = (p) => p.slowOn;
// šare: vrednost, kratak naziv na kartici, pun naziv, opis u jednoj rečenici
const PATTERNS = [
  ['waves', 'Talasi', 'Paralelni talasi', 'Uspravne pruge svetla: svaki sloj ima isti talas.'],
  ['twist', 'Twist', 'Twist (dijagonalno)', 'Talas se pomera po visini, pa pruge idu ukoso.'],
  ['herringbone', 'Riblja kost', 'Riblja kost', 'Dijagonale koje menjaju smer na svakoj traci.'],
  ['lattice', 'Dijamanti', 'Mreža (dijamanti)', 'Dve dijagonale jedna preko druge.'],
  ['noise', 'Šum', 'Organski šum', 'Nepravilne mrlje, bez ponavljanja.'],
  ['bands', 'Trake', 'Trake', 'Talas raste i nestaje po visini.'],
  ['mesh', 'Mreža', 'Otvorena mreža', 'Zid sa okcima: redovi se dodiruju samo u čvorovima.'],
  ['radial', 'Ljuske', 'Radijalna mreža i ljuske', 'Slojevi su ravni, a linija ide napolje i unutra.'],
  ['blobs', 'Kapi', 'Kapi u stubovima', 'Stubovi od kapi povezani tankim nitima.'],
  ['curls', 'Kovrdže', 'Kovrdže (u ravni sloja)', 'Linija pravi petlje u ravni sloja.'],
  ['ribs', 'Pruge', 'Pruge sa ravnom osnovom', 'Ravne pruge sa talasom na vrhu i otvorima između.'],
  ['calib', 'Kalibracija', 'Kalibracija amplitude', 'Probne trake sve veće amplitude, za meru glave.'],
  ['none', 'Bez šare', 'Bez šare', 'Gladak zid, kao obična vaza.'],
];
function patIcon(v) {
  const L = [], add = (d) => L.push(`<path d="${d}"/>`), xs = [8, 16, 24, 32, 40];
  const wave = (y, a, ph) => { let d = `M4 ${y}`; for (let i = 0; i < 4; i++) d += ` q5 ${(i + ph) % 2 ? a : -a} 10 0`; return d; };
  if (v === 'waves') xs.forEach((x) => add(`M${x} 5V31`));
  else if (v === 'twist') [-2, 7, 16, 25, 34].forEach((x) => add(`M${x} 31L${x + 14} 5`));
  else if (v === 'herringbone') xs.forEach((x) => add(`M${x - 3} 5l6 9l-6 9l6 9`));
  else if (v === 'lattice') { [-8, 8, 24].forEach((x) => { add(`M${x} 31L${x + 30} 5`); add(`M${x + 32} 31L${x + 2} 5`); }); }
  else if (v === 'noise') L.push('<ellipse cx="15" cy="12" rx="8" ry="5" transform="rotate(-18 15 12)"/><ellipse cx="33" cy="22" rx="9" ry="6" transform="rotate(14 33 22)"/><ellipse cx="14" cy="27" rx="5" ry="3"/>');
  else if (v === 'bands') [5, 21].forEach((y) => xs.forEach((x) => add(`M${x} ${y}v10`)));
  else if (v === 'mesh') [9, 17, 25].forEach((y, i) => add(wave(y, 8, i)));
  else if (v === 'radial') [8, 17, 26].forEach((y, i) => { let d = `M${i % 2 ? -2 : 4} ${y}`; for (let q = 0; q < 5; q++) d += ' q6 10 12 0'; add(d); });
  else if (v === 'blobs') { [10, 19, 28, 37].forEach((x) => [9, 18, 27].forEach((y) => L.push(`<circle cx="${x}" cy="${y}" r="2.6" fill="currentColor" stroke="none"/>`))); [9, 18, 27].forEach((y) => add(`M10 ${y}H37`)); }
  else if (v === 'curls') [14, 28].forEach((y) => { let d = `M3 ${y}`; for (let q = 0; q < 4; q++) d += ' c7 0 9 -10 5 -10 s-3 10 5 10'; add(d); });
  else if (v === 'ribs') [31, 17].forEach((y) => { add(`M4 ${y}H44`); add(`M4 ${y - 5}H44`); add(wave(y - 9, 9, 0)); });
  else if (v === 'calib') { add(wave(9, 2, 0)); add(wave(19, 6, 0)); add(wave(30, 11, 0)); }
  else [8, 15, 22, 29].forEach((y) => add(`M5 ${y}H43`));
  return `<svg viewBox="0 0 48 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${L.join('')}</svg>`;
}
// prečice ka grupama u sekciji „Non-planar": iz šare i iz zida
const NP_JUMP = { curls: ['np-curl', 'Širina, korak i pomeraj kovrdža'], ribs: ['np-ribs', 'Slojevi pruge i rast talasa'], radial: ['np-rad', 'Tkanje, raspored ljuski i uvrtanje'], mesh: ['np-claw', 'Red sa kandžama'],
  blobs: ['np-blob', 'Ubrzanje skoka'], waves: ['np-zone', 'Spore zone na vrhu i u dolini'], twist: ['np-zone', 'Spore zone na vrhu i u dolini'], herringbone: ['np-zone', 'Spore zone na vrhu i u dolini'], lattice: ['np-zone', 'Spore zone na vrhu i u dolini'] };
const SCHEMA = [
  { sec: 'Oblik', ws: 'oblik', open: true, items: [
    { g: 'profil', t: 'Profil' },
    { k: 'profileMode', l: 'Profil', type: 'seg', opts: [['simple', 'Jednostavan'], ['curve', 'Kriva']], show: (p) => p.section !== 'stl' },
    { k: 'H', l: 'Visina', min: 10, max: 250, step: 1, u: 'mm' },
    { k: 'dBot', l: 'Prečnik dole', min: 20, max: 246, step: 0.5, u: 'mm', show: simpleShape },
    { k: 'dTop', l: 'Prečnik gore', min: 10, max: 246, step: 0.5, u: 'mm', show: simpleShape },
    { k: 'bulge', l: 'Ispupčenje', min: -40, max: 40, step: 0.5, u: 'mm', show: simpleShape },
    { type: 'custom', id: 'profileEditor', show: (p) => p.profileMode === 'curve' && p.section !== 'stl' },
    { g: 'presek', t: 'Presek' },
    { k: 'section', l: 'Presek', type: 'seg', opts: [['circle', 'Krug'], ['polygon', 'Poligon'], ['flower', 'Cvet'], ['blend', 'Po visini'], ['stl', 'STL']] },
    { type: 'custom', id: 'secKeys', show: (p) => p.section === 'blend' },
    { type: 'custom', id: 'stlLoad', show: (p) => p.section === 'stl' },
    { k: 'stlScale', l: 'Razmera STL-a', min: 0.2, max: 4, step: 0.005, u: '×', show: (p) => p.section === 'stl' },
    { k: 'stlMode', l: 'Iz STL-a uzmi', type: 'seg', opts: [['radial', 'Najdalju tačku'], ['contour', 'Pravi obris']], show: (p) => p.section === 'stl' },
    { k: 'sides', l: 'Broj strana', min: 3, max: 12, step: 1, u: '', show: (p) => p.section === 'polygon' },
    { k: 'round', l: 'Zaobljenje', min: 0, max: 1, step: 0.05, u: '', show: (p) => p.section === 'polygon' },
    { k: 'lobes', l: 'Latice', min: 3, max: 24, step: 1, u: '', show: (p) => p.section === 'flower' },
    { k: 'lobeDepth', l: 'Dubina latica', min: 0, max: 0.25, step: 0.005, u: '', show: (p) => p.section === 'flower' },
    { k: 'secTwist', adv: 1, l: 'Uvrtanje preseka', min: -1.5, max: 1.5, step: 0.05, u: '°/mm', show: (p) => ['polygon', 'flower', 'blend'].includes(p.section) },
  ] },
  { sec: 'Rebra i dubina po visini', ws: 'oblik', help: 'Rebra su radijalni reljef: menjaju sam oblik zida (presek, dno i 3MF). Talas po Z je odvojen: pomera putanju gore-dole, a oblik ostaje isti.', items: [
    { k: 'ribDepth', l: 'Velika rebra, dubina (− nabor)', min: -12, max: 12, step: 0.1, u: 'mm' },
    { k: 'ribN', l: 'Broj velikih rebara', min: 1, max: 36, step: 1, u: '', show: (p) => p.ribDepth !== 0 },
    { k: 'ribShape', l: 'Oblik velikih', type: 'seg', opts: [['soft', 'Meko'], ['sharp', 'Oštar žleb'], ['tri', 'Trougao']], show: (p) => p.ribDepth !== 0 },
    { k: 'fineDepth', l: 'Fina rebra, dubina', min: -2, max: 2, step: 0.05, u: 'mm' },
    { k: 'fineN', l: 'Broj finih rebara', min: 12, max: 240, step: 1, u: '', show: (p) => p.fineDepth !== 0 },
    { k: 'fineShape', l: 'Oblik finih', type: 'seg', opts: [['soft', 'Meko'], ['sharp', 'Oštar žleb'], ['tri', 'Trougao']], show: (p) => p.fineDepth !== 0 },
    { k: 'ribTwist', adv: 1, l: 'Uvrtanje rebara', min: -3, max: 3, step: 0.05, u: '°/mm', show: (p) => p.ribDepth !== 0 || p.fineDepth !== 0 },
    { type: 'custom', id: 'depthCurves' },
  ] },
  { sec: 'Šara', ws: 'sara', open: true, items: [
    { k: 'pattern', l: 'Šara', type: 'cards', opts: PATTERNS.filter((q) => q[0] !== 'calib').map((q) => [q[0], q[1], q[2]]), extra: [['calib', 'Kalibracija amplitude (probne trake)']] },
    { k: 'wave', l: 'Oblik talasa', type: 'select', opts: [['sine', 'Sinus'], ['triangle', 'Trougao'], ['trapezoid', 'Trapez'], ['saw', 'Testera'], ['square', 'Kvadrat'], ['asym', 'Asimetričan']], show: (p) => waveOn(p) && !blobOn(p) && !curlOn(p) && !(meshOn(p) && p.meshRow === 'claw') },
    { k: 'nWaves', l: 'Talasa po krugu', min: 2, max: 120, step: 1, u: '', show: (p) => waveOn(p) && !blobOn(p) && !curlOn(p) },
    { k: 'amp', l: 'Amplituda', min: 0, max: 3, step: 0.05, u: 'mm', show: (p) => p.pattern !== 'none' && p.pattern !== 'calib' && (!openOn(p) || ribsOn(p)) },
    { k: 'twist', l: 'Pomeraj talasa', min: 0, max: 3, step: 0.05, u: '°/mm', show: (p) => ['twist', 'herringbone', 'lattice'].includes(p.pattern) },
    { k: 'bandH', l: 'Visina trake', min: 3, max: 80, step: 1, u: 'mm', show: (p) => ['herringbone', 'bands', 'calib'].includes(p.pattern) },
    { k: 'noiseScale', l: 'Veličina mrlja', min: 8, max: 120, step: 1, u: 'mm', show: (p) => p.pattern === 'noise' },
    { k: 'noiseDetail', l: 'Detalji', min: 1, max: 6, step: 1, u: '', show: (p) => p.pattern === 'noise' },
    { k: 'noiseSeed', l: 'Varijanta', min: 1, max: 99, step: 1, u: '', show: (p) => p.pattern === 'noise' },
    { k: 'calibBands', l: 'Broj traka', min: 2, max: 10, step: 1, u: '', show: (p) => p.pattern === 'calib' },
    { k: 'calibStart', l: 'Prva amplituda', min: 0.05, max: 1.5, step: 0.05, u: 'mm', show: (p) => p.pattern === 'calib' },
    { k: 'calibStep', l: 'Korak amplitude', min: 0.05, max: 1, step: 0.05, u: 'mm', show: (p) => p.pattern === 'calib' },
    { type: 'custom', id: 'calibTable', show: (p) => p.pattern === 'calib' },
    { k: 'rampIn', l: 'Ulaz talasa', min: 0, max: 30, step: 0.5, u: 'mm', show: (p) => p.pattern !== 'none' && !blobOn(p) },
    { k: 'meshSolid', adv: 1, l: 'Pun zid pri dnu', min: 0, max: 30, step: 0.5, u: 'mm', show: openOn },
    { type: 'custom', id: 'npJump', show: (p) => !!NP_JUMP[p.pattern] },
    { g: 'mreza', t: 'Otvorena mreža' },
    { k: 'meshPitch', l: 'Visina reda', min: 0.6, max: 6, step: 0.1, u: 'mm', show: meshOn },
    { k: 'meshNode', l: 'Dodir u čvoru', min: 0.1, max: 1.2, step: 0.05, u: 'mm', show: meshOn },
    { k: 'meshStrand', adv: 1, l: 'Debljina niti', min: 0.3, max: 1.2, step: 0.05, u: 'mm', show: meshOn },
    { k: 'meshV', l: 'Brzina niti', min: 3, max: 60, step: 1, u: 'mm/s', show: meshOn },
    { k: 'meshLayers', adv: 1, l: 'Slojeva u redu', min: 1, max: 6, step: 1, u: '', show: meshOn },
    { k: 'drops', l: 'Kapi u čvorovima', type: 'check', show: meshOn },
    { k: 'dropVol', l: 'Veličina kapi', min: 0.2, max: 6, step: 0.1, u: 'mm³', show: (p) => meshOn(p) && p.drops },
    { k: 'dropThin', adv: 1, l: 'Nit između kapi', min: 20, max: 100, step: 5, u: '%', show: (p) => meshOn(p) && p.drops },
    { k: 'meshFan', adv: 1, l: 'Ventilator za mrežu', min: 0, max: 100, step: 5, u: '%', show: meshOn },
    { k: 'meshSlow', adv: 1, l: 'Spora zona oko čvorova i vrhova', min: 0, max: 60, step: 5, u: '%', show: meshOn },
    { k: 'meshNodeV', adv: 1, l: 'Brzina u sporoj zoni', min: 1, max: 30, step: 0.5, u: 'mm/s', show: (p) => meshOn(p) && p.meshSlow > 0 },
    { k: 'meshNodeFlow', adv: 1, l: 'Materijal u čvoru', min: 50, max: 250, step: 5, u: '%', show: meshOn },
    { k: 'meshOver', adv: 1, l: 'Nadvišenje vrha', min: 0, max: 2, step: 0.05, u: 'mm', show: meshOn },
    { k: 'meshOverCal', adv: 1, l: 'Toranj: nadvišenje u 4 dela (0, ⅓, ⅔, puno)', type: 'check', show: (p) => meshOn(p) && p.meshOver > 0 },
    { g: 'radijalna', t: 'Radijalna mreža i ljuske' },
    { k: 'radAmp', l: 'Pomeraj napolje i unutra', min: 0, max: 5, step: 0.05, u: 'mm', show: radOn },
    { k: 'radOut', l: 'Samo napolje (unutra ravno)', type: 'check', show: radOn },
    { k: 'radLayers', l: 'Slojeva u ljusci', min: 1, max: 8, step: 1, u: '', show: radOn },
    { k: 'radShape', l: 'Ljuska', type: 'seg', opts: [['full', 'Ravna'], ['round', 'Zaobljena']], show: (p) => radOn(p) && p.radLayers > 1 },
    { k: 'radV', adv: 1, l: 'Brzina', min: 3, max: 80, step: 1, u: 'mm/s', show: radOn },
    { k: 'radFan', adv: 1, l: 'Ventilator', min: 0, max: 100, step: 5, u: '%', show: radOn },
    { g: 'kapi', t: 'Kapi u stubovima' },
    { k: 'blobPattern', l: 'Raspored stubova', type: 'select', opts: [['straight', 'Pravo'], ['lean', 'Nagnuto'], ['zigzag', 'Cik-cak'], ['wave', 'Talasasto'], ['diamonds', 'Dijamanti'], ['drops', 'Kapljice']], show: blobOn },
    { k: 'blobSpacing', l: 'Razmak stubova', min: 1.5, max: 15, step: 0.1, u: 'mm', show: blobOn },
    { k: 'blobH', l: 'Uspon po kapi', min: 0.3, max: 3, step: 0.05, u: 'mm', show: blobOn },
    { k: 'blobAmp', l: 'Pomeraj stubova', min: 0, max: 12, step: 0.1, u: 'mm', show: blobMove },
    { k: 'blobPeriod', l: 'Period po visini', min: 4, max: 80, step: 1, u: 'mm', show: blobMove },
    { k: 'blobDrift', l: 'Nagib po kapi', min: -2, max: 2, step: 0.05, u: 'mm', show: (p) => blobOn(p) && p.blobPattern === 'lean' },
    { k: 'blobTime', adv: 1, l: 'Trajanje kapi', min: 0.1, max: 4, step: 0.05, u: 's', show: blobOn },
    { k: 'blobFlow', adv: 1, l: 'Protok', min: 0.5, max: 20, step: 0.1, u: 'mm³/s', show: blobOn },
    { k: 'blobRise', adv: 1, l: 'Dizna se diže tokom kapi', min: 0, max: 2, step: 0.05, u: 'mm', show: blobOn },
    { k: 'blobTop', adv: 1, l: 'Linije na vrhu', min: 0, max: 8, step: 1, u: '', show: blobOn },
    { k: 'blobHopV', adv: 1, l: 'Brzina skoka', min: 20, max: 400, step: 5, u: 'mm/s', show: blobOn },
    { k: 'blobFan', adv: 1, l: 'Ventilator', min: 0, max: 100, step: 5, u: '%', show: blobOn },
  ] },
  { sec: 'Drugi talas i maska', ws: 'sara', help: 'Drugi talas meša još jedan broj talasa po krugu. Maska određuje gde je talas pun, a gde slabiji: šum, ćelije, pruge, prelaz po visini, svetla tačka ili slika iz „Tekstura".', items: [
    { g: 'drugi', t: 'Drugi talas' },
    { k: 'wave2On', l: 'Drugi talas', type: 'check', show: zWave2 },
    { k: 'wave2N', l: 'Talasa po krugu, drugi', min: 1, max: 60, step: 1, u: '', show: (p) => zWave2(p) && p.wave2On },
    { k: 'wave2Mix', l: 'Udeo drugog talasa', min: 0, max: 100, step: 5, u: '%', show: (p) => zWave2(p) && p.wave2On },
    { g: 'maska', t: 'Maska talasa' },
    { k: 'maskOn', l: 'Maska talasa', type: 'check', show: zWave },
    { k: 'maskType', l: 'Maska', type: 'select', opts: [['noise', 'Šum'], ['cells', 'Ćelije'], ['stripes', 'Pruge'], ['gradient', 'Prelaz po visini'], ['spot', 'Svetla tačka'], ['image', 'Slika (iz Teksture)']], show: maskUse },
    { k: 'maskScale', l: 'Veličina', min: 4, max: 120, step: 1, u: 'mm', show: maskK('noise', 'cells') },
    { k: 'maskSeed', l: 'Varijanta', min: 1, max: 99, step: 1, u: '', show: maskK('noise', 'cells') },
    { k: 'maskCount', l: 'Broj pruga', min: 1, max: 40, step: 1, u: '', show: maskK('stripes') },
    { k: 'maskAngle', l: 'Ugao', min: -180, max: 180, step: 1, u: '°', show: maskK('stripes', 'spot') },
    { k: 'maskZ', l: 'Visina tačke', min: 0, max: 250, step: 1, u: 'mm', show: maskK('spot') },
    { k: 'maskR', l: 'Poluprečnik tačke', min: 3, max: 150, step: 1, u: 'mm', show: maskK('spot') },
    { k: 'maskLow', adv: 1, l: 'Najslabiji talas', min: 0, max: 95, step: 5, u: '%', show: (p) => zWave(p) && p.maskOn },
    { k: 'maskInvert', adv: 1, l: 'Obrni masku', type: 'check', show: maskUse },
  ] },
  { sec: 'Non-planar', ws: 'sara', help: 'Dodatni načini i opcije, sve isključeno dok ne uključiš. Grupe se prikazuju prema izabranoj šari. Nije probano na štampaču: prvo odštampaj mali test.', items: [
    { type: 'custom', id: 'npModes' },
    { g: 'np-rad', t: 'Radijalna mreža: tkanje i raspored', fold: 1, auto: radOn },
    { k: 'radShift', l: 'Pomeraj reda (tkanje)', min: 0, max: 100, step: 5, u: '%', show: radOn },
    { k: 'radScalePat', l: 'Raspored ljuski', type: 'select', opts: [['all', 'Sve ćelije'], ['diag', 'Dijagonale'], ['zigzag', 'Cik-cak'], ['diamonds', 'Dijamanti']], show: radOn },
    { k: 'radScaleSize', l: 'Veličina rasporeda', min: 2, max: 12, step: 1, u: 'ćelija', show: (p) => radOn(p) && p.radScalePat !== 'all' },
    { k: 'radScaleInv', l: 'Obrni raspored', type: 'check', show: (p) => radOn(p) && p.radScalePat !== 'all' },
    { k: 'radPlain', l: 'Ravni krugovi između redova', min: 0, max: 10, step: 1, u: '', show: radOn },
    { k: 'radSink', adv: 1, l: 'Dolina uvučena u zid', min: 0, max: 3, step: 0.1, u: 'mm', show: radOn },
    { k: 'radTwist', adv: 1, l: 'Uvrtanje ćelija', min: -45, max: 45, step: 1, u: '°', show: radOn },
    { k: 'radTwistMode', adv: 1, l: 'Uvrtanje', type: 'seg', opts: [['straight', 'Pravo'], ['zigzag', 'Cik-cak']], show: (p) => radOn(p) && p.radTwist !== 0 },
    { k: 'radTwistH', adv: 1, l: 'Visina cik-caka', min: 2, max: 80, step: 1, u: 'mm', show: (p) => radOn(p) && p.radTwist !== 0 && p.radTwistMode === 'zigzag' },
    { k: 'radWeaveMask', l: 'Tkanje po maski', type: 'check', show: radOn },
    { k: 'radBulge', adv: 1, l: 'Ispupčenje reda', min: -80, max: 200, step: 5, u: '%', show: (p) => radOn(p) && p.radLayers > 1 },
    { k: 'radRandom', adv: 1, l: 'Nasumičan pomeraj redova', min: 0, max: 100, step: 5, u: '%', show: radOn },
    { k: 'radFlow', adv: 1, l: 'Lutanje šare', min: 0, max: 6, step: 0.1, u: 'mm', show: radOn },
    { k: 'radFlowSize', adv: 1, l: 'Veličina lutanja', min: 5, max: 120, step: 1, u: 'mm', show: (p) => radOn(p) && p.radFlow > 0 },
    { k: 'radSeed', adv: 1, l: 'Varijanta', min: 1, max: 99, step: 1, u: '', show: (p) => radOn(p) && (p.radRandom > 0 || p.radFlow > 0) },
    { g: 'np-curl', t: 'Kovrdže', fold: 1, auto: curlOn },
    { k: 'curlW', l: 'Širina kovrdže', min: 0.6, max: 12, step: 0.1, u: 'mm', show: curlOn },
    { k: 'curlLen', l: 'Korak kovrdža', min: 0.8, max: 20, step: 0.1, u: 'mm', show: curlOn },
    { k: 'curlShift', l: 'Pomeraj po sloju', min: 0, max: 100, step: 5, u: '%', show: curlOn },
    { k: 'curlIn', l: 'Kovrdže ka unutra', type: 'check', show: curlOn },
    { k: 'curlV', adv: 1, l: 'Brzina', min: 3, max: 120, step: 1, u: 'mm/s', show: curlOn },
    { k: 'curlFan', adv: 1, l: 'Ventilator', min: 0, max: 100, step: 5, u: '%', show: curlOn },
    { g: 'np-ribs', t: 'Pruge sa ravnom osnovom', fold: 1, auto: ribsOn },
    { k: 'ribLayers', l: 'Slojeva u pruzi', min: 3, max: 60, step: 1, u: '', show: ribsOn },
    { k: 'ribGrow', l: 'Slojeva rasta talasa', min: 1, max: 30, step: 1, u: '', show: ribsOn },
    { k: 'ribV', l: 'Brzina mosta i rasta', min: 3, max: 80, step: 1, u: 'mm/s', show: ribsOn },
    { k: 'ribFan', adv: 1, l: 'Ventilator', min: 0, max: 100, step: 5, u: '%', show: ribsOn },
    { g: 'np-claw', t: 'Mreža: kandže', fold: 1, on: (p) => p.meshRow === 'claw', auto: (p) => p.meshRow === 'claw' },
    { k: 'meshRow', l: 'Oblik reda mreže', type: 'seg', opts: [['wave', 'Talas'], ['claw', 'Kandže']], show: meshOn },
    { k: 'clawFoot', l: 'Stopalo na čvoru', min: 0, max: 45, step: 1, u: '%', show: (p) => meshOn(p) && p.meshRow === 'claw' },
    { k: 'clawTop', l: 'Plato na vrhu', min: 0, max: 45, step: 1, u: '%', show: (p) => meshOn(p) && p.meshRow === 'claw' },
    { k: 'clawSkew', l: 'Zakrivljenost luka', min: 0, max: 100, step: 5, u: '%', show: (p) => meshOn(p) && p.meshRow === 'claw' },
    { k: 'clawArcFlow', adv: 1, l: 'Materijal na luku', min: 30, max: 300, step: 5, u: '%', show: (p) => meshOn(p) && p.meshRow === 'claw' },
    { k: 'clawDropFlow', adv: 1, l: 'Materijal na silasku', min: 30, max: 300, step: 5, u: '%', show: (p) => meshOn(p) && p.meshRow === 'claw' },
    { g: 'np-blob', t: 'Kapi: ubrzanje skoka', fold: 1, on: (p) => p.blobAccel > 0 },
    { k: 'blobAccel', l: 'Ubrzanje skoka (0 = kao zid)', min: 0, max: 20000, step: 100, u: 'mm/s²', show: blobOn },
    { g: 'np-zone', t: 'Talas: spore zone', fold: 1, on: (p) => p.wavePeakZone > 0 || p.waveValleyZone > 0 },
    { k: 'wavePeakZone', l: 'Spora zona na vrhu talasa', min: 0, max: 60, step: 5, u: '%', show: (p) => ['waves', 'twist', 'herringbone', 'lattice'].includes(p.pattern) },
    { k: 'wavePeakV', l: 'Brzina na vrhu', min: 2, max: 150, step: 1, u: 'mm/s', show: (p) => ['waves', 'twist', 'herringbone', 'lattice'].includes(p.pattern) && p.wavePeakZone > 0 },
    { k: 'waveValleyZone', l: 'Spora zona u dolini talasa', min: 0, max: 60, step: 5, u: '%', show: (p) => ['waves', 'twist', 'herringbone', 'lattice'].includes(p.pattern) },
    { k: 'waveValleyV', l: 'Brzina u dolini', min: 2, max: 150, step: 1, u: 'mm/s', show: (p) => ['waves', 'twist', 'herringbone', 'lattice'].includes(p.pattern) && p.waveValleyZone > 0 },
    { g: 'np-mask', t: 'Maska: debljina linije i drugi sloj', fold: 1, on: (p) => p.maskLine > 0 || p.mask2Type !== 'off' },
    { k: 'maskAmp', l: 'Maska menja visinu talasa', type: 'check', show: (p) => zWave(p) && p.maskOn },
    { k: 'maskLine', l: 'Maska menja debljinu linije', min: 0, max: 60, step: 5, u: '%', show: (p) => zWave(p) && p.maskOn && !p.doubleWall },
    { k: 'mask2Type', l: 'Drugi sloj maske', type: 'select', opts: [['off', 'Bez'], ['noise', 'Šum'], ['cells', 'Ćelije'], ['stripes', 'Pruge'], ['gradient', 'Prelaz po visini']], show: (p) => zWave(p) && p.maskOn },
    { k: 'mask2Blend', l: 'Mešanje slojeva', type: 'select', opts: [['mul', 'Množenje'], ['add', 'Sabiranje'], ['sub', 'Oduzimanje'], ['max', 'Svetlije'], ['min', 'Tamnije'], ['mix', 'Prosek']], show: (p) => zWave(p) && p.maskOn && p.mask2Type !== 'off' },
    { k: 'mask2Op', adv: 1, l: 'Udeo drugog sloja', min: 0, max: 100, step: 5, u: '%', show: (p) => zWave(p) && p.maskOn && p.mask2Type !== 'off' },
    { k: 'mask2Scale', adv: 1, l: 'Veličina, drugi sloj', min: 4, max: 120, step: 1, u: 'mm', show: mask2K('noise', 'cells') },
    { k: 'mask2Seed', adv: 1, l: 'Varijanta, drugi sloj', min: 1, max: 99, step: 1, u: '', show: mask2K('noise', 'cells') },
    { k: 'mask2Count', adv: 1, l: 'Broj pruga, drugi sloj', min: 1, max: 40, step: 1, u: '', show: mask2K('stripes') },
    { k: 'mask2Angle', adv: 1, l: 'Ugao, drugi sloj', min: -180, max: 180, step: 1, u: '°', show: mask2K('stripes') },
    { g: 'np-seam', t: 'Šav i početak', fold: 1, on: (p) => p.purgeStart || p.seamAngle > 0 },
    { k: 'seamAngle', l: 'Ugao šava', min: 0, max: 355, step: 5, u: '°', show: (p) => !p.purgeStart && !slotOn(p) && !solidOn(p) },
    { k: 'purgeStart', l: 'Start od linije za čišćenje', type: 'check', show: (p) => !slotOn(p) },
    { g: 'np-roof', t: 'Zatvoren vrh', fold: 1, on: (p) => p.roofOn, auto: (p) => p.roofOn },
    { k: 'roofOn', l: 'Zatvoren vrh (krov)', type: 'check', show: wallOn },
    { k: 'roofIncline', l: 'Nagib krova', min: 0, max: 75, step: 1, u: '°', show: roofOn },
    { k: 'roofHole', l: 'Otvor u sredini', min: 0, max: 120, step: 1, u: 'mm', show: roofOn },
    { k: 'roofSpacing', adv: 1, l: 'Razmak linija krova', min: 40, max: 100, step: 5, u: '%', show: roofOn },
    { k: 'roofV', adv: 1, l: 'Brzina krova', min: 3, max: 120, step: 1, u: 'mm/s', show: roofOn },
    { k: 'roofMinV', adv: 1, l: 'Brzina u sredini', min: 1, max: 60, step: 1, u: 'mm/s', show: roofOn },
    { k: 'roofFlow', adv: 1, l: 'Materijal na krovu', min: 50, max: 200, step: 5, u: '%', show: roofOn },
    { k: 'roofFan', adv: 1, l: 'Ventilator na krovu', min: 0, max: 100, step: 5, u: '%', show: roofOn },
    { k: 'roofShoulder', adv: 1, l: 'Rame: krugova prelaza', min: 0, max: 30, step: 1, u: '', show: roofOn },
    { k: 'roofStitch', adv: 1, l: 'Šavovi: zalazak u prethodni krug', min: 0, max: 1.5, step: 0.05, u: 'mm', show: roofOn },
    { k: 'roofStitchN', adv: 1, l: 'Šavova po krugu', min: 3, max: 120, step: 1, u: '', show: (p) => roofOn(p) && p.roofStitch > 0 },
    { g: 'np-ovh', t: 'Prepust i talasasto dno', fold: 1, on: (p) => p.ovhFlat || p.wavyBase },
    { k: 'ovhFlat', l: 'Rame na prepustu', type: 'check', show: wallOn },
    { k: 'wavyBase', l: 'Talasasto dno', type: 'check', show: (p) => wallOn(p) && own(p) && zWave(p) },
    { k: 'wavyFlat', l: 'Ravna sredina dna', min: 0, max: 95, step: 5, u: '%', show: (p) => own(p) && !p.sample && ((wallOn(p) && zWave(p) && p.wavyBase) || solidOn(p)) },
    { g: 'np-dw', t: 'Dupli zid: različiti zidovi', fold: 1, on: (p) => p.dwOuter !== 'same' },
    { k: 'dwOuter', l: 'Zidovi duplog zida', type: 'select', opts: [['same', 'Isti'], ['radial', 'Spoljni sa šarom u ravni'], ['plain', 'Spoljni ravan, talas unutra'], ['inplain', 'Unutrašnji ravan, talas spolja']], show: (p) => wallOn(p) && p.doubleWall },
    { g: 'np-slot', t: 'Otvoren zid', fold: 1, on: (p) => p.openWall, auto: (p) => p.openWall },
    { k: 'openWall', l: 'Otvoren zid (prorez)', type: 'check', show: (p) => wallOn(p) && !p.doubleWall },
    { k: 'slotAngle', l: 'Ugao proreza', min: 0, max: 355, step: 5, u: '°', show: slotOn },
    { k: 'slotWidth', l: 'Širina proreza', min: 1, max: 200, step: 1, u: 'mm', show: slotOn },
    { k: 'slotBlobs', l: 'Kapi na ivicama proreza', type: 'check', show: slotOn },
    { k: 'slotBlobVol', adv: 1, l: 'Veličina kapi na ivici', min: 0.2, max: 10, step: 0.1, u: 'mm³', show: (p) => slotOn(p) && p.slotBlobs },
    { g: 'np-solid', t: 'Pun predmet', fold: 1, on: (p) => p.solid, auto: (p) => p.solid },
    { k: 'solid', l: 'Pun predmet (ispuna i perimetri)', type: 'check', show: (p) => own(p) && !p.sample },
    { k: 'solidPerims', l: 'Perimetara', min: 1, max: 8, step: 1, u: '', show: solidOn },
    { k: 'solidInfill', l: 'Ispuna', min: 3, max: 100, step: 1, u: '%', show: solidOn },
    { k: 'solidTop', l: 'Punih kora na vrhu', min: 0, max: 12, step: 1, u: '', show: solidOn },
    { k: 'solidV', adv: 1, l: 'Brzina perimetra', min: 5, max: 300, step: 5, u: 'mm/s', show: solidOn },
    { k: 'solidSkinV', adv: 1, l: 'Brzina kora', min: 5, max: 200, step: 5, u: 'mm/s', show: solidOn },
  ] },
  { sec: 'Pruge debljine', ws: 'sara', help: 'Naizmenično uža i šira linija u trakama slojeva (ili u spiralnim trakama). U providnom filamentu šira linija je tamnija pri svetlu, pa se vide pruge bez promene oblika.', items: [
    { k: 'stripes', l: 'Pruge debljine', type: 'check', show: (p) => !openOn(p) && !p.doubleWall },
    { k: 'stripeW', l: 'Šira linija', min: 0.3, max: 1.2, step: 0.01, u: 'mm', show: stripeOn },
    { k: 'stripeA', l: 'Slojeva uže linije', min: 1, max: 40, step: 1, u: '', show: stripeOn },
    { k: 'stripeB', l: 'Slojeva šire linije', min: 1, max: 40, step: 1, u: '', show: stripeOn },
    { k: 'stripeV', adv: 1, l: 'Brzina šire linije', min: 5, max: 200, step: 1, u: 'mm/s', show: stripeOn },
    { k: 'stripeSpiral', adv: 1, l: 'Spiralne pruge po krugu', min: -12, max: 12, step: 1, u: '', show: stripeOn },
    { k: 'stripeTrans', adv: 1, l: 'Prelaz', min: 0.05, max: 10, step: 0.05, u: 'sl.', show: stripeOn },
    { k: 'stripeAlign', adv: 1, l: 'Ravna strana', type: 'seg', opts: [['out', 'Spolja'], ['center', 'Sredina'], ['in', 'Iznutra']], show: stripeOn },
  ] },
  { sec: 'Gornji rub', ws: 'oblik', help: 'Pogled odozgo na vrh abažura i stvarna mera otvora: najveći krug na osi koji prolazi kroz otvor (npr. sijalica pri zameni).', items: [
    { g: 'rub', t: 'Rub' },
    { k: 'rim', l: 'Rub', type: 'seg', opts: [['wave', 'Prati talas'], ['flat', 'Ravan'], ['inset', 'Blago uvučen']] },
    { k: 'rampOut', l: 'Smirivanje talasa pri vrhu (0 = rub prati talas)', min: 0, max: 30, step: 0.5, u: 'mm', show: (p) => p.rim === 'wave' && p.pattern !== 'none' },
    { k: 'rimH', l: 'Visina ruba', min: 2, max: 30, step: 0.5, u: 'mm', show: (p) => p.rim !== 'wave' },
    { k: 'rimIn', l: 'Uvučeno za', min: 0.5, max: 15, step: 0.25, u: 'mm', show: (p) => p.rim === 'inset' },
    { g: 'ivica', t: 'Oblik gornje ivice' },
    { k: 'rimTop', l: 'Oblik gornje ivice', type: 'seg', opts: [['flat', 'Ravna'], ['slant', 'Kos rez'], ['saddle', 'Sedlo'], ['waves', 'Talasi'], ['stl', 'Iz STL-a']], show: rimTopOn },
    { k: 'rimTopAmp', l: 'Ivica se spušta do', min: 0.5, max: 80, step: 0.5, u: 'mm', show: (p) => rimTopOn(p) && ['slant', 'saddle', 'waves'].includes(p.rimTop) },
    { k: 'rimTopN', l: 'Talasa na ivici', min: 2, max: 24, step: 1, u: '', show: (p) => rimTopOn(p) && p.rimTop === 'waves' },
    { k: 'rimTopAngle', l: 'Ugao najvišeg mesta', min: -180, max: 180, step: 1, u: '°', show: (p) => rimTopOn(p) && ['slant', 'saddle', 'waves'].includes(p.rimTop) },
    { k: 'rimTopZone', adv: 1, l: 'Visina prelaza (0 = sama)', min: 0, max: 200, step: 1, u: 'mm', show: (p) => rimTopOn(p) && p.rimTop !== 'flat' },
    { type: 'custom', id: 'rimView' },
  ] },
  { sec: 'Tekst i tekstura', ws: 'sara', items: [
    { g: 'tekst', t: 'Tekst' },
    { k: 'text', l: 'Tekst na zidu', type: 'text', ph: 'npr. ime za porudžbinu' },
    { k: 'textFont', l: 'Slova', type: 'seg', opts: [['sans', 'Bez serifa'], ['serif', 'Sa serifima']], show: (p) => !!p.text },
    { k: 'textSize', l: 'Visina slova', min: 6, max: 60, step: 0.5, u: 'mm', show: (p) => !!p.text },
    { k: 'textZ', l: 'Visina natpisa', min: 0, max: 250, step: 0.5, u: 'mm', show: (p) => !!p.text },
    { k: 'textAngle', adv: 1, l: 'Ugao natpisa', min: -180, max: 180, step: 1, u: '°', show: (p) => !!p.text },
    { k: 'textDepth', l: 'Reljef slova', min: -1, max: 1.2, step: 0.05, u: 'mm', show: (p) => !!p.text },
    { g: 'tekstura', t: 'Tekstura' },
    { k: 'tex', l: 'Tekstura', type: 'seg', opts: [['none', 'Bez'], ['image', 'Iz slike']] },
    { type: 'custom', id: 'texLoad', show: texImg },
    { k: 'texDepth', l: 'Dubina teksture', min: 0, max: 2, step: 0.05, u: 'mm', show: (p) => p.tex === 'image' },
    { k: 'texRepU', adv: 1, l: 'Ponavljanje oko', min: 1, max: 24, step: 1, u: '×', show: (p) => p.tex === 'image' },
    { k: 'texRepV', adv: 1, l: 'Ponavljanje uvis', min: 1, max: 16, step: 1, u: '×', show: (p) => p.tex === 'image' },
  ] },
  { sec: 'Zid i dno', ws: 'lampa', open: true, items: [
    { g: 'dno', t: 'Dno' },
    { k: 'base', l: 'Dno', type: 'seg', opts: [['bottom', 'Iz šablona'], ['own', 'Sopstveno'], ['ring', 'Bez dna']] },
    { k: 'z0', adv: 1, l: 'Vrh dna iz šablona', min: 0.2, max: 10, step: 0.04, u: 'mm', show: (p) => p.base === 'bottom' },
    { k: 'bottomH', l: 'Debljina dna', min: 0.4, max: 6, step: 0.04, u: 'mm', show: own },
    { k: 'bottomShape', l: 'Oblik dna', type: 'seg', opts: [['wall', 'Prati zid'], ['circle', 'Krug']], show: own },
    { k: 'bottomMargin', adv: 1, l: 'Krug šire od zida za', min: 0, max: 20, step: 0.5, u: 'mm', show: (p) => own(p) && p.bottomShape === 'circle' },
    { g: 'otvor', t: 'Otvor za grlo' },
    { k: 'hole', l: 'Otvor u dnu', type: 'seg', opts: [['none', 'Puno'], ['plain', 'Rupa'], ['bayonet', 'Bajonet E27']], show: own },
    { k: 'holeD', l: 'Prečnik rupe', min: 10, max: 200, step: 0.1, u: 'mm', show: (p) => own(p) && p.hole !== 'none' },
    { k: 'notchD', l: 'Prečnik zareza', min: 10, max: 220, step: 0.1, u: 'mm', show: (p) => own(p) && p.hole === 'bayonet' },
    { k: 'notches', l: 'Broj zareza', min: 1, max: 8, step: 1, u: '', show: (p) => own(p) && p.hole === 'bayonet' },
    { k: 'notchW', l: 'Širina zareza', min: 5, max: 60, step: 0.5, u: '°', show: (p) => own(p) && p.hole === 'bayonet' },
    { k: 'bayClear', l: 'Zazor rupe', min: -0.6, max: 1.2, step: 0.05, u: 'mm', show: (p) => own(p) && p.hole !== 'none' },
    { type: 'custom', id: 'ringTest', show: (p) => own(p) && p.hole !== 'none' },
    { g: 'zid', t: 'Zid' },
    { k: 'doubleWall', l: 'Dupli zid', type: 'check', show: (p) => !openOn(p) },
    { k: 'dwZone', l: 'Dupli zid do visine', min: 0, max: 120, step: 1, u: 'mm', show: (p) => p.doubleWall && !openOn(p) },
    { k: 'dwSpace', l: 'Razmak između zidova (0 = spojeni)', min: 0, max: 12, step: 0.1, u: 'mm', show: (p) => p.doubleWall && !openOn(p) },
    { k: 'dwPhase', adv: 1, l: 'Pomeraj talasa unutrašnjeg zida', min: 0, max: 100, step: 5, u: '%', show: (p) => p.doubleWall && !openOn(p) && p.dwSpace > p.lineW && p.pattern !== 'none' },
    { type: 'custom', id: 'wallCmp' },
    { g: 'prepust', t: 'Prepust' },
    { k: 'ovhThin', l: 'Tanji slojevi na prepustu', type: 'check', show: (p) => !openOn(p) },
    { k: 'ovhThinFrom', l: 'Od nagiba zida', min: 10, max: 70, step: 1, u: '°', show: (p) => (p.ovhThin || p.ovhFlat) && !openOn(p) },
    { k: 'ovhThinMin', l: 'Najtanji sloj', min: 30, max: 95, step: 5, u: '%', show: (p) => p.ovhThin && !p.ovhFlat && !openOn(p) },
    { type: 'custom', id: 'npWall', show: (p) => !p.sample },
  ] },
  { sec: 'Spoj i sklop', ws: 'lampa', open: true, help: 'Abažur, postolje, grlo i sijalica su u kartici „Presek sklopa" ispod 3D pregleda. Zaključan spoj zadržava mere rupe i dna dok menjaš oblik.', items: [
    { g: 'postolje', t: 'Postolje i prelaz' },
    { type: 'custom', id: 'jointLib' },
    { type: 'custom', id: 'baseLoad' },
    { k: 'joinStyle', l: 'Prelaz abažur – postolje', type: 'seg', opts: [['flush', 'U istoj liniji'], ['over', 'Abažur preko'], ['reveal', 'Vidi se obod']] },
    { k: 'joinGap', l: 'Koliko preko ili koliko se vidi', min: 0.3, max: 6, step: 0.1, u: 'mm', show: (p) => p.joinStyle !== 'flush' },
    { type: 'custom', id: 'joinFit' },
    { k: 'seatAuto', adv: 1, l: 'Naleganje na postolje nađi sam', type: 'check' },
    { k: 'seatZ', adv: 1, l: 'Abažur naleže na visini postolja', min: 0, max: 400, step: 0.05, u: 'mm', show: (p) => !p.seatAuto },
    { g: 'grlo', t: 'Grlo i sijalica' },
    { k: 'holder', l: 'Grlo', type: 'select', opts: Object.entries(NP.HOLDERS).map(([k, h]) => [k, h.name]) },
    { k: 'holderTop', l: 'Vrh grla iznad dna abažura', min: 0, max: 150, step: 0.5, u: 'mm' },
    { k: 'bulb', l: 'Sijalica', type: 'select', opts: Object.entries(NP.BULBS).map(([k, b]) => [k, `${b.name}, Ø${b.D} × ${b.L} mm`]).concat([['custom', 'Moja sijalica']]) },
    { k: 'bulbD', l: 'Prečnik sijalice', min: 20, max: 200, step: 0.5, u: 'mm', show: (p) => p.bulb === 'custom' },
    { k: 'bulbL', l: 'Dužina sijalice', min: 40, max: 300, step: 1, u: 'mm', show: (p) => p.bulb === 'custom' },
    { k: 'bulbMargin', adv: 1, l: 'Rezerva za prste', min: 0, max: 25, step: 0.5, u: 'mm' },
  ] },
  { sec: 'Hlađenje', ws: 'filament', open: true, help: 'Uzima se iz izabrane rolne ili iz aktivnog filamenta u šablonu, kao u Bambu Studiju. Kratki slojevi se usporavaju da bi se ohladili. Pojedinačne vrednosti su među naprednim podešavanjima.', items: [
    { type: 'custom', id: 'coolPlan' },
    { k: 'fanOff', adv: 1, l: 'Ventilator ugašen prvih', min: 0, max: 10, step: 1, u: 'sl.' },
    { k: 'fanAuto', adv: 1, l: 'Ventilator prema vremenu sloja', type: 'check' },
    { k: 'fanMin', adv: 1, l: 'Ventilator, najmanje', min: 0, max: 100, step: 1, u: '%', show: fanA },
    { k: 'fanMax', adv: 1, l: 'Ventilator, najviše', min: 0, max: 100, step: 1, u: '%', show: fanA },
    { k: 'fanCoolTime', adv: 1, l: 'Najmanji ventilator iznad', min: 1, max: 200, step: 1, u: 's', show: fanA },
    { k: 'fanWall', adv: 1, l: 'Ventilator za zid', min: 0, max: 100, step: 1, u: '%', show: (p) => !p.fanAuto },
    { k: 'ovhOn', adv: 1, l: 'Jači ventilator na prepustu', type: 'check', show: fanA },
    { k: 'ovhThr', adv: 1, l: 'Prepust od', min: 1, max: 100, step: 1, u: '%', show: (p) => p.fanAuto && p.ovhOn },
    { k: 'ovhFan', adv: 1, l: 'Ventilator na prepustu', min: 0, max: 100, step: 1, u: '%', show: (p) => p.fanAuto && p.ovhOn },
    { k: 'slowOn', adv: 1, l: 'Uspori kratke slojeve', type: 'check' },
    { k: 'minLayerTime', adv: 1, l: 'Sloj traje bar', min: 1, max: 60, step: 0.5, u: 's', show: slowA },
    { k: 'minSpeed', adv: 1, l: 'Ne sporije od', min: 5, max: 100, step: 1, u: 'mm/s', show: slowA },
    { k: 'temp2', adv: 1, l: 'Dizna od 2. sloja (0 = bez promene)', min: 0, max: 320, step: 1, u: '°C' },
    { k: 'bed2', adv: 1, l: 'Ploča od 2. sloja (0 = bez promene)', min: 0, max: 120, step: 1, u: '°C' },
  ] },
  { sec: 'Štampa', ws: 'stampa', open: true, items: [
    { k: 'layer', l: 'Visina sloja', min: 0.08, max: 0.36, step: 0.01, u: 'mm' },
    { k: 'lineW', l: 'Širina linije', min: 0.3, max: 0.9, step: 0.01, u: 'mm' },
    { k: 'vxy', l: 'Brzina', min: 10, max: 300, step: 5, u: 'mm/s' },
    { k: 'firstV', adv: 1, l: 'Brzina prvog sloja', min: 10, max: 100, step: 5, u: 'mm/s', show: (p) => p.base !== 'bottom' },
    { k: 'cx', adv: 1, l: 'Centar X', min: 0, max: 256, step: 0.5, u: 'mm' },
    { k: 'cy', adv: 1, l: 'Centar Y', min: 0, max: 256, step: 0.5, u: 'mm' },
    { type: 'custom', id: 'npSeam', adv: 1 },
  ] },
  { sec: 'Uzorak', ws: 'stampa', help: 'Isečak pravog abažura, iste krivine, dubine talasa i broja zidova. Za probu boje, svetla i debljine pre štampe od više sati.', items: [
    { k: 'sample', l: 'Štampaj samo uzorak', type: 'check' },
    { k: 'sampleZ', l: 'Od visine', min: 0, max: 250, step: 0.5, u: 'mm', show: (p) => p.sample },
    { k: 'sampleH', l: 'Visina uzorka', min: 10, max: 40, step: 1, u: 'mm', show: (p) => p.sample },
    { type: 'custom', id: 'sampleBest', show: (p) => p.sample },
  ] },
  { sec: 'Štampač i glava', ws: 'stampa', help: 'Mere glave uzmi šublerom na hladnoj glavi, ili iz kalibracione štampe. Dok ih ne potvrdiš, provera sudara je samo okvirna.', items: [
    { g: 'glava', t: 'Mere glave' },
    { k: 'clearance', l: 'Dizna viri ispod bloka', min: 0.5, max: 8, step: 0.1, u: 'mm' },
    { k: 'ductH', adv: 1, l: 'Ventilator iznad vrha dizne', min: 0.5, max: 15, step: 0.1, u: 'mm' },
    { k: 'clearMeasured', l: 'Izmereno na mom štampaču', type: 'check' },
    { type: 'custom', id: 'calibResult' },
    { k: 'margin', adv: 1, l: 'Rezerva', min: 0, max: 2, step: 0.1, u: 'mm' },
    { k: 'noseR', adv: 1, l: 'Poluprečnik dizne', min: 1, max: 6, step: 0.1, u: 'mm' },
    { k: 'coneAngle', adv: 1, l: 'Nagib konusa dizne', min: 10, max: 80, step: 1, u: '°' },
    { k: 'blockR', adv: 1, l: 'Poluprečnik bloka', min: 3, max: 25, step: 0.5, u: 'mm' },
    { k: 'headR', adv: 1, l: 'Poluprečnik glave', min: 8, max: 45, step: 1, u: 'mm' },
    { g: 'limiti', t: 'Limiti štampača' },
    { k: 'slopeMax', adv: 1, l: 'Najveći nagib', min: 5, max: 45, step: 1, u: '°' },
    { k: 'vzMax', adv: 1, l: 'Z brzina, najviše', min: 2, max: 60, step: 0.5, u: 'mm/s' },
    { k: 'flowMax', adv: 1, l: 'Protok, najviše', min: 3, max: 40, step: 0.5, u: 'mm³/s' },
    { k: 'accel', adv: 1, l: 'Ubrzanje', min: 500, max: 20000, step: 100, u: 'mm/s²' },
    { k: 'accelZ', adv: 1, l: 'Ubrzanje Z', min: 100, max: 5000, step: 50, u: 'mm/s²' },
    { k: 'jerkXY', adv: 1, l: 'Jerk XY', min: 1, max: 30, step: 0.5, u: 'mm/s' },
    { k: 'jerkZ', adv: 1, l: 'Jerk Z', min: 0.2, max: 10, step: 0.1, u: 'mm/s' },
    { k: 'maxH', adv: 1, l: 'Najveća visina', min: 50, max: 320, step: 1, u: 'mm' },
    { k: 'density', adv: 1, l: 'Gustina filamenta', min: 0.9, max: 1.6, step: 0.01, u: 'g/cm³' },
  ] },
];
// grupe: stavka { g, t, fold, on, auto } počinje novu grupu u sekciji. fold = grupa se otvara klikom na naslov,
// on(p) = oznaka „uključeno" na naslovu, auto(p) = grupa je otvorena dok to važi (npr. dok je izabrana ta šara)
for (const s of SCHEMA) {
  const groups = [];
  let cur = null;
  s.items = s.items.filter((it) => {
    if (it.g) { cur = { id: it.g, t: it.t, fold: !!it.fold, on: it.on || null, auto: it.auto || null, sec: s.sec, ws: s.ws, items: [] }; groups.push(cur); return false; }
    if (!cur) { cur = { id: '', t: '', fold: false, on: null, auto: null, sec: s.sec, ws: s.ws, items: [] }; groups.push(cur); }
    cur.items.push(it); it.grp = cur;
    return true;
  });
  s.groups = groups;
}
const grpKey = (g) => g.sec + '/' + g.id;
const ITEMS = SCHEMA.flatMap((s) => s.items);

function customHTML(id) {
  if (id === 'profileEditor') return `<div class="ctl" data-c="profileEditor"><div class="lh"><span class="lab">Kriva profila</span>${infoBtn('profileEditor')}<span class="mini lhm">prevuci · klik dodaje · dupli klik briše</span></div><div class="pe" id="pe"><svg id="peSvg" role="img" aria-label="Kriva profila"></svg></div><p class="mini" id="peInfo"></p></div>`;
  if (id === 'stlLoad') return `<div class="ctl" data-c="stlLoad"><div class="lh"><span class="lab">STL model</span>${infoBtn('stlLoad')}</div><div class="drop" id="stlDrop" tabindex="0" role="button">Prevuci STL ili klikni (model uspravno, osa u sredini)</div><input type="file" id="stlFile" accept=".stl" hidden><p class="mini" id="stlInfo"></p></div>`;
  if (id === 'texLoad') return `<div class="ctl" data-c="texLoad"><div class="brow"><button class="btn" id="texBtn" type="button">Učitaj sliku (PNG, JPG)</button>${infoBtn('texLoad')}</div><input type="file" id="texFile" accept="image/*" hidden><p class="mini" id="texInfo">Svetlo na slici ide napolje, tamno unutra.</p></div>`;
  if (id === 'calibTable') return `<div class="ctl" data-c="calibTable"><div class="lh"><span class="lab">Trake prstena</span>${infoBtn('calibTable')}</div><table class="calt" id="calT"></table><p class="mini">Štampaj bez dna, prati glavu i zaustavi štampu kad dizna počne da struže.</p></div>`;
  if (id === 'calibResult') return `<div class="ctl" data-c="calibResult"><div class="lh"><label for="calRes">Rezultat kalibracije</label>${infoBtn('calibResult')}</div><select id="calRes"></select></div>`;
  if (id === 'ringTest') return `<div class="ctl" data-c="ringTest"><div class="brow"><button class="btn" id="ringRun" type="button">Probni prstenovi: zazor −0,2 / 0 / +0,2 / +0,4 mm</button>${infoBtn('ringTest')}</div><p class="mini">Četiri mala diska sa ovom rupom i niskim zidom, svaki u svom fajlu (.zip). Proveri koji prelazi preko grla i bajoneta, pa taj zazor upiši gore.</p><p class="mini" id="ringStatus" aria-live="polite"></p></div>`;
  if (id === 'wallCmp') return `<div class="ctl" data-c="wallCmp"><div class="brow"><button class="btn" id="cmpRun" type="button">Uporedi jedan i dva zida</button>${infoBtn('wallCmp')}</div><table class="calt" id="cmpT" hidden></table></div>`;
  if (id === 'sampleBest') return `<div class="ctl" data-c="sampleBest"><div class="brow"><button class="btn" id="sampleBestBtn" type="button">Izaberi najizraženiji deo</button>${infoBtn('sampleBest')}</div><p class="mini" id="sampleInfo"></p></div>`;
  if (id === 'jointLib') return `<div class="ctl" data-c="jointLib"><div class="lh"><label for="jointSel">Sačuvani spojevi</label>${infoBtn('jointLib')}</div><select id="jointSel"></select><div class="inline" style="margin-top:8px"><input id="jointName" placeholder="npr. LAMBA E27 – postolje A" aria-label="Naziv spoja"><button class="btn" id="jointSave" type="button">Sačuvaj spoj</button></div><div class="stack"><button class="btn" id="jointLock" type="button">Zaključaj spoj</button><label class="chk" for="jointVer"><input type="checkbox" id="jointVer"> Fizički proveren na štampi</label></div><p class="mini" id="jointInfo"></p></div>`;
  if (id === 'baseLoad') return `<div class="ctl" data-c="baseLoad"><div class="lh"><span class="lab">STL postolja</span>${infoBtn('baseLoad')}</div><div class="drop" id="baseDrop" tabindex="0" role="button">Prevuci STL postolja ili klikni</div><input type="file" id="baseFile" accept=".stl" hidden><p class="mini" id="baseInfo">Bez postolja se meri samo abažur, grlo i sijalica.</p><button class="btn quiet" id="baseClear" type="button" hidden>Ukloni postolje</button></div>`;
  if (id === 'secKeys') return `<div class="ctl" data-c="secKeys"><div class="lh"><span class="lab">Presek po visini</span>${infoBtn('secKeys')}<span class="mini lhm">pogled odozgo, prave mere</span></div><div class="topv"><svg id="skSvg" role="img" aria-label="Preseci po visini, pogled odozgo"></svg></div><div id="skList" class="sklist"></div><div class="inline"><button class="btn sm" id="skAdd" type="button">Dodaj presek</button><span class="mini" id="skInfo"></span></div></div>`;
  if (id === 'depthCurves') return `<div class="ctl" data-c="depthCurves"><div class="lh"><span class="lab">Dubina po visini</span>${infoBtn('depthCurves')}<span class="mini lhm">prevuci · klik dodaje · dupli klik briše</span></div><div class="seg" id="dcTab" role="group" aria-label="Koja kriva"><button type="button" data-v="ribCurve" aria-pressed="true">Velika rebra</button><button type="button" data-v="fineCurve" aria-pressed="false">Fina rebra</button><button type="button" data-v="waveCurve" aria-pressed="false">Talas po Z</button></div><label class="chk" id="dcWaveBox" for="dcWaveOn" hidden><input type="checkbox" id="dcWaveOn"> Amplituda talasa prati ovu krivu</label><div class="pe dc"><svg id="dcSvg" role="img" aria-label="Kriva dubine po visini"></svg></div><p class="mini" id="dcInfo"></p></div>`;
  if (id === 'rimView') return `<div class="ctl" data-c="rimView"><div class="lh"><span class="lab">Rub odozgo</span>${infoBtn('rimView')}</div><div class="topv"><svg id="rimSvg" role="img" aria-label="Gornji rub odozgo"></svg></div><p class="mini" id="rimInfo"></p></div>`;
  if (id === 'joinFit') return `<div class="ctl" data-c="joinFit"><p class="mini" id="joinInfo"></p><div class="brow"><button class="btn" id="joinApply" type="button">Uskladi dno abažura sa postoljem</button>${infoBtn('joinFit')}</div></div>`;
  if (id === 'npJump') return '<div class="ctl" data-c="npJump"><button class="lnk" type="button" id="npJumpBtn" data-jump=""></button></div>';
  if (id === 'npWall') return '<div class="ctl" data-c="npWall"><div class="lh"><span class="lab">Još za zid i dno (u Šara → Non-planar)</span></div><div class="lnks">' +
    [['np-roof', 'Zatvoren vrh'], ['np-slot', 'Otvoren zid'], ['np-ovh', 'Talasasto dno i rame'], ['np-solid', 'Pun predmet']].map(([g, t]) => `<button class="lnk" type="button" data-jump="${g}">${esc(t)}</button>`).join('') + '</div></div>';
  if (id === 'npSeam') return '<div class="ctl" data-adv="1" data-c="npSeam"><button class="lnk" type="button" data-jump="np-seam">Ugao šava i start od linije za čišćenje · Non-planar</button></div>';
  if (id === 'npModes') return `<div class="ctl" data-c="npModes"><div class="lh"><span class="lab">Novi načini</span>${infoBtn('npModes')}</div><div class="brow npm">` +
    NP_MODES.map((m, i) => `<button class="btn" type="button" data-npmode="${i}">${esc(m.name)}</button>`).join('') + '</div></div>';
  if (id === 'coolPlan') return `<div class="ctl" data-c="coolPlan"><div class="lh"><span class="lab">Plan hlađenja</span>${infoBtn('coolPlan')}</div><p class="mini" id="coolInfo"></p><table class="calt" id="coolT"></table></div>`;
  return '';
}
function ctlHTML(it) {
  if (it.type === 'custom') return customHTML(it.id);
  return ctlHTML0(it).replace('<div class="ctl" data-k=', it.adv ? '<div class="ctl" data-adv="1" data-k=' : '<div class="ctl" data-k=');
}
function ctlHTML0(it) {
  const id = 'c-' + it.k, tag = `<span class="tag" data-tag="${it.k}" hidden>iz šablona</span>`, ib = infoBtn(it.k, it.l);
  if (it.type === 'seg') return `<div class="ctl" data-k="${it.k}"><div class="lh"><span class="lab">${esc(it.l)}</span>${ib}${tag}</div><div class="seg" role="group" aria-label="${esc(it.l)}">` +
    it.opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="false">${esc(l)}</button>`).join('') + '</div></div>';
  if (it.type === 'cards') return `<div class="ctl" data-k="${it.k}"><div class="lh"><span class="lab">${esc(it.l)}</span>${ib}</div><div class="seg cards" role="group" aria-label="${esc(it.l)}">` +
    it.opts.map(([v, l, full]) => `<button type="button" data-v="${v}" aria-pressed="false" title="${esc(full || l)}" aria-label="${esc(full || l)}">${patIcon(v)}<span>${esc(l)}</span></button>`).join('') + '</div>' +
    (it.extra ? '<div class="seg lone">' + it.extra.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="false">${esc(l)}</button>`).join('') + '</div>' : '') + `<p class="mini cdesc" id="cdesc-${it.k}"></p></div>`;
  if (it.type === 'select') return `<div class="ctl" data-k="${it.k}"><div class="lh"><label for="${id}">${esc(it.l)}</label>${ib}</div><select id="${id}">` +
    it.opts.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('') + '</select></div>';
  if (it.type === 'check') return `<div class="ctl" data-k="${it.k}"><div class="lh"><label class="chk" for="${id}"><input type="checkbox" id="${id}"> ${esc(it.l)}</label>${ib}</div></div>`;
  if (it.type === 'text') return `<div class="ctl" data-k="${it.k}"><div class="lh"><label for="${id}">${esc(it.l)}</label>${ib}</div><input type="text" id="${id}" maxlength="40" placeholder="${esc(it.ph || '')}" autocomplete="off"></div>`;
  return `<div class="ctl" data-k="${it.k}"><div class="lh"><label for="${id}">${esc(it.l)}</label>${ib}${tag}</div><div class="row">` +
    `<input type="range" id="r-${it.k}" min="${it.min}" max="${it.max}" step="${it.step}" aria-label="${esc(it.l)}">` +
    `<input type="number" id="${id}" min="${it.min}" max="${it.max}" step="${it.step}" inputmode="decimal"><span class="u">${esc(it.u || '')}</span></div></div>`;
}
function grpHTML(g) {
  const head = !g.t ? '' : g.fold
    ? `<button class="gh" type="button" aria-expanded="false" data-gfold="${esc(grpKey(g))}"><span class="gt">${esc(g.t)}</span><span class="gon" hidden>uključeno</span><span class="gchev" aria-hidden="true"></span></button>`
    : `<h3 class="gh">${esc(g.t)}</h3>`;
  return `<div class="grp${g.fold ? ' fold' : ''}" data-grp="${esc(grpKey(g))}">${head}<div class="gb">${g.items.map(ctlHTML).join('')}<button class="gmore" type="button" data-gmore="${esc(grpKey(g))}" hidden></button></div></div>`;
}
for (const s of SCHEMA) {
  for (const it of s.items) it.sec = s.sec;
  $('#ws-' + s.ws).insertAdjacentHTML('beforeend', `<details${s.open ? ' open' : ''} data-sec="${esc(s.sec)}"><summary>${esc(s.sec)}</summary>` +
    (s.help ? `<p class="help">${esc(s.help)}</p>` : '') + s.groups.map(grpHTML).join('') + '</details>');
  for (const g of s.groups) g.el = document.querySelector(`.grp[data-grp="${CSS.escape(grpKey(g))}"]`);
}

// stanje izgleda: radni prostor, osnovno ili sva podešavanja, kartica ispod pregleda (?ws=all prikazuje sve odjednom, za testove)
const UI_SAVED = store.get('talas.ui.v1');
// prvi dolazak: vodič korak po korak; ko već ima sačuvan raspored ostaje gde je bio
const UI = Object.assign({ ws: UI_SAVED ? 'oblik' : 'vodic', adv: false, dock: 'checks', gstep: 0, open: [], shut: [], more: [] }, UI_SAVED || {});
for (const k of ['open', 'shut', 'more']) if (!Array.isArray(UI[k])) UI[k] = [];
UI.all = /[?&]ws=all\b/.test(location.search);
const advOn = () => UI.adv || UI.all;
// grupa koja se otvara: otvorena je ako ju je korisnik otvorio, zatvorena ako ju je zatvorio, inače prema auto(p)
function grpOpen(g) {
  if (!g.fold || UI.all || guideOn()) return true;
  const k = grpKey(g);
  return UI.open.includes(k) ? true : UI.shut.includes(k) ? false : !!(g.auto && g.auto(P));
}
const moreWord = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'opcija' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'opcije' : 'opcija');
function syncControls() {
  const gs = guideStep(), stat = new Map();
  for (const it of ITEMS) {
    const box = it.type === 'custom' ? document.querySelector(`.ctl[data-c="${it.id}"]`) : document.querySelector(`.ctl[data-k="${it.k}"]`);
    if (!box) continue;
    const avail = it.show ? !!it.show(P) : true, g = it.grp;
    let st = stat.get(g);
    if (!st) stat.set(g, (st = { avail: 0, more: 0, vis: 0 }));
    // osnovno: sporedne opcije su iza „Još N" u svojoj grupi; „Sve" ih otvara svuda; vodič prikazuje samo opcije svog koraka
    const hide = gs ? !avail || !guideHas(gs, it) : !avail || (!!it.adv && !advOn() && !UI.more.includes(grpKey(g)));
    box.hidden = hide;
    if (avail) { st.avail++; if (it.adv) st.more++; if (!hide) st.vis++; }
    if (it.type === 'custom') continue;
    const v = P[it.k];
    if (it.type === 'seg' || it.type === 'cards') box.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    else if (it.type === 'select') box.querySelector('select').value = v;
    else if (it.type === 'check') box.querySelector('input').checked = !!v;
    else if (it.type === 'text') { const t = box.querySelector('input'); if (document.activeElement !== t) t.value = v; }
    else {
      const r = box.querySelector('input[type=range]'), n = box.querySelector('input[type=number]');
      if (document.activeElement !== n) n.value = +Number(v).toFixed(4);
      r.value = v;
    }
    if (it.type === 'cards') { const d = box.querySelector('.cdesc'), full = PATTERNS.find((q) => q[0] === v); if (d) d.innerHTML = full ? `<b>${esc(full[2])}.</b> ${esc(full[3])}` : ''; }
    const tag = box.querySelector(`[data-tag="${it.k}"]`);
    if (tag) { const lk = P.jointLock && NP.JOINT_KEYS.includes(it.k), rl = fromRoll.has(it.k); tag.hidden = !fromTpl.has(it.k) && !lk && !rl; tag.textContent = lk ? 'zaključano' : rl ? 'iz rolne' : 'iz šablona'; }
    box.classList.toggle('locked', !!(P.jointLock && NP.JOINT_KEYS.includes(it.k)));
  }
  for (const s of SCHEMA) for (const g of s.groups) {
    const el = g.el;
    if (!el) continue;
    const st = stat.get(g) || { avail: 0, more: 0, vis: 0 }, open = grpOpen(g), k = grpKey(g);
    el.hidden = gs ? st.vis === 0 : st.avail === 0;
    el.querySelector('.gb').hidden = !open;
    const gh = el.querySelector('.gh');
    if (gh && g.fold) { gh.setAttribute('aria-expanded', String(open)); gh.hidden = !!gs && !UI.all; el.querySelector('.gon').hidden = !(g.on && g.on(P)); }
    const mb = el.querySelector('.gmore'), show = !gs && !advOn() && st.more > 0, ex = UI.more.includes(k);
    mb.hidden = !show;
    if (show) { mb.textContent = ex ? 'Manje opcija' : `Još ${st.more} ${moreWord(st.more)}`; mb.setAttribute('aria-expanded', String(ex)); }
  }
  const jb = $('#npJumpBtn'), jt = NP_JUMP[P.pattern];
  if (jb && jt) { jb.dataset.jump = jt[0]; jb.textContent = `${jt[1]} · Non-planar`; }
  $('#undo').disabled = !hist.length;
  $('#redo').disabled = !fut.length;
  syncCustom();
  guideSync();
}

let snapPending = null;
function snapshot() { if (!snapPending) snapPending = JSON.stringify(P); }
function commit() {
  if (snapPending && snapPending !== JSON.stringify(P)) { hist.push(snapPending); if (hist.length > 120) hist.shift(); fut.length = 0; }
  snapPending = null;
  syncControls();
}
function setParam(k, v, ms) {
  if (P.jointLock && NP.JOINT_KEYS.includes(k)) { toast(`Spoj „${P.jointName || 'bez naziva'}" je zaključan: otključaj ga da menjaš ${k === 'base' ? 'dno' : 'mere rupe i dna'}.`); syncControls(); return; }
  const it = ITEMS.find((i) => i.k === k);
  if (it && it.min != null) { v = Number(v); if (!isFinite(v)) return; v = Math.min(it.max, Math.max(it.min, v)); }
  P[k] = v;
  fromTpl.delete(k); fromRoll.delete(k);
  onParamChanged(k);
  syncControls();
  schedule(ms == null ? 90 : ms);
}

$('#ctls').addEventListener('input', (e) => {
  const box = e.target.closest('.ctl[data-k]');
  if (!box) return;
  snapshot();
  const k = box.dataset.k;
  if (e.target.type === 'range' || e.target.type === 'number') {
    if (e.target.type === 'number' && e.target.value === '') return;
    setParam(k, e.target.value);
  } else if (e.target.tagName === 'SELECT') { setParam(k, e.target.value); commit(); }
  else if (e.target.type === 'checkbox') { setParam(k, e.target.checked); commit(); }
  else if (e.target.type === 'text') setParam(k, e.target.value.slice(0, 40), 250);
});
$('#ctls').addEventListener('change', (e) => { if (e.target.closest('.ctl[data-k]')) commit(); });
$('#ctls').addEventListener('click', (e) => {
  const b = e.target.closest('.ctl[data-k] .seg button');
  if (!b) return;
  snapshot();
  setParam(b.closest('.ctl').dataset.k, b.dataset.v);
  commit();
});

function undo() { if (!hist.length) return; fut.push(JSON.stringify(P)); P = sanitize(JSON.parse(hist.pop())); afterHist(); }
function redo() { if (!fut.length) return; hist.push(JSON.stringify(P)); P = sanitize(JSON.parse(fut.pop())); afterHist(); }
function afterHist() { onParamChanged('*'); syncControls(); schedule(0); }
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
