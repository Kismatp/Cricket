// Every number that changes how the game plays. Metres and seconds.
// The batter looks down -z. x is right. y is up.
export const STEP = 1 / 120;
export const G = 11;
export const BALL_R = 0.07;

export const PITCH = {
  releaseZ: -16.5,
  releaseY: 1.75,
  contactZ: -1.4,
  stumpsZ: 0.9,
  stumpHalf: 0.24, // half width of the brick wicket, ball included
};

export const PHASE = { ready: 0.45, runup: 1.25, result: 1.25, out: 1.9 };

// How far off a tap can be and still touch the ball: [first ball, hardest].
export const WINDOW = { early: [0.15, 0.1], late: [0.11, 0.08] };
export const WICKETS = 3;
export const RAMP_BALLS = 55; // balls until the hardest level

// Quality bands, as a share of the timing window.
export const BAND = { perfect: 0.16, good: 0.4, ok: 0.76 };

// The batter chooses the direction, up to AIM.max either side of straight. Bad timing still drags
// the ball off that line: early to the left, late to the right, by this share of the old spread.
// Within `lock` of a water tank, a perfect hit is lofted onto it.
export const AIM = { max: 0.6, drag: 0.4, lock: 0.06, loft: 53 };

export const SPEED = { fast: [14.5, 23], slow: [10.5, 12.5], spin: [12, 15.5] };

export const RUNS = { six: 6, four: 4, tank: 10, scooter: 5 };
export const FIRE_AT = 3; // boundaries in a row, and the next ball counts double

export const FIELDER = { speed: 3.1, react: 0.28, reach: 0.8, catchY: 2 };
