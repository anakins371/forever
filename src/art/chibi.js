// CHIBI HD — procedural characters drawn in the same style and scale as the hand-drawn Gui/Fê sheet:
// 32x64 HD cell, big head (~40%), voluminous hair with strands, eyes with highlights, 1px dark outline,
// 3-tone shading, chunky sneakers. dir: 0 front, 1 left, 3 back (2 = mirrored 1). row: 0 idle, 1 step.
import { makeCanvas, shade, hexToRgb } from '../core/util.js';

export const CW = 32, CH = 64;
const OUT = '#0a080e';
const cache = new Map();

export function chibiFrame(look, dir, row = 0) {
  const k = look.key + '|' + dir + '|' + row; let c = cache.get(k); if (c) return c;
  const d = dir === 2 ? 1 : dir;
  const [cv, x] = makeCanvas(CW, CH);
  const P = (px, py, w, h, col) => { if (!col || w <= 0 || h <= 0) return; x.fillStyle = col; x.fillRect(Math.round(px), Math.round(py), Math.round(w), Math.round(h)); };
  draw(P, x, look, d, row);
  volume(x);
  outline(x);
  if (dir === 2) { const [m, mx] = makeCanvas(CW, CH); mx.translate(CW, 0); mx.scale(-1, 1); mx.drawImage(cv, 0, 0); c = m; } else c = cv;
  cache.set(k, c); return c;
}

// soft rim shading: pixels on the silhouette's right/bottom edge darken, left/top edge lighten (rounded look like the hero sheet)
function volume(x) {
  const img = x.getImageData(0, 0, CW, CH); const d = img.data; const o = new Uint8ClampedArray(d);
  const a = (i, j) => (i < 0 || j < 0 || i >= CW || j >= CH ? 0 : d[(j * CW + i) * 4 + 3]);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    if (!a(i, j)) continue; const p = (j * CW + i) * 4; let k = 1;
    if (!a(i + 1, j) || !a(i, j + 1)) k = 0.8; else if (!a(i - 1, j) || !a(i, j - 1)) k = 1.08;
    if (k !== 1) { o[p] = Math.min(255, d[p] * k); o[p + 1] = Math.min(255, d[p + 1] * k); o[p + 2] = Math.min(255, d[p + 2] * k); }
  }
  img.data.set(o); x.putImageData(img, 0, 0);
}
// filled ellipse, row by row
function E(P, ex, ey, rx, ry, col) { for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.5) * (ry + 0.5))))); if (w > 0) P(ex - w, ey + j, w * 2, 1, col); } }

function outline(x) {
  const img = x.getImageData(0, 0, CW, CH); const d = img.data; const o = new Uint8ClampedArray(d); const [r, g, b] = hexToRgb(OUT);
  const a = (i, j) => (i < 0 || j < 0 || i >= CW || j >= CH ? 0 : d[(j * CW + i) * 4 + 3]);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    if (a(i, j)) continue;
    if (a(i - 1, j) || a(i + 1, j) || a(i, j - 1) || a(i, j + 1)) { const p = (j * CW + i) * 4; o[p] = r; o[p + 1] = g; o[p + 2] = b; o[p + 3] = 255; }
  }
  img.data.set(o); x.putImageData(img, 0, 0);
}

// ------------------------------------------------------------------ main
function draw(P, x, L, d, row) {
  const big = L.big ? 1 : 0; const cx = 16;
  const walk = row === 1;
  const bun = L.hairStyle === 'bun' ? 2 : 0;
  const hy = 2 + bun; // head top
  const skin = L.skin, skinD = shade(skin, -0.2), skinL = shade(skin, 0.12), skinDD = shade(skin, -0.38);
  const torsoY = hy + 26, legY = torsoY + 16, footY = 56;
  const tw = 7 + big * 3; // torso half width (front)

  // back layer hair (long hair behind body)
  backHair(P, L, d, hy, cx);
  if (L.hairStyle === 'ponytail' && d === 1) { const hc = L.hair; P(cx + 8, hy + 10, 4, 14, hc); P(cx + 9, hy + 10, 1, 12, shade(hc, 0.2)); P(cx + 11, hy + 12, 1, 12, shade(hc, -0.3)); }

  // ---------- legs + shoes ----------
  legs(P, L, d, walk, cx, legY, footY, big);
  // ---------- torso + arms ----------
  torso(P, L, d, walk, cx, torsoY, legY, tw, big);
  // ---------- head ----------
  head(P, L, d, hy, cx);
}

