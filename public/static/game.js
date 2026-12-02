(() => {
  'use strict';

  // ---------- Configuration ----------
  const TILE = 48;
  const COLS = 27;
  const ROWS = 27;
  const START = { x: 1, y: 1 };
  const EXIT = { x: COLS - 2, y: ROWS - 2 };
  const PLAYER_RADIUS = 0.28;
  const PLAYER_SPEED = 3.0; // tiles per second
  const INTERACT_RANGE = 2.2;
  const SHARD_RANGE = 0.9;
  const FAIRY_COOLDOWN = 7; // seconds
  const TAU = Math.PI * 2;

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
  // Lines and memories unlock as the unicorn meets fairies, gathers light, and is misled.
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
    { rgb: [180, 90, 255], hue: 285 },
    { rgb: [90, 170, 255], hue: 215 },
    { rgb: [190, 215, 255], hue: 225 },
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

  // ---------- Canvas setup ----------
  const canvas = $('game');
  const ctx = canvas.getContext('2d');
  const darkCanvas = document.createElement('canvas');
  const dctx = darkCanvas.getContext('2d');
  let W = 0;
  let H = 0;
  let DPR = 1;

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    darkCanvas.width = canvas.width;
    darkCanvas.height = canvas.height;
  }
  window.addEventListener('resize', resize);
  resize();

  // ---------- World state ----------
  let grid = null;      // grid[y][x]: 1 = twisted tree (wall), 0 = open ground
  let dist = null;      // BFS distance to the exit
  let staticLayer = null;
  let fogLayer = null;
  let mushrooms = [];
  let crystals = [];
  let fairies = [];
  let player = null;
  let state = null;
  let camX = 0;
  let camY = 0;
  const keys = new Set();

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

  // ---------- Static layer (floor + twisted trees), pre-rendered once per maze ----------
  function buildStaticLayer() {
    const s = document.createElement('canvas');
    s.width = COLS * TILE;
    s.height = ROWS * TILE;
    const c = s.getContext('2d');
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (grid[y][x] === 0) drawFloorTile(c, x * TILE, y * TILE);
        else drawTreeTile(c, x * TILE, y * TILE);
      }
    }
    return s;
  }

  function drawFloorTile(c, x, y) {
    const shades = ['#130c22', '#0f0a1b', '#171029'];
    c.fillStyle = shades[(Math.random() * shades.length) | 0];
    c.fillRect(x, y, TILE, TILE);
    if (Math.random() < 0.5) {
      const g = c.createRadialGradient(x + rand(0, TILE), y + rand(0, TILE), 2, x + TILE / 2, y + TILE / 2, TILE * 0.6);
      g.addColorStop(0, 'rgba(30, 50, 110, 0.25)');
      g.addColorStop(1, 'rgba(30, 50, 110, 0)');
      c.fillStyle = g;
      c.fillRect(x, y, TILE, TILE);
    }
    for (let i = 0; i < 2; i++) {
      if (Math.random() < 0.35) {
        c.fillStyle = 'rgba(200, 210, 235, 0.12)';
        c.fillRect(x + rand(2, TILE - 4), y + rand(2, TILE - 4), 1.5, 1.5);
      }
    }
    c.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    c.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  }

  function drawTreeTile(c, x, y) {
    c.save();
    c.beginPath();
    c.rect(x, y, TILE, TILE);
    c.clip();

    c.fillStyle = '#050208';
    c.fillRect(x, y, TILE, TILE);
    const g = c.createRadialGradient(x + TILE / 2, y + TILE / 2, 4, x + TILE / 2, y + TILE / 2, TILE * 0.75);
    g.addColorStop(0, '#2b1a40');
    g.addColorStop(1, '#050208');
    c.fillStyle = g;
    c.fillRect(x, y, TILE, TILE);

    // Twisted trunks running through the tile
    const trunks = 2 + ((Math.random() * 2) | 0);
    for (let i = 0; i < trunks; i++) {
      const bx = x + rand(0.2, 0.8) * TILE;
      const tx = bx + rand(-0.3, 0.3) * TILE;
      const cpx = bx + rand(-0.4, 0.4) * TILE;
      c.beginPath();
      c.moveTo(bx, y + TILE + 2);
      c.quadraticCurveTo(cpx, y + TILE / 2, tx, y - 2);
      c.lineWidth = rand(5, 10);
      c.lineCap = 'round';
      c.strokeStyle = '#0c0614';
      c.stroke();
      // Moonlit silver rim on the left edge of each trunk
      c.beginPath();
      c.moveTo(bx - 1.8, y + TILE + 2);
      c.quadraticCurveTo(cpx - 1.8, y + TILE / 2, tx - 1.8, y - 2);
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(190, 200, 235, 0.22)';
      c.stroke();
    }

    // Gnarled branches
    for (let i = 0; i < 3; i++) {
      const sx = x + rand(0, TILE);
      const sy = y + rand(0, TILE);
      const ex = sx + rand(-0.45, 0.45) * TILE;
      const ey = sy + rand(-0.45, 0.45) * TILE;
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo((sx + ex) / 2 + rand(-9, 9), (sy + ey) / 2 + rand(-9, 9), ex, ey);
      c.lineWidth = rand(1.5, 3.5);
      c.strokeStyle = '#0a0412';
      c.stroke();
    }

    // Sometimes a faint violet haze rises from the roots
    if (Math.random() < 0.3) {
      const h = c.createRadialGradient(x + TILE / 2, y + TILE, 2, x + TILE / 2, y + TILE, TILE * 0.7);
      h.addColorStop(0, 'rgba(120, 60, 200, 0.14)');
      h.addColorStop(1, 'rgba(120, 60, 200, 0)');
      c.fillStyle = h;
      c.fillRect(x, y, TILE, TILE);
    }
    c.restore();
    c.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    c.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
  }

  function buildFogLayer() {
    const f = document.createElement('canvas');
    f.width = 512;
    f.height = 512;
    const c = f.getContext('2d');
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = rand(60, 180);
      const a = rand(0.05, 0.14);
      // Draw wrapped copies so the fog tiles seamlessly
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          g.addColorStop(0, `rgba(170, 160, 215, ${a})`);
          g.addColorStop(1, 'rgba(170, 160, 215, 0)');
          c.fillStyle = g;
          c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
    }
    return f;
  }

  // ---------- Game setup ----------
  function makeMushroom(x, y) {
    const p = MUSHROOM_PALETTE[(Math.random() * MUSHROOM_PALETTE.length) | 0];
    return {
      x,
      y,
      rgb: p.rgb,
      hue: p.hue,
      s: rand(5, 8),
      ph: rand(0, TAU),
    };
  }

  function newGame() {
    grid = generateMaze(COLS, ROWS);
    dist = computeDistances(grid, EXIT.x, EXIT.y);
    staticLayer = buildStaticLayer();

    mushrooms = [];
    for (let i = 0; i < 400 && mushrooms.length < 56; i++) {
      const t = randomOpenTile(2, 0);
      mushrooms.push(makeMushroom(t.x + rand(0.2, 0.8), t.y + rand(0.2, 0.8)));
    }

    crystals = [];
    for (let i = 0; i < 400 && crystals.length < 8; i++) {
      const t = randomOpenTile(10, 3);
      crystals.push({ x: t.x + 0.5, y: t.y + 0.5, ph: rand(0, TAU), taken: false });
    }

    fairies = FAIRY_DEFS.map((def, i) => {
      const t = randomOpenTile(8, 8);
      return {
        def,
        home: { x: t.x + 0.5, y: t.y + 0.5 },
        x: t.x + 0.5,
        y: t.y + 0.5,
        ph: i * 2.1 + rand(0, 1),
        truth: def.truth,
        met: false,
        pending: null,
        cooldown: 0,
        record: { t: 0, f: 0 },
      };
    });

    player = { x: START.x + 0.5, y: START.y + 0.5, face: 1, moving: false };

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
      const tx = Math.floor(cx);
      const ty = Math.floor(cy);
      if (!isOpen(tx, ty)) return true;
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

  // ---------- Update ----------
  function update(dt) {
    const s = state;
    const p = player;
    s.time += dt;
    s.t += dt;

    // Movement
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
    p.moving = dx !== 0 || dy !== 0;
    if (dx && dy) {
      dx *= Math.SQRT1_2;
      dy *= Math.SQRT1_2;
    }
    if (dx) p.face = dx > 0 ? 1 : -1;
    moveWithCollision(p, dx, dy, dt);

    // Light and dread: light drains, dread creeps and climbs faster in the dark
    s.light = Math.max(0, s.light - 0.9 * dt);
    const rate = s.light <= 0 ? 2.2 : s.light < 25 ? 1.2 : 0.7;
    s.dread = clamp(s.dread + rate * dt, 0, 100);

    // Silver shards restore light and calm the dread
    for (const c of crystals) {
      if (c.taken) continue;
      if (Math.hypot(c.x - p.x, c.y - p.y) < SHARD_RANGE) {
        c.taken = true;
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
      f.x = f.home.x + Math.sin(s.t * 0.55 + f.ph) * 1.5;
      f.y = f.home.y + Math.cos(s.t * 0.42 + f.ph * 1.3) * 1.2;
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

    const verdict = ending.verdict;

    const reveal = $('end-reveal');
    reveal.textContent = '';
    for (const f of fairies) {
      const li = document.createElement('li');
      li.textContent = `${f.def.name}: ${f.def.label}. Spoke true ${f.record.t} times, lied ${f.record.f} times.`;
      reveal.appendChild(li);
    }
    const note = document.createElement('li');
    note.className = 'end-verdict';
    note.textContent = verdict;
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

  // ---------- Rendering ----------
  function toScreen(x, y) {
    return [x * TILE - camX, y * TILE - camY];
  }

  function onScreen(sx, sy, m = TILE) {
    return sx > -m && sx < W + m && sy > -m && sy < H + m;
  }

  function glow(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`);
    g.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function hole(x, y, r, alpha) {
    const g = dctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0, 0, 0, ${alpha})`);
    g.addColorStop(0.55, `rgba(0, 0, 0, ${alpha * 0.8})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(x, y, r, 0, TAU);
    dctx.fill();
  }

  // Everything is dark except the lit pools around the unicorn and the glowing things
  function drawDarkness(t) {
    const s = state;
    const alpha = clamp(0.93 + s.dread * 0.0007, 0, 1);
    dctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, W, H);
    dctx.fillStyle = `rgba(5, 2, 12, ${alpha})`;
    dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';

    const flick = 1 + Math.sin(t * 7.3) * 0.02 + Math.sin(t * 23.1) * 0.015 +
      (s.dread / 100) * 0.04 * (Math.random() - 0.5);
    const lightR = (1.9 + s.light * 0.035) * TILE * flick;
    const [px, py] = toScreen(player.x, player.y);
    hole(px, py, lightR, 1);

    for (const m of mushrooms) {
      const [sx, sy] = toScreen(m.x, m.y);
      if (!onScreen(sx, sy, TILE * 2)) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.7 + m.ph);
      hole(sx, sy, TILE * (1.0 + 0.25 * pulse), 0.9);
    }
    for (const c of crystals) {
      if (c.taken) continue;
      const [sx, sy] = toScreen(c.x, c.y);
      if (!onScreen(sx, sy, TILE * 2)) continue;
      hole(sx, sy, TILE * 1.5, 0.85);
    }
    const [ex, ey] = toScreen(EXIT.x + 0.5, EXIT.y + 0.5);
    hole(ex, ey, TILE * 2.4, 0.9);
    for (const f of fairies) {
      const [sx, sy] = toScreen(f.x, f.y);
      if (!onScreen(sx, sy, TILE * 2)) continue;
      hole(sx, sy, TILE * 1.1, 0.6);
    }

    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(darkCanvas, 0, 0, W, H);
  }

  function drawFog(t) {
    const pat = ctx.createPattern(fogLayer, 'repeat');
    pat.setTransform(new DOMMatrix([1, 0, 0, 1, -camX * 0.6 + t * 6, -camY * 0.6 + Math.sin(t * 0.3) * 20]));
    ctx.globalAlpha = 0.4 + state.dread * 0.004;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }

  function drawMushroom(m, t) {
    const [sx, sy] = toScreen(m.x, m.y);
    if (!onScreen(sx, sy)) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.7 + m.ph);
    glow(sx, sy, TILE * (0.7 + 0.25 * pulse), m.rgb, 0.3 + 0.2 * pulse);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = '#d8dcef';
    ctx.globalAlpha = 0.85;
    ctx.fillRect(-2.2, -2, 4.4, 12);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.ellipse(0, -2, m.s, m.s * 0.62, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = `hsl(${m.hue}, 70%, ${48 + pulse * 14}%)`;
    ctx.fill();
    ctx.fillStyle = 'rgba(235, 240, 255, 0.85)';
    const spots = [[-0.45, -0.3, 1.4], [0.1, -0.5, 1.8], [0.5, -0.2, 1.1]];
    for (const [ux, uy, r] of spots) {
      ctx.beginPath();
      ctx.arc(ux * m.s, uy * m.s, r, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawCrystal(c, t) {
    if (c.taken) return;
    const [sx, sy] = toScreen(c.x, c.y);
    if (!onScreen(sx, sy)) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.3 + c.ph);
    glow(sx, sy, TILE * 0.95, [150, 190, 255], 0.3 + 0.2 * pulse);

    const h = 16 + Math.sin(t * 1.3 + c.ph) * 1.5;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(7, -2);
    ctx.lineTo(4, h * 0.6);
    ctx.lineTo(-4, h * 0.6);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    const g = ctx.createLinearGradient(-7, -h, 7, h);
    g.addColorStop(0, '#f4f7ff');
    g.addColorStop(0.5, '#8fa8ff');
    g.addColorStop(1, '#3b2a78');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 230, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Sparkle
    ctx.globalAlpha = 0.5 + 0.5 * pulse;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2 + pulse, -h * 0.4, 1.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawExit(t) {
    const [sx, sy] = toScreen(EXIT.x + 0.5, EXIT.y + 0.5);
    if (!onScreen(sx, sy, TILE * 2)) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    glow(sx, sy - 6, TILE * (2.0 + 0.4 * pulse), [200, 215, 255], 0.2 + 0.1 * pulse);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.beginPath();
    ctx.moveTo(-16, 16);
    ctx.lineTo(-16, -6);
    ctx.arc(0, -6, 16, Math.PI, 0);
    ctx.lineTo(16, 16);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -22, 0, 16);
    g.addColorStop(0, `rgba(240, 245, 255, ${0.5 + 0.3 * pulse})`);
    g.addColorStop(1, 'rgba(90, 110, 190, 0.15)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#c9d1e6';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawFairy(f, t) {
    const [sx, sy] = toScreen(f.x, f.y);
    if (!onScreen(sx, sy)) return;
    const d = f.def;
    let a = 0.85 + 0.15 * Math.sin(t * 3 + f.ph);
    if (d.flicker) {
      // The deceiver's light stutters: the subtle clue to her nature
      a *= 0.35 + 0.65 * Math.abs(Math.sin(t * 9 + f.ph * 3) * Math.sin(t * 23));
    }
    glow(sx, sy, TILE * 1.2, d.rgb, 0.55 * a);

    const flap = Math.sin(t * 18 + f.ph) * 0.5;
    const rgbStr = d.rgb.join(',');
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = a;
    ctx.fillStyle = `rgba(${rgbStr}, 0.35)`;
    ctx.beginPath();
    ctx.ellipse(-5, -3, 7, 3.5, -0.5 + flap, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(5, -3, 7, 3.5, 0.5 - flap, 0, TAU);
    ctx.fill();
    ctx.fillStyle = `rgb(${rgbStr})`;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 1.4, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawUnicorn(sx, sy, face, moving, t) {
    const bob = moving ? -Math.abs(Math.sin(t * 12)) * 1.5 : Math.sin(t * 2) * 0.6;
    const swing = (i) => (moving ? Math.sin(t * 12 + i * 1.57) * 4 : 0);

    // Silver rim light around the unicorn
    glow(sx, sy, TILE * 0.8, [200, 210, 255], 0.12);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(face, 1);
    ctx.lineCap = 'round';

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 17, 5, 0, 0, TAU);
    ctx.fill();

    // Tail
    ctx.strokeStyle = '#6b3d9a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, -4 + bob);
    ctx.bezierCurveTo(-28, -6 + bob, -30, 8 + bob, -22, 12 + bob);
    ctx.stroke();

    // Legs
    ctx.strokeStyle = '#aab4cf';
    ctx.lineWidth = 3;
    [-10, -5, 7, 11].forEach((lx, i) => {
      ctx.beginPath();
      ctx.moveTo(lx, 4 + bob);
      ctx.lineTo(lx + swing(i), 14);
      ctx.stroke();
    });

    // Body
    const bodyG = ctx.createLinearGradient(0, -10 + bob, 0, 10 + bob);
    bodyG.addColorStop(0, '#f2f5ff');
    bodyG.addColorStop(1, '#7f8aad');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.ellipse(0, bob, 16, 9, 0, 0, TAU);
    ctx.fill();

    // Neck
    ctx.beginPath();
    ctx.moveTo(6, -4 + bob);
    ctx.quadraticCurveTo(12, -16 + bob, 17, -20 + bob);
    ctx.lineTo(23, -16 + bob);
    ctx.quadraticCurveTo(18, -6 + bob, 10, 4 + bob);
    ctx.closePath();
    ctx.fill();

    // Violet mane flowing down the neck
    ctx.strokeStyle = '#8b4fd1';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(9, -8 + bob);
    ctx.quadraticCurveTo(12, -20 + bob, 14, -24 + bob);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(7, -4 + bob);
    ctx.quadraticCurveTo(7, -14 + bob, 10, -22 + bob);
    ctx.stroke();

    // Head, muzzle, ear, eye
    ctx.fillStyle = '#eef2fb';
    ctx.beginPath();
    ctx.ellipse(24, -17 + bob, 7.5, 5, -0.25, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c9d4ef';
    ctx.beginPath();
    ctx.ellipse(29, -15 + bob, 3, 2.4, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(19, -22 + bob);
    ctx.lineTo(21, -28 + bob);
    ctx.lineTo(23, -21 + bob);
    ctx.fillStyle = '#dfe6f7';
    ctx.fill();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(24, -19 + bob, 1.4, 0, TAU);
    ctx.fill();

    // Glowing horn
    const hg = ctx.createLinearGradient(26, -22 + bob, 34, -44 + bob);
    hg.addColorStop(0, '#ffffff');
    hg.addColorStop(1, '#9fe9ff');
    ctx.shadowColor = 'rgba(150, 230, 255, 0.9)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(25, -22 + bob);
    ctx.lineTo(33, -42 + bob);
    ctx.lineTo(28, -21 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.restore();
  }

  function drawVignette() {
    const s = state;
    const k = clamp(0.45 + s.dread * 0.005, 0, 0.92);
    const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
    g.addColorStop(0, 'rgba(0, 0, 0, 0)');
    g.addColorStop(1, `rgba(0, 0, 0, ${k})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    if (s.flashT > 0) {
      ctx.fillStyle = `rgba(140, 60, 200, ${0.22 * (s.flashT / 0.3)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function render(t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#030109';
    ctx.fillRect(0, 0, W, H);
    if (!grid || !state) return;

    const worldW = COLS * TILE;
    const worldH = ROWS * TILE;
    camX = worldW <= W ? -(W - worldW) / 2 : clamp(player.x * TILE - W / 2, 0, worldW - W);
    camY = worldH <= H ? -(H - worldH) / 2 : clamp(player.y * TILE - H / 2, 0, worldH - H);

    ctx.drawImage(staticLayer, -camX, -camY);
    drawFog(t);
    drawDarkness(t);

    drawExit(t);
    for (const m of mushrooms) drawMushroom(m, t);
    for (const c of crystals) drawCrystal(c, t);
    for (const f of fairies) drawFairy(f, t);

    const [px, py] = toScreen(player.x, player.y);
    drawUnicorn(px, py, player.face, player.moving, t);
    drawVignette();
  }

  // ---------- Input ----------
  window.addEventListener('keydown', (e) => {
    const gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (gameKeys.includes(e.code) && state && state.running) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (!state || !state.running) return;
    if (e.code === 'KeyE') {
      const f = nearestFairy(INTERACT_RANGE);
      if (f) askFairy(f);
    }
    if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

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
  newGame();
  state.running = false; // idle preview behind the title screen
  let lastTs = performance.now();

  function frame(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    if (state && state.running) update(dt);
    render(ts / 1000);
    requestAnimationFrame(frame);
  }

  fogLayer = buildFogLayer();
  requestAnimationFrame(frame);
})();
