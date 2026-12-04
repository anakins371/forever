// MENUS & SCREENS — title, save slots, pause, inventory, status, skills, map, investigation board, missions,
// skins, collections, settings (+ HUD editor), shop, level-up, victory, death, memories, credits, loading.
import { game } from '../core/game.js';
import { events } from '../core/events.js';
import { S } from '../core/state.js';
import { input, showControls, setEditMode, setLayoutPreset, scaleSelected, getEditSel, applyLayout } from '../core/input.js';
import { setSetting, applyQualityPreset, saveSettings, applySettings } from '../core/settings.js';
import { listSlots, deleteSlot, autosave } from '../core/save.js';
import { sfx, playMusic, applyVolumes, initAudio } from '../core/audio.js';
import { esc, fmt } from '../core/util.js';
import { ITEMS, RARITY, RARITY_KEY, SLOT_NAMES, STAT_NAMES } from '../data/items.js';
import { SKILLS, SKILL_CATS } from '../data/skills.js';
import { CLUES, DEDUCTIONS, HIERARCHY, COLLECTIBLES, COLLECTION_REWARDS } from '../data/clues.js';
import { QUESTS } from '../data/quests.js';
import { REGIONS, REGION_LINKS } from '../data/regions.js';
import { GUI_SKINS } from '../data/characters.js';
import { DIFF } from '../systems/combat.js';
import { stats, ATTRS, spendAttr, canLearn, learn, equipSkill, rank, xpToNext, MAX_LEVEL } from '../systems/progression.js';
import { findItem, itemStats, equip, isEquipped, useItem, shopStock, buy, sell, upgrade, upgradeCost, itemValue } from '../systems/inventory.js';
import { tryDeduction, deductionHint, collectionCount } from '../systems/investigation.js';
import { objProgress } from '../systems/quests.js';
import { SKINS, setSkin } from '../systems/skins.js';
import { spriteToDataURL } from '../art/sprites.js';
import { isHeroLook, heroPreview } from '../art/hd.js';
import { toast } from './toast.js';
import { newGame, continueGame, travel, toTitle } from '../systems/flow.js';

const ov = () => document.getElementById('overlay');
const stack = [];
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const on = (root, sel, ev, fn) => root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => { e.stopPropagation(); fn(el, e); }));
const tap = (root, sel, fn) => on(root, sel, 'click', (el, e) => { sfx('click'); fn(el, e); });
const rk = (r) => RARITY_KEY[r || 0];
const fmtTime = (s) => { s = Math.floor(s); const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60); return `${hh}h${String(mm).padStart(2, '0')}`; };

function screen(cls, { menu = true, state = S.MENU } = {}) {
  const el = document.createElement('div'); el.className = 'scr ' + cls; ov().appendChild(el);
  let pushed = false; if (menu) pushed = game.state.push(state);
  if (pushed) showControls(false);
  const s = { el, pushed, state, closed: false, close() { if (s.closed) return; s.closed = true; el.remove(); const i = stack.indexOf(s); if (i >= 0) stack.splice(i, 1); if (pushed) { game.state.pop(state); if (game.state.playerControl) showControls(true); } input.clearAll(); s.onClose?.(); } };
  stack.push(s); return s;
}
export function closeAllScreens() { for (const s of [...stack]) s.close(); ov().innerHTML = ''; }

export function confirmBox(text, yes = 'SIM', no = 'CANCELAR', danger = false) {
  return new Promise((res) => {
    const m = h(`<div class="modal-bg"><div class="modal panel"><p>${text}</p><div class="row"><button class="btn sm" data-n>${no}</button><button class="btn sm ${danger ? 'danger' : 'primary'}" data-y>${yes}</button></div></div></div>`);
    ov().appendChild(m); m.style.pointerEvents = 'auto';
    tap(m, '[data-y]', () => { m.remove(); res(true); }); tap(m, '[data-n]', () => { m.remove(); res(false); });
  });
}
function infoBox(title, text, btn = 'OK') { return new Promise((res) => { const m = h(`<div class="modal-bg"><div class="modal panel"><h3>${title}</h3><p>${text}</p><div class="row"><button class="btn sm primary">${btn}</button></div></div></div>`); ov().appendChild(m); tap(m, '.btn', () => { m.remove(); res(); }); }); }

// ================================================================ LOADING / ANALYZING
let loadEl = null;
export function showLoading(text = 'CARREGANDO...') { hideLoading(); loadEl = h(`<div class="scr loading"><div class="heart"></div><div class="t">${esc(text)}</div></div>`); ov().appendChild(loadEl); }
export function hideLoading() { loadEl?.remove(); loadEl = null; }
export function showAnalyzing() {
  const el = h(`<div class="scr loading"><div class="heart"></div><div class="t">ANALISANDO DISPOSITIVO...</div><div class="bar"><i style="transform:scaleX(0)"></i></div><div class="small muted r"></div></div>`); ov().appendChild(el);
  return { progress(p) { el.querySelector('.bar i').style.transform = `scaleX(${p})`; }, result(t) { el.querySelector('.r').textContent = t; }, close() { el.remove(); } };
}

// ================================================================ TITLE
export function showTitle() {
  closeAllScreens();
  const slots = listSlots().filter((s) => s.meta && !s.meta.corrupt).sort((a, b) => b.meta.time - a.meta.time); const last = slots[0];
  const s = screen('title-scr', { menu: false });
  s.el.innerHTML = `
    <div class="title-left">
      <img class="title-logo" src="assets/img/logo.webp" alt="Forever Together">
      <div class="title-menu">
        <button class="btn primary" data-a="continue" ${last ? '' : 'disabled'}>Continuar${last ? ` <span class="tiny muted">· CAP ${last.meta.chapter} · NV ${last.meta.level}</span>` : ''}</button>
        <button class="btn" data-a="new">Novo Jogo</button>
        <button class="btn" data-a="load" ${slots.length ? '' : 'disabled'}>Carregar</button>
        <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:4px">
          ${[['inv', 'Inventário'], ['skills', 'Habilidades'], ['map', 'Mapa'], ['clues', 'Investigação'], ['skins', 'Skins'], ['cols', 'Coleções']].map(([k, n]) => `<button class="btn sm" data-tab="${k}" ${last ? '' : 'disabled'}>${n}</button>`).join('')}
          <button class="btn sm" data-a="settings">Config.</button><button class="btn sm" data-a="exit">Sair</button>
        </div>
      </div>
    </div>
    <img class="title-hero" src="assets/img/hero.webp" alt="">
    <div class="title-quote">"Alguns finais são, na verdade,<br>novos começos."</div>
    <div class="ver">v1.0 · FOREVER TOGETHER</div>`;
  const first = () => initAudio();
  tap(s.el, '[data-a=continue]', async () => { first(); if (last) await continueGame(last.n); });
  tap(s.el, '[data-a=new]', () => { first(); showSlots('new'); });
  tap(s.el, '[data-a=load]', () => { first(); showSlots('load'); });
  tap(s.el, '[data-a=settings]', () => { first(); openMenu('settings', { fromTitle: true }); });
  tap(s.el, '[data-a=exit]', async () => { const app = window.Capacitor?.Plugins?.App; if (app?.exitApp) { if (await confirmBox('Sair do jogo?', 'SAIR')) app.exitApp(); } else infoBox('SAIR', 'Seu progresso é salvo automaticamente. Pode fechar o app ou a aba com segurança. 💗'); });
  tap(s.el, '[data-tab]', async (b) => { first(); if (last && await continueGame(last.n)) setTimeout(() => openMenu(b.dataset.tab), 200); });
}

