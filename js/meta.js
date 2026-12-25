'use strict';
/* Things that last between swims: lotus, the shop, koi, daily missions, achievements, login rewards and levels.
   The numbers these rules use are in config.js. */

for (const k of KOI) Object.assign(k, KOI_STATS[k.id]);      // each koi: its looks (art.js) plus its price and ability

// ---------- Lotus ----------
const level = id => save.up[id] || 0;
// Lotus from a reward. It counts toward the lifetime total.
function gain(n) { save.purse += n; save.earned += n; }
// Lotus earned by playing. It also moves the "earn lotus" mission along.
function earn(n) { gain(n); return track('lotus', n); }
function spend(cost) {
  if (!(cost >= 0) || save.purse < cost) return false;
  save.purse -= cost;
  return true;
}

// ---------- The shop ----------
function buy(u) {                                           // one more level of an upgrade
  const cost = u.costs[level(u.id)];
  if (cost === undefined || !spend(cost)) return false;
  save.up[u.id] = level(u.id) + 1;
  Platform.store();
  return true;
}
const ownsKoi = k => save.unlocked.includes(k.id);
function buyKoi(k) {
  if (ownsKoi(k) || !spend(k.price)) return false;
  save.unlocked.push(k.id);
  Platform.store();
  return true;
}
function equipKoi(k) {
  if (!ownsKoi(k)) return false;
  save.koi = k.id; koi.kind = k;
  Platform.store();
  return true;
}
const nextKoi = () => KOI.find(k => !ownsKoi(k)) || null;   // the cheapest koi not owned yet
// How long the equipped koi's ability lasts and recharges, with upgrades counted in.
const abilityTime = k => k.time * (1 + UP.abTime * level('abTime'));
const abilityCooldown = k => k.cooldown * (1 - UP.abCool * level('abCool'));

const packCount = id => save.packs[id] || 0;
function buyPack(p) {
  if (!spend(p.price)) return false;
  if (!packCount(p.id) && save.armed[p.id] === undefined) save.armed[p.id] = true;
  save.packs[p.id] = packCount(p.id) + 1;
  Platform.store();
  return true;
}

const itemById = id => ITEMS.find(i => i.id === id) || null;
const owns = it => it.price === 0 || save.owned.includes(it.id);
const wearing = slot => itemById(save.equip[slot]) || itemById(WEAR[slot]);
const isOn = it => (it.slot === 'decor' ? owns(it) && save.decor[it.id] !== false : save.equip[it.slot] === it.id);
const decorOn = id => isOn(itemById('decor.' + id));
function buyItem(it) {
  if (owns(it) || it.chest || !spend(it.price)) return false;
  save.owned.push(it.id);
  wear(it, true);
  return true;
}
// Put a style on, or switch a decoration on or off.
function wear(it, on) {
  if (!owns(it)) return false;
  if (it.slot === 'decor') save.decor[it.id] = on === undefined ? !isOn(it) : on;
  else save.equip[it.slot] = it.id;
  Platform.store();
  return true;
}
// Open the Lucky Lotus Chest. Returns what came out, or null if it could not be paid for.
function openChest() {
  if (save.freeChests > 0) save.freeChests--;
  else if (!spend(CHEST.price)) return null;
  let roll = Math.random() * 100, tier = 'common';
  for (const [name, share] of Object.entries(CHEST.rates)) { if (roll < share) { tier = name; break; } roll -= share; }
  const pool = ITEMS.filter(i => i.tier === tier), item = pool[Math.floor(Math.random() * pool.length)], dup = owns(item);
  if (dup) gain(CHEST.back); else { save.owned.push(item.id); wear(item, true); }
  save.chests++;
  Platform.store();
  return { item, tier, dup };
}

// ---------- Medals for one endless swim ----------
const MEDALS = [
  { score: 200, name: 'Dragon medal', rim: '#ffcf3f', face: '#e2401c', lotus: 'gold' },
  { score: 120, name: 'Gold medal', rim: '#b9820f', face: '#ffcf3f', lotus: 'white' },
  { score: 60, name: 'Silver medal', rim: '#7f8c99', face: '#dbe3ea', lotus: 'white' },
  { score: 25, name: 'Bronze medal', rim: '#7c4a1c', face: '#d18a4a', lotus: 'white' },
];
const medalFor = score => MEDALS.find(m => score >= m.score) || null;

