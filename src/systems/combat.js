// COMBAT SYSTEM — damage math, crits, guard/parry outcomes, hitstop, smart targeting, attack tokens.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { stats, defReduction } from './progression.js';
import { fx } from '../world/fx.js';
import { camera } from '../core/camera.js';
import { sfx } from '../core/audio.js';
import { angle, angDiff, dist, rand } from '../core/util.js';
import { input } from '../core/input.js';

export const DIFF = {
  NORMAL: { name: 'NORMAL', dmg: 1, aggr: 1, tele: 1, tokens: 2, hp: 1, dodge: 0.04, regen: 1, bossExtra: false, desc: 'Experiência equilibrada.' },
  DIFICIL: { name: 'DIFÍCIL', dmg: 1.35, aggr: 1.3, tele: 0.85, tokens: 3, hp: 1.12, dodge: 0.14, regen: 0.8, bossExtra: false, desc: 'IA mais agressiva, grupos coordenados e menos recursos.' },
  PESADELO: { name: 'PESADELO', dmg: 1.75, aggr: 1.6, tele: 0.72, tokens: 4, hp: 1.25, dodge: 0.24, regen: 0.6, bossExtra: true, desc: 'Combate extremamente exigente. Chefes ganham novos padrões.' },
};
export const diff = () => DIFF[game.data?.difficulty || 'NORMAL'] || DIFF.NORMAL;

// ---------- player -> enemy ----------
export function hitEnemy(e, mult, opts = {}) {
  if (!e || e.dead || e.invuln) return null;
  const s = stats(); const P = game.player;
  let dmg = s.atk * s.dmgMul * mult * (1 + (P.buffs.dmg?.v || 0)) * (P.oath > 0 ? 1.5 : 1);
  let crit = !opts.noCrit && (opts.forceCrit || P.nextCrit || Math.random() < s.crit);
  if (crit) { dmg *= s.critDmg; P.nextCrit = false; }
  dmg *= 1 - defReduction(e.def);
  // defensive enemies: frontal guard unless heavy/guard-break or attacked from behind
  let blocked = false;
  if (e.guarding && !opts.guardBreak) { const facing = e.facingAngle(); const from = angle(e.x, e.y, P.x, P.y); if (Math.abs(angDiff(facing, from)) < 1.2) { dmg *= 0.12; blocked = true; } }
  if (e.guarding && opts.guardBreak) { e.breakGuard(); fx.text(e.x, e.y - 30, 'GUARDA QUEBRADA', '#ffd060'); }
  dmg *= e.vulnMul || 1;
  dmg = Math.max(1, Math.round(dmg * rand(0.93, 1.07)));
  e.takeDamage(dmg, { ...opts, crit, blocked, from: P });
  // feedback
  const hx = e.x, hy = e.y - 12;
  if (blocked) { fx.num(hx, hy - 6, 'BLOQ', '#9aa3b8'); fx.spark(hx, hy, '#cfd6e6', 6); sfx('block'); }
  else {
    fx.num(hx, hy - 6, dmg, crit ? '#ffd060' : '#ffffff', crit); fx.spark(hx, hy, crit ? '#ffd060' : '#ffe8d0', crit ? 10 : 6);
    sfx(crit ? 'crit' : opts.heavy ? 'hitHeavy' : 'hit');
    game.hitstop = Math.max(game.hitstop, opts.heavy || crit ? 0.07 : 0.035);
    if (opts.heavy || crit) camera.shake(opts.heavy ? 2.5 : 1.5, 0.12);
    input.vibrate(opts.heavy ? 22 : 10);
  }
  P.ult = Math.min(100, P.ult + (blocked ? 1 : 2.2 + (opts.heavy ? 2 : 0)) * (P.ultimateId() ? 1 : 0));
  if (s.lifesteal && !blocked) P.heal(dmg * s.lifesteal, true);
  if (P.oath > 0) P.heal(dmg * 0.06, true);
  game.data.stats.damage += dmg;
  P.comboCount++; P.comboT = 2;
  events.emit('hit', { e, dmg, crit });
  return { dmg, crit, blocked };
}

// ---------- enemy -> player ----------
export function hitPlayer(src, mult, opts = {}) {
  const P = game.player; if (!P || P.dead) return 'none';
  const raw = src.atk * mult * diff().dmg;
  return P.receiveHit(raw, src, opts);
}

// ---------- targeting ----------
export function enemiesNear(x, y, r) { const out = []; const ents = game.region?.entities || []; for (const e of ents) if (e.kind === 'enemy' && !e.dead && !e.hidden && dist(x, y, e.x, e.y) <= r) out.push(e); return out; }
export function selectTarget(P, range = 110, exclude = null) {
  if (P.lockTarget && !P.lockTarget.dead && dist(P.x, P.y, P.lockTarget.x, P.lockTarget.y) < 220) return P.lockTarget;
  let best = null, bestScore = Infinity; const fa = P.facingAngle();
  for (const e of enemiesNear(P.x, P.y, range)) {
    if (e === exclude) continue;
    const d = dist(P.x, P.y, e.x, e.y); const ad = Math.abs(angDiff(fa, angle(P.x, P.y, e.x, e.y)));
    let score = d * (1 + ad / Math.PI) ;
    if (e.state === 'windup' || e.state === 'attack') score -= 25; // threats first
    if (e.ai === 'support') score -= 18;
    if (e.isBoss) score -= 10;
    if (e.hp / e.maxHp < 0.3) score -= 8;
    if (score < bestScore) { bestScore = score; best = e; }
  }
  return best;
}

// ---------- attack tokens (limits simultaneous attackers => fair, readable fights) ----------
const tokens = new Set();
export function requestToken(e) { for (const t of tokens) if (t.dead || t.remove || t.state === 'idle') tokens.delete(t); if (tokens.has(e)) return true; if (tokens.size < diff().tokens + (e.isBoss ? 1 : 0)) { tokens.add(e); return true; } return false; }
export function releaseToken(e) { tokens.delete(e); }
export function clearTokens() { tokens.clear(); }
