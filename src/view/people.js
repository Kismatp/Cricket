// People with real proportions. Each one is a single mesh, posed from seven points: hip, chest, head, hands and feet.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C } from './palette.js';

const [UPPER, FORE, THIGH, SHIN] = [0.28, 0.27, 0.43, 0.42];
const UP = new THREE.Vector3(0, 1, 0);
const V = (a) => new THREE.Vector3(...a);
const BONES = ['torso', 'hips', 'head', 'upperL', 'upperR', 'foreL', 'foreR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR', 'footL', 'footR'];
const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });

const ball = (x, y, z) => new THREE.SphereGeometry(1, 18, 14).scale(x, y, z);
/** A tapered limb from the joint along +y. */
const limb = (r1, r2, l) => mergeGeometries([
  new THREE.CylinderGeometry(r2, r1, l, 14, 1, true).translate(0, l / 2, 0),
  new THREE.SphereGeometry(r1, 14, 8), new THREE.SphereGeometry(r2, 14, 8).translate(0, l, 0),
]);
const lathe = (pts, depth) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24).scale(1, 1, depth);

export class Person {
  /** Everything is built facing -z. `sari` draws a woman in a sari from the waist up. */
  constructor({ shirt, shorts = '#3a3f4a', skin = C.skin[0], hair = '#17120f', topi, long = false, sari = false }) {
    this.root = new THREE.Group();
    const parts = [];
    const add = (bone, geo, color, shade) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const n = g.attributes.position.count;
      const c = new THREE.Color(color);
      const colors = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const k = shade ? shade(g.attributes.position, i) : 1;
        colors.set([c.r * k, c.g * k, c.b * k], i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const index = new Uint16Array(n * 4);
      const weight = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { index[i * 4] = BONES.indexOf(bone); weight[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4));
      parts.push(g);
    };
    const folds = (p, i) => 0.93 + 0.07 * Math.sin(p.getX(i) * 34 + p.getY(i) * 17);

    // Shirt, from the hem to the collar.
    add('torso', lathe([[0.18, -0.5], [0.172, -0.4], [0.162, -0.28], [0.182, -0.14], [0.19, -0.05], [0.165, 0.015], [0.1, 0.055], [0.062, 0.075]], 0.64), shirt, folds);
    add('torso', new THREE.CylinderGeometry(0.05, 0.058, 0.13, 14).translate(0, 0.11, 0.005), skin);
    add('torso', new THREE.TorusGeometry(0.064, 0.011, 8, 20).rotateX(Math.PI / 2).translate(0, 0.074, 0), shirt, () => 0.7);
    if (sari) {
      add('torso', new THREE.TorusGeometry(0.235, 0.05, 8, 24, 3.3).scale(1, 1, 0.75).rotateZ(-0.75).translate(-0.02, -0.17, -0.055), shirt, () => 0.72);
      add('torso', new THREE.TorusGeometry(0.075, 0.012, 6, 18).rotateX(1.2).translate(0, 0.05, -0.02), C.brass);
    }
    add('hips', lathe([[0.09, -0.12], [0.15, -0.08], [0.158, 0], [0.12, 0.08]], 0.64), shorts);

    // Head: face, ears, nose, brows, hair.
    add('head', ball(0.092, 0.118, 0.103), skin);
    add('head', ball(0.066, 0.055, 0.068).translate(0, -0.075, -0.022), skin);
    add('head', new THREE.ConeGeometry(0.017, 0.045, 8).rotateX(-0.25).translate(0, -0.012, -0.104), skin, () => 0.96);
    add('head', ball(0.02, 0.005, 0.008).translate(0, -0.066, -0.088), '#7a3f33');
    for (const s of [-1, 1]) {
      add('head', ball(0.014, 0.008, 0.007).translate(s * 0.036, 0.012, -0.094), '#efe9df');
      add('head', ball(0.0075, 0.008, 0.006).translate(s * 0.036, 0.012, -0.099), '#17110d');
      add('head', new THREE.BoxGeometry(0.036, 0.007, 0.01).rotateZ(s * -0.1).translate(s * 0.037, 0.034, -0.095), hair);
      add('head', ball(0.012, 0.026, 0.017).translate(s * 0.094, -0.004, 0.008), skin);
    }
    const crop = new THREE.SphereGeometry(1, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const cp = crop.attributes.position;
    for (let i = 0; i < cp.count; i++) { // ruffled, not a helmet
      const k = 1 + 0.045 * Math.sin(cp.getX(i) * 19 + cp.getZ(i) * 7) * Math.sin(cp.getZ(i) * 17) + 0.02 * Math.sin(cp.getY(i) * 31);
      cp.setXYZ(i, cp.getX(i) * k, cp.getY(i) * k, cp.getZ(i) * k);
    }
    crop.scale(0.102, 0.126, 0.114).rotateX(0.42).translate(0, 0.012, 0.01);
    crop.computeVertexNormals();
    add('head', crop, hair, (p, i) => 0.8 + 0.5 * Math.abs(Math.sin(p.getX(i) * 210)));
    if (topi) {
      add('head', new THREE.CylinderGeometry(0.078, 0.108, 0.09, 20).rotateZ(0.08).translate(0, 0.115, 0.012), topi, (p, i) => (Math.sin(p.getX(i) * 90) * Math.sin(p.getY(i) * 150) > 0 ? 1.25 : 0.7));
    }
    if (sari) {
      add('head', ball(0.05, 0.05, 0.045).translate(0, 0.0, 0.125), hair);
      add('head', ball(0.009, 0.011, 0.006).translate(0, 0.045, -0.1), '#a81f1f');
    }

    for (const s of ['L', 'R']) {
      const out = s === 'L' ? -1 : 1;
      add(`upper${s}`, limb(0.045, 0.036, UPPER), skin);
      add(`upper${s}`, new THREE.CylinderGeometry(0.066, 0.062, long ? UPPER : 0.17, 14, 1).translate(0, long ? UPPER / 2 : 0.075, 0), shirt, folds);
      add(`upper${s}`, new THREE.SphereGeometry(0.064, 14, 10), shirt);
      add(`fore${s}`, limb(0.037, 0.026, FORE), skin);
      if (long) add(`fore${s}`, limb(0.052, 0.04, FORE - 0.03), shirt, folds);
      add(`hand${s}`, ball(0.03, 0.048, 0.018).translate(0, 0.045, 0), skin);
      add(`hand${s}`, new THREE.CapsuleGeometry(0.009, 0.035, 3, 8).rotateZ(out * 0.7).translate(out * -0.032, 0.03, 0), skin);
      if (sari) continue;
      add(`thigh${s}`, limb(0.075, 0.052, THIGH), skin);
      add(`thigh${s}`, new THREE.CylinderGeometry(long ? 0.07 : 0.088, 0.092, long ? THIGH : 0.3, 16, 1).translate(0, long ? THIGH / 2 : 0.14, 0), shorts, folds);
      add(`shin${s}`, limb(0.053, 0.034, SHIN), skin);
      if (long) add(`shin${s}`, limb(0.07, 0.056, SHIN - 0.04), shorts, folds);
      // Hatti chappal: foot, sole and strap.
      add(`foot${s}`, ball(0.042, 0.032, 0.115).translate(0, -0.022, -0.055), skin);
      add(`foot${s}`, new THREE.CapsuleGeometry(0.048, 0.15, 4, 12).rotateX(Math.PI / 2).scale(1, 0.24, 1).translate(0, -0.048, -0.055), '#d9d4c8');
      add(`foot${s}`, new THREE.TorusGeometry(0.043, 0.007, 6, 14, Math.PI).rotateX(-0.5).translate(0, -0.03, -0.085), '#2b4a7a');
    }

    this.bones = Object.fromEntries(BONES.map((n) => [n, new THREE.Bone()]));
    this.root.add(...Object.values(this.bones));
    parts.forEach((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k); });
    this.mesh = new THREE.SkinnedMesh(mergeGeometries(parts), skinMat);
    this.mesh.bind(new THREE.Skeleton(Object.values(this.bones), BONES.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
  }

  /** pose: hip, chest, head, handL, handR, footL, footR as [x, y, z], `face` as [x, z] and an optional `gaze`. */
  pose(p) {
    const b = this.bones;
    const [hip, chest] = [V(p.hip), V(p.chest)];
    const face = new THREE.Vector3(p.face?.[0] ?? 0, 0, p.face?.[1] ?? 1).normalize();
    const up = chest.clone().sub(hip).normalize();
    const right = face.clone().cross(up).normalize();
    const back = right.clone().cross(up);
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, back));
    b.torso.position.copy(chest);
    b.torso.quaternion.copy(turn);
    b.hips.position.copy(hip);
    b.hips.quaternion.copy(turn);

    const gaze = p.gaze ? V(p.gaze).normalize().lerp(back.clone().negate(), 0.25).normalize() : back.clone().negate().setY(0).normalize();
    const across = gaze.clone().cross(UP).normalize();
    b.head.position.set(...p.head);
    b.head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, across.clone().cross(gaze), gaze.clone().negate()));

    const level = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), face);
    for (const [side, s] of [['L', -1], ['R', 1]]) {
      const shoulder = chest.clone().addScaledVector(right, s * 0.185).addScaledVector(up, -0.03);
      const elbowOut = right.clone().multiplyScalar(s * 0.6).addScaledVector(up, -0.6).addScaledVector(back, 0.5);
      const hand = this.#reach(`upper${side}`, `fore${side}`, shoulder, V(p[`hand${side}`]), UPPER, FORE, elbowOut);
      b[`hand${side}`].position.copy(hand);
      b[`hand${side}`].quaternion.copy(b[`fore${side}`].quaternion);
      const top = hip.clone().addScaledVector(right, s * 0.085).addScaledVector(up, -0.03);
      const kneeOut = back.clone().negate().addScaledVector(right, s * 0.3);
      const foot = this.#reach(`thigh${side}`, `shin${side}`, top, V(p[`foot${side}`]), THIGH, SHIN, kneeOut);
      b[`foot${side}`].position.copy(foot);
      b[`foot${side}`].quaternion.copy(level);
    }
  }

  /** Two-bone reach with a bend towards `pole`. Returns where the end really got to. */
  #reach(first, second, from, to, l1, l2, pole) {
    const dir = to.clone().sub(from);
    const d = Math.min(Math.max(dir.length(), 0.05), (l1 + l2) * 0.998);
    dir.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    const bend = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const mid = from.clone().addScaledVector(dir, along).addScaledVector(bend, out);
    const end = from.clone().addScaledVector(dir, d);
    const a = this.bones[first];
    const b = this.bones[second];
    a.position.copy(from);
    a.quaternion.setFromUnitVectors(UP, mid.clone().sub(from).normalize());
    b.position.copy(mid);
    b.quaternion.setFromUnitVectors(UP, end.clone().sub(mid).normalize());
    return end;
  }
}

