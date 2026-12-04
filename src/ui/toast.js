// Non-blocking notifications.
import { esc } from '../core/util.js';
let el, last = '', lastT = 0;
export function toast(text, cls = '', life = 2.6) {
  el ||= document.getElementById('toasts');
  const now = performance.now(); if (text === last && now - lastT < 800) return; last = text; lastT = now;
  const t = document.createElement('div'); t.className = 'toast ' + cls; t.style.setProperty('--life', life + 's'); t.innerHTML = esc(text);
  el.appendChild(t); while (el.children.length > 4) el.firstElementChild.remove();
  setTimeout(() => t.remove(), (life + 0.5) * 1000);
}
