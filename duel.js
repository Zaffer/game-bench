// Manual offer/answer exchange keeps the private table independent of a signaling service.
import makePeer from "./assets/vendor/trystero-peer.js";

export function openTable({ dialog, choice, cards, row, chime }) {
  let peer,
    active = true,
    host = false,
    round = 0,
    wins = 0,
    losses = 0;
  let myDeck = [],
    theirDeck = [],
    myPick = null,
    theirPick = null,
    log = "";
  let myCommit = "",
    theirCommit = "",
    nonce = "",
    revealed = false,
    timeout;
  const prefix = "brasswake:";
  const escape = (s) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const option = (title, desc, action, image = "", primary = false) =>
    choice(title, desc, "duel-" + action, image, primary);
  const field = (id, label, value = "") =>
    '<label class="code-label" for="' +
    id +
    '">' +
    label +
    '</label><textarea id="' +
    id +
    '" rows="2" spellcheck="false" autocapitalize="off" ' +
    (value ? "readonly" : 'maxlength="20000"') +
    ">" +
    escape(value) +
    "</textarea>";
  const send = (data) => {
    if (peer?.channel?.readyState === "open")
      peer.sendData(JSON.stringify(data));
  };
  function stop() {
    active = false;
    clearTimeout(timeout);
    if (peer) {
      peer.setHandlers({
        close: () => {},
        error: () => {},
        data: () => {},
        connect: () => {},
      });
      peer.destroy();
      peer = null;
    }
  }
  function screen(title, content) {
    if (active) dialog("Windward · Private table", title, content, "duel");
  }
  function status(text) {
    const n = document.querySelector("#duelStatus");
    if (n) n.textContent = text;
  }
  function fail(message) {
    if (!active) return;
    clearTimeout(timeout);
    if (peer) {
      peer.setHandlers({ close: () => {}, error: () => {}, data: () => {} });
      peer.destroy();
      peer = null;
    }
    screen(
      "Table closed",
      "<p>" +
        message +
        "</p>" +
        option(
          "Open another table",
          "Try a fresh invitation.",
          "lobby",
          "book",
          true,
        ),
    );
  }
  function lobby() {
    screen(
      "Challenge a friend",
      '<p>Play a private three-round Windward duel in two browsers. Both players choose in secret. A favored suit gains 3 power.</p><p class="hint">Exchange an invitation and reply with your friend to connect directly. Restrictive networks may block the connection.</p>' +
        option(
          "Host a table",
          "Create an invitation for a friend.",
          "host",
          "book",
          true,
        ) +
        option(
          "Join a table",
          "Paste the host’s invitation.",
          "join",
          "compass",
        ),
    );
  }
  function codeFor(desc) {
    return prefix + btoa(JSON.stringify({ type: desc.type, sdp: desc.sdp }));
  }
  function decode(code, type) {
    code = code.trim();
    if (!code.startsWith(prefix) || code.length > 20000) throw Error();
    const s = JSON.parse(atob(code.slice(prefix.length)));
    if (
      s.type !== type ||
      typeof s.sdp !== "string" ||
      !s.sdp.startsWith("v=0")
    )
      throw Error();
    return { type: s.type, sdp: s.sdp };
  }
  function make(hosting) {
    host = hosting;
    peer = makePeer(hosting, {});
    peer.setHandlers({
      connect: connected,
      data: receive,
      close: () => round < 3 && fail("The other skyfarer has left the table."),
      error: () =>
        fail(
          "The direct connection could not be established. Try a fresh invitation or a different network.",
        ),
    });
    return peer;
  }
  function armTimeout() {
    clearTimeout(timeout);
    timeout = setTimeout(
      () =>
        fail(
          "The connection timed out. Both players can try the same local network or exchange a fresh invitation.",
        ),
      45000,
    );
  }
  async function connected() {
    if (!active) return;
    clearTimeout(timeout);
    if (host) {
      const order = Array.from({ length: 8 }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
        [order[i], order[j]] = [order[j], order[i]];
      }
      myDeck = order.slice(0, 3);
      theirDeck = [...myDeck];
      send({ t: "deal", hand: myDeck });
      hand();
    } else screen("Connected", "<p>Waiting for the host to deal.</p>");
  }
  function hand() {
    const locked = myPick !== null;
    screen(
      "Duel · Round " + (round + 1),
      row("Rounds won", wins + " — " + losses) +
        (log
          ? "<p>" + log + "</p>"
          : "<p>You both hold the same three cards. Read your opponent and save a counter for the final round.</p>") +
        '<p class="hint">Gale › Ember › Root › Gale. Winning suit adds 3 power. Each card plays once.</p>' +
        (locked
          ? "<p>Your card is sealed. Waiting for your opponent.</p>"
          : '<div class="cardhand">' +
            myDeck
              .map((id) => {
                const c = cards[id];
                return option(
                  c[0],
                  c[1] + " · " + c[2] + " power",
                  "pick-" + id,
                  c[3],
                );
              })
              .join("") +
            "</div>"),
    );
  }
  const digest = async (r, id, salt) =>
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode([r, id, salt].join("|")),
        ),
      ),
      (b) => b.toString(16).padStart(2, "0"),
    ).join("");
  function reveal() {
    if (myCommit && theirCommit && !revealed) {
      revealed = true;
      send({ t: "open", r: round, id: myPick, nonce });
    }
  }
  async function receive(raw) {
    if (!active || typeof raw !== "string" || raw.length > 1024) return;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== "object") return;
    if (
      m.t === "deal" &&
      !host &&
      !myDeck.length &&
      round === 0 &&
      Array.isArray(m.hand) &&
      m.hand.length === 3 &&
      new Set(m.hand).size === 3 &&
      m.hand.every((n) => Number.isInteger(n) && n >= 0 && n < 8)
    ) {
      myDeck = [...m.hand];
      theirDeck = [...m.hand];
      hand();
      return;
    }
    if (m.r !== round || round > 2) return;
    if (m.t === "lock" && !theirCommit && /^[0-9a-f]{64}$/.test(m.hash)) {
      theirCommit = m.hash;
      reveal();
    }
    if (
      m.t === "open" &&
      theirCommit &&
      myPick !== null &&
      theirPick === null &&
      theirDeck.includes(m.id) &&
      typeof m.nonce === "string" &&
      m.nonce.length <= 64
    ) {
      theirPick = m.id;
      const valid = await digest(round, m.id, m.nonce);
      if (!active) return;
      if (valid !== theirCommit) {
        fail("The peer’s revealed card did not match its sealed choice.");
        return;
      }
      const a = cards[myPick],
        b = cards[theirPick],
        beats = { Gale: "Ember", Ember: "Root", Root: "Gale" };
      const ap = a[2] + 3 * (beats[a[1]] === b[1]),
        bp = b[2] + 3 * (beats[b[1]] === a[1]);
      if (ap > bp) wins++;
      if (ap < bp) losses++;
      log =
        a[0] +
        " faced " +
        b[0] +
        ". " +
        ap +
        " — " +
        bp +
        ". " +
        (ap === bp
          ? "A draw."
          : ap > bp
            ? "You won the round."
            : "Your friend won the round.");
      myDeck = myDeck.filter((n) => n !== myPick);
      theirDeck = theirDeck.filter((n) => n !== theirPick);
      round++;
      myPick = theirPick = null;
      myCommit = theirCommit = "";
      revealed = false;
      if (round === 3) {
        chime();
        screen(
          wins > losses
            ? "Duel victory"
            : wins < losses
              ? "A worthy opponent"
              : "Honors even",
          "<p>" +
            log +
            "</p>" +
            row("Final score", wins + " — " + losses) +
            choice(
              "Leave the table",
              "Return to your adventure.",
              "close",
              "compass",
              true,
            ),
        );
      } else hand();
    }
  }
  async function action(a) {
    try {
      if (a === "lobby") {
        lobby();
        return;
      }
      if (a === "host") {
        if (peer) return;
        screen("Preparing invitation", "<p>Opening a private connection…</p>");
        const p = make(true),
          offer = await p.offerPromise;
        if (!active || peer !== p) return;
        screen(
          "Share invitation",
          field(
            "codeOut",
            "Send this invitation to your friend",
            codeFor(offer),
          ) +
            option("Copy invitation", "", "copy") +
            field("codeIn", "Paste their reply here") +
            '<p id="duelStatus" class="hint" role="status"></p>' +
            option(
              "Connect",
              "Open the private table.",
              "answer",
              "book",
              true,
            ),
        );
        return;
      }
      if (a === "join") {
        screen(
          "Join a table",
          field("codeIn", "Paste your friend’s invitation") +
            '<p id="duelStatus" class="hint" role="status"></p>' +
            option(
              "Create reply",
              "Send your reply back to the host.",
              "offer",
              "book",
              true,
            ),
        );
        return;
      }
      if (a === "copy") {
        const out = document.querySelector("#codeOut");
        out.select();
        try {
          await navigator.clipboard.writeText(out.value);
          status("Copied.");
        } catch {
          status("Code selected. Copy it to share.");
        }
        return;
      }
      if (a === "offer") {
        const offer = decode(document.querySelector("#codeIn").value, "offer");
        screen(
          "Preparing reply",
          "<p>Preparing your end of the connection…</p>",
        );
        const p = make(false),
          answer = await p.signal(offer);
        if (!answer || !active || p !== peer) return;
        screen(
          "Send your reply",
          field(
            "codeOut",
            "Send this reply back to the host",
            codeFor(answer),
          ) +
            option("Copy reply", "", "copy") +
            '<p id="duelStatus" class="hint" role="status">Waiting for the host to connect.</p>',
        );
        armTimeout();
        return;
      }
      if (a === "answer") {
        const answer = decode(
          document.querySelector("#codeIn").value,
          "answer",
        );
        status("Connecting…");
        armTimeout();
        await peer.signal(answer);
        return;
      }
      if (a.startsWith("pick-") && round < 3 && myPick === null) {
        const id = Number(a.slice(5));
        if (!myDeck.includes(id)) return;
        myPick = id;
        nonce = crypto.randomUUID();
        myCommit = await digest(round, id, nonce);
        if (!active) return;
        send({ t: "lock", r: round, hash: myCommit });
        reveal();
        hand();
      }
    } catch {
      status(
        "That code could not be read. Paste the full invitation or reply and try again.",
      );
    }
  }
  lobby();
  return { action, stop };
}
