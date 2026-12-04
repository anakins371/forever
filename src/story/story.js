// STORY — chapters, cutscenes, boss intros/outros, puzzles, the interrupted proposal, the rescue and the wedding.
import { game, flag, setFlag, chapter } from '../core/game.js';
import { events } from '../core/events.js';
import { S } from '../core/state.js';
import { cs } from '../systems/cutscene.js';
import { closeDialogue, isDialogueOpen, talk, say, choose } from '../systems/dialogue.js';
import { startQuest } from '../systems/quests.js';
import { discoverClue } from '../systems/investigation.js';
import { addItem, addMoney, rollLoot, grantLoot, makeItem } from '../systems/inventory.js';
import { gainXP, xpScale } from '../systems/progression.js';
import { unlockSkin, setSkin } from '../systems/skins.js';
import { autosave } from '../core/save.js';
import { BOSSES } from '../data/bosses.js';
import { ITEMS } from '../data/items.js';
import { PROPS } from '../art/props.js';
import { Enemy } from '../entities/enemy.js';
import { fx } from '../world/fx.js';
import { lighting, weather } from '../world/lighting.js';
import { camera } from '../core/camera.js';
import { playMusic, sfx, setRain } from '../core/audio.js';
import { toast } from '../ui/toast.js';
import { hud } from '../ui/hud.js';
import { showVictory, showCredits, showMemory } from '../ui/menus.js';
import { travel, toTitle } from '../systems/flow.js';
import { collect } from '../systems/investigation.js';
import { rand, dist } from '../core/util.js';

const T = 16;
const at = (tx, ty, ox = 0, oy = 0) => ({ x: tx * T + 8 + ox, y: ty * T + 8 + oy });
const A = (ch, i = 0) => game.region.anchor(ch, i);
const P = () => game.player;
const until = (fn, timeout = 60) => new Promise((res) => { const t0 = performance.now(); const f = () => (fn() || performance.now() - t0 > timeout * 1000 ? res() : setTimeout(f, 100)); f(); });
const busy = () => cs.active || isDialogueOpen() || game.state.has(S.MENU) || game.state.has(S.VICTORY) || game.state.has(S.DEAD) || game.state.has(S.PAUSED) || !game.region || game.loading;
const waitIdle = () => until(() => !busy(), 600);

export function tutorial(key, text, life = 4.5) { const t = game.data.tutorial; if (t[key]) return; t[key] = 1; toast('💡 ' + text, 'blue', life); }

const CH = {
  2: { name: 'A Primeira Pista', img: 'p3', sub: 'Ela estará onde ele estiver.' },
  3: { name: 'Território Inimigo', img: 'p4', sub: 'Uma chave. Um galpão. Uma promessa.' },
  4: { name: 'A Organização', img: 'p5', sub: 'A gangue é só a ponta do véu.' },
  5: { name: 'A Verdade', img: 'p2', sub: 'O passado nunca fica enterrado.' },
  6: { name: 'O Esconderijo', img: 'p6', sub: 'Uma estação esquecida. Um cofre. Uma canção.' },
  7: { name: 'O Último Chefe', img: 'p7', sub: 'Ela está aqui. Só falta ele.' },
  8: { name: 'Agora Sim', img: 'p1', sub: 'Sem perseguições. Sem inimigos. Só vocês dois.' },
};

const BOSS_INTRO = {
  brutus: [['brutus', 'Olha só quem achou o caminho. O namoradinho.'], ['gui', 'Cadê ela, Brutus?', 'angry'], ['brutus', 'Ela? Já foi entregue, parceiro. Eu só faço a coleta. E agora... vou coletar você.']],
  navalha: [['navalha', 'Você é teimoso. Gosto de gente teimosa. Demoram mais pra cair.'], ['gui', 'Eu vi a foto dela. Onde ela está?', 'angry'], ['navalha', 'Se passar por mim, talvez eu te conte. Spoiler: ninguém passa.']],
  ferro: [['ferro', 'O Porto é meu. Cada caixa, cada navio, cada rato que entra aqui.'], ['gui', 'Eu não vim pelo Porto. Vim por ela.', 'angry'], ['ferro', 'Então vai sair dentro de uma caixa. Igualzinho a ela.']],
  corvo: [['corvo', 'A casa do contador. Que lugar poético pra você morrer, Gui.'], ['gui', 'Vocês mataram o pai dela.', 'angry'], ['corvo', 'Eu só fechei a janela. Quem mandou foi o Anfitrião. Mas você não vai viver pra contar.']],
  cinza: [['cinza', 'Quarenta anos de serviço. Nunca perdi uma carga. Nunca.'], ['gui', 'Ela não é uma carga.', 'angry'], ['cinza', 'Tudo é carga, garoto. Inclusive você.']],
  valen: [['valen', 'Bem-vindo, Gui. Sente-se. Aceita um vinho? Não? Pena.'], ['valen', 'Sabe, eu nem precisava de você. Só precisava que ela *quisesse* falar. E nada faz alguém falar como o medo de perder quem ama.'], ['fe', 'Gui! Não escuta ele!', 'sad'], ['gui', 'Acabou, Valen.', 'angry'], ['valen', 'Acabou? Meu caro... o anfitrião sempre decide quando a festa acaba.']],
};

