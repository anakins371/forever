// Turns region anchors into live entities, respecting story state (flags, cleared encounters, bosses).
import { game } from '../core/game.js';
import { NPC, Spot, Exit, Actor } from '../entities/npc.js';
import { Enemy } from '../entities/enemy.js';
import { Boss } from '../entities/boss.js';
import { Entity } from '../entities/entity.js';
import { NPCS } from '../data/npcs.js';
import { PROPS } from '../art/props.js';
import { CLUES, COLLECTIBLES } from '../data/clues.js';
import { ITEMS } from '../data/items.js';
import { discoverClue, collect } from '../systems/investigation.js';
import { rollLoot, grantLoot, addMoney, addItem } from '../systems/inventory.js';
import { story } from '../story/story.js';
import { travel } from '../systems/flow.js';
import { toast } from '../ui/toast.js';
import { showMemory } from '../ui/menus.js';
import { sfx } from '../core/audio.js';
import { fx } from './fx.js';
import { rand, dist } from '../core/util.js';
import { REGIONS } from '../data/regions.js';

class Trigger extends Entity {
  constructor(x, y, d) { super(x, y); this.kind = 'trigger'; this.solid = false; this.shadow = false; this.d = d; this.r = d.r || 30; }
  update() { const P = game.player; if (!P || this.fired || !game.state.playerControl) return; if (dist(P.x, P.y, this.x, this.y) < this.r && (!this.boss || game.region.los(P.x, P.y - 4, this.boss.x, this.boss.y - 4))) { this.fired = true; story.trigger(this.d.trigger, this); } }
  draw() { }
}

export function spawnAnchor(region, d, a, key) {
  const D = game.data;
  if (d.spawn) return null;
  if (d.npc) { const def = NPCS[d.npc]; if (!def) { console.warn('npc?', d.npc); return null; } return new NPC({ ...def, id: d.npc }, a.x, a.y); }
  if (d.clue) {
    if (D.clues[d.clue]) return null; const C = CLUES[d.clue];
    return new Spot(a.x, a.y, { label: 'INVESTIGAR', icon: 'clue', col: '#8fd0ff', fn: (s) => { s.remove = true; discoverClue(d.clue); story.onClue(d.clue, s); }, light: { col: '#8fd0ff', r: 20, a: 0.4 } });
  }
  if (d.col) {
    if (D.collectibles[d.col]) return null; const C = COLLECTIBLES[d.col];
    const icon = C.group === 'memoria' ? 'memory' : C.group === 'carta' ? 'letter' : 'symbol';
    return new Spot(a.x, a.y, { label: C.group === 'simbolo' ? 'EXAMINAR' : 'PEGAR', icon, col: C.group === 'memoria' ? '#ff9cc2' : C.group === 'carta' ? '#f2c35b' : '#e0484f', range: 20, fn: (s) => { s.remove = true; collect(d.col); showMemory(d.col); }, light: { col: C.group === 'memoria' ? '#ff9cc2' : '#f2c35b', r: game.data.player.skills.s_detetive ? 34 : 18, a: 0.45 } });
  }
  if (d.chest) {
    if (D.opened[d.chest]) return null;
    return new Spot(a.x, a.y + 2, { label: 'ABRIR', icon: 'chest', col: '#f2c35b', fn: (s) => {
      s.remove = true; D.opened[d.chest] = true; sfx('door'); fx.spark(a.x, a.y - 6, '#f2c35b', 12);
      const lvl = Math.max(1, region.def.level + 1);
      if (d.item) { addItem(d.item, 1); toast(`Encontrado: ${ITEMS[d.item].name}`, 'gold'); }
      const loot = rollLoot(d.tier || 'chest', lvl); grantLoot(loot); for (const l of loot) toast(`+ ${ITEMS[l.id].name}${l.inst ? ' (Nv ' + l.inst.lvl + ')' : ''}`, l.inst ? ['', 'green', 'blue', 'blue', 'gold'][l.inst.rarity] : '');
      if (d.money) { addMoney(d.money); toast(`+ R$ ${d.money}`, 'gold'); }
      if (d.secret) story.onSecretChest?.(d.chest);
    } });
  }
  if (d.pickup) {
    const pid = d.pickup + ':' + region.id + key; if (D.opened[pid]) return null;
    return new Spot(a.x, a.y, { label: 'PEGAR', icon: 'obj', col: '#5fd18a', fn: (s) => { s.remove = true; D.opened[pid] = true; addItem(d.pickup, 1); sfx('pickup'); toast(`+ ${ITEMS[d.pickup].name}`, 'green'); } });
  }
  if (d.obj) return new Spot(a.x, a.y, { label: d.label || 'INTERAGIR', icon: d.icon || 'obj', col: '#ffb0c8', fn: (s) => story.obj(d.obj, s) });
  if (d.deco) { const P = PROPS[d.deco]; const s = new Spot(a.x, a.y + 6, { icon: 'none', sprite: P.sprite(0, region.def.theme), light: P.light ? { col: P.light.col, r: P.light.r, a: P.light.a } : null, fn: () => {} }); s.interact = null; if (s.light) s.light.flicker = P.light.flicker; return s; }
  if (d.exit) {
    return new Exit(a.x, a.y, { cond: d.cond, onEnter: () => {
      if (d.cond && !d.cond()) { if (d.locked) toast(d.locked, 'red', 3.2); sfx('denied'); return; }
      if (game.state.base !== 'EXPLORATION') { toast('Não dá para sair no meio de uma luta!', 'red'); return; }
      travel(d.exit, d.to);
    } });
  }
  if (d.enc) {
    const cleared = D.cleared[d.enc];
    if (cleared && !d.respawn) return null;
    const lvl = d.lvl || region.def.level; const center = d.near ? region.anchor(d.near) || a : a;
    const out = d.list.map((t, i) => { const ang = (i / d.list.length) * Math.PI * 2 + rand(-0.3, 0.3); const p = region.nearestWalkable(center.x + Math.cos(ang) * rand(10, 24), center.y + Math.sin(ang) * rand(8, 18)); return new Enemy(t, lvl + (i % 3 === 2 ? 1 : 0), p.x, p.y, { enc: d.enc, respawned: !!cleared }); });
    if (d.aggro) out.forEach((e) => (e.alerted = true));
    return out;
  }
  if (d.boss) {
    if (D.bosses[d.boss]) return null;
    const b = new Boss(d.boss, a.x, a.y); b.arena = { x: a.x, y: a.y, r: 130 };
    const t = new Trigger(a.x, a.y + 30, { trigger: 'boss:' + d.boss, r: 75 }); t.boss = b;
    return [b, t];
  }
  if (d.trigger) return new Trigger(a.x, a.y, d);
  if (d.actor) { const ac = new Actor(d.actor, d.actor, a.x, a.y, d.dir || 0); if (d.pose) ac.pose = d.pose; return ac; }
  return null;
}
export { REGIONS };
