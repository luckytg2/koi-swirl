'use strict';
/* Screens and buttons: the score display, menus, results, levels, shop, koi, missions, awards and settings.
   Also the loop that runs the game, the controls, and start-up. */

let frame = 0, last = 0, spare = 0, slow = 0;
const shown = {};
function setText(id, text) { if (shown[id] !== text) { shown[id] = text; $(id).textContent = text; } }
const titleLine = () => (save.best ? `Best ${save.best}` : 'One tap. Hop from pad to pad.');
const ended = () => G.mode === 'over' || G.mode === 'won';
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const icon = name => { const i = $('icon' + name).cloneNode(true); i.removeAttribute('id'); i.classList.remove('stash'); return i; };
const lotusIcon = () => icon('Lotus');

// ---------- While playing ----------
function showHud() {
  const hud = $('hud');
  hud.hidden = G.mode !== 'play';
  if (shown.score !== String(G.score) && G.score > 0 && !still) { $('score').classList.remove('pop'); void $('score').offsetWidth; $('score').classList.add('pop'); }
  setText('score', String(G.score)); setText('purse', String(save.purse));
  const full = G.dragon > 0 ? G.dragon / G.dragonFull : G.pearls / pearlsNeeded();
  $('pearlFill').style.width = Math.round(clamp(full, 0, 1) * 100) + '%';
  $('pearl').classList.toggle('on', G.dragon > 0);
  $('progress').hidden = !G.level;
  if (G.level) setText('progress', `${Math.min(G.cur.row, G.level.pads)} of ${G.level.pads}`);
  $('combo').hidden = G.lotusCombo < 2; setText('combo', `Combo x${Math.min(G.lotusCombo, 5)}`);
  if (!hud.hidden) hudBottom = hud.getBoundingClientRect().bottom;
  showAbility();
}
function showTexts() {
  const playing = G.mode === 'play';
  setText('hint', playing && G.time < G.hintUntil ? G.hint : playing && G.cur.row === 0 && !koi.flying && !save.taught ? 'Tap when the dots turn gold' : '');
  const banner = (playing || G.mode === 'won') && G.time < G.bannerUntil;
  setText('banner', banner ? G.banner : '');
  $('banner').classList.toggle('show', banner);
  if (playing && G.dragon > 0) $('pearlFill').style.width = Math.round(clamp(G.dragon / G.dragonFull, 0, 1) * 100) + '%';
  if (playing) showAbility();
}
// The ability button: a ring that empties while the ability runs and fills again while it recharges.
function showAbility() {
  const b = $('ability'), k = koi.kind, on = G.mode === 'play';
  if (b.hidden === on) b.hidden = !on;
  if (!on) return;
  const state = G.abLeft > 0 ? 'on' : G.abCool > 0 ? 'wait' : 'ready';
  const part = state === 'on' ? G.abLeft / G.abFull : state === 'wait' ? 1 - G.abCool / G.abCoolFull : 1;
  const text = part.toFixed(2);
  if (shown.abPart !== text) { shown.abPart = text; b.style.setProperty('--part', text); }
  if (b.dataset.state !== state) { b.dataset.state = state; b.setAttribute('aria-label', `${k.abilityName}: ${state === 'ready' ? 'ready' : state === 'on' ? 'running' : 'recharging'}`); }
  setText('abilityTime', state === 'wait' ? String(Math.ceil(G.abCool)) : state === 'on' ? String(Math.ceil(G.abLeft)) : k.auto ? 'Auto' : 'Use');
  setText('abilityName', k.abilityName);
}

// Small messages that slide in at the top: purchases, achievements, and what you cannot afford.
const toasts = [];
let toastUntil = 0;
function toast(text, extra = '') {
  toasts.push([text, extra]);
  if (toasts.length > 2) toasts.splice(0, toasts.length - 2);      // never fall far behind what the player is doing
  toastUntil = Math.min(toastUntil, performance.now() + 600);      // one already showing makes way sooner
  if (!frame || Platform.paused) showToasts(performance.now());
}
function showToasts(now) {
  if (now < toastUntil) return;
  const next = toasts.shift(), box = $('toast');
  if (!next) { if (!box.hidden) box.hidden = true; return; }
  box.hidden = true; void box.offsetWidth;                  // start the slide-in again
  $('toastText').textContent = next[0]; $('toastExtra').textContent = next[1];
  $('toastExtra').hidden = !next[1];
  box.hidden = false; toastUntil = now + (toasts.length ? 1000 : 2400);
  if (next[1]) Sound.play('bell', { vol: .45 });
}
const short = cost => toast(`Not enough lotus. You need ${cost - save.purse} more.`);

