// BATTLE MANAGER — the turn-based BattleScreen. The only place in the game where Gui can deal or
// take damage. Opened by story events (never by a button on the map); while it is open the map is
// frozen and the exploration controls are hidden and inert.
//
// States (explicit, one at a time):
//   BATTLE_INTRO → PLAYER_MENU → (ATTACK_TIMING) → PLAYER_ACTION → ENEMY_DIALOGUE → ENEMY_TURN →
//   DODGE_PHASE → PLAYER_MENU …  ·  BATTLE_VICTORY → BATTLE_END  ·  BATTLE_DEFEAT → GAME OVER
import { game } from '../core/game.js';
import { S } from '../core/state.js';
import { events } from '../core/events.js';
import { input, setExplorationControls, MOVE_KEYS } from '../core/input.js';
import { sfx, playMusic, stopMusic } from '../core/audio.js';
import { drawChar } from '../art/sprites.js';
import { maxHp, baseDamage, addXP, addMoney } from '../systems/progression.js';
import { ITEMS } from '../data/items.js';
import { count, give, take } from '../systems/inventory.js';
import { rand, randi, chance, clamp } from '../core/util.js';
import { hud } from '../ui/hud.js';
import { showDeath } from '../ui/menus.js';
import { arena, heart, projectiles, drawHeart, drawHeartBroken, drawProjectile, drawTelegraph } from './arena.js';
import { buildPattern, ARENA } from './patterns.js';
import { makeEnemy, nextPattern, enemyLine, enemyFlavor, diff, PATTERN_NAMES, PATTERN_TIPS } from './enemies.js';
import { bui, kx, ky } from './ui.js';

export const BS = {
  INTRO: 'BATTLE_INTRO', MENU: 'PLAYER_MENU', ACTION: 'PLAYER_ACTION', TIMING: 'ATTACK_TIMING', EDIALOG: 'ENEMY_DIALOGUE',
  ETURN: 'ENEMY_TURN', DODGE: 'DODGE_PHASE', VICTORY: 'BATTLE_VICTORY', DEFEAT: 'BATTLE_DEFEAT', END: 'BATTLE_END',
};
const TRANS_IN = 0.55, FADE_IN = 0.3, FADE_OUT = 0.4, TIMING_T = 1.05, HEART_INV = 0.5, HEART_SPEED = 92;
const MULT = { PERFECT: 1, GOOD: 0.75, POOR: 0.4, MISS: 0 };

// Audio hooks (procedural sfx; silent if audio is unavailable)
const AUDIO = { battleStart: 'battleStart', menuSelect: 'click', menuConfirm: 'menuConfirm', attackHit: 'hitHeavy', attackMiss: 'attackMiss', playerDamage: 'playerDamage', enemyDamage: 'hit', enemyDefeat: 'enemyDie', playerDefeat: 'playerDefeat', victory: 'victory' };
const audio = (k) => { try { sfx(AUDIO[k] || k); } catch (e) { /* audio is optional */ } };

let B = null; // the running battle (null when closed)

export const battle = {
  get active() { return !!B; },
  get state() { return B?.st || null; },
  get _b() { return B; }, // test hook
  get debug() { return B ? { mark: B.mark, stopped: B.stopped, t: B.t, hp: B.enemies?.map(e => e.hp), turn: B.turn } : null; },
  // def: { id, enemies:['capanga',...], intro, music, canFlee: false|'chance', noFlee, tutorial }
  start(def) {
    if (B) this.abort();
    ensureUI();
    return new Promise((resolve) => {
      B = { def, resolve, st: BS.INTRO, t: 0, turn: 0, msgs: [], trans: true, fade: 0, hits: 0 };
      setup(); audio('battleStart');
      setExplorationControls(false); hud.show(false);
      game.state.clear(S.BATTLE);
      game.checkpoint = { retry: () => this.restart() };
      playMusic(def.music || 'combat', 0.3);
    });
  },
  // TENTAR NOVAMENTE: same battle from the top, full HP, no transition
  restart() {
    if (!B) return;
    game.player?.revive(); game.data.player.hp = maxHp();
    const def = B.def, resolve = B.resolve;
    B = { def, resolve, st: BS.INTRO, t: TRANS_IN, turn: 0, msgs: [], trans: false, fade: 0, hits: 0 };
    setup(); game.state.clear(S.BATTLE); playMusic(def.music || 'combat', 0.3);
  },
  abort() { if (!B) return; const r = B.resolve; cleanup(); r('abort'); },
  update(dt) { if (B && game.state.battling) step(dt); },
  render(ctx, renderMap) { if (B) draw(ctx, renderMap); },
  // after returning to the map: fade the map in from black
  post: { a: 0 },
  updatePost(dt) { if (this.post.a > 0) this.post.a = Math.max(0, this.post.a - dt / 0.45); },
};

