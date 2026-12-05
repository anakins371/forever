// GUI — the player. Walk/run on the band, 3-hit combo, dodge with i-frames, INVESTIDA skill
// (energy), hurt/knockdown, death, contextual interaction, cutscene puppeting.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { input, setInteract, setCooldown, setBtnState } from '../core/input.js';
import { sfx } from '../core/audio.js';
import { fx } from '../world/fx.js';
import { Body, drawMarker } from './entity.js';
import { strike, enemies, autoTarget } from '../systems/combat.js';
import { maxHp, maxEnergy, baseDamage } from '../systems/progression.js';
import { clamp, approach } from '../core/util.js';
import { GROUND_TOP, GROUND_BOT } from '../art/scenery.js';
import { camera } from '../core/camera.js';

const WALK = 58, RUN = 98, DEPTH = 0.55;
const COMBO = [
  { anim: 'jab', start: 0.06, act: 0.08, rec: 0.16, mult: 1, reach: 26, kb: 45, s: 'swing' },
  { anim: 'cross', start: 0.07, act: 0.08, rec: 0.19, mult: 1.15, reach: 28, kb: 55, s: 'swing' },
  { anim: 'impact', start: 0.12, act: 0.1, rec: 0.32, mult: 1.8, reach: 32, kb: 170, knock: true, s: 'swingHeavy' },
];
export const SKILL_COST = 35, SKILL_CD = 2.4, DODGE_CD = 0.45;

export class Player extends Body {
  constructor(x, y) {
    super(x, y);
    this.isPlayer = true; this.id = 'gui'; this.sprite = 'gui'; this.h = 50; this.r = 7;
    const d = game.data.player; this.hp = clamp(d.hp, 1, maxHp()); this.energy = clamp(d.energy, 0, maxEnergy());
    this.state = 'idle'; this.t = 0; this.combo = 0; this.comboT = 0; this.dodgeCd = 0; this.skillCd = 0;
    this.once = new Set(); this.ghosts = []; this.cine = false; this.cineTarget = null; this.pose = null;
    this.target = null; this.lockOut = 0; this.combatT = 0; this.deathT = 0; this.light = null;
    this.locked = { skill: false, dodge: false, attack: false }; // tutorial gating
  }
  get busy() { return this.state !== 'idle' && this.state !== 'move'; }
  inCombat() { return this.combatT > 0; }

  update(dt) {
    this.physics(dt);
    this.dodgeCd -= dt; this.skillCd -= dt; this.comboT -= dt; this.lockOut -= dt;
    // close enemies keep Gui in his fighting stance
    let near = false; for (const e of enemies()) if (e.aggro && Math.abs(e.x - this.x) < 170) { near = true; break; }
    this.combatT = near ? 1.5 : this.combatT - dt;
    if (this.dead) { this.updateDeath(dt); return; }
    if (this.cine) { this.updateCine(dt); this.syncData(); return; }
    if (!game.state.playerControl) { if (!this.busy || this.state === 'interact') { this.state = 'idle'; this.vx = this.vy = 0; } setInteract(null); this.updateState(dt, false); return; }
    this.updateState(dt, true);
    if (!this.busy) this.findInteract(); else setInteract(null);
    // energy regen (slower while swinging)
    this.energy = Math.min(maxEnergy(), this.energy + dt * (this.busy ? 4 : 9));
    this.syncData(); this.updateButtons();
  }
  syncData() { const d = game.data.player; d.hp = Math.round(this.hp); d.energy = Math.round(this.energy); }

