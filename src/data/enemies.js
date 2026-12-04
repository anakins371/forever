// Enemy archetypes. Each demands a different strategy (see entities/enemy.js AI).
export const ENEMIES = {
  capanga: { name: 'Capanga', look: 'capanga', ai: 'melee', hp: 46, atk: 9, def: 2, speed: 46, xp: 14, money: [3, 8], r: 5, range: 18, windup: 0.5, cd: [1.1, 2.0], poise: 1, aggro: 95, tip: 'Corpo a corpo. Bloqueie no tempo certo para contra-atacar.' },
  batedor: { name: 'Batedor', look: 'batedor', ai: 'fast', hp: 34, atk: 7, def: 1, speed: 74, xp: 16, money: [4, 9], r: 5, range: 16, windup: 0.32, cd: [0.9, 1.6], poise: 1, aggro: 110, dodge: 0.25, tip: 'Rápido. Avança e recua — espere o avanço e esquive.' },
  brutamontes: { name: 'Brutamontes', look: 'brutamontes', ai: 'heavy', hp: 120, atk: 18, def: 5, speed: 30, xp: 30, money: [8, 16], r: 7, range: 26, windup: 0.85, cd: [1.8, 2.6], poise: 4, superArmor: true, aggro: 90, tip: 'Pesado. Não é interrompido por golpes leves. Esquive do impacto e puna.' },
  atirador: { name: 'Atirador', look: 'atirador', ai: 'ranged', hp: 38, atk: 10, def: 1, speed: 44, xp: 18, money: [5, 10], r: 5, range: 140, windup: 0.7, cd: [1.6, 2.4], poise: 1, aggro: 150, tip: 'À distância. Feche a distância — ou bloqueie perfeitamente para rebater o tiro.' },
  escudeiro: { name: 'Escudeiro', look: 'escudeiro', ai: 'shield', hp: 80, atk: 11, def: 8, speed: 34, xp: 26, money: [6, 12], r: 6, range: 20, windup: 0.6, cd: [1.4, 2.2], poise: 2, aggro: 90, tip: 'Defensivo. Escudo frontal: use ataque PESADO para quebrar a guarda ou ataque pelas costas.' },
  sombra: { name: 'Sombra', look: 'sombra', ai: 'assassin', hp: 44, atk: 16, def: 2, speed: 62, xp: 28, money: [7, 14], r: 5, range: 18, windup: 0.42, cd: [2.2, 3.2], poise: 1, aggro: 140, tip: 'Assassino. Fica invisível e surge pelas costas. Ouça o aviso e esquive.' },
  medico: { name: 'Médico do Véu', look: 'medico', ai: 'support', hp: 36, atk: 5, def: 1, speed: 52, xp: 24, money: [8, 15], r: 5, range: 16, windup: 0.5, cd: [2, 3], poise: 1, aggro: 130, tip: 'Suporte. Cura os aliados — derrube-o primeiro.' },
  executor: { name: 'Executor', look: 'executor', ai: 'elite', hp: 170, atk: 16, def: 9, speed: 52, xp: 60, money: [18, 32], r: 7, range: 22, windup: 0.45, cd: [1.2, 1.9], poise: 5, superArmor: true, elite: true, aggro: 110, dodge: 0.2, tip: 'Elite. Combos rápidos e armadura. Paciência: bloqueie, esquive, contra-ataque.' },
};
// stat scaling per level
export const scaleHp = (b, L) => Math.round(b * (1 + 0.24 * (L - 1)));
export const scaleAtk = (b, L) => b * (1 + 0.17 * (L - 1));
export const scaleDef = (b, L) => Math.round(b * (1 + 0.12 * (L - 1)) + L * 0.6);
export const scaleXp = (b, L) => Math.round(b * (1 + 0.32 * (L - 1)));
