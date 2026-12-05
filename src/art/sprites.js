// CHARACTER SPRITES — atlas built by tools/build_sprites.py from the hand-made sheets.
// Frames are HD (2 atlas px = 1 game px), drawn by their foot anchor, flipped for facing left.
import META from '../data/chars.js';
import { game } from '../core/game.js';
import { makeCanvas } from '../core/util.js';

let atlas = null;
const HD = META.hd || 2;
const tintCache = new Map();
const portCache = new Map();

export function loadSprites() {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => { atlas = img; res(); };
    img.onerror = () => { console.error('chars.png missing'); res(); };
    img.src = 'assets/img/chars.png';
  });
}

export const hasChar = (id) => !!META.chars[id];
export function anims(id) { return META.chars[id] || {}; }
export function frames(id, anim) {
  const c = META.chars[id]; if (!c) return null;
  return c[anim] || c.front || c[Object.keys(c)[0]];
}
export const frameCount = (id, anim) => (frames(id, anim) || []).length;
export function frameSize(id, anim = 'front') { const f = frames(id, anim)?.[0]; return f ? { w: f[2] / HD, h: f[3] / HD } : { w: 24, h: 50 }; }

// White (or coloured) silhouette of a frame, used for hit flashes and ghosts.
function tinted(f, col) {
  const k = f.join(',') + col; let c = tintCache.get(k); if (c) return c;
  const [cv, x] = makeCanvas(f[2], f[3]);
  x.drawImage(atlas, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]);
  x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, f[2], f[3]);
  tintCache.set(k, cv); return cv;
}

/**
 * Draw a character frame with its feet at screen (x, y).
 * opt: { facing: 1|-1, alpha, flash (0..1 white), tint: '#rrggbb' + tintA, rot (radians, around feet), sx, sy (scale) }
 */
export function drawChar(ctx, id, anim, n, x, y, opt = {}) {
  if (!atlas) return;
  const fr = frames(id, anim); if (!fr || !fr.length) return;
  const f = fr[((n % fr.length) + fr.length) % fr.length];
  const [fx, fy, fw, fh, ax, ay] = f;
  const facing = opt.facing || 1, sx = (opt.sx || 1) / HD, sy = (opt.sy || 1) / HD;
  ctx.save();
  ctx.translate(Math.round(x * game.rs) / game.rs, Math.round(y * game.rs) / game.rs);
  if (opt.rot) ctx.rotate(opt.rot);
  ctx.scale(facing * sx, sy);
  ctx.globalAlpha = opt.alpha ?? 1;
  ctx.drawImage(atlas, fx, fy, fw, fh, -ax, -ay, fw, fh);
  if (opt.tint && opt.tintA) { ctx.globalAlpha = (opt.alpha ?? 1) * opt.tintA; ctx.drawImage(tinted(f, opt.tint), -ax, -ay); }
  if (opt.flash) { ctx.globalAlpha = (opt.alpha ?? 1) * opt.flash; ctx.drawImage(tinted(f, '#ffffff'), -ax, -ay); }
  ctx.restore();
}

// Pixel portrait (head & shoulders) as a data URL, upscaled with hard edges for the dialogue box.
export function portraitURL(id) {
  if (portCache.has(id)) return portCache.get(id);
  const p = META.chars._portraits?.[id]; if (!p || !atlas) return null;
  const k = 3; const [cv, x] = makeCanvas(p[2] * k, p[3] * k); x.imageSmoothingEnabled = false;
  x.drawImage(atlas, p[0], p[1], p[2], p[3], 0, 0, p[2] * k, p[3] * k);
  const url = cv.toDataURL('image/png'); portCache.set(id, url); return url;
}
