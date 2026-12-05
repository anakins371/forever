// Player settings (separate from save slots), saved automatically in localStorage.
import { game } from './game.js';
import { events } from './events.js';

const KEY = 'ft_settings_v2';

// Graphics presets. "rs" = render scale (canvas pixels per game pixel).
export const QUALITY = {
  BAIXA: { rs: 1, lights: 6, lightGlow: false, rain: 0.35, fog: false, effects: 0.6, reflections: false, particles: 0.45 },
  MEDIA: { rs: 2, lights: 12, lightGlow: true, rain: 0.65, fog: true, effects: 0.85, reflections: false, particles: 0.75 },
  ALTA: { rs: 2, lights: 24, lightGlow: true, rain: 1, fog: true, effects: 1, reflections: true, particles: 1 },
};

export const DEFAULT_LAYOUT = {
  joy: { x: 0.15, y: 0.72, s: 1 },
  attack: { x: 0.885, y: 0.74, s: 1 },
  dodge: { x: 0.95, y: 0.5, s: 1 },
  skill: { x: 0.775, y: 0.86, s: 1 },
  interact: { x: 0.73, y: 0.6, s: 1 },
};

export function defaults() {
  return {
    quality: 'MEDIA', fps: 60, particles: true, shadows: true, autoDetected: false,
    music: 0.7, sfx: 0.8, voice: 0.6,
    sensitivity: 1, btnScale: 1, ctlOpacity: 0.8, vibration: true, autoTarget: true,
    fastText: false, textSpeed: 1, difficulty: 'NORMAL',
    screenShake: 1,
    layout: JSON.parse(JSON.stringify(DEFAULT_LAYOUT)),
  };
}

export function loadSettings() {
  let s = defaults();
  try { const raw = localStorage.getItem(KEY); if (raw) s = Object.assign(s, JSON.parse(raw)); } catch (e) { console.warn('settings corrupt, using defaults'); }
  if (!QUALITY[s.quality]) s.quality = 'MEDIA';
  s.layout ||= {}; for (const k in DEFAULT_LAYOUT) if (!s.layout[k]) s.layout[k] = { ...DEFAULT_LAYOUT[k] };
  for (const k of Object.keys(s.layout)) if (!DEFAULT_LAYOUT[k]) delete s.layout[k];
  game.settings = s; applySettings(); return s;
}
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(game.settings)); } catch (e) { /* storage full or blocked */ } }
export function setSetting(k, v) { game.settings[k] = v; saveSettings(); applySettings(); events.emit('settings', { k, v }); }

// Effective graphics values for this frame.
export function q() {
  const s = game.settings, base = QUALITY[s.quality] || QUALITY.MEDIA;
  return { ...base, fps: s.fps, shadows: !!s.shadows, particles: s.particles ? base.particles : 0, anim: s.quality !== 'BAIXA' };
}

export function applySettings() {
  const s = game.settings; const root = document.documentElement.style;
  root.setProperty('--ctl-op', s.ctlOpacity);
  root.setProperty('--btn-scale', s.btnScale);
  document.body.classList.toggle('perf', s.quality === 'BAIXA');
}
// Map the first-launch benchmark result onto our three presets.
export function applyQualityPreset(name) {
  const map = { ULTRA: 'ALTA', ALTO: 'ALTA', MEDIO: 'MEDIA', BAIXO: 'BAIXA' };
  const qn = QUALITY[name] ? name : map[name] || 'MEDIA';
  Object.assign(game.settings, { quality: qn, fps: qn === 'BAIXA' ? 30 : 60, particles: qn !== 'BAIXA', shadows: qn !== 'BAIXA' });
  saveSettings(); applySettings(); events.emit('settings', { k: 'quality', v: qn });
}
