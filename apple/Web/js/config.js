'use strict';
/* Every price, reward, duration and cooldown in the game, in one place.
   Change numbers here; the rules that use them are in meta.js and game.js. */

// ---------- Koi: price, rarity and special ability ----------
// time: seconds the ability lasts (0 = it works at once). cooldown: seconds before it can be used again.
// auto: the ability triggers by itself when it is needed.
const RARITY = {
  common: { name: 'Common', tone: '#cfe6ee' }, uncommon: { name: 'Uncommon', tone: '#8fe39a' }, rare: { name: 'Rare', tone: '#7fc4ff' },
  epic: { name: 'Epic', tone: '#d6a0ff' }, legendary: { name: 'Legendary', tone: '#ffd34d' },
};
const KOI_STATS = {
  kohaku: { price: 0, rarity: 'common', ability: 'steady', abilityName: 'Steady fins', time: 6, cooldown: 35,
    about: 'The classic red and white koi. Balanced and calm.', does: 'Circles the pad slowly for a while, so the timing is easier.' },
  ogon: { price: 120, rarity: 'uncommon', ability: 'gold', abilityName: 'Golden touch', time: 9, cooldown: 45,
    about: 'A koi of solid gold. Good for filling your purse.', does: 'Every hop gives 1 extra lotus while it lasts.' },
  tancho: { price: 200, rarity: 'uncommon', ability: 'double', abilityName: 'Red sun', time: 10, cooldown: 45,
    about: 'White, with one red sun on its head.', does: 'Lotus flowers count double while it lasts.' },
  asagi: { price: 350, rarity: 'rare', ability: 'shield', abilityName: 'Deep bubble', time: 0, cooldown: 70,
    about: 'A blue koi from deep, quiet water.', does: 'Wraps the koi in a strong bubble that survives two misses.' },
  utsuri: { price: 500, rarity: 'rare', ability: 'ghost', abilityName: 'Shadow swim', time: 8, cooldown: 50,
    about: 'Black and white, like ink on paper.', does: 'Slips through rocks, logs and whirlpools while it lasts.' },
  showa: { price: 700, rarity: 'epic', ability: 'dash', abilityName: 'Thunder dash', time: 5, cooldown: 60,
    about: 'Three colours and a bold heart.', does: 'Swims faster, and every hop steers itself to the next pad.' },
  ginrin: { price: 900, rarity: 'epic', ability: 'save', abilityName: 'Phantom save', time: 0, cooldown: 90, auto: true,
    about: 'Its scales glitter like silver coins.', does: 'Works by itself: undoes one miss, then needs time to recharge.' },
  moon: { price: 1300, rarity: 'legendary', ability: 'dragon', abilityName: 'Dragon call', time: 6, cooldown: 80,
    about: 'Said to appear only under a full moon.', does: 'Turns into a dragon at once, inside a bubble.' },
};

// ---------- Upgrades: five levels each, prices rise with every level ----------
const UPGRADES = [
  { id: 'abTime', group: 'Koi upgrades', name: 'Ability time', about: 'Abilities last 10% longer', costs: [40, 80, 140, 220, 320] },
  { id: 'abCool', group: 'Koi upgrades', name: 'Quick recharge', about: 'Abilities recharge 8% faster', costs: [40, 80, 140, 220, 320] },
  { id: 'harvest', group: 'Koi upgrades', name: 'Lotus bonus', about: 'Earn 20% more lotus from your score', costs: [30, 60, 100, 150, 220] },
  { id: 'shield', group: 'Koi upgrades', name: 'Strong bubble', about: 'A bubble may survive a miss (12% a level)', costs: [35, 70, 120, 180, 260] },
  { id: 'speed', group: 'Koi upgrades', name: 'Swift fins', about: 'Swim 4% faster between pads', costs: [30, 60, 100, 150, 220] },
  { id: 'dragon', group: 'Pond upgrades', name: 'Dragon breath', about: 'Stay a dragon 1 second longer', costs: [30, 60, 100, 150, 220] },
  { id: 'warm', group: 'Pond upgrades', name: 'Warm-up', about: 'Start with more dragon power', costs: [30, 60, 100, 150, 220] },
  { id: 'reach', group: 'Pond upgrades', name: 'Lotus pull', about: 'Gather lotus from farther away', costs: [20, 45, 80, 120, 180] },
  { id: 'bloom', group: 'Pond upgrades', name: 'Blooming pond', about: 'More lotus flowers to collect', costs: [25, 55, 90, 140, 200] },
  { id: 'luck', group: 'Pond upgrades', name: 'Golden luck', about: 'More golden pads appear', costs: [25, 55, 90, 140, 200] },
  { id: 'items', group: 'Pond upgrades', name: 'Long charms', about: 'Power-ups in the water last longer', costs: [25, 50, 90, 140, 200] },
  { id: 'catch', group: 'Pond upgrades', name: 'Soft landing', about: 'Pads catch you from a little farther', costs: [40, 80, 130, 190, 260] },
];
const UP = { abTime: .1, abCool: .08, harvest: .2, shield: .12, speed: .04 };   // what one level of each koi upgrade adds
const CONTINUE_COST = 20;                                   // lotus for a second chance, once per swim

