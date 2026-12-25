// The lane: brick and plaster houses, carved windows, a pagoda at the end and the Himalaya behind it.
import * as THREE from 'three';
import { makeRng } from '../game/rng.js';
import { BOUNDARY_Z, BUILDINGS, LANE, SLOTS, TANKS, WALL_X, WINDOW_SIZE } from '../game/street.js';
import { Kit } from './kit.js';
import { C, PLASTER } from './palette.js';
import { fbm, paving, pitchTexture, signTexture, smooth } from './textures.js';

const DEPTH = 7;
const SIGNS = [
  ['किराना पसल', '#2c4a63', '#e8d9a8'], ['चिया घर', '#6b2a22', '#efe0bd'], ['साइकल मर्मत', '#c79a3a', '#2b1d12'],
  ['दर्जी', '#e0d5bd', '#7d2a22'], ['मोमो पसल', '#7d2a22', '#f0ddb0'], ['पुस्तक पसल', '#38523f', '#efe0bd'],
];
const SUN = new THREE.Vector3(17, 25, 13);

export function buildWorld(scene, renderer) {
  light(scene, renderer);
  mountains(scene);
  ground(scene);
  const kit = new Kit();
  houses(scene, kit);
  temple(kit);
  poles(scene, kit);
  scene.add(kit.build());
}

function light(scene, renderer) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; void main(){
      vec3 d = normalize(v);
      vec3 c = mix(vec3(.80,.70,.56), vec3(.44,.58,.70), smoothstep(0., .3, d.y));
      c = mix(c, vec3(.13,.28,.50), smoothstep(.2, .95, d.y));
      float s = max(dot(d, normalize(vec3(17., 25., 13.))), 0.);
      c += vec3(1., .8, .55) * (pow(s, 20.) * .4 + pow(s, 600.) * 8.);
      c = mix(c, vec3(.30,.24,.18), smoothstep(0., -.08, d.y));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new THREE.Scene();
  room.add(sky);
  scene.environment = pmrem.fromScene(room, 0.02, 1, 500).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  scene.add(sky);
  scene.fog = new THREE.Fog('#c5b8a4', 40, 330);
  scene.add(new THREE.HemisphereLight('#e2dccf', '#96724e', 0.75));
  const sun = new THREE.DirectionalLight('#ffdcae', 3.7);
  sun.position.copy(SUN);
  sun.target.position.set(0, 0, -17);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1536 : 3072);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 28, bottom: -28, near: 2, far: 90 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
}

/** Wooded hills, and snow peaks standing behind them in the haze. */
function mountains(scene) {
  const n = 256;
  const noise = fbm(n, 6, 6, 81, 0.55);
  const at = (u, v) => { // smooth, repeating lookup
    const x = (((u % 1) + 1) % 1) * n;
    const y = (((v % 1) + 1) % 1) * n;
    const [x0, y0] = [Math.floor(x) % n, Math.floor(y) % n];
    const [x1, y1, tx, ty] = [(x0 + 1) % n, (y0 + 1) % n, x % 1, y % 1];
    const top = noise[y0 * n + x0] * (1 - tx) + noise[y0 * n + x1] * tx;
    return top * (1 - ty) + (noise[y1 * n + x0] * (1 - tx) + noise[y1 * n + x1] * tx) * ty;
  };
  const range = (z, peaks, rough, steep, color) => {
    const g = new THREE.PlaneGeometry(640, 130, 320, 90).rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, d] = [p.getX(i), p.getZ(i)];
      let h = 0;
      for (const [px, height, slope] of peaks) h = Math.max(h, height - Math.abs(x - px) * slope - Math.abs(d) * steep);
      const spur = 1 - Math.abs(at(x / 210, d / 150) * 2 - 1) * 2.2;
      const fine = 1 - Math.abs(at(x / 70 + 0.4, d / 60) * 2 - 1) * 2;
      p.setY(i, Math.max(-2, h + (spur * 0.7 + fine * 0.3 - 0.5) * rough));
    }
    g.computeVertexNormals();
    // Painted, not lit: snow lies where it is not too steep, and the far side of each spur is in blue shade.
    const nor = g.attributes.normal;
    const col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) color(p.getY(i), nor.getY(i), nor.getX(i), at(p.getX(i) / 45, p.getZ(i) / 45)).toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    m.position.z = z;
    scene.add(m);
  };
  const [rock, snow, shade, tree, hill, haze] = ['#6b727c', '#f3ebdd', '#8397b3', '#4f6249', '#879068', '#b4bbbb'].map((k) => new THREE.Color(k));
  const c = new THREE.Color();
  range(-300, [[-205, 66, 0.7], [-128, 82, 0.95], [-70, 70, 1.05], [-22, 96, 1.15], [38, 74, 0.95], [82, 104, 1.2], [150, 78, 0.85], [225, 88, 0.8]], 26, 1.1,
    (y, flat, sun, k) => c.copy(snow).lerp(shade, smooth(0.12, -0.3, sun) * 0.85).lerp(rock, smooth(0.62, 0.5, flat + (k - 0.5) * 0.3 + (y - 55) * 0.004) * 0.8).lerp(haze, smooth(75, 14, y) * 0.85));
  range(-195, [[-190, 26, 0.12], [-60, 21, 0.13], [70, 24, 0.12], [200, 28, 0.12]], 9, 0.35,
    (y, flat, sun) => c.copy(tree).lerp(hill, smooth(-0.25, 0.35, sun)).lerp(haze, 0.3 + smooth(16, 0, y) * 0.3));
}

