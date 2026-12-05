// Base body for the side view: x along the street, y = depth on the walkable band (feet),
// z = height above the ground (knock-ups). Handles knockback, gravity, animation clock, shadow.
import { game } from '../core/game.js';
import { q } from '../core/settings.js';
import { drawChar, frameCount } from '../art/sprites.js';

export class Body {
  constructor(x, y) {
    this.x = x; this.y = y; this.z = 0; this.vz = 0; this.kx = 0;
    this.vx = 0; this.vy = 0; this.facing = 1; this.r = 7; this.solid = true;
    this.hp = 1; this.maxHp = 1; this.dead = false; this.remove = false;
    this.flash = 0; this.tintA = 0; this.alpha = 1; this.rot = 0;
    this.anim = 'front'; this.animT = 0; this.sprite = 'gui'; this.sx = 1; this.sy = 1;
    this.inv = 0; // invulnerability timer
  }
  sortY() { return this.y; }
  setAnim(a) { if (this.anim !== a) { this.anim = a; this.animT = 0; } }
  frameAt(fps, loop = true) { const n = frameCount(this.sprite, this.anim) || 1; const f = Math.floor(this.animT * fps); return loop ? f % n : Math.min(n - 1, f); }
  physics(dt) {
    const S = game.stage;
    if (this.kx) { S.moveEntity(this, this.kx * dt, 0); this.kx *= Math.exp(-7 * dt); if (Math.abs(this.kx) < 3) this.kx = 0; }
    if (this.z > 0 || this.vz > 0) { this.vz -= 560 * dt; this.z += this.vz * dt; if (this.z <= 0) { this.z = 0; const v = this.vz; this.vz = 0; this.onLand?.(v); } }
    if (this.flash > 0) this.flash = Math.max(0, this.flash - dt * 6);
    if (this.tintA > 0) this.tintA = Math.max(0, this.tintA - dt * 2.5);
    if (this.inv > 0) this.inv -= dt;
    this.animT += dt;
  }
  faceTo(x) { if (Math.abs(x - this.x) > 0.5) this.facing = x > this.x ? 1 : -1; }
  drawShadow(ctx, cx, cy, w = 11) {
    if (!q().shadows) return;
    const s = Math.max(0.45, 1 - this.z / 70);
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(Math.round(this.x - cx), Math.round(this.y - cy), w * s, 2.6 * s, 0, 0, 7); ctx.fill();
  }
  drawSprite(ctx, cx, cy, anim, n, opt = {}) {
    drawChar(ctx, this.sprite, anim, n, this.x - cx + (opt.ox || 0), this.y - this.z - cy + (opt.oy || 0), {
      facing: this.facing, alpha: this.alpha * (opt.alpha ?? 1), flash: this.flash, tint: opt.tint || '#ff2a3a', tintA: opt.tintA ?? this.tintA,
      rot: opt.rot ?? this.rot, sx: (opt.sx || 1) * this.sx, sy: (opt.sy || 1) * this.sy,
    });
  }
}

// Poses are 'anim' or 'anim:frame' (e.g. 'propose:3', 'react:1').
export function parsePose(p) { const i = p.indexOf(':'); return i < 0 ? { anim: p, n: 0 } : { anim: p.slice(0, i), n: +p.slice(i + 1) || 0 }; }

// Little floating speech bubble (barks) drawn on the canvas above a character.
export function drawBubble(ctx, x, y, text, a = 1) {
  ctx.save(); ctx.globalAlpha = a; ctx.font = '600 7px "Pixelify Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = Math.ceil(ctx.measureText(text).width) + 10, h = 13, bx = Math.round(x - w / 2), by = Math.round(y - h);
  ctx.fillStyle = 'rgba(10,9,18,.88)'; ctx.fillRect(bx, by, w, h); ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(bx, by, w, 1); ctx.fillRect(bx, by + h - 1, w, 1); ctx.fillRect(bx, by, 1, h); ctx.fillRect(bx + w - 1, by, 1, h);
  ctx.fillStyle = 'rgba(10,9,18,.88)'; ctx.fillRect(Math.round(x) - 2, by + h, 4, 2); ctx.fillRect(Math.round(x) - 1, by + h + 2, 2, 1);
  ctx.fillStyle = '#ece8f6'; ctx.fillText(text, Math.round(x), by + h / 2 + 0.5);
  ctx.restore();
}
// Bouncing marker above interactive things.
export function drawMarker(ctx, x, y, col = '#ffffff', active = false) {
  const b = Math.round(Math.sin(game.time * 4) * 1.5); x = Math.round(x); y = Math.round(y) + b;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(x - 3, y - 2, 7, 5); ctx.fillStyle = col;
  if (active) { ctx.fillRect(x - 2, y - 3, 5, 1); ctx.fillRect(x - 3, y - 2, 7, 3); ctx.fillRect(x - 2, y + 1, 5, 1); ctx.fillRect(x - 1, y + 2, 3, 1); ctx.fillRect(x, y + 3, 1, 1); }
  else { ctx.fillRect(x, y - 2, 1, 1); ctx.fillRect(x - 1, y - 1, 3, 1); ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x - 1, y + 1, 3, 1); ctx.fillRect(x, y + 2, 1, 1); }
}