let chain = Promise.resolve();
export const story = {
  queue(fn) { chain = chain.then(waitIdle).then(fn).catch((e) => console.error('[story]', e)); return chain; },
  closeTalk() { closeDialogue(); return Promise.resolve(); },

  // ================================================================ NEW GAME
  async intro() {
    await cs.play(async (c) => {
      document.getElementById('fade').classList.add('on'); c.light(0.55, '#120a24', true); c.music('silence', 0.2);
      const g = at(20, 8); c.cam(g, 99); camera.snap(g.x, g.y); await c.wait(0.6);
      await c.fade(false, 1.6);
      await c.narrate('Mirante das Estrelas. 23h. A cidade inteira lá embaixo, piscando como se soubesse de alguma coisa.');
      c.cam(at(19, 4), 1.4); await c.wait(1.8);
      await c.narrate('Fê está na grade, olhando as luzes. Ela não faz ideia do que está prestes a acontecer.');
      c.camPlayer(); await c.wait(1.2);
      await c.say('gui', 'Três semanas com essa aliança no bolso. Hoje é o dia.', 'smirk');
      await c.say('gui', 'Velas ao redor do gazebo, a nossa música... tudo perfeito. Antes que ela perceba.', 'neutral');
      await c.chapterCard(1, 'O Pedido', 'p1', 'Algumas noites mudam tudo.');
    });
    addItem('alianca', 1); startQuest('main1');
    setTimeout(() => tutorial('move', 'Use o JOYSTICK à esquerda para andar. Toque no botão de AÇÃO quando ele aparecer.'), 600);
    autosave('start', true);
  },

  // ================================================================ OBJECTS / TRIGGERS
  obj(id, spot) {
    const h = OBJ[id]; if (h) h(spot); else console.warn('obj?', id);
  },
  trigger(id, ent) {
    if (id.startsWith('boss:')) return this.queue(() => this.bossIntro(id.slice(5), ent.boss));
    const h = TRIG[id]; if (h) this.queue(() => h(ent));
  },
  onClue(id) {
    if (id === 'cartao_simbolo') this.queue(() => cs.play(async (c) => {
      await c.say('gui', 'Um cartão preto. Uma máscara com chifres pintada à mão...', 'neutral');
      await c.title('NO VERSO DO CARTÃO', '"Procure pelo símbolo nas cidades."', 'Ela estará onde ele estiver.', 4.2);
      await c.say('gui', 'Eles queriam que eu achasse isso. É um convite. ...Então eu aceito.', 'angry');
    }, { letterbox: false }));
    if (id === 'presilha_fe') this.queue(() => talk(async () => { await say('gui', 'A presilha dela. Longe do gazebo... bem onde a van estava. Ela deixou cair de propósito?', 'neutral'); await say('gui', 'Você é incrível, Fê. Aguenta firme.', 'sad'); }));
    if (id === 'bilhete_fe') this.queue(() => talk(async () => { await say('gui', '"Não faça nenhuma besteira. (Faça sim.)" ...Essa é a minha garota.', 'smirk'); }));
    if (id === 'foto_fe_galpao') this.queue(() => talk(async () => { await say('gui', 'Ela tá viva. Brava pra caramba... mas viva.', 'smirk'); }));
  },
  onSecretChest(id) { if (id === 'cofre_secreto') { setFlag('cofreSecreto'); toast('Você encontrou o cofre esquecido do Véu!', 'gold', 3.4); } },
  onFeTalk() { tutorial('gazebo', 'Leve Fê até o GAZEBO e faça o pedido.'); },

  // ================================================================ CHAPTERS
  startChapter(n) {
    return this.queue(async () => {
      if (game.data.chapter >= n && game.data.quests['main' + n]) return;
      game.data.chapter = n;
      if (n === 8) return this.chapter8();
      const C = CH[n];
      await cs.play(async (c) => {
        if (n === 2) {
          await c.say('gui', 'Ela foi levada. E eles deixaram pistas de propósito.', 'angry');
          await c.title('', 'ENCONTRE FÊ.', '', 2.6, 'boss');
        }
        if (n === 3) await c.say('gui', '"Zona Industrial — G4". A chave do Brutus. Antes, preciso me preparar. Seu Jorge e o Tio Zé, no Centro.', 'neutral');
        if (n === 4) await c.say('gui', 'Doca 9. O crachá abre exatamente ela. Fê, eu tô chegando.', 'angry');
        if (n === 5) await c.say('gui', 'O pai da Fê... Heitor. Tudo leva a ele. E a casa antiga fica no Distrito Abandonado.', 'neutral');
        if (n === 6) await c.say('gui', 'A Linha Zero. O cofre do Heitor. E a canção que só ela sabe. ...Que eu também sei.', 'smirk');
        if (n === 7) { await c.narrate('Mansão Valen. Mármore, vinho, e o silêncio caro de quem nunca foi punido.'); await c.say('gui', 'Ela está aqui. Eu sinto.', 'angry'); }
        await c.chapterCard(n, C.name, C.img, C.sub);
      });
      startQuest('main' + n);
      if (n === 2) setTimeout(() => tutorial('clues', 'Pistas vão para o painel de INVESTIGAÇÃO (🔍). Conecte-as para descobrir para onde ir.', 5), 800);
      if (n === 3) setTimeout(() => tutorial('skills', 'Tio Zé desbloqueia a ÁRVORE DE HABILIDADES. Seu Jorge vende e MELHORA equipamentos.', 5), 800);
      autosave('chapter', true);
    });
  },

  // ================================================================ BOSSES
  async bossIntro(id, boss) {
    if (!boss || boss.dead || game.data.bosses[id]) return;
    autosave('pre-boss', true);
    await cs.play(async (c) => {
      c.music('silence', 0.6); boss.faceTo(P().x, P().y); P().faceTo(boss.x, boss.y);
      c.cam({ x: (boss.x + P().x) / 2, y: (boss.y + P().y) / 2 - 10 }, 3); await c.wait(0.8);
      if (id === 'valen') { const fe = c.get('fe_cap'); if (fe) c.emote(fe, '!'); }
      if (!game.data.flags['met_' + id]) for (const [sp, t, m] of BOSS_INTRO[id] || []) await c.say(sp, t, m || '');
      else await c.say('gui', 'De novo. Dessa vez eu sei como você luta.', 'angry');
      game.data.flags['met_' + id] = true;
      c.cam({ x: boss.x, y: boss.y - 12 }, 4); await c.bossCard(BOSSES[id].name, BOSSES[id].title);
    });
    game.state.setBase(S.BOSS); boss.start(); game.currentBoss = boss; hud.showBoss(boss);
    tutorial('boss', 'Chefes têm padrões. Observe os avisos vermelhos no chão e procure a FRAQUEZA.', 5);
  },

  async bossDefeated(id, boss) {
    hud.hideBoss(); game.currentBoss = null;
    if (id === 'valen') return this.finale(boss);
    await cs.play(async (c) => {
      c.music('silence', 1); c.cam({ x: boss.x, y: boss.y - 10 }, 3); await c.wait(1.2);
      await OUTRO[id]?.(c, boss);
    });
    await this.bossRewards(id);
  },
  async bossRewards(id) {
    const B = BOSSES[id]; const d = game.data; const lvl = Math.max(B.level, d.player.level - 1);
    const items = []; for (const l of B.loot || []) { const it = makeItem(l, lvl, 3); items.push({ id: l, inst: it }); }
    items.push(...rollLoot('boss', lvl)); grantLoot(items);
    const xp = Math.round(B.xp * xpScale(B.level)); const money = B.money;
    d.bosses[id] = { t: Date.now() }; addMoney(money, true);
    const list = [`⭐ ${xp} XP`, `💰 R$ ${money}`, ...items.map((l) => `${ITEMS[l.id].icon} ${ITEMS[l.id].name}${l.inst ? ` <span class="c-${['common', 'uncommon', 'rare', 'epic', 'legendary'][l.inst.rarity]}">[${['COMUM', 'INCOMUM', 'RARO', 'ÉPICO', 'LENDÁRIO'][l.inst.rarity]}]</span>` : ''}`)];
    if (id === 'cinza') { unlockSkin('sombrio'); list.push('👕 Skin: Gui Sombrio'); }
    game.state.setBase(S.EXPLORATION); playMusic(game.region.def.music(), 2);
    await showVictory(B.name, B.title, list);
    gainXP(xp, 'boss');
    events.emit('boss-done', { id }); autosave('boss', true);
  },

  rafaShortcut() {
    for (const e of game.region.entities) if (e.enc === 'man_a' && !e.dead) { e.remove = true; }
    game.data.cleared.man_a = true; toast('Rafa distraiu os guardas do pátio. Caminho livre.', 'green', 3.2); sfx('alert');
  },

  // ================================================================ REGION HOOKS
  regionEntered(id, first) {
    const R = game.region; const d = game.data;
    for (const p of [...R.props]) if (p.P.breakable && d.broken[R.id + ':' + p.id]) R.removeProp(p);
    if (id === 'mirante' && chapter() === 8 && !flag('pedidoFinal')) this.spawnFeFollower();
    if (id === 'mansao') {
      const x = A('X'); if (x && !d.bosses.valen) { const fe = cs.spawn('fe_cap', 'worried', { x: x.x, y: x.y - 52 }, 0); fe.pose = 'hurt'; fe.restPose = 'hurt'; }
    }
    if (!first) return;
    const lines = {
      vila: ['gui', 'Vila Aurora. Esse símbolo pichado em cada esquina... estou no lugar certo.', 'angry'],
      industrial: ['gui', 'G4. Os galpões estão todos marcados. E vigiados.', 'neutral'],
      porto: ['gui', 'Cheiro de sal e óleo. A Doca 9 deve estar por aqui.', 'neutral'],
      distrito: ['gui', 'Ninguém mora aqui há anos. Mas alguém acendeu esses barris.', 'neutral'],
      subterraneo: ['gui', 'A Linha Zero. Tão escuro que mal vejo minhas mãos. Fê... você passou por aqui.', 'sad'],
    }[id];
    if (lines) this.queue(() => talk(async () => { await say(...lines); }));
    if (id === 'centro' && chapter() === 2) setTimeout(() => tutorial('npc', 'Converse com os moradores (!). Alguns ajudam. Alguns mentem.', 5), 1500);
  },
  spawnFeFollower() {
    const p = P(); const fe = cs.spawn('fe8', 'casual', { x: p.x - 14, y: p.y + 4 }, 2); fe.follow = p; fe.immovable = false; fe.solid = false; return fe;
  },

  // ================================================================ FINALE (Valen)
  async finale(boss) {
    await cs.play(async (c) => {
      c.music('silence', 1); lighting.blackout = false; c.light(0.5, '#1a0610');
      c.cam({ x: boss.x, y: boss.y - 10 }, 3); await c.wait(1.4);
      await c.say('valen', 'Isso... não... O anfitrião não perde. Eu tenho juízes. Eu tenho a polícia...');
      const fe = c.get('fe_cap');
      if (fe) { fe.restPose = null; c.pose(fe, 'idle'); await c.move(fe, { x: boss.x + 12, y: boss.y - 4 }, 60); c.face(fe, boss); }
      await c.say('fe', 'Você tinha. Meu pai copiou tudo, Dante. E o Gui trouxe o livro até aqui.', 'neutral');
      await c.title('', 'O LIVRO-RAZÃO', 'Cada centavo. Cada nome. Cada crime.', 2.6);
      c.sfx('door'); const ma = c.spawn('marta_f', 'marta', at(25, 16), 3); const cop = c.spawn('cop_f', 'cop', at(23, 16), 3);
      c.cam({ x: boss.x, y: boss.y + 10 }, 2); await Promise.all([c.move(ma, { x: boss.x - 4, y: boss.y + 18 }, 70), c.move(cop, { x: boss.x - 22, y: boss.y + 16 }, 70)]);
      await c.say('marta', 'Dante Valen. Você está preso por lavagem de dinheiro, sequestro e pelo assassinato de Heitor Moreira.');
      await c.say('marta', 'Tem o direito de permanecer calado. Eu recomendo fortemente.');
      boss.remove = true; c.despawn('cop_f'); c.flash('#fff', 0.4); await c.wait(0.4);
      c.music('romance', 2); c.light(0.3, '#2a0f1e');
      if (fe) { c.face(fe, P()); await c.move(fe, { x: P().x + 10, y: P().y }, 80); c.face(P(), fe); }
      await c.say('fe', 'Gui...', 'sad');
      await c.say('gui', 'Oi. Desculpa a demora.', 'smirk');
      await c.say('fe', 'Você atravessou a cidade inteira. Por mim. Seu idiota.', 'love');
      fx.hearts(P().x + 5, P().y - 24, 14); c.sfx('memory');
      await c.say('fe', 'Eu sabia que você vinha. Eu deixei a presilha. Eu deixei bilhetes. Eu desliguei a luz dele.', 'happy');
      await c.say('gui', 'Eu sei. Você é a pessoa mais forte que eu conheço.', 'smirk');
      await c.say('fe', '...Meu pai dizia exatamente isso.', 'love');
      await c.say('marta', 'Vão pra casa, vocês dois. O resto é comigo. ...E Gui? Bom trabalho, investigador.');
      collect('mem_promessa'); await showMemory('mem_promessa');
      await c.fade(true, 1.4);
    });
    // finale rewards (no victory screen interruption of the moment)
    const B = BOSSES.valen; game.data.bosses.valen = { t: Date.now() }; addMoney(B.money, true); gainXP(Math.round(B.xp * xpScale(B.level)), 'boss');
    game.state.setBase(S.EXPLORATION); events.emit('boss-done', { id: 'valen' }); autosave('boss', true);
  },

  // ================================================================ CHAPTER 8 — the real proposal
  async chapter8() {
    await cs.play(async (c) => {
      document.getElementById('fade').classList.add('on'); c.music('silence', 1);
      await c.title('', 'Três semanas depois.', '', 2.6);
      await travel('mirante', 'S', { silent: true, keepFade: true });
      lighting.set(0.32, '#2a0f1e', true); weather.set(0, 0.3); setRain(0);
      const fe = this.spawnFeFollower(); fe.follow = null; c.cam(at(20, 14), 99); camera.snap(P().x, P().y - 30);
      await c.fade(false, 2); c.music('romance', 2);
      await c.narrate('O Mirante. O mesmo lugar. Céu limpo desta vez, e um pôr do sol que parece pintado.');
      await c.say('fe', 'Você me trouxe aqui de novo. Tá querendo me assustar?', 'happy');
      await c.say('gui', 'Hoje não tem susto. Prometo.', 'smirk');
      fe.follow = P();
      await c.chapterCard(8, CH[8].name, CH[8].img, CH[8].sub);
    });
    startQuest('main8'); setTimeout(() => tutorial('walk8', 'Caminhe com Fê. Sem pressa.'), 500); autosave('chapter', true);
  },

  // ================================================================ EPILOGUE — the wedding
  async epilogue() {
    await cs.play(async (c) => {
      await c.fade(true, 1.6); c.music('silence', 1);
      await c.title('', 'Um ano depois.', '', 2.6);
      unlockSkin('casamento'); setSkin('casamento');
      await travel('casamento', 'O', { silent: true, keepFade: true });
      const R = game.region; const d = game.data; game.region.noSavePosition = true;
      lighting.set(0.2, '#3a1424', true); weather.set(0, 0); setRain(0);
      const p = P(); const o = A('O'); p.x = o.x; p.y = o.y; c.face(p, 2);
      const padre = c.spawn('padre', 'padre', { x: at(20, 6).x, y: at(20, 6).y + 10 }, 0);
      // guests depend on your choices
      const guests = [['lucia', 'lucia'], ['jorge', 'jorge'], ['ze', 'ze'], ['bia', d.flags.biaMural ? 'bia' : 'guest1'], ['leo', d.flags.leoSaved ? 'leo' : 'guest2'], ['marta', 'marta'], ['rafa', d.flags.rafaForgiven ? 'rafa' : 'guest3'], ['g1', 'guest1'], ['g2', 'guest2'], ['g3', 'guest3']];
      guests.forEach(([id, look], i) => { const a = A(String((i + 1) % 10)); if (a) { const g = c.spawn('w_' + id, look, { x: a.x, y: a.y }, 3); g.watch = false; } });
      const fe = c.spawn('bride', 'bride', A('W'), 3);
      c.cam({ x: o.x + 16, y: o.y + 40 }, 99); camera.snap(o.x + 16, o.y + 40);
      await c.fade(false, 2);
      await c.chapterCard(9, 'Para Sempre', 'p8', 'O mesmo lugar. Um novo começo.');
      c.music('wedding', 2);
      await c.narrate('O Mirante das Estrelas. Onde tudo foi interrompido. Onde tudo recomeça.');
      if (d.flags.biaMural) await c.narrate('Na entrada, um mural novo: dois personagens de mãos dadas e a frase "FOREVER TOGETHER". Assinado: Bia.');
      c.cam({ x: fe.x, y: fe.y - 20 }, 1.2); fx.petals(fe.x, fe.y - 40, 20);
      await c.move(fe, { x: o.x + 32, y: o.y + 40 }, 16); c.cam({ x: o.x + 16, y: o.y }, 1.2);
      await c.move(fe, { x: A('Q').x, y: A('Q').y }, 18); c.face(fe, 1); c.face(p, 2);
      // memory montage
      const mems = Object.keys(d.collectibles).filter((k) => k.startsWith('mem_'));
      await c.fade(true, 1); await c.title('MEMÓRIAS', `${mems.length} de 10 lembranças`, 'Cada uma, um pedaço de vocês dois.', 2.4);
      for (const m of ['mem_moletom', 'mem_lanchonete', 'mem_estrela', 'mem_promessa'].filter((k) => d.collectibles[k])) { await showMemory(m, 3.2); }
      if (d.flags.allMemories) await c.title('TODAS AS MEMÓRIAS', '"Eu me lembro de tudo. De cada pedaço."', '— Fê', 3);
      await c.fade(false, 1);
      await c.say('padre', 'Estamos aqui reunidos, no lugar exato onde uma pergunta ficou sem resposta.');
      await c.say('padre', 'Gui. Seus votos.');
      const v = await choose(['"Eu atravessei a cidade inteira por você. Atravessaria de novo. Todo dia."', '"Você deixou uma trilha pra eu te achar. Eu prometo sempre seguir."', '"Eu não sei o que vem amanhã. Só sei que é com você."']);
      d.choices.votos = v;
      await c.say('gui', ['Eu atravessei a cidade inteira por você. Atravessaria de novo. Todo dia.', 'Você deixou uma trilha pra eu te achar. Eu prometo sempre seguir.', 'Eu não sei o que vem amanhã. Só sei que é com você.'][v], 'smirk');
      await c.say('padre', 'Fê.');
      await c.say('fe', 'Gui. Quando eu estava naquele quarto escuro, eu não tinha medo de não sair. Eu tinha medo de você não saber o quanto eu te amo.', 'love');
      await c.say('fe', 'Então, pra ficar registrado, na frente de todo mundo: eu te amo. Pra sempre. Juntos.', 'love');
      await c.say('padre', 'Pelo poder que me foi concedido... podem se beijar.');
      c.face(p, fe); c.face(fe, p); await c.wait(0.4); c.flash('#ffe0f0', 0.7); fx.hearts((p.x + fe.x) / 2, p.y - 26, 24); c.sfx('memory');
      for (const e of R.entities) if (e.id?.startsWith?.('w_')) { e.pose = 'victory'; e.restPose = 'victory'; }
      for (let i = 0; i < 10; i++) { fx.firework(p.x + rand(-140, 140), p.y - rand(60, 120)); c.sfx('firework'); fx.petals(p.x + rand(-80, 80), p.y - 40, 8); await c.wait(0.45); }
      await c.say('lucia', 'Agora o cachorro-quente é pra três! Brincadeira. Por enquanto.');
      if (d.flags.rafaForgiven) await c.say('rafa', 'Eu não mereço estar aqui. Obrigado por me deixar estar.');
      if (d.flags.leoSaved) await c.say('leo', 'Eu filmei tudo! Até o choro do Seu Jorge.');
      await c.say('jorge', 'Eu não chorei. Caiu um cisco. Dois.');
      c.cam({ x: p.x, y: p.y - 120 }, 0.6); await c.wait(2.5);
      await c.title('', '"Algumas histórias terminam. A nossa só estava começando."', '', 4.5);
      await c.fade(true, 2);
    }, { skippable: true });
    await showCredits();
    const d = game.data; d.completed = true; setFlag('epilogo'); d.chapter = 8; d.location = { region: 'mirante', x: null, y: null, anchor: 'S' };
    autosave('complete', true); toast('História concluída! Seu save continua: explore e complete as coleções.', 'gold', 5);
    toTitle();
  },
};

