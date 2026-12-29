// The Mycelium Atlas v0.5.0 — 3D birchwood forest-floor puzzle.
// Grow the pale thread from the mother colony to every root knot
// before the spore purse empties. Sim lives in physics.js; this
// file is scene, input, juice and the field-journal UI.
import * as THREE from 'three';
import {
  VERSION, GROVES, SEALED_GROVES, SYSTEMS, parseGrove, createState,
  grow, denial, legalMoves, tipOf, tileAt, tileCost, solve, key, countdowns,
} from './physics.js?v=0.5.0';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const UNLOCK = params.get('unlock') === '1';

// Deterministic scatter so the grove looks the same every visit.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// ---- settings ------------------------------------------------------
const settings = { shake: true, flash: true, volume: 0.7, muted: false };
try {
  const saved = JSON.parse(localStorage.getItem('mycelium-atlas-settings') || '{}');
  Object.assign(settings, saved);
} catch { /* fresh journal */ }
function saveSettings() {
  try { localStorage.setItem('mycelium-atlas-settings', JSON.stringify(settings)); } catch { /* private mode */ }
}
const best = {};
try { Object.assign(best, JSON.parse(localStorage.getItem('mycelium-atlas-best') || '{}')); } catch { /* fresh */ }

// ---- audio ---------------------------------------------------------
let audioCtx = null;
function audio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}
function tone(freq, dur = 0.18, type = 'sine', gain = 0.16, when = 0) {
  if (settings.muted || settings.volume <= 0) return;
  try {
    const ctx = audio();
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.82), t + dur);
    g.gain.setValueAtTime(gain * settings.volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* no audio device */ }
}
const sfx = {
  grow: (fed) => tone(fed ? 523 : 330 + Math.random() * 40, 0.22, 'triangle', 0.15),
  root: () => { tone(659, 0.3, 'sine', 0.18); tone(988, 0.42, 'sine', 0.12, 0.09); },
  refund: () => tone(880, 0.16, 'sine', 0.1, 0.05),
  denied: () => tone(140, 0.16, 'square', 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, i * 0.13)),
  fail: () => { tone(220, 0.5, 'triangle', 0.14); tone(165, 0.7, 'triangle', 0.12, 0.22); },
  click: () => tone(440, 0.08, 'triangle', 0.07),
  rain: () => { tone(1175, 0.3, 'sine', 0.06); tone(1568, 0.36, 'sine', 0.05, 0.07); tone(988, 0.4, 'sine', 0.05, 0.14); },
  rot: () => tone(98, 0.42, 'sawtooth', 0.045),
  slug: () => tone(196, 0.34, 'sine', 0.09),
};

// ---- renderer / scene ----------------------------------------------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2a5245);
scene.fog = new THREE.Fog(0x33584a, 26, 68);
// Dusk sky dome: deep teal overhead melting to amber at the
// horizon behind the birch ring — the plate's painted backdrop.
{
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(58, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP;
        void main(){
          float h = normalize(vP).y;
          vec3 deep = vec3(0.07, 0.20, 0.19);
          vec3 mid = vec3(0.16, 0.36, 0.30);
          vec3 glow = vec3(0.85, 0.58, 0.28);
          vec3 col = mix(mid, deep, smoothstep(0.05, 0.65, h));
          col = mix(glow, col, smoothstep(-0.06, 0.22, h));
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
  scene.add(sky);
}

const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);
const camTarget = new THREE.Vector3(0, 0, 0);
let camDist = 13, camShake = 0;

const hemi = new THREE.HemisphereLight(0xd8ecd4, 0x4a3520, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc98a, 2.7);
sun.position.set(9, 15, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
sun.shadow.bias = -0.0004;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x7fb8a8, 0.85);
rim.position.set(-10, 7, -9);
scene.add(rim);
const tipLight = new THREE.PointLight(0xffc46b, 6, 6, 1.8);
scene.add(tipLight);

// ---- authored materials / textures ----------------------------------
function canvasTexture(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const mossTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#64824e'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(41);
  for (let i = 0; i < 2600; i++) {
    const g = ['#74945a', '#527244', '#87a868', '#5d7f4a', '#93b274'][(rnd() * 4) | 0];
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(rnd() * w, rnd() * h, 1 + rnd() * 3.4, 0, 7);
    ctx.fill();
  }
});
const dryTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#d3af6d'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(97);
  for (let i = 0; i < 1500; i++) {
    ctx.fillStyle = ['#c29c55', '#e2c384', '#b28a44', '#ecd09a'][(rnd() * 4) | 0];
    ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 7, 1 + rnd() * 2);
  }
  ctx.strokeStyle = 'rgba(110,76,28,.65)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 26; i++) {
    ctx.beginPath();
    let x = rnd() * w, y = rnd() * h;
    ctx.moveTo(x, y);
    for (let j = 0; j < 4; j++) { x += (rnd() - 0.5) * 44; y += (rnd() - 0.5) * 44; ctx.lineTo(x, y); }
    ctx.stroke();
  }
});
const barkTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#e8e2d2'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(7);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rnd() < 0.75 ? '#3a3630' : '#8a8272';
    const y = rnd() * h;
    ctx.fillRect(rnd() * w * 0.7, y, 14 + rnd() * 52, 2.5 + rnd() * 4);
  }
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = 'rgba(58,54,48,.55)';
    ctx.beginPath();
    ctx.ellipse(rnd() * w, rnd() * h, 5 + rnd() * 9, 3 + rnd() * 5, 0, 0, 7);
    ctx.fill();
  }
}, 128, 512);
const soilTex = canvasTexture((ctx, w, h) => {
  ctx.fillStyle = '#3d2f20'; ctx.fillRect(0, 0, w, h);
  const rnd = seeded(23);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = ['#4a3826', '#33271a', '#57422c', '#2c3a26'][(rnd() * 4) | 0];
    ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h, 1 + rnd() * 4, 0, 7); ctx.fill();
  }
});

