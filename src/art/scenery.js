// SCENERY — procedural night-city pixel art for the side-view stage.
// Static layers are painted once into chunk canvases (HD when the render scale is 2) and
// scrolled with parallax; animated details (moon glow, twinkling lights, neon flicker,
// water shimmer, string lights) are drawn per frame on top.
import { game } from '../core/game.js';
import { makeCanvas, rng } from '../core/util.js';

export const WH = 240;            // world height (game px)
export const GROUND_TOP = 172;    // back edge of the walkable band
export const GROUND_BOT = 230;    // front edge (feet)
export const W = 3360;            // stage width
export const SEC = { street: [0, 740], gate: [740, 800], park: [800, 1900], overlook: [1900, 2480], wall: [2480, 2560], alley: [2560, 3360] };
export const secAt = (x) => { for (const k in SEC) if (x >= SEC[k][0] && x < SEC[k][1]) return k; return x < 0 ? 'street' : 'alley'; };

// ------------------------------------------------------------------ palette
const P = {
  sky0: '#07050d', sky1: '#140b22', sky2: '#2a163a', sky3: '#4a2448',
  far: '#1d1631', farRim: '#2d2448', mid: '#130e21', midRim: '#221a36', back: '#0e0b17',
  warm: '#f4c472', warm2: '#d9984e', pink: '#ff8fbf', pink2: '#c95b8f', cool: '#8fb4ee', cyan: '#5fe0ff',
  bloom0: '#5c2448', bloom1: '#a8487c', bloom2: '#e07ab0', bloom3: '#ffb4d6', trunk: '#160e16', trunk2: '#2a1a24',
  stone0: '#17131f', stone1: '#221c2c', stone2: '#2e2638', stone3: '#3c3248',
  brick0: '#1c1016', brick1: '#2c1820', brick2: '#3a222a', mortar: '#120a0e',
  iron: '#0c0a10', leaf0: '#0f1414', leaf1: '#18221e', leaf2: '#243028',
};

// ------------------------------------------------------------------ tiny pixel font (3x5) for signs
const GL = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110',
  '-': '000000111000000', '.': '000000000000010', ' ': '000000000000000', "'": '010010000000000',
};
export function pixText(x, str, px, py, col, s = 1) {
  x.fillStyle = col; let cx = px;
  for (const ch0 of str.toUpperCase()) {
    const ch = { 'É': 'E', 'Ê': 'E', 'Ç': 'C', 'Ã': 'A', 'Á': 'A', 'Ó': 'O', 'Í': 'I', 'Ú': 'U', 'Ô': 'O' }[ch0] || ch0;
    const g = GL[ch] || GL[' '];
    for (let i = 0; i < 15; i++) if (g[i] === '1') x.fillRect(cx + (i % 3) * s, py + Math.floor(i / 3) * s, s, s);
    cx += 4 * s;
  }
  return cx - px;
}
export const pixTextW = (str, s = 1) => str.length * 4 * s - s;

// ------------------------------------------------------------------ helpers
const R = (x, px, py, w, h, c) => { x.fillStyle = c; x.fillRect(px, py, w, h); };
function dither(x, px, py, w, h, c, density, r) { x.fillStyle = c; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((i + j) & 1) === 0 && r() < density) x.fillRect(px + i, py + j, 1, 1); }
// soft round blob made of pixel rows (foliage, clouds)
function blob(x, cx, cy, rx, ry, c) {
  x.fillStyle = c;
  for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry)))); if (w > 0) x.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2, 1); }
}

// ------------------------------------------------------------------ chunked layer
const CW = 256;
class Layer {
  constructor(id, par, y0, h, width, paint) { this.id = id; this.par = par; this.y0 = y0; this.h = h; this.width = width; this.paint = paint; this.cache = new Map(); }
  chunk(i) {
    let c = this.cache.get(i);
    if (c && c.rs === game.rs) { this.cache.delete(i); this.cache.set(i, c); return c; }
    const rs = game.rs; const [cv, x] = makeCanvas(CW * rs, this.h * rs);
    x.setTransform(rs, 0, 0, rs, -i * CW * rs, -this.y0 * rs);
    try { this.paint(x, i * CW, (i + 1) * CW); } catch (e) { console.error('[scenery]', this.id, e); }
    cv.rs = rs; this.cache.set(i, cv);
    while (this.cache.size > 10) this.cache.delete(this.cache.keys().next().value);
    return cv;
  }
  draw(ctx, camX, camY) {
    const lx = camX * this.par, vw = game.vw;
    const i0 = Math.floor(lx / CW), i1 = Math.floor((lx + vw) / CW);
    for (let i = i0; i <= i1; i++) {
      if (i < 0 || i * CW > this.width) continue;
      const c = this.chunk(i);
      ctx.drawImage(c, 0, 0, c.width, c.height, Math.round((i * CW - lx) * game.rs) / game.rs, this.y0 - camY, CW, this.h);
    }
  }
  clear() { this.cache.clear(); }
}
// map a world x to a parallax layer x so the feature lines up with that world spot at screen centre
const toLayer = (wx, par) => wx * par + (1 - par) * 240;

