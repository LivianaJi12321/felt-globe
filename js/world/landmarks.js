// Landmark "recipes". Each one is a small function that stacks bricks.
// To add a new landmark: write a recipe here, then point a destination at it in data/destinations.js.
// Footprint is about 8 × 8 units, +Z is the front.
import { BrickBuilder } from './bricks.js';

const stone = '#e8dfc8', white = '#f5f3ec', tan = '#d8b878', gold = '#e3b53f',
  red = '#d9503f', blue = '#4a86b8', dark = '#3f5f5a', roof = '#c9694a',
  iron = '#b9793f', green = '#5f9a55', grey = '#a9aeae', pink = '#d9647c',
  wood = '#a7784a', glass = '#7fb0c4', wall = '#efd9a7';

function house(b, x, z, w, h, color, roofColor) {
  b.box(x, 0, z, w, h, w, color);
  for (let y = 0.8; y < h - 0.4; y += 1) b.box(x, y, z + w / 2, w * 0.6, 0.4, 0.15, dark);
  b.studded(x, h, z, w, 0.6, w, roofColor);
}

function palm(b, x, z, h) {
  for (let i = 0; i < h; i++) b.box(x + i * 0.08, i, z, 0.4, 1, 0.4, wood);
  const tx = x + h * 0.08;
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
    b.box(tx + dx * 0.7, h - 0.1, z + dz * 0.7, dx ? 1.4 : 0.6, 0.3, dz ? 1.4 : 0.6, green);
    b.box(tx + dx * 1.5, h - 0.45, z + dz * 1.5, 0.6, 0.3, 0.6, green);
  });
  b.box(tx, h, z, 0.7, 0.4, 0.7, green);
}

function lattice(b, color, bands) {
  // bands: [y, halfWidth] pairs from the ground up
  for (let i = 0; i < bands.length - 1; i++) {
    const [y0, w0] = bands[i], [y1, w1] = bands[i + 1];
    const c = typeof color === 'function' ? color(i) : color;
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    corners.forEach(([sx, sz], k) => {
      const [nx, nz] = corners[(k + 1) % 4];
      b.strut([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], 0.4, c);
      b.strut([sx * w0, y0, sz * w0], [nx * w1, y1, nz * w1], 0.18, c);
      b.strut([sx * w1, y1, sz * w1], [nx * w1, y1, nz * w1], 0.25, c);
    });
  }
}

