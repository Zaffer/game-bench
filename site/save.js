// A game's save: the local storage entries that game wrote (the tracker records their names), and
// the copy of them kept by the data service for people who made a cloud save code.
// Used by the tracker inside the games and by the rank page.
//
// Local storage entries of ours: gb:keys:<game> the names of the game's entries, gb:saved:<game>
// { hash, at } the save as it was when it last matched the cloud, gb:backup:<game> the save that a
// cloud save replaced.
const ls = localStorage;
const json = (key, fallback) => { try { return JSON.parse(ls.getItem(key)) ?? fallback; } catch (e) { return fallback; } };

const keysOf = (game) => json(`gb:keys:${game}`, []);

// The game's save as text ({ name: value } as JSON, names in order), or null if it has none.
export function read(game) {
  const out = {};
  for (const k of keysOf(game).sort()) {
    const v = ls.getItem(k);
    if (v !== null) out[k] = v;
  }
  return Object.keys(out).length ? JSON.stringify(out) : null;
}

// A short fingerprint of a save, to tell whether it changed.
export function digest(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return `${(h >>> 0).toString(36)}.${text.length}`;
}

export const synced = (game) => json(`gb:saved:${game}`, null);
export const mark = (game, text, at) => ls.setItem(`gb:saved:${game}`, JSON.stringify({ hash: digest(text), at }));

// How a save travels: "z:" and the text deflated, as base64, or "j:" and the text as it is (from a
// page that is closing and can't wait for the compression).
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

async function pack(text) {
  const bytes = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `z:${btoa(bin)}`;
}

export async function unpack(data) {
  if (data.startsWith('j:')) return data.slice(2);
  const bytes = Uint8Array.from(atob(data.slice(2)), (c) => c.charCodeAt(0));
  return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('deflate-raw')));
}

// Sends the game's save to the cloud if it changed since it last matched. closing: the page is being
// left, so send it at once in a request the browser finishes by itself (those carry 64 kB at most).
export async function upload(api, id, game, closing) {
  const text = read(game);
  const was = synced(game);
  if (!text || (was && was.hash === digest(text))) return;
  const at = Date.now();
  const data = closing ? `j:${text}` : await pack(text);
  const res = await fetch(`${api}/save`, { method: 'POST', body: JSON.stringify({ id, game, data, at }), keepalive: closing && data.length < 60000 });
  if (res.ok) mark(game, text, at);
}

// Puts a save from the cloud in place of the game's own, which is kept as a backup.
// Only call this while the game isn't open: a running game would write its own state over it.
export function restore(game, text, at) {
  const data = JSON.parse(text);
  const names = Object.keys(data).filter((k) => !k.startsWith('gb:') && typeof data[k] === 'string');
  const old = read(game);
  if (old) ls.setItem(`gb:backup:${game}`, old);
  for (const k of keysOf(game)) if (!names.includes(k)) ls.removeItem(k);
  for (const k of names) ls.setItem(k, data[k]);
  ls.setItem(`gb:keys:${game}`, JSON.stringify(names));
  mark(game, read(game), at);
}
