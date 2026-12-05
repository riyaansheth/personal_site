// riyaansheth.tech — one lap. The page scroll drives a Mercedes around a night circuit; each chapter is a stretch of
// the lap with its own camera. Built with three.js; bundled by build.sh into assets/f1/app.js.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const CHAPTERS = 7;
const NAMES = ['Lights out', 'Driver profile', 'The work', 'Telemetry', 'The season', 'Garage builds', 'Pit radio'];
const TEAL = new THREE.Color('#00d7c4');
const RED = new THREE.Color('#ff2a2a');
const mobile = matchMedia('(max-width: 820px)').matches || /Mobi|Android/i.test(navigator.userAgent);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);

// ---------------------------------------------------------------- renderer, scene
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#040506');
scene.fog = new THREE.FogExp2('#05070a', 0.012);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 900);
camera.position.set(6, 2, 10);

scene.add(new THREE.HemisphereLight('#7f9bb0', '#0a0806', 0.35));
const key = new THREE.DirectionalLight('#dfe8ff', 0.9);
key.position.set(-30, 40, 20);
scene.add(key);
const rimTeal = new THREE.PointLight(TEAL, 14, 14, 2);
const rimRed = new THREE.PointLight(RED, 9, 12, 2);
const top = new THREE.SpotLight('#ffffff', 22, 30, 0.32, 0.8, 2);
scene.add(rimTeal, rimRed, top, top.target);

// ---------------------------------------------------------------- the circuit
// A closed loop through the night: long straights for the calm chapters, bends between them.
const pts = [
  [0, 0], [60, -10], [120, 0], [170, 30], [190, 90], [160, 140], [100, 150], [60, 190], [70, 250], [130, 270],
  [190, 250], [240, 270], [250, 330], [200, 370], [120, 370], [40, 360], [-30, 330], [-70, 270], [-60, 200],
  [-100, 140], [-90, 70], [-50, 20],
].map(([x, z]) => new THREE.Vector3(x - 80, 0, z - 180));
const path = new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
const LEN = path.getLength();
const SAMPLES = 1600;
const frames = path.computeFrenetFrames(SAMPLES, true);

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

// Ribbon along the curve: asphalt, kerbs, lines. `off` = sideways offset, `w` = width.
function ribbon(off, w, mat, y = 0, uScale = 1) {
  const pos = [], uv = [], idx = [];
  const up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i <= SAMPLES; i++) {
    const u = i / SAMPLES;
    path.getPointAt(u % 1, p); path.getTangentAt(u % 1, t);
    side.crossVectors(t, up).normalize();
    const a = p.clone().addScaledVector(side, off - w / 2), b = p.clone().addScaledVector(side, off + w / 2);
    pos.push(a.x, y, a.z, b.x, y, b.z);
    uv.push(0, u * LEN / uScale, 1, u * LEN / uScale);
    if (i < SAMPLES) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  scene.add(m);
  return m;
}

const asphalt = canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = '#16181b'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) { const v = 18 + Math.random() * 26; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(w * 0.36, 0, w * 0.28, h);          // the rubbered racing line
}, true);
asphalt.repeat.set(1, 1);
ribbon(0, 13, new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.55, metalness: 0.1, envMapIntensity: 0.6 }), 0, 13);
const kerbTex = canvasTex(64, 128, (x, w, h) => { x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, w, h); x.fillStyle = '#d4141c'; x.fillRect(0, 0, w, h / 2); }, true);
const kerbMat = new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.5 });
ribbon(-7.1, 1.2, kerbMat, 0.02, 2.4);
ribbon(7.1, 1.2, kerbMat, 0.02, 2.4);
const lineMat = new THREE.MeshBasicMaterial({ color: '#cfd5da' });
ribbon(-6.2, 0.18, lineMat, 0.015);
ribbon(6.2, 0.18, lineMat, 0.015);

// The ground: dark, with a faint grid that fades into the fog.
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.ShaderMaterial({
  fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTeal: { value: TEAL } }]),
  vertexShader: `varying vec3 vW;
#include <fog_pars_vertex>
    void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
    }`,
  fragmentShader: `varying vec3 vW; uniform vec3 uTeal;
#include <fog_pars_fragment>
    float grid(vec2 p, float s){ vec2 g = abs(fract(p/s - .5) - .5) / fwidth(p/s); return 1. - min(min(g.x,g.y),1.); }
    void main(){ float g = grid(vW.xz, 8.) * .5 + grid(vW.xz, 40.) * .8;
      vec3 c = vec3(.012,.014,.017) + uTeal * g * .05; gl_FragColor = vec4(c,1.);
#include <fog_fragment>
    }`,
}));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03;
scene.add(ground);