function legs(P, L, d, walk, cx, legY, footY, big) {
  const pants = L.pants, pD = shade(pants, -0.3), pL = shade(pants, 0.14);
  const gown = L.pantsStyle === 'gown' || L.topStyle === 'dress';
  const shoes = L.shoes, sD = shade(shoes, -0.35), sole = shade(shoes, -0.6);
  const bw = big ? 1 : 0;
  if (gown) {
    for (let i = 0; i < footY - legY + 2; i++) { const w = 14 + bw * 4 + Math.floor(i * 0.55) * 2; const c = i % 4 === 2 ? shade(pants, -0.1) : pants; P(cx - w / 2, legY - 2 + i, w, 1, c); P(cx - w / 2, legY - 2 + i, 1, 1, pL); P(cx + w / 2 - 2, legY - 2 + i, 2, 1, pD); }
    P(cx - 5, footY + 3, 4, 2, shoes); P(cx + 1, footY + 3, 4, 2, shoes);
    return;
  }
  if (d === 1) { // side: two legs, step = apart
    const sp = walk ? 3 : 0;
    const leg = (lx, col, scol) => { P(lx, legY, 5, footY - legY, col); P(lx + 4, legY, 1, footY - legY, pD); shoe(P, lx - 2, footY, 7, scol, sD, sole, true); };
    leg(cx - 2 + sp, pD, sD); leg(cx - 3 - sp, pants, shoes);
    if (L.pantsStyle === 'ripped') P(cx - 2 - sp, legY + 5, 2, 1, L.skin);
    return;
  }
  const lo = walk ? -1 : 0, ro = walk ? 1 : 0;
  const lx = cx - 6 - bw, rx = cx + 1 + bw;
  P(lx, legY, 5, footY - legY + lo, pants); P(rx, legY, 5, footY - legY + ro, pants);
  P(lx, legY, 1, footY - legY, pL); P(rx + 4, legY, 1, footY - legY, pD); P(cx - 1, legY, 2, 3, pD);
  if (L.pantsStyle === 'ripped') { P(lx + 1, legY + 4, 3, 1, L.skin); P(rx + 2, legY + 7, 2, 1, L.skin); }
  if (L.pantsStyle === 'suit') { P(lx + 2, legY, 1, footY - legY, shade(pants, 0.08)); P(rx + 2, legY, 1, footY - legY, shade(pants, 0.08)); }
  if (L.pantsStyle === 'skirt') { P(cx - 7 - bw, legY - 1, 14 + bw * 2, 6, pants); P(cx - 7 - bw, legY + 4, 14 + bw * 2, 1, pD); P(lx + 1, legY + 5, 3, footY - legY - 5, L.skin); P(rx + 1, legY + 5, 3, footY - legY - 5, L.skin); }
  if (d === 3) { shoe(P, lx - 1, footY + lo, 6, shoes, sD, sole, false, true); shoe(P, rx, footY + ro, 6, shoes, sD, sole, false, true); }
  else { shoe(P, lx - 1, footY + lo, 6, shoes, sD, sole); shoe(P, rx, footY + ro, 6, shoes, sD, sole); }
}
function shoe(P, x0, y0, w, c, cD, sole, side = false, back = false) {
  P(x0, y0, w, 4, c); P(x0, y0 + 3, w, 1, sole); P(x0, y0, w, 1, shade(c, 0.2));
  if (side) { P(x0, y0 + 1, 2, 2, shade(c, 0.1)); P(x0 + w - 2, y0, 2, 3, cD); }
  else if (!back) { P(x0 + 1, y0 + 1, w - 2, 1, cD); P(x0 + 2, y0 + 1, 1, 1, shade(c, 0.3)); }
  else P(x0 + 1, y0, w - 2, 2, cD);
}

