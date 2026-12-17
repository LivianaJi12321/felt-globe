// The planet itself: rings of soft felt cells, then scenery. All instanced for speed.
import * as THREE from 'three';
import { BrickBuilder, dimmableMaterial, puffyBox, feltMaterial } from './bricks.js';
import { isLand, toVector, surfaceQuaternion, random } from '../geo.js';
import { GLOBE, COLORS } from '../config.js';

const inBox = (lat, lon, [s, n, w, e]) => lat >= s && lat <= n && lon >= w && lon <= e;
// [south, north, west, east] — deliberately rough, this is a toy world
const DESERTS = [[15, 32, -16, 34], [14, 32, 36, 58], [-31, -19, 118, 141], [38, 46, 76, 110],
  [25, 38, -117, -103], [-27, -17, -71, -68], [-28, -19, 14, 24], [27, 37, 52, 70]];
const MOUNTAINS = [[27, 36, 74, 98], [44, 47, 6, 15], [38, 54, -118, -108], [-45, 8, -74, -68],
  [41, 44, 40, 48], [60, 66, -154, -136]];

// Felt colours: deep blue sea, bright green land, sandy deserts, white snow
const FELT = {
  ocean: ['#22408f', '#26489a', '#1f3a85', '#2b4fa3', '#213d8c'],
  grass: ['#4f9a3a', '#5aa642', '#468f34', '#62ad48', '#4a9437'],
  snow: ['#efebe3', '#f5f2eb', '#e7e2d8'],
};
FELT.sand = ['#d9b56a', '#e2c07a', '#cfa95e', '#e8c987']; // warm sandy wool for deserts

function biome(lat, lon) {
  if (lat < -62 || lat > 70 || inBox(lat, lon, [60, 84, -58, -18])) return 'snow';
  if (DESERTS.some(b => inBox(lat, lon, b))) return 'sand';
  return 'grass';
}

function landShare(lat, lon, dLat, dLon) {
  let hits = 0;
  for (const i of [-0.33, 0, 0.33]) for (const j of [-0.33, 0, 0.33]) hits += isLand(lat + i * dLat, lon + j * dLon);
  return hits / 9;
}

function sceneryShapes() {
  const make = fn => { const b = new BrickBuilder(); fn(b); return b.geometry(); };
  const pine = c => b => {
    b.box(0, 0, 0, 0.5, 0.8, 0.5, '#8a6440');
    [[2, 0.7], [1.4, 1.5], [0.8, 2.3]].forEach(([w, y]) => b.box(0, y, 0, w, 0.8, w, c));
    b.box(0, 3.1, 0, 0.4, 0.4, 0.4, c);
  };
  const house = (wall, roof) => b => { b.box(0, 0, 0, 1.7, 2.2, 1.7, wall).studded(0, 2.2, 0, 1.9, 0.6, 1.9, roof); };
  const mountain = b => {
    [[4.4, 0, '#9fb184'], [3.4, 0.9, '#bcc0b9'], [2.5, 1.8, '#c9ccc6'], [1.6, 2.7, '#f4f5f1'], [0.8, 3.6, '#ffffff']]
      .forEach(([w, y, c]) => b.studded(0, y, 0, w, 0.9, w, c));
  };
  return {
    pine: make(pine('#4f8d4e')), pine2: make(pine('#3f7a58')),
    house1: make(house('#efd9a7', '#c9694a')), house2: make(house('#f5f3ec', '#4a86b8')), house3: make(house('#e7a78f', '#8a5a52')),
    mountain: make(mountain),
  };
}

