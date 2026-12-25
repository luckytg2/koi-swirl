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
  // Scenery used only by levels. feel: which season's music it borrows. many: how much drifts by.
  { name: 'Sakura garden', shallow: [.97, .70, .82], deep: [.30, .20, .42], sky: [1, .90, .95], sun: .65, rain: 0, bg: { birds: .8, stream: .4 }, drift: ['petal'], many: 30, flower: 'pink', feel: 0 },
  { name: 'Moonlight lake', shallow: [.30, .40, .68], deep: [.01, .03, .14], sky: [.82, .88, 1], sun: .45, rain: 0, bg: { crickets: .5, wind: .3 }, drift: ['firefly'], many: 16, flower: 'white', feel: 4 },
  { name: 'Dragon temple', shallow: [.94, .68, .32], deep: [.38, .07, .05], sky: [1, .86, .52], sun: .7, rain: 0, bg: { wind: .35, stream: .35 }, drift: ['firefly'], many: 18, flower: 'gold', feel: 1 },
];
const ENDLESS_SEASONS = 5;                                  // an endless swim cycles through the first five
const YEAR = SET.seasonLength * ENDLESS_SEASONS;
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
  shield: 0, magnet: 0, calm: 0, shake: 0, slowmo: 0, usedContinue: false, runHops: 0, runLotus: 0, paid: 0,
  level: null, levelIndex: null, rnd: Math.random, count: {}, wonStars: 0, newStars: 0,   // level: the level being played, or null in an endless swim
  abLeft: 0, abFull: 1, abCool: 0, abCoolFull: 1,         // the koi's ability: seconds it still lasts, and seconds until it is ready again
  lotusCombo: 0, double: false, freeChance: false, magnetFull: 1, calmFull: 1, logs: [], stones: [], boss: null,
  runPx: 0, runTime: 0, runMetres: 0, runSecs: 0,
  endAt: 0, overFor: 0, hint: '', hintUntil: 0, banner: '', bannerUntil: 0, bestBefore: 0, told: {},
};
const koi = { x: 0, y: 0, vx: 0, vy: 0, a: 0, r: 0, vr: 0, w: 0, dir: 1, flying: false, swum: 0, fade: 1, form: 0, wake: 0, body: [], kind: KOI[0] };

const abilityOn = kind => G.abLeft > 0 && koi.kind.ability === kind;      // is the swimming koi's ability of this kind running?
const hardness = row => clamp(row / SET.hardestAt, 0, 1);
const seasonOf = row => Math.floor(row / SET.seasonLength) % ENDLESS_SEASONS;
const baseSpeed = () => (G.level ? G.level.speed : lerp(SET.orbitSpeed, SET.orbitSpeedMax, hardness(G.cur.row)) * (1 + .05 * Math.min(G.year, 4)));
const orbitSpeed = () => baseSpeed() * (G.calm > 0 ? .62 : 1) * (G.cur.kind === 'whirl' ? 1.5 : 1) * (abilityOn('steady') ? .6 : 1);
const pearlsNeeded = () => SET.pearls;
const catchExtra = () => SET.catchExtra + 2 * level('catch');
const magnetTime = () => SET.magnetTime + 1.5 * level('items'), slowTime = () => SET.slowTime + 1.5 * level('items');
const swimSpeed = () => baseSpeed() * SET.flightBoost * (1 + UP.speed * level('speed'));
// The sideways current of a level, at this place in the pond: it changes direction every so often.
const currentAt = y => (G.level && G.level.current ? (Math.floor(-y / 430) % 2 ? -1 : 1) * G.level.current : 0);
const ahead = p => p.row > G.cur.row && p.sink === 0;       // pads the koi may still land on

