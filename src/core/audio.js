// AUDIO SYSTEM — fully procedural (WebAudio): dynamic music with crossfades + synthesized SFX.
// Zero audio files => tiny download, no decoding memory, works offline.
import { game } from './game.js';
import { rng } from './util.js';

let ctx = null, master, musicBus, sfxBus, voiceBus, reverb, revSend, rainGain, rainSrc;
let noiseBuf = null;
const tracks = {}; let currentTrack = null; let schedTimer = null;
export const audio = { ready: false, current: null };

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);
  musicBus = ctx.createGain(); sfxBus = ctx.createGain(); voiceBus = ctx.createGain();
  musicBus.connect(master); sfxBus.connect(master); voiceBus.connect(master);
  // shared reverb
  reverb = ctx.createConvolver(); reverb.buffer = impulse(2.4, 2.8); revSend = ctx.createGain(); revSend.gain.value = 0.35;
  revSend.connect(reverb); reverb.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // rain ambience bed
  rainGain = ctx.createGain(); rainGain.gain.value = 0; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 0.4;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6000;
  rainSrc = ctx.createBufferSource(); rainSrc.buffer = noiseBuf; rainSrc.loop = true; rainSrc.connect(bp); bp.connect(lp); lp.connect(rainGain); rainGain.connect(sfxBus); rainSrc.start();
  applyVolumes(); audio.ready = true;
  schedTimer = setInterval(schedule, 25);
}
function impulse(sec, decay) { const len = ctx.sampleRate * sec; const b = ctx.createBuffer(2, len, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); } return b; }
export function applyVolumes() { if (!ctx) return; const s = game.settings; musicBus.gain.value = s.music * 0.55; sfxBus.gain.value = s.sfx; voiceBus.gain.value = s.voice * 0.5; }
export function suspendAudio() { if (ctx && ctx.state === 'running') ctx.suspend(); }
export function resumeAudio() { if (ctx && ctx.state === 'suspended') ctx.resume(); }
export function setRain(v) { if (!ctx) return; rainGain.gain.setTargetAtTime(v * 0.09, ctx.currentTime, 0.8); }

// ---------------- instruments ----------------
function env(g, t, a, peak, dcy, sus, rel, end) {
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.setTargetAtTime(sus, t + a, dcy); g.gain.setTargetAtTime(0.0001, end, rel);
}
function voice(out, type, freq, t, dur, { a = 0.01, peak = 0.3, d = 0.1, s = 0.0, r = 0.08, cutoff = 0, detune = 0, send = 0.2 } = {}) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
  const g = ctx.createGain(); let node = o;
  if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; o.connect(f); node = f; }
  node.connect(g); g.connect(out); if (send) { const sg = ctx.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revSend); }
  env(g, t, a, peak, d, s, r, t + dur); o.start(t); o.stop(t + dur + r * 6 + 0.05);
}
const INST = {
  pad(out, n, t, dur, v = 1) { for (const dt of [-8, 7]) voice(out, 'sawtooth', mtof(n), t, dur, { a: 0.5, peak: 0.05 * v, d: 0.6, s: 0.04 * v, r: 0.7, cutoff: 900, detune: dt, send: 0.5 }); },
  warm(out, n, t, dur, v = 1) { voice(out, 'triangle', mtof(n), t, dur, { a: 0.4, peak: 0.08 * v, d: 0.5, s: 0.06 * v, r: 0.9, send: 0.6 }); voice(out, 'sine', mtof(n + 12), t, dur, { a: 0.6, peak: 0.03 * v, d: 0.5, s: 0.02 * v, r: 0.9, send: 0.6 }); },
  bass(out, n, t, dur, v = 1) { voice(out, 'triangle', mtof(n), t, dur, { a: 0.005, peak: 0.28 * v, d: 0.12, s: 0.12 * v, r: 0.05, send: 0 }); voice(out, 'square', mtof(n), t, dur * 0.6, { a: 0.005, peak: 0.05 * v, d: 0.08, s: 0, r: 0.04, cutoff: 400, send: 0 }); },
  pluck(out, n, t, dur, v = 1) { voice(out, 'square', mtof(n), t, 0.12, { a: 0.003, peak: 0.07 * v, d: 0.07, s: 0, r: 0.05, cutoff: 2200, send: 0.3 }); },
  piano(out, n, t, dur, v = 1) { voice(out, 'triangle', mtof(n), t, 0.9, { a: 0.004, peak: 0.16 * v, d: 0.35, s: 0.0, r: 0.4, send: 0.45 }); voice(out, 'sine', mtof(n + 12), t, 0.4, { a: 0.003, peak: 0.04 * v, d: 0.15, s: 0, r: 0.2, send: 0.3 }); },
  bell(out, n, t, dur, v = 1) { voice(out, 'sine', mtof(n), t, 1.2, { a: 0.002, peak: 0.1 * v, d: 0.6, s: 0, r: 0.6, send: 0.6 }); voice(out, 'sine', mtof(n) * 2.76, t, 0.5, { a: 0.002, peak: 0.03 * v, d: 0.2, s: 0, r: 0.3, send: 0.6 }); },
  lead(out, n, t, dur, v = 1) { voice(out, 'sawtooth', mtof(n), t, dur, { a: 0.02, peak: 0.06 * v, d: 0.2, s: 0.04 * v, r: 0.1, cutoff: 1800, send: 0.35 }); },
  kick(out, n, t, dur, v = 1) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.14); g.gain.setValueAtTime(0.55 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3); },
  snare(out, n, t, dur, v = 1) { noise(out, t, 0.16, 1800, 'bandpass', 0.22 * v, 0.15); voice(out, 'triangle', 190, t, 0.06, { a: 0.001, peak: 0.12 * v, d: 0.04, r: 0.03, send: 0 }); },
  hat(out, n, t, dur, v = 1) { noise(out, t, 0.04, 8000, 'highpass', 0.06 * v, 0); },
  tom(out, n, t, dur, v = 1) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(mtof(n), t); o.frequency.exponentialRampToValueAtTime(mtof(n) * 0.5, t + 0.3); g.gain.setValueAtTime(0.3 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.4); },
};
function noise(out, t, dur, freq, type, peak, send = 0) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; const g = ctx.createGain();
  g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(out);
  if (send) { const sg = ctx.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revSend); }
  s.start(t, Math.random()); s.stop(t + dur + 0.02);
}

