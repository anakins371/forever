// Mobile camera: auto-follow with look-ahead, swipe offset, lock-on framing, moderate shake.
import { game } from './game.js';
import { input } from './input.js';
import { clamp, lerp, rand } from './util.js';

export const camera = {
  x: 0, y: 0, tx: 0, ty: 0, offX: 0, offY: 0,
  shakeT: 0, shakeA: 0, sx: 0, sy: 0,
  cine: null, // {x,y,speed} cutscene override
  lockTarget: null,

  snap(x, y) { this.x = this.tx = x - game.vw / 2; this.y = this.ty = y - game.vh / 2; this.offX = this.offY = 0; },
  shake(a = 2, t = 0.15) { const m = game.settings?.screenShake ?? 1; if (m <= 0) return; this.shakeA = Math.max(this.shakeA, a * m); this.shakeT = Math.max(this.shakeT, t); },

  update(dt) {
    const p = game.player; const r = game.region;
    let fx, fy;
    if (this.cine) { fx = this.cine.x; fy = this.cine.y; }
    else if (p) {
      fx = p.x + p.vx * 0.25; fy = p.y - 8 + p.vy * 0.25;
      // lock-on: frame both player and target
      const t = this.lockTarget;
      if (t && !t.dead) { fx = lerp(fx, t.x, 0.35); fy = lerp(fy, t.y, 0.35); }
      // manual swipe offset
      const k = game.vw / innerWidth;
      if (input.camDrag.x || input.camDrag.y) { this.offX = clamp(this.offX - input.camDrag.x * k, -game.vw * 0.35, game.vw * 0.35); this.offY = clamp(this.offY - input.camDrag.y * k, -game.vh * 0.35, game.vh * 0.35); }
      else if (game.settings.autoCam && !input.camTouching) { this.offX = lerp(this.offX, 0, 1 - Math.pow(0.04, dt)); this.offY = lerp(this.offY, 0, 1 - Math.pow(0.04, dt)); }
      fx += this.offX; fy += this.offY;
    } else return;
    this.tx = fx - game.vw / 2; this.ty = fy - game.vh / 2;
    const sp = this.cine ? (this.cine.speed ?? 3) : 8;
    const k2 = 1 - Math.exp(-sp * dt);
    this.x = lerp(this.x, this.tx, k2); this.y = lerp(this.y, this.ty, k2);
    if (r) {
      const W = r.w * 16, H = r.h * 16;
      if (W > game.vw) this.x = clamp(this.x, 0, W - game.vw); else this.x = (W - game.vw) / 2;
      if (H > game.vh) this.y = clamp(this.y, -8, H - game.vh); else this.y = (H - game.vh) / 2;
    }
    if (this.shakeT > 0) { this.shakeT -= dt; this.sx = rand(-1, 1) * this.shakeA; this.sy = rand(-1, 1) * this.shakeA; if (this.shakeT <= 0) { this.shakeA = 0; this.sx = this.sy = 0; } }
  },
  get rx() { return Math.round(this.x + this.sx); },
  get ry() { return Math.round(this.y + this.sy); },
  inView(x, y, m = 32) { return x > this.x - m && x < this.x + game.vw + m && y > this.y - m && y < this.y + game.vh + m; },
};
