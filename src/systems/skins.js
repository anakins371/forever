// SKIN SYSTEM — cosmetic only (no stat advantages).
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { toast } from '../ui/toast.js';
import { sfx } from '../core/audio.js';

export const SKINS = {
  casual: { name: 'Gui Casual', how: 'Disponível desde o início.' },
  formal: { name: 'Gui Formal', how: 'Missão secundária: Relíquia de Família (Seu Jorge).' },
  urbano: { name: 'Gui Urbano', how: 'Missão secundária: Treino do Zé.' },
  investigador: { name: 'Gui Investigador', how: 'Missão secundária: Arquivo Morto (Marta).' },
  sombrio: { name: 'Gui Sombrio', how: 'Derrote o Comandante Cinza.' },
  especial: { name: 'Gui Especial', how: 'Segredo: encontre todos os Símbolos do Véu.' },
  casamento: { name: 'Gui Casamento', how: 'Conclua a história.' },
};
export function unlockSkin(id) {
  if (!SKINS[id] || game.data.skins[id]) return; game.data.skins[id] = true; sfx('levelup');
  toast(`👕 SKIN DESBLOQUEADA: ${SKINS[id].name}`, 'gold', 3.5); events.emit('skin', { id });
}
export function setSkin(id) { if (!game.data.skins[id]) return false; game.data.player.skin = id; events.emit('skin-set', { id }); return true; }
