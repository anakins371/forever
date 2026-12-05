// HUD — level/HP/energy/XP/power/coins, MISSÃO ATUAL, boss bar, banners (mission complete,
// new clue), level-up card, tutorial hints, pause + menu buttons.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { icon } from './icons.js';
import { esc } from '../core/util.js';
import { maxHp, maxEnergy, xpToNext, power } from '../systems/progression.js';
import { objectiveText } from '../systems/quests.js';
import { QUESTS } from '../data/quests.js';
import { portraitURL } from '../art/sprites.js';

let root, els = {}, boss = null, hintTimer = 0, bannerQ = [], bannerBusy = false;
const lastVals = {};

export const hud = {
  init() {
    root = document.getElementById('hud');
    root.innerHTML = `
      <div class="hud-tl">
        <div class="hud-por"><i></i><span class="lv">NV 1</span></div>
        <div class="hud-bars">
          <div class="bar hp"><b></b><i></i><span></span></div>
          <div class="bar en"><i></i><span></span></div>
          <div class="bar xp"><i></i></div>
          <div class="hud-meta"><span class="pw">POWER <b>10</b></span><span class="coins"><em></em><b>0</b></span></div>
        </div>
      </div>
      <div class="hud-tr">
        <button class="hud-ico menu" aria-label="Menu">${icon('bag')}</button>
        <button class="hud-ico pause" aria-label="Pausar">${icon('pause')}</button>
      </div>
      <div class="hud-quest hidden"><div class="qk">MISSÃO ATUAL</div><div class="qn"></div><div class="qt"></div></div>
      <div class="hud-boss hidden"><div class="bn"></div><div class="bar boss"><b></b><i></i></div></div>
      <div class="hud-hint hidden"></div>
      <div class="hud-banner"></div>
      <div class="hud-lvup"></div>
      <div class="hud-save"></div>`;
    const $ = (s) => root.querySelector(s);
    els = { lv: $('.hud-por .lv'), por: $('.hud-por i'), hp: $('.bar.hp i'), hpb: $('.bar.hp b'), hpt: $('.bar.hp span'), en: $('.bar.en i'), ent: $('.bar.en span'), xp: $('.bar.xp i'), pw: $('.pw b'), coins: $('.coins b'),
      quest: $('.hud-quest'), qn: $('.qn'), qt: $('.qt'), boss: $('.hud-boss'), bn: $('.bn'), bhp: $('.bar.boss i'), bhpb: $('.bar.boss b'), hint: $('.hud-hint'), banner: $('.hud-banner'), lvup: $('.hud-lvup'), save: $('.hud-save') };
    $('.hud-ico.pause').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); events.emit('ui-pause'); });
    $('.hud-ico.menu').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); events.emit('ui-menu'); });
    events.on('quest', (q) => { this.refreshQuest(); if (q.kind === 'start') this.pulseQuest(); if (q.kind === 'done') this.banner('MISSÃO CONCLUÍDA', QUESTS[q.id].name, rewardText(q.reward), 'quest'); });
    events.on('levelup', ({ level }) => this.levelUp(level));
    events.on('clue', () => this.refreshQuest());
    events.on('saved', ({ reason }) => { if (reason !== 'silent') this.saveIcon(); });
  },
  show(v) { root.classList.toggle('hidden', !v); if (v) { this.refreshQuest(); const u = portraitURL('gui'); if (u) els.por.style.backgroundImage = `url(${u})`; } },
  refreshQuest() {
    if (!game.data) return; const id = game.data.tracked; const t = id ? objectiveText(id) : game.data.freeObjective;
    els.quest.classList.toggle('hidden', !t);
    if (t) { els.qn.textContent = id ? QUESTS[id].name : (game.data.freeTitle || ''); els.qt.textContent = t; }
  },
  pulseQuest() { els.quest.classList.remove('pulse'); void els.quest.offsetWidth; els.quest.classList.add('pulse'); },
  update() {
    if (!game.data || !game.player || root.classList.contains('hidden')) return;
    const P = game.player, d = game.data.player;
    const set = (k, v, fn) => { if (lastVals[k] !== v) { lastVals[k] = v; fn(v); } };
    const mh = maxHp(), me = maxEnergy(), hp = Math.max(0, Math.round(P.hp)), en = Math.round(P.energy);
    set('hp', hp + '/' + mh, () => { els.hp.style.transform = `scaleX(${hp / mh})`; els.hpb.style.transform = `scaleX(${hp / mh})`; els.hpt.textContent = `HP ${hp}/${mh}`; root.classList.toggle('low', hp / mh < 0.3); });
    set('en', en + '/' + me, () => { els.en.style.transform = `scaleX(${en / me})`; els.ent.textContent = `ENERGIA ${en}`; });
    set('xp', d.xp + '/' + d.level, () => { els.xp.style.transform = `scaleX(${d.xp / xpToNext(d.level)})`; });
    set('lv', d.level, (v) => (els.lv.textContent = 'NV ' + v));
    set('pw', power(), (v) => (els.pw.textContent = v));
    set('coins', game.data.money, (v) => (els.coins.textContent = v));
    if (boss) {
      const k = Math.max(0, boss.hp / boss.maxHp);
      set('boss', Math.round(k * 1000), () => { els.bhp.style.transform = `scaleX(${k})`; els.bhpb.style.transform = `scaleX(${k})`; });
      if (boss.dead || boss.remove) this.setBoss(null);
    }
  },
  setBoss(e) {
    boss = e; els.boss.classList.toggle('hidden', !e); lastVals.boss = null;
    if (e) els.bn.innerHTML = `${esc(e.title || e.name)}<small>${e.phase === 2 ? 'FASE 2' : ''}</small>`;
  },
  bossPhase(n) { if (boss) els.bn.querySelector('small').textContent = 'FASE ' + n; els.boss.classList.add('rage'); },
  hint(text, t = 4) {
    clearTimeout(hintTimer); els.hint.innerHTML = text; els.hint.classList.remove('hidden');
    if (t > 0) hintTimer = setTimeout(() => els.hint.classList.add('hidden'), t * 1000);
  },
  hideHint() { clearTimeout(hintTimer); els.hint.classList.add('hidden'); },
  banner(k, title, sub = '', cls = '') { bannerQ.push({ k, title, sub, cls }); if (!bannerBusy) nextBanner(); },
  levelUp(level) {
    const el = els.lvup; el.innerHTML = `<div class="lk">LEVEL UP!</div><div class="lh">NÍVEL ${level}</div><div class="ls">HP +20 · DANO +3 · POWER +10</div>`;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600);
  },
  saveIcon() { els.save.innerHTML = `<i></i>SALVANDO`; els.save.classList.remove('show'); void els.save.offsetWidth; els.save.classList.add('show'); },
  busy: () => bannerBusy,
};
function rewardText(r) { if (!r) return ''; const a = []; if (r.xp) a.push(`+${r.xp} XP`); if (r.money) a.push(`+${r.money} MOEDAS`); return a.join('   '); }
function nextBanner() {
  const b = bannerQ.shift(); if (!b) { bannerBusy = false; return; } bannerBusy = true;
  const el = els.banner; el.className = 'hud-banner ' + b.cls; el.innerHTML = `<div class="bk">${esc(b.k)}</div><div class="bt">${esc(b.title)}</div>${b.sub ? `<div class="bs">${esc(b.sub)}</div>` : ''}`;
  void el.offsetWidth; el.classList.add('show');
  setTimeout(() => { el.classList.remove('show'); setTimeout(nextBanner, 450); }, 2600);
}
