// FIGHTER ART — realistic-proportion, fighting-game style sprites.
// Every character is a 2D skeleton (pelvis, spine, head, IK arms and legs) posed by keyframes and drawn
// per pixel: limbs are cel-shaded capsules (4-tone ramps, cloth folds, hair strands), each part gets a dark
// contour where it overlaps another part, plus a coloured outer outline. Body build, height, age, hair,
// hats, clothing and accessories come from data/fighters.js, so every character has its own silhouette.
// Sprites face right; mirror when drawing to face left.
import { makeCanvas, shade, mix, hexToRgb, clamp, lerp } from '../core/util.js';
import { FSPEC } from '../data/fighters.js';

export const FW = 240, FH = 214, AX = 120, AY = 206; // canvas size and anchor (feet centre on the ground)

// ------------------------------------------------------------------ light + materials
const _L = [0.45, -0.6, 0.66]; const _n = Math.hypot(..._L); const LX = _L[0] / _n, LY = _L[1] / _n, LZ = _L[2] / _n;
const pack = (hex) => { const [r, g, b] = hexToRgb(hex); return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; };
const lum = (hex) => { const [r, g, b] = hexToRgb(hex); return 0.3 * r + 0.59 * g + 0.11 * b; };
const mats = new Map();
/** material: 4-tone ramp (highlight, base, mid, shadow) + contour colour + texture params */
function M(hex, o = {}) {
  const k = hex + '|' + (o.kind || '') + (o.fold || 0) + '|' + (o.seed || 0) + (o.gloss ? 'g' : ''); let m = mats.get(k); if (m) return m;
  const dk = lum(hex) < 45;
  const hi = o.kind === 'skin' ? mix(shade(hex, 0.22), '#ffe8cc', 0.25) : mix(shade(hex, dk ? 0.34 : o.gloss ? 0.42 : 0.26), '#f4f0ff', dk ? 0.05 : 0.1);
  const mid = o.kind === 'skin' ? mix(shade(hex, -0.16), '#b04a3a', 0.12) : mix(shade(hex, -0.2), '#30183c', 0.08);
  const low = o.kind === 'skin' ? mix(shade(hex, -0.36), '#6a1a30', 0.22) : mix(shade(hex, dk ? -0.5 : -0.42), '#1a0e2a', 0.16);
  const line = o.kind === 'skin' ? mix(shade(hex, -0.62), '#3a0a18', 0.3) : shade(low, -0.55);
  m = { ramp: [pack(hi), pack(hex), pack(mid), pack(low)], line: pack(line), hex, fold: o.fold || 0, seed: o.seed || 1.3, gloss: !!o.gloss };
  mats.set(k, m); return m;
}
function tone(m, I) { return m.ramp[I > (m.gloss ? 0.7 : 0.78) ? 0 : I > 0.4 ? 1 : I > 0.08 ? 2 : 3]; }
const lam = (nx, ny, nz) => nx * LX + ny * LY + nz * LZ;
// standard shader for capsules: lambert + cloth folds
const S = (m) => (nx, ny, nz, u, v) => {
  let I = lam(nx, ny, nz);
  if (m.fold) I += m.fold * (0.55 * Math.sin(v * 2.6 + u * 0.07 + m.seed) + 0.45 * Math.sin(u * 0.32 + v * 0.9 + m.seed * 1.9) * Math.max(0, Math.sin(u * 0.11 + m.seed)));
  return tone(m, I);
};

// ------------------------------------------------------------------ raster buffer
class Buf {
  constructor() { const n = FW * FH; this.col = new Uint32Array(n); this.line = new Uint32Array(n); this.grp = new Int16Array(n).fill(-1); this.stamp = new Uint32Array(n); this.sid = 0; this.ti = new Int32Array(n); this.tc = new Uint32Array(n); }
  reset() { this.col.fill(0); this.line.fill(0); this.grp.fill(-1); }
  /** rasterise one part. fn(x,y) -> packed colour or 0. Pixels bordering another group become the contour colour. */
  part(grp, bb, fn, line, soft = false) {
    const x0 = Math.max(1, Math.floor(bb[0])), y0 = Math.max(1, Math.floor(bb[1])), x1 = Math.min(FW - 2, Math.ceil(bb[2])), y1 = Math.min(FH - 2, Math.ceil(bb[3]));
    const sid = ++this.sid; let n = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = fn(x + 0.5, y + 0.5); if (!c) continue; const p = y * FW + x; this.stamp[p] = sid; this.ti[n] = p; this.tc[n++] = c; }
    const st = this.stamp, g = this.grp;
    for (let i = 0; i < n; i++) {
      const p = this.ti[i]; let c = this.tc[i];
      if (!soft) for (const q of [p - 1, p + 1, p - FW, p + FW]) if (st[q] !== sid && g[q] >= 0 && g[q] !== grp) { c = line; break; }
      this.col[p] = c; this.line[p] = line; g[p] = grp;
    }
  }
  dot(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 1 || y < 1 || x >= FW - 1 || y >= FH - 1) return; const p = y * FW + x; if (this.grp[p] < 0) { this.grp[p] = 99; this.line[p] = c; } this.col[p] = c; }
  get(x, y) { x = Math.round(x); y = Math.round(y); return this.grp[y * FW + x] >= 0; }
  toCanvas() {
    const [cv, x] = makeCanvas(FW, FH); const img = x.createImageData(FW, FH); const o = new Uint32Array(img.data.buffer);
    const c = this.col, g = this.grp;
    for (let p = FW; p < FW * (FH - 1); p++) {
      if (g[p] >= 0) { o[p] = c[p]; continue; }
      const q = g[p - 1] >= 0 ? p - 1 : g[p + 1] >= 0 ? p + 1 : g[p - FW] >= 0 ? p - FW : g[p + FW] >= 0 ? p + FW : -1;
      if (q >= 0) o[p] = darkLine(this.line[q]);
    }
    x.putImageData(img, 0, 0); return cv;
  }
}
const dl = new Map();
function darkLine(c) { let v = dl.get(c); if (v === undefined) { const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255; v = ((255 << 24) | ((b * 0.45 + 8) << 16) | ((g * 0.4 + 5) << 8) | (r * 0.45 + 8)) >>> 0; dl.set(c, v); } return v; }

// ------------------------------------------------------------------ shapes
function capsule(ax, ay, bx, by, r1, r2, shader) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6, L = Math.sqrt(L2);
  return {
    bb: [Math.min(ax - r1, bx - r2) - 1, Math.min(ay - r1, by - r2) - 1, Math.max(ax + r1, bx + r2) + 1, Math.max(ay + r1, by + r2) + 1],
    fn: (x, y) => {
      let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const r = r1 + (r2 - r1) * t, ex = x - ax - dx * t, ey = y - ay - dy * t, d2 = ex * ex + ey * ey; if (d2 > r * r) return 0;
      const nx = ex / r, ny = ey / r; return shader(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), t * L, (ex * -dy + ey * dx) / L / r, x, y, t);
    },
  };
}
function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; }
/** polygon shaded as part of a sphere (centre cx,cy radius R) */
function blob(pts, cx, cy, R, shader) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { bb: [x0 - 1, y0 - 1, x1 + 1, y1 + 1], fn: (x, y) => { if (!inPoly(pts, x, y)) return 0; let nx = (x - cx) / R, ny = (y - cy) / R; const l = Math.hypot(nx, ny); if (l > 0.96) { nx *= 0.96 / l; ny *= 0.96 / l; } return shader(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), x - cx, y - cy, x, y, 0); } };
}
const ball = (B, grp, x, y, r, m, soft = false) => { const c = capsule(x, y, x, y, r, r, S(m)); B.part(grp, c.bb, c.fn, m.line, soft); };
const stick = (B, grp, x0, y0, x1, y1, r1, r2, m, soft = false) => { const c = capsule(x0, y0, x1, y1, r1, r2, S(m)); B.part(grp, c.bb, c.fn, m.line, soft); };

// ------------------------------------------------------------------ spec
const specCache = new Map();
/** full character description: base look (characters.js) + fighter overrides (data/fighters.js) */
export function spec(look) {
  let L = specCache.get(look); if (L) return L;
  const base = look.key.split('_')[0];
  const sp = FSPEC[look.key] || (look.key.startsWith('gui_') || look.key.startsWith('fe_') ? FSPEC[base] : null) || {};
  L = { ...look, ...sp };
  if (!L.build) L.build = look.big ? 'big' : 'normal';
  L.height = L.height || 1; L.acc = new Set(L.acc || []);
  if (look.earring) L.acc.add('earring'); if (look.hoops) L.acc.add('hoops'); if (look.clip) L.acc.add('clip');
  if (L.fem === undefined) L.fem = !!look.lashes;
  specCache.set(look, L); return L;
}
export const isFem = (look) => spec(look).fem;

// ------------------------------------------------------------------ body dimensions
const BUILD = { thin: [0.86, 0.88], normal: [1, 1], heavy: [1.08, 1.42], big: [1.28, 1.22], huge: [1.46, 1.4] };
function dims(L, s) {
  const [k, kw] = BUILD[L.build] || BUILD.normal; const f = L.fem ? 1 : 0, h = L.height * s;
  const heavy = L.build === 'heavy' ? 1 : 0, mus = L.build === 'big' || L.build === 'huge' ? 1 : 0;
  return {
    s, h, f, k, heavy, mus, torso: (50 - f * 3) * h, headUp: 16 * h,
    ua: 27 * h, fa: 25 * h, th: 42 * h, sh: 41 * h, foot: (15 - f * 2) * s * (mus ? 1.12 : 1),
    chest: (14 - f * 3.5) * s * k, waist: (10.5 - f * 3) * s * kw, hip: (10 + f * 0.8) * s * (heavy ? 1.25 : 0.9 + k * 0.1),
    arm: (5.2 - f * 1.4) * s * k * (mus ? 1.1 : 1), fore: (4.4 - f * 1.2) * s * k * (mus ? 1.1 : 1), fist: (4.6 - f * 0.9) * s * (mus ? 1.25 : 1),
    thigh: (7.4 - f * 0.6) * s * (heavy ? 1.25 : k), shin: (5.6 - f * 0.8) * s * (heavy ? 1.15 : k * 0.95 + 0.05),
  };
}

