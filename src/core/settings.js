// Player settings (separate from save slots). Persisted in localStorage.
import { game } from './game.js';
import { events } from './events.js';

const KEY = 'ft_settings_v1';

export const QUALITY = {
  BAIXO: { fps: 30, particles: 0.3, lights: 6, lightGlow: false, shadows: false, rain: 0.35, fog: false, effects: 0.5, reflections: false },
  MEDIO: { fps: 60, particles: 0.6, lights: 12, lightGlow: true, shadows: true, rain: 0.6, fog: true, effects: 0.8, reflections: false },
  ALTO: { fps: 60, particles: 1, lights: 20, lightGlow: true, shadows: true, rain: 1, fog: true, effects: 1, reflections: true },
  ULTRA: { fps: 60, particles: 1.4, lights: 32, lightGlow: true, shadows: true, rain: 1.4, fog: true, effects: 1.2, reflections: true },
};

export const DEFAULT_LAYOUT = {
  joy: { x: 0.14, y: 0.72, s: 1 },
  attack: { x: 0.885, y: 0.74, s: 1.25 },
  heavy: { x: 0.775, y: 0.84, s: 1 },
  dodge: { x: 0.94, y: 0.52, s: 1 },
  block: { x: 0.83, y: 0.56, s: 0.9 },
  skill1: { x: 0.69, y: 0.71, s: 0.9 },
  skill2: { x: 0.735, y: 0.52, s: 0.9 },
  ult: { x: 0.95, y: 0.3, s: 0.9 },
  lock: { x: 0.84, y: 0.36, s: 0.7 },
  interact: { x: 0.62, y: 0.86, s: 1 },
};
export const COMPACT_LAYOUT = {
  joy: { x: 0.12, y: 0.76, s: 0.85 },
  attack: { x: 0.9, y: 0.8, s: 1.05 },
  heavy: { x: 0.81, y: 0.88, s: 0.8 },
  dodge: { x: 0.95, y: 0.62, s: 0.8 },
  block: { x: 0.86, y: 0.66, s: 0.75 },
  skill1: { x: 0.74, y: 0.78, s: 0.75 },
  skill2: { x: 0.78, y: 0.63, s: 0.75 },
  ult: { x: 0.95, y: 0.44, s: 0.75 },
  lock: { x: 0.88, y: 0.48, s: 0.6 },
  interact: { x: 0.66, y: 0.9, s: 0.85 },
};

export function defaults() {
  return {
    quality: 'MEDIO', perfMode: false, fps: 60, shadows: true, particles: 1, effects: 1, autoDetected: false,
    sensitivity: 1, invertCam: false, autoCam: true, autoTarget: true, lockOn: true, aimAssist: 0.6,
    vibration: true, music: 0.7, sfx: 0.8, voice: 0.6,
    difficulty: 'NORMAL', textSpeed: 1, screenShake: 1,
    hudOpacity: 0.9, ctlOpacity: 0.78, btnScale: 1,
    layoutPreset: 'PADRAO', layout: JSON.parse(JSON.stringify(DEFAULT_LAYOUT)),
  };
}

export function loadSettings() {
  let s = defaults();
  try { const raw = localStorage.getItem(KEY); if (raw) s = Object.assign(s, JSON.parse(raw)); } catch (e) { console.warn('settings corrupt, using defaults'); }
  // ensure layout keys exist after updates
  for (const k in DEFAULT_LAYOUT) if (!s.layout[k]) s.layout[k] = { ...DEFAULT_LAYOUT[k] };
  game.settings = s; applySettings(); return s;
}
export function saveSettings() { try { localStorage.setItem(KEY, JSON.stringify(game.settings)); } catch (e) { /* storage full */ } }
export function setSetting(k, v) { game.settings[k] = v; saveSettings(); applySettings(); events.emit('settings', { k, v }); }

const PERF = { particles: 0.35, lights: 8, lightGlow: false, shadows: true, rain: 0.35, fog: false, effects: 0.6, reflections: false, anim: false };
export function q() { const s = game.settings; if (s.perfMode) return { ...PERF, fps: s.fps, particles: PERF.particles * s.particles, effects: PERF.effects * s.effects, shadows: s.shadows };
  const base = QUALITY[s.quality] || QUALITY.MEDIO; return { ...base, fps: s.fps, shadows: s.shadows && base.shadows !== undefined ? s.shadows : base.shadows, particles: base.particles * s.particles, effects: base.effects * s.effects }; }

export function applySettings() {
  const s = game.settings; const root = document.documentElement.style;
  root.setProperty('--hud-op', s.hudOpacity);
  root.setProperty('--ctl-op', s.ctlOpacity);
  root.setProperty('--btn-scale', s.btnScale);
  document.body.classList.toggle('perf', !!s.perfMode);
}
export function applyQualityPreset(name) {
  const p = QUALITY[name]; if (!p) return;
  Object.assign(game.settings, { quality: name, fps: p.fps, shadows: p.shadows, particles: 1, effects: 1, perfMode: name === 'BAIXO' });
  saveSettings(); applySettings(); events.emit('settings', { k: 'quality', v: name });
}
