// CAPÍTULO 1 — A NOITE DO PEDIDO. World layout, NPCs, interactions, cutscenes and fights.
// The save stores `step` + flags; start() rebuilds the world for that point, so a load never
// lands in a broken state and the story order can't be skipped.
import { game, flag, setFlag } from '../core/game.js';
import { S } from '../core/state.js';
import { events } from '../core/events.js';
import { autosave } from '../core/save.js';
import { camera } from '../core/camera.js';
import { playMusic, stopMusic, sfx, setRain } from '../core/audio.js';
import { highlightBtn, input } from '../core/input.js';
import { lighting, weather } from '../world/lighting.js';
import { fx } from '../world/fx.js';
import { cs } from '../systems/cutscene.js';
import { say, narrate, talk } from '../systems/dialogue.js';
import { startQuest, progress, isActive, isDone, currentStep, completeQuest } from '../systems/quests.js';
import { give, has, take, equip } from '../systems/inventory.js';
import { addClue } from '../systems/investigation.js';
import { addXP, addMoney } from '../systems/progression.js';
import { enemies, clearTokens } from '../systems/combat.js';
import { NPC } from '../entities/npc.js';
import { Thug } from '../entities/enemy.js';
import { Vigia } from '../entities/boss.js';
import { hud } from '../ui/hud.js';
import { toast } from '../ui/toast.js';
import { showGameMenu, showChapterComplete } from '../ui/menus.js';
import { quitToTitle } from '../systems/flow.js';
import { lerp } from '../core/util.js';

const GATE_X = 2520, FE_X = 2300, BAL_Y = 182;
let stage = null, data = null, fight = null, tweens = [], hintFlags = {};
const P = () => game.player;

// ------------------------------------------------------------------ helpers
function tween(o, k, to, dur) {
  cs.hideText();
  return new Promise((res) => { if (cs.skipping) { o[k] = to; res(); return; } tweens.push({ o, k, from: o[k], to, dur, t: 0, res }); });
}
function setStep(s) { data.step = s; }
function objective(title, text) { data.freeTitle = title; data.freeObjective = text; hud.refreshQuest(); }
function hintOnce(k, text, t = 5) { if (hintFlags[k]) return; hintFlags[k] = true; hud.hint(text, t); }

// ------------------------------------------------------------------ world
function buildWorld() {
  for (const x of [70, 330, 600, 900, 1160, 1420, 1680, 1960, 2160, 2440]) stage.addProp('lamp', x, 172);
  stage.addProp('lamp', 2700, 172, { flicker: 0.5 });
  stage.addProp('bin', 210, 176); stage.addProp('bench', 1000, 176); stage.addProp('cart', 1150, 192, { id: 'cart' });
  stage.addProp('fountain', 1300, 200); stage.addProp('bench', 1450, 176, { id: 'bench2' }); stage.addProp('bin', 1520, 176);
  stage.addProp('bench', 1800, 176); stage.addProp('bench', 2380, 176, { id: 'bench3' });
  stage.addProp('sign', 2470, 176); stage.addProp(flag('gateOpen') ? 'gateOpen' : 'gateClosed', GATE_X, 174, { id: 'gate' });
  stage.addProp('dumpster', 2770, 182); stage.addProp('bin', 2830, 177); stage.addProp('crates', 2930, 188, { id: 'crate' }); stage.addProp('crates', 3120, 184);
  stage.minX = 10; stage.blockX = flag('gateOpen') ? Infinity : GATE_X - 22;
  // the service gate
  stage.addSpot({ id: 'gate', x: GATE_X - 18, y: 200, range: 30, label: 'ABRIR', once: false, markerY: 40, cond: () => !flag('gateOpen'), fn: () => openGate() });
}

