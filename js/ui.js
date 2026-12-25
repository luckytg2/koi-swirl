'use strict';
/* Screens and buttons: the score display, menus, results, koi collection, missions, shop and settings.
   Also the loop that runs the game, the controls, and start-up. */

let frame = 0, last = 0, spare = 0, slow = 0;
const shown = {};
function setText(id, text) { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } }
const titleLine = () => (save.best ? `Best ${save.best}` : 'One tap. Hop from pad to pad.');

// ---------- While playing ----------
function showHud() {
  const hud = $('hud');
  hud.hidden = G.mode !== 'play';
  if (shown.score !== String(G.score) && G.score > 0 && !still) { $('score').classList.remove('pop'); void $('score').offsetWidth; $('score').classList.add('pop'); }
  setText('score', String(G.score)); setText('purse', String(save.purse));
  const full = G.dragon > 0 ? G.dragon / G.dragonFull : G.pearls / SET.pearls;
  $('pearlFill').style.width = Math.round(clamp(full, 0, 1) * 100) + '%';
  $('pearl').classList.toggle('on', G.dragon > 0);
  if (!hud.hidden) hudBottom = hud.getBoundingClientRect().bottom;
}
function showTexts() {
  const playing = G.mode === 'play';
  setText('hint', playing && G.time < G.hintUntil ? G.hint : playing && G.cur.row === 0 && !koi.flying && !save.taught ? 'Tap when the dots turn gold' : '');
  setText('banner', playing && G.time < G.bannerUntil ? G.banner : '');
  $('banner').classList.toggle('show', playing && G.time < G.bannerUntil);
  if (playing && G.dragon > 0) $('pearlFill').style.width = Math.round(clamp(G.dragon / G.dragonFull, 0, 1) * 100) + '%';
}

// ---------- Menus ----------
function nextGoal() {
  const k = KOI.find(k => !save.unlocked.includes(k.id));
  if (!k) return 'You have collected every koi!';
  const p = k.progress ? k.progress(save) : null;
  return `Next koi: ${k.name}\n${k.goal}${p ? ` (${Math.min(p[0], p[1])} of ${p[1]})` : ''}`;
}
// kind: 'title', 'results' or 'paused'
function menu(kind, title, text, button) {
  $('menu').hidden = false; $('menu').dataset.kind = kind;
  setText('heading', title); setText('message', text); setText('play', button);
  const extra = kind !== 'paused';
  setText('goal', !extra ? '' : G.newKoi.length ? `New koi: ${G.newKoi.map(k => k.name).join(', ')}!\nChoose it under Koi.` : nextGoal());
  $('more').hidden = !extra; $('play').hidden = false;
  $('logo').hidden = kind !== 'title';
  $('openKoi').classList.toggle('new', G.newKoi.length > 0);
  $('openMissions').classList.toggle('new', save.missions.some(m => m.done));
  const chance = kind === 'results' && !G.usedContinue && save.purse >= CONTINUE_COST;
  $('revive').hidden = !chance; setText('reviveCost', String(CONTINUE_COST));
  const medal = kind === 'results' ? medalFor(G.score) : null;
  $('medal').hidden = !medal;
  if (medal) { const c = $('medal').getContext('2d'); c.clearRect(0, 0, 160, 160); drawMedal(c, medal, 160); }
  $('play').focus({ preventScroll: true });
}
function showTitle(gift) { menu('title', 'Koi Swirl', titleLine() + (gift ? `\nDaily gift: ${gift} lotus` : ''), 'Play'); }
function showResults() {
  const record = G.score > G.bestBefore && G.score > 0, medal = medalFor(G.score);
  const lines = [record ? 'New best!' : `Best ${save.best}`];
  if (medal) lines.unshift(medal.name);
  lines.push(`${G.runHops} hops · ${G.runLotus + G.paid} lotus earned`);
  if (record) Sound.play('gliss_swell', { vol: .5 }); else if (medal) Sound.play('tree0', { vol: .5 });
  G.countFrom = performance.now();
  menu('results', 'Score 0', lines.join('\n'), 'Play again');
}
function start() {
  refreshMissions();
  G.mode = 'play'; newPond(); G.bestBefore = save.best; closePanel();
  $('menu').hidden = true; $('play').blur(); Sound.music.calm = false; showHud();
}
// Spend lotus to carry on from the next pad, once per swim.
function revive() {
  if (G.mode !== 'over' || G.usedContinue || save.purse < CONTINUE_COST || Platform.paused || tooSoon()) return;
  Sound.wake();
  save.purse -= CONTINUE_COST; G.usedContinue = true;
  G.mode = 'play'; G.slowmo = 0; Sound.music.calm = false;
  rescue(); words(koi.x, koi.y - 40, 'Second chance!');
  $('menu').hidden = true; $('revive').blur(); showHud(); Platform.store();
}
// Ignore a tap that was meant for the pond and lands just as the results appear.
const tooSoon = () => G.mode === 'over' && performance.now() - G.countFrom < 350;
function unpause() { G.mode = 'play'; $('menu').hidden = true; $('play').blur(); showHud(); }
function press() {                                         // the main button
  if (Platform.paused || tooSoon()) return;
  Sound.wake();
  if (G.mode === 'title' || (G.mode === 'over' && !$('menu').hidden)) start();
  else if (G.mode === 'hold') unpause();
}

