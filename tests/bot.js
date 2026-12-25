import { STEP } from '../src/game/config.js';
import { makeRng } from '../src/game/rng.js';
import { Match } from '../src/game/sim.js';

/** Plays one game with human-like timing: `spread` is the typical tap error in seconds. */
export function playGame(seed, spread, maxBalls = 400, rules = {}, aim = () => 0) {
  const m = new Match(seed, rules);
  const rng = makeRng(seed ^ 0x5bd1e995);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rng.next())) * Math.cos(2 * Math.PI * rng.next());
  let planned = null;
  let guard = 0;
  while (!m.over && m.balls < maxBalls) {
    if (++guard > 5e6) throw new Error('game never ended');
    if (m.phase === 'delivery' && planned === null) planned = m.delivery.contactT + gauss() * spread;
    if (m.phase !== 'delivery') planned = null;
    if (planned !== null && !m.swing && m.t >= planned) {
      m.aim = aim(m, rng);
      m.tap(planned - m.t);
    }
    m.step(STEP);
    m.events.length = 0;
  }
  return m;
}