// ---------- Menus ----------
// The line under the buttons: what to save up for next.
function koiLine() {
  const k = nextKoi();
  return (k ? `Next koi: ${k.name}, ${k.price} lotus` : 'You own every koi!') + `\nYou have ${save.purse} lotus`;
}
let lastMenu = null;
// kind: 'title', 'results' (a swim ended), 'won' (a level was finished) or 'paused'
function menu(kind, title, text, button) {
  lastMenu = [kind, title, text, button];
  $('menu').hidden = false; $('menu').dataset.kind = kind;
  setText('heading', title); setText('message', text); setText('play', button);
  const extra = kind !== 'paused';
  setText('goal', extra ? koiLine() : '');
  $('more').hidden = !extra; $('levels').hidden = !extra; $('play').hidden = false;
  setText('levelsCount', `${totalStars()} of ${LEVELS.length * 3}`);
  $('logo').hidden = kind !== 'title';
  const k = nextKoi();
  $('openKoi').classList.toggle('new', !!k && save.purse >= k.price);
  $('openMissions').classList.toggle('new', canCollect());
  $('openShop').classList.toggle('new', save.freeChests > 0);
  const chance = kind === 'results' && G.mode === 'over' && !G.usedContinue && save.purse >= chanceCost();
  $('revive').hidden = !chance; setText('reviveCost', chanceCost() ? String(chanceCost()) : 'Free');
  const medal = kind === 'results' && !G.level ? medalFor(G.score) : null, pic = $('medal');
  pic.hidden = !medal && kind !== 'won';
  if (!pic.hidden) {
    const c = pic.getContext('2d'); c.clearRect(0, 0, 160, 160);
    if (kind === 'won') drawStars(c, G.wonStars, 160); else drawMedal(c, medal, 160);
  }
  pic.classList.toggle('wide', kind === 'won');
  $('play').focus({ preventScroll: true });
}
const chanceCost = () => (G.freeChance ? 0 : CONTINUE_COST);
function showTitle() { menu('title', 'Koi Swirl', titleLine(), 'Play'); }
function showResults() {
  G.countFrom = performance.now(); G.banner = '';
  if (G.mode === 'won') {
    const lv = G.level, i = G.levelIndex, line = goal => `${goalText(goal)}: ${goalMet(goal, G.count, G.score) ? 'done' : `${goalHave(goal, G.count, G.score)} of ${goal[1]}`}`;
    const lines = [line(lv.two), line(lv.three)], prize = STAR_PAY * G.newStars + (G.firstClear ? lv.first : 0);
    if (prize) lines.push(`Reward: ${prize} lotus`);
    const more = i + 1 < LEVELS.length;
    if (more && !levelOpen(i + 1)) lines.push(`Earn ${STARS_TO_UNLOCK} stars here to open the next level`);
    Sound.play('tree0', { vol: .5 });
    menu('won', `Level ${i + 1} complete!`, lines.join('\n'), more && levelOpen(i + 1) ? 'Next level' : 'Play again');
  } else if (G.level) {
    menu('results', `Level ${G.levelIndex + 1}`, `${G.level.name}\nYou reached pad ${G.cur.row} of ${G.level.pads}`, 'Try again');
  } else {
    const record = G.score > G.bestBefore && G.score > 0, medal = medalFor(G.score);
    const lines = [record ? 'New best!' : `Best ${save.best}`];
    if (medal) lines.unshift(medal.name);
    lines.push(`${G.runHops} hops · ${G.runLotus + G.paid} lotus earned`);
    if (record) Sound.play('gliss_swell', { vol: .5 }); else if (medal) Sound.play('tree0', { vol: .5 });
    menu('results', 'Score 0', lines.join('\n'), 'Play again');
  }
}
// Begin a swim: an endless one, or level number `index` (counted from 0).
function start(index = null) {
  dailyMissions();
  G.levelIndex = index; G.level = index === null ? null : LEVELS[index];
  G.mode = 'play'; newPond(); usePacks(); G.bestBefore = save.best; closePanel(true);
  $('menu').hidden = true; $('play').blur(); Sound.music.calm = false; showHud();
  if (G.level) {
    say(`Level ${index + 1}`, 2.8);
    if (save.taught) hint(G.level.current && !save.stars[index] ? 'The current carries you sideways. Watch the streaks.' : starGoals(G.level), 6);
  }
}
// Carry on from the next pad, once per swim: for lotus, or free with an Extra life.
function revive() {
  if (G.mode !== 'over' || G.usedContinue || Platform.paused || tooSoon() || !spend(chanceCost())) return;
  Sound.wake();
  G.usedContinue = true; G.freeChance = false;
  G.mode = 'play'; G.slowmo = 0; Sound.music.calm = false;
  $('menu').hidden = true; $('revive').blur();
  rescue(); words(koi.x, koi.y - 40, 'Second chance!');
  showHud(); Platform.store();
}
// Ignore a tap that was meant for the pond and lands just as the results appear.
const tooSoon = () => ended() && performance.now() - G.countFrom < 350;
function unpause() { G.mode = 'play'; $('menu').hidden = true; $('play').blur(); showHud(); }
function press() {                                         // the main button
  if (Platform.paused || tooSoon()) return;
  Sound.wake();
  if (G.mode === 'title') start();
  else if (G.mode === 'hold') unpause();
  else if ($('menu').hidden) return;
  else if (G.mode === 'over') start(G.levelIndex);
  else if (G.mode === 'won') start(G.levelIndex + 1 < LEVELS.length && levelOpen(G.levelIndex + 1) ? G.levelIndex + 1 : G.levelIndex);
}

