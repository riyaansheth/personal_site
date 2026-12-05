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
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CHAPTERS = 7;
// The work (2) and Garage builds (5) get more road and more scroll, so the projects are spread out.
const WEIGHT = [1, 1, 3.4, 1, 3, 3.4, 1];
const CUM = WEIGHT.reduce((a, w) => (a.push(a[a.length - 1] + w), a), [0]);
const NAMES = ['Lights out', 'Driver profile', 'The work', 'Telemetry', 'The season', 'Garage builds', 'Pit radio'];
const TEAL = new THREE.Color('#00d7c4');
const RED = new THREE.Color('#ff2a2a');
const mobile = matchMedia('(max-width: 820px)').matches || /Mobi|Android/i.test(navigator.userAgent);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
// Every visit starts at the start: the browser must not put the page back where it was before a reload.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
scrollTo(0, 0);
addEventListener('pageshow', () => scrollTo(0, 0));

// ---------------------------------------------------------------- renderer, scene
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85;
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
const top = new THREE.SpotLight('#ffffff', 9, 30, 0.3, 0.85, 2);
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
ribbon(0, 13, new THREE.MeshStandardMaterial({ map: asphalt, color: '#7d8287', roughness: 0.82, metalness: 0.05, envMapIntensity: 0.22 }), 0, 13);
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
const chapterAt = (i) => lapAt((i + 0.5) / CHAPTERS);
const frameAt = (u) => {
  const p = path.getPointAt(((u % 1) + 1) % 1), t = path.getTangentAt(((u % 1) + 1) % 1);
  const side = new THREE.Vector3().crossVectors(t, new THREE.Vector3(0, 1, 0)).normalize();
  return { p, t, side };
};
// Project boards: big LED billboards. Sharp canvas art, a neon frame in the project's colour that blooms, a light sweep
// and a live equaliser, and a pool of the same colour on the ground below.
function billboardArt(num, title, sub, tags, accent, desc = '') {
  const w = 2048, h = 1024;
  return canvasTex(w, h, (x) => {
    const bg = x.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#05080a'); bg.addColorStop(.55, '#0a1013'); bg.addColorStop(1, accent + '55');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w * .82, h * .2, 0, w * .82, h * .2, w * .6);
    glow.addColorStop(0, accent + '66'); glow.addColorStop(1, accent + '00');
    x.fillStyle = glow; x.fillRect(0, 0, w, h);
    // giant outlined number behind everything
    x.font = '800 720px Manrope, sans-serif'; x.textAlign = 'right'; x.lineWidth = 6; x.strokeStyle = accent + '55';
    x.strokeText(num, w - 40, h - 90); x.textAlign = 'left';
    // accent bar + kicker
    x.fillStyle = accent; x.fillRect(110, 120, 120, 14);
    x.font = '700 56px Manrope, sans-serif'; x.fillStyle = accent; x.fillText(sub.toUpperCase(), 260, 150);
    // the title, as big as it fits
    let size = desc ? 170 : 230; x.font = `800 ${size}px Manrope, sans-serif`;
    const lines = (t) => { const out = []; let line = ''; for (const wd of t.split(' ')) { const tryL = line ? line + ' ' + wd : wd; if (x.measureText(tryL).width > w - 260 && line) { out.push(line); line = wd; } else line = tryL; } out.push(line); return out; };
    let L = lines(title);
    while ((L.length > 2 || L.some((l) => x.measureText(l).width > w - 220)) && size > 110) { size -= 10; x.font = `800 ${size}px Manrope, sans-serif`; L = lines(title); }
    x.fillStyle = '#ffffff'; x.shadowColor = accent; x.shadowBlur = 40;
    L.forEach((l, k) => x.fillText(l, 106, 220 + size * (k + 1) * .98));
    x.shadowBlur = 0;
    let y = 220 + size * L.length * .98;
    if (desc) {                                   // the project's details, on the board itself
      x.font = '500 62px Manrope, sans-serif'; x.fillStyle = 'rgba(255,255,255,.9)';
      let line = ''; y += 100;
      for (const wd of desc.split(' ')) { const tryL = line ? line + ' ' + wd : wd; if (x.measureText(tryL).width > w - 240) { x.fillText(line, 110, y); line = wd; y += 78; } else line = tryL; }
      x.fillText(line, 110, y);
    }
    x.font = '700 50px Manrope, sans-serif'; x.fillStyle = accent;
    x.fillText(tags.toUpperCase(), 110, y + (desc ? 100 : 110));
    // LED dot mesh over the whole face
    x.fillStyle = 'rgba(0,0,0,.28)';
    for (let yy = 0; yy < h; yy += 8) x.fillRect(0, yy, w, 3);
  });
}
const boardMats = [];
const carPos = new THREE.Vector3();   // the car's world position, for the on-road screens
function board(u, sideOff, num, title, sub, tags, accent, opts = {}) {
  const { scale = 1.6, faceAhead = false, desc = '', legs = .36, onRoad = false } = opts;
  let { height = 8.5 } = opts;
  const { p, t, side } = frameAt(u);
  const W = 10 * scale, H = 5 * scale;
  if (onRoad) height = H / 2 + .02;   // standing on the tarmac
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: billboardArt(num, title, sub, tags, accent, desc) }, uTime: { value: 0 }, uAccent: { value: new THREE.Color(accent) }, uSeed: { value: Math.random() * 10 }, uCar: { value: carPos }, uRoad: { value: onRoad ? 1 : 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D map; uniform float uTime, uSeed, uRoad; uniform vec3 uAccent, uCar; varying vec2 vUv; varying vec3 vW;
      void main(){
        vec3 c = texture2D(map, vUv).rgb;
        float t = uTime + uSeed;
        // a bright sweep crossing the face every few seconds
        float sx = fract(t * .22) * 2.2 - .6;
        float band = smoothstep(.14, 0., abs(vUv.x - sx + (vUv.y - .5) * .35));
        c += band * (.22 + c * .9);
        // live equaliser along the bottom
        float col = floor(vUv.x * 48.), cx = fract(vUv.x * 48.);
        float lvl = .05 + .11 * (.5 + .5 * sin(t * (2.3 + mod(col * 1.7, 3.1)) + col * 1.3)) * (.6 + .4 * sin(col * .37 + t));
        float bar = step(cx, .62) * step(vUv.y, lvl) * step(.022, vUv.y);
        c = mix(c, mix(uAccent, vec3(1.), vUv.y * 3.), bar * .9);
        // gentle flicker, brighter than the night around it
        c *= 1.12 + .04 * sin(t * 31.) * sin(t * 7.);
        float a = 1.;
        if (uRoad > .5) {
          // a screen the car drives through: neon rim, see-through face,
          // a ring of light where the car breaks it, gone before it reaches the camera
          vec2 e = min(vUv, 1. - vUv) * vec2(16., 8.);
          float rim = 1. - smoothstep(0., .09, min(e.x, e.y));
          float d = distance(vW, uCar);
          float hit = smoothstep(1.6, 0., abs(d - 2.2)) * smoothstep(9., 2., d);
          c += uAccent * (rim * 2.6 + hit * 1.8);
          a = clamp(.8 + rim + hit, 0., 1.) * smoothstep(4.5, 13., distance(vW, cameraPosition));
        }
        gl_FragColor = vec4(c, a); }`,
    side: THREE.DoubleSide, toneMapped: false, transparent: onRoad, depthWrite: !onRoad,
  });
  boardMats.push(mat);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mat);
  panel.position.y = height; g.add(panel);
  if (!onRoad) {
  // neon frame: bright enough to bloom
  const neon = new THREE.MeshBasicMaterial({ color: new THREE.Color(accent).multiplyScalar(2.6), toneMapped: false });
  const e = .14;
  for (const [w2, h2, x2, y2] of [[W + e * 2, e, 0, H / 2 + e / 2], [W + e * 2, e, 0, -H / 2 - e / 2], [e, H, -W / 2 - e / 2, 0], [e, H, W / 2 + e / 2, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, e), neon); b.position.set(x2, height + y2, -.02); g.add(b);
  }
  // back plate and legs
  const legM = new THREE.MeshStandardMaterial({ color: '#15181b', roughness: .45, metalness: .85 });
  const back = new THREE.Mesh(new THREE.BoxGeometry(W + .3, H + .3, .25), legM); back.position.set(0, height, -.18); g.add(back);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.32, height - H / 2, .32), legM); leg.position.set(s * W * legs, (height - H / 2) / 2, -.18); g.add(leg); }
  // pool of light on the ground
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.5, W * .9), new THREE.MeshBasicMaterial({ map: dot, color: new THREE.Color(accent), transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, .05, 2.2); g.add(pool);
  }
  g.position.copy(p).addScaledVector(side, sideOff);
  const aim = faceAhead ? p.clone().addScaledVector(t, 22) : p.clone().addScaledVector(t, -22);
  g.lookAt(aim.addScaledVector(side, sideOff * .25).setY(height));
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
// 02 The work and 05 Garage builds: every project is a see-through hologram standing across the track. The car drives
// straight through each one, and while a project is in view its details show on the page.
const GATE_F = (k, n) => 0.1 + k * (0.78 / (n - 1));          // where in its chapter each gate stands (0..1)
const gates = [];
// One LED billboard per project, all on the right of the road, each with the project's details on it.
const PROJ_BLUE = '#2bb8ff';
// Spread evenly along the road (not by scroll), so the gap between any two is the same.
const boardU = { 2: [], 4: [], 5: [] };
const STOP_F = (k, n) => .1 + k * (.8 / (n - 1));   // where in its chapter each stop stands (0..1)
const stopU = (ch, k, n) => { const a = lapAt(ch / CHAPTERS), b = lapAt((ch + 1) / CHAPTERS); return a + (b - a) * STOP_F(k, n); };
function projectBoard(ch, k, n, num, title, sub, tags, desc) {
  const u = stopU(ch, k, n);
  boardU[ch][k] = u;
  // standing on the road itself: the car drives straight through it
  board(u, 0, num, title, sub, tags, PROJ_BLUE, { desc, scale: 1.3, onRoad: true });
}
[
  ['01', 'AI Lead Generation Platform', 'The work · AI agents', 'Laravel · Claude API · MySQL · WhatsApp', 'Finds leads, qualifies them with AI, and opens the conversation on email and WhatsApp.'],
  ['02', 'Larry', 'The work · AI consultant', 'Next.js · Claude · Voice · Vercel', 'An AI consultant that maps how a business really runs, just by talking to its owner.'],
  ['03', 'Postify', 'The work · live at DIZRUPT', 'TypeScript · Self-hosted · Postiz fork', "DIZRUPT's scheduler: every client's posts planned, approved and published from one calendar."],
  ['04', 'Google Review AI Bot', 'The work · hospitality', 'Python · Claude API · Telegram · Webhooks', "Drafts a reply to every new Google review in the hotel's voice. One tap to publish."],
  ['05', 'Payment Reconciliation', 'The work · finance ops', 'Python · MySQL · Rules engine · Railway', 'Matches every settlement, applies client fees and flags each discrepancy.'],
  ['06', 'Rufus', 'The work · AI assistant', 'TypeScript · Voice · Tool use', 'An executive assistant that plans and prepares, while a human approves every payment.'],
].forEach((d, k, all) => projectBoard(2, k, all.length, ...d));
[
  ['G1', 'OverdriveGP', 'Garage · macOS racing game', 'Swift · SceneKit · Metal', 'A full 3D Formula 1 racing game for the Mac, with real engine sound and replays.'],
  ['G2', 'Lectern', 'Garage · study + screen time', 'Swift · Java algorithms', 'Screen time and study planner that fits tasks into your best focus hours.'],
  ['G3', 'Islet', 'Garage · Dynamic Island for Mac', 'Swift · AppKit · Core Animation', 'A Dynamic Island for the Mac notch in about 14 MB of memory.'],
  ['G4', 'Deepslate', 'Garage · AI coding agent', 'Swift · LLM APIs · open source', 'A native coding agent for when your Claude or ChatGPT plan runs out.'],
  ['G5', 'Doomly', 'Garage · study feed', 'TypeScript · Supabase · LLMs', 'Doomscroll your syllabus: course PDFs turned into an endless study feed.'],
  ['G6', 'Hexmind', 'Garage · 3D brain games', 'React · Three.js · Netlify', 'Twenty quick brain games with daily puzzles, streaks and leaderboards.'],
].forEach((d, k, all) => projectBoard(5, k, all.length, ...d));
// 03 Telemetry: sector strips in sector colours. 04 The season: internship billboards, all on the right.
const arches = [];
['#a24dff', '#19c75a', '#f4d300'].forEach((c, k) => {
  const { p, t } = frameAt(chapterAt(3) - 0.014 + k * 0.012);
  const arch = new THREE.Mesh(new THREE.PlaneGeometry(14, .5), new THREE.MeshBasicMaterial({ color: c, toneMapped: false, transparent: true, opacity: .85 }));
  arch.geometry.rotateX(-Math.PI / 2); arch.rotation.y = Math.atan2(t.x, t.z);
  arch.position.copy(p).setY(.04); scene.add(arch); arches.push(arch);
});
// 04 The season: internships are the headline act. Not glass on the road but huge gold gantries over the whole
// track, like a podium arch, and their full-screen panel is gold too.
const INTERN_GOLD = '#ffb21e';
const internEls = [...document.querySelectorAll('#c4 .season > li')];
internEls.forEach((li, k) => {
  const u = stopU(4, k, internEls.length); boardU[4][k] = u;
  const pos = li.querySelector('.pos').textContent, co = li.querySelector('h3').firstChild.textContent.trim();
  const role = li.querySelector('em').textContent, [when] = li.querySelector('p').textContent.split(' · ');
  board(u, 0, pos, co, `${pos} · ${role}`, when, INTERN_GOLD, { scale: 1.9, height: 10.2, legs: .5 });
});
// The finish: a chequered line and the pit wall's lamp.
{
  const { p, t, side } = frameAt(chapterAt(6) + 0.01);
  // 16 × 2 squares, crisp (no smoothing), matte so it reads as paint rather than glowing
  const cheq = canvasTex(512, 64, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#0d0e0f' : '#c9cccf'; x.fillRect(i * 32, j * 32, 32, 32); } });
  cheq.magFilter = THREE.NearestFilter; cheq.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(12.4, 1.55); geo.rotateX(-Math.PI / 2);   // flat: width across the road, depth along it
  const fin = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: cheq, roughness: .9, metalness: 0, envMapIntensity: .15, polygonOffset: true, polygonOffsetFactor: -2 }));
  fin.position.copy(p).setY(.025);
  fin.rotation.y = Math.atan2(t.x, t.z);                                        // its depth follows the track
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
  m.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; if (o.material) { o.material.envMapIntensity = 0.85; } } });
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
  // Fewer draw calls: everything that shares a material and moves together becomes one mesh (same look, ~190 → a few dozen).
  car.updateMatrixWorld(true);
  const bake = (owner, meshes) => {
    const ownerInv = owner.matrixWorld.clone().invert(), sets = new Map();
    for (const o of meshes) {
      if (Array.isArray(o.material) || o.isSkinnedMesh || o.morphTargetInfluences) continue;
      const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone());
      const key = o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',');
      g.applyMatrix4(ownerInv.clone().multiply(o.matrixWorld));
      for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
      if (!sets.has(key)) sets.set(key, { mat: o.material, geos: [], srcs: [] });
      sets.get(key).geos.push(g); sets.get(key).srcs.push(o);
    }
    for (const { mat, geos, srcs } of sets.values()) {
      if (srcs.length < 2) continue;
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      srcs.forEach((o) => o.parent.remove(o));
      const one = new THREE.Mesh(merged, mat); one.frustumCulled = false; owner.add(one);
    }
  };
  const inPivot = new Set(), body = [];
  wheels.forEach((w) => w.pivot.traverse((o) => { if (o.isMesh) inPivot.add(o); }));
  m.traverse((o) => { if (o.isMesh && !inPivot.has(o)) body.push(o); });
  bake(car, body);
  wheels.forEach((w) => { const ms = []; w.pivot.traverse((o) => { if (o.isMesh) ms.push(o); }); bake(w.pivot, ms); });
  // Compile every shader and upload every texture now, behind the start lights, so nothing stalls the first time it is seen.
  carReady = true; gate.pct = 100;
  prewarm().finally(() => { gate.loaded = true; });
}, (e) => { if (e.total) gate.pct = Math.min(99, Math.round(e.loaded / e.total * 100)); }, () => { gate.loaded = true; gate.pct = 100; });

async function prewarm() {
  scene.traverse((o) => {
    const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    for (const m of ms) for (const v of Object.values(m)) if (v && v.isTexture) renderer.initTexture(v);
    if (o.material && o.material.uniforms) for (const u of Object.values(o.material.uniforms)) if (u.value && u.value.isTexture) renderer.initTexture(u.value);
  });
  try { await renderer.compileAsync(scene, camera); } catch (e) { renderer.compile(scene, camera); }
  // one full frame through the effects too, so their buffers and shaders exist before the lap starts
  composer.render(0);
}

// ---------------------------------------------------------------- post: bloom, then lens (aberration, vignette)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), mobile ? .38 : .42, .45, .97);
composer.addPass(bloom);
const lens = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uAb: { value: .0016 }, uTime: { value: 0 }, uSpeed: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uAb, uTime, uSpeed; varying vec2 vUv;
    void main(){ vec2 c = vUv - .5; float r = dot(c,c); vec2 off = c * (uAb + uSpeed * .006) * (1. + r * 4.);
      vec4 col = vec4(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b, 1.);
      // speed: a radial streak toward the edges
      if (uSpeed > .004) {
        vec3 acc = vec3(0.); for (int i = 1; i <= 6; i++) acc += texture2D(tDiffuse, vUv - c * float(i) * .006 * uSpeed).rgb;
        col.rgb = mix(col.rgb, acc / 6., clamp(uSpeed * r * 3., 0., .8));
      }
      col.rgb *= 1. - r * .9;
      // film grain, six new patterns a second (drawn here so the page needs no full-screen blended layer)
      float fr = floor(uTime * 6.);
      float n = fract(sin(dot(gl_FragCoord.xy + fr * vec2(37.1, 91.7), vec2(12.9898, 78.233))) * 43758.5453);
      col.rgb += (n - .5) * .045 * (.35 + col.rgb);
      gl_FragColor = col; }`,
});
composer.addPass(lens);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------- scroll → lap
const trackEl = $('#track');
let target = 0, prog = 0, vel = 0;
let maxS = 0;
const maxScroll = () => maxS || (maxS = Math.max(1, trackEl.offsetHeight - innerHeight));
new ResizeObserver(() => { maxS = 0; }).observe(trackEl);   // re-measured only when the layout really changes
addEventListener('scroll', () => { target = scrollToProg(Math.min(1, Math.max(0, scrollY / maxScroll()))); }, { passive: true });
// Jump to a chapter: our own glide (the browser's smooth scroll overshoots on a page this long).
let glide = 0;
function go(i) { goTo(i === 0 ? 0 : (i + 0.5) / CHAPTERS); }
function goTo(frac) {
  const to = maxScroll() * progToScroll(frac), from = scrollY, t0 = performance.now(), dur = reduced ? 0 : Math.min(1800, 500 + Math.abs(to - from) * 0.08);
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
  // chapters with stops (projects, internships) run at an even pace so every stop gets the same scroll
  const eased = (i === 2 || i === 4 || i === 5) ? f : f + 0.62 * Math.sin(2 * Math.PI * f) / (2 * Math.PI);
  return (CUM[i] + WEIGHT[i] * eased) / CUM[CHAPTERS] * 0.94 + 0.01;
}
// Chapter p (0..1, equal per chapter) ⇄ page scroll (0..1, longer for the project chapters).
// the scroll position (as chapter progress) that puts the car at lap distance u
function progAtU(u) { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (lapAt(m) < u) lo = m; else hi = m; } return lo; }
function scrollToProg(sf) {
  const x = sf * CUM[CHAPTERS]; let i = 0;
  while (i < CHAPTERS - 1 && x > CUM[i + 1]) i++;
  return Math.min(1, (i + Math.min(1, (x - CUM[i]) / WEIGHT[i])) / CHAPTERS);
}
function progToScroll(p) {
  const x = p * CHAPTERS, i = Math.min(CHAPTERS - 1, Math.floor(x));
  return (CUM[i] + WEIGHT[i] * (x - i)) / CUM[CHAPTERS];
}
// Camera per chapter, in the car's own frame: x right, y up, z behind. [eye, look]
const RIGS = [
  [[3.4, .85, -6.2], [0, .55, .4], 30],       // 00 front three-quarter, low
  [[10.5, 1.7, 1.2], [0, .6, .2], 30],        // 01 alongside
  [[0, 2.1, 8.2], [0, .85, -4], 36],          // 02 chase, through the gates
  [[0, 17, 3], [0, 0, -3], 40],               // 03 from above, sector arches
  [[0, 1.6, 8.8], [0, 2.6, -10], 40],         // 04 chase, looking up at the gantries
  [[-2.6, 2.6, 9], [0, .8, -8], 36],          // 05 chase from the inside, through the gates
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
const projSets = {};
const STOP_CH = [2, 4, 5];
for (const ch of STOP_CH) {
  const sec = document.querySelector(`#c${ch}`);
  projSets[ch] = { items: [...sec.querySelectorAll('.proj > li, .season > li')], num: sec.querySelector('.proj-num') };
  const n = projSets[ch].items.length;
  // arrows land with the car just through the board, its details full screen
  const jump = (dk) => { const k = Math.max(0, Math.min(n - 1, projShown[ch] + dk)); goTo(progAtU(boardU[ch][k] + gapU(ch) * .28)); };
  sec.querySelector('.proj-prev')?.addEventListener('click', () => jump(-1));
  sec.querySelector('.proj-next')?.addEventListener('click', () => jump(1));
}
const gapU = (ch) => boardU[ch][1] - boardU[ch][0];
const projShown = { 2: -1, 4: -1, 5: -1 };
let carU = 0;

// Full-screen takeover: the car breaks through a board and that project (or internship) fills the screen.
// It holds while you keep scrolling, then clears so the car can be seen heading for the next one.
const take = $('#takeover');
const T = { kick: take.querySelector('.to-kick'), num: take.querySelector('.to-num'), title: take.querySelector('.to-title'), role: take.querySelector('.to-role'), desc: take.querySelector('.to-desc'), tags: take.querySelector('.to-tags'), link: take.querySelector('.to-link') };
let takeKey = '', takeOp = -1;
function fillTake(ch, k) {
  const li = projSets[ch].items[k], n = projSets[ch].items.length, intern = ch === 4;
  take.classList.toggle('to-intern', intern);
  if (intern) {
    const h = li.querySelector('h3'), [when, ...rest] = li.querySelector('p').textContent.split(' · ');
    T.kick.textContent = k === 0 ? 'Internship · current' : 'Internship';
    T.num.textContent = li.querySelector('.pos').textContent;
    T.title.textContent = h.firstChild.textContent.trim();
    T.role.textContent = `${h.querySelector('em').textContent} · ${when}`;
    T.desc.textContent = rest.join(' · ');
    T.tags.textContent = '';
  } else {
    T.kick.textContent = (ch === 2 ? 'The work · ' : 'Garage build · ') + li.querySelector('small').textContent;
    T.num.textContent = `${String(k + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
    T.title.textContent = li.querySelector('h3').textContent.replace(' ↗', '');
    T.role.textContent = '';
    T.desc.textContent = li.querySelector('p').textContent;
    T.tags.textContent = li.querySelector('.tags').textContent;
  }
  const a = li.querySelector('a');
  T.link.hidden = !a; if (a) T.link.href = a.href;
}
function takeover() {
  let best = null, op = 0;
  if (!freeK) for (const ch of STOP_CH) {
    const g = gapU(ch);
    boardU[ch].forEach((u, k) => {
      const d = (carU - u) / g;                       // 0 = car at the board, 1 = at the next one
      const o = THREE.MathUtils.smoothstep(d, -.01, .07) * (1 - THREE.MathUtils.smoothstep(d, .5, .64));
      if (o > op) { op = o; best = [ch, k]; }
    });
  }
  const key = best ? best.join(':') : takeKey;
  if (best && key !== takeKey) { takeKey = key; fillTake(...best); }
  if (Math.abs(op - takeOp) > .004) {
    takeOp = op;
    take.style.opacity = op.toFixed(3);
    take.style.setProperty('--k', op.toFixed(3));
    document.body.classList.toggle('taking', op > .35);
    take.style.pointerEvents = op > .6 ? 'auto' : 'none';
  }
}
function projects(p) {
  takeover();
  for (const ch of STOP_CH) {
    const set = projSets[ch], n = set.items.length, us = boardU[ch];
    let k = 0; while (k < n - 1 && carU > us[k + 1] - gapU(ch) * .35) k++;
    if (k === projShown[ch]) continue;
    projShown[ch] = k;
    set.items.forEach((el, j) => el.classList.toggle('on', j === k));
    if (set.num) set.num.textContent = String(k + 1).padStart(2, '0');
  }
}
function hud(p, speed) {
  projects(p);
  const i = Math.max(0, Math.min(CHAPTERS - 1, Math.floor(p * CHAPTERS + 0.08)));
  if (i !== shown) {
    shown = i;
    chEls.forEach((el, k) => el.classList.toggle('on', k === i));
    navEls.forEach((el, k) => el.classList.toggle('on', k + 1 === i));
    $('#ch-now').textContent = String(i).padStart(2, '0');
    $('#rail-tag').textContent = `${String(i).padStart(2, '0')} ${NAMES[i]}`;
  }
  const pr = Math.round(p * 2000) / 2000;
  if (pr !== hudLast.p) {
    hudLast.p = pr;
    railFill.style.transform = `scaleY(${pr})`;
    railTag.style.transform = `translateY(${pr * railH}px) translateY(-50%)`;
  }
  const kmh = Math.round(speed);
  if (kmh !== hudLast.kmh) {
    hudLast.kmh = kmh;
    kmhEl.textContent = kmh;
    const gear = kmh < 4 ? 'N' : Math.min(8, 1 + Math.floor(kmh / 42));
    if (gear !== hudLast.gear) { hudLast.gear = gear; gearEl.textContent = gear; }
    const band = gear === 'N' ? 0 : ((kmh % 42) / 42) * .7 + .3;
    rpmEl.style.transform = `scaleX(${band})`;
  }
}
const railFill = $('#rail-fill'), railTag = $('#rail-tag'), kmhEl = $('#kmh'), gearEl = $('#gear'), rpmEl = $('#rpm');
const hudLast = { p: -1, kmh: -1, gear: null };
let railH = railFill.parentElement.offsetHeight;
new ResizeObserver(() => { railH = railFill.parentElement.offsetHeight; hudLast.p = -1; }).observe(railFill.parentElement);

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
  audio.out.gain.setTargetAtTime(audio.on ? .16 : 0, t, .25);
}
// ---------------------------------------------------------------- background music
// Starts as the page loads. Browsers only allow sound after the visitor's first click or key press, so if the
// first attempt is refused it starts on that first touch (on this page, usually the start screen).
const music = new Audio('assets/audio/song.mp3');
music.loop = true; music.preload = 'auto'; music.volume = 0;
let musicOn = true, musicFade = 0;
function fadeMusic(to, secs = 1.6) {
  cancelAnimationFrame(musicFade);
  const from = music.volume, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, Math.max(0, (now - t0) / (secs * 1000)));
    music.volume = from + (to - from) * k;
    if (k < 1) musicFade = requestAnimationFrame(step); else if (to === 0) music.pause();
  };
  musicFade = requestAnimationFrame(step);
}
function startMusic() {
  if (!musicOn) return;
  const p = music.play();
  if (p) p.then(() => fadeMusic(.6)).catch(() => {});
  else fadeMusic(.6);
}
startMusic();
const firstTouch = (e) => { if (musicOn && music.paused && !(e.target.closest && e.target.closest('[data-tog=music]'))) startMusic(); };
for (const ev of ['pointerdown', 'keydown', 'touchstart']) addEventListener(ev, firstTouch, { capture: true });

// Two switches, on the start screen and in the top bar: engine sound and music, each on or off.
let engineOn = true;
const togs = (kind) => document.querySelectorAll(`[data-tog=${kind}]`);
function setEngine(on) {
  engineOn = on;
  if (entered) engine(on);                     // the engine starts with the lap
  togs('engine').forEach((b) => b.setAttribute('aria-pressed', on));
}
function setMusic(on) {
  musicOn = on;
  if (on) startMusic(); else fadeMusic(0, .5);
  togs('music').forEach((b) => b.setAttribute('aria-pressed', on));
}
togs('engine').forEach((b) => b.addEventListener('click', () => setEngine(!engineOn)));
togs('music').forEach((b) => b.addEventListener('click', () => setMusic(!musicOn)));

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
      $('[data-enter]').focus({ preventScroll: true });
    }
  }
}
document.querySelectorAll('[data-enter]').forEach((b) => b.addEventListener('click', () => {
  entered = true;
  if (engineOn) engine(true);
  if (musicOn && music.paused) startMusic();
  gateEl.classList.add('out');
  document.body.classList.remove('gated');
}));

// ---------------------------------------------------------------- loop
let lastNow = performance.now();
const eye = new THREE.Vector3(), look = new THREE.Vector3(), camLook = new THREE.Vector3();
let lastLap = lapAt(0), smoothKmh = 0, lastLit = -1;
// After Pit radio the circuit never ends: scrolling (or the arrow keys) past the bottom keeps the car lapping. Scroll back
// up and the car finishes its lap and the page carries on as before.
let freeDist = 0, freeVel = 0, freeK = 0, freeHome = 0, touchY = null;
const atEnd = () => entered && scrollY >= maxScroll() - 4;
const FREE_MAX = 95 / LEN;                         // top speed, laps per second (95 m/s)
const throttle = (amt) => { freeVel = Math.min(FREE_MAX, freeVel + amt); freeHome = 0; };
addEventListener('wheel', (e) => { if (atEnd() && e.deltaY > 0) throttle(e.deltaY * .00045 / LEN * 60); }, { passive: true });
addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
addEventListener('touchmove', (e) => { const y = e.touches[0].clientY; if (atEnd() && touchY !== null && y < touchY) throttle((touchY - y) * .0009 / LEN * 60); touchY = y; }, { passive: true });
const FREE_RIG = { eye: new THREE.Vector3(2.4, 1.7, 8.6), look: new THREE.Vector3(0, .75, -5), fov: 38 };
const lapEl = document.getElementById('lapn');
let lapShown = -1;
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpBack = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const RIM_T = new THREE.Vector3(-4, 2, -3), RIM_R = new THREE.Vector3(4, 1.5, 4), TOP_L = new THREE.Vector3(0, 14, 1);
// Safety net for slower machines only: if frames run long for a couple of seconds, draw slightly fewer pixels.
// On a machine that keeps up (any recent Mac) this never fires and the picture stays at full resolution.
const BASE_PR = renderer.getPixelRatio(), MIN_PR = Math.min(BASE_PR, 1);
let perfT = 0, perfN = 0, perfSlow = 0;
function adapt(rawDt) {
  if (!entered || document.hidden) return;
  perfT += rawDt; perfN++;
  if (perfT < 2) return;
  const avg = perfT / perfN; perfT = 0; perfN = 0;
  const pr = renderer.getPixelRatio();
  if (avg > 1 / 48) perfSlow++; else perfSlow = 0;
  if (perfSlow >= 1 && pr > MIN_PR + .01) {
    const next = Math.max(MIN_PR, pr - .15);
    renderer.setPixelRatio(next); composer.setPixelRatio(next); perfSlow = 0;
  } else if (avg < 1 / 75 && pr < BASE_PR - .01) {
    const next = Math.min(BASE_PR, pr + .1);
    renderer.setPixelRatio(next); composer.setPixelRatio(next);
  }
}
function frame() {
  const now = performance.now(), raw = (now - lastNow) / 1000, dt = Math.min(raw, 0.05); lastNow = now;
  if (raw < .25) adapt(raw);
  gateTick(now);
  // smooth scroll progress: the lap glides rather than jumps
  prog += (target - prog) * (reduced ? 1 : 1 - Math.pow(0.0009, dt));
  // free driving past the end of the page
  if (atEnd()) {
    freeVel *= Math.exp(-dt * .35);
  } else if (freeDist > 0) {                        // back up the page: finish the lap, then hand back to the scroll
    if (!freeHome) freeHome = Math.ceil(freeDist);
    freeVel = Math.max(freeVel, 70 / LEN);
  } else freeVel = 0;
  freeDist += freeVel * dt;
  if (freeHome && freeDist >= freeHome) { freeDist -= freeHome; lastLap -= freeHome; freeHome = 0; freeVel = 0; freeDist = 0; }
  freeK += ((freeDist > 0 && atEnd() ? 1 : 0) - freeK) * Math.min(1, dt * 1.5);
  if (freeK < .001) freeK = 0;
  document.body.classList.toggle('driving', freeK > .5);
  const lapNow = freeDist > 0 && atEnd() ? 1 + Math.floor(freeDist + lapAt(1) - .01) : 0;
  if (lapNow !== lapShown && lapEl) { lapShown = lapNow; lapEl.textContent = lapNow ? `Lap ${lapNow}` : ''; }
  const u = lapAt(prog) + freeDist;
  const du = u - lastLap; lastLap = u;
  wheels.forEach((w) => { w.pivot.rotation.x -= du * LEN / w.r; });
  const ms = Math.abs(du) * LEN / Math.max(dt, 1e-3);           // metres per second along the lap
  smoothKmh += (Math.min(ms * 3.6 * 0.55, 330) - smoothKmh) * Math.min(1, dt * 4);
  // the car on the lap; idling on the grid it creeps forward a hair
  const idle = Math.sin(now * 0.0016) * 0.00004;
  const { p, t, side } = frameAt(u + idle);
  car.position.copy(p); carPos.copy(p).setY(.6);
  car.lookAt(tmpA.copy(p).sub(t));            // the model faces -z: look backwards along the tangent
  // lean into bends
  const ahead = path.getTangentAt(((u + 0.004) % 1 + 1) % 1, tmpB);
  const turn = Math.atan2(t.x * ahead.z - t.z * ahead.x, t.x * ahead.x + t.z * ahead.z);
  car.rotateZ(THREE.MathUtils.clamp(turn * 4 * Math.min(smoothKmh / 200, 1), -.06, .06));
  // camera from the chapter's rig, in the car's frame
  const rig = rigAt(prog);
  if (freeK) { rig.eye.lerp(FREE_RIG.eye, freeK); rig.look.lerp(FREE_RIG.look, freeK); rig.fov += (FREE_RIG.fov - rig.fov) * freeK; }
  const back = tmpBack.copy(t).multiplyScalar(-1);
  const toWorld = (v, out) => out.copy(p).addScaledVector(side, v.x).setY(out.y + v.y).addScaledVector(back, v.z);
  toWorld(rig.eye, eye); toWorld(rig.look, look);
  // pan sideways so the car sits to the right of the words (wide screens only)
  if (innerWidth > 820) {
    const dir = tmpA.copy(look).sub(eye), dist = dir.length(); dir.normalize();
    const right = tmpB.crossVectors(dir, UP).normalize();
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
  toWorld(RIM_T, rimTeal.position);
  toWorld(RIM_R, rimRed.position);
  toWorld(TOP_L, top.position); top.target.position.copy(p);
  // the start lights over the grid: lit while waiting, out once the lap begins
  const startLit = lightsOut ? 0 : Math.min(5, Math.floor(gateShown / 19.5));
  if (startLit !== lastLit) { lastLit = startLit; lightsOn.forEach((l, i) => l.material.color.set(i < startLit ? '#ff1e1e' : '#2a0303')); }
  thread.material.uniforms.uCar.value = u;
  thread.material.uniforms.uTime.value = now / 1000;
  for (const m of boardMats) m.uniforms.uTime.value = now / 1000;
  for (const gt of gates) {
    const U = gt.mat.uniforms; U.uTime.value = now / 1000;
    const d = u - gt.u;
    if (gt.prevD !== undefined && Math.sign(d) !== Math.sign(gt.prevD) && Math.abs(d) < .01) U.uHit.value = 1;   // the car just went through
    gt.prevD = d;
    U.uHit.value = Math.max(0, U.uHit.value - dt * 1.4);
    U.uLive.value += ((gt.ch === shown && gt.k === projShown[gt.ch] && !freeK ? 1 : 0) - U.uLive.value) * Math.min(1, dt * 4);
    gt.g.visible = U.uLive.value > .005;
    if (gt.g.visible) {
      const dc = camera.position.distanceTo(gt.pos);
      gt.titleMat.opacity = U.uLive.value * THREE.MathUtils.smoothstep(dc, 6, 16);
    }
  }
  arches.forEach((a, i) => { a.material.opacity = .55 + .35 * Math.sin(now * .004 + i * 2); });
  dust.rotation.y = Math.sin(now * 0.00005) * 0.02;
  lens.uniforms.uSpeed.value = Math.min(smoothKmh / 300, 1) * .9;
  lens.uniforms.uTime.value = now / 1000;
  carU = lapAt(prog);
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
  maxS = 0; railH = railFill.parentElement.offsetHeight; hudLast.p = -1;
  target = scrollToProg(Math.min(1, Math.max(0, scrollY / maxScroll())));
});
// keyboard: arrow keys step through chapters
addEventListener('keydown', (e) => {
  if (!entered || e.target.closest('a,button,input,textarea')) return;
  const i = Math.round(prog * CHAPTERS - 0.5);
  if (atEnd() && ['ArrowDown', 'PageDown', ' ', 'w', 'W', 'ArrowRight'].includes(e.key)) { e.preventDefault(); throttle(9 / LEN); return; }
  if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); go(Math.min(CHAPTERS - 1, i + 1)); }
  if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); go(Math.max(0, i - 1)); }
});
window.__lap = { get carU() { return carU; }, boardU, go, wheels, renderer, scene, music, get prog() { return prog; } };       // used by the screenshot tests
