'use strict';
/* Koi Swirl: the rules of the game and how the pond is drawn.
   Sections: settings, the pond, rules, one step of time, drawing. Screens and buttons are in ui.js. */

// ---------- Settings (safe to tweak) ----------
const SET = {
  orbitSpeed: 150, orbitSpeedMax: 230,   // how fast the koi circles
  flightBoost: 2.1,                      // how much faster it swims between pads
  ring: 70, ringMin: 54, catchExtra: 10, // circle size, and how forgiving a catch is
  gap: 190, gapMax: 232,                 // distance between pads
  hardestAt: 60,                         // hops until full difficulty
  timerFrom: 7,                          // hops before pads begin to sink
  seasonLength: 12,                      // hops in each season; five seasons make a year
  maxSwim: 440,                          // how far the koi swims before it is lost
  pearls: 18, dragonTime: 9,             // dragon power needed, and seconds it lasts
  magnetTime: 10, slowTime: 8,           // seconds the power-ups last
};
// Each season: name, water colours (red, green, blue from 0 to 1), sunlight, rain, background sounds, what drifts by.
const SEASONS = [
  { name: 'Spring', shallow: [.40, .80, .74], deep: [.02, .34, .40], sky: [.88, .97, 1], sun: .6, rain: 0, bg: { birds: .75, stream: .45 }, drift: ['petal', 'petal', 'dragonfly'], flower: 'pink' },
  { name: 'Summer dusk', shallow: [.78, .56, .60], deep: [.20, .10, .34], sky: [1, .72, .55], sun: .5, rain: 0, bg: { crickets: .6, stream: .4 }, drift: ['firefly'], flower: 'white' },
  { name: 'Rainy season', shallow: [.44, .62, .64], deep: [.06, .22, .28], sky: [.74, .80, .84], sun: .15, rain: 1, bg: { rain: .85, stream: .25 }, drift: [], flower: 'pink' },
  { name: 'Autumn', shallow: [.60, .64, .50], deep: [.15, .19, .15], sky: [1, .90, .70], sun: .6, rain: 0, bg: { birds: .35, wind: .3, stream: .45 }, drift: ['leaf'], flower: 'red' },
  { name: 'Winter night', shallow: [.34, .46, .80], deep: [.02, .05, .20], sky: [.70, .80, 1], sun: .32, rain: 0, bg: { wind: .55 }, drift: ['snow'], flower: 'white' },
];
const YEAR = SET.seasonLength * SEASONS.length;
const VIEW_W = 420, VIEW_H = 720, STEP = 1 / 120;
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The tune your hops play, as steps on a five-note scale.
const SCALE = [47, 49, 51, 54, 56, 59, 61, 63, 66, 68, 71];
const TUNE = [7, 8, 9, 8, 7, 6, 5, 6, 7, 8, 9, 10, 9, 8, 7, 8, 9, 8, 7, 6, 5, 6, 7, 5, 4, 5, 6, 7, 8, 7, 6, 5];

// ---------- The pond ----------
const G = {
  mode: 'load', panel: null, score: 0, time: 0, cam: 0, pads: [], rocks: [], gates: [], cur: null, rows: 0, lastMain: null, nextId: 1,
  lastGold: 0, lastItem: 0, lastRock: 0, lastWhirl: 0, nextGate: YEAR, year: 0,
  rings: [], drops: [], words: [], floaters: [], combo: 0, pearls: 0, dragon: 0, dragonFull: 1, season: 0, look: null, tune: 0,
  shield: false, magnet: 0, calm: 0, shake: 0, slowmo: 0, usedContinue: false, runHops: 0, runLotus: 0, paid: 0,
  endAt: 0, overFor: 0, hint: '', hintUntil: 0, banner: '', bannerUntil: 0, newKoi: [], bestBefore: 0, told: {},
};
const koi = { x: 0, y: 0, vx: 0, vy: 0, a: 0, r: 0, vr: 0, w: 0, dir: 1, flying: false, swum: 0, fade: 1, form: 0, wake: 0, body: [], kind: KOI[0] };

const hardness = row => clamp(row / SET.hardestAt, 0, 1);
const seasonOf = row => Math.floor(row / SET.seasonLength) % SEASONS.length;
const baseSpeed = () => lerp(SET.orbitSpeed, SET.orbitSpeedMax, hardness(G.cur.row)) * (1 + .05 * Math.min(G.year, 4));
const orbitSpeed = () => baseSpeed() * (G.calm > 0 ? .62 : 1) * (G.cur.kind === 'whirl' ? 1.5 : 1);
const swimSpeed = () => baseSpeed() * SET.flightBoost;
const ahead = p => p.row > G.cur.row && p.sink === 0;       // pads the koi may still land on