  updateState(dt, ctl) {
    const S = game.stage;
    switch (this.state) {
      case 'idle': case 'move': {
        const m = ctl ? input.move : { x: 0, y: 0, mag: 0 };
        const sp = m.mag > 0.62 ? RUN : WALK;
        this.vx = approach(this.vx, m.x * sp, 900 * dt); this.vy = approach(this.vy, m.y * sp * DEPTH, 700 * dt);
        if (Math.abs(m.x) > 0.15) this.facing = m.x > 0 ? 1 : -1;
        S.moveEntity(this, this.vx * dt, this.vy * dt);
        const moving = Math.abs(this.vx) > 6 || Math.abs(this.vy) > 4;
        this.state = moving ? 'move' : 'idle';
        if (moving) { this.setAnim('run'); this.stepT = (this.stepT || 0) + dt * (Math.abs(this.vx) > 80 ? 1.5 : 1); if (this.stepT > 0.32) { this.stepT = 0; if (Math.abs(this.vx) > 80) fx.dust(this.x - this.facing * 4, this.y, 1); } }
        if (!ctl) break;
        if (input.buffered('attack') && !this.locked.attack) this.startAttack(this.comboT > 0 ? this.combo : 0);
        else if (input.buffered('dodge') && !this.locked.dodge && this.dodgeCd <= 0) this.startDodge();
        else if (input.buffered('skill') && !this.locked.skill) this.startSkill();
        else if (input.buffered('interact', 0.15)) this.doInteract();
        break;
      }
      case 'attack': {
        const c = COMBO[this.combo]; this.t += dt;
        if (this.t < c.start) { this.laneAssist(dt); S.moveEntity(this, this.facing * 26 * dt, 0); }
        else if (!this.struck) {
          this.struck = true; sfx(c.s);
          const hits = strike(this, enemies(), { reach: c.reach, dmg: baseDamage() * c.mult, kb: c.kb, knock: c.knock, heavy: c.knock, once: this.once });
          if (!hits.length) S.moveEntity(this, this.facing * 3, 0);
        }
        const total = c.start + c.act + c.rec;
        if (ctl && this.t > c.start + c.act * 0.5) {
          if (this.combo < 2 && input.buffered('attack', 0.3)) { this.startAttack(this.combo + 1); break; }
          if (input.buffered('dodge', 0.12) && this.dodgeCd <= 0 && !this.locked.dodge) { this.startDodge(); break; }
          if (input.buffered('skill', 0.12) && !this.locked.skill) { if (this.startSkill()) break; }
        }
        if (this.t >= total) { this.state = 'idle'; this.comboT = this.combo < 2 ? 0.35 : 0; this.combo = this.combo < 2 ? this.combo + 1 : 0; if (this.comboT <= 0) this.combo = 0; }
        break;
      }
      case 'dodge': {
        this.t += dt; const k = this.t / 0.3;
        S.moveEntity(this, this.dodgeDir * 200 * (1 - k * 0.7) * dt, this.dodgeY * 60 * dt);
        if (Math.floor(this.t * 40) % 2 === 0) this.ghosts.push({ x: this.x, y: this.y, a: 0.45, f: this.facing });
        if (this.t >= 0.3) { this.state = 'idle'; this.vx = this.dodgeDir * 40; }
        break;
      }
      case 'skill': {
        this.t += dt;
        if (this.t < 0.12) { this.laneAssist(dt * 2); }
        else if (this.t < 0.36) {
          if (!this.rushStarted) { this.rushStarted = true; sfx('skill'); camera_shake(); }
          S.moveEntity(this, this.facing * 250 * dt, 0);
          this.ghosts.push({ x: this.x, y: this.y, a: 0.5, f: this.facing, red: true });
          strike(this, enemies(), { reach: 22, back: 10, depth: 13, dmg: baseDamage() * 2.2, kb: 220, knock: true, heavy: true, once: this.once });
        } else if (this.t >= 0.66) this.state = 'idle';
        break;
      }
      case 'hurt': {
        this.t -= dt; if (this.t <= 0 && this.z <= 0) { if (this.knocked) { this.knocked = false; this.state = 'getup'; this.t = 0.32; this.inv = Math.max(this.inv, 0.6); } else this.state = 'idle'; }
        break;
      }
      case 'getup': { this.t -= dt; if (this.t <= 0) this.state = 'idle'; break; }
      case 'interact': { this.t -= dt; if (this.t <= 0) this.state = 'idle'; break; }
      default: this.state = 'idle';
    }
    for (const g of this.ghosts) g.a -= dt * 2.2;
    this.ghosts = this.ghosts.filter((g) => g.a > 0).slice(-8);
  }
  laneAssist(dt) {
    const t = this.target; if (!t || t.dead) return;
    const dy = t.y - this.y; if (Math.abs(dy) > 1) game.stage.moveEntity(this, 0, clamp(dy, -70 * dt, 70 * dt));
  }
  startAttack(i) {
    this.state = 'attack'; this.combo = i; this.t = 0; this.struck = false; this.once = new Set(); this.vx = this.vy = 0;
    this.target = game.settings.autoTarget ? autoTarget(this) : null;
    if (this.target) this.faceTo(this.target.x);
    else if (Math.abs(input.move.x) > 0.2) this.facing = input.move.x > 0 ? 1 : -1;
    this.setAnim(COMBO[i].anim);
  }
  startDodge() {
    this.state = 'dodge'; this.t = 0; this.dodgeCd = DODGE_CD; this.inv = 0.28; this.vy = 0;
    this.dodgeDir = Math.abs(input.move.x) > 0.2 ? Math.sign(input.move.x) : -this.facing;
    this.dodgeY = Math.abs(input.move.y) > 0.3 ? Math.sign(input.move.y) : 0;
    sfx('dodge'); fx.dust(this.x, this.y, 3); events.emit('player-dodge');
  }
  startSkill() {
    if (this.skillCd > 0) return false;
    if (this.energy < SKILL_COST) { sfx('denied'); fx.text(this.x, this.y - 58, 'SEM ENERGIA', '#7ab8ff'); return false; }
    this.energy -= SKILL_COST; this.skillCd = SKILL_CD; this.state = 'skill'; this.t = 0; this.rushStarted = false; this.once = new Set(); this.inv = 0.4;
    this.target = game.settings.autoTarget ? autoTarget(this, 120) : null; if (this.target) this.faceTo(this.target.x);
    else if (Math.abs(input.move.x) > 0.2) this.facing = input.move.x > 0 ? 1 : -1;
    events.emit('player-skill'); return true;
  }
  onLandHit() { this.energy = Math.min(maxEnergy(), this.energy + 3); }

