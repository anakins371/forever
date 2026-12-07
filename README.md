# Forever Together 💗

RPG em **pixel art** para **celular** (Android, modo horizontal, só toque).
Esta é a **primeira versão jogável (vertical slice)**: o **Capítulo 1 — A Noite do Pedido** completo, com todos os sistemas básicos funcionando.

Gui vai encontrar Fê no mirante do parque para pedir ela em casamento. No meio do pedido, uma gangue, o Véu Negro, aparece e leva Fê.

- HTML5 Canvas + JavaScript puro (módulos ES), **sem dependências** em tempo de execução
- Exploração em visão lateral 2.5D, noite urbana com chuva, luzes dinâmicas, parallax e partículas
- **Batalhas por turnos** em uma tela separada: você escolhe a ação e, no turno do inimigo, desvia dos golpes com um coração dentro da arena
- **Personagens feitos a partir das folhas de arte originais** (`tools/art-src/`): Gui (parado respirando, andando, correndo, conversando, susto, derrotado, pegando algo do chão, pedido de joelhos e retratos normal/feliz/bravo/triste/determinado), Fê (parada, de costas, andando, reação ao pedido), Vigia (em guarda, andando, socando, dano, fúria da fase 2, derrotado e retratos normal/com raiva), capangas mascarados, a cena da captura e os moradores (Seu Tonho, Seu Arnaldo, Corredor, Músico, Dona Cida, Moça e Garota, cada um com animação e retrato). Gui e moradores têm 98 px de altura
- Música e efeitos **sintetizados em tempo real** (WebAudio), sem arquivos de áudio
- Funciona offline como PWA e vira app nativo com **Capacitor**

## Rodar no navegador

```bash
python3 -m http.server 8080      # ou: npm start
# abra http://localhost:8080 (no celular: use o IP do computador na mesma rede)
```

Teclado (só para testar no computador): **WASD/setas** movem (e movem o coração na batalha) · **E/Enter/Espaço** interagir e avançar texto · **I/Tab** menu · **Esc/P** pausa.

## Controles (celular)

**Exploração** (não existe combate livre: Gui não ataca ninguém andando pelo mapa)
- **Joystick virtual** à esquerda: arrastar pouco faz Gui andar, arrastar até a borda faz correr
- À direita, só o botão **INTERAGIR**, cujo texto muda conforme o contexto: CONVERSAR, INVESTIGAR, ABRIR ou PEGAR
- **MENU** e pausa no topo

**Batalha** (os controles da exploração somem e ficam desligados)
- Botões **LUTAR · AGIR · ITEM · FUGIR**
- No turno do inimigo, **arraste o dedo em qualquer lugar da tela** para mover o coração. Em Configurações › Controles › CORAÇÃO NA BATALHA dá para trocar por um joystick
- Tamanho e transparência dos botões, sensibilidade, vibração e posição dos botões (PERSONALIZAR) ficam em Configurações › Controles

## Sistemas

