# Forever Together 💗

RPG de ação, investigação e narrativa em **pixel art**, feito **para celular** (Android e iOS, modo horizontal).
Gui atravessa a cidade para encontrar Fê, sequestrada no meio do pedido de casamento. A história tem 8 capítulos e um epílogo: o pedido interrompido, o pedido de verdade e o casamento, tudo no mesmo lugar.

- HTML5 Canvas + JavaScript puro (módulos ES), **sem dependências** em tempo de execução
- **Gui e Fê desenhados à mão** (folha de sprites em `assets/img/spr_*.png`), em HD: as roupas e poses (ataque, bloqueio, esquiva, ajoelhar...) são geradas a partir dessa arte
- Cenários, NPCs e luz **gerados no código** em alta definição (2x); música e efeitos sonoros **sintetizados em tempo real** (WebAudio)
- **Modo Qualidade** (HD, luz completa) e **Modo Desempenho** (resolução menor, menos efeitos, 30 FPS) em Configurações → Gráficos
- Download pequeno: cerca de 1 MB, incluindo os retratos e as artes dos capítulos
- Funciona offline como PWA e vira app nativo com **Capacitor**

## Rodar no navegador

```bash
python3 -m http.server 8080      # ou: npm start
# abra http://localhost:8080 (no celular: use o IP do computador na mesma rede)
```

Teclado (para testar no computador): **WASD** move · **J** ataque · **K** pesado · **Espaço** esquiva · **L/Shift** bloqueio · **U/I** habilidades · **O** ultimate · **E** interagir · **Tab** travar alvo · **M** mapa · **C** investigação · **B** menu · **Esc** pausa.

## Gerar o app Android / iOS (Capacitor)

```bash
npm install
npm run cap:android     # copia o jogo para www/, cria o projeto e abre o Android Studio
npm run cap:ios         # idem para o Xcode (só no macOS)
npm run cap:sync        # depois de alterar o jogo
```

Para travar a orientação na horizontal:

- **Android**: em `android/app/src/main/AndroidManifest.xml`, adicione `android:screenOrientation="sensorLandscape"` na `<activity>`.
- **iOS**: no Xcode, em *Deployment Info*, marque só **Landscape Left/Right** (ou deixe só as chaves landscape em `UISupportedInterfaceOrientations` no `Info.plist`).

O jogo também tenta travar a orientação sozinho (`screen.orientation.lock`). Se não conseguir, mostra a tela "Gire o aparelho". As áreas seguras (notch, câmera, barra de gestos) são respeitadas com `env(safe-area-inset-*)`.

## O que tem no jogo

| Sistema | Destaques |
|---|---|
| Combate | Combo A→A→A→PESADO, pesado que quebra guarda, esquiva com invencibilidade (e esquiva perfeita em câmera lenta), bloqueio com **contra-ataque**, 2 habilidades + ultimate, mira automática, trava de alvo, hitstop, números de dano |
| Inimigos | Corpo a corpo, rápido, pesado (super armadura), atirador, escudeiro, assassino invisível, médico (cura), elite. Fichas de ataque coordenam os grupos |
| Chefes | Brutus, Navalha, Ferro, Corvo, Cinza e Dante Valen: apresentação, fases (mudam ataques, música, luz e arena), fraquezas e recompensas |
| Progressão | Nível máx. 30, XP com anti-farm (inimigos que renascem dão menos), **Poder** com valor recomendado por região, atributos FOR/DEF/VIT/AGI/ENE/CRI, árvore de habilidades com 5 categorias |
| Investigação | Painel de pistas (nome, local, origem, descrição e conexões). Você conecta pistas para tirar conclusões, e isso libera novas regiões. Dicas aparecem depois de erros, e há a hierarquia do Véu Negro |
| Mundo | 8 regiões (Mirante, Centro, Vila Aurora, Zona Industrial, Porto, Distrito Abandonado, Linha Zero, Mansão Valen). Só uma fica na memória por vez |
| Missões | 8 principais, 5 secundárias (dão skins e itens) e 3 secretas |
| NPCs | As falas mudam com o capítulo. Alguns mentem. Escolhas mudam coisas: perdoar ou não o Rafa, salvar o Léo, quem vai ao casamento |
| Itens | Equipamentos COMUM→LENDÁRIO, consumíveis, loja do Seu Jorge (comprar, vender, melhorar até +5). Sem dinheiro real |
| Coleções | 10 memórias do casal, 5 cartas de Heitor, 6 símbolos secretos, cada coleção com recompensa |
| Skins | Casual, Formal, Urbano, Investigador, Sombrio, Especial e Casamento. Só visuais |
| Save | 3 slots + salvamento automático (missões, chefes, capítulos, viagens, app em segundo plano). Soma de verificação + cópia de segurança. Nada é apagado sem confirmação dupla |
| Mobile | Joystick flutuante, botões grandes e um botão de interação que muda de nome (CONVERSAR/INVESTIGAR/ABRIR/PEGAR...). **Editor de HUD** (mover, redimensionar, opacidade; predefinições PADRÃO/COMPACTO/CUSTOMIZADO), vibração, câmera por arrasto |
| Desempenho | **Modo Desempenho** (resolução 1x, menos luzes e partículas, sem brilho e reflexos), "ANALISANDO DISPOSITIVO..." na primeira vez (aparelhos fracos já começam no modo desempenho), qualidade BAIXO/MÉDIO/ALTO/ULTRA, 30/60 FPS, economia de bateria quando o jogador fica parado, pool de objetos, sprites em cache |
| Dificuldade | NORMAL / DIFÍCIL / PESADELO: mudam a agressividade da IA, os avisos de ataque, o tamanho dos grupos, a esquiva dos inimigos, padrões extras dos chefes e os recursos, não só a vida |

## Estrutura

```
src/
  core/      game, state machine, input (touch), camera, audio, save, settings, device
  art/       hd (render HD + sprites do Gui/Fê), sprites (NPCs), tiles, props
  world/     region (mapa/colisão/render), spawner, lighting/weather, fx
  entities/  player, enemy, boss, npc, projectile
  systems/   combat, progression, inventory, quests, investigation, dialogue, cutscene, skins, flow
  data/      regiões, NPCs, inimigos, chefes, itens, habilidades, pistas, missões, personagens
  story/     story.js — capítulos, cutscenes, chefes, final e casamento
  ui/        hud, menus, toast
```

Estados do jogo: `TITLE`, `EXPLORATION`, `COMBAT`, `BOSS`, `DIALOGUE`, `CUTSCENE`, `DEAD`, `VICTORY`, `MENU`, `PAUSED`. Uma camada única de estados impede conflitos, por exemplo abrir um diálogo depois de morrer ou abrir um menu durante uma cutscene.