const MAT = {
  moss: new THREE.MeshStandardMaterial({ map: mossTex, roughness: 0.95 }),
  mossLight: new THREE.MeshStandardMaterial({ map: mossTex, color: 0xd6e4b8, roughness: 0.95 }),
  mossDeep: new THREE.MeshStandardMaterial({ map: mossTex, color: 0x9db088, roughness: 0.95 }),
  dry: new THREE.MeshStandardMaterial({ map: dryTex, color: 0xf7ead0, roughness: 1 }),
  dryLight: new THREE.MeshStandardMaterial({ map: dryTex, color: 0xffffff, roughness: 1 }),
  soil: new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x96988e, roughness: 0.9, flatShading: true }),
  bark: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.85 }),
  canopy: new THREE.MeshStandardMaterial({ color: 0x3a6a50, roughness: 1, flatShading: true }),
  canopyDark: new THREE.MeshStandardMaterial({ color: 0x2c5a44, roughness: 1, flatShading: true }),
  fern: new THREE.MeshStandardMaterial({ color: 0x5f8f52, roughness: 0.9, side: THREE.DoubleSide }),
  stem: new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.8 }),
  capAmber: new THREE.MeshStandardMaterial({ color: 0xe09a2e, roughness: 0.45, emissive: 0x8a5208, emissiveIntensity: 0.85 }),
  capRust: new THREE.MeshStandardMaterial({ color: 0xa85a34, roughness: 0.6, emissive: 0x431c08, emissiveIntensity: 0.4 }),
  thread: new THREE.MeshStandardMaterial({ color: 0xf2e0b4, roughness: 0.45, emissive: 0xd9a54a, emissiveIntensity: 0.5 }),
  rootKnot: new THREE.MeshStandardMaterial({ color: 0xd98f36, roughness: 0.4, emissive: 0xa86a14, emissiveIntensity: 1.0 }),
  rootFed: new THREE.MeshStandardMaterial({ color: 0xffe9b8, roughness: 0.35, emissive: 0xe8b45a, emissiveIntensity: 1.5 }),
  rootRing: new THREE.MeshStandardMaterial({ color: 0x6b4a2c, roughness: 0.9 }),
  litter: new THREE.MeshStandardMaterial({ color: 0x6b4e30, roughness: 1, transparent: true, opacity: 0.75 }),
  glowDisc: new THREE.MeshStandardMaterial({ color: 0xf0c268, roughness: 0.4, emissive: 0xa86a14, emissiveIntensity: 0.7, transparent: true, opacity: 0.55 }),
  tip: new THREE.MeshStandardMaterial({ color: 0xfff3cf, roughness: 0.3, emissive: 0xffc46b, emissiveIntensity: 1.9 }),
  // Depth seeds (M2): signs of the sealed systems, inert for now.
  rotStain: new THREE.MeshStandardMaterial({ color: 0x3d2b33, roughness: 1 }),
  rotStainPale: new THREE.MeshStandardMaterial({ color: 0x5a3d42, roughness: 1 }),
  sheen: new THREE.MeshStandardMaterial({ color: 0x9fc4c8, roughness: 0.12, metalness: 0.25, emissive: 0x2c4a52, emissiveIntensity: 0.5 }),
  slugTrail: new THREE.MeshStandardMaterial({ color: 0xd8dcc8, roughness: 0.25, metalness: 0.35, emissive: 0x55583f, emissiveIntensity: 0.35 }),
  slugBody: new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.55 }),
  slugBelly: new THREE.MeshStandardMaterial({ color: 0xc9a877, roughness: 0.7 }),
};

// ---- backdrop: birchwood -------------------------------------------
const backdrop = new THREE.Group();
scene.add(backdrop);
{
  const groundTex = mossTex.clone();
  groundTex.repeat.set(15, 15);
  groundTex.needsUpdate = true;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(38, 48),
    new THREE.MeshStandardMaterial({ map: groundTex, color: 0x93a474, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.62;
  ground.receiveShadow = true;
  backdrop.add(ground);
  const rnd = seeded(1234);
  // Layered hills.
  for (const [x, z, r, mat] of [[-19, -27, 13, MAT.canopyDark], [3, -31, 17, MAT.canopyDark],
      [21, -25, 11, MAT.canopy], [-27, -16, 10, MAT.canopy]]) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
    hill.scale.y = 0.24;
    hill.position.set(x, -1.7, z);
    backdrop.add(hill);
  }
  // Birch trunks with canopy blobs, ringed around the grove.
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2 + rnd() * 0.22;
    const dist = 11.5 + rnd() * 7.5;
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist * 0.82 - 2.5;
    if (z > 2.5) continue; // keep the camera side open
    const h = 5.8 + rnd() * 3.2;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.38, h, 10), MAT.bark);
    trunk.position.set(x, h / 2 - 0.6, z);
    trunk.rotation.z = (rnd() - 0.5) * 0.07;
    trunk.castShadow = true;
    backdrop.add(trunk);
    for (let j = 0; j < 3; j++) {
      const blob = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.9 + rnd() * 1.7, 1),
        rnd() < 0.5 ? MAT.canopy : MAT.canopyDark);
      blob.position.set(x + (rnd() - 0.5) * 2.6, h - 1.5 + rnd() * 1.7, z + (rnd() - 0.5) * 1.6);
      blob.scale.y = 0.72;
      blob.castShadow = false;
      backdrop.add(blob);
    }
  }
  // Forest-floor dressing between plinth and birch ring: fern
  // tufts, mushroom clusters, stones and leaf-litter discs, so
  // the surround is a wood, not a lawn. Kept off the camera axis.
  for (let i = 0; i < 90; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 5.6 + rnd() * 7.5;
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist * 0.8 - 0.6;
    if (Math.abs(x) < 5.4 && z > -4.4 && z < 4.4) continue;
    const pick = rnd();
    let obj;
    if (pick < 0.42) obj = fern(0.55 + rnd() * 0.6, rnd);
    else if (pick < 0.68) {
      obj = new THREE.Group();
      obj.add(mushroom(0.7 + rnd() * 0.7, rnd() < 0.6 ? MAT.capRust : MAT.capAmber, rnd));
      const m2 = mushroom(0.45 + rnd() * 0.4, MAT.capRust, rnd);
      m2.position.set(0.3, 0, 0.2); obj.add(m2);
    } else if (pick < 0.84) {
      obj = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + rnd() * 0.3, 0), MAT.rock);
      obj.position.y = 0.1; obj.scale.y = 0.65; obj.castShadow = true;
    } else {
      obj = new THREE.Mesh(new THREE.CircleGeometry(0.28 + rnd() * 0.34, 14), MAT.litter);
      obj.rotation.x = -Math.PI / 2; obj.position.y = 0.015;
    }
    obj.position.x = x; obj.position.z = z;
    if (obj.position.y === 0) obj.position.y = -0.6;
    else obj.position.y += -0.6;
    backdrop.add(obj);
  }
  // Fallen log with shelf mushrooms.
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 4.2, 12), MAT.bark);
  log.rotation.z = Math.PI / 2; log.rotation.y = -0.45;
  log.position.set(-8.6, -0.32, -3.6);
  log.castShadow = log.receiveShadow = true;
  backdrop.add(log);
}
// Fireflies / drifting spores.
const FLIES = 130;
const flyGeo = new THREE.BufferGeometry();
const flyPos = new Float32Array(FLIES * 3);
const flySeed = [];
{
  const rnd = seeded(555);
  for (let i = 0; i < FLIES; i++) {
    flySeed.push({ x: (rnd() - 0.5) * 22, y: 0.4 + rnd() * 3.6, z: (rnd() - 0.5) * 15 - 1, p: rnd() * 9, s: 0.3 + rnd() * 0.7 });
  }
}
flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({
  color: 0xffd98a, size: 0.07, transparent: true, opacity: 0.85,
  depthWrite: false, blending: THREE.AdditiveBlending,
}));
scene.add(flies);

