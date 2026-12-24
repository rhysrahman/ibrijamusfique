/* The models. Six small worlds stand round one ring, and the metal travels along it.
   Everything is white card except the things that matter: earth, metal, heat and charge. */
import * as T from './three.js';

const RAD = Math.PI / 180, RAIL = 17.2, HOME = 15;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

/* Smooth keyframes that rest where two neighbours are equal. */
const track = rows => u => {
  const n = rows.length;
  if (u <= rows[0][0]) return rows[0].slice(1);
  if (u >= rows[n - 1][0]) return rows[n - 1].slice(1);
  let i = 0;
  while (u > rows[i + 1][0]) i++;
  const [p0, p1, p2, p3] = [rows[Math.max(0, i - 1)], rows[i], rows[i + 1], rows[Math.min(n - 1, i + 2)]];
  const h = p2[0] - p1[0], t = (u - p1[0]) / h;
  return p1.slice(1).map((_, k) => {
    k++;
    const s = (p2[k] - p1[k]) / h, sa = p1 === p0 ? s : (p1[k] - p0[k]) / (p1[0] - p0[0]), sb = p3 === p2 ? s : (p3[k] - p2[k]) / (p3[0] - p2[0]);
    const m1 = sa * s <= 0 ? 0 : (2 * sa * s) / (sa + s), m2 = sb * s <= 0 ? 0 : (2 * sb * s) / (sb + s);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * h * m1 + (3 * t2 - 2 * t3) * p2[k] + (t3 - t2) * h * m2;
  });
};
const polar = (deg, r, y = 0, v = new T.Vector3()) => v.set(Math.sin(deg * RAD) * r, y, Math.cos(deg * RAD) * r);

/*            u     angle  radius height  aim-radius aim-height */
const CAMERA = track([
  [0, -40, 39, 3.2, 30, 1.1],
  [0.7, -38, 44, 5.5, 30, 0.9],
  [1.2, -37, 49, 10.5, 30.2, 0.5],
  [2.0, -34, 49, 10, 30, 0.6],
  [2.55, 1, 36, 6.2, 15.4, 1.7],
  [3.3, 5, 36, 6.2, 15.4, 1.7],
  [3.85, 73, 36, 6, 15.6, 1.5],
  [4.6, 77, 36, 6, 15.6, 1.5],
  [5.1, 143, 35, 5, 15.8, 1.3],
  [5.9, 149, 35, 5, 15.8, 1.3],
  [6.5, 213, 34, 5.5, 15.5, 1.6],
  [7.9, 216, 36, 7.6, 15.5, 3.0],
  [8.9, 217, 36, 7.4, 15.5, 3.0],
  [9.4, 286, 36, 6.4, 15.4, 1.8],
  [10.25, 290, 36, 6.4, 15.4, 1.8],
  [11.3, 334, 46, 58, 7, 0],
  [11.8, 340, 47, 60, 7, 0],
]);
/* Where the metal is: below -14 it is on the branch line from the mine, after that on the ring. */
const METAL = track([
  [0, -58], [0.7, -56], [2.0, -34], [2.5, -5], [3.35, 11], [3.75, 63], [4.0, 68], [4.7, 78],
  [5.0, 128], [5.15, 137], [5.95, 154], [6.4, 205], [9.3, 205], [9.7, 284], [10.35, 300], [11.2, 360], [11.8, 385],
]);
const NIGHT = track([[2.05, 0], [2.4, 1], [3.3, 1], [3.65, 0], [6.05, 0], [6.4, 1], [8.95, 1], [9.25, 0], [10.45, 0], [10.9, 1]]);

