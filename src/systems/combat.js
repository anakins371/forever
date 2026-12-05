// COMBAT — lane hit tests for the side view, damage + feedback (hitstop, shake, sparks, numbers,
// vibration), difficulty scaling, attack tokens (limits how many enemies swing at once), auto target.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { camera } from '../core/camera.js';
import { sfx } from '../core/audio.js';
import { fx } from '../world/fx.js';
import { input } from '../core/input.js';
import { chance } from '../core/util.js';

export const DIFF = {
  FACIL: { label: 'FÁCIL', dmg: 0.6, hp: 0.8, tokens: 1, aggro: 0.8 },
  NORMAL: { label: 'NORMAL', dmg: 1, hp: 1, tokens: 2, aggro: 1 },
  DIFICIL: { label: 'DIFÍCIL', dmg: 1.4, hp: 1.3, tokens: 3, aggro: 1.25 },
};
export const diff = () => DIFF[game.settings?.difficulty] || DIFF.NORMAL;
export const enemies = () => (game.stage ? game.stage.entities.filter((e) => e.isEnemy && !e.dead && !e.remove) : []);
export const activeEnemies = () => enemies().filter((e) => e.aggro);

// Hit everything in front of `att` within reach. o: { reach, depth, back, dmg, kb, knock, once:Set, heavy }
export function strike(att, targets, o) {
  const hits = [];
  for (const t of targets) {
    if (!t || t.dead || t.inv > 0 || t === att || (o.once && o.once.has(t))) continue;
    const dx = (t.x - att.x) * att.facing, dy = Math.abs(t.y - att.y);
    if (dx < -(o.back ?? 6) || dx > o.reach + (t.r || 6) || dy > (o.depth ?? 11) || t.z > 30) continue;
    o.once?.add(t); hits.push(t);
    hitTarget(t, att, o);
  }
  return hits;
}

export function hitTarget(t, att, o) {
  let dmg = o.dmg, crit = false;
  if (att.isPlayer) { if (chance(0.1)) { dmg *= 1.5; crit = true; } }
  else dmg *= diff().dmg;
  dmg = Math.max(1, Math.round(dmg * (0.92 + Math.random() * 0.16)));
  const dir = Math.sign(t.x - att.x) || att.facing;
  const blocked = t.takeHit ? t.takeHit(dmg, { dir, kb: o.kb || 40, knock: !!o.knock, heavy: !!o.heavy, from: att }) : false;
  const hx = (t.x + att.x) / 2 + dir * 4, hy = t.y - 26;
  if (blocked === 'armor') { fx.spark(hx, hy + 18, '#ffd27a', 4); }
  fx.spark(hx, hy + 18, att.isPlayer ? (crit ? '#ffe680' : '#ffffff') : '#ff6a6a', o.heavy || crit ? 9 : 5);
  fx.num(t.x, t.y - (t.h || 52) - 4, dmg, att.isPlayer ? (crit ? '#ffe680' : '#ffffff') : '#ff5a64', crit || o.heavy);
  const big = o.knock || o.heavy || crit;
  game.hitstop = Math.max(game.hitstop, big ? 0.085 : 0.045);
  camera.shake(big ? 3 : 1.4, big ? 0.2 : 0.1);
  sfx(crit ? 'crit' : big ? 'hitHeavy' : 'hit');
  if (att.isPlayer) { input.vibrate(big ? 22 : 10); att.onLandHit?.(t, dmg); }
  else if (t.isPlayer) { input.vibrate(38); fx.flash('#a01020', 0.18); }
  events.emit('hit', { t, att, dmg });
}

// ---- attack tokens ----
const tokens = new Set();
export function requestToken(e) {
  for (const t of [...tokens]) if (t.dead || t.remove || !t.aggro) tokens.delete(t);
  if (tokens.has(e)) return true;
  if (tokens.size < diff().tokens + (e.boss ? 1 : 0)) { tokens.add(e); return true; }
  return false;
}
export const releaseToken = (e) => tokens.delete(e);
export const clearTokens = () => tokens.clear();

// nearest enemy the player could reasonably mean to hit
export function autoTarget(p, range = 70) {
  let best = null, bd = 1e9;
  for (const e of enemies()) {
    if (!e.aggro && !e.boss) continue;
    const dx = Math.abs(e.x - p.x), dy = Math.abs(e.y - p.y); if (dx > range || dy > 26) continue;
    const d = dx + dy * 2 + (Math.sign(e.x - p.x) !== p.facing ? 14 : 0);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