// ---- grove building --------------------------------------------------
let groveGroup = null;
let tileMeshes = [];
let highlightGroup = null;
let threadMesh = null;
let tipMesh = null;
let rootMeshes = new Map();
let bursts = [];
let stateGroup = null;   // binding-system dressing, rebuilt per growth
let slugMesh = null;     // the one grazer in slug groves
let slugTarget = null;   // world position it slides toward

function tileTop(g, tile) {
  // Terraced: northern rows sit higher; a whisper of per-tile lift.
  const rnd = seeded(tile.x * 31 + tile.y * 57 + g.id * 101);
  return 0.16 + (g.rows - 1 - tile.y) * 0.14 + rnd() * 0.05;
}
const worldOf = (g, x, y) => new THREE.Vector3(
  x - (g.cols - 1) / 2, tileTop(g, tileAt(g, x, y)), y - (g.rows - 1) / 2);

function mushroom(scale, capMat, rnd) {
  const grp = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.34, 8), MAT.stem);
  stem.position.y = 0.17;
  stem.castShadow = true;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
  cap.position.y = 0.32;
  cap.scale.y = 0.78;
  cap.castShadow = true;
  grp.add(stem, cap);
  grp.scale.setScalar(scale);
  grp.rotation.y = rnd() * Math.PI * 2;
  grp.rotation.z = (rnd() - 0.5) * 0.14;
  return grp;
}
function fern(scale, rnd) {
  const grp = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.85, 5), MAT.fern);
    const ang = (i / 7) * Math.PI * 2 + rnd() * 0.4;
    frond.position.set(Math.cos(ang) * 0.16, 0.3, Math.sin(ang) * 0.16);
    frond.rotation.set(Math.sin(ang) * 0.75, 0, -Math.cos(ang) * 0.75);
    frond.scale.z = 0.35;
    frond.castShadow = true;
    grp.add(frond);
  }
  grp.scale.setScalar(scale);
  return grp;
}

// Depth-seed dressing: rot stain, rain sheen, slug trail. Inert
// until M4 unseals their systems; drawn and named now so the
// signs are learned before they bite.
function rotStainDress(rnd) {
  const grp = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.16 + rnd() * 0.17, 18),
      i % 2 ? MAT.rotStainPale : MAT.rotStain);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set((rnd() - 0.5) * 0.44, 0.062 + i * 0.007, (rnd() - 0.5) * 0.44);
    disc.scale.y = 0.72 + rnd() * 0.4;
    grp.add(disc);
  }
  for (let i = 0; i < 3; i++) {
    const cap = mushroom(0.32 + rnd() * 0.2, MAT.rotStain, rnd);
    cap.position.set((rnd() - 0.5) * 0.55, 0, (rnd() - 0.5) * 0.55);
    grp.add(cap);
  }
  return grp;
}
function rainSheenDress(rnd) {
  const grp = new THREE.Group();
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), MAT.sheen);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.065;
  pool.scale.set(1.15, 0.78, 1);
  grp.add(pool);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.014, 6, 28), MAT.sheen);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.07;
  rim.scale.set(1.15, 0.78, 1);
  grp.add(rim);
  for (let i = 0; i < 6; i++) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.028 + rnd() * 0.02, 8, 6), MAT.sheen);
    drop.position.set((rnd() - 0.5) * 0.7, 0.08, (rnd() - 0.5) * 0.7);
    grp.add(drop);
  }
  return grp;
}
// The slug: authored body, mantle, eye stalks. Scale ~1.6 for
// the binding grazer so it reads as a creature, not dressing.
function makeSlug(scale, rnd) {
  const slug = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), MAT.slugBody);
  body.scale.set(1.7, 0.62, 0.85);
  body.position.y = 0.09;
  body.castShadow = true;
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), MAT.slugBelly);
  mantle.scale.set(1.2, 0.7, 0.9);
  mantle.position.set(0.02, 0.16, 0);
  slug.add(body, mantle);
  // Dark saddle bands so the grazer is unmistakable in a still.
  for (const bx of [-0.14, 0.0]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.022, 6, 16), MAT.rotStain);
    band.position.set(bx, 0.1, 0);
    band.rotation.y = Math.PI / 2;
    band.scale.set(1, 0.72, 1);
    slug.add(band);
  }
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.17, 6), MAT.slugBelly);
    stalk.position.set(0.24, 0.2, side * 0.05);
    stalk.rotation.z = -0.5;
    stalk.rotation.x = side * 0.35;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), MAT.rotStain);
    eye.position.set(0.29, 0.29, side * 0.08);
    slug.add(stalk, eye);
  }
  slug.scale.setScalar(scale);
  return slug;
}

function slugTrailDress(rnd, withSlug = true) {
  const grp = new THREE.Group();
  // Silver ribbon winding across the tile.
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 6), MAT.slugTrail);
    bead.scale.set(1.25, 0.22, 0.8);
    bead.position.set(-0.38 + t * 0.76, 0.068, Math.sin(t * 4.4) * 0.17);
    grp.add(bead);
  }
  if (!withSlug) return grp;
  // The slug itself, small and watching from the trail's end.
  const slug = makeSlug(1, rnd);
  slug.position.set(0.3, 0, 0.3);
  slug.rotation.y = -0.7 + rnd() * 0.4;
  grp.add(slug);
  return grp;
}