| Sistema | O que faz |
|---|---|
| Menu principal | Arte da tela-título com chuva, pétalas e luz animadas. CONTINUAR carrega o save mais recente (se não houver save, aparece "NENHUM SAVE ENCONTRADO"). NOVO JOGO pede confirmação antes de apagar um save. CARREGAR mostra os 3 saves com capítulo, nível, tempo de jogo e data. SAIR |
| Configurações | Gráficos (qualidade, 30/60 FPS, partículas, sombras), áudio (música, efeitos, diálogos), controles e gameplay (texto rápido, velocidade dos diálogos, dificuldade). Tudo é salvo automaticamente |
| Save | 3 slots no aparelho, com checksum e cópia de segurança. Salva sozinho no início do capítulo, ao concluir missões, em cutscenes importantes, ao entrar em área nova e ao vencer o chefe. Também salva quando o app vai para segundo plano |
| Personagem | Nível 1, HP 100, XP 0/100, Power 10. Subir de nível dá +20 HP, +3 de dano e +10 de Power, com animação. Power Level = nível × 10 + equipamento |
| Encontros | Lutas só começam por evento: os inimigos veem Gui (**!**), andam até ele e bloqueiam o caminho. O controle trava, a tela faz a transição e abre a batalha. Salva antes de cada luta e depois da vitória |
| Batalha por turnos | **LUTAR**: barra de precisão. Toque no centro: PERFEITO (100%), BOM (75%), FRACO (40%) ou ERROU. **AGIR**: opções próprias de cada inimigo (capanga: PROVOCAR, INTIMIDAR, CONVERSAR; Vigia: OBSERVAR, PROVOCAR, ANALISAR) que mudam o próximo ataque, mostram dicas ou abrem a guarda. **ITEM**: consumíveis de cura (usar um gasta o turno). **FUGIR**: chance contra capangas comuns. Contra o Vigia e na primeira luta não dá para fugir |
| Turno do inimigo | Arena com coração (hitbox menor que o desenho, invulnerável por 0,5 s depois de um golpe). Ataques sempre avisados antes: socos laterais, chuva de pedras, linhas marcadas, investidas e garrafas que estouram em cacos. Nada nasce em cima do coração |
| Mini-chefe Vigia | Fala durante a luta. Com metade do HP entra na **FASE 2**, avisada na tela: fundo vermelho, música nova, padrões novos (combo, onda, fúria) e mais rápidos |
| Vitória e derrota | Vitória mostra XP, moedas, itens e LEVEL UP, e volta ao mapa. Derrota quebra o coração, mostra **GAME OVER** e **TENTAR NOVAMENTE** recomeça a mesma luta, sem mexer no save |
| Primeira luta | Ensina o sistema dentro da própria batalha, com dicas curtas em cada fase |
| Inventário | ARMAS, CONSUMÍVEIS, ITENS DE MISSÃO, OUTROS (Bandagem, Chave Enferrujada, Fotografia, Luvas de Couro...) |
| Missões | "MISSÃO ATUAL" no HUD. Ao terminar, aparece "MISSÃO CONCLUÍDA" com a recompensa |
| Investigação | Liberada pela primeira pista. Ficha da PISTA #01 com localização, descrição, símbolo e possível conexão. Os campos são preenchidos conforme a história avança. Dá para virar a foto e examinar o símbolo |
| Diálogos e cutscenes | Caixa com retrato, efeito máquina de escrever e toque para avançar. Cutscenes com barras de cinema, câmera, atores, música e opção de pular |
| Conquistas | 10 conquistas guardadas no aparelho (valem para todos os saves): Primeiro Round, Intocável (vencer capangas sem levar dano), Nem um Arranhão (vencer o Vigia sem levar dano), Mão Certeira (10 golpes PERFEITO), Lábia (convencer um capanga a fugir), Gente Boa (falar com os 5 moradores), Por Conta da Casa, Olhar de Detetive, Levanta, Gui (perder e vencer a revanche) e A Noite do Pedido (concluir o capítulo). Aviso na tela ao desbloquear, aba CONQUISTAS no menu do jogo e botão de troféu na tela-título |
| Cenário | Pintado em alta resolução (mesmo nível de detalhe dos personagens) e em escala real: tijolos, calçada, paralelepípedos, fachadas de dois andares com janelas, cortinas e vitrines, balaustrada, prédios ao fundo e objetos (postes, banco, chafariz, carrinho de pipoca, caçamba, caixotes). Uma textura leve dá aspecto de material às superfícies |

## Capítulo 1 — fluxo

Menu → Novo jogo → introdução → explorar a rua e o parque (moradores com falas opcionais) → encontrar Fê no mirante → pedido de casamento → sequestro → primeira batalha (ensina o sistema) → missão **UMA PRIMEIRA PISTA**: investigar o local, achar a fotografia, examinar o símbolo, falar com Seu Arnaldo e abrir o portão de serviço (+100 XP, +50 moedas) → beco → mini-chefe **Vigia** → bilhete com a próxima pista → cena final → **CAPÍTULO 1 CONCLUÍDO** (+250 XP, +100 moedas, nova pista desbloqueada) → CONTINUA... → menu.

## Estrutura

```
index.html  sw.js  manifest.webmanifest
assets/img/chars.png      atlas dos personagens (gerado)
assets/img/menu_bg.webp   fundo da tela-título (gerado da arte original)
src/
  main.js                 boot + loop
  core/                   game, state, input, camera, audio, save, settings, util
  art/                    sprites (atlas), scenery (cenário em camadas), props
  world/                  stage (mundo lateral), lighting (luz/chuva), fx (partículas)
  entities/               player (exploração), npc (moradores e inimigos no mapa)
  battle/                 battle (BattleManager e estados), ui (tela de batalha), arena (arena, coração, projéteis), patterns (padrões de ataque), enemies (capanga e Vigia)
  systems/                progression, inventory, quests, investigation, dialogue, cutscene, flow
  story/chapter1.js       roteiro, cenas, encontros e interações do capítulo 1
  data/                   itens, missões, pistas, chars.js (molduras do atlas)
  ui/                     hud, menus, ícones, toasts
tools/
  build_sprites.py        recorta as folhas de arte, gera variações e o atlas
  build_menu_bg.py        prepara o fundo da tela-título
  art-src/                artes originais
```

Para refazer o atlas depois de mudar a arte: `python3 tools/build_sprites.py` (precisa de Pillow, NumPy e SciPy).

## Gerar o app Android (Capacitor)

```bash
npm install
npm run cap:android     # copia o jogo para www/, cria o projeto e abre o Android Studio
npm run cap:sync        # depois de alterar o jogo
```

Para travar na horizontal, em `android/app/src/main/AndroidManifest.xml` adicione `android:screenOrientation="sensorLandscape"` na `<activity>`. O jogo também tenta travar sozinho e, se não conseguir, mostra "Gire o aparelho".