function townsfolk() {
  stage.add(new NPC('musico', 'musico', 330, 186, { facing: 1, barks: ['♪ ~ ♪', 'Essa é pra quem tá apaixonado!', 'Noite boa pra uma serenata.'], talk: () => talk(async () => {
    await say('musico', 'Ei, você de novo! Ensaiou o discurso?'); await say('gui', 'Umas cem vezes. Ainda tô tremendo.');
    await say('musico', 'Tremer é bom sinal. Quer dizer que importa.');
  }) }));
  stage.add(new NPC('senhora', 'senhora', 590, 196, { facing: -1, barks: ['Bonita noite, não?', 'Cuidado com a chuva, menino.'], talk: () => talk(async () => {
    await say('senhora', 'As rosas que você comprou mais cedo... são pra ela, né?'); await say('gui', 'São. E não só as rosas.');
    await say('senhora', 'Ah, que coisa boa. Vai lá, que moça nenhuma gosta de esperar.');
  }) }));
  stage.add(new NPC('tonho', 'vendedor', 1176, 198, { facing: -1, barks: ['Pipoca quentinha!', 'Psiu! Tá tudo pronto lá em cima.'], talk: () => talk(async () => {
    await say('tonho', 'Gui! Tá tudo do jeito que você pediu. Velas, luzinhas, tudo escondido no mirante.');
    await say('gui', 'Seu Tonho, eu te devo essa.'); await say('tonho', 'Me deve um convite pro casamento. Agora vai, ela chegou faz uns dez minutos.');
    setFlag('tonhoTalked');
  }) }));
  stage.add(new NPC('moca', 'moca', 1440, 190, { facing: 1, barks: ['Bonita noite, não?'], talk: () => talk(async () => {
    await say('moca', 'Bonita noite, não? Parece que a cidade inteira acendeu.'); await say('gui', 'Parece mesmo.');
  }) }));
  stage.add(new NPC('garota', 'garota', 1462, 192, { facing: -1, barks: ['Olha a lua!', 'Hihi.'] }));
  stage.add(new NPC('jovem', 'jovem', 950, 216, { route: [880, 1820], barks: ['Boa noite!', 'Ufa... mais uma volta!'] }));
  stage.add(new NPC('arnaldo', 'idoso', 1700, 194, { facing: -1, barks: ['O parque fecha à meia-noite, viu?'], talk: () => talk(async () => {
    await say('arnaldo', 'Boa noite, rapaz. Sou o Arnaldo, vigio esse parque há trinta anos.');
    await say('arnaldo', 'A moça loira está lá no mirante. Olhando a cidade, quietinha.'); await say('gui', 'Obrigado, Seu Arnaldo.');
  }) }));
}
function removeTownsfolk() { for (const id of ['musico', 'senhora', 'tonho', 'moca', 'garota', 'jovem', 'arnaldo']) { const e = stage.find(id); if (e) e.remove = true; } }

function spawnFe() {
  const fe = new NPC('fe', 'fe', FE_X + 16, BAL_Y, { idle: 'back', facing: 1 }); fe.idle = 'back'; stage.add(fe); cs.actors.set('fe', fe); return fe;
}
function proposalProps(on) {
  stage.stringLights = on;
  if (on) { if (!stage.prop('candles')) stage.addProp('candles', FE_X + 2, 178, { id: 'candles', noLight: true }); }
  else { stage.removeProp(stage.prop('candles')); }
}
function warmLight(on) {
  const ex = lighting.extra.filter((L) => !L.warm); lighting.extra.length = 0; lighting.extra.push(...ex);
  if (on) { lighting.extra.push({ warm: true, x: FE_X + 4, y: 168, r: 90, col: '#ffb070', a: 0.9, glow: 0.5, keep: true, prio: 4 }); lighting.extra.push({ warm: true, x: FE_X - 60, y: 140, r: 60, col: '#ff9cc8', a: 0.5, prio: 3 }); lighting.extra.push({ warm: true, x: FE_X + 80, y: 140, r: 60, col: '#ffd27a', a: 0.5, prio: 3 }); }
}

// ------------------------------------------------------------------ start / restore
export const chapter1 = {
  start(st, d) {
    stage = st; data = d; fight = null; tweens = []; hintFlags = {};
    buildWorld();
    const s = d.step, loc = d.location;
    const place = (x, y = 205) => { const p = P(); if (loc.x == null || s === 'intro' || s === 'fight1') { p.x = x; p.y = y; } };
    lighting.set(0.62, '#070614', true); weather.set(0.45, 0.4); setRain(0.45);
    if (s === 'intro' || s === 'explore') {
      townsfolk(); spawnFe(); place(60, 206);
      if (s === 'intro') { introCutscene(); return; }
      if (!isActive('encontro')) startQuest('encontro');
      armMeetingTrigger(); playMusic('explore', 2);
      return;
    }
    // after the kidnapping: darker, emptier
    lighting.set(0.72, '#06040e', true); weather.set(0.75, 0.6); setRain(0.75);
    stage.addProp('roses', FE_X, 186, { id: 'roses' });
    if (s === 'fight1') { place(2240, 200); startFight1(); return; }
    if (s === 'pista') { place(2240, 204); setupPista(); playMusic('investigate', 2); return; }
    if (s === 'alley') { place(2600, 206); setupAlley(); return; }
    if (s === 'done') { place(3000, 206); setupDone(); return; }
  },
  update(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i]; t.t += cs.skipping ? 99 : dt; const k = Math.min(1, t.t / t.dur); t.o[t.k] = lerp(t.from, t.to, k);
      if (k >= 1) { tweens.splice(i, 1); t.res(); }
    }
    if (vanLight.on && stage) { const v = stage.prop('van'); if (v) { vanLight.L.x = v.x + (v.v ? -50 : 50); vanLight.L.y = v.y - 12; } }
    if (fight) updateFight(dt);
    // safety net: the story can never wait on something that isn't there
    if (data.step === 'pista' && flag('symbolSeen') && !stage.find('arnaldo') && game.state.playerControl && !cs.active) spawnArnaldo(true);
  },
};

