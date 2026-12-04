// Particles, floating damage numbers, ground telegraphs, flashes. Pooled for mobile performance.
import { game } from '../core/game.js';
import { Pool, rand } from '../core/util.js';
import { q } from '../core/settings.js';

const parts = new Pool(() => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, col: '#fff', size: 1, grav: 0, fade: true, glow: false, kind: 0 }), 300);
const nums = new Pool(() => ({ x: 0, y: 0, vy: 0, life: 0, text: '', col: '#fff', big: false }), 40);
const teles = new Pool(() => ({ x: 0, y: 0, r: 0, t: 0, max: 1, kind: 'circle', ang: 0, len: 0, w: 0, col: '#ff3344' }), 30);

export const fx = {
  flashA: 0, flashCol: '#fff', tint: null,
  burst(x, y, n, opt = {}) {
    const k = q().particles; n = Math.max(1, Math.round(n * k));
    for (let i = 0; i < n; i++) {
      const p = parts.get(); const a = opt.ang !== undefined ? opt.ang + rand(-opt.spread ?? 0.6, opt.spread ?? 0.6) : rand(0, Math.PI * 2); const sp = rand(opt.min ?? 20, opt.max ?? 70);
      p.x = x + rand(-2, 2); p.y = y + rand(-2, 2); p.z = opt.z ?? 8; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp * 0.6; p.vz = rand(opt.up ?? 20, (opt.up ?? 20) + 40);
      p.life = p.max = rand(opt.life ?? 0.35, (opt.life ?? 0.35) * 1.6); p.col = Array.isArray(opt.col) ? opt.col[i % opt.col.length] : (opt.col || '#fff'); p.size = opt.size ?? 1; p.grav = opt.grav ?? 160; p.glow = !!opt.glow; p.kind = opt.kind || 0;
    }
  },
  spark(x, y, col = '#ffe0a0', n = 6) { this.burst(x, y, n, { col, min: 40, max: 110, life: 0.18, up: 10, grav: 80, glow: true }); },
  blood(x, y, ang) { this.burst(x, y, 5, { col: ['#6a1a22', '#8a2a2a'], ang, spread: 0.7, min: 20, max: 60, life: 0.3 }); },
  dust(x, y, n = 4) { this.burst(x, y, n, { col: ['#5a5560', '#3a3640'], min: 6, max: 26, life: 0.4, up: 4, grav: 10, z: 1 }); },
  petals(x, y, n = 10) { this.burst(x, y, n, { col: ['#ffc0d8', '#ffffff', '#ff8fb8'], min: 10, max: 40, life: 2.4, up: 5, grav: 12, z: 60, kind: 1 }); },
  hearts(x, y, n = 6) { this.burst(x, y, n, { col: ['#ff6a9a', '#ff9cc2'], min: 4, max: 20, life: 1.4, up: 30, grav: -10, kind: 2, glow: true }); },
  firework(x, y) { const cols = [['#ff6a9a', '#ffd0e0'], ['#8d6bff', '#d0c0ff'], ['#f2c35b', '#fff0c0'], ['#5aa7ff', '#d0e8ff']][Math.floor(rand(0, 4))]; this.burst(x, y, 40, { col: cols, min: 40, max: 90, life: 1.1, up: -20, grav: 30, z: 0, glow: true }); },
  num(x, y, v, col = '#fff', big = false) { const n = nums.get(); n.x = x + rand(-4, 4); n.y = y; n.vy = -38; n.life = 0.8; n.text = String(v); n.col = col; n.big = big; },
  text(x, y, t, col = '#ffd0e0') { this.num(x, y, t, col, true); },
  tele(kind, x, y, opt) { const t = teles.get(); t.kind = kind; t.x = x; t.y = y; t.r = opt.r || 20; t.t = 0; t.max = opt.time || 0.8; t.ang = opt.ang || 0; t.len = opt.len || 0; t.w = opt.w || 10; t.col = opt.col || '#ff3344'; return t; },
  flash(col = '#fff', a = 0.5) { this.flashCol = col; this.flashA = Math.max(this.flashA, a * q().effects); },
  clear() { parts.clear(); nums.clear(); teles.clear(); this.flashA = 0; },

  update(dt) {
    for (const p of parts.active) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= p.grav * dt; p.z += p.vz * dt; if (p.z < 0 && p.kind === 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } if (p.kind === 1) { p.vx = Math.sin(game.time * 2 + p.y) * 14; } }
    parts.releaseDead((p) => p.life <= 0);
    for (const n of nums.active) { n.life -= dt; n.y += n.vy * dt; n.vy *= 0.9; }
    nums.releaseDead((n) => n.life <= 0);
    for (const t of teles.active) t.t += dt;
    teles.releaseDead((t) => t.t >= t.max);
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - dt * 3);
  },
  drawGround(x, cx, cy) {
    for (const t of teles.active) {
      const k = t.t / t.max; x.save(); x.globalAlpha = 0.25 + 0.35 * k;
      if (t.kind === 'circle') { x.fillStyle = t.col; x.beginPath(); x.ellipse(t.x - cx, t.y - cy, t.r, t.r * 0.6, 0, 0, 7); x.globalAlpha = 0.18; x.fill(); x.globalAlpha = 0.5 + 0.5 * k; x.strokeStyle = t.col; x.lineWidth = 1; x.stroke(); x.beginPath(); x.ellipse(t.x - cx, t.y - cy, t.r * k, t.r * 0.6 * k, 0, 0, 7); x.globalAlpha = 0.35; x.fill(); }
      else if (t.kind === 'line') { x.translate(t.x - cx, t.y - cy); x.rotate(t.ang); x.fillStyle = t.col; x.globalAlpha = 0.15; x.fillRect(0, -t.w / 2, t.len, t.w); x.globalAlpha = 0.6; x.fillRect(0, -t.w / 2, t.len * k, t.w); x.globalAlpha = 0.9; x.fillRect(0, -0.5, t.len, 1); }
      else if (t.kind === 'ring') { x.strokeStyle = t.col; x.lineWidth = 3; x.globalAlpha = 0.8 * (1 - k); x.beginPath(); x.ellipse(t.x - cx, t.y - cy, t.r * k, t.r * 0.6 * k, 0, 0, 7); x.stroke(); }
      x.restore();
    }
  },
  drawParticles(x, cx, cy) {
    for (const p of parts.active) {
      const a = p.life / p.max; x.globalAlpha = Math.min(1, a * 1.5); x.fillStyle = p.col;
      const px = Math.round(p.x - cx), py = Math.round(p.y - cy - p.z);
      if (p.kind === 2) { x.fillRect(px - 1, py, 1, 1); x.fillRect(px + 1, py, 1, 1); x.fillRect(px - 1, py + 1, 3, 1); x.fillRect(px, py + 2, 1, 1); }
      else x.fillRect(px, py, p.size, p.size);
    }
    x.globalAlpha = 1;
  },
  drawNums(x, cx, cy) {
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const n of nums.active) {
      const a = Math.min(1, n.life * 3); x.globalAlpha = a; const s = n.big ? 9 : 8; x.font = `900 ${s}px system-ui, -apple-system, sans-serif`;
      x.fillStyle = '#000'; x.fillText(n.text, Math.round(n.x - cx) + 1, Math.round(n.y - cy) + 1); x.fillStyle = n.col; x.fillText(n.text, Math.round(n.x - cx), Math.round(n.y - cy));
    }
    x.globalAlpha = 1;
  },
  lightsFromParticles(out) { for (const p of parts.active) if (p.glow && out.length < 40) out.push({ x: p.x, y: p.y - p.z, r: 10, col: p.col, a: 0.4 * (p.life / p.max) }); },
};
