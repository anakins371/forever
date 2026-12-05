// SAVE SYSTEM — 3 slots in localStorage (survive closing the app), checksum + backup copy,
// autosave into the active slot at story moments. CONTINUAR loads the most recent slot.
import { game } from './game.js';
import { events } from './events.js';

const VERSION = 2;
const key = (n) => `ft_save_${n}`;
const bak = (n) => `ft_save_${n}_bak`;
export const CHAPTER_NAMES = { 1: 'A Noite do Pedido' };

function checksum(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); }

export function newGameData() {
  return {
    version: VERSION, created: Date.now(),
    chapter: 1, step: 'intro', flags: {},
    player: { level: 1, xp: 0, hp: 100, energy: 100 },
    money: 0,
    inventory: [{ id: 'bandagem', qty: 2 }, { id: 'caixinha', qty: 1 }],
    equip: { weapon: null },
    quests: {},       // id -> { state: 'active'|'done', steps: { stepId: true }, count: {} }
    tracked: null,    // quest shown on the HUD
    clues: {},        // id -> { found: time, notes: { field: true } }
    location: { x: null, y: null },
    stats: { playtime: 0, kills: 0, deaths: 0 },
    completed: false,
  };
}

export function listSlots() { const out = []; for (let n = 1; n <= 3; n++) out.push({ n, meta: readMeta(n) }); return out; }
export function latestSlot() {
  let best = null;
  for (const s of listSlots()) if (s.meta && !s.meta.corrupt && (!best || s.meta.time > best.meta.time)) best = s;
  return best ? best.n : null;
}
function readMeta(n) {
  try { const raw = localStorage.getItem(key(n)); if (!raw) return null; const o = JSON.parse(raw); if (o.v !== VERSION) return null; return o.meta || null; } catch (e) { return { corrupt: true }; }
}
function parse(raw) {
  const o = JSON.parse(raw); if (!o || o.v !== VERSION || !o.data || o.sum !== checksum(JSON.stringify(o.data))) throw new Error('checksum');
  return o;
}
export function loadSlot(n) {
  let o = null;
  try { const raw = localStorage.getItem(key(n)); if (raw) o = parse(raw); } catch (e) {
    console.warn('save corrupt, trying backup', e);
    try { const rb = localStorage.getItem(bak(n)); if (rb) o = parse(rb); } catch (e2) { o = null; }
  }
  return o ? migrate(o.data) : null;
}
function migrate(d) {
  const fresh = newGameData();
  const fill = (dst, src) => { for (const k in src) { if (dst[k] === undefined) dst[k] = src[k]; else if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && typeof dst[k] === 'object') fill(dst[k], src[k]); } };
  fill(d, fresh); d.version = VERSION; return d;
}

export function writeSlot(n, data, reason = 'manual') {
  if (!n || !data) return false;
  const meta = { chapter: data.chapter, chapterName: CHAPTER_NAMES[data.chapter] || '', level: data.player.level, playtime: data.stats.playtime, time: Date.now(), completed: data.completed, power: data._power || 10 };
  const payload = { v: VERSION, meta, data, sum: checksum(JSON.stringify(data)) };
  try {
    const prev = localStorage.getItem(key(n)); if (prev) localStorage.setItem(bak(n), prev);
    localStorage.setItem(key(n), JSON.stringify(payload));
    events.emit('saved', { n, reason }); return true;
  } catch (e) { console.error('save failed', e); events.emit('save-failed', { n }); return false; }
}
export function deleteSlot(n) { try { localStorage.removeItem(key(n)); localStorage.removeItem(bak(n)); } catch (e) { /* storage unavailable */ } }

// Called at story moments: chapter start, mission complete, important cutscenes, boss defeat, new area.
let lastAuto = 0;
export function autosave(reason = 'auto', force = false) {
  if (!game.slot || !game.data) return false;
  const now = performance.now(); if (!force && now - lastAuto < 1200) return false; lastAuto = now;
  snapshotLocation();
  return writeSlot(game.slot, game.data, reason);
}
export function snapshotLocation() {
  const p = game.player; if (!p || !game.data || p.dead) return;
  game.data.location = { x: Math.round(p.x), y: Math.round(p.y) };
}

export function fmtTime(sec) { sec = Math.floor(sec || 0); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return h ? `${h}h ${String(m).padStart(2, '0')}min` : `${m}min ${String(s).padStart(2, '0')}s`; }
export function fmtDate(t) { const d = new Date(t); const p = (v) => String(v).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; }
