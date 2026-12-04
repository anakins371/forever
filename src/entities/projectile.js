// Projectiles (bullets, thrown cards, knives). Can be parried back by a perfect block.
import { Entity } from './entity.js';
import { game } from '../core/game.js';
import { hitPlayer, hitEnemy } from '../systems/combat.js';
import { fx } from '../world/fx.js';
import { dist } from '../core/util.js';
import { sfx } from '../core/audio.js';

export class Projectile extends Entity {
  constructor(owner, x, y, ang, speed, mult, opt = {}) {
    super(x, y); this.kind = 'projectile'; this.isProjectile = true; this.solid = false; this.shadow = false;
    this.owner = owner; this.atk = owner.atk; this.vx = Math.cos(ang) * speed; this.vy = Math.sin(ang) * speed; this.mult = mult; this.life = opt.life || 2.2;
    this.col = opt.col || '#ffe08a'; this.style = opt.style || 'bullet'; this.r = opt.r || 3; this.friendly = false; this.z = 10;
    this.light = { x, y, r: 16, col: this.col, a: 0.6 };
  }
  update(dt) {
    this.life -= dt; if (this.life <= 0) { this.remove = true; return; }
    this.x += this.vx * dt; this.y += this.vy * dt; this.light.x = this.x; this.light.y = this.y - this.z;
    if (game.region.solidAt(this.x, this.y)) { fx.spark(this.x, this.y - this.z, this.col, 4); this.remove = true; return; }
    if (!this.friendly) {
      const P = game.player; if (P && P.state !== 'dead' && dist(this.x, this.y, P.x, P.y) < P.r + this.r + 2) {
        const res = hitPlayer(this, this.mult, { knock: 60 });
        if (res === 'parry') { this.friendly = true; this.vx *= -1.4; this.vy *= -1.4; this.col = '#8fd0ff'; this.light.col = this.col; this.life = 1.5; sfx('parry'); }
        else if (res !== 'dodged') { this.remove = true; }
      }
    } else {
      for (const e of game.region.entities) if (e.kind === 'enemy' && !e.dead && dist(this.x, this.y, e.x, e.y) < e.r + this.r + 2) { hitEnemy(e, 2.2, { guardBreak: true, forceCrit: true }); this.remove = true; break; }
    }
  }
  draw(ctx, cx, cy) {
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy - this.z);
    ctx.fillStyle = this.col;
    if (this.style === 'card') { ctx.save(); ctx.translate(x, y); ctx.rotate(game.time * 14); ctx.fillStyle = '#f4f0e8'; ctx.fillRect(-2, -3, 4, 6); ctx.fillStyle = '#c0303a'; ctx.fillRect(-1, -1, 2, 2); ctx.restore(); return; }
    if (this.style === 'orb') { ctx.globalAlpha = 0.5; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.globalAlpha = 1; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#fff'; ctx.fillRect(x - 1, y - 1, 2, 2); return; }
    const a = Math.atan2(this.vy, this.vx); ctx.fillRect(x - Math.round(Math.cos(a) * 3), y - Math.round(Math.sin(a) * 3), 2, 2); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 2, 2);
  }
}
