// NPC SYSTEM (entity) + interactables: clues, collectibles, chests, generic story objects, exits, actors.
import { Entity } from './entity.js';
import { game } from '../core/game.js';
import { dist, angle, rand } from '../core/util.js';
import { NPC_LOOKS, FE, GUI_SKINS, ENEMY_LOOKS, BOSS_LOOKS } from '../data/characters.js';
import { fx } from '../world/fx.js';
import { getSprite } from '../art/sprites.js';
import { blit, isHeroLook, heroPreview } from '../art/hd.js';

export function lookOf(id) { return NPC_LOOKS[id] || FE[id] || GUI_SKINS[id] || ENEMY_LOOKS[id] || BOSS_LOOKS[id] || (id && id.key ? id : null); }

// Actor: any character that can be scripted (NPCs, Fê, cutscene extras)
export class Actor extends Entity {
  constructor(id, look, x, y, dir = 0) {
    super(x, y); this.id = id; this.kind = 'npc'; this.look = typeof look === 'string' ? lookOf(look) : look; this.dir = dir; this.r = 5; this.immovable = true;
    this.target = null; this.follow = null; this.idleBob = rand(0, 6);
  }
  moveTo(x, y, speed = 50) { return new Promise((res) => { this.target = { x, y, speed, done: res, t: 0 }; }); }
  update(dt) {
    this.baseUpdate(dt);
    if (this.target) {
      const t = this.target; const d = dist(this.x, this.y, t.x, t.y);
      t.t += dt; if (d < 1.5 || t.t > 8) { this.x = t.x; this.y = t.y; this.target = null; this.pose = this.restPose || 'idle'; t.done(); }
      else { const a = angle(this.x, this.y, t.x, t.y); const s = Math.min(d, t.speed * dt); this.x += Math.cos(a) * s; this.y += Math.sin(a) * s; this.setDirFromVec(Math.cos(a), Math.sin(a)); this.pose = 'walk'; this.animate(dt, true, t.speed / 70); }
      return;
    }
    if (this.follow) { // companion following (Fê in chapter 8)
      const f = this.follow; const d = dist(this.x, this.y, f.x, f.y);
      if (d > 26) { const a = angle(this.x, this.y, f.x, f.y); const sp = Math.min(d - 20, 90) * 1.4; this.move(Math.cos(a) * sp * dt, Math.sin(a) * sp * dt); this.setDirFromVec(Math.cos(a), Math.sin(a)); this.pose = 'walk'; this.animate(dt, true, 0.8); return; }
      this.pose = 'idle';
    }
    if (this.watch && !this.target) { const P = game.player; if (P && dist(this.x, this.y, P.x, P.y) < 40) this.faceTo(P.x, P.y); }
    if (this.pose === 'walk') this.pose = 'idle';
    this.animate(dt, false);
  }
}

export class NPC extends Actor {
  constructor(def, x, y) {
    super(def.id, def.look, x, y, def.dir ?? 0); this.def = def; this.watch = true;
    this.interact = { label: def.label || 'CONVERSAR', range: 24, fn: () => def.talk(this), cond: def.canTalk };
  }
  draw(ctx, cx, cy) {
    super.draw(ctx, cx, cy);
    const mark = this.def.marker?.(); if (mark) { const x = Math.round(this.x - cx), y = Math.round(this.y - cy - 34 + Math.sin(game.time * 4) * 1.5); ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 1, 5, 8); ctx.fillStyle = mark === '!' ? '#f2c35b' : mark === '$' ? '#5fd18a' : '#8fd0ff'; if (mark === '!') { ctx.fillRect(x - 1, y, 3, 4); ctx.fillRect(x - 1, y + 5, 3, 1); } else if (mark === '$') { ctx.fillRect(x - 1, y, 3, 6); } else { ctx.fillRect(x - 1, y, 3, 2); ctx.fillRect(x, y + 2, 2, 2); ctx.fillRect(x, y + 5, 2, 1); } }
  }
}

