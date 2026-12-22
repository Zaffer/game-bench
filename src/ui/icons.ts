/** Tiny hand-set pixel icons. One character per pixel, palette below. */
const PAL: Record<string, string> = { ".": "", o: "#1a1622", w: "#fff3d6", y: "#ffd27a", a: "#ff9a3c", r: "#d8452e", R: "#8a2420", b: "#bfefff", B: "#5fb4d8", n: "#2f6a94", g: "#9a93a6", G: "#5b5568", k: "#3a3546", t: "#c99a4a", T: "#7a5636", l: "#9fd060", L: "#4f8a3a", p: "#ff9aa4", v: "#b98ae0" };
const I: Record<string, string> = {
  coal: "....aa....|...ayya...|..ayywya..|.aywwwyya.|.ayywwyra.|.rayyyarr.|..rraarr..|...rrrr...",
  warmth: ".rr..a.rr.|raaraaraar|rayyaayyar|rayywwyyar|.rayywyar.|..rayyar..|...rayr...|....rr....",
  lean: "..a.......|.aya......|.aywa.....|..aywa....|...awwa..w|....aa.www|......wwwy|.....yyyy.",
  ember: "...a...|..aya..|.aywya.|.aywya.|..aya..|...a...",
  bellows: "..........|.TT.......|TttT..b.b.|TtttTT..bb|TttttTbbb.|TtttTT..bb|TttT..b.b.|.TT.......",
  firedog: ".g......g.|gGg....gGg|gGGggggGGg|.gGyaayGg.|.gGayyaGg.|.gGGGGGGg.|.gG.gg.Gg.|.gg....gg.",
  slag: ".......gg.|......gg..|yaaaagg...|ayyyaag...|.ayyyaa...|..rayya...|...ray....|....r.....",
  kettle: "...gggg...|..g....g..|...gkkg..g|..gGGGGgg.|.gGGGGGGg.|.gGGGGGGg.|..gggggg..|..a.ay.a..",
  flashover: "a.........|ra..a.....|.raayya...|..aywwyya.|.aywwwwwya|..aywwyya.|.raayya...|ra..a.....",
  gocold: "...nnnn...|..nBBBBn..|.nBbbbbBn.|.nBnbbnBn.|.nBbbbbBn.|.nBbnnbBn.|..nBBBBn..|...nnnn...",
  quench: "....b.....|.b..b..b..|..b.b.b...|...bwb....|bbbwwwbbbb|...bwb....|..b.b.b...|.b..b..b..",
  fire: "....a.....|...aa..a..|..aya.aa..|.aayyaya..|.ayywyyaa.|.aywwwyya.|.rawwwyar.|..rryyrr..",
  frost: "....b.....|.b..b..b..|..bBbBb...|...bwb....|bBbwwwbBbb|...bwb....|..bBbBb...|.b..b..b..",
  pot: "..a.y.a...|.gayyyag..|.gggggggg.|.GkkkkkkG.|.GkkkkkkG.|..GkkkkG..|..GGGGGG..|.g.....g..",
  body: "..pp..pp..|.prrpprrp.|.rrrrrrrr.|.rrwrrrrr.|..rrrrrr..|...rrrr...|....rr....|..........",
  lid: "...gggg...|..gGGGGg..|.gGgwwgGg.|.gGwttwGg.|.gGwttwGg.|.gGgwwgGg.|..gGGGGg..|...gggg...",
  force: "......ggg.|.....gGGGg|..y.gGGGGg|.y.y.gGGg.|y.y..Tgg..|..y.T.....|...T......|..T.......",
  lo: ".........|.........|.........|.........|aaaaaaaaa|aaaaaaaaa|.aaaaaaa.|...aaa...", hi: "...aaa...|.aaaaaaa.|aaaaaaaaa|aaaaaaaaa|.........|.........|.........|.........",
  pair: ".aa..bb...|aaaabbbb..|aaaabbbb..|.aa..bb...|aaaabbbb..|aaaaabbbb.|aaaaabbbb.|.aaa.bbb..",
  dog: ".tt....tt.|.tTttttTt.|.ttottott..|.tttttttt.|..twoowt..|..twwwwt..|...tppt...|....pp....",
  dash: "..w....|...w...|....w..|.....ww|....w..|...w...|..w....", up: "...w...|..www..|.ww.ww.|ww...ww|.......", iron: "...aT...|..aTTR..|.aTTRRT.|aTTRTTRR|.RTTRRR.|..RRRR..", scrip: "wwwwwwww|wgwwwwgw|wwwrrwww|wwwrrwww|wgwwwwgw|wwwwwwww",
  t_slicebar: "........gg|.......gwg|......gwgg|.....gwg..|....gwg...|...gwg....|..TTg.....|.TT.......|TT........", t_maul: "..gggggg..|.gwwwwwwG.|.gwGGGGGG.|..gGGGGG..|....TT....|....TT....|....TT....|....TT....|....tt....", t_hatchets: ".gg....gg.|gwwT..Twwg|gwwT..Twwg|.ggT..Tgg.|...T..T...|...T..T...|...T..T...|...t..t...", t_censer: ".gg.......|...g......|....g.....|.....g....|....ttt...|...tyayt..|..tayyyat.|..ttaaatt.|...ttttt..|....ttt...", t_rivetgun: "..........|gggggggg..|gwwwwwwwgg|gGGGGGGGgg|..GtGG....|.TTGG.....|.TT.......|.TT.......",
  i_fish: "...bb...|..bbbb.B|.bobbbBB|bbbbbbB.|.wwwwbBB|..www..B", i_bogiron: "..rr....|.rtrR.r.|rrRRRrtr|rRRkRRRr|.RRRkRR.|..RRRR..", i_scrip: "wwwwwwww|wgwwwwgw|wwwrrwww|wwwrrwww|wgwwwwgw|wwwwwwww", i_meat: "..rrr...|.rpprr..|.rpprrr.|..rrrrRw|...RRR.w|......ww", i_pelt: "gg....gg|.gggggg.|..gwwg..|..gwwg..|.gggggg.|gg.gg.gg", i_feather: ".....bb.|....bwb.|...bwbb.|..bwbb..|.bwbb...|.wb.....|w.......", i_keepsake: "..tttt..|.twwwwt.|.twkwwt.|.twkkwt.|.twwwwt.|..tttt..", i_wax: "...B....|...b....|..www...|..www...|..www...|.wwwww..", i_horn: "w.......|ww......|.ww...T.|.wwwwTTT|..wwwwTT|....www.", i_turnip: "..l..l..|...ll...|..vvvv..|.vwwwwv.|.wwwwww.|..wwww..|...ww...",
  hearth: "...a....|..aya...|.ayya.a.|.aywyaa.|gaywwyag|GggggggG|.GGGGGG.|..GGGG..", skull: ".wwwww.|wwwwwww|wowwwow|wwwowww|.wwwww.|.wowow.", eye: "..www..|.w.o.w.|w.ooo.w|.w.o.w.|..www..", star: "...y...|...y...|.yywyy.|...y...|...y...", lock: "..gg..|.g..g.|.gggg.|.gkkg.|.gggg.", tool: "......gg|.....gwg|....gwg.|...gwg..|..Tgg...|.TT.....|TT......", coat: ".rr..rr.|rrrttrrr|rrrttrrr|.rrttrr.|.rrttrr.|.rrttrr.|.rr..rr.", fit: "..ggg...|.g...g..|.g...g..|..ggg...|...g....|...gg...|...g....|...gg...", check: "......l|.....ll|l...ll.|ll.ll..|.lll...|..l....",
};
const cache = new Map<string, string>();
export function icon(id: string): string {
  let u = cache.get(id); if (u !== undefined) return u; const s = I[id]; if (!s) { cache.set(id, ""); return ""; } const rows = s.split("|"), w = Math.max(...rows.map((r) => r.length)), h = rows.length, c = document.createElement("canvas"); c.width = w + 2; c.height = h + 2; const g = c.getContext("2d")!; const on = (x: number, y: number) => !!rows[y]?.[x] && rows[y]![x] !== "."; g.fillStyle = "#14121c"; for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1); rows.forEach((r, y) => [...r].forEach((q, x) => { if (PAL[q]) { g.fillStyle = PAL[q]!; g.fillRect(x + 1, y + 1, 1, 1); } })); u = c.toDataURL(); cache.set(id, u); SIZE.set(id, [w + 2, h + 2]); return u;
}
const SIZE = new Map<string, [number, number]>();
/** An <i> tag sized in UI units; k scales whole pixels. */
export const ic = (id: string, k = 1) => { const u = icon(id); if (!u) return ""; const [w, h] = SIZE.get(id)!; return `<i class="ic" style="background-image:url(${u});width:calc(var(--u)*${w * k});height:calc(var(--u)*${h * k})"></i>`; };