// ================================================================ SAVE SLOTS
function showSlots(mode) {
  const s = screen('dim', { menu: false });
  const render = () => {
    const slots = listSlots();
    s.el.innerHTML = `<div class="menu-wrap"><div class="menu-head"><h2>${mode === 'new' ? 'Novo Jogo — Escolha um Slot' : 'Carregar Jogo'}</h2><button class="btn sm" data-x>VOLTAR</button></div>
      <div class="slots">${slots.map(({ n, meta }) => meta && !meta.corrupt ? `<div class="saveslot panel" data-n="${n}"><div class="sn">SLOT ${n}${meta.completed ? ' · ✔ HISTÓRIA COMPLETA' : ''}</div><div class="sc">Capítulo ${meta.chapter} · ${esc(meta.regionName || '')}</div><div class="small">Nível ${meta.level} · Poder ${meta.power || '—'} · ${DIFF[meta.difficulty]?.name || meta.difficulty}</div><div class="small muted">⏱ ${fmtTime(meta.playtime)} · ${new Date(meta.time).toLocaleString('pt-BR')}</div><div class="spacer"></div><div class="row"><button class="btn sm danger" data-del="${n}">APAGAR</button></div></div>` : `<div class="saveslot panel empty" data-n="${n}"><div class="sn">SLOT ${n}</div><div class="sc">${meta?.corrupt ? 'Save corrompido' : 'Vazio'}</div></div>`).join('')}</div>
      <p class="small muted" style="margin-top:10px">O jogo salva automaticamente após missões, chefes, capítulos, viagens e quando o app vai para segundo plano.</p></div>`;
    tap(s.el, '[data-x]', () => s.close());
    on(s.el, '[data-del]', 'click', async (b) => { const n = +b.dataset.del; if (await confirmBox(`Apagar o SLOT ${n}? <b class="red">Isso não pode ser desfeito.</b>`, 'APAGAR', 'CANCELAR', true) && await confirmBox('Tem certeza absoluta?', 'SIM, APAGAR', 'NÃO', true)) { deleteSlot(n); toast('Slot apagado', 'red'); render(); } });
    tap(s.el, '.saveslot', async (el, e) => {
      if (e.target.closest('[data-del]')) return; const n = +el.dataset.n; const meta = listSlots()[n - 1].meta;
      if (mode === 'load') { if (meta && !meta.corrupt) { s.close(); await continueGame(n); } return; }
      if (meta && !(await confirmBox(`O SLOT ${n} já tem um jogo (Capítulo ${meta.chapter}). Começar um novo jogo vai <b class="red">substituir</b> esse progresso.`, 'SUBSTITUIR', 'CANCELAR', true))) return;
      const diff = await pickDifficulty(); if (!diff) return; s.close(); await newGame(n, diff);
    });
  };
  render();
}
function pickDifficulty() {
  return new Promise((res) => {
    const m = h(`<div class="modal-bg"><div class="modal panel" style="width:min(92vw,620px)"><h3>Dificuldade</h3><div class="col">${Object.entries(DIFF).map(([k, d]) => `<div class="list-item" data-d="${k}"><div class="ic">${k === 'NORMAL' ? '🙂' : k === 'DIFICIL' ? '😤' : '💀'}</div><div><div class="tt">${d.name}</div><div class="ds">${d.desc}</div></div></div>`).join('')}</div><div class="row"><button class="btn sm" data-n>VOLTAR</button></div><p class="small muted">Dificuldade muda a IA, o dano, os padrões dos chefes e os recursos — não só a vida dos inimigos.</p></div></div>`);
    ov().appendChild(m); tap(m, '[data-d]', (el) => { m.remove(); res(el.dataset.d); }); tap(m, '[data-n]', () => { m.remove(); res(null); });
  });
}

// ================================================================ PAUSE
export function openPause() {
  if (game.state.has(S.PAUSED) || game.state.has(S.MENU)) return;
  const s = screen('dim', { state: S.PAUSED }); if (!s.pushed) { s.close(); return; }
  game.paused = true; s.onClose = () => (game.paused = false);
  const d = game.data;
  s.el.innerHTML = `<div class="modal-bg" style="background:transparent"><div class="modal panel"><h3>⏸ PAUSA</h3><p class="small muted">Capítulo ${d.chapter} · ${esc(game.region.def.name)} · ⏱ ${fmtTime(d.stats.playtime)}</p>
    <div class="col"><button class="btn primary" data-a="resume">Continuar</button><button class="btn" data-a="menu">Menu</button><button class="btn" data-a="save">Salvar Agora</button><button class="btn" data-a="settings">Configurações</button><button class="btn danger" data-a="title">Voltar ao Título</button></div></div></div>`;
  tap(s.el, '[data-a=resume]', () => s.close());
  tap(s.el, '[data-a=menu]', () => { s.close(); openMenu('inv'); });
  tap(s.el, '[data-a=settings]', () => { s.close(); openMenu('settings'); });
  tap(s.el, '[data-a=save]', () => { if (game.state.base !== S.EXPLORATION) { toast('Não é possível salvar durante uma luta.', 'red'); return; } autosave('manual', true); });
  tap(s.el, '[data-a=title]', async () => { if (await confirmBox('Voltar ao título? O jogo será salvo antes.', 'VOLTAR')) { if (game.state.base === S.EXPLORATION) autosave('manual', true); toTitle(); } });
}

