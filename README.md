# Forever Together 💗

RPG de ação em **pixel art** para **celular** (Android, modo horizontal, só toque).
Esta é a **primeira versão jogável (vertical slice)**: o **Capítulo 1 — A Noite do Pedido** completo, com todos os sistemas básicos funcionando.

Gui vai encontrar Fê no mirante do parque para pedir ela em casamento. No meio do pedido, uma gangue, o Véu Negro, aparece e leva Fê.

- HTML5 Canvas + JavaScript puro (módulos ES), **sem dependências** em tempo de execução
- Visão lateral 2.5D (estilo beat'em up), noite urbana com chuva, luzes dinâmicas, parallax e partículas
- **Gui e Fê feitos a partir das folhas de arte originais** (`tools/art-src/`). Capangas, Vigia e moradores são variações geradas dessa mesma arte (cores, capuz, boné, gorro, máscara, barba, óculos)
- Música e efeitos **sintetizados em tempo real** (WebAudio), sem arquivos de áudio
- Funciona offline como PWA e vira app nativo com **Capacitor**

## Rodar no navegador

```bash
python3 -m http.server 8080      # ou: npm start
# abra http://localhost:8080 (no celular: use o IP do computador na mesma rede)
```

Teclado (só para testar no computador): **WASD/setas** movem · **J** ataque · **K/Espaço** esquiva · **L** habilidade · **E** interagir · **I/Tab** menu · **Esc** pausa.

## Controles (celular)

- **Joystick virtual** à esquerda: arrastar pouco faz Gui andar, arrastar até a borda faz correr
- À direita, quatro botões: **ATAQUE** (combo de 3 golpes), **ESQUIVA** (invulnerável durante o movimento), **HABILIDADE** (investida, gasta 35 de energia) e **INTERAGIR**, cujo texto muda conforme o contexto: CONVERSAR, INVESTIGAR, ABRIR ou PEGAR
- Tamanho e transparência dos botões, sensibilidade, vibração e auto target ficam em Configurações › Controles. Lá também dá para **arrastar os botões** para outra posição (PERSONALIZAR)

## Sistemas

| Sistema | O que faz |
|---|---|
| Menu principal | Arte da tela-título com chuva, pétalas e luz animadas. CONTINUAR carrega o save mais recente (se não houver save, aparece "NENHUM SAVE ENCONTRADO"). NOVO JOGO pede confirmação antes de apagar um save. CARREGAR mostra os 3 saves com capítulo, nível, tempo de jogo e data. SAIR |
| Configurações | Gráficos (qualidade, 30/60 FPS, partículas, sombras), áudio (música, efeitos, diálogos), controles e gameplay (texto rápido, velocidade dos diálogos, dificuldade). Tudo é salvo automaticamente |
| Save | 3 slots no aparelho, com checksum e cópia de segurança. Salva sozinho no início do capítulo, ao concluir missões, em cutscenes importantes, ao entrar em área nova e ao vencer o chefe. Também salva quando o app vai para segundo plano |
| Personagem | Nível 1, HP 100, Energia 100, XP 0/100, Power 10. Subir de nível dá +20 HP, +3 de dano e +10 de Power, com animação. Power Level = nível × 10 + equipamento |
| Combate | Combo, esquiva, investida, knockdown, números de dano, hitstop e vibração. Capangas avisam o golpe com um **!** vermelho e só alguns atacam ao mesmo tempo. Morreu? TENTAR NOVAMENTE recomeça a luta |
| Mini-chefe Vigia | Barra de HP, combo, soco pesado e investida (com aviso no chão), empurrão contra quem só aperta ataque, e segunda fase com onda de choque |
| Inventário | ARMAS, CONSUMÍVEIS, ITENS DE MISSÃO, OUTROS (Bandagem, Chave Enferrujada, Fotografia, Luvas de Couro...) |
| Missões | "MISSÃO ATUAL" no HUD. Ao terminar, aparece "MISSÃO CONCLUÍDA" com a recompensa |
| Investigação | Liberada pela primeira pista. Ficha da PISTA #01 com localização, descrição, símbolo e possível conexão. Os campos são preenchidos conforme a história avança. Dá para virar a foto e examinar o símbolo |
| Diálogos e cutscenes | Caixa com retrato, efeito máquina de escrever e toque para avançar. Cutscenes com barras de cinema, câmera, atores, música e opção de pular |

## Capítulo 1 — fluxo

Menu → Novo jogo → introdução → explorar a rua e o parque (moradores com falas opcionais) → encontrar Fê no mirante → pedido de casamento → sequestro → primeira luta (tutorial) → missão **UMA PRIMEIRA PISTA**: investigar o local, achar a fotografia, examinar o símbolo, falar com Seu Arnaldo e abrir o portão de serviço (+100 XP, +50 moedas) → beco → mini-chefe **Vigia** → bilhete com a próxima pista → cena final → **CAPÍTULO 1 CONCLUÍDO** (+250 XP, +100 moedas, nova pista desbloqueada) → CONTINUA... → menu.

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
  entities/               player, enemy (capangas), boss (Vigia), npc
  systems/                combat, progression, inventory, quests, investigation, dialogue, cutscene, flow
  story/chapter1.js       roteiro, cenas, lutas e interações do capítulo 1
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