function torso(P, L, d, walk, cx, ty, legY, tw, big) {
  const top = L.top, tD = shade(top, -0.3), tL = shade(top, 0.16), tDD = shade(top, -0.5);
  const st = L.topStyle; const acc = L.accent || tL;
  const skin = L.skin, skinD = shade(skin, -0.2);
  const armCol = st === 'tank' ? skin : st === 'vest' ? (L.accent || top) : top; const armD = shade(armCol, -0.28);
  const sw = walk ? 1 : 0;
  if (d === 1) {
    const w = 10 + big * 4, x0 = cx - w / 2;
    P(x0, ty + 1, w, legY - ty, top); P(x0, ty, w - 2, 1, top); P(x0 + w - 2, ty + 1, 2, legY - ty, tD); P(x0, ty + 1, 1, legY - ty - 1, tL);
    if (st === 'coat') { P(x0 - 1, ty + 4, w + 2, 18, top); P(x0 + w - 1, ty + 4, 2, 18, tD); P(x0, legY - 2, w, 1, acc); }
    if (st === 'hoodie') { P(x0 + w - 4, ty, 4, 5, tD); P(x0 + 1, ty + 2, 1, 5, acc); }
    if (st === 'suit' || st === 'tux') { P(x0, ty + 1, 3, 6, '#ece8f0'); P(x0 + 1, ty + 2, 1, 5, acc); }
    if (st === 'vest') { P(x0 + 1, ty + 2, w - 3, 10, top); P(x0, ty + 1, 2, 12, acc); }
    if (st === 'dress') P(x0, legY - 3, w, 3, shade(top, -0.1));
    if (L.belt) P(x0, legY - 2, w, 1, L.belt);
    // front arm (swing)
    const ax = cx - 2 - sw * 2; P(ax, ty + 2, 4, 12, armCol); P(ax + 3, ty + 2, 1, 12, armD); P(ax, ty + 14, 4, 3, skin); P(ax + 3, ty + 14, 1, 3, skinD);
    if (st === 'tank') P(ax, ty + 2, 4, 2, top);
    return;
  }
  const x0 = cx - tw, w = tw * 2;
  // body
  P(x0 + 1, ty, w - 2, 1, top); P(x0, ty + 1, w, legY - ty, top);
  P(x0, ty + 1, 1, legY - ty - 1, tL); P(x0 + w - 2, ty + 1, 2, legY - ty, tD); P(x0, legY - 1, w, 1, tD);
  if (st === 'coat') { P(x0 - 1, ty + 3, w + 2, 20, top); P(x0 - 1, ty + 3, 1, 20, tL); P(x0 + w - 1, ty + 3, 2, 20, tD); P(cx - 1, ty + 4, 1, 19, tDD); P(x0, legY - 3, w, 2, acc); P(x0 - 1, ty + 22, w + 2, 1, tDD); }
  if (d === 0) {
    if (st === 'hoodie') { P(cx - 5, ty, 10, 3, tD); P(cx - 4, ty, 8, 1, tDD); P(cx - 3, ty + 2, 1, 6, acc); P(cx + 2, ty + 2, 1, 6, acc); P(cx - 3, ty + 8, 1, 1, shade(acc, -0.3)); P(cx + 2, ty + 8, 1, 1, shade(acc, -0.3)); P(cx - 5, ty + 10, 10, 1, tD); P(cx - 5, ty + 10, 1, 4, tD); P(cx + 4, ty + 10, 1, 4, tD); }
    if (st === 'jacket') { P(cx - 2, ty + 1, 4, legY - ty - 1, acc); P(cx - 2, ty + 1, 1, legY - ty - 1, shade(acc, -0.2)); P(cx - 3, ty + 1, 1, legY - ty - 1, tDD); P(cx + 2, ty + 1, 1, legY - ty - 1, tDD); P(cx - 5, ty, 3, 3, tL); P(cx + 2, ty, 3, 3, tD); }
    if (st === 'suit' || st === 'tux') { P(cx - 2, ty, 4, 7, '#ece8f0'); P(cx - 3, ty, 1, 8, tL); P(cx + 2, ty, 1, 8, tL); P(cx - 4, ty + 1, 1, 7, tDD); P(cx + 3, ty + 1, 1, 7, tDD);
      if (st === 'tux') { P(cx - 2, ty + 1, 2, 2, acc); P(cx + 1, ty + 1, 2, 2, acc); P(cx, ty + 1, 1, 1, shade(acc, 0.3)); P(cx - 6, ty + 4, 2, 2, '#ff9cc2'); }
      else { P(cx - 1, ty + 1, 2, 7, acc); P(cx - 1, ty + 1, 2, 1, shade(acc, 0.3)); }
      P(cx, ty + 10, 1, 1, tDD); P(cx, ty + 13, 1, 1, tDD); }
    if (st === 'vest') { P(cx - 1, ty, 2, legY - ty, acc); P(cx - 3, ty + 4, 1, 1, tDD); P(cx + 2, ty + 4, 1, 1, tDD); P(x0 + 2, ty + 9, 3, 2, tD); P(x0 + w - 5, ty + 9, 3, 2, tD); }
    if (st === 'tank') { P(cx - 4, ty, 8, 3, skin); P(cx - 3, ty + 3, 6, 1, skinD); P(x0, ty, 2, 2, skin); P(x0 + w - 2, ty, 2, 2, skin); }
    if (st === 'dress') { P(cx - 4, ty, 8, 2, skin); P(cx - 4, ty + 2, 8, 1, tL); }
  } else { // back
    if (st === 'hoodie') { P(cx - 6, ty, 12, 6, tL); P(cx - 5, ty + 5, 10, 1, tD); }
    if (st === 'coat' || st === 'suit' || st === 'tux') { P(cx - 4, ty, 8, 2, tL); P(cx, ty + 6, 1, legY - ty - 6, tD); }
    if (st === 'tank') { P(cx - 4, ty, 8, 2, skin); }
  }
  if (L.belt) P(x0, legY - 2, w, 1, L.belt);
  // arms
  const arm = (ax, off) => { P(ax, ty + 1 + off, 3, 12, armCol); P(ax + 2, ty + 1 + off, 1, 12, armD); P(ax, ty + 1 + off, 1, 2, shade(armCol, 0.15)); P(ax, ty + 13 + off, 3, 3, skin); P(ax + 2, ty + 13 + off, 1, 3, skinD); if (st === 'tank') P(ax, ty + 1 + off, 3, 2, top); };
  arm(x0 - 3, sw); arm(x0 + w, -sw);
}