// ---- Poses. These face +z, so the left hand is at +x.

export const standing = (sway = 0) => ({
  hip: [0, 0.87, 0], chest: [sway * 0.01, 1.31, 0.01], head: [sway * 0.015, 1.52, 0.03],
  handL: [0.25, 0.8, 0.06], handR: [-0.25, 0.8, 0.06], footL: [0.11, 0.06, 0.03], footR: [-0.11, 0.06, 0],
});

/** Hands on knees, watching the ball. */
export const waiting = (sway = 0) => ({
  hip: [0, 0.74, -0.16], chest: [0, 1.08 + sway * 0.008, 0.12], head: [0, 1.27 + sway * 0.008, 0.25], gaze: [0, -0.05, 1],
  handL: [0.19, 0.58, 0.2], handR: [-0.19, 0.58, 0.2], footL: [0.2, 0.06, 0.02], footR: [-0.2, 0.06, -0.02],
});

export function running(a) {
  const foot = (k) => [0.06 + Math.max(0, Math.sin(k)) * 0.3, -Math.cos(k) * 0.4];
  const [ly, lz] = foot(a);
  const [ry, rz] = foot(a + Math.PI);
  return {
    hip: [0, 0.83 + Math.abs(Math.sin(a)) * 0.03, 0], chest: [0, 1.26 + Math.abs(Math.sin(a)) * 0.03, 0.12], head: [0, 1.47, 0.2],
    handL: [0.2, 1.02 - rz * -0.25, 0.14 - lz * 0.8], handR: [-0.2, 1.02 - lz * -0.25, 0.14 - rz * 0.8],
    footL: [0.08, ly, lz], footR: [-0.08, ry, rz],
  };
}

