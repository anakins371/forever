// PROPS — stage objects that sit in the walkable band and are depth-sorted with characters.
// Painted once into HD canvases (2 canvas px per game px) and drawn by their base point.
import { game } from '../core/game.js';
import { makeCanvas, rng } from '../core/util.js';
import { pixText, gangSymbol } from './scenery.js';

const HD = 2;
const cache = new Map();
function make(key, w, h, fn) {
  let c = cache.get(key); if (c) return c;
  const [cv, x] = makeCanvas(w * HD, h * HD); x.scale(HD, HD); fn(x, w, h); cv.w = w; cv.h = h; cache.set(key, cv); return cv;
}
const R = (x, px, py, w, h, c) => { x.fillStyle = c; x.fillRect(px, py, w, h); };

export const PROP = {
  lamp: { w: 16, h: 78, ax: 8, light: { oy: -66, r: 70, col: '#ffcf7a', a: 0.95 } },
  bench: { w: 40, h: 20, ax: 20 },
  fountain: { w: 64, h: 40, ax: 32, solid: [56, 14] },
  cart: { w: 34, h: 40, ax: 17, solid: [28, 8], light: { oy: -30, r: 34, col: '#ffd890', a: 0.6 } },
  bin: { w: 10, h: 14, ax: 5 },
  dumpster: { w: 44, h: 28, ax: 22, solid: [42, 8] },
  crates: { w: 30, h: 26, ax: 15, solid: [28, 8] },
  van: { w: 92, h: 42, ax: 46 },
  candles: { w: 40, h: 8, ax: 20 },
  gateClosed: { w: 44, h: 54, ax: 22 },
  gateOpen: { w: 44, h: 54, ax: 22 },
  sign: { w: 30, h: 30, ax: 15 },
  photo: { w: 8, h: 4, ax: 4 },
  roses: { w: 22, h: 6, ax: 11 },
};

export function propCanvas(kind, v = 0) {
  const d = PROP[kind];
  return make(kind + v, d.w, d.h, (x, w, h) => PAINT[kind](x, w, h, v));
}

