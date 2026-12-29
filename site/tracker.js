// Runs inside each game: tools/build.js adds it to the game's index.html, ahead of the game's own
// scripts, with the game's folder name, the data service's address and the key of the site's
// Turnstile widget (data-game, data-api, data-check). The games know nothing about it.
//
// - Counts the time the game is actively played and sends it to the data service (worker/).
// - Runs the check that a person is there, for a visitor who has not passed it yet.
// - Records which local storage entries the game writes, so the rank page knows what its save is.
// - For people with a cloud save code, sends the save to the cloud when it changes.
//
// Local storage entries of ours all start with "gb:". gb:id is this browser's random id,
// gb:play:<game> { seconds, unsent, batch } the play time (unsent: seconds the data service hasn't
// confirmed; batch: the name they are sent under, so sending them twice doesn't count them twice),
// gb:code the cloud save code if there is one, gb:checked the id that passed the check. See save.js
// for the rest.
(() => {
  const script = document.currentScript;
  const { game, api, check } = script.dataset;
  let ls;
  try { ls = window.localStorage; ls.getItem('gb:id'); } catch (e) { return; } // storage is blocked

  const set = Storage.prototype.setItem;
  const put = (key, value) => { try { set.call(ls, key, value); } catch (e) { /* storage is full */ } };
  const get = (key, fallback) => { try { return JSON.parse(ls.getItem(key)) ?? fallback; } catch (e) { return fallback; } };

  // ---------------------------------------------------------------- the game's entries

  const keys = new Set(get(`gb:keys:${game}`, []));
  Storage.prototype.setItem = function setItem(key, value) {
    set.call(this, key, value);
    const name = String(key);
    if (this !== ls || name.startsWith('gb:') || keys.has(name)) return;
    keys.add(name);
    put(`gb:keys:${game}`, JSON.stringify([...keys]));
  };

  // A browser driven by a program (a test, an agent playing the game) isn't a player.
  if (navigator.webdriver) return;

  // ---------------------------------------------------------------- play time

  const IDLE = 60_000; // no input for this long: not playing
  const state = Object.assign({ seconds: 0, unsent: 0 }, get(`gb:play:${game}`, {}));
  const keep = () => put(`gb:play:${game}`, JSON.stringify(state));
  const person = () => {
    let id = ls.getItem('gb:id');
    if (!id) put('gb:id', id = crypto.randomUUID());
    return id;
  };

  let input = null; // keyboard (and mouse), touch or gamepad: what was used last
  let lastInput = 0;
  const used = (kind) => { lastInput = Date.now(); if (kind) input = kind; };
  const quiet = { capture: true, passive: true };
  addEventListener('keydown', () => used('keyboard'), quiet);
  addEventListener('pointerdown', (e) => used(e.pointerType === 'touch' ? 'touch' : 'keyboard'), quiet);
  addEventListener('pointermove', (e) => used(e.pointerType === 'touch' ? 'touch' : null), quiet);
  addEventListener('touchstart', () => used('touch'), quiet);
  addEventListener('wheel', () => used(null), quiet);
  // Gamepads have no events for buttons and sticks: look at them on each tick.
  const padUsed = () => [...(navigator.getGamepads ? navigator.getGamepads() : [])]
    .some((p) => p && (p.buttons.some((b) => b.pressed) || p.axes.some((a) => Math.abs(a) > 0.3)));

  // The request made as the page is left often gets no answer, or isn't sent at all, so unsent
  // seconds stay in local storage and go again later: from here, or from the rank page (app.js).
  let sending = false;
  let retryAt = 0;
  function send() {
    const add = Math.floor(state.unsent);
    if (!api || sending || add < 1) return;
    sending = true;
    state.batch = state.batch || Math.random().toString(36).slice(2, 12);
    fetch(`${api}/play`, { method: 'POST', body: JSON.stringify({ id: person(), game, add, input, batch: state.batch }), keepalive: true })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((d) => {
        state.unsent -= add;
        state.batch = null;
        state.seconds = d.seconds + state.unsent; // the service's count is the one votes are checked against
        retryAt = 0;
      })
      .catch(() => { retryAt = Date.now() + 60_000; })
      .finally(() => { sending = false; keep(); });
    keep(); // with the batch's name, in case the page goes before the answer comes
  }

  // ---------------------------------------------------------------- the check

  // The data service counts only the play time of the ids that passed the check that a person is
  // there (Cloudflare Turnstile). The rank page runs it on a first visit (app.js), but a visitor who
  // comes straight to the game, from a link or in a post on X, has not seen that page: so the game's
  // page runs it too, once for an id, as it opens. Most people see nothing. The box shows only when
  // Turnstile has something to ask, and then it is over the top of the game until it is answered.
  // If the check doesn't pass, or its script can't be loaded, the next visit tries again: the play
  // time is kept by the data service all the same, and is counted once the id has passed.
  function human() {
    if (!api || !check || ls.getItem('gb:checked') === person()) return;
    const from = document.createElement('script');
    from.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    from.onload = () => {
      const t = window.turnstile;
      const slot = document.createElement('div');
      // With nothing to ask it has no height, so it takes no clicks from the game.
      slot.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:2147483647;max-width:100%';
      document.body.append(slot);
      let widget;
      const end = () => setTimeout(() => { t.remove(widget); slot.remove(); }); // not from inside the widget's own call
      widget = t.render(slot, {
        sitekey: check,
        action: 'visit',
        appearance: 'interaction-only',
        'response-field': false,
        callback: (token) => {
          end();
          const id = person();
          fetch(`${api}/check`, { method: 'POST', body: JSON.stringify({ id, check: token }) })
            .then((res) => { if (res.ok) put('gb:checked', id); })
            .catch(() => {});
        },
        'error-callback': () => { end(); return true; },
        'timeout-callback': end,
        'unsupported-callback': end,
      });
    };
    document.head.append(from);
  }
  if (document.body) human();
  else addEventListener('DOMContentLoaded', human, { once: true });

  let lastTick = Date.now();
  let ticks = 0;
  setInterval(() => {
    const now = Date.now();
    const passed = Math.min(2, (now - lastTick) / 1000); // a tab in the background ticks slowly
    lastTick = now;
    if (padUsed()) used('gamepad');
    if (document.visibilityState !== 'visible' || now - lastInput > IDLE) return;
    state.seconds += passed;
    if (api) state.unsent += passed;
    ticks += 1;
    if (ticks % 5 === 0) keep();
    if (state.unsent >= 60 && now >= retryAt) send();
    if (ticks % 30 === 0) cloud(false);
  }, 1000);

  // ---------------------------------------------------------------- cloud save

  // save.js is loaded as soon as there is a code, so a closing page doesn't have to wait for it.
  let saves = null;
  const hasCode = () => api && ls.getItem('gb:code');
  const load = () => { saves = saves || import(new URL('save.js', script.src)); return saves; };
  function cloud(closing) {
    if (!hasCode()) return;
    load().then((s) => s.upload(api, person(), game, closing)).catch(() => {});
  }
  if (hasCode()) load();

  // ---------------------------------------------------------------- leaving

  let left = 0;
  function leave() {
    if (Date.now() - left < 1000) return; // hiding and unloading both come here
    left = Date.now();
    keep();
    send();
    cloud(true);
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') leave(); });
  addEventListener('pagehide', leave);
})();
