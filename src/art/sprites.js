// Procedural pixel-art character renderer (chibi, 4 directions, multiple poses) with sprite cache.
// Every frame is drawn once into a tiny canvas (spritesheet-in-memory) and reused.
import { makeCanvas, shade } from '../core/util.js';

export const SW = 22, SH = 30; // sprite cell size
const CX = 11; // center x
const OUT = '#08070c';
const cache = new Map();

// dir: 0 down, 1 left, 2 right, 3 up
export function getSprite(st, dir, pose = 'idle', frame = 0) {
  const k = st.key + '|' + dir + '|' + pose + '|' + frame;
  let c = cache.get(k);
  if (!c) { c = render(st, dir, pose, frame); cache.set(k, c); }
  return c;
}
export function clearSpriteCache() { cache.clear(); }

function render(st, dir, pose, frame) {
  const [c, x] = makeCanvas(SW, SH);
  if (pose === 'dead') {
    const base = render(st, 1, 'hurt', 0);
    x.save(); x.translate(SW / 2, SH - 6); x.rotate(-Math.PI / 2); x.drawImage(base, -SW / 2 - 4, -SH / 2 - 2); x.restore();
    return c;
  }
  const mirror = dir === 2; const d = dir === 2 ? 1 : dir;
  const P = (px, py, w, h, col) => { if (!col) return; x.fillStyle = col; x.fillRect(px, py, w, h); };
  drawBody(P, st, d, pose, frame);
  outline(x);
  if (mirror) { const [m, mx] = makeCanvas(SW, SH); mx.translate(SW, 0); mx.scale(-1, 1); mx.drawImage(c, 0, 0); return m; }
  return c;
}

function outline(x) {
  const img = x.getImageData(0, 0, SW, SH); const d = img.data; const o = new Uint8ClampedArray(d);
  const a = (i, j) => (i < 0 || j < 0 || i >= SW || j >= SH ? 0 : d[(j * SW + i) * 4 + 3]);
  for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
    if (a(i, j) > 0) continue;
    if (a(i - 1, j) || a(i + 1, j) || a(i, j - 1) || a(i, j + 1)) { const p = (j * SW + i) * 4; o[p] = 8; o[p + 1] = 7; o[p + 2] = 12; o[p + 3] = 235; }
  }
  img.data.set(o); x.putImageData(img, 0, 0);
}