// ------------------------------------------------------------------ layer painters
function paintFar(feat) {
  return (x, a, b) => {
    for (const f of feat) {
      if (f.x + f.w < a - 4 || f.x > b + 4) continue;
      if (f.tower) { tower(x, f.x, f.y); continue; }
      R(x, f.x, f.y, f.w, 150 - f.y, P.far);
      R(x, f.x, f.y, f.w, 1, P.farRim); R(x, f.x, f.y, 1, 150 - f.y, '#241c3a');
      if (f.roof === 1) { R(x, f.x + 2, f.y - 4, f.w - 4, 4, P.far); R(x, f.x + 2, f.y - 4, f.w - 4, 1, P.farRim); }
      if (f.roof === 2) { R(x, f.x + f.w / 2 | 0, f.y - 10, 1, 10, P.far); }
      const r = rng(f.seed);
      for (let wy = f.y + 4; wy < 146; wy += 4) for (let wx = f.x + 2; wx < f.x + f.w - 2; wx += 3) {
        const v = r(); if (v < 0.3) { x.fillStyle = v < 0.03 ? P.pink : v < 0.06 ? P.cool : v < 0.14 ? P.warm : P.warm2; x.globalAlpha = 0.35 + r() * 0.45; x.fillRect(wx, wy, 1, 1); x.globalAlpha = 1; }
      }
    }
    // horizon haze
    const g = x.createLinearGradient(0, 100, 0, 150); g.addColorStop(0, 'rgba(90,40,90,0)'); g.addColorStop(1, 'rgba(150,60,110,.38)'); x.fillStyle = g; x.fillRect(a, 100, b - a, 50);
  };
}
function tower(x, cx, top) {
  // lattice TV tower silhouette (thin at the top, wide legs)
  for (let y = top; y < 150; y++) {
    const t = (y - top) / (150 - top); const hw = Math.round(1 + t * t * 16);
    x.fillStyle = P.far; x.fillRect(cx - hw, y, 1, 1); x.fillRect(cx + hw, y, 1, 1);
    if (y % 5 === 0) x.fillRect(cx - hw, y, hw * 2 + 1, 1);
    if (y % 10 === 0) { x.fillStyle = 'rgba(255,170,90,.6)'; x.fillRect(cx - hw + 1, y, 1, 1); x.fillRect(cx + hw - 1, y, 1, 1); }
  }
  R(x, cx - 3, top + 20, 7, 3, P.farRim); R(x, cx - 5, top + 40, 11, 3, P.farRim); x.fillStyle = 'rgba(255,170,90,.8)'; x.fillRect(cx - 2, top + 21, 5, 1); x.fillRect(cx - 4, top + 41, 9, 1); R(x, cx, top - 12, 1, 12, P.far);
}

function paintMid(feat, bridge) {
  return (x, a, b) => {
    // water
    const g = x.createLinearGradient(0, 142, 0, 174); g.addColorStop(0, '#1a1030'); g.addColorStop(1, '#07060c'); x.fillStyle = g; x.fillRect(a, 142, b - a, 32);
    for (const f of feat) {
      if (f.x + f.w < a - 4 || f.x > b + 4) continue;
      R(x, f.x, f.y, f.w, 142 - f.y, P.mid); R(x, f.x, f.y, f.w, 1, P.midRim);
      const r = rng(f.seed);
      for (let wy = f.y + 4; wy < 138; wy += 5) for (let wx = f.x + 2; wx < f.x + f.w - 3; wx += 4) {
        const v = r(); if (v < 0.34) { x.fillStyle = v < 0.04 ? P.pink : v < 0.22 ? P.warm : P.warm2; x.globalAlpha = 0.55 + r() * 0.4; x.fillRect(wx, wy, 2, 2); x.globalAlpha = 1;
          // reflection in the water
          x.fillStyle = 'rgba(244,196,114,.16)'; x.fillRect(wx, 144 + (138 - wy) * 0.3, 2, 1); }
      }
      if (f.neon) { x.fillStyle = f.neon; x.globalAlpha = 0.85; x.fillRect(f.x + 3, f.y + 6, Math.min(10, f.w - 6), 3); x.globalAlpha = 0.18; x.fillRect(f.x + 1, f.y + 4, Math.min(14, f.w - 2), 7); x.globalAlpha = 1; }
    }
    // bridge with arches and lamps
    const [b0, b1] = bridge;
    if (b1 > a && b0 < b) {
      R(x, b0, 128, b1 - b0, 3, '#241a3a'); R(x, b0, 131, b1 - b0, 2, '#100c1a');
      for (let px = b0; px < b1; px += 48) {
        for (let k = 0; k <= 48; k++) { const yy = 133 + Math.round(Math.sin((k / 48) * Math.PI) * 9); R(x, px + k, yy, 1, 1, '#1e1630'); }
        R(x, px, 131, 3, 14, '#150f22');
        R(x, px + 1, 124, 1, 4, '#2a2040'); R(x, px + 1, 123, 1, 1, P.warm);
        x.fillStyle = 'rgba(244,196,114,.25)'; x.fillRect(px, 146, 3, 10); x.fillRect(px + 1, 158, 1, 6);
        for (let k = 6; k < 48; k += 6) R(x, px + k, 127, 1, 1, '#ffd690');
      }
    }
  };
}