// ---------- Panels ----------
// A row in a list: a title, smaller lines under it, and something on the right.
function line(title, notes, right, cls) {
  const row = el('div', 'line' + (cls ? ' ' + cls : '')), left = el('div', 'grow');
  left.append(el('b', '', title), ...notes.filter(Boolean).map(n => (typeof n === 'string' ? el('small', '', n) : n)));
  row.append(left, ...[].concat(right).filter(Boolean));
  return row;
}
// A yellow button with a price on it. It always answers: either it buys, or it says how much is missing.
function priceButton(cost, label, act) {
  const b = el('button', 'buy' + (save.purse < cost ? ' dear' : ''), label ? label + ' ' : '');
  b.append(cost ? String(cost) : 'Free', lotusIcon());
  b.addEventListener('click', () => { Sound.wake(); if (save.purse < cost) { Sound.play('knock', { vol: .4 }); short(cost); } else act(); });
  return b;
}
const plainButton = (text, cls, act) => { const b = el('button', 'buy ' + cls, text); b.addEventListener('click', () => { Sound.wake(); Sound.play('pop1', { vol: .4 }); act(); }); return b; };
const bought = name => { Sound.play('bell', { vol: .55 }); Sound.note('chime', 68, { vol: .3 }); toast(`Bought: ${name}`); for (const a of checkAwards()) toast(`Achievement: ${a.name}`, `+${a.pay}`); };
// Fill a panel again and put the keyboard back where it was.
function refill(fill, list, index) { fill(); const b = $(list).querySelectorAll('button')[index]; (b || $(G.panel).querySelector('.back')).focus({ preventScroll: true }); }
const indexIn = (list, b) => [...$(list).querySelectorAll('button')].indexOf(b);