// ================================================================ MAIN MENU (tabs)
const TABS = [['inv', 'Inventário'], ['status', 'Atributos'], ['skills', 'Habilidades'], ['map', 'Mapa'], ['clues', 'Investigação'], ['quests', 'Missões'], ['skins', 'Skins'], ['cols', 'Coleções'], ['settings', 'Config.']];
export function openMenu(tab = 'inv', opt = {}) {
  if (stack.some((s) => s.isMain)) return;
  const s = screen('dim'); if (!s.pushed && game.state.base !== S.TITLE) { s.close(); return; }
  s.isMain = true; const fromTitle = opt.fromTitle || !game.data;
  const tabs = fromTitle ? [['settings', 'Configurações']] : TABS;
  let cur = tab;
  const draw = () => {
    s.el.innerHTML = `<div class="menu-wrap"><div class="menu-head"><h2>${tabs.find((t) => t[0] === cur)?.[1] || ''}</h2>${game.data ? `<span class="small gold">R$ ${fmt(game.data.money)}</span>` : ''}<button class="btn sm" data-x>FECHAR ✕</button></div>
      <div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === cur ? 'on' : ''}" data-t="${k}">${n}${k === 'status' && game.data?.player.attrPoints ? ' •' : ''}${k === 'skills' && game.data?.player.skillPoints && game.data.flags.skillsUnlocked ? ' •' : ''}</button>`).join('')}</div>
      <div class="menu-body"></div></div>`;
    tap(s.el, '[data-x]', () => s.close());
    tap(s.el, '[data-t]', (b) => { cur = b.dataset.t; draw(); });
    const body = s.el.querySelector('.menu-body');
    ({ inv: tabInventory, status: tabStatus, skills: tabSkills, map: tabMap, clues: tabClues, quests: tabQuests, skins: tabSkins, cols: tabCollections, settings: tabSettings })[cur](body, { redraw: draw, close: () => s.close(), screen: s });
  };
  draw(); return s;
}

// ---------------------------------------------------------------- inventory
function itemSlotHTML(it, sel) {
  const b = ITEMS[it.id]; const eq = isEquipped(it);
  return `<div class="slot r-${rk(it.rarity)} ${sel ? 'sel' : ''}" data-u="${it.uid}">${b.icon}${eq ? '<span class="e">E</span>' : ''}${it.qty > 1 ? `<span class="q">×${it.qty}</span>` : ''}${it.plus ? `<span class="q">+${it.plus}</span>` : ''}${it.isNew ? '<span class="e" style="color:var(--pink)">•</span>' : ''}</div>`;
}
function statLines(it) {
  const b = ITEMS[it.id]; const st = itemStats(it); const cur = findItem(game.data.player.equip[b.type]); const cs = cur && cur !== it ? itemStats(cur) : null;
  return Object.entries(st).map(([k, v]) => { const pct = ['crit', 'critDmg', 'spd'].includes(k); const show = pct ? `${(v * 100).toFixed(1)}%` : v; let diff = ''; if (cs) { const dv = v - (cs[k] || 0); if (Math.abs(dv) > 0.0001) diff = ` <span class="${dv > 0 ? 'up' : 'down'}">${dv > 0 ? '▲' : '▼'}${pct ? (Math.abs(dv) * 100).toFixed(1) + '%' : Math.abs(Math.round(dv))}</span>`; } return `<div class="stat-row"><span>${STAT_NAMES[k] || k}</span><b>${show}${diff}</b></div>`; }).join('');
}
function tabInventory(body, ctx) {
  const d = game.data; let filter = ctx.filter || 'all'; let sel = d.inventory[0]?.uid;
  const F = { all: 'Tudo', gear: 'Equip.', consumable: 'Consumíveis', quest: 'Missão' };
  const list = () => d.inventory.filter((it) => { const t = ITEMS[it.id].type; return filter === 'all' || (filter === 'gear' ? !['consumable', 'quest'].includes(t) : t === filter); });
  const render = () => {
    const L = list(); if (!L.find((i) => i.uid === sel)) sel = L[0]?.uid; const it = findItem(sel);
    body.innerHTML = `<div class="col grow"><div class="row">${Object.entries(F).map(([k, n]) => `<button class="tab ${k === filter ? 'on' : ''}" data-f="${k}">${n}</button>`).join('')}</div>
      <div class="row small muted">${Object.entries(SLOT_NAMES).map(([k, n]) => { const e = findItem(d.player.equip[k]); return `<span class="tag ${e ? 'c-' + rk(e.rarity) : ''}">${n}: ${e ? ITEMS[e.id].icon : '—'}</span>`; }).join(' ')}</div>
      <div class="scroll grow"><div class="grid">${L.map((i) => itemSlotHTML(i, i.uid === sel)).join('') || '<p class="muted">Vazio.</p>'}</div></div></div>
      <div class="detail panel scroll">${it ? itemDetail(it) : '<p class="muted">Selecione um item.</p>'}</div>`;
    tap(body, '[data-f]', (b) => { filter = b.dataset.f; render(); });
    tap(body, '.slot', (el) => { sel = el.dataset.u; const x = findItem(sel); if (x) x.isNew = false; render(); });
    tap(body, '[data-act=equip]', () => { equip(findItem(sel)); render(); });
    tap(body, '[data-act=use]', () => { if (!useItem(findItem(sel))) toast('Não precisa disso agora.', ''); render(); });
  };
  render();
}
function itemDetail(it) {
  const b = ITEMS[it.id]; const gear = ['weapon', 'jacket', 'gloves', 'shoes', 'acc'].includes(b.type);
  return `<div style="font-size:34px">${b.icon}</div><h3 class="c-${rk(it.rarity)}" style="text-transform:none;letter-spacing:0">${esc(b.name)}${it.plus ? ' +' + it.plus : ''}</h3>
    ${gear ? `<div class="small"><span class="tag c-${rk(it.rarity)}">${RARITY[it.rarity]}</span> <span class="tag">${SLOT_NAMES[b.type]}</span> <span class="tag">NV ${it.lvl}</span></div>` : `<div class="small"><span class="tag">${b.type === 'quest' ? 'ITEM DE MISSÃO' : 'CONSUMÍVEL'}</span></div>`}
    <p class="small" style="margin-top:6px">${esc(b.desc || '')}</p>${gear ? statLines(it) : ''}
    ${b.speed ? `<div class="stat-row"><span>Velocidade de ataque</span><b>${b.speed}×</b></div>` : ''}
    <div class="row" style="margin-top:8px">${gear ? `<button class="btn sm primary" data-act="equip">${isEquipped(it) ? 'DESEQUIPAR' : 'EQUIPAR'}</button>` : ''}${b.type === 'consumable' ? '<button class="btn sm primary" data-act="use">USAR</button>' : ''}</div>`;
}

// ---------------------------------------------------------------- status / attributes
function tabStatus(body) {
  const render = () => {
    const d = game.data.player; const s = stats();
    body.innerHTML = `<div class="col grow scroll"><div class="row"><h3 style="margin:0">Nível ${d.level}</h3><span class="small muted">XP ${fmt(d.xp)} / ${d.level >= MAX_LEVEL ? 'MÁX' : fmt(xpToNext(d.level))}</span><span class="spacer"></span><span class="tag gold">PONTOS: ${d.attrPoints}</span></div>
      ${Object.entries(ATTRS).map(([k, A]) => `<div class="list-item"><div class="ic">${A.icon}</div><div class="grow"><div class="tt">${A.name} <b class="gold">${d.attrs[k]}</b></div><div class="ds">${A.desc}</div></div><button class="btn sm ${d.attrPoints ? 'primary' : ''}" data-k="${k}" ${d.attrPoints ? '' : 'disabled'}>+</button></div>`).join('')}</div>
      <div class="detail panel scroll"><h3>Status</h3>
      ${[['Poder', fmt(s.power)], ['HP Máximo', s.maxHp], ['Energia', s.maxEn], ['Ataque', s.atk], ['Defesa', s.def + ` (−${Math.round(s.def / (s.def + 60) * 100)}% dano)`], ['Crítico', (s.crit * 100).toFixed(1) + '%'], ['Dano Crítico', Math.round(s.critDmg * 100) + '%'], ['Velocidade', Math.round(s.speed)], ['Regen. Energia', s.enRegen.toFixed(1) + '/s'], ['Recarga Esquiva', s.dodgeCd.toFixed(2) + 's'], ['Janela de Parry', Math.round(s.parryWin * 1000) + 'ms']].map(([a, b]) => `<div class="stat-row"><span>${a}</span><b>${b}</b></div>`).join('')}
      <p class="small muted" style="margin-top:8px">Mortes: ${game.data.stats.deaths} · Inimigos: ${game.data.stats.kills} · Pistas: ${Object.keys(game.data.clues).length}</p></div>`;
    tap(body, '[data-k]', (b) => { if (spendAttr(b.dataset.k)) { sfx('levelup'); render(); } });
  };
  render();
}

// ---------------------------------------------------------------- skills
function tabSkills(body) {
  let sel = null;
  const render = () => {
    const d = game.data.player; const unlocked = game.data.flags.skillsUnlocked;
    const S = sel && SKILLS[sel];
    body.innerHTML = `<div class="col grow"><div class="row"><span class="tag gold">PONTOS: ${d.skillPoints}</span><span class="small muted">${unlocked ? 'Escolha um estilo. Não dá para ter tudo — cada ponto conta.' : '🔒 Fale com o Tio Zé no Centro para desbloquear a árvore de habilidades.'}</span></div>
      <div class="tree scroll grow">${SKILL_CATS.map((c) => `<div class="tree-col"><h4>${c}</h4>${Object.entries(SKILLS).filter(([, x]) => x.cat === c).map(([id, x]) => { const r = rank(id); const cl = canLearn(id); const eq = d.slots[0] === id ? '1' : d.slots[1] === id ? '2' : d.ultimate === id ? 'U' : ''; return `<div class="skill ${r ? 'owned' : ''} ${r >= x.max ? 'max' : ''} ${!r && !cl.ok ? 'locked' : ''} ${cl.ok ? 'avail' : ''} ${sel === id ? 'sel' : ''}" data-s="${id}"><div class="si">${x.icon}</div><div class="sn">${x.name}</div><div class="sr">${r}/${x.max}${x.type !== 'passive' ? ' · ' + (x.type === 'ultimate' ? 'ULT' : 'ATIVA') : ''}</div>${eq ? `<span class="eq">${eq}</span>` : ''}</div>`; }).join('')}</div>`).join('')}</div></div>
      <div class="detail panel scroll">${S ? `<div style="font-size:30px">${S.icon}</div><h3>${S.name}</h3><div class="small"><span class="tag">${S.cat}</span> <span class="tag">${S.type === 'passive' ? 'PASSIVA' : S.type === 'ultimate' ? 'ULTIMATE' : 'ATIVA'}</span> <span class="tag">NV ${S.lvl}+</span></div>
        <p class="small" style="margin-top:6px">${S.desc(Math.max(1, rank(sel)))}</p>${rank(sel) < S.max && rank(sel) ? `<p class="small muted">Próximo rank: ${S.desc(rank(sel) + 1)}</p>` : ''}
        ${S.cd ? `<div class="stat-row"><span>Recarga</span><b>${S.cd}s</b></div>` : ''}${S.req ? `<div class="stat-row"><span>Requer</span><b>${SKILLS[S.req].name}</b></div>` : ''}
        <div class="row" style="margin-top:8px">${(() => { const c = canLearn(sel); return `<button class="btn sm primary" data-learn ${c.ok ? '' : 'disabled'}>${rank(sel) ? 'MELHORAR' : 'APRENDER'}</button>${c.ok ? '' : `<span class="small red">${c.why}</span>`}`; })()}
        ${rank(sel) && S.type === 'active' ? '<button class="btn sm" data-eq="0">SLOT 1</button><button class="btn sm" data-eq="1">SLOT 2</button>' : ''}${rank(sel) && S.type === 'ultimate' ? '<button class="btn sm" data-eq="0">EQUIPAR ULT</button>' : ''}</div>`
        : '<p class="muted">Toque numa habilidade para ver detalhes.</p><p class="small muted">Ativas vão para os botões HAB 1 e HAB 2. A Ultimate carrega lutando, bloqueando e recebendo dano.</p>'}</div>`;
    tap(body, '[data-s]', (el) => { sel = el.dataset.s; render(); });
    tap(body, '[data-learn]', () => { if (learn(sel)) { sfx('skill'); toast(`Aprendido: ${SKILLS[sel].name}`, 'gold'); } render(); });
    tap(body, '[data-eq]', (b) => { equipSkill(sel, +b.dataset.eq); render(); });
  };
  render();
}
export function openSkills() { openMenu('skills'); }

// ---------------------------------------------------------------- map
const FT_SPAWN = { mirante: 'S', centro: 'S' };
function objectiveRegion() {
  const d = game.data, f = d.flags; return ({ 1: 'mirante', 2: f.vilaUnlocked ? 'vila' : 'centro', 3: !(f.jorgeShop && f.zeSkills) ? 'centro' : 'industrial', 4: 'porto', 5: 'distrito', 6: 'subterraneo', 7: 'mansao', 8: 'mirante' })[d.chapter];
}
function tabMap(body, ctx) {
  const d = game.data; const objR = objectiveRegion();
  const ids = Object.keys(REGIONS).filter((k) => !REGIONS[k].hidden);
  const unl = (k) => d.regions[k]?.unlocked; const vis = (k) => d.regions[k]?.visited;
  body.innerHTML = `<div class="map-wrap"><svg class="map-svg" viewBox="0 0 100 100" preserveAspectRatio="none">${REGION_LINKS.map(([a, b]) => { const A = REGIONS[a].mapPos, B = REGIONS[b].mapPos; return `<line x1="${A[0] * 100}" y1="${A[1] * 100}" x2="${B[0] * 100}" y2="${B[1] * 100}" stroke="${unl(a) && unl(b) ? '#8d6bff' : '#2a2836'}" stroke-width=".6" stroke-dasharray="${unl(a) && unl(b) ? '0' : '1.5 1.5'}"/>`; }).join('')}</svg>
    ${ids.map((k) => { const R = REGIONS[k]; return `<div class="map-node ${unl(k) ? 'unl' : 'lock'} ${game.region?.id === k ? 'cur' : ''} ${objR === k ? 'obj' : ''}" data-r="${k}" style="left:${R.mapPos[0] * 100}%;top:${R.mapPos[1] * 100}%"><div class="d" style="position:relative"></div><div class="nm">${unl(k) ? R.name : '???'}</div><div class="pw">${unl(k) ? 'PODER ' + R.power : ''}</div></div>`; }).join('')}
    <div class="small muted" style="position:absolute;left:10px;bottom:8px">◆ você · <span class="gold">◇ objetivo</span> · toque numa região visitada para viajar · Seu poder: <b class="gold">${stats().power}</b></div></div>`;
  tap(body, '[data-r]', async (el) => {
    const k = el.dataset.r; const R = REGIONS[k];
    if (!unl(k)) { toast('Região desconhecida. Investigue para descobrir como chegar.', 'red'); return; }
    if (game.region?.id === k) { toast('Você já está aqui.'); return; }
    if (!vis(k)) { toast('Chegue lá a pé primeiro.', ''); return; }
    if (game.state.base !== S.EXPLORATION) { toast('Não dá para viajar no meio de uma luta.', 'red'); return; }
    if ((d.chapter === 1) || (d.chapter === 8 && !d.flags.epilogo)) { toast('Agora não. Este momento é importante.', 'red'); return; }
    const warn = stats().power < R.power * 0.85 ? `<br><span class="red">⚠ Seu poder (${stats().power}) está abaixo do recomendado (${R.power}).</span>` : '';
    if (await confirmBox(`Viajar para <b>${R.name}</b>?${warn}`, 'VIAJAR')) { ctx.close(); travel(k, FT_SPAWN[k] || '1'); }
  });
}

// ---------------------------------------------------------------- investigation board
function tabClues(body, ctx) {
  const d = game.data; let sel = []; let focus = null;
  const render = () => {
    const ids = Object.keys(d.clues).sort((a, b) => CLUES[a].ch - CLUES[b].ch);
    const used = new Set(Object.keys(d.deductions).flatMap((k) => DEDUCTIONS[k].clues));
    const F = focus && CLUES[focus];
    body.innerHTML = `<div class="col grow">
      <div class="ded-bar panel">${[0, 1, 2].map((i) => `<div class="ded-slot ${sel[i] ? 'f' : ''}">${sel[i] ? CLUES[sel[i]].icon + ' ' + esc(CLUES[sel[i]].name) : 'pista ' + (i + 1)}</div>${i < 2 ? '<span class="ded-plus">+</span>' : ''}`).join('')}
        <button class="btn sm primary" data-a="go" ${sel.length >= 2 ? '' : 'disabled'}>CONECTAR</button><button class="btn sm" data-a="clr">LIMPAR</button><button class="btn sm" data-a="hint">DICA</button>${d.flags.martaHierarquia ? '<button class="btn sm" data-a="hier">HIERARQUIA</button>' : ''}</div>
      <div class="board grow"><div class="board-inner">${ids.map((id, i) => { const C = CLUES[id]; return `<div class="clue ${sel.includes(id) ? 'sel' : ''} ${used.has(id) ? 'used' : ''} ${d.clues[id].isNew ? 'new' : ''}" data-c="${id}" style="--rot:${((i * 37) % 7) - 3}deg"><div class="ci">${C.icon}</div><div class="cn">${esc(C.name)}</div><div class="cl">${esc(C.loc)}</div></div>`; }).join('') || '<p class="muted" style="color:#bba98f">Nenhuma pista ainda. Explore, converse e investigue.</p>'}</div></div></div>
      <div class="detail panel scroll">${F ? `<div style="font-size:28px">${F.icon}</div><h3 style="text-transform:none;letter-spacing:0">${esc(F.name)}</h3><div class="stat-row"><span>Local</span><b>${esc(F.loc)}</b></div><div class="stat-row"><span>Origem</span><b>${esc(F.origin)}</b></div><p class="small" style="margin-top:6px">${esc(F.desc)}</p>
        <div class="small muted">Conexões: ${Object.entries(DEDUCTIONS).filter(([k, D]) => d.deductions[k] && D.clues.includes(focus)).map(([, D]) => D.title).join(', ') || 'nenhuma ainda'}</div>` : '<h3>Como investigar</h3><p class="small">Toque em 2 ou 3 pistas que parecem relacionadas e aperte <b>CONECTAR</b>. Conclusões certas revelam novos lugares e verdades.</p>'}
        <h3 style="margin-top:10px">Conclusões</h3>${Object.keys(d.deductions).map((k) => `<div class="ded-done"><b>${DEDUCTIONS[k].title}</b><br>${esc(DEDUCTIONS[k].result)}</div>`).join('') || '<p class="small muted">Nenhuma ainda.</p>'}</div>`;
    tap(body, '[data-c]', (el) => { const id = el.dataset.c; d.clues[id].isNew = false; focus = id; if (sel.includes(id)) sel = sel.filter((x) => x !== id); else if (sel.length < 3) sel.push(id); render(); events.emit('clue-viewed'); });
    tap(body, '[data-a=clr]', () => { sel = []; render(); });
    tap(body, '[data-a=hint]', () => { const t = d.wrongDeductions >= 2 || d.player.skills.s_detetive ? deductionHint() : 'Tente mais um pouco sozinho. (A dica libera após 2 tentativas erradas.)'; infoBox('DICA', t || 'Nenhuma conclusão pendente agora.'); });
    tap(body, '[data-a=hier]', () => openHierarchy());
    tap(body, '[data-a=go]', async () => {
      const r = tryDeduction(sel);
      if (r.ok) { sel = []; render(); await infoBox('💡 ' + r.D.title, esc(r.D.result) + (r.D.region ? `<br><br><b class="gold">Nova região: ${REGIONS[r.D.region].name}</b>` : ''), 'CONTINUAR'); render(); }
      else toast(r.near ? 'Quase... essas pistas têm relação, mas falta algo.' : 'Essas pistas não se conectam.', r.near ? 'gold' : 'red', 2.6);
    });
  };
  render();
}
export function openHierarchy() {
  return new Promise((res) => {
    const s = screen('dim', { menu: game.state.current !== S.MENU });
    s.el.innerHTML = `<div class="modal-bg" style="background:transparent"><div class="modal panel" style="width:min(90vw,520px)"><h3>O VÉU NEGRO — Hierarquia</h3><div class="col">${HIERARCHY.map((H) => { const bs = [].concat(H.boss || []); const done = bs.length && bs.every((b) => game.data.bosses[b]); return `<div class="list-item ${done ? 'locked' : ''}"><div class="ic">${done ? '✖' : bs.length ? '🎭' : '👥'}</div><div><div class="tt">${H.rank}</div><div class="ds">${game.data.flags.dedValen || H.boss !== 'valen' || game.data.bosses.valen ? esc(H.who) : 'O Anfitrião — identidade desconhecida'}</div></div></div>`; }).join('')}</div><div class="row"><button class="btn sm primary">FECHAR</button></div></div></div>`;
    tap(s.el, '.btn', () => { s.close(); res(); });
  });
}

// ---------------------------------------------------------------- quests
function tabQuests(body, ctx) {
  const d = game.data;
  const group = (type, title) => { const ids = Object.keys(d.quests).filter((k) => QUESTS[k].type === type); if (!ids.length) return ''; return `<h3>${title}</h3>${ids.sort((a, b) => (d.quests[a].state === 'done') - (d.quests[b].state === 'done')).map((k) => { const Q = QUESTS[k], st = d.quests[k]; return `<div class="list-item ${st.state === 'done' ? 'locked' : ''} ${d.tracked === k ? 'sel' : ''}" data-q="${k}"><div class="ic">${st.state === 'done' ? '✔' : type === 'main' ? '♥' : type === 'side' ? '◆' : '✦'}</div><div class="grow"><div class="tt">${esc(Q.title)}</div><div class="ds">${esc(Q.desc)}</div>${st.state === 'active' ? Q.objectives.map((o, i) => `<div class="small ${i < st.step ? 'muted' : i === st.step ? '' : 'muted'}">${i < st.step ? '✔' : i === st.step ? '▸' : '·'} ${esc(o.text.replace(/\s*\(0\/\d+\)/, ''))} ${i === st.step ? `<span class="gold">${objProgress(o, st)}</span>` : ''}</div>`).filter((_, i) => i <= st.step).join('') : ''}</div></div>`; }).join('')}`; };
  body.innerHTML = `<div class="col grow scroll">${group('main', 'Missões Principais')}${group('side', 'Missões Secundárias')}${group('secret', 'Missões Secretas')}<p class="small muted">Toque numa missão secundária para acompanhá-la no HUD.</p></div>`;
  tap(body, '[data-q]', (el) => { const k = el.dataset.q; if (QUESTS[k].type !== 'main' && d.quests[k].state === 'active') { d.tracked = k; events.emit('quests-updated'); ctx.redraw(); } });
}

// ---------------------------------------------------------------- skins
function tabSkins(body, ctx) {
  const d = game.data;
  body.innerHTML = `<div class="col grow scroll"><p class="small muted">Skins são apenas visuais — nenhuma dá vantagem em combate.</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(110px,1fr))">${Object.entries(SKINS).map(([k, S2]) => `<div class="skin-card ${d.player.skin === k ? 'sel' : ''} ${d.skins[k] ? '' : 'locked'}" data-k="${k}"><span class="pv"></span><div class="small"><b>${S2.name}</b></div><div class="tiny muted">${d.skins[k] ? (d.player.skin === k ? 'EQUIPADA' : 'TOQUE PARA USAR') : esc(S2.how)}</div></div>`).join('')}</div></div>`;
  body.querySelectorAll('.skin-card').forEach((c) => { const L = GUI_SKINS[c.dataset.k]; const cv = isHeroLook(L) ? heroPreview(L, 3) : spriteToDataURL(L, 3, 0, 'idle'); c.querySelector('.pv').appendChild(cv); });
  tap(body, '[data-k]', (el) => { if (setSkin(el.dataset.k)) { toast('Skin equipada: ' + SKINS[el.dataset.k].name, 'gold'); ctx.redraw(); } else toast('Bloqueada: ' + SKINS[el.dataset.k].how, 'red', 3); });
}

