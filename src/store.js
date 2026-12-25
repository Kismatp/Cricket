// Saved on this device only. Private browsing can refuse storage, so every call is guarded.
import { restore } from './game/progress.js';

const KEY = 'gully-cricket';

export function load() {
  try {
    return restore(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return restore(null);
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch { /* the game still works, it just will not remember */ }
}
