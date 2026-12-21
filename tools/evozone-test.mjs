// 担当 evozone：墓地進化・マナ進化・手札進化・シールド進化・山札（デッキ）進化・S-NEO進化（墓地）のテスト（src/fx/evozone.js・effects.js の evoInfo・fx/a14.js の deckEvoA14）
// 進化元の候補（どのゾーンから・条件に合うか）・選ぶ数・山札進化の段取りを、本物のカードで確かめる（総合ルール 801.1、公式Q&A 47944）
import { findCard } from "./cpu-cards.mjs";
import { evoInfo, evoMatch } from "../src/effects.js";
import { deckEvoA14 } from "../src/fx/a14.js";
import { evoPoolOf, evoEnough, evoZoneLabel, deckEvoPlan, deckEvoCount, evoZones } from "../src/fx/evozone.js";
import fs from "node:fs";

let ng = 0;
let okN = 0;
const ok = (c, m) => (c ? okN++ : (ng++, console.log("NG", m)));
const card = (n) => {
  const c = findCard(n);
  if (!c) throw new Error("カードがない: " + n);
  return c;
};
const isCre = (c) => /クリーチャー/.test((c && c.t) || "");
const ZN = { battle: "バトルゾーン", grave: "墓地", mana: "マナゾーン", hand: "手札", shield: "シールドゾーン", deck: "山札" };

// 盤面を作る：{ zone: [カード名…] } → { z, cards }（id は 名前#番号）
const board = (zs) => {
  const s = { z: { battle: [], grave: [], mana: [], hand: [], shield: [], deck: [] }, cards: {} };
  let i = 0;
  for (const [z, names] of Object.entries(zs)) for (const n of names) { const id = `${n}#${i++}`; s.z[z].push(id); s.cards[id] = { n, c: card(n) }; }
  return s;
};
const idOf = (s, n) => Object.keys(s.cards).find((k) => s.cards[k].n === n);
const cands = (s, id) => { const info = evoInfo(s.cards[id].c); return evoPoolOf(s, id, info, isCre).filter((x) => evoMatch(info, s.cards[x].c)).map((x) => s.cards[x].n); };