function head(P, L, d, hy, cx) {
  const skin = L.skin, sD = shade(skin, -0.18), sDD = shade(skin, -0.36), sL = shade(skin, 0.12);
  const hs = L.hairStyle;
  // neck
  P(cx - 2, hy + 23, 4, 4, sD);
  if (d === 3) { backHead(P, L, hy, cx); return; }
  if (d === 0) {
    // face
    E(P, cx, hy + 14, 9, 8, skin); P(cx - 9, hy + 11, 18, 7, skin); P(cx - 7, hy + 22, 14, 1, skin); P(cx - 5, hy + 23, 10, 1, sD);
    P(cx + 6, hy + 12, 2, 9, sD); P(cx - 7, hy + 18, 2, 2, shade(skin, 0.06));
    P(cx - 10, hy + 13, 2, 4, skin); P(cx + 8, hy + 13, 2, 4, sD); P(cx - 10, hy + 14, 1, 2, sD); // ears
    face(P, L, cx, hy);
  } else { // side, facing left
    P(cx - 7, hy + 8, 14, 14, skin); P(cx - 8, hy + 11, 2, 9, skin); P(cx - 9, hy + 15, 1, 3, skin); // nose bump
    P(cx - 6, hy + 22, 11, 1, skin); P(cx - 4, hy + 23, 8, 1, sD); P(cx + 4, hy + 9, 3, 14, sD);
    P(cx + 1, hy + 13, 3, 4, sD); P(cx + 2, hy + 14, 1, 2, sDD); // ear
    faceSide(P, L, cx, hy);
  }
  frontHair(P, L, d, hy, cx);
  accessories(P, L, d, hy, cx);
}

function eyeAt(P, L, ex, ey, closed, glowCol) {
  const ec = L.eyes || '#1a1216';
  if (closed) { P(ex, ey + 2, 3, 1, ec); P(ex - (L.lashes ? 1 : 0), ey + 1, 1, 1, L.lashes ? ec : null); return; }
  P(ex, ey, 4, 5, ec); P(ex, ey, 4, 1, OUT); P(ex - 1, ey + 1, 1, 3, OUT);
  P(ex, ey + 1, 2, 1, '#f6f2fa'); P(ex, ey + 2, 1, 1, '#f6f2fa'); P(ex + 2, ey + 4, 2, 1, shade(ec, 0.4));
  if (glowCol) { P(ex, ey + 1, 4, 3, glowCol); P(ex + 1, ey + 1, 1, 1, '#ffffff'); }
  if (L.lashes) { P(ex - 1, ey, 1, 1, OUT); P(ex + 3, ey - 1, 1, 1, OUT); }
}
function face(P, L, cx, hy) {
  const skin = L.skin; const ey = hy + 14; const closed = L.smile === 'closed' || L.eyesClosed;
  const e1 = cx - 6, e2 = cx + 3; // 4px eyes, 5px gap
  eyeAt(P, L, e1, ey, closed, L.glow); eyeAt(P, L, e2, ey, closed, L.glow);
  const brow = L.brows || shade(L.hair || '#2a1d18', -0.25);
  if (L.hairStyle !== 'hood') { P(e1 - 1, ey - 2, 4, 1, brow); P(e2, ey - 2, 4, 1, brow); if (L.angry) { P(e1 + 2, ey - 1, 1, 1, brow); P(e2, ey - 1, 1, 1, brow); } }
  P(cx, hy + 19, 1, 1, shade(skin, -0.22)); // nose
  if (L.blush) { P(e1 - 1, ey + 5, 2, 1, L.blush); P(e2 + 2, ey + 5, 2, 1, L.blush); }
  if (L.beard) { const b = L.beard; P(cx - 8, hy + 18, 16, 5, b); P(cx - 6, hy + 23, 12, 1, b); P(cx - 8, hy + 18, 1, 3, shade(b, 0.15)); P(cx - 2, hy + 20, 4, 1, shade(skin, -0.45)); P(cx - 3, hy + 19, 6, 1, shade(b, -0.25)); }
  else if (!L.mask) { if (L.smile) { P(cx - 2, hy + 21, 4, 1, shade(skin, -0.5)); P(cx - 3, hy + 20, 1, 1, shade(skin, -0.38)); P(cx + 2, hy + 20, 1, 1, shade(skin, -0.38)); } else P(cx - 1, hy + 21, 3, 1, shade(skin, -0.38)); }
  if (L.mask) { const m = L.mask; P(cx - 9, hy + 18, 18, 6, m); P(cx - 7, hy + 24, 14, 1, m); P(cx - 9, hy + 18, 18, 1, shade(m, 0.25)); P(cx - 4, hy + 20, 1, 3, shade(m, -0.3)); P(cx + 3, hy + 21, 1, 2, shade(m, -0.3)); }
  if (L.glasses) { const g = L.glasses; P(e1 - 1, ey - 1, 6, 7, g); P(e2 - 1, ey - 1, 6, 7, g); P(e1, ey, 4, 5, shade(g, 0.35)); P(e2, ey, 4, 5, shade(g, 0.35)); P(e1, ey, 1, 1, '#ffffff'); P(e2, ey, 1, 1, '#ffffff'); P(cx - 2, ey + 1, 4, 1, g); }
  if (L.earring) P(cx - 10, hy + 17, 1, 2, '#dfe3ec');
  if (L.hoops) { P(cx - 11, hy + 17, 1, 4, '#dfe3ec'); P(cx + 10, hy + 17, 1, 4, '#dfe3ec'); }
  if (L.scar) { P(e2 + 1, ey - 3, 1, 8, shade(skin, -0.45)); }
}
function faceSide(P, L, cx, hy) {
  const skin = L.skin; const ey = hy + 14; const closed = L.smile === 'closed' || L.eyesClosed;
  const ex = cx - 7;
  const ec = L.eyes || '#1a1216';
  if (closed) P(ex, ey + 2, 3, 1, ec); else { P(ex, ey, 3, 4, ec); P(ex, ey, 3, 1, OUT); P(ex, ey + 1, 1, 1, '#f6f2fa'); if (L.glow) { P(ex, ey + 1, 3, 2, L.glow); } if (L.lashes) P(ex - 1, ey, 1, 1, OUT); }
  const brow = L.brows || shade(L.hair || '#2a1d18', -0.25); if (L.hairStyle !== 'hood') P(ex - 1, ey - 2, 4, 1, brow);
  if (L.blush) P(ex + 1, ey + 5, 2, 1, L.blush);
  if (L.beard) { P(cx - 8, hy + 18, 13, 5, L.beard); P(cx - 9, hy + 20, 2, 1, shade(skin, -0.45)); }
  else if (!L.mask) P(cx - 8, hy + 21, 2, 1, shade(skin, -0.4));
  if (L.mask) { P(cx - 9, hy + 18, 14, 6, L.mask); P(cx - 9, hy + 18, 14, 1, shade(L.mask, 0.25)); }
  if (L.glasses) { P(ex - 1, ey - 1, 5, 6, L.glasses); P(ex, ey, 3, 4, shade(L.glasses, 0.35)); P(ex + 4, ey + 1, 6, 1, L.glasses); }
  if (L.earring || L.hoops) P(cx + 2, hy + 18, 1, L.hoops ? 4 : 2, '#dfe3ec');
}

