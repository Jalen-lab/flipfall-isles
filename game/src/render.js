// All the drawing. Everything is painted in code: sky and clouds, the two islands' pixel-art
// tiles, the walker, mining cracks, particles, the flip vignette, the HUD and the title card.
(() => {
  const FF = window.FF;
  const T = FF.TILE;
  const V = FF.VIEW;
  const { AIR, GRASS, SAND, LEAVES } = FF;
  const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

  function mix(a, b, t) {
    const ah = parseInt(a.slice(1), 16);
    const bh = parseInt(b.slice(1), 16);
    const ar = (ah >> 16) & 255, ag = (ah >> 8) & 255, ab = ah & 255;
    const br = (bh >> 16) & 255, bg = (bh >> 8) & 255, bb = bh & 255;
    return `rgb(${Math.round(ar + (br - ar) * t)},${Math.round(ag + (bg - ag) * t)},${Math.round(ab + (bb - ab) * t)})`;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function createRenderer(canvas) {
    canvas.width = V.w;
    canvas.height = V.h;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;

    // A fixed set of clouds, each a few pixel puffs at a parallax depth.
    const clouds = [];
    for (let i = 0; i < 12; i += 1) {
      const r = FF.hash(i, 7, 3);
      clouds.push({
        x: r * 3000,
        y: 70 + FF.hash(i, 3, 9) * 250,
        s: 0.75 + FF.hash(i, 5, 5) * 1.1,
        speed: 4 + FF.hash(i, 9, 2) * 9,
        depth: 0.10 + FF.hash(i, 1, 4) * 0.18,
        alpha: 0.55 + FF.hash(i, 4, 8) * 0.3,
      });
    }

    const stars = [];
    for (let i = 0; i < 90; i += 1) {
      stars.push({
        x: FF.hash(i, 21, 1) * V.w,
        y: FF.hash(i, 31, 2) * V.h * 0.7,
        r: FF.hash(i, 41, 3) > 0.82 ? 2 : 1,
        tw: FF.hash(i, 51, 4) * 6.28,
      });
    }

    function drawSky(game, flip) {
      const sky = FF.SKY;
      const top = mix(sky.day.top, sky.flipped.top, flip);
      const mid = mix(sky.day.mid, sky.flipped.mid, flip);
      const bottom = mix(sky.day.bottom, sky.flipped.bottom, flip);
      const grad = g.createLinearGradient(0, 0, 0, V.h);
      grad.addColorStop(0, top);
      grad.addColorStop(0.55, mid);
      grad.addColorStop(1, bottom);
      g.fillStyle = grad;
      g.fillRect(0, 0, V.w, V.h);

      // The sun by day becomes a pale moon as the sky turns over.
      const sx = V.w - 190 - Math.round((game.camera.x % 400) * 0.03);
      const sy = 128;
      g.globalAlpha = 1 - flip * 0.25;
      const halo = g.createRadialGradient(sx, sy, 8, sx, sy, 92);
      halo.addColorStop(0, mix(sky.day.sun, sky.flipped.sun, flip));
      halo.addColorStop(0.45, `rgba(255,244,200,${0.35 * (1 - flip)})`);
      halo.addColorStop(1, 'rgba(255,244,200,0)');
      g.fillStyle = halo;
      g.fillRect(sx - 96, sy - 96, 192, 192);
      g.fillStyle = mix(sky.day.sun, sky.flipped.sun, flip);
      g.beginPath();
      g.arc(sx, sy, 30 - flip * 8, 0, Math.PI * 2);
      g.fill();
      if (flip > 0.5) {
        // A crescent bite, only once the flip is well under way.
        g.globalAlpha = (flip - 0.5) * 2;
        g.fillStyle = mix(sky.day.top, sky.flipped.top, flip);
        g.beginPath();
        g.arc(sx + 14, sy - 6, 26 - flip * 6, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      if (flip > 0.15) {
        const a = (flip - 0.15) / 0.85;
        for (const s of stars) {
          g.globalAlpha = a * (0.4 + 0.6 * Math.abs(Math.sin(game.time * 1.7 + s.tw)));
          g.fillStyle = '#fff8e8';
          g.fillRect(Math.round(s.x), Math.round(s.y), s.r, s.r);
        }
        g.globalAlpha = 1;
      }
    }

    function drawCloud(x, y, s, alpha, color) {
      const puffs = [[0, 8, 64, 16], [9, 0, 32, 18], [26, 4, 40, 20], [50, 9, 26, 15]];
      g.globalAlpha = alpha;
      g.fillStyle = color;
      for (const [px, py, pw, ph] of puffs) {
        g.fillRect(Math.round(x + px * s), Math.round(y + py * s), Math.round(pw * s), Math.round(ph * s));
      }
      g.globalAlpha = alpha * 0.35;
      g.fillStyle = 'rgba(40,34,70,0.45)';
      g.fillRect(Math.round(x + 6 * s), Math.round(y + 21 * s), Math.round(58 * s), Math.round(3 * s));
      g.globalAlpha = 1;
    }

    function drawClouds(game, flip) {
      const color = mix(FF.SKY.day.cloud, FF.SKY.flipped.cloud, flip);
      for (const c of clouds) {
        const span = V.w + 500;
        const sx = (((c.x - game.camera.x * c.depth - game.time * c.speed) % span) + span) % span - 250;
        const sy = c.y - (game.camera.y - 900) * c.depth * 0.25;
        if (sy > -120 && sy < V.h) drawCloud(sx, sy, c.s, c.alpha * (1 - flip * 0.35), color);
      }
    }

    function drawTile(id, x, y, world) {
      const b = FF.BLOCKS[id];
      if (!b) return;
      const px = x * T;
      const py = y * T;
      const above = world.get(x, y - 1) === AIR;
      const below = world.get(x, y + 1) === AIR;
      const left = world.get(x - 1, y) === AIR;
      const right = world.get(x + 1, y) === AIR;

      g.fillStyle = b.base;
      g.fillRect(px, py, T, T);

      // Speckles on a 4px grid, stable for this tile.
      for (let iy = 0; iy < 8; iy += 1) {
        for (let ix = 0; ix < 8; ix += 1) {
          const n = FF.hash(x * 8 + ix, y * 8 + iy, id);
          if (n > 0.78) {
            g.fillStyle = n > 0.93 ? b.light : b.dark;
            g.fillRect(px + ix * 4, py + iy * 4, 4, 4);
          }
        }
      }

      if (id === GRASS) {
        // Grass grows out of whichever face is open: up on the high island, down on the low one.
        const cap = (cy, bladesUp) => {
          g.fillStyle = b.accent;
          g.fillRect(px, cy, T, 7);
          g.fillStyle = '#77cd72';
          for (let ix = 0; ix < 8; ix += 1) {
            if (FF.hash(x * 8 + ix, cy, 5) > 0.45) {
              g.fillRect(px + ix * 4, bladesUp ? cy - 2 : cy + 7, 3, 2);
            }
          }
        };
        if (above) cap(py, true);
        if (below) cap(py + T - 7, false);
      } else if (id === SAND) {
        for (let i = 0; i < 5; i += 1) {
          const n = FF.hash(x + i, y, 17);
          g.fillStyle = n > 0.5 ? b.accent : b.dark;
          g.fillRect(px + Math.floor(n * 7) * 4, py + Math.floor(FF.hash(y, x + i, 18) * 7) * 4, 2, 2);
        }
      } else if (id === LEAVES) {
        for (let i = 0; i < 4; i += 1) {
          const n = FF.hash(x + i, y + i, 29);
          if (n > 0.62) {
            g.fillStyle = mix(b.base, '#1c3d22', 0.55);
            g.fillRect(px + Math.floor(n * 7) * 4, py + Math.floor(FF.hash(x + i, y, 30) * 7) * 4, 4, 4);
          }
        }
      } else if (id === FF.WOOD) {
        g.fillStyle = b.dark;
        for (let i = 0; i < 2; i += 1) {
          const ix = 1 + Math.floor(FF.hash(x, y, 40 + i) * 6);
          g.fillRect(px + ix * 4, py, 2, T);
        }
        g.fillStyle = b.accent;
        g.fillRect(px + 4, py + 4, 2, 7);
      }

      // Exposed faces catch the light; buried ones settle into shade.
      if (above) {
        g.fillStyle = 'rgba(255,255,255,0.16)';
        g.fillRect(px, py, T, 2);
      }
      if (below) {
        g.fillStyle = 'rgba(0,0,0,0.22)';
        g.fillRect(px, py + T - 2, T, 2);
      }
      if (left) {
        g.fillStyle = 'rgba(255,255,255,0.07)';
        g.fillRect(px, py, 2, T);
      }
      if (right) {
        g.fillStyle = 'rgba(0,0,0,0.12)';
        g.fillRect(px + T - 2, py, 2, T);
      }
      g.strokeStyle = 'rgba(0,0,0,0.10)';
      g.lineWidth = 1;
      g.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);
    }


    function drawTiles(game, cam) {
      const world = game.world;
      const zoom = game.camera.zoom;
      const x0 = Math.max(0, Math.floor(cam.x / T) - 1);
      const y0 = Math.max(0, Math.floor(cam.y / T) - 1);
      const x1 = Math.min(world.w - 1, Math.ceil((cam.x + V.w / zoom) / T) + 1);
      const y1 = Math.min(world.h - 1, Math.ceil((cam.y + V.h / zoom) / T) + 1);
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const id = world.get(x, y);
          if (id !== AIR) drawTile(id, x, y, world);
        }
      }
    }

    function drawMining(game) {
      const m = game.mining;
      if (!m.active) return;
      const px = m.tx * T;
      const py = m.ty * T;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.strokeRect(px + 1, py + 1, T - 2, T - 2);
      const stage = Math.floor(m.progress * 4);
      if (stage > 0) {
        g.strokeStyle = 'rgba(20,16,24,0.75)';
        g.lineWidth = 2;
        for (let i = 0; i < stage * 2; i += 1) {
          const a = FF.hash(m.tx, m.ty, i);
          const bx = px + 4 + a * (T - 12);
          const by = py + 4 + FF.hash(m.tx, m.ty, i + 9) * (T - 12);
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx + (FF.hash(i, m.tx, 2) - 0.5) * 14, by + 8 + FF.hash(i, m.ty, 3) * 6);
          g.stroke();
        }
      }
    }

    function drawParticles(game) {
      for (const p of game.particles) {
        const a = Math.max(0, p.life / p.max);
        g.globalAlpha = a;
        g.fillStyle = p.color;
        g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }
      g.globalAlpha = 1;
    }

    function drawPlayer(game) {
      const p = game.player;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      g.save();
      g.translate(cx, cy);
      g.rotate(p.rot);
      g.scale(p.facing, 1);
      const swing = p.walk ? Math.sin(p.anim) * 3 : 0;
      const bob = p.walk ? Math.abs(Math.sin(p.anim)) * 1.5 : 0;

      // backpack
      g.fillStyle = '#6b4a2c';
      g.fillRect(-13, -6 + bob, 6, 14);
      g.fillStyle = '#8a6238';
      g.fillRect(-13, -2 + bob, 6, 3);
      // legs
      g.fillStyle = '#32496b';
      g.fillRect(-7, 6, 6, 13 - Math.max(0, swing));
      g.fillRect(1, 6, 6, 13 - Math.max(0, -swing));
      g.fillStyle = '#26201a';
      g.fillRect(-8, 17 - Math.max(0, swing), 7, 5);
      g.fillRect(1, 17 - Math.max(0, -swing), 7, 5);
      // body
      g.fillStyle = '#d9573f';
      g.fillRect(-8, -9 + bob, 16, 16);
      g.fillStyle = '#b8432f';
      g.fillRect(-8, 3 + bob, 16, 3);
      g.fillStyle = '#f0b23e';
      g.fillRect(-8, -2 + bob, 3, 5);
      // arm
      g.fillStyle = '#c74d37';
      g.fillRect(7, -8 + bob + swing, 5, 11);
      g.fillStyle = '#f0c49a';
      g.fillRect(7, 3 + bob + swing, 5, 5);
      // head
      g.fillStyle = '#f0c49a';
      g.fillRect(-7, -23 + bob, 14, 13);
      g.fillStyle = '#4a2f20';
      g.fillRect(-7, -23 + bob, 14, 5);
      g.fillRect(-8, -21 + bob, 3, 7);
      g.fillStyle = '#1d1a1a';
      g.fillRect(2, -16 + bob, 2, 3);
      g.fillRect(-2, -16 + bob, 2, 3);
      g.fillStyle = '#c98d63';
      g.fillRect(-2, -11 + bob, 4, 1);
      // scarf, trailing against the wind
      g.fillStyle = '#3fb0a8';
      g.fillRect(-8, -9 + bob, 16, 3);
      g.fillRect(-13 - Math.abs(p.vx) * 0.006, -8 + bob, 5, 3);
      g.restore();
    }

    function drawVignette(game) {
      const flip = (1 - game.gravity.cur) / 2;
      const a = Math.max(0, flip) * 0.75 + game.flipFlash * 0.25;
      if (a <= 0.01) return;
      const grad = g.createRadialGradient(V.w / 2, V.h / 2, V.h * 0.28, V.w / 2, V.h / 2, V.h * 0.78);
      grad.addColorStop(0, 'rgba(90,40,160,0)');
      grad.addColorStop(1, `rgba(58,22,110,${Math.min(0.85, a)})`);
      g.fillStyle = grad;
      g.fillRect(0, 0, V.w, V.h);
    }

    function drawBlockIcon(id, x, y, size) {
      const b = FF.BLOCKS[id];
      g.fillStyle = b.base;
      g.fillRect(x, y, size, size);
      const u = size / 8;
      for (let iy = 0; iy < 8; iy += 1) {
        for (let ix = 0; ix < 8; ix += 1) {
          const n = FF.hash(ix + id * 8, iy, 61);
          if (n > 0.8) {
            g.fillStyle = n > 0.93 ? b.light : b.dark;
            g.fillRect(x + ix * u, y + iy * u, u, u);
          }
        }
      }
      if (id === GRASS) {
        g.fillStyle = b.accent;
        g.fillRect(x, y, size, size * 0.24);
        g.fillStyle = '#77cd72';
        g.fillRect(x, y, size, size * 0.08);
      } else if (id === FF.WOOD) {
        g.fillStyle = b.dark;
        g.fillRect(x + size * 0.28, y, size * 0.1, size);
        g.fillRect(x + size * 0.62, y, size * 0.1, size);
      } else if (id === LEAVES) {
        g.fillStyle = b.light;
        g.fillRect(x + size * 0.15, y + size * 0.2, size * 0.22, size * 0.22);
        g.fillRect(x + size * 0.58, y + size * 0.52, size * 0.2, size * 0.2);
      } else if (id === SAND) {
        g.fillStyle = b.accent;
        g.fillRect(x + size * 0.2, y + size * 0.6, size * 0.12, size * 0.12);
      }
      g.strokeStyle = 'rgba(0,0,0,0.25)';
      g.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
    }

    function drawHud(game) {
      const sel = game.selected;
      const slot = 56;
      const gap = 8;
      const total = slot * 6 + gap * 5;
      const x0 = (V.w - total) / 2;
      const y0 = V.h - 58;

      g.fillStyle = 'rgba(14,18,32,0.55)';
      g.fillRect(x0 - 12, y0 - 12, total + 24, slot + 24);

      FF.HOTBAR.forEach((id, i) => {
        const x = x0 + i * (slot + gap);
        const lift = i === sel ? 4 : 0;
        const y = y0 - lift;
        g.fillStyle = i === sel ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.35)';
        g.fillRect(x, y, slot, slot);
        drawBlockIcon(id, x + 11, y + 8, 34);
        g.strokeStyle = i === sel ? '#ffffff' : 'rgba(255,255,255,0.22)';
        g.lineWidth = i === sel ? 3 : 1;
        g.strokeRect(x + 0.5, y + 0.5, slot - 1, slot - 1);
        g.fillStyle = i === sel ? '#ffffff' : 'rgba(255,255,255,0.6)';
        g.font = `bold 12px ${FONT}`;
        g.textAlign = 'left';
        g.fillText(String(i + 1), x + 6, y + 16);
      });

      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.font = `bold 15px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(FF.BLOCKS[FF.HOTBAR[sel]].name, V.w / 2, y0 - 18);

      g.fillStyle = 'rgba(8,12,22,0.45)';
      g.fillRect(0, V.h - 24, V.w, 24);
      g.fillStyle = 'rgba(255,255,255,0.82)';
      g.font = `13px ${FONT}`;
      g.fillText('A/D or ←/→ walk · W/Space jump · hold LMB mine · RMB place · 1–6 blocks · R flip gravity · P save PNG', V.w / 2, V.h - 8);

      // Which way gravity is pulling, and how far through the turn it is.
      const up = game.gravity.target < 0;
      const pillW = 150;
      const px = V.w - pillW - 24;
      g.fillStyle = up ? 'rgba(90,44,150,0.72)' : 'rgba(16,24,40,0.55)';
      g.fillRect(px, 22, pillW, 36);
      g.strokeStyle = 'rgba(255,255,255,0.3)';
      g.lineWidth = 1;
      g.strokeRect(px + 0.5, 22.5, pillW - 1, 35);
      g.fillStyle = '#ffffff';
      g.font = `bold 16px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(up ? 'GRAVITY ↑' : 'GRAVITY ↓', px + 16, 46);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(px + 108, 32, 26, 15);
      g.fillStyle = '#ffe9a8';
      g.fillRect(px + 108, 32, Math.round(26 * Math.abs(game.gravity.cur)), 15);
    }

    function drawTitle(game) {
      const t = game.time;
      g.fillStyle = 'rgba(7,11,24,0.52)';
      g.fillRect(0, 0, V.w, V.h);

      g.textAlign = 'center';
      g.save();
      g.translate(V.w / 2, 250);
      g.font = `900 92px ${FONT}`;
      g.lineJoin = 'round';
      g.strokeStyle = '#20143a';
      g.lineWidth = 12;
      g.strokeText('Flipfall Isles', 0, 0);
      g.fillStyle = '#ffe9a8';
      g.fillText('Flipfall Isles', 0, -4);
      g.fillStyle = '#f4a259';
      g.fillText('Flipfall Isles', 0, 2);
      g.restore();

      g.fillStyle = 'rgba(220,238,255,0.9)';
      g.font = `500 24px ${FONT}`;
      g.fillText('A gravity-flipping block sandbox', V.w / 2, 306);
      g.fillStyle = 'rgba(200,220,245,0.75)';
      g.font = `17px ${FONT}`;
      g.fillText('Two islands. One right-side up, one upside down. Mine, build, and walk on both.', V.w / 2, 345);

      const pulse = 0.55 + 0.45 * Math.abs(Math.sin(t * 2.2));
      g.globalAlpha = pulse;
      g.fillStyle = '#ffffff';
      g.font = `bold 30px ${FONT}`;
      g.fillText('CLICK TO PLAY', V.w / 2, 448);
      g.globalAlpha = 1;

      g.fillStyle = 'rgba(10,15,28,0.55)';
      g.fillRect(V.w / 2 - 430, 500, 860, 96);
      g.strokeStyle = 'rgba(255,255,255,0.16)';
      g.strokeRect(V.w / 2 - 430.5, 500.5, 860, 96);
      g.fillStyle = 'rgba(225,238,255,0.88)';
      g.font = `16px ${FONT}`;
      g.fillText('A/D or ←/→ walk · W / Space jump · hold left mouse to mine · right mouse to place', V.w / 2, 532);
      g.fillText('1–6 choose a block · R flips gravity · P saves a PNG screenshot', V.w / 2, 560);
      g.fillStyle = 'rgba(180,200,230,0.65)';
      g.fillText('Break through an island, hang from its underside, and build a house on the ceiling.', V.w / 2, 584);
    }

    function draw(game) {
      const flip = clamp((1 - game.gravity.cur) / 2, 0, 1);
      const cam = { x: game.camera.zoom === 1 ? Math.round(game.camera.x) : game.camera.x, y: game.camera.zoom === 1 ? Math.round(game.camera.y) : game.camera.y };
      drawSky(game, flip);
      drawClouds(game, flip);

      g.save();
      g.scale(game.camera.zoom, game.camera.zoom);
      g.translate(-cam.x, -cam.y);
      drawTiles(game, cam);
      drawMining(game);
      drawParticles(game);
      drawPlayer(game);
      g.restore();

      drawVignette(game);
      if (game.mode !== 'title') drawHud(game);
      else drawTitle(game);
    }

    return { draw };
  }

  FF.createRenderer = createRenderer;
})();
