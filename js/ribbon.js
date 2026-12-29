import * as THREE from 'three';
import { INK, PAPER, LIME } from './field.js';

// One strip of paper, covered in a student's working, tangled in space.
// The camera flies to the single step where a factor is missing.
const TAU = Math.PI * 2, WIDTH = 0.38, ASPECT = 22, STRIPE = 0.17;
const knot = t => new THREE.Vector3(
  1.95 * Math.sin(3 * t + 0.4) + 0.9 * Math.sin(4 * t + 2.1) + 0.3 * Math.cos(7 * t),
  1.6 * Math.cos(4 * t + 0.2) + 0.8 * Math.sin(3 * t + 0.9) + 0.25 * Math.sin(8 * t + 1),
  1.45 * Math.sin(5 * t + 1.3) + 0.8 * Math.cos(3 * t + 0.5));

/* ---------- the writing, set in KaTeX's own fonts ---------- */
const V = s => ({ f: 'italic 1em KaTeX_Math', s }), N = s => ({ f: '1em KaTeX_Main', s }), UP = s => ({ f: 'italic 1em KaTeX_Math', s, up: 1 }), UPN = s => ({ f: '1em KaTeX_Main', s, up: 1 });
const FR = (a, b) => ({ frac: [a, b] }), INT = { f: '1em KaTeX_Size2', s: '∫', big: 1 };
const WRONG = [FR([V('d')], [V('dx')]), N(' sin('), V('x'), UPN('2'), N(') = cos('), V('x'), UPN('2'), N(')')];
const NOTES = [
  [INT, V('x e'), UP('x'), V(' dx'), N(' = '), V('x e'), UP('x'), N(' − '), V('e'), UP('x'), N(' + '), V('C')],
  [N('('), V('fg'), N(')′ = '), V('f'), N('′'), V('g'), N(' + '), V('fg'), N('′')],
  [FR([V('d')], [V('dx')]), N(' ln '), V('x'), N(' = '), FR([N('1')], [V('x')])],
  [N('sin'), UPN('2'), V(' x'), N(' + cos'), UPN('2'), V(' x'), N(' = 1')],
];
function run(g, items, x, y, em, draw) {
  for (const it of items) {
    if (it.frac) {
      const e = em * 0.7, wa = run(g, it.frac[0], 0, 0, e), wb = run(g, it.frac[1], 0, 0, e), w = Math.max(wa, wb);
      if (draw) { run(g, it.frac[0], x + (w - wa) / 2, y - em * 0.5, e, 1); run(g, it.frac[1], x + (w - wb) / 2, y + em * 0.42, e, 1); g.fillRect(x, y - em * 0.29, w, em * 0.05); }
      x += w + em * 0.08; continue;
    }
    const e = it.up ? em * 0.68 : em;
    g.font = it.f.replace('1em', e + 'px');
    if (draw) g.fillText(it.s, x, it.up ? y - em * 0.4 : it.big ? y - em * 0.02 : y);
    x += g.measureText(it.s).width + (it.up ? em * 0.05 : 0);
  }
  return x;
}
function writing(H) {
  const c = document.createElement('canvas'); c.width = H * ASPECT; c.height = H;
  const g = c.getContext('2d'), em = H * 0.44, y = H * 0.6, W = c.width;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff';
  const ww = run(g, WRONG, 0, 0, em), x0 = W / 2 - ww - em * 0.35; // the gap after cos(x²) sits at the centre
  run(g, WRONG, x0, y, em, 1);
  const right = NOTES.slice(0, 2), left = NOTES.slice(2);
  const place = (list, a, b) => {
    const ws = list.map(l => run(g, l, 0, 0, em)), gap = (b - a - ws.reduce((p, q) => p + q, 0)) / list.length;
    let x = a + gap / 2; list.forEach((l, i) => { run(g, l, x, y, em, 1); x += ws[i] + gap; });
  };
  place(right, W / 2 + em * 2.4, W); place(left, 0, x0 - em * 0.6);
  return c;
}

