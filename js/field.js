import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const INK = 0x0b1238, PAPER = 0xf6f3ea, LIME = 0xc9f73a;

// A sheet drawn as parallel lines, with an ink surface underneath so near
// ridges hide the lines behind them. One line is drawn thick, in lime.
export class Sheet {
  constructor(canvas, nx, nz, limeRow) {
    Object.assign(this, { canvas, nx, nz, limeRow });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    this.renderer.setClearColor(INK);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.05, 60);
    this.pos = new Float32Array(nx * nz * 3);
    const uv = new Float32Array(nx * nz * 2), tri = [], seg = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      uv[k * 2] = i / (nx - 1); uv[k * 2 + 1] = j / (nz - 1);
      if (i < nx - 1) {
        if (j !== limeRow) seg.push(k, k + 1);
        if (j < nz - 1) tri.push(k, k + nx, k + 1, k + 1, k + nx, k + nx + 1);
      }
    }
    this.attr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    const uvA = new THREE.BufferAttribute(uv, 2);
    const mk = idx => { const g = new THREE.BufferGeometry(); g.setAttribute('position', this.attr); g.setAttribute('uv', uvA); g.setIndex(idx); return g; };
    const mesh = new THREE.Mesh(mk(tri), new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }));
    this.uni = { a: { value: 1 }, hx: { value: -9 }, c: { value: new THREE.Color(PAPER) }, l: { value: new THREE.Color(LIME) } };
    const lines = new THREE.LineSegments(mk(seg), new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 u;varying float x;void main(){u=uv;x=position.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform float a,hx;uniform vec3 c,l;varying vec2 u;varying float x;
        void main(){float e=smoothstep(0.,.14,u.x)*smoothstep(1.,.86,u.x)*smoothstep(0.,.3,u.y);
        float h=smoothstep(.62,.12,abs(x-hx));
        gl_FragColor=vec4(mix(c,l,h),a*e*mix(.5,.95,h));
        #include <colorspace_fragment>
        }`,
    }));
    this.limeGeo = new LineGeometry();
    this.limeBuf = new Float32Array(nx * 3);
    this.limeGeo.setPositions(this.limeBuf);
    this.limeMat = new LineMaterial({ color: LIME, linewidth: 4 });
    this.lime = new Line2(this.limeGeo, this.limeMat);
    for (const o of [mesh, lines, this.lime]) { o.frustumCulled = false; this.scene.add(o); }
    this.resize();
  }
  resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.limeMat.resolution.set(w, h);
  }
  fill(fn) { // fn(i, j, out) writes x, y, z
    const { pos, nx, nz } = this, o = [0, 0, 0];
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k += 3) { fn(i, j, o); pos[k] = o[0]; pos[k + 1] = o[1]; pos[k + 2] = o[2]; }
    this.attr.needsUpdate = true;
    const s = this.limeRow * nx * 3;
    // Line2 stores segment pairs: write them in place, no new GPU buffers per frame.
    const arr = this.limeGeo.attributes.instanceStart.data;
    for (let i = 0; i < nx - 1; i++) for (let c = 0; c < 6; c++) arr.array[i * 6 + c] = pos[s + i * 3 + c] + (c % 3 === 1 ? 0.004 : 0);
    arr.needsUpdate = true;
  }
  shift(x, y) { this.camera.setViewOffset(this.w, this.h, -x * this.w, -y * this.h, this.w, this.h); }
  render() { this.camera.updateProjectionMatrix(); this.renderer.render(this.scene, this.camera); }
}