// ================================================================ setup / cleanup
function setup() {
  const d = B.def;
  B.enemies = d.enemies.map((k, i) => makeEnemy(k, i));
  B.mod = freshMod(); B.firsts = {}; B.analyzed = false;
  projectiles.clear(); heart.visible = false; heart.broken = 0;
  layoutBattle(true);
  bui.show(!B.trans); bui.buttons(false); bui.caption(''); bui.clearText(); bui.bubble(null); bui.hidePanel();
  bui.phase('intro'); refreshStats(); bui.labels(B.enemies);
}
function freshMod() { return { dmg: 1, dens: 1, sp: 1, tele: 1, reveal: false }; }
function cleanup() {
  projectiles.clear(); heart.visible = false; bui.show(false); bui.joy(false); drag.id = null;
  if (game.checkpoint?.retry) game.checkpoint = null;
  B = null;
}
let uiReady = false;
function ensureUI() {
  if (uiReady) return; uiReady = true;
  bui.init({ button: onButton, pause: () => { if (game.state.battling) events.emit('ui-pause'); }, down: onDown, move: onMove, up: onUp });
  addEventListener('keydown', onKey);
  addEventListener('resize', () => { if (B) layoutBattle(false); });
}

// ================================================================ layout (virtual px)
function layoutBattle(instant) {
  const W = game.vw, H = game.vh, K = ky();
  const btnH = Math.round(clamp(30 * K, 44, 64));
  const bottom = H - (btnH + 14) / K - 15;
  const top = 80;
  B.L = { W, H, btnH, top, bottom, cy: (top + bottom) / 2, maxH: bottom - top - 2, menuW: Math.min(W - 24, 340) };
  const n = B.enemies.length;
  B.enemies.forEach((e, i) => { e.x = Math.round(W / 2 + (i - (n - 1) / 2) * 96); e.y = 68; });
  bui.layout(B.L);
  if (instant || B.st !== BS.DODGE) setBoxMenu(instant); else arena.set(W / 2, B.L.cy, arena.tw, arena.th, true);
}
function setBoxMenu(instant) { arena.set(B.L.W / 2, B.L.cy, B.L.menuW, Math.min(B.L.maxH, 58), instant); }

// ================================================================ main step
function step(dt) {
  B.t += dt; arena.update(dt); bui.box({ x: arena.x, y: arena.y, w: arena.w, h: arena.h }, B.st === BS.DODGE || B.st === BS.ETURN ? 'arena' : 'text');
  for (const e of B.enemies) { e.hurtT = Math.max(0, e.hurtT - dt); e.flash = Math.max(0, e.flash - dt * 4); if (e.dead || e.fled) e.deadT += dt; if (e.slash) e.slash -= dt; }
  if (heart.inv > 0) heart.inv -= dt;
  switch (B.st) {
    case BS.INTRO:
      if (B.trans && B.t >= TRANS_IN) { B.trans = false; bui.show(true); bui.labels(B.enemies); }
      if (!B.trans && !B.introShown) { B.introShown = true; say([B.def.intro || 'Inimigos à frente!'], () => toMenu()); }
      tickMsgs(dt); break;
    case BS.ACTION: case BS.EDIALOG: case BS.VICTORY: tickMsgs(dt); break;
    case BS.TIMING:
      if (!B.stopped) B.mark += dt / TIMING_T;
      if (B.mark >= 1 && !B.stopped) stopTiming();
      if (B.stopped) { B.afterT -= dt; if (B.afterT <= 0) resolveAttack(); }
      break;
    case BS.ETURN:
      if (arena.settled && B.t > 0.3) { B.st = BS.DODGE; B.t = 0; B.evI = 0; bui.phase('dodge'); }
      break;
    case BS.DODGE: dodgeStep(dt); break;
    case BS.DEFEAT:
      heart.broken = Math.min(1, heart.broken + dt / 1.1);
      if (B.t > 1.6 && !B.deathShown) { B.deathShown = true; bui.show(false); showDeath(); }
      break;
    case BS.END:
      B.fade = Math.min(1, B.t / FADE_OUT);
      if (B.t >= FADE_OUT) finish();
      break;
  }
}

// ---------------------------------------------------------------- messages (tap or wait to advance)
function say(lines, then) {
  B.msgs = lines.slice(); B.msgThen = then; nextMsg();
}
function nextMsg() {
  const m = B.msgs.shift();
  if (m === undefined) { const f = B.msgThen; B.msgThen = null; B.msgT = null; f?.(); return; }
  bui.text(m, { next: true }); B.msgT = Math.max(1.7, m.replace(/<[^>]+>/g, '').length * 0.045 + 0.9);
}
function tickMsgs(dt) { if (B.msgT == null) return; if (!bui.typing) { B.msgT -= dt; if (B.msgT <= 0) nextMsg(); } }
function tapMsg() { if (B.msgT == null) return false; if (bui.finishText()) return true; nextMsg(); return true; }