function makePad(row, x, y, kind) {
  const k = hardness(row), season = seasonOf(row);
  return { id: G.nextId++, row, x, y, x0: x, y0: y, kind, season, r: kind === 'whirl' ? 86 : lerp(SET.ring, SET.ringMin, k), turn: Math.random() * TAU, heading: 0,
    left: Infinity, limit: Infinity, amp: 0, phase: Math.random() * TAU, sink: 0, bob: 0, rip: 0, flower: null, frog: null, bloom: null, item: null };
}
// Add the next row of the pond: one pad, and now and then a golden pad, a power-up or a rock.
function addRow() {
  const row = G.rows++, k = hardness(row), prev = G.lastMain, season = seasonOf(row), year = Math.floor(row / YEAR);
  let pad;
  if (!prev) pad = makePad(row, 0, 0, 'lily');
  else {
    const d = lerp(SET.gap, SET.gapMax, k) + Math.random() * 18;
    const lean = row === 1 ? .35 : (Math.random() * 2 - 1) * .95;
    let dx = Math.sin(lean) * d;
    if (Math.abs(prev.x0 + dx) > 125) dx = -dx;
    dx = clamp(prev.x0 + dx, -125, 125) - prev.x0;
    const roll = Math.random(), late = season >= 2 || year > 0;
    let kind = season === 4 ? 'ice' : 'lily';
    if (late && row > 3 && roll < .26) kind = 'turtle';
    else if (late && row % YEAR !== 0 && row - G.lastWhirl > 4 && roll < .4) { kind = 'whirl'; G.lastWhirl = row; }
    pad = makePad(row, prev.x0 + dx, prev.y0 - Math.sqrt(d * d - dx * dx), kind);
    if (row > SET.timerFrom && kind !== 'whirl') pad.left = pad.limit = lerp(7.5, 3.6, k) * (kind === 'ice' ? .85 : 1) * (year ? .9 : 1);
    if ((kind === 'lily' || kind === 'ice') && season !== 0 && season !== 2 && row > 14 && Math.random() < .4) pad.amp = 26;
    if (kind === 'lily') {
      if (Math.random() < (season === 1 ? .5 : .1)) pad.frog = { hop: -1, x: 0, y: 0, dx: 0, dy: 0, facing: Math.random() * TAU };
      else if (Math.random() < .4) pad.flower = SEASONS[season].flower;
    }
    // Things in the water between the last pad and this one. px, py point sideways from the path.
    const px = -(pad.y - prev.y0) / d, py = dx / d, side = Math.random() < .5 ? -1 : 1;
    const at = (t, off) => ({ x: lerp(prev.x0, pad.x, t) + px * off, y: lerp(prev.y0, pad.y, t) + py * off, got: false });
    if (row > 2 && Math.random() < .45) pad.bloom = at(.56, side * Math.random() * 26);
    if (row > 8 && row - G.lastItem > 8 && Math.random() < .3) {
      pad.item = { ...at(.4, side * 32), kind: ['bubble', 'magnet', 'slow'][Math.floor(Math.random() * 3)] };
      G.lastItem = row;
    }
    let gold = false;
    // A golden pad on the far side: harder to reach, worth more.
    if (row > 5 && row - G.lastGold > 5 - Math.floor(level('luck') / 2) && Math.abs(pad.x) > 45 && Math.random() < .45 + .07 * level('luck')) {
      const far = makePad(row, -Math.sign(pad.x) * (118 + Math.random() * 26), pad.y + (Math.random() * 40 - 20), 'gold');
      far.r = Math.max(SET.ringMin, lerp(SET.ring, SET.ringMin, k) - 6); far.left = pad.left; far.limit = pad.limit;
      G.pads.push(far); G.lastGold = row; gold = true;
    }
    if ((season >= 3 || year > 0) && !gold && kind !== 'whirl' && row - G.lastRock > 1 && Math.random() < .4) {
      G.rocks.push({ ...at(.5, -side * (46 + Math.random() * 16)), r: 18 + Math.random() * 5, seed: Math.random() });
      G.lastRock = row;
    }
    if (row % YEAR === 0) G.gates.push({ row, y: (prev.y0 + pad.y) / 2 });
  }
  G.pads.push(pad); G.lastMain = pad;
}
function newPond() {
  Object.assign(G, { score: 0, pads: [], rocks: [], gates: [], cur: null, rows: 0, lastMain: null, lastGold: 0, lastItem: 0, lastRock: 0, lastWhirl: 0, nextGate: YEAR, year: 0,
    rings: [], drops: [], words: [], combo: 0, dragon: 0, tune: 0, cam: 0, newKoi: [], hint: '', banner: '',
    shield: false, magnet: 0, calm: 0, shake: 0, slowmo: 0, usedContinue: false, runHops: 0, runLotus: 0, paid: 0 });
  G.pearls = Math.round(SET.pearls * .12 * level('warm'));
  for (let i = 0; i < 7; i++) addRow();
  G.cur = G.pads[0];
  setSeason(0, true);
  Object.assign(koi, { a: 2.4, r: SET.ring, vr: 0, dir: 1, flying: false, swum: 0, fade: 1, form: 0, w: orbitSpeed(), kind: koiById(save.koi) });
  placeKoi();
  koi.body = Array.from({ length: DRAGON_LEN + 2 }, (_, i) => ({ x: koi.x - koi.vx * i * 4.6, y: koi.y - koi.vy * i * 4.6 }));
  G.floaters = [];
}
function placeKoi() {
  const p = G.cur, c = Math.cos(koi.a), s = Math.sin(koi.a);
  koi.x = p.x + c * koi.r; koi.y = p.y + s * koi.r;
  koi.vx = -s * koi.dir; koi.vy = c * koi.dir;             // heading along the circle, length 1
}
function setSeason(n, now) {
  G.season = n;
  G.lookFrom = now || !G.look ? null : { ...G.look }; G.lookT = now ? 1 : 0;
  Sound.scene(SEASONS[n].bg); Sound.music.feel = n;
  if (now) updateLook(0); else { say(SEASONS[n].name, 2.6); Sound.play('tree0', { vol: .5 }); }
}
// Blend the water colours from one season into the next.
function updateLook(dt) {
  const to = SEASONS[G.season], from = G.lookFrom;
  G.lookT = Math.min(1, G.lookT + dt / 2.5);
  const mix = k => (from ? (Array.isArray(to[k]) ? to[k].map((v, i) => lerp(from[k][i], v, G.lookT)) : lerp(from[k], to[k], G.lookT)) : to[k]);
  G.look = { shallow: mix('shallow'), deep: mix('deep'), sky: mix('sky'), sun: mix('sun'), rain: mix('rain') };
}
function ripple(x, y, size, power = 1, color = '#fff') { G.rings.push({ x, y, size, power, color, t: 0, life: .9 }); }
function words(x, y, text) {
  for (const w of G.words) if (Math.abs(w.y - y) < 24 && w.t < .3) y -= 28;      // keep two messages from covering each other
  G.words.push({ x, y, text, t: 0, life: 1.3 });
}
function spray(x, y, n, speed, color) {
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = speed * (.4 + Math.random() * .6); G.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: .35 + Math.random() * .3, color }); }
}
function say(text, seconds) { G.banner = text; G.bannerUntil = G.time + seconds; }
function hint(text, seconds = 4) { G.hint = text; G.hintUntil = G.time + seconds; }
const pan = x => clamp(x / 200, -1, 1) * .6;

