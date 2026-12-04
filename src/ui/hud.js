// HUD — HP / energy / XP, level, Power Level, money, objective, region card, boss bar, combo counter, quick buttons.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { stats, xpToNext } from '../systems/progression.js';
import { currentObjectives } from '../systems/quests.js';
import { fmt, esc } from '../core/util.js';
import { input } from '../core/input.js';
import { icon } from './icons.js';

let root, els = {}, regionT = 0, objKey = '', bossRef = null, tick = 0;
const set = (el, frac) => { el.style.transform = `scaleX(${Math.max(0, Math.min(1, frac))})`; };

export const hud = {
  init() {
    root = document.getElementById('hud');
    root.innerHTML = `
      <div class="hud-tl">
        <div class="hud-portrait" style="background-image:url(assets/img/gui_neutral.webp)"><span class="lv">NV 1</span></div>
        <div class="hud-bars">
          <div class="bar hp"><b></b><i></i><span></span></div>
          <div class="bar en"><i></i><span></span></div>
          <div class="bar xp"><i></i></div>
          <div class="hud-power"><span>PODER <b class="pw">0</b></span><span class="hud-money">R$ <b class="mn">0</b></span></div>
        </div>
      </div>
      <div class="hud-tr">
        <div class="hud-ico" data-a="clues" title="Investigação">${icon('search')}<i class="dot hidden"></i></div>
        <div class="hud-ico" data-a="map" title="Mapa">${icon('map')}</div>
        <div class="hud-ico" data-a="menu" title="Menu">${icon('bag')}<i class="dot hidden"></i></div>
        <div class="hud-ico" data-a="pause" title="Pausa">${icon('pause')}</div>
      </div>
      <div class="hud-obj"></div>
      <div class="hud-region"><div class="n"></div><div class="s"></div><div class="p"></div></div>
      <div class="boss-bar hidden"><div class="n"></div><div class="bar"><b></b><i></i></div><div class="pips"></div></div>
      <div class="combo"><span class="cn">0</span><small>COMBO</small></div>`;
    const q = (s) => root.querySelector(s);
    els = { lv: q('.lv'), hp: q('.bar.hp i'), hpT: q('.bar.hp b'), hpS: q('.bar.hp span'), en: q('.bar.en i'), enS: q('.bar.en span'), xp: q('.bar.xp i'), pw: q('.pw'), mn: q('.mn'), obj: q('.hud-obj'), reg: q('.hud-region'), boss: q('.boss-bar'), bossN: q('.boss-bar .n'), bossHp: q('.boss-bar .bar i'), bossT: q('.boss-bar .bar b'), pips: q('.boss-bar .pips'), combo: q('.combo'), cn: q('.combo .cn'), dotC: q('[data-a=clues] .dot'), dotM: q('[data-a=menu] .dot') };
    root.querySelectorAll('.hud-ico').forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); input._press(b.dataset.a); setTimeout(() => input._release(b.dataset.a), 60); }));
    events.on('quests-updated', () => (objKey = ''));
    events.on('clue', () => this.dots()); events.on('levelup', () => this.dots()); events.on('skills', () => this.dots()); events.on('stats', () => this.dots());
  },
  show(v) { root.classList.toggle('hidden', !v); if (v) { this.dots(); objKey = ''; } },
  dots() {
    if (!game.data) return; const d = game.data;
    els.dotC.classList.toggle('hidden', !Object.values(d.clues).some((c) => c.isNew));
    els.dotM.classList.toggle('hidden', !(d.player.attrPoints > 0 || (d.player.skillPoints > 0 && d.flags.skillsUnlocked)));
  },
  update(dt) {
    if (!game.data || !game.player || root.classList.contains('hidden')) return;
    const P = game.player, d = game.data.player; tick++;
    const s = stats();
    set(els.hp, P.hp / s.maxHp); set(els.hpT, P.hp / s.maxHp); set(els.en, P.energy / s.maxEn);
    if (tick % 6 === 0) {
      els.hpS.textContent = `${Math.ceil(P.hp)} / ${s.maxHp}`; els.enS.textContent = `${Math.floor(P.energy)} / ${s.maxEn}`;
      set(els.xp, d.level >= 30 ? 1 : d.xp / xpToNext(d.level)); els.lv.textContent = 'NV ' + d.level; els.pw.textContent = fmt(s.power); els.mn.textContent = fmt(game.data.money);
      const objs = currentObjectives(); const key = JSON.stringify(objs);
      if (key !== objKey) { objKey = key; els.obj.innerHTML = objs.slice(0, 2).map((o) => `<div class="t">${o.main ? 'Missão' : 'Secundária'} · ${esc(o.title)}</div><div class="o">${esc(o.text)}${o.prog ? ` <span class="gold">${o.prog}</span>` : ''}</div>`).join(''); }
    }
    // combo
    const c = P.comboCount || 0; els.combo.classList.toggle('show', c >= 3); if (c >= 3) els.cn.textContent = c + '×';
    // region card
    if (regionT > 0) { regionT -= dt; if (regionT <= 0) els.reg.classList.remove('show'); }
    // boss
    if (bossRef) {
      const b = bossRef; set(els.bossHp, b.hp / b.maxHp); set(els.bossT, b.hp / b.maxHp);
      const n = b.B.phases.length; if (els.pips.children.length !== n) els.pips.innerHTML = '<i></i>'.repeat(n);
      [...els.pips.children].forEach((p, i) => p.classList.toggle('on', i <= b.phase));
      if (b.dead || b.remove) this.hideBoss();
    }
  },
  showRegion(def) {
    els.reg.querySelector('.n').textContent = def.name; els.reg.querySelector('.s').textContent = def.sub || '';
    const pw = game.player ? stats().power : 0;
    els.reg.querySelector('.p').innerHTML = def.power ? `PODER RECOMENDADO <b>${def.power}</b>${pw < def.power * 0.85 ? ' <span class="red">⚠ PERIGOSO</span>' : ''}` : '';
    els.reg.classList.add('show'); regionT = 4;
  },
  showBoss(b) { bossRef = b; els.boss.classList.remove('hidden'); els.bossN.innerHTML = `<small>${esc(b.B.rank || b.B.title)}</small>${esc(b.B.name)} · NV ${b.B.level}`; els.pips.innerHTML = ''; },
  hideBoss() { bossRef = null; els.boss?.classList.add('hidden'); },
};
