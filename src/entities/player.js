// PLAYER SYSTEM — Gui: movement, combos, heavy, dodge (i-frames), block/parry/counter, skills, ultimates.
import { Entity } from './entity.js';
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { input, setInteract, setCooldown, setBtnState } from '../core/input.js';
import { stats, rank, defReduction } from '../systems/progression.js';
import { hitEnemy, selectTarget, enemiesNear, diff } from '../systems/combat.js';
import { SKILLS } from '../data/skills.js';
import { GUI_SKINS } from '../data/characters.js';
import { fx } from '../world/fx.js';
import { camera } from '../core/camera.js';
import { sfx } from '../core/audio.js';
import { angle, angDiff, dist, clamp, rand } from '../core/util.js';
import { S } from '../core/state.js';

const LIGHT = [{ m: 1.0, t: [0.05, 0.08, 0.15], reach: 20, arc: 1.1, push: 30 }, { m: 1.0, t: [0.05, 0.08, 0.15], reach: 20, arc: 1.1, push: 30 }, { m: 1.25, t: [0.07, 0.09, 0.2], reach: 22, arc: 1.3, push: 50 }];

export class Player extends Entity {
  constructor() {
    super(0, 0); this.kind = 'player'; this.r = 5;
    const s = stats(); const d = game.data.player;
    this.hp = Math.min(d.hp, s.maxHp); this.energy = Math.min(d.energy, s.maxEn); this.ult = d.ult || 0;
    this.state = 'idle'; this.stateT = 0; this.combo = 0; this.comboWin = 0; this.hitSet = new Set();
    this.dodgeCd = 0; this.iframes = 0; this.blockT = 0; this.cds = {}; this.buffs = {}; this.nextCrit = false; this.oath = 0;
    this.aim = Math.PI / 2; this.lockTarget = null; this.comboCount = 0; this.comboT = 0; this.knockX = 0; this.knockY = 0;
    this.slashT = 0; this.slashAng = 0; this.slashR = 20; this.cine = false; this.stepT = 0; this.moveDirX = 0; this.moveDirY = 1;
    this.skill = null; this.skillT = 0; this.finisher = false;
  }
  get look() { return GUI_SKINS[game.data.player.skin] || GUI_SKINS.casual; }
  set look(v) { }
  ultimateId() { return game.data.player.ultimate; }
  facingAngle() { return this.aim; }
  heal(n, silent = false) { const m = stats().maxHp; const before = this.hp; this.hp = Math.min(m, this.hp + n); if (!silent && this.hp > before) { fx.num(this.x, this.y - 26, '+' + Math.round(this.hp - before), '#5fd18a'); } }
  setState(s) { this.state = s; this.stateT = 0; }

  update(dt) {
    this.baseUpdate(dt);
    const s = stats(); const ctl = game.state.playerControl && !this.cine;
    // timers
    this.stateT += dt; this.dodgeCd = Math.max(0, this.dodgeCd - dt); this.iframes = Math.max(0, this.iframes - dt); this.comboWin = Math.max(0, this.comboWin - dt); this.slashT = Math.max(0, this.slashT - dt);
    for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    for (const k in this.buffs) { this.buffs[k].t -= dt; if (this.buffs[k].t <= 0) delete this.buffs[k]; }
    if (this.oath > 0) { this.oath -= dt; if (Math.random() < 0.3) fx.burst(this.x, this.y - 10, 1, { col: ['#ff8fc0', '#ffd060'], life: 0.5, up: 20, grav: -20, glow: true }); }
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.comboCount = 0; }
    if (game.state.base !== S.TITLE) this.energy = Math.min(s.maxEn, this.energy + s.enRegen * diff().regen * dt);
    // out of combat slow HP regen (exploration only)
    if (game.state.base === S.EXPLORATION && this.state !== 'dead') this.hp = Math.min(s.maxHp, this.hp + s.maxHp * 0.012 * dt);
    if (this.lockTarget && (this.lockTarget.dead || this.lockTarget.remove || dist(this.x, this.y, this.lockTarget.x, this.lockTarget.y) > 240)) this.setLock(null);