// ---------------------------------------------------------------- OBJECT HANDLERS
function lightCandle(spot, key) {
  setFlag(key); sfx('pickup'); fx.spark(spot.x, spot.y - 8, '#ffb066', 10);
  spot.interact = null; spot.opt.icon = 'none'; spot.opt.sprite = PROPS.k.sprite(0, game.region.def.theme); spot.light = { x: spot.x, y: spot.y - 6, r: 30, col: '#ffb066', a: 0.65, flicker: 0.25 };
  const n = ['vela1', 'vela2', 'vela3'].filter((f) => flag(f)).length; toast(`🕯 Velas acesas: ${n}/3`, 'gold', 2);
  if (n === 3) game.region.refreshAnchors();
}
const OBJ = {
  vela1: (s) => lightCandle(s, 'vela1'), vela2: (s) => lightCandle(s, 'vela2'), vela3: (s) => lightCandle(s, 'vela3'),
  som: (s) => { s.remove = true; setFlag('som'); sfx('click'); playMusic('romance', 2.5); toast('🎵 A música de vocês começa a tocar.', 'gold', 3); story.queue(() => talk(async () => { await say('gui', '"Nossa música". A que ela colocou no meu fone, no ponto de ônibus, na chuva.', 'smirk'); })); },
  pedido1: (s) => { s.remove = true; story.queue(() => kidnapping()); },
  pedidoFinal: (s) => { s.remove = true; story.queue(() => finalProposal()); },
  cofre: (s) => story.queue(() => vaultPuzzle(s)),
  msgFe: (s) => { s.remove = true; story.queue(() => talk(async () => {
    setFlag('msgFe'); await say('gui', 'Riscado no batente da porta, com a ponta de uma presilha...', 'neutral');
    await say('fe', '"Salão principal. Ele fala demais e se acha invencível. Quando ficar escuro, é a sua chance. — F"', 'neutral');
    await say('gui', 'Escuro? O que você tá planejando, Fê...?', 'smirk');
  })); },
};

