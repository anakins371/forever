// ENEMY AI — per-archetype behaviour with telegraphed attacks, attack tokens and difficulty-driven aggression.
import { Entity } from './entity.js';
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { ENEMIES, scaleHp, scaleAtk, scaleDef, scaleXp } from '../data/enemies.js';
import { ENEMY_LOOKS, BOSS_LOOKS } from '../data/characters.js';
import { hitPlayer, requestToken, releaseToken, diff } from '../systems/combat.js';
import { Projectile } from './projectile.js';
import { fx } from '../world/fx.js';
import { sfx } from '../core/audio.js';
import { angle, angDiff, dist, rand, clamp, chance } from '../core/util.js';
import { S } from '../core/state.js';

export class Enemy extends Entity {
  constructor(type, level, x, y, opt = {}) {
    super(x, y); const D = ENEMIES[type]; this.type = type; this.D = D; this.kind = 'enemy'; this.level = level;
    this.look = ENEMY_LOOKS[D.look] || BOSS_LOOKS[D.look]; this.ai = D.ai; this.r = D.r; this.name = D.name;
    const df = diff();
    this.maxHp = Math.round(scaleHp(D.hp, level) * df.hp * (opt.hpMul || 1)); this.hp = this.maxHp; this.atk = scaleAtk(D.atk, level); this.def = scaleDef(D.def, level);
    this.speed = D.speed * (0.9 + df.aggr * 0.1); this.xp = scaleXp(D.xp, level); this.elite = !!D.elite;
    this.home = { x, y }; this.state = 'idle'; this.stateT = rand(0, 1); this.cd = rand(0.5, 1.5); this.poise = D.poise; this.poiseDmg = 0;
    this.knockX = 0; this.knockY = 0; this.stunT = 0; this.aggroed = false; this.enc = opt.enc || null; this.respawned = !!opt.respawned;
    this.guarding = this.ai === 'shield'; this.guardBroken = 0; this.hidden = false; this.alpha = 1; this.deadT = 0; this.vulnMul = 1;
    this.strafeDir = chance(0.5) ? 1 : -1; this.patrolT = rand(1, 3); this.hpShowT = 0; this.dir = 0; this.facing = Math.PI / 2;
    if (this.ai === 'assassin') { this.hidden = true; this.alpha = 0.12; }
  }
  facingAngle() { return this.facing; }
  get P() { return game.player; }
  setState(s) { this.state = s; this.stateT = 0; }

