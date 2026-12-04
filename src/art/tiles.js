// Procedural 16x16 tile textures per region theme, baked once per region into a static layer.
import { rng, shade, makeCanvas, hashStr } from '../core/util.js';
import { game } from '../core/game.js';

export const T = 16;
export const THEMES = {
  mirante: { floor: '#1e2b2a', floor2: '#24382f', road: '#2b2a30', path: '#4a4250', carpet: '#5a4a3a', wall: '#1b2a22', wallTop: '#24402e', wallKind: 'hedge', wall2: '#3a3138', water: '#141c30', grassy: true },
  centro: { floor: '#2a2a33', floor2: '#2f3a33', road: '#1e1e24', path: '#3a3844', carpet: '#43324a', wall: '#3a2a2e', wallTop: '#2a2228', wallKind: 'building', wall2: '#2e3038', water: '#121a2a' },
  vila: { floor: '#2a2c34', floor2: '#253428', road: '#202026', path: '#3d3b46', carpet: '#4a3a30', wall: '#4a3e3a', wallTop: '#3a2a2a', wallKind: 'house', wall2: '#2e3a2e', water: '#121a2a', grassy: true },
  industrial: { floor: '#2c2c30', floor2: '#34302a', road: '#222226', path: '#3a3a3e', carpet: '#3a3226', wall: '#3a3e44', wallTop: '#2a2e34', wallKind: 'metal', wall2: '#4a3a2a', water: '#101820' },
  porto: { floor: '#2a2c30', floor2: '#3a2e22', road: '#24262a', path: '#4a3a2a', carpet: '#33302a', wall: '#2e3440', wallTop: '#232833', wallKind: 'metal', wall2: '#3a3226', water: '#0c1626', dock: true },
  distrito: { floor: '#28262a', floor2: '#26302a', road: '#1e1d22', path: '#36323a', carpet: '#3a2a2a', wall: '#3a3236', wallTop: '#2a2428', wallKind: 'ruin', wall2: '#2a2a2a', water: '#10161e', grassy: true },
  subterraneo: { floor: '#2a2e36', floor2: '#30343c', road: '#1a1a1e', path: '#3a3e48', carpet: '#2a2228', wall: '#22262e', wallTop: '#181a20', wallKind: 'tunnel', wall2: '#3a3020', water: '#0e1620' },
  mansao: { floor: '#2a2430', floor2: '#26302a', road: '#1c1a20', path: '#3e3644', carpet: '#5a1a28', wall: '#2e1e22', wallTop: '#1e1418', wallKind: 'manor', wall2: '#3a2a20', water: '#121a2a', grassy: true },
  casamento: { floor: '#3a3a3a', floor2: '#3a5238', road: '#4a4044', path: '#d8cfd8', carpet: '#e8d8e4', wall: '#2c4a32', wallTop: '#3e6a46', wallKind: 'hedge', wall2: '#e0d0dc', water: '#3a5a8a', grassy: true, warm: true },
};

// tile codes
export const TILE = { VOID: 0, FLOOR: 1, FLOOR2: 2, ROAD: 3, PATH: 4, CARPET: 5, WATER: 6, WALL: 7, WALL2: 8 };
export const CHAR_TILE = { ' ': TILE.VOID, '.': TILE.FLOOR, ',': TILE.FLOOR2, '=': TILE.ROAD, ':': TILE.PATH, '_': TILE.CARPET, '~': TILE.WATER, '#': TILE.WALL, '%': TILE.WALL2 };
export const SOLID = new Set([TILE.VOID, TILE.WATER, TILE.WALL, TILE.WALL2]);

function speckle(x, r, ox, oy, col, n, w = 1) { x.fillStyle = col; for (let i = 0; i < n; i++) x.fillRect(ox + Math.floor(r() * T), oy + Math.floor(r() * T), w, 1); }

