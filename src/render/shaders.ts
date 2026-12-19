// GLSL sources. Everything renders into a low-res virtual framebuffer.

export const QUAD_VS = `#version 300 es
precision highp float;
out vec2 vUv;
void main(){
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vUv = c;
  gl_Position = vec4(c * 2.0 - 1.0, 0.0, 1.0);
}`;

const NOISE = `
float hash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float hash3(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ return 0.6*vnoise(p) + 0.3*vnoise(p*2.13+7.1) + 0.1*vnoise(p*4.7+3.3); }
// returns (distance to nearest cell edge-ish, cell id hash)
vec2 voro(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9.0, d2 = 9.0, id = 0.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(float(x),float(y)); vec2 o = vec2(hash(i+g), hash(i+g+17.3));
    float d = length(g + o - f); if(d < d1){ d2 = d1; d1 = d; id = hash(i+g+5.7); } else if(d < d2) d2 = d; }
  return vec2(d2 - d1, id); }
float bayer(vec2 p){ ivec2 i = ivec2(mod(p, 4.0)); int b = (i.x + i.y*4);
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (m[b] + 0.5) / 16.0; }
`;

export const GROUND_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
out vec4 o;
uniform vec2 uRes;        // fbo size
uniform vec2 uCam;        // world-pixel coords of fbo top-left (integers)
uniform float uTime;
uniform float uTide;
uniform vec2 uMap;        // map size in tiles
uniform sampler2D uType;  // R = terrain type (NEAREST)
uniform sampler2D uElev;  // R = elevation (LINEAR)
uniform vec3 uTC[80];     // 16 types x 5 shades (dark, mid, light, accent, wet)
uniform vec3 uWater[4];   // shallow, mid, deep, foam
uniform float uD0;
uniform float uInterior;  // 1 = no water, void is black
${NOISE}
vec3 tc(int t, int s){ return uTC[t*5 + s]; }
int terr(vec2 w){ if(w.x < 0.0 || w.y < 0.0 || w.x >= uMap.x || w.y >= uMap.y) return 0; return int(texelFetch(uType, ivec2(w), 0).r * 255.0 + 0.5); }

int shadeFor(int t, vec2 w, vec2 P, out float wetK){
  wetK = 1.0;
  float sp = hash(P);
  if(t == 1 || t == 10){ // sand / dirt path
    float n = fbm(w * 0.45);
    int s = 1;
    if(n > 0.62 - (bayer(P)-0.5)*0.12) s = 2; else if(n < 0.36 + (bayer(P)-0.5)*0.12) s = 0;
    if(sp > 0.988) s = 2; else if(sp < 0.014) s = 0;
    // ripple marks
    float r = fract(w.x * 1.7 + w.y * 0.6 + vnoise(w * 0.7) * 1.8);
    if(t == 1 && r < 0.09 && vnoise(w * 0.23 + 4.0) > 0.52) s = max(s - 1, 0);
    if(t == 10 && hash(floor(P/2.0)) > 0.93) s = 3;
    return s;
  }
  if(t == 3 || t == 12){ // mud / trench silt
    vec2 v = voro(w * 1.4);
    int s = 1; if(v.x < 0.06) s = 0; else if(v.y > 0.7) s = 2;
    if(sp > 0.992) s = 3;
    return s;
  }
  if(t == 4 || t == 11){ // rock shelf / reef
    vec2 v = voro(w * 0.9 + vnoise(w*2.0)*0.3);
    float n = fbm(w * 1.3);
    int s = 1; if(v.x < 0.07) s = 0; else if(n > 0.58 + (bayer(P)-0.5)*0.2) s = 2;
    if(t == 11 && hash(floor(P/2.0)+3.0) > 0.95) s = 3;
    if(t == 4 && sp > 0.993) s = 3;
    wetK = 0.6;
    return s;
  }
  if(t == 5){ // shingle
    vec2 v = voro(P / 3.2 + vnoise(P / 11.0) * 0.6);
    int s = 1 + int(v.y * 1.99); if(v.x < 0.07) s = 0; if(v.y > 0.95) s = 3; return s;
  }
  if(t == 6 || t == 7){ // seagrass / grass
    float n = fbm(w * 0.6);
    int s = 1; if(n > 0.58 + (bayer(P)-0.5)*0.2) s = 2; else if(n < 0.4) s = 0;
    float bl = hash(vec2(P.x, floor((P.y + hash(vec2(P.x, 1.0))*3.0) / 3.0)));
    if(bl > 0.86) s = min(s + 1, 2); else if(bl < 0.1) s = 0;
    if(hash(floor(P/2.0)+9.0) > 0.985) s = 3;
    return s;
  }
  if(t == 8 || t == 13){ // planks (along x) / interior planks (along y)
    vec2 q = t == 8 ? w : w.yx;
    float b = floor(q.y * 2.5); float fy = fract(q.y * 2.5);
    float jx = q.x * 0.35 + hash(vec2(b, 3.0));
    float seg = floor(jx);
    int s = 1 + int(hash(vec2(b, seg)) * 1.99);
    if(fy < 0.14) s = 0;
    if(fract(jx) < 0.03) s = 0;
    if(sp > 0.975) s = max(s - 1, 0);
    float nail = fract(jx); if((nail > 0.05 && nail < 0.08) && fy > 0.4 && fy < 0.62) s = 3;
    wetK = 0.5;
    return s;
  }
  if(t == 9){ // cobbles
    vec2 v = voro(vec2(w.x * 2.2, w.y * 2.2));
    int s = 1 + int(v.y * 1.99); if(v.x < 0.1) s = 0; if(v.y > 0.92) s = 3; wetK = 0.5; return s;
  }
  if(t == 14){ // flagstones
    vec2 f = fract(w + hash(floor(w.yy)) * 0.5 * vec2(1,0));
    int s = 1 + int(hash(floor(w + hash(floor(w.yy)) * 0.5 * vec2(1,0))) * 1.99);
    if(f.x < 0.06 || f.y < 0.08) s = 0; if(sp > 0.985) s = 0; wetK = 0.5; return s;
  }
  if(t == 15){ // farm soil rows
    float r = fract(w.y * 3.0); int s = r < 0.45 ? 0 : 1; if(sp > 0.96) s = 2; return s;
  }
  return 1;
}

