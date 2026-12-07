// CAPÍTULO 1 — A NOITE DO PEDIDO. World layout, NPCs, interactions, cutscenes and battle events.
// Fights are story events: enemies walk up to Gui, then the turn-based BattleScreen opens
// (src/battle). There is no way to start a fight from the map.
// The save stores `step` + flags; start() rebuilds the world for that point, so a load never
// lands in a broken state and the story order can't be skipped.
import { game, flag, setFlag } from '../core/game.js';
import { S } from '../core/state.js';
import { events } from '../core/events.js';
import { autosave } from '../core/save.js';
import { camera } from '../core/camera.js';
import { playMusic, stopMusic, sfx, setRain } from '../core/audio.js';
import { lighting, weather } from '../world/lighting.js';
import { fx } from '../world/fx.js';
import { cs } from '../systems/cutscene.js';
import { say, narrate, talk } from '../systems/dialogue.js';
import { startQuest, progress, isActive, isDone, currentStep, completeQuest } from '../systems/quests.js';
import { give, has, take, equip } from '../systems/inventory.js';
import { addClue } from '../systems/investigation.js';
import { addXP, addMoney } from '../systems/progression.js';
import { NPC } from '../entities/npc.js';
import { battle } from '../battle/battle.js';
import { hud } from '../ui/hud.js';
import { toast } from '../ui/toast.js';
import { showGameMenu, showChapterComplete } from '../ui/menus.js';
import { quitToTitle } from '../systems/flow.js';
import { lerp, clamp } from '../core/util.js';

const GATE_X = 2520, FE_X = 2300, BAL_Y = 182;
let stage = null, data = null, tweens = [], hintFlags = {};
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
    if (!flag('tonhoTalked')) { await say('tonho', 'Ah, leva uma pipoca. Por conta da casa!'); give('pipoca'); }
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
    stage = st; data = d; tweens = []; hintFlags = {};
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
    await Promise.all([c.move('gui', { x: FE_X - 16, y: BAL_Y + 4 }, 40), c.move('fe', { x: FE_X + 16, y: BAL_Y + 2 }, 36)]);
    c.face('gui', 1); fe.facing = -1; fe.idle = 'side';
    // ---- proposal
    stopMusic(1.2); await c.wait(1.0);
    c.sfx('memory'); proposalProps(true); warmLight(true); lighting.set(0.42, '#1a0a16'); tween(stage, 'warmth', 1, 2.5); c.cam(FE_X, 1.4);
    await c.wait(0.8);
    if (flag('tonhoTalked')) await narrate('Lá de baixo, Seu Tonho acende as luzes, como combinado.'); playMusic('romance', 2); fx.petals(FE_X, 120, 18);
    await say('fe', 'Gui... o que é isso?', 'love');
    await say('gui', 'Fê, desde o primeiro dia... toda noite ruim ficou mais leve com você.');
    c.pose('gui', 'propose:0'); c.sfx('click'); await c.wait(0.6); // the ring box comes out of the pocket
    await say('gui', 'Eu não sei o que o futuro guarda.');
    c.pose('gui', 'propose:1'); c.pose(fe, 'react:1'); c.sfx('step'); await c.wait(0.9); // kneels — she freezes
    c.pose('gui', 'propose:2'); await c.wait(0.5);
    c.pose('gui', 'propose:3'); c.sfx('pickup'); c.pose(fe, 'react:2'); fx.hearts(FE_X, 140, 6);
    await say('gui', 'Mas eu sei com quem eu quero descobrir.');
    await say('gui', 'Fê... quer casar comigo?');
    c.pose('gui', 'propose:4'); c.pose(fe, 'react:3'); await c.wait(0.7);
    c.pose(fe, 'react:4'); fx.hearts(fe.x, fe.y - 56, 4); await c.wait(0.5);
    await say('fe', 'Gui... eu...', 'love');
    // ---- silence, then the interruption
    stopMusic(0.15); await c.wait(1.4);
    c.sfx('alert'); c.shake(1, 0.2); c.pose(fe, 'react:1'); await c.wait(0.4);
    await kidnapping(c);
  }, { skippable: true }).then(() => { setStep('fight1'); autosave('cutscene', true); startFight1(); });
}