// ------------------------------------------------------------------ 1. intro
function introCutscene() {
  cs.play(async (c) => {
    const p = P(); p.x = -20; p.y = 206; p.cine = true;
    document.getElementById('fade').classList.add('on');
    c.camNow(2240); playMusic('explore', 3);
    await c.wait(0.6); await c.fade(false, 1.6);
    await c.chapterCard(1, 'A NOITE DO PEDIDO', 'Vila Aurora · 23h40');
    await c.wait(0.4);
    await c.fade(true, 0.8); c.camNow(200); await c.fade(false, 0.8);
    await c.move('gui', { x: 120, y: 206 }, 46);
    c.face('gui', 1); await c.wait(0.4);
    await say('gui', 'Três anos. Três anos e eu ainda fico nervoso pra encontrar ela.');
    await say('gui', 'A caixinha tá no bolso. As rosas, com o Seu Tonho. As luzes, prontas no mirante.');
    await say('gui', 'Hoje eu faço a pergunta.');
    await c.wait(0.3);
  }).then(() => {
    setStep('explore'); startQuest('encontro'); armMeetingTrigger();
    hud.hint('Arraste o <b>joystick</b> para andar. Arraste até a borda para <b>correr</b>.', 6);
    autosave('chapter', true);
  });
}

// ------------------------------------------------------------------ 2. explore → meeting
function armMeetingTrigger() {
  stage.trigger({ x0: 2130, x1: 9999, cond: () => data.step === 'explore', fn: () => meetingCutscene() });
  // first NPC nearby → explain the contextual button
  stage.trigger({ x0: 250, x1: 9999, cond: () => data.step === 'explore', fn: () => hintOnce('talk', 'Perto de alguém? Toque em <b>CONVERSAR</b>.', 4) });
}
function meetingCutscene() {
  const fe = cs.get('fe');
  cs.play(async (c) => {
    c.cam(FE_X - 10, 2);
    await c.move('gui', { x: FE_X - 44, y: 196 }, 52); c.face('gui', 1);
    await c.wait(0.4); fe.idle = 'side'; fe.facing = -1; await c.wait(0.3);
    progress('encontro', 'mirante');
    await say('fe', 'Gui! Achei que você tinha se perdido.', 'happy');
    await say('gui', 'Me perdi, sim. Fiquei te olhando lá de baixo.');
    await say('fe', 'Bobo...'); fx.hearts(fe.x, fe.y - 56, 3);
    await say('fe', 'Que lugar lindo. Faz tempo que a gente não para assim, né?');
    await say('gui', 'Por isso eu te chamei aqui. Vem comigo.');
    await Promise.all([c.move('gui', { x: FE_X - 14, y: BAL_Y + 4 }, 40), c.move('fe', { x: FE_X + 14, y: BAL_Y + 2 }, 36)]);
    c.face('gui', 1); fe.facing = -1; fe.idle = 'side';
    // ---- proposal
    stopMusic(1.2); await c.wait(1.0);
    c.sfx('memory'); proposalProps(true); warmLight(true); lighting.set(0.42, '#1a0a16'); tween(stage, 'warmth', 1, 2.5); c.cam(FE_X, 1.4);
    await c.wait(0.8);
    if (flag('tonhoTalked')) await narrate('Lá de baixo, Seu Tonho acende as luzes, como combinado.'); playMusic('romance', 2); fx.petals(FE_X, 120, 18);
    await say('fe', 'Gui... o que é isso?', 'love');
    await say('gui', 'Fê, desde o primeiro dia... toda noite ruim ficou mais leve com você.');
    await say('gui', 'Eu não sei o que o futuro guarda.');
    c.pose('gui', 'kneel'); c.sfx('click'); await c.wait(0.8); fx.hearts(FE_X, 140, 6);
    await say('gui', 'Mas eu sei com quem eu quero descobrir.');
    await say('gui', 'Fê... quer casar comigo?');
    await c.wait(0.6);
    await say('fe', 'Gui... eu...', 'love');
    // ---- silence, then the interruption
    stopMusic(0.15); await c.wait(1.4);
    c.sfx('alert'); c.shake(1, 0.2); await c.wait(0.4);
    await kidnapping(c);
  }, { skippable: true }).then(() => { setStep('fight1'); autosave('cutscene', true); startFight1(); });
}

