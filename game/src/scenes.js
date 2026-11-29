// The four staged screenshot scenes behind ?scene=1..4. Each one resets nothing that matters:
// it arranges real tiles, the real walker, a camera and a few real particles, then lets the
// renderer paint it. ?scene=1 overview, 2 mid-flip, 3 a house and tower, 4 the underside build.
(() => {
  const FF = window.FF;
  const T = FF.TILE;
  const V = FF.VIEW;

  /** The first solid tile at or below `from` in a column (used to find an island's surface). */
  function findTop(world, x, from) {
    for (let y = from; y < world.h; y += 1) if (world.solid(x, y)) return y;
    return world.h - 1;
  }

  /** The first ground tile in a column, ignoring trees growing on it. */
  function findGround(world, x) {
    for (let y = 30; y < world.h; y += 1) {
      const id = world.get(x, y);
      if (id !== FF.AIR && id !== FF.WOOD && id !== FF.LEAVES) return y;
    }
    return world.h - 1;
  }

  /** The lowest solid tile above the gap in a column (the inverted island's underside). */
  function findBottom(world, x) {
    for (let y = 32; y >= 0; y -= 1) if (world.solid(x, y)) return y;
    return 0;
  }

  function fill(world, x0, y0, x1, y1, id) {
    for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) world.set(x, y, id);
  }

  function clear(world, x0, y0, x1, y1) {
    fill(world, x0, y0, x1, y1, FF.AIR);
  }

  function lookAt(game, wx, wy, zoom) {
    game.camera.zoom = zoom;
    game.camera.x = wx - V.w / (2 * zoom);
    game.camera.y = wy - V.h / (2 * zoom);
    const maxX = game.world.w * T - V.w / zoom;
    const maxY = game.world.h * T - V.h / zoom;
    game.camera.x = Math.max(0, Math.min(maxX, game.camera.x));
    game.camera.y = Math.max(0, Math.min(maxY, game.camera.y));
  }

  function burst(game, x, y, n, colors, dir) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + FF.hash(i, 1, 7) * 0.6;
      const sp = 60 + FF.hash(i, 2, 8) * 170;
      game.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp * 0.6 + dir * 40,
        life: 0.45 + FF.hash(i, 3, 9) * 0.5,
        max: 1,
        s: 2 + Math.floor(FF.hash(i, 4, 10) * 4),
        color: colors[i % colors.length],
      });
    }
    for (const p of game.particles) {
      for (let k = 0; k < 8; k += 1) {
        p.x += p.vx * (1 / 60);
        p.y += p.vy * (1 / 60);
      }
    }
  }

  function house(game, x0) {
    const w = 7;
    const world = game.world;
    // Build on a level shelf at the highest ground the footprint touches.
    let groundY = Infinity;
    for (let x = x0 - 2; x <= x0 + w + 6; x += 1) groundY = Math.min(groundY, findGround(world, x));
    clear(world, x0 - 2, groundY - 18, x0 + w + 10, groundY - 1);
    for (let x = x0 - 1; x <= x0 + w; x += 1) {
      for (let y = groundY; y < findGround(world, x); y += 1) world.set(x, y, FF.DIRT);
      world.set(x, groundY, FF.GRASS);
    }
    // House: a solid wooden box, a door, two windows, and a stepped leaf roof.
    for (let y = groundY - 5; y <= groundY - 1; y += 1) {
      for (let x = x0; x < x0 + w; x += 1) world.set(x, y, FF.WOOD);
    }
    world.set(x0 + 3, groundY - 1, FF.AIR);
    world.set(x0 + 3, groundY - 2, FF.AIR);
    world.set(x0 + 1, groundY - 3, FF.AIR);
    world.set(x0 + 2, groundY - 3, FF.AIR);
    world.set(x0 + 4, groundY - 3, FF.AIR);
    world.set(x0 + 5, groundY - 3, FF.AIR);
    for (let x = x0 - 1; x <= x0 + w; x += 1) world.set(x, groundY - 6, FF.LEAVES);
    for (let x = x0; x < x0 + w; x += 1) world.set(x, groundY - 7, FF.LEAVES);
    for (let x = x0 + 2; x <= x0 + w - 2; x += 1) world.set(x, groundY - 8, FF.LEAVES);
    // Chimney and a little smoke.
    for (let y = groundY - 10; y <= groundY - 6; y += 1) {
      world.set(x0 + 5, y, FF.STONE);
      world.set(x0 + 6, y, FF.STONE);
    }
    burst(game, (x0 + 6) * T, (groundY - 11) * T, 10, ['#dfe7ef', '#b9c4d3', '#ffffff'], -1);
    // A tower beside it: four wide, ten tall, with stone floors, windows and a leaf roof.
    const tx = x0 + 12;
    const tw = 4;
    for (let y = groundY - 10; y <= groundY - 1; y += 1) {
      for (let x = tx; x < tx + tw; x += 1) world.set(x, y, FF.WOOD);
    }
    for (let x = tx; x < tx + tw; x += 1) {
      world.set(x, groundY - 4, FF.STONE);
      world.set(x, groundY - 8, FF.STONE);
    }
    world.set(tx + 1, groundY - 1, FF.AIR);
    world.set(tx + 1, groundY - 2, FF.AIR);
    world.set(tx + 1, groundY - 6, FF.AIR);
    world.set(tx + 2, groundY - 6, FF.AIR);
    for (let x = tx - 1; x <= tx + tw; x += 1) world.set(x, groundY - 11, FF.LEAVES);
    for (let x = tx; x < tx + tw; x += 1) world.set(x, groundY - 12, FF.LEAVES);
    for (let x = tx - 1; x <= tx + tw; x += 1) world.set(x, groundY, FF.GRASS);
    return { tx, groundY };
  }

  function undersideBuild(game, by) {
    const world = game.world;
    const x0 = 58;
    clear(world, 50, by + 1, 68, by + 10);
    // A solid hut hanging under the island, its roof pointing at the ground far below.
    for (let y = by + 1; y <= by + 5; y += 1) {
      for (let x = x0; x <= x0 + 4; x += 1) world.set(x, y, FF.WOOD);
    }
    world.set(x0 + 2, by + 4, FF.AIR);
    world.set(x0 + 2, by + 5, FF.AIR);
    world.set(x0 + 1, by + 2, FF.AIR);
    world.set(x0 + 3, by + 3, FF.AIR);
    for (let x = x0 - 1; x <= x0 + 5; x += 1) world.set(x, by + 6, FF.LEAVES);
    for (let x = x0; x <= x0 + 4; x += 1) world.set(x, by + 7, FF.LEAVES);
    // A hanging stair of blocks placed on the island's underside.
    world.set(55, by + 1, FF.WOOD);
    world.set(54, by + 2, FF.WOOD);
    world.set(53, by + 3, FF.WOOD);
    world.set(52, by + 4, FF.WOOD);
    // A little support beam down to the stair.
    for (let y = by + 1; y <= by + 4; y += 1) world.set(56, y, FF.WOOD);
  }

  /**
   * Arrange the named scene on `game` (already holding a fresh world). Returns nothing; the
   * caller only has to render a couple of frames and set window.__shotReady.
   */
  FF.stageScene = function stageScene(name, game) {
    const world = game.world;
    const player = game.player;
    game.mode = 'play';
    game.scene = String(name);
    game.gravity.cur = 1;
    game.gravity.target = 1;
    player.rot = 0;

    if (game.scene === '1') {
      const surface = findTop(world, 54, 30);
      player.x = 54 * T + (T - player.w) / 2;
      player.y = surface * T - player.h;
      game.camera.zoom = 0.54;
      lookAt(game, 63 * T, 34 * T, 0.54);
      game.selected = 0;
      return;
    }

    if (game.scene === '2') {
      // Between the islands, on the way up: the sprite is halfway turned over.
      player.x = 57 * T + (T - player.w) / 2;
      player.y = (findBottom(world, 57) + 7) * T;
      player.vx = 30;
      player.vy = -180;
      player.rot = Math.PI * 0.42;
      game.gravity.cur = 0.12;
      game.gravity.target = -1;
      game.selected = 2;
      burst(game, player.x + player.w / 2, player.y + player.h, 26, ['#c8b6e8', '#8f6fc4', '#ffe9a8', '#8b5a3c'], 1);
      lookAt(game, 60 * T, 34 * T, 0.62);
      return;
    }

    if (game.scene === '3') {
      const built = house(game, 60);
      player.x = (built.tx - 4) * T;
      player.y = built.groundY * T - player.h;
      player.facing = 1;
      game.camera.zoom = 0.8;
      lookAt(game, (built.tx + 2) * T, (built.groundY - 4.5) * T, 0.8);
      game.selected = 3;
      return;
    }

    // scene 4: walking and building on the inverted island's underside.
    const by = findBottom(world, 60);
    undersideBuild(game, by);
    player.x = 51 * T;
    player.y = (findBottom(world, 51) + 1) * T;
    player.rot = Math.PI;
    player.facing = 1;
    game.gravity.cur = -1;
    game.gravity.target = -1;
    game.selected = 3;
    burst(game, 61 * T, (by + 2) * T, 18, ['#8a6136', '#a87a46', '#5fb648', '#dcc98b'], -1);
    game.camera.zoom = 0.9;
    lookAt(game, 56 * T, (by + 3) * T, 0.9);
  };
})();
