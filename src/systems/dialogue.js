// DIALOGUE SYSTEM — mobile text boxes, tap to advance, typewriter, portraits, choices.
import { game } from '../core/game.js';
import { S } from '../core/state.js';
import { blip, sfx } from '../core/audio.js';
import { getPortrait } from '../art/sprites.js';
import { lookOf } from '../entities/npc.js';
import { esc } from '../core/util.js';
import { showControls } from '../core/input.js';

export const SPEAKERS = {
  gui: { name: 'Gui', img: { '': 'gui.webp', neutral: 'gui_neutral.webp', smirk: 'gui_smirk.webp', angry: 'gui_angry.webp', sad: 'gui_neutral.webp' }, pitch: -60 },
  fe: { name: 'Fê', img: { '': 'fe.webp', happy: 'fe_happy.webp', love: 'fe_love.webp', neutral: 'fe_neutral.webp', sad: 'fe_neutral.webp' }, pitch: 120 },
  rafa: { name: 'Rafa', look: 'rafa', pitch: -20 }, lucia: { name: 'Dona Lúcia', look: 'lucia', pitch: 60 }, jorge: { name: 'Seu Jorge', look: 'jorge', pitch: -90 },
  marta: { name: 'Detetive Marta', look: 'marta', pitch: 20 }, bia: { name: 'Bia', look: 'bia', pitch: 90 }, ze: { name: 'Tio Zé', look: 'ze', pitch: -110 },
  leo: { name: 'Léo', look: 'leo', pitch: 30 }, heitor: { name: 'Heitor', look: 'heitor', pitch: -40 }, padre: { name: 'Celebrante', look: 'padre', pitch: -70 },
  brutus: { name: 'Brutus', look: 'brutus', pitch: -140 }, navalha: { name: 'Navalha', look: 'navalha', pitch: 70 }, ferro: { name: 'Ferro', look: 'ferro', pitch: -150 },
  corvo: { name: 'Corvo', look: 'corvo', pitch: -30 }, cinza: { name: 'Cinza', look: 'cinza', pitch: -80 }, valen: { name: 'Dante Valen', look: 'valen', pitch: -100 },
  capanga: { name: 'Capanga', look: 'capanga', pitch: -100 }, civ1: { name: 'Morador', look: 'civ1', pitch: 0 }, civ2: { name: 'Moradora', look: 'civ2', pitch: 80 }, civ3: { name: 'Trabalhador', look: 'civ3', pitch: -40 },
  cop: { name: 'Policial', look: 'cop', pitch: -30 }, radio: { name: 'Rádio', pitch: -200 },
};

let root, box, typing = null, advanceRes = null, open = false;
const imgCache = {};
function portraitURL(sp, mood) {
  const S2 = SPEAKERS[sp]; if (!S2) return null;
  if (S2.img) return 'assets/img/' + (S2.img[mood] || S2.img['']);
  if (S2.look) return getPortrait(lookOf(S2.look), mood);
  return null;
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
  por.classList.toggle('right', sp !== 'gui' && sp !== 'fe' && !!url);
  box.querySelector('.dlg-name').textContent = S2 ? S2.name : (sp || '');
  return box.querySelector('.dlg-text');
}

function typeText(el, text, pitch) {
  return new Promise((res) => {
    const html = esc(text).replace(/\*(.+?)\*/g, '<em>$1</em>');
    const plain = text.replace(/\*/g, ''); let i = 0; const speed = 48 * (game.settings.textSpeed || 1);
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
export async function talk(fn) { if (open && !game.state.has(S.CUTSCENE)) return; try { openDialogue(); await fn(); } catch (e) { console.error(e); } finally { closeDialogue(); } }
