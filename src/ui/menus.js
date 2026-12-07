// MENUS — title (over the painted key art), save slots, settings, pause, game menu
// (PERSONAGEM / INVENTÁRIO / MISSÕES / INVESTIGAÇÃO), death, chapter complete, confirmations.
import { game } from '../core/game.js';
import { S } from '../core/state.js';
import { events } from '../core/events.js';
import { listSlots, latestSlot, deleteSlot, fmtTime, fmtDate, autosave, CHAPTER_NAMES } from '../core/save.js';
import { setSetting, saveSettings, q } from '../core/settings.js';
import { sfx, applyVolumes, playMusic } from '../core/audio.js';
import { showControls, setEditMode, resetLayout, input } from '../core/input.js';
import { icon } from './icons.js';
import { esc, makeCanvas, rand } from '../core/util.js';
import { ITEMS, CATS } from '../data/items.js';
import { QUESTS } from '../data/quests.js';
import { CLUES } from '../data/clues.js';
import { maxHp, xpToNext, power, baseDamage, weapon } from '../systems/progression.js';
import { useItem, equip } from '../systems/inventory.js';
import { qstate, progress, isActive } from '../systems/quests.js';
import { unlocked as invUnlocked, clueList, fieldVisible } from '../systems/investigation.js';
import { portraitURL, drawChar } from '../art/sprites.js';
import { drawItemIcon } from '../entities/npc.js';
import { gangSymbol } from '../art/scenery.js';
import { startNewGame, loadGame, quitToTitle, retryCheckpoint } from '../systems/flow.js';
import { setFlag, flag } from '../core/game.js';
import { toast } from './toast.js';
import { achList, achCount, ACH } from '../systems/achievements.js';

const ov = () => document.getElementById('overlay');
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const stack = [];
function screen(cls) { const el = h(`<div class="scr ${cls}"></div>`); ov().appendChild(el); stack.push(el); return el; }
function closeScreen(el) { el?.remove(); const i = stack.indexOf(el); if (i >= 0) stack.splice(i, 1); }
export function closeAllScreens() { while (stack.length) stack.pop().remove(); ov().innerHTML = ''; stopTitleFx(); }
const tap = (el, fn) => el.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); });

// ================================================================ device check
export function showAnalyzing() {
  const el = h(`<div class="scr loading"><div class="t">ANALISANDO DISPOSITIVO...</div><div class="lbar"><i></i></div><div class="r"></div></div>`); ov().appendChild(el);
  return { progress(p) { el.querySelector('.lbar i').style.transform = `scaleX(${p})`; }, result(t) { el.querySelector('.r').textContent = t; }, close() { el.remove(); } };
}

// ================================================================ confirm
export function confirmBox(title, text, yes = 'CONFIRMAR', no = 'CANCELAR', danger = false) {
  return new Promise((res) => {
    const el = h(`<div class="scr modal"><div class="box panel"><div class="mt">${esc(title)}</div><div class="mx">${esc(text)}</div><div class="row"><button class="btn" data-n>${esc(no)}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-y>${esc(yes)}</button></div></div></div>`);
    ov().appendChild(el); sfx('alert');
    tap(el.querySelector('[data-y]'), () => { sfx('click'); el.remove(); res(true); });
    tap(el.querySelector('[data-n]'), () => { sfx('back'); el.remove(); res(false); });
  });
}
function infoBox(title, text) {
  const el = h(`<div class="scr modal"><div class="box panel"><div class="mt">${esc(title)}</div><div class="mx">${esc(text)}</div><div class="row"><button class="btn primary">OK</button></div></div></div>`);
  ov().appendChild(el); tap(el.querySelector('button'), () => { sfx('back'); el.remove(); });
}