// Levels
function fillLevels() {
  setText('levelNote', `Stars: ${totalStars()} of ${LEVELS.length * 3}. Earn ${STARS_TO_UNLOCK} stars in a level to open the next one.`);
  const next = nextLevel(), parts = [];
  PONDS.forEach((pond, w) => {
    const from = w * LEVELS_PER_POND, stars = save.stars.slice(from, from + LEVELS_PER_POND).reduce((a, b) => a + (b || 0), 0);
    const head = el('div', 'pond' + (levelOpen(from) ? '' : ' locked')), title = el('h3', '', pond.name), count = el('span', 'count', `${stars} of ${LEVELS_PER_POND * 3}`);
    count.prepend(icon('Star'));
    head.append(title, el('small', '', `${pond.grade} · ${pond.about}`), count);
    const grid = el('div', 'lvgrid');
    for (let i = from; i < from + LEVELS_PER_POND; i++) {
      const lv = LEVELS[i], open = levelOpen(i), got = save.stars[i] || 0, b = el('button', 'lv' + (open ? '' : ' locked') + (i === next ? ' next' : '') + (lv.boss ? ' boss' : ''));
      b.setAttribute('aria-label', open ? `Level ${i + 1}, ${lv.name}, ${got} of 3 stars${lv.boss ? ', guardian' : ''}` : `Level ${i + 1}, locked`);
      const stars = el('span', 'stars');
      if (open) for (let s = 0; s < 3; s++) { const st = icon('Star'); if (s < got) st.classList.add('on'); stars.append(st); } else stars.append(icon('Lock'));
      b.append(el('b', '', String(i + 1)), stars);
      b.addEventListener('click', () => {
        Sound.wake();
        if (open) { Sound.play('pop1', { vol: .4 }); start(i); } else { Sound.play('knock', { vol: .4 }); toast(`Earn ${STARS_TO_UNLOCK} stars in level ${i} first`); }
      });
      grid.append(b);
    }
    parts.push(head, grid);
  });
  $('levelList').replaceChildren(...parts);
}
// Bring the level to play next into view, and put the keyboard on it.
function showNextLevel() {
  const b = $('levelList').querySelector('.lv.next');
  if (!b) return;
  b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true });
}