// ------------------------------------------------------------------ IK + pose solve
function ik(ax, ay, tx, ty, l1, l2, pref) {
  let dx = tx - ax, dy = ty - ay, d = Math.hypot(dx, dy); const mx = l1 + l2 - 0.3;
  if (d > mx) { tx = ax + (dx / d) * mx; ty = ay + (dy / d) * mx; dx = tx - ax; dy = ty - ay; d = mx; }
  d = Math.max(d, Math.abs(l1 - l2) + 0.5);
  const base = Math.atan2(dy, dx), a = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const m1 = [ax + Math.cos(base + a) * l1, ay + Math.sin(base + a) * l1], m2 = [ax + Math.cos(base - a) * l1, ay + Math.sin(base - a) * l1];
  return { mid: pref(m1) >= pref(m2) ? m1 : m2, end: [tx, ty] };
}
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
function solve(P, D) {
  const s = D.s, X = (v) => AX + v * s, Y = (v) => AY + v * D.h;
  const pel = [X(P.p[0]), Y(P.p[1])], lean = P.lean || 0, ha = lean + (P.hd || 0);
  const neck = [pel[0] + Math.sin(lean) * D.torso, pel[1] - Math.cos(lean) * D.torso];
  const hc = [neck[0] + Math.sin(ha) * D.headUp, neck[1] - Math.cos(ha) * D.headUp];
  const o = (b, x, y, a) => { const r = rot(x * s, y * s, a); return [b[0] + r[0], b[1] + r[1]]; };
  const shN = o(neck, -2.5 - D.mus * 3 - D.heavy, 6, lean), shF = o(neck, 3 + D.mus * 3 + D.heavy, 5, lean);
  const hipN = o(pel, 2, 0, lean * 0.3), hipF = o(pel, -2, -1, lean * 0.3);
  const ePref = P.elbow === 'up' ? (m) => -m[1] : P.elbow === 'back' ? (m) => -m[0] + m[1] * 0.3 : P.elbow === 'out' ? (m) => m[0] : (m) => m[1] - m[0] * 0.25;
  const kPref = (m) => m[0];
  const armF = ik(shF[0], shF[1], X(P.hF[0]), Y(P.hF[1]), D.ua, D.fa, P.elbowF === 'up' ? (m) => -m[1] : P.elbowF === 'out' ? (m) => m[0] : ePref);
  const armN = ik(shN[0], shN[1], X(P.hB[0]), Y(P.hB[1]), D.ua, D.fa, P.elbowN === 'back' ? (m) => -m[0] : ePref);
  const legN = ik(hipN[0], hipN[1], X(P.fF[0]), Y(P.fF[1]), D.th, D.sh, kPref);
  const legF = ik(hipF[0], hipF[1], X(P.fB[0]), Y(P.fB[1]), D.th, D.sh, P.kneeB === 'back' ? (m) => -m[0] : kPref);
  return { pel, neck, hc, ha, lean, shN, shF, hipN, hipF, armF, armN, legN, legF };
}

// ------------------------------------------------------------------ drawing
const G = { farArm: 1, farLeg: 2, hair: 8, body: 4, nearLeg: 5, skirt: 6, head: 7, hair2: 9, nearArm: 10, prop: 11, tail: 12, hat: 13, acc: 14, face: 15 };
const OPEN = { jacket: 0.5, coat: 0.5, leather: 0.52, cardigan: 0.62, labcoat: 0.42 };
const LONGCOAT = new Set(['coat', 'trench', 'labcoat']);

