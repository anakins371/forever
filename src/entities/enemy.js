// THUGS — "Véu Negro" street gang. Simple readable AI: approach on their side of Gui, wait for an
// attack token, telegraph (red "!"), strike, recover. Stagger, knockdown, get up, death + drops.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { sfx } from '../core/audio.js';
import { fx } from '../world/fx.js';
import { Body } from './entity.js';
import { strike, requestToken, releaseToken, diff } from '../systems/combat.js';
import { addXP, addMoney } from '../systems/progression.js';
import { rand, clamp, chance } from '../core/util.js';
import { Pickup } from './npc.js';

export class Thug extends Body {
  constructor(sprite, x, y, o = {}) {
    super(x, y);
    this.isEnemy = true; this.sprite = sprite; this.id = o.id || sprite + Math.round(x);
    this.maxHp = this.hp = Math.round((o.hp || 42) * diff().hp); this.dmg = o.dmg || 10;
    this.speed = (o.speed || rand(44, 56)) * diff().aggro; this.h = 52; this.r = 7;
    this.state = 'idle'; this.t = 0; this.cd = rand(0.4, 1.2); this.aggro = !!o.aggro; this.xp = o.xp ?? 20;
    this.side = 1; this.offY = rand(-12, 12); this.offT = rand(1, 3); this.hasToken = false; this.once = new Set();
    this.dropChance = o.drop ?? 0.18; this.name = o.name || 'Capanga'; this.deadT = 0; this.puppet = !!o.puppet;
    this.facing = o.facing || -1;
  }
  get pl() { return game.player; }
  update(dt) {
    this.physics(dt);
    if (this.dead) { this.deadT += dt; if (this.deadT > 1.4) { this.alpha = Math.max(0, 1 - (this.deadT - 1.4) * 2); if (this.alpha <= 0) this.remove = true; } return; }
    if (this.puppet) { this.updatePuppet(dt); return; }
    const P = this.pl; if (!P) return;
    if (!game.state.playerControl && this.state !== 'hurt' && this.state !== 'down') { this.setAnim('stance'); return; }
    if (!this.aggro) { this.setAnim('stance'); return; }
    this.cd -= dt; this.t -= dt;
    switch (this.state) {
      case 'idle': case 'move': this.think(dt, P); break;
      case 'windup':
        this.faceTo(P.x);
        if (this.t <= 0) { this.state = 'strike'; this.t = 0.14; this.once = new Set(); sfx('swing'); this.attackAnim = chance(0.5) ? 'jab' : 'cross'; game.stage.moveEntity(this, this.facing * 6, 0); }
        break;
      case 'strike':
        if (!this.struck) { this.struck = true; if (!P.dead) strike(this, [P], { reach: 24, dmg: this.dmg, kb: 70 }); }
        if (this.t <= 0) { this.state = 'recover'; this.t = 0.5; }
        break;
      case 'recover': if (this.t <= 0) { this.state = 'idle'; this.cd = rand(0.7, 1.5) / diff().aggro; this.drop(); } break;
      case 'hurt': if (this.t <= 0 && this.z <= 0) this.state = 'idle'; break;
      case 'down': if (this.t <= 0) { this.state = 'getup'; this.t = 0.35; this.inv = 0.5; } break;
      case 'getup': if (this.t <= 0) { this.state = 'idle'; this.cd = Math.max(this.cd, 0.4); } break;
      default: this.state = 'idle';
    }
  }
  drop() { if (this.hasToken) { releaseToken(this); this.hasToken = false; } }
  think(dt, P) {
    if (P.dead) { this.state = 'idle'; this.setAnim('stance'); this.drop(); return; }
    // stay on our side of Gui unless pushed past
    const dxp = this.x - P.x; if (Math.abs(dxp) > 40) this.side = Math.sign(dxp) || 1;
    this.offT -= dt; if (this.offT <= 0) { this.offT = rand(1.5, 3.5); this.offY = rand(-14, 14); }
    const near = Math.abs(dxp) < 90 && Math.abs(this.y - P.y) < 30;
    if (near && this.cd <= 0 && !this.hasToken) this.hasToken = requestToken(this);
    const wantD = this.hasToken ? 21 : 52 + (this.id.length % 3) * 9;
    const tx = P.x + this.side * wantD, ty = clamp(P.y + (this.hasToken ? 0 : this.offY), 175, 228);
    const dx = tx - this.x, dy = ty - this.y; const d = Math.hypot(dx, dy * 1.4);
    if (d > 3) {
      const sp = this.speed * (this.hasToken ? 1.25 : 0.8);
      game.stage.moveEntity(this, (dx / d) * sp * dt, (dy / d) * sp * 0.6 * dt); this.state = 'move'; this.setAnim('run');
    } else { this.state = 'idle'; this.setAnim('stance'); }
    this.faceTo(P.x);
    if (this.hasToken && Math.abs(P.x - this.x) < 27 && Math.abs(P.y - this.y) < 8 && this.cd <= 0) {
      this.state = 'windup'; this.t = 0.42 / Math.sqrt(diff().aggro); this.struck = false; sfx('alert');
    }
  }
  takeHit(dmg, o) {
    if (this.dead) return false;
    if (!this.aggro && !this.puppet) this.aggro = true;
    this.hp -= dmg; this.flash = 1;
    if (this.hp <= 0) { this.kx = o.dir * o.kb; this.facing = -o.dir; this.drop(); this.die(o); return true; }
    // committed swings and repeated stagger don't get interrupted by light hits (no stun-lock)
    const now = game.time; this.stg = (this.stg || []).filter((t) => now - t < 2.2);
    const committed = (this.state === 'windup' && this.t < 0.18) || this.state === 'strike';
    if (!o.knock && (committed || this.stg.length >= 3)) { this.kx = o.dir * 12; return 'armor'; }
    this.stg.push(now); this.kx = o.dir * o.kb; this.facing = -o.dir; this.drop();
    if (o.knock) { this.state = 'down'; this.t = 0.85; this.vz = 160; this.inv = 0.2; }
    else { this.state = 'hurt'; this.t = 0.3; if (this.z > 0) this.vz = Math.max(this.vz, 60); }
    return true;
  }
  die(o) {
    this.dead = true; this.state = 'dead'; this.vz = 170; this.kx = o.dir * Math.max(o.kb, 120); this.drop(); this.solid = false;
    sfx('enemyDie'); game.data.stats.kills++;
    if (this.xp) { addXP(this.xp, 'enemy'); fx.text(this.x, this.y - 64, `+${this.xp} XP`, '#c8a8ff'); }
    const coins = Math.round(rand(3, 7)); addMoney(coins); setTimeout(() => sfx('coin'), 200);
    if (chance(this.dropChance) && game.stage) game.stage.add(new Pickup('bandagem', this.x + o.dir * 10, this.y));
    events.emit('enemy-killed', { e: this });
  }
  onLand(v) { if (v < -120) { fx.dust(this.x, this.y, 4); if (!this.dead) sfx('step'); } }
  // cutscene puppet: walks to targets set by the cutscene system
  updatePuppet(dt) {
    const T = this.moveTarget;
    if (T) {
      const dx = T.x - this.x, dy = T.y - this.y, d = Math.hypot(dx, dy);
      if (d < 1.5) { this.x = T.x; this.y = T.y; this.moveTarget = null; T.done(); this.setAnim('stance'); }
      else { const s = Math.min(d, T.speed * dt); this.x += (dx / d) * s; this.y += (dy / d) * s; if (Math.abs(dx) > 0.5) this.facing = Math.sign(dx); this.setAnim('run'); }
    } else if (this.anim === 'run') this.setAnim('stance');
  }
  moveTo(x, y, speed = 60) { return new Promise((res) => (this.moveTarget = { x, y, speed, done: res })); }
  draw(ctx, cx, cy) {
    this.drawShadow(ctx, cx, cy);
    let a = 'stance', n = 0; const o = {};
    if (this.dead || this.state === 'down') {
      const k = this.dead ? Math.min(1, this.deadT * 3) : 1; a = 'block'; n = 2; o.rot = -this.facing * (Math.PI / 2) * k; o.oy = -4 * k;
    } else switch (this.state) {
      case 'move': a = 'run'; n = this.frameAt(9); break;
      case 'windup': a = 'guard'; o.tint = '#ff3040'; o.tintA = 0.25 + 0.25 * Math.sin(game.time * 30); break;
      case 'strike': a = this.attackAnim || 'jab'; break;
      case 'recover': a = 'stance2'; break;
      case 'hurt': a = 'block'; n = 0; break;
      case 'getup': a = 'stance2'; o.sy = 0.88; break;
      default: a = this.pose || (this.puppet && this.anim === 'run' ? 'run' : 'stance'); if (a === 'run') n = this.frameAt(9);
    }
    this.drawSprite(ctx, cx, cy, a, n, o);
  }
  drawOverlay(ctx, cx, cy) {
    if (this.dead || this.puppet) return;
    const x = Math.round(this.x - cx), y = Math.round(this.y - this.z - cy - this.h - 8);
    if (this.state === 'windup') { ctx.fillStyle = '#000'; ctx.fillRect(x - 2, y - 7, 5, 10); ctx.fillStyle = '#ff3a48'; ctx.fillRect(x - 1, y - 6, 3, 5); ctx.fillRect(x - 1, y, 3, 2); }
    if (!this.boss && this.hp < this.maxHp && this.aggro) {
      const w = 22, k = Math.max(0, this.hp / this.maxHp); ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x - w / 2 - 1, y + 2, w + 2, 4);
      ctx.fillStyle = '#e0484f'; ctx.fillRect(x - w / 2, y + 3, Math.round(w * k), 2);
    }
  }
}