function paintBackdrop(trees, blds) {
  return (x, a, b) => {
    for (const f of blds) {
      if (f.x + f.w < a - 8 || f.x > b + 8) continue;
      const c0 = f.dark ? '#0e0a15' : '#140f1d', c1 = f.dark ? '#18121f' : '#1d1628';
      R(x, f.x, f.y, f.w, 182 - f.y, c0); R(x, f.x, f.y, f.w, 2, c1); R(x, f.x + f.w - 2, f.y, 2, 182 - f.y, '#0a0710');
      const r = rng(f.seed);
      for (let wy = f.y + 8; wy < 168; wy += 11) for (let wx = f.x + 5; wx < f.x + f.w - 9; wx += 10) {
        const v = r(); R(x, wx, wy, 6, 7, '#0a0810');
        if (v < (f.dark ? 0.18 : 0.42)) { R(x, wx, wy, 6, 7, v < 0.06 ? '#c98a5a' : '#e0a865'); R(x, wx, wy, 6, 1, '#f6d394'); if (r() < 0.4) R(x, wx + 1 + (r() * 3 | 0), wy + 3, 2, 4, '#3a2028'); }
        R(x, wx - 1, wy + 7, 8, 1, '#241c30');
      }
      if (f.escape) for (let wy = f.y + 18; wy < 160; wy += 22) { R(x, f.x + 6, wy, f.w * 0.4, 1, '#06050a'); for (let k = 0; k < f.w * 0.4; k += 3) R(x, f.x + 6 + k, wy - 5, 1, 5, '#06050a'); }
      if (f.tank) { const tx = f.x + f.w * 0.6; R(x, tx, f.y - 14, 12, 10, '#0d0a14'); R(x, tx - 1, f.y - 15, 14, 2, '#18121f'); R(x, tx + 1, f.y - 4, 1, 4, '#0d0a14'); R(x, tx + 10, f.y - 4, 1, 4, '#0d0a14'); }
    }
    for (const t of trees) {
      if (t.x + 40 < a || t.x - 40 > b) continue;
      R(x, t.x - 2, t.y, 4, 182 - t.y, '#120c14');
      const r = rng(t.seed);
      for (let k = 0; k < 22; k++) { const ang = r() * 6.28, d = Math.sqrt(r()); blob(x, t.x + Math.cos(ang) * d * t.r, t.y - 6 + Math.sin(ang) * d * t.r * 0.55, 4 + r() * 6, 3 + r() * 4, k < 11 ? '#331731' : '#482041'); }
      for (let k = 0; k < 14; k++) { x.fillStyle = r() < 0.5 ? '#6c3058' : '#82406c'; x.fillRect(t.x + (r() - 0.5) * t.r * 1.8, t.y - 10 + (r() - 0.5) * t.r, 2, 1); }
    }
  };
}

// --------------------------------------------- world-back (the far edge of the walkable band)
function paintBack(feat) {
  return (x, a, b) => {
    const sa = Math.max(a, 0), sb = Math.min(b, W);
    // ---- street shopfronts
    if (sa < SEC.street[1]) for (const s of feat.shops) { if (s.x + s.w < a || s.x > b) continue; shop(x, s); }
    // ---- gate pillars & arch
    if (sa < 820 && sb > 720) gate(x);
    // ---- park: trunks, fence, hedge
    if (sb > SEC.park[0] && sa < SEC.park[1]) {
      const p0 = Math.max(sa, SEC.park[0]), p1 = Math.min(sb, SEC.park[1]);
      for (let px = Math.floor(p0 / 8) * 8; px < p1; px += 8) { R(x, px, 128, 1, 26, P.iron); R(x, px - 1, 127, 3, 1, P.iron); }
      R(x, p0, 132, p1 - p0, 1, P.iron); R(x, p0, 146, p1 - p0, 1, P.iron);
      hedge(x, p0, p1, 150);
      for (const t of feat.trees) if (t.x + 60 > a && t.x - 60 < b) blossom(x, t);
      for (const fb of feat.beds) if (fb.x + 30 > a && fb.x < b) flowerBed(x, fb);
    }
    // ---- overlook balustrade
    if (sb > SEC.overlook[0] && sa < SEC.overlook[1]) {
      const p0 = Math.max(sa, SEC.overlook[0]), p1 = Math.min(sb, SEC.overlook[1]);
      R(x, p0, 168, p1 - p0, 4, P.stone1); R(x, p0, 168, p1 - p0, 1, P.stone3);
      for (let px = Math.floor(p0 / 6) * 6; px < p1; px += 6) { R(x, px + 1, 150, 3, 18, P.stone1); R(x, px + 1, 150, 1, 18, P.stone2); R(x, px + 2, 156, 1, 6, P.stone0); }
      R(x, p0, 145, p1 - p0, 5, P.stone2); R(x, p0, 145, p1 - p0, 1, '#4a4058'); R(x, p0, 149, p1 - p0, 1, P.stone0);
      for (let px = SEC.overlook[0] + 20; px < SEC.overlook[1]; px += 72) if (px + 8 > p0 && px < p1) { R(x, px, 138, 8, 34, P.stone2); R(x, px, 138, 8, 2, '#4a4058'); R(x, px + 1, 136, 6, 2, P.stone3); R(x, px + 7, 140, 1, 32, P.stone0); }
    }
    // ---- service wall
    if (sb > SEC.wall[0] && sa < SEC.wall[1] + 40) bricks(x, Math.max(sa, SEC.wall[0]), Math.min(sb, SEC.wall[1]), 70, 172, 7);
    // ---- alley
    if (sb > SEC.alley[0]) {
      const p0 = Math.max(sa, SEC.alley[0]), p1 = Math.min(sb, W + 40);
      bricks(x, p0, p1, 40, 172, 11);
      for (const g of feat.alley) if (g.x + 80 > a && g.x - 40 < b) alleyItem(x, g);
    }
  };
}