// ① 墓地進化：死神術士デスマーチ（墓地の闇のクリーチャー1体）
{
  const i = evoInfo(card("死神術士デスマーチ"));
  ok(i && i.from === "grave" && i.n === 1 && !i.opt, "デスマーチは墓地から1体");
  const s = board({ hand: ["死神術士デスマーチ"], grave: ["アビスベル＝ジャシン帝", "ボーンおどり・チャージャー", "予言者クルト"], battle: ["予言者リク"] });
  const c = cands(s, idOf(s, "死神術士デスマーチ"));
  ok(c.length === 1 && c[0] === "アビスベル＝ジャシン帝", `デスマーチの候補は墓地の闇のクリーチャーだけ（${c.join("・")}）`);
  ok(evoZoneLabel(i, ZN) === "墓地", "画面の表示は「墓地」");
  // デスマーチ自身が墓地にいて効果で出すときも、自分は候補にならない
  const s2 = board({ grave: ["死神術士デスマーチ", "アビスベル＝ジャシン帝"] });
  ok(cands(s2, idOf(s2, "死神術士デスマーチ")).join() === "アビスベル＝ジャシン帝", "墓地から出すデスマーチは自分を進化元にしない");
}
// ② S-NEO進化（墓地）：アビスラブ＝ジャシン帝（バトルゾーンまたは墓地のアビス・クリーチャー1体。重ねなくてもよい）
{
  const i = evoInfo(card("アビスラブ＝ジャシン帝"));
  ok(i && evoZones(i).join() === "battle,grave" && i.opt && i.n === 1, `アビスラブはバトルゾーンまたは墓地から（${JSON.stringify(i)}）`);
  ok(i && /アビス/.test(i.cond) && i.alts.length === 1 && i.alts[0].word === "アビス", "アビスラブの条件はアビス・クリーチャー");
  const s = board({ hand: ["アビスラブ＝ジャシン帝"], battle: ["邪魂のジャシン帝", "予言者リク"], grave: ["アビスベル＝ジャシン帝", "予言者クルト"] });
  const c = cands(s, idOf(s, "アビスラブ＝ジャシン帝")).sort();
  ok(c.join() === ["アビスベル＝ジャシン帝", "邪魂のジャシン帝"].sort().join(), `アビスラブの候補はバトルゾーンと墓地のアビス（${c.join("・")}）`);
  ok(evoZoneLabel(i, ZN) === "バトルゾーンか墓地", "画面の表示は「バトルゾーンか墓地」");
  // ほかの G-NEO・NEO はバトルゾーンだけ
  const g = evoInfo(card("至高の魂 アビスベル＝ジャシン帝"));
  ok(g && evoZones(g).join() === "battle" && g.opt, "G-NEO進化はバトルゾーンだけ");
}
// ③ マナ進化・手札進化・シールド進化
{
  const m = evoInfo(card("ダイヤモンド・カスケード"));
  ok(m && m.from === "mana" && m.n === 1, "マナ進化はマナから1体");
  const s = board({ hand: ["ダイヤモンド・カスケード"], mana: ["青銅の鎧", "予言者クルト"], battle: ["青銅の鎧"] });
  const c = cands(s, idOf(s, "ダイヤモンド・カスケード"));
  ok(c.length === 1 && c[0] === "青銅の鎧" && s.z.mana.includes(evoPoolOf(s, idOf(s, "ダイヤモンド・カスケード"), m, isCre).find((x) => s.cards[x].n === "青銅の鎧")), "マナ進化の候補はマナの自然のクリーチャー（バトルゾーンのは候補にしない）");
  const h = evoInfo(card("エンペラー・キリエ"));
  ok(h && h.from === "hand" && h.alts[0].civ[0] === "水", "手札進化は手札の水のクリーチャー");
  const sh = evoInfo(card("英知ザクス・コット"));
  ok(sh && sh.from === "shield" && sh.n === 1, "シールド進化はシールドから1つ");
  const gv = evoInfo(card("愛銀河ヴィーナス・コズミックノヴァ"));
  ok(gv && gv.from === "shield" && gv.n === 3, "シールド進化GVはシールドから3つ");
}
// ④ 条件の読みちがいの直し（「墓地にある」「マナゾーンにある」が条件にまざっていた・「3体まで」）
{
  const r = evoInfo(card("超轟速 レッドランチャー"));
  ok(r && r.cond === "火または自然のクリーチャー" && r.alts.length === 2 && r.alts.every((f) => f.type === "クリーチャー"), `レッドランチャー：火または自然のクリーチャー（${JSON.stringify(r && r.alts)}）`);
  const k = evoInfo(card("偉形のX エクストリーム・キリコ"));
  ok(k && k.alts.length === 1 && !k.alts[0].loose && k.alts[0].civ[0] === "水", "キリコ：手札の水のクリーチャー（読めない条件にしない）");
  const d = evoInfo(card("魔V王 デスシラズ"));
  ok(d && d.cond === "闇のクリーチャー", "デスシラズの条件の表示は「闇のクリーチャー」");
  const b = evoInfo(card("超神龍バリアント・バデス"));
  ok(b && b.upTo && b.n === 3 && evoEnough(b, 1) && evoEnough(b, 3) && !evoEnough(b, 0) && !evoEnough(b, 4), "バリアント・バデス：3体まで（1〜3体）");
  const v = evoInfo(card("暗黒破壊神デス・フェニックス"));
  ok(v && v.n === 2 && !evoEnough(v, 1) && evoEnough(v, 2), "墓地進化Vはちょうど2体");
  const x = evoInfo(card("超不死 デスマトメル"));
  ok(x && x.many && x.from === "grave" && evoEnough(x, 1) && evoEnough(x, 5), "超無限墓地進化は1体以上いくつでも");
  const dm = evoInfo(card("「魔力」の極 ダークマター"));
  ok(dm && dm.from === "grave" && dm.many && dm.alts[0].type === "呪文", "超無限墓地呪文進化は墓地の呪文");
}
// ⑤ 山札（デッキ）進化
{
  ok(deckEvoA14(card("自由の目紙")) && deckEvoA14(card("自由の目紙")).kind === "top", "自由の目紙（「クリーチャーなら」）も山札の上を表向きにするデッキ進化");
  ok(deckEvoA14(card("機真装甲ヴァルドリル")).kind === "top", "ヴァルドリルは山札の上を表向き");
  ok(deckEvoCount(card("愛銀河マーズ・シンギュラリティ")) === 3 && deckEvoCount(card("暗黒神星アポロデス・フェニックス")) === 3, "デッキ進化GVは山札の上から3枚");
  ok(deckEvoA14(card("極限邪神M・ロマノフ")).kind === "omg", "OMGデッキ進化");
  const s = board({ deck: ["予言者クルト", "ボーンおどり・チャージャー"], grave: ["機真装甲ヴァルドリル"] });
  const id = idOf(s, "機真装甲ヴァルドリル");
  const p1 = deckEvoPlan(s, deckEvoA14(card("機真装甲ヴァルドリル")), 0, isCre, id);
  ok(p1 && p1.evo && s.cards[p1.evo[0]].n === "予言者クルト", "山札の上がクリーチャーなら重ねる");
  const s2 = board({ deck: ["ボーンおどり・チャージャー", "予言者クルト"] });
  const p2 = deckEvoPlan(s2, deckEvoA14(card("機真装甲ヴァルドリル")), 0, isCre, "x");
  ok(p2 && p2.miss && s2.cards[p2.miss].n === "ボーンおどり・チャージャー", "山札の上がクリーチャーでなければ出せない");
  const s3 = board({ deck: ["予言者クルト", "予言者クルト", "予言者リク", "青銅の鎧"] });
  const p3 = deckEvoPlan(s3, null, 3, isCre, "x");
  ok(p3 && p3.evo.length === 3 && p3.evo.join() === s3.z.deck.slice(0, 3).join(), "デッキ進化GVは山札の上から3枚を重ねる");
  ok(deckEvoPlan(board({ deck: [] }), null, 3, isCre, "x") === null, "山札がなければ山札進化はしない");
  // 山札の一番上が出すカード自身（山札から出す効果）なら、その下から
  const s4 = board({ deck: ["機真装甲ヴァルドリル", "予言者クルト"] });
  const p4 = deckEvoPlan(s4, deckEvoA14(card("機真装甲ヴァルドリル")), 0, isCre, idOf(s4, "機真装甲ヴァルドリル"));
  ok(p4 && p4.evo && s4.cards[p4.evo[0]].n === "予言者クルト", "出すカード自身は進化元にしない");
}
// ⑥ 全カード：墓地・マナ・手札・シールド進化は正しいゾーンで、条件を読めている
{
  const list = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
  const text = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
  const Z = { 墓地: "grave", マナ: "mana", 手札: "hand", シールド: "shield" };
  let n = 0;
  const bad = [];
  for (const c0 of list) {
    const t = ((text[c0.n] || [])[0] || "").normalize("NFKC");
    const m = t.match(/(?:^|\n)\s*(?:超無限)?(墓地|マナ|手札|シールド)(?:呪文)?進化(?:GV|V)?\s*[:：−\-―]/);
    if (!m) continue;
    n++;
    const i = evoInfo(findCard(c0.n));
    if (!i || i.from !== Z[m[1]] || i.alts.some((f) => f.loose) || /にある/.test(i.cond)) bad.push(c0.n);
  }
  ok(n >= 60, `ゾーン進化のカードが ${n} 枚`);
  ok(!bad.length, `ゾーン・条件の読みちがい：${bad.join("・")}`);
}

console.log(ng ? `NG ${ng}` : `OK evozone ${okN}`);
process.exit(ng ? 1 : 0);
