// MOBILE CONTROLS — floating joystick on the left, four big buttons on the right
// (ATAQUE, ESQUIVA, HABILIDADE, INTERAGIR). Size, opacity, sensitivity and vibration come from
// the settings; the layout can be edited by dragging. Keyboard fallback for desktop testing.
import { game } from './game.js';
import { icon } from '../ui/icons.js';
import { clamp } from './util.js';
import { DEFAULT_LAYOUT, saveSettings } from './settings.js';
import { events } from './events.js';

const BTN_DEF = {
  attack: { svg: 'fist', lb: 'ATAQUE', size: 84 },
  dodge: { svg: 'dash', lb: 'ESQUIVA', size: 62 },
  skill: { svg: 'burst', lb: 'HABILIDADE', size: 62 },
  interact: { svg: 'search', lb: 'INTERAGIR', size: 60 },
};
const KEYMAP = {
  KeyJ: 'attack', KeyZ: 'attack', KeyK: 'dodge', Space: 'dodge', KeyX: 'dodge', KeyL: 'skill', KeyC: 'skill',
  KeyE: 'interact', Enter: 'interact', Escape: 'pause', KeyP: 'pause', KeyI: 'menu', Tab: 'menu',
};
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

export const input = {
  move: { x: 0, y: 0, mag: 0 },
  lastTouch: 0,
  editMode: false,
  usingTouch: false,
  enabled: true,
  _down: new Set(), _pressed: new Set(), _buffer: new Map(), _keys: new Set(),
  els: {},
  interactLabel: null,

  down(a) { return this._down.has(a); },
  pressed(a) { return this._pressed.has(a); },
  // buffered press: true if pressed within the last `win` seconds (makes combos forgiving)
  buffered(a, win = 0.2) { const t = this._buffer.get(a); if (t !== undefined && performance.now() / 1000 - t <= win) { this._buffer.delete(a); return true; } return false; },
  consume(a) { this._pressed.delete(a); this._buffer.delete(a); },
  clearAll() { this._down.clear(); this._pressed.clear(); this._buffer.clear(); this.move.x = this.move.y = this.move.mag = 0; this._keys.clear(); resetJoy(); for (const k in this.els) this.els[k].classList.remove('down'); },
  _press(a) { if (!this._down.has(a)) { this._pressed.add(a); this._buffer.set(a, performance.now() / 1000); } this._down.add(a); this.lastTouch = performance.now() / 1000; events.emit('input', { a }); },
  _release(a) { this._down.delete(a); },
  endFrame() { this._pressed.clear(); },
  idleTime() { return performance.now() / 1000 - this.lastTouch; },
  vibrate(ms = 12) { if (game.settings?.vibration && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* not supported */ } } },
};

const joy = { id: null, cx: 0, cy: 0, active: false };
let root, joyZone, joyBase, joyKnob;
let selEdit = null;

function resetJoy() {
  joy.active = false; joy.id = null; input.move.x = input.move.y = input.move.mag = 0;
  if (joyKnob) joyKnob.style.transform = '';
  if (joyBase) joyBase.classList.remove('active');
  placeJoyBase();
}
const el = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };

