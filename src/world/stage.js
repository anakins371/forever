// STAGE — the side-view world: parallax scenery, props, lights, entities (depth-sorted on the
// walkable band), interaction spots, area triggers, arena locks and simple footprint collision.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { camera } from '../core/camera.js';
import { q } from '../core/settings.js';
import { buildScenery, drawSky, drawFarLights, drawWaterShimmer, W, WH, GROUND_TOP, GROUND_BOT, secAt, SEC, pixText, pixTextW } from '../art/scenery.js';
import { PROP, drawProp } from '../art/props.js';
import { fx } from './fx.js';
import { lighting } from './lighting.js';
import { clamp, rand } from '../core/util.js';
import { drawMarker } from '../entities/entity.js';

let scenery = null;
export { W, WH, GROUND_TOP, GROUND_BOT, secAt, SEC };

export class Stage {
  constructor() {
    scenery ||= buildScenery();
    this.S = scenery; this.w = W; this.entities = []; this.props = []; this.lights = []; this.triggers = []; this.spots = [];
    this.arena = null; this.blockX = Infinity; this.minX = 8; this.petals = []; this.stringLights = false; this.neonOn = true; this.neonT = 0;
    this.warmth = 0; // 0..1 warm grading during the proposal
  }
  // ---------------------------------------------------------------- content
  addProp(kind, x, y, opt = {}) {
    const d = PROP[kind]; const p = { kind, x, y, v: opt.v || 0, hidden: !!opt.hidden, id: opt.id || kind + x, alpha: 1 };
    if (d.solid && !opt.noSolid) p.solid = d.solid;
    if (d.light && !opt.noLight) { p.light = { x: x + (d.light.ox || 0), y: y + d.light.oy, r: d.light.r, col: d.light.col, a: d.light.a, flicker: opt.flicker || 0, prio: 2 }; this.lights.push(p.light); p.pool = { x, y: y - 2, r: 46, a: 0.5, prio: 1 }; this.lights.push(p.pool); }
    this.props.push(p); return p;
  }
  prop(id) { return this.props.find((p) => p.id === id); }
  removeProp(p) { if (!p) return; if (p.light) this.lights.splice(this.lights.indexOf(p.light), 1); if (p.pool) this.lights.splice(this.lights.indexOf(p.pool), 1); this.props.splice(this.props.indexOf(p), 1); }
  add(e) { this.entities.push(e); return e; }
  find(id) { return this.entities.find((e) => e.id === id && !e.remove); }
  trigger(t) { this.triggers.push({ once: true, ...t }); }
  // interaction spot: { id, x, y, label: 'INVESTIGAR'|'ABRIR'|'PEGAR'|..., fn, cond, range, markerY }
  addSpot(s) { this.spots = this.spots.filter((o) => o.id !== s.id); this.spots.push(s); return s; }
  removeSpot(id) { this.spots = this.spots.filter((o) => o.id !== id); }
  spot(id) { return this.spots.find((o) => o.id === id); }

  // ---------------------------------------------------------------- movement / collision
  bounds() {
    let a = this.minX, b = Math.min(this.w - 24, this.blockX);
    if (this.arena) { a = Math.max(a, this.arena[0]); b = Math.min(b, this.arena[1]); }
    return [a, b];
  }
  moveEntity(e, dx, dy, free = false) {
    e.x += dx; e.y += dy;
    if (!free) {
      const [a, b] = this.bounds(); e.x = clamp(e.x, a, b);
      e.y = clamp(e.y, GROUND_TOP + 3, GROUND_BOT);
      for (const p of this.props) {
        if (!p.solid || p.hidden) continue;
        const hw = p.solid[0] / 2 + (e.r || 5), top = p.y - p.solid[1] - 2, bot = p.y + 2;
        if (e.x > p.x - hw && e.x < p.x + hw && e.y > top && e.y < bot) {
          const pl = e.x - (p.x - hw), pr = p.x + hw - e.x, pt = e.y - top, pb = bot - e.y; const m = Math.min(pl, pr, pt, pb);
          if (m === pl) e.x = p.x - hw; else if (m === pr) e.x = p.x + hw; else if (m === pt) e.y = top; else e.y = bot;
        }
      }
      e.y = clamp(e.y, GROUND_TOP + 3, GROUND_BOT);
    }
  }
  clampPoint(x, y) { const [a, b] = this.bounds(); return { x: clamp(x, a, b), y: clamp(y, GROUND_TOP + 3, GROUND_BOT) }; }

