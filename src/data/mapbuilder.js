// Tiny map builder: lets regions be authored with rects/lines instead of hand-aligned ASCII.
import { rng } from '../core/util.js';
export class M {
  constructor(w, h, fill = '.') { this.w = w; this.h = h; this.g = Array.from({ length: h }, () => Array(w).fill(fill)); }
  in(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  put(x, y, ch) { if (this.in(x, y)) this.g[y][x] = ch; return this; }
  puts(list) { for (const [x, y, ch] of list) this.put(x, y, ch); return this; }
  rect(x, y, w, h, ch) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.put(i, j, ch); return this; }
  frame(x, y, w, h, ch) { this.hline(x, y, w, ch); this.hline(x, y + h - 1, w, ch); this.vline(x, y, h, ch); this.vline(x + w - 1, y, h, ch); return this; }
  hline(x, y, n, ch) { return this.rect(x, y, n, 1, ch); }
  vline(x, y, n, ch) { return this.rect(x, y, 1, n, ch); }
  get(x, y) { return this.in(x, y) ? this.g[y][x] : '#'; }
  // place `ch` n times on tiles that currently equal one of `on`
  scatter(x, y, w, h, ch, n, seed = 1, on = ',.') { const r = rng(seed); let k = 0, tries = 0; while (k < n && tries++ < n * 40) { const i = x + Math.floor(r() * w), j = y + Math.floor(r() * h); if (on.includes(this.get(i, j))) { this.put(i, j, ch); k++; } } return this; }
  every(x, y, n, step, ch, dir = 'h') { for (let k = 0; k < n; k++) dir === 'h' ? this.put(x + k * step, y, ch) : this.put(x, y + k * step, ch); return this; }
  rows() { return this.g.map((r) => r.join('')); }
}