    if (this.state === 'dead') { this.pose = 'dead'; return; }
    if (!ctl) { this.updateCine(dt); this.updateHud(s); return; }

    // knockback decay
    if (this.knockX || this.knockY) { this.move(this.knockX * dt, this.knockY * dt); this.knockX *= Math.pow(0.002, dt); this.knockY *= Math.pow(0.002, dt); if (Math.abs(this.knockX) + Math.abs(this.knockY) < 4) this.knockX = this.knockY = 0; }

    const mv = input.move; const moving = mv.mag > 0.05;
    if (moving) { this.moveDirX = mv.x; this.moveDirY = mv.y; }
    switch (this.state) {
      case 'idle': case 'walk': {
        const sp = s.speed * (0.45 + 0.55 * mv.mag) * (this.buffs.slow ? 0.6 : 1);
        this.vx = mv.x * sp; this.vy = mv.y * sp;
        if (moving) { this.move(this.vx * dt, this.vy * dt); this.aim = Math.atan2(mv.y, mv.x); this.setDirFromVec(mv.x, mv.y); this.state = 'walk'; this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.32; if (Math.random() < 0.5) fx.dust(this.x, this.y, 1); } }
        else { this.vx = this.vy = 0; this.state = 'idle'; }
        if (this.lockTarget) { this.aim = angle(this.x, this.y, this.lockTarget.x, this.lockTarget.y); if (!moving) this.setDirFromVec(Math.cos(this.aim), Math.sin(this.aim)); }
        this.pose = moving ? 'walk' : 'idle'; this.animate(dt, moving, 0.55 + mv.mag * 0.6);
        this.handleActions(s);
        break;
      }
      case 'attack': this.updateAttack(dt, s); break;
      case 'heavy': this.updateHeavy(dt, s); break;
      case 'dodge': {
        const t = this.stateT, D = 0.28; const sp = s.speed * 2.9 * (1 - t / D * 0.6);
        this.move(Math.cos(this.dodgeAng) * sp * dt, Math.sin(this.dodgeAng) * sp * dt); this.pose = 'dodge';
        if (t >= D) { this.setState('idle'); if (input.down('block')) this.startBlock(); }
        break;
      }
      case 'block': {
        this.pose = 'block'; this.blockT += dt; this.vx = this.vy = 0;
        if (moving) { this.move(mv.x * s.speed * 0.3 * dt, mv.y * s.speed * 0.3 * dt); }
        if (this.lockTarget) this.aim = angle(this.x, this.y, this.lockTarget.x, this.lockTarget.y); else if (moving) this.aim = Math.atan2(mv.y, mv.x);
        this.setDirFromVec(Math.cos(this.aim), Math.sin(this.aim));
        if (!input.down('block')) this.setState('idle');
        if (input.pressed('dodge') && this.dodgeCd <= 0) this.startDodge(s);
        break;
      }
      case 'hurt': { this.pose = 'hurt'; if (this.stateT > 0.28) this.setState('idle'); break; }
      case 'skill': this.updateSkill(dt, s); break;
    }
    this.updateInteract();
    this.updateHud(s);
  }

  updateCine(dt) {
    // cutscene/dialogue driven: move toward cine target if set
    if (this.cineTarget) {
      const t = this.cineTarget; const d = dist(this.x, this.y, t.x, t.y);
      t.t = (t.t || 0) + dt; if (d < 2 || t.t > 8) { this.cineTarget = null; this.pose = 'idle'; t.done?.(); }
      else { const sp = Math.min(d, (t.speed || 60) * dt); const a = angle(this.x, this.y, t.x, t.y); this.x += Math.cos(a) * sp; this.y += Math.sin(a) * sp; this.setDirFromVec(Math.cos(a), Math.sin(a)); this.pose = 'walk'; this.animate(dt, true, 0.9); }
    } else if (this.pose === 'walk') this.pose = 'idle';
    setInteract(null);
  }

  handleActions(s) {
    const P = game.data.player;
    if (input.pressed('lock')) this.toggleLock();
    if (input.pressed('dodge') && this.dodgeCd <= 0) return this.startDodge(s);
    if (input.down('block')) return this.startBlock();
    if (input.buffered('attack')) return this.startAttack(0, s);
    if (input.buffered('heavy')) return this.startHeavy(s, false);
    if (input.pressed('skill1')) return this.useSkill(P.slots[0], 'skill1', s);
    if (input.pressed('skill2')) return this.useSkill(P.slots[1], 'skill2', s);
    if (input.pressed('ult')) return this.useUlt(s);
    if (input.pressed('interact') && this.focus) { const f = this.focus; input.consume('interact'); f.interact.fn(f); }
  }

  autoAim(range = 70) {
    const st = game.settings; if (!st.autoTarget && !this.lockTarget) return null;
    const t = selectTarget(this, range); if (!t) return null;
    const a = angle(this.x, this.y, t.x, t.y);
    const mvMag = input.move.mag; const want = mvMag > 0.3 ? Math.atan2(input.move.y, input.move.x) : this.aim;
    if (this.lockTarget || Math.abs(angDiff(want, a)) < 0.6 + st.aimAssist * 1.6) { this.aim = a; this.setDirFromVec(Math.cos(a), Math.sin(a)); return t; }
    return null;
  }

  // ---------- light combo ----------
  startAttack(step, s) {
    if (input.move.mag > 0.3 && !this.lockTarget) this.aim = Math.atan2(input.move.y, input.move.x);
    const t = this.autoAim(); this.setDirFromVec(Math.cos(this.aim), Math.sin(this.aim));
    this.combo = step; this.setState('attack'); this.hitSet.clear(); this.pose = 'attack'; this.queued = null;
    // lunge to close distance on target
    this.lunge = t ? clamp(dist(this.x, this.y, t.x, t.y) - (t.r + 14 + s.range), 0, 16) : 4;
    sfx('swing');
  }
  updateAttack(dt, s) {
    const A = LIGHT[this.combo]; const sp = s.atkSpeed; const [st, ac, rc] = A.t.map((x) => x / sp); const t = this.stateT;
    if (t < st + ac && this.lunge > 0) { const d = Math.min(this.lunge, 160 * dt); this.lunge -= d; this.move(Math.cos(this.aim) * d, Math.sin(this.aim) * d); }
    if (t >= st && t < st + ac) { this.swingHit(A.reach + s.range, A.arc, A.m, { push: A.push }); if (this.slashT <= 0) { this.slashT = 0.12; this.slashAng = this.aim; this.slashR = A.reach + s.range; this.slashCol = '#fff'; } }
    if (input.pressed('attack')) this.queued = 'attack'; if (input.pressed('heavy')) this.queued = 'heavy'; if (input.pressed('dodge')) this.queued = 'dodge';
    if (t >= st + ac * 0.6) {
      // cancel windows
      if (this.queued === 'dodge' && this.dodgeCd <= 0) return this.startDodge(s);
      if (this.queued === 'attack' && this.combo < 2) return this.startAttack(this.combo + 1, s);
      if (this.queued === 'heavy') return this.startHeavy(s, this.combo === 2);
    }
    if (t >= st + ac + rc) { this.setState('idle'); this.comboWin = 0.3; if (this.queued === 'attack') { this.startAttack(this.combo < 2 ? this.combo + 1 : 0, s); } }
  }
  swingHit(reach, arc, mult, opts = {}) {
    for (const e of enemiesNear(this.x, this.y, reach + 14)) {
      if (this.hitSet.has(e)) continue;
      const a = angle(this.x, this.y - 4, e.x, e.y - 6); const d = dist(this.x, this.y, e.x, e.y) - e.r;
      if (d <= reach && Math.abs(angDiff(this.aim, a)) <= arc) {
        this.hitSet.add(e); const r = hitEnemy(e, mult, opts);
        if (r && !r.blocked) { const kb = opts.push || 30; e.knock(Math.cos(a) * kb * 3, Math.sin(a) * kb * 3); if (opts.stun) e.stun(opts.stun); }
      }
    }
    // breakable props (secret walls) — heavy attacks only
    if (opts.heavy && game.region) for (const p of game.region.props) if (p.P.breakable && dist(this.x, this.y, p.x, p.y - 6) < reach + 14) { events.emit('break-prop', { p }); }
  }

  // ---------- heavy / finisher ----------
  startHeavy(s, finisher) {
    if (input.move.mag > 0.3 && !this.lockTarget) this.aim = Math.atan2(input.move.y, input.move.x);
    this.autoAim(80); this.setDirFromVec(Math.cos(this.aim), Math.sin(this.aim));
    this.setState('heavy'); this.hitSet.clear(); this.finisher = finisher; this.frame = 0; this.pose = 'heavy';
  }
  updateHeavy(dt, s) {
    const sp = s.atkSpeed; const wind = (this.finisher ? 0.12 : 0.24) / sp, act = 0.1, rec = 0.3 / sp; const t = this.stateT;
    this.pose = 'heavy'; this.frame = t < wind ? 0 : 1;
    if (t < wind && Math.random() < 0.4) fx.burst(this.x, this.y - 12, 1, { col: this.finisher ? '#ffd060' : '#ff8fc0', life: 0.25, up: 5, grav: 0, min: 5, max: 15, glow: true });
    if (t >= wind && t < wind + act) {
      if (this.slashT <= 0) { sfx('swingHeavy'); this.slashT = 0.18; this.slashAng = this.aim; this.slashR = 26 + s.range; this.slashCol = this.finisher ? '#ffd060' : '#ff9cc2'; this.move(Math.cos(this.aim) * 6, Math.sin(this.aim) * 6); }
      const m = this.finisher ? s.finisherMul : 1.8;
      this.swingHit(26 + s.range, 1.4, m, { heavy: true, guardBreak: true, push: this.finisher ? 90 : 60, stun: this.finisher && rank('c_combo') ? 0.8 : 0, finisher: this.finisher });
    }
    if (input.pressed('dodge') && t > wind + act && this.dodgeCd <= 0) return this.startDodge(s);
    if (t >= wind + act + rec) this.setState('idle');
  }

  // ---------- dodge / block ----------
  startDodge(s) {
    const mv = input.move; this.dodgeAng = mv.mag > 0.2 ? Math.atan2(mv.y, mv.x) : this.aim + Math.PI;
    if (mv.mag > 0.2) this.setDirFromVec(mv.x, mv.y);
    this.setState('dodge'); this.iframes = s.iframes; this.dodgeCd = s.dodgeCd; sfx('dodge'); fx.dust(this.x, this.y, 5); input.vibrate(6);
  }
  startBlock() { this.setState('block'); this.blockT = 0; }

  // ---------- damage intake ----------
  receiveHit(raw, src, opts = {}) {
    if (this.state === 'dead' || this.ultInvuln > 0) return 'none';
    const s = stats();
    if (this.state === 'dodge' || this.iframes > 0) {
      if (this.state === 'dodge' && s.perfectDodge && this.stateT < 0.14 && !this.perfectCd) { this.perfectCd = true; setTimeout(() => (this.perfectCd = false), 1500); game.timeScale = 0.35; setTimeout(() => (game.timeScale = 1), 650); this.nextCrit = true; fx.text(this.x, this.y - 30, 'ESQUIVA PERFEITA', '#8fd0ff'); sfx('parry'); }
      return 'dodged';
    }
    const a = angle(this.x, this.y, src.x, src.y);
    const front = Math.abs(angDiff(this.aim, a)) < 1.4;
    if (this.state === 'block' && front && !opts.unblockable) {
      if (this.blockT <= s.parryWin) {
        // PERFECT PARRY -> counter
        sfx('parry'); fx.spark(src.x, src.y - 10, '#8fd0ff', 14); fx.text(this.x, this.y - 32, 'CONTRA-ATAQUE!', '#8fd0ff'); game.hitstop = 0.12; camera.shake(2, 0.15); input.vibrate(30);
        this.aim = a; this.setDirFromVec(Math.cos(a), Math.sin(a));
        if (!src.isProjectile && src.kind === 'enemy') { src.stagger?.(src.isBoss ? 0.7 : 1.3); hitEnemy(src, s.counterMul, { counter: true, forceCrit: true, guardBreak: true }); this.slashT = 0.15; this.slashAng = a; this.slashR = 24; this.slashCol = '#8fd0ff'; }
        this.ult = Math.min(100, this.ult + 8); this.energy = Math.min(s.maxEn, this.energy + 6);
        events.emit('parry', {}); this.setState('attack'); this.combo = 2; this.stateT = 0.15; this.pose = 'attack'; this.hitSet.clear();
        return 'parry';
      }
      const dmg = Math.max(1, Math.round(raw * 0.22 * (1 - defReduction(s.def)))); this.hp -= dmg; this.energy = Math.max(0, this.energy - 6);
      fx.num(this.x, this.y - 24, dmg, '#9aa3b8'); fx.spark(this.x + Math.cos(a) * 6, this.y - 10 + Math.sin(a) * 6, '#cfd6e6', 5); sfx('block'); this.knockX = -Math.cos(a) * 60; this.knockY = -Math.sin(a) * 60;
      if (this.energy <= 0) { this.setState('hurt'); fx.text(this.x, this.y - 30, 'GUARDA QUEBRADA', '#e0484f'); }
      if (this.hp <= 0) this.die();
      return 'block';
    }
    let dmg = raw * (1 - defReduction(s.def)) * (1 - s.dr); dmg = Math.max(1, Math.round(dmg * rand(0.92, 1.08)));
    this.hp -= dmg; fx.num(this.x, this.y - 24, dmg, '#ff6b74'); fx.blood(this.x, this.y - 10, a + Math.PI); this.flashT = 0.12;
    sfx('hurt'); camera.shake(2.5, 0.15); input.vibrate(35); this.ult = Math.min(100, this.ult + 3);
    this.knockX = -Math.cos(a) * (opts.knock || 120); this.knockY = -Math.sin(a) * (opts.knock || 120);
    this.iframes = 0.45; game.data.stats.damageTaken = (game.data.stats.damageTaken || 0) + dmg;
    if (this.hp <= 0) { this.die(); return 'hit'; }
    if (this.state !== 'skill') this.setState('hurt');
    if (opts.slow) this.buffs.slow = { v: 1, t: opts.slow };
    events.emit('player-hit', { dmg });
    return 'hit';
  }
  die() {
    if (this.protect) { this.hp = Math.max(1, this.hp); return; }
    if (this.state === 'dead') return; this.hp = 0; this.setState('dead'); this.pose = 'dead'; this.dead = false; // entity stays
    sfx('hurt'); game.timeScale = 0.4; setTimeout(() => (game.timeScale = 1), 900); camera.shake(4, 0.3);
    setTimeout(() => events.emit('player-dead'), 1300);
  }
  revive() { const s = stats(); this.hp = s.maxHp; this.energy = s.maxEn; this.setState('idle'); this.pose = 'idle'; this.iframes = 1.5; this.knockX = this.knockY = 0; this.buffs = {}; }

  // ---------- skills ----------
  useSkill(id, btn, s) {
    if (!id) { fx.text(this.x, this.y - 30, 'SEM HABILIDADE', '#9a96ad'); sfx('denied'); return; }
    const S = SKILLS[id]; if ((this.cds[id] || 0) > 0) { sfx('denied'); return; }
    if (this.energy < S.cost) { fx.text(this.x, this.y - 30, 'SEM ENERGIA', '#5aa7ff'); sfx('denied'); return; }
    this.energy -= S.cost; this.cds[id] = S.cd; this.skill = id; this.setState('skill'); this.hitSet.clear(); sfx('skill'); events.emit('skill', { id });
    const t = this.autoAim(id === 'a_passo' ? 160 : 90); this.skillTarget = t; this.skillHits = 0;
    if (id === 'a_folego') { this.heal(stats().maxHp * (0.2 + rank(id) * 0.08)); fx.burst(this.x, this.y - 10, 16, { col: ['#5fd18a', '#c0ffd8'], life: 0.7, up: 30, grav: -20, glow: true }); sfx('heal'); }
    if (id === 'a_intimidar') { for (const e of enemiesNear(this.x, this.y, 70)) if (!e.isBoss) { e.stun(1 + rank(id) * 0.6); e.showEmote('!', 1); } fx.tele('ring', this.x, this.y, { r: 70, time: 0.4, col: '#ffd060' }); camera.shake(2, 0.2); }
    if (id === 'a_passo' && t) { const a = angle(t.x, t.y, this.x, this.y) + Math.PI; const nx = t.x + Math.cos(a) * (t.r + 10), ny = t.y + Math.sin(a) * (t.r + 10); fx.burst(this.x, this.y - 10, 10, { col: '#3a2a5a', life: 0.4, up: 10, grav: 0 }); if (game.region.walkable(nx, ny)) { this.x = nx; this.y = ny; } this.aim = angle(this.x, this.y, t.x, t.y); this.setDirFromVec(Math.cos(this.aim), Math.sin(this.aim)); }
  }
  updateSkill(dt, s) {
    const id = this.skill, t = this.stateT, r = rank(id);
    if (id === 'u_porela' || id === 'u_tempestade' || id === 'u_juramento') return this.updateUlt(dt, s);
    switch (id) {
      case 'a_investida': {
        this.pose = 'attack'; const D = 0.22; if (t < D) { const sp = 380; this.move(Math.cos(this.aim) * sp * dt, Math.sin(this.aim) * sp * dt); this.iframes = Math.max(this.iframes, 0.05); fx.burst(this.x, this.y - 8, 1, { col: '#ff9cc2', life: 0.25, up: 0, grav: 0, min: 0, max: 5, glow: true }); this.swingHit(18, Math.PI, 1.4 + r * 0.4, { push: 70 }); }
        if (t > D + 0.15) this.setState('idle'); break;
      }
      case 'a_rajada': {
        this.pose = 'attack'; const n = Math.floor(t / 0.09);
        if (n > this.skillHits && n <= 6) { this.skillHits = n; this.hitSet.clear(); this.autoAim(); this.swingHit(22 + s.range, 1.2, 0.5 + r * 0.15, { push: 12 }); this.slashT = 0.07; this.slashAng = this.aim + (n % 2 ? 0.3 : -0.3); this.slashR = 20; this.slashCol = '#fff'; sfx('swing'); this.move(Math.cos(this.aim) * 2, Math.sin(this.aim) * 2); }
        if (t > 0.7) this.setState('idle'); break;
      }
      case 'a_giro': {
        this.pose = 'attack'; this.dir = [0, 1, 3, 2][Math.floor(t * 20) % 4];
        if (t > 0.08 && t < 0.3) { const save = this.aim; for (let k = 0; k < 4; k++) { this.aim = k * Math.PI / 2; this.swingHit(34 + s.range, Math.PI / 4 + 0.1, 1.2 + r * 0.3, { push: 90 }); } this.aim = save; if (this.slashT <= 0) { this.slashT = 0.25; this.slashAng = -99; this.slashR = 34 + s.range; this.slashCol = '#b07cff'; } }
        if (t > 0.45) this.setState('idle'); break;
      }
      case 'a_passo': { this.pose = 'attack'; if (t > 0.05 && t < 0.15) { this.swingHit(26 + s.range, 1.4, 1.8 + r * 0.4, { push: 60, forceCrit: false }); if (this.slashT <= 0) { this.slashT = 0.15; this.slashAng = this.aim; this.slashR = 26; this.slashCol = '#8d6bff'; } } if (t > 0.35) this.setState('idle'); break; }
      default: this.pose = 'victory'; if (t > 0.4) this.setState('idle');
    }
  }
  useUlt(s) {
    const id = this.ultimateId(); if (!id) { fx.text(this.x, this.y - 30, 'SEM ULTIMATE', '#9a96ad'); sfx('denied'); return; }
    if (this.ult < 100) { sfx('denied'); return; }
    this.ult = 0; this.skill = id; this.setState('skill'); this.hitSet.clear(); this.skillHits = 0; this.ultInvuln = 99;
    sfx('ult'); fx.flash('#ffd0e0', 0.6); camera.shake(3, 0.3); game.hitstop = 0.2; events.emit('ult', { id });
    fx.text(this.x, this.y - 36, SKILLS[id].name.toUpperCase(), '#ffd060');
  }
  updateUlt(dt, s) {
    const id = this.skill, t = this.stateT;
    if (id === 'u_porela') {
      this.pose = 'attack'; const n = Math.floor(t / 0.11);
      if (n > this.skillHits && n <= 8) {
        this.skillHits = n; this.hitSet.clear(); const tg = selectTarget(this, 90);
        if (tg) { const a = angle(tg.x, tg.y, this.x, this.y) + rand(-1.2, 1.2); const nx = tg.x + Math.cos(a) * (tg.r + 9), ny = tg.y + Math.sin(a) * (tg.r + 9); if (game.region.walkable(nx, ny)) { fx.burst(this.x, this.y - 10, 4, { col: '#ff8fc0', life: 0.3, up: 0, grav: 0, glow: true }); this.x = nx; this.y = ny; } this.aim = angle(this.x, this.y, tg.x, tg.y); this.setDirFromVec(Math.cos(this.aim), Math.sin(this.aim)); }
        this.swingHit(28, 1.6, 1.1, { push: 20, noCrit: false }); this.slashT = 0.09; this.slashAng = this.aim; this.slashR = 24; this.slashCol = '#ff8fc0'; sfx('hit');
      }
      if (t > 1.05 && !this.ultFin) { this.ultFin = true; this.hitSet.clear(); const save = this.aim; for (let k = 0; k < 8; k++) { this.aim = k * Math.PI / 4; this.swingHit(52, Math.PI / 8 + 0.05, 4.5, { heavy: true, guardBreak: true, push: 140, stun: 1.2 }); } this.aim = save; fx.tele('ring', this.x, this.y, { r: 60, time: 0.35, col: '#ff8fc0' }); fx.burst(this.x, this.y - 8, 30, { col: ['#ff8fc0', '#ffd060', '#fff'], min: 50, max: 140, life: 0.5, glow: true }); camera.shake(5, 0.35); fx.flash('#fff', 0.5); sfx('boom'); }
      if (t > 1.4) this.endUlt();
    } else if (id === 'u_tempestade') {
      this.pose = 'victory';
      if (t > 0.35 && !this.ultFin) { this.ultFin = true; this.hitSet.clear(); const save = this.aim; for (let k = 0; k < 8; k++) { this.aim = k * Math.PI / 4; this.swingHit(95, Math.PI / 8 + 0.05, 5.5, { heavy: true, guardBreak: true, push: 200, stun: 2.5 }); } this.aim = save; fx.tele('ring', this.x, this.y, { r: 100, time: 0.5, col: '#8fd0ff' }); fx.burst(this.x, this.y - 8, 40, { col: ['#8fd0ff', '#ffffff'], min: 60, max: 180, life: 0.6, glow: true }); camera.shake(6, 0.4); fx.flash('#cfe8ff', 0.7); sfx('boom'); }
      if (t > 0.8) this.endUlt();
    } else if (id === 'u_juramento') {
      this.pose = 'victory'; if (t > 0.5) { this.oath = 10; fx.hearts(this.x, this.y - 20, 10); this.endUlt(); }
    }
  }
  endUlt() { this.ultFin = false; this.ultInvuln = 0; this.iframes = 0.4; this.setState('idle'); }

  // ---------- lock-on ----------
  toggleLock() {
    if (!game.settings.lockOn) { fx.text(this.x, this.y - 30, 'LOCK-ON DESATIVADO', '#9a96ad'); return; }
    if (this.lockTarget) { const next = selectTarget({ ...this, lockTarget: null, facingAngle: () => this.aim, x: this.x, y: this.y }, 200, this.lockTarget); this.setLock(next && next !== this.lockTarget ? next : null); }
    else this.setLock(selectTarget({ ...this, lockTarget: null, facingAngle: () => this.aim, x: this.x, y: this.y }, 200));
  }
  setLock(t) { this.lockTarget = t; camera.lockTarget = t; setBtnState('lock', { on: !!t }); if (t) sfx('click'); }

  // ---------- interact ----------
  updateInteract() {
    let best = null, bd = Infinity;
    for (const e of game.region.entities) { if (!e.interact || e.remove) continue; if (e.interact.cond && !e.interact.cond()) continue; const d = dist(this.x, this.y, e.x, e.y); const r = e.interact.range || 22; if (d < r && d < bd) { bd = d; best = e; } }
    const inCombat = game.state.base !== S.EXPLORATION && !(best && best.interact.combatOk) && (game.state.base === S.BOSS || enemiesNear(this.x, this.y, 130).some((e) => e.aggroed));
    this.focus = inCombat ? null : best; setInteract(this.focus ? this.focus.interact.label : null);
  }

  updateHud(s) {
    const P = game.data.player;
    for (const [btn, id] of [['skill1', P.slots[0]], ['skill2', P.slots[1]]]) {
      if (!id) { setBtnState(btn, { icon: '·', disabled: true }); setCooldown(btn, 0); continue; }
      const S = SKILLS[id]; const cd = this.cds[id] || 0; setBtnState(btn, { icon: S.icon, disabled: this.energy < S.cost || cd > 0, label: S.name.toUpperCase().slice(0, 10) }); setCooldown(btn, cd / S.cd, cd > 0 ? Math.ceil(cd) : '');
    }
    const uid = P.ultimate; setBtnState('ult', { icon: uid ? SKILLS[uid].icon : '❤', ready: this.ult >= 100 && !!uid, disabled: !uid || this.ult < 100 }); setCooldown('ult', uid ? 1 - this.ult / 100 : 1, uid && this.ult < 100 ? Math.floor(this.ult) + '%' : '');
    setCooldown('dodge', this.dodgeCd / s.dodgeCd);
  }

  draw(ctx, cx, cy) {
    if (this.iframes > 0 && this.state !== 'dodge' && this.state !== 'skill' && Math.floor(game.time * 20) % 2) this.alpha = 0.55; else this.alpha = 1;
    if (this.oath > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,120,170,.25)'; ctx.beginPath(); ctx.ellipse(this.x - cx, this.y - cy - 2, 10, 4, 0, 0, 7); ctx.fill(); ctx.restore(); }
    super.draw(ctx, cx, cy);
    if (this.slashT > 0) {
      const a = this.slashT / 0.18; ctx.save(); ctx.globalAlpha = Math.min(1, a * 1.8); ctx.strokeStyle = this.slashCol || '#fff'; ctx.lineWidth = 2;
      const x = Math.round(this.x - cx), y = Math.round(this.y - cy - 9);
      ctx.beginPath(); if (this.slashAng === -99) ctx.ellipse(x, y + 6, this.slashR, this.slashR * 0.6, 0, 0, 7); else ctx.ellipse(x, y, this.slashR, this.slashR * 0.75, 0, this.slashAng - 1.1, this.slashAng + 1.1); ctx.stroke();
      ctx.globalAlpha *= 0.5; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
    }
    if (this.lockTarget && !this.lockTarget.dead) { const t = this.lockTarget; const x = Math.round(t.x - cx), y = Math.round(t.y - cy); const k = 7 + Math.sin(game.time * 8); ctx.strokeStyle = '#ff4a55'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, t.r + k, (t.r + k) * 0.5, 0, 0, 7); ctx.stroke(); ctx.fillStyle = '#ff4a55'; ctx.fillRect(x - 1, y - 38, 3, 3); }
  }
}
