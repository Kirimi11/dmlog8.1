// 担当 evozone2：Ω進化（いくつかのゾーンから）・1体ずつ・コストの合計・文明が揃う・進化元の枚数・「いずれかの」・進化クロスギアのテスト（src/fx/evozone.js の omegaEvo・evoFix・evoRuleOk・evoCanAdd・evoCanMeet）
// 本物のカードで、進化元の候補（どのゾーンから・条件に合うか）と、選び方の決まりを確かめる（総合ルール 801.1）
import { findCard } from "./cpu-cards.mjs";
import { evoInfo, evoMatch } from "../src/effects.js";
import { evoPoolOf, evoEnough, evoZones, evoCanAdd, evoCanMeet, evoRuleText } from "../src/fx/evozone.js";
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
const board = (zs) => {
  const s = { z: { battle: [], grave: [], mana: [], hand: [], shield: [], deck: [] }, cards: {} };
  let i = 0;
  for (const [z, names] of Object.entries(zs)) for (const n of names) { const id = `${n}#${i++}`; s.z[z].push(id); s.cards[id] = { n, c: card(n), under: [] }; }
  return s;
};
const zoneOf = (s, id) => Object.keys(s.z).find((z) => s.z[z].includes(id));
const idOf = (s, n) => Object.keys(s.cards).find((k) => s.cards[k].n === n);
const cands = (s, id) => { const info = evoInfo(s.cards[id].c); return evoPoolOf(s, id, info, isCre).filter((x) => evoMatch(info, s.cards[x].c)); };
const pk = (s, x) => ({ z: zoneOf(s, x), c: s.cards[x].c, under: (s.cards[x].under || []).length });