const vanLight = { on: false, L: { x: 0, y: 0, r: 70, col: '#fff4d0', a: 0.9, glow: 0.6, keep: true, prio: 6 } };
const thug = (id, x, y, facing = 1) => { const t = new NPC(id, 'thug', x, y, { facing, enemy: true, idle: 'front' }); stage.add(t); cs.actors.set(id, t); return t; };
async function kidnapping(c) {
  const fe = cs.get('fe');
  // headlights sweep in from the park path, the van brakes behind them
  const van = stage.addProp('van', 1700, 214, { id: 'van', v: 0 }); vanLight.on = true; lighting.extra.push(vanLight.L);
  c.cam(2160, 2.2); c.sfx('boom');
  await tween(van, 'x', 2150, 1.4); c.shake(2, 0.3); fx.dust(2150, 214, 10);
  c.pose('gui', null); c.face('gui', -1); fe.facing = -1;
  warmLight(false); stage.stringLights = false; lighting.set(0.7, '#05030c'); weather.set(0.85, 0.6); tween(stage, 'warmth', 0, 0.3); setRain(0.85); c.music('silence', 0.1);
  // the gang climbs out (masked, all in black)
  const g1 = thug('g1', 2160, 210), g2 = thug('g2', 2150, 222);
  const t1 = thug('t1', 2140, 212), t2 = thug('t2', 2140, 224), t3 = thug('t3', 2135, 200), t4 = thug('t4', 2130, 218);
  const vig = new NPC('vigiaC', 'vigia', 2150, 206, { idle: 'guard', facing: 1 }); cs.add(vig);
  c.cam(FE_X - 40, 2);
  await Promise.all([c.move(t1, { x: FE_X - 90, y: 194 }, 80), c.move(t2, { x: FE_X - 80, y: 218 }, 80), c.move(t3, { x: FE_X + 70, y: 190 }, 95), c.move(t4, { x: FE_X + 64, y: 214 }, 95), c.move(vig, { x: FE_X - 50, y: 202 }, 60)]);
  t3.facing = t4.facing = -1; c.pose(fe, null);
  await say('capanga', 'Olha só... que momento bonito.');
  c.pose('gui', 'scared'); await say('gui', 'Quem são vocês?!', 'angry');
  await say('vigia', 'Ninguém que você vá lembrar.');
  await say('vigia', 'Peguem a garota.');
  // Gui tries to stop them
  c.pose('gui', null); await c.move('gui', { x: FE_X - 30, y: 200 }, 90);
  c.sfx('swingHeavy'); vig.pose = 'punch:1'; await c.wait(0.12); c.flash('#fff', 0.7); c.sfx('hitHeavy'); c.shake(4, 0.35);
  game.player.flash = 1; c.pose('gui', 'down'); await c.wait(0.5); vig.pose = null;
  await say('fe', 'GUI!!!');
  await Promise.all([c.move(g1, { x: fe.x - 12, y: fe.y + 4 }, 110), c.move(g2, { x: fe.x + 12, y: fe.y + 6 }, 110)]);
  // the capture, from the sheet: grabbed by both arms → lifted → carried off
  const gx = fe.x, gy = fe.y + 5;
  cs.despawn('fe'); cs.despawn('g1'); cs.despawn('g2');
  const grab = new NPC('grab', 'captura', gx, gy, { idle: 'grab:0', facing: -1, carry: true, solid: false }); cs.add(grab);
  c.shake(1, 0.2); await c.wait(0.7);
  grab.idle = 'grab:1'; c.sfx('hit'); c.shake(1.5, 0.25); await c.wait(0.7);
  grab.idle = 'grab:2'; await c.wait(0.3);
  await c.move(grab, { x: 2165, y: 214 }, 62);
  cs.despawn('grab'); c.sfx('door');
  await c.move(vig, { x: FE_X - 70, y: 200 }, 50); vig.facing = 1;
  await say('vigia', 'Cuidem dele. Sem testemunhas.');
  await Promise.all([c.move(vig, { x: 2160, y: 214 }, 70), c.move(t3, { x: 2170, y: 212 }, 90), c.move(t4, { x: 2160, y: 220 }, 90)]);
  cs.despawn('vigiaC'); cs.despawn('t3'); cs.despawn('t4'); c.sfx('door');
  c.sfx('boom'); await tween(van, 'x', 1650, 1.3); stage.removeProp(van); vanLight.on = false; lighting.extra.splice(lighting.extra.indexOf(vanLight.L), 1);
  stage.removeProp(stage.prop('candles')); stage.addProp('roses', FE_X, 186, { id: 'roses' });
  removeTownsfolk();
  c.cam(FE_X - 30, 3); await c.wait(0.6);
  c.pose('gui', 'kneel'); await c.wait(0.5); c.pose('gui', null);
  await say('gui', 'FÊ!!!', 'sad');
  t1.facing = t2.facing = 1;
}