// ---------------- music definitions ----------------
// chords: arrays of MIDI notes (one per bar). Patterns over 16 steps. 'x' = hit.
const C = (root, q = 'm') => { const iv = { m: [0, 3, 7], M: [0, 4, 7], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], d7: [0, 4, 7, 10], s4: [0, 5, 7] }[q]; return iv.map((i) => root + i); };
const MUSIC = {
  title: { bpm: 70, chords: [C(57), C(53, 'M'), C(48, 'M'), C(52, 'M')], layers: { pad: 'pad', arp: { inst: 'piano', pat: 'x...x...x...x.x.', oct: 12, v: 0.7 }, mel: { inst: 'bell', every: 2, v: 0.6 } } },
  explore: { bpm: 76, chords: [C(50), C(46, 'M'), C(53, 'M'), C(48, 'M')], layers: { pad: 'pad', bass: { pat: 'x.......x.......', v: 0.6 }, arp: { inst: 'pluck', pat: 'x..x..x...x..x..', oct: 24, v: 0.6 }, drums: { hat: '..x...x...x...x.' } } },
  investigate: { bpm: 68, chords: [C(52), C(48, 'M'), C(45), C(47, 'M')], layers: { pad: 'pad', bass: { pat: 'x.........x.....', v: 0.5 }, arp: { inst: 'bell', pat: 'x.....x.....x...', oct: 24, v: 0.45 }, drums: { hat: '....x.......x...' } } },
  combat: { bpm: 132, chords: [C(48), C(44, 'M'), C(51, 'M'), C(46, 'M')], layers: { pad: 'pad', bass: { pat: 'x.x.x.x.x.x.x.xx', v: 0.8 }, arp: { inst: 'pluck', pat: 'xxxxxxxxxxxxxxxx', oct: 24, v: 0.5 }, drums: { kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' } } },
  boss: { bpm: 140, chords: [C(50), C(46, 'M'), C(43), C(45, 'M')], layers: { pad: 'pad', bass: { pat: 'x.xxx.xxx.xxx.xx', v: 0.9 }, arp: { inst: 'pluck', pat: 'x.xx.xx.x.xx.xx.', oct: 24, v: 0.55 }, mel: { inst: 'lead', every: 1, v: 0.8 }, drums: { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx' } } },
  boss2: { bpm: 152, chords: [C(49), C(45, 'M'), C(42, 'M'), C(44, 'M')], layers: { pad: 'pad', bass: { pat: 'xxxxxxxxxxxxxxxx', v: 0.9 }, arp: { inst: 'pluck', pat: 'xxxxxxxxxxxxxxxx', oct: 24, v: 0.55 }, mel: { inst: 'lead', every: 1, v: 0.9 }, drums: { kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x.xx', hat: 'xxxxxxxxxxxxxxxx', tom: '..............xx' } } },
  boss3: { bpm: 164, chords: [C(48), C(51, 'M'), C(46, 'M'), C(43, 'd7')], layers: { pad: 'pad', bass: { pat: 'x.xxx.xxx.xxx.xx', v: 1 }, arp: { inst: 'lead', pat: 'x..x..x..x..x.x.', oct: 12, v: 0.5 }, mel: { inst: 'bell', every: 1, v: 0.9 }, drums: { kick: 'x..xx..xx..xx..x', snare: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', tom: '............xxxx' } } },
  romance: { bpm: 72, chords: [C(53, 'M7'), C(52, 'm7'), C(50, 'm7'), C(48, 'M7')], layers: { pad: 'warm', bass: { pat: 'x.......x.......', v: 0.45 }, arp: { inst: 'piano', pat: 'x.x.x.x.x.x.x.x.', oct: 12, v: 0.6 }, mel: { inst: 'bell', every: 1, v: 0.55 } } },
  sad: { bpm: 58, chords: [C(57), C(53, 'M'), C(50), C(52, 'M')], layers: { pad: 'warm', arp: { inst: 'piano', pat: 'x...x...x...x...', oct: 12, v: 0.55 }, mel: { inst: 'piano', every: 2, v: 0.5 } } },
  wedding: { bpm: 84, chords: [C(50, 'M'), C(45, 'M'), C(47), C(43, 'M')], layers: { pad: 'warm', bass: { pat: 'x...x...x...x...', v: 0.5 }, arp: { inst: 'piano', pat: 'x.xxx.xxx.xxx.xx', oct: 12, v: 0.55 }, mel: { inst: 'bell', every: 1, v: 0.75 }, drums: { kick: 'x.......x.......', hat: '....x.......x...' } } },
  silence: { bpm: 60, chords: [[]], layers: {} },
};

function buildTrack(name) {
  const def = MUSIC[name]; const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(musicBus);
  const r = rng(name.length * 977 + def.bpm);
  // procedural melody per bar (chord tones + passing tones), deterministic per track
  const melody = def.chords.map((ch) => { const notes = []; for (let s = 0; s < 16; s++) { if (s % 4 === 0 ? r() < 0.7 : r() < 0.18) { const base = ch[Math.floor(r() * ch.length)] + 24; notes.push([s, base + (r() < 0.2 ? 2 : 0), s % 4 === 0 ? 3 : 1]); } } return notes; });
  return { name, def, out, step: 0, bar: 0, next: ctx.currentTime + 0.05, melody, alive: true };
}

export function playMusic(name, fade = 1.5) {
  if (!ctx || !MUSIC[name]) { audio.current = name; return; }
  if (currentTrack && currentTrack.name === name) return;
  const now = ctx.currentTime;
  if (currentTrack) { const old = currentTrack; old.out.gain.cancelScheduledValues(now); old.out.gain.setValueAtTime(Math.max(old.out.gain.value, 0.0001), now); old.out.gain.exponentialRampToValueAtTime(0.0001, now + fade); setTimeout(() => { old.alive = false; old.out.disconnect(); delete tracks[old.name + old.id]; }, fade * 1000 + 200); }
  const t = buildTrack(name); t.id = Math.random(); tracks[name + t.id] = t; currentTrack = t; audio.current = name;
  t.out.gain.setValueAtTime(0.0001, now); t.out.gain.exponentialRampToValueAtTime(1, now + fade);
}
export function stopMusic(fade = 1.5) { playMusic('silence', fade); }

function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  const ahead = ctx.currentTime + 0.12;
  for (const k in tracks) {
    const t = tracks[k]; if (!t.alive) continue; const d = t.def; const stepDur = 60 / d.bpm / 4;
    while (t.next < ahead) {
      const s = t.step, ch = d.chords[t.bar % d.chords.length], L = d.layers, tm = t.next;
      if (ch.length) {
        if (s === 0 && L.pad) for (const n of ch) INST[L.pad](t.out, n, tm, stepDur * 15);
        if (L.bass && L.bass.pat[s] === 'x') INST.bass(t.out, ch[0] - 12, tm, stepDur * 1.6, L.bass.v);
        if (L.arp && L.arp.pat[s] === 'x') { const idx = (s + t.bar) % (ch.length + 1); const n = idx === ch.length ? ch[0] + 12 : ch[idx]; INST[L.arp.inst](t.out, n + L.arp.oct, tm, stepDur, L.arp.v); }
        if (L.mel && (t.bar % (L.mel.every || 1) === 0)) for (const [ms, mn, ml] of t.melody[t.bar % t.melody.length]) if (ms === s) INST[L.mel.inst](t.out, mn, tm, stepDur * ml * 2, L.mel.v);
        if (L.drums) for (const dk in L.drums) if (L.drums[dk][s] === 'x') INST[dk](t.out, dk === 'tom' ? 45 + (s % 4) * 3 : 0, tm, stepDur, 0.9);
      }
      t.step++; if (t.step >= 16) { t.step = 0; t.bar++; } t.next += stepDur;
    }
  }
}

// ---------------- SFX ----------------
function sweep(type, f0, f1, dur, peak, out = sfxBus, send = 0.1) {
  const t = ctx.currentTime; const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); o.connect(g); g.connect(out);
  if (send) { const sg = ctx.createGain(); sg.gain.value = send; g.connect(sg); sg.connect(revSend); }
  o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  swing: () => noise(sfxBus, ctx.currentTime, 0.12, 1400 + Math.random() * 600, 'bandpass', 0.18),
  swingHeavy: () => { noise(sfxBus, ctx.currentTime, 0.25, 700, 'bandpass', 0.28); sweep('sine', 200, 60, 0.2, 0.15); },
  hit: () => { noise(sfxBus, ctx.currentTime, 0.08, 900, 'lowpass', 0.4); sweep('square', 180, 60, 0.08, 0.12, sfxBus, 0); },
  hitHeavy: () => { noise(sfxBus, ctx.currentTime, 0.18, 500, 'lowpass', 0.6); sweep('sine', 140, 35, 0.22, 0.4, sfxBus, 0.2); },
  crit: () => { SFX.hit(); sweep('square', 1400, 2400, 0.08, 0.08); },
  dodge: () => noise(sfxBus, ctx.currentTime, 0.2, 3000, 'highpass', 0.12),
  block: () => { sweep('square', 900, 700, 0.08, 0.12); noise(sfxBus, ctx.currentTime, 0.05, 4000, 'highpass', 0.15); },
  parry: () => { sweep('sine', 1600, 2600, 0.25, 0.22, sfxBus, 0.6); sweep('square', 800, 1200, 0.1, 0.06); },
  hurt: () => { sweep('sawtooth', 260, 90, 0.18, 0.18); noise(sfxBus, ctx.currentTime, 0.1, 600, 'lowpass', 0.3); },
  enemyDie: () => { sweep('sawtooth', 300, 40, 0.4, 0.14, sfxBus, 0.3); },
  shot: () => { noise(sfxBus, ctx.currentTime, 0.12, 2500, 'bandpass', 0.35); sweep('square', 600, 80, 0.08, 0.1); },
  boom: () => { noise(sfxBus, ctx.currentTime, 0.6, 300, 'lowpass', 0.7, 0.4); sweep('sine', 90, 25, 0.6, 0.5); },
  pickup: () => { const t = ctx.currentTime; [72, 76, 79].forEach((n, i) => voice(sfxBus, 'square', mtof(n), t + i * 0.05, 0.06, { peak: 0.06, d: 0.05, r: 0.05, send: 0.2 })); },
  coin: () => { const t = ctx.currentTime; voice(sfxBus, 'square', mtof(83), t, 0.05, { peak: 0.05, r: 0.03 }); voice(sfxBus, 'square', mtof(88), t + 0.06, 0.12, { peak: 0.05, r: 0.08 }); },
  click: () => voice(sfxBus, 'square', 880, ctx.currentTime, 0.03, { peak: 0.04, r: 0.02, send: 0 }),
  back: () => voice(sfxBus, 'square', 520, ctx.currentTime, 0.04, { peak: 0.04, r: 0.02, send: 0 }),
  levelup: () => { const t = ctx.currentTime; [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => INST.bell(sfxBus, n, t + i * 0.07, 0.4, 1.2)); },
  quest: () => { const t = ctx.currentTime; [67, 72, 76, 79].forEach((n, i) => INST.piano(sfxBus, n, t + i * 0.09, 0.4, 1)); },
  clue: () => { const t = ctx.currentTime; [64, 71, 67, 74].forEach((n, i) => INST.bell(sfxBus, n, t + i * 0.12, 0.5, 0.9)); },
  memory: () => { const t = ctx.currentTime; [65, 69, 72, 76, 77].forEach((n, i) => INST.piano(sfxBus, n, t + i * 0.16, 0.6, 0.9)); },
  roar: () => { sweep('sawtooth', 120, 40, 1.0, 0.25, sfxBus, 0.5); noise(sfxBus, ctx.currentTime, 0.9, 400, 'lowpass', 0.3, 0.4); },
  ult: () => { sweep('sawtooth', 80, 900, 0.5, 0.15, sfxBus, 0.5); const t = ctx.currentTime; [48, 55, 60, 64].forEach((n) => INST.lead(sfxBus, n, t + 0.4, 0.6, 1.5)); },
  heal: () => { const t = ctx.currentTime; [72, 79, 84].forEach((n, i) => INST.bell(sfxBus, n, t + i * 0.06, 0.3, 0.8)); },
  skill: () => { sweep('triangle', 300, 1200, 0.18, 0.12, sfxBus, 0.3); noise(sfxBus, ctx.currentTime, 0.15, 2000, 'bandpass', 0.15); },
  door: () => { sweep('square', 120, 90, 0.2, 0.08); noise(sfxBus, ctx.currentTime, 0.2, 500, 'lowpass', 0.15); },
  break: () => { noise(sfxBus, ctx.currentTime, 0.4, 900, 'lowpass', 0.5, 0.2); sweep('square', 200, 50, 0.3, 0.1); },
  heartbeat: () => { const t = ctx.currentTime; INST.kick(sfxBus, 0, t, 0, 0.5); INST.kick(sfxBus, 0, t + 0.22, 0, 0.35); },
  alert: () => { voice(sfxBus, 'square', 1200, ctx.currentTime, 0.06, { peak: 0.06, r: 0.03 }); voice(sfxBus, 'square', 1600, ctx.currentTime + 0.08, 0.08, { peak: 0.06, r: 0.04 }); },
  denied: () => voice(sfxBus, 'square', 150, ctx.currentTime, 0.12, { peak: 0.08, r: 0.05, send: 0 }),
  thunder: () => noise(sfxBus, ctx.currentTime, 2.2, 200, 'lowpass', 0.6, 0.6),
  step: () => noise(sfxBus, ctx.currentTime, 0.03, 700, 'lowpass', 0.04),
  // battle hooks
  battleStart: () => { sweep('sawtooth', 220, 880, 0.25, 0.1, sfxBus, 0.3); noise(sfxBus, ctx.currentTime, 0.3, 3000, 'highpass', 0.12); const t = ctx.currentTime; [60, 63, 67].forEach((n, i) => voice(sfxBus, 'square', mtof(n + 12), t + 0.18 + i * 0.05, 0.08, { peak: 0.05, r: 0.05 })); },
  menuConfirm: () => { const t = ctx.currentTime; voice(sfxBus, 'square', mtof(79), t, 0.04, { peak: 0.05, r: 0.03, send: 0 }); voice(sfxBus, 'square', mtof(84), t + 0.05, 0.06, { peak: 0.05, r: 0.04, send: 0 }); },
  attackMiss: () => { noise(sfxBus, ctx.currentTime, 0.18, 1800, 'bandpass', 0.15); sweep('triangle', 500, 200, 0.15, 0.06); },
  playerDamage: () => { sweep('square', 420, 110, 0.16, 0.14, sfxBus, 0); noise(sfxBus, ctx.currentTime, 0.08, 1200, 'lowpass', 0.25); },
  playerDefeat: () => { const t = ctx.currentTime; [64, 60, 57, 52].forEach((n, i) => voice(sfxBus, 'triangle', mtof(n), t + i * 0.18, 0.3, { peak: 0.12, d: 0.2, r: 0.2, send: 0.5 })); noise(sfxBus, t + 0.05, 0.25, 2500, 'highpass', 0.15); },
  victory: () => { const t = ctx.currentTime; [67, 72, 76, 79, 84].forEach((n, i) => INST.bell(sfxBus, n, t + i * 0.08, 0.5, 1.1)); },
  firework: () => { setTimeout(() => SFX.boom(), 500); sweep('sine', 300, 1600, 0.5, 0.05); },
};
export function sfx(name, vol = 1) { if (!ctx || ctx.state !== 'running') return; const f = SFX[name]; if (!f) return; try { if (vol !== 1) { const g = sfxBus.gain.value; f(); } else f(); } catch (e) { /* ignore */ } }
let lastBlip = 0;
export function blip(pitch = 0) { if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (t - lastBlip < 0.045) return; lastBlip = t; voice(voiceBus, 'square', 330 + pitch + Math.random() * 40, t, 0.025, { peak: 0.05, r: 0.02, send: 0 }); }
