// Shared runtime context. Systems import this instead of each other where possible.
import { events } from './events.js';

export const game = {
  canvas: null, ctx: null,
  vw: 427, vh: 240, // virtual (pixel) resolution; height follows the screen, width the aspect ratio
  rs: 2,            // render scale: canvas pixels per game pixel (1 on low quality)
  time: 0, dt: 0, frame: 0,
  data: null,       // current save data (progress)
  slot: null,       // active save slot (1..3)
  settings: null,
  stage: null, player: null,
  state: null,
  hitstop: 0,
  timeScale: 1,
  paused: false,
  checkpoint: null, // { x, y, retry() } where a defeat sends the player back
};

export const flag = (k) => !!(game.data && game.data.flags[k]);
export function setFlag(k, v = true) {
  if (!game.data) return;
  game.data.flags[k] = v;
  events.emit('flag', { k, v });
}
