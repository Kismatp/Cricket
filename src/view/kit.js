import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { brick, plaster, shutter, wood } from './textures.js';

const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...o });
let made;
/** The materials everything is built from. `tile` is how many metres one repeat covers. */
export function materials() {
  made ??= {
    brick: { tile: 1.6, mat: std({ ...brick(), roughness: 0.95 }) },
    plaster: { tile: 3.2, mat: std({ ...plaster(), roughness: 0.95 }) },
    wood: { tile: 1.1, mat: std({ ...wood(), roughness: 0.8 }) },
    shutter: { tile: 1.1, upright: true, mat: std({ ...shutter(), roughness: 0.55, metalness: 0.25 }) },
    plain: { tile: 1, mat: std({ roughness: 0.75 }) },
  };
  return made;
}

/** Collects coloured shapes and merges them into one mesh per material, to keep draw calls low. */
export class Kit {
  parts = {};

  add(kind, geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
    const { tile, upright } = materials()[kind];
    const { position: pos, normal, uv } = g.attributes;
    g.computeBoundingBox();
    const size = g.boundingBox.getSize(new THREE.Vector3());
    const c = new THREE.Color(color);
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      c.toArray(colors, i * 3);
      // Texture laid flat on each side at its real size, with wood grain along the length.
      const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
      let [a, b, la, lb] = nx > ny && nx > nz ? [pos.getZ(i), pos.getY(i), size.z, size.y]
        : ny > nz ? [pos.getX(i), pos.getZ(i), size.x, size.z] : [pos.getX(i), pos.getY(i), size.x, size.y];
      if (kind === 'wood' && !upright && lb > la) [a, b] = [b, a];
      uv.setXY(i, a / tile, b / tile);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (this.parts[kind] ??= []).push(g);
    return this;
  }

  box(kind, w, h, d, color, x, y, z, r) {
    return this.add(kind, new THREE.BoxGeometry(w, h, d), color, { p: [x, y, z], r });
  }

  build() {
    const group = new THREE.Group();
    for (const [kind, list] of Object.entries(this.parts)) {
      const m = new THREE.Mesh(mergeGeometries(list), materials()[kind].mat);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    return group;
  }
}
