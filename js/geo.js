// Pure geography maths: no DOM, no Three.js scene. Easy to test on its own.
import * as THREE from 'three';
import { W, H, LAND_B64 } from '../data/land.js';

const D2R = Math.PI / 180;
const mask = Uint8Array.from(atob(LAND_B64), c => c.charCodeAt(0));

export function isLand(lat, lon) {
  const x = Math.floor(((((lon + 180) % 360) + 360) % 360) / 360 * W);
  const y = Math.min(H - 1, Math.max(0, Math.floor((90 - lat) / 180 * H)));
  const k = y * W + Math.min(W - 1, x);
  return (mask[k >> 3] >> (k & 7)) & 1;
}

/** lat/lon (degrees) -> unit vector. +Y is the north pole, lon 0 faces +Z. */
export function toVector(lat, lon) {
  const p = lat * D2R, t = lon * D2R;
  return new THREE.Vector3(Math.cos(p) * Math.sin(t), Math.sin(p), Math.cos(p) * Math.cos(t));
}

export function toLatLon(v) {
  const n = v.clone().normalize();
  return { lat: Math.asin(n.y) / D2R, lon: Math.atan2(n.x, n.z) / D2R };
}

/** Rotation that stands an object upright on the globe, its front (+Z) facing south. */
export function surfaceQuaternion(dir) {
  const up = dir.clone().normalize();
  const east = new THREE.Vector3(0, 1, 0).cross(up);
  if (east.lengthSq() < 1e-8) east.set(1, 0, 0);
  east.normalize();
  const south = east.clone().cross(up);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(east, up, south));
}

export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * D2R, dLon = (b.lon - a.lon) * D2R;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatCoords(lat, lon) {
  return `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'} / ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`;
}

/** Small seeded random generator so the world looks the same on every visit. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