const vanLight = { on: false, L: { x: 0, y: 0, r: 70, col: '#fff4d0', a: 0.9, glow: 0.6, keep: true, prio: 6 } };
async function kidnapping(c) {
  const fe = cs.get('fe');
  // headlights sweep in from the park path, the van brakes behind them
  const van = stage.addProp('van', 1700, 214, { id: 'van', v: 0 }); vanLight.on = true; lighting.extra.push(vanLight.L);
  c.cam(2160, 2.2); c.sfx('boom');
  await tween(van, 'x', 2150, 1.4); c.shake(2, 0.3); fx.dust(2150, 214, 10);
  c.pose('gui', null); c.face('gui', -1); fe.facing = -1;
  warmLight(false); stage.stringLights = false; lighting.set(0.7, '#05030c'); weather.set(0.85, 0.6); tween(stage, 'warmth', 0, 0.3); setRain(0.85); c.music('silence', 0.1);
  // the gang climbs out
  const mk = (id, sp, x, y) => { const t = new Thug(sp, x, y, { puppet: true, id }); t.facing = 1; cs.add(t); return t; };
  const g1 = mk('g1', 'thug_a', 2160, 210), g2 = mk('g2', 'thug_b', 2150, 222);
  const t1 = mk('t1', 'thug_c', 2140, 212), t2 = mk('t2', 'thug_a', 2140, 224), t3 = mk('t3', 'thug_b', 2135, 200), t4 = mk('t4', 'thug_c', 2130, 218);
  const vig = new Vigia(2150, 206); vig.puppet = true; vig.id = 'vigiaC'; vig.facing = 1; cs.add(vig);
  c.cam(FE_X - 40, 2);
  await Promise.all([c.move(t1, { x: FE_X - 90, y: 194 }, 80), c.move(t2, { x: FE_X - 80, y: 218 }, 80), c.move(t3, { x: FE_X + 70, y: 190 }, 95), c.move(t4, { x: FE_X + 64, y: 214 }, 95), c.move(vig, { x: FE_X - 50, y: 202 }, 60)]);
  t3.facing = t4.facing = -1;
  await say('capanga', 'Olha só... que momento bonito.');
  await say('gui', 'Quem são vocês?!', 'serio');
  await say('vigia', 'Ninguém que você vá lembrar.');
  await say('vigia', 'Peguem a garota.');
  // Gui tries to stop them
  await c.move('gui', { x: FE_X - 30, y: 200 }, 90);
  c.sfx('swingHeavy'); vig.pose = 'impact'; await c.wait(0.12); c.flash('#fff', 0.7); c.sfx('hitHeavy'); c.shake(4, 0.35);
  game.player.flash = 1; c.pose('gui', 'down'); await c.wait(0.5); vig.pose = null;
  await say('fe', 'GUI!!!');
  await Promise.all([c.move(g1, { x: fe.x - 10, y: fe.y + 4 }, 110), c.move(g2, { x: fe.x + 10, y: fe.y + 6 }, 110)]);
  c.shake(1, 0.2); await c.wait(0.3);
  await Promise.all([c.move(fe, { x: 2165, y: 214 }, 70), c.move(g1, { x: 2150, y: 214 }, 70), c.move(g2, { x: 2180, y: 214 }, 70)]);
  cs.despawn('fe'); cs.despawn('g1'); cs.despawn('g2'); c.sfx('door');
  await c.move(vig, { x: FE_X - 70, y: 200 }, 50); vig.facing = 1;
  await say('vigia', 'Cuidem dele. Sem testemunhas.');
  await c.move(vig, { x: 2160, y: 214 }, 70); cs.despawn('vigiaC'); c.sfx('door');
  c.sfx('boom'); await tween(van, 'x', 1650, 1.3); stage.removeProp(van); vanLight.on = false; lighting.extra.splice(lighting.extra.indexOf(vanLight.L), 1);
  stage.removeProp(stage.prop('candles')); stage.addProp('roses', FE_X, 186, { id: 'roses' });
  removeTownsfolk();
  c.cam(FE_X - 30, 3); await c.wait(0.6);
  c.pose('gui', 'kneel'); await c.wait(0.5); c.pose('gui', null);
  await say('gui', 'FÊ!!!', 'serio');
  c.music('combat', 0.3); c.shake(2, 0.3);
  // the four thugs that stayed close in
  for (const t of [t1, t2, t3, t4]) { t.puppet = false; t.remove = true; cs.actors.delete(t.id); }
}

