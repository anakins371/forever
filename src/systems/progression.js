// XP SYSTEM + LEVEL SYSTEM + POWER LEVEL SYSTEM + ATTRIBUTES (all numbers have real effect).
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { SKILLS } from '../data/skills.js';
import { ITEMS, RARITY_MUL } from '../data/items.js';
import { itemStats, findItem } from './inventory.js';
import { clamp } from '../core/util.js';

export const MAX_LEVEL = 30;
export const ATTRS = {
  for: { name: 'FORÇA', icon: '✊', desc: '+2 de ataque por ponto.' },
  def: { name: 'DEFESA', icon: '🛡', desc: '+2 de defesa por ponto (reduz dano recebido).' },
  vit: { name: 'VITALIDADE', icon: '❤', desc: '+14 de HP máximo por ponto.' },
  agi: { name: 'AGILIDADE', icon: '👟', desc: '+1,2% velocidade, esquiva mais rápida e mais longa.' },
  ene: { name: 'ENERGIA', icon: '🔋', desc: '+6 de energia máxima e +0,3/s de regeneração.' },
  cri: { name: 'CRÍTICO', icon: '🎯', desc: '+1,2% de chance de crítico e +2% de dano crítico.' },
};

// Progressive curve: grows ~L^1.65 so later levels need real progression, not trash farming.
export const xpToNext = (L) => (L >= MAX_LEVEL ? Infinity : Math.round(45 + 26 * Math.pow(L, 1.65)));

export const rank = (id) => game.data?.player.skills[id] || 0;

let cache = null, cacheKey = '';
export function invalidateStats() { cacheKey = ''; }

export function stats() {
  const p = game.data.player; const key = JSON.stringify([p.level, p.attrs, p.equip, p.skills, game.data.inventory.length]);
  if (cache && key === cacheKey) return cache; cacheKey = key;
  const A = p.attrs; const L = p.level;
  const gear = { atk: 0, def: 0, hp: 0, en: 0, crit: 0, critDmg: 0, spd: 0 }; let wspeed = 1.1, wrange = 0, rarityPts = 0;
  for (const slot in p.equip) {
    const it = findItem(p.equip[slot]); if (!it) continue; const st = itemStats(it);
    for (const k in st) gear[k] = (gear[k] || 0) + st[k];
    if (slot === 'weapon') { wspeed = ITEMS[it.id].speed; wrange = ITEMS[it.id].range; }
    rarityPts += it.rarity * 6 + (it.plus || 0) * 3;
  }
  const s = {
    atk: 4 + A.for * 2 + L + gear.atk,
    def: A.def * 2 + Math.floor(L / 2) + gear.def,
    maxHp: Math.round(90 + A.vit * 14 + L * 6 + gear.hp),
    maxEn: Math.round(50 + A.ene * 6 + gear.en),
    enRegen: (4 + A.ene * 0.3) * (1 + rank('s_foco') * 0.15),
    speed: 78 * (1 + A.agi * 0.012 + gear.spd + rank('m_agil') * 0.05),
    crit: clamp(0.05 + A.cri * 0.012 + gear.crit + rank('c_critico') * 0.04, 0, 0.75),
    critDmg: 1.5 + A.cri * 0.02 + gear.critDmg + rank('c_critico') * 0.1,
    dodgeCd: 0.8 * (1 - Math.min(0.35, A.agi * 0.01)) * (1 - rank('m_folego') * 0.15),
    iframes: 0.3 + Math.min(0.15, A.agi * 0.004),
    atkSpeed: wspeed, range: wrange,
    dmgMul: 1 + rank('c_forca') * 0.08,
    dr: rank('d_pele') * 0.06,
    lifesteal: rank('d_determinacao') * 0.03,
    parryWin: 0.16 + rank('d_parry') * 0.04,
    counterMul: 1.6 + rank('d_parry') * 0.5,
    finisherMul: 1.8 + rank('c_combo') * 0.3,
    perfectDodge: rank('m_perfeita') > 0,
  };
  let skillPts = 0; for (const k in p.skills) skillPts += p.skills[k];
  s.power = Math.round(L * 10 + s.atk * 2.2 + s.def * 2 + s.maxHp * 0.15 + s.maxEn * 0.1 + s.crit * 200 + skillPts * 5 + rarityPts);
  game.data._power = s.power;
  cache = s; return s;
}
export const power = () => stats().power;

// Damage reduction curve from defense (diminishing returns)
export const defReduction = (def) => def / (def + 60);

// XP with anti-farm scaling based on level difference
export function xpScale(enemyLevel) { const d = game.data.player.level - enemyLevel; if (d <= 0) return Math.min(1.25, 1 + -d * 0.05); return Math.max(0.05, 1 - d * 0.22); }

export function gainXP(amount, source = '') {
  const p = game.data.player; if (p.level >= MAX_LEVEL) return 0;
  if (rank('s_detetive') && (source === 'clue' || source === 'explore' || source === 'deduction')) amount *= 1.3;
  amount = Math.max(1, Math.round(amount)); p.xp += amount;
  events.emit('xp', { amount, source });
  const ups = [];
  while (p.level < MAX_LEVEL && p.xp >= xpToNext(p.level)) {
    const before = { level: p.level, ...stats() };
    p.xp -= xpToNext(p.level); p.level++; p.attrPoints += 2; p.skillPoints += 1; invalidateStats();
    const after = stats(); ups.push({ from: before.level, to: p.level, before, after });
  }
  if (p.level >= MAX_LEVEL) p.xp = 0;
  if (ups.length) { const s = stats(); game.player?.heal(s.maxHp); game.player && (game.player.energy = s.maxEn); events.emit('levelup', { ups, xp: p.xp, need: xpToNext(p.level) }); }
  return amount;
}

export function spendAttr(k) { const p = game.data.player; if (p.attrPoints <= 0 || !p.attrs[k] && p.attrs[k] !== 0) return false; p.attrs[k]++; p.attrPoints--; invalidateStats(); events.emit('stats'); return true; }

export function canLearn(id) {
  const S = SKILLS[id], p = game.data.player; const r = rank(id);
  if (r >= S.max) return { ok: false, why: 'Rank máximo' };
  if (p.level < S.lvl) return { ok: false, why: `Requer nível ${S.lvl}` };
  if (S.req && !rank(S.req)) return { ok: false, why: `Requer ${SKILLS[S.req].name}` };
  if (!game.data.flags.skillsUnlocked) return { ok: false, why: 'Fale com o Tio Zé no Centro' };
  if (p.skillPoints <= 0) return { ok: false, why: 'Sem pontos de habilidade' };
  return { ok: true };
}
export function learn(id) {
  const c = canLearn(id); if (!c.ok) return false; const p = game.data.player; const S = SKILLS[id];
  p.skills[id] = rank(id) + 1; p.skillPoints--;
  if (S.type === 'active') { if (!p.slots[0] && p.slots[1] !== id) p.slots[0] = id; else if (!p.slots[1] && p.slots[0] !== id) p.slots[1] = id; }
  if (S.type === 'ultimate' && !p.ultimate) p.ultimate = id;
  invalidateStats(); events.emit('stats'); events.emit('skills'); return true;
}
export function equipSkill(id, slot) { const p = game.data.player; if (!rank(id)) return; const S = SKILLS[id]; if (S.type === 'ultimate') p.ultimate = id; else { const other = 1 - slot; if (p.slots[other] === id) p.slots[other] = p.slots[slot]; p.slots[slot] = id; } events.emit('skills'); }
export { RARITY_MUL };
