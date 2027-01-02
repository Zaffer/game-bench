// bun tools/vendor.ts : bundles Trystero into one file the browser can import, so the game still needs no build step.
// Run after changing its version in package.json and `bun install`.
import { readFileSync as read, mkdirSync, writeFileSync as write } from 'node:fs';
const at = new URL('../node_modules/', import.meta.url).pathname, to = new URL('../vendor/trystero/', import.meta.url).pathname, v = JSON.parse(read(at + 'trystero/package.json', 'utf8')).version, entry = at + '.trystero-entry.js';
write(entry, "export { joinRoom, defaultRelayUrls, getRelaySockets } from 'trystero';\n"); const r = await Bun.build({ entrypoints: [entry], target: 'browser', format: 'esm', minify: true }); if (!r.success) throw new AggregateError(r.logs);
mkdirSync(to, { recursive: true }); write(to + 'trystero.js', `// Trystero ${v}, Nostr strategy, with @noble/secp256k1. MIT, see LICENSE. Made with: bun run vendor:trystero\n` + (await r.outputs[0].text()));
write(to + 'LICENSE', `Trystero ${v} (https://github.com/dmotz/trystero)\n\n${read(at + 'trystero/LICENSE', 'utf8')}\n--------\n@noble/secp256k1 (https://github.com/paulmillr/noble-secp256k1)\n\n${read(at + '@noble/secp256k1/LICENSE', 'utf8')}`); console.log('trystero', v);