function shop(x, s) {
  const { x: sx, w, kind } = s; const top = 96;
  R(x, sx, top - 30, w, 30, '#17111d'); R(x, sx, top - 30, w, 2, '#241b2c');
  R(x, sx, top, w, 76, kind.wall); R(x, sx, top, w, 1, '#2e2436');
  R(x, sx, 168, w, 4, '#0d0a12');
  // pilasters
  R(x, sx, top, 3, 72, '#0f0b14'); R(x, sx + w - 3, top, 3, 72, '#0f0b14');
  // window
  const wx = sx + 8, ww = w - 44, wy = top + 22, wh = 38;
  if (kind.shutter) {
    R(x, wx, wy - 4, ww + 30, wh + 18, '#1f1d26'); for (let j = 0; j < wh + 18; j += 2) R(x, wx, wy - 4 + j, ww + 30, 1, '#2a2832');
    R(x, wx, wy - 4, ww + 30, 2, '#0a090e');
  } else {
    R(x, wx - 1, wy - 1, ww + 2, wh + 2, '#0a0810'); R(x, wx, wy, ww, wh, kind.glass);
    const g = x.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, 'rgba(255,220,150,.25)'); g.addColorStop(1, 'rgba(255,170,90,.05)'); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    if (kind.items === 'cafe') { for (let k = 0; k < ww - 10; k += 14) { R(x, wx + 4 + k, wy + 26, 8, 2, '#3a2418'); R(x, wx + 7 + k, wy + 28, 2, 10, '#3a2418'); R(x, wx + 6 + k, wy + 20, 4, 5, '#5a3426'); } R(x, wx, wy + 10, ww, 1, '#a8703c'); for (let k = 2; k < ww; k += 5) R(x, wx + k, wy + 6, 3, 4, '#d8a060'); }
    if (kind.items === 'flores') { for (let k = 0; k < ww; k += 4) { const c = ['#ff8fbf', '#ffd0e4', '#d04a7a', '#f6c64e'][(k / 4) % 4]; R(x, wx + k + 1, wy + 24 + ((k * 7) % 5), 3, 3, c); R(x, wx + k + 2, wy + 28, 1, 8, '#2f4a30'); } R(x, wx, wy + 34, ww, 4, '#3a2a30'); }
    if (kind.items === 'livros') { for (let sh = 0; sh < 3; sh++) { R(x, wx, wy + 10 + sh * 11, ww, 1, '#3a2418'); for (let k = 0; k < ww; k += 3) R(x, wx + k, wy + 3 + sh * 11, 2, 7, ['#7a3040', '#304a7a', '#7a6a30', '#4a7a50'][(k + sh) % 4]); } }
    R(x, wx, wy, ww, 1, 'rgba(255,255,255,.25)'); R(x, wx + 4, wy + 2, 1, wh - 4, 'rgba(255,255,255,.08)');
  }
  // door
  if (!kind.shutter) { const dx = sx + w - 30; R(x, dx, top + 18, 20, 54, '#0a0810'); R(x, dx + 1, top + 19, 18, 53, kind.door); R(x, dx + 3, top + 22, 14, 22, kind.glass); R(x, dx + 15, top + 46, 2, 2, '#c8a060'); }
  // awning
  if (kind.awn) { for (let k = 0; k < w - 4; k += 6) { R(x, sx + 2 + k, top + 6, 6, 9, (k / 6) % 2 ? kind.awn : '#d8d0c8'); R(x, sx + 2 + k, top + 15, 6, 2, (k / 6) % 2 ? kind.awn : '#d8d0c8'); } R(x, sx + 2, top + 6, w - 4, 1, 'rgba(255,255,255,.3)'); R(x, sx + 2, top + 17, w - 4, 1, 'rgba(0,0,0,.4)'); }
  // sign
  const tw = pixTextW(kind.name); const tx = sx + (w - tw) / 2 | 0;
  R(x, tx - 4, top - 22, tw + 8, 11, '#0c0a10'); R(x, tx - 3, top - 21, tw + 6, 9, kind.sign);
  pixText(x, kind.name, tx, top - 19, kind.signText);
}