// The racing line: a glowing thread laid around the whole lap, brightest just ahead of the car.
const thread = new THREE.Mesh(new THREE.TubeGeometry(path, 2400, 0.05, 6, true), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uCar: { value: 0 }, uTime: { value: 0 }, uA: { value: TEAL }, uB: { value: RED } },
  vertexShader: `varying float vU; void main(){ vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(0., .06, 0.), 1.); }`,
  fragmentShader: `varying float vU; uniform float uCar, uTime; uniform vec3 uA, uB;
    void main(){ float d = vU - uCar; d = d - floor(d + .5);           // -0.5..0.5 around the car
      float ahead = smoothstep(.0, .002, d) * exp(-d * 9.);           // laid out in front
      float behind = (1. - smoothstep(-.002, .0, d)) * exp(d * 60.); // a short tail behind
      float pulse = .55 + .45 * sin(vU * 900. - uTime * 6.);
      float a = .06 + ahead * (.35 + .45 * pulse) + behind * .5;
      gl_FragColor = vec4(mix(uB, uA, step(0., d)) * a, a); }`,
}));
scene.add(thread);

// Dust and sparks in the air.
const dustN = mobile ? 1200 : 3000;
const dustPos = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) { const u = Math.random(); const p = path.getPointAt(u); dustPos[i * 3] = p.x + (Math.random() - .5) * 90; dustPos[i * 3 + 1] = Math.random() * 26; dustPos[i * 3 + 2] = p.z + (Math.random() - .5) * 90; }
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dot = canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.22, map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#9fd9d3', opacity: 0.55 }));
scene.add(dust);

