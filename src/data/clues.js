// INVESTIGATION data: clues (name, location, description, origin, connections) and deductions.
export const CLUES = {
  // ---- Cap. 1 ----
  cartao_simbolo: { ch: 1, icon: '🃏', name: 'Cartão com Símbolo', loc: 'Mirante das Estrelas', origin: 'Deixado de propósito no gazebo', desc: 'Um cartão preto com uma máscara de chifres pintada à mão. No verso: "Procure pelo símbolo nas cidades. Ela estará onde ele estiver."' },
  presilha_fe: { ch: 1, icon: '📎', name: 'Presilha da Fê', loc: 'Estacionamento do Mirante', origin: 'Caída perto de onde a van estava', desc: 'A presilha prateada que ela nunca tira. Estava longe do gazebo — perto da van. Como se ela tivesse deixado cair de propósito.' },
  // ---- Cap. 2 ----
  testemunho_lucia: { ch: 2, icon: '🗣', name: 'Testemunho: Dona Lúcia', loc: 'Lanchonete da Lúcia — Centro', origin: 'Conversa com Dona Lúcia', desc: '"Uma van cinza passou voando, placa terminando em 47. Foi pro lado da Vila Aurora. Aquilo não era gente boa, não."' },
  pichacao_centro: { ch: 2, icon: '🎭', name: 'Pichação do Símbolo', loc: 'Beco do Centro', origin: 'Parede do beco atrás da praça', desc: 'O mesmo símbolo do cartão, pintado com spray. Abaixo dele, uma seta e o número 7.' },
  placa_47: { ch: 2, icon: '🚐', name: 'Câmera da Conveniência', loc: 'Conveniência 24h — Centro', origin: 'Gravação da câmera de segurança', desc: 'A van cinza aparece às 23:14. Placa final 47. Vira na Rua 7, sentido Vila Aurora.' },
  rafa_estranho: { ch: 2, icon: '❓', name: 'Pergunta Estranha do Rafa', loc: 'Praça do Centro', origin: 'Conversa com Rafa', desc: 'Rafa perguntou se Fê "tinha falado alguma coisa sobre o pai dela". Por que ele perguntaria isso?' },
  ordem_entrega: { ch: 2, icon: '📄', name: 'Ordem de Entrega', loc: 'Galpão dos Chacais — Vila Aurora', origin: 'Bolso do Brutus', desc: '"Entregar a garota inteira no galpão G4. Sem marcas. Ordem do Véu." Assinado apenas com o símbolo.' },
  // ---- Cap. 3 ----
  manifesto_carga: { ch: 3, icon: '📋', name: 'Manifesto de Carga', loc: 'Escritório — Zona Industrial', origin: 'Mesa do escritório do galpão G4', desc: '"Carga especial G4 → Porto, Doca 9. Transporte noturno. Prioridade máxima."' },
  foto_fe_galpao: { ch: 3, icon: '📷', name: 'Foto de Fê', loc: 'Contêineres — Zona Industrial', origin: 'Câmera instantânea largada no chão', desc: 'Uma foto recente. Fê, de braços cruzados, encarando a câmera com raiva. Ela está viva. Está bem. E está furiosa.' },
  recibo_fundacao: { ch: 3, icon: '🧾', name: 'Recibo da Fundação Valen', loc: 'Zona Industrial', origin: 'Cofre do capataz', desc: 'Doação de R$ 2.000.000 da "Fundação Valen" para uma empresa fantasma da Zona Industrial.' },
  cracha_porto: { ch: 3, icon: '🪪', name: 'Crachá do Porto', loc: 'Telhado — Zona Industrial', origin: 'Derrubado pela Navalha', desc: 'Crachá de acesso às docas do Porto. Nível de acesso: Doca 9.' },
  // ---- Cap. 4 ----
  registro_doca9: { ch: 4, icon: '📒', name: 'Registro da Doca 9', loc: 'Porto — Escritório da Doca', origin: 'Livro de registros', desc: '"Carga viva recebida. Destino final: L0." O que é L0?' },
  foto_heitor: { ch: 4, icon: '🖼', name: 'Foto Antiga', loc: 'Porto — Contêiner do Ferro', origin: 'Pregada na parede do contêiner', desc: 'Foto de uns 6 anos atrás: um homem de óculos (o pai da Fê, Heitor!) apertando a mão de um homem de terno vinho.' },
  radio_porto: { ch: 4, icon: '📻', name: 'Rádio Interceptado', loc: 'Porto — Guarita', origin: 'Rádio dos guardas', desc: '"...o Comandante quer a garota na Linha Zero. O Anfitrião vai falar com ela pessoalmente."' },
  confissao_ferro: { ch: 4, icon: '🗯', name: 'Confissão do Ferro', loc: 'Porto — Pátio dos Guindastes', origin: 'Ferro, derrotado', desc: '"Ela tem uma coisa que ele quer. Uma coisa do pai dela." O pai de Fê morreu há 5 anos. Num acidente... certo?' },
  // ---- Cap. 5 ----
  carta_heitor: { ch: 5, icon: '✉', name: 'Carta de Heitor', loc: 'Distrito Abandonado — Casa de Heitor', origin: 'Dentro de uma caixa de música', desc: '"Filha, se você estiver lendo isso, eu não voltei. Guardei tudo onde só você sabe abrir. Lembra da canção da nossa estrela?"' },
  diario_heitor: { ch: 5, icon: '📓', name: 'Diário de Heitor', loc: 'Distrito Abandonado — Escritório de Heitor', origin: 'Gaveta com fundo falso', desc: '"Valen lava dinheiro pela Fundação. Copiei tudo no Livro-Razão. Escondi no cofre da Estação Desativada — Linha Zero. Só abre com a frase."' },
  confissao_rafa: { ch: 5, icon: '💔', name: 'Confissão do Rafa', loc: 'Distrito Abandonado', origin: 'Rafa', desc: 'Rafa devia dinheiro ao Véu. Eles o obrigaram a contar onde e quando seria o pedido. "Eles disseram que ninguém ia se machucar."' },
  codigo_leo: { ch: 5, icon: '🔢', name: 'Código do Léo', loc: 'Distrito Abandonado', origin: 'Léo (salvo no Cap. 3)', desc: 'Léo ouviu os Chacais falando do portão da Linha Zero: código 0-7-1-4.' },
  cartao_linha0: { ch: 5, icon: '💳', name: 'Cartão Linha Zero', loc: 'Distrito — Torre do Corvo', origin: 'Derrubado pelo Corvo', desc: 'Cartão magnético. "L0 — ACESSO TOTAL". O L0 é a Linha Zero do metrô.' },
  // ---- Cap. 6 ----
  livro_razao: { ch: 6, icon: '📕', name: 'O Livro-Razão', loc: 'Subterrâneo — Cofre de Heitor', origin: 'Aberto com a frase da canção', desc: 'Cada centavo, cada nome, cada crime do Véu Negro. Heitor morreu por isso. Valen sequestrou Fê por isso.' },
  bilhete_fe: { ch: 6, icon: '💌', name: 'Bilhete da Fê', loc: 'Subterrâneo — Plataforma', origin: 'Riscado na parede com uma presilha', desc: '"G — me levaram pra cima. Mansão. Não faça nenhuma besteira. (Faça sim.) — F ❤"' },
};