// ---------------------------------------------------------------- TRIGGERS
const TRIG = {
  ch8passeio: async () => {
    await cs.play(async (c) => {
      const fe = c.get('fe8'); if (fe) { fe.follow = null; c.face(fe, P()); c.face(P(), fe); }
      await c.say('fe', 'Sabe o que eu pensei, naquela sala escura? No nosso banco torto. Naquele que quebrou.', 'happy');
      await c.say('gui', 'Ainda dói, sabia.', 'smirk');
      await c.say('fe', 'E pensei no Mirante. Que a gente nunca terminou aquela noite.', 'love');
      const ch = await choose(['"A gente vai terminar. Hoje."', '"Eu ainda tenho uma pergunta pra te fazer."']);
      await c.say('fe', ch === 0 ? 'Então vem. Antes que eu desmaie de curiosidade de novo.' : 'Eu sei. Eu sempre soube. Vem.', 'love');
      if (fe) fe.follow = P();
    }, { letterbox: false });
    setFlag('passeio8'); game.region.refreshAnchors(); tutorial('gaz8', 'Leve Fê até o gazebo.');
  },
  rafa5: async () => {
    await cs.play(async (c) => {
      const p = P(); const rafa = c.spawn('rafa5', 'rafa', { x: p.x + 40, y: p.y - 10 }, 1);
      c.cam({ x: p.x + 20, y: p.y - 10 }, 2); await c.move(rafa, { x: p.x + 22, y: p.y - 4 }, 40); c.face(p, rafa);
      await c.say('rafa', 'Gui. Eu te segui. Eu... preciso falar antes que você descubra de outro jeito.');
      await c.say('rafa', 'Eu devia dinheiro pra eles. Muito. Eles disseram que só queriam saber onde vocês iam estar. Que ninguém ia se machucar.');
      await c.say('rafa', 'Fui eu que contei do pedido, Gui. Fui eu.');
      discoverClue('confissao_rafa', true); sfx('heartbeat');
      await c.say('gui', '...', 'angry');
      const ch = await choose(['Perdoar: "Você errou. Mas ainda pode ajudar a consertar."', 'Rejeitar: "Some da minha frente, Rafa."']);
      game.data.choices.rafa = ch === 0 ? 'perdoou' : 'rejeitou';
      if (ch === 0) {
        setFlag('rafaForgiven'); await c.say('gui', 'Você errou, Rafa. Feio. Mas ela ainda está lá. Me ajuda a consertar.', 'neutral');
        await c.say('rafa', 'Tudo. O que você precisar. Eu conheço a mansão do Valen. Me procura lá, no portão lateral.');
      } else {
        await c.say('gui', 'Some da minha frente. Antes que eu esqueça quem você era.', 'angry');
        await c.say('rafa', '...Eu entendo. Desculpa, Gui. De verdade.');
      }
      await c.move(rafa, { x: rafa.x + 80, y: rafa.y + 30 }, 50); c.despawn('rafa5');
    });
    setFlag('rafaConfronto'); toast('Nova pista: Confissão do Rafa', 'blue');
  },
  plataforma: async () => {
    await cs.play(async (c) => {
      const p = P(); c.cam({ x: p.x + 30, y: p.y - 30 }, 2);
      await c.narrate('A plataforma principal. Um portão de ferro com teclado numérico. Câmeras no teto.');
      if (game.data.clues.codigo_leo) {
        await c.say('gui', '0-7-1-4. Valeu, Léo.', 'smirk'); c.sfx('door'); await c.title('', 'PORTÃO ABERTO', 'As câmeras piscam e se apagam.', 2);
      } else {
        await c.say('gui', 'Sem código. Vou ter que forçar.', 'angry'); c.sfx('alert'); await c.say('capanga', 'INTRUSO NA PLATAFORMA!');
      }
    });
    setFlag('plataforma');
    if (!game.data.clues.codigo_leo) { const p = P(); for (let i = 0; i < 4; i++) { const pos = game.region.nearestWalkable(p.x + Math.cos(i * 1.6) * 60, p.y + Math.sin(i * 1.6) * 40); const e = game.region.add(new Enemy(['executor', 'atirador', 'capanga', 'sombra'][i], 21, pos.x, pos.y, { enc: 'plat_alarm' })); e.alerted = true; } }
  },
  salao: async () => {
    await cs.play(async (c) => {
      const x = A('X'); c.sfx('door'); c.cam({ x: x.x, y: x.y }, 1.6);
      await c.narrate('As portas do salão se abrem. Lustres, mármore... e ela, sentada, com as mãos amarradas.');
      const fe = c.get('fe_cap'); if (fe) c.emote(fe, '♥', 2);
      await c.say('fe', 'Demorou, hein.', 'happy'); await c.say('gui', 'Trânsito.', 'smirk');
    });
    setFlag('salaoPorta');
  },
};