// Generic sparkle interactable
export class Spot extends Entity {
  constructor(x, y, opt) {
    super(x, y); this.kind = 'object'; this.solid = false; this.shadow = false; this.r = 4; this.opt = opt; this.t = rand(0, 6);
    this.interact = { label: opt.label, range: opt.range || 20, fn: () => opt.fn(this), cond: opt.cond, combatOk: opt.combatOk };
    if (opt.light) this.light = { x, y: y - 4, r: opt.light.r || 22, col: opt.light.col, a: opt.light.a || 0.5 };
  }
  update(dt) { this.t += dt; this.baseUpdate(dt); }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy); const o = this.opt;
    if (o.sprite) { const k = o.sprite.hd || 1, w = o.sprite.width / k, h = o.sprite.height / k; blit(ctx, o.sprite, Math.round(x - w / 2), Math.round(y - h + 2), w, h); }
    if (o.icon === 'none') return;
    const P = game.player; const near = P && dist(P.x, P.y, this.x, this.y) < 60;
    const pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
    const col = o.col || '#f2c35b';
    if (o.icon === 'chest') { ctx.fillStyle = '#4a3020'; ctx.fillRect(x - 6, y - 8, 12, 8); ctx.fillStyle = '#6a4a2a'; ctx.fillRect(x - 6, y - 10, 12, 3); ctx.fillStyle = col; ctx.fillRect(x - 1, y - 7, 2, 2); }
    if (o.icon === 'memory') { ctx.fillStyle = '#f6efe4'; ctx.fillRect(x - 4, y - 10 - Math.round(pulse * 2), 8, 7); ctx.fillStyle = '#e8909a'; ctx.fillRect(x - 3, y - 9 - Math.round(pulse * 2), 6, 4); }
    if (o.icon === 'letter') { ctx.fillStyle = '#efe6d2'; ctx.fillRect(x - 4, y - 8, 8, 6); ctx.fillStyle = '#a8784a'; ctx.fillRect(x - 4, y - 8, 8, 1); ctx.fillRect(x - 1, y - 6, 2, 1); }
    if (o.icon === 'symbol') { ctx.fillStyle = '#c0303a'; ctx.fillRect(x - 4, y - 14, 8, 1); ctx.fillRect(x - 4, y - 16, 1, 3); ctx.fillRect(x + 3, y - 16, 1, 3); ctx.fillRect(x - 3, y - 13, 6, 3); ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 12, 1, 1); ctx.fillRect(x + 1, y - 12, 1, 1); }
    if (o.icon === 'clue' || o.icon === 'obj' || o.icon === 'memory' || o.icon === 'letter' || o.icon === 'symbol' || o.icon === 'chest') {
      ctx.globalAlpha = (near ? 0.9 : 0.55) * (0.5 + pulse * 0.5);
      ctx.fillStyle = col; const s = Math.round(1 + pulse * 2); ctx.fillRect(x - 1, y - 6 - s - 6, 2, 2 + s * 2); ctx.fillRect(x - 1 - s, y - 12, 2 + s * 2, 2);
      ctx.globalAlpha = 1;
      if (o.icon === 'clue') { ctx.fillStyle = '#000'; ctx.fillRect(x - 3, y - 3, 6, 3); ctx.fillStyle = col; ctx.fillRect(x - 2, y - 2, 4, 1); }
    }
  }
}

// Exit zone (walk-in transition)
export class Exit extends Entity {
  constructor(x, y, def) { super(x, y); this.kind = 'exit'; this.solid = false; this.shadow = false; this.def = def; this.r = 10; this.cool = 1; }
  update(dt) {
    this.cool -= dt; const P = game.player; if (!P || this.cool > 0 || !game.state.playerControl) return;
    if (dist(P.x, P.y, this.x, this.y) < 12) { this.cool = 1.5; this.def.onEnter(this); }
  }
  draw(ctx, cx, cy) {
    const ok = !this.def.cond || this.def.cond(); const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(game.time * 3); ctx.fillStyle = ok ? '#8d6bff' : '#e0484f'; ctx.fillRect(x - 6, y - 1, 12, 2); ctx.fillRect(x - 1, y - 6, 2, 12); ctx.globalAlpha = 1;
  }
}

export function actorSpritePreview(look, dir = 0) { const L = lookOf(look); return isHeroLook(L) ? heroPreview(L, 1, dir) : getSprite(L, dir, 'idle', 0); }
export { fx };