// Shop: five sections
const TABS = [['koi', 'Koi'], ['upgrades', 'Upgrades'], ['packs', 'Power-ups'], ['style', 'Style'], ['pond', 'Pond']];
let tab = 'koi';
function koiPicture(k, w, h, zoom) {
  const pic = el('canvas'); pic.width = w; pic.height = h;
  const c = pic.getContext('2d'), body = Array.from({ length: 14 }, (_, i) => ({ x: 148 - i * 4.6 * Math.cos(i * .035), y: 54 + Math.sin(i * .3) * 9 }));
  c.translate(-60 * zoom / 1.55, -34 * zoom / 1.55); c.scale(zoom, zoom);
  drawKoi(c, spine(body, 13, 1.3, .03), k, 1.3);
  return pic;
}
function koiCard(k) {
  const own = ownsKoi(k), on = save.koi === k.id, card = el('button', 'card' + (own ? '' : ' locked') + (on ? ' chosen' : ''));
  const rare = el('small', 'rare', RARITY[k.rarity].name); rare.style.color = RARITY[k.rarity].tone;
  const foot = el('span', 'foot');
  if (own) foot.textContent = on ? 'Equipped' : 'Owned'; else { foot.append(String(k.price), lotusIcon()); foot.classList.add(save.purse >= k.price ? 'price' : 'dear'); }
  card.append(koiPicture(k, 220, 120, 1.55), el('b', '', k.name), rare, el('span', '', k.abilityName), foot);
  card.addEventListener('click', () => { Sound.wake(); Sound.play('pop1', { vol: .4 }); seen = k; openPanel('koiDetail', 'shopPanel'); });
  return card;
}
function slotRows(slot) {
  return ITEMS.filter(it => it.slot === slot).map(it => {
    const have = owns(it), on = isOn(it), decor = slot === 'decor';
    let right;
    if (!have) right = it.chest ? el('span', 'pay', 'Chest only') : priceButton(it.price, '', () => { const i = indexIn('shopList', right); if (buyItem(it)) { bought(it.name); refill(fillShop, 'shopList', i); } });
    else right = plainButton(decor ? (on ? 'On' : 'Off') : on ? 'Wearing' : 'Wear', on ? 'on' : 'plain', () => { const i = indexIn('shopList', right); if (decor || !on) wear(it); refill(fillShop, 'shopList', i); });
    const dot = it.tone ? el('i', 'dot') : null;
    if (dot) dot.style.background = Array.isArray(it.tone) ? `linear-gradient(90deg, ${it.tone.join(', ')})` : it.tone.includes(',') ? `rgb(${it.tone})` : it.tone;
    if (it.tint) { const d = el('i', 'dot'); d.style.background = `rgb(${it.tint.map(v => Math.round(Math.min(1, v * .5) * 255)).join(',')})`; return line(it.name, [it.about], [d, right], have && on ? 'on' : ''); }
    return line(it.name, [it.about, it.chest && !have ? 'Found in the Lucky Lotus Chest' : ''], [dot, right], have && on && !decor ? 'on' : '');
  });
}
const heading = text => el('h3', '', text);
function fillShop() {
  setText('shopPurse', String(save.purse));
  $('shopTabs').replaceChildren(...TABS.map(([id, name]) => {
    const b = el('button', 'tab' + (tab === id ? ' on' : ''), name);
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(tab === id));
    b.addEventListener('click', () => { Sound.wake(); Sound.play('pop1', { vol: .3 }); tab = id; fillShop(); $('shopPanel').scrollTop = 0; $('shopTabs').children[TABS.findIndex(t => t[0] === id)].focus({ preventScroll: true }); });
    return b;
  }));
  const list = $('shopList'); list.className = 'list' + (tab === 'koi' ? ' koi' : '');
  if (tab === 'koi') list.replaceChildren(...KOI.map(koiCard));
  else if (tab === 'upgrades') {
    const rows = [];
    for (const u of UPGRADES) {
      if (!rows.length || u.group !== UPGRADES[UPGRADES.indexOf(u) - 1].group) rows.push(heading(u.group));
      const lv = level(u.id), cost = u.costs[lv], pips = el('div', 'pips');
      for (let i = 0; i < u.costs.length; i++) pips.append(el('i', i < lv ? 'on' : ''));
      const right = cost === undefined ? el('span', 'pay', 'Max') : priceButton(cost, '', () => { const i = indexIn('shopList', right); if (buy(u)) { bought(`${u.name}, level ${lv + 1}`); refill(fillShop, 'shopList', i); } });
      rows.push(line(u.name, [u.about, pips], right));
    }
    list.replaceChildren(...rows);
  } else if (tab === 'packs') {
    list.replaceChildren(el('p', 'note', 'Buy power-ups to keep. The ones switched on are used at the start of your next swim, one each.'), ...PACKS.map(p => {
      const n = packCount(p.id), on = save.armed[p.id] !== false;
      const use = n ? plainButton(on ? 'On' : 'Off', on ? 'on' : 'plain', () => { const i = indexIn('shopList', use); save.armed[p.id] = !on; Platform.store(); refill(fillShop, 'shopList', i); }) : null;
      const b = priceButton(p.price, '', () => { const i = indexIn('shopList', b); if (buyPack(p)) { bought(p.name); refill(fillShop, 'shopList', i); } });
      return line(p.name, [p.about, `You have ${n}`], [use, b]);
    }));
  } else if (tab === 'style') {
    const chest = plainButton(save.freeChests ? 'Open free' : 'Look', 'gold', () => openPanel('chestPanel', 'shopPanel'));
    list.replaceChildren(line('Lucky Lotus Chest', ['A random style for your koi', `${CHEST.price} lotus a chest`], chest, 'chest'),
      ...['trail', 'glow', 'splash'].flatMap(slot => [heading(SLOTS[slot]), ...slotRows(slot)]));
  } else list.replaceChildren(heading(SLOTS.water), ...slotRows('water'), heading(SLOTS.decor), ...slotRows('decor'));
}