  update(dt) {
    this.baseUpdate(dt); this.stateT += dt; if (this.hpShowT > 0) this.hpShowT -= dt;
    if (this.dead) { this.deadT += dt; this.pose = 'dead'; this.alpha = Math.max(0, 1 - (this.deadT - 0.8) * 2); if (this.deadT > 1.4) this.remove = true; return; }
    if (this.frozen) { this.pose = 'idle'; return; }
    if (this.knockX || this.knockY) { this.move(this.knockX * dt, this.knockY * dt); const k = Math.pow(0.001, dt); this.knockX *= k; this.knockY *= k; if (Math.abs(this.knockX) + Math.abs(this.knockY) < 3) this.knockX = this.knockY = 0; }
    if (this.guardBroken > 0) { this.guardBroken -= dt; if (this.guardBroken <= 0 && this.ai === 'shield') this.guarding = true; }
    if (this.stunT > 0) { this.stunT -= dt; this.pose = 'hurt'; if (Math.random() < 0.1) fx.burst(this.x, this.y - 26, 1, { col: '#ffd060', life: 0.4, up: 6, grav: 0, min: 4, max: 10 }); return; }
    if (this.state === 'hurt') { this.pose = 'hurt'; if (this.stateT > 0.32) this.setState('chase'); return; }
    const P = this.P; if (!P) return;
    const cine = game.state.stack.includes(S.CUTSCENE) || game.state.stack.includes(S.DIALOGUE);
    if (cine && !this.forceActive) { this.pose = 'idle'; this.animate(dt, false); return; }
    const d = dist(this.x, this.y, P.x, P.y); const pa = angle(this.x, this.y, P.x, P.y);
    if (P.state === 'dead') { if (this.state !== 'idle') { releaseToken(this); this.setState('idle'); } this.pose = 'idle'; return; }

    if (!this.aggroed) {
      this.patrol(dt);
      const seen = d < this.D.aggro && (d < 40 || game.region.los(this.x, this.y - 4, P.x, P.y - 4));
      if (seen || this.alerted) this.aggro();
      return;
    }
    this.think(dt, d, pa);
  }
  aggro() {
    if (this.aggroed) return; this.aggroed = true; this.setState('chase'); this.showEmote('!', 0.9); if (this.ai !== 'assassin') sfx('alert');
    // group aggro
    for (const e of game.region.entities) if (e.kind === 'enemy' && !e.aggroed && !e.dead && dist(this.x, this.y, e.x, e.y) < 120) e.alerted = true;
    events.emit('aggro', { e: this });
  }
  patrol(dt) {
    this.patrolT -= dt;
    if (this.patrolT <= 0) { this.patrolT = rand(2, 4); this.wander = chance(0.6) ? { x: this.home.x + rand(-30, 30), y: this.home.y + rand(-20, 20) } : null; }
    if (this.wander) { const a = angle(this.x, this.y, this.wander.x, this.wander.y); const dd = dist(this.x, this.y, this.wander.x, this.wander.y); if (dd > 3) { this.move(Math.cos(a) * this.speed * 0.35 * dt, Math.sin(a) * this.speed * 0.35 * dt); this.setDirFromVec(Math.cos(a), Math.sin(a)); this.pose = 'walk'; this.animate(dt, true, 0.5); return; } }
    this.pose = 'idle'; this.animate(dt, false);
  }
  walkTo(a, sp, dt) { this.move(Math.cos(a) * sp * dt, Math.sin(a) * sp * dt); this.facing = a; this.setDirFromVec(Math.cos(a), Math.sin(a)); this.pose = 'walk'; this.animate(dt, true, sp / 60); }
  faceP(pa) { this.facing = pa; this.setDirFromVec(Math.cos(pa), Math.sin(pa)); }
  teleTime() { return this.D.windup * diff().tele * (this.windMul || 1); }
  nextCd() { const [a, b] = this.D.cd; return rand(a, b) / diff().aggr; }

