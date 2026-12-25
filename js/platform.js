'use strict';
/* Everything that talks to YouTube: loading, the saved game, scores, pause and the sound switch.
   Outside YouTube (for example when you open index.html yourself) every call quietly does nothing. */

const yt = typeof ytgame !== 'undefined' && ytgame.IN_PLAYABLES_ENV ? ytgame : null;

// What is remembered between visits: one record for the whole game. Older saves had fewer fields;
// anything missing keeps the starting value here, so an update never wipes progress.
const save = {
  v: 5,
  best: 0, lotus: 0, dragons: 0, combo: 0, season: 0, gates: 0,          // records and lifetime counts
  earned: 0, metres: 0, seconds: 0, swims: 0, levelsDone: 0, longest: 0, lotusCombo: 0, boss: 0, chests: 0,
  purse: 0,                                 // lotus to spend
  koi: 'kohaku', unlocked: ['kohaku'],      // the koi that is swimming, and the koi owned
  up: {},                                   // upgrade levels
  packs: {}, armed: {},                     // power-ups kept for later, and which are switched on for the next swim
  owned: [], equip: { ...WEAR }, decor: {}, // style and decorations: owned, worn, switched on
  freeChests: 0,
  missions: [], cycle: 0, missionsDone: 0,  // today's missions and when their 24 hours began
  awards: [],                               // achievements reached
  day: 0, streak: 0,                        // last day a login reward was taken, and days in a row
  stars: [], lvBest: [],                    // per level: stars (0 to 3) and best score
  music: true, sounds: true, buzz: true, taught: false,
};

const Platform = {
  loaded: false,        // true once YouTube has given us the saved game
  audioOn: yt ? yt.system.isAudioEnabled() : true,
  paused: false,
  sentBest: 0,
  lastSaved: '',
  saving: false,

  warn() { if (yt) yt.health.logWarning(); },

  // Copy a saved game into `save`, checking every value. `played` means a swim already happened before the save arrived.
  merge(data, played) {
    const count = (o, k) => (o && Number.isSafeInteger(o[k]) && o[k] > 0 ? o[k] : 0);
    const flags = o => (o && typeof o === 'object' ? o : {});
    for (const k of ['best', 'lotus', 'dragons', 'combo', 'season', 'gates', 'missionsDone', 'longest', 'lotusCombo', 'boss']) save[k] = Math.max(save[k], count(data, k));
    for (const k of ['earned', 'metres', 'seconds', 'swims', 'levelsDone', 'chests', 'freeChests']) save[k] = count(data, k) + (played ? save[k] : 0);
    // Lotus to spend. Saves from before the shop existed get their collected lotus as a starting purse.
    save.purse = ('purse' in data ? count(data, 'purse') : Math.min(count(data, 'lotus'), 80)) + (played ? save.purse : 0);
    if (!('earned' in data)) save.earned += save.purse;
    for (const u of UPGRADES) save.up[u.id] = Math.max(save.up[u.id] || 0, Math.min(u.costs.length, count(data.up, u.id)));
    for (const p of PACKS) { save.packs[p.id] = Math.min(99, count(data.packs, p.id)) + (played ? save.packs[p.id] || 0 : 0); save.armed[p.id] = flags(data.armed)[p.id] !== false; }
    if (Array.isArray(data.owned)) for (const id of data.owned) if (itemById(id) && !save.owned.includes(id)) save.owned.push(id);
    for (const slot of Object.keys(WEAR)) { const it = itemById(flags(data.equip)[slot]); if (it && it.slot === slot && owns(it)) save.equip[slot] = it.id; }
    for (const it of ITEMS) if (it.slot === 'decor') save.decor[it.id] = flags(data.decor)[it.id] !== false;
    if (Array.isArray(data.awards)) for (const id of data.awards) if (AWARDS.some(a => a.id === id) && !save.awards.includes(id)) save.awards.push(id);
    // Missions from before version 4 paid as soon as they were finished, so those are not carried over.
    if (count(data, 'v') >= 4 && Array.isArray(data.missions) && !played) {
      const kept = data.missions.filter(m => m && MISSIONS[m.id] && Number.isSafeInteger(m.n) && Number.isSafeInteger(m.have) && Number.isSafeInteger(m.pay)).slice(0, MISSION_COUNT);
      save.missions = kept.map(m => ({ id: m.id, n: m.n, have: Math.min(m.have, m.n), pay: m.pay, done: m.done === true, got: m.got === true }));
      save.cycle = count(data, 'cycle');
    }
    save.stars = LEVELS.map((_, i) => Math.max(save.stars[i] || 0, Math.min(3, count(data.stars, i))));
    // Version 5 has 50 levels in place of 5. Stars are kept; best scores of the old levels would not fit the new ones.
    save.lvBest = LEVELS.map((_, i) => Math.max(save.lvBest[i] || 0, count(data, 'v') >= 5 ? count(data.lvBest, i) : 0));
    save.day = count(data, 'day'); save.streak = count(data, 'streak');
    if (Array.isArray(data.unlocked))
      for (const id of data.unlocked) if (KOI.some(k => k.id === id) && !save.unlocked.includes(id)) save.unlocked.push(id);
    if (typeof data.koi === 'string' && save.unlocked.includes(data.koi)) save.koi = data.koi;
    for (const k of ['music', 'sounds', 'buzz', 'taught']) if (typeof data[k] === 'boolean') save[k] = data[k];
    return count(data, 'best');
  },

  async load() {
    if (!yt) return;
    try {
      const text = await yt.game.loadData();
      let data = {};
      try { data = text ? JSON.parse(text) : {}; } catch { this.warn(); }
      const played = save.best > 0 || save.lotus > 0;      // a slow load can finish after a first swim
      this.sentBest = this.merge(data && typeof data === 'object' ? data : {}, played);
      this.loaded = true;
      this.lastSaved = played ? '' : JSON.stringify(save);
      if (played) this.store();
    } catch { this.warn(); }                               // never save over data we could not read
  },

  // Save if anything changed. Only one save travels at a time.
  store() {
    if (!yt || !this.loaded || this.saving) return;
    const text = JSON.stringify(save);
    if (text === this.lastSaved) return;
    this.saving = true;
    yt.game.saveData(text)
      .then(() => { this.lastSaved = text; }, () => this.warn())
      .then(() => { this.saving = false; if (JSON.stringify(save) !== this.lastSaved && !this.paused) this.store(); });
    if (save.best > this.sentBest) {
      const value = save.best;
      this.sentBest = value;
      yt.engagement.sendScore({ value }).catch(() => { if (this.sentBest === value) this.sentBest = 0; this.warn(); });
    }
  },

  // A short vibration on phones that support it, if the player left it switched on.
  buzz(ms) {
    if (save.buzz && this.canBuzz) { try { navigator.vibrate(ms); } catch { /* not allowed here */ } }
  },
  canBuzz: typeof navigator.vibrate === 'function',
};
