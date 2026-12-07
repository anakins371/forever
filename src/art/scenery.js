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
export const h = 0.5; // one HD pixel (layers are painted at the render scale, 2 when HD)
// deterministic 0..1 hash of integer coords (same answer in every chunk)
export const hsh = (i, j, s = 0) => { let n = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s | 0, 2147483647); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// lighten / darken a #rrggbb colour (memoised)
const shadeC = new Map();
export function shade(c, k) {
  const key = c + k; let v = shadeC.get(key); if (v) return v;
  const n = parseInt(c.slice(1), 16); const f = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  v = '#' + ((1 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)).toString(16).slice(1); shadeC.set(key, v); return v;
}
// bevelled block: light top/left HD edge, dark bottom/right HD edge
export function bevel(x, px, py, w, hh, c, hi = 1.3, lo = 0.6) { R(x, px, py, w, hh, c); R(x, px, py, w, h, shade(c, hi)); R(x, px, py, h, hh, shade(c, (hi + 1) / 2)); R(x, px, py + hh - h, w, h, shade(c, lo)); R(x, px + w - h, py, h, hh, shade(c, lo)); }
// vertical cylinder shading (pipes, posts, trunks): light stripe left of centre, dark rim right
export function cyl(x, px, py, w, hh, c) { R(x, px, py, w, hh, c); R(x, px + w * 0.25, py, Math.max(h, w * 0.2), hh, shade(c, 1.45)); R(x, px + w - Math.max(h, w * 0.25), py, Math.max(h, w * 0.25), hh, shade(c, 0.55)); }
function dither(x, px, py, w, h2, c, density, r) { x.fillStyle = c; for (let j = 0; j < h2; j++) for (let i = 0; i < w; i++) if (((i + j) & 1) === 0 && r() < density) x.fillRect(px + i, py + j, 1, 1); }
// soft round blob made of pixel rows (foliage, clouds)
export function blob(x, cx, cy, rx, ry, c, step = 1) {
  x.fillStyle = c;
  for (let j = -ry; j <= ry; j += step) { const w = rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry))); if (w > 0.2) x.fillRect(Math.round((cx - w) * 2) / 2, Math.round((cy + j) * 2) / 2, Math.round(w * 4) / 2, step); }
}
// HD film grain + tiny colour jitter over a painted chunk, so flat fills read as materials
function grain(cv, amt, seed) {
  if (!amt) return;
  const x = cv.getContext('2d'); const w = cv.width, hh = cv.height; let d;
  try { d = x.getImageData(0, 0, w, hh); } catch (e) { return; }
  const a = d.data;
  for (let j = 0; j < hh; j++) for (let i = 0; i < w; i++) {
    const k = (j * w + i) * 4; if (!a[k + 3]) continue;
    const n = (hsh(i + seed * 4096, j, 91) - 0.5) * amt, m = (hsh(i, j + seed * 977, 17) - 0.5) * amt * 0.35;
    a[k] = a[k] + n + m; a[k + 1] = a[k + 1] + n; a[k + 2] = a[k + 2] + n - m;
  }
  x.putImageData(d, 0, 0);
}

