// INVESTIGATION SYSTEM — clue discovery, deduction board logic, collectibles & collections.
import { game, setFlag } from '../core/game.js';
import { events } from '../core/events.js';
import { CLUES, DEDUCTIONS, COLLECTIBLES, COLLECTION_REWARDS } from '../data/clues.js';
import { gainXP } from './progression.js';
import { addItem } from './inventory.js';
import { unlockSkin } from './skins.js';
import { toast } from '../ui/toast.js';
import { sfx } from '../core/audio.js';
import { autosave } from '../core/save.js';

export function discoverClue(id, silent = false) {
  const d = game.data; if (d.clues[id] || !CLUES[id]) return false;
  d.clues[id] = { t: Date.now(), isNew: true }; d.stats.clues++;
  if (!silent) { sfx('clue'); toast(`🔍 NOVA PISTA: ${CLUES[id].name}`, 'blue', 3); }
  gainXP(40 + CLUES[id].ch * 35, 'clue');
  events.emit('clue', { id }); return true;
}
export const hasClue = (id) => !!game.data.clues[id];

// Try a set of clue ids on the board. Order doesn't matter. Returns {ok, ded} or {ok:false, near}
export function tryDeduction(ids) {
  const set = new Set(ids); const d = game.data;
  for (const k in DEDUCTIONS) {
    const D = DEDUCTIONS[k]; if (d.deductions[k]) continue;
    const variants = [D.clues, ...(D.alt || [])];
    for (const v of variants) if (v.length === set.size && v.every((c) => set.has(c))) { applyDeduction(k); return { ok: true, id: k, D }; }
  }
  d.wrongDeductions = (d.wrongDeductions || 0) + 1;
  // partial match feedback
  let best = 0; for (const k in DEDUCTIONS) { if (d.deductions[k]) continue; const n = DEDUCTIONS[k].clues.filter((c) => set.has(c)).length; best = Math.max(best, n); }
  sfx('denied'); return { ok: false, near: best >= 2 };
}
function applyDeduction(k) {
  const D = DEDUCTIONS[k]; game.data.deductions[k] = { t: Date.now() };
  sfx('levelup'); toast(`💡 CONCLUSÃO: ${D.title}`, 'gold', 3.5);
  if (D.flag) setFlag(D.flag);
  if (D.region) { game.data.regions[D.region] ||= { unlocked: true, visited: false }; game.data.regions[D.region].unlocked = true; toast(`🗺 Nova região desbloqueada no MAPA`, 'blue', 3.5); }
  gainXP(D.xp || 200, 'deduction');
  events.emit('deduce', { id: k }); autosave('deduction', true);
}
// hint: after several wrong attempts, point to one needed clue
export function deductionHint() {
  const d = game.data;
  const pending = Object.entries(DEDUCTIONS).filter(([k, D]) => !d.deductions[k] && !D.optional && D.clues.every((c) => d.clues[c]));
  if (!pending.length) { const need = Object.entries(DEDUCTIONS).find(([k, D]) => !d.deductions[k] && !D.optional && D.ch <= d.chapter); if (need) return 'Ainda faltam pistas para a próxima conclusão. Continue explorando.'; return null; }
  const [, D] = pending[0]; return `Tente começar por: "${CLUES[D.clues[0]].name}" e "${CLUES[D.clues[1]].name}".`;
}

export function collect(id) {
  const d = game.data; if (d.collectibles[id]) return; const C = COLLECTIBLES[id]; if (!C) return;
  d.collectibles[id] = Date.now(); sfx(C.group === 'memoria' ? 'memory' : 'pickup');
  gainXP(C.group === 'simbolo' ? 120 : 80, 'explore');
  if (C.group === 'simbolo' && !d.quests.sec_simbolos) import('./quests.js').then((m) => m.startQuest('sec_simbolos'));
  events.emit('collect', { id, C });
  // collection completion
  const G = COLLECTION_REWARDS[C.group]; const have = Object.keys(d.collectibles).filter((k) => COLLECTIBLES[k]?.group === C.group).length;
  if (G && have >= G.total && !d.flags[G.flag]) {
    setFlag(G.flag); toast(`🏆 COLEÇÃO COMPLETA: ${G.name}`, 'gold', 4);
    if (G.item) addItem(G.item, 1, { lvl: d.player.level }); if (G.skin) unlockSkin(G.skin);
  }
  autosave('collect');
}
export function collectionCount(group) { return Object.keys(game.data.collectibles).filter((k) => COLLECTIBLES[k]?.group === group).length; }
