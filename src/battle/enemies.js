// BATTLE ENEMIES — stats, AGIR options, lines and which attack pattern each enemy turn uses.
// Pure data + small pure helpers; the BattleManager applies the effects.
import { game } from '../core/game.js';
import { pick } from '../core/util.js';

export const DIFF = {
  FACIL: { label: 'FÁCIL', dmg: 0.6, hp: 0.8, speed: 0.85, tele: 1.2 },
  NORMAL: { label: 'NORMAL', dmg: 1, hp: 1, speed: 1, tele: 1 },
  DIFICIL: { label: 'DIFÍCIL', dmg: 1.35, hp: 1.25, speed: 1.12, tele: 0.9 },
};
export const diff = () => DIFF[game.settings?.difficulty] || DIFF.NORMAL;

// AGIR effects (applied by the manager):
//   guard: next LUTAR on this enemy ×1.5 · angry: next enemy turn a bit faster
//   weaken: next enemy turn deals half damage · calm: next enemy turn has fewer projectiles
//   reveal: say the next pattern and lengthen its warnings · analyze: PERFECT hits ×1.35 for the battle
//   flee: the enemy runs away when hurt enough (counts as defeated, half XP)
export const KINDS = {
  capanga: {
    name: 'CAPANGA', sprite: 'thug', hp: 36, atk: 5, xp: 20, money: [4, 8], drop: { item: 'bandagem', chance: 0.25 },
    acts: [
      { id: 'provocar', label: 'PROVOCAR', desc: 'Ele baixa a guarda, mas ataca mais rápido.' },
      { id: 'intimidar', label: 'INTIMIDAR', desc: 'O próximo ataque dele causa metade do dano.' },
      { id: 'conversar', label: 'CONVERSAR', desc: 'Pode acalmá-lo. Ferido, ele pode fugir.' },
    ],
    lines: ['Fica quieto, playboy!', 'Ela já era. Desiste.', 'Vai apanhar calado!', 'O Vigia mandou te apagar.', 'Ninguém vai te ajudar aqui.'],
    flavor: ['Os capangas estalam os dedos.', 'Um capanga ri baixinho por trás da máscara.', 'A chuva escorre pelas máscaras pretas.', 'Eles trocam olhares. Estão nervosos.'],
    cycle: ['socos', 'pedras', 'linhas', 'socos2'],
  },
  vigia: {
    name: 'VIGIA', sprite: 'vigia', hp: 240, atk: 8, xp: 120, money: [30, 30], boss: true, phase2At: 0.5,
    acts: [
      { id: 'observar', label: 'OBSERVAR', desc: 'Revela o próximo ataque e alonga os avisos.' },
      { id: 'provocar', label: 'PROVOCAR', desc: 'A guarda dele abre, mas ele fica furioso.' },
      { id: 'analisar', label: 'ANALISAR', desc: 'Mostra os pontos fracos dele.' },
    ],
    lines: ['Você não devia ter vindo até aqui.', 'Ela já está longe. Volta pra casa.', 'Teimosia não é coragem, garoto.', 'Vou te ensinar a ficar no chão.'],
    lines2: ['Chega de brincadeira.', 'Você não sabe com quem está mexendo.', 'O Chefe vai adorar saber de você.', 'Cai logo!'],
    flavor: ['O Vigia bloqueia a porta do galpão.', 'O Vigia ajusta as luvas, sem pressa.', 'Atrás dele, a lua cortada pichada na parede.'],
    flavor2: ['O Vigia respira pesado. Os olhos dele não piscam.', 'O chão treme a cada passo dele.', 'O Vigia não está mais se segurando.'],
    cycle: ['jabs', 'pesado', 'investida', 'garrafas'],
    cycle2: ['combo', 'onda', 'furia', 'pesado2', 'garrafas2'],
  },
};

export const PATTERN_NAMES = {
  socos: 'SOCOS', pedras: 'CHUVA DE PEDRAS', linhas: 'LINHAS', socos2: 'SOCOS CRUZADOS',
  jabs: 'JABS', pesado: 'SOCO PESADO', investida: 'INVESTIDA', garrafas: 'GARRAFAS',
  combo: 'COMBO', onda: 'ONDA DE CHOQUE', furia: 'FÚRIA', pesado2: 'SOCO PESADO', garrafas2: 'GARRAFAS',
};
export const PATTERN_TIPS = {
  socos: 'Socos atravessam a arena pelos lados.', pedras: 'Pedras caem de cima.', linhas: 'Faixas marcadas explodem.', socos2: 'Socos dos dois lados ao mesmo tempo.',
  jabs: 'Socos rápidos mirando você.', pesado: 'Colunas marcadas recebem um soco do alto.', investida: 'Ele avança em linha reta pela faixa marcada.', garrafas: 'Garrafas estouram e espalham cacos.',
  combo: 'Colunas e socos juntos.', onda: 'Faixas explodem em sequência, de baixo para cima.', furia: 'Duas investidas seguidas.', pesado2: 'Mais colunas, avisos mais curtos.', garrafas2: 'Mais garrafas, mais cacos.',
};

export function makeEnemy(kind, i) {
  const K = KINDS[kind]; const hp = Math.round(K.hp * diff().hp);
  return { kind, K, i, name: K.name + (K.boss ? '' : ''), sprite: K.sprite, hp, maxHp: hp, atk: K.atk, phase: 1, dead: false, fled: false,
    guard: 0, angry: 0, talked: 0, hurtT: 0, flash: 0, deadT: 0, x: 0, y: 0 };
}
export function nextPattern(lead, turn) {
  const K = lead.K; const list = lead.phase === 2 && K.cycle2 ? K.cycle2 : K.cycle;
  return list[turn % list.length];
}
export const enemyLine = (e) => pick(e.phase === 2 && e.K.lines2 ? e.K.lines2 : e.K.lines);
export const enemyFlavor = (e) => pick(e.phase === 2 && e.K.flavor2 ? e.K.flavor2 : e.K.flavor);
