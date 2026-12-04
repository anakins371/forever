// FIGHTER ART — realistic-proportion, fighting-game style sprites.
// Every character is a 2D skeleton (pelvis, spine, head, IK arms and legs) posed by keyframes and drawn
// per pixel: limbs are cel-shaded capsules (4-tone ramps, cloth folds, hair strands), each part gets a dark
// contour where it overlaps another part, plus a coloured outer outline. Animations are interpolated, so any
// move can be sampled at any frame rate. Sprites face right; mirror when drawing to face left.
import { makeCanvas, shade, mix, hexToRgb, clamp, lerp, hashStr } from '../core/util.js';

export const FW = 240, FH = 210, AX = 120, AY = 202; // canvas size and anchor (feet centre on the ground)

// ------------------------------------------------------------------ light + materials
const _L = [0.45, -0.6, 0.66]; const _n = Math.hypot(..._L); const LX = _L[0] / _n, LY = _L[1] / _n, LZ = _L[2] / _n;
const pack = (hex) => { const [r, g, b] = hexToRgb(hex); return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; };
const lum = (hex) => { const [r, g, b] = hexToRgb(hex); return 0.3 * r + 0.59 * g + 0.11 * b; };
const mats = new Map();
/** material: 4-tone ramp (highlight, base, mid, shadow) + contour colour + texture params */
function M(hex, o = {}) {
  const k = hex + '|' + (o.kind || '') + (o.fold || 0) + (o.strand || 0) + (o.seed || 0); let m = mats.get(k); if (m) return m;
  const dk = lum(hex) < 45;
  const hi = o.kind === 'skin' ? mix(shade(hex, 0.22), '#ffe8cc', 0.25) : mix(shade(hex, dk ? 0.34 : 0.26), '#f4f0ff', dk ? 0.05 : 0.1);
  const mid = o.kind === 'skin' ? mix(shade(hex, -0.16), '#b04a3a', 0.12) : mix(shade(hex, -0.2), '#30183c', 0.08);
  const low = o.kind === 'skin' ? mix(shade(hex, -0.36), '#6a1a30', 0.22) : mix(shade(hex, dk ? -0.5 : -0.42), '#1a0e2a', 0.16);
  const line = o.kind === 'skin' ? mix(shade(hex, -0.62), '#3a0a18', 0.3) : shade(low, -0.55);
  m = { ramp: [pack(hi), pack(hex), pack(mid), pack(low)], line: pack(line), hex, fold: o.fold || 0, strand: o.strand || 0, seed: o.seed || 1.3, kind: o.kind || '' };
  mats.set(k, m); return m;
}
function tone(m, I) { return m.ramp[I > 0.78 ? 0 : I > 0.4 ? 1 : I > 0.08 ? 2 : 3]; }
// standard shader for capsules: lambert + cloth folds
const S = (m) => (nx, ny, nz, u, v) => {
  let I = nx * LX + ny * LY + nz * LZ;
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

// ------------------------------------------------------------------ body dimensions
const FEM = new Set(['fe', 'lucia', 'marta', 'bia', 'guest1', 'guest3', 'civ2', 'navalha']);
export const isFem = (L) => FEM.has(L.key.split('_')[0]) || FEM.has(L.key);
function dims(L, s) {
  const big = L.big ? 1 : 0, f = isFem(L) ? 1 : 0;
  return {
    s, big, f, torso: (50 + big * 3 - f * 3) * s, headUp: 16 * s,
    ua: (27 + big * 2) * s, fa: (25 + big * 2) * s, th: 42 * s, sh: 41 * s, foot: (15 + big * 2 - f * 2) * s,
    chest: (14 + big * 5 - f * 3.5) * s, waist: (10.5 + big * 5 - f * 3) * s, hip: (10 + big * 3 + f * 0.5) * s,
    arm: (5.2 + big * 2.2 - f * 1.4) * s, fore: (4.4 + big * 2 - f * 1.2) * s, fist: (4.6 + big * 1.4 - f * 0.9) * s,
    thigh: (7.4 + big * 2.4 - f * 0.6) * s, shin: (5.6 + big * 1.8 - f * 0.8) * s,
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
  const s = D.s, X = (v) => AX + v * s, Y = (v) => AY + v * s;
  const pel = [X(P.p[0]), Y(P.p[1])], lean = P.lean || 0, ha = lean + (P.hd || 0);
  const neck = [pel[0] + Math.sin(lean) * D.torso, pel[1] - Math.cos(lean) * D.torso];
  const hc = [neck[0] + Math.sin(ha) * D.headUp, neck[1] - Math.cos(ha) * D.headUp];
  const o = (b, x, y, a) => { const r = rot(x * s, y * s, a); return [b[0] + r[0], b[1] + r[1]]; };
  const shN = o(neck, -2.5 - D.big * 2, 6, lean), shF = o(neck, 3 + D.big * 2, 5, lean);
  const hipN = o(pel, 2, 0, lean * 0.3), hipF = o(pel, -2, -1, lean * 0.3);
  const ePref = P.elbow === 'up' ? (m) => -m[1] : P.elbow === 'back' ? (m) => -m[0] + m[1] * 0.3 : (m) => m[1] - m[0] * 0.25;
  const kPref = (m) => m[0] + (P.kneeIn ? -2 * m[0] : 0);
  const armF = ik(shF[0], shF[1], X(P.hF[0]), Y(P.hF[1]), D.ua, D.fa, P.elbowF === 'up' ? (m) => -m[1] : ePref);
  const armN = ik(shN[0], shN[1], X(P.hB[0]), Y(P.hB[1]), D.ua, D.fa, ePref);
  const legN = ik(hipN[0], hipN[1], X(P.fF[0]), Y(P.fF[1]), D.th, D.sh, kPref);
  const legF = ik(hipF[0], hipF[1], X(P.fB[0]), Y(P.fB[1]), D.th, D.sh, P.kneeB === 'back' ? (m) => -m[0] : kPref);
  return { pel, neck, hc, ha, lean, shN, shF, hipN, hipF, armF, armN, legN, legF };
}

// ------------------------------------------------------------------ drawing
const G = { farArm: 1, farLeg: 2, backHair: 3, body: 4, nearLeg: 5, skirt: 6, head: 7, hair: 8, hair2: 9, nearArm: 10, prop: 11 };

function drawFigure(B, L, P, s) {
  const D = dims(L, s), J = solve(P, D);
  const skinM = M(L.skin, { kind: 'skin' }), skinFar = M(shade(L.skin, -0.12), { kind: 'skin' });
  const st = L.topStyle, ps = L.pantsStyle || 'jeans';
  const gown = ps === 'gown', skirt = ps === 'skirt';
  const topM = M(L.top, { fold: 0.18, seed: 2 }), topFar = M(shade(L.top, -0.14), { fold: 0.18, seed: 2 });
  const shirtCol = st === 'vest' ? (L.shirt || (L.big ? null : '#d9d6d0')) : L.accent || '#ddd';
  const sleeve = st === 'tank' || (st === 'vest' && !shirtCol) ? null : st === 'vest' ? shirtCol : st === 'dress' && gown ? null : L.top;
  const sleeveM = sleeve ? M(sleeve, { fold: 0.24, seed: 5 }) : skinM, sleeveFar = sleeve ? M(shade(sleeve, -0.14), { fold: 0.24, seed: 5 }) : skinFar;
  const pantsM = M(L.pants, { fold: ps === 'suit' ? 0.16 : 0.3, seed: 3 }), pantsFar = M(shade(L.pants, -0.14), { fold: ps === 'suit' ? 0.16 : 0.3, seed: 3 });
  const shoeM = M(L.shoes), soleM = M(lum(L.shoes) > 150 ? shade(L.shoes, -0.05) : mix(L.shoes, '#e8e4e0', ps === 'suit' || L.big ? 0.12 : 0.55));

  // ---------------- arm
  const arm = (A, sh, grp, mU, mF, fistOpen) => {
    const [ex, ey] = A.mid, [wx, wy] = A.end;
    let c = capsule(sh[0], sh[1], ex, ey, D.arm * 1.35, D.arm * 0.92, S(mU)); B.part(grp, c.bb, c.fn, mU.line);
    const foreM = st === 'tank' || (sleeve === null) ? (grp === G.farArm ? skinFar : skinM) : mF;
    c = capsule(ex, ey, wx, wy, D.fore * 1.05, D.fore * 0.85, S(foreM)); B.part(grp, c.bb, c.fn, foreM.line, true);
    if (sleeve && !(st === 'tank')) { // cuff
      const t = 0.82, cx = lerp(ex, wx, t), cy = lerp(ey, wy, t); c = capsule(cx, cy, lerp(ex, wx, 0.95), lerp(ey, wy, 0.95), D.fore * 1.1, D.fore * 1.0, S(M(shade(sleeve, -0.08)))); B.part(grp, c.bb, c.fn, foreM.line, true);
    }
    // hand
    const dx = wx - ex, dy = wy - ey, l = Math.hypot(dx, dy) || 1; const hm = grp === G.farArm ? skinFar : skinM;
    const len = fistOpen ? 7.5 * s : 4.5 * s; c = capsule(wx, wy, wx + (dx / l) * len, wy + (dy / l) * len, D.fist * (fistOpen ? 0.78 : 1), D.fist * (fistOpen ? 0.62 : 0.95), S(hm)); B.part(grp, c.bb, c.fn, hm.line);
    if (!fistOpen) { const kx = wx + (dx / l) * len * 0.9 - (dy / l) * D.fist * 0.2, ky = wy + (dy / l) * len * 0.9 + (dx / l) * D.fist * 0.2; B.dot(kx, ky, hm.line); B.dot(kx - (dy / l) * 2, ky + (dx / l) * 2, hm.line); }
    return [wx + (dx / l) * len, wy + (dy / l) * len, dx / l, dy / l];
  };
  // ---------------- leg
  const leg = (A, hip, grp, mP, far, footAng) => {
    const [kx, ky] = A.mid, [ax, ay] = A.end; const bare = gown || skirt;
    const pm = bare ? (far ? skinFar : skinM) : mP; const bag = bare ? 0.85 : ps === 'suit' ? 1.05 : 1.15;
    let c = capsule(hip[0], hip[1], kx, ky, D.thigh * bag, D.shin * bag * 1.08, S(pm)); B.part(grp, c.bb, c.fn, pm.line);
    c = capsule(kx, ky, ax, ay, D.shin * bag * 1.05, D.shin * bag * (bare ? 0.75 : 1.12), S(pm)); B.part(grp, c.bb, c.fn, pm.line, true);
    if (ps === 'ripped' && !bare) { for (const [t, w] of [[0.15, 1], [0.55, 0.8]]) { const cx = lerp(kx, ax, t) + 1, cy = lerp(ky, ay, t); for (let i = -2; i <= 2; i++) B.dot(cx + i, cy + (i & 1), i % 2 ? skinM.ramp[1] : skinM.ramp[2]); B.dot(cx - 3, cy, pm.ramp[0]); B.dot(cx + 3, cy + 1, pm.ramp[0]); } }
    // shoe
    const fa = footAng || 0; const [hx, hy] = rot(-3 * s, 2.5 * s, fa), [tx, ty] = rot(D.foot - 4 * s, 3 * s, fa);
    const sm = far ? M(shade(L.shoes, -0.15)) : shoeM;
    c = capsule(ax + hx, ay + hy, ax + tx, ay + ty, 4.6 * s, 3.9 * s, (nx, ny, nz, u, v) => (v > 0.42 ? soleM.ramp[nz > 0.5 ? 1 : 2] : tone(sm, nx * LX + ny * LY + nz * LZ)));
    B.part(grp, c.bb, c.fn, sm.line);
  };

  const { pel, neck, hc, ha, lean } = J;
  // far arm, far leg
  const handF = arm(J.armF, J.shF, G.farArm, sleeveFar, sleeveFar, P.openF);
  leg(J.legF, J.hipF, G.farLeg, pantsFar, true, P.tB);
  // long hair behind body
  hairBack(B, L, hc, ha, s, J);
  // hood bunched behind neck
  if (st === 'hoodie' && L.hairStyle !== 'hood') { const [x, y] = [neck[0] - 6 * s, neck[1] + 3 * s]; const c = capsule(x - 2 * s, y, x + 6 * s, y + 2 * s, 6 * s, 5 * s, S(topM)); B.part(G.body, c.bb, c.fn, topM.line, true); }
  if (st === 'coat' && !gown) coatTail(B, L, J, D, s, topM);
  // hips (continuation of the torso, drawn under the near thigh)
  const hipM = gown || skirt || st === 'dress' ? topM : pantsM;
  let c = capsule(pel[0], pel[1] - 5 * s, pel[0] + Math.sin(lean) * 2 * s, pel[1] + 3 * s, D.waist * 1.02 + D.f * 1.5 * s, D.hip, (nx, ny, nz, u, v) => tone(hipM, nx * LX * 0.8 + nz * LZ + 0.1)); B.part(G.body, c.bb, c.fn, hipM.line, true);
  // near leg
  leg(J.legN, J.hipN, G.nearLeg, pantsM, false, P.tF);
  // torso (with clothing split by the front-facing normal)
  const tA = [pel[0] + Math.sin(lean) * 6 * s, pel[1] - Math.cos(lean) * 6 * s], tB = [neck[0] - Math.sin(lean) * 7 * s, neck[1] + Math.cos(lean) * 7 * s];
  const shirtM = M(shirtCol || L.skin, shirtCol ? { fold: 0.15 } : { kind: 'skin' });
  const torsoShader = (nx, ny, nz, u, v, x, y, t) => {
    // u: distance from waist up; front = local +x in torso frame
    const fx = nx * Math.cos(lean) + ny * Math.sin(lean);
    if (st === 'crop' && t < 0.3) return tone(skinM, nx * LX + ny * LY + nz * LZ);
    if (st === 'tank' && t > 0.78 && fx > -0.2) return tone(skinM, nx * LX + ny * LY + nz * LZ);
    if (st === 'dress' && t > 0.86 && fx > -0.1) return tone(skinM, nx * LX + ny * LY + nz * LZ);
    if ((st === 'jacket' || st === 'coat') && fx > 0.5) return S(shirtM)(nx, ny, nz, u, v);
    if ((st === 'suit' || st === 'tux') && fx > 0.6) { if (fx > 0.84 && t > 0.3) return pack(st === 'tux' ? shade(L.accent || '#111', 0.1) : L.accent || '#7a1630'); return S(M('#ece8f0'))(nx, ny, nz, u, v); }
    if (st === 'vest' && fx > 0.66 && t > 0.4) return S(shirtM)(nx, ny, nz, u, v);
    return S(topM)(nx, ny, nz, u, v);
  };
  c = capsule(tA[0], tA[1], tB[0], tB[1], D.waist, D.chest, torsoShader); B.part(G.body, c.bb, c.fn, topM.line, true);
  if (D.f && st !== 'crop') { const [bx, by] = [lerp(tA[0], tB[0], 0.62) + D.chest * 0.55, lerp(tA[1], tB[1], 0.62)]; c = capsule(bx - 2 * s, by, bx + 1 * s, by + 1 * s, 4.2 * s, 4 * s, S(st === 'tank' ? topM : st === 'dress' ? topM : topM)); B.part(G.body, c.bb, c.fn, topM.line, true); }
  if (D.f && st === 'crop') { const [bx, by] = [lerp(tA[0], tB[0], 0.62) + D.chest * 0.55, lerp(tA[1], tB[1], 0.62)]; c = capsule(bx - 2 * s, by, bx + 1 * s, by + 1 * s, 4.2 * s, 4 * s, S(topM)); B.part(G.body, c.bb, c.fn, topM.line, true); }
  // hoodie details
  if (st === 'hoodie') { const px = lerp(tA[0], tB[0], 0.2) + D.waist * 0.2, py = lerp(tA[1], tB[1], 0.2); for (let i = 0; i < 9 * s; i++) B.dot(px + i * 0.9, py - 1 * s + i * 0.12, topM.line); const sx = neck[0] + 4 * s, sy = neck[1] + 6 * s; for (let i = 0; i < 9 * s; i++) { B.dot(sx + i * 0.15, sy + i, pack(L.accent || '#bbb')); B.dot(sx + 3 * s + i * 0.15, sy + i * 0.9, pack(shade(L.accent || '#bbb', -0.2))); } }
  if (L.belt) { const bx = lerp(tA[0], tB[0], 0.02), by = lerp(tA[1], tB[1], 0.02); for (let i = -D.waist; i <= D.waist; i++) { B.dot(bx + i, by - 1, pack(L.belt)); B.dot(bx + i, by, pack(shade(L.belt, -0.3))); } }
  // skirt / gown / coat tails
  if (gown || skirt) {
    const kneeY = (J.legN.mid[1] + J.legF.mid[1]) / 2, footY = Math.max(J.legN.end[1], J.legF.end[1]) + 5 * s;
    const bottom = gown ? footY : st === 'coat' ? kneeY + 6 * s : kneeY - 2 * s;
    const minX = Math.min(J.legN.mid[0], J.legF.mid[0], J.legN.end[0], J.legF.end[0]), maxX = Math.max(J.legN.mid[0], J.legF.mid[0], J.legN.end[0], J.legF.end[0]);
    const flare = gown ? 10 * s : 5 * s, top = pel[1] - 4 * s;
    const pts = [[pel[0] - D.hip - 1 * s, top], [pel[0] + D.hip + 1 * s, top], [Math.max(maxX, pel[0] + D.hip) + flare, bottom], [Math.min(minX, pel[0] - D.hip) - flare, bottom]];
    if (st === 'coat' && !gown) { pts[2][0] -= 6 * s; } // open coat: front edge shows legs
    const cm = gown || skirt ? M(L.pants, { fold: 0.5, seed: 7 }) : topM;
    const bl = blob(pts, pel[0], pel[1], 30 * s, (nx, ny, nz, u, v, x, y) => { let I = nx * LX * 0.6 + nz * 0.7 + 0.25 * Math.sin(x * 0.55 + y * 0.05 + 1.1) + 0.15 * Math.sin(x * 1.3); return tone(cm, I); });
    B.part(G.skirt, bl.bb, bl.fn, cm.line);
    if (gown) { for (let x = pts[3][0]; x <= pts[2][0]; x++) B.dot(x, bottom, cm.line); }
  }
  // neck
  c = capsule(neck[0], neck[1] + 3 * s, hc[0] - 1 * s, hc[1] + 4 * s, 4.4 * s * (1 + D.big * 0.4), 4 * s * (1 + D.big * 0.3), S(skinM)); B.part(G.body, c.bb, c.fn, skinM.line, true);
  if (st === 'suit' || st === 'tux' || st === 'jacket' || st === 'coat') { const cl = M(st === 'jacket' || st === 'coat' ? L.top : '#ece8f0'); const [x, y] = neck; c = capsule(x - 4 * s, y + 4 * s, x + 4 * s, y + 3 * s, 3 * s, 3 * s, S(cl)); B.part(G.body, c.bb, c.fn, cl.line); }
  // head
  head(B, L, hc, ha, s, P, skinM);
  // front hair lock (over the shoulder)
  hairFront(B, L, hc, ha, s);
  // near arm on top
  const handN = arm(J.armN, J.shN, G.nearArm, sleeveM, sleeveM, P.openN);
  // props in hand
  const pr = P.prop !== undefined ? P.prop : L.prop || PROPS[L.key]; if (pr) prop(B, pr, handN, s);
  return J;
}

const PROPS = { atirador: 'gun', navalha: 'knife' };
function coatTail(B, L, J, D, s, topM) {
  const { pel, lean } = J; const kneeY = (J.legN.mid[1] + J.legF.mid[1]) / 2; const bottom = kneeY + 10 * s;
  const back = Math.min(J.legF.mid[0], J.legN.mid[0], pel[0]) - 8 * s, front = Math.max(J.legN.mid[0], pel[0]) + 3 * s;
  const pts = [[pel[0] - D.waist, pel[1] - 6 * s], [pel[0] + D.waist * 0.8, pel[1] - 6 * s], [front, bottom - 3 * s], [front - 4 * s, bottom], [back - 4 * s * (1 + Math.sin(lean)), bottom + 1 * s], [back - 2 * s, kneeY - 6 * s]];
  const bl = blob(pts, pel[0], pel[1] + 10 * s, 28 * s, (nx, ny, nz, u, v, x, y) => tone(topM, nx * LX * 0.7 + nz * 0.72 + 0.22 * Math.sin(x * 0.42 / s + 0.6)));
  B.part(12, bl.bb, bl.fn, topM.line);
}
function prop(B, kind, h, s) {
  const [x, y, dx, dy] = h; const px = -dy, py = dx;
  if (kind === 'gun') { const m = M('#2a2a30'); const c = capsule(x - dx * 2 * s, y - dy * 2 * s, x + dx * 10 * s, y + dy * 10 * s, 2.2 * s, 1.8 * s, S(m)); B.part(G.prop, c.bb, c.fn, m.line); const g = capsule(x, y, x + px * 5 * s, y + py * 5 * s, 1.8 * s, 1.6 * s, S(m)); B.part(G.prop, g.bb, g.fn, m.line); }
  if (kind === 'knife') { const m = M('#c8ccd8'); const c = capsule(x, y, x + dx * 13 * s, y + dy * 13 * s, 1.6 * s, 0.6 * s, S(m)); B.part(G.prop, c.bb, c.fn, m.line); }
  if (kind === 'bouquet') { for (let i = 0; i < 6; i++) { const a = i * 1.05; const m = M(i % 2 ? '#ff8fb8' : '#fff0f4'); const c = capsule(x + Math.cos(a) * 3 * s, y - 4 * s + Math.sin(a) * 3 * s, x + Math.cos(a) * 3 * s, y - 4 * s + Math.sin(a) * 3 * s, 2.6 * s, 2.6 * s, S(m)); B.part(G.prop + i % 2, c.bb, c.fn, m.line); } }
}

// ------------------------------------------------------------------ head + face
const HS = 1.12; // head scale vs body (slightly heroic)
function head(B, L, hc, a, s0, P, skinM) {
  const s = s0 * HS; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const R = (10 + (L.big ? 0.6 : 0) - (isFem(L) ? 0.6 : 0)) * s;
  // cranium + jaw + nose + ear
  let p1 = T(-1, -2), p2 = T(1, 2), c = capsule(p1[0], p1[1], p2[0], p2[1], R, R * 0.92, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true);
  const jw = isFem(L) ? 4.6 : L.big ? 6.2 : 5.4; p1 = T(1, 4); p2 = T(isFem(L) ? 5.5 : 6, isFem(L) ? 8.5 : 9); c = capsule(p1[0], p1[1], p2[0], p2[1], jw * s, (jw - 0.6) * s, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true);
  p1 = T(isFem(L) ? 8.5 : 9, 0.5); p2 = T(isFem(L) ? 9.6 : 11, 3.2); c = capsule(p1[0], p1[1], p2[0], p2[1], (isFem(L) ? 1 : 1.3) * s, (isFem(L) ? 1.3 : 1.7) * s, S(skinM)); B.part(G.head, c.bb, c.fn, skinM.line, true);
  const D = (x, y, col) => { const [px, py] = T(x, y); B.dot(px, py, typeof col === 'string' ? pack(col) : col); };
  const dk = skinM.ramp[3], md = skinM.ramp[2], line = skinM.line;
  // nostril + nose shadow
  if (isFem(L)) D(9, 3, md); else { D(10, 3, md); D(9, 3, dk); }
  // hair first (so the face sits on top of fringe edges only where the hair allows)
  hairTop(B, L, hc, a, s);
  // ear
  if (!['hood', 'long'].includes(L.hairStyle)) { p1 = T(-3, 1); p2 = T(-3.5, 4); c = capsule(p1[0], p1[1], p2[0], p2[1], 2.4 * s, 2 * s, S(skinM)); B.part(G.head + 20, c.bb, c.fn, skinM.line); D(-3, 2, dk); D(-3, 3, md); }
  if (L.earring) D(-3, 6, '#e6e8f0');
  if (L.hoops) { D(-3, 6, '#e8c860'); D(-4, 7, '#e8c860'); D(-4, 8, '#e8c860'); D(-3, 9, '#e8c860'); D(-2, 8, '#e8c860'); }
  // eyes
  const ang = P.mood === 'angry' || L.angry || L.evil;
  const hurt = P.face === 'hurt', ko = P.face === 'ko', joy = P.face === 'joy';
  const brow = L.brows || shade(L.hair || '#2a1d18', -0.3);
  const ec = L.eyes || '#1a1216';
  if (L.hairStyle !== 'hood' || true) {
    if (ko) { for (const [x, y] of [[3, -1], [5, 1], [4, 0], [5, -1], [3, 1]]) D(x, y, line); D(8, 0, line); }
    else if (hurt || joy || L.smile === 'closed') { D(3, 1, line); D(4, 0, line); D(5, 0, line); D(6, 1, line); D(8, 0, line); D(9, 0, line); }
    else {
      // near eye: lid, sclera, iris (looking forward), lower lid
      for (let x = 2; x <= 6; x++) D(x, -1, line);
      D(3, 0, '#f2eef4'); D(4, 0, '#f2eef4'); D(5, 0, ec); D(6, 0, ec); D(3, 1, '#d8d0d8'); D(4, 1, ec); D(5, 1, ec); D(6, 1, shade(ec, 0.35));
      if (L.glow) { D(4, 0, L.glow); D(5, 0, L.glow); D(5, 1, L.glow); D(6, 0, '#ffffff'); D(6, -1, L.glow); }
      else D(5, 0, '#ffffff');
      // far eye (foreshortened)
      D(8, -1, line); D(9, -1, line); D(8, 0, L.glow || ec); D(9, 0, '#ece4ec'); D(8, 1, md);
      if (L.lashes || isFem(L)) { D(1, -2, line); D(2, -2, line); D(7, -1, line); D(10, -2, line); D(1, -1, line); }
    }
    // brows
    if (L.hairStyle !== 'hood' || L.mask) {
      if (ang || hurt) { D(2, -4, brow); D(3, -4, brow); D(4, -3, brow); D(5, -3, brow); D(6, -2, brow); D(8, -2, brow); D(9, -3, brow); }
      else { D(2, -3, brow); D(3, -4, brow); D(4, -4, brow); D(5, -4, brow); D(6, -3, brow); D(8, -3, brow); D(9, -3, brow); }
    }
  }
  // cheek / blush
  if (L.blush || isFem(L)) { D(4, 3, L.blush || mix(L.skin, '#e86a7a', 0.4)); D(5, 3, L.blush || mix(L.skin, '#e86a7a', 0.4)); }
  // mouth
  const lip = isFem(L) ? mix(L.skin, '#b02a48', 0.55) : shade(L.skin, -0.45);
  if (!L.mask) {
    if (hurt || P.face === 'shout') { D(6, 6, line); D(7, 6, line); D(6, 7, '#5a1020'); D(7, 7, '#5a1020'); D(8, 6, line); D(6, 8, line); D(7, 8, line); }
    else if (L.smile || joy) { D(5, 6, lip); D(6, 7, lip); D(7, 7, lip); D(8, 6, lip); }
    else if (ang) { D(5, 7, lip); D(6, 7, lip); D(7, 7, lip); D(8, 7, lip); D(8, 8, md); }
    else { D(6, 7, lip); D(7, 7, lip); D(8, 7, lip); }
  }
  // beard / stubble
  if (L.beard) {
    const bm = M(L.beard, { strand: 1 }); const pts = [T(-2, 1), T(0, 7), T(4, 11.5), T(9, 9), T(10.5, 5.5), T(9, 6), T(6, 8), T(3, 6), T(0, 1)].map((p) => [p[0], p[1]]);
    const bl = blob(pts, hc[0], hc[1] + 6 * s, 9 * s, (nx, ny, nz, u, v, x, y) => tone(bm, nx * LX + ny * LY + nz * LZ + 0.25 * Math.sin(x * 2.1 + y * 0.7))); B.part(G.head + 21, bl.bb, bl.fn, bm.line);
    D(7, 5, L.beard); D(8, 5, L.beard); D(9, 5, L.beard); D(10, 5, shade(L.beard, -0.2)); // moustache
  } else if (!isFem(L) && !L.mask && (L.key.startsWith('gui') || L.stubble)) { D(3, 8, md); D(5, 9, md); D(7, 9, md); }
  // mask
  if (L.mask) {
    const mm = M(L.mask, { fold: 0.2 }); const pts = [T(-1, 2), T(5, 1.5), T(12, 2), T(12, 6), T(8, 11), T(3, 10.5), T(-1, 7)];
    const bl = blob(pts, hc[0] + 4 * s, hc[1] + 5 * s, 9 * s, S(mm)); B.part(G.head + 22, bl.bb, bl.fn, mm.line);
  }
  // glasses
  if (L.glasses) {
    const gc = L.glasses, lens = L.key === 'corvo' ? '#8a2030' : mix(gc, '#cfe0ff', 0.55);
    for (let x = 2; x <= 7; x++) { D(x, -2, gc); D(x, 2, gc); } D(2, -1, gc); D(2, 0, gc); D(2, 1, gc); D(7, -1, gc); D(7, 0, gc); D(7, 1, gc);
    for (let x = 3; x <= 6; x++) for (let y = -1; y <= 1; y++) D(x, y, lens); D(3, -1, '#ffffff'); D(8, -1, gc); D(9, -1, gc); D(9, 0, lens); for (let x = -2; x <= 1; x++) D(x, -1, gc);
  }
  if (L.scar) { D(7, -5, line); D(7, -4, line); D(6, -3, line); D(6, 2, line); D(6, 3, line); }
  if (L.clip) { D(5, -9, '#e6ebf5'); D(6, -9, '#e6ebf5'); D(7, -9, '#b8c0d8'); }
}

// ------------------------------------------------------------------ hair
function hairMat(L, o = {}) { return M(L.hair || '#2a1d18', { strand: 1, seed: o.seed || 1 }); }
const hs = (m, cx, cy, k = 14, amp = 0.26) => (nx, ny, nz, u, v, x, y) => { const ang = Math.atan2(y - cy, x - cx); return tone(m, nx * LX + ny * LY + nz * LZ + amp * Math.sin(ang * k + m.seed) + 0.12 * Math.sin(ang * k * 2.3 + 1.7)); };
function spikes(base, tip, list) { const out = []; for (const [a, r, w] of list) { out.push([Math.cos(a - w) * base, Math.sin(a - w) * base]); out.push([Math.cos(a) * r, Math.sin(a) * r]); out.push([Math.cos(a + w) * base, Math.sin(a + w) * base]); } return out; }
function hairTop(B, L, hc, a, s) {
  const st = L.hairStyle; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const m = hairMat(L); const cx = hc[0] - 1 * s, cy = hc[1] - 3 * s;
  const soft = ['long', 'ponytail', 'bun', 'slick'].includes(st);
  const put = (pts, grp = G.hair, mm = m, k = soft ? 9 : 14, amp = soft ? 0.14 : 0.26) => { const p = pts.map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, hs(mm, cx, cy, k, amp)); B.part(grp, bl.bb, bl.fn, mm.line); };
  if (st === 'bald') return;
  if (st === 'hood') {
    const H = M(L.hood, { fold: 0.25 }); const p = [[-12, 14], [-15, 4], [-14, -8], [-7, -15], [2, -15], [9, -12], [13, -5], [13, 1], [9, -6], [4, -8], [0, -6], [-2, 1], [0, 9], [3, 13], [-4, 16]].map(([x, y]) => T(x, y));
    const bl = blob(p, cx, cy, 16 * s, S(H)); B.part(G.hair, bl.bb, bl.fn, H.line);
    // inner shadow of hood edge on the face
    for (let y = -6; y <= 8; y++) { const [px, py] = T(y < 0 ? 1 + y * 0.35 : 0 + y * 0.2, y); B.dot(px + 1, py, M(L.skin, { kind: 'skin' }).ramp[3]); }
    return;
  }
  if (st === 'cap') {
    const C = M(L.capColor || '#2b2b36'); put([[-11, -2], [-13, 6], [-8, 7], [-5, 0]]);
    const cap = [[-12, -2], [-11, -9], [-5, -14], [3, -14], [9, -11], [11, -6], [20, -4], [20, -1], [10, -2], [0, -3]].map(([x, y]) => T(x, y));
    const bl = blob(cap, cx, cy, 15 * s, S(C)); B.part(G.hair2, bl.bb, bl.fn, C.line);
    const [lx, ly] = T(-4, -9); B.dot(lx, ly, C.ramp[0]); B.dot(lx + 1, ly, C.ramp[0]);
    return;
  }
  if (st === 'curly') {
    const pts = []; for (let i = 0; i < 14; i++) { const an = Math.PI * (0.66 + i * 0.1); pts.push([Math.cos(an) * 15 - 2, Math.sin(an) * 15 - 3]); }
    pts.push([3, -4], [-2, -2], [-5, 8], [-13, 10]);
    put(pts, G.hair, m, 5, 0.1);
    const rr = (i) => ((i * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 26; i++) { const an = Math.PI * (0.66 + 1.32 * rr(i)), d = 9 + 7 * rr(i + 50); const [x, y] = T(Math.cos(an) * d - 2, Math.sin(an) * d - 3); const cm = i % 3 ? m : M(shade(L.hair, 0.1), { strand: 1 }); const r = (2.6 + rr(i + 9) * 1.6) * s; const c = capsule(x, y, x, y, r, r, S(cm)); B.part(i % 2 ? G.hair : G.hair2, c.bb, c.fn, cm.line); }
    return;
  }
  // smooth crown shared by most styles
  const crown = [[-10, 7], [-13, 1], [-13, -6], [-9, -12], [-2, -14.5], [5, -13], [10, -9], [12, -4]];
  if (st === 'messy' || st === 'short' || st === 'white') {
    const big = st === 'white' ? 1.5 : st === 'messy' ? 1 : 0.5; const base = st === 'short' ? 12.5 : 13.5;
    const list = []; const n = st === 'white' ? 9 : 11;
    for (let i = 0; i < n; i++) { const an = Math.PI * (0.8 + (1.18 * i) / (n - 1)); const len = base + (2.5 + ((i * 7) % 4) * 0.9) * big; list.push([an + (i % 2 ? 0.05 : -0.04), len, 0.11 + (st === 'white' ? 0.04 : 0)]); }
    const spk = spikes(base, 0, list).map(([x, y]) => [x - 1, y - 2]);
    const pts = [[-9, 7], [-12, 5], ...spk];
    // fringe: pointed locks hanging over the forehead
    const f = st === 'short' ? [[12, -4], [10.5, -1], [9, -4.5], [7, -1.5], [5, -5], [3, -2.5], [1, -5]] : [[13, -2], [11.5, 2.5], [10, -2], [8, 3], [6, -2.5], [4, 1.5], [2.5, -3.5], [0, -1.5]];
    pts.push(...f, [-2, -3], [-4, 3], [-6, 6]);
    put(pts);
    // a few loose strands sticking out for a lived-in look
    if (st === 'messy') put([[-12, -3], [-17, -1], [-12, 1]], G.hair2);
    if (st === 'white') put([[-13, 2], [-20, 7], [-12, -1]], G.hair2);
    return;
  }
  if (st === 'long') {
    put([...crown, [12.5, -1], [11, -3.5], [9.5, -1.5], [8, -4.5], [6, -2.5], [4, -5], [1.5, -3], [-1, -3.5], [-3, 1], [-4, 8], [-7, 9]]);
    return;
  }
  if (st === 'ponytail' || st === 'bun') {
    put([...crown, [10, -4], [6, -6], [2, -5], [-2, -3], [-4, 4], [-7, 6]]);
    const tie = L.key === 'navalha' ? '#141418' : shade(L.hair, -0.55);
    if (st === 'bun') { const [x, y] = T(-10, -11); const c = capsule(x, y, x, y, 5.5 * s, 5.5 * s, hs(m, x, y, 10)); B.part(G.hair2, c.bb, c.fn, m.line); const [tx, ty] = T(-7, -8); B.dot(tx, ty, pack(tie)); }
    else { const [tx, ty] = T(-12, -6); B.dot(tx, ty, pack(tie)); B.dot(tx + 1, ty + 1, pack(tie)); }
    return;
  }
  if (st === 'slick') {
    const pts = [[-10, 5], [-13, -2], [-11, -9], [-4, -13.5], [4, -13], [10, -9], [11.5, -5], [8, -5.5], [4, -6.5], [0, -5], [-3, -3], [-5, 2], [-7, 4]];
    const p = pts.map(([x, y]) => T(x, y)); const bl = blob(p, cx, cy, 15 * s, (nx, ny, nz, u, v, x, y) => tone(m, nx * LX + ny * LY + nz * LZ + 0.22 * Math.sin((y - cy) * 1.1 / s - (x - cx) * 0.35 / s))); B.part(G.hair, bl.bb, bl.fn, m.line);
  }
}
function hairBack(B, L, hc, a, s0, J) {
  const s = s0 * HS;
  const st = L.hairStyle; const T = (x, y) => { const r = rot(x * s, y * s, a); return [hc[0] + r[0], hc[1] + r[1]]; };
  const m = M(shade(L.hair || '#222', -0.06), { strand: 1, seed: 3 });
  const tip = L.hairTip ? M(L.hairTip, { strand: 1, seed: 3 }) : null;
  const sh = (cx, cy) => (nx, ny, nz, u, v, x, y) => { const mm = tip && y - hc[1] > 30 * s ? tip : m; return tone(mm, nx * LX + nz * LZ + 0.3 * Math.sin((x - cx) * 0.9 / s + Math.sin(y * 0.15) * 1.5)); };
  if (st === 'long') {
    const pts = [[-4, -10], [-12, -6], [-15, 6], [-16, 20], [-15, 34], [-17, 44], [-11, 41], [-9, 46], [-5, 39], [-2, 42], [0, 30], [1, 14], [0, 4]].map(([x, y]) => [hc[0] + x * s, hc[1] + y * s]);
    const bl = blob(pts, hc[0] - 6 * s, hc[1] + 16 * s, 20 * s, sh(hc[0], hc[1])); B.part(G.backHair, bl.bb, bl.fn, m.line);
  }
  if (st === 'ponytail') {
    const pts = [[-9, -9], [-14, -6], [-17, 2], [-18, 12], [-16, 24], [-13, 20], [-11, 26], [-10, 12], [-9, 2]].map(([x, y]) => T(x, y));
    const bl = blob(pts, hc[0] - 13 * s, hc[1] + 6 * s, 14 * s, sh(hc[0], hc[1])); B.part(G.backHair, bl.bb, bl.fn, m.line);
  }
}
function hairFront(B, L, hc, a, s0) {
  const s = s0 * HS;
  if (L.hairStyle !== 'long') return;
  const m = hairMat(L, { seed: 2 }); const tip = L.hairTip ? M(L.hairTip, { strand: 1, seed: 2 }) : null;
  const pts = [[1, -2], [3, 6], [4, 16], [3, 26], [5, 34], [0, 30], [-3, 35], [-4, 22], [-5, 10], [-4, 0]].map(([x, y]) => [hc[0] + x * s, hc[1] + y * s]);
  const bl = blob(pts, hc[0], hc[1] + 16 * s, 16 * s, (nx, ny, nz, u, v, x, y) => tone(tip && y - hc[1] > 24 * s ? tip : m, nx * LX + nz * LZ + 0.3 * Math.sin((x - hc[0]) * 1.2 / s + y * 0.08)));
  B.part(G.hair2, bl.bb, bl.fn, m.line);
}

// ------------------------------------------------------------------ poses + animations
// Pose: p pelvis, lean, hd head tilt, hF/hB far/near hand (wrist), fF/fB near/far ankle, tF/tB foot angles, openF/openN open hands, face
const BASE = { p: [-3, -82], lean: 0.1, hd: 0, hF: [22, -125], hB: [12, -113], fF: [15, -5], fB: [-21, -5], tF: 0, tB: 0 };
const K = (o) => ({ ...BASE, ...o });
const RELAX = K({ p: [0, -85], lean: 0.02, hF: [6, -92], hB: [-2, -92], fF: [7, -5], fB: [-8, -5], openF: true, openN: true });
export const ANIMS = {
  idle: { loop: true, keys: [[0, K({})], [0.5, K({ p: [-3, -80], hF: [22, -123], hB: [12, -111], lean: 0.12 })], [1, K({})]] },
  relax: { loop: true, keys: [[0, RELAX], [0.8, { ...RELAX, p: [0, -84], hF: [6, -91], hB: [-2, -91] }], [1.6, RELAX]] },
  walk: { loop: true, keys: [
    [0, K({ fF: [22, -5], fB: [-16, -5], p: [0, -81] })],
    [0.18, K({ fF: [8, -5], fB: [-4, -14], tB: 0.3, p: [2, -84] })],
    [0.36, K({ fF: [-6, -5], fB: [12, -9], p: [3, -83] })],
    [0.54, K({ fF: [8, -12], fB: [-10, -5], tF: 0.2, p: [2, -84] })],
    [0.72, K({ fF: [22, -5], fB: [-16, -5], p: [0, -81] })]] },
  stroll: { loop: true, keys: [
    [0, { ...RELAX, fF: [14, -5], fB: [-12, -5], hF: [-4, -92], hB: [8, -94], p: [0, -83] }],
    [0.25, { ...RELAX, fF: [4, -5], fB: [-2, -13], tB: 0.3, p: [2, -86] }],
    [0.5, { ...RELAX, fF: [-10, -5], fB: [12, -6], hF: [10, -94], hB: [-6, -92], p: [2, -83] }],
    [0.75, { ...RELAX, fF: [0, -13], fB: [2, -5], tF: 0.3, p: [2, -86] }],
    [1, { ...RELAX, fF: [14, -5], fB: [-12, -5], hF: [-4, -92], hB: [8, -94], p: [0, -83] }]] },
  jab: { keys: [[0, K({})], [0.05, K({ hF: [56, -128], lean: 0.2, p: [0, -82], elbowF: 'up' })], [0.13, K({ hF: [56, -128], lean: 0.2, p: [0, -82] })], [0.24, K({})]] },
  cross: { keys: [[0, K({})], [0.06, K({ hB: [10, -120], p: [-4, -81] })], [0.12, K({ hB: [62, -127], hF: [16, -132], lean: 0.32, p: [4, -80], fB: [-16, -6], tB: 0.4 })], [0.22, K({ hB: [62, -127], hF: [16, -132], lean: 0.32, p: [4, -80], fB: [-16, -6], tB: 0.4 })], [0.36, K({})]] },
  kick: { keys: [[0, K({})], [0.08, K({ fF: [28, -58], tF: 0.6, lean: -0.1, p: [-6, -84], hF: [16, -122], hB: [-6, -108] })], [0.14, K({ fF: [70, -100], tF: -0.15, lean: -0.32, p: [-8, -86], fB: [-14, -5], hF: [8, -118], hB: [-22, -102], openN: true })], [0.26, K({ fF: [70, -100], tF: -0.15, lean: -0.32, p: [-8, -86], fB: [-14, -5], hF: [8, -118], hB: [-22, -102], openN: true })], [0.36, K({ fF: [26, -50], tF: 0.6, lean: -0.05, p: [-5, -84] })], [0.46, K({})]] },
  sweep: { keys: [[0, K({})], [0.08, K({ p: [-6, -50], lean: 0.35, fF: [20, -5], fB: [-20, -5], hF: [26, -96], hB: [14, -84] })], [0.15, K({ p: [-8, -46], lean: 0.45, fF: [72, -6], tF: -0.1, fB: [-22, -5], hF: [-6, -60], hB: [20, -78] })], [0.28, K({ p: [-8, -46], lean: 0.45, fF: [72, -6], fB: [-22, -5], hF: [-6, -60], hB: [20, -78] })], [0.42, K({})]] },
  upper: { keys: [[0, K({})], [0.1, K({ p: [-2, -62], lean: 0.3, hB: [16, -86], hF: [18, -108], fF: [20, -5], fB: [-22, -5] })], [0.18, K({ p: [6, -94], lean: -0.05, hd: -0.15, hB: [26, -178], hF: [14, -124], fF: [16, -9], fB: [-12, -18], tB: 0.6, elbow: 'up', face: 'shout' })], [0.32, K({ p: [6, -94], lean: -0.05, hd: -0.15, hB: [26, -178], hF: [14, -124], fF: [16, -9], fB: [-12, -18], tB: 0.6, face: 'shout' })], [0.5, K({})]] },
  spin: { keys: [[0, K({})], [0.1, K({ p: [0, -86], lean: -0.2, fF: [-10, -40], fB: [-6, -5], hF: [-10, -120], hB: [24, -118] })], [0.18, K({ p: [-4, -90], lean: -0.5, fF: [74, -118], tF: -0.3, fB: [-8, -5], hF: [-24, -110], hB: [-10, -130], openN: true, openF: true, face: 'shout' })], [0.3, K({ p: [-4, -90], lean: -0.5, fF: [74, -118], fB: [-8, -5], hF: [-24, -110], hB: [-10, -130], openN: true, openF: true, face: 'shout' })], [0.44, K({})]] },
  block: { keys: [[0, K({ p: [-6, -78], lean: 0.02, hF: [16, -142], hB: [14, -128], elbow: 'down' })], [1, K({ p: [-6, -78], lean: 0.02, hF: [16, -142], hB: [14, -128] })]] },
  hit: { keys: [[0, K({ lean: -0.3, hd: -0.35, p: [-8, -80], hF: [6, -112], hB: [-6, -104], openF: true, openN: true, face: 'hurt' })], [0.12, K({ lean: -0.18, hd: -0.2, p: [-6, -81], face: 'hurt' })], [0.28, K({})]] },
  dodge: { keys: [[0, K({})], [0.08, K({ p: [-14, -74], lean: -0.25, hd: 0.1, fF: [4, -8], fB: [-30, -5], hF: [8, -128], hB: [0, -118] })], [0.3, K({ p: [-10, -78], lean: -0.1, fF: [10, -5], fB: [-26, -5] })], [0.4, K({})]] },
  jump: { keys: [[0, K({ p: [-2, -96], lean: 0.15, fF: [18, -54], fB: [-12, -48], tB: 0.5, hF: [24, -132], hB: [10, -122] })], [1, K({ p: [-2, -96], lean: 0.15, fF: [18, -54], fB: [-12, -48], tB: 0.5 })]] },
  fall: { keys: [[0, K({ lean: -0.6, hd: -0.3, p: [-16, -70], fF: [20, -30], fB: [-6, -10], hF: [-20, -100], hB: [-30, -80], openF: true, openN: true, face: 'hurt' })], [0.22, { ...BASE, lean: -1.2, hd: -0.2, p: [-24, -34], fF: [24, -24], fB: [10, -12], hF: [-50, -50], hB: [-44, -30], openF: true, openN: true, face: 'hurt' }], [0.4, { ...BASE, lean: -1.57, hd: 0, p: [-10, -11], fF: [52, -8], fB: [44, -5], hF: [-52, -6], hB: [-30, -4], openF: true, openN: true, face: 'ko', kneeIn: false }]] },
  down: { loop: true, keys: [[0, { ...BASE, lean: -1.57, hd: 0, p: [-10, -11], fF: [52, -8], fB: [44, -5], hF: [-52, -6], hB: [-30, -4], openF: true, openN: true, face: 'ko' }], [1, { ...BASE, lean: -1.57, p: [-10, -11], fF: [52, -8], fB: [44, -5], hF: [-52, -6], hB: [-30, -4], openF: true, openN: true, face: 'ko' }]] },
  getup: { keys: [[0, { ...BASE, lean: -1.57, p: [-10, -11], fF: [52, -8], fB: [44, -5], hF: [-52, -6], hB: [-30, -4], openF: true, openN: true }], [0.2, K({ p: [-6, -40], lean: 0.6, fF: [16, -5], fB: [-16, -5], hF: [6, -40], hB: [-4, -6], openN: true })], [0.4, K({})]] },
  victory: { keys: [[0, K({})], [0.2, K({ p: [-1, -87], lean: -0.04, hd: -0.12, hB: [10, -182], hF: [10, -98], fF: [12, -5], fB: [-14, -5], elbow: 'up', face: 'joy' })], [1, K({ p: [-1, -87], lean: -0.04, hd: -0.12, hB: [10, -182], hF: [10, -98], fF: [12, -5], fB: [-14, -5], face: 'joy' })]] },
  shoot: { keys: [[0, K({ hB: [64, -128], hF: [56, -126], lean: 0.05, p: [-4, -83] })], [0.08, K({ hB: [58, -132], hF: [52, -130], lean: -0.05, p: [-6, -83] })], [0.2, K({ hB: [64, -128], hF: [56, -126], lean: 0.05, p: [-4, -83] })]] },
  kneel: { keys: [[0, { ...RELAX, p: [-4, -52], lean: 0.05, fF: [16, -5], fB: [-22, -4], tB: 1.2, kneeB: 'back', hB: [26, -86], hF: [22, -84], openN: false, face: 'joy' }], [1, { ...RELAX, p: [-4, -52], lean: 0.05, fF: [16, -5], fB: [-22, -4], tB: 1.2, kneeB: 'back', hB: [26, -86], hF: [22, -84], face: 'joy' }]] },
  worried: { loop: true, keys: [[0, { ...RELAX, lean: -0.02, hd: 0.12, hF: [12, -116], hB: [8, -112], elbow: 'down' }], [1, { ...RELAX, lean: -0.02, hd: 0.16, hF: [12, -117], hB: [8, -113] }], [2, { ...RELAX, lean: -0.02, hd: 0.12, hF: [12, -116], hB: [8, -112] }]] },
};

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
  B.reset(); drawFigure(B, look, poseAt(anim, f / FPS), s); c = B.toCanvas(); c.hd = 2;
  if (cache.size > 2400) cache.clear();
  cache.set(k, c); return c;
}
export function fighterPose(look, pose, s = 1) { B.reset(); drawFigure(B, look, pose, s); const c = B.toCanvas(); c.hd = 2; return c; }
export function clearFighterCache() { cache.clear(); }