// ---------------------------------------------------------------- collections
function tabCollections(body) {
  const d = game.data;
  body.innerHTML = `<div class="col grow scroll">${Object.entries(COLLECTION_REWARDS).map(([g, G]) => { const n = collectionCount(g); return `<h3>${G.name} <span class="gold">${n}/${G.total}</span></h3><p class="small muted">Recompensa: ${G.reward}${d.flags[G.flag] ? ' <span class="green">✔ obtida</span>' : ''}</p><div class="col">${Object.entries(COLLECTIBLES).filter(([, C]) => C.group === g).map(([k, C]) => d.collectibles[k] ? `<div class="list-item" data-m="${k}"><div class="ic">${g === 'memoria' ? '📷' : g === 'carta' ? '✉' : '🎭'}</div><div><div class="tt">${esc(C.title)}</div><div class="ds">${esc(C.text.slice(0, 70))}…</div></div></div>` : `<div class="list-item locked"><div class="ic">?</div><div><div class="tt">???</div><div class="ds">Ainda não encontrado.</div></div></div>`).join('')}</div>`; }).join('')}</div>`;
  tap(body, '[data-m]', (el) => showMemory(el.dataset.m));
}

// ---------------------------------------------------------------- settings
function tabSettings(body, ctx) {
  const st = game.settings; let sub = ctx.sub || 'gfx';
  const seg = (k, opts, cur) => `<div class="seg" data-seg="${k}">${opts.map(([v, n]) => `<button data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const tog = (k) => `<div class="toggle ${st[k] ? 'on' : ''}" data-tog="${k}"></div>`;
  const rng = (k, min, max, step) => `<input type="range" data-rng="${k}" min="${min}" max="${max}" step="${step}" value="${st[k]}">`;
  const row = (label, ctl, hint = '') => `<div class="set-row"><label>${label}${hint ? `<span class="muted">${hint}</span>` : ''}</label>${ctl}</div>`;
  const render = () => {
    const pages = {
      gfx: `<div class="mode-pick">${[[false, 'QUALIDADE', 'Personagens e cenários em alta definição, luz dinâmica completa.'], [true, 'DESEMPENHO', 'Resolução menor e menos efeitos: mais FPS e mais bateria.']].map(([v, n, d]) => `<button class="mode-card ${!!st.perfMode === v ? 'on' : ''}" data-perf="${v}"><b>${v ? '⚡' : '✨'} MODO ${n}</b><span>${d}</span></button>`).join('')}</div>` + row('Qualidade', seg('quality', [['BAIXO', 'BAIXO'], ['MEDIO', 'MÉDIO'], ['ALTO', 'ALTO'], ['ULTRA', 'ULTRA']], st.quality), 'Afeta luzes, partículas, chuva, neblina e reflexos.') + row('FPS', seg('fps', [[30, '30'], [60, '60']], st.fps), '30 FPS economiza bateria.') + row('Sombras', tog('shadows')) + row('Partículas', rng('particles', 0.2, 1.5, 0.1)) + row('Efeitos de tela', rng('effects', 0, 1.2, 0.1)) + row('Tremor de tela', rng('screenShake', 0, 1.5, 0.1), 'Moderado por padrão.'),
      ctl: row('Sensibilidade da câmera', rng('sensitivity', 0.3, 2, 0.1)) + row('Inverter câmera', tog('invertCam')) + row('Câmera automática', tog('autoCam'), 'Volta a seguir o Gui sozinha.') + row('Mira automática', tog('autoTarget'), 'Ataques viram para o inimigo mais próximo.') + row('Trava de alvo (lock-on)', tog('lockOn')) + row('Vibração', tog('vibration')) + row('Tamanho dos botões', rng('btnScale', 0.7, 1.4, 0.05)) + row('Opacidade dos controles', rng('ctlOpacity', 0.25, 1, 0.05)) + row('Opacidade do HUD', rng('hudOpacity', 0.3, 1, 0.05)) + row('Layout dos controles', seg('layoutPreset', [['PADRAO', 'PADRÃO'], ['COMPACTO', 'COMPACTO'], ['CUSTOM', 'CUSTOMIZADO']], st.layoutPreset)) + row('Personalizar HUD', '<button class="btn sm primary" data-a="edit">EDITAR LAYOUT</button>', 'Arraste e redimensione cada botão.'),
      aud: row('Música', rng('music', 0, 1, 0.05)) + row('Efeitos sonoros', rng('sfx', 0, 1, 0.05)) + row('Vozes / diálogo', rng('voice', 0, 1, 0.05)),
      game: (game.data ? row('Dificuldade', seg('difficulty', Object.entries(DIFF).map(([k, d]) => [k, d.name]), game.data.difficulty), DIFF[game.data.difficulty].desc) : row('Dificuldade', '<span class="small muted">Escolhida ao iniciar um novo jogo.</span>')) + row('Velocidade do texto', seg('textSpeed', [[0.6, 'LENTA'], [1, 'NORMAL'], [1.8, 'RÁPIDA']], st.textSpeed)) + row('Reanalisar dispositivo', '<button class="btn sm" data-a="bench">ANALISAR</button>', 'Escolhe a melhor qualidade para o seu aparelho.'),
    };
    body.innerHTML = `<div class="col grow"><div class="row">${[['gfx', 'Gráficos'], ['ctl', 'Controles'], ['aud', 'Áudio'], ['game', 'Jogo']].map(([k, n]) => `<button class="tab ${k === sub ? 'on' : ''}" data-sub="${k}">${n}</button>`).join('')}</div><div class="scroll grow panel pad">${pages[sub]}</div></div>`;
    tap(body, '[data-sub]', (b) => { sub = b.dataset.sub; ctx.sub = sub; render(); });
    on(body, '[data-seg] button', 'click', (b) => {
      sfx('click'); const k = b.closest('[data-seg]').dataset.seg; let v = b.dataset.v; if (!isNaN(+v) && v !== '') v = +v;
      if (k === 'quality') applyQualityPreset(v); else if (k === 'layoutPreset') { if (v !== 'CUSTOM') setLayoutPreset(v); else { st.layoutPreset = 'CUSTOM'; saveSettings(); } } else if (k === 'difficulty') { game.data.difficulty = v; toast('Dificuldade: ' + DIFF[v].name, 'gold'); } else setSetting(k, v);
      render();
    });
    tap(body, '[data-perf]', (b) => { const v = b.dataset.perf === 'true'; if (v === !!st.perfMode) return; sfx('click'); if (v) { st.fps = 30; } else if (st.fps < 60) st.fps = 60; setSetting('perfMode', v); toast(v ? '⚡ Modo Desempenho ativado' : '✨ Modo Qualidade ativado', 'gold', 1.8); render(); });
    tap(body, '[data-tog]', (t) => { const k = t.dataset.tog; setSetting(k, !st[k]); render(); });
    on(body, '[data-rng]', 'input', (r) => { const k = r.dataset.rng; setSetting(k, +r.value); if (['music', 'sfx', 'voice'].includes(k)) applyVolumes(); if (k === 'btnScale') applyLayout(); });
    tap(body, '[data-a=edit]', () => { ctx.close(); hudEditor(); });
    tap(body, '[data-a=bench]', async () => { const { analyzeDevice } = await import('../core/device.js'); const a = showAnalyzing(); const r = await analyzeDevice((p) => a.progress(p)); a.result(`Recomendado: ${r.preset}`); applyQualityPreset(r.preset); setTimeout(() => { a.close(); render(); }, 900); });
  };
  render();
}
function hudEditor() {
  const s = screen('', {}); showControls(true); setEditMode(true);
  s.el.style.pointerEvents = 'none';
  const bar = h(`<div class="edit-bar panel"><span class="small"><b>EDITAR HUD</b> · arraste os botões</span>
    <div class="seg"><button data-p="PADRAO">PADRÃO</button><button data-p="COMPACTO">COMPACTO</button></div>
    <span class="small">Tamanho</span><input type="range" min="0.5" max="1.8" step="0.05" value="1" data-sc>
    <button class="btn sm primary" data-ok>CONCLUÍDO</button></div>`);
  s.el.appendChild(bar); bar.style.pointerEvents = 'auto';
  const offSel = (e) => { const id = e.id; const r = bar.querySelector('[data-sc]'); if (id) r.value = game.settings.layout[id]?.s || 1; };
  events.on('edit-select', offSel);
  tap(bar, '[data-p]', (b) => setLayoutPreset(b.dataset.p));
  on(bar, '[data-sc]', 'input', (r) => { if (getEditSel()) scaleSelected(+r.value); else toast('Toque num botão para selecioná-lo.', '', 1.6); });
  tap(bar, '[data-ok]', () => { events.off('edit-select', offSel); setEditMode(false); saveSettings(); s.close(); if (!game.state.playerControl) showControls(false); toast('Layout salvo', 'green'); });
}

