// Boot, input and the one loop. Reads ?scene=1..4 for a staged screenshot; otherwise starts on a
// title card. The world is stepped at a fixed 1/60 s, drawn by render.js, and every sound is an
// oscillator made in audio.js. P downloads the canvas as a PNG.
(() => {
  const FF = window.FF;
  const T = FF.TILE;
  const V = FF.VIEW;
  const STEP = FF.STEP;

  const params = new URLSearchParams(window.location.search);
  const sceneParam = params.get('scene');
  const scene = ['1', '2', '3', '4'].includes(sceneParam) ? sceneParam : null;
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : FF.SEED;

  const canvas = document.getElementById('game');
  const renderer = FF.createRenderer(canvas);
  const audio = FF.createAudio();

  const world = FF.createWorld(seed);

  // Spawn on the main island, looking out over the gap.
  const spawnX = 54;
  let spawnTop = 30;
  while (spawnTop < world.h && !world.solid(spawnX, spawnTop)) spawnTop += 1;
  const player = FF.createPlayer(spawnX * T + (T - FF.PLAYER.w) / 2, spawnTop * T - FF.PLAYER.h);

  const game = {
    world,
    player,
    particles: [],
    camera: { x: 0, y: 0, zoom: 1 },
    mode: 'title',
    time: 0,
    gravity: { cur: 1, target: 1, from: 1, t: 1 },
    flipFlash: 0,
    mining: { active: false, tx: 0, ty: 0, progress: 0 },
    selected: 0,
    mouse: { x: V.w / 2, y: V.h / 2, left: false, right: false, inside: false },
    placeCool: 0,
    scene: null,
  };
  window.__game = game;

  function clampCamera() {
    const z = game.camera.zoom;
    game.camera.x = Math.max(0, Math.min(world.w * T - V.w / z, game.camera.x));
    game.camera.y = Math.max(0, Math.min(world.h * T - V.h / z, game.camera.y));
  }

  function centerCamera(smooth) {
    const p = player;
    const z = game.camera.zoom;
    const tx = p.x + p.w / 2 + p.vx * 0.14 - V.w / (2 * z);
    const ty = p.y + p.h / 2 - V.h / (2 * z);
    if (smooth) {
      game.camera.x += (tx - game.camera.x) * smooth;
      game.camera.y += (ty - game.camera.y) * smooth;
    } else {
      game.camera.x = tx;
      game.camera.y = ty;
    }
    clampCamera();
  }

  function addParticles(x, y, n, colors, speed, dir) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.9);
      const life = 0.35 + Math.random() * 0.55;
      game.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.7 + dir * 30,
        life,
        max: life,
        s: 2 + Math.floor(Math.random() * 4),
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }
    if (game.particles.length > 420) game.particles.splice(0, game.particles.length - 420);
  }

  function blockColors(id) {
    const b = FF.BLOCKS[id];
    return [b.base, b.light, b.dark];
  }

  function targetTile() {
    const z = game.camera.zoom;
    const wx = game.camera.x + game.mouse.x / z;
    const wy = game.camera.y + game.mouse.y / z;
    return { tx: Math.floor(wx / T), ty: Math.floor(wy / T) };
  }

  function inReach(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) return false;
    const cx = tx * T + T / 2;
    const cy = ty * T + T / 2;
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    return Math.hypot(cx - px, cy - py) <= FF.PLAYER.reach * T;
  }

  function breakTile(tx, ty) {
    const id = world.get(tx, ty);
    if (id === FF.AIR) return;
    world.set(tx, ty, FF.AIR);
    addParticles(tx * T + T / 2, ty * T + T / 2, 14, blockColors(id), 180, -game.gravity.cur);
    audio.break();
  }

  function placeTile(tx, ty) {
    if (!inReach(tx, ty)) return false;
    if (world.get(tx, ty) !== FF.AIR) return false;
    if (!FF.freeForPlayer(player, tx, ty)) return false;
    const id = FF.HOTBAR[game.selected];
    world.set(tx, ty, id);
    addParticles(tx * T + T / 2, ty * T + T / 2, 7, blockColors(id), 90, -game.gravity.cur);
    audio.place();
    return true;
  }

  function flipGravity() {
    const g = game.gravity;
    g.from = g.cur;
    g.target = -g.target;
    g.t = 0;
    player.vy += g.target * 150;
    player.onGround = false;
    game.flipFlash = 1;
    addParticles(player.x + player.w / 2, player.y + player.h / 2, 22, ['#c8b6e8', '#8f6fc4', '#ffe9a8', '#5fb648'], 165, g.target);
    audio.flip();
  }

  function savePng() {
    const link = document.createElement('a');
    link.download = `flipfall-isles-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function startGame() {
    if (game.mode !== 'title') return;
    game.mode = 'play';
    game.mouse.left = false;
    game.mouse.right = false;
    audio.ensure();
  }

  // ---- input ----
  const held = new Set();
  let jumpQueued = false;

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (code.startsWith('Arrow') || code === 'Space') event.preventDefault();
    if (code === 'KeyP') {
      savePng();
      return;
    }
    if (game.scene !== null) return;
    if (game.mode === 'title') {
      if (code === 'Space' || code === 'Enter') startGame();
      return;
    }
    if (/^Digit[1-6]$/.test(code)) game.selected = Number(code.slice(5)) - 1;
    if (code === 'KeyR' && !event.repeat) flipGravity();
    if (['KeyW', 'ArrowUp', 'Space'].includes(code) && !event.repeat) jumpQueued = true;
    if (code.startsWith('Arrow') || code === 'Space') event.preventDefault();
    held.add(code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => {
    held.clear();
    game.mouse.left = false;
    game.mouse.right = false;
  });

  function pointerPos(event) {
    const box = canvas.getBoundingClientRect();
    const sx = ((event.clientX - box.left) / box.width) * V.w;
    const sy = ((event.clientY - box.top) / box.height) * V.h;
    return { x: Math.max(0, Math.min(V.w, sx)), y: Math.max(0, Math.min(V.h, sy)) };
  }

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const pos = pointerPos(event);
    game.mouse.x = pos.x;
    game.mouse.y = pos.y;
    game.mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    game.mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    audio.ensure();
    if (game.mode === 'title') {
      startGame();
      return;
    }
    const pos = pointerPos(event);
    game.mouse.x = pos.x;
    game.mouse.y = pos.y;
    if (event.button === 0) game.mouse.left = true;
    if (event.button === 2) game.mouse.right = true;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) game.mouse.left = false;
    if (event.button === 2) game.mouse.right = false;
  });

  // ---- the simulation ----
  function update(dt) {
    game.time += dt;

    const g = game.gravity;
    if (g.t < 1) {
      g.t = Math.min(1, g.t + dt / 0.42);
      const s = g.t * g.t * (3 - 2 * g.t);
      g.cur = g.from + (g.target - g.from) * s;
      if (g.t >= 1) g.cur = g.target;
    }
    game.flipFlash = Math.max(0, game.flipFlash - dt * 3.2);

    const left = held.has('KeyA') || held.has('ArrowLeft');
    const right = held.has('KeyD') || held.has('ArrowRight');
    FF.stepPlayer(player, dt, { move: (right ? 1 : 0) - (left ? 1 : 0), jump: jumpQueued }, world, g.cur, g.target);
    jumpQueued = false;

    centerCamera(1 - Math.exp(-9 * dt));

    // Mining: hold the left mouse on a block in reach until it breaks.
    const aim = targetTile();
    const mine = game.mining;
    if (game.mouse.left && game.mode === 'play' && inReach(aim.tx, aim.ty) && world.get(aim.tx, aim.ty) !== FF.AIR) {
      if (!mine.active || mine.tx !== aim.tx || mine.ty !== aim.ty) {
        mine.active = true;
        mine.tx = aim.tx;
        mine.ty = aim.ty;
        mine.progress = 0;
      }
      const id = world.get(aim.tx, aim.ty);
      mine.progress += dt / FF.BLOCKS[id].hard;
      if (mine.progress >= 1) {
        breakTile(aim.tx, aim.ty);
        mine.active = false;
        mine.progress = 0;
      }
    } else {
      mine.active = false;
      mine.progress = 0;
    }

    // Placing: hold the right mouse, one block every 0.16 s.
    game.placeCool = Math.max(0, game.placeCool - dt);
    if (game.mouse.right && game.mode === 'play' && game.placeCool <= 0) {
      if (placeTile(aim.tx, aim.ty)) game.placeCool = 0.16;
    }

    for (const p of game.particles) {
      p.vy += g.cur * 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 0.9 * dt;
      p.life -= dt;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
  }

  // Stage a screenshot if the URL asks for one; otherwise start on the title card.
  if (scene !== null) {
    game.camera.zoom = 1;
    FF.stageScene(scene, game);
    window.__scene = scene;
    let painted = 0;
    function paintScene() {
      renderer.draw(game);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paintScene);
      else window.__shotReady = true;
    }
    requestAnimationFrame(paintScene);
  } else {
    centerCamera(false);
    let last = performance.now();
    let acc = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      const elapsed = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (game.mode === 'play') {
        acc += elapsed;
        let guard = 0;
        while (acc >= STEP && guard < 8) {
          update(STEP);
          acc -= STEP;
          guard += 1;
        }
      } else {
        acc = 0;
        game.time += elapsed;
      }
      renderer.draw(game);
    }
    requestAnimationFrame(frame);
  }
})();