export function initInput() {
  root = document.getElementById('controls'); root.innerHTML = '';
  joyZone = el('div', 'joy-zone'); root.appendChild(joyZone);
  joyBase = el('div', 'joy-base'); joyKnob = el('div', 'joy-knob'); joyBase.appendChild(joyKnob); root.appendChild(joyBase);
  for (const id in BTN_DEF) {
    const d = BTN_DEF[id]; const b = el('div', 'cbtn ' + id); b.dataset.id = id;
    b.innerHTML = `<span class="ic">${icon(d.svg)}</span><span class="lb">${d.lb}</span><i class="cd"></i><span class="cost"></span>`;
    root.appendChild(b); input.els[id] = b; bindButton(b, id);
  }
  // joystick: appears where the thumb lands inside the left zone
  joyZone.addEventListener('pointerdown', (e) => {
    if (input.editMode) { selectEdit(null); return; }
    e.preventDefault(); input.usingTouch = e.pointerType !== 'mouse';
    if (joy.id !== null) return;
    joy.id = e.pointerId; joy.active = true; joy.cx = e.clientX; joy.cy = e.clientY;
    try { joyZone.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events */ }
    joyBase.style.left = e.clientX + 'px'; joyBase.style.top = e.clientY + 'px'; joyBase.classList.add('active');
    input.lastTouch = performance.now() / 1000;
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joy.id) return;
    const s = game.settings; const R = (56 / (s.sensitivity || 1)) * (s.layout.joy.s || 1) * (s.btnScale || 1);
    let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const m = Math.hypot(dx, dy);
    if (m > R * 1.25) { // drag the base along so the thumb never loses the stick
      const ex = m - R * 1.25; joy.cx += (dx / m) * ex; joy.cy += (dy / m) * ex; dx = e.clientX - joy.cx; dy = e.clientY - joy.cy;
      joyBase.style.left = joy.cx + 'px'; joyBase.style.top = joy.cy + 'px';
    }
    const mm = Math.min(Math.hypot(dx, dy), R); const dead = 0.14;
    let mag = mm / R; mag = mag < dead ? 0 : (mag - dead) / (1 - dead);
    const a = Math.atan2(dy, dx);
    input.move.x = Math.cos(a) * mag; input.move.y = Math.sin(a) * mag; input.move.mag = mag;
    joyKnob.style.transform = `translate(${Math.cos(a) * mm}px, ${Math.sin(a) * mm}px)`;
    input.lastTouch = performance.now() / 1000;
  });
  const joyEnd = (e) => { if (e.pointerId === joy.id) resetJoy(); };
  joyZone.addEventListener('pointerup', joyEnd); joyZone.addEventListener('pointercancel', joyEnd); joyZone.addEventListener('lostpointercapture', joyEnd);

  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    input.usingTouch = false;
    const a = KEYMAP[e.code];
    if (a && game.state?.playerControl) { e.preventDefault(); if (!e.repeat) input._press(a); }
    else if (a === 'pause' || a === 'menu') { if (!e.repeat) events.emit('key-' + a); }
    if (MOVE_KEYS.includes(e.code)) { input._keys.add(e.code); e.preventDefault(); input.lastTouch = performance.now() / 1000; }
  });
  window.addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) input._release(a); input._keys.delete(e.code); });
  window.addEventListener('blur', () => input.clearAll());
  window.addEventListener('resize', () => applyLayout());
  events.on('settings', () => applyLayout());
  applyLayout();
}

function bindButton(b, id) {
  let pid = null, dragOff = null;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); input.usingTouch = e.pointerType !== 'mouse';
    pid = e.pointerId; try { b.setPointerCapture(pid); } catch (err) { /* synthetic events */ }
    if (input.editMode) { selectEdit(id); const r = b.getBoundingClientRect(); dragOff = { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) }; return; }
    b.classList.add('down'); input._press(id); input.vibrate(b.classList.contains('disabled') ? 4 : 10);
  });
  b.addEventListener('pointermove', (e) => {
    if (!input.editMode || e.pointerId !== pid) return;
    const L = game.settings.layout[id]; const rr = safeRect();
    L.x = clamp((e.clientX - dragOff.x - rr.l) / rr.w, 0.5, 0.97); L.y = clamp((e.clientY - dragOff.y - rr.t) / rr.h, 0.2, 0.94);
    placeButton(id);
  });
  const up = (e) => { if (e.pointerId !== pid) return; pid = null; b.classList.remove('down'); if (input.editMode) { saveSettings(); return; } input._release(id); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}

function safeRect() {
  const cs = getComputedStyle(document.documentElement); const px = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
  const l = px('--sal'), r = px('--sar'), t = px('--sat'), b = px('--sab');
  return { l, t, w: innerWidth - l - r, h: innerHeight - t - b };
}
const uiScale = () => Math.min(1.2, Math.max(0.78, innerHeight / 400));
function placeButton(id) {
  const b = input.els[id]; if (!b) return; const L = game.settings.layout[id] || DEFAULT_LAYOUT[id]; const rr = safeRect();
  const size = BTN_DEF[id].size * (game.settings.btnScale || 1) * (L.s || 1) * uiScale();
  b.style.left = rr.l + L.x * rr.w + 'px'; b.style.top = rr.t + L.y * rr.h + 'px';
  b.style.width = size + 'px'; b.style.height = size + 'px'; b.style.fontSize = Math.max(8, size * 0.13) + 'px';
}
function placeJoyBase() {
  if (!joyBase || joy.active) return; const L = game.settings.layout.joy; const rr = safeRect();
  const size = 120 * (game.settings.btnScale || 1) * (L.s || 1) * uiScale();
  joyBase.style.left = rr.l + L.x * rr.w + 'px'; joyBase.style.top = rr.t + L.y * rr.h + 'px';
  joyBase.style.width = joyBase.style.height = size + 'px';
}
export function applyLayout() { if (!root) return; for (const id in BTN_DEF) placeButton(id); placeJoyBase(); }
export function resetLayout() { game.settings.layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT)); saveSettings(); applyLayout(); }