// ================================================================ SHOP (Seu Jorge)
export function openShop() {
  const s = screen('dim'); if (!s.pushed) { s.close(); return; }
  let mode = 'buy';
  const render = () => {
    const d = game.data; let content = '';
    if (mode === 'buy') content = shopStock().map((e, i) => { const b = ITEMS[e.id]; return `<div class="list-item"><div class="ic">${b.icon}</div><div class="grow"><div class="tt ${e.gear ? 'c-' + rk(e.rarity) : ''}">${b.name}${e.gear ? ` · NV ${e.lvl} · ${RARITY[e.rarity]}` : ''}</div><div class="ds">${b.desc}</div></div><span class="price">R$ ${e.price}</span><button class="btn sm" data-buy="${i}" ${d.money >= e.price ? '' : 'disabled'}>COMPRAR</button></div>`; }).join('');
    if (mode === 'sell') content = d.inventory.filter((it) => !['quest'].includes(ITEMS[it.id].type) && !ITEMS[it.id].unique).map((it) => `<div class="list-item"><div class="ic">${ITEMS[it.id].icon}</div><div class="grow"><div class="tt c-${rk(it.rarity)}">${ITEMS[it.id].name}${it.qty > 1 ? ' ×' + it.qty : ''}${it.plus ? ' +' + it.plus : ''}</div><div class="ds">${isEquipped(it) ? 'Equipado' : ''}</div></div><span class="price">R$ ${Math.max(1, Math.round(itemValue(it) * 0.4))}</span><button class="btn sm" data-sell="${it.uid}" ${isEquipped(it) ? 'disabled' : ''}>VENDER</button></div>`).join('') || '<p class="muted">Nada para vender.</p>';
    if (mode === 'up') content = d.inventory.filter((it) => ITEMS[it.id].stats).map((it) => `<div class="list-item"><div class="ic">${ITEMS[it.id].icon}</div><div class="grow"><div class="tt c-${rk(it.rarity)}">${ITEMS[it.id].name} ${it.plus ? '+' + it.plus : ''}</div><div class="ds">${Object.entries(itemStats(it)).map(([k, v]) => `${STAT_NAMES[k]} ${['crit', 'critDmg', 'spd'].includes(k) ? (v * 100).toFixed(1) + '%' : v}`).join(' · ')}</div></div>${(it.plus || 0) >= 5 ? '<span class="tag gold">MÁX</span>' : `<span class="price">R$ ${upgradeCost(it)}</span><button class="btn sm" data-up="${it.uid}" ${d.money >= upgradeCost(it) ? '' : 'disabled'}>MELHORAR</button>`}</div>`).join('') || '<p class="muted">Nenhum equipamento.</p>';
    s.el.innerHTML = `<div class="menu-wrap"><div class="menu-head"><h2>Loja do Seu Jorge</h2><span class="gold">R$ ${fmt(d.money)}</span><button class="btn sm" data-x>FECHAR ✕</button></div>
      <div class="tabs">${[['buy', 'Comprar'], ['sell', 'Vender'], ['up', 'Melhorar']].map(([k, n]) => `<button class="tab ${k === mode ? 'on' : ''}" data-m="${k}">${n}</button>`).join('')}</div>
      <div class="scroll col grow">${content}</div>${d.flags.jorgeFriend ? '<p class="small green">Desconto de amigo: −15% em equipamentos.</p>' : ''}<p class="small muted">Sem dinheiro real. Tudo se ganha jogando.</p></div>`;
    tap(s.el, '[data-x]', () => s.close()); tap(s.el, '[data-m]', (b) => { mode = b.dataset.m; render(); });
    const stock = shopStock();
    tap(s.el, '[data-buy]', (b) => { const e = stock[+b.dataset.buy]; if (buy(e)) toast(`Comprado: ${ITEMS[e.id].name}`, 'green'); render(); });
    tap(s.el, '[data-sell]', (b) => { const it = findItem(b.dataset.sell); const v = sell(it); if (v) toast(`Vendido por R$ ${v}`, 'gold'); render(); });
    tap(s.el, '[data-up]', (b) => { const it = findItem(b.dataset.up); if (upgrade(it)) toast(`${ITEMS[it.id].name} +${it.plus}!`, 'gold'); render(); });
  };
  render();
}