// ================================================================ player turn
const alive = () => B.enemies.filter((e) => !e.dead && !e.fled);
function toMenu() {
  B.st = BS.MENU; B.t = 0; B.sub = null; B.btnFocus = 0; heart.visible = false; setBoxMenu(); bui.phase('menu');
  const lead = alive()[0];
  bui.text(lead ? `* ${enemyFlavor(lead)}` : '', { typed: true });
  const tut = B.def.tutorial;
  let hint = null, cap = '';
  if (tut && !B.firsts.menu) { hint = 'fight'; cap = 'Sua vez! Escolha <b>LUTAR</b> para atacar.'; }
  else if (tut && !B.firsts.menu2) { cap = '<b>AGIR</b> muda a luta · <b>ITEM</b> cura · <b>FUGIR</b> nem sempre dá.'; B.firsts.menu2 = true; }
  B.firsts.menu = true;
  bui.caption(cap); bui.buttons(true, hint);
}
function onButton(id) {
  if (!B || B.st !== BS.MENU || !game.state.battling) return;
  audio('menuSelect'); bui.caption('');
  if (id === 'fight') return chooseTarget((e) => startTiming(e));
  if (id === 'act') return chooseTarget((e) => chooseAct(e));
  if (id === 'item') return chooseItem();
  if (id === 'flee') return tryFlee();
}
function backToMenu() { audio('menuSelect'); toMenu(); }
function chooseTarget(fn) {
  const list = alive(); if (list.length === 1) return fn(list[0]);
  bui.buttons(false); B.sub = 'target';
  bui.list(list.map((e) => ({ label: e.name + ' ' + (e.i + 1), sub: `HP ${Math.max(0, e.hp)}/${e.maxHp}` })), (i) => { audio('menuConfirm'); fn(list[i]); }, backToMenu);
}
function chooseAct(e) {
  bui.buttons(false); B.sub = 'act';
  bui.list(e.K.acts.map((a) => ({ label: a.label, sub: a.desc })), (i) => { audio('menuConfirm'); doAct(e, e.K.acts[i].id); }, backToMenu);
}
function chooseItem() {
  const items = Object.keys(ITEMS).filter((id) => ITEMS[id].heal && count(id) > 0);
  if (!items.length) { audio('denied'); bui.text('* Você não tem itens para usar agora.', { typed: false }); return; }
  bui.buttons(false); B.sub = 'item';
  bui.list(items.map((id) => ({ label: `${ITEMS[id].name} ×${count(id)}`, sub: `Recupera ${ITEMS[id].heal} HP` })), (i) => useItem(items[i]), backToMenu);
}

// ---------------------------------------------------------------- LUTAR: timing bar
function startTiming(e) {
  B.st = BS.TIMING; B.t = 0; B.target = e; B.mark = 0; B.stopped = false; bui.buttons(false); bui.clearText(); bui.phase('timing');
  bui.list && (document.querySelector('#battle .bt-list').innerHTML = '');
  if (B.def.tutorial && !B.firsts.timing) { B.firsts.timing = true; bui.caption('<b>TOQUE</b> quando o marcador passar pelo <b>centro</b>!'); }
}
function timingGrade(m) { const d = Math.abs(m - 0.5); return d <= 0.045 ? 'PERFECT' : d <= 0.15 ? 'GOOD' : d <= 0.32 ? 'POOR' : 'MISS'; }
function stopTiming() {
  B.stopped = true; B.grade = B.mark >= 1 ? 'MISS' : timingGrade(B.mark); B.afterT = 0.45; bui.caption('');
  const cls = { PERFECT: 'perfect', GOOD: 'good', POOR: 'poor', MISS: 'miss' }[B.grade];
  bui.float(arena.x + arena.w / 2, arena.y + arena.h / 2 - 14, B.grade, 'grade ' + cls);
  audio(B.grade === 'MISS' ? 'attackMiss' : 'menuConfirm');
}
function resolveAttack() {
  const e = B.target; const g = B.grade;
  let mult = g === 'MISS' ? rand(0, 0.1) : MULT[g];
  if (e.guard) { mult *= 1.5; e.guard = 0; }
  if (g === 'PERFECT' && B.analyzed) mult *= 1.35;
  const dmg = Math.round(baseDamage() * 2 * mult * rand(0.95, 1.05));
  B.st = BS.ACTION; B.t = 0; bui.phase('action');
  const lines = [];
  if (dmg <= 0) { audio('attackMiss'); bui.float(e.x, e.y - 40, 'MISS', 'miss'); lines.push('* Você erra o golpe!'); }
  else {
    e.hp = Math.max(0, e.hp - dmg); e.hurtT = 0.45; e.flash = 1; e.slash = 0.3; audio(g === 'PERFECT' ? 'attackHit' : 'enemyDamage'); input.vibrate(g === 'PERFECT' ? 30 : 15); if (g === 'PERFECT') events.emit('perfect');
    bui.float(e.x, e.y - 44, String(dmg), g === 'PERFECT' ? 'dmg crit' : 'dmg');
    lines.push(g === 'PERFECT' ? `* Golpe perfeito! ${dmg} de dano no ${e.name}.` : `* Você acerta o ${e.name}: ${dmg} de dano.`);
    if (e.hp <= 0) { e.dead = true; audio('enemyDefeat'); lines.push(`* O ${e.name} cai e não levanta mais.`); }
  }
  bui.labels(B.enemies);
  afterPlayerAction(lines);
}
function afterPlayerAction(lines) {
  // second phase of a boss: announced clearly, different patterns from the next turn on
  const boss = B.enemies.find((e) => e.K.boss && !e.dead && e.phase === 1 && e.hp <= e.maxHp * e.K.phase2At);
  if (boss) {
    boss.phase = 2; B.phase2T = 0; lines.push(`<b class="red">O ${boss.name} ENTROU NA FASE 2!</b>`);
    sfx('roar'); playMusic('boss2', 0.4); input.vibrate(60); bui.labels(B.enemies); B.rage = true;
  }
  B.st = BS.ACTION; B.t = 0;
  say(lines, () => { if (!alive().length) victory(); else enemyDialogue(); });
}

