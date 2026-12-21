// Runs in the browser through index.html, or with: node tests/check.js
const inNode = typeof module !== 'undefined', LOG = inNode ? console.log : (...a) => { document.getElementById('out').textContent += a.join(' ') + '\n'; };
const P = inNode ? require('../physics.js') : Physics; let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; LOG(c ? 'ok  ' : 'FAIL', n, x); };
const near = (a, b, t) => Math.abs(a - b) < t, f = (x, n = 3) => (+x).toFixed(n);

const c = P.COLUMNS.em1933, b = P.COLUMNS.bench1931, V = 75000, DEG = 180 / Math.PI;
ok('wavelength at 75 kV', near(P.wavelength(V), 4.32, .01) && near(P.ruskaWavelength(V) / P.wavelength(V), 1.034, .003), f(P.wavelength(V)) + ' pm; Ruska\'s formula gives ' + f(P.ruskaWavelength(V)));

{ // one lens alone, against Busch and Glaser
  const one = { lenses: { obj: { z: 0, S: 3, D: 3, N: 3000 } } }, L = one.lenses.obj, a = P.halfWidth(L), far = 3000;
  const run = I => { const path = []; const [e] = P.trace(one, { obj: I }, V, -far, [far], path); return { e, path }; };
  { const I = .04, { e } = run(I), ft = -1 / e.gp, fb = P.buschFocal(L, I, V); ok('weak lens follows Busch', near(ft / fb, 1, .01), f(ft, 1) + ' against ' + f(fb, 1) + ' mm'); }
  for (const I of [.5, .9, 1.2]) {
    const { e, path } = run(I), G = P.glaser(L, I, V), ft = -1 / e.gp;
    let zf = null; for (let i = 1; i < path.length && zf === null; i++) if (path[i - 1][1] > 0 && path[i][1] <= 0) zf = path[i - 1][0] + (path[i][0] - path[i - 1][0]) * path[i - 1][1] / (path[i - 1][1] - path[i][1]);
    ok('strong lens follows Glaser, k2 = ' + f(G.k2, 2), near(ft / G.projector, 1, .004) && near(zf, -a / Math.tan(Math.PI / G.omega), .004) && near(e.rot / G.turn, 1, .002),
      'f ' + f(ft) + ' against ' + f(G.projector) + ' mm; focus at ' + f(zf) + ' mm; image turned ' + f(e.rot * DEG, 1) + ' deg');
    ok('  rays keep their phase-space area', near(e.g * e.hp - e.gp * e.h, 1, 1e-6), (e.g * e.hp - e.gp * e.h).toFixed(9));
  }
  let best = 1e9; for (let I = .5; I < 2; I += .002) { const p = P.glaser(L, I, V).projector; if (p > 0 && p < best) best = p; }
  ok('shortest projector focal length is 1.47 half-widths', near(best / a, 1.4655, .002), f(best / a, 4));
}

{ // the 1933 column
  let top = [0, 0]; for (let i = .3; i <= 1.5; i += .004) { const m = P.trace(c, { proj: i }, V, c.planes.mid, [c.planes.screen])[0]; if (Math.abs(m.g) > Math.abs(top[1])) top = [i, m.g]; }
  const I = { cond: 0, obj: 0, proj: top[0] }; I.obj = P.focusCurrent(c, I, V, 'obj', 'specimen', 'screen');
  const o = P.optics(c, I, V, 1, false), fo = P.glaser(c.lenses.obj, I.obj, V).immersed;
  ok('objective focal length near the 6 mm Ruska gives', near(fo, 5.7, .5), f(fo, 2) + ' mm at ' + f(I.obj) + ' A');
  ok('first stage near the 85 times Ruska gives', near(Math.abs(o.M1), 83, 5), f(o.M1, 1));
  ok('strongest total near the 12 200 times Ruska gives', near(Math.abs(o.M) / 12200, 1, .03), f(o.M, 0) + ', image turned ' + f(o.turn * DEG % 360, 0) + ' deg');
  ok('in focus', Math.abs(o.defocus) < 1e-9);
  const rel = (1 + V / 510998.95) / (1 + V / 1021997.9);
  ok('chromatic constant: Scherzer integral against a retrace at higher voltage', near(Math.abs(o.chromatic) / rel / o.Cc, 1, .02), f(o.Cc, 2) + ' against ' + f(Math.abs(o.chromatic) / rel, 2) + ' mm');
  ok('spherical constant is positive and a few focal lengths at most', o.Cs > 0 && o.Cs < 4 * fo, f(o.Cs, 2) + ' mm');
  const I2 = { ...I }; for (let n = 0; n < 4; n++) { I2.proj = P.focusCurrent(c, I2, V, 'proj', 'mid', 'screen'); I2.obj = P.focusCurrent(c, I2, V, 'obj', 'specimen', 'mid'); } const o2 = P.optics(c, I2, V, 1, false);
  ok('total equals the product of the stages when each stage is in focus on its own screen', near(o2.M / (o2.M1 * o2.mid.M), 1, 1e-4), f(o2.M1, 1) + ' x ' + f(o2.mid.M, 1));
  I.proj = .6; I.obj = P.focusCurrent(c, I, V, 'obj', 'specimen', 'screen'); const o3 = P.optics(c, I, V, 1, false);
  ok('a weaker projector reaches 8000 times and below', Math.abs(o3.M) < 8000, f(o3.M, 0));
  ok('supply ripple at 1 mA', near(P.ripple(c, 1), 299, 2), f(P.ripple(c, 1), 0) + ' V peak to peak');
  I.proj = top[0]; I.obj = P.focusCurrent(c, I, V, 'obj', 'specimen', 'screen'); I.cond = .35;
  const q = P.optics(c, I, V, 1, false), s = P.optics(c, I, V, 1, true), w = 2.56 * P.blur(q, q.alpha, q.spread), ws = 2.56 * P.blur(s, s.alpha, s.spread);
  ok('edge width has the order of the 25 nm Ruska measured, and ripple sets it', w > 8 && w < 80 && ws < w / 2, f(w, 0) + ' nm, or ' + f(ws, 1) + ' nm from a steady supply');
}

