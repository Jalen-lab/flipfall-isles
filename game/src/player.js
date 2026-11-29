// The walker and its physics. Gravity is a signed direction (+1 pulls down, -1 pulls up), so the
// same collision code lets the walker stand on an island's top and, after a flip, hang from an
// island's underside. Nothing here knows about drawing.
(() => {
  const FF = window.FF;
  const T = FF.TILE;
  const EPS = 0.01;

  function createPlayer(x, y) {
    const { w, h } = FF.PLAYER;
    return {
      x, y, w, h,
      vx: 0, vy: 0,
      rot: 0,
      facing: 1,
      onGround: false,
      anim: 0,
      walk: 0,
      spawnX: x,
      spawnY: y,
    };
  }

  /** The tiles the body overlaps, from its top-left to its bottom-right. */
  function overlaps(p) {
    return {
      x0: Math.floor(p.x / T),
      x1: Math.floor((p.x + p.w - EPS) / T),
      y0: Math.floor((p.y + EPS) / T),
      y1: Math.floor((p.y + p.h - EPS) / T),
    };
  }

  /** True when a tile rectangle would sit inside the walker's body (blocks may not be placed there). */
  function freeForPlayer(p, tx, ty) {
    return !(tx * T < p.x + p.w - EPS && (tx + 1) * T > p.x + EPS && ty * T < p.y + p.h - EPS && (ty + 1) * T > p.y + EPS);
  }

  function stepPlayer(p, dt, input, world, gravityDir, gravityTarget) {
    const C = FF.PLAYER;

    // Walk: quick to reach speed on the ground, a little floatier in the air.
    if (input.move !== 0) {
      const accel = p.onGround ? 2600 : 1500;
      p.vx += input.move * accel * dt;
      if (p.vx > C.speed) p.vx = C.speed;
      if (p.vx < -C.speed) p.vx = -C.speed;
      p.facing = input.move > 0 ? 1 : -1;
    } else {
      const drag = (p.onGround ? 2100 : 260) * dt;
      if (p.vx > drag) p.vx -= drag;
      else if (p.vx < -drag) p.vx += drag;
      else p.vx = 0;
    }

    // Jump: away from whichever surface is underfoot. Mid-flip there is no reliable underfoot.
    if (input.jump && p.onGround && Math.abs(gravityDir) > 0.4) {
      p.vy = -gravityDir * C.jump;
      p.onGround = false;
    }

    p.vy += gravityDir * C.gravity * dt;
    if (p.vy > C.maxFall) p.vy = C.maxFall;
    if (p.vy < -C.maxFall) p.vy = -C.maxFall;

    // ---- move and resolve, one axis at a time ----
    p.onGround = false;
    const dx = p.vx * dt;
    if (dx !== 0) {
      p.x += dx;
      const box = overlaps(p);
      for (let ty = box.y0; ty <= box.y1; ty += 1) {
        for (let tx = box.x0; tx <= box.x1; tx += 1) {
          if (!world.solid(tx, ty)) continue;
          if (dx > 0) p.x = Math.min(p.x, tx * T - p.w);
          else p.x = Math.max(p.x, tx * T + T);
          p.vx = 0;
        }
      }
    }

    const dy = p.vy * dt;
    if (dy !== 0) {
      p.y += dy;
      const box = overlaps(p);
      for (let ty = box.y0; ty <= box.y1; ty += 1) {
        for (let tx = box.x0; tx <= box.x1; tx += 1) {
          if (!world.solid(tx, ty)) continue;
          if (dy > 0) p.y = Math.min(p.y, ty * T - p.h);
          else p.y = Math.max(p.y, ty * T + T);
          p.vy = 0;
          if (dy > 0 && gravityTarget > 0) p.onGround = true;
          if (dy < 0 && gravityTarget < 0) p.onGround = true;
        }
      }
    }

    // The sky is a box: the world's edges stop the walker rather than letting it leave.
    const maxX = world.w * T - p.w;
    if (p.x < 0) { p.x = 0; p.vx = 0; }
    if (p.x > maxX) { p.x = maxX; p.vx = 0; }
    const maxY = world.h * T - p.h;
    if (p.y < 0) { p.y = 0; p.vy = 0; }
    if (p.y > maxY) { p.y = maxY; p.vy = 0; }

    // Turn the sprite so its feet always point along gravity.
    const targetRot = gravityTarget < 0 ? Math.PI : 0;
    let delta = targetRot - p.rot;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    p.rot += delta * Math.min(1, dt * 11);

    p.anim += Math.abs(p.vx) * dt * 0.075;
    p.walk = Math.abs(p.vx) > 12 ? 1 : 0;
  }

  FF.createPlayer = createPlayer;
  FF.stepPlayer = stepPlayer;
  FF.freeForPlayer = freeForPlayer;
})();
