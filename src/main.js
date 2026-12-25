import '@fontsource/khand/devanagari-600.css';
import '@fontsource/khand/devanagari-700.css';
import '@fontsource/khand/latin-600.css';
import '@fontsource/mukta/devanagari-500.css';
import '@fontsource/mukta/latin-500.css';
import './style.css';
import { Sound } from './audio.js';
import { AIM, STEP } from './game/config.js';
import { Match } from './game/sim.js';
import { load, save } from './store.js';
import { HINTS, Ui, num } from './ui.js';
import { View } from './view/view.js';

const $ = (id) => document.getElementById(id);
const data = load();
const ui = new Ui();
const sound = new Sound();
let view;
let match;
let screen = 'home';
let acc = 0;
let last = 0;
let overAt = 0;
let slowFrames = 0;
let aim = 0; // kept from ball to ball
const held = { left: false, right: false };

const beginner = () => data.stats.games < 3;

function go(next) {
  screen = next;
  sound.music = next === 'home';
  ui.show(next);
}

function newMatch() {
  match = new Match();
  aim = 0;
  view.reset(screen === 'home');
  acc = 0;
  for (const e of match.drain()) view.on(e, match);
}

function home() {
  sound.suspend(false);
  ui.best(data.best);
  go('home');
  newMatch();
  frameMenu();
}

function start() {
  sound.suspend(false);
  sound.unlock();
  go('play');
  newMatch();
  ui.begin(match);
  ui.hint(beginner() ? HINTS[0] : '');
}

function pause(on) {
  if (on && screen === 'play') {
    go('paused');
    sound.suspend(true);
  } else if (!on && screen === 'paused') {
    sound.suspend(false);
    last = performance.now();
    go('play');
  }
}

function finish() {
  const isBest = match.score > data.best;
  data.best = Math.max(data.best, match.score);
  data.stats.games += 1;
  save(data);
  ui.finish(match, data.best, isBest);
  overAt = performance.now();
  go('over');
}

/** The mouse aims as it moves. A finger aims and hits in one tap. */
function point(e) {
  if (screen === 'play' && !match.swing) match.aim = aim = view.aimAt(e.clientX);
}

function tap(e) {
  if (screen !== 'play') return;
  sound.unlock();
  // Count from when the finger landed, not from when this frame happened to run.
  match.tap(Math.min(0.05, Math.max(0, acc + (e.timeStamp - last) / 1000)));
}

function handle(e) {
  view.on(e, match);
  sound.play(e);
  if (e.type === 'runup' && beginner()) ui.hint(HINTS[match.balls]);
  else if (e.type === 'outcome') ui.outcome(e.outcome, match);
  else if (e.type === 'over') finish();
}

/** The closing ring helps for the first balls, and for longer in the first games. */
function guide() {
  return Math.max(0, Math.min(1, ((beginner() ? 12 : 3) - match.balls) / 3));
}

function tick(dt) {
  if (screen === 'play') {
    const turn = held.right - held.left;
    if (turn) aim = Math.max(-AIM.max, Math.min(AIM.max, aim + turn * dt * 1.3));
    match.aim = aim;
    acc += dt;
    while (acc >= STEP) {
      match.step(STEP);
      acc -= STEP;
      for (const e of match.drain()) handle(e);
    }
  }
  if (screen !== 'paused') sound.update();
  view.update(screen === 'paused' ? 0 : dt, match, guide());
}

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  tick(dt);
  slowFrames = dt > 0.026 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
  if (slowFrames > 50) {
    view.slowDown();
    slowFrames = 0;
  }
}

/** Tells the view which part of the screen the menu covers. */
function frameMenu() {
  const r = $('home').firstElementChild.getBoundingClientRect();
  const beside = r.width < innerWidth * 0.75;
  view.setMenu(beside ? r.right * 0.8 : 0, beside ? 0 : innerHeight - r.top);
}

async function share() {
  const text = `गल्ली क्रिकेटमा मैले ${num(match.score)} रन बनाएँ! तिमी सक्छौ?`;
  const url = location.href.split(/[?#]/)[0];
  try {
    if (navigator.share) await navigator.share({ title: 'गल्ली क्रिकेट', text, url });
    else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      ui.shared('कपी भयो');
    }
  } catch (err) {
    if (err.name !== 'AbortError') ui.shared('पठाउन सकिएन');
  }
}

function toggleMute() {
  data.muted = !data.muted;
  save(data);
  sound.setMuted(data.muted);
  ui.muted(data.muted);
}

function listen() {
  $('stage').addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    point(e);
    tap(e);
  });
  $('stage').addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') point(e);
  });
  $('play').addEventListener('click', start);
  $('again').addEventListener('click', () => {
    if (performance.now() - overAt > 450) start(); // a late swing should not skip the score
  });
  $('resume').addEventListener('click', () => pause(false));
  $('quit').addEventListener('click', home);
  $('pause').addEventListener('click', () => pause(true));
  $('mute').addEventListener('click', toggleMute);
  $('share').addEventListener('click', share);
  const side = (code) => ({ ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' })[code];
  addEventListener('keyup', (e) => { if (side(e.code)) held[side(e.code)] = false; });
  addEventListener('blur', () => { held.left = held.right = false; });
  addEventListener('keydown', (e) => {
    if (side(e.code)) held[side(e.code)] = true;
    if (e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') pause(screen === 'play');
    else if (e.code === 'KeyM') toggleMute();
    else if (screen === 'play' && (e.code === 'Space' || e.code === 'Enter') && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      tap(e);
    }
  });
  addEventListener('resize', frameMenu);
  addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => document.hidden && pause(true));
}

async function boot() {
  // Shop signs are drawn with this font, so wait for it (but never for long).
  await Promise.race([
    document.fonts.load('700 66px Khand', 'मोमो'),
    new Promise((r) => setTimeout(r, 1500)),
  ]).catch(() => {});
  try {
    view = new View($('stage'));
  } catch (err) {
    console.error(err);
    document.querySelector('.line').textContent = 'यो खेल चलाउन WebGL चाहिन्छ। यो ब्राउजरमा त्यो बन्द छ।';
    $('play').hidden = true;
    return;
  }
  sound.setMuted(data.muted);
  ui.muted(data.muted);
  listen();
  home();
  last = performance.now();
  view.renderer.setAnimationLoop(frame);
  if (import.meta.env.DEV) {
    window.game = { view, sound, tick, start, home, data, get match() { return match; }, get screen() { return screen; }, stop: () => view.renderer.setAnimationLoop(null) };
  }
}

boot();