// ---------- Rules ----------
function addScore(n) {
  G.score += n * (G.dragon > 0 ? 2 : 1);
  save.best = Math.max(save.best, G.score);
  report('score', G.score);
}
// Tell the missions something happened, and celebrate any that it finished.
function report(id, amount) {
  for (const m of track(id, amount)) {
    words(koi.x, koi.y - 60, `Mission done! +${m.pay} lotus`);
    Sound.play('bell', { vol: .6 }); Sound.note('chime', 71, { vol: .3 });
  }
}
// Unlock any koi whose goal has just been met.
function checkGoals() {
  for (const k of KOI) {
    if (save.unlocked.includes(k.id) || !k.done(save)) continue;
    save.unlocked.push(k.id); G.newKoi.push(k);
    if (G.mode === 'play') { words(koi.x, koi.y - 46, 'New koi: ' + k.name + '!'); Sound.play('bell', { vol: .7 }); }
    Platform.store();
  }
}
function leave() {
  if (koi.flying) return;
  if (G.cur.kind === 'whirl') report('whirl');
  const v = swimSpeed() * (G.dragon > 0 ? 1.2 : 1);
  koi.vx *= v; koi.vy *= v;
  koi.flying = true; koi.swum = 0;
  Sound.splash(Math.random() < .5 ? 'swish0' : 'swish1', .32, pan(koi.x));
  ripple(koi.x, koi.y, 26, .8);
}
function land(p, dist) {
  const rx = (koi.x - p.x) / dist, ry = (koi.y - p.y) / dist;
  const v = Math.hypot(koi.vx, koi.vy), cross = rx * koi.vy - ry * koi.vx;
  const skipped = p.row - G.cur.row - 1, smooth = Math.abs(cross) / v > .8, gold = p.kind === 'gold';
  koi.dir = cross < 0 ? -1 : 1;
  koi.w = Math.abs(cross); koi.vr = koi.vx * rx + koi.vy * ry;
  koi.a = Math.atan2(ry, rx); koi.r = dist; koi.flying = false;
  G.cur = p; p.bob = 1; G.runHops++;
  G.combo = smooth ? G.combo + 1 : 0;
  save.combo = Math.max(save.combo, G.combo);
  const bonus = Math.min(G.combo, 3);
  addScore(1 + skipped + bonus + (gold ? 5 : 0));
  if (G.dragon <= 0) G.pearls = Math.min(SET.pearls, G.pearls + (smooth ? 2 : 1) + (gold ? 4 : 0));
  if (skipped) words(p.x, p.y - 34, 'Long swim! +' + skipped);
  if (gold) { words(p.x, p.y - 34, 'Golden pad! +5'); Sound.play('tree0', { vol: .6 }); spray(p.x, p.y, 14, 150, '#ffe27a'); save.purse += 3; G.runLotus += 3; }
  if (smooth) words(p.x, p.y, 'Smooth! +' + bonus);

  // Each hop plays the next note of the tune. Smooth hops add a bell above it.
  const pitch = SCALE[TUNE[G.tune++ % TUNE.length]];
  Sound.note('zither', pitch, { vol: .9, pan: pan(p.x) });
  if (smooth) Sound.note('chime', pitch + 12, { vol: .22 + .06 * bonus, pan: pan(p.x) });
  Sound.splash('drip' + Math.floor(Math.random() * 4), .5, pan(p.x));
  Platform.buzz(8);
  ripple(p.x, p.y, p.r + 34, 1.3, smooth ? '#ffe27a' : '#fff');
  if (p.frog && p.frog.hop < 0) {
    const a = Math.atan2(p.y - koi.y, p.x - koi.x) + (Math.random() - .5);
    Object.assign(p.frog, { hop: 0, dx: Math.cos(a) * 100, dy: Math.sin(a) * 100, facing: a + Math.PI / 2 });
    Sound.play(Math.random() < .5 ? 'frog0' : 'frog1', { vol: .5, rate: .9 + Math.random() * .3, pan: pan(p.x) });
    report('frog');
  }
  report('hops');
  if (smooth) report('smooth');
  if (gold) report('gold');
  if (skipped) report('long');
  if (p.kind === 'turtle') report('turtle');

  arrive(p);
  if (p.row >= G.nextGate) {                               // through the Dragon Gate: a new year begins
    G.nextGate += YEAR; save.gates++;
    addScore(20); save.purse += 10; G.runLotus += 10;
    say('Dragon Gate! Year ' + (G.year + 1), 3.2); words(p.x, p.y - 62, '+20 and 10 lotus');
    Sound.play('gong', { vol: .6 }); Sound.play('gliss_swell', { vol: .6 });
    for (const x of [-120, 0, 120]) spray(x, p.y + 60, 16, 220, '#ffd34d');
    G.shake = 8; Platform.buzz(40); report('gate', 1);
  }
  if (G.pearls >= SET.pearls && G.dragon <= 0) startDragon();
  if (!save.taught) {
    if (p.row === 1) hint('Nice! Each hop plays a note');
    else if (p.row === 3) hint('Fill the bar to become a dragon');
    else if (p.row === SET.timerFrom + 1) hint('Pads sink now, so don’t wait too long');
    if (p.row >= 12) save.taught = true;
  }
  if (!G.told.gold && G.pads.some(q => q.kind === 'gold' && q.row === p.row + 1)) { G.told.gold = true; hint('Golden pads are worth 5 extra'); }
  if (!G.told.whirl && p.kind === 'whirl') { G.told.whirl = true; hint('Whirlpool! Leave before it pulls you under'); }
  checkGoals(); showHud();
}
// Things that happen whenever the koi reaches a pad, by hopping or by being rescued.
function arrive(p) {
  const season = seasonOf(p.row);
  if (season !== G.season) setSeason(season);
  G.year = Math.floor(p.row / YEAR);
  const reached = Math.min(SEASONS.length - 1, Math.floor(p.row / SET.seasonLength));
  save.season = Math.max(save.season, reached);
  report('season', reached);
  while (G.rows < p.row + 7) addRow();
}
function startDragon() {
  G.dragon = G.dragonFull = SET.dragonTime + level('dragon'); save.dragons++;
  Sound.play('gong', { vol: .6 }); Sound.play('gliss_up', { vol: .6 }); Sound.play('bubbles', { vol: .5 });
  Sound.music.dragon = true; Platform.buzz(40); G.shake = 7;
  say('Dragon!', 2.2); hint('Tap fast: every hop lands and scores double', 5);
  ripple(koi.x, koi.y, 150, 2.4, '#ffd75a'); spray(koi.x, koi.y, 26, 240, '#ffd75a');
  report('dragon');
}
function endDragon() {
  G.dragon = 0; G.pearls = 0; Sound.music.dragon = false;
  Sound.play('tree1', { vol: .5 });
  ripple(koi.x, koi.y, 90, 1.5, '#ffd75a');
  for (const p of G.pads) if (p.limit < Infinity && ahead(p)) p.left = p.limit;
  G.cur.left = G.cur.limit;
}
function takeItem(it) {
  it.got = true;
  if (it.kind === 'bubble') G.shield = true;
  else if (it.kind === 'magnet') G.magnet = SET.magnetTime;
  else G.calm = SET.slowTime;
  words(it.x, it.y - 22, { bubble: 'Bubble: one free miss', magnet: 'Magnet!', slow: 'Calm water' }[it.kind]);
  [59, 63, 66].forEach((n, i) => Sound.note('chime', n + 12, { vol: .25, delay: i * .08, pan: pan(it.x) }));
  Sound.play('pop2', { vol: .5, pan: pan(it.x) });
  ripple(it.x, it.y, 46, .9, ORB[it.kind][0]); spray(it.x, it.y, 8, 110, ORB[it.kind][0]);
  report('item');
}
// The pad a dragon swims to by itself, and where a rescued koi is put.
function nextPad() {
  let best = null;
  for (const p of G.pads) if (ahead(p) && (!best || p.row < best.row || (p.row === best.row && p.kind !== 'gold'))) best = p;
  return best;
}
// Put the koi safely on the next pad: used by the bubble and by the second chance.
function rescue() {
  const p = nextPad();
  if (!p) return false;
  const a = Math.atan2(koi.y - p.y, koi.x - p.x);
  G.cur = p; G.combo = 0;
  Object.assign(koi, { flying: false, fade: 1, a: Number.isFinite(a) ? a : 0, r: p.r, vr: 0, swum: 0 });
  koi.w = orbitSpeed();
  placeKoi();
  koi.body.forEach((b, i) => { b.x = koi.x - koi.vx * i * 4.6; b.y = koi.y - koi.vy * i * 4.6; });
  if (p.limit < Infinity) p.left = p.limit;
  arrive(p);
  ripple(koi.x, koi.y, 70, 1.6, '#bff3ff'); spray(koi.x, koi.y, 14, 160, '#bff3ff');
  Sound.play('pop2', { vol: .7 }); Sound.play('gliss_up', { vol: .4 });
  showHud();
  return true;
}
function miss() {
  if (G.shield && rescue()) { G.shield = false; words(koi.x, koi.y - 40, 'Saved by the bubble!'); return; }
  finish();
}
function finish() {
  G.mode = 'over'; G.endAt = G.time; G.overFor = 0; G.slowmo = .5; G.shake = 9;
  G.dragon = 0; G.magnet = 0; G.calm = 0; Sound.music.dragon = false; Sound.music.calm = true;
  Sound.splash('splash', .8, pan(koi.x)); Sound.play('gliss_down', { vol: .45 }); Platform.buzz(30);
  ripple(koi.x, koi.y, 80, 2); spray(koi.x, koi.y, 16, 170);
  const earned = Math.floor(G.score / 10) - G.paid;        // one lotus for every 10 points
  if (earned > 0) { save.purse += earned; G.paid += earned; }
  checkGoals(); Platform.store(); showHud();
}
function wouldCatch() {                                    // does the koi's heading meet a pad?
  for (const p of G.pads) {
    if (!ahead(p)) continue;
    const dx = p.x - koi.x, dy = p.y - koi.y, along = dx * koi.vx + dy * koi.vy;
    if (along > 0 && along < SET.maxSwim && Math.abs(dx * koi.vy - dy * koi.vx) < p.r + SET.catchExtra) return along;
  }
  return 0;
}