// ---------------------------------------------------------------- set dressing per chapter
// Where on the lap each chapter sits: its middle is where the car slows and the camera settles.
const chapterAt = (i) => (i + 0.5) / CHAPTERS * 0.94 + 0.01;
const frameAt = (u) => {
  const p = path.getPointAt(((u % 1) + 1) % 1), t = path.getTangentAt(((u % 1) + 1) % 1);
  const side = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 1, 0)).normalize();
  return { p, t, side };
};
function label(text, sub, w = 1024, h = 512, accent = '#00d7c4') {
  return canvasTex(w, h, (x) => {
    x.fillStyle = 'rgba(6,8,10,.92)'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.14)'; x.lineWidth = 3; x.strokeRect(6, 6, w - 12, h - 12);
    x.fillStyle = accent; x.fillRect(6, 6, 14, h - 12);
    x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '600 34px Manrope, sans-serif'; x.fillText(sub.toUpperCase(), 64, 92);
    x.fillStyle = '#f2f4f5'; x.font = '400 92px Manrope, sans-serif';
    const words = text.split(' '); let line = '', y = 230;
    for (const wd of words) { if (x.measureText(line + wd).width > w - 120) { x.fillText(line, 64, y); line = ''; y += 104; } line += wd + ' '; }
    x.fillText(line, 64, y);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(0,215,196,${.15 + Math.random() * .5})`; const bh = 10 + Math.random() * 70; x.fillRect(64 + i * 22, h - 40 - bh, 12, bh); }
  });
}
function board(u, sideOff, text, sub, accent, height = 7, scale = 1) {
  const { p, t, side } = frameAt(u);
  const tex = label(text, sub, 1024, 512, accent);
  const g = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(10 * scale, 5 * scale), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, side: THREE.DoubleSide }));
  panel.position.y = height;
  const legM = new THREE.MeshStandardMaterial({ color: '#202428', roughness: .4, metalness: .8 });
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.25, height - 2.5 * scale, .25), legM); leg.position.set(s * 4.2 * scale, (height - 2.5 * scale) / 2, -.1); g.add(leg); }
  g.add(panel);
  g.position.copy(p).addScaledVector(side, sideOff);
  g.lookAt(p.clone().addScaledVector(t, -14).addScaledVector(side, sideOff * .2).setY(height));
  scene.add(g);
  return g;
}
// The start: a gantry of five red lights over the grid.
const lightsOn = [];
{
  const { p, t, side } = frameAt(0.012);
  const g = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, .6), new THREE.MeshStandardMaterial({ color: '#111315', roughness: .5, metalness: .7 }));
  beam.position.y = 7.5; g.add(beam);
  for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(.5, 7.5, .5), beam.material); post.position.set(s * 8.8, 3.75, 0); g.add(post); }
  for (let i = 0; i < 5; i++) {
    const l = new THREE.Mesh(new THREE.CircleGeometry(.36, 24), new THREE.MeshBasicMaterial({ color: '#2a0303', toneMapped: false }));
    l.position.set(-3 + i * 1.5, 7.5, .31); g.add(l); lightsOn.push(l);
  }
  g.position.copy(p).addScaledVector(t, -16);
  g.lookAt(g.position.clone().addScaledVector(t, 10));
  g.rotateY(Math.PI);
  scene.add(g);
}
// 02 The work: three timing boards. 03 Telemetry: sector arches in sector colours. 04 The season: position boards.
board(chapterAt(2) - 0.012, 11, 'AI Lead Generation Platform', 'Project 01 · Laravel · Claude API', '#00d7c4');
board(chapterAt(2) + 0.004, -11, 'Larry', 'Project 02 · AI business consultant', '#c3c9cf');
board(chapterAt(2) + 0.02, 11, 'Postify', 'Project 03 · Live at DIZRUPT', '#00d7c4');
const arches = [];
['#a24dff', '#19c75a', '#f4d300'].forEach((c, k) => {
  const { p, t } = frameAt(chapterAt(3) - 0.014 + k * 0.012);
  const arch = new THREE.Mesh(new THREE.PlaneGeometry(14, .5), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: .85 }));
  arch.rotation.x = -Math.PI / 2; arch.rotation.z = Math.atan2(t.x, t.z) + Math.PI / 2;
  arch.position.copy(p).setY(.04); scene.add(arch); arches.push(arch);
});
board(chapterAt(4) - 0.012, -11, 'DIZRUPT', 'P1 · AI & Automation · 2026', '#00d7c4');
board(chapterAt(4) + 0.002, 11, 'Atlas SkillTech', 'P2 · Robotics instructor · 2025', '#c3c9cf');
board(chapterAt(4) + 0.016, -11, 'Farz AI · VIDVATTA', 'P3–P4 · Cloud · SEO · 2024', '#c3c9cf');
board(chapterAt(5) - 0.006, 12, 'Garage builds', 'Onboard Intelligence · AI Job Agent · Grade Book', '#ff2a2a');
// The finish: a chequered line and the pit wall's lamp.
{
  const { p, t, side } = frameAt(chapterAt(6) + 0.01);
  const cheq = canvasTex(256, 32, (x, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#eee'; x.fillRect(i * 16, j * 16, 16, 16); } });
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(13, 1.6), new THREE.MeshStandardMaterial({ map: cheq, roughness: .6 }));
  fin.rotation.x = -Math.PI / 2; fin.position.copy(p).setY(.03);
  fin.rotation.z = -Math.atan2(t.x, t.z) + Math.PI / 2;
  scene.add(fin);
}
// Floodlights along the lap: tall posts with a soft beam.
for (let k = 0; k < 26; k++) {
  const u = k / 26 + .013, s = k % 2 ? 16 : -16;
  const { p, side } = frameAt(u);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.14, .2, 18, 6), new THREE.MeshStandardMaterial({ color: '#1a1d20', metalness: .8, roughness: .4 }));
  pole.position.copy(p).addScaledVector(side, s).setY(9); scene.add(pole);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.4, .5, .5), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  lamp.position.copy(pole.position).setY(18.2); scene.add(lamp);
}

// ---------------------------------------------------------------- the car
const car = new THREE.Group();
scene.add(car);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.4), new THREE.MeshBasicMaterial({
  map: canvasTex(128, 256, (x) => { const g = x.createRadialGradient(64, 128, 10, 64, 128, 120); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 256); }),
  transparent: true, depthWrite: false,
}));
shadow.rotation.x = -Math.PI / 2; shadow.position.y = .02;
car.add(shadow);
const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 9), new THREE.MeshBasicMaterial({ map: dot, color: TEAL, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false }));
glow.rotation.x = -Math.PI / 2; glow.position.y = .03;
car.add(glow);

let carReady = false;
const wheels = [];
const gate = { pct: 0, loaded: false };
new GLTFLoader().load('assets/3d/w13.glb', (gltf) => {
  const m = gltf.scene;
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const s = 5.6 / Math.max(size.x, size.z);
  m.scale.setScalar(s);
  m.position.set(-mid.x * s, -box.min.y * s, -mid.z * s);
  if (size.x > size.z) m.rotation.y = Math.PI / 2;      // long side along z
  m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 1.1; } } });
  car.add(m);
  // Wheels: tyre, rim, hub and nuts of each corner turn together about the axle (inner uprights stay still).
  car.updateMatrixWorld(true);
  const inv = car.matrixWorld.clone().invert(), groups = {};
  const wheelParts = [];
  m.traverse((o) => {
    const n = `${o.name} ${o.parent ? o.parent.name : ''}`;
    if (o.isMesh && /Tyre|Rim|WheelNut|WheelHub/.test(n) && !/Inner/.test(n)) wheelParts.push(o);
  });
  // Some parts are one mesh for several wheels: cut them into one piece per corner (by each triangle's middle).
  const corner = (v) => (v.x > 0 ? 'R' : 'L') + (v.z > 0 ? 'B' : 'F');
  const pieces = [];
  for (const o of wheelParts) {
    const toCar = inv.clone().multiply(o.matrixWorld);
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
    const pos = g.attributes.position, tris = {}, v = new THREE.Vector3();
    for (let t = 0; t < pos.count; t += 3) {
      v.set(0, 0, 0);
      for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, t + k));
      v.multiplyScalar(1 / 3).applyMatrix4(toCar);
      (tris[corner(v)] ||= []).push(t);
    }
    const keys = Object.keys(tris);
    if (keys.length === 1) { pieces.push({ o, k: keys[0] }); continue; }
    for (const k of keys) {
      const sub = new THREE.BufferGeometry();
      for (const [name, attr] of Object.entries(g.attributes)) {
        const arr = new attr.array.constructor(tris[k].length * 3 * attr.itemSize);
        tris[k].forEach((t, i) => { for (let j = 0; j < 3 * attr.itemSize; j++) arr[i * 3 * attr.itemSize + j] = attr.array[t * attr.itemSize + j]; });
        sub.setAttribute(name, new THREE.BufferAttribute(arr, attr.itemSize, attr.normalized));
      }
      const piece = new THREE.Mesh(sub, o.material);
      piece.position.copy(o.position); piece.quaternion.copy(o.quaternion); piece.scale.copy(o.scale);
      piece.frustumCulled = false;
      o.parent.add(piece);
      pieces.push({ o: piece, k });
    }
    o.parent.remove(o);
  }
  car.updateMatrixWorld(true);
  for (const { o, k } of pieces) (groups[k] ||= []).push({ o, b: new THREE.Box3().setFromObject(o).applyMatrix4(inv) });
  for (const parts of Object.values(groups)) {
    const box = new THREE.Box3(); parts.forEach(({ b }) => box.union(b));
    const pivot = new THREE.Object3D(); box.getCenter(pivot.position); car.add(pivot); car.updateMatrixWorld(true);
    parts.forEach(({ o }) => pivot.attach(o));
    wheels.push({ pivot, r: Math.max(.2, box.getSize(new THREE.Vector3()).y / 2) });
  }
  carReady = true; gate.loaded = true; gate.pct = 100;
}, (e) => { if (e.total) gate.pct = Math.min(99, Math.round(e.loaded / e.total * 100)); }, () => { gate.loaded = true; gate.pct = 100; });

// ---------------------------------------------------------------- post: bloom, then lens (aberration, vignette)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), mobile ? .45 : .55, .5, .9);
composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uAb: { value: .0016 }, uTime: { value: 0 }, uSpeed: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAb, uTime, uSpeed; varying vec2 vUv;
    void main(){ vec2 c = vUv - .5; float r = dot(c,c); vec2 off = c * (uAb + uSpeed * .006) * (1. + r * 4.);
      vec4 col = vec4(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b, 1.);
      // speed: a radial streak toward the edges
      vec3 acc = vec3(0.); for (int i = 1; i <= 6; i++) acc += texture2D(tDiffuse, vUv - c * float(i) * .006 * uSpeed).rgb;
      col.rgb = mix(col.rgb, acc / 6., clamp(uSpeed * r * 3., 0., .8));
      col.rgb *= 1. - r * .9;
      gl_FragColor = col; }`,
});
composer.addPass(lens);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- scroll → lap
const trackEl = $('#track');
let target = 0, prog = 0, vel = 0;
const maxScroll = () => Math.max(1, trackEl.offsetHeight - innerHeight);
addEventListener('scroll', () => { target = Math.min(1, Math.max(0, scrollY / maxScroll())); }, { passive: true });
// Jump to a chapter: our own glide (the browser's smooth scroll overshoots on a page this long).
let glide = 0;
function go(i) {
  const to = maxScroll() * (i === 0 ? 0 : (i + 0.5) / CHAPTERS), from = scrollY, t0 = performance.now(), dur = reduced ? 0 : Math.min(1800, 500 + Math.abs(to - from) * 0.08);
  const id = ++glide;
  const step = (now) => {
    if (id !== glide) return;
    const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    scrollTo(0, from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
addEventListener('wheel', () => { glide++; }, { passive: true });
addEventListener('touchstart', () => { glide++; }, { passive: true });
document.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); go(+a.dataset.go); }));

