// A place becomes a tower: one floor per photo, with the place's landmark on the roof.
import { BrickBuilder } from './bricks.js';
import { MAX_FLOORS } from '../floors.js';

const W = 5, FLOOR_H = 1.7;
const FALLBACK = ['#e8dfc8', '#a9aeae', '#f5f3ec'];
const white = '#f5f3ec', dark = '#3f5f5a', glass = '#7fb0c4',
  wood = '#a7784a', green = '#5f9a55';

function shell(b, y, wall, ledge) {
  b.box(0, y, 0, W, FLOOR_H, W, wall);
  b.box(0, y + FLOOR_H - 0.2, 0, W + 0.4, 0.2, W + 0.4, ledge);
}

// The palette comes from floors.js: a = walls, c = ledge, d = details. Only windows, trees and snow keep their own.
const FLOORS = {
  house(b, y, [a, c, d]) {
    shell(b, y, a, c);
    for (const x of [-1.5, 1.5]) {
      b.box(x, y + 0.45, W / 2 + 0.04, 1, 0.85, 0.1, glass);
      b.box(x - 0.65, y + 0.45, W / 2 + 0.06, 0.2, 0.85, 0.1, d);
      b.box(x + 0.65, y + 0.45, W / 2 + 0.06, 0.2, 0.85, 0.1, d);
    }
  },
  tree(b, y, [a, c]) {
    shell(b, y, a, c);
    for (const x of [-1.5, 1.5]) {
      b.box(x, y, W / 2 + 0.4, 1.1, 0.5, 0.7, wood);
      b.box(x, y + 0.5, W / 2 + 0.4, 0.8, 0.5, 0.8, green);
      b.box(x, y + 1, W / 2 + 0.4, 0.4, 0.5, 0.4, green);
    }
  },
  lighthouse(b, y, [a, c]) {
    b.cylinder(0, y, 0, 2.2, 2.3, FLOOR_H - 0.5, a, 16);
    b.cylinder(0, y + FLOOR_H - 0.5, 0, 2.2, 2.2, 0.5, c, 16);
    b.box(0, y + 0.6, 2.25, 0.5, 0.6, 0.12, dark);
  },
  cafe(b, y, [a, c, d]) {
    shell(b, y, a, c);
    for (const x of [-1.5, 1.5]) b.box(x, y + 0.1, W / 2 + 0.05, 1.2, 0.8, 0.1, glass);
    for (let k = -2; k <= 2; k++) b.box(k, y + 1, W / 2 + 0.45, 1, 0.25, 0.9, k % 2 ? white : d);
  },
  tower(b, y, [a, c, d]) {
    shell(b, y, a, c);
    for (const x of [-2, -1, 0, 1, 2]) {
      b.box(x, y + 0.3, W / 2 + 0.03, 0.5, 1, 0.08, glass);
      b.box(W / 2 + 0.03, y + 0.3, x, 0.08, 1, 0.5, d);
    }
  },
  mountain(b, y, [a, c]) {
    b.box(0, y, 0, W, FLOOR_H / 2, W, a);
    b.box(0, y + FLOOR_H / 2, 0, W, FLOOR_H / 2, W, c);
    b.box(0, y + FLOOR_H - 0.35, 0, W + 0.2, 0.35, W + 0.2, '#f7f8f5');
  },
  beach(b, y, [a, c, d]) {
    shell(b, y, a, c);
    b.box(1.5, y, W / 2 + 0.5, 0.15, 1.5, 0.15, white);
    b.cylinder(1.5, y + 1.4, W / 2 + 0.5, 0.9, 0.9, 0.2, d, 10);
  },
  night(b, y, [a, c]) {
    shell(b, y, a, c);
    for (const x of [-1.6, -0.5, 0.5, 1.6]) b.box(x, y + 0.55, W / 2 + 0.04, 0.6, 0.6, 0.1, '#ffd86b');
  },
};

export function buildTowerMesh(floors) {
  if (!floors.length) return null;
  const shown = floors.slice(0, MAX_FLOORS); // floors.js already stops at ten
  const b = new BrickBuilder();
  let y = 0;
  shown.forEach((f, i) => {
    // Each folder stands on its own plate, so the landmark shows the trips inside it
    if (!i || f.plate !== shown[i - 1].plate) {
      const size = W + 1.6, h = 0.8;
      b.studded(0, y, 0, size, h, size, f.plate || '#e8dfc8');
      y += h;
    }
    (FLOORS[f.kind] || FLOORS.house)(b, y, f.palette || FALLBACK, i);
    y += FLOOR_H;
  });
  b.studded(0, y, 0, W + 0.6, 0.5, W + 0.6, shown.at(-1).palette?.[1] || '#c9694a');
  return { mesh: b.mesh(), height: y + 0.5 + 0.18 };
}
