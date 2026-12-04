// BOSSES — each with phases that change attacks, behaviour, arena light, music and difficulty.
export const BOSSES = {
  brutus: {
    name: 'Brutus', title: 'Capitão dos Chacais', look: 'brutus', level: 5, hp: 520, atk: 12, def: 5, speed: 42, r: 8, xp: 520, money: 160, rank: 'CAPITÃO',
    weakness: 'Quando erra uma investida e bate na parede, fica atordoado e vulnerável.',
    projectile: { style: 'bullet', col: '#ffd060' },
    phases: [
      { at: 1, name: 'Fúria do Chacal', moves: ['combo', 'charge', 'combo', 'slam'], music: 'boss', cd: 1.2 },
      { at: 0.5, name: 'Sem Freio', moves: ['charge', 'charge', 'slam', 'quake', 'summon', 'combo'], speedMul: 1.25, cd: 0.9, summon: ['capanga', 'capanga'], music: 'boss2', light: { dark: 0.62, tint: '#1a0606' } },
    ],
    extra: ['quake'],
    loot: ['taco'],
  },
  navalha: {
    name: 'Navalha', title: 'Executora do Véu', look: 'navalha', level: 10, hp: 900, atk: 15, def: 7, speed: 70, r: 6, xp: 1400, money: 320, rank: 'EXECUTORA',
    weakness: 'Depois de uma sequência de investidas, ela para para recuperar o fôlego.',
    projectile: { style: 'bullet', col: '#e0e6f0' },
    phases: [
      { at: 1, name: 'Lâmina Fria', moves: ['dash', 'fan', 'combo', 'teleport', 'dash'], music: 'boss', cd: 1.0 },
      { at: 0.5, name: 'Mil Cortes', moves: ['dash', 'clones', 'fan', 'teleport', 'dash', 'combo'], speedMul: 1.2, cd: 0.75, music: 'boss2', light: { dark: 0.72, tint: '#100818' } },
    ],
    extra: ['ring'],
    loot: ['luvas_taticas'],
  },
  ferro: {
    name: 'Ferro', title: 'Líder Regional — Porto', look: 'ferro', level: 15, hp: 1900, atk: 21, def: 14, speed: 36, r: 9, xp: 2600, money: 520, rank: 'LÍDER REGIONAL', backstab: 1.5,
    weakness: 'Armadura pesada na frente. Ataques pelas costas causam +50% de dano.',
    projectile: { style: 'bullet', col: '#ffb347' },
    phases: [
      { at: 1, name: 'Muralha do Porto', moves: ['slam', 'charge', 'combo', 'quake'], music: 'boss', cd: 1.3 },
      { at: 0.55, name: 'Carga Pesada', moves: ['rain', 'quake', 'charge', 'summon', 'slam'], speedMul: 1.15, cd: 1.0, summon: ['escudeiro', 'atirador'], music: 'boss2', light: { dark: 0.68, tint: '#140c04' } },
    ],
    extra: ['ring'],
    loot: ['colete'],
  },
  corvo: {
    name: 'Corvo', title: 'Líder Regional — Distrito', look: 'corvo', level: 19, hp: 2200, atk: 24, def: 12, speed: 58, r: 6, xp: 3600, money: 700, rank: 'LÍDER REGIONAL',
    weakness: 'Depois de três disparos precisa recarregar — e fica exposto.',
    projectile: { style: 'bullet', col: '#ff4a55' },
    phases: [
      { at: 1, name: 'Olho no Escuro', moves: ['snipe', 'fan', 'snipe', 'teleport', 'snipe'], music: 'boss', cd: 1.1 },
      { at: 0.5, name: 'Revoada', moves: ['snipe', 'summon', 'fan', 'snipe', 'rain', 'teleport', 'snipe'], speedMul: 1.15, cd: 0.85, summon: ['atirador', 'sombra'], music: 'boss2', light: { dark: 0.8, tint: '#06040c' } },
    ],
    extra: ['ring'],
    loot: ['sobretudo'],
  },
  cinza: {
    name: 'Cinza', title: 'Comandante do Véu', look: 'cinza', level: 23, hp: 3200, atk: 28, def: 16, speed: 66, r: 7, xp: 5200, money: 900, rank: 'COMANDANTE',
    weakness: 'Fica lento e visível por um instante logo após cada teleporte.',
    projectile: { style: 'orb', col: '#ff3344' },
    phases: [
      { at: 1, name: 'Brasa', moves: ['teleport', 'combo', 'ring', 'dash', 'teleport'], music: 'boss', cd: 1.0, aura: '#ff3344' },
      { at: 0.5, name: 'Incêndio', moves: ['teleport', 'clones', 'rain', 'ring', 'dash', 'combo', 'teleport'], speedMul: 1.25, cd: 0.7, music: 'boss2', aura: '#ff3344', light: { dark: 0.75, tint: '#1a0204' } },
    ],
    extra: ['fan'],
    loot: ['corrente'],
  },
  valen: {
    name: 'Dante Valen', title: 'O Anfitrião', look: 'valen', level: 27, hp: 5200, atk: 31, def: 18, speed: 58, r: 7, xp: 9000, money: 2000, rank: 'LÍDER FINAL',
    weakness: 'Quando as luzes se apagam, o sistema da mansão cai — e ele também fica vulnerável.',
    projectile: { style: 'card', col: '#f4f0e8' },
    phases: [
      { at: 1, name: 'O Anfitrião', moves: ['fan', 'combo', 'ring', 'slam', 'fan'], music: 'boss', cd: 1.1, light: { dark: 0.35, tint: '#1a1006' } },
      { at: 0.66, name: 'O Véu', moves: ['summon', 'teleport', 'rain', 'charge', 'fan', 'combo', 'teleport'], speedMul: 1.15, cd: 0.9, summon: ['executor', 'medico'], music: 'boss2', look: 'valen2', light: { dark: 0.6, tint: '#2a0208' }, aura: '#ff3344' },
      { at: 0.33, name: 'Sem Máscara', moves: ['dash', 'quake', 'combo', 'ring', 'dash', 'snipe', 'teleport'], speedMul: 1.35, cd: 0.6, music: 'boss3', look: 'valen2', blackout: true, vuln: 1.25, light: { dark: 0.9, tint: '#000004' }, aura: '#ff3344' },
    ],
    extra: ['clones'],
    loot: [],
  },
};