// ---------- One step of time ----------
function step(dt) {
  G.time += dt;
  const playing = G.mode === 'play';
  for (const p of G.pads) {
    if (p.kind === 'turtle') {
      const a = G.time * .7 + p.phase;
      p.x = p.x0 + Math.cos(a) * 24; p.y = p.y0 + Math.sin(a) * 24; p.heading = a + Math.PI / 2;
    } else if (p.amp) p.x = p.x0 + Math.sin(G.time * 1.1 + p.phase) * p.amp;
    if (p !== G.cur ? p.row <= G.cur.row : koi.flying) p.sink = Math.min(1, p.sink + dt * 1.5);
    p.bob -= p.bob * Math.min(1, dt * 7);
    if (p.kind === 'whirl' && p.sink < 1 && Math.abs(p.y - G.cam) < 700 && (p.rip -= dt) <= 0) { p.rip = .5; G.rings.push({ x: p.x, y: p.y, size: 0, power: .7, t: 0, life: .8 }); }
    const f = p.frog;
    if (f && f.hop >= 0 && f.hop < 1) {
      f.hop = Math.min(1, f.hop + dt / .55); f.x = f.dx * f.hop; f.y = f.dy * f.hop;
      if (f.hop === 1) { ripple(p.x + f.x, p.y + f.y, 30, .9); spray(p.x + f.x, p.y + f.y, 6, 90); Sound.splash('swish1', .2, pan(p.x)); }
    }
  }
  const here = G.cur;
  if (playing) {
    if (G.dragon > 0) { G.dragon -= dt; if (G.dragon <= 0 && !koi.flying) endDragon(); }
    G.magnet = Math.max(0, G.magnet - dt); G.calm = Math.max(0, G.calm - dt);
  }
  koi.form += ((G.dragon > 0 ? 1 : 0) - koi.form) * Math.min(1, dt * 7);
  G.shake -= G.shake * Math.min(1, dt * 9);

  if (!koi.flying) {
    // ease from the angle of arrival into a tidy circle
    koi.vr += (-81 * (koi.r - here.r) - 18 * koi.vr) * dt;
    koi.r += koi.vr * dt;
    koi.w += (orbitSpeed() - koi.w) * Math.min(1, dt * 9);
    koi.a += koi.dir * koi.w / Math.max(20, here.r) * dt;
    placeKoi();
    if (here.kind === 'whirl' && G.dragon <= 0) {
      here.r = Math.max(22, here.r - 15 * dt);             // the whirlpool tightens
      if (playing && here.r < 30) miss();
    } else if (playing && here.left < Infinity && G.dragon <= 0) {
      here.left -= dt;
      if (here.left <= 0) leave();                         // the pad sinks and lets go
    }
  } else {
    const dragon = G.dragon > 0 || koi.form > .5;
    if (dragon) {                                          // a dragon steers itself to the next pad
      const t = nextPad();
      if (t) {
        const want = Math.atan2(t.y - koi.y, t.x - koi.x), v = Math.hypot(koi.vx, koi.vy);
        let now = Math.atan2(koi.vy, koi.vx), turn = ((want - now + Math.PI * 3) % TAU) - Math.PI;
        now += clamp(turn, -7 * dt, 7 * dt);
        koi.vx = Math.cos(now) * v; koi.vy = Math.sin(now) * v; koi.swum = 0;
      }
    } else if (playing) {
      for (const k of G.rocks) {                           // bounce off rocks
        const dx = koi.x - k.x, dy = koi.y - k.y, d = Math.hypot(dx, dy) || 1, hit = (dx * koi.vx + dy * koi.vy) / d;
        if (d < k.r + 8 && hit < 0) {
          koi.vx -= 2 * hit * dx / d; koi.vy -= 2 * hit * dy / d;
          Sound.play('knock', { vol: .7, rate: .8 + Math.random() * .2, pan: pan(k.x) }); Platform.buzz(15);
          spray(koi.x, koi.y, 8, 120); G.shake = 4; G.combo = 0;
        }
      }
    }
    koi.x += koi.vx * dt; koi.y += koi.vy * dt;
    koi.swum += Math.hypot(koi.vx, koi.vy) * dt;
    if (playing) {
      for (const p of G.pads) {
        if (!ahead(p)) continue;
        const d = Math.hypot(koi.x - p.x, koi.y - p.y);
        if (d < p.r + SET.catchExtra) { land(p, d); break; }
      }
      if (koi.flying && koi.swum > SET.maxSwim) miss();
    }
    koi.wake -= dt;
    if (koi.wake <= 0 && koi.fade > .5) { koi.wake = .11; G.rings.push({ x: koi.x, y: koi.y, size: 0, power: .45, t: 0, life: .6 }); }
  }
  if (G.mode === 'over') koi.fade = Math.max(0, koi.fade - dt * 1.6);
  if (playing) {                                           // lotus and power-ups in the water
    const reach = 26 + 8 * level('reach');
    for (const p of G.pads) {
      if (!ahead(p)) continue;
      const b = p.bloom, it = p.item;
      if (b && !b.got) {
        const d = Math.hypot(koi.x - b.x, koi.y - b.y) || 1;
        if (G.magnet > 0 && d < 200) { b.x += (koi.x - b.x) / d * 330 * dt; b.y += (koi.y - b.y) / d * 330 * dt; }
        if (d < reach) {
          b.got = true; addScore(2); save.lotus++; save.purse++; G.runLotus++;
          if (G.dragon <= 0) G.pearls = Math.min(SET.pearls, G.pearls + 2);
          Sound.play('pop' + Math.floor(Math.random() * 3), { vol: .5, pan: pan(b.x) });
          Sound.note('chime', SCALE[5 + Math.floor(Math.random() * 5)] + 12, { vol: .3, pan: pan(b.x) });
          words(b.x, b.y - 20, '+2'); ripple(b.x, b.y, 40, .8, '#ffb3d1'); spray(b.x, b.y, 6, 80, '#ffb3d1');
          report('lotus'); checkGoals(); showHud();
        }
      }
      if (it && !it.got && Math.hypot(koi.x - it.x, koi.y - it.y) < 32) { takeItem(it); showHud(); }
    }
  }
  // the body follows the head
  const b = koi.body, gap = lerp(4.6, 5.4, koi.form);
  b[0].x = koi.x; b[0].y = koi.y;
  for (let i = 1; i < b.length; i++) {
    const dx = b[i].x - b[i - 1].x, dy = b[i].y - b[i - 1].y, d = Math.hypot(dx, dy) || 1;
    b[i].x = b[i - 1].x + dx / d * gap; b[i].y = b[i - 1].y + dy / d * gap;
  }
  for (const list of [G.rings, G.words, G.drops]) for (const f of list) f.t += dt;
  for (const d of G.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 1 - 3 * dt; d.vy *= 1 - 3 * dt; }
  G.rings = G.rings.filter(f => f.t < f.life); G.words = G.words.filter(f => f.t < f.life); G.drops = G.drops.filter(f => f.t < f.life);
  G.cam += (G.cur.y - G.cam) * Math.min(1, dt * 4.5);
  if (G.pads.length > 40) {
    G.pads = G.pads.filter(p => p.sink < 1 || p.row >= G.cur.row);
    G.rocks = G.rocks.filter(k => k.y < G.cam + 900); G.gates = G.gates.filter(k => k.y < G.cam + 900);
  }
  updateLook(dt);
}