// ================================================================ TITLE
const IMG_W = 1672, IMG_H = 941;
const BTN_Y = [456, 536, 602, 670, 738], BTN_X = 182, BTN_W = 418, BTN_H = 58;
let titleEl = null, titleRaf = 0;
export function showTitle() {
  closeAllScreens(); game.state.clear(S.TITLE); showControls(false); document.getElementById('hud').classList.add('hidden');
  const last = latestSlot(); const any = listSlots().some((s) => s.meta && !s.meta.corrupt);
  const el = screen('title'); titleEl = el;
  el.innerHTML = `<div class="tstage"><div class="tbg"></div><canvas class="tfx"></canvas>
    <div class="tmenu">
      <button class="tbtn" data-a="continue"><span class="ti">▶</span><span class="tl">CONTINUAR</span><small></small></button>
      <button class="tbtn" data-a="new"><span class="ti">+</span><span class="tl">NOVO JOGO</span></button>
      <button class="tbtn" data-a="load"><span class="ti">${icon('scroll')}</span><span class="tl">CARREGAR</span></button>
      <button class="tbtn" data-a="settings"><span class="ti">${icon('gear')}</span><span class="tl">CONFIGURAÇÕES</span></button>
      <button class="tbtn" data-a="exit"><span class="ti">⏻</span><span class="tl">SAIR</span></button>
    </div></div><button class="tach" data-a="ach">${icon('trophy')}<span>${achCount()}/${ACH.length}</span></button>`;
  const cont = el.querySelector('[data-a=continue]');
  if (!last) { cont.classList.add('off'); cont.querySelector('small').textContent = 'NENHUM SAVE ENCONTRADO'; }
  else { const m = listSlots()[last - 1].meta; cont.querySelector('small').textContent = `SAVE ${last} · CAP ${m.chapter} · NV ${m.level}`; }
  if (!any) el.querySelector('[data-a=load]').classList.add('off');
  tap(cont, () => { if (!last) { sfx('denied'); toast('NENHUM SAVE ENCONTRADO'); return; } sfx('click'); loadGame(last); });
  tap(el.querySelector('[data-a=new]'), () => { sfx('click'); showSlots('new'); });
  tap(el.querySelector('[data-a=load]'), () => { if (!any) { sfx('denied'); toast('NENHUM SAVE ENCONTRADO'); return; } sfx('click'); showSlots('load'); });
  tap(el.querySelector('[data-a=settings]'), () => { sfx('click'); showSettings(); });
  tap(el.querySelector('[data-a=exit]'), () => { sfx('click'); exitGame(); });
  tap(el.querySelector('[data-a=ach]'), () => { sfx('click'); showAchievements(); });
  layoutTitle(); startTitleFx(); playMusic('title', 1.5);
}
function layoutTitle() {
  if (!titleEl) return; const st = titleEl.querySelector('.tstage'); const W = innerWidth, H = innerHeight;
  const s = Math.max(W / IMG_W, H / IMG_H), w = IMG_W * s, hh = IMG_H * s;
  const left = (W - w) / 2, top = (H - hh) * 0.3;
  Object.assign(st.style, { width: w + 'px', height: hh + 'px', left: left + 'px', top: top + 'px' });
  const m = titleEl.querySelector('.tmenu'); let mTop = BTN_Y[0] * s, mH = (BTN_Y[4] + BTN_H - BTN_Y[0]) * s;
  // keep the whole menu on screen on very wide phones
  const maxBottom = H - top - 10; if (mTop + mH > maxBottom) mTop = Math.max(0, maxBottom - mH);
  const mLeft = Math.max(BTN_X * s, -left + 14);
  Object.assign(m.style, { left: mLeft + 'px', top: mTop + 'px', width: BTN_W * s + 'px', height: mH + 'px', fontSize: Math.max(11, 19 * s) + 'px' });
  m.querySelectorAll('.tbtn').forEach((b, i) => Object.assign(b.style, { top: (BTN_Y[i] - BTN_Y[0]) * s + 'px', height: (i === 0 ? 66 : BTN_H) * s + 'px' }));
  const c = titleEl.querySelector('.tfx'); c.width = Math.round(w / 3); c.height = Math.round(hh / 3);
}
addEventListener('resize', () => setTimeout(layoutTitle, 50));
function startTitleFx() {
  cancelAnimationFrame(titleRaf); const c = titleEl.querySelector('.tfx'); const x = c.getContext('2d');
  const drops = [], petals = []; let last = performance.now();
  const loop = (now) => {
    titleRaf = requestAnimationFrame(loop); if (document.hidden || !c.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const W = c.width, H = c.height; const k = W / IMG_W;
    const nd = q().particles ? 70 : 30; while (drops.length < nd) drops.push({ x: rand(0, W), y: rand(-H, H), s: rand(160, 240) * k * 3 });
    if (q().particles) while (petals.length < 14) petals.push({ x: rand(-20, W * 0.45), y: rand(-H * 0.3, 0), vx: rand(6, 16) * k * 3, vy: rand(10, 20) * k * 3, p: rand(0, 6) });
    x.clearRect(0, 0, W, H);
    // lamp + moon glow pulse
    const fl = 0.75 + 0.25 * Math.sin(now / 900) * Math.sin(now / 370);
    let g = x.createRadialGradient(1602 * k, 262 * k, 0, 1602 * k, 262 * k, 120 * k); g.addColorStop(0, `rgba(255,200,120,${0.35 * fl})`); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createRadialGradient(1150 * k, 160 * k, 0, 1150 * k, 160 * k, 160 * k); g.addColorStop(0, 'rgba(200,190,255,.12)'); g.addColorStop(1, 'rgba(200,190,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(180,190,235,.28)'; x.lineWidth = 1; x.beginPath();
    for (const d of drops) { d.y += d.s * dt; d.x += d.s * 0.2 * dt; if (d.y > H) { d.y = rand(-30, -4); d.x = rand(-30, W); } x.moveTo(d.x, d.y); x.lineTo(d.x - 1.2, d.y - 5); }
    x.stroke();
    for (const p of petals) { p.p += dt * 3; p.x += (p.vx + Math.sin(p.p) * 6) * dt; p.y += p.vy * dt; if (p.y > H || p.x > W) { p.x = rand(-20, W * 0.4); p.y = rand(-20, 0); } x.fillStyle = Math.sin(p.p) > 0 ? '#ff9cc8' : '#ffd0e4'; x.fillRect(Math.round(p.x), Math.round(p.y), Math.sin(p.p) > 0 ? 2 : 1, 1); }
  };
  titleRaf = requestAnimationFrame(loop);
}
function stopTitleFx() { cancelAnimationFrame(titleRaf); titleRaf = 0; titleEl = null; }
async function exitGame() {
  if (!(await confirmBox('SAIR DO JOGO', 'Deseja fechar o Forever Together?', 'SAIR', 'VOLTAR'))) return;
  const cap = window.Capacitor; try { if (cap?.Plugins?.App?.exitApp) { cap.Plugins.App.exitApp(); return; } } catch (e) { /* not native */ }
  try { navigator.app?.exitApp?.(); } catch (e) { /* cordova only */ }
  window.close();
  closeAllScreens(); const el = screen('bye'); el.innerHTML = `<div class="bye-t">Obrigado por jogar.</div><div class="bye-s">Você já pode fechar esta aba.</div><button class="btn">VOLTAR AO MENU</button>`; tap(el.querySelector('button'), showTitle);
}

// ================================================================ SLOTS
export function showSlots(mode) {
  const el = screen('slots'); const render = () => {
    const slots = listSlots();
    el.innerHTML = `<div class="sh"><button class="btn sm back">‹ VOLTAR</button><div class="st">${mode === 'new' ? 'NOVO JOGO' : 'CARREGAR'}</div><div class="ss">${mode === 'new' ? 'Escolha onde salvar seu progresso' : 'Escolha um save'}</div></div>
      <div class="slot-list">${slots.map(({ n, meta: m }) => `
        <div class="slot ${m && !m.corrupt ? '' : 'empty'}" data-n="${n}">
          <div class="sn">SAVE ${n}</div>
          ${m && !m.corrupt ? `<div class="sd"><b>CAPÍTULO ${m.chapter}</b> — ${esc(m.chapterName || CHAPTER_NAMES[m.chapter] || '')}${m.completed ? ' <span class="tag gold">CONCLUÍDO</span>' : ''}</div>
            <div class="sm2"><span>NÍVEL <b>${m.level}</b></span><span>TEMPO <b>${fmtTime(m.playtime)}</b></span><span>${fmtDate(m.time)}</span></div>
            <button class="del" aria-label="Apagar">✕</button>` : `<div class="sd dim">${m?.corrupt ? 'SAVE CORROMPIDO' : 'VAZIO'}</div>`}
        </div>`).join('')}</div>`;
    tap(el.querySelector('.back'), () => { sfx('back'); closeScreen(el); });
    el.querySelectorAll('.slot').forEach((s) => {
      const n = +s.dataset.n, m = slots[n - 1].meta, filled = m && !m.corrupt;
      tap(s, async (e) => {
        if (e.target.closest('.del')) {
          if (await confirmBox('APAGAR SAVE ' + n, 'Este progresso será apagado para sempre.', 'APAGAR', 'CANCELAR', true)) { deleteSlot(n); sfx('break'); if (mode === 'load' && !listSlots().some((x) => x.meta)) { showTitle(); return; } render(); }
          return;
        }
        if (mode === 'load') { if (!filled) { sfx('denied'); return; } sfx('click'); loadGame(n); return; }
        if (filled && !(await confirmBox('SOBRESCREVER SAVE ' + n + '?', 'Começar um novo jogo vai apagar o progresso deste save. Essa ação não pode ser desfeita.', 'APAGAR E COMEÇAR', 'CANCELAR', true))) return;
        sfx('click'); startNewGame(n);
      });
    });
  };
  render(); return el;
}

// ================================================================ SETTINGS
const TABS = [['g', 'GRÁFICOS'], ['a', 'ÁUDIO'], ['c', 'CONTROLES'], ['p', 'GAMEPLAY']];
export function showSettings(tab = 'g') {
  const el = screen('settings'); let cur = tab;
  const seg = (k, opts, label) => `<div class="opt"><div class="ol">${label}</div><div class="seg" data-k="${k}">${opts.map(([v, n]) => `<button class="sb ${String(game.settings[k]) === String(v) ? 'on' : ''}" data-v="${v}">${n}</button>`).join('')}</div></div>`;
  const tog = (k, label) => seg(k, [[true, 'ON'], [false, 'OFF']], label);
  const sld = (k, label, min, max, step, fmt = (v) => Math.round(v * 100) + '%') => `<div class="opt"><div class="ol">${label}</div><div class="sld"><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${game.settings[k]}"><span>${fmt(game.settings[k])}</span></div></div>`;
  const body = () => {
    if (cur === 'g') return seg('quality', [['BAIXA', 'BAIXA'], ['MEDIA', 'MÉDIA'], ['ALTA', 'ALTA']], 'QUALIDADE') + seg('fps', [[30, '30'], [60, '60']], 'FPS') + tog('particles', 'PARTÍCULAS') + tog('shadows', 'SOMBRAS');
    if (cur === 'a') return sld('music', 'MÚSICA', 0, 1, 0.05) + sld('sfx', 'EFEITOS', 0, 1, 0.05) + sld('voice', 'DIÁLOGOS', 0, 1, 0.05);
    if (cur === 'c') return sld('sensitivity', 'SENSIBILIDADE', 0.6, 1.6, 0.1, (v) => (+v).toFixed(1) + 'x') + sld('btnScale', 'TAMANHO DOS BOTÕES', 0.7, 1.4, 0.05) + sld('ctlOpacity', 'TRANSPARÊNCIA DOS BOTÕES', 0.25, 1, 0.05) + tog('vibration', 'VIBRAÇÃO') + seg('heartControl', [['ARRASTAR', 'ARRASTAR'], ['JOYSTICK', 'JOYSTICK']], 'CORAÇÃO NA BATALHA') +
      `<div class="opt"><div class="ol">LAYOUT</div><div class="seg"><button class="sb" data-act="edit">PERSONALIZAR</button><button class="sb" data-act="reset">PADRÃO</button></div></div>`;
    return tog('fastText', 'TEXTO RÁPIDO') + seg('textSpeed', [[0.7, 'LENTA'], [1, 'NORMAL'], [1.5, 'RÁPIDA']], 'VELOCIDADE DOS DIÁLOGOS') + seg('difficulty', [['FACIL', 'FÁCIL'], ['NORMAL', 'NORMAL'], ['DIFICIL', 'DIFÍCIL']], 'DIFICULDADE') + seg('screenShake', [[1, 'ON'], [0, 'OFF']], 'TREMOR DE TELA');
  };
  const render = () => {
    el.innerHTML = `<div class="sh"><button class="btn sm back">‹ VOLTAR</button><div class="st">CONFIGURAÇÕES</div><div class="ss">Salvas automaticamente</div></div>
      <div class="tabs">${TABS.map(([k, n]) => `<button class="tab ${k === cur ? 'on' : ''}" data-t="${k}">${n}</button>`).join('')}</div><div class="opts">${body()}</div>`;
    tap(el.querySelector('.back'), () => { sfx('back'); saveSettings(); closeScreen(el); });
    el.querySelectorAll('.tab').forEach((b) => tap(b, () => { sfx('click'); cur = b.dataset.t; render(); }));
    el.querySelectorAll('.seg[data-k]').forEach((sg) => sg.querySelectorAll('.sb').forEach((b) => tap(b, () => {
      const k = sg.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; else if (!isNaN(+v)) v = +v;
      setSetting(k, v); sfx('click'); render();
    })));
    el.querySelectorAll('input[type=range]').forEach((r) => {
      const fmtSpan = r.nextElementSibling; const k = r.dataset.k;
      r.addEventListener('input', () => { const v = +r.value; game.settings[k] = v; fmtSpan.textContent = k === 'sensitivity' ? v.toFixed(1) + 'x' : Math.round(v * 100) + '%'; if (k === 'music' || k === 'sfx' || k === 'voice') applyVolumes(); });
      r.addEventListener('change', () => { setSetting(k, +r.value); applyVolumes(); if (k === 'sfx') sfx('hit'); });
      r.addEventListener('pointerdown', (e) => e.stopPropagation());
    });
    el.querySelector('[data-act=edit]') && tap(el.querySelector('[data-act=edit]'), () => editLayout(el));
    el.querySelector('[data-act=reset]') && tap(el.querySelector('[data-act=reset]'), () => { resetLayout(); sfx('click'); toast('Layout padrão restaurado'); });
  };
  render(); return el;
}
function editLayout(settingsEl) {
  settingsEl.classList.add('hidden'); const wasHidden = document.getElementById('controls').classList.contains('hidden');
  showControls(true); setEditMode(true);
  const bar = h(`<div class="scr editbar"><div class="eb panel"><span>Arraste os botões e o joystick</span><button class="btn sm primary">CONCLUIR</button></div></div>`); ov().appendChild(bar);
  tap(bar.querySelector('button'), () => { setEditMode(false); saveSettings(); bar.remove(); settingsEl.classList.remove('hidden'); if (wasHidden) showControls(false); sfx('click'); });
}

// ================================================================ PAUSE
export function showPause() {
  if (!game.state.push(S.PAUSED)) return; showControls(false); game.paused = true;
  const inBattle = game.state.base === S.BATTLE;
  const el = screen('pause');
  el.innerHTML = `<div class="pbox panel"><div class="pt">PAUSADO</div>
    <button class="btn primary" data-a="resume">CONTINUAR</button>
    ${inBattle ? '' : '<button class="btn" data-a="menu">PERSONAGEM / INVENTÁRIO</button>'}
    <button class="btn" data-a="settings">CONFIGURAÇÕES</button>
    ${inBattle ? '' : '<button class="btn" data-a="save">SALVAR JOGO</button>'}
    <button class="btn danger" data-a="quit">${inBattle ? 'SAIR' : 'MENU PRINCIPAL'}</button>
    <div class="pinfo">SAVE ${game.slot} · ${fmtTime(game.data.stats.playtime)}</div></div>`;
  const close = () => { closeScreen(el); game.state.pop(S.PAUSED); game.paused = false; if (game.state.playerControl) showControls(true); events.emit('unpaused'); };
  tap(el.querySelector('[data-a=resume]'), () => { sfx('back'); close(); });
  const menuB = el.querySelector('[data-a=menu]'); if (menuB) tap(menuB, () => { sfx('click'); close(); showGameMenu(); });
  tap(el.querySelector('[data-a=settings]'), () => { sfx('click'); showSettings(); });
  const saveB = el.querySelector('[data-a=save]'); if (saveB) tap(saveB, () => {
    if (game.state.base !== S.EXPLORATION || game.state.stack.length > 1) { sfx('denied'); toast('Não é possível salvar agora'); return; }
    autosave('manual', true) ? toast('JOGO SALVO · SAVE ' + game.slot, 'green') : toast('Falha ao salvar', 'red');
  });
  tap(el.querySelector('[data-a=quit]'), async () => {
    const ok = inBattle
      ? await confirmBox('SAIR PARA O MENU?', 'O progresso desde o último autosave será perdido.', 'SAIR', 'CANCELAR', true)
      : await confirmBox('VOLTAR AO MENU?', 'Seu progresso será salvo no último ponto seguro.', 'MENU PRINCIPAL', 'CANCELAR');
    if (ok) { closeScreen(el); game.state.pop(S.PAUSED); game.paused = false; quitToTitle(inBattle); }
  });
}

// ================================================================ GAME MENU
const GTABS = [['char', 'PERSONAGEM', 'user'], ['inv', 'INVENTÁRIO', 'bag'], ['quests', 'MISSÕES', 'scroll'], ['clues', 'INVESTIGAÇÃO', 'search'], ['ach', 'CONQUISTAS', 'trophy']];
export function showGameMenu(tab = 'char', opt = {}) {
  if (!game.state.push(S.MENU)) return; showControls(false); game.paused = true;
  const el = screen('gmenu'); let cur = tab, cat = 'consumable', sel = null, clueSel = opt.clue || null, flipped = !!opt.flip;
  const close = () => { closeScreen(el); game.state.pop(S.MENU); game.paused = false; if (game.state.playerControl) showControls(true); events.emit('menu-closed'); };
  const render = () => {
    el.innerHTML = `<div class="gm-side">${GTABS.map(([k, n, ic]) => { const lock = k === 'clues' && !invUnlocked(); return `<button class="gtab ${k === cur ? 'on' : ''} ${lock ? 'lock' : ''}" data-t="${k}"><span class="gi">${icon(lock ? 'lock' : ic)}</span><span>${n}</span></button>`; }).join('')}<button class="btn sm gm-close">✕ FECHAR</button></div><div class="gm-body">${body()}</div>`;
    el.querySelectorAll('.gtab').forEach((b) => tap(b, () => { if (b.classList.contains('lock')) { sfx('denied'); toast('Encontre uma pista para desbloquear'); return; } sfx('click'); cur = b.dataset.t; sel = null; render(); }));
    tap(el.querySelector('.gm-close'), () => { sfx('back'); close(); });
    bind();
  };
  const body = () => {
    const d = game.data, P = d.player;
    if (cur === 'char') {
      const w = weapon();
      return `<div class="char"><div class="cpor"><img src="${portraitURL('gui') || ''}" alt=""><div class="cname">GUI</div><div class="cpow">POWER LEVEL<b>${power()}</b></div></div>
        <div class="cstats"><div class="crow"><span>NÍVEL</span><b>${P.level}</b></div>
          <div class="crow col"><span>XP <em>${P.xp} / ${xpToNext(P.level)}</em></span><div class="bar xp big"><i style="transform:scaleX(${P.xp / xpToNext(P.level)})"></i></div></div>
          <div class="crow"><span>HP</span><b>${Math.round(game.player?.hp ?? P.hp)} / ${maxHp()}</b></div>
          <div class="crow"><span>DANO</span><b>${baseDamage()}</b></div><div class="crow"><span>ARMA</span><b>${w ? esc(w.name) : '—'}</b></div>
          <div class="crow"><span>MOEDAS</span><b class="gold">${d.money}</b></div><div class="crow"><span>TEMPO DE JOGO</span><b>${fmtTime(d.stats.playtime)}</b></div>
          <div class="cnote">Power Level = Nível × 10 + equipamentos</div></div></div>`;
    }
    if (cur === 'inv') {
      const items = d.inventory.filter((s) => ITEMS[s.id]?.cat === cat);
      if (sel && !items.find((s) => s.id === sel)) sel = null; sel ||= items[0]?.id || null; const it = sel ? ITEMS[sel] : null;
      return `<div class="inv"><div class="icats">${CATS.map((c) => `<button class="icat ${c.id === cat ? 'on' : ''}" data-c="${c.id}">${c.name}</button>`).join('')}</div>
        <div class="igrid">${items.length ? items.map((s) => `<button class="islot ${s.id === sel ? 'on' : ''} ${d.equip.weapon === s.id ? 'eq' : ''}" data-i="${s.id}"><img src="${itemIconURL(s.id)}" alt=""><span>${s.qty > 1 ? '×' + s.qty : ''}</span></button>`).join('') : '<div class="iempty">Nenhum item nesta categoria.</div>'}</div>
        <div class="idet">${it ? `<div class="in">${esc(it.name)}</div><div class="ic">${CATS.find((c) => c.id === it.cat).name}</div><div class="ids">${esc(it.desc)}</div>
          ${it.atk ? `<div class="ist">DANO +${it.atk} · POWER +${it.power}</div>` : ''}
          ${it.heal ? '<button class="btn primary" data-use>USAR</button>' : ''}${it.cat === 'weapon' ? `<button class="btn primary" data-eq>${d.equip.weapon === sel ? 'DESEQUIPAR' : 'EQUIPAR'}</button>` : ''}` : ''}</div></div>`;
    }
    if (cur === 'quests') {
      const ids = Object.keys(d.quests).sort((a, b) => (d.quests[a].state === 'active' ? -1 : 1) - (d.quests[b].state === 'active' ? -1 : 1));
      return `<div class="quests">${ids.length ? ids.map((id) => { const Q = QUESTS[id], s = d.quests[id]; return `<div class="qcard ${s.state}"><div class="qh"><b>${esc(Q.name)}</b><span class="tag ${s.state === 'done' ? 'green' : 'pink'}">${s.state === 'done' ? 'CONCLUÍDA' : 'ATIVA'}</span></div>
        <ul>${Q.steps.map((st) => { const done = s.steps[st.id]; const n = s.count[st.id] || 0; const isCur = !done && s.state === 'active' && Q.steps.find((x) => !s.steps[x.id]) === st; return `<li class="${done ? 'ok' : isCur ? 'cur' : 'todo'}">${done ? '✔' : isCur ? '▸' : '·'} ${esc(st.text)}${st.count && !done ? ` (${n}/${st.count})` : ''}</li>`; }).join('')}</ul>
        <div class="qr">RECOMPENSA: ${Q.reward.xp ? Q.reward.xp + ' XP' : ''}${Q.reward.money ? ' · ' + Q.reward.money + ' MOEDAS' : ''}</div></div>`; }).join('') : '<div class="iempty">Nenhuma missão ainda.</div>'}</div>`;
    }
    if (cur === 'ach') return achBody();
    // investigation
    const list = clueList(); clueSel ||= list[list.length - 1]?.id; const c = clueSel ? CLUES[clueSel] : null;
    return `<div class="clues"><div class="clist">${list.map((x) => `<button class="citem ${x.id === clueSel ? 'on' : ''}" data-c="${x.id}"><img src="${itemIconURL(x.id === 'foto' ? 'fotografia' : 'bilhete')}" alt=""><div><small>PISTA ${x.num}</small><b>${esc(x.name)}</b></div></button>`).join('')}</div>
      ${c ? `<div class="cfile"><div class="cfh"><span>PISTA ${c.num}</span><b>${esc(c.name)}</b></div>
        <div class="cfb"><div class="cphoto ${flipped ? 'flip' : ''}"><img src="${clueImageURL(clueSel, flipped)}" alt=""><button class="btn sm" data-flip>${clueSel === 'foto' ? (flipped ? 'VER FRENTE' : 'VIRAR FOTO') : (flipped ? 'FRENTE' : 'VERSO')}</button>${clueSel === 'foto' && !flag('symbolSeen') ? '<div class="chint">Toque em VIRAR FOTO para examinar</div>' : ''}</div>
          <div class="cfields">${c.fields.map((f) => `<div class="cf"><div class="cfl">${f.label}</div><div class="cft ${fieldVisible(f) ? '' : 'locked'}">${esc(fieldVisible(f) ? f.text : '??? — ' + f.locked)}</div></div>`).join('')}
          <div class="cobj"><span>OBJETIVO</span>${esc(c.objective)}</div></div></div></div>` : '<div class="iempty">Nenhuma pista.</div>'}</div>`;
  };
  const bind = () => {
    el.querySelectorAll('.icat').forEach((b) => tap(b, () => { sfx('click'); cat = b.dataset.c; sel = null; render(); }));
    el.querySelectorAll('.islot').forEach((b) => tap(b, () => { sfx('click'); sel = b.dataset.i; render(); }));
    const u = el.querySelector('[data-use]'); if (u) tap(u, () => { if (useItem(sel)) render(); });
    const eq = el.querySelector('[data-eq]'); if (eq) tap(eq, () => { equip(sel); render(); });
    el.querySelectorAll('.citem').forEach((b) => tap(b, () => { sfx('click'); clueSel = b.dataset.c; flipped = false; render(); }));
    const fl = el.querySelector('[data-flip]'); if (fl) tap(fl, () => {
      sfx('memory'); flipped = !flipped;
      if (flipped && clueSel === 'foto' && !flag('symbolSeen')) { setFlag('symbolSeen'); if (isActive('pista')) progress('pista', 'simbolo'); events.emit('symbol-examined'); }
      render();
    });
  };
  render(); return { el, close };
}

// ---- achievements (game menu tab + title screen) ----
function achBody() {
  const L = achList();
  return `<div class="achs"><div class="ach-h">CONQUISTAS <b>${achCount()} / ${ACH.length}</b></div><div class="ach-grid">${L.map((a) => `<div class="ach ${a.got ? 'got' : ''}">
    <span class="ai">${icon(a.got ? a.icon : 'lock')}</span><div class="ad"><b>${esc(a.name)}</b><small>${esc(a.desc)}</small>
    ${a.got ? `<em>${fmtDate(a.got).slice(0, 10)}</em>` : a.goal ? `<i class="ap"><i style="transform:scaleX(${a.n / a.goal})"></i></i><em>${a.n} / ${a.goal}</em>` : ''}</div></div>`).join('')}</div></div>`;
}
function showAchievements() {
  const el = screen('modal achm'); el.innerHTML = `<div class="box panel">${achBody()}<div class="row"><button class="btn primary">FECHAR</button></div></div>`;
  tap(el.querySelector('button'), () => { sfx('back'); closeScreen(el); });
}

// ---- item / clue images (drawn, cached) ----
const iconCache = {};
export function itemIconURL(id) {
  if (iconCache[id]) return iconCache[id];
  const [c, x] = makeCanvas(48, 48); x.scale(4, 4); drawItemIcon(x, id, 6, 7);
  return (iconCache[id] = c.toDataURL());
}
const clueCache = {};
function clueImageURL(id, back) {
  const k = id + back; if (clueCache[k]) return clueCache[k];
  const [c, x] = makeCanvas(240, 180); x.imageSmoothingEnabled = false;
  if (id === 'foto') {
    x.fillStyle = '#efe8d8'; x.fillRect(0, 0, 240, 180);
    if (!back) {
      x.fillStyle = '#16141f'; x.fillRect(12, 12, 216, 132);
      const g = x.createLinearGradient(0, 12, 0, 144); g.addColorStop(0, '#2a2440'); g.addColorStop(1, '#0e0c16'); x.fillStyle = g; x.fillRect(12, 12, 216, 132);
      x.fillStyle = '#3a3050'; for (let i = 0; i < 9; i++) x.fillRect(16 + i * 24, 40 + (i % 3) * 14, 18, 104);
      x.fillStyle = '#ffd890'; for (let i = 0; i < 26; i++) x.fillRect(20 + ((i * 37) % 200), 50 + ((i * 53) % 70), 2, 3);
      x.fillStyle = '#1a1626'; x.fillRect(12, 128, 216, 16);
      x.save(); x.scale(1.4, 1.4); drawChar(x, 'fe', 'side', 0, 112 / 1.4, 140 / 1.4, { facing: 1 }); x.restore();
      x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(12, 12, 216, 132);
      x.fillStyle = '#ff6a2a'; x.font = 'bold 10px monospace'; x.fillText('28.11  22:47', 160, 138);
      x.fillStyle = '#6a6070'; x.font = '10px monospace'; x.fillText('', 20, 166);
    } else {
      x.fillStyle = '#e6dcc6'; x.fillRect(0, 0, 240, 180);
      x.strokeStyle = '#c8bca0'; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, 20 + i * 20); x.lineTo(240, 20 + i * 20); x.stroke(); }
      gangSymbol(x, 120, 78, 4, '#1a1420');
      x.fillStyle = '#7a1a24'; x.font = 'italic bold 13px Georgia, serif'; x.textAlign = 'center'; x.fillText('"Ela é a próxima."', 120, 160);
    }
  } else {
    x.fillStyle = '#e8dcc0'; x.fillRect(0, 0, 240, 180);
    if (!back) { x.fillStyle = '#2a2230'; x.font = 'bold 18px monospace'; x.textAlign = 'center'; x.fillText('PÍER 7 — 03:00', 120, 70); x.font = '13px monospace'; x.fillText('A garota vai direto', 120, 100); x.fillText('para o Chefe.', 120, 118); }
    else { gangSymbol(x, 120, 80, 3, '#7a1a24'); x.fillStyle = '#6a5a4a'; x.font = '11px monospace'; x.textAlign = 'center'; x.fillText('V.N.', 120, 150); }
  }
  return (clueCache[k] = c.toDataURL());
}

