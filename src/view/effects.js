import * as THREE from 'three';

const MAX = 140;

/** One small pool of falling bits: dust, broken glass, water and brick chips. Nothing decorative. */
export class Effects {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.7), new THREE.MeshStandardMaterial({ roughness: 0.5 }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.bits = Array.from({ length: MAX }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler() }));
    this.next = 0;
    this.o = new THREE.Object3D();
    this.mesh.setColorAt(0, new THREE.Color('#fff'));
    scene.add(this.mesh);
  }

  burst(x, y, z, { n, colors, speed, up, size, life, gravity = 9.8, spread = 0.1 }) {
    const rnd = (k) => (Math.random() - 0.5) * 2 * k;
    for (let i = 0; i < n; i++) {
      const index = this.next;
      const b = this.bits[index];
      this.next = (this.next + 1) % MAX;
      b.p.set(x + rnd(spread), y + rnd(spread), z + rnd(spread));
      b.v.set(rnd(speed), Math.random() * speed * 0.6 + up, rnd(speed));
      b.r.set(rnd(3), rnd(3), rnd(3));
      b.life = b.max = life * (0.6 + Math.random() * 0.6);
      b.s = size * (0.5 + Math.random() * 0.8);
      b.g = gravity;
      this.mesh.setColorAt(index, new THREE.Color(colors[i % colors.length]));
    }
    this.mesh.instanceColor.needsUpdate = true;
    this.mesh.count = MAX;
  }

  dust(x, z, power) { this.burst(x, 0.04, z, { n: 4 + power * 6, colors: ['#a8967c', '#8f7d65'], speed: 0.5 + power * 0.7, up: 0.35, size: 0.03, life: 0.4, gravity: 2 }); }
  chips(x, y, z) { this.burst(x, y, z, { n: 7, colors: ['#9a4f39', '#b9a790'], speed: 1.2, up: 0.3, size: 0.04, life: 0.6 }); }
  glass(x, y, z) { this.burst(x, y, z, { n: 55, colors: ['#cfe8ee', '#ffffff', '#9fc9d6'], speed: 2.4, up: 0.4, size: 0.09, life: 1.4, spread: 0.45 }); }
  water(x, y, z) { this.burst(x, y, z, { n: 45, colors: ['#b8d3da', '#dfecef'], speed: 1.8, up: 2.6, size: 0.07, life: 1.2, spread: 0.25 }); }

  update(dt) {
    if (!this.mesh.count) return;
    let alive = false;
    this.bits.forEach((b, i) => {
      if (b.life > 0) {
        alive = true;
        b.life -= dt;
        b.v.y -= b.g * dt;
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < 0.02) { b.p.y = 0.02; b.v.set(b.v.x * 0.5, 0, b.v.z * 0.5); }
        b.r.x += dt * 5;
        b.r.y += dt * 3;
      }
      this.o.position.copy(b.p);
      this.o.rotation.copy(b.r);
      this.o.scale.setScalar(b.life > 0 ? b.s * Math.min(1, (b.life / b.max) * 3) : 0);
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    if (!alive) this.mesh.count = 0;
  }
}
