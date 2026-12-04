// World props: pre-rendered pixel sprites + collision + light emitters.
import { makeCanvas, shade, rng, hashStr } from '../core/util.js';
import { hdCanvas, scale2x } from './hd.js';

const cache = new Map();
function bake(key, w, h, fn) { let c = cache.get(key); if (!c) { const [cv, x] = makeCanvas(w, h); fn(x, (px, py, pw, ph, col) => { x.fillStyle = col; x.fillRect(px, py, pw, ph); }); c = cv; cache.set(key, c); } return c; }

const CAR_COLS = ['#5a1e26', '#26324a', '#3a3a40', '#4a4a2a', '#1a1a20', '#6a6a70'];
const CONT_COLS = ['#6a2a24', '#24486a', '#2a5a3a', '#7a5a24', '#4a2a5a'];

// type -> { w,h, solid:[w,h] | null, light, sprite(variant, theme) }
export const PROPS = {
  t: { w: 32, h: 40, solid: [10, 6], sprite: (v, th) => bake('tree' + th + v, 32, 40, (x, P) => {
    const g = th === 'casamento' ? '#2e5a36' : th === 'distrito' ? '#1e2a22' : '#17261f'; const r = rng(v * 31 + 7);
    P(14, 28, 4, 12, '#2a1c14'); P(15, 28, 1, 12, '#3a2a1e');
    const blob = (cx, cy, rr, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.fill(); };
    blob(16, 20, 13, shade(g, -0.25)); blob(11, 16, 9, g); blob(21, 15, 9, g); blob(16, 10, 9, shade(g, 0.08)); blob(13, 8, 5, shade(g, 0.2));
    for (let i = 0; i < 30; i++) P(Math.floor(4 + r() * 24), Math.floor(2 + r() * 26), 1, 1, r() < 0.5 ? shade(g, 0.3) : shade(g, -0.4));
    if (th === 'casamento') for (let i = 0; i < 8; i++) P(Math.floor(5 + r() * 22), Math.floor(4 + r() * 20), 2, 2, r() < 0.5 ? '#ffd2e2' : '#ffffff');
  }) },
  l: { w: 10, h: 44, solid: [4, 3], light: { r: 88, col: '#ffc67a', a: 0.95, oy: -38, flicker: 0.04 }, sprite: () => bake('lamp', 10, 44, (x, P) => {
    P(4, 8, 2, 36, '#1a1a20'); P(5, 8, 1, 36, '#2e2e36'); P(2, 42, 6, 2, '#141418'); P(1, 2, 8, 6, '#141418'); P(2, 4, 6, 4, '#ffe2a6'); P(3, 4, 4, 2, '#fff4d8'); P(0, 1, 10, 2, '#22222a');
  }) },
  c: { w: 16, h: 18, solid: [14, 8], sprite: (v) => bake('crate' + (v % 2), 16, 18, (x, P) => {
    const w = v % 2 ? '#6a4a2a' : '#5a3e24'; P(0, 2, 16, 16, w); P(0, 2, 16, 2, shade(w, 0.25)); P(1, 5, 14, 1, shade(w, -0.3)); P(1, 10, 14, 1, shade(w, -0.3)); P(1, 15, 14, 1, shade(w, -0.3)); P(2, 4, 2, 13, shade(w, -0.2)); P(12, 4, 2, 13, shade(w, -0.2)); P(0, 17, 16, 1, '#1a120c');
  }) },
  b: { w: 12, h: 16, solid: [10, 6], sprite: (v) => bake('barrel' + (v % 3), 12, 16, (x, P) => {
    const c = ['#3a4a5a', '#5a2a24', '#2a4a3a'][v % 3]; P(1, 1, 10, 15, c); P(0, 3, 12, 11, c); P(1, 1, 10, 2, shade(c, 0.3)); P(0, 5, 12, 1, shade(c, -0.35)); P(0, 11, 12, 1, shade(c, -0.35)); P(9, 3, 2, 12, shade(c, -0.25)); P(2, 3, 1, 10, shade(c, 0.2));
  }) },
  '&': { w: 12, h: 18, solid: [10, 6], light: { r: 60, col: '#ff8a3a', a: 0.85, oy: -16, flicker: 0.18 }, fire: true, sprite: () => bake('firebarrel', 12, 18, (x, P) => {
    const c = '#3a3a3e'; P(1, 4, 10, 14, c); P(0, 6, 12, 10, c); P(0, 8, 12, 1, shade(c, -0.35)); P(0, 13, 12, 1, shade(c, -0.35)); P(1, 3, 10, 2, '#1a1010'); P(2, 2, 8, 2, '#ff7a2a');
  }) },
  v: { w: 36, h: 24, solid: [34, 12], sprite: (v) => bake('car' + (v % 6), 36, 24, (x, P) => {
    const c = CAR_COLS[v % 6]; P(2, 6, 32, 14, c); P(0, 10, 36, 8, c); P(6, 2, 22, 8, shade(c, -0.15)); P(8, 3, 18, 5, '#2a3a50'); P(9, 3, 6, 2, '#4a6a8a'); P(2, 6, 32, 1, shade(c, 0.3));
    P(2, 18, 6, 5, '#0e0e10'); P(28, 18, 6, 5, '#0e0e10'); P(0, 12, 2, 3, '#ffe08a'); P(34, 12, 2, 3, '#c0303a'); P(0, 17, 36, 1, shade(c, -0.4));
  }) },
  $: { w: 44, h: 28, solid: [42, 14], light: { r: 40, col: '#ff4040', a: 0.5, oy: -8, ox: 20 }, sprite: () => bake('van', 44, 28, (x, P) => {
    const c = '#4a4a52'; P(2, 2, 40, 22, c); P(0, 8, 44, 14, c); P(4, 3, 10, 8, '#1a2230'); P(2, 2, 40, 1, shade(c, 0.3)); P(16, 6, 24, 14, shade(c, -0.1)); P(20, 9, 12, 7, '#2a2a30');
    P(22, 10, 8, 5, '#111'); P(24, 11, 4, 1, '#bbb'); P(3, 22, 8, 5, '#0e0e10'); P(32, 22, 8, 5, '#0e0e10'); P(42, 14, 2, 3, '#ff3a3a');
  }) },
  h: { w: 26, h: 14, solid: [24, 5], sprite: () => bake('bench', 26, 14, (x, P) => { P(1, 2, 24, 3, '#4a3424'); P(1, 6, 24, 3, '#5a3e2a'); P(1, 6, 24, 1, '#6e4e34'); P(2, 9, 2, 5, '#1a1a1e'); P(22, 9, 2, 5, '#1a1a1e'); P(1, 2, 24, 1, '#6e4e34'); }) },
  f: { w: 16, h: 12, solid: null, sprite: (v, th) => bake('flowers' + (v % 3) + th, 16, 12, (x, P) => {
    const r = rng(v + 3); const g = '#1e3a26'; P(1, 4, 14, 8, g); P(3, 2, 10, 4, g); P(2, 5, 12, 1, shade(g, 0.2));
    const cols = th === 'casamento' ? ['#ffd2e2', '#ffffff', '#ffb0c8'] : ['#e86a9a', '#c04a7a', '#f2d06b', '#9a7aff'];
    for (let i = 0; i < 9; i++) P(Math.floor(2 + r() * 12), Math.floor(2 + r() * 8), 2, 2, cols[Math.floor(r() * cols.length)]);
  }) },
  k: { w: 16, h: 12, solid: null, light: { r: 34, col: '#ffb060', a: 0.9, oy: -6, flicker: 0.25 }, candle: true, sprite: () => bake('candles', 16, 12, (x, P) => {
    P(2, 5, 3, 7, '#efe6d8'); P(7, 3, 3, 9, '#f6efe4'); P(12, 6, 3, 6, '#efe6d8'); P(3, 3, 1, 2, '#ffcf6a'); P(8, 1, 1, 2, '#ffcf6a'); P(13, 4, 1, 2, '#ffcf6a');
    for (let i = 0; i < 4; i++) P(1 + i * 4, 11, 2, 1, '#e86a9a');
  }) },
  x: { w: 16, h: 18, solid: [16, 6], sprite: () => bake('fence', 16, 18, (x, P) => { P(0, 4, 16, 2, '#24242c'); P(0, 12, 16, 2, '#24242c'); for (let i = 0; i < 4; i++) { P(i * 4 + 1, 1, 2, 17, '#2e2e38'); P(i * 4 + 1, 0, 2, 2, '#4a4a56'); } }) },
  o: { w: 48, h: 30, solid: [46, 14], sprite: (v) => bake('cont' + (v % 5), 48, 30, (x, P) => {
    const c = CONT_COLS[v % 5]; P(0, 0, 48, 30, c); P(0, 0, 48, 10, shade(c, 0.18)); P(0, 10, 48, 1, shade(c, -0.4));
    for (let i = 0; i < 12; i++) P(2 + i * 4, 12, 1, 17, shade(c, -0.25)); P(0, 29, 48, 1, '#0a0a0c'); P(20, 16, 8, 6, shade(c, 0.1)); P(21, 17, 6, 1, '#ddd');
  }) },
  d: { w: 32, h: 24, solid: [30, 8], light: { r: 40, col: '#6ab0ff', a: 0.7, oy: -14 }, sprite: () => bake('desk', 32, 24, (x, P) => {
    P(0, 12, 32, 4, '#5a3e2a'); P(0, 12, 32, 1, '#7a5a3a'); P(2, 16, 3, 8, '#3a2a1e'); P(27, 16, 3, 8, '#3a2a1e'); P(9, 1, 14, 10, '#141418'); P(10, 2, 12, 8, '#4a9ae0'); P(11, 3, 6, 1, '#cfe8ff'); P(11, 5, 9, 1, '#9ac8f0'); P(11, 7, 4, 1, '#ff6a7a'); P(15, 11, 2, 2, '#141418'); P(5, 13, 6, 1, '#222');
  }) },
  p: { w: 32, h: 32, solid: [30, 12], light: { r: 22, col: '#ff3a3a', a: 0.6, oy: -20, ox: 6, flicker: 0.5 }, sprite: () => bake('machine', 32, 32, (x, P) => {
    P(0, 8, 32, 24, '#3a3e46'); P(0, 8, 32, 2, '#5a5e66'); P(4, 0, 6, 10, '#4a4e56'); P(22, 2, 6, 8, '#4a4e56'); P(3, 14, 26, 10, '#2a2e36'); P(5, 16, 4, 2, '#ff3a3a'); P(11, 16, 4, 2, '#3aff7a'); P(4, 26, 24, 1, '#22262c'); P(0, 31, 32, 1, '#0e0e12');
  }) },
  r: { w: 22, h: 12, solid: [16, 5], sprite: (v) => bake('rubble' + (v % 2), 22, 12, (x, P) => { const r = rng(v * 13 + 1); for (let i = 0; i < 9; i++) { const c = ['#4a4448', '#3a3438', '#5a5458'][i % 3]; P(Math.floor(r() * 16), Math.floor(3 + r() * 6), 4 + Math.floor(r() * 4), 3, c); } P(3, 2, 2, 4, '#6a4a3a'); }) },
  u: { w: 12, h: 16, solid: [10, 5], sprite: () => bake('trash', 12, 16, (x, P) => { P(1, 3, 10, 13, '#2a3a2e'); P(0, 1, 12, 3, '#3a4a3e'); P(3, 6, 1, 8, '#1e2a22'); P(7, 6, 1, 8, '#1e2a22'); P(4, 0, 4, 1, '#3a4a3e'); }) },
  q: { w: 26, h: 20, solid: null, wall: true, sprite: () => bake('cork', 26, 20, (x, P) => {
    P(0, 0, 26, 20, '#3a2a1a'); P(1, 1, 24, 18, '#a8784a'); P(3, 3, 6, 5, '#efe6d2'); P(11, 2, 5, 6, '#efe6d2'); P(18, 4, 6, 5, '#efe6d2'); P(5, 11, 7, 5, '#efe6d2'); P(15, 12, 7, 5, '#e8d8a8');
    P(5, 3, 1, 1, '#c0303a'); P(13, 2, 1, 1, '#c0303a'); P(20, 4, 1, 1, '#c0303a'); P(8, 11, 1, 1, '#c0303a'); x.strokeStyle = '#c0303a'; x.lineWidth = 1; x.beginPath(); x.moveTo(6, 6); x.lineTo(13, 5); x.lineTo(20, 7); x.lineTo(9, 13); x.stroke();
  }) },
  m: { w: 24, h: 30, solid: [22, 8], sprite: (v) => bake('shelf' + (v % 2), 24, 30, (x, P) => {
    const r = rng(v + 9); P(0, 0, 24, 30, '#3a2a1e'); P(1, 1, 22, 28, '#24180f'); for (let s = 0; s < 3; s++) { P(1, 9 + s * 9, 22, 2, '#4a3424'); for (let b = 0; b < 6; b++) P(2 + b * 3 + Math.floor(r() * 1), 2 + s * 9 + Math.floor(r() * 2), 2, 7 - Math.floor(r() * 2), ['#6a2a2a', '#2a4a6a', '#5a5a2a', '#4a2a5a', '#7a6a5a'][Math.floor(r() * 5)]); }
  }) },
  n: { w: 26, h: 10, solid: null, wall: true, light: { r: 46, col: '#ff5aa8', a: 0.8, oy: -4, flicker: 0.08 }, sprite: (v) => bake('neon' + (v % 2), 26, 10, (x, P) => {
    const c = v % 2 ? '#7ad8ff' : '#ff6ab8'; P(0, 0, 26, 10, '#140c14'); P(2, 2, 22, 1, c); P(2, 7, 22, 1, c); P(2, 2, 1, 6, c); P(23, 2, 1, 6, c); P(6, 4, 3, 2, c); P(11, 4, 4, 2, c); P(17, 4, 3, 2, c);
  }) },
  z: { w: 32, h: 18, solid: [30, 8], sprite: () => bake('sofa', 32, 18, (x, P) => { P(0, 2, 32, 10, '#4a1a2a'); P(0, 10, 32, 8, '#5a2234'); P(0, 2, 4, 16, '#3a1420'); P(28, 2, 4, 16, '#3a1420'); P(5, 11, 10, 2, '#6a2a3e'); P(17, 11, 10, 2, '#6a2a3e'); }) },
  j: { w: 16, h: 16, solid: [12, 6], sprite: (v, th) => bake('bush' + th, 16, 16, (x, P) => { const g = th === 'casamento' ? '#3a6a40' : '#1e3326'; x.fillStyle = g; x.beginPath(); x.arc(8, 9, 7, 0, 7); x.fill(); P(4, 4, 4, 3, shade(g, 0.2)); P(9, 6, 3, 2, shade(g, 0.15)); P(2, 13, 12, 3, shade(g, -0.3)); if (th === 'casamento') { P(4, 7, 2, 2, '#fff'); P(10, 9, 2, 2, '#ffc0d8'); } }) },
  a: { w: 52, h: 56, solid: null, pillars: [[4, 6], [48, 6]], light: { r: 60, col: '#ffd0e0', a: 0.6, oy: -36 }, sprite: () => bake('arch', 52, 56, (x, P) => {
    x.strokeStyle = '#e8e0ea'; x.lineWidth = 3; x.beginPath(); x.arc(26, 30, 22, Math.PI, 0); x.stroke(); P(3, 30, 3, 26, '#e8e0ea'); P(46, 30, 3, 26, '#e8e0ea');
    const r = rng(77); for (let i = 0; i < 70; i++) { const a = Math.PI + r() * Math.PI; const rr = 20 + r() * 6; P(Math.floor(26 + Math.cos(a) * rr), Math.floor(30 + Math.sin(a) * rr), 2, 2, ['#ffd2e2', '#ffffff', '#f4a6c4', '#3a6a40'][Math.floor(r() * 4)]); }
    for (let i = 0; i < 24; i++) { P(Math.floor(1 + r() * 7), Math.floor(30 + r() * 24), 2, 2, ['#ffd2e2', '#fff', '#3a6a40'][Math.floor(r() * 3)]); P(Math.floor(44 + r() * 7), Math.floor(30 + r() * 24), 2, 2, ['#ffd2e2', '#fff', '#3a6a40'][Math.floor(r() * 3)]); }
  }) },
  i: { w: 30, h: 14, solid: [28, 5], sprite: () => bake('chairs', 30, 14, (x, P) => { for (let k = 0; k < 3; k++) { const ox = k * 10; P(ox + 1, 0, 8, 7, '#f0eaf2'); P(ox + 2, 1, 6, 5, '#dcd2e0'); P(ox + 1, 7, 8, 2, '#f6f0f8'); P(ox + 1, 9, 1, 5, '#cfc6d4'); P(ox + 8, 9, 1, 5, '#cfc6d4'); P(ox + 3, 2, 4, 1, '#ffc0d8'); } }) },
  y: { w: 8, h: 40, solid: [3, 3], light: { r: 54, col: '#ffd59a', a: 0.75, oy: -34, flicker: 0.06 }, sprite: () => bake('strpost', 8, 40, (x, P) => { P(3, 4, 2, 36, '#2a2018'); for (let i = 0; i < 4; i++) P(1 + (i % 2) * 4, 4 + i * 3, 2, 2, '#ffd59a'); P(0, 2, 8, 2, '#3a2a1e'); }) },
  '+': { w: 32, h: 16, solid: [30, 7], sprite: () => bake('barricade', 32, 16, (x, P) => { for (let i = 0; i < 4; i++) { P(i * 8, 6, 8, 5, '#6a5a3a'); P(i * 8 + 4, 1, 8, 5, '#7a6a4a'); P(i * 8, 10, 8, 1, '#4a3a24'); } P(0, 13, 32, 3, '#5a4a30'); }) },
  '*': { w: 1, h: 1, solid: null, light: { r: 46, col: '#ffbe7a', a: 0.7, oy: 0, flicker: 0.05 }, invisible: true, sprite: () => bake('none', 1, 1, () => {}) },
  '!': { w: 1, h: 1, solid: null, light: { r: 60, col: '#8a6aff', a: 0.55, oy: 0, flicker: 0.03 }, invisible: true, sprite: () => bake('none', 1, 1, () => {}) },
  '^': { w: 16, h: 20, solid: [16, 12], breakable: true, sprite: (v, th) => bake('crack' + th, 16, 20, (x, P) => {
    P(0, 0, 16, 20, '#3a3438'); P(0, 0, 16, 4, '#2a2428'); for (let i = 0; i < 3; i++) P(0, 6 + i * 5, 16, 1, '#2a2428');
    x.strokeStyle = '#0a080c'; x.beginPath(); x.moveTo(8, 4); x.lineTo(6, 9); x.lineTo(10, 12); x.lineTo(7, 18); x.moveTo(6, 9); x.lineTo(2, 11); x.moveTo(10, 12); x.lineTo(14, 14); x.stroke(); P(9, 8, 2, 1, '#ffd060');
  }) },
  g: { gazebo: true, w: 88, h: 80, solid: null, pillars: [[6, 2], [82, 2], [6, -40], [82, -40]], light: { r: 96, col: '#ffcc8a', a: 0.85, oy: -40, flicker: 0.03 } },
};

