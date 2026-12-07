// PROPS — stage objects that sit in the walkable band and are depth-sorted with characters.
// Painted once into HD canvases (2 canvas px per game px) and drawn by their base point.
import { game } from '../core/game.js';
import { makeCanvas, rng } from '../core/util.js';
import { pixText, gangSymbol, h as hd, hsh, shade, bevel, cyl, blob } from './scenery.js';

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
    // ornate cast-iron park lamp: fluted base, post with collars, scroll arm, glass lantern
    bevel(x, 4, h - 5, 8, 5, '#16121c', 1.8, 0.5); bevel(x, 5, h - 8, 6, 3, '#1a1622', 1.8, 0.5); bevel(x, 5.5, h - 14, 5, 6, '#14101a', 1.6, 0.5);
    for (let k = 6; k < 10; k += 1.5) R(x, k, h - 13, hd, 4, '#0a080e');
    cyl(x, 7, 14, 2, h - 28, '#141018');
    for (let y = 30; y < h - 14; y += 16) bevel(x, 6, y, 4, 1.5, '#1e1a26', 1.8, 0.5);
    for (let k = 0; k < 4; k += hd) { R(x, 9 + k, 15 + k * k * 0.4, hd, hd, '#141018'); R(x, 7 - k, 15 + k * k * 0.4, hd, hd, '#141018'); }
    bevel(x, 3, 11.5, 10, 2, '#1c1824', 1.8, 0.5);
    // lantern: frame, warm glass, bright mantle, roof and finial
    R(x, 4, 2.5, 8, 9, '#3a2a18'); R(x, 4.5, 3, 7, 8, '#ffd88a'); R(x, 5.5, 4, 5, 6, '#ffeab8'); R(x, 6.5, 5, 3, 3.5, '#fffaf0');
    R(x, 4, 2.5, hd, 9, '#100d16'); R(x, 11.5, 2.5, hd, 9, '#100d16'); R(x, 7.75, 2.5, hd, 9, 'rgba(16,13,22,.6)'); R(x, 4, 6.5, 8, hd, 'rgba(16,13,22,.4)');
    R(x, 3, 1, 10, 1.5, '#16121c'); R(x, 4, 0, 8, 1, '#1e1a26'); R(x, 4, 0, 8, hd, '#3a3446'); R(x, 7.5, -1, 1, 1, '#16121c');
    R(x, 4.5, 3, hd, 7, 'rgba(255,255,255,.5)');
  },
  bench(x, w, h) {
    // wooden slats with grain, cast-iron sides
    for (const y of [3.5, 6.5]) { R(x, 2, y, w - 4, 2.5, '#4a2e1e'); R(x, 2, y, w - 4, hd, '#7a5236'); R(x, 2, y + 2, w - 4, hd, '#22140c'); for (let k = 3; k < w - 4; k += 2.5) if (hsh(k * 2, y * 2, 1) < 0.4) R(x, k, y + 1, 1.5, hd, '#3a2416'); }
    for (const y of [10.5, 12.5]) { R(x, 0, y, w, 2, '#553522'); R(x, 0, y, w, hd, '#86603e'); R(x, 0, y + 1.5, w, hd, '#22140c'); }
    for (const px of [2, w - 5]) { cyl(x, px, 2, 3, h - 4, '#100d14'); R(x, px - 1, h - 2.5, 5, 2.5, '#0e0b12'); R(x, px - 1, h - 2.5, 5, hd, '#2a2434'); R(x, px - 0.5, 9.5, 4, 1, '#16121c'); }
    R(x, 1, h - 0.5, w - 2, hd, 'rgba(0,0,0,.4)');
  },
  fountain(x, w, h) {
    // two-tier stone fountain: coursed basin, rippling water, pedestal, upper bowl, jet
    const st = '#2c2636';
    for (let k = 2; k < w - 2; k += 6) bevel(x, k, h - 13, Math.min(6, w - 2 - k), 11, hsh(k, 1, 9) < 0.5 ? st : '#302a3a', 1.35, 0.55);
    bevel(x, 1, h - 15, w - 2, 2.5, '#3a3248', 1.5, 0.5); R(x, 2, h - 2, w - 4, 2, '#141018');
    R(x, 4, h - 13, w - 8, 2, '#24346a'); for (let k = 5; k < w - 6; k += 3) R(x, k + hsh(k, 2, 1), h - 13 + (k % 2) * hd, 1.5, hd, '#8aa8e8');
    for (let k = 6; k < w - 6; k += 7) R(x, k, h - 9, hd, 5, 'rgba(0,0,0,.3)');
    cyl(x, w / 2 - 3, h - 30, 6, 16, st); bevel(x, w / 2 - 4, h - 16, 8, 2, '#3a3248');
    bevel(x, w / 2 - 12, h - 32, 24, 4, '#322c3e', 1.5, 0.5); R(x, w / 2 - 10, h - 31.5, 20, 1, '#4a6ac0'); R(x, w / 2 - 9, h - 31.5, 18, hd, '#9ab8f0');
    R(x, w / 2 - 12, h - 28, 24, 1, 'rgba(120,150,230,.35)'); for (let k = -11; k < 12; k += 2) R(x, w / 2 + k, h - 27 + hsh(k, 3, 3) * 10, hd, 1.5, 'rgba(160,190,255,.45)'); // dripping sheet
    cyl(x, w / 2 - 1, h - 38, 2, 6, '#2e2838'); R(x, w / 2 - hd / 2, h - 41, hd, 3, 'rgba(190,210,255,.7)'); R(x, w / 2 - 1, h - 41.5, 2, hd, 'rgba(220,235,255,.6)');
  },
  cart(x, w, h) {
    // popcorn cart: scalloped striped canopy, glass box full of popcorn, enamel body, spoked wheels
    for (let k = 1; k < w - 1; k += 3) { const c = (k - 1) % 6 ? '#d8d0c8' : '#b8303c'; R(x, k, 2, 3, 6, c); R(x, k, 2, 3, hd, shade(c, 1.25)); blob(x, k + 1.5, 8, 1.5, 1, c, 0.5); }
    R(x, 1, 1, w - 2, 1, '#6a1a22'); R(x, 1, 9, w - 2, hd, 'rgba(0,0,0,.4)');
    cyl(x, 4, 9, 1.5, 12, '#2a2632'); cyl(x, w - 5.5, 9, 1.5, 12, '#2a2632');
    R(x, w / 2 - 1.5, 9, 3, 2.5, '#ffe6a8'); R(x, w / 2 - 1, 9.5, 2, 1.5, '#fffaf0');
    // glass box
    R(x, 5.5, 13, w - 11, 8, '#1a1416'); R(x, 6, 13.5, w - 12, 7, 'rgba(255,232,180,.22)');
    for (let k = 0; k < 60; k++) { const px = 6.5 + hsh(k, 1, 7) * (w - 14), py = 16 + hsh(k, 2, 7) * 4; R(x, px, py, 1, 1, hsh(k, 3, 7) < 0.5 ? '#fff2c8' : '#f6dc90'); R(x, px, py, hd, hd, '#ffffff'); }
    R(x, 6, 13.5, w - 12, hd, 'rgba(255,255,255,.5)'); R(x, 7, 14, hd, 6, 'rgba(255,255,255,.35)'); R(x, w / 2, 13.5, hd, 7, '#2a2632');
    // body
    bevel(x, 4, 20.5, w - 8, 12, '#4a2a52', 1.4, 0.5); R(x, 5, 22, w - 10, 9, '#3a2244'); R(x, 5, 22, w - 10, hd, '#6a4a7a');
    pixText(x, 'PIPOCA', 6, 24.5, '#f6c64e'); R(x, 5, 30.5, w - 10, hd, '#c8963a');
    R(x, w - 4, 22, 3, 1, '#5a5662'); R(x, w - 2, 22, 1, 6, '#5a5662');                         // push handle
    for (const px of [7, w - 9]) { blob(x, px + 1, h - 3, 3.2, 3.2, '#141018', 0.5); blob(x, px + 1, h - 3, 2.4, 2.4, '#3a3442', 0.5); for (let a = 0; a < 6; a++) R(x, px + 1 + Math.cos(a) * 1.6, h - 3 + Math.sin(a) * 1.6, hd, hd, '#141018'); R(x, px + 0.5, h - 3.5, 1, 1, '#8a8496'); }
  },
  bin(x, w, h) { bevel(x, 1, 2, w - 2, h - 2, '#1e2a24', 1.4, 0.5); bevel(x, 0, 1, w, 2, '#2a3a32', 1.5, 0.5); for (let k = 2; k < w - 1; k += 1.5) R(x, k, 4, hd, h - 6, '#16201c'); R(x, 1, h - 1, w - 2, 1, '#0a0e0c'); },
  dumpster(x, w, h) {
    // steel dumpster: ribbed body, lid, rust, sticker, casters, a bag poking out
    blob(x, 12, 4, 5, 3, '#0e0d12', 0.5); R(x, 9, 2.5, 3, hd, '#2a2832');
    bevel(x, 2, 6, w - 4, h - 8, '#1e3428', 1.35, 0.5);
    for (let k = 6; k < w - 6; k += 7) { R(x, k, 8, 1.5, h - 12, '#25402f'); R(x, k, 8, hd, h - 12, '#38583f'); R(x, k + 1.5, 8, hd, h - 12, '#10201a'); }
    for (let k = 0; k < 30; k++) { const px = 3 + hsh(k, 1, 4) * (w - 6), py = 8 + hsh(k, 2, 4) * (h - 12); R(x, px, py, hd + hsh(k, 3, 4), hd, '#4a2e1c'); }
    bevel(x, 0, 3, w, 4, '#16261e', 1.6, 0.5); R(x, 3, 3.5, w - 6, hd, '#3e5e4a');
    R(x, 10, 12, 10, 6, '#c8c0a0'); R(x, 10, 12, 10, hd, '#e8e0c8'); R(x, 11, 13.5, 8, hd, '#2a2a2a'); R(x, 11, 15, 6, hd, '#2a2a2a'); R(x, 11, 16.5, 7, hd, '#a02a2a');
    for (const px of [4, w - 8]) { R(x, px, h - 2.5, 4, 2.5, '#0a0a0c'); blob(x, px + 2, h - 1.2, 1.4, 1.2, '#2a2a30', 0.5); }
  },
  crates(x, w, h) {
    // wooden crates: planks with grain, dark gaps, nailed corner braces, a stencil
    const box = (px, py, s) => {
      R(x, px, py, s, s, '#1a120a');
      for (let k = 0; k < s - 1; k += 3.5) { const c = shade('#3e2c1a', 0.85 + hsh(px + k * 2, py, 1) * 0.3); R(x, px + hd, py + hd + k, s - 1, 3, c); R(x, px + hd, py + hd + k, s - 1, hd, shade(c, 1.35)); for (let g = 2; g < s - 2; g += 3) if (hsh(g * 2, k + py, 3) < 0.5) R(x, px + g, py + 1.5 + k, 2, hd, shade(c, 0.75)); }
      R(x, px, py, 1.5, s, '#4a3420'); R(x, px + s - 1.5, py, 1.5, s, '#2e2012'); R(x, px, py, s, 1.5, '#4a3420'); R(x, px, py + s - 1.5, s, 1.5, '#2e2012');
      for (const [a, b2] of [[0.5, 0.5], [s - 1, 0.5], [0.5, s - 1], [s - 1, s - 1]]) R(x, px + a, py + b2, hd, hd, '#8a8490');
    };
    box(1, h - 14, 14); box(15, h - 14, 14); box(8, h - 26, 12);
    x.globalAlpha = 0.55; pixText(x, 'P7', 4, h - 9, '#c8b890', 0.75); x.globalAlpha = 1;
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