// Car distance along the lap: quick between chapters, slow through the middle of each so the words can be read.
function lapAt(p) {
  const x = p * CHAPTERS, i = Math.min(CHAPTERS - 1, Math.floor(x)), f = x - i;
  const eased = f + 0.62 * Math.sin(2 * Math.PI * f) / (2 * Math.PI);
  return (i + eased) / CHAPTERS * 0.94 + 0.01;
}
// Camera per chapter, in the car's own frame: x right, y up, z behind. [eye, look]
const RIGS = [
  [[3.4, .85, -6.2], [0, .55, .4], 30],       // 00 front three-quarter, low
  [[10.5, 1.7, 1.2], [0, .6, .2], 30],        // 01 alongside
  [[0, 3.2, 9.5], [0, .9, -7], 38],           // 02 chase, boards passing
  [[0, 17, 3], [0, 0, -3], 40],               // 03 from above, sector arches
  [[-4.2, .9, 8.4], [0, .55, -2], 34],        // 04 low behind the rear wheel
  [[-.6, .7, -9.5], [0, .62, 0], 28],         // 05 head-on
  [[9, 4.6, -9], [0, .4, 0], 34],             // 06 pulling away, wide
];
const ease = (x) => x * x * (3 - 2 * x);
function rigAt(p) {
  const x = p * CHAPTERS - 0.5;
  const i = Math.max(0, Math.min(CHAPTERS - 1, Math.floor(x))), j = Math.min(CHAPTERS - 1, i + 1);
  const f = x < 0 ? 0 : ease(Math.min(1, Math.max(0, (x - i - .3) / .4)));
  const a = RIGS[i], b = RIGS[j];
  const lerp3 = (u, v) => new THREE.Vector3(u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, u[2] + (v[2] - u[2]) * f);
  return { eye: lerp3(a[0], b[0]), look: lerp3(a[1], b[1]), fov: a[2] + (b[2] - a[2]) * f };
}

