// FLOW — new game / load / quit, stage setup, battle defeat → retry from checkpoint, autosave hooks,
// playtime, app background handling, keyboard pause/menu.
import { game } from '../core/game.js';
import { S } from '../core/state.js';
import { events } from '../core/events.js';
import { newGameData, loadSlot, writeSlot, autosave, snapshotLocation } from '../core/save.js';
import { camera } from '../core/camera.js';
import { input, showControls, setExplorationControls } from '../core/input.js';
import { suspendAudio, resumeAudio, playMusic, setRain } from '../core/audio.js';
import { Stage } from '../world/stage.js';
import { fx } from '../world/fx.js';
import { lighting, weather } from '../world/lighting.js';
import { Player } from '../entities/player.js';
import { battle } from '../battle/battle.js';
import { cs } from './cutscene.js';
import { closeDialogue } from './dialogue.js';
import { power } from './progression.js';
import { hud } from '../ui/hud.js';
import { showTitle, showPause, showGameMenu, showDeath, closeAllScreens } from '../ui/menus.js';
import { toast } from '../ui/toast.js';
import { chapter1 } from '../story/chapter1.js';

export function startNewGame(slot) {
  game.slot = slot; game.data = newGameData(); game.data._power = power();
  writeSlot(slot, game.data, 'silent');
  enterGame();
}
export function loadGame(slot) {
  const d = loadSlot(slot);
  if (!d) { toast('Não foi possível carregar este save', 'red'); return; }
  game.slot = slot; game.data = d; enterGame(); events.emit('game-loaded');
}
function enterGame() {
  battle.abort(); closeAllScreens(); closeDialogue(); fx.clear(); cs.actors.clear(); game.npcTalk = false;
  game.stage = new Stage(); game.checkpoint = null; game.timeScale = 1; game.hitstop = 0; game.paused = false;
  const d = game.data;
  game.player = game.stage.add(new Player(d.location.x ?? 80, d.location.y ?? 205));
  game.state.clear(S.EXPLORATION);
  lighting.set(0.62, '#070614', true); weather.set(0.45, 0.4); setRain(0.45);
  hud.show(true); setExplorationControls(true);
  chapter1.start(game.stage, d); // places everything for the saved story step and may play a cutscene
  camera.snap(game.player.x);
}

export function quitToTitle(skipSave = false) {
  if (!skipSave && game.data && !game.player?.dead && !cs.active && game.state.base === S.EXPLORATION) autosave('quit', true);
  cs.skipping = true; closeDialogue(); setTimeout(() => (cs.skipping = false), 50);
  battle.abort();
  game.stage = null; game.player = null; game.data = null; game.slot = null; game.checkpoint = null; game.paused = false; game.timeScale = 1;
  fx.clear(); hud.show(false); setExplorationControls(true); showControls(false); lighting.blackout = false;
  document.getElementById('fade').classList.remove('on');
  showTitle();
}

// checkpoint: { retry() } — set by the battle when it opens (TENTAR NOVAMENTE restarts that battle)
export function retryCheckpoint() {
  const P = game.player; if (!P) return;
  if (game.checkpoint?.retry) { game.checkpoint.retry(); return; }
  P.revive(); battle.abort(); game.state.setBase(S.EXPLORATION); setExplorationControls(true);
}

export function initFlow() {
  events.on('ui-pause', () => { if (game.state.playerControl || game.state.battling) showPause(); });
  events.on('ui-menu', () => { if (game.state.playerControl) showGameMenu(); });
  events.on('key-pause', () => { if (game.state.playerControl || game.state.battling) showPause(); });
  events.on('key-menu', () => { if (game.state.playerControl) showGameMenu(); });
  events.on('quest', (q) => { if (q.kind === 'done') setTimeout(() => autosave('quest', true), 300); });
  events.on('levelup', () => { if (game.data) game.data._power = power(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      suspendAudio(); input.clearAll();
      if (game.data && game.state.playerControl && game.state.base === S.EXPLORATION) autosave('background', true);
      if (game.data && game.state.battling) showPause();
    } else resumeAudio();
  });
  addEventListener('pagehide', () => { if (game.data && game.state.base === S.EXPLORATION && game.state.playerControl) { snapshotLocation(); autosave('background', true); } });
}
export function updateFlow(dt) {
  if (game.data && game.state.base !== S.TITLE && !game.paused) game.data.stats.playtime += dt;
  if (game.stage && game.state.simulating) chapter1.update?.(dt);
}