// ------------------------------------------------------------------ battle events
// Enemies notice Gui, turn and walk up to him, closing the way (controls locked ~1 s), then the
// BattleScreen opens. Resolves 'win' | 'flee' | 'abort' (quit to title).
async function encounter(actors, def, o = {}) {
  await cs.play(async (c) => {
    const p = P(); c.cam(p.x, 3);
    for (const a of actors) { a.faceTo(p.x); a.say?.('!', 0.9); }
    c.sfx('alert'); await c.wait(0.3);
    const per = { '-1': 0, 1: 0 };
    await Promise.all(actors.map((a) => {
      const side = a.x < p.x ? -1 : 1; const k = per[side]++;
      const tx = p.x + side * (26 + k * 14), ty = clamp(p.y + (k % 2 ? 9 : -4), 184, 226);
      if (Math.abs(a.x - tx) > 150) a.x = tx + side * 150; // keep the walk short
      const d = Math.hypot(tx - a.x, ty - a.y); return c.move(a, { x: tx, y: ty }, Math.max(70, d / 0.85));
    }));
    for (const a of actors) a.faceTo(p.x);
    const near = actors.reduce((m, a) => (Math.abs(a.x - p.x) < Math.abs(m.x - p.x) ? a : m), actors[0]); c.face('gui', near);
    await c.wait(0.25);
  }, { letterbox: false, skippable: false });
  autosave('battle', true); // safe point right before the fight (never mid-battle)
  const r = await battle.start(def);
  if (r === 'flee' && o.fleeX != null) { const p = P(); p.x = o.fleeX; p.facing = -1; camera.snap(p.x); o.onFlee?.(); }
  return r;
}
function startFight1() {
  removeTownsfolk(); stage.removeProp(stage.prop('van'));
  if (!isActive('sobreviver') && !isDone('sobreviver')) startQuest('sobreviver');
  const a = stage.find('t1') || thug('t1', FE_X - 90, 194), b = stage.find('t2') || thug('t2', FE_X - 80, 218);
  encounter([a, b], {
    id: 'f1', enemies: ['capanga', 'capanga'], music: 'combat', tutorial: true, canFlee: false,
    intro: '* Dois capangas ficaram para trás. Eles fecham o caminho!',
    noFlee: '* Você não pode fugir! Eles sabem para onde levaram a Fê.',
  }).then((r) => { if (r === 'win') afterFight1([a, b]); });
}
function afterFight1(actors) {
  progress('sobreviver', 'capangas', 2); if (isActive('sobreviver')) completeQuest('sobreviver');
  cs.play(async (c) => {
    for (const a of actors) { a.faceTo(1800); a.say('!', 0.6); }
    await Promise.all(actors.map((a, i) => c.move(a, { x: 1880 - i * 20, y: a.y }, 120)));
    for (const a of actors) a.remove = true;
    c.music('sad', 1.5); await c.wait(0.8);
    await say('gui', 'Fê...', 'sad');
    await say('gui', 'Eles foram pelo caminho do parque. Uma van, sem placa.');
    await say('gui', 'Calma. Pensa. Tem que ter alguma coisa aqui.', 'serio');
  }).then(() => {
    setStep('pista'); startQuest('pista'); setupPista(); playMusic('investigate', 2); autosave('quest', true);
    hintOnce('xp', 'Batalhas, missões e pistas dão <b>XP</b>. Subir de nível aumenta HP, dano e Power.', 6);
  });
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
    c.cam(2380, 3); c.face('gui', game.player.x < 2392 ? 1 : -1);
    c.pose('gui', 'pick:0'); await c.wait(0.3); c.pose('gui', 'pick:1'); await c.wait(0.35);
    stage.removeProp(stage.prop('photo')); c.sfx('pickup'); c.pose('gui', 'pick:2'); await c.wait(0.4);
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
      await say('gui', 'Levaram ela, Seu Arnaldo. Levaram a Fê.', 'sad');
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
  if (!flag('bossDone')) { spawnVigia(); stage.trigger({ x0: 3040, x1: 9999, cond: () => flag('alleyFight'), fn: () => bossIntro() }); }
  else { downedVigia(); if (!flag('bilheteTaken')) dropBilhete(bilheteX()); }
  if (!fresh && !flag('alleyFight')) hud.hint('Siga pelo beco até o Galpão 9.', 4);
}
function alleyFight() {
  cs.play(async (c) => {
    const a = thug('a1', 2870, 182, -1), b = thug('a2', 2965, 214, -1); c.sfx('door');
    c.cam(2790, 2.5); await Promise.all([a.moveTo(2850, 196, 60), b.moveTo(2930, 212, 60)]);
    await say('capanga2', 'Ih, olha aí. O namoradinho veio buscar ela.');
    await say('gui', 'Saiam da frente.', 'angry');
  }).then(() => runAlley());
}
function runAlley() {
  const a = stage.find('a1') || thug('a1', 2850, 196, -1), b = stage.find('a2') || thug('a2', 2930, 212, -1);
  encounter([a, b], { id: 'f2', enemies: ['capanga', 'capanga'], music: 'combat', canFlee: 'chance', intro: '* Os capangas do beco partem para cima!' }, {
    fleeX: 2610, onFlee: () => { a.x = 2850; a.y = 196; b.x = 2930; b.y = 212; a.facing = b.facing = -1; },
  }).then((r) => {
    if (r === 'win') {
      a.remove = b.remove = true; setFlag('alleyFight'); progress('vigia', 'beco'); playMusic('investigate', 2); autosave('fight', true); hud.hint('Siga até o <b>Galpão 9</b>.', 4);
    } else if (r === 'flee') {
      playMusic('investigate', 2); hud.hint('Você recuou. Os capangas ainda guardam o beco.', 4);
      stage.trigger({ x0: 2680, x1: 9999, cond: () => !flag('alleyFight'), fn: () => runAlley() });
    }
  });
}
// the Vigia stands guard at the Galpão 9 door from the moment the alley loads…
function spawnVigia() {
  return stage.find('vigiaB') || stage.add(new NPC('vigiaB', 'vigia', 3220, 200, { idle: 'guard', facing: -1, enemy: true }));
}
// …and stays down on the ground once beaten (also after a reload)
function downedVigia(v) {
  v ||= stage.find('vigiaB') || stage.add(new NPC('vigiaB', 'vigia', data.flags.vigiaX || 3180, data.flags.vigiaY || 204, { facing: -1 }));
  v.pose = v.idle = 'defeated'; v.solid = false; v.isEnemy = false; v.barks = null; v.h = 40;
  return v;
}
const bilheteX = () => (data.flags.vigiaX || 3180) - 22;
function bossIntro() {
  cs.play(async (c) => {
    const v = spawnVigia(); cs.actors.set('vigiaB', v); v.facing = -1;
    c.cam(3150, 2.2); await c.move('gui', { x: 3060, y: 204 }, 60); c.face('gui', 1);
    progress('vigia', 'galpao');
    await say('vigia', 'Teimoso. Devia ter ficado no chão.');
    await say('gui', 'Cadê ela?!', 'angry');
    await say('vigia', 'Longe daqui. E você... fica.', 'angry');
    await c.bossCard('VIGIA', 'Braço direito do Véu Negro');
  }).then(() => runBoss());
}
function runBoss() {
  const v = spawnVigia();
  encounter([v], { id: 'boss', enemies: ['vigia'], music: 'boss', canFlee: false, intro: '* O VIGIA bloqueia a porta do Galpão 9.', noFlee: '* Você não pode fugir!' })
    .then((r) => { if (r === 'win') afterBoss(v); });
}
function afterBoss(v) {
  stopMusic(1.5); setFlag('bossDone');
  setFlag('vigiaX', Math.round(v.x)); setFlag('vigiaY', Math.round(v.y)); downedVigia(v); cs.actors.delete('vigiaB');
  cs.play(async (c) => {
    c.cam(v.x, 2); await c.wait(0.6);
    await say('vigia', 'Heh... tarde demais, garoto...');
    await say('vigia', 'Ela já... tá com o Chefe.');
  }).then(() => { dropBilhete(bilheteX()); autosave('boss', true); });
}
function dropBilhete(x) {
  stage.addSpot({ id: 'bilhete', x, y: 208, label: 'PEGAR', marker: true, col: '#ffffff', markerY: 10, cond: () => !flag('bilheteTaken'), fn: () => finale() });
}