// ---------------------------------------------------------------- HUD
const chEls = [...document.querySelectorAll('.ch')];
const navEls = [...document.querySelectorAll('.index a')];
let shown = -1;
function hud(p, speed) {
  const i = Math.max(0, Math.min(CHAPTERS - 1, Math.floor(p * CHAPTERS + 0.08)));
  if (i !== shown) {
    shown = i;
    chEls.forEach((el, k) => el.classList.toggle('on', k === i));
    navEls.forEach((el, k) => el.classList.toggle('on', k + 1 === i));
    $('#ch-now').textContent = String(i).padStart(2, '0');
    $('#rail-tag').textContent = `${String(i).padStart(2, '0')} ${NAMES[i]}`;
  }
  $('#rail-fill').style.height = `${p * 100}%`;
  $('#rail-tag').style.top = `${p * 100}%`;
  const kmh = Math.round(speed);
  $('#kmh').textContent = kmh;
  const gear = kmh < 4 ? 'N' : Math.min(8, 1 + Math.floor(kmh / 42));
  $('#gear').textContent = gear;
  const band = gear === 'N' ? 0 : ((kmh % 42) / 42) * .7 + .3;
  $('#rpm').style.width = `${band * 100}%`;
}

// ---------------------------------------------------------------- engine sound
// A real Formula 1 Mercedes: the Brawn-Mercedes BGP 001 V8 pulling away at Goodwood (recording by Edvvc, Wikimedia
// Commons, CC BY-SA 3.0; the same file OverdriveGP keeps in sounds/sources). Two loops cut from it, idle and full throttle,
// played at their own speed and blended by how fast you scroll. Only a touch of pitch, so it stays the real engine.
let audio = null;
async function engine(on) {
  if (on && !audio) {
    const ctx = new AudioContext();
    const out = ctx.createGain(); out.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4; comp.attack.value = .01; comp.release.value = .25;
    comp.connect(out); out.connect(ctx.destination);
    audio = { ctx, out, on: true, drive: 0 };
    const load = async (f) => ctx.decodeAudioData(await (await fetch(f)).arrayBuffer());
    const [idle, full] = await Promise.all([load('assets/audio/merc-idle.wav'), load('assets/audio/merc-full.wav')]);
    const loop = (buf) => { const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; const g = ctx.createGain(); g.gain.value = 0; src.connect(g).connect(comp); src.start(); return { src, g }; };
    audio.idle = loop(idle); audio.full = loop(full);
  }
  if (!audio) return;
  audio.on = on;
  if (on) audio.ctx.resume();
}
function engineTick(speed, dt) {
  if (!audio || !audio.idle) return;
  const t = audio.ctx.currentTime;
  // how hard the engine is working: rises quickly when you scroll, falls back slowly like a lift off the throttle
  const want = Math.min(1, speed / 160);
  audio.drive += (want - audio.drive) * Math.min(1, dt * (want > audio.drive ? 5 : 1.6));
  const d = audio.drive;
  audio.idle.g.gain.setTargetAtTime(audio.on ? .55 * Math.cos(d * Math.PI / 2) : 0, t, .08);
  audio.full.g.gain.setTargetAtTime(audio.on ? .9 * Math.sin(d * Math.PI / 2) : 0, t, .08);
  audio.full.src.playbackRate.setTargetAtTime(.94 + d * .12, t, .1);
  audio.out.gain.setTargetAtTime(audio.on ? .8 : 0, t, .25);
}
const soundBtn = $('#sound');
function setSound(on) {
  engine(on);
  soundBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  soundBtn.querySelector('em').textContent = on ? 'on' : 'off';
}
soundBtn.addEventListener('click', () => setSound(soundBtn.getAttribute('aria-pressed') !== 'true'));

