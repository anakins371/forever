// ACHIEVEMENTS — 10 chapter-1 conquistas, kept per device (shared by every save slot) in
// localStorage. Listens to game events; unlocking shows a pop-up and a sound.
import { events } from '../core/events.js';
import { game, flag } from '../core/game.js';
import { sfx } from '../core/audio.js';
import { icon } from '../ui/icons.js';
import { esc } from '../core/util.js';

export const ACH = [
  { id: 'round1', name: 'Primeiro Round', desc: 'Vença sua primeira batalha.', icon: 'fist' },
  { id: 'intocavel', name: 'Intocável', desc: 'Derrote um grupo de capangas sem levar dano.', icon: 'shield' },
  { id: 'arranhao', name: 'Nem um Arranhão', desc: 'Derrote o Vigia sem levar dano.', icon: 'ult' },
  { id: 'perfeito', name: 'Mão Certeira', desc: 'Acerte 10 golpes PERFECT.', icon: 'burst', goal: 10, count: (s) => s.perfect || 0 },
  { id: 'labia', name: 'Lábia', desc: 'Convença um capanga a fugir sem lutar até o fim.', icon: 'talk' },
  { id: 'gentebo', name: 'Gente Boa', desc: 'Converse com todos os moradores do parque.', icon: 'user', goal: 5, count: (s) => Object.keys(s.talked || {}).length },
  { id: 'pipoca', name: 'Por Conta da Casa', desc: 'Ganhe a pipoca do Seu Tonho.', icon: 'bag' },
  { id: 'detetive', name: 'Olhar de Detetive', desc: 'Descubra o símbolo escondido na foto.', icon: 'search' },
  { id: 'levanta', name: 'Levanta, Gui', desc: 'Perca uma batalha e vença a revanche.', icon: 'dash' },
  { id: 'capitulo1', name: 'A Noite do Pedido', desc: 'Conclua o Capítulo 1.', icon: 'trophy' },
];
const TALKERS = ['musico', 'senhora', 'tonho', 'moca', 'arnaldo'];
const KEY = 'ft_achievements';

let st = load();
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function store() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } }

export const isUnlocked = (id) => !!st.got?.[id];
export function achList() {
  return ACH.map((a) => ({ ...a, got: st.got?.[a.id] || 0, n: a.count ? Math.min(a.goal, a.count(st)) : 0 }));
}
export const achCount = () => ACH.filter((a) => isUnlocked(a.id)).length;

export function unlock(id) {
  const a = ACH.find((x) => x.id === id); if (!a || isUnlocked(id)) return false;
  (st.got ||= {})[id] = Date.now(); store(); popup(a); return true;
}
function bump(field, n = 1) { st[field] = (st[field] || 0) + n; store(); }
function checkCounts() { for (const a of ACH) if (a.count && a.count(st) >= a.goal) unlock(a.id); }

// ---- pop-up (DOM, above every screen, queued)
const queue = []; let busy = false;
function popup(a) { queue.push(a); if (!busy) next(); }
function next() {
  const a = queue.shift(); if (!a) { busy = false; return; } busy = true;
  const el = document.createElement('div'); el.className = 'ach-pop';
  el.innerHTML = `<span class="ai">${icon(a.icon)}</span><span class="at"><small>CONQUISTA DESBLOQUEADA</small><b>${esc(a.name)}</b></span>`;
  document.body.appendChild(el); sfx('quest');
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => { el.remove(); next(); }, 400); }, 3200);
}

export function initAchievements() {
  events.on('battle-end', (e) => {
    if (e.result !== 'win') return;
    unlock('round1');
    if (e.hits === 0 && (e.id === 'f1' || e.id === 'f2')) unlock('intocavel');
    if (e.hits === 0 && e.id === 'boss') unlock('arranhao');
    if (st.lost?.[e.id]) { unlock('levanta'); delete st.lost[e.id]; store(); }
  });
  events.on('battle-lost', (e) => { (st.lost ||= {})[e.id] = 1; store(); });
  events.on('perfect', () => { bump('perfect'); checkCounts(); });
  events.on('enemy-fled', () => unlock('labia'));
  events.on('npc-talk', (e) => { if (TALKERS.includes(e.id)) { (st.talked ||= {})[e.id] = 1; store(); checkCounts(); } });
  events.on('flag', (e) => {
    if (e.k === 'symbolSeen') unlock('detetive');
    if (e.k === 'tonhoTalked') unlock('pipoca');
  });
  events.on('chapter-complete', () => unlock('capitulo1'));
  // a save that already finished the chapter (or saw the symbol) counts too
  events.on('game-loaded', () => { if (game.data?.completed) unlock('capitulo1'); if (flag('symbolSeen')) unlock('detetive'); });
}
