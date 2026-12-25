import test from 'node:test';
import assert from 'node:assert/strict';
import { PITCH, STEP } from '../src/game/config.js';
import { deliveryAt, makeDelivery } from '../src/game/delivery.js';
import { makeRng } from '../src/game/rng.js';
import { bandOf, makeShot } from '../src/game/shot.js';
import { Match } from '../src/game/sim.js';
import { BUILDINGS, SLOTS, TANKS, WALL_X, roofAt } from '../src/game/street.js';
import { playGame } from './bot.js';

const until = (m, phase) => {
  for (let i = 0; i < 20000 && m.phase !== phase; i++) m.step(STEP);
  assert.equal(m.phase, phase);
};

test('a ball aimed at the wicket arrives at wicket height and width', () => {
  const rng = makeRng(1);
  for (let i = 0; i < 500; i++) {
    const d = makeDelivery(i % 80, rng);
    const p = deliveryAt(d, d.stumpsT);
    assert.ok(Math.abs(p.z - PITCH.stumpsZ) < 1e-6);
    assert.ok(p.y > 0.2 && p.y < 0.85, `height ${p.y}`);
    assert.equal(Math.abs(p.x) < PITCH.stumpHalf, d.onStumps);
    assert.ok(d.contactT > d.bounceT && d.contactT < d.stumpsT);
    assert.ok(d.contactT + d.late < d.stumpsT + 0.03, 'a late tap is still possible before bowled');
  }
});

test('the first two balls cannot bowl you', () => {
  for (let s = 0; s < 200; s++) {
    const rng = makeRng(s);
    assert.equal(makeDelivery(0, rng).onStumps, false);
    assert.equal(makeDelivery(1, rng).onStumps, false);
  }
});

test('better timing hits further, early goes left and late goes right', () => {
  const rng = makeRng(3);
  const d = { ...makeDelivery(0, rng), turn: 0 };
  assert.equal(bandOf(0), 'perfect');
  assert.equal(bandOf(-1.2), 'miss');
  const pace = (u) => Math.hypot(...Object.values(makeShot(u, d, rng).vel));
  assert.ok(pace(0) > pace(0.3) && pace(0.3) > pace(0.6) && pace(0.6) > pace(0.95));
  for (let i = 0; i < 50; i++) {
    assert.ok(makeShot(-0.5, d, rng).vel.x < 0);
    assert.ok(makeShot(0.5, d, rng).vel.x > 0);
  }
});

test('a perfect tap scores a six, unless it meets something better', () => {
  let sixes = 0;
  for (let s = 0; s < 60; s++) {
    const m = new Match(s);
    until(m, 'delivery');
    while (m.t < m.delivery.contactT) m.step(STEP);
    m.tap();
    until(m, 'result');
    if (m.outcome.type === 'six') sixes++;
  }
  assert.ok(sixes >= 55, `${sixes} of 60`);
});

test('only one swing per ball, and taps before the ball is bowled do nothing', () => {
  const m = new Match(4);
  assert.equal(m.tap(), false);
  until(m, 'runup');
  assert.equal(m.tap(), false);
  until(m, 'delivery');
  assert.equal(m.tap(), true);
  assert.equal(m.tap(), false);
});

test('nobody is caught in their first two balls', () => {
  for (let s = 0; s < 300; s++) {
    const m = playGame(s, 0.08, 2);
    assert.ok(!m.history.slice(0, 2).some((o) => o.how === 'caught'));
  }
});

test('breaking a window is out', () => {
  const m = new Match(5, { wickets: 1 });
  until(m, 'delivery');
  m.tap(m.delivery.contactT);
  until(m, 'flight');
  const pane = m.glass[0];
  Object.assign(m.ball, { x: pane.side * 4.4, y: pane.y, z: pane.z, vx: pane.side * 10, vy: 0, vz: 0 });
  until(m, 'result');
  assert.equal(m.lastOut, 'window');
  until(m, 'over');
});

test('three boundaries in a row double the next ball only', () => {
  const m = new Match(6);
  const doubled = [];
  while (doubled.length < 5) {
    until(m, 'delivery');
    m.tap(m.delivery.contactT);
    until(m, 'flight');
    Object.assign(m.ball, { x: 0, y: 9, z: -43.9, vx: 0, vy: 0, vz: -20 });
    until(m, 'result');
    doubled.push(m.outcome.runs);
    until(m, 'ready');
  }
  assert.deepEqual(doubled, [6, 6, 6, 12, 6]);
  assert.equal(m.score, 36);
});