// ================================================================ LEVEL UP / VICTORY / DEATH
export function showLevelUp(p) {
  const s = screen('lvlup'); if (!s.pushed) { s.close(); return; }
  const b = p.before, a = p.after || stats();
  s.el.innerHTML = `<div class="box panel"><div class="big">SUBIU DE NÍVEL!</div><div class="lv">Nível ${p.from} → <span>${p.to}</span></div>
    ${b ? [['HP', b.maxHp, a.maxHp], ['Ataque', b.atk, a.atk], ['Defesa', b.def, a.def], ['Poder', b.power, a.power]].map(([n, x, y]) => `<div class="stat-row"><span>${n}</span><b>${x} → <span class="up">${y}</span></b></div>`).join('') : ''}
    <p class="small" style="margin-top:8px">Pontos de atributo: <b class="gold">${game.data.player.attrPoints}</b>${game.data.flags.skillsUnlocked ? ` · Pontos de habilidade: <b class="gold">${game.data.player.skillPoints}</b>` : ''}</p>
    <div class="row" style="justify-content:center"><button class="btn sm" data-c>CONTINUAR</button><button class="btn sm primary" data-d>DISTRIBUIR</button></div></div>`;
  tap(s.el, '[data-c]', () => s.close()); tap(s.el, '[data-d]', () => { s.close(); openMenu('status'); });
}
export function showVictory(name, title, rewards) {
  return new Promise((res) => {
    const s = screen('lvlup', { state: S.VICTORY }); sfx('levelup'); playMusic('romance', 1);
    s.el.innerHTML = `<div class="box panel"><div class="small pink" style="letter-spacing:.3em">${esc(title)}</div><div class="big">${esc(name)} DERROTADO</div><div class="reward-list">${rewards.map((r) => `<div>${r}</div>`).join('')}</div><button class="btn primary">CONTINUAR</button></div>`;
    tap(s.el, '.btn', () => { s.close(); res(); });
  });
}
export function showDeath({ retry, reload, title }) {
  const s = screen('lvlup', { menu: false }); const b = game.currentBoss; const near = game.region.entities.find((e) => e.kind === 'enemy' && !e.dead && e.aggroed);
  const tip = b ? `Fraqueza de ${b.B.name}: ${b.B.weakness}` : near?.D?.tip ? `${near.D.name}: ${near.D.tip}` : 'Bloqueie no instante do golpe para contra-atacar. Esquivar dá invencibilidade por um instante.';
  s.el.style.background = 'radial-gradient(circle,rgba(80,10,20,.6),rgba(0,0,0,.92))';
  s.el.innerHTML = `<div class="box panel"><div class="big" style="background:linear-gradient(180deg,#fff,#e0484f);-webkit-background-clip:text;background-clip:text">VOCÊ CAIU</div><p class="small" style="margin:6px 0 2px">"Levanta. Ela está esperando."</p><p class="small muted">💡 ${esc(tip)}</p>
    <div class="col" style="margin-top:10px"><button class="btn primary" data-r>TENTAR NOVAMENTE</button><button class="btn" data-l>CARREGAR ÚLTIMO SAVE</button><button class="btn danger" data-t>VOLTAR AO TÍTULO</button></div></div>`;
  tap(s.el, '[data-r]', () => { s.close(); retry(); }); tap(s.el, '[data-l]', () => { s.close(); reload(); }); tap(s.el, '[data-t]', () => { s.close(); title(); });
}

