// INVENTORY + EQUIPMENT + ECONOMY: item instances, equip, consumables, loot generation, shop & upgrades.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { ITEMS, RARITY_MUL, RARITY_WEIGHTS, GEAR_POOL, CONSUMABLE_DROPS, RARITY, SHOP_STOCK } from '../data/items.js';
import { uid, randi, rand } from '../core/util.js';
import { invalidateStats, stats } from './progression.js';
import { sfx } from '../core/audio.js';

export const findItem = (u) => (u ? game.data.inventory.find((i) => i.uid === u) : null);
export const countItem = (id) => game.data.inventory.filter((i) => i.id === id).reduce((a, b) => a + (b.qty || 1), 0);
export const hasItem = (id) => countItem(id) > 0;

export function itemStats(it) {
  const base = ITEMS[it.id]; if (!base.stats) return {};
  const m = (1 + 0.11 * ((it.lvl || 1) - 1)) * RARITY_MUL[it.rarity || 0] * (1 + 0.08 * (it.plus || 0));
  const out = {}; for (const k in base.stats) { const v = base.stats[k] * m; out[k] = k === 'crit' || k === 'critDmg' || k === 'spd' ? +v.toFixed(3) : Math.round(v); }
  if (it.bonus) for (const k in it.bonus) out[k] = (out[k] || 0) + it.bonus[k];
  return out;
}
export function itemValue(it) { const b = ITEMS[it.id]; return Math.round((b.value || 5) * (1 + (it.lvl || 1) * 0.15) * RARITY_MUL[it.rarity || 0] * (1 + (it.plus || 0) * 0.3)); }

function rollBonus(rarity, lvl) {
  if (rarity < 2) return null; const keys = ['atk', 'def', 'hp', 'crit', 'en']; const b = {}; const n = rarity >= 3 ? 2 : 1;
  for (let i = 0; i < n; i++) { const k = keys[randi(0, keys.length - 1)]; const v = { atk: 1 + lvl * 0.3, def: 1 + lvl * 0.25, hp: 6 + lvl * 1.5, crit: 0.01 + rarity * 0.005, en: 3 + lvl * 0.4 }[k]; b[k] = k === 'crit' ? +((b[k] || 0) + v).toFixed(3) : Math.round((b[k] || 0) + v); }
  return b;
}
export function makeItem(id, lvl = 1, rarity = null) {
  const base = ITEMS[id]; const r = base.fixedRarity ?? rarity ?? 0;
  return { uid: uid(), id, qty: 1, lvl: Math.max(1, Math.round(lvl)), rarity: r, plus: 0, bonus: base.stats ? rollBonus(r, lvl) : null, isNew: true };
}
export function rollRarity(kind = 'normal') { const w = RARITY_WEIGHTS[kind]; const tot = w.reduce((a, b) => a + b, 0); let x = rand(0, tot); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; } return 0; }

export function addItem(id, qty = 1, opts = {}) {
  const base = ITEMS[id]; if (!base) return null;
  if (base.type === 'consumable' || base.type === 'quest' && (base.stack || !opts.inst)) {
    let it = game.data.inventory.find((i) => i.id === id);
    if (it && (base.type === 'consumable' || base.stack)) it.qty += qty;
    else if (!it) { it = { uid: uid(), id, qty, lvl: 1, rarity: 0, isNew: true }; game.data.inventory.push(it); }
    events.emit('item', { id, qty }); return it;
  }
  const it = opts.inst || makeItem(id, opts.lvl || 1, opts.rarity); game.data.inventory.push(it); events.emit('item', { id, qty: 1, it }); return it;
}
export function removeItem(id, qty = 1) {
  const inv = game.data.inventory;
  for (let i = inv.length - 1; i >= 0 && qty > 0; i--) { const it = inv[i]; if (it.id !== id) continue; const take = Math.min(qty, it.qty || 1); it.qty = (it.qty || 1) - take; qty -= take; if (it.qty <= 0) { unequipUid(it.uid); inv.splice(i, 1); } }
  events.emit('item', { id, qty: -1 });
}
function unequipUid(u) { const e = game.data.player.equip; for (const k in e) if (e[k] === u) e[k] = null; }

export function equip(it) {
  const base = ITEMS[it.id]; if (!['weapon', 'jacket', 'gloves', 'shoes', 'acc'].includes(base.type)) return false;
  const e = game.data.player.equip; e[base.type] = e[base.type] === it.uid ? null : it.uid; it.isNew = false;
  invalidateStats(); const s = stats(); if (game.player) { game.player.hp = Math.min(game.player.hp, s.maxHp); }
  sfx('click'); events.emit('stats'); events.emit('equip', { it }); return true;
}
export const isEquipped = (it) => Object.values(game.data.player.equip).includes(it.uid);

