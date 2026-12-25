import { AIM, BAND, G } from './config.js';

const lerp = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180;

/** Timing error in seconds (minus is early) as -1..1 of the window. Beyond that is a miss. */
export function timingOf(error, delivery) {
  return error < 0 ? error / delivery.early : error / delivery.late;
}

export function bandOf(u, perfect = BAND.perfect) {
  const a = Math.abs(u);
  if (a > 1) return 'miss';
  if (a <= perfect) return 'perfect';
  if (a <= BAND.good) return 'good';
  return a <= BAND.ok ? 'ok' : 'edge';
}

/** `aim` is the chosen direction in radians, right is plus. The closer to perfect, the truer and further it flies. */
export function makeShot(u, delivery, rng, { perfect, power = 1, aim = 0, target = null } = {}) {
  const band = bandOf(u, perfect);
  const a = Math.abs(u);
  let speed;
  let lift;
  if (band === 'perfect') {
    speed = rng.range(25, 27);
    lift = rng.range(33, 38);
  } else if (band === 'good') {
    const t = (a - BAND.perfect) / (BAND.good - BAND.perfect);
    speed = lerp(22, 18, t);
    lift = lerp(46, 33, t) + rng.range(-5, 5);
  } else if (band === 'ok') {
    speed = lerp(16, 12, (a - BAND.good) / (BAND.ok - BAND.good));
    lift = rng.range(4, 34);
  } else {
    speed = rng.range(8, 11);
    lift = rng.chance(0.5) ? rng.range(-4, 8) : rng.range(42, 60);
  }
  const spread = band === 'perfect' ? a * 40 : a ** 0.72 * 36;
  speed *= power;
  const lofted = band === 'perfect' && target;
  if (lofted) {
    // The one speed that drops the ball on the target at this height of swing.
    lift = AIM.loft;
    const c = Math.cos(lift * RAD);
    speed = Math.sqrt((G * target.far ** 2) / (2 * c * c * (target.far * Math.tan(lift * RAD) - target.up)));
  }
  const angle = lofted ? target.angle + rng.range(-0.6, 0.6) * RAD : aim + (Math.sign(u) * spread * AIM.drag + delivery.turn * 6 + rng.range(-2, 2)) * RAD;
  const flat = speed * Math.cos(lift * RAD);
  return {
    band,
    vel: { x: Math.sin(angle) * flat, y: speed * Math.sin(lift * RAD), z: -Math.cos(angle) * flat },
  };
}
