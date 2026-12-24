/* Every product: { g: its model, build(k): 0 = raw material, 1 = finished, idle(t): what it does when finished }.
   k runs through two captions, so the first step ends near 0.5. Models stand on y = 0. */
import { T, M, mat, mesh, box, tube, torus, ball, lathe, group, bar, pipe, extrude, shape, size, many, strip, label, lerp, ease, pop, clamp } from './kit.js';

const profileShape = () => {
  const s = shape([[-0.14, -0.1], [0.14, -0.1], [0.14, 0.1], [-0.14, 0.1]]);
  for (const x of [-0.068, 0.068]) { const p = new T.Path(); p.moveTo(x - 0.05, -0.078); p.lineTo(x - 0.05, 0.078); p.lineTo(x + 0.05, 0.078); p.lineTo(x + 0.05, -0.078); p.closePath(); s.holes.push(p); }
  return s;
};
const glowing = new T.Color('#ff6a12');
/* A copy of a metal that can be made to glow, from 0 (cold) to 1 (straight from the furnace). */
const heat = m => { const c = m.clone(), base = m.color.clone(), metal = m.metalness; c.emissive = new T.Color('#ff4a00'); c.emissiveIntensity = 0; c.userData.heat = q => { q = clamp(q); c.color.copy(base).lerp(glowing, q); c.metalness = metal * (1 - q); c.emissiveIntensity = q * 0.55; c.envMapIntensity = 1.2 * (1 - q * 0.8); }; return c; };

/* AAA and AA share a can, a cap and a label. */
const cylinderCell = (g, r, h, text, colour, ink) => {
  const can = tube(r, r, h, M.steel, 0, h / 2, 0, g, 48, true); can.material = M.steel.clone(); can.material.side = T.DoubleSide;
  const foot = tube(r, r, 0.04, M.steel, 0, 0.02, 0, g, 48);
  const cap = group(g); tube(r * 0.97, r * 0.97, 0.05, M.steel, 0, 0, 0, cap, 48); tube(r * 0.36, r * 0.4, 0.12, M.steel, 0, 0.07, 0, cap, 32);
  const wrap = tube(r * 1.02, r * 1.02, h * 0.95, label(text, colour, ink), 0, h / 2, 0, g, 48, true);
  return { can, foot, cap, wrap, close: k => {
    size(cap, 1); cap.visible = k > 0.01; cap.position.y = h + 0.02 + (1 - ease(k, 0, 0.45)) * 1.2;
    wrap.visible = k > 0.5; wrap.scale.y = Math.max(0.001, ease(k, 0.5, 0.95)); wrap.position.y = h * 0.025 + (h * 0.95 * wrap.scale.y) / 2;
  } };
};
const mould = (g, w, h, d) => {
  const top = group(g), low = group(g);
  box(w, h, d, M.steel, 0, h / 2, 0, top, 0.08); box(w * 0.6, 0.2, d * 0.5, M.ink, 0, h + 0.1, 0, top, 0.05); bar([0, h + 0.1, 0], [0, h + 2.4, 0], 0.11, M.alu, top);
  box(w, h * 0.45, d, M.steel, 0, h * 0.22, 0, low, 0.08);
  return k => { // comes together, presses, then leaves
    const on = ease(k, 0, 0.1) * (1 - ease(k, 0.78, 0.92));
    size(low, on); top.visible = on > 0.01; top.scale.setScalar(Math.max(0.001, on));
    top.position.y = h * 0.45 + (1 - ease(k, 0.12, 0.34)) * 1.4 + ease(k, 0.5, 0.72) * 1.7;
  };
};