// What the next row of the pond is made of. An endless swim gets harder row by row; a level has its own fixed mix.
function recipe(row) {
  const lv = G.level;
  if (lv) {
    return { season: lv.look, ring: lv.ring, gap: lv.gap, timer: row > 1 && lv.timer ? lv.timer : Infinity, year: 0,
      turtle: 0, whirl: 0, whirlGap: 4, ice: false, sway: 0, frog: .1, flower: .4, bloom: row > 0 ? .45 : 0,
      item: row > 2 ? .25 : 0, itemGap: 6, gold: 0, goldGap: 4, rock: 0, rockGap: 1, log: 0, ...lv.mix };
  }
  const k = hardness(row), season = seasonOf(row), year = Math.floor(row / YEAR), late = season >= 2 || year > 0, luck = level('luck');
  return { season, ring: lerp(SET.ring, SET.ringMin, k), gap: lerp(SET.gap, SET.gapMax, k), year,
    timer: row > SET.timerFrom ? lerp(7.5, 3.6, k) * (year ? .9 : 1) : Infinity,
    turtle: late && row > 3 ? .26 : 0, whirl: late && row % YEAR !== 0 ? .14 : 0, whirlGap: 4, ice: season === 4,
    sway: season !== 0 && season !== 2 && row > 14 ? .4 : 0, frog: season === 1 ? .5 : .1, flower: .4, bloom: row > 2 ? .45 : 0,
    item: row > 8 ? .3 : 0, itemGap: 8, gold: row > 5 ? .45 + .07 * luck : 0, goldGap: 5 - Math.floor(luck / 2),
    rock: season >= 3 || year > 0 ? .4 : 0, rockGap: 1, log: 0 };
}
function makePad(row, x, y, kind, mix) {
  return { id: G.nextId++, row, x, y, x0: x, y0: y, kind, season: mix.season, r: kind === 'whirl' ? 86 : mix.ring, turn: G.rnd() * TAU, heading: 0,
    left: Infinity, limit: Infinity, amp: 0, phase: G.rnd() * TAU, sink: 0, bob: 0, rip: 0, flower: null, frog: null, bloom: null, item: null };
}
// Add the next row of the pond: one pad, and now and then a golden pad, a power-up or a rock.
function addRow() {
  const row = G.rows++, prev = G.lastMain, mix = recipe(row), rnd = G.rnd, last = G.level && row === G.level.pads;
  let pad;
  if (!prev) pad = makePad(row, 0, 0, 'lily', mix);
  else {
    const d = mix.gap + rnd() * 18;
    const lean = row === 1 ? .35 : (rnd() * 2 - 1) * .95;
    let dx = Math.sin(lean) * d;
    if (Math.abs(prev.x0 + dx) > 125) dx = -dx;
    dx = clamp(prev.x0 + dx, -125, 125) - prev.x0;
    const roll = rnd();
    let kind = mix.ice ? 'ice' : 'lily';
    if (last) kind = 'lily';
    else if (roll < mix.turtle) kind = 'turtle';
    else if (roll < mix.turtle + mix.whirl && row - G.lastWhirl > mix.whirlGap) { kind = 'whirl'; G.lastWhirl = row; }
    pad = makePad(row, prev.x0 + dx, prev.y0 - Math.sqrt(d * d - dx * dx), kind, mix);
    // Things in the water between the last pad and this one. px, py point sideways from the path.
    const px = -(pad.y - prev.y0) / d, py = dx / d, side = rnd() < .5 ? -1 : 1;
    const at = (t, off) => ({ x: lerp(prev.x0, pad.x, t) + px * off, y: lerp(prev.y0, pad.y, t) + py * off, got: false });
    if (last) {                                            // the end of a level: a wide, safe pad behind the lantern gate
      pad.r = 78; pad.flower = SEASONS[mix.season].flower;
      G.gates.push({ row, y: (prev.y0 + pad.y) / 2 });
    } else {
      if (kind !== 'whirl') pad.left = pad.limit = mix.timer * (kind === 'ice' && !G.level ? .85 : 1);
      if ((kind === 'lily' || kind === 'ice') && rnd() < mix.sway) pad.amp = 26;
      if (kind === 'lily') {
        if (rnd() < mix.frog) pad.frog = { hop: -1, x: 0, y: 0, dx: 0, dy: 0, facing: rnd() * TAU };
        else if (rnd() < mix.flower || decorOn('flowers')) pad.flower = SEASONS[mix.season].flower;
      }
      if (mix.bloom && rnd() < mix.bloom + .07 * level('bloom')) pad.bloom = at(.56, side * rnd() * 26);
      // The last pads of a boss level each have a dragon pearl on the way.
      if (G.level && G.level.boss && row > G.level.pads - G.level.boss - 4) pad.bloom = { ...at(.56, side * 10), pearl: true };
      if (mix.item && row - G.lastItem > mix.itemGap && rnd() < mix.item) {
        pad.item = { ...at(.4, side * 32), kind: ['bubble', 'magnet', 'slow'][Math.floor(rnd() * 3)] };
        G.lastItem = row;
      }
      let gold = false;
      // A golden pad on the far side: harder to reach, worth more.
      if (mix.gold && row - G.lastGold > mix.goldGap && Math.abs(pad.x) > 45 && rnd() < mix.gold) {
        const far = makePad(row, -Math.sign(pad.x) * (118 + rnd() * 26), pad.y + (rnd() * 40 - 20), 'gold', mix);
        far.r = Math.max(SET.ringMin, mix.ring - 6); far.left = pad.left; far.limit = pad.limit;
        G.pads.push(far); G.lastGold = row; gold = true;
      }
      if (mix.rock && !gold && kind !== 'whirl' && row - G.lastRock > mix.rockGap && rnd() < mix.rock) {
        // Far enough to the side that a well aimed hop always passes, whichever way the koi is circling.
        const r = 18 + rnd() * 5;
        G.rocks.push({ ...at(.5, -side * (r + 20 + mix.ring / 2 + rnd() * 14)), r, seed: rnd(), ice: mix.ice });
        G.lastRock = row;
      }
      if (mix.log && kind !== 'whirl' && rnd() < mix.log) {    // a log drifting from side to side across the way
        G.logs.push({ x: (rnd() * 2 - 1) * 120, y: (prev.y0 + pad.y) / 2, vx: (rnd() < .5 ? -1 : 1) * (42 + rnd() * 26), half: 40, r: 11 });
      }
      if (!G.level && row % YEAR === 0) G.gates.push({ row, y: (prev.y0 + pad.y) / 2 });
    }
  }
  G.pads.push(pad); G.lastMain = pad;
  // A bought decoration: mossy stones along the banks. They are only for show.
  if (decorOn('stones') && row % 2 === 0) G.stones.push({ x: (row % 4 ? -1 : 1) * (188 + Math.random() * 30), y: pad.y + Math.random() * 120 - 60, r: 16 + Math.random() * 10, seed: Math.random() });
}
// Rows are added a few ahead of the koi. A level stops at its last pad.
function fillPond(upTo) { while (G.rows < upTo && (!G.level || G.rows <= G.level.pads)) addRow(); }
function newPond() {
  Object.assign(G, { score: 0, pads: [], rocks: [], gates: [], cur: null, rows: 0, lastMain: null, lastGold: 0, lastItem: 0, lastRock: 0, lastWhirl: 0, nextGate: YEAR, year: 0,
    rings: [], drops: [], words: [], combo: 0, dragon: 0, tune: 0, cam: 0, hint: '', banner: '',
    shield: 0, magnet: 0, calm: 0, shake: 0, slowmo: 0, usedContinue: false, runHops: 0, runLotus: 0, paid: 0, count: {}, wonStars: 0, newStars: 0,
    abLeft: 0, abCool: 0, lotusCombo: 0, double: false, freeChance: false, logs: [], stones: [], boss: null, runPx: 0, runTime: 0, runMetres: 0, runSecs: 0 });
  G.rnd = G.level ? seeded(1234 + G.levelIndex * 7919 + G.level.layout * 104729) : Math.random;
  if (G.level) G.nextGate = Infinity;
  koi.kind = koiById(save.koi);
  G.pearls = Math.round(pearlsNeeded() * .12 * level('warm'));
  fillPond(7);
  G.cur = G.pads[0];
  setSeason(G.cur.season, true);
  Object.assign(koi, { a: 2.4, r: G.cur.r, vr: 0, dir: 1, flying: false, swum: 0, fade: 1, form: 0, w: orbitSpeed() });
  placeKoi();
  koi.body = Array.from({ length: DRAGON_LEN + 2 }, (_, i) => ({ x: koi.x - koi.vx * i * 4.6, y: koi.y - koi.vy * i * 4.6 }));
  G.floaters = [];
}
// Use the bought power-ups that are switched on. Called when a swim really starts (not for the pond behind the title).
function usePacks() {
  const used = [];
  for (const p of PACKS) {
    if (!save.armed[p.id] || packCount(p.id) < 1) continue;
    save.packs[p.id]--; used.push(p.name);
    if (p.id === 'shield') G.shield = Math.max(G.shield, 1);
    else if (p.id === 'magnet') G.magnet = G.magnetFull = p.time;
    else if (p.id === 'double') G.double = true;
    else if (p.id === 'slow') G.calm = G.calmFull = p.time;
    else if (p.id === 'life') G.freeChance = true;
  }
  if (used.length) { Platform.store(); if (save.taught) hint('Using: ' + used.join(', '), 4); }
}
function placeKoi() {
  const p = G.cur, c = Math.cos(koi.a), s = Math.sin(koi.a);
  koi.x = p.x + c * koi.r; koi.y = p.y + s * koi.r;
  koi.vx = -s * koi.dir; koi.vy = c * koi.dir;             // heading along the circle, length 1
}
function setSeason(n, now) {
  G.season = n;
  G.lookFrom = now || !G.look ? null : { ...G.look }; G.lookT = now ? 1 : 0;
  Sound.scene(SEASONS[n].bg); Sound.music.feel = SEASONS[n].feel === undefined ? n : SEASONS[n].feel;
  if (now) updateLook(0); else { say(SEASONS[n].name, 2.6); Sound.play('tree0', { vol: .5 }); }
}
// Blend the water colours from one season into the next.
function updateLook(dt) {
  const to = SEASONS[G.season], from = G.lookFrom;
  G.lookT = Math.min(1, G.lookT + dt / 2.5);
  const mix = k => (from ? (Array.isArray(to[k]) ? to[k].map((v, i) => lerp(from[k][i], v, G.lookT)) : lerp(from[k], to[k], G.lookT)) : to[k]);
  const tint = wearing('water').tint, dye = c => (tint ? c.map((v, i) => Math.min(1, v * tint[i])) : c);     // the bought water colour
  G.look = { shallow: dye(mix('shallow')), deep: dye(mix('deep')), sky: mix('sky'), sun: mix('sun'), rain: mix('rain') };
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
  if (G.level) return;                                     // the best score and its mission belong to endless swims
  save.best = Math.max(save.best, G.score);
  report('score', G.score);
}
// Tell the missions something happened, and celebrate any that it finished.
function report(id, amount) {
  if (amount === undefined) G.count[id] = (G.count[id] || 0) + 1;      // also counted for the stars of a level
  missionsDone(track(id, amount));
}
function missionsDone(list) {
  if (!list.length) return;
  words(koi.x, koi.y - 60, 'Mission done!');
  Sound.play('bell', { vol: .6 }); Sound.note('chime', 71, { vol: .3 });
}
// Lotus earned in the pond.
function earnLotus(n) { G.runLotus += n; missionsDone(earn(n)); }
// Add up the distance and time of this swim so far, for the statistics and the missions.
function tally() {
  const m = Math.floor(G.runPx / 40) - G.runMetres, s = Math.floor(G.runTime) - G.runSecs;
  if (m > 0) { G.runMetres += m; save.metres += m; report('swim', m); }
  if (s > 0) { G.runSecs += s; save.seconds += s; save.longest = Math.max(save.longest, G.runSecs); report('survive', G.runSecs); }
}
// New achievements pop up as soon as they are reached.
function celebrate() { for (const a of checkAwards()) toast(`Achievement: ${a.name}`, `+${a.pay}`); }

