// HD RENDERING — the canvas runs at RS (render scale) device pixels per world pixel (2 = "Qualidade", 1 = "Desempenho").
// World logic stays in world pixels; HD art is authored at 2x and drawn at half size, so it shows full detail.
// Gui and Fê use the hand-drawn sprite sheets (assets/img/spr_*.png); outfits are recoloured from them and
// poses (attack, block, dodge, kneel...) are built from the base frames.
import { game } from '../core/game.js';
import { makeCanvas, hexToRgb } from '../core/util.js';

// ---------------------------------------------------------------- blit helpers
/** Draw an image at world size. HD images (img.hd = 2) are halved; on RS 1 they are smoothed down instead of decimated. */
export function blit(ctx, img, x, y, w, h) {
  const k = img.hd || 1; w = w ?? img.width / k; h = h ?? img.height / k;
  if (k > 1 && game.rs < 2) { const lo = lowRes(img); ctx.drawImage(lo, x, y, w, h); return; }
  ctx.drawImage(img, x, y, w, h);
}
const lowCache = new WeakMap();
function lowRes(img) {
  let c = lowCache.get(img); if (c) return c;
  const k = img.hd || 2; const [cv, x] = makeCanvas(Math.ceil(img.width / k), Math.ceil(img.height / k));
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, cv.width, cv.height);
  // re-harden alpha so sprites keep crisp silhouettes
  const d = x.getImageData(0, 0, cv.width, cv.height); const a = d.data; for (let i = 3; i < a.length; i += 4) a[i] = a[i] > 110 ? 255 : 0; x.putImageData(d, 0, 0);
  lowCache.set(img, cv); return cv;
}
/** HD canvas factory: fn draws in HD pixels (w*2 x h*2). */
export function hdCanvas(w, h, fn) { const [c, x] = makeCanvas(w * 2, h * 2); fn(x, (px, py, pw, ph, col) => { x.fillStyle = col; x.fillRect(px, py, pw, ph); }); c.hd = 2; return c; }

// ---------------------------------------------------------------- Scale2x (EPX) for procedural sprites
const s2Cache = new WeakMap();
export function scale2x(src) {
  let c = s2Cache.get(src); if (c) return c;
  const w = src.width, h = src.height; const sx = src.getContext('2d').getImageData(0, 0, w, h).data;
  const [cv, x] = makeCanvas(w * 2, h * 2); const out = x.createImageData(w * 2, h * 2); const o = new Uint32Array(out.data.buffer); const s = new Uint32Array(sx.buffer.slice(0));
  const P = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : s[j * w + i]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = s[j * w + i], A = P(i, j - 1), B = P(i + 1, j), C = P(i - 1, j), D = P(i, j + 1);
    let e0 = p, e1 = p, e2 = p, e3 = p;
    if (C === A && C !== D && A !== B) e0 = A; if (A === B && A !== C && B !== D) e1 = B; if (D === C && D !== B && C !== A) e2 = C; if (B === D && B !== A && D !== C) e3 = D;
    const k = j * 2 * w * 2 + i * 2; o[k] = e0; o[k + 1] = e1; o[k + w * 2] = e2; o[k + w * 2 + 1] = e3;
  }
  x.putImageData(out, 0, 0); cv.hd = 2; s2Cache.set(src, cv); return cv;
}

