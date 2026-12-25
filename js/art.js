'use strict';
/* Pictures: the koi, the dragon, the pads and everything that floats. All drawn with code, no image files.
   Sizes are in "pond units": the pond is 420 units wide on a phone held upright. */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };

// ---------- The koi you can collect. `goal` decides when each one is unlocked. ----------
const RED = '#e8431a', INK = '#1d1b22', CREAM = '#fff8ec';
// How each koi looks. Prices, rarity and abilities are in config.js.
const KOI = [
  { id: 'kohaku', name: 'Kohaku', base: CREAM, fin: '#ffd9c2', spots: [[1, 3, 7, RED], [4, -3, 9, RED], [5, 4, 7, RED], [8, 0, 7, RED], [10, -2, 4.5, RED]] },
  { id: 'ogon', name: 'Ogon', base: '#ffc93c', fin: '#ffe9a6', shine: '#fff3c4', spots: [] },
  { id: 'tancho', name: 'Tancho', base: '#ffffff', fin: '#f1f4f8', spots: [[1, 0, 6.2, '#e3262c']] },
  { id: 'asagi', name: 'Asagi', base: '#7d9ec4', fin: '#e8603a', net: '#48689a', spots: [[0, 6.5, 4.5, '#e8603a'], [0, -6.5, 4.5, '#e8603a']] },
  { id: 'showa', name: 'Showa', base: CREAM, fin: '#3a3640', spots: [[1, 3, 7, RED], [5, -2, 9, RED], [9, 1, 6, RED], [2.5, -5, 6, INK], [7, 5, 7, INK], [0, 4, 3.6, INK], [11, -1, 4, INK]] },
  { id: 'utsuri', name: 'Utsuri', base: '#f6f6f2', fin: '#55525c', spots: [[0.5, -4, 5, INK], [3, 4, 8, INK], [6, -4, 8, INK], [9, 3, 6, INK], [11.5, 0, 4, INK]] },
  { id: 'ginrin', name: 'Ginrin', base: '#eef3f7', fin: '#ffffff', glitter: true, spots: [[4, 0, 8, '#f6a23c'], [8, 2, 5, '#f6a23c']] },
  { id: 'moon', name: 'Moon koi', base: '#dff3ff', fin: '#bfe6ff', glow: '#9fdcff', spots: [[3, -2, 7, '#8fc9f2'], [7, 3, 6, '#8fc9f2']] },
];
const koiById = id => KOI.find(k => k.id === id) || KOI[0];

// Half-width of the koi and of the dragon along the body, nose first.
const GIRTH = [5, 8, 9.6, 10.2, 10, 9.4, 8.4, 7.2, 6, 4.8, 3.8, 3, 2.4];
const DRAGON_LEN = 34;
const dragonGirth = i => (i < 3 ? 8 + i * 1.3 : lerp(10, 2, Math.pow((i - 3) / (DRAGON_LEN - 4), 1.2)));

// Turn the chain of points that follows the head into body positions with a swimming wiggle.
function spine(body, count, time, wag) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = body[i], q = body[Math.max(0, i - 1)], s = body[Math.min(count - 1, i + 1)];
    const a = Math.atan2(q.y - s.y, q.x - s.x), w = Math.sin(time * 13 - i * .62) * i * i * wag;
    out.push({ x: p.x - Math.sin(a) * w, y: p.y + Math.cos(a) * w, a });
  }
  return out;
}
function bodyPath(g, pts, girth, grow = 1) {
  const side = (i, k) => [pts[i].x - Math.sin(pts[i].a) * girth(i) * k * grow, pts[i].y + Math.cos(pts[i].a) * girth(i) * k * grow];
  const h = pts[0], n = pts.length, nose = girth(0) * 1.25 * grow;
  g.beginPath();
  g.moveTo(...side(0, 1));
  g.quadraticCurveTo(h.x + Math.cos(h.a) * nose * 1.9, h.y + Math.sin(h.a) * nose * 1.9, ...side(0, -1));
  for (let i = 1; i < n; i++) g.lineTo(...side(i, -1));
  for (let i = n - 1; i > 0; i--) g.lineTo(...side(i, 1));
  g.closePath();
}
function fin(g, p, angle, len, wide) {
  g.save(); g.translate(p.x, p.y); g.rotate(p.a + angle);
  g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(len * .55, -wide, len, -wide * .25);
  g.quadraticCurveTo(len * .8, wide * .75, 0, 0);
  g.fill(); g.restore();
}

// The dark shape a swimmer casts on the pond floor.
function drawShadow(g, pts, girth, alpha) {
  g.save(); g.translate(7, 12); g.globalAlpha = alpha;
  bodyPath(g, pts, girth, 1.05); g.fillStyle = '#04202c'; g.fill();
  g.restore();
}