// ------------------------------------------------------------------ fights
function startFight(def) {
  const make = () => {
    for (const e of enemies()) e.remove = true; clearTokens();
    def.list = def.spawns.map((s, i) => { const e = s.boss ? new Vigia(s.x, s.y) : new Thug(s.sprite, s.x, s.y, { hp: s.hp, aggro: !s.wait, id: def.id + i }); e.wait = s.wait || 0; e.aggro = !s.wait; e.facing = s.x > P().x ? -1 : 1; stage.add(e); return e; });
    fight = def; def.t = 0; stage.arena = def.arena; game.state.setBase(def.boss ? S.BOSS : S.COMBAT); playMusic(def.music || 'combat', 0.4);
    if (def.boss) hud.setBoss(def.list[0]);
  };
  game.checkpoint = { retry: () => { const [x, y] = def.retry; P().revive(x, y); camera.snap(x); fx.clear(); make(); def.onRetry?.(); } };
  make();
}
function updateFight(dt) {
  const f = fight; f.t += dt;
  const awake = f.list.filter((e) => !e.dead && e.aggro).length;
  for (const e of f.list) if (!e.aggro && !e.dead && (f.t > e.wait || awake < (f.minAwake || 2))) { e.aggro = true; }
  if (f.onTick) f.onTick(f, dt);
  if (f.list.every((e) => e.dead) && !f.ending) {
    f.ending = true;
    setTimeout(() => { if (fight !== f) return; fight = null; stage.arena = null; game.checkpoint = null; game.state.setBase(S.EXPLORATION); f.onDone(); }, f.boss ? 1400 : 900);
  }
}
events.on('enemy-killed', ({ e }) => {
  if (!fight || !fight.list.includes(e)) return;
  if (fight.id === 'f1') progress('sobreviver', 'capangas');
});
events.on('player-hurt', () => { if (fight?.id === 'f1') hintOnce('dodge2', 'Quando aparecer <b style="color:#ff4a5a">!</b> sobre um inimigo, toque em <b>ESQUIVA</b>.', 5); });
events.on('boss-phase', ({ e }) => { hud.bossPhase(2); e.say?.('Agora chega!'); });

function startFight1() {
  removeTownsfolk(); stage.removeProp(stage.prop('van'));
  if (!isActive('sobreviver') && !isDone('sobreviver')) startQuest('sobreviver');
  const tut = { ...hintFlags };
  startFight({
    id: 'f1', arena: [2000, 2470], retry: [2240, 200], minAwake: 2,
    spawns: [{ sprite: 'thug_c', x: FE_X - 90, y: 194, hp: 34 }, { sprite: 'thug_a', x: FE_X + 70, y: 212, hp: 34 }, { sprite: 'thug_a', x: FE_X - 80, y: 218, hp: 38, wait: 6 }, { sprite: 'thug_b', x: FE_X + 64, y: 192, hp: 38, wait: 10 }],
    onRetry: () => { const s = currentStep('sobreviver'); if (s) data.quests.sobreviver.count.capangas = 0; hud.refreshQuest(); },
    onTick: (f) => {
      if (f.t > 0.4) { hintOnce('atk', 'Toque em <b>ATAQUE</b> várias vezes para um combo de 3 golpes.', 5); highlightBtn('attack', f.t < 5); }
      if (f.t > 9) { hintOnce('dodge', 'Use <b>ESQUIVA</b> para escapar dos golpes. Você fica invulnerável durante a esquiva.', 5); highlightBtn('dodge', f.t < 14); }
      if (f.t > 16 || f.list.filter((e) => e.dead).length >= 2) { if (!hintFlags.skill) setTimeout(() => highlightBtn('skill', false), 5000); hintOnce('skill', '<b>HABILIDADE</b>: uma investida que atravessa os inimigos. Gasta 35 de <b>ENERGIA</b>.', 6); highlightBtn('skill', !!hintFlags.skill && f.t < 22); }
    },
    onDone: () => afterFight1(),
  });
  void tut;
}
function afterFight1() {
  for (const k of ['attack', 'dodge', 'skill']) highlightBtn(k, false);
  if (isActive('sobreviver')) completeQuest('sobreviver');
  hintOnce('xp', 'Inimigos, missões e pistas dão <b>XP</b>. Subir de nível aumenta HP, dano e Power.', 6);
  cs.play(async (c) => {
    c.music('sad', 1.5); await c.wait(1.2);
    await say('gui', 'Fê...', 'serio');
    await say('gui', 'Eles foram pelo caminho do parque. Uma van, sem placa.');
    await say('gui', 'Calma. Pensa. Tem que ter alguma coisa aqui.', 'serio');
  }).then(() => { setStep('pista'); startQuest('pista'); setupPista(); playMusic('investigate', 2); autosave('quest', true); });
}

