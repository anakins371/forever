// GAME FLOW — new game / continue, region travel with autosave, exploration↔combat switching, kill rewards,
// death & retry, level-up screen, app interruptions (calls, notifications, background), return to title.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { S } from '../core/state.js';
import { input, showControls } from '../core/input.js';
import { newGameData, loadSlot, autosave, snapshotLocation } from '../core/save.js';
import { playMusic, sfx, suspendAudio, resumeAudio, setRain } from '../core/audio.js';
import { loadRegion } from '../world/region.js';
import { lighting, weather } from '../world/lighting.js';
import { fx } from '../world/fx.js';
import { Player } from '../entities/player.js';
import { ENEMIES } from '../data/enemies.js';
import { gainXP, xpScale, invalidateStats, stats } from './progression.js';
import { addMoney, rollLoot, grantLoot } from './inventory.js';
import { ITEMS, RARITY } from '../data/items.js';
import { clearTokens } from './combat.js';
import { hud } from '../ui/hud.js';
import { toast } from '../ui/toast.js';
import { showTitle, showDeath, showLevelUp, openPause, openMenu, closeAllScreens, showLoading, hideLoading } from '../ui/menus.js';
import { story } from '../story/story.js';
import { randi, chance, dist } from '../core/util.js';

let lastSafe = null, calm = 0, safeT = 0, pendingLvl = null, hbT = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const regionMusic = () => (game.region ? game.region.def.music() : 'explore');

async function enterWorld(region, spawn, pos) {
  closeAllScreens(); invalidateStats(); clearTokens();
  game.player = new Player(); game.state.clear(S.EXPLORATION); game.currentBoss = null; game.loading = true;
  await loadRegion(region, spawn, pos);
  game.loading = false; lastSafe = { x: game.player.x, y: game.player.y };
  hud.show(true); hud.hideBoss(); showControls(true); playMusic(regionMusic(), 1.2); hud.showRegion(game.region.def);
}

export async function newGame(slot, difficulty = 'NORMAL') {
  showLoading('PREPARANDO A NOITE PERFEITA...');
  game.data = newGameData(difficulty); game.slot = slot;
  await sleep(300); await enterWorld('mirante', 'S'); hideLoading();
  story.intro();
}
export async function continueGame(slot) {
  const d = loadSlot(slot); if (!d) { toast('Não foi possível ler este save.', 'red'); return false; }
  showLoading('CARREGANDO...');
  game.data = d; game.slot = slot; const L = d.location || {};
  await sleep(200); await enterWorld(L.region || 'mirante', L.anchor || 'S', L.x != null ? { x: L.x, y: L.y } : null); hideLoading();
  if (!d.quests.main1) story.intro();
  toast(`Bem-vindo de volta · Capítulo ${d.chapter}`, 'gold', 2.4);
  return true;
}

export async function travel(to, spawn, opt = {}) {
  if (game.loading) return; game.loading = true;
  const fade = document.getElementById('fade');
  if (!opt.keepFade) { fade.style.transitionDuration = '.45s'; fade.classList.add('on'); sfx('door'); await sleep(480); }
  game.player.setLock(null); clearTokens(); input.clearAll();
  await loadRegion(to, spawn);
  game.state.setBase(S.EXPLORATION); game.currentBoss = null; hud.hideBoss(); lastSafe = { x: game.player.x, y: game.player.y };
  game.loading = false;
  if (!opt.silent) playMusic(regionMusic(), 1.2);
  autosave('travel', true);
  if (!opt.keepFade) fade.classList.remove('on');
  if (!opt.silent) hud.showRegion(game.region.def);
}

export function toTitle() {
  closeAllScreens(); game.state.clear(S.TITLE); hud.show(false); hud.hideBoss(); showControls(false);
  if (game.region) game.region.entities.length = 0; game.region = null; game.player = null; game.data = null; game.slot = null;
  lighting.blackout = false; weather.set(0.5, 0.4); setRain(0.4); document.getElementById('fade').classList.remove('on');
  playMusic('title', 1.5); showTitle();
}

