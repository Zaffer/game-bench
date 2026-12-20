// GLSL ES 3.00 sources for the Gloamwick renderer.
// Conventions: every low-res pass works in "pixel space" with the origin at the TOP-left of its target
// (clip.y is flipped in the vertex shaders), so texture row v=1 is the top of the picture everywhere.

const BAYER = `
float bayer(ivec2 p){
  const int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);
  return (float(m[(p.y & 3) * 4 + (p.x & 3)]) + 0.5) / 16.0;
}`;

// ------------------------------------------------------------------------------------------------
// Sprites (atlas frames, solid squares, slash crescents, font glyphs) — one instanced quad each.
// Instance layout (64 bytes): ps(4f) uv(4f) xf(4f) tint(4ub n) outline(4ub n) accent(4ub n) flags(4ub)
export const SPRITE_VS = `#version 300 es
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
  // depth is only used by the see-through silhouette pass: tall standing sprites (w=1) write their ground line,
  // everything else writes "far"; silhouettes (w=2) test against it with a small bias
  float gz = 1.0 - 2.0 * clamp((a_ps.y - u_cam.y) / u_view.y, 0.02, 0.98);
  float zz = a_flags.w > 1.5 ? gz - 0.022 : a_flags.w > 0.5 ? gz : 0.999;
  gl_Position = vec4(p.x / u_view.x * 2.0 - 1.0, 1.0 - p.y / u_view.y * 2.0, zz, 1.0);
  v_local = local;
  v_rect = vec4(a_uv.xy, size);
  v_tint = a_tint;
  v_outline = a_outline;
  v_accent = a_accent;
  v_misc = vec4(mode, a_flags.z > 0.5 ? 1.0 : 0.0, proc ? 0.0 : a_xf.w, a_flags.w);
  v_par = a_xf;
}`;

export const SPRITE_FS = `#version 300 es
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
      if (v_misc.w > 1.5) { ivec2 g = ivec2(gl_FragCoord.xy); if (((g.x + g.y) & 1) == 0) discard; }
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

// ------------------------------------------------------------------------------------------------
// Ground decals: iso-projected analytic shapes. Instance = 16 floats.
export const DECAL_VS = `#version 300 es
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

export const DECAL_FS = `#version 300 es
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

// ------------------------------------------------------------------------------------------------
// Lights: additive, 5 bands with Bayer-dithered band edges. Lightmap stores light * 0.5.
export const LIGHT_VS = `#version 300 es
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

export const LIGHT_FS = `#version 300 es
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

// ------------------------------------------------------------------------------------------------
// Textured rect (ground chunks -> scene, final upscale -> canvas).
export const BLIT_VS = `#version 300 es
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

export const BLIT_FS = `#version 300 es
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

// ------------------------------------------------------------------------------------------------
// Composite: scene * light, Gloam fog (world-anchored, carved by light), void, weather, flash.
export const FULL_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_corner;
void main(){ gl_Position = vec4(a_corner * 2.0 - 1.0, 0.0, 1.0); }`;

export const COMPOSITE_FS = `#version 300 es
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
uniform vec4 u_edge;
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
  // night grade: outside any pool of light the world cools and loses colour; inside, the lamp reads warm
  float nt = clamp((0.62 - lumA) / 0.34, 0.0, 1.0);
  float keep = max(carve, em);
  col = mix(col, vec3(dot(col, vec3(0.30, 0.50, 0.20))) * vec3(0.70, 0.84, 1.30), nt * (1.0 - keep) * 0.5);
  col += scene * vec3(0.20, 0.09, 0.0) * carve * nt * (1.0 - em);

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
    fogc *= mix(vec3(1.0), vec3(0.56, 0.62, 0.92), nt);
    fogc += max(L - u_ambient, vec3(0.0)) * (0.10 + 0.20 * nt);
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
  if (u_edge.a > 0.0) {
    vec2 ev = abs(gl_FragCoord.xy / u_size - 0.5) * 2.0;
    float eg = max(ev.x * ev.x * ev.x, ev.y * ev.y * ev.y);
    eg = clamp(floor(eg * 6.0 + by) / 5.0, 0.0, 1.0);
    col = mix(col, u_edge.rgb, u_edge.a * eg);
  }
  col = mix(col, u_flash.rgb, u_flash.a);
  o_col = vec4(col, 1.0);
}`;
