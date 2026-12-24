/* Ibrija as a small card figure: lab coat, safety glasses, long dark hair. */
import { T, M, mat, mesh, box, ball, group, torus, lathe, lerp } from './kit.js';

export const createGuide = () => {
  const root = group(), skin = mat('#a9714d', 0.62), hair = mat('#1d1614', 0.42), coat = mat('#ffffff', 0.8, 0, { side: T.DoubleSide }), trousers = mat('#1e2a35', 0.8), blouse = M.green, glove = mat('#2fa7b5', 0.55), lip = mat('#a4504a', 0.6);
  const cap = (r, l, m, x, y, z, p) => mesh(new T.CapsuleGeometry(r, l, 8, 18), m, x, y, z, p);
  /* Legs */
  const legs = [-0.13, 0.13].map(x => { const g = group(root, x, 0.82, 0); cap(0.095, 0.52, trousers, 0, -0.38, 0, g); const s = box(0.18, 0.12, 0.32, M.card, 0, -0.76, 0.05, g, 0.05); s.scale.x = 1; return g; });
  const body = group(root, 0, 0.8, 0);
  /* Coat, open at the front over a green blouse */
  const open = 0.62;
  const c = mesh(new T.LatheGeometry([[0.4, -0.28], [0.36, 0.0], [0.285, 0.32], [0.3, 0.56], [0.27, 0.68], [0.12, 0.76]].map(p => new T.Vector2(...p)), 48, open, Math.PI * 2 - open * 2), coat, 0, 0, 0, body); c.scale.z = 0.72;
  const b = lathe([[0.255, -0.13], [0.26, 0.3], [0.27, 0.55], [0.23, 0.67], [0.1, 0.75]], blouse, 0, 0, 0, body); b.scale.z = 0.72;
  const hip = lathe([[0, -0.2], [0.23, -0.17], [0.23, -0.06], [0, -0.05]], trousers, 0, 0, 0, body); hip.scale.z = 0.7;
  for (const s of [-1, 1]) { const l = box(0.09, 0.3, 0.03, coat, s * 0.17, 0.52, 0.178, body, 0.012); l.rotation.set(-0.12, s * 0.62, s * 0.3); }
  box(0.11, 0.1, 0.02, M.charge, 0.21, 0.42, 0.175, body, 0.01).rotation.y = 0.5;
  cap(0.075, 0.12, skin, 0, 0.8, 0, body);
  /* Arms */
  const arms = [-1, 1].map(s => {
    const a = group(body, s * 0.29, 0.62, 0); cap(0.082, 0.26, coat, 0, -0.17, 0, a);
    const e = group(a, 0, -0.35, 0); cap(0.074, 0.22, coat, 0, -0.13, 0, e);
    const h = group(e, 0, -0.33, 0); ball(0.078, glove, 0, -0.02, 0, h).scale.set(0.92, 1.2, 0.72);
    const finger = cap(0.024, 0.09, glove, 0, -0.1, 0, h); const thumb = cap(0.022, 0.04, glove, -s * 0.06, -0.04, 0.02, h); thumb.rotation.z = -s * 0.7;
    return { a, e, finger, now: [0.1, s * 0.12, 0.2], s };
  });
  /* Head */
  const head = group(body, 0, 1.1, 0);
  const face = ball(0.3, skin, 0, 0, 0, head); face.scale.set(0.94, 1.08, 0.94);
  const jaw = ball(0.2, skin, 0, -0.15, 0.05, head); jaw.scale.set(1, 0.85, 1); face.receiveShadow = jaw.receiveShadow = false;
  /* Hair: a shell open at the face, a parting, and length down the back */
  const shell = mesh(new T.SphereGeometry(0.335, 40, 26, 0, Math.PI * 2, 0, 1.75), hair, 0, 0.035, -0.035, head); shell.rotation.x = -0.62; shell.scale.set(1, 1.05, 1);
  for (const s of [-1, 1]) {
    const f = ball(0.19, hair, s * 0.15, 0.225, 0.17, head); f.scale.set(1.0, 0.5, 0.62); f.rotation.set(0.55, s * 0.35, -s * 0.62);
    const lock = cap(0.075, 0.4, hair, s * 0.275, -0.16, -0.05, head); lock.scale.set(0.8, 1, 1.5); lock.rotation.z = s * 0.06;
    ball(0.045, skin, s * 0.285, -0.03, 0.04, head); torus(0.032, 0.009, M.gold, s * 0.292, -0.115, 0.06, head).rotation.y = Math.PI / 2;
  }
  const long = mesh(new T.CapsuleGeometry(0.235, 0.5, 10, 28), hair, 0, -0.32, -0.17, head); long.scale.set(1.12, 1, 0.5); long.rotation.x = 0.07;
  /* Face */
  const eyes = [-1, 1].map(s => {
    const g = group(head, s * 0.108, 0.0, 0.262); const w = ball(0.045, M.white, 0, 0, 0, g); w.scale.set(1, 0.85, 0.35);
    const i = ball(0.03, mat('#2b1a14', 0.2), 0, 0, 0.012, g); i.scale.z = 0.4; ball(0.008, M.white, 0.011, 0.012, 0.024, g);
    const br = mesh(new T.CapsuleGeometry(0.012, 0.075, 4, 8), hair, 0, 0.078, 0.004, g); br.rotation.z = Math.PI / 2 + s * 0.14;
    const lash = mesh(new T.TorusGeometry(0.044, 0.007, 8, 20, Math.PI), hair, 0, 0.004, 0.012, g); lash.scale.y = 0.85;
    return g;
  });
  const nose = ball(0.034, skin, 0, -0.065, 0.292, head); nose.scale.set(0.8, 1.05, 0.9);
  const smile = mesh(new T.TorusGeometry(0.066, 0.011, 8, 24, Math.PI * 0.8), lip, 0, -0.108, 0.262, head); smile.rotation.set(-0.25, 0, Math.PI * 1.1);
  const mouth = ball(0.036, mat('#6e2a28', 0.7), 0, -0.158, 0.254, head); mouth.scale.set(1, 0.2, 0.35);
  /* Safety glasses */
  const lens = new T.MeshPhysicalMaterial({ color: '#dff6ee', transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false }), rim = mat('#dfeee8', 0.25);
  for (const s of [-1, 1]) {
    const r = torus(0.083, 0.009, rim, s * 0.108, 0.0, 0.3, head); r.scale.y = 0.82; r.rotation.y = s * 0.16;
    const g = mesh(new T.SphereGeometry(0.081, 20, 12), lens, s * 0.108, 0, 0.298, head); g.scale.set(1, 0.82, 0.12); g.castShadow = false;
    const t = mesh(new T.CapsuleGeometry(0.008, 0.24, 4, 8), rim, s * 0.247, 0.008, 0.16, head); t.rotation.set(Math.PI / 2, 0, s * 0.32);
  }
  box(0.05, 0.014, 0.012, rim, 0, 0.012, 0.31, head, 0.005);

  /* Arm poses: forward swing, sideways lift, elbow bend. Index 0 is on the left of the picture. */
  const POSE = {
    rest: [[0.05, -0.12, -0.25], [0.05, 0.12, -0.25]],
    wave: [[-0.25, -2.55, -0.35], [0.05, 0.14, -0.3]],
    show: [[0.05, -0.16, -0.5], [-1.15, 0.75, -0.35]],
    explain: [[-0.5, -0.22, -1.35], [-0.75, 0.4, -0.95]],
    cheer: [[-0.3, -2.6, -0.2], [-0.3, 2.6, -0.2]],
    think: [[-0.35, 0.1, -1.5], [-0.55, 0.0, -2.0]],
  };
  let pose = 'rest', talk = 0, lookX = 0, lookY = 0, toX = 0, toY = 0, blink = 2;
  return {
    root,
    pose: p => { pose = p; },
    talk: () => { talk = 2.6; },
    look: (x, y) => { toX = x; toY = y; },
    frame: (dt, t, still, walk = 0) => {
      const e = 1 - Math.exp(-dt * 6), P = POSE[pose];
      talk = Math.max(0, talk - dt);
      arms.forEach((m, i) => {
        m.now = m.now.map((v, k) => lerp(v, P[i][k], e));
        const wag = still ? 0 : pose === 'wave' && i === 0 ? Math.sin(t * 7) * 0.28 : pose === 'cheer' ? Math.sin(t * 8 + i) * 0.16 : pose === 'explain' ? Math.sin(t * 2.3 + i * 1.7) * 0.12 : Math.sin(t * 1.4 + i) * 0.03;
        m.a.rotation.set(m.now[0] + (walk ? Math.sin(t * 9 + i * Math.PI) * 0.5 * walk : 0), 0, m.now[1] + (pose === 'cheer' || pose === 'wave' ? wag * 0.5 : 0));
        m.e.rotation.set(m.now[2] + (pose === 'explain' ? wag : 0), 0, pose === 'wave' && i === 0 ? wag : 0);
        m.finger.scale.y = lerp(m.finger.scale.y, pose === 'show' && i === 1 ? 1 : 0.01, e);
      });
      legs.forEach((l, i) => { l.rotation.x = walk ? Math.sin(t * 9 + (1 - i) * Math.PI) * 0.45 * walk : 0; });
      const hop = still ? 0 : pose === 'cheer' ? Math.abs(Math.sin(t * 5)) * 0.07 : 0;
      body.position.y = 0.8 + hop + (still ? 0 : Math.sin(t * 1.7) * 0.008); body.rotation.z = still ? 0 : Math.sin(t * 0.8) * 0.014;
      lookX = lerp(lookX, toX, e * 0.6); lookY = lerp(lookY, toY, e * 0.6);
      const nod = talk > 0 && !still ? Math.sin(t * 5.4) * 0.045 : 0;
      head.rotation.set(-lookY * 0.3 + nod, lookX * 0.65, still ? 0 : Math.sin(t * 0.9) * 0.03);
      blink -= dt; if (blink < -0.13) blink = 2 + Math.random() * 3;
      eyes.forEach(g => { g.scale.y = blink < 0 && !still ? 0.12 : 1; });
      const speak = talk > 0 && !still ? Math.abs(Math.sin(t * 11)) * Math.min(1, talk) : 0;
      mouth.visible = speak > 0.08; mouth.scale.y = 0.15 + speak * 0.62;
    },
  };
};