// ------------------------------------------------------------------ hair
function hairCols(L) { const h = L.hair || '#2a1d18'; return { h, d: shade(h, -0.3), dd: shade(h, -0.5), l: shade(h, 0.2), ll: shade(h, 0.4) }; }
// ellipse clipped to rows <= maxY
function EC(P, ex, ey, rx, ry, col, maxY) { for (let j = -ry; j <= ry; j++) { if (ey + j > maxY) break; const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.5) * (ry + 0.5))))); if (w > 0) P(ex - w, ey + j, w * 2, 1, col); } }
// downward pointed lock (fringe tip)
function lock(P, x0, y0, w, h, col, edge) { for (let i = 0; i < h; i++) { const ww = Math.max(1, Math.round(w * (1 - i / h))); P(x0 + (edge ? w - ww : 0), y0 + i, ww, 1, col); } }
function spike(P, x0, yb, w, h, col, lean = 0) { for (let i = 0; i < h; i++) { const ww = Math.max(1, Math.round(w * (1 - i / h))); P(x0 + Math.round(lean * i / h) + (w - ww) / 2, yb - i, ww, 1, col); } }
// glossy band + strand marks on a dome
function gloss(P, c, gx, gy, w) { P(gx, gy, w, 1, c.l); P(gx + 1, gy - 1, w - 3, 1, c.ll); P(gx + w - 2, gy + 1, 2, 1, c.l); }
function backHair(P, L, d, hy, cx) {
  const c = hairCols(L); const hs = L.hairStyle;
  if (hs === 'long' && d === 0) { P(cx - 11, hy + 12, 22, 24, c.dd); for (let i = 0; i < 3; i++) P(cx - 10 + i * 8, hy + 36, 4, 2 - (i % 2), c.dd); }
  if (hs === 'hood' && d === 0) { const H = L.hood; P(cx - 11, hy + 20, 22, 8, shade(H, -0.3)); }
}
function curlCloud(P, c, cx, cy, rx, ry, from, to, n, r) {
  for (let i = 0; i <= n; i++) { const t = from + (to - from) * i / n; const px = cx + Math.cos(t) * rx, py = cy + Math.sin(t) * ry;
    E(P, px + 1, py + 1, r, r, c.d); E(P, px, py, r, r, c.h); P(px - 2, py - 2, 2, 1, c.l); P(px - 2, py - 1, 1, 1, c.ll); }
}
function frontHair(P, L, d, hy, cx) {
  const c = hairCols(L); const hs = L.hairStyle;
  if (hs === 'hood') { hood(P, L, d, hy, cx); return; }
  if (hs === 'bald') { E(P, cx, hy + 10, 9, 6, L.skin); P(cx - 9, hy + 10, 18, 3, L.skin); P(cx - 5, hy + 6, 4, 1, shade(L.skin, 0.25)); P(cx - 6, hy + 7, 2, 1, shade(L.skin, 0.15)); if (L.beard && d === 0) { P(cx - 10, hy + 9, 2, 6, shade(L.beard, -0.1)); P(cx + 8, hy + 9, 2, 6, shade(L.beard, -0.1)); } return; }
  if (hs === 'cap') { cap(P, L, d, hy, cx); return; }
  if (hs === 'curly') {
    if (d === 0) { curlCloud(P, c, cx, hy + 11, 11, 9, Math.PI * 0.95, Math.PI * 2.05, 8, 4); E(P, cx, hy + 8, 9, 5, c.h); P(cx - 9, hy + 9, 18, 3, c.h); for (const fx of [-8, -3, 2]) curlCloud(P, c, cx + fx + 3, hy + 11, 0, 0, 0, 0, 0, 3); curlCloud(P, c, cx - 11, hy + 17, 0, 0, 0, 0, 0, 3); curlCloud(P, c, cx + 11, hy + 17, 0, 0, 0, 0, 0, 3); }
    else { curlCloud(P, c, cx + 2, hy + 11, 10, 9, Math.PI * 1.05, Math.PI * 2.4, 9, 4); E(P, cx + 2, hy + 9, 8, 5, c.h); curlCloud(P, c, cx - 7, hy + 10, 0, 0, 0, 0, 0, 3); }
    return;
  }
  if (d === 0) {
    // dome (slicked-back hair sits tight to the skull)
    if (hs === 'slick') { EC(P, cx, hy + 11, 10, 9, c.h, hy + 10); P(cx - 10, hy + 9, 20, 2, c.h); }
    else { EC(P, cx, hy + 11, 12, 11, c.h, hy + 11); P(cx - 12, hy + 9, 24, 3, c.h); }
    gloss(P, c, cx - 6, hy + 3, 8);
    // side curtains (taper down past the ears)
    const sideLen = hs === 'long' ? 0 : hs === 'slick' ? 3 : hs === 'ponytail' || hs === 'bun' ? 6 : 8;
    if (sideLen) { lock(P, cx - 12, hy + 11, 3, sideLen, c.h, false); lock(P, cx + 9, hy + 11, 3, sideLen, c.d, true); }
    if (hs === 'messy' || hs === 'white' || hs === 'short') {
      const tall = hs === 'white' ? 6 : hs === 'messy' ? 4 : 2;
      for (const [sx, sh, ln] of [[-10, tall - 1, -2], [-5, tall + 1, -1], [0, tall, 1], [5, tall + 1, 2], [9, tall - 1, 3]]) spike(P, cx + sx - 1, hy + 2, 4, sh, c.h, ln);
      // fringe locks, each pointing down with a dark inner edge
      const fr = hs === 'short' ? [[-10, 4, 3], [-6, 5, 4], [-1, 4, 3], [3, 5, 4], [7, 4, 3]] : [[-11, 5, 4], [-7, 5, 6], [-3, 4, 5], [1, 5, 6], [5, 4, 5], [8, 4, 4]];
      fr.forEach(([fx, w, h], i) => { lock(P, cx + fx, hy + 11, w, h, i % 2 ? c.d : c.h, i >= 3); });
      P(cx - 1, hy + 11, 1, 3, c.dd);
      if (hs === 'white') { spike(P, cx - 13, hy + 9, 3, 4, c.h, -3); spike(P, cx + 10, hy + 9, 3, 4, c.d, 3); }
    } else if (hs === 'long') {
      // centre-parted fringe + long curtains to the chest
      lock(P, cx - 10, hy + 11, 9, 5, c.h, true); lock(P, cx + 1, hy + 11, 9, 5, c.h, false); P(cx - 1, hy + 4, 2, 9, c.d);
      for (const [sx, col] of [[-12, c.h], [9, c.d]]) { P(cx + sx, hy + 10, 3, 24, col); lock(P, cx + sx, hy + 34, 3, 4, col, sx > 0); }
      P(cx - 11, hy + 13, 1, 18, c.l); P(cx + 10, hy + 14, 1, 18, c.dd);
      if (L.hairTip) { P(cx - 12, hy + 28, 3, 6, L.hairTip); lock(P, cx - 12, hy + 34, 3, 4, L.hairTip); P(cx + 9, hy + 28, 3, 6, shade(L.hairTip, -0.2)); lock(P, cx + 9, hy + 34, 3, 4, shade(L.hairTip, -0.2), true); }
    } else if (hs === 'ponytail' || hs === 'bun') {
      // swept side fringe
      lock(P, cx - 11, hy + 11, 11, 4, c.h, true); lock(P, cx + 2, hy + 11, 8, 3, c.d, false); P(cx + 1, hy + 4, 1, 8, c.d);
      if (hs === 'bun') { E(P, cx, hy - 2, 5, 4, c.h); P(cx - 3, hy - 4, 3, 1, c.l); P(cx - 4, hy + 1, 8, 1, c.dd); }
      else { lock(P, cx + 10, hy + 6, 4, 12, c.d, false); P(cx + 9, hy + 5, 3, 2, L.accent && L.key === 'navalha' ? '#141418' : shade(c.h, -0.55)); }
    } else if (hs === 'slick') {
      // combed back: no fringe, comb lines
      P(cx - 4, hy + 5, 9, 1, c.d); P(cx - 7, hy + 8, 6, 1, c.d); P(cx + 2, hy + 7, 5, 1, c.d); lock(P, cx - 3, hy + 11, 4, 3, c.h, true); P(cx - 10, hy + 11, 2, 3, c.d); P(cx + 8, hy + 11, 2, 3, c.dd);
    }
  } else { // side, facing left
    if (hs === 'slick') { EC(P, cx + 2, hy + 11, 10, 9, c.h, hy + 10); P(cx - 7, hy + 9, 19, 2, c.h); P(cx + 4, hy + 11, 7, 6, c.h); P(cx + 9, hy + 11, 2, 6, c.d); }
    else { EC(P, cx + 1, hy + 11, 12, 11, c.h, hy + 11); P(cx - 10, hy + 9, 23, 3, c.h);
    P(cx + 3, hy + 11, 9, 9, c.h); lock(P, cx + 3, hy + 20, 9, 4, c.d, true); P(cx + 9, hy + 11, 3, 9, c.d); } // back of head
    gloss(P, c, cx - 3, hy + 3, 8);
    if (hs === 'messy' || hs === 'white' || hs === 'short') {
      const tall = hs === 'white' ? 6 : hs === 'messy' ? 4 : 2;
      for (const [sx, sh, ln] of [[-7, tall, -2], [-2, tall + 1, 1], [3, tall + 1, 2], [8, tall, 3]]) spike(P, cx + sx, hy + 2, 4, sh, c.h, ln);
      lock(P, cx - 10, hy + 11, 6, 5, c.h, false); lock(P, cx - 5, hy + 11, 4, 3, c.d, false); lock(P, cx + 1, hy + 11, 3, 7, c.h, false);
      if (hs === 'white') spike(P, cx + 11, hy + 12, 3, 5, c.d, 4);
    } else if (hs === 'long') { lock(P, cx - 10, hy + 11, 6, 5, c.h, false); P(cx + 1, hy + 11, 11, 24, c.h); P(cx + 2, hy + 13, 1, 20, c.l); P(cx + 9, hy + 12, 3, 23, c.d); lock(P, cx + 1, hy + 35, 11, 3, c.d, true); if (L.hairTip) { P(cx + 1, hy + 29, 11, 6, L.hairTip); lock(P, cx + 1, hy + 35, 11, 3, shade(L.hairTip, -0.2), true); } }
    else if (hs === 'ponytail') { lock(P, cx - 10, hy + 11, 6, 3, c.h, false); }
    else if (hs === 'bun') { lock(P, cx - 10, hy + 11, 6, 3, c.h, false); E(P, cx + 8, hy + 1, 4, 4, c.h); P(cx + 6, hy - 2, 3, 1, c.l); }
    else if (hs === 'slick') { P(cx - 4, hy + 5, 10, 1, c.d); P(cx - 6, hy + 8, 13, 1, c.d); }
  }
}
function backHead(P, L, hy, cx) {
  const c = hairCols(L); const hs = L.hairStyle;
  if (hs === 'hood') { const H = L.hood, HL = shade(H, 0.16), HD = shade(H, -0.3); E(P, cx, hy + 12, 11, 12, H); P(cx - 11, hy + 12, 22, 13, H); P(cx - 6, hy + 2, 8, 2, HL); P(cx + 7, hy + 6, 4, 18, HD); P(cx - 1, hy + 4, 1, 18, HD); return; }
  if (hs === 'bald') { E(P, cx, hy + 12, 9, 10, L.skin); P(cx - 5, hy + 5, 5, 2, shade(L.skin, 0.25)); P(cx - 10, hy + 12, 2, 4, L.skin); P(cx + 8, hy + 12, 2, 4, shade(L.skin, -0.2)); return; }
  if (hs === 'cap') { const C = L.capColor || '#2b2b36'; E(P, cx, hy + 13, 10, 9, c.h); EC(P, cx, hy + 10, 11, 9, C, hy + 9); P(cx - 6, hy + 3, 6, 2, shade(C, 0.25)); P(cx - 3, hy + 8, 6, 2, shade(C, -0.35)); P(cx - 10, hy + 13, 2, 3, L.skin); P(cx + 8, hy + 13, 2, 3, shade(L.skin, -0.2)); return; }
  if (hs === 'curly') { curlCloud(P, c, cx, hy + 12, 10, 9, 0, Math.PI * 2, 12, 4); E(P, cx, hy + 12, 9, 8, c.h); for (let i = 0; i < 6; i++) { const px = cx - 6 + (i * 5) % 13, py = hy + 7 + (i * 7) % 11; E(P, px + 1, py + 1, 2, 2, c.d); E(P, px, py, 2, 2, c.h); P(px - 1, py - 1, 1, 1, c.l); } return; }
  if (hs === 'slick') { E(P, cx, hy + 11, 10, 10, c.h); P(cx - 9, hy + 16, 18, 4, c.h); lock(P, cx - 8, hy + 20, 16, 2, c.d); gloss(P, c, cx - 5, hy + 3, 7); for (const sx of [-6, -1, 4]) P(cx + sx, hy + 4, 1, 14, c.d); P(cx - 10, hy + 13, 2, 4, L.skin); P(cx + 8, hy + 13, 2, 4, shade(L.skin, -0.2)); return; }
  E(P, cx, hy + 12, 12, 11, c.h); gloss(P, c, cx - 6, hy + 3, 8);
  for (const sx of [-7, -2, 3, 7]) P(cx + sx, hy + 9 + (sx & 3), 1, 8, c.d); P(cx + 8, hy + 6, 3, 14, c.d);
  if (hs === 'messy' || hs === 'white' || hs === 'short') {
    const tall = hs === 'white' ? 6 : hs === 'messy' ? 4 : 2;
    for (const [sx, sh, ln] of [[-10, tall - 1, -2], [-5, tall, -1], [0, tall + 1, 1], [5, tall, 2], [9, tall - 1, 3]]) spike(P, cx + sx - 1, hy + 2, 4, sh, c.h, ln);
    for (const fx of [-10, -6, -2, 2, 6]) lock(P, cx + fx, hy + 22, 4, 3, c.d, fx > 0);
  }
  if (hs === 'long') { P(cx - 12, hy + 12, 24, 22, c.h); for (const sx of [-8, -3, 2, 7]) P(cx + sx, hy + 14, 1, 20, sx > 0 ? c.d : c.l); P(cx + 9, hy + 12, 3, 22, c.d); if (L.hairTip) P(cx - 12, hy + 28, 24, 6, L.hairTip); for (let i = 0; i < 6; i++) lock(P, cx - 12 + i * 4, hy + 34, 4, 3, L.hairTip || c.h, i > 2); }
  if (hs === 'ponytail') { P(cx - 2, hy + 12, 5, 12, c.h); lock(P, cx - 2, hy + 24, 5, 5, c.h); P(cx - 1, hy + 13, 1, 10, c.l); P(cx + 2, hy + 13, 1, 12, c.d); P(cx - 2, hy + 11, 5, 2, L.key === 'navalha' ? '#141418' : c.dd); }
  if (hs === 'bun') { E(P, cx, hy - 1, 5, 4, c.h); P(cx - 3, hy - 3, 3, 1, c.l); P(cx - 4, hy + 2, 8, 1, c.dd); }
  if (hs === 'slick') { for (const sx of [-6, -1, 4]) P(cx + sx, hy + 4, 1, 14, c.d); }
  if (L.clip) P(cx + 4, hy + 8, 3, 1, '#e6ebf5');
}
function hood(P, L, d, hy, cx) {
  const H = L.hood, HL = shade(H, 0.16), HD = shade(H, -0.3), HDD = shade(H, -0.5);
  if (d === 0) {
    P(cx - 11, hy + 1, 22, 8, H); P(cx - 9, hy - 1, 18, 2, H); P(cx - 12, hy + 6, 4, 20, H); P(cx + 8, hy + 6, 4, 20, H);
    P(cx - 7, hy, 8, 2, HL); P(cx - 11, hy + 7, 1, 17, HL); P(cx + 10, hy + 7, 2, 18, HD);
    P(cx - 8, hy + 8, 16, 2, HDD); P(cx - 9, hy + 9, 1, 12, HD); P(cx + 8, hy + 9, 1, 12, HD); // inner shadow over face
    P(cx - 12, hy + 24, 24, 3, HD);
  } else {
    P(cx - 7, hy + 1, 18, 24, H); P(cx - 5, hy - 1, 14, 2, H); P(cx - 9, hy + 1, 4, 8, H); P(cx - 3, hy, 8, 2, HL); P(cx + 8, hy + 3, 3, 20, HD); P(cx - 6, hy + 8, 2, 14, HDD);
  }
}
function cap(P, L, d, hy, cx) {
  const c = hairCols(L); const C = L.capColor || '#2b2b36', CL = shade(C, 0.22), CD = shade(C, -0.35);
  if (d === 0) {
    P(cx - 11, hy + 8, 3, 9, c.h); P(cx + 8, hy + 8, 3, 9, c.d);
    P(cx - 10, hy + 2, 20, 8, C); P(cx - 8, hy, 16, 2, C); P(cx - 6, hy + 1, 7, 2, CL); P(cx - 2, hy + 3, 4, 3, CL); P(cx + 7, hy + 2, 3, 8, CD);
    P(cx - 11, hy + 9, 22, 3, CD); P(cx - 10, hy + 9, 20, 1, C);
  } else {
    P(cx - 6, hy + 1, 16, 9, C); P(cx - 4, hy - 1, 12, 2, C); P(cx - 3, hy, 6, 2, CL); P(cx - 13, hy + 8, 10, 2, CD); P(cx - 13, hy + 8, 10, 1, C);
    P(cx + 2, hy + 9, 9, 8, c.h); P(cx + 8, hy + 10, 3, 7, c.d);
  }
}
function accessories(P, L, d, hy, cx) {
  if (L.clip && d === 0) { P(cx + 5, hy + 7, 3, 1, '#e6ebf5'); P(cx + 6, hy + 8, 1, 1, '#9aa3b8'); }
  if (L.clip && d === 1) P(cx - 3, hy + 7, 3, 1, '#e6ebf5');
  if (L.veil) { /* handled by outfit layer */ }
}

// ------------------------------------------------------------------ design sheet helper (for review)
export function chibiPreview(look, scale = 3) {
  const [c, x] = makeCanvas(CW * 4 * scale, CH * scale); x.imageSmoothingEnabled = false;
  [[0, 0], [1, 0], [3, 0], [0, 1]].forEach(([dir, row], i) => x.drawImage(chibiFrame(look, dir, row), i * CW * scale, 0, CW * scale, CH * scale));
  return c;
}