  // ---------------- damage ----------------
  takeHit(dmg, o) {
    if (this.dead || this.inv > 0 || this.cine) return false;
    this.hp -= dmg; this.flash = 1; this.tintA = 0.8; this.combo = 0; this.comboT = 0;
    this.kx = o.dir * (o.kb || 60); this.facing = -o.dir || this.facing; sfx('hurt');
    this.syncData(); events.emit('player-hurt', { dmg });
    if (this.hp <= 0) { this.hp = 0; this.die(o.dir); return true; }
    if (o.knock) { this.state = 'hurt'; this.knocked = true; this.t = 0.55; this.vz = 150; this.inv = 0.9; }
    else { this.state = 'hurt'; this.knocked = false; this.t = 0.28; this.inv = 0.45; }
    return true;
  }
  heal(n) { const h = Math.min(maxHp() - this.hp, n); this.hp += h; fx.num(this.x, this.y - 58, '+' + Math.round(h), '#6af0a0', true); fx.burst(this.x, this.y - 20, 8, { col: ['#6af0a0', '#c0ffd8'], up: 30, grav: -20, life: 0.6, glow: true }); this.syncData(); }
  die(dir) {
    this.dead = true; this.state = 'dead'; this.deathT = 0; this.vz = 130; this.kx = dir * 90; this.inv = 99;
    game.data.stats.deaths++; game.timeScale = 0.35; setTimeout(() => (game.timeScale = 1), 700);
    setInteract(null); events.emit('player-dead');
  }
  updateDeath(dt) { this.deathT += dt; }
  revive(x, y) {
    this.dead = false; this.state = 'idle'; this.hp = maxHp(); this.energy = maxEnergy(); this.inv = 1; this.rot = 0; this.alpha = 1; this.z = 0; this.vz = 0; this.kx = 0; this.flash = 0; this.tintA = 0;
    if (x !== undefined) { this.x = x; this.y = y; } this.syncData();
  }

  // ---------------- interaction ----------------
  findInteract() {
    const S = game.stage; let best = null, bd = 1e9;
    const consider = (o, label) => {
      const dx = Math.abs(o.x - this.x), dy = Math.abs(o.y - this.y); const rr = o.range || 26;
      if (dx > rr || dy > 18) return; const d = dx + dy * 1.5; if (d < bd) { bd = d; best = { o, label }; }
    };
    for (const s of S.spots) if (!s.done && (!s.cond || s.cond())) consider(s, s.label);
    for (const e of S.entities) if (e.talk && !e.dead && !e.remove && (!e.talkCond || e.talkCond())) consider(e, 'CONVERSAR');
    this.interact = best; setInteract(best ? best.label : null);
  }
  doInteract() {
    const it = this.interact; if (!it || this.lockOut > 0) return;
    const o = it.o; this.faceTo(o.x); this.state = 'interact'; this.t = 0.3; this.vx = this.vy = 0; this.lockOut = 0.4;
    sfx('click'); setInteract(null); input.clearAll();
    if (o.talk) { o.faceTo?.(this.x); o.talk(o); } else { if (o.once !== false) o.done = true; o.fn(o); }
  }

