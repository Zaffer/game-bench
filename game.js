"use strict";
(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const ID = "brasswake:",
    SAVE = ID + "save";
  const AS = "./assets/";
  const svgPaths = {
    sound:
      '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15 8q5 4 0 8m3-11q8 7 0 14"/>',
    mute: '<path d="M3 9h4l5-4v14l-5-4H3z"/><path d="m16 9 6 6m0-6-6 6"/>',
    full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
    menu: '<path d="M3 5h18M3 12h18M3 19h18"/>',
    anchor:
      '<path d="M12 6v15M6 10h12M2 14c1 8 15 9 20 0m-20 0 3 1m17-1-3 1"/><circle cx="12" cy="4" r="2"/>',
    hammer: '<path d="m3 19 10-10m-5-4 4-3 8 8-4 4z" stroke-width="3"/>',
    star: '<path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/>',
    sprout:
      '<path d="M12 22V12M12 16Q1 16 2 6q12 0 10 10Zm0-4Q12 2 22 2q0 11-10 10Z"/>',
    cards: '<path d="m3 6 12-3 4 15-12 3zM11 6l8-1 3 15-10 2"/>',
    gate: '<path d="M4 21V8L12 2l8 6v13M7 20V9l5-4 5 4v11"/>',
    flag: '<path d="M5 22V3m1 1q5-4 10 0l5 1-3 7q-7 1-12-2"/>',
  };
  const icon = (n) =>
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter">' +
    svgPaths[n] +
    "</svg>";
  const img = (n, extra = "") =>
    '<img src="' +
    AS +
    n +
    (n.includes(".") ? "" : ".png") +
    '" alt="" ' +
    extra +
    ">";
  const art = {};
  for (const n of [
    "aerie.webp",
    "reach.webp",
    "grove.webp",
    "wren",
    "mara",
    "smith",
    "fox",
    "drone",
    "warden",
    "blade",
    "spark",
    "pip",
    "shard",
  ]) {
    const a = new Image();
    a.src = AS + n + (n.includes(".") ? "" : ".png");
    art[n] = a;
  }
  const areas = {
    aerie: {
      name: "Aerie Landing",
      type: "Sanctuary",
      desc: "Sky docks, upgrades, and the old observatory.",
      poly: [
        [240, 403],
        [520, 360],
        [902, 324],
        [1197, 420],
        [1260, 461],
        [1140, 602],
        [891, 766],
        [575, 698],
        [404, 591],
        [350, 460],
      ],
      spots: [
        ["dock", "Sky dock", "anchor", 345, 396, 294, 308],
        ["forge", "Workshop", "hammer", 710, 369, 676, 299],
        ["scope", "Observatory", "star", 1057, 371, 1240, 272],
        ["grove", "Grove path", "sprout", 461, 583, 305, 584],
      ],
    },
    reach: {
      name: "Shattered Reach",
      type: "Storm frontier",
      desc: "Broken sentinels guard the last weather beacon.",
      poly: [
        [139, 453],
        [411, 372],
        [868, 327],
        [1288, 382],
        [1421, 452],
        [1315, 548],
        [879, 703],
        [685, 682],
        [242, 531],
      ],
      spots: [
        ["return", "Sky dock", "anchor", 209, 452, 183, 416],
        ["beacon", "Storm beacon", "star", 1015, 372, 1119, 285],
      ],
    },
    grove: {
      name: "Mossfall Grove",
      type: "Sanctuary",
      desc: "A greenhouse, a card table, and a little quiet.",
      poly: [
        [199, 507],
        [369, 369],
        [685, 282],
        [1043, 322],
        [1338, 417],
        [1236, 516],
        [907, 623],
        [580, 636],
        [310, 561],
      ],
      spots: [
        ["return", "Sky dock", "anchor", 230, 500, 160, 459],
        ["garden", "Greenhouse", "sprout", 1260, 422, 1293, 315],
        ["cards", "Card table", "cards", 491, 402, 466, 340],
      ],
    },
  };
  const st = (o = {}) =>
    Object.assign(
      {
        version: 1,
        area: "aerie",
        x: 823,
        y: 524,
        hp: 100,
        energy: 60,
        lv: 1,
        xp: 0,
        gold: 120,
        shards: 6,
        tonics: 3,
        story: 0,
        cycle: 0,
        rank: 0,
        armor: 0,
        pet: 1,
        stance: "Hunt",
        seed: 0,
        herbs: 0,
        cardWins: 0,
        harvests: 0,
        visits: ["aerie"],
        sound: true,
        boon: "",
        phase: "idle",
        foes: [],
        watered: false,
        weather: "",
      },
      o,
    );
  let g = st();
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw && raw.length < 50000) {
      let v = JSON.parse(raw);
      if (
        v.version === 1 &&
        areas[v.area] &&
        Number.isFinite(v.x) &&
        Number.isFinite(v.y)
      )
        g = st(v);
    }
  } catch {}
  const hpMax = () =>
    100 + (g.lv - 1) * 10 + g.armor * 15 + (g.boon === "Hull" ? 30 : 0);
  const maxE = () => 60 + (g.boon === "Current" ? 25 : 0);
  let duelTable = null;
  let selectedEnemy = null,
    enemies = [],
    fx = [],
    shots = [],
    pan = "",
    menuView = "",
    pendingTravel = "",
    coOp = false,
    card = null,
    installEvent = null;
  let keys = new Set(),
    vstick = { x: 0, y: 0 },
    moveTarget = null,
    walkAction = "",
    near = null,
    clock = 0,
    simClock = 0,
    dt = 0,
    last = 0,
    dir = 1,
    moving = false,
    combo = 0,
    comboUntil = 0,
    invul = 0,
    step = 0,
    cast = 0,
    hitflash = 0,
    petTimer = 0,
    petCast = 0,
    fxTimer = 0,
    hitstop = 0,
    shake = 0,
    screenFlash = 0,
    alertTimer = 0,
    saveTimer = 0,
    uiClock = 0,
    padMode = false,
    previousPad = [],
    padNav = 0,
    lastFocus = null;
  let pet = { x: g.x + 52, y: g.y + 18 },
    face = { x: 1, y: 0 },
    dashDir = { x: 1, y: 0 },
    cool = [0, 0, 0, 0, 0],
    heldAttack = false;
  const scene = $("#stage"),
    world = $("#world"),
    terrain = $("#terrain"),
    ctx = world.getContext("2d"),
    back = terrain.getContext("2d", { alpha: false }),
    mini = $("#minimap").getContext("2d");
  let W = 1,
    H = 1,
    sx = 1,
    sy = 1,
    ox = 0,
    oy = 0,
    dpr = 1,
    lastBG = "",
    markerState = "",
    statusKey = "";
  let audioCtx;
  function audioReady() {
    if (!g.sound) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    } catch {}
  }
  function tone(f = 450, d = 0.09, type = "triangle", to = f, vol = 0.045) {
    if (!g.sound || !audioCtx || audioCtx.state !== "running") return;
    const o = audioCtx.createOscillator(),
      a = audioCtx.createGain(),
      t = audioCtx.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + d);
    a.gain.setValueAtTime(vol, t);
    a.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(a);
    a.connect(audioCtx.destination);
    o.start(t);
    o.stop(t + d);
  }
  document.addEventListener("pointerdown", audioReady, { once: true });
  document.addEventListener("keydown", audioReady, { once: true });
  function say(t) {
    $("#alert").textContent = t;
    $("#alert").classList.add("show");
    alertTimer = 3.2;
  }
  function chime() {
    tone(440, 0.14);
    setTimeout(() => tone(660, 0.2), 90);
  }
  function save() {
    try {
      g.foes = enemies.map((e) => ({
        kind: e.kind,
        x: e.x,
        y: e.y,
        hp: e.hp,
        max: e.max,
        variant: e.variant,
      }));
      localStorage.setItem(SAVE, JSON.stringify(g));
      return true;
    } catch {
      return false;
    }
  }
  function gainXP(n) {
    g.xp += n;
    while (g.xp >= 30 + g.lv * 10) {
      g.xp -= 30 + g.lv * 10;
      g.lv++;
      g.hp = hpMax();
      g.energy = maxE();
      floatText(g.x, g.y - 85, "LEVEL " + g.lv, "#ffda85");
      chime();
    }
  }
  const questNames = [
    "The Silent Beacon",
    "Into the storm",
    "Broken sentinels",
    "A spark of choice",
    "The Storm Warden",
    "Bring them home",
    "Beyond the beacon",
  ];
  const questTexts = [
    "Speak to Captain Mara at the sky dock.",
    "Sail to the Shattered Reach from the sky dock.",
    "Defeat the sentinels at the Shattered Reach.",
    "Tune the storm beacon and choose a blessing.",
    "Defeat the Warden before the storm closes in.",
    "Return to Captain Mara at Aerie Landing.",
    "Chart another storm or explore Mossfall Grove.",
  ];
  const skills = [
    [
      "blade",
      "Slash",
      "1",
      "Cutlass combo · hold 1 or Z · builds aether",
    ],
    ["dash", "Dodge", "2", "Slipstep · Space / 2 · evade incoming hits"],
    ["spark", "Arc", "3", "Arc burst · 3 / Q · interrupt nearby foes"],
    ["tonic", "Tonic", "4", "Red tonic · 4 / R · restore health"],
    ["pip", "Pip", "5", "Companion call · 5 / F · command Pip"],
  ];
  $("#hotbar").innerHTML = skills
    .map(
      (s, i) =>
        '<button class="skill" aria-label="' +
        s[1] +
        '" title="' +
        s[3] +
        '" data-skill="' +
        i +
        '"><span class="socket">' +
        img(s[0]) +
        '<i class="cd"></i><kbd>' +
        s[2] +
        '</kbd></span><span class="skillname">' +
        s[1] +
        "</span></button>",
    )
    .join("");
  const skillButtons = $$(".skill");
  skillButtons.forEach((b, i) => {
    b.onclick = () => act(i);
    if (i === 0) {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        heldAttack = true;
      };
      b.onpointerup = b.onpointercancel = () => (heldAttack = false);
    }
  });
  function resize() {
    const r = scene.getBoundingClientRect();
    W = r.width;
    H = r.height;
    dpr = Math.min(devicePixelRatio || 1, 1.5, 2200 / W, 1400 / H);
    for (const c of [terrain, world]) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    lastBG = "";
    camera(true);
  }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function camera(force = false) {
    // Preserve the whole island at desktop aspect ratios and track the player on narrow viewports.
    sy = H / 900;
    sx = Math.max(sy * 0.94, W / 1600);
    if (W / H > 2.4) {
      sy = (W / 1600) * 0.78;
      sx = W / 1600;
    }
    let nx = clamp(W / 2 - g.x * sx, Math.min(0, W - 1600 * sx), 0),
      ny = clamp(H * 0.56 - g.y * sy, Math.min(0, H - 900 * sy), 0);
    ox = force ? nx : ox + (nx - ox) * Math.min(1, dt * 10);
    oy = force ? ny : oy + (ny - oy) * Math.min(1, dt * 10);
    if (Math.abs(ox - nx) < 0.3) ox = nx;
    if (Math.abs(oy - ny) < 0.3) oy = ny;
  }
  const PX = (x) => x * sx + ox,
    PY = (y) => y * sy + oy;
  function inside(x, y, poly) {
    let yes = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i],
        b = poly[j];
      if (
        a[1] > y !== b[1] > y &&
        x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]
      )
        yes = !yes;
    }
    return yes;
  }
  function ground(x, y) {
    const p = areas[g.area].poly;
    if (inside(x, y, p)) return { x, y };
    let best = 1e12,
      res;
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        t = clamp(
          ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy),
          0,
          1,
        ),
        xx = a[0] + dx * t,
        yy = a[1] + dy * t,
        dist = (xx - x) ** 2 + (yy - y) ** 2;
      if (dist < best) {
        best = dist;
        res = { x: xx, y: yy };
      }
    }
    return res;
  }
  function shift(p, x, y) {
    Object.assign(p, ground(p.x + x, p.y + y));
  }
  const dist = (p, q) => Math.hypot(p.x - q.x, (p.y - q.y) * 1.4);
  const closest = (p = g) =>
    enemies.reduce((a, e) => (!a || dist(p, e) < dist(p, a) ? e : a), null);
  function floatText(x, y, text, color) {
    fx.push({ type: "text", x, y, text, color, life: 0.8, max: 0.8 });
  }
  function bits(x, y, color, n = 9) {
    for (let i = 0; i < n; i++)
      fx.push({
        type: "bit",
        x,
        y,
        vx: (Math.random() - 0.5) * 140,
        vy: -Math.random() * 110 - 30,
        size: 2 + Math.random() * 4,
        color,
        life: 0.3 + Math.random() * 0.3,
        max: 0.6,
      });
  }
  function ring(x, y, c, r = 120) {
    fx.push({ type: "ring", x, y, color: c, r, life: 0.42, max: 0.42 });
  }
  function hit(e, n, stun = 0) {
    if (e.hp <= 0) return;
    if (e.kind === "warden") {
      const interrupt = e.wind > 0 && e.attack === "shot" && stun >= 0.65;
      if (interrupt) {
        e.exposed = 2.4;
        e.pattern++;
        floatText(e.x, e.y - 177, "CORE EXPOSED", "#98ffdf");
        tone(820, 0.22, "triangle", 420);
      } else {
        stun = 0;
        if (e.exposed <= 0) n = Math.max(1, Math.round(n * 0.48));
      }
    }
    e.hp = Math.max(0, e.hp - n);
    e.flash = 0.13;
    e.stun = Math.max(e.stun, stun);
    if (stun) {
      e.wind = 0;
      e.wait = 0.7;
    }
    floatText(
      e.x,
      e.y - (e.kind === "warden" ? 123 : 70),
      String(n),
      "#fff1b7",
    );
    bits(e.x, e.y - 25, "#ffcf7e", 6);
    if (!e.hp) {
      g.gold += e.kind === "warden" ? 35 : 9;
      g.shards++;
      gainXP(e.kind === "warden" ? 40 : 16);
      bits(e.x, e.y - 24, "#81ead3", 14);
      tone(190, 0.18, "triangle", 60);
    }
  }
  function hurt(n) {
    if (invul > 0 || pan) return;
    n = Math.max(1, n - g.armor * 2 - (g.stance === "Guard" ? 4 : 0));
    g.hp = Math.max(0, g.hp - n);
    invul = 0.62;
    hitflash = 0.22;
    shake = 3;
    screenFlash = 0.14;
    tone(100, 0.19, "sawtooth", 43, 0.035);
    floatText(g.x, g.y - 60, "−" + n, "#ff9a85");
    if (g.hp <= 0) {
      g.hp = hpMax();
      g.tonics = Math.max(2, g.tonics);
      g.boon = "";
      g.phase = "idle";
      if (g.story === 3 || g.story === 4) g.story = 3;
      arrive("aerie");
      dialog(
        "Safe passage",
        "Back at the landing",
        '<p>Pip found the tether line and hauled you home. Mara has patched your jacket and packed fresh tonics.</p><p class="hint">Your gear and story progress are safe. Sail again when you’re ready.</p>' +
          choice("Stand up", "Return to Aerie Landing", "close", "pip", true),
      );
    }
  }
  function act(i) {
    if (pan || cool[i] > 0) return;
    audioReady();
    const e = closest(),
      d = e ? dist(g, e) : Infinity;
    if (i === 0) {
      combo = simClock < comboUntil ? (combo % 3) + 1 : 1;
      comboUntil = simClock + 1.05;
      cool[0] = combo === 3 ? 0.43 : 0.27;
      cast = 0.18;
      if (e && d < 178) {
        dir = e.x > g.x ? 1 : -1;
        face = { x: dir, y: 0 };
        if (d > 85) shift(g, (e.x - g.x) * 0.17, (e.y - g.y) * 0.17);
      }
      fx.push({
        type: "slash",
        x: g.x + dir * 13,
        y: g.y - 31,
        dir,
        combo,
        life: 0.2,
        max: 0.2,
        color: combo === 3 ? "#ffe191" : "#eff9de",
      });
      tone(combo === 3 ? 260 : 400, 0.1, "triangle", 80);
      for (const a of enemies)
        if (dist(g, a) < (combo === 3 ? 151 : 122)) {
          hit(
            a,
            16 +
              g.rank * 5 +
              g.lv * 2 +
              (combo === 3 ? 12 : 0) +
              (g.boon === "Fang" ? 6 : 0),
            combo === 3 ? 0.36 : 0,
          );
          g.energy = Math.min(maxE(), g.energy + 5);
          hitstop = 0.035;
        }
    } else if (i === 1) {
      if (g.energy < 10) {
        say("Dodge needs 10 aether.");
        return;
      }
      g.energy -= 10;
      cool[1] = g.boon === "Current" ? 0.62 : 0.95;
      step = 0.22;
      invul = 0.33;
      moveTarget = null;
      selectedEnemy = null;
      dashDir = { ...face };
      tone(520, 0.15, "triangle", 100);
      bits(g.x, g.y - 5, "#a5efed");
    } else if (i === 2) {
      if (g.energy < 18) {
        say("Arc needs 18 aether. Land a slash to recharge.");
        return;
      }
      g.energy -= 18;
      cool[2] = 3;
      ring(g.x, g.y, "#7ffbeb", 260);
      bits(g.x, g.y - 30, "#abfff0", 20);
      tone(190, 0.21, "sawtooth", 840, 0.027);
      for (const a of enemies)
        if (dist(g, a) < 277) {
          hit(a, 28 + g.rank * 3, 0.85);
          fx.push({
            type: "bolt",
            x: g.x,
            y: g.y - 26,
            ex: a.x,
            ey: a.y - 23,
            life: 0.21,
            max: 0.21,
          });
        }
      shake = 2;
    } else if (i === 3) {
      if (g.hp >= hpMax()) {
        say("Health is full.");
        return;
      }
      if (g.tonics <= 0) {
        say("Refill your tonics at the workshop.");
        return;
      }
      g.tonics--;
      g.hp = Math.min(hpMax(), g.hp + 55);
      cool[3] = 1.4;
      floatText(g.x, g.y - 65, "+55 HP", "#acf5a4");
      ring(g.x, g.y, "#a9e3a0", 64);
      chime();
      save();
    } else {
      cool[4] = 5;
      petCast = 0.65;
      if (e && dist(pet, e) < 570) {
        pet.x = e.x - 26;
        pet.y = e.y + 14;
        hit(e, 22 + g.pet * 5, 0.7);
        ring(e.x, e.y, "#ffce86", 82);
      } else {
        pet.x = g.x + 37;
        pet.y = g.y + 12;
        g.energy = Math.min(maxE(), g.energy + 12);
        ring(pet.x, pet.y, "#f6d383", 60);
        floatText(pet.x, pet.y - 38, "+12 AETHER", "#b3ece5");
      }
      tone(680, 0.12, "sine", 1100);
      petTimer = 1.4;
    }
    hud();
  }
  function newEnemy(kind, x, y, hp, max, variant = 0) {
    const base =
      kind === "warden"
        ? 580 + g.cycle * 72
        : 72 + g.cycle * 8 + (variant === 1 ? 8 : 0);
    return {
      kind,
      x,
      y,
      hp: hp ?? base + (g.weather === "Iron tide" ? 30 : 0),
      max: max ?? base + (g.weather === "Iron tide" ? 30 : 0),
      variant,
      exposed: 0,
      wind: 0,
      windMax: 1,
      wait: 0.8 + Math.random() * 1.2,
      flash: 0,
      stun: 0,
      pattern: 0,
      tx: x,
      ty: y,
      angle: 0,
    };
  }
  if (g.area === "reach")
    enemies = g.foes
      .filter((e) => e.hp > 0)
      .map((e) => newEnemy(e.kind, e.x, e.y, e.hp, e.max, e.variant));
  if (g.area === "reach" && !enemies.length) {
    if (g.phase === "wave") {
      g.phase = "tune";
      if (g.story < 3) g.story = 3;
    }
    if (g.phase === "boss") {
      g.phase = "won";
      if (g.story === 4) g.story = 5;
      else if (g.story >= 6) {
        g.cycle++;
        g.gold += 40;
      }
    }
  }
  function wave() {
    g.phase = "wave";
    const spots = [
      [1080, 404],
      [1155, 528],
      [914, 622],
      [737, 421],
      [654, 559],
      [514, 448],
    ];
    enemies = spots
      .slice(0, 3 + Math.min(3, g.cycle))
      .map(([x, y], i) =>
        newEnemy(
          "drone",
          x + Math.random() * 55 - 25,
          y,
          undefined,
          undefined,
          (i + g.cycle) % 3,
        ),
      );
    if (g.story === 1) g.story = 2;
    save();
  }
  function boss() {
    g.phase = "boss";
    enemies = [newEnemy("warden", 817, 540)];
    if (g.story < 5) g.story = 4;
    save();
    say("Storm Warden · dodge gold circles, interrupt charged bolts");
    chime();
  }
  function arrive(area) {
    closePanel();
    moveTarget = null;
    walkAction = "";
    selectedEnemy = null;
    g.area = area;
    enemies = [];
    shots = [];
    fx = [];
    cool = [0, 0, 0, 0, 0];
    if (!g.visits.includes(area)) g.visits.push(area);
    if (area === "reach" && g.story >= 6) {
      g.weather = skies[Math.floor(Math.random() * skies.length)];
      stormClock = 3.5;
    } else g.weather = "";
    stormMark = null;
    const p =
      area === "reach"
        ? [473, 474]
        : area === "grove"
          ? [474, 513]
          : [648, 497];
    g.x = p[0];
    g.y = p[1];
    pet = { x: g.x + 43, y: g.y + 15 };
    if (area !== "reach") {
      g.hp = hpMax();
      g.energy = maxE();
      g.phase = "idle";
    } else if (g.story === 4) boss();
    else if (g.story === 3) g.phase = "tune";
    else if (g.story === 1 || g.story === 2 || g.story >= 6) wave();
    else g.phase = "quiet";
    markerState = "";
    lastBG = "";
    camera(true);
    save();
    hud();
    say(areas[area].name);
  }
  function updateEnemies() {
    for (const e of enemies) {
      if (e.hp <= 0 || pan) continue;
      e.exposed = Math.max(0, e.exposed - dt);
      e.flash = Math.max(0, e.flash - dt);
      e.stun = Math.max(0, e.stun - dt);
      if (e.stun > 0) continue;
      const dx = g.x - e.x,
        dy = g.y - e.y,
        D = dist(g, e),
        big = e.kind === "warden",
        ranged = !big && e.variant === 1;
      if (e.wind > 0) {
        e.wind -= dt;
        if (e.wind <= 0) {
          if (e.attack === "shot") {
            const direction = Math.atan2(e.ty - e.y, e.tx - e.x),
              fan = big ? [-0.3, 0, 0.3] : [0];
            for (const spread of fan) {
              shots.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(direction + spread) * 330,
                vy: Math.sin(direction + spread) * 330,
                life: 2.5,
              });
            }
          } else {
            const radius = big ? 145 : 78;
            ring(e.tx, e.ty, "#ff9870", radius);
            bits(e.tx, e.ty, "#e7a46f", 12);
            if (dist(g, { x: e.tx, y: e.ty }) <= radius) hurt(big ? 30 : 14);
            if (e.attack === "lunge") Object.assign(e, ground(e.tx, e.ty));
          }
          e.exposed = big ? 1.25 : 0;
          e.wait = big ? 1.4 : 1.05;
          e.pattern++;
          tone(105, 0.12, "triangle", 60);
        }
        continue;
      }
      e.wait -= dt;
      if (big && e.exposed > 0.1) continue;
      const range = ranged ? 350 : big ? (e.pattern % 3 === 0 ? 137 : 450) : 83;
      if (D > range * 0.76) {
        const speed =
          (big ? 117 : ranged ? 80 : 98 + (e.variant === 2 ? 25 : 0)) *
          (g.weather === "Crosswind" ? 1.5 : 1);
        shift(
          e,
          (dx / Math.max(1, D)) * speed * dt,
          (dy / Math.max(1, D)) * speed * dt,
        );
      }
      if (e.wait <= 0 && D <= range) {
        e.attack =
          ranged || (big && e.pattern % 3 === 2)
            ? "shot"
            : big && e.pattern % 3 === 1
              ? "lunge"
              : "slam";
        e.windMax = big
          ? e.hp < e.max * 0.45
            ? 0.72
            : 1.05
          : ranged
            ? 0.86
            : 0.63;
        e.wind = e.windMax;
        e.tx = e.attack === "slam" ? e.x : g.x;
        e.ty = e.attack === "slam" ? e.y : g.y;
      }
    }
    for (const s of shots) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (dist(g, s) < 32) {
        hurt(13 + g.cycle);
        s.life = 0;
      }
    }
    shots = shots.filter((s) => s.life > 0);
    const before = enemies.length;
    enemies = enemies.filter((e) => e.hp > 0);
    if (before > 0 && enemies.length === 0 && !pan) {
      if (g.phase === "wave") {
        g.phase = "tune";
        if (g.story < 3) g.story = 3;
        say("Sentinels cleared · attune the storm beacon");
        chime();
      } else if (g.phase === "boss") {
        g.phase = "won";
        if (g.story < 5) {
          g.story = 5;
          dialog(
            "Chapter I · The Silent Beacon",
            "A light in the storm",
            "<p>The Warden kneels. Its heart pulses in time with the beacon. Beyond the clouds, three lanterns answer. The convoy has seen your light.</p>" +
              choice(
                "Return to Mara",
                "Fly home with the convoy.",
                "home",
                "compass",
                true,
              ) +
              choice(
                "Stay a moment",
                "Explore the quiet Reach.",
                "close",
                "shard",
              ),
          );
        } else {
          g.cycle++;
          g.gold += 40;
          dialog(
            "Storm cleared",
            "Clear skies",
            "<p>The beacon holds. You charted passage through storm " +
              g.cycle +
              " and earned 40 crowns. A new storm waits beyond the clouds.</p>" +
              choice(
                "Return to Aerie Landing",
                "Rest and prepare.",
                "home",
                "compass",
                true,
              ),
          );
        }
      }
      save();
      hud();
    }
  }
  function update(pad) {
    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }
    simClock += dt;
    for (let i = 0; i < cool.length; i++) cool[i] = Math.max(0, cool[i] - dt);
    invul = Math.max(0, invul - dt);
    cast = Math.max(0, cast - dt);
    step = Math.max(0, step - dt);
    hitflash = Math.max(0, hitflash - dt);
    shake = Math.max(0, shake - dt * 12);
    screenFlash = Math.max(0, screenFlash - dt);
    petCast = Math.max(0, petCast - dt);
    let x =
      Number(keys.has("d") || keys.has("arrowright")) -
      Number(keys.has("a") || keys.has("arrowleft")) +
      vstick.x +
      (pad?.x || 0);
    let y =
      Number(keys.has("s") || keys.has("arrowdown")) -
      Number(keys.has("w") || keys.has("arrowup")) +
      vstick.y +
      (pad?.y || 0);
    const manual = Math.hypot(x, y) > 0.12;
    if (manual) {
      moveTarget = null;
      walkAction = "";
      selectedEnemy = null;
    }
    if (
      selectedEnemy &&
      (!enemies.includes(selectedEnemy) || selectedEnemy.hp <= 0)
    )
      selectedEnemy = null;
    if (selectedEnemy) {
      if (dist(g, selectedEnemy) > 93)
        moveTarget = ground(selectedEnemy.x, selectedEnemy.y);
      else {
        moveTarget = null;
        act(0);
      }
    }
    if (moveTarget && !manual) {
      const dx = moveTarget.x - g.x,
        dy = moveTarget.y - g.y,
        D = Math.hypot(dx, dy * 1.35);
      if (D < 9) {
        moveTarget = null;
        const action = walkAction;
        walkAction = "";
        if (action) interact(action);
        x = 0;
        y = 0;
      } else {
        x = dx / D;
        y = (dy * 1.35) / D;
      }
    }
    if (pan) return;
    const len = Math.hypot(x, y);
    moving = len > 0.1;
    if (step > 0) {
      shift(g, dashDir.x * 760 * dt, dashDir.y * 560 * dt);
      fxTimer -= dt;
      if (fxTimer <= 0) {
        fxTimer = 0.035;
        fx.push({ type: "ghost", x: g.x, y: g.y, dir, life: 0.19, max: 0.19 });
      }
    } else if (moving) {
      x /= Math.max(1, len);
      y /= Math.max(1, len);
      face = { x, y };
      if (Math.abs(x) > 0.16) dir = x > 0 ? 1 : -1;
      const speed = cast > 0 ? 130 : 244;
      shift(g, x * speed * dt, y * speed * 0.75 * dt);
    }
    if (heldAttack || keys.has("1") || keys.has("z") || pad?.attack) act(0);
    g.energy = Math.min(
      maxE(),
      g.energy + dt * (g.stance === "Scout" ? 11 : 7),
    );
    petTimer -= dt;
    if (coOp && pad?.pet) {
      shift(pet, pad.pet.x * 248 * dt, pad.pet.y * 180 * dt);
      if (dist(pet, g) > 510) {
        pet.x = g.x + 40;
        pet.y = g.y + 10;
      }
      if (pad.pet.attack && petTimer <= 0) {
        const e = closest(pet);
        ring(pet.x, pet.y, "#f7d291", 70);
        if (e && dist(pet, e) < 112) hit(e, 14 + g.pet * 3, 0.15);
        petTimer = 0.45;
      }
    } else {
      const e = closest(pet),
        hunt = g.stance === "Hunt" && e && dist(g, e) < 235;
      let tx = hunt ? e.x + 29 : g.x - dir * 45,
        ty = hunt ? e.y + 12 : g.y + 19;
      const p = ground(tx, ty),
        d = Math.hypot(p.x - pet.x, p.y - pet.y);
      if (d > 9) {
        const v = Math.min(1, dt * (d > 170 ? 5 : 3.8));
        pet.x += (p.x - pet.x) * v;
        pet.y += (p.y - pet.y) * v;
      }
      if (e && dist(pet, e) < 108 && petTimer <= 0) {
        hit(e, 6 + g.pet * 3, g.stance === "Hunt" ? 0.1 : 0);
        petTimer = 1.6;
        petCast = 0.22;
        bits(pet.x, pet.y - 15, "#ffd37c", 4);
      }
    }
    if (g.area === "reach") updateEnemies();
    for (const f of fx) {
      f.life -= dt;
      if (f.type === "bit") {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.vy += dt * 180;
      }
      if (f.type === "text") f.y -= dt * 34;
    }
    fx = fx.filter((f) => f.life > 0);
    const loc = areas[g.area].spots;
    near = loc
      .map((s) => ({ s, d: dist(g, { x: s[3], y: s[4] }) }))
      .sort((a, b) => a.d - b.d)[0];
    if (near?.d > 108) near = null;
    saveTimer += dt;
    if (saveTimer > 3) {
      saveTimer = 0;
      save();
    }
  }
  function updateBackground() {
    const a = art[g.area + ".webp"];
    if (!a.complete || !a.naturalWidth) return;
    const key = [
      g.area,
      Math.round(ox * dpr),
      Math.round(oy * dpr),
      W,
      H,
    ].join();
    if (key === lastBG) return;
    lastBG = key;
    back.setTransform(dpr, 0, 0, dpr, 0, 0);
    back.imageSmoothingEnabled = true;
    back.drawImage(a, ox, oy, 1600 * sx, 900 * sy);
  }
  function ellipse(x, y, rx, ry, fill, stroke, lw = 2) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }
  function sprite(name, x, y, size, flip = false, filter = "") {
    const a = art[name];
    if (!a?.complete || !a.naturalWidth) return;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    if (filter) ctx.filter = filter;
    ctx.drawImage(
      a,
      Math.round((-a.width * size) / 2),
      -a.height * size,
      a.width * size,
      a.height * size,
    );
    ctx.restore();
  }
  function shadow(x, y, r) {
    ellipse(x, y, r, r * 0.28, "#31203358");
  }
  function drawHero() {
    const bob =
      moving && !pan
        ? Math.sin(simClock * 22) * 2.4
        : Math.sin(clock * 2) * 0.7;
    shadow(g.x, g.y, 24);
    ellipse(g.x, g.y + 1, 31, 10, null, "#e8f6cbb0", 1.8);
    sprite(
      "wren",
      g.x + (cast > 0 ? dir * 3 : 0),
      g.y + bob,
      1.04,
      dir < 0,
      hitflash > 0.1 ? "brightness(2)" : "",
    );
    // World-space nameplate keeps the player readable over detailed terrain.
    ctx.font = "12px Pixel, monospace";
    ctx.textAlign = "center";
    const w = 65,
      by = g.y - 121;
    ctx.fillStyle = "#252832e8";
    ctx.fillRect(g.x - w / 2, by, w, 21);
    ctx.strokeStyle = "#a89a77";
    ctx.lineWidth = 1;
    ctx.strokeRect(g.x - w / 2 + 0.5, by + 0.5, w - 1, 20);
    ctx.fillStyle = "#f8e8ca";
    ctx.fillText("Wren", g.x, by + 15);
    ctx.fillStyle = "#20272c";
    ctx.fillRect(g.x - 24, by + 23, 48, 5);
    ctx.fillStyle = "#91d285";
    ctx.fillRect(g.x - 23, by + 24, (46 * g.hp) / hpMax(), 3);
  }
  function drawPet() {
    shadow(pet.x, pet.y, 15);
    sprite(
      "fox",
      pet.x,
      pet.y + Math.sin(clock * (moving ? 16 : 4)) * 1.1 - (petCast > 0 ? 3 : 0),
      1,
      pet.x < g.x,
    );
  }
  function drawNPC(x, y, idx) {
    shadow(x, y, 18);
    sprite(
      idx === 1 ? "smith" : "mara",
      x,
      y + Math.sin(clock * 2 + idx) * 0.8,
      idx === 0 ? 0.86 : 0.79,
      idx === 1,
    );
    if (idx === 0 && (g.story === 0 || g.story === 5)) {
      let yy = y - 98 + Math.sin(clock * 4) * 3;
      ctx.fillStyle = "#312832";
      ctx.fillRect(x - 9, yy - 8, 18, 22);
      ctx.fillStyle = "#ffce6f";
      ctx.font = "17px Pixel,monospace";
      ctx.textAlign = "center";
      ctx.fillText("!", x, yy + 9);
    }
  }
  function drawEnemy(e) {
    const b = e.kind === "warden",
      sz = b ? 1.18 : 1.05,
      bob = Math.sin(simClock * 5 + e.x) * 1.3;
    shadow(e.x, e.y, b ? 40 : 24);
    const filter =
      e.flash > 0
        ? "brightness(2.3)"
        : e.variant === 1
          ? "hue-rotate(285deg)"
          : e.variant === 2
            ? "hue-rotate(35deg)"
            : "";
    sprite(b ? "warden" : "drone", e.x, e.y + bob, sz, e.x < g.x, filter);
    let w = b ? 100 : 49,
      top = e.y - (b ? 172 : 80);
    ctx.fillStyle = "#2c202a";
    ctx.fillRect(e.x - w / 2, top, w, 6);
    ctx.fillStyle = b ? "#ed9967" : "#e77c66";
    ctx.fillRect(e.x - w / 2 + 1, top + 1, ((w - 2) * e.hp) / e.max, 4);

    if (b && (e.wind > 0 || e.exposed > 0.15)) {
      const label =
        e.wind > 0
          ? e.attack === "shot"
            ? "ARC TO INTERRUPT"
            : "DODGE"
          : "CORE EXPOSED";
      ctx.font = "11px Pixel,monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#252533";
      let width = ctx.measureText(label).width + 12;
      ctx.fillRect(e.x - width / 2, top - 40, width, 16);
      ctx.fillStyle = e.wind > 0 && e.attack !== "shot" ? "#ffd194" : "#9bf2dc";
      ctx.fillText(label, e.x, top - 28);
    }
    if (e.stun > 0.05) {
      ctx.fillStyle = "#b2ffe9";
      ctx.fillRect(e.x - 8, top - 7, 4, 3);
      ctx.fillRect(e.x + 8, top - 10, 3, 4);
    }
  }
  function telegraph(e) {
    if (e.wind <= 0) return;
    const t = 1 - e.wind / e.windMax;
    if (e.attack === "shot") {
      ctx.strokeStyle = "#9bf6eb";
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.moveTo(e.x, e.y - 10);
      ctx.lineTo(e.tx, e.ty - 10);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const r = e.kind === "warden" ? 145 : 78;
      ellipse(e.tx, e.ty, r, r / 1.4, "#e7535144", "#ff997e", 2.5);
      ellipse(e.tx, e.ty, r * t, (r * t) / 1.4, "#ed80524a", "#ffe1a9", 2);
    }
  }
  function drawEffect(f) {
    const t = f.life / f.max;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 2);
    if (f.type === "text") {
      ctx.font = "bold 17px monospace";
      ctx.textAlign = "center";
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#372d35";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    if (f.type === "bit") {
      ctx.fillStyle = f.color;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
    }
    if (f.type === "ring")
      ellipse(
        f.x,
        f.y,
        f.r * (1 - t) + 8,
        (f.r * (1 - t) + 8) * 0.62,
        null,
        f.color,
        2 + t * 4,
      );
    if (f.type === "slash") {
      ctx.translate(f.x, f.y);
      ctx.scale(f.dir, 1);
      ctx.rotate(-0.45);
      ctx.strokeStyle = f.color;
      ctx.lineWidth = t * 8 + 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 55 + (1 - t) * 25, 30, 0, -1.9 + 0.3 * (1 - t), 1.5);
      ctx.stroke();
      ellipse(51, -15, 3, 3, "#ffffff");
    }
    if (f.type === "bolt") {
      ctx.strokeStyle = "#a9fff3";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      for (let i = 1; i <= 5; i++)
        ctx.lineTo(
          f.x + ((f.ex - f.x) * i) / 5 + (i % 2 ? 7 : -7),
          f.y + ((f.ey - f.y) * i) / 5 + (i % 2 ? -8 : 8),
        );
      ctx.stroke();
    }
    if (f.type === "ghost") {
      ctx.globalAlpha = t * 0.4;
      sprite("wren", f.x, f.y, 1.04, f.dir < 0, "brightness(1.9)");
    }
    ctx.restore();
  }
  function motes() {
    const grove = g.area === "grove",
      storm = g.area === "reach",
      n = grove ? 27 : 17;
    for (let i = 0; i < n; i++) {
      let x =
          (i * 173.73 +
            Math.sin(clock * 0.31 + i) * 13 +
            clock * (grove ? 9 : 3)) %
          1600,
        y = (i * 99.39 - clock * (grove ? -7 : 7)) % 900;
      if (y < 0) y += 900;
      ctx.fillStyle = grove ? "#ffd7d4ba" : storm ? "#acf9ebae" : "#ffe8aca6";
      ctx.fillRect(Math.floor(x), Math.floor(y), (i % 3) + 2, 2);
    }
    if (g.area === "aerie") {
      for (const [x, y] of [
        [568, 67],
        [607, 75],
        [664, 62],
      ]) {
        for (let i = 0; i < 4; i++) {
          const k = (clock * 0.25 + i / 4) % 1;
          ctx.globalAlpha = (1 - k) * 0.21;
          const xx = x + k * 62,
            yy = y - k * 66;
          ctx.fillStyle = "#fff2cf";
          ctx.fillRect(
            Math.round(xx - 5 - k * 10),
            Math.round(yy - 5),
            10 + 20 * k,
            6 + k * 10,
          );
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  function draw() {
    camera();
    updateBackground();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, world.width, world.height);
    ctx.setTransform(
      sx * dpr,
      0,
      0,
      sy * dpr,
      (ox + (shake ? Math.sin(clock * 80) * shake : 0)) * dpr,
      oy * dpr,
    );
    ctx.imageSmoothingEnabled = false;
    if (selectedEnemy)
      ellipse(selectedEnemy.x, selectedEnemy.y, 32, 11, null, "#ffc096", 2);
    if (moveTarget) {
      let p = 0.85 + Math.sin(clock * 7) * 0.15;
      ellipse(moveTarget.x, moveTarget.y, 13 * p, 6 * p, null, "#fff4d6", 2);
      ctx.fillStyle = "#ffe2ad";
      ctx.fillRect(moveTarget.x - 2, moveTarget.y - 2, 4, 4);
    }
    if (stormMark) {
      ellipse(stormMark.x, stormMark.y, 89, 63, "#a6abef40", "#bdc3ff", 3);
      ellipse(
        stormMark.x,
        stormMark.y,
        (1 - stormMark.life / 1.3) * 89 + 1,
        (1 - stormMark.life / 1.3) * 63 + 1,
        null,
        "#eff1ff",
        2,
      );
    }
    enemies.forEach(telegraph);
    const actors = [
      { y: g.y, fn: drawHero },
      { y: pet.y, fn: drawPet },
    ];
    if (g.area === "aerie")
      for (const [x, y, i] of [
        [361, 397, 0],
        [682, 371, 1],
        [1066, 371, 2],
      ])
        actors.push({ y, fn: () => drawNPC(x, y, i) });
    if (g.area === "grove") {
      actors.push({ y: 400, fn: () => drawNPC(488, 400, 1) });
      if (g.seed) {
        for (let i = 0; i < 7; i++) {
          const xx = 1280 + i * 9,
            yy = 387 - i * 3;
          ctx.fillStyle = "#477449";
          ctx.fillRect(xx, yy, 4, 8);
          ctx.fillStyle =
            Date.now() - g.seed > growTime() ? "#f4af7d" : "#8ab971";
          ctx.fillRect(xx - 3, yy - 3, 6, 5);
        }
      }
    }
    for (const e of enemies) actors.push({ y: e.y, fn: () => drawEnemy(e) });
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.fn());
    for (const s of shots) {
      ellipse(s.x, s.y - 22, 9, 7, "#ff9877", "#ffe6b3", 2);
      bitsTrail(s);
    }
    fx.forEach(drawEffect);
    motes();
    if (screenFlash > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "rgba(236,77,62," + screenFlash + ")";
      ctx.fillRect(0, 0, world.width, world.height);
    }
    placeMarkers();
  }
  function bitsTrail(s) {
    ctx.fillStyle = "#ffb89097";
    ctx.fillRect(s.x - s.vx * 0.034, s.y - 22 - s.vy * 0.034, 6, 4);
  }
  function questSpot() {
    return g.story === 0 || g.story === 1 || g.story === 5
      ? "dock"
      : g.story === 3
        ? "beacon"
        : "";
  }
  let markerLayout = "",
    markerNodes = [],
    contextLabel = "";
  function placeMarkers() {
    const spots = areas[g.area].spots.filter(
        (s) => s[0] !== "beacon" || g.phase !== "boss",
      ),
      k = g.area + ":" + questSpot() + ":" + g.phase;
    if (markerState !== k) {
      markerState = k;
      markerLayout = "";
      $("#markers").innerHTML = spots
        .map(
          (s) =>
            '<button class="marker ' +
            (s[0] === questSpot() ? "questmark" : "") +
            '" data-spot="' +
            s[0] +
            '">' +
            icon(s[2]) +
            s[1] +
            "</button>",
        )
        .join("");
      markerNodes = $$(".marker");
      markerNodes.forEach((b) => (b.onclick = () => walkTo(b.dataset.spot)));
    }
    const ms = markerNodes,
      layout = [W, H, Math.round(ox), Math.round(oy), near?.s[0]].join();
    if (layout !== markerLayout) {
      markerLayout = layout;
      spots.forEach((s, i) => {
        const x = PX(s[5]),
          y = PY(s[6]);
        ms[i].style.left = Math.round(x) + "px";
        ms[i].style.top = Math.round(y) + "px";
        ms[i].hidden = s[0] === near?.s[0] || x < -10 || x > W + 10 || y < 12 || y > H - 15;
      });
    }
    const c = $("#context");
    c.hidden = !near || !!pan || (g.phase === "boss" && near.s[0] === "beacon");
    if (!c.hidden) {
      const label =
        "<kbd>" +
        (padMode ? "A" : "E") +
        "</kbd> " +
        (near.s[0] === "dock" ? "Speak to Mara" : near.s[1]);
      if (label !== contextLabel) {
        contextLabel = label;
        c.innerHTML = label;
      }
      c.style.left = clamp(PX(g.x), 80, W - 80) + "px";
      c.style.top = clamp(PY(g.y) + 9, 0, H - 55) + "px";
    }
  }
  function walkTo(id) {
    const s = areas[g.area].spots.find((a) => a[0] === id);
    if (!s) return;
    closePanel();
    selectedEnemy = null;
    if (dist(g, { x: s[3], y: s[4] }) < 105) {
      interact(id);
      return;
    }
    moveTarget = ground(s[3], s[4]);
    walkAction = id;
    tone(650, 0.04);
  }
  function miniBase() {
    const c = document.createElement("canvas");
    c.width = 162;
    c.height = 92;
    const z = c.getContext("2d"),
      A = areas[g.area],
      sx = 0.084,
      sy = 0.085;
    z.fillStyle = "#283c47";
    z.fillRect(0, 0, 162, 92);
    for (let i = 0; i < 90; i++) {
      z.fillStyle = i % 2 ? "#334954" : "#2d414b";
      z.fillRect((i * 43) % 162, (i * 31) % 92, 2 + (i % 7), 1);
    }
    const outline = [
      [8, 39],
      [18, 29],
      [32, 29],
      [39, 19],
      [56, 18],
      [61, 12],
      [82, 14],
      [94, 21],
      [105, 17],
      [114, 23],
      [128, 25],
      [134, 34],
      [145, 35],
      [144, 45],
      [151, 49],
      [138, 57],
      [136, 62],
      [119, 61],
      [107, 68],
      [95, 66],
      [82, 76],
      [64, 72],
      [50, 75],
      [39, 65],
      [28, 63],
      [28, 54],
      [13, 50],
    ];
    function shape(dx, dy, color) {
      z.fillStyle = color;
      z.beginPath();
      outline.forEach(([x, y], i) =>
        i ? z.lineTo(x + dx, y + dy) : z.moveTo(x + dx, y + dy),
      );
      z.closePath();
      z.fill();
    }
    shape(0, 5, "#192f35");
    shape(0, 3, "#9a8061");
    shape(0, 0, g.area === "reach" ? "#927460" : "#65816a");
    z.save();
    z.clip();
    for (let i = 0; i < 170; i++) {
      z.fillStyle = (
        g.area === "reach"
          ? ["#a48d6c", "#7b6860", "#bb9265"]
          : ["#839469", "#4f7667", "#a4aa79", "#668e74"]
      )[i % (g.area === "reach" ? 3 : 4)];
      z.fillRect((i * 47) % 154, (i * 73) % 81, 2 + (i % 9), 2 + (i % 5));
    }
    z.strokeStyle = "#d4bc83";
    z.lineWidth = 3;
    z.beginPath();
    for (const [i, s] of A.spots.entries()) {
      const x = s[3] * sx + 12,
        y = s[4] * sy + 4;
      if (i === 0) z.moveTo(x, y);
      else {
        z.lineTo(81, 49);
        z.lineTo(x, y);
      }
    }
    z.stroke();
    z.restore();
    const islet = (x, y, w, h) => {
      z.fillStyle = "#1a3239";
      z.fillRect(x, y + 2, w, h);
      z.fillStyle = "#a99571";
      z.fillRect(x, y, w, h - 1);
      z.fillStyle = "#6f916f";
      z.fillRect(x + 2, y - 1, w - 4, h - 1);
    };
    islet(6, 13, 14, 5);
    islet(136, 71, 17, 7);
    islet(21, 77, 10, 4);
    islet(123, 10, 8, 4);
    z.strokeStyle = "#749199";
    z.lineWidth = 1;
    z.setLineDash([2, 3]);
    z.beginPath();
    z.moveTo(15, 15);
    z.lineTo(28, 34);
    z.moveTo(128, 56);
    z.lineTo(145, 74);
    z.stroke();
    z.setLineDash([]);
    for (let i = 0; i < 17; i++) {
      const x = 32 + ((i * 19) % 92),
        y = 25 + ((i * 17) % 37);
      z.fillStyle = "#49695b";
      z.fillRect(x, y, 3, 4);
      z.fillStyle = "#577959";
      z.fillRect(x - 1, y + 2, 5, 2);
    }
    if (g.area === "aerie") {
      for (const [x, y, w, h] of [
        [58, 28, 9, 5],
        [69, 24, 6, 5],
        [98, 25, 10, 6],
        [37, 40, 6, 4],
        [93, 54, 7, 4],
      ]) {
        z.fillStyle = "#4e5147";
        z.fillRect(x, y + 2, w, h);
        z.fillStyle = "#c6b888";
        z.fillRect(x, y, w, h - 1);
        z.fillStyle = "#779d8d";
        z.fillRect(x + 1, y - 1, w - 2, 2);
      }
    }
    z.font = "8px monospace";
    z.fillStyle = "#cdd5c3";
    z.fillText("N", 150, 10);
    z.fillRect(151, 12, 2, 4);
    for (const s of A.spots) {
      let x = Math.round(s[3] * sx + 12),
        y = Math.round(s[4] * sy + 4);
      z.fillStyle = "#393c3b";
      z.fillRect(x - 3, y - 3, 7, 7);
      z.fillStyle = s[0] === questSpot() ? "#ffd383" : "#e0cba4";
      z.fillRect(x - 2, y - 2, 5, 5);
    }
    return c;
  }
  let miniArt,
    miniKey = "";
  function drawMini() {
    if (miniKey !== g.area + questSpot()) {
      miniKey = g.area + questSpot();
      miniArt = miniBase();
    }
    mini.drawImage(miniArt, 0, 0);
    const x = g.x * 0.084 + 12,
      y = g.y * 0.085 + 4;
    mini.fillStyle = "#1d4243";
    mini.fillRect(x - 4, y - 4, 9, 9);
    mini.fillStyle = "#aaffeb";
    mini.beginPath();
    mini.moveTo(x, y - 5);
    mini.lineTo(x + 4, y + 3);
    mini.lineTo(x, y + 1);
    mini.lineTo(x - 4, y + 3);
    mini.fill();
    for (const e of enemies) {
      mini.fillStyle = "#ff8b76";
      mini.fillRect(e.x * 0.084 + 11, e.y * 0.085 + 3, 3, 3);
    }
  }
  function hud() {
    const bossPanel = $("#bossBar"),
      warden = enemies.find((e) => e.kind === "warden");
    bossPanel.hidden = !warden;
    if (warden) {
      bossPanel.querySelector("i b").style.width =
        (warden.hp / warden.max) * 100 + "%";
      bossPanel.querySelector("small").textContent =
        warden.exposed > 0
          ? "Core exposed"
          : warden.wind > 0
            ? warden.attack === "shot"
              ? "Arc to interrupt"
              : "Dodge the impact"
            : "Armored core";
    }

    const a = areas[g.area],
      s = [
        g.lv,
        g.gold,
        g.shards,
        Math.ceil(g.hp),
        Math.floor(g.energy),
        g.story,
        g.area,
        hpMax(),
        maxE(),
        g.cycle,
        g.phase,
        g.weather,
      ].join("|");
    if (s !== statusKey) {
      statusKey = s;
      $("#gold").textContent = g.gold;
      $("#shards").textContent = g.shards;
      $("#level").textContent = "LV. " + String(g.lv).padStart(2, "0");
      for (const [cls, val, max] of [
        ["hp", g.hp, hpMax()],
        ["en", g.energy, maxE()],
      ]) {
        const m = $("." + cls);
        m.querySelector("i").style.width =
          clamp((val / max) * 100, 0, 100) + "%";
        m.querySelector("span").textContent = Math.floor(val) + " / " + max;
      }
      $("#questName").textContent =
        g.story === 6 && g.area === "reach" ? g.weather : questNames[g.story];
      $("#questText").textContent =
        g.story === 6 && g.area === "reach"
          ? {
              tune: "Tune the beacon to face the Warden.",
              boss: "Break the Warden’s core.",
              wave:
                g.weather === "Static bloom"
                  ? "Sidestep falling lightning and clear the sentinels."
                  : g.weather === "Iron tide"
                    ? "Break the reinforced sentinel line."
                    : "Overcome the swift crosswind sentinels.",
              won: "The sky road is clear. Return to the dock.",
            }[g.phase] || questTexts[6]
          : questTexts[g.story];
      $("#questLabel").textContent =
        g.story === 6 ? "FREE ADVENTURE" : "STORY QUEST";
      $("#areaName").textContent = $("#footArea").textContent = a.name;
      $("#areaType").textContent = $("#footState").textContent = a.type;
    }
    for (const [i, b] of skillButtons.entries()) {
      const ratio = clamp(cool[i] / [0.43, 1, 3, 1.4, 5][i], 0, 1);
      b.querySelector(".cd").style.height = Math.round(ratio * 100) + "%";
      b.querySelector("kbd").textContent = (
        padMode ? ["X", "B", "Y", "LB", "RB"] : ["1", "2", "3", "4", "5"]
      )[i];
    }
    drawMini();
  }
  const choice = (
    title,
    desc,
    action,
    picture = "",
    primary = false,
    disabled = false,
  ) =>
    '<button class="choice ' +
    (primary ? "primary" : "") +
    '" data-do="' +
    action +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    (picture ? img(picture) : "") +
    "<span><strong>" +
    title +
    "</strong>" +
    (desc ? "<small>" + desc + "</small>" : "") +
    "</span></button>";
  const row = (key, val) =>
    '<div class="row"><span>' +
    key +
    "</span><strong>" +
    val +
    "</strong></div>";
  function dialog(kicker, title, body, view = "") {
    if (!pan) lastFocus = document.activeElement;
    pan = title;
    menuView = view;
    heldAttack = false;
    selectedEnemy = null;
    moveTarget = null;
    walkAction = "";
    keys.clear();
    vstick = { x: 0, y: 0 };
    $("#stick i").style.transform = "";
    $("#context").hidden = true;
    $("#modalLayer").hidden = false;
    $("#modal").innerHTML =
      '<div class="dialoghead"><div><div class="kicker">' +
      kicker +
      '</div><h2 id="modalTitle">' +
      title +
      '</h2></div><button class="close" aria-label="Close dialog" data-do="close">×</button></div><div class="dialogbody">' +
      body +
      "</div>";
    $("#modal").scrollTop = 0;
    const first = $("#modal .choice:not(:disabled)") || $("#modal .close");
    first.focus({ preventScroll: true });
    if (padMode) first.classList.add("padfocus");
    tone(360, 0.045);
  }
  function closePanel() {
    if (!pan) return;
    if (duelTable) {
      duelTable.stop();
      duelTable = null;
    }
    pan = "";
    menuView = "";
    $("#modalLayer").hidden = true;
    $("#modal").innerHTML = "";
    keys.clear();
    heldAttack = false;
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
    else world.focus({ preventScroll: true });
    lastFocus = null;
  }
  function menu() {
    let install = installEvent
      ? choice(
          "Install Brasswake",
          "Keep the skyport on this device.",
          "install",
          "compass",
        )
      : "";
    dialog(
      "Brasswake",
      "Game menu",
      choice(
        "Resume adventure",
        "Return to the island.",
        "close",
        "compass",
        true,
      ) +
        choice(
          "World map",
          "Sail between the three sky islands.",
          "map",
          "book",
        ) +
        choice(
          "Skyfarer log",
          "Journal, satchel, and companion training.",
          "log",
          "pack",
        ) +
        choice(
          "Private card duel",
          "Play Windward with a friend over WebRTC.",
          "private-table",
          "book",
        ) +
        choice(
          "Controls & co-op",
          "Keyboard, touch, and controller bindings.",
          "controls",
          "pip",
        ) +
        choice(
          "Sound " + (g.sound ? "on" : "off"),
          "Toggle the synthesized game audio.",
          "sound",
        ) +
        choice(
          document.fullscreenElement ? "Leave fullscreen" : "Fullscreen",
          "Change the display mode.",
          "fullscreen",
        ) +
        install +
        choice("Save and exit", "Return to the site entrance.", "exit"),
      "menu",
    );
  }
  function mapPanel() {
    let b =
      '<img class="regionpic" src="' +
      AS +
      g.area +
      '.webp" alt="' +
      areas[g.area].name +
      '"><div class="region-options">';
    for (const [key, a] of Object.entries(areas))
      b += choice(
        a.name,
        key === g.area ? "Current island · " + a.type : a.desc,
        key === g.area ? "close" : "travel-" + key,
        key + ".webp",
        key === g.area,
      );
    dialog("Navigation · Sky archipelago", "World map", b + "</div>", "map");
  }
  function journal() {
    let stepNames = [
      "Find Captain Mara",
      "Reach the broken beacon",
      "Clear the sentinels",
      "Attune the beacon",
      "Quiet the Storm Warden",
      "Guide the convoy home",
    ];
    let b =
      "<p>" +
      (g.story < 6
        ? "The weather beacon has gone dark. Three cargo ships are still out in the storm, waiting for a light to lead them home."
        : "Three lanterns drift into the harbor. The convoy is home, and Aerie Landing has its sky road back.") +
      "</p><h3>" +
      questNames[g.story] +
      "</h3><p>" +
      questTexts[g.story] +
      '</p><ol class="storylog">' +
      stepNames
        .map(
          (s, i) =>
            '<li class="' +
            (i < g.story ? "complete" : "") +
            '">' +
            s +
            (i < g.story ? " ✓" : "") +
            "</li>",
        )
        .join("") +
      "</ol>";
    let route =
      g.story === 0 || g.story === 5
        ? "guide-dock"
        : g.story === 1 || g.story === 2 || g.story === 4
          ? "travel-reach"
          : g.story === 3
            ? "guide-beacon"
            : "map";
    dialog(
      "Field journal · Chapter I",
      "The Silent Beacon",
      b +
        choice(
          g.story === 6 ? "Explore the archipelago" : "Follow objective",
          "Set your course.",
          route,
          "compass",
          true,
        ),
      "journal",
    );
  }
  function inventory() {
    let b =
      row(img("blade") + "Brass cutlass", "Rank " + (g.rank + 1)) +
      row(img("tonic") + "Red tonics", g.tonics) +
      row(img("shard") + "Aether shards", g.shards) +
      row(img("coin") + "Crowns", g.gold) +
      row("Sunmint leaves", g.herbs) +
      row(
        "Skyfarer level",
        g.lv + " · " + g.xp + "/" + (30 + g.lv * 10) + " XP",
      ) +
      row("Beacon blessing", g.boon || "Unattuned") +
      row("Windward cards", g.rare ? "9 · Ember Drake" : "8");
    dialog(
      "Equipment & supplies",
      "Satchel",
      b +
        choice(
          "Drink a tonic",
          "Restore up to 55 health.",
          "drink",
          "tonic",
          false,
          g.hp >= hpMax() || !g.tonics,
        ),
      "satchel",
    );
  }
  function deckhand() {
    if (g.story === 0) {
      dialog(
        "Sky dock · Captain Mara",
        "The missing convoy",
        "<p>“See that gap in the clouds? There ought to be three sets of running lights there.”</p><p>Mara unfolds a damp sky chart. The beacon at the Shattered Reach went quiet an hour ago. Without it, the convoy will sail straight into the storm.</p>" +
          choice(
            "Take the sky chart",
            "Set a course for the broken beacon.",
            "accept",
            "book",
            true,
          ),
      );
      return;
    }
    if (g.story === 5) {
      dialog(
        "Sky dock · Captain Mara",
        "Three lights return",
        "<p>One lantern. Then two. Then three. The dock bells ring as the last ship slips out of the clouds. Mara folds your sky chart into a brass compass case.</p><p>“Keep it, Wren. There are other roads up there.”</p>" +
          choice(
            "Welcome the convoy",
            "Complete Chapter I · 80 crowns and 6 shards.",
            "finish",
            "compass",
            true,
          ),
      );
      return;
    }
    dialog(
      "Aerie Landing · Sky dock",
      "Captain Mara",
      "<p>" +
        (g.story === 6
          ? "“A calm passage today. Tomorrow? That’s what we have skyfarers for.”"
          : "“The Reach is just beyond that cloudbank. Pip can stagger those old sentinels if they get too close.”") +
        "</p>" +
        choice(
          "Sail to the Reach",
          "Combat expedition · restore the beacon.",
          "travel-reach",
          "compass",
          true,
        ) +
        choice(
          "Visit Mossfall Grove",
          "Grow sunmint and play Windward.",
          "travel-grove",
          "pip",
        ),
    );
  }
  function forge() {
    const cost = 35 + g.rank * 25,
      armorCost = 30 + g.armor * 20;
    dialog(
      "Aerie Landing · Workshop",
      "The brassworks",
      "<p>The forge is lit. Fit a permanent upgrade or restock before your next flight.</p>" +
        row("Available crowns", g.gold) +
        choice(
          "Temper cutlass · " + cost + " crowns",
          "Rank " + (g.rank + 1) + " → " + (g.rank + 2) + " · +5 slash damage.",
          "upgrade",
          "blade",
          true,
          g.gold < cost || g.rank >= 5,
        ) +
        choice(
          "Reinforce jacket · " + armorCost + " crowns",
          "+15 health and 2 damage reduction.",
          "armor",
          "pack",
          false,
          g.gold < armorCost || g.armor >= 4,
        ) +
        choice(
          "Refill tonic belt",
          "Three tonics, courtesy of the sky dock.",
          "refill",
          "tonic",
          false,
          g.tonics >= 3,
        ) +
        choice(
          g.coil ? "Beacon coil fitted" : "Build beacon coil · 3 shards",
          "Strikes foes near the Reach’s beacon every 3 seconds.",
          "coil",
          "spark",
          false,
          !!g.coil || g.shards < 3,
        ),
      "forge",
    );
  }
  function companion() {
    let traits = ["Hunt", "Guard", "Scout"],
      des = [
        "Pip closes in and strikes nearby foes.",
        "Pip’s ward reduces incoming damage by 4.",
        "Recover aether faster while you explore.",
      ];
    dialog(
      "Skyfox companion",
      "Pip",
      row(img("pip") + "Bond level", g.pet) +
        choice(
          "Train Pip · 2 shards",
          "Permanently increase bite and companion-call damage.",
          "train",
          "pip",
          true,
          g.shards < 2 || g.pet >= 6,
        ) +
        "<h3>Battle instinct</h3>" +
        traits
          .map((s, i) =>
            choice(
              s + (g.stance === s ? " · Active" : ""),
              des[i],
              "stance-" + s,
              "",
              false,
              g.stance === s,
            ),
          )
          .join(""),
      "companion",
    );
  }
  const growTime = () => (g.watered ? 10000 : 22000);
  function garden() {
    let ready = g.seed && Date.now() - g.seed >= growTime(),
      wait = Math.max(0, Math.ceil((growTime() - Date.now() + g.seed) / 1000));
    dialog(
      "Mossfall Grove · Greenhouse",
      "Sunmint garden",
      "<p>Sunmint flowers thrive in the cloud mist. Two leaves brew a red tonic, and the greenhouse buys each harvest for 12 crowns.</p>" +
        row("Sunmint leaves", g.herbs) +
        row(
          "Garden bed",
          !g.seed ? "Fresh soil" : ready ? "Ready to pick" : "Growing",
        ) +
        (!g.seed
          ? choice(
              "Plant sunmint",
              "Sow a free cutting. Ready in 22 seconds.",
              "plant",
              "shard",
              true,
            )
          : ready
            ? choice(
                "Harvest sunmint",
                "Gather 2 leaves and 12 crowns.",
                "harvest",
                "pack",
                true,
              )
            : choice(
                g.watered ? "Check the bed" : "Water the bed",
                g.watered
                  ? wait + " seconds until harvest."
                  : "Shorten the growing time to 10 seconds.",
                "water",
                "shard",
                true,
              )) +
        choice(
          "Brew a tonic",
          "Use 2 sunmint leaves.",
          "brew",
          "tonic",
          false,
          g.herbs < 2 || g.tonics >= 9,
        ),
      "garden",
    );
  }
  const cards = [
    ["Copper Kite", "Gale", 3, "dash"],
    ["Lantern Fox", "Ember", 3, "pip"],
    ["Moss Golem", "Root", 3, "warden"],
    ["Gale Heron", "Gale", 4, "spark"],
    ["Cinder Blade", "Ember", 4, "blade"],
    ["Briar Crown", "Root", 4, "shard"],
    ["Wind Finch", "Gale", 2, "fox"],
    ["Seed Keeper", "Root", 2, "pack"],
    ["Ember Drake", "Ember", 5, "drone"],
  ];
  const trumps = { Gale: "Ember", Ember: "Root", Root: "Gale" };
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function cardTable() {
    dialog(
      "Mossfall Grove · Card table",
      "Windward",
      '<p>Match wits with the grove keeper in a three-round card duel. Win more rounds than the keeper to earn 12 crowns and a shard.</p><p class="hint">Gale beats Ember. Ember beats Root. Root beats Gale. A favorable suit adds 3 power. Each card plays once.</p>' +
        row("Duels won", g.cardWins) +
        choice(
          "Deal a hand",
          "Three cards. Read the keeper’s reveal.",
          "deal",
          "book",
          true,
        ) +
        choice(
          "Challenge a friend",
          "Open a private two-player Windward table.",
          "private-table",
          "compass",
        ) +
        choice(
          g.rare ? "Ember Drake collected" : "Trade for Ember Drake · 3 shards",
          "Add a 5-power Ember card to your deck.",
          "rare",
          "drone",
          false,
          g.rare || g.shards < 3,
        ),
      "cards",
    );
  }
  async function openDuel() {
    dialog(
      "Windward · Private table",
      "Opening table",
      "<p>Opening your card case…</p>",
      "duel",
    );
    try {
      const { openTable } = await import("./duel.js");
      if (menuView === "duel")
        duelTable = openTable({ dialog, choice, cards, row, chime });
    } catch {
      if (menuView === "duel")
        dialog(
          "Windward",
          "Connection unavailable",
          "<p>Open Brasswake in Chrome using HTTPS or localhost to connect a private table.</p>" +
            choice("Back", "", "close"),
        );
    }
  }
  function deal() {
    let deck = cards.slice(0, g.rare ? 9 : 8);
    card = {
      hand: shuffle([...deck]).slice(0, 3),
      foe: shuffle(cards.slice(0, 8)).slice(0, 3),
      round: 0,
      win: 0,
      lose: 0,
      log: "",
    };
    showHand();
  }
  function showHand() {
    let f = card.foe[card.round];
    dialog(
      "Windward · Round " + (card.round + 1) + " of 3",
      "Keeper’s reveal",
      row(img(f[3]) + f[0], f[1] + " · " + f[2] + " power") +
        '<p class="hint">Gale › Ember › Root › Gale. Winning suit adds 3 power.</p>' +
        (card.log ? "<p>" + card.log + "</p>" : "") +
        row("Rounds won", card.win + " — " + card.lose) +
        '<h3>Your hand</h3><div class="cardhand">' +
        card.hand
          .map((c, i) =>
            choice(c[0], c[1] + " · " + c[2] + " power", "play-" + i, c[3]),
          )
          .join("") +
        "</div>",
      "hand",
    );
  }
  function playCard(i) {
    if (!card?.hand[i]) return;
    const c = card.hand.splice(i, 1)[0],
      f = card.foe[card.round],
      a = c[2] + 3 * (trumps[c[1]] === f[1]),
      b = f[2] + 3 * (trumps[f[1]] === c[1]);
    if (a > b) card.win++;
    if (a < b) card.lose++;
    card.log =
      c[0] +
      " scored " +
      a +
      " against " +
      b +
      ". " +
      (a > b
        ? "You won the round."
        : a < b
          ? "The keeper took the round."
          : "A draw.");
    card.round++;
    tone(a >= b ? 660 : 265, 0.12);
    if (card.round < 3) {
      showHand();
      return;
    }
    const won = card.win > card.lose;
    if (won) {
      g.cardWins++;
      g.gold += 12;
      g.shards++;
      gainXP(8);
      save();
    }
    dialog(
      "Windward · Final score " + card.win + " — " + card.lose,
      won
        ? "A winning hand"
        : card.win === card.lose
          ? "Honors even"
          : "Keeper’s victory",
      "<p>" +
        card.log +
        "</p><p>" +
        (won
          ? "The keeper slides 12 crowns and an aether shard across the table."
          : "The keeper gathers the cards and offers a rematch.") +
        "</p>" +
        choice("Play again", "Deal another hand.", "deal", "book", true) +
        choice("Leave table", "Return to the grove.", "close"),
      "cards-end",
    );
    card = null;
  }
  function beacon() {
    if (g.phase === "tune") {
      dialog(
        "Shattered Reach · Attunement",
        "Choose a blessing",
        "<p>Three circuits hum beneath the beacon. Tune one to carry its power into the Warden fight.</p>" +
          choice(
            "Fang circuit",
            "+6 cutlass damage for this expedition.",
            "boon-Fang",
            "blade",
            true,
          ) +
          choice(
            "Current circuit",
            "+25 aether and a faster dodge recharge.",
            "boon-Current",
            "spark",
          ) +
          choice(
            "Hull circuit",
            "+30 maximum health for this expedition.",
            "boon-Hull",
            "pack",
          ),
        "beacon",
      );
      return;
    }
    dialog(
      "Shattered Reach",
      "Storm beacon",
      "<p>" +
        (g.phase === "wave"
          ? "The beacon’s circuits are locked. Clear the sentinels from the platform."
          : g.phase === "boss"
            ? "The Warden draws power from the beacon. Watch its attack circles and use Arc to interrupt its charge."
            : "Its bright signal cuts a safe passage through the clouds.") +
        "</p>" +
        choice("Return to the field", "", "close", "compass", true),
    );
  }
  function controls() {
    let gamepads = [...(navigator.getGamepads?.() || [])].filter(Boolean);
    dialog(
      "Field guide",
      "Controls & co-op",
      '<p class="hint">Tap ground to walk or a foe to pursue and slash. Select a place label to walk there and interact automatically. Menus pause the world.</p>' +
        row("Move", "WASD / arrows · left stick") +
        row("Slash / Dodge", "1 or Z / Space · X / B") +
        row("Arc / Tonic / Pip", "3 or Q / 4 or R / 5 or F") +
        row("Controller skills", "Y / LB / RB") +
        row("Interact / Menu", "E / Esc · A / Start") +
        row("Map / Journal / Satchel", "M / J / I · Select for map") +
        row("Touch", "Thumbstick + action bar") +
        choice(
          coOp ? "Pip co-op enabled" : "Play as Pip · couch co-op",
          coOp
            ? "Return Pip to companion AI."
            : gamepads.length
              ? "One pad controls Pip with keyboard Wren. With two pads, P1 controls Wren and P2 controls Pip. X bites."
              : "Connect a controller and press any button.",
          "coop",
          "pip",
          false,
          !gamepads.length && !coOp,
        ),
      "controls",
    );
  }
  function interact(id = near?.s[0]) {
    if (pan) return;
    if (!id) {
      say("Move near a place or select its label.");
      return;
    }
    switch (id) {
      case "dock":
        deckhand();
        break;
      case "forge":
        forge();
        break;
      case "scope":
        dialog(
          "Aerie Landing · Observatory",
          "Star chart",
          "<p>The brass telescope follows three islands on the cloud current. Its chart lets you plot a course from anywhere under the open sky.</p>" +
            row("Islands explored", g.visits.length + " / 3") +
            row("Storms charted", g.cycle) +
            choice(
              "Unfold the map",
              "Choose a destination.",
              "map",
              "compass",
              true,
            ),
        );
        break;
      case "grove":
        dialog(
          "Aerie Landing · Grove path",
          "Mossfall passage",
          "<p>A green pennant marks the quiet route to the greenhouse.</p>" +
            choice(
              "Cross to Mossfall",
              "Garden, card table, and cloud orchard.",
              "travel-grove",
              "pip",
              true,
            ),
        );
        break;
      case "return":
        mapPanel();
        break;
      case "beacon":
        beacon();
        break;
      case "garden":
        garden();
        break;
      case "cards":
        cardTable();
        break;
    }
  }
  function travel(a) {
    if (a === g.area) {
      closePanel();
      return;
    }
    if (a === "reach" && g.story === 0) {
      dialog(
        "Navigation · Shattered Reach",
        "An uncharted passage",
        "<p>Captain Mara has the storm chart. Find her at the sky dock before setting out for the Reach.</p>" +
          choice(
            "Find Captain Mara",
            "Return to the sky dock.",
            "guide-dock",
            "compass",
            true,
          ),
      );
      return;
    }
    if (g.area === "reach" && enemies.length) {
      pendingTravel = a;
      dialog(
        "Navigation · Leave expedition",
        "Recall to safety?",
        "<p>Your crowns, gear, and chapter progress travel with you. The current encounter will restart when you return.</p>" +
          choice(
            "Recall to " + areas[a].name,
            "Leave this encounter.",
            "recall",
            "compass",
            true,
          ) +
          choice("Keep fighting", "", "close", "blade"),
      );
      return;
    }
    if (g.area === "reach") g.boon = "";
    arrive(a);
  }
  function toggleSound() {
    g.sound = !g.sound;
    audioReady();
    $("#sound").innerHTML = icon(g.sound ? "sound" : "mute");
    $("#sound").setAttribute("aria-pressed", String(g.sound));
    tone(600, 0.09);
    save();
    if (menuView === "menu") menu();
    else say(g.sound ? "Sound on" : "Sound off");
  }
  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      if (menuView === "menu") menu();
    } catch {
      say("Fullscreen is unavailable in this window.");
    }
  }
  function command(a) {
    if (!a) return;
    if (a.startsWith("duel-")) {
      duelTable?.action(a.slice(5));
      return;
    }
    if (a.startsWith("travel-")) {
      travel(a.slice(7));
      return;
    }
    if (a.startsWith("guide-")) {
      const s = a.slice(6),
        dest = s === "beacon" ? "reach" : "aerie";
      if (g.area !== dest) arrive(dest);
      walkTo(s);
      return;
    }
    if (a.startsWith("play-")) {
      playCard(+a.slice(5));
      return;
    }
    if (a.startsWith("stance-")) {
      g.stance = a.slice(7);
      save();
      companion();
      return;
    }
    if (a.startsWith("boon-") && g.phase === "tune") {
      g.boon = a.slice(5);
      g.hp = hpMax();
      g.energy = maxE();
      closePanel();
      boss();
      return;
    }
    switch (a) {
      case "private-table":
        openDuel();
        break;
      case "close":
        closePanel();
        break;
      case "menu":
        menu();
        break;
      case "log":
        dialog(
          "Skyfarer log",
          "Wren",
          choice(
            "Field journal",
            questTexts[g.story],
            "journal",
            "book",
            true,
          ) +
            choice(
              "Satchel",
              "Inspect your gear and supplies.",
              "satchel",
              "pack",
            ) +
            choice(
              "Companion",
              "Train Pip or change battle instinct.",
              "pet",
              "pip",
            ),
        );
        break;
      case "journal":
        journal();
        break;
      case "satchel":
        inventory();
        break;
      case "pet":
        companion();
        break;
      case "map":
        mapPanel();
        break;
      case "controls":
        controls();
        break;
      case "sound":
        toggleSound();
        break;
      case "fullscreen":
        fullscreen();
        break;
      case "exit":
        if (save()) location.assign("/");
        else say("Storage unavailable. Your session is still open.");
        break;
      case "install":
        if (installEvent) {
          installEvent.prompt();
          installEvent = null;
          menu();
        }
        break;
      case "accept":
        g.story = 1;
        gainXP(12);
        save();
        deckhand();
        break;
      case "finish":
        if (g.story !== 5) break;
        g.story = 6;
        g.gold += 80;
        g.shards += 6;
        gainXP(48);
        chime();
        save();
        dialog(
          "Chapter I complete",
          "The Silent Beacon",
          '<img class="regionpic" src="./assets/aerie.webp" alt="The sunlit harbor at Aerie Landing"><p>The last mooring line falls into place. For the first time since the storm, the harbor sleeps with all its lights on.</p>' +
            row("Convoy rescued", "3 / 3 vessels") +
            row("Reward", "80 crowns · 6 shards") +
            choice(
              "Continue adventuring",
              "Chart rising storms, tend your garden, or play Windward.",
              "close",
              "compass",
              true,
            ),
          "ending",
        );
        break;
      case "home":
        g.boon = "";
        arrive("aerie");
        break;
      case "recall":
        g.boon = "";
        arrive(pendingTravel);
        pendingTravel = "";
        break;
      case "drink":
        closePanel();
        act(3);
        inventory();
        break;
      case "upgrade": {
        let c = 35 + g.rank * 25;
        if (g.gold >= c && g.rank < 5) {
          g.gold -= c;
          g.rank++;
          chime();
          save();
        }
        forge();
        break;
      }
      case "armor": {
        let c = 30 + g.armor * 20;
        if (g.gold >= c && g.armor < 4) {
          g.gold -= c;
          g.armor++;
          g.hp = hpMax();
          chime();
          save();
        }
        forge();
        break;
      }
      case "coil":
        if (!g.coil && g.shards >= 3) {
          g.coil = true;
          g.shards -= 3;
          chime();
          save();
        }
        forge();
        break;
      case "refill":
        g.tonics = Math.max(g.tonics, 3);
        save();
        forge();
        break;
      case "train":
        if (g.shards >= 2 && g.pet < 6) {
          g.shards -= 2;
          g.pet++;
          chime();
          save();
        }
        companion();
        break;
      case "plant":
        if (!g.seed) {
          g.seed = Date.now();
          g.watered = false;
          save();
        }
        garden();
        break;
      case "water":
        if (g.seed) {
          g.watered = true;
          save();
        }
        garden();
        break;
      case "harvest":
        if (g.seed && Date.now() - g.seed >= growTime()) {
          g.seed = 0;
          g.herbs += 2;
          g.gold += 12;
          g.harvests++;
          gainXP(6);
          chime();
          save();
        }
        garden();
        break;
      case "brew":
        if (g.herbs >= 2 && g.tonics < 9) {
          g.herbs -= 2;
          g.tonics++;
          chime();
          save();
        }
        garden();
        break;
      case "rare":
        if (g.shards >= 3 && !g.rare) {
          g.shards -= 3;
          g.rare = true;
          save();
        }
        cardTable();
        break;
      case "deal":
        deal();
        break;
      case "coop":
        coOp = !coOp;
        controls();
        break;
    }
    hud();
  }
  $("#modal").onclick = (e) => {
    const b = e.target.closest("[data-do]");
    if (b && !b.disabled) command(b.dataset.do);
  };
  $("#modalLayer").onpointerdown = (e) => {
    if (e.target === $("#modalLayer")) closePanel();
  };
  $("#context").onclick = () => interact();
  $("#mini").onclick = mapPanel;
  $("#journal").onclick = $("#quest").onclick = journal;
  $("#satchel").onclick = inventory;
  $("#buddy").onclick = companion;
  $("#help").onclick = controls;
  $("#menu").onclick = () => (pan ? closePanel() : menu());
  $("#sound").onclick = toggleSound;
  $("#fullscreen").onclick = fullscreen;
  $("#sound").innerHTML = icon(g.sound ? "sound" : "mute");
  $("#fullscreen").innerHTML = icon("full");
  $("#menu").innerHTML = icon("menu");
  function focusStep(n) {
    const bs = $$("#modal button:not(:disabled)");
    if (!bs.length) return;
    const i = bs.indexOf(document.activeElement),
      b = bs[(i + n + bs.length) % bs.length];
    bs.forEach((x) => x.classList.remove("padfocus"));
    b.classList.add("padfocus");
    b.focus();
    b.scrollIntoView({ block: "nearest" });
  }
  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    padMode = false;
    if (e.target.matches("textarea,input") && k !== "escape") return;
    if (
      [" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "tab"].includes(
        k,
      )
    )
      e.preventDefault();
    if (pan) {
      if (e.repeat) return;
      if (
        k === "escape" ||
        (k === "m" && menuView === "map") ||
        (k === "j" && menuView === "journal") ||
        (k === "i" && menuView === "satchel")
      )
        closePanel();
      else if (k === "tab") focusStep(e.shiftKey ? -1 : 1);
      else if (k === "arrowdown" || k === "arrowright") focusStep(1);
      else if (k === "arrowup" || k === "arrowleft") focusStep(-1);
      else if (k === " ") {
        document.activeElement?.click();
      }
      return;
    }
    if (k === "tab") {
      e.preventDefault();
      menu();
      return;
    }
    keys.add(k);
    if (e.repeat) return;
    const moves = {
      1: 0,
      2: 1,
      3: 2,
      4: 3,
      5: 4,
      " ": 1,
      q: 2,
      r: 3,
      f: 4,
      z: 0,
    };
    if (k in moves) {
      e.preventDefault();
      act(moves[k]);
      return;
    }
    if (k === "e") interact();
    if (k === "m") mapPanel();
    if (k === "j") journal();
    if (k === "i") inventory();
    if (k === "escape") menu();
    if (k === "h" || k === "?") controls();
  });
  document.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  function clearInput() {
    keys.clear();
    heldAttack = false;
    vstick = { x: 0, y: 0 };
    $("#stick i").style.transform = "";
  }
  window.addEventListener("blur", () => {
    clearInput();
    save();
  });
  document.addEventListener("visibilitychange", () => {
    clearInput();
    if (document.hidden) {
      save();
      if (!pan && enemies.length) menu();
    }
    last = 0;
  });
  window.addEventListener("pagehide", save);
  world.addEventListener("pointerdown", (e) => {
    if (pan) return;
    e.preventDefault();
    padMode = false;
    world.focus({ preventScroll: true });
    const b = world.getBoundingClientRect(),
      x = (e.clientX - b.left - ox) / sx,
      y = (e.clientY - b.top - oy) / sy;
    const enemy = enemies.find(
      (a) =>
        Math.abs(a.x - x) < (a.kind === "warden" ? 56 : 34) &&
        y < a.y + 12 &&
        y > a.y - (a.kind === "warden" ? 120 : 65),
    );
    if (enemy) {
      selectedEnemy = enemy;
      walkAction = "";
      if (dist(g, enemy) < 133) act(0);
      return;
    }
    selectedEnemy = null;
    const n = areas[g.area].spots.find(
      (s) => Math.abs(s[3] - x) < 37 && y < s[4] + 9 && y > s[4] - 65,
    );
    if (n) {
      walkTo(n[0]);
      return;
    }
    moveTarget = ground(x, y);
    walkAction = "";
    fx.push({
      type: "ring",
      x: moveTarget.x,
      y: moveTarget.y,
      color: "#f9e7bd",
      r: 19,
      max: 0.3,
      life: 0.3,
    });
  });
  world.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    act(0);
  });
  const stick = $("#stick");
  let stickId = null;
  function dragStick(e) {
    if (stickId !== e.pointerId) return;
    const r = stick.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (r.width * 0.4),
      y = (e.clientY - r.top - r.height / 2) / (r.height * 0.4),
      m = Math.max(1, Math.hypot(x, y));
    vstick = { x: x / m, y: y / m };
    stick.querySelector("i").style.transform =
      "translate(" + vstick.x * 18 + "px," + vstick.y * 18 + "px)";
  }
  stick.onpointerdown = (e) => {
    stickId = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    dragStick(e);
  };
  stick.onpointermove = dragStick;
  stick.onpointerup = stick.onpointercancel = () => {
    stickId = null;
    vstick = { x: 0, y: 0 };
    stick.querySelector("i").style.transform = "";
  };
  function readPad() {
    const pads = Array.from(navigator.getGamepads?.() || []).filter(Boolean),
      p = pads[0];
    if (!p) return null;
    const buttons = p.buttons.map((b) => b.pressed),
      pressed = (i) => buttons[i] && !previousPad[i],
      x = Math.abs(p.axes[0] || 0) > 0.17 ? p.axes[0] : 0,
      y = Math.abs(p.axes[1] || 0) > 0.17 ? p.axes[1] : 0;
    if (buttons.some(Boolean) || x || y) {
      padMode = true;
      if (!audioCtx) audioReady();
    }
    if (pressed(9)) {
      if (pan) closePanel();
      else menu();
    } else if (pan) {
      let d =
        buttons[13] || buttons[15] || y > 0.55 || x > 0.55
          ? 1
          : buttons[12] || buttons[14] || y < -0.55 || x < -0.55
            ? -1
            : 0;
      if (d && padNav <= 0) {
        focusStep(d);
        padNav = 0.19;
      }
      if (!d) padNav = 0;
      if (pressed(0)) document.activeElement?.click();
      if (pressed(1) || pressed(8)) closePanel();
    } else {
      if (pressed(0)) interact();
      if (pressed(8)) mapPanel();
      if (!coOp || pads[1]) {
        if (pressed(1)) act(1);
        if (pressed(3)) act(2);
        if (pressed(4)) act(3);
        if (pressed(5)) act(4);
      } else if (pressed(3)) act(4);
    }
    previousPad = buttons;
    padNav = Math.max(0, padNav - dt);
    const px = x || Number(buttons[15]) - Number(buttons[14]),
      py = y || Number(buttons[13]) - Number(buttons[12]);
    if (coOp && pads[1]) {
      const q = pads[1],
        axis = (i) => (Math.abs(q.axes[i] || 0) > 0.17 ? q.axes[i] : 0);
      return {
        x: px,
        y: py,
        attack: buttons[2],
        pet: { x: axis(0), y: axis(1), attack: !!q.buttons[2]?.pressed },
      };
    }
    return coOp
      ? { x: 0, y: 0, attack: false, pet: { x: px, y: py, attack: buttons[2] } }
      : { x: px, y: py, attack: buttons[2] };
  }
  window.addEventListener("gamepadconnected", () => {
    say("Controller ready · A to interact");
    if (menuView === "controls") controls();
  });
  window.addEventListener("gamepaddisconnected", () => {
    coOp = false;
    previousPad = [];
    padMode = false;
    say("Keyboard and touch controls active");
    if (menuView === "controls") controls();
  });
  let coilClock = 0,
    gardenKey = "",
    stormClock = 4,
    stormMark = null;
  const skies = ["Static bloom", "Iron tide", "Crosswind"];
  function storm(dt) {
    if (
      g.area !== "reach" ||
      g.story < 6 ||
      !enemies.length ||
      g.weather !== "Static bloom"
    ) {
      stormMark = null;
      return;
    }
    stormClock -= dt;
    if (stormMark) {
      stormMark.life -= dt;
      if (stormMark.life <= 0) {
        const { x, y } = stormMark;
        ring(x, y, "#a5e8fa", 90);
        bits(x, y, "#b6fff0", 15);
        if (dist(g, stormMark) < 89) hurt(18);
        stormMark = null;
        stormClock = 4.5;
      }
    } else if (stormClock <= 0) {
      stormMark = { x: g.x, y: g.y, life: 1.3 };
    }
  }

  function frame(t) {
    dt = last ? Math.min(0.042, (t - last) / 1000) : 0;
    last = t;
    clock += dt;
    const p = readPad();
    if (!pan && !document.hidden) {
      update(p);
      if (!pan) storm(dt);
      if (g.coil && g.area === "reach" && !pan) {
        coilClock -= dt;
        if (coilClock <= 0) {
          const e = closest({ x: 1015, y: 372 });
          if (e && dist(e, { x: 1015, y: 372 }) < 335) {
            hit(e, 14, 0.15);
            fx.push({
              type: "bolt",
              x: 1095,
              y: 235,
              ex: e.x,
              ey: e.y - 25,
              life: 0.28,
              max: 0.28,
            });
            coilClock = 3;
          }
        }
      }
    }
    if (
      menuView === "garden" &&
      g.seed &&
      Date.now() - g.seed >= growTime() &&
      gardenKey !== String(g.seed)
    ) {
      gardenKey = String(g.seed);
      garden();
    }
    draw();
    uiClock += dt;
    if (uiClock > 0.095) {
      uiClock = 0;
      hud();
    }
    if (alertTimer > 0) {
      alertTimer -= dt;
      if (alertTimer <= 0) $("#alert").classList.remove("show");
    }
    requestAnimationFrame(frame);
  }
  window.brasswake = Object.freeze({
    state: () => ({
      area: g.area,
      position: [Math.round(g.x), Math.round(g.y)],
      health: Math.ceil(g.hp),
      aether: Math.floor(g.energy),
      level: g.lv,
      story: g.story,
      objective: questTexts[g.story],
      phase: g.phase,
      gold: g.gold,
      shards: g.shards,
      boon: g.boon,
      pet: g.pet,
      cycle: g.cycle,
      menu: pan || null,
      foes: enemies.map((e) => ({
        kind: e.kind,
        hp: e.hp,
        x: Math.round(e.x),
        y: Math.round(e.y),
        winding: e.wind > 0,
        tell: e.wind > 0 ? e.attack : null,
        exposed: e.exposed > 0,
      })),
      spots: areas[g.area].spots.map((s) => ({
        id: s[0],
        name: s[1],
        x: s[3],
        y: s[4],
      })),
      cooldowns: cool.map((x) => +x.toFixed(2)),
      moving: !!moveTarget || moving,
    }),
    walkTo: (x, y) => {
      if (!pan && Number.isFinite(x) && Number.isFinite(y)) {
        moveTarget = ground(x, y);
        walkAction = "";
      }
    },
    visit: (id) => {
      if (!pan && areas[g.area].spots.some((s) => s[0] === id)) walkTo(id);
    },
    use: (n) => {
      if (Number.isInteger(n) && n >= 1 && n <= 5) act(n - 1);
    },
  });
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvent = e;
  });
  if ("serviceWorker" in navigator && location.protocol !== "file:")
    navigator.serviceWorker
      .register("./sw.js", { scope: "./" })
      .catch(() => {});
  new ResizeObserver(resize).observe(scene);
  resize();
  hud();
  requestAnimationFrame(frame);
})();
