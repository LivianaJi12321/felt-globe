// Scene, camera, lights, landmark markers and pointer picking.
// The UI never touches Three.js directly — it only talks to the object returned here.
import * as THREE from 'three';
import { OrbitControls } from '../../vendor/OrbitControls.js';
import { createTerrain } from './terrain.js';
import { buildLandmark } from './landmarks.js';
import { MAX_FLOORS } from '../floors.js';
import { BrickBuilder, brickMaterial, dimmableMaterial } from './bricks.js';
import { toVector, toLatLon, surfaceQuaternion, isLand } from '../geo.js';
import { GLOBE } from '../config.js';

const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function createGlobe(canvas, { onSelectPlace, onPickSurface, onHover, onSpin }) {
  const R = GLOBE.radius;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  camera.position.copy(toVector(18, 12)).multiplyScalar(34);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: 0.08,
    minDistance: 15, maxDistance: 55, autoRotate: !matchMedia('(prefers-reduced-motion: reduce)').matches,
    autoRotateSpeed: 0.35 });

  scene.add(new THREE.HemisphereLight('#fffdf2', '#5f8f86', 1.7));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 10, far: 60 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const terrain = createTerrain();
  scene.add(terrain.group);

  const markers = new THREE.Group();
  scene.add(markers);

  /**
   * Push landmarks apart so that e.g. London and Paris don't sit inside each other.
   * A landmark that stands on land is never pushed into the sea.
   */
  function spread(places) {
    const dirs = places.map(p => toVector(p.lat, p.lon));
    const onLand = places.map(p => isLand(p.lat, p.lon));
    const ok = (dir, i) => {
      const { lat, lon } = toLatLon(dir);
      return !onLand[i] || isLand(lat, lon);
    };
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let i = 0; i < dirs.length; i++) for (let j = i + 1; j < dirs.length; j++) {
        const angle = dirs[i].angleTo(dirs[j]);
        if (angle >= GLOBE.minSeparation) continue;
        const push = dirs[i].clone().sub(dirs[j]);
        if (push.lengthSq() < 1e-8) push.set(0.01, 0, 0.01);
        push.setLength((GLOBE.minSeparation - angle) / 2);
        const a = dirs[i].clone().add(push).normalize();
        const b = dirs[j].clone().sub(push).normalize();
        if (ok(a, i)) dirs[i] = a;
        if (ok(b, j)) dirs[j] = b;
        moved = true;
      }
      if (!moved) break;
    }
    return dirs;
  }

  function baseplate(land) {
    const b = new BrickBuilder(), color = land ? '#c9dc8e' : '#eed99a';
    for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++)
      if (x * x + z * z <= 13) b.studded(x, -1, z, 1, 1, 1, color);
    return b.mesh();
  }

  /** Fills the gap between the landmark and the ground or the sea. It stays down when the landmark rises. */
  function foundation(land) {
    return new BrickBuilder().box(0, -4, 0, 5, 3.1, 5, land ? '#a9d176' : '#eed99a').mesh();
  }

  /** How big a landmark is for its number of photos (0 or 1 = smallest, MAX_FLOORS = full size). */
  function growSize(photos) {
    return 0.45 + 0.55 * (Math.max(photos, 1) - 1) / (MAX_FLOORS - 1);
  }

  /** An invisible cylinder around the model, so clicks don't slip through lattice towers. */
  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  function hitArea(height) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, height, 8), invisible);
    mesh.position.y = height / 2;
    return mesh;
  }

  /**
   * Redraw all landmarks from the list of places.
   * floorsByPlace: Map(placeId -> [{ kind, palette, plate }]) — one entry per chosen photo, bottom first. plate = colour of its folder.
   */
  function setPlaces(places, floorsByPlace = new Map()) {
    markers.traverse(node => node.geometry?.dispose());
    markers.clear();
    const dirs = spread(places);
    places.forEach((place, i) => {
      const dir = dirs[i];
      const marker = new THREE.Group();
      const model = new THREE.Group(); // everything you see; it rises while the pointer is on it
      const landmark = buildLandmark(place.landmark, hash(place.id));
      landmark.geometry.computeBoundingBox();
      const land = isLand(place.lat, place.lon), base = foundation(land);
      // Felt grows instead of stacking: 1 photo = a small landmark, 10 photos = full size
      const photos = Math.min(MAX_FLOORS, (floorsByPlace.get(place.id) || []).length);
      const grow = growSize(photos);
      const grown = new THREE.Group();
      grown.add(landmark, baseplate(land));
      grown.scale.setScalar(grow);
      model.add(grown);
      const height = landmark.geometry.boundingBox.max.y * grow;
      marker.add(model, base, hitArea(height)); // the hit area stays put, so the landmark can't slip away from the pointer
      marker.position.copy(dir).multiplyScalar(R + 0.36);
      marker.quaternion.copy(surfaceQuaternion(dir));
      marker.scale.setScalar(GLOBE.landmarkUnit);
      marker.userData = { id: place.id, dir, model, base, rise: 0, speed: 0 };
      markers.add(marker);
    });
    terrain.clearAround(dirs, GLOBE.minSeparation * 0.6);
    paintMarkers();
  }

  // ---- search spotlight ------------------------------------------------
  let lit = null;       // Set of place ids that stay bright, or null when nothing is searched
  let dimming = 0;      // 0 = normal, 1 = fully dimmed (animated in the loop)

  function paintMarkers() {
    if (!lit) return; // everything brightens together, so materials can stay as they are
    for (const marker of markers.children) {
      const material = lit.has(marker.userData.id) ? brickMaterial : dimmableMaterial;
      const { model, base } = marker.userData;
      base.material = material;
      model.traverse(node => { if (node.isMesh) node.material = material; });
    }
  }

  /** Keep these landmarks bright, dim the rest, and (unless turn is false) face them. Pass null to go back to normal. */
  function spotlight(ids, { turn = true } = {}) {
    lit = ids?.length ? new Set(ids) : null;
    if (!lit) return;
    paintMarkers();
    if (!turn) return;
    const dirs = markers.children.filter(g => lit.has(g.userData.id)).map(g => g.userData.dir);
    if (!dirs.length) return;
    // Face the middle of the group; if it is spread around the world, face the one nearest to the viewer
    const middle = dirs.reduce((sum, d) => sum.add(d), new THREE.Vector3()).normalize();
    const together = dirs.every(d => d.angleTo(middle) < 0.8);
    const target = together ? middle : [...dirs].sort((a, b) => a.angleTo(camera.position) - b.angleTo(camera.position))[0];
    const { lat, lon } = toLatLon(target);
    flyTo(lat - 12, lon, homeDistance() * (together ? 0.75 : 1));
  }

  // ---- camera flights -------------------------------------------------
  let flight = null;
  let focused = false;
  let panelInset = { x: 0, y: 0 };
  const offset = { x: 0, y: 0 };

  function homeDistance() {
    // Back away on narrow screens so the whole planet stays visible
    return Math.min(55, 34 / Math.min(1, camera.aspect * 1.15));
  }

  function flyTo(lat, lon, distance) {
    const from = new THREE.Spherical().setFromVector3(camera.position);
    const to = new THREE.Spherical().setFromVector3(toVector(Math.max(-62, Math.min(62, lat)), lon).multiplyScalar(distance));
    let turn = to.theta - from.theta;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // shortest way round
    flight = { from, to, turn, start: performance.now() };
    controls.autoRotate = false;
  }

  function focusPlace(id, inset) {
    const marker = markers.children.find(g => g.userData.id === id);
    if (!marker) return;
    const { lat, lon } = toLatLon(marker.userData.dir);
    focused = true;
    hovered = null;
    panelInset = inset;
    flyTo(lat - 27, lon, Math.min(40, 24 / Math.min(1, camera.aspect * 1.3)));
  }

  function clearFocus() { focused = false; }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();
  camera.position.setLength(homeDistance());

  // ---- hover ----------------------------------------------------------
  // The landmark under the pointer grows and lifts off the ground with a small bounce, then settles back.
  const HOVER = { grow: 0.9, lift: 3, stiffness: 190, damping: 15 };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let hovered = null, lastFrame = performance.now();
  function animateHover() {
    const now = performance.now(), dt = Math.min(0.033, (now - lastFrame) / 1000);
    lastFrame = now;
    for (const { userData: m } of markers.children) {
      const goal = m.id === hovered ? 1 : 0;
      if (m.rise === goal && !m.speed) continue;
      m.speed += ((goal - m.rise) * HOVER.stiffness - m.speed * HOVER.damping) * dt;
      m.rise += m.speed * dt;
      if (calm.matches || (Math.abs(goal - m.rise) < 0.001 && Math.abs(m.speed) < 0.01)) { m.rise = goal; m.speed = 0; }
      m.model.scale.setScalar(1 + HOVER.grow * m.rise);
      m.model.position.y = Math.max(0, HOVER.lift * m.rise); // never sinks into the ground
    }
  }
  function hover(id, event) {
    hovered = id;
    canvas.classList.toggle('on-landmark', !!id); // the felting-needle cursor gets a puff of wool (see style.css)
    onHover(id, event);
  }

  // ---- pointer --------------------------------------------------------
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
  function pick(event) {
    pointer.set(event.clientX / innerWidth * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects([markers, ...terrain.solid], true)[0];
    if (!hit) return null;
    let node = hit.object;
    while (node && node.parent !== markers) node = node.parent;
    return node ? { id: node.userData.id } : { point: hit.point };
  }

  let down = null, hoverQueued = null;
  canvas.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY };
    flight = null;
    controls.autoRotate = false;
  });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6 || e.button !== 0) return;
    down = null;
    const result = pick(e);
    if (result?.id) onSelectPlace(result.id);
    else if (result) onPickSurface(toLatLon(result.point), e);
    else onPickSurface(null);
  });
  canvas.addEventListener('pointermove', e => { if (!e.buttons) hoverQueued = e; else hover(null); });
  canvas.addEventListener('pointerleave', () => { hoverQueued = null; hover(null); });

  // ---- spinning -------------------------------------------------------
  // Tell the app each time the user has turned the globe by another small step (not for camera flights or idle turning)
  const STEP = 0.07; // radians, about 4 degrees
  const lastDir = camera.position.clone().normalize(), nowDir = new THREE.Vector3();
  let turned = 0, lastStep = 0;
  function trackSpin(byUser) {
    nowDir.copy(camera.position).normalize();
    const angle = nowDir.angleTo(lastDir);
    lastDir.copy(nowDir);
    if (!byUser) { turned = 0; return; }
    turned += angle;
    const now = performance.now();
    if (turned < STEP || now - lastStep < 45) return;
    turned = 0;
    lastStep = now;
    onSpin?.(Math.min(1, angle / 0.06)); // 0 = slow, 1 = fast
  }

  // ---- loop -----------------------------------------------------------
  const spherical = new THREE.Spherical();
  renderer.setAnimationLoop(() => {
    const flying = !!flight;
    if (flight) {
      const t = Math.min(1, (performance.now() - flight.start) / 1100);
      const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      const { from, to, turn } = flight;
      spherical.set(THREE.MathUtils.lerp(from.radius, to.radius, e), THREE.MathUtils.lerp(from.phi, to.phi, e), from.theta + turn * e);
      camera.position.setFromSpherical(spherical);
      if (t === 1) flight = null;
    }
    dimming += ((lit ? 1 : 0) - dimming) * 0.1;
    terrain.setBrightness(1 - 0.8 * dimming);

    // Shift the picture so the chosen landmark sits in the space beside the panel
    offset.x += ((focused ? panelInset.x / 2 : 0) - offset.x) * 0.08;
    offset.y += ((focused ? panelInset.y / 2 - innerHeight * 0.35 : 0) - offset.y) * 0.08;
    camera.setViewOffset(innerWidth, innerHeight, offset.x, offset.y, innerWidth, innerHeight);

    controls.rotateSpeed = Math.max(0.25, (camera.position.length() - R) / 30);
    controls.update();
    trackSpin(!flying && !controls.autoRotate);

    // The sun follows the viewer so the side you look at is always lit
    sun.position.set(-14, 16, 18).applyQuaternion(camera.quaternion);

    if (hoverQueued) {
      hover(pick(hoverQueued)?.id ?? null, hoverQueued);
      hoverQueued = null;
    }
    animateHover();
    renderer.render(scene, camera);
  });

  return { setPlaces, spotlight, focusPlace, clearFocus, flyHome: () => flyTo(18, toLatLon(camera.position).lon, homeDistance()) };
}