export class Ribbon {
  constructor(canvas, small) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.75)); r.setClearColor(INK);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(INK, 8, 17);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
    this.group = new THREE.Group(); this.scene.add(this.group);
    this.build(small ? 2200 : 3600);
    this.materials(small);
    this.resize();
  }
  build(n) {
    // Find a landing spot: a gentle stretch with a clear way in from outside.
    const M = 900, pts = Array.from({ length: M }, (_, i) => knot(i / M * TAU));
    let best = -1e9, t0 = 0, look = null;
    for (let i = 0; i < M; i += 3) {
      const c = pts[i], a = pts[(i + M - 6) % M], b = pts[(i + 6) % M], T = b.clone().sub(a), h = T.length() / 2; T.normalize();
      const k = a.clone().add(b).addScaledVector(c, -2).length() / (h * h);
      const n0 = c.clone().addScaledVector(T, -c.dot(T)).normalize();
      for (let r = -2; r <= 2; r++) {
        const nn = n0.clone().applyAxisAngle(T, r * 0.3); let clear = 9;
        for (let j = 0; j < M; j += 2) {
          if (Math.min((j - i + M) % M, (i - j + M) % M) < 24) continue;
          const d = pts[j].clone().sub(c), al = d.dot(nn); if (al > -0.1) clear = Math.min(clear, d.addScaledVector(nn, -al).length() / (0.35 + al * 0.35));
        }
        const score = Math.min(clear, 1.6) * 3 - k; if (score > best) { best = score; t0 = i / M * TAU; look = nn; }
      }
    }
    // Ease that stretch, so a whole line of working can be read on it. It keeps a slight curve.
    const C0 = knot(t0), T0 = knot(t0 + 1e-4).sub(knot(t0 - 1e-4)), speed = T0.length() / 2e-4; T0.normalize();
    const curve = this.curve = t => {
      const p = knot(t), d = t - t0, x = d * speed / 3.4; if (Math.abs(x) >= 1) return p;
      return p.lerp(C0.clone().addScaledVector(T0, d * speed), 0.9 * (1 - x * x) ** 2);
    };
    this.t0 = t0; this.speed = curve(t0 + 1e-4).distanceTo(curve(t0 - 1e-4)) / 2e-4;
    const P = [], T = [], Nn = [], S = [0];
    for (let i = 0; i <= n; i++) { const t = t0 - Math.PI + i / n * TAU; P.push(curve(t)); T.push(curve(t + 1e-4).sub(curve(t - 1e-4)).normalize()); if (i) S.push(S[i - 1] + P[i].distanceTo(P[i - 1])); }
    const mid = n / 2, len = S[n], q = new THREE.Quaternion(), out = look;
    // Carry one normal along the strip without twist, then add slow twists.
    Nn[mid] = out.clone().addScaledVector(T[mid], -out.dot(T[mid])).normalize();
    for (const dir of [1, -1]) for (let i = mid + dir; i >= 0 && i <= n; i += dir) Nn[i] = Nn[i - dir].clone().applyQuaternion(q.setFromUnitVectors(T[i - dir], T[i])).normalize();
    const a = Nn[0], b = Nn[n], miss = Math.atan2(new THREE.Vector3().crossVectors(b, a).dot(T[0]), a.dot(b));
    const pos = [], nor = [], uv = [], v = new THREE.Vector3(), nn = new THREE.Vector3(), rep = WIDTH * ASPECT;
    const reps = Math.max(1, Math.round(len / rep)), K = 4;
    for (let i = 0; i <= n; i++) {
      const s = (S[i] - S[mid]) / len, f = Math.min(1, Math.max(0, (Math.abs(s) * len - 1.9) / 3)), ease = f * f * (3 - 2 * f);
      const tw = miss * s + ease * (0.8 * Math.sin(s * TAU * 5) + TAU * 3 * s);
      nn.copy(Nn[i]).applyAxisAngle(T[i], tw); v.crossVectors(nn, T[i]).normalize();
      for (let k = 0; k <= K; k++) { const w = k / K; pos.push(...P[i].clone().addScaledVector(v, (w - STRIPE) * WIDTH).toArray()); nor.push(nn.x, nn.y, nn.z); uv.push(0.5 + (S[i] - S[mid]) / len * reps, w); }
    }
    this.normal = Nn[mid].clone(); this.tangent = T[mid].clone(); this.up = new THREE.Vector3().crossVectors(this.normal, this.tangent).normalize(); this.focus = P[mid].clone();
    // Index from the middle outwards: growing the draw range writes the strip out both ways.
    const idx = [], quad = i => { for (let k = 0; k < K; k++) { const c = i * (K + 1) + k, d = c + K + 1; idx.push(c, d, c + 1, c + 1, d, d + 1); } };
    for (let j = 0; j < mid; j++) { quad(mid + j); quad(mid - 1 - j); }
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    this.count = idx.length;
  }
  materials(small) {
    this.uni = { uIn: { value: 0 }, uText: { value: 1 }, uPx: { value: 2 }, uInk: { value: new THREE.Color(INK) }, uPaper: { value: new THREE.Color(PAPER) }, uLime: { value: new THREE.Color(LIME) } };
    this.tex = new THREE.CanvasTexture(writing(small ? 186 : 372));
    this.tex.wrapS = THREE.RepeatWrapping; this.tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const front = new THREE.MeshStandardMaterial({ map: this.tex, roughness: 0.82, side: THREE.FrontSide });
    front.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uni);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uIn,uText,uPx;uniform vec3 uInk,uPaper,uLime;float gT,gS;')
        .replace('#include <map_fragment>', `gT=texture2D(map,vMapUv).r*uText;
          float dv=abs(vMapUv.y-${STRIPE.toFixed(2)}),aa=fwidth(vMapUv.y),hw=min(.032,uPx*aa);
          gS=1.-smoothstep(hw-aa*.5,hw+aa*.5,dv);
          diffuseColor.rgb=mix(mix(uPaper,uInk,gT),uLime,gS);`)
        .replace('#include <opaque_fragment>', `outgoingLight=mix(outgoingLight,mix(mix(uInk,uPaper,gT),uLime,gS),uIn);
          #include <opaque_fragment>`);
    };
    const back = new THREE.MeshStandardMaterial({ color: LIME, roughness: 0.55, side: THREE.BackSide });
    for (const m of [front, back]) { m.shadowSide = THREE.DoubleSide; const o = new THREE.Mesh(this.geo, m); o.receiveShadow = true; o.castShadow = m === front; o.frustumCulled = false; this.group.add(o); }
    this.scene.add(new THREE.HemisphereLight(0xf2f4ff, 0x5a6ad0, 2));
    const key = new THREE.DirectionalLight(0xfff3dc, 2.7); key.position.set(-4, 7, 7); key.castShadow = true;
    key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.normalBias = 0.03; key.shadow.bias = -0.0006; key.shadow.radius = 3;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
    this.scene.add(key);
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
  }
  // Slow device: fewer pixels first, then a frozen, smaller shadow.
  easeOff() {
    this.level = (this.level || 0) + 1;
    if (this.level === 1) this.renderer.setPixelRatio(1);
    else if (this.level === 2) { this.renderer.shadowMap.autoUpdate = false; this.renderer.setPixelRatio(0.75); }
    this.w = 0; this.resize();
  }
  // z: 0 = whole tangle, 1 = on the line. Returns the zoom factor and the bend still visible.
  frame({ z, spin, tilt, x, y, write, portrait }) {
    const D0 = portrait ? 20 : 12.5, D1 = 0.03, dist = D0 * (D1 / D0) ** z, cam = this.camera;
    const e = k => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
    const c = e(z / (portrait ? 0.22 : 0.27)); // swing round to face the step, then go straight in
    this.group.rotation.set(tilt * (1 - c), spin * (1 - c), 0);
    const target = this.focus.clone().multiplyScalar(c).addScaledVector(this.tangent, -(portrait ? 0.42 : 0.62) * c * (1 - e((z - 0.34) / 0.2)));
    const from = new THREE.Vector3(0, 0.12, 1).normalize().lerp(this.normal, c).normalize();
    cam.position.copy(target).addScaledVector(from, dist);
    cam.up.set(0, 1, 0).lerp(this.up, c).normalize(); cam.lookAt(target);
    cam.near = dist * 0.08; cam.far = dist + 30;
    this.scene.fog.near = dist + 0.2; this.scene.fog.far = dist + (portrait ? 7 : 6.5);
    cam.setViewOffset(this.w, this.h, -x * this.w, -y * this.h, this.w, this.h);
    this.uni.uIn.value = e((z - 0.44) / 0.14); this.uni.uText.value = 1 - e((z - 0.6) / 0.2);
    this.uni.uPx.value = 2 * this.renderer.getPixelRatio();
    this.geo.setDrawRange(0, Math.floor(this.count * write / 24) * 24);
    cam.updateProjectionMatrix(); this.renderer.render(this.scene, cam);
    const half = Math.min(12, dist * Math.tan(cam.fov * Math.PI / 360) * 1.8);
    let bend = 0; const p = new THREE.Vector3(), sp = this.speed;
    for (let k = -10; k <= 10; k++) { p.copy(this.curve(this.t0 + k / 10 * half / sp)).sub(this.focus); bend = Math.max(bend, p.addScaledVector(this.tangent, -p.dot(this.tangent)).length() / half); }
    return { zoom: D0 / dist, bend };
  }
}