// One koi, large: what it does, what it costs, and the button to buy or equip it.
let seen = KOI[0];
function fillKoi() {
  const k = seen, own = ownsKoi(k), on = save.koi === k.id, act = $('koiAct');
  setText('koiName', k.name); setText('koiRarity', RARITY[k.rarity].name); $('koiRarity').style.color = RARITY[k.rarity].tone;
  setText('koiAbout', k.about); setText('koiAbility', 'Ability: ' + k.abilityName); setText('koiDoes', k.does);
  const time = abilityTime(k), cool = Math.round(abilityCooldown(k));
  setText('koiTimes', `${k.auto ? 'Works by itself' : time ? `Lasts ${time.toFixed(1)} seconds` : 'Works at once'} · Ready again after ${cool} seconds`);
  act.replaceChildren(); act.className = 'main' + (own ? ' second' : save.purse < k.price ? ' dear' : '');
  if (!own) act.append('Purchase ', String(k.price), lotusIcon()); else act.textContent = on ? 'Equipped' : 'Equip';
  act.disabled = own && on;
}
function koiAction() {
  const k = seen;
  Sound.wake();
  if (!ownsKoi(k)) {
    if (save.purse < k.price) { Sound.play('knock', { vol: .4 }); short(k.price); return; }
    if (buyKoi(k)) { Sound.play('gliss_up', { vol: .45 }); bought(k.name); }
  } else if (equipKoi(k)) { Sound.play('pop2', { vol: .5 }); toast(`${k.name} is now swimming`); }
  fillKoi(); (act => (act.disabled ? $('koiDetail').querySelector('.back') : act).focus({ preventScroll: true }))($('koiAct'));
}
function drawKoiView(time) {
  const c = $('koiView').getContext('2d'), k = seen;
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 440, 300);
  const halo = c.createRadialGradient(220, 150, 10, 220, 150, 150);
  halo.addColorStop(0, RARITY[k.rarity].tone + '55'); halo.addColorStop(1, RARITY[k.rarity].tone + '00');
  c.fillStyle = halo; c.fillRect(0, 0, 440, 300);
  c.setTransform(3.4, 0, 0, 3.4, 220, 150);
  const a0 = still ? .6 : time * 1.2, R = 26;
  const body = Array.from({ length: 14 }, (_, i) => ({ x: Math.cos(a0 - i * 4.6 / R) * R, y: Math.sin(a0 - i * 4.6 / R) * R * .8 }));
  drawKoi(c, spine(body, 13, time, .03), k, time);
}

// Daily missions
function fillMissions() {
  dailyMissions();
  setText('missionClock', untilNewMissions());
  $('missionList').replaceChildren(...save.missions.map(m => {
    const bar = el('div', 'bar'), fill = el('i'); fill.style.width = Math.round(m.have / m.n * 100) + '%'; bar.append(fill);
    let right;
    if (m.got) { right = el('span', 'pay claimed', 'Claimed'); right.prepend(icon('Check')); }
    else if (m.done) {
      right = el('button', 'buy', 'Collect ' + m.pay); right.append(lotusIcon());
      right.addEventListener('click', () => {
        Sound.wake(); const i = indexIn('missionList', right);
        if (collect(m)) { Sound.play('bell', { vol: .5 }); Sound.note('chime', 71, { vol: .3 }); toast('Mission reward', `+${m.pay}`); for (const a of checkAwards()) toast(`Achievement: ${a.name}`, `+${a.pay}`); }
        refill(fillMissions, 'missionList', i);
      });
    } else { right = el('span', 'pay', '+' + m.pay); right.append(lotusIcon()); }
    return line(MISSIONS[m.id].name, [missionText(m), bar, `${m.have} of ${m.n}`], right, m.got ? 'done' : m.done ? 'ready' : '');
  }));
}

// Awards: statistics on top, achievements below
function fillAwards() {
  $('statGrid').replaceChildren(...STATS.map(([name, value]) => { const box = el('div', 'stat'); box.append(el('b', '', String(value())), el('small', '', name)); return box; }));
  setText('awardNote', `Achievements: ${save.awards.length} of ${AWARDS.length}`);
  $('awardList').replaceChildren(...AWARDS.map(a => {
    const got = save.awards.includes(a.id), have = Math.min(stat(a.stat), a.n), bar = el('div', 'bar'), fill = el('i');
    fill.style.width = Math.round(have / a.n * 100) + '%'; bar.append(fill);
    const right = el('span', 'pay' + (got ? ' claimed' : ''), got ? 'Done' : '+' + a.pay); if (got) right.prepend(icon('Check')); else right.append(lotusIcon());
    return line(a.name, [a.text, bar, a.n > 1 ? `${have.toLocaleString('en')} of ${a.n.toLocaleString('en')}` : ''], right, got ? 'done' : '');
  }));
}