function buildGrove(g) {
  if (groveGroup) { scene.remove(groveGroup); disposeGroup(groveGroup); }
  groveGroup = new THREE.Group();
  tileMeshes = [];
  rootMeshes = new Map();
  const rnd = seeded(g.id * 777 + 13);
  // Soil plinth under the terraces.
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(g.cols + 0.7, 0.7, g.rows + 0.7), MAT.soil);
  plinth.position.y = -0.42;
  plinth.receiveShadow = true;
  groveGroup.add(plinth);
  const tileGeo = new THREE.BoxGeometry(0.94, 1, 0.94);
  for (const tile of g.tiles) {
    const top = tileTop(g, tile);
    const variant = seeded(tile.x * 91 + tile.y * 37 + g.id * 7)();
    const mat = tile.dry ? (variant < 0.5 ? MAT.dry : MAT.dryLight)
      : variant < 0.4 ? MAT.moss : variant < 0.72 ? MAT.mossLight : MAT.mossDeep;
    const mesh = new THREE.Mesh(tileGeo, tile.dry ? MAT.dry : MAT.mossDeep);
    const h = top + 0.35;
    mesh.scale.y = h;
    mesh.position.set(tile.x - (g.cols - 1) / 2, top - h / 2, tile.y - (g.rows - 1) / 2);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.userData.tile = tile;
    groveGroup.add(mesh);
    tileMeshes.push(mesh);
    // Stepped inset plate: the authored top surface of the tile.
    const inset = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.06, 0.85), mat);
    inset.position.set(mesh.position.x, top + 0.02, mesh.position.z);
    inset.receiveShadow = true;
    groveGroup.add(inset);
    const wx = mesh.position.x, wz = mesh.position.z;
    if (tile.rock) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4, 0), MAT.rock);
      rock.position.set(wx, top + 0.2, wz);
      rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      rock.scale.y = 0.78;
      rock.castShadow = rock.receiveShadow = true;
      groveGroup.add(rock);
      const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), MAT.rock);
      pebble.position.set(wx + 0.3, top + 0.07, wz + 0.26);
      pebble.castShadow = true;
      groveGroup.add(pebble);
      const mossCap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), MAT.mossLight);
      mossCap.scale.set(1, 0.32, 1);
      mossCap.position.set(wx - 0.05, top + 0.42, wz - 0.04);
      groveGroup.add(mossCap);
    } else if (tile.root) {
      const knot = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), MAT.rootKnot);
      core.position.y = 0.16;
      core.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.045, 8, 28), MAT.rootRing);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.07;
      knot.add(core, ring);
      // Root fingers gripping the moss.
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + rnd() * 0.5;
        const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.46, 6), MAT.rootRing);
        finger.position.set(Math.cos(ang) * 0.24, 0.05, Math.sin(ang) * 0.24);
        finger.rotation.set(Math.sin(ang) * 1.25, 0, -Math.cos(ang) * 1.25);
        knot.add(finger);
      }
      knot.position.set(wx, top, wz);
      knot.userData.core = core;
      knot.userData.ring = ring;
      groveGroup.add(knot);
      rootMeshes.set(key(tile.x, tile.y), knot);
    } else if (tile.start) {
      const colony = new THREE.Group();
      const colonyDisc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), MAT.glowDisc);
      colonyDisc.rotation.x = -Math.PI / 2; colonyDisc.position.y = 0.06;
      colony.add(colonyDisc);
      colony.add(mushroom(1.6, MAT.capAmber, rnd));
      const m2 = mushroom(0.95, MAT.capRust, rnd); m2.position.set(0.3, 0, 0.22); colony.add(m2);
      const m3 = mushroom(0.7, MAT.capAmber, rnd); m3.position.set(-0.28, 0, 0.26); colony.add(m3);
      const m4 = mushroom(0.55, MAT.capRust, rnd); m4.position.set(-0.2, 0, -0.28); colony.add(m4);
      colony.position.set(wx, top, wz);
      groveGroup.add(colony);
    } else if (tile.nutrient) {
      const cluster = new THREE.Group();
      const amberDisc = new THREE.Mesh(new THREE.CircleGeometry(0.36, 24), MAT.glowDisc);
      amberDisc.rotation.x = -Math.PI / 2; amberDisc.position.y = 0.06;
      cluster.add(amberDisc);
      cluster.add(mushroom(0.95, MAT.capAmber, rnd));
      const m2 = mushroom(0.55, MAT.capAmber, rnd); m2.position.set(0.26, 0, 0.18); cluster.add(m2);
      const m3 = mushroom(0.45, MAT.capAmber, rnd); m3.position.set(-0.24, 0, 0.2); cluster.add(m3);
      cluster.position.set(wx, top, wz);
      groveGroup.add(cluster);
    } else if (tile.rotStain || tile.rainSheen || tile.slugTrail) {
      // In a binding slug grove the trails are silver only — the
      // one real grazer is the moving slugMesh.
      const dress = tile.rotStain ? rotStainDress(rnd)
        : tile.rainSheen ? rainSheenDress(rnd)
        : slugTrailDress(rnd, !g.systems.includes('slugs'));
      dress.position.set(wx, top, wz);
      groveGroup.add(dress);
    } else if (!tile.dry && rnd() < 0.34) {
      // Quiet dressing on plain moss: fern tuft or a small cap,
      // kept to the tile corner so the thread reads cleanly.
      const dress = rnd() < 0.55 ? fern(0.55 + rnd() * 0.3, rnd) : mushroom(0.5, MAT.capRust, rnd);
      dress.position.set(wx + (rnd() < 0.5 ? -0.3 : 0.3), top, wz + (rnd() < 0.5 ? -0.3 : 0.3));
      groveGroup.add(dress);
    }
  }
  highlightGroup = new THREE.Group();
  groveGroup.add(highlightGroup);
  stateGroup = new THREE.Group();
  groveGroup.add(stateGroup);
  slugMesh = null;
  slugTarget = null;
  tipMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), MAT.tip);
  tipMesh.castShadow = true;
  groveGroup.add(tipMesh);
  scene.add(groveGroup);
  camDist = Math.max(g.cols, g.rows * 1.55) * 1.14 + 1.9;
  camTarget.set(-0.85, 0.1, 0.15);
}

function disposeGroup(grp) {
  grp.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
  });
}

// Thread: a pale tube along the trail, rebuilt on each growth.
function rebuildThread(state) {
  if (threadMesh) {
    groveGroup.remove(threadMesh);
    threadMesh.traverse((obj) => { if (obj.geometry) obj.geometry.dispose(); });
    threadMesh = null;
  }
  const g = state.grove;
  const pts = state.trail.map((t) => {
    const w = worldOf(g, t.x, t.y);
    w.y += 0.09;
    return w;
  });
  if (pts.length === 1) pts.push(pts[0].clone().add(new THREE.Vector3(0.001, 0.02, 0)));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.08);
  const geo = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 6), 0.05, 8, false);
  threadMesh = new THREE.Group();
  const tube = new THREE.Mesh(geo, MAT.thread);
  tube.castShadow = true;
  threadMesh.add(tube);
  // Hyphal nodes where the thread settles on each tile.
  for (const pt of pts) {
    const node = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), MAT.thread);
    node.scale.y = 0.7;
    node.position.copy(pt);
    threadMesh.add(node);
  }
  groveGroup.add(threadMesh);
  const tip = tipOf(state);
  const tw = worldOf(g, tip.x, tip.y);
  tipMesh.position.set(tw.x, tw.y + 0.14, tw.z);
  tipLight.position.copy(tipMesh.position).add(new THREE.Vector3(0, 0.5, 0));
  // Root knots brighten once fed.
  for (const [k, knot] of rootMeshes) {
    const fed = state.fed.has(k);
    knot.userData.core.material = fed ? MAT.rootFed : MAT.rootKnot;
    knot.userData.ring.material = fed ? MAT.rootFed : MAT.rootRing;
  }
}

