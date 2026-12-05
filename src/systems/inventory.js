// INVENTORY — stackable items by id; one weapon slot.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { ITEMS } from '../data/items.js';
import { sfx } from '../core/audio.js';
import { maxHp, power } from './progression.js';
import { toast } from '../ui/toast.js';

export const count = (id) => game.data?.inventory.find((s) => s.id === id)?.qty || 0;
export const has = (id) => count(id) > 0;
export function give(id, qty = 1, quiet = false) {
  const it = ITEMS[id]; if (!it || !game.data) return;
  const inv = game.data.inventory; let s = inv.find((x) => x.id === id);
  if (!s) { s = { id, qty: 0 }; inv.push(s); }
  s.qty = Math.min(it.max || 99, s.qty + qty);
  if (!quiet) { sfx('pickup'); toast(`+ ${it.name}${qty > 1 ? ' ×' + qty : ''}`, it.cat === 'quest' ? 'gold' : ''); }
  events.emit('inventory', { id, qty });
}
export function take(id, qty = 1) {
  const inv = game.data.inventory; const i = inv.findIndex((x) => x.id === id); if (i < 0) return false;
  inv[i].qty -= qty; if (inv[i].qty <= 0) inv.splice(i, 1); events.emit('inventory', { id, qty: -qty }); return true;
}
export function useItem(id) {
  const it = ITEMS[id]; const P = game.player; if (!it || !has(id) || !P) return false;
  if (it.heal) {
    if (P.hp >= maxHp()) { sfx('denied'); toast('HP já está cheio'); return false; }
    take(id); P.heal(it.heal); sfx('heal'); return true;
  }
  return false;
}
export function equip(id) {
  const it = ITEMS[id]; if (!it || it.cat !== 'weapon' || !has(id)) return;
  game.data.equip.weapon = game.data.equip.weapon === id ? null : id; game.data._power = power();
  sfx('click'); events.emit('equip', { id });
}
