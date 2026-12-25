'use strict';
/* Everything that talks to YouTube: loading, the saved game, scores, pause and the sound switch.
   Outside YouTube (for example when you open index.html yourself) every call quietly does nothing. */

const yt = typeof ytgame !== 'undefined' && ytgame.IN_PLAYABLES_ENV ? ytgame : null;

// What is remembered between visits. Older saves had fewer fields; missing ones keep these starting values.
const save = {
  v: 3, best: 0, lotus: 0, dragons: 0, combo: 0, season: 0, gates: 0,
  koi: 'kohaku', unlocked: ['kohaku'],
  purse: 0, up: {}, missions: [], missionsDone: 0, day: 0, streak: 0,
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

  // Copy a saved game into `save`. `played` means a swim already happened before the save arrived.
  merge(data, played) {
    const count = (o, k) => (o && Number.isSafeInteger(o[k]) && o[k] > 0 ? o[k] : 0);
    for (const k of ['best', 'lotus', 'dragons', 'combo', 'season', 'gates', 'missionsDone']) save[k] = Math.max(save[k], count(data, k));
    // Lotus to spend. Saves from before the shop existed get their collected lotus as a starting purse.
    save.purse = ('purse' in data ? count(data, 'purse') : Math.min(count(data, 'lotus'), 80)) + (played ? save.purse : 0);
    for (const u of UPGRADES) save.up[u.id] = Math.max(save.up[u.id] || 0, Math.min(u.costs.length, count(data.up, u.id)));
    if (Array.isArray(data.missions)) {
      const kept = data.missions.filter(m => m && MISSIONS[m.id] && Number.isSafeInteger(m.n) && Number.isSafeInteger(m.have) && Number.isSafeInteger(m.pay)).slice(0, 3);
      if (kept.length && !played) save.missions = kept.map(m => ({ id: m.id, n: m.n, have: m.have, pay: m.pay, done: m.done === true }));
    }
    save.day = count(data, 'day'); save.streak = count(data, 'streak');
    if (Array.isArray(data.unlocked))
      for (const id of data.unlocked) if (typeof id === 'string' && id.length < 24 && !save.unlocked.includes(id)) save.unlocked.push(id);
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
