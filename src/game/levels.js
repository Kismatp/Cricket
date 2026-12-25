// The twelve matches: score `target` runs from `balls` balls without losing three wickets.
const day = 'day';
const dusk = 'dusk';
const night = 'night';
export const LEVELS = [
  { name: 'After School', target: 12, balls: 12, level: 0, glass: 1, time: day, mix: { slow: 0, spin: 0 } },
  { name: 'Little Cousins', target: 20, balls: 12, level: 0.05, glass: 2, time: day, mix: { slow: 0.3, spin: 0 } },
  { name: 'The Shopkeepers', target: 28, balls: 12, level: 0.15, glass: 3, time: day, mix: { slow: 0.2, spin: 0.2 } },
  { name: 'Golden Hour', target: 45, balls: 18, level: 0.2, glass: 3, time: dusk, mix: { slow: 0.25, spin: 0.25 } },
  { name: 'New Windows', target: 45, balls: 18, level: 0.2, glass: 8, time: day, mix: { slow: 0.2, spin: 0.2 } },
  { name: 'Thamel Boys', target: 50, balls: 18, level: 0.6, glass: 3, time: day, mix: { slow: 0.1, spin: 0 } },
  { name: 'Uncle’s Spin', target: 55, balls: 18, level: 0.35, glass: 4, time: dusk, mix: { slow: 0, spin: 0.85 } },
  { name: 'Load Shedding', target: 50, balls: 15, level: 0.4, glass: 4, time: night, mix: { slow: 0.25, spin: 0.25 } },
  { name: 'Dashain Holiday', target: 80, balls: 24, level: 0.45, glass: 5, time: day, mix: { slow: 0.25, spin: 0.3 } },
  { name: 'Slow and Sneaky', target: 65, balls: 18, level: 0.7, glass: 5, time: dusk, mix: { slow: 0.5, spin: 0.2 } },
  { name: 'Tihar Lights', target: 90, balls: 24, level: 0.7, glass: 6, time: night, mix: { slow: 0.3, spin: 0.35 } },
  { name: 'The Big Final', target: 120, balls: 30, level: 0.9, glass: 7, time: night, mix: { slow: 0.3, spin: 0.35 } },
];

/** One star for winning, one for losing at most one wicket, one for a quarter of the balls to spare. */
export function starsFor(match) {
  if (!match.won) return 0;
  return 1 + (match.wickets <= 1 ? 1 : 0) + (match.rules.balls - match.balls >= match.rules.balls / 4 ? 1 : 0);
}
