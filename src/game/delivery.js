import { BALL_R, G, PITCH, RAMP_BALLS, SPEED, WINDOW } from './config.js';

const mix = ([a, b], t) => a + (b - a) * t;

export const levelAt = (balls) => Math.min(1, balls / RAMP_BALLS);

/**
 * Plans one ball: its whole path is known the moment it leaves the hand.
 * `mix` is the share of slow and spin balls, `window` stretches the timing allowed.
 */
export function makeDelivery(balls, rng, { level = levelAt(balls), mix: share = {}, window = 1 } = {}) {
  let type = 'fast';
  if (balls >= 3 && rng.chance(share.slow ?? 0.28)) type = 'slow';
  else if (balls >= 6 && rng.chance(share.spin ?? 0.34)) type = 'spin';

  const v1 = mix(SPEED[type], level) * rng.range(0.95, 1.06);
  // The first two balls never hit the wicket, so nobody is out before they have swung.
  const onStumps = balls >= 2 && rng.chance(0.74);
  const wide = rng.range(0.42, 0.58) * (rng.chance(0.7) ? 1 : -1);
  const xStumps = onStumps ? rng.range(-0.15, 0.15) : wide;
  const turn = type === 'spin' ? rng.range(0.35, 0.65) * (rng.chance(0.5) ? 1 : -1) : 0;

  const from = { x: 0.3, y: PITCH.releaseY, z: PITCH.releaseZ };
  const pitchZ = rng.range(-6, -4.6);
  const straight = from.x + (xStumps - from.x) * ((pitchZ - from.z) / (PITCH.stumpsZ - from.z));
  const pitchX = straight - turn * 0.6;

  const v2 = v1 * 0.9;
  const t1 = (pitchZ - from.z) / v1;
  const t3 = (PITCH.stumpsZ - pitchZ) / v2;
  const before = {
    x: (pitchX - from.x) / t1,
    y: (BALL_R - from.y + (G * t1 * t1) / 2) / t1,
    z: v1,
  };
  const after = {
    x: (xStumps - pitchX) / t3,
    y: (0.52 - BALL_R + (G * t3 * t3) / 2) / t3,
    z: v2,
  };

  return {
    type, onStumps, turn, from, before, after, pitchX, pitchZ,
    kmh: Math.round(v1 * 3.6),
    bounceT: t1,
    contactT: t1 + (PITCH.contactZ - pitchZ) / v2,
    stumpsT: t1 + t3,
    early: mix(WINDOW.early, level) * window,
    late: mix(WINDOW.late, level) * window,
  };
}

/** Where the ball is, t seconds after release (if nobody hits it). */
export function deliveryAt(d, t) {
  const first = t < d.bounceT;
  const s = first ? t : t - d.bounceT;
  const o = first ? d.from : { x: d.pitchX, y: BALL_R, z: d.pitchZ };
  const v = first ? d.before : d.after;
  return {
    x: o.x + v.x * s,
    y: Math.max(BALL_R, o.y + v.y * s - (G * s * s) / 2),
    z: o.z + v.z * s,
  };
}
