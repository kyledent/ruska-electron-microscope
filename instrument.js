/* 3D models of the 1933 microscope and the 1931 apparatus. 1 unit = 1 cm, column axis on x = z = 0, table top at y = 0.
   Parts are given in the column's own measure: z in mm down from the top, r in mm from the axis. */
function buildInstrument(canvas) {
  const T = THREE, H = Math.PI / 2;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .85;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, 2, 1500);

  // Studio light boxes, for reflections in the metal
  const env = new T.Scene();
  const box = (c, p, s) => { const m = new T.Mesh(new T.BoxGeometry(...s), new T.MeshBasicMaterial({ color: c })); m.position.set(...p); env.add(m); };
  env.add(new T.Mesh(new T.SphereGeometry(50, 16, 12), new T.MeshBasicMaterial({ color: 0x50585c, side: T.BackSide })));
  const hot = new T.Color(3.4, 3.4, 3.4);
  box(hot, [0, 30, 0], [26, 1, 18]); box(hot, [-32, 10, -14], [1, 24, 14]);
  box(new T.Color(2, 2.1, 2.3), [18, 8, -34], [18, 16, 1]); box(0x1a1410, [0, -30, 0], [60, 1, 60]);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(env, .03).texture;
  const sun = new T.DirectionalLight(0xfff4e2, 1.4);
  sun.position.set(-90, 220, 160); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 150, bottom: -90, near: 20, far: 520 });
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .3;
  const fill = new T.DirectionalLight(0xdfe8ff, .55); fill.position.set(60, 40, 220);
  scene.add(sun, fill, new T.AmbientLight(0xffffff, .14));

  // The cut removes everything in front of the axis from the shell parts. Inner parts are never cut.
  const cutPlane = new T.Plane(new T.Vector3(0, 0, -1), 0), shells = [];
  const shell = o => { const m = new T.MeshStandardMaterial({ ...o, side: T.DoubleSide, clipShadows: true }); shells.push(m); return m; };
  const std = o => new T.MeshStandardMaterial(o);
  const M = {
    steel: shell({ color: 0xa9aeb0, metalness: 1, roughness: .38 }),
    black: shell({ color: 0x15181a, metalness: .4, roughness: .45, envMapIntensity: .6 }),
    brass: shell({ color: 0xa87526, metalness: 1, roughness: .3 }),
    porcelain: shell({ color: 0xe6e0d0, roughness: .35, envMapIntensity: .5 }),
    alu: shell({ color: 0xc9cdd0, metalness: 1, roughness: .3 }),
    copper: shell({ color: 0xa2552a, metalness: .8, roughness: .5 }),
    glassCut: shell({ color: 0xd4e6e2, transparent: true, opacity: .45, roughness: .08 }),
    iron: std({ color: 0x4d5357, metalness: 1, roughness: .45 }),
    bright: std({ color: 0xd6dadc, metalness: 1, roughness: .2 }),
    brassIn: std({ color: 0xa87526, metalness: 1, roughness: .3 }),
    rubber: std({ color: 0xb9ad93, roughness: .8 }),
    cable: std({ color: 0x1b1b1b, roughness: .6 }),
    frame: std({ color: 0x23282b, metalness: .5, roughness: .55 }),
    wood: std({ color: 0x6b4a2c, roughness: .7 }),
    mirror: std({ color: 0xf2f6f8, metalness: 1, roughness: .04, side: T.DoubleSide }),
    glow: new T.MeshBasicMaterial({ color: 0x8fb4ff })
  };
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
  };
  const C = (r, h, n = 40) => new T.CylinderGeometry(r, r, h, n), B = (w, h, d) => new T.BoxGeometry(w, h, d);

  /* A turned part from its outline corners [r, z] in mm. Each corner is given a small flat so that long faces shade flat. */
  function turned(g, top, corners, mat, seg = 64) {
    const pts = [], n = corners.length, e = .4;
    for (let i = 0; i < n; i++) {
      const a = corners[i], b = corners[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, k = Math.min(e, l / 3);
      pts.push(new T.Vector2(Math.max(0, a[0] + ux * k) / 10, (top - a[1] - uz * k) / 10), new T.Vector2(Math.max(0, b[0] - ux * k) / 10, (top - b[1] + uz * k) / 10));
    }
    pts.push(pts[0].clone());
    return add(g, new T.LatheGeometry(pts, seg), mat);
  }
  const ring = (g, top, ro, ri, z0, z1, mat) => turned(g, top, [[ri, z0], [ro, z0], [ro, z1], [ri, z1]], mat);
  // A side branch at height z, pointing along `angle` (0 = right, 90 = towards the viewer, 180 = left), from radius r0 outwards
  function branch(g, top, z, angle, r0, len, r, mat, cap) {
    const p = new T.Group(); p.position.y = (top - z) / 10; p.rotation.y = -angle * Math.PI / 180; g.add(p);
    add(p, new T.CylinderGeometry(r / 10, r / 10, len / 10, 40, 1, true), mat, (r0 + len / 2) / 10, 0, 0, 0, 0, H);
    add(p, C((r + 5) / 10, 1.2), M.brass, (r0 + len) / 10, 0, 0, 0, 0, H);
    if (cap) add(p, C(r / 10, .4), cap, (r0 + len + 3) / 10, 0, 0, 0, 0, H);
    return p;
  }
  function hose(g, pts, r = .7, mat = M.rubber) { return add(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 40, r, 10), mat); }
  // Coil in its iron jacket: jacket, end plates, core tube, winding, two union nuts, a terminal block and water nipples
  function coil(g, top, z0, z1, ro, bore, hoses) {
    turned(g, top, [[ro - 5, z0 + 5], [ro, z0 + 5], [ro, z1 - 5], [ro - 5, z1 - 5]], M.black);
    ring(g, top, ro - 2, bore, z0, z0 + 6, M.black); ring(g, top, ro - 2, bore, z1 - 6, z1, M.black);
    ring(g, top, bore + 4, bore, z0 + 6, z1 - 6, M.black);
    ring(g, top, ro - 7, bore + 6, z0 + 9, z1 - 9, M.copper);
    ring(g, top, ro + 4, ro - 6, z0 - 6, z0 + 7, M.brass); ring(g, top, ro + 4, ro - 6, z1 - 7, z1 + 6, M.brass);
    const y = (top - (z0 + z1) / 2) / 10;
    add(g, B(2.4, 3.4, 3), M.black, -(ro + 10) / 10, y, -2);
    if (hoses) for (const s of [-1, 1]) {
      add(g, C(.6, 2.4, 16), M.brassIn, (ro + 10) / 10, y + s * 1.6, -2.5, 0, 0, H);
      hose(g, [[(ro + 20) / 10, y + s * 1.6, -2.5], [ro / 10 + 9, y + s * 1.6 - 2, -5], [ro / 10 + 16, y - 14 + s * 2, -12], [ro / 10 + 20, y - 34, -22 - s * 2]]);
    }
  }

  // ===== 1933 microscope. Heights from the 1976 redrawn section; cathode shield to cassette floor is 1.20 m. =====
  const em = new T.Group(), TOP = 1200; scene.add(em);
  {
    const g = em, y = z => (TOP - z) / 10;
    // discharge tube: shield, porcelain insulator, aluminium cathode, anode tube with its stop
    turned(g, TOP, [[0, 0], [70, 0], [108, 14], [113, 28], [104, 42], [46, 46], [38, 52], [0, 52]], M.alu);
    ring(g, TOP, 38, 23, 46, 214, M.porcelain);
    turned(g, TOP, [[0, 52], [22, 52], [22, 112], [9, 122], [9, 135], [0, 135]], M.bright, 40);
    ring(g, TOP, 15, 12.5, 122, 216, M.iron); ring(g, TOP, 15, 1.5, 214, 218, M.iron);
    ring(g, TOP, 50, 15, 210, 226, M.steel); ring(g, TOP, 54, 38, 200, 214, M.brass);
    add(g, C(.5, 3, 12), M.brassIn, -6.2, y(218), 0, 0, 0, H);
    coil(g, TOP, 228, 308, 64, 16, true);
    // specimen chamber with its drive, window and air valve
    ring(g, TOP, 64, 58, 312, 368, M.steel); ring(g, TOP, 62, 12, 308, 314, M.steel); ring(g, TOP, 62, 6, 366, 371, M.steel);
    const drive = branch(g, TOP, 340, 0, 60, 26, 13, M.steel);
    add(drive, C(.7, 9, 16), M.bright, 9.5, 0, 0, 0, 0, H); add(drive, C(2.6, 1.2, 32), M.cable, 14.5, 0, 0, 0, 0, H); add(drive, C(.45, 5.6, 12), M.bright, 14.5, 0, 0);
    branch(g, TOP, 340, 180, 60, 16, 14, M.steel, M.glassCut);
    add(g, C(.7, .3, 20), M.mirror, -2.6, y(340), 0, 0, 0, -.8);
    const wheel = new T.Group(); wheel.position.set(1.5, y(372.5), 0); g.add(wheel);
    add(wheel, C(2.3, .25, 48), M.brassIn);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(wheel, C(.32, .34, 16), M.bright, -1.5 * Math.cos(a), 0, 1.5 * Math.sin(a)); }
    add(g, new T.CylinderGeometry(.5, 1.1, .7, 24), M.brassIn, 3.9, y(366), 0, 0, 0, H);
    add(g, C(.3, 2.4, 12), M.bright, 5, y(366), 0, 0, 0, H);
    // objective coil and its pole pieces, pushed up towards the specimen
    coil(g, TOP, 372, 455, 66, 16, true);
    ring(g, TOP, 16, 10, 378, 398, M.brassIn);
    turned(g, TOP, [[1.6, 377.6], [5, 377.6], [10, 384], [10, 380.4], [1.6, 380.4]], M.iron, 32);
    turned(g, TOP, [[1.6, 385.4], [10, 385.4], [10, 392], [6, 392], [1.6, 388]], M.iron, 32);
    // tubes, with their side branches
    ring(g, TOP, 55, 50, 455, 655, M.steel); ring(g, TOP, 60, 50, 648, 662, M.brass);
    ring(g, TOP, 55, 50, 655, 857, M.steel);
    for (const a of [0, 90, 180]) branch(g, TOP, 615, a, 53, 20, 22, M.steel, M.glassCut);
    branch(g, TOP, 815, 0, 53, 20, 22, M.steel, M.glassCut); branch(g, TOP, 815, 90, 53, 20, 22, M.steel, M.glassCut);
    const test = branch(g, TOP, 815, 180, 53, 20, 14, M.steel);
    add(test, new T.CylinderGeometry(1, 1, 11, 20), M.glassCut, 13, 0, 0, 0, 0, H); add(test, new T.SphereGeometry(1, 16, 12), M.glassCut, 18.5, 0, 0);
    add(g, C(1.2, .12, 24), M.mirror, -1.9, y(815), 0, 0, 0, -.8);
    // screen with the hole, on the first projector pole piece
    add(g, new T.RingGeometry(.05, 1.4, 48), new T.MeshBasicMaterial({ color: 0x4d73c9, side: T.DoubleSide }), 0, y(859.6), 0, -H);
    coil(g, TOP, 858, 940, 66, 16, true);
    ring(g, TOP, 16, 10, 859.8, 880, M.brassIn);
    turned(g, TOP, [[1.5, 860.4], [10, 860.4], [10, 861.2], [1.5, 861.2]], M.iron, 32);
    turned(g, TOP, [[1.5, 863.7], [10, 863.7], [10, 872], [9, 872]], M.iron, 32);
    // end tube: pump branch, camera window, mirror, two screen knobs, cassette
    ring(g, TOP, 50, 45, 940, 976, M.steel);
    turned(g, TOP, [[45, 972], [96, 972], [96, 1200], [0, 1200], [0, 1194], [90, 1194], [90, 978], [45, 978]], M.steel);
    ring(g, TOP, 104, 96, 1150, 1162, M.steel);
    branch(g, TOP, 1030, 0, 94, 22, 28, M.steel, M.glassCut); branch(g, TOP, 1030, 90, 94, 22, 28, M.steel, M.glassCut);
    const pump = branch(g, TOP, 1030, 180, 94, 70, 28, M.steel);
    add(pump, C(4.6, 9, 32), M.steel, 21, 0, 0, H); add(pump, C(1, 12, 16), M.brass, 21, 0, 0, H); add(pump, B(6, 1, 1.4), M.brass, 21, 0, 6.4);
    hose(g, [[-25.5, y(1030), 0], [-34, y(1030), 0], [-42, y(1030) - 3, -3], [-46, 4, -8]], 2.6, M.steel);
    add(g, C(7, 44, 32), M.frame, -46, -22, -8); add(g, C(8, 3, 32), M.frame, -46, 1, -8); add(g, C(9, 8, 32), M.frame, -46, -48, -8);
    add(g, C(2.7, .14, 40), M.mirror, -4.2, y(1036), 0, 0, 0, -.78);
    for (const s of [-1, 1]) { const k = branch(g, TOP, 1156, s > 0 ? 0 : 180, 100, 10, 7, M.steel); add(k, new T.CylinderGeometry(.9, 1.5, 3, 20), M.brass, 12.5, 0, 0, 0, 0, -H); }
    // plate camera at the side window, on its own stand
    const cam = new T.Group(); cam.position.set(17, y(1030), 0); g.add(cam);
    for (let i = 0; i < 7; i++) add(cam, C(3.6 + i * .32, .9, 4), M.cable, i * .9, 0, 0, Math.PI / 4, 0, H);
    add(cam, B(1.4, 12, 12), M.wood, 7, 0, 0); add(cam, C(.9, y(1030), 12), M.frame, 7, -y(1030) / 2, 0);
    add(g, C(.4, 26, 12), M.cable, 0, 132, 0); hose(g, [[0, 144, 0], [1, 149, -3], [8, 152, -14], [30, 150, -45], [70, 130, -90]], .4, M.cable);
    // table frame of steel angle
    add(g, B(72, 1.2, 46), M.frame, -6, -.6, 2);
    for (const [x, z] of [[-40, -19], [28, -19], [-40, 23], [28, 23]]) add(g, B(2.4, 62, 2.4), M.frame, x, -32, z);
    for (const z of [-19, 23]) add(g, B(68, 2.4, 1.2), M.frame, -6, -46, z);
    for (const x of [-40, 28]) add(g, B(1.2, 2.4, 42), M.frame, x, -46, 2);
    add(g, B(14, 5, 10), M.wood, 22, 2.5, -12); for (const x of [18, 22, 26]) add(g, C(1.1, 1.4, 20), M.cable, x, 5.6, -12);
  }

  // ===== 1931 apparatus, from Ruska's sketch of 9 March 1931. Only its proportions are known. =====
  const bench = new T.Group(), BT = 950; bench.visible = false; scene.add(bench);
  {
    const g = bench, y = z => (BT - z) / 10;
    ring(g, BT, 30, 26, 0, 150, M.glassCut); ring(g, BT, 34, 0, -8, 4, M.brass); ring(g, BT, 34, 9, 146, 160, M.brass);
    turned(g, BT, [[0, 4], [14, 4], [14, 52], [6, 60], [0, 60]], M.bright, 32);
    ring(g, BT, 12, 9, 160, 470, M.brass);
    ring(g, BT, 22, 12, 192, 204, M.brass);                                    // platinum mesh holder
    for (const [z, r] of [[248.2, 46], [509.7, 60]]) { ring(g, BT, r, 12, z - 22, z + 22, M.black); ring(g, BT, r - 5, 16, z - 17, z + 17, M.copper); add(g, B(2, 3, 3), M.black, -(r + 8) / 10, y(z), -2); }
    ring(g, BT, 22, 12, 423, 435, M.brass);                                    // bronze mesh holder
    ring(g, BT, 12, 9, 470, 560, M.brass); ring(g, BT, 80, 9, 556, 566, M.brass);
    turned(g, BT, [[70, 562], [75, 562], [75, 930], [0, 930], [0, 924], [70, 924]], M.steel);
    ring(g, BT, 86, 75, 926, 940, M.brass);
    branch(g, BT, 760, 90, 73, 16, 26, M.steel, M.glassCut); branch(g, BT, 700, 180, 73, 40, 12, M.steel);
    add(g, B(40, 1.4, 34), M.wood, 0, -.7, 0); add(g, C(.4, 20, 12), M.cable, 0, 104, 0);
  }

  // glowing parts shared by both: beam and final screen
  const beamMat = new T.MeshBasicMaterial({ color: 0x7fa6ff, transparent: true, opacity: .3, depthWrite: false, side: T.FrontSide });
  const beams = new T.Group(); scene.add(beams);
  const screenMat = new T.MeshBasicMaterial({ color: 0xffffff }), screenDisc = add(scene, new T.CircleGeometry(1, 64), screenMat, 0, 0, 0, -H);
  screenDisc.castShadow = false;

  const floor = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShadowMaterial({ opacity: .3 }));
  floor.rotation.x = -H; floor.receiveShadow = true; scene.add(floor);

  const controls = new T.OrbitControls(camera, canvas);
  controls.enableDamping = false; controls.enablePan = false; controls.maxPolarAngle = Math.PI * .58;
  let dirty = true, which = 'em1933', tex = null; controls.addEventListener('change', () => dirty = true);
  const VIEWS = {
    em1933: { whole: [[-85, 88, 335], [-4, 60, 0]], source: [[-30, 116, 92], [0, 98, 0]], specimen: [[-14, 90, 50], [1, 82, 0]], projector: [[-18, 42, 58], [0, 33, 0]], chamber: [[-30, 36, 84], [0, 11, 0]] },
    bench1931: { whole: [[-60, 62, 215], [0, 46, 0]], source: [[-26, 92, 80], [0, 82, 0]], specimen: [[-16, 74, 52], [0, 68, 0]], projector: [[-18, 50, 60], [0, 46, 0]], chamber: [[-34, 36, 92], [0, 18, 0]] }
  };
  function zoom(f) { camera.position.sub(controls.target).multiplyScalar(f).clampLength(14, 700).add(controls.target); controls.update(); dirty = true; }
  function view(n) { const [p, t] = VIEWS[which][n]; camera.position.set(...p); controls.target.set(...t); zoom(camera.aspect < .75 ? .75 / camera.aspect : 1); }
  function resize() { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; }
  new ResizeObserver(resize).observe(canvas); resize(); view('whole');

  return {
    view, zoom,
    setInstrument(key, screen) {                // screen = { z mm, r mm } of the final screen
      which = key; em.visible = key === 'em1933'; bench.visible = !em.visible;
      const top = em.visible ? TOP : BT;
      floor.position.y = em.visible ? -63 : -1.4;
      screenDisc.position.y = (top - screen.z) / 10; screenDisc.scale.setScalar(screen.r / 10);
      view('whole');
    },
    setCut(on) { for (const m of shells) { m.clippingPlanes = on ? [cutPlane] : []; m.needsUpdate = true; } dirty = true; },
    // parts: lists of [z mm, r mm] along the column, drawn at true width but never thinner than 0.6 mm
    setBeam(parts, strength) {
      const top = which === 'em1933' ? TOP : BT;
      for (const m of [...beams.children]) { beams.remove(m); m.geometry.dispose(); }
      for (const p of parts) {
        if (p.length < 2) continue;
        const pts = p.map(([z, r]) => new T.Vector2(Math.max(r, .6) / 10, (top - z) / 10));
        const m = new T.Mesh(new T.LatheGeometry(pts, 32), beamMat); m.renderOrder = 2; beams.add(m);
      }
      beamMat.opacity = .16 + .3 * strength; dirty = true;
    },
    setScreen(source) {
      if (tex) tex.dispose();
      tex = new T.CanvasTexture(source); tex.encoding = T.sRGBEncoding; tex.generateMipmaps = false; tex.minFilter = T.LinearFilter;
      screenMat.map = tex; screenMat.needsUpdate = true; dirty = true;
    },
    screenChanged() { if (tex) tex.needsUpdate = true; dirty = true; },
    render() { if (dirty) { dirty = false; renderer.render(scene, camera); } }
  };
}
