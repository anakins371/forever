// NPCs (townsfolk, Fê, Seu Arnaldo) — idle, optional jogging route, proximity barks, talk handler,
// cutscene movement. Pickups — items lying on the ground (auto-collected drops or PEGAR spots).
import { game } from '../core/game.js';
import { Body, drawBubble, parsePose } from './entity.js';
import { frameCount, anims } from '../art/sprites.js';
import { give } from '../systems/inventory.js';
import { ITEMS } from '../data/items.js';
import { rand } from '../core/util.js';

export class NPC extends Body {
  constructor(id, sprite, x, y, o = {}) {
    super(x, y);
    this.id = id; this.sprite = sprite; this.name = o.name || ''; this.facing = o.facing || 1; this.h = o.h || 50; this.r = 6;
    this.talk = o.talk || null; this.talkCond = o.talkCond || null; this.barks = o.barks || null; this.barkT = rand(0, 3); this.bubble = null;
    const A = anims(sprite);
    this.idle = o.idle || (A.idle ? 'idle' : A.side ? 'side' : 'front'); this.walkAnim = A.walk ? 'walk' : A.run ? 'run' : null; // (frames() falls back to the first anim)
    this.route = o.route || null; this.solid = o.solid ?? true; this.heavy = true; this.light = o.light || null; this.pose = null;
    this.moveTarget = null; this.walkFps = this.walkAnim === 'walk' ? (sprite === 'thug' ? 7 : 8) : 10; this.isEnemy = !!o.enemy; this.carry = !!o.carry;
    if (o.idleAnim) this.idle = o.idleAnim;
  }
  update(dt) {
    this.physics(dt);
    const T = this.moveTarget;
    if (T) {
      const dx = T.x - this.x, dy = T.y - this.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { this.x = T.x; this.y = T.y; this.moveTarget = null; this.moving = false; T.done(); }
      else { const s = Math.min(d, T.speed * dt); this.x += (dx / d) * s; this.y += (dy / d) * s; if (Math.abs(dx) > 0.5) this.facing = Math.sign(dx); this.moving = true; }
    } else if (this.route && game.state.playerControl) {
      // jog back and forth between two x positions
      const [a, b] = this.route; this.dir ||= 1; this.x += this.dir * 34 * dt; this.facing = this.dir; this.moving = true;
      if (this.x > b) this.dir = -1; if (this.x < a) this.dir = 1;
    } else this.moving = false;
    if (this.light) { this.light.x = this.x + this.facing * 10; this.light.y = this.y - 30; }
    // barks when Gui walks by
    const P = game.player; this.barkT -= dt;
    if (this.bubble) { this.bubble.t -= dt; if (this.bubble.t <= 0) this.bubble = null; }
    if (this.barks && P && this.barkT <= 0 && game.state.playerControl && Math.abs(P.x - this.x) < 60 && Math.abs(P.y - this.y) < 40) {
      this.bubble = { text: this.barks[Math.floor(Math.random() * this.barks.length)], t: 3.2 }; this.barkT = rand(10, 16);
      if (!this.moving && !this.route && this.idle !== 'back') this.faceTo(P.x);
    }
  }
  moveTo(x, y, speed = 50) { return new Promise((res) => (this.moveTarget = { x, y, speed, done: res })); }
  draw(ctx, cx, cy) {
    this.drawShadow(ctx, cx, cy, 10);
    const p = parsePose(this.pose || this.idle); let a = p.anim, n = p.n;
    if (this.moving && this.walkAnim && !this.carry) { a = this.walkAnim; n = Math.floor(game.time * this.walkFps) % frameCount(this.sprite, a); }
    else if (!this.pose && game.npcTalk && game.talkWith === this && anims(this.sprite).talk) { a = 'talk'; n = Math.floor(game.time * 3) % frameCount(this.sprite, a); }
    else if (!this.pose && (a === 'guard' || a === 'idle')) n = Math.floor(game.time * (a === 'guard' ? 3 : 1.6) + this.x * 0.37) % frameCount(this.sprite, a); // stance bob / breathing loop
    // carried groups (capture) bob instead of walking
    const bob = this.moving && this.carry ? -Math.abs(Math.sin(game.time * 12)) * 1.5 : 0;
    this.drawSprite(ctx, cx, cy, a, n, { oy: bob, ...(this.drawOpt || {}) });
  }
  drawOverlay(ctx, cx, cy) {
    if (this.bubble) drawBubble(ctx, this.x - cx, this.y - this.h - 6 - cy, this.bubble.text, Math.min(1, this.bubble.t * 3));
  }
  say(text, t = 2.8) { this.bubble = { text, t }; }
}