  // ---------------- cutscenes ----------------
  updateCine(dt) {
    const T = this.cineTarget;
    if (T) {
      const dx = T.x - this.x, dy = T.y - this.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { this.x = T.x; this.y = T.y; this.cineTarget = null; this.vx = 0; T.done(); }
      else { const s = Math.min(d, T.speed * dt); this.x += (dx / d) * s; this.y += (dy / d) * s; this.vx = (dx / d) * T.speed; if (Math.abs(dx) > 0.5) this.facing = Math.sign(dx); this.setAnim('run'); }
    } else this.vx = 0;
    this.y = clamp(this.y, GROUND_TOP + 3, GROUND_BOT);
  }

  updateButtons() {
    setCooldown('dodge', this.dodgeCd / DODGE_CD); setCooldown('skill', this.skillCd / SKILL_CD);
    setBtnState('skill', { disabled: this.energy < SKILL_COST, cost: SKILL_COST });
  }

  // ---------------- draw ----------------
  draw(ctx, cx, cy) {
    this.drawShadow(ctx, cx, cy);
    for (const g of this.ghosts) {
      const f = this.facing; this.facing = g.f;
      this.drawSprite(ctx, cx, cy, this.state === 'skill' ? 'impact' : 'run', 3, { ox: g.x - this.x, oy: g.y - this.y, alpha: g.a * 0.6, tint: g.red ? '#ff4a6a' : '#7ab8ff', tintA: 1 });
      this.facing = f;
    }
    let a = 'front', n = 0, o = {};
    if (this.dead) {
      const k = Math.min(1, this.deathT / 0.5); a = 'block'; n = 2; o.rot = -this.facing * (Math.PI / 2) * k; o.oy = -4 * k;
    } else if (this.pose) {
      if (this.pose === 'kneel') { a = 'stance2'; o.sy = 0.84; }
      else if (this.pose === 'down') { a = 'block'; n = 2; o.rot = -this.facing * Math.PI / 2; o.oy = -4; }
      else if (this.pose === 'hurt') { a = 'block'; n = 0; }
      else a = this.pose;
    } else switch (this.state) {
      case 'move': a = 'run'; n = this.frameAt(Math.abs(this.vx) > 80 ? 12 : 8); break;
      case 'attack': { const c = COMBO[this.combo]; a = this.t < c.start ? 'guard' : c.anim; break; }
      case 'dodge': a = 'run'; n = 3; o.oy = -2; break;
      case 'skill': a = this.t < 0.12 ? 'guard' : 'impact'; break;
      case 'hurt': if (this.knocked) { a = 'block'; n = 2; o.rot = -this.facing * (Math.PI / 2) * Math.min(1, (0.55 - this.t) * 4); o.oy = -3; } else { a = 'block'; n = 0; } break;
      case 'getup': a = 'stance2'; o.sy = 0.88; break;
      case 'interact': a = 'stance2'; o.sy = 0.9; break;
      default:
        if (this.cine && this.cineTarget) { a = 'run'; n = this.frameAt(8); }
        else if (this.inCombat()) { a = 'stance'; o.oy = Math.sin(game.time * 5) > 0 ? 0 : 0.5; }
        else a = 'front';
    }
    if (this.inv > 0 && !this.dead && this.state !== 'dodge' && this.state !== 'skill' && !this.cine && Math.floor(game.time * 20) % 2 === 0) o.alpha = 0.55;
    this.drawSprite(ctx, cx, cy, a, n, o);
  }
  drawOverlay(ctx, cx, cy) {
    const it = this.interact; if (!it || this.busy || !game.state.playerControl) return;
    const o = it.o; const h = o.markerY ?? (o.h ? o.h + 8 : 16);
    drawMarker(ctx, o.x - cx, o.y - h - cy, '#ffffff', true);
  }
}
function camera_shake() { camera.shake(2, 0.12); }