export function createScene(canvas) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2);
  renderer.setPixelRatio(ratio);

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(28, 1, 0.5, 260);
  const day = new T.Color('#e4ece7'), dark = new T.Color('#07382b');
  scene.background = day.clone();
  scene.fog = new T.Fog(day.clone(), 20, 40);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.04).texture;
  pm.dispose();

  const sky = new T.HemisphereLight('#ffffff', '#c3d2ca', 1);
  const sun = new T.DirectionalLight('#fff6e6', 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  scene.add(sky, sun, sun.target);
  const frustum = s => { const c = sun.shadow.camera; if (c.right === s) return; c.left = c.bottom = -s; c.right = c.top = s; c.near = 1; c.far = 120; c.updateProjectionMatrix(); };

  /* Materials */
  const std = (color, roughness = 0.75, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const M = {
    card: std('#f4f7f5', 0.85), shade: std('#d5dfd9', 0.85), deck: std('#ffffff', 0.9), ink: std('#17332a', 0.6),
    alu: std('#a9b6ba', 0.2, 1), steel: std('#6f807a', 0.38, 0.85), copper: std('#c9743f', 0.28, 1),
    leaf: std('#2f7d5f', 0.9), leaf2: std('#0a5c46', 0.9), glass: std('#12382d', 0.12, 0.3), rubber: std('#1c2a25', 0.8),
    charge: std('#6fe3b0', 0.4, 0, { emissive: '#3fd394', emissiveIntensity: 0.9 }),
    hot: new T.MeshBasicMaterial({ color: '#ff7a1f', toneMapped: false }),
    water: std('#ffffff', 0.3, 0, { emissive: '#bfeee0', emissiveIntensity: 0.45 }),
    black: std('#15181a', 0.95), jar: new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.24, depthWrite: false }),
    earth: std('#ffffff', 0.95, 0, { vertexColors: true, side: T.DoubleSide }),
  };

  for (const m of [M.alu, M.copper, M.steel]) { m.envMap = scene.environment; m.envMapIntensity = 1.15; }

  /* Small builders */
  const mesh = (geo, mat, x = 0, y = 0, z = 0, parent) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = m.receiveShadow = true;
    parent?.add(m);
    return m;
  };
  const box = (w, h, d, mat, x, y, z, parent, r = 0.06) => mesh(new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z, parent);
  const tube = (r1, r2, h, mat, x, y, z, parent, seg = 32) => mesh(new T.CylinderGeometry(r1, r2, h, seg), mat, x, y, z, parent);
  const many = (geo, mat, list, parent) => {
    const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D();
    list.forEach(({ p, s = 1, r = [0, 0, 0] }, i) => { o.position.set(...p); o.rotation.set(...r); Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    parent?.add(m);
    return m;
  };
  const rough = (geo, k) => {
    const p = geo.attributes.position, seen = {};
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
      const f = (seen[key] ??= 1 + (rnd() - 0.5) * k);
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const stations = [];
  const station = (deg, r = HOME, size = 6) => {
    const g = new T.Group();
    polar(deg, r, 0, g.position); g.rotation.y = deg * RAD; g.userData.deg = deg;
    const pts = [[0, 0], [size, 0], [size, -0.08], [size - 0.1, -0.5], [size - 0.35, -0.62], [0, -0.62]].map(([x, y]) => new T.Vector2(x, y));
    const d = mesh(new T.LatheGeometry(pts, 96), M.deck, 0, 0, 0, g); d.castShadow = false;
    scene.add(g); stations.push(g);
    return g;
  };
  const trees = (list, parent) => {
    many(new T.CylinderGeometry(0.05, 0.07, 0.5, 6), M.ink, list.map(([x, z, s = 1, y = 0]) => ({ p: [x, y + 0.22 * s, z], s })), parent);
    return many(rough(new T.IcosahedronGeometry(0.46, 1), 0.3), M.leaf, list.map(([x, z, s = 1, y = 0]) => ({ p: [x, y + 0.8 * s, z], s: [s, s * 1.15, s], r: [0, x * 7, 0] })), parent);
  };
  const pines = (list, parent) => many(new T.ConeGeometry(0.34, 1.1, 9), M.leaf2, list.map(([x, z, s = 1, y = 0]) => ({ p: [x, y + 0.55 * s, z], s })), parent);
  const anim = [];

  /* Floor that only catches shadows, so the ground melts into the page. */
  const floor = mesh(new T.PlaneGeometry(400, 400), new T.ShadowMaterial({ opacity: 0.12 }), 0, -0.63, 0, scene);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;

  /* The rail: a ring, and one branch in from the mine */
  const flat = (r, w, y, h) => new T.LatheGeometry([[r - w, y], [r - w, y + h], [r + w, y + h], [r + w, y], [r - w, y]].map(([a, b]) => new T.Vector2(a, b)), 220);
  mesh(flat(RAIL, 0.62, -0.3, 0.34), M.shade, 0, 0, 0, scene).castShadow = false;
  mesh(flat(RAIL - 0.36, 0.04, 0.04, 0.05), M.alu, 0, 0, 0, scene);
  mesh(flat(RAIL + 0.36, 0.04, 0.04, 0.05), M.alu, 0, 0, 0, scene);
  const mineAt = polar(-37, 30), join = polar(-14, RAIL), along = new T.Vector3(Math.cos(-14 * RAD), 0, -Math.sin(-14 * RAD));
  const branch = new T.CubicBezierCurve3(mineAt.clone().add(polar(-37, 0.6)), polar(-31, 33.5), join.clone().addScaledVector(along, -9), join);
  {
    const strip = (w, h, off, y, mat) => {
      const n = 90, pos = [], idx = [], p = new T.Vector3(), t = new T.Vector3();
      for (let i = 0; i <= n; i++) {
        branch.getPoint(i / n, p); branch.getTangent(i / n, t);
        const nx = -t.z, nz = t.x;
        for (const [a, b] of [[-w, 0], [-w, h], [w, h], [w, 0]]) pos.push(p.x + nx * (off + a), y + b, p.z + nz * (off + a));
        if (i < n) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, b, a + 4, b, b + 4, a + 4); }
      }
      const g = new T.PlaneGeometry(); g.deleteAttribute('uv'); g.deleteAttribute('normal');
      g.setIndex(idx); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      const flatG = g.toNonIndexed(); flatG.computeVertexNormals();
      const m = mesh(flatG, mat, 0, 0, 0, scene); m.castShadow = false;
    };
    const two = m => { const c = m.clone(); c.side = T.DoubleSide; return c; };
    strip(0.62, 0.34, 0, -0.3, two(M.shade)); strip(0.04, 0.05, -0.36, 0.04, two(M.alu)); strip(0.04, 0.05, 0.36, 0.04, two(M.alu));
  }
  const place = (a, o) => {
    const p = o.position, t = new T.Vector3();
    if (a < -14) { const k = clamp((a + 60) / 46); branch.getPoint(k, p); branch.getTangent(k, t); o.rotation.y = Math.atan2(-t.z, t.x); }
    else { polar(a, RAIL, 0, p); o.rotation.y = a * RAD; }
  };

  /* 1. The mine */
  const mine = station(-37, 30, 6.6);
  let regrow;
  {
    const steps = 6, pts = [], tones = [];
    const rust = ['#5f2010', '#7a2d16', '#963d1f', '#a94d29', '#963d1f', '#823419'];
    for (let i = 0; i < steps; i++) {
      const r = 2.5 + i * 0.52, y = 0.03 + i * 0.4;
      pts.push(new T.Vector2(r, y), new T.Vector2(r + 0.44, y), new T.Vector2(r + 0.52, y + 0.4)); tones.push(rust[i], rust[i], rust[Math.min(5, i + 1)]);
    }
    const back = 2.45, geo = new T.LatheGeometry(pts, 80, Math.PI - back, back * 2);
    const c = new T.Color(), col = [], pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      c.set(tones[i % pts.length]).offsetHSL(0, 0, (rnd() - 0.5) * 0.035); col.push(c.r, c.g, c.b);
      const a = Math.atan2(pos.getX(i), pos.getZ(i)), w = 1 + Math.sin(a * 5) * 0.03 + Math.sin(a * 11) * 0.015;
      const down = 1 - ease(Math.abs(a), 1.25, 0.72); // the walls come down to the ground beside the way in
      pos.setXYZ(i, pos.getX(i) * w, 0.02 + (pos.getY(i) - 0.02) * down, pos.getZ(i) * w);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    mesh(geo, M.earth, 0, 0, 0, mine);
    const base = mesh(new T.CircleGeometry(5.6, 64), std('#7f3218', 0.98), 0, 0.02, 0, mine); base.rotation.x = -Math.PI / 2; base.castShadow = false;
    many(rough(new T.IcosahedronGeometry(0.28, 1), 0.5), std('#6d2812', 1, 0, { flatShading: true }), Array.from({ length: 34 }, () => { const a = rnd() * 6.3, r = 1.1 + rnd() * 1.4; return { p: [Math.sin(a) * r, 0.12, Math.cos(a) * r * 0.9 - 0.3], s: 0.35 + rnd() * 0.8, r: [rnd() * 6, rnd() * 6, 0] }; }), mine);
    const rim = [];
    for (let i = 0; i < 46; i++) { const a = Math.PI + (i / 45 - 0.5) * 4.1, r = 5.95 + (i % 3) * 0.24; rim.push([Math.sin(a) * r, Math.cos(a) * r, 0.75 + rnd() * 0.75, Math.abs(a - Math.PI) < 1.75 ? 1.4 - (i % 3) * 0.5 : 0]); }
    trees(rim, mine);
    /* Excavator */
    const ex = new T.Group(); ex.position.set(1.75, 0.02, 0.1); ex.rotation.y = 2.5; mine.add(ex);
    box(1.0, 0.24, 0.24, M.ink, 0, 0.14, 0.34, ex, 0.12); box(1.0, 0.24, 0.24, M.ink, 0, 0.14, -0.34, ex, 0.12);
    const cab = new T.Group(); ex.add(cab);
    box(0.95, 0.42, 0.7, M.card, -0.08, 0.5, 0, cab, 0.1); box(0.42, 0.42, 0.34, M.glass, 0.14, 0.88, 0.16, cab, 0.07);
    const arm = new T.Group(); arm.position.set(0.3, 0.6, -0.12); cab.add(arm);
    const a1 = box(1.25, 0.15, 0.15, M.card, 0.52, 0.3, 0, arm); a1.rotation.z = 0.55;
    const fore = new T.Group(); fore.position.set(1.02, 0.62, 0); arm.add(fore);
    const a2 = box(0.95, 0.12, 0.12, M.card, 0.2, -0.36, 0, fore); a2.rotation.z = -1.1;
    box(0.36, 0.3, 0.36, M.ink, 0.4, -0.8, 0, fore, 0.09);
    anim.push([mine, t => { cab.rotation.y = Math.sin(t * 0.5) * 0.5; arm.rotation.z = Math.sin(t * 0.5 + 1) * 0.12 - 0.05; fore.rotation.z = Math.sin(t) * 0.18; }]);
    regrow = new T.Group(); mine.add(regrow);
    const young = [];
    for (let i = 0; i < 70; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * 4.8; const x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.hypot(x, z) < 1.2) continue; const wall = Math.abs(Math.atan2(x, z)) > 1.2 ? clamp((r - 2.5) / 0.52, 0, 6) * 0.4 : 0; young.push([x, z, 0.7 + rnd() * 0.5, wall]); }
    trees(young, regrow);
  }

  /* A machine that the rail runs through */
  const gate = (parent, w, h, x, inner = M.ink) => {
    const g = new T.Group(); g.position.set(x, 0, RAIL - HOME); parent.add(g);
    box(w, h, 2.3, M.card, 0, h / 2 + 0.02, 0, g, 0.16);
    for (const s of [-1, 1]) { const o = box(0.06, 1.15, 1.45, inner, s * (w / 2), 0.62, 0, g, 0.03); o.castShadow = false; }
    return g;
  };

  /* 2. The smelter */
  const smelter = station(0);
  const glow = new T.PointLight('#ff7a2a', 0, 14, 1.6);
  let pour;
  {
    const g = gate(smelter, 2.6, 1.9, 0, M.hot);
    const slit = box(1.5, 0.12, 0.05, M.hot, 0, 1.5, 1.16, g, 0.02); slit.castShadow = false;
    /* Ladle tipping into a mould beside the furnace */
    const frame = new T.Group(); frame.position.set(3.1, 0, 0.1); smelter.add(frame);
    box(0.16, 3.1, 0.16, M.steel, -0.95, 1.55, 0, frame); box(0.16, 3.1, 0.16, M.steel, 0.95, 1.55, 0, frame); box(2.3, 0.2, 0.3, M.steel, 0, 3.1, 0, frame);
    const ladle = new T.Group(); ladle.position.set(-0.1, 2.3, 0); frame.add(ladle);
    const pot = mesh(new T.LatheGeometry([[0, -0.55], [0.42, -0.55], [0.58, 0.45], [0.5, 0.45], [0.36, -0.46], [0, -0.46]].map(p => new T.Vector2(...p)), 40), M.ink, 0, 0, 0, ladle);
    pot.material = std('#2a3a34', 0.7, 0.3, { side: T.DoubleSide });
    tube(0.5, 0.48, 0.04, M.hot, 0, 0.34, 0, ladle).castShadow = false;
    pour = tube(0.07, 0.045, 1.5, M.hot, 0.52, 1.6, 0, frame, 12); pour.castShadow = false;
    box(1.5, 0.34, 0.9, M.steel, 0.42, 0.2, 0, frame, 0.08); const pool = box(1.24, 0.06, 0.64, M.hot, 0.42, 0.37, 0, frame, 0.03); pool.castShadow = false;
    glow.position.set(3.5, 1.5, 1.2); smelter.add(glow);
    anim.push([smelter, (t, u) => {
      const k = ease(u, 2.45, 2.7) * (1 - ease(u, 3.45, 3.6));
      ladle.rotation.z = -0.62 * k; pour.scale.set(1 + Math.sin(t * 9) * 0.07, Math.max(0.001, k), 1 + Math.cos(t * 8) * 0.07); pour.position.y = 1.62 - 0.55 * (1 - k) * -1; pour.visible = k > 0.02;
      glow.intensity = (26 + Math.sin(t * 7) * 2 + Math.sin(t * 13) * 1.5) * (0.35 + 0.65 * k) * ease(u, 2.0, 2.5) * (u > 10 ? 0.5 : 1 - ease(u, 3.5, 3.9));
    }]);
    /* The hall */
    for (let i = 0; i < 3; i++) {
      const s = new T.Shape([[0, 0], [1.5, 0], [1.5, 1.35], [0, 2.05]].map(p => new T.Vector2(...p)));
      mesh(new T.ExtrudeGeometry(s, { depth: 2.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }), M.card, -4.3 + i * 1.5, 0.03, -2.6, smelter);
      const win = box(0.9, 0.34, 0.04, M.hot, -3.55 + i * 1.5, 0.75, -0.36, smelter, 0.02); win.castShadow = false;
    }
    tube(0.17, 0.23, 3.6, M.card, -4.75, 1.8, -2.0, smelter);
    /* Mountains, a dam and falling water */
    const peak = (x, z, h, r) => {
      const geo = rough(new T.ConeGeometry(r, h, 9, 5), 0.16), p = geo.attributes.position, col = [], c = new T.Color();
      for (let i = 0; i < p.count; i++) { c.set(p.getY(i) > h * 0.12 ? '#ffffff' : '#7fa394'); col.push(c.r, c.g, c.b); }
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      mesh(geo, std('#ffffff', 0.95, 0, { vertexColors: true, flatShading: true }), x, h / 2 - 0.05, z, smelter);
    };
    peak(-2.4, -4.3, 4.6, 2.0); peak(0.6, -4.7, 5.8, 2.3); peak(4.2, -3.3, 3.5, 1.5);
    box(2.5, 3.3, 0.5, M.shade, 1.5, 1.65, -2.2, smelter, 0.08); for (const x of [0.3, 2.7]) box(0.3, 3.6, 0.8, M.card, x, 1.8, -2.1, smelter, 0.08);
    const falls = many(new T.CylinderGeometry(0.05, 0.05, 0.7, 6), M.water, Array.from({ length: 90 }, () => ({ p: [0, 0, 0] })), smelter);
    falls.castShadow = false;
    const drops = Array.from({ length: 90 }, () => [0.55 + rnd() * 1.9, rnd(), 0.7 + rnd() * 0.5]), o = new T.Object3D();
    anim.push([smelter, t => {
      drops.forEach(([x, f, v], i) => { const k = (f + t * v * 0.7) % 1; o.position.set(x, 3.25 - k * k * 3.1, -1.92 + k * 0.5); o.scale.set(1, 0.5 + k, 1); o.updateMatrix(); falls.setMatrixAt(i, o.matrix); });
      falls.instanceMatrix.needsUpdate = true;
    }]);
    pines([[-5.1, -1.4], [-4.9, -0.6, 0.7], [4.9, -1.2, 0.9], [5.2, -0.5, 0.65], [4.6, -1.9, 1.1], [-5.1, 0.4, 0.8]], smelter);
  }

  /* A hollow profile, the shape everything after this is made from */
  const section = (() => {
    const s = new T.Shape(), w = 0.42, h = 0.3;
    s.moveTo(-w, -h); s.lineTo(w, -h); s.lineTo(w, h); s.lineTo(-w, h); s.closePath();
    for (const x of [-0.2, 0.2]) { const p = new T.Path(); p.moveTo(x - 0.16, -0.24); p.lineTo(x - 0.16, 0.24); p.lineTo(x + 0.16, 0.24); p.lineTo(x + 0.16, -0.24); p.closePath(); s.holes.push(p); }
    return s;
  })();
  const profileGeo = new T.ExtrudeGeometry(section, { depth: 1, bevelEnabled: false }); profileGeo.rotateY(Math.PI / 2);

  /* 3. The press */
  const press = station(72);
  let bar, ram;
  {
    const g = gate(press, 1.0, 2.5, -1.2, M.ink);
    box(0.5, 2.9, 2.7, M.steel, 0.3, 1.45, 0, g, 0.12);
    const die = tube(0.86, 0.86, 0.16, M.ink, 0.6, 0.86, 0, g); die.rotation.z = Math.PI / 2;
    const rim = mesh(new T.TorusGeometry(0.86, 0.07, 12, 48), M.alu, 0.68, 0.86, 0, g); rim.rotation.y = Math.PI / 2;
    for (const y of [0.35, 2.3]) for (const z of [-0.95, 0.95]) { const r = tube(0.09, 0.09, 3.1, M.alu, -1.9, y, z, g); r.rotation.z = Math.PI / 2; }
    box(0.5, 2.6, 2.5, M.card, -3.4, 1.3, 0, g, 0.14);
    ram = tube(0.42, 0.42, 1.7, M.alu, -2.6, 0.86, 0, g); ram.rotation.z = Math.PI / 2;
    /* Rollers and the growing bar */
    many(new T.CylinderGeometry(0.09, 0.09, 1.5, 16), M.steel, Array.from({ length: 11 }, (_, i) => ({ p: [0.1 + i * 0.46, 0.46, 2.2], r: [Math.PI / 2, 0, 0] })), press);
    box(5.1, 0.16, 0.12, M.card, 2.4, 0.36, 2.95, press); box(5.1, 0.16, 0.12, M.card, 2.4, 0.36, 1.45, press);
    bar = mesh(profileGeo, M.alu, -0.5, 0.86, 2.2, press);
    /* Stacks waiting behind */
    const pile = [];
    for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - r; i++) pile.push({ p: [-0.6, 0.36 + r * 0.62, -2.9 + i * 0.94 + r * 0.47], s: [3.4, 1, 1] });
    const stack = many(profileGeo, M.alu, pile, press); stack.rotation.y = -Math.PI / 2; stack.position.set(0.55, 0, -4.1);
    for (let i = 0; i < 3; i++) { const b = tube(0.42, 0.42, 1.6, M.alu, -4.1 + (i === 2 ? 0.44 : i * 0.88), i === 2 ? 1.2 : 0.44, -1.6, press); b.rotation.x = Math.PI / 2; }
    pines([[4.9, -2.1, 0.9], [5.2, -1.3, 0.7], [-4.9, -2.7, 0.9], [4.2, -3.6, 1.1], [-3.6, -4.1, 1]], press);
  }

  /* The car */
  const car = new T.Group();
  {
    const s = new T.Shape();
    s.moveTo(-2.0, 0.42); s.lineTo(-2.06, 0.78); s.quadraticCurveTo(-2.02, 1.02, -1.5, 1.06); s.quadraticCurveTo(-0.9, 1.1, 0.4, 1.02); s.lineTo(1.35, 0.92); s.quadraticCurveTo(2.0, 0.84, 2.06, 0.62); s.lineTo(2.04, 0.42);
    s.lineTo(1.72, 0.36); s.absarc(1.28, 0.36, 0.44, 0, Math.PI, false); s.lineTo(-0.84, 0.36); s.absarc(-1.28, 0.36, 0.44, 0, Math.PI, false); s.closePath();
    const body = new T.ExtrudeGeometry(s, { depth: 1.42, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.13, bevelSegments: 6, curveSegments: 24 }); body.translate(0, 0, -0.71);
    mesh(body, std('#ffffff', 0.22, 0.1), 0, 0, 0, car);
    const c = new T.Shape(); c.moveTo(-1.6, 1.0); c.quadraticCurveTo(-1.1, 1.52, -0.42, 1.56); c.quadraticCurveTo(0.3, 1.56, 1.02, 0.98); c.closePath();
    const top = new T.ExtrudeGeometry(c, { depth: 1.08, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.16, bevelSegments: 6, curveSegments: 24 }); top.translate(0, 0, -0.54);
    mesh(top, M.glass, 0, 0.02, 0, car);
    const roof = new T.Shape(); roof.moveTo(-1.12, 1.44); roof.quadraticCurveTo(-0.42, 1.68, 0.3, 1.45); roof.quadraticCurveTo(-0.42, 1.6, -1.12, 1.44);
    const rg = new T.ExtrudeGeometry(roof, { depth: 1.0, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.08, bevelSegments: 3 }); rg.translate(0, 0.02, -0.5);
    mesh(rg, M.card, 0, 0, 0, car);
    box(0.05, 0.07, 1.2, M.charge, 2.12, 0.72, 0, car, 0.02); box(0.05, 0.07, 1.3, M.hot, -2.13, 0.84, 0, car, 0.02);
  }
  const wheels = [];
  for (const x of [-1.28, 1.28]) for (const z of [-0.72, 0.72]) {
    const w = new T.Group(); w.position.set(x, 0.36, z); car.add(w); wheels.push(w);
    const r = tube(0.36, 0.36, 0.24, M.rubber, 0, 0, 0, w, 40); r.rotation.x = Math.PI / 2;
    const h = tube(0.23, 0.23, 0.26, M.alu, 0, 0, 0, w, 5); h.rotation.x = Math.PI / 2;
  }
  scene.add(car);

  /* 4. The road */
  const road = station(146);
  {
    const g = gate(road, 2.3, 2.3, -3.9, M.charge); box(1.5, 0.1, 0.05, M.charge, 0, 1.85, 1.16, g, 0.02);
    const hill = (x, z, r, h, m) => { const q = mesh(new T.SphereGeometry(r, 40, 20, 0, 6.3, 0, 1.57), m, x, 0, z, road); q.scale.y = h / r; };
    hill(-2.2, -3.3, 2.1, 1.0, M.leaf); hill(1.7, -2.7, 2.7, 1.5, M.leaf2); hill(4.2, -1.8, 1.4, 0.7, M.leaf);
    const blade = new T.Shape(); blade.moveTo(-0.05, 0); blade.quadraticCurveTo(-0.13, 0.4, -0.015, 1.75); blade.lineTo(0.02, 1.75); blade.quadraticCurveTo(0.09, 0.5, 0.05, 0); blade.closePath();
    const bg = new T.ExtrudeGeometry(blade, { depth: 0.035, bevelEnabled: false });
    [[-2.3, -3.3, 0.8, 0.9], [1.4, -2.9, 1.4, 1.1], [4.3, -2.0, 0.55, 0.75]].forEach(([x, z, y, k], i) => {
      const w = new T.Group(); w.position.set(x, y, z); w.scale.setScalar(k); road.add(w);
      tube(0.045, 0.1, 3.6, M.card, 0, 1.8, 0, w, 16); box(0.2, 0.2, 0.5, M.card, 0, 3.62, 0.08, w, 0.09);
      const hub = new T.Group(); hub.position.set(0, 3.62, 0.36); w.add(hub);
      for (let j = 0; j < 3; j++) { const b = mesh(bg, M.card, 0, 0, 0, hub); b.rotation.z = (j * Math.PI * 2) / 3; }
      anim.push([road, t => { hub.rotation.z = -t * (1.1 + i * 0.17) + i; }]);
    });
    trees([[-4.6, -1.7, 0.8], [-0.6, -1.1, 0.7], [0.1, -0.7, 0.55], [5.2, -0.2, 0.7], [-4.3, -2.5, 1], [3.1, 0.1, 0.6]], road);
    box(0.42, 1.25, 0.32, M.card, 2.2, 0.65, 0.55, road, 0.1); box(0.24, 0.3, 0.03, M.charge, 2.2, 1.0, 0.72, road, 0.02);
  }

  /* 5. The battery, in five layers */
  const bench = station(216), pack = new T.Group(), layers = {};
  scene.add(pack);
  {
    const lift = box(4.4, 0.24, 2.0, M.card, -2.1, 0.14, -2.5, bench, 0.1); lift.receiveShadow = true;
    tube(2.9, 3.05, 0.22, M.card, 0.2, 0.12, 0.2, bench, 80);
    const halo = mesh(new T.TorusGeometry(2.93, 0.025, 8, 120), M.charge, 0.2, 0.24, 0.2, bench); halo.rotation.x = Math.PI / 2; halo.castShadow = false;
    const layer = (name, y) => { const g = new T.Group(); g.userData = { name, y }; pack.add(g); layers[name] = g; return g; };
    const W = 5, D = 3;
    const f = layer('frame', 0), alu = M.alu.clone();
    for (const s of [-1, 1]) {
      const long = mesh(profileGeo, alu, -W / 2, 0.22, s * (D / 2), f); long.scale.set(W, 0.75, 0.5);
      const end = mesh(profileGeo, alu, s * (W / 2 - 0.1), 0.22, D / 2, f); end.rotation.y = Math.PI / 2; end.scale.set(D, 0.75, 0.5);
    }
    box(W - 0.2, 0.05, D - 0.2, alu, 0, 0.02, 0, f, 0.02);
    for (let i = -1; i <= 1; i++) box(0.08, 0.2, D - 0.3, alu, i * 1.22, 0.14, 0, f, 0.02);
    const p = layer('plate', 0.12), cool = std('#b9d9d0', 0.3, 0.8);
    box(W - 0.42, 0.06, D - 0.42, cool, 0, 0, 0, p, 0.03);
    const pts = []; for (let i = 0; i < 9; i++) { const x = -2.05 + i * 0.51; pts.push(new T.Vector3(x, 0.05, i % 2 ? 1.05 : -1.05), new T.Vector3(x, 0.05, i % 2 ? -1.05 : 1.05)); }
    const pipe = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.12), 260, 0.045, 8), M.charge.clone(), 0, 0, 0, p); pipe.castShadow = false;
    const c = layer('cells', 0.2), cellM = std('#f7faf8', 0.4, 0.1), capM = M.charge.clone(), list = [];
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) list.push([-2.07 + i * 0.268 + Math.floor(i / 4) * 0.035, -0.93 + j * 0.62]);
    many(new T.RoundedBoxGeometry(0.235, 0.42, 0.57, 2, 0.03), cellM, list.map(([x, z]) => ({ p: [x, 0.21, z] })), c);
    many(new T.CylinderGeometry(0.04, 0.04, 0.035, 12), capM, list.flatMap(([x, z]) => [{ p: [x, 0.435, z - 0.16] }, { p: [x, 0.435, z + 0.16] }]), c);
    const b = layer('copper', 0.66), cu = M.copper.clone();
    for (const z of [-0.77, -0.15, 0.47, 1.09]) many(new T.RoundedBoxGeometry(0.44, 0.035, 0.13, 2, 0.015), cu, Array.from({ length: 8 }, (_, i) => ({ p: [-1.94 + i * 0.553, 0, z] })), b);
    const run = new T.TubeGeometry(new T.CatmullRomCurve3([[-2.05, 0.02, -1.1], [-2.3, 0.05, -0.4], [-2.3, 0.05, 0.6], [-1.9, 0.05, 1.25], [0, 0.05, 1.3], [1.9, 0.05, 1.25], [2.28, 0.05, 0.7]].map(q => new T.Vector3(...q))), 120, 0.05, 10);
    mesh(run, cu, 0, 0, 0, b); box(0.34, 0.07, 1.1, cu, 2.24, 0.05, 0.05, b, 0.02);
    const l = layer('lid', 0.78), lidM = M.alu.clone(); lidM.roughness = 0.34;
    box(W + 0.04, 0.09, D + 0.2, lidM, 0, 0, 0, l, 0.045); box(W - 0.5, 0.1, D - 0.4, lidM, 0, 0.06, 0, l, 0.05);
    for (let i = 0; i < 7; i++) box(0.2, 0.05, D - 0.9, lidM, -1.8 + i * 0.6, 0.12, 0, l, 0.025);
    many(new T.CylinderGeometry(0.045, 0.045, 0.05, 6), M.ink, Array.from({ length: 18 }, (_, i) => ({ p: [-2.4 + (i % 9) * 0.6, 0.06, i < 9 ? -1.5 : 1.5] })), l);
    for (const g of Object.values(layers)) {
      mesh(new T.BoxGeometry(5.2, 0.42, 3.3), M.ink, 0, 0.08, 0, g).visible = false; // an unseen, easier target for fingers
      g.userData.mats = new Set(); g.traverse(m => { if (m.isMesh && m.material !== M.ink) { g.userData.mats.add(m.material); m.material.userData.e ??= [m.material.emissive.clone(), m.material.emissiveIntensity]; } });
    }
  }
  const spinBase = 0.5;
  let spin = 0, spinTo = 0, chosen = '', open = 0;

  /* 6. Recycling */
  const plant = station(288);
  const HOPPER = new T.Vector3(-2.5, 3.5, 0.2);
  let teeth, heaps;
  {
    const g = new T.Group(); g.position.set(HOPPER.x, 0, HOPPER.z); plant.add(g);
    box(2.3, 2.2, 2.1, M.card, 0, 1.1, 0, g, 0.16);
    const hop = new T.LatheGeometry([[0.85, 0], [1.75, 0.95], [1.68, 0.98], [0.78, 0.04]].map(p => new T.Vector2(...p)), 4, Math.PI / 4); mesh(hop, std('#f4f7f5', 0.8, 0, { side: T.DoubleSide, flatShading: true }), 0, 2.15, 0, g);
    box(1.3, 0.7, 0.05, M.ink, 0, 1.35, 1.06, g, 0.04);
    teeth = [-0.3, 0.3].map(x => { const r = new T.Group(); r.position.set(x, 1.35, 1.12); g.add(r); const w = tube(0.2, 0.2, 0.1, M.steel, 0, 0, 0, r, 24); w.rotation.x = Math.PI / 2; for (let i = 0; i < 9; i++) { const q = box(0.1, 0.1, 0.1, M.steel, Math.cos(i * 0.698) * 0.23, Math.sin(i * 0.698) * 0.23, 0, r, 0.01); q.rotation.z = i * 0.698; } return r; });
    box(1.1, 0.7, 0.9, M.steel, 1.5, 1.75, 0, g, 0.1);
    const bins = [[0.6, M.alu], [2.2, M.copper], [3.8, M.black]];
    heaps = bins.map(([x, m]) => {
      for (const s of [-1, 1]) { box(1.36, 0.62, 0.07, M.card, x, 0.33, 0.2 + s * 0.66, plant, 0.03); box(0.07, 0.62, 1.36, M.card, x + s * 0.66, 0.33, 0.2, plant, 0.03); }
      return mesh(rough(new T.ConeGeometry(0.62, 0.62, 18, 5), 0.18), m === M.black ? m : std(m.color, 0.45, 0.8, { flatShading: true }), x, 0.5, 0.2, plant);
    });
    const N = 150, seeds = Array.from({ length: N }, (_, i) => [i % 3, rnd(), (rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, 0.75 + rnd() * 0.5]), o = new T.Object3D();
    const flows = bins.map(([, m]) => { const q = many(rough(new T.BoxGeometry(0.13, 0.03, 0.1), 0.5), m, Array.from({ length: N / 3 }, () => ({ p: [0, 0, 0] })), plant); q.castShadow = false; return q; });
    anim.push([plant, (t, u) => {
      const k = ease(u, 9.45, 9.7) * (1 - ease(u, 10.4, 10.7));
      teeth[0].rotation.z = -t * 2.4; teeth[1].rotation.z = t * 2.4;
      heaps.forEach((h, i) => { const s = 0.15 + 0.85 * ease(u, 9.5 + i * 0.08, 10.2); h.scale.set(1, s, 1); h.position.y = 0.2 + 0.31 * s; });
      const n = [0, 0, 0];
      seeds.forEach(([b, f, dx, dz, v]) => {
        const q = (f + t * 0.62 * v) % 1, x0 = -0.55, x1 = bins[b][0] + dx * 0.8;
        o.position.set(lerp(x0, x1, q), 1.75 + 2.4 * q * (0.55 + b * 0.25) * (1 - q) * 1.6 - 1.2 * q * q, 0.2 + dz * (0.4 + q * 0.6));
        o.rotation.set(t * 3 * v + f * 9, f * 20, t * 2); o.scale.setScalar(k * (q > 0.97 ? 0 : 1) || 0.0001); o.updateMatrix();
        flows[b].setMatrixAt(n[b]++, o.matrix);
      });
      flows.forEach(q => { q.instanceMatrix.needsUpdate = true; q.visible = k > 0.01; });
    }]);
    /* Where the powder is turned back into metals */
    const bubbles = many(new T.SphereGeometry(0.05, 10, 8), M.water, Array.from({ length: 28 }, () => ({ p: [0, 0, 0] })), plant); bubbles.castShadow = false;
    const liquids = [];
    for (let i = 0; i < 4; i++) {
      const x = 0.2 + i * 1.25;
      tube(0.5, 0.54, 0.24, M.card, x, 0.14, -2.4, plant); tube(0.5, 0.5, 0.14, M.card, x, 3.1, -2.4, plant);
      const j = tube(0.44, 0.44, 2.8, M.jar, x, 1.66, -2.4, plant); j.castShadow = false;
      const l = tube(0.38, 0.38, 1, std(['#6fe3b0', '#4fc592', '#2f9c72', '#a9f0d2'][i], 0.25, 0, { emissive: ['#6fe3b0', '#4fc592', '#2f9c72', '#a9f0d2'][i], emissiveIntensity: 0.25 }), x, 0.8, -2.4, plant); liquids.push(l);
      if (i < 3) { const q = mesh(new T.TorusGeometry(0.62, 0.05, 10, 30, Math.PI), M.steel, x + 0.625, 3.16, -2.4, plant); q.castShadow = false; }
    }
    anim.push([plant, (t, u) => {
      liquids.forEach((l, i) => { const h = 0.5 + (1.1 + 0.35 * Math.sin(i * 2.1)) * ease(u, 9.4 + i * 0.12, 10.2 + i * 0.05); l.scale.y = h; l.position.y = 0.26 + h / 2; });
      for (let i = 0; i < 28; i++) { const l = liquids[i % 4], k = (i * 0.37 + t * 0.35) % 1; o.position.set(l.position.x + Math.sin(i * 5) * 0.24, 0.3 + k * l.scale.y * 0.95, -2.4 + 0.36); o.rotation.set(0, 0, 0); o.scale.setScalar(0.5 + k * 0.7); o.updateMatrix(); bubbles.setMatrixAt(i, o.matrix); }
      bubbles.instanceMatrix.needsUpdate = true;
    }]);
    pines([[-4.9, -2.2, 0.9], [-4.3, -3.1, 1.1], [-3.4, -3.5, 0.8], [5.3, -1.2, 0.8]], plant);
  }

  /* The travelling metal, in its different forms */
  const metal = new T.Group(); scene.add(metal);
  const cart = new T.Group(); metal.add(cart);
  box(1.25, 0.12, 0.95, M.card, 0, 0.22, 0, cart, 0.05); for (const x of [-0.4, 0.4]) for (const z of [-0.36, 0.36]) { const w = tube(0.1, 0.1, 0.08, M.ink, x, 0.14, z, cart, 16); w.rotation.x = Math.PI / 2; }
  const ore = new T.Group(); metal.add(ore);
  { const g = rough(new T.IcosahedronGeometry(0.5, 2), 0.24), m = std('#a03f1e', 0.95, 0, { flatShading: true }); mesh(g, m, 0, 0.72, 0, ore); const a = mesh(g, m, 0.42, 0.46, 0.22, ore); a.scale.setScalar(0.45); const b = mesh(g, m, -0.42, 0.44, -0.2, ore); b.scale.setScalar(0.4); b.rotation.y = 2; const c = mesh(g, m, -0.28, 0.42, 0.32, ore); c.scale.setScalar(0.33); }
  const ingotGeo = (() => { const s = new T.Shape([[-0.34, 0], [0.34, 0], [0.24, 0.36], [-0.24, 0.36]].map(p => new T.Vector2(...p))); const g = new T.ExtrudeGeometry(s, { depth: 1.05, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 4 }); g.rotateY(Math.PI / 2); g.translate(-0.525, 0.32, 0); return g; })();
  const warm = M.alu.clone(); warm.emissive = new T.Color('#ff3a00');
  const ingot = mesh(ingotGeo, warm, 0, 0, 0, metal);
  const chips = many(rough(new T.BoxGeometry(0.2, 0.05, 0.15), 0.5), M.alu, Array.from({ length: 46 }, () => { const a = rnd() * 6.3, r = rnd() * 0.42; return { p: [Math.cos(a) * r, 0.33 + (0.46 - r) * rnd() * 0.75, Math.sin(a) * r * 0.8], r: [rnd() * 3, rnd() * 6, rnd() * 3] }; }), metal);
  const profile = mesh(profileGeo, M.alu, 0, 0, 0, metal); profile.scale.set(1.9, 1, 1); profile.position.set(-0.95, 0.62, 0);
  const show = (o, k) => { o.visible = k > 0.01; o.userData.s ??= o.scale.clone(); if (o.visible) o.scale.copy(o.userData.s).multiplyScalar(k); };

  /* The circle lighting up, with metal running round it */
  const loopCurve = new T.CatmullRomCurve3(Array.from({ length: 72 }, (_, i) => polar(290 + i * 5, RAIL, 0.16)), true);
  const loop = mesh(new T.TubeGeometry(loopCurve, 360, 0.2, 8, true), M.charge.clone(), 0, 0, 0, scene);
  loop.material = new T.MeshBasicMaterial({ color: '#6fe3b0', toneMapped: false, fog: false });
  loop.castShadow = loop.receiveShadow = false;
  const loopCount = loop.geometry.index.count;
  const runners = many(ingotGeo, M.alu, Array.from({ length: 15 }, () => ({ p: [0, 0, 0] })), scene), ro = new T.Object3D();

  /* Fit */
  let W = 1, H = 1, tall = false;
  const resize = () => {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    tall = W <= H || (W <= 760 && H > 560);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
  };
  resize();

  const eye = new T.Vector3(), aim = new T.Vector3(), tmp = new T.Vector3(), tmpA = new T.Vector3(), tmpB = new T.Vector3();
  const ray = new T.Raycaster(), mouse = new T.Vector2();
  let slow = 0, frames = 0;

  const frame = (u, dt, time) => {
    /* Light */
    const night = NIGHT(u)[0], wide = ease(u, 10.4, 11.3);
    scene.background.copy(day).lerp(dark, night); scene.fog.color.copy(scene.background);
    sun.intensity = lerp(2.5, 0.42, night) + wide * 1.1; sky.intensity = lerp(0.75, 0.2, night) + wide * 0.25;
    sun.color.set('#fff4e2').lerp(tmpC.set('#a9d8ff'), night * 0.6 * (1 - wide));
    scene.environmentIntensity = lerp(0.62, 0.34, night) + wide * 0.12; floor.material.opacity = lerp(0.13, 0.3, night);

    /* Camera */
    const [ca, cr, ch, ar, ah] = CAMERA(u);
    polar(ca, cr, ch, eye); polar(ca, ar, ah, aim);
    const need = lerp(tall ? 10.2 : 16.6, tall ? 50 : 96, wide), dist = eye.distanceTo(aim), have = 2 * dist * Math.tan(14 * RAD) * camera.aspect;
    const pull = Math.max(1, need / have) * (u < 1 && tall ? lerp(0.62, 1, ease(u, 0, 1)) : 1);
    eye.sub(aim).multiplyScalar(pull).add(aim);
    camera.position.copy(eye); camera.lookAt(aim);
    const d = dist * pull;
    scene.fog.near = lerp(d + 5, 400, wide); scene.fog.far = lerp(d + 24, 700, wide);
    const intro = 1 - ease(u, 0.6, 1.1);
    camera.setViewOffset(W, H, tall ? 0 : -W * lerp(0.215, 0.2, wide), H * (tall ? lerp(lerp(lerp(0.145, 0.19, ease(u, 6.1, 6.6) * (1 - ease(u, 8.95, 9.3))), 0.17, wide), -0.13, intro) : 0), W, H);
    camera.updateProjectionMatrix();

    /* Only the models near the camera are drawn, until the whole circle is shown. */
    for (const s of stations) { const off = Math.abs(((s.userData.deg - ca + 540) % 360) - 180); s.visible = wide > 0 || off < 62; }
    if (wide > 0) for (const s of stations) if (s !== mine) s.visible = true;
    const light = lerp(12, 38, wide); frustum(light > 12.5 ? 40 : 12);
    polar(ca, ar, 0, sun.target.position).multiplyScalar(1 - wide);
    sun.position.copy(sun.target.position).add(polar(ca - 38, 16, 26, tmp).multiplyScalar(light > 12.5 ? 2 : 1));
    for (const [g, f] of anim) if (g.visible) f(time, u);
    regrow.visible = u > 10.5; if (regrow.visible) regrow.children.forEach(c => { c.scale.y = Math.max(0.001, ease(u, 10.8, 11.6)); });

    /* Metal */
    const a = METAL(u)[0], away = u > 5.9 && u < 9.6;
    place(a, metal); metal.visible = !away;
    const inOre = 1 - ease(a, -3, 0), out2 = ease(a, 0.5, 3), toPress = ease(a, 66, 69), shaped = ease(a, 76, 84), toCar = ease(a, 126, 129);
    const shredded = u > 9.5 ? ease(a, 288, 293) : 0, remelt = ease(a, 358, 360.5);
    show(ore, a < 1 ? inOre : 0);
    show(chips, u > 9 ? shredded * (1 - remelt) : 0);
    show(ingot, u > 9 ? remelt * (1 - ease(u, 11.4, 11.6)) : out2 * (1 - toPress));
    show(profile, u < 9 ? shaped * (1 - toCar) : 0);
    show(cart, u > 9 ? shredded * (1 - ease(u, 11.4, 11.6)) : 1 - toCar);
    cart.visible &&= !(a > 66 && a < 78);
    warm.emissiveIntensity = u < 9 ? 1.7 * (1 - ease(u, 3.0, 3.75)) : 0;
    const grown = ease(u, 3.95, 4.62) * (1 - ease(u, 4.66, 4.82));
    bar.visible = grown > 0.005; bar.scale.x = Math.max(0.01, 5.6 * grown); ram.position.x = -2.6 + 0.9 * ease(u, 3.9, 4.6);

    /* Car: drives out of the workshop, then parks on the lift */
    const born = ease(a, 128, 133), driving = u < 9.6 && born > 0.01;
    car.visible = driving && u > 4.8;
    if (car.visible) {
      place(Math.min(a, 205), car); car.position.y = 0.04;
      const park = ease(u, 6.2, 6.62);
      bench.localToWorld(tmp.set(-2.1, 0.27, -2.5)); car.position.lerp(tmp, park); car.rotation.y = lerp(car.rotation.y, bench.rotation.y, park);
      car.position.y += Math.sin(time * 9) * 0.006 * (1 - park) + 0.7 * ease(u, 6.3, 6.6) * (1 - ease(u, 6.6, 6.9));
      car.scale.setScalar(0.92 * born);
      wheels.forEach(w => { w.rotation.z = -a * RAD * RAIL / 0.36; });
    }

    /* Battery: out from under the car, open, then on to the shredder */
    const out = ease(u, 6.35, 6.85), gone = ease(u, 8.95, 9.45), drop = ease(u, 9.45, 9.68);
    pack.visible = u > 6.3 && u < 9.7;
    if (pack.visible) {
      const target = ease(u, 6.95, 8.0) * (1 - ease(u, 8.75, 9.1));
      open = target;
      spin += (spinTo - spin) * (1 - Math.exp(-dt * 7));
      car.getWorldPosition(tmpA); tmpA.y += 0.12;
      bench.localToWorld(tmpB.set(0.2, 0.75 + Math.sin(time * 1.1) * 0.05, 0.2));
      pack.position.lerpVectors(tmpA, tmpB, out);
      plant.localToWorld(tmp.copy(HOPPER)); tmp.y += 1.2 * (1 - drop) - 1.6 * drop;
      if (gone > 0) {
        /* Follow the ring rather than cut across it. */
        const ang = lerp(217, 282, gone); polar(ang, HOME + Math.sin(gone * Math.PI) * 3, lerp(0.8, tmp.y, gone) + Math.sin(gone * Math.PI) * 1.2, pack.position).lerp(tmp, ease(gone, 0.7, 1));
      }
      pack.rotation.y = bench.rotation.y + lerp(0, -spinBase + spin + Math.sin(time * 0.3) * 0.06, out) * (1 - gone) + gone * 72 * RAD;
      pack.scale.setScalar(lerp(lerp(0.5, 0.88, out), 0.36, gone) * (1 - 0.6 * drop));
      ['frame', 'plate', 'cells', 'copper', 'lid'].forEach((n, i) => {
        const g = layers[n], late = ease(open, i === 4 ? 0 : (4 - i) * 0.16, 0.52 + (4 - i) * 0.12);
        g.position.y = g.userData.y + [0, 0.95, 1.75, 2.85, 3.75][i] * late;
        const on = chosen === n && open > 0.3;
        g.userData.k = (g.userData.k ?? 0) + ((on ? 1 : 0) - (g.userData.k ?? 0)) * (1 - Math.exp(-dt * 9));
        g.position.x = 0; g.scale.setScalar(1 + 0.05 * g.userData.k);
        const pulse = g.userData.k * (0.34 + 0.08 * Math.sin(time * 3));
        g.userData.mats.forEach(m => { const [e, s] = m.userData.e; m.emissive.copy(e); m.emissiveIntensity = s; if (pulse > 0.005 && m.color.getHexString() !== '6fe3b0') { m.emissive.set('#3fd394'); m.emissiveIntensity = pulse; } });
      });
    }

    if (wide > 0) { // everything back in its place for the view from above
      pack.visible = car.visible = true;
      for (const g of Object.values(layers)) { g.position.y = g.userData.y; g.scale.setScalar(1); }
      bench.localToWorld(pack.position.set(0.2, 0.4, 0.2)); pack.rotation.y = bench.rotation.y - spinBase; pack.scale.setScalar(0.88);
      road.localToWorld(car.position.set(0.6, 0.04, 2.2)); car.rotation.y = road.rotation.y; car.scale.setScalar(0.92);
    }

    /* The circle */
    const lit = ease(u, 10.55, 11.45);
    loop.visible = lit > 0.002; loop.geometry.setDrawRange(0, Math.floor((loopCount * lit) / 48) * 48);
    runners.visible = lit > 0.98;
    if (runners.visible) {
      const grow = ease(u, 11.4, 11.6);
      for (let i = 0; i < 15; i++) { const g = i * 24 + time * 5; polar(g, RAIL, 0.1, ro.position); ro.rotation.y = g * RAD; ro.scale.setScalar(Math.max(0.001, grow * 1.5)); ro.updateMatrix(); runners.setMatrixAt(i, ro.matrix); }
      runners.instanceMatrix.needsUpdate = true;
    }

    renderer.render(scene, camera);
    const paper = `#${scene.background.getHexString()}`;

    /* If a device struggles, draw fewer pixels. */
    if (++frames > 20 && dt > 0.026) slow++; else slow = Math.max(0, slow - 0.5);
    if (slow > 24 && ratio > 0.9) { ratio = Math.max(0.85, ratio * 0.8); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); slow = 0; frames = 0; }
    return paper;
  };
  const tmpC = new T.Color();

  return {
    frame, resize,
    select: n => { chosen = n; },
    turn: d => { spinTo += d * 4.2; },
    pick: (x, y) => {
      if (!pack.visible || open < 0.2) return '';
      const r = canvas.getBoundingClientRect();
      mouse.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      let o = ray.intersectObject(pack, true)[0]?.object;
      while (o && !o.userData.name) o = o.parent;
      return o?.userData.name ?? '';
    },
  };
}
