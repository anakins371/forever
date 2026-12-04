// Game state machine: one "base" gameplay state + a stack of overlay states.
// Prevents conflicts (e.g. no dialogue during death, no menu during cutscene).
import { events } from './events.js';

export const S = {
  TITLE: 'TITLE', EXPLORATION: 'EXPLORATION', COMBAT: 'COMBAT', BOSS: 'BOSS',
  DIALOGUE: 'DIALOGUE', CUTSCENE: 'CUTSCENE', DEAD: 'DEAD', VICTORY: 'VICTORY', MENU: 'MENU', PAUSED: 'PAUSED',
};
const BASE = new Set([S.TITLE, S.EXPLORATION, S.COMBAT, S.BOSS]);
// Which overlays may be pushed on top of which current state.
const ALLOW = {
  DIALOGUE: (cur) => cur !== S.DEAD && cur !== S.MENU && cur !== S.PAUSED,
  CUTSCENE: (cur) => cur !== S.DEAD && cur !== S.PAUSED && cur !== S.MENU,
  MENU: (cur) => cur === S.EXPLORATION || cur === S.COMBAT || cur === S.BOSS || cur === S.TITLE || cur === S.MENU,
  PAUSED: (cur) => cur !== S.PAUSED && cur !== S.TITLE,
  DEAD: (cur) => cur === S.COMBAT || cur === S.BOSS || cur === S.EXPLORATION,
  VICTORY: (cur) => cur === S.BOSS || cur === S.COMBAT || cur === S.EXPLORATION || cur === S.CUTSCENE,
};

export class StateMachine {
  constructor() { this.base = S.TITLE; this.stack = []; }
  get current() { return this.stack.length ? this.stack[this.stack.length - 1] : this.base; }
  is(...names) { return names.includes(this.current); }
  has(name) { return this.base === name || this.stack.includes(name); }
  setBase(name) {
    if (!BASE.has(name)) throw new Error('not a base state ' + name);
    if (this.base === name) return;
    const prev = this.base; this.base = name; events.emit('state', { prev, cur: this.current, base: name });
  }
  push(name) {
    const cur = this.current;
    if (ALLOW[name] && !ALLOW[name](cur)) { console.warn('[state] blocked', name, 'over', cur); return false; }
    this.stack.push(name); events.emit('state', { prev: cur, cur: name, base: this.base }); return true;
  }
  pop(name) {
    const i = name ? this.stack.lastIndexOf(name) : this.stack.length - 1;
    if (i < 0) return false;
    const prev = this.current; this.stack.splice(i, 1); events.emit('state', { prev, cur: this.current, base: this.base }); return true;
  }
  clear(base = S.TITLE) { this.stack = []; this.base = base; events.emit('state', { prev: null, cur: base, base }); }
  // Simulation runs only in gameplay base states without blocking overlays.
  get simulating() { return !this.stack.some((s) => s === S.MENU || s === S.PAUSED || s === S.DEAD || s === S.VICTORY) && this.base !== S.TITLE; }
  get playerControl() { return this.stack.length === 0 && (this.base === S.EXPLORATION || this.base === S.COMBAT || this.base === S.BOSS); }
}