export const MAKE = {
  frame: g => {
    const s = profileShape(), W = 3.0, D = 1.9, parts = [];
    const add = (len, x, z, turn, dx, dz) => { const o = group(g, x, 0.7, z); const m = extrude(s, len, heat(M.alu), 0, 0, -len / 2, o); o.rotation.y = turn; parts.push({ o, m, x, z, dx, dz }); };
    add(W, 0, D / 2, Math.PI / 2, 0, 1.4); add(W, 0, -D / 2, Math.PI / 2, 0, -1.4); add(D, W / 2, 0, 0, 1.6, 0); add(D, -W / 2, 0, 0, -1.6, 0);
    const cross = [-0.75, 0, 0.75].map(x => box(0.09, 0.13, D - 0.1, M.alu, x, 0.68, 0, g, 0.02)), corner = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => box(0.34, 0.26, 0.34, M.charge, a * W / 2, 0.7, b * D / 2, g, 0.05));
    return { build: k => {
      parts.forEach((p, i) => { const a = i * 0.08, grow = ease(k, a, a + 0.24), j = ease(k, 0.46 + i * 0.03, 0.62 + i * 0.03); p.m.scale.z = Math.max(0.001, grow); p.m.position.z = -(i < 2 ? W : D) / 2; p.o.visible = grow > 0.01; p.o.position.set(p.x + p.dx * (1 - j) * 0.45, 0.7 + (1 - j) * 0.35, p.z + p.dz * (1 - j) * 0.45); p.m.material.userData.heat(1 - ease(k, a + 0.15, a + 0.4)); });
      corner.forEach((c, i) => size(c, pop(k, 0.66 + i * 0.03, 0.8 + i * 0.03))); cross.forEach((c, i) => { const j = ease(k, 0.74 + i * 0.05, 0.88 + i * 0.05); c.visible = j > 0; c.position.y = 0.68 + (1 - j) * 1.4; });
    }, idle: t => { g.rotation.y = 0.5 + Math.sin(t * 0.5) * 0.3; } };
  },
  can: g => {
    const wall = M.alu.clone(); wall.side = T.DoubleSide;
    const disc = tube(0.95, 0.95, 0.05, M.alu, 0, 0.05, 0, g, 60);
    const body = lathe([[0, 0.05], [0.42, 0.02], [0.5, 0.0], [0.6, 0.14], [0.6, 1.72], [0.5, 1.94], [0.5, 1.98]], wall, 0, 0, 0, g);
    const paint = lathe([[0.606, 0.16], [0.606, 1.7]], mat('#0a5c46', 0.3, 0.35), 0, 0, 0, g), band = lathe([[0.612, 0.55], [0.612, 1.2]], mat('#6fe3b0', 0.3, 0.2), 0, 0, 0, g);
    const lid = group(g); lathe([[0, 0], [0.42, 0], [0.45, 0.04], [0.51, 0.05], [0.51, 0.0]], M.alu, 0, 0, 0, lid); const tab = torus(0.1, 0.025, M.alu, 0, 0.03, 0.1, lid); tab.rotation.x = Math.PI / 2; tab.scale.x = 0.75;
    const punch = group(g); tube(0.46, 0.46, 1.7, M.steel, 0, 0.85, 0, punch); box(1.5, 0.3, 0.9, M.ink, 0, 1.8, 0, punch, 0.08);
    return { build: k => {
      const d = ease(k, 0.14, 0.42); size(disc, ease(k, 0, 0.1) * (d < 0.5 ? 1 - d * 0.75 : 0.6)); disc.visible = d < 0.35 && k > 0; if (disc.visible) disc.scale.y = 1;
      body.visible = d >= 0.02; body.scale.set(lerp(1.35, 1, d), Math.max(0.03, d), lerp(1.35, 1, d));
      const on = ease(k, 0.03, 0.1) * (1 - ease(k, 0.44, 0.52)); size(punch, on); punch.position.y = 0.1 + (1 - ease(k, 0.08, 0.16)) * 1.4 + ease(k, 0.42, 0.5) * 2.5;
      const l = ease(k, 0.55, 0.7); lid.visible = l > 0; lid.position.y = 1.95 + (1 - l) * 1.1; lid.rotation.y = (1 - l) * 3;
      for (const [p, a] of [[paint, 0.7], [band, 0.84]]) { const q = ease(k, a, a + 0.15); p.visible = q > 0; p.scale.y = Math.max(0.001, q); p.position.y = p === band ? 0.87 * (1 - q) : 0.16 * (1 - q); }
    }, idle: t => { g.rotation.y = t * 0.6; } };
  },
  bike: g => {
    const R = [-1.02, 0.5, 0], F = [1.02, 0.5, 0], B = [-0.18, 0.46, 0], S = [-0.42, 1.36, 0], H = [0.68, 1.42, 0], L = [0.74, 1.18, 0], red = mat('#0a5c46', 0.25, 0.4);
    const tubes = [[B, S], [S, H], [B, L], [R, B], [R, [S[0], 1.28, 0]], [L, F], [L, [0.62, 1.66, 0]], [S, [-0.47, 1.56, 0]]].map(([a, b], i) => bar(a, b, i > 2 && i < 5 ? 0.035 : 0.05, red, g));
    const wheels = [R, F].map(p => { const w = group(g, ...p); torus(0.48, 0.045, M.rubber, 0, 0, 0, w); torus(0.435, 0.018, M.alu, 0, 0, 0, w); const h = tube(0.05, 0.05, 0.14, M.alu, 0, 0, 0, w, 16); h.rotation.x = Math.PI / 2; for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI; bar([Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0], [-Math.cos(a) * 0.43, -Math.sin(a) * 0.43, 0], 0.006, M.alu, w); } return w; });
    const saddle = box(0.42, 0.08, 0.18, M.ink, -0.48, 1.6, 0, g, 0.04), bars = group(g, 0.62, 1.68, 0), crank = group(g, ...B);
    bar([0, 0, -0.34], [0, 0, 0.34], 0.03, M.alu, bars); for (const s of [-1, 1]) { const q = bar([0, 0, s * 0.34], [-0.16, 0.02, s * 0.4], 0.04, M.rubber, bars); q.castShadow = true; }
    const ring = torus(0.13, 0.022, M.alu, 0, 0, 0.08, crank); ring.castShadow = true; bar([0, 0, 0.1], [0.22, 0, 0.1], 0.02, M.alu, crank); bar([0, 0, -0.1], [-0.22, 0, -0.1], 0.02, M.alu, crank);
    const spark = ball(0.07, M.hot, 0, 0, 0, g);
    return { build: k => {
      let hotAt = null; tubes.forEach((b, i) => { const a = i * 0.055, q = ease(k, a, a + 0.09); b.userData.grow(q); if (q > 0 && q < 1) hotAt = b.localToWorld(new T.Vector3(0, 1, 0)); });
      spark.visible = !!hotAt; if (hotAt) spark.position.copy(g.worldToLocal(hotAt));
      wheels.forEach((w, i) => { const q = pop(k, 0.55 + i * 0.08, 0.7 + i * 0.08); size(w, q); w.position.z = (1 - clamp(q)) * 1.2; });
      size(crank, pop(k, 0.7, 0.82)); size(bars, pop(k, 0.76, 0.88)); size(saddle, pop(k, 0.84, 0.96));
    }, idle: t => { wheels.forEach(w => { w.rotation.z = -t * 2.5; }); crank.rotation.z = -t * 1.2; g.rotation.y = Math.sin(t * 0.45) * 0.45; } };
  },
  motor: g => {
    const m = group(g, 0, 1.12, 0); const ringM = M.steel.clone(); ringM.side = T.DoubleSide;
    const st = mesh(new T.LatheGeometry([[0.82, -0.42], [1.02, -0.42], [1.02, 0.42], [0.82, 0.42], [0.82, -0.42]].map(p => new T.Vector2(...p)), 64), ringM, 0, 0, 0, m); st.rotation.x = Math.PI / 2;
    const coils = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, o = group(m); o.rotation.z = a; const c = group(o, 0, 0.7, 0); for (let j = 0; j < 4; j++) { const q = torus(0.17, 0.034, M.copper, 0, -0.1 + j * 0.07, 0, c); q.rotation.x = Math.PI / 2; q.scale.set(1, 1.95, 1); } box(0.2, 0.32, 0.6, M.steel, 0, 0, 0, c, 0.03); return c; });
    const rotor = group(m); const ro = tube(0.44, 0.44, 0.74, M.alu, 0, 0, 0, rotor); ro.rotation.x = Math.PI / 2; for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; box(0.2, 0.06, 0.76, i % 2 ? M.charge : M.green, Math.sin(a) * 0.43, Math.cos(a) * 0.43, 0, rotor, 0.02).rotation.z = -a; } const sh = tube(0.1, 0.1, 1.9, M.alu, 0, 0, 0, rotor); sh.rotation.x = Math.PI / 2; box(0.05, 0.05, 0.3, M.ink, 0, 0.1, 0.8, rotor, 0.01);
    for (const s of [-1, 1]) box(0.3, 0.2, 0.7, M.card, s * 0.62, 0.1, 0, g, 0.05);
    return { build: k => { size(st, pop(k, 0, 0.1)); coils.forEach((c, i) => { const q = ease(k, 0.08 + i * 0.043, 0.17 + i * 0.043); size(c, q); c.rotation.y = (1 - q) * 9; }); const r = ease(k, 0.55, 0.74); rotor.visible = r > 0; rotor.position.z = (1 - r) * 2.4; rotor.rotation.z = ease(k, 0.78, 1) * 6; g.rotation.y = 0.6; }, idle: t => { rotor.rotation.z = t * 5; } };
  },
  cable: g => {
    const pts = []; for (let i = 0; i <= 90; i++) { const a = i * 0.32, r = 0.86 - (i > 80 ? (i - 80) * 0.02 : 0); pts.push([Math.cos(a) * r - 0.35, 0.12 + i * 0.0085, Math.sin(a) * r * 0.9]); }
    pts.push([0.6, 1.0, 0.4], [1.0, 1.25, 0.35], [1.3, 1.45, 0.3]);
    const wire = pipe(pts, 0.035, M.copper, g, 420), cover = pipe(pts, 0.066, mat('#12382d', 0.6), g, 420);
    const plug = group(g, 1.42, 1.55, 0.28); plug.rotation.z = 0.62; const h = tube(0.15, 0.12, 0.5, M.card, 0, 0, 0, plug); h.rotation.z = Math.PI / 2; const f = tube(0.24, 0.24, 0.24, M.ink, 0.3, 0, 0, plug); f.rotation.z = Math.PI / 2; torus(0.24, 0.02, M.charge, 0.42, 0, 0, plug).rotation.y = Math.PI / 2;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; const p = tube(0.035, 0.035, 0.12, M.copper, 0.44, Math.cos(a) * 0.12, Math.sin(a) * 0.12, plug, 12); p.rotation.z = Math.PI / 2; }
    return { build: k => { wire.userData.grow(ease(k, 0, 0.5)); cover.userData.grow(ease(k, 0.5, 0.8)); size(plug, pop(k, 0.8, 0.95)); }, idle: t => { g.rotation.y = Math.sin(t * 0.4) * 0.5; } };
  },
  heatpump: g => {
    const pts = []; for (let i = 0; i <= 150; i++) { const a = i * 0.36; pts.push([Math.cos(a) * 0.62, 0.42 + i * 0.0088, Math.sin(a) * 0.3 - 0.05]); }
    const coil = pipe(pts, 0.042, M.copper, g, 500), base = box(2.1, 0.16, 0.95, M.ink, 0, 0.1, 0, g, 0.04);
    const shell = group(g); box(2.1, 0.08, 0.95, M.card, 0, 2.0, 0, shell, 0.03); box(0.08, 1.8, 0.95, M.card, -1.01, 1.1, 0, shell, 0.03); box(0.62, 1.8, 0.95, M.card, 0.74, 1.1, 0, shell, 0.03); box(1.4, 1.8, 0.05, M.shade, -0.3, 1.1, -0.45, shell, 0.02); box(0.3, 0.12, 0.02, M.charge, 0.74, 1.7, 0.49, shell, 0.01);
    const fan = group(g, -0.28, 1.1, 0.4); for (let i = 0; i < 3; i++) { const b = group(fan); b.rotation.z = (i * Math.PI * 2) / 3; const q = box(0.26, 0.6, 0.03, M.ink, 0.04, 0.33, 0, b, 0.012); q.rotation.y = 0.5; } const hub = tube(0.12, 0.12, 0.12, M.card, 0, 0, 0, fan); hub.rotation.x = Math.PI / 2;
    const cage = group(g, -0.28, 1.1, 0.48); for (const r of [0.2, 0.36, 0.52, 0.68]) torus(r, 0.011, M.card, 0, 0, 0, cage);
    return { build: k => { size(base, pop(k, 0, 0.08)); coil.userData.grow(ease(k, 0.05, 0.5)); const s = ease(k, 0.52, 0.72); shell.visible = s > 0; shell.position.y = (1 - s) * 2.4; size(fan, pop(k, 0.74, 0.86)); size(cage, pop(k, 0.84, 0.96)); fan.rotation.z = -ease(k, 0.86, 1) * 6; }, idle: t => { fan.rotation.z = -t * 7; g.rotation.y = 0.25 + Math.sin(t * 0.5) * 0.25; } };
  },
  aaa: g => {
    const roll = group(g, 0, 1.0, 0), s = [strip(M.nickel, 3.4, 1.5, 0, 0, roll), strip(M.card, 3.4, 1.62, 0, 0.02, roll), strip(M.dark, 3.4, 1.5, 0, 0.04, roll)];
    const c = cylinderCell(g, 0.5, 2.05, 'AAA', '#0a5c46', '#6fe3b0');
    return { build: k => {
      const lay = ease(k, 0, 0.14), r = ease(k, 0.12, 0.46); roll.scale.set(Math.max(0.001, lay), 1, 1);
      s.forEach((q, i) => { q.userData.roll(Math.max(0.015, r)); q.position.z = (1 - ease(k, 0.02 + i * 0.03, 0.12 + i * 0.03)) * (i + 1) * 0.35; q.position.y = (1 - i) * 0.34 * (1 - ease(k, 0.1, 0.2)); });
      roll.position.x = lerp(-1.5, 0, r); roll.rotation.y = r * 2; roll.visible = k < 0.74;
      const up = ease(k, 0.48, 0.66); c.can.visible = c.foot.visible = up > 0; c.can.position.y = 1.025 - (1 - up) * 2.3; c.foot.position.y = 0.02 - (1 - up) * 2.3; g.userData.clip = up;
      c.close(ease(k, 0.68, 0.98));
    }, idle: t => { g.rotation.y = Math.sin(t * 0.7) * 0.32; } };
  },
  aa: g => {
    const c = cylinderCell(g, 0.56, 2.0, 'AA', '#12382d', '#ffffff'), rings = Array.from({ length: 5 }, (_, i) => { const m = M.black.clone(); m.side = T.DoubleSide; return lathe([[0.34, 0], [0.52, 0], [0.52, 0.34], [0.34, 0.34], [0.34, 0]], m, 0, 0.08 + i * 0.36, 0, g); }), core = tube(0.3, 0.3, 1.75, M.nickel, 0, 1.0, 0, g);
    c.can.material.transparent = true;
    return { build: k => {
      const o = ease(k, 0.02, 0.12); c.can.visible = c.foot.visible = o > 0; c.can.position.y = 1; c.can.scale.y = Math.max(0.001, o); c.can.position.y = o; c.can.material.opacity = lerp(0.35, 1, ease(k, 0.62, 0.7)); c.can.material.depthWrite = k > 0.66;
      rings.forEach((r, i) => { const q = ease(k, 0.1 + i * 0.07, 0.2 + i * 0.07); r.visible = q > 0; r.position.y = 0.08 + i * 0.36 + (1 - q) * 2; });
      core.visible = k > 0.5; const q = ease(k, 0.5, 0.62); core.scale.y = Math.max(0.001, q); core.position.y = 0.1 + 0.875 * q; c.close(ease(k, 0.68, 0.98));
    }, idle: t => { g.rotation.y = Math.sin(t * 0.7) * 0.32; } };
  },
  carcell: g => {
    const sheets = Array.from({ length: 12 }, (_, i) => box(1.9, 1.15, 0.035, i % 3 === 0 ? M.copper : i % 3 === 1 ? M.black : M.alu, 0, 0.72, -0.22 + i * 0.04, g, 0.012));
    const shell = M.alu.clone(); shell.side = T.DoubleSide;
    const can = group(g); for (const s of [-1, 1]) { box(2.1, 1.35, 0.04, shell, 0, 0.7, s * 0.31, can, 0.015); box(0.04, 1.35, 0.62, shell, s * 1.04, 0.7, 0, can, 0.015); } box(2.1, 0.04, 0.62, shell, 0, 0.03, 0, can, 0.015);
    const lid = group(g); box(2.14, 0.09, 0.68, shell, 0, 0, 0, lid, 0.03); box(0.34, 0.12, 0.3, M.copper, 0.68, 0.09, 0, lid, 0.03); box(0.34, 0.12, 0.3, M.alu, -0.68, 0.09, 0, lid, 0.03); const vent = tube(0.12, 0.12, 0.03, M.ink, 0, 0.05, 0, lid); vent.scale.x = 1.6;
    const lights = Array.from({ length: 5 }, (_, i) => box(0.24, 0.16, 0.03, M.charge, -0.6 + i * 0.3, 0.72, 0.335, g, 0.03));
    return { build: k => {
      sheets.forEach((s, i) => { const q = ease(k, i * 0.032, 0.09 + i * 0.032); s.visible = q > 0; s.position.set((1 - q) * (i % 2 ? 2 : -2), 0.72 + (1 - q) * 0.5, lerp((i - 6) * 0.16, -0.22 + i * 0.04, ease(k, 0.36, 0.48))); });
      const c = ease(k, 0.5, 0.66); can.visible = c > 0; can.position.y = -(1 - c) * 1.7; const l = ease(k, 0.66, 0.78); lid.visible = l > 0; lid.position.y = 1.4 + (1 - l) * 1.2;
      lights.forEach((b, i) => size(b, pop(k, 0.8 + i * 0.03, 0.88 + i * 0.03)));
    }, idle: t => { g.rotation.y = 0.35 + Math.sin(t * 0.5) * 0.4; lights.forEach((b, i) => { b.scale.setScalar(1 + 0.08 * Math.max(0, Math.sin(t * 3 - i * 0.7))); }); } };
  },
  turbine: g => {
    const w = group(g, 0, 1.2, 0), s = new T.Shape(); s.moveTo(-0.11, 0); s.quadraticCurveTo(-0.17, 0.4, -0.09, 0.78); s.lineTo(0.12, 0.78); s.quadraticCurveTo(0.15, 0.35, 0.1, 0); s.closePath();
    const hub = tube(0.36, 0.36, 0.4, M.steel, 0, 0, 0, w); hub.rotation.x = Math.PI / 2; const nose = mesh(new T.ConeGeometry(0.3, 0.36, 40), M.alu, 0, 0, 0.36, w); nose.rotation.x = Math.PI / 2;
    const N = 16, blades = Array.from({ length: N }, (_, i) => { const o = group(w); o.rotation.z = -(i / N) * Math.PI * 2; const b = group(o, 0, 0.34, 0); const m = extrude(s, 0.035, heat(M.nickel), 0, 0, -0.02, b, 0.012); m.rotation.y = 0.75; return { b, m }; });
    const ring = torus(1.2, 0.05, M.steel, 0, 0, 0, w);
    const first = group(g, 0, 0.25, 0.2), big = extrude(s, 0.05, heat(M.nickel), 0, 0, 0, first, 0.02); big.scale.set(2, 2, 2); big.rotation.y = 0.5; const tray = box(0.9, 0.22, 0.7, M.shade, 0, -0.1, 0, first, 0.05);
    return { build: k => {
      const on = ease(k, 0, 0.06) * (1 - ease(k, 0.44, 0.52)), up = ease(k, 0.04, 0.32); size(first, on); big.scale.y = Math.max(0.01, 2 * up); big.material.userData.heat(1 - ease(k, 0.24, 0.44)); tray.visible = true;
      size(hub, pop(k, 0.46, 0.56)); size(nose, pop(k, 0.88, 0.97)); size(ring, pop(k, 0.84, 0.94));
      blades.forEach(({ b, m }, i) => { const q = ease(k, 0.52 + i * 0.019, 0.6 + i * 0.019); b.visible = q > 0; b.position.y = 0.34 + (1 - q) * 1.1; m.material.userData.heat(0.8 * (1 - ease(q, 0.4, 1))); });
    }, idle: t => { w.rotation.z = -t * 2.2; g.rotation.y = 0.45 + Math.sin(t * 0.4) * 0.25; } };
  },
  vase: g => {
    const P = [[0, 0.02], [0.42, 0.02], [0.52, 0.1], [0.78, 0.62], [0.74, 1.02], [0.42, 1.42], [0.3, 1.66], [0.34, 1.9], [0.46, 2.02]];
    const curve = new T.CatmullRomCurve3(P.map(([x, y]) => new T.Vector3(x, y, 0))), fine = curve.getPoints(60).map(p => [Math.max(0, p.x), p.y]);
    const clay = mat('#efe6da', 0.9, 0, { side: T.DoubleSide }), b = lathe(fine, clay, 0, 0, 0, g, 72);
    const glaze = M.blue.clone(); glaze.side = T.DoubleSide; const gl = lathe(fine.map(([x, y]) => [x + (x ? 0.008 : 0), y]), glaze, 0, 0, 0, g, 72), all = gl.geometry.index.count;
    /* Lathe triangles run round the vase first, so rebuild the order to let the glaze climb. */
    const idx = [], n = fine.length; for (let j = 0; j < n - 1; j++) for (let i = 0; i < 72; i++) { const a = j + i * n; idx.push(a, a + n, a + 1, a + n, a + n + 1, a + 1); } gl.geometry.setIndex(idx);
    const lines = [0.55, 0.78, 1.0].map(y => { const r = curve.getPoints(300).reduce((q, p) => (Math.abs(p.y - y) < Math.abs(q.y - y) ? p : q)).x; const t = torus(r + 0.012, 0.014, M.white, 0, y, 0, g); t.rotation.x = Math.PI / 2; return t; });
    const wheel = tube(1.05, 1.1, 0.1, M.ink, 0, -0.03, 0, g, 60);
    return { build: k => { const u = ease(k, 0.03, 0.48); b.visible = u > 0; b.scale.set(lerp(1.25, 1, u) , Math.max(0.05, u), lerp(1.25, 1, u)); wheel.visible = k > 0; const q = ease(k, 0.52, 0.86); gl.visible = q > 0; gl.geometry.setDrawRange(0, Math.floor((all * q) / 432) * 432); { const f = ease(k, 0.68, 0.9); glaze.color.set('#8d96ad').lerp(M.blue.color, f); glaze.roughness = lerp(0.9, 0.12, f); } lines.forEach((l, i) => size(l, k > 0.86 + i * 0.03 ? 1 : 0)); g.rotation.y = k * 26; }, idle: t => { g.rotation.y = t * 0.6; } };
  },
  phone: g => {
    const p = group(g, 0, 1.15, 0); p.rotation.x = -0.14;
    const back = box(1.15, 2.2, 0.08, M.green, 0, 0, -0.05, p, 0.04), layers = [M.black, M.card, M.copper].map((m, i) => box(0.72, 1.2, 0.03, m, 0, -0.18, 0.02 + i * 0.03, p, 0.012)), cell = box(0.8, 1.3, 0.08, M.alu, 0, -0.18, 0.05, p, 0.03), chip = box(0.8, 0.45, 0.04, M.leaf, 0, 0.75, 0.03, p, 0.02);
    const front = group(p); box(1.17, 2.22, 0.05, M.ink, 0, 0, 0, front, 0.024); const lit = box(1.06, 2.08, 0.02, mat('#0c4636', 0.3), 0, 0, 0.026, front, 0.01), frame = box(0.5, 0.86, 0.012, M.white, 0, 0, 0.04, front, 0.005); box(0.18, 0.07, 0.012, M.white, 0, 0.47, 0.04, front, 0.004); const inner = box(0.43, 0.79, 0.012, mat('#0c4636', 0.3), 0, 0, 0.045, front, 0.004);
    const fill = box(0.38, 0.72, 0.012, M.charge, 0, 0, 0.052, front, 0.004); lit.castShadow = frame.castShadow = inner.castShadow = false;
    const level = q => { fill.scale.y = Math.max(0.02, q); fill.position.y = -0.36 + 0.36 * q; };
    return { build: k => { layers.forEach((l, i) => { const q = ease(k, i * 0.09, 0.16 + i * 0.09); l.visible = q > 0 && k < 0.6; l.position.z = 0.02 + i * 0.03 + (1 - q) * 1.4; }); const c = ease(k, 0.33, 0.45); cell.visible = c > 0; cell.position.z = 0.06 + (1 - c) * 1; size(back, pop(k, 0.5, 0.6)); size(chip, pop(k, 0.58, 0.68)); const f = ease(k, 0.68, 0.82); front.visible = f > 0; front.position.z = 0.13 + (1 - f) * 1.8; level(ease(k, 0.84, 1) * 0.5); }, idle: t => { g.rotation.y = Math.sin(t * 0.6) * 0.45; level(0.5 + 0.5 * ((t * 0.16) % 1)); } };
  },
  hob: g => {
    const melt = heat(M.black); melt.roughness = 0.06;
    const drop = ball(0.5, melt, 0, 0.9, 0, g), plate = box(2.7, 0.08, 1.8, melt, 0, 0.72, 0, g, 0.03), base = box(2.5, 0.5, 1.6, M.card, 0, 0.42, 0, g, 0.06), rings = [[-0.7, 0, 0.5], [0.72, -0.32, 0.36], [0.72, 0.45, 0.28]].map(([x, z, r]) => { const o = group(g, x, 0.768, z); for (const q of [1, 0.66]) { const t = torus(r * q, 0.016, M.hot, 0, 0, 0, o); t.rotation.x = Math.PI / 2; } return o; });
    const pot = group(g, -0.7, 0.78, 0); const pm = M.steel.clone(); pm.side = T.DoubleSide; lathe([[0, 0.01], [0.42, 0.01], [0.46, 0.06], [0.46, 0.55], [0.49, 0.56]], pm, 0, 0, 0, pot); bar([0.44, 0.42, 0], [1.05, 0.5, 0.25], 0.035, M.ink, pot);
    const steam = many(new T.SphereGeometry(0.07, 10, 8), M.white, 9, g); steam.castShadow = false;
    const puff = t => steam.userData.set((o, i) => { const q = (i / 9 + t * 0.3) % 1; o.position.set(-0.7 + Math.sin(i * 4 + q * 4) * 0.2, 1.4 + q * 0.9, Math.cos(i * 3) * 0.2); o.scale.setScalar(Math.sin(q * Math.PI) * 0.9 + 0.001); });
    return { build: k => { const s = ease(k, 0.12, 0.42); size(drop, pop(k, 0, 0.1) * (1 - s)); plate.visible = s > 0; plate.scale.set(Math.max(0.01, s), 1, Math.max(0.01, s)); melt.userData.heat(1 - ease(k, 0.34, 0.58)); melt.roughness = lerp(0.9, 0.06, ease(k, 0.34, 0.58)); const b = ease(k, 0.56, 0.68); base.visible = b > 0; base.position.y = 0.42 - (1 - b) * 1; rings.forEach((r, i) => size(r, pop(k, 0.7 + i * 0.05, 0.8 + i * 0.05))); const p = ease(k, 0.84, 0.95); pot.visible = p > 0; pot.position.y = 0.78 + (1 - p) * 1.5; steam.visible = k >= 0.99; puff(0); }, idle: t => { puff(t); g.rotation.y = Math.sin(t * 0.4) * 0.35; } };
  },
  bearing: g => {
    const w = group(g, 0, 1.15, 0), rg = (a, b) => { const m = M.steel.clone(); const o = lathe([[a, -0.24], [b, -0.24], [b, 0.24], [a, 0.24], [a, -0.24]], m, 0, 0, 0, w, 72); o.rotation.x = Math.PI / 2; return o; };
    const outer = rg(0.86, 1.08), inner = rg(0.36, 0.56), N = 10, balls = Array.from({ length: N }, () => ball(0.15, M.alu, 0, 0, 0, w));
    const gm = mat('#6fe3b0', 0.25, 0, { transparent: true, opacity: 0.72 }), grease = mesh(new T.TorusGeometry(0.71, 0.13, 16, 90), gm, 0, 0, 0, w), all = grease.geometry.index.count; grease.castShadow = false;
    { const id = [], rs = 16, ts = 90; for (let i = 1; i <= ts; i++) for (let j = 1; j <= rs; j++) { const a = (ts + 1) * j + i - 1, b = (ts + 1) * (j - 1) + i - 1, c = (ts + 1) * (j - 1) + i, d = (ts + 1) * j + i; id.push(a, b, d, b, c, d); } grease.geometry.setIndex(id); }
    const at = (a, t = 0) => balls.forEach((b, i) => { const f = a[i] ?? 1, q = (i / N) * 6.283 + t; b.visible = f > 0; b.position.set(Math.sin(q) * 0.71, Math.cos(q) * 0.71 + (1 - f) * 1.6, (1 - f) * 0.6); });
    return { build: k => { size(outer, pop(k, 0, 0.12)); size(inner, pop(k, 0.06, 0.18)); at(balls.map((_, i) => ease(k, 0.16 + i * 0.032, 0.25 + i * 0.032))); const q = ease(k, 0.54, 0.82); grease.visible = q > 0; grease.geometry.setDrawRange(0, Math.floor((all * q) / 96) * 96); g.rotation.y = 0.55; inner.rotation.y = ease(k, 0.8, 1) * 4; }, idle: t => { at([], -t * 0.9); inner.rotation.y = t * 2; g.rotation.y = 0.45 + Math.sin(t * 0.5) * 0.3; } };
  },
  rail: g => {
    const s = shape([[-0.24, 0], [0.24, 0], [0.24, 0.05], [0.05, 0.12], [0.04, 0.34], [0.12, 0.38], [0.12, 0.5], [-0.12, 0.5], [-0.12, 0.38], [-0.04, 0.34], [-0.05, 0.12], [-0.24, 0.05]]), L = 3.6;
    const steel = heat(M.steel), rails = [0.62, -0.62].map(z => { const o = extrude(s, L, steel, -L / 2, 0.26, z, g, 0.008); o.rotation.y = Math.PI / 2; return o; });
    const block = box(0.7, 0.55, 0.55, M.hot, -1.8, 0.55, 0.62, g, 0.08), rolls = [1.02, 0.1].map(y => { const r = tube(0.24, 0.24, 0.9, M.alu, -1.35, y, 0.62, g); r.rotation.x = Math.PI / 2; return r; });
    const sleepers = Array.from({ length: 6 }, (_, i) => box(0.3, 0.2, 2.1, M.shade, -1.45 + i * 0.58, 0.14, 0, g, 0.05));
    const wheel = group(g, 0, 1.26, 0); for (const z of [0.62, -0.62]) { const a = tube(0.5, 0.5, 0.18, M.alu, 0, 0, z, wheel); a.rotation.x = Math.PI / 2; const f = tube(0.58, 0.58, 0.05, M.steel, 0, 0, z - Math.sign(z) * 0.1, wheel); f.rotation.x = Math.PI / 2; for (let i = 0; i < 5; i++) tube(0.06, 0.06, 0.2, M.ink, Math.cos(i * 1.257) * 0.3, Math.sin(i * 1.257) * 0.3, z, wheel, 12).rotation.x = Math.PI / 2; } bar([0, 0, -0.62], [0, 0, 0.62], 0.08, M.steel, wheel);
    return { build: k => { const q = ease(k, 0.1, 0.44), two = ease(k, 0.52, 0.66); size(block, ease(k, 0, 0.08) * (1 - q)); rolls.forEach((r, i) => { size(r, ease(k, 0.02, 0.1) * (1 - ease(k, 0.44, 0.5))); r.rotation.y = (i ? 1 : -1) * k * 40; }); rails[0].visible = q > 0; rails[0].scale.z = Math.max(0.001, q); steel.userData.heat(1 - ease(k, 0.4, 0.66)); rails[1].visible = two > 0; rails[1].position.z = -0.62 - (1 - two) * 1.2; sleepers.forEach((b, i) => size(b, pop(k, 0.56 + i * 0.035, 0.68 + i * 0.035))); const w = ease(k, 0.84, 0.96); wheel.visible = w > 0; wheel.position.set(0, 1.26 + (1 - w) * 1.4, 0); g.rotation.y = 0.35; }, idle: t => { const x = Math.sin(t * 0.9) * 1.05; wheel.position.x = x; wheel.rotation.z = -x / 0.5; g.rotation.y = 0.35; } };
  },
  brake: g => {
    const w = group(g, 0, 1.2, 0), disc = group(w), dm = M.alu.clone(); const d = tube(1.02, 1.02, 0.1, dm, 0, 0, 0, disc, 72); d.rotation.x = Math.PI / 2; const h = tube(0.4, 0.44, 0.3, M.steel, 0, 0, 0.08, disc); h.rotation.x = Math.PI / 2; for (let i = 0; i < 18; i++) { const a = i * 0.349, r = 0.62 + (i % 3) * 0.13; const o = tube(0.032, 0.032, 0.115, M.ink, Math.cos(a) * r, Math.sin(a) * r, 0, disc, 12); o.rotation.x = Math.PI / 2; }
    const arc = new T.Shape(); arc.absarc(0, 0, 0.98, 0.55, 1.75, false); arc.absarc(0, 0, 0.58, 1.75, 0.55, true); arc.closePath();
    const pads = [1, -1].map(s => { const p = group(w); extrude(arc, 0.1, M.black, 0, 0, s > 0 ? 0 : -0.1, p, 0.015); extrude(arc, 0.04, M.copper, 0, 0, s > 0 ? 0.11 : -0.15, p, 0.01); return p; });
    const big = new T.Shape(); big.absarc(0, 0, 1.2, 0.5, 1.8, false); big.absarc(0, 0, 0.62, 1.8, 0.5, true); big.closePath(); const cal = group(w); extrude(big, 0.14, M.green, 0, 0, 0.24, cal, 0.04); extrude(big, 0.14, M.green, 0, 0, -0.38, cal, 0.04); const bridge = new T.Shape(); bridge.absarc(0, 0, 1.24, 0.7, 1.6, false); bridge.absarc(0, 0, 1.08, 1.6, 0.7, true); extrude(bridge, 0.6, M.green, 0, 0, -0.3, cal, 0.03);
    return { build: k => {
      pads.forEach((p, i) => { const s = i ? -1 : 1, q = ease(k, i * 0.16, 0.22 + i * 0.16), j = ease(k, 0.62, 0.74); size(p, q); p.position.set((1 - j) * s * 0.75, -(1 - j) * 0.75, lerp(0.5 * s, 0.07 * s, ease(k, 0.88, 0.98)) ); });
      size(disc, pop(k, 0.48, 0.62)); const c = ease(k, 0.74, 0.86); cal.visible = c > 0; cal.position.y = (1 - c) * 1.6; g.rotation.y = 0.6; disc.rotation.z = -ease(k, 0.6, 1) * 5;
    }, idle: t => { const grip = Math.max(0, Math.sin(t * 1.1)); disc.rotation.z -= 0.02 + 0.1 * (1 - grip); pads.forEach((p, i) => { p.position.z = (i ? -1 : 1) * (0.07 + 0.07 * (1 - grip)); }); g.rotation.y = 0.6 + Math.sin(t * 0.4) * 0.2; } };
  },
  cover: g => {
    const press = mould(g, 2.9, 0.6, 2.0), p = mat('#2f9f78', 0.5), c = group(g); box(2.6, 0.1, 1.7, p, 0, 0, 0, c, 0.05); box(2.2, 0.14, 1.3, p, 0, 0.06, 0, c, 0.05); for (let i = 0; i < 6; i++) box(0.12, 0.07, 1.0, p, -0.8 + i * 0.32, 0.15, 0, c, 0.03); for (const x of [-1, 1]) for (const z of [-1, 1]) tube(0.1, 0.1, 0.14, p, x * 1.14, 0.05, z * 0.7, c, 20); const blob = ball(0.42, p, 0, 0.55, 0, g);
    return { build: k => { press(k); size(blob, ease(k, 0.04, 0.14) * (1 - ease(k, 0.28, 0.34))); if (blob.visible) blob.scale.y *= 0.7; c.visible = k > 0.3; c.position.y = 0.42 + ease(k, 0.6, 0.86) * 0.65; c.rotation.set(ease(k, 0.72, 0.95) * 0.5, 0, 0); }, idle: t => { g.rotation.y = Math.sin(t * 0.5) * 0.5; c.position.y = 1.07 + Math.sin(t * 1.3) * 0.05; } };
  },
  crate: g => {
    const press = mould(g, 2.6, 0.9, 1.9), p = mat('#2f8f6b', 0.55), c = group(g), slats = [];
    box(2.0, 0.08, 1.3, p, 0, 0.04, 0, c, 0.03); for (const y of [0.24, 0.52, 0.8]) { for (const z of [-1, 1]) slats.push(box(2.06, 0.18, 0.07, p, 0, y, z * 0.66, c, 0.03)); for (const x of [-1, 1]) slats.push(box(0.07, 0.18, 1.34, p, x * 1.0, y, 0, c, 0.03)); } for (const x of [-1, 1]) for (const z of [-1, 1]) box(0.14, 0.98, 0.14, p, x * 1.0, 0.49, z * 0.64, c, 0.04);
    const load = [[-0.6, 0.1], [-0.15, -0.2], [0.3, 0.15], [0.68, -0.15]].map(([x, z], i) => { const o = group(g, x, 0, z); tube(0.17, 0.17, 0.72, i % 2 ? M.green : M.charge, 0, 0.36, 0, o); tube(0.06, 0.06, 0.08, M.steel, 0, 0.76, 0, o, 16); return o; });
    const blob = ball(0.42, p, 0, 0.6, 0, g);
    return { build: k => { press(k); size(blob, ease(k, 0.04, 0.14) * (1 - ease(k, 0.28, 0.34))); c.visible = k > 0.3; c.position.y = 0.2 + ease(k, 0.58, 0.72) * 0.7 - ease(k, 0.78, 0.9) * 0.9; load.forEach((l, i) => { const q = ease(k, 0.88 + i * 0.02, 0.94 + i * 0.02); l.visible = q > 0; l.position.y = 0.1 + (1 - q) * 1.6; }); }, idle: t => { g.rotation.y = 0.4 + Math.sin(t * 0.5) * 0.4; } };
  },
  newboard: g => {
    const p = group(g, 0, 1.15, 0); p.rotation.x = 0.95; const b = box(2.5, 0.07, 1.8, M.green, 0, 0, 0, p, 0.03), t = [];
    const rows = [[[-1.1, -0.7], [-0.6, -0.7], [-0.3, -0.4]], [[-1.1, -0.5], [-0.75, -0.5], [-0.45, -0.2]], [[-1.1, 0.5], [-0.6, 0.5], [-0.35, 0.25]], [[0.35, -0.25], [0.6, -0.6], [1.1, -0.6]], [[0.35, 0.05], [0.8, 0.05], [1.1, 0.3]], [[0.2, 0.4], [0.2, 0.7], [0.9, 0.7]], [[-0.1, -0.42], [-0.1, -0.75], [0.4, -0.75]], [[-0.1, 0.42], [-0.1, 0.72], [-0.8, 0.72]]];
    rows.forEach(r => r.slice(1).forEach((q, i) => t.push(bar([r[i][0], 0.045, r[i][1]], [q[0], 0.045, q[1]], 0.018, M.gold, p)))); const dots = rows.map(r => { const q = r[r.length - 1]; const o = tube(0.05, 0.05, 0.03, M.gold, q[0], 0.05, q[1], p, 16); return o; });
    const teeth = Array.from({ length: 11 }, (_, i) => box(0.09, 0.02, 0.24, M.gold, -0.6 + i * 0.12, 0.045, 0.79, p, 0.006));
    const chips = [[0, 0, 0.72, 0.72], [-0.85, 0.05, 0.36, 0.28], [0.85, -0.3, 0.4, 0.26], [0.7, 0.42, 0.3, 0.3]].map(([x, z, w, d]) => { const o = group(p, x, 0.09, z); box(w, 0.11, d, M.ink, 0, 0, 0, o, 0.02); return o; }), led = [[-0.4, -0.72], [0.62, 0.02], [1.05, 0.0]].map(([x, z]) => ball(0.05, M.charge, x, 0.07, z, p));
    return { build: k => { size(b, pop(k, 0, 0.1)); t.forEach((q, i) => q.userData.grow(ease(k, 0.08 + i * 0.02, 0.16 + i * 0.02))); dots.forEach(d => size(d, pop(k, 0.36, 0.46))); teeth.forEach((q, i) => size(q, pop(k, 0.34 + i * 0.01, 0.42 + i * 0.01))); chips.forEach((c, i) => { const q = ease(k, 0.52 + i * 0.08, 0.64 + i * 0.08); c.visible = q > 0; c.position.y = 0.09 + (1 - q) * 1.6; }); led.forEach((l, i) => size(l, pop(k, 0.88 + i * 0.03, 0.94 + i * 0.03))); }, idle: q => { g.rotation.y = Math.sin(q * 0.5) * 0.4; led.forEach((l, i) => l.scale.setScalar(0.75 + 0.45 * Math.max(0, Math.sin(q * 4 - i * 1.3)))); } };
  },
  ring: g => {
    const r = group(g, 0, 1.2, 0), m = M.gold.clone(); m.emissive = new T.Color('#ff3a00');
    const n = 90, make = k => { const a = Math.max(0.02, k) * Math.PI * 2, geo = new T.TorusGeometry(0.82, 0.13, 18, n, a); return geo; };
    const o = mesh(make(1), m, 0, 0, 0, r), pos = o.geometry.attributes.position, full = pos.array.slice();
    const bead = ball(0.34, m, 0, 0.36, 0, g), rod = bar([-1.6, 0.4, 0], [1.6, 0.4, 0], 0.13, m, g), gem = mesh(new T.IcosahedronGeometry(0.2, 0), mat('#c9fbe4', 0.05, 0.1), 0, 1.03, 0, r);
    /* Bends a straight bar into a ring. */
    const bend = k => { for (let i = 0; i < pos.count; i++) { const x = full[i * 3], y = full[i * 3 + 1], z = full[i * 3 + 2], a = Math.atan2(y, x) + (Math.atan2(y, x) < -1e-4 ? 6.2832 : 0), q = i % (n + 1) === n ? 6.2832 : a, rad = Math.hypot(x, y) - 0.82, s = (q - Math.PI) * 0.82, f = Math.max(0.001, k), R = 0.82 / f, w = s / R; pos.setXYZ(i, Math.sin(w) * (R + rad), -(Math.cos(w) * (R + rad) - R) - 0.82, z); } pos.needsUpdate = true; o.geometry.computeVertexNormals(); };
    let was = -1;
    const glints = many(new T.IcosahedronGeometry(0.05, 0), M.white, 10, g); glints.castShadow = false; const twinkle = t => glints.userData.set((q, i) => { const a = i * 2.4, s = Math.max(0, Math.sin(t * 2.4 + i * 1.9)); q.position.set(Math.cos(a) * (0.95 + (i % 3) * 0.15), 1.2 + Math.sin(a) * (0.95 + (i % 3) * 0.15), 0.2); q.scale.setScalar(s * s + 0.001); });
    return { build: k => { const roll = ease(k, 0.08, 0.24), b = ease(k, 0.24, 0.48); size(bead, ease(k, 0, 0.06) * (1 - roll)); rod.visible = false; o.visible = roll > 0.02; { const w = lerp(0.52, 1, b); r.scale.set(Math.max(0.02, roll) * w, w, w); } if (Math.abs(b - was) > 1e-4) { bend(b); was = b; } m.emissiveIntensity = 1.3 * (1 - ease(k, 0.3, 0.52)); m.roughness = lerp(0.6, 0.12, ease(k, 0.55, 0.85)); size(gem, pop(k, 0.8, 0.92)); gem.position.y = 1.08; glints.visible = k > 0.9; twinkle(0); g.rotation.y = ease(k, 0.52, 0.9) * 12.56; }, idle: t => { g.rotation.y = t * 0.8; twinkle(t); } };
  },
};
export const createProduct = id => {
  const g = new T.Group(), turn = new T.Group();
  turn.add(g);
  return { ...MAKE[id](g), g: turn, id };
};