const PAINT = {
  lamp(x, w, h) {
    // ornate iron park lamp
    R(x, 5, h - 4, 6, 4, '#0c0a10'); R(x, 6, h - 6, 4, 2, '#16121c');
    R(x, 7, 14, 2, h - 18, '#100d16'); R(x, 7, 14, 1, h - 18, '#2a2434');
    for (let y = 30; y < h - 10; y += 16) R(x, 6, y, 4, 1, '#1c1824');
    R(x, 3, 12, 10, 2, '#100d16'); R(x, 2, 10, 12, 2, '#1c1824');
    R(x, 4, 2, 8, 9, '#3a2a18'); R(x, 5, 3, 6, 7, '#ffe6a8'); R(x, 6, 4, 4, 5, '#fff6d8');
    R(x, 3, 0, 10, 2, '#100d16'); R(x, 7, -1, 2, 1, '#100d16');
    R(x, 4, 2, 1, 9, '#100d16'); R(x, 11, 2, 1, 9, '#100d16');
  },
  bench(x, w, h) {
    R(x, 2, 4, w - 4, 2, '#3a2418'); R(x, 2, 7, w - 4, 2, '#3a2418'); R(x, 2, 4, w - 4, 1, '#5a3a26'); R(x, 2, 7, w - 4, 1, '#5a3a26');
    R(x, 0, 11, w, 3, '#4a2e1e'); R(x, 0, 11, w, 1, '#6a4630'); R(x, 0, 14, w, 1, '#1a0e0a');
    for (const px of [2, w - 5]) { R(x, px, 2, 3, h - 2, '#0e0b12'); R(x, px, 2, 1, h - 2, '#2a2434'); R(x, px - 1, h - 2, 5, 2, '#0e0b12'); }
  },
  fountain(x, w, h) {
    // two-tier stone fountain seen from the side
    R(x, 2, h - 14, w - 4, 14, '#2a2434'); R(x, 2, h - 14, w - 4, 2, '#4a4058'); R(x, 2, h - 2, w - 4, 2, '#141018');
    for (let k = 6; k < w - 6; k += 8) R(x, k, h - 12, 1, 9, '#1c1824');
    R(x, 4, h - 13, w - 8, 2, '#2a3a6a'); R(x, 6, h - 13, w - 12, 1, '#6a8ad0');
    R(x, w / 2 - 3, h - 30, 6, 16, '#2a2434'); R(x, w / 2 - 3, h - 30, 1, 16, '#4a4058');
    R(x, w / 2 - 12, h - 32, 24, 4, '#2e2838'); R(x, w / 2 - 12, h - 32, 24, 1, '#4a4058'); R(x, w / 2 - 10, h - 31, 20, 1, '#5a7ac0');
    R(x, w / 2 - 1, h - 38, 2, 6, '#2e2838');
  },
  cart(x, w, h) {
    // popcorn cart with striped canopy and a warm bulb
    R(x, 2, 2, w - 4, 6, '#d8d0c8'); for (let k = 2; k < w - 2; k += 6) R(x, k, 2, 3, 6, '#b8303c'); R(x, 1, 8, w - 2, 1, '#6a1a22');
    R(x, 4, 9, 1, 12, '#2a2632'); R(x, w - 5, 9, 1, 12, '#2a2632');
    R(x, w / 2 - 1, 9, 2, 3, '#ffe6a8');
    R(x, 4, 20, w - 8, 12, '#3a2a4a'); R(x, 4, 20, w - 8, 1, '#5a4a6a');
    R(x, 6, 14, w - 12, 7, 'rgba(255,240,200,.25)'); R(x, 6, 14, w - 12, 7, 'rgba(255,255,255,.05)');
    for (let k = 0; k < 18; k++) R(x, 7 + (k * 5) % (w - 14), 15 + (k * 3) % 5, 2, 1, '#fff2c8');
    pixText(x, 'PIPOCA', 6, 24, '#f6c64e');
    for (const px of [7, w - 9]) { R(x, px - 2, h - 6, 6, 6, '#141018'); R(x, px - 1, h - 5, 4, 4, '#2a2632'); R(x, px, h - 4, 2, 2, '#4a4652'); }
  },
  bin(x, w, h) { R(x, 1, 2, w - 2, h - 2, '#1e2a24'); R(x, 0, 1, w, 2, '#2a3a32'); for (let k = 2; k < w - 1; k += 2) R(x, k, 4, 1, h - 6, '#16201c'); R(x, 1, h - 1, w - 2, 1, '#0a0e0c'); },
  dumpster(x, w, h) {
    R(x, 2, 6, w - 4, h - 8, '#1e3428'); R(x, 2, 6, w - 4, 1, '#2e4a3a'); R(x, 0, 3, w, 4, '#16261e'); R(x, 0, 3, w, 1, '#2e4a3a');
    for (let k = 6; k < w - 6; k += 7) R(x, k, 9, 1, h - 12, '#142218');
    R(x, 4, h - 2, 4, 2, '#0a0a0c'); R(x, w - 8, h - 2, 4, 2, '#0a0a0c');
    R(x, 10, 12, 10, 6, '#c8c0a0'); R(x, 11, 13, 8, 1, '#2a2a2a'); R(x, 11, 15, 6, 1, '#2a2a2a');
  },
  crates(x, w, h) {
    const box = (px, py, s) => { R(x, px, py, s, s, '#3a2a1a'); R(x, px, py, s, 1, '#5a4228'); R(x, px, py + s - 1, s, 1, '#1a120a'); R(x, px, py, 1, s, '#1a120a'); R(x, px + s - 1, py, 1, s, '#1a120a'); for (let k = 3; k < s - 2; k += 4) R(x, px + 1, py + k, s - 2, 1, '#2a1e12'); };
    box(1, h - 14, 14); box(15, h - 14, 14); box(8, h - 26, 12);
  },
  van(x, w, h) {
    // black van with tinted windows
    R(x, 4, 8, w - 18, h - 16, '#0c0c12'); R(x, 4, 8, w - 18, 1, '#2a2a36');
    R(x, w - 16, 16, 12, h - 24, '#0c0c12'); R(x, w - 14, 12, 8, 6, '#0c0c12'); R(x, w - 15, 17, 9, 8, '#1a2232'); R(x, w - 14, 18, 3, 6, '#3a4a66');
    R(x, 10, 13, 22, 9, '#141a26'); R(x, 36, 13, 22, 9, '#141a26'); R(x, 11, 14, 4, 7, '#2a3448');
    R(x, 4, h - 14, w - 6, 4, '#16161e'); R(x, w - 6, h - 16, 4, 3, '#ffe6a8'); R(x, 2, h - 16, 3, 3, '#a01e2c');
    for (const px of [18, w - 26]) { R(x, px - 7, h - 12, 14, 12, '#060608'); R(x, px - 4, h - 9, 8, 6, '#2a2a32'); R(x, px - 1, h - 7, 2, 2, '#5a5a66'); }
    x.globalAlpha = 0.5; gangSymbol(x, 44, 28, 1, '#3a3442'); x.globalAlpha = 1;
  },
  candles(x, w) {
    for (let k = 0; k < 5; k++) { const px = 2 + k * 8 + (k % 2) * 2, hh = 4 + (k % 3); R(x, px, 8 - hh, 3, hh, '#efe4d8'); R(x, px, 8 - hh, 1, hh, '#fffaf0'); R(x, px + 1, 7 - hh, 1, 1, '#2a2020'); }
  },
  gateClosed(x, w, h) { gateFrame(x, w, h); for (let k = 4; k < w - 4; k += 4) R(x, k, 6, 2, h - 6, '#2a2e36'); R(x, 2, 18, w - 4, 2, '#2a2e36'); R(x, 2, 38, w - 4, 2, '#2a2e36'); R(x, w / 2 - 3, 26, 6, 7, '#7a5a2a'); R(x, w / 2 - 2, 28, 4, 3, '#3a2a12'); R(x, w / 2 - 1, 22, 2, 4, '#9a9aa6'); },
  gateOpen(x, w, h) { gateFrame(x, w, h); R(x, 2, 6, w - 4, h - 6, '#08060a'); for (let k = 0; k < 4; k++) R(x, 2 + k * 2, 6, 1, h - 6, '#2a2e36'); },
  sign(x, w, h) { R(x, w / 2 - 1, 10, 2, h - 10, '#141018'); R(x, 0, 0, w, 12, '#2a1630'); R(x, 1, 1, w - 2, 10, '#3a2244'); pixText(x, 'BECO', 7, 4, '#f2d6e8'); },
  photo(x) { R(x, 0, 0, 8, 4, '#e8e0d8'); R(x, 1, 1, 6, 2, '#3a3046'); R(x, 2, 1, 2, 2, '#c89a6a'); },
  roses(x, w) { const r = rng(5); for (let k = 0; k < 16; k++) { R(x, r() * w, 1 + r() * 4, 2, 1, r() < 0.7 ? '#b8203a' : '#e04a62'); } R(x, w / 2 - 3, 1, 6, 3, '#7a1424'); R(x, w / 2 - 1, 0, 2, 1, '#e04a62'); },
};
function gateFrame(x, w, h) { R(x, 0, 0, w, 6, '#141018'); R(x, 0, 0, 2, h, '#141018'); R(x, w - 2, 0, 2, h, '#141018'); R(x, 0, 0, w, 1, '#2a2632'); }

// draw a prop canvas with its base at world (wx, wy)
export function drawProp(ctx, kind, wx, wy, camX, camY, v = 0, alpha = 1) {
  const c = propCanvas(kind, v); const d = PROP[kind];
  const sx = Math.round((wx - d.ax - camX) * game.rs) / game.rs, sy = Math.round((wy - d.h - camY) * game.rs) / game.rs;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(c, sx, sy, d.w, d.h);
  if (alpha !== 1) ctx.globalAlpha = 1;
}