// ================================================================ DEATH
export function showDeath() {
  if (!game.state.push(S.DEAD)) return; showControls(false);
  const el = screen('death'); el.innerHTML = `<div class="dt">GAME OVER</div><div class="ds">Fê ainda precisa de você.</div><div class="row"><button class="btn primary" data-r>TENTAR NOVAMENTE</button><button class="btn" data-m>MENU PRINCIPAL</button></div>`;
  sfx('heartbeat');
  tap(el.querySelector('[data-r]'), () => { sfx('click'); closeScreen(el); game.state.pop(S.DEAD); retryCheckpoint(); });
  tap(el.querySelector('[data-m]'), () => { sfx('back'); closeScreen(el); game.state.pop(S.DEAD); quitToTitle(true); });
}

// ================================================================ CHAPTER COMPLETE
export function showChapterComplete({ xp = 250, money = 100 } = {}) {
  return new Promise((res) => {
    const el = screen('chapter-done');
    el.innerHTML = `<div class="cd-k">CAPÍTULO 1</div><div class="cd-t">CONCLUÍDO</div><div class="cd-n">A NOITE DO PEDIDO</div>
      <div class="cd-r"><div class="cdr"><span>XP</span><b>+${xp}</b></div><div class="cdr"><span>MOEDAS</span><b>+${money}</b></div></div>
      <div class="cd-clue">${icon('search')} NOVA PISTA DESBLOQUEADA</div>
      <button class="btn primary cd-go">CONTINUAR</button>`;
    sfx('levelup');
    requestAnimationFrame(() => el.classList.add('show'));
    let step = 0;
    tap(el.querySelector('.cd-go'), () => {
      if (step++) return; sfx('click');
      el.innerHTML = '<div class="cont">CONTINUA...</div>'; el.classList.add('fin');
      setTimeout(() => { closeScreen(el); res(); }, 3600);
    });
  });
}