export class Pickup extends Body {
  constructor(item, x, y, o = {}) {
    super(x, y); this.item = item; this.solid = false; this.auto = o.auto ?? true; this.h = 6; this.vz = 90; this.z = 4; this.t = 0;
    this.light = { x, y: y - 4, r: 16, col: '#ffe6a0', a: 0.5 };
  }
  update(dt) {
    this.physics(dt); this.t += dt; this.light.x = this.x; this.light.y = this.y - 4;
    const P = game.player;
    if (this.auto && P && !P.dead && this.t > 0.5 && Math.abs(P.x - this.x) < 12 && Math.abs(P.y - this.y) < 10) { give(this.item); this.remove = true; }
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - this.z - cy) - 3 + Math.round(Math.sin(this.t * 4));
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x - 4, Math.round(this.y - cy), 8, 1);
    drawItemIcon(ctx, this.item, x, y);
    if (Math.floor(this.t * 3) % 3 === 0) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 3, y - 4, 1, 1); }
  }
}
// small in-world item glyphs
export function drawItemIcon(ctx, id, x, y) {
  const R = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + a, y + b, w, h); };
  const icon = ITEMS[id]?.icon;
  if (icon === 'bandage') { R(-4, -2, 8, 5, '#e8e2d6'); R(-4, -2, 8, 1, '#fffaf0'); R(-1, -2, 2, 5, '#d24a52'); R(-4, 0, 8, 1, '#d24a52'); }
  else if (icon === 'popcorn') { R(-3, -1, 7, 5, '#e8e2d6'); R(-3, -1, 1, 5, '#d24a52'); R(0, -1, 1, 5, '#d24a52'); R(3, -1, 1, 5, '#d24a52'); R(-3, -4, 7, 3, '#fff2c0'); R(-2, -5, 2, 1, '#fffaf0'); R(1, -5, 2, 1, '#ffe08a'); }
  else if (icon === 'key') { R(-4, -2, 3, 3, '#c89a4a'); R(-1, -1, 5, 1, '#c89a4a'); R(2, 0, 1, 2, '#c89a4a'); }
  else if (icon === 'gloves') { R(-4, -3, 4, 5, '#6a4026'); R(1, -3, 4, 5, '#6a4026'); R(-4, -3, 4, 1, '#8a5a36'); R(1, -3, 4, 1, '#8a5a36'); }
  else if (icon === 'ring') { R(-4, -2, 8, 5, '#8a1a2a'); R(-4, -2, 8, 1, '#c03a4a'); R(-1, -4, 2, 2, '#f6e08a'); R(-2, -5, 1, 1, '#f6e08a'); R(1, -5, 1, 1, '#f6e08a'); R(-1, -6, 2, 1, '#ffffff'); }
  else if (icon === 'note') { R(-3, -3, 7, 6, '#e8dcc0'); R(-2, -2, 5, 1, '#6a5a4a'); R(-2, 0, 4, 1, '#6a5a4a'); R(2, 1, 1, 1, '#b02030'); }
  else { R(-4, -3, 8, 6, '#f0ead8'); R(-3, -2, 6, 3, '#3a3456'); R(-1, -1, 2, 2, '#e8c9a0'); }
}