function drawFigure(B, L, P0, s) {
  const P = L.age === 'old' ? { ...P0, lean: (P0.lean || 0) + 0.07, hd: (P0.hd || 0) + 0.1 } : P0;
  const D = dims(L, s), J = solve(P, D);
  const skinM = M(L.skin, { kind: 'skin' }), skinFar = M(shade(L.skin, -0.12), { kind: 'skin' });
  const st = L.topStyle, ps = L.pantsStyle || 'jeans', shoe = L.shoeStyle || (ps === 'suit' ? 'dress' : 'sneaker');
  const gown = ps === 'gown' || ps === 'robe', skirt = ps === 'skirt';
  const topCol = L.top, topM = M(topCol, { fold: 0.18, seed: 2, gloss: st === 'leather' }), topFar = M(shade(topCol, -0.14), { fold: 0.18, seed: 2, gloss: st === 'leather' });
  const shirtCol = st === 'vest' ? L.shirt || '#d9d6d0' : st === 'torn' ? L.shirt || '#ddd' : L.accent || '#ddd';
  let sleeves = ['tank', 'openvest'].includes(st) || (st === 'dress' && gown) || (st === 'dress' && skirt) ? 'none' : ['tshirt', 'polo', 'uniform', 'overalls'].includes(st) ? 'short' : 'long';
  if (L.sleeves) sleeves = L.sleeves;
  const sleeveCol = st === 'vest' ? shirtCol : topCol;
  const tattoo = L.acc.has('tattoo'), ink = pack(mix(shade(L.skin, -0.55), '#1a2a4a', 0.4));
  const pantsM = M(L.pants, { fold: ps === 'suit' ? 0.16 : 0.3, seed: 3 }), pantsFar = M(shade(L.pants, -0.14), { fold: ps === 'suit' ? 0.16 : 0.3, seed: 3 });
  const pAcc = L.pantsAcc || L.accent || '#ddd';
  const skinSh = (far) => { const m = far ? skinFar : skinM; return (nx, ny, nz, u, v) => { if (tattoo && !far) { const uu = u / s; if (uu > 6 && uu < 18 && (Math.abs(Math.sin(uu * 0.9 + v * 1.6)) < 0.18 || (Math.abs(v) < 0.25 && Math.round(uu) % 4 === 0))) return ink; } return tone(m, lam(nx, ny, nz)); }; };
  const sleeveSh = (far) => { const m = M(shade(sleeveCol, far ? -0.14 : 0), { fold: 0.24, seed: 5, gloss: st === 'leather' }); return st === 'tracksuit' ? (nx, ny, nz, u, v) => (v > 0.45 && v < 0.8 ? tone(M(L.accent || '#fff'), lam(nx, ny, nz)) : S(m)(nx, ny, nz, u, v)) : S(m); };

  // ---------------- arm
  const arm = (A, sh, far, open, hide) => {
    const grp = far ? G.farArm : G.nearArm; const [ex, ey] = A.mid, [wx, wy] = A.end;
    const sk = skinSh(far), skm = far ? skinFar : skinM, slm = M(shade(sleeveCol, far ? -0.14 : 0), { fold: 0.24, seed: 5, gloss: st === 'leather' });
    let c = capsule(sh[0], sh[1], ex, ey, D.arm * 1.35, D.arm * 0.92, sleeves === 'long' || sleeves === 'rolled' ? sleeveSh(far) : sk); B.part(grp, c.bb, c.fn, sleeves === 'none' ? skm.line : slm.line);
    if (sleeves === 'short') { c = capsule(sh[0], sh[1], lerp(sh[0], ex, 0.55), lerp(sh[1], ey, 0.55), D.arm * 1.45, D.arm * 1.15, S(slm)); B.part(grp, c.bb, c.fn, slm.line); }
    const gaunt = L.acc.has('gauntlet') && !far;
    const foreSh = gaunt ? S(M('#8a8e98', { gloss: true })) : sleeves === 'long' ? sleeveSh(far) : sk;
    c = capsule(ex, ey, wx, wy, D.fore * (gaunt ? 1.3 : 1.05), D.fore * (gaunt ? 1.2 : 0.85), foreSh); B.part(grp, c.bb, c.fn, sleeves === 'long' ? slm.line : skm.line, !gaunt);
    if (sleeves === 'rolled') { c = capsule(ex, ey, lerp(ex, wx, 0.22), lerp(ey, wy, 0.22), D.fore * 1.3, D.fore * 1.22, S(slm)); B.part(grp, c.bb, c.fn, slm.line); }
    if (sleeves === 'long' && !gaunt) { c = capsule(lerp(ex, wx, 0.84), lerp(ey, wy, 0.84), lerp(ex, wx, 0.96), lerp(ey, wy, 0.96), D.fore * 1.1, D.fore * 1.0, S(M(shade(sleeveCol, far ? -0.2 : -0.08)))); B.part(grp, c.bb, c.fn, slm.line, true); }
    if (L.acc.has('watch') && !far) { const tx = lerp(ex, wx, 0.9), ty = lerp(ey, wy, 0.9); c = capsule(tx, ty, tx, ty, D.fore * 0.95, D.fore * 0.95, S(M('#2a2a30'))); B.part(grp, c.bb, c.fn, pack('#101014')); B.dot(tx, ty, pack('#e8d48a')); }
    const dx = wx - ex, dy = wy - ey, l = Math.hypot(dx, dy) || 1;
    const len = open ? 7.5 * s : 4.5 * s;
    if (!hide) {
      const hm = gaunt ? M('#8a8e98', { gloss: true }) : L.acc.has('gloves') ? M(shade(L.gloves || '#222', far ? -0.15 : 0)) : L.acc.has('wraps') ? M(far ? '#c8c4bc' : '#ece8e0') : skm;
      c = capsule(wx, wy, wx + (dx / l) * len, wy + (dy / l) * len, D.fist * (open ? 0.78 : 1), D.fist * (open ? 0.62 : 0.95), S(hm)); B.part(grp, c.bb, c.fn, hm.line);
      if (!open) { const kx = wx + (dx / l) * len * 0.9 - (dy / l) * D.fist * 0.2, ky = wy + (dy / l) * len * 0.9 + (dx / l) * D.fist * 0.2; B.dot(kx, ky, hm.ramp[3]); B.dot(kx - (dy / l) * 2, ky + (dx / l) * 2, hm.ramp[3]); }
      if (L.acc.has('wraps') && !gaunt && !L.acc.has('gloves')) for (let i = 0; i < 3; i++) { const t = 0.2 + i * 0.3; B.dot(wx + (dx / l) * len * t + (dy / l) * 2, wy + (dy / l) * len * t - (dx / l) * 2, hm.ramp[2]); }
    }
    return [wx + (dx / l) * len, wy + (dy / l) * len, dx / l, dy / l];
  };
  // ---------------- leg
  const leg = (A, hip, far, footAng) => {
    const grp = far ? G.farLeg : G.nearLeg; const [kx, ky] = A.mid, [ax, ay] = A.end; const bare = gown || skirt;
    const mP = far ? pantsFar : pantsM, skm = far ? skinFar : skinM;
    const pm = bare ? skm : mP; const bag = bare ? 0.85 : ps === 'suit' ? 1.05 : ps === 'cargo' || ps === 'sweat' ? 1.25 : ps === 'track' ? 1.12 : 1.15;
    const trackSh = ps === 'track' ? (nx, ny, nz, u, v) => (v < -0.45 && v > -0.8 ? tone(M(pAcc), lam(nx, ny, nz)) : S(pm)(nx, ny, nz, u, v)) : S(pm);
    if (ps === 'shorts') {
      let c = capsule(hip[0], hip[1], kx, ky, D.thigh * 0.95, D.shin, skinSh(far)); B.part(grp, c.bb, c.fn, skm.line);
      c = capsule(kx, ky, ax, ay, D.shin * 1.02, D.shin * 0.78, skinSh(far)); B.part(grp, c.bb, c.fn, skm.line, true);
      c = capsule(hip[0], hip[1], lerp(hip[0], kx, 0.78), lerp(hip[1], ky, 0.78), D.thigh * 1.22, D.thigh * 1.18, S(pm)); B.part(grp, c.bb, c.fn, pm.line);
    } else {
      let c = capsule(hip[0], hip[1], kx, ky, D.thigh * bag, D.shin * bag * 1.08, trackSh); B.part(grp, c.bb, c.fn, pm.line);
      const ankleR = ps === 'sweat' || ps === 'track' ? 0.82 : bare ? 0.75 : 1.12;
      c = capsule(kx, ky, ax, ay, D.shin * bag * 1.05, D.shin * bag * ankleR, trackSh); B.part(grp, c.bb, c.fn, pm.line, true);
      if (ps === 'ripped' && !bare) { for (const t of [0.15, 0.55]) { const cx = lerp(kx, ax, t) + 1, cy = lerp(ky, ay, t); for (let i = -2; i <= 2; i++) B.dot(cx + i, cy + (i & 1), i % 2 ? skm.ramp[1] : skm.ramp[2]); B.dot(cx - 3, cy, pm.ramp[0]); B.dot(cx + 3, cy + 1, pm.ramp[0]); } }
      if (ps === 'cargo' && !far) { const cx = lerp(hip[0], kx, 0.62), cy = lerp(hip[1], ky, 0.62); const pk = M(shade(L.pants, -0.12)); const b = blob([[cx - 4 * s, cy - 4 * s], [cx + 4 * s, cy - 4 * s], [cx + 4 * s, cy + 5 * s], [cx - 4 * s, cy + 5 * s]], cx, cy, 8 * s, S(pk)); B.part(grp + 20, b.bb, b.fn, pm.line); }
    }
    // footwear
    const fa = footAng || 0; const sm = M(shade(L.shoes, far ? -0.15 : 0), { gloss: shoe === 'dress' });
    if (shoe === 'boot') { const c = capsule(ax, ay - 7 * s, ax, ay + 1 * s, D.shin * 1.1, D.shin * 1.15, S(sm)); B.part(grp, c.bb, c.fn, sm.line); }
    if (shoe === 'sandal') {
      const [hx, hy] = rot(-3 * s, 2.5 * s, fa), [tx, ty] = rot(D.foot - 4 * s, 3.5 * s, fa);
      const c = capsule(ax + hx, ay + hy, ax + tx, ay + ty, 3.6 * s, 3 * s, (nx, ny, nz, u, v) => (v > 0.55 ? pack(L.shoes) : tone(skm, lam(nx, ny, nz)))); B.part(grp, c.bb, c.fn, skm.line);
      B.dot(ax + 2 * s, ay + 2 * s, pack(L.shoes)); B.dot(ax + 3 * s, ay + 1 * s, pack(L.shoes)); return;
    }
    if (shoe === 'heel') {
      const [hx, hy] = rot(-2 * s, 0, fa - 0.35), [tx, ty] = rot(D.foot - 4 * s, 4 * s, fa - 0.1);
      let c = capsule(ax + hx, ay + hy, ax + tx, ay + ty, 3 * s, 2.5 * s, S(sm)); B.part(grp, c.bb, c.fn, sm.line);
      c = capsule(ax - 2 * s, ay + 1 * s, ax - 2.5 * s, ay + 6 * s, 1.1 * s, 0.9 * s, S(sm)); B.part(grp, c.bb, c.fn, sm.line); return;
    }
    const r1 = shoe === 'dress' ? 4 : shoe === 'boot' ? 4.9 : 4.6, r2 = shoe === 'dress' ? 3.2 : shoe === 'boot' ? 4.2 : 3.9;
    const [hx, hy] = rot(-3 * s, 2.5 * s, fa), [tx, ty] = rot(D.foot - 4 * s, (shoe === 'dress' ? 3.6 : 3) * s, fa);
    const solCut = shoe === 'sneaker' ? 0.42 : shoe === 'boot' ? 0.5 : 0.66;
    const sole = shoe === 'sneaker' ? M(lum(L.shoes) > 150 ? shade(L.shoes, -0.05) : mix(L.shoes, '#e8e4e0', 0.55)) : M(shade(L.shoes, -0.45));
    const c = capsule(ax + hx, ay + hy, ax + tx, ay + ty, r1 * s, r2 * s, (nx, ny, nz, u, v) => (v > solCut ? sole.ramp[nz > 0.5 ? 1 : 2] : tone(sm, lam(nx, ny, nz))));
    B.part(grp, c.bb, c.fn, sm.line);
  };

  const { pel, neck, hc, ha, lean } = J;
  // ---- back layers
  const handF = arm(J.armF, J.shF, true, P.openF, P.hideF);
  let handN = null; if (P.nb) handN = arm(J.armN, J.shN, false, P.openN, P.hideN);
  leg(J.legF, J.hipF, true, P.tB);
  hairBack(B, L, hc, ha, s, J);
  if (L.acc.has('scarf')) { const sc = M(L.scarf || '#8a1a24', { fold: 0.3 }); const pts = [[neck[0] - 3 * s, neck[1] + 2 * s], [neck[0] - 14 * s, neck[1] + 12 * s], [neck[0] - 22 * s, neck[1] + 30 * s], [neck[0] - 16 * s, neck[1] + 32 * s], [neck[0] - 6 * s, neck[1] + 12 * s], [neck[0] + 2 * s, neck[1] + 6 * s]]; const b = blob(pts, neck[0] - 10 * s, neck[1] + 16 * s, 20 * s, S(sc)); B.part(G.tail, b.bb, b.fn, sc.line); }
  if (st === 'hoodie' && L.hairStyle !== 'hood') { const [x, y] = [neck[0] - 6 * s, neck[1] + 3 * s]; stick(B, G.body, x - 2 * s, y, x + 6 * s, y + 2 * s, 6 * s, 5 * s, topM, true); }
  if (LONGCOAT.has(st) && !gown) coatTail(B, L, J, D, s, topM);
  // hips (continuation of the torso, drawn under the near thigh)
  const hipM = gown || skirt || st === 'dress' ? M(L.pants) : pantsM;
  let c = capsule(pel[0], pel[1] - 5 * s, pel[0] + Math.sin(lean) * 2 * s, pel[1] + 3 * s, D.waist * 1.02 + D.f * 1.5 * s, D.hip, (nx, ny, nz) => tone(hipM, nx * LX * 0.8 + nz * LZ + 0.1)); B.part(G.body, c.bb, c.fn, hipM.line, true);
  leg(J.legN, J.hipN, false, P.tF);
  // ---- torso (clothing split by front-facing normal fx and height t)
  const tA = [pel[0] + Math.sin(lean) * 6 * s, pel[1] - Math.cos(lean) * 6 * s], tB = [neck[0] - Math.sin(lean) * 7 * s, neck[1] + Math.cos(lean) * 7 * s];
  const shirtM = M(shirtCol, { fold: 0.15 }), accM = M(L.accent || '#888', { fold: 0.15 });
  const sk = (nx, ny, nz) => tone(skinM, lam(nx, ny, nz));
  const torsoShader = (nx, ny, nz, u, v, x, y, t) => {
    const fx = nx * Math.cos(lean) + ny * Math.sin(lean);
    switch (st) {
      case 'crop': if (t < 0.3) return sk(nx, ny, nz); break;
      case 'tank': if (t > 0.8 && fx > -0.2) return sk(nx, ny, nz); break;
      case 'dress': if (t > 0.86 && fx > -0.1) return sk(nx, ny, nz); break;
      case 'openvest': if (fx > 0.38) return sk(nx, ny, nz); break;
      case 'vest': if (fx > 0.66 && t > 0.4) return S(shirtM)(nx, ny, nz, u, v); break;
      case 'torn': if (fx > 0.3) return fx > 0.7 && t > 0.35 ? sk(nx, ny, nz) : S(shirtM)(nx, ny, nz, u, v); if (Math.sin(x * 1.7 + y * 0.9) * Math.sin(y * 0.6) > 0.7) return pack(shade(topCol, -0.6)); break;
      case 'suit': case 'tux': if (fx > 0.6) { if (fx > 0.84 && t > 0.3) return pack(st === 'tux' ? shade(L.accent || '#111', 0.1) : L.accent || '#7a1630'); return S(M('#ece8f0'))(nx, ny, nz, u, v); } break;
      case 'bomber': if (t < 0.1) return S(M(shade(L.accent || topCol, -0.2)))(nx, ny, nz, u, v); if (fx > 0.9) return pack(shade(topCol, -0.35)); break;
      case 'tracksuit': if (fx > 0.88) return pack(L.accent || '#fff'); break;
      case 'uniform': if (fx > 0.9) return pack(shade(topCol, -0.3)); if (t > 0.6 && t < 0.7 && fx > 0.2 && fx < 0.6) return pack(shade(topCol, -0.25)); break;
      case 'tactical': if (t < 0.22 && fx > 0.1) return S(accM)(nx, ny, nz, u, v); if (t > 0.45 && t < 0.85 && fx > -0.3) return tone(M(shade(topCol, 0.1)), lam(nx, ny, nz) + 0.1); break;
      case 'apron': if (fx > -0.15 && t < 0.72) return S(accM)(nx, ny, nz, u, v); if (t >= 0.72 && Math.abs(fx - 0.45) < 0.1) return S(accM)(nx, ny, nz, u, v); break;
      case 'overalls': if (fx > -0.05 && t < 0.68) return S(accM)(nx, ny, nz, u, v); if (t >= 0.68 && fx > 0.22 && fx < 0.42) return S(accM)(nx, ny, nz, u, v); break;
      case 'trench': if (t > 0.1 && t < 0.16) return pack(L.belt || shade(topCol, -0.3)); if (fx > 0.88) return pack(shade(topCol, -0.3)); break;
      default: if (OPEN[st] !== undefined && fx > OPEN[st]) return S(shirtM)(nx, ny, nz, u, v);
    }
    return S(topM)(nx, ny, nz, u, v);
  };
  c = capsule(tA[0], tA[1], tB[0], tB[1], D.waist, D.chest, torsoShader); B.part(G.body, c.bb, c.fn, topM.line, true);
  if (D.heavy || L.build === 'huge') { const bx = lerp(tA[0], tB[0], 0.24) + D.waist * 0.35, by = lerp(tA[1], tB[1], 0.24); c = capsule(bx - 3 * s, by - 4 * s, bx, by + 2 * s, D.waist * 0.78, D.waist * 0.74, (nx, ny, nz, u, v, x, y) => torsoShader(nx * 0.7 + 0.3, ny * 0.6, Math.max(nz, 0.5), u, v, x, y, 0.25)); B.part(G.body, c.bb, c.fn, topM.line, true); }
  if (st === 'hoodie') { const px = lerp(tA[0], tB[0], 0.2) + D.waist * 0.2, py = lerp(tA[1], tB[1], 0.2); for (let i = 0; i < 9 * s; i++) B.dot(px + i * 0.9, py - 1 * s + i * 0.12, topM.line); if (L.hairStyle !== 'hood' || L.key === 'capanga') { const sx = neck[0] + 4 * s, sy = neck[1] + 6 * s; for (let i = 0; i < 9 * s; i++) { B.dot(sx + i * 0.15, sy + i, pack(L.accent || '#bbb')); B.dot(sx + 3 * s + i * 0.15, sy + i * 0.9, pack(shade(L.accent || '#bbb', -0.2))); } } }
  if (L.belt && st !== 'trench') { const bx = lerp(tA[0], tB[0], 0.02), by = lerp(tA[1], tB[1], 0.02); for (let i = -D.waist; i <= D.waist; i++) { B.dot(bx + i, by - 1, pack(L.belt)); B.dot(bx + i, by, pack(shade(L.belt, -0.3))); } B.dot(bx + D.waist * 0.6, by - 1, pack('#c8b060')); }
  // ---- skirt / gown / robe
  if (gown || skirt) {
    const kneeY = (J.legN.mid[1] + J.legF.mid[1]) / 2, footY = Math.max(J.legN.end[1], J.legF.end[1]) + 5 * s;
    const bottom = gown ? footY : kneeY - 1 * s;
    const minX = Math.min(J.legN.mid[0], J.legF.mid[0], ...(gown ? [J.legN.end[0], J.legF.end[0]] : [])), maxX = Math.max(J.legN.mid[0], J.legF.mid[0], ...(gown ? [J.legN.end[0], J.legF.end[0]] : []));
    const flare = gown ? (ps === 'robe' ? 6 : 10) * s : 4 * s, top = pel[1] - 4 * s;
    const pts = [[pel[0] - D.hip - 1 * s, top], [pel[0] + D.hip + 1 * s, top], [Math.max(maxX, pel[0] + D.hip) + flare, bottom], [Math.min(minX, pel[0] - D.hip) - flare, bottom]];
    const cm = M(L.pants, { fold: 0.5, seed: 7 });
    const bl = blob(pts, pel[0], pel[1], 30 * s, (nx, ny, nz, u, v, x, y) => tone(cm, nx * LX * 0.6 + nz * 0.7 + 0.25 * Math.sin(x * 0.55 / s + y * 0.05 + 1.1) + 0.15 * Math.sin(x * 1.3 / s)));
    B.part(G.skirt, bl.bb, bl.fn, cm.line);
    if (st === 'apron') { const ap = [[pel[0] + D.hip * 0.1, top], [pel[0] + D.hip + 2 * s, top], [Math.max(maxX, pel[0] + D.hip) + flare - 1 * s, bottom - 3 * s], [pel[0] + 2 * s, bottom - 3 * s]]; const b2 = blob(ap, pel[0] + 6 * s, pel[1] + 10 * s, 20 * s, S(accM)); B.part(G.skirt + 30, b2.bb, b2.fn, accM.line); }
  }
  // ---- neck, collars, chest accessories
  stick(B, G.body, neck[0], neck[1] + 3 * s, hc[0] - 1 * s, hc[1] + 4 * s, 4.4 * s * (1 + D.mus * 0.4), 4 * s * (1 + D.mus * 0.3), skinM, true);
  const collar = { suit: '#ece8f0', tux: '#ece8f0', jacket: topCol, coat: topCol, trench: topCol, labcoat: topCol, leather: topCol, bomber: shade(L.accent || topCol, -0.2), polo: L.accent || topCol, uniform: topCol, cardigan: topCol, torn: shirtCol, tracksuit: topCol }[st];
  if (collar) { const cl = M(collar, { gloss: st === 'leather' }); const [x, y] = neck; stick(B, G.body + 30, x - 4 * s, y + 4 * s, x + 4 * s, y + 3 * s, 3 * s, 3 * s, cl); }
  if (st === 'cassock') { const [x, y] = neck; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) B.dot(x + 4 * s + i, y + 5 * s + j, pack('#f4f4f4')); for (let i = 1; i < 6; i++) B.dot(x + 6 * s, y + 8 * s + i * 5 * s, pack('#3a3a44')); }
  if (L.acc.has('chain') || L.acc.has('necklace')) { const gold = L.acc.has('chain'); for (let i = -6; i <= 6; i++) { const x = neck[0] + 2 * s + i * 0.9 * s, y = neck[1] + 7 * s + (36 - i * i) * 0.1 * s; if ((i & 1) || !gold) B.dot(x, y, pack(gold ? '#e8c860' : '#f4f0ec')); else B.dot(x, y, pack('#a8862a')); } }
  if (L.acc.has('badge')) { const bx = lerp(tA[0], tB[0], 0.7) + D.chest * 0.55, by = lerp(tA[1], tB[1], 0.7); for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1]]) B.dot(bx + i, by + j, pack(i || j ? '#c8a040' : '#fff0a0')); }
  if (L.acc.has('holster')) { const hx = pel[0] - 4 * s, hy = pel[1] + 4 * s; stick(B, G.acc, hx, hy, hx - 1 * s, hy + 12 * s, 3.2 * s, 2.8 * s, M('#1a1a1e')); }
  if (L.acc.has('feathers')) { const pts = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.55 + i * 0.07); const r = i % 2 ? 9 : 15; pts.push([neck[0] - 2 * s + Math.cos(a) * r * s, neck[1] + 6 * s + Math.sin(a) * r * s * 0.8]); } pts.push([neck[0] + 4 * s, neck[1] + 6 * s]); const fm = M('#141018', { gloss: true }); const b = blob(pts, neck[0], neck[1] + 4 * s, 14 * s, (nx, ny, nz, u, v, x, y) => tone(fm, lam(nx, ny, nz) + 0.3 * Math.sin(Math.atan2(y - neck[1], x - neck[0]) * 18))); B.part(G.acc, b.bb, b.fn, fm.line); }
  if (L.acc.has('scarf')) { const sc = M(L.scarf || '#8a1a24', { fold: 0.3 }); stick(B, G.acc, neck[0] - 5 * s, neck[1] + 3 * s, neck[0] + 5 * s, neck[1] + 4 * s, 5 * s, 4.5 * s, sc); }
  // ---- head
  head(B, L, hc, ha, s, P, skinM, D);
  hairFront(B, L, hc, ha, s);
  // ---- near arm on top
  if (!P.nb) handN = arm(J.armN, J.shN, false, P.openN, P.hideN);
  const pr = P.prop !== undefined ? P.prop : L.prop; if (pr) prop(B, pr, pr === 'shield' ? handF : handN, s);
  return J;
}

