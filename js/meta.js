'use strict';
/* Things that last between swims: lotus to spend, upgrades, missions, medals and the daily gift. */

// ---------- Upgrades bought with lotus ----------
const UPGRADES = [
  { id: 'dragon', name: 'Dragon breath', about: 'Stay a dragon 1 second longer', costs: [30, 60, 100, 150, 220] },
  { id: 'reach', name: 'Lotus pull', about: 'Gather lotus from farther away', costs: [20, 45, 80, 120, 180] },
  { id: 'luck', name: 'Golden luck', about: 'More golden pads appear', costs: [25, 55, 90, 140, 200] },
  { id: 'warm', name: 'Warm-up', about: 'Start with more dragon power', costs: [30, 60, 100, 150, 220] },
];
const level = id => save.up[id] || 0;
const CONTINUE_COST = 20;                                   // lotus for a second chance, once per swim

function buy(u) {
  const cost = u.costs[level(u.id)];
  if (cost === undefined || save.purse < cost) return false;
  save.purse -= cost; save.up[u.id] = level(u.id) + 1;
  Platform.store();
  return true;
}

// ---------- Medals for one swim ----------
const MEDALS = [
  { score: 200, name: 'Dragon medal', rim: '#ffcf3f', face: '#e2401c', lotus: 'gold' },
  { score: 120, name: 'Gold medal', rim: '#b9820f', face: '#ffcf3f', lotus: 'white' },
  { score: 60, name: 'Silver medal', rim: '#7f8c99', face: '#dbe3ea', lotus: 'white' },
  { score: 25, name: 'Bronze medal', rim: '#7c4a1c', face: '#d18a4a', lotus: 'white' },
];
const medalFor = score => MEDALS.find(m => score >= m.score) || null;

// ---------- Missions: three small goals at a time, each pays lotus ----------
// steps: the target gets bigger as more missions are finished. best: counts the most in one swim instead of adding up.
const MISSIONS = {
  hops:   { text: n => `Hop onto ${n} pads`, steps: [40, 80, 150], pay: [10, 15, 25] },
  lotus:  { text: n => `Collect ${n} lotus flowers`, steps: [12, 25, 45], pay: [10, 15, 25] },
  smooth: { text: n => `Land ${n} smooth hops`, steps: [4, 8, 16], pay: [10, 15, 25] },
  score:  { text: n => `Score ${n} in one swim`, steps: [30, 60, 100, 150], pay: [10, 20, 30, 40], best: true },
  dragon: { text: n => (n === 1 ? 'Become a dragon' : `Become a dragon ${n} times`), steps: [1, 2, 4], pay: [10, 15, 25] },
  gold:   { text: n => `Land on ${n} golden pads`, steps: [2, 4, 6], pay: [10, 15, 25] },
  long:   { text: n => (n === 1 ? 'Skip a pad with one long swim' : `Skip a pad ${n} times`), steps: [1, 3, 5], pay: [15, 20, 30] },
  item:   { text: n => `Pick up ${n} power-ups`, steps: [2, 4, 6], pay: [10, 15, 25] },
  frog:   { text: n => `Startle ${n} frogs`, steps: [3, 6, 10], pay: [10, 15, 25], needs: s => s.season >= 1 },
  turtle: { text: n => `Ride ${n} turtles`, steps: [2, 4, 8], pay: [15, 20, 30], needs: s => s.season >= 2 },
  whirl:  { text: n => (n === 1 ? 'Escape a whirlpool' : `Escape ${n} whirlpools`), steps: [1, 3, 5], pay: [15, 20, 30], needs: s => s.season >= 2 },
  season: { text: n => `Reach ${SEASONS[n].name}`, steps: [1, 2, 3, 4], pay: [10, 20, 30, 40], best: true },
  gate:   { text: () => 'Pass the Dragon Gate', steps: [1], pay: [50], best: true, needs: s => s.season >= 4 },
};
const missionText = m => MISSIONS[m.id].text(m.n);

// Swap finished missions for new ones, so there are always three.
function refreshMissions() {
  save.missions = save.missions.filter(m => !m.done && MISSIONS[m.id]);
  const tier = Math.floor(save.missionsDone / 4);
  let guard = 60;
  while (save.missions.length < 3 && guard--) {
    const ids = Object.keys(MISSIONS).filter(id => !save.missions.some(m => m.id === id) && (!MISSIONS[id].needs || MISSIONS[id].needs(save)));
    const id = ids[Math.floor(Math.random() * ids.length)], def = MISSIONS[id];
    let t = Math.min(def.steps.length - 1, tier);
    if (id === 'score') while (t < def.steps.length - 1 && def.steps[t] <= save.best * .6) t++;      // not one you would finish by accident
    if (id === 'season') { t = Math.min(def.steps.length - 1, save.season); }
    save.missions.push({ id, n: def.steps[t], have: 0, pay: def.pay[t], done: false });
  }
}
// Report something that happened. Returns the missions this finished.
function track(id, amount = 1) {
  const won = [];
  for (const m of save.missions) {
    if (m.id !== id || m.done) continue;
    m.have = MISSIONS[id].best ? Math.max(m.have, amount) : m.have + amount;
    if (m.have >= m.n) { m.have = m.n; m.done = true; save.purse += m.pay; save.missionsDone++; won.push(m); }
  }
  return won;
}

// ---------- A small gift of lotus the first time you play each day ----------
function dailyGift() {
  if (yt && !Platform.loaded) return 0;                     // without the saved game we cannot know the day
  const d = new Date(), today = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  if (save.day === today) return 0;
  const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1), yesterday = y.getFullYear() * 10000 + (y.getMonth() + 1) * 100 + y.getDate();
  save.streak = save.day === yesterday ? save.streak + 1 : 1;
  save.day = today;
  const gift = Math.min(10 + 5 * (save.streak - 1), 40);
  save.purse += gift;
  return gift;
}