// ---------------------------------------------------------------- hero sprite sheets
const SHEETS = {
  gui: { src: 'assets/img/spr_gui.png', cw: 31, ch: 62, cols: 4, col: { 0: 0, 1: 2, 3: 3 } },
  fe: { src: 'assets/img/spr_fe.png', cw: 32, ch: 62, cols: 3, col: { 0: 0, 1: 1, 3: 2 } },
};
// outfit recolours over the base art (classes: top / pants / shoes)
const OUTFITS = {
  gui_casual: { base: 'gui' },
  gui_sombrio: { base: 'gui', shoes: '#c4303a', top: '#121016' },
  gui_formal: { base: 'gui', top: '#1c1b24', pants: '#1c1b24', shoes: '#1a1a1f', shirt: '#ece8f0', tie: '#7a1630' },
  gui_urbano: { base: 'gui', top: '#5f636e', pants: '#46492f', zip: '#e8e4dc' },
  gui_invest: { base: 'gui', top: '#7a5a38', pants: '#2e2a26', shoes: '#4a3424', belt: '#3a2a1a' },
  gui_especial: { base: 'gui', top: '#55308a', pants: '#211b38', shoes: '#ff8fc0', zip: '#ff8fc0' },
  gui_casamento: { base: 'gui', top: '#121216', pants: '#121216', shoes: '#0d0d10', shirt: '#f4f0f6', bow: '#0b0b0e', flower: '#ff9cc2' },
  fe_casual: { base: 'fe' }, fe_worried: { base: 'fe' }, fe_closed: { base: 'fe' },
  fe_dress: { base: 'fe', gown: '#6a1e36' },
  fe_bride: { base: 'fe', gown: '#f2eef4', veil: true },
};
const imgs = {}; let loaded = false;
export function heroArtReady() { return loaded; }
export function loadHeroArt() {
  return Promise.all(Object.entries(SHEETS).map(([k, s]) => new Promise((res) => { const im = new Image(); im.onload = () => { imgs[k] = im; res(); }; im.onerror = () => res(); im.src = s.src; })))
    .then(() => { loaded = !!(imgs.gui && imgs.fe); });
}
export function isHeroLook(look) { return loaded && look && !!OUTFITS[look.key]; }