// ---------------------------------------------------------------- AGIR
function doAct(e, id) {
  B.st = BS.ACTION; B.t = 0; bui.phase('action'); const L = [];
  if (e.kind === 'capanga') {
    if (id === 'provocar') { e.guard = 1; B.mod.sp = Math.max(B.mod.sp, 1.15); L.push(`* "É só isso que vocês sabem fazer?"`, `* O ${e.name} fica furioso e <b>baixa a guarda</b>. Ele vai atacar mais rápido.`); }
    if (id === 'intimidar') { B.mod.dmg = 0.5; L.push(`* Você encara o ${e.name} sem piscar.`, '* Ele hesita. <b>O próximo ataque vai doer menos.</b>'); }
    if (id === 'conversar') {
      if (e.hp <= e.maxHp * 0.4) { e.fled = true; events.emit('enemy-fled'); audio('menuConfirm'); L.push('* "Some daqui. Eu não quero você. Quero ela."', `* O ${e.name} olha para os lados... e <b>foge</b> pelo beco!`); }
      else if (!e.talked) { e.talked = 1; B.mod.dens = 0.7; L.push('* "Pra onde levaram ela?!"', '* "Eu não sei de nada!" Ele está nervoso. <b>Vai atacar com menos vontade.</b>'); }
      else { B.mod.dens = 0.8; L.push('* Ele não quer conversa enquanto ainda está de pé.', '* Talvez, se estiver ferido, ele desista.'); }
    }
  } else {
    if (id === 'observar') {
      const nx = nextPattern(e, B.turn); B.mod.tele = 1.3; B.mod.reveal = true;
      L.push(`* Você observa os ombros do ${e.name}.`, `* Próximo ataque: <b>${PATTERN_NAMES[nx]}</b>. ${PATTERN_TIPS[nx]}`, '* <b>Os avisos dele vão durar mais.</b>');
    }
    if (id === 'provocar') { e.guard = 1; B.mod.sp = Math.max(B.mod.sp, 1.15); L.push('* "Você é só o cachorro do Chefe."', `* O ${e.name} range os dentes. <b>A guarda dele abre</b>, mas ele vem com mais raiva.`); }
    if (id === 'analisar') {
      if (!B.analyzed) { B.analyzed = true; L.push(`* ${e.name} — ATQ ${e.atk} · DEF alta · HP ${e.hp}/${e.maxHp}`, '* Ele protege o rosto, mas abre a guarda depois de golpear.', '* <b>Golpes PERFECT agora causam mais dano.</b>'); }
      else L.push(`* ${e.name} — HP ${e.hp}/${e.maxHp}. ${e.phase === 2 ? 'Ele está mais rápido, mas cansado.' : 'Ainda firme.'}`);
    }
  }
  bui.labels(B.enemies);
  afterPlayerAction(L);
}

// ---------------------------------------------------------------- ITEM
function useItem(id) {
  const P = game.player, mh = maxHp();
  if (P.hp >= mh) { audio('denied'); bui.text('* Seu HP já está cheio.', { typed: false }); setTimeout(() => B?.st === BS.MENU && B.sub === 'item' && chooseItem(), 900); return; }
  if (!take(id)) return;
  const h = Math.min(mh - P.hp, ITEMS[id].heal); P.hp += h; P.syncData(); sfx('heal'); refreshStats();
  bui.float(B.L.W / 2 - 60, B.L.H - 20, '+' + Math.round(h), 'heal');
  B.st = BS.ACTION; bui.phase('action');
  afterPlayerAction([`* Você usou ${ITEMS[id].name}. <b class="green">+${Math.round(h)} HP</b>.`]);
}

// ---------------------------------------------------------------- FUGIR
function tryFlee() {
  const d = B.def; bui.buttons(false); B.st = BS.ACTION; B.t = 0; bui.phase('action');
  if (!d.canFlee) { audio('denied'); say([d.noFlee || '* Você não pode fugir!'], () => toMenu()); return; }
  B.fleeTries = (B.fleeTries || 0) + 1;
  if (chance(0.45 + 0.15 * (B.fleeTries - 1))) { audio('menuConfirm'); say(['* Você recua e consegue escapar!'], () => endBattle('flee')); }
  else { audio('denied'); say(['* Eles cortam seu caminho. Não deu para fugir!'], () => enemyDialogue()); }
}