void main(){
  vec2 fp = vec2(vUv.x, 1.0 - vUv.y) * uRes;
  vec2 P = floor(fp) + uCam;
  vec2 w = vec2((P.x / 16.0 + P.y / 8.0) * 0.5, (P.y / 8.0 - P.x / 16.0) * 0.5);
  // ragged borders: jitter the type lookup
  vec2 jw = w + (vec2(vnoise(P / 7.0), vnoise(P / 7.0 + 31.7)) - 0.5) * 0.9 + (vec2(hash(P), hash(P + 9.1)) - 0.5) * 0.22;
  int t = terr(jw);
  int t0 = terr(w);
  if(t == 0 && t0 != 0 && (t0 == 8 || t0 == 13 || t0 == 14 || t0 == 9)) t = t0;
  if((t0 == 8 || t0 == 13 || t0 == 14 || t0 == 9 || t0 == 0) ) t = t0; // man-made floors and void keep crisp edges
  float e = texture(uElev, (w + 0.0) / uMap).r;
  float wetK;
  vec3 col;
  if(t == 0){
    // indoors the dark beyond the walls is black water, slowly moving, so a room never floats in a flat void
    if(uInterior > 0.5){ float n = fbm(floor(w * 4.0) / 4.0 * 0.35 + vec2(uTime * 0.03, -uTime * 0.02)); float b = step(0.55, n) + step(0.68, n); col = vec3(0.022, 0.028, 0.05) + vec3(0.012, 0.022, 0.036) * b; }
    else col = uWater[2] * 0.8;
  } else {
    int s = shadeFor(t, w, P, wetK);
    col = tc(t, s);
    if(uInterior < 0.5){
      // wet band above the waterline + recently flooded low ground
      float wet = smoothstep(0.22, 0.02, e - uTide) ;
      wet = max(wet, smoothstep(0.34, 0.2, e) * 0.55);
      float wd = wet + (bayer(P) - 0.5) * 0.35;
      if(wd > 0.5) col = mix(col, tc(t, 4) * (s == 0 ? 0.8 : s == 2 ? 1.12 : 1.0), 0.85 * wetK + 0.15);
    }
  }
  if(uInterior < 0.5 || (uTide > -5.0 && t != 0)){
    float wave = sin(uTime * 0.9 + w.x * 0.8 + w.y * 0.5) * 0.012 + sin(uTime * 0.37 + w.y * 1.3) * 0.008;
    float d = uTide + wave - e;
    if(t == 0) d = max(d, 1.0);
    if(d > 0.0){
      vec2 fl = w * 1.6 + vec2(uTime * 0.12, uTime * 0.07);
      float ca = abs(vnoise(fl) + vnoise(fl * 2.1 - uTime * 0.1) - 1.0);
      vec3 wc;
      float k;
      float dd = d + (bayer(P) - 0.5) * 0.05;
      if(dd < 0.10){ wc = uWater[0]; k = 0.42; }
      else if(dd < 0.3){ wc = uWater[0]; k = 0.68; }
      else if(dd < 0.62){ wc = uWater[1]; k = 0.86; }
      else { wc = uWater[2]; k = 0.96; }
      col = mix(col, wc, k);
      if(ca < 0.035 && d > 0.06) col += vec3(0.07, 0.10, 0.10) * (d < 0.6 ? 1.0 : 0.5);
      // foam line at the edge
      float band = max(fwidth(e), 0.0012) * (1.6 + 2.2 * vnoise(w * 2.6 + uTime * 0.35));
      if(d < band && hash(floor(P / vec2(2.0, 1.0)) + floor(uTime * 3.0)) > 0.3) col = uWater[3];
      else if(d < 0.05 && hash(P + floor(uTime * 2.0)) > 0.985) col = uWater[3];
    }
  }
  o = vec4(col, 0.0);
  float D = P.y / 8.0;
  gl_FragDepth = clamp(1.0 - (D - uD0) / 128.0, 0.0, 1.0);
}`;

export const SPRITE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aDst;   // x,y,w,h in fbo px
layout(location=1) in vec4 aUv;    // x,y,w,h in atlas px (or params)
layout(location=2) in vec4 aMisc;  // depth D, palRow, page, mode
layout(location=3) in vec4 aTint;  // rgba
layout(location=4) in vec4 aFx;    // flash, dq, clipY (local px from top; <=0 none), param
uniform vec2 uRes;
out vec2 vUv; out vec2 vLocal; flat out vec4 vMisc; flat out vec4 vTint; flat out vec4 vFx; flat out vec4 vDst; flat out vec4 vUvR;
void main(){
  vec2 c = vec2(float(gl_VertexID & 1), float((gl_VertexID >> 1) & 1));
  vec2 p = aDst.xy + c * aDst.zw;
  vUv = aUv.xy + c * aUv.zw; vLocal = c; vMisc = aMisc; vTint = aTint; vFx = aFx; vDst = aDst; vUvR = aUv;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
}`;

