// BOSS SYSTEM — pattern-based bosses with learnable telegraphs, phases, weaknesses, arena changes.
import { Enemy } from './enemy.js';
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { BOSSES } from '../data/bosses.js';
import { BOSS_LOOKS } from '../data/characters.js';
import { ENEMIES } from '../data/enemies.js';
import { hitPlayer, diff, releaseToken } from '../systems/combat.js';
import { Projectile } from './projectile.js';
import { fx } from '../world/fx.js';
import { lighting } from '../world/lighting.js';
import { camera } from '../core/camera.js';
import { sfx, playMusic } from '../core/audio.js';
import { angle, angDiff, dist, rand, pick, clamp } from '../core/util.js';

// register boss pseudo-types so Enemy can read stats
for (const id in BOSSES) { const B = BOSSES[id]; ENEMIES['boss_' + id] = { name: B.name, look: B.look, ai: 'boss', hp: B.hp, atk: B.atk, def: B.def, speed: B.speed, xp: B.xp, money: [B.money, B.money], r: B.r, range: 24, windup: 0.5, cd: [1, 1], poise: 999, superArmor: true, aggro: 999 }; }

export class Boss extends Enemy {
  constructor(id, x, y) {
    const B = BOSSES[id]; super('boss_' + id, B.level, x, y, { hpMul: 1 });
    this.B = B; this.id = id; this.isBoss = true; this.immovable = true; this.look = BOSS_LOOKS[B.look];
    this.maxHp = Math.round(B.hp * (1 + 0.04 * (B.level - 1)) * diff().hp); this.hp = this.maxHp; this.atk = B.atk * (1 + 0.05 * (B.level - 1)); this.def = B.def + B.level;
    this.phase = 0; this.mv = null; this.cd = 1.5; this.queue = []; this.aggroed = true; this.adds = []; this.invuln = false; this.shots = 0; this.light = null; this.started = false;
    this.arena = { x, y, r: 150 };
  }
  get ph() { return this.B.phases[this.phase]; }
  start() { this.started = true; this.applyPhase(true); }
  applyPhase(first = false) {
    const ph = this.ph; this.speed = this.B.speed * (ph.speedMul || 1) * (0.9 + diff().aggr * 0.1);
    if (ph.look) this.look = BOSS_LOOKS[ph.look];
    if (ph.music) playMusic(ph.music, first ? 1 : 0.8);
    if (ph.light) lighting.set(ph.light.dark, ph.light.tint);
    lighting.blackout = !!ph.blackout; this.vulnBase = ph.vuln || 1; this.vulnMul = this.vulnBase;
    this.light = ph.aura ? { x: this.x, y: this.y - 10, r: 50, col: ph.aura, a: 0.7, keep: true, flicker: 0.15 } : null;
    events.emit('boss-phase', { boss: this, phase: this.phase, name: ph.name, first });
  }
  update(dt) {
    if (this.dead) { this.baseUpdate(dt); this.pose = 'hurt'; return; }
    if (!this.started) { this.baseUpdate(dt); this.pose = 'idle'; this.animate(dt, false); return; }
    if (this.light) { this.light.x = this.x; this.light.y = this.y - 10; }
    super.update(dt);
    // keep player inside arena (soft wall)
    const P = game.player; if (P && !this.dead) { const d = dist(P.x, P.y, this.arena.x, this.arena.y); if (d > this.arena.r) { const a = angle(this.arena.x, this.arena.y, P.x, P.y); P.x = this.arena.x + Math.cos(a) * this.arena.r; P.y = this.arena.y + Math.sin(a) * this.arena.r; } }
    if (this.ph.aura && Math.random() < 0.35 && !this.dead) fx.burst(this.x + rand(-6, 6), this.y - rand(0, 20), 1, { col: [this.ph.aura, '#ff8a90'], life: 0.5, up: 25, grav: -30, min: 2, max: 8, glow: true });
  }
  think(dt, d, pa) {
    if (this.invuln) { this.pose = 'victory'; return; }
    if (this.mv) return this.runMove(dt, d, pa);
    this.cd -= dt;
    // idle: approach / circle
    if (d > 50) this.walkTo(pa, this.speed * 0.7, dt); else { this.walkTo(pa + Math.PI / 2, this.speed * 0.35, dt); }
    this.faceP(pa);
    if (this.cd <= 0) {
      if (!this.queue.length) { this.queue = [...this.ph.moves]; if (diff().bossExtra && this.B.extra) this.queue.push(...this.B.extra); this.queue.sort(() => Math.random() - 0.5); }
      let m = this.queue.shift();
      if (m === 'combo' && d > 90) m = pick(['charge', 'dash', 'teleport'].filter((x) => this.ph.moves.includes(x))) || 'combo';
      this.startMove(m, pa);
    }
  }
  tele(t) { return t * diff().tele; }
  startMove(type, pa) { this.mv = { type, t: 0, step: 0, a: pa, n: 0 }; this.flashT = 0.08; }
  endMove() { this.mv = null; this.cd = (this.ph.cd || 1) * rand(0.8, 1.2) / diff().aggr; this.pose = 'idle'; }
  vulnerable(t, txt) { this.mv = { type: 'stunned', t: 0, dur: t }; this.vulnMul = this.vulnBase * 1.5; fx.text(this.x, this.y - 40, txt, '#ffd060'); this.stunT = 0; }
  runMove(dt, d, pa) {
    const m = this.mv; m.t += dt; const P = game.player;
    switch (m.type) {
      case 'stunned': this.pose = 'hurt'; if (Math.random() < 0.15) fx.burst(this.x, this.y - 30, 1, { col: '#ffd060', life: 0.4, up: 6, grav: 0 }); if (m.t >= m.dur) { this.vulnMul = this.vulnBase; this.endMove(); } return;
      case 'combo': {
        const W = this.tele(0.38);
        if (m.step === 0) { this.walkTo(pa, this.speed * 1.2, dt); this.faceP(pa); if (d < 30 || m.t > 1.4) { m.step = 1; m.t = 0; this.showEmote('!', W); } return; }
        this.pose = m.t < W ? 'block' : 'attack'; if (m.t < W) this.faceP(pa);
        if (m.t >= W && !m.hit) { m.hit = true; sfx('swing'); this.move(Math.cos(this.facing) * 10, Math.sin(this.facing) * 10); const a = angle(this.x, this.y, P.x, P.y); if (dist(this.x, this.y, P.x, P.y) < 34 && Math.abs(angDiff(this.facing, a)) < 1.3) hitPlayer(this, 1, { knock: 140 }); }
        if (m.t >= W + 0.22) { m.n++; m.hit = false; m.t = 0; if (m.n >= 3) this.endMove(); else this.showEmote('!', W); }
        return;
      }
      case 'charge': {
        const W = this.tele(0.75);
        if (m.step === 0) { m.a = angle(this.x, this.y, P.x, P.y); m.line = fx.tele('line', this.x, this.y - 4, { ang: m.a, len: 220, w: 14, time: W }); m.step = 1; sfx('alert'); }
        if (m.step === 1) { this.pose = 'block'; this.faceP(m.a); if (m.t >= W) { m.step = 2; m.t = 0; sfx('swingHeavy'); } return; }
        if (m.step === 2) {
          this.pose = 'attack'; const sp = 330; const ox = this.x, oy = this.y; this.move(Math.cos(m.a) * sp * dt, Math.sin(m.a) * sp * dt);
          if (Math.random() < 0.6) fx.dust(this.x, this.y, 1);
          if (!m.hit && dist(this.x, this.y, P.x, P.y) < this.r + P.r + 6) { m.hit = true; hitPlayer(this, 1.4, { knock: 260 }); }
          const blocked = Math.hypot(this.x - ox, this.y - oy) < sp * dt * 0.4;
          if (blocked) { camera.shake(4, 0.3); sfx('boom'); fx.dust(this.x, this.y, 12); this.vulnerable(2.2, 'ATORDOADO!'); return; }
          if (m.t > 0.75) this.endMove();
        }
        return;
      }
      case 'dash': {
        const W = this.tele(0.38);
        if (m.step === 0) { m.a = angle(this.x, this.y, P.x, P.y); fx.tele('line', this.x, this.y - 4, { ang: m.a, len: 160, w: 8, time: W, col: '#e0e6f0' }); m.step = 1; m.t = 0; }
        if (m.step === 1) { this.pose = 'block'; this.faceP(m.a); if (m.t >= W) { m.step = 2; m.t = 0; sfx('dodge'); } return; }
        if (m.step === 2) { this.pose = 'attack'; this.move(Math.cos(m.a) * 420 * dt, Math.sin(m.a) * 420 * dt); fx.burst(this.x, this.y - 10, 1, { col: this.ph.aura || '#c0c8d8', life: 0.25, up: 0, grav: 0, min: 0, max: 4 }); if (!m.hit && dist(this.x, this.y, P.x, P.y) < this.r + P.r + 6) { m.hit = true; hitPlayer(this, 1.1, { knock: 160 }); } if (m.t > 0.36) { m.n++; m.hit = false; m.step = 0; if (m.n >= (this.phase ? 3 : 2)) { this.endMove(); if (this.id === 'navalha') this.vulnerable(1.4, 'OFEGANTE!'); } } }
        return;
      }
      case 'slam': {
        const W = this.tele(0.95);
        if (m.step === 0) { m.p = { x: P.x, y: P.y }; fx.tele('circle', m.p.x, m.p.y, { r: 36, time: W }); m.step = 1; this.pose = 'victory'; }
        if (m.step === 1 && m.t > W * 0.6) { this.alpha = Math.max(0.2, this.alpha - dt * 5); this.z = Math.min(40, this.z + dt * 200); }
        if (m.step === 1 && m.t >= W) { this.x = m.p.x; this.y = m.p.y; this.z = 0; this.alpha = 1; camera.shake(4, 0.3); sfx('boom'); fx.dust(this.x, this.y, 16); fx.tele('ring', this.x, this.y, { r: 44, time: 0.35, col: '#ffd0a0' }); if (dist(this.x, this.y, P.x, P.y) < 38) hitPlayer(this, 1.5, { knock: 220 }); m.step = 2; m.t = 0; }
        if (m.step === 2) { this.pose = 'heavy'; this.frame = 1; if (m.t > 0.6) this.endMove(); }
        return;
      }
      case 'quake': {
        const W = this.tele(0.6);
        if (m.step === 0) { this.pose = 'heavy'; this.frame = 0; fx.tele('circle', this.x, this.y, { r: 20, time: W, col: '#ffb347' }); m.step = 1; }
        if (m.step === 1 && m.t >= W) { m.step = 2; m.t = 0; camera.shake(3, 0.5); sfx('boom'); m.cx = this.x; m.cy = this.y; fx.tele('ring', m.cx, m.cy, { r: 130, time: 0.8, col: '#ffb347' }); }
        if (m.step === 2) { this.frame = 1; const R = (m.t / 0.8) * 130; const pd = dist(m.cx, m.cy, P.x, P.y); if (!m.hit && Math.abs(pd - R * 1) < 8 && P.state !== 'dodge') { m.hit = true; hitPlayer(this, 1.2, { knock: 200, unblockable: true }); } if (m.t > 0.85) this.endMove(); }
        return;
      }
      case 'fan': case 'ring': {
        const W = this.tele(m.type === 'fan' ? 0.5 : 0.7);
        if (m.step === 0) { this.showEmote('!', W); m.step = 1; this.pose = 'block'; }
        if (m.step === 1 && m.t >= W) {
          const pj = this.B.projectile; const n = m.type === 'fan' ? (this.phase ? 7 : 5) : (this.phase ? 16 : 12); const base = angle(this.x, this.y, P.x, P.y);
          for (let i = 0; i < n; i++) { const a = m.type === 'fan' ? base + (i - (n - 1) / 2) * 0.22 : (i / n) * Math.PI * 2 + m.n * 0.13; game.region.add(new Projectile(this, this.x, this.y - 2, a, m.type === 'fan' ? 170 : 120, 0.7, { style: pj.style, col: pj.col, life: 2.6 })); }
          sfx('shot'); m.n++; m.t = 0; this.pose = 'attack';
          if (m.n >= (m.type === 'ring' && this.phase ? 2 : 1)) { m.step = 2; }
        }
        if (m.step === 2 && m.t > 0.4) this.endMove();
        return;
      }
      case 'snipe': {
        const W = this.tele(1.0);
        if (m.step === 0) { m.line = fx.tele('line', this.x, this.y - 8, { ang: pa, len: 260, w: 2, time: W + 0.25, col: '#ff2a3a' }); m.step = 1; sfx('alert'); }
        if (m.step === 1) { this.pose = 'block'; if (m.t < W) { m.line.ang = angle(this.x, this.y - 8, P.x, P.y - 8); m.line.x = this.x; m.line.y = this.y - 8; this.faceP(pa); } if (m.t >= W + 0.25) { const a = m.line.ang; game.region.add(new Projectile(this, this.x, this.y - 2, a, 420, 1.6, { style: 'bullet', col: '#ff4a55', life: 1.5, r: 3 })); sfx('shot'); camera.shake(2, 0.1); m.step = 2; m.t = 0; this.shots++; } }
        if (m.step === 2 && m.t > 0.35) { this.endMove(); if (this.id === 'corvo' && this.shots >= 3) { this.shots = 0; this.vulnerable(2.6, 'RECARREGANDO!'); } }
        return;
      }
      case 'teleport': {
        const W = this.tele(0.4);
        if (m.step === 0) { fx.burst(this.x, this.y - 10, 14, { col: [this.ph.aura || '#2a2a3a', '#000'], life: 0.5, up: 10, grav: 0 }); this.alpha = 0; this.solid = false; m.step = 1; sfx('dodge'); }
        if (m.step === 1 && m.t > 0.45) { const back = P.facingAngle() + Math.PI + rand(-0.6, 0.6); let nx = P.x + Math.cos(back) * 22, ny = P.y + Math.sin(back) * 22; const w = game.region.nearestWalkable(nx, ny); this.x = w.x; this.y = w.y; this.alpha = 1; this.solid = true; fx.burst(this.x, this.y - 10, 10, { col: [this.ph.aura || '#2a2a3a', '#000'], life: 0.4, up: 10, grav: 0 }); this.faceP(angle(this.x, this.y, P.x, P.y)); this.showEmote('!', W); m.step = 2; m.t = 0; }
        if (m.step === 2) { this.pose = 'block'; if (m.t >= W) { this.pose = 'attack'; sfx('swing'); const a = angle(this.x, this.y, P.x, P.y); if (dist(this.x, this.y, P.x, P.y) < 36 && Math.abs(angDiff(this.facing, a)) < 1.4) hitPlayer(this, 1.2, { knock: 160 }); m.step = 3; m.t = 0; } }
        if (m.step === 3 && m.t > 0.25) { this.endMove(); if (this.id === 'cinza') this.vulnerable(1.0, 'EXPOSTO!'); }
        return;
      }
      case 'summon': {
        if (m.step === 0) { this.pose = 'victory'; sfx('roar'); m.step = 1; this.adds = this.adds.filter((a) => !a.dead); }
        if (m.step === 1 && m.t > 0.6) {
          if (this.adds.length < 3) for (const t of this.ph.summon || ['capanga']) { const a = rand(0, Math.PI * 2); const w = game.region.nearestWalkable(this.x + Math.cos(a) * 40, this.y + Math.sin(a) * 40); const e = new Enemy(t, Math.max(1, this.level - 2), w.x, w.y, { enc: 'boss-add' }); e.aggroed = true; e.state = 'chase'; e.summoned = true; game.region.add(e); this.adds.push(e); fx.burst(w.x, w.y - 8, 10, { col: '#3a3640', life: 0.5 }); }
          this.endMove();
        }
        return;
      }
      case 'clones': {
        if (m.step === 0) { this.pose = 'victory'; m.step = 1; sfx('roar'); }
        if (m.step === 1 && m.t > 0.5) { for (let i = 0; i < 2; i++) { const a = rand(0, Math.PI * 2); const w = game.region.nearestWalkable(this.x + Math.cos(a) * 30, this.y + Math.sin(a) * 30); const c = new Enemy('sombra', this.level - 4, w.x, w.y, { enc: 'boss-add', hpMul: 0.25 }); c.look = this.look; c.aggroed = true; c.state = 'chase'; c.cd = rand(0.3, 1.2); c.summoned = true; c.clone = true; c.xp = 0; game.region.add(c); fx.burst(w.x, w.y - 10, 10, { col: '#2a0a10', life: 0.5 }); } this.endMove(); }
        return;
      }
      case 'rain': {
        if (m.step === 0) { this.pose = 'victory'; m.step = 1; m.n = 0; m.next = 0; }
        if (m.step === 1) {
          m.next -= dt;
          if (m.next <= 0 && m.n < (this.phase ? 7 : 5)) { m.n++; m.next = 0.22; const p = { x: P.x + rand(-30, 30), y: P.y + rand(-20, 20) }; const W = this.tele(0.85); fx.tele('circle', p.x, p.y, { r: 22, time: W, col: this.ph.aura || '#ffb347' }); setTimeout(() => { if (this.dead || !game.region) return; camera.shake(1.5, 0.1); sfx('boom'); fx.burst(p.x, p.y - 4, 10, { col: [this.ph.aura || '#ffb347', '#fff'], life: 0.4, glow: true }); if (dist(p.x, p.y, P.x, P.y) < 22) hitPlayer(this, 0.9, { knock: 120, unblockable: true }); }, W * 1000); }
          if (m.n >= (this.phase ? 7 : 5) && m.next <= -0.6) this.endMove();
        }
        return;
      }
    }
    this.endMove();
  }
  takeDamage(dmg, o = {}) {
    if (this.dead || this.invuln) return;
    if (this.B.backstab && o.from) { const a = angle(this.x, this.y, o.from.x, o.from.y); if (Math.abs(angDiff(this.facing, a)) > 2.0) { dmg *= this.B.backstab; fx.text(this.x, this.y - 44, 'PELAS COSTAS!', '#ffd060'); } }
    this.hp -= dmg; this.hpShowT = 3; this.flashT = 0.08;
    if (o.counter && this.mv && this.mv.type === 'combo') { this.vulnerable(0.9, 'DESEQUILIBRADO!'); }
    if (this.hp <= 0) { this.hp = 0; return this.defeat(); }
    const next = this.B.phases[this.phase + 1];
    if (next && this.hp / this.maxHp <= next.at) this.phaseUp();
  }
  phaseUp() {
    this.phase++; this.invuln = true; this.mv = null; this.queue = []; releaseToken(this);
    sfx('roar'); fx.flash('#ff3344', 0.6); camera.shake(5, 0.6);
    fx.burst(this.x, this.y - 10, 30, { col: ['#ff3344', '#000', '#fff'], min: 40, max: 120, life: 0.7, glow: true });
    for (const e of game.region.entities) if (e.kind === 'enemy' && e.summoned && !e.dead) e.knock(rand(-100, 100), rand(-100, 100));
    const P = game.player; const a = angle(this.x, this.y, P.x, P.y); P.knockX = Math.cos(a) * 220; P.knockY = Math.sin(a) * 220;
    setTimeout(() => { this.invuln = false; this.applyPhase(); this.cd = 0.8; }, 1600);
  }
  stun() { } stagger(t) { if (this.mv && this.mv.type !== 'stunned') { this.vulnerable(Math.min(t, 0.8), 'BLOQUEADO!'); } }
  knock(x, y) { this.knockX += x * 0.08; this.knockY += y * 0.08; }
  breakGuard() { }
  defeat() {
    this.dead = true; this.solid = false; this.mv = null; this.light = null; lighting.blackout = false; releaseToken(this);
    for (const e of game.region.entities) if (e.kind === 'enemy' && e.summoned && !e.dead) e.die({});
    sfx('roar'); fx.flash('#fff', 0.9); camera.shake(6, 0.8); game.timeScale = 0.25; setTimeout(() => (game.timeScale = 1), 1400);
    fx.burst(this.x, this.y - 10, 40, { col: ['#fff', '#ffd060', '#ff8fc0'], min: 30, max: 140, life: 1, glow: true });
    if (game.player?.lockTarget === this) game.player.setLock(null);
    events.emit('boss-defeated', { boss: this, id: this.id });
  }
  update2() { }
  draw(ctx, cx, cy) {
    if (this.dead) { this.pose = 'hurt'; this.alpha = 1; } // stays on the floor kneeling for the cutscene
    super.draw(ctx, cx, cy);
  }
}