// ---------- Power-ups you buy, keep, and use at the start of a swim ----------
const PACKS = [
  { id: 'shield', name: 'Bubble', about: 'Start the swim inside a bubble', price: 15 },
  { id: 'magnet', name: 'Lotus magnet', about: 'Start with a magnet for 25 seconds', price: 12, time: 25 },
  { id: 'double', name: 'Double lotus', about: 'Lotus flowers count double all swim', price: 25 },
  { id: 'slow', name: 'Slow motion', about: 'The first 20 seconds are calm and slow', price: 12, time: 20 },
  { id: 'life', name: 'Extra life', about: 'One free second chance in the swim', price: 30 },
];

// ---------- Things you own for good: style for the koi, decorations for the pond ----------
// slot: only one item of a slot is worn at a time. Decorations (slot 'decor') can all be on together.
// price: lotus in the shop. chest: can only be found in the Lucky Lotus Chest. tier: how rare it is in the chest.
const ITEMS = [
  { id: 'trail.ripple', slot: 'trail', name: 'Ripples', price: 0 },
  { id: 'trail.petal', slot: 'trail', name: 'Petal trail', price: 80, tier: 'common', tone: ['#ffc2d8', '#ffe3ee'] },
  { id: 'trail.bubble', slot: 'trail', name: 'Bubble trail', price: 80, tier: 'common', tone: ['#d8f6ff', '#9fe3ff'] },
  { id: 'trail.spark', slot: 'trail', name: 'Sparkle trail', price: 130, tier: 'rare', tone: ['#ffe27a', '#fff6c8'] },
  { id: 'trail.firefly', slot: 'trail', name: 'Firefly trail', chest: true, tier: 'rare', tone: ['#d8ff8a', '#f4ffb0'] },
  { id: 'trail.rainbow', slot: 'trail', name: 'Rainbow trail', chest: true, tier: 'epic', tone: ['#ff6b6b', '#ffd34d', '#7be38a', '#6ac8ff', '#c79bff'] },
  { id: 'glow.none', slot: 'glow', name: 'No glow', price: 0 },
  { id: 'glow.moon', slot: 'glow', name: 'Moon glow', price: 100, tier: 'rare', tone: '190,230,255' },
  { id: 'glow.gold', slot: 'glow', name: 'Golden glow', price: 140, tier: 'rare', tone: '255,214,90' },
  { id: 'glow.rose', slot: 'glow', name: 'Rose glow', price: 140, tier: 'rare', tone: '255,150,190' },
  { id: 'glow.aurora', slot: 'glow', name: 'Aurora glow', chest: true, tier: 'epic', tone: '140,255,200' },
  { id: 'splash.white', slot: 'splash', name: 'White splash', price: 0, tone: '#ffffff' },
  { id: 'splash.gold', slot: 'splash', name: 'Gold splash', price: 60, tier: 'common', tone: '#ffe27a' },
  { id: 'splash.pink', slot: 'splash', name: 'Pink splash', price: 60, tier: 'common', tone: '#ffb3d1' },
  { id: 'splash.aqua', slot: 'splash', name: 'Aqua splash', price: 60, tier: 'common', tone: '#8fefff' },
  { id: 'water.clear', slot: 'water', name: 'Clear water', price: 0 },
  { id: 'water.jade', slot: 'water', name: 'Jade water', price: 150, tint: [.82, 1.08, .9] },
  { id: 'water.sunset', slot: 'water', name: 'Sunset water', price: 150, tint: [1.15, .9, .92] },
  { id: 'decor.lanterns', slot: 'decor', name: 'Floating lanterns', price: 120, about: 'Paper lanterns drift across the pond' },
  { id: 'decor.blossom', slot: 'decor', name: 'Cherry blossoms', price: 90, about: 'Petals fall in every season' },
  { id: 'decor.flowers', slot: 'decor', name: 'Lotus garden', price: 90, about: 'Every lily pad carries a flower' },
  { id: 'decor.stones', slot: 'decor', name: 'Stone garden', price: 120, about: 'Mossy stones along the banks' },
];
const SLOTS = { trail: 'Swimming trail', glow: 'Glow', splash: 'Water splash', water: 'Pond water', decor: 'Decorations' };
const WEAR = { trail: 'trail.ripple', glow: 'glow.none', splash: 'splash.white', water: 'water.clear' };   // what everyone starts with

