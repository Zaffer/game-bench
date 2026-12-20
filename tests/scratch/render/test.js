// ../../../src/core/game.ts
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => Math.floor(a + (b - a + 1) * next()),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p
  };
}
function makeBus() {
  const m = new Map;
  return {
    on(type, fn) {
      let l = m.get(type);
      if (!l)
        m.set(type, l = []);
      l.push(fn);
      return () => {
        const i = l.indexOf(fn);
        if (i >= 0)
          l.splice(i, 1);
      };
    },
    emit(type, payload) {
      const l = m.get(type);
      if (!l)
        return;
      for (let i = 0;i < l.length; i++) {
        try {
          l[i](payload);
        } catch (e) {
          console.error("[gloamwick] event handler error", type, e);
        }
      }
    }
  };
}
var DEFAULT_SETTINGS = {
  volMaster: 0.8,
  volMusic: 0.6,
  volSfx: 0.9,
  difficulty: "steady",
  damageNumbers: false,
  shake: 1,
  aimAssist: true,
  rumble: true,
  showFps: false,
  lowLatency: true,
  touchScale: 1,
  hints: true
};
var G = {
  time: { now: 0, frame: 0, step: 0, paused: false, realNow: 0 },
  area: null,
  areas: {},
  tiles: [],
  players: [],
  env: { tod: 0.5, ambient: 16777215, gloam: 0, fogColor: 9406136, weather: "clear", wind: 1 },
  flags: {},
  setFlag(key, value) {
    if (G.flags[key] === value)
      return;
    G.flags[key] = value;
    G.events.emit("flag", { key, value });
  },
  events: makeBus(),
  rng: makeRng(442531),
  settings: { ...DEFAULT_SETTINGS },
  atlas: null,
  input: null,
  renderer: null,
  fx: null,
  view: null,
  audio: null,
  ui: null,
  sim: null,
  save: null,
  dev: typeof __DEV__ !== "undefined" ? __DEV__ : false
};

// ../../../src/core/types.ts
var HALF_W = 16;
var HALF_H = 8;
var Z_PX = 20;
var SIM_DT = 1 / 120;
function dir8(angle) {
  return (Math.round(angle / (Math.PI / 4)) % 8 + 8) % 8;
}
var Btn = {
  Attack: 1 << 0,
  Heavy: 1 << 1,
  Dodge: 1 << 2,
  Block: 1 << 3,
  Art1: 1 << 4,
  Art2: 1 << 5,
  Art3: 1 << 6,
  Interact: 1 << 7,
  Flask: 1 << 8,
  Item: 1 << 9,
  ItemNext: 1 << 10,
  Lantern: 1 << 11,
  PetCmd: 1 << 12,
  Journal: 1 << 13,
  Pause: 1 << 14
};
var SOLID_MOVE = 1;
var SOLID_SIGHT = 2;
var SOLID_SHOT = 4;
var T_WATER = 8;
var T_DEEP = 16;
var T_FLAMMABLE = 32;

// ../../../src/content/tiles.ts
var TILES = [
  { id: 0, name: "void", variants: 1, priority: 0, flags: SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT, speed: 1, step: "step_stone" },
  { id: 1, name: "grass", variants: 4, priority: 50, flags: T_FLAMMABLE, speed: 1, step: "step_grass" },
  { id: 2, name: "meadow", variants: 4, priority: 52, flags: T_FLAMMABLE, speed: 1, step: "step_grass" },
  { id: 3, name: "dirt", variants: 4, priority: 30, flags: 0, speed: 1, step: "step_dirt" },
  { id: 4, name: "path", variants: 4, priority: 28, flags: 0, speed: 1.08, step: "step_dirt" },
  { id: 5, name: "cobble", variants: 4, priority: 26, flags: 0, speed: 1.08, step: "step_stone" },
  { id: 6, name: "mud", variants: 4, priority: 34, flags: 0, speed: 0.8, step: "step_mud" },
  { id: 7, name: "marsh", variants: 4, priority: 48, flags: 0, speed: 0.92, step: "step_mud" },
  { id: 8, name: "shallows", variants: 4, priority: 12, flags: T_WATER, speed: 0.72, step: "step_water", animated: true },
  { id: 9, name: "water", variants: 4, priority: 10, flags: T_WATER | T_DEEP | SOLID_MOVE, speed: 0.5, step: "step_water", animated: true },
  { id: 10, name: "sand", variants: 4, priority: 20, flags: 0, speed: 0.95, step: "step_dirt" },
  { id: 11, name: "moor", variants: 4, priority: 54, flags: T_FLAMMABLE, speed: 1, step: "step_grass" },
  { id: 12, name: "litter", variants: 4, priority: 56, flags: T_FLAMMABLE, speed: 1, step: "step_grass" },
  { id: 13, name: "rock", variants: 4, priority: 40, flags: 0, speed: 1, step: "step_stone" },
  { id: 14, name: "planks", variants: 4, priority: 60, flags: T_FLAMMABLE, speed: 1.05, step: "step_wood" },
  { id: 15, name: "flagstone", variants: 4, priority: 58, flags: 0, speed: 1.05, step: "step_stone" },
  { id: 16, name: "cinder", variants: 4, priority: 36, flags: 0, speed: 1, step: "step_dirt" },
  { id: 17, name: "tilled", variants: 4, priority: 32, flags: 0, speed: 0.95, step: "step_dirt" },
  { id: 18, name: "gloamrot", variants: 4, priority: 62, flags: 0, speed: 0.9, step: "step_mud" },
  { id: 19, name: "cave", variants: 4, priority: 38, flags: 0, speed: 1, step: "step_stone" }
];
var TILE_ID = Object.fromEntries(TILES.map((t) => [t.name, t.id]));

// ../../../src/render/shaders.ts
var BAYER = `
float bayer(ivec2 p){
  const int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[(p.y & 3) * 4 + (p.x & 3)]) + 0.5) / 16.0;
}`;
var SPRITE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 a_ps;      // xy = anchor position (px), zw = frame size (px)
layout(location=2) in vec4 a_uv;      // xy = atlas origin (px), zw = anchor inside frame (px)
layout(location=3) in vec4 a_xf;      // scale, rot, sway, flash   (crescent: 1, angle, arc, progress)
layout(location=4) in vec4 a_tint;
layout(location=5) in vec4 a_outline; // rgb + enabled
layout(location=6) in vec4 a_accent;  // rgb + enabled
layout(location=7) in vec4 a_flags;   // mode (0 tex, 1 solid, 2 crescent, 3 tex silhouette), flipX, emissive, -
uniform vec2 u_cam;
uniform vec2 u_view;
uniform float u_time;
uniform float u_wind;
out vec2 v_local;
flat out vec4 v_rect;
flat out vec4 v_tint;
flat out vec4 v_outline;
flat out vec4 v_accent;
flat out vec4 v_misc;
flat out vec4 v_par;
void main(){
  float mode = a_flags.x;
  bool proc = mode > 1.5 && mode < 2.5;
  vec2 size = a_ps.zw;
  float pad = a_outline.a > 0.0 ? 1.0 : 0.0;
  vec2 local = a_corner * (size + 2.0 * pad) - pad;
  vec2 d = local - a_uv.zw;
  if (a_flags.y > 0.5) d.x = -d.x;
  if (!proc) {
    d *= a_xf.x;
    float rot = a_xf.y;
    if (rot != 0.0) { float c = cos(rot), s = sin(rot); d = vec2(c * d.x - s * d.y, s * d.x + c * d.y); }
    if (a_xf.z != 0.0) {
      float ph = u_time * (0.9 + 0.7 * u_wind) + a_ps.x * 0.043 + a_ps.y * 0.071;
      float amt = (sin(ph) + 0.45 * sin(ph * 2.7 + 1.3)) * a_xf.z * (0.45 + 0.55 * u_wind);
      d.x += amt * min(2.6, max(0.0, -d.y) * 0.045);
    }
  }
  vec2 p = a_ps.xy - u_cam + d;
  gl_Position = vec4(p.x / u_view.x * 2.0 - 1.0, 1.0 - p.y / u_view.y * 2.0, 0.0, 1.0);
  v_local = local;
  v_rect = vec4(a_uv.xy, size);
  v_tint = a_tint;
  v_outline = a_outline;
  v_accent = a_accent;
  v_misc = vec4(mode, a_flags.z > 0.5 ? 1.0 : 0.0, proc ? 0.0 : a_xf.w, 0.0);
  v_par = a_xf;
}`;
var SPRITE_FS = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
in vec2 v_local;
flat in vec4 v_rect;
flat in vec4 v_tint;
flat in vec4 v_outline;
flat in vec4 v_accent;
flat in vec4 v_misc;
flat in vec4 v_par;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_em;
${BAYER}
float alphaAt(ivec2 q, ivec2 sz, ivec2 org){
  if (q.x < 0 || q.y < 0 || q.x >= sz.x || q.y >= sz.y) return 0.0;
  return texelFetch(u_tex, org + q, 0).a;
}
void main(){
  float mode = v_misc.x;
  vec4 c;
  if (mode < 0.5 || mode > 2.5) {
    ivec2 sz = ivec2(v_rect.zw);
    ivec2 org = ivec2(v_rect.xy);
    ivec2 q = ivec2(floor(v_local));
    bool inside = q.x >= 0 && q.y >= 0 && q.x < sz.x && q.y < sz.y;
    vec4 t = inside ? texelFetch(u_tex, org + q, 0) : vec4(0.0);
    if (t.a < 0.004) {
      if (v_outline.a <= 0.0) discard;
      float n = max(max(alphaAt(q + ivec2(1, 0), sz, org), alphaAt(q - ivec2(1, 0), sz, org)),
                    max(alphaAt(q + ivec2(0, 1), sz, org), alphaAt(q - ivec2(0, 1), sz, org)));
      if (n < 0.5) discard;
      o_col = vec4(v_outline.rgb, v_tint.a);
      o_em = vec4(mode > 2.5 ? v_misc.y : 1.0, 0.0, 0.0, v_tint.a);
      return;
    }
    if (mode > 2.5) {
      c = vec4(v_outline.rgb, t.a * v_tint.a);
    } else {
      // accent pixels are authored with alpha == 254
      if (abs(t.a * 255.0 - 254.0) < 0.5) {
        t.a = 1.0;
        if (v_accent.a > 0.5) {
          float l = dot(t.rgb, vec3(0.299, 0.587, 0.114));
          vec3 a = v_accent.rgb * min(1.0, l * 1.12 + 0.02);
          // darks lean cool (towards violet-blue), lights stay true to the accent
          t.rgb = a * mix(vec3(0.74, 0.86, 1.22), vec3(1.0), smoothstep(0.18, 0.72, l));
        }
      }
      c = vec4(t.rgb * v_tint.rgb, t.a * v_tint.a);
    }
  } else if (mode < 1.5) {
    c = v_tint;
  } else {
    // slash crescent on the ground-parallel plane (2:1 projection)
    vec2 dp = v_local - v_rect.zw * 0.5;
    vec2 w = vec2(dp.x / 16.0 + dp.y / 8.0, dp.y / 8.0 - dp.x / 16.0) * 0.5;
    float R = v_rect.x;
    float r = length(w);
    float da = atan(w.y, w.x) - v_par.y;
    da = mod(da + 3.14159265, 6.2831853) - 3.14159265;
    float halfArc = max(0.05, abs(v_par.z) * 0.5);
    float t = da / halfArc * (v_par.z < 0.0 ? -1.0 : 1.0);
    float prog = v_par.w;
    if (abs(t) > 1.0) discard;
    float lead = -1.0 + 2.0 * min(1.0, prog * 3.2 + 0.3);
    if (t > lead) discard;
    float taper = pow(max(0.0, 1.0 - t * t), 0.55) * (0.55 + 0.45 * (t * 0.5 + 0.5));
    float th = max(R * 0.3 * taper * (1.0 - 0.75 * prog), 0.045);
    if (r > R || r < R - th) discard;
    float by = bayer(ivec2(gl_FragCoord.xy));
    if (prog > 0.4 && (1.0 - prog) * 1.65 < by + (t * -0.25 + 0.25)) discard;
    float core = (r - (R - th)) / th;
    c = vec4(mix(v_tint.rgb, vec3(1.0), core > 0.45 ? 0.75 : 0.0), v_tint.a);
  }
  float flash = v_misc.z;
  c.rgb = mix(c.rgb, vec3(1.0), flash);
  o_col = c;
  o_em = vec4(max(v_misc.y, flash), 0.0, 0.0, c.a);
}`;
var DECAL_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 a_rect;   // centre px, half extents px
layout(location=2) in vec4 a_p0;     // r, r2, angle, arc
layout(location=3) in vec4 a_p1;     // len, width, fill (<0 = flat), shape
layout(location=4) in vec4 a_col;
uniform vec2 u_cam;
uniform vec2 u_view;
out vec2 v_d;
flat out vec4 v_p0;
flat out vec4 v_p1;
flat out vec4 v_col;
void main(){
  vec2 d = (a_corner * 2.0 - 1.0) * a_rect.zw;
  vec2 p = a_rect.xy - u_cam + d;
  gl_Position = vec4(p.x / u_view.x * 2.0 - 1.0, 1.0 - p.y / u_view.y * 2.0, 0.0, 1.0);
  v_d = d; v_p0 = a_p0; v_p1 = a_p1; v_col = a_col;
}`;
var DECAL_FS = `#version 300 es
precision highp float;
in vec2 v_d;
flat in vec4 v_p0;
flat in vec4 v_p1;
flat in vec4 v_col;
uniform ivec2 u_bayerOff;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_em;
${BAYER}
void main(){
  // pixel offset -> world offset on the ground plane
  vec2 w = vec2(v_d.x / 16.0 + v_d.y / 8.0, v_d.y / 8.0 - v_d.x / 16.0) * 0.5;
  float r = v_p0.x, r2 = v_p0.y, ang = v_p0.z, arc = v_p0.w;
  float len = v_p1.x, wid = v_p1.y, fill = v_p1.z;
  int shape = int(v_p1.w + 0.5);
  float dist = length(w);
  float e = 0.075;            // rim thickness in world units (~1 px)
  bool inside = false; float t = 0.0; float edge = 1.0;
  if (shape == 0) {
    inside = dist <= r; t = dist / max(r, 1e-4); edge = r - dist;
  } else if (shape == 1) {
    inside = dist <= r && dist >= r2;
    t = (dist - r2) / max(r - r2, 1e-4);
    edge = min(r - dist, dist - r2);
    if (arc > 0.0 && arc < 6.2) {
      float da = atan(w.y, w.x) - ang; da = mod(da + 3.14159265, 6.2831853) - 3.14159265;
      inside = inside && abs(da) <= arc * 0.5;
    }
  } else if (shape == 2) {
    float da = atan(w.y, w.x) - ang; da = mod(da + 3.14159265, 6.2831853) - 3.14159265;
    float ha = arc * 0.5;
    inside = dist <= r && abs(da) <= ha;
    t = dist / max(r, 1e-4);
    edge = min(r - dist, (ha - abs(da)) * dist);
  } else {
    float c = cos(ang), s = sin(ang);
    vec2 l = vec2(c * w.x + s * w.y, -s * w.x + c * w.y);
    float hw = wid * 0.5;
    if (shape == 3) {
      float hl = len * 0.5;
      inside = abs(l.x) <= hl && abs(l.y) <= hw;
      t = max(abs(l.x) / max(hl, 1e-4), abs(l.y) / max(hw, 1e-4));
      edge = min(hl - abs(l.x), hw - abs(l.y));
    } else {
      inside = l.x >= 0.0 && l.x <= len && abs(l.y) <= hw;
      t = l.x / max(len, 1e-4);
      edge = min(min(l.x, len - l.x), hw - abs(l.y));
    }
  }
  if (!inside) discard;
  float a = v_col.a;
  vec3 col = v_col.rgb;
  if (fill >= 0.0) {
    // telegraph: faint dithered base, solid fill growing from the origin, bright rim + leading edge
    float by = bayer(ivec2(gl_FragCoord.xy) + u_bayerOff);
    float base = by < 0.5 ? 0.30 : 0.16;
    float k = t <= fill ? 0.62 : base;
    if (edge < e) { k = 1.0; col = mix(col, vec3(1.0), 0.35); }
    else if (t <= fill && t > fill - 0.07) { k = 0.95; col = mix(col, vec3(1.0), 0.25); }
    a *= k;
  }
  o_col = vec4(col, a);
  o_em = vec4(fill >= 0.0 ? 0.55 : 0.0, 0.0, 0.0, a);
}`;
var LIGHT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_corner;
layout(location=1) in vec4 a_pr;    // centre px, radius (world), -
layout(location=2) in vec4 a_col;   // rgb * intensity
uniform vec2 u_cam;
uniform vec2 u_view;
out vec2 v_n;
flat out vec3 v_col;
void main(){
  vec2 n = a_corner * 2.0 - 1.0;
  vec2 ext = vec2(a_pr.z * 22.63, a_pr.z * 14.2) + 1.0;
  vec2 p = a_pr.xy - u_cam + n * ext;
  gl_Position = vec4(p.x / u_view.x * 2.0 - 1.0, 1.0 - p.y / u_view.y * 2.0, 0.0, 1.0);
  v_n = n * ext / (ext - 1.0);
  v_col = a_col.rgb;
}`;
var LIGHT_FS = `#version 300 es
precision highp float;
in vec2 v_n;
flat in vec3 v_col;
uniform ivec2 u_bayerOff;
layout(location=0) out vec4 o_col;
${BAYER}
void main(){
  float d = length(v_n);
  if (d >= 1.0) discard;
  float f = 1.0 - d;
  f = f * (1.6 - 0.6 * f);                      // gentle shoulder: broad warm core, quick edge
  float by = bayer(ivec2(gl_FragCoord.xy) + u_bayerOff);
  float q = floor(f * 5.0 + 0.5 + (by - 0.5) * 0.62) / 5.0;
  if (q <= 0.0) discard;
  o_col = vec4(v_col * min(q, 1.0) * 0.5, 1.0);
}`;
var BLIT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_corner;
uniform vec4 u_rect;     // dst x, y, w, h in px (top-left origin)
uniform vec2 u_view;
out vec2 v_uv;
void main(){
  vec2 p = u_rect.xy + a_corner * u_rect.zw;
  gl_Position = vec4(p.x / u_view.x * 2.0 - 1.0, 1.0 - p.y / u_view.y * 2.0, 0.0, 1.0);
  v_uv = vec2(a_corner.x, 1.0 - a_corner.y);
}`;
var BLIT_FS = `#version 300 es
precision highp float;
uniform sampler2D u_tex;
in vec2 v_uv;
layout(location=0) out vec4 o_col;
layout(location=1) out vec4 o_em;
void main(){
  vec4 c = texture(u_tex, v_uv);
  o_col = c;
  o_em = vec4(0.0, 0.0, 0.0, c.a);
}`;
var FULL_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_corner;
void main(){ gl_Position = vec4(a_corner * 2.0 - 1.0, 0.0, 1.0); }`;
var COMPOSITE_FS = `#version 300 es
precision highp float;
uniform sampler2D u_scene;
uniform sampler2D u_emis;
uniform sampler2D u_light;
uniform sampler2D u_fog;
uniform vec2 u_size;
uniform vec2 u_origin;     // world-screen px of the target's top-left pixel
uniform vec2 u_area;       // area w,h in tiles (0 = none)
uniform vec3 u_ambient;
uniform vec3 u_fogColor;
uniform float u_time;
uniform float u_gloam;
uniform float u_mist;
uniform float u_rain;
uniform float u_wind;
uniform vec4 u_flash;
layout(location=0) out vec4 o_col;
${BAYER}
float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  ivec2 ip = ivec2(gl_FragCoord.xy);
  vec3 scene = texelFetch(u_scene, ip, 0).rgb;
  float em = texelFetch(u_emis, ip, 0).r;
  vec3 L = texelFetch(u_light, ip, 0).rgb * 2.0;
  vec2 S = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y) + u_origin;   // world-screen px (pixel centre)
  vec2 w = vec2(S.x / 16.0 + S.y / 8.0, S.y / 8.0 - S.x / 16.0) * 0.5;    // ground-plane world position
  float by = bayer(ivec2(floor(S)));
  vec3 col = scene * mix(min(L, vec3(1.3)), vec3(1.0), em);

  float lumL = dot(L, vec3(0.30, 0.50, 0.20));
  float lumA = dot(u_ambient, vec3(0.30, 0.50, 0.20));
  float carve = clamp((lumL - lumA) * 1.9, 0.0, 1.0);

  if (u_area.x > 0.0) {
    float dens = texture(u_fog, w / u_area).r;
    vec2 wind = vec2(0.055, 0.03) * (0.5 + u_wind);
    float n1 = vnoise(w * 0.33 + u_time * wind);
    float n2 = vnoise(w * 0.95 - u_time * wind.yx * 1.7 + 7.3);
    float n = n1 * 0.65 + n2 * 0.35;
    float d = dens * (0.45 + 1.05 * n) + dens * dens * 0.35;
    d += u_mist * (0.16 + 0.22 * n);
    d = max(0.0, d - carve * (0.55 + d * 0.6));
    float q = clamp(floor(d * 5.0 + 0.5 + (by - 0.5) * 0.7) / 5.0, 0.0, 1.0);
    vec3 fogc = u_fogColor * (0.46 + 0.54 * clamp(lumA, 0.0, 1.0)) * (0.82 + 0.3 * n2);
    fogc += max(L - u_ambient, vec3(0.0)) * 0.10;
    col = mix(col, fogc, q * 0.92 * (1.0 - 0.65 * em));
    // the void beyond the map edge
    vec2 o = max(max(-w, w - u_area), vec2(0.0));
    float v = clamp(length(o) / 2.6, 0.0, 1.0);
    v = clamp(floor(v * 4.0 + 0.5 + (by - 0.5) * 0.9) / 4.0, 0.0, 1.0);
    col *= 1.0 - v;
  }

  if (u_rain > 0.0) {
    vec2 px = vec2(gl_FragCoord.x, u_size.y - gl_FragCoord.y);
    col *= mix(vec3(1.0), vec3(0.80, 0.84, 0.94), u_rain);
    float cx = floor((px.x + px.y * 0.28) / 2.0);
    float h = hash(vec2(cx, 3.7));
    if (h < 0.16 * u_rain) {
      float ph = fract(px.y / (46.0 + h * 150.0) - u_time * (3.1 + h * 5.0) + h * 61.0);
      if (ph < 0.14) col += vec3(0.20, 0.25, 0.33) * (1.0 - ph / 0.14) * (1.0 - 0.6 * carve);
    }
  }
  col = mix(col, u_flash.rgb, u_flash.a);
  o_col = vec4(col, 1.0);
}`;

