// ITEMS — chapter 1 only. Categories: ARMAS, CONSUMÍVEIS, ITENS DE MISSÃO, OUTROS.
export const CATS = [
  { id: 'weapon', name: 'ARMAS' },
  { id: 'consumable', name: 'CONSUMÍVEIS' },
  { id: 'quest', name: 'ITENS DE MISSÃO' },
  { id: 'other', name: 'OUTROS' },
];
export const ITEMS = {
  luvas: { name: 'Luvas de Couro', cat: 'weapon', icon: 'gloves', atk: 4, power: 5, desc: 'Luvas gastas com reforço nos dedos. Cada soco pesa um pouco mais.' },
  bandagem: { name: 'Bandagem', cat: 'consumable', icon: 'bandage', heal: 40, max: 9, desc: 'Recupera 40 de HP. Não resolve tudo, mas ajuda a continuar de pé.' },
  pipoca: { name: 'Pipoca do Seu Tonho', cat: 'consumable', icon: 'popcorn', heal: 15, max: 9, desc: 'Recupera 15 de HP. Ainda quentinha, no saquinho listrado.' },
  chave: { name: 'Chave Enferrujada', cat: 'quest', icon: 'key', desc: 'Chave do portão de serviço do mirante. Seu Arnaldo emprestou sem fazer perguntas.' },
  fotografia: { name: 'Fotografia', cat: 'quest', icon: 'photo', desc: 'Uma foto de Fê, tirada de longe, dias atrás. No verso, um símbolo desenhado à mão.' },
  bilhete: { name: 'Bilhete do Vigia', cat: 'quest', icon: 'note', desc: '"PÍER 7 — 03:00. A garota vai direto para o Chefe." Escrito às pressas.' },
  caixinha: { name: 'Caixinha do Anel', cat: 'other', icon: 'ring', desc: 'Veludo vermelho. Dentro, o anel que esperou meses por esta noite. A resposta ainda não veio.' },
};
