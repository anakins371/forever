// Item bases. Instances get level + rarity + rolled stats (see systems/inventory.js).
export const RARITY = ['COMUM', 'INCOMUM', 'RARO', 'ÉPICO', 'LENDÁRIO'];
export const RARITY_KEY = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_MUL = [1, 1.15, 1.35, 1.6, 1.9];
export const SLOT_NAMES = { weapon: 'Arma', jacket: 'Jaqueta', gloves: 'Luvas', shoes: 'Tênis', acc: 'Acessório' };
export const STAT_NAMES = { atk: 'Ataque', def: 'Defesa', hp: 'HP', en: 'Energia', crit: 'Crítico', critDmg: 'Dano Crítico', spd: 'Velocidade' };

export const ITEMS = {
  // ---- weapons ----
  soco_ingles: { name: 'Soco-inglês', icon: '🤜', type: 'weapon', stats: { atk: 8, crit: 0.03 }, speed: 1.12, range: 0, value: 40, desc: 'Leve e rápido. Combos fluidos.' },
  bastao: { name: 'Bastão Retrátil', icon: '🦯', type: 'weapon', stats: { atk: 11 }, speed: 1.0, range: 5, value: 60, desc: 'Equilibrado. Bom alcance.' },
  taco: { name: 'Taco de Beisebol', icon: '🏏', type: 'weapon', stats: { atk: 14, critDmg: 0.1 }, speed: 0.86, range: 7, value: 70, desc: 'Lento, mas cada golpe conta.' },
  cano: { name: 'Cano de Ferro', icon: '🔩', type: 'weapon', stats: { atk: 17 }, speed: 0.76, range: 5, value: 75, desc: 'Pesado. Quebra guardas.' },
  corrente: { name: 'Corrente', icon: '⛓', type: 'weapon', stats: { atk: 12, crit: 0.02 }, speed: 0.95, range: 12, value: 80, desc: 'Alcance longo, controle de grupo.' },
  bengala: { name: 'Bengala de Heitor', icon: '🪄', type: 'weapon', stats: { atk: 24, crit: 0.08, critDmg: 0.25 }, speed: 1.05, range: 7, value: 600, unique: true, fixedRarity: 4, desc: 'A bengala do pai de Fê. Leve, firme e cheia de histórias.' },
  // ---- jackets ----
  moletom: { name: 'Moletom Reforçado', icon: '🧥', type: 'jacket', stats: { def: 4, hp: 25 }, value: 40, desc: 'Confortável e resistente.' },
  couro: { name: 'Jaqueta de Couro', icon: '🧥', type: 'jacket', stats: { def: 6, hp: 14 }, value: 55, desc: 'Clássica.' },
  colete: { name: 'Colete Tático', icon: '🦺', type: 'jacket', stats: { def: 9, hp: 8 }, value: 70, desc: 'Defesa máxima.' },
  sobretudo: { name: 'Sobretudo', icon: '🧥', type: 'jacket', stats: { def: 6, hp: 20, en: 6 }, value: 75, desc: 'Discreto. Bolsos fundos.' },
  // ---- gloves ----
  luvas_couro: { name: 'Luvas de Couro', icon: '🧤', type: 'gloves', stats: { atk: 2, crit: 0.02 }, value: 30, desc: 'Firmeza no soco.' },
  bandagens: { name: 'Bandagens', icon: '🩹', type: 'gloves', stats: { atk: 3, critDmg: 0.12 }, value: 35, desc: 'Velha escola.' },
  luvas_taticas: { name: 'Luvas Táticas', icon: '🧤', type: 'gloves', stats: { atk: 4, crit: 0.03 }, value: 55, desc: 'Reforço nos nós dos dedos.' },
  // ---- shoes ----
  tenis: { name: 'Tênis Branco', icon: '👟', type: 'shoes', stats: { spd: 0.04, def: 1 }, value: 30, desc: 'O de sempre.' },
  coturno: { name: 'Coturno', icon: '🥾', type: 'shoes', stats: { def: 3, hp: 10, spd: 0.01 }, value: 45, desc: 'Pisa firme.' },
  tenis_corrida: { name: 'Tênis de Corrida', icon: '👟', type: 'shoes', stats: { spd: 0.07 }, value: 50, desc: 'Para quem não pode chegar atrasado.' },
  // ---- accessories ----
  relogio: { name: 'Relógio Velho', icon: '⌚', type: 'acc', stats: { en: 8, crit: 0.01 }, value: 40, desc: 'Ainda funciona.' },
  corrente_prata: { name: 'Corrente de Prata', icon: '📿', type: 'acc', stats: { crit: 0.04 }, value: 50, desc: 'Brilha no escuro.' },
  fone: { name: 'Fone de Ouvido', icon: '🎧', type: 'acc', stats: { en: 12 }, value: 45, desc: 'Música ajuda a focar.' },
  pulseira_fe: { name: 'Pulseira da Fê', icon: '💗', type: 'acc', stats: { crit: 0.06, en: 15, hp: 30 }, value: 800, unique: true, fixedRarity: 4, desc: 'Ela fez uma igual pra cada um. "Pra você nunca esquecer de voltar pra casa."' },
  foto_carteira: { name: 'Foto na Carteira', icon: '🖼', type: 'acc', stats: { en: 10, hp: 20 }, value: 200, unique: true, fixedRarity: 2, desc: 'Vocês dois, rindo de alguma coisa que ninguém mais entendeu.' },
  // ---- consumables ----
  curativo: { name: 'Curativo', icon: '🩹', type: 'consumable', heal: 0.3, value: 15, price: 30, desc: 'Recupera 30% do HP.' },
  kit_medico: { name: 'Kit Médico', icon: '🧰', type: 'consumable', heal: 0.7, value: 40, price: 90, desc: 'Recupera 70% do HP.' },
  energetico: { name: 'Energético', icon: '🥤', type: 'consumable', energy: 0.6, value: 15, price: 35, desc: 'Recupera 60% da energia.' },
  cafe: { name: 'Café da Lúcia', icon: '☕', type: 'consumable', heal: 0.2, energy: 0.3, value: 10, price: 25, desc: 'Feito com carinho. Recupera HP e energia.' },
  adrenalina: { name: 'Adrenalina', icon: '💉', type: 'consumable', buff: { dmg: 0.25, t: 20 }, value: 40, price: 110, desc: '+25% de dano por 20s.' },
  pao_queijo: { name: 'Pão de Queijo', icon: '🧀', type: 'consumable', heal: 0.15, value: 5, price: 12, desc: 'Recupera 15% do HP.' },
  // ---- quest items ----
  alianca: { name: 'Aliança', icon: '💍', type: 'quest', desc: 'Três semanas no bolso. Esperando a hora certa.' },
  chave_galpao: { name: 'Chave do Galpão', icon: '🗝', type: 'quest', desc: 'Tirada do Brutus. Etiqueta: "Zona Industrial — G4".' },
  cracha_porto: { name: 'Crachá do Porto', icon: '🪪', type: 'quest', desc: 'Acesso às docas. Nome raspado.' },
  cartao_linha0: { name: 'Cartão Linha Zero', icon: '💳', type: 'quest', desc: 'Cartão magnético preto com o símbolo do Véu.' },
  livro_razao: { name: 'Livro-Razão', icon: '📕', type: 'quest', desc: 'Tudo o que Heitor descobriu. O motivo de tudo.' },
  chave_mansao: { name: 'Chave da Mansão', icon: '🔑', type: 'quest', desc: 'Chave antiga, pesada, com um V gravado.' },
  latas_spray: { name: 'Latas de Spray', icon: '🎨', type: 'quest', stack: true, desc: 'As latas da Bia.' },
  relogio_jorge: { name: 'Relógio do Jorge', icon: '⏱', type: 'quest', desc: 'Relógio de bolso de ouro. Presente do pai dele.' },
  arquivo_policial: { name: 'Arquivo Policial', icon: '📁', type: 'quest', stack: true, desc: 'Arquivos desaparecidos do caso Heitor.' },
};

// loot pools by gear tier (region level / 5)
export const GEAR_POOL = ['soco_ingles', 'bastao', 'taco', 'cano', 'corrente', 'moletom', 'couro', 'colete', 'sobretudo', 'luvas_couro', 'bandagens', 'luvas_taticas', 'tenis', 'coturno', 'tenis_corrida', 'relogio', 'corrente_prata', 'fone'];
export const CONSUMABLE_DROPS = [['pao_queijo', 5], ['curativo', 4], ['energetico', 3], ['kit_medico', 1], ['adrenalina', 0.5]];
export const RARITY_WEIGHTS = {
  normal: [70, 22, 7, 1, 0],
  elite: [35, 38, 20, 6, 1],
  chest: [25, 40, 25, 8, 2],
  boss: [0, 0, 55, 35, 10],
  shop: [50, 40, 10, 0, 0],
};
export const SHOP_STOCK = {
  1: ['pao_queijo', 'curativo', 'energetico', 'cafe'],
  3: ['pao_queijo', 'curativo', 'energetico', 'cafe', 'kit_medico'],
  5: ['curativo', 'energetico', 'kit_medico', 'adrenalina', 'cafe'],
};