function drawKoi(g, pts, kind, time, alpha = 1) {
  const girth = i => GIRTH[i], flap = Math.sin(time * 9) * .16, tail = pts[12], h = pts[0];
  g.save(); g.globalAlpha = alpha; g.lineJoin = 'round';
  if (kind.glow) {
    const m = pts[5], halo = g.createRadialGradient(m.x, m.y, 4, m.x, m.y, 46);
    halo.addColorStop(0, kind.glow + 'aa'); halo.addColorStop(1, kind.glow + '00');
    g.fillStyle = halo; disc(g, m.x, m.y, 46); g.fill();
  }
  // Fins and the long tail, a little see-through.
  g.fillStyle = kind.fin; g.globalAlpha = alpha * .85;
  fin(g, pts[3], 2.05 + flap, 27, 11); fin(g, pts[3], -2.05 - flap, 27, -11);
  fin(g, pts[8], 2.4, 14, 6); fin(g, pts[8], -2.4, 14, -6);
  const sway = Math.sin(time * 13 - 8) * .28;
  fin(g, tail, Math.PI + .42 + sway, 31, 10); fin(g, tail, Math.PI - .42 + sway, 31, -10);
  g.globalAlpha = alpha;
  // Body, then the colour patches kept inside its outline.
  bodyPath(g, pts, girth);
  g.fillStyle = kind.base; g.fill();
  g.save(); g.clip();
  if (kind.net) {
    g.strokeStyle = kind.net; g.lineWidth = 1;
    for (let i = 2; i < 12; i++) for (const k of [-.55, 0, .55]) {
      const p = pts[i]; g.beginPath();
      g.arc(p.x - Math.sin(p.a) * GIRTH[i] * k, p.y + Math.cos(p.a) * GIRTH[i] * k, 2.6, p.a - 1.2, p.a + 1.2); g.stroke();
    }
  }
  for (const [i, off, r, color] of kind.spots) {
    const a = pts[Math.floor(i)], b = pts[Math.min(12, Math.floor(i) + 1)], f = i % 1;
    const x = lerp(a.x, b.x, f), y = lerp(a.y, b.y, f);
    g.fillStyle = color; disc(g, x - Math.sin(a.a) * off, y + Math.cos(a.a) * off, r); g.fill();
  }
  if (kind.glitter) {
    g.fillStyle = '#ffffff';
    for (let i = 1; i < 11; i++) for (const k of [-.5, .1, .6]) {
      const p = pts[i], on = Math.sin(time * 5 + i * 2.3 + k * 9);
      if (on > .2) { disc(g, p.x - Math.sin(p.a) * GIRTH[i] * k, p.y + Math.cos(p.a) * GIRTH[i] * k, 1.1 * on); g.fill(); }
    }
  }
  // Soft light along the back.
  g.strokeStyle = kind.shine || 'rgba(255,255,255,.35)'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(pts[1].x, pts[1].y); for (let i = 2; i < 8; i++) g.lineTo(pts[i].x, pts[i].y); g.stroke();
  g.restore();
  bodyPath(g, pts, girth); g.strokeStyle = 'rgba(40,20,10,.28)'; g.lineWidth = 1.1; g.stroke();
  // Whiskers and eyes.
  g.strokeStyle = kind.fin; g.lineWidth = 1.2;
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(h.x + Math.cos(h.a) * 7 - Math.sin(h.a) * 3 * k, h.y + Math.sin(h.a) * 7 + Math.cos(h.a) * 3 * k);
    g.lineTo(h.x + Math.cos(h.a + .5 * k) * 13, h.y + Math.sin(h.a + .5 * k) * 13); g.stroke();
    const ex = h.x + Math.cos(h.a) * 1.5 - Math.sin(h.a) * 5.4 * k, ey = h.y + Math.sin(h.a) * 1.5 + Math.cos(h.a) * 5.4 * k;
    g.fillStyle = '#17110f'; disc(g, ex, ey, 2); g.fill();
    g.fillStyle = '#fff'; disc(g, ex + .6, ey - .6, .7); g.fill();
  }
  g.restore();
}