// ================================================================ HD props (drawn at 2x for detail)
const hdCache = new Map();
function hd(key, w, h, fn) { let c = hdCache.get(key); if (!c) { c = hdCanvas(w, h, fn); hdCache.set(key, c); } return c; }
const circ = (x, cx, cy, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); };
function canopy(x, P, cx, cy, R, g, r, flowers) {
  const dk = shade(g, -0.42), md = shade(g, -0.18), lt = shade(g, 0.14), hl = shade(g, 0.34);
  // silhouette of overlapping clusters
  const cl = []; for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; cl.push([cx + Math.cos(a) * R * 0.62, cy + Math.sin(a) * R * 0.5, R * (0.42 + r() * 0.12)]); }
  cl.push([cx, cy, R * 0.7]);
  circ(x, cx + 2, cy + R * 0.55, R * 0.8, 'rgba(0,0,0,.28)');
  for (const [a, b, rr] of cl) circ(x, a, b + 2, rr + 1.5, '#07090a');
  for (const [a, b, rr] of cl) circ(x, a, b, rr, dk);
  for (const [a, b, rr] of cl) circ(x, a - rr * 0.12, b - rr * 0.18, rr * 0.82, md);
  for (const [a, b, rr] of cl) if (b < cy + R * 0.2) circ(x, a - rr * 0.25, b - rr * 0.32, rr * 0.55, lt);
  // leaf dithering
  for (let i = 0; i < 260; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R; const px = Math.round(cx + Math.cos(a) * d), py = Math.round(cy + Math.sin(a) * d * 0.85); const up = py < cy; P(px, py, 2, 1, up ? (r() < 0.5 ? hl : lt) : (r() < 0.6 ? dk : md)); }
  for (let i = 0; i < 40; i++) { const a = -Math.PI * (0.15 + r() * 0.7), d = R * (0.55 + r() * 0.35); P(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.8), 1, 1, hl); }
  if (flowers) for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.9; const px = Math.round(cx + Math.cos(a) * d), py = Math.round(cy + Math.sin(a) * d * 0.8); P(px, py, 2, 2, flowers[i % flowers.length]); P(px, py, 1, 1, '#ffffff'); }
}
const HD_PROPS = {
  t: (v, th) => hd('tree' + th + v, 32, 40, (x, P) => {
    const r = rng(v * 31 + 7); const g = th === 'casamento' ? '#3f7a46' : th === 'distrito' ? '#2e4034' : th === 'mansao' ? '#284232' : '#2c5238';
    // trunk + roots
    P(27, 50, 10, 30, '#24170f'); P(29, 50, 3, 30, '#3e2a1c'); P(35, 52, 2, 26, '#160e09'); for (let i = 0; i < 6; i++) P(30 + Math.floor(r() * 5), 54 + i * 4, 1, 2, '#4e3624');
    P(22, 76, 20, 4, '#1a110b'); P(24, 75, 6, 2, '#2e1e14'); P(34, 75, 6, 2, '#2e1e14');
    P(22, 44, 4, 10, '#24170f'); P(38, 42, 4, 12, '#24170f');
    canopy(x, P, 32, 30, 27, g, r, th === 'casamento' ? ['#ffd2e2', '#ffffff', '#f4a6c4'] : null);
  }),
  l: () => hd('lamp', 10, 44, (x, P) => {
    // ornate park lantern
    P(8, 18, 4, 64, '#15151b'); P(9, 18, 1, 64, '#3a3a46'); P(11, 18, 1, 64, '#08080c');
    P(5, 80, 10, 4, '#101016'); P(4, 84, 12, 4, '#0c0c12'); P(6, 80, 8, 1, '#3a3a46'); P(6, 30, 8, 2, '#1e1e26'); P(7, 46, 6, 2, '#1e1e26');
    P(3, 14, 14, 3, '#15151b'); P(2, 4, 16, 12, '#101016'); // lantern body
    const g = x.createLinearGradient(0, 5, 0, 15); g.addColorStop(0, '#fff3cf'); g.addColorStop(1, '#ffb85a'); x.fillStyle = g; x.fillRect(4, 6, 12, 8);
    P(9, 6, 2, 8, '#101016'); P(5, 7, 2, 2, '#ffffff'); P(1, 2, 18, 3, '#1c1c24'); P(4, 0, 12, 2, '#15151b'); P(9, -1, 2, 2, '#2a2a34'); P(2, 2, 16, 1, '#3a3a46');
  }),
  h: () => hd('bench', 26, 14, (x, P) => {
    const w = '#6a4a30';
    for (let i = 0; i < 2; i++) { P(2, 3 + i * 5, 48, 4, w); P(2, 3 + i * 5, 48, 1, shade(w, 0.28)); P(2, 6 + i * 5, 48, 1, shade(w, -0.35)); for (let k = 0; k < 6; k++) P(6 + k * 8, 4 + i * 5, 3, 1, shade(w, -0.15)); }
    P(2, 13, 48, 5, shade(w, 0.08)); P(2, 13, 48, 1, shade(w, 0.35)); P(2, 17, 48, 1, shade(w, -0.4));
    for (const lx of [5, 43]) { P(lx, 2, 4, 26, '#141418'); P(lx, 2, 1, 26, '#3a3a44'); P(lx - 1, 26, 6, 2, '#0c0c10'); }
  }),
  j: (v, th) => hd('bush' + th + (v % 3), 16, 16, (x, P) => {
    const r = rng(v * 7 + 3); const g = th === 'casamento' ? '#448050' : '#2e5636';
    circ(x, 16, 26, 13, 'rgba(0,0,0,.3)');
    canopy(x, P, 16, 17, 13, g, r, th === 'casamento' ? ['#ffffff', '#ffd2e2'] : (v % 3 === 0 ? ['#b06ad8', '#d88af0', '#8a4ac0'] : v % 3 === 1 ? ['#e86a9a', '#ff9cc2'] : null));
  }),
  f: (v, th) => hd('flowers' + (v % 3) + th, 16, 12, (x, P) => {
    const r = rng(v + 3); const g = '#1e3a26';
    circ(x, 16, 15, 13, '#14281a'); circ(x, 16, 14, 12, g);
    for (let i = 0; i < 40; i++) P(4 + Math.floor(r() * 24), 4 + Math.floor(r() * 18), 1, 2, r() < 0.5 ? '#2e5a36' : '#163020');
    const cols = th === 'casamento' ? ['#ffd2e2', '#ffffff', '#ffb0c8'] : ['#e86a9a', '#c04a7a', '#f2d06b', '#9a7aff', '#ffffff'];
    for (let i = 0; i < 14; i++) { const px = 5 + Math.floor(r() * 22), py = 4 + Math.floor(r() * 15); const c = cols[Math.floor(r() * cols.length)]; P(px - 1, py, 3, 1, c); P(px, py - 1, 1, 3, c); P(px, py, 1, 1, '#ffe27a'); }
  }),
  k: () => hd('candles', 16, 12, (x, P) => {
    const can = (cx, top, h) => { P(cx, top, 5, h, '#efe6d8'); P(cx, top, 1, h, '#fff8ee'); P(cx + 4, top, 1, h, '#c8bcae'); P(cx - 1, top + 2, 2, 3, '#f6efe4'); P(cx + 2, top - 3, 1, 3, '#2a2018'); P(cx + 1, top - 7, 3, 4, '#ffb347'); P(cx + 2, top - 6, 1, 2, '#fff2c0'); };
    can(3, 11, 13); can(13, 6, 18); can(23, 12, 12);
    for (let i = 0; i < 8; i++) { P(1 + i * 4, 22, 3, 2, i % 2 ? '#e86a9a' : '#ff9cc2'); P(2 + i * 4, 22, 1, 1, '#ffd2e2'); }
  }),
  c: (v) => hd('crate' + (v % 2), 16, 18, (x, P) => {
    const w = v % 2 ? '#7a5634' : '#694a2c'; P(0, 4, 32, 32, '#140d08'); P(1, 5, 30, 30, w);
    for (let i = 0; i < 5; i++) { P(1, 6 + i * 6, 30, 1, shade(w, 0.18)); P(1, 10 + i * 6, 30, 1, shade(w, -0.3)); }
    P(1, 5, 30, 2, shade(w, 0.35)); P(3, 7, 3, 27, shade(w, -0.25)); P(26, 7, 3, 27, shade(w, -0.25)); x.strokeStyle = shade(w, -0.3); x.lineWidth = 2; x.beginPath(); x.moveTo(6, 32); x.lineTo(26, 8); x.stroke();
    for (const [a, b] of [[4, 8], [27, 8], [4, 31], [27, 31]]) P(a, b, 1, 1, '#c8c0b0');
  }),
  b: (v) => hd('barrel' + (v % 3), 12, 16, (x, P) => {
    const c = ['#3e5266', '#6a3028', '#2e5240'][v % 3]; P(3, 2, 18, 30, '#0b0a0e'); P(1, 6, 22, 22, '#0b0a0e');
    P(4, 3, 16, 28, c); P(2, 7, 20, 20, c); P(5, 3, 3, 28, shade(c, 0.25)); P(16, 4, 3, 26, shade(c, -0.3)); P(4, 3, 16, 3, shade(c, 0.4));
    for (const y of [9, 22]) { P(2, y, 20, 2, '#2a2a30'); P(2, y, 20, 1, '#5a5a66'); }
  }),
};
for (const k in HD_PROPS) if (PROPS[k]) PROPS[k].sprite = HD_PROPS[k];
// everything else: smooth 2x of the classic sprite
for (const k in PROPS) if (!HD_PROPS[k] && PROPS[k].sprite) { const f = PROPS[k].sprite; PROPS[k].sprite = (v, th) => { const c = f(v, th); return c.width > 1 ? scale2x(c) : c; }; }

