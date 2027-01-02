// How rooms are found. Signalling goes over public Nostr relays: they see a hashed room name and encrypted handshakes, never the game.
export const APP_ID = 'danger-close/coop';
// A list of wss:// relay addresses to use in place of Trystero's own. null keeps Trystero's.
export const RELAYS = null;
// About one pair in ten sits behind networks that will not let two browsers reach each other. A TURN server carries those:
// [{ urls: 'turn:turn.example.com:3478', username: '...', credential: '...' }]
export const TURN = [];