// skin: the colours. The koi's own dragon is gold; the temple guardian is jade.
const DRAGON_SKIN = { glow: '255,214,90', legs: '#e9982a', flame: '#ff7a2f', body: ['#ffd75a', '#f0a927'], scale: 'rgba(196,112,16,.6)', mane: '#ff8a3a' };
const GUARDIAN_SKIN = { glow: '110,255,190', legs: '#2c9c74', flame: '#b8ffd9', body: ['#74e0a8', '#1f8a66'], scale: 'rgba(8,80,60,.6)', mane: '#e8fff2' };
function drawDragon(g, pts, time, alpha = 1, skin = DRAGON_SKIN) {
  const h = pts[0], n = pts.length;
  g.save(); g.globalAlpha = alpha; g.lineJoin = 'round'; g.lineCap = 'round';
  // Golden glow.
  for (let i = 0; i < n; i += 5) {
    const p = pts[i], halo = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, 44);
    halo.addColorStop(0, `rgba(${skin.glow},.34)`); halo.addColorStop(1, `rgba(${skin.glow},0)`);
    g.fillStyle = halo; disc(g, p.x, p.y, 44); g.fill();
  }
  // Little legs and the flame at the tail.
  g.fillStyle = skin.legs;
  for (const i of [7, 20]) for (const k of [-1, 1]) fin(g, pts[i], (2.2 + Math.sin(time * 10 + i) * .3) * k, 17, 6 * k);
  g.fillStyle = skin.flame;
  const end = pts[n - 1];
  for (const k of [-.5, 0, .5]) fin(g, end, Math.PI + k + Math.sin(time * 12) * .2, 24 - Math.abs(k) * 12, 5);
  // Body with a red crest down the back.
  bodyPath(g, pts, dragonGirth);
  const m = pts[Math.floor(n / 2)], gold = g.createLinearGradient(h.x, h.y, m.x, m.y);
  gold.addColorStop(0, skin.body[0]); gold.addColorStop(1, skin.body[1]);
  g.fillStyle = gold; g.fill();
  g.save(); g.clip();
  g.strokeStyle = skin.scale; g.lineWidth = 1.1;
  for (let i = 3; i < n - 2; i++) for (const k of [-.5, .5]) {
    const p = pts[i]; g.beginPath();
    g.arc(p.x - Math.sin(p.a) * dragonGirth(i) * k, p.y + Math.cos(p.a) * dragonGirth(i) * k, 3.2, p.a - 1.2, p.a + 1.2); g.stroke();
  }
  g.restore();
  bodyPath(g, pts, dragonGirth); g.strokeStyle = 'rgba(120,60,0,.45)'; g.lineWidth = 1.2; g.stroke();
  g.fillStyle = '#e2401c';
  for (let i = 2; i < n - 3; i += 2) {
    const p = pts[i], s = lerp(4.6, 1.8, i / n);
    g.beginPath(); g.moveTo(p.x + Math.cos(p.a) * s, p.y + Math.sin(p.a) * s);
    g.lineTo(p.x - Math.cos(p.a) * s * 1.6 - Math.sin(p.a) * s * .8, p.y - Math.sin(p.a) * s * 1.6 + Math.cos(p.a) * s * .8);
    g.lineTo(p.x - Math.cos(p.a) * s * 1.6 + Math.sin(p.a) * s * .8, p.y - Math.sin(p.a) * s * 1.6 - Math.cos(p.a) * s * .8);
    g.fill();
  }
  // Head: mane, horns, whiskers, eyes.
  g.fillStyle = skin.mane;
  for (const k of [-1, 1]) for (const a of [2.2, 2.6, 3.0]) fin(g, pts[1], a * k, 19, 5 * k);
  g.strokeStyle = '#fff1c2'; g.lineWidth = 2.4;
  for (const k of [-1, 1]) {
    const bx = h.x - Math.sin(h.a) * 5 * k, by = h.y + Math.cos(h.a) * 5 * k;
    g.beginPath(); g.moveTo(bx, by);
    g.quadraticCurveTo(bx - Math.cos(h.a - .5 * k) * 10, by - Math.sin(h.a - .5 * k) * 10, bx - Math.cos(h.a - .9 * k) * 19, by - Math.sin(h.a - .9 * k) * 19); g.stroke();
  }
  g.strokeStyle = '#ffe9a0'; g.lineWidth = 1.5;
  for (const k of [-1, 1]) {
    const wx = h.x + Math.cos(h.a) * 12 - Math.sin(h.a) * 4 * k, wy = h.y + Math.sin(h.a) * 12 + Math.cos(h.a) * 4 * k, curl = Math.sin(time * 7 + k) * .3;
    g.beginPath(); g.moveTo(wx, wy);
    g.quadraticCurveTo(wx + Math.cos(h.a + .9 * k) * 14, wy + Math.sin(h.a + .9 * k) * 14, wx + Math.cos(h.a + (2.2 + curl) * k) * 24, wy + Math.sin(h.a + (2.2 + curl) * k) * 24); g.stroke();
    const ex = h.x + Math.cos(h.a) * 4 - Math.sin(h.a) * 5.6 * k, ey = h.y + Math.sin(h.a) * 4 + Math.cos(h.a) * 5.6 * k;
    g.fillStyle = '#fff'; disc(g, ex, ey, 2.7); g.fill();
    g.fillStyle = '#b3160c'; disc(g, ex, ey, 1.5); g.fill();
  }
  g.restore();
}