export function useItem(it) {
  const base = ITEMS[it.id]; if (base.type !== 'consumable') return false; const P = game.player; if (!P || P.dead) return false;
  const s = stats(); let used = false;
  if (base.heal && P.hp < s.maxHp) { P.heal(s.maxHp * base.heal); used = true; }
  if (base.energy && P.energy < s.maxEn) { P.energy = Math.min(s.maxEn, P.energy + s.maxEn * base.energy); used = true; }
  if (base.buff) { P.buffs.dmg = { v: base.buff.dmg, t: base.buff.t }; used = true; }
  if (!used) return false;
  removeItem(it.id, 1); sfx('heal'); events.emit('used', { id: it.id }); return true;
}

export function addMoney(n, silent = false) { game.data.money = Math.max(0, Math.round(game.data.money + n)); if (n > 0 && !silent) sfx('coin'); events.emit('money', { n }); }

// Loot generation (kept modest so progression stays meaningful)
export function rollLoot(kind, level) {
  const out = [];
  const gearChance = { normal: 0.05, elite: 0.22, chest: 1, boss: 1 }[kind] ?? 0.05;
  if (Math.random() < gearChance) { const id = GEAR_POOL[randi(0, GEAR_POOL.length - 1)]; out.push({ id, inst: makeItem(id, level, rollRarity(kind)) }); }
  const consChance = { normal: 0.16, elite: 0.4, chest: 0.85, boss: 1 }[kind] * (game.data.difficulty === 'PESADELO' ? 0.5 : game.data.difficulty === 'DIFICIL' ? 0.75 : 1);
  if (Math.random() < consChance) { const tot = CONSUMABLE_DROPS.reduce((a, b) => a + b[1], 0); let x = rand(0, tot); for (const [id, w] of CONSUMABLE_DROPS) { x -= w; if (x <= 0) { out.push({ id, qty: 1 }); break; } } }
  return out;
}
export function grantLoot(list) { for (const l of list) { if (l.inst) addItem(l.id, 1, { inst: l.inst }); else addItem(l.id, l.qty || 1); } }

// ---- shop ----
export function shopStock() {
  const ch = game.data.chapter; const tier = ch >= 5 ? 5 : ch >= 3 ? 3 : 1;
  const lvl = Math.max(1, game.data.player.level);
  const list = SHOP_STOCK[tier].map((id) => ({ id, price: ITEMS[id].price }));
  // rotating gear stock seeded by chapter
  const gearIds = GEAR_POOL.filter((_, i) => (i * 7 + ch * 3) % 5 === 0).slice(0, 4);
  for (const id of gearIds) list.push({ id, gear: true, lvl, rarity: ch >= 4 ? 2 : 1, price: Math.round(ITEMS[id].value * (2.2 + lvl * 0.35) * (ch >= 4 ? 1.35 : 1.15) * (game.data.flags.jorgeFriend ? 0.85 : 1)) });
  return list;
}
export function buy(entry) {
  if (game.data.money < entry.price) { sfx('denied'); return false; }
  addMoney(-entry.price, true);
  if (entry.gear) addItem(entry.id, 1, { inst: makeItem(entry.id, entry.lvl, entry.rarity) }); else addItem(entry.id, 1);
  sfx('coin'); return true;
}
export function sell(it) {
  const b = ITEMS[it.id]; if (isEquipped(it) || b.type === 'quest' || b.unique) return false;
  const v = Math.max(1, Math.round(itemValue(it) * 0.4));
  if (b.type === 'consumable') removeItem(it.id, 1);
  else { const inv = game.data.inventory; const i = inv.indexOf(it); if (i >= 0) inv.splice(i, 1); events.emit('item', { id: it.id, qty: -1 }); }
  addMoney(v); return v;
}
export const upgradeCost = (it) => Math.round(60 * Math.pow(1.7, it.plus || 0) * (1 + (it.lvl || 1) * 0.12) * (1 + it.rarity * 0.3));
export function upgrade(it) { if ((it.plus || 0) >= 5) return false; const c = upgradeCost(it); if (game.data.money < c) { sfx('denied'); return false; } addMoney(-c, true); it.plus = (it.plus || 0) + 1; invalidateStats(); sfx('levelup'); events.emit('stats'); return true; }
export function rarityName(r) { return RARITY[r] || 'COMUM'; }