// ---------------------------------------------------------------- per-frame
export function updateFlow(dt) {
  if (!game.data || !game.region || !game.player) return;
  const st = game.state; const P = game.player;
  game.data.stats.playtime += dt;
  // menus via buttons/keys
  if (st.playerControl) {
    if (input.pressed('pause')) return openPause();
    if (input.pressed('menu')) return openMenu('inv');
    if (input.pressed('map')) return openMenu('map');
    if (input.pressed('clues')) return openMenu('clues');
  }
  if (!st.simulating || st.has(S.CUTSCENE)) return;
  // exploration <-> combat
  if (st.base === S.EXPLORATION || st.base === S.COMBAT) {
    let threat = 0;
    for (const e of game.region.entities) if (e.kind === 'enemy' && !e.dead && e.aggroed && dist(e.x, e.y, P.x, P.y) < 230) threat++;
    if (threat) { calm = 0; if (st.base === S.EXPLORATION) { st.setBase(S.COMBAT); playMusic('combat', 0.6); setTimeout(toastTip, 400); } }
    else if (st.base === S.COMBAT) { calm += dt; if (calm > 1.6) { st.setBase(S.EXPLORATION); playMusic(regionMusic(), 2); P.setLock(null); } }
  }
  // remember a safe spot for retries
  if (st.base === S.EXPLORATION && P.state !== 'dead') { safeT -= dt; if (safeT <= 0) { safeT = 2; if (game.region.walkable(P.x, P.y, 6)) lastSafe = { x: P.x, y: P.y }; } }
  // low HP heartbeat
  const lowHp = P.hp > 0 && P.hp < stats().maxHp * 0.25; hbT -= dt; if (lowHp && hbT <= 0 && st.base !== S.EXPLORATION) { hbT = 0.9; sfx('heartbeat'); }
  if (pendingLvl && st.playerControl && st.base === S.EXPLORATION) { const p = pendingLvl; pendingLvl = null; showLevelUp(p); }
}
function toastTip() {
  const t = game.data.tutorial; if (t.combatTip) return; t.combatTip = 1;
  toast('💡 Combo: 👊 👊 👊 → 💥 · Bloqueie (🛡) no instante do golpe para CONTRA-ATACAR', 'blue', 5);
}

// ---------------------------------------------------------------- rewards
function onKill({ e, type, level, respawned, enc, boss }) {
  if (boss || e.clone) return; const d = game.data; if (!d) return; d.stats.kills++;
  const D = ENEMIES[type]; const P = game.player;
  const xp = Math.round(e.xp * xpScale(level) * (respawned ? 0.35 : 1) * (e.summoned ? 0.4 : 1));
  if (xp > 0) { gainXP(xp, 'kill'); fx.num(e.x, e.y - 30, `+${xp} XP`, '#b07cff'); }
  const m = Math.round(randi(D.money[0], D.money[1]) * (respawned ? 0.5 : 1) * (1 + level * 0.08)); if (m > 0) { addMoney(m, true); fx.num(e.x + 6, e.y - 22, `+R$${m}`, '#f2c35b'); sfx('coin'); }
  if (P) P.ult = Math.min(100, P.ult + (e.elite ? 10 : 4));
  if (!respawned || chance(0.4)) {
    const loot = rollLoot(e.elite ? 'elite' : 'normal', level); grantLoot(loot);
    for (const l of loot) toast(`+ ${ITEMS[l.id].icon} ${ITEMS[l.id].name}${l.inst ? ` · ${RARITY[l.inst.rarity]}` : ''}`, l.inst ? ['', 'green', 'blue', 'blue', 'gold'][l.inst.rarity] : '', 2.2);
  }
  if (enc && enc !== 'boss-add') {
    const left = game.region.entities.some((x) => x.kind === 'enemy' && !x.dead && x.enc === enc);
    if (!left && !d.cleared[enc]) { d.cleared[enc] = true; events.emit('encounter-cleared', { enc }); if (!respawned) { toast('✔ Área limpa', 'green', 1.8); autosave('encounter'); } }
    else if (!left) events.emit('encounter-cleared', { enc });
  }
}

