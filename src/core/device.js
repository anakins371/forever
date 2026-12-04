// GRAPHICS / DEVICE DETECTION — "ANALISANDO DISPOSITIVO..." micro-benchmark on first launch.
import { makeCanvas } from './util.js';

export async function analyzeDevice(onProgress) {
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  const dpr = window.devicePixelRatio || 1;
  const [c, x] = makeCanvas(480, 270);
  const [spr, sx] = makeCanvas(16, 24); sx.fillStyle = '#e06a9a'; sx.fillRect(2, 2, 12, 20);
  const grad = () => { const g = x.createRadialGradient(240, 135, 0, 240, 135, 120); g.addColorStop(0, 'rgba(255,200,120,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); return g; };
  const frames = 40; const times = [];
  for (let f = 0; f < frames; f++) {
    const t0 = performance.now();
    x.fillStyle = '#111'; x.fillRect(0, 0, 480, 270);
    for (let i = 0; i < 900; i++) x.drawImage(spr, (i * 37 + f * 3) % 470, (i * 53) % 250);
    x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { x.fillStyle = grad(); x.fillRect(0, 0, 480, 270); } x.globalCompositeOperation = 'source-over';
    x.getImageData(0, 0, 1, 1); // force flush
    times.push(performance.now() - t0);
    if (f % 4 === 0) { onProgress?.(f / frames); await new Promise((r) => requestAnimationFrame(r)); }
  }
  times.sort((a, b) => a - b); const med = times[Math.floor(times.length / 2)];
  let score = 0;
  score += med < 2.5 ? 3 : med < 5 ? 2 : med < 9 ? 1 : 0;
  score += cores >= 8 ? 2 : cores >= 6 ? 1 : 0;
  score += mem >= 6 ? 1 : mem <= 2 ? -1 : 0;
  const preset = score >= 6 ? 'ULTRA' : score >= 4 ? 'ALTO' : score >= 2 ? 'MEDIO' : 'BAIXO';
  onProgress?.(1);
  return { preset, med: +med.toFixed(2), cores, mem, dpr };
}