// Legal-tile highlights: a ring whose colour names the cost, plus
// cost pips. Only legal tiles are lit — never a suggested route.
function rebuildHighlights(state) {
  while (highlightGroup.children.length) {
    const child = highlightGroup.children.pop();
    highlightGroup.remove(child);
    if (child.geometry) child.geometry.dispose();
  }
  if (mode !== 'playing' || state.status !== 'growing') return;
  const g = state.grove;
  for (const move of legalMoves(state)) {
    const w = worldOf(g, move.x, move.y);
    const color = move.tile.nutrient ? 0xf0c268 : move.cost === 2 ? 0xe0a458 : 0xbfe3a8;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.4, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(w.x, w.y + 0.085, w.z);
    ring.userData.pulse = true;
    highlightGroup.add(ring);
    for (let i = 0; i < move.cost; i++) {
      const pip = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 8),
        new THREE.MeshBasicMaterial({ color }));
      pip.position.set(w.x + (i - (move.cost - 1) / 2) * 0.17, w.y + 0.3, w.z);
      pip.userData.pip = true;
      highlightGroup.add(pip);
    }
    if (move.tile.nutrient) {
      const pip = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff3cf }));
      pip.position.set(w.x, w.y + 0.48, w.z);
      pip.userData.pip = true;
      highlightGroup.add(pip);
    }
  }
}

// Binding-system dressing, rebuilt after every growth so the
// board always shows the settled state: spread rot tiles get the
// dark stain + caps, the wet row's dry tiles glisten dark, and
// the slug slides to its tile (animated in the loop).
function rebuildStateDressing(state, snapSlug = false) {
  if (!stateGroup) return;
  while (stateGroup.children.length) {
    const child = stateGroup.children.pop();
    stateGroup.remove(child);
    child.traverse((obj) => { if (obj.geometry) obj.geometry.dispose(); });
  }
  const g = state.grove;
  for (const k of state.rot) {
    const [x, y] = k.split(',').map(Number);
    if (tileAt(g, x, y).rotStain) continue; // stain already dressed
    const dress = rotStainDress(seeded(x * 131 + y * 17 + g.id));
    const w = worldOf(g, x, y);
    dress.position.set(w.x, w.y + 0.01, w.z);
    dress.scale.setScalar(1.25);
    stateGroup.add(dress);
  }
  if (state.wetRow >= 0) {
    for (const tile of g.tiles) {
      if (!tile.dry || tile.y !== state.wetRow) continue;
      if (state.trail.some((t) => t.x === tile.x && t.y === tile.y)) continue;
      const w = worldOf(g, tile.x, tile.y);
      const wet = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92),
        new THREE.MeshStandardMaterial({
          color: 0x4a5d4a, roughness: 0.15, metalness: 0.2,
          transparent: true, opacity: 0.55,
          emissive: 0x1e3a44, emissiveIntensity: 0.6,
        }));
      wet.rotation.x = -Math.PI / 2;
      wet.position.set(w.x, w.y + 0.072, w.z);
      stateGroup.add(wet);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), MAT.sheen);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(w.x, w.y + 0.088, w.z);
      pool.scale.set(1.2, 0.8, 1);
      stateGroup.add(pool);
    }
  }
  if (state.slug) {
    if (!slugMesh) {
      slugMesh = makeSlug(1.65, seeded(g.id * 31));
      groveGroup.add(slugMesh);
      const w = worldOf(g, state.slug.x, state.slug.y);
      slugMesh.position.set(w.x, w.y + 0.02, w.z);
    }
    const w = worldOf(g, state.slug.x, state.slug.y);
    slugTarget = new THREE.Vector3(w.x, w.y + 0.02, w.z);
    if (snapSlug) slugMesh.position.copy(slugTarget);
  } else if (slugMesh) {
    groveGroup.remove(slugMesh);
    slugMesh = null;
    slugTarget = null;
  }
}

const ROW_NAMES = ['northernmost', 'second', 'third', 'fourth', 'southernmost'];
const rowName = (y) => 'the ' + ROW_NAMES[y] + ' row';

function burst(worldPos, color = 0xffd98a, count = 26) {
  if (!settings.flash) return;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const vel = [];
  for (let i = 0; i < count; i++) {
    pos.set([worldPos.x, worldPos.y, worldPos.z], i * 3);
    const ang = Math.random() * Math.PI * 2;
    const sp = 0.5 + Math.random() * 1.3;
    vel.push(new THREE.Vector3(Math.cos(ang) * sp, 1 + Math.random() * 1.6, Math.sin(ang) * sp));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    color, size: 0.085, transparent: true, opacity: 1,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(points);
  bursts.push({ points, vel, life: 0 });
}

function floater(worldPos, text) {
  const v = worldPos.clone().project(camera);
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-v.y * 0.5 + 0.5) * innerHeight) + 'px';
  $('floaters').appendChild(el);
  setTimeout(() => el.remove(), 1450);
}

// ---- game state ------------------------------------------------------
let mode = 'menu'; // menu | playing | paused | ended
let current = null; // { grove, state, par }
// Pars are solver-certified and recorded in physics.js; the
// browser never solves a late grove at load.

// Each system wakes in one grove and binds from there on when
// the grove lists it. Chips name the owner and the countdown —
// a readout must be unambiguously owned by its system.
const WAKES = { rot: 7, rain: 8, slugs: 9 };
const SYSTEM_LABEL = { rot: 'Rot', rain: 'Rain', slugs: 'Slug' };
function renderChips(el, grove = null, state = null) {
  el.innerHTML = '';
  for (const name of Object.keys(SYSTEMS)) {
    const chip = document.createElement('span');
    if (!grove) {
      chip.className = 'chip';
      chip.textContent = SYSTEM_LABEL[name] + ' wakes · grove ' +
        GROVES[WAKES[name] - 1].roman;
    } else if (state && state.systems.has(name)) {
      const n = countdowns(state)[name];
      chip.className = 'chip active ' + name;
      chip.textContent = name === 'rot' ? 'Rot spreads in ' + n
        : name === 'rain'
          ? 'Rain in ' + n + (state.wetRow >= 0 ? ' · ' + rowName(state.wetRow) + ' wet' : '')
          : 'Slug grazes in ' + n;
    } else if (grove.id >= WAKES[name]) {
      chip.className = 'chip quiet';
      chip.textContent = SYSTEM_LABEL[name] + ' · quiet in this grove';
    } else {
      chip.className = 'chip sealed';
      chip.textContent = '? ' + SYSTEM_LABEL[name] + ' · sealed, for now';
    }
    el.appendChild(chip);
  }
}

function readout(text, denied = false) {
  const el = $('readout');
  el.textContent = text;
  el.classList.toggle('denied', denied);
}
let bannerTimer = null;
function banner(text) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.add('hidden'), 1900);
}

