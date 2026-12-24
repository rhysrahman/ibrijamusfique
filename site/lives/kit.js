/* Materials and small builders shared by the models in this folder. */
import * as T from '../story/three.js';
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/* Overshoots a little, for things that land or click into place. */
export const pop = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); const c = 1.4; return x === 0 ? 0 : 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
export const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11);
const std = (color, roughness = 0.75, metalness = 0, more) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
export const mat = std;
export const M = {
  card: std('#f4f7f5', 0.85), shade: std('#d5dfd9', 0.85), ink: std('#17332a', 0.6), dark: std('#22302b', 0.7),
  alu: std('#a9b6ba', 0.2, 1), steel: std('#7c8a86', 0.36, 0.9), copper: std('#c9743f', 0.28, 1), gold: std('#e0ab3a', 0.2, 1), nickel: std('#8fa39a', 0.3, 0.9),
  leaf: std('#2f7d5f', 0.9), green: std('#0a5c46', 0.6), rubber: std('#1c2a25', 0.85), black: std('#1a1d1f', 0.95),
  charge: std('#6fe3b0', 0.4, 0, { emissive: '#3fd394', emissiveIntensity: 0.7 }), white: std('#ffffff', 0.25),
  hot: new T.MeshBasicMaterial({ color: '#ff7a1f', toneMapped: false }),
  glass: new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.22, depthWrite: false }),
  blue: std('#1f3fae', 0.12, 0.1),
};
export const mesh = (geo, m, x = 0, y = 0, z = 0, parent) => {
  const o = new T.Mesh(geo, m);
  o.position.set(x, y, z); o.castShadow = m !== M.glass && m !== M.hot; o.receiveShadow = m !== M.hot;
  parent?.add(o);
  return o;
};
export const box = (w, h, d, m, x, y, z, p, r = 0.05) => mesh(new T.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, p);
export const tube = (r1, r2, h, m, x, y, z, p, seg = 36, open = false) => mesh(new T.CylinderGeometry(r1, r2, h, seg, 1, open), m, x, y, z, p);
export const torus = (R, r, m, x, y, z, p, arc = Math.PI * 2) => mesh(new T.TorusGeometry(R, r, 14, 60, arc), m, x, y, z, p);
export const ball = (r, m, x, y, z, p) => mesh(new T.SphereGeometry(r, 24, 18), m, x, y, z, p);
export const lathe = (pts, m, x, y, z, p, seg = 56) => mesh(new T.LatheGeometry(pts.map(q => new T.Vector2(...q)), seg), m, x, y, z, p);
export const group = (p, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); p?.add(g); return g; };
/* A round bar between two points that can grow from the first to the second. */
export const bar = (a, b, r, m, p) => {
  const A = new T.Vector3(...a), d = new T.Vector3(...b).sub(A), geo = new T.CylinderGeometry(r, r, 1, 18);
  geo.translate(0, 0.5, 0);
  const o = mesh(geo, m, ...a, p);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
  o.userData.len = d.length(); o.scale.y = o.userData.len;
  o.userData.grow = k => { o.visible = k > 0.002; o.scale.y = Math.max(0.001, o.userData.len * k); };
  return o;
};
/* A pipe along a path that can be drawn from one end. */
export const pipe = (pts, r, m, p, n = 200) => {
  const o = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))), n, r, 10), m, 0, 0, 0, p), all = o.geometry.index.count;
  o.frustumCulled = false;
  o.userData.grow = k => { o.visible = k > 0.002; o.geometry.setDrawRange(0, Math.floor((all * clamp(k)) / 60) * 60); };
  return o;
};
export const extrude = (shape, depth, m, x, y, z, p, bevel = 0) => mesh(new T.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }), m, x, y, z, p);
export const shape = pts => new T.Shape(pts.map(q => new T.Vector2(...q)));
export const size = (o, k) => { o.visible = k > 0.002; o.scale.setScalar(Math.max(0.0001, k)); };
const temp = new T.Object3D();
export const many = (geo, m, n, p) => {
  const o = new T.InstancedMesh(geo, m, n);
  o.castShadow = o.receiveShadow = true; o.frustumCulled = false; p?.add(o);
  o.userData.set = f => { for (let i = 0; i < n; i++) { temp.position.set(0, 0, 0); temp.rotation.set(0, 0, 0); temp.scale.setScalar(1); f(temp, i); temp.updateMatrix(); o.setMatrixAt(i, temp.matrix); } o.instanceMatrix.needsUpdate = true; };
  return o;
};
/* A strip that rolls itself up, like the inside of a battery. */
export const strip = (m, length, height, gap, off, p) => {
  const n = 150, geo = new T.PlaneGeometry(1, height, n, 1), pos = geo.attributes.position, pitch = 0.11, r0 = 0.05;
  const mm = m.clone(); mm.side = T.DoubleSide;
  const o = mesh(geo, mm, 0, 0, 0, p); o.frustumCulled = false;
  const theta = s => ((-r0 + Math.sqrt(r0 * r0 + (pitch * s) / Math.PI)) * 2 * Math.PI) / pitch;
  o.userData.roll = k => {
    const R = k * length, end = theta(R), rEnd = r0 + (pitch * end) / (2 * Math.PI) + off;
    for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) {
      const s = (i / n) * length, q = j * (n + 1) + i;
      if (s >= R) pos.setXYZ(q, s - R, (j ? -1 : 1) * height / 2, rEnd);
      else { const t = theta(s), r = r0 + (pitch * t) / (2 * Math.PI) + off, f = end - t; pos.setXYZ(q, -r * Math.sin(f), (j ? -1 : 1) * height / 2, r * Math.cos(f)); }
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  };
  return o;
};
export const label = (text, bg, fg, w = 512, h = 256) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `800 ${h * 0.3}px "Schibsted Grotesk",sans-serif`;
  for (const f of [0, 0.5, 1]) x.fillText(text, w * f, h * 0.5);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return std('#ffffff', 0.35, 0, { map: t });
};
export { T };
