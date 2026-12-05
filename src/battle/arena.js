// BATTLE ARENA — the box, the heart (HeartController) and the projectiles (ProjectileManager).
// Everything here is in virtual pixels of the main canvas. Projectiles are rectangles with an
// optional telegraph: they do nothing (and are not drawn) until their warning time has passed.
import { clamp } from '../core/util.js';

// ---------------------------------------------------------------- box
export const arena = {
  x: 0, y: 0, w: 0, h: 0, // current (animated)
  tx: 0, ty: 0, tw: 0, th: 0, // target
  set(cx, cy, w, h, instant) { this.tw = w; this.th = h; this.tx = Math.round(cx - w / 2); this.ty = Math.round(cy - h / 2); if (instant) { this.x = this.tx; this.y = this.ty; this.w = w; this.h = h; } },
  update(dt) {
    const k = 1 - Math.exp(-dt * 16);
    for (const [a, b] of [['x', 'tx'], ['y', 'ty'], ['w', 'tw'], ['h', 'th']]) { this[a] += (this[b] - this[a]) * k; if (Math.abs(this[b] - this[a]) < 0.4) this[a] = this[b]; }
  },
  get settled() { return this.x === this.tx && this.y === this.ty && this.w === this.tw && this.h === this.th; },
  get rect() { return { l: this.tx, t: this.ty, r: this.tx + this.tw, b: this.ty + this.th, w: this.tw, h: this.th, cx: this.tx + this.tw / 2, cy: this.ty + this.th / 2 }; },
};

// ---------------------------------------------------------------- heart
// Sprite 9×8, hitbox 3×3 around the centre: grazing a projectile with the edge of the drawing never hurts.
export const HEART_HIT = 1.5;
export const heart = {
  x: 0, y: 0, inv: 0, visible: false, broken: 0,
  reset(x, y) { this.x = x; this.y = y; this.inv = 0; this.broken = 0; },
  move(dx, dy) { this.x += dx; this.y += dy; this.clamp(); },
  clamp() { const r = arena.rect; this.x = clamp(this.x, r.l + 6, r.r - 6); this.y = clamp(this.y, r.t + 6, r.b - 6); },
};

// ---------------------------------------------------------------- projectiles
let list = [];
export const projectiles = {
  get list() { return list; },
  clear() { list = []; },
  // p: { kind, x, y, w, h, vx, vy, ax, ay, dmg, life, delay, tele: 'edge'|'zone'|'point'|null, zone, inset }
  add(p) { list.push(Object.assign({ vx: 0, vy: 0, ax: 0, ay: 0, t: 0, delay: 0, life: 6, inset: 1, dmg: 1 }, p)); return p; },
  update(dt) {
    const r = arena.rect;
    for (const p of list) {
      p.t += dt; if (p.t < p.delay) continue;
      p.vx += p.ax * dt; p.vy += p.ay * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.spin) p.rot = (p.rot || 0) + p.spin * dt;
      const inside = p.x + p.w > r.l && p.x < r.r && p.y + p.h > r.t && p.y < r.b;
      if (inside) p.entered = true;
      if (p.t - p.delay > p.life || (p.entered && !inside && p.kind !== 'blast')) p.dead = true;
    }
    list = list.filter((p) => !p.dead);
  },
  // first active projectile overlapping the heart hitbox
  hitTest(hx, hy) {
    for (const p of list) {
      if (p.t < p.delay || !p.dmg || p.kind === 'mark') continue;
      const i = p.inset;
      if (hx + HEART_HIT > p.x + i && hx - HEART_HIT < p.x + p.w - i && hy + HEART_HIT > p.y + i && hy - HEART_HIT < p.y + p.h - i) return p;
    }
    return null;
  },
};

// ---------------------------------------------------------------- drawing
const R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w, h); };
export function drawHeart(c, x, y, a = 1, col = '#ff3a5c') {
  x = Math.round(x) - 4; y = Math.round(y) - 4; c.globalAlpha = a;
  const rows = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  for (let j = 0; j < rows.length; j++) for (let i = 0; i < 9; i++) if (rows[j][i] === '#') R(c, x + i, y + j, 1, 1, col);
  R(c, x + 1, y + 1, 1, 1, '#ffd0da'); R(c, x + 2, y + 1, 1, 1, '#ffb0c0');
  c.globalAlpha = 1;
}
export function drawHeartBroken(c, x, y, k) {
  const off = Math.round(k * 4);
  c.save(); c.beginPath(); c.rect(x - 6 - off, y - 6, 6, 12); c.clip(); drawHeart(c, x - off, y + k * 2, 1 - k * 0.6, '#c02040'); c.restore();
  c.save(); c.beginPath(); c.rect(x, y - 6, 7 + off, 12); c.clip(); drawHeart(c, x + off, y + k * 3, 1 - k * 0.6, '#c02040'); c.restore();
  if (k > 0.3) for (let i = 0; i < 6; i++) { const a = i * 1.05, d = (k - 0.3) * 30; R(c, x + Math.cos(a) * d, y + Math.sin(a) * d + (k - 0.3) * 20, 1, 1, '#ff6a80'); }
}