// Petals, leaves, snow, fireflies and dragonflies: kept near the screen, replaced as they drift away.
function stepFloaters(dt, hw, topY, bottom) {
  const kinds = SEASONS[G.season].drift, want = kinds.length ? (kinds[0] === 'snow' ? 26 : kinds[0] === 'firefly' ? 12 : 9) : 0;
  while (G.floaters.length < want) {
    const kind = kinds[Math.floor(Math.random() * kinds.length)], fresh = G.floaters.length < want - 2 && G.time < 1;
    G.floaters.push({ kind, x: (Math.random() * 2 - 1) * (hw + 30), y: fresh || kind === 'firefly' ? lerp(topY, bottom, Math.random()) : topY - 40 - Math.random() * 200,
      turn: Math.random() * TAU, spin: (Math.random() - .5) * .8, size: kind === 'leaf' ? 10 + Math.random() * 5 : kind === 'petal' ? 5 + Math.random() * 3 : 3 + Math.random() * 3,
      tone: Math.floor(Math.random() * (kind === 'leaf' ? 3 : 2)), seed: Math.random() * 9,
      vx: kind === 'dragonfly' ? (Math.random() < .5 ? -1 : 1) * 70 : (Math.random() - .5) * 8, vy: kind === 'snow' ? 26 + Math.random() * 16 : kind === 'firefly' ? 0 : 7 + Math.random() * 6 });
  }
  for (const f of G.floaters) {
    if (f.kind === 'firefly') { f.x += Math.sin(G.time * .7 + f.seed * 5) * 14 * dt; f.y += Math.cos(G.time * .5 + f.seed * 3) * 12 * dt; }
    else if (f.kind === 'dragonfly') { f.x += f.vx * dt * (.4 + .6 * Math.abs(Math.sin(G.time * .8 + f.seed))); f.y += Math.sin(G.time * 1.3 + f.seed) * 20 * dt; f.turn = f.vx > 0 ? 0 : Math.PI; }
    else { f.x += (f.vx + Math.sin(G.time + f.seed) * 6) * dt; f.y += f.vy * dt; f.turn += f.spin * dt; }
  }
  G.floaters = G.floaters.filter(f => f.y < bottom + 60 && f.y > topY - 320 && Math.abs(f.x) < hw + 80 && (kinds.includes(f.kind) || f.y > topY));
}

