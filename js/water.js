'use strict';
/* The pond itself: a pebbled floor seen through moving water, drawn on the graphics chip (WebGL).
   Anything swimming under the surface is painted on a hidden canvas first and handed to the water,
   so the fish bend and shimmer with the ripples. If WebGL is missing, a simple painted pond is used. */

const Water = (() => {
  const VERT = 'attribute vec2 p; varying vec2 uv; void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';
  const FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D uUnder;      // fish, shadows and bubbles
uniform vec2 uRes;             // size of the picture in pixels
uniform float uS, uT;          // pixels per pond unit, time in seconds
uniform vec3 uOff;             // how far the pond has scrolled, for pebbles, light and rain
uniform vec3 uShallow, uDeep;  // water colours
uniform vec3 uSky;             // colour the surface reflects
uniform float uSun, uRain;     // strength of sunlight and of rain
uniform vec4 uRip[10];         // ripples: x, y, age in seconds, strength

float h1(vec2 c){ c = mod(c, 64.); return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
vec2  h2(vec2 c){ c = mod(c, 64.); return fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453); }
float soft(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
// Distance to the nearest and second nearest of a field of scattered points.
vec3 cells(vec2 p, float move){
  vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), o = h2(i + g);
    o = .5 + .38 * sin(move + 6.2831 * o);
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = h1(i + g + 7.); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}

void main(){
  vec2 w = vec2(uv.x - .5, .5 - uv.y) * uRes / uS;         // position in pond units, from the middle of the screen

  // Slope of the water surface: a slow swell, the ripples, and raindrops.
  vec2 q = w / 95. + vec2(0., uOff.y);
  vec2 n = (vec2(soft(q + vec2(uT * .13, 0.)), soft(q.yx + vec2(5.2, uT * .11))) - .5) * 1.5;
  for (int i = 0; i < 10; i++) {
    vec4 r = uRip[i];
    vec2 d = w - r.xy; float dist = length(d) + .001, x = dist - r.z * 90. - 8.;
    n += d / dist * cos(x * .28) * exp(-x * x / 500.) * r.w * exp(-r.z * 1.7);
  }
  if (uRain > 0.) {
    vec2 rp = w / 62. + vec2(0., uOff.z), c = floor(rp);
    float ph = fract(uT * .9 + h1(c) * 7.);
    vec2 d = (fract(rp) - .5 - (h2(c) - .5) * .5) * 62.; float dist = length(d) + .001, x = dist - ph * 22.;
    n += d / dist * cos(x * .7) * exp(-x * x / 30.) * (1. - ph) * uRain * 1.6;
  }

  // The floor, seen bent through the surface.
  vec2 fl = w + n * 7.;
  vec2 P = fl / 52. + vec2(0., uOff.x);
  vec3 st = cells(P, 0.);
  float whole = step(.42, st.z) * smoothstep(.02, .14, st.y - st.x);   // only some spots hold a stone, and none is cut by its neighbour
  float stone = smoothstep(.36, .27, st.x) * whole, grain = soft(P * 5.);
  vec3 sand = vec3(.82, .73, .54) * (.84 + .16 * grain + .07 * sin(P.y * 9. + soft(P * 2.) * 7.));
  vec3 rock = mix(vec3(.58, .54, .50), vec3(.97, .92, .82), fract(st.z * 7.3)) * (1.16 - st.x * 1.5) * (.94 + .1 * grain);
  vec3 col = mix(sand * (1. - .2 * smoothstep(.48, .34, st.x) * whole), rock, stone);

  // Sunlight focused by the waves into moving lines.
  vec3 c1 = cells(fl / 66. + vec2(0., uOff.y * 1.5) + n * .25, uT * .8);
  vec3 c2 = cells(fl / 33. + vec2(3.1, uOff.y * 2.75) - n * .2, uT * 1.1 + 2.);
  float light = pow(1. - smoothstep(0., .2, c1.y - c1.x), 2.) * .6 + pow(1. - smoothstep(0., .18, c2.y - c2.x), 2.) * .28;

  // Deeper patches are darker. Then lay the swimmers on the floor picture.
  float depth = .45 + .5 * soft(P * .25 + 9.);
  col = mix(col * uShallow * 1.75, uDeep, depth * .62);
  vec4 under = texture2D(uUnder, uv + n * 7. * uS / uRes * vec2(1., -1.));
  col = col * (1. - under.a) + under.rgb * mix(vec3(1.), uShallow * 1.5, .22);
  col *= 1. + light * uSun;

  // The surface: a little reflected sky on the slopes, and sparkles.
  vec3 N = normalize(vec3(-n * .5, 1.));
  col = mix(col, uSky, clamp(dot(n, vec2(.25, -.5)) * .16 + length(n) * .04, 0., .3));
  col += pow(max(dot(N, normalize(vec3(-.28, .42, .86))), 0.), 140.) * uSun * vec3(1., .97, .9) * 1.3;

  col *= 1. - .55 * dot(uv - .5, uv - .5);
  gl_FragColor = vec4(col, 1.);
}`;

  let cv = null, gl = null, prog = null, loc = {}, tex = null, alive = false;
  const rip = new Float32Array(40);

  function build() {
    gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    const hi = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    const make = (type, text) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, text); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = make(gl.VERTEX_SHADER, VERT), fs = make(gl.FRAGMENT_SHADER, hi && hi.precision > 0 ? FRAG : FRAG.replace('highp', 'mediump'));
    if (!vs || !fs) return false;
    prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // one big triangle
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p'); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    for (const u of ['uUnder', 'uRes', 'uS', 'uT', 'uOff', 'uShallow', 'uDeep', 'uSky', 'uSun', 'uRain', 'uRip']) loc[u] = gl.getUniformLocation(prog, u);
    tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    return true;
  }

  const wrap = (v, size) => ((v / size) % 256 + 256) % 256;

  return {
    get alive() { return alive; },
    init(canvas) {
      cv = canvas;
      try { alive = build(); } catch { alive = false; }
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); alive = false; });
      cv.addEventListener('webglcontextrestored', () => { try { alive = build(); } catch { alive = false; } });
      return alive;
    },
    // under: canvas with the swimmers. s: pixels per pond unit. midY: pond position at the middle of the screen.
    draw(under, s, midY, time, look, ripples) {
      if (!alive) return;
      if (cv.width !== under.width || cv.height !== under.height) { cv.width = under.width; cv.height = under.height; }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, under);
      rip.fill(0);
      ripples.slice(-10).forEach((r, i) => rip.set([r.x, r.y - midY, r.t, r.power], i * 4));
      gl.uniform1i(loc.uUnder, 0);
      gl.uniform2f(loc.uRes, cv.width, cv.height);
      gl.uniform1f(loc.uS, s);
      gl.uniform1f(loc.uT, time % 3600);
      gl.uniform3f(loc.uOff, wrap(midY * .82, 52), wrap(midY, 95), wrap(midY, 62));
      gl.uniform3fv(loc.uShallow, look.shallow);
      gl.uniform3fv(loc.uDeep, look.deep);
      gl.uniform3fv(loc.uSky, look.sky);
      gl.uniform1f(loc.uSun, look.sun);
      gl.uniform1f(loc.uRain, look.rain);
      gl.uniform4fv(loc.uRip, rip);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
})();