  think(dt, d, pa) {
    const D = this.D; this.cd -= dt;
    switch (this.ai) {
      case 'ranged': return this.thinkRanged(dt, d, pa);
      case 'support': return this.thinkSupport(dt, d, pa);
      case 'assassin': return this.thinkAssassin(dt, d, pa);
    }
    // melee family: melee / fast / heavy / shield / elite
    if (this.state === 'chase' || this.state === 'strafe') {
      const reach = D.range + this.P.r;
      if (d > reach * 0.9) {
        if (this.state === 'strafe' && d < 70) { const a = pa + this.strafeDir * Math.PI / 2; this.walkTo(a, this.speed * 0.5, dt); this.faceP(pa); if (chance(dt * 0.5)) this.strafeDir *= -1; if (this.cd <= 0 && requestToken(this)) this.setState('chase'); return; }
        let sp = this.speed * (this.ai === 'shield' ? 0.8 : 1);
        if (this.ai === 'fast' && d < 70 && this.cd <= 0) { if (requestToken(this)) { this.startWindup(pa); return; } }
        this.walkTo(pa, sp, dt); this.faceP(pa);
        if (d < 70 && this.cd > 0) this.setState('strafe');
      } else {
        this.faceP(pa); this.pose = 'idle';
        if (this.cd <= 0 && requestToken(this)) this.startWindup(pa); else if (this.ai !== 'heavy' && this.ai !== 'shield') { const a = pa + Math.PI + this.strafeDir * 0.8; this.walkTo(a, this.speed * 0.4, dt); this.faceP(pa); }
      }
      return;
    }
    if (this.state === 'windup') {
      this.pose = this.ai === 'heavy' ? 'heavy' : 'block'; this.frame = 0;
      if (this.ai !== 'heavy') this.faceP(pa);
      if (this.stateT >= this.teleTime()) this.doAttack(pa);
      return;
    }
    if (this.state === 'attack') {
      this.pose = this.ai === 'heavy' ? 'heavy' : 'attack'; this.frame = 1;
      if (this.ai === 'fast' && this.stateT < 0.18) this.move(Math.cos(this.facing) * 200 * dt, Math.sin(this.facing) * 200 * dt);
      if (this.ai === 'elite' && this.combo > 0 && this.stateT > 0.22) { this.combo--; this.setState('attack'); this.move(Math.cos(this.facing) * 8, Math.sin(this.facing) * 8); this.meleeHit(1.0); sfx('swing'); return; }
      if (this.stateT > 0.28) { this.setState('recover'); releaseToken(this); this.cd = this.nextCd(); if (this.ai === 'shield') this.guarding = this.guardBroken <= 0; }
      return;
    }
    if (this.state === 'recover') {
      this.pose = 'idle'; if (this.ai === 'fast' && this.stateT < 0.3) this.walkTo(pa + Math.PI, this.speed * 1.2, dt);
      if (this.stateT > (this.ai === 'heavy' ? 0.7 : 0.35)) this.setState(chance(0.5) ? 'strafe' : 'chase');
    }
  }
  startWindup(pa) {
    this.setState('windup'); this.faceP(pa); this.flashT = 0.1;
    if (this.ai === 'shield') this.guarding = false;
    if (this.ai === 'heavy') { this.slamAt = { x: this.x + Math.cos(pa) * 18, y: this.y + Math.sin(pa) * 18 }; fx.tele('circle', this.slamAt.x, this.slamAt.y, { r: 28, time: this.teleTime() }); }
    else this.showEmote('!', this.teleTime());
    if (this.ai === 'elite') this.combo = 2;
  }
  doAttack(pa) {
    this.setState('attack'); sfx(this.ai === 'heavy' ? 'swingHeavy' : 'swing');
    if (this.ai === 'heavy') { const s = this.slamAt; fx.dust(s.x, s.y, 10); if (dist(s.x, s.y, this.P.x, this.P.y) < 30) hitPlayer(this, 1.0, { knock: 180 }); fx.tele('ring', s.x, s.y, { r: 34, time: 0.3, col: '#ffd0a0' }); return; }
    this.meleeHit(this.ai === 'shield' ? 0.9 : 1);
  }
  meleeHit(mult) {
    const P = this.P; const d = dist(this.x, this.y, P.x, P.y); const a = angle(this.x, this.y, P.x, P.y);
    if (d <= this.D.range + P.r + 4 && Math.abs(angDiff(this.facing, a)) < 1.2) hitPlayer(this, mult, { knock: this.ai === 'shield' ? 160 : 110 });
  }