function refreshHud() {
  const { grove: g, state, par } = current;
  $('grove-name').textContent = g.name;
  $('grove-sub').textContent = g.sub + ' · Grove ' + g.roman;
  $('hint').textContent = g.hint;
  const sporeEl = $('spore-count');
  sporeEl.textContent = state.spores;
  sporeEl.classList.toggle('low', state.spores <= 3 && state.status === 'growing');
  $('spore-sub').textContent = 'spores · par ' + par;
  const pips = $('root-pips');
  pips.innerHTML = '';
  g.roots.forEach((r) => {
    const pip = document.createElement('span');
    pip.className = 'root-pip' + (state.fed.has(key(r.x, r.y)) ? ' fed' : '');
    pips.appendChild(pip);
  });
  $('root-note').textContent = 'roots fed ' + state.fed.size + ' / ' + g.roots.length;
  $('step-note').textContent = 'growths ' + state.steps;
  renderChips($('rule-chips'), g, state);
}

function startGrove(id) {
  const gr = GROVES.find((x) => x.id === id);
  if (!gr) return false;
  const g = parseGrove(gr);
  current = { grove: g, state: createState(g), par: g.par };
  buildGrove(g);
  mode = 'playing';
  $('menu').classList.add('hidden');
  $('endcard').classList.add('hidden');
  $('hud').classList.remove('hidden');
  rebuildThread(current.state);
  rebuildStateDressing(current.state, true);
  rebuildHighlights(current.state);
  refreshHud();
  readout('The tip glows beside the mother colony. Grow, surveyor.');
  return true;
}

function toMenu() {
  mode = 'menu';
  $('hud').classList.add('hidden');
  $('endcard').classList.add('hidden');
  $('menu').classList.remove('hidden');
  renderMenu();
  // Menu backdrop: grove I with its solver thread already grown.
  const g = parseGrove(GROVES[0]);
  const state = createState(g);
  const sol = solve(g);
  for (const p of sol.path.slice(1)) grow(state, p.x, p.y, sol.par);
  current = { grove: g, state, par: sol.par };
  buildGrove(g);
  rebuildThread(state);
  rebuildStateDressing(state, true);
  rebuildHighlights(state);
}

function endGrove(event) {
  mode = 'ended';
  const { grove: g, state, par } = current;
  const won = state.status === 'won';
  $('end-kicker').textContent = 'Grove ' + g.roman + ' · ' + (won ? 'surveyed' : 'unsurveyed');
  $('end-title').textContent = won ? 'Every root fed' : state.status === 'starved' ? 'The purse is empty' : 'The thread is penned in';
  $('rank-seal').classList.toggle('failed', !won);
  $('rank-letter').textContent = won ? state.rank : '—';
  $('end-body').textContent = won
    ? 'The thread reached all ' + g.roots.length + ' root knots in ' + state.steps +
      ' growths (par ' + par + '), with ' + state.spores + ' spore' +
      (state.spores === 1 ? '' : 's') + ' left in the purse. Plate ' + g.roman + ' is inked.'
    : state.status === 'starved'
      ? 'The spores ran out with ' + (g.roots.length - state.fed.size) +
        ' root knot' + (g.roots.length - state.fed.size === 1 ? '' : 's') +
        ' still hungry. Ochre is dear; amber gives back. Survey anew.'
      : 'The thread grew into a corner it cannot leave — it can never cross itself. ' +
        'Plan the whole route, then survey anew.';
  const next = GROVES.find((x) => x.id === g.id + 1);
  $('end-next').style.display = won && next ? '' : 'none';
  if (won) {
    const prev = best[g.id];
    const order = { S: 3, A: 2, B: 1 };
    if (!prev || order[state.rank] > order[prev]) {
      best[g.id] = state.rank;
      try { localStorage.setItem('mycelium-atlas-best', JSON.stringify(best)); } catch { /* private */ }
    }
    sfx.win();
    banner('Plate ' + g.roman + ' inked — rank ' + state.rank);
    const tip = tipOf(state);
    burst(worldOf(g, tip.x, tip.y).add(new THREE.Vector3(0, 0.4, 0)), 0xffe9b8, 46);
  } else {
    sfx.fail();
    if (settings.shake) camShake = Math.max(camShake, 0.14);
  }
  setTimeout(() => { if (mode === 'ended') $('endcard').classList.remove('hidden'); }, won ? 850 : 650);
}

function tryGrow(x, y) {
  if (mode !== 'playing') return { ok: false };
  const { grove: g, state, par } = current;
  const event = grow(state, x, y, par);
  if (!event.ok) {
    readout(event.denial, true);
    sfx.denied();
    if (settings.shake) camShake = Math.max(camShake, 0.07);
    return event;
  }
  rebuildThread(state);
  rebuildHighlights(state);
  rebuildStateDressing(state);
  refreshHud();
  const w = worldOf(g, x, y);
  burst(w.clone().add(new THREE.Vector3(0, 0.22, 0)), event.fedRoot ? 0xffe9b8 : 0xd8e8b8, event.fedRoot ? 38 : 16);
  sfx.grow(event.fedRoot);
  // Narrate the growth and every system that fired, each named
  // by its owner, in the order they settled.
  const notes = [];
  if (event.fedRoot) {
    sfx.root();
    floater(w.clone().add(new THREE.Vector3(0, 0.7, 0)), 'root fed ' + state.fed.size + '/' + g.roots.length);
    notes.push('A root knot drinks. ' + (g.roots.length - state.fed.size) + ' still hungry.');
  } else if (event.refund) {
    sfx.refund();
    floater(w.clone().add(new THREE.Vector3(0, 0.7, 0)), '+1 spore');
    notes.push('Amber nutrient — a spore returns to the purse.');
  } else if (event.seed && !state.systems.size) {
    notes.push(event.seed === 'rot'
      ? 'A dark rot stain — quiet, for now. The season has not woken it.'
      : event.seed === 'rain'
        ? 'Rain sheen on the moss — a shower passed here, and may again.'
        : 'A slug\'s silver trail — it only watches, for now.');
  } else if (event.wet) {
    floater(w.clone().add(new THREE.Vector3(0, 0.7, 0)), 'wet ochre · 1');
    notes.push('Rain-wet ochre, cheap while this row is wet. The purse holds ' + state.spores + '.');
  } else if (event.dry) {
    floater(w.clone().add(new THREE.Vector3(0, 0.7, 0)), '−2 spores');
    notes.push('Dry ochre, dear ground. The purse holds ' + state.spores + '.');
  } else {
    notes.push(state.spores <= 3
      ? 'The purse is light — ' + state.spores + ' spore' + (state.spores === 1 ? '' : 's') + ' left.'
      : 'The thread lengthens over the moss.');
  }
  for (const sys of event.systems) {
    if (sys.type === 'rain') {
      sfx.rain();
      if (sys.wetRow >= 0) {
        banner('Rain — ' + rowName(sys.wetRow) + ' is wet');
        for (const tile of g.tiles)
          if (tile.dry && tile.y === sys.wetRow)
            burst(worldOf(g, tile.x, tile.y).add(new THREE.Vector3(0, 0.55, 0)), 0x9fc4c8, 12);
        notes.push('Rain: a shower wets ' + rowName(sys.wetRow) +
          ' — dry ochre there costs 1 until the next shower.');
      } else {
        notes.push('Rain: a shower passes, but no dry ochre remains to wet.');
      }
    } else if (sys.type === 'rot') {
      if (sys.tiles.length) {
        sfx.rot();
        for (const t of sys.tiles)
          burst(worldOf(g, t.x, t.y).add(new THREE.Vector3(0, 0.3, 0)), 0x8a5a68, 18);
        notes.push('Rot spreads to ' + sys.tiles.length + ' new tile' +
          (sys.tiles.length === 1 ? '' : 's') + ' — dark ground the thread cannot enter.');
      } else {
        notes.push('Rot stirs, but finds no new ground.');
      }
    } else if (sys.type === 'slug') {
      sfx.slug();
      if (sys.action === 'graze') {
        const sw = worldOf(g, sys.severed.x, sys.severed.y);
        burst(sw.clone().add(new THREE.Vector3(0, 0.35, 0)), 0xc9a877, 30);
        floater(sw.clone().add(new THREE.Vector3(0, 0.8, 0)), 'severed');
        for (const t of sys.withered)
          burst(worldOf(g, t.x, t.y).add(new THREE.Vector3(0, 0.25, 0)), 0xa8a890, 10);
        notes.push('The slug grazes: it severs the old thread' +
          (sys.withered.length
            ? ' and ' + sys.withered.length + ' tile' + (sys.withered.length === 1 ? '' : 's') +
              ' beyond wither' + (sys.withered.length === 1 ? 's' : '') + ' away. The tip retreats.'
            : '. The tip retreats.'));
        if (settings.shake) camShake = Math.max(camShake, 0.1);
      } else if (sys.action === 'slide') {
        notes.push('The slug slides toward the thread, hunting the old growth.');
      } else {
        notes.push('The slug waits, penned in by stone and rot.');
      }
    }
  }
  if (event.rotWarning && state.status === 'growing')
    notes.push('Rot creeps beside the tip — it spreads again in ' + countdowns(state).rot + '.');
  readout(notes.join(' '));
  if (state.status !== 'growing') endGrove(event);
  return event;
}

