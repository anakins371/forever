// INVESTIGATION — clue files. Fields fill in as the player learns more (notes unlock by flag).
export const CLUES = {
  foto: {
    num: '#01', name: 'FOTOGRAFIA', icon: 'photo', xp: 25,
    fields: [
      { k: 'local', label: 'LOCALIZAÇÃO', text: 'Mirante do parque, onde Fê foi levada.' },
      { k: 'desc', label: 'DESCRIÇÃO', text: 'Foto de Fê saindo do trabalho, tirada de longe. Alguém a vigiava havia dias.' },
      { k: 'simbolo', label: 'SÍMBOLO ENCONTRADO', text: 'Uma lua crescente cortada por um traço. Desenhada à caneta no verso.', need: 'symbolSeen', locked: 'Examine o verso da foto.' },
      { k: 'conexao', label: 'POSSÍVEL CONEXÃO', text: 'Seu Arnaldo viu o mesmo símbolo pichado no beco, perto do Galpão 9.', need: 'arnaldoTalked', locked: 'Pergunte por aí.' },
    ],
    objective: 'DESCUBRA DE ONDE VEIO A FOTOGRAFIA.',
  },
  bilhete: {
    num: '#02', name: 'BILHETE DO VIGIA', icon: 'note', xp: 25,
    fields: [
      { k: 'local', label: 'LOCALIZAÇÃO', text: 'Galpão 9, no beco atrás do parque.' },
      { k: 'desc', label: 'DESCRIÇÃO', text: '"PÍER 7 — 03:00. A garota vai direto para o Chefe."' },
      { k: 'simbolo', label: 'SÍMBOLO ENCONTRADO', text: 'O mesmo crescente cortado, carimbado no canto do papel.' },
      { k: 'conexao', label: 'POSSÍVEL CONEXÃO', text: 'Fê foi levada para o porto. Quem é o Chefe?' },
    ],
    objective: 'CHEGUE AO PÍER 7.',
  },
};