// The reward for coming back: seven days, then round again
function fillGift() {
  const gift = loginGift();
  if (!gift) { closePanel(); return; }
  setText('giftNote', gift.streak > 1 ? `Day ${gift.streak} in a row. Come back tomorrow for the next one.` : 'Come back every day. Each day in a row gives more.');
  $('giftDays').replaceChildren(...LOGIN.map((n, i) => {
    const box = el('div', 'day' + (i < gift.slot ? ' past' : i === gift.slot ? ' today' : ''));
    const pay = el('b', '', String(n)); pay.append(lotusIcon());
    box.append(el('small', '', i === gift.slot ? 'Today' : `Day ${i + 1}`), pay, el('small', '', i === LOGIN.length - 1 ? '+ free chest' : i < gift.slot ? 'Taken' : ''));
    return box;
  }));
}
function takeGift() {
  Sound.wake();
  const gift = claimLogin();
  if (gift) {
    Sound.play('bell', { vol: .6 }); Sound.play('gliss_up', { vol: .4 });
    toast('Daily reward', `+${gift.lotus}`);
    if (gift.chest) toast('A free Lucky Lotus Chest is waiting in Shop, Style');
    for (const a of checkAwards()) toast(`Achievement: ${a.name}`, `+${a.pay}`);
  }
  closePanel();
}

// Lucky Lotus Chest
function fillChest(prize) {
  setText('chestBack', String(CHEST.back)); setText('chestPurse', String(save.purse));
  const open = $('chestOpen'), free = save.freeChests > 0;
  open.replaceChildren(); open.className = 'main' + (!free && save.purse < CHEST.price ? ' dear' : '');
  if (free) open.textContent = `Open a free chest (${save.freeChests})`; else open.append('Open ', String(CHEST.price), lotusIcon());
  $('chestPrize').hidden = !prize;
  if (prize) {
    setText('prizeName', prize.item.name); setText('prizeTier', CHEST.names[prize.tier]);
    setText('prizeNote', prize.dup ? `You already own it: ${CHEST.back} lotus back` : `New ${SLOTS[prize.item.slot].toLowerCase()}. You are wearing it now.`);
    $('chestPrize').dataset.tier = prize.tier; $('chestPrize').classList.remove('pop'); void $('chestPrize').offsetWidth; $('chestPrize').classList.add('pop');
  }
  $('chestRates').replaceChildren(heading('What can be inside'), ...Object.entries(CHEST.rates).map(([tier, share]) =>
    line(`${CHEST.names[tier]}: ${share} in 100`, [ITEMS.filter(i => i.tier === tier).map(i => i.name + (owns(i) ? ' (owned)' : '')).join(', ')], null, 'tier-' + tier)));
}
function chestAction() {
  Sound.wake();
  if (!save.freeChests && save.purse < CHEST.price) { Sound.play('knock', { vol: .4 }); short(CHEST.price); return; }
  const prize = openChest();
  if (!prize) return;
  Sound.play('gong_soft', { vol: .5 }); Sound.play(prize.tier === 'epic' ? 'gliss_swell' : 'gliss_up', { vol: .5 });
  fillChest(prize);
}

