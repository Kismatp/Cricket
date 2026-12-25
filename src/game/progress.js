// Rupees, shop, badges and records. Pure data, so it is tested without a browser.
import { LEVELS, starsFor } from './levels.js';

export const BATS = [
  { id: 'gully', name: 'Gully bat', price: 0, note: 'Taped up and trusty', perks: {}, look: { wood: '#e9c98d', grip: '#26201b', band: '#3f938a', trim: '#f59a1b' } },
  { id: 'sal', name: 'Sal wood', price: 150, note: '12% more time to hit', perks: { window: 1.12 }, look: { wood: '#b9753f', grip: '#4f8a3c', band: '#f3c04a', trim: '#fbf5e6' } },
  { id: 'khukuri', name: 'Khukuri', price: 350, note: 'Perfect zone is a third wider', perks: { perfect: 1.33 }, look: { wood: '#d7dde0', grip: '#4a2c1c', band: '#4a2c1c', trim: '#f3c04a' } },
  { id: 'sherpa', name: 'Sherpa', price: 600, note: '8% more power', perks: { power: 1.08 }, look: { wood: '#f1ead8', grip: '#cf3527', band: '#2f62b5', trim: '#cf3527' } },
  { id: 'yak', name: 'Yak', price: 900, note: 'First catch of a match is dropped', perks: { drops: 1 }, look: { wood: '#6a4a38', grip: '#fbf5e6', band: '#fbf5e6', trim: '#cf3527' } },
  { id: 'sayapatri', name: 'Sayapatri', price: 1300, note: 'Earns 50% more rupees', perks: { coins: 1.5 }, look: { wood: '#f7b733', grip: '#8d2c1a', band: '#e2571e', trim: '#4f8a3c' } },
];

export const SHIRTS = [
  { id: 'red', name: 'Gully red', price: 0, look: { shirt: '#cf3527', stripe: '#fbf5e6', shorts: '#2b3a67' } },
  { id: 'sky', name: 'Himal blue', price: 80, look: { shirt: '#3b8fd1', stripe: '#fbf5e6', shorts: '#26324f' } },
  { id: 'crimson', name: 'Crimson and blue', price: 120, look: { shirt: '#b3123c', stripe: '#1f3f94', shorts: '#1f3f94' } },
  { id: 'marigold', name: 'Marigold', price: 160, look: { shirt: '#f59a1b', stripe: '#cf3527', shorts: '#4f8a3c' } },
  { id: 'dhaka', name: 'Dhaka', price: 240, look: { shirt: '#d98873', stripe: '#26201b', shorts: '#26201b' } },
  { id: 'yeti', name: 'Yeti', price: 320, look: { shirt: '#eef3f5', stripe: '#8fb7cc', shorts: '#8fb7cc' } },
];

export const BADGE_REWARD = 50;
export const BADGES = [
  { id: 'roof', name: 'On the roof', note: 'Hit your first six', done: (s) => s.stats.sixes >= 1 },
  { id: 'tank', name: 'Water shortage', note: 'Hit 3 water tanks', done: (s) => s.stats.tanks >= 3 },
  { id: 'scooter', name: 'Beep beep', note: 'Hit the scooter', done: (s) => s.stats.scooters >= 1 },
  { id: 'aunty', name: 'Aunty knows you', note: 'Break 10 windows', done: (s) => s.stats.windows >= 10 },
  { id: 'fifty', name: 'Half century', note: 'Score 50 in Endless', done: (s) => s.best >= 50 },
  { id: 'hundred', name: 'Century', note: 'Score 100 in Endless', done: (s) => s.best >= 100 },
  { id: 'streak', name: 'Unstoppable', note: '6 boundaries in a row', done: (s) => s.stats.streak >= 6 },
  { id: 'sixes', name: 'Roof repair', note: 'Hit 100 sixes', done: (s) => s.stats.sixes >= 100 },
  { id: 'half', name: 'Gully regular', note: 'Win 6 matches', done: (s) => Object.keys(s.stars).length >= 6 },
  { id: 'champion', name: 'Gully champion', note: 'Win all 12 matches', done: (s) => Object.keys(s.stars).length >= LEVELS.length },
];

export const fresh = () => ({
  v: 2, coins: 0, best: 0, muted: false, bat: 'gully', shirt: 'red', owned: ['gully', 'red'], stars: {}, badges: [],
  daily: { day: 0, best: 0 },
  stats: { games: 0, balls: 0, runs: 0, sixes: 0, fours: 0, tanks: 0, scooters: 0, windows: 0, perfects: 0, streak: 0, longest: 0 },
});