// ------------------------------------------------------------------ 5. finale
function finale() {
  setFlag('bilheteTaken'); give('bilhete', 1, true); addClue('bilhete'); progress('vigia', 'derrotar');
  hud.banner('NOVA PISTA', 'PISTA #02 · BILHETE DO VIGIA', '', 'clue');
  cs.play(async (c) => {
    c.pose('gui', 'pick:0'); await c.wait(0.3); c.pose('gui', 'pick:1'); await c.wait(0.4); c.pose('gui', 'pick:2'); await c.wait(0.4);
    await say('gui', '"Píer 7 — 03:00. A garota vai direto para o Chefe."', 'serio'); c.pose('gui', null);
    await say('gui', 'O porto...');
    // somewhere else
    await c.fade(true, 1.2); stopMusic(0.5);
    const p = P(); const keep = { x: p.x, y: p.y }; p.alpha = 0; const vd = stage.find('vigiaB'); if (vd) vd.alpha = 0;
    lighting.set(0.97, '#010003', true); lighting.blackout = true; weather.set(0.15, 0.2); setRain(0.15);
    const fe = new NPC('feShadow', 'fe', 3292, 214, { idle: 'side', solid: false }); fe.tintA = 0; cs.add(fe);
    const bulb = { x: 3292, y: 150, r: 38, col: '#ffcf90', a: 0.85, keep: true, prio: 9 }; lighting.extra.push(bulb);
    c.camNow(3260); await c.wait(0.6);
    await c.fade(false, 1.6); c.sfx('heartbeat');
    await c.title('ENQUANTO ISSO', 'PÍER 7', '02:14', 2.2);
    for (let i = 0; i < 40 && !cs.skipping; i++) { bulb.x = 3292 + Math.sin(i / 6) * 10; await c.wait(0.05); }
    await narrate('Uma voz fraca, quase um sussurro: — ...Gui...');
    await c.fade(true, 1.2);
    lighting.extra.splice(lighting.extra.indexOf(bulb), 1); fe.remove = true; lighting.blackout = false; p.alpha = 1; if (vd) vd.alpha = 1; p.x = keep.x; p.y = keep.y;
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
    events.emit('chapter-complete');
    await showChapterComplete({ xp: 250, money: 100 });
    document.getElementById('fade').classList.remove('on');
    quitToTitle(true);
  });
}
function setupDone() {
  lighting.set(0.76, '#05030c'); playMusic('sad', 2); downedVigia();
  objective('A NOITE DO PEDIDO', 'Capítulo 2 em breve. Obrigado por jogar!');
}