// ------------------------------------------------------------------ 3. UMA PRIMEIRA PISTA
function setupPista() {
  const look = (id, x, y, lines, key) => stage.addSpot({ id, x, y, label: 'INVESTIGAR', marker: true, cond: () => !flag(key), fn: () => {
    talk(async () => { for (const l of lines) await say('gui', l); }).then(() => { setFlag(key); progress('pista', 'local'); addXP(10, 'clue'); fx.text(x, y - 40, '+10 XP', '#c8a8ff'); checkPhoto(); });
  } });
  look('rosas', FE_X, 188, ['As rosas que eu trouxe... pisoteadas.', 'Ela deixou cair quando puxaram ela.'], 'rosas');
  look('pneus', 2150, 216, ['Marca de pneu. Saíram cantando pelo caminho do parque.', 'Não dá pra seguir uma van a pé...'], 'pneus');
  checkPhoto();
  if (flag('photoTaken')) stage.removeProp(stage.prop('photo'));
  if (flag('photoTaken') && !flag('symbolSeen')) objectiveHintSymbol();
  if (flag('symbolSeen')) spawnArnaldo(!flag('arnaldoArrived'));
  if (flag('arnaldoTalked')) { const a = stage.find('arnaldo'); if (a) a.x = 2020; }
  armGateTrigger();
  hud.hint('Procure pistas: toque em <b>INVESTIGAR</b> perto dos pontos marcados.', 5);
}
function checkPhoto() {
  if (!(flag('rosas') && flag('pneus')) || flag('photoTaken')) return;
  if (!stage.prop('photo')) stage.addProp('photo', 2392, 198, { id: 'photo' });
  stage.addSpot({ id: 'photo', x: 2392, y: 198, label: 'PEGAR', marker: true, col: '#ffffff', markerY: 10, cond: () => !flag('photoTaken'), fn: () => photoCutscene() });
}
function photoCutscene() {
  cs.play(async (c) => {
    c.cam(2380, 3); c.pose('gui', 'kneel'); c.sfx('pickup'); await c.wait(0.6);
    stage.removeProp(stage.prop('photo'));
    await say('gui', 'Uma foto... da Fê?', 'serio');
    await say('gui', 'Ela saindo do trabalho. Isso foi semana passada.');
    c.pose('gui', null); await c.wait(0.3);
    await say('gui', 'Isso não caiu do bolso de ninguém. Tava aqui, bem no meio. Seca, debaixo dessa chuva.', 'serio');
    await say('gui', 'Deixaram de propósito. Querem que eu veja.', 'serio');
  }, { letterbox: true }).then(() => {
    setFlag('photoTaken'); give('fotografia', 1, true); setFlag('investigation'); progress('pista', 'foto'); addClue('foto');
    hud.banner('NOVA PISTA', 'PISTA #01 · FOTOGRAFIA', 'SISTEMA DE INVESTIGAÇÃO DESBLOQUEADO', 'clue');
    autosave('clue', true);
    setTimeout(() => { if (game.state.playerControl && !flag('symbolSeen')) showGameMenu('clues', { clue: 'foto' }); }, 2200);
    objectiveHintSymbol();
  });
}
function objectiveHintSymbol() {
  const off = events.on('menu-closed', () => {
    if (!flag('symbolSeen')) { hud.hint('Abra o menu <b>(bolsa)</b> › <b>INVESTIGAÇÃO</b> e vire a foto.', 5); return; }
    off(); setTimeout(() => { hud.hint('Uma lua crescente cortada... Alguém por aqui pode reconhecer esse símbolo.', 5); spawnArnaldo(true); }, 400);
  });
}
function spawnArnaldo(arrive) {
  if (stage.find('arnaldo') || cs.active) return;
  const light = { x: 0, y: 0, r: 46, col: '#fff0c0', a: 0.75, prio: 3 };
  const a = new NPC('arnaldo', 'idoso', arrive ? 1930 : 2040, 204, { facing: 1, light, talk: () => arnaldoTalk() });
  stage.add(a);
  if (arrive) {
    setFlag('arnaldoArrived');
    cs.play(async (c) => {
      c.cam(2080, 2.5);
      a.say('Ei! Rapaz!'); await c.wait(0.4); await a.moveTo(2040, 204, 40); a.facing = 1;
      await say('arnaldo', 'Ouvi a gritaria lá da guarita. Você tá bem? Tá sangrando, menino.');
      await say('gui', 'Levaram ela, Seu Arnaldo. Levaram a Fê.', 'serio');
      await say('arnaldo', 'Meu Deus... Vem cá, me conta o que você viu.');
    }).then(() => hud.hint('Converse com <b>Seu Arnaldo</b>.', 4));
  }
}
function arnaldoTalk() {
  talk(async () => {
    if (isActive('pista') && currentStep('pista')?.id === 'npc') {
      await say('gui', 'Deixaram essa foto. Tem esse desenho atrás. Você já viu isso?');
      await say('arnaldo', 'Deixa eu ver... essa lua cortada...', '');
      await say('arnaldo', 'Já vi, sim. Pichada no beco atrás do mirante, perto do Galpão 9.');
      await say('arnaldo', 'Lugar de gente ruim. Depois das dez eu não passo nem perto.');
      await say('gui', 'Como eu chego lá?', 'serio');
      await say('arnaldo', 'Pelo portão de serviço, no fim do mirante. Toma a chave.');
      give('chave'); setFlag('arnaldoTalked'); progress('pista', 'npc');
      await say('arnaldo', 'Vou chamar a polícia. Mas, menino... toma cuidado.');
    } else if (flag('arnaldoTalked')) {
      await say('arnaldo', 'O portão de serviço fica no fim do mirante. A polícia tá a caminho... mas demora.');
    } else {
      await say('arnaldo', 'Procura direito, rapaz. Gente assim sempre deixa rastro.');
    }
  });
}
function openGate() {
  if (!has('chave')) { talk(async () => { await say('gui', 'Trancado. Preciso de uma chave.'); }); return; }
  take('chave'); setFlag('gateOpen'); sfx('door'); camera.shake(1, 0.2);
  const g = stage.prop('gate'); stage.removeProp(g); stage.addProp('gateOpen', GATE_X, 174, { id: 'gate' }); stage.blockX = Infinity; stage.removeSpot('gate');
  toast('Portão de serviço aberto');
}
function armGateTrigger() {
  stage.trigger({ x0: 2580, x1: 9999, cond: () => flag('gateOpen'), fn: () => {
    if (isActive('pista')) progress('pista', 'proximo');
    enterAlley();
  } });
}