export function drawTile(x, th, code, tx, ty, nb) {
  const r = rng(hashStr(th.name || 't') ^ (tx * 73856093) ^ (ty * 19349663));
  const ox = tx * T, oy = ty * T;
  switch (code) {
    case TILE.VOID: x.fillStyle = '#050407'; x.fillRect(ox, oy, T, T); break;
    case TILE.FLOOR: {
      x.fillStyle = th.floor; x.fillRect(ox, oy, T, T);
      if (th.wallKind === 'manor') { if ((tx + ty) % 2 === 0) { x.fillStyle = shade(th.floor, 0.08); x.fillRect(ox, oy, T, T); } x.fillStyle = shade(th.floor, 0.15); x.fillRect(ox, oy, T, 1); }
      else if (th.wallKind === 'tunnel') { x.fillStyle = shade(th.floor, -0.12); x.fillRect(ox, oy + 15, T, 1); x.fillRect(ox + 15, oy, 1, T); speckle(x, r, ox, oy, shade(th.floor, 0.08), 4); }
      else if (th.wallKind === 'metal') { speckle(x, r, ox, oy, shade(th.floor, -0.15), 6, 2); if (r() < 0.12) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(ox + 8, oy + 8, 6 + r() * 4, 3 + r() * 2, 0, 0, 7); x.fill(); } x.fillStyle = shade(th.floor, 0.05); if (tx % 3 === 0) x.fillRect(ox, oy, 1, T); }
      else if (th.wallKind === 'ruin') { speckle(x, r, ox, oy, shade(th.floor, -0.2), 8); if (r() < 0.2) { x.fillStyle = shade(th.floor, -0.3); let cx = ox + r() * 16, cy = oy + r() * 16; for (let i = 0; i < 6; i++) { x.fillRect(cx, cy, 1, 1); cx += r() < 0.5 ? 1 : -1; cy += 1; } } if (r() < 0.15) speckle(x, r, ox, oy, '#2f4a2a', 5); }
      else { speckle(x, r, ox, oy, shade(th.floor, -0.12), 7); speckle(x, r, ox, oy, shade(th.floor, 0.06), 4); }
      break;
    }
    case TILE.FLOOR2: { // grass / garden
      x.fillStyle = th.floor2; x.fillRect(ox, oy, T, T);
      const g1 = shade(th.floor2, 0.12), g2 = shade(th.floor2, -0.18);
      for (let i = 0; i < 9; i++) { const gx = ox + Math.floor(r() * 15), gy = oy + Math.floor(r() * 14); x.fillStyle = r() < 0.5 ? g1 : g2; x.fillRect(gx, gy, 1, 2); }
      if (th.warm && r() < 0.25) { x.fillStyle = ['#ffc0d8', '#fff2f6', '#f4a6c4'][Math.floor(r() * 3)]; x.fillRect(ox + Math.floor(r() * 14), oy + Math.floor(r() * 14), 2, 2); }
      else if (r() < 0.06) { x.fillStyle = '#7a5aa8'; x.fillRect(ox + Math.floor(r() * 14), oy + Math.floor(r() * 14), 1, 1); }
      break;
    }
    case TILE.ROAD: {
      x.fillStyle = th.road; x.fillRect(ox, oy, T, T); speckle(x, r, ox, oy, shade(th.road, 0.1), 6); speckle(x, r, ox, oy, shade(th.road, -0.2), 5);
      if (th.dock) { x.fillStyle = shade(th.floor2, 0); x.fillRect(ox, oy, T, T); x.fillStyle = shade(th.floor2, -0.25); for (let i = 0; i < 4; i++) x.fillRect(ox, oy + i * 4 + 3, T, 1); x.fillStyle = shade(th.floor2, 0.12); x.fillRect(ox + ((ty * 5) % 16), oy, 1, T); break; }
      if (th.wallKind === 'tunnel') { x.fillStyle = '#3a3630'; x.fillRect(ox, oy + 3, T, 2); x.fillRect(ox, oy + 11, T, 2); x.fillStyle = '#4a3a2a'; for (let i = 0; i < 4; i++) x.fillRect(ox + i * 4, oy + 1, 2, 14); x.fillStyle = '#7a7a80'; x.fillRect(ox, oy + 4, T, 1); x.fillRect(ox, oy + 12, T, 1); break; }
      if (nb && nb.roadLine && ty % 2 === 0) { x.fillStyle = '#8a8060'; x.fillRect(ox + 4, oy + 7, 8, 2); }
      break;
    }
    case TILE.PATH: {
      x.fillStyle = th.path; x.fillRect(ox, oy, T, T);
      x.fillStyle = shade(th.path, -0.22); x.fillRect(ox, oy + 7, T, 1); x.fillRect(ox + ((ty % 2) ? 4 : 11), oy, 1, 7); x.fillRect(ox + ((ty % 2) ? 11 : 4), oy + 8, 1, 8);
      x.fillStyle = shade(th.path, 0.08); x.fillRect(ox, oy, T, 1);
      break;
    }
    case TILE.CARPET: {
      x.fillStyle = th.carpet; x.fillRect(ox, oy, T, T); x.fillStyle = shade(th.carpet, 0.12);
      if (th.wallKind === 'manor' || th.warm) { x.fillRect(ox + 7, oy + 7, 2, 2); x.fillStyle = shade(th.carpet, -0.15); x.fillRect(ox, oy, 1, T); x.fillRect(ox + 15, oy, 1, T); }
      else { for (let i = 0; i < 4; i++) x.fillRect(ox, oy + i * 4, T, 1); }
      break;
    }
    case TILE.WATER: {
      x.fillStyle = th.water; x.fillRect(ox, oy, T, T); x.fillStyle = shade(th.water, 0.12); x.fillRect(ox + Math.floor(r() * 10), oy + Math.floor(r() * 14), 4, 1);
      if (nb && !nb.upWater) { x.fillStyle = shade(th.water, 0.25); x.fillRect(ox, oy, T, 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(ox, oy + 2, T, 3); }
      break;
    }
    case TILE.WALL: case TILE.WALL2: {
      const col = code === TILE.WALL ? th.wall : th.wall2; const top = code === TILE.WALL ? th.wallTop : shade(th.wall2, -0.2);
      const front = nb && !nb.downSolid; const kind = code === TILE.WALL ? th.wallKind : 'fence';
      if (kind === 'hedge') {
        x.fillStyle = top; x.fillRect(ox, oy, T, T);
        for (let i = 0; i < 14; i++) { x.fillStyle = r() < 0.5 ? shade(top, 0.15) : shade(top, -0.2); x.fillRect(ox + Math.floor(r() * 14), oy + Math.floor(r() * 14), 2, 2); }
        if (front) { x.fillStyle = shade(top, -0.35); x.fillRect(ox, oy + 12, T, 4); x.fillStyle = shade(top, -0.15); for (let i = 0; i < 4; i++) x.fillRect(ox + i * 4 + 1, oy + 11, 2, 2); }
        if (th.warm && r() < 0.35) { x.fillStyle = r() < 0.5 ? '#ffd0e0' : '#fff'; x.fillRect(ox + Math.floor(r() * 13), oy + Math.floor(r() * 10), 2, 2); }
        break;
      }
      // roof/top
      x.fillStyle = top; x.fillRect(ox, oy, T, T);
      x.fillStyle = shade(top, 0.08); if (r() < 0.4) x.fillRect(ox + Math.floor(r() * 12), oy + Math.floor(r() * 10), 4, 1);
      if (nb && !nb.upSolid) { x.fillStyle = shade(top, 0.25); x.fillRect(ox, oy, T, 1); }
      if (nb && !nb.leftSolid) { x.fillStyle = shade(top, 0.12); x.fillRect(ox, oy, 1, T); }
      if (nb && !nb.rightSolid) { x.fillStyle = shade(top, -0.3); x.fillRect(ox + 15, oy, 1, T); }
      if (front) {
        // front facade (lower part of the tile)
        const fy = oy + 4, fh = 12; x.fillStyle = col; x.fillRect(ox, fy, T, fh);
        x.fillStyle = shade(col, 0.2); x.fillRect(ox, fy, T, 1);
        if (kind === 'building' || kind === 'house' || kind === 'manor') {
          x.fillStyle = shade(col, -0.18); for (let i = 0; i < 3; i++) x.fillRect(ox, fy + 3 + i * 4, T, 1);
          if ((tx + ty) % 2 === 0) { const lit = r() < (kind === 'manor' ? 0.6 : 0.45); x.fillStyle = '#0d0c12'; x.fillRect(ox + 4, fy + 3, 8, 6); x.fillStyle = lit ? (r() < 0.5 ? '#f2c36b' : '#e8a24a') : '#1e2a40'; x.fillRect(ox + 5, fy + 4, 6, 4); if (lit) { x.fillStyle = '#ffe7a8'; x.fillRect(ox + 5, fy + 4, 2, 1); } x.fillStyle = '#0d0c12'; x.fillRect(ox + 7, fy + 4, 1, 4); }
        } else if (kind === 'metal') {
          x.fillStyle = shade(col, -0.2); for (let i = 0; i < 4; i++) x.fillRect(ox + i * 4 + 2, fy + 1, 1, fh - 1); x.fillStyle = shade(col, 0.1); for (let i = 0; i < 4; i++) x.fillRect(ox + i * 4, fy + 1, 1, fh - 1);
          if (r() < 0.15) { x.fillStyle = '#6a3a1a'; x.fillRect(ox + 3, fy + 5, 3, 6); }
        } else if (kind === 'ruin') {
          x.fillStyle = shade(col, -0.2); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) x.fillRect(ox + j * 8 + (i % 2) * 4, fy + 2 + i * 4, 7, 3);
          x.fillStyle = col; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) x.fillRect(ox + j * 8 + (i % 2) * 4 + 1, fy + 3 + i * 4, 5, 1);
          if (r() < 0.3) { x.fillStyle = '#0a0a0c'; x.fillRect(ox + 4, fy + 4, 5, 4); }
          if (r() < 0.25) { x.fillStyle = '#c04a7a'; x.fillRect(ox + 2, fy + 6, 6, 1); x.fillRect(ox + 5, fy + 5, 1, 3); }
        } else if (kind === 'tunnel') {
          x.fillStyle = shade(col, -0.2); for (let i = 0; i < 3; i++) x.fillRect(ox, fy + 2 + i * 4, T, 1); x.fillStyle = shade(col, 0.1); x.fillRect(ox + (tx % 2) * 8, fy + 3, 1, 3);
          if (tx % 4 === 0) { x.fillStyle = '#4a4a50'; x.fillRect(ox, fy + 6, T, 2); }
        } else if (kind === 'fence') {
          x.fillStyle = '#0d0c12'; x.fillRect(ox, fy, T, fh); x.fillStyle = col; for (let i = 0; i < 4; i++) x.fillRect(ox + i * 4 + 1, fy, 2, fh); x.fillRect(ox, fy + 2, T, 1); x.fillRect(ox, fy + 8, T, 1);
        }
        x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(ox, oy + 15, T, 1);
      }
      break;
    }
  }
}