// The Lucky Lotus Chest: one random style item. Something you already own pays lotus back instead.
const CHEST = { price: 60, back: 25, rates: { common: 60, rare: 30, epic: 10 }, names: { common: 'Common', rare: 'Rare', epic: 'Epic' } };

// ---------- Daily missions: five every 24 hours ----------
// steps: the target grows as you finish more missions. best: counts the most in one swim instead of adding up.
const MISSION_COUNT = 5, DAY_MS = 24 * 60 * 60 * 1000;
const MISSIONS = {
  lotus:   { name: 'Lotus gatherer', text: n => `Earn ${n} lotus`, steps: [40, 70, 100], pay: [15, 20, 30] },
  swim:    { name: 'Long swim', text: n => `Swim ${n} metres`, steps: [300, 500, 800], pay: [15, 20, 30] },
  survive: { name: 'Stay afloat', text: n => `Last ${n} seconds in one swim`, steps: [45, 90, 180], pay: [15, 25, 40], best: true },
  item:    { name: 'Charm hunter', text: n => `Pick up ${n} power-ups`, steps: [2, 4, 5], pay: [10, 15, 20] },
  levels:  { name: 'Explorer', text: n => (n === 1 ? 'Finish a level' : `Finish ${n} levels`), steps: [1, 2, 3], pay: [15, 25, 35] },
  ability: { name: 'Show off', text: n => `Use your koi's ability ${n} times`, steps: [2, 4, 6], pay: [10, 15, 20] },
  hops:    { name: 'Pad hopper', text: n => `Hop onto ${n} pads`, steps: [40, 80, 150], pay: [10, 15, 25] },
  smooth:  { name: 'Smooth swimmer', text: n => `Land ${n} smooth hops`, steps: [5, 10, 18], pay: [10, 15, 25] },
  combo:   { name: 'Lotus chain', text: n => `Reach a lotus combo of ${n}`, steps: [3, 4, 5], pay: [15, 20, 30], best: true },
  score:   { name: 'High score', text: n => `Score ${n} in one endless swim`, steps: [30, 60, 100, 150], pay: [10, 20, 30, 40], best: true },
  dragon:  { name: 'Dragon heart', text: n => (n === 1 ? 'Become a dragon' : `Become a dragon ${n} times`), steps: [1, 2, 4], pay: [10, 15, 25] },
  gold:    { name: 'Gold rush', text: n => `Land on ${n} golden pads`, steps: [2, 4, 6], pay: [10, 15, 25] },
  frog:    { name: 'Frog chaser', text: n => `Startle ${n} frogs`, steps: [3, 6, 10], pay: [10, 15, 25] },
};

