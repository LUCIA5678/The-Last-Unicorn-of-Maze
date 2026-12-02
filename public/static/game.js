import * as THREE from 'three';

// ---------- Configuration ----------
const S = 2;                    // world units per maze tile
const COLS = 27;
const ROWS = 27;
const START = { x: 1, y: 1 };
const EXIT = { x: COLS - 2, y: ROWS - 2 };
const PLAYER_RADIUS = 0.28;     // tile units
const PLAYER_SPEED = 2.6;       // tiles per second
const TURN_SPEED = 2.2;         // radians per second
const EYE_H = 1.3;              // unicorn eye height (world units)
const INTERACT_RANGE = 2.2;     // tile units
const SHARD_RANGE = 0.9;        // tile units
const FAIRY_COOLDOWN = 7;
const TAU = Math.PI * 2;
const MODES = ['unicorn', 'chase', 'map'];
const MODE_LABELS = { unicorn: 'Unicorn view', chase: 'Chase view', map: 'Map view' };

const DIRS = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
const DIR_WORDS = { N: 'north', E: 'east', S: 'south', W: 'west' };

// Hidden reliability: "truth" is the chance a fairy tells the real way.
// Visual clue: the deceiver's light stutters.
const FAIRY_DEFS = [
  { name: 'Lumen', type: 'honest', label: 'Honest', truth: 0.9, rgb: [235, 242, 255], flicker: false },
  { name: 'Sable', type: 'deceiver', label: 'Deceiver', truth: 0.15, rgb: [178, 120, 255], flicker: true },
  { name: 'Vesper', type: 'fickle', label: 'Fickle', truth: 0.5, rgb: [110, 180, 255], flicker: false },
];

const SPEECH = {
  honest: (d) => `The gate lies ${d}, little one. Go, and do not look back.`,
  deceiver: (d) => `Trust me, sweet thing. Go ${d}. The gate is ${d}. I swear it.`,
  fickle: (d) => `Hmm... ${d}? Or not? Oh, go ${d}, go!`,
};

// ---------- Story ----------
const STORY = {
  intro: {
    honest: 'Lumen: "I was not always a light in this hollow. Walk with me, and I will try to tell you true."',
    deceiver: 'Sable: "Oh, a unicorn! So bright, so lost. Let me guide you, darling."',
    fickle: 'Vesper: "Don\'t look at me like that. I\'m not sure which of us is more lost."',
  },
  memory: {
    honest: { title: 'Lumen', text: 'The honest fairy wears a scar where a silver lantern once held her. She says the hollow\'s queen put her there for telling the truth.' },
    deceiver: { title: 'Sable', text: 'Sable\'s light stutters like a dying candle. She laughs whenever you thank her.' },
    fickle: { title: 'Vesper', text: 'Vesper changes her mind as often as the fog changes shape. Her words never land in the same place twice.' },
  },
  shard1: { title: 'The First Shard', text: 'The silver shard hums against your horn. For a moment you remember a meadow, and then you do not.' },
  shard3: { title: 'Three Shards', text: 'The fog thins a little. Far off, a pale arch shows through the trees. It may be the gate.' },
  misled: { title: 'A Lie Followed', text: 'You walked into the trees on a fairy\'s word. Somewhere behind you, someone laughs softly.' },
  confession: 'Vesper: "Stop! Sable is not helping you. Every shard you carry, she drinks. Ask her the way and she always points deeper. I... I am sorry. Ask me again, and I will point true."',
  confessionMemory: { title: 'Vesper Confesses', text: 'Vesper weeps silver. Sable is not guiding you. She drinks the light from every shard you carry, and every lie you follow makes her brighter.' },
  lumenBond: 'Lumen: "You listen, and you walk where I point. Few do. Take this warmth."',
  lumenBondMemory: { title: 'Lumen\'s Warmth', text: 'Lumen wraps a little of her light around you. The dark keeps its distance for a while.' },
};

const ENDINGS = {
  truth: { title: 'The Silver Gate Opens', text: 'Vesper\'s confession was true, and you believed it. Lumen waits beyond the arch, her light steady. Together you step through.', verdict: 'You heard the honest voices beneath the lies.' },
  feast: { title: 'The Gate Was Sable\'s Mouth', text: 'The silver gate swallows your light and gives back only a smile. Sable\'s laughter follows you out of the hollow, and the dark is hungrier than before.', verdict: 'Sable\'s lies came easily to you. Some doors only open for those who doubt.' },
  named: { title: 'Your Name Returns', text: 'The gate hums with a voice you almost know. Argent, the name the hollow took from you, returns in a whisper. You are free, though you are not sure who guided you.', verdict: 'You escaped, but the hollow still holds questions. Perhaps the fairies never lied outright. Perhaps they only wanted you to choose.' },
};

function pickEnding() {
  const s = state;
  if (s.flags.vesperConfessed && s.misled <= 1) return ENDINGS.truth;
  if (s.misled >= 3) return ENDINGS.feast;
  return ENDINGS.named;
}

const WHISPERS = [
  'Behind the twisted trees, something is counting your steps.',
  'The bright ones are not always kind.',
  'Keep your horn low. Light draws them.',
  'Did you hear that? No. Keep walking.',
  'The mushrooms remember who passed this way.',
  'Another unicorn lost her name in here.',
  'Lumen smiles. Sable smiles wider.',
  'The fog is thicker where the lies are closest.',
];

const MUSHROOM_PALETTE = [
  { rgb: [180, 90, 255] },
  { rgb: [90, 170, 255] },
  { rgb: [190, 215, 255] },
];

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
const fmtTime = (sec) => {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};
const dreadWord = (d) => (d < 25 ? 'Calm' : d < 50 ? 'Uneasy' : d < 75 ? 'Dread' : 'Terror');
const colorRGB = (rgb) => new THREE.Color().setStyle(`rgb(${rgb.join(',')})`);