// ---------- Flowers ----------
const LOTUS = { pink: ['#f27aa8', '#ffa9c8', '#ffdbe8'], white: ['#e9eef5', '#ffffff', '#fff6d6'], gold: ['#ffb62e', '#ffd75a', '#fff1b8'], red: ['#d8452a', '#f27a4f', '#ffd2b0'] };
function drawLotus(g, x, y, r, color = 'pink', turn = 0) {
  g.save(); g.translate(x, y); g.rotate(turn);
  const tones = LOTUS[color];
  [[8, 1], [7, .74], [5, .48]].forEach(([n, len], layer) => {
    g.fillStyle = tones[layer];
    for (let i = 0; i < n; i++) {
      g.save(); g.rotate(i / n * TAU + layer * .4);
      g.beginPath(); g.moveTo(0, 0);
      g.quadraticCurveTo(r * len * .55, -r * .36, r * len, 0); g.quadraticCurveTo(r * len * .55, r * .36, 0, 0);
      g.fill(); g.restore();
    }
  });
  g.fillStyle = '#ffd34d'; disc(g, 0, 0, r * .2); g.fill();
  g.restore();
}

// ---------- Pads ----------
// Leaf colours for each season: rim, middle, highlight, veins.
const LEAF = [
  ['#2f8f45', '#57b84f', '#86d667', 'rgba(28,104,52,.55)'],
  ['#1f7d3f', '#3fa548', '#6fc95a', 'rgba(18,84,44,.55)'],
  ['#1f7a5a', '#35a377', '#62c796', 'rgba(14,80,62,.55)'],
  ['#8a7a22', '#c2a531', '#e3c956', 'rgba(110,84,20,.55)'],
  ['#3b7f6a', '#5ea78e', '#8fcab3', 'rgba(30,84,70,.5)'],
  ['#3c9a52', '#68c160', '#a0e07c', 'rgba(34,110,56,.55)'],   // Sakura garden
  ['#1b5f5c', '#2c8a80', '#58b5a6', 'rgba(10,62,66,.6)'],     // Moonlight lake
  ['#1c7a50', '#2ea566', '#66cf8c', 'rgba(170,130,30,.65)'],  // Dragon temple
];
function drawPadShadow(g, p) {
  if (p.sink >= 1) return;
  if (p.kind === 'whirl') {                                 // a whirlpool has no shadow: it has a dark middle
    const hole = g.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r * .8);
    hole.addColorStop(0, `rgba(2,22,34,${.75 * (1 - p.sink)})`); hole.addColorStop(1, 'rgba(2,22,34,0)');
    g.fillStyle = hole; disc(g, p.x, p.y, p.r * .8); g.fill();
    return;
  }
  g.globalAlpha = (1 - p.sink) * .3; g.fillStyle = '#04202c';
  disc(g, p.x + 10, p.y + 17, (p.r - 20) * (1 - p.sink * .35)); g.fill();
  g.globalAlpha = 1;
}
function leafPath(g, r) { g.beginPath(); g.moveTo(r * .12, 0); g.arc(0, 0, r, .2, TAU - .2); g.closePath(); }