// ---------------------------------------------------------------- BOSS OUTROS
const OUTRO = {
  brutus: async (c, b) => {
    await c.say('brutus', 'Tá bom... tá bom! Eu só faço a coleta, cara! A ordem veio de cima!');
    await c.say('gui', 'De quem?', 'angry'); await c.say('brutus', 'Não sei! Ninguém sabe! A garota foi levada pra um galpão na Zona Industrial. O G4. A chave tá no meu bolso...');
    addItem('chave_galpao', 1); discoverClue('ordem_entrega', true); toast('+ Chave do Galpão · Nova pista: Ordem de Entrega', 'blue', 3.4);
    c.sfx('alert'); const ma = c.spawn('marta_b', 'marta', { x: P().x - 70, y: P().y + 30 }, 2);
    await c.move(ma, { x: P().x - 22, y: P().y + 8 }, 70); c.face(P(), ma);
    await c.say('marta', 'Polícia! Ninguém se mexe. ...Detetive Marta. Você é o namorado da moça desaparecida.');
    await c.say('marta', 'Vou levar esse aí. E você vai pra casa. Isso aqui não é filme.');
    await c.say('gui', 'Com todo respeito, detetive: não.', 'neutral');
    await c.say('marta', '...Eu sabia que você ia dizer isso. Me procura no Centro se descobrir algo. E não morra.');
    b.remove = true; c.despawn('marta_b'); setFlag('martaConheceu'); setFlag('industrialUnlocked');
  },
  navalha: async (c, b) => {
    await c.say('navalha', 'Hah... você é bom. Mas ela já não está aqui. Foi pro Porto. Doca 9. O Ferro vai te mastigar.');
    discoverClue('cracha_porto', true); addItem('cracha_porto', 1); toast('Nova pista: Crachá do Porto', 'blue', 3);
    await c.say('gui', 'Um crachá do Porto... Doca 9. Agora é conectar as peças.', 'neutral');
    b.remove = true; tutorial('ded2', 'Abra a INVESTIGAÇÃO e conecte as pistas para descobrir o próximo destino.');
  },
  ferro: async (c, b) => {
    await c.say('ferro', 'Ela tem uma coisa que ele quer... uma coisa do pai dela. Por isso ainda está viva.');
    await c.say('gui', 'O pai dela morreu num acidente.', 'neutral'); await c.say('ferro', 'Acidente. Hah. Claro. "Acidente".');
    discoverClue('confissao_ferro', true); toast('Nova pista: Confissão do Ferro', 'blue', 3); b.remove = true;
  },
  corvo: async (c, b) => {
    await c.say('corvo', 'O cofre do contador... ninguém nunca achou. Ela é a única que sabe a frase. Por isso o Anfitrião a quer.');
    discoverClue('cartao_linha0', true); addItem('cartao_linha0', 1); toast('Nova pista: Cartão Linha Zero', 'blue', 3); b.remove = true;
    // Fê interlude — she has agency
    await c.fade(true, 1); c.music('sad', 1);
    await c.title('ENQUANTO ISSO', 'Mansão Valen', '', 2.2);
    await c.say('valen', 'Fernanda. Que nome bonito. Seu pai também tinha bom gosto. Pena que não tinha juízo.');
    await c.say('fe', 'Não fala do meu pai.', 'neutral');
    await c.say('valen', 'Uma frase. Só uma. E você vai pra casa. Seu namorado também — se chegar vivo até aqui.');
    await c.say('fe', '(Ela gira a presilha entre os dedos, devagar. A fechadura da algema já está quase cedendo.)', 'neutral');
    await c.say('fe', 'Sabe o que meu pai dizia, Dante? Que quem fala demais acaba mostrando onde fica o interruptor.', 'smirk');
    await c.say('valen', '...O quê?');
    await c.fade(false, 1);
  },
  cinza: async (c, b) => {
    await c.say('cinza', 'Quarenta anos... e perdi pra um garoto apaixonado. Talvez seja o jeito certo de perder.');
    await c.say('cinza', 'Suba. O Anfitrião está esperando. Ele sempre está.'); b.remove = true;
  },
};

