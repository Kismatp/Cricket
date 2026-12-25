// The rules of the game. No drawing and no sound, so it also runs in Node.
import { AIM, BALL_R, BAND, FIELDER, FIRE_AT, G, PHASE, PITCH, RUNS, WICKETS } from './config.js';
import { deliveryAt, levelAt, makeDelivery } from './delivery.js';
import { makeRng } from './rng.js';
import { makeShot, timingOf, bandOf } from './shot.js';
import { BOUNDARY_Z, LANE, SLOTS, TANKS, WALL_X, WINDOW_SIZE, roofAt } from './street.js';

const FIELD_SPOTS = [
  { x: -3, z: -8.5 }, { x: 3.1, z: -9.5 }, { x: -2.6, z: -19 },
  { x: 2.7, z: -20 }, { x: 0.4, z: -29 }, { x: -3.2, z: -12.5 }, { x: 3.2, z: -14 },
];
const SCOOTER = { speed: 6.5, z: (LANE.z0 + LANE.z1) / 2, startX: -20 };

export class Match {
  /**
   * rules: wickets, balls (limit), target, level (fixed difficulty 0..1), mix, glass (window count)
   * and perks from the bat: window, perfect, power, drops.
   */
  constructor(seed = Date.now(), rules = {}) {
    this.rules = { wickets: WICKETS, balls: Infinity, target: 0, level: null, mix: {}, glass: null, perks: {}, ...rules };
    // Two generators: what the bowler does never depends on how you bat, so a daily
    // challenge sends everyone the same balls.
    this.plan = makeRng(seed);
    this.rng = makeRng(seed ^ 0x9e3779b9);
    this.wickets = 0;
    this.drops = this.rules.perks.drops ?? 0;
    this.events = [];
    this.score = 0;
    this.balls = 0;
    this.sixes = 0;
    this.streak = 0;
    this.history = [];
    this.lastOut = null;
    this.ball = { x: 0, y: 1, z: PITCH.releaseZ, vx: 0, vy: 0, vz: 0, live: false };
    this.bowler = { x: -0.1, z: -21, home: { x: -0.1, z: -14.5 }, bowler: true };
    this.fielders = [];
    this.scooter = null;
    this.glass = [];
    this.tanks = [];
    this.aim = 0; // where the batter means to hit, in radians. Set it any time before the tap.
    this.#setField();
    this.#newBall();
  }

  get onFire() {
    return this.streak >= FIRE_AT;
  }

  get level() {
    return this.rules.level ?? levelAt(this.balls);
  }

  get won() {
    return this.rules.target > 0 && this.score >= this.rules.target;
  }