// ---------- Achievements: one-time goals, paid in lotus ----------
// stat: the number that is watched (see `stat` in meta.js).
const AWARDS = [
  { id: 'lotus100', name: 'First 100 lotus', stat: 'earned', n: 100, pay: 30 },
  { id: 'lotus1000', name: 'Lotus keeper', text: 'Earn 1,000 lotus', stat: 'earned', n: 1000, pay: 100 },
  { id: 'swim1000', name: 'Swim 1,000 metres', stat: 'metres', n: 1000, pay: 40 },
  { id: 'swim10000', name: 'River traveller', text: 'Swim 10,000 metres', stat: 'metres', n: 10000, pay: 120 },
  { id: 'koi3', name: 'Own 3 koi', stat: 'koi', n: 3, pay: 40 },
  { id: 'koi5', name: 'Own 5 koi', stat: 'koi', n: 5, pay: 80 },
  { id: 'koi8', name: 'Koi master', text: 'Own all 8 koi', stat: 'koi', n: 8, pay: 200 },
  { id: 'levels10', name: 'Finish 10 levels', stat: 'levelsDone', n: 10, pay: 60 },
  { id: 'levels50', name: 'Finish 50 levels', stat: 'levelsDone', n: 50, pay: 150 },
  { id: 'stars15', name: 'Earn 15 stars', stat: 'stars', n: 15, pay: 60 },
  { id: 'stars75', name: 'Earn 75 stars', stat: 'stars', n: 75, pay: 150 },
  { id: 'stars150', name: 'Perfect journey', text: 'Earn all 150 stars', stat: 'stars', n: 150, pay: 400 },
  { id: 'afloat2', name: 'Stay afloat 2 minutes', stat: 'longest', n: 120, pay: 30 },
  { id: 'afloat5', name: 'Stay afloat 5 minutes', stat: 'longest', n: 300, pay: 100 },
  { id: 'score100', name: 'Score 100', text: 'Score 100 in an endless swim', stat: 'best', n: 100, pay: 40 },
  { id: 'score250', name: 'Score 250', text: 'Score 250 in an endless swim', stat: 'best', n: 250, pay: 100 },
  { id: 'dragon10', name: 'Become a dragon 10 times', stat: 'dragons', n: 10, pay: 40 },
  { id: 'combo5', name: 'Lotus chain of 5', stat: 'lotusCombo', n: 5, pay: 40 },
  { id: 'gate', name: 'Pass the Dragon Gate', stat: 'gates', n: 1, pay: 60 },
  { id: 'boss', name: 'Calm the temple guardian', stat: 'boss', n: 1, pay: 100 },
];

// ---------- A reward for coming back each day: a seven-day cycle ----------
const LOGIN = [10, 15, 20, 25, 30, 40, 60];                 // lotus on day 1 to 7; day 7 also gives a free Lucky Lotus Chest

// ---------- Levels ----------
/* ---------- Levels: five ponds with ten levels each ----------
   A pond sets the scenery and its kind of danger. Inside a pond the levels grow harder, and every pond
   starts a little gentler than the one before it ended, so a new danger can be learned in peace.
   The last level of each pond after the first is guarded by a dragon.

   What a level is made of (all worked out below from the pond and the level's number):
   pads     how many pads to the lantern gate
   speed    how fast the koi circles (pixels a second)
   ring     how wide the circle is: smaller is harder
   gap      how far apart the pads are
   timer    seconds a pad stays up once the koi is on it (0 = it never sinks)
   mix      how often things appear, from 0 (never) to 1 (every pad): turtle, whirl, sway, frog,
            flower, bloom (lotus in the water), item (power-up), gold, rock, log
   dark     only the water near the koi can be seen
   current  a sideways current that carries the koi while it swims (strength)
   slip     slippery ice: the koi slides around a pad before it settles
   boss     the last pads are guarded by a dragon; collect this many pearls to calm it
   two, three   what the second and third star ask for
   first    lotus for finishing it the first time
   An endless swim is not a level and has no entry here. */