// ---------------------------------------------------------------- CHAPTER 1: the interrupted proposal
async function kidnapping() {
  setFlag('pedido1');
  const g = at(20, 9); let thugs = [];
  await cs.play(async (c) => {
    const fe = c.get('fe1'); const p = P();
    c.cam({ x: g.x, y: g.y }, 2);
    if (fe) { fe.watch = false; await c.move(fe, { x: g.x, y: g.y - 6 }, 45); c.face(fe, 0); }
    await c.movePlayer({ x: g.x, y: g.y + 14 }, 45); c.face(p, 3);
    await c.say('fe', 'Gui... por que você tá tremendo?', 'neutral');
    c.pose(p, 'kneel'); await c.wait(0.6); c.sfx('memory'); fx.hearts(g.x, g.y - 10, 8);
    await c.say('gui', 'Fê. Desde a primeira noite aqui, quando você roubou meu moletom...', 'smirk');
    const ch = await choose(['"...eu soube que queria passar a vida inteira com você."', '"...eu nunca mais quis outro lugar no mundo."']);
    game.data.choices.pedido1 = ch;
    await c.say('gui', 'Fernanda... você quer...', 'smirk');
    // interruption
    c.music('silence', 0.1); c.flash('#fff6d0', 0.8); c.sfx('alert'); lighting.extra.length = 0;
    await c.narrate('Faróis. Pneus cantando no cascalho. Portas de van batendo.');
    c.music('combat', 0.5);
    const road = at(20, 19); const br = c.spawn('brutus_c', 'brutus', { x: road.x, y: road.y + 20 }, 3);
    const t1 = c.spawn('cap1', 'capanga', { x: road.x - 16, y: road.y + 26 }, 3); const t2 = c.spawn('cap2', 'capanga', { x: road.x + 16, y: road.y + 26 }, 3);
    c.pose(p, 'idle'); c.face(p, 0); c.cam({ x: g.x, y: g.y + 60 }, 2);
    await Promise.all([c.move(br, { x: g.x, y: g.y + 64 }, 55), c.move(t1, { x: g.x - 26, y: g.y + 40 }, 60), c.move(t2, { x: g.x + 20, y: g.y + 22 }, 60)]);
    await c.say('brutus', 'Desculpa interromper o momento, casal. É rapidinho.');
    await c.say('fe', 'Gui!', 'sad');
    c.face(t2, fe); await c.move(t2, { x: g.x + 8, y: g.y - 4 }, 70); c.sfx('hurt');
    await c.say('gui', 'SOLTA ELA!', 'angry');
    c.despawn('cap1');
    // the actual fight uses real enemies
  });
  const p = P(); p.protect = true; p.heal(9999, true);
  for (const [dx, dy] of [[-26, 40], [26, 46]]) { const e = new Enemy('capanga', 1, g.x + dx, g.y + dy, { enc: 'ch1_fight', hpMul: 0.7 }); e.alerted = true; thugs.push(game.region.add(e)); }
  game.state.setBase(S.COMBAT);
  toast('💡 👊 ATAQUE · 💥 PESADO · 💨 ESQUIVA · 🛡 BLOQUEIO', 'blue', 5);
  await until(() => thugs.every((e) => e.dead), 40);
  await cs.play(async (c) => {
    const br = c.get('brutus_c'); const fe = c.get('fe1'); const t2 = c.get('cap2');
    c.cam({ x: (br.x + p.x) / 2, y: (br.y + p.y) / 2 }, 3);
    await c.say('brutus', 'Ah, ele é briguento. Que fofo.');
    await c.move(br, { x: p.x, y: p.y + 14 }, 120); c.face(br, p); c.pose(br, 'heavy'); c.sfx('hitHeavy'); c.flash('#fff', 0.9); c.shake(6, 0.5);
    c.pose(p, 'dead'); await c.wait(0.8);
    await c.say('fe', 'GUI!!', 'sad');
    if (fe && t2) { await Promise.all([c.move(t2, { x: at(13, 20).x, y: at(13, 20).y }, 70), c.move(fe, { x: at(13, 20).x + 10, y: at(13, 20).y }, 70), c.move(br, { x: at(13, 20).x - 8, y: at(13, 20).y - 4 }, 60)]); }
    await c.fade(true, 1.2); c.music('silence', 0.2); c.sfx('thunder');
    c.despawn('brutus_c'); c.despawn('cap2'); if (fe) fe.remove = true;
    await c.narrate('...');
    await c.narrate('Chuva. Muita chuva. E um silêncio onde ela deveria estar.');
    setFlag('sequestro'); lighting.set(0.72, '#060812', true); lighting.storm = true; weather.set(0.9, 0.5); setRain(0.9);
    c.music('sad', 2); c.cam({ x: p.x, y: p.y - 10 }, 99); camera.snap(p.x, p.y);
    await c.fade(false, 2); await c.wait(0.6);
    c.pose(p, 'kneel'); await c.wait(1);
    await c.say('gui', 'Fê...', 'sad'); c.pose(p, 'idle');
    await c.say('gui', 'FÊ!', 'angry');
    await c.say('gui', 'Eles deixaram alguma coisa no gazebo... Preciso pensar. Preciso procurar.', 'neutral');
  });
  p.protect = false; p.restPose = null; p.revive(); game.state.setBase(S.EXPLORATION);
  game.region.refreshAnchors(); autosave('event', true);
  tutorial('investigate', 'Procure por PISTAS brilhando em azul e toque em INVESTIGAR.');
}

