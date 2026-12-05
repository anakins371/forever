// Game state machine: one "base" state + a stack of overlay states.
// EXPLORATION and BATTLE are separate worlds: the map never runs while a battle is open and the
// battle never runs on the map. Overlays prevent conflicts (no dialogue during death, no menu in a cutscene).
import { events } from './events.js';

export const S = {
  TITLE: 'TITLE', EXPLORATION: 'EXPLORATION', BATTLE: 'BATTLE',
  DIALOGUE: 'DIALOGUE', CUTSCENE: 'CUTSCENE', DEAD: 'DEAD', VICTORY: 'VICTORY', MENU: 'MENU', PAUSED: 'PAUSED',
};
const BASE = new Set([S.TITLE, S.EXPLORATION, S.BATTLE]);
// Which overlays may be pushed on top of which current state.
const ALLOW = {
  DIALOGUE: (cur) => cur !== S.DEAD && cur !== S.MENU && cur !== S.PAUSED,
  CUTSCENE: (cur) => cur !== S.DEAD && cur !== S.PAUSED && cur !== S.MENU,
  MENU: (cur) => cur === S.EXPLORATION || cur === S.TITLE || cur === S.MENU,
  PAUSED: (cur) => cur !== S.PAUSED && cur !== S.TITLE && cur !== S.DEAD,
  DEAD: (cur) => cur === S.BATTLE,
  VICTORY: (cur) => cur === S.BATTLE,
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
  // The map simulates only in EXPLORATION (cutscenes and dialogue included), never under menus or a battle.
  get simulating() { return this.base === S.EXPLORATION && !this.stack.some((s) => s === S.MENU || s === S.PAUSED || s === S.DEAD || s === S.VICTORY); }
  // Exploration controls (joystick, INTERAGIR) only with nothing on top of the map.
  get playerControl() { return this.stack.length === 0 && this.base === S.EXPLORATION; }
  // The battle runs only when it is the current state (pauses under PAUSED/DEAD).
  get battling() { return this.base === S.BATTLE && this.stack.length === 0; }
}