// ------------------------------------------------------------------ 4. the alley
function enterAlley() {
  setStep('alley'); setFlag('alleyEntered');
  if (!isActive('vigia') && !isDone('vigia')) startQuest('vigia');
  hud.banner('NOVA ÁREA', 'BECO DO GALPÃO 9', '', 'area');
  setupAlley(true);
  setTimeout(() => autosave('area', true), 400);
}
function setupAlley(fresh) {
  playMusic('investigate', 2); lighting.set(0.76, '#05030c'); weather.set(0.6, 0.7);
  if (!flag('crateOpened')) stage.addSpot({ id: 'crate', x: 2930, y: 196, label: 'ABRIR', marker: true, markerY: 30, cond: () => !flag('crateOpened'), fn: () => {
    setFlag('crateOpened'); sfx('break'); fx.dust(2930, 190, 6); give('luvas'); equip('luvas');
    hud.banner('ARMA EQUIPADA', 'LUVAS DE COURO', 'DANO +4 · POWER +5', 'item');
  } });
  if (!flag('bandAlley')) stage.addSpot({ id: 'band', x: 2795, y: 214, label: 'PEGAR', marker: true, col: '#ffffff', markerY: 10, cond: () => !flag('bandAlley'), fn: () => { setFlag('bandAlley'); give('bandagem'); } });
  if (!flag('alleyFight')) stage.trigger({ x0: 2680, x1: 9999, fn: () => alleyFight() });
  else if (isActive('vigia')) progress('vigia', 'beco');
  if (!flag('bossDone')) stage.trigger({ x0: 3040, x1: 9999, cond: () => flag('alleyFight'), fn: () => bossIntro() });
  else if (!flag('bilheteTaken')) dropBilhete(3150);
  if (!fresh && !flag('alleyFight')) hud.hint('Siga pelo beco até o Galpão 9.', 4);
}
function alleyFight() {
  cs.play(async (c) => {
    const a = new Thug('thug_b', 2870, 182, { puppet: true, id: 'a1' }); a.facing = -1; cs.add(a); c.sfx('door');
    c.cam(2790, 2.5); await a.moveTo(2850, 196, 60);
    await say('capanga2', 'Ih, olha aí. O namoradinho veio buscar ela.');
    await say('gui', 'Saiam da frente.', 'serio');
    a.remove = true;
  }).then(() => startFight({
    id: 'f2', arena: [2580, 2990], retry: [2640, 206], minAwake: 2,
    spawns: [{ sprite: 'thug_b', x: 2850, y: 196 }, { sprite: 'thug_a', x: 2960, y: 212 }, { sprite: 'thug_c', x: 2600, y: 222, wait: 5 }],
    onDone: () => { setFlag('alleyFight'); progress('vigia', 'beco'); playMusic('investigate', 2); autosave('fight', true); hud.hint('Siga até o <b>Galpão 9</b>.', 4); },
  }));
}
function bossIntro(skipScene = false) {
  const go = () => startFight({
    id: 'boss', boss: true, music: 'boss', arena: [2960, 3320], retry: [3010, 206],
    spawns: [{ boss: true, x: 3200, y: 204 }],
    onRetry: () => hud.setBoss(fight.list[0]),
    onDone: () => afterBoss(),
  });
  if (skipScene) { go(); return; }
  cs.play(async (c) => {
    const v = new Vigia(3220, 200); v.puppet = true; v.id = 'vigiaB'; v.facing = -1; cs.add(v);
    c.cam(3150, 2.2); await c.move('gui', { x: 3060, y: 204 }, 60); c.face('gui', 1);
    progress('vigia', 'galpao');
    await say('vigia', 'Teimoso. Devia ter ficado no chão.');
    await say('gui', 'Cadê ela?!', 'serio');
    await say('vigia', 'Longe daqui. E você... fica.');
    await c.bossCard('VIGIA', 'Braço direito do Véu Negro');
    cs.despawn('vigiaB');
  }).then(go);
}
function afterBoss() {
  hud.setBoss(null); stopMusic(1.5); setFlag('bossDone');
  const v = enemies()[0]; const x = (v && v.x) || 3150;
  cs.play(async (c) => {
    c.cam(x, 2); await c.wait(1);
    const d = new NPC('vigiaDown', 'vigia', x, 206, { solid: false }); d.rot = Math.PI / 2; d.pose = 'block'; d.idle = 'block'; d.h = 20; cs.add(d);
    for (const e of game.stage.entities) if (e.boss) e.remove = true;
    await say('vigia', 'Heh... tarde demais, garoto...');
    await say('vigia', 'Ela já... tá com o Chefe.');
    d.remove = true;
  }).then(() => { addXP(120, 'boss'); fx.text(P().x, P().y - 64, '+120 XP', '#c8a8ff'); dropBilhete(x); autosave('boss', true); });
}
function dropBilhete(x) {
  stage.addSpot({ id: 'bilhete', x, y: 208, label: 'PEGAR', marker: true, col: '#ffffff', markerY: 10, cond: () => !flag('bilheteTaken'), fn: () => finale() });
}