export const LANDMARKS = {
  eiffel(b) {
    lattice(b, iron, [[0, 3.2], [3, 1.9], [6, 1.1], [9, 0.7], [13, 0.3]]);
    b.box(0, 3, 0, 4.4, 0.5, 4.4, iron).box(0, 6, 0, 2.7, 0.4, 2.7, iron).box(0, 13, 0, 1, 0.7, 1, iron);
    b.strut([0, 13.5, 0], [0, 16, 0], 0.25, dark);
  },
  tokyotower(b) {
    lattice(b, i => (i % 2 ? white : red), [[0, 3], [3, 1.8], [6, 1.1], [9, 0.7], [11, 0.5], [13, 0.3]]);
    b.box(0, 5.8, 0, 3, 0.9, 3, white).box(0, 10.8, 0, 1.6, 0.6, 1.6, white);
    for (let i = 0; i < 4; i++) b.box(0, 13 + i, 0, 0.35, 1, 0.35, i % 2 ? white : red);
  },
  bigben(b) {
    b.box(0, 0, 0, 3, 8, 3, wall);
    for (let x = -0.8; x <= 0.8; x += 0.8) b.box(x, 1, 1.5, 0.3, 6, 0.15, tan);
    b.box(0, 8, 0, 3.4, 2.6, 3.4, tan);
    [[0, 1.75], [1.75, 0]].forEach(([x, z]) => {
      b.box(x, 8.3, z, x ? 0.15 : 2, 2, z ? 0.15 : 2, white);
      b.box(x * 1.04, 9.2, z * 1.04, x ? 0.1 : 0.2, 0.9, z ? 0.1 : 0.2, dark);
    });
    b.box(0, 10.6, 0, 3, 0.6, 3, gold).cylinder(0, 11.2, 0, 0.1, 2.1, 3.4, dark, 4).box(0, 14.6, 0, 0.25, 1, 0.25, gold);
    house(b, -3, 0.5, 2, 3, wall, dark);
  },
  sagrada(b) {
    b.studded(0, 0, 0, 7, 1, 4, tan).box(0, 1, 0, 6, 3, 3, tan).box(0, 4, 0, 4, 1.5, 2.4, tan);
    [[-2.4, 8, 1], [-0.8, 10.5, 0.7], [0.8, 10.5, 0.7], [2.4, 8, 1], [0, 13, -0.7]].forEach(([x, h, z]) => {
      b.cylinder(x, 1, z, 0.28, 0.7, h, tan, 8).sphere(x, 1 + h + 0.25, z, 0.38, gold);
      for (let y = 4; y < h; y += 1.4) b.box(x, y, z + 0.45, 0.2, 0.7, 0.3, wood);
    });
    b.box(0, 1, 1.5, 1.4, 2.2, 0.2, wood);
  },
  colosseum(b) {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, x = Math.cos(a) * 3.4, z = Math.sin(a) * 2.8;
      const levels = i > 10 && i < 16 ? 2 : 4;
      for (let l = 0; l < levels; l++) b.studded(x, l * 1.1, z, 1.15, l % 2 ? 0.5 : 1.1, 1.15, l % 2 ? stone : tan);
    }
    b.box(0, 0, 0, 4.4, 0.3, 3.4, wall);
  },
  pyramid(b) {
    const step = (cx, cz, size) => {
      for (let i = 0, s = size; s > 0.4; i++, s -= 1) b.studded(cx, i * 0.75, cz, s, 0.75, s, i % 2 ? '#e6c675' : '#d9b462');
    };
    step(-1, -0.5, 7); step(3, 2.4, 3.5);
  },
  pearl(b) {
    [[-1.1, -0.5], [1.1, -0.5], [0, 1.2]].forEach(([x, z]) => b.strut([x * 1.8, 0, z * 1.8], [x * 0.4, 3.4, z * 0.4], 0.45, grey));
    b.sphere(0, 4, 0, 2, pink).cylinder(0, 5.6, 0, 0.45, 0.45, 4, grey).sphere(0, 10.4, 0, 1.35, pink)
      .cylinder(0, 11.4, 0, 0.25, 0.25, 2, grey).sphere(0, 13.8, 0, 0.65, pink).strut([0, 14, 0], [0, 17, 0], 0.18, grey);
  },
  merlion(b) {
    b.cylinder(0, 0, 0, 2.6, 3, 0.8, glass).box(0, 0.8, 0, 2.6, 2, 2.6, white).box(0, 2.8, 0, 2, 2.4, 2, white)
      .studded(0, 5.2, 0.2, 3, 2.6, 2.8, white).box(0, 5.6, 1.9, 1.6, 1.2, 0.8, white)
      .box(-0.7, 6.9, 1.65, 0.4, 0.4, 0.2, dark).box(0.7, 6.9, 1.65, 0.4, 0.4, 0.2, dark)
      .strut([0, 5.8, 2.2], [0, 3, 4], 0.45, '#9fd4e2').strut([0, 3, 4], [0, 0.5, 4.8], 0.45, '#9fd4e2');
  },
  bungalow(b) {
    const hut = (x, z) => {
      [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]].forEach(([dx, dz]) => b.box(x + dx, 0, z + dz, 0.25, 1, 0.25, wood));
      b.box(x, 1, z, 2.3, 0.3, 2.3, wood).box(x, 1.3, z, 1.9, 1.5, 1.9, white).box(x, 1.3, z + 0.97, 0.6, 1, 0.1, dark)
        .cylinder(x, 2.8, z, 0.15, 1.75, 1.4, tan, 4);
    };
    hut(-3, 0); hut(0, -0.3); hut(3, 0);
    b.box(0, 0.9, 1.5, 8, 0.3, 0.9, wood).box(0, 0.9, 3, 0.9, 0.3, 2.6, wood);
    palm(b, -3.5, -2.8, 3.5);
  },
  opera(b) {
    b.studded(0, 0, 0, 8, 0.8, 5, stone);
    const sail = (x, z, h) => {
      for (let i = 0; i < 6; i++) {
        const t = i / 6;
        b.box(x + t * t * 1.4, 0.8 + i * h / 6, z, 1.9 * (1 - t) + 0.3, h / 6, 2.2 * (1 - t * 0.8), white);
      }
    };
    sail(-2.6, 0, 3.6); sail(-0.6, 0, 5.4); sail(1.5, 0, 4.2); sail(-1.4, -1.8, 3);
  },
  liberty(b) {
    const skin = '#7fc3ad';
    b.studded(0, 0, 0, 5, 1, 5, stone).box(0, 1, 0, 3, 3.5, 3, tan).box(0, 4.5, 0, 3.4, 0.5, 3.4, stone)
      .cylinder(0, 5, 0, 0.8, 1.35, 4, skin, 8).box(0, 9, 0, 1.2, 1.2, 1.2, skin)
      .strut([0.7, 8.4, 0], [2, 11.6, 0], 0.55, skin).box(2, 11.6, 0, 0.9, 0.3, 0.9, gold).sphere(2, 12.4, 0, 0.5, '#f4a83a')
      .box(-1.1, 7, 0.6, 0.9, 1.4, 0.35, skin);
    for (let i = -2; i <= 2; i++) b.strut([0, 10, 0], [i * 0.55, 11.3 - Math.abs(i) * 0.18, 0], 0.16, skin);
  },
  burj(b) {
    [[2.6, 4], [2, 4], [1.5, 3.5], [1, 3], [0.6, 2.5]].reduce((y, [r, h]) => {
      b.cylinder(0, y, 0, r * 0.92, r, h, glass, 6).box(0, y + h - 0.2, 0, r * 1.4, 0.3, r * 1.4, white);
      return y + h;
    }, 0);
    b.strut([0, 17, 0], [0, 20, 0], 0.2, grey);
  },
  taj(b) {
    b.studded(0, 0, 0, 8, 1, 8, stone).box(0, 1, 0, 4.6, 3.4, 4.6, white).box(0, 1, 2.35, 1.4, 2.4, 0.15, grey)
      .cylinder(0, 4.4, 0, 1.4, 1.4, 0.8, white).sphere(0, 6.2, 0, 1.7, white).box(0, 7.8, 0, 0.2, 1.2, 0.2, gold);
    [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]].forEach(([x, z]) =>
      b.cylinder(x, 1, z, 0.3, 0.4, 6, white).sphere(x, 7.3, z, 0.55, white));
  },
  pagoda(b) {
    b.studded(0, 0, 0, 5.4, 0.7, 5.4, grey);
    for (let i = 0; i < 5; i++) {
      const y = 0.7 + i * 2.1, w = 3.4 - i * 0.42;
      b.box(0, y, 0, w * 0.72, 1.4, w * 0.72, red).box(0, y + 1.4, 0, w + 1.1, 0.35, w + 1.1, dark)
        .box(0, y + 1.75, 0, w, 0.35, w, dark);
    }
    b.strut([0, 11, 0], [0, 13.5, 0], 0.25, gold);
  },
  heaven(b) {
    b.cylinder(0, 0, 0, 4.4, 4.6, 0.7, white, 20).cylinder(0, 0.7, 0, 3.6, 3.8, 0.7, white, 20);
    [[2.5, 3.2], [2, 2.6], [1.5, 2]].reduce((y, [r, top]) => {
      b.cylinder(0, y, 0, r * 0.8, r * 0.8, 1.2, red, 16).cylinder(0, y + 1.2, 0, r * 0.55, top, 1, blue, 16);
      return y + 2.2;
    }, 1.4);
    b.sphere(0, 8.4, 0, 0.55, gold);
  },
  taipei(b) {
    b.box(0, 0, 0, 3.6, 2, 3.6, '#6fae9e');
    for (let i = 0; i < 8; i++) b.cylinder(0, 2 + i * 1.5, 0, 2, 1.45, 1.4, '#79bcab', 4);
    b.box(0, 14, 0, 1.2, 1.4, 1.2, '#6fae9e').strut([0, 15, 0], [0, 18, 0], 0.25, grey);
  },
  watarun(b) {
    b.studded(0, 0, 0, 7, 0.8, 7, stone);
    const spire = (x, z, s) => {
      for (let i = 0; i < 6; i++) b.cylinder(x, 0.8 + i * 1.4 * s, z, (1.9 - i * 0.28) * s, (2.1 - i * 0.28) * s, 1.4 * s, i % 2 ? gold : white, 8);
      b.strut([x, 0.8 + 8.4 * s, z], [x, 0.8 + 11 * s, z], 0.25 * s, gold);
    };
    spire(0, 0, 1);
    [[-2.7, -2.7], [2.7, -2.7], [-2.7, 2.7], [2.7, 2.7]].forEach(([x, z]) => spire(x, z, 0.45));
  },
  christ(b) {
    b.cylinder(0, 0, 0, 2, 4, 3, green, 7).cylinder(0, 3, 0, 1.1, 2, 2.5, '#6fa463', 7).box(0, 5.5, 0, 1.6, 1.2, 1.6, grey)
      .box(0, 6.7, 0, 1.1, 4, 0.9, white).box(0, 9.4, 0, 6.4, 0.7, 0.7, white).box(0, 10.7, 0, 0.9, 0.9, 0.9, white);
  },
  goldengate(b) {
    b.box(0, 2.2, 0, 11, 0.4, 1.6, red);
    [-3, 3].forEach(x => {
      b.box(x, 0, -0.7, 0.55, 8, 0.4, red).box(x, 0, 0.7, 0.55, 8, 0.4, red);
      [4.5, 6.3, 7.8].forEach(y => b.box(x, y, 0, 0.5, 0.35, 1.4, red));
    });
    [-0.7, 0.7].forEach(z => {
      const pts = [[-5.5, 2.4], [-3, 8], [-1.5, 4.2], [0, 3], [1.5, 4.2], [3, 8], [5.5, 2.4]];
      for (let i = 0; i < pts.length - 1; i++) b.strut([pts[i][0], pts[i][1], z], [pts[i + 1][0], pts[i + 1][1], z], 0.2, red);
    });
  },
  cntower(b) {
    b.cylinder(0, 0, 0, 0.55, 1.4, 11, stone, 6).cylinder(0, 9, 0, 1.9, 1.2, 1, grey, 14).cylinder(0, 10, 0, 1.5, 1.9, 0.8, glass, 14)
      .cylinder(0, 11, 0, 0.35, 0.5, 3, stone).strut([0, 14, 0], [0, 17.5, 0], 0.22, red);
    house(b, 2.6, 0, 1.6, 3, glass, grey); house(b, -2.5, 1, 1.6, 2.2, wall, roof);
  },
  mosque(b) {
    b.studded(0, 0, 0, 7, 0.8, 6, stone).box(0, 0.8, 0, 4.6, 2.8, 4, '#d9c7b4').sphere(0, 3.8, 0, 2.2, '#8fa9b5').box(0, 5.8, 0, 0.2, 1.2, 0.2, gold);
    [[-3.3, -2.6], [3.3, -2.6], [-3.3, 2.6], [3.3, 2.6]].forEach(([x, z]) =>
      b.cylinder(x, 0.8, z, 0.28, 0.35, 8, stone).cylinder(x, 8.8, z, 0.02, 0.45, 1.6, '#6d8b99'));
  },
  basil(b) {
    b.studded(0, 0, 0, 6.4, 1, 5, '#b7503f');
    [[0, 0, 7, red], [-2.2, 1, 4.6, green], [2.2, 1, 5, blue], [-1.6, -1.5, 5.6, gold], [1.6, -1.5, 4.4, pink]].forEach(([x, z, h, c]) => {
      b.cylinder(x, 1, z, 0.65, 0.75, h, '#c8654d', 8).sphere(x, h + 1.7, z, 0.95, c).cylinder(x, h + 2.3, z, 0.02, 0.55, 1.3, c);
    });
  },
  windmill(b) {
    b.cylinder(0, 0, 0, 1.5, 2.4, 6, wall, 8).cylinder(0, 6, 0, 0.3, 1.9, 1.8, roof, 8);
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, y]) => {
      b.strut([0, 6, 2.1], [x * 3.4, 6 + y * 3.4, 2.1], 0.25, wood);
      b.strut([x * 1, 6 + y * 1.5, 2.1], [x * 2.8, 6 + y * 3.3, 2.1], 0.7, white);
    });
    for (let i = -3; i <= 3; i++) b.box(i, 0, 3.4, 0.5, 0.8, 0.5, i % 2 ? red : gold);
  },
  castle(b) {
    b.studded(0, 0, 0, 6, 1, 5, grey).box(0, 1, 0, 3.6, 3.5, 3, white).cylinder(0, 4.5, 0, 0.05, 2.5, 2, blue, 4);
    [[-2.6, 2, 5.5], [2.6, 2, 4.5], [-2.4, -2, 7], [2.4, -2, 6]].forEach(([x, z, h]) =>
      b.cylinder(x, 0, z, 0.75, 0.85, h, white, 8).cylinder(x, h, z, 0.02, 1.1, 2.2, blue, 8));
  },
  parthenon(b) {
    b.studded(0, 0, 0, 8.4, 0.6, 5.4, stone).studded(0, 0.6, 0, 7.6, 0.6, 4.6, stone);
    for (let x = -3; x <= 3; x += 1.2) [-1.8, 1.8].forEach(z => b.cylinder(x, 1.2, z, 0.3, 0.38, 3.8, white, 8));
    b.box(0, 5, 0, 7.4, 0.7, 4.4, stone).box(0, 5.7, 0, 5.4, 0.6, 4.2, stone).box(0, 6.3, 0, 3, 0.6, 4, stone);
  },
  santorini(b) {
    [[-2, 0, 0, 2.6, 2], [1, 0, 1, 2.4, 1.4], [0.4, 1.4, -1.4, 3, 2.4], [2.8, 0, -1, 2, 2.6]].forEach(([x, y, z, w, h]) =>
      b.box(x, 0, z, w, y + h, w, white).box(x, y + h - 1.2, z + w / 2, 0.6, 1, 0.1, blue));
    b.sphere(0.4, 3.9, -1.4, 1.3, blue).sphere(-2, 2, 0, 1.05, blue);
  },
  moai(b) {
    [[-2.4, 0, 0.85], [0, -0.6, 1.1], [2.4, 0.2, 0.95]].forEach(([x, z, s]) => {
      b.box(x, 0, z, 1.8 * s, 2 * s, 1.5 * s, '#8d908a').box(x, 2 * s, z, 1.6 * s, 3 * s, 1.5 * s, '#9a9d96')
        .box(x, 2.8 * s, z + 0.9 * s, 0.45 * s, 1.5 * s, 0.4 * s, '#8d908a').box(x, 4.3 * s, z + 0.8 * s, 1.7 * s, 0.4 * s, 0.35 * s, '#7d807b');
    });
  },
  ruins(b) {
    for (let i = 0; i < 4; i++) b.studded(-0.5, i * 0.8, -0.5 - i * 0.7, 7 - i, 0.8, 5 - i, i % 2 ? '#a8a58f' : green);
    [[-2, 0], [0, -0.5], [1.4, 0.4]].forEach(([x, z]) => b.box(x, 2.4, z - 1, 1.1, 1.2, 1, grey));
    b.cylinder(3.2, 0, -2, 0.2, 1.8, 8, '#5c8a52', 7);
  },
  skyline(b) {
    [[-2.6, 0, 6, glass], [-0.8, -1, 11, '#5d8fa8'], [1.2, 0.4, 8, stone], [2.8, -0.8, 9.5, glass], [0, 1.8, 4, wall]].forEach(([x, z, h, c]) => {
      b.studded(x, 0, z, 1.7, h, 1.7, c);
      for (let y = 1; y < h - 0.5; y += 1.2) b.box(x, y, z + 0.87, 1.3, 0.45, 0.1, white);
    });
  },
  beach(b) {
    b.studded(0, 0, 0, 7, 0.5, 6, '#f0dc98');
    palm(b, -2.4, -1, 4.5); palm(b, 1.8, -1.8, 3.4);
    b.box(1.6, 0.5, 1.4, 0.2, 2.2, 0.2, white).cylinder(1.6, 2.7, 1.4, 0.05, 1.7, 0.8, red, 8).box(-0.8, 0.5, 1.6, 2, 0.2, 1, blue);
  },
  // Any place without its own landmark gets a little town with a flag. The seed keeps it stable.
  town(b, seed = 0) {
    const walls = [wall, white, '#e7a78f', '#a9cbd6'], roofs = [roof, dark, red, blue];
    const pick = (list, i) => list[(seed + i) % list.length];
    house(b, -2, 0.2, 2.2, 2.4 + (seed % 3), pick(walls, 0), pick(roofs, 1));
    house(b, 0.6, -1.4, 2, 3.8 + (seed % 2), pick(walls, 1), pick(roofs, 2));
    house(b, 2.2, 1, 1.8, 2, pick(walls, 2), pick(roofs, 0));
    b.box(0, 0, 2.2, 0.25, 5.5, 0.25, grey).box(0.9, 4.4, 2.2, 1.6, 1.1, 0.15, pick([red, gold, pink], seed));
  },
};

export function buildLandmark(type, seed) {
  const builder = new BrickBuilder();
  (LANDMARKS[type] || LANDMARKS.town)(builder, seed);
  return builder.mesh();
}
