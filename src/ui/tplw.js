/* UI: drugi Web Worker za šablon — veliki fajlovi (i 120 MB G-koda) se čitaju, sklapaju, simuliraju i pakuju van glavne niti.
   Ista funkcija radi i u glavnoj niti kad Worker nije dostupan. */
function TALAS_TPLW(self, NP) {
  let T = null, planOpts = { keepLayers: 0, stack: false };
  const assets = {};
  const bufs = (o, acc) => { if (!o || typeof o !== 'object') return acc; if (ArrayBuffer.isView(o)) { if (!acc.includes(o.buffer)) acc.push(o.buffer); return acc; } for (const k in o) bufs(o[k], acc); return acc; };
  const send = (m, tr) => self.postMessage(m, tr || []);
  const prog = (id, f, msg) => send({ type: 'prog', id, f, msg });
  function makePlans(opts) {
    planOpts = opts || planOpts;
    const si = T.tf.sliceInfo;
    T.plans = {
      ring: NP.planTemplate(T.sc, { mode: 'ring', sliceInfo: si }),
      bottom: NP.planTemplate(T.sc, { mode: 'bottom', keepLayers: planOpts.keepLayers, stack: planOpts.stack, sliceInfo: si }),
    };
    const b = T.plans.bottom;
    const segs = !b.errors.length && b.layersKept > 0 ? NP.keptSegments(T.sc, b.cutOff, 250000) : new Float32Array(0);
    return { ring: T.plans.ring, bottom: b, segs };
  }
  self.onmessage = async (e) => {
    const m = e.data, id = m.id;
    try {
      if (m.type === 'asset') { if (m.value) assets[m.name] = m.value; else delete assets[m.name]; return; }
      if (m.type === 'open') {
        prog(id, 0.02, 'Otvaram fajl');
        const tf = await NP.openTemplate(new Uint8Array(m.buf), m.name);
        prog(id, 0.15, 'Čitam G-code');
        const sc = NP.scanBytes(tf.gbytes, (f) => prog(id, 0.15 + 0.75 * f, 'Čitam G-code'));
        T = { tf, sc, name: m.name };
        const fi = NP.filamentIndex(sc.hdr, tf.sliceInfo), mc = NP.machineFromConfig(sc.cfg, fi);
        const cfg = {};
        for (const k of ['printer_model', 'printer_settings_id', 'print_settings_id', 'layer_height', 'spiral_mode', 'curr_bed_type', 'outer_wall_line_width', 'wall_loops', 'enable_arc_fitting'])
          if (sc.cfg[k] != null) cfg[k] = String(sc.cfg[k]).replace(/^"|"$/g, '');
        prog(id, 0.95, 'Plan dna');
        const plans = makePlans(m.opts);
        const roll = NP.rollFromConfig(sc.cfg, fi, { file: m.name });
        const summary = { name: m.name, kind: tf.kind, size: tf.gbytes.length, lines: sc.lines, layers: sc.layers.length, firstLayer: sc.firstLayer, spiralLayer: sc.spiralLayer, spiralBy: sc.spiralBy, maxExtrZ: sc.maxExtrZ, cfg, fi, mc, roll };
        send({ type: 'open', id, summary, plans }, [plans.segs.buffer]);
        return;
      }
      if (!T) throw new Error('Šablon nije učitan.');
      if (m.type === 'plan') { const plans = makePlans(m.opts); send({ type: 'plan', id, plans }, [plans.segs.buffer]); return; }
      if (m.type === 'export') {
        const r = await NP.exportJob(T, m.p, assets, { keepSim: !!m.view, force: !!m.force, thumb: m.thumb, maxShow: 900000, onProgress: (f, msg) => prog(id, f, msg) });
        const tr = [];
        if (r.bytes) tr.push(r.bytes.buffer);
        if (m.view && r.sim) bufs(r.sim, tr);
        send({ type: 'export', id, r }, tr);
        return;
      }
      if (m.type === 'batch') {
        const files = [], report = [], N = m.items.length;
        for (let i = 0; i < N; i++) {
          const it = m.items[i], as = Object.assign({}, assets);
          if ('mask' in it) { if (it.mask) as.mask = it.mask; else delete as.mask; }
          const r = await NP.exportJob(T, Object.assign({}, m.p, it.o), as, { thumb: m.thumb, onProgress: (f, msg) => prog(id, (i + f) / N, `${i + 1} / ${N} · ${it.name}: ${msg}`) });
          report.push({ name: it.name, file: it.file + (r.ext || '.gcode.3mf'), ok: r.ok, reasons: r.reasons, zMax: r.zMax, time: r.sum ? r.sum.time : 0, mass: r.sum ? r.sum.mass : 0 });
          if (r.ok && r.bytes) files.push({ name: it.file + r.ext, bytes: r.bytes });
        }
        prog(id, 1, 'Pakujem .zip');
        const zip = files.length ? NP.zipMany(files) : null;
        send({ type: 'batch', id, report, zip }, zip ? [zip.buffer] : []);
        return;
      }
    } catch (err) { send({ type: 'err', id, msg: String((err && err.message) || err) }); }
  };
}