function ground(scene) {
  const maps = paving(matchMedia('(pointer: coarse)').matches ? 512 : 1024);
  const g = new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2).translate(0, 0, -100);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 3.6, p.getZ(i) / 3.6);
  const mat = new THREE.MeshStandardMaterial({ ...maps, roughness: 0.92 });
  // A second, larger copy of the texture hides the repeat.
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec4 near = texture2D(map, vMapUv);
      vec4 wide = texture2D(map, vec2(vMapUv.y, -vMapUv.x) * .19 + .37);
      diffuseColor *= vec4(near.rgb * (.55 + 1.35 * wide.g), 1.);`);
  };
  const floor = new THREE.Mesh(g, mat);
  floor.receiveShadow = true;
  scene.add(floor);
  const pitch = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 53).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: pitchTexture(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  pitch.position.set(0, 0.004, -17.5);
  pitch.receiveShadow = true;
  scene.add(pitch);
}

function board(scene, lines, back, front, w, h, x, y, z, turn = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: signTexture(lines, back, front, 420, Math.round((420 * h) / w)), roughness: 0.75 }));
  m.position.set(x, y, z);
  m.rotation.y = turn;
  m.receiveShadow = true;
  scene.add(m);
}

function houses(scene, kit) {
  const rng = makeRng(3);
  let sign = 0;
  // The ones the ball can hit.
  for (const b of BUILDINGS) {
    const len = b.z0 - b.z1;
    const zc = (b.z0 + b.z1) / 2;
    const s = b.side;
    const X = (out) => s * (WALL_X - out);
    const isBrick = b.style === 'brick';
    kit.box(isBrick ? 'brick' : 'plaster', DEPTH, b.h, len - 0.03, isBrick ? rng.pick(['#ffffff', '#efe2da', '#dcccc4']) : PLASTER[b.style], s * (WALL_X + DEPTH / 2), b.h / 2, zc);
    kit.box('plaster', 0.14, 0.4, len - 0.03, C.stoneDark, X(0.05), 0.2, zc);
    kit.box('wood', 0.2, 0.15, len - 0.05, C.timber, X(0.07), 2.62, zc);
    kit.box('wood', 0.44, 0.09, len + 0.02, C.timberDark, X(0.18), b.h - 0.02, zc); // eaves
    for (let z = b.z0 - 0.3; z > b.z1 + 0.1; z -= 0.55) kit.box('wood', 0.36, 0.09, 0.08, C.timber, X(0.15), b.h - 0.12, z);
    kit.box(isBrick ? 'brick' : 'plaster', 0.2, 0.55, len - 0.03, isBrick ? '#e2d2c8' : '#d8cfbd', X(-0.12), b.h + 0.28, zc);

    // Ground floor: shutters and doors, with a board over some of the shops.
    const bays = Math.max(2, Math.round(len / 2.6));
    for (let i = 0; i < bays; i++) {
      const z = b.z0 - (len * (i + 0.5)) / bays;
      if (i % 2 === 0) {
        kit.box('wood', 0.12, 2.2, 1.95, C.timberDark, X(0.02), 1.1, z);
        kit.box('shutter', 0.06, 2.0, 1.72, rng.pick(['#5d7f86', '#46627e', '#8f979b', '#5f7a5c', '#9a6a4c']), X(0.09), 1.06, z);
        kit.box('shutter', 0.16, 0.2, 1.78, '#6f7678', X(0.1), 2.14, z);
        if (i === 0 && len > 5.5) {
          const [text, back, front] = SIGNS[sign++ % SIGNS.length];
          // Hung out over the lane, so the batter can read them.
          board(scene, [text], back, front, 1.3, 0.46, X(0.72), 3.02, z + 0.95);
          kit.box('wood', 1.38, 0.54, 0.04, C.timberDark, X(0.72), 3.02, z + 0.92);
        }
      } else {
        kit.box('wood', 0.16, 2.2, 1.25, C.timberDark, X(0.03), 1.12, z);
        for (const k of [-1, 1]) {
          kit.box('wood', 0.07, 1.86, 0.44, C.timberPale, X(0.11), 1.03, z + k * 0.24);
          kit.box('wood', 0.05, 0.62, 0.28, C.timber, X(0.15), 1.5, z + k * 0.24);
          kit.box('wood', 0.05, 0.62, 0.28, C.timber, X(0.15), 0.62, z + k * 0.24);
          kit.add('plain', new THREE.SphereGeometry(0.03, 8, 6), C.brass, { p: [X(0.16), 1.08, z + k * 0.07] });
        }
        kit.box('wood', 0.2, 0.16, 1.5, C.timberPale, X(0.06), 2.26, z);
        kit.box('plaster', 0.42, 0.16, 1.5, C.stone, X(0.2), 0.08, z);
      }
    }

    // On the roofs: a few flower pots and washing.
    for (let i = 0; i < 2; i++) {
      const z = rng.range(b.z1 + 0.6, b.z0 - 0.6);
      const x = s * (WALL_X + 0.5);
      if (TANKS.some((t) => t.side === s && Math.abs(t.z - z) < 1.8)) continue;
      plant(kit, rng, x, b.h + 0.55, z);
    }
    if (rng.chance(0.55)) {
      const x = s * rng.range(WALL_X + 1, WALL_X + 2.2);
      for (const z of [b.z0 - 0.8, b.z0 - 3.8]) kit.box('wood', 0.06, 1.75, 0.06, C.timberDark, x, b.h + 0.87, z);
      ['#d8d2c2', '#8d3b32', '#4d6888', '#c2a050'].forEach((color, i) => kit.box('plain', 0.015, rng.range(0.55, 0.9), 0.5, color, x, b.h + 1.25, b.z0 - 1.3 - i * 0.66));
    }
  }

  // Houses behind, for a skyline.
  for (let i = 0; i < 46; i++) {
    const s = i % 2 ? 1 : -1;
    const z = 6 - Math.floor(i / 2) * 5.4;
    if (Math.abs(z - (LANE.z0 + LANE.z1) / 2) < 5) continue;
    const h = rng.range(6, 11);
    const x = s * (z < BOUNDARY_Z ? rng.range(15, 26) : rng.range(15.5, 19));
    if (rng.chance(0.6)) kit.box('brick', 6, h, 5.2, '#e8d8ce', x, h / 2, z);
    else kit.box('plaster', 6, h, 5.2, rng.pick([C.cream, C.ochre, C.pink, C.teal]), x, h / 2, z);
    kit.box('plaster', 6.3, 0.2, 5.5, C.stoneDark, x, h, z);
    for (let k = 0; k < 6; k++) kit.box('wood', 0.95, 1.15, 0.12, C.timberDark, x - 1.8 + (k % 3) * 1.8, h - 1.6 - Math.floor(k / 3) * 2.2, z + 2.62);
  }

  // Carved lattice windows.
  const { w, h } = WINDOW_SIZE;
  for (const s of SLOTS) {
    const X = (out) => s.side * (WALL_X - out);
    kit.box('wood', 0.1, h + 0.12, w + 0.12, '#1c130d', X(0.0), s.y, s.z);
    for (const k of [-1, 1]) {
      kit.box('wood', 0.17, h + 0.24, 0.13, C.timber, X(0.05), s.y, s.z + k * (w / 2 + 0.03));
      kit.box('wood', 0.15, 0.13, w + (k > 0 ? 0.72 : 0.5), C.timber, X(0.06), s.y + k * (h / 2 + 0.06), s.z);
    }
    kit.box('wood', 0.26, 0.06, w + 0.8, C.timberPale, X(0.1), s.y + h / 2 + 0.15, s.z);
    kit.box('wood', 0.24, 0.06, w + 0.56, C.timberPale, X(0.09), s.y - h / 2 - 0.15, s.z);
    for (let k = -4; k <= 4; k++) {
      kit.box('wood', 0.03, h, 0.035, C.timberPale, X(0.075), s.y, s.z + k * 0.142);
      if (Math.abs(k) < 5) kit.box('wood', 0.03, 0.035, w, C.timberPale, X(0.085), s.y + k * 0.158, s.z);
    }
  }

  // Stands for the water tanks. The tanks themselves are in props.js.
  for (const t of TANKS) {
    const y = t.y - t.r;
    for (const [dx, dz] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) kit.box('plaster', 0.16, 0.4, 0.16, C.stone, t.x + dx, y + 0.2, t.z + dz);
  }

  // Along the walls: buckets, pots and the notice nobody obeys.
  for (const [x, z, color] of [[4.4, -3.6, '#7d2f2a'], [-4.45, -15.8, '#3d5a78']]) {
    kit.add('plain', new THREE.CylinderGeometry(0.2, 0.15, 0.34, 18), color, { p: [x, 0.17, z] });
    kit.add('plain', new THREE.TorusGeometry(0.2, 0.014, 6, 20), C.white, { p: [x, 0.34, z], r: [Math.PI / 2, 0, 0] });
  }
  for (const [x, z] of [[-4.55, -1.5], [4.5, -9.6], [-4.55, -10.2]]) plant(kit, rng, x, 0, z);
  board(scene, ['यहाँ क्रिकेट', 'खेल्न मनाही छ!'], '#ddd3bd', '#8a241d', 1.15, 0.7, -4.3, 1.72, -5.3, 0.25);
  kit.box('wood', 1.22, 0.77, 0.04, C.timberDark, -4.31, 1.72, -5.33, [0, 0.25, 0]);
}

function plant(kit, rng, x, y, z) {
  kit.add('plaster', new THREE.CylinderGeometry(0.19, 0.13, 0.3, 14), '#a35f42', { p: [x, y + 0.15, z] });
  for (let k = 0; k < 26; k++) {
    const a = rng.range(0, 6.3);
    const r = rng.range(0, 0.2);
    kit.add('plain', new THREE.SphereGeometry(1, 5, 4), k % 5 === 0 ? C.marigold : rng.pick(['#4c6a35', '#3e5a2c', '#5e7a40']), {
      p: [x + Math.cos(a) * r, y + rng.range(0.32, 0.68), z + Math.sin(a) * r], r: [a, a * 2, 0], s: k % 5 === 0 ? [0.045, 0.035, 0.045] : [0.075, 0.02, 0.05],
    });
  }
}

function temple(kit) {
  const z = -58;
  [[13, 0.7], [10.6, 1.4], [8.4, 2.1], [6.6, 2.8]].forEach(([w, y], i) => kit.box(i > 2 ? 'brick' : 'plaster', w, 0.7, w, i > 2 ? '#ffffff' : C.stone, 0, y - 0.35, z));
  let y = 2.8;
  [[4.4, 3.4, 9.4], [3.2, 2.2, 7], [2.1, 1.7, 4.9]].forEach(([w, h, roof]) => {
    kit.box('brick', w, h, w, '#f0ddd2', 0, y + h / 2, z);
    for (const s of [-1, 0, 1]) {
      kit.box('wood', w * 0.22, h * 0.66, 0.12, C.timberDark, s * w * 0.3, y + h * 0.42, z + w / 2 + 0.03);
      kit.box('wood', w * 0.15, h * 0.55, 0.06, s ? C.timberPale : C.brass, s * w * 0.3, y + h * 0.4, z + w / 2 + 0.09);
    }
    for (let k = -3; k <= 3; k++) kit.box('wood', 0.1, 1.5, 0.1, C.timberPale, k * w * 0.19, y + h - 0.35, z + w * 0.62, [0.6, 0, 0]);
    y += h;
    kit.add('plaster', new THREE.CylinderGeometry(w * 0.36, roof * 0.707, 1.55, 4, 1).toNonIndexed(), C.roof, { p: [0, y + 0.45, z], r: [0, Math.PI / 4, 0] });
    kit.box('wood', roof + 0.06, 0.1, roof + 0.06, C.brass, 0, y - 0.35, z);
    y += 0.95;
  });
  kit.add('plain', new THREE.LatheGeometry([[0, 2.5], [0.04, 1.9], [0.12, 1.5], [0.2, 1.1], [0.14, 0.95], [0.42, 0.7], [0.5, 0.4], [0.3, 0.1], [0.45, 0]].reverse().map(([r, k]) => new THREE.Vector2(r, k)), 20), C.brass, { p: [0, y, z] });
  for (const s of [-1, 1]) {
    kit.box('plaster', 1, 1, 1.2, C.stoneDark, s * 2.6, 0.5, z + 8);
    kit.add('plaster', new THREE.SphereGeometry(0.42, 12, 10), C.stone, { p: [s * 2.6, 1.4, z + 7.9], s: [0.9, 1.1, 1.2] });
    kit.add('plaster', new THREE.SphereGeometry(0.33, 12, 10), C.stone, { p: [s * 2.6, 2, z + 8.3] });
  }
}

/** Poles, their tangle of cables, and one string of prayer flags. */
function poles(scene, kit) {
  const spots = [[-4.6, -5.6], [4.6, -18.2], [-4.6, -36]];
  for (const [x, z] of spots) {
    kit.add('plaster', new THREE.CylinderGeometry(0.09, 0.14, 8.6, 12), '#a5a197', { p: [x, 4.3, z] });
    kit.box('wood', 1.4, 0.09, 0.09, C.timberDark, x, 8.1, z);
    kit.add('plain', new THREE.CylinderGeometry(0.21, 0.21, 0.55, 14), '#6f7375', { p: [x - 0.24 * Math.sign(x), 7.2, z] });
    for (let k = 0; k < 3; k++) kit.add('plain', new THREE.TorusGeometry(0.24 + k * 0.05, 0.014, 5, 22), C.ink, { p: [x, 6.4 - k * 0.1, z + 0.13], r: [0.3 * k, 0.2, k] });
  }
  const pts = [];
  const rope = (a, b, sag) => {
    for (let i = 0; i < 20; i++) for (const k of [i / 20, (i + 1) / 20]) pts.push(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * sag, a[2] + (b[2] - a[2]) * k);
  };
  for (let i = 0; i < 2; i++) for (let k = 0; k < 5; k++) rope([spots[i][0] + (k - 2) * 0.28, 8.15, spots[i][1]], [spots[i + 1][0] + (k - 2) * 0.28, 8.15, spots[i + 1][1]], 0.6 + (k % 3) * 0.35);
  for (let k = 0; k < 4; k++) rope([-4.6, 8.15, -5.6], [-5.5 + k * 0.2, 7.5 + k * 0.1, 8], 0.5 + k * 0.2);
  const [from, to] = [[-5, 7.5, -31], [5, 8.1, -34]];
  rope(from, to, 0.9);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  scene.add(new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#2b2622' })));
  const colors = ['#4a6c98', '#d8d3c6', '#a2413a', '#5b8160', '#c9a24a'];
  for (let i = 0; i < 26; i++) {
    const k = (i + 0.5) / 26;
    kit.box('plain', 0.33, 0.36, 0.008, colors[i % 5], from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k - Math.sin(k * Math.PI) * 0.9 - 0.19, from[2] + (to[2] - from[2]) * k, [0.12 * Math.sin(i * 2.3), 0.15 * Math.sin(i), 0]);
  }
}
