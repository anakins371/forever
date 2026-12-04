// Procedural 16x16 tile textures per region theme, baked once per region into a static layer.
import { rng, shade, makeCanvas, hashStr } from '../core/util.js';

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
  const W = region.w * T, H = region.h * T; const [c, x] = makeCanvas(W, H);
  const sol = (i, j) => (i < 0 || j < 0 || i >= region.w || j >= region.h ? true : SOLID.has(region.tiles[j * region.w + i]) && region.tiles[j * region.w + i] !== TILE.WATER);
  for (let j = 0; j < region.h; j++) for (let i = 0; i < region.w; i++) {
    const code = region.tiles[j * region.w + i];
    const nb = { downSolid: sol(i, j + 1), upSolid: sol(i, j - 1), leftSolid: sol(i - 1, j), rightSolid: sol(i + 1, j), upWater: j > 0 && region.tiles[(j - 1) * region.w + i] === TILE.WATER, roadLine: region.def.roadLines };
    drawTile(x, th, code, i, j, nb);
  }
  // ambient occlusion under walls
  x.fillStyle = 'rgba(0,0,0,.28)';
  for (let j = 1; j < region.h; j++) for (let i = 0; i < region.w; i++) { if (!sol(i, j) && sol(i, j - 1)) x.fillRect(i * T, j * T, T, 3); }
  return c;
}