  // ---------------------------------------------------------------- update
  update(dt) {
    const ents = this.entities;
    for (let i = 0; i < ents.length; i++) { const e = ents[i]; if (!e.remove) e.update(dt); }
    // soft separation between bodies (x mostly; depth too when close)
    for (let i = 0; i < ents.length; i++) {
      const a = ents[i]; if (!a.solid || a.dead || a.cine) continue;
      for (let j = i + 1; j < ents.length; j++) {
        const b = ents[j]; if (!b.solid || b.dead || b.cine) continue;
        const dx = b.x - a.x, dy = (b.y - a.y) * 1.8, min = (a.r || 6) + (b.r || 6);
        const d2 = dx * dx + dy * dy; if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2), p = (min - d) / 2, ux = dx / d, uy = dy / d;
        const ma = a.heavy ? 0.3 : b.heavy ? 1.7 : 1, mb = 2 - ma;
        this.moveEntity(a, -ux * p * ma, -uy * p * ma * 0.4); this.moveEntity(b, ux * p * mb, uy * p * mb * 0.4);
      }
    }
    for (let i = ents.length - 1; i >= 0; i--) if (ents[i].remove) ents.splice(i, 1);
    // triggers
    const P = game.player;
    if (P && game.state.playerControl) for (const t of [...this.triggers]) {
      if (t.done || (t.cond && !t.cond())) continue;
      if (P.x >= t.x0 && P.x <= t.x1) { if (t.once) t.done = true; t.fn(t); }
    }
    // ambient petals in the park + overlook
    const s = secAt(camera.x + game.vw / 2);
    if ((s === 'park' || s === 'overlook') && q().particles > 0) {
      const want = Math.round(22 * q().particles);
      while (this.petals.length < want) this.petals.push({ x: camera.x + rand(-20, game.vw + 60), y: camera.y + rand(-20, 120), vx: rand(-14, -5), vy: rand(8, 16), p: rand(0, 6), c: Math.random() < 0.7 ? '#ff9cc8' : '#ffe0ee' });
    } else if (this.petals.length) this.petals.length = Math.max(0, this.petals.length - 1);
    for (const p of this.petals) { p.p += dt * 3; p.x += (p.vx + Math.sin(p.p) * 8) * dt; p.y += p.vy * dt; if (p.y - camera.y > game.vh + 4 || p.x < camera.x - 30) { p.x = camera.x + rand(0, game.vw + 60); p.y = camera.y - rand(4, 30); } }
    // neon flicker in the alley
    this.neonT -= dt; if (this.neonT <= 0) { this.neonOn = Math.random() > 0.18; this.neonT = this.neonOn ? rand(0.4, 3) : rand(0.05, 0.18); }
  }

  // ---------------------------------------------------------------- render
  render(ctx) {
    const cx = camera.rx, cy = camera.ry, L = this.S.layers, vw = game.vw, vh = game.vh;
    drawSky(ctx, this.S, cx, cy);
    L.far.draw(ctx, cx, cy); drawFarLights(ctx, this.S, cx, cy);
    L.mid.draw(ctx, cx, cy); if (q().effects >= 0.6) drawWaterShimmer(ctx, cx, cy);
    L.backdrop.draw(ctx, cx, cy);
    L.back.draw(ctx, cx, cy);
    this.drawBackDetails(ctx, cx, cy);
    L.ground.draw(ctx, cx, cy);
    this.drawReflections(ctx, cx, cy);
    fx.drawGround(ctx, cx, cy);
    // depth-sorted props + entities
    const list = [];
    for (const p of this.props) { if (p.hidden) continue; const d = PROP[p.kind]; if (p.x + d.w < cx - 10 || p.x - d.w > cx + vw + 10) continue; list.push(p); }
    for (const e of this.entities) { if (e.x < cx - 60 || e.x > cx + vw + 60) continue; list.push(e); }
    list.sort((a, b) => (a.sortY ? a.sortY() : a.y) - (b.sortY ? b.sortY() : b.y));
    for (const o of list) {
      if (o.draw) o.draw(ctx, cx, cy);
      else { if (q().shadows && PROP[o.kind].solid) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(o.x - cx, o.y - cy, PROP[o.kind].w * 0.45, 3, 0, 0, 7); ctx.fill(); } drawProp(ctx, o.kind, o.x, o.y, cx, cy, o.v, o.alpha); this.drawPropFx(ctx, o, cx, cy); }
    }
    fx.drawParticles(ctx, cx, cy);
    // falling petals (in front of the band, behind the foreground bushes)
    for (const p of this.petals) { ctx.fillStyle = p.c; const x = Math.round(p.x - cx), y = Math.round(p.y - cy); ctx.fillRect(x, y, Math.sin(p.p) > 0 ? 2 : 1, 1); }
    L.fore.draw(ctx, cx, cy);
    // dim markers on spots worth checking (the active one is drawn by the player)
    if (game.state.playerControl) for (const s of this.spots) { if (!s.marker || s.done || (s.cond && !s.cond()) || game.player?.interact?.o === s) continue; if (s.x < cx - 10 || s.x > cx + vw + 10) continue; drawMarker(ctx, s.x - cx, s.y - (s.markerY ?? 16) - cy, s.col || '#ffd27a', false); }
    for (const e of this.entities) if (e.drawOverlay && e.x > cx - 60 && e.x < cx + vw + 60) e.drawOverlay(ctx, cx, cy);
  }
  drawBackDetails(ctx, cx, cy) {
    const t = game.time;
    // neon BAR sign in the alley
    const nx = 2960 - cx; if (nx > -40 && nx < game.vw + 10) { pixText(ctx, 'BAR', nx + 3, 86 - cy, this.neonOn ? '#ff4f9a' : '#3a1a2a', 2); if (this.neonOn) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.25; ctx.fillStyle = '#ff4f9a'; ctx.fillRect(nx - 4, 80 - cy, 38, 20); ctx.restore(); } }
    // string lights over the overlook (twinkling), switched on for the proposal
    if (this.stringLights) {
      const a = SEC.overlook[0] + 20, b = SEC.overlook[1] - 20;
      for (let px = a; px < b; px += 72) {
        if (px + 72 < cx || px > cx + game.vw) continue;
        for (let k = 0; k <= 72; k += 4) {
          const sag = Math.sin((k / 72) * Math.PI) * 10; const x = Math.round(px + k - cx), y = Math.round(134 + sag - cy);
          ctx.fillStyle = '#4a3a52'; ctx.fillRect(x, y - 1, 4, 1);
          if (k % 8 === 0) { const on = 0.65 + 0.35 * Math.sin(t * 2.4 + k + px); const col = ['#ffd27a', '#ff9cc8', '#fff0d0'][(k / 8) % 3]; ctx.globalAlpha = on; ctx.fillStyle = col; ctx.fillRect(x, y, 2, 2); ctx.globalAlpha = on * 0.25; ctx.fillRect(x - 2, y - 2, 6, 6); ctx.globalAlpha = 1; }
        }
      }
    }
  }
  drawPropFx(ctx, p, cx, cy) {
    const t = game.time;
    if (p.kind === 'fountain') {
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      ctx.fillStyle = 'rgba(150,180,255,.55)';
      for (let k = 0; k < 6; k++) { const ph = (t * 1.6 + k / 6) % 1; const yy = y - 38 + ph * ph * 10 + (1 - ph) * -6; ctx.fillRect(x - 1 + Math.round((k - 2.5) * ph * 4), Math.round(yy), 1, 2); }
      ctx.fillStyle = 'rgba(200,220,255,.35)'; ctx.fillRect(x - 10 + Math.round(Math.sin(t * 3) * 2), y - 13, 3, 1); ctx.fillRect(x + 8 + Math.round(Math.cos(t * 2.6) * 2), y - 13, 3, 1);
    }
    if (p.kind === 'candles') {
      const x = Math.round(p.x - 20 - cx), y = Math.round(p.y - cy);
      for (let k = 0; k < 5; k++) { const px = x + 2 + k * 8 + (k % 2) * 2, hh = 4 + (k % 3); const fl = Math.sin(t * 12 + k * 2) > 0 ? 1 : 0; ctx.fillStyle = '#ffd27a'; ctx.fillRect(px + 1, y - hh - 3 - fl, 1, 2 + fl); ctx.fillStyle = '#fff6d0'; ctx.fillRect(px + 1, y - hh - 2, 1, 1); }
    }
  }
  drawReflections(ctx, cx, cy) {
    if (!q().reflections) return;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const p of this.props) {
      if (!p.light || p.hidden) continue; const x = p.x - cx; if (x < -20 || x > game.vw + 20) continue;
      const g = ctx.createLinearGradient(0, p.y - cy, 0, p.y - cy + 40); g.addColorStop(0, 'rgba(255,207,122,.22)'); g.addColorStop(1, 'rgba(255,207,122,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.round(x - 3), p.y - cy, 6, 40); ctx.fillRect(Math.round(x - 1 + Math.sin(game.time * 2 + p.x) * 1.5), p.y - cy + 4, 2, 30);
    }
    ctx.restore();
  }
  allLights() {
    const out = this.lights.filter((L) => !L.off);
    const P = game.player; if (P && !P.dead) out.push({ x: P.x, y: P.y - 24, r: lighting.playerLight, a: 0.5, keep: true, prio: 5 });
    for (const e of this.entities) if (e.light) out.push(e.light);
    if (this.neonOn) out.push({ x: 2975, y: 90, r: 60, col: '#ff4f9a', a: 0.6, prio: 2 });
    out.push({ x: 2873, y: 114, r: 40, col: '#ffe0a0', a: 0.6, prio: 1 });
    fx.lightsFromParticles(out);
    for (const L of lighting.extra) out.push(L);
    return out;
  }
  // re-render chunks when the render scale changes (quality switch)
  rebake() { for (const k in this.S.layers) this.S.layers[k].clear(); }
  static textW(s) { return pixTextW(s); }
}

export function sortYOf(o) { return o.sortY ? o.sortY() : o.y; }