function gate(x) {
  for (const px of [744, 790]) {
    R(x, px, 92, 10, 80, P.stone1); R(x, px, 92, 10, 2, P.stone3); R(x, px + 9, 94, 1, 78, P.stone0);
    for (let y = 100; y < 170; y += 8) R(x, px, y, 10, 1, P.stone0);
    R(x, px - 1, 88, 12, 4, P.stone2); R(x, px + 2, 82, 6, 6, '#2a2232'); R(x, px + 3, 83, 4, 4, '#ffd690');
  }
  // iron arch and sign
  for (let k = 0; k <= 36; k++) { const yy = 92 - Math.round(Math.sin((k / 36) * Math.PI) * 12); R(x, 754 + k, yy, 1, 2, P.iron); }
  R(x, 750, 64, 46, 13, '#0c0a10'); R(x, 751, 65, 44, 11, '#2a1630');
  pixText(x, 'PARQUE', 761, 66, '#f2d6e8'); pixText(x, 'MIRANTE', 759, 71, '#ff9cc8');
}
function hedge(x, a, b, y) {
  const r = rng(Math.floor(a) * 13 + 7);
  R(x, a, y + 4, b - a, 168 - y, P.leaf0);
  for (let px = Math.floor(a); px < b; px += 3) { const hh = 3 + Math.floor(r() * 4); R(x, px, y + 4 - hh, 3, hh, P.leaf1); if (r() < 0.5) R(x, px + 1, y + 4 - hh, 1, 1, P.leaf2); }
  for (let px = Math.floor(a); px < b; px += 2) if (r() < 0.12) R(x, px, y + 3 + Math.floor(r() * 10), 1, 1, r() < 0.5 ? '#c86a9a' : '#e8d8e8');
  R(x, a, 168, b - a, 4, '#0b0e0e');
}
function blossom(x, t) {
  const r = rng(t.seed);
  // trunk with branches
  R(x, t.x - 3, t.y, 6, 172 - t.y, P.trunk); R(x, t.x - 3, t.y, 1, 172 - t.y, P.trunk2); R(x, t.x - 5, 168, 10, 4, P.trunk);
  for (let k = 0; k < 4; k++) { const dir = k % 2 ? 1 : -1; const by = t.y + 6 + k * 6; for (let s = 0; s < 14; s++) R(x, t.x + dir * (3 + s), by - Math.floor(s * 0.7), 2, 2, P.trunk); }
  // canopy: many small clusters (dark underside -> light crown) with ragged pixel edges
  const cy = t.y - 12;
  const cl = []; for (let k = 0; k < 34; k++) { const ang = r() * Math.PI * 2, d = Math.sqrt(r()); cl.push([t.x + Math.cos(ang) * d * t.r * 1.15, cy + Math.sin(ang) * d * t.r * 0.62, 5 + r() * 7]); }
  cl.sort((p, q2) => q2[1] - p[1]);
  for (const [px, py, s] of cl) { blob(x, px, py + 2, s, s * 0.7, P.bloom0); }
  for (const [px, py, s] of cl) { blob(x, px - 1, py, s * 0.8, s * 0.55, P.bloom1); }
  for (const [px, py, s] of cl) { if (py < cy + 4) blob(x, px - 2, py - 2, s * 0.5, s * 0.32, P.bloom2); }
  for (let k = 0; k < 90; k++) { const ang = r() * Math.PI * 2, d = Math.sqrt(r()); const px = t.x + Math.cos(ang) * d * t.r * 1.3, py = cy + Math.sin(ang) * d * t.r * 0.75; R(x, px, py, 1, 1, py < cy ? P.bloom3 : P.bloom2); }
  for (let k = 0; k < 40; k++) { const ang = r() * Math.PI * 2; const px = t.x + Math.cos(ang) * t.r * (1.1 + r() * 0.3), py = cy + Math.sin(ang) * t.r * (0.6 + r() * 0.2); R(x, px, py, 1, 1, P.bloom1); }
  // falling petals on the hedge/ground under the tree
  for (let k = 0; k < 12; k++) R(x, t.x + (r() - 0.5) * t.r * 2.4, 160 + r() * 11, 1, 1, P.bloom2);
}
function flowerBed(x, fb) {
  const r = rng(fb.x);
  R(x, fb.x, 164, fb.w, 8, '#151018'); R(x, fb.x, 164, fb.w, 1, P.stone2);
  for (let k = 0; k < fb.w; k += 2) { const c = r() < 0.5 ? '#e46aa0' : r() < 0.5 ? '#f2e2ee' : '#a04a8a'; R(x, fb.x + k, 160 - Math.floor(r() * 3), 2, 2, c); R(x, fb.x + k, 162, 1, 2, '#22301e'); }
}
function bricks(x, a, b, top, bot, seed) {
  R(x, a, top, b - a, bot - top, P.brick1);
  for (let y = top; y < bot; y += 4) {
    R(x, a, y, b - a, 1, P.mortar);
    const off = ((y - top) / 4) % 2 ? 4 : 0;
    for (let px = Math.floor((a - off) / 8) * 8 + off; px < b; px += 8) {
      R(x, px, y, 1, 4, P.mortar);
      const v = ((px * 31 + y * 17 + seed) % 7);
      if (v === 0) R(x, px + 1, y + 1, 7, 3, P.brick2); else if (v === 3) R(x, px + 1, y + 1, 7, 3, P.brick0);
    }
  }
  // grime gradient toward the ground and top shadow
  const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.3, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,5,10,.5)');
  x.fillStyle = g; x.fillRect(a, top, b - a, bot - top);
  R(x, a, bot - 4, b - a, 4, '#0d080b');
}
export function gangSymbol(x, cx, cy, s, col) {
  // crescent moon with a veil line through it — the mark of the Véu Negro
  x.fillStyle = col;
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const outer = i * i + j * j <= 36, inner = (i - 3) * (i - 3) + (j + 1) * (j + 1) <= 22;
    if (outer && !inner) x.fillRect(cx + i * s, cy + j * s, s, s);
  }
  for (let j = -9; j <= 9; j++) x.fillRect(cx + 1 * s, cy + j * s, s, s);
  for (let i = -3; i <= 3; i++) x.fillRect(cx + (i + 1) * s, cy + 9 * s, s, s);
}
function alleyItem(x, g) {
  if (g.k === 'graffiti') {
    x.globalAlpha = 0.85; gangSymbol(x, g.x, 120, 2, '#e8e0f0'); x.globalAlpha = 0.5; gangSymbol(x, g.x + 1, 121, 2, '#ff5fa0'); x.globalAlpha = 1;
    for (let k = 0; k < 6; k++) R(x, g.x - 8 + k * 4, 140 + (k % 3), 1, 6 + (k % 4), '#cfc4d8'); // drips
  }
  if (g.k === 'tag') { x.globalAlpha = 0.7; pixText(x, g.t, g.x, 128 + (g.x % 20), g.c, 2); x.globalAlpha = 1; }
  if (g.k === 'door') { R(x, g.x, 124, 26, 48, '#0a0709'); R(x, g.x + 1, 125, 24, 47, '#2a2630'); R(x, g.x + 2, 126, 22, 2, '#3a3642'); R(x, g.x + 19, 148, 3, 2, '#8a8090'); R(x, g.x + 7, 112, 12, 4, '#1a1418'); R(x, g.x + 10, 116, 6, 2, '#ffe0a0'); }
  if (g.k === 'pipe') { R(x, g.x, 40, 3, 132, '#121016'); R(x, g.x, 40, 1, 132, '#2a2630'); for (let y = 60; y < 170; y += 30) R(x, g.x - 1, y, 5, 2, '#0a090c'); }
  if (g.k === 'ac') { R(x, g.x, 92, 22, 16, '#2a2a32'); R(x, g.x, 92, 22, 1, '#4a4a56'); for (let k = 2; k < 20; k += 2) R(x, g.x + k, 95, 1, 10, '#1a1a20'); R(x, g.x + 10, 108, 2, 64, '#141218'); }
  if (g.k === 'escape') { for (let y = 70; y < 160; y += 30) { R(x, g.x, y, 60, 2, '#0a080c'); for (let k = 0; k < 60; k += 4) R(x, g.x + k, y - 8, 1, 8, '#0a080c'); R(x, g.x, y - 8, 60, 1, '#0a080c'); for (let k = 0; k < 24; k++) R(x, g.x + 30 + k, y + 2 + k * 1.2, 2, 1, '#0a080c'); } }
  if (g.k === 'neon') { R(x, g.x - 2, 82, 34, 16, '#0a070c'); pixText(x, 'BAR', g.x + 3, 86, '#3a1a2a', 2); }
  if (g.k === 'dock') {
    R(x, g.x, 92, 120, 80, '#16121a'); R(x, g.x, 92, 120, 3, '#2a2430');
    for (let y = 98; y < 166; y += 3) R(x, g.x + 6, y, 108, 2, '#24202a');
    R(x, g.x + 6, 96, 108, 2, '#0a080c'); R(x, g.x, 164, 120, 8, '#2a2430'); R(x, g.x, 164, 120, 1, '#4a4450');
    for (let k = 0; k < 120; k += 12) { R(x, g.x + k, 166, 6, 2, '#b89a30'); }
    pixText(x, 'GALPAO 9', g.x + 42, 84, '#8a8494');
  }
  if (g.k === 'end') { R(x, g.x, 40, W + 60 - g.x, 132, '#0b0709'); for (let y = 44; y < 172; y += 4) R(x, g.x, y, 60, 1, '#140c10'); }
}

