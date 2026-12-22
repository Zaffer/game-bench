import type { Game } from "./game";
import type { Story } from "./story";
import { dist } from "../core/math";
import { Actor, Ev } from "./types";
import { PIT, PLACE_SAY, SOLO, SUMMER } from "./text";

/** "m" Maren, "o" Odd, "i" Ines, "c" Cob. A line each, in turn, and only ever once in a winter. */
type Say = [string, string];
type Bit = Say[] | { if: (s: Story) => boolean; l: Say[] };
/** Nobody says this in June. */
const WINTERY = /snow|cold|frost|ice\b|freez|frozen|warm\?|any after|an after|in this\.|wolf\.|salted|spring|weather/i;
const F = (s: Story, k: string) => (s.g.flags[k] ?? 0) > 0;
/** Told in order, because people who walk together a long way end up telling each other things. */
const TALKS: Record<string, Bit[]> = {
  mo: [
    [["m", "Is that bread? In a fight?"], ["o", "It's always bread, in a fight."]],
    [["m", "You hum when you swing that."], ["o", "Keeps the count. One, two, dinner."]],
    [["o", "Do you want the end or the middle?"], ["m", "Of what?"], ["o", "Doesn't matter of what. Everybody's one or the other."], ["m", "…The end."], ["o", "Knew it."]],
    [["m", "Your lid's dented."], ["o", "That was a wolf."], ["m", "It's got a name scratched on it."], ["o", "It was a very memorable wolf."]],
    [["o", "Nine, you said. On your crew."], ["m", "I didn't say. I count out loud. It's different."]],
    { if: (s) => F(s, "tam_home"), l: [["o", "He used to give me the windfalls, Tam. In a hat."], ["m", "Well. Now he's got somebody to give a hat back to."]] },
    [["m", "You ever burn a loaf?"], ["o", "Once. We had a funeral."], ["m", "For the loaf?"], ["o", "It had a good turnout."]],
    [["m", "What's the first thing you'll do, when it's warm?"], ["o", "Open a window. Then shut it again. Because I can."]],
    [["o", "You could come and do the ovens, after. If there's an after. There's a stool."], ["m", "…What sort of stool?"], ["o", "Low. By the warm side."], ["m", "I'll think about it. I've thought about it. Yes."]],
    [["m", "They were called Hask, Pim, Little Orrin, Joan, the other Joan, Dace, Wick, Tolly and Bram."], ["o", "Why are you telling me?"], ["m", "You asked, days ago. I was getting them in order."]],
    { if: (s) => F(s, "ended"), l: [["o", "I've put nine loaves out. On the wall by the pit. I didn't know what else to do with nine."], ["m", "That's what you do with nine, love. That's exactly it."]] },
  ],
  mi: [
    [["m", "You owe me eleven scrip."], ["i", "I owe everyone eleven scrip. It's how I remember people."]],
    [["m", "Don't run ahead."], ["i", "Then don't walk behind."]],
    [["m", "You ever stop moving?"], ["i", "I tried it. My feet asked what was wrong."]],
    [["m", "What's in the satchel?"], ["i", "Letters. None of them for me. It's restful."]],
    [["i", "How do you stand it? The same shovel, the same hole, twenty years?"], ["m", "How do you stand a different bed every night?"], ["i", "…Quickly."]],
    [["i", "I had one for you, once. A letter. The house was empty, so I took it on to the pit, and the pit was shut."], ["m", "What did it say?"], ["i", "I don't read them."], ["m", "Ines."], ["i", "It said your supper was in the oven."]],
    [["m", "You could have gone south. When it shut. You'd have made it."], ["i", "I'd got as far as the pass. Then I thought, who's going to tell them it's shut?"]],
    [["i", "If I stopped, what would I even be?"], ["m", "Sat down."]],
    { if: (s) => F(s, "dagny_done"), l: [["m", "I worked under Clinker. Two winters. Best foreman I ever had."], ["i", "She just hit you with a hammer."], ["m", "She was always very hands on."]] },
    { if: (s) => F(s, "ended"), l: [["i", "I've got nobody to run from. I walked here. WALKED."], ["m", "How was it?"], ["i", "There were flowers. I never knew. I'd always been going past."]] },
  ],
  mc: [
    [["m", "You still pray, Brother?"], ["c", "Only when you're cooking."]],
    [["m", "What did you do, exactly? To be put out."], ["c", "I said God would not mind a second bowl."]],
    [["c", "You talk to the shovel."], ["m", "It's had more sense than most."], ["c", "I was not criticising. I talked to a bell."]],
    [["c", "Nine you had, on your crew."], ["m", "I had."], ["c", "Tell me their names. I have the evening."]],
    [["m", "You're quiet."], ["c", "I'm listening to my knees. They have a great deal to say about the weather."]],
    [["m", "Do you think there's anybody up there minding all this?"], ["c", "I think there's somebody down here minding it. I think she's got a shovel."]],
    [["c", "I said the nine last night. In the order you gave me. I may have got a Joan out of place."], ["m", "They'd neither of them mind. They were always being mixed up."]],
    [["m", "What's the doctrine, then? If it's not soup."], ["c", "That you notice who hasn't had any."]],
    { if: (s) => F(s, "abbot_done"), l: [["c", "He taught me to read, you know. The Abbot. Before all the… legs."], ["m", "Is he at peace?"], ["c", "He's a heron. I think he always wanted to be, a little."]] },
    { if: (s) => F(s, "ended"), l: [["c", "I have been asked to say something at the thaw. I had a sermon. It was mostly about soup."], ["m", "And?"], ["c", "And then I looked at them, and I said: there's soup."]] },
  ],
  oi: [
    [["o", "You're very quick."], ["i", "You're very easy to stand behind."]],
    [["i", "Do you ever stop eating?"], ["o", "Once. Didn't care for it."]],
    [["o", "Want half a bun?"], ["i", "Which half?"], ["o", "That's what everybody says and nobody's ever been unhappy."]],
    [["i", "I'd have thought you'd be taller."], ["o", "I'd have thought you'd be shorter. We're both disappointed."]],
    [["i", "I'll race you."], ["o", "I'll lose you."], ["i", "That's not how you say it."], ["o", "It's how it goes, though."]],
    [["o", "You delivered my gran's butter. Every week. You never once knocked."], ["i", "She'd have made me come in."], ["o", "She used to set you a place."], ["i", "…Every week?"]],
    [["i", "How do you know when it's done? Bread."], ["o", "You knock on the bottom and it sounds like nobody's home."], ["i", "I know that sound. That's every door on this road."]],
    [["o", "What would you do with money? If you had it."], ["i", "Owe less. What would you?"], ["o", "Butter."]],
    { if: (s) => s.lights >= 4, l: [["i", "There's smoke behind us. Four, five places. I've never had anything to look back at before."], ["o", "Don't cry. It'll freeze your face."], ["i", "I'm not. It's the smoke."], ["o", "It's four miles off."]] },
    { if: (s) => F(s, "ended"), l: [["o", "I've set you a place."], ["i", "I know. I knocked, didn't I?"]] },
  ],
  oc: [
    [["o", "Bless the bread?"], ["c", "It's done more good than I have. It should bless me."]],
    [["o", "Is there a saint of soup?"], ["c", "There was a vote. I lost it by one."]],
    [["o", "Were you ever scared of the dark?"], ["c", "I was scared of the bell-ringer. He was the dark."]],
    [["c", "You apologised to that wolf."], ["o", "It wasn't its idea."], ["c", "No. It rarely is."]],
    [["o", "What do you put in it? Your soup. Really."], ["c", "Water. Onion. A lie about there being bacon."]],
    [["c", "What does one do with a crust that has frozen solid?"], ["o", "Hit a wolf."], ["c", "And after?"], ["o", "Soup."], ["c", "You see, we were never so far apart."]],
    [["o", "I'm not brave, you know. I'm just wide."], ["c", "My son, every cathedral I ever saw was just wide."]],
    [["c", "I believe I am wearing your scarf."], ["o", "You looked cold."], ["c", "I was asleep."], ["o", "You looked cold asleep."]],
    { if: (s) => F(s, "know_egg"), l: [["o", "It's a baby. We've been keeping warm off somebody's baby."], ["c", "Yes."], ["o", "I toasted a muffin on it."], ["c", "I know, lad. So did I."]] },
    { if: (s) => F(s, "ended"), l: [["c", "The doctrine committee has written. They would like the recipe."], ["o", "What'll you tell them?"], ["c", "That there was never any bacon."]] },
  ],
  ic: [
    [["i", "What's in the pot, Brother?"], ["c", "Fire, mostly. Some regret. A potato."]],
    [["i", "You're a terrible monk."], ["c", "I was an excellent monk. I was a terrible employee."]],
    [["i", "Race you to that tree."], ["c", "I am already at that tree, in spirit."]],
    [["c", "You have a letter there with my name on."], ["i", "I have a lot of letters."], ["c", "It is on top."], ["i", "It's from the monastery. I was waiting for a good day."], ["c", "…Is it a good day?"], ["i", "Ask me at supper."]],
    [["i", "What happens to people who owe?"], ["c", "They are forgiven, or they are dead. I have always thought we could do more of the first."]],
    [["c", "You run as if something were behind you."], ["i", "There's always something behind you. That's what behind is for."]],
    [["i", "That letter. They want you back. There's a bit about soup."], ["c", "I thought you didn't read them."], ["i", "I don't. I read yours. You're slow."]],
    [["i", "Say one for me, tonight. If you're saying them."], ["c", "I have been saying one for you since the pass."], ["i", "What does it say?"], ["c", "'Slow down.'"]],
    { if: (s) => F(s, "relief_done"), l: [["i", "I delivered the cake. To the North Watch. It was eleven years old."], ["c", "And?"], ["i", "They said it was dry."]] },
    { if: (s) => F(s, "ended"), l: [["c", "Have you noticed you are walking beside me?"], ["i", "Don't make it strange."]] },
  ],
};
/** What the last few minutes did to them. */
const REACT: Record<string, Record<string, string[]>> = {
  up: { m: ["I wasn't down. I was looking for something.", "Ta. Don't tell anybody.", "You came back for me. That was stupid. Do it again if it comes up."], o: ["Is my hat on? Good. Then I'm all right.", "I had a dream about gravy. Thank you for getting me up. It was going to end badly.", "You're warm. You're really warm. Give us a minute."], i: ["I owe you eleven scrip.", "I tripped. On a wolf.", "Nobody's ever come back for me. I'm usually too far ahead."], c: ["I saw a light. It was you, with a shovel.", "I was only resting my eyes, and all of my other parts.", "Lazarus had a better view. Thank you, my friend."] },
  wipe: { m: ["Right. That's what not to do. Good to have it written down.", "Dog carried me again. I'm putting him on wages."], o: ["I'd like it known that the dog saved me and not the bread.", "I think I left a tooth up there. No. No, it's here."], i: ["We don't talk about that one.", "Shortcut. Straight back to the fire. I meant it."], c: ["The Lord giveth, and the Lord hitteth very hard with a stick.", "Let us call it a retreat. I used to run those."] },
  fish: { m: ["That's a day's rations, that is. Don't name it.", "Bigger than mine. I'll say it once."], o: ["Butter. Tell me somebody has butter.", "I know four things to do with that and three of them are pie."], i: ["I've had smaller landlords.", "How did you SIT there that long?"], c: ["And there were two of us, and one fish. I know how this one goes.", "A fine creature. I shall say something over it. Then I shall say 'pass the salt'."] },
  close: { m: ["That was nearer than I like. I don't like any of it, mind.", "Hands still work. Feet still work. Carry on."], o: ["I saw my whole life. There was a lot of kitchen in it.", "Did you see that? I didn't. I had my eyes shut."], i: ["Too close. Did anyone see? No? Then it wasn't.", "I could hear it breathing. I could hear ME breathing."], c: ["I have just agreed to several things with God.", "If anyone asks, my hair was already this colour."] },
  big: { m: ["Down. And that was somebody's dad, once, I expect.", "That's how you drop a boiler. Low, and from the side."], o: ["It's bigger lying down. Things are.", "Sorry! Sorry. It started it."], i: ["Next time YOU stand in front of it.", "I went between its legs. Nobody saw. I went BETWEEN its LEGS."], c: ["Go gently. Well. Go.", "I would say a few words, but I've bitten my tongue."] },
  catch: { m: ["Good hands. Where were you when I was hiring?"], o: ["Hot, hot, hot… got it. Ha! Warm pockets."], i: ["I've been throwing things at doors for years. You're the first to catch one."], c: ["Freely given, and very nearly in the eye."] },
  arm: { m: ["I'm still thinking about that table, you know."], o: ["My arm's stopped hurting. I just thought you'd like to know it was hurting."], i: ["You leaned. I've gone over it. You leaned."], c: ["I have forgiven you for the arm. I have forgiven you twice. It keeps coming back."] },
};
const ID: Record<string, string> = { maren: "m", odd: "o", ines: "i", cob: "c" };
/** Keeps them talking, and keeps them from saying it twice. */
/** What Hob says, once each, to a thing the size of a loaf that is slightly on fire. */
const PET_SAY: Record<string, string> = { marrow: "It has her eyes. …Good evening. I owe you an apology, when you're bigger.", bettany: "Is it hungry? It's sitting in the soup. I'll take that as a yes.", una: "Not in the forge. …It's in the forge. Leave it. It's doing a better job than the bellows.", pip: "DUMPLING. Come here. No, come HERE. Oh, you're all warm.", mags: "It bit me. I didn't cry. Write down that I didn't cry.", nessa: "Keep it off the pelts. …No, leave it. Look at it. It thinks it's a wolf.", tam: "Hear that? That's my mother's song. It's got the end wrong. So did she.", vesper: "I had begun a page about it. It has walked across the page. I have left the page as it is." };
export class Company {
  private t = 9; private petT = 3; private q: { a: number; s: string; t: number }[] = []; private due: { k: string; a: number; t: number }[] = [];
  constructor(private st: Story, private g: Game) {}
  private used(k: string) { return this.st.said1(k); }
  private live() { return this.g.livePlayers(); }
  /** Something happened that a person would mention, once their hands were free. */
  react(k: string, a: Actor | undefined, wait = 1.5) { if (!a?.pl || !REACT[k] || this.g.flags.egg_out && !this.g.flags.ended || this.due.length > 3 || this.due.some((q) => q.k === k)) return; const L = REACT[k]![ID[a.pl.hero] ?? ""]; if (L?.some((_, i) => !this.used(`r_${k}${a.pl!.hero[0]}${i}`))) this.due.push({ k, a: a.id, t: wait }); }
  heard(e: Ev) {
    const g = this.g, p = e.id ? g.get(e.id) : undefined, others = () => this.live().find((q) => q !== p && p && dist(q.x, q.z, p.x, p.z) < 14);
    switch (e.k) {
      case "hug": case "revive": { const d = g.players.find((q) => q.act !== "down" && dist(q.x, q.z, e.x, e.z) < 2 && (e.k === "hug" || q.id === e.id)); if (e.k === "hug" && g.players.length > 1) this.react("up", g.players.find((q) => q.act !== "down" && q.hp < q.max * 0.75 && dist(q.x, q.z, e.x, e.z) < 2) ?? d, 2.2); break; }
      case "wipe": this.react("wipe", g.players[Math.floor(g.rng.range(0, g.players.length - 0.01))], 4); break; case "caught": this.react("fish", others(), 3); break; case "coalcatch": this.react("catch", p, 1.2); break; case "wrestle": if (e.p === 1) this.react("arm", g.players.find((q) => q.id !== e.id), 45); break;
    }
  }
  /** A line of one conversation, or a thought, when nothing is trying to kill anybody. */
  step(dt: number) {
    const g = this.g, st = this.st; for (let i = this.q.length - 1; i >= 0; i--) { const s = this.q[i]!; if ((s.t -= dt) <= 0) { this.q.splice(i, 1); const a = g.get(s.a); if (a?.pl && a.act !== "down" && !st.dlg) g.bark(a, s.s, Math.min(5, 2.2 + s.s.length / 22)); } }
    if (st.dlg || st.siege || g.duel) return; const L = this.live(); if (!L.length) return; const calm = L.every((p) => p.pl!.combatT > 3);
    for (const p of L) { if (p.hp < p.max * 0.16) p.pl!.buffs.brink = 12; else if (p.pl!.buffs.brink! > 0 && calm) { p.pl!.buffs.brink = 0; this.react("close", p, 1); } }
    if (!calm || st.boss) return; for (const d of this.due) d.t -= dt; const d = this.due.find((q) => q.t <= 0); if (d && !this.q.length) { this.due.splice(this.due.indexOf(d), 1); const a = g.get(d.a); if (a?.pl && a.act !== "down") { const R = REACT[d.k]![ID[a.pl.hero]!]!, i = R.findIndex((_, n) => !this.used(`r_${d.k}${a.pl!.hero[0]}${n}`)); if (i >= 0) { st.mark1(`r_${d.k}${a.pl.hero[0]}${i}`); g.bark(a, R[i]!, 4); this.t = Math.max(this.t, 25); } } return; }
    if (g.flags.ended && (this.petT -= dt) < 0) { this.petT = 1.7; const n = g.actors.find((q) => q.kind === "nymph" && !q.gone), w = n && !st.dlg ? g.actors.find((a) => a.npc && PET_SAY[a.npc] && dist(a.x, a.z, n.x, n.z) < 4.5 && !this.used("pet_" + a.npc) && L.some((p) => dist(p.x, p.z, a.x, a.z) < 8)) : undefined; if (w) { st.mark1("pet_" + w.npc); g.bark(w, PET_SAY[w.npc!]!, 4.4); this.petT = 7; this.t = Math.max(this.t, 8); } }
    if ((this.t -= dt) > 0) return; if (L.some((p) => p.pl!.combatT < 6 || p.pl!.fish || p.pl!.soak)) { this.t = 4; return; } this.t = g.rng.range(50, 80);
    const zn = g.mapId === "vale" ? g.map.zoneAt(L[0]!.x, L[0]!.z)?.id ?? "" : "", late = zn === "orchard" && !!g.flags.tam_done || zn === "seam" && !!g.flags.dagny_done || zn === "marsh" && !!g.flags.abbot_done, w = late ? undefined : L.find((p) => PLACE_SAY[zn]?.[p.pl!.hero] && !this.used("say_" + zn)); if (w) { st.mark1("say_" + zn); g.bark(w, PLACE_SAY[zn]![w.pl!.hero]!, 4); this.t = 35; return; }
    const warm = !!g.flags.ended && !st.winter.on, dated = (s: string) => warm && WINTERY.test(s); for (const a of L) for (const b of L) { if (a === b || dist(a.x, a.z, b.x, b.z) > 12) continue; const k = ID[a.pl!.hero]! + ID[b.pl!.hero]!, T = TALKS[k]; if (!T) continue; const i = T.findIndex((t, n) => !this.used("b_" + k + n) && (Array.isArray(t) ? !t.some((q) => dated(q[1])) : t.if(st))); if (i < 0) continue; st.mark1("b_" + k + i); const t = T[i]!, S = Array.isArray(t) ? t : t.l; let at = 0; for (const [who, s] of S) { this.q.push({ a: (who === k[0] ? a : b).id, s, t: at }); at += 1.5 + s.length / 17; } return; }
    const a = L[Math.floor(g.rng.range(0, L.length - 0.01))]!, u = warm && g.mapId === "vale" && SUMMER[a.pl!.hero]!.some((_, n) => !this.used("u_" + a.pl!.hero[0] + n)), pit = g.mapId === "hollow", S = (u ? SUMMER : pit ? PIT : SOLO)[a.pl!.hero]!, h = u ? "u_" : pit ? "v_" : "o_", i = S.findIndex((s, n) => !this.used(h + a.pl!.hero[0] + n) && (u || !dated(s))); if (i >= 0) { st.mark1(h + a.pl!.hero[0] + i); g.bark(a, S[i]!, 3.8); this.t += 25; }
  }
}