function coatTail(B, L, J, D, s, topM) {
  const { pel, lean } = J; const kneeY = (J.legN.mid[1] + J.legF.mid[1]) / 2; const bottom = kneeY + (L.topStyle === 'labcoat' ? 4 : 10) * s;
  const back = Math.min(J.legF.mid[0], J.legN.mid[0], pel[0]) - 8 * s, front = Math.max(J.legN.mid[0], pel[0]) + 3 * s;
  const pts = [[pel[0] - D.waist, pel[1] - 6 * s], [pel[0] + D.waist * 0.8, pel[1] - 6 * s], [front, bottom - 3 * s], [front - 4 * s, bottom], [back - 4 * s * (1 + Math.sin(lean)), bottom + 1 * s], [back - 2 * s, kneeY - 6 * s]];
  const bl = blob(pts, pel[0], pel[1] + 10 * s, 28 * s, (nx, ny, nz, u, v, x, y) => tone(topM, nx * LX * 0.7 + nz * 0.72 + 0.22 * Math.sin(x * 0.42 / s + 0.6)));
  B.part(G.tail, bl.bb, bl.fn, topM.line);
}
function prop(B, kind, h, s) {
  if (!h) return; const [x, y, dx, dy] = h; const px = -dy, py = dx;
  if (kind === 'gun') { const m = M('#2a2a30', { gloss: true }); stick(B, G.prop, x - dx * 2 * s, y - dy * 2 * s, x + dx * 11 * s, y + dy * 11 * s, 2.2 * s, 1.8 * s, m); stick(B, G.prop, x, y, x + px * 5 * s, y + py * 5 * s, 1.8 * s, 1.6 * s, m); }
  if (kind === 'knife') { const m = M('#d8dce8', { gloss: true }); stick(B, G.prop, x, y, x + dx * 14 * s, y + dy * 14 * s, 1.7 * s, 0.5 * s, m); stick(B, G.prop + 1, x - dx * 3 * s, y - dy * 3 * s, x + dx * 1 * s, y + dy * 1 * s, 1.6 * s, 1.6 * s, M('#3a2a22')); }
  if (kind === 'syringe') { stick(B, G.prop, x - dx * 2 * s, y - dy * 2 * s, x + dx * 9 * s, y + dy * 9 * s, 1.6 * s, 1.4 * s, M('#d8f0f0', { gloss: true })); stick(B, G.prop + 1, x + dx * 9 * s, y + dy * 9 * s, x + dx * 14 * s, y + dy * 14 * s, 0.5 * s, 0.4 * s, M('#e8e8f0')); B.dot(x + dx * 4 * s, y + dy * 4 * s, pack('#5ad8a0')); }
  if (kind === 'cane') { const m = M('#6a4628'); stick(B, G.prop, x, y, x + 3 * s, AY - 1, 1.6 * s, 1.5 * s, m); stick(B, G.prop, x - 2 * s, y - 2 * s, x + 5 * s, y - 2 * s, 1.7 * s, 1.7 * s, m); }
  if (kind === 'book') { const pts = [[x - 3 * s, y - 2 * s], [x + 6 * s, y - 3 * s], [x + 7 * s, y + 9 * s], [x - 2 * s, y + 10 * s]]; const bm = M('#5a1a22'); const b = blob(pts, x + 2 * s, y + 3 * s, 10 * s, S(bm)); B.part(G.prop, b.bb, b.fn, bm.line); for (let i = 0; i < 10 * s; i++) B.dot(x + 6.5 * s, y - 2 * s + i, pack('#e8e0cc')); }
  if (kind === 'phone') { const pts = [[x - 1 * s, y - 6 * s], [x + 3 * s, y - 6 * s], [x + 3 * s, y + 1 * s], [x - 1 * s, y + 1 * s]]; const m = M('#1a1a22'); const b = blob(pts, x, y, 6 * s, S(m)); B.part(G.prop, b.bb, b.fn, m.line); B.dot(x + 1 * s, y - 4 * s, pack('#8ad0ff')); B.dot(x + 2 * s, y - 3 * s, pack('#8ad0ff')); }
  if (kind === 'bouquet') { for (let i = 0; i < 7; i++) { const a = i * 0.9; const m = M(i % 2 ? '#ff8fb8' : '#fff0f4'); ball(B, G.prop + (i % 2), x + Math.cos(a) * 3.5 * s, y - 5 * s + Math.sin(a) * 3 * s, 2.6 * s, m); } }
  if (kind === 'shield') {
    const cx = x + 8 * s, cy = y + 14 * s, w = 12 * s, hh = 30 * s; const m = M('#3a4458', { gloss: true });
    const pts = [[cx - w, cy - hh], [cx + w * 0.4, cy - hh - 2 * s], [cx + w * 0.4, cy + hh + 2 * s], [cx - w, cy + hh]];
    const b = blob(pts, cx - 4 * s, cy - 8 * s, 40 * s, (nx, ny, nz, u, v, X, Y) => (Math.abs(Y - (cy - hh * 0.45)) < 3 * s ? pack('#8aa4c8') : tone(m, lam(nx, ny, nz) + 0.2)));
    B.part(G.prop + 2, b.bb, b.fn, m.line);
  }
}