function drawBody(P, st, d, pose, f) {
  const big = st.big ? 2 : 0; // extra half-width for heavies
  const skin = st.skin, skinD = shade(skin, -0.18), skinL = shade(skin, 0.12);
  const walk = pose === 'walk' || pose === 'run';
  const bob = walk && (f === 1 || f === 3) ? -1 : 0;
  const crouch = pose === 'dodge' ? 5 : pose === 'kneel' ? 3 : 0;
  const y0 = 2 + bob + crouch; // head top
  const headY = y0, eyeY = y0 + 8;
  const torsoY = y0 + 12, legY = torsoY + 7, footY = 27;
  const tw = 4 + big; // torso half width
  const top = st.top, topD = shade(top, -0.25), topL = shade(top, 0.14);
  const pants = st.pants, pantsD = shade(pants, -0.25);

  // ---------- legs ----------
  const legsVisible = !['dress', 'gown'].includes(st.pantsStyle) && pose !== 'dodge';
  if (pose === 'kneel') {
    P(CX - 3, legY, 3, 2, pants); P(CX - 4, legY + 2, 4, 2, pantsD); P(CX - 4, footY - 1, 3, 1, st.shoes);
    P(CX + 0, legY, 3, 5, pants); P(CX + 0, footY - 1, 3, 2, st.shoes);
  } else if (legsVisible) {
    let lOff = 0, rOff = 0, lx = 0, rx = 0;
    if (walk) { if (d === 0 || d === 3) { lOff = f === 1 ? -1 : 0; rOff = f === 3 ? -1 : 0; } else { lx = f === 1 ? -2 : f === 3 ? 2 : 0; rx = -lx; } }
    const legH = footY - legY - 1;
    if (d === 1) { // side
      P(CX - 2 + lx, legY, 3, legH + lOff, pantsD); P(CX - 2 + lx, footY - 1 + lOff, 4, 2, shade(st.shoes, -0.2));
      P(CX - 1 + rx, legY, 3, legH + rOff, pants); P(CX - 2 + rx, footY - 1 + rOff, 4, 2, st.shoes);
    } else {
      P(CX - 3 - (big ? 1 : 0), legY, 3, legH + lOff, pants); P(CX - 3 - (big ? 1 : 0), legY, 1, legH + lOff, pantsD);
      P(CX + (big ? 1 : 0), legY, 3, legH + rOff, pants); P(CX + 2 + (big ? 1 : 0), legY, 1, legH + rOff, pantsD);
      if (st.pantsStyle === 'ripped') { P(CX - 2, legY + 3 + lOff, 1, 1, skin); P(CX + 1, legY + 2 + rOff, 2, 1, skin); }
      if (st.pantsStyle === 'skirt') { P(CX - 3, legY + 2, 3, legH - 2, skin); P(CX, legY + 2, 3, legH - 2, skin); }
      P(CX - 4 - (big ? 1 : 0), footY - 1 + lOff, 4, 2, st.shoes); P(CX + (big ? 1 : 0), footY - 1 + rOff, 4, 2, st.shoes);
      if (d === 0) { P(CX - 4 - (big ? 1 : 0), footY + lOff, 4, 1, shade(st.shoes, -0.3)); P(CX + (big ? 1 : 0), footY + rOff, 4, 1, shade(st.shoes, -0.3)); }
    }
  }

  // ---------- torso ----------
  const sideW = d === 1 ? 3 + Math.floor(big / 2) : tw;
  const tx = CX - sideW, tW = sideW * 2;
  const torsoH = pose === 'dodge' ? 5 : 7;
  P(tx, torsoY, tW, torsoH, top);
  P(tx, torsoY + torsoH - 1, tW, 1, topD); P(tx + tW - 1, torsoY, 1, torsoH, topD); P(tx, torsoY, 1, torsoH - 1, topL);
  if (st.topStyle === 'crop') { P(tx + 1, torsoY + 5, tW - 2, 1, skin); P(tx, torsoY + 6, tW, 1, pants); }
  if (st.topStyle === 'hoodie' && d === 0) { P(CX - 3, torsoY, 6, 1, topD); P(CX - 2, torsoY + 1, 1, 3, st.accent); P(CX + 1, torsoY + 1, 1, 3, st.accent); P(tx + 1, torsoY + 4, tW - 2, 1, topD); }
  if (st.topStyle === 'hoodie' && d === 3) { P(CX - 3, torsoY, 6, 2, topL); }
  if ((st.topStyle === 'suit' || st.topStyle === 'tux') && d === 0) { P(CX - 1, torsoY, 2, 4, '#ece8f0'); P(CX - 1, torsoY + 1, 2, 3, st.accent); P(CX - 2, torsoY, 1, 3, topL); P(CX + 1, torsoY, 1, 3, topL); if (st.topStyle === 'tux') P(tx + 1, torsoY + 1, 1, 1, '#ff8fb8'); }
  if (st.topStyle === 'jacket' && d === 0) { P(CX - 1, torsoY, 2, torsoH - 1, st.accent); }
  if (st.topStyle === 'vest') { P(tx + 1, torsoY + 1, tW - 2, 4, st.accent); P(tx + 2, torsoY + 2, 1, 1, shade(st.accent, -0.3)); P(tx + tW - 3, torsoY + 2, 1, 1, shade(st.accent, -0.3)); }
  if (st.topStyle === 'coat') { P(tx - (d === 1 ? 0 : 1), torsoY + 2, tW + (d === 1 ? 0 : 2), 10 - crouch, top); P(tx, torsoY + 4, tW, 1, st.accent); if (d === 0) P(CX, torsoY + 5, 1, 6, topD); }
  if (st.topStyle === 'dress' || st.pantsStyle === 'gown') {
    // A-line skirt
    for (let i = 0; i < 9 - crouch; i++) { const w = tW + 2 + Math.floor(i * 0.8) * 2; P(CX - w / 2, legY - 1 + i, w, 1, i % 3 === 2 ? shade(st.pants, -0.08) : st.pants); }
    P(CX - 4, footY, 3, 1, st.shoes); P(CX + 1, footY, 3, 1, st.shoes);
  }
  if (st.belt) P(tx, torsoY + torsoH - 1, tW, 1, st.belt);

  // ---------- arms ----------
  const armCol = st.topStyle === 'tank' ? skin : top, armD = st.topStyle === 'tank' ? skinD : topD;
  const ax1 = tx - 2, ax2 = tx + tW; const ay = torsoY + 1;
  const swing = walk ? (f === 1 ? 1 : f === 3 ? -1 : 0) : 0;
  const drawArm = (axx, yo, len, hand = true) => { P(axx, ay + yo, 2, len, armCol); P(axx + 1, ay + yo, 1, len, armD); if (hand) P(axx, ay + yo + len, 2, 1, skin); };
  if (pose === 'block') {
    if (d === 3) { drawArm(ax1, 0, 4); drawArm(ax2, 0, 4); }
    else { P(tx - 1, torsoY + 1, tW + 2, 2, armCol); P(tx - 1, torsoY + 3, tW + 2, 1, armD); P(CX - 1, torsoY + 1, 2, 1, skin); }
  } else if (pose === 'attack' || pose === 'heavy') {
    const wind = pose === 'heavy' && f === 0;
    if (d === 0) { drawArm(ax1, 0, 5); if (wind) { P(ax2, ay - 4, 2, 5, armCol); P(ax2, ay - 5, 2, 1, skin); } else { P(ax2 - 1, ay + 2, 2, 7, armCol); P(ax2 - 1, ay + 9, 3, 2, skin); } }
    else if (d === 3) { drawArm(ax1, 0, 5); P(ax2, ay - 5, 2, 6, armCol); P(ax2, ay - 6, 2, 1, skin); }
    else { // side: punch forward (left)
      if (wind) { P(CX + 2, ay, 3, 2, armCol); P(CX + 5, ay, 1, 2, skin); }
      else { P(tx - 5, ay + 1, 6, 2, armCol); P(tx - 7, ay, 2, 3, skin); }
      P(CX + 1, ay + 1, 2, 4, armD);
    }
  } else if (pose === 'victory') {
    drawArm(ax1, 0, 5); P(ax2, ay - 7, 2, 7, armCol); P(ax2, ay - 9, 2, 2, skin);
  } else if (pose === 'kneel') {
    if (d === 1) { P(tx - 4, ay + 2, 5, 2, armCol); P(tx - 7, ay + 1, 3, 3, st.ringBox || '#7b1630'); P(tx - 6, ay, 1, 1, '#ffffff'); }
    else { drawArm(ax1, 0, 5); P(ax2 - 2, ay + 3, 3, 2, armCol); P(CX - 1, ay + 4, 3, 3, '#7b1630'); P(CX, ay + 3, 1, 1, '#fff'); }
  } else if (pose === 'hurt') {
    if (d === 1) { P(CX + 1, ay - 1, 2, 5, armD); } else { drawArm(ax1, -1, 4); drawArm(ax2, -1, 4); }
  } else if (pose !== 'dodge') {
    if (d === 1) { P(CX - 1 + swing, ay, 2, 5, armD); P(CX - 1 + swing, ay + 5, 2, 1, skin); }
    else { drawArm(ax1, swing, 5); drawArm(ax2, -swing, 5); }
  }

  // ---------- head ----------
  drawHead(P, st, d, headY, eyeY, pose, f);
}