function drawPad(g, p, time, still) {
  const out = p.sink, r = (p.r - 22) * (1 - out * .35) * (1 + .09 * p.bob);
  if (out >= 1) return;
  g.save(); g.translate(p.x, p.y); g.globalAlpha = 1 - out;
  if (p.kind === 'whirl') {                                 // foam arms turning around the middle
    g.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 14; i++) {
        const f = i / 14, rr = p.r * (1 - f * .88), a = (still ? 0 : time * 2.6) + arm * TAU / 3 + f * 4.4;
        g.strokeStyle = `rgba(235,250,255,${.75 * (1 - f) + .1})`; g.lineWidth = 4.5 * (1 - f) + 1;
        g.beginPath(); g.arc(0, 0, rr, a, a + .34); g.stroke();
      }
    }
    g.restore();
    return;
  }
  g.rotate(p.turn + (still ? 0 : Math.sin(time * .7 + p.id) * .07));
  if (p.kind === 'ice') {
    g.beginPath();
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, rr = r * (.86 + .2 * Math.sin(p.id * 3.3 + i * 2.1)); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fillStyle = '#d9effa'; g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.stroke();
    g.strokeStyle = 'rgba(120,170,205,.7)'; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(-r * .5, -r * .2); g.lineTo(0, r * .1); g.lineTo(r * .45, -r * .25); g.moveTo(0, r * .1); g.lineTo(-r * .1, r * .6); g.stroke();
  } else if (p.kind === 'turtle') {
    const paddle = still ? 0 : Math.sin(time * 5 + p.id) * .35;
    g.rotate(-p.turn + p.heading + Math.PI / 2);
    g.fillStyle = '#7fae4e';
    for (const [x, y, a] of [[-.72, -.5, -.7 + paddle], [.72, -.5, .7 - paddle], [-.7, .55, -2.2 - paddle], [.7, .55, 2.2 + paddle]]) {
      g.save(); g.translate(x * r, y * r); g.rotate(a); g.beginPath(); g.ellipse(0, -r * .2, r * .17, r * .34, 0, 0, TAU); g.fill(); g.restore();
    }
    g.beginPath(); g.ellipse(0, -r * .98, r * .24, r * .3, 0, 0, TAU); g.fill();
    g.fillStyle = '#1b1b16'; disc(g, -r * .11, -r * 1.08, 2.2); g.fill(); disc(g, r * .11, -r * 1.08, 2.2); g.fill();
    g.beginPath(); g.ellipse(0, 0, r * .8, r * .9, 0, 0, TAU); g.fillStyle = '#3d6b33'; g.fill();
    g.beginPath(); g.ellipse(0, 0, r * .68, r * .78, 0, 0, TAU); g.fillStyle = '#5a8f3e'; g.fill();
    g.strokeStyle = 'rgba(32,64,24,.7)'; g.lineWidth = 2;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52; g.lineTo(Math.cos(a) * r * .34, Math.sin(a) * r * .38); }
    g.closePath(); g.stroke();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52; g.beginPath(); g.moveTo(Math.cos(a) * r * .34, Math.sin(a) * r * .38); g.lineTo(Math.cos(a) * r * .68, Math.sin(a) * r * .78); g.stroke(); }
  } else {
    const c = p.kind === 'gold' ? ['#b98a16', '#e7bb35', '#ffe27a', 'rgba(140,96,10,.5)'] : LEAF[p.season];
    if (p.kind === 'gold') {
      const halo = g.createRadialGradient(0, 0, r * .6, 0, 0, r * 1.7);
      halo.addColorStop(0, 'rgba(255,220,110,.5)'); halo.addColorStop(1, 'rgba(255,220,110,0)');
      g.fillStyle = halo; disc(g, 0, 0, r * 1.7); g.fill();
    }
    leafPath(g, r); g.fillStyle = c[0]; g.fill();
    g.save(); g.clip();
    g.fillStyle = c[1]; disc(g, -r * .1, -r * .1, r * .87); g.fill();
    g.fillStyle = c[2]; disc(g, -r * .25, -r * .28, r * .5); g.fill();
    g.strokeStyle = c[3]; g.lineWidth = 1.8;
    for (let i = 1; i < 10; i++) { const a = .2 + i * (TAU - .4) / 10; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
    if (p.season === 3 && p.kind !== 'gold') { g.fillStyle = 'rgba(128,74,20,.45)'; for (const [x, y, s] of [[.4, .3, .16], [-.5, .1, .1], [.1, -.55, .12]]) { disc(g, x * r, y * r, s * r); g.fill(); } }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
    g.beginPath(); g.arc(0, 0, r - 2.5, 3.4, 4.6); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)';
    disc(g, r * .42, -r * .38, 2.6); g.fill(); disc(g, r * .2, r * .5, 1.8); g.fill();
    if (p.kind === 'gold') drawLotus(g, 0, 0, r * .62, 'gold', time * .3);
    else if (p.flower) drawLotus(g, -r * .3, r * .1, r * .42, p.flower);
  }
  g.restore();
}

