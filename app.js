(function () {
  const P = Physics, $ = id => document.getElementById(id), DEG = 180 / Math.PI;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Everything the user can change. Coil currents in amperes, kv in kilovolts, ma in milliamperes, expo = log10 seconds.
  const S = { inst: 'em1933', kv: 75, ma: 1, steady: false, cond: .356, obj: .75, fine: 0, proj: 1, spec: 'cotton', panx: 0, pany: 0, expo: 1, light: false, cut: true };
  const SPEC = {
    hole:   { em: 'Measuring stop, 0.1 mm hole', bench: 'No mesh above coil 1' },
    cotton: { em: 'Cotton fibre', kind: 'fibre' },
    al:     { em: 'Aluminium foil, 0.8 \u00b5m', kind: 'foil', mat: 'Al', t: .8, grain: 2.6 },
    au:     { em: 'Gold foil, 0.6 \u00b5m', kind: 'foil', mat: 'Au', t: .6, grain: 1.7 },
    mesh:   { bench: 'Platinum mesh above coil 1', kind: 'mesh', mat: 'Pt' }
  };
  const INTRO = {
    em1933: 'A working copy of the microscope Ernst Ruska finished in Berlin in November 1933, the first to show finer detail than light can. A cold-cathode discharge at the top sends 75 kV electrons down through three water-cooled coils to a glowing screen 1.2 m below.',
    bench1931: 'The apparatus Max Knoll and Ernst Ruska ran on 7 April 1931. Two plain coils on a cathode-ray tube enlarged a platinum mesh in two steps, 17 times in all. It was the first image formed by more than one electron lens.'
  };
  const LIGHT = .085;                                   // blur of the best light microscope, \u00b5m
  let three = null;
  try { three = buildInstrument($('view')); } catch (e) { console.error(e); }
  let col, O, sp, temp = 293, burst = 0, nextBurst = 50, stale = true, beamStale = true, plates = 0, lastDraw = 0, lastHeat = 0, lastReport = 0, due = true, shownDamage = 0, quick = false, settle = 0;
  const em = () => S.inst === 'em1933';
  const volts = () => S.kv * 1000 * (burst > 0 ? .988 : 1), amps = () => S.ma * (burst > 0 ? 3 : 1);
  const coils = () => ({ cond: em() ? S.cond : 0, obj: S.obj + S.fine, proj: S.proj });
  const half = () => col.screen * 1.1, pan = () => em() ? 1 : 40;            // canvas half-width mm; \u00b5m of specimen per unit of shift

  // Screen current that is only just visible. Ruska: with 2 mA and the cathode imaged on an open stop, the picture can still be seen at 50 000 times.
  const crossover = (() => { const c = P.COLUMNS.em1933; let best = [0, 1e9]; for (let i = .2; i < .6; i += .001) { const r = P.optics(c, { cond: i, obj: .7, proj: 1 }, 75000, 2, true).lit; if (r < best[1]) best = [i, r]; } return best; })();
  const J_SEEN = .1 * 2e-3 / (Math.PI * crossover[1] ** 2 * 1e-6) / 50000 ** 2;
  const bright = () => O.J / (O.M * O.M) / J_SEEN, bright1 = () => O.J / (O.M1 * O.M1) / J_SEEN;

  // ---- specimens. Thickness in \u00b5m at a point x, y \u00b5m from the centre of the stop; 0 = open, 99 = solid metal.
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fresh(charred) { sp = { seed: Math.random() * 40, ox: Math.random() * 2 - 1, d: charred ? 1.1 : 5, char: charred ? 1 : 0, damage: 0, gone: false }; shownDamage = 0; temp = 293; stale = true; }
  function thick(x, y) {
    const r = col.hole * 1000; if (x * x + y * y > r * r) return 99;
    const k = SPEC[S.spec];
    if (!k.kind) return 0;
    if (k.kind === 'fibre') {
      if (sp.gone) return 0;
      const dx = x - sp.ox - 1.6 * Math.sin(y / 11 + sp.seed) - .5 * Math.sin(y / 3.7), R = sp.d / 2 * (1 + .22 * Math.sin(y / 5.3 + sp.seed) + sp.char * 1.1 * (noise(x * .3 + sp.seed, y * .45) - .5));
      if (Math.abs(dx) < R) return 2 * Math.sqrt(R * R - dx * dx);
      const fx = dx - 3.2 - 1.2 * Math.sin(y / 6 + 1), fr = .12 * (1 - sp.char);              // a loose fibril, lost in charring
      return Math.abs(fx) < fr ? 2 * Math.sqrt(fr * fr - fx * fx) : 0;
    }
    if (k.kind === 'foil') {
      const g = k.grain, n = .6 * noise(x / g + sp.seed, y / g) + .4 * noise(x / g * 2.3, y / g * 2.3 + sp.seed);
      return n > .7 - .34 * sp.damage ? 0 : k.t;
    }
    const p = 350, w = 100 * (1 - .75 * sp.damage), mx = ((x % p) + p) % p, my = ((y % p) + p) % p;       // woven mesh, wires burning away
    if (mx > w && my > w) return 0;
    return noise(x / 260 + sp.seed, y / 260) < sp.damage * .7 ? 0 : 99;
  }
  // What stands in the plane above the second coil, at x, y mm from the axis: the hole in the first screen, or the bronze mesh
  function gate(x, y) {
    if (x * x + y * y > col.midHole * col.midHole) return 0;
    if (em()) return 1;
    const p = .25, mx = ((x % p) + p) % p, my = ((y % p) + p) % p; return mx > .08 && my > .08 ? 1 : 0;
  }
  const matter = () => S.spec === 'cotton' ? P.MATTER[sp.char > .5 ? 'carbon' : 'cellulose'] : P.MATTER[SPEC[S.spec].mat || 'Al'];
  const size = () => S.spec === 'cotton' ? sp.d : SPEC[S.spec].t || 100;

  // ---- images
  const G = new Float32Array(512);              // fixed set of bell-distributed offsets, shared by every picture
  { let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 512; i += 2) { const r = Math.sqrt(-2 * Math.log(rnd())), a = 2 * Math.PI * rnd(); G[i] = r * Math.cos(a); G[i + 1] = r * Math.sin(a); } }
  /* Fill buf (N x N) with the share of the beam reaching each point of a screen `hw` mm in half-width and R mm in radius.
     M and turn carry the specimen to this screen. sig and sigW (\u00b5m) blur the unscattered and the scattered electrons.
     next = { M, turn, sig mm } describes the plane above the second coil, if the picture has passed through it. */
  function image(buf, N, hw, R, M, turn, sig, sigW, next) {
    const c = Math.cos(turn), s = Math.sin(turn), k = 1000 / M, px = S.panx * pan(), py = S.pany * pan(), m = matter(), V = volts(), ap = col.aperture, wide = !S.light;
    const nc = next && Math.cos(next.turn), ns = next && Math.sin(next.turn), K = quick ? 3 : 6, KW = quick ? 2 : 4;
    for (let y = 0, i = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const u = (x + .5 - N / 2) * 2 * hw / N, v = (N / 2 - y - .5) * 2 * hw / N;
      if (u * u + v * v > R * R) { buf[i] = -1; continue; }
      const x0 = (c * u + s * v) * k + px, y0 = (-s * u + c * v) * k + py, h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) & 255;
      let d = 0, w = 0;
      for (let j = 0; j < K; j++) { const q = ((h + j * 37) & 255) * 2; if (thick(x0 + sig * G[q], y0 + sig * G[q + 1]) <= 0) d++; }
      if (wide && d < K) for (let j = 0; j < KW; j++) { const q = ((h + 91 + j * 53) & 255) * 2, t = thick(x0 + sigW * G[q], y0 + sigW * G[q + 1]); if (t > 0 && t < 50) w += P.passed(m, t, V, ap); }
      let val = d / K + w / KW;
      if (next) {
        const xm = (nc * u + ns * v) / next.M, ym = (-ns * u + nc * v) / next.M; let g = 0;
        for (let j = 0; j < KW; j++) { const q = ((h + 17 + j * 29) & 255) * 2; g += gate(xm + next.sig * G[q], ym + next.sig * G[q + 1]); }
        val *= g / KW;
      }
      buf[i] = Math.min(1, val);
    }
  }
  const sharp = (defocus, alpha, spread) => P.blur({ ...O, defocus }, alpha, spread) / 1000;                 // \u00b5m
  const lossSpread = () => .3 * P.energyLoss(matter(), Math.min(size(), 2), volts()) / volts();
  const edge = () => 2.56 * (S.light ? LIGHT * 1000 : P.blur(O, O.alpha, O.spread));                             // nm

  const scr = $('screen'), N = scr.width, sg = scr.getContext('2d'), sBuf = new Float32Array(N * N), sPix = sg.createImageData(N, N);
  const midC = $('mid'), N1 = midC.width, mg = midC.getContext('2d'), mBuf = new Float32Array(N1 * N1), mPix = mg.createImageData(N1, N1);
  const phC = $('photo'), pg = phC.getContext('2d'), pBuf = new Float32Array(N * N), pPix = pg.createImageData(N, N);
  const MID_HW = 8;                                       // the first-screen picture shows 16 mm

  function compute() {
    O = P.optics(col, coils(), volts(), amps(), S.steady);
    if (S.light) image(sBuf, N, half(), col.screen, O.M, O.turn, LIGHT, LIGHT, null);
    else image(sBuf, N, half(), col.screen, O.M, O.turn, sharp(O.defocus, O.alpha, O.spread), sharp(O.defocus, col.aperture, Math.hypot(O.spread, lossSpread())),
      { M: O.mid.M, turn: O.mid.turn, sig: Math.abs(O.mid.defocus) * O.alpha / Math.abs(O.M1) / 2 + 1e-6 });
    if (em()) image(mBuf, N1, MID_HW, MID_HW * 2, O.M1, O.turn1, sharp(O.defocus1, O.alpha, O.spread), sharp(O.defocus1, col.aperture, Math.hypot(O.spread, lossSpread())), null);
    stale = false; due = true; shownDamage = sp.damage + sp.char + (5 - sp.d); beamStale = true;
  }
  // Fluorescent screen: unlit zinc sulphide is grey; lit, it glows blue. b = brightness in units of the faintest visible.
  function glow(pix, buf, b, live, holeR, n) {
    const d = pix.data, grain = live ? .03 + .1 / Math.sqrt(b + .3) : 0, fl = live ? 1 + .03 * Math.sin(performance.now() / 90) : 1;
    for (let i = 0, j = 0; i < buf.length; i++, j += 4) {
      const v = buf[i]; d[j + 3] = 255;
      if (v < 0) { d[j] = 34; d[j + 1] = 37; d[j + 2] = 39; continue; }
      if (holeR) { const x = i % n - n / 2 + .5, y = (i / n | 0) - n / 2 + .5; if (x * x + y * y < holeR * holeR) { d[j] = d[j + 1] = d[j + 2] = 4; continue; } }
      let l = Math.min(1, .3 * Math.pow(b * v, .4)) * fl; if (grain) l = Math.max(0, l * (1 + grain * (Math.random() * 2 - 1)));
      d[j] = 20 + l * 140 + l * l * l * 70; d[j + 1] = 24 + l * 190 + l * l * l * 30; d[j + 2] = 30 + l * 225;
    }
  }
  function daylight(pix, buf) { const d = pix.data; for (let i = 0, j = 0; i < buf.length; i++, j += 4) { const v = buf[i]; d[j + 3] = 255; if (v < 0) { d[j] = d[j + 1] = d[j + 2] = 18; } else { d[j] = 30 + 215 * v; d[j + 1] = 30 + 212 * v; d[j + 2] = 28 + 200 * v; } } }
  function draw(live, changed) {
    if (S.light) daylight(sPix, sBuf); else glow(sPix, sBuf, bright(), live);
    sg.putImageData(sPix, 0, 0);
    if (em()) { glow(mPix, mBuf, bright1(), live, col.midHole / MID_HW * N1 / 2, N1); mg.putImageData(mPix, 0, 0); }
    if (three && changed) three.screenChanged();
  }

  // ---- rulers: the engraved millimetre cross on the final screen, and a drag to measure on any picture
  const rulers = [];
  function ruler(canvas, hw, say, scale) {
    const g = canvas.getContext('2d'), r = { canvas, g, hw, say, scale, line: null }; rulers.push(r);
    const at = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); r.line = [at(e), at(e)]; r.down = true; mark(r); });
    canvas.addEventListener('pointermove', e => { if (r.down) { r.line[1] = at(e); mark(r); } });
    canvas.addEventListener('pointerup', () => { r.down = false; });
    return r;
  }
  function mark(r) {
    const { g, canvas } = r, W = canvas.width, hw = r.hw(), ppm = W / (2 * hw);
    g.clearRect(0, 0, W, W);
    if (r.scale && !S.light) {
      g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1; g.beginPath();
      for (let m = -col.screen; m <= col.screen; m++) { const l = (m % 10 === 0 ? 9 : m % 5 === 0 ? 6 : 3), p = W / 2 + m * ppm; g.moveTo(p, W / 2 - l); g.lineTo(p, W / 2 + l); g.moveTo(W / 2 - l, p); g.lineTo(W / 2 + l, p); }
      g.stroke();
    }
    if (!r.line) return;
    const [[x0, y0], [x1, y1]] = r.line, len = Math.hypot(x1 - x0, y1 - y0) * 2 * hw;
    g.strokeStyle = '#ffb347'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 * W, y0 * W); g.lineTo(x1 * W, y1 * W); g.stroke();
    for (const [x, y] of r.line) { g.beginPath(); g.arc(x * W, y * W, 4, 0, 7); g.stroke(); }
    if (len > .05) $('measure').textContent = r.say(len);
  }
  const clearLines = () => rulers.forEach(r => { r.line = null; mark(r); });
  ruler($('overlay'), half, l => S.light ? `${l.toFixed(1)} mm in the enlarged light-microscope view.` : `${l.toFixed(1)} mm on the final screen.`, true);
  ruler($('midOv'), () => MID_HW, l => `${l.toFixed(2)} mm on the first screen.`);
  ruler($('photoOv'), () => half() * 7 / 8, l => `${l.toFixed(1)} mm on the plate, which is ${(l * 8 / 7).toFixed(1)} mm on the screen. The camera works at \u215e size.`);

  // ---- photograph of the final screen, on an isochromatic plate through the side window
  const seconds = () => Math.pow(10, S.expo), NEED = 12;            // exposure in seconds times brightness for a full print
  function shoot() {
    const t = seconds(), b = bright(), spoiled = burst > 0 || (!calm && Math.random() < t / 400);
    const drift = Math.hypot(4 * Math.sqrt(t), spoiled ? 400 : 0) / 1000 * (em() ? 1 : 300);         // unsteady burning smears a long exposure, \u00b5m
    const sig = Math.hypot(sharp(O.defocus, O.alpha, O.spread), drift), sigW = Math.hypot(sharp(O.defocus, col.aperture, Math.hypot(O.spread, lossSpread())), drift);
    image(pBuf, N, half(), col.screen, O.M, O.turn, sig, sigW, { M: O.mid.M, turn: O.mid.turn, sig: Math.abs(O.mid.defocus) * O.alpha / Math.abs(O.M1) / 2 + 1e-6 });
    const E = b * t / NEED, d = pPix.data;
    for (let i = 0, j = 0; i < pBuf.length; i++, j += 4) {
      const v = pBuf[i]; d[j + 3] = 255;
      if (v < 0) { d[j] = d[j + 1] = d[j + 2] = 12; continue; }
      const e = E * (v + .01), p = Math.pow(e / (1 + e), 1.25) * (1 + .07 * (Math.random() * 2 - 1));
      d[j] = 14 + 232 * p; d[j + 1] = 14 + 228 * p; d[j + 2] = 12 + 214 * p;
    }
    pg.putImageData(pPix, 0, 0); plates++;
    const fit = E < .25 ? 'far too thin' : E < .8 ? 'thin' : E < 6 ? 'well exposed' : 'overexposed';
    $('photoCap').textContent = `Plate ${plates}: ${fmtTime(t)} at ${Math.round(Math.abs(O.M)).toLocaleString('en')} times, ${fit}` + (spoiled ? '. The discharge flared during the exposure and smeared it.' : '.');
  }
  const fmtTime = t => (t < 10 ? t.toFixed(1) : t.toFixed(0)) + ' s';
  const fmtLen = nm => nm < 1000 ? (nm < 10 ? nm.toFixed(1) : nm.toFixed(0)) + ' nm' : nm < 1e6 ? (nm / 1000).toFixed(nm < 1e4 ? 1 : 0) + ' \u00b5m' : (nm / 1e6).toFixed(1) + ' mm';

  // ---- heating and damage. dt in seconds; foils and meshes age a minute each second.
  function heat(dt) {
    const k = SPEC[S.spec]; if (!k.kind) { temp = 293; return; }
    const J = O.J, r = col.hole * 1000;
    if (k.kind === 'fibre') {
      if (sp.gone) { temp = 293; return; }
      temp = P.temperature('fibre', matter(), sp.d, J, volts(), r);
      if (sp.char < 1 && temp > P.MATTER.cellulose.fail) { sp.char = Math.min(1, sp.char + dt * Math.min(.5, (temp - 520) / 1800)); sp.d = 5 - 3.9 * sp.char; }
      else if (sp.char >= 1 && temp > 1100) { sp.d -= dt * (temp - 1100) / 1100 * .08; if (sp.d < .12) sp.gone = true; }
    } else {
      temp = P.temperature('foil', P.MATTER[k.mat], size(), J, volts(), r);
      sp.damage = Math.min(1, sp.damage + dt * (k.kind === 'mesh' ? Math.max(0, temp - 800) / 2500 : J / 1000 / 90 * (k.mat === 'Au' ? .5 : 1) + (temp > P.MATTER[k.mat].fail ? .5 : 0)));
    }
    if (Math.abs(sp.damage + sp.char + (5 - sp.d) - shownDamage) > .012 || sp.gone && shownDamage < 90) { if (sp.gone) shownDamage = 99; stale = true; }
  }

  // ---- readouts and labels
  function report() {
    const b = bright(), e = edge(), pp = O.ripple, a = Math.abs;
    $('rM1').textContent = S.light ? '\u2013' : a(O.M1) < 100 ? a(O.M1).toFixed(1) + '\u00d7' : Math.round(a(O.M1)).toLocaleString('en') + '\u00d7';
    $('rM').textContent = (a(O.M) < 100 ? a(O.M).toFixed(1) : Math.round(a(O.M)).toLocaleString('en')) + '\u00d7';
    $('rTurn').textContent = Math.round(((O.turn * DEG) % 360 + 360) % 360) + '\u00b0';
    $('rEdge').textContent = fmtLen(e);
    $('rTemp').textContent = sp.gone ? 'Burnt through' : SPEC[S.spec].kind ? Math.round(temp - 273) + ' \u00b0C' : '\u2013';
    $('rBright').textContent = S.light ? 'Daylight' : b < .4 ? 'Dark' : b < 1.5 ? 'Barely visible' : b < 8 ? 'Dim' : b < 60 ? 'Clear' : 'Bright';
    $('supplyNote').textContent = S.steady ? 'No ripple. Nothing like this existed in 1933.' : `Ripple of ${Math.round(pp)} V, which is ${(pp / volts() * 100).toFixed(2)}% of the beam voltage.`;
    $('expoNote').textContent = b > .01 ? `At this brightness a plate needs about ${fmtTime(Math.min(999, NEED * 2 / b))}. Long exposures smear, because the discharge never burns quite steadily.` : 'The screen is too dark to photograph.';
    $('status').textContent = S.light ? 'The same view through the best light microscope, enlarged to the same size. Nothing closer than about 200 nm can be told apart.'
      : burst > 0 ? 'Gas has burst into the discharge tube. The current jumps and the focus is lost for a few seconds.'
      : sp.gone ? 'The thread has burnt through. Swing in a fresh one, and spread the beam with the condenser.'
      : b < .4 ? (em() ? 'The screen is dark. Raise the condenser or the tube current, or weaken the projector.' : 'The screen is dark. Raise the tube current.')
      : Math.abs(O.defocus) * O.alpha * 1e6 > 4 * P.blur({ ...O, defocus: 0 }, O.alpha, O.spread) ? 'Out of focus. Adjust the ' + (em() ? 'objective, then the fine focus.' : 'coil 1 current.') : '';
  }
  const OUT = {
    kv: v => v + ' kV', ma: v => v.toFixed(1) + ' mA', cond: v => Math.round(v * 1000) + ' mA', obj: v => Math.round(v * 1000) + ' mA', proj: v => Math.round(v * 1000) + ' mA',
    fine: v => (v < 0 ? '\u2212' : '+') + Math.abs(v * 1000).toFixed(2) + ' mA', expo: v => fmtTime(Math.pow(10, v)),
    panx: v => shift(v), pany: v => shift(v)
  };
  const shift = v => (v < 0 ? '\u2212' : '') + (em() ? Math.abs(v).toFixed(1) + ' \u00b5m' : (Math.abs(v) * pan() / 1000).toFixed(2) + ' mm');
  function sync() {
    for (const k in OUT) { $(k).value = S[k]; $(k + 'Out').textContent = OUT[k](+S[k]); }
    $('supply').value = S.steady ? 1 : 0; $('spec').value = S.spec; $('inst').value = S.inst;
    $('light').setAttribute('aria-pressed', S.light); $('cut').checked = S.cut;
    $('screenTitle').textContent = S.light ? 'Light microscope, for comparison' : 'Final screen'; $('shoot').hidden = S.light;
  }
  // While a control is moving, pictures are drawn with fewer samples; the full picture follows a moment after it stops
  function update() { sync(); stale = true; quick = true; clearTimeout(settle); settle = setTimeout(() => { quick = false; stale = true; }, 180); clearLines(); }

  // ---- settings found by the ray trace
  function focus() {
    const i = P.focusCurrent(col, { ...coils(), cond: 0 }, volts(), 'obj', 'specimen', 'screen');
    if (i === null) return false;
    S.obj = Math.floor(i / .002) * .002; S.fine = i - S.obj; return true;
  }
  const strongest = () => { let top = [0, 0]; const L = col.lenses.proj; for (let i = .2; i <= L.max; i += .005) { const g = Math.abs(P.trace(col, { proj: i }, volts(), col.planes.mid, [col.planes.screen])[0].g); if (g > top[1]) top = [i, g]; } return Math.round(top[0] * 500) / 500; };
  function magnify(target) {                         // projector current, with the objective refocused, for a given total
    let lo = .3, hi = strongest();
    for (let n = 0; n < 9; n++) { S.proj = (lo + hi) / 2; focus(); if (Math.abs(P.optics(col, coils(), volts(), 1, true).M) < target) lo = S.proj; else hi = S.proj; }
    S.proj = Math.round((lo + hi) * 250) / 500; focus();
  }
  function setInstrument(key) {
    S.inst = key; col = P.COLUMNS[key]; S.kv = col.V / 1000; S.ma = 1; S.light = false; S.panx = S.pany = 0; burst = 0;
    for (const k of ['obj', 'proj']) $(k).max = col.lenses[k].max;
    $('spec').length = 0; for (const [k, v] of Object.entries(SPEC)) { const n = v[em() ? 'em' : 'bench']; if (n) $('spec').add(new Option(n, k)); }
    document.querySelectorAll('.em').forEach(e => e.hidden = !em()); $('midFig').hidden = !em();
    $('objName').textContent = em() ? 'Objective' : 'Coil 1'; $('projName').textContent = em() ? 'Projector' : 'Coil 2'; $('intro').textContent = INTRO[key];
    if (em()) { S.spec = 'cotton'; S.cond = .356; fresh(true); magnify(8000); }
    else { S.spec = 'mesh'; fresh(false); S.proj = Math.round(P.focusCurrent(col, {}, volts(), 'proj', 'mid', 'screen') * 500) / 500; focus(); }
    if (three) { three.setInstrument(key, { z: col.planes.screen, r: col.screen }); three.setCut(S.cut); }
    document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === 'whole'));
    update();
  }
  function beam() {
    beamStale = false; if (!three) return;
    const I = coils(), V = volts(), Z = col.planes, src = col.source, p0 = [], p1 = [], p2 = [], a = O.alpha, e = em();
    P.trace(col, { cond: I.cond }, V, src.z, [Z.specimen], p0); P.trace(col, { ...I, cond: 0 }, V, Z.specimen, [Z.mid], p1); P.trace(col, { ...I, cond: 0 }, V, Z.mid, [Z.screen], p2);
    const thin = (p, z0, r0, f, cap) => { const o = [[z0, Math.min(cap, r0)]], n = Math.max(1, Math.floor(p.length / 90)); for (let i = n - 1; i < p.length; i += n) o.push([p[i][0], Math.min(cap, f(p[i]))]); o.push([p[p.length - 1][0], Math.min(cap, f(p[p.length - 1]))]); return o; };
    three.setBeam([
      thin(p0, src.z, src.r, q => Math.hypot(q[1] * src.r, q[2] * src.theta), e ? 12 : 9),
      thin(p1, Z.specimen, Math.min(col.hole, O.lit), q => Math.abs(q[1]) * Math.min(col.hole, O.lit) + Math.abs(q[2]) * a, e ? 48 : 9),
      thin(p2, Z.mid, col.midHole, q => Math.abs(q[1]) * col.midHole + Math.abs(q[2]) * a / Math.abs(O.M1), e ? 88 : 68)
    ], Math.min(1, S.ma / 2));
  }

  // ---- controls
  for (const k in OUT) $(k).addEventListener('input', e => { S[k] = +e.target.value; update(); });
  $('supply').addEventListener('change', e => { S.steady = e.target.value === '1'; update(); });
  $('spec').addEventListener('change', e => { S.spec = e.target.value; fresh(false); update(); });
  $('inst').addEventListener('change', e => setInstrument(e.target.value));
  $('fresh').addEventListener('click', () => { fresh(false); update(); });
  $('auto').addEventListener('click', () => { if (!focus()) $('status').textContent = 'No current in range brings this to a focus.'; update(); });
  $('strong').addEventListener('click', () => { S.proj = strongest(); focus(); update(); });
  $('light').addEventListener('click', () => { S.light = !S.light; update(); });
  $('shoot').addEventListener('click', () => { quick = false; compute(); shoot(); });
  $('cut').addEventListener('change', e => { S.cut = e.target.checked; if (three) three.setCut(S.cut); });
  // The view buttons show which preset is on screen; turning the model by hand leaves none of them
  const views = document.querySelectorAll('[data-view]'), shown = n => views.forEach(b => b.setAttribute('aria-pressed', b.dataset.view === n));
  views.forEach(b => b.addEventListener('click', () => { if (three) three.view(b.dataset.view); shown(b.dataset.view); }));
  $('view').addEventListener('pointerdown', () => shown(''));
  document.querySelectorAll('[data-zoom]').forEach(b => b.addEventListener('click', () => three && three.zoom(+b.dataset.zoom)));
  const EXP = {
    focus() { S.spec = 'hole'; fresh(false); Object.assign(S, { ma: 2, cond: .345, obj: .5, fine: 0, proj: .7, steady: false }); },
    stages() { S.spec = 'hole'; fresh(false); S.ma = 2; S.cond = .35; S.fine = 0; for (let n = 0; n < 3; n++) { S.proj = P.focusCurrent(col, { obj: S.obj + S.fine }, volts(), 'proj', 'mid', 'screen'); const i = P.focusCurrent(col, { proj: S.proj }, volts(), 'obj', 'specimen', 'mid'); S.obj = Math.floor(i / .002) * .002; S.fine = i - S.obj; } },
    char() { S.spec = 'cotton'; fresh(false); S.cond = .356; },
    bright() { S.cond = Math.round(crossover[0] * 1000) / 1000; },
    ripple() { S.steady = true; },
    light() { if (S.spec !== 'cotton') { S.spec = 'cotton'; fresh(true); } S.light = true; },
    first() { setInstrument('bench1931'); }
  };
  document.querySelectorAll('[data-exp]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.exp; if (k !== 'first' && !em()) setInstrument('em1933');
    if (k !== 'light') S.light = false;
    EXP[k](); update(); $('sheet').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  }));

  // ---- start
  setInstrument('em1933');
  if (three) three.setScreen(scr);
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (!calm && em() && !S.light) {                                   // gas bursts in the discharge tube, every minute or two
      if (burst > 0) { burst -= dt; if (burst <= 0) { burst = 0; nextBurst = 60 + 60 * Math.random(); stale = true; } }
      else if ((nextBurst -= dt) <= 0) { burst = 2 + 3 * Math.random(); stale = true; }
    }
    const fresh_ = stale;
    if (stale) compute();
    if (now - lastHeat > 100) { heat(Math.min(.25, (now - lastHeat) / 1000)); lastHeat = now; }       // capped, so a tab left in the background does not age the specimen in one jump
    if (fresh_ || (!calm && !S.light && now - lastDraw > 70)) { draw(!calm, fresh_); lastDraw = now; }
    if (due || now - lastReport > 400) { report(); due = false; lastReport = now; }
    if (beamStale) beam();
    if (three) three.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__ruska = { S, optics: () => O, specimen: () => sp, volts, burstNow: () => { nextBurst = 0; }, bursting: () => burst, time: () => { const t = performance.now(); compute(); const a = performance.now(); draw(true, true); return [a - t, performance.now() - a]; } };          // for inspection from the console
})();
