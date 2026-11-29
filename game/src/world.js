// The tile world: two floating islands made by hand in code, one right-side up and one upside
// down, with trees and a beach. Everything is plain data (a Uint8Array of block ids), and the
// helpers here are the only way the rest of the game reads or writes it.
(() => {
  const FF = window.FF;

  /** A small deterministic random number generator (mulberry32). */
  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** A stable 0..1 value for a tile and a salt, used for every speckle of the pixel textures. */
  function hash(x, y, salt) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(salt, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // The two islands, in tiles: the main one hangs low, the inverted one high above it.
  const MAIN = { left: 30, right: 86, top: 40 };
  const INVERTED = { left: 40, right: 96, bottom: 26 };

  function createWorld(seed) {
    const { w, h } = FF.WORLD;
    const tiles = new Uint8Array(w * h);
    const rng = makeRng(seed);

    const get = (x, y) => (x < 0 || x >= w || y < 0 || y >= h ? FF.AIR : tiles[y * w + x]);
    const set = (x, y, id) => {
      if (x >= 0 && x < w && y >= 0 && y < h) tiles[y * w + x] = id;
    };
    const solid = (x, y) => {
      const id = get(x, y);
      return id !== FF.AIR && FF.BLOCKS[id].solid;
    };

    /** Put a block only where there is air: buildings and trees never carve the island. */
    const place = (x, y, id) => {
      if (get(x, y) === FF.AIR) set(x, y, id);
    };

    // ---- the main island: grass and sand on top, dirt, then stone, ragged at both tips ----
    const mainTops = [];
    for (let x = MAIN.left; x <= MAIN.right; x += 1) {
      const u = (x - MAIN.left) / (MAIN.right - MAIN.left);
      const arc = Math.sin(Math.PI * u);
      const wob = Math.sin(x * 0.31) * 1.1 + Math.sin(x * 0.13 + 1.7) * 1.4;
      const top = MAIN.top + Math.round((wob + 1.2) * (1 - arc) * 0.9 + Math.sin(x * 0.47) * 0.7);
      const depth = Math.max(2, Math.round(3 + 8 * arc + Math.sin(x * 0.21 + 2) * 1.6));
      mainTops[x] = top;
      const beach = x < 34 || x > 82;
      for (let d = 0; d < depth; d += 1) {
        const y = top + d;
        let id = FF.STONE;
        if (d === 0) id = beach ? FF.SAND : FF.GRASS;
        else if (d < 3) id = beach ? FF.SAND : FF.DIRT;
        set(x, y, id);
      }
    }

    // ---- trees on the main island: a wood trunk and a leafy crown ----
    function tree(x) {
      const top = mainTops[x];
      if (top === undefined) return;
      const height = 4 + Math.floor(rng() * 3);
      for (let i = 1; i <= height; i += 1) place(x, top - i, FF.WOOD);
      const cy = top - height - 1;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          const d = Math.sqrt(dx * dx * 0.7 + dy * dy);
          if (d < 2.6 && hash(x + dx, cy + dy, 11) > 0.14) place(x + dx, cy + dy, FF.LEAVES);
        }
      }
    }
    [33, 38, 49, 60, 76, 83].forEach(tree);

    // ---- the inverted island: the same layers, mirrored, so its grass faces down ----
    for (let x = INVERTED.left; x <= INVERTED.right; x += 1) {
      const u = (x - INVERTED.left) / (INVERTED.right - INVERTED.left);
      const arc = Math.sin(Math.PI * u);
      const wob = Math.sin(x * 0.27 + 0.7) * 0.9;
      const bottom = INVERTED.bottom + Math.round(wob * (1 - arc) + Math.sin(x * 0.19) * 0.6);
      const depth = Math.max(2, Math.round(3 + 7 * arc + Math.sin(x * 0.24 + 1.1) * 1.4));
      const beach = x < 44 || x > 92;
      for (let d = 0; d < depth; d += 1) {
        const y = bottom - d;
        let id = FF.STONE;
        if (d === 0) id = beach ? FF.SAND : FF.GRASS;
        else if (d < 3) id = beach ? FF.SAND : FF.DIRT;
        set(x, y, id);
      }
    }

    // An upside-down tree: its trunk grows downward and its crown hangs into the air.
    (function hangingTree(x) {
      let bottom = 0;
      for (let y = h - 1; y >= 0; y -= 1) {
        if (get(x, y) !== FF.AIR) {
          bottom = y;
          break;
        }
      }
      const height = 4 + Math.floor(rng() * 2);
      for (let i = 1; i <= height; i += 1) place(x, bottom + i, FF.WOOD);
      const cy = bottom + height + 1;
      for (let dy = -1; dy <= 3; dy += 1) {
        for (let dx = -3; dx <= 3; dx += 1) {
          const d = Math.sqrt(dx * dx * 0.7 + dy * dy);
          if (d < 2.6 && hash(x + dx, cy + dy, 23) > 0.14) place(x + dx, cy + dy, FF.LEAVES);
        }
      }
    })(90);

    /** The first solid tile below y=0 in a column, or -1. */
    function surfaceTop(x) {
      for (let y = 0; y < h; y += 1) if (solid(x, y)) return y;
      return -1;
    }

    return { w, h, tiles, get, set, solid, place, surfaceTop, seed, mainTops };
  }

  FF.createWorld = createWorld;
  FF.hash = hash;
})();
