import * as THREE from 'three';
import { AIM, PHASE, PITCH } from '../game/config.js';
import { deliveryAt } from '../game/delivery.js';
import { BOUNDARY_Z, TANKS, WALL_X, roofAt } from '../game/street.js';
import { Effects } from './effects.js';
import { C } from './palette.js';
import { Batter, Person, appealing, bowling, catching, cheering, running, standing, waiting } from './people.js';
import { makePane, makeScooter, makeTank, makeWicket, placePane } from './props.js';
import { buildWorld } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const ease = (k) => k * k * (3 - 2 * k);
const TANKS_X = 7.2;
const GUARD = { x: -0.66, z: -0.98 }; // where the batter stands

export class View {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 700);
    this.camPos = V(0, 2, 5);
    this.camLook = V(0, 1, -9);
    this.time = 0;
    this.menu = { left: 0, bottom: 0 };
    this.fresh = true;
    buildWorld(this.scene, this.renderer);
    this.fx = new Effects(this.scene);
    this.#cast();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  #cast() {
    const add = (o) => (this.scene.add(o), o);
    this.batter = new Batter();
    add(this.batter.root);
    const people = [
      { shirt: '#d6cfbf', shorts: '#39424f' }, { shirt: '#b58a3c', shorts: '#4a4038', topi: '#8c4a55' }, { shirt: '#4d6f68', shorts: '#2f2c2a' },
      { shirt: '#6d7f96', shorts: '#4a4038' }, { shirt: '#7a4a55', shorts: '#2f3440' },
    ].map((k, i) => {
      const p = new Person({ ...k, skin: C.skin[i % 4] });
      p.root.scale.setScalar([0.98, 1, 0.94, 0.97, 0.92][i]);
      p.step = i;
      add(p.root);
      return p;
    });
    [this.bowler, ...this.fielders] = people;

    // Neighbours watching from the roofs. They stand still, and only a six moves them.
    this.neighbours = [[-1, -5.6, '#8c3f3a'], [1, -8.4, '#c9bfa8'], [1, -9.2, '#4f6a83'], [-1, -16.4, '#a98240']].map(([s, z, shirt], i) => {
      const p = new Person({ shirt, shorts: '#3c3a38', skin: C.skin[i], topi: i === 1 ? '#8c4a55' : null, long: i === 1 });
      p.root.position.set(s * (WALL_X + 0.62), roofAt(s, z), z);
      p.root.rotation.y = -s * 0.75;
      p.pose(standing());
      add(p.root);
      return p;
    });

    this.wicket = makeWicket();
    this.wicket.root.position.z = PITCH.stumpsZ;
    add(this.wicket.root);
    const far = makeWicket();
    far.root.position.set(-0.75, 0, -16.9);
    this.#stack(far);
    add(far.root);
    this.#stack(this.wicket);

    this.panes = Array.from({ length: 9 }, (_, i) => {
      const p = makePane(i);
      p.root.visible = false;
      add(p.root);
      return p;
    });
    this.tanks = TANKS.map((t) => add(makeTank(t)));
    this.scooter = add(makeScooter());
    this.scooter.visible = false;

    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 24, 16), new THREE.MeshStandardMaterial({ color: C.ball, emissive: '#7d8c1a', emissiveIntensity: 0.35, roughness: 0.85 }));
    this.ball.castShadow = true;
    add(this.ball);

    // Two chalk rings: tap when the closing one meets the other.
    const ring = (color) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.955, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
      m.position.set(0, 0.02, PITCH.contactZ);
      m.visible = false;
      return add(m);
    };
    this.ring = ring('#f4efe2');
    this.target = ring('#e8a33a');
    this.target.scale.setScalar(0.42);

    // The chosen direction, as an arrow on the ground.
    const s = new THREE.Shape([[-0.045, 0.55], [0.045, 0.55], [0.045, 4.6], [0.24, 4.6], [0, 5.3], [-0.24, 4.6], [-0.045, 4.6]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.arrow = add(new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f4efe2', transparent: true, opacity: 0.85, depthWrite: false })));
    this.arrow.position.set(0, 0.022, PITCH.contactZ);
  }

  #stack(wicket) {
    wicket.fallen = false;
    for (const b of wicket.bricks) {
      b.position.copy(b.userData.home);
      b.rotation.set(0, b.userData.turn, 0);
    }
  }

  /** Keeps the batter in the part of the screen the menu leaves free. */
  setMenu(left, bottom) {
    this.menu = { left, bottom };
    this.resize();
  }

  resize() {
    const [w, h] = [innerWidth, innerHeight];
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Keep both walls in the picture on tall phones.
    const wanted = 2 * Math.atan(Math.tan((16 * Math.PI) / 180) / this.camera.aspect) * (180 / Math.PI);
    this.camera.fov = clamp(wanted, 42, 64);
    this.#frame();
  }

  #frame() {
    const { left, bottom } = this.home ? this.menu : { left: 0, bottom: 0 };
    if (left || bottom) this.camera.setViewOffset(innerWidth, innerHeight, -left / 2, bottom / 2, innerWidth, innerHeight);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** The direction, in radians, that sends the ball to where the player pointed on the screen. */
  aimAt(clientX) {
    const x = (clientX / innerWidth) * 2 - 1;
    const ray = V(x, 0, 0.5).unproject(this.camera).sub(this.camera.position);
    const { x: cx, z: cz } = this.camera.position;
    if (ray.z >= 0) return Math.sign(ray.x) * AIM.max;
    // Follow the look to the roofs at the side, or to the end of the lane.
    const reach = Math.min((cz - BOUNDARY_Z) / -ray.z, ray.x ? (Math.sign(ray.x) * TANKS_X - cx) / ray.x : Infinity);
    return clamp(Math.atan2(cx + ray.x * reach, PITCH.contactZ - (cz + ray.z * reach)), -AIM.max, AIM.max);
  }

  /** Drops the resolution on machines that cannot keep up. */
  slowDown() {
    if (this.ratio <= 0.8) return;
    this.ratio = Math.max(0.75, this.ratio * 0.75);
    this.resize();
  }

  reset(home) {
    this.home = home;
    this.focus = null;
    this.swing = null;
    this.ready = 0;
    this.cheerUntil = 0;
    this.fresh = true;
    this.#stack(this.wicket);
    this.#frame();
  }

  on(e, match) {
    if (e.type === 'field') {
      this.panes.forEach((p, i) => {
        const slot = match.glass[i];
        p.root.visible = Boolean(slot);
        p.slot = slot;
        p.glass.visible = true;
        p.aunty.visible = false;
        if (slot) placePane(p, slot);
      });
    } else if (e.type === 'ready') {
      this.focus = null;
      this.swing = null;
      if (this.wicket.fallen) this.#stack(this.wicket);
    } else if (e.type === 'swing') this.swing = { t: this.time, lead: Math.max(0.03, e.lead), side: e.aim / AIM.max };
    else if (e.type === 'hit') this.focus = { kind: 'ball' };
    else if (e.type === 'bounce') this.fx.dust(e.x, e.z, e.power);
    else if (e.type === 'wall') this.fx.chips(e.x, e.y, e.z);
    else if (e.type === 'tank') this.fx.water(e.tank.x - e.tank.side, e.tank.y, e.tank.z);
    else if (e.type === 'glass') {
      const p = this.panes.find((k) => k.slot === e.pane);
      p.glass.visible = false;
      p.aunty.visible = true;
      this.fx.glass(e.pane.side * (WALL_X - 0.5), e.pane.y, e.pane.z);
      this.focus = { kind: 'pane', slot: e.pane };
    } else if (e.type === 'caught') this.focus = { kind: 'catch', x: e.x, z: e.z };
    else if (e.type === 'bowled') {
      this.wicket.fallen = true;
      this.wicket.bricks.forEach((k, i) => {
        k.userData.v = V((Math.random() - 0.5) * 1.3, 0.3 + i * 0.22, 0.6 + Math.random() * 1.2);
        k.userData.w = V(Math.random() * 7, Math.random() * 4, Math.random() * 7);
      });
      this.fx.dust(0, PITCH.stumpsZ, 1);
    } else if (e.type === 'outcome' && ['six', 'tank'].includes(e.outcome.type)) this.cheerUntil = this.time + 1.4;
  }

  update(dt, match, guide = 0) {
    this.time += dt;
    this.#field(match, dt);
    this.#ball(match, guide);
    this.#batter(match, dt);
    this.#bricks(dt);
    this.#camera(dt, match);
    this.fx.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  #ball(m, guide) {
    const b = m.ball;
    const inHand = m.phase === 'ready' || m.phase === 'runup';
    this.ball.visible = m.phase !== 'over';
    if (inHand) this.#toHand(this.bowler, 'handL');
    else if (b.held) this.#toHand(this.#who(m, b.held), 'handL');
    else {
      this.ball.position.set(b.x, b.y, b.z);
      this.ball.rotation.x += 0.15;
    }
    // Slightly larger far away, so it can be read off the hand.
    const far = this.ball.position.distanceTo(this.camera.position);
    this.ball.scale.setScalar(1 + Math.max(0, far - 7) * 0.05);

    this.arrow.visible = !this.home && !m.swing && ['ready', 'runup', 'delivery'].includes(m.phase);
    this.arrow.rotation.y = -m.aim;
    const x = m.phase === 'delivery' ? deliveryAt(m.delivery, m.delivery.contactT).x : 0;
    this.arrow.position.x += (x - this.arrow.position.x) * 0.15;
    this.arrow.material.color.set(m.locked ? '#f0a92e' : '#f4efe2'); // gold: lined up with a tank
    const show = m.phase === 'delivery' && !m.swing && guide > 0;
    this.ring.visible = this.target.visible = show;
    if (!show) return;
    const left = m.delivery.contactT - m.t;
    this.ring.position.x = this.target.position.x = deliveryAt(m.delivery, m.delivery.contactT).x;
    this.ring.scale.setScalar(0.42 + Math.max(0, left) * 2);
    this.ring.material.opacity = guide * Math.min(1, m.t * 5) * 0.8;
    this.target.material.opacity = guide * 0.85;
  }

  #who(m, p) {
    return p === m.bowler ? this.bowler : this.fielders[m.fielders.indexOf(p)] ?? this.bowler;
  }

  #toHand(person, hand) {
    person.root.updateMatrixWorld();
    this.ball.position.set(0, 0.075, 0).applyMatrix4(person.bones[hand].matrixWorld);
  }

  #batter(m, dt) {
    const aim = m.phase === 'delivery' ? deliveryAt(m.delivery, m.delivery.contactT).x : 0;
    const root = this.batter.root;
    const x = GUARD.x + aim * 0.8;
    root.position.x += (x - root.position.x) * (this.fresh ? 1 : 1 - Math.exp(-7 * dt));
    root.position.z = GUARD.z;
    // The bat lifts as the ball leaves the hand, and comes down again once it is over.
    const up = !this.home && (m.phase === 'delivery' || (m.phase === 'runup' && m.t > PHASE.runup - 0.25));
    this.ready += ((up ? 1 : 0) - this.ready) * (1 - Math.exp(-9 * dt));
    let swing = 0;
    if (this.swing) {
      const t = this.time - this.swing.t;
      swing = t < this.swing.lead ? (t / this.swing.lead) ** 1.3 : 1 + ease(Math.min(1, (t - this.swing.lead) / 0.3));
      this.ready = 0;
    }
    this.batter.play(ease(clamp(this.ready, 0, 1)), swing, this.swing?.side ?? 0, Math.sin(this.time * 1.7) * 0.003);
  }

  #field(m, dt) {
    const out = m.outcome?.type === 'out';
    const put = (person, p) => {
      person.root.visible = Boolean(p);
      if (!p) return;
      const { root } = person;
      const pace = Math.hypot(p.x - root.position.x, p.z - root.position.z);
      root.position.set(p.x, 0, p.z);
      let face = 0;
      if (m.ball.held === p) person.pose(catching());
      else if (m.phase === 'result') person.pose(out && person === this.bowler ? appealing() : standing());
      else if (p.moving && (m.phase === 'flight' || m.phase === 'ready')) {
        person.step += pace * 4.1;
        person.pose(running(person.step));
        const aim = m.phase === 'flight' ? m.ball : p.bowler ? { x: p.x, z: -21 } : p.home;
        face = Math.atan2(aim.x - p.x, aim.z - p.z);
      } else person.pose(person === this.bowler ? standing() : waiting(Math.sin(this.time * 1.4 + person.step)));
      const d = Math.atan2(Math.sin(face - root.rotation.y), Math.cos(face - root.rotation.y));
      root.rotation.y += d * (this.fresh ? 1 : 1 - Math.exp(-9 * dt));
    };
    this.fielders.forEach((k, i) => put(k, m.fielders[i]));
    const before = this.bowler.root.position.z;
    put(this.bowler, m.bowler);
    const act = m.phase === 'runup' ? (m.t - PHASE.runup) / 0.32 + 1 : m.phase === 'delivery' ? 1 + m.t / 0.42 : 2;
    if (m.phase === 'runup' && act < 0) {
      this.bowler.step += Math.abs(m.bowler.z - before) * 4.1;
      this.bowler.pose(running(this.bowler.step));
    } else if (act < 1.6) this.bowler.pose(bowling(act));
    if (m.phase === 'runup') this.bowler.root.rotation.y = 0;

    const cheer = this.time < this.cheerUntil;
    if (cheer !== this.cheering) {
      this.cheering = cheer;
      this.neighbours.forEach((p) => p.pose(cheer ? cheering() : standing()));
    }
    for (const t of this.tanks) {
      const full = m.tanks.includes(t.userData.tank);
      const lean = full ? 0 : t.userData.tank.side * 0.5;
      t.rotation.z += (lean - t.rotation.z) * (full || this.fresh ? 1 : 1 - Math.exp(-7 * dt));
    }
    this.scooter.visible = Boolean(m.scooter);
    if (m.scooter) this.scooter.position.set(m.scooter.x, 0, m.scooter.z);
  }

  #bricks(dt) {
    if (!this.wicket.fallen) return;
    for (const b of this.wicket.bricks) {
      const { v, w } = b.userData;
      v.y -= 9.8 * dt;
      b.position.addScaledVector(v, dt);
      if (b.position.y < 0.055) {
        b.position.y = 0.055;
        v.set(v.x * 0.45, Math.abs(v.y) * 0.15, v.z * 0.45);
        w.multiplyScalar(0.3);
        if (w.length() < 0.6) b.rotation.set(0, b.rotation.y, 0);
      }
      b.rotation.x += w.x * dt;
      b.rotation.y += w.y * dt;
      b.rotation.z += w.z * dt;
    }
  }

  /** Stands behind the wicket and turns its head. It only walks for a catch or a broken window. */
  #camera(dt, m) {
    const tall = this.camera.aspect < 0.8;
    let pos = V(0.55, 2.05, tall ? 4.9 : 4.3);
    let look = V(0.1, 0.95, -9);
    let speed = 2.6;
    const f = this.focus;
    if (this.home) {
      pos = tall ? V(1.2, 1.5, 3.4) : V(1.15, 1.35, 2.7);
      look = V(-0.35, 1.1, -2.4);
    } else if (f?.kind === 'ball') {
      const b = this.ball.position;
      const k = Math.min(1, m.phase === 'flight' ? m.t / 1.2 : 1);
      pos = V(b.x * 0.12 + 0.4, 2.05 + k * 1.7, 4.3 - k * 5.2);
      look = V(b.x * 0.8, clamp(b.y * 0.85, 0.7, 10), Math.min(b.z, -7));
      speed = 3.4;
    } else if (f?.kind === 'pane') {
      pos = V(-f.slot.side * 1, f.slot.y - 0.4, f.slot.z + 3.4);
      look = V(f.slot.side * 4.5, f.slot.y + 0.3, f.slot.z);
    } else if (f?.kind === 'catch') {
      pos = V(f.x * 0.5, 1.9, f.z + 5.4);
      look = V(f.x, 1.3, f.z);
    }
    const k = this.fresh ? 1 : 1 - Math.exp(-speed * dt);
    this.fresh = false;
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, Math.min(1, k * 1.35));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }
}
