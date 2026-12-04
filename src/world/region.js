// MAP SYSTEM (runtime) — loads one region at a time (others are unloaded), parses ASCII maps,
// handles collision, anchors (NPCs, clues, encounters, exits), y-sorted rendering.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { camera } from '../core/camera.js';
import { CHAR_TILE, TILE, SOLID, T, bakeLayer, THEMES } from '../art/tiles.js';
import { PROPS, propVariant, gazeboFloor, gazeboRoof } from '../art/props.js';
import { REGIONS } from '../data/regions.js';
import { fx } from './fx.js';
import { lighting, weather } from './lighting.js';
import { clamp } from '../core/util.js';
import { spawnAnchor } from './spawner.js';
import { blit } from '../art/hd.js';
import { q } from '../core/settings.js';
import { setRain } from '../core/audio.js';

export class Region {
  constructor(id) {
    const def = REGIONS[id]; if (!def) throw new Error('region ' + id);
    this.id = id; this.def = def; this.entities = []; this.props = []; this.lights = []; this.anchors = {}; this.anchorEnts = new Map();
    this.boxes = new Map(); this.gazebos = []; this.noSavePosition = false;
    const rows = def.map; this.h = rows.length; this.w = Math.max(...rows.map((r) => r.length));
    this.tiles = new Uint8Array(this.w * this.h);
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const ch = rows[j][i] ?? ' ';
      let code = CHAR_TILE[ch];
      if (code === undefined) {
        code = floorNear(rows, i, j);
        if (PROPS[ch]) this.addProp(ch, i, j);
        else if (/[A-Z0-9]/.test(ch)) { (this.anchors[ch] ||= []).push({ tx: i, ty: j, x: i * T + 8, y: j * T + 8 }); if (def.anchorFloor?.[ch]) code = CHAR_TILE[def.anchorFloor[ch]]; }
      }
      this.tiles[j * this.w + i] = code;
    }
    this.layer = bakeLayer(this);
  }
  rebake() { this.layer = bakeLayer(this); }
  addProp(ch, tx, ty, extra = {}) {
    const P = PROPS[ch]; const v = propVariant(tx, ty); const th = this.def.theme;
    if (P.gazebo) {
      const g = { x: tx * T + 8, y: ty * T + 8, floor: gazeboFloor(th), roof: gazeboRoof(th) }; this.gazebos.push(g);
      for (const [ox, oy] of [[-40, 22], [40, 22], [-40, -18], [40, -18]]) this.addBox(g.x + ox - 3, g.y + oy - 3, 6, 6);
      this.lights.push({ x: g.x, y: g.y - 30, r: P.light.r, col: P.light.col, a: P.light.a, flicker: P.light.flicker, tag: 'gazebo', prio: 2 });
      return g;
    }
    const spr = P.sprite(v, th); const bx = tx * T + 8, by = ty * T + 15;
    const p = { ch, x: bx, y: by, spr, w: P.w, h: P.h, v, P, ...extra, id: ch + tx + ',' + ty };
    if (P.solid) { p.box = [bx - P.solid[0] / 2, by - P.solid[1], P.solid[0], P.solid[1]]; this.addBox(...p.box, p); }
    if (P.pillars) for (const [ox, w] of P.pillars) this.addBox(bx - P.w / 2 + ox - 2, by - 6, w > 10 ? 4 : 4, 6);
    if (P.light) { const L = { x: bx + (P.light.ox || 0), y: by + P.light.oy, r: P.light.r, col: P.light.col, a: P.light.a, flicker: P.light.flicker, prop: p }; p.light = L; this.lights.push(L); }
    if (P.wall) p.sortBias = -40;
    this.props.push(p); return p;
  }
  addBox(x, y, w, h, prop = null) {
    const b = { x, y, w, h, prop, on: true };
    for (let j = Math.floor(y / T); j <= Math.floor((y + h) / T); j++) for (let i = Math.floor(x / T); i <= Math.floor((x + w) / T); i++) { const k = j * 4096 + i; if (!this.boxes.has(k)) this.boxes.set(k, []); this.boxes.get(k).push(b); }
    if (prop) prop.boxRef = b; return b;
  }
  removeProp(p) { if (p.boxRef) p.boxRef.on = false; if (p.light) this.lights.splice(this.lights.indexOf(p.light), 1); this.props.splice(this.props.indexOf(p), 1); }
  tileAt(tx, ty) { if (tx < 0 || ty < 0 || tx >= this.w || ty >= this.h) return TILE.VOID; return this.tiles[ty * this.w + tx]; }
  solidTile(tx, ty) { return SOLID.has(this.tileAt(tx, ty)); }
  solidAt(x, y) { if (this.solidTile(Math.floor(x / T), Math.floor(y / T))) return true; const bs = this.boxes.get(Math.floor(y / T) * 4096 + Math.floor(x / T)); if (bs) for (const b of bs) if (b.on && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true; return false; }
  walkable(x, y, r = 4) { return !this.solidAt(x - r, y) && !this.solidAt(x + r, y) && !this.solidAt(x, y - r) && !this.solidAt(x, y + r); }
  nearestWalkable(x, y) { if (this.walkable(x, y)) return { x, y }; for (let rr = 8; rr < 120; rr += 8) for (let a = 0; a < 16; a++) { const nx = x + Math.cos(a / 16 * Math.PI * 2) * rr, ny = y + Math.sin(a / 16 * Math.PI * 2) * rr; if (this.walkable(nx, ny)) return { x: nx, y: ny }; } return { x, y }; }
  los(ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay); const n = Math.ceil(d / 6); for (let i = 1; i < n; i++) { const t = i / n; const x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (this.solidTile(Math.floor(x / T), Math.floor(y / T))) return false; } return true; }

  moveCircle(e, dx, dy) {
    const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4) || 1; const sx = dx / steps, sy = dy / steps;
    for (let s = 0; s < steps; s++) { e.x += sx; this.resolve(e, 0); e.y += sy; this.resolve(e, 1); }
    e.x = clamp(e.x, e.r, this.w * T - e.r); e.y = clamp(e.y, e.r, this.h * T - e.r);
  }
  resolve(e) {
    const r = e.r, x0 = Math.floor((e.x - r) / T), x1 = Math.floor((e.x + r) / T), y0 = Math.floor((e.y - r) / T), y1 = Math.floor((e.y + r) / T);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      if (this.solidTile(i, j)) pushOut(e, i * T, j * T, T, T);
      const bs = this.boxes.get(j * 4096 + i); if (bs) for (const b of bs) if (b.on) pushOut(e, b.x, b.y, b.w, b.h);
    }
  }
  anchor(ch, i = 0) { const a = this.anchors[ch]; return a ? a[i] || a[0] : null; }
  add(e) { this.entities.push(e); return e; }

  refreshAnchors() {
    const defs = this.def.anchors || {};
    for (const ch in this.anchors) {
      const d = typeof defs[ch] === 'function' ? defs[ch]() : defs[ch]; if (!d) continue;
      this.anchors[ch].forEach((a, idx) => {
        const key = ch + idx; const ok = !d.cond || d.cond();
        const cur = this.anchorEnts.get(key);
        if (ok && (!cur || cur.remove)) { const e = spawnAnchor(this, d, a, key); if (e) { this.anchorEnts.set(key, e); if (Array.isArray(e)) e.forEach((x) => this.add(x)); else this.add(e); } else this.anchorEnts.set(key, { remove: false, none: true }); }
        else if (!ok && cur && !cur.none && d.removeWhenFalse !== false) { (Array.isArray(cur) ? cur : [cur]).forEach((x) => { if (x.kind !== 'enemy') x.remove = true; }); this.anchorEnts.delete(key); }
      });
    }
  }

  update(dt) {
    const ents = this.entities;
    for (let i = 0; i < ents.length; i++) { const e = ents[i]; if (!e.remove) e.update(dt); }
    // soft separation between solid bodies
    for (let i = 0; i < ents.length; i++) {
      const a = ents[i]; if (!a.solid || a.dead || a.target || a.cineTarget) continue;
      for (let j = i + 1; j < ents.length; j++) {
        const b = ents[j]; if (!b.solid || b.dead || b.target || b.cineTarget) continue;
        const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r; const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.001) { const d = Math.sqrt(d2), p = (min - d) / 2; const ux = dx / d, uy = dy / d; const ma = a.immovable ? 0 : b.immovable ? 2 : 1, mb = 2 - ma; this.moveCircle(a, -ux * p * ma, -uy * p * ma); this.moveCircle(b, ux * p * mb, uy * p * mb); }
      }
    }
    for (let i = ents.length - 1; i >= 0; i--) if (ents[i].remove) ents.splice(i, 1);
  }

  render(ctx) {
    const cx = camera.rx, cy = camera.ry, W = game.vw, H = game.vh;
    ctx.fillStyle = '#050407'; ctx.fillRect(0, 0, W, H);
    { const k = this.layer.hd || 1; ctx.drawImage(this.layer, cx * k, cy * k, W * k, H * k, 0, 0, W, H); }
    // water shimmer
    if (this.def.water !== false) { const t = game.time; ctx.fillStyle = 'rgba(160,180,255,.10)'; const tx0 = Math.max(0, Math.floor(cx / T)), ty0 = Math.max(0, Math.floor(cy / T)); for (let j = ty0; j < Math.min(this.h, ty0 + H / T + 2); j++) for (let i = tx0; i < Math.min(this.w, tx0 + W / T + 2); i++) if (this.tiles[j * this.w + i] === TILE.WATER) { const o = Math.floor((t * 6 + i * 5 + j * 3) % 16); ctx.fillRect(i * T - cx + o, j * T - cy + ((i + j) % 3) * 4 + 4, 4, 1); } }
    if (q().reflections && weather.rain > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.12; for (const L of this.lights) { if (!L.col || L.y - cy < -60 || L.y - cy > H + 60) continue; ctx.fillStyle = L.col; ctx.fillRect(Math.round(L.x - cx) - 2, Math.round(L.y - cy) + 30, 4, 22); } ctx.restore(); }
    for (const g of this.gazebos) blit(ctx, g.floor, Math.round(g.x - 44 - cx), Math.round(g.y - 28 - cy), 88, 56);
    fx.drawGround(ctx, cx, cy);
    // y-sorted drawables
    const list = [];
    for (const p of this.props) { if (p.P.invisible) continue; if (p.x + p.w < cx || p.x - p.w > cx + W || p.y < cy - 8 || p.y - p.h > cy + H) continue; list.push(p); }
    for (const e of this.entities) { if (e.x < cx - 40 || e.x > cx + W + 40 || e.y < cy - 20 || e.y > cy + H + 50) continue; list.push(e); }
    list.sort((a, b) => ((a.sortY ? a.sortY() : a.y + (a.sortBias || 0)) - (b.sortY ? b.sortY() : b.y + (b.sortBias || 0))));
    for (const o of list) {
      if (o.draw) o.draw(ctx, cx, cy);
      else { const sx = Math.round(o.x - o.w / 2 - cx), sy = Math.round(o.y - o.h - cy); if (q().shadows && o.box) { ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(sx + 2, Math.round(o.y - cy) - 2, o.w - 4, 3); } blit(ctx, o.spr, sx, sy, o.w, o.h); if (o.P.fire) drawFire(ctx, o.x - cx, sy + 2); }
    }
    // roofs (over entities)
    const p = game.player;
    for (const g of this.gazebos) { const inside = p && Math.abs(p.x - g.x) < 46 && p.y > g.y - 34 && p.y < g.y + 30; ctx.globalAlpha = inside ? 0.45 : 0.95; blit(ctx, g.roof, Math.round(g.x - 48 - cx), Math.round(g.y - 46 - cy), 96, 70); ctx.globalAlpha = 1; }
    fx.drawParticles(ctx, cx, cy);
  }
  allLights() {
    const out = this.lights.slice(); const p = game.player;
    if (p && !p.dead) out.push({ x: p.x, y: p.y - 8, r: lighting.playerLight, a: 0.55, keep: true, prio: 5 });
    for (const e of this.entities) if (e.light) out.push(e.light);
    fx.lightsFromParticles(out);
    for (const L of lighting.extra) out.push(L);
    return out;
  }
}