// ---------------------------------------------------------------- CHAPTER 6: vault puzzle
async function vaultPuzzle(spot) {
  if (!flag('plataforma')) { toast('O cofre fica além do portão da plataforma.', 'red'); return; }
  let ok = false;
  await cs.play(async (c) => {
    await c.narrate('Um cofre antigo, embutido na parede da bilheteria. Uma placa de latão: "Só abre com a canção".');
    await c.narrate('Um painel de letras móveis espera a frase.');
    const opts = ['"Lua que brilha no céu, me leva de volta ao meu lar"', '"Estrela que dorme no mar, me ensina o caminho de voltar"', '"0-7-1-4"', '"Forever Together"'];
    const ch = await choose(opts);
    if (ch === 1) {
      ok = true; c.sfx('door'); c.flash('#ffe8b0', 0.5);
      await c.say('gui', 'A canção que ela cantarolou quase dormindo... "me ensina o caminho de voltar".', 'sad');
      await c.title('', 'O COFRE SE ABRE', '', 2);
      discoverClue('livro_razao'); addItem('livro_razao', 1);
      await c.say('gui', 'O Livro-Razão. Tudo o que o Heitor descobriu. Fê... foi por isso.', 'angry');
    } else {
      c.sfx('denied'); c.shake(3, 0.3); await c.say('gui', 'Errado. E esse alarme não ajuda...', 'angry');
      await c.narrate(game.data.collectibles.mem_estrela ? 'Talvez a resposta esteja numa memória dela. A canção do pai.' : 'A carta de Heitor fala de uma canção... "a canção da nossa estrela".');
    }
  });
  if (!ok) { const p = P(); for (let i = 0; i < 3; i++) { const pos = game.region.nearestWalkable(p.x + Math.cos(i * 2.1) * 50, p.y + Math.sin(i * 2.1) * 40); const e = game.region.add(new Enemy(['sombra', 'capanga', 'atirador'][i], 20, pos.x, pos.y, { enc: 'cofre_alarm' })); e.alerted = true; } }
  else { spot.remove = true; autosave('event', true); }
}