function growDir(dx, dy) {
  if (!current) return { ok: false };
  const tip = tipOf(current.state);
  return tryGrow(tip.x + dx, tip.y + dy);
}

// ---- menu ------------------------------------------------------------
function renderMenu() {
  const nextUp = GROVES.find((gr) => !best[gr.id]) || GROVES[0];
  const begin = $('begin-btn');
  begin.innerHTML = '<span>' + (best[nextUp.id] || nextUp.id === 1 && !Object.keys(best).length
    ? 'Begin the survey' : 'Continue the survey') + ' — Plate ' + nextUp.roman +
    ': ' + nextUp.name + '</span><kbd>↵</kbd>';
  begin.onclick = () => { sfx.click(); startGrove(nextUp.id); };
  const list = $('grove-list');
  list.innerHTML = '';
  for (const gr of GROVES) {
    const btn = document.createElement('button');
    btn.className = 'grove-entry';
    const sys = (parseGrove(gr).systems || [])
      .map((s) => SYSTEM_LABEL[s].toLowerCase()).join(' · ');
    btn.innerHTML = '<span class="roman">' + gr.roman + '</span>' +
      '<span class="gname">' + gr.name +
      (sys ? '<span class="gsys">' + sys + '</span>' : '') + '</span>' +
      (best[gr.id] ? '<span class="best">rank ' + best[gr.id] + '</span>' : '');
    btn.addEventListener('click', () => { sfx.click(); startGrove(gr.id); });
    list.appendChild(btn);
  }
  for (const gr of SEALED_GROVES) {
    const btn = document.createElement('button');
    btn.className = 'grove-entry sealed';
    btn.innerHTML = '<span class="roman">' + gr.roman + '</span>' +
      '<span class="gname">' + gr.name + ' · sealed</span>';
    btn.addEventListener('click', () => banner('Plate ' + gr.roman + ' awaits its season.'));
    list.appendChild(btn);
  }
  renderChips($('menu-chips'));
}

// ---- input -------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function pickTile(ev) {
  pointer.x = (ev.clientX / innerWidth) * 2 - 1;
  pointer.y = -(ev.clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(tileMeshes, false);
  return hits.length ? hits[0].object.userData.tile : null;
}
canvas.addEventListener('pointermove', (ev) => {
  if (mode !== 'playing' || !current) return;
  const tile = pickTile(ev);
  canvas.style.cursor = tile && !denial(current.state, tile.x, tile.y) ? 'pointer' : 'default';
  if (tile && !denial(current.state, tile.x, tile.y)) {
    const st = current.state;
    const cost = tileCost(tile, st.wetRow);
    readout(tile.root ? 'A root knot — grow here to feed it (' + cost + ' spore).'
      : tile.nutrient ? 'Amber nutrient — costs 1, refunds 1.'
      : tile.dry && tile.y === st.wetRow
        ? 'Rain-wet ochre — 1 spore while this row is wet.'
      : tile.dry ? 'Dry ochre — 2 spores to grow here.'
      : tile.rotStain && !st.systems.has('rot')
        ? 'A rot stain — inert moss, 1 spore. Quiet, for now.'
      : tile.rainSheen ? st.systems.has('rain')
        ? 'Rain sheen — showers wet the driest row every 4th growth.'
        : 'Rain sheen — wet moss, 1 spore. A shower passed here.'
      : tile.slugTrail ? st.systems.has('slugs')
        ? 'A slug trail — the grazer severs old thread every 4th growth.'
        : 'A slug trail — silvered moss, 1 spore. It only watches.'
      : 'Moss — 1 spore to grow here.');
  }
});
canvas.addEventListener('pointerdown', (ev) => {
  if (mode !== 'playing' || !current) return;
  const tile = pickTile(ev);
  if (tile) tryGrow(tile.x, tile.y);
});

document.addEventListener('keydown', (ev) => {
  const k = ev.key;
  if (k === 'm' || k === 'M') { toggleMute(); return; }
  if (mode === 'menu') return;
  if (k === 'Escape') { toMenu(); return; }
  if (k === 'p' || k === 'P') { togglePause(); return; }
  if (((k === 'R' || k === 'r') && ev.shiftKey) || k === 'Backspace') {
    ev.preventDefault();
    if (current) startGrove(current.grove.id);
    return;
  }
  if (mode === 'ended' && k === 'Enter') {
    const next = GROVES.find((x) => x.id === current.grove.id + 1);
    if (current.state.status === 'won' && next) startGrove(next.id);
    else startGrove(current.grove.id);
    return;
  }
  if (mode !== 'playing') return;
  const dirs = {
    ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
    ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
    ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  };
  if (dirs[k]) { ev.preventDefault(); growDir(dirs[k][0], dirs[k][1]); }
});

