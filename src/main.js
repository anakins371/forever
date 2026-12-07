// FOREVER TOGETHER — boot + main loop (virtual pixel resolution, FPS cap, hitstop/slow-mo).
import { game } from './core/game.js';
import { events } from './core/events.js';
import { StateMachine, S } from './core/state.js';
import { loadSettings, q, saveSettings, applyQualityPreset } from './core/settings.js';
import { initInput, pollInput, input } from './core/input.js';
import { initAudio, playMusic, setRain, applyVolumes } from './core/audio.js';
import { camera } from './core/camera.js';
import { analyzeDevice } from './core/device.js';
import { loadSprites } from './art/sprites.js';
import { fx } from './world/fx.js';
import { lighting, weather } from './world/lighting.js';
import { cs } from './systems/cutscene.js';
import { initFlow, updateFlow } from './systems/flow.js';
import { battle } from './battle/battle.js';
import { heart, projectiles } from './battle/arena.js';
import { hud } from './ui/hud.js';
import { initAchievements } from './systems/achievements.js';
import { showTitle, showAnalyzing } from './ui/menus.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
game.canvas = canvas; game.ctx = ctx; game.state = new StateMachine();

function resize() {
  const W = innerWidth, H = innerHeight; const vh = H < 380 ? 208 : H < 520 ? 224 : 240;
  game.vh = vh; game.vw = Math.max(320, Math.round((vh * W) / Math.max(1, H)));
  const rs = q().rs; const changed = rs !== game.rs; game.rs = rs;
  canvas.width = game.vw * rs; canvas.height = game.vh * rs; ctx.imageSmoothingEnabled = false;
  if (changed && game.stage) game.stage.rebake();
  if (game.player) camera.snap(game.player.x);
}
events.on('settings', ({ k }) => { if (k === 'quality') resize(); if (k === 'music' || k === 'sfx' || k === 'voice') applyVolumes(); });
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));

// ---------------------------------------------------------------- loop
let last = performance.now(), lastDraw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = now; return; }
  let fps = q().fps; if (game.state.base === S.TITLE) fps = 30;
  if (now - lastDraw < 1000 / fps - 2) return; lastDraw = now;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  try { update(dt); render(); } catch (e) { console.error('[frame]', e); }
}
function update(dt) {
  pollInput();
  const st = game.state;
  if (game.stage && st.simulating && !game.paused) {
    let sdt = dt * game.timeScale; if (game.hitstop > 0) { game.hitstop -= dt; sdt = 0; }
    game.time += sdt; game.dt = sdt; game.frame++;
    game.stage.update(sdt); fx.update(sdt); cs.update(dt);
    camera.update(dt); lighting.update(dt);
  } else if (st.base === S.BATTLE) {
    if (st.battling) { game.time += dt; battle.update(dt); }
  } else if (st.base === S.TITLE) game.time += dt;
  battle.updatePost(dt);
  weather.update(dt);
  updateFlow(dt); hud.update(dt);
  input.endFrame();
}
function render() {
  ctx.setTransform(game.rs, 0, 0, game.rs, 0, 0); ctx.imageSmoothingEnabled = false;
  if (game.state.base === S.BATTLE && battle.active) { battle.render(ctx, renderWorld); return; }
  renderWorld();
  if (battle.post.a > 0 && game.stage) { ctx.globalAlpha = battle.post.a; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, game.vw, game.vh); ctx.globalAlpha = 1; }
}
function renderWorld() {
  const W = game.vw, H = game.vh;
  ctx.setTransform(game.rs, 0, 0, game.rs, 0, 0); ctx.imageSmoothingEnabled = false;
  if (game.stage && game.player) {
    const cx = camera.rx, cy = camera.ry;
    game.stage.render(ctx);
    lighting.render(ctx, cx, cy, game.stage.allLights());
    weather.render(ctx);
    fx.drawNums(ctx, cx, cy);
    lighting.vignette(ctx);
    if (game.stage.warmth > 0) { ctx.globalAlpha = game.stage.warmth * 0.12; ctx.fillStyle = '#ff9a50'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (fx.flashA > 0) { ctx.globalAlpha = fx.flashA; ctx.fillStyle = fx.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  } else { ctx.fillStyle = '#05040a'; ctx.fillRect(0, 0, W, H); }
}

// ---------------------------------------------------------------- boot
async function boot() {
  loadSettings(); resize(); await loadSprites(); initInput(); hud.init(); initFlow(); initAchievements();
  try { await screen.orientation?.lock?.('landscape'); } catch (e) { /* only allowed when installed */ }
  weather.set(0.45, 0.4);
  requestAnimationFrame(frame);
  if (!game.settings.autoDetected) {
    const a = showAnalyzing();
    try { const r = await analyzeDevice((p) => a.progress(p)); applyQualityPreset(r.preset); a.result(`Qualidade recomendada: ${({ ULTRA: 'ALTA', ALTO: 'ALTA', MEDIO: 'MÉDIA', BAIXO: 'BAIXA' })[r.preset] || 'MÉDIA'}`); }
    catch (e) { applyQualityPreset('MEDIA'); }
    game.settings.autoDetected = true; saveSettings(); resize();
    await new Promise((r) => setTimeout(r, 700)); a.close();
  }
  showTitle();
  // audio needs a user gesture on mobile
  const unlock = () => { initAudio(); if (game.state.base === S.TITLE) playMusic('title', 1.5); setRain(0.4); removeEventListener('pointerdown', unlock, true); removeEventListener('keydown', unlock, true); };
  addEventListener('pointerdown', unlock, true); addEventListener('keydown', unlock, true);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('error', (e) => console.error('[erro]', e.message));
window.__game = game;
window.__battle = { battle, heart, projectiles }; // automated playtests
boot();
