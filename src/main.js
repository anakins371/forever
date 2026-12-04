// FOREVER TOGETHER — boot + main loop (fixed virtual pixel resolution, FPS cap, battery saving, hitstop/slow-mo).
import { game } from './core/game.js';
import { events } from './core/events.js';
import { loadHeroArt } from './art/hd.js';
import { StateMachine, S } from './core/state.js';
import { loadSettings, q, saveSettings, applyQualityPreset } from './core/settings.js';
import { initInput, pollInput, input } from './core/input.js';
import { initAudio, playMusic, setRain } from './core/audio.js';
import { camera } from './core/camera.js';
import { analyzeDevice } from './core/device.js';
import { fx } from './world/fx.js';
import { lighting, weather } from './world/lighting.js';
import { cs } from './systems/cutscene.js';
import { initQuests } from './systems/quests.js';
import { initFlow, updateFlow } from './systems/flow.js';
import { initStory } from './story/story.js';
import { hud } from './ui/hud.js';
import { showTitle, showAnalyzing } from './ui/menus.js';
import './entities/boss.js'; // registers boss pseudo-types

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
game.canvas = canvas; game.ctx = ctx; game.state = new StateMachine();

function resize() {
  const W = innerWidth, H = innerHeight; const vh = H < 380 ? 208 : H < 520 ? 224 : 240;
  game.vh = vh; game.vw = Math.max(320, Math.round((vh * W) / Math.max(1, H)));
  const rs = game.settings && game.settings.perfMode ? 1 : 2;
  const rsChanged = rs !== game.rs; game.rs = rs;
  canvas.width = game.vw * rs; canvas.height = game.vh * rs; ctx.imageSmoothingEnabled = false;
  if (rsChanged && game.region) game.region.rebake();
}
events.on('settings', ({ k }) => { if (k === 'perfMode' || k === 'quality') resize(); });
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));

// ---------------------------------------------------------------- loop
let last = performance.now(), lastDraw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { last = now; return; }
  // FPS cap + battery saver (idle for 25s in exploration → 30 FPS)
  let fps = q().fps; if (game.state.base === S.TITLE || (game.state.base === S.EXPLORATION && input.idleTime() > 25 && !cs.active)) fps = Math.min(fps, 30);
  if (now - lastDraw < 1000 / fps - 2) return; lastDraw = now;
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
}
function update(dt) {
  pollInput();
  const st = game.state;
  if (game.region && st.simulating && !game.paused) {
    let sdt = dt * game.timeScale; if (game.hitstop > 0) { game.hitstop -= dt; sdt = 0; }
    game.time += sdt; game.dt = sdt; game.frame++;
    game.region.update(sdt); fx.update(sdt); cs.update(dt);
    camera.update(dt); lighting.update(dt);
  } else if (st.base === S.TITLE) { game.time += dt; }
  weather.update(dt);
  updateFlow(dt); hud.update(dt);
  input.endFrame();
}
function render() {
  const W = game.vw, H = game.vh;
  ctx.setTransform(game.rs, 0, 0, game.rs, 0, 0); ctx.imageSmoothingEnabled = false;
  if (game.region && game.player) {
    const cx = camera.rx, cy = camera.ry;
    game.region.render(ctx);
    lighting.render(ctx, cx, cy, game.region.allLights());
    weather.render(ctx);
    fx.drawNums(ctx, cx, cy);
    lighting.vignette(ctx);
    if (fx.flashA > 0) { ctx.globalAlpha = fx.flashA; ctx.fillStyle = fx.flashCol; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  } else {
    // title backdrop: night city with rain
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#07060f'); g.addColorStop(1, '#1a0f22'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const t = game.time;
    for (let i = 0; i < 40; i++) { const x = (i * 53) % W, h = 20 + ((i * 37) % 60); ctx.fillStyle = '#0d0b16'; ctx.fillRect(x, H - h, 22, h); if ((i + Math.floor(t)) % 5 === 0) { ctx.fillStyle = 'rgba(242,195,91,.5)'; ctx.fillRect(x + 6, H - h + 6, 2, 2); } }
    weather.render(ctx);
  }
}

// ---------------------------------------------------------------- boot
async function boot() {
  loadSettings(); resize(); await loadHeroArt(); initInput(); hud.init(); initQuests(); initFlow(); initStory();
  // orientation lock where supported (installed PWA / Capacitor)
  try { await screen.orientation?.lock?.('landscape'); } catch (e) { /* not allowed in browser tab */ }
  weather.set(0.5, 0.4);
  requestAnimationFrame(frame);
  // first launch: benchmark and pick a quality preset
  if (!game.settings.autoDetected) {
    const a = showAnalyzing();
    try { const r = await analyzeDevice((p) => a.progress(p)); applyQualityPreset(r.preset); a.result(`Qualidade recomendada: ${r.preset}`); }
    catch (e) { applyQualityPreset('MEDIO'); }
    game.settings.autoDetected = true; saveSettings();
    await new Promise((r) => setTimeout(r, 900)); a.close();
  }
  showTitle();
  // audio needs a user gesture on mobile
  const unlock = () => { initAudio(); playMusic('title', 1.5); setRain(0.4); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
window.addEventListener('error', (e) => console.error('[erro]', e.message));
boot();