function drawFrog(g, x, y, s, facing) {
  g.save(); g.translate(x, y); g.rotate(facing); g.scale(s, s);
  g.fillStyle = '#5fae2e';
  for (const k of [-1, 1]) { g.beginPath(); g.ellipse(7 * k, 5, 5.5, 3.2, .5 * k, 0, TAU); g.fill(); g.beginPath(); g.ellipse(5.5 * k, -6, 2.6, 4, -.4 * k, 0, TAU); g.fill(); }
  g.fillStyle = '#8fd43f'; g.strokeStyle = '#1f5a22'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(0, 0, 6.5, 8.5, 0, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#c4ec6a'; g.beginPath(); g.ellipse(0, -1, 3.5, 5, 0, 0, TAU); g.fill();
  for (const k of [-1, 1]) { g.fillStyle = '#eaf7d0'; disc(g, 3.6 * k, -6.4, 2.5); g.fill(); g.fillStyle = '#16210f'; disc(g, 3.9 * k, -6.9, 1.3); g.fill(); }
  g.restore();
}

// ---------- Things that drift on the water or fly over it ----------
function drawFloater(g, f, time) {
  g.save(); g.translate(f.x, f.y); g.rotate(f.turn);
  if (f.kind === 'petal') {
    g.fillStyle = f.tone ? '#ffc2d8' : '#ffe3ee';
    g.beginPath(); g.moveTo(-f.size, 0); g.quadraticCurveTo(0, -f.size * .75, f.size, 0); g.quadraticCurveTo(0, f.size * .75, -f.size, 0); g.fill();
  } else if (f.kind === 'leaf') {
    g.fillStyle = ['#e0662c', '#f0a030', '#c9462a'][f.tone];
    g.beginPath();
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, rr = f.size * (i % 2 ? .5 : 1.05); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(110,40,10,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-f.size, 0); g.lineTo(f.size, 0); g.stroke();
  } else if (f.kind === 'snow') {
    g.fillStyle = 'rgba(255,255,255,.9)'; disc(g, 0, 0, f.size * .45); g.fill();
  } else if (f.kind === 'firefly') {
    const glow = .55 + .45 * Math.sin(time * 3 + f.seed * 9), halo = g.createRadialGradient(0, 0, 0, 0, 0, f.size * 2.4);
    halo.addColorStop(0, `rgba(255,244,150,${.9 * glow})`); halo.addColorStop(1, 'rgba(255,244,150,0)');
    g.fillStyle = halo; disc(g, 0, 0, f.size * 2.4); g.fill();
  } else if (f.kind === 'lantern') {
    g.rotate(-f.turn);
    const flick = .8 + .2 * Math.sin(time * 5 + f.seed * 7), halo = g.createRadialGradient(0, 0, 2, 0, 0, 34);
    halo.addColorStop(0, `rgba(255,190,90,${.55 * flick})`); halo.addColorStop(1, 'rgba(255,190,90,0)');
    g.fillStyle = halo; disc(g, 0, 0, 34); g.fill();
    g.fillStyle = '#6a3b1c'; g.fillRect(-9, -9, 18, 18);
    g.fillStyle = '#ffd98a'; g.fillRect(-7, -7, 14, 14);
    g.fillStyle = '#fff6d8'; disc(g, 0, 0, 3.5 * flick); g.fill();
  } else if (f.kind === 'dragonfly') {
    const beat = Math.sin(time * 60 + f.seed) * .25;
    g.fillStyle = 'rgba(220,245,255,.55)';
    for (const k of [-1, 1]) for (const a of [.35, -.3]) { g.save(); g.rotate((Math.PI / 2 + a + beat) * k); g.beginPath(); g.ellipse(9, 0, 9, 2.4, 0, 0, TAU); g.fill(); g.restore(); }
    g.strokeStyle = f.tone ? '#2aa3d8' : '#e2453a'; g.lineWidth = 2.4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(5, 0); g.lineTo(-13, 0); g.stroke();
    g.fillStyle = '#143042'; disc(g, 6, 0, 2.3); g.fill();
  }
  g.restore();
}

// ---------- Power-ups, rocks, the gate, medals ----------
// A glossy ball with a sign on it: bubble (a second chance), magnet (pulls lotus), slow (calms the water).
const ORB = { bubble: ['#bff3ff', '#3fb4dc'], magnet: ['#ffc0d4', '#e2457c'], slow: ['#d9c8ff', '#7a55d6'] };
function drawOrb(g, kind, x, y, r, time) {
  g.save(); g.translate(x, y);
  const [lightTone, tone] = ORB[kind], ball = g.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r);
  ball.addColorStop(0, '#ffffff'); ball.addColorStop(.35, lightTone); ball.addColorStop(1, tone);
  g.fillStyle = ball; disc(g, 0, 0, r); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = r * .1; disc(g, 0, 0, r); g.stroke();
  g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = r * .2; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'bubble') {
    g.lineWidth = r * .14; disc(g, 0, 0, r * .5); g.stroke();
    g.beginPath(); g.arc(0, 0, r * .3, 3.5, 4.6); g.stroke();
  } else if (kind === 'magnet') {
    g.lineWidth = r * .3; g.lineCap = 'butt';
    g.beginPath(); g.arc(0, r * .05, r * .34, 0, Math.PI); g.moveTo(-r * .34, r * .05); g.lineTo(-r * .34, -r * .42); g.moveTo(r * .34, r * .05); g.lineTo(r * .34, -r * .42); g.stroke();
    g.strokeStyle = tone; g.lineWidth = r * .1;
    g.beginPath(); g.moveTo(-r * .5, -r * .26); g.lineTo(-r * .18, -r * .26); g.moveTo(r * .18, -r * .26); g.lineTo(r * .5, -r * .26); g.stroke();
  } else {                                                  // an hourglass
    g.beginPath(); g.moveTo(-r * .36, -r * .46); g.lineTo(r * .36, -r * .46); g.lineTo(-r * .36, r * .46); g.lineTo(r * .36, r * .46); g.closePath(); g.fill();
  }
  g.restore();
}
function drawBubble(g, x, y, r, time) {
  g.strokeStyle = 'rgba(210,246,255,.9)'; g.lineWidth = 2.2; disc(g, x, y, r + Math.sin(time * 4) * 1.5); g.stroke();
  g.fillStyle = 'rgba(190,240,255,.16)'; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.arc(x, y, r * .72, 3.6, 4.5); g.stroke();
}
function drawRock(g, k, time) {
  g.save(); g.translate(k.x, k.y);
  const shape = s => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rr = k.r * s * (.9 + .2 * Math.sin(k.seed * 20 + i * 2.4)); g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); };
  g.strokeStyle = 'rgba(245,253,255,.75)'; g.lineWidth = 3; g.lineCap = 'round';   // water breaking around it
  for (let i = 0; i < 3; i++) { const a = k.seed * 9 + i * 2.1 + Math.sin(time * 1.3 + i) * .25; g.beginPath(); g.arc(0, 0, k.r * 1.28 + Math.sin(time * 2 + i * 2) * 1.5, a, a + .9); g.stroke(); }
  if (k.ice) {                                            // an ice floe
    g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#7fb4d8';
    shape(1); g.stroke(); g.fillStyle = '#cfeaf8'; g.fill();
    g.save(); g.translate(-k.r * .1, -k.r * .14); shape(.7); g.fillStyle = '#f4fbff'; g.fill(); g.restore();
    g.restore(); return;
  }
  g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#2c3339';
  shape(1); g.stroke(); g.fillStyle = '#4d565e'; g.fill();
  g.save(); g.translate(-k.r * .1, -k.r * .14); shape(.74); g.fillStyle = '#7d8891'; g.fill();
  g.translate(-k.r * .1, -k.r * .12); shape(.4); g.fillStyle = '#a3adb5'; g.fill(); g.restore();
  g.fillStyle = '#6f9a45';
  disc(g, k.r * .34, k.r * .3, k.r * .3); g.fill(); disc(g, -k.r * .4, k.r * .42, k.r * .2); g.fill();
  g.restore();
}
function drawRockShadow(g, k) { g.fillStyle = 'rgba(4,32,44,.34)'; disc(g, k.x + 8, k.y + 13, k.r * 1.15); g.fill(); }