function drawFist(c, p) {
  const big = p.kind === 'bigfist'; const w = p.w, h = p.h, x = Math.round(p.x), y = Math.round(p.y); const f = p.vx < 0 ? -1 : 1;
  const sk = big ? '#c88a64' : '#e0b08a', dk = big ? '#7a4a30' : '#9a6a4a';
  R(c, x, y, w, h, '#0a0608');
  R(c, x + 1, y + 1, w - 2, h - 2, sk);
  // knuckles on the leading side
  const kx = f > 0 ? x + w - 3 : x + 1;
  for (let j = 1; j < h - 1; j += 2) R(c, kx, y + j, 2, 1, dk);
  R(c, f > 0 ? x : x + w - 3, y + 1, 3, h - 2, big ? '#3a2a40' : '#2a2a34'); // sleeve
  R(c, x + 2, y + 1, w - 4, 1, '#ffe0c0');
}
export function drawProjectile(c, p, time) {
  const x = p.x, y = p.y;
  switch (p.kind) {
    case 'fist': case 'bigfist': drawFist(c, p); break;
    case 'stone': R(c, x, y, p.w, p.h, '#0a0a0e'); R(c, x + 1, y + 1, p.w - 2, p.h - 2, '#8a8698'); R(c, x + 1, y + 1, p.w - 3, 1, '#c4c0d0'); break;
    case 'shard': R(c, x, y, p.w, p.h, '#bfe8d0'); R(c, x, y, 1, 1, '#ffffff'); break;
    case 'bottle': R(c, x, y, p.w, p.h, '#0a140e'); R(c, x + 1, y + 2, p.w - 2, p.h - 3, '#3a8a5a'); R(c, x + 1, y, p.w - 2, 2, '#6ac08a'); R(c, x + 1, y + 3, 1, 2, '#b0ffd0'); break;
    case 'body': {
      const f = p.vx < 0 ? -1 : 1; const X = Math.round(x), Y = Math.round(y);
      R(c, X, Y, p.w, p.h, '#120a0a'); R(c, X + 3, Y, p.w - 6, 7, '#1c1416'); R(c, X + 2, Y + 7, p.w - 4, p.h - 9, '#4a2e22');
      R(c, X + (f > 0 ? p.w - 6 : 3), Y + 3, 2, 1, '#ff3a3a'); R(c, X + 2, Y + 4, p.w - 4, 1, '#8a1a24');
      for (let i = 0; i < 3; i++) R(c, X - f * (4 + i * 5), Y + 4 + i * 6, 3, 1, 'rgba(255,255,255,.35)'); // speed lines
      break;
    }
    case 'blast': {
      const k = Math.min(1, (p.t - p.delay) / p.life);
      c.globalAlpha = 1 - k * 0.7; R(c, x, y, p.w, p.h, p.col || '#ffffff'); c.globalAlpha = (1 - k) * 0.9; R(c, x + 1, y + 1, p.w - 2, p.h - 2, '#ff4a5a'); c.globalAlpha = 1;
      if (p.fistTop) { const fx = Math.round(x + p.w / 2 - 6); R(c, fx, y + p.h - 12 + 0, 12, 10, '#0a0608'); R(c, fx + 1, y + p.h - 11, 10, 8, '#c88a64'); }
      break;
    }
    default: R(c, x, y, p.w, p.h, '#ffffff');
  }
}
// telegraphs: shown during p.delay
export function drawTelegraph(c, p, time) {
  if (p.t >= p.delay || !p.tele) return;
  const blink = Math.floor(time * 12) % 2 === 0; const k = p.t / p.delay; const r = arena.rect;
  if (p.tele === 'zone' || p.kind === 'mark') {
    const z = p.zone || p; c.globalAlpha = 0.18 + 0.25 * k; R(c, z.x, z.y, z.w, z.h, p.tcol || '#ff2a40'); c.globalAlpha = 1;
    if (blink) { c.strokeStyle = p.tcol || '#ff4a5a'; c.lineWidth = 1; c.strokeRect(Math.round(z.x) + 0.5, Math.round(z.y) + 0.5, Math.round(z.w) - 1, Math.round(z.h) - 1); }
    if (z.w >= 14 && z.h >= 10) { const cx = Math.round(z.x + z.w / 2), cy = Math.round(z.y + z.h / 2); R(c, cx - 1, cy - 4, 2, 5, '#ffd27a'); R(c, cx - 1, cy + 2, 2, 2, '#ffd27a'); }
  } else if (p.tele === 'edge') {
    // arrow at the border where the projectile enters
    const cx = clamp(p.x + p.w / 2, r.l + 3, r.r - 3), cy = clamp(p.y + p.h / 2, r.t + 3, r.b - 3);
    const col = blink ? '#ffd27a' : '#ff4a5a';
    if (p.vx > 0) { R(c, r.l + 1, cy - 3, 2, 7, col); R(c, r.l + 3, cy - 2, 1, 5, col); R(c, r.l + 4, cy - 1, 1, 3, col); }
    else if (p.vx < 0) { R(c, r.r - 3, cy - 3, 2, 7, col); R(c, r.r - 4, cy - 2, 1, 5, col); R(c, r.r - 5, cy - 1, 1, 3, col); }
    else if (p.vy > 0) { R(c, cx - 3, r.t + 1, 7, 2, col); R(c, cx - 2, r.t + 3, 5, 1, col); R(c, cx - 1, r.t + 4, 3, 1, col); }
    else { R(c, cx - 3, r.b - 3, 7, 2, col); R(c, cx - 2, r.b - 4, 5, 1, col); R(c, cx - 1, r.b - 5, 3, 1, col); }
    if (p.lane) { c.globalAlpha = 0.12 + 0.12 * k; if (p.vx) R(c, r.l, p.y, r.w, p.h, '#ff2a40'); else R(c, p.x, r.t, p.w, r.h, '#ff2a40'); c.globalAlpha = 1; }
  } else if (p.tele === 'point') {
    const rr = 2 + (1 - k) * 6; c.strokeStyle = blink ? '#ffd27a' : '#ff4a5a'; c.lineWidth = 1;
    c.beginPath(); c.arc(Math.round(p.px) + 0.5, Math.round(p.py) + 0.5, rr, 0, 7); c.stroke(); R(c, p.px - 1, p.py - 1, 2, 2, '#ffd27a');
  }
}
