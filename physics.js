/* Electron optics of Ruska's 1933 microscope and the 1931 Knoll-Ruska two-stage apparatus.
   z runs down the column in mm, from the top of the cathode shield. Fields in tesla, potentials in volts,
   angles in radians. Each lens has a bell-shaped axial field B(z) = B0 / (1 + ((z - z0)/a)^2). */
(function (root) {
  const E_M = 1.75882e11, MC2 = 510998.95, PLANCK = 6.62607e-34, QE = 1.602177e-19, ME = 9.10938e-31, MU0 = 4e-7 * Math.PI, SIGMA = 5.6704e-8;

  const vstar = V => V * (1 + V / (2 * MC2));                                   // relativistic accelerating potential
  const wavelength = V => PLANCK / Math.sqrt(2 * ME * QE * vstar(V)) * 1e12;    // pm
  const ruskaWavelength = V => Math.sqrt(150 / V) * 100;                        // pm; equation 4 of the 1934 paper

  // ---- lenses
  // S = gap between the iron faces, D = bore, both mm. N = turns. The field half-width and peak follow
  // the usual estimates for an unsaturated iron circuit, and the peak levels off as the iron saturates.
  const span = L => Math.hypot(L.S, Math.sqrt(.45) * L.D);                      // mm
  const halfWidth = L => .485 * span(L);
  const peak = (L, I) => { const b = MU0 * L.N * I / (span(L) * 1e-3); return L.sat ? L.sat * Math.tanh(b / L.sat) : b; };

  const COLUMNS = {
    // Heights from the 1976 redrawn cross-section, scaled so cathode shield to cassette floor is 1.20 m as the 1934 paper states.
    em1933: {
      name: 'Ruska\u2019s 1933 microscope', V: 75000,
      source: { z: 135, r: .1, theta: .011 },                  // crater radius mm, half-angle passed by the anode stop
      lenses: {
        cond: { z: 265, S: 10, D: 30, N: 3000, max: 1 },       // no pole pieces
        obj:  { z: 381.6, S: 5, D: 5, N: 3000, sat: 2, max: 1.5 },
        proj: { z: 862.45, S: 2.5, D: 3, N: 3000, sat: 2, max: 1.5 }
      },
      planes: { specimen: 377, mid: 860, screen: 1185 },
      hole: .05, midHole: .4, aperture: .25 / 6,               // specimen stop radius mm, screen hole radius mm, objective half-angle (0.5 mm stop at f = 6 mm)
      screen: 50, capacitance: 33.4e-9                         // screen radius mm; 30 000 cm of smoothing capacitance
    },
    // Only the three published magnifications (13, 4.8 and 17.4) fix this geometry. The overall scale is assumed.
    bench1931: {
      name: 'Knoll and Ruska\u2019s 1931 apparatus', V: 50000,
      source: { z: 60, r: .5, theta: .012 },
      lenses: {
        obj:  { z: 248.2, S: 20, D: 30, N: 1500, max: 2 },     // coil 1, iron-clad, no pole pieces
        proj: { z: 509.7, S: 20, D: 30, N: 1500, max: 2 }        // coil 2
      },
      planes: { specimen: 200, mid: 429.5, screen: 900 },
      hole: 4, midHole: 6, aperture: .02,
      screen: 60, capacitance: 33.4e-9
    }
  };

  function field(col, I, z) {
    let b = 0;
    for (const k in col.lenses) { const L = col.lenses[k], i = I[k]; if (!i) continue; const u = (z - L.z) / halfWidth(L); b += peak(L, i) / (1 + u * u); }
    return b;
  }
  function fieldSlope(col, I, z) {                       // dB/dz, tesla per mm
    let s = 0;
    for (const k in col.lenses) { const L = col.lenses[k], i = I[k]; if (!i) continue; const a = halfWidth(L), u = (z - L.z) / a, q = 1 + u * u; s -= 2 * peak(L, i) * u / (a * q * q); }
    return s;
  }

  /* Paraxial rays in the frame that turns with the image: r'' = -(e B^2 / 8 m V*) r.
     Two rays leave the plane z0: g starts at height 1 parallel to the axis, h starts on the axis with slope 1.
     A point at height x sending a ray at angle t arrives at g x + h t, so g is the magnification where h = 0.
     Also sums the image rotation and the chromatic and spherical aberration integrals (Scherzer's form). */
  function trace(col, I, V, z0, targets, path) {
    const vs = vstar(V), kq = E_M / (8 * vs) * 1e-6, rk = Math.sqrt(kq), em = E_M / vs * 1e-6;
    const lens = Object.values(col.lenses);
    let g = 1, gp = 0, h = 0, hp = 1, rot = 0, cc = 0, cs = 0, z = z0;
    const out = [];
    const step = (y, p, d, k0, k1, k2) => {
      const a1 = p, b1 = -k0 * y, a2 = p + d / 2 * b1, b2 = -k1 * (y + d / 2 * a1), a3 = p + d / 2 * b2, b3 = -k1 * (y + d / 2 * a2), a4 = p + d * b3, b4 = -k2 * (y + d * a3);
      return [y + d / 6 * (a1 + 2 * a2 + 2 * a3 + a4), p + d / 6 * (b1 + 2 * b2 + 2 * b3 + b4)];
    };
    const terms = () => { const b = field(col, I, z), s = fieldSlope(col, I, z), h2 = h * h; return [kq * b * b * h2, em / 16 * (3 / 8 * em * b * b * b * b * h2 * h2 + s * s * h2 * h2 - b * b * h2 * hp * hp)]; };
    for (const zt of targets) {
      while (z < zt - 1e-9) {
        let d = 4; for (const L of lens) d = Math.min(d, .03 * (halfWidth(L) + Math.abs(z - L.z)));
        d = Math.min(d, zt - z);
        const b0 = field(col, I, z), b1 = field(col, I, z + d / 2), b2 = field(col, I, z + d), t0 = terms();
        [g, gp] = step(g, gp, d, kq * b0 * b0, kq * b1 * b1, kq * b2 * b2);
        [h, hp] = step(h, hp, d, kq * b0 * b0, kq * b1 * b1, kq * b2 * b2);
        rot += rk * d * (b0 + 4 * b1 + b2) / 6; z += d;
        const t1 = terms(); cc += d * (t0[0] + t1[0]) / 2; cs += d * (t0[1] + t1[1]) / 2;
        if (path) path.push([z, g, h]);
      }
      out.push({ z: zt, g, gp, h, hp, rot, cc, cs });
    }
    return out;
  }

  // ---- closed forms, used by the checks and the readouts
  const lensK2 = (L, I, V) => E_M * Math.pow(peak(L, I) * halfWidth(L) * 1e-3, 2) / (8 * vstar(V));
  // Busch's weak-lens focal length, mm: 1/f = (e / 8 m V*) times the integral of B^2
  const buschFocal = (L, I, V) => 1 / (lensK2(L, I, V) * Math.PI / (2 * halfWidth(L)));
  // Glaser's exact results for the bell field: focal length for an object inside the field, and for one far outside it
  function glaser(L, I, V) {
    const k2 = lensK2(L, I, V), w = Math.sqrt(1 + k2), a = halfWidth(L);
    return { k2, omega: w, immersed: a / Math.sin(Math.PI / w), projector: -w * a / Math.sin(Math.PI * w), turn: Math.sqrt(k2) * Math.PI };
  }
  // Equation 1 of the 1934 paper: the stage magnifications and lengths that give the most from a column of length l
  const bestSplit = (l, f1, f2) => ({ m1: (l - f1 - f2) / (2 * f1), m2: (l - f1 - f2) / (2 * f2), l1: (l + f1 - f2) / 2, l2: (l - f1 + f2) / 2 });

  // Lowest current in one lens that brings plane `from` to a focus on plane `to`
  function focusCurrent(col, I, V, key, from, to) {
    const P = col.planes, f = i => trace(col, { ...I, [key]: i }, V, P[from], [P[to]])[0].h, top = col.lenses[key].max;
    const sign = Math.sign(f(0)); let lo = 0, hi = 0;
    for (let i = top / 300; i <= top; i += top / 300) { if (f(i) * sign < 0) { hi = i; break; } lo = i; }
    if (!hi) return null;
    for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; if (f(m) * sign < 0) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }

  // ---- supply
  // Full-wave rectified mains into a smoothing capacitor: peak-to-peak ripple in volts
  const ripple = (col, mA, hz = 50) => mA * 1e-3 / (2 * hz * col.capacitance);

  // ---- matter
  // Z/A, mean excitation energy eV, density g/cm3, radiation length g/cm2, conductivity W/m/K, the temperature K at which it fails
  const MATTER = {
    Al:        { name: 'aluminium', za: 13 / 26.982, I: 166, rho: 2.70, X0: 24.01, k: 237, fail: 933 },
    Au:        { name: 'gold', za: 79 / 196.97, I: 790, rho: 19.3, X0: 6.46, k: 318, fail: 1337 },
    Pt:        { name: 'platinum', za: 78 / 195.08, I: 790, rho: 21.45, X0: 6.54, k: 72, fail: 2041 },
    carbon:    { name: 'charred fibre', za: 6 / 12.011, I: 78, rho: 1.8, X0: 42.7, k: 5, fail: 3900 },
    cellulose: { name: 'cotton', za: 86 / 162.14, I: 77, rho: 1.5, X0: 40.5, k: .2, fail: 520 }
  };
  // Bethe's collision stopping power for electrons, MeV cm2/g
  function stopping(m, V) {
    const t = V / MC2, b2 = 1 - 1 / ((t + 1) * (t + 1)), i = m.I / MC2;
    return .153536 / b2 * m.za * (Math.log(t * t * (t + 2) / (2 * i * i)) + 1 - b2 + (t * t / 8 - (2 * t + 1) * Math.LN2) / ((t + 1) * (t + 1)));
  }
  const energyLoss = (m, um, V) => Math.min(V, stopping(m, V) * 1e6 * m.rho * um * 1e-4);        // eV lost crossing um micrometres
  // Width of the angular spread after many small deflections (Highland's formula), radians in one plane
  function scatterWidth(m, um, V) {
    if (um <= 0) return 0;
    const pc = Math.sqrt(V * V + 2 * V * MC2), bcp = pc * pc / (V + MC2) * 1e-6, x = um * 1e-4 * m.rho / m.X0;
    return 13.6 / bcp * Math.sqrt(x) * Math.max(.3, 1 + .038 * Math.log(x));
  }
  // Share of the electrons leaving a layer that still pass a stop of half-angle alpha
  const passed = (m, um, V, alpha) => { const w = scatterWidth(m, um, V); return w ? 1 - Math.exp(-alpha * alpha / (2 * w * w)) : 1; };

  /* Steady temperature, kelvin, of a specimen held across a stop of radius b micrometres and lit evenly.
     J = current density A/m2. A foil conducts to the rim all round; a fibre only through its two ends.
     Both also radiate. size = foil thickness or fibre diameter, micrometres. */
  function temperature(kind, m, size, J, V, b, T0 = 293) {
    const s = size * 1e-6, r = b * 1e-6, fibre = kind === 'fibre';
    const p = J * energyLoss(m, fibre ? size * Math.PI / 4 : size, V);          // W per m2 of lit face
    const cond = fibre ? Math.PI * s * m.k / (2 * r * r) : 4 * m.k * s / (r * r), rad = (fibre ? Math.PI : 2) * .5 * SIGMA;   // per m2 of lit face, per kelvin (and per K^4)
    let lo = T0, hi = 2e4;
    for (let n = 0; n < 60; n++) { const T = (lo + hi) / 2; if (cond * (T - T0) + rad * (T ** 4 - T0 ** 4) > p) hi = T; else lo = T; }
    return (lo + hi) / 2;
  }

  /* Everything the screens need, for lens currents I (amperes), voltage V, tube current mA.
     steady = true removes the supply ripple. Blurs are lengths at the specimen per radian of beam angle. */
  function optics(col, I, V, mA, steady) {
    const P = col.planes, dv = 1e-3, Ii = { ...I, cond: 0 };      // iron-clad coils: the condenser field does not reach the imaging lenses
    // The aberration constants are those of the first lens, so their integrals stop halfway to the second
    const [ab, a, b] = trace(col, Ii, V, P.specimen, [(P.specimen + P.mid) / 2, P.mid, P.screen]);
    const [, b2] = trace(col, Ii, V * (1 + dv), P.specimen, [P.mid, P.screen]);
    const [m] = trace(col, Ii, V, P.mid, [P.screen]);
    const [s] = trace(col, { cond: I.cond }, V, col.source.z, [P.specimen]);
    const R = Math.hypot(s.g * col.source.r, s.h * col.source.theta);            // lit radius at the specimen, mm
    const pp = steady ? 0 : ripple(col, mA);
    return {
      M1: a.g, M: b.g, turn1: a.rot, turn: b.rot,
      defocus: b.h / b.g, defocus1: a.h / a.g, chromatic: (b2.h / b2.g - b.h / b.g) / dv, Cs: ab.cs, Cc: ab.cc,
      mid: { M: m.g, defocus: m.h / m.g, turn: m.rot },
      lit: R, alpha: col.source.r * col.source.theta / R, J: .1 * mA * 1e-3 / (Math.PI * R * R * 1e-6),   // a tenth of the tube current is assumed to pass the anode stop
      ripple: pp, spread: Math.hypot(pp / Math.sqrt(12), 15) / V, lambda: wavelength(V)
    };
  }
  /* Blur at the specimen, nm, for a beam of half-angle alpha and relative energy spread. Each cause spreads a point
     into a disc; the result is the width (standard deviation along one direction) of the equivalent smooth blur,
     which is half the combined disc radius. An edge then rises from 10% to 90% over 2.56 times this. */
  function blur(o, alpha, spread) {
    return .5e6 * Math.hypot(o.defocus * alpha, o.chromatic * alpha * spread, o.Cs * alpha ** 3 / 4, .61 * o.lambda * 1e-9 / alpha);
  }

  const api = { vstar, wavelength, ruskaWavelength, span, halfWidth, peak, COLUMNS, field, fieldSlope, trace, lensK2, buschFocal, glaser, bestSplit, focusCurrent, ripple, MATTER, stopping, energyLoss, scatterWidth, passed, temperature, optics, blur };
  if (typeof module !== 'undefined') module.exports = api; else root.Physics = api;
})(this);