// ---------------------------------------------------------------- gate: lights fill as the car loads, then go out
const gateEl = $('#gate'), bulbs = [...document.querySelectorAll('.lights span')];
let gateShown = 0, lightsOut = false, entered = false, outAt = 0;
function gateTick(now) {
  gateShown += (gate.pct - gateShown) * 0.08;
  const pctEl = $('#gate-pct'); if (pctEl) pctEl.textContent = Math.round(gateShown);
  bulbs.forEach((b, k) => b.classList.toggle('on', !lightsOut && gateShown >= (k + 1) * 19.5));
  if (gate.loaded && gateShown > 99 && !lightsOut) {
    if (!outAt) outAt = now + 700 + Math.random() * 900;           // the wait before lights out is never the same
    if (now > outAt) {
      lightsOut = true;
      $('#gate-status').textContent = 'Lights out';
      $('#gate-actions').hidden = false;
      $('#gate-actions button').focus({ preventScroll: true });
    }
  }
}
document.querySelectorAll('[data-enter]').forEach((b) => b.addEventListener('click', () => {
  entered = true;
  if (b.dataset.enter === 'sound') setSound(true);
  gateEl.classList.add('out');
  document.body.classList.remove('gated');
  if (location.hash) { const n = +location.hash.replace('#c', ''); if (n >= 0 && n < CHAPTERS) setTimeout(() => go(n), 600); }
}));

