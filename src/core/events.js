// Tiny pub/sub bus so systems stay decoupled (quests listen to combat, etc.)
const map = new Map();
export const events = {
  on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); return () => map.get(type)?.delete(fn); },
  off(type, fn) { map.get(type)?.delete(fn); },
  emit(type, payload = {}) { const s = map.get(type); if (!s) return; for (const fn of [...s]) { try { fn(payload); } catch (e) { console.error('[event]', type, e); } } },
};