// ================================================================ enemy turn
function enemyDialogue() {
  B.st = BS.EDIALOG; B.t = 0; bui.phase('edialog'); bui.buttons(false); bui.clearText();
  const list = alive(); const lead = list.find((e) => e.K.boss) || list[0];
  const talk = lead.K.boss || chance(0.5) || B.turn === 0;
  if (!talk) { enemyTurn(); return; }
  const line = lead.phase === 2 && !B.saidP2 ? (B.saidP2 = true, 'Chega de brincadeira.') : enemyLine(lead);
  bui.bubble(lead, line); B.msgs = []; B.msgThen = () => { bui.bubble(null); enemyTurn(); }; B.msgT = 2.0; bui.typing = false;
}
function enemyTurn() {
  const list = alive(); const lead = list.find((e) => e.K.boss) || list[0];
  const id = nextPattern(lead, B.turn); const [w, h] = ARENA[id] || [100, 70];
  arena.set(B.L.W / 2, B.L.cy, Math.min(w, B.L.W - 40), Math.min(h, B.L.maxH));
  B.st = BS.ETURN; B.t = 0; bui.phase('eturn'); bui.clearText(); B.patternId = id;
  heart.reset(B.L.W / 2, B.L.cy); heart.visible = true; projectiles.clear();
  const tut = B.def.tutorial && !B.firsts.dodge; B.firsts.dodge = true;
  const how = game.settings.heartControl === 'JOYSTICK' ? 'Use o <b>joystick</b>' : input.usingTouch || matchMedia('(pointer:coarse)').matches ? '<b>Arraste o dedo</b>' : 'Use as <b>setas</b>';
  bui.caption(tut ? `${how} para mover o coração. Desvie!` : B.mod.reveal ? PATTERN_NAMES[id] : '');
  const D = diff(), lv2 = lead.phase === 2;
  const o = { sp: B.mod.sp * D.speed * (lv2 ? 1.12 : 1), tele: B.mod.tele * D.tele, dens: B.mod.dens, n: list.length, dmg: Math.max(1, Math.round(lead.atk * (lv2 ? 1.15 : 1) * D.dmg * B.mod.dmg)) };
  // first turn of the first battle is gentler: learn to move before the real thing
  if (tut) { o.sp *= 0.85; o.dens *= 0.75; o.tele *= 1.15; }
  B.pattern = null; B.patternArgs = o;
}
function dodgeStep(dt) {
  if (!B.pattern) { B.pattern = buildPattern(B.patternId, arena.rect, B.patternArgs); B.evI = 0; }
  const pat = B.pattern;
  while (B.evI < pat.events.length && pat.events[B.evI].t <= B.t) pat.events[B.evI++].fn();
  moveHeart(dt);
  projectiles.update(dt);
  if (heart.inv <= 0) {
    const p = projectiles.hitTest(heart.x, heart.y);
    if (p) hitHeart(p);
    if (!B) return;
  }
  if (B.st !== BS.DODGE) return;
  if (B.t >= pat.dur && (projectiles.list.every((p) => p.kind === 'mark') || B.t >= pat.dur + 1.5)) endEnemyTurn();
}
function hitHeart(p) {
  const P = game.player; const dmg = p.dmg;
  P.hp = Math.max(0, P.hp - dmg); P.syncData(); heart.inv = HEART_INV; B.shake = 0.18; B.hits++;
  audio('playerDamage'); input.vibrate(40); bui.hurt(); refreshStats();
  bui.float(heart.x, heart.y - 10, '-' + dmg, 'hurt');
  if (p.kind !== 'blast' && p.kind !== 'body') p.dead = true;
  if (P.hp <= 0) defeat();
}
function endEnemyTurn() {
  projectiles.clear(); heart.visible = false; B.turn++; B.mod = freshMod(); bui.caption(''); bui.joy(false); drag.id = null;
  toMenu();
}