// ---------------------------------------------------------------- death & retry
function onDeath() {
  if (!game.data || game.state.has(S.DEAD)) return;
  game.data.stats.deaths++; game.state.push(S.DEAD); showControls(false); playMusic('sad', 1.5);
  showDeath({ retry, reload: () => continueGame(game.slot), title: toTitle });
}
function retry() {
  const R = game.region, P = game.player;
  const b = game.currentBoss;
  if (b) {
    for (const [k, v] of R.anchorEnts) { const arr = Array.isArray(v) ? v : [v]; if (arr.includes(b)) { arr.forEach((x) => (x.remove = true)); R.anchorEnts.delete(k); } }
    b.remove = true; game.currentBoss = null; hud.hideBoss();
  }
  for (const e of R.entities) if (e.kind === 'enemy') { if (e.summoned || e.enc === 'boss-add') e.remove = true; else if (!e.dead) { e.hp = e.maxHp; e.aggroed = false; e.alerted = false; e.x = e.home.x; e.y = e.home.y; e.setState('idle'); e.stunT = 0; } }
  clearTokens(); lighting.blackout = false;
  const atm = R.def.atmosphere(); lighting.set(atm.dark, atm.tint, true);
  P.revive(); const sp = lastSafe || R.anchor('S') || { x: P.x, y: P.y }; P.x = sp.x; P.y = sp.y; P.setLock(null);
  game.state.pop(S.DEAD); game.state.setBase(S.EXPLORATION); R.refreshAnchors();
  showControls(true); playMusic(regionMusic(), 1); fx.flash('#000', 0.6);
}

// ---------------------------------------------------------------- interruptions
function onHide() {
  if (!game.data) { suspendAudio(); return; }
  if (game.state.playerControl || game.state.has(S.CUTSCENE) || game.state.has(S.DIALOGUE)) { if (game.state.playerControl) openPause(); }
  snapshotLocation(); autosave('background', true); input.clearAll(); suspendAudio(); game.paused = true;
}
function onShow() { game.paused = false; resumeAudio(); }

export function initFlow() {
  events.on('enemy-killed', onKill);
  events.on('player-dead', onDeath);
  events.on('boss-defeated', ({ id, boss }) => story.queue(() => story.bossDefeated(id, boss)));
  events.on('levelup', ({ ups }) => {
    sfx('levelup'); const P = game.player; if (P) { fx.text(P.x, P.y - 34, 'LEVEL UP!', '#ffd060'); fx.burst(P.x, P.y - 10, 24, { col: ['#ffd060', '#ff9cc2'], min: 20, max: 80, life: 0.7, glow: true }); }
    toast(`⬆ NÍVEL ${game.data.player.level}! +${ups.length * 2} pontos de atributo${game.data.flags.skillsUnlocked ? ` · +${ups.length} habilidade` : ''}`, 'gold', 3.2);
    pendingLvl = { ups, from: (pendingLvl?.from ?? ups[0].from), to: game.data.player.level, before: pendingLvl?.before ?? ups[0].before, after: ups[ups.length - 1].after };
  });
  events.on('state', ({ base }) => { if (base === S.BOSS) calm = 0; });
  events.on('saved', ({ reason }) => { if (['travel', 'boss', 'chapter', 'quest', 'manual'].includes(reason)) toast('💾 Salvo', '', 1.1); });
  events.on('save-failed', () => toast('Falha ao salvar (armazenamento cheio?)', 'red', 3));
  document.addEventListener('visibilitychange', () => (document.hidden ? onHide() : onShow()));
  window.addEventListener('pagehide', () => { if (game.data) { snapshotLocation(); autosave('background', true); } });
  window.addEventListener('blur', () => { if (game.data && game.state.playerControl) input.clearAll(); });
}
