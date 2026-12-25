// Prints how the game plays for people of different skill. Run: npm run balance
// Add a name to run just one, for example: npm run balance -- casual
import { playGame } from './bot.js';

const N = 200;
const only = process.argv[2];
for (const [name, spread] of [['first try', 0.075], ['casual', 0.05], ['good', 0.033], ['expert', 0.02]]) {
  if (only && only !== name) continue;
  const games = Array.from({ length: N }, (_, i) => playGame(i + 1, spread));
  const scores = games.map((g) => g.score).sort((a, b) => a - b);
  const balls = games.map((g) => g.balls).sort((a, b) => a - b);
  const all = games.flatMap((g) => g.history);
  const share = (list, key) => {
    const c = {};
    for (const o of list) c[key(o)] = (c[key(o)] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round((n / list.length) * 100)}%`).join('  ');
  };
  const q = (l, p) => l[Math.floor(l.length * p)];
  console.log(`\n${name} (±${spread * 1000} ms)  score ${q(scores, 0.25)} / ${q(scores, 0.5)} / ${q(scores, 0.75)}, best ${scores.at(-1)}, balls ${q(balls, 0.5)}`);
  console.log('  balls:', share(all, (o) => o.type === 'runs' ? `${o.runs > 3 ? o.runs / 2 : o.runs}run` : o.type));
  console.log('  outs: ', share(games.filter((g) => g.over), (g) => g.lastOut));
}
