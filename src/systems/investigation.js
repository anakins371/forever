// INVESTIGATION — clue files that fill in as the story reveals more.
import { game, flag } from '../core/game.js';
import { events } from '../core/events.js';
import { CLUES } from '../data/clues.js';
import { addXP } from './progression.js';
import { sfx } from '../core/audio.js';

export const unlocked = () => !!game.data?.flags.investigation;
export const hasClue = (id) => !!game.data?.clues[id];
export function addClue(id) {
  if (!game.data || hasClue(id)) return; const c = CLUES[id]; if (!c) return;
  game.data.clues[id] = { found: Date.now(), seen: false }; sfx('clue');
  events.emit('clue', { id }); if (c.xp) addXP(c.xp, 'clue');
}
export function fieldVisible(f) { return !f.need || flag(f.need); }
export function clueList() { return Object.keys(CLUES).filter(hasClue).map((id) => ({ id, ...CLUES[id], state: game.data.clues[id] })); }
