// GUI on the map — walk/run along the band, contextual interaction, cutscene puppeting and poses.
// Gui has NO way to hurt anyone here: there is no attack, dodge or skill state. HP only changes in
// the BattleScreen (src/battle) or by healing items.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { input, setInteract } from '../core/input.js';
import { sfx } from '../core/audio.js';
import { fx } from '../world/fx.js';
import { Body, drawMarker, parsePose } from './entity.js';
import { maxHp, maxEnergy } from '../systems/progression.js';
import { clamp, approach } from '../core/util.js';
import { GROUND_TOP, GROUND_BOT } from '../art/scenery.js';

const WALK = 58, RUN = 98, DEPTH = 0.55;

export class Player extends Body {
  constructor(x, y) {
    super(x, y);
    this.isPlayer = true; this.id = 'gui'; this.sprite = 'gui'; this.h = 50; this.r = 7;
    const d = game.data.player; this.hp = clamp(d.hp, 1, maxHp()); this.energy = clamp(d.energy ?? 100, 0, maxEnergy());
    this.state = 'idle'; this.t = 0; this.cine = false; this.cineTarget = null; this.pose = null; this.lockOut = 0; this.light = null;
  }
  get busy() { return this.state === 'interact'; }

  update(dt) {
    this.physics(dt); this.lockOut -= dt;
    if (this.cine) { this.updateCine(dt); this.syncData(); return; }
    const ctl = game.state.playerControl && input.enabled;
    if (!ctl) { if (this.state !== 'interact') this.state = 'idle'; this.vx = this.vy = 0; setInteract(null); this.updateState(dt, false); return; }
    this.updateState(dt, true);
    if (!this.busy) this.findInteract(); else setInteract(null);
    this.syncData();
  }
  syncData() { const d = game.data.player; d.hp = Math.round(this.hp); d.energy = Math.round(this.energy); }

  updateState(dt, ctl) {
    const S = game.stage;
    if (this.state === 'interact') { this.t -= dt; if (this.t <= 0) this.state = 'idle'; return; }
    const m = ctl ? input.move : { x: 0, y: 0, mag: 0 };
    const sp = m.mag > 0.62 ? RUN : WALK;
    this.vx = approach(this.vx, m.x * sp, 900 * dt); this.vy = approach(this.vy, m.y * sp * DEPTH, 700 * dt);
    if (Math.abs(m.x) > 0.15) this.facing = m.x > 0 ? 1 : -1;
    S.moveEntity(this, this.vx * dt, this.vy * dt);
    const moving = Math.abs(this.vx) > 6 || Math.abs(this.vy) > 4;
    this.state = moving ? 'move' : 'idle';
    if (moving) {
      this.running = Math.abs(this.vx) > 72; this.setAnim(this.running ? 'run' : 'walk');
      this.stepT = (this.stepT || 0) + dt * (this.running ? 1.5 : 1);
      if (this.stepT > 0.32) { this.stepT = 0; if (this.running) fx.dust(this.x - this.facing * 4, this.y, 1); }
    }
    if (ctl && input.buffered('interact', 0.15)) this.doInteract();
  }

  heal(n) {
    const h = Math.min(maxHp() - this.hp, n); this.hp += h;
    if (game.stage) { fx.num(this.x, this.y - 58, '+' + Math.round(h), '#6af0a0', true); fx.burst(this.x, this.y - 20, 8, { col: ['#6af0a0', '#c0ffd8'], up: 30, grav: -20, life: 0.6, glow: true }); }
    this.syncData(); return h;
  }
  revive(x, y) {
    this.dead = false; this.state = 'idle'; this.hp = maxHp(); this.energy = maxEnergy(); this.rot = 0; this.alpha = 1; this.z = 0; this.vz = 0; this.kx = 0; this.flash = 0; this.tintA = 0;
    if (x !== undefined) { this.x = x; this.y = y; } this.syncData();
  }

  // ---------------- interaction (talk / investigate / open / pick up — never attack) ----------------
  findInteract() {
    const S = game.stage; let best = null, bd = 1e9;
    const consider = (o, label) => {
      const dx = Math.abs(o.x - this.x), dy = Math.abs(o.y - this.y); const rr = o.range || 26;
      if (dx > rr || dy > 18) return; const d = dx + dy * 1.5; if (d < bd) { bd = d; best = { o, label }; }
    };
    for (const s of S.spots) if (!s.done && (!s.cond || s.cond())) consider(s, s.label);
    for (const e of S.entities) if (e.talk && !e.remove && (!e.talkCond || e.talkCond())) consider(e, 'CONVERSAR');
    this.interact = best; setInteract(best ? best.label : null);
  }
  doInteract() {
    const it = this.interact; if (!it || this.lockOut > 0) return;
    const o = it.o; this.faceTo(o.x); this.state = 'interact'; this.t = 0.3; this.vx = this.vy = 0; this.lockOut = 0.4;
    sfx('click'); setInteract(null); input.clearAll();
    if (o.talk) { o.faceTo?.(this.x); game.talkWith = o; events.emit('npc-talk', { id: o.id }); o.talk(o); } else { if (o.once !== false) o.done = true; o.fn(o); }
  }

  // ---------------- cutscenes ----------------
  updateCine(dt) {
    const T = this.cineTarget;
    if (T) {
      const dx = T.x - this.x, dy = T.y - this.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { this.x = T.x; this.y = T.y; this.cineTarget = null; this.vx = 0; T.done(); }
      else { const s = Math.min(d, T.speed * dt); this.x += (dx / d) * s; this.y += (dy / d) * s; this.vx = (dx / d) * T.speed; if (Math.abs(dx) > 0.5) this.facing = Math.sign(dx); this.setAnim(T.speed > 72 ? 'run' : 'walk'); }
    } else this.vx = 0;
    this.y = clamp(this.y, GROUND_TOP + 3, GROUND_BOT);
  }

  // ---------------- draw ----------------
  draw(ctx, cx, cy) {
    this.drawShadow(ctx, cx, cy);
    let a = 'front', n = 0; const o = {};
    if (this.pose) {
      const p = parsePose(this.pose);
      if (p.anim === 'kneel' || p.anim === 'down') a = 'defeated';
      else if (p.anim === 'hurt') a = 'scared';
      else { a = p.anim; n = p.n; }
    } else if (this.cine && this.cineTarget) { a = this.anim === 'run' ? 'run' : 'walk'; n = this.frameAt(a === 'run' ? 10 : 7); }
    else if (!this.cine && this.state === 'move') { a = this.running ? 'run' : 'walk'; n = this.frameAt(this.running ? 12 : 7); }
    else if (game.npcTalk) { a = 'talk'; n = [0, 1, 2, 3, 4, 3, 2, 1][Math.floor(game.time * 5) % 8]; }
    else { a = 'idle'; n = Math.floor(game.time * 1.6) % 2; } // breathing
    this.drawSprite(ctx, cx, cy, a, n, o);
  }
  drawOverlay(ctx, cx, cy) {
    const it = this.interact; if (!it || this.busy || !game.state.playerControl) return;
    const o = it.o; const h = o.markerY ?? (o.h ? o.h + 8 : 16);
    drawMarker(ctx, o.x - cx, o.y - h - cy, '#ffffff', true);
  }
}
