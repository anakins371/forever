// VIGIA — chapter 1 mini-boss. Poise (super armor), 2-hit combo, telegraphed heavy punch,
// shoulder charge; at 50% HP a short second phase: faster, adds a ground-slam shockwave.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { sfx, playMusic } from '../core/audio.js';
import { fx } from '../world/fx.js';
import { camera } from '../core/camera.js';
import { Thug } from './enemy.js';
import { strike, diff } from '../systems/combat.js';
import { rand, clamp, pick } from '../core/util.js';

export class Vigia extends Thug {
  constructor(x, y) {
    super('vigia', x, y, { hp: 520, dmg: 11, speed: 46, xp: 120, drop: 0, id: 'vigia', name: 'VIGIA' });
    this.boss = true; this.heavy = true; this.h = 60; this.r = 10; this.poise = 45; this.phase = 1; this.cd = 1.2;
    this.title = 'O VIGIA'; this.sub = 'Braço direito do Véu Negro';
  }
  get spd() { return this.speed * (this.phase === 2 ? 1.25 : 1); }
  update(dt) {
    this.physics(dt);
    if (this.dead) { this.deadT += dt; return; }
    if (this.puppet) { this.updatePuppet(dt); return; }
    const P = this.pl; if (!P || !this.aggro || !game.state.playerControl) { if (this.state !== 'down') this.setAnim('stance'); return; }
    this.cd -= dt; this.t -= dt; this.poiseT = (this.poiseT || 0) - dt; if (this.poiseT <= 0) this.poise = Math.min(45, this.poise + dt * 20);
    if (this.phase === 1 && this.hp <= this.maxHp / 2) { this.enterPhase2(); return; }
    switch (this.state) {
      case 'idle': case 'move': this.think(dt, P); break;
      case 'combo1': case 'combo2':
        if (this.t <= 0) {
          if (!this.struck) { this.struck = true; this.t = 0.12; sfx('swing'); game.stage.moveEntity(this, this.facing * 8, 0); if (!P.dead) strike(this, [P], { reach: 30, dmg: this.dmg, kb: 80, depth: 13 }); }
          else if (this.state === 'combo1') { this.state = 'combo2'; this.t = 0.22; this.struck = false; this.faceTo(P.x); }
          else this.recover(0.6);
        }
        break;
      case 'heavyWind':
        if (this.t <= 0) { this.state = 'heavy'; this.t = 0.2; this.once = new Set(); sfx('swingHeavy'); }
        break;
      case 'heavy':
        game.stage.moveEntity(this, this.facing * 340 * dt, 0);
        if (!P.dead) strike(this, [P], { reach: 30, dmg: 26, kb: 200, knock: true, heavy: true, depth: 13, once: this.once });
        if (this.t <= 0) { camera.shake(4, 0.25); fx.dust(this.x + this.facing * 20, this.y, 8); sfx('boom'); this.recover(0.9); }
        break;
      case 'chargeWind': if (this.t <= 0) { this.state = 'charge'; this.t = 0.9; this.once = new Set(); sfx('roar'); } break;
      case 'charge': {
        const [a, b] = game.stage.bounds(); game.stage.moveEntity(this, this.facing * 230 * dt, 0);
        if (Math.floor(this.t * 30) % 2 === 0) fx.dust(this.x - this.facing * 8, this.y, 1);
        if (!P.dead) strike(this, [P], { reach: 18, back: 8, dmg: 18, kb: 220, knock: true, heavy: true, depth: 14, once: this.once });
        if (this.t <= 0 || this.x <= a + 2 || this.x >= b - 2) { camera.shake(3, 0.2); this.recover(1.0); }
        break;
      }
      case 'slamWind': if (this.t <= 0) { this.state = 'slam'; this.t = 0.1; } break;
      case 'slam':
        if (this.t <= 0) {
          sfx('boom'); camera.shake(5, 0.35); fx.tele('ring', this.x, this.y, { r: 62, time: 0.4, col: '#ff6a3a' }); fx.dust(this.x, this.y, 12);
          if (!P.dead && Math.hypot(P.x - this.x, (P.y - this.y) * 1.6) < 62 && P.z < 8) strike(this, [P], { reach: 70, back: 70, depth: 40, dmg: 20, kb: 160, knock: true, heavy: true });
          this.recover(1.0);
        }
        break;
      case 'shoveWind': if (this.t <= 0) { this.state = 'shove'; this.t = 0.12; sfx('swing'); if (!P.dead) strike(this, [P], { reach: 34, back: 4, dmg: 8, kb: 190, depth: 14 }); } break;
      case 'shove': if (this.t <= 0) this.recover(0.45); break;
      case 'stagger': if (this.t <= 0) { this.state = 'idle'; this.cd = 0.5; } break;
      case 'roar': if (this.t <= 0) { this.state = 'idle'; this.cd = 0.4; this.inv = 0; } break;
      case 'recover': if (this.t <= 0) { this.state = 'idle'; } break;
      default: this.state = 'idle';
    }
  }
  recover(t) { this.state = 'recover'; this.t = t; this.cd = rand(0.5, 1.1) / (this.phase === 2 ? 1.3 : 1) / diff().aggro; }
  think(dt, P) {
    if (P.dead) { this.setAnim('stance'); return; }
    this.faceTo(P.x);
    const dx = P.x - this.x, ady = Math.abs(P.y - this.y), adx = Math.abs(dx);
    if (this.cd <= 0) {
      const r = Math.random();
      if (adx < 34 && ady < 10) { // close: combo or slam
        if (this.phase === 2 && r < 0.35) return this.begin('slamWind', 0.7, () => fx.tele('circle', this.x, this.y, { r: 62, time: 0.7, col: '#ff3344' }));
        if (r < 0.65) return this.begin('combo1', 0.32);
        return this.begin('heavyWind', 0.8, () => fx.tele('line', this.x, this.y, { ang: this.facing > 0 ? 0 : Math.PI, len: 80, w: 12, time: 0.8 }));
      }
      if (adx > 90 && ady < 14 && r < 0.5) return this.begin('chargeWind', 0.65, () => fx.tele('line', this.x, this.y, { ang: this.facing > 0 ? 0 : Math.PI, len: 200, w: 14, time: 0.65, col: '#ff6a3a' }));
      if (adx < 80 && ady < 10 && r < 0.4) return this.begin('heavyWind', 0.8, () => fx.tele('line', this.x, this.y, { ang: this.facing > 0 ? 0 : Math.PI, len: 80, w: 12, time: 0.8 }));
    }
    const tx = P.x - Math.sign(dx || 1) * 26, ty = clamp(P.y, 175, 228);
    const mx = tx - this.x, my = ty - this.y, d = Math.hypot(mx, my * 1.4);
    if (d > 3) { game.stage.moveEntity(this, (mx / d) * this.spd * dt, (my / d) * this.spd * 0.6 * dt); this.state = 'move'; this.setAnim('run'); }
    else { this.state = 'idle'; this.setAnim('stance'); }
  }
  begin(state, t, tele) { this.state = state; this.t = t; this.struck = false; this.once = new Set(); sfx('alert'); tele?.(); }
  takeHit(dmg, o) {
    if (this.dead) return false;
    this.hp -= dmg; this.flash = 1; this.poise -= dmg; this.poiseT = 1.2;
    if (this.hp <= 0) { this.hp = 0; this.die(o); return true; }
    const armored = ['heavy', 'charge', 'slam', 'slamWind', 'roar', 'shoveWind', 'shove'].includes(this.state);
    if (this.poise <= 0 && !armored) { this.poise = 45; this.state = 'stagger'; this.t = 0.75; this.kx = o.dir * 90; fx.text(this.x, this.y - 74, 'ATORDOADO', '#ffd27a'); sfx('break'); return true; }
    this.kx = o.dir * Math.min(o.kb, 30) * 0.3;
    // too many hits in a row: shove Gui away (punishes button mashing)
    const now = game.time; this.hits = (this.hits || []).filter((t) => now - t < 1.3); this.hits.push(now);
    if (this.hits.length >= 4 && ['idle', 'move', 'recover'].includes(this.state)) { this.hits = []; this.state = 'shoveWind'; this.t = 0.2 / (this.phase === 2 ? 1.3 : 1); this.faceTo(o.from.x); sfx('alert'); }
    return 'armor';
  }
  enterPhase2() {
    this.phase = 2; this.state = 'roar'; this.t = 1.3; this.inv = 1.3; this.cd = 0.6;
    sfx('roar'); camera.shake(5, 0.8); fx.flash('#ff2030', 0.35); playMusic('boss2', 0.4);
    fx.text(this.x, this.y - 78, 'FÚRIA!', '#ff5a5a'); events.emit('boss-phase', { e: this, phase: 2 });
    this.light = { x: this.x, y: this.y - 30, r: 50, col: '#ff3030', a: 0.5 };
  }
  die(o) {
    this.dead = true; this.state = 'dead'; this.vz = 120; this.kx = o.dir * 80; this.solid = false; this.light = null;
    sfx('enemyDie'); game.data.stats.kills++; game.timeScale = 0.3; setTimeout(() => (game.timeScale = 1), 900);
    events.emit('boss-defeated', { e: this });
  }
  draw(ctx, cx, cy) {
    if (this.light) { this.light.x = this.x; this.light.y = this.y - 30; }
    this.drawShadow(ctx, cx, cy, 15);
    let a = 'stance', n = 0; const o = {};
    if (this.dead) { const k = Math.min(1, this.deadT * 2.5); a = 'block'; n = 2; o.rot = -this.facing * (Math.PI / 2) * k; o.oy = -5 * k; }
    else switch (this.state) {
      case 'move': a = 'run'; n = this.frameAt(8); break;
      case 'combo1': a = this.struck ? 'jab' : 'guard'; break;
      case 'combo2': a = this.struck ? 'cross' : 'guard'; break;
      case 'heavyWind': case 'chargeWind': case 'slamWind': a = 'guard'; o.tint = '#ff3040'; o.tintA = 0.3 + 0.3 * Math.sin(game.time * 28); o.ox = Math.sin(game.time * 60) * 0.6; break;
      case 'heavy': a = 'impact'; break;
      case 'charge': a = 'run'; n = 3; break;
      case 'slam': a = 'impact'; o.sy = 0.92; break;
      case 'stagger': a = 'block'; n = 0; o.ox = Math.sin(game.time * 50); break;
      case 'roar': a = 'stance2'; o.tint = '#ff2020'; o.tintA = 0.35; o.ox = Math.sin(game.time * 70) * 0.8; break;
      case 'shoveWind': a = 'guard'; o.tint = '#ffcf3a'; o.tintA = 0.35; break;
      case 'shove': a = 'cross'; break;
      case 'recover': a = 'stance2'; break;
      default: a = this.puppet && this.anim === 'run' ? 'run' : (this.pose || 'stance'); if (a === 'run') n = this.frameAt(8);
    }
    if (this.phase === 2 && !this.dead && !o.tintA) { o.tint = '#ff2020'; o.tintA = 0.12; }
    this.drawSprite(ctx, cx, cy, a, n, o);
  }
  drawOverlay(ctx, cx, cy) {
    if (this.dead || this.puppet) return;
    if (['heavyWind', 'chargeWind', 'slamWind'].includes(this.state)) {
      const x = Math.round(this.x - cx), y = Math.round(this.y - this.z - cy - this.h - 10);
      ctx.fillStyle = '#000'; ctx.fillRect(x - 3, y - 8, 7, 12); ctx.fillStyle = '#ffcf3a'; ctx.fillRect(x - 2, y - 7, 5, 6); ctx.fillRect(x - 2, y, 5, 2);
    }
  }
}
export const VIGIA_TAUNTS = ['Você não devia ter vindo.', 'Ela já está longe daqui.', 'Volta pra casa, garoto.'];
export const randomTaunt = () => pick(VIGIA_TAUNTS);