// The equipped koi's special ability. auto: the game is triggering it (for abilities that work by themselves).
function useAbility(auto) {
  const k = koi.kind;
  if (G.mode !== 'play' || G.abCool > 0 || G.abLeft > 0 || (k.auto && !auto)) return false;
  const time = abilityTime(k);
  if (k.ability === 'shield') G.shield = Math.max(G.shield, 2);
  if (k.ability === 'dragon') { G.shield = Math.max(G.shield, 1); startDragon(time); }
  G.abLeft = G.abFull = time;
  if (!time) G.abCool = G.abCoolFull = abilityCooldown(k);
  const tone = RARITY[k.rarity].tone;
  words(koi.x, koi.y - 50, k.abilityName + '!');
  Sound.play('gliss_up', { vol: .45 }); Sound.play('bell', { vol: .4 }); Platform.buzz(20);
  ripple(koi.x, koi.y, 110, 1.8, tone); spray(koi.x, koi.y, 14, 190, tone);
  report('ability'); showHud();
  return true;
}
function leave() {
  if (koi.flying) return;
  if (G.cur.kind === 'whirl') report('whirl');
  const v = swimSpeed() * (G.dragon > 0 ? 1.2 : 1) * (abilityOn('dash') ? 1.25 : 1);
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
  placeKoi();                                              // heading back to length 1 at once, so a tap in the same instant leaps at the normal speed
  G.combo = smooth ? G.combo + 1 : 0;
  save.combo = Math.max(save.combo, G.combo);
  const bonus = Math.min(G.combo, 3);
  addScore(1 + skipped + bonus + (gold ? 5 : 0));
  if (G.dragon <= 0) gainPearls((smooth ? 2 : 1) + (gold ? 4 : 0));
  if (skipped) words(p.x, p.y - 34, 'Long swim! +' + skipped);
  if (gold) { words(p.x, p.y - 34, 'Golden pad! +5'); Sound.play('tree0', { vol: .6 }); spray(p.x, p.y, 14, 150, '#ffe27a'); earnLotus(3); }
  if (abilityOn('gold')) { earnLotus(1); words(p.x, p.y + 28, '+1 lotus'); }
  // A lotus you swam past ends the lotus combo.
  if (G.lotusCombo && G.pads.some(q => q.row > G.cur.row - 1 - skipped && q.row <= p.row && q.bloom && !q.bloom.got && !q.bloom.pearl)) G.lotusCombo = 0;
  if (smooth) words(p.x, p.y, 'Smooth! +' + bonus);

  // Each hop plays the next note of the tune. Smooth hops add a bell above it.
  const pitch = SCALE[TUNE[G.tune++ % TUNE.length]];
  Sound.note('zither', pitch, { vol: .9, pan: pan(p.x) });
  if (smooth) Sound.note('chime', pitch + 12, { vol: .22 + .06 * bonus, pan: pan(p.x) });
  Sound.splash('drip' + Math.floor(Math.random() * 4), .5, pan(p.x));
  Platform.buzz(8);
  const splash = wearing('splash');
  ripple(p.x, p.y, p.r + 34, 1.3, smooth ? '#ffe27a' : splash.tone);
  if (splash.price) spray(koi.x, koi.y, 7, 120, splash.tone);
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
    addScore(20); earnLotus(10);
    say('Dragon Gate! Year ' + (G.year + 1), 3.2); words(p.x, p.y - 62, '+20 and 10 lotus');
    Sound.play('gong', { vol: .6 }); Sound.play('gliss_swell', { vol: .6 });
    for (const x of [-120, 0, 120]) spray(x, p.y + 60, 16, 220, '#ffd34d');
    G.shake = 8; Platform.buzz(40); report('gate', 1);
  }
  if (G.level && p.row >= G.level.pads) { winLevel(); return; }
  if (G.pearls >= pearlsNeeded() && G.dragon <= 0) startDragon();
  if (!save.taught) {
    if (p.row === 1) hint('Nice! Each hop plays a note');
    else if (p.row === 3) hint('Fill the bar to become a dragon');
    else if (p.row === SET.timerFrom + 1) hint('Pads sink now, so don’t wait too long');
    if (p.row >= 12) save.taught = true;
  }
  if (!G.told.gold && G.pads.some(q => q.kind === 'gold' && q.row === p.row + 1)) { G.told.gold = true; hint('Golden pads are worth 5 extra'); }
  if (!G.told.whirl && p.kind === 'whirl') { G.told.whirl = true; hint('Whirlpool! Leave before it pulls you under'); }
  tally(); celebrate(); showHud();
}
function gainPearls(n) { G.pearls = Math.min(pearlsNeeded(), G.pearls + n * (G.level && G.level.pearl || 1)); }
// Things that happen whenever the koi reaches a pad, by hopping or by being rescued.
function arrive(p) {
  if (p.season !== G.season) setSeason(p.season);
  if (!G.level) {
    G.year = Math.floor(p.row / YEAR);
    const reached = Math.min(ENDLESS_SEASONS - 1, Math.floor(p.row / SET.seasonLength));
    save.season = Math.max(save.season, reached);
    report('season', reached);
  }
  fillPond(p.row + 7);
  const lv = G.level;
  if (lv && lv.boss && !G.boss && !G.count.boss && p.row >= lv.pads - lv.boss - 4 && p.row < lv.pads) {
    G.boss = { hp: lv.boss, x: 0, y: p.y - 620, by: p.y - 620, t: 0, hurt: 0, calm: false, body: Array.from({ length: DRAGON_LEN + 2 }, (_, i) => ({ x: 0, y: p.y - 620 - i * 7 })) };
    say('The guardian wakes!', 3); hint('Collect the glowing pearls to calm it', 6);
    Sound.play('gong', { vol: .7 }); G.shake = 8; Platform.buzz(40);
  }
}
function startDragon(seconds) {
  G.dragon = G.dragonFull = seconds || SET.dragonTime + level('dragon'); save.dragons++;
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
  if (it.kind === 'bubble') G.shield = Math.max(G.shield, 1);
  else if (it.kind === 'magnet') G.magnet = G.magnetFull = magnetTime();
  else G.calm = G.calmFull = slowTime();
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
  G.cur = p; G.combo = 0; G.lotusCombo = 0;
  Object.assign(koi, { flying: false, fade: 1, a: Number.isFinite(a) ? a : 0, r: p.r, vr: 0, swum: 0 });
  koi.w = orbitSpeed();
  placeKoi();
  koi.body.forEach((b, i) => { b.x = koi.x - koi.vx * i * 4.6; b.y = koi.y - koi.vy * i * 4.6; });
  if (p.limit < Infinity) p.left = p.limit;
  arrive(p);
  ripple(koi.x, koi.y, 70, 1.6, '#bff3ff'); spray(koi.x, koi.y, 14, 160, '#bff3ff');
  Sound.play('pop2', { vol: .7 }); Sound.play('gliss_up', { vol: .4 });
  showHud();
  if (G.level && p.row >= G.level.pads) winLevel();
  return true;
}
function miss() {
  if (G.shield > 0 && rescue()) {
    const held = Math.random() < UP.shield * level('shield');   // the "Strong bubble" upgrade
    if (!held) G.shield--;
    words(koi.x, koi.y - 40, held ? 'The bubble held!' : 'Saved by the bubble!');
    return;
  }
  if (koi.kind.ability === 'save' && G.abCool <= 0 && G.mode === 'play' && rescue()) {
    G.abCool = G.abCoolFull = abilityCooldown(koi.kind);
    words(koi.x, koi.y - 40, koi.kind.abilityName + '!'); report('ability');
    return;
  }
  finish();
}
function finish() {
  G.mode = 'over'; G.endAt = G.time; G.overFor = 0; G.slowmo = .5; G.shake = 9;
  G.dragon = 0; G.magnet = 0; G.calm = 0; Sound.music.dragon = false; Sound.music.calm = true;
  Sound.splash('splash', .8, pan(koi.x)); Sound.play('gliss_down', { vol: .45 }); Platform.buzz(30);
  ripple(koi.x, koi.y, 80, 2); spray(koi.x, koi.y, 16, 170);
  payForScore(); tally(); save.swims++; celebrate(); Platform.store(); showHud();
}
function payForScore() {                                   // one lotus for every 10 points, more with the harvest upgrade
  const earned = Math.floor(G.score / 10 * (1 + UP.harvest * level('harvest'))) - G.paid;
  if (earned > 0) { G.paid += earned; missionsDone(earn(earned)); }
}
// The koi reached the lantern gate at the end of a level.
function winLevel() {
  const lv = G.level, i = G.levelIndex, stars = starsFor(lv, G.count, G.score), before = save.stars[i] || 0;
  G.mode = 'won'; G.endAt = G.time; G.overFor = 0; G.wonStars = stars; G.newStars = Math.max(0, stars - before);
  G.dragon = 0; G.magnet = 0; G.calm = 0; Sound.music.dragon = false;
  G.abLeft = 0; G.firstClear = before === 0;
  save.stars[i] = Math.max(before, stars); save.lvBest[i] = Math.max(save.lvBest[i] || 0, G.score);
  save.levelsDone++; save.swims++;
  earnLotus(STAR_PAY * G.newStars + (G.firstClear ? lv.first : 0));
  payForScore(); tally(); report('levels'); celebrate();
  say('Level complete!', 3);
  Sound.play('gong', { vol: .6 }); Sound.play('gliss_swell', { vol: .6 });
  for (const x of [-120, 0, 120]) spray(x, G.cur.y + 70, 18, 230, '#ffd34d');
  G.shake = 6; Platform.buzz(40);
  Platform.store(); showHud();
}
function wouldCatch() {                                    // does the koi's heading meet a pad?
  if (G.level && G.level.current) {                        // in a current the path bends, so follow it step by step
    const v = swimSpeed(), h = .012;
    let x = koi.x, y = koi.y, vx = koi.vx * v, vy = koi.vy * v;
    for (let d = 0; d < SET.maxSwim; d += Math.hypot(vx, vy) * h) {
      vx += currentAt(y) * h; x += vx * h; y += vy * h;
      for (const p of G.pads) if (ahead(p) && Math.hypot(x - p.x, y - p.y) < p.r + catchExtra()) return d || 1;
    }
    return 0;
  }
  for (const p of G.pads) {
    if (!ahead(p)) continue;
    const dx = p.x - koi.x, dy = p.y - koi.y, along = dx * koi.vx + dy * koi.vy;
    if (along > 0 && along < SET.maxSwim && Math.abs(dx * koi.vy - dy * koi.vx) < p.r + catchExtra()) return along;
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
    if (G.abLeft > 0) { G.abLeft -= dt; if (G.abLeft <= 0) { G.abLeft = 0; G.abCool = G.abCoolFull = abilityCooldown(koi.kind); } }
    else if (G.abCool > 0) G.abCool = Math.max(0, G.abCool - dt);
    G.runTime += dt; G.runPx += (koi.flying ? Math.hypot(koi.vx, koi.vy) : koi.w) * dt;
  }
  for (const l of G.logs) { l.x += l.vx * dt; if (Math.abs(l.x) > 150) { l.x = Math.sign(l.x) * 150; l.vx = -l.vx; } }
  stepBoss(dt);
  koi.form += ((G.dragon > 0 ? 1 : 0) - koi.form) * Math.min(1, dt * 7);
  G.shake -= G.shake * Math.min(1, dt * 9);

  if (!koi.flying) {
    // ease from the angle of arrival into a tidy circle
    const slip = G.level && G.level.slip && here.kind === 'ice';   // on slippery ice the koi slides before it settles
    koi.vr += (slip ? -60 * (koi.r - here.r) - 10 * koi.vr : -81 * (koi.r - here.r) - 18 * koi.vr) * dt;
    koi.r += koi.vr * dt;
    koi.w += (orbitSpeed() - koi.w) * Math.min(1, dt * (slip ? 1.2 : 9));
    koi.a += koi.dir * koi.w / Math.max(20, here.r) * dt;
    placeKoi();
    if (here.kind === 'whirl' && G.dragon <= 0 && !abilityOn('ghost')) {
      here.r = Math.max(22, here.r - 15 * dt);             // the whirlpool tightens
      if (playing && here.r < 30) miss();
    } else if (playing && here.left < Infinity && G.dragon <= 0) {
      here.left -= dt;
      if (here.left <= 0) leave();                         // the pad sinks and lets go
    }
  } else {
    const dragon = G.dragon > 0 || koi.form > .5;
    if (dragon || abilityOn('dash')) {                     // a dragon steers itself to the next pad
      const t = nextPad();
      if (t) {
        const want = Math.atan2(t.y - koi.y, t.x - koi.x), v = Math.hypot(koi.vx, koi.vy);
        let now = Math.atan2(koi.vy, koi.vx), turn = ((want - now + Math.PI * 3) % TAU) - Math.PI;
        now += clamp(turn, -7 * dt, 7 * dt);
        koi.vx = Math.cos(now) * v; koi.vy = Math.sin(now) * v; koi.swum = 0;
      }
    } else if (playing) {
      koi.vx += currentAt(koi.y) * dt;                     // a level's current carries the koi sideways
      if (!abilityOn('ghost')) {
        for (const k of G.rocks) bounce(k.x, k.y, k.r, 'knock');
        for (const l of G.logs) bounce(clamp(koi.x, l.x - l.half + l.r, l.x + l.half - l.r), l.y, l.r, 'knock');
        const b = G.boss;
        if (b && !b.calm) for (let i = 0; i < b.body.length; i += 4) bounce(b.body[i].x, b.body[i].y, i ? 15 : 22, 'gong_soft');
      }
    }
    koi.x += koi.vx * dt; koi.y += koi.vy * dt;
    koi.swum += Math.hypot(koi.vx, koi.vy) * dt;
    if (playing) {
      for (const p of G.pads) {
        if (!ahead(p)) continue;
        const d = Math.hypot(koi.x - p.x, koi.y - p.y);
        if (d < p.r + catchExtra()) { land(p, d); break; }
      }
      if (koi.flying && koi.swum > SET.maxSwim) miss();
    }
    koi.wake -= dt;
    if (koi.wake <= 0 && koi.fade > .5) { koi.wake = .11; G.rings.push({ x: koi.x, y: koi.y, size: 0, power: .45, t: 0, life: .6 }); }
  }
  // The bought trail: little lights or petals left behind the tail.
  const trail = wearing('trail');
  if (trail.tone && koi.fade > .5 && G.mode !== 'title' && (koi.trail = (koi.trail || 0) - dt) <= 0) {
    koi.trail = koi.flying ? .035 : .09;
    const tail = koi.body[9], n = G.trailN = (G.trailN || 0) + 1;
    G.drops.push({ x: tail.x + Math.random() * 8 - 4, y: tail.y + Math.random() * 8 - 4, vx: Math.random() * 24 - 12, vy: Math.random() * 24 - 12, t: 0,
      life: trail.id === 'trail.firefly' ? 1.3 : .8, size: trail.id === 'trail.bubble' ? 4.5 : 3.4, color: trail.tone[trail.id === 'trail.rainbow' ? n % trail.tone.length : n % 2] });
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
          // Flowers collected one after another build a combo that multiplies their score.
          const twice = G.double || abilityOn('double'), chain = Math.min(++G.lotusCombo, 5), points = 2 * chain;
          b.got = true; addScore(points); save.lotus++; earnLotus(twice ? 2 : 1);
          save.lotusCombo = Math.max(save.lotusCombo, G.lotusCombo); report('combo', G.lotusCombo);
          if (G.dragon <= 0) gainPearls(2);
          Sound.play('pop' + Math.floor(Math.random() * 3), { vol: .5, pan: pan(b.x) });
          Sound.note('chime', SCALE[Math.min(10, 4 + chain)] + 12, { vol: .3, pan: pan(b.x) });
          words(b.x, b.y - 20, chain > 1 ? `Combo x${chain}! +${points}` : '+2'); ripple(b.x, b.y, 40, .8, '#ffb3d1'); spray(b.x, b.y, 6 + chain * 2, 80 + chain * 12, twice ? '#ffe27a' : '#ffb3d1');
          if (b.pearl) hurtBoss();
          report('lotus'); showHud();
          if (G.pearls >= pearlsNeeded() && G.dragon <= 0 && !koi.flying) startDragon();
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
    for (const list of ['rocks', 'gates', 'logs', 'stones']) G[list] = G[list].filter(k => k.y < G.cam + 900);
  }
  updateLook(dt);
}

