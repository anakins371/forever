// SAVE SYSTEM — 3 slots + autosave into the active slot, with checksum and backup copy.
import { game } from './game.js';
import { events } from './events.js';

const VERSION = 1;
const key = (n) => `ft_save_${n}`;
const bak = (n) => `ft_save_${n}_bak`;

function checksum(str) { let h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16); }

export function newGameData(difficulty = 'NORMAL') {
  return {
    version: VERSION, created: Date.now(), difficulty,
    chapter: 1, flags: {}, choices: {},
    player: {
      level: 1, xp: 0, attrPoints: 0, skillPoints: 0,
      attrs: { for: 3, def: 2, vit: 3, agi: 2, ene: 2, cri: 1 },
      hp: 9999, energy: 9999, ult: 0,
      skills: {}, slots: [null, null], ultimate: null,
      equip: { weapon: null, jacket: null, gloves: null, shoes: null, acc: null },
      skin: 'casual',
    },
    money: 0,
    inventory: [], // {uid,id,qty,lvl,rarity,stats,plus}
    quests: {}, // id -> {state, prog:{}}
    clues: {}, deductions: {}, wrongDeductions: 0,
    regions: { mirante: { unlocked: true, visited: false } },
    cleared: {}, opened: {}, broken: {},
    collectibles: {}, memories: {},
    bosses: {}, skins: { casual: true },
    location: { region: 'mirante', x: null, y: null, anchor: null },
    stats: { playtime: 0, kills: 0, deaths: 0, damage: 0, clues: 0 },
    tutorial: {},
    completed: false,
  };
}

export function listSlots() {
  const out = [];
  for (let n = 1; n <= 3; n++) out.push({ n, meta: readMeta(n) });
  return out;
}
function readMeta(n) {
  try { const raw = localStorage.getItem(key(n)); if (!raw) return null; const o = JSON.parse(raw); return o.meta || null; } catch (e) { return { corrupt: true }; }
}
function parse(raw) {
  const o = JSON.parse(raw); if (!o || !o.data || o.sum !== checksum(JSON.stringify(o.data))) throw new Error('checksum');
  return o;
}

export function loadSlot(n) {
  let o = null;
  try { const raw = localStorage.getItem(key(n)); if (raw) o = parse(raw); } catch (e) {
    console.warn('save corrupt, trying backup', e);
    try { const rb = localStorage.getItem(bak(n)); if (rb) o = parse(rb); } catch (e2) { o = null; }
  }
  if (!o) return null;
  return migrate(o.data);
}
function migrate(d) {
  // forward-compatible: fill any missing fields from a fresh template
  const fresh = newGameData(d.difficulty);
  const fill = (dst, src) => { for (const k in src) { if (dst[k] === undefined) dst[k] = src[k]; else if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k]) && typeof dst[k] === 'object') fill(dst[k], src[k]); } };
  fill(d, fresh); d.version = VERSION; return d;
}

export function writeSlot(n, data, reason = 'manual') {
  if (!n || !data) return false;
  const meta = {
    chapter: data.chapter, level: data.player.level, region: data.location.region, regionName: data._regionName || '',
    playtime: data.stats.playtime, time: Date.now(), power: data._power || 0, difficulty: data.difficulty, completed: data.completed,
  };
  const payload = { v: VERSION, meta, data, sum: checksum(JSON.stringify(data)) };
  try {
    const prev = localStorage.getItem(key(n)); if (prev) localStorage.setItem(bak(n), prev);
    localStorage.setItem(key(n), JSON.stringify(payload));
    events.emit('saved', { n, reason }); return true;
  } catch (e) { console.error('save failed', e); events.emit('save-failed', { n }); return false; }
}

export function deleteSlot(n) { try { localStorage.removeItem(key(n)); localStorage.removeItem(bak(n)); } catch (e) { /* storage unavailable */ } }

// Called by the game at key moments (missions, bosses, chapters, before big events, on app hide)
let lastAuto = 0;
export function autosave(reason = 'auto', force = false) {
  if (!game.slot || !game.data) return false;
  const now = performance.now(); if (!force && now - lastAuto < 1500) return false; lastAuto = now;
  snapshotLocation();
  return writeSlot(game.slot, game.data, reason);
}
export function snapshotLocation() {
  const p = game.player, r = game.region; if (!p || !r || !game.data) return;
  if (r.noSavePosition) return;
  game.data.location = { region: r.id, x: Math.round(p.x), y: Math.round(p.y), anchor: null };
  game.data._regionName = r.def.name;
}
