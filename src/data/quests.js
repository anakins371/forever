// MISSIONS — chapter 1. Each step completes in order; the HUD shows the first unfinished one.
export const QUESTS = {
  encontro: {
    name: 'O ENCONTRO', reward: { xp: 30 },
    steps: [{ id: 'mirante', text: 'Encontre Fê no Mirante' }],
  },
  sobreviver: {
    name: 'A NOITE DO PEDIDO', reward: { xp: 50 },
    steps: [{ id: 'capangas', text: 'Derrote os capangas', count: 4 }],
  },
  pista: {
    name: 'UMA PRIMEIRA PISTA', reward: { xp: 100, money: 50 },
    steps: [
      { id: 'local', text: 'Investigue o local', count: 2 },
      { id: 'foto', text: 'Encontre a fotografia' },
      { id: 'simbolo', text: 'Examine o símbolo' },
      { id: 'npc', text: 'Converse com alguém do parque' },
      { id: 'proximo', text: 'Descubra o próximo local' },
    ],
  },
  vigia: {
    name: 'O VIGIA', reward: { xp: 60 },
    steps: [
      { id: 'beco', text: 'Atravesse o beco' },
      { id: 'galpao', text: 'Vá até o Galpão 9' },
      { id: 'derrotar', text: 'Derrote o Vigia' },
    ],
  },
};