// ------------------------------------------------------------------ head + face
const HS = 1.12; // head scale vs body (slightly heroic)
function head(B, L, hc, a, s0, P, skinM, Dm) {
  const s = s0 * HS; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const fem = L.fem, R = (10 + (Dm.mus ? 0.6 : 0) - (fem ? 0.6 : 0)) * s;
  let p1 = T(-1, -2), p2 = T(1, 2), c = capsule(p1[0], p1[1], p2[0], p2[1], R, R * 0.92, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true);
  const jw = fem ? 4.6 : Dm.mus ? 6.4 : Dm.heavy ? 6.2 : 5.4; p1 = T(1, 4); p2 = T(fem ? 5.5 : 6, fem ? 8.5 : 9); c = capsule(p1[0], p1[1], p2[0], p2[1], jw * s, (jw - 0.6) * s, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true);
  if (Dm.heavy) { p1 = T(1, 8); c = capsule(p1[0], p1[1], p1[0] + 3 * s, p1[1] + 1 * s, 4.5 * s, 4 * s, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true); } // double chin
  p1 = T(fem ? 8.5 : 9, 0.5); p2 = T(fem ? 9.6 : 11, 3.2); c = capsule(p1[0], p1[1], p2[0], p2[1], (fem ? 1 : 1.3) * s, (fem ? 1.3 : 1.7) * s, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true);
  const D = (x, y, col) => { const [px, py] = T(x, y); B.dot(px, py, typeof col === 'string' ? pack(col) : col); };
  const dk = skinM.ramp[3], md = skinM.ramp[2], line = skinM.line;
  if (fem) D(9, 3, md); else { D(10, 3, md); D(9, 3, dk); }
  hairTop(B, L, hc, a, s);
  const hs = L.hairStyle;
  if (!['hood', 'long', 'bob', 'wavy', 'afro', 'dreads'].includes(hs)) { p1 = T(-3, 1); p2 = T(-3.5, 4); c = capsule(p1[0], p1[1], p2[0], p2[1], 2.4 * s, 2 * s, S(skinM)); B.part(G.head + 20, c.bb, c.fn, skinM.line); D(-3, 2, dk); D(-3, 3, md); }
  hat(B, L, hc, a, s);
  if (L.acc.has('earring')) D(-3, 6, '#e6e8f0');
  if (L.acc.has('hoops')) { const g = '#e8c860'; D(-3, 6, g); D(-4, 7, g); D(-4, 8, g); D(-3, 9, g); D(-2, 8, g); }
  // ---- mask before eyes for full wraps
  const ms = L.mask ? L.maskStyle || 'cloth' : null;
  if (ms === 'wrap' || ms === 'gold') {
    const mm = M(L.mask, { gloss: ms === 'gold', fold: ms === 'wrap' ? 0.3 : 0 }); const pts = [T(0, -8), T(9, -7), T(12, -1), T(12, 6), T(8, 11), T(2, 11), T(-2, 6), T(-2, -3)];
    const bl = blob(pts, hc[0] + 4 * s, hc[1], 11 * s, S(mm)); B.part(G.face, bl.bb, bl.fn, mm.line);
    if (ms === 'gold') { for (let x = 2; x <= 7; x++) D(x, 0, '#2a1a10'); D(8, 0, '#2a1a10'); D(9, 0, '#2a1a10'); D(5, 6, '#7a5a20'); D(6, 6, '#7a5a20'); D(7, 6, '#7a5a20'); D(9, -4, mm.ramp[0]); }
    else for (let x = 2; x <= 10; x++) { D(x, 0, '#1a1418'); D(x, 1, '#1a1418'); }
  }
  // ---- eyes + brows
  const ang = P.mood === 'angry' || L.angry || L.evil;
  const hurt = P.face === 'hurt', ko = P.face === 'ko', joy = P.face === 'joy';
  const brow = L.age === 'old' ? mix(L.brows || L.hair || '#2a1d18', '#d8d4d0', 0.5) : L.brows || shade(L.hair || '#2a1d18', -0.3);
  const ec = L.eyes || '#1a1216', ew = L.glow || null;
  if (ko) { D(3, -1, line); D(5, 1, line); D(4, 0, line); D(5, -1, line); D(3, 1, line); D(8, 0, line); }
  else if (hurt || joy || L.smile === 'closed') { D(3, 0, line); D(4, -1, line); D(5, -1, line); D(6, 0, line); D(8, 0, line); D(9, -1, line); }
  else {
    const lid = fem ? '#120a10' : line;
    for (let x = 3; x <= 6; x++) D(x, -1, lid);
    D(3, 0, '#efeaf0'); D(4, 0, ew || ec); D(5, 0, ew || ec); D(6, 0, lid); D(4, 1, ew || ec); D(5, 1, shade(ew || ec, 0.3));
    D(5, 0, ew ? '#ffffff' : shade(ec, 0.45)); D(4, -0, ew || ec);
    D(9, -1, lid); D(9, 0, ew || ec); D(10, 0, '#e4dce4');
    if (fem) { D(2, -1, lid); D(7, -2, lid); D(7, -1, lid); D(10, -2, lid); }
    if (ew) { D(3, 0, ew); D(6, -1, shade(ew, 0.3)); }
  }
  if (ms !== 'gold' && ms !== 'wrap' || true) {
    const thick = !fem && (Dm.mus || Dm.heavy || L.browThick);
    if (fem) { D(3, -4, brow); D(4, -5, brow); D(5, -5, brow); D(6, -4, brow); D(9, -4, brow); }
    else if (ang || hurt) { D(2, -4, brow); D(3, -4, brow); D(4, -3, brow); D(5, -3, brow); D(6, -3, brow); D(9, -3, brow); D(10, -4, brow); if (thick) { D(3, -5, brow); D(4, -4, brow); D(5, -4, brow); } }
    else { D(2, -4, brow); D(3, -5, brow); D(4, -5, brow); D(5, -5, brow); D(6, -4, brow); D(9, -4, brow); D(10, -4, brow); if (thick) { D(3, -4, brow); D(4, -4, brow); D(5, -4, brow); } }
  }
  if (L.age === 'old') { D(2, 3, md); D(1, 4, md); D(7, 4, md); D(7, 5, md); D(2, -2, md); }
  if (fem || L.blush) { const bl = L.blush || mix(L.skin, '#e86a7a', 0.4); D(4, 3, bl); D(5, 3, bl); }
  // ---- mouth
  const lip = fem ? mix(L.skin, '#b02a48', 0.55) : shade(L.skin, -0.45);
  if (!ms) {
    if (hurt || P.face === 'shout') { D(6, 6, line); D(7, 6, line); D(6, 7, '#5a1020'); D(7, 7, '#5a1020'); D(8, 6, line); D(6, 8, line); D(7, 8, line); }
    else if (L.smile || joy) { D(5, 6, lip); D(6, 7, lip); D(7, 7, lip); D(8, 6, lip); }
    else if (ang) { D(5, 7, lip); D(6, 7, lip); D(7, 7, lip); D(8, 7, lip); D(8, 8, md); }
    else { D(6, 7, lip); D(7, 7, lip); D(8, 7, lip); }
  }
  // ---- facial hair
  const bs = L.beard ? L.beardStyle || 'full' : null; const bc = L.beard;
  if (bs === 'full') {
    const bm = M(bc); const pts = [T(-2, 1), T(0, 7), T(4, 11.5), T(9, 9), T(10.5, 5.5), T(9, 6), T(6, 8), T(3, 6), T(0, 1)];
    const bl = blob(pts, hc[0], hc[1] + 6 * s, 9 * s, (nx, ny, nz, u, v, x, y) => tone(bm, lam(nx, ny, nz) + 0.25 * Math.sin(x * 2.1 + y * 0.7))); B.part(G.head + 21, bl.bb, bl.fn, bm.line);
    for (const x of [6, 7, 8, 9]) D(x, 5, bc); D(10, 5, shade(bc, -0.2));
  } else if (bs === 'goatee') { for (const [x, y] of [[6, 5], [7, 5], [8, 5], [9, 5], [6, 6], [6, 8], [7, 9], [8, 9], [7, 10], [6, 9]]) D(x, y, bc); }
  else if (bs === 'mustache') { for (const [x, y] of [[5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 6], [5, 6], [9, 6]]) D(x, y, bc); }
  else if (bs === 'chin') { for (let i = 0; i < 9; i++) D(-1 + i, 5 + i * 0.55, bc); D(7, 9, bc); D(8, 9, bc); }
  else if (bs === 'stubble') { for (const [x, y] of [[3, 7], [5, 9], [7, 9], [2, 5], [8, 8], [4, 8], [6, 10]]) D(x, y, md); }
  else if (!fem && !ms && L.key.startsWith('gui')) { D(3, 8, md); D(5, 9, md); D(7, 9, md); }
  // ---- lower masks
  if (ms === 'cloth' || ms === 'surgical') {
    const mm = M(L.mask, { fold: 0.2 }); const pts = [T(-1, 2), T(5, 1.5), T(12, 2), T(12, 6), T(8, 11), T(3, 10.5), T(-1, 7)];
    const bl = blob(pts, hc[0] + 4 * s, hc[1] + 5 * s, 9 * s, ms === 'surgical' ? (nx, ny, nz, u, v, x, y) => tone(mm, lam(nx, ny, nz) + (Math.round(y) % 3 === 0 ? -0.2 : 0)) : S(mm)); B.part(G.face, bl.bb, bl.fn, mm.line);
    if (ms === 'surgical') for (let x = -3; x <= 0; x++) D(x, 1 + (x + 3) * 0.3, '#e8f0f0');
  }
  // ---- glasses
  if (L.glasses) {
    const gc = L.glasses, gs = L.glassStyle || 'square', lens = gs === 'shades' ? '#16141a' : L.key === 'corvo' ? '#9a2030' : mix(gc, '#cfe0ff', 0.6);
    if (gs === 'round') { for (const [x, y] of [[3, -2], [4, -2], [5, -2], [2, -1], [6, -1], [2, 0], [6, 0], [2, 1], [6, 1], [3, 2], [4, 2], [5, 2]]) D(x, y, gc); for (const [x, y] of [[3, -1], [4, -1], [5, -1], [3, 0], [3, 1], [5, 1]]) D(x, y, lens); D(7, -1, gc); D(8, -1, gc); D(9, -1, gc); D(9, 0, lens); D(10, 0, gc); }
    else { for (let x = 2; x <= 7; x++) { D(x, -2, gc); D(x, 2, gc); } for (const y of [-1, 0, 1]) { D(2, y, gc); D(7, y, gc); } for (let x = 3; x <= 6; x++) for (let y = -1; y <= 1; y++) if (gs === 'shades' || (x === 3 && y === -1) || y === 1) D(x, y, lens); D(8, -1, gc); D(9, -1, gc); D(10, -1, gc); D(9, 0, lens); }
    if (gs === 'shades') { D(3, -1, '#6a7088'); D(4, -1, '#3a3e50'); D(9, 0, '#4a5068'); }
    for (let x = -2; x <= 1; x++) D(x, -1, gc);
  }
  if (L.scar) { D(7, -6, line); D(7, -5, line); D(6, -4, line); D(6, 2, line); D(6, 3, line); }
  if (L.acc.has('clip')) { D(5, -9, '#e6ebf5'); D(6, -9, '#e6ebf5'); D(7, -9, '#b8c0d8'); }
}

