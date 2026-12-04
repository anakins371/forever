// Base entity: position, collision against the tilemap/props, facing, shadow, sprite drawing.
import { game } from '../core/game.js';
import { getSprite, SW, SH } from '../art/sprites.js';
import { q } from '../core/settings.js';
import { isHeroLook, heroFrame, HERO_BOX, scale2x, blit } from '../art/hd.js';

export class Entity {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0; this.r = 5; this.z = 0;
    this.dir = 0; this.pose = 'idle'; this.frame = 0; this.animT = 0;
    this.dead = false; this.remove = false; this.kind = 'entity'; this.solid = true; this.alpha = 1;
    this.flashT = 0; this.look = null; this.visible = true; this.shadow = true; this.emote = null; this.emoteT = 0;
  }
  setDirFromVec(dx, dy) { if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return; if (Math.abs(dx) > Math.abs(dy) * 1.05) this.dir = dx < 0 ? 1 : 2; else this.dir = dy < 0 ? 3 : 0; }
  faceTo(x, y) { this.setDirFromVec(x - this.x, y - this.y); }
  move(dx, dy) { const r = game.region; if (!r) { this.x += dx; this.y += dy; return; } r.moveCircle(this, dx, dy); }
  animate(dt, moving, speed = 1) {
    this.animT += dt * speed;
    if (moving) { this.frame = Math.floor(this.animT * 8) % 4; } else this.frame = 0;
  }
  sortY() { return this.y; }
  showEmote(e, t = 1.6) { this.emote = e; this.emoteT = t; }
  drawShadow(ctx, cx, cy) {
    if (!this.shadow || !q().shadows) return;
    ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(Math.round(this.x - cx), Math.round(this.y - cy), this.r + 2, 3, 0, 0, 7); ctx.fill();
  }
  draw(ctx, cx, cy) {
    if (!this.visible || !this.look) return;
    this.drawShadow(ctx, cx, cy);
    const pose = this.pose === 'walk' && this.frame === 0 ? 'walk' : this.pose;
    const fr = this.pose === 'walk' || this.pose === 'run' || this.pose === 'heavy' ? this.frame : 0;
    let spr, px, py, w, h;
    if (isHeroLook(this.look)) {
      spr = heroFrame(this.look, this.dir, pose, fr); w = HERO_BOX.w / 2; h = HERO_BOX.h / 2;
      px = Math.round(this.x - cx - HERO_BOX.fx / 2); py = Math.round(this.y - cy - HERO_BOX.fy / 2 + 2 - this.z);
      if (pose === 'idle' && game.rs >= 2 && q().anim !== false && Math.sin(game.time * 2.6 + this.x) > 0.55) py -= 0.5; // breathing
    } else {
      spr = getSprite(this.look, this.dir, pose, fr); if (game.rs >= 2) spr = scale2x(spr); w = SW; h = SH;
      px = Math.round(this.x - cx - SW / 2); py = Math.round(this.y - cy - SH + 3 - this.z);
    }
    ctx.globalAlpha = this.alpha;
    blit(ctx, spr, px, py, w, h);
    if (this.flashT > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, this.flashT * 6) * this.alpha; blit(ctx, spr, px, py, w, h); blit(ctx, spr, px, py, w, h); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = 1;
    if (this.emote && this.emoteT > 0) drawEmote(ctx, this.emote, Math.round(this.x - cx), py + (isHeroLook(this.look) ? 2 : 0) - 6 - Math.round(Math.sin(game.time * 6) * 1.5));
  }
  baseUpdate(dt) { if (this.flashT > 0) this.flashT -= dt; if (this.emoteT > 0) { this.emoteT -= dt; if (this.emoteT <= 0) this.emote = null; } }
}

export function drawEmote(ctx, e, x, y) {
  ctx.fillStyle = '#0e0d15'; ctx.fillRect(x - 6, y - 9, 12, 10); ctx.fillRect(x - 1, y + 1, 2, 2);
  ctx.fillStyle = '#f3eef6'; ctx.fillRect(x - 5, y - 8, 10, 8);
  ctx.fillStyle = e === '!' ? '#e0484f' : e === '❤' ? '#ec6f9f' : '#2a2638';
  if (e === '!') { ctx.fillRect(x - 1, y - 7, 2, 4); ctx.fillRect(x - 1, y - 2, 2, 1); }
  else if (e === '?') { ctx.fillRect(x - 2, y - 7, 4, 1); ctx.fillRect(x + 1, y - 6, 1, 2); ctx.fillRect(x - 1, y - 4, 2, 1); ctx.fillRect(x - 1, y - 2, 2, 1); }
  else if (e === '❤') { ctx.fillRect(x - 3, y - 6, 2, 2); ctx.fillRect(x + 1, y - 6, 2, 2); ctx.fillRect(x - 3, y - 5, 6, 2); ctx.fillRect(x - 2, y - 3, 4, 1); ctx.fillRect(x - 1, y - 2, 2, 1); }
  else { ctx.fillRect(x - 4, y - 4, 2, 2); ctx.fillRect(x - 1, y - 4, 2, 2); ctx.fillRect(x + 2, y - 4, 2, 2); }
}