// ---------------------------------------------------------------- loop
let lastNow = performance.now();
const eye = new THREE.Vector3(), look = new THREE.Vector3(), camLook = new THREE.Vector3();
let lastLap = lapAt(0), smoothKmh = 0;
function frame() {
  const now = performance.now(), dt = Math.min((now - lastNow) / 1000, 0.05); lastNow = now;
  gateTick(now);
  // smooth scroll progress: the lap glides rather than jumps
  prog += (target - prog) * (reduced ? 1 : 1 - Math.pow(0.0009, dt));
  const u = lapAt(prog);
  const du = u - lastLap; lastLap = u;
  wheels.forEach((w) => { w.pivot.rotation.x -= du * LEN / w.r; });
  const ms = Math.abs(du) * LEN / Math.max(dt, 1e-3);           // metres per second along the lap
  smoothKmh += (Math.min(ms * 3.6 * 0.55, 330) - smoothKmh) * Math.min(1, dt * 4);
  // the car on the lap; idling on the grid it creeps forward a hair
  const idle = Math.sin(now * 0.0016) * 0.00004;
  const { p, t, side } = frameAt(u + idle);
  car.position.copy(p);
  car.lookAt(p.clone().sub(t));            // the model faces -z: look backwards along the tangent
  // lean into bends
  const ahead = path.getTangentAt(((u + 0.004) % 1 + 1) % 1);
  const turn = Math.atan2(t.x * ahead.z - t.z * ahead.x, t.x * ahead.x + t.z * ahead.z);
  car.rotateZ(THREE.MathUtils.clamp(turn * 4 * Math.min(smoothKmh / 200, 1), -.06, .06));
  // camera from the chapter's rig, in the car's frame
  const rig = rigAt(prog);
  const back = t.clone().multiplyScalar(-1);
  const toWorld = (v) => p.clone().addScaledVector(side, v.x).add(new THREE.Vector3(0, v.y, 0)).addScaledVector(back, v.z);
  eye.copy(toWorld(rig.eye)); look.copy(toWorld(rig.look));
  // pan sideways so the car sits to the right of the words (wide screens only)
  if (innerWidth > 820) {
    const dir = look.clone().sub(eye), dist = dir.length(); dir.normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const shift = dist * Math.tan(THREE.MathUtils.degToRad(rig.fov / 2)) * camera.aspect * 0.3;
    eye.addScaledVector(right, -shift); look.addScaledVector(right, -shift);
  }
  // a little drift so it never sits dead still
  eye.y += Math.sin(now * 0.00043) * .04;
  // The camera is locked to the car: it never trails behind, so the car stays in shot however fast the scroll.
  camera.position.copy(eye); camLook.copy(look);
  camera.lookAt(camLook);
  camera.fov = rig.fov + Math.min(smoothKmh / 300, 1) * 6; camera.updateProjectionMatrix();
  // lights that travel with the car
  rimTeal.position.copy(toWorld(new THREE.Vector3(-4, 2, -3)));
  rimRed.position.copy(toWorld(new THREE.Vector3(4, 1.5, 4)));
  top.position.copy(toWorld(new THREE.Vector3(0, 14, 1))); top.target.position.copy(p);
  // the start lights over the grid: lit while waiting, out once the lap begins
  const startLit = lightsOut ? 0 : Math.min(5, Math.floor(gateShown / 19.5));
  lightsOn.forEach((l, i) => l.material.color.set(i < startLit ? '#ff1e1e' : '#2a0303'));
  thread.material.uniforms.uCar.value = u;
  thread.material.uniforms.uTime.value = now / 1000;
  arches.forEach((a, i) => { a.material.opacity = .55 + .35 * Math.sin(now * .004 + i * 2); });
  dust.rotation.y = Math.sin(now * 0.00005) * 0.02;
  lens.uniforms.uSpeed.value = Math.min(smoothKmh / 300, 1) * .9;
  lens.uniforms.uTime.value = now / 1000;
  hud(prog, smoothKmh);
  engineTick(smoothKmh, dt);
  composer.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.resolution.set(innerWidth / 2, innerHeight / 2);
});
// keyboard: arrow keys step through chapters
addEventListener('keydown', (e) => {
  if (!entered || e.target.closest('a,button,input,textarea')) return;
  const i = Math.round(prog * CHAPTERS - 0.5);
  if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(Math.min(CHAPTERS - 1, i + 1)); }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(Math.max(0, i - 1)); }
});
window.__lap = { go, wheels, get prog() { return prog; } };       // used by the screenshot tests