// ------------------------------------------------------------------ 5. finale
function finale() {
  setFlag('bilheteTaken'); give('bilhete', 1, true); addClue('bilhete'); progress('vigia', 'derrotar');
  hud.banner('NOVA PISTA', 'PISTA #02 · BILHETE DO VIGIA', '', 'clue');
  cs.play(async (c) => {
    c.pose('gui', 'kneel'); await c.wait(0.8); c.pose('gui', null);
    await say('gui', '"Píer 7 — 03:00. A garota vai direto para o Chefe."', 'serio');
    await say('gui', 'O porto...');
    // somewhere else
    await c.fade(true, 1.2); stopMusic(0.5);
    const p = P(); const keep = { x: p.x, y: p.y }; p.alpha = 0;
    lighting.set(0.97, '#010003', true); lighting.blackout = true; weather.set(0.15, 0.2); setRain(0.15);
    const fe = new NPC('feShadow', 'fe', 3292, 214, { idle: 'front', solid: false }); fe.tintA = 0; cs.add(fe);
    const bulb = { x: 3292, y: 150, r: 38, col: '#ffcf90', a: 0.85, keep: true, prio: 9 }; lighting.extra.push(bulb);
    c.camNow(3260); await c.wait(0.6);
    await c.fade(false, 1.6); c.sfx('heartbeat');
    await c.title('ENQUANTO ISSO', 'PÍER 7', '02:14', 2.2);
    for (let i = 0; i < 40 && !cs.skipping; i++) { bulb.x = 3292 + Math.sin(i / 6) * 10; await c.wait(0.05); }
    await narrate('Uma voz fraca, quase um sussurro: — ...Gui...');
    await c.fade(true, 1.2);
    lighting.extra.splice(lighting.extra.indexOf(bulb), 1); fe.remove = true; lighting.blackout = false; p.alpha = 1; p.x = keep.x; p.y = keep.y;
    lighting.set(0.76, '#05030c', true); weather.set(0.6, 0.7); setRain(0.6);
    c.camNow(p.x); await c.fade(false, 1.0);
    c.music('sad', 1);
    await say('gui', 'Aguenta firme, Fê.', 'serio');
    await say('gui', 'Eu tô indo te buscar.', 'serio');
    await c.wait(0.6); await c.fade(true, 1.2);
  }, { skippable: true }).then(async () => {
    // chapter rewards, then the end screen
    data.step = 'done'; data.completed = true; addXP(250, 'chapter'); addMoney(100);
    autosave('chapter', true);
    await showChapterComplete({ xp: 250, money: 100 });
    document.getElementById('fade').classList.remove('on');
    quitToTitle(true);
  });
}
function setupDone() {
  lighting.set(0.76, '#05030c'); playMusic('sad', 2);
  objective('A NOITE DO PEDIDO', 'Capítulo 2 em breve. Obrigado por jogar!');
}