/** Left arm over. `k` goes from 0 (arm low behind) through 1 (ball leaves the hand) to 1.6 (follow through). */
export function bowling(k) {
  const a = Math.min(k, 1.6) * Math.PI * 1.08;
  const lean = Math.min(1, k) * 0.16;
  return {
    hip: [0, 0.82, 0.02 + lean], chest: [0, 1.25 - Math.max(0, k - 1) * 0.2, 0.05 + lean * 1.8], head: [-0.03, 1.46 - Math.max(0, k - 1) * 0.22, 0.12 + lean * 2],
    handL: [0.24, 1.27 - Math.cos(a) * 0.52, 0.05 + lean * 1.8 - Math.sin(a) * 0.52],
    handR: [-0.24, 1.25 - k * 0.3, 0.4 - k * 0.25],
    footL: [0.09, 0.06 + Math.max(0, k - 0.9) * 0.2, -0.42 + Math.max(0, k - 0.9) * 0.7], footR: [-0.09, 0.06 + Math.max(0, 0.5 - k) * 0.3, 0.42],
  };
}

export const catching = () => ({ ...standing(), handL: [0.05, 1.72, 0.16], handR: [-0.05, 1.72, 0.16], gaze: [0, 0.4, 1] });
export const appealing = () => ({ ...standing(), handL: [0.3, 1.83, 0.05], handR: [-0.24, 0.85, 0.08] });
export const cheering = () => ({ ...standing(), handL: [0.32, 1.8, 0.06], handR: [-0.32, 1.8, 0.06] });

