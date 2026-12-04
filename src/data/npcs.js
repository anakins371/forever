// NPC DEFINITIONS — dialogue that changes with chapter, flags and choices. Some NPCs lie or hide things.
import { game, flag, setFlag, chapter } from '../core/game.js';
import { talk, say, choose, narrate } from '../systems/dialogue.js';
import { discoverClue, hasClue } from '../systems/investigation.js';
import { startQuest, isActive, isDone, qstate, evaluate } from '../systems/quests.js';
import { countItem, removeItem, addItem } from '../systems/inventory.js';
import { story } from '../story/story.js';
import { openShop, openSkills, openHierarchy } from '../ui/menus.js';
import { toast } from '../ui/toast.js';
import { sfx } from '../core/audio.js';
import { pick } from '../core/util.js';

const seen = (k) => { const n = game.data.flags['seen_' + k] || 0; game.data.flags['seen_' + k] = n + 1; return n; };
const objOf = (q) => { const st = qstate(q); return st && st.state === 'active' ? st.step : -1; };

export const NPCS = {
  // ------------------------------------------------------------ FÊ (chapter 1)
  fe1: { look: 'casual', dir: 3, marker: () => (flag('som') && !flag('talkFe1') ? '!' : null),
    canTalk: () => true,
    talk: () => talk(async () => {
      if (!flag('vela1') || !flag('vela2') || !flag('vela3') || !flag('som')) {
        await say('fe', pick(['Você tá estranho hoje. Tá aprontando alguma coisa, Gui?', 'Olha essa vista... dá pra ver a cidade inteira daqui.', 'Se você me trouxe aqui pra ver estrela, tá nublado, viu?']), 'happy');
        await say('gui', 'Só... me dá um minutinho. Fica aí olhando a vista.', 'smirk'); return;
      }
      await say('fe', 'Velas? Música? Gui... o que é isso?', 'love');
      const c = await choose(['"Surpresa. Vem comigo até o gazebo."', '"Nada demais. Só queria uma noite especial."', '"Lembra da primeira vez que a gente veio aqui?"']);
      if (c === 2) { await say('fe', 'Você me emprestou o moletom e eu nunca devolvi. Ele ainda tem o seu cheiro, sabia?', 'love'); game.data.choices.ch1 = 'memoria'; }
      else if (c === 1) { await say('fe', '"Nada demais", com essa cara de quem vai desmaiar? Tá bom, Gui.', 'happy'); game.data.choices.ch1 = 'disfarce'; }
      else { await say('fe', 'Tá bom, tá bom. Vou fingir que não tô morrendo de curiosidade.', 'happy'); game.data.choices.ch1 = 'direto'; }
      await say('gui', '(A aliança está no bolso há três semanas. É agora.)', 'neutral');
      setFlag('talkFe1'); story.onFeTalk();
    }) },

  // ------------------------------------------------------------ RAFA (lies until chapter 5)
  rafa: { look: 'rafa', dir: 0, marker: () => (!hasClue('rafa_estranho') ? '!' : null),
    talk: () => talk(async () => {
      if (!hasClue('rafa_estranho')) {
        await say('rafa', 'Gui! Cara... eu soube. Meu Deus. Você tá bem? Já foi na polícia?');
        await say('gui', 'A polícia disse que tem que esperar 24 horas. Eu não vou esperar.', 'angry');
        await say('rafa', 'Claro, claro. Eu... escuta. A Fê... ela tinha falado alguma coisa sobre o pai dela? Antes disso tudo?');
        await say('gui', 'O pai dela? Ele morreu faz cinco anos, Rafa. Por quê?', 'neutral');
        await say('rafa', 'Nada! Nada. Só... pensei alto. Esquece. Se precisar de alguma coisa, me liga, tá?');
        discoverClue('rafa_estranho'); return;
      }
      const lines = chapter() <= 2
        ? ['Já tentou falar com a Dona Lúcia? Ela vê tudo daquela lanchonete.', 'Eu passei a noite toda rodando de carro procurando. Nada. (Ele não olha nos seus olhos.)']
        : chapter() === 3 ? ['Zona Industrial? Gui, isso é loucura. Aquilo é deles.', 'Eu... tô sem dormir. Juro que tô tentando ajudar.'] : ['Você tá indo longe demais nisso, cara. Eles vão... ninguém sabe do que eles são capazes.', 'Desculpa. Eu tô... com a cabeça cheia. Dívida, sabe. Nada a ver com isso.'];
      await say('rafa', pick(lines));
    }) },

  // ------------------------------------------------------------ DONA LÚCIA
  lucia: { look: 'lucia', dir: 0,
    marker: () => (!hasClue('testemunho_lucia') || (chapter() >= 3 && !qstate('side_leo')) || (game.data.cleared.leo_enc && !flag('leoSaved')) ? '!' : null),
    talk: () => talk(async () => {
      if (chapter() < 2) return;
      if (!hasClue('testemunho_lucia')) {
        await say('lucia', 'Gui, meu filho... eu soube da Fê. Senta aqui. Toma um café.');
        await say('gui', 'Dona Lúcia, a senhora viu alguma coisa ontem à noite? Qualquer coisa.', 'neutral');
        await say('lucia', 'Uma van cinza. Passou voando por aqui, depois da meia-noite. Placa terminando em *47*.');
        await say('lucia', 'Foi pro lado da *Vila Aurora*. Aquilo ali agora é dos Chacais... não era gente boa, não.');
        discoverClue('testemunho_lucia'); addItem('cafe', 2); toast('+2 Café da Lúcia', 'green'); return;
      }
      if (game.data.cleared.leo_enc && !flag('leoSaved')) {
        await say('gui', 'Dona Lúcia. O Léo tá bem. Ele tá vindo pra casa.', 'smirk');
        await say('lucia', '...', 'sad'); await say('lucia', 'Obrigada. Obrigada, Gui. Eu não sei como... Você trouxe meu menino de volta.');
        await say('lucia', 'Ele disse que quer te ajudar. Que sabe coisas dos Chacais. Deixa ele te ajudar, tá? Ele precisa disso.');
        setFlag('leoSaved'); return;
      }
      if (chapter() >= 3 && !qstate('side_leo')) {
        await say('lucia', 'Gui... eu sei que você tem coisa demais na cabeça. Mas preciso pedir.');
        await say('lucia', 'O meu Léo. Ele se meteu com os Chacais. Faz uma semana que não volta pra casa. Disseram que ele fica lá na *Vila Aurora*.');
        const c = await choose(['"Eu vou encontrar ele, Dona Lúcia."', '"Agora não posso. Mas não esqueço."']);
        if (c === 0) { await say('lucia', 'Deus te abençoe, meu filho.'); startQuest('side_leo'); } else await say('lucia', 'Eu entendo. Quando puder... por favor.');
        return;
      }
      if (isActive('side_leo') && !flag('leoAchado')) { await say('lucia', 'Ele usa um boné vermelho. Sempre usou, desde pequeno.'); return; }
      await say('lucia', pick(chapter() >= 6 ? ['A cidade inteira tá falando de você, sabia? "O rapaz que enfrentou o Véu".', 'Quando trouxer a Fê de volta, o cachorro-quente é por minha conta. Os dois.'] : ['Come alguma coisa, menino. Você tá pálido.', 'A Fê sempre pedia dois cachorros-quentes. E comia os dois.', 'Tem gente estranha rodando o Centro de noite. Cuidado.']));
    }) },

  // ------------------------------------------------------------ SEU JORGE (shop/upgrades)
  jorge: { look: 'jorge', dir: 0, label: 'LOJA',
    marker: () => (chapter() >= 2 && !flag('jorgeShop') ? '!' : chapter() >= 3 && !qstate('side_jorge') ? '!' : countItem('relogio_jorge') ? '!' : '$'),
    talk: () => talk(async () => {
      if (chapter() < 2) return;
      if (!flag('jorgeShop')) {
        await say('jorge', 'Gui. A notícia corre. Sinto muito pela sua moça.');
        await say('jorge', 'Se vai atrás dela, não vai de mão vazia. Eu tenho equipamento. E sei *melhorar* o que você encontrar por aí.');
        await say('jorge', 'Dinheiro você acha com os vagabundos que derrubar. Volta sempre.'); setFlag('jorgeShop');
      }
      if (countItem('relogio_jorge') && isActive('side_jorge')) {
        await say('gui', 'Seu Jorge. Acho que isso é seu.', 'smirk'); removeItem('relogio_jorge', 1);
        await say('jorge', '...O relógio do meu pai. Garoto. Você não faz ideia.');
        await say('jorge', 'A partir de hoje, tudo aqui é 15% mais barato pra você. E toma — uma roupa que era do meu filho. Ficou elegante demais pra mim.');
        setFlag('jorgeFriend'); evaluate(); return;
      }
      if (chapter() >= 3 && !qstate('side_jorge')) {
        await say('jorge', 'Antes de ir... um favor. Os Chacais levaram o relógio de bolso do meu pai. Ouro, tampa gravada.');
        await say('jorge', 'Dizem que um capataz guardou num baú na *Zona Industrial*. Se achar, eu fico te devendo pra sempre.');
        startQuest('side_jorge');
      }
      await story.closeTalk(); openShop();
    }) },

  // ------------------------------------------------------------ TIO ZÉ (skills mentor)
  ze: { look: 'ze', dir: 2, label: 'TREINAR',
    marker: () => (chapter() >= 2 && !flag('zeSkills') ? '!' : objOf('side_ze') === 1 || (isActive('side_ze') && (qstate('side_ze').prog.parry || 0) >= 6) ? '!' : null),
    talk: () => talk(async () => {
      if (chapter() < 2) return;
      if (!flag('zeSkills')) {
        await say('ze', 'Hm. Postura torta. Guarda baixa. Mas o olhar... o olhar é de quem não vai desistir.');
        await say('ze', 'Fui campeão de boxe nesse bairro, garoto. Antes desses moleques mascarados. Se vai brigar, briga direito.');
        await say('ze', 'Cada vez que você evoluir, ganha *pontos de habilidade*. Gasta comigo — ou no menu de HABILIDADES. Escolhe um estilo. Não dá pra ser tudo.');
        setFlag('zeSkills'); setFlag('skillsUnlocked'); game.data.player.skillPoints += 1; toast('+1 ponto de habilidade', 'blue');
        await say('ze', 'E mais uma coisa: *bloqueie* no instante em que o golpe vem. Contra-ataque perfeito. Me mostra seis desses e a gente conversa.');
        startQuest('side_ze', true); toast('MISSÃO SECUNDÁRIA: Treino do Zé', 'gold', 3.2);
        await story.closeTalk(); openSkills(); return;
      }
      if (isActive('side_ze') && (qstate('side_ze').prog.parry || 0) >= 6) {
        await say('ze', 'Seis contra-ataques perfeitos. Hm! Você aprende rápido quando tem um motivo.');
        await say('ze', 'Toma. Minha jaqueta dos tempos de rua. E mais um ponto de habilidade. Vai buscar a sua menina.'); setFlag('zeTreinoOk'); evaluate(); return;
      }
      await say('ze', pick(['Investida pra fechar distância. Giro pra multidão. Pele grossa pra aguentar. Escolhe.', 'Executor não se intimida com soco fraco. Combo inteiro: soco, soco, soco, PESADO.', 'Escudo na frente? Ataque PESADO. Ou dá a volta nele.', 'Sombra some e aparece atrás. Ouviu o chiado? Esquiva.']));
      await story.closeTalk(); openSkills();
    }) },

  // ------------------------------------------------------------ BIA (street artist, side quest)
  bia: { look: 'bia', dir: 1,
    marker: () => (chapter() >= 2 && !qstate('side_bia') ? '!' : countItem('latas_spray') >= 3 && isActive('side_bia') ? '!' : null),
    talk: () => talk(async () => {
      if (chapter() < 2) { await say('bia', 'Opa. Gosta de arte de rua?'); return; }
      if (!qstate('side_bia')) {
        await say('bia', 'Você é o cara da moça sequestrada, né? Aquele símbolo... a máscara de chifres. Tá pichado pela cidade inteira.');
        await say('bia', 'Não são os Chacais que pintam. É gente *acima* deles. Marcam os lugares deles. Se você procurar bem, acha em todo canto.');
        await say('bia', 'Me faz um favor? Os Chacais me expulsaram da Zona Industrial e eu deixei minhas latas lá. Três. Se achar, me traz?');
        startQuest('side_bia'); return;
      }
      if (isActive('side_bia') && countItem('latas_spray') >= 3) {
        removeItem('latas_spray', 3); await say('bia', 'MINHAS LATAS! Cara, você é demais.');
        await say('bia', 'Vou pintar um mural pra vocês dois. Gui e Fê. Quando ela voltar, ela vai ver.'); setFlag('biaMural'); evaluate(); return;
      }
      await say('bia', pick(['Os símbolos do Véu... já achou quantos? Tem um escondido atrás de uma lixeira aqui no Centro.', 'Arte é resistência, sabia?', 'O mural de vocês vai ficar lindo. Tô guardando a melhor parede.']));
    }) },

  // ------------------------------------------------------------ DETETIVE MARTA
  marta: { look: 'marta', dir: 0,
    marker: () => (chapter() === 4 && !flag('martaHierarquia') ? '!' : isActive('side_marta') && countItem('arquivo_policial') >= 3 ? '!' : chapter() >= 4 && !qstate('side_marta') && flag('martaHierarquia') ? '!' : null),
    talk: () => talk(async () => {
      if (chapter() === 4 && !flag('martaHierarquia')) {
        await say('marta', 'Você de novo. Eu falei pra não se meter, Gui. E você derrubou uma executora do Véu. Sozinho.');
        await say('marta', 'Tá bom. Já que não vai parar, pelo menos entenda com quem está brigando.');
        await story.closeTalk(); await openHierarchy();
        await say('marta', 'Os Chacais são só a ponta. Acima deles: executores, líderes regionais, um Comandante. E no topo, alguém que todos chamam de *O Anfitrião*.');
        await say('marta', 'O Líder Regional do Porto chama-se *Ferro*. A Doca 9 é dele. Se a sua Fê passou por aqui, ele sabe.');
        await say('gui', 'Por que você tá me ajudando?', 'neutral');
        await say('marta', 'Porque metade da minha delegacia está na folha de pagamento deles. E porque eu investiguei um caso há cinco anos que nunca fechou.');
        setFlag('martaHierarquia');
        await say('marta', 'Outra coisa: os arquivos desse caso sumiram da delegacia. Se encontrar algum por aí, me traz. Três pastas.'); startQuest('side_marta'); return;
      }
      if (isActive('side_marta') && countItem('arquivo_policial') >= 3) {
        removeItem('arquivo_policial', 3);
        await say('marta', 'Os arquivos do caso Heitor... Todos. Olha isso: "acidente" assinado por três delegados que hoje moram em coberturas.');
        await say('marta', 'Você tem olho de investigador, Gui. Toma, um casaco. Combina mais com você do que comigo.'); setFlag('martaArquivos'); evaluate(); return;
      }
      if (chapter() >= 6) { await say('marta', 'Linha Zero. Mansão Valen. Eu vou estar por perto com quem ainda é limpo na corporação. Quando ele cair, eu algemo.'); return; }
      if (chapter() === 5) { await say('marta', 'O Distrito Abandonado... a casa do Heitor ainda está lá. Ninguém nunca revistou direito. Estranho, né?'); return; }
      if (chapter() === 3) { await say('marta', pick(['Detetive Marta. Você deve ser o noivo. Ainda não? Tá. O namorado.', 'Fique longe da Zona Industrial. Não é lugar pra civil.', '(Ela observa você de longe, como quem já sabe que você não vai obedecer.)'])); return; }
      await say('marta', 'Fique vivo, Gui. Isso é uma ordem.');
    }) },

  // ------------------------------------------------------------ LÉO (Lúcia's son)
  leo: { look: 'leo', dir: 0, marker: () => (!flag('leoAchado') ? '!' : null),
    talk: () => talk(async () => {
      if (!flag('leoAchado')) {
        await say('leo', 'Ô! Quem é você? Sai daqui antes que eles...');
        await say('gui', 'Léo. Sua mãe tá te procurando. Ela não dorme há uma semana.', 'neutral');
        await say('leo', '...A minha mãe? Cara, eu... eu quero sair. Mas eles disseram que se eu sair, eles vão atrás dela.');
        await say('capanga', 'LÉO! Quem é esse aí? Pega os dois!');
        setFlag('leoAchado'); story.closeTalk(); game.region.refreshAnchors(); return;
      }
      await say('leo', 'Fica atrás de mim! Não, pera... fico atrás de você.');
    }) },
  leo5: { look: 'leo', dir: 0, marker: () => (!hasClue('codigo_leo') ? '!' : null),
    talk: () => talk(async () => {
      if (!hasClue('codigo_leo')) {
        await say('leo', 'Gui! Eu sabia que você vinha pra cá. Eu fiquei ouvindo os Chacais antes de sair... eles falavam de um portão.');
        await say('leo', 'O portão da Linha Zero. O metrô velho. O código é *0-7-1-4*. E tem câmeras lá dentro — eu sei onde fica a caixa de força. Posso desligar.');
        await say('gui', 'Léo... obrigado. Sua mãe tem orgulho de você.', 'smirk');
        discoverClue('codigo_leo'); setFlag('leoCameras'); return;
      }
      await say('leo', 'As câmeras da mansão vão estar desligadas quando você chegar. Pode confiar.');
    }) },
  rafa7: { look: 'rafa', dir: 0, marker: () => (!flag('rafaAtalho') ? '!' : null),
    talk: () => talk(async () => {
      if (!flag('rafaAtalho')) {
        await say('rafa', 'Gui. Eu sei. Eu sei que não mereço. Mas eu conheço essa casa — eles me trouxeram aqui pra pagar a dívida.');
        await say('rafa', 'Esse portão lateral leva direto pro salão. Eu vou fazer barulho do outro lado e puxar os guardas do pátio.');
        const c = await choose(['"Toma cuidado, Rafa."', '"Isso não apaga nada. Mas obrigado."']);
        await say('rafa', c === 0 ? 'Você também, irmão. Traz ela de volta.' : 'Eu sei. Vai.');
        setFlag('rafaAtalho'); story.rafaShortcut(); return;
      }
      await say('rafa', 'Vai, Gui! Eu seguro eles!');
    }) },

  // ------------------------------------------------------------ CIVILIANS (flavor, some lie)
  civ_centro1: { look: 'civ1', dir: 0, talk: () => talk(async () => {
    const n = seen('c1');
    if (chapter() === 2) await say('civ1', n === 0 ? 'Van cinza? Não vi nada não. (Ele desvia o olhar e aperta o passo.)' : 'Já falei que não vi nada! ...Pergunta pro Seu Jorge. Ele vê tudo da loja dele.');
    else await say('civ1', pick(['Esses mascarados tão em todo canto agora.', 'Dizem que um cara sozinho derrubou o Brutus. Doido.', 'Meu irmão trabalha no Porto. Diz que a Doca 9 ninguém entra.']));
  }) },
  civ_centro2: { look: 'civ2', dir: 3, talk: () => talk(async () => {
    if (chapter() === 2 && !hasClue('placa_47')) await say('civ2', 'A conveniência tem câmera nova. Se alguma coisa passou na rua ontem, tá gravado. Vai lá dentro e olha a TV do caixa.');
    else await say('civ2', pick(['Cuidado no beco. Os Chacais ficam por lá de noite.', 'Você é o Gui, né? A Fê é minha cliente no salão. Traz ela de volta.', 'A fonte da praça tá desligada desde que os Chacais chegaram.']));
  }) },
  civ_vila1: { look: 'civ3', dir: 0, talk: () => talk(async () => {
    await say('civ3', game.data.bosses.brutus ? 'Sem o Brutus, a gente consegue até sentar na calçada de novo. Valeu, moço.' : 'O galpão no fim da rua? É deles. Ninguém que entra lá sai do mesmo jeito.');
  }) },
  civ_vila2: { look: 'civ2', dir: 2, talk: () => talk(async () => {
    const n = seen('v2');
    if (!game.data.bosses.brutus) await say('civ2', n === 0 ? 'Não vi van nenhuma. Some daqui. (Ela olha de relance para o galpão a leste.)' : 'Tá bom! Leste. O galpão. Agora me deixa em paz antes que eles vejam a gente conversando.');
    else await say('civ2', 'O Léo da Dona Lúcia andava com eles. Menino bom. Mal acompanhado.');
  }) },
  civ_ind: { look: 'civ3', dir: 0, talk: () => talk(async () => {
    await say('civ3', game.data.bosses.navalha ? 'A mulher das facas caiu? Graças a Deus. Ela tinha um crachá do Porto pendurado no pescoço, sabia?' : 'A Navalha fica no telhado do galpão leste. Ninguém sobe lá. Ninguém.');
  }) },
  civ_porto: { look: 'cop', dir: 1, talk: () => talk(async () => {
    await say('cop', game.data.bosses.ferro ? 'Eu... não vi você aqui. E boa sorte.' : pick(['Área restrita. ...Olha, eu só trabalho aqui. O Ferro manda em tudo. Até em mim.', 'A Doca 9 fica ao sul, perto dos guindastes. Eu não te disse isso.']));
  }) },
};
