// Side-view camera: horizontal follow with look-ahead, arena framing, cutscene targets, shake.
// Vertically the world is fixed: the bottom of the screen is always the front of the street.
import { game } from './game.js';
import { clamp, lerp, rand } from './util.js';

export const camera = {
  x: 0, y: 0, tx: 0, look: 0,
  shakeT: 0, shakeA: 0, sx: 0, sy: 0,
  cine: null,   // { x, speed } cutscene focus (world x of the screen centre)
  zoomPunch: 0,

  baseY() { return 240 - game.vh; },
  snap(x) { this.x = this.tx = this.clampX(x - game.vw / 2); this.y = this.baseY(); this.look = 0; },
  shake(a = 2, t = 0.15) { const m = game.settings?.screenShake ?? 1; if (m <= 0) return; this.shakeA = Math.max(this.shakeA, a * m); this.shakeT = Math.max(this.shakeT, t); },
  clampX(x) {
    const S = game.stage; if (!S) return x;
    let a = 0, b = S.w - game.vw;
    if (S.arena && !this.cine) { const mid = (S.arena[0] + S.arena[1]) / 2, span = S.arena[1] - S.arena[0]; if (span + 40 >= game.vw) { a = Math.max(a, S.arena[0] - 20); b = Math.min(b, S.arena[1] + 20 - game.vw); } else { a = b = mid - game.vw / 2; } }
    return clamp(x, a, Math.max(a, b));
  },
  update(dt) {
    const p = game.player; this.y = this.baseY();
    let fx;
    if (this.cine) fx = this.cine.x;
    else if (p) {
      const want = Math.abs(p.vx) > 10 ? Math.sign(p.vx) * game.vw * 0.12 : p.facing * game.vw * 0.05;
      this.look = lerp(this.look, want, 1 - Math.exp(-2.2 * dt));
      fx = p.x + this.look;
    } else return;
    this.tx = this.clampX(fx - game.vw / 2);
    const sp = this.cine ? (this.cine.speed ?? 3) : 6;
    this.x = lerp(this.x, this.tx, 1 - Math.exp(-sp * dt));
    this.x = this.clampX(this.x);
    if (this.shakeT > 0) { this.shakeT -= dt; this.sx = rand(-1, 1) * this.shakeA; this.sy = rand(-1, 1) * this.shakeA * 0.6; if (this.shakeT <= 0) { this.shakeA = 0; this.sx = this.sy = 0; } }
  },
  get rx() { return Math.round((this.x + this.sx) * game.rs) / game.rs; },
  get ry() { return Math.round(this.y + this.sy); },
  inView(x, m = 32) { return x > this.x - m && x < this.x + game.vw + m; },
};