// ① 超無限進化・Ω：バトルゾーン・墓地・マナゾーンから1体以上（「無情」の極 シャングリラ・「終」の極 イギー・スペシャルズ・氷結龍 ダイヤモンド・クレバス）
{
  const i = evoInfo(card("「無情」の極 シャングリラ"));
  ok(i && evoZones(i).sort().join() === "battle,grave,mana" && i.many && i.n === 1 && i.alts.length === 1 && i.alts[0].word === "ガーディアン", `シャングリラ：3つのゾーンのガーディアン1体以上（${JSON.stringify(i)}）`);
  const s = board({ hand: ["「無情」の極 シャングリラ"], battle: ["Disエビンビー", "予言者クルト"], grave: ["「古の守護者」"], mana: ["Disエビンビー"] });
  const c = cands(s, idOf(s, "「無情」の極 シャングリラ"));
  ok(c.length === 3 && new Set(c.map((x) => zoneOf(s, x))).size === 3, `シャングリラの候補はバトルゾーン・墓地・マナのガーディアン（${c.map((x) => s.cards[x].n + "@" + zoneOf(s, x)).join("・")}）`);
  ok(evoEnough(i, 1, [pk(s, c[0])]) && evoEnough(i, 3, c.map((x) => pk(s, x))), "1体以上なら何体でも");
  const g = evoInfo(card("「終」の極 イギー・スペシャルズ"));
  ok(g && evoZones(g).sort().join() === "battle,grave,mana" && g.many && g.cond === "無色クリーチャー", `イギー：無色クリーチャーを墓地・マナ・バトルゾーンから（${g && g.cond}）`);
  const d = evoInfo(card("氷結龍 ダイヤモンド・クレバス"));
  ok(d && evoZones(d).length === 3 && d.many && d.alts[0].word === "スノーフェアリー", "ダイヤモンド・クレバス：スノーフェアリーを3つのゾーンから");
  const s2 = board({ hand: ["氷結龍 ダイヤモンド・クレバス"], mana: ["Disエリカ"], grave: ["Disミン", "予言者クルト"] });
  ok(cands(s2, idOf(s2, "氷結龍 ダイヤモンド・クレバス")).length === 2, "マナと墓地のスノーフェアリーが候補");
}
// ② 進化GV・Ω：墓地・マナゾーン・バトルゾーンから1体ずつ（「理想」の極 シャングリラ・エデン・不敬合成王 ロマティックダム・アルキング）
{
  for (const nm of ["「理想」の極 シャングリラ・エデン", "不敬合成王 ロマティックダム・アルキング"]) {
    const i = evoInfo(card(nm));
    ok(i && i.each && i.n === 3 && !i.many && evoZones(i).sort().join() === "battle,grave,mana" && i.cond === "クリーチャー", `${nm}：1体ずつ3体（${JSON.stringify(i)}）`);
  }
  const i = evoInfo(card("「理想」の極 シャングリラ・エデン"));
  const s = board({ hand: ["「理想」の極 シャングリラ・エデン"], battle: ["予言者クルト"], grave: ["Disミン", "Disエリカ"], mana: ["Disエビンビー"] });
  const c = cands(s, idOf(s, "「理想」の極 シャングリラ・エデン"));
  const g1 = c.find((x) => zoneOf(s, x) === "grave");
  const g2 = c.filter((x) => zoneOf(s, x) === "grave")[1];
  const b = c.find((x) => zoneOf(s, x) === "battle");
  const m = c.find((x) => zoneOf(s, x) === "mana");
  ok(!evoCanAdd(i, [pk(s, g1)], pk(s, g2)), "墓地から2体目は選べない");
  ok(evoCanAdd(i, [pk(s, g1)], pk(s, m)), "マナからは選べる");
  ok(!evoEnough(i, 3, [g1, g2, m].map((x) => pk(s, x))), "墓地2体・マナ1体では出せない");
  ok(evoEnough(i, 3, [g1, m, b].map((x) => pk(s, x))), "墓地・マナ・バトルゾーンから1体ずつなら出せる");
  ok(evoCanMeet(i, c.map((x) => pk(s, x))), "CPU：3つのゾーンにいれば出せる");
  ok(!evoCanMeet(i, c.filter((x) => zoneOf(s, x) !== "mana").map((x) => pk(s, x))), "CPU：マナにいなければ出せない");
  ok(/1体ずつ/.test(evoRuleText(i)), "画面に「1体ずつ」と出す");
}
// ③ コストの合計・文明が揃う・進化元のカードの枚数・N体以上
{
  const x = evoInfo(card("切札連結 バロXGXディアス"));
  ok(x && x.costSum === 20 && x.many && x.alts.length === 2 && x.alts.every((f) => f.noEvo), `バロXGXディアス：進化ではないコマンドかドラゴン・コストの合計20以上（${JSON.stringify(x)}）`);
  const s = board({ hand: ["切札連結 バロXGXディアス"], battle: ["D2J ジェルヴィス", "DS電融 ザ＝デッドNEXT", "予言者クルト"] });
  const c = cands(s, idOf(s, "切札連結 バロXGXディアス"));
  ok(c.length === 2, `コマンドだけが候補（${c.map((y) => s.cards[y].n).join("・")}）`);
  ok(!evoEnough(x, 1, [pk(s, c[0])]) && evoEnough(x, 2, c.map((y) => pk(s, y))), "12だけでは足りず、12＋10で出せる");
  ok(evoCanMeet(x, c.map((y) => pk(s, y))) && !evoCanMeet(x, [pk(s, c[0])]), "CPU：合計が届くかを見る");
  const sg = evoInfo(card("超時空ストームG・XX"));
  ok(sg && sg.costSum === 20 && sg.alts.length === 1, "ストームG・XX：コストの合計20以上");
  const h = evoInfo(card("無限王ハカイ・デストロイヤー"));
  ok(h && h.civSet && h.civSet.join() === "光,水,火" && h.cond === "クリーチャー" && !h.alts.length, `ハカイ・デストロイヤー：光・水・火が揃う（${JSON.stringify(h)}）`);
  const s2 = board({ battle: ["3月", "8月", "10月"] });
  const all = s2.z.battle.map((y) => pk(s2, y));
  ok(evoEnough(h, 3, all) && !evoEnough(h, 2, all.slice(0, 2)), "光・水・火の3体なら出せる・2体では足りない");
  const o = evoInfo(card("愛の無限オーケストラ"));
  ok(o && o.civSet && o.civSet.length === 5, "愛の無限オーケストラ：5文明が揃う");
  const r = evoInfo(card("無限龍王ボルシャック・ライジングNEX"));
  ok(r && r.underMin === 2 && r.n === 1 && r.cond === "クリーチャー", `ライジングNEX：進化元のカードが2枚以上（${JSON.stringify(r)}）`);
  ok(!evoEnough(r, 1, [{ z: "battle", c: card("10月"), under: 0 }]) && evoEnough(r, 1, [{ z: "battle", c: card("10月"), under: 1 }]) && evoEnough(r, 2, [{ z: "battle", c: card("10月"), under: 0 }, { z: "battle", c: card("3月"), under: 0 }]), "下に1枚ある進化クリーチャー1体、または2体なら出せる");
  const a = evoInfo(card("超無限神星アポロヌス・アガペリオス"));
  ok(a && a.many && a.n === 3 && !evoEnough(a, 2) && evoEnough(a, 3) && evoEnough(a, 4), "アポロヌス・アガペリオス：ドラゴン3体以上");
}
// ④ 「〜いずれかのクリーチャー」・頭の「、」
{
  const v = evoInfo(card("竜魔神王バルカディア・NEX"));
  ok(v && v.n === 3 && v.alts.length === 3 && !v.alts.some((f) => f.loose), `バルカディア・NEX：3つの種族のどれか（${JSON.stringify(v && v.alts)}）`);
  ok(evoMatch(v, card("D2J ジェルヴィス")) && !evoMatch(v, card("予言者クルト")), "エンジェル・コマンドは合う・ほかは合わない");
  const sd = evoInfo(card("超聖竜シデン・ギャラクシー"));
  ok(sd && sd.n === 2 && sd.alts.length === 2 && !sd.alts.some((f) => f.loose), "シデン・ギャラクシー：ドラゴンかエンジェル・コマンド2体");
  const ry = evoInfo(card("決着のリュウセイ・ジ・エンド"));
  ok(ry && ry.cond === "サイキック・クリーチャーではないドラゴン", `リュウセイ・ジ・エンドの条件の頭に「、」を残さない（${ry && ry.cond}）`);
}
// ⑤ 進化クロスギア：バトルゾーンのクロスギアの上に（クリーチャーでなくてよい）
{
  const i = evoInfo(card("プロミネンス・カタストロフィー"));
  const s = board({ hand: ["プロミネンス・カタストロフィー"], battle: ["インフェルノ・シザース", "予言者クルト"] });
  const c = cands(s, idOf(s, "プロミネンス・カタストロフィー"));
  ok(i && c.length === 1 && s.cards[c[0]].n === "インフェルノ・シザース", `火のクロスギアが候補（${c.map((y) => s.cards[y].n).join("・")}）`);
  const k = evoInfo(card("死神術士デスマーチ"));
  const s2 = board({ hand: ["死神術士デスマーチ"], battle: ["インフェルノ・シザース"] });
  ok(!evoPoolOf(s2, idOf(s2, "死神術士デスマーチ"), k, isCre).length, "ふつうの進化はクロスギアを候補にしない");
}
// ⑥ 全カード：「進化」の能力を持つカードで、読めない条件（loose）が残っているのはソウル・パック進化などの数枚だけ
{
  const list = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
  const loose = [];
  let n = 0;
  for (const c0 of list) {
    if (!/進化/.test(c0.t || "")) continue;
    const c = findCard(c0.n);
    let i = null;
    try { i = evoInfo(c); } catch { i = null; }
    if (!i) continue;
    n++;
    if (i.alts.some((f) => f.loose)) loose.push(c0.n);
  }
  ok(n >= 800, `進化のカードが ${n} 枚`);
  ok(loose.length <= 2, `読めない条件：${loose.join("・")}`);
}

console.log(ng ? `NG ${ng}` : `OK evozone2 ${okN}`);
process.exit(ng ? 1 : 0);
