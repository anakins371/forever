// BATTLE UI — DOM layer over the canvas: text box, action buttons, sub-menus, Gui's HP, enemy
// labels, floating numbers, speech bubbles, the heart joystick and the victory panel.
// Positions come from the battle layout in virtual pixels (× px per virtual pixel).
import { game } from '../core/game.js';
import { icon } from '../ui/icons.js';
import { esc } from '../core/util.js';

let root, els = {};
const BTNS = [['fight', 'LUTAR', 'fist'], ['act', 'AGIR', 'talk'], ['item', 'ITEM', 'bag'], ['flee', 'FUGIR', 'dash']];
export const kx = () => innerWidth / game.vw, ky = () => innerHeight / game.vh;

export const bui = {
  handlers: {},
  init(h) {
    this.handlers = h;
    root = document.createElement('div'); root.id = 'battle'; root.className = 'hidden';
    root.innerHTML = `
      <div class="bt-labels"></div>
      <div class="bt-cap"></div>
      <div class="bt-box"><div class="bt-text"></div><div class="bt-list"></div><div class="bt-next">▼</div></div>
      <div class="bt-float"></div>
      <div class="bt-bubble hidden"><span></span></div>
      <div class="bt-stats"><b>GUI</b><span class="lv">NV 1</span><span class="hpk">HP</span><div class="bt-hp"><i></i><em></em></div><span class="hpt">100/100</span></div>
      <div class="bt-btns">${BTNS.map(([id, lb, ic]) => `<button class="bt-btn" data-b="${id}"><span class="ic">${icon(ic)}</span><span>${lb}</span></button>`).join('')}</div>
      <button class="bt-pause hud-ico" aria-label="Pausar">${icon('pause')}</button>
      <div class="bt-joy hidden"><i></i></div>
      <div class="bt-panel hidden"></div>`;
    document.getElementById('ui').insertBefore(root, document.getElementById('overlay'));
    const $ = (s) => root.querySelector(s);
    els = { labels: $('.bt-labels'), cap: $('.bt-cap'), box: $('.bt-box'), text: $('.bt-text'), list: $('.bt-list'), next: $('.bt-next'), float: $('.bt-float'), bubble: $('.bt-bubble'),
      stats: $('.bt-stats'), lv: $('.bt-stats .lv'), hp: $('.bt-hp i'), hpb: $('.bt-hp em'), hpt: $('.hpt'), btns: $('.bt-btns'), joy: $('.bt-joy'), knob: $('.bt-joy i'), panel: $('.bt-panel') };
    root.querySelectorAll('.bt-btn').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!b.classList.contains('off')) h.button(b.dataset.b); }));
    $('.bt-pause').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); h.pause(); });
    // the whole screen is the touch surface: taps advance text / stop the timing bar, drags move the heart
    root.addEventListener('pointerdown', (e) => { if (e.target.closest('button')) return; e.preventDefault(); h.down(e); });
    root.addEventListener('pointermove', (e) => h.move(e));
    const up = (e) => h.up(e); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
  },
  show(v) { root.classList.toggle('hidden', !v); if (!v) { this.clearFloat(); this.hidePanel(); this.bubble(null); } },
  el: () => root,
  phase(cls) { root.dataset.phase = cls; },
  layout(L) {
    const X = kx(), Y = ky();
    root.style.setProperty('--btn-h', L.btnH + 'px'); root.style.setProperty('--k', Y);
    els.btns.style.height = L.btnH + 'px';
    els.stats.style.bottom = L.btnH + 14 + 'px';
  },
  box(r, mode) { // r in virtual px
    const X = kx(), Y = ky(); const b = els.box.style;
    b.left = r.x * X + 'px'; b.top = r.y * Y + 'px'; b.width = r.w * X + 'px'; b.height = r.h * Y + 'px';
    els.box.dataset.mode = mode || '';
    els.cap.style.top = Math.max(2, r.y * Y - 26) + 'px';
  },
  // ---- text (typewriter) ----
  text(html, { typed = true, next = false } = {}) {
    clearInterval(this._ti); els.list.innerHTML = ''; els.list.classList.add('hidden'); els.text.classList.remove('hidden');
    els.next.style.visibility = 'hidden';
    const plain = html.replace(/<[^>]+>/g, '');
    if (!typed || game.settings.fastText) { els.text.innerHTML = html; this.typing = false; els.next.style.visibility = next ? 'visible' : 'hidden'; return; }
    let i = 0; this.typing = true; const speed = 55 * (game.settings.textSpeed || 1); const t0 = performance.now();
    this._finish = () => { clearInterval(this._ti); els.text.innerHTML = html; this.typing = false; els.next.style.visibility = next ? 'visible' : 'hidden'; };
    this._ti = setInterval(() => { const n = Math.floor(((performance.now() - t0) / 1000) * speed); if (n >= plain.length) this._finish(); else if (n > i) { i = n; els.text.textContent = plain.slice(0, i); } }, 16);
  },
  finishText() { if (this.typing) { this._finish(); return true; } return false; },
  clearText() { clearInterval(this._ti); this.typing = false; els.text.innerHTML = ''; els.next.style.visibility = 'hidden'; },
  caption(t) { els.cap.innerHTML = t || ''; els.cap.classList.toggle('on', !!t); },
  // ---- buttons ----
  buttons(on, hint) { els.btns.classList.toggle('off', !on); root.querySelectorAll('.bt-btn').forEach((b) => { b.classList.toggle('off', !on); b.classList.toggle('hint', b.dataset.b === hint); b.classList.remove('focus'); }); },
  focusBtn(i) { root.querySelectorAll('.bt-btn').forEach((b, k) => b.classList.toggle('focus', k === i)); },
  // ---- list sub-menu inside the box ----
  list(items, onPick, onBack) {
    clearInterval(this._ti); this.typing = false; els.text.classList.add('hidden'); els.next.style.visibility = 'hidden';
    const L = els.list; L.classList.remove('hidden');
    L.innerHTML = items.map((it, i) => `<button class="bt-opt ${it.disabled ? 'dis' : ''}" data-i="${i}"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</button>`).join('') + `<button class="bt-opt back" data-i="-1"><b>‹ VOLTAR</b></button>`;
    L.querySelectorAll('.bt-opt').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const i = +b.dataset.i; if (i < 0) onBack(); else onPick(i); }));
    this.listFocus = 0; this.focusList(0);
  },
  listItems: () => [...els.list.querySelectorAll('.bt-opt')],
  focusList(i) { const it = this.listItems(); if (!it.length) return; this.listFocus = (i + it.length) % it.length; it.forEach((b, k) => b.classList.toggle('focus', k === this.listFocus)); },
  listActive: () => !els.list.classList.contains('hidden') && els.list.children.length > 0,
  // ---- stats ----
  stats(level, hp, max) {
    const k = Math.max(0, hp / max); els.lv.textContent = 'NV ' + level; els.hpt.textContent = `${Math.max(0, Math.round(hp))}/${max}`;
    els.hp.style.transform = `scaleX(${k})`; els.hpb.style.transform = `scaleX(${k})`; els.stats.classList.toggle('low', k < 0.3);
  },
  hurt() { els.stats.classList.remove('hit'); void els.stats.offsetWidth; els.stats.classList.add('hit'); },
  // ---- enemy labels (name + HP bar under the feet) ----
  labels(enemies) {
    const X = kx(), Y = ky();
    els.labels.innerHTML = enemies.map((e) => `<div class="bt-lab ${e.dead || e.fled ? 'gone' : ''} ${e.K.boss ? 'boss' : ''} ${e.phase === 2 ? 'p2' : ''}" style="left:${e.x * X}px;top:${(e.y + 3) * Y}px"><span>${esc(e.name)}${e.phase === 2 ? ' <em>FASE 2</em>' : ''}</span><div class="eb"><i style="transform:scaleX(${Math.max(0, e.hp / e.maxHp)})"></i></div></div>`).join('');
  },
  // ---- floating numbers / words ----
  float(x, y, text, cls = '') {
    const d = document.createElement('div'); d.className = 'bt-num ' + cls; d.textContent = text;
    d.style.left = x * kx() + 'px'; d.style.top = y * ky() + 'px'; els.float.appendChild(d); setTimeout(() => d.remove(), 1300);
  },
  clearFloat() { els.float.innerHTML = ''; },
  // ---- speech bubble next to an enemy ----
  bubble(e, text) {
    if (!e) { els.bubble.classList.add('hidden'); return; }
    els.bubble.querySelector('span').textContent = text; els.bubble.classList.remove('hidden');
    const X = kx(), Y = ky(); const right = e.x < game.vw * 0.62;
    els.bubble.classList.toggle('left', !right);
    els.bubble.style.top = (e.y - (e.K.boss ? 58 : 48)) * Y + 'px';
    if (right) { els.bubble.style.left = (e.x + 16) * X + 'px'; els.bubble.style.right = 'auto'; }
    else { els.bubble.style.left = 'auto'; els.bubble.style.right = (innerWidth - (e.x - 16) * X) + 'px'; }
  },
  // ---- battle joystick (JOYSTICK mode, enemy turn only) ----
  joy(on, x, y, dx = 0, dy = 0) {
    els.joy.classList.toggle('hidden', !on); if (!on) return;
    els.joy.style.left = x + 'px'; els.joy.style.top = y + 'px'; els.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  },
  // ---- victory ----
  panel(html, onGo) {
    els.panel.innerHTML = html; els.panel.classList.remove('hidden'); requestAnimationFrame(() => els.panel.classList.add('show'));
    const b = els.panel.querySelector('button'); let done = false;
    const go = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); if (done) return; done = true; onGo(); };
    b?.addEventListener('pointerdown', go); this._panelGo = go;
  },
  panelOpen: () => !els.panel.classList.contains('hidden'),
  panelGo() { this._panelGo?.(); },
  hidePanel() { els.panel.classList.add('hidden'); els.panel.classList.remove('show'); els.panel.innerHTML = ''; this._panelGo = null; },
};
