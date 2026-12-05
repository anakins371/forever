// MISSIONS — start, advance steps (with counters), complete with rewards. HUD tracks one mission.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { QUESTS } from '../data/quests.js';
import { addXP, addMoney } from './progression.js';
import { sfx } from '../core/audio.js';

export const qstate = (id) => game.data?.quests[id];
export const isActive = (id) => qstate(id)?.state === 'active';
export const isDone = (id) => qstate(id)?.state === 'done';
export const stepDone = (id, step) => !!qstate(id)?.steps[step];

export function startQuest(id) {
  if (!game.data || qstate(id)) return;
  game.data.quests[id] = { state: 'active', steps: {}, count: {} }; game.data.tracked = id;
  sfx('quest'); events.emit('quest', { id, kind: 'start' });
}
export function currentStep(id) { const q = QUESTS[id], s = qstate(id); if (!q || !s || s.state !== 'active') return null; return q.steps.find((st) => !s.steps[st.id]) || null; }
export function objectiveText(id = game.data?.tracked) {
  const st = currentStep(id); if (!st) return null; const n = qstate(id).count[st.id] || 0;
  return st.count ? `${st.text} (${n}/${st.count})` : st.text;
}
// Advance a counted step (or finish a plain one). Steps can only finish in order.
export function progress(id, stepId, n = 1) {
  const s = qstate(id); if (!s || s.state !== 'active') return false;
  const st = currentStep(id); if (!st || st.id !== stepId) return false;
  if (st.count) { s.count[stepId] = (s.count[stepId] || 0) + n; if (s.count[stepId] < st.count) { events.emit('quest', { id, kind: 'progress' }); return true; } }
  s.steps[stepId] = true; sfx('click');
  events.emit('quest', { id, kind: 'step', step: stepId });
  if (!currentStep(id)) completeQuest(id);
  return true;
}
export function completeQuest(id) {
  const s = qstate(id); if (!s || s.state === 'done') return; const q = QUESTS[id];
  for (const st of q.steps) s.steps[st.id] = true;
  s.state = 'done'; if (game.data.tracked === id) game.data.tracked = null;
  events.emit('quest', { id, kind: 'done', reward: q.reward });
  if (q.reward?.xp) addXP(q.reward.xp, 'quest'); if (q.reward?.money) addMoney(q.reward.money);
}