// A floating log, lying across the path.
function drawLog(g, l) {
  g.save(); g.translate(l.x, l.y); g.lineCap = 'round';
  g.strokeStyle = 'rgba(245,253,255,.6)'; g.lineWidth = 2.5;
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(-l.half + 6, k * (l.r + 5)); g.lineTo(l.half - 6, k * (l.r + 5)); g.stroke(); }
  g.strokeStyle = '#3d2412'; g.lineWidth = l.r * 2 + 3; g.beginPath(); g.moveTo(-l.half + l.r, 0); g.lineTo(l.half - l.r, 0); g.stroke();
  g.strokeStyle = '#8a5a2e'; g.lineWidth = l.r * 2 - 1; g.beginPath(); g.moveTo(-l.half + l.r, 0); g.lineTo(l.half - l.r, 0); g.stroke();
  g.strokeStyle = '#a9743f'; g.lineWidth = l.r * .7; g.beginPath(); g.moveTo(-l.half + l.r + 4, -l.r * .35); g.lineTo(l.half - l.r - 8, -l.r * .35); g.stroke();
  g.strokeStyle = 'rgba(61,36,18,.5)'; g.lineWidth = 1.5;
  for (let x = -l.half + 22; x < l.half - 14; x += 19) { g.beginPath(); g.moveTo(x, l.r * .1); g.lineTo(x + 9, l.r * .1); g.stroke(); }
  g.fillStyle = '#d9a86a'; g.strokeStyle = '#3d2412'; g.lineWidth = 2;
  g.beginPath(); g.ellipse(l.half - l.r, 0, l.r * .5, l.r, 0, 0, TAU); g.fill(); g.stroke();
  g.restore();
}
function drawLogShadow(g, l) {
  g.strokeStyle = 'rgba(4,32,44,.32)'; g.lineWidth = l.r * 2 + 4; g.lineCap = 'round';
  g.beginPath(); g.moveTo(l.x - l.half + l.r + 8, l.y + 13); g.lineTo(l.x + l.half - l.r + 8, l.y + 13); g.stroke();
}
// A dragon pearl: what calms the temple guardian.
function drawPearl(g, x, y, r, time) {
  const halo = g.createRadialGradient(x, y, 2, x, y, r * 2.4), beat = .7 + .3 * Math.sin(time * 4);
  halo.addColorStop(0, `rgba(160,255,215,${.6 * beat})`); halo.addColorStop(1, 'rgba(160,255,215,0)');
  g.fillStyle = halo; disc(g, x, y, r * 2.4); g.fill();
  const ball = g.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
  ball.addColorStop(0, '#ffffff'); ball.addColorStop(.5, '#c9ffe9'); ball.addColorStop(1, '#3fbf90');
  g.fillStyle = ball; disc(g, x, y, r); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; disc(g, x, y, r); g.stroke();
}

