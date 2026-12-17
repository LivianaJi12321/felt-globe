// Which photos of a place are built into its landmark. One photo = one floor.
import { groupByFolder } from './folders.js';

export const MAX_FLOORS = 10;

/**
 * Every photo adds a floor until there are ten; photos added after that change nothing.
 * Floors of the same folder stand together, on a plate in the folder's colour.
 */
export function floorPhotos(photos, folders) {
  const first = [...photos].sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)).slice(0, MAX_FLOORS);
  return groupByFolder(first, folders).flatMap(g => g.photos);
}

const BRICK_COLOURS = ['#d9503f', '#e8943a', '#f2c85b', '#a9d176', '#5f9a55', '#4fa9c6', '#4a86b8',
  '#8b6bb0', '#d9647c', '#e8dfc8', '#a7784a', '#f5f3ec'];

/**
 * Three different random brick colours for a floor: [walls, ledge, details].
 * The photo's id is the seed, so a floor keeps its colours after a reload. The picture itself is not used.
 */
export function randomColours(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const left = [...BRICK_COLOURS];
  return [0, 1, 2].map(() => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1;
    return left.splice(((seed ^ (seed >>> 13)) >>> 0) % left.length, 1)[0];
  });
}
