import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP } from '../src/game/config.js';
import { LEVELS, starsFor } from '../src/game/levels.js';
import { BATS, buy, fresh, record, restore, rulesFor, unlocked, wear } from '../src/game/progress.js';
import { Match } from '../src/game/sim.js';
import { playGame } from './bot.js';

test('a match ends at the target, the ball limit or the third wicket', () => {
  const seen = new Set();
  for (let i = 0; i < 120; i++) {
    const rules = rulesFor({ id: 'chase', level: i % LEVELS.length }, fresh());
    const m = playGame(i, i % 2 ? 0.03 : 0.075, 400, rules);
    assert.ok(m.over && m.balls <= rules.balls && m.wickets <= 3);
    if (m.won) seen.add('won');
    else if (m.wickets === 3) seen.add('wickets');
    else { assert.equal(m.balls, rules.balls); seen.add('balls'); }
    assert.equal(starsFor(m) > 0, m.won);
  }
  assert.deepEqual([...seen].sort(), ['balls', 'wickets', 'won']);
});

test('the daily challenge bowls the same balls however you bat', () => {
  const rules = rulesFor({ id: 'daily' }, fresh());
  const plan = (spread) => {
    const m = new Match(20000, { ...rules, wickets: Infinity });
    const balls = [];
    let last = null;
    for (let i = 0; i < 4e5 && !m.over; i++) {
      if (m.delivery !== last) {
        last = m.delivery;
        balls.push([last.type, last.kmh, last.pitchX, Boolean(m.scooter), m.fielders.length]);
      }
      if (m.phase === 'delivery' && !m.swing && m.t >= m.delivery.contactT + spread) m.tap();
      m.step(STEP);
    }
    return balls;
  };
  assert.deepEqual(plan(0), plan(-0.07));
});

test('stars pay once, unlock the next match and never go down', () => {
  const s = fresh();
  const win = (wickets, balls) => ({ won: true, wickets, balls, score: 12, rules: { balls: 12 }, history: [] });
  assert.equal(unlocked(s, 1), false);
  assert.equal(record(s, { id: 'chase', level: 0 }, win(0, 6)).stars, 3);
  assert.equal(unlocked(s, 1), true);
  const coins = s.coins;
  assert.equal(record(s, { id: 'chase', level: 0 }, win(2, 12)).stars, 1);
  assert.equal(s.stars[0], 3);
  assert.equal(s.coins, coins + 6);
});

test('the shop needs enough rupees and sells each thing once', () => {
  const s = fresh();
  assert.equal(buy(s, 'sal'), false);
  s.coins = 200;
  assert.equal(buy(s, 'sal'), true);
  assert.deepEqual([s.coins, s.bat], [50, 'sal']);
  assert.equal(buy(s, 'sal'), false);
  wear(s, 'yak');
  assert.equal(s.bat, 'sal', 'cannot use what you do not own');
});

test('practice changes nothing, and badges are given once', () => {
  const s = fresh();
  const m = playGame(3, 0.02, 60);
  record(s, { id: 'nets' }, m);
  assert.deepEqual(s, fresh());
  assert.ok(record(s, { id: 'endless' }, m).badges.some((b) => b.id === 'roof'));
  assert.ok(!record(s, { id: 'endless' }, m).badges.some((b) => b.id === 'roof'));
  assert.equal(s.best, m.score);
});

test('old or damaged saves still load', () => {
  assert.deepEqual(restore(null), fresh());
  assert.equal(restore({ best: 40, games: 3, muted: true }).muted, true);
  const s = restore({ v: 2, coins: 9, bat: 'yak', owned: 'broken', stats: { runs: 5 } });
  assert.deepEqual([s.coins, s.bat, s.stats.runs, s.stats.sixes], [9, 'gully', 5, 0]);
});

test('every bat helps a casual player, or at least does no harm', () => {
  const mean = (perks) => {
    let sum = 0;
    for (let i = 0; i < 150; i++) sum += playGame(i, 0.05, 60, { perks, balls: 24 }).score;
    return sum / 150;
  };
  const base = mean({});
  for (const b of BATS) assert.ok(mean(b.perks) > base * 0.95, `${b.name} against ${base}`);
});