// --------------------------------------------- ground band
function paintGround(x, a, b) {
  const top = 166, bot = 240;
  for (let px = Math.floor(a); px < b; px += 1) {
    const s = secAt(px);
    if (s !== secAt(px - 1) || px === Math.floor(a)) {
      const e = Math.min(b, SEC[s][1]);
      groundSec(x, s, px, e, top, bot); px = e - 1;
    }
  }
}
function groundSec(x, s, a, b, top, bot) {
  const r = rng(Math.floor(a) * 7 + 3);
  if (s === 'street' || s === 'gate') {
    R(x, a, top, b - a, bot - top, '#1a1622');
    for (let y = 174; y < 226; y += 9) { R(x, a, y, b - a, 1, '#121019'); const off = ((y / 9) | 0) % 2 ? 9 : 0; for (let px = Math.floor((a - off) / 18) * 18 + off; px < b; px += 18) R(x, px, y, 1, 9, '#121019'); }
    R(x, a, 166, b - a, 6, '#14111c'); R(x, a, 171, b - a, 1, '#0c0a12');
    if (s === 'street') { R(x, a, 226, b - a, 3, '#2c2836'); R(x, a, 226, b - a, 1, '#3e3a4a'); R(x, a, 229, b - a, 11, '#0f0d14'); for (let px = Math.floor(a / 40) * 40; px < b; px += 40) R(x, px + 6, 236, 18, 1, '#3a3628'); }
  } else if (s === 'park') {
    R(x, a, top, b - a, bot - top, '#1c1824');
    for (let k = 0; k < (b - a) * 1.4; k++) { const px = a + r() * (b - a), py = 174 + r() * 52; const w = 3 + (r() * 4 | 0); R(x, px, py, w, 2, r() < 0.5 ? '#231e2c' : '#16121c'); R(x, px, py, w, 1, '#2c2636'); }
    R(x, a, 166, b - a, 8, '#121812'); for (let px = Math.floor(a); px < b; px += 2) R(x, px, 172 + (r() * 2 | 0), 1, 2, '#1a221a');
    R(x, a, 228, b - a, 12, '#101510'); for (let px = Math.floor(a); px < b; px += 2) R(x, px, 226 + (r() * 3 | 0), 1, 3, '#18201a');
  } else if (s === 'overlook') {
    R(x, a, top, b - a, bot - top, '#211c2a');
    for (let y = 174; y < 230; y += 14) { R(x, a, y, b - a, 1, '#16121e'); const off = ((y / 14) | 0) % 2 ? 14 : 0; for (let px = Math.floor((a - off) / 28) * 28 + off; px < b; px += 28) { R(x, px, y, 1, 14, '#16121e'); R(x, px + 1, y + 1, 26, 1, '#2a2434'); } }
    R(x, a, 166, b - a, 6, '#1a1622'); R(x, a, 230, b - a, 10, '#14101a'); R(x, a, 230, b - a, 1, '#2e2838');
  } else {
    R(x, a, top, b - a, bot - top, '#15121a');
    for (let k = 0; k < (b - a) * 0.5; k++) R(x, a + r() * (b - a), 172 + r() * 66, 1 + (r() * 3 | 0), 1, r() < 0.5 ? '#1d1924' : '#0f0d13');
    for (let k = 0; k < (b - a) / 90; k++) { const px = a + r() * (b - a), py = 190 + r() * 34; blob(x, px, py, 10 + r() * 10, 2 + r() * 2, '#0c0a12'); R(x, px - 4, py - 1, 6, 1, 'rgba(140,120,200,.25)'); }
    for (let k = 0; k < (b - a) / 60; k++) { let px = a + r() * (b - a), py = 180 + r() * 44; for (let s2 = 0; s2 < 8; s2++) { R(x, px, py, 1, 1, '#09080c'); px += r() < 0.5 ? 1 : -1; py += 1; } }
    R(x, a, 166, b - a, 6, '#0e0b12');
  }
  // wet sheen
  x.fillStyle = 'rgba(160,140,220,.04)'; for (let y = 176; y < 230; y += 6) x.fillRect(a, y, b - a, 1);
}