// ================================================================ MEMORIES / CREDITS
export function showMemory(id, auto = 0) {
  return new Promise((res) => {
    const C = COLLECTIBLES[id]; if (!C) return res();
    const s = screen('memory', { menu: game.state.playerControl });
    s.el.innerHTML = `<div class="box"><div class="k">${C.group === 'memoria' ? 'MEMÓRIA' : C.group === 'carta' ? 'CARTA ENCONTRADA' : 'SÍMBOLO DO VÉU'}</div><h3>${esc(C.title)}</h3><p>${esc(C.text)}</p><div class="tiny muted" style="margin-top:8px">toque para continuar</div></div>`;
    const done = () => { if (s.closed) return; s.close(); res(); };
    setTimeout(() => s.el.addEventListener('pointerdown', (e) => { e.stopPropagation(); done(); }), 350);
    if (auto) setTimeout(done, auto * 1000);
  });
}
export function showCredits() {
  return new Promise((res) => {
    const s = screen('credits', { menu: false }); playMusic('wedding', 1.5); const d = game.data;
    const n = (t) => `<div class="n">${t}</div>`;
    s.el.innerHTML = `<div class="roll"><h1>Forever Together</h1>${n('Uma história sobre Gui e Fê')}
      <h4>ESTRELANDO</h4>${n('Gui')}${n('Fê')}<h4>COM</h4>${n('Dona Lúcia · Seu Jorge · Tio Zé · Bia')}${n('Detetive Marta · Léo · Rafa')}<h4>E A MEMÓRIA DE</h4>${n('Heitor Moreira')}
      <h4>SUA JORNADA</h4>${n(`Tempo: ${fmtTime(d.stats.playtime)}`)}${n(`Nível ${d.player.level} · Poder ${stats().power}`)}${n(`Pistas: ${Object.keys(d.clues).length} · Memórias: ${collectionCount('memoria')}/10`)}${n(`Inimigos derrotados: ${d.stats.kills} · Quedas: ${d.stats.deaths}`)}${n(`Rafa: ${d.flags.rafaForgiven ? 'perdoado' : 'não perdoado'} · Léo: ${d.flags.leoSaved ? 'salvo' : 'não encontrado'}`)}
      <h4>FEITO COM</h4>${n('pixel art procedural · música gerada em tempo real')}${n('e muito amor')}
      <h4>&nbsp;</h4><h1 style="font-size:28px">Para sempre. Juntos.</h1><div style="height:40vh"></div></div><button class="btn sm cine-skip" style="position:absolute">PULAR ›</button>`;
    const done = () => { if (s.closed) return; s.close(); res(); };
    s.el.querySelector('.roll').addEventListener('animationend', () => setTimeout(done, 1500));
    tap(s.el, '.cine-skip', done);
  });
}
export { applySettings };