function floorNear(rows, i, j) {
  for (let k = 1; k < 8; k++) for (const [ii, jj] of [[i - k, j], [i + k, j], [i, j - k], [i, j + k]]) { const c = rows[jj]?.[ii]; const code = CHAR_TILE[c]; if (code !== undefined && !SOLID.has(code)) return code; }
  return TILE.FLOOR;
}
function pushOut(e, bx, by, bw, bh) {
  const nx = clamp(e.x, bx, bx + bw), ny = clamp(e.y, by, by + bh); const dx = e.x - nx, dy = e.y - ny; const d2 = dx * dx + dy * dy;
  if (d2 >= e.r * e.r) return;
  if (d2 < 0.0001) { // center inside box: push along smallest axis
    const l = e.x - bx, r = bx + bw - e.x, t = e.y - by, b = by + bh - e.y; const m = Math.min(l, r, t, b);
    if (m === l) e.x = bx - e.r; else if (m === r) e.x = bx + bw + e.r; else if (m === t) e.y = by - e.r; else e.y = by + bh + e.r; return;
  }
  const d = Math.sqrt(d2), p = e.r - d; e.x += (dx / d) * p; e.y += (dy / d) * p;
}
function drawFire(ctx, x, y) { const t = game.time; for (let i = 0; i < 5; i++) { const h = 3 + Math.abs(Math.sin(t * 9 + i * 1.7)) * 5; ctx.fillStyle = i % 2 ? '#ffb347' : '#ff6a2a'; ctx.fillRect(Math.round(x - 4 + i * 2), Math.round(y - h), 2, h); } ctx.fillStyle = '#fff2c0'; ctx.fillRect(Math.round(x - 1), Math.round(y - 3), 2, 2); }