/** Fills in anything missing or damaged in a saved game. */
export function restore(saved) {
  const base = fresh();
  if (!saved || saved.v !== base.v) return { ...base, muted: Boolean(saved?.muted) };
  const s = { ...base, ...saved, stats: { ...base.stats, ...saved.stats }, daily: { ...base.daily, ...saved.daily } };
  s.owned = [...new Set([...base.owned, ...(Array.isArray(saved.owned) ? saved.owned : [])])];
  if (!s.owned.includes(s.bat)) s.bat = base.bat;
  if (!s.owned.includes(s.shirt)) s.shirt = base.shirt;
  return s;
}

export const batOf = (s) => BATS.find((b) => b.id === s.bat) ?? BATS[0];
export const shirtOf = (s) => SHIRTS.find((b) => b.id === s.shirt) ?? SHIRTS[0];
export const unlocked = (s, index) => index === 0 || Boolean(s.stars[index - 1]);
export const starTotal = (s) => Object.values(s.stars).reduce((a, b) => a + b, 0);

/** Same number for everyone on the same calendar day. */
export const dayNumber = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

/** What a mode means for the rules of the match. */
export function rulesFor(mode, s) {
  const { perks } = batOf(s);
  if (mode.id === 'chase') {
    const { target, balls, level, glass, mix } = LEVELS[mode.level];
    return { target, balls, level, glass, mix, perks };
  }
  if (mode.id === 'daily') return { balls: 18, level: 0.35, perks: {} }; // no perks, so scores compare
  if (mode.id === 'nets') return { wickets: Infinity, perks };
  return { perks };
}

export function buy(s, id) {
  const item = [...BATS, ...SHIRTS].find((k) => k.id === id);
  if (!item || s.owned.includes(id) || s.coins < item.price) return false;
  s.coins -= item.price;
  s.owned.push(id);
  wear(s, id);
  return true;
}

export function wear(s, id) {
  if (!s.owned.includes(id)) return;
  if (BATS.some((b) => b.id === id)) s.bat = id;
  else s.shirt = id;
}

/** Books a finished match. Changes `s` and returns what to show on the score card. */
export function record(s, mode, match, day = dayNumber()) {
  const h = match.history;
  const count = (test) => h.filter(test).length;
  const st = s.stats;
  const nets = mode.id === 'nets';
  const result = { earned: 0, isBest: false, stars: 0, badges: [] };
  if (nets) return result; // practice is practice

  st.games += 1;
  st.balls += match.balls;
  st.runs += match.score;
  st.sixes += count((o) => o.type === 'six');
  st.fours += count((o) => o.type === 'four');
  st.tanks += count((o) => o.type === 'tank');
  st.scooters += count((o) => o.type === 'scooter');
  st.windows += count((o) => o.how === 'window');
  st.perfects += count((o) => o.band === 'perfect');
  st.longest = Math.max(st.longest, ...h.filter((o) => o.type === 'six').map((o) => o.carry), 0);
  let row = 0;
  for (const o of h) {
    row = ['six', 'four', 'tank', 'scooter'].includes(o.type) ? row + 1 : 0;
    st.streak = Math.max(st.streak, row);
  }

  let earned = Math.round(match.score / 2);
  if (mode.id === 'chase') {
    result.stars = starsFor(match);
    const before = s.stars[mode.level] ?? 0;
    earned += Math.max(0, result.stars - before) * (15 + mode.level * 5); // new stars pay once
    if (result.stars > before) s.stars[mode.level] = result.stars;
  } else if (mode.id === 'daily') {
    if (s.daily.day !== day) s.daily = { day, best: 0 };
    result.isBest = match.score > s.daily.best;
    s.daily.best = Math.max(s.daily.best, match.score);
  } else {
    result.isBest = match.score > s.best;
    s.best = Math.max(s.best, match.score);
  }
  earned = Math.round(earned * (batOf(s).perks.coins ?? 1));

  result.badges = BADGES.filter((b) => !s.badges.includes(b.id) && b.done(s));
  s.badges.push(...result.badges.map((b) => b.id));
  result.earned = earned + result.badges.length * BADGE_REWARD;
  s.coins += result.earned;
  return result;
}
