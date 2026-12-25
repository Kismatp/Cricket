// How often players of different skill win each match. Run: npm run matches
import { LEVELS, starsFor } from '../src/game/levels.js';
import { fresh, rulesFor } from '../src/game/progress.js';
import { playGame } from './bot.js';

const N = 200;
for (const [i, l] of LEVELS.entries()) {
  const cells = [['first', 0.075], ['casual', 0.05], ['good', 0.033]].map(([name, spread]) => {
    const games = Array.from({ length: N }, (_, s) => playGame(s + 1, spread, 400, rulesFor({ id: 'chase', level: i }, fresh())));
    const won = games.filter((g) => g.won).length / N;
    const three = games.filter((g) => starsFor(g) === 3).length / N;
    return `${name} ${String(Math.round(won * 100)).padStart(3)}% (3 stars ${String(Math.round(three * 100)).padStart(2)}%)`;
  });
  console.log(`${String(i + 1).padStart(2)} ${l.name.padEnd(16)} ${l.target} from ${l.balls}   ${cells.join('   ')}`);
}
