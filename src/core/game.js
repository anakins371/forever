// Shared runtime context. Systems import this instead of each other where possible.
import { events } from './events.js';

export const game = {
  canvas: null, ctx: null,
  vw: 400, vh: 225, // virtual (pixel) resolution
  rs: 2,            // render scale: device pixels per world pixel (1 in performance mode)
  time: 0, dt: 0, frame: 0,
  data: null,      // current save data (progress)
  slot: null,      // active save slot (1..3)
  settings: null,
  region: null, player: null,
  state: null,
  hitstop: 0,
  timeScale: 1,
  running: false,
  paused: false,
};

export const flag = (k) => !!(game.data && game.data.flags[k]);
export function setFlag(k, v = true) {
  if (!game.data) return;
  game.data.flags[k] = v;
  events.emit('flag', { k, v });
}
export const chapter = () => (game.data ? game.data.chapter : 1);