// --------------------------------------------- foreground silhouettes
function paintFore(feat) {
  return (x, a, b) => {
    for (const f of feat) {
      if (f.x + 30 < a || f.x - 30 > b) continue;
      const r = rng(f.x | 0);
      if (f.k === 'bush') {
        blob(x, f.x, 238, f.w, 10, '#07090a'); blob(x, f.x - f.w * 0.4, 236, f.w * 0.6, 8, '#0a0c0c');
        for (let k = 0; k < f.w; k++) { const fx = f.x + (r() - 0.5) * f.w * 1.7, fy = 230 + r() * 8; const c = r() < 0.55 ? '#d27aa8' : '#e8dcec'; R(x, fx - 1, fy, 3, 1, c); R(x, fx, fy - 1, 1, 3, c); R(x, fx, fy, 1, 1, '#f6d070'); }
      } else if (f.k === 'bags') { blob(x, f.x, 236, 8, 5, '#09080b'); blob(x, f.x + 8, 237, 7, 4, '#0b0a0e'); R(x, f.x - 2, 231, 2, 1, '#2a2832'); }
      else if (f.k === 'hydrant') { R(x, f.x, 224, 6, 16, '#3a0e14'); R(x, f.x - 1, 222, 8, 3, '#4a1218'); R(x, f.x - 2, 230, 10, 2, '#2a0a10'); R(x, f.x + 1, 224, 1, 14, '#6a2028'); }
      else if (f.k === 'planter') { R(x, f.x - 10, 228, 20, 12, '#141018'); R(x, f.x - 10, 228, 20, 1, '#2a2432'); for (let k = 0; k < 14; k++) R(x, f.x - 9 + k * 1.3, 224 + r() * 3, 2, 2, r() < 0.5 ? '#e46aa0' : '#f2e2ee'); }
      else if (f.k === 'crate') { R(x, f.x, 222, 16, 18, '#120d0c'); R(x, f.x, 222, 16, 1, '#2a2018'); R(x, f.x, 230, 16, 1, '#0a0706'); R(x, f.x + 7, 222, 1, 18, '#0a0706'); }
    }
  };
}

// ------------------------------------------------------------------ stage scenery bundle
export function buildScenery() {
  const r = rng(424242);
  // far skyline
  const far = []; const farW = W * 0.12 + 700;
  for (let px = -20; px < farW;) { const w = 10 + (r() * 22 | 0); const tall = Math.sin(px * 0.013) * 0.5 + 0.5; far.push({ x: px, w, y: 146 - (30 + tall * 48 + r() * 26), seed: px * 7 + 1, roof: r() < 0.3 ? 1 : r() < 0.2 ? 2 : 0 }); px += w + (r() < 0.25 ? 2 : 0); }
  far.push({ tower: true, x: 520, y: 30, w: 40 });
  // mid city + bridge
  const mid = []; const midW = W * 0.3 + 700;
  for (let px = -20; px < midW;) { const w = 14 + (r() * 26 | 0); mid.push({ x: px, w, y: 142 - (14 + r() * 44), seed: px * 13 + 5, neon: r() < 0.12 ? (r() < 0.5 ? P.pink : P.cyan) : null }); px += w + (r() * 6 | 0); }
  const bridge = [toLayer(1880, 0.3) - 60, toLayer(2600, 0.3) + 120];
  // backdrop
  const trees = [], blds = [];
  for (let px = SEC.park[0] + 30; px < SEC.park[1] - 10; px += 60 + r() * 50) trees.push({ x: toLayer(px, 0.6), y: 70 + r() * 30, r: 20 + r() * 10, seed: px | 0 });
  for (let px = SEC.overlook[1] + 20; px < W + 200;) { const w = 60 + r() * 50; blds.push({ x: toLayer(px, 0.6), w: w * 0.8, y: 24 + r() * 30, seed: px | 0, dark: true, escape: r() < 0.6, tank: r() < 0.5 }); px += w; }
  for (let px = -120; px < SEC.gate[1];) { const w = 90 + r() * 60; blds.push({ x: toLayer(px, 0.6), w: w * 0.7, y: 14 + r() * 26, seed: (px + 999) | 0, escape: r() < 0.5, tank: r() < 0.4 }); px += w; }
  // world back
  const SHOPS = [
    { name: 'CAFE LUAR', wall: '#2a1c22', glass: '#5a3a26', door: '#3a2418', awn: '#7a2a3a', sign: '#1a1014', signText: '#f4c472', items: 'cafe' },
    { name: 'FLORES', wall: '#1e2228', glass: '#3a2a38', door: '#2a3238', awn: '#2a5a5a', sign: '#141a1e', signText: '#ff9cc8', items: 'flores' },
    { name: 'PADARIA', wall: '#24201e', shutter: true, sign: '#18140f', signText: '#c8b08a' },
    { name: 'SEBO', wall: '#221a28', glass: '#3a2a20', door: '#2a1e30', awn: '#4a3a6a', sign: '#120e18', signText: '#d8c8ff', items: 'livros' },
  ];
  const shops = []; let sx = 20; for (const k of SHOPS) { const w = 150 + (r() * 30 | 0); shops.push({ x: sx, w, kind: k }); sx += w + 14; }
  const ptrees = []; for (let px = SEC.park[0] + 70; px < SEC.park[1] - 40; px += 150 + r() * 80) ptrees.push({ x: px | 0, y: 120 + r() * 8, r: 30 + r() * 10, seed: px | 0 });
  const beds = []; for (let px = SEC.park[0] + 30; px < SEC.park[1]; px += 110 + r() * 90) beds.push({ x: px | 0, w: 24 + (r() * 16 | 0) });
  const alley = [
    { k: 'pipe', x: 2600 }, { k: 'graffiti', x: 2700 }, { k: 'tag', x: 2760, t: 'VN', c: '#5fe0ff' }, { k: 'ac', x: 2800 }, { k: 'door', x: 2860 },
    { k: 'pipe', x: 2920 }, { k: 'neon', x: 2960 }, { k: 'escape', x: 3010 }, { k: 'tag', x: 3100, t: 'NOITE', c: '#ff8fbf' }, { k: 'dock', x: 3160 }, { k: 'end', x: 3330 },
  ];
  // foreground
  const fore = []; const L = (wx) => toLayer(wx, 1.25);
  for (let px = 60; px < SEC.street[1]; px += 120 + r() * 120) fore.push({ k: r() < 0.5 ? 'bags' : 'hydrant', x: L(px) });
  for (let px = SEC.park[0] + 20; px < SEC.park[1]; px += 70 + r() * 70) fore.push({ k: 'bush', x: L(px), w: 10 + r() * 10 });
  for (let px = SEC.overlook[0] + 40; px < SEC.overlook[1]; px += 130 + r() * 60) fore.push({ k: 'planter', x: L(px) });
  for (let px = SEC.alley[0] + 40; px < W; px += 90 + r() * 90) fore.push({ k: r() < 0.6 ? 'bags' : 'crate', x: L(px) });

  const layers = {
    far: new Layer('far', 0.12, 20, 132, farW, paintFar(far)),
    mid: new Layer('mid', 0.3, 60, 116, midW, paintMid(mid, bridge)),
    backdrop: new Layer('backdrop', 0.6, 10, 172, W * 0.6 + 700, paintBackdrop(trees, blds)),
    back: new Layer('back', 1, 36, 140, W + 40, paintBack({ shops, trees: ptrees, beds, alley })),
    ground: new Layer('ground', 1, 166, 74, W + 40, paintGround),
    fore: new Layer('fore', 1.25, 212, 28, W * 1.25 + 700, paintFore(fore)),
  };
  const stars = []; for (let i = 0; i < 90; i++) stars.push({ x: r(), y: r() * 0.55, b: r(), t: r() * 6 });
  const clouds = []; for (let i = 0; i < 7; i++) clouds.push({ x: r() * 900, y: 30 + r() * 60, w: 40 + r() * 70, s: 2 + r() * 3 });
  return { layers, stars, clouds, far, shops };
}