export function createTerrain() {
  const R = GLOBE.radius, step = GLOBE.tileDeg, rand = random(GLOBE.seed);
  const tiles = [];
  const rows = Math.round(180 / step), dLat = 180 / rows;
  for (let r = 0; r < rows; r++) {
    const lat = -90 + (r + 0.5) * dLat;
    const cols = Math.max(6, Math.round(360 * Math.cos(lat * Math.PI / 180) / step));
    const dLon = 360 / cols;
    for (let c = 0; c < cols; c++) {
      const lon = -180 + (c + 0.5) * dLon;
      const land = landShare(lat, lon, dLat, dLon) >= 0.44;
      const type = land ? biome(lat, lon) : 'ocean';
      const palette = FELT[type];
      // Smooth-ish patches of colour look better than pure noise
      const patch = Math.floor((Math.sin(lat * 0.23 + lon * 0.11) + Math.sin(lon * 0.19 - lat * 0.31) + 2) * 1.1);
      const color = palette[(patch + (rand() < 0.28 ? 1 : 0)) % palette.length];
      const height = land ? 0.15 + (rand() < 0.16 ? 0.02 : 0) : 0.08; // felt cells are low and soft
      const width = 2 * Math.PI * R * Math.cos(lat * Math.PI / 180) / cols;
      tiles.push({ lat, lon, land, type, color, height, width, depth: R * dLat * Math.PI / 180 });
    }
  }

  const group = new THREE.Group();
  const base = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshStandardMaterial({ color: '#1b2450', roughness: 1 }));
  group.add(base);

  const boxMat = feltMaterial();
  // Each cell is a small soft pad of felt; the darker gaps between them show the grid
  const tileMesh = new THREE.InstancedMesh(puffyBox(1, 1, 1, 0.3), boxMat, tiles.length);
  const m = new THREE.Matrix4(), color = new THREE.Color(), scale = new THREE.Vector3();
  tiles.forEach((t, i) => {
    const dir = toVector(t.lat, t.lon), q = surfaceQuaternion(dir);
    scale.set(t.width * 0.9, t.height, t.depth * 0.9);
    tileMesh.setMatrixAt(i, m.compose(dir.clone().multiplyScalar(R + t.height / 2 - 0.02), q, scale));
    tileMesh.setColorAt(i, color.set(t.color));
  });
  tileMesh.receiveShadow = true;
  group.add(tileMesh);

  // Scenery
  const shapes = sceneryShapes();
  const lists = Object.fromEntries(Object.keys(shapes).map(k => [k, []]));
  for (const t of tiles) {
    if (!t.land) continue;
    const dice = rand();
    let kind = null, size = 0.1;
    if (MOUNTAINS.some(b => inBox(t.lat, t.lon, b)) && dice < 0.3) { kind = 'mountain'; size = 0.1 + rand() * 0.06; }
    else if (t.type === 'grass' && dice < 0.11) { kind = rand() < 0.5 ? 'pine' : 'pine2'; size = 0.085 + rand() * 0.04; }
    else if (t.type !== 'snow' && dice > 0.975) { kind = 'house' + (1 + Math.floor(rand() * 3)); size = 0.1 + rand() * 0.04; }
    else if (t.type === 'snow' && dice < 0.025) { kind = 'mountain'; size = 0.08; }
    if (kind) lists[kind].push({ dir: toVector(t.lat, t.lon), height: t.height, size });
  }

  const scenery = Object.entries(lists).map(([kind, items]) => {
    const mesh = new THREE.InstancedMesh(shapes[kind], dimmableMaterial, items.length);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, items };
  });

  /** Hide trees and houses where a landmark needs the room. */
  function clearAround(directions, angle) {
    for (const { mesh, items } of scenery) {
      items.forEach((item, i) => {
        const hidden = directions.some(d => d.angleTo(item.dir) < angle);
        const s = hidden ? 0 : item.size;
        mesh.setMatrixAt(i, m.compose(item.dir.clone().multiplyScalar(R + item.height - 0.02),
          surfaceQuaternion(item.dir), scale.set(s, s, s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  clearAround([], 0);

  const seaColor = base.material.color.clone();
  /** 1 = normal daylight, lower = darker. */
  function setBrightness(k) {
    boxMat.color.setScalar(k);
    dimmableMaterial.color.setScalar(k);
    base.material.color.copy(seaColor).multiplyScalar(k);
  }

  return { group, solid: [base, tileMesh], clearAround, setBrightness };
}