// Bounce the swimming koi off something round at (x, y).
function bounce(x, y, r, sound) {
  const dx = koi.x - x, dy = koi.y - y, d = Math.hypot(dx, dy) || 1, hit = (dx * koi.vx + dy * koi.vy) / d;
  if (d >= r + 8 || hit >= 0) return;
  koi.vx -= 2 * hit * dx / d; koi.vy -= 2 * hit * dy / d;
  Sound.play(sound, { vol: .7, rate: .8 + Math.random() * .2, pan: pan(x) }); Platform.buzz(15);
  spray(koi.x, koi.y, 8, 120); G.shake = 4; G.combo = 0; G.lotusCombo = 0; G.count.knock = 1;
}
// The temple guardian: a dragon that weaves across the way ahead until enough pearls have calmed it.
function stepBoss(dt) {
  const b = G.boss;
  if (!b) return;
  b.t += dt; b.hurt = Math.max(0, b.hurt - dt);
  if (b.calm) { b.by -= 300 * dt; if (b.by < G.cam - 1100) { G.boss = null; return; } }
  else b.by += (G.cur.y - 255 - b.by) * Math.min(1, dt * 1.3);
  b.x = Math.sin(b.t * .85) * 170; b.y = b.by + Math.sin(b.t * 1.7) * 44;
  const body = b.body;
  body[0].x = b.x; body[0].y = b.y;
  for (let i = 1; i < body.length; i++) {
    const dx = body[i].x - body[i - 1].x, dy = body[i].y - body[i - 1].y, d = Math.hypot(dx, dy) || 1;
    body[i].x = body[i - 1].x + dx / d * 7; body[i].y = body[i - 1].y + dy / d * 7;
  }
}
function hurtBoss() {
  const b = G.boss;
  if (!b || b.calm) return;
  b.hp--; b.hurt = .5; G.shake = 5;
  Sound.play('gong_soft', { vol: .7 }); spray(b.x, b.y, 14, 200, '#a0ffd7');
  if (b.hp > 0) { words(koi.x, koi.y - 78, `Pearl ${G.level.boss - b.hp} of ${G.level.boss}`); return; }
  b.calm = true; G.count.boss = 1; save.boss = 1;
  say('The guardian bows to you!', 3.4);
  Sound.play('gong', { vol: .7 }); Sound.play('gliss_swell', { vol: .6 }); Platform.buzz(60);
  for (const x of [-110, 0, 110]) spray(x, b.y, 18, 240, '#a0ffd7');
}