function drawHead(P, st, d, hy, ey, pose, f) {
  const skin = st.skin, skinD = shade(skin, -0.18), hair = st.hair, hairD = shade(hair, -0.3), hairL = shade(hair, 0.18);
  const hx = CX - 6; // head left, width 12
  // neck
  P(CX - 1, hy + 11, 3, 2, skinD);
  // back hair layer (long styles behind face)
  if (st.hairStyle === 'long' || st.hairStyle === 'ponytail' || st.hairStyle === 'curly') {
    const len = st.hairStyle === 'ponytail' ? 6 : st.hairStyle === 'curly' ? 12 : 18;
    if (d === 0) { P(hx - 1, hy + 4, 14, len - 2, hairD); }
    if (d === 1) { P(CX - 1, hy + 4, 8, len, hair); P(CX + 5, hy + 4, 2, len - 2, hairD); if (st.hairTip) P(CX - 1, hy + len, 8, 3, st.hairTip); }
  }
  if (d === 3) {
    // back of head: all hair
    const backLen = st.hairStyle === 'long' ? 19 : st.hairStyle === 'curly' ? 13 : st.hairStyle === 'ponytail' ? 15 : 0;
    if (st.hairStyle === 'hood') { P(hx - 1, hy - 1, 14, 14, st.hood); P(hx, hy, 12, 2, shade(st.hood, 0.15)); P(hx + 2, hy + 10, 8, 3, shade(st.hood, -0.2)); return; }
    if (st.hairStyle === 'bald') { P(hx, hy + 1, 12, 11, skin); P(hx + 9, hy + 2, 2, 9, skinD); return; }
    P(hx, hy, 12, 12, hair); P(hx + 1, hy - 1, 10, 1, hair); P(hx + 2, hy + 1, 4, 1, hairL); P(hx + 10, hy + 2, 2, 9, hairD);
    if (backLen) { P(hx - 1, hy + 6, 14, backLen - 6, hair); P(hx + 4, hy + 6, 1, backLen - 7, hairL); P(hx + 9, hy + 6, 1, backLen - 7, hairD); if (st.hairTip) P(hx - 1, hy + backLen - 3, 14, 3, st.hairTip); }
    if (st.hairStyle === 'ponytail') { P(CX - 1, hy + 4, 3, 11, hair); }
    if (st.hairStyle === 'bun') { P(CX - 2, hy - 3, 5, 4, hair); }
    if (st.hairStyle === 'messy' || st.hairStyle === 'white') spikes(P, hair, hairL, hy, st.hairStyle === 'white');
    if (st.clip) P(hx + 2, hy + 4, 2, 1, '#d6dbe6');
    return;
  }
  // face block
  if (d === 0) {
    P(hx + 1, hy + 2, 10, 10, skin); P(hx, hy + 4, 12, 6, skin); P(hx + 2, hy + 11, 8, 1, skinD); P(hx + 10, hy + 4, 2, 6, skinD);
    // ears
    P(hx - 1, ey, 1, 2, skinD); P(hx + 12, ey, 1, 2, skinD);
  } else {
    P(hx + 1, hy + 2, 10, 10, skin); P(hx, hy + 4, 3, 6, skin); P(hx + 2, hy + 11, 7, 1, skinD); P(hx + 6, ey, 2, 2, skinD); // ear
  }
  // face features
  const closed = pose === 'hurt' || st.eyesClosed;
  const happy = st.smile;
  if (d === 0) {
    const e1 = CX - 4, e2 = CX + 2;
    if (closed || happy === 'closed') { P(e1, ey + 1, 2, 1, st.eyes); P(e2, ey + 1, 2, 1, st.eyes); }
    else {
      P(e1, ey, 2, 2, st.eyes); P(e2, ey, 2, 2, st.eyes); P(e1, ey, 1, 1, '#f3eef6'); P(e2 + 1, ey, 1, 1, '#f3eef6');
      if (st.glow) { P(e1, ey, 2, 1, st.glow); P(e2, ey, 2, 1, st.glow); }
    }
    if (st.brows) { P(e1 - 1, ey - 2, 3, 1, st.brows); P(e2, ey - 2, 3, 1, st.brows); }
    if (st.lashes) { P(e1 - 1, ey - 1, 1, 1, st.eyes); P(e2 + 2, ey - 1, 1, 1, st.eyes); }
    if (st.blush) { P(e1 - 1, ey + 2, 2, 1, st.blush); P(e2 + 1, ey + 2, 2, 1, st.blush); }
    if (st.beard) { P(hx + 1, ey + 3, 10, 2, st.beard); P(hx + 3, ey + 5, 6, 1, st.beard); }
    if (happy) { P(CX - 1, ey + 3, 3, 1, shade(skin, -0.45)); P(CX - 2, ey + 2, 1, 1, shade(skin, -0.35)); P(CX + 2, ey + 2, 1, 1, shade(skin, -0.35)); }
    else if (!st.mask) P(CX - 1, ey + 3, 2, 1, shade(skin, -0.32));
    if (st.mask) { P(hx + 1, ey + 2, 10, 4, st.mask); P(hx + 1, ey + 2, 10, 1, shade(st.mask, 0.2)); }
    if (st.glasses) { P(e1 - 1, ey - 1, 4, 3, st.glasses); P(e2 - 1, ey - 1, 4, 3, st.glasses); P(e1, ey, 2, 1, '#9fd3ff'); P(e2, ey, 2, 1, '#9fd3ff'); P(CX - 1, ey, 2, 1, st.glasses); }
    if (st.earring) P(hx - 1, ey + 2, 1, 1, '#dfe3ec');
    if (st.hoops) { P(hx - 2, ey + 2, 1, 3, '#dfe3ec'); P(hx + 13, ey + 2, 1, 3, '#dfe3ec'); }
  } else {
    const e = hx + 1;
    if (closed || happy === 'closed') P(e, ey + 1, 2, 1, st.eyes); else { P(e, ey, 2, 2, st.eyes); P(e + 1, ey, 1, 1, '#f3eef6'); if (st.glow) P(e, ey, 2, 1, st.glow); }
    if (st.brows) P(e - 1, ey - 2, 3, 1, st.brows);
    if (st.blush) P(e, ey + 2, 2, 1, st.blush);
    if (st.beard) { P(hx, ey + 3, 7, 2, st.beard); }
    if (st.mask) { P(hx, ey + 2, 7, 4, st.mask); }
    if (st.glasses) { P(e - 1, ey - 1, 4, 3, st.glasses); P(e, ey, 2, 1, '#9fd3ff'); }
    if (st.hoops) P(hx + 7, ey + 2, 1, 3, '#dfe3ec');
    if (st.earring) P(hx + 7, ey + 2, 1, 1, '#dfe3ec');
  }
  // hair (front/side)
  const hs = st.hairStyle;
  if (hs === 'hood') {
    const H = st.hood, HL = shade(H, 0.15), HD = shade(H, -0.25);
    if (d === 0) { P(hx - 1, hy - 1, 14, 5, H); P(hx - 1, hy + 4, 3, 9, H); P(hx + 10, hy + 4, 3, 9, H); P(hx + 1, hy - 1, 10, 1, HL); P(hx + 2, hy + 3, 8, 1, HD); P(hx - 1, hy + 11, 14, 2, HD); }
    else { P(hx + 2, hy - 1, 11, 13, H); P(hx, hy - 1, 3, 5, H); P(hx + 3, hy - 1, 8, 1, HL); P(hx + 2, hy + 3, 2, 8, HD); }
    return;
  }
  if (hs === 'bald') { if (d === 0) { P(hx + 1, hy + 1, 10, 2, skin); P(hx + 2, hy + 1, 3, 1, shade(skin, 0.2)); } else P(hx + 1, hy + 1, 10, 2, skin); return; }
  if (hs === 'cap') {
    const C = st.capColor || '#2b2b36';
    if (d === 0) { P(hx, hy, 12, 4, C); P(hx - 1, hy + 4, 14, 1, shade(C, -0.3)); P(hx, hy + 4, 1, 4, hair); P(hx + 11, hy + 4, 1, 4, hair); P(CX - 1, hy + 1, 2, 2, shade(C, 0.25)); }
    else { P(hx + 1, hy, 11, 4, C); P(hx - 3, hy + 4, 7, 1, shade(C, -0.3)); P(hx + 7, hy + 4, 5, 5, hair); }
    return;
  }
  if (d === 0) {
    P(hx, hy, 12, 4, hair); P(hx + 1, hy - 1, 10, 1, hair); P(hx + 2, hy, 5, 1, hairL); P(hx + 9, hy + 1, 2, 2, hairD);
    if (hs === 'messy' || hs === 'white') {
      P(hx - 1, hy + 2, 2, 7, hair); P(hx + 11, hy + 2, 2, 7, hair);
      P(hx + 1, hy + 4, 10, 2, hair);
      for (const s of [1, 3, 4, 6, 8, 9]) P(hx + s, hy + 6, 1, 1, hair);
      P(hx + 2, hy + 6, 1, 2, hair); P(hx + 7, hy + 6, 1, 2, hair); P(hx + 4, hy + 4, 2, 1, hairL);
      P(hx - 2, hy + 1, 1, 2, hair); P(hx + 13, hy + 2, 1, 2, hair);
      spikes(P, hair, hairL, hy, hs === 'white');
    } else if (hs === 'long') {
      P(hx + 1, hy + 4, 10, 2, hair); P(hx + 1, hy + 6, 10, 1, hairD); // straight bangs
      P(hx + 3, hy + 4, 1, 2, hairL); P(hx + 7, hy + 4, 1, 2, hairL);
      P(hx - 2, hy + 3, 3, 17, hair); P(hx + 11, hy + 3, 3, 17, hair); P(hx - 1, hy + 5, 1, 13, hairL); P(hx + 12, hy + 5, 1, 13, hairD);
      if (st.hairTip) { P(hx - 2, hy + 16, 3, 4, st.hairTip); P(hx + 11, hy + 16, 3, 4, st.hairTip); P(hx - 2, hy + 15, 1, 1, st.hairTip); }
    } else if (hs === 'ponytail' || hs === 'bun') {
      P(hx, hy + 4, 3, 2, hair); P(hx + 9, hy + 4, 3, 2, hair); P(hx + 2, hy + 4, 5, 1, hair); P(hx - 1, hy + 2, 2, 5, hair); P(hx + 11, hy + 2, 2, 5, hair);
      if (hs === 'bun') P(CX - 2, hy - 3, 5, 3, hair);
    } else if (hs === 'curly') {
      P(hx - 2, hy - 1, 16, 5, hair); P(hx - 3, hy + 2, 3, 11, hair); P(hx + 12, hy + 2, 3, 11, hair); P(hx + 1, hy + 4, 10, 1, hair);
      for (let i = 0; i < 7; i++) P(hx - 2 + i * 2, hy - 2, 1, 1, hair); P(hx + 2, hy, 2, 1, hairL); P(hx + 8, hy + 1, 2, 1, hairL);
    } else if (hs === 'slick') {
      P(hx, hy + 1, 12, 3, hair); P(hx + 1, hy, 9, 1, hairL); P(hx - 1, hy + 2, 2, 5, hair); P(hx + 11, hy + 2, 2, 5, hair); P(hx + 3, hy + 1, 6, 1, hairL);
    } else { // short
      P(hx, hy + 4, 12, 1, hair); P(hx - 1, hy + 2, 2, 5, hair); P(hx + 11, hy + 2, 2, 5, hair); for (const s of [2, 5, 8]) P(hx + s, hy + 5, 1, 1, hair);
    }
    if (st.clip) { P(hx + 9, hy + 2, 2, 1, '#e6ebf5'); P(hx + 10, hy + 3, 1, 1, '#9aa3b8'); }
  } else { // side, facing left
    P(hx + 1, hy, 12, 4, hair); P(hx + 2, hy - 1, 10, 1, hair); P(hx + 3, hy, 5, 1, hairL); P(hx + 6, hy + 2, 7, 6, hair); P(hx + 9, hy + 4, 3, 5, hairD);
    if (hs === 'messy' || hs === 'white') { P(hx, hy + 3, 3, 4, hair); P(hx - 1, hy + 4, 1, 2, hair); P(hx + 12, hy + 1, 2, 3, hair); P(hx + 8, hy + 8, 3, 2, hair); spikes(P, hair, hairL, hy, hs === 'white', true); }
    else if (hs === 'long') { P(hx, hy + 3, 4, 4, hair); P(hx + 6, hy + 3, 7, 17, hair); P(hx + 7, hy + 5, 1, 13, hairL); if (st.hairTip) P(hx + 6, hy + 16, 7, 4, st.hairTip); }
    else if (hs === 'ponytail') { P(hx, hy + 3, 3, 2, hair); P(hx + 12, hy + 3, 3, 10, hair); }
    else if (hs === 'bun') { P(hx, hy + 3, 3, 2, hair); P(hx + 10, hy - 2, 4, 4, hair); }
    else if (hs === 'curly') { P(hx, hy - 1, 14, 5, hair); P(hx + 6, hy + 3, 8, 10, hair); P(hx - 1, hy + 2, 2, 3, hair); }
    else if (hs === 'slick') { P(hx + 1, hy + 1, 12, 3, hair); P(hx + 4, hy + 1, 6, 1, hairL); }
    else { P(hx, hy + 3, 3, 2, hair); }
    if (st.clip) P(hx + 3, hy + 2, 2, 1, '#e6ebf5');
  }
}
function spikes(P, hair, hairL, hy, big, side = false) {
  const hx = CX - 6;
  const pts = side ? [[2, -2], [5, -3], [8, -2], [11, -1], [13, 0]] : [[0, -1], [2, -2], [5, -3], [8, -2], [10, -2], [12, -1]];
  for (const [sx, sy] of pts) { P(hx + sx, hy + sy, 2, -sy + 1, hair); if (big) P(hx + sx, hy + sy - 1, 1, 1, hair); }
  P(hx + 5, hy - 2, 1, 1, hairL);
}

// ---------- portraits for NPCs without painted art ----------
const portraitCache = new Map();
export function getPortrait(st, mood = '') {
  const k = st.key + mood; if (portraitCache.has(k)) return portraitCache.get(k);
  const s = mood === 'happy' ? { ...st, smile: true, key: st.key + 'h' } : st;
  const spr = getSprite(s, 0, 'idle', 0);
  const [c, x] = makeCanvas(96, 128);
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#2a2638'); g.addColorStop(1, '#121019'); x.fillStyle = g; x.fillRect(0, 0, 96, 128);
  x.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 128; i += 4) x.fillRect(0, i, 96, 1);
  x.imageSmoothingEnabled = false; x.drawImage(spr, 0, 0, SW, 22, -18, 4, SW * 6, 22 * 6);
  const url = c.toDataURL(); portraitCache.set(k, url); return url;
}
export function spriteToDataURL(st, scale = 4, dir = 0, pose = 'idle') {
  const spr = getSprite(st, dir, pose, 0); const [c, x] = makeCanvas(SW * scale, SH * scale); x.imageSmoothingEnabled = false; x.drawImage(spr, 0, 0, SW * scale, SH * scale); return c;
}