export function bakeLayer(region) {
  const th = { ...THEMES[region.def.theme], name: region.id };
  const k = game.rs >= 2 ? 2 : 1;
  const W = region.w * T, H = region.h * T; const [c, x] = makeCanvas(W * k, H * k);
  const at = (i, j) => (i < 0 || j < 0 || i >= region.w || j >= region.h ? TILE.VOID : region.tiles[j * region.w + i]);
  const sol = (i, j) => (i < 0 || j < 0 || i >= region.w || j >= region.h ? true : SOLID.has(at(i, j)) && at(i, j) !== TILE.WATER);
  const nbOf = (i, j) => ({ downSolid: sol(i, j + 1), upSolid: sol(i, j - 1), leftSolid: sol(i - 1, j), rightSolid: sol(i + 1, j), upWater: j > 0 && at(i, j - 1) === TILE.WATER, roadLine: region.def.roadLines, at });
  x.setTransform(k, 0, 0, k, 0, 0);
  for (let j = 0; j < region.h; j++) for (let i = 0; i < region.w; i++) drawTile(x, th, at(i, j), i, j, nbOf(i, j));
  if (k === 2) { x.setTransform(1, 0, 0, 1, 0, 0); for (let j = 0; j < region.h; j++) for (let i = 0; i < region.w; i++) hdTile(x, th, at(i, j), i, j, nbOf(i, j)); }
  // ambient occlusion under walls (soft gradient in HD)
  x.setTransform(k, 0, 0, k, 0, 0);
  for (let j = 1; j < region.h; j++) for (let i = 0; i < region.w; i++) {
    if (sol(i, j) || !sol(i, j - 1)) continue;
    for (let s = 0; s < 4; s++) { x.fillStyle = `rgba(0,0,0,${0.34 - s * 0.08})`; x.fillRect(i * T, j * T + s, T, 1); }
  }
  x.setTransform(1, 0, 0, 1, 0, 0); c.hd = k; return c;
}