// Petals, leaves, snow, fireflies and dragonflies: kept near the screen, replaced as they drift away.
function stepFloaters(dt, hw, topY, bottom) {
  const scene = SEASONS[G.season], kinds = scene.drift, want = scene.many || (kinds.length ? (kinds[0] === 'snow' ? 26 : kinds[0] === 'firefly' ? 12 : 9) : 0);
  // Bought decorations drift along in every season.
  const extra = [];
  if (decorOn('blossom') && !kinds.includes('petal')) extra.push(['petal', 8]);
  if (decorOn('lanterns')) extra.push(['lantern', 3]);
  const has = kind => G.floaters.reduce((n, f) => n + (f.kind === kind), 0), own = G.floaters.length - extra.reduce((n, [kind]) => n + has(kind), 0);
  const todo = [];
  for (let i = own; i < want; i++) todo.push(kinds[Math.floor(Math.random() * kinds.length)]);
  for (const [kind, n] of extra) for (let i = has(kind); i < n; i++) todo.push(kind);
  for (const kind of todo) {
    const fresh = G.time < 1;
    G.floaters.push({ kind, x: (Math.random() * 2 - 1) * (hw + 30), y: fresh || kind === 'firefly' ? lerp(topY, bottom, Math.random()) : topY - 40 - Math.random() * 200,
      turn: Math.random() * TAU, spin: (Math.random() - .5) * .8, size: kind === 'leaf' ? 10 + Math.random() * 5 : kind === 'petal' ? 5 + Math.random() * 3 : 3 + Math.random() * 3,
      tone: Math.floor(Math.random() * (kind === 'leaf' ? 3 : 2)), seed: Math.random() * 9,
      vx: kind === 'dragonfly' ? (Math.random() < .5 ? -1 : 1) * 70 : (Math.random() - .5) * 8, vy: kind === 'snow' ? 26 + Math.random() * 16 : kind === 'firefly' ? 0 : kind === 'lantern' ? 5 : 7 + Math.random() * 6 });
  }
  for (const f of G.floaters) {
    if (f.kind === 'firefly') { f.x += Math.sin(G.time * .7 + f.seed * 5) * 14 * dt; f.y += Math.cos(G.time * .5 + f.seed * 3) * 12 * dt; }
    else if (f.kind === 'dragonfly') { f.x += f.vx * dt * (.4 + .6 * Math.abs(Math.sin(G.time * .8 + f.seed))); f.y += Math.sin(G.time * 1.3 + f.seed) * 20 * dt; f.turn = f.vx > 0 ? 0 : Math.PI; }
    else { f.x += (f.vx + Math.sin(G.time + f.seed) * 6) * dt; f.y += f.vy * dt; f.turn += f.spin * dt; }
  }
  G.floaters = G.floaters.filter(f => f.y < bottom + 60 && f.y > topY - 320 && Math.abs(f.x) < hw + 80 && (kinds.includes(f.kind) || extra.some(e => e[0] === f.kind) || f.y > topY));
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
  if (G.mode !== 'play' || koi.flying || G.cur.row > 2 || G.dragon > 0 || currentAt(koi.y)) return;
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
  if (G.magnet > 0) signs.push(['magnet', G.magnet / G.magnetFull]);
  if (G.calm > 0) signs.push(['slow', G.calm / G.calmFull]);
  signs.forEach(([kind, left], i) => {
    const x = W / 2 + (i - (signs.length - 1) / 2) * 44, y = hudBottom + 24;
    g.strokeStyle = 'rgba(6,47,60,.8)'; g.lineWidth = 5; disc(g, x, y, 18); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 18, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(left, 0, 1)); g.stroke();
    drawOrb(g, kind, x, y, 14, G.time);
    if (kind === 'bubble' && G.shield > 1) { g.fillStyle = '#fff'; g.font = '15px Lilita, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('x' + G.shield, x + 17, y + 20); }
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
  for (const l of G.logs) if (seen(l)) drawLogShadow(u, l);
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
  for (const k of G.stones) if (seen(k)) drawRock(g, k, still ? 0 : G.time);
  if (G.level && G.level.current) {                        // streaks on the water show which way the current runs
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2.5; g.lineCap = 'round';
    const wide = hw * 2 + 120;
    for (let y = Math.floor(topY / 46) * 46; y < bottom; y += 46) {
      const dir = Math.sign(currentAt(y)), n = Math.abs(y / 46), x = (((n * 137 + (still ? 0 : G.time) * dir * 70) % wide) + wide) % wide - wide / 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + dir * 30, y); g.lineTo(x + dir * 22, y - 5); g.stroke();
    }
  }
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
    if (p.bloom && !p.bloom.got) { if (p.bloom.pearl) drawPearl(g, p.bloom.x, p.bloom.y + bobbing, 11, G.time); else drawLotus(g, p.bloom.x, p.bloom.y + bobbing, 17, SEASONS[p.season].flower); }
    if (p.item && !p.item.got) drawOrb(g, p.item.kind, p.item.x, p.item.y + bobbing, 17, G.time);
  }
  for (const r of G.rocks) if (seen(r)) drawRock(g, r, still ? 0 : G.time);
  for (const l of G.logs) if (seen(l)) drawLog(g, l);
  const glow = wearing('glow');
  if (glow.tone && koi.fade > 0) {                         // the bought glow around the koi
    const halo = g.createRadialGradient(koi.x, koi.y, 4, koi.x, koi.y, 62);
    halo.addColorStop(0, `rgba(${glow.tone},${.5 * koi.fade})`); halo.addColorStop(1, `rgba(${glow.tone},0)`);
    g.globalCompositeOperation = 'lighter'; g.fillStyle = halo; disc(g, koi.x, koi.y, 62); g.fill(); g.globalCompositeOperation = 'source-over';
  }
  for (const f of G.floaters) drawFloater(g, f, G.time);
  drawAim();
  if (koi.fade > 0 && G.mode === 'play') {
    if (G.abLeft > 0) {                                    // a ring in the koi's colour while its ability runs
      g.strokeStyle = RARITY[koi.kind.rarity].tone; g.globalAlpha = .55 + .35 * Math.sin(G.time * 9); g.lineWidth = 3.5;
      disc(g, koi.x, koi.y, 27 + Math.sin(G.time * 6) * 3); g.stroke(); g.globalAlpha = abilityOn('ghost') ? .5 : 1;
    }
    if (G.shield) drawBubble(g, koi.x, koi.y, 34, G.time);
    if (G.shield > 1) drawBubble(g, koi.x, koi.y, 41, G.time + 1);
    g.globalAlpha = 1;
    if (G.magnet > 0) { g.strokeStyle = 'rgba(255,170,205,.75)'; g.lineWidth = 2.5; g.setLineDash([6, 10]); g.lineDashOffset = G.time * 40; disc(g, koi.x, koi.y, 44); g.stroke(); g.setLineDash([]); }
  }
  for (const gate of G.gates) if (seen(gate)) drawGate(g, gate.y, 150, still ? 0 : G.time);
  const boss = G.boss;
  const drawGuardian = () => {                             // the guardian, drawn larger than the koi's own dragon
    const big = 1.45, pts = spine(boss.body.map(p => ({ x: p.x / big, y: p.y / big })), DRAGON_LEN, G.time, .012);
    g.save(); g.scale(big, big);
    drawDragon(g, pts, G.time, boss.hurt > 0 && Math.sin(G.time * 50) > 0 ? .45 : boss.calm ? .7 : 1, GUARDIAN_SKIN);
    g.restore();
  };
  const dark = G.level && G.level.dark;
  if (boss && !dark) drawGuardian();
  for (const d of G.drops) { g.fillStyle = d.color || '#eafcff'; g.globalAlpha = 1 - d.t / d.life; disc(g, d.x, d.y, (d.size || 2.6) * (1 - d.t / d.life) + .6); g.fill(); }
  g.textAlign = 'center'; g.font = '24px Lilita, Arial, sans-serif'; g.lineJoin = 'round';
  for (const f of G.words) {
    const t = f.t / f.life, half = g.measureText(f.text).width / 2 + 10;
    const x = clamp(f.x, -hw + half, hw - half), y = f.y - t * 26;
    g.globalAlpha = Math.min(1, (1 - t) * 3);
    g.lineWidth = 6; g.strokeStyle = '#123f46'; g.strokeText(f.text, x, y); g.fillStyle = '#ffe99a'; g.fillText(f.text, x, y);
  }
  g.globalAlpha = 1;
  if (dark) {                                              // a dark pond: only the water near the koi can be seen
    const shade = g.createRadialGradient(koi.x, koi.y, 70, koi.x, koi.y, 290);
    shade.addColorStop(0, 'rgba(3,8,24,0)'); shade.addColorStop(1, 'rgba(3,8,24,.94)');
    g.fillStyle = shade; g.fillRect(-hw - 10, topY - 10, hw * 2 + 20, vh + 20);
    // The guardian and its pearls glow, so they show through the dark.
    for (const p of G.pads) if (ahead(p) && p.bloom && p.bloom.pearl && !p.bloom.got) drawPearl(g, p.bloom.x, p.bloom.y + (still ? 0 : Math.sin(G.time * 2 + p.id) * 3), 11, G.time);
    if (boss) drawGuardian();
  }
  drawSigns();
  return [hw, topY, bottom];
}