const LEVELS_PER_POND = 10;
const PONDS = [
  { name: 'Sakura Garden', grade: 'Easy', look: 5, about: 'Cherry petals on calm water. Rocks come later.' },
  { name: 'Moonlight Lake', grade: 'Medium', look: 6, dark: true, about: 'Dark water. Pads that drift and turtles that wander.' },
  { name: 'Autumn River', grade: 'Medium to hard', look: 3, about: 'A current pulls you sideways, and logs float across.' },
  { name: 'Frozen Waters', grade: 'Hard', look: 4, slip: true, about: 'Slippery ice that cracks fast, and drifting ice floes.' },
  { name: 'Dragon Temple', grade: 'Expert', look: 7, about: 'Golden water, every danger, and a guardian at the last gate.' },
];
const LEVEL_RANGE = {                                       // from the very first level to the very last
  pads: [10, 24], finale: 4,                                // the last level of a pond is this many pads longer
  speed: [138, 186], ring: [73, 64], gap: [186, 208],
  first: [15, 120],                                         // lotus for a first finish
  ease: [3, 1.5],                                           // the first two levels of a new pond are this many levels easier
  lotusTwo: .3, lotusThree: .6, smooth: .18,               // star goals, as a share of what the level holds
};
const GUARDIANS = [0, 3, 3, 4, 5];                          // pearls that calm the guardian of each pond (0 = no guardian)
// Which of several possible layouts each level uses. Every layout was played many times by an automatic
// player, and the one whose difficulty best fits the level's place in the game was kept.
const LEVEL_LAYOUTS = [
  1, 0, 0, 1, 0, 1, 1, 0, 1, 1,   // Sakura Garden
  1, 1, 1, 1, 4, 0, 0, 5, 4, 3,   // Moonlight Lake
  3, 2, 3, 7, 6, 2, 7, 0, 6, 4,   // Autumn River
  2, 3, 6, 1, 0, 0, 2, 7, 1, 3,   // Frozen Waters
  0, 3, 6, 4, 6, 5, 5, 3, 3, 0,   // Dragon Temple
];
const LEVELS = [];
for (let w = 0; w < PONDS.length; w++) for (let k = 0; k < LEVELS_PER_POND; k++) {
  const pond = PONDS[w], n = LEVELS.length, last = PONDS.length * LEVELS_PER_POND - 1, R = LEVEL_RANGE;
  const t = k / (LEVELS_PER_POND - 1);                      // 0 at the first level of this pond, 1 at its last
  const g = Math.max(0, n - (w && k < R.ease.length ? R.ease[k] : 0)) / last;   // 0 at level 1, 1 at level 50
  const pondwise = (a, b) => a + (b - a) * t, overall = ([a, b]) => a + (b - a) * g;
  const mix = [
    { bloom: .8, item: .3, itemGap: 5, rock: Math.max(0, pondwise(-.1, .35)), sway: k >= 6 ? .25 : 0 },
    { bloom: .6, turtle: pondwise(.12, .34), sway: pondwise(.25, .55), rock: k >= 5 ? .15 : 0 },
    { bloom: .6, log: pondwise(.22, .5), rock: pondwise(.08, .22), turtle: k >= 6 ? .12 : 0 },
    { bloom: .6, ice: true, rock: pondwise(.22, .42), sway: k >= 4 ? pondwise(0, .3) : 0 },
    { bloom: .55, whirl: pondwise(.08, .18), rock: pondwise(.2, .38), log: pondwise(.18, .34), turtle: .14, gold: .35 },
  ][w];
  const timer = [k < 4 ? 0 : 9, pondwise(8.5, 7), pondwise(7, 6), pondwise(4.6, 3.8), pondwise(5.2, 4.4)][w];
  const boss = k === LEVELS_PER_POND - 1 ? GUARDIANS[w] : 0;
  const pads = Math.round(overall(R.pads)) + (k === LEVELS_PER_POND - 1 ? R.finale : 0);
  const lotus = share => Math.max(2, Math.round(pads * mix.bloom * share));
  const three = boss ? ['boss', 1]
    : k % 3 === 0 ? ['smooth', Math.max(2, Math.round(pads * R.smooth))]
      : k % 3 === 1 ? ['lotus', lotus(R.lotusThree)]
        : w === 2 ? ['clean', 1] : w === 4 ? ['gold', 1] : ['smooth', Math.max(2, Math.round(pads * R.smooth))];
  LEVELS.push({
    name: `${pond.name} ${k + 1}`, pond: w, look: pond.look, dark: !!pond.dark, slip: !!pond.slip,
    pads, speed: Math.round(overall(R.speed)), ring: Math.round(overall(R.ring)), gap: Math.round(overall(R.gap)),
    timer: Math.round(timer * 10) / 10, current: w === 2 ? Math.round(pondwise(50, 110)) : 0, boss, mix,
    two: ['lotus', lotus(R.lotusTwo)], three, first: 5 * Math.round(overall(R.first) / 5),
    layout: LEVEL_LAYOUTS[n] || 0,
  });
}
const STAR_PAY = 10;                                        // lotus for each star earned for the first time
const STARS_TO_UNLOCK = 2;                                  // stars needed in a level before the next one opens
const GOALS = {
  lotus: n => `Collect ${n} lotus`, smooth: n => `Land ${n} smooth hops`, frog: n => `Startle ${n} frogs`,
  gold: n => `Land on ${n} golden pads`, whirl: n => `Escape ${n} whirlpools`, item: n => `Pick up ${n} power-ups`,
  dragon: n => (n === 1 ? 'Become a dragon' : `Become a dragon ${n} times`), score: n => `Score ${n}`,
  clean: () => 'Touch no rocks or logs', boss: () => 'Calm the guardian',
};
