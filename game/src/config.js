// Flipfall Isles: one place for every tuning number. The game is plain classic scripts (no
// modules) so index.html also runs straight from file:// in Chrome, as well as from serve.ts.
// Tiles are the unit of length, pixels the unit of drawing, seconds the unit of time.
(() => {
  const FF = (window.FF = window.FF || {});

  /** The drawing surface, in pixels; the canvas is scaled to the window by CSS. */
  FF.VIEW = { w: 1280, h: 720 };
  /** One tile, in pixels. */
  FF.TILE = 32;
  /** The tile world, in tiles. */
  FF.WORLD = { w: 128, h: 80 };
  /** The fixed simulation step, in seconds. */
  FF.STEP = 1 / 60;

  // Block ids. Air is nothing; the rest are the six the hotbar carries.
  FF.AIR = 0;
  FF.GRASS = 1;
  FF.DIRT = 2;
  FF.STONE = 3;
  FF.WOOD = 4;
  FF.LEAVES = 5;
  FF.SAND = 6;

  /**
   * Every block kind: its name, whether it is solid, how long a held mouse takes to break it,
   * and the four colours its hand-drawn pixel texture is made of.
   */
  FF.BLOCKS = [
    null,
    { name: 'Grass', solid: true, hard: 0.30, base: '#8a5a3c', light: '#a06c48', dark: '#6d4327', accent: '#5fb648' },
    { name: 'Dirt', solid: true, hard: 0.32, base: '#8a5a3c', light: '#9d6a46', dark: '#6d4327', accent: '#7c4f31' },
    { name: 'Stone', solid: true, hard: 0.78, base: '#7b828e', light: '#98a0ac', dark: '#5c626c', accent: '#6a717c' },
    { name: 'Wood', solid: true, hard: 0.55, base: '#8a6136', light: '#a87a46', dark: '#5f4022', accent: '#c79a5c' },
    { name: 'Leaves', solid: true, hard: 0.20, base: '#3f9147', light: '#59b45c', dark: '#2b6b33', accent: '#77cd72' },
    { name: 'Sand', solid: true, hard: 0.28, base: '#dcc98b', light: '#efe0ab', dark: '#b9a56b', accent: '#f7ecc4' },
  ];

  /** The hotbar, keys 1 to 6: grass, dirt, stone, wood, leaves, sand. */
  FF.HOTBAR = [FF.GRASS, FF.DIRT, FF.STONE, FF.WOOD, FF.LEAVES, FF.SAND];

  /** The walker: a small body, fast on its feet and able to leap the gaps between blocks. */
  FF.PLAYER = { w: 22, h: 46, speed: 240, jump: 470, gravity: 1550, reach: 5.5, maxFall: 980 };

  /** The sky's two moods: a clear island day, and the inverted dusk a flip turns it into. */
  FF.SKY = {
    day: { top: '#4a9de0', mid: '#8fc9ec', bottom: '#e6f6ff', sun: '#fff6c9', cloud: '#ffffff' },
    flipped: { top: '#120c30', mid: '#43246f', bottom: '#b45a86', sun: '#ffe9d0', cloud: '#c8b6e8' },
  };

  /** The fixed seed play uses when the URL names none; scenes use it too, so they never drift. */
  FF.SEED = 1337;
})();
