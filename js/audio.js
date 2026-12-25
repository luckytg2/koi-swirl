'use strict';
/* Sound: plays the recordings, runs the music and the pond background.
   Nothing here makes a sound until the player has tapped once, and it all stops
   when YouTube pauses the game or switches game sound off. */

const Sound = (() => {
  let ac = null, out = null, echo = null;
  const bus = {};                      // music, notes, fx, bg
  const clips = {};                    // name -> { buf, at, len }
  let ready = false, started = false;

  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = name => 12 * (+name.slice(-1) + 1) + NOTE[name[0]] + (name[1] === 's' ? 1 : 0);
  const sets = { zither: [], harp: [], chime: [] };   // [midi, clip name], lowest first

  function context() {
    if (ac) return ac;
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return null; }
    const squash = ac.createDynamicsCompressor();          // keeps loud moments from crackling
    squash.threshold.value = -14; squash.ratio.value = 5; squash.attack.value = .004; squash.release.value = .2;
    out = ac.createGain(); out.gain.value = .72;
    out.connect(squash).connect(ac.destination);
    // A little room echo so the plucked notes ring like they do by real water.
    const len = Math.floor(ac.sampleRate * 2.2), room = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    echo = ac.createConvolver(); echo.buffer = room;
    const wet = ac.createGain(); wet.gain.value = .22;
    echo.connect(wet).connect(out);
    for (const [name, level, send] of [['music', .45, .5], ['notes', .8, .6], ['fx', .8, .12], ['bg', .55, 0]]) {
      const g = ac.createGain(); g.gain.value = level; g.connect(out);
      if (send) { const s = ac.createGain(); s.gain.value = send; g.connect(s).connect(echo); }
      bus[name] = g; g.level = level;
    }
    applySettings();
    if (!Platform.audioOn || Platform.paused) ac.suspend().catch(() => {});   // some browsers start it running
    return ac;
  }

  // Fetch and unpack every audio file. The game is playable before this finishes.
  async function load() {
    if (!context()) return;
    const decode = data => new Promise((ok, fail) => ac.decodeAudioData(data, ok, fail));
    await Promise.all(Object.entries(SOUND_FILES).map(async ([key, file]) => {
      try {
        const buf = await decode(await (await fetch(file.file)).arrayBuffer());
        const d = buf.getChannelData(0), sr = buf.sampleRate;
        for (const [name, [at, len]] of Object.entries(file.clips)) {
          // MP3 decoders add a few milliseconds of silence, so find where the sound really begins.
          let peak = 0, a = Math.floor(Math.max(0, at - .12) * sr), b = Math.min(d.length, Math.floor((at + len) * sr));
          for (let i = a; i < b; i += 8) peak = Math.max(peak, Math.abs(d[i]));
          let i = a; while (i < b && Math.abs(d[i]) < peak * .02) i++;
          const clip = { buf, at: Math.max(0, i / sr - .003), len };
          // Harp and zither share note names, so their clips are stored as "harp Fs3", "zither Fs3".
          if (sets[key]) { clips[key + ' ' + name] = clip; sets[key].push([midi(name), key + ' ' + name]); }
          else clips[name] = clip;
          if (name.startsWith('chime_')) sets.chime.push([midi(name.slice(6)), name]);
        }
      } catch { Platform.warn(); }
    }));
    for (const s of Object.values(sets)) s.sort((a, b) => a[0] - b[0]);
    ready = true;
  }

  function play(name, { vol = 1, rate = 1, when = 0, delay = 0, to = 'fx', pan = 0, fade = 0 } = {}) {
    const c = clips[name];
    if (!c || !ac || ac.state !== 'running' || !started || !Platform.audioOn) return;
    const t = Math.max(ac.currentTime, when) + delay, src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = c.buf; src.playbackRate.value = rate;
    g.gain.value = vol;
    if (fade) { g.gain.setValueAtTime(vol, t + Math.max(0, c.len / rate - fade)); g.gain.linearRampToValueAtTime(0, t + c.len / rate); }
    let node = src.connect(g);
    if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); node = node.connect(p); }
    node.connect(bus[to]);
    src.start(t, c.at, c.len);
  }
  // Play a pitch on an instrument, bending the nearest recorded note to fit.
  function note(inst, pitch, opts = {}) {
    const set = sets[inst];
    if (!set.length) return;
    let best = set[0];
    for (const s of set) if (Math.abs(s[0] - pitch) < Math.abs(best[0] - pitch)) best = s;
    play(best[1], { to: 'notes', ...opts, rate: Math.pow(2, (pitch - best[0]) / 12) });
  }

  // ----- Music: a harp accompaniment that is put together live, so it never loops the same way twice.
  const CHORDS = [[35, [47, 51, 54, 59, 63, 66]], [32, [44, 47, 51, 56, 59, 63]], [28, [40, 44, 47, 52, 56, 59]], [30, [42, 46, 49, 54, 58, 61]]];
  const FEEL = [   // one per season: speed, which steps of the bar play, how the notes climb
    { bpm: 76, steps: [0, 1, 2, 3, 4, 5, 6, 7], shape: [0, 2, 3, 4, 5, 4, 3, 2], bells: .12 },
    { bpm: 84, steps: [0, 1, 2, 3, 4, 5, 6, 7], shape: [0, 3, 2, 4, 3, 5, 4, 2], bells: .2 },
    { bpm: 70, steps: [0, 3, 6],                shape: [0, 0, 0, 3, 0, 0, 4, 0], bells: .55 },
    { bpm: 80, steps: [0, 1, 2, 3, 4, 5, 6, 7], shape: [5, 4, 3, 2, 3, 4, 2, 1], bells: .15 },
    { bpm: 64, steps: [0, 2, 4, 6],             shape: [0, 0, 2, 0, 4, 0, 3, 0], bells: .5 },
  ];
  const SKY = [59, 61, 63, 66, 68, 71];                    // notes the bells may pick
  const music = { step: 0, next: 0, feel: 0, dragon: false, calm: true };
  function tickMusic() {
    const now = ac.currentTime, f = FEEL[music.feel], beat = 30 / f.bpm;
    if (music.next < now - .1) music.next = now + .08;
    while (music.next < now + .3) {
      const s = music.step % 8, bar = Math.floor(music.step / 8), [low, tones] = CHORDS[bar % 4], t = music.next + Math.random() * .012;
      const soft = music.calm ? .7 : 1;
      if (s === 0) note('harp', low, { to: 'music', when: t, vol: .5 * soft });
      if (f.steps.includes(s)) {
        const lift = bar % 8 >= 4 && s >= 4 ? 1 : 0;
        note('harp', tones[Math.min(5, f.shape[s] + lift)], { to: 'music', when: t, vol: (s % 4 === 0 ? .62 : .42 + Math.random() * .12) * soft, pan: (s % 2 ? .25 : -.25) });
      }
      if (s % 2 === 0 && Math.random() < f.bells * .5) note('chime', SKY[Math.floor(Math.random() * SKY.length)] + 12, { to: 'music', when: t + beat, vol: .1 + Math.random() * .08, pan: Math.random() - .5 });
      if (music.dragon) {
        note('zither', (s % 2 ? tones[3] : tones[2]), { to: 'music', when: t, vol: s % 4 === 0 ? .5 : .3 });
        if (s === 0 && bar % 2 === 0) play('gong_soft', { to: 'music', when: t, vol: .3 });
      }
      music.step++; music.next += beat;
    }
  }

  // ----- Pond background: long recordings that fade into themselves so no seam is heard.
  const beds = {};
  let levels = {};
  function tickBeds() {
    const now = ac.currentTime;
    for (const name of ['birds', 'stream', 'rain', 'crickets', 'wind']) {
      const c = clips[name];
      if (!c) continue;
      let b = beds[name];
      if (!b) {
        b = beds[name] = { gain: ac.createGain(), next: 0 };
        b.gain.gain.value = 0;
        b.gain.gain.setTargetAtTime(levels[name] || 0, now, 1.2);
        b.gain.connect(bus.bg);
      }
      if (b.next < now - .2) b.next = now + .05;
      if (b.next > now + .4) continue;
      const cross = Math.min(1.2, c.len * .25), src = ac.createBufferSource(), g = ac.createGain();
      src.buffer = c.buf;
      g.gain.setValueAtTime(0, b.next); g.gain.linearRampToValueAtTime(1, b.next + cross);
      g.gain.setValueAtTime(1, b.next + c.len - cross); g.gain.linearRampToValueAtTime(0, b.next + c.len);
      src.connect(g).connect(b.gain);
      src.start(b.next, c.at, c.len);
      b.next += c.len - cross;
    }
  }
  // Choose how loud each background is, for example { birds: .6, stream: .4 }.
  function scene(next) {
    levels = next;
    if (ac) for (const [name, b] of Object.entries(beds)) b.gain.gain.setTargetAtTime(levels[name] || 0, ac.currentTime, 1.2);
  }

  function applySettings() {
    if (!ac) return;
    const t = ac.currentTime;
    bus.music.gain.setTargetAtTime(save.music ? bus.music.level : 0, t, .08);
    for (const b of ['notes', 'fx', 'bg']) bus[b].gain.setTargetAtTime(save.sounds ? bus[b].level : 0, t, .08);
  }

  return {
    load, play, note, scene, applySettings, music,
    get ready() { return ready; },
    // Call from a tap or key press: browsers only allow sound after one.
    wake() {
      if (!Platform.audioOn || Platform.paused || !context()) return;
      if (ac.state !== 'running') ac.resume().catch(() => {});
      started = true;
    },
    sleep() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); },
    tick() {
      if (!ready || !started || ac.state !== 'running') return;
      tickMusic(); tickBeds();
    },
    // Two splashes never sound identical in a real pond, so vary them a little.
    splash(name, vol = 1, pan = 0) { play(name, { vol: vol * (.85 + Math.random() * .3), rate: .9 + Math.random() * .25, pan }); },
    get state() { return ac ? ac.state : 'none'; },
  };
})();
