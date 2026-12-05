// XP, LEVEL & POWER — no skill tree. Leveling raises HP, damage and Power.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { ITEMS } from '../data/items.js';
import { sfx } from '../core/audio.js';

export const xpToNext = (L) => Math.round(100 * Math.pow(1.35, L - 1));
export const maxHp = (L = game.data.player.level) => 100 + 20 * (L - 1);
export const maxEnergy = (L = game.data.player.level) => 100 + 5 * (L - 1);
export function weapon() { const id = game.data?.equip.weapon; return id ? ITEMS[id] : null; }
export const baseDamage = (L = game.data.player.level) => 10 + 3 * (L - 1) + (weapon()?.atk || 0);
// Power Level = level × 10 + equipment
export const power = () => (game.data ? game.data.player.level * 10 + (weapon()?.power || 0) : 10);

export function addXP(n, src = '') {
  const P = game.data?.player; if (!P || n <= 0) return;
  P.xp += n; events.emit('xp', { n, src });
  let ups = 0;
  while (P.xp >= xpToNext(P.level)) { P.xp -= xpToNext(P.level); P.level++; ups++; }
  if (ups) {
    const pl = game.player;
    P.hp = maxHp(); P.energy = maxEnergy(); if (pl) { pl.hp = P.hp; pl.energy = P.energy; }
    game.data._power = power(); sfx('levelup');
    events.emit('levelup', { level: P.level, ups });
  }
}
export function addMoney(n) { if (!game.data) return; game.data.money += n; events.emit('money', { n }); }