// ---------- Drawing ----------
const pond = $('pond'), g = pond.getContext('2d');
const under = document.createElement('canvas'), u = under.getContext('2d');
let W = 0, H = 0, S = 1, dpr = 1, quality = 1, hudBottom = 120;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  W = innerWidth; H = innerHeight;
  pond.width = Math.round(W * dpr); pond.height = Math.round(H * dpr);
  const q = Math.min(dpr, 1.5) * quality;                  // the water can be drawn smaller: it is soft anyway
  under.width = Math.max(2, Math.round(W * q)); under.height = Math.max(2, Math.round(H * q));
  S = Math.min(W / VIEW_W, H / VIEW_H);
  if (G.cur) { showHud(); draw(); }
}
function drawAim() {                                       // a guide for the first few hops
  if (G.mode !== 'play' || koi.flying || G.cur.row > 2 || G.dragon > 0) return;
  const hit = wouldCatch(), reach = hit || 150;
  g.fillStyle = hit ? '#ffe27a' : 'rgba(255,255,255,.5)';
  for (let d = 26; d < reach; d += 17) { disc(g, koi.x + koi.vx * d, koi.y + koi.vy * d, hit ? 4 : 2.8); g.fill(); }
}
// Signs drawn straight on the screen: active power-ups under the score, and the "tap" prompt for new players.
function drawSigns() {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (G.mode !== 'play') return;
  const signs = [];
  if (G.shield) signs.push(['bubble', 1]);
  if (G.magnet > 0) signs.push(['magnet', G.magnet / SET.magnetTime]);
  if (G.calm > 0) signs.push(['slow', G.calm / SET.slowTime]);
  signs.forEach(([kind, left], i) => {
    const x = W / 2 + (i - (signs.length - 1) / 2) * 44, y = hudBottom + 24;
    g.strokeStyle = 'rgba(6,47,60,.8)'; g.lineWidth = 5; disc(g, x, y, 18); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + TAU * left); g.stroke();
    drawOrb(g, kind, x, y, 14, G.time);
  });
  if (!save.taught && G.cur.row === 0 && !koi.flying && wouldCatch()) {
    const x = W / 2, y = H * .74, beat = still ? .5 : (G.time * 2.2) % 1;
    g.strokeStyle = `rgba(255,226,122,${1 - beat})`; g.lineWidth = 4; disc(g, x, y, 30 + beat * 26); g.stroke();
    g.fillStyle = '#ffd34d'; disc(g, x, y, 30); g.fill();
    g.fillStyle = '#4a1c05'; g.font = '20px Lilita, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAP', x, y + 1); g.textBaseline = 'alphabetic';
  }
}
function draw() {
  const vh = H / S, hw = W / S / 2, shake = still ? 0 : G.shake * Math.sin(G.time * 75);
  const topY = G.cam - vh * .68 + shake, bottom = topY + vh, midY = topY + vh / 2;
  const seen = p => p.y > topY - 130 && p.y < bottom + 130;

  // 1. Everything under the surface, on the hidden canvas.
  const ku = under.width / W * S;
  u.setTransform(1, 0, 0, 1, 0, 0); u.clearRect(0, 0, under.width, under.height);
  u.setTransform(ku, 0, 0, ku, under.width / 2, -topY * ku);
  for (const p of G.pads) if (seen(p)) drawPadShadow(u, p);
  for (const k of G.rocks) if (seen(k)) drawRockShadow(u, k);
  for (const k of G.gates) if (seen(k)) drawGateShadow(u, k.y, 150);
  u.fillStyle = 'rgba(4,32,44,.22)';
  for (const f of G.floaters) if (f.kind === 'dragonfly') { u.beginPath(); u.ellipse(f.x + 16, f.y + 30, 9, 4, f.turn, 0, TAU); u.fill(); }
  if (koi.fade > 0) {
    const dragon = koi.form > .5;
    const pts = spine(koi.body, dragon ? DRAGON_LEN : 13, G.time, dragon ? .012 : .045);
    u.save(); u.translate(koi.x, koi.y); u.scale(1.18, 1.18); u.translate(-koi.x, -koi.y);   // drawn a little larger than it "is"
    drawShadow(u, pts, dragon ? dragonGirth : i => GIRTH[i], koi.fade * .3);
    if (dragon) drawDragon(u, pts, G.time, koi.fade); else drawKoi(u, pts, koi.kind, G.time, koi.fade);
    u.restore();
  }

  // 2. The water, with the swimmers seen through it.
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (Water.alive) {
    Water.draw(under, ku, midY, still ? 0 : G.time, G.look, G.rings);
    g.clearRect(0, 0, pond.width, pond.height);
  } else {
    const paint = g.createLinearGradient(0, 0, 0, pond.height), c = v => `rgb(${v.map(n => Math.round(n * 255))})`;
    paint.addColorStop(0, c(G.look.shallow.map(v => v * .75))); paint.addColorStop(1, c(G.look.deep));
    g.fillStyle = paint; g.fillRect(0, 0, pond.width, pond.height);
    g.drawImage(under, 0, 0, pond.width, pond.height);
  }

  // 3. Everything on the surface and above it.
  const k = S * dpr;
  g.setTransform(k, 0, 0, k, pond.width / 2, -topY * k);
  for (const f of G.rings) if (f.size) {
    const t = f.t / f.life; g.globalAlpha = (1 - t) * .55; g.strokeStyle = f.color; g.lineWidth = 3 * (1 - t) + .5;
    disc(g, f.x, f.y, f.size * (.35 + .65 * Math.sqrt(t))); g.stroke();
  }
  g.globalAlpha = 1;
  for (const p of G.pads) {
    if (!seen(p)) continue;
    if (ahead(p)) {                                        // the current you can catch
      const next = p.row === G.cur.row + 1;
      g.strokeStyle = p.kind === 'gold' ? 'rgba(255,226,122,.9)' : next ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.3)';
      g.lineWidth = 2.5; g.setLineDash([14, 12]); g.lineDashOffset = still ? 0 : -G.time * 22;
      disc(g, p.x, p.y, p.r); g.stroke(); g.setLineDash([]);
    } else if (p === G.cur && !koi.flying && p.limit < Infinity && G.dragon <= 0) {
      const wait = clamp(p.left / p.limit, 0, 1), r = p.r - 14;
      g.lineWidth = 5; g.lineCap = 'round';
      g.strokeStyle = 'rgba(0,30,40,.3)'; disc(g, p.x, p.y, r); g.stroke();
      g.strokeStyle = wait < .3 ? '#ff8a5c' : '#ffe27a';
      g.beginPath(); g.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * wait); g.stroke();
    }
    drawPad(g, p, G.time, still);
    const f = p.frog;
    if (f && f.hop < 1 && p.sink < 1) { g.globalAlpha = 1 - p.sink; drawFrog(g, p.x + f.x, p.y + f.y - Math.sin(Math.max(0, f.hop) * Math.PI) * 26, 1.6 + Math.sin(Math.max(0, f.hop) * Math.PI) * .6, f.facing); g.globalAlpha = 1; }
    if (!ahead(p)) continue;
    const bobbing = still ? 0 : Math.sin(G.time * 2 + p.id) * 3;
    if (p.bloom && !p.bloom.got) drawLotus(g, p.bloom.x, p.bloom.y + bobbing, 17, SEASONS[p.season].flower);
    if (p.item && !p.item.got) drawOrb(g, p.item.kind, p.item.x, p.item.y + bobbing, 17, G.time);
  }
  for (const r of G.rocks) if (seen(r)) drawRock(g, r, still ? 0 : G.time);
  for (const f of G.floaters) drawFloater(g, f, G.time);
  drawAim();
  if (koi.fade > 0 && G.mode === 'play') {
    if (G.shield) drawBubble(g, koi.x, koi.y, 34, G.time);
    if (G.magnet > 0) { g.strokeStyle = 'rgba(255,170,205,.75)'; g.lineWidth = 2.5; g.setLineDash([6, 10]); g.lineDashOffset = G.time * 40; disc(g, koi.x, koi.y, 44); g.stroke(); g.setLineDash([]); }
  }
  for (const gate of G.gates) if (seen(gate)) drawGate(g, gate.y, 150, still ? 0 : G.time);
  for (const d of G.drops) { g.fillStyle = d.color || '#eafcff'; g.globalAlpha = 1 - d.t / d.life; disc(g, d.x, d.y, 2.6 * (1 - d.t / d.life) + .6); g.fill(); }
  g.textAlign = 'center'; g.font = '24px Lilita, Arial, sans-serif'; g.lineJoin = 'round';
  for (const f of G.words) {
    const t = f.t / f.life, half = g.measureText(f.text).width / 2 + 10;
    const x = clamp(f.x, -hw + half, hw - half), y = f.y - t * 26;
    g.globalAlpha = Math.min(1, (1 - t) * 3);
    g.lineWidth = 6; g.strokeStyle = '#123f46'; g.strokeText(f.text, x, y); g.fillStyle = '#ffe99a'; g.fillText(f.text, x, y);
  }
  g.globalAlpha = 1;
  drawSigns();
  return [hw, topY, bottom];
}