{ // equation 1 of the 1934 paper
  const l = 808, f1 = 6, f2 = 3, s = P.bestSplit(l, f1, f2); let best = [0, 0];
  for (let l1 = 100; l1 < 700; l1 += .5) { const m = (l1 / f1 - 1) * ((l - l1) / f2 - 1); if (m > best[1]) best = [l1, m]; }
  ok('Ruska\'s best division of the column', near(best[0], s.l1, .6) && near(best[1] / (s.m1 * s.m2), 1, 1e-4), 'l1 = ' + f(s.l1, 1) + ' mm, ' + f(s.m1, 1) + ' x ' + f(s.m2, 1));
}

{ // the 1931 apparatus: one geometry must give all three published magnifications
  const Vb = b.V, i1 = P.focusCurrent(b, {}, Vb, 'obj', 'specimen', 'screen'), ma = P.trace(b, { obj: i1 }, Vb, b.planes.specimen, [b.planes.screen])[0].g;
  const i2 = P.focusCurrent(b, {}, Vb, 'proj', 'mid', 'screen'), mb = P.trace(b, { proj: i2 }, Vb, b.planes.mid, [b.planes.screen])[0].g;
  const i3 = P.focusCurrent(b, { proj: i2 }, Vb, 'obj', 'specimen', 'screen'), o = P.optics(b, { obj: i3, proj: i2 }, Vb, 1, false);
  ok('1931: coil 1 alone, 13 times', near(Math.abs(ma), 13, .3), f(ma, 2));
  ok('1931: coil 2 alone, 4.8 times', near(Math.abs(mb), 4.8, .1), f(mb, 2));
  ok('1931: both coils, 17.4 times', near(Math.abs(o.M), 17.4, .5), f(o.M, 2) + ' = ' + f(o.M1, 2) + ' x ' + f(o.mid.M, 2));
}

{ // matter
  const M = P.MATTER;
  ok('stopping power at 100 keV', near(P.stopping(M.Al, 1e5) / 3.18, 1, .02) && near(P.stopping(M.carbon, 1e5) / 3.67, 1, .02), f(P.stopping(M.Al, 1e5)) + ' and ' + f(P.stopping(M.carbon, 1e5)) + ' MeV cm2/g');
  const al = P.passed(M.Al, .8, V, c.aperture), ch = P.passed(M.carbon, .3, V, c.aperture);
  ok('0.8 um aluminium is nearly opaque, a 0.3 um charred thread is grey', al < .1 && ch > .15 && ch < .6, f(al) + ' and ' + f(ch));
  const tf = P.temperature('fibre', M.cellulose, 5, 1000, V, 50), ta = P.temperature('foil', M.Al, .8, 1000, V, 50);
  ok('a cotton fibre chars where a foil on the same stop stays cool', tf > M.cellulose.fail && ta < 320, f(tf, 0) + ' K and ' + f(ta, 1) + ' K');
  ok('no beam, no heating', near(P.temperature('foil', M.Al, .8, 0, V, 50), 293, .01));
}
LOG(bad ? bad + ' FAILED' : 'all passed');