// ---------------------------------------------------------------- HD detail pass (32x32 per tile, drawn after the 2x base)
const HT = 32;
function hdTile(x, th, code, tx, ty, nb) {
  const r = rng(hashStr((th.name || 't') + 'hd') ^ (tx * 83492791) ^ (ty * 2654435761));
  const ox = tx * HT, oy = ty * HT; const P = (px, py, w, h, col) => { x.fillStyle = col; x.fillRect(px, py, w, h); };
  const noise = (base, n, amt) => { for (let i = 0; i < n; i++) P(ox + Math.floor(r() * HT), oy + Math.floor(r() * HT), 1, 1, shade(base, (r() < 0.5 ? -1 : 1) * amt)); };
  switch (code) {
    case TILE.PATH: pavers(x, th, tx, ty, nb, P); break;
    case TILE.FLOOR: {
      if (th.wallKind === 'building' || th.wallKind === 'house') sidewalk(x, th, tx, ty, P, r);
      else if (th.wallKind === 'manor') { noise(th.floor, 18, 0.06); P(ox, oy, HT, 1, shade(th.floor, 0.2)); P(ox, oy, 1, HT, shade(th.floor, 0.1)); if (r() < 0.3) { x.strokeStyle = 'rgba(255,255,255,.06)'; x.beginPath(); x.moveTo(ox + r() * 32, oy); x.lineTo(ox + r() * 32, oy + 32); x.stroke(); } }
      else if (th.grassy) { noise(th.floor, 40, 0.1); dirt(x, th.floor, ox, oy, r, P); }
      else noise(th.floor, 34, 0.09);
      break;
    }
    case TILE.FLOOR2: grass(x, th, ox, oy, r, P); break;
    case TILE.ROAD: {
      if (th.dock) { noise(th.floor2, 30, 0.08); for (let i = 0; i < 4; i++) { P(ox, oy + i * 8 + 7, HT, 1, shade(th.floor2, -0.35)); P(ox, oy + i * 8, HT, 1, shade(th.floor2, 0.1)); if (r() < 0.5) P(ox + Math.floor(r() * 28), oy + i * 8 + 3, 2, 2, shade(th.floor2, -0.45)); } break; }
      if (th.wallKind === 'tunnel') break;
      noise(th.road, 70, 0.12);
      if (r() < 0.14) { x.fillStyle = shade(th.road, -0.35); let cx = ox + r() * 32, cy = oy + r() * 32; for (let i = 0; i < 10; i++) { x.fillRect(Math.floor(cx), Math.floor(cy), 1, 1); cx += r() * 2 - 0.6; cy += r() * 2 - 1; } }
      if (nb.roadLine && ty % 2 === 0) { P(ox + 8, oy + 14, 16, 4, '#a89c68'); P(ox + 8, oy + 14, 16, 1, '#cfc38c'); P(ox + 8, oy + 17, 16, 1, '#7a7050'); }
      break;
    }
    case TILE.WATER: {
      for (let i = 0; i < 4; i++) { const ly = oy + 4 + Math.floor(r() * 26), lx = ox + Math.floor(r() * 22); P(lx, ly, 4 + Math.floor(r() * 7), 1, shade(th.water, 0.18)); P(lx + 2, ly + 1, 3, 1, shade(th.water, -0.2)); }
      if (r() < 0.3) P(ox + Math.floor(r() * 30), oy + Math.floor(r() * 30), 1, 1, '#9ab4e8');
      if (!nb.upWater && !SOLID.has(nb.at(tx, ty - 1))) { P(ox, oy, HT, 2, shade(th.water, 0.35)); P(ox, oy + 2, HT, 1, '#c8d8ff'); }
      break;
    }
    case TILE.WALL: case TILE.WALL2: {
      const front = !nb.downSolid; const kind = code === TILE.WALL ? th.wallKind : 'fence';
      if (kind === 'hedge') { hedge(x, th, ox, oy, front, r, P); break; }
      const top = code === TILE.WALL ? th.wallTop : shade(th.wall2, -0.2); const col = code === TILE.WALL ? th.wall : th.wall2;
      // roof texture
      for (let i = 0; i < 24; i++) P(ox + Math.floor(r() * HT), oy + Math.floor(r() * (front ? 8 : HT)), 2, 1, shade(top, r() < 0.5 ? 0.1 : -0.12));
      if (!nb.upSolid) { P(ox, oy, HT, 1, shade(top, 0.4)); P(ox, oy + 1, HT, 1, shade(top, 0.15)); }
      if (front) {
        const fy = oy + 8;
        if (kind === 'building' || kind === 'house' || kind === 'manor' || kind === 'ruin') {
          const win = (tx + ty) % 2 === 0 && kind !== 'ruin';
          x.fillStyle = 'rgba(0,0,0,.22)';
          for (let row = 0; row < 6; row++) { const yy = fy + 2 + row * 4; x.fillRect(ox, yy, HT, 1); for (let b = ((row + tx) % 2) * 4; b < HT; b += 8) x.fillRect(ox + b, yy - 3, 1, 3); }
          x.fillStyle = 'rgba(255,255,255,.06)'; for (let row = 0; row < 6; row++) x.fillRect(ox, fy + 3 + row * 4, HT, 1);
          if (win) { // redraw window crisp: frame, sill, reflections
            P(ox + 7, fy + 5, 18, 14, '#0b0a10'); const lit = r() < (kind === 'manor' ? 0.6 : 0.45);
            const g = x.createLinearGradient(0, fy + 6, 0, fy + 18); if (lit) { g.addColorStop(0, '#ffe2a0'); g.addColorStop(1, '#d88a3a'); } else { g.addColorStop(0, '#2a3a5c'); g.addColorStop(1, '#141c30'); }
            x.fillStyle = g; x.fillRect(ox + 8, fy + 6, 16, 12); P(ox + 15, fy + 6, 2, 12, '#0b0a10'); P(ox + 8, fy + 11, 16, 1, '#0b0a10');
            P(ox + 9, fy + 7, 3, 1, lit ? '#fff6d8' : '#5a7ab0'); P(ox + 9, fy + 8, 1, 2, lit ? '#fff6d8' : '#5a7ab0');
            P(ox + 6, fy + 19, 20, 2, shade(col, 0.3)); P(ox + 6, fy + 21, 20, 1, '#0b0a10');
            if (lit) { x.fillStyle = 'rgba(255,200,120,.12)'; x.fillRect(ox + 4, fy + 21, 24, 4); }
          }
        } else if (kind === 'metal') { for (let i = 0; i < 8; i++) { P(ox + i * 4 + 1, fy + 1, 1, 23, shade(col, 0.18)); P(ox + i * 4 + 3, fy + 1, 1, 23, shade(col, -0.28)); } P(ox, fy + 22, HT, 2, 'rgba(90,40,20,.35)'); for (let i = 0; i < 6; i++) P(ox + Math.floor(r() * 30), fy + 14 + Math.floor(r() * 10), 1, 2, 'rgba(120,60,30,.5)'); }
        else if (kind === 'tunnel') { for (let i = 0; i < 20; i++) P(ox + Math.floor(r() * 32), fy + Math.floor(r() * 24), 2, 1, shade(col, r() < 0.5 ? 0.12 : -0.15)); if (r() < 0.2) { P(ox + 10, fy + 2, 1, 22, 'rgba(60,90,70,.4)'); } }
        else if (kind === 'fence') { for (let i = 0; i < 8; i += 2) { P(ox + i * 4 + 2, fy, 1, 24, shade(col, 0.3)); } P(ox, fy + 4, HT, 1, shade(col, 0.25)); P(ox, fy + 16, HT, 1, shade(col, 0.25)); }
        P(ox, oy + 30, HT, 2, 'rgba(0,0,0,.35)');
      }
      break;
    }
  }
}
function pavers(x, th, tx, ty, nb, P) {
  const ox = tx * HT, oy = ty * HT; x.save(); x.beginPath(); x.rect(ox, oy, HT, HT); x.clip();
  const base = th.path, grout = shade(base, -0.42);
  P(ox, oy, HT, HT, grout);
  {
    const gy = ty, y = oy, off = (gy % 2) * 16;
    for (let n = Math.floor((ox - off) / 32) - 1; n <= Math.floor((ox + HT - off) / 32) + 1; n++) {
      const sx = off + n * 32; if (sx + 32 < ox || sx > ox + HT) continue;
      const rr = rng(hashStr(th.name + 'pv') ^ (gy * 7919) ^ (n * 104729)); const tint = shade(base, (rr() - 0.5) * 0.16);
      P(sx + 1, y + 1, 30, 30, tint);
      P(sx + 1, y + 1, 30, 1, shade(tint, 0.24)); P(sx + 1, y + 2, 1, 29, shade(tint, 0.12)); P(sx + 2, y + 2, 28, 1, shade(tint, 0.08));
      P(sx + 1, y + 30, 30, 1, shade(tint, -0.3)); P(sx + 30, y + 2, 1, 28, shade(tint, -0.18)); P(sx + 2, y + 29, 28, 1, shade(tint, -0.12));
      for (let i = 0; i < 14; i++) P(sx + 3 + Math.floor(rr() * 26), y + 3 + Math.floor(rr() * 26), 1 + Math.floor(rr() * 2), 1, shade(tint, (rr() - 0.5) * 0.28));
      if (rr() < 0.14) { x.fillStyle = shade(tint, -0.4); let cx = sx + 6 + rr() * 18, cy = y + 3; for (let i = 0; i < 16; i++) { x.fillRect(Math.floor(cx), Math.floor(cy), 1, 1); cx += rr() * 2 - 1; cy += 1.3; } }
      if (th.grassy && rr() < 0.2) { const mx = rr() < 0.5 ? sx + 1 : sx + 26, my = y + (rr() < 0.5 ? 1 : 25); for (let i = 0; i < 6; i++) P(mx + Math.floor(rr() * 5), my + Math.floor(rr() * 5), 1, 1, i % 2 ? '#3e6238' : '#2a4a2c'); }
    }
  }
  x.restore();
  // grass spilling over the edges
  const g = THEMES.mirante.floor2; const gc = th.floor2 || g;
  const edge = (dx, dy) => nb.at(tx + dx, ty + dy) === TILE.FLOOR2;
  const r = rng(tx * 31 + ty * 17 + 5);
  const tufts = (x0, y0, w, h) => { for (let i = 0; i < 12; i++) { const px = x0 + Math.floor(r() * w), py = y0 + Math.floor(r() * h); P(px, py, 1, 2 + Math.floor(r() * 2), r() < 0.5 ? shade(gc, 0.18) : shade(gc, -0.1)); } };
  if (edge(0, -1)) { P(ox, oy, HT, 2, 'rgba(0,0,0,.25)'); tufts(ox, oy - 1, HT, 3); }
  if (edge(0, 1)) tufts(ox, oy + 29, HT, 3);
  if (edge(-1, 0)) tufts(ox - 1, oy, 3, HT);
  if (edge(1, 0)) tufts(ox + 29, oy, 3, HT);
}
function sidewalk(x, th, tx, ty, P, r) {
  const ox = tx * HT, oy = ty * HT; const b = th.floor;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const t = shade(b, (r() - 0.5) * 0.08); P(ox + i * 16, oy + j * 16, 16, 16, t); P(ox + i * 16, oy + j * 16, 16, 1, shade(t, 0.14)); P(ox + i * 16, oy + j * 16, 1, 16, shade(t, 0.06)); P(ox + i * 16, oy + j * 16 + 15, 16, 1, shade(t, -0.3)); P(ox + i * 16 + 15, oy + j * 16, 1, 16, shade(t, -0.2)); }
  for (let i = 0; i < 16; i++) P(ox + Math.floor(r() * 32), oy + Math.floor(r() * 32), 1, 1, shade(b, (r() - 0.5) * 0.3));
  if (r() < 0.08) { x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(ox + 16, oy + 18, 8 + r() * 5, 3 + r() * 2, 0, 0, 7); x.fill(); }
}
function dirt(x, base, ox, oy, r, P) { for (let i = 0; i < 5; i++) { const px = ox + Math.floor(r() * 30), py = oy + Math.floor(r() * 30); P(px, py, 2, 1, shade(base, 0.18)); P(px, py + 1, 2, 1, shade(base, -0.25)); } }
function grass(x, th, ox, oy, r, P) {
  const g = th.floor2; const l1 = shade(g, 0.16), l2 = shade(g, 0.3), d1 = shade(g, -0.2), d2 = shade(g, -0.35);
  for (let i = 0; i < 26; i++) { const px = ox + Math.floor(r() * 31), py = oy + Math.floor(r() * 29); const h = 2 + Math.floor(r() * 3); const c = r(); P(px, py, 1, h, c < 0.35 ? d1 : c < 0.75 ? l1 : d2); if (c >= 0.35 && c < 0.75) P(px, py, 1, 1, l2); }
  for (let i = 0; i < 3; i++) { const px = ox + Math.floor(r() * 28), py = oy + Math.floor(r() * 28); P(px, py, 3, 1, d1); P(px + 1, py - 1, 1, 1, l1); }
  const fl = th.warm ? 0.3 : 0.07;
  if (r() < fl) { const px = ox + 3 + Math.floor(r() * 24), py = oy + 3 + Math.floor(r() * 24); const c = (th.warm ? ['#ffd2e2', '#ffffff', '#f4a6c4'] : ['#e86a9a', '#f2d06b', '#b9a2ff', '#ffffff'])[Math.floor(r() * 4) % (th.warm ? 3 : 4)]; P(px - 1, py, 3, 1, c); P(px, py - 1, 1, 3, c); P(px, py, 1, 1, '#ffe27a'); P(px, py + 2, 1, 2, d1); }
}
function hedge(x, th, ox, oy, front, r, P) {
  const top = th.wallTop; const l = shade(top, 0.22), ll = shade(top, 0.38), d = shade(top, -0.25);
  for (let i = 0; i < 34; i++) { const px = ox + Math.floor(r() * 30), py = oy + Math.floor(r() * (front ? 20 : 30)); P(px, py + 1, 3, 2, d); P(px, py, 3, 1, l); P(px, py, 1, 1, ll); }
  if (front) { P(ox, oy + 22, HT, 8, shade(top, -0.38)); for (let i = 0; i < 8; i++) { const px = ox + i * 4 + Math.floor(r() * 2); P(px, oy + 20, 3, 3, shade(top, -0.18)); P(px, oy + 20, 2, 1, shade(top, 0.05)); } for (let i = 0; i < 10; i++) P(ox + Math.floor(r() * 31), oy + 24 + Math.floor(r() * 5), 1, 1, shade(top, -0.5)); P(ox, oy + 30, HT, 2, 'rgba(0,0,0,.4)'); }
  if (th.warm && r() < 0.5) for (let i = 0; i < 3; i++) { const px = ox + Math.floor(r() * 28), py = oy + Math.floor(r() * 18); P(px, py, 2, 2, r() < 0.5 ? '#ffd0e0' : '#fff'); P(px, py, 1, 1, '#ffffff'); }
}
