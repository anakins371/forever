// Dynamic lighting (darkness mask + additive glow), rain, fog, lightning, vignette.
import { game } from '../core/game.js';
import { makeCanvas, rand, hexToRgb } from '../core/util.js';
import { q } from '../core/settings.js';
import { sfx } from '../core/audio.js';

let lc, lx, vig, vigKey = '';
const whiteSprite = (() => { const [c, x] = makeCanvas(64, 64); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; })();
const colSprites = new Map();
function colSprite(col) {
  let c = colSprites.get(col); if (c) return c;
  const [cv, x] = makeCanvas(64, 64); const [r, g, b] = hexToRgb(col); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},.9)`); gr.addColorStop(0.5, `rgba(${r},${g},${b},.25)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  colSprites.set(col, cv); return cv;
}

export const lighting = {
  ambient: { dark: 0.6, tint: '#0a0818' },
  target: { dark: 0.6, tint: '#0a0818' },
  playerLight: 46,
  lightning: 0, nextLightning: 8, storm: false,
  extra: [], // transient lights this frame
  blackout: false,
  set(dark, tint, instant = false) { this.target = { dark, tint: tint || this.target.tint }; if (instant) this.ambient = { ...this.target }; },
  update(dt) {
    this.ambient.dark += (this.target.dark - this.ambient.dark) * Math.min(1, dt * 1.5);
    this.ambient.tint = this.target.tint;
    if (this.lightning > 0) this.lightning = Math.max(0, this.lightning - dt * 2.5);
    if (this.storm) { this.nextLightning -= dt; if (this.nextLightning <= 0) { this.nextLightning = rand(5, 12); this.lightning = 1; setTimeout(() => sfx('thunder'), 400); } }
  },
  render(ctx, camX, camY, lights) {
    const W = game.vw, H = game.vh;
    if (!lc || lc.width !== W || lc.height !== H) { [lc, lx] = makeCanvas(W, H); }
    const Q = q(); const dark = Math.max(0, this.ambient.dark * 0.84 - this.lightning * 0.5);
    if (dark <= 0.02 && !Q.lightGlow) return;
    lx.globalCompositeOperation = 'source-over'; lx.clearRect(0, 0, W, H);
    lx.globalAlpha = 1; lx.fillStyle = this.ambient.tint; lx.fillRect(0, 0, W, H);
    lx.globalCompositeOperation = 'destination-out';
    const t = game.time; let n = 0; const max = Q.lights;
    const visible = [];
    for (const L of lights) { if (L.x - camX < -L.r || L.x - camX > W + L.r || L.y - camY < -L.r || L.y - camY > H + L.r) continue; visible.push(L); }
    visible.sort((a, b) => (b.prio || 0) - (a.prio || 0));
    for (const L of visible) {
      if (n++ > max) break;
      const fl = L.flicker ? 1 - L.flicker * (0.5 + 0.5 * Math.sin(t * 17 + L.x) * Math.sin(t * 7.3 + L.y)) : 1;
      if (this.blackout && !L.keep) continue;
      lx.globalAlpha = Math.min(1, L.a * fl); const r = L.r * (0.96 + 0.04 * fl);
      lx.drawImage(whiteSprite, L.x - camX - r, L.y - camY - r, r * 2, r * 2);
    }
    lx.globalAlpha = 1;
    ctx.save(); ctx.globalAlpha = dark; ctx.drawImage(lc, 0, 0); ctx.restore();
    if (Q.lightGlow) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; n = 0;
      for (const L of visible) { if (n++ > max) break; if (!L.col || (this.blackout && !L.keep)) continue; const r = L.r * 0.8; ctx.globalAlpha = (L.glow ?? 0.42) * L.a; ctx.drawImage(colSprite(L.col), L.x - camX - r, L.y - camY - r, r * 2, r * 2); }
      ctx.restore();
    }
    if (this.lightning > 0) { ctx.fillStyle = `rgba(200,210,255,${this.lightning * 0.35})`; ctx.fillRect(0, 0, W, H); }
  },
  vignette(ctx) {
    const W = game.vw, H = game.vh, k = W + 'x' + H;
    if (vigKey !== k) { const [c, x] = makeCanvas(W, H); const g = x.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = g; x.fillRect(0, 0, W, H); vig = c; vigKey = k; }
    ctx.drawImage(vig, 0, 0);
  },
};

// ---------- weather ----------
const drops = []; const splashes = [];
export const weather = {
  rain: 0, fog: 0, wind: 0.25, fogT: 0, snowPetals: 0,
  set(rain, fog) { this.rain = rain; this.fog = fog; },
  update(dt) {
    const target = Math.round(140 * this.rain * q().rain);
    while (drops.length < target) drops.push({ x: rand(0, game.vw), y: rand(-game.vh, game.vh), s: rand(180, 260), l: rand(4, 8) });
    if (drops.length > target) drops.length = target;
    for (const d of drops) { d.y += d.s * dt; d.x += d.s * this.wind * dt; if (d.y > game.vh || d.x > game.vw) { if (Math.random() < 0.35) splashes.push({ x: d.x, y: rand(game.vh * 0.2, game.vh), t: 0.18 }); d.y = rand(-40, -5); d.x = rand(-40, game.vw); } }
    for (let i = splashes.length - 1; i >= 0; i--) { splashes[i].t -= dt; if (splashes[i].t <= 0) splashes.splice(i, 1); }
    this.fogT += dt;
  },
  render(ctx) {
    if (drops.length) {
      ctx.strokeStyle = 'rgba(170,185,230,.35)'; ctx.lineWidth = game.rs >= 2 ? 0.6 : 1; ctx.beginPath();
      for (const d of drops) { ctx.moveTo(Math.round(d.x), Math.round(d.y)); ctx.lineTo(Math.round(d.x - d.l * this.wind), Math.round(d.y - d.l)); }
      ctx.stroke(); ctx.fillStyle = 'rgba(190,200,240,.35)';
      for (const s of splashes) { ctx.fillRect(s.x - 1, s.y, 1, 1); ctx.fillRect(s.x + 1, s.y, 1, 1); ctx.fillRect(s.x, s.y - 1, 1, 1); }
    }
    if (this.fog > 0 && q().fog) {
      ctx.save(); ctx.globalAlpha = 0.09 * this.fog;
      for (let i = 0; i < 4; i++) { const x = ((this.fogT * (6 + i * 3) + i * 140) % (game.vw + 240)) - 120; const y = game.vh * (0.2 + i * 0.22); ctx.drawImage(whiteSprite, x - 120, y - 50, 240, 100); }
      ctx.restore();
    }
  },
};