  thinkRanged(dt, d, pa) {
    if (this.state === 'windup') { this.pose = 'block'; this.faceP(pa); this.aimLine && (this.aimLine.ang = angle(this.x, this.y - 10, this.P.x, this.P.y - 10)); if (this.stateT >= this.teleTime()) { this.setState('attack'); sfx('shot'); const a = angle(this.x, this.y - 8, this.P.x, this.P.y - 8); game.region.add(new Projectile(this, this.x + Math.cos(a) * 6, this.y - 2, a, 190, 1, { col: '#ffd060' })); fx.spark(this.x + Math.cos(a) * 8, this.y - 12, '#ffd060', 4); } return; }
    if (this.state === 'attack') { this.pose = 'attack'; if (this.stateT > 0.3) { this.setState('chase'); releaseToken(this); this.cd = this.nextCd(); } return; }
    // keep preferred distance
    if (d < 60) this.walkTo(pa + Math.PI + this.strafeDir * 0.5, this.speed, dt);
    else if (d > 130 || !game.region.los(this.x, this.y - 6, this.P.x, this.P.y - 6)) this.walkTo(pa, this.speed, dt);
    else { this.walkTo(pa + this.strafeDir * Math.PI / 2, this.speed * 0.4, dt); if (chance(dt * 0.4)) this.strafeDir *= -1; }
    this.faceP(pa);
    if (this.cd <= 0 && d < 150 && game.region.los(this.x, this.y - 6, this.P.x, this.P.y - 6) && requestToken(this)) { this.setState('windup'); this.aimLine = fx.tele('line', this.x, this.y - 8, { ang: pa, len: Math.min(d, 150), w: 2, time: this.teleTime(), col: '#ff4a55' }); this.showEmote('!', this.teleTime()); }
  }
  thinkSupport(dt, d, pa) {
    const allies = game.region.entities.filter((e) => e.kind === 'enemy' && !e.dead && e !== this);
    if (d < 70) this.walkTo(pa + Math.PI + this.strafeDir * 0.4, this.speed, dt);
    else { const ally = allies[0]; if (ally && dist(this.x, this.y, ally.x, ally.y) > 60) this.walkTo(angle(this.x, this.y, ally.x, ally.y), this.speed * 0.8, dt); else { this.pose = 'idle'; this.faceP(pa); } }
    if (this.cd <= 0) {
      const hurt = allies.filter((e) => e.hp < e.maxHp * 0.9 && dist(this.x, this.y, e.x, e.y) < 140).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt) { const h = Math.round(hurt.maxHp * 0.22); hurt.hp = Math.min(hurt.maxHp, hurt.hp + h); fx.num(hurt.x, hurt.y - 28, '+' + h, '#5fd18a'); fx.burst(hurt.x, hurt.y - 10, 10, { col: ['#5fd18a', '#c0ffd8'], life: 0.6, up: 20, grav: -20, glow: true }); this.beam = { t: 0.4, to: hurt }; sfx('heal'); this.cd = 4.2 / diff().aggr; }
      else if (d < 30 && requestToken(this)) { this.meleeHit(0.8); releaseToken(this); this.cd = 2; }
      else this.cd = 1;
    }
    if (this.beam) { this.beam.t -= dt; if (this.beam.t <= 0) this.beam = null; }
  }
  thinkAssassin(dt, d, pa) {
    const P = this.P;
    if (this.state === 'chase') {
      this.hidden = true; this.alpha = Math.max(0.1, this.alpha - dt * 2);
      if (d > 60) this.walkTo(pa, this.speed, dt); else this.walkTo(pa + this.strafeDir * Math.PI / 2, this.speed * 0.6, dt);
      if (this.cd <= 0 && d < 90 && requestToken(this)) {
        // blink behind the player
        const back = P.facingAngle() + Math.PI; const nx = P.x + Math.cos(back) * 16, ny = P.y + Math.sin(back) * 16;
        if (game.region.walkable(nx, ny, 4)) { fx.burst(this.x, this.y - 10, 8, { col: '#2a0a10', life: 0.4, up: 10, grav: 0 }); this.x = nx; this.y = ny; }
        this.hidden = false; this.alpha = 1; this.setState('windup'); this.faceP(angle(this.x, this.y, P.x, P.y)); this.showEmote('!', this.teleTime()); sfx('alert'); fx.tele('circle', P.x, P.y, { r: 14, time: this.teleTime() });
      }
      return;
    }
    if (this.state === 'windup') { this.pose = 'block'; this.faceP(pa); if (this.stateT >= this.teleTime()) { this.setState('attack'); sfx('swing'); this.meleeHit(1.25); } return; }
    if (this.state === 'attack') { this.pose = 'attack'; if (this.stateT > 0.25) { this.setState('reveal'); releaseToken(this); } return; }
    if (this.state === 'reveal') { this.pose = 'idle'; this.alpha = 1; this.hidden = false; if (this.stateT < 1.6) this.walkTo(pa + Math.PI, this.speed * 0.5, dt); if (this.stateT > 2.4) { this.setState('chase'); this.cd = this.nextCd(); } }
  }

  // ---------- damage ----------
  takeDamage(dmg, o = {}) {
    if (this.dead) return; this.hp -= dmg; this.hpShowT = 3; this.flashT = 0.1; if (!this.aggroed) this.aggro();
    if (this.ai === 'assassin') { this.hidden = false; this.alpha = 1; if (this.state === 'chase') this.setState('reveal'); }
    if (this.ai === 'elite' || this.ai === 'fast') if (!o.heavy && !o.counter && this.state === 'chase' && chance(this.D.dodge * (1 + diff().dodge))) { this.knock(-Math.cos(this.facing) * 260, -Math.sin(this.facing) * 260); fx.dust(this.x, this.y, 4); }
    if (this.hp <= 0) return this.die(o);
    this.poiseDmg += o.heavy ? 3 : 1;
    const armored = this.D.superArmor && (this.state === 'windup' || this.state === 'attack') && !o.heavy && !o.counter;
    if (!armored && this.poiseDmg >= this.poise) { this.poiseDmg = 0; if (this.state === 'windup' || this.state === 'attack') releaseToken(this); this.setState('hurt'); }
  }
  knock(x, y) { const m = this.D.superArmor ? 0.35 : 1; this.knockX += x * m; this.knockY += y * m; }
  stun(t) { this.stunT = Math.max(this.stunT, t); releaseToken(this); this.setState('chase'); }
  stagger(t) { this.stun(t); }
  breakGuard() { this.guarding = false; this.guardBroken = 3; this.stun(1.2); sfx('break'); }
  die(o = {}) {
    this.dead = true; this.hp = 0; this.solid = false; releaseToken(this); this.deadT = 0; sfx('enemyDie'); fx.burst(this.x, this.y - 8, 10, { col: ['#3a3640', '#6a1a22'], life: 0.5 });
    if (game.player?.lockTarget === this) game.player.setLock(null);
    events.emit('enemy-killed', { e: this, type: this.type, level: this.level, xp: this.xp, respawned: this.respawned, enc: this.enc, boss: this.isBoss });
  }
  draw(ctx, cx, cy) {
    if (this.hidden && this.alpha < 0.2 && Math.random() < 0.97) { /* barely visible shimmer */ }
    super.draw(ctx, cx, cy);
    const x = Math.round(this.x - cx), y = Math.round(this.y - cy);
    if (this.guarding && !this.dead) { const fa = this.facing; const sx = x + Math.round(Math.cos(fa) * 7), sy = y - 12 + Math.round(Math.sin(fa) * 4); ctx.fillStyle = '#3a4a6a'; ctx.fillRect(sx - 4, sy - 6, 8, 11); ctx.fillStyle = '#8aa0c8'; ctx.fillRect(sx - 4, sy - 6, 8, 1); ctx.fillRect(sx - 1, sy - 4, 2, 6); }
    if (this.beam) { ctx.strokeStyle = 'rgba(95,209,138,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 14); ctx.lineTo(Math.round(this.beam.to.x - cx), Math.round(this.beam.to.y - cy - 14)); ctx.stroke(); }
    if (!this.dead && !this.isBoss && (this.hpShowT > 0 || this.elite) && this.alpha > 0.5) {
      const w = this.elite ? 20 : 16; ctx.fillStyle = '#000'; ctx.fillRect(x - w / 2 - 1, y - 33, w + 2, 4); ctx.fillStyle = '#3a1418'; ctx.fillRect(x - w / 2, y - 32, w, 2);
      ctx.fillStyle = this.elite ? '#ffb347' : '#e0484f'; ctx.fillRect(x - w / 2, y - 32, Math.max(0, Math.round(w * this.hp / this.maxHp)), 2);
      if (this.elite) { ctx.fillStyle = '#ffb347'; ctx.fillRect(x - 1, y - 37, 3, 3); }
    }
    if (this.stunT > 0) { for (let i = 0; i < 3; i++) { const a = game.time * 5 + i * 2.1; ctx.fillStyle = '#ffd060'; ctx.fillRect(x + Math.round(Math.cos(a) * 6), y - 31 + Math.round(Math.sin(a) * 2), 2, 2); } }
  }
}