function fillSettings() {
  for (const [id, key] of [['setMusic', 'music'], ['setSounds', 'sounds'], ['setBuzz', 'buzz']]) {
    $(id).setAttribute('aria-pressed', String(save[key])); $(id).lastElementChild.textContent = save[key] ? 'On' : 'Off';
  }
  $('setBuzz').hidden = !Platform.canBuzz;
}
const FILL = { levelPanel: fillLevels, shopPanel: fillShop, koiDetail: fillKoi, missionPanel: fillMissions, awardPanel: fillAwards, giftPanel: fillGift, chestPanel: () => fillChest(), settingsPanel: fillSettings };
// parent: the panel to go back to (the shop, for a koi's details and for the chest).
function openPanel(name, parent = null) {
  Sound.wake();
  if (G.panel) $(G.panel).hidden = true;
  G.panel = name; G.panelParent = parent; $('menu').hidden = true; $(name).hidden = false; $(name).scrollTop = 0;
  FILL[name]();
  if (G.panel === name) ($(name).querySelector('.back') || $('giftTake')).focus({ preventScroll: true });
  if (name === 'levelPanel') showNextLevel();
}
// quiet: a swim is starting, so the menu stays away.
function closePanel(quiet) {
  if (!G.panel) return;
  const parent = G.panelParent;
  $(G.panel).hidden = true; G.panel = null; G.panelParent = null;
  if (quiet || !lastMenu) return;
  if (parent) { openPanel(parent); return; }
  if (lastMenu[0] === 'title') showTitle();
  else menu(lastMenu[0], lastMenu[0] === 'results' && !G.level ? `Score ${G.score}` : lastMenu[1], lastMenu[2], lastMenu[3]);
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
  showTexts(); showToasts(now);
  Sound.tick();
  if (ended() && $('menu').hidden && !G.panel && (G.overFor += passed) > (G.mode === 'won' ? 1.3 : .75)) showResults();
  if (!$('menu').hidden) {
    if ($('menu').dataset.kind === 'title') drawLogo(now / 1000);
    else if ($('menu').dataset.kind === 'results' && !G.level) {       // the score counts up
      const f = clamp((now - G.countFrom) / 700, 0, 1);
      setText('heading', `Score ${Math.round(G.score * (1 - (1 - f) * (1 - f)))}`);
    }
  } else if (G.panel === 'koiDetail') drawKoiView(now / 1000);
  else if (G.panel === 'missionPanel') { setText('missionClock', untilNewMissions()); if (Date.now() >= save.cycle + DAY_MS) fillMissions(); }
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
$('ability').addEventListener('pointerdown', e => {
  e.preventDefault();
  if (Platform.paused || e.button) return;
  Sound.wake();
  if (!useAbility() && G.mode === 'play' && !koi.kind.auto) Sound.play('knock', { vol: .3 });
});
$('play').addEventListener('click', press);
$('revive').addEventListener('click', revive);
$('koiAct').addEventListener('click', koiAction);
$('giftTake').addEventListener('click', takeGift);
$('chestOpen').addEventListener('click', chestAction);
for (const [id, panel, shopTab] of [['levels', 'levelPanel'], ['openKoi', 'shopPanel', 'koi'], ['openShop', 'shopPanel', 'upgrades'], ['openMissions', 'missionPanel'], ['openAwards', 'awardPanel'], ['openSettings', 'settingsPanel']])
  $(id).addEventListener('click', () => { if (tooSoon()) return; if (shopTab) tab = shopTab === 'upgrades' && save.freeChests ? 'style' : shopTab; Sound.play('pop1', { vol: .4 }); openPanel(panel); });
for (const b of document.querySelectorAll('.back')) b.addEventListener('click', () => { Sound.play('pop0', { vol: .4 }); closePanel(); });
for (const [id, key] of [['setMusic', 'music'], ['setSounds', 'sounds'], ['setBuzz', 'buzz']])
  $(id).addEventListener('click', () => {
    save[key] = !save[key]; Sound.wake(); Sound.applySettings(); fillSettings(); Platform.store();
    if (key === 'buzz') Platform.buzz(20); else Sound.play('pop1', { vol: .4 });
  });
addEventListener('keydown', e => {
  if (Platform.paused || e.repeat) return;
  if (e.key === 'Escape') { if (G.panel === 'giftPanel') takeGift(); else if (G.panel) closePanel(); else if (G.mode === 'hold') press(); return; }
  if (G.mode === 'play' && ['x', 'X', 'Shift', 'ArrowDown'].includes(e.key)) { Sound.wake(); useAbility(); return; }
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
    Platform.paused = true; cancelAnimationFrame(frame); frame = 0; Sound.sleep();
    if (G.mode === 'play') { tally(); G.mode = 'hold'; menu('paused', 'Paused', G.level ? G.level.name : `Score ${G.score}`, 'Resume'); showHud(); showTexts(); }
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
  dailyMissions(); checkAwards();
  Platform.store();
  G.mode = 'title';
  showTitle();
  if (loginGift()) openPanel('giftPanel');                 // today's reward is waiting
  if (!Platform.paused) run();
  if (yt) yt.game.gameReady();
})();