test('tanks stand on real roofs and windows fit inside their walls', () => {
  for (const t of TANKS) {
    assert.ok(roofAt(t.side, t.z) > 0);
    assert.ok(Math.abs(t.x) - t.r > WALL_X);
  }
  for (const s of SLOTS) {
    const b = BUILDINGS.find((k) => k.side === s.side && s.z < k.z0 && s.z > k.z1);
    assert.ok(b && s.y + 0.8 < b.h);
  }
});

test('same seed, same game', () => {
  const a = playGame(77, 0.05);
  const b = playGame(77, 0.05);
  assert.deepEqual([a.score, a.balls, a.lastOut], [b.score, b.balls, b.lastOut]);
});

test('every game ends properly and nothing becomes NaN', () => {
  for (let s = 0; s < 60; s++) {
    const m = playGame(s, 0.06);
    assert.ok(m.over);
    assert.ok(['bowled', 'caught', 'window'].includes(m.lastOut));
    assert.equal(m.history.length, m.balls);
    assert.equal(m.score, m.history.reduce((n, o) => n + o.runs, 0));
    assert.ok(Object.values(m.ball).every((v) => typeof v !== 'number' || Number.isFinite(v)));
  }
});

test('skill pays: steadier hands score more', () => {
  const median = (spread) => {
    const l = Array.from({ length: 80 }, (_, i) => playGame(i + 500, spread).score).sort((a, b) => a - b);
    return l[40];
  };
  const [rough, casual, good] = [0.075, 0.05, 0.033].map(median);
  assert.ok(rough >= 8, `a first try should still score, got ${rough}`);
  assert.ok(casual > rough && good > casual * 1.4, `${rough} ${casual} ${good}`);
});

test('the ball goes where the batter aims', () => {
  const rng = makeRng(9);
  const d = { ...makeDelivery(0, rng), turn: 0 };
  for (const aim of [-0.6, -0.3, 0, 0.3, 0.6]) {
    for (let i = 0; i < 40; i++) {
      const { x, z } = makeShot(0, d, rng, { aim }).vel;
      assert.ok(Math.abs(Math.atan2(x, -z) - aim) < 0.04);
    }
  }
  const early = makeShot(-0.7, d, rng, { aim: 0.2 }).vel;
  assert.ok(Math.atan2(early.x, -early.z) < 0.2, 'an early swing still drags the ball left');
});

test('a tank pays ten once, and is full again in the next over', () => {
  const m = new Match(8, { wickets: Infinity });
  const tank = m.tanks[0];
  const hit = () => {
    until(m, 'delivery');
    m.tap(m.delivery.contactT);
    until(m, 'flight');
    Object.assign(m.ball, { x: tank.x - tank.side * 1.4, y: tank.y, z: tank.z, vx: tank.side * 8, vy: 0, vz: 0 });
    until(m, 'result');
    return m.outcome.type;
  };
  assert.equal(hit(), 'tank');
  assert.ok(!m.tanks.includes(tank));
  until(m, 'ready');
  assert.notEqual(hit(), 'tank');
  while (m.balls < 6 || m.phase !== 'ready') m.step(STEP);
  assert.ok(m.tanks.includes(tank));
});

test('no single direction is best: finding the gap beats always hitting straight', () => {
  const mean = (aim) => {
    let sum = 0;
    for (let i = 0; i < 100; i++) sum += playGame(i, 0.05, 60, {}, aim).score;
    return sum / 100;
  };
  const gap = (m) => {
    const near = (a) => Math.min(...m.fielders.map((f) => Math.abs(Math.atan2(f.x, -1.4 - f.z) - a)));
    return [-0.4, -0.25, -0.12, 0, 0.12, 0.25, 0.4].reduce((a, b) => (near(b) > near(a) ? b : a));
  };
  const [straight, smart] = [mean(() => 0), mean(gap)];
  assert.ok(smart > straight * 1.1, `${smart} against ${straight}`);
});

test('a perfect hit aimed at a tank lands on it, every tank', () => {
  for (const t of TANKS) {
    let hits = 0;
    for (let s = 0; s < 40; s++) {
      const m = new Match(s);
      m.aim = Math.atan2(t.x, -1.4 - t.z) + (s % 2 ? 0.03 : -0.03);
      until(m, 'delivery');
      m.tap(m.delivery.contactT);
      until(m, 'result');
      if (m.outcome.type === 'tank') hits++;
    }
    assert.ok(hits >= 38, `${hits} of 40 at z ${t.z}`);
  }
});