// Gazebo is split in 2 layers: floor (under entities) and roof (over entities, semi-transparent)
export function gazeboFloor(th) { return hd('gzf' + th, 88, 56, (x, P) => {
  const wed = th === 'casamento'; const w = wed ? '#ece2ea' : '#6e4e36';
  P(4, 8, 168, 100, '#100a08'); P(8, 4, 160, 98, w);
  for (let i = 0; i < 12; i++) { const y = 6 + i * 8; P(8, y, 160, 1, shade(w, 0.18)); P(8, y + 7, 160, 1, shade(w, -0.3)); for (let k = 0; k < 4; k++) P(8 + ((i * 37 + k * 53) % 150), y + 2, 1, 4, shade(w, -0.2)); }
  P(8, 4, 160, 2, shade(w, 0.35)); P(8, 100, 160, 4, shade(w, -0.45));
  // front steps
  P(64, 102, 48, 6, shade(w, -0.1)); P(64, 102, 48, 1, shade(w, 0.25)); P(60, 106, 56, 6, shade(w, -0.25)); P(60, 106, 56, 1, shade(w, 0.1));
}); }
export function gazeboRoof(th) { return hd('gzr' + th, 96, 70, (x, P) => {
  const wed = th === 'casamento'; const wood = wed ? '#f2eaf2' : '#7a5638'; const roof = wed ? '#e8c8d8' : '#5a3a2c';
  // pillars (carved)
  for (const px of [12, 172]) { P(px - 1, 52, 10, 88, '#120c08'); P(px, 52, 8, 88, wood); P(px + 1, 52, 2, 88, shade(wood, 0.25)); P(px + 6, 52, 2, 88, shade(wood, -0.35)); P(px - 2, 52, 12, 4, shade(wood, -0.2)); P(px - 2, 134, 12, 6, shade(wood, -0.25)); }
  // roof with shingles
  x.fillStyle = '#0d0907'; x.beginPath(); x.moveTo(96, -2); x.lineTo(194, 50); x.lineTo(-2, 50); x.closePath(); x.fill();
  x.save(); x.beginPath(); x.moveTo(96, 2); x.lineTo(188, 48); x.lineTo(4, 48); x.closePath(); x.clip();
  P(0, 0, 192, 50, roof);
  for (let row = 0; row < 8; row++) { const y = 6 + row * 6; for (let i = 0; i < 26; i++) { const sx = i * 8 + (row % 2) * 4; P(sx, y, 7, 5, shade(roof, ((i * 7 + row * 3) % 5 - 2) * 0.04)); P(sx, y + 5, 8, 1, shade(roof, -0.4)); P(sx, y, 7, 1, shade(roof, 0.18)); } }
  x.fillStyle = 'rgba(255,220,170,.10)'; x.beginPath(); x.moveTo(96, 2); x.lineTo(96, 48); x.lineTo(4, 48); x.closePath(); x.fill();
  x.restore();
  P(0, 44, 192, 10, shade(wood, -0.3)); P(0, 44, 192, 2, shade(wood, 0.25)); P(0, 53, 192, 1, '#0d0907'); for (let i = 0; i < 24; i++) P(4 + i * 8, 47, 2, 4, shade(wood, -0.5));
  P(92, -4, 8, 8, '#ffcf6a'); P(93, -3, 3, 3, '#fff6d8');
  // bunting + fairy lights
  const flags = wed ? ['#ffffff', '#ffd2e2', '#f4a6c4'] : ['#e8d6c8', '#e86a9a', '#c8b48a', '#f2d06b', '#b9a2ff'];
  for (let i = 0; i < 15; i++) { const fx = 14 + i * 11, fy = 56 + Math.round(Math.sin((i / 14) * Math.PI) * 6); x.fillStyle = flags[i % flags.length]; x.beginPath(); x.moveTo(fx, fy); x.lineTo(fx + 8, fy); x.lineTo(fx + 4, fy + 8); x.closePath(); x.fill(); P(fx, fy, 8, 1, 'rgba(0,0,0,.3)'); }
  x.strokeStyle = '#2a1e16'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= 30; i++) { const t = i / 30; const px = 12 + t * 168, py = 56 + Math.sin(t * Math.PI) * 6; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
  for (let i = 0; i < 30; i++) { const t = i / 29; P(Math.round(14 + t * 164), Math.round(66 + Math.sin(t * Math.PI) * 4), 2, 2, i % 2 ? '#ffd59a' : '#fff2c0'); }
  // hanging lantern
  P(95, 54, 1, 10, '#2a2a30'); P(91, 64, 10, 10, '#15151b'); P(92, 65, 8, 8, '#ffcf7a'); P(93, 66, 3, 3, '#fff6d8');
}); }

export function propVariant(tx, ty) { return hashStr(tx + ',' + ty) % 97; }