// ------------------------------------------------------------------ per-frame drawing
let skyC = null, skyKey = '';
function skyCanvas() {
  const k = game.vw + 'x' + game.rs;
  if (skyKey === k) return skyC;
  const [c, x] = makeCanvas(4, WH);
  const g = x.createLinearGradient(0, 0, 0, WH); g.addColorStop(0, P.sky0); g.addColorStop(0.35, P.sky1); g.addColorStop(0.62, P.sky2); g.addColorStop(0.78, P.sky3); g.addColorStop(1, '#2a1630');
  x.fillStyle = g; x.fillRect(0, 0, 4, WH); skyC = c; skyKey = k; return c;
}
const moonC = (() => {
  const [c, x] = makeCanvas(32, 32); const r = rng(77);
  for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const d = Math.hypot(i - 15.5, j - 15.5); if (d < 14) { const shade = 0.82 + 0.18 * (1 - (i + j) / 62); const crater = r() < 0.08 ? 0.86 : 1; const v = Math.floor(232 * shade * crater); x.fillStyle = `rgb(${v},${v - 14},${v + 4})`; x.fillRect(i, j, 1, 1); } }
  return c;
})();

export function drawSky(ctx, S, camX, camY) {
  const vw = game.vw, vh = game.vh, t = game.time;
  ctx.drawImage(skyCanvas(), 0, camY, 4, vh, 0, 0, vw, vh);
  for (const s of S.stars) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.8 + s.t)); ctx.globalAlpha = 0.25 + s.b * 0.5 * tw; ctx.fillStyle = s.b > 0.85 ? '#fff0ff' : '#c8c0e8'; ctx.fillRect(Math.floor(s.x * vw), Math.floor(s.y * WH - camY), 1, 1); }
  ctx.globalAlpha = 1;
  // moon with halo (barely moves: very far)
  const mx = Math.round(vw * 0.7 - camX * 0.02), my = 46 - camY;
  const g = ctx.createRadialGradient(mx, my, 6, mx, my, 70); g.addColorStop(0, 'rgba(230,200,255,.35)'); g.addColorStop(0.4, 'rgba(160,110,200,.12)'); g.addColorStop(1, 'rgba(80,40,120,0)');
  ctx.fillStyle = g; ctx.fillRect(mx - 70, my - 70, 140, 140);
  ctx.drawImage(moonC, mx - 16, my - 16, 32, 32);
  // drifting clouds
  for (const c of S.clouds) {
    const cx = ((c.x + t * c.s - camX * 0.05) % (vw + 200) + vw + 200) % (vw + 200) - 100, cy = c.y - camY;
    ctx.fillStyle = 'rgba(40,28,64,.75)'; ctx.fillRect(Math.round(cx), Math.round(cy), Math.round(c.w), 4); ctx.fillRect(Math.round(cx + c.w * 0.15), Math.round(cy - 3), Math.round(c.w * 0.5), 3); ctx.fillRect(Math.round(cx + c.w * 0.5), Math.round(cy - 5), Math.round(c.w * 0.3), 5);
    ctx.fillStyle = 'rgba(120,90,160,.35)'; ctx.fillRect(Math.round(cx + c.w * 0.15), Math.round(cy - 3), Math.round(c.w * 0.5), 1); ctx.fillRect(Math.round(cx + c.w * 0.5), Math.round(cy - 5), Math.round(c.w * 0.3), 1);
  }
}

// animated overlays over the static layers
export function drawFarLights(ctx, S, camX, camY) {
  const t = game.time; const lx = camX * 0.12;
  const on = Math.sin(t * 3) > 0.2;
  if (on) for (const f of S.far) { if (f.tower) { const sx = f.x - lx; ctx.fillStyle = '#ff3a4a'; ctx.fillRect(Math.round(sx), Math.round(f.y - 13 - camY + 40 - 40), 1, 1); continue; } if (f.roof === 2 && f.w > 16) { const sx = f.x + (f.w / 2 | 0) - lx; if (sx > -2 && sx < game.vw + 2) { ctx.fillStyle = '#ff3a4a'; ctx.fillRect(Math.round(sx), Math.round(f.y - 11 - camY), 1, 1); } } }
}
export function drawWaterShimmer(ctx, camX, camY) {
  const t = game.time; ctx.fillStyle = 'rgba(200,170,255,.10)';
  for (let i = 0; i < 26; i++) { const x = ((i * 53 + t * 9) % (game.vw + 40)) - 20, y = 171 + ((i * 7) % 18) - camY; ctx.fillRect(Math.round(x), y, 4 + (i % 3) * 2, 1); }
}