// The Dragon Gate: two red posts in the pond with a rope of paper lanterns strung between them.
function drawGate(g, y, wide, time) {
  g.save(); g.translate(0, y);
  const sag = x => 16 * (1 - (x / wide) ** 2);
  g.strokeStyle = '#3a2a1c'; g.lineWidth = 3; g.beginPath();
  for (let x = -wide; x <= wide; x += wide / 12) g.lineTo(x, sag(x));
  g.stroke();
  for (let i = -3; i <= 3; i++) {
    const x = i * wide / 4, ly = sag(x) + 9 + Math.sin(time * 2 + i * 1.3) * 1.5, big = i === 0 ? 1.35 : 1;
    const glow = g.createRadialGradient(x, ly, 2, x, ly, 26 * big);
    glow.addColorStop(0, 'rgba(255,211,77,.5)'); glow.addColorStop(1, 'rgba(255,211,77,0)');
    g.fillStyle = glow; disc(g, x, ly, 26 * big); g.fill();
    g.fillStyle = i === 0 ? '#ffd34d' : '#e8432c'; g.beginPath(); g.ellipse(x, ly, 9 * big, 11 * big, 0, 0, TAU); g.fill();
    g.fillStyle = i === 0 ? '#fff3c4' : '#ff8a5c'; g.beginPath(); g.ellipse(x - 2 * big, ly - 2 * big, 4 * big, 6 * big, 0, 0, TAU); g.fill();
    g.fillStyle = '#3a2a1c'; g.fillRect(x - 5 * big, ly - 12.5 * big, 10 * big, 3); g.fillRect(x - 5 * big, ly + 9.5 * big, 10 * big, 3);
  }
  for (const x of [-wide, wide]) {
    g.fillStyle = '#7d1710'; disc(g, x, 5, 17); g.fill();
    g.fillStyle = '#d63a22'; disc(g, x, 0, 15); g.fill();
    g.fillStyle = '#2b2422'; disc(g, x, 0, 9); g.fill();
    g.fillStyle = '#ffd34d'; disc(g, x, 0, 4.5); g.fill();
  }
  g.restore();
}
function drawGateShadow(g, y, wide) {
  g.fillStyle = 'rgba(4,32,44,.3)';
  for (const x of [-wide, wide]) { disc(g, x + 9, y + 15, 18); g.fill(); }
  for (let i = -3; i <= 3; i++) { const x = i * wide / 4; disc(g, x + 8, y + 16 * (1 - (x / wide) ** 2) + 22, i ? 9 : 12); g.fill(); }
}

// One five-pointed star.
function starPath(g, x, y, r, turn = 0) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .46 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
}
// The stars earned in a level: three in a gentle arc, the earned ones gold.
function drawStars(g, earned, size) {
  const c = size / 2;
  g.lineJoin = 'round';
  [[-.58, .1, .26, -.2], [0, -.08, .33, 0], [.58, .1, .26, .2]].forEach(([x, y, r, turn], i) => {
    starPath(g, c + x * c, c + y * c, r * c, turn);
    g.lineWidth = size * .05; g.strokeStyle = i < earned ? '#b9720f' : 'rgba(6,47,60,.9)'; g.stroke();
    g.fillStyle = i < earned ? '#ffd34d' : 'rgba(11,74,92,.9)'; g.fill();
    if (i < earned) { starPath(g, c + x * c - r * c * .1, c + y * c - r * c * .12, r * c * .5, turn); g.fillStyle = '#fff0b0'; g.fill(); }
  });
}

function drawMedal(g, m, size) {
  const c = size / 2;
  g.save(); g.translate(c, c);
  for (const [k, tone] of [[-1, '#e2453a'], [1, '#2a8ad8']]) {
    g.fillStyle = tone; g.beginPath(); g.moveTo(0, -c * .1); g.lineTo(k * c * .62, -c * .96); g.lineTo(k * c * .22, -c * .96); g.lineTo(-k * c * .16, -c * .2); g.fill();
  }
  g.fillStyle = m.rim; disc(g, 0, c * .26, c * .66); g.fill();
  g.fillStyle = m.face; disc(g, 0, c * .26, c * .54); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(0, c * .26, c * .54, 3.3, 5.2); g.arc(0, c * .34, c * .5, 5.2, 3.3, true); g.fill();
  drawLotus(g, 0, c * .28, c * .4, m.lotus, -Math.PI / 2);
  g.restore();
}