// Deductions: combine clues -> unlock progress. The player must connect them on the board.
export const DEDUCTIONS = {
  d1_vila: { ch: 2, clues: ['cartao_simbolo', 'pichacao_centro', 'testemunho_lucia'], alt: [['cartao_simbolo', 'pichacao_centro', 'placa_47']], title: 'Território dos Chacais', result: 'O símbolo marca o território da gangue, e a van fugiu pela Rua 7. Eles a levaram pela Vila Aurora. O galpão dos Chacais fica no fim da rua.', flag: 'vilaUnlocked', region: 'vila', xp: 220 },
  d2_porto: { ch: 3, clues: ['manifesto_carga', 'cracha_porto', 'foto_fe_galpao'], title: 'Doca 9', result: 'Fê foi levada do galpão G4 para o Porto, Doca 9 — e o crachá dá acesso exatamente a ela.', flag: 'portoUnlocked', region: 'porto', xp: 600 },
  d3_heitor: { ch: 4, clues: ['foto_heitor', 'confissao_ferro', 'registro_doca9'], title: 'O Pai de Fê', result: 'Tudo leva ao Heitor. A casa antiga dele fica no Distrito Abandonado. A resposta está lá.', flag: 'distritoUnlocked', region: 'distrito', xp: 1000 },
  d4_linha0: { ch: 5, clues: ['carta_heitor', 'diario_heitor', 'cartao_linha0'], title: 'Linha Zero', result: 'O cofre de Heitor está na Estação Desativada da Linha Zero — embaixo da Mansão Valen. Fê está lá. E a frase... é a canção dela.', flag: 'subUnlocked', region: 'subterraneo', xp: 1500 },
  // optional deductions (lore + rewards)
  x_rafa: { ch: 5, clues: ['rafa_estranho', 'confissao_rafa'], title: 'Quem contou?', result: 'Rafa sabia do pai dela desde o começo. Foi ele quem contou ao Véu onde seria o pedido.', flag: 'dedRafa', xp: 400, optional: true },
  x_fundacao: { ch: 4, clues: ['recibo_fundacao', 'foto_heitor'], title: 'A Fundação', result: 'O homem de terno vinho é Dante Valen, dono da Fundação Valen. O "Anfitrião".', flag: 'dedValen', xp: 500, optional: true },
  x_presilha: { ch: 2, clues: ['presilha_fe', 'placa_47'], title: 'Ela deixou uma trilha', result: 'Fê deixou a presilha cair de propósito, perto da van. Ela estava tentando te ajudar a encontrá-la desde o primeiro segundo.', flag: 'dedPresilha', xp: 200, optional: true },
};

