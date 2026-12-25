// Compares ways of choosing the direction. Run: npm run aim
import { playGame } from './bot.js';

const at = (t) => Math.atan2(t.x, -1.4 - t.z);
const PLANS = {
  straight: () => 0,
  left: () => -0.35,
  random: (m, rng) => rng.range(-0.6, 0.6),
  gap: (m) => { // the widest space between the fielders
    const spots = [-0.4, -0.25, -0.12, 0, 0.12, 0.25, 0.4];
    const near = (a) => Math.min(...m.fielders.map((f) => Math.abs(Math.atan2(f.x, -1.4 - f.z) - a)));
    return spots.reduce((a, b) => (near(b) > near(a) ? b : a));
  },
  tanks: (m) => (m.tanks.length ? at(m.tanks[0]) : 0),
};
const only = process.argv[2];
for (const [who, spread] of [['first try', 0.075], ['casual', 0.05], ['good', 0.033]]) {
  if (only && !who.startsWith(only)) continue;
  for (const [name, plan] of Object.entries(PLANS)) {
    const games = Array.from({ length: 120 }, (_, i) => playGame(i + 1, spread, 200, {}, plan));
    const mid = (f) => games.map(f).sort((a, b) => a - b)[60];
    const outs = games.flatMap((g) => g.history).filter((o) => o.type === 'out');
    const share = (how) => Math.round((outs.filter((o) => o.how === how).length / outs.length) * 100);
    const runs = games.reduce((n, g) => n + g.score, 0) / games.reduce((n, g) => n + g.balls, 0);
    console.log(`${who.padEnd(10)}${name.padEnd(9)} score ${String(mid((g) => g.score)).padStart(4)}  balls ${String(mid((g) => g.balls)).padStart(3)}  runs/ball ${runs.toFixed(1)}  out: bowled ${share('bowled')}% caught ${share('caught')}% window ${share('window')}%`);
  }
}