// ------------------------------------------------------------------ hair
function hairMat(L, d = 0, seed = 1) { return M(shade(L.hair || '#2a1d18', d), { seed }); }
/** strand shader: radial flow from the crown, a soft sheen ring and noise so it never looks like a helmet */
const hs = (m, cx, cy, s, k = 14, amp = 0.26) => (nx, ny, nz, u, v, x, y) => {
  const dx = x - cx, dy = y - cy, ang = Math.atan2(dy, dx), r = Math.hypot(dx, dy) / (15 * s);
  let I = lam(nx, ny, nz) + amp * Math.sin(ang * k + m.seed) + 0.12 * Math.sin(ang * k * 2.3 + 1.7);
  if (r > 0.42 && r < 0.6 && dy < 0 && dx > -8 * s) I += 0.28;
  return tone(m, I);
};
function spikes(base, list) { const out = []; for (const [a, r, w] of list) { out.push([Math.cos(a - w) * base, Math.sin(a - w) * base]); out.push([Math.cos(a) * r, Math.sin(a) * r]); out.push([Math.cos(a + w) * base, Math.sin(a + w) * base]); } return out; }
const CROWN = [[-10, 7], [-13, 1], [-13, -6], [-9, -12], [-2, -14.5], [5, -13], [10, -9], [12, -4]];
function hairTop(B, L, hc, a, s) {
  const st = L.hairStyle; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const m = hairMat(L); const cx = hc[0] - 1 * s, cy = hc[1] - 3 * s;
  const soft = ['long', 'ponytail', 'bun', 'slick', 'bob', 'wavy', 'updo', 'sidepart'].includes(st);
  const put = (pts, grp = G.hair, mm = m, k = soft ? 9 : 14, amp = soft ? 0.14 : 0.26) => { const p = pts.map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, hs(mm, cx, cy, s, k, amp)); B.part(grp, bl.bb, bl.fn, mm.line); };
  const buzz = (top = -5) => { const bm = M(mix(L.hair || '#222', L.skin, 0.38)); const pts = [[-9, 6], [-11.5, 1], [-11.5, -6], [-8, -11.5], [-1, -13], [6, -11.5], [10, -7.5], [10.5, top], [6, top - 1.5], [1, top - 1], [-3, -2], [-5, 3], [-7, 5]]; const p = pts.map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, (nx, ny, nz, u, v, x, y) => tone(bm, lam(nx, ny, nz) + ((Math.round(x) * 7 + Math.round(y) * 13) % 5 === 0 ? -0.35 : 0))); B.part(G.hair, bl.bb, bl.fn, bm.line); };
  switch (st) {
    case 'bald': case undefined: return;
    case 'hood': {
      const H = M(L.hood, { fold: 0.25 }); const p = [[-12, 14], [-15, 4], [-14, -8], [-7, -15], [2, -15], [9, -12], [13, -5], [13, 1], [9, -6], [4, -8], [0, -6], [-2, 1], [0, 9], [3, 13], [-4, 16]].map(([x, y]) => T(x, y));
      const bl = blob(p, cx, cy, 16 * s, S(H)); B.part(G.hair, bl.bb, bl.fn, H.line);
      const sd = M(L.skin, { kind: 'skin' }).ramp[3]; for (let y = -6; y <= 8; y++) { const [px, py] = T(y < 0 ? 1 + y * 0.35 : y * 0.2, y); B.dot(px + 1, py, sd); }
      return;
    }
    case 'buzz': buzz(); return;
    case 'mohawk': { buzz(); const pts = [[-10, -6], [-12, -12], [-8, -13], [-9, -18], [-4, -15], [-2, -21], [1, -15], [5, -19], [6, -13], [10, -14], [9, -9], [3, -11], [-3, -11]]; put(pts, G.hair2, m, 14, 0.3); return; }
    case 'undercut': { buzz(-4); put([[-9, -8], [-11, -12], [-6, -16], [2, -17.5], [9, -15], [13.5, -9.5], [12.5, -5.5], [9, -8], [5, -7], [0, -8], [-6, -7]], G.hair2, m, 10, 0.2); return; }
    case 'afro': { const am = hairMat(L); const p = [[-12, 4], [-14, -4], [-11, -12], [-3, -16], [6, -14], [11, -9], [12.5, -4], [10, -4.5], [7, -3.5], [4, -4.5], [1, -3], [-3, -2], [-5, 4]].map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, (nx, ny, nz, u, v, x, y) => tone(am, lam(nx, ny, nz) + 0.22 * Math.sin(x * 1.3 / s) * Math.sin(y * 1.1 / s))); B.part(G.hair, bl.bb, bl.fn, am.line); return; }
    case 'dreads': { put([...CROWN.slice(0, 7), [11, -6], [8, -6], [4, -7], [0, -6], [-3, -3], [-6, 3]], G.hair, m, 20, 0.3); return; }
    case 'curly': {
      const pts = []; for (let i = 0; i < 14; i++) { const an = Math.PI * (0.66 + i * 0.1); pts.push([Math.cos(an) * 14 - 2, Math.sin(an) * 14 - 3]); } pts.push([3, -4], [-2, -2], [-5, 8], [-13, 10]); put(pts, G.hair, m, 5, 0.1);
      const rr = (i) => ((i * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 22; i++) { const an = Math.PI * (0.66 + 1.32 * rr(i)), d = 9 + 6 * rr(i + 50); const [x, y] = T(Math.cos(an) * d - 2, Math.sin(an) * d - 3); ball(B, i % 2 ? G.hair : G.hair2, x, y, (2.6 + rr(i + 9) * 1.4) * s, i % 3 ? m : M(shade(L.hair, 0.1))); }
      return;
    }
    case 'messy': case 'short': case 'white': {
      const big = st === 'white' ? 1.5 : st === 'messy' ? 1 : 0.5; const base = st === 'short' ? 12.5 : 13.5;
      const list = []; const n = st === 'white' ? 9 : 11;
      for (let i = 0; i < n; i++) { const an = Math.PI * (0.8 + (1.18 * i) / (n - 1)); const len = base + (2.5 + ((i * 7) % 4) * 0.9) * big; list.push([an + (i % 2 ? 0.05 : -0.04), len, 0.11 + (st === 'white' ? 0.04 : 0)]); }
      const pts = [[-9, 7], [-12, 5], ...spikes(base, list).map(([x, y]) => [x - 1, y - 2])];
      const f = st === 'short' ? [[12, -4], [10.5, -2], [9, -4.5], [7, -2.5], [5, -5], [3, -3.5], [1, -5]] : [[13, -2], [11.5, 2.5], [10, -2], [8, 3], [6, -2.5], [4, 1.5], [2.5, -3.5], [0, -1.5]];
      pts.push(...f, [-2, -3], [-4, 3], [-6, 6]); put(pts);
      if (st === 'messy') put([[-12, -3], [-17, -1], [-12, 1]], G.hair2);
      if (st === 'white') put([[-13, 2], [-20, 7], [-12, -1]], G.hair2);
      return;
    }
    case 'long': case 'wavy': {
      put([...CROWN, [12.5, -1], [11, -3.5], [9.5, -1.5], [8, -4.5], [6, -2.5], [4, -5], [1.5, -3], [-1, -3.5], [-3, 1], [-4, 8], [-7, 9]]);
      const [px, py] = T(-2, -14); const [qx, qy] = T(2, -8); for (let i = 0; i <= 6; i++) B.dot(lerp(px, qx, i / 6), lerp(py, qy, i / 6), m.ramp[3]); // parting
      return;
    }
    case 'bob': { put([...CROWN, [12.5, -2], [11, -2.5], [8, -2], [5, -2.5], [2, -2], [-1, -2], [-3, 2], [-4, 9], [-8, 10]]); return; }
    case 'ponytail': case 'bun': case 'updo': {
      put([...CROWN, [10, -4], [6, -6], [2, -5], [-2, -3], [-4, 4], [-7, 6]]);
      for (let i = 0; i < 5; i++) { const [x, y] = T(-8 + i * 3.5, -12 + Math.abs(i - 2) * 0.8); B.dot(x, y, m.ramp[2]); B.dot(x + 1, y + 1, m.ramp[2]); } // combed lines
      const tie = L.key === 'navalha' ? '#141418' : shade(L.hair, -0.55);
      if (st === 'bun') { const [x, y] = T(-10, -11); const c = capsule(x, y, x, y, 5.5 * s, 5.5 * s, hs(m, x, y, s, 10)); B.part(G.hair2, c.bb, c.fn, m.line); const [tx, ty] = T(-7, -8); B.dot(tx, ty, pack(tie)); }
      else if (st === 'updo') { const [x, y] = T(-5, -15); const c = capsule(x - 3 * s, y, x + 3 * s, y - 2 * s, 6 * s, 5 * s, hs(m, x, y, s, 10)); B.part(G.hair2, c.bb, c.fn, m.line); put([[11, -3], [12, 6], [10, 7], [10, -2]], G.hair2, m, 9, 0.14); }
      else { const [tx, ty] = T(-12, -5); B.dot(tx, ty, pack(tie)); B.dot(tx + 1, ty + 1, pack(tie)); B.dot(tx, ty + 1, pack(tie)); }
      return;
    }
    case 'slick': case 'sidepart': {
      const pts = st === 'slick' ? [[-10, 5], [-13, -2], [-11, -9], [-4, -13.5], [4, -13], [10, -9], [11.5, -5], [8, -5.5], [4, -6.5], [0, -5], [-3, -3], [-5, 2], [-7, 4]]
        : [[-10, 5], [-13, -2], [-11, -9], [-4, -14], [4, -14], [11, -10], [13, -5], [12, -2.5], [9, -4.5], [6, -5], [3, -6.5], [0, -5], [-3, -3], [-5, 2], [-7, 4]];
      const p = pts.map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, (nx, ny, nz, u, v, x, y) => tone(m, lam(nx, ny, nz) + 0.22 * Math.sin((y - cy) * 1.1 / s - (x - cx) * 0.35 / s))); B.part(G.hair, bl.bb, bl.fn, m.line);
      if (st === 'sidepart') { const [px, py] = T(-3, -13); for (let i = 0; i < 6; i++) B.dot(px - i * 0.8, py + i * 0.9, m.ramp[3]); }
    }
  }
}
function hat(B, L, hc, a, s) {
  const t = L.hat; if (!t) return; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const C = M(L.hatCol || '#2b2b36', { fold: t === 'beanie' ? 0.2 : 0, gloss: t === 'helmet' }); const cx = hc[0] - 1 * s, cy = hc[1] - 4 * s;
  const put = (pts, grp = G.hat, mm = C) => { const p = pts.map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, S(mm)); B.part(grp, bl.bb, bl.fn, mm.line); };
  if (t === 'cap' || t === 'police') { put([[-12, -2], [-12, -9], [-6, -15], [3, -15], [9, -12], [11, -6], [20, -4], [20, -1], [10, -2], [0, -3]]); if (t === 'police') { const [x, y] = T(5, -10); for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 0]]) B.dot(x + i, y + j, pack('#e8c860')); } }
  if (t === 'capback') { put([[-21, -3], [-21, -1], [-12, -2], [-10, -3], [12, -4], [11, -9], [6, -14], [-3, -15], [-9, -12], [-12, -6]]); }
  if (t === 'beanie') { put([[-13, -1], [-13, -9], [-7, -16], [2, -17], [9, -14], [12.5, -7], [12.5, -3], [0, -3.5]]); const band = M(shade(L.hatCol || '#333', -0.18)); put([[-13.5, -1], [-13, -6], [12.5, -6.5], [12.5, -2.5], [0, -3]], G.hat + 1, band); }
  if (t === 'flatcap') { put([[-13, -3], [-13, -8], [-6, -13], [4, -13], [11, -10], [17, -6], [17, -4], [8, -4], [0, -4]]); }
  if (t === 'helmet') { put([[-14, 3], [-15, -6], [-10, -15], [0, -17.5], [9, -15], [14, -8], [14, -3], [8, -4], [0, -4], [-5, 3]]); const [x, y] = T(-2, -12); for (let i = 0; i < 6; i++) B.dot(x + i, y, C.ramp[0]); }
}
function hairBack(B, L, hc, a, s0, J) {
  const s = s0 * HS; const st = L.hairStyle; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const m = hairMat(L, -0.06, 3);
  const tip = L.hairTip ? M(L.hairTip, { seed: 3 }) : null;
  const sh = (cx, cy, wav = 0) => (nx, ny, nz, u, v, x, y) => { const mm = tip && y - hc[1] > 30 * s ? tip : m; return tone(mm, nx * LX + nz * LZ + 0.3 * Math.sin((x - cx) * 0.9 / s + Math.sin(y * 0.15) * 1.5 + wav * Math.sin(y * 0.3 / s))); };
  const W = (pts, cx, cy, R, wav) => { const p = pts.map(([x, y]) => [hc[0] + x * s, hc[1] + y * s]); const bl = blob(p, hc[0] + cx * s, hc[1] + cy * s, R * s, sh(hc[0], hc[1], wav)); B.part(G.hair, bl.bb, bl.fn, m.line); };
  if (st === 'long') W([[-4, -10], [-12, -6], [-15, 6], [-16, 20], [-15, 34], [-17, 44], [-11, 41], [-9, 46], [-5, 39], [-2, 42], [0, 30], [1, 14], [0, 4]], -6, 16, 20, 0);
  if (st === 'wavy') W([[-4, -10], [-13, -6], [-16, 4], [-18, 12], [-15, 20], [-18, 27], [-14, 33], [-9, 30], [-6, 34], [-3, 28], [-1, 20], [1, 10], [0, 4]], -7, 12, 18, 1.2);
  if (st === 'bob') W([[-4, -10], [-13, -6], [-15, 2], [-14, 9], [-10, 11], [-4, 10], [-2, 4]], -7, 2, 14, 0);
  if (st === 'ponytail') { const p = [[-9, -9], [-14, -6], [-17, 2], [-18, 12], [-16, 24], [-13, 20], [-11, 26], [-10, 12], [-9, 2]].map(([x, y]) => T(x, y)); const bl = blob(p, hc[0] - 13 * s, hc[1] + 6 * s, 14 * s, sh(hc[0], hc[1])); B.part(G.hair, bl.bb, bl.fn, m.line); }
  if (st === 'afro') {
    const pts = []; for (let i = 0; i < 40; i++) { const an = (i / 40) * Math.PI * 2; const r = 17 + 1.4 * Math.sin(an * 9) + 0.8 * Math.sin(an * 5 + 1); pts.push([-3 + Math.cos(an) * r, -5 + Math.sin(an) * r * 0.92]); }
    const p = pts.filter(([x, y]) => !(x > 6 && y > -4)).map(([x, y]) => T(x, y)); p.push(T(6, 2), T(0, 8), T(-6, 10));
    const am = hairMat(L); const bl = blob(p, hc[0] - 3 * s, hc[1] - 6 * s, 18 * s, (nx, ny, nz, u, v, x, y) => tone(am, lam(nx, ny, nz) + 0.22 * Math.sin(x * 1.3 / s) * Math.sin(y * 1.1 / s))); B.part(G.hair, bl.bb, bl.fn, am.line);
  }
  if (st === 'dreads') {
    for (let i = 0; i < 9; i++) { const ax = -11 + i * 2.6, ay = -8 + Math.abs(i - 4) * 1.4; const [x0, y0] = T(ax, ay); const len = 18 + (i % 3) * 4; const dm = i % 2 ? m : hairMat(L, 0.12, 4); const c = capsule(x0, y0, x0 - 3 * s - i * 0.6 * s, y0 + len * s, 2.2 * s, 1.8 * s, (nx, ny, nz, u) => tone(dm, lam(nx, ny, nz) + (Math.round(u / s) % 3 === 0 ? -0.3 : 0))); B.part(G.hair, c.bb, c.fn, dm.line); }
  }
}
function hairFront(B, L, hc, a, s0) {
  const s = s0 * HS; const st = L.hairStyle;
  const m = hairMat(L, 0, 2); const tip = L.hairTip ? M(L.hairTip, { seed: 2 }) : null;
  const lock = (pts, wav = 0) => { const p = pts.map(([x, y]) => [hc[0] + x * s, hc[1] + y * s]); const bl = blob(p, hc[0], hc[1] + 16 * s, 16 * s, (nx, ny, nz, u, v, x, y) => tone(tip && y - hc[1] > 24 * s ? tip : m, nx * LX + nz * LZ + 0.3 * Math.sin((x - hc[0]) * 1.2 / s + y * 0.08 + wav * Math.sin(y * 0.4 / s)))); B.part(G.hair, bl.bb, bl.fn, m.line); };
  if (st === 'long') lock([[1, -2], [3, 6], [4, 16], [3, 26], [5, 34], [0, 30], [-3, 35], [-4, 22], [-5, 10], [-4, 0]]);
  if (st === 'wavy') lock([[1, -2], [4, 6], [2, 12], [5, 18], [2, 24], [-2, 22], [-4, 14], [-3, 8], [-5, 2], [-4, -2]], 1);
  if (st === 'bob') lock([[2, -2], [3, 4], [2, 9], [-4, 10], [-5, 3], [-4, -2]]);
  if (st === 'dreads') { for (let i = 0; i < 3; i++) { const x0 = hc[0] + (-2 + i * 2.5) * s, y0 = hc[1] - 4 * s; const c = capsule(x0, y0, x0 - 1 * s + i * s, y0 + (16 + i * 3) * s, 2.1 * s, 1.8 * s, (nx, ny, nz, u) => tone(m, lam(nx, ny, nz) + (Math.round(u / s) % 3 === 0 ? -0.3 : 0))); B.part(G.hair2, c.bb, c.fn, m.line); } }
}

