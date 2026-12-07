// DIALOGUE SYSTEM — mobile text boxes, tap to advance, typewriter, portraits, choices.
import { game } from '../core/game.js';
import { S } from '../core/state.js';
import { blip, sfx } from '../core/audio.js';
import { portraitURL as spritePortrait } from '../art/sprites.js';
import { esc } from '../core/util.js';
import { showControls } from '../core/input.js';

export const SPEAKERS = {
  gui: { name: 'Gui', por: 'gui', pitch: -60 },
  gui_serio: { name: 'Gui', por: 'gui_serio', pitch: -70 },
  fe: { name: 'Fê', por: 'fe', pitch: 120 },
  arnaldo: { name: 'Seu Arnaldo', por: 'idoso', pitch: -110 },
  tonho: { name: 'Seu Tonho', por: 'vendedor', pitch: -40 },
  musico: { name: 'Músico', por: 'musico', pitch: -20 },
  moca: { name: 'Moça', por: 'moca', pitch: 90 },
  garota: { name: 'Garota', por: 'garota', pitch: 140 },
  senhora: { name: 'Dona Cida', por: 'senhora', pitch: 60 },
  jovem: { name: 'Corredor', por: 'jovem', pitch: 10 },
  vigia: { name: 'Vigia', por: 'vigia', pitch: -150 },
  capanga: { name: 'Capanga', por: 'thug', pitch: -100 },
  capanga2: { name: 'Capanga', por: 'thug', pitch: -90 },
  capanga3: { name: 'Capanga', por: 'thug', pitch: -80 },
};

let root, box, typing = null, advanceRes = null, open = false;
// mood → drawn portrait (falls back to the speaker's normal portrait)
const MOODS = {
  gui: { serio: 'gui_serio', happy: 'gui_feliz', love: 'gui_feliz', angry: 'gui_bravo', sad: 'gui_triste' },
  fe: { love: 'fe_feliz', happy: 'fe_feliz' },
  vigia: { angry: 'vigia_raiva' },
};
function portraitURL(sp, mood) {
  const S2 = SPEAKERS[sp]; if (!S2) return null;
  const m = MOODS[sp]?.[mood];
  return (m && spritePortrait(m)) || spritePortrait(S2.por);
}
function ensure() {
  if (root) return; root = document.getElementById('dialogue');
  root.addEventListener('pointerdown', (e) => { if (e.target.closest('.btn')) return; e.preventDefault(); tap(); });
  window.addEventListener('keydown', (e) => { if (!open) return; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE' || e.code === 'KeyJ') { if (root.querySelector('.dlg-choices')) return; e.preventDefault(); tap(); } });
}
function tap() { if (typing) { typing.finish(); return; } if (advanceRes) { const r = advanceRes; advanceRes = null; sfx('click'); r(); } }

export function openDialogue() {
  ensure(); if (open) return; open = true; root.classList.remove('hidden');
  if (!game.state.has(S.CUTSCENE)) { game.state.push(S.DIALOGUE); showControls(false); }
}
export function closeDialogue() {
  if (!open) return; open = false; root.classList.add('hidden'); root.innerHTML = ''; box = null;
  if (game.state.has(S.DIALOGUE)) { game.state.pop(S.DIALOGUE); if (game.state.playerControl) showControls(true); }
}
export const isDialogueOpen = () => open;

function render(sp, mood, narration) {
  const S2 = SPEAKERS[sp]; const url = narration ? null : portraitURL(sp, mood);
  if (!box) { root.innerHTML = `<div class="dlg"><div class="dlg-por"></div><div class="dlg-box panel"><div class="dlg-name"></div><div class="dlg-text"></div><div class="dlg-next">▼</div></div></div>`; box = root.firstElementChild; }
  box.classList.toggle('narration', !!narration);
  const por = box.querySelector('.dlg-por'); por.classList.toggle('none', !url); if (url) { por.style.backgroundImage = `url(${url})`; }
  por.classList.toggle('right', sp !== 'gui' && sp !== 'gui_serio' && !!url); box.classList.toggle('right', sp !== 'gui' && sp !== 'gui_serio' && !!url);
  box.querySelector('.dlg-name').textContent = S2 ? S2.name : (sp || '');
  return box.querySelector('.dlg-text');
}

function typeText(el, text, pitch) {
  return new Promise((res) => {
    const html = esc(text).replace(/\*(.+?)\*/g, '<em>$1</em>');
    const plain = text.replace(/\*/g, ''); let i = 0; const speed = (game.settings.fastText ? 140 : 46) * (game.settings.textSpeed || 1);
    const t0 = performance.now(); el.innerHTML = ''; box.querySelector('.dlg-next').style.visibility = 'hidden';
    const finish = () => { el.innerHTML = html; typing = null; box.querySelector('.dlg-next').style.visibility = 'visible'; cancelAnimationFrame(raf); res(); };
    let raf;
    const step = () => { const n = Math.floor((performance.now() - t0) / 1000 * speed); if (n > i) { i = n; el.textContent = plain.slice(0, i); if (i % 2 === 0) blip(pitch); } if (i >= plain.length) finish(); else raf = requestAnimationFrame(step); };
    typing = { finish }; if (window.__csSkip?.()) return finish(); raf = requestAnimationFrame(step);
  });
}

export async function say(sp, text, mood = '') {
  openDialogue(); const el = render(sp, mood, false);
  await typeText(el, text, SPEAKERS[sp]?.pitch || 0);
  if (window.__csSkip?.()) return;
  await new Promise((r) => (advanceRes = r));
}
export async function narrate(text) {
  openDialogue(); const el = render(null, '', true); await typeText(el, text, -200); if (window.__csSkip?.()) return; await new Promise((r) => (advanceRes = r));
}
export async function choose(options, sp = 'gui') {
  openDialogue(); if (window.__csStopSkip) window.__csStopSkip();
  if (!box) render(sp, '', false);
  box.querySelector('.dlg-next').style.visibility = 'hidden';
  return new Promise((res) => {
    const wrap = document.createElement('div'); wrap.className = 'dlg-choices';
    options.forEach((o, i) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = o; b.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); sfx('click'); wrap.remove(); res(i); }); wrap.appendChild(b); });
    root.appendChild(wrap);
    const key = (e) => { const n = parseInt(e.key, 10); if (n >= 1 && n <= options.length) { window.removeEventListener('keydown', key); wrap.remove(); res(n - 1); } };
    window.addEventListener('keydown', key);
  });
}
// convenience for NPC talks: run an async conversation inside DIALOGUE state
// Gui gestures (talk animation) for the whole conversation, only when talking to an NPC outside cutscenes
export async function talk(fn) {
  if (open && !game.state.has(S.CUTSCENE)) return;
  const npcChat = !game.state.has(S.CUTSCENE); if (npcChat) game.npcTalk = true;
  try { openDialogue(); await fn(); } catch (e) { console.error(e); } finally { closeDialogue(); if (npcChat) { game.npcTalk = false; game.talkWith = null; } }
}
