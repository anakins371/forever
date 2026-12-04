// MOBILE CONTROL SYSTEM — floating joystick, big touch buttons, contextual interact,
// swipe camera, haptics, HUD layout editing. Keyboard fallback for desktop testing.
import { game } from './game.js';
import { icon } from '../ui/icons.js';
import { clamp } from './util.js';
import { DEFAULT_LAYOUT, COMPACT_LAYOUT, saveSettings } from './settings.js';
import { events } from './events.js';

const ACTIONS = ['attack', 'heavy', 'dodge', 'block', 'skill1', 'skill2', 'ult', 'interact', 'lock', 'pause', 'menu', 'map', 'clues'];
const BTN_DEF = {
  attack: { ic: '👊', svg: 'fist', lb: 'ATAQUE', size: 74 },
  heavy: { ic: '💥', svg: 'burst', lb: 'PESADO', size: 60 },
  dodge: { ic: '💨', svg: 'dash', lb: 'ESQUIVA', size: 58 },
  block: { ic: '🛡', svg: 'shield', lb: 'BLOQUEIO', size: 54 },
  skill1: { ic: '⚡', lb: 'HAB 1', size: 56 },
  skill2: { ic: '🌀', lb: 'HAB 2', size: 56 },
  ult: { ic: '❤', svg: 'ult', lb: 'ULTIMATE', size: 60 },
  lock: { ic: '◎', svg: 'lock', lb: 'TRAVAR', size: 50 },
  interact: { ic: '', lb: '', size: 46 },
};
const KEYMAP = {
  KeyJ: 'attack', KeyK: 'heavy', Space: 'dodge', KeyL: 'block', ShiftLeft: 'block', KeyU: 'skill1', KeyI: 'skill2', KeyO: 'ult',
  KeyE: 'interact', Enter: 'interact', Tab: 'lock', Escape: 'pause', KeyP: 'pause', KeyM: 'map', KeyC: 'clues', KeyB: 'menu',
};

export const input = {
  move: { x: 0, y: 0, mag: 0 },
  camDrag: { x: 0, y: 0 },
  camTouching: false,
  lastTouch: 0,
  editMode: false,
  usingTouch: false,
  _down: new Set(), _pressed: new Set(), _released: new Set(), _buffer: new Map(),
  _keys: new Set(),
  els: {},
  interactLabel: null,

  down(a) { return this._down.has(a); },
  pressed(a) { return this._pressed.has(a); },
  released(a) { return this._released.has(a); },
  // buffered press: returns true if pressed within the last `win` seconds (combo friendliness)
  buffered(a, win = 0.18) { const t = this._buffer.get(a); if (t !== undefined && game.time - t <= win) { this._buffer.delete(a); return true; } return false; },
  consume(a) { this._pressed.delete(a); this._buffer.delete(a); },
  clearAll() { this._down.clear(); this._pressed.clear(); this._released.clear(); this._buffer.clear(); this.move.x = this.move.y = this.move.mag = 0; this._keys.clear(); resetJoy(); },

  _press(a) { if (!this._down.has(a)) { this._pressed.add(a); this._buffer.set(a, game.time); } this._down.add(a); this.lastTouch = game.time; events.emit('input', { a }); },
  _release(a) { if (this._down.has(a)) this._released.add(a); this._down.delete(a); },

  endFrame() { this._pressed.clear(); this._released.clear(); this.camDrag.x = 0; this.camDrag.y = 0; },
  idleTime() { return game.time - this.lastTouch; },

  vibrate(ms = 12) { if (game.settings?.vibration && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { /* ignore */ } } },
};

let joy = { id: null, cx: 0, cy: 0, x: 0, y: 0, active: false };
let cam = { id: null, x: 0, y: 0 };
let root, joyZone, joyBase, joyKnob, camZone;
let selEdit = null;

function resetJoy() {
  joy.active = false; joy.id = null; input.move.x = input.move.y = input.move.mag = 0;
  if (joyKnob) joyKnob.style.transform = '';
  placeJoyBase();
}

