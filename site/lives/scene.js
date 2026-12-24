/* The stage: Ibrija, the open battery, the choices on their stands, and the film of a thing being made. */
import { T, M, mat, mesh, box, tube, torus, ball, group, lathe, many, extrude, shape, size, bar, clamp, lerp, ease, pop, rnd } from './kit.js';
import { createGuide } from './guide.js';
import { createProduct } from './products.js';

const RAD = Math.PI / 180;

export function createScene(canvas, { PARTS, MATERIALS, STARTS, BEATS, still }) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2);
  renderer.setPixelRatio(ratio);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.5, 100);
  const day = new T.Color('#e4ece7'), warm = new T.Color('#c9d6cf');
  scene.background = day.clone(); scene.fog = new T.Fog(day.clone(), 24, 42);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture; pm.dispose();
  for (const m of [M.alu, M.copper, M.steel, M.gold, M.nickel]) { m.envMap = scene.environment; m.envMapIntensity = 1.2; }
  const sky = new T.HemisphereLight('#ffffff', '#a9c4b7', 0.65), sun = new T.DirectionalLight('#fff4e2', 2.5), fire = new T.PointLight('#ff7a2a', 0, 12, 1.5);
  sun.position.set(-6, 13, 9); sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 4;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -6, near: 1, far: 40 });
  scene.add(sky, sun, fire);

  /* Ground: one wide stage with a turntable */
  const X = 1.25;
  const stage = tube(4.7, 4.6, 0.5, mat('#24735a', 0.95), 0.35, -0.25, 0, scene, 120); stage.castShadow = false;
  const floor = mesh(new T.PlaneGeometry(120, 120), new T.ShadowMaterial({ opacity: 0.12 }), 0, -0.51, 0, scene); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  const table = tube(2.05, 2.15, 0.16, mat('#3f9474', 0.85), X, 0.08, 0, scene, 90); const halo = torus(2.07, 0.022, M.charge, X, 0.165, 0, scene); halo.rotation.x = Math.PI / 2; halo.castShadow = false;
  const TOP = 0.17;

  const guide = createGuide(); scene.add(guide.root); guide.root.scale.setScalar(1.28);

  /* Each view is a group that swells in and shrinks out. */
  const views = {}, view = (name, make) => (views[name] ??= (() => { const v = { g: group(scene, X, TOP, 0), k: 0, on: false, items: [] }; Object.assign(v, make(v)); return v; })());
  let current = null, state = { step: 'home' }, hot = '', spin = 0, spinTo = 0;

  /* The battery parts */
  const partModel = id => {
    const g = new T.Group(), W = 3.3, D = 2.0;
    if (id === 'case') {
      const f = group(g, 0, 0, 0), l = group(g, 0, 2.55, 0), p = group(g, 0, 0.42, 0);
      for (const s of [-1, 1]) { box(W, 0.3, 0.16, M.alu, 0, 0.17, s * D / 2, f, 0.03); box(0.16, 0.3, D, M.alu, s * W / 2, 0.17, 0, f, 0.03); }
      box(W, 0.05, D, M.alu, 0, 0.03, 0, f, 0.02); for (const x of [-0.8, 0, 0.8]) box(0.07, 0.18, D - 0.2, M.alu, x, 0.14, 0, f, 0.02);
      box(W + 0.12, 0.07, D + 0.12, M.alu, 0, 0, 0, l, 0.03); box(W - 0.35, 0.09, D - 0.35, M.alu, 0, 0.05, 0, l, 0.04); for (let i = 0; i < 6; i++) box(0.15, 0.05, D - 0.7, M.alu, -1.1 + i * 0.44, 0.1, 0, l, 0.02);
      box(W - 0.35, 0.05, D - 0.35, mat('#a5c4ba', 0.3, 0.8), 0, 0, 0, p, 0.02); const pts = []; for (let i = 0; i < 8; i++) { const x = -1.3 + i * 0.37; pts.push(new T.Vector3(x, 0.04, i % 2 ? 0.7 : -0.7), new T.Vector3(x, 0.04, i % 2 ? -0.7 : 0.7)); } mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.12), 180, 0.032, 8), M.charge, 0, 0, 0, p);
      g.userData.stack = [[f, 0], [p, 0.42], [l, 2.55]];
    } else if (id === 'cells') {
      const a = mat('#f7faf8', 0.4, 0.1), n = 48, c = many(new T.RoundedBoxGeometry(0.21, 0.44, 0.4, 2, 0.03), a, n, g), t = many(new T.CylinderGeometry(0.03, 0.03, 0.04, 10), M.charge, n, g);
      const pos = i => [-1.32 + (i % 12) * 0.24, -0.63 + Math.floor(i / 12) * 0.42];
      c.userData.set((o, i) => { const [x, z] = pos(i); o.position.set(x, 0.22, z); }); t.userData.set((o, i) => { const [x, z] = pos(i); o.position.set(x, 0.46, z); });
    } else if (id === 'copper') {
      const c = many(new T.RoundedBoxGeometry(0.4, 0.05, 0.13, 2, 0.02), M.copper, 24, g); c.userData.set((o, i) => o.position.set(-1.2 + (i % 6) * 0.48, 0.03, -0.63 + Math.floor(i / 6) * 0.42));
      const run = [[-1.35, 0.03, -0.75], [-1.52, 0.05, -0.2], [-1.5, 0.05, 0.6], [-1.1, 0.05, 0.86], [0.4, 0.05, 0.88], [1.25, 0.05, 0.8], [1.5, 0.05, 0.3]]; mesh(new T.TubeGeometry(new T.CatmullRomCurve3(run.map(q => new T.Vector3(...q))), 90, 0.045, 10), M.copper, 0, 0, 0, g);
    } else if (id === 'plastic') {
      const p = mat('#8fd9b8', 0.55); for (const z of [-0.63, -0.21, 0.21, 0.63]) box(2.9, 0.05, 0.3, p, 0, 0.03, z, g, 0.02); for (const x of [-1.42, -0.5, 0.5, 1.42]) box(0.12, 0.1, 1.62, p, x, 0.06, 0, g, 0.03);
    } else {
      box(1.15, 0.05, 0.75, M.leaf, 0, 0.03, 0, g, 0.02); box(0.34, 0.09, 0.34, M.ink, -0.2, 0.1, 0, g, 0.02); box(0.2, 0.08, 0.14, M.ink, 0.28, 0.1, 0.18, g, 0.02); box(0.2, 0.08, 0.14, M.ink, 0.28, 0.1, -0.15, g, 0.02); for (let i = 0; i < 8; i++) box(0.06, 0.02, 0.12, M.gold, -0.4 + i * 0.11, 0.065, 0.31, g, 0.005); for (let i = 0; i < 4; i++) bar([-0.02, 0.06, -0.12 + i * 0.08], [0.18, 0.06, -0.18 + i * 0.12], 0.009, M.gold, g);
    }
    return g;
  };
  const hit = (g, w, h, d, y, id, list) => { const o = mesh(new T.BoxGeometry(w, h, d), M.ink, 0, y, 0, g); o.visible = false; o.userData.id = id; list.push(o); return o; };

  const LEVEL = { case: 0, cells: 0.86, plastic: 1.62, copper: 2.05, board: 2.32 };
  const home = () => view('home', v => {
    const parts = {};
    for (const p of PARTS) {
      const g = group(v.g, 0, LEVEL[p.id], 0), m = partModel(p.id); g.add(m); parts[p.id] = { g, m, k: 0 };
      if (p.id === 'case') { hit(g, 3.5, 0.5, 2.2, 0.25, 'case', v.items); hit(g, 3.5, 0.3, 2.2, 2.95, 'case', v.items); }
      else if (p.id === 'board') { g.position.set(0.95, LEVEL.board, 0.1); hit(g, 1.4, 0.3, 0.95, 0.08, 'board', v.items); }
      else hit(g, 3.2, { cells: 0.62, plastic: 0.24, copper: 0.24 }[p.id], 1.9, p.id === 'cells' ? 0.24 : 0.04, p.id, v.items);
    }
    parts.case.m.userData.stack[2][1] = 2.92;
    const shelf = group(v.g);
    return { parts, shelf, minis: {}, frame: (t, dt) => {
      const o = ease(v.k, 0.35, 1);
      v.g.rotation.y = -0.42 + spin + (still ? 0 : Math.sin(t * 0.35) * 0.07);
      for (const [id, p] of Object.entries(parts)) {
        p.k = lerp(p.k, hot === id ? 1 : 0, 1 - Math.exp(-dt * 9));
        p.g.position.y = LEVEL[id] * o + 0.06 + (id === 'case' ? 0 : p.k * 0.1) + (still ? 0 : Math.sin(t * 1.2 + LEVEL[id] * 2) * 0.018 * (id === 'case' ? 0 : 1));
        p.g.position.z = (id === 'board' ? 0.1 : 0) + p.k * (id === 'case' ? 0 : 0.42); p.m.scale.setScalar(1 + 0.03 * p.k);
      }
      parts.case.m.userData.stack.forEach(([q, y], i) => { q.position.y = y * (i ? o : 1) + (i === 2 ? parts.case.k * 0.16 : 0); });
    } };
  });
  const collect = made => {
    const v = home();
    made.forEach((id, i) => {
      if (v.minis[id]) return;
      const p = createProduct(id); p.build(1); v.minis[id] = p; v.shelf.add(p.g);
      const a = (-78 + i * 19.5) * RAD, r = i % 2 ? 2.62 : 2.98; p.g.position.set(Math.sin(a) * r, -TOP, Math.cos(a) * r); p.g.scale.setScalar(0.2);
    });
  };

  /* Stands with something to choose on each */
  const HUE = { nico: '#2f8f7a', lithium: '#ffffff', manganese: '#7b6a5e', graphite: '#25292b', plastic: '#8fd9b8', aluminium: '#a9b6ba', copper: '#c9743f', gold: '#e0ab3a' };
  const stands = (v, n) => Array.from({ length: n }, (_, i) => {
    const gap = n > 3 ? 1.32 : n > 2 ? 1.75 : 2.1, x = (i - (n - 1) / 2) * gap - (n > 3 ? 0.05 : 0), g = group(v.g, x, 0, -Math.abs(i - (n - 1) / 2) * 0.22 + 0.25);
    const d = tube(0.6, 0.64, 0.5, M.card, 0, 0.25, 0, g, 48), r = torus(0.61, 0.018, M.charge, 0, 0.505, 0, g); r.rotation.x = Math.PI / 2; void d;
    return { g, r, k: 0 };
  });
  const pickFrame = v => (t, dt) => {
    v.g.rotation.y = 0;
    v.list.forEach((s, i) => {
      s.k = lerp(s.k, hot === s.id ? 1 : 0, 1 - Math.exp(-dt * 9));
      const q = pop(v.k, 0.15 + i * 0.12, 0.6 + i * 0.12); s.g.scale.setScalar(Math.max(0.001, q)); s.g.position.y = s.k * 0.16; s.r.scale.setScalar(1 + s.k * 0.12);
      s.move(t, s.k);
    });
  };
  const heap = (colour, g, y, r = 0.44, metal = 0.1) => { const c = mat(colour, metal > 0.5 ? 0.35 : 0.75, metal, { flatShading: true }), n = 70, o = many(new T.IcosahedronGeometry(0.075, 0), c, n, g), s = Array.from({ length: n }, () => { const a = rnd() * 6.28, q = Math.sqrt(rnd()); return [Math.cos(a) * q, Math.sin(a) * q, rnd(), 0.6 + rnd() * 0.8]; }); o.userData.fill = k => { o.visible = k > 0.01; o.userData.set((p, i) => { const [x, z, h, w] = s[i], q = Math.hypot(x, z); p.position.set(x * r, y + 0.05 + (1 - q) * h * r * 0.95 * k, z * r); p.rotation.set(x * 9, z * 9, h * 9); p.scale.setScalar(w * k + 0.001); }); }; o.userData.fill(1); return o; };
  const part = id => view(`part-${id}`, v => {
    const ids = PARTS.find(p => p.id === id).of, list = stands(v, ids.length).map((s, i) => {
      const m = ids[i], dish = lathe([[0, 0.52], [0.4, 0.52], [0.54, 0.66], [0.52, 0.67], [0.38, 0.555], [0, 0.555]], M.shade, 0, 0, 0, s.g); void dish;
      const h = group(s.g); heap(HUE[m], h, 0.56, 0.4, m === 'nico' ? 0.35 : 0.05); if (m === 'nico') heap('#2a55c4', h, 0.6, 0.28, 0.2);
      hit(s.g, 1.3, 1.7, 1.3, 0.75, m, v.items);
      return { ...s, id: m, move: t => { h.rotation.y = still ? 0 : t * 0.25; } };
    });
    v.list = list;
    return { frame: pickFrame(v) };
  });
  const FIT = { frame: 0.36, can: 0.52, bike: 0.46, motor: 0.45, cable: 0.46, heatpump: 0.47, aaa: 0.5, aa: 0.5, carcell: 0.5, turbine: 0.45, vase: 0.5, phone: 0.48, hob: 0.4, bearing: 0.47, rail: 0.32, brake: 0.47, cover: 0.42, crate: 0.5, newboard: 0.46, ring: 0.48 };
  const make = id => view(`make-${id}`, v => {
    const ids = MATERIALS[id].make;
    v.list = stands(v, ids.length).map((s, i) => {
      const p = createProduct(ids[i]); p.build(1); p.g.position.y = 0.52; s.g.add(p.g); hit(s.g, 1.35, 2.1, 1.35, 0.95, ids[i], v.items);
      return { ...s, id: ids[i], move: (t, k) => { p.g.scale.setScalar(FIT[ids[i]] * (1 + k * 0.12)); p.idle(still ? 1 : t + i); } };
    });
    return { frame: pickFrame(v) };
  });

  /* The film */
  const BIG = { frame: 1.1, rail: 0.98, bike: 1.2, cover: 1.15 };
  const film = (partId, matId, id) => view(`film-${partId}-${matId}-${id}`, v => {
    const metal = ['aluminium', 'copper', 'gold'].includes(matId), colour = HUE[matId];
    const piece = partModel(partId), hold = group(v.g); hold.add(piece);
    /* Crusher */
    const mill = group(v.g, 0, 0, 0), hop = new T.LatheGeometry([[0.62, 0], [1.35, 0.7], [1.29, 0.73], [0.56, 0.03]].map(p => new T.Vector2(...p)), 4, Math.PI / 4), hm = mat('#f4f7f5', 0.8, 0, { side: T.DoubleSide, flatShading: true });
    mesh(hop, hm, 0, 1.8, 0, mill); for (const s of [-1, 1]) { box(0.14, 1.95, 1.5, M.card, s * 1.0, 0.98, 0, mill, 0.04); } box(2.1, 0.7, 0.1, M.card, 0, 1.62, 0.72, mill, 0.03); box(2.1, 0.7, 0.1, M.card, 0, 1.62, -0.72, mill, 0.03);
    const drums = [-0.36, 0.36].map(x => { const r = group(mill, x, 1.3, 0); const d = tube(0.22, 0.22, 1.3, M.steel, 0, 0, 0, r); d.rotation.x = Math.PI / 2; for (let i = 0; i < 24; i++) { const a = i * 0.785, q = box(0.12, 0.12, 0.16, M.ink, Math.cos(a) * 0.27, Math.sin(a) * 0.27, -0.5 + (Math.floor(i / 8)) * 0.5, r, 0.02); q.rotation.z = a; } return r; });
    const chipM = metal ? M[matId === 'aluminium' ? 'alu' : matId] : mat(partId === 'cells' ? '#1d2022' : colour, 0.9), N = 90, chips = many(metal ? new T.BoxGeometry(0.13, 0.03, 0.09) : new T.IcosahedronGeometry(0.045, 0), chipM, N, v.g), seeds = Array.from({ length: N }, () => [rnd(), (rnd() - 0.5) * 1.1, (rnd() - 0.5) * 0.9, 0.7 + rnd() * 0.6]);
    const tray = group(v.g); lathe([[0, 0.03], [0.85, 0.03], [0.98, 0.24], [0.95, 0.25], [0.82, 0.07], [0, 0.07]], M.shade, 0, 0, 0, tray); const pile = heap(partId === 'cells' ? '#1d2022' : `#${chipM.color.getHexString()}`, tray, 0.06, 0.74, metal ? 0.9 : 0.05);
    const sorted = partId === 'cells' ? [['#c9743f', -1], ['#a9b6ba', 1]].map(([c, s]) => { const o = group(v.g, s * 1.5, 0, 0.75); lathe([[0, 0.02], [0.3, 0.02], [0.38, 0.14], [0.36, 0.15], [0.28, 0.05], [0, 0.05]], M.shade, 0, 0, 0, o); return [o, heap(c, o, 0.04, 0.27, 0.9)]; }) : [];
    /* Bath, for what has to be dissolved or washed */
    const bath = group(v.g), glass = tube(0.95, 0.95, 1.9, M.glass, 0, 1.0, 0, bath, 60); glass.castShadow = false; tube(1.0, 1.05, 0.12, M.card, 0, 0.06, 0, bath, 60); torus(0.96, 0.03, M.alu, 0, 1.96, 0, bath).rotation.x = Math.PI / 2;
    const water = mat('#dff3ec', 0.15, 0, { transparent: true, opacity: 0.86 }), liquid = tube(0.9, 0.9, 1, water, 0, 0.6, 0, bath, 60); liquid.castShadow = false; const rod = group(bath, 0, 0, 0); tube(0.035, 0.035, 2.3, M.steel, 0, 1.45, 0, rod, 14); box(0.9, 0.16, 0.05, M.steel, 0, 0.5, 0, rod, 0.02); box(0.5, 0.22, 0.4, M.card, 0, 2.6, 0, rod, 0.06);
    const flakes = matId === 'plastic', bub = many(flakes ? new T.BoxGeometry(0.16, 0.03, 0.12) : new T.SphereGeometry(0.05, 10, 8), flakes ? mat('#3fae86', 0.6) : M.white, flakes ? 60 : 30, bath); bub.castShadow = false;
    const result = group(v.g, 0, 0, 0); lathe([[0, 0.03], [0.62, 0.03], [0.74, 0.2], [0.71, 0.21], [0.6, 0.07], [0, 0.07]], M.shade, 0, 0, 0, result); const crystals = heap(colour, result, 0.06, 0.55, matId === 'nico' ? 0.35 : 0.05), second = matId === 'nico' ? heap('#2a55c4', result, 0.1, 0.4, 0.2) : null;
    /* Furnace, for metal */
    const oven = group(v.g), pot = group(oven, -0.55, 1.75, 0), pm2 = mat('#2a3a34', 0.7, 0.3, { side: T.DoubleSide }); lathe([[0, -0.55], [0.44, -0.55], [0.62, 0.5], [0.53, 0.5], [0.38, -0.46], [0, -0.46]], pm2, 0, 0, 0, pot); const melt = tube(0.52, 0.5, 0.05, M.hot, 0, 0.36, 0, pot);
    for (const z of [-0.8, 0.8]) box(0.14, 1.9, 0.14, M.steel, -0.55, 0.95, z, oven, 0.03); bar([-0.55, 1.75, -0.8], [-0.55, 1.75, 0.8], 0.05, M.steel, oven);
    const stream = tube(0.06, 0.045, 1.2, M.hot, 0.22, 0.95, 0, oven, 14); box(1.25, 0.32, 0.8, M.steel, 0.5, 0.2, 0, oven, 0.07); const pool = box(1.0, 0.06, 0.55, M.hot, 0.5, 0.36, 0, oven, 0.02);
    const im = (matId === 'gold' ? M.gold : matId === 'copper' ? M.copper : M.alu).clone(); im.emissive = new T.Color('#ff3a00'); const ingot = extrude(shape([[-0.26, 0], [0.26, 0], [0.19, 0.3], [-0.19, 0.3]]), 0.95, im, 0, 0, 0, v.g, 0.03); ingot.rotation.y = Math.PI / 2;
    const product = createProduct(id); v.g.add(product.g);
    const sparks = many(new T.IcosahedronGeometry(0.06, 0), M.charge, 40, v.g), sd = Array.from({ length: 40 }, () => [rnd() * 6.28, 0.9 + rnd() * 1.3, rnd(), 0.6 + rnd()]); sparks.castShadow = false;
    let built = -1;
    const at = (t, i, a = 0, b = 1) => ease((t - STARTS[i]) / BEATS[i], a, b);
    return { frame: (clock, dt, time) => {
      v.g.rotation.y = 0;
      const t = time, c1 = at(t, 1, 0, 0.16) * (1 - at(t, 2, 0, 0.12)), falling = at(t, 1, 0.12, 0.5), crush = at(t, 1, 0.24, 0.95);
      /* 1. the part leaves the battery and turns in the light */
      const inn = at(t, 0, 0, 0.35), gone = at(t, 1, 0.16, 0.62);
      hold.visible = gone < 0.98; hold.scale.setScalar(Math.max(0.001, lerp(0.72, 0.4, at(t, 1, 0, 0.2)) * inn * (partId === 'board' ? 1.7 : 1) * (1 - gone * 0.35)));
      hold.position.y = lerp(0.2, 0.75, inn) + at(t, 1, 0, 0.16) * 2.3 - falling * 2.0; hold.rotation.set(0.16 * inn, -0.5 + at(t, 0, 0.1, 1) * 2.4 + spin, at(t, 1, 0.2, 0.6) * 0.5);
      if (piece.userData.stack) piece.userData.stack.forEach(([q, y], i) => { q.position.y = [0, 0.3, 0.85][i] * (0.35 + 0.65 * at(t, 0, 0.2, 0.7)) * (1 - at(t, 1, 0, 0.15) * 0.7); void y; });
      /* 2. crusher */
      size(mill, c1); drums.forEach((d, i) => { d.rotation.z = (i ? 1 : -1) * clock * 3; });
      chips.visible = crush > 0.01 && crush < 0.99 && c1 > 0.3; if (chips.visible) chips.userData.set((o, i) => { const [f, x, z, s] = seeds[i], q = (f + clock * 1.1) % 1; o.position.set(x * (0.5 + q * 0.7), 1.2 - q * q * 1.05, z); o.rotation.set(clock * 4 + i, i, clock * 3); o.scale.setScalar(s * Math.min(1, crush * 6, (1 - crush) * 8)); });
      const trayOut = at(t, 2, 0.05, 0.28); tray.visible = c1 > 0.01 || (trayOut < 0.99 && t > STARTS[2]); tray.scale.setScalar(Math.max(0.001, t < STARTS[2] ? c1 : 1 - trayOut * 0.999)); tray.position.y = trayOut * 2.6; if (tray.visible) pile.userData.fill(at(t, 1, 0.35, 1) * (1 - trayOut));
      sorted.forEach(([o, h], i) => { const q = at(t, 1, 0.45 + i * 0.12, 0.75 + i * 0.12) * (1 - at(t, 2, 0.7, 0.95)); size(o, q); if (o.visible) h.userData.fill(q); });
      /* 3. recover */
      const r = at(t, 2, 0.02, 0.18) * (1 - at(t, 2, 0.84, 0.99)), leave = at(t, 3, 0.02, 0.2);
      size(bath, metal ? 0 : r); size(oven, metal ? r : 0); let glow = 0;
      if (!metal && bath.visible) {
        const mix = at(t, 2, 0.2, 0.42), clear = at(t, 2, 0.45, 0.72), low = at(t, 2, 0.72, 0.88), h = lerp(1.35, 0.2, low);
        water.color.set('#dff3ec').lerp(tc.set(partId === 'cells' ? '#2a3230' : '#bfe9d6'), mix).lerp(tc.set({ nico: '#3fae8c', lithium: '#e8f7f1', manganese: '#c9b3a4', graphite: '#dff3ec', plastic: '#dff3ec' }[matId]), clear);
        liquid.scale.y = h; liquid.position.y = 0.13 + h / 2; rod.rotation.y = clock * 5; rod.position.y = low * 1.5;
        bub.userData.set((o, i) => { const q = (i * 0.137 + clock * (flakes ? 0.12 : 0.5)) % 1, a = i * 2.4 + (flakes ? clock * 1.6 : 0); o.position.set(Math.cos(a) * 0.86, 0.15 + q * h * 0.95, Math.sin(a) * 0.86); if (flakes) o.rotation.set(i, clock * 2 + i, 0); o.scale.setScalar((0.4 + q * 0.6) * (1 - low) * mix + 0.001); });
      }
      if (metal && oven.visible) {
        const tip = at(t, 2, 0.4, 0.52) * (1 - at(t, 2, 0.78, 0.88)); pot.rotation.z = -0.95 * tip; melt.visible = at(t, 2, 0.2, 0.3) > 0.5; const fl = at(t, 2, 0.48, 0.55) * (1 - at(t, 2, 0.74, 0.8)); stream.visible = fl > 0.02; stream.scale.set(1 + Math.sin(clock * 9) * 0.08, Math.max(0.01, fl), 1); stream.position.y = 1.55 - 0.6 * fl; const f2 = at(t, 2, 0.52, 0.76); pool.visible = f2 > 0.02; pool.scale.set(1, 1, Math.max(0.02, f2)); glow = r;
      }
      const out = at(t, 2, metal ? 0.84 : 0.66, 1) * (1 - leave);
      size(ingot, metal ? out : 0); ingot.position.set(-0.47, 0.05 + leave * 1.2, 0.0); im.emissiveIntensity = 1.6 * (1 - at(t, 2, 0.9, 1) * 0.8);
      size(result, metal ? 0 : out); result.position.set(lerp(1.35, 0, at(t, 2, 0.84, 1)), leave * 1.2, lerp(0.9, 0, at(t, 2, 0.84, 1))); if (result.visible) { crystals.userData.fill(out); second?.userData.fill(out); }
      /* 4 and 5. shape and finish */
      const k = t < STARTS[3] ? 0 : t < STARTS[4] ? 0.02 + 0.48 * clamp((t - STARTS[3]) / BEATS[3] - 0.08) / 0.92 : 0.5 + 0.5 * clamp((t - STARTS[4]) / BEATS[4] / 0.94);
      product.g.visible = t > STARTS[3] + 0.25; if (product.g.visible && k !== built) { product.g.children[0].rotation.set(0, 0, 0); product.build(clamp(k)); built = k; }
      product.g.rotation.y = spin; product.g.scale.setScalar(BIG[id] ?? 1.28);
      if (t >= STARTS[5] && !still) { built = -1; const b = ease((t - STARTS[5]) / 1.2); v.idle = (v.idle ?? 0) + dt; const g = product.g.children[0], y = g.rotation.y; product.idle(v.idle); g.rotation.y = lerp(y, g.rotation.y, v.idle > 1.2 ? 1 : b * 0.2); } else v.idle = 0;
      const party = t >= STARTS[5] ? clamp((t - STARTS[5]) / 2) : 0; sparks.visible = party > 0 && party < 1; if (sparks.visible) sparks.userData.set((o, i) => { const [a, r2, h, s] = sd[i]; o.position.set(Math.cos(a) * r2 * (0.6 + party), 0.5 + h * 2 * Math.sin(party * 3.1) + 0.4, Math.sin(a) * r2 * (0.6 + party)); o.rotation.set(party * 8, i, 0); o.scale.setScalar(s * Math.sin(party * Math.PI)); });
      v.glow = Math.max(glow, metal || ['turbine', 'rail', 'hob', 'vase'].includes(id) ? 0 : 0);
    } };
  });

  /* Twenty blocks, nineteen of which come back */
  const sum = () => view('sum', v => {
    const blocks = Array.from({ length: 20 }, (_, i) => { const m = mat('#b9c7c0', 0.4, 0.1); const o = box(0.5, 0.5, 0.62, m, 0, 0, 0, v.g, 0.07); return { o, m, x: ((i % 5) - 2) * 0.62, y: 0.4 + Math.floor(i / 10) * 0.62, z: (Math.floor(i / 5) % 2 - 0.5) * 0.76 }; });
    let began = 0; const grey = new T.Color('#b9c7c0'), good = new T.Color('#2fae7c');
    return { start: () => { began = 0; }, frame: (t, dt) => {
      began += dt; v.g.rotation.y = -0.35 + spin;
      blocks.forEach((b, i) => {
        const last = i === 19, q = still ? 1 : ease(began, 1 + i * 0.09, 1.6 + i * 0.09), a = (i / 19) * 6.283 + (still ? 0 : t * 0.35), up = still ? 1 : ease(began, 3.2, 4.6);
        b.m.color.copy(grey).lerp(good, last ? 0 : q); const bounce = last ? 0 : Math.sin(q * Math.PI) * 0.18;
        b.o.position.set(b.x, b.y + bounce, b.z); if (!last) { b.o.position.lerp(tv.set(Math.sin(a) * 1.55, 1.55 + Math.cos(a) * 1.25, 0), up); b.o.rotation.z = -a * up; } else { b.o.position.lerp(tv.set(0, 0.32, 0), up); }
        b.o.scale.setScalar(lerp(1, last ? 1 : 0.72, up));
      });
    } };
  });
  const tc = new T.Color(), tv = new T.Vector3();

  /* Fit */
  const panel = canvas.parentElement.querySelector('.lives-panel');
  let W = 1, H = 1, tall = false, side = 0;
  const resize = () => { W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; tall = getComputedStyle(canvas).getPropertyValue('--tall').trim() === '1'; side = tall ? 0 : clamp((panel ? panel.getBoundingClientRect().right : W * 0.38) / W, 0.3, 0.5); renderer.setSize(W, H, false); camera.aspect = W / H; };
  resize();

  const ray = new T.Raycaster(), mouse = new T.Vector2();
  const go = (next, made) => {
    const before = state.step; state = next; hot = ''; spinTo = spin = 0;
    current = next.step === 'home' ? home() : next.step === 'part' ? part(next.part) : next.step === 'make' ? make(next.material) : next.step === 'film' ? film(next.part, next.material, next.product) : sum();
    current.start?.(); collect(next.step === 'film' ? made.filter(m => m !== next.product) : made);
    guide.talk(); void before;
    /* Old films are thrown away, so a long visit stays light. */
    for (const [n, v] of Object.entries(views)) if (n.startsWith('film') && v !== current) { v.drop = true; }
  };
  const dispose = v => { scene.remove(v.g); v.g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } }); };

  let gx = -2.75, slow = 0, frames = 0, zoom = 0;
  const eye = new T.Vector3(), aim = new T.Vector3();
  const frame = (time, dt, clock) => {
    if (still) clock = 1.2;
    spin += (spinTo - spin) * (1 - Math.exp(-dt * 7));
    for (const [n, v] of Object.entries(views)) {
      const to = v === current ? 1 : 0;
      v.k = still ? to : clamp(v.k + Math.sign(to - v.k) * dt * (to ? 1.15 : 3.2));
      if (to && !v.k) v.k = 0.001;
      const s = to ? pop(v.k, 0, 0.8) : ease(v.k); v.g.visible = s > 0.003; v.g.scale.setScalar(Math.max(0.001, s)); v.g.position.y = TOP - (1 - ease(v.k)) * 0.5;
      if (v.g.visible) v.frame(clock, dt, time);
      if (v.drop && !v.g.visible && v !== current) { dispose(v); delete views[n]; }
    }
    /* Ibrija */
    const step = state.step, n = step === 'film' ? STARTS.findLastIndex(s => time >= s) : -1;
    guide.pose(step === 'home' ? (hot ? 'show' : clock % 9 < 3 ? 'wave' : 'explain') : step === 'film' ? (n === 5 ? 'cheer' : n === 0 || n === 3 ? 'show' : n === 2 ? 'think' : 'explain') : step === 'sum' ? 'show' : hot ? 'show' : 'explain');
    const wide = tall ? -2.05 : -2.75, gt = step === 'film' ? wide - 0.1 : step === 'home' ? wide - (tall ? 0.15 : 0.1) : wide - 0.05, gone = gt - gx;
    gx += gone * (1 - Math.exp(-dt * 3)); guide.root.position.set(gx, 0, 1.15); guide.root.scale.setScalar(tall ? 1.12 : 1.28); guide.root.rotation.y = 0.42;
    guide.frame(dt, clock, still, 0);
    /* Light and camera */
    const hotNow = step === 'film' && ['aluminium', 'copper', 'gold'].includes(state.material) && !still ? ease((time - STARTS[2]) / BEATS[2], 0.1, 0.35) * (1 - ease((time - STARTS[2]) / BEATS[2], 0.8, 1)) : 0;
    scene.background.copy(day).lerp(warm, 0); scene.fog.color.copy(scene.background);
    fire.intensity = hotNow * (24 + Math.sin(clock * 9) * 2); fire.position.set(X + 0.6, 1.4, 1.1); sun.intensity = 2.5 - hotNow * 1.2;
    zoom = lerp(zoom, step === 'film' ? 1 : 0, 1 - Math.exp(-dt * 1.8));
    const cx = tall ? 0.05 : 0.12; aim.set(cx, (tall ? 1.3 : lerp(1.62, 1.52, zoom)), 0); eye.set(cx + Math.sin(clock * 0.2) * 0.25, lerp(4.0, 3.5, zoom), 16);
    const need = tall ? 8.4 : 8.3 / (1 - side), tallNeed = tall ? 4.7 : 5.2, d = eye.distanceTo(aim), have = 2 * Math.tan(14 * RAD);
    const want = Math.max(need / (have * camera.aspect), tallNeed / have); eye.sub(aim).multiplyScalar(want / d * lerp(1, 0.95, zoom)).add(aim);
    camera.position.copy(eye); camera.lookAt(aim); scene.fog.near = want + 7; scene.fog.far = want + 26;
    camera.setViewOffset(W, H, tall ? 0 : -W * side / 2, 0, W, H); camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (++frames > 20 && dt > 0.026) slow++; else slow = Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 0.9) { ratio = Math.max(0.85, ratio * 0.8); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); slow = 0; frames = 0; }
  };
  void ball; void size;
  return {
    frame, resize, go,
    talk: () => guide.talk(),
    hover: id => { hot = id; },
    turn: d => { spinTo += d * 4.5; },
    look: (x, y) => { const r = canvas.getBoundingClientRect(); guide.look(clamp(((x - r.left) / r.width) * 2 - (tall ? 0.6 : 1.0), -1, 1), clamp(1 - ((y - r.top) / r.height) * 2, -1, 1)); },
    pick: (x, y) => {
      if (!current?.items.length) return '';
      const r = canvas.getBoundingClientRect(); mouse.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera);
      return ray.intersectObjects(current.items, false)[0]?.object.userData.id ?? '';
    },
  };
}