function togglePause() {
  if (mode === 'playing') {
    mode = 'paused';
    banner('The survey rests');
    readout('Paused. Press P to grow on.');
  } else if (mode === 'paused') {
    mode = 'playing';
    readout('The tip glows again.');
  }
}
function toggleMute() {
  settings.muted = !settings.muted;
  saveSettings();
  $('mute-btn').querySelector('span').textContent = settings.muted ? 'Muted' : 'Sound';
  if (mode === 'playing') readout(settings.muted ? 'The wood falls quiet.' : 'Birdsong returns.');
}

$('restart-btn').addEventListener('click', () => { if (current) startGrove(current.grove.id); });
$('pause-btn').addEventListener('click', togglePause);
$('mute-btn').addEventListener('click', toggleMute);
$('menu-btn').addEventListener('click', toMenu);
$('end-next').addEventListener('click', () => startGrove(current.grove.id + 1));
$('end-replay').addEventListener('click', () => startGrove(current.grove.id));
$('end-menu').addEventListener('click', toMenu);

// Settings wiring.
const shakeBox = $('set-shake'), flashBox = $('set-flash'), volSlider = $('set-volume');
shakeBox.checked = settings.shake;
flashBox.checked = settings.flash;
volSlider.value = Math.round(settings.volume * 100);
if (settings.muted) $('mute-btn').querySelector('span').textContent = 'Muted';
shakeBox.addEventListener('change', () => { settings.shake = shakeBox.checked; saveSettings(); });
flashBox.addEventListener('change', () => { settings.flash = flashBox.checked; saveSettings(); });
volSlider.addEventListener('input', () => { settings.volume = volSlider.value / 100; saveSettings(); });

// ---- resize / loop -----------------------------------------------------
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  // Camera: gentle sway on the menu plate, settled while surveying.
  const sway = mode === 'menu' ? Math.sin(t * 0.16) * 0.055 : Math.sin(t * 0.1) * 0.012;
  const elev = 0.86;
  camShake = Math.max(0, camShake - dt * 0.55);
  const shakeX = camShake ? (Math.random() - 0.5) * camShake : 0;
  const shakeY = camShake ? (Math.random() - 0.5) * camShake : 0;
  const fit = camera.aspect < 1.35 ? Math.min(1.9, 1.35 / camera.aspect) : 1;
  const dist = camDist * fit;
  camera.position.set(
    camTarget.x + Math.sin(sway) * dist + shakeX,
    camTarget.y + Math.sin(elev) * dist * 0.72 + shakeY,
    camTarget.z + Math.cos(sway) * dist * 0.78);
  camera.lookAt(camTarget);
  // Thread pulse + tip breathing (calmed when flashing is off).
  const pulse = settings.flash ? 0.5 + Math.sin(t * 2.6) * 0.22 : 0.5;
  MAT.thread.emissiveIntensity = pulse;
  MAT.rootKnot.emissiveIntensity = settings.flash ? 0.95 + Math.sin(t * 3.1) * 0.3 : 0.95;
  if (tipMesh) {
    const s = settings.flash ? 1 + Math.sin(t * 3.4) * 0.16 : 1;
    tipMesh.scale.setScalar(s);
    tipLight.intensity = settings.flash ? 6 + Math.sin(t * 3.4) * 1.6 : 6;
  }
  if (highlightGroup) {
    for (const child of highlightGroup.children) {
      if (child.userData.pulse) {
        const s = settings.flash ? 1 + Math.sin(t * 3.8) * 0.13 : 1;
        child.scale.setScalar(s);
      } else if (child.userData.pip && settings.flash) {
        child.position.y += Math.sin(t * 3.8 + child.position.x * 4) * 0.0009;
      }
    }
  }
  // The slug glides toward its tile, head first.
  if (slugMesh && slugTarget) {
    const delta = slugTarget.clone().sub(slugMesh.position);
    if (delta.lengthSq() > 0.0004) {
      slugMesh.position.add(delta.multiplyScalar(Math.min(1, dt * 3.2)));
      slugMesh.rotation.y = Math.atan2(-delta.z, delta.x);
    }
  }
  // Fireflies drift.
  for (let i = 0; i < FLIES; i++) {
    const f = flySeed[i];
    flyPos[i * 3] = f.x + Math.sin(t * f.s + f.p) * 0.9;
    flyPos[i * 3 + 1] = f.y + Math.sin(t * f.s * 1.4 + f.p * 2) * 0.35;
    flyPos[i * 3 + 2] = f.z + Math.cos(t * f.s * 0.8 + f.p) * 0.7;
  }
  flyGeo.attributes.position.needsUpdate = true;
  flies.material.opacity = settings.flash ? 0.65 + Math.sin(t * 1.7) * 0.25 : 0.5;
  // Spore bursts.
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life += dt;
    const pos = b.points.geometry.attributes.position;
    for (let j = 0; j < b.vel.length; j++) {
      b.vel[j].y -= dt * 1.5;
      pos.array[j * 3] += b.vel[j].x * dt;
      pos.array[j * 3 + 1] += b.vel[j].y * dt;
      pos.array[j * 3 + 2] += b.vel[j].z * dt;
    }
    pos.needsUpdate = true;
    b.points.material.opacity = Math.max(0, 1 - b.life / 0.95);
    if (b.life > 0.95) {
      scene.remove(b.points);
      b.points.geometry.dispose();
      b.points.material.dispose();
      bursts.splice(i, 1);
    }
  }
  renderer.render(scene, camera);
}

// ---- boot ---------------------------------------------------------------
const levelParam = parseInt(params.get('level') || '', 10);
if (levelParam >= 1 && levelParam <= GROVES.length) startGrove(levelParam);
else toMenu();
animate();

// Test hook (mirrors recent games; not in player-facing UI).
window.__atlas = {
  version: VERSION,
  unlock: UNLOCK,
  mode: () => mode,
  state: () => current ? {
    grove: current.grove.id,
    roman: current.grove.roman,
    status: current.state.status,
    steps: current.state.steps,
    spores: current.state.spores,
    fed: current.state.fed.size,
    roots: current.grove.roots.length,
    par: current.par,
    rank: current.state.rank,
    tip: { ...tipOf(current.state) },
    trail: current.state.trail.map((t) => ({ ...t })),
    systems: [...current.state.systems],
    rot: [...current.state.rot],
    wetRow: current.state.wetRow,
    slug: current.state.slug ? { ...current.state.slug } : null,
    countdowns: countdowns(current.state),
  } : null,
  legal: () => current ? legalMoves(current.state).map((m) => ({ x: m.x, y: m.y, cost: m.cost })) : [],
  start: (id) => startGrove(id),
  growTo: (x, y) => tryGrow(x, y),
  growDir: (dx, dy) => growDir(dx, dy),
  menu: () => toMenu(),
  settings: () => ({ ...settings }),
  systems: SYSTEMS,
};