export function initInput() {
  root = document.getElementById('controls');
  root.innerHTML = '';
  camZone = el('div', 'cam-zone'); root.appendChild(camZone);
  joyZone = el('div', 'joy-zone'); root.appendChild(joyZone);
  joyBase = el('div', 'joy-base'); joyKnob = el('div', 'joy-knob'); joyBase.appendChild(joyKnob); root.appendChild(joyBase);
  for (const id in BTN_DEF) {
    const d = BTN_DEF[id];
    const b = el('div', 'cbtn ' + id);
    b.dataset.id = id;
    b.innerHTML = `<span class="ic">${d.svg ? icon(d.svg) : d.ic}</span><span class="lb">${d.lb}</span><i class="cd"></i><span class="cdt"></span>`;
    root.appendChild(b); input.els[id] = b;
    bindButton(b, id);
  }
  input.els.interact.classList.add('hidden');

  // joystick (floating inside left zone)
  joyZone.addEventListener('pointerdown', (e) => {
    if (input.editMode) return;
    e.preventDefault(); input.usingTouch = e.pointerType !== 'mouse';
    if (joy.id !== null) return;
    joy.id = e.pointerId; joy.active = true; joy.cx = e.clientX; joy.cy = e.clientY; joy.x = 0; joy.y = 0;
    joyZone.setPointerCapture(e.pointerId);
    joyBase.style.left = e.clientX + 'px'; joyBase.style.top = e.clientY + 'px';
    input.lastTouch = game.time;
  });
  joyZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joy.id) return;
    const R = 50 * (game.settings.layout.joy.s || 1) * (game.settings.btnScale || 1);
    let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const m = Math.hypot(dx, dy);
    if (m > R) { // drag the base along (keeps thumb comfortable)
      const ex = m - R; joy.cx += (dx / m) * ex; joy.cy += (dy / m) * ex; dx = e.clientX - joy.cx; dy = e.clientY - joy.cy;
      joyBase.style.left = joy.cx + 'px'; joyBase.style.top = joy.cy + 'px';
    }
    const mm = Math.min(Math.hypot(dx, dy), R);
    const dead = 0.12;
    let mag = mm / R; mag = mag < dead ? 0 : (mag - dead) / (1 - dead);
    const a = Math.atan2(dy, dx);
    input.move.x = Math.cos(a) * mag; input.move.y = Math.sin(a) * mag; input.move.mag = mag;
    joyKnob.style.transform = `translate(${Math.cos(a) * mm}px, ${Math.sin(a) * mm}px)`;
    input.lastTouch = game.time;
  });
  const joyEnd = (e) => { if (e.pointerId !== joy.id) return; resetJoy(); };
  joyZone.addEventListener('pointerup', joyEnd); joyZone.addEventListener('pointercancel', joyEnd); joyZone.addEventListener('lostpointercapture', joyEnd);

  // camera swipe zone
  camZone.addEventListener('pointerdown', (e) => {
    if (input.editMode) { selectEdit(null); return; }
    e.preventDefault(); if (cam.id !== null) return; cam.id = e.pointerId; cam.x = e.clientX; cam.y = e.clientY; input.camTouching = true; camZone.setPointerCapture(e.pointerId);
  });
  camZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== cam.id) return;
    const s = game.settings.sensitivity || 1, inv = game.settings.invertCam ? -1 : 1;
    input.camDrag.x += (e.clientX - cam.x) * s * inv; input.camDrag.y += (e.clientY - cam.y) * s * inv; cam.x = e.clientX; cam.y = e.clientY; input.lastTouch = game.time;
  });
  const camEnd = (e) => { if (e.pointerId !== cam.id) return; cam.id = null; input.camTouching = false; };
  camZone.addEventListener('pointerup', camEnd); camZone.addEventListener('pointercancel', camEnd);

  // keyboard
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT')) return;
    input.usingTouch = false;
    const a = KEYMAP[e.code]; if (a) { e.preventDefault(); if (!e.repeat) input._press(a); }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) { input._keys.add(e.code); e.preventDefault(); input.lastTouch = game.time; }
  });
  window.addEventListener('keyup', (e) => { const a = KEYMAP[e.code]; if (a) input._release(a); input._keys.delete(e.code); });
  window.addEventListener('blur', () => input.clearAll());
  window.addEventListener('resize', () => applyLayout());
  applyLayout();
}

function el(tag, cls) { const e = document.createElement(tag); e.className = cls; return e; }

function bindButton(b, id) {
  let pid = null, dragOff = null;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); input.usingTouch = e.pointerType !== 'mouse';
    if (input.editMode) { selectEdit(id); pid = e.pointerId; b.setPointerCapture(pid); const r = b.getBoundingClientRect(); dragOff = { x: e.clientX - (r.left + r.width / 2), y: e.clientY - (r.top + r.height / 2) }; return; }
    if (b.classList.contains('disabled') && id !== 'ult') { input.vibrate(4); }
    pid = e.pointerId; b.setPointerCapture(pid); b.classList.add('down'); input._press(id); input.vibrate(8);
    events.emit('ui-press', { id });
  });
  b.addEventListener('pointermove', (e) => {
    if (!input.editMode || e.pointerId !== pid) return;
    const L = game.settings.layout[id]; const rr = safeRect();
    L.x = clamp((e.clientX - dragOff.x - rr.l) / rr.w, 0.03, 0.97); L.y = clamp((e.clientY - dragOff.y - rr.t) / rr.h, 0.08, 0.95);
    game.settings.layoutPreset = 'CUSTOM'; placeButton(id);
  });
  const up = (e) => { if (e.pointerId !== pid) return; pid = null; b.classList.remove('down'); if (input.editMode) { saveSettings(); return; } input._release(id); };
  b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
}

function safeRect() {
  const cs = getComputedStyle(document.documentElement);
  const px = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
  const l = px('--sal'), r = px('--sar'), t = px('--sat'), b = px('--sab');
  return { l, t, w: innerWidth - l - r, h: innerHeight - t - b };
}