// ------------------------------------------------------------------ chunked layer
const CW = 256;
class Layer {
  constructor(id, par, y0, h, width, paint, grainAmt = 0) { this.id = id; this.par = par; this.y0 = y0; this.h = h; this.width = width; this.paint = paint; this.grain = grainAmt; this.cache = new Map(); }
  chunk(i) {
    let c = this.cache.get(i);
    if (c && c.rs === game.rs) { this.cache.delete(i); this.cache.set(i, c); return c; }
    const rs = game.rs; const [cv, x] = makeCanvas(CW * rs, this.h * rs);
    x.setTransform(rs, 0, 0, rs, -i * CW * rs, -this.y0 * rs);
    try { this.paint(x, i * CW, (i + 1) * CW); if (rs > 1) grain(cv, this.grain, i); } catch (e) { console.error('[scenery]', this.id, e); }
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
      R(x, f.x, f.y, f.w, h, P.farRim); R(x, f.x, f.y, h, 150 - f.y, '#2a2244'); R(x, f.x + f.w - h, f.y, h, 150 - f.y, '#140f24');
      if (f.w > 18) for (let k = 0; k < f.w; k += f.w / 3) R(x, f.x + k, f.y + 2, h, 148 - f.y, '#1a142c');
      if (f.roof === 1) { R(x, f.x + 2, f.y - 4, f.w - 4, 4, P.far); R(x, f.x + 2, f.y - 4, f.w - 4, 1, P.farRim); }
      if (f.roof === 2) { R(x, f.x + f.w / 2 | 0, f.y - 10, 1, 10, P.far); }
      const r = rng(f.seed);
      for (let wy = f.y + 3; wy < 146; wy += 2.5) for (let wx = f.x + 1.5; wx < f.x + f.w - 1.5; wx += 1.5) {
        const v = r(); if (v < 0.24) { x.fillStyle = v < 0.02 ? P.pink : v < 0.05 ? P.cool : v < 0.12 ? P.warm : P.warm2; x.globalAlpha = 0.3 + r() * 0.5; x.fillRect(wx, wy, h, 1); x.globalAlpha = 1; }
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
      R(x, f.x, f.y, f.w, 142 - f.y, P.mid); R(x, f.x, f.y, f.w, h, P.midRim); R(x, f.x, f.y, h, 142 - f.y, '#1e1730'); R(x, f.x + f.w - 1, f.y, 1, 142 - f.y, '#0b0814');
      bevel(x, f.x - h, f.y - 1.5, f.w + 1, 1.5, '#1c1530', 1.4, 0.6);
      const r = rng(f.seed);
      if (r() < 0.4) { R(x, f.x + f.w * 0.3, f.y - 6, 4, 4.5, '#0f0b19'); R(x, f.x + f.w * 0.3, f.y - 6, 4, h, P.midRim); }
      for (let wy = f.y + 3; wy < 138; wy += 3.5) for (let wx = f.x + 2; wx < f.x + f.w - 3; wx += 2.5) {
        const v = r(); if (v < 0.3) { x.fillStyle = v < 0.03 ? P.pink : v < 0.2 ? P.warm : P.warm2; x.globalAlpha = 0.5 + r() * 0.45; x.fillRect(wx, wy, 1.5, 1.5); x.fillStyle = 'rgba(255,250,220,.5)'; x.fillRect(wx, wy, 1.5, h); x.globalAlpha = 1;
          // reflection in the water
          x.fillStyle = 'rgba(244,196,114,.13)'; x.fillRect(wx, 144 + (138 - wy) * 0.3, 1.5, h); }
      }
      R(x, f.x, 138, f.w, 4, 'rgba(255,160,110,.08)');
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
      const c0 = f.dark ? '#0f0b15' : '#151020';
      R(x, f.x, f.y, f.w, 182 - f.y, c0);
      // facade bays (slightly different render per building), floor ledges
      if (f.bays) for (let k = 0; k < f.w; k += f.w / f.bays) R(x, f.x + k, f.y, h, 182 - f.y, shade(c0, 0.7));
      const r = rng(f.seed);
      for (let wy = f.y + 7; wy < 168; wy += 12) {
        R(x, f.x, wy + 9.5, f.w, h, shade(c0, 1.6)); R(x, f.x, wy + 10, f.w, h, '#07050a');
        const balc = r() < 0.18;
        for (let wx = f.x + 4; wx < f.x + f.w - 8; wx += 9) { const v = r(); miniWin(x, wx, wy, 5, 7.5, v < (f.dark ? 0.2 : 0.42), v); }
        if (balc) { const bx = f.x + 3, bw2 = Math.min(f.w - 6, 22); R(x, bx, wy + 6, bw2, h, '#2a2436'); for (let k = 0; k < bw2; k += 1.5) R(x, bx + k, wy + 6, h, 3.5, '#0a080e'); R(x, bx, wy + 9.5, bw2, 1, '#1a1622'); }
      }
      // rooftop parapet, edge light/shade, street glow on the lower floors
      bevel(x, f.x - 1, f.y - 2, f.w + 2, 3, shade(c0, 1.5)); R(x, f.x + f.w - 2, f.y, 2, 182 - f.y, '#08060c'); R(x, f.x, f.y, h, 182 - f.y, shade(c0, 1.4));
      const g = x.createLinearGradient(0, 120, 0, 182); g.addColorStop(0, 'rgba(255,170,110,0)'); g.addColorStop(1, 'rgba(255,170,110,.10)'); x.fillStyle = g; x.fillRect(f.x, 120, f.w, 62);
      if (f.escape) for (let wy = f.y + 18; wy < 160; wy += 24) { const ew = f.w * 0.4; R(x, f.x + 6, wy, ew, 1, '#06050a'); R(x, f.x + 6, wy - 5, ew, h, '#06050a'); for (let k = 0; k < ew; k += 1.5) R(x, f.x + 6 + k, wy - 5, h, 5, '#06050a'); for (let k = 0; k < 10; k += h) R(x, f.x + 6 + ew - 10 + k, wy + 1 + k * 2.2, 1, h, '#06050a'); }
      if (f.tank) { const tx = f.x + f.w * 0.6; cyl(x, tx, f.y - 14, 12, 10, '#140f1c'); bevel(x, tx - 1, f.y - 15, 14, 2, '#1e1828'); R(x, tx + 1, f.y - 4, 1, 4, '#0d0a14'); R(x, tx + 10, f.y - 4, 1, 4, '#0d0a14'); for (let k = 0; k < 10; k += 2.5) R(x, tx, f.y - 13 + k, 12, h, '#0c0912'); }
      if (f.ant) { R(x, f.x + f.w * 0.3, f.y - 18, h, 16, '#0a080e'); R(x, f.x + f.w * 0.3 - 3, f.y - 14, 6.5, h, '#0a080e'); R(x, f.x + f.w * 0.3 - 2, f.y - 10, 4.5, h, '#0a080e'); }
    }
    for (const t of trees) {
      if (t.x + 40 < a || t.x - 40 > b) continue;
      cyl(x, t.x - 2, t.y, 4, 182 - t.y, '#160e16');
      const r = rng(t.seed);
      for (let k = 0; k < 26; k++) { const ang = r() * 6.28, d = Math.sqrt(r()); blob(x, t.x + Math.cos(ang) * d * t.r, t.y - 6 + Math.sin(ang) * d * t.r * 0.55, 4 + r() * 6, 3 + r() * 4, k < 12 ? '#331731' : '#482041', 0.5); }
      for (let k = 0; k < 40; k++) { x.fillStyle = r() < 0.5 ? '#6c3058' : '#82406c'; x.fillRect(t.x + (r() - 0.5) * t.r * 1.8, t.y - 10 + (r() - 0.5) * t.r, 1, h); }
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
      fence(x, p0, p1);
      hedge(x, p0, p1, 150);
      for (const t of feat.trees) if (t.x + 60 > a && t.x - 60 < b) blossom(x, t);
      for (const fb of feat.beds) if (fb.x + 30 > a && fb.x < b) flowerBed(x, fb);
    }
    // ---- overlook balustrade
    if (sb > SEC.overlook[0] && sa < SEC.overlook[1]) {
      const p0 = Math.max(sa, SEC.overlook[0]), p1 = Math.min(sb, SEC.overlook[1]);
      bevel(x, p0, 167, p1 - p0, 5, P.stone1, 1.5, 0.5);
      for (let px = Math.floor(p0 / 6) * 6; px < p1; px += 6) {
        // turned baluster: neck, belly, foot (moonlight from the left)
        R(x, px + 1.5, 150, 2, 17, P.stone1); R(x, px + 1, 152, 3, 2, P.stone1); R(x, px + 0.5, 157, 4, 6, P.stone1); R(x, px + 1, 163, 3, 2, P.stone1); R(x, px + 0.5, 165, 4, 2, P.stone2);
        R(x, px + 1, 157, h, 6, P.stone3); R(x, px + 1.5, 150, h, 7, P.stone2); R(x, px + 4, 157, h, 6, P.stone0); R(x, px + 3, 150, h, 17, P.stone0);
        if (hsh(px, 1, 3) < 0.2) R(x, px + 2, 159, h, 3, '#1e2a22');
      }
      bevel(x, p0, 144.5, p1 - p0, 5.5, P.stone2, 1.6, 0.5); R(x, p0, 150, p1 - p0, 1, 'rgba(0,0,0,.45)');
      for (let px = Math.floor(p0); px < p1; px += 1) if (hsh(px, 2, 5) < 0.08) R(x, px, 145, 1, h, 'rgba(200,190,255,.35)'); // rain beads
      for (let px = SEC.overlook[0] + 20; px < SEC.overlook[1]; px += 72) if (px + 10 > p0 && px - 2 < p1) {
        bevel(x, px, 138, 8, 34, P.stone2, 1.5, 0.5); bevel(x, px - 1, 136, 10, 2.5, P.stone3); for (let y = 144; y < 170; y += 6) R(x, px + h, y, 7, h, P.stone1);
        blob(x, px + 4, 134, 3, 2, '#2a3a2a', 0.5); R(x, px + 2, 132.5, 1, h, '#e46aa0'); R(x, px + 5, 133, 1, h, '#f2e2ee'); // potted plant
      }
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

// a lit or dark sash window with frame, mullions, sill, curtains and glass reflections
function win(x, wx, wy, ww, wh, lit, v, o = {}) {
  const fr = o.frame || '#0b0910';
  R(x, wx - 1, wy - 1, ww + 2, wh + 2, fr); R(x, wx - 1, wy - 1.5, ww + 2, h, shade(o.wall || '#2a2030', 1.5));
  if (lit) {
    const g = x.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, v < 0.5 ? '#f0c07a' : '#e6a66a'); g.addColorStop(1, v < 0.5 ? '#a8683e' : '#8a4a3a'); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    // room depth: ceiling lamp glow, back wall, a shelf or a picture
    R(x, wx, wy, ww, h, '#ffe2a8'); R(x, wx + ww * 0.15, wy + wh * 0.55, ww * 0.7, h, 'rgba(60,30,20,.35)');
    if (v > 0.35) R(x, wx + ww * 0.55, wy + wh * 0.2, ww * 0.25, wh * 0.22, 'rgba(70,36,30,.45)');
    // curtains (pulled to the sides) with HD folds
    const cc = ['#8a3040', '#3a4a6a', '#6a5a3a', '#7a3a6a'][(v * 4) | 0];
    const cw = ww * (0.18 + v * 0.14);
    R(x, wx, wy, cw, wh, cc); R(x, wx + ww - cw, wy, cw, wh, cc);
    for (let k = 1; k < cw; k += 1.5) { R(x, wx + k, wy, h, wh, shade(cc, 0.7)); R(x, wx + ww - k, wy, h, wh, shade(cc, 0.7)); }
    R(x, wx, wy, ww, 1, shade(cc, 0.8));
    if (v > 0.8) { R(x, wx + ww * 0.45, wy + wh - 6, 3, 6, 'rgba(30,16,20,.85)'); R(x, wx + ww * 0.45 + 0.5, wy + wh - 8, 2, 2, 'rgba(30,16,20,.85)'); } // someone at home
  } else {
    const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, '#1e1c2c'); g.addColorStop(1, '#0c0b14'); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    x.globalAlpha = 0.18; for (let k = -wh; k < ww; k += 5) for (let s = 0; s < Math.min(wh, 4); s += h) R(x, wx + k + s, wy + s * 2.5 - 0, h, h, '#c8c0f0'); x.globalAlpha = 1;
    if (v > 0.6) { R(x, wx, wy, ww, wh * 0.55, '#16121e'); for (let k = 1; k < wh * 0.55; k += 1) R(x, wx, wy + k, ww, h, '#100d16'); } // blind
  }
  R(x, wx + ww / 2 - h / 2, wy, h, wh, fr); R(x, wx, wy + wh * 0.45, ww, h, fr);           // mullions
  R(x, wx + h, wy + h, h, wh - 1, 'rgba(255,255,255,.12)');                                // glass edge glint
  const sl = o.sill || '#3a3446';
  R(x, wx - 1.5, wy + wh + 1, ww + 3, 1.5, sl); R(x, wx - 1.5, wy + wh + 1, ww + 3, h, shade(sl, 1.4)); R(x, wx - 1, wy + wh + 2.5, ww + 2, h, 'rgba(0,0,0,.45)');
  if (o.flowers) for (let k = 0; k < ww; k += 1.5) { R(x, wx + k, wy + wh - 1 - hsh(k * 2, wy, 5) * 2, 1, 1.5, hsh(k * 2, wy, 9) < 0.5 ? '#e46aa0' : '#f2e2ee'); R(x, wx + k + h, wy + wh + h, h, 1, '#2f4a30'); }
}

// two-storey corner building: flat above, shop at street level
function miniWin(x, wx, wy, ww, wh, lit, v) {
  R(x, wx - h, wy - h, ww + 1, wh + 1, '#07050a');
  if (lit) {
    R(x, wx, wy, ww, wh, v < 0.08 ? '#c98a5a' : v < 0.2 ? '#f0c27a' : '#e0a865'); R(x, wx, wy, ww, h, '#fbe0a8');
    const cc = ['#7a2a3a', '#2a3a5a', '#5a4a2a'][(v * 30 | 0) % 3]; R(x, wx, wy, ww * 0.3, wh, cc); if (v > 0.3) R(x, wx + ww * 0.7, wy, ww * 0.3, wh, cc);
    if (v > 0.5 && v < 0.56) R(x, wx + ww * 0.4, wy + wh - 3, 1.5, 3, '#2a1820');
  } else { R(x, wx, wy, ww, wh, '#120f1a'); R(x, wx, wy, h, wh, '#1e1a2a'); if (v > 0.7) R(x, wx, wy, ww, wh * 0.5, '#0e0b14'); }
  R(x, wx + ww / 2 - h / 2, wy, h, wh, '#07050a');
  R(x, wx - h, wy + wh + h, ww + 1, h, '#2a2436');
}
function fence(x, p0, p1) {
  // wrought-iron railing: spear-topped bars, two rails, HD highlights
  for (let px = Math.floor(p0 / 4) * 4; px < p1; px += 4) { R(x, px, 128, 1, 26, P.iron); R(x, px, 128, h, 26, '#2a2634'); R(x, px - h, 127, 2, 1, P.iron); R(x, px, 125.5, 1, 1.5, P.iron); R(x, px + h / 2, 125, h, h, '#3a3646'); }
  for (const y of [132, 146]) { R(x, p0, y, p1 - p0, 1, P.iron); R(x, p0, y, p1 - p0, h, '#2c2838'); }
  for (let px = Math.floor(p0 / 48) * 48; px < p1; px += 48) { bevel(x, px - 1.5, 124, 4, 30, '#141018', 1.8, 0.5); R(x, px - 2, 122, 5, 2, '#141018'); }
}
function pavers(x, a, b, y0, y1, sw, shh, base, seed, joint) {
  for (let row = 0, y = y0; y < y1; row++, y += shh) {
    const off = row % 2 ? sw / 2 : 0, hh = Math.min(shh, y1 - y);
    for (let c = Math.floor((a - off) / sw) - 1; c * sw + off < b; c++) {
      const px = c * sw + off, v = hsh(c, row, seed), col = shade(base, 0.86 + v * 0.3);
      R(x, px, y, sw, hh, joint); R(x, px + h, y + h, sw - h, hh - h, col);
      R(x, px + h, y + h, sw - 1, h, shade(col, 1.3)); R(x, px + h, y + hh - h, sw - h, h, shade(col, 0.7));
      if (v > 0.9) { let cx = px + 2 + v * (sw - 4), cy = y + 1; for (let k = 0; k < hh * 2 - 2; k++) { R(x, cx, cy, h, h, joint); cx += hsh(c, k, row) < 0.5 ? h : -h; cy += h; } }
      if (v < 0.05) R(x, px + 1, y + 1, sw - 2, hh - 1.5, 'rgba(150,140,220,.10)');            // standing water
    }
  }
}
function shop(x, s) {
  const { x: sx, w, kind } = s; const G = 92; // top of the ground floor
  const wall = kind.wall, wallHi = shade(wall, 1.25), wallLo = shade(wall, 0.65);
  // ---- upper floor (plaster or brick) + cornice
  if (kind.brick) bricks(x, sx, sx + w, 40, G, s.x, kind.brick); else { R(x, sx, 40, w, G - 40, shade(wall, 0.9)); for (let k = 0; k < w; k += 1) if (hsh(k, sx, 3) < 0.35) R(x, sx + k, 40, h, 8 + hsh(sx, k, 4) * 40, 'rgba(0,0,0,.12)'); }
  bevel(x, sx - 2, 36, w + 4, 4, '#2a2432'); R(x, sx - 2, 40, w + 4, 1, 'rgba(0,0,0,.5)');
  const nwin = w > 150 ? 3 : 2;
  for (let i = 0; i < nwin; i++) { const ww = 20, wx = sx + (w / nwin) * (i + 0.5) - ww / 2, v = hsh(sx, i, 11); win(x, wx, 50, ww, 26, v < 0.62, v, { wall, flowers: v > 0.75 }); }
  bevel(x, sx - 1, G - 4, w + 2, 4, '#2c2634');                                                   // string course
  // ---- ground floor wall
  R(x, sx, G, w, 172 - G, wall);
  for (let k = 0; k < w; k += 1) if (hsh(k, sx, 7) < 0.25) R(x, sx + k, G, h, 4 + hsh(sx, k, 8) * 60, wallLo + '40');
  // pilasters with HD bevel and base
  for (const px of [sx, sx + w - 5]) { bevel(x, px, G, 5, 76, shade(wall, 0.75), 1.4, 0.5); bevel(x, px - 0.5, 160, 6, 12, '#24202c'); }
  // sign board (lit letters + glow)
  const tw = pixTextW(kind.name); const tx = sx + (w - tw) / 2 | 0;
  bevel(x, tx - 6, G + 2, tw + 12, 12, '#0e0b12', 1.8, 0.5); R(x, tx - 5, G + 3, tw + 10, 10, kind.sign);
  x.globalAlpha = 0.25; R(x, tx - 4, G + 4, tw + 8, 8, kind.signText); x.globalAlpha = 1; R(x, tx - 5, G + 3, tw + 10, 10, 'rgba(0,0,0,.45)');
  pixText(x, kind.name, tx, G + 5.5, kind.signText);
  R(x, tx - 3, G + 14, 1, 2, '#0a080c'); R(x, tx + tw + 2, G + 14, 1, 2, '#0a080c');
  // shop window
  const wx = sx + 9, ww = w - 48, wy = G + 26, wh = 40;
  if (kind.shutter) {
    bevel(x, wx - 2, wy - 6, ww + 34, 7, '#1a1820'); // shutter box
    for (let j = 0; j < wh + 14; j += 1.5) { R(x, wx, wy + 1 + j, ww + 30, 1, '#2a2832'); R(x, wx, wy + 1 + j, ww + 30, h, '#3a3844'); }
    for (let k = 4; k < ww + 26; k += 3) if (hsh(k, 1, sx) < 0.4) R(x, wx + k, wy + 4 + hsh(k, 2, sx) * 30, h, 8 + hsh(k, 3, sx) * 14, 'rgba(10,8,14,.4)');
    pixText(x, 'FECHADO', wx + ww / 2 - 4, wy + 20, '#8a8494'); R(x, wx + ww / 2 - 6, wy + 18, 34, h, '#4a4652'); R(x, wx + ww / 2 - 6, wy + 26.5, 34, h, '#4a4652');
    R(x, wx + ww / 2 + 8, wy + wh + 12, 6, 2, '#5a5662'); R(x, wx + ww / 2 + 10, wy + wh + 14, 2, 1, '#7a7682'); // padlock
  } else {
    R(x, wx - 2, wy - 2, ww + 4, wh + 4, '#0a0810'); R(x, wx - 2, wy - 2, ww + 4, h, '#4a4458');
    const g = x.createLinearGradient(0, wy, 0, wy + wh); g.addColorStop(0, shade(kind.glass, 1.6)); g.addColorStop(0.5, kind.glass); g.addColorStop(1, shade(kind.glass, 0.55)); x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    // interior: back wall, ceiling lights, counter
    R(x, wx, wy, ww, 2, shade(kind.glass, 0.6)); for (let k = 8; k < ww - 4; k += 22) { R(x, wx + k, wy + 2, 6, 1, '#fff0c8'); x.globalAlpha = 0.18; blob(x, wx + k + 3, wy + 8, 9, 6, '#ffdca0'); x.globalAlpha = 1; }
    if (kind.items === 'cafe') {
      R(x, wx, wy + 9, ww, 1, '#a8703c'); for (let k = 2; k < ww - 2; k += 4) { R(x, wx + k, wy + 5, 2.5, 3.5, ['#d8a060', '#c08050', '#e8c090'][(k / 4 | 0) % 3]); R(x, wx + k, wy + 5, 2.5, h, '#f4d8a8'); }
      R(x, wx + 2, wy + 14, ww * 0.35, 9, '#2a1c16'); R(x, wx + 3, wy + 15, ww * 0.35 - 2, 3, '#e8e0d0'); pixText(x, 'MENU', wx + 5, wy + 18.5, '#3a2a20', 0.5); // chalk menu
      for (let k = 0; k < ww - 10; k += 15) { const tx2 = wx + 6 + k; R(x, tx2, wy + 27, 10, 1.5, '#3a2418'); R(x, tx2, wy + 27, 10, h, '#6a4428'); R(x, tx2 + 4.5, wy + 28.5, 1, 10, '#2a1810'); R(x, tx2 + 3, wy + 38, 4, h, '#2a1810'); R(x, tx2 + 2, wy + 24, 2, 3, '#e8e0d8'); R(x, tx2 + 2.5, wy + 23.5, 1, h, 'rgba(255,255,255,.5)'); }
    }
    if (kind.items === 'flores') {
      for (let st2 = 0; st2 < 2; st2++) { R(x, wx, wy + 18 + st2 * 14, ww, 1.5, '#3a2a30'); R(x, wx, wy + 18 + st2 * 14, ww, h, '#5a4450'); }
      for (let k = 1; k < ww - 2; k += 2.5) for (let st2 = 0; st2 < 2; st2++) {
        const by = wy + 18 + st2 * 14, c = ['#ff8fbf', '#ffd0e4', '#d04a7a', '#f6c64e', '#ffffff', '#c84a6a'][(hsh(k * 2, st2, 4) * 6) | 0];
        R(x, wx + k + h, by - 6, h, 6, '#2f4a30'); blob(x, wx + k + 0.75, by - 7, 1.2, 1, c, 0.5); R(x, wx + k + h, by - 8, h, h, shade(c, 1.3));
      }
      R(x, wx + ww - 16, wy + 30, 10, 8, '#6a4a3a'); R(x, wx + ww - 16, wy + 30, 10, h, '#8a6a5a'); for (let k = 0; k < 10; k += 1.5) blob(x, wx + ww - 15 + k, wy + 28, 1.4, 1.2, k % 3 ? '#ff8fbf' : '#ffd0e4', 0.5);
    }
    if (kind.items === 'livros') { for (let sh = 0; sh < 3; sh++) { R(x, wx, wy + 12 + sh * 12, ww, 1.5, '#3a2418'); R(x, wx, wy + 12 + sh * 12, ww, h, '#6a4a30'); for (let k = 0; k < ww; k += 1.5) { const hb = 6 + hsh(k * 2, sh, 6) * 3.5; R(x, wx + k, wy + 12 + sh * 12 - hb, 1, hb, ['#7a3040', '#304a7a', '#7a6a30', '#4a7a50', '#5a3a6a', '#8a7a6a'][(hsh(k * 2, sh, 2) * 6) | 0]); R(x, wx + k, wy + 12 + sh * 12 - hb + 1, 1, h, 'rgba(255,230,180,.35)'); } } }
    // glass: reflections, condensation, lettering
    x.globalAlpha = 0.14; for (let k = 0; k < ww; k += 26) { x.beginPath(); x.moveTo(wx + k, wy + wh); x.lineTo(wx + k + 10, wy + wh); x.lineTo(wx + k + 26, wy); x.lineTo(wx + k + 16, wy); x.fill(); } x.globalAlpha = 1;
    R(x, wx, wy, ww, h, 'rgba(255,255,255,.35)'); R(x, wx + 3, wy + 2, h, wh - 4, 'rgba(255,255,255,.12)');
    // kick plate under the window
    bevel(x, wx - 2, wy + wh + 2, ww + 4, 168 - (wy + wh + 2), '#1c1822');
  }
  // door with panels, transom, handle and a step
  if (!kind.shutter) {
    const dx = sx + w - 33, dy = G + 18;
    R(x, dx - 2, dy - 2, 24, 172 - dy, '#0a0810'); bevel(x, dx, dy, 20, 168 - dy, kind.door, 1.35, 0.55);
    R(x, dx + 2, dy + 2, 16, 6, shade(kind.glass, 1.4)); R(x, dx + 2, dy + 2, 16, h, '#fff2d0'); // transom
    R(x, dx + 3, dy + 10, 14, 22, kind.glass); R(x, dx + 3, dy + 10, 14, h, 'rgba(255,255,255,.35)'); R(x, dx + 10, dy + 10, h, 22, shade(kind.door, 0.6));
    bevel(x, dx + 3, dy + 35, 14, 13, shade(kind.door, 0.85)); R(x, dx + 15, dy + 33, 1.5, 3, '#d8b070'); R(x, dx + 15, dy + 33, h, h, '#fff0c0');
    if (kind.items === 'cafe' || kind.items === 'flores') { R(x, dx + 5, dy + 17, 10, 5, '#e8e0d0'); pixText(x, 'ABERTO', dx + 5.5, dy + 18.5, '#3a7a4a', 0.5); }
    bevel(x, dx - 3, 168, 26, 4, '#3a3444');
  }
  // awning: striped canvas, shaded folds, scalloped valance
  if (kind.awn) {
    const ay = G + 16, aw = w - 6, ah = 9;
    for (let k = 0; k < aw; k += 6) {
      const c = (k / 6) % 2 ? kind.awn : '#d8d0c8';
      const g = x.createLinearGradient(0, ay, 0, ay + ah); g.addColorStop(0, shade(c, 0.6)); g.addColorStop(1, c); x.fillStyle = g; x.fillRect(sx + 3 + k, ay, 6, ah);
      R(x, sx + 3 + k, ay + ah, 6, 1.5, c); blob(x, sx + 6 + k, ay + ah + 1.5, 3, 1.5, c, 0.5); R(x, sx + 3 + k, ay + ah + h, 6, h, shade(c, 1.15));
    }
    R(x, sx + 3, ay, aw, h, 'rgba(255,255,255,.25)'); R(x, sx + 3, ay + ah + 3.5, aw, 1.5, 'rgba(0,0,0,.35)');
    for (let k = 0; k <= aw; k += aw / 3) R(x, sx + 3 + k, ay - 1, h, ah + 2, '#16121a');            // arms
  }
  // street-level clutter: drainpipe, meter box, house number
  cyl(x, sx + w - 3, 40, 2, 132, '#1e1a24'); for (let y = 52; y < 168; y += 24) R(x, sx + w - 3.5, y, 3, 1, '#121016');
  bevel(x, sx + 6, 136, 6, 8, '#3a3a40'); R(x, sx + 7, 138, 4, 2, '#8a9a8a');
  R(x, sx + 7, G + 20, 6, 4, '#24304a'); R(x, sx + 7, G + 20, 6, h, '#4a5a7a'); pixText(x, String(10 + (sx % 90)), sx + 7.5, G + 21, '#e8e8f0', 0.5);
  // ambient occlusion where the wall meets the pavement
  const g2 = x.createLinearGradient(0, 158, 0, 172); g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,.45)'); x.fillStyle = g2; x.fillRect(sx, 158, w, 14);
}
function gate(x) {
  for (const px of [744, 790]) {
    // stone pillar in courses, cap and lantern
    for (let y = 92; y < 170; y += 6) bevel(x, px, y, 10, 6, hsh(px, y, 3) < 0.5 ? '#2a2434' : '#2e2838', 1.35, 0.55);
    bevel(x, px - 1.5, 88, 13, 4, '#3a3246'); bevel(x, px + 1, 85, 8, 3, '#342c40');
    R(x, px + 2, 76, 6, 9, '#1a1420'); R(x, px + 3, 77, 4, 7, '#ffd690'); R(x, px + 3, 77, 4, h, '#fff2c8'); R(x, px + 5, 77, h, 7, '#1a1420'); R(x, px + 1.5, 75, 7, 1.5, '#241c2a');
  }
  // wrought-iron arch with scrollwork and the park sign
  for (let k = 0; k <= 36; k += h) { const yy = 92 - Math.sin((k / 36) * Math.PI) * 12; R(x, 754 + k, yy, h, 1.5, P.iron); R(x, 754 + k, yy + 4, h, h, P.iron); }
  for (let k = 3; k < 36; k += 4) { const yy = 92 - Math.sin((k / 36) * Math.PI) * 12; R(x, 754 + k, yy + 1, h, 3, P.iron); }
  bevel(x, 749, 63, 48, 15, '#100c14', 2, 0.5); R(x, 750.5, 64.5, 45, 12, '#2a1630'); R(x, 750.5, 64.5, 45, h, '#4a2a50');
  pixText(x, 'PARQUE', 761, 66, '#f2d6e8'); pixText(x, 'MIRANTE', 759, 71, '#ff9cc8');
}
function hedge(x, a, b, y) {
  R(x, a, y + 4, b - a, 168 - y, P.leaf0);
  // leaf clusters: dark mass, lit top edge, HD speckle and blossoms
  for (let px = Math.floor(a); px < b; px += 1.5) { const v = hsh(px * 2, y, 1), hh = 3 + v * 4; R(x, px, y + 4 - hh, 1.5, hh, P.leaf1); R(x, px + h * (v < 0.5), y + 4 - hh, h, h, P.leaf2); }
  for (let px = Math.floor(a); px < b; px += h) { const v = hsh(px * 2, y, 2); if (v < 0.35) R(x, px, y + 2 + v * 40 % 14, h, h, v < 0.12 ? '#2e3a30' : '#0a0d0c'); else if (v > 0.965) R(x, px, y + 3 + (v * 300) % 10, h, h, v > 0.985 ? '#e8d8e8' : '#c86a9a'); }
  R(x, a, 166, b - a, 2, '#0b0e0e');
}
function blossom(x, t) {
  const r = rng(t.seed);
  // trunk with bark lines and branches
  cyl(x, t.x - 3, t.y, 6, 172 - t.y, P.trunk); for (let y = t.y; y < 170; y += 2.5) if (hsh(t.x, y * 2, 4) < 0.6) R(x, t.x - 2 + hsh(y * 2, t.x, 5) * 4, y, h, 2, '#0a060a');
  R(x, t.x - 5, 168, 10, 4, P.trunk); R(x, t.x - 6, 170, 12, 2, '#0e080e');
  for (let k = 0; k < 4; k++) { const dir = k % 2 ? 1 : -1; const by = t.y + 6 + k * 6; for (let s = 0; s < 14; s += h) R(x, t.x + dir * (3 + s), by - s * 0.7, 2 - s / 14, 2, P.trunk); }
  // canopy: dark underside → light crown, HD petals around the edge
  const cy = t.y - 12;
  const cl = []; for (let k = 0; k < 40; k++) { const ang = r() * Math.PI * 2, d = Math.sqrt(r()); cl.push([t.x + Math.cos(ang) * d * t.r * 1.15, cy + Math.sin(ang) * d * t.r * 0.62, 5 + r() * 7]); }
  cl.sort((p, q2) => q2[1] - p[1]);
  for (const [px, py, s] of cl) blob(x, px, py + 2, s, s * 0.7, P.bloom0, 0.5);
  for (const [px, py, s] of cl) blob(x, px - 1, py, s * 0.8, s * 0.55, P.bloom1, 0.5);
  for (const [px, py, s] of cl) if (py < cy + 4) blob(x, px - 2, py - 2, s * 0.5, s * 0.32, P.bloom2, 0.5);
  for (const [px, py, s] of cl) if (py < cy - 4) blob(x, px - 2.5, py - 3, s * 0.22, s * 0.14, P.bloom3, 0.5);
  for (let k = 0; k < 260; k++) { const ang = r() * Math.PI * 2, d = Math.sqrt(r()); const px = t.x + Math.cos(ang) * d * t.r * 1.3, py = cy + Math.sin(ang) * d * t.r * 0.75; R(x, px, py, h, h, py < cy ? P.bloom3 : r() < 0.5 ? P.bloom2 : '#3a1430'); }
  for (let k = 0; k < 80; k++) { const ang = r() * Math.PI * 2; const px = t.x + Math.cos(ang) * t.r * (1.1 + r() * 0.35), py = cy + Math.sin(ang) * t.r * (0.6 + r() * 0.25); R(x, px, py, h, h, P.bloom1); }
  // gaps of night sky through the crown
  for (let k = 0; k < 6; k++) { const px = t.x + (r() - 0.5) * t.r * 1.4, py = cy + (r() - 0.6) * t.r * 0.6; R(x, px, py, 1, h, '#2a163a'); }
  for (let k = 0; k < 30; k++) R(x, t.x + (r() - 0.5) * t.r * 2.4, 160 + r() * 11, h, h, P.bloom2);
}
function flowerBed(x, fb) {
  bevel(x, fb.x, 164, fb.w, 8, '#2a2432'); R(x, fb.x + 1, 165, fb.w - 2, 2, '#120e10');
  for (let k = 0; k < fb.w; k += 1.5) { const v = hsh(fb.x, k * 2, 1); const c = v < 0.4 ? '#e46aa0' : v < 0.7 ? '#f2e2ee' : '#a04a8a'; R(x, fb.x + k + h, 161 - v * 3, h, 4, '#22301e'); blob(x, fb.x + k + 0.75, 160.5 - v * 3, 1, 0.8, c, 0.5); R(x, fb.x + k + h, 160 - v * 3, h, h, shade(c, 1.3)); }
}
// brick wall at a real-world scale (≈ 23 × 8 cm bricks next to a 1.75 m Gui): per-brick tone,
// HD top highlight and mortar joints, chipped bricks, rain streaks and grime
const BRICK = { mortar: '#130b0f', b: ['#2c181c', '#321b1f', '#28161a', '#38201f', '#2e1a20', '#241418', '#3a2222'] };
function bricks(x, a, b, top, bot, seed, pal = BRICK) {
  R(x, a, top, b - a, bot - top, pal.mortar);
  const bw = 6, bh = 2.5;
  for (let row = 0, y = top; y < bot; row++, y += bh) {
    const off = row % 2 ? bw / 2 : 0;
    for (let c = Math.floor((a - off) / bw) - 1; c * bw + off < b; c++) {
      const px = c * bw + off, v = hsh(c, row, seed); const base = pal.b[Math.floor(v * pal.b.length)];
      R(x, px + h, y + h, bw - h, bh - h, base);
      R(x, px + h, y + h, bw - h, h, shade(base, 1.28));
      R(x, px + bw - h, y + h, h, bh - h, shade(base, 0.75));
      const w2 = hsh(row, c, seed + 3);
      if (w2 < 0.04) R(x, px + 1.5, y + h, 2, bh - h, pal.mortar);                       // chipped
      else if (w2 < 0.1) R(x, px + h, y + h, bw - h, bh - h, shade(base, 1.18));          // newer brick
      else if (w2 > 0.97) R(x, px + 1, y + 1, 1, 1, '#1f2a22');                              // moss
    }
  }
  // rain streaks running down from the top, grime toward the ground
  for (let c = Math.floor(a / 3); c * 3 < b; c++) { const v = hsh(c, 7, seed); if (v < 0.22) { x.globalAlpha = 0.18 + v; R(x, c * 3 + (v * 6 | 0) * h, top, h, 12 + v * 140, '#07040a'); x.globalAlpha = 1; } }
  const g = x.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.25, 'rgba(0,0,0,0)'); g.addColorStop(0.8, 'rgba(10,5,10,.15)'); g.addColorStop(1, 'rgba(10,5,10,.6)');
  x.fillStyle = g; x.fillRect(a, top, b - a, bot - top);
  R(x, a, bot - 4, b - a, 4, '#0d080b'); R(x, a, bot - 4, b - a, h, '#22161a');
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
    for (let k = 0; k < 10; k++) R(x, g.x - 8 + k * 2.5, 140 + (k % 3), h, 6 + (k % 4) * 1.5, '#cfc4d8'); // drips
    for (let k = 0; k < 40; k++) R(x, g.x - 14 + hsh(k, 1, g.x) * 30, 112 + hsh(k, 2, g.x) * 34, h, h, 'rgba(232,224,240,.5)'); // overspray
  }
  if (g.k === 'tag') { x.globalAlpha = 0.7; pixText(x, g.t, g.x, 128 + (g.x % 20), g.c, 2); x.globalAlpha = 0.35; pixText(x, g.t, g.x + h, 128.5 + (g.x % 20), '#000', 2); x.globalAlpha = 1; }
  if (g.k === 'door') {
    R(x, g.x - 2, 122, 30, 50, '#0a0709'); bevel(x, g.x, 124, 26, 48, '#2a2630', 1.4, 0.5);
    for (const yy of [128, 150]) bevel(x, g.x + 3, yy, 20, 18, '#24202a', 1.3, 0.6);
    for (let k = 0; k < 6; k++) { R(x, g.x + 1.5, 127 + k * 8, h, h, '#5a5462'); R(x, g.x + 24, 127 + k * 8, h, h, '#5a5462'); }
    bevel(x, g.x + 19, 147, 4, 2, '#8a8090'); R(x, g.x + 2, 168, 22, 1, 'rgba(255,224,160,.15)');
    R(x, g.x + 7, 112, 12, 4, '#1a1418'); R(x, g.x + 9, 116, 8, 3, '#3a3438'); R(x, g.x + 10, 116.5, 6, 2, '#ffe0a0'); for (let k = 0; k < 6; k += 1.5) R(x, g.x + 10 + k, 116, h, 3, '#2a2428');
    pixText(x, 'SAIDA', g.x + 5, 120, '#5a5462', 0.5);
  }
  if (g.k === 'pipe') { cyl(x, g.x, 40, 3, 132, '#16141c'); for (let y = 60; y < 170; y += 30) bevel(x, g.x - 1, y, 5, 2, '#1e1c24'); R(x, g.x - 2, 168, 7, 4, '#0e0c12'); x.globalAlpha = 0.4; R(x, g.x + 1, 172, h, 3, '#8aa0c0'); x.globalAlpha = 1; }
  if (g.k === 'ac') {
    bevel(x, g.x, 92, 22, 16, '#3a3a44', 1.4, 0.5); for (let k = 2; k < 13; k += 1.5) R(x, g.x + k, 94.5, h, 11, '#1a1a20');
    R(x, g.x + 14, 95, 6, 10, '#22222a'); blob(x, g.x + 17, 100, 2.6, 2.6, '#16161c', 0.5); R(x, g.x + 16.5, 97.5, 1, 5, '#3a3a44'); R(x, g.x + 14.5, 99.5, 5, 1, '#3a3a44');
    R(x, g.x + 2, 108, 2, 3, '#1e1e24'); cyl(x, g.x + 10, 108, 2, 64, '#141218'); for (let k = 0; k < 4; k++) R(x, g.x + 3 + k * 4, 108, h, 1 + k, 'rgba(0,0,0,.4)'); // rust drips
  }
  if (g.k === 'escape') {
    for (let y = 70; y < 160; y += 30) {
      bevel(x, g.x, y, 60, 2, '#121016', 1.8, 0.5); for (let k = 0; k < 60; k += 2) R(x, g.x + k, y - 8, h, 8, '#0a080c'); R(x, g.x, y - 8, 60, 1, '#0a080c'); R(x, g.x, y - 8, 60, h, '#24202a');
      for (let k = 0; k < 24; k += h) { R(x, g.x + 30 + k, y + 2 + k * 1.2, 1.5, h, '#0a080c'); if ((k * 2) % 3 === 0) R(x, g.x + 30 + k, y + 2 + k * 1.2, 1.5, h, '#22202a'); }
      R(x, g.x, y + 2, 60, 3, 'rgba(0,0,0,.25)');
    }
  }
  if (g.k === 'neon') { bevel(x, g.x - 2, 82, 34, 16, '#0a070c', 1.8, 0.5); pixText(x, 'BAR', g.x + 3, 86, '#3a1a2a', 2); R(x, g.x + 6, 79, h, 3, '#0a070c'); R(x, g.x + 24, 79, h, 3, '#0a070c'); }
  if (g.k === 'dock') {
    bevel(x, g.x - 4, 86, 128, 86, '#1c1820', 1.4, 0.5); R(x, g.x, 92, 120, 80, '#16121a');
    for (let y = 98; y < 164; y += 2.5) { R(x, g.x + 6, y, 108, 2, '#2a2630'); R(x, g.x + 6, y, 108, h, '#3a3642'); R(x, g.x + 6, y + 2, 108, h, '#121016'); }
    for (let k = 0; k < 108; k += 1) if (hsh(k, 3, g.x) < 0.3) R(x, g.x + 6 + k, 98 + hsh(k, 4, g.x) * 50, h, 6 + hsh(k, 5, g.x) * 20, 'rgba(90,50,30,.22)'); // rust
    bevel(x, g.x + 6, 94, 108, 4, '#0e0c12'); bevel(x, g.x, 164, 120, 8, '#2a2430');
    for (let k = 0; k < 120; k += 12) { R(x, g.x + k, 166, 6, 2, '#b89a30'); R(x, g.x + k, 166, 6, h, '#e8c860'); }
    bevel(x, g.x + 38, 81, 44, 9, '#0c0a10', 2, 0.5); pixText(x, 'GALPAO 9', g.x + 44, 83, '#a8a2b4');
    bevel(x, g.x + 102, 140, 6, 8, '#3a3440'); R(x, g.x + 104, 142, 2, 2, '#e04a4a');                  // switch box
  }
  if (g.k === 'end') { R(x, g.x, 40, W + 60 - g.x, 132, '#0b0709'); for (let y = 44; y < 172; y += 2.5) R(x, g.x, y, 60, h, '#140c10'); }
}
// --------------------------------------------- ground band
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
// pavers / slabs in staggered rows with per-stone tone, HD bevel and the odd crack
function groundSec(x, s, a, b, top, bot) {
  const r = rng(Math.floor(a) * 7 + 3);
  if (s === 'street' || s === 'gate') {
    R(x, a, top, b - a, bot - top, '#1a1622');
    R(x, a, 166, b - a, 6, '#14111c'); R(x, a, 171.5, b - a, h, '#0c0a12');
    pavers(x, a, b, 172, 226, 16, 9, '#211d2a', 41, '#0f0d15');
    if (s === 'street') {
      // granite curb, gutter, asphalt with worn lane paint and a drain grate
      bevel(x, a, 225.5, b - a, 3.5, '#353040', 1.5, 0.5); R(x, a, 229, b - a, 1, '#09080c');
      R(x, a, 230, b - a, 10, '#111017'); for (let k = 0; k < (b - a) * 3; k++) R(x, a + r() * (b - a), 230 + r() * 10, h, h, r() < 0.5 ? '#1c1a24' : '#08070b');
      for (let px = Math.floor(a / 40) * 40; px < b; px += 40) { R(x, px + 6, 236, 18, 1, '#4a4636'); for (let k = 0; k < 18; k += 1.5) if (hsh(px, k, 2) < 0.35) R(x, px + 6 + k, 236, 1, 1, '#111017'); }
      for (let px = Math.floor(a / 160) * 160 + 90; px < b; px += 160) { R(x, px, 229.5, 10, 3, '#06050a'); for (let k = 1; k < 10; k += 1.5) R(x, px + k, 230, h, 2, '#2a2832'); }
    }
  } else if (s === 'park') {
    R(x, a, top, b - a, bot - top, '#1c1824');
    // cobbled path
    for (let row = 0, y = 175; y < 226; row++, y += 3) {
      const off = row % 2 ? 2.25 : 0;
      for (let c = Math.floor((a - off) / 4.5) - 1; c * 4.5 + off < b; c++) {
        const px = c * 4.5 + off, v = hsh(c, row, 77), col = shade('#26202e', 0.8 + v * 0.4);
        R(x, px + h, y + h, 4, 2.5, col); R(x, px + 1, y + h, 3, h, shade(col, 1.35)); R(x, px + h, y + 2.5, 4, h, shade(col, 0.65));
        if (v > 0.96) R(x, px + 1, y + 1, 1, h, '#e07ab0');                                    // fallen petal
      }
    }
    // grass verges with HD blades
    R(x, a, 166, b - a, 9, '#111811');
    for (let px = Math.floor(a); px < b; px += h) { const v = hsh(px * 2, 1, 5); R(x, px, 172 + v * 2, h, 3 - v * 2, v < 0.5 ? '#1a251a' : '#223022'); if (v > 0.93) R(x, px, 171 + v, h, h, '#2e3e2a'); }
    R(x, a, 226, b - a, 14, '#0f150f');
    for (let px = Math.floor(a); px < b; px += h) { const v = hsh(px * 2, 2, 5); R(x, px, 224 + v * 2, h, 3, v < 0.5 ? '#17201a' : '#1e2a1e'); if (v > 0.97) R(x, px, 223 + v, h, h, '#e46aa0'); }
  } else if (s === 'overlook') {
    R(x, a, top, b - a, bot - top, '#211c2a');
    pavers(x, a, b, 173, 230, 28, 14, '#28222f', 13, '#141019');
    R(x, a, 166, b - a, 7, '#1a1622'); R(x, a, 172.5, b - a, h, '#2e2838');
    bevel(x, a, 230, b - a, 10, '#1a1520'); for (let px = Math.floor(a / 6) * 6; px < b; px += 6) R(x, px, 231, h, 9, '#110d16');
  } else {
    // alley: broken asphalt, puddles reflecting the sky, oil, litter
    R(x, a, top, b - a, bot - top, '#15121a');
    for (let k = 0; k < (b - a) * 4; k++) R(x, a + r() * (b - a), 172 + r() * 66, h + (r() < 0.2 ? h : 0), h, r() < 0.5 ? '#1f1b26' : '#0d0b11');
    for (let k = 0; k < (b - a) / 70; k++) {
      const px = a + r() * (b - a), py = 188 + r() * 40, rw = 9 + r() * 12;
      blob(x, px, py, rw + 1, 2.8, '#09080c', 0.5); blob(x, px, py, rw, 2.2, '#1a1830', 0.5); R(x, px - rw * 0.6, py - 1.5, rw * 0.9, h, 'rgba(180,160,240,.35)'); R(x, px - rw * 0.2, py, rw * 0.5, h, 'rgba(255,190,120,.18)');
    }
    for (let k = 0; k < (b - a) / 60; k++) { let px = a + r() * (b - a), py = 180 + r() * 44; for (let s2 = 0; s2 < 14; s2++) { R(x, px, py, h, h, '#09080c'); px += r() < 0.5 ? h : -h; py += h; } }
    for (let k = 0; k < (b - a) / 110; k++) { const px = a + r() * (b - a), py = 196 + r() * 30; blob(x, px, py, 5, 1.5, 'rgba(60,40,90,.35)', 0.5); }      // oil
    for (let k = 0; k < (b - a) / 50; k++) { const px = a + r() * (b - a), py = 178 + r() * 50; R(x, px, py, 1.5, 1, r() < 0.5 ? '#6a6470' : '#4a4038'); R(x, px, py, 1.5, h, '#8a8490'); }  // paper, cans
    R(x, a, 166, b - a, 6, '#0e0b12'); R(x, a, 171.5, b - a, h, '#1e1a24');
  }
  // wet sheen
  x.fillStyle = 'rgba(160,140,220,.035)'; for (let y = 176; y < 230; y += 3) x.fillRect(a, y, b - a, h);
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
  for (let px = SEC.overlook[1] + 20; px < W + 200;) { const w = 60 + r() * 50; blds.push({ x: toLayer(px, 0.6), w: w * 0.8, y: 24 + r() * 30, seed: px | 0, dark: true, escape: r() < 0.6, tank: r() < 0.5, bays: r() < 0.5 ? 2 : 0, ant: r() < 0.4 }); px += w; }
  for (let px = -120; px < SEC.gate[1];) { const w = 90 + r() * 60; blds.push({ x: toLayer(px, 0.6), w: w * 0.7, y: 14 + r() * 26, seed: (px + 999) | 0, escape: r() < 0.5, tank: r() < 0.4, bays: r() < 0.5 ? 3 : 0, ant: r() < 0.4 }); px += w; }
  // world back
  const SHOPS = [
    { name: 'CAFE LUAR', brick: BRICK, wall: '#2a1c22', glass: '#5a3a26', door: '#3a2418', awn: '#7a2a3a', sign: '#1a1014', signText: '#f4c472', items: 'cafe' },
    { name: 'FLORES', wall: '#1e2228', glass: '#3a2a38', door: '#2a3238', awn: '#2a5a5a', sign: '#141a1e', signText: '#ff9cc8', items: 'flores' },
    { name: 'PADARIA', wall: '#24201e', shutter: true, sign: '#18140f', signText: '#c8b08a' },
    { name: 'SEBO', brick: { mortar: '#16101a', b: ['#2a2030', '#30243a', '#261c2c', '#342838', '#2c2234'] }, wall: '#221a28', glass: '#3a2a20', door: '#2a1e30', awn: '#4a3a6a', sign: '#120e18', signText: '#d8c8ff', items: 'livros' },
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
    far: new Layer('far', 0.12, 20, 132, farW, paintFar(far), 5),
    mid: new Layer('mid', 0.3, 60, 116, midW, paintMid(mid, bridge), 7),
    backdrop: new Layer('backdrop', 0.6, 10, 172, W * 0.6 + 700, paintBackdrop(trees, blds), 9),
    back: new Layer('back', 1, 36, 140, W + 40, paintBack({ shops, trees: ptrees, beds, alley }), 12),
    ground: new Layer('ground', 1, 166, 74, W + 40, paintGround, 12),
    fore: new Layer('fore', 1.25, 212, 28, W * 1.25 + 700, paintFore(fore), 6),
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