// ================================================================ end of battle
function victory() {
  B.st = BS.VICTORY; B.t = 0; bui.phase('victory'); bui.buttons(false); bui.clearText(); stopMusic(0.4); audio('victory');
  const r = { xp: 0, money: 0, items: {} };
  for (const e of B.enemies) {
    r.xp += e.fled ? Math.round(e.K.xp / 2) : e.K.xp; r.money += randi(e.K.money[0], e.K.money[1]);
    if (e.K.drop && !e.fled && chance(e.K.drop.chance)) r.items[e.K.drop.item] = (r.items[e.K.drop.item] || 0) + 1;
  }
  if (B.def.bonusItem) r.items[B.def.bonusItem] = (r.items[B.def.bonusItem] || 0) + 1;
  const lv0 = game.data.player.level;
  addXP(r.xp, 'battle'); addMoney(r.money); for (const id in r.items) give(id, r.items[id], true);
  const lv1 = game.data.player.level; refreshStats();
  const items = Object.keys(r.items).map((id) => `<div class="vr"><span>${ITEMS[id].name}</span><b>×${r.items[id]}</b></div>`).join('');
  bui.panel(`<div class="vk">VITÓRIA</div>
    <div class="vr"><span>XP</span><b>+${r.xp}</b></div><div class="vr"><span>MOEDAS</span><b>+${r.money}</b></div>${items}
    ${lv1 > lv0 ? `<div class="vlv">LEVEL UP! · NÍVEL ${lv1}<small>HP +${20 * (lv1 - lv0)} · DANO +${3 * (lv1 - lv0)} · POWER +${10 * (lv1 - lv0)}</small></div>` : ''}
    <button class="btn primary">CONTINUAR</button>`, () => { audio('menuConfirm'); endBattle('win'); });
  B.rewards = r;
}
function defeat() {
  B.st = BS.DEFEAT; B.t = 0; heart.broken = 0; projectiles.clear(); bui.phase('defeat'); bui.caption(''); bui.joy(false); drag.id = null;
  stopMusic(0.2); audio('playerDefeat'); game.data.stats.deaths++; events.emit('battle-lost', { id: B.def.id });
}
function endBattle(result) { B.result = result; bui.hidePanel(); B.st = BS.END; B.t = 0; bui.show(false); }
function finish() {
  const r = B.resolve, result = B.result, def = B.def, rewards = B.rewards, hits = B.hits;
  cleanup();
  game.state.clear(S.EXPLORATION); setExplorationControls(true); hud.show(true);
  battle.post.a = 1;
  events.emit('battle-end', { id: def.id, result, rewards, hits });
  r(result);
}

// ================================================================ input (BattleScreen only)
const drag = { id: null, lx: 0, ly: 0, ox: 0, oy: 0, vx: 0, vy: 0 };
function dodging() { return B && game.state.battling && (B.st === BS.DODGE || B.st === BS.ETURN); }
function onDown(e) {
  if (!B || !game.state.battling) return;
  input.usingTouch = e.pointerType !== 'mouse';
  if (dodging()) {
    if (drag.id !== null) return; // first finger only: extra fingers never do anything
    drag.id = e.pointerId; drag.lx = drag.ox = e.clientX; drag.ly = drag.oy = e.clientY; drag.vx = drag.vy = 0;
    try { bui.el().setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ }
    if (game.settings.heartControl === 'JOYSTICK') bui.joy(true, e.clientX, e.clientY);
    return;
  }
  tap();
}
function onMove(e) {
  if (e.pointerId !== drag.id || !dodging()) return;
  if (game.settings.heartControl === 'JOYSTICK') {
    const R = 46; let dx = e.clientX - drag.ox, dy = e.clientY - drag.oy; const m = Math.hypot(dx, dy);
    if (m > R) { dx = (dx / m) * R; dy = (dy / m) * R; }
    drag.vx = dx / R; drag.vy = dy / R; bui.joy(true, drag.ox, drag.oy, dx, dy);
  } else {
    const s = game.settings.sensitivity || 1;
    heart.move(((e.clientX - drag.lx) / kx()) * s, ((e.clientY - drag.ly) / ky()) * s);
    drag.lx = e.clientX; drag.ly = e.clientY;
  }
}
function onUp(e) { if (e.pointerId !== drag.id) return; drag.id = null; drag.vx = drag.vy = 0; bui.joy(false); }
function moveHeart(dt) {
  let x = 0, y = 0; const k = input._keys;
  if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1; if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
  if (k.has('KeyW') || k.has('ArrowUp')) y -= 1; if (k.has('KeyS') || k.has('ArrowDown')) y += 1;
  if (x || y) { const m = Math.hypot(x, y); heart.move((x / m) * HEART_SPEED * dt, (y / m) * HEART_SPEED * dt); }
  if (drag.id !== null && (drag.vx || drag.vy)) heart.move(drag.vx * HEART_SPEED * dt, drag.vy * HEART_SPEED * dt);
  if (battle.testMove) battle.testMove(heart, dt); // automated playtests only
  heart.clamp();
}
// generic tap: advance text, stop the timing bar, close the victory panel
function tap() {
  if (!B) return;
  if (B.st === BS.TIMING) { if (!B.stopped && B.t > 0.08) stopTiming(); return; }
  if (B.st === BS.VICTORY && bui.panelOpen()) return; // the panel has its own button
  if (tapMsg()) audio('menuSelect');
  else if (B.st === BS.MENU) bui.finishText();
}
function onKey(e) {
  if (!B || !game.state.battling || e.repeat) return;
  const c = e.code; const ok = c === 'Enter' || c === 'Space' || c === 'KeyZ' || c === 'KeyE'; const back = c === 'KeyX' || c === 'Backspace';
  if (B.st === BS.VICTORY && ok && bui.panelOpen()) { e.preventDefault(); bui.panelGo(); return; }
  if (B.st === BS.MENU) {
    if (bui.listActive()) {
      if (c === 'ArrowDown' || c === 'ArrowRight' || c === 'KeyS' || c === 'KeyD') bui.focusList(bui.listFocus + 1);
      else if (c === 'ArrowUp' || c === 'ArrowLeft' || c === 'KeyW' || c === 'KeyA') bui.focusList(bui.listFocus - 1);
      else if (ok) { e.preventDefault(); bui.listItems()[bui.listFocus]?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); }
      else if (back) backToMenu();
      return;
    }
    const ids = ['fight', 'act', 'item', 'flee'];
    if (c === 'ArrowRight' || c === 'KeyD') { B.btnFocus = (B.btnFocus + 1) % 4; bui.focusBtn(B.btnFocus); audio('menuSelect'); }
    else if (c === 'ArrowLeft' || c === 'KeyA') { B.btnFocus = (B.btnFocus + 3) % 4; bui.focusBtn(B.btnFocus); audio('menuSelect'); }
    else if (ok) { e.preventDefault(); onButton(ids[B.btnFocus]); }
    return;
  }
  if (ok && !MOVE_KEYS.includes(c)) { e.preventDefault(); tap(); }
}