// ---- The batter. Stands side on, bowler towards -z. `grip` is the top hand, `bat` points down the blade.

const KEYS = {
  stance: { hip: [-0.05, 0.82, 0], chest: [0.12, 1.21, -0.02], head: [0.19, 1.41, -0.05], face: [1, -0.2], grip: [0.32, 0.83, 0.03], bat: [0.1, -0.97, 0.18], flat: [0, 0, -1], footL: [0.02, 0.06, -0.2], footR: [0, 0.06, 0.2] },
  lift: { hip: [-0.05, 0.82, 0.03], chest: [0.1, 1.23, 0.03], head: [0.17, 1.43, -0.02], face: [1, -0.1], grip: [0.2, 1.06, 0.2], bat: [0.1, 0.7, 0.7], flat: [0, 0.7, -0.7], footL: [0.03, 0.09, -0.24], footR: [0, 0.06, 0.2] },
  down: { hip: [-0.02, 0.81, -0.03], chest: [0.14, 1.22, -0.05], head: [0.22, 1.41, -0.12], face: [0.9, -0.4], grip: [0.34, 0.95, 0.03], bat: [0.25, -0.45, 0.85], flat: [0.1, -0.9, -0.4], footL: [0.1, 0.06, -0.42], footR: [0, 0.06, 0.2] },
  meet: { hip: [0, 0.8, -0.07], chest: [0.17, 1.2, -0.13], head: [0.25, 1.4, -0.22], face: [0.75, -0.65], grip: [0.4, 0.97, -0.25], bat: [0.46, -0.74, -0.32], flat: [0.05, 0, -1], footL: [0.14, 0.06, -0.48], footR: [0, 0.07, 0.2] },
  through: { hip: [0.02, 0.82, -0.09], chest: [0.16, 1.24, -0.13], head: [0.22, 1.45, -0.2], face: [0.5, -0.85], grip: [0.4, 1.14, -0.5], bat: [0.12, 0.1, -1], flat: [0, 1, 0.1], footL: [0.14, 0.06, -0.48], footR: [0.03, 0.1, 0.18] },
  finish: { hip: [0.03, 0.85, -0.1], chest: [0.13, 1.28, -0.13], head: [0.15, 1.5, -0.18], face: [0.35, -0.95], grip: [0.1, 1.42, -0.44], bat: [-0.4, 0.5, 0.75], flat: [0, 0.83, -0.55], footL: [0.14, 0.06, -0.48], footR: [0.05, 0.13, 0.15] },
};