// Organization hierarchy (revealed in chapter 4)
export const HIERARCHY = [
  { rank: 'LÍDER FINAL', who: 'O Anfitrião', boss: 'valen' },
  { rank: 'COMANDANTE', who: 'Cinza', boss: 'cinza' },
  { rank: 'LÍDERES REGIONAIS', who: 'Ferro (Porto) · Corvo (Distrito)', boss: ['ferro', 'corvo'] },
  { rank: 'EXECUTORES', who: 'Navalha', boss: 'navalha' },
  { rank: 'CAPITÃES', who: 'Brutus (Chacais)', boss: 'brutus' },
  { rank: 'MEMBROS', who: 'Capangas, Batedores, Atiradores...' },
];

// COLLECTIBLES: memories (relationship), Heitor's letters (lore), Véu symbols (secret)
export const COLLECTIBLES = {
  // memories (10)
  mem_moletom: { group: 'memoria', title: 'O Moletom Roubado', text: 'Primeira vez no Mirante. Ela reclamou do frio a noite inteira, até eu tirar o moletom. Nunca mais devolveu. Está com ela até hoje.' },
  mem_banco: { group: 'memoria', title: 'O Banco Torto', text: 'A gente sentou nesse banco e ele quebrou. Ela riu tanto que chorou. Eu fingi que não doeu. Doeu.' },
  mem_lanchonete: { group: 'memoria', title: 'Cachorro-Quente às 3h', text: 'A Dona Lúcia abriu a lanchonete só pra gente depois daquele show. Fê pediu dois. Comeu os dois. "Você não ia querer, né?"' },
  mem_chuva: { group: 'memoria', title: 'Ponto de Ônibus', text: 'O ônibus não veio, a chuva veio. Ela tirou o fone de um ouvido e colocou no meu. "Escuta essa." Foi a primeira vez que eu ouvi a música dela.' },
  mem_fabrica: { group: 'memoria', title: 'Fotos Proibidas', text: 'Ela queria fotos "estéticas" numa fábrica abandonada. O segurança apareceu. Corremos três quarteirões de mãos dadas, rindo.' },
  mem_mar: { group: 'memoria', title: 'O Mar à Noite', text: 'No Porto, ela me mostrou as luzes dos navios. "Meu pai dizia que cada luz é alguém voltando pra casa."' },
  mem_estrela: { group: 'memoria', title: 'A Canção da Estrela', text: 'Ela cantarolou baixinho, quase dormindo: "Estrela que dorme no mar, me ensina o caminho de voltar..." A canção do pai dela.' },
  mem_quarto: { group: 'memoria', title: 'O Quarto Dela', text: 'Adesivos de estrela no teto, que brilham no escuro. Ela era criança aqui. Ela era feliz aqui.' },
  mem_briga: { group: 'memoria', title: 'A Primeira Briga', text: 'Brigamos por uma coisa idiota. Ela apareceu na minha porta à meia-noite com pão de queijo. "Desculpa. Trouxe suborno."' },
  mem_promessa: { group: 'memoria', title: 'A Promessa', text: '"Promete que se um dia a gente se perder, você me acha?" "Prometo. Sempre." Eu não sabia que ia precisar cumprir.' },
  // Heitor's letters (5)
  carta1: { group: 'carta', title: 'Carta de Heitor I', text: 'Hoje Dante me ofereceu sociedade. Disse que eu tenho "olho para números". Recusei. Ele sorriu de um jeito que eu não gostei.' },
  carta2: { group: 'carta', title: 'Carta de Heitor II', text: 'Os números da Fundação não fecham. Milhões entrando, nada saindo para caridade nenhuma. Comecei a copiar tudo.' },
  carta3: { group: 'carta', title: 'Carta de Heitor III', text: 'Fernanda perguntou por que eu ando cansado. Disse que é trabalho. Não é mentira. Só não é a verdade inteira.' },
  carta4: { group: 'carta', title: 'Carta de Heitor IV', text: 'Estão me seguindo. Escondi o Livro onde Dante nunca vai procurar: no lugar onde a gente olhava as estrelas antes da Linha Zero fechar.' },
  carta5: { group: 'carta', title: 'Carta de Heitor V', text: 'Se algo acontecer comigo: Fê, você é a pessoa mais forte que eu conheço. Não deixe ninguém te dizer o contrário. Nem eu.' },
  // Véu symbols (6, secret)
  sim1: { group: 'simbolo', title: 'Símbolo do Véu — Centro', text: 'Pequeno, quase escondido atrás de uma lixeira. Alguém está marcando os lugares da organização.' },
  sim2: { group: 'simbolo', title: 'Símbolo do Véu — Vila', text: 'Pintado por baixo de um mural infantil.' },
  sim3: { group: 'simbolo', title: 'Símbolo do Véu — Indústria', text: 'Gravado no metal de um contêiner.' },
  sim4: { group: 'simbolo', title: 'Símbolo do Véu — Porto', text: 'Em uma boia de sinalização. Até o mar é território deles.' },
  sim5: { group: 'simbolo', title: 'Símbolo do Véu — Distrito', text: 'Em uma porta lacrada. Do outro lado, nada. Só eco.' },
  sim6: { group: 'simbolo', title: 'Símbolo do Véu — Subterrâneo', text: 'Enorme, no fim do túnel. Como uma assinatura.' },
};
export const COLLECTION_REWARDS = {
  memoria: { name: 'Memórias', total: 10, reward: 'Pulseira da Fê (Lendário) + cena especial no final', item: 'pulseira_fe', flag: 'allMemories' },
  carta: { name: 'Cartas de Heitor', total: 5, reward: 'Bengala de Heitor (Lendário)', item: 'bengala', flag: 'allLetters' },
  simbolo: { name: 'Símbolos do Véu', total: 6, reward: 'Skin GUI ESPECIAL', skin: 'especial', flag: 'allSymbols' },
};