// base frame (one cell, cropped to opaque bounds, feet on the last row)
const baseCache = new Map();
function baseFrame(look, dir, row) {
  const o = OUTFITS[look.key]; const S = SHEETS[o.base]; const col = S.col[dir === 2 ? 1 : dir];
  const k = look.key + dir + row; let c = baseCache.get(k); if (c) return c;
  const [cv, x] = makeCanvas(S.cw, S.ch); x.drawImage(imgs[o.base], col * S.cw, row * S.ch, S.cw, S.ch, 0, 0, S.cw, S.ch);
  if (o.top || o.pants || o.shoes || o.gown) recolor(x, S, o, dir);
  if (dir !== 3) details(x, S, o, dir);
  if (dir === 2) { const [m, mx] = makeCanvas(S.cw, S.ch); mx.translate(S.cw, 0); mx.scale(-1, 1); mx.drawImage(cv, 0, 0); c = m; } else c = cv;
  baseCache.set(k, c); return c;
}
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
function bounds(d, w, h) { let y0 = h, y1 = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 0) { if (j < y0) y0 = j; if (j > y1) y1 = j; } return [y0, y1]; }
function recolor(x, S, o, dir) {
  const w = S.cw, h = S.ch; const img = x.getImageData(0, 0, w, h); const d = img.data; const [y0, y1] = bounds(d, w, h); const H = y1 - y0 + 1;
  const isFe = o.base === 'fe';
  const neck = y0 + H * (isFe ? 0.44 : 0.46), waist = y0 + H * (isFe ? 0.6 : 0.69), feet = y0 + H * 0.9;
  const paint = (i, col, l, ref) => { const [r, g, b] = hexToRgb(col); const k = o.gown ? Math.min(1.1, 0.74 + 0.3 * l / ref) : Math.max(0.45, Math.min(1.9, (l + 6) / (ref + 6))); d[i] = Math.min(255, r * k); d[i + 1] = Math.min(255, g * k); d[i + 2] = Math.min(255, b * k); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const p = (j * w + i) * 4; if (d[p + 3] === 0) continue;
    const r = d[p], g = d[p + 1], b = d[p + 2]; const l = lum(r, g, b); const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (l < 13 && j > neck) continue; // keep outline
    const warm = r - b > 34 && l > 70; // skin / blonde hair stay
    if (j >= feet && l > 120 && sat < 50) { if (o.shoes) paint(p, o.shoes, l, 200); else if (o.gown) paint(p, o.gown, l, 210); continue; }
    const blonde = warm && g / Math.max(1, r) > 0.76 && b / Math.max(1, r) < 0.6;
    if (o.gown && warm && !blonde && j > neck + 2) { paint(p, o.gown, l * 0.85, 150); continue; } // gown covers skin (sleeves/gloves)
    if (warm || j < neck) continue;
    if (l > 95 && !isFe) continue; // hoodie strings etc.
    if (isFe && sat > 26 && b > r) continue; // blue hair tips
    if (j < waist) { const c = o.top || o.gown; if (c) paint(p, c, l, 34); }
    else { const c = o.pants || o.gown; if (c) paint(p, c, l, 38); }
  }
  x.putImageData(img, 0, 0);
  if (o.gown) gown(x, S, o, y0, H, dir);
}
function gown(x, S, o, y0, H, dir) {
  const w = S.cw, h = S.ch; const img = x.getImageData(0, 0, w, h); const d = img.data; const top = Math.floor(y0 + H * 0.58), bot = y0 + H - 1;
  const [r, g, b] = hexToRgb(o.gown); const set = (i, j, k) => { const p = (j * w + i) * 4; d[p] = r * k; d[p + 1] = g * k; d[p + 2] = b * k; d[p + 3] = 255; };
  let L = 99, R = -1; for (let i = 0; i < w; i++) if (d[(top * w + i) * 4 + 3]) { L = Math.min(L, i); R = Math.max(R, i); }
  if (R < 0) return;
  for (let j = top; j <= bot; j++) {
    const t = (j - top) / (bot - top || 1); const sp = Math.round(t * (dir === 0 || dir === 3 ? 4 : 3));
    const l = Math.max(0, L + 1 - sp), rr = Math.min(w - 1, R - 1 + sp);
    for (let i = l; i <= rr; i++) {
      const p = (j * w + i) * 4; const pr = d[p], pg = d[p + 1], pb = d[p + 2]; const pl = lum(pr, pg, pb);
      if (d[p + 3] && ((pr - pb > 34 && pl > 70 && pg / Math.max(1, pr) > 0.76 && pb / Math.max(1, pr) < 0.6) || (pb > pr + 8 && pl > 40))) continue; // hair stays over the gown
      const edge = i === l || i === rr; const fold = (i - l) % 4 === 1 ? 0.88 : 1; set(i, j, edge ? 0.62 : (0.82 + 0.18 * (1 - t)) * fold);
    }
    for (const i of [Math.max(0, l - 1), Math.min(w - 1, rr + 1)]) { const p = (j * w + i) * 4; if (!d[p + 3]) { d[p] = 10; d[p + 1] = 8; d[p + 2] = 14; d[p + 3] = 220; } }
  }
  for (let i = 0; i < w; i++) { const p = ((bot + 1) * w + i) * 4; if (bot + 1 < h && d[(bot * w + i) * 4 + 3]) { d[p] = 10; d[p + 1] = 8; d[p + 2] = 14; d[p + 3] = 220; } }
  x.putImageData(img, 0, 0);
}
function details(x, S, o, dir) {
  const w = S.cw, h = S.ch; const d = x.getImageData(0, 0, w, h).data; const [y0, y1] = bounds(d, w, h); const H = y1 - y0 + 1;
  const neck = Math.round(y0 + H * 0.47); const cx = Math.round(w / 2) - (dir === 1 ? 2 : 0);
  const P = (px, py, pw, ph, col) => { x.fillStyle = col; x.fillRect(px, py, pw, ph); };
  if (dir === 0) {
    if (o.shirt) { P(cx - 2, neck, 4, 1, o.shirt); P(cx - 1, neck + 1, 2, 5, o.shirt); }
    if (o.tie) { P(cx, neck + 1, 1, 6, o.tie); P(cx - 1, neck + 1, 1, 1, o.tie); }
    if (o.bow) { P(cx - 2, neck + 1, 2, 2, o.bow); P(cx + 1, neck + 1, 2, 2, o.bow); P(cx, neck + 1, 1, 1, '#2a2a30'); }
    if (o.flower) { P(cx - 5, neck + 3, 2, 2, o.flower); P(cx - 4, neck + 2, 1, 1, '#fff'); }
    if (o.zip) P(cx, neck + 1, 1, Math.round(H * 0.2), o.zip);
  } else if (dir === 1) {
    if (o.shirt) P(cx - 3, neck, 2, 4, o.shirt);
    if (o.flower) P(cx, neck + 3, 2, 2, o.flower);
  }
  if (o.belt) P(Math.round(w / 2) - 6, Math.round(y0 + H * 0.68), 12, 1, o.belt);
  if (o.veil) { // tiara + veil
    x.globalAlpha = 0.9; P(cx - 4, y0 + 2, 8, 1, '#fff6d8'); P(cx - 1, y0 + 1, 2, 1, '#ffffff');
    x.globalAlpha = 0.38; x.fillStyle = '#ffffff'; x.fillRect(Math.round(w / 2) - 10, y0 + 3, 3, Math.round(H * 0.6)); x.fillRect(Math.round(w / 2) + 7, y0 + 3, 3, Math.round(H * 0.6)); x.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- posed frames
export const HERO_BOX = { w: 76, h: 70, fx: 38, fy: 68 }; // HD canvas; feet anchor (fx, fy)
const poseCache = new Map();
export function heroFrame(look, dir, pose, frame) {
  const k = look.key + '|' + dir + '|' + pose + '|' + frame; let c = poseCache.get(k); if (c) return c;
  c = buildPose(look, dir, pose, frame); c.hd = 2; poseCache.set(k, c); return c;
}
export function clearHeroCache() { poseCache.clear(); baseCache.clear(); }

function buildPose(look, dir, pose, f) {
  const B = HERO_BOX; const [c, x] = makeCanvas(B.w, B.h);
  const walk = pose === 'walk' || pose === 'run';
  const row = walk && (f === 1 || f === 3) ? 1 : 0;
  let base = baseFrame(look, dir, row);
  if (walk && f === 3 && (dir === 0 || dir === 3)) { const [m, mx] = makeCanvas(base.width, base.height); mx.translate(base.width, 0); mx.scale(-1, 1); mx.drawImage(base, 0, 0); base = m; }
  const bw = base.width, bh = base.height; const fwd = dir === 1 ? -1 : dir === 2 ? 1 : 0; const vert = dir === 0 ? 1 : dir === 3 ? -1 : 0;
  const put = (img, dx = 0, dy = 0) => x.drawImage(img, Math.round(B.fx - bw / 2 + dx), Math.round(B.fy - bh + 1 + dy));
  const skin = OUTFITS[look.key].base === 'gui' ? '#c98a5c' : '#e8b493';
  const O = OUTFITS[look.key]; const sleeve = O.top || O.gown || (O.base === 'gui' ? '#1c1a22' : '#1a181e');
  const fist = (px, py, s = 5) => { x.fillStyle = '#0a080e'; x.fillRect(px - 1, py - 1, s + 2, s + 1); x.fillStyle = skin; x.fillRect(px, py, s, s - 1); x.fillStyle = 'rgba(255,255,255,.4)'; x.fillRect(px, py, s, 1); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(px, py + s - 2, s, 1); };
  const arm = (x0, y0, x1, y1) => { x.strokeStyle = '#0a080e'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); x.strokeStyle = sleeve; x.lineWidth = 3; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); };
  const punch = (big) => { const s = big ? 6 : 5; const sy = handY - (dir === 3 ? 10 : dir === 0 ? -2 : 5);
    if (dir === 0) { arm(B.fx + 5, handY - 8, B.fx + 4, handY + 6); fist(B.fx + 2, handY + 6, s); }
    else if (dir === 3) { arm(B.fx + 5, handY - 6, B.fx + 5, handY - 16); fist(B.fx + 3, handY - 20, s); }
    else { const ex = B.fx + fwd * (bw / 2 + (big ? 8 : 5)); arm(B.fx + fwd * 2, sy, ex, sy); fist(fwd > 0 ? ex : ex - s, sy - Math.floor(s / 2), s); } };
  const handY = B.fy - Math.round(bh * 0.36);
  switch (pose) {
    case 'attack': case 'heavy': {
      const wind = pose === 'heavy' && f === 0; const lean = wind ? -2 : pose === 'heavy' ? 4 : 2;
      if (dir === 0 || dir === 3) { put(base, 0, vert * lean * 0.5); if (!wind) punch(pose === 'heavy'); }
      else { x.save(); x.translate(B.fx, B.fy); x.rotate(fwd * (wind ? -0.08 : 0.1)); x.translate(-B.fx, -B.fy); put(base, fwd * lean, 0); x.restore(); if (!wind) { x.save(); x.translate(fwd * lean, 0); punch(pose === 'heavy'); x.restore(); } }
      break;
    }
    case 'block': {
      put(base, -fwd, 0);
      if (dir !== 3) { const y = handY - 9; if (dir === 0) { arm(B.fx - 8, y + 6, B.fx + 2, y); arm(B.fx + 8, y + 6, B.fx - 2, y); fist(B.fx - 7, y - 3); fist(B.fx + 2, y - 3); } else { const px = B.fx + fwd * 7; arm(B.fx, y + 8, px, y); fist(px - 2, y - 5); } }
      break;
    }
    case 'dodge': { x.save(); x.translate(B.fx, B.fy); x.rotate(fwd * 0.35 + (dir === 3 ? 0 : 0)); x.scale(1.06, 0.82); x.translate(-B.fx, -B.fy); put(base); x.restore(); break; }
    case 'hurt': { x.save(); x.translate(B.fx, B.fy); x.rotate(-(fwd || 1) * 0.14); x.translate(-B.fx, -B.fy); put(base, -fwd * 2, 1); x.restore(); break; }
    case 'dead': { const side = baseFrame(look, 1, 0); x.save(); x.translate(B.fx, B.fy - 3); x.rotate(-Math.PI / 2); x.drawImage(side, -side.width / 2 - 6, -side.height / 2 + 4); x.restore(); break; }
    case 'victory': { put(base, 0, -1); const vx = B.fx + (dir === 1 ? -7 : 7); arm(vx, B.fy - bh * 0.6, vx, B.fy - bh + 2); fist(vx - 3, B.fy - bh - 3, 6); break; }
    case 'kneel': {
      const sb = baseFrame(look, dir === 0 || dir === 3 ? 1 : dir, 0); const W = sb.width, Hh = sb.height; const cut = Math.round(Hh * 0.62); const drop = 9;
      const ox = Math.round(B.fx - W / 2), oy = B.fy - Hh + 1; const f2 = dir === 2 ? 1 : -1;
      x.drawImage(sb, 0, cut, W, Hh - cut, ox - f2 * 3, oy + cut + drop * 0.55, W, Hh - cut - drop * 0.55); // legs folded
      x.drawImage(sb, 0, 0, W, cut, ox, oy + drop, W, cut);
      const bx = B.fx + f2 * (W / 2 + 1) - (f2 < 0 ? 7 : 0), by = oy + drop + Math.round(cut * 0.72);
      x.fillStyle = '#0a080e'; x.fillRect(bx - 1, by - 1, 9, 8); x.fillStyle = '#8a1a36'; x.fillRect(bx, by, 7, 6); x.fillStyle = '#c03050'; x.fillRect(bx, by, 7, 2); x.fillStyle = '#5a0a20'; x.fillRect(bx, by + 2, 7, 1); x.fillStyle = '#fff6c0'; x.fillRect(bx + 2, by - 3, 3, 3); x.fillStyle = '#ffffff'; x.fillRect(bx + 3, by - 4, 1, 1);
      break;
    }
    default: put(base, 0, walk && (f === 1 || f === 3) ? -1 : 0);
  }
  return c;
}

// small UI previews (skin cards, save slots)
export function heroPreview(look, scale = 3, dir = 0) {
  const f = heroFrame(look, dir, 'idle', 0); const [c, x] = makeCanvas(Math.round(f.width / 2 * scale), Math.round(f.height / 2 * scale)); x.imageSmoothingEnabled = false; x.drawImage(f, 0, 0, c.width, c.height); return c;
}