function placeButton(id) {
  const b = input.els[id]; if (!b) return; const L = game.settings.layout[id] || DEFAULT_LAYOUT[id]; const rr = safeRect();
  const size = BTN_DEF[id].size * (game.settings.btnScale || 1) * Math.min(1.15, Math.max(0.8, innerHeight / 400));
  b.style.left = rr.l + L.x * rr.w + 'px'; b.style.top = rr.t + L.y * rr.h + 'px';
  b.style.width = size + 'px'; b.style.height = size + 'px'; b.style.setProperty('--s', L.s || 1);
}
function placeJoyBase() {
  if (!joyBase) return; const L = game.settings.layout.joy; const rr = safeRect();
  joyBase.style.left = rr.l + L.x * rr.w + 'px'; joyBase.style.top = rr.t + L.y * rr.h + 'px';
  joyBase.style.transform = `scale(${L.s || 1})`;
}
export function applyLayout() {
  if (!root) return;
  for (const id in BTN_DEF) placeButton(id);
  placeJoyBase();
}
export function setLayoutPreset(name) {
  const s = game.settings;
  if (name === 'PADRAO') s.layout = JSON.parse(JSON.stringify(DEFAULT_LAYOUT));
  if (name === 'COMPACTO') s.layout = JSON.parse(JSON.stringify(COMPACT_LAYOUT));
  s.layoutPreset = name; saveSettings(); applyLayout();
}

// ---- edit mode (PERSONALIZAR HUD) ----
export function setEditMode(on) {
  input.editMode = on; root.classList.toggle('ctl-edit', on); input.clearAll();
  input.els.interact.classList.toggle('hidden', !on);
  if (on) { input.els.interact.innerHTML = '<span class="ic"></span>INTERAGIR'; input.els.interact.classList.add('interact'); }
  selectEdit(null);
  // joystick base draggable in edit mode
  joyBase.style.pointerEvents = on ? 'auto' : 'none';
  if (on && !joyBase._bound) {
    joyBase._bound = true; let pid = null;
    joyBase.addEventListener('pointerdown', (e) => { if (!input.editMode) return; e.stopPropagation(); pid = e.pointerId; joyBase.setPointerCapture(pid); selectEdit('joy'); });
    joyBase.addEventListener('pointermove', (e) => { if (!input.editMode || pid !== e.pointerId) return; const rr = safeRect(); const L = game.settings.layout.joy; L.x = clamp((e.clientX - rr.l) / rr.w, 0.06, 0.45); L.y = clamp((e.clientY - rr.t) / rr.h, 0.3, 0.92); game.settings.layoutPreset = 'CUSTOM'; placeJoyBase(); });
    joyBase.addEventListener('pointerup', () => { pid = null; saveSettings(); });
  }
}
export function selectEdit(id) {
  selEdit = id; for (const k in input.els) input.els[k].classList.toggle('sel', k === id);
  joyBase.classList.toggle('sel', id === 'joy');
  events.emit('edit-select', { id });
}
export function getEditSel() { return selEdit; }
export function scaleSelected(v) { if (!selEdit) return; game.settings.layout[selEdit].s = v; game.settings.layoutPreset = 'CUSTOM'; applyLayout(); saveSettings(); }

// ---- per-frame polling (keyboard to vector) ----
export function pollInput() {
  if (input._keys.size) {
    let x = 0, y = 0; const k = input._keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1; if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y -= 1; if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
    const m = Math.hypot(x, y); if (m) { input.move.x = x / m; input.move.y = y / m; input.move.mag = 1; } else if (!joy.active) { input.move.x = input.move.y = input.move.mag = 0; }
  } else if (!joy.active && !input.usingTouch) { input.move.x = input.move.y = input.move.mag = 0; }
}

// ---- HUD hooks used by player/combat ----
export function showControls(v) { root.classList.toggle('hidden', !v); if (!v) input.clearAll(); }
export function setInteract(label) {
  if (input.editMode) return;
  if (label === input.interactLabel) return; input.interactLabel = label;
  const b = input.els.interact; if (!b) return;
  if (!label) { b.classList.add('hidden'); b.classList.remove('interact'); input._release('interact'); return; }
  b.classList.remove('hidden'); b.classList.add('interact'); b.innerHTML = `<span class="ic"></span>${label}`;
}
export function setCooldown(id, frac, text = '') {
  const b = input.els[id]; if (!b) return; const cd = b.querySelector('.cd'), t = b.querySelector('.cdt');
  if (cd) cd.style.setProperty('--p', Math.round(clamp(frac, 0, 1) * 100) + '%'); if (t) t.textContent = text;
}
export function setBtnState(id, { disabled, ready, on, icon, label } = {}) {
  const b = input.els[id]; if (!b) return;
  if (disabled !== undefined) b.classList.toggle('disabled', disabled);
  if (ready !== undefined) b.classList.toggle('ready', ready);
  if (on !== undefined) b.classList.toggle('on', on);
  if (icon !== undefined) b.querySelector('.ic').textContent = icon;
  if (label !== undefined) b.querySelector('.lb').textContent = label;
}
export function setBtnVisible(id, v) { input.els[id]?.classList.toggle('hidden', !v); }
export { ACTIONS };