// ------------------------------------------------------------------ poses + animations
// Pose: p pelvis, lean, hd head tilt, hF/hB far/near hand (wrist), fF/fB near/far ankle, tF/tB foot angles,
// openF/openN open hands, hideF/hideN hidden hands (pockets), nb near arm behind body, face, prop
const BASE = { p: [-3, -82], lean: 0.1, hd: 0, hF: [22, -125], hB: [12, -113], fF: [15, -5], fB: [-21, -5], tF: 0, tB: 0 };
const K = (o) => ({ ...BASE, ...o });
const ST = { p: [0, -85], lean: 0.02, hd: 0, fF: [7, -5], fB: [-8, -5], tF: 0, tB: 0 };
const R = (o) => ({ ...ST, ...o });
const breathe = (a, b) => ({ loop: true, keys: [[0, a], [0.9, b], [1.8, a]] });
const up = (p, d = 1) => ({ ...p, p: [p.p[0], p.p[1] + d], hF: [p.hF[0], p.hF[1] + d], hB: [p.hB[0], p.hB[1] + d] });
const STANDS = {
  hip: R({ hF: [6, -92], hB: [-2, -92], openF: true, openN: true }),
  cross: R({ hF: [2, -108], hB: [20, -110] }),
  pockets: R({ hF: [-2, -86], hB: [4, -86], hideF: true, hideN: true, lean: 0, hd: -0.04 }),
  clasp: R({ hF: [14, -92], hB: [13, -90], openF: true, openN: true }),
  back: R({ hF: [-14, -92], hB: [-14, -94], nb: true, openF: true, openN: true, lean: -0.02 }),
  cane: R({ hF: [2, -90], hB: [16, -82], openF: true, fF: [10, -5], fB: [-6, -5] }),
};
export const ANIMS = {
  idle: { loop: true, keys: [[0, K({})], [0.5, K({ p: [-3, -80], hF: [22, -123], hB: [12, -111], lean: 0.12 })], [1, K({})]] },
  walk: { loop: true, keys: [
    [0, K({ fF: [22, -5], fB: [-16, -5], p: [0, -81] })],
    [0.18, K({ fF: [8, -5], fB: [-4, -14], tB: 0.3, p: [2, -84] })],
    [0.36, K({ fF: [-6, -5], fB: [12, -9], p: [3, -83] })],
    [0.54, K({ fF: [8, -12], fB: [-10, -5], tF: 0.2, p: [2, -84] })],
    [0.72, K({ fF: [22, -5], fB: [-16, -5], p: [0, -81] })]] },
  stroll: { loop: true, keys: [
    [0, R({ fF: [14, -5], fB: [-12, -5], hF: [-4, -92], hB: [8, -94], p: [0, -83], openF: true, openN: true })],
    [0.25, R({ fF: [4, -5], fB: [-2, -13], tB: 0.3, p: [2, -86], hF: [2, -93], hB: [2, -93], openF: true, openN: true })],
    [0.5, R({ fF: [-10, -5], fB: [12, -6], hF: [10, -94], hB: [-6, -92], p: [2, -83], openF: true, openN: true })],
    [0.75, R({ fF: [0, -13], fB: [2, -5], tF: 0.3, p: [2, -86], hF: [2, -93], hB: [2, -93], openF: true, openN: true })],
    [1, R({ fF: [14, -5], fB: [-12, -5], hF: [-4, -92], hB: [8, -94], p: [0, -83], openF: true, openN: true })]] },
  jab: { keys: [[0, K({})], [0.05, K({ hF: [56, -128], lean: 0.2, p: [0, -82], elbowF: 'up' })], [0.13, K({ hF: [56, -128], lean: 0.2, p: [0, -82] })], [0.24, K({})]] },
  cross: { keys: [[0, K({})], [0.06, K({ hB: [10, -120], p: [-4, -81] })], [0.12, K({ hB: [62, -127], hF: [16, -132], lean: 0.32, p: [4, -80], fB: [-16, -6], tB: 0.4 })], [0.22, K({ hB: [62, -127], hF: [16, -132], lean: 0.32, p: [4, -80], fB: [-16, -6], tB: 0.4 })], [0.36, K({})]] },
  kick: { keys: [[0, K({})], [0.08, K({ fF: [28, -58], tF: 0.6, lean: -0.1, p: [-6, -84], hF: [16, -122], hB: [-6, -108] })], [0.14, K({ fF: [70, -100], tF: -0.15, lean: -0.32, p: [-8, -86], fB: [-14, -5], hF: [8, -118], hB: [-22, -102], openN: true })], [0.26, K({ fF: [70, -100], tF: -0.15, lean: -0.32, p: [-8, -86], fB: [-14, -5], hF: [8, -118], hB: [-22, -102], openN: true })], [0.36, K({ fF: [26, -50], tF: 0.6, lean: -0.05, p: [-5, -84] })], [0.46, K({})]] },
  sweep: { keys: [[0, K({})], [0.08, K({ p: [-6, -50], lean: 0.35, fF: [20, -5], fB: [-20, -5], hF: [26, -96], hB: [14, -84] })], [0.15, K({ p: [-8, -46], lean: 0.45, fF: [72, -6], tF: -0.1, fB: [-22, -5], hF: [-6, -60], hB: [20, -78] })], [0.28, K({ p: [-8, -46], lean: 0.45, fF: [72, -6], fB: [-22, -5], hF: [-6, -60], hB: [20, -78] })], [0.42, K({})]] },
  upper: { keys: [[0, K({})], [0.1, K({ p: [-2, -62], lean: 0.3, hB: [16, -86], hF: [18, -108], fF: [20, -5], fB: [-22, -5] })], [0.18, K({ p: [6, -94], lean: -0.05, hd: -0.15, hB: [26, -178], hF: [14, -124], fF: [16, -9], fB: [-12, -18], tB: 0.6, elbow: 'up', face: 'shout' })], [0.32, K({ p: [6, -94], lean: -0.05, hd: -0.15, hB: [26, -178], hF: [14, -124], fF: [16, -9], fB: [-12, -18], tB: 0.6, face: 'shout' })], [0.5, K({})]] },
  spin: { keys: [[0, K({})], [0.1, K({ p: [0, -86], lean: -0.2, fF: [-10, -40], fB: [-6, -5], hF: [-10, -120], hB: [24, -118] })], [0.18, K({ p: [-4, -90], lean: -0.5, fF: [74, -118], tF: -0.3, fB: [-8, -5], hF: [-24, -110], hB: [-10, -130], openN: true, openF: true, face: 'shout' })], [0.3, K({ p: [-4, -90], lean: -0.5, fF: [74, -118], fB: [-8, -5], hF: [-24, -110], hB: [-10, -130], openN: true, openF: true, face: 'shout' })], [0.44, K({})]] },
  block: { keys: [[0, K({ p: [-6, -78], lean: 0.02, hF: [16, -142], hB: [14, -128] })], [1, K({ p: [-6, -78], lean: 0.02, hF: [16, -142], hB: [14, -128] })]] },
  hit: { keys: [[0, K({ lean: -0.3, hd: -0.35, p: [-8, -80], hF: [6, -112], hB: [-6, -104], openF: true, openN: true, face: 'hurt' })], [0.12, K({ lean: -0.18, hd: -0.2, p: [-6, -81], face: 'hurt' })], [0.28, K({})]] },
  dodge: { keys: [[0, K({})], [0.08, K({ p: [-14, -74], lean: -0.25, hd: 0.1, fF: [4, -8], fB: [-30, -5], hF: [8, -128], hB: [0, -118] })], [0.3, K({ p: [-10, -78], lean: -0.1, fF: [10, -5], fB: [-26, -5] })], [0.4, K({})]] },
  jump: { keys: [[0, K({ p: [-2, -96], lean: 0.15, fF: [18, -54], fB: [-12, -48], tB: 0.5, hF: [24, -132], hB: [10, -122] })], [1, K({ p: [-2, -96], lean: 0.15, fF: [18, -54], fB: [-12, -48], tB: 0.5 })]] },
  fall: { keys: [[0, K({ lean: -0.6, hd: -0.3, p: [-16, -70], fF: [20, -30], fB: [-6, -10], hF: [-20, -100], hB: [-30, -80], openF: true, openN: true, face: 'hurt' })], [0.22, K({ lean: -1.2, hd: -0.2, p: [-24, -34], fF: [24, -24], fB: [10, -12], hF: [-50, -50], hB: [-44, -30], openF: true, openN: true, face: 'hurt' })], [0.4, K({ lean: -1.57, p: [-6, -11], fF: [52, -8], fB: [44, -5], hF: [-50, -6], hB: [-28, -4], openF: true, openN: true, face: 'ko' })]] },
  down: { loop: true, keys: [[0, K({ lean: -1.57, p: [-6, -11], fF: [52, -8], fB: [44, -5], hF: [-50, -6], hB: [-28, -4], openF: true, openN: true, face: 'ko' })], [1, K({ lean: -1.57, p: [-6, -11], fF: [52, -8], fB: [44, -5], hF: [-50, -6], hB: [-28, -4], openF: true, openN: true, face: 'ko' })]] },
  getup: { keys: [[0, K({ lean: -1.57, p: [-6, -11], fF: [52, -8], fB: [44, -5], hF: [-50, -6], hB: [-28, -4], openF: true, openN: true })], [0.2, K({ p: [-6, -40], lean: 0.6, fF: [16, -5], fB: [-16, -5], hF: [6, -40], hB: [-4, -6], openN: true })], [0.4, K({})]] },
  victory: { keys: [[0, K({})], [0.2, K({ p: [-1, -87], lean: -0.04, hd: -0.12, hB: [10, -182], hF: [10, -98], fF: [12, -5], fB: [-14, -5], elbow: 'up', face: 'joy' })], [1, K({ p: [-1, -87], lean: -0.04, hd: -0.12, hB: [10, -182], hF: [10, -98], fF: [12, -5], fB: [-14, -5], face: 'joy' })]] },
  shoot: { keys: [[0, K({ hB: [64, -128], hF: [56, -126], lean: 0.05, p: [-4, -83] })], [0.08, K({ hB: [58, -132], hF: [52, -130], lean: -0.05, p: [-6, -83] })], [0.2, K({ hB: [64, -128], hF: [56, -126], lean: 0.05, p: [-4, -83] })]] },
  kneel: { keys: [[0, R({ p: [-4, -52], lean: 0.05, fF: [16, -5], fB: [-22, -4], tB: 1.2, kneeB: 'back', hB: [26, -86], hF: [22, -84], face: 'joy' })], [1, R({ p: [-4, -52], lean: 0.05, fF: [16, -5], fB: [-22, -4], tB: 1.2, kneeB: 'back', hB: [26, -86], hF: [22, -84], face: 'joy' })]] },
  worried: breathe(R({ lean: -0.02, hd: 0.12, hF: [12, -116], hB: [8, -112], openF: true, openN: true }), R({ lean: -0.02, hd: 0.16, hF: [12, -117], hB: [8, -113], openF: true, openN: true })),
};
for (const [k, p] of Object.entries(STANDS)) ANIMS['stand_' + k] = breathe(p, up(p, 1));
ANIMS.relax = ANIMS.stand_hip;
ANIMS.stand_guard = ANIMS.idle;
ANIMS.stand_shield = ANIMS.idle;
/** the standing/idle animation that fits a character */
export function idleAnim(look) { const L = spec(look); return 'stand_' + (L.idle || 'hip'); }