// ---------- Panels ----------
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const lotusIcon = () => { const i = $('lotusIcon').cloneNode(true); i.removeAttribute('id'); return i; };

function koiCard(k) {
  const open = save.unlocked.includes(k.id), card = el('button', 'card' + (open ? '' : ' locked') + (save.koi === k.id ? ' chosen' : '')), pic = el('canvas');
  card.setAttribute('aria-pressed', String(save.koi === k.id));
  if (!open) card.setAttribute('aria-disabled', 'true');
  pic.width = 220; pic.height = 120;
  const c = pic.getContext('2d'), body = Array.from({ length: 14 }, (_, i) => ({ x: 148 - i * 4.6 * Math.cos(i * .035), y: 54 + Math.sin(i * .3) * 9 }));
  c.translate(-60, -34); c.scale(1.55, 1.55);
  const pts = spine(body, 13, 1.3, .03);
  if (open) drawKoi(c, pts, k, 1.3); else { c.globalAlpha = .3; drawKoi(c, pts, { base: '#cfe6ee', fin: '#cfe6ee', spots: [] }, 1.3); }
  const p = k.progress && !open ? k.progress(save) : null;
  card.append(pic, el('b', '', open ? k.name : '???'),
    el('span', '', open ? (save.koi === k.id ? 'Swimming now' : 'Tap to choose') : k.goal + (p ? ` (${Math.min(p[0], p[1])} of ${p[1]})` : '')));
  card.addEventListener('click', () => {
    Sound.wake();
    if (!open) return;
    save.koi = k.id; koi.kind = k; Platform.store(); Sound.play('pop1', { vol: .4 }); fillKoi();
  });
  return card;
}
function fillKoi() { $('koiGrid').replaceChildren(...KOI.map(koiCard)); }

function fillMissions() {
  $('missionList').replaceChildren(...save.missions.map(m => {
    const row = el('div', 'line' + (m.done ? ' done' : '')), bar = el('div', 'bar'), fill = el('i'), pay = el('span', 'pay', m.done ? 'Done' : '+' + m.pay);
    fill.style.width = Math.round(m.have / m.n * 100) + '%'; bar.append(fill);
    if (!m.done) pay.append(lotusIcon());
    const left = el('div', 'grow'); left.append(el('b', '', missionText(m)), bar, el('small', '', `${m.have} of ${m.n}`));
    row.append(left, pay);
    return row;
  }));
}
function fillShop() {
  setText('shopPurse', String(save.purse));
  $('shopList').replaceChildren(...UPGRADES.map(u => {
    const lv = level(u.id), cost = u.costs[lv], row = el('div', 'line'), left = el('div', 'grow'), pips = el('div', 'pips');
    for (let i = 0; i < u.costs.length; i++) pips.append(el('i', i < lv ? 'on' : ''));
    left.append(el('b', '', u.name), el('small', '', u.about), pips);
    const b = el('button', 'buy', cost === undefined ? 'Max' : String(cost));
    if (cost !== undefined) b.append(lotusIcon());
    b.disabled = cost === undefined || save.purse < cost;
    b.setAttribute('aria-label', cost === undefined ? `${u.name}: fully upgraded` : `Buy ${u.name} for ${cost} lotus`);
    b.addEventListener('click', () => {
      Sound.wake();
      if (buy(u)) { Sound.play('bell', { vol: .5 }); Sound.note('chime', 66 + lv * 2, { vol: .3 }); fillShop(); $('shopList').querySelectorAll('.buy')[UPGRADES.indexOf(u)].focus({ preventScroll: true }); }
    });
    row.append(left, b);
    return row;
  }));
}
function fillSettings() {
  for (const [id, key] of [['setMusic', 'music'], ['setSounds', 'sounds'], ['setBuzz', 'buzz']]) {
    $(id).setAttribute('aria-pressed', String(save[key])); $(id).lastElementChild.textContent = save[key] ? 'On' : 'Off';
  }
  $('setBuzz').hidden = !Platform.canBuzz;
}
const FILL = { koiPanel: fillKoi, missionPanel: fillMissions, shopPanel: fillShop, settingsPanel: fillSettings };
function openPanel(name) {
  Sound.wake(); Sound.play('pop1', { vol: .4 });
  G.panel = name; $('menu').hidden = true; $(name).hidden = false;
  FILL[name]();
  if (name === 'koiPanel') G.newKoi = [];
  $(name).querySelector('.back').focus({ preventScroll: true });
}
function closePanel() {
  if (!G.panel) return;
  $(G.panel).hidden = true; G.panel = null;
  if (G.mode === 'title') showTitle(0);
  else if (G.mode === 'over') { menu('results', `Score ${G.score}`, shown.message, 'Play again'); }
}