// ---------- Daily missions ----------
const missionText = m => MISSIONS[m.id].text(m.n);
const dayNumber = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
// The day's missions last 24 hours from midnight. When that time is up, five new ones replace them.
function dailyMissions(now = Date.now()) {
  save.missions = save.missions.filter(m => MISSIONS[m.id]);
  if (save.missions.length === MISSION_COUNT && now >= save.cycle && now < save.cycle + DAY_MS) return false;
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  save.cycle = start.getTime(); save.missions = [];
  const tier = Math.floor(save.missionsDone / 6), ids = Object.keys(MISSIONS);
  while (save.missions.length < MISSION_COUNT && ids.length) {
    const id = ids.splice(Math.floor(Math.random() * ids.length), 1)[0], def = MISSIONS[id];
    let t = Math.min(def.steps.length - 1, tier);
    if (id === 'score') while (t < def.steps.length - 1 && def.steps[t] <= save.best * .6) t++;      // not one you would finish by accident
    save.missions.push({ id, n: def.steps[t], have: 0, pay: def.pay[t], done: false, got: false });
  }
  return true;
}
// Report something that happened. Returns the missions this finished.
function track(id, amount = 1) {
  const won = [];
  for (const m of save.missions) {
    if (m.id !== id || m.done) continue;
    m.have = MISSIONS[id].best ? Math.max(m.have, amount) : m.have + amount;
    if (m.have >= m.n) { m.have = m.n; m.done = true; won.push(m); }
  }
  return won;
}
// Take the reward of a finished mission. It can be taken only once.
function collect(m) {
  if (!m.done || m.got) return false;
  m.got = true; gain(m.pay); save.missionsDone++;
  Platform.store();
  return true;
}
const canCollect = () => save.missions.some(m => m.done && !m.got);
function untilNewMissions(now = Date.now()) {
  const s = Math.max(0, Math.ceil((save.cycle + DAY_MS - now) / 1000)), two = n => String(n).padStart(2, '0');
  return `${Math.floor(s / 3600)}h ${two(Math.floor(s / 60) % 60)}m ${two(s % 60)}s`;
}

// ---------- Achievements and statistics ----------
const totalStars = () => save.stars.reduce((a, b) => a + (b || 0), 0);
const stat = id => (id === 'koi' ? save.unlocked.length : id === 'stars' ? totalStars() : save[id] || 0);
// Pay out any achievement that has just been reached. Returns the new ones.
function checkAwards() {
  const won = [];
  for (const a of AWARDS) if (!save.awards.includes(a.id) && stat(a.stat) >= a.n) { save.awards.push(a.id); gain(a.pay); won.push(a); }
  return won;
}
const clock = s => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s / 60) % 60} min` : `${Math.floor(s / 60)} min ${Math.floor(s % 60)} s`);
const STATS = [
  ['Lotus earned', () => save.earned], ['Distance', () => save.metres.toLocaleString('en') + ' m'], ['Time played', () => clock(save.seconds)],
  ['Best score', () => save.best], ['Levels finished', () => save.levelsDone], ['Koi owned', () => `${save.unlocked.length} of ${KOI.length}`],
  ['Stars', () => `${totalStars()} of ${LEVELS.length * 3}`], ['Dragons', () => save.dragons], ['Longest swim', () => clock(save.longest)],
];

// ---------- A reward for coming back each day ----------
// What is waiting today, or null if today's reward was taken already.
function loginGift() {
  if (yt && !Platform.loaded) return null;                  // without the saved game we cannot know the day
  const d = new Date(), today = dayNumber(d);
  if (save.day === today) return null;
  const yesterday = dayNumber(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1));
  const streak = save.day === yesterday ? save.streak + 1 : 1, slot = (streak - 1) % LOGIN.length;
  return { today, streak, slot, lotus: LOGIN[slot], chest: slot === LOGIN.length - 1 };
}
function claimLogin() {
  const gift = loginGift();
  if (!gift) return null;
  save.day = gift.today; save.streak = gift.streak;
  gain(gift.lotus);
  if (gift.chest) save.freeChests++;
  Platform.store();
  return gift;
}

// ---------- Levels ----------
const goalText = ([kind, n]) => GOALS[kind](n);
// How far along a star's goal is in this swim. counts: what has happened so far.
const goalHave = ([kind], counts, score) => (kind === 'score' ? score : kind === 'clean' ? (counts.knock ? 0 : 1) : counts[kind] || 0);
// The level to play next: the first open one that does not have its two stars yet.
const nextLevel = () => { const i = LEVELS.findIndex((_, n) => (save.stars[n] || 0) < STARS_TO_UNLOCK); return i < 0 ? LEVELS.length - 1 : i; };
const starGoals = lv => `2 stars: ${goalText(lv.two)}. 3 stars: ${goalText(lv.three)}.`;
const goalMet = (goal, counts, score) => goalHave(goal, counts, score) >= goal[1];
const starsFor = (lv, counts, score) => 1 + goalMet(lv.two, counts, score) + goalMet(lv.three, counts, score);
const levelOpen = i => i === 0 || (save.stars[i - 1] || 0) >= STARS_TO_UNLOCK;
// The same "random" numbers every time for one level, so its layout never changes.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
