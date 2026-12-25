// Things that change during play: the glass windows, the scooter and the brick wickets.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { WALL_X, WINDOW_SIZE } from '../game/street.js';
import { Kit } from './kit.js';
import { C } from './palette.js';
import { Person, makeAunty } from './people.js';

/** A glazed bay window. White paint and clean glass, so nobody can say they did not see it. */
export function makePane(i) {
  const root = new THREE.Group();
  const { w, h, out } = WINDOW_SIZE;
  const kit = new Kit();
  const bar = (bw, bh, bd, x, y, z) => kit.box('wood', bw, bh, bd, '#fffaf0', x, y, z);
  for (const y of [-h / 2, h / 2]) bar(w + 0.1, 0.09, out + 0.05, 0, y, out / 2);
  for (const x of [-w / 2, 0, w / 2]) bar(x ? 0.08 : 0.05, h, x ? 0.08 : 0.05, x, 0, out);
  bar(w, 0.05, 0.05, 0, 0.22, out);
  for (const s of [-1, 1]) bar(0.06, h, 0.06, s * (w / 2), 0, 0.12);
  kit.box('plaster', w + 0.3, 0.06, out + 0.26, C.roof, 0, h / 2 + 0.09, out / 2);
  kit.box('plain', w - 0.05, h, 0.02, '#4a3a2c', 0, 0, 0.17);
  root.add(kit.build());
  const curtains = new Kit();
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) curtains.add('plain', new THREE.CylinderGeometry(0.03, 0.036, h - 0.12, 8), ['#e8dcc0', '#c9d6d4', '#e4c9b4'][i % 3], { p: [s * (w / 2 - 0.07 - k * 0.052), 0, 0.27] });
  root.add(curtains.build());
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.02, h - 0.08, out - 0.06),
    new THREE.MeshStandardMaterial({ color: '#9fd4e6', emissive: '#3f93b0', emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.04, metalness: 0.1, envMapIntensity: 2.2 }),
  );
  glass.position.z = out / 2 + 0.03;
  root.add(glass);
  const aunty = makeAunty(['#8e2f52', '#2f6650', '#5f3f74', '#a8612a', '#2d5277'][i % 5]).root;
  aunty.position.set(0.3, -h / 2 - 0.72, 0.36); // beside the middle bar
  aunty.visible = false;
  root.add(aunty);
  return { root, glass, aunty };
}

export function placePane(pane, slot) {
  pane.root.position.set(slot.side * WALL_X, slot.y, slot.z);
  pane.root.rotation.y = -slot.side * (Math.PI / 2);
}

/** Drives along +x. */
export function makeScooter() {
  const root = new THREE.Group();
  const kit = new Kit();
  const paint = '#7e9a94';
  for (const x of [-0.6, 0.62]) {
    kit.add('plain', new THREE.TorusGeometry(0.2, 0.06, 10, 24), C.ink, { p: [x, 0.26, 0] });
    kit.add('plain', new THREE.CylinderGeometry(0.13, 0.13, 0.08, 16), C.steel, { p: [x, 0.26, 0], r: [Math.PI / 2, 0, 0] });
  }
  kit.add('plain', new RoundedBoxGeometry(0.85, 0.36, 0.34, 5, 0.15), paint, { p: [-0.48, 0.58, 0] });
  kit.add('plain', new RoundedBoxGeometry(0.7, 0.08, 0.32, 3, 0.03), paint, { p: [0.12, 0.36, 0] });
  kit.add('plain', new RoundedBoxGeometry(0.09, 0.72, 0.4, 4, 0.04), paint, { p: [0.5, 0.7, 0], r: [0, 0, 0.2] });
  kit.add('plain', new THREE.SphereGeometry(0.17, 14, 10), paint, { p: [0.62, 0.42, 0], s: [1.3, 0.6, 0.7] });
  kit.add('plain', new RoundedBoxGeometry(0.72, 0.1, 0.27, 4, 0.05), '#2c211b', { p: [-0.42, 0.8, 0] });
  kit.add('plain', new THREE.SphereGeometry(0.085, 14, 10), C.white, { p: [0.47, 1.04, 0] });
  kit.add('plain', new THREE.CylinderGeometry(0.016, 0.016, 0.62, 8), C.steel, { p: [0.4, 1.05, 0], r: [Math.PI / 2, 0, 0] });
  root.add(kit.build());
  const rider = new Person({ shirt: '#cfc4a8', shorts: '#55534e', skin: C.skin[0], topi: '#8c4a55', long: true });
  rider.pose({ hip: [-0.38, 0.92, 0], chest: [-0.3, 1.36, 0], head: [-0.26, 1.57, 0], face: [1, 0], handL: [0.2, 1.07, -0.26], handR: [0.2, 1.07, 0.26], footL: [0.18, 0.46, -0.1], footR: [0.18, 0.46, 0.1] });
  root.add(rider.root);
  return root;
}

/** The wicket is a stack of bricks, as it should be. */
export function makeWicket() {
  const root = new THREE.Group();
  const bricks = Array.from({ length: 7 }, (_, i) => {
    const b = new Kit().add('plaster', new RoundedBoxGeometry(0.24, 0.1, 0.115, 3, 0.012), ['#a4553c', '#93462f', '#b0644a'][i % 3]).build();
    b.userData.home = new THREE.Vector3(((i * 7) % 3 - 1) * 0.008, 0.052 + i * 0.103, 0);
    b.userData.turn = Math.sin(i * 5) * 0.09;
    root.add(b);
    return b;
  });
  return { root, bricks };
}

/** A black water tank. It tips towards the lane when it is hit. */
export function makeTank(t) {
  const profile = [[0, 0], [0.95, 0], [1, 0.1], [0.97, 0.27], [1, 0.43], [0.97, 0.6], [1, 0.77], [0.97, 0.95], [1, 1.11], [0.97, 1.27], [0.92, 1.45], [0.5, 1.73], [0.3, 1.77], [0.3, 1.9], [0, 1.92]];
  const mesh = new Kit().add('plain', new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 28), C.tank, { p: [t.side * 0.9, 0, 0] }).build();
  mesh.position.set(t.x - t.side * 0.9, t.y - t.r + 0.35, t.z); // turns about its edge nearest the lane
  mesh.userData.tank = t;
  return mesh;
}
