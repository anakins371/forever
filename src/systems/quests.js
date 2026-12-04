// QUEST SYSTEM — event-driven objective tracking, rewards, autosave on completion.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { QUESTS } from '../data/quests.js';
import { gainXP } from './progression.js';
import { addItem, addMoney, countItem } from './inventory.js';
import { unlockSkin } from './skins.js';
import { toast } from '../ui/toast.js';
import { sfx } from '../core/audio.js';
import { autosave } from '../core/save.js';
import { COLLECTIBLES } from '../data/clues.js';

export const qstate = (id) => game.data.quests[id];
export const isActive = (id) => qstate(id)?.state === 'active';
export const isDone = (id) => qstate(id)?.state === 'done';

export function startQuest(id, silent = false) {
  if (qstate(id)) return; const Q = QUESTS[id]; if (!Q) return;
  game.data.quests[id] = { state: 'active', step: 0, prog: {}, t: Date.now() };
  if (!silent) { sfx('quest'); toast(`${Q.type === 'main' ? 'MISSÃO PRINCIPAL' : Q.type === 'side' ? 'MISSÃO SECUNDÁRIA' : 'MISSÃO SECRETA'}: ${Q.title}`, Q.type === 'secret' ? 'blue' : 'gold', 3.4); }
  if (Q.type !== 'main') game.data.tracked = game.data.tracked || id;
  events.emit('quest', { id }); evaluate();
}

function objDone(o, st, i) {
  const d = game.data;
  switch (o.type) {
    case 'flag': return o.flags ? o.flags.every((f) => d.flags[f]) : !!d.flags[o.flag];
    case 'clue': { const n = o.list.filter((c) => d.clues[c]).length; return n >= (o.any || o.list.length); }
    case 'deduce': return !!d.deductions[o.id];
    case 'boss': return !!d.bosses[o.id];
    case 'reach': return !!d.regions[o.region]?.visited && (d.flags['reach_' + o.region] || game.region?.id === o.region);
    case 'item': return countItem(o.item) >= o.count || !!st.prog['i' + i];
    case 'parry': return (st.prog.parry || 0) >= o.count;
    case 'col': return Object.keys(d.collectibles).filter((k) => COLLECTIBLES[k]?.group === o.group).length >= o.count;
    case 'cleared': return !!d.cleared[o.enc];
    case 'talk': return !!d.flags['talk_' + o.npc];
  }
  return false;
}
export function objProgress(o, st) {
  const d = game.data;
  if (o.type === 'flag' && o.flags) return `${o.flags.filter((f) => d.flags[f]).length}/${o.flags.length}`;
  if (o.type === 'clue' && (o.any || o.list.length) > 1) return `${Math.min(o.any || o.list.length, o.list.filter((c) => d.clues[c]).length)}/${o.any || o.list.length}`;
  if (o.type === 'item') return `${Math.min(o.count, countItem(o.item))}/${o.count}`;
  if (o.type === 'parry') return `${Math.min(o.count, st.prog.parry || 0)}/${o.count}`;
  if (o.type === 'col') return `${Math.min(o.count, Object.keys(d.collectibles).filter((k) => COLLECTIBLES[k]?.group === o.group).length)}/${o.count}`;
  return '';
}

let evaluating = false;
export function evaluate() {
  if (evaluating || !game.data) return; evaluating = true;
  try {
    for (const id in game.data.quests) {
      const st = game.data.quests[id]; if (st.state !== 'active') continue; const Q = QUESTS[id];
      let changed = true;
      while (changed && st.state === 'active') {
        changed = false; const o = Q.objectives[st.step];
        if (!o) { complete(id); break; }
        if (objDone(o, st, st.step)) { if (o.type === 'item') st.prog['i' + st.step] = true; st.step++; changed = true; events.emit('objective', { id, step: st.step }); if (Q.objectives[st.step]) { if (Q.type === 'main') toast('✔ ' + o.text, 'green', 2.2); } }
      }
    }
  } finally { evaluating = false; }
  events.emit('quests-updated');
}

export function complete(id) {
  const st = game.data.quests[id]; const Q = QUESTS[id]; if (!st || st.state === 'done') return;
  st.state = 'done'; const R = Q.rewards || {};
  sfx('quest'); toast(`MISSÃO CONCLUÍDA: ${Q.title}`, 'gold', 3.5);
  if (R.money) addMoney(R.money);
  if (R.items) R.items.forEach((i) => addItem(i, 1, { lvl: game.data.player.level }));
  if (R.skin) unlockSkin(R.skin);
  if (R.skillPoints) { game.data.player.skillPoints += R.skillPoints; toast(`+${R.skillPoints} ponto de habilidade`, 'blue'); }
  if (R.xp) gainXP(R.xp, 'quest');
  if (game.data.tracked === id) game.data.tracked = null;
  events.emit('quest-done', { id });
  autosave('quest', true);
}

export function currentObjectives() {
  const out = [];
  for (const id in game.data.quests) {
    const st = game.data.quests[id]; if (st.state !== 'active') continue; const Q = QUESTS[id];
    if (Q.type !== 'main' && game.data.tracked !== id) continue;
    const o = Q.objectives[st.step]; if (!o) continue;
    out.push({ id, main: Q.type === 'main', title: Q.title, text: o.text.replace(/\s*\(0\/\d+\)/, ''), prog: objProgress(o, st), hint: o.hint });
  }
  return out.sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0));
}

// ---- event wiring ----
export function initQuests() {
  for (const ev of ['flag', 'clue', 'deduce', 'boss-done', 'item', 'region-loaded', 'collect', 'encounter-cleared']) events.on(ev, () => setTimeout(evaluate, 0));
  events.on('parry', () => { for (const id in game.data?.quests || {}) { const st = game.data.quests[id]; if (st.state === 'active') { const o = QUESTS[id].objectives[st.step]; if (o && o.type === 'parry') { st.prog.parry = (st.prog.parry || 0) + 1; evaluate(); } } } });
  events.on('region-loaded', ({ id }) => { if (game.data) game.data.flags['reach_' + id] = true; });
}