export const SPRITE_FS = `#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2D;
in vec2 vUv; in vec2 vLocal; flat in vec4 vMisc; flat in vec4 vTint; flat in vec4 vFx; flat in vec4 vDst; flat in vec4 vUvR;
out vec4 o;
uniform sampler2DArray uAtlas;
uniform sampler2D uPal;
uniform float uD0;
uniform float uTime;
uniform float uOpaque;
uniform vec4 uReveal[4];  // x,y (fbo px), radius, depth — dither-hole reveal around players
${NOISE}
void main(){
  int mode = int(vMisc.w + 0.5);
  float D = vMisc.x;
  vec2 lp = vLocal * vDst.zw;
  if(mode == 0){
    vec4 t = texelFetch(uAtlas, ivec3(ivec2(vUv), int(vMisc.z + 0.5)), 0);
    if(t.a < 0.25) discard;
    if(vFx.z > 0.0 && lp.y > vFx.z) discard;
    int idx = int(t.r * 255.0 + 0.5);
    vec4 c = texelFetch(uPal, ivec2(idx, int(vMisc.y + 0.5)), 0);
    c.rgb = mix(c.rgb, vec3(1.0, 0.98, 0.9), vFx.x);
    c.rgb = mix(c.rgb, vTint.rgb, vTint.a);
    D += (t.g * 255.0 - 128.0) / vFx.y;
    float em = t.a < 0.75 ? 1.0 : 0.0;
    // reveal holes for big occluders
    if(vFx.w > 0.5){
      for(int i=0;i<4;i++){ vec4 r = uReveal[i]; if(r.z <= 0.0) continue;
        vec2 dv = (gl_FragCoord.xy - r.xy) * vec2(1.0, 1.25); float dist = length(dv);
        if(dist < r.z && D > r.w + 0.6){ if(bayer(gl_FragCoord.xy) < 0.82 - 0.35 * (dist / r.z)) discard; } }
    }
    if(vFx.w < -0.5){ if(bayer(gl_FragCoord.xy) < -vFx.w - 1.0) discard; } // dither fade: w = -(1+amount)
    o = vec4(c.rgb, em);
  } else if(mode == 1){ // solid rect
    o = vTint;
  } else if(mode == 2){ // soft dithered ellipse (shadow)
    vec2 q = vLocal * 2.0 - 1.0; float r = dot(q, q);
    if(r > 1.0) discard;
    if(r > 0.55 && bayer(gl_FragCoord.xy) < (r - 0.55) / 0.45) discard;
    o = vTint;
  } else if(mode == 3){ // glyph mask
    vec4 t = texelFetch(uAtlas, ivec3(ivec2(vUv), int(vMisc.z + 0.5)), 0);
    if(t.r < 0.5 && t.g < 0.5) discard;
    o = t.r > 0.5 ? vTint : vec4(0.06, 0.04, 0.1, vTint.a);
  } else if(mode == 6){ // ring
    vec2 q = vLocal * 2.0 - 1.0; float r = length(q);
    float th = vFx.w; if(r > 1.0 || r < 1.0 - th) discard;
    if(bayer(gl_FragCoord.xy) > vTint.a) discard;
    o = vec4(vTint.rgb, 1.0);
  } else if(mode == 7){ // glow disc (additive pass)
    vec2 q = vLocal * 2.0 - 1.0; float r = length(q); if(r > 1.0) discard;
    float a = (1.0 - r); a = floor(a * 4.0 + bayer(gl_FragCoord.xy)) / 4.0;
    o = vec4(vTint.rgb * a * vTint.a, 0.0);
  } else if(mode == 8){ // arc slash: uv = (startAngle, sweep, innerR, progress)
    vec2 q = vLocal * 2.0 - 1.0; q.y *= 2.0; float r = length(q); if(r > 1.0 || r < vUvR.z) discard;
    float a = atan(q.y, q.x); float da = mod(a - vUvR.x + 6.28318 * 2.0, 6.28318);
    if(da > vUvR.y) discard;
    float edge = da / vUvR.y; // 0 at tail, 1 at head
    float w = (r - vUvR.z) / (1.0 - vUvR.z);
    float core = smoothstep(0.55, 0.9, w) * smoothstep(0.0, 0.35, edge);
    float a2 = max(core, edge * (0.35 + 0.65 * w)) * vTint.a;
    if(core * vTint.a < 0.55 && bayer(gl_FragCoord.xy) > a2 * 1.5) discard;
    o = vec4(mix(vTint.rgb * 0.9, vec3(1.0, 1.0, 0.96), clamp(core * 1.3 + w * w * edge * 0.6, 0.0, 1.0)), 1.0);
  } else { discard; }
  if(uOpaque > 0.5 && mode != 0) o.a = 0.0;
  gl_FragDepth = clamp(1.0 - (D - uD0) / 128.0, 0.0, 1.0);
}`;

