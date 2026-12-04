// QUESTS — main (story), side (world), secret (discovered by exploring).
// Objective types: flag, clue, deduce, boss, talk, item, kill, reach, parry, col, cleared
const mainXp = (ch) => 150 + ch * ch * 90;
export const QUESTS = {
  // ================= MAIN =================
  main1: { type: 'main', ch: 1, title: 'O Pedido', desc: 'Prepare a noite perfeita no Mirante das Estrelas.', objectives: [
    { text: 'Acenda as velas ao redor do gazebo', type: 'flag', flags: ['vela1', 'vela2', 'vela3'] },
    { text: 'Ligue a caixa de som', type: 'flag', flag: 'som' },
    { text: 'Converse com Fê', type: 'flag', flag: 'talkFe1' },
    { text: 'Leve Fê até o gazebo', type: 'flag', flag: 'pedido1' },
    { text: 'Procure por pistas', type: 'clue', list: ['cartao_simbolo', 'presilha_fe'] },
  ], rewards: { xp: 60, money: 20 } },
  main2: { type: 'main', ch: 2, title: 'A Primeira Pista', desc: 'Encontre quem levou Fê. Comece pelo Centro.', objectives: [
    { text: 'Procure testemunhas no Centro', type: 'clue', list: ['testemunho_lucia', 'pichacao_centro'], any: 2, hint: 'Converse com os moradores e investigue paredes.' },
    { text: 'Conecte as pistas no painel de INVESTIGAÇÃO', type: 'deduce', id: 'd1_vila' },
    { text: 'Vá até a Vila Aurora', type: 'reach', region: 'vila' },
    { text: 'Encontre o galpão dos Chacais', type: 'boss', id: 'brutus' },
  ], rewards: { xp: mainXp(2), money: 120, items: ['kit_medico'] } },
  main3: { type: 'main', ch: 3, title: 'Território Inimigo', desc: 'A chave do Brutus abre um galpão na Zona Industrial.', objectives: [
    { text: 'Fale com Seu Jorge e Tio Zé no Centro', type: 'flag', flags: ['jorgeShop', 'zeSkills'] },
    { text: 'Entre na Zona Industrial', type: 'reach', region: 'industrial' },
    { text: 'Investigue o galpão G4', type: 'clue', list: ['manifesto_carga', 'foto_fe_galpao'], hint: 'O escritório e a área dos contêineres.' },
    { text: 'Derrote a Executora no telhado', type: 'boss', id: 'navalha' },
    { text: 'Descubra para onde Fê foi levada', type: 'deduce', id: 'd2_porto' },
  ], rewards: { xp: mainXp(3), money: 300, items: ['kit_medico', 'adrenalina'] } },
  main4: { type: 'main', ch: 4, title: 'A Organização', desc: 'A gangue é só a ponta. Existe algo maior: o Véu Negro.', objectives: [
    { text: 'Encontre a Detetive Marta no Porto', type: 'flag', flag: 'martaHierarquia' },
    { text: 'Investigue a Doca 9', type: 'clue', list: ['registro_doca9', 'foto_heitor', 'radio_porto'], any: 2 },
    { text: 'Derrote o Líder Regional do Porto', type: 'boss', id: 'ferro' },
    { text: 'Descubra a ligação com o passado de Fê', type: 'deduce', id: 'd3_heitor' },
  ], rewards: { xp: mainXp(4), money: 500, items: ['kit_medico'] } },
  main5: { type: 'main', ch: 5, title: 'A Verdade', desc: 'O Distrito Abandonado guarda o passado da família de Fê.', objectives: [
    { text: 'Encontre a antiga casa de Heitor', type: 'clue', list: ['carta_heitor', 'diario_heitor'] },
    { text: 'Confronte quem te traiu', type: 'flag', flag: 'rafaConfronto' },
    { text: 'Derrote o Corvo', type: 'boss', id: 'corvo' },
    { text: 'Descubra onde Fê está', type: 'deduce', id: 'd4_linha0' },
  ], rewards: { xp: mainXp(5), money: 800, items: ['kit_medico', 'kit_medico'] } },
  main6: { type: 'main', ch: 6, title: 'O Esconderijo', desc: 'A Linha Zero. O cofre de Heitor. E, acima dela, Fê.', objectives: [
    { text: 'Atravesse a Linha Zero', type: 'flag', flag: 'plataforma' },
    { text: 'Abra o cofre de Heitor', type: 'clue', list: ['livro_razao'] },
    { text: 'Derrote o Comandante', type: 'boss', id: 'cinza' },
    { text: 'Suba para a Mansão Valen', type: 'reach', region: 'mansao' },
  ], rewards: { xp: mainXp(6), money: 1000, items: ['kit_medico', 'adrenalina'] } },
  main7: { type: 'main', ch: 7, title: 'O Último Chefe', desc: 'Ela está aqui. Só falta ele.', objectives: [
    { text: 'Atravesse a mansão', type: 'flag', flag: 'salaoPorta' },
    { text: 'Derrote Dante Valen', type: 'boss', id: 'valen' },
  ], rewards: { xp: mainXp(7), money: 2000 } },
  main8: { type: 'main', ch: 8, title: 'O Pedido', desc: 'Sem perseguições. Sem inimigos. Só vocês dois.', objectives: [
    { text: 'Caminhe com Fê pelo Mirante', type: 'flag', flag: 'passeio8' },
    { text: 'Leve Fê até o gazebo', type: 'flag', flag: 'pedidoFinal' },
  ], rewards: { xp: 500 } },
  // ================= SIDE =================
  side_bia: { type: 'side', ch: 2, title: 'Arte de Rua', giver: 'bia', desc: 'Bia perdeu as latas de spray quando os Chacais a expulsaram da Zona Industrial.', objectives: [
    { text: 'Recupere as latas de spray (0/3)', type: 'item', item: 'latas_spray', count: 3 },
    { text: 'Devolva as latas para Bia', type: 'flag', flag: 'biaMural' },
  ], rewards: { xp: 500, money: 150, items: ['fone'] } },
  side_ze: { type: 'side', ch: 2, title: 'Treino do Zé', giver: 'ze', desc: 'Tio Zé quer ver se você aprendeu a bloquear no tempo certo.', objectives: [
    { text: 'Faça contra-ataques perfeitos (0/6)', type: 'parry', count: 6 },
    { text: 'Volte ao Tio Zé', type: 'flag', flag: 'zeTreinoOk' },
  ], rewards: { xp: 350, skin: 'urbano', skillPoints: 1 } },
  side_leo: { type: 'side', ch: 3, title: 'O Filho da Lúcia', giver: 'lucia', desc: 'Léo, filho de Dona Lúcia, anda com os Chacais. Ela quer o filho de volta.', objectives: [
    { text: 'Encontre Léo na Vila Aurora', type: 'flag', flag: 'leoAchado' },
    { text: 'Proteja Léo dos Chacais', type: 'cleared', enc: 'leo_enc' },
    { text: 'Leve a notícia para Dona Lúcia', type: 'flag', flag: 'leoSaved' },
  ], rewards: { xp: 900, money: 200, items: ['cafe', 'cafe', 'cafe'] } },
  side_jorge: { type: 'side', ch: 3, title: 'Relíquia de Família', giver: 'jorge', desc: 'Roubaram o relógio de bolso do Seu Jorge. Dizem que está com um capataz na Zona Industrial.', objectives: [
    { text: 'Recupere o relógio do Seu Jorge', type: 'item', item: 'relogio_jorge', count: 1 },
    { text: 'Devolva o relógio', type: 'flag', flag: 'jorgeFriend' },
  ], rewards: { xp: 800, skin: 'formal', money: 100 } },
  side_marta: { type: 'side', ch: 4, title: 'Arquivo Morto', giver: 'marta', desc: 'Os arquivos do caso Heitor sumiram da delegacia. Marta acha que estão espalhados pelo Porto e pelo Distrito.', objectives: [
    { text: 'Encontre os arquivos policiais (0/3)', type: 'item', item: 'arquivo_policial', count: 3 },
    { text: 'Entregue os arquivos para Marta', type: 'flag', flag: 'martaArquivos' },
  ], rewards: { xp: 1800, skin: 'investigador', money: 400 } },
  // ================= SECRET =================
  sec_simbolos: { type: 'secret', ch: 2, title: 'A Marca do Véu', desc: 'Alguém espalhou o símbolo do Véu por toda a cidade. Encontre todos.', objectives: [
    { text: 'Encontre os símbolos escondidos (0/6)', type: 'col', group: 'simbolo', count: 6 },
  ], rewards: { xp: 2000 } },
  sec_cofre: { type: 'secret', ch: 6, title: 'O Cofre Esquecido', desc: 'Uma parede rachada no túnel... tem algo do outro lado.', objectives: [
    { text: 'Explore a passagem secreta', type: 'flag', flag: 'cofreSecreto' },
  ], rewards: { xp: 1500, money: 600 } },
  sec_memorias: { type: 'secret', ch: 1, title: 'Nossa História', desc: 'Lembranças espalhadas pela cidade. Cada uma, um pedaço de vocês dois.', objectives: [
    { text: 'Reúna as memórias (0/10)', type: 'col', group: 'memoria', count: 10 },
  ], rewards: { xp: 1200 } },
};