// ---------------------------------------------------------------- CHAPTER 8: the real proposal
async function finalProposal() {
  await cs.play(async (c) => {
    const fe = c.get('fe8'); const p = P(); const g = at(20, 9);
    if (fe) fe.follow = null;
    c.cam({ x: g.x, y: g.y }, 1.5); c.music('romance', 1);
    if (fe) await c.move(fe, { x: g.x, y: g.y - 6 }, 40); c.face(fe, 0);
    await c.movePlayer({ x: g.x, y: g.y + 14 }, 40); c.face(p, 3);
    await c.say('fe', 'Aqui. No mesmo lugar.', 'love');
    c.pose(p, 'kneel'); c.sfx('memory'); fx.hearts(g.x, g.y - 8, 10); await c.wait(0.8);
    const ch = await choose(['"Da última vez me interromperam. Então vou ser rápido: casa comigo?"', '"Eu atravessei a cidade inteira pra terminar essa frase. Fernanda, você quer casar comigo?"', '"Fê. Pra sempre. Juntos. Aceita?"']);
    game.data.choices.pedidoFinal = ch;
    await c.say('gui', ['Da última vez me interromperam. Então vou ser rápido: casa comigo?', 'Eu atravessei a cidade inteira pra terminar essa frase. Fernanda, você quer casar comigo?', 'Fê. Pra sempre. Juntos. Aceita?'][ch], 'smirk');
    await c.wait(0.8);
    await c.say('fe', '...', 'love');
    await c.say('fe', 'SIM. Sim, sim, sim! Seu bobo. Eu ia dizer sim da outra vez também!', 'love');
    c.pose(p, 'idle'); c.flash('#ffe0f0', 0.6); fx.hearts(g.x, g.y - 20, 30); fx.petals(g.x, g.y - 50, 30);
    for (let i = 0; i < 12; i++) { fx.firework(g.x + rand(-150, 150), g.y - rand(70, 130)); c.sfx('firework'); await c.wait(0.35); }
    await c.say('fe', 'Ei. Promete uma coisa?', 'happy'); await c.say('gui', 'Qualquer coisa.', 'smirk');
    await c.say('fe', 'Da próxima vez que alguém me sequestrar... chega um pouquinho mais rápido.', 'happy');
    await c.say('gui', 'Não vai ter próxima vez.', 'smirk');
  });
  setFlag('pedidoFinal');
}

// ---------------------------------------------------------------- EVENT WIRING
export function initStory() {
  let rt = 0; events.on('flag', () => { clearTimeout(rt); rt = setTimeout(() => game.region?.refreshAnchors(), 50); });
  events.on('region-unload', () => cs.actors.clear());
  events.on('region-loaded', ({ id, first }) => story.regionEntered(id, first));
  events.on('quest-done', ({ id }) => {
    const m = /^main(\d)$/.exec(id); if (!m) return; const n = +m[1];
    if (n < 8) story.startChapter(n + 1); else story.queue(() => story.epilogue());
  });
  events.on('break-prop', ({ p }) => {
    if (!p || p.ch !== '^' || !game.region.props.includes(p)) return;
    game.region.removeProp(p); game.data.broken[game.region.id + ':' + p.id] = true; sfx('break'); camera.shake(4, 0.3); fx.burst(p.x, p.y - 8, 20, { col: ['#5a5560', '#3a3640', '#8a8590'], min: 30, max: 90, life: 0.5 });
    setFlag('paredeQuebrada'); startQuest('sec_cofre'); game.region.refreshAnchors();
  });
  events.on('boss-phase', ({ boss, phase, first }) => {
    if (first || !boss) return;
    if (boss.id === 'valen' && phase === 2) story.queue(() => cs.play(async (c) => { await c.say('fe', 'GUI! AGORA!', 'angry'); await c.narrate('Fê arranca a fiação do quadro de luz. O salão mergulha no escuro.'); }, { letterbox: false, skippable: false }));
    else story.queue(() => cs.play(async (c) => { c.flash('#ff4a55', 0.3); await c.title('FASE ' + (phase + 1), boss.ph.name, '', 1.6, 'boss'); }, { letterbox: false, skippable: false }));
  });
}
export { dist };