export const LIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv; in vec2 vLocal; flat in vec4 vMisc; flat in vec4 vTint; flat in vec4 vFx; flat in vec4 vDst; flat in vec4 vUvR;
out vec4 o;
void main(){
  int mode = int(vMisc.w + 0.5);
  vec2 q = vLocal * 2.0 - 1.0;
  float r = length(q);
  if(r > 1.0) discard;
  float a = 1.0 - r; a = a * a * (3.0 - 2.0 * a);
  if(mode == 5){ // cone beam: uv.x = angle, uv.y = half-spread
    vec2 qq = q; float rr = r;
    float ang = atan(qq.y, qq.x); float da = abs(mod(ang - vUvR.x + 3.14159 * 3.0, 6.28318) - 3.14159);
    if(da > vUvR.y) discard;
    a = (1.0 - da / vUvR.y) * (1.0 - rr * 0.6);
  }
  o = vec4(vTint.rgb * a * vTint.a, 1.0);
}`;

export const COMPOSITE_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uScene;
uniform sampler2D uLight;
uniform vec3 uAmbient;
uniform vec2 uRes;
uniform float uFlash;    // screen flash 0..1
uniform vec3 uFlashCol;
uniform float uSat;      // 1 normal; <1 desaturate (downed)
${NOISE}
void main(){
  vec4 s = texture(uScene, vUv);
  vec3 l = uAmbient + texture(uLight, vUv).rgb;
  vec2 fc = vUv * uRes;
  // banded light for a pixel-art look
  vec3 lq = floor(l * 7.0 + bayer(fc)) / 7.0;
  lq = min(lq, vec3(1.35));
  vec3 c = s.rgb * mix(lq, max(lq, vec3(1.0)), s.a);
  float g = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(vec3(g), c, uSat);
  c = mix(c, uFlashCol, uFlash);
  o = vec4(c, 1.0);
}`;

export const BLIT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec4 uRect;   // src rect in uv: x0,y0,w,h
uniform float uVig;
void main(){
  vec2 uv = uRect.xy + vUv * uRect.zw;
  vec3 c = texture(uTex, uv).rgb;
  vec2 q = vUv * 2.0 - 1.0;
  c *= 1.0 - uVig * dot(q, q) * 0.22;
  o = vec4(c, 1.0);
}`;