function lerpPose(a, b, t) {
  const o = { ...(t < 0.5 ? a : b) };
  for (const k of ['p', 'hF', 'hB', 'fF', 'fB']) o[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)];
  for (const k of ['lean', 'hd', 'tF', 'tB']) o[k] = lerp(a[k] || 0, b[k] || 0, t);
  return o;
}
const smooth = (t) => t * t * (3 - 2 * t);
export function animLength(name) { const A = ANIMS[name] || ANIMS.idle; return A.keys[A.keys.length - 1][0]; }
export function poseAt(name, t) {
  const A = ANIMS[name] || ANIMS.idle; const ks = A.keys; const len = ks[ks.length - 1][0];
  if (A.loop && len > 0) t = ((t % len) + len) % len; else t = clamp(t, 0, len);
  for (let i = 0; i < ks.length - 1; i++) if (t <= ks[i + 1][0]) { const [t0, p0] = ks[i], [t1, p1] = ks[i + 1]; return lerpPose(p0, p1, smooth((t - t0) / Math.max(1e-4, t1 - t0))); }
  return ks[ks.length - 1][1];
}

// ------------------------------------------------------------------ public: frames
export const FPS = 15;
const cache = new Map(); const B = new Buf();
/** sprite canvas for a look in an animation at time t (sampled at FPS). Anchor = (AX, AY). scale s: 1 = arena size. */
export function fighterFrame(look, anim, t = 0, s = 1) {
  const len = animLength(anim); const A = ANIMS[anim] || ANIMS.idle;
  let f = Math.round(t * FPS); const nf = Math.max(1, Math.round(len * FPS)); f = A.loop ? ((f % nf) + nf) % nf : clamp(f, 0, nf);
  const k = look.key + '|' + anim + '|' + f + '|' + s; let c = cache.get(k); if (c) return c;
  B.reset(); drawFigure(B, spec(look), poseAt(anim, f / FPS), s); c = B.toCanvas(); c.hd = 2;
  if (cache.size > 2400) cache.clear();
  cache.set(k, c); return c;
}
export function fighterPose(look, pose, s = 1) { B.reset(); drawFigure(B, spec(look), pose, s); const c = B.toCanvas(); c.hd = 2; return c; }
export function clearFighterCache() { cache.clear(); specCache.clear(); }