function refreshStats() { if (game.player) bui.stats(game.data.player.level, game.player.hp, maxHp()); }

// ================================================================ render
function draw(ctx, renderMap) {
  const W = game.vw, H = game.vh;
  if (B.trans) { // transition: the map zooms in and goes dark, with a flash
    renderMap(); const k = Math.min(1, B.t / TRANS_IN); const e = k * k;
    const cv = game.canvas, z = 1 + 0.35 * e, cw = cv.width, ch = cv.height;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, (cw - cw / z) / 2, (ch - ch / z) / 2, cw / z, ch / z, 0, 0, cw, ch); ctx.restore();
    ctx.setTransform(game.rs, 0, 0, game.rs, 0, 0);
    ctx.fillStyle = '#000'; const bars = Math.round(H * 0.5 * e); ctx.fillRect(0, 0, W, bars); ctx.fillRect(0, H - bars, W, bars);
    ctx.globalAlpha = Math.max(0, 1 - k * 4) * 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    return;
  }
  // background
  const p2 = B.enemies.some((e) => e.phase === 2 && !e.dead);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, p2 ? '#14060c' : '#0a0818'); g.addColorStop(1, '#030207'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawBackdrop(ctx, W, H, p2);
  let sx = 0, sy = 0; if (B.shake > 0) { B.shake -= 1 / 60; sx = rand(-1.5, 1.5); sy = rand(-1, 1); }
  ctx.save(); ctx.translate(Math.round(sx), Math.round(sy));
  drawEnemies(ctx);
  drawArena(ctx, p2);
  ctx.restore();
  // fades
  let fade = 0; if (B.st === BS.INTRO) fade = Math.max(0, 1 - (B.t - TRANS_IN) / FADE_IN); if (B.st === BS.END) fade = B.fade;
  if (fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}
function drawBackdrop(ctx, W, H, p2) {
  const t = game.time;
  // distant skyline + floor line
  ctx.fillStyle = p2 ? '#1a070e' : '#0c0a1c';
  for (let i = 0; i < W; i += 14) { const h = 18 + ((i * 37) % 23); ctx.fillRect(i, 70 - h, 13, h); }
  ctx.fillStyle = p2 ? '#3a0c18' : '#1c1838'; ctx.fillRect(0, 70, W, 1);
  // rain streaks
  ctx.fillStyle = 'rgba(160,170,220,.14)';
  for (let i = 0; i < 40; i++) { const x = (i * 53 + t * 140) % (W + 20) - 10, y = ((i * 97) % H + t * 210 * (0.8 + (i % 3) * 0.2)) % H; ctx.fillRect(Math.round(x), Math.round(y), 1, 5); }
  if (p2) { ctx.globalAlpha = 0.08 + 0.05 * Math.sin(t * 4); ctx.fillStyle = '#ff1030'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
}
function drawEnemies(ctx) {
  const t = game.time;
  for (const e of B.enemies) {
    let alpha = 1, ox = 0, oy = 0;
    if (e.dead) { if (e.sprite === 'vigia') alpha = Math.max(0, 1 - Math.max(0, e.deadT - 0.9) / 0.8); else { alpha = Math.max(0, 1 - e.deadT / 0.7); oy = e.deadT * 10; } }
    if (e.fled) { alpha = Math.max(0, 1 - e.deadT / 0.8); ox = (e.x < game.vw / 2 ? -1 : 1) * e.deadT * 90; }
    if (alpha <= 0) continue;
    if (e.hurtT > 0) ox += Math.sin(t * 70) * 2.5 * (e.hurtT / 0.45);
    const facing = B.enemies.length === 1 ? -1 : e.x < game.vw / 2 ? 1 : -1;
    let anim = 'front', fr = 0;
    if (e.sprite === 'vigia') {
      if (e.dead) anim = 'defeated';
      else if (e.hurtT > 0) anim = 'hurt';
      else if (B.st === BS.DODGE && B.t < 0.35) { anim = 'punch'; fr = B.t < 0.15 ? 0 : 1; }
      else if (e.phase === 2) anim = 'fury';
      else { anim = 'guard'; fr = Math.floor(t * 3) % 4; }
    }
    const breathe = 1 + Math.sin(t * 2.2 + e.i * 1.7) * 0.012;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(e.x + ox, e.y, e.K.boss ? 15 : 11, 2.5, 0, 0, 7); ctx.fill();
    if (e.phase === 2 && !e.dead) { // rage aura
      ctx.fillStyle = 'rgba(255,40,60,.5)';
      for (let i = 0; i < 6; i++) { const a = (t * 1.3 + i * 0.37) % 1; ctx.fillRect(Math.round(e.x - 12 + ((i * 7) % 24)), Math.round(e.y - a * 60), 1, 3); }
    }
    drawChar(ctx, e.sprite, anim, fr, e.x + ox, e.y + oy, { facing, alpha, sy: breathe, flash: e.flash, tint: '#ff2030', tintA: e.phase === 2 ? 0.18 + 0.1 * Math.sin(t * 6) : 0 });
    if (e.slash > 0) { // hit slash
      const k = 1 - e.slash / 0.3; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 1 - k;
      for (let i = 0; i < 3; i++) for (let j = 0; j < 22; j++) ctx.fillRect(Math.round(e.x - 14 + j + i * 6 - 6), Math.round(e.y - 46 + j * 1.4 + i * 2), 1, 1);
      ctx.globalAlpha = 1;
    }
  }
}
function drawArena(ctx, p2) {
  const x = Math.round(arena.x), y = Math.round(arena.y), w = Math.round(arena.w), h = Math.round(arena.h);
  const fadeA = B.st === BS.DEFEAT ? Math.max(0, 1 - B.t / 0.9) : 1;
  if (fadeA <= 0) return;
  ctx.save(); ctx.globalAlpha = fadeA;
  ctx.fillStyle = 'rgba(3,2,8,.94)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.035)'; for (let j = y + 2; j < y + h; j += 4) ctx.fillRect(x + 2, j, w - 4, 1);
  const border = p2 ? '#ff5468' : B.st === BS.DODGE || B.st === BS.ETURN ? '#e8e2ff' : '#bdb4e4';
  ctx.fillStyle = border; ctx.fillRect(x, y, w, 2); ctx.fillRect(x, y + h - 2, w, 2); ctx.fillRect(x, y, 2, h); ctx.fillRect(x + w - 2, y, 2, h);
  ctx.fillStyle = p2 ? '#ffd27a' : '#9a7aff'; for (const [cx, cy] of [[x, y], [x + w - 3, y], [x, y + h - 3], [x + w - 3, y + h - 3]]) ctx.fillRect(cx, cy, 3, 3);
  ctx.restore();
  if (B.st === BS.TIMING) drawTiming(ctx, x, y, w, h);
  if (B.st === BS.DODGE || B.st === BS.ETURN || B.st === BS.DEFEAT) {
    ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 2, w - 4, h - 4); ctx.clip();
    for (const p of projectiles.list) drawTelegraph(ctx, p, game.time);
    for (const p of projectiles.list) if (p.t >= p.delay && p.kind !== 'mark') drawProjectile(ctx, p, game.time);
    ctx.restore();
    if (B.st === BS.DEFEAT) drawHeartBroken(ctx, heart.x, heart.y, heart.broken);
    else if (heart.visible && arena.settled) drawHeart(ctx, heart.x, heart.y, heart.inv > 0 && Math.floor(game.time * 20) % 2 ? 0.35 : 1);
  }
}
function drawTiming(ctx, x, y, w, h) {
  const bx = x + 12, bw = w - 24, by = Math.round(y + h / 2 - 6), bh = 12;
  const zone = (d0, d1, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(bx + bw * (0.5 - d1)), by, Math.round(bw * (d1 - d0)), bh); ctx.fillRect(Math.round(bx + bw * (0.5 + d0)), by, Math.round(bw * (d1 - d0)), bh); };
  ctx.fillStyle = '#16121e'; ctx.fillRect(bx, by, bw, bh);
  zone(0.15, 0.32, '#3a2e58'); zone(0.045, 0.15, '#7464c0'); zone(0, 0.045, '#ffd27a');
  ctx.fillStyle = '#e8e2ff'; ctx.fillRect(bx, by - 1, bw, 1); ctx.fillRect(bx, by + bh, bw, 1);
  const m = Math.min(1, B.mark); const mx = Math.round(bx + bw * m);
  const blink = B.stopped && Math.floor(game.time * 16) % 2 === 0;
  ctx.fillStyle = blink ? '#ffd27a' : '#ffffff'; ctx.fillRect(mx - 1, by - 4, 2, bh + 8); ctx.fillRect(mx - 2, by - 5, 4, 1); ctx.fillRect(mx - 2, by + bh + 4, 4, 1);
}
