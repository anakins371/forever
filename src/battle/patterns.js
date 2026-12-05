// ENEMY PATTERNS — each enemy turn is one pattern: an arena size, a duration and a timeline of
// spawns. Rules kept everywhere: nothing appears on the heart without warning, edge shots come from
// outside the box after an arrow (≥0.4 s), area attacks blink for ≥0.7 s, and every wave leaves a gap.
import { projectiles, heart } from './arena.js';
import { rand, randi, clamp } from '../core/util.js';

// o: { sp (speed ×), tele (warning ×), dens (spawn density ×), n (enemies alive), dmg }
export function buildPattern(id, A, o) {
  const ev = []; const at = (t, fn) => ev.push({ t, fn });
  const sp = o.sp, T = o.tele, dens = o.dens, dmg = o.dmg;
  const every = (t0, t1, step, fn) => { let i = 0; for (let t = t0; t < t1; t += step / dens) fn(t, i++); };
  const P = {
    // projectile entering from an edge of the box; pos = coordinate along that edge (absolute)
    edge(side, pos, kind, speed, opt = {}) {
      const s = SIZES[kind]; let x, y, vx = 0, vy = 0;
      if (side === 'L') { x = A.l - s[0] - 1; y = pos - s[1] / 2; vx = speed; }
      else if (side === 'R') { x = A.r + 1; y = pos - s[1] / 2; vx = -speed; }
      else if (side === 'T') { x = pos - s[0] / 2; y = A.t - s[1] - 1; vy = speed; }
      else { x = pos - s[0] / 2; y = A.b + 1; vy = -speed; }
      return projectiles.add({ kind, x, y, w: s[0], h: s[1], vx, vy, dmg, delay: (opt.lead ?? 0.45) * T, tele: 'edge', lane: opt.lane, life: 8, ...opt.extra });
    },
    zone(x, y, w, h, lead, opt = {}) { return projectiles.add({ kind: 'blast', x, y, w, h, dmg, delay: lead * T, life: 0.28, tele: 'zone', ...opt }); },
    mark(x, y, w, h, lead) { return projectiles.add({ kind: 'mark', x, y, w, h, dmg: 0, delay: lead * T, life: 0.01, tele: 'zone' }); },
    bottle(px, py, lead, n, speed) {
      projectiles.add({ kind: 'mark', x: px, y: py, w: 0, h: 0, px, py, dmg: 0, delay: lead * T, life: 0.01, tele: 'point' });
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + rand(-0.15, 0.15); projectiles.add({ kind: 'shard', x: px - 1, y: py - 1, w: 3, h: 3, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, dmg, delay: lead * T, life: 4, inset: 0 }); }
    },
  };
  // a point inside the box at least `min` px away from the heart
  const awayFromHeart = (min = 18) => { for (let k = 0; k < 20; k++) { const x = rand(A.l + 10, A.r - 10), y = rand(A.t + 10, A.b - 10); if (Math.hypot(x - heart.x, y - heart.y) >= min) return [x, y]; } return [A.l + 10, A.t + 10]; };
  const rows = (n) => { const h = A.h / n; return Array.from({ length: n }, (_, i) => ({ y: A.t + i * h, h, c: A.t + i * h + h / 2 })); };
  const cols = (n) => { const w = A.w / n; return Array.from({ length: n }, (_, i) => ({ x: A.l + i * w, w, c: A.l + i * w + w / 2 })); };
  const chooseK = (n, k, avoid = -1) => { const idx = [...Array(n).keys()].filter((i) => i !== avoid); for (let i = idx.length - 1; i > 0; i--) { const j = randi(0, i); [idx[i], idx[j]] = [idx[j], idx[i]]; } return idx.slice(0, Math.min(k, n - 1)); };
  let lastY = null; const freshY = () => { let y; for (let k = 0; k < 8; k++) { y = rand(A.t + 6, A.b - 6); if (lastY === null || Math.abs(y - lastY) > 10) break; } lastY = y; return y; };

  let dur = 5;
  switch (id) {
    // ------------------------------------------------ capangas
    case 'socos': dur = 5.2;
      every(0.4, dur - 1.1, o.n > 1 ? 0.5 : 0.62, (t, i) => at(t, () => P.edge(i % 2 ? 'R' : 'L', freshY(), 'fist', rand(68, 82) * sp)));
      break;
    case 'pedras': dur = 5.2;
      every(0.4, dur - 1.0, o.n > 1 ? 0.27 : 0.34, (t) => at(t, () => P.edge('T', rand(A.l + 4, A.r - 4), 'stone', rand(52, 72) * sp, { lead: 0.42 })));
      break;
    case 'linhas': dur = 5.4;
      for (const [k, t] of [[0, 0.5], [1, 2.1], [2, 3.7]]) at(t, () => { const R = rows(4); for (const i of chooseK(4, 2)) P.zone(A.l, R[i].y + 1, A.w, R[i].h - 2, 0.85); });
      if (o.n > 1) every(1.2, dur - 1.2, 1.4, (t, i) => at(t, () => P.edge(i % 2 ? 'L' : 'R', freshY(), 'fist', 60 * sp)));
      break;
    case 'socos2': dur = 5.2;
      every(0.4, dur - 1.2, o.n > 1 ? 0.7 : 0.85, (t) => at(t, () => { const R = rows(5); const [a, b] = chooseK(5, 2); P.edge('L', R[a].c, 'fist', 92 * sp); P.edge('R', R[b].c, 'fist', 92 * sp); }));
      break;
    // ------------------------------------------------ vigia, phase 1
    case 'jabs': dur = 5.2;
      every(0.4, dur - 1.0, 0.52, (t, i) => at(t, () => P.edge(i % 2 ? 'R' : 'L', clamp(heart.y + rand(-6, 6), A.t + 7, A.b - 7), 'bigfist', 104 * sp, { lead: 0.45 })));
      break;
    case 'pesado': case 'pesado2': { const p2 = id === 'pesado2'; dur = 5.6;
      const C = cols(5); let last = -1;
      for (const t of [0.4, 1.7, 3.0, 4.2]) at(t, () => { const pick = chooseK(5, p2 ? 3 : 2); last = pick[0]; for (const i of pick) P.zone(C[i].x + 1, A.t, C[i].w - 2, A.h, p2 ? 0.75 : 0.95, { fistTop: true }); });
      void last; break; }
    case 'investida': dur = 5.6;
      for (const [t, side] of [[0.4, 'L'], [2.0, 'R'], [3.6, 'L']]) at(t, () => {
        const R = rows(3); const i = clamp(Math.floor((heart.y - A.t) / (A.h / 3)), 0, 2);
        P.mark(A.l, R[i].y + 1, A.w, R[i].h - 2, 1.0); P.edge(side, R[i].c, 'body', 230 * sp, { lead: 1.0 });
      });
      break;
    case 'garrafas': case 'garrafas2': { const p2 = id === 'garrafas2'; dur = 5.4;
      for (const t of p2 ? [0.4, 1.2, 2.0, 2.8, 3.6] : [0.5, 1.6, 2.7, 3.8]) at(t, () => { const [x, y] = awayFromHeart(22); P.bottle(x, y, 0.65, p2 ? 10 : 8, (p2 ? 68 : 56) * sp); });
      break; }
    // ------------------------------------------------ vigia, phase 2
    case 'combo': dur = 5.8;
      for (const t of [0.4, 2.2, 4.0]) at(t, () => { const C = cols(5); for (const i of chooseK(5, 2)) P.zone(C[i].x + 1, A.t, C[i].w - 2, A.h, 0.85, { fistTop: true }); });
      every(0.9, dur - 1.0, 0.75, (t, i) => at(t, () => P.edge(i % 2 ? 'L' : 'R', freshY(), 'bigfist', 98 * sp)));
      break;
    case 'onda': dur = 6.0; {
      const R = rows(6); const seq = [5, 4, 3, 2, 1, 0, 1, 2, 3, 4];
      seq.forEach((i, k) => at(0.4 + k * 0.42, () => P.zone(A.l, R[i].y + 1, A.w, R[i].h - 2, 0.6)));
      break; }
    case 'furia': dur = 5.8;
      for (const [t, side] of [[0.4, 'L'], [1.6, 'R'], [2.8, 'L'], [4.0, 'R']]) at(t, () => {
        const R = rows(3); const i = clamp(Math.floor((heart.y - A.t) / (A.h / 3)), 0, 2);
        P.mark(A.l, R[i].y + 1, A.w, R[i].h - 2, 0.85); P.edge(side, R[i].c, 'body', 280 * sp, { lead: 0.85 });
      });
      every(1.0, dur - 1.2, 0.6, (t) => at(t, () => P.edge('T', rand(A.l + 4, A.r - 4), 'stone', 62 * sp, { lead: 0.42 })));
      break;
    default: dur = 3;
  }
  ev.sort((a, b) => a.t - b.t);
  return { id, dur, events: ev };
}

export const SIZES = { fist: [10, 7], bigfist: [13, 9], stone: [5, 5], bottle: [4, 7], shard: [3, 3], body: [16, 22] };
// arena size for each pattern (w, h before clamping to the screen)
export const ARENA = { socos: [100, 66], pedras: [96, 66], linhas: [96, 70], socos2: [100, 70], jabs: [104, 70], pesado: [110, 74], pesado2: [110, 74], investida: [124, 72], garrafas: [104, 72], garrafas2: [104, 72], combo: [110, 74], onda: [104, 78], furia: [124, 72] };