const blend = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, a[key].map((v, i) => v + (b[key][i] - v) * k)]));
const SWING = [KEYS.lift, KEYS.down, KEYS.meet, KEYS.through, KEYS.finish];

export class Batter extends Person {
  constructor() {
    super({ shirt: '#9d2f25', shorts: '#2c3448', skin: C.skin[1] });
    this.bat = makeBat();
    this.root.add(this.bat);
  }

  /** ready 0..1 lifts the bat as the ball comes. swing 0..2: 1 is the moment of contact. `side` bends the finish. */
  play(ready, swing = 0, side = 0, breath = 0) {
    let k = blend(KEYS.stance, KEYS.lift, ready);
    if (swing > 0) {
      const at = Math.min(3.999, swing * 2);
      const i = Math.floor(at);
      k = blend(SWING[i], SWING[i + 1], at - i);
      if (swing > 1) k.grip[0] += side * (swing - 1) * 0.3;
    }
    k.chest[1] += breath;
    k.head[1] += breath;
    const y = V(k.bat).normalize().negate();
    const z = V(k.flat).addScaledVector(y, -V(k.flat).dot(y)).normalize();
    this.pose({ ...k, gaze: [0.1, -0.12, -1], handL: k.grip, handR: k.grip.map((v, i) => v - y.getComponent(i) * 0.1) });
    this.bat.position.set(...k.grip);
    this.bat.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z));
  }
}

function makeBat() {
  const g = new THREE.Group();
  const add = (geo, color, roughness = 0.7) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness }));
    m.castShadow = true;
    g.add(m);
  };
  const blade = new THREE.Shape();
  blade.moveTo(-0.022, -0.2);
  blade.quadraticCurveTo(-0.054, -0.23, -0.054, -0.28);
  blade.lineTo(-0.054, -0.74);
  blade.quadraticCurveTo(-0.052, -0.785, 0, -0.79);
  blade.quadraticCurveTo(0.052, -0.785, 0.054, -0.74);
  blade.lineTo(0.054, -0.28);
  blade.quadraticCurveTo(0.054, -0.23, 0.022, -0.2);
  add(new THREE.ExtrudeGeometry(blade, { depth: 0.03, bevelSize: 0.006, bevelThickness: 0.007, bevelSegments: 3 }).translate(0, 0, -0.015), '#c9a46a');
  add(new THREE.CylinderGeometry(0.017, 0.018, 0.3, 12).translate(0, -0.08, 0), '#26231f', 0.95);
  for (const y of [-0.62, -0.56]) add(new THREE.BoxGeometry(0.124, 0.022, 0.049).translate(0, y, 0), '#33302b', 0.5); // taped where it cracked
  return g;
}

/** Aunty, leaning out of her window. */
export function makeAunty(color) {
  const p = new Person({ shirt: color, skin: C.skin[3], sari: true });
  p.pose({ hip: [0, 0.8, -0.1], chest: [0, 1.22, 0.05], head: [0, 1.43, 0.12], handL: [0.3, 1.66, 0.28], handR: [-0.24, 0.95, 0.26], footL: [0.1, 0, 0], footR: [-0.1, 0, 0] });
  return p;
}
