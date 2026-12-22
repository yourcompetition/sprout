/* The 3D sprout. createTree() returns one small renderer that index.html moves between screens.
   Units: 73 screen pixels per unit; the plant's base is at 0,0,0 and it faces +z.
   Everything is built in code from a fixed seed, so a stage always looks the same. */
import * as T from './three.r170.min.js';

const PX = 73, BASE = .92, TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t, clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) };
const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const col = h => new T.Color(h);
const clock = { value: 0 };

/* ---------- geometry buffers ---------- */
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.w = []; this.i = [] }
  get count() { return this.p.length / 3 }
  geo() {
    const g = new T.BufferGeometry(), f = (k, a, s) => a.length && g.setAttribute(k, new T.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); f('wind', this.w, 2); g.setIndex(this.i); return g;
  }
}
/* Soft light through leaves and a breeze. Leaf normals come from the crown's overall shape, so back faces must not flip them. */
function leafy(m, glow = .1, flip = false) {
  m.onBeforeCompile = s => {
    s.uniforms.uT = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 wind;uniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat wp=wind.x+position.x*1.3+position.y*.9;transformed+=wind.y*vec3(sin(uT*1.6+wp)+.4*sin(uT*3.7+wind.x*3.),.45*sin(uT*2.1+wp*1.7),.7*cos(uT*1.3+wp));');
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*${glow.toFixed(3)};`);
    if (!flip) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
  };
  return m;
}

/* ---------- textures drawn once ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = T.SRGBColorSpace; return t;
}
const barkDraw = bump => (g, w, h) => {
  const R = rng(5); g.fillStyle = bump ? '#999' : '#a07a58'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) {
    const x = R() * w, y = R() * h, len = 30 + R() * 120, d = R(); g.lineWidth = 1 + R() * 5; g.lineCap = 'round';
    g.strokeStyle = bump ? (d < .6 ? `rgba(20,20,20,${.25 + R() * .5})` : `rgba(255,255,255,${.1 + R() * .3})`) : (d < .55 ? `rgba(74,48,32,${.15 + R() * .4})` : `rgba(205,168,128,${.12 + R() * .3})`);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.bezierCurveTo(x + ox + 8 * Math.sin(i), y + oy + len * .3, x + ox - 9 * Math.cos(i), y + oy + len * .6, x + ox + 4 * Math.sin(i * 2), y + oy + len); g.stroke() }
  }
};
const veinDraw = bump => (g, w, h) => {
  const k = g.createLinearGradient(0, h, 0, 0); if (bump) { g.fillStyle = '#777' } else { k.addColorStop(0, '#d9f0b4'); k.addColorStop(.25, '#ffffff'); k.addColorStop(1, '#eefad8'); g.fillStyle = k } g.fillRect(0, 0, w, h);
  g.strokeStyle = bump ? '#fff' : 'rgba(246,255,214,.95)'; g.lineCap = 'round';
  g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 0); g.stroke();
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const y = h * (.96 - i * .1); g.lineWidth = 3.4; g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * w * .28, y - h * .05, w / 2 + s * w * .5, y - h * .17); g.stroke() }
};
const glowDraw = (g, w) => { const k = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); k.addColorStop(0, 'rgba(255,250,200,1)'); k.addColorStop(.25, 'rgba(255,236,140,.7)'); k.addColorStop(1, 'rgba(255,230,120,0)'); g.fillStyle = k; g.fillRect(0, 0, w, w) };

/* ---------- wood ---------- */
function limb(b, pts, r0, r1, sides, segs, flare = 0) {
  const cv = new T.CatmullRomCurve3(pts), len = cv.getLength(), base = b.count; let N = null;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = cv.getPoint(t), d = cv.getTangent(t);
    if (!N) N = V(0, 0, -1).addScaledVector(d, d.z).normalize(); else N.addScaledVector(d, -N.dot(d)).normalize();
    const B = d.clone().cross(N), r = mix(r0, r1, Math.pow(t, .8));
    for (let k = 0; k <= sides; k++) {
      const a = k / sides * TAU, f = flare * Math.exp(-t * 10) * (.75 + .6 * Math.sin(a * 5 + .8)), q = r * (1 + f) * (1 + .06 * Math.sin(a * 8 + Math.sin(t * 6) * 1.6) + .035 * Math.sin(a * 15 + t * 14));
      const x = Math.cos(a), y = Math.sin(a), n = N.clone().multiplyScalar(x).addScaledVector(B, y);
      b.p.push(p.x + n.x * q, p.y + n.y * q, p.z + n.z * q); n.addScaledVector(d, f * .5).normalize(); b.n.push(n.x, n.y, n.z);
      const sh = mix(.72, 1, smooth(0, .25, t)); b.c.push(sh, sh, sh); b.u.push(k / sides * Math.max(1, Math.round(r0 * 9)), t * len * 1.1);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, c = a + sides + 1; b.i.push(a, a + 1, c, a + 1, c + 1, c) }
}

/* ---------- small leaves ---------- */
const LV = [[0, 0, 0], [-.42, .26, .07], [.42, .26, .07], [0, .34, 0], [-.4, .62, .04], [.4, .62, .04], [0, .68, -.03], [0, 1, -.14]];
const LI = [0, 3, 1, 0, 2, 3, 1, 3, 6, 1, 6, 4, 2, 5, 6, 2, 6, 3, 4, 6, 7, 5, 7, 6];
function leaf(b, p, dir, nrm, L, W, c, soft, ph, amp) {
  const X = dir.clone().cross(nrm).normalize(), Z = X.clone().cross(dir).normalize(), o = b.count;
  LV.forEach(([x, y, z], i) => {
    b.p.push(p.x + X.x * x * W + dir.x * y * L + Z.x * z * L, p.y + X.y * x * W + dir.y * y * L + Z.y * z * L, p.z + X.z * x * W + dir.z * y * L + Z.z * z * L);
    const n = soft.clone().multiplyScalar(.72).addScaledVector(Z, .34).addScaledVector(X, -x * .25).normalize(); b.n.push(n.x, n.y, n.z);
    const k = i === 3 || i === 6 ? 1.14 : i === 0 ? .82 : 1 + y * .06; b.c.push(c.r * k, c.g * k, c.b * k); b.w.push(ph, amp * (.4 + y * .6));
  });
  for (const i of LI) b.i.push(o + i);
}

/* ---------- crowns: [x, y, z, radius] ---------- */
const ring = (n, rad, y, r, a0 = 0, sq = 1) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * TAU; return [Math.cos(a) * rad, y + (i % 2 ? .05 : -.04), Math.sin(a) * rad * sq, r * (i % 3 ? 1 : 1.06)] });
const CROWN = {
  3: { h: .98, r: .085, leaves: 1500, size: .17, face: [1.36, .86], blobs: [[0, 1.42, 0, .5], ...ring(5, .32, 1.24, .32, .3), [-.12, 1.76, .02, .32], [.2, 1.62, .04, .3]] },
  4: { h: 1.02, r: .135, leaves: 2900, size: .175, face: [1.52, 1], blobs: [[0, 1.6, 0, .66], ...ring(6, .56, 1.36, .39, .2), ...ring(4, .36, 1.88, .4, .6), [.02, 2.12, 0, .36]] },
  5: { h: 1.05, r: .185, leaves: 4300, size: .18, face: [1.62, 1.12], blobs: [[0, 1.72, 0, .82], ...ring(7, .82, 1.42, .44, .1), ...ring(5, .56, 2.02, .48, .5), [0, 2.38, 0, .42]] },
  6: { h: 1.08, r: .235, leaves: 5600, size: .185, face: [1.72, 1.22], blobs: [[0, 1.84, 0, .94], ...ring(8, 1.02, 1.5, .47, .1), ...ring(6, .72, 2.1, .53, .4), ...ring(3, .24, 2.52, .42, .2)] }
};
/* Signed distance to the crown (negative inside) and the front surface at x,y. */
const sdf = (B, p) => { let d = 9; for (const [x, y, z, r] of B) d = Math.min(d, Math.hypot(p.x - x, p.y - y, p.z - z) - r); return d };
const front = B => (x, y) => { let z = -9; for (const [a, b, c, r] of B) { const q = r * r - (x - a) ** 2 - (y - b) ** 2; if (q > 0) z = Math.max(z, c + Math.sqrt(q)) } return z };

const GREEN = { up: ['#4f9a3c', '#6fba4c', '#8fd05c', '#a9de72'], flat: ['#4f9640', '#6db052', '#89c462', '#9fd078'], down: ['#a8973f', '#c4ab4b', '#d3bd62', '#b08a3c'] };

function crownTree(st, mood) {
  const c = CROWN[st], R = rng(40 + st), g = new T.Group(), sway = new T.Group(), sad = mood === 'down', S = shared;
  g.add(sway);
  /* trunk, then one limb into each lobe with twigs near its end */
  const w = new Buf(), top = V(.03, c.h + .2, 0);
  limb(w, [V(0, -.06, 0), V(-.04 * c.h, c.h * .3, .01), V(.05 * c.h, c.h * .68, 0), top], c.r, c.r * .52, 26, 26, 1.05);
  c.blobs.forEach(([x, y, z, r], i) => {
    if (!i) return; const a = V(.02, c.h * mix(.72, 1.05, R()), 0), e = V(x * .92, y + r * .1, z * .92), m = a.clone().lerp(e, .5); m.y -= .06 + R() * .08; m.x += (R() - .5) * .12;
    const q = c.r * mix(.26, .4, R()); limb(w, [a, m, e], q, q * .25, 8, 9);
    for (let k = 0; k < 3; k++) { const d = V(R() - .5, R() * .7 - .15, R() - .5).normalize().multiplyScalar(r * .85), s = m.clone().lerp(e, .35 + R() * .5); limb(w, [s, s.clone().addScaledVector(d, .5).add(V(0, .03, 0)), s.clone().add(d)], q * .34, q * .09, 5, 5) }
  });
  const wood = new T.Mesh(w.geo(), S.bark); wood.castShadow = wood.receiveShadow = true; g.add(wood);
  /* dark inner volume so the crown reads as full, smaller when leaves have dropped */
  if (!sad) for (const [x, y, z, r] of c.blobs) { const m = new T.Mesh(S.ball, S.core); m.position.set(x, y, z); m.scale.setScalar(r * .74); m.castShadow = true; sway.add(m) }
  /* leaves over the surface of the lobes, shaded by how deep and how low they sit */
  const b = new Buf(), pal = GREEN[mood].map(col), tot = c.blobs.reduce((t, q) => t + q[3] ** 2, 0), n = Math.round(c.leaves * (sad ? .56 : 1)), lowY = Math.min(...c.blobs.map(q => q[1] - q[3])), hiY = Math.max(...c.blobs.map(q => q[1] + q[3]));
  /* The face gets a flat bed of leaves of its own, so none stick out through the eyes or smile. */
  const F = front(c.blobs), [cy, fs] = c.face, bed = Math.round(170 * fs * fs), inFace = (x, y) => (x / (.5 * fs)) ** 2 + ((y - cy + .06 * fs) / (.32 * fs)) ** 2 < 1;
  for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
    const flat = i < bed;
    let k = R() * tot, q = c.blobs[0]; for (const e of c.blobs) { k -= e[3] ** 2; if (k <= 0) { q = e; break } }
    const u = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - u * u); let d = V(Math.cos(a) * s, u, Math.sin(a) * s), p = V(q[0], q[1], q[2]).addScaledVector(d, q[3] * mix(.8, 1.05, R()));
    if (flat) { const x = u * .54 * fs, y = cy - .06 * fs + (R() * 2 - 1) * .36 * fs; if (!inFace(x * .9, y)) continue; d = V(x * .8, (y - cy) * .5, 1).normalize(); p = V(x, y, F(x, y) - .035 + R() * .03) } else if (p.z > 0 && inFace(p.x, p.y)) continue;
    const deep = -sdf(c.blobs, p); if (deep > .16) continue; i++;
    const soft = V(); for (const [x, y, z, r] of c.blobs) { const v = V(p.x - x, p.y - y, p.z - z), l = v.length(); soft.addScaledVector(v, Math.exp(-6 * Math.max(0, l / r - .7)) / l) } soft.normalize();
    const dir = flat ? V((R() - .5) * 1.7, -.75, .12).normalize() : d.clone().multiplyScalar(.5).add(V(R() - .5, (R() - .5) - (sad ? .9 : .32), R() - .5).multiplyScalar(1.15)).normalize(), nr = flat ? d.clone() : d.clone().add(V(R() - .5, R() - .2, R() - .5).multiplyScalar(.9)).normalize();
    const lit = mix(.42, 1, smooth(.15, -.03, deep)) * mix(.62, 1.06, smooth(lowY, hiY, p.y)) * mix(.8, 1.06, smooth(-.6, .5, d.y)), cc = pal[Math.floor(R() * R() * 3.99)].clone().lerp(pal[1 + Math.floor(R() * 2)], .5).multiplyScalar(lit * mix(.9, 1.1, R()));
    const L = c.size * mix(.75, 1.2, R()); leaf(b, p, dir, nr, L, L * .62, cc, soft, R() * TAU, .012);
  }
  const lv = new T.Mesh(b.geo(), S.leaf); lv.castShadow = lv.receiveShadow = true; sway.add(lv);
  /* blossom */
  if (!sad && st > 3) {
    const spots = []; for (let t = 0; t < 400 && spots.length < [0, 0, 0, 0, 9, 16, 12][st]; t++) { const x = (R() * 2 - 1) * 1.25, y = mix(lowY + .15, hiY - .08, R()), z = F(x, y); if (z > -.1 && Math.hypot(x, (y - c.face[0]) * 1.2) > .52 * c.face[1] && spots.every(s => Math.hypot(s[0] - x, s[1] - y) > .24)) spots.push([x, y, z]) }
    const pet = new T.InstancedMesh(S.petal, S.petalM, spots.length * 5), mid = new T.InstancedMesh(S.ball, S.pollen, spots.length), M = new T.Matrix4(), O = new T.Object3D(), P = new T.Object3D(); O.add(P);
    spots.forEach(([x, y, z], i) => { O.position.set(x, y, z + .09); O.lookAt(x * 2.2, y + (y - 1.5) * .8, z + 2); O.rotateZ(R() * TAU); for (let k = 0; k < 5; k++) { P.rotation.set(0, 0, k / 5 * TAU); P.updateMatrix(); O.updateMatrix(); M.multiplyMatrices(O.matrix, P.matrix); pet.setMatrixAt(i * 5 + k, M) } M.copy(O.matrix).scale(V(.022, .022, .018)); mid.setMatrixAt(i, M) });
    pet.castShadow = true; sway.add(pet, mid);
  }
  /* gold coins on the full tree */
  if (st === 6) {
    const at = [[-1.12, 1.42], [1.14, 1.36], [.82, 2.18], [-.72, 2.3], [.28, 2.66], [-.66, 1.22], [.62, 1.2], [-1.16, 1.86], [1.18, 1.8], [-.1, 2.32]], m = new T.InstancedMesh(S.coin, S.gold, at.length), M = new T.Matrix4(), O = new T.Object3D();
    at.forEach(([x, y], i) => { O.position.set(x, y, Math.max(F(x, y), F(x, y - .08), F(x * .9, y), -.2) + .22); O.rotation.set(R() * .3 - .1, x * .45 + (R() - .5) * .5, (R() - .5) * .4); O.updateMatrix(); m.setMatrixAt(i, M.copy(O.matrix)) }); m.castShadow = true; sway.add(m);
  }
  sway.add(face(mood, false, fs, cy, (x, y) => Math.max(F(x, y), F(x - .07, y), F(x + .07, y), F(x, y - .06)), .1));
  /* leaves on the ground under a sad tree */
  if (sad) { const f = new Buf(); for (let i = 0; i < 46; i++) { const a = R() * TAU, d = .25 + R() * 1.3, p = V(Math.cos(a) * d, .1 + hillY(Math.cos(a) * d, Math.sin(a) * d), Math.sin(a) * d); leaf(f, p, V(R() - .5, .05, R() - .5).normalize(), V(R() * .5 - .25, 1, R() * .5 - .25).normalize(), .15, .095, pal[Math.floor(R() * 4)].clone().multiplyScalar(.9), V(0, 1, 0), 0, 0) } const m = new T.Mesh(f.geo(), S.leaf); m.receiveShadow = true; g.add(m) }
  g.userData = { sway, amp: .011 }; return g;
}

/* ---------- face ---------- */
function face(mood, sleep, s, cy, F, out) {
  const g = new T.Group(), S = shared, put = (m, x, y, o) => { m.position.set(x * s, cy + y * s, F(x * s, cy + y * s) + o * s); g.add(m); return m };
  const line = (pts, r) => { const b = new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y]) => V(x * s, y * s, 0))), 14, r * s, 8); const m = new T.Mesh(b, S.ink); m.userData.own = true; return m }, eyes = [];
  for (const d of [-1, 1]) {
    if (sleep) put(line([[-.075, .02], [0, -.035], [.075, .02]], .017), d * .19, 0, out);
    else {
      const e = new T.Group(), a = new T.Mesh(S.ball, S.eye), h = new T.Mesh(S.ball, S.white), h2 = new T.Mesh(S.ball, S.white);
      a.scale.set(.085, .115, .062); h.scale.set(.03, .034, .016); h.position.set(-.024, .04, .054); h2.scale.set(.014, .016, .008); h2.position.set(.028, -.036, .056); e.add(a, h, h2); e.scale.setScalar(s); put(e, d * .2, 0, out); eyes.push(e);
    }
    const k = new T.Mesh(S.ball, S.cheek); k.scale.set(.085 * s, .055 * s, .03 * s); put(k, d * .37, -.125, out * .7).lookAt(d * 1.6 * s, cy - .1, 4);
    if (mood === 'down') { const b = line([[-.07, 0], [0, .012], [.07, 0]], .016); b.rotation.z = d * -.46; put(b, d * .215, .19, out) }
  }
  if (mood === 'down') put(line([[-.075, -.03], [0, .025], [.075, -.03]], .017), 0, -.17, out);
  else if (mood === 'up' && !sleep) { const m = new T.Mesh(S.smile, S.mouth), t = new T.Mesh(S.ball, S.tongue); m.scale.setScalar(s); put(m, 0, -.115, out); t.scale.set(.05 * s, .032 * s, .02 * s); put(t, 0, -.185, out + .008) }
  else put(line([[-.07, .02], [0, -.032], [.07, .02]], .016), 0, -.13, out);
  g.userData.eyes = eyes; return g;
}

/* ---------- seed, sprout, seedling ---------- */
function bigLeaf(len, wid, rise, bend, mat) {
  const b = new Buf(), A = 22, C = 12, P = []; let y = 0, z = 0; const ds = len / A;
  for (let i = 0; i <= A; i++) { const t = i / A, th = rise - bend * t; P.push([y, z, th]); y += Math.cos(th) * ds; z += Math.sin(th) * ds }
  P.forEach(([y, z, th], i) => {
    const t = i / A, w = wid * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t, .012, .995), .82)), .85) + .012 * (1 - t);
    for (let k = 0; k <= C; k++) { const s = k / C * 2 - 1, up = Math.abs(s) * w * .42 + .012 * Math.sin(t * 17 + s * 2) * Math.abs(s), sh = mix(.74, 1.05, smooth(0, .55, t)); b.p.push(s * w, y - Math.sin(th) * up, z + Math.cos(th) * up); b.u.push(k / C, t); b.c.push(sh, sh, sh); b.w.push(1, .02 * t * t); b.n.push(0, 0, 1) }
  });
  for (let i = 0; i < A; i++) for (let k = 0; k < C; k++) { const a = i * (C + 1) + k, c = a + C + 1; b.i.push(a, a + 1, c, a + 1, c + 1, c) }
  const g = b.geo(); g.computeVertexNormals(); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
/* A leaf pair: each leaf's length runs outward and lifts by `rise`. */
function pair(g, x, y, z, len, wid, rise, bend, turn, mat, uneven = 1.12) {
  for (const d of [-1, 1]) { const m = bigLeaf(len * (d > 0 ? uneven : 1), wid * (d > 0 ? uneven : 1), 0, bend, mat), o = new T.Group(); m.scale.z = -1; o.position.set(x, y, z); o.rotation.set(0, d * (Math.PI / 2 - turn), 0); m.rotation.x = Math.PI / 2 - rise; const lean = new T.Group(); lean.add(m); lean.rotation.z = d * -.95; o.add(lean); g.add(o) }
}
function lathe(prof, mat, n = 40) {
  const cv = new T.CatmullRomCurve3(prof.map(([r, y]) => V(r, y, 0))), pts = cv.getPoints(30).map(p => new T.Vector2(Math.max(0, p.x), p.y)), m = new T.Mesh(new T.LatheGeometry(pts, n, Math.PI), mat); m.castShadow = m.receiveShadow = true; m.userData.own = true;
  return { m, F: (x, y) => { let r = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (y >= a.y && y <= b.y) { r = mix(a.x, b.x, (y - a.y) / (b.y - a.y || 1)); break } } return Math.sqrt(Math.max(0, r * r - x * x)) } };
}
function littlePlant(st, mood) {
  const g = new T.Group(), sway = new T.Group(), S = shared, sad = mood === 'down', leafM = sad ? S.bigSad : S.big, bodyM = sad ? S.bulbSad : S.bulb; g.add(sway);
  if (st === 0) {
    const { m, F } = lathe([[0, -.06], [.27, 0], [.38, .2], [.35, .43], [.2, .66], [.06, .8], [0, .84]], S.seed), t = new T.Group();
    t.add(m, face(mood === 'down' ? 'down' : 'flat', mood !== 'down', .82, .36, F, .015)); t.rotation.z = -.07; sway.add(t);
  } else {
    const k = st === 1 ? 1 : 1.04, { m, F } = lathe([[0, -.08], [.34 * k, -.02], [.45 * k, .2], [.42 * k, .46], [.27 * k, .68], [.09, .79], [.045, .86]], bodyM);
    sway.add(m, face(mood, false, .92 * k, .37, F, .012));
    const top = st === 1 ? 1.2 : 1.78, w = new Buf(); limb(w, [V(0, .74, 0), V(-.03, mix(.74, top, .4), .01), V(.02, top, 0)], .05, .034, 14, 14); const s = new T.Mesh(w.geo(), sad ? S.stemSad : S.stem); s.castShadow = true; sway.add(s);
    const r = sad ? -.35 : .42, bd = sad ? 1 : .75;
    if (st === 1) pair(sway, .02, top - .01, 0, .74, .235, r, bd, .28, leafM);
    else { pair(sway, .02, top - .01, 0, .72, .225, r + .12, bd, .2, leafM); pair(sway, -.02, 1.27, .01, .6, .185, r - .05, bd, -.42, leafM, .94); const tip = bigLeaf(.3, .075, 0, .5, leafM); tip.position.set(.02, top - .02, 0); tip.rotation.x = -.3; sway.add(tip) }
  }
  g.userData = { sway, amp: .02 }; return g;
}

/* ---------- ground ---------- */
const HR = 15, hillY = (x, z) => Math.sqrt(HR * HR - x * x - z * z) - HR;
function meadow() {
  const g = new T.Group(), R = rng(9), S = shared;
  const hill = (x, y, z, sx, sy, sz, c) => { const m = new T.Mesh(new T.SphereGeometry(1, 64, 40), new T.MeshStandardMaterial({ color: c, roughness: 1 })); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.receiveShadow = true; g.add(m); far.push([m.material, col(c)]); return m }, far = g.userData.far = [];
  hill(0, -HR - .012, 0, HR, HR, HR, '#5f9d42'); hill(-5.6, -5.75, -9, 7.6, 6.3, 5, '#8dbb74'); hill(6.4, -6.3, -11, 9, 7.2, 5, '#a3c98f'); hill(-1, -8.6, -18, 20, 9.7, 5, '#c2dcc0');
  const b = new Buf(), lo = col('#3f7d2c'), tones = ['#7cc04c', '#93cf5c', '#69b044', '#a8d86c'].map(col);
  for (let i = 0; i < 15000; i++) {
    const x = (R() - .5) * 9.4, z = mix(-4.6, 3.1, Math.pow(R(), .8)), d = Math.hypot(x, z * 1.05); if (d < .5 + R() * .16) continue;
    const y = hillY(x, z), h = mix(.09, .2, R()) * mix(.55, 1, smooth(.5, 1.5, d)), a = R() * TAU, w = .012 + R() * .012, bx = (R() - .5) * .12, bz = (R() - .5) * .12, o = b.count, c = tones[Math.floor(R() * 4)], cx = Math.cos(a) * w, cz = Math.sin(a) * w, ph = x * 1.6 + z;
    b.p.push(x - cx, y - .01, z - cz, x + cx, y - .01, z + cz, x + bx, y + h, z + bz); const nx = x / HR + (R() - .5) * .5, nz = z / HR + .25 + (R() - .5) * .4, l = Math.hypot(nx, 1, nz); for (let k = 0; k < 3; k++) b.n.push(nx / l, 1 / l, nz / l);
    b.c.push(lo.r, lo.g, lo.b, lo.r, lo.g, lo.b, c.r, c.g, c.b); b.w.push(ph, 0, ph, 0, ph, .022); b.i.push(o, o + 1, o + 2);
  }
  const gr = new T.Mesh(b.geo(), S.grass); gr.receiveShadow = true; g.add(gr);
  /* bare soil round the base, with crumbs */
  const sg = new T.SphereGeometry(1, 48, 20, 0, TAU, 0, Math.PI / 2), p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), k = 1 + .07 * Math.sin(x * 9 + z * 5) + .05 * Math.sin(z * 14 - x * 7); p.setXYZ(i, x * k, p.getY(i) * (1 + .12 * Math.sin(x * 11) * Math.cos(z * 9)), z * k) } sg.computeVertexNormals();
  const soil = new T.Mesh(sg, S.soil); soil.scale.set(.66, .075, .6); soil.position.y = -.015; soil.receiveShadow = true; g.add(soil);
  const cr = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), S.soil, 110), O = new T.Object3D(); for (let i = 0; i < 110; i++) { const a = R() * TAU, d = .22 + Math.sqrt(R()) * .5, s = .008 + R() * R() * .03; O.position.set(Math.cos(a) * d, .055 * (1 - d) + .012, Math.sin(a) * d * .92); O.rotation.set(R() * 6, R() * 6, 0); O.scale.set(s, s * .8, s); O.updateMatrix(); cr.setMatrixAt(i, O.matrix) } cr.castShadow = cr.receiveShadow = true; g.add(cr);
  /* daisies */
  const spots = [[-1.75, 1], [-2.15, .2], [1.95, .9], [2.35, -.2], [1.3, 1.5], [-1.1, 1.7], [-2.6, 1.3], [2.7, 1.2], [-1.5, -.9], [1.7, -1.1]], pt = new T.InstancedMesh(S.petal, S.daisy, spots.length * 8), mid = new T.InstancedMesh(S.ball, S.pollen, spots.length), M = new T.Matrix4(), P = new T.Object3D();
  spots.forEach(([x, z], i) => { O.position.set(x, hillY(x, z) + .2, z); O.scale.setScalar(.72); O.rotation.set(-.75 + R() * .3, (R() - .5) * .6, 0); O.updateMatrix(); for (let k = 0; k < 8; k++) { P.rotation.set(0, 0, k / 8 * TAU); P.scale.set(.6, 1, 1); P.updateMatrix(); pt.setMatrixAt(i * 8 + k, M.multiplyMatrices(O.matrix, P.matrix)) } mid.setMatrixAt(i, M.copy(O.matrix).scale(V(.026, .026, .02))) }); g.add(pt, mid);
  return g;
}
function cloud(x, y, z, s, m) { const g = new T.Group(); for (const [a, b, r] of [[0, 0, .5], [-.55, -.1, .36], [.55, -.08, .4], [-.25, .22, .36], [.28, .24, .33], [-.95, -.2, .22], [1, -.2, .24]]) { const k = new T.Mesh(shared.ball, m); k.position.set(a, b, (r - .4) * .5); k.scale.set(r, r * .86, r * .8); g.add(k) } g.position.set(x, y, z); g.scale.setScalar(s); g.userData.x = x; return g }

/* ---------- materials ---------- */
let shared;
function materials() {
  const M = (o, k = 'MeshStandardMaterial') => new T[k](o), bark = canvasTex(256, 256, barkDraw(false)), barkB = canvasTex(256, 256, barkDraw(true), false), vein = canvasTex(256, 256, veinDraw(false)), veinB = canvasTex(256, 256, veinDraw(true), false);
  const big = c => leafy(M({ color: c, map: vein, bumpMap: veinB, bumpScale: 1.6, roughness: .46, clearcoat: .25, clearcoatRoughness: .4, side: T.DoubleSide, vertexColors: true }, 'MeshPhysicalMaterial'), .12, true);
  const bulb = c => M({ color: c, roughness: .42, clearcoat: .45, clearcoatRoughness: .35, sheen: .4, sheenColor: col('#eaffc8'), emissive: col(c), emissiveIntensity: .08 }, 'MeshPhysicalMaterial');
  const petal = new T.SphereGeometry(1, 10, 8); petal.scale(.034, .05, .009); petal.translate(0, .052, 0);
  const smile = new T.Shape(); smile.moveTo(-.095, .02); smile.quadraticCurveTo(0, -.012, .095, .02); smile.bezierCurveTo(.09, -.13, -.09, -.13, -.095, .02);
  const coin = new T.LatheGeometry([[0, .024], [.034, .022], [.044, .01], [.08, .01], [.088, .026], [.112, .026], [.122, .014], [.122, -.014], [.112, -.026], [.088, -.026], [.08, -.01], [0, -.01]].map(([x, y]) => new T.Vector2(x, y)), 36); coin.rotateX(Math.PI / 2);
  return {
    ball: new T.SphereGeometry(1, 28, 20), petal, coin, smile: new T.ExtrudeGeometry(smile, { depth: .012, bevelEnabled: false, curveSegments: 16 }),
    bark: M({ map: bark, bumpMap: barkB, bumpScale: 3.2, roughness: .95, vertexColors: true }), core: M({ color: '#2f6a2a', roughness: 1 }),
    leaf: leafy(M({ vertexColors: true, roughness: .62, side: T.DoubleSide }), .1), grass: leafy(M({ vertexColors: true, roughness: .85, side: T.DoubleSide }), .06),
    big: big('#7fcf52'), bigSad: big('#cdb64e'), bulb: bulb('#8ed468'), bulbSad: bulb('#cfbd68'), stem: M({ color: '#6dbb48', roughness: .5 }), stemSad: M({ color: '#a89a4a', roughness: .6 }),
    seed: M({ color: '#b9793f', roughness: .5, clearcoat: .35, clearcoatRoughness: .4, bumpMap: barkB, bumpScale: 1.1 }, 'MeshPhysicalMaterial'), soil: M({ color: '#6d4a31', roughness: 1 }),
    eye: M({ color: '#17110d', roughness: .12, clearcoat: 1, clearcoatRoughness: .05 }, 'MeshPhysicalMaterial'), white: M({ color: '#fff' }, 'MeshBasicMaterial'), ink: M({ color: '#2a1a12', roughness: .5 }), cheek: M({ color: '#ff8fae', roughness: .8, transparent: true, opacity: .82 }), mouth: M({ color: '#7a2436', roughness: .7 }), tongue: M({ color: '#ff8b9d', roughness: .5 }),
    petalM: M({ color: '#ffb3d1', roughness: .6, emissive: col('#ff9cc4'), emissiveIntensity: .12 }), pollen: M({ color: '#ffd23f', roughness: .6 }), daisy: M({ color: '#ffffff', roughness: .6 }), gold: M({ color: '#ffd75e', roughness: .3, metalness: .45, emissive: col('#ffb400'), emissiveIntensity: .3 })
  };
}

/* ---------- the renderer ---------- */
export function createTree() {
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false }), cv = gl.domElement, still = matchMedia('(prefers-reduced-motion:reduce)');
  gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false; gl.setClearColor(0, 0); cv.className = 'gl'; cv.setAttribute('aria-hidden', 'true');
  shared ??= materials();
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 1, 60), world = meadow(), hold = new T.Group(); scene.add(world, hold);
  /* sky light baked from a tiny gradient sky */
  { const s = new T.Scene(), g = new T.SphereGeometry(10, 24, 16), c = [], p = g.attributes.position, up = col('#a9d8ff'), ho = col('#fffaf0'), dn = col('#7fae5c'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10, k = y > 0 ? ho.clone().lerp(up, Math.pow(y, .6)) : ho.clone().lerp(dn, Math.min(1, -y * 3)); c.push(k.r, k.g, k.b) } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }))); const sun = new T.Mesh(new T.SphereGeometry(1.3, 12, 8), new T.MeshBasicMaterial({ color: new T.Color(9, 8, 6) })); sun.position.set(5, 6, 5); s.add(sun); const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(s, .03).texture; pm.dispose() }
  const key = new T.DirectionalLight('#fff1d6', 3), rim = new T.DirectionalLight('#fff', .8), hemi = new T.HemisphereLight('#dff0ff', '#86b566', .7); key.position.set(4.2, 7, 5.2); rim.position.set(-5, 4, -4); scene.add(key, rim, hemi);
  key.castShadow = true; key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -3.2, right: 3.2, top: 3.6, bottom: -2.4, near: 2, far: 18 }); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 4;
  const cloudM = new T.MeshStandardMaterial({ color: '#fff', roughness: 1, emissive: '#cfe4f5', emissiveIntensity: .42 }), clouds = [cloud(-2.5, 2.95, -5, .5, cloudM), cloud(2.7, 2.75, -6, .46, cloudM)]; scene.add(...clouds);
  /* falling leaves, rain and fireflies are made once and shown when needed */
  const drops = new T.InstancedMesh((() => { const b = new Buf(); leaf(b, V(0, -.5, 0), V(0, 1, 0), V(0, 0, 1), 1, .62, col('#fff'), V(0, 0, 1), 0, 0); return b.geo() })(), leafy(new T.MeshStandardMaterial({ color: '#cfae4a', roughness: .7, side: T.DoubleSide, vertexColors: true }), .15), 9), O = new T.Object3D(); scene.add(drops);
  const rain = new T.InstancedMesh(new T.CylinderGeometry(.007, .007, .2, 5), new T.MeshBasicMaterial({ color: '#8fa3cf', transparent: true, opacity: .75 }), 26); scene.add(rain);
  const fg = new T.BufferGeometry(), FN = 16, fp = new Float32Array(FN * 3); fg.setAttribute('position', new T.BufferAttribute(fp, 3)); const flies = new T.Points(fg, new T.PointsMaterial({ map: canvasTex(64, 64, glowDraw), size: .2, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); flies.frustumCulled = false; scene.add(flies);

  let now = {}, plant = null, slot = null, raf = 0, last = 0, popT = 9, spin = 0, vel = 0, drag = null, held = false, H = 0, W = 0, dead = false, slow = 0, sharp = Math.min(devicePixelRatio || 1, 2);
  const build = (st, mood) => st < 3 ? littlePlant(st, mood) : crownTree(st, mood);
  /* Geometry made for one plant is freed with it; shared pieces stay. */
  const free = g => g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !Object.values(shared).includes(o.geometry)) o.geometry.dispose() });
  function light(night, mood) {
    const sad = mood === 'down'; world.userData.far.forEach(([m, c], i) => m.color.copy(c).multiplyScalar(night ? [1, .5, .42, .34][i] : 1));
    key.color.set(night ? '#a9c4ff' : sad ? '#e6e8f0' : '#fff1d6'); key.intensity = night ? 1.5 : sad ? 1.7 : 3; rim.color.set(night ? '#7fa2ff' : '#ffffff'); rim.intensity = night ? 1.1 : .8;
    hemi.intensity = night ? .35 : .7; scene.environmentIntensity = night ? .22 : sad ? .5 : .62; cloudM.color.set(night ? '#6d7fa6' : sad ? '#a9b1c4' : '#ffffff'); cloudM.emissiveIntensity = night ? .06 : sad ? .12 : .42;
    drops.visible = sad; rain.visible = sad; flies.visible = night && !sad; clouds[1].scale.setScalar(sad ? .8 : .46); clouds[1].position.y = sad ? 3.4 : 2.75; clouds[0].position.y = sad ? 3.05 : 2.95;
  }
  function size() {
    const w = slot.clientWidth, h = slot.clientHeight; if (!w || !h) return false;
    if (w !== W || h !== H) { W = w; H = h; gl.setPixelRatio(sharp); gl.setSize(w, h, false); frame(w, h, h / PX, BASE) } return true;
  }
  function frame(w, h, tall, base) { cam.aspect = w / h; cam.fov = 2 * Math.atan(tall / 2 / 13) * 180 / Math.PI; cam.position.set(0, tall / 2 - base + 1.05, 13); cam.lookAt(0, tall / 2 - base, 0); cam.updateProjectionMatrix() }
  function pose(t, dt) {
    clock.value = t; const u = plant.userData; popT += dt; const p = clamp(popT / .9), k = 1 - Math.exp(-6 * p) * Math.cos(p * 11); plant.scale.set(mix(.82, 1, k), mix(.74, 1, k), mix(.82, 1, k));
    u.sway.rotation.z = Math.sin(t * .9) * u.amp; u.sway.rotation.x = Math.cos(t * .7) * u.amp * .6;
    if (!held) { spin += vel * dt; vel *= Math.exp(-dt * 2.2); if (Math.abs(vel) < .6) { const to = Math.round(spin / TAU) * TAU; spin += (to - spin) * (1 - Math.exp(-dt * 2.6)) } } plant.rotation.y = spin + (held ? 0 : Math.sin(t * .35) * .07);
    const b = t % 4.6; plant.traverse(o => { if (o.userData.eyes) for (const e of o.userData.eyes) e.scale.y = e.scale.x * (b > 4.42 ? Math.max(.08, Math.abs((b - 4.51) / .09)) : 1) });
    clouds.forEach((c, i) => c.position.x = c.userData.x + Math.sin(t * .07 + i * 2) * .3);
    if (drops.visible) { for (let i = 0; i < 9; i++) { const q = (t * .13 + i / 9) % 1, a = i * 2.4; O.position.set(Math.cos(a) * .8 + Math.sin(q * 9 + i) * .16 - q * .3, 1.75 * (1 - q) + .02, Math.sin(a) * .7 + .5); O.rotation.set(q * 7 + i, q * 5, q * 6 + i); O.scale.setScalar(.15 * smooth(0, .08, q) * smooth(1, .93, q) * (now.st ? 1 : 0)); O.updateMatrix(); drops.setMatrixAt(i, O.matrix) } drops.instanceMatrix.needsUpdate = true; O.rotation.set(0, 0, .06); O.scale.setScalar(1); for (let i = 0; i < 26; i++) { const q = (t * 1.5 + i * .381) % 1; O.position.set(clouds[1].position.x - .75 + (i * .618 % 1) * 1.5, 3.1 - q * 2.1, -4.6); O.updateMatrix(); rain.setMatrixAt(i, O.matrix) } rain.instanceMatrix.needsUpdate = true }
    if (flies.visible) { for (let i = 0; i < FN; i++) { const a = i * 2.39; fp[i * 3] = Math.cos(a + t * .11) * (1.2 + i % 5 * .25) + Math.sin(t * .6 + i) * .15; fp[i * 3 + 1] = .35 + (i * .37 % 1) * 1.9 + Math.sin(t * .8 + i * 2) * .14; fp[i * 3 + 2] = Math.sin(a + t * .11) * 1.2 + .5 } fg.attributes.position.needsUpdate = true; flies.material.opacity = .75 + .25 * Math.sin(t * 2) }
    if (popT < 1.1 || Math.abs(spin % TAU) > .01 || held || dt > 1) gl.shadowMap.needsUpdate = true;
  }
  const paused = () => document.hidden || scrollY > H || document.querySelector('dialog[open]');
  function tick(ms) {
    raf = 0; if (!slot?.isConnected || dead) return; raf = requestAnimationFrame(tick);
    if (ms - last < 31 || paused()) return; const gap = ms - last, dt = Math.min(.06, gap / 1000); last = ms;
    /* A phone that can't keep up gets a slightly softer picture instead of a jerky one. */
    slow = gap > 48 && gap < 140 ? slow + 1 : Math.max(0, slow - 1); if (slow > 45 && sharp > 1) { sharp = Math.max(1, sharp - .5); slow = 0; W = H = 0 } if (!size()) return; pose(ms / 1000, dt); gl.render(scene, cam);
  }
  function once() { if (slot?.isConnected && size()) { popT = 9; pose(still.matches ? 1 : performance.now() / 1000, 2); gl.render(scene, cam) } }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true }); cv.addEventListener('webglcontextrestored', () => { dead = false; gl.shadowMap.needsUpdate = true; if (slot) api.show(slot, now) });

  const api = {
    /* Put the plant in `el`. Rebuilds only when the stage or mood changed. */
    show(el, { st, mood, night, pop }) {
      if (st !== now.st || mood !== now.mood) { if (plant) { hold.remove(plant); free(plant) } plant = build(st, mood); hold.add(plant); if (now.st != null) popT = 0 }
      now = { st, mood, night }; if (pop) popT = 0; light(night, mood); gl.shadowMap.needsUpdate = true; slot = el; W = H = 0; el.replaceChildren(cv); once(); requestAnimationFrame(() => cv.classList.add('on'));
      if (pop) popT = 0; if (!still.matches && !raf) { last = performance.now(); raf = requestAnimationFrame(tick) }
    },
    /* Drag sideways to turn the plant; a real drag does not count as a tap. */
    grab(el) {
      let x0, moved, lx, lt;
      el.addEventListener('pointerdown', e => { x0 = lx = e.clientX; lt = e.timeStamp; moved = false; held = true; vel = 0; try { el.setPointerCapture(e.pointerId) } catch { } });
      el.addEventListener('pointermove', e => { if (!held) return; if (Math.abs(e.clientX - x0) > 6) moved = true; const d = (e.clientX - lx) * .012; spin += d; vel = mix(vel, d / Math.max(.008, (e.timeStamp - lt) / 1000), .5); lx = e.clientX; lt = e.timeStamp; if (still.matches) once() });
      const up = () => { held = false; vel = clamp(vel, -9, 9) }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { up(); vel = 0 });
      el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault() } });
    },
    /* A small still picture of a stage, drawn with the same light. */
    thumb(st, w = 184, h = 168) {
      const p = build(st, 'up'), seen = [world, ...clouds, hold, drops, rain, flies].map(o => [o, o.visible]); seen.forEach(([o]) => o.visible = false); scene.add(p); light(false, 'up'); drops.visible = rain.visible = flies.visible = false;
      const pr = gl.getPixelRatio(), tall = [1.25, 2.15, 2.75, 2.75, 3, 3.3, 3.5][st]; gl.setPixelRatio(2); gl.setSize(w, h, false); frame(w, h, tall, tall * .09); gl.shadowMap.needsUpdate = true; clock.value = 1; gl.render(scene, cam);
      const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; c.getContext('2d').drawImage(cv, 0, 0); scene.remove(p); free(p); seen.forEach(([o, v]) => o.visible = v); gl.setPixelRatio(pr); W = H = 0; if (now.mood) light(now.night, now.mood); gl.shadowMap.needsUpdate = true; once(); return c.toDataURL('image/webp', .9);
    },
    stats: () => ({ tris: gl.info.render.triangles, calls: gl.info.render.calls, geos: gl.info.memory.geometries })
  };
  return api;
}