// ---- layout edit mode (CONFIGURAÇÕES › CONTROLES › PERSONALIZAR) ----
export function setEditMode(on) {
  input.editMode = on; root.classList.toggle('ctl-edit', on); input.clearAll(); selectEdit(null);
  joyBase.style.pointerEvents = on ? 'auto' : 'none';
  if (on && !joyBase._bound) {
    joyBase._bound = true; let pid = null;
    joyBase.addEventListener('pointerdown', (e) => { if (!input.editMode) return; e.stopPropagation(); pid = e.pointerId; try { joyBase.setPointerCapture(pid); } catch (err) { /* synthetic */ } selectEdit('joy'); });
    joyBase.addEventListener('pointermove', (e) => { if (!input.editMode || pid !== e.pointerId) return; const rr = safeRect(); const L = game.settings.layout.joy; L.x = clamp((e.clientX - rr.l) / rr.w, 0.08, 0.42); L.y = clamp((e.clientY - rr.t) / rr.h, 0.35, 0.9); placeJoyBase(); });
    joyBase.addEventListener('pointerup', () => { pid = null; saveSettings(); });
  }
}
function selectEdit(id) { selEdit = id; for (const k in input.els) input.els[k].classList.toggle('sel', k === id); joyBase?.classList.toggle('sel', id === 'joy'); events.emit('edit-select', { id }); }
export const getEditSel = () => selEdit;
export function scaleSelected(v) { if (!selEdit) return; game.settings.layout[selEdit].s = v; applyLayout(); saveSettings(); }

// ---- per-frame keyboard → vector ----
export function pollInput() {
  if (input.override) { Object.assign(input.move, input.override); return; } // automated playtests
  if (input._keys.size) {
    let x = 0, y = 0; const k = input._keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1; if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1; if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    const m = Math.hypot(x, y); if (m) { input.move.x = x / m; input.move.y = y / m; input.move.mag = 1; } else if (!joy.active) input.move.x = input.move.y = input.move.mag = 0;
  } else if (!joy.active) input.move.x = input.move.y = input.move.mag = 0;
}

// ---- hooks used by the player / HUD ----
export function showControls(v) { root.classList.toggle('hidden', !v); if (!v) input.clearAll(); }
const INTERACT_ICON = { CONVERSAR: 'talk', INVESTIGAR: 'search', ABRIR: 'door', PEGAR: 'hand' };
export function setInteract(label) {
  if (input.editMode || label === input.interactLabel) return; input.interactLabel = label;
  const b = input.els.interact; if (!b) return;
  b.classList.toggle('disabled', !label); b.classList.toggle('ready', !!label);
  b.querySelector('.lb').textContent = label || 'INTERAGIR';
  b.querySelector('.ic').innerHTML = icon(INTERACT_ICON[label] || 'search');
}
export function setCooldown(id, frac) { const cd = input.els[id]?.querySelector('.cd'); if (cd) cd.style.setProperty('--p', Math.round(clamp(frac, 0, 1) * 100) + '%'); }
export function setBtnState(id, { disabled, ready, cost } = {}) {
  const b = input.els[id]; if (!b) return;
  if (disabled !== undefined) b.classList.toggle('disabled', disabled);
  if (ready !== undefined) b.classList.toggle('ready', ready);
  if (cost !== undefined) b.querySelector('.cost').textContent = cost;
}
export function setBtnLocked(id, locked) { input.els[id]?.classList.toggle('locked', locked); }
export function highlightBtn(id, on) { input.els[id]?.classList.toggle('hint', on); }