// Two koi chasing each other in a ring, above the title.
function drawLogo(time) {
  const c = $('logo').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 300, 220);
  c.setTransform(2, 0, 0, 2, 150, 110);
  [koi.kind, koi.kind.id === 'ogon' ? KOI[0] : KOI[1]].forEach((kind, n) => {
    const a0 = (still ? .6 : time * 1.5) + n * Math.PI, R = 30;
    const body = Array.from({ length: 14 }, (_, i) => ({ x: Math.cos(a0 - i * 4.6 / R) * R, y: Math.sin(a0 - i * 4.6 / R) * R * .82 }));
    drawKoi(c, spine(body, 13, time, .03), kind, time);
  });
}

// ---------- The loop ----------
function tick(now) {
  frame = requestAnimationFrame(tick);
  const passed = Math.min(.1, (now - last) / 1000); last = now;
  if (G.slowmo > 0) G.slowmo -= passed;
  spare += passed * (G.slowmo > 0 ? .3 : 1);               // a moment of slow motion after a miss
  while (spare >= STEP) { if (G.mode !== 'hold') step(STEP); spare -= STEP; }
  const [hw, topY, bottom] = draw();
  if (G.mode !== 'hold') stepFloaters(passed, hw, topY, bottom);
  showTexts();
  Sound.tick();
  if (G.mode === 'over' && $('menu').hidden && !G.panel && (G.overFor += passed) > .75) showResults();
  if (!$('menu').hidden) {
    if ($('menu').dataset.kind === 'title') drawLogo(now / 1000);
    else if ($('menu').dataset.kind === 'results') {       // the score counts up
      const f = clamp((now - G.countFrom) / 700, 0, 1);
      setText('heading', `Score ${Math.round(G.score * (1 - (1 - f) * (1 - f)))}`);
    }
  }
  // If the device cannot keep up, draw the water a little smaller. It never goes back up, to avoid flicker.
  slow = passed > .024 ? slow + 1 : Math.max(0, slow - 2);
  if (slow > 50 && quality > .4) { quality *= .75; slow = 0; resize(); }
}
function run() { cancelAnimationFrame(frame); last = performance.now(); spare = 0; frame = requestAnimationFrame(tick); }

// ---------- Controls ----------
addEventListener('resize', resize);
pond.addEventListener('pointerdown', e => {
  if (Platform.paused || !e.isPrimary || e.button) return;
  Sound.wake();
  if (G.mode === 'play') leave();
});
$('play').addEventListener('click', press);
$('revive').addEventListener('click', revive);
for (const [id, panel] of [['openKoi', 'koiPanel'], ['openMissions', 'missionPanel'], ['openShop', 'shopPanel'], ['openSettings', 'settingsPanel']])
  $(id).addEventListener('click', () => openPanel(panel));
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => { Sound.play('pop0', { vol: .4 }); closePanel(); });
for (const [id, key] of [['setMusic', 'music'], ['setSounds', 'sounds'], ['setBuzz', 'buzz']])
  $(id).addEventListener('click', () => {
    save[key] = !save[key]; Sound.wake(); Sound.applySettings(); fillSettings(); Platform.store();
    if (key === 'buzz') Platform.buzz(20); else Sound.play('pop1', { vol: .4 });
  });
addEventListener('keydown', e => {
  if (Platform.paused || e.repeat) return;
  if (e.key === 'Escape') { if (G.panel) closePanel(); else if (G.mode === 'hold') press(); return; }
  if (G.panel || e.target instanceof HTMLButtonElement || ![' ', 'Enter', 'ArrowUp'].includes(e.key)) return;
  e.preventDefault();
  Sound.wake();
  if (G.mode === 'play') leave(); else press();
});
addEventListener('contextmenu', e => e.preventDefault());

if (yt) {
  addEventListener('error', () => yt.health.logError());
  addEventListener('unhandledrejection', () => yt.health.logError());
  yt.system.onAudioEnabledChange(on => { Platform.audioOn = on; if (on) Sound.wake(); else Sound.sleep(); });
  yt.system.onPause(() => {
    Platform.paused = true; cancelAnimationFrame(frame); Sound.sleep();
    if (G.mode === 'play') { G.mode = 'hold'; menu('paused', 'Paused', `Score ${G.score}`, 'Resume'); showHud(); showTexts(); }
    Platform.store();
  });
  yt.system.onResume(() => { Platform.paused = false; if (Sound.state !== 'none') Sound.wake(); run(); });
}

// ---------- Start-up ----------
(async () => {
  Water.init($('water'));
  newPond(); resize(); draw();
  if (yt) yt.game.firstFrameReady();
  Sound.load();                                            // sounds arrive in the background
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await Promise.race([Promise.all([Platform.load(), document.fonts.load('24px Lilita').catch(() => {})]), wait(4000)]);
  koi.kind = koiById(save.koi);
  refreshMissions();
  const gift = dailyGift();
  checkGoals(); Platform.store();
  G.mode = 'title';
  showTitle(gift);
  if (!Platform.paused) run();
  if (yt) yt.game.gameReady();
})();