  get #finished() {
    return this.won || this.wickets >= this.rules.wickets || this.balls >= this.rules.balls;
  }

  get over() {
    return this.phase === 'over';
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  drain() {
    return this.events.splice(0);
  }

  #enter(phase) {
    this.phase = phase;
    this.t = 0;
  }

  /** Every over the fielders and glass windows move around, and the water tanks are filled again. */
  #setField() {
    const count = this.balls < 12 ? 2 : this.balls < 30 ? 3 : 4;
    this.fielders = this.plan.shuffle(FIELD_SPOTS).slice(0, count)
      .map((home) => ({ ...home, home }));
    const panes = this.rules.glass ?? 2 + Math.round(this.level * 7);
    this.glass = this.plan.shuffle(SLOTS.filter((s) => s.glassable)).slice(0, panes);
    this.tanks = [...TANKS];
    this.emit('field');
  }

  #newBall() {
    this.delivery = makeDelivery(this.balls, this.plan, {
      level: this.level, mix: this.rules.mix, window: this.rules.perks.window,
    });
    this.swing = null;
    this.outcome = null;
    this.flight = null;
    this.ball.live = false;
    this.ball.held = null;
    this.scooter = this.balls >= 2 && this.plan.chance(0.4)
      ? { x: SCOOTER.startX, z: SCOOTER.z, hit: false } : null;
    this.#enter('ready');
    this.emit('ready');
  }

  get #perfect() {
    return BAND.perfect * (this.rules.perks.perfect ?? 1);
  }

  /** The full water tank the batter is pointing at, if any. */
  get locked() {
    return this.tanks.find((k) => Math.abs(Math.atan2(k.x, PITCH.contactZ - k.z) - this.aim) < AIM.lock) ?? null;
  }

  /** One tap. `ahead` is how far the real tap was past the last simulated step. */
  tap(ahead = 0) {
    if (this.phase !== 'delivery' || this.swing) return false;
    const at = this.t + ahead;
    const error = at - this.delivery.contactT;
    const u = timingOf(error, this.delivery);
    const hits = Math.abs(u) <= 1;
    // An early swing still meets the ball near the bat, not metres in front of it.
    const meet = hits ? Math.max(at, this.delivery.contactT - 0.045) : at + 0.09;
    this.swing = { at, error, u, tank: this.locked, aim: clamp(this.aim, -AIM.max, AIM.max), band: bandOf(u, this.#perfect), hits, meet, kind: this.delivery.type, kmh: this.delivery.kmh };
    this.emit('swing', { ...this.swing, lead: meet - at });
    return true;
  }

  step(dt) {
    if (this.over) return;
    this.t += dt;
    if (this.scooter && this.phase !== 'ready') {
      this.scooter.x += (this.scooter.hit ? 0.4 : 1) * SCOOTER.speed * dt;
    }
    this[`_${this.phase}`](dt);
  }

  _ready(dt) {
    for (const f of [...this.fielders, this.bowler]) {
      const home = f.bowler ? { x: -0.1, z: -21 } : f.home;
      walk(f, home, 7, dt);
    }
    if (this.t >= PHASE.ready) {
      this.#enter('runup');
      this.emit('runup');
    }
  }

  _runup() {
    const k = Math.min(1, this.t / PHASE.runup);
    this.bowler.z = -21 + k * 4;
    if (k === 1) {
      this.#enter('delivery');
      this.ball.live = true;
      Object.assign(this.ball, this.delivery.from);
      this.emit('release', { kind: this.delivery.type });
    }
  }

  _delivery(dt) {
    const d = this.delivery;
    walk(this.bowler, this.bowler.home, 3, dt);
    if (this.swing?.hits && this.t >= this.swing.meet) return this.#hit();
    if (this.t - dt < d.bounceT && this.t >= d.bounceT) this.emit('bounce', { x: d.pitchX, z: d.pitchZ, power: 0.7 });
    Object.assign(this.ball, deliveryAt(d, this.t));
    if (this.t >= d.stumpsT && d.onStumps) {
      Object.assign(this.ball, { vx: d.after.x * 0.3, vy: 1.6, vz: 2.5 });
      this.emit('bowled');
      this.#settle({ type: 'out', how: 'bowled', runs: 0 });
    } else if (this.ball.z > 3.2) {
      Object.assign(this.ball, { vx: 0, vy: 0.5, vz: 3 });
      this.#settle({ type: 'dot', runs: 0, left: !this.swing });
    }
  }

  #hit() {
    const { u } = this.swing;
    Object.assign(this.ball, deliveryAt(this.delivery, this.t));
    const { tank } = this.swing;
    const target = tank && {
      angle: Math.atan2(tank.x - this.ball.x, this.ball.z - tank.z),
      far: Math.hypot(tank.x - this.ball.x, tank.z - this.ball.z),
      up: tank.y - this.ball.y,
    };
    const shot = makeShot(u, this.delivery, this.rng, { perfect: this.#perfect, power: this.rules.perks.power, aim: this.swing.aim, target });
    const { x, y, z } = shot.vel;
    const carry = Math.hypot(x, z) * ((y + Math.sqrt(y * y + 2 * G * this.ball.y)) / G);
    Object.assign(this.ball, { vx: shot.vel.x, vy: shot.vel.y, vz: shot.vel.z });
    this.flight = { band: shot.band, carry: Math.round(carry), grounded: false, touchedWall: false, overRoof: false, tried: new Set() };
    this.#enter('flight');
    this.emit('hit', { band: shot.band, u, x: this.ball.x, y: this.ball.y, z: this.ball.z });
  }

  _flight(dt) {
    const f = this.flight;
    this.#moveBall(dt);
    if (this.outcome) return;
    this.#moveFielders(dt);
    if (this.outcome) return;
    const b = this.ball;
    if (b.z < BOUNDARY_Z || Math.abs(b.x) > 11) {
      const clean = !f.grounded && !f.touchedWall;
      this.#settle(clean ? { type: 'six', runs: RUNS.six } : { type: 'four', runs: RUNS.four });
    } else if (this.t > 5 || (f.grounded && Math.hypot(b.vx, b.vz) < 0.6)) {
      this.#settleRuns();
    }
  }

  _result(dt) {
    this.#moveBall(dt);
    const wait = this.outcome.type === 'out' ? PHASE.out : PHASE.result;
    if (this.t < wait) return;
    if (this.#finished) {
      this.#enter('over');
      this.emit('over');
      return;
    }
    if (this.balls % 6 === 0) this.#setField();
    else if (this.outcome.how === 'window') this.emit('field');
    this.#newBall();
  }

  /** Ball physics. Once the ball has an outcome it keeps moving, but only for show. */
  #moveBall(dt) {
    const b = this.ball;
    const f = this.flight;
    const live = !this.outcome;
    if (b.held) return;
    b.vy -= G * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    if (live && f) {
      const tank = this.tanks.find((k) => Math.hypot(b.x - k.x, b.y - k.y, b.z - k.z) < k.r);
      if (tank) {
        this.tanks = this.tanks.filter((k) => k !== tank); // empty until the next over
        this.emit('tank', { tank });
        b.vx *= -0.4; b.vz *= -0.3; b.vy = 4;
        return this.#settle({ type: 'tank', runs: RUNS.tank });
      }
      const s = this.scooter;
      if (s && !s.hit && Math.abs(b.x - s.x) < 1.3 && Math.abs(b.z - s.z) < 0.8 && b.y < 2) {
        s.hit = true;
        b.vz *= -0.4; b.vy = 3;
        this.emit('scooter', { x: s.x, z: s.z });
        return this.#settle({ type: 'scooter', runs: RUNS.scooter });
      }
    }

    const side = Math.sign(b.x) || 1;
    if (Math.abs(b.x) > WALL_X - WINDOW_SIZE.out && f && live && !f.overRoof) {
      const pane = this.glass.find((w) => w.side === side
        && Math.abs(b.z - w.z) < WINDOW_SIZE.w / 2 + BALL_R && Math.abs(b.y - w.y) < WINDOW_SIZE.h / 2 + BALL_R);
      if (pane) {
        this.emit('glass', { pane });
        this.glass = this.glass.filter((w) => w !== pane);
        b.vx = -side * 1.5; b.vz *= 0.1; b.vy = 1;
        return this.#settle({ type: 'out', how: 'window', runs: 0 });
      }
    }
    if (Math.abs(b.x) > WALL_X - BALL_R && b.z > BOUNDARY_Z && f) {
      const roof = roofAt(side, b.z);
      if (b.y > roof && roof > 0) f.overRoof = true;
      else if (f.overRoof && (roof > 0 || b.y < 3)) { // over the side street it flies on until it drops
        b.y = Math.max(b.y, roof + BALL_R);
        if (b.vy < 0) { b.vy *= -0.45; b.vx *= 0.5; b.vz *= 0.5; }
        if (live) {
          this.emit('roof', { x: b.x, y: b.y, z: b.z });
          this.#settle({ type: 'six', runs: RUNS.six });
        }
        return;
      } else if (roof > 0) {
        b.x = side * (WALL_X - BALL_R);
        if (Math.abs(b.vx) > 1.2) this.emit('wall', { x: b.x, y: b.y, z: b.z, power: Math.min(1, Math.abs(b.vx) / 10) });
        b.vx *= -0.45;
        b.vz *= 0.78;
        f.touchedWall = true;
      }
    }

    if (b.y < BALL_R && b.vy < 0) {
      b.y = BALL_R;
      if (b.vy < -1) {
        this.emit('bounce', { x: b.x, z: b.z, power: Math.min(1, -b.vy / 9) });
        b.vy *= -0.5;
        b.vx *= 0.82;
        b.vz *= 0.82;
      } else {
        b.vy = 0;
        const v = Math.hypot(b.vx, b.vz);
        const k = v > 0 ? Math.max(0, v - 4 * dt) / v : 0;
        b.vx *= k;
        b.vz *= k;
      }
      if (f) f.grounded = true;
    }
  }

  #moveFielders(dt) {
    const b = this.ball;
    const f = this.flight;
    if (this.t < FIELDER.react) return;
    const inAir = !f.grounded && !f.touchedWall;
    const fall = (b.vy + Math.sqrt(Math.max(0, b.vy * b.vy + 2 * G * Math.max(0, b.y - 1)))) / G;
    const lead = inAir ? fall : 0.35;
    const spot = { x: clamp(b.x + b.vx * lead, -4.4, 4.4), z: b.z + b.vz * lead };
    for (const p of [this.bowler, ...this.fielders]) {
      const far = Math.hypot(spot.x - p.x, spot.z - p.z);
      if (far < 9) walk(p, spot, FIELDER.speed, dt);
      if (Math.hypot(b.x - p.x, b.z - p.z) > FIELDER.reach || b.y > FIELDER.catchY || f.tried.has(p)) continue;
      f.tried.add(p);
      const speed = Math.hypot(b.vx, b.vy, b.vz);
      let gift = inAir && this.balls < 2; // nobody is caught on their first two balls
      if (inAir && !gift && this.drops > 0) {
        this.drops -= 1;
        gift = true;
      }
      if (gift || !this.rng.chance(clamp(1.35 - speed / 19, 0.1, 0.95))) {
        this.emit('fumble', { x: p.x, z: p.z });
        b.vx *= 0.7; b.vz *= 0.7;
        if (inAir) f.touchedWall = true; // it came off a hand, so it cannot be caught cleanly now
        continue;
      }
      b.held = p;
      if (inAir) {
        this.emit('caught', { x: p.x, z: p.z });
        this.#settle({ type: 'out', how: 'caught', runs: 0 });
      } else this.#settleRuns();
      return;
    }
  }

  #settleRuns() {
    const runs = this.t < 0.85 ? 0 : this.t < 1.7 ? 1 : this.t < 2.9 ? 2 : 3;
    this.#settle(runs ? { type: 'runs', runs } : { type: 'dot', runs: 0 });
  }

  #settle(outcome) {
    if (this.outcome) return;
    const boundary = ['six', 'four', 'tank', 'scooter'].includes(outcome.type);
    const doubled = this.onFire && outcome.runs > 0;
    const runs = outcome.runs * (doubled ? 2 : 1);
    this.balls += 1;
    this.score += runs;
    if (outcome.type === 'six' || outcome.type === 'tank') this.sixes += 1;
    const wasFire = this.onFire;
    this.streak = boundary && !wasFire ? this.streak + 1 : 0;
    this.outcome = { ...outcome, runs, doubled, band: this.flight?.band ?? null, carry: this.flight?.carry ?? 0 };
    this.history.push(this.outcome);
    if (outcome.type === 'out') {
      this.wickets += 1;
      this.lastOut = outcome.how;
    }
    this.emit('outcome', { outcome: this.outcome });
    if (this.onFire && !wasFire) this.emit('fire');
    this.#enter('result');
  }
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function walk(p, to, speed, dt) {
  const dx = to.x - p.x;
  const dz = to.z - p.z;
  const d = Math.hypot(dx, dz);
  const step = Math.min(d, speed * dt);
  p.moving = d > 0.05;
  if (d > 0) {
    p.x += (dx / d) * step;
    p.z += (dz / d) * step;
  }
}