// ../../../src/render/font.ts
var FONT_CELL_W = 10;
var FONT_CELL_H = 10;
var FONT_COLS = 16;
var FONT_BASELINE = 7;
var FONT_LINE = 9;
var EXTRA = "…£♥★•×→←↑↓°–—’‘“”éèàçñöü";
var FIRST = 32;
var LAST = 126;
function glyphIndex(code) {
  if (code >= FIRST && code <= LAST)
    return code - FIRST;
  for (let i = 0;i < EXTRA.length; i++)
    if (EXTRA.charCodeAt(i) === code)
      return LAST - FIRST + 1 + i;
  return 63 - FIRST;
}
function buildFont(family) {
  const count = LAST - FIRST + 1 + EXTRA.length;
  const rows = Math.ceil(count / FONT_COLS);
  const canvas = document.createElement("canvas");
  canvas.width = FONT_COLS * FONT_CELL_W;
  canvas.height = rows * FONT_CELL_H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `8px ${family}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  const adv = new Uint8Array(count);
  for (let i = 0;i < count; i++) {
    const ch = i <= LAST - FIRST ? String.fromCharCode(FIRST + i) : EXTRA[i - (LAST - FIRST + 1)];
    const cx = i % FONT_COLS * FONT_CELL_W, cy = Math.floor(i / FONT_COLS) * FONT_CELL_H;
    const m = ctx.measureText(ch);
    adv[i] = Math.max(2, Math.min(FONT_CELL_W, Math.round(m.width)));
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx, cy, FONT_CELL_W, FONT_CELL_H);
    ctx.clip();
    ctx.fillText(ch, cx, cy + FONT_BASELINE);
    ctx.restore();
  }
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  for (let i = 0;i < d.length; i += 4) {
    const on = d[i + 3] >= 96;
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = on ? 255 : 0;
  }
  ctx.putImageData(img, 0, 0);
  for (let i = 0;i < count; i++) {
    const cx = i % FONT_COLS * FONT_CELL_W, cy = Math.floor(i / FONT_COLS) * FONT_CELL_H;
    let maxX = -1;
    for (let y = 0;y < FONT_CELL_H; y++)
      for (let x = 0;x < FONT_CELL_W; x++) {
        if (d[((cy + y) * canvas.width + cx + x) * 4 + 3] > 0 && x > maxX)
          maxX = x;
      }
    if (maxX >= 0)
      adv[i] = Math.min(FONT_CELL_W, maxX + 2);
    else
      adv[i] = Math.max(3, Math.min(adv[i], 4));
  }
  return { canvas, adv, count, index: glyphIndex, family };
}
function waitForPixelFont(ms = 1500) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (!done) {
        done = true;
        resolve(ok);
      }
    };
    setTimeout(() => finish(false), ms);
    try {
      const fonts = document.fonts;
      if (!fonts || !fonts.load) {
        finish(false);
        return;
      }
      fonts.load("8px Silkscreen").then((l) => finish(l.length > 0 || fonts.check("8px Silkscreen")), () => finish(false));
    } catch {
      finish(false);
    }
  });
}

// ../../../src/render/renderer.ts
var MARGIN = 1;
var MAX_SPRITES = 8192;
var MAX_OVERLAY = 512;
var MAX_TEXT = 2048;
var MAX_DECALS = 1024;
var MAX_LIGHTS = 256;
var INST = 16;
var CH = 16;
var CH_PAD = 12;
var CH_W = CH * 32 + CH_PAD * 2;
var CH_H = CH * 16 + CH_PAD * 2;
var MAX_CHUNKS = 40;
var PX_X = 22.63;
var PX_Y = 11.32;
var MAXV = 8;
var FADE_ALPHA = 0.35;
function packColor(c, a255) {
  return (a255 << 24 | (c & 255) << 16 | c & 65280 | c >>> 16 & 255) >>> 0;
}
function createRenderer() {
  let canvas;
  let gl;
  let atlas;
  let atlasImage;
  let lost = false, ready = false;
  let devW = 0, devH = 0, cssW = 1, cssH = 1, observedW = 0, observedH = 0, resizePending = true;
  let viewW = 480, viewH = 270, scale = 1, tw = 0, th = 0;
  const frameIds = new Map;
  let fr = new Float32Array(0);
  const sizeCache = new Map;
  const warned = new Set;
  let spriteProg, decalProg, lightProg, blitProg, compProg;
  let quadBuf, quadVAO;
  let worldBuf, worldVAO;
  let ovBuf, ovVAO;
  let textBuf, textVAO;
  let chunkBuf, chunkVAO;
  let decalBuf, decalVAO;
  let lightBuf, lightVAO;
  let atlasTex, fontTex, fogTex = null;
  let sceneTex = null, emisTex = null, lightTex = null, finalTex = null;
  let sceneFbo = null, lightFbo = null, finalFbo = null, chunkFbo = null;
  const stBuf = new ArrayBuffer(MAX_SPRITES * INST * 4), stF = new Float32Array(stBuf), stU = new Uint32Array(stBuf);
  const soBuf = new ArrayBuffer(MAX_SPRITES * INST * 4), soF = new Float32Array(soBuf), soU = new Uint32Array(soBuf);
  const keys = new Uint32Array(MAX_SPRITES), idxA = new Uint32Array(MAX_SPRITES), idxB = new Uint32Array(MAX_SPRITES), cnt = new Uint32Array(4096);
  const ovBufC = new ArrayBuffer(MAX_OVERLAY * INST * 4), ovF = new Float32Array(ovBufC), ovU = new Uint32Array(ovBufC);
  const txBufC = new ArrayBuffer(MAX_TEXT * INST * 4), txF = new Float32Array(txBufC), txU = new Uint32Array(txBufC);
  const chBufC = new ArrayBuffer(CH * CH * 5 * INST * 4), chF = new Float32Array(chBufC), chU = new Uint32Array(chBufC);
  const dcF = new Float32Array(MAX_DECALS * 16);
  const ltF = new Float32Array(MAX_LIGHTS * 8);
  let nSprites = 0, nOv = 0, nText = 0, nDecals = 0, nLights = 0;
  let statSprites = 0, statDraws = 0, draws = 0;
  let camOX = 0, camOY = 0;
  let camSX = 0, camSY = 0;
  let zoom = 1;
  let env = { tod: 0.5, ambient: 16777215, gloam: 0, fogColor: 9406136, weather: "clear", wind: 1 };
  let time = 0, lastTime = 0, frameDt = 0, frameNo = 0;
  let flashColor = 0, flashAlpha = 0;
  let rainAmt = 0, mistAmt = 0;
  let area = null;
  let tilesVersion = -1, decoVersion = -1, tileTableFor = null, tileTableLen = -1;
  let tileFrame = new Int32Array(0), fringeFrame = new Int32Array(0);
  let tilePrio = new Float32Array(0), tileAnimated = new Uint8Array(0), tileVariants = new Uint8Array(0);
  const chunkPool = [];
  const chunkMap = new Map;
  const vis = [];
  let nVis = 0;
  let fogStage = new Uint8Array(0), fogW = 0, fogH = 0, lastFogUpload = -1;
  const frN = new Int32Array(4), frE = new Int32Array(4);
  let decoN = 0, decoMaxW = 32, decoMaxH = 48;
  let dX = new Float32Array(0), dY = new Float32Array(0), dZ = new Float32Array(0), dSX = new Float32Array(0), dSY = new Float32Array(0);
  let dFront = new Float32Array(0), dAlpha = new Float32Array(0);
  let dFrame = new Int32Array(0), dFlags = new Uint8Array(0), dTint = new Uint32Array(0), dSlice = new Int32Array(1);
  let slF = new Float32Array(0);
  let dChunkStart = new Int32Array(1), dChunkItems = new Int32Array(0), dCW = 0, dCH = 0;
  let decoLights = [];
  const plX = new Float32Array(8), plY = new Float32Array(8), plD = new Float32Array(8);
  let font;
  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error("[gloamwick] shader compile failed: " + gl.getShaderInfoLog(s));
    }
    return s;
  }
  function mkProg(vs, fs, names) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error("[gloamwick] program link failed: " + gl.getProgramInfoLog(p));
    }
    const u = {};
    for (let i = 0;i < names.length; i++)
      u[names[i]] = gl.getUniformLocation(p, names[i]);
    return { p, u };
  }
  function mkTex(w, h, filter, internal = gl.RGBA8, format = gl.RGBA) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (w > 0)
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.UNSIGNED_BYTE, null);
    return t;
  }
  function mkFbo(a0, a1) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, a0, 0);
    if (a1) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, a1, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    return f;
  }
  function cornerAttr() {
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  function mkSpriteVAO(capacity) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    cornerAttr();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * INST * 4, gl.DYNAMIC_DRAW);
    const stride = INST * 4;
    for (let i = 0;i < 3; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, stride, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    for (let i = 0;i < 4; i++) {
      gl.enableVertexAttribArray(4 + i);
      gl.vertexAttribPointer(4 + i, 4, gl.UNSIGNED_BYTE, i < 3, stride, 48 + i * 4);
      gl.vertexAttribDivisor(4 + i, 1);
    }
    gl.bindVertexArray(null);
    return [vao, buf];
  }
  function mkFloatVAO(capacity, floats) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao);
    cornerAttr();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * floats * 4, gl.DYNAMIC_DRAW);
    const n = floats / 4;
    for (let i = 0;i < n; i++) {
      gl.enableVertexAttribArray(1 + i);
      gl.vertexAttribPointer(1 + i, 4, gl.FLOAT, false, floats * 4, i * 16);
      gl.vertexAttribDivisor(1 + i, 1);
    }
    gl.bindVertexArray(null);
    return [vao, buf];
  }
  function initGL() {
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DITHER);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    spriteProg = mkProg(SPRITE_VS, SPRITE_FS, ["u_cam", "u_view", "u_time", "u_wind", "u_tex"]);
    decalProg = mkProg(DECAL_VS, DECAL_FS, ["u_cam", "u_view", "u_bayerOff"]);
    lightProg = mkProg(LIGHT_VS, LIGHT_FS, ["u_cam", "u_view", "u_bayerOff"]);
    blitProg = mkProg(BLIT_VS, BLIT_FS, ["u_rect", "u_view", "u_tex"]);
    compProg = mkProg(FULL_VS, COMPOSITE_FS, [
      "u_scene",
      "u_emis",
      "u_light",
      "u_fog",
      "u_size",
      "u_origin",
      "u_area",
      "u_ambient",
      "u_fogColor",
      "u_time",
      "u_gloam",
      "u_mist",
      "u_rain",
      "u_wind",
      "u_flash"
    ]);
    quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    quadVAO = gl.createVertexArray();
    gl.bindVertexArray(quadVAO);
    cornerAttr();
    gl.bindVertexArray(null);
    [worldVAO, worldBuf] = mkSpriteVAO(MAX_SPRITES);
    [ovVAO, ovBuf] = mkSpriteVAO(MAX_OVERLAY);
    [textVAO, textBuf] = mkSpriteVAO(MAX_TEXT);
    [chunkVAO, chunkBuf] = mkSpriteVAO(CH * CH * 5);
    [decalVAO, decalBuf] = mkFloatVAO(MAX_DECALS, 16);
    [lightVAO, lightBuf] = mkFloatVAO(MAX_LIGHTS, 8);
    atlasTex = mkTex(0, 0, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlasImage);
    fontTex = mkTex(0, 0, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, font.canvas);
    chunkFbo = gl.createFramebuffer();
    fogTex = null;
    fogW = fogH = 0;
    sceneTex = emisTex = lightTex = finalTex = null;
    tw = th = 0;
    for (let i = 0;i < chunkPool.length; i++) {
      chunkPool[i].tex = null;
      chunkPool[i].valid = false;
    }
    resizePending = true;
  }
  function allocTargets() {
    const w = viewW + MARGIN * 2, h = viewH + MARGIN * 2;
    if (w === tw && h === th && sceneTex)
      return;
    if (sceneTex) {
      gl.deleteTexture(sceneTex);
      gl.deleteTexture(emisTex);
      gl.deleteTexture(lightTex);
      gl.deleteTexture(finalTex);
    }
    if (sceneFbo) {
      gl.deleteFramebuffer(sceneFbo);
      gl.deleteFramebuffer(lightFbo);
      gl.deleteFramebuffer(finalFbo);
    }
    tw = w;
    th = h;
    sceneTex = mkTex(w, h, gl.NEAREST);
    emisTex = mkTex(w, h, gl.NEAREST);
    lightTex = mkTex(w, h, gl.NEAREST);
    finalTex = mkTex(w, h, gl.NEAREST);
    sceneFbo = mkFbo(sceneTex, emisTex);
    lightFbo = mkFbo(lightTex, null);
    finalFbo = mkFbo(finalTex, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  function measureDevice() {
    if (observedW > 0 && observedH > 0) {
      devW = observedW;
      devH = observedH;
      const dpr = window.devicePixelRatio || 1, ew = Math.round(cssW * dpr), eh = Math.round(cssH * dpr);
      if (Math.abs(ew - devW) > 2 || Math.abs(eh - devH) > 2) {
        devW = Math.max(1, ew);
        devH = Math.max(1, eh);
      }
    } else {
      const r = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      devW = Math.max(1, Math.round(r.width * dpr));
      devH = Math.max(1, Math.round(r.height * dpr));
      cssW = Math.max(1, r.width);
      cssH = Math.max(1, r.height);
    }
  }
  function resize() {
    if (!canvas)
      return;
    measureDevice();
    if (devW < 1)
      devW = 1;
    if (devH < 1)
      devH = 1;
    if (canvas.width !== devW)
      canvas.width = devW;
    if (canvas.height !== devH)
      canvas.height = devH;
    let s = Math.max(1, Math.floor(devH / 270));
    if (devH / s > 320 && devH / (s + 1) >= 200)
      s++;
    while (Math.ceil(devW / s) > 1024)
      s++;
    scale = s;
    viewW = Math.max(16, Math.ceil(devW / s));
    viewH = Math.max(16, Math.ceil(devH / s));
    resizePending = false;
    if (ready && !lost)
      allocTargets();
  }
  function buildFrames() {
    frameIds.clear();
    sizeCache.clear();
    const names = Object.keys(atlas.frames);
    fr = new Float32Array(names.length * 6);
    for (let i = 0;i < names.length; i++) {
      const f = atlas.frames[names[i]];
      frameIds.set(names[i], i);
      for (let k = 0;k < 6; k++)
        fr[i * 6 + k] = f[k];
    }
  }
  function warnMissing(name) {
    if (G.dev && !warned.has(name)) {
      warned.add(name);
      console.warn("[gloamwick] missing atlas frame:", name);
    }
  }
  function frameId(name) {
    const id = frameIds.get(name);
    if (id === undefined) {
      warnMissing(name);
      return -1;
    }
    return id;
  }
  function put(f, u, i, sx, sy, w, h, u0, v0, ax, ay, sc, rot, sway, flash, tint, outline, accent, flags) {
    const o = i * INST;
    f[o] = sx;
    f[o + 1] = sy;
    f[o + 2] = w;
    f[o + 3] = h;
    f[o + 4] = u0;
    f[o + 5] = v0;
    f[o + 6] = ax;
    f[o + 7] = ay;
    f[o + 8] = sc;
    f[o + 9] = rot;
    f[o + 10] = sway;
    f[o + 11] = flash;
    u[o + 12] = tint;
    u[o + 13] = outline;
    u[o + 14] = accent;
    u[o + 15] = flags;
  }
  function sortKey(depth, z) {
    let d = (depth + 64) * 128 | 0;
    if (d < 0)
      d = 0;
    else if (d > 262143)
      d = 262143;
    let q = z * 4 + 8 | 0;
    if (q < 0)
      q = 0;
    else if (q > 63)
      q = 63;
    return (d << 6 | q) >>> 0;
  }
  function a255(a) {
    return a >= 1 ? 255 : a <= 0 ? 0 : a * 255 + 0.5 | 0;
  }
  function pushFrame(id, sx, sy, depth, z, o) {
    if (nSprites >= MAX_SPRITES)
      return;
    const b = id * 6, w = fr[b + 2], h = fr[b + 3];
    let alpha = 1, tint = 16777215, flash = 0, sc = 1, flip = 0, accent = 0, emis = 0, outline = 0, rot = 0, sway = 0;
    if (o) {
      if (o.alpha !== undefined)
        alpha = o.alpha;
      if (o.tint !== undefined)
        tint = o.tint;
      if (o.flash !== undefined)
        flash = o.flash;
      if (o.scale !== undefined)
        sc = o.scale;
      if (o.flipX)
        flip = 1;
      if (o.accent)
        accent = o.accent;
      if (o.emissive)
        emis = 1;
      if (o.outline)
        outline = o.outline;
      if (o.rot)
        rot = o.rot;
      if (o.sway)
        sway = 1;
    }
    if (alpha <= 0.004)
      return;
    const ext = (w + h) * sc + 6;
    if (sx + ext < camSX || sx - ext > camSX + viewW || sy + ext < camSY || sy - ext > camSY + viewH)
      return;
    put(stF, stU, nSprites, sx, sy, w, h, fr[b], fr[b + 1], fr[b + 4], fr[b + 5], sc, rot, sway, flash, packColor(tint, a255(alpha)), outline ? packColor(outline, 255) : 0, accent ? packColor(accent, 255) : 0, flip << 8 | emis << 16);
    keys[nSprites++] = sortKey(depth, z);
  }
  function spriteId(id, x, y, z, o) {
    if (id < 0)
      return;
    const bias = o && o.depthBias ? o.depthBias : 0;
    pushFrame(id, Math.round((x - y) * HALF_W), Math.round((x + y) * HALF_H - z * Z_PX), x + y + bias, z, o);
  }
  function sprite(frame, x, y, z, o) {
    const id = frameIds.get(frame);
    if (id === undefined) {
      warnMissing(frame);
      return;
    }
    spriteId(id, x, y, z, o);
  }
  function screenSprite(frame, px, py, o) {
    const id = frameIds.get(frame);
    if (id === undefined) {
      warnMissing(frame);
      return;
    }
    if (nOv >= MAX_OVERLAY)
      return;
    const b = id * 6;
    let alpha = 1, tint = 16777215, flash = 0, sc = 1, flip = 0, accent = 0, outline = 0, rot = 0;
    if (o) {
      if (o.alpha !== undefined)
        alpha = o.alpha;
      if (o.tint !== undefined)
        tint = o.tint;
      if (o.flash !== undefined)
        flash = o.flash;
      if (o.scale !== undefined)
        sc = o.scale;
      if (o.flipX)
        flip = 1;
      if (o.accent)
        accent = o.accent;
      if (o.outline)
        outline = o.outline;
      if (o.rot)
        rot = o.rot;
    }
    put(ovF, ovU, nOv++, Math.round(px), Math.round(py), fr[b + 2], fr[b + 3], fr[b], fr[b + 1], fr[b + 4], fr[b + 5], sc, rot, 0, flash, packColor(tint, a255(alpha)), outline ? packColor(outline, 255) : 0, accent ? packColor(accent, 255) : 0, flip << 8);
  }
  function dot(x, y, z, size, color, alpha, emissive, depthBias, ox, oy) {
    if (nSprites >= MAX_SPRITES || alpha <= 0.004)
      return;
    const sx = Math.round((x - y) * HALF_W) + ox, sy = Math.round((x + y) * HALF_H - z * Z_PX) + oy;
    if (sx + 4 < camSX || sx - 4 > camSX + viewW || sy + 4 < camSY || sy - 4 > camSY + viewH)
      return;
    const half = size >> 1;
    put(stF, stU, nSprites, sx, sy, size, size, 0, 0, half, half, 1, 0, 0, 0, packColor(color, a255(alpha)), 0, 0, 1 | (emissive ? 1 << 16 : 0));
    keys[nSprites++] = sortKey(x + y + depthBias, z);
  }
  function crescent(x, y, z, angle, arc, range, color, progress) {
    if (nSprites >= MAX_SPRITES)
      return;
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX);
    const hw = Math.ceil(range * PX_X) + 1, hh = Math.ceil(range * PX_Y) + 1;
    if (sx + hw < camSX || sx - hw > camSX + viewW || sy + hh < camSY || sy - hh > camSY + viewH)
      return;
    put(stF, stU, nSprites, sx, sy, hw * 2, hh * 2, range, 0, hw, hh, 1, angle, arc, progress < 0 ? 0 : progress > 1 ? 1 : progress, packColor(color, 255), 0, 0, 2 | 1 << 16);
    keys[nSprites++] = sortKey(x + y + 0.35, z);
  }
  function decal(shape, x, y, p) {
    if (nDecals >= MAX_DECALS || p.alpha <= 0.004)
      return;
    let s = 0, r = p.r !== undefined ? p.r : 0.5, r2 = 0, len = 0, wid = 0, bound = r;
    const angle = p.angle !== undefined ? p.angle : 0;
    let arc = p.arc !== undefined ? p.arc : 0;
    if (shape === "ring") {
      s = 1;
      r2 = p.r2 !== undefined ? p.r2 : r * 0.82;
      if (r2 > r) {
        const t = r;
        r = r2;
        r2 = t;
      }
      bound = r;
    } else if (shape === "cone") {
      s = 2;
      if (p.r === undefined && p.len !== undefined)
        r = p.len;
      if (arc <= 0)
        arc = Math.PI / 3;
      bound = r;
    } else if (shape === "rect") {
      s = 3;
      len = p.len !== undefined ? p.len : r * 2;
      wid = p.width !== undefined ? p.width : len;
      bound = Math.hypot(len, wid) * 0.5;
    } else if (shape === "line") {
      s = 4;
      len = p.len !== undefined ? p.len : r;
      wid = p.width !== undefined ? p.width : 0.4;
      bound = Math.hypot(len, wid * 0.5);
    }
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H);
    const hx = Math.ceil(bound * PX_X) + 2, hy = Math.ceil(bound * PX_Y) + 2;
    if (sx + hx < camSX || sx - hx > camSX + viewW || sy + hy < camSY || sy - hy > camSY + viewH)
      return;
    const o = nDecals++ * 16, c = p.color;
    dcF[o] = sx;
    dcF[o + 1] = sy;
    dcF[o + 2] = hx;
    dcF[o + 3] = hy;
    dcF[o + 4] = r;
    dcF[o + 5] = r2;
    dcF[o + 6] = angle;
    dcF[o + 7] = arc;
    dcF[o + 8] = len;
    dcF[o + 9] = wid;
    dcF[o + 10] = p.fill !== undefined ? p.fill < 0 ? 0 : p.fill > 1 ? 1 : p.fill : -1;
    dcF[o + 11] = s;
    dcF[o + 12] = (c >>> 16 & 255) / 255;
    dcF[o + 13] = (c >>> 8 & 255) / 255;
    dcF[o + 14] = (c & 255) / 255;
    dcF[o + 15] = p.alpha > 1 ? 1 : p.alpha;
  }
  function light(x, y, z, radius, color, intensity) {
    if (nLights >= MAX_LIGHTS || radius <= 0 || intensity <= 0)
      return;
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX * 0.45);
    const hx = radius * PX_X + 2, hy = radius * 14.2 + 2;
    if (sx + hx < camSX || sx - hx > camSX + viewW || sy + hy < camSY || sy - hy > camSY + viewH)
      return;
    const o = nLights++ * 8;
    ltF[o] = sx;
    ltF[o + 1] = sy;
    ltF[o + 2] = radius;
    ltF[o + 3] = 0;
    ltF[o + 4] = (color >>> 16 & 255) / 255 * intensity;
    ltF[o + 5] = (color >>> 8 & 255) / 255 * intensity;
    ltF[o + 6] = (color & 255) / 255 * intensity;
    ltF[o + 7] = 0;
  }
  function textWidth(str) {
    let w = 0, best = 0;
    for (let i = 0;i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c === 10) {
        if (w > best)
          best = w;
        w = 0;
        continue;
      }
      w += font.adv[font.index(c)];
    }
    if (w > best)
      best = w;
    return best > 0 ? best - 1 : 0;
  }
  function lineWidth(str, from) {
    let w = 0;
    for (let i = from;i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c === 10)
        break;
      w += font.adv[font.index(c)];
    }
    return w > 0 ? w - 1 : 0;
  }
  function glyphs(str, sx, sy, sc, center, tint, outline, mode) {
    let penY = sy - FONT_BASELINE * sc, penX = sx - (center ? Math.round(lineWidth(str, 0) * sc * 0.5) : 0);
    for (let i = 0;i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c === 10) {
        penY += FONT_LINE * sc;
        penX = sx - (center ? Math.round(lineWidth(str, i + 1) * sc * 0.5) : 0);
        continue;
      }
      const gi = font.index(c);
      if (c !== 32 && nText < MAX_TEXT) {
        put(txF, txU, nText++, penX, penY, FONT_CELL_W, FONT_CELL_H, gi % FONT_COLS * FONT_CELL_W, (gi / FONT_COLS | 0) * FONT_CELL_H, 0, 0, sc, 0, 0, 0, tint, outline, 0, mode);
      }
      penX += font.adv[gi] * sc;
    }
  }
  function text(str, x, y, z, color, o) {
    if (!str)
      return;
    let alpha = 1, sc = 1, outline = true, center = true;
    if (o) {
      if (o.alpha !== undefined)
        alpha = o.alpha;
      if (o.scale !== undefined)
        sc = Math.max(1, Math.round(o.scale));
      if (o.outline !== undefined)
        outline = o.outline;
      if (o.align === "left")
        center = false;
    }
    if (alpha <= 0.004)
      return;
    const sx = Math.round((x - y) * HALF_W), sy = Math.round((x + y) * HALF_H - z * Z_PX);
    if (sx < camSX - 200 || sx > camSX + viewW + 200 || sy < camSY - 40 || sy > camSY + viewH + 40)
      return;
    const a = a255(alpha);
    if (outline)
      glyphs(str, sx, sy, sc, center, packColor(854804, a), packColor(854804, 255), 3);
    glyphs(str, sx, sy, sc, center, packColor(color, a), 0, 0);
  }
  function buildTileTables() {
    const tiles = G.tiles || [];
    let maxId = 0;
    for (let i = 0;i < tiles.length; i++)
      if (tiles[i].id > maxId)
        maxId = tiles[i].id;
    const n = maxId + 1;
    tileFrame = new Int32Array(n * MAXV).fill(-1);
    fringeFrame = new Int32Array(n * 8).fill(-1);
    tilePrio = new Float32Array(n);
    tileAnimated = new Uint8Array(n);
    tileVariants = new Uint8Array(n);
    for (let i = 0;i < tiles.length; i++) {
      const t = tiles[i];
      tilePrio[t.id] = t.priority;
      tileAnimated[t.id] = t.animated ? 1 : 0;
      const nv = Math.max(1, Math.min(MAXV, t.variants | 0));
      let found = 0;
      for (let v = 0;v < nv; v++) {
        const id = frameIds.get(`tile/${t.name}/${v}`);
        if (id !== undefined) {
          tileFrame[t.id * MAXV + v] = id;
          found = v + 1;
        } else if (t.id !== 0)
          warnMissing(`tile/${t.name}/${v}`);
      }
      tileVariants[t.id] = found > 0 ? nv : 0;
      const base = tileFrame[t.id * MAXV];
      if (base >= 0) {
        for (let v = 0;v < nv; v++)
          if (tileFrame[t.id * MAXV + v] < 0)
            tileFrame[t.id * MAXV + v] = base;
      }
      for (let e = 0;e < 4; e++) {
        const a = frameIds.get(`fringe/${t.name}/${e}/0`), b = frameIds.get(`fringe/${t.name}/${e}/1`);
        fringeFrame[t.id * 8 + e * 2] = a !== undefined ? a : -1;
        fringeFrame[t.id * 8 + e * 2 + 1] = b !== undefined ? b : a !== undefined ? a : -1;
      }
    }
    tileTableFor = G.tiles;
    tileTableLen = tiles.length;
  }
  function invalidateChunks() {
    for (let i = 0;i < chunkPool.length; i++)
      chunkPool[i].valid = false;
  }
  function getChunk(cx, cy) {
    const key = cy * 4096 + cx;
    let c = chunkMap.get(key);
    if (c)
      return c;
    if (chunkPool.length < MAX_CHUNKS) {
      c = { key, cx, cy, tex: null, animated: false, tick: -1, used: 0, valid: false };
      chunkPool.push(c);
    } else {
      let best = 0, bestUsed = Infinity;
      for (let i = 0;i < chunkPool.length; i++)
        if (chunkPool[i].used < bestUsed) {
          bestUsed = chunkPool[i].used;
          best = i;
        }
      c = chunkPool[best];
      chunkMap.delete(c.key);
      c.key = key;
      c.cx = cx;
      c.cy = cy;
      c.valid = false;
    }
    chunkMap.set(key, c);
    return c;
  }
  function buildChunk(c, tick) {
    const a = area;
    const x0 = c.cx * CH, y0 = c.cy * CH, { w, h } = a;
    const { ground, variant } = a, nT = tilePrio.length;
    let n = 0, animated = false;
    const fringeVoid = a.outdoor;
    for (let ty = y0;ty < y0 + CH && ty < h; ty++) {
      for (let tx = x0;tx < x0 + CH && tx < w; tx++) {
        const id = ground[ty * w + tx];
        if (id >= nT)
          continue;
        const nv = tileVariants[id];
        if (nv === 0)
          continue;
        let v = variant[ty * w + tx] % nv;
        if (tileAnimated[id]) {
          animated = true;
          v = (v + tick) % nv;
        }
        const f = tileFrame[id * MAXV + v];
        if (f < 0)
          continue;
        const b = f * 6;
        put(chF, chU, n++, (tx - ty) * HALF_W, (tx + ty + 1) * HALF_H, fr[b + 2], fr[b + 3], fr[b], fr[b + 1], fr[b + 4], fr[b + 5], 1, 0, 0, 0, 4294967295, 0, 0, 0);
      }
    }
    for (let ty = y0;ty < y0 + CH && ty < h; ty++) {
      for (let tx = x0;tx < x0 + CH && tx < w; tx++) {
        const id = ground[ty * w + tx];
        if (id === 0 && !fringeVoid)
          continue;
        const p = id < nT ? tilePrio[id] : 0;
        let k = 0;
        for (let e = 0;e < 4; e++) {
          const nx = e === 1 ? tx + 1 : e === 3 ? tx - 1 : tx, ny = e === 0 ? ty - 1 : e === 2 ? ty + 1 : ty;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h)
            continue;
          const nid = ground[ny * w + nx];
          if (nid === id || nid >= nT || tilePrio[nid] <= p)
            continue;
          let j = k++;
          while (j > 0 && tilePrio[frN[j - 1]] > tilePrio[nid]) {
            frN[j] = frN[j - 1];
            frE[j] = frE[j - 1];
            j--;
          }
          frN[j] = nid;
          frE[j] = e;
        }
        for (let j = 0;j < k; j++) {
          const e = frE[j];
          const vsel = (tx * 73856093 ^ ty * 19349663 ^ e * 83492791) >>> 0;
          const f = fringeFrame[frN[j] * 8 + e * 2 + (vsel >>> 3 & 1)];
          if (f < 0)
            continue;
          const b = f * 6;
          put(chF, chU, n++, (tx - ty) * HALF_W, (tx + ty + 1) * HALF_H, fr[b + 2], fr[b + 3], fr[b], fr[b + 1], fr[b + 4], fr[b + 5], 1, 0, 0, 0, 4294967295, 0, 0, 0);
        }
      }
    }
    if (!c.tex)
      c.tex = mkTex(CH_W, CH_H, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, chunkFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c.tex, 0);
    gl.viewport(0, 0, CH_W, CH_H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (n > 0) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(spriteProg.p);
      gl.uniform2f(spriteProg.u.u_cam, (c.cx - c.cy - 1) * 256 - CH_PAD, (c.cx + c.cy) * 128 - CH_PAD);
      gl.uniform2f(spriteProg.u.u_view, CH_W, CH_H);
      gl.uniform1f(spriteProg.u.u_time, 0);
      gl.uniform1f(spriteProg.u.u_wind, 0);
      gl.uniform1i(spriteProg.u.u_tex, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.bindVertexArray(chunkVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, chunkBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, chF, 0, n * INST);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      draws++;
    }
    c.animated = animated;
    c.tick = tick;
    c.valid = true;
  }
  function updateChunks() {
    nVis = 0;
    const a = area;
    if (!a || !a.ground)
      return;
    if (tileTableFor !== G.tiles || tileTableLen !== (G.tiles ? G.tiles.length : 0)) {
      buildTileTables();
      invalidateChunks();
    }
    if (a.tilesVersion !== tilesVersion) {
      tilesVersion = a.tilesVersion;
      invalidateChunks();
    }
    const tick = Math.floor(time * 4);
    const vx0 = camSX - CH_PAD - 2, vx1 = camSX + viewW + CH_PAD + 2, vy0 = camSY - CH_PAD - 2, vy1 = camSY + viewH + CH_PAD + 2;
    const wx0 = (vx0 / 16 + vy0 / 8) * 0.5, wx1 = (vx1 / 16 + vy1 / 8) * 0.5;
    const wy0 = (vy0 / 8 - vx1 / 16) * 0.5, wy1 = (vy1 / 8 - vx0 / 16) * 0.5;
    const ncx = Math.ceil(a.w / CH), ncy = Math.ceil(a.h / CH);
    const cx0 = Math.max(0, Math.floor(wx0 / CH)), cx1 = Math.min(ncx - 1, Math.floor(wx1 / CH));
    const cy0 = Math.max(0, Math.floor(wy0 / CH)), cy1 = Math.min(ncy - 1, Math.floor(wy1 / CH));
    for (let cy = cy0;cy <= cy1; cy++) {
      for (let cx = cx0;cx <= cx1; cx++) {
        const ox = (cx - cy - 1) * 256 - CH_PAD, oy = (cx + cy) * 128 - CH_PAD;
        if (ox + CH_W < vx0 || ox > vx1 || oy + CH_H < vy0 || oy > vy1)
          continue;
        const c = getChunk(cx, cy);
        c.used = frameNo;
        if (!c.valid || !c.tex || c.animated && c.tick !== tick)
          buildChunk(c, tick);
        if (nVis < vis.length)
          vis[nVis] = c;
        else
          vis.push(c);
        nVis++;
      }
    }
  }
  function buildDecoIndex() {
    const a = area;
    const decos = a.decos || [];
    const n = decos.length;
    decoN = n;
    decoVersion = a.decoVersion;
    dX = new Float32Array(n);
    dY = new Float32Array(n);
    dZ = new Float32Array(n);
    dSX = new Float32Array(n);
    dSY = new Float32Array(n);
    dFront = new Float32Array(n);
    const oldAlpha = dAlpha;
    dAlpha = new Float32Array(n).fill(1);
    if (oldAlpha.length === n)
      dAlpha.set(oldAlpha);
    dFrame = new Int32Array(n);
    dFlags = new Uint8Array(n);
    dTint = new Uint32Array(n);
    dSlice = new Int32Array(n + 1);
    decoLights = [];
    dCW = Math.max(1, Math.ceil(a.w / CH));
    dCH = Math.max(1, Math.ceil(a.h / CH));
    const counts = new Int32Array(dCW * dCH + 1);
    const chunkOf = new Int32Array(n);
    const slices = [];
    decoMaxW = 32;
    decoMaxH = 48;
    for (let i = 0;i < n; i++) {
      const d = decos[i];
      const z = d.z || 0;
      dX[i] = d.x;
      dY[i] = d.y;
      dZ[i] = z;
      dSX[i] = Math.round((d.x - d.y) * HALF_W);
      dSY[i] = Math.round((d.x + d.y) * HALF_H - z * Z_PX);
      dFlags[i] = (d.flipX ? 1 : 0) | (d.sway ? 2 : 0) | (d.fadeWhenBehind ? 4 : 0);
      dTint[i] = d.tint !== undefined ? d.tint : 16777215;
      const id = frameIds.get(d.frame);
      dSlice[i] = slices.length / 3;
      dFront[i] = d.x + d.y;
      let ccx = Math.floor(d.x / CH), ccy = Math.floor(d.y / CH);
      ccx = ccx < 0 ? 0 : ccx >= dCW ? dCW - 1 : ccx;
      ccy = ccy < 0 ? 0 : ccy >= dCH ? dCH - 1 : ccy;
      chunkOf[i] = ccy * dCW + ccx;
      counts[chunkOf[i] + 1]++;
      if (id === undefined) {
        dFrame[i] = -1;
        warnMissing(d.frame);
        continue;
      }
      dFrame[i] = id;
      const b = id * 6, w = fr[b + 2], h = fr[b + 3], ax = fr[b + 4];
      if (w > decoMaxW)
        decoMaxW = w;
      if (h > decoMaxH)
        decoMaxH = h;
      const meta = atlas.meta ? atlas.meta[d.frame] : undefined;
      let fw = d.fw !== undefined ? d.fw : 0, fh = d.fh !== undefined ? d.fh : 0;
      if (meta && meta.footprint) {
        if (!fw)
          fw = meta.footprint[0];
        if (!fh)
          fh = meta.footprint[1];
      }
      if (!fw)
        fw = 1;
      if (!fh)
        fh = 1;
      if (d.flipX) {
        const t = fw;
        fw = fh;
        fh = t;
      }
      const ml = meta ? meta.light : undefined;
      if (ml && typeof ml === "object" && ml.radius > 0)
        decoLights.push({ i, l: ml });
      if (fw <= 1 && fh <= 1) {
        slices.push(0, w, d.x + d.y);
      } else {
        const x1 = d.x + fw * 0.5, y1 = d.y + fh * 0.5, x0 = d.x - fw * 0.5, y0 = d.y - fh * 0.5;
        const uA = d.x - d.y, uMin = x0 - y1, uMax = x1 - y0;
        dFront[i] = x1 + y1;
        const kMin = Math.floor(-ax / 16), kMax = Math.ceil((w - ax) / 16);
        for (let k = kMin;k < kMax; k++) {
          let c0 = ax + k * 16, c1 = c0 + 16;
          if (c0 < 0)
            c0 = 0;
          if (c1 > w)
            c1 = w;
          if (c1 <= c0)
            continue;
          let um = ((c0 + c1) * 0.5 - ax) / 16;
          if (d.flipX)
            um = -um;
          let u = uA + um;
          u = u < uMin ? uMin : u > uMax ? uMax : u;
          const depth = Math.min(2 * x1 - u, 2 * y1 + u) - 0.3;
          slices.push(c0, c1 - c0, depth);
        }
      }
    }
    dSlice[n] = slices.length / 3;
    slF = new Float32Array(slices);
    for (let i = 0;i < dCW * dCH; i++)
      counts[i + 1] += counts[i];
    dChunkStart = counts.slice();
    dChunkItems = new Int32Array(n);
    for (let i = 0;i < n; i++)
      dChunkItems[counts[chunkOf[i]]++] = i;
  }
  function pushDecos() {
    const a = area;
    if (!a)
      return;
    if (a.decoVersion !== decoVersion || (a.decos ? a.decos.length : 0) !== decoN)
      buildDecoIndex();
    if (decoN === 0)
      return;
    let np = 0;
    const pl = G.players;
    if (pl)
      for (let i = 0;i < pl.length && np < 8; i++) {
        const p = pl[i];
        if (!p || p.hidden || p.remove)
          continue;
        plX[np] = (p.x - p.y) * HALF_W;
        plY[np] = (p.x + p.y) * HALF_H - p.z * Z_PX;
        plD[np] = p.x + p.y;
        np++;
      }
    const fadeK = Math.min(1, frameDt * 9);
    const vx0 = camSX - decoMaxW, vx1 = camSX + viewW + decoMaxW, vy0 = camSY - 24, vy1 = camSY + viewH + decoMaxH;
    const wx0 = (vx0 / 16 + vy0 / 8) * 0.5, wx1 = (vx1 / 16 + vy1 / 8) * 0.5;
    const wy0 = (vy0 / 8 - vx1 / 16) * 0.5, wy1 = (vy1 / 8 - vx0 / 16) * 0.5;
    const cx0 = Math.max(0, Math.floor(wx0 / CH)), cx1 = Math.min(dCW - 1, Math.floor(wx1 / CH));
    const cy0 = Math.max(0, Math.floor(wy0 / CH)), cy1 = Math.min(dCH - 1, Math.floor(wy1 / CH));
    const vr = camSX + viewW, vb = camSY + viewH;
    for (let cy = cy0;cy <= cy1; cy++) {
      for (let cx = cx0;cx <= cx1; cx++) {
        const ci = cy * dCW + cx;
        for (let q = dChunkStart[ci], qe = dChunkStart[ci + 1];q < qe; q++) {
          const i = dChunkItems[q];
          const id = dFrame[i];
          if (id < 0)
            continue;
          const b = id * 6, w = fr[b + 2], h = fr[b + 3], ax = fr[b + 4], ay = fr[b + 5];
          const sx = dSX[i], sy = dSY[i], fl = dFlags[i];
          const flip = fl & 1;
          const left = flip ? sx - (w - ax) : sx - ax, top = sy - ay;
          if (left > vr + 3 || left + w < camSX - 3 || top > vb || top + h < camSY)
            continue;
          let alpha = 1;
          if (fl & 4) {
            let behind = false;
            for (let k = 0;k < np; k++) {
              if (plD[k] < dFront[i] && plX[k] > left + 2 && plX[k] < left + w - 2 && plY[k] > top + 6 && plY[k] - 26 < top + h - 10) {
                behind = true;
                break;
              }
            }
            const target = behind ? FADE_ALPHA : 1;
            alpha = dAlpha[i] += (target - dAlpha[i]) * fadeK;
            if (alpha > 0.995)
              alpha = 1;
          }
          const tint = packColor(dTint[i], a255(alpha));
          const sway = fl & 2 ? 1 : 0;
          const z = dZ[i];
          for (let s = dSlice[i], se = dSlice[i + 1];s < se; s++) {
            if (nSprites >= MAX_SPRITES)
              return;
            const c0 = slF[s * 3], cw = slF[s * 3 + 1];
            put(stF, stU, nSprites, sx, sy, cw, h, fr[b] + c0, fr[b + 1], ax - c0, ay, 1, 0, sway, 0, tint, 0, 0, flip << 8);
            keys[nSprites++] = sortKey(slF[s * 3 + 2], z);
          }
        }
      }
    }
    for (let i = 0;i < decoLights.length; i++) {
      const dl = decoLights[i], { i: k, l } = dl;
      light(dX[k], dY[k], dZ[k] + (l.z || 0), l.radius, l.color, l.intensity);
    }
  }
  function uploadFog(force) {
    const a = area;
    if (!a)
      return;
    const { w, h } = a;
    if (!fogTex || fogW !== w || fogH !== h) {
      if (fogTex)
        gl.deleteTexture(fogTex);
      fogTex = mkTex(0, 0, gl.LINEAR);
      fogW = w;
      fogH = h;
      fogStage = new Uint8Array(w * h);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, fogStage);
      force = true;
    }
    if (!force && time - lastFogUpload < 0.1 && time >= lastFogUpload)
      return;
    lastFogUpload = time;
    const fog = a.fog, n = w * h;
    if (fog && fog.length >= n) {
      for (let i = 0;i < n; i++) {
        const v = fog[i];
        fogStage[i] = v <= 0 ? 0 : v >= 1 ? 255 : v * 255 + 0.5 | 0;
      }
    } else
      fogStage.fill(0);
    gl.bindTexture(gl.TEXTURE_2D, fogTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.UNSIGNED_BYTE, fogStage);
  }
  function setArea(a) {
    area = a;
    tilesVersion = a.tilesVersion;
    decoVersion = -1;
    chunkMap.clear();
    for (let i = 0;i < chunkPool.length; i++) {
      chunkPool[i].valid = false;
      chunkPool[i].key = -1 - i;
      chunkPool[i].used = 0;
    }
    dAlpha = new Float32Array(0);
    if (!ready)
      return;
    buildTileTables();
    buildDecoIndex();
    if (!lost)
      uploadFog(true);
  }
  function begin(cam, e) {
    if (resizePending)
      resize();
    env = e || env;
    const now = performance.now() / 1000;
    frameDt = lastTime > 0 ? Math.min(0.1, Math.max(0, now - lastTime)) : 0;
    lastTime = now;
    time = now % 4096;
    frameNo++;
    zoom = cam.zoom > 1 ? cam.zoom : 1;
    camOX = (cam.x - cam.y) * HALF_W - viewW * 0.5;
    camOY = (cam.x + cam.y) * HALF_H - cam.z * Z_PX - viewH * 0.5;
    camSX = Math.floor(camOX);
    camSY = Math.floor(camOY);
    nSprites = nOv = nText = nDecals = nLights = 0;
    flashAlpha = 0;
    const tr = env.weather === "rain" ? 1 : 0, tm = env.weather === "mist" ? 1 : 0;
    const k = Math.min(1, frameDt * 1.5);
    rainAmt += (tr - rainAmt) * k;
    mistAmt += (tm - mistAmt) * k;
    if (lastTime === now && frameNo === 1) {
      rainAmt = tr;
      mistAmt = tm;
    }
    pushDecos();
  }
  function sortSprites(n) {
    cnt.fill(0);
    for (let i = 0;i < n; i++)
      cnt[keys[i] & 4095]++;
    let sum = 0;
    for (let i = 0;i < 4096; i++) {
      const c = cnt[i];
      cnt[i] = sum;
      sum += c;
    }
    for (let i = 0;i < n; i++)
      idxA[cnt[keys[i] & 4095]++] = i;
    cnt.fill(0);
    for (let i = 0;i < n; i++)
      cnt[keys[i] >>> 12]++;
    sum = 0;
    for (let i = 0;i < 4096; i++) {
      const c = cnt[i];
      cnt[i] = sum;
      sum += c;
    }
    for (let j = 0;j < n; j++) {
      const i = idxA[j];
      idxB[cnt[keys[i] >>> 12]++] = i;
    }
    for (let j = 0;j < n; j++) {
      const s = idxB[j] * INST, d = j * INST;
      for (let k = 0;k < INST; k++)
        soU[d + k] = stU[s + k];
    }
  }
  function spriteUniforms(cx, cy) {
    gl.useProgram(spriteProg.p);
    gl.uniform2f(spriteProg.u.u_cam, cx, cy);
    gl.uniform2f(spriteProg.u.u_view, tw, th);
    gl.uniform1f(spriteProg.u.u_time, time);
    gl.uniform1f(spriteProg.u.u_wind, env.wind);
    gl.uniform1i(spriteProg.u.u_tex, 0);
    gl.activeTexture(gl.TEXTURE0);
  }
  function end() {
    statSprites = nSprites;
    if (lost || !ready || gl.isContextLost()) {
      statDraws = 0;
      return;
    }
    if (!sceneTex)
      allocTargets();
    draws = 0;
    gl.disable(gl.BLEND);
    if (area) {
      updateChunks();
      uploadFog(false);
    } else
      nVis = 0;
    const camX = camSX - MARGIN, camY = camSY - MARGIN;
    const bx = (camX % 4 + 4) % 4, by = (camY % 4 + 4) % 4;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFbo);
    gl.viewport(0, 0, tw, th);
    gl.clearBufferfv(gl.COLOR, 0, CLEAR_SCENE);
    gl.clearBufferfv(gl.COLOR, 1, CLEAR_ZERO);
    gl.enable(gl.BLEND);
    if (nVis > 0) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(blitProg.p);
      gl.uniform2f(blitProg.u.u_view, tw, th);
      gl.uniform1i(blitProg.u.u_tex, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(quadVAO);
      for (let i = 0;i < nVis; i++) {
        const c = vis[i];
        gl.bindTexture(gl.TEXTURE_2D, c.tex);
        gl.uniform4f(blitProg.u.u_rect, (c.cx - c.cy - 1) * 256 - CH_PAD - camX, (c.cx + c.cy) * 128 - CH_PAD - camY, CH_W, CH_H);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        draws++;
      }
    }
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (nDecals > 0) {
      gl.useProgram(decalProg.p);
      gl.uniform2f(decalProg.u.u_cam, camX, camY);
      gl.uniform2f(decalProg.u.u_view, tw, th);
      gl.uniform2i(decalProg.u.u_bayerOff, bx, (4 - by) % 4);
      gl.bindVertexArray(decalVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, decalBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dcF, 0, nDecals * 16);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nDecals);
      draws++;
    }
    if (nSprites > 0) {
      sortSprites(nSprites);
      spriteUniforms(camX, camY);
      gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.bindVertexArray(worldVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, worldBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, soF, 0, nSprites * INST);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nSprites);
      draws++;
    }
    const amb = env.ambient;
    const ar = (amb >>> 16 & 255) / 255, ag = (amb >>> 8 & 255) / 255, ab = (amb & 255) / 255;
    gl.bindFramebuffer(gl.FRAMEBUFFER, lightFbo);
    gl.clearColor(ar * 0.5, ag * 0.5, ab * 0.5, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (nLights > 0) {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(lightProg.p);
      gl.uniform2f(lightProg.u.u_cam, camX, camY);
      gl.uniform2f(lightProg.u.u_view, tw, th);
      gl.uniform2i(lightProg.u.u_bayerOff, bx, (4 - by) % 4);
      gl.bindVertexArray(lightVAO);
      gl.bindBuffer(gl.ARRAY_BUFFER, lightBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, ltF, 0, nLights * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nLights);
      draws++;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, finalFbo);
    gl.disable(gl.BLEND);
    gl.useProgram(compProg.p);
    const cu = compProg.u;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, emisTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, lightTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, area && fogTex ? fogTex : lightTex);
    gl.uniform1i(cu.u_scene, 0);
    gl.uniform1i(cu.u_emis, 1);
    gl.uniform1i(cu.u_light, 2);
    gl.uniform1i(cu.u_fog, 3);
    gl.uniform2f(cu.u_size, tw, th);
    gl.uniform2f(cu.u_origin, camX, camY);
    if (area && fogTex)
      gl.uniform2f(cu.u_area, area.w, area.h);
    else
      gl.uniform2f(cu.u_area, 0, 0);
    gl.uniform3f(cu.u_ambient, ar, ag, ab);
    const fc = env.fogColor;
    gl.uniform3f(cu.u_fogColor, (fc >>> 16 & 255) / 255, (fc >>> 8 & 255) / 255, (fc & 255) / 255);
    gl.uniform1f(cu.u_time, time);
    gl.uniform1f(cu.u_gloam, env.gloam);
    gl.uniform1f(cu.u_mist, mistAmt);
    gl.uniform1f(cu.u_rain, rainAmt);
    gl.uniform1f(cu.u_wind, env.wind);
    gl.uniform4f(cu.u_flash, (flashColor >>> 16 & 255) / 255, (flashColor >>> 8 & 255) / 255, (flashColor & 255) / 255, flashAlpha);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    draws++;
    gl.activeTexture(gl.TEXTURE0);
    if (nOv > 0 || nText > 0) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (nOv > 0) {
        spriteUniforms(-MARGIN, -MARGIN);
        gl.bindTexture(gl.TEXTURE_2D, atlasTex);
        gl.bindVertexArray(ovVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, ovBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, ovF, 0, nOv * INST);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nOv);
        draws++;
      }
      if (nText > 0) {
        spriteUniforms(camX, camY);
        gl.bindTexture(gl.TEXTURE_2D, fontTex);
        gl.bindVertexArray(textVAO);
        gl.bindBuffer(gl.ARRAY_BUFFER, textBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, txF, 0, nText * INST);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nText);
        draws++;
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, devW, devH);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(blitProg.p);
    gl.uniform2f(blitProg.u.u_view, devW, devH);
    gl.uniform1i(blitProg.u.u_tex, 0);
    gl.bindTexture(gl.TEXTURE_2D, finalTex);
    const s = scale * zoom;
    const offX = Math.floor((devW - viewW * scale) / 2), offY = Math.floor((devH - viewH * scale) / 2);
    let rx = offX - (MARGIN + (camOX - camSX)) * scale, ry = offY - (MARGIN + (camOY - camSY)) * scale;
    if (zoom !== 1) {
      rx = devW * 0.5 + (rx - devW * 0.5) * zoom;
      ry = devH * 0.5 + (ry - devH * 0.5) * zoom;
    }
    gl.uniform4f(blitProg.u.u_rect, Math.round(rx), Math.round(ry), tw * s, th * s);
    gl.bindVertexArray(quadVAO);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    draws++;
    gl.bindVertexArray(null);
    statDraws = draws;
  }
  function screenToWorld(cssX, cssY, out) {
    let dx = cssX * (devW / cssW), dy = cssY * (devH / cssH);
    if (zoom !== 1) {
      dx = devW * 0.5 + (dx - devW * 0.5) / zoom;
      dy = devH * 0.5 + (dy - devH * 0.5) / zoom;
    }
    const offX = Math.floor((devW - viewW * scale) / 2), offY = Math.floor((devH - viewH * scale) / 2);
    const sx = camOX + (dx - offX) / scale, sy = camOY + (dy - offY) / scale;
    out.x = (sx / HALF_W + sy / HALF_H) * 0.5;
    out.y = (sy / HALF_H - sx / HALF_W) * 0.5;
    return out;
  }
  function worldToScreen(x, y, z, out) {
    const sx = (x - y) * HALF_W, sy = (x + y) * HALF_H - z * Z_PX;
    const offX = Math.floor((devW - viewW * scale) / 2), offY = Math.floor((devH - viewH * scale) / 2);
    let dx = offX + (sx - camOX) * scale, dy = offY + (sy - camOY) * scale;
    if (zoom !== 1) {
      dx = devW * 0.5 + (dx - devW * 0.5) * zoom;
      dy = devH * 0.5 + (dy - devH * 0.5) * zoom;
    }
    out.x = dx * (cssW / devW);
    out.y = dy * (cssH / devH);
    return out;
  }
  const CLEAR_SCENE = new Float32Array([0, 0, 0, 1]);
  const CLEAR_ZERO = new Float32Array([0, 0, 0, 0]);
  function init(cv, at, img) {
    canvas = cv;
    atlas = at;
    atlasImage = img;
    const lowLatency = !!(G.settings && G.settings.lowLatency);
    const ctx = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
      desynchronized: lowLatency,
      preserveDrawingBuffer: lowLatency
    });
    if (!ctx)
      throw new Error("WebGL2 is not available in this browser.");
    gl = ctx;
    buildFrames();
    const haveSilk = (() => {
      try {
        return !!document.fonts && document.fonts.check("8px Silkscreen");
      } catch {
        return false;
      }
    })();
    font = buildFont(haveSilk ? "Silkscreen, monospace" : "monospace");
    initGL();
    ready = true;
    canvas.addEventListener("webglcontextlost", (ev) => {
      ev.preventDefault();
      lost = true;
    });
    canvas.addEventListener("webglcontextrestored", () => {
      try {
        initGL();
        lost = false;
        resize();
        if (area) {
          const a = area;
          setArea(a);
        }
      } catch (err) {
        console.error("[gloamwick] could not restore the WebGL context", err);
      }
    });
    waitForPixelFont(1500).then((ok) => {
      if (!ok || font.family.startsWith("Silkscreen"))
        return;
      font = buildFont("Silkscreen, monospace");
      if (lost || gl.isContextLost())
        return;
      gl.bindTexture(gl.TEXTURE_2D, fontTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, font.canvas);
    });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver((entries) => {
        const en = entries[entries.length - 1];
        const dp = en.devicePixelContentBoxSize;
        const cb = en.contentBoxSize && en.contentBoxSize[0];
        const cw = cb ? cb.inlineSize : en.contentRect.width, chh = cb ? cb.blockSize : en.contentRect.height;
        if (cw > 0 && chh > 0) {
          cssW = cw;
          cssH = chh;
        }
        if (dp && dp[0]) {
          observedW = Math.max(1, Math.round(dp[0].inlineSize));
          observedH = Math.max(1, Math.round(dp[0].blockSize));
        } else {
          const dpr = window.devicePixelRatio || 1;
          observedW = Math.max(1, Math.round(cw * dpr));
          observedH = Math.max(1, Math.round(chh * dpr));
        }
        resizePending = true;
      });
      try {
        ro.observe(canvas, { box: "device-pixel-content-box" });
      } catch {
        ro.observe(canvas, { box: "content-box" });
      }
    }
    window.addEventListener("resize", () => {
      resizePending = true;
    });
    resize();
    if (area) {
      const a = area;
      setArea(a);
    }
  }
  const api = {
    init,
    resize,
    get viewW() {
      return viewW;
    },
    get viewH() {
      return viewH;
    },
    get scale() {
      return scale;
    },
    get deviceW() {
      return devW;
    },
    get deviceH() {
      return devH;
    },
    setArea,
    begin,
    sprite,
    decal,
    light,
    text,
    screenSprite,
    end,
    screenToWorld,
    worldToScreen,
    hasFrame(name) {
      return frameIds.has(name);
    },
    frameSize(name) {
      let s = sizeCache.get(name);
      if (s)
        return s;
      const id = frameIds.get(name);
      if (id === undefined)
        return null;
      s = [fr[id * 6 + 2], fr[id * 6 + 3]];
      sizeCache.set(name, s);
      return s;
    },
    debugStats() {
      return { sprites: statSprites, draws: statDraws };
    },
    frameId,
    spriteId,
    dot,
    crescent,
    textWidth,
    overlay(color, alpha) {
      if (alpha > flashAlpha) {
        flashColor = color;
        flashAlpha = alpha > 1 ? 1 : alpha;
      }
    }
  };
  return api;
}
// ../../../src/render/fx.ts
var MAXP = 2048;
var PS = 12;
var MAX_SLASH = 32;
var MAX_TEXT2 = 48;
var MAX_TELE = 48;
var K_SPARK = 0;
var K_BLOOD = 1;
var K_DUST = 2;
var K_EMBER = 3;
var K_SMOKE = 4;
var K_LEAF = 5;
var K_SPLASH = 6;
var K_WAX = 7;
var K_GLOAM = 8;
var K_LIGHT = 9;
var K_SHARD = 10;
var K_HEART = 11;
var K_NOTE = 12;
var K_STAR = 13;
var K_FEATHER = 14;
var K_BUBBLE = 15;
var KIND_INDEX = {
  spark: K_SPARK,
  blood: K_BLOOD,
  dust: K_DUST,
  ember: K_EMBER,
  smoke: K_SMOKE,
  leaf: K_LEAF,
  splash: K_SPLASH,
  wax: K_WAX,
  gloam: K_GLOAM,
  light: K_LIGHT,
  shard: K_SHARD,
  heart: K_HEART,
  note: K_NOTE,
  star: K_STAR,
  feather: K_FEATHER,
  bubble: K_BUBBLE
};
var KIND_NAMES = [
  "spark",
  "blood",
  "dust",
  "ember",
  "smoke",
  "leaf",
  "splash",
  "wax",
  "gloam",
  "light",
  "shard",
  "heart",
  "note",
  "star",
  "feather",
  "bubble"
];
var KINDS = [
  { speed: 5.2, up: 3, life: 0.34, grav: 11, drag: 2.2, size: 1, colors: [16769162, 16099643, 15919826], emissive: true, ground: 2 },
  { speed: 2.6, up: 2.6, life: 0.75, grav: 13, drag: 1.4, size: 2, colors: [9379635, 13056062, 5641258], emissive: false, ground: 1 },
  { speed: 1.3, up: 0.5, life: 0.5, grav: -0.5, drag: 4.5, size: 2, colors: [10259072, 7559238, 13615272], emissive: false, ground: 0 },
  { speed: 0.6, up: 1.3, life: 1.5, grav: -0.9, drag: 1.1, size: 1, colors: [16099643, 14577436, 16769162], emissive: true, ground: 0 },
  { speed: 0.4, up: 0.9, life: 1.4, grav: -0.6, drag: 1.3, size: 2, colors: [3421258, 5593712, 2499638], emissive: false, ground: 0 },
  { speed: 1.2, up: 1.4, life: 1.9, grav: 2.4, drag: 2.6, size: 2, colors: [5210178, 3103285, 8824916, 9257756], emissive: false, ground: 1 },
  { speed: 2.2, up: 3.6, life: 0.5, grav: 13, drag: 1, size: 2, colors: [8042696, 3833512, 14939377], emissive: false, ground: 0 },
  { speed: 1.4, up: 2.4, life: 0.95, grav: 11, drag: 1, size: 2, colors: [15919826, 16244858, 13615272], emissive: false, ground: 1 },
  { speed: 0.7, up: 0.7, life: 1.25, grav: -0.5, drag: 1.6, size: 2, colors: [8018864, 4798077, 12032736], emissive: false, ground: 0 },
  { speed: 0.5, up: 0.8, life: 1, grav: -0.7, drag: 2, size: 1, colors: [16769162, 15919826, 16244858], emissive: true, ground: 0 },
  { speed: 4, up: 3.2, life: 0.75, grav: 15, drag: 0.8, size: 2, colors: [8489376, 11910345, 5593712], emissive: false, ground: 2 },
  { speed: 0.3, up: 1.1, life: 1.25, grav: -0.25, drag: 2, size: 1, colors: [15691354, 13996974], emissive: true, ground: 0 },
  { speed: 0.35, up: 1, life: 1.3, grav: -0.2, drag: 2, size: 1, colors: [16244858, 14939377, 8042696], emissive: true, ground: 0 },
  { speed: 2, up: 1.6, life: 0.6, grav: 0, drag: 3.2, size: 1, colors: [15919826, 16244858, 16769162], emissive: true, ground: 0 },
  { speed: 1, up: 1.6, life: 2.1, grav: 1.7, drag: 3, size: 2, colors: [15919826, 13615272, 11910345], emissive: false, ground: 1 },
  { speed: 0.4, up: 1, life: 1, grav: -1.3, drag: 2.2, size: 2, colors: [8042696, 10472403, 3833512], emissive: false, ground: 0 }
];
var rs = 2654435769;
function rnd() {
  rs ^= rs << 13;
  rs >>>= 0;
  rs ^= rs >>> 17;
  rs ^= rs << 5;
  rs >>>= 0;
  return rs / 4294967296;
}
function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function smoothNoise(t, seed) {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return (hash1(i + seed) * (1 - u) + hash1(i + 1 + seed) * u) * 2 - 1;
}
function createFx() {
  const pf = new Float32Array(MAXP * PS), pColor = new Uint32Array(MAXP), pKind = new Uint8Array(MAXP), pFrame = new Int32Array(MAXP);
  let pn = 0;
  const sf = new Float32Array(MAX_SLASH * 8), sColor = new Uint32Array(MAX_SLASH);
  let sn = 0;
  const tStr = new Array(MAX_TEXT2).fill("");
  const tf = new Float32Array(MAX_TEXT2 * 7), tColor = new Uint32Array(MAX_TEXT2), tBig = new Uint8Array(MAX_TEXT2);
  let tn = 0;
  const gf = new Float32Array(MAX_TELE * 10), gColor = new Uint32Array(MAX_TELE), gShape = new Uint8Array(MAX_TELE);
  const gFollow = new Array(MAX_TELE).fill(null);
  const gHas = new Uint8Array(MAX_TELE);
  let gn = 0;
  const SHAPES = ["circle", "ring", "cone", "rect", "line"];
  const dp = { color: 0, alpha: 1 };
  const topt = { alpha: 1, scale: 1, outline: true, align: "center" };
  let trauma = 0, kickX = 0, kickY = 0, shakeT = 0, shakeX = 0, shakeY = 0;
  let flColor = 0, flAlpha = 0, flDur = 0, flT = 0;
  let clock = 0;
  let framesFor = null;
  const kindFrame = new Int32Array(KINDS.length).fill(-1);
  function localPlayers() {
    let n = 0;
    const pl = G.players;
    if (pl)
      for (let i = 0;i < pl.length; i++) {
        const p = pl[i].player;
        if (p && p.local)
          n++;
      }
    return n < 1 ? 1 : n;
  }
  function update(dt) {
    if (dt <= 0)
      return;
    clock += dt;
    for (let i = 0;i < pn; ) {
      const o = i * PS;
      const life = pf[o + 6] - dt;
      if (life <= 0) {
        pn--;
        if (i !== pn) {
          pf.copyWithin(o, pn * PS, pn * PS + PS);
          pColor[i] = pColor[pn];
          pKind[i] = pKind[pn];
          pFrame[i] = pFrame[pn];
        }
        continue;
      }
      pf[o + 6] = life;
      const kind = pKind[i], seed = pf[o + 9];
      const drag = Math.max(0, 1 - pf[o + 11] * dt);
      let vx = pf[o + 3] * drag, vy = pf[o + 4] * drag, vz = pf[o + 5] - pf[o + 10] * dt;
      if (kind === K_LEAF || kind === K_FEATHER) {
        const s = Math.sin(clock * (kind === K_LEAF ? 5.5 : 3.4) + seed * 40) * (kind === K_LEAF ? 0.9 : 1.3);
        vx += s * dt * 2.2;
        vy -= s * dt * 2.2;
        if (vz < -0.8)
          vz = -0.8;
      } else if (kind === K_EMBER || kind === K_GLOAM || kind === K_LIGHT || kind === K_HEART || kind === K_NOTE || kind === K_BUBBLE || kind === K_SMOKE) {
        const s = Math.sin(clock * 3.1 + seed * 50) * 0.55;
        vx += s * dt;
        vy -= s * dt;
        vz *= Math.max(0, 1 - 1.2 * dt);
        if (vz > 1.6)
          vz = 1.6;
      }
      let z = pf[o + 2] + vz * dt;
      if (z <= 0 && vz < 0) {
        const g = KINDS[kind].ground;
        z = 0;
        if (g === 2 && vz < -1.2) {
          vz = -vz * 0.38;
          vx *= 0.55;
          vy *= 0.55;
        } else if (g === 1) {
          vz = 0;
          vx = 0;
          vy = 0;
          pf[o + 10] = 0;
        } else if (g === 0 && pf[o + 10] > 0) {
          pf[o + 6] = Math.min(pf[o + 6], 0.05);
          vz = 0;
        } else {
          vz = 0;
          vx *= 0.5;
          vy *= 0.5;
        }
      }
      pf[o] += vx * dt;
      pf[o + 1] += vy * dt;
      pf[o + 2] = z;
      pf[o + 3] = vx;
      pf[o + 4] = vy;
      pf[o + 5] = vz;
      i++;
    }
    for (let i = 0;i < sn; ) {
      const o = i * 8;
      sf[o + 6] -= dt;
      if (sf[o + 6] <= 0) {
        sn--;
        if (i !== sn) {
          sf.copyWithin(o, sn * 8, sn * 8 + 8);
          sColor[i] = sColor[sn];
        }
        continue;
      }
      i++;
    }
    for (let i = 0;i < tn; ) {
      const o = i * 7;
      tf[o + 3] -= dt;
      if (tf[o + 3] <= 0) {
        tn--;
        if (i !== tn) {
          tf.copyWithin(o, tn * 7, tn * 7 + 7);
          tColor[i] = tColor[tn];
          tBig[i] = tBig[tn];
          tStr[i] = tStr[tn];
        }
        tStr[tn] = "";
        continue;
      }
      i++;
    }
    for (let i = 0;i < gn; ) {
      const o = i * 10;
      gf[o + 8] += dt;
      const f = gFollow[i];
      if (f) {
        if (f.remove || f.dead)
          gf[o + 8] = gf[o + 9] + 1;
        else {
          gf[o] = f.x;
          gf[o + 1] = f.y;
        }
      }
      if (gf[o + 8] >= gf[o + 9] + 0.07) {
        gn--;
        if (i !== gn) {
          gf.copyWithin(o, gn * 10, gn * 10 + 10);
          gColor[i] = gColor[gn];
          gShape[i] = gShape[gn];
          gFollow[i] = gFollow[gn];
          gHas[i] = gHas[gn];
        }
        gFollow[gn] = null;
        continue;
      }
      i++;
    }
    if (trauma > 0 || kickX !== 0 || kickY !== 0) {
      trauma = Math.max(0, trauma - 1.6 * dt);
      shakeT += dt * 31;
      const amt = trauma * trauma * (G.settings ? G.settings.shake : 1);
      const kd = Math.exp(-dt * 16);
      kickX *= kd;
      kickY *= kd;
      if (Math.abs(kickX) < 0.02)
        kickX = 0;
      if (Math.abs(kickY) < 0.02)
        kickY = 0;
      shakeX = smoothNoise(shakeT, 11.3) * 5.5 * amt + kickX;
      shakeY = smoothNoise(shakeT, 47.9) * 4.5 * amt + kickY;
    } else {
      shakeX = 0;
      shakeY = 0;
    }
    if (flT > 0)
      flT = Math.max(0, flT - dt);
  }
  function shake(t, dirX, dirY) {
    const k = 1 / Math.sqrt(localPlayers());
    trauma = Math.min(1, trauma + t * k);
    if (dirX !== undefined && dirY !== undefined && (dirX !== 0 || dirY !== 0)) {
      const u = (dirX - dirY) * 2, v = dirX + dirY, m = Math.hypot(u, v) || 1;
      const amp = Math.min(1, t) * 5 * k * (G.settings ? G.settings.shake : 1);
      kickX += u / m * amp;
      kickY += v / m * amp;
      const km = Math.hypot(kickX, kickY);
      if (km > 7) {
        kickX *= 7 / km;
        kickY *= 7 / km;
      }
    }
  }
  function burst(kind, x, y, z, n, opts) {
    const ki = KIND_INDEX[kind];
    if (ki === undefined)
      return;
    const def = KINDS[ki];
    const speed = opts && opts.speed !== undefined ? opts.speed : def.speed;
    const up = opts && opts.up !== undefined ? opts.up : def.up;
    const life = opts && opts.life !== undefined ? opts.life : def.life;
    const size = opts && opts.size !== undefined ? opts.size : def.size;
    const hasDir = !!opts && opts.dirX !== undefined && opts.dirY !== undefined && (opts.dirX !== 0 || opts.dirY !== 0);
    const base = hasDir ? Math.atan2(opts.dirY, opts.dirX) : 0;
    const spread = opts && opts.spread !== undefined ? opts.spread : hasDir ? 1.1 : Math.PI * 2;
    for (let j = 0;j < n; j++) {
      let i = pn;
      if (pn < MAXP)
        pn++;
      else
        i = rnd() * MAXP | 0;
      const o = i * PS;
      const a = base + (rnd() - 0.5) * spread;
      const sp = speed * (0.35 + 0.65 * rnd());
      pf[o] = x + (rnd() - 0.5) * 0.12;
      pf[o + 1] = y + (rnd() - 0.5) * 0.12;
      pf[o + 2] = z < 0 ? 0 : z;
      pf[o + 3] = Math.cos(a) * sp;
      pf[o + 4] = Math.sin(a) * sp;
      pf[o + 5] = up * (0.4 + 0.6 * rnd());
      const l = life * (0.6 + 0.4 * rnd());
      pf[o + 6] = l;
      pf[o + 7] = l;
      pf[o + 8] = size;
      pf[o + 9] = rnd();
      pf[o + 10] = def.grav;
      pf[o + 11] = def.drag;
      pColor[i] = opts && opts.color !== undefined ? opts.color : def.colors[rnd() * def.colors.length | 0];
      pKind[i] = ki;
      pFrame[i] = kindFrame[ki];
    }
  }
  function slash(x, y, z, angle, arc, range, color, life) {
    let i = sn;
    if (sn < MAX_SLASH)
      sn++;
    else
      i = 0;
    const o = i * 8, l = life !== undefined && life > 0 ? life : 0.12;
    sf[o] = x;
    sf[o + 1] = y;
    sf[o + 2] = z;
    sf[o + 3] = angle;
    sf[o + 4] = arc;
    sf[o + 5] = range;
    sf[o + 6] = l;
    sf[o + 7] = l;
    sColor[i] = color;
  }
  function floatText(str, x, y, z, color, opts) {
    let i = tn;
    if (tn < MAX_TEXT2)
      tn++;
    else {
      let best = 0, bl = Infinity;
      for (let k = 0;k < MAX_TEXT2; k++)
        if (tf[k * 7 + 3] < bl) {
          bl = tf[k * 7 + 3];
          best = k;
        }
      i = best;
    }
    const o = i * 7, l = opts && opts.life !== undefined ? opts.life : 0.9;
    tStr[i] = str;
    tf[o] = x;
    tf[o + 1] = y;
    tf[o + 2] = z;
    tf[o + 3] = l;
    tf[o + 4] = l;
    tf[o + 5] = (rnd() - 0.5) * 0.5;
    tf[o + 6] = 0;
    tColor[i] = color;
    tBig[i] = opts && opts.big ? 1 : 0;
  }
  function telegraph(shape, x, y, p, dur, follow) {
    let i = gn;
    if (gn < MAX_TELE)
      gn++;
    else
      i = 0;
    const o = i * 10;
    gf[o] = x;
    gf[o + 1] = y;
    gf[o + 2] = p.r !== undefined ? p.r : 0;
    gf[o + 3] = p.r2 !== undefined ? p.r2 : 0;
    gf[o + 4] = p.angle !== undefined ? p.angle : 0;
    gf[o + 5] = p.arc !== undefined ? p.arc : 0;
    gf[o + 6] = p.len !== undefined ? p.len : 0;
    gf[o + 7] = p.width !== undefined ? p.width : 0;
    gf[o + 8] = 0;
    gf[o + 9] = dur > 0.01 ? dur : 0.01;
    gHas[i] = (p.r !== undefined ? 1 : 0) | (p.r2 !== undefined ? 2 : 0) | (p.arc !== undefined ? 4 : 0) | (p.len !== undefined ? 8 : 0) | (p.width !== undefined ? 16 : 0);
    gColor[i] = p.color !== undefined ? p.color : 13056062;
    gShape[i] = shape === "circle" ? 0 : shape === "ring" ? 1 : shape === "cone" ? 2 : shape === "rect" ? 3 : 4;
    gFollow[i] = follow || null;
  }
  function screenFlash(color, alpha, dur) {
    flColor = color;
    flAlpha = alpha;
    flDur = dur > 0.01 ? dur : 0.01;
    flT = flDur;
  }
  function resolveFrames(rx) {
    framesFor = G.atlas;
    for (let k = 0;k < KINDS.length; k++) {
      const name = KIND_NAMES[k];
      let id = -1;
      if (rx.hasFrame(`fx/${name}`))
        id = rx.frameId(`fx/${name}`);
      else if (rx.hasFrame(`fx_${name}`))
        id = rx.frameId(`fx_${name}`);
      else if (rx.hasFrame(`fx/${name}/0`))
        id = rx.frameId(`fx/${name}/0`);
      kindFrame[k] = id;
    }
  }
  const sopt = { alpha: 1, tint: 16777215, emissive: false, depthBias: 0.2, scale: 1 };
  function draw(r) {
    const rx = r;
    if (!rx.dot)
      return;
    if (framesFor !== G.atlas)
      resolveFrames(rx);
    for (let i = 0;i < gn; i++) {
      const o = i * 10, h = gHas[i];
      const t = gf[o + 8], dur = gf[o + 9];
      const fill = t >= dur ? 1 : t / dur;
      dp.r = h & 1 ? gf[o + 2] : undefined;
      dp.r2 = h & 2 ? gf[o + 3] : undefined;
      dp.angle = gf[o + 4];
      dp.arc = h & 4 ? gf[o + 5] : undefined;
      dp.len = h & 8 ? gf[o + 6] : undefined;
      dp.width = h & 16 ? gf[o + 7] : undefined;
      dp.color = gColor[i];
      dp.fill = fill;
      dp.alpha = t >= dur ? 1 : Math.min(1, t / 0.08) * (0.62 + 0.14 * Math.sin(clock * 14 + i));
      rx.decal(SHAPES[gShape[i]], gf[o], gf[o + 1], dp);
    }
    for (let i = 0;i < pn; i++) {
      const o = i * PS, kind = pKind[i], def = KINDS[kind];
      const lf = pf[o + 6] / pf[o + 7];
      const x = pf[o], y = pf[o + 1], z = pf[o + 2], seed = pf[o + 9], col = pColor[i];
      let size = pf[o + 8] | 0, alpha = 1;
      if (pFrame[i] >= 0) {
        sopt.alpha = lf < 0.3 ? lf / 0.3 : 1;
        sopt.tint = 16777215;
        sopt.emissive = def.emissive;
        rx.spriteId(pFrame[i], x, y, z, sopt);
        continue;
      }
      switch (kind) {
        case K_SPARK:
          if (lf < 0.35 && hash1(seed * 91 + Math.floor(clock * 40)) < 0.4)
            continue;
          rx.dot(x, y, z, size, lf > 0.6 ? 15919826 : col, 1, true, 0.2, 0, 0);
          break;
        case K_EMBER:
        case K_LIGHT:
          if (hash1(seed * 57 + Math.floor(clock * 14)) < 0.22)
            continue;
          rx.dot(x, y, z, size, col, lf < 0.25 ? lf * 4 : 1, true, 0.2, 0, 0);
          if (kind === K_LIGHT && lf > 0.55) {
            rx.dot(x, y, z, 1, col, 0.6, true, 0.2, -1, 0);
            rx.dot(x, y, z, 1, col, 0.6, true, 0.2, 1, 0);
          }
          break;
        case K_DUST:
          if (lf < 0.45 && size > 1)
            size = 1;
          rx.dot(x, y, z, size, col, 0.3 + 0.5 * lf, false, 0.1, 0, 0);
          break;
        case K_SMOKE:
          if (lf < 0.55)
            size += 1;
          rx.dot(x, y, z, size, col, 0.75 * lf, false, 0.2, 0, 0);
          break;
        case K_GLOAM:
          if (lf < 0.4 && size > 1)
            size = 1;
          rx.dot(x, y, z, size, col, 0.35 + 0.6 * lf, false, 0.2, 0, 0);
          break;
        case K_BLOOD:
        case K_WAX:
        case K_SPLASH:
        case K_SHARD:
          if (size > 1 && (seed < 0.45 || lf < 0.4))
            size = 1;
          alpha = lf < 0.2 ? lf * 5 : 1;
          rx.dot(x, y, z, size, col, alpha, false, z <= 0 ? -0.4 : 0.2, 0, 0);
          break;
        case K_LEAF:
        case K_FEATHER: {
          alpha = lf < 0.2 ? lf * 5 : 1;
          const tilt = Math.sin(clock * 6 + seed * 40) > 0 ? 1 : 0;
          rx.dot(x, y, z, 1, col, alpha, false, 0.2, 0, 0);
          rx.dot(x, y, z, 1, col, alpha, false, 0.2, 1, tilt ? -1 : 0);
          if (kind === K_FEATHER)
            rx.dot(x, y, z, 1, col, alpha, false, 0.2, -1, tilt ? 1 : 0);
          break;
        }
        case K_HEART:
          alpha = lf < 0.25 ? lf * 4 : 1;
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, -1, -1);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -1);
          rx.dot(x, y, z, 3, col, alpha, true, 0.3, 0, 0);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 0, 2);
          rx.dot(x, y, z, 1, 15919826, alpha, true, 0.3, -1, -1);
          break;
        case K_NOTE:
          alpha = lf < 0.25 ? lf * 4 : 1;
          rx.dot(x, y, z, 2, col, alpha, true, 0.3, 0, 0);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -1);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -2);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 1, -3);
          rx.dot(x, y, z, 1, col, alpha, true, 0.3, 2, -3);
          break;
        case K_STAR: {
          const tw = hash1(seed * 33 + Math.floor(clock * 16)) < 0.5;
          rx.dot(x, y, z, 1, 15919826, 1, true, 0.3, 0, 0);
          if (tw || lf > 0.6) {
            rx.dot(x, y, z, 1, col, lf, true, 0.3, -1, 0);
            rx.dot(x, y, z, 1, col, lf, true, 0.3, 1, 0);
            rx.dot(x, y, z, 1, col, lf, true, 0.3, 0, -1);
            rx.dot(x, y, z, 1, col, lf, true, 0.3, 0, 1);
          }
          break;
        }
        case K_BUBBLE:
          if (lf < 0.12) {
            rx.dot(x, y, z, 1, 14939377, 1, false, 0.2, -2, 0);
            rx.dot(x, y, z, 1, 14939377, 1, false, 0.2, 2, 0);
            rx.dot(x, y, z, 1, 14939377, 1, false, 0.2, 0, -2);
            rx.dot(x, y, z, 1, 14939377, 1, false, 0.2, 0, 2);
          } else {
            rx.dot(x, y, z, 2, col, 0.75, false, 0.2, 0, 0);
            rx.dot(x, y, z, 1, 14939377, 1, false, 0.2, -1, -1);
          }
          break;
        default:
          rx.dot(x, y, z, size, col, lf, def.emissive, 0.2, 0, 0);
      }
    }
    for (let i = 0;i < sn; i++) {
      const o = i * 8;
      rx.crescent(sf[o], sf[o + 1], sf[o + 2], sf[o + 3], sf[o + 4], sf[o + 5], sColor[i], 1 - sf[o + 6] / sf[o + 7]);
    }
    for (let i = 0;i < tn; i++) {
      const o = i * 7;
      const t = 1 - tf[o + 3] / tf[o + 4];
      const e = 1 - (1 - t) * (1 - t) * (1 - t);
      topt.alpha = t > 0.66 ? Math.max(0, 1 - (t - 0.66) / 0.34) : 1;
      topt.scale = tBig[i] ? 2 : 1;
      const dr = tf[o + 5] * e;
      rx.text(tStr[i], tf[o] + dr, tf[o + 1] - dr, tf[o + 2] + e * (tBig[i] ? 1 : 0.8), tColor[i], topt);
    }
    if (flT > 0)
      rx.overlay(flColor, flAlpha * (flT / flDur));
  }
  function clear() {
    pn = 0;
    sn = 0;
    gn = 0;
    for (let i = 0;i < tn; i++)
      tStr[i] = "";
    tn = 0;
    for (let i = 0;i < MAX_TELE; i++)
      gFollow[i] = null;
    trauma = 0;
    kickX = kickY = 0;
    shakeX = shakeY = 0;
    flT = 0;
  }
  return {
    update,
    shake,
    burst,
    slash,
    floatText,
    telegraph,
    screenFlash,
    draw,
    clear,
    get shakeX() {
      return shakeX;
    },
    get shakeY() {
      return shakeY;
    }
  };
}
// ../../../src/render/view.ts
var CAM_OMEGA = 9;
var LOOK_AHEAD = 0.22;
var LOOK_MAX = 1.4;
var CULL_PX = 96;
var SHADOW_COL = 854804;
var HP_BACK = 1709088;
var HP_FRONT = 13056062;
var FRONT = Math.PI / 4;
var TAU = Math.PI * 2;
var SLOT_LABEL = ["P1", "P2", "P3", "P4"];
function hash12(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise1(t, seed) {
  const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f);
  return (hash12(i + seed) * (1 - u) + hash12(i + 1 + seed) * u) * 2 - 1;
}
function createView() {
  const camera = { x: 0, y: 0, z: 0, zoom: 1 };
  const drawCam = { x: 0, y: 0, z: 0, zoom: 1 };
  let cvx = 0, cvy = 0, lookX = 0, lookY = 0;
  let tgtX = 0, tgtY = 0, haveTarget = false;
  let lastT = 0, clock = 0;
  let lastArea = null;
  let needSnap = true;
  const animCache = new Map;
  const opt = { alpha: 1, tint: 16777215, flash: 0, scale: 1, flipX: false, accent: 0, emissive: false, outline: 0, rot: 0, depthBias: 0, sway: false };
  const dec = { r: 0, r2: 0, angle: 0, arc: 0, len: undefined, width: undefined, color: 0, alpha: 0, fill: undefined };
  const topt = { alpha: 1, scale: 1, outline: true, align: "center" };
  function buildAnim(rx, set, anim) {
    const metas = G.atlas && G.atlas.anims ? G.atlas.anims[set] : undefined;
    if (!metas)
      return null;
    let name = anim, m = metas[name];
    if (!m) {
      name = "idle";
      m = metas[name];
    }
    if (!m) {
      for (const k in metas) {
        name = k;
        m = metas[k];
        break;
      }
    }
    if (!m)
      return null;
    const frames = Math.max(1, m.frames | 0), dirs = m.dirs === 8 ? 8 : 1;
    const ids = new Int32Array(frames * dirs);
    let any = false;
    for (let d = 0;d < dirs; d++)
      for (let i = 0;i < frames; i++) {
        const id = rx.frameId(`${set}/${name}/${d}/${i}`);
        ids[d * frames + i] = id;
        if (id >= 0)
          any = true;
      }
    if (!any)
      return null;
    let first = -1;
    for (let i = 0;i < ids.length; i++)
      if (ids[i] >= 0) {
        first = ids[i];
        break;
      }
    for (let d = 0;d < dirs; d++)
      for (let i = 0;i < frames; i++) {
        const k = d * frames + i;
        if (ids[k] < 0)
          ids[k] = ids[i] >= 0 ? ids[i] : first;
      }
    return { ids, frames, dirs, loop: !!m.loop };
  }
  function animIds(rx, set, anim) {
    let sm = animCache.get(set);
    if (!sm) {
      sm = new Map;
      animCache.set(set, sm);
    }
    let a = sm.get(anim);
    if (a === undefined) {
      a = buildAnim(rx, set, anim);
      sm.set(anim, a);
    }
    return a;
  }
  function entityFrame(rx, e) {
    if (e.frame)
      return rx.frameId(e.frame);
    if (!e.sprite)
      return -1;
    const a = animIds(rx, e.sprite, e.anim);
    if (!a)
      return -1;
    let f = Math.floor(e.animFrame);
    if (!(f >= 0))
      f = 0;
    if (f >= a.frames)
      f = a.loop ? f % a.frames : a.frames - 1;
    const d = a.dirs === 8 ? dir8(e.facing) : 0;
    return a.ids[d * a.frames + f];
  }
  function findTarget() {
    const pl = G.players;
    let n = 0, sx = 0, sy = 0, vx = 0, vy = 0;
    if (pl) {
      for (let pass = 0;pass < 2 && n === 0; pass++) {
        for (let i = 0;i < pl.length; i++) {
          const p = pl[i];
          if (!p || p.remove || p.hidden)
            continue;
          if (pass === 0 && !(p.player && p.player.local))
            continue;
          sx += p.x;
          sy += p.y;
          n++;
          if (!(p.player && p.player.downed)) {
            vx += p.vx;
            vy += p.vy;
          }
        }
      }
    }
    if (n === 0) {
      haveTarget = false;
      return;
    }
    haveTarget = true;
    tgtX = sx / n;
    tgtY = sy / n;
    let lx = vx / n * LOOK_AHEAD, ly = vy / n * LOOK_AHEAD;
    const lm = Math.hypot(lx, ly);
    if (lm > LOOK_MAX) {
      lx *= LOOK_MAX / lm;
      ly *= LOOK_MAX / lm;
    }
    tgtVX = lx;
    tgtVY = ly;
  }
  let tgtVX = 0, tgtVY = 0;
  function updateCamera(dt) {
    findTarget();
    if (!haveTarget)
      return;
    if (needSnap) {
      needSnap = false;
      camera.x = tgtX;
      camera.y = tgtY;
      cvx = cvy = 0;
      lookX = lookY = 0;
      return;
    }
    const lk = Math.min(1, dt * 3.5);
    lookX += (tgtVX - lookX) * lk;
    lookY += (tgtVY - lookY) * lk;
    const tx = tgtX + lookX, ty = tgtY + lookY;
    if (Math.abs(tx - camera.x) + Math.abs(ty - camera.y) > 40) {
      camera.x = tx;
      camera.y = ty;
      cvx = cvy = 0;
      return;
    }
    const ex = Math.exp(-CAM_OMEGA * dt);
    let d = camera.x - tx, t = (cvx + CAM_OMEGA * d) * dt;
    cvx = (cvx - CAM_OMEGA * t) * ex;
    camera.x = tx + (d + t) * ex;
    d = camera.y - ty;
    t = (cvy + CAM_OMEGA * d) * dt;
    cvy = (cvy - CAM_OMEGA * t) * ex;
    camera.y = ty + (d + t) * ex;
  }
  function flat(r, r2, color, alpha) {
    dec.r = r;
    dec.r2 = r2;
    dec.angle = 0;
    dec.arc = 0;
    dec.color = color;
    dec.alpha = alpha;
    dec.fill = undefined;
  }
  function drawEntity(rx, e, multi) {
    if (e.hidden || e.remove)
      return;
    const { x, y } = e, z = e.z > 0 ? e.z : 0;
    const L = e.light;
    if (L) {
      let k = 1;
      if (L.flicker)
        k += L.flicker * (noise1(clock * 9, e.id * 7.31) * 0.6 + noise1(clock * 23, e.id * 3.17) * 0.4);
      rx.light(x, y, e.z + (L.z !== undefined ? L.z : e.height * 0.6), L.radius * (0.97 + 0.03 * k), L.color, L.intensity * k);
    }
    const sx = (x - y) * HALF_W - camPX, sy = (x + y) * HALF_H - camPY;
    if (sx < -CULL_PX || sx > viewW + CULL_PX || sy < -CULL_PX || sy - e.z * Z_PX > viewH + CULL_PX * 2)
      return;
    const alpha = e.alpha;
    if (!(alpha > 0.004))
      return;
    if (e.shadow > 0) {
      const k = 1 / (1 + z * 0.9);
      flat(e.shadow * (0.55 + 0.45 * k), 0, SHADOW_COL, 0.34 * alpha * (0.4 + 0.6 * k));
      rx.decal("circle", x, y, dec);
    }
    const p = e.player;
    if (p) {
      const col = p.color || e.accent || 15919826;
      if (p.downed) {
        const pulse = 0.5 + 0.5 * Math.sin(clock * 5.5 + e.id);
        const r = e.radius + 0.42 + pulse * 0.14;
        flat(r, r - 0.09, 13056062, 0.45 + 0.4 * pulse);
        rx.decal("ring", x, y, dec);
        if (p.reviveT > 0) {
          flat(e.radius + 0.34, e.radius + 0.16, 16769162, 0.9);
          dec.angle = FRONT + Math.PI;
          dec.arc = Math.max(0.05, Math.min(1, p.reviveT) * TAU);
          rx.decal("ring", x, y, dec);
        }
        topt.alpha = 0.55 + 0.45 * pulse;
        topt.scale = 1;
        topt.outline = true;
        topt.align = "center";
        rx.text("HELP!", x, y, e.z + Math.max(0.6, e.height * 0.7) + 0.35 + pulse * 0.06, 16769162, topt);
      } else if (!e.dead) {
        const r = e.radius + 0.24;
        flat(r, r - 0.075, col, 0.5 * alpha);
        rx.decal("ring", x, y, dec);
        if (multi) {
          topt.alpha = 0.8 * alpha;
          topt.scale = 1;
          topt.outline = true;
          topt.align = "center";
          rx.text(SLOT_LABEL[p.slot & 3], x, y, e.z + e.height + 0.55, col, topt);
        }
      }
    } else if (e.kind === "mob" && !e.dead && e.maxHp > 0 && e.hp < e.maxHp && e.hp > 0) {
      const r = e.radius + 0.3, f = e.hp / e.maxHp;
      flat(r, r - 0.1, HP_BACK, 0.55);
      dec.angle = FRONT;
      dec.arc = Math.PI * 0.9;
      rx.decal("ring", x, y, dec);
      flat(r, r - 0.1, HP_FRONT, 0.95);
      dec.angle = FRONT;
      dec.arc = Math.max(0.12, Math.PI * 0.9 * f);
      rx.decal("ring", x, y, dec);
    }
    const id = entityFrame(rx, e);
    if (id < 0)
      return;
    let dx = 0, dz = 0;
    if (e.shake > 0) {
      const t = Math.floor(clock * 45);
      dx = (hash12(t + e.id * 13.7) - 0.5) * 2 * e.shake / 32;
      dz = (hash12(t * 1.7 + e.id * 5.3) - 0.5) * e.shake / Z_PX;
    }
    opt.alpha = alpha;
    opt.tint = e.tint ? e.tint : 16777215;
    opt.flash = e.flash;
    opt.scale = e.scale > 0 ? e.scale : 1;
    opt.accent = e.accent;
    opt.emissive = e.emissive;
    opt.outline = e.outline;
    rx.spriteId(id, x + dx, y - dx, e.z + dz, opt);
  }
  let camPX = 0, camPY = 0, viewW = 0, viewH = 0;
  function render() {
    const rx = G.renderer;
    if (!rx)
      return;
    const now = performance.now() / 1000;
    const dt = lastT > 0 ? Math.min(0.1, Math.max(0, now - lastT)) : 0;
    lastT = now;
    clock = (clock + dt) % 4096;
    const area = G.area;
    if (area !== lastArea) {
      lastArea = area || null;
      if (area)
        rx.setArea(area);
      needSnap = true;
    }
    updateCamera(dt);
    const fx = G.fx;
    const shx = fx && fx.shakeX ? fx.shakeX : 0, shy = fx && fx.shakeY ? fx.shakeY : 0;
    drawCam.x = camera.x + (shx / HALF_W + shy / HALF_H) * 0.5;
    drawCam.y = camera.y + (shy / HALF_H - shx / HALF_W) * 0.5;
    drawCam.z = camera.z;
    drawCam.zoom = camera.zoom;
    rx.begin(drawCam, G.env);
    viewW = rx.viewW;
    viewH = rx.viewH;
    camPX = (drawCam.x - drawCam.y) * HALF_W - viewW * 0.5;
    camPY = (drawCam.x + drawCam.y) * HALF_H - drawCam.z * Z_PX - viewH * 0.5;
    if (area) {
      const pl = G.players;
      let locals = 0;
      if (pl) {
        for (let i = 0;i < pl.length; i++)
          if (pl[i] && !pl[i].remove)
            locals++;
      }
      const multi = locals > 1;
      const es = area.entities;
      for (let i = 0, n = es.length;i < n; i++) {
        const e = es[i];
        if (e)
          drawEntity(rx, e, multi);
      }
    }
    if (fx)
      fx.draw(rx);
    rx.end();
    if (G.audio)
      G.audio.setListener(camera.x, camera.y);
  }
  return {
    init() {
      needSnap = true;
      lastArea = null;
      lastT = 0;
    },
    render,
    camera,
    snap() {
      needSnap = true;
      findTarget();
      if (haveTarget) {
        camera.x = tgtX;
        camera.y = tgtY;
        cvx = cvy = 0;
        lookX = lookY = 0;
        needSnap = false;
      }
    }
  };
}
// test.ts
function ent(id, kind, x, y, frame) {
  return {
    id,
    kind,
    def: "x",
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    radius: 0.3,
    height: 1.4,
    facing: 0,
    team: 0,
    sprite: "",
    frame,
    anim: "idle",
    animFrame: 0,
    flash: 0,
    tint: 16777215,
    alpha: 1,
    scale: 1,
    accent: 0,
    shadow: 0.4,
    shake: 0,
    light: null,
    emissive: false,
    outline: 0,
    hidden: false,
    hp: 10,
    maxHp: 10,
    dead: false,
    remove: false,
    freeze: 0
  };
}
async function main() {
  const q = new URLSearchParams(location.search);
  const N = +(q.get("n") || 60);
  const atlas = await fetch("./assets/atlas.json").then((r) => r.json());
  const img = new Image;
  img.src = "./assets/atlas.png";
  await img.decode();
  const src = ["prop/scarecrow", "prop/statue_keeper"];
  atlas.anims.fake = { idle: { frames: 2, fps: 2, loop: true, dirs: 8 } };
  for (let d = 0;d < 8; d++)
    for (let i = 0;i < 2; i++)
      atlas.frames[`fake/idle/${d}/${i}`] = atlas.frames[src[i]];
  G.atlas = atlas;
  G.tiles = TILES;
  G.dev = true;
  const W = 256, H = 256;
  const area = {
    id: "t",
    name: "t",
    w: W,
    h: H,
    outdoor: true,
    ground: new Uint8Array(W * H),
    variant: new Uint8Array(W * H),
    flags: new Uint8Array(W * H),
    elev: new Uint8Array(W * H),
    fog: new Float32Array(W * H),
    decos: [],
    decoVersion: 1,
    tilesVersion: 1,
    entities: [],
    ambient: null
  };
  const names = ["grass", "meadow", "dirt", "path", "cobble", "water", "shallows", "sand", "gloamrot", "flagstone"];
  const idOf = (n) => TILES.find((t) => t.name === n).id;
  for (let y = 0;y < H; y++)
    for (let x = 0;x < W; x++) {
      const i = y * W + x;
      let t = "grass";
      const dx = x - 128, dy = y - 128;
      if (Math.abs(dy - 6) < 2)
        t = "path";
      if (Math.hypot(dx + 8, dy + 7) < 4.5)
        t = "water";
      else if (Math.hypot(dx + 8, dy + 7) < 6)
        t = "shallows";
      if (dx > 5 && dx < 12 && dy > -9 && dy < -2)
        t = "cobble";
      if (Math.hypot(dx - 2, dy - 12) < 4)
        t = "gloamrot";
      if ((x >> 4) % 3 === 2 && (y >> 4) % 3 === 2 && Math.hypot(dx, dy) > 20)
        t = names[(x >> 4) % names.length];
      area.ground[i] = idOf(t);
      area.variant[i] = x * 7 + y * 13 & 3;
      const f = 1 - Math.hypot(dx - 6, dy - 6) / 9;
      area.fog[i] = Math.max(0, Math.min(1, f * 1.6));
      if (Math.hypot(dx, dy) > 26)
        area.fog[i] = 0.9;
    }
  const D = area.decos;
  D.push({ frame: "prop/house_a", x: 124.5, y: 124.5, fw: 3, fh: 3, fadeWhenBehind: true });
  D.push({ frame: "prop/lamp_post_lit", x: 129.5, y: 126.5 }, { frame: "prop/lamp_post_lit", x: 133.5, y: 133.5 });
  D.push({ frame: "prop/barrel", x: 127.5, y: 123.5 }, { frame: "prop/well", x: 136.5, y: 122.5, fw: 2, fh: 2 });
  let s = 12345;
  const r = () => (s = s * 1103515245 + 12345 >>> 0) / 4294967296;
  for (let i = 0;i < 4000; i++) {
    const x = r() * W, y = r() * H;
    if (Math.hypot(x - 128, y - 128) > 9)
      D.push({ frame: r() < 0.5 ? "prop/oak_a" : "prop/pine_a", x, y, sway: true, fadeWhenBehind: true });
  }
  G.area = area;
  const pc = [15691354, 8042696];
  for (let i = 0;i < 2; i++) {
    const p = ent(1 + i, "player", 127 + i * 2.5, 128.5 + i, null);
    p.sprite = "fake";
    p.accent = pc[i];
    p.light = { radius: 4.5, color: 16767392, intensity: 1.1, flicker: 0.15 };
    p.player = { slot: i, name: "p", color: pc[i], local: true, inputSlot: i, downed: i === 1, reviveT: i ? 0.4 : 0 };
    area.entities.push(p);
    G.players.push(p);
  }
  const lamp = ent(900, "prop", 129.5, 126.5, null);
  lamp.shadow = 0;
  lamp.light = { radius: 6, color: 16760944, intensity: 1.3, flicker: 0.1, z: 2 };
  area.entities.push(lamp);
  const lamp2 = ent(901, "prop", 133.5, 133.5, null);
  lamp2.shadow = 0;
  lamp2.light = { radius: 6, color: 16760944, intensity: 1.3, z: 2 };
  area.entities.push(lamp2);
  const mobs = [];
  for (let i = 0;i < N; i++) {
    const m = ent(10 + i, "mob", 128 + (r() - 0.5) * 18, 128 + (r() - 0.5) * 18, i % 3 ? "prop/barrel" : null);
    if (!m.frame)
      m.sprite = "fake";
    m.hp = 2 + i % 9;
    m.vx = r() - 0.5;
    m.vy = r() - 0.5;
    if (i === 3) {
      m.flash = 1;
    }
    if (i === 4)
      m.outline = 16769162;
    if (i === 5)
      m.shake = 3;
    if (i === 6)
      m.sprite = "missing_set";
    mobs.push(m);
    area.entities.push(m);
  }
  for (const [x, y] of [[123.5, 125.5], [125.5, 123.2], [128.2, 126], [126, 128.2]]) {
    const e = ent(800 + x, "npc", x, y, "prop/scarecrow");
    e.outline = 8042696;
    area.entities.push(e);
  }
  G.env.ambient = q.get("day") ? 16777215 : 4868728;
  G.env.gloam = 0.6;
  G.env.weather = q.get("w") || "clear";
  const canvas = document.getElementById("game");
  G.renderer = createRenderer();
  G.renderer.init(canvas, atlas, img);
  G.fx = createFx();
  G.view = createView();
  G.view.init();
  let frames = 0, acc = 0, worst = 0, last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    for (const m of mobs) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.animFrame += dt * 2;
      m.facing += dt;
      if (Math.abs(m.x - 128) > 10)
        m.vx = -m.vx;
      if (Math.abs(m.y - 128) > 10)
        m.vy = -m.vy;
    }
    if (frames % 30 === 0) {
      G.fx.burst("ember", 129.5, 126.5, 2, 6);
      G.fx.burst("spark", 131, 130, 0.5, 8);
      G.fx.burst("gloam", 134, 134, 0.3, 5);
      G.fx.floatText("12", 130, 129, 1.4, 15919826);
      G.fx.slash(127, 128.5, 0.7, 0.6, 2, 1.3, 16769162, 0.5);
    }
    if (frames % 120 === 0) {
      G.fx.telegraph("circle", 131, 131, { r: 1.6, color: 13056062 }, 1.5);
      G.fx.telegraph("cone", 126, 131, { r: 3, angle: 1, arc: 1, color: 16099643 }, 1.5);
    }
    G.fx.update(dt);
    const t0 = performance.now();
    G.view.render();
    const t = performance.now() - t0;
    if (frames > 30) {
      acc += t;
      worst = Math.max(worst, t);
    }
    frames++;
    window.stats = { frames, avg: acc / Math.max(1, frames - 31), worst, ...G.renderer.debugStats(), vw: G.renderer.viewW, vh: G.renderer.viewH, scale: G.renderer.scale, cam: G.view.camera.x };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
main().catch((e) => {
  console.error("BOOT", e && e.stack || e);
});