// ---------- loading ----------
export async function loadRegion(id, spawnKey = 'S', pos = null) {
  events.emit('region-unload', { id: game.region?.id });
  fx.clear();
  if (game.region) { game.region.entities.length = 0; }
  game.region = null;
  await new Promise((r) => setTimeout(r, 0)); // yield (async load)
  const reg = new Region(id); game.region = reg;
  const d = game.data; d.regions[id] ||= { unlocked: true, visited: false }; const first = !d.regions[id].visited; d.regions[id].visited = true; d.regions[id].unlocked = true;
  // atmosphere (may be overridden by story per chapter)
  const atm = typeof reg.def.atmosphere === 'function' ? reg.def.atmosphere() : reg.def.atmosphere;
  lighting.set(atm.dark, atm.tint, true); lighting.storm = !!atm.storm; lighting.blackout = false; weather.set(atm.rain || 0, atm.fog || 0); setRain(atm.rain || 0);
  lighting.playerLight = atm.playerLight ?? 46;
  // player
  const p = game.player; reg.add(p);
  let sp = pos && pos.x != null ? pos : null;
  if (!sp) { const a = reg.anchor(spawnKey) || reg.anchor('S'); sp = a ? { x: a.x, y: a.y } : { x: reg.w * 8, y: reg.h * 8 }; }
  sp = reg.nearestWalkable(sp.x, sp.y); p.x = sp.x; p.y = sp.y; p.vx = p.vy = 0;
  reg.refreshAnchors();
  camera.snap(p.x, p.y); camera.lockTarget = null; camera.cine = null;
  events.emit('region-loaded', { id, first, region: reg });
  return reg;
}
export { THEMES };
