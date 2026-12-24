// BAD PENNY — vector portraits, logo and coin icon. Pure string builders, no imports, no DOM.
// portrait(id, mood) -> SVG markup (viewBox 0 0 200 240). Flat-shaded: base / shadow plane / highlight + coloured rim light.

export const PORTRAIT_IDS = ['rook', 'oda', 'tam', 'laz', 'kettle', 'biscuit', 'pip', 'voss', 'echo', 'log'];
const COL = { rook: '#e9e4d8', oda: '#e8b04a', tam: '#ff7a45', laz: '#c58bff', kettle: '#6fe3d6', biscuit: '#f3c9a0', pip: '#9fe870', voss: '#ff4f7a', echo: '#9a7bff', log: '#8aa0b8' };
const MOODS = ['neutral', 'happy', 'angry', 'worried'];
let _uid = 0;

const P = (d, fill, x = '') => `<path d="${d}" fill="${fill}" ${x}/>`;
const L = (d, stroke, w = 1.5, x = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const C = (cx, cy, r, fill, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${x}/>`;

function frame(id, col, u, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" class="portrait portrait-${id}" role="img" aria-label="${id}" preserveAspectRatio="xMidYMid slice"><defs>` +
    `<radialGradient id="${u}bg" cx="50%" cy="36%" r="78%"><stop offset="0" stop-color="${col}" stop-opacity=".36"/><stop offset=".5" stop-color="${col}" stop-opacity=".12"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="${u}fd" x1="0" y1="0" x2="0" y2="1"><stop offset=".72" stop-color="#07090d" stop-opacity="0"/><stop offset="1" stop-color="#07090d" stop-opacity=".8"/></linearGradient>` +
    `<radialGradient id="${u}vg" cx="50%" cy="45%" r="75%"><stop offset=".6" stop-color="#05060a" stop-opacity="0"/><stop offset="1" stop-color="#05060a" stop-opacity=".7"/></radialGradient></defs>` +
    `<rect width="200" height="240" fill="#0d1017"/><rect width="200" height="240" fill="url(#${u}bg)"/>` +
    P('M0,188 L200,62 L200,118 L0,240Z', col, 'opacity=".07"') + P('M0,96 L200,-30 L200,-8 L0,118Z', col, 'opacity=".05"') + P('M132,0 L200,0 L200,44Z', col, 'opacity=".10"') +
    inner + `<rect width="200" height="240" fill="url(#${u}fd)"/><rect width="200" height="240" fill="url(#${u}vg)"/></svg>`;
}

/* ---------- human face kit ---------- */
function eye(u, k, cx, cy, o = {}) {
  const { top = 6, bot = 3.5, iris = '#3a2a1c', look = 0, lid = '#16100e', white = '#e9e2d2', r = 3.7, lidFill = null } = o;
  const d = `M${cx - 8.5},${cy} Q${cx},${cy - top} ${cx + 8.5},${cy} Q${cx},${cy + bot} ${cx - 8.5},${cy}Z`;
  return (lidFill ? P(`M${cx - 9.5},${cy} Q${cx},${cy - 10} ${cx + 9.5},${cy} Q${cx},${cy - top} ${cx - 9.5},${cy}Z`, lidFill) : '') +
    `<clipPath id="${u}e${k}"><path d="${d}"/></clipPath>` + P(d, white) +
    `<g clip-path="url(#${u}e${k})">${C(cx + look, cy - 0.3, r, iris)}${C(cx + look, cy - 0.3, r * 0.48, '#08080c')}${C(cx + look - 1.4, cy - 1.8, 0.9, '#fff')}<rect x="${cx - 9}" y="${cy - 8}" width="18" height="${8 - top * 0.32}" fill="#000" opacity=".28"/></g>` +
    L(`M${cx - 9.5},${cy + 0.6} Q${cx},${cy - top - 1.2} ${cx + 9.5},${cy + 0.4}`, lid, 2.3) +
    (bot > 0 ? L(`M${cx - 6},${cy + bot * 0.62 + 1.2} Q${cx},${cy + bot * 0.62 + 2.4} ${cx + 6},${cy + bot * 0.62 + 1.2}`, lid, 0.8, 'opacity=".35"') : '');
}
const EYE_MOOD = { neutral: { top: 6, bot: 3.5 }, happy: { top: 5.5, bot: -1.2 }, angry: { top: 3.8, bot: 3 }, worried: { top: 7.2, bot: 4, r: 3.2 } };
const BROW_MOOD = { neutral: [0, 1], happy: [-2.5, -1], angry: [5, -3], worried: [-5, 2.5] };
function brow(side, cx, cy, mood, col, th = 4.6, adj = [0, 0]) {
  const [iy0, oy0] = BROW_MOOD[mood] || BROW_MOOD.neutral; const iy = iy0 + adj[0], oy = oy0 + adj[1];
  const xi = cx - side * 10, xo = cx + side * 13, xm = cx + side * 3, my = (iy + oy) / 2 - 1.6;
  return P(`M${xo},${cy + oy + 1} L${xm},${cy + my - th / 2} L${xi},${cy + iy - th / 2} L${xi},${cy + iy + th / 2} L${xm},${cy + my + th / 2 - 0.6}Z`, col);
}
function mouth(type, cx, cy, lip, sk) {
  const t = `transform="translate(${cx} ${cy})"`;
  const ln = (d, w = 2.2) => L(d, lip, w, t);
  const under = P('M-6,4.5 Q0,7.5 6,4.5 Q0,6 -6,4.5Z', sk[1], t + ' opacity=".8"');
  switch (type) {
    case 'smirkR': return ln('M-9,1.5 Q-2,2.5 4,0.5 L11,-4') + L('M11,-6.5 L13,-3', lip, 1, t + ' opacity=".6"') + under;
    case 'smirkL': return ln('M9,1.5 Q2,2.5 -4,0.5 L-11,-4') + L('M-11,-6.5 L-13,-3', lip, 1, t + ' opacity=".6"') + under;
    case 'smile': return ln('M-11,-2.5 Q0,5.5 11,-2.5') + L('M-13,-4.5 L-11,-1.5 M13,-4.5 L11,-1.5', lip, 1, t + ' opacity=".6"') + under;
    case 'frown': return ln('M-8,2.5 Q0,-2.5 8,2.5') + under;
    case 'flat': return ln('M-9,0.5 L9,-0.5') + under;
    case 'grit': return P('M-11,-4 L11,-2.5 L9,4.5 L-8,3.5Z', lip, t) + P('M-8.6,-2.2 L9,-1 L8,2.6 L-7,1.8Z', '#efe9dc', t) + L('M-8,0 L8.6,0.9', lip, 0.9, t) + L('M-13,-6.5 L-11,-3', lip, 1, t + ' opacity=".6"') + under;
    case 'grin': return P('M-13,-3.5 Q0,0.5 13,-3.5 Q9,7 0,7 Q-9,7 -13,-3.5Z', '#f4efe4', t) + L('M-13,-3.5 Q0,0.5 13,-3.5 Q9,7 0,7 Q-9,7 -13,-3.5Z', lip, 1.6, t) + L('M-9,2.2 Q0,4.6 9,2.2', lip, 0.7, t + ' opacity=".5"') + L('M-15,-5.5 L-13,-2.5 M15,-5.5 L13,-2.5', lip, 1, t + ' opacity=".6"');
    case 'oh': return `<ellipse cx="${cx}" cy="${cy + 1}" rx="4.5" ry="3.6" fill="${lip}"/>` + under;
    case 'wry': return ln('M-9,-1 Q-3,2.5 2,1 Q6,0 10,1.5') + under;
    default: return ln('M-9,0 L9,0');
  }
}
// head: angular frontal mask, light from upper-left, shadow plane on the right, coloured rim on far edge
function head(sk, rim, o = {}) {
  const [b, s, h] = sk; const j = o.jaw || 0; // j widens/narrows the jaw
  const hd = `M67,80 Q66,48 100,48 Q134,48 133,80 L132,110 L${124 + j},136 L${110 + j * 0.5},152 L${90 - j * 0.5},152 L${76 - j},136 L68,110Z`;
  return P('M68,97 L61.5,94 L60.5,110 L67,119Z', b) + P('M66,100 L63,99 L63,109 L66,113Z', s) + P('M132,97 L138.5,94 L139.5,110 L133,119Z', s) + L('M138.5,94 L139.5,110 L134,118', rim, 1.4) +
    P(hd, b) +
    P(`M72,80 Q73,60 92,54 L85,72 L79,98 L73,106Z`, h, 'opacity=".55"') +
    P(`M118,50 Q134,54 133,80 L132,110 L${124 + j},136 L${110 + j * 0.5},152 L98,152 L108,141 L117,124 L121,106 L115,93 L119,76Z`, s) +
    P(`M133,80 L132,110 L${124 + j},136 L${111 + j * 0.5},151.5 L${121 + j},134 L128.6,110 L129.6,80 Q130,64 123,55 Q133,63 133,80Z`, rim, 'opacity=".95"') +
    // eye sockets, nose, philtrum, chin
    P('M73,95 L95,93 L96,99 L75,101Z', s, 'opacity=".45"') + P('M105,93 L127,95 L125,101 L104,99Z', '#000', 'opacity=".18"') +
    P('M102,96 L108.5,118 L101,124.5 L101,116Z', s) + P('M92.5,119 L100.5,124.5 L108.5,118 L105,122.6 L99,124Z', '#000', 'opacity=".3"') + L('M97.5,100 L95.5,117', h, 1.6, 'opacity=".7"') +
    P('M92,150 L100,146 L108,150 L104,152 L96,152Z', s, 'opacity=".6"');
}
function neck(sk) { return P('M84,138 L83,180 L117,180 L116,138Z', sk[1]) + P('M84,160 L83,180 L106,180 L93,157Z', sk[0]) + P('M84,138 L116,138 L112,150 L100,156 L88,150Z', '#000', 'opacity=".28"'); }

function human(u, mood, c) {
  const em = { ...(EYE_MOOD[mood] || EYE_MOOD.neutral), ...(c.eye || {}), ...((c.eyeMood || {})[mood] || {}) };
  const bm = c.browMood || mood;
  const tilt = (c.tilt || 0) + ((c.tiltMood || {})[mood] || 0);
  const face = head(c.sk, c.rim, c) + (c.under || '') +
    eye(u, 'l', 84, 101, em) + eye(u, 'r', 116, 101, { ...em, look: (em.look || 0) }) +
    brow(-1, 84, 89, bm, c.brow, c.browTh, c.browAdjL) + brow(1, 116, 89, bm, c.brow, c.browTh, c.browAdjR) +
    mouth((c.mouths || {})[mood] || 'flat', 100 + (c.mx || 0), 135 + (c.my || 0), c.lip, c.sk);
  return (c.back || '') + (c.body || '') + `<g transform="rotate(${tilt} 100 168)">` + (c.hairBack || '') + neck(c.sk) + '</g>' + (c.collar || '') +
    `<g transform="rotate(${tilt} 100 168)">` + face + (c.hair || '') + (c.over || '') + '</g>' + (c.front || '');
}

/* ---------- ODA ---------- */
function oda(u, mood) {
  const sk = ['#8e5c3e', '#5c3826', '#b07a52'], rim = COL.oda, navy = '#1f2b47', navyS = '#121a2d', navyH = '#31446e';
  const body = P('M6,240 L14,200 L58,178 L84,168 L116,168 L142,178 L186,200 L194,240Z', navy) +
    P('M116,168 L142,178 L186,200 L194,240 L120,240 L128,200Z', navyS) +
    P('M142,177 L186,199 L194,240 L189,240 L182,203 L141,181.5Z', rim) +
    P('M14,200 L58,178 L62,184 L20,206Z', navyH) +
    // torn-off epaulette: unfaded patch, stitch holes, loose threads
    P('M24,203 L54,188 L58,197 L28,212Z', '#2a3a60') + L('M24,203 L54,188 L58,197 L28,212Z', '#8fa0c8', 0.9, 'stroke-dasharray="2 2.4" opacity=".8"') + L('M30,210 L27,219 M41,205 L40,213 M52,199 L55,206', '#c9b78a', 0.9) +
    P('M86,170 L100,214 L114,170Z', '#2b2f39') + P('M100,214 L114,170 L104,176Z', '#1b1e26') +
    L('M88,176 L100,182 L112,176', '#4a505e', 1.2);
  const collar = P('M85,150 L60,166 L52,200 L84,222 L97,186Z', navy) + P('M85,150 L60,166 L57,178 L84,160Z', navyH) + P('M52,200 L84,222 L78,240 L40,240Z', navyH, 'opacity=".5"') + L('M52,200 L84,222 L80,240', navyS, 1.6) +
    P('M115,150 L140,166 L148,200 L116,222 L103,186Z', navyS) + P('M115,150 L140,166 L148,200 L144.5,199 L137.5,168.5 L116,154.5Z', rim) + L('M148,200 L116,222 L120,240', '#0b101c', 1.6) +
    C(66, 184, 1.3, '#0b101c') + C(71, 190, 1.3, '#0b101c') + // pin holes where rank used to be
    C(82, 232, 4, '#b98a3a') + C(81.2, 231.2, 1.6, '#f1cf82') + C(118, 232, 4, '#7a5a26') + C(119, 231, 1.4, rim);
  const hairBack = C(121, 41, 13, '#1c1a22') + P('M121,28 A13,13 0 0 1 134,41 L130.5,41 A9.5,9.5 0 0 0 121,31.5Z', rim) + L('M112,36 Q120,32 128,38', '#b9bbc6', 1.2, 'opacity=".7"');
  const hair = P('M66,98 L64,74 Q63,39 100,39 Q137,39 136,74 L134,98 L130,81 Q126,63 109,58.5 L100,62 L91,58.5 Q74,63 70,81Z', '#24212b') +
    P('M118,41 Q137,45 136,74 L134,98 L130,81 Q127,66 114,60Z', '#15131a') + P('M136,74 L134,98 L131.6,86 L132.6,72 Q132,54 122,45 Q136,52 136,74Z', rim) +
    P('M97,60.5 Q90,47 76,43 L83,40.5 Q96,45 101.5,60.5Z', '#d4d5de') + P('M90,58 Q84,51 72,52 L74,48.5 Q86,48 93,57Z', '#8f909c') + P('M108,58.5 Q112,47 124,43.5 L119,42 Q109,47 105,60Z', '#8f909c') +
    L('M72,70 Q78,56 92,50', '#3a3644', 1.2);
  const under = L('M77,116 Q80,124 79,131', sk[1], 1, 'opacity=".7"') + L('M122,116 Q120,124 121,131', '#000', 1, 'opacity=".25"') + L('M72,104 L77,106 M72,99 L76,100', sk[1], 0.9, 'opacity=".8"') +
    L('M76,110 Q84,113 92,110', sk[1], 0.9, 'opacity=".6"') + L('M108,110 Q116,113 124,110', '#000', 0.9, 'opacity=".2"');
  const scar = L('M78,80 L83.5,95', '#e3b196', 1.8) + L('M85.5,106.5 L88,115', '#e3b196', 1.5) + L('M77,80 L82.5,95', sk[1], 0.6, 'opacity=".7"');
  return human(u, mood, { sk, rim, lip: '#3b1f1a', brow: '#1d1a22', browTh: 4.4, tilt: -3, body, collar, hairBack, hair, under, over: scar,
    eye: { iris: '#3b2616', lid: '#170f0c' }, eyeMood: { neutral: { top: 5.2 } },
    mouths: { neutral: 'smirkL', happy: 'smile', angry: 'flat', worried: 'frown' }, browAdjR: mood === 'neutral' ? [-1.5, -1] : [0, 0] });
}

/* ---------- TAM ---------- */
function tam(u, mood) {
  const sk = ['#603b28', '#3a2117', '#82543a'], rim = COL.tam, st = '#7b8491', stS = '#434a55', stH = '#b4bcc8';
  const body = P('M16,240 L22,206 Q30,188 58,181 L86,170 L114,170 L134,178 L134,240Z', sk[0]) + P('M22,206 Q30,188 58,181 L64,184 Q38,192 30,208Z', sk[2]) + P('M96,170 L114,170 L134,178 L134,240 L104,240Z', sk[1]) +
    P('M60,240 L64,192 L83,176 L100,204 L117,176 L136,190 L140,240Z', '#2b3038') + P('M100,204 L117,176 L136,190 L140,240 L108,240Z', '#1b1f26') + L('M64,192 L83,176 L100,204 L117,176', '#4b525e', 1.3) +
    P('M70,206 L92,210 L91,222 L69,218Z', '#3a404b') + L('M73,211 L88,214', rim, 1.2) +
    // prosthetic shoulder + arm
    P('M128,180 L142,174 L150,240 L131,240Z', '#16181d') + L('M131,186 L143,181 M132,196 L145,191 M133,206 L146,201', '#2c3038', 1.4) +
    P('M146,214 L190,212 L196,240 L152,240Z', stS) + P('M158,218 L170,217.5 L172,240 L160,240Z', '#22262d') + P('M161,220 L166,220 L167,240 L162,240Z', stH, 'opacity=".8"') + P('M176,216 L190,215 L191,222 L177,223Z', rim) + P('M180,226 L184,226 L186,240 L182,240Z M188,226 L191,226 L194,240 L190,240Z', '#111') +
    P('M137,214 Q134,188 150,176 Q168,166 184,178 Q196,190 192,214Z', st) + P('M192,214 Q196,190 184,178 Q176,172 168,171 Q180,184 176,214Z', stS) + P('M150,176 Q168,166 184,178 Q194,188 193,206 L189.5,205 Q190,190 181.5,181.5 Q168,172 152,179.5Z', rim) +
    P('M141,206 Q141,190 152,181 L156,184 Q146,192 146,207Z', stH) + L('M137,214 L192,214', '#1b1e24', 2) + L('M160,172 L156,214', stS, 1.2) +
    C(166, 196, 10, '#1b1e24') + C(166, 196, 7, rim) + C(166, 196, 4.2, '#2a2e36') + P('M163,195 L169,195 L169,197 L163,197Z', stH) + C(148, 208, 1.6, '#1b1e24') + C(184, 207, 1.6, '#1b1e24') + C(178, 184, 1.4, '#1b1e24') +
    L('M140,178 Q132,168 126,172', '#c7372b', 1.6) + L('M144,176 Q138,163 129,167', '#e0c04a', 1.4);
  const twist = P('M79,58 Q70,32 81,15 Q90,1 103,6 Q119,3 123,19 Q129,36 121,58Z', '#17110f') + P('M108,6 Q119,5 123,19 Q129,36 121,58 L112,58 Q120,36 114,18Z', '#0c0807') +
    P('M113,6.5 Q121,8 123,19 Q128,36 121.5,57 L118.6,57 Q124.6,37 120,20 Q118,11 113,6.5Z', rim) +
    L('M84,50 Q92,40 86,28 M92,54 Q102,40 94,24 Q92,16 97,10 M102,54 Q110,42 104,28 M88,22 Q94,16 92,10', '#3a2a22', 1.6);
  const rag = P('M75,45 L125,40 L127,56 L77,60Z', rim) + P('M100,42.5 L125,40 L127,56 L103,58Z', '#c9531f') + L('M79,50 L98,48 M82,55 L94,54', '#ffb08a', 1.1) +
    P('M123,42 L143,31 L146,37 L139,40 L143,45 L128,51Z', rim) + P('M125,50 L146,53 L143,59 L147,64 L138,63 L124,56Z', '#c9531f') + C(125, 48, 4.2, '#e0632a');
  const hair = P('M67,82 Q66,48 100,48 Q134,48 133,82 L131,96 L127,76 Q119,60 100,60 Q81,60 73,76 L69,96Z', '#150d0b', 'opacity=".62"') + twist + rag;
  const gog = P('M65,63 Q100,56 135,63 L135,74 Q100,67 65,74Z', '#23252b') + P('M100,59.6 Q118,60 135,63 L135,74 Q118,70 100,67.8Z', '#14151a') +
    C(84, 69, 11.5, '#565d68') + C(116, 69, 11.5, '#3d434d') + C(84, 69, 8.6, '#101216') + C(116, 69, 8.6, '#0c0d11') +
    L('M78.5,66 A6.5,6.5 0 0 1 86,62.6', rim, 2) + L('M110.5,66 A6.5,6.5 0 0 1 118,62.6', rim, 2) + L('M87,74.5 L90,72', '#ffd0b0', 1.2) + L('M119,74.5 L122,72', '#ffd0b0', 1.2) +
    P('M95.5,66 L104.5,66 L104.5,72 L95.5,72Z', '#2e3138') + L('M116,57.5 A11.5,11.5 0 0 1 127.5,69', rim, 1.6);
  const under = P('M71,117 L84,112.5 L87,117.5 L80,119 L83,123 L74,123.5Z', '#120b09', 'opacity=".55"') + P('M97,106 L101,105 L100,109Z', '#120b09', 'opacity=".5"') +
    C(63.5, 114, 3.2, 'none', `stroke="#e8b04a" stroke-width="1.5"`);
  return human(u, mood, { sk, rim, lip: '#24100c', brow: '#120b09', browTh: 5, tilt: 4, body, hair, under, over: gog,
    eye: { iris: '#2a1a10', lid: '#0e0807', white: '#efe8d8' },
    mouths: { neutral: 'smirkR', happy: 'grin', angry: 'grit', worried: 'wry' }, browAdjL: mood === 'neutral' ? [1.5, 0] : [0, 0], browAdjR: mood === 'neutral' ? [-2.5, -2] : [0, 0] });
}

/* ---------- LAZ ---------- */
function laz(u, mood) {
  const sk = ['#e3c5b0', '#a98494', '#f6dfcc'], rim = COL.laz, sh = '#7446b8', shS = '#4b2a80', shH = '#9a6ee0', wc = '#211e2c';
  const pat = `<pattern id="${u}pt" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><path d="M3,2 L7,6 L3,10Z" fill="#e8b04a"/><circle cx="12" cy="11" r="2" fill="#6fe3d6"/><path d="M10,2 h4 v1.6 h-4Z" fill="#ff7a9a"/></pattern>`;
  const sh1 = 'M12,240 L20,205 L60,183 L86,171 L114,171 L140,183 L180,205 L188,240Z';
  const body = `<defs>${pat}</defs>` + P(sh1, sh) + P(sh1, `url(#${u}pt)`, 'opacity=".85"') + P('M118,171 L140,183 L180,205 L188,240 L130,240Z', shS, 'opacity=".7"') + P('M140,182 L180,204 L188,240 L183.5,240 L176.5,207 L139,186.5Z', rim) +
    P('M50,240 L57,195 L79,181 L100,238 L121,181 L143,195 L150,240Z', wc) + P('M100,238 L121,181 L143,195 L150,240Z', '#14121b') + L('M57,195 L79,181 L100,238', '#3d3850', 1.5) + L('M121,181 L143,195', '#3d3850', 1.2) +
    P('M87,172 L100,222 L113,172Z', sk[0]) + P('M100,222 L113,172 L104,180Z', sk[1]) + L('M90,178 Q100,200 110,178', '#e8b04a', 1) + C(100, 196, 2.6, '#e8b04a') +
    C(92, 232, 2.2, '#e8b04a') + C(108, 232, 2.2, '#9c7430');
  const collar = P('M86,164 L58,178 L70,202 L97,190Z', shH) + P('M86,164 L58,178 L62,186 L86,172Z', '#c3a0f5') + P('M114,164 L142,178 L130,202 L103,190Z', sh) + P('M114,164 L142,178 L139,184.5 L115.5,169.5Z', rim) +
    `<g opacity=".8">${P('M66,180 L70,184 L66,188Z', '#e8b04a')}${C(80, 186, 1.8, '#6fe3d6')}${C(126, 188, 1.8, '#6fe3d6')}${P('M132,180 h4 v1.6 h-4Z', '#ff7a9a')}</g>`;
  const hair = P('M66,96 L65,76 Q63,40 100,38 Q137,40 135,76 L134,96 L130,80 Q124,61 106,63 Q88,55 75,66 L70,80Z', '#1c1925') + P('M116,40 Q137,46 135,76 L134,96 L130,80 Q126,66 116,63Z', '#100e17') +
    P('M135,76 L134,96 L131.6,86 L132,74 Q132,54 121,44 Q136,52 135,76Z', rim) + P('M76,57 Q96,43 121,50 Q99,47 81,61Z', '#5a5270') + P('M73,66 Q84,54 100,52 Q86,57 77,69Z', '#3a3550') +
    L('M97,58 Q83,68 88,86', '#1c1925', 2.6) + L('M96,58.5 Q83.5,68 87,84', '#5a5270', 0.8) + P('M66,96 L67,84 L71,90 L70,104Z', '#1c1925') + P('M134,96 L133,84 L129.5,90 L130.5,104Z', '#100e17');
  const under = P('M100,126.2 Q92,125.6 84.5,131 Q93,129.4 100,129.6 Q107,129.4 115.5,131 Q108,125.6 100,126.2Z', '#1c1925') + P('M97,143 L103,143 L101.5,147 L98.5,147Z', '#1c1925', 'opacity=".55"');
  const d = 9, front = P('M150,240 L156,213 L184,215 L190,240Z', shH) + P('M170,214 L184,215 L190,240 L174,240Z', sh) + P('M154,213 L186,215 L186,221 L154,219Z', '#e9e0f5') +
    P('M157,214 L155,196 L162,186 L179,187 L184,198 L182,215Z', sk[0]) + P('M172,187 L179,187 L184,198 L182,215 L172,215Z', sk[1]) +
    P('M160,190 L157,168 L164,165 L168,188Z', sk[0]) + P('M172,191 L177,171 L183,173.5 L181,193Z', sk[1]) + L('M183,173.5 L181,193', rim, 1.2) +
    `<g transform="translate(169 158) rotate(14)"><rect x="${-d}" y="${-d}" width="${2 * d}" height="${2 * d}" rx="2.6" fill="#efe9dc"/><path d="M2,${-d} L${d - 2.6},${-d} Q${d},${-d} ${d},${-d + 2.6} L${d},${d - 2.6} Q${d},${d} ${d - 2.6},${d} L2,${d}Z" fill="#b9aecd"/><path d="M${d - 1.8},${-d + 1} L${d - 1.8},${d - 1}" stroke="${rim}" stroke-width="1.6"/>${C(-4.5, -4.5, 1.7, '#16131d')}${C(0, 0, 1.7, '#16131d')}${C(4.5, 4.5, 1.7, '#16131d')}${C(-4.5, 4.5, 1.7, '#16131d')}${C(4.5, -4.5, 1.7, '#16131d')}</g>`;
  return human(u, mood, { sk, rim, lip: '#5b2a35', brow: '#1c1925', browTh: 3.6, tilt: 6, my: 1, body, collar, hair, under, front, jaw: -2,
    eye: { iris: '#4a6a70', lid: '#1c1520', lidFill: '#c7a3aa' }, eyeMood: { neutral: { top: 3.4, bot: 3 }, happy: { top: 3.6, bot: -0.6 }, angry: { top: 2.6, bot: 2.6 }, worried: { top: 6.4, bot: 3.8 } },
    mouths: { neutral: 'smirkR', happy: 'smile', angry: 'flat', worried: 'oh' }, browAdjR: mood === 'neutral' ? [-3, -2.5] : [0, 0] });
}

/* ---------- VOSS ---------- */
function voss(u, mood) {
  const sk = ['#ead6cc', '#b497a6', '#fbeee6'], rim = COL.voss, suit = '#1d1f29', suitS = '#101118', suitH = '#343848';
  const body = P('M4,240 L10,202 L20,194 L66,178 L80,175 L100,200 L120,175 L134,178 L180,194 L190,202 L196,240Z', suit) + P('M120,175 L134,178 L180,194 L190,202 L196,240 L112,240Z', suitS) +
    P('M134,177 L180,193 L190,201 L196,240 L191.5,240 L186,204 L178,197.5 L133,182Z', rim) + P('M10,202 L20,194 L66,178 L68,182 L24,198 L16,205Z', suitH) +
    P('M80,175 L100,200 L92,240 L74,240 L62,196Z', suitH, 'opacity=".55"') + L('M62,196 L74,240 M80,175 L62,196', '#080910', 1.4) + P('M120,175 L100,200 L108,240 L126,240 L138,196Z', '#0a0b11') + L('M138,196 L126,240', '#2a2d3a', 1) +
    P('M92,240 L100,200 L108,240Z', '#e8e6ee') + P('M100,200 L108,240 L101,240Z', '#b9b4c8') + P('M97,206 L103,206 L105.5,240 L94.5,240Z', '#2a2231') + P('M100,206 L103,206 L105.5,240 L100,240Z', '#18131d') +
    P('M36,212 L52,207 L53,211 L37,216Z', '#f1eff5', 'opacity=".9"');
  const collar = P('M83,143 L79,182 L99,196 L99,164Z', '#f4f2f7') + P('M117,143 L121,182 L101,196 L101,164Z', '#c9c3d6') + L('M117,143 L121,182', rim, 1.3) + L('M83,143 L79,182 L99,196', '#fff', 0.8) +
    P('M100,189 L105,196 L100,203 L95,196Z', rim) + P('M100,189 L105,196 L100,196Z', '#ffb3c6') + C(100, 196, 9, rim, 'opacity=".18"');
  const hair = P('M66,97 L65,76 Q63,39 100,37.5 Q137,39 135,76 L134,97 L130.5,80 Q129,66 119,61 L88,64.5 L84,57 L81.5,64 Q72,68 70,82Z', '#cdbf9f') +
    P('M112,38.5 Q137,43 135,76 L134,97 L130.5,80 Q129,66 119,61Z', '#8d836f') + P('M135,76 L134,97 L131.8,87 L132,74 Q132,54 120,43 Q136,50 135,76Z', rim) +
    P('M86,60 Q106,42 131,60 Q110,51 89,64Z', '#f1e8cf') + P('M83,57 Q78,48 82,40 L85,40 Q82,49 85,57Z', '#8d836f') + P('M82,60 Q72,60 68,76 Q76,66 83,64.5Z', '#f1e8cf', 'opacity=".8"') + L('M92,56 Q108,46 124,54', '#8d836f', 0.9);
  // rimless glasses: left lens fully flared, right lens a cold window
  const gl = `<rect x="72" y="92.5" width="24" height="17" rx="4.5" fill="#fdfbff" opacity=".93"/><path d="M72,104 L90,92.5 L96,92.5 L96,96 L76,109.5 Q72,109.5 72,105Z" fill="${rim}" opacity=".35"/>` +
    `<rect x="104" y="92.5" width="24" height="17" rx="4.5" fill="#fff" opacity=".10"/><path d="M106,107 L119,92.5 L124,92.5 L109,109.5Z" fill="#fff" opacity=".55"/>` +
    `<rect x="72" y="92.5" width="24" height="17" rx="4.5" fill="none" stroke="#fff" stroke-width=".9" opacity=".9"/><rect x="104" y="92.5" width="24" height="17" rx="4.5" fill="none" stroke="#fff" stroke-width=".9" opacity=".75"/>` +
    L('M96,99 Q100,96.5 104,99', '#f4f2f7', 1.3) + L('M72,98 L63,96 M128,98 L137,96', '#f4f2f7', 1.1);
  const bm = mood === 'happy' ? 'neutral' : mood;
  return human(u, mood, { sk, rim, lip: '#6b2f42', brow: '#8d836f', browTh: 3.4, tilt: mood === 'worried' ? -2 : 0, body, collar, hair, over: gl, jaw: -3, browMood: bm,
    eye: { iris: '#7f9aa8', lid: '#3a2d36', r: 3.1 }, eyeMood: { neutral: { top: 4.6, bot: 3 }, happy: { top: 4.6, bot: 3 }, angry: { top: 3.4, bot: 2.6 }, worried: { top: 6, bot: 3.4, r: 2.6 } },
    mouths: { neutral: 'grin', happy: 'grin', angry: 'grin', worried: 'wry' }, browAdjL: mood === 'angry' ? [-2, 1] : [0, 0], browAdjR: mood === 'angry' ? [-2, 1] : [0, 0] });
}

/* ---------- KETTLE ---------- */
function kettle(u, mood) {
  const c = COL.kettle, b = '#2c7872', s = '#174a48', h = '#5db8ad', bk = '#15171c';
  const hot = mood === 'angry' || mood === 'worried';
  const scr = mood === 'angry' ? '#ff8a6a' : c;
  const steam = (d, w, o) => L(d, '#e6fffb', w, `opacity="${o}"`);
  let st = steam('M20,104 Q10,90 20,78 Q30,66 20,52', 3.2, 0.5) + steam('M30,100 Q38,88 30,78', 2.2, 0.35);
  if (mood === 'happy') st = steam('M20,104 Q12,92 20,82 Q27,73 21,64', 2.6, 0.45) + P('M30,62 q4,-7 8,0 q4,-7 8,0 q0,6 -8,12 q-8,-6 -8,-12Z', c, 'opacity=".75" transform="rotate(-12 38 68) scale(.8) translate(8 14)"');
  if (hot) st = steam('M20,104 Q6,88 18,72 Q32,56 16,36 Q8,26 14,14', 4.4, 0.6) + steam('M30,100 Q42,86 32,70 Q24,56 34,42', 3.4, 0.45) + steam('M10,98 Q0,84 8,70', 2.6, 0.4) + steam('M88,80 Q82,68 90,58 M112,80 Q120,66 112,54', 2.4, 0.4);
  const face = {
    neutral: P('M82,150 h13 v4.5 h-13Z M105,150 h13 v4.5 h-13Z', scr) + L('M84,147 L95,147 M105,147 L116,147', scr, 1.4, 'opacity=".55"') + L('M92,169 L108,169', scr, 3),
    happy: L('M82,155 L88.5,148 L95,155 M105,155 L111.5,148 L118,155', scr, 3.2) + L('M90,166 Q100,175 110,166', scr, 3),
    angry: L('M81,146 L96,152 M119,146 L104,152', scr, 3.4) + P('M84,154 h9 v4 h-9Z M107,154 h9 v4 h-9Z', scr) + L('M87,171 L92,166 L97,171 L102,166 L107,171 L112,166', scr, 2.6),
    worried: C(88, 153, 5.5, 'none', `stroke="${scr}" stroke-width="2.6"`) + C(112, 153, 5.5, 'none', `stroke="${scr}" stroke-width="2.6"`) + L('M80,143 L92,140 M120,143 L108,140', scr, 2.2) + L('M88,171 Q92,166 96,171 Q100,176 104,171 Q108,166 112,171', scr, 2.6) + P('M124,140 q4,7 0,9 q-4,-2 0,-9Z', scr),
  }[mood] || '';
  const lidT = hot ? 'rotate(-7 100 100) translate(0 -5)' : '';
  return P('M0,214 L200,214 L200,240 L0,240Z', '#161a22') + L('M0,214 L200,214', '#2c3442', 1.6) + P('M30,214 L170,214 L186,240 L14,240Z', '#000', 'opacity=".35"') +
    `<g transform="translate(100 218) scale(1.13) translate(-97 -218)">` + st +
    // handle
    P('M144,122 Q192,112 190,156 Q188,192 152,196 L151,183 Q174,180 176,156 Q177,132 146,136Z', bk) + P('M150,121 Q192,113 190,156 Q189,176 178,186 Q186,172 185.5,156 Q186,120 150,125Z', c, 'opacity=".9"') + L('M150,131 Q170,128 176,140', '#3a3f4a', 1.6) +
    // spout
    P('M56,156 L24,120 L18,106 L34,104 L64,134Z', b) + P('M56,156 L24,120 L18,106 L22,106 L34,121 L60,146Z', s) + P('M18,106 L34,104 L33,109 L20,111Z', bk) + L('M34,104 L64,134', h, 1.6) +
    // body
    P('M42,206 L50,142 Q58,100 100,98 Q142,100 150,142 L158,206Z', b) + P('M108,98 Q142,102 150,142 L158,206 L122,206 Q134,150 108,98Z', s) + P('M52,150 Q58,112 86,102 Q70,116 64,152 L60,196 L50,196Z', h, 'opacity=".75"') +
    P('M132,106 Q146,118 150,142 L158,206 L153.5,206 L146,143 Q142,122 132,106Z', c) +
    // dent
    P('M118,112 L134,120 L138,138 L124,132Z', '#103735') + L('M118,112 L124,132 L138,138', h, 1, 'opacity=".7"') + L('M66,188 L74,182 M70,192 L80,186', s, 1.2) +
    // lid + knob
    `<g transform="${lidT}">` + P('M66,104 Q100,82 134,104 L132,108 L68,108Z', '#aab4bd') + P('M104,89.5 Q122,92 134,104 L132,108 L110,108Z', '#5c6670') + L('M70,104 Q100,86 118,93', '#e8eef2', 1.4) + P('M92,90 L94,78 L106,78 L108,90Z', bk) + P('M90,78 Q100,68 110,78 L108,82 L92,82Z', '#22252c') + L('M94,76 Q99,72 104,74', '#4a505c', 1.2) + '</g>' +
    // base ring
    P('M38,204 L162,204 L166,218 L34,218Z', bk) + P('M38,204 L162,204 L162.6,207 L37.4,207Z', '#3a3f4a') + C(54, 212, 2.4, mood === 'angry' ? '#ff5a4a' : '#7dff9a') + C(54, 212, 5, mood === 'angry' ? '#ff5a4a' : '#7dff9a', 'opacity=".25"') + L('M64,212 L78,212', '#3a3f4a', 2) +
    // display
    C(100, 158, 33, bk) + C(100, 158, 33, 'none', 'stroke="#aab4bd" stroke-width="2.2"') + P('M100,125 A33,33 0 0 1 133,158 L130,158 A30,30 0 0 0 100,128Z', c) + C(100, 158, 27.5, '#071517') + C(100, 158, 27.5, scr, 'opacity=".10"') +
    `<g>${face}</g>` + `<g opacity=".16" stroke="#000" stroke-width="1.2">${[138, 144, 150, 156, 162, 168, 174, 180].map((y) => `<path d="M72,${y} H128"/>`).join('')}</g>` + L('M80,144 A24,24 0 0 1 94,135', '#fff', 2.2, 'opacity=".3"') +
    // tape label + cables taped into base
    `<g transform="rotate(-5 80 196)">${P('M60,190 L104,190 L106,193 L104,200 L60,200 L58,196Z', '#e4dcc4')}<text x="82" y="197.6" font-family="'Courier New',monospace" font-weight="700" font-size="5.6" text-anchor="middle" fill="#2a2a2a">DO NOT UNPLUG</text></g>` +
    L('M148,212 Q168,214 174,226 Q178,234 176,240', '#c7372b', 2.6) + L('M152,216 Q176,216 186,228 Q192,234 196,240', '#e0c04a', 2.2) + L('M144,216 Q160,224 158,240', '#22252c', 3.2) +
    P('M138,208 L158,204 L160,214 L140,219Z', '#d9d0b6', 'opacity=".95"') + L('M141,211 L157,208', '#b3a98c', 0.8) + P('M160,220 L176,214 L179,221 L163,227Z', '#d9d0b6', 'opacity=".9"') + '</g>';
}

/* ---------- BISCUIT ---------- */
function biscuit(u, mood) {
  const g = '#dd8f47', gs = '#a85f28', gh = '#f3b671', cr = '#f7e6cb', crS = '#d8bd98', rim = '#ffe3c2', dk = '#2a1a12', navy = '#1c2742';
  const flat = mood === 'angry', wide = mood === 'worried';
  const earL = flat ? 'M62,96 L34,74 L80,78Z' : wide ? 'M60,94 L44,56 L84,76Z' : 'M58,94 L54,50 L88,74Z';
  const earLi = flat ? 'M60,90 L42,77 L72,80Z' : wide ? 'M62,88 L50,64 L76,77Z' : 'M62,88 L59,60 L80,75Z';
  const mir = (d) => d.replace(/([ML])(-?[\d.]+),/g, (m, a, x) => `${a}${200 - x},`);
  const ears = P(earL, g) + P(earLi, '#7a3f2a') + P(mir(earL), gs) + P(mir(earLi), '#4f2617') + L(mir(earL).replace('Z', '').split(' ').slice(1).join(' ').replace(/^L/, 'M'), rim, 1.6);
  const cap = `<g transform="rotate(-7 100 70)">` + P('M66,70 Q66,46 100,44 Q134,46 134,70Z', '#f1ede2') + P('M104,44.2 Q134,47 134,70 L112,70 Q116,56 104,44.2Z', '#b9b2a6') + P('M134,70 Q134,52 122,47 Q131,55 130.5,70Z', rim) +
    P('M70,68 L130,68 L130,80 L70,80Z', navy) + P('M104,68 L130,68 L130,80 L104,80Z', '#111a30') + L('M70,70.5 L130,70.5', '#e8b04a', 1.3) +
    P('M68,80 L132,80 Q127,92 100,93 Q73,92 68,80Z', '#11131a') + L('M76,84 Q100,90 124,84', '#e8b04a', 1.6, 'stroke-dasharray="3 2.4"') + L('M70,80.6 L130,80.6', '#3a4160', 1) +
    P('M100,54 L103,61 L110,61 L104.6,65.4 L106.8,72 L100,68 L93.2,72 L95.4,65.4 L90,61 L97,61Z', '#e8b04a') + C(100, 64, 2, '#8a6420') + '</g>';
  const eyeAt = (cx, side) => {
    if (mood === 'happy') return L(`M${cx - 10},${111 + side} Q${cx},${101} ${cx + 10},${111 - side}`, dk, 3);
    const top = flat ? 1 : wide ? -10 : 0; // lid line offset from centre
    const pr = wide ? 5.4 : 2.2, ph = wide ? 5.6 : 7;
    const tiltL = flat ? side * -5 : mood === 'neutral' ? side * -1.2 : 0;
    return `<clipPath id="${u}c${side > 0 ? 'r' : 'l'}"><path d="M${cx - 12},${108 + top - tiltL} L${cx + 12},${108 + top + tiltL} L${cx + 12},124 L${cx - 12},124Z"/></clipPath>` +
      `<g clip-path="url(#${u}c${side > 0 ? 'r' : 'l'})">${C(cx, 108, 10.5, dk)}${C(cx, 108, 9, '#d8c23a')}${C(cx, 108, 9, '#8fae2c', 'opacity=".45"')}<ellipse cx="${cx}" cy="108" rx="${pr}" ry="${ph}" fill="#0d0a08"/>${C(cx - 3, 104.6 + (wide ? -1 : 2), 1.8, '#fff')}</g>` +
      (wide ? '' : L(`M${cx - 11.5},${108 + top - tiltL} L${cx + 11.5},${108 + top + tiltL}`, dk, 3.2));
  };
  const mouthD = mood === 'happy' ? 'M91,131 Q95.5,137 100,131 Q104.5,137 109,131' : mood === 'worried' ? 'M94,135 Q100,131 106,135' : 'M91,136 Q95.5,130.5 100,131.5 Q104.5,130.5 109,136';
  return P('M26,240 Q16,176 58,152 L142,152 Q184,176 174,240Z', g) + P('M118,152 L142,152 Q184,176 174,240 L136,240 Q150,190 118,152Z', gs) + P('M142,152 Q184,176 174,240 L171,240 Q180,180 141,154.5Z', rim) + P('M62,152 L138,152 Q128,170 100,172 Q72,170 62,152Z', '#000', 'opacity=".22"') +
    P('M30,214 Q28,180 56,160 Q40,184 40,222Z', gh, 'opacity=".8"') + P('M70,240 Q66,190 100,178 Q134,190 130,240Z', cr) + P('M100,178 Q134,190 130,240 L112,240 Q120,200 100,178Z', crS) +
    L('M40,196 L52,200 M36,210 L50,214 M160,196 L150,200 M164,210 L152,214', gs, 2.4) +
    // epaulette + ribbons
    P('M30,172 L64,156 L70,168 L36,186Z', '#e8b04a') + P('M30,172 L64,156 L65.5,159 L31.5,175Z', '#f8dc98') + L('M34,184 L32,196 M40,182 L38,195 M46,179 L45,192 M52,176 L51,189 M58,173 L58,186 M64,170 L65,182', '#c08a2c', 2.2) + C(50, 170, 3, '#b0392c') +
    P('M112,196 h7 v5 h-7Z', '#c7372b') + P('M119,196 h7 v5 h-7Z', '#e8e2d0') + P('M112,201 h7 v5 h-7Z', '#3d6fb0') + P('M119,201 h7 v5 h-7Z', '#e8b04a') +
    ears +
    // head
    P('M50,114 Q50,80 80,74 L120,74 Q150,80 150,114 Q150,142 124,154 L76,154 Q50,142 50,114Z', g) + P('M50,112 L36,124 L52,126 L42,140 L62,142Z', g) + P('M150,112 L164,124 L148,126 L158,140 L138,142Z', gs) +
    P('M124,75 Q150,82 150,114 Q150,142 124,154 L112,154 Q136,136 134,110 Q133,90 124,75Z', gs) + P('M150,114 Q150,140 126,153 Q145.5,138 146,114 Q146,92 134,80 Q150,90 150,114Z', rim) + L('M164,124 L148,126 L158,140', rim, 1.4) +
    P('M56,104 Q58,86 78,79 Q66,90 63,108Z', gh) +
    P('M92,92 L96,104 L100,93 L104,104 L108,92 L106,90 L94,90Z', gs) + L('M54,112 L66,114 M54,120 L64,120 M146,112 L136,114 M146,120 L137,120', '#8a4a1e', 2.4) +
    `<ellipse cx="100" cy="133" rx="23" ry="15" fill="${cr}"/><path d="M100,118 A23,15 0 0 1 100,148 Q112,134 100,118Z" fill="${crS}"/>` +
    P('M95,123.5 L105,123.5 L100,129.5Z', '#c9705e') + L('M100,129.5 L100,131.5', dk, 1.6) + L(mouthD, dk, 2) +
    L('M82,130 L52,125 M82,134 L50,136 M83,138 L56,146 M118,130 L148,125 M118,134 L150,136 M117,138 L144,146', '#fff6e6', 1, 'opacity=".85"') +
    eyeAt(78, -1) + eyeAt(122, 1) + cap;
}

/* ---------- PIP ---------- */
function pip(u, mood) {
  const c = COL.pip, sh = '#55604f', shS = '#333b31', shH = '#8b987f', dk = '#14171a';
  const droop = mood === 'worried', perk = mood === 'happy';
  const ant = droop ? 'M138,98 Q146,70 160,66' : perk ? 'M138,98 Q140,66 150,42' : 'M138,98 Q142,70 150,50';
  const tip = droop ? [162, 66] : perk ? [150, 40] : [151, 48];
  const lens = (cx, side) => {
    const ir = mood === 'worried' ? 6 : 9;
    let lidp = '';
    if (mood === 'happy') lidp = P(`M${cx - 22},136 Q${cx},118 ${cx + 22},136 L${cx + 22},160 L${cx - 22},160Z`, sh) + L(`M${cx - 19.5},137 Q${cx},119.5 ${cx + 19.5},137`, dk, 2.4);
    else if (mood === 'angry') lidp = P(`M${cx - 22},${106} L${cx + 22},${106} L${cx + 22},${130 - side * 9} L${cx - 22},${130 + side * 9}Z`, shS) + L(`M${cx - 20},${130 + side * 9} L${cx + 20},${130 - side * 9}`, dk, 2.4);
    else if (mood === 'worried') lidp = P(`M${cx - 22},${106} L${cx + 22},${106} L${cx + 22},${124 + side * 7} L${cx - 22},${124 - side * 7}Z`, shS) + L(`M${cx - 20},${124 - side * 7} L${cx + 20},${124 + side * 7}`, dk, 2.4);
    else lidp = P(`M${cx - 22},106 L${cx + 22},106 L${cx + 22},119 L${cx - 22},119Z`, shS) + L(`M${cx - 18},119.5 L${cx + 18},119.5`, dk, 2);
    return C(cx, 136, 24, dk) + C(cx, 136, 24, 'none', `stroke="${shH}" stroke-width="2"`) + `<clipPath id="${u}l${side > 0 ? 'r' : 'l'}"><circle cx="${cx}" cy="136" r="20"/></clipPath>` +
      `<g clip-path="url(#${u}l${side > 0 ? 'r' : 'l'})">${C(cx, 136, 20, '#0b1210')}${C(cx, 136, 15.5, '#1d3320')}${C(cx, 137, ir + 3.5, c, 'opacity=".35"')}${C(cx, 137, ir, c)}${C(cx, 137, ir * 0.5, '#0b1210')}${P(`M${cx - 20},146 Q${cx},160 ${cx + 20},146 L${cx + 20},160 L${cx - 20},160Z`, c, 'opacity=".12"')}${lidp}</g>` +
      C(cx - 7, 127, 3.4, '#fff', 'opacity=".9"') + C(cx - 11.5, 133, 1.5, '#fff', 'opacity=".6"') + L(`M${cx + 8},${119} A19,19 0 0 1 ${cx + 19},${133}`, c, 1.6, 'opacity=".8"');
  };
  return `<ellipse cx="100" cy="226" rx="50" ry="6" fill="#000" opacity=".45"/>` + P('M64,196 L80,196 L88,224 L56,224Z', c, 'opacity=".16"') + P('M120,196 L136,196 L144,224 L112,224Z', c, 'opacity=".16"') + P('M68,196 L76,196 L78,212 L66,212Z', c, 'opacity=".5"') + P('M124,196 L132,196 L134,212 L122,212Z', c, 'opacity=".5"') +
    L(ant, '#8b939c', 2.4) + C(tip[0], tip[1], 9, c, 'opacity=".22"') + C(tip[0], tip[1], 4.6, c) + C(tip[0] - 1.4, tip[1] - 1.4, 1.4, '#fff') +
    // side pods + claws
    P('M22,128 L38,124 L38,168 L22,164Z', shS) + P('M22,128 L38,124 L38,130 L22,134Z', shH) + P('M162,124 L178,128 L178,164 L162,168Z', '#252b24') + L('M178,128 L178,164', c, 1.8) +
    L('M48,188 L40,204 L46,214 M40,204 L32,210', '#8b939c', 2.6) + L('M152,188 L160,204 L154,214 M160,204 L168,210', '#59616a', 2.6) +
    // toaster slots with scrap poking out
    P('M70,100 L74,84 L88,80 L92,100Z', '#8b939c') + P('M80,82.4 L88,80 L92,100 L84,100Z', '#59616a') + P('M108,100 L112,90 L122,92 L124,100Z', '#b98a3a') +
    // body
    `<rect x="36" y="96" width="128" height="96" rx="24" fill="${sh}"/>` + P('M112,96 L140,96 Q164,96 164,120 L164,168 Q164,192 140,192 L124,192 Q138,150 112,96Z', shS) + P('M140,96 Q164,96 164,120 L164,168 Q164,186 150,190.6 Q160,184 160,168 L160,120 Q160,102 140,96Z', c) +
    P('M40,124 Q40,100 60,100 L84,100 Q56,104 48,128 L46,170 L40,168Z', shH, 'opacity=".8"') +
    `<rect x="62" y="101" width="34" height="5" rx="2.5" fill="${dk}"/><rect x="104" y="101" width="34" height="5" rx="2.5" fill="${dk}"/>` +
    // hazard chin + decals
    `<clipPath id="${u}hz"><path d="M56,174 L144,174 L140,188 L60,188Z"/></clipPath>` + P('M56,174 L144,174 L140,188 L60,188Z', '#e0b93a') + `<g clip-path="url(#${u}hz)" fill="${dk}">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M${54 + i * 14},190 l8,-18 h7 l-8,18Z"/>`).join('')}</g>` +
    L('M92,181 L96,181 M104,181 L108,181', dk, 0) +
    lens(74, -1) + lens(126, 1) +
    C(100, 164, 2.2, mood === 'angry' ? '#ff5a4a' : c) + L('M44,150 L50,156 M46,160 L50,163', shS, 1.2) + C(46, 112, 1.5, shS) + C(154, 112, 1.5, '#1b201a');
}

/* ---------- ROOK / ECHO (shared helmet) ---------- */
function pilot(u, mood, echo) {
  const rim = echo ? COL.echo : '#e8b04a';
  const sh = echo ? ['#1d1b26', '#0d0c12', '#3b3654'] : ['#d6d0c0', '#8f8a7e', '#f4f0e6'];
  const jk = echo ? ['#17151f', '#0c0b11', '#2b2740'] : ['#5b4a38', '#3a2e23', '#7a6650'];
  const fl = echo ? ['#2b2740', '#191724'] : ['#c9bfa6', '#8e8672'];
  const tilt = { neutral: -2, happy: 4, angry: 0, worried: -7 }[mood] ?? -2, dy = mood === 'angry' ? 4 : 0;
  const stars = [[74, 92, 1], [88, 84, 0.8], [82, 106, 0.7], [97, 97, 1.1], [112, 88, 0.7], [69, 101, 0.6], [104, 112, 0.8], [91, 118, 0.6], [121, 101, 0.9], [78, 116, 0.7]].map(([x, y, r]) => C(x, y, r, '#dfe8ff', 'opacity=".85"')).join('');
  const glintCol = !echo && mood === 'angry' ? '#ff6a3a' : rim;
  const visD = 'M58,94 Q60,70 100,68 Q140,70 142,94 L138,122 Q120,136 100,136 Q80,136 62,122Z';
  let vis = `<clipPath id="${u}v"><path d="${visD}"/></clipPath><linearGradient id="${u}vgr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${echo ? '#1a1030' : '#1c2c48'}"/><stop offset=".55" stop-color="#0b0e16"/><stop offset="1" stop-color="#06070b"/></linearGradient>` +
    P(visD, `url(#${u}vgr)`) + `<g clip-path="url(#${u}v)">`;
  if (!echo) {
    vis += stars + P('M54,128 Q100,104 146,122 L146,140 L54,140Z', '#101726') + L('M56,127 Q100,104 144,121', glintCol, 1.6, 'opacity=".9"') +
      C(118, 111, 9, glintCol, 'opacity=".25"') + C(118, 111, 4, glintCol) + C(118, 111, 1.8, '#fff3d6') + L('M104,111 L132,111', glintCol, 1, 'opacity=".8"') +
      P('M60,96 L76,70 L92,70 L70,112Z', '#fff', 'opacity=".12"') + P('M96,70 L102,70 L84,104 L80,100Z', '#fff', 'opacity=".09"') +
      (mood === 'happy' ? L('M82,120 Q100,128 118,120', glintCol, 1.4, 'opacity=".7"') : '') + (mood === 'worried' ? C(118, 111, 14, glintCol, 'opacity=".14"') : '');
  } else {
    const crack = 'M112,66 L106,82 L116,92 L102,104 L110,116 L98,138', br1 = 'M116,92 L132,96 L140,108', br2 = 'M102,104 L84,100 L72,110', br3 = 'M106,82 L92,76';
    vis += stars.replace(/#dfe8ff/g, '#6a5a9a') + P('M112,66 L102,104 L98,138 L60,140 L56,90Z', rim, 'opacity=".10"') +
      [crack, br1, br2, br3].map((d, i) => L(d, rim, i ? 5 : 8, 'opacity=".28" stroke-linejoin="miter"')).join('') + [crack, br1, br2, br3].map((d, i) => L(d, mood === 'angry' ? '#ff9ad8' : '#e9deff', i ? 1.2 : 2, 'stroke-linejoin="miter"')).join('') +
      C(102, 104, mood === 'angry' ? 9 : 6, rim, 'opacity=".5"') + C(102, 104, 2.4, '#fff') + P('M60,96 L76,70 L88,70 L68,110Z', '#fff', 'opacity=".07"');
  }
  vis += '</g>' + L(visD, echo ? '#000' : '#23262e', 2.6) + L('M142,94 L138,122 Q128,130 116,133.6', rim, 1.4);
  const leak = echo ? P('M106,70 L112,22 L122,30 L114,70Z', rim, 'opacity=".22"') + P('M108,68 L128,40 L134,48 L114,70Z', rim, 'opacity=".14"') + L('M114,40 L116,30 M124,50 L129,42', '#e9deff', 1.2, 'opacity=".6"') : '';
  const body = P('M8,240 L16,204 L60,182 L140,182 L184,204 L192,240Z', jk[0]) + P('M112,182 L140,182 L184,204 L192,240 L118,240Z', jk[1]) + P('M140,181 L184,203 L192,240 L187.4,240 L180.5,207 L139,185.5Z', rim) + P('M16,204 L60,182 L64,187 L22,209Z', jk[2]) +
    L('M100,196 L100,240', jk[1], 2.4) + L('M96,200 L96,240', echo ? '#3b3654' : '#9a8a70', 1, 'stroke-dasharray="2 3"') +
    (echo ? '' : C(46, 222, 9, '#e8b04a') + C(46, 222, 6.2, 'none', 'stroke="#8a6420" stroke-width="1.2"') + P('M46,217 L49.6,226 L46,224 L42.4,226Z', '#8a6420')) +
    P('M76,158 L124,158 L128,184 L72,184Z', '#1c1f27') + L('M74,168 L126,168 M73,176 L127,176', '#343944', 1.4) +
    P('M72,170 L50,180 L44,206 L74,222 L98,192Z', fl[0]) + P('M72,170 L50,180 L48,190 L74,178Z', echo ? '#3b3654' : '#e6dcc4') + L('M56,190 L62,202 M66,186 L72,200 M78,186 L80,198', fl[1], 1.6) +
    P('M128,170 L150,180 L156,206 L126,222 L102,192Z', fl[1]) + L('M150,180 L156,206', rim, 1.5);
  const helm = `<g transform="translate(0 ${dy}) rotate(${tilt} 100 160)">` + leak +
    // ear cups
    P('M52,96 L42,100 L40,128 L52,134Z', sh[1]) + P('M148,96 L158,100 L160,128 L148,134Z', echo ? '#08070b' : '#5f5b52') + L('M158,100 L160,128 L150,133', rim, 1.6) + L('M44,104 L44,124', sh[2], 1.4) +
    // shell
    P('M50,112 Q46,40 100,36 Q154,40 150,112 L146,142 L126,160 L74,160 L54,142Z', sh[0]) + P('M112,37 Q154,44 150,112 L146,142 L126,160 L104,160 L122,140 Q138,90 112,37Z', sh[1]) +
    P('M150,112 L146,142 L127,159.4 L142,140 L146,112 Q148,64 124,43 Q153,58 150,112Z', rim) + P('M56,100 Q56,56 88,42 Q68,60 64,100Z', sh[2], 'opacity=".8"') +
    // centre stripe (chipped) + tally scratches
    P('M93,36.6 L107,36.6 L108,68 L92,68Z', echo ? '#2b2740' : '#e8b04a') + P('M100,36.4 L107,36.6 L108,68 L100,68Z', echo ? '#15131d' : '#b98a3a') + (echo ? '' : P('M93,48 L98,50 L94,54Z M104,58 L108,56 L108,62Z', sh[0])) +
    L('M64,60 L62,70 M68,58 L66,68 M72,56 L70,66 M61,66 L74,58', echo ? '#3b3654' : '#6e6a60', 1.1) + L('M128,54 L136,64 M132,52 L137,58', echo ? '#000' : '#6e6a60', 0.9) +
    vis +
    // chin guard / breather
    P('M72,134 Q100,142 128,134 L124,160 L76,160Z', echo ? '#121118' : '#3a3d46') + P('M102,138.6 Q116,138 128,134 L124,160 L104,160Z', echo ? '#08070b' : '#23262e') + L('M86,146 L98,147 M86,151 L98,152 M102,147 L114,146 M102,152 L114,151', echo ? '#3b3654' : '#6a6f7a', 1.5) +
    C(132, 150, 5, '#16181d') + L('M134,153 Q146,166 140,184', '#16181d', 4.5) + L('M135,153 Q146,166 141,182', echo ? '#3b3654' : '#4a4f5a', 1) + '</g>';
  const g = body + helm;
  return echo ? `<g transform="translate(200 0) scale(-1 1)">${g}</g>` : g;
}

/* ---------- LOG (black box) ---------- */
function logbox(u, mood) {
  const c = COL.log, o = '#e2601c', os = '#a03c10', oh = '#ff8c44', dk = '#14171c';
  const wcol = mood === 'angry' ? '#ff5a4a' : mood === 'happy' ? '#9fe870' : c;
  const amp = { neutral: [3, 9, 5, 12, 4, 8, 3, 6], happy: [5, 8, 10, 8, 5, 8, 10, 8], angry: [12, 15, 8, 16, 13, 15, 9, 14], worried: [1, 2, 13, 1, 2, 1, 9, 1] }[mood] || [3, 9, 5, 12, 4, 8, 3, 6];
  let w = 'M82,132'; amp.forEach((a, i) => { const x = 86 + i * 9; w += ` L${x},${132 - a} L${x + 4.5},${132 + a * 0.8}`; }); w += ' L158,132';
  return `<ellipse cx="100" cy="214" rx="74" ry="7" fill="#000" opacity=".5"/><g transform="rotate(-5 100 150)">` +
    L('M68,98 L68,76 L132,76 L132,98', dk, 7, 'stroke-linejoin="miter"') + L('M70,77 L130,77', '#4a505c', 1.4) +
    `<rect x="28" y="96" width="144" height="108" rx="7" fill="${o}"/>` + P('M28,170 L172,150 L172,197 Q172,204 165,204 L35,204 Q28,204 28,197Z', os) + P('M165,96 Q172,96 172,103 L172,197 Q172,204 165,204 L163,204 Q168,203 168,197 L168,103 Q168,97 163,96Z', c) + P('M35,96 L165,96 L164,100 L36,100Z', oh) +
    `<clipPath id="${u}b"><rect x="28" y="96" width="144" height="108" rx="7"/></clipPath><g clip-path="url(#${u}b)">` + P('M36,96 L50,96 L34,204 L20,204Z', '#f1ede2') + P('M58,96 L66,96 L50,204 L42,204Z', '#f1ede2') +
    P('M150,96 L180,96 L180,126 L164,118Z', '#1a120e', 'opacity=".55"') + P('M28,180 L60,204 L28,204Z', '#1a120e', 'opacity=".5"') + P('M120,190 L150,184 L160,204 L112,204Z', '#1a120e', 'opacity=".3"') + '</g>' +
    `<rect x="76" y="108" width="88" height="48" rx="3" fill="${dk}"/><rect x="79" y="111" width="82" height="42" rx="2" fill="#081014"/>` + L('M80,132 L160,132', wcol, 0.6, 'opacity=".4"') + L(w, wcol, 5, 'opacity=".22" stroke-linejoin="miter"') + L(w, wcol, 1.8, 'stroke-linejoin="miter"') + P('M79,111 L110,111 L96,153 L79,153Z', '#fff', 'opacity=".05"') +
    `<text x="120" y="172" font-family="Impact,'Arial Narrow Bold','Arial Black',sans-serif" font-size="10" text-anchor="middle" fill="${dk}" textLength="80" lengthAdjust="spacingAndGlyphs">FLIGHT RECORDER</text><text x="120" y="186" font-family="Impact,'Arial Narrow Bold','Arial Black',sans-serif" font-size="8" text-anchor="middle" fill="${dk}" textLength="56" lengthAdjust="spacingAndGlyphs" opacity=".85">DO NOT OPEN</text>` +
    C(36, 104, 2.4, os) + C(164, 104, 2.4, os) + C(36, 196, 2.4, '#5c230a') + C(164, 196, 2.4, '#5c230a') + C(70, 196, 3, mood === 'angry' ? '#ff5a4a' : '#ff3a2a') + C(70, 196, 6.5, '#ff3a2a', 'opacity=".25"') +
    L('M96,162 L84,170 M132,190 L150,186 M40,120 L46,150', os, 1.1) + P('M118,96 L126,96 L130,106 L122,103Z', '#5c230a') +
    '</g>' + L('M150,200 Q170,212 164,228 Q160,238 172,240', '#22252c', 3.4) + L('M158,206 Q176,214 180,240', c, 1.6, 'opacity=".7"');
}

function generic() { return P('M14,240 L22,204 L66,182 L84,172 L116,172 L134,182 L178,204 L186,240Z', '#2f3644') + P('M84,140 L84,180 L116,180 L116,140Z', '#232935') + P('M67,80 Q66,48 100,48 Q134,48 133,80 L132,110 L124,136 L110,152 L90,152 L76,136 L68,110Z', '#3a4252') + P('M133,80 L132,110 L124,136 L111,151.5 L121,134 L128.6,110 L129.6,80 Q130,64 123,55 Q133,63 133,80Z', '#8aa0b8') + P('M134,181 L178,203 L186,240 L181.5,240 L175,207 L133,186Z', '#8aa0b8'); }

const DRAW = { oda, tam, laz, voss, kettle, biscuit, pip, log: logbox, rook: (u, m) => pilot(u, m, false), echo: (u, m) => pilot(u, m, true) };

export function portrait(id, mood = 'neutral') {
  const u = `bp${(_uid++).toString(36)}_`;
  const m = MOODS.includes(mood) ? mood : 'neutral';
  try {
    const fn = DRAW[id];
    return frame(fn ? id : 'unknown', COL[id] || '#8aa0b8', u, fn ? fn(u, m) : generic());
  } catch (e) { return frame('unknown', '#8aa0b8', u, generic()); }
}

/* ---------- coin + logo + icon ---------- */
const GLYPH = {
  B: 'M0,0 H52 L74,18 V62 L64,75 L74,88 V132 L56,150 H0Z M22,22 H46 L52,27 V58 L46,64 H22Z M22,86 H46 L52,92 V122 L46,128 H22Z M31,0 h6 v22 h-6Z M31,128 h6 v22 h-6Z',
  A: 'M19,0 H55 L74,150 H51 L47.5,120 H26.5 L23,150 H0Z M34,34 h6 L45,98 H29Z',
  D: 'M0,0 H50 L74,24 V126 L50,150 H0Z M22,22 H42 L52,32 V118 L42,128 H22Z M30,0 h6 v22 h-6Z M30,128 h6 v22 h-6Z',
  P: 'M0,0 H52 L74,20 V74 L54,94 H22 V150 H0Z M22,22 H46 L52,28 V66 L46,72 H22Z M31,0 h6 v22 h-6Z',
  E: 'M0,0 H68 V22 H22 V63 H56 V85 H22 V128 H68 V150 H0Z',
  N: 'M0,0 H25 L52,82 V0 H74 V150 H49 L22,68 V150 H0Z',
  Y: 'M0,0 H24 L37,54 L50,0 H74 L48,92 V150 H26 V92Z',
};
// battered penny: masked nicks + scratches, 3-tone flat shading. inner(r) -> markup centred on 0,0
function coin(u, cx, cy, r, inner = '') {
  const k = r / 100;
  return `<g transform="translate(${cx} ${cy}) scale(${k})"><mask id="${u}cm" maskUnits="userSpaceOnUse" x="-110" y="-110" width="220" height="220"><circle r="100" fill="#fff"/>` +
    `<path d="M-104,-30 L-86,-22 L-102,-8Z M60,-90 L66,-70 L84,-78Z M96,40 L82,46 L90,62Z M-40,104 L-34,86 L-20,100Z M-78,70 L-66,62 L-70,80Z" fill="#000"/>` +
    `<path d="M-70,-60 L40,20 M-20,-84 L8,-60 M30,50 L74,72 M-80,10 L-50,26 M10,-30 L62,-52" stroke="#000" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M-60,40 L-10,76 M44,-10 L84,8" stroke="#000" stroke-width="1.4" fill="none"/></mask>` +
    `<g mask="url(#${u}cm)"><circle r="100" fill="#e8b04a"/><path d="M-76,65 A100,100 0 0 0 76,65 A100,100 0 0 0 96,-28 A92,92 0 0 1 -76,65Z" fill="#a8742a"/><path d="M-96,28 A100,100 0 0 1 28,-96 A108,108 0 0 0 -96,28Z" fill="#fbe2a4"/>` +
    `<circle r="82" fill="none" stroke="#8a5f20" stroke-width="5"/><circle r="78" fill="#d39a3a"/><path d="M-55,55 A78,78 0 0 0 55,55 A78,78 0 0 0 76,-18 A74,74 0 0 1 -55,55Z" fill="#b8822e"/>` +
    `<circle r="91" fill="none" stroke="#8a5f20" stroke-width="3" stroke-dasharray="2.5 9.4" opacity=".8"/>${inner}</g></g>`;
}
const tugGlyph = `<path d="M0,-58 L46,46 L0,20 L-46,46Z" fill="#6b4716"/><path d="M0,-46 L34,34 L0,12Z" fill="#8a5f20"/><path d="M0,-46 L-34,34 L0,12Z" fill="#fbe2a4"/><path d="M-10,30 L0,24 L10,30 L0,52Z" fill="#fbe2a4" opacity=".9"/>`;
const bpGlyph = `<g transform="translate(-63 -56) scale(.76 .75)" fill="#2a1a06"><path fill-rule="evenodd" d="${GLYPH.B}"/><path fill-rule="evenodd" transform="translate(92 0)" d="${GLYPH.P}"/></g><g transform="translate(-65 -58) scale(.76 .75)" fill="none" stroke="#fbe2a4" stroke-width="2.4" opacity=".55"><path d="M0,150 V0 H52"/><path transform="translate(92 0)" d="M0,150 V0 H52"/></g>`;

export function logoSVG() {
  const u = `bpl${(_uid++).toString(36)}_`;
  const adv = 85, sy = 1.2, y0 = 58, word = (txt, x) => [...txt].map((ch, i) => `<path fill-rule="evenodd" transform="translate(${x + i * adv} ${y0}) scale(1 ${sy})" d="${GLYPH[ch]}"/>`).join('');
  const x1 = 43, xc = x1 + 3 * adv + 66, x2 = xc + 78, xe = x2 + 4 * adv + 74;
  const scratches = 'M10,98 L210,88 M470,212 L880,192 M40,182 L150,177 M560,76 L890,62 M610,150 L700,146 M128,60 L150,150 M770,90 L792,200';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300" class="bp-logo" role="img" aria-label="BAD PENNY"><defs><mask id="${u}m" maskUnits="userSpaceOnUse" x="0" y="0" width="900" height="300"><rect width="900" height="300" fill="#fff"/>` +
    `<path d="${scratches}" stroke="#000" stroke-width="1.5" fill="none" opacity=".85"/><path d="M60,120 l6,3 l-4,5Z M210,200 l9,-2 l-3,7Z M480,90 l7,4 l-6,4Z M650,214 l10,-3 l-4,8Z M820,120 l6,2 l-3,6Z M560,226 l5,-6 l4,6Z M104,224 l8,2 l-5,5Z M700,66 l8,-1 l-3,6Z" fill="#000"/></mask></defs>` +
    `<path d="M${x1},34 H${xc - 70} M${xc + 70},34 H${xe}" stroke="#e8b04a" stroke-width="5"/><path d="M${x1},44 H${xc - 62} M${xc + 62},44 H${xe}" stroke="#e8b04a" stroke-width="1.5" opacity=".6"/>` +
    `<path d="M${x1},262 H${xe}" stroke="#e8b04a" stroke-width="5"/><path d="M${x1},252 H${xe}" stroke="#e8b04a" stroke-width="1.5" opacity=".6"/>` +
    `<g transform="translate(6 7)" fill="#000" opacity=".55">${word('BAD', x1)}${word('PENNY', x2)}</g>` +
    `<g transform="rotate(-12 ${xc} 146)">${coin(u, xc + 4, 152, 80, '').replace('#e8b04a', '#000').replace(/<g mask[\s\S]*$/, `<circle r="100" fill="#000" opacity=".5"/></g>`)}${coin(u + 'k', xc, 146, 80, tugGlyph)}</g>` +
    `<g mask="url(#${u}m)"><g fill="#e9e4d8">${word('BAD', x1)}${word('PENNY', x2)}</g><g fill="#e8b04a" opacity=".9">${[...'BAD'].map((_, i) => `<rect x="${x1 + i * adv}" y="${y0 + 150 * sy - 12}" width="74" height="12"/>`).join('')}${[...'PENNY'].map((_, i) => `<rect x="${x2 + i * adv}" y="${y0 + 150 * sy - 12}" width="74" height="12"/>`).join('')}</g></g></svg>`;
}

// App icon: battered penny stamped "BP". pad = fraction of canvas left around the coin; bg = '' for transparent.
export function iconSVG({ pad = 0.1, bg = '#0b0d12', round = 0 } = {}) {
  const u = `bpi${(_uid++).toString(36)}_`, r = 256 * (1 - pad * 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` + (bg ? `<rect width="512" height="512" rx="${round}" fill="${bg}"/>` : '') +
    `<circle cx="256" cy="256" r="${r * 1.12}" fill="#e8b04a" opacity=".07"/><g transform="rotate(-10 256 256)"><circle cx="${256 + r * 0.05}" cy="${256 + r * 0.07}" r="${r}" fill="#000" opacity=".6"/>${coin(u, 256, 256, r, bpGlyph)}</g></svg>`;
}