// ---------- Renderer, scene, camera ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene();
const BG = new THREE.Color('#07040f');
scene.background = BG;
scene.fog = new THREE.FogExp2(BG, 0.07);
const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 140);
let W = 0;
let H = 0;
let DPR = 1;

function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  DPR = Math.min(2, window.devicePixelRatio || 1);
  renderer.setPixelRatio(DPR);
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- Lights ----------
scene.add(new THREE.HemisphereLight('#4a3a80', '#06040c', 0.35));
const moon = new THREE.DirectionalLight('#9fb4ff', 0.45);
moon.position.set(-20, 40, 15);
scene.add(moon);
// The unicorn's horn: the only real light source in the dark
const hornLight = new THREE.PointLight('#bfe6ff', 3, 18, 1.4);
scene.add(hornLight);
// The silver gate's glow
const exitLight = new THREE.PointLight('#cfe0ff', 3, 20, 1.5);
scene.add(exitLight);

// ---------- Shared textures, geometry, materials ----------
function makeRadialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = makeRadialTexture([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
const blobTex = makeRadialTexture([[0, 'rgba(0,0,0,0.85)'], [0.5, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]);
const puffTex = makeRadialTexture([[0, 'rgba(255,255,255,0.6)'], [0.5, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']]);

function makeFloorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#120b22';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 140; i++) {
    g.fillStyle = `rgba(${(rand(20, 60)) | 0},${(rand(20, 40)) | 0},${(rand(60, 120)) | 0},${rand(0.08, 0.25)})`;
    g.beginPath();
    g.arc(rand(0, 256), rand(0, 256), rand(4, 26), 0, TAU);
    g.fill();
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(200,210,235,${rand(0.03, 0.09)})`;
    g.fillRect(rand(0, 256), rand(0, 256), 1.5, 1.5);
  }
  g.strokeStyle = 'rgba(0,0,0,0.5)';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set((COLS * S) / 4, (ROWS * S) / 4);
  t.anisotropy = 4;
  return t;
}

// Gnarled trunks: a tapered cylinder with a sine twist
function twist(geo, amp, freq) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) + Math.sin(y * freq) * amp);
    pos.setZ(i, pos.getZ(i) + Math.cos(y * freq * 0.8) * amp);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const trunkGeo = twist(new THREE.CylinderGeometry(0.14, 0.3, 3.6, 7, 6).translate(0, 1.8, 0), 0.12, 1.3);
const branchGeo = new THREE.CylinderGeometry(0.03, 0.1, 1.2, 5).translate(0, 0.6, 0);
const stemGeo = new THREE.CylinderGeometry(0.035, 0.05, 0.5, 6).translate(0, 0.25, 0);
const capGeo = new THREE.SphereGeometry(0.3, 12, 8);
const crystalGeo = new THREE.OctahedronGeometry(0.42);
const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 3.4, 10).translate(0, 1.7, 0);
const archGeo = new THREE.TorusGeometry(0.95, 0.1, 8, 24, Math.PI);
const gateGlowGeo = new THREE.PlaneGeometry(1.7, 3.1).translate(0, 1.55, 0);
const wingGeoL = new THREE.PlaneGeometry(0.55, 0.32).translate(0.275, 0, 0);
const wingGeoR = new THREE.PlaneGeometry(0.55, 0.32).translate(-0.275, 0, 0);

const trunkMat = new THREE.MeshStandardMaterial({ color: '#1b1130', roughness: 0.85, metalness: 0.2, emissive: '#0c0618', emissiveIntensity: 0.6 });
const floorMat = new THREE.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.95, metalness: 0 });
const capMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45, emissive: '#3a1d66', emissiveIntensity: 0.9 });
const stemMat = new THREE.MeshStandardMaterial({ color: '#c9d1e6', roughness: 0.6, emissive: '#222a44', emissiveIntensity: 0.4 });
const crystalMat = new THREE.MeshStandardMaterial({ color: '#9fb4ff', roughness: 0.15, metalness: 0.3, emissive: '#3b4fb8', emissiveIntensity: 0.9 });
const pillarMat = new THREE.MeshStandardMaterial({ color: '#c9d1e6', roughness: 0.35, metalness: 0.7, emissive: '#1a2240', emissiveIntensity: 0.5 });
const gateGlowMat = new THREE.MeshBasicMaterial({ color: '#c9d8ff', transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });

const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(COLS * S, ROWS * S), floorMat);
floorMesh.rotation.x = -Math.PI / 2;
floorMesh.position.set((COLS * S) / 2, 0, (ROWS * S) / 2);
scene.add(floorMesh);

// ---------- World state ----------
let grid = null;      // grid[y][x]: 1 = twisted tree (wall), 0 = open ground
let dist = null;      // BFS distance to the exit
let mushrooms = [];
let crystals = [];
let fogPuffs = [];
let fairies = [];
let unicorn = null;
let player = null;
let state = null;
let mode = 'unicorn';
const view = { pitch: 0, zoom: 4.4, yaw: 0 };
const keys = new Set();
const worldGroup = new THREE.Group();
scene.add(worldGroup);
const dummy = new THREE.Object3D();

// ---------- Maze generation ----------
function generateMaze(cols, rows) {
  const g = Array.from({ length: rows }, () => Array(cols).fill(1));
  const stack = [[1, 1]];
  g[1][1] = 0;
  const steps = [[0, -2], [2, 0], [0, 2], [-2, 0]];
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const opts = steps
      .map(([dx, dy]) => [x + dx, y + dy, dx, dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && g[ny][nx] === 1);
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const [nx, ny, dx, dy] = opts[(Math.random() * opts.length) | 0];
    g[y + dy / 2][x + dx / 2] = 0;
    g[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  // Knock out a few walls to create loops (more confusing, less tree-like)
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (g[y][x] === 1 && Math.random() < 0.06) {
        const h = g[y][x - 1] === 0 && g[y][x + 1] === 0;
        const v = g[y - 1][x] === 0 && g[y + 1][x] === 0;
        if (h || v) g[y][x] = 0;
      }
    }
  }
  return g;
}

function computeDistances(g, tx, ty) {
  const d = g.map((row) => row.map(() => Infinity));
  const q = [[tx, ty]];
  d[ty][tx] = 0;
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of Object.values(DIRS)) {
      const nx = x + dx;
      const ny = y + dy;
      if (g[ny] && g[ny][nx] === 0 && d[ny][nx] === Infinity) {
        d[ny][nx] = d[y][x] + 1;
        q.push([nx, ny]);
      }
    }
  }
  return d;
}

function isOpen(x, y) {
  return y >= 0 && y < ROWS && x >= 0 && x < COLS && grid[y][x] === 0;
}

function openDirs(tx, ty) {
  return Object.keys(DIRS).filter((k) => isOpen(tx + DIRS[k][0], ty + DIRS[k][1]));
}

// The true first step from a tile along the shortest route to the exit
function trueDirFrom(tx, ty) {
  const d = dist[ty][tx];
  if (!isFinite(d) || d === 0) return null;
  for (const k of Object.keys(DIRS)) {
    const nx = tx + DIRS[k][0];
    const ny = ty + DIRS[k][1];
    if (isOpen(nx, ny) && dist[ny][nx] === d - 1) return k;
  }
  return null;
}

function dirFromDelta(dx, dy) {
  for (const k of Object.keys(DIRS)) {
    if (DIRS[k][0] === dx && DIRS[k][1] === dy) return k;
  }
  return null;
}

function randomOpenTile(minFromStart = 0, minFromExit = 0) {
  for (let tries = 0; tries < 5000; tries++) {
    const x = 1 + ((Math.random() * (COLS - 2)) | 0);
    const y = 1 + ((Math.random() * (ROWS - 2)) | 0);
    if (!isOpen(x, y)) continue;
    if (manhattan(x, y, START.x, START.y) < minFromStart) continue;
    if (manhattan(x, y, EXIT.x, EXIT.y) < minFromExit) continue;
    return { x, y };
  }
  return { x: START.x, y: START.y };
}

// ---------- Unicorn (procedural 3D model, faces +Z in local space) ----------
function buildUnicorn() {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);
  group.scale.setScalar(0.72);

  const coat = new THREE.MeshStandardMaterial({ color: '#e9edf8', roughness: 0.5, metalness: 0.1, emissive: '#1a2140', emissiveIntensity: 0.5 });
  const silver = new THREE.MeshStandardMaterial({ color: '#aab4cf', roughness: 0.35, metalness: 0.6 });
  const mane = new THREE.MeshStandardMaterial({ color: '#7a45b8', roughness: 0.6, emissive: '#2a0f4a', emissiveIntensity: 0.6 });
  const hoof = new THREE.MeshStandardMaterial({ color: '#150f20', roughness: 0.8 });
  const hornMat = new THREE.MeshBasicMaterial({ color: '#b8f2ff' });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#7fe7ff' });

  const add = (geo, mat, pos, rot, sc) => {
    const m = new THREE.Mesh(geo, mat);
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    if (sc) m.scale.set(sc[0], sc[1], sc[2]);
    rig.add(m);
    return m;
  };

  // Body, neck, head, muzzle
  add(new THREE.SphereGeometry(1, 20, 14), coat, [0, 1.15, 0], null, [0.5, 0.5, 0.95]);
  add(new THREE.CylinderGeometry(0.2, 0.3, 0.95, 10), coat, [0, 1.45, 0.55], [0.55, 0, 0]);
  add(new THREE.SphereGeometry(1, 16, 12), coat, [0, 1.92, 1.0], null, [0.24, 0.24, 0.36]);
  add(new THREE.SphereGeometry(1, 12, 10), coat, [0, 1.84, 1.2], null, [0.16, 0.14, 0.2]);

  // Spiral-less glowing horn with a light halo at the tip
  add(new THREE.ConeGeometry(0.05, 0.6, 10), hornMat, [0, 2.25, 1.12], [0.45, 0, 0]);
  const hornGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#9fe9ff', transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
  hornGlow.position.set(0, 2.52, 1.27);
  hornGlow.scale.setScalar(0.9);
  rig.add(hornGlow);

  // Ears, eyes
  add(new THREE.ConeGeometry(0.05, 0.22, 6), coat, [-0.1, 2.12, 0.92], [0, 0, 0.35]);
  add(new THREE.ConeGeometry(0.05, 0.22, 6), coat, [0.1, 2.12, 0.92], [0, 0, -0.35]);
  add(new THREE.SphereGeometry(0.035, 8, 6), eyeMat, [-0.12, 1.95, 1.2]);
  add(new THREE.SphereGeometry(0.035, 8, 6), eyeMat, [0.12, 1.95, 1.2]);

  // Violet mane along the neck
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    add(new THREE.SphereGeometry(0.1, 8, 6), mane, [0, 1.65 + 0.4 * t, 0.42 + 0.36 * t - 0.12], null, [0.6, 1.3, 0.6]);
  }
  // Flowing violet tail
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    add(new THREE.SphereGeometry(0.16 - 0.04 * t, 8, 6), mane, [0, 1.25 - 0.55 * t, -0.75 - 0.35 * t]);
  }

  // Four legs with diagonal trot pairs
  const legGeo = new THREE.CylinderGeometry(0.07, 0.05, 0.95, 7).translate(0, -0.475, 0);
  const hoofGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.14, 8);
  const legs = [];
  for (const [x, z, ph] of [[-0.22, 0.6, 0], [0.22, 0.6, Math.PI], [-0.22, -0.6, Math.PI], [0.22, -0.6, 0]]) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.95, z);
    pivot.add(new THREE.Mesh(legGeo, silver));
    const h = new THREE.Mesh(hoofGeo, hoof);
    h.position.y = -0.93;
    pivot.add(h);
    rig.add(pivot);
    legs.push({ pivot, ph });
  }

  // Soft shadow blob on the ground
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: blobTex, color: '#000000', transparent: true, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  group.add(blob);

  scene.add(group);
  unicorn = { group, rig, legs };
}

// ---------- Fairies (created once, positioned per run) ----------
function makeFairies() {
  fairies = FAIRY_DEFS.map((def) => {
    const col = colorRGB(def.rgb);
    const group = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: col }));
    const wingMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const wingL = new THREE.Group();
    wingL.position.x = 0.05;
    wingL.add(new THREE.Mesh(wingGeoL, wingMat));
    const wingR = new THREE.Group();
    wingR.position.x = -0.05;
    wingR.add(new THREE.Mesh(wingGeoR, wingMat));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(1.8);
    const light = new THREE.PointLight(col, 1.2, 6, 2);
    group.add(core, wingL, wingR, glow, light);
    scene.add(group);
    return {
      def, group, core, wingL, wingR, glow, light,
      x: 0, y: 0, home: { x: 0, y: 0 }, ph: 0,
      pending: null, cooldown: 0, truth: def.truth, met: false, record: { t: 0, f: 0 },
    };
  });
}

// ---------- Per-run world (trees, mushrooms, crystals, gate, fog) ----------
function clearWorld() {
  worldGroup.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.isSprite) o.material.dispose();
  });
  worldGroup.clear();
}

function buildWorld() {
  clearWorld();

  // Trees on every wall tile
  const walls = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (grid[y][x] === 1) walls.push([x, y]);
  const n = walls.length * 3;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
  const branches = new THREE.InstancedMesh(branchGeo, trunkMat, n);
  let i = 0;
  for (const [x, y] of walls) {
    for (let k = 0; k < 3; k++) {
      const px = (x + rand(0.2, 0.8)) * S;
      const pz = (y + rand(0.2, 0.8)) * S;
      const sc = rand(0.85, 1.25);
      dummy.position.set(px, 0, pz);
      dummy.rotation.set(rand(-0.12, 0.12), rand(0, TAU), rand(-0.12, 0.12));
      dummy.scale.set(sc * rand(0.9, 1.1), sc, sc * rand(0.9, 1.1));
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + rand(-0.2, 0.2), rand(1.6, 2.6), pz + rand(-0.2, 0.2));
      dummy.rotation.set(rand(-0.9, 0.9), rand(0, TAU), rand(-0.9, 0.9));
      const bs = rand(0.7, 1.1);
      dummy.scale.set(bs, bs, bs);
      dummy.updateMatrix();
      branches.setMatrixAt(i, dummy.matrix);
      i++;
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  branches.instanceMatrix.needsUpdate = true;
  worldGroup.add(trunks, branches);

  // Glowing mushrooms
  mushrooms = [];
  for (let k = 0; k < 400 && mushrooms.length < 56; k++) {
    const t = randomOpenTile(2, 0);
    const p = MUSHROOM_PALETTE[(Math.random() * MUSHROOM_PALETTE.length) | 0];
    mushrooms.push({ x: t.x + rand(0.2, 0.8), y: t.y + rand(0.2, 0.8), rgb: p.rgb, s: rand(0.8, 1.2), ph: rand(0, TAU) });
  }
  const stems = new THREE.InstancedMesh(stemGeo, stemMat, mushrooms.length);
  const caps = new THREE.InstancedMesh(capGeo, capMat, mushrooms.length);
  mushrooms.forEach((m, idx) => {
    dummy.position.set(m.x * S, 0, m.y * S);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(m.s, m.s, m.s);
    dummy.updateMatrix();
    stems.setMatrixAt(idx, dummy.matrix);
    dummy.position.set(m.x * S, 0.5 * m.s, m.y * S);
    dummy.scale.set(m.s, m.s * 0.6, m.s);
    dummy.updateMatrix();
    caps.setMatrixAt(idx, dummy.matrix);
    caps.setColorAt(idx, colorRGB(m.rgb));
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: colorRGB(m.rgb), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.position.set(m.x * S, 0.5 * m.s, m.y * S);
    sprite.scale.setScalar(2.4);
    m.sprite = sprite;
    worldGroup.add(sprite);
  });
  caps.instanceMatrix.needsUpdate = true;
  if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
  worldGroup.add(stems, caps);

  // Silver crystals
  crystals = [];
  for (let k = 0; k < 400 && crystals.length < 8; k++) {
    const t = randomOpenTile(10, 3);
    const mesh = new THREE.Mesh(crystalGeo, crystalMat);
    mesh.scale.set(0.85, 2.2, 0.85);
    mesh.position.set((t.x + 0.5) * S, 1.0, (t.y + 0.5) * S);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: colorRGB([150, 190, 255]), transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(3.2);
    sprite.position.copy(mesh.position);
    worldGroup.add(mesh, sprite);
    crystals.push({ x: t.x + 0.5, y: t.y + 0.5, mesh, sprite, ph: rand(0, TAU), taken: false });
  }

  // The silver gate
  const gate = new THREE.Group();
  gate.position.set((EXIT.x + 0.5) * S, 0, (EXIT.y + 0.5) * S);
  for (const x of [-0.95, 0.95]) {
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.x = x;
    gate.add(p);
  }
  const arch = new THREE.Mesh(archGeo, pillarMat);
  arch.position.y = 3.4;
  gate.add(arch);
  const glowPlane = new THREE.Mesh(gateGlowGeo, gateGlowMat);
  glowPlane.position.z = 0.05;
  gate.add(glowPlane);
  worldGroup.add(gate);
  exitLight.position.set(gate.position.x, 2.2, gate.position.z + 0.8);

  // Drifting fog banks
  fogPuffs = [];
  for (let k = 0; k < 36; k++) {
    const mat = new THREE.SpriteMaterial({ map: puffTex, color: '#8c7fb8', transparent: true, opacity: rand(0.08, 0.16), depthWrite: false });
    const sp = new THREE.Sprite(mat);
    const bx = rand(0, COLS * S);
    const bz = rand(0, ROWS * S);
    sp.position.set(bx, rand(0.8, 2.2), bz);
    sp.scale.setScalar(rand(6, 11));
    sp.userData = { bx, bz, ph: rand(0, TAU) };
    fogPuffs.push(sp);
    worldGroup.add(sp);
  }
}

// ---------- Game setup ----------
function newGame() {
  grid = generateMaze(COLS, ROWS);
  dist = computeDistances(grid, EXIT.x, EXIT.y);
  buildWorld();

  fairies.forEach((f, i) => {
    const t = randomOpenTile(8, 8);
    f.home = { x: t.x + 0.5, y: t.y + 0.5 };
    f.x = f.home.x;
    f.y = f.home.y;
    f.ph = i * 2.1 + rand(0, 1);
    f.pending = null;
    f.cooldown = 0;
    f.truth = f.def.truth;
    f.met = false;
    f.record = { t: 0, f: 0 };
  });

  player = { x: START.x + 0.5, y: START.y + 0.5, h: rand(0, TAU), moving: false, anim: 0 };
  view.yaw = 0;
  view.pitch = 0;

  state = {
    time: 0,
    t: 0,
    light: 70,
    dread: 6,
    shards: 0,
    totalShards: crystals.length,
    misled: 0,
    running: true,
    ended: false,
    whisperT: 4,
    lastWhisper: -1,
    beatT: 0.5,
    flashT: 0,
    flashCool: 6,
    fairyUIT: 0,
    flags: { vesperConfessed: false, lumenBond: 0 },
    journal: [],
  };

  $('log').textContent = '';
  msg('The maze breathes. Somewhere beyond the fog, a silver gate waits.', 'info');
  renderFairies();
  renderJournal();
  updateHUD();
}

// ---------- Collision & movement ----------
function blockedAt(x, y) {
  const r = PLAYER_RADIUS;
  const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
  for (const [cx, cy] of corners) {
    if (!isOpen(Math.floor(cx), Math.floor(cy))) return true;
  }
  return false;
}

function moveWithCollision(p, dx, dy, dt) {
  const sp = PLAYER_SPEED * dt;
  const nx = p.x + dx * sp;
  if (!blockedAt(nx, p.y)) p.x = nx;
  const ny = p.y + dy * sp;
  if (!blockedAt(p.x, ny)) p.y = ny;
}

// ---------- Fairies & hints ----------
function nearestFairy(range) {
  let best = null;
  let bestD = range;
  for (const f of fairies) {
    const d = Math.hypot(f.x - player.x, f.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

function askFairy(f) {
  if (f.pending) {
    msg(`${f.def.name} is still waiting on you. Walk on and see if she was right.`, 'info');
    return;
  }
  if (f.cooldown > 0) {
    msg(`${f.def.name} drifts out of reach. Give her a moment.`, 'info');
    return;
  }
  const ox = Math.floor(player.x);
  const oy = Math.floor(player.y);
  const truth = trueDirFrom(ox, oy);
  if (!truth) return;

  if (!f.met) {
    f.met = true;
    msg(STORY.intro[f.def.type], 'speech');
    addJournal(STORY.memory[f.def.type]);
  }

  // Vesper breaks down and confesses once the unicorn carries enough light
  if (f.def.type === 'fickle' && !state.flags.vesperConfessed && state.shards >= 3) {
    state.flags.vesperConfessed = true;
    f.truth = 0.95;
    f.cooldown = FAIRY_COOLDOWN;
    msg(STORY.confession, 'speech');
    addJournal(STORY.confessionMemory);
    whisper('Sable is drinking your light.');
    chime(440);
    renderFairies();
    return;
  }

  let claim = truth;
  if (Math.random() > f.truth) {
    const wrong = openDirs(ox, oy).filter((d) => d !== truth);
    if (wrong.length) claim = wrong[(Math.random() * wrong.length) | 0];
  }

  f.pending = { ox, oy, claim, truth };
  f.cooldown = FAIRY_COOLDOWN;
  msg(`${f.def.name}: "${SPEECH[f.def.type](DIR_WORDS[claim])}"`, 'speech');
  chime(f.def.type === 'deceiver' ? 390 : 520);
  if (f.def.type === 'deceiver') tone(520 * 1.06, 1.4, 'sine', 0.03);
  renderFairies();
}

// Verdict is revealed only after the player commits to a step
function resolveFairy(f) {
  const pend = f.pending;
  f.pending = null;
  const s = state;
  const nx = Math.floor(player.x);
  const ny = Math.floor(player.y);
  const moved = dirFromDelta(nx - pend.ox, ny - pend.oy);
  const correct = pend.claim === pend.truth;
  const followed = moved === pend.claim;
  const name = f.def.name;

  if (correct) f.record.t++;
  else f.record.f++;

  if (correct && followed && f.def.type === 'honest') {
    s.flags.lumenBond++;
    if (s.flags.lumenBond === 3) {
      msg(STORY.lumenBond, 'speech');
      addJournal(STORY.lumenBondMemory);
      s.light = Math.min(100, s.light + 10);
    }
  }

  if (correct && followed) {
    msg(`${name} spoke true. The way was real.`, 'good');
    s.light = Math.min(100, s.light + 6);
    s.dread = Math.max(0, s.dread - 3);
  } else if (correct) {
    msg(`${name} spoke true, but you chose another path.`, 'good');
    s.dread = Math.max(0, s.dread - 1);
  } else if (followed) {
    msg(`${name} lied, and you walked straight into it.`, 'bad');
    if (s.misled === 0) addJournal(STORY.misled);
    s.misled++;
    s.light = Math.max(0, s.light - 6);
    s.dread = Math.min(100, s.dread + 8);
  } else {
    msg(`${name} lied. You wisely went another way.`, 'bad');
    s.dread = Math.min(100, s.dread + 2);
  }
  renderFairies();
}

function renderFairies() {
  const list = $('fairy-list');
  list.textContent = '';
  for (const f of fairies) {
    const li = document.createElement('li');
    li.className = 'fairy-row';

    const head = document.createElement('div');
    head.className = 'fairy-head';

    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    const css = `rgb(${f.def.rgb.join(',')})`;
    swatch.style.background = css;
    swatch.style.boxShadow = `0 0 8px ${css}`;

    const name = document.createElement('strong');
    name.textContent = f.def.name;

    const status = document.createElement('span');
    status.className = 'fairy-status';
    status.textContent = f.pending ? 'listening' : f.cooldown > 0 ? 'resting' : 'ready';

    head.append(swatch, name, status);

    const rec = document.createElement('div');
    rec.className = 'fairy-record';
    rec.textContent = `Spoke true ${f.record.t}  |  Lied ${f.record.f}`;

    const trust = (f.record.t + 1) / (f.record.t + f.record.f + 2);
    const meter = document.createElement('div');
    meter.className = 'meter-track';
    const fill = document.createElement('div');
    fill.className = 'meter-fill trust-fill';
    fill.style.width = `${Math.round(trust * 100)}%`;
    meter.appendChild(fill);

    li.append(head, rec, meter);
    list.appendChild(li);
  }
}

// ---------- Journal ----------
function addJournal(entry) {
  if (!entry || !state) return;
  state.journal.push(entry);
  renderJournal();
}

function renderJournal() {
  const list = $('journal');
  list.textContent = '';
  const entries = state ? state.journal : [];
  if (!entries.length) {
    const li = document.createElement('li');
    li.className = 'journal-empty';
    li.textContent = 'Nothing remembered yet.';
    list.appendChild(li);
    return;
  }
  for (const e of entries) {
    const li = document.createElement('li');
    const h = document.createElement('strong');
    h.textContent = e.title;
    const p = document.createElement('p');
    p.textContent = e.text;
    li.append(h, p);
    list.appendChild(li);
  }
}

// ---------- Messages & whispers ----------
function msg(text, kind = 'info') {
  const log = $('log');
  const li = document.createElement('li');
  li.className = `log-${kind}`;
  li.textContent = text;
  log.prepend(li);
  while (log.children.length > 5) log.lastElementChild.remove();
}

function whisper(text) {
  const el = $('whisper');
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('show');
}

function pickWhisper() {
  let i = (Math.random() * WHISPERS.length) | 0;
  if (i === state.lastWhisper) i = (i + 1) % WHISPERS.length;
  state.lastWhisper = i;
  return WHISPERS[i];
}

// ---------- Sound (procedural Web Audio, no assets) ----------
let audio = null;
let muted = false;

function startAudio() {
  if (audio) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ac = new AC();
  const master = ac.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ac.destination);

  const drone = ac.createOscillator();
  drone.type = 'sawtooth';
  drone.frequency.value = 46;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 170;
  lp.Q.value = 4;
  const droneGain = ac.createGain();
  droneGain.gain.value = 0.07;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.05;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 60;
  lfo.connect(lfoGain);
  lfoGain.connect(lp.frequency);
  drone.connect(lp);
  lp.connect(droneGain);
  droneGain.connect(master);
  drone.start();
  lfo.start();
  audio = { ac, master };
}

function tone(freq, dur, type = 'sine', peak = 0.1) {
  if (!audio) return;
  const { ac, master } = audio;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t0 = ac.currentTime;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function chime(freq) {
  tone(freq, 1.6, 'sine', 0.09);
  tone(freq * 1.5, 1.2, 'sine', 0.035);
}

function heartbeat() {
  tone(58, 0.22, 'sine', 0.35);
  setTimeout(() => tone(50, 0.18, 'sine', 0.25), 180);
}

function toggleMute() {
  muted = !muted;
  if (audio) audio.master.gain.value = muted ? 0 : 0.5;
  msg(muted ? 'Sound muted.' : 'Sound on.', 'info');
}

// ---------- Camera modes ----------
function setMode(m) {
  if (!MODES.includes(m)) return;
  mode = m;
  view.yaw = 0;
  view.pitch = 0;
  $('cam-label').textContent = MODE_LABELS[m];
}

function cycleMode() {
  setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
}

const camSmooth = new THREE.Vector3(0, 8, 0);

function updateCamera(dt) {
  const p = player;
  const px = p.x * S;
  const pz = p.y * S;
  const fx = Math.sin(p.h);
  const fz = Math.cos(p.h);

  if (mode === 'unicorn') {
    // First person: eyes at the unicorn's head, looking where it faces
    camera.position.set(px + fx * 0.5, EYE_H, pz + fz * 0.5);
    const cp = Math.cos(view.pitch);
    const sp = Math.sin(view.pitch);
    camera.lookAt(camera.position.x + fx * cp, EYE_H + sp, camera.position.z + fz * cp);
  } else if (mode === 'chase') {
    // Third person: orbit behind the unicorn, pulled in if a wall is in the way
    const yaw = p.h + Math.PI + view.yaw;
    const ux = Math.sin(yaw);
    const uz = Math.cos(yaw);
    let d = view.zoom;
    while (d > 1 && !isOpen(Math.floor(p.x + (ux * d) / S), Math.floor(p.y + (uz * d) / S))) d -= 0.3;
    const k = 1 - Math.exp(-dt * 10);
    const tx = px + ux * d;
    const tz = pz + uz * d;
    const ty = 2.2 + view.pitch * 1.5;
    camera.position.x += (tx - camera.position.x) * k;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    camera.lookAt(px, 1.2, pz);
  } else {
    // Map: overhead, heading points up the screen
    const k = 1 - Math.exp(-dt * 6);
    camSmooth.set(px - fx * 6, 34, pz - fz * 6);
    camera.position.lerp(camSmooth, k);
    camera.lookAt(px + fx * 3, 0, pz + fz * 3);
  }
}

// ---------- Update (game logic) ----------
function update(dt) {
  const s = state;
  const p = player;
  s.time += dt;
  s.t += dt;

  // Turning and walking follow the unicorn's heading
  let turn = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
  p.h += turn * TURN_SPEED * dt;
  let fwd = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
  p.moving = fwd !== 0;
  moveWithCollision(p, Math.sin(p.h) * fwd, Math.cos(p.h) * fwd, dt);

  // Light and dread: light drains, dread creeps and climbs faster in the dark
  s.light = Math.max(0, s.light - 0.9 * dt);
  const rate = s.light <= 0 ? 2.2 : s.light < 25 ? 1.2 : 0.7;
  s.dread = clamp(s.dread + rate * dt, 0, 100);

  // Silver shards restore light and calm the dread
  for (const c of crystals) {
    if (c.taken) continue;
    if (Math.hypot(c.x - p.x, c.y - p.y) < SHARD_RANGE) {
      c.taken = true;
      c.mesh.visible = false;
      c.sprite.visible = false;
      s.shards++;
      s.light = Math.min(100, s.light + 25);
      s.dread = Math.max(0, s.dread - 12);
      msg('You gather a shard of silver light. The dark gives ground, but only a little.', 'good');
      chime(880);
      if (s.shards === 1) addJournal(STORY.shard1);
      if (s.shards === 3) addJournal(STORY.shard3);
    }
  }

  // Fairies drift and resolve pending hints once the player commits to a step
  for (const f of fairies) {
    f.x = f.home.x + Math.sin(s.t * 0.55 + f.ph) * 0.9;
    f.y = f.home.y + Math.cos(s.t * 0.42 + f.ph * 1.3) * 0.8;
    if (f.cooldown > 0) f.cooldown = Math.max(0, f.cooldown - dt);
    if (f.pending) {
      const tx = Math.floor(p.x);
      const ty = Math.floor(p.y);
      if (tx !== f.pending.ox || ty !== f.pending.oy) resolveFairy(f);
    }
  }
  s.fairyUIT -= dt;
  if (s.fairyUIT <= 0) {
    s.fairyUIT = 0.5;
    renderFairies();
  }

  // Creepy atmosphere
  s.whisperT -= dt;
  if (s.whisperT <= 0) {
    if (s.dread > 20) whisper(pickWhisper());
    s.whisperT = clamp(12 - s.dread * 0.08, 3, 12) + rand(0, 4);
  }
  if (s.dread > 50) {
    s.beatT -= dt;
    if (s.beatT <= 0) {
      heartbeat();
      s.beatT = clamp(1.4 - (s.dread - 50) * 0.02, 0.6, 1.4);
    }
  }
  if (s.flashT > 0) s.flashT -= dt;
  if (s.dread > 60) {
    s.flashCool -= dt;
    if (s.flashCool <= 0) {
      s.flashT = 0.3;
      s.flashCool = rand(4, 9);
    }
  }

  // Win condition
  if (Math.floor(p.x) === EXIT.x && Math.floor(p.y) === EXIT.y) {
    win();
    return;
  }

  const near = nearestFairy(INTERACT_RANGE);
  const prompt = $('prompt');
  if (near) {
    prompt.hidden = false;
    prompt.textContent = `[E] Listen to ${near.def.name}`;
  } else {
    prompt.hidden = true;
  }
  updateHUD();
}

function win() {
  const s = state;
  s.running = false;
  s.ended = true;
  $('prompt').hidden = true;
  const ending = pickEnding();
  $('end-title').textContent = ending.title;
  $('end-summary').textContent =
    `${ending.text} Escaped in ${fmtTime(s.time)}. Shards gathered: ${s.shards} of ${s.totalShards}. ` +
    `Misleading paths followed: ${s.misled}.`;

  const reveal = $('end-reveal');
  reveal.textContent = '';
  for (const f of fairies) {
    const li = document.createElement('li');
    li.textContent = `${f.def.name}: ${f.def.label}. Spoke true ${f.record.t} times, lied ${f.record.f} times.`;
    reveal.appendChild(li);
  }
  const note = document.createElement('li');
  note.className = 'end-verdict';
  note.textContent = ending.verdict;
  reveal.appendChild(note);

  $('end-screen').hidden = false;
  renderFairies();
}

function updateHUD() {
  const s = state;
  $('light-bar').style.width = `${s.light.toFixed(1)}%`;
  $('light-value').textContent = `${Math.round(s.light)}%`;
  $('dread-bar').style.width = `${s.dread.toFixed(1)}%`;
  $('dread-value').textContent = dreadWord(s.dread);
  $('time').textContent = fmtTime(s.time);
  $('shards').textContent = `${s.shards} / ${s.totalShards}`;
}

// ---------- Per-frame visuals ----------
function animateUnicorn(t, dt) {
  const p = player;
  const u = unicorn;
  u.group.position.set(p.x * S, 0, p.y * S);
  u.group.rotation.y = p.h;
  u.group.visible = mode !== 'unicorn'; // in first person we see through its eyes
  if (p.moving) p.anim += dt * 9;
  const amt = p.moving ? 1 : 0;
  u.rig.position.y = p.moving ? Math.abs(Math.sin(p.anim)) * 0.05 : Math.sin(t * 2) * 0.02;
  for (const L of u.legs) L.pivot.rotation.x = Math.sin(p.anim + L.ph) * 0.5 * amt;
}

function animate(t, dt) {
  const s = state;
  const p = player;

  updateCamera(dt);

  // Horn light flickers more as dread rises
  const fx = Math.sin(p.h);
  const fz = Math.cos(p.h);
  const flick = 1 + Math.sin(t * 7.3) * 0.02 + Math.sin(t * 23.1) * 0.015 + (s.dread / 100) * 0.04 * (Math.random() - 0.5);
  hornLight.position.set(p.x * S + fx * 0.9, 1.4, p.y * S + fz * 0.9);
  hornLight.intensity = (2 + s.light * 0.06) * flick;

  const gatePulse = 0.5 + 0.5 * Math.sin(t * 2.2);
  exitLight.intensity = 3 + gatePulse * 1.5;
  gateGlowMat.opacity = 0.22 + 0.14 * gatePulse;

  animateUnicorn(t, dt);

  for (const f of fairies) {
    const ph = f.ph;
    f.group.position.set(f.x * S, 1.35 + Math.sin(t * 1.1 + ph) * 0.2, f.y * S);
    const flap = 0.5 + Math.sin(t * 18 + ph) * 0.5;
    f.wingL.rotation.z = flap;
    f.wingR.rotation.z = -flap;
    let a = 0.85 + 0.15 * Math.sin(t * 3 + ph);
    if (f.def.flicker) {
      // The deceiver's light stutters: the subtle clue to her nature
      a *= 0.35 + 0.65 * Math.abs(Math.sin(t * 9 + ph * 3) * Math.sin(t * 23));
    }
    f.glow.material.opacity = 0.75 * a;
    f.light.intensity = 1.2 * a;
  }

  for (const m of mushrooms) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.7 + m.ph);
    m.sprite.material.opacity = 0.3 + 0.2 * pulse;
    m.sprite.scale.setScalar(2.4 * (0.9 + 0.2 * pulse));
  }

  for (const c of crystals) {
    if (c.taken) continue;
    c.mesh.rotation.y = t * 0.6 + c.ph;
    c.mesh.position.y = 1.0 + Math.sin(t * 1.3 + c.ph) * 0.08;
    c.sprite.position.y = c.mesh.position.y;
    c.sprite.material.opacity = 0.35 + 0.2 * Math.sin(t * 1.3 + c.ph);
  }

  for (const sp of fogPuffs) {
    const { bx, bz, ph } = sp.userData;
    sp.position.x = bx + Math.sin(t * 0.07 + ph) * 3;
    sp.position.z = bz + Math.cos(t * 0.05 + ph) * 3;
  }

  // Fog thickens with dread; the map view clears it so the maze can be read
  const targetDensity = mode === 'map' ? 0 : 0.07 + s.dread * 0.0006;
  scene.fog.density += (targetDensity - scene.fog.density) * (1 - Math.exp(-dt * 3));

  // Screen-edge darkness and purple flashes
  $('vignette').style.opacity = clamp(0.5 + s.dread * 0.005, 0, 0.95).toFixed(3);
  $('flash').style.opacity = s.flashT > 0 ? (0.25 * (s.flashT / 0.3)).toFixed(3) : '0';
}

// ---------- Input ----------
window.addEventListener('keydown', (e) => {
  const gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  if (gameKeys.includes(e.code) && state && state.running) e.preventDefault();
  if (e.code === 'Tab') e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Digit1') setMode('unicorn');
  if (e.code === 'Digit2') setMode('chase');
  if (e.code === 'Digit3') setMode('map');
  if (e.code === 'Tab' || e.code === 'KeyC') cycleMode();
  if (!state || !state.running) return;
  if (e.code === 'KeyE') {
    const f = nearestFairy(INTERACT_RANGE);
    if (f) askFairy(f);
  }
  if (e.code === 'KeyM') toggleMute();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

// Drag to look: in unicorn view it turns the unicorn, in chase view it orbits the camera
let dragging = false;
canvas.addEventListener('pointerdown', () => { dragging = true; });
window.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('pointermove', (e) => {
  if (!dragging || !player) return;
  if (mode === 'unicorn') {
    player.h -= e.movementX * 0.005;
    view.pitch = clamp(view.pitch - e.movementY * 0.004, -0.9, 0.9);
  } else if (mode === 'chase') {
    view.yaw -= e.movementX * 0.005;
    view.pitch = clamp(view.pitch - e.movementY * 0.004, -0.9, 0.9);
  }
});
canvas.addEventListener('wheel', (e) => {
  view.zoom = clamp(view.zoom + e.deltaY * 0.003, 3, 8);
}, { passive: true });

// ---------- Flow ----------
function startRun() {
  startAudio();
  newGame();
  $('start-screen').hidden = true;
  $('end-screen').hidden = true;
  keys.clear();
  whisper('Walk carefully. Something is counting your steps.');
}

$('start-btn').addEventListener('click', startRun);
$('restart-btn').addEventListener('click', startRun);

// ---------- Loop ----------
makeFairies();
buildUnicorn();
newGame();
state.running = false; // idle preview behind the title screen
setMode('unicorn');
let lastTs = performance.now();

function frame(ts) {
  const t = ts / 1000;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  if (state && state.running) update(dt);
  if (state) animate(t, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
