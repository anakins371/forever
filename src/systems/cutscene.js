// CUTSCENE SYSTEM — async scripts with camera moves, actors, letterbox, title cards, fades, skip.
import { game } from '../core/game.js';
import { S } from '../core/state.js';
import { camera } from '../core/camera.js';
import { showControls, input } from '../core/input.js';
import { playMusic, sfx } from '../core/audio.js';
import { NPC } from '../entities/npc.js';
import { fx } from '../world/fx.js';
import { lighting, weather } from '../world/lighting.js';
import { say, narrate, choose, closeDialogue } from './dialogue.js';
import { setRain } from '../core/audio.js';
import { esc } from '../core/util.js';

const waits = new Set();
let cineEl, skipBtn;
export const cs = {
  active: false, skipping: false, actors: new Map(),
  update(dt) {
    if (this.skipping && game.stage) { // finish any walk in progress at once
      for (const e of game.stage.entities) { const T = e.moveTarget; if (T) { e.x = T.x; e.y = T.y; e.moveTarget = null; e.moving = false; T.done(); } }
      const P = game.player, T = P?.cineTarget; if (T) { P.x = T.x; P.y = T.y; P.cineTarget = null; T.done(); }
    }
    for (const w of [...waits]) { w.t -= this.skipping ? 999 : dt; if (w.t <= 0) { waits.delete(w); w.res(); } }
  },
  wait(t) { if (t >= 0.25) this.hideText(); if (this.skipping) return Promise.resolve(); return new Promise((res) => waits.add({ t, res })); },
  hideText() { if (this.active) closeDialogue(); },
  async play(fn, { letterbox = true, skippable = true } = {}) {
    if (this.active) { return fn(this); }
    this.active = true; this.skipping = false; game.state.push(S.CUTSCENE); showControls(false); input.clearAll();
    if (game.player) { const P = game.player; P.cine = true; P.state = 'idle'; P.vx = P.vy = 0; P.running = false; }
    document.getElementById('hud').classList.add('cine-hide');
    if (letterbox) this.letterbox(true);
    if (skippable) this.showSkip(true);
    try { await fn(this); } catch (e) { console.error('[cutscene]', e); }
    finally {
      this.skipping = false; this.showSkip(false); this.letterbox(false); closeDialogue(); camera.cine = null; this.clearCards();
      game.state.pop(S.CUTSCENE); this.active = false;
      if (game.player) { game.player.cine = false; game.player.cineTarget = null; game.player.pose = null; }
      document.getElementById('fade').classList.remove('on');
      if (game.state.playerControl) { showControls(true); document.getElementById('hud').classList.remove('cine-hide'); }
      else document.getElementById('hud').classList.remove('cine-hide');
    }
  },
  // ---- actors ----
  spawn(id, sprite, pos, o = {}) { const a = new NPC(id, sprite, pos.x, pos.y, o); game.stage.add(a); this.actors.set(id, a); return a; },
  add(e) { game.stage.add(e); this.actors.set(e.id, e); return e; },
  get(id) { if (id === 'gui') return game.player; return this.actors.get(id) || game.stage.find(id); },
  despawn(id) { const a = this.get(id); if (a && a !== game.player) a.remove = true; this.actors.delete(id); },
  async move(a, pos, speed = 50) {
    this.hideText();
    a = typeof a === 'string' ? this.get(a) : a; if (!a) return;
    const y = pos.y ?? a.y;
    if (this.skipping) { a.x = pos.x; a.y = y; a.moveTarget = null; return; }
    if (a === game.player) return this.movePlayer({ x: pos.x, y }, speed);
    await a.moveTo(pos.x, y, speed);
  },
  movePlayer(pos, speed = 55) { const P = game.player; P.cine = true; if (this.skipping) { P.x = pos.x; P.y = pos.y ?? P.y; return Promise.resolve(); } return new Promise((res) => (P.cineTarget = { x: pos.x, y: pos.y ?? P.y, speed, done: res })); },
  face(a, dir) { a = typeof a === 'string' ? this.get(a) : a; if (!a) return; if (typeof dir === 'number') a.facing = dir; else a.faceTo(typeof dir === 'string' ? this.get(dir).x : dir.x); },
  pose(a, p) { a = typeof a === 'string' ? this.get(a) : a; if (a) a.pose = p || null; },
  bubble(a, text, t) { a = typeof a === 'string' ? this.get(a) : a; a?.say?.(text, t); },
  // ---- camera ----
  cam(x, speed = 2.5) { camera.cine = { x, speed }; if (this.skipping) camera.snap(x); },
  camNow(x) { camera.cine = { x, speed: 3 }; camera.snap(x); },
  camPlayer() { camera.cine = null; },
  shake(a = 3, t = 0.3) { camera.shake(a, t); },
  // ---- screen ----
  async fade(on, dur = 0.6) { this.hideText(); const f = document.getElementById('fade'); f.style.transitionDuration = (this.skipping ? 0.05 : dur) + 's'; f.classList.toggle('on', on); await this.wait(dur); },
  flash(col = '#fff', a = 0.8) { fx.flash(col, a); },
  letterbox(on) { cine().classList.toggle('cine-on', on); },
  music(n, f) { playMusic(n, f); }, sfx(n) { sfx(n); },
  light(dark, tint, instant) { lighting.set(dark, tint, instant); },
  rain(v, fog = weather.fog) { weather.set(v, fog); setRain(v); },
  say, narrate, choose,
  async title(kicker, heading, sub = '', dur = 3, cls = '') { this.hideText();
    const c = document.createElement('div'); c.className = 'card ' + cls; c.innerHTML = `<div class="k">${esc(kicker)}</div><div class="h">${esc(heading)}</div><div class="sub">${esc(sub)}</div>`;
    cine().appendChild(c); requestAnimationFrame(() => c.classList.add('show')); await this.wait(dur); c.classList.remove('show'); await this.wait(0.8); c.remove();
  },
  async chapterCard(n, name, sub = '') {
    const c = document.createElement('div'); c.className = 'card chapter';
    c.innerHTML = `<div class="k">CAPÍTULO ${n}</div><div class="h">${esc(name)}</div><div class="sub">${esc(sub)}</div>`;
    cine().appendChild(c); requestAnimationFrame(() => c.classList.add('show')); sfx('memory'); await this.wait(3.6); c.classList.remove('show'); await this.wait(1); c.remove();
  },
  async bossCard(name, sub) { sfx('roar'); this.shake(3, 0.5); await this.title('MINI-CHEFE', name, sub, 2.4, 'boss'); },
  async objective(text) { sfx('quest'); await this.title('NOVO OBJETIVO', text, '', 2.6, 'objective'); },
  clearCards() { cine().querySelectorAll('.card').forEach((c) => c.remove()); },
  showSkip(v) {
    if (v && !skipBtn) { skipBtn = document.createElement('button'); skipBtn.className = 'btn sm cine-skip'; skipBtn.textContent = 'PULAR ›'; skipBtn.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (skipBtn.dataset.c === '1') { this.skipping = true; skipBtn.textContent = '...'; } else { skipBtn.dataset.c = '1'; skipBtn.textContent = 'TOQUE P/ PULAR'; setTimeout(() => { if (skipBtn) { skipBtn.dataset.c = ''; skipBtn.textContent = 'PULAR ›'; } }, 2000); } }); cine().appendChild(skipBtn); }
    if (!v && skipBtn) { skipBtn.remove(); skipBtn = null; }
  },
};
window.__csSkip = () => cs.skipping;
window.__csStopSkip = () => { cs.skipping = false; if (skipBtn) { skipBtn.dataset.c = ''; skipBtn.textContent = 'PULAR ›'; } };
function cine() { if (!cineEl) { cineEl = document.getElementById('cine'); cineEl.innerHTML = '<div class="lb top"></div><div class="lb bot"></div>'; } return cineEl; }
