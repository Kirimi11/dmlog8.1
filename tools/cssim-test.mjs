// CSシミュレーター（src/csSim.js）：名前そろえ・分布の読み取り・スイス式と決勝トーナメント・相性の記録
import fs from "node:fs";
import { normArch, matchArch, parseDist, parseDistText, runCs, simulate, addCsGame, recOf, nextCsJob, coverage, defaultCut, swissRounds, csDecksProposal } from "../src/csSim.js";
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const L = (name, cards, extra = {}) => ({ name, cards: cards.map(([n, q]) => ({ n, q })), ...extra });
const tier = [
  L("ジョーカーズ", [["ジョジョジョ・ジョーカーズ", 4]], { pri: 2 }),
  L("創世竜ループ", [["創世竜 Drache der'Zen", 4]], { pri: 2 }),
  L("白緑ドギラゴン逆", [["ウィリデ・ザ・テスト", 4]], { pri: 2, slug: "viride" }),
  L("4Cドギラゴン逆", [["邪幽 ジャヴェール", 4]], { pri: 2 }),
  L("デアリアトム", [["鬼核アトム・ジャオウガ", 4]], { pri: 2 }),
  L("レッドゾーン", [["轟く邪道 レッドゾーン", 4]], { pri: 2 }),
];
const m = (n) => (matchArch(n, tier) || { cand: { name: "なし" } }).cand.name;
ok(normArch("火ゼロジョーカーズ") === normArch("ジョーカーズ"), "色の頭を外す");
ok(m("火ゼロジョーカーズ") === "ジョーカーズ", "火ゼロジョーカーズ → ジョーカーズ");
ok(m("光水自然創世竜ループ") === "創世竜ループ", "光水自然創世竜ループ → 創世竜ループ");
ok(m("光自然ウィリデ") === "白緑ドギラゴン逆", "光自然ウィリデ → 白緑ドギラゴン逆");
ok(m("火闇自然アトムジャオウガ") === "デアリアトム", "火闇自然アトムジャオウガ → デアリアトム（カード名）");
ok(m("火光自然レッドゾーン") === "レッドゾーン", "火光自然レッドゾーン → レッドゾーン");
ok(m("5cドギラゴン逆") === "4Cドギラゴン逆", "5cドギラゴン逆 → 4Cドギラゴン逆（白緑より近い）");
ok(m("4cドギラゴン王道") === "なし", "ドギラゴン王道は ドギラゴン逆 にしない");
ok(m("火水闇アビス") === "なし", "知らない型は当てない");
const d = parseDist('答え：{"event":"FULLPOWER CS","date":"2026-12-22","players":43,"finalists":14,"decks":[{"name":"火ゼロジョーカーズ 決勝1","count":9,"finals":3},{"name":"x","count":0}]}');
ok(d && d.players === 43 && !("finalists" in d) && d.decks.length === 1 && d.decks[0].name === "火ゼロジョーカーズ" && !("finals" in d.decks[0]) && d.gap === 34, "画像の答え（JSON）を読む（決勝の人数は使わない）");
// FULLPOWER CS（上位5デッキ＋2列の「その他」・決勝1の印）の答え：画像のとおりの JSON・コードブロックつき・途中で切れた答え
const fp = fs.readFileSync("tools/data/cs-fullpower-2026-12-22.json", "utf8");
const f1 = parseDist(fp);
ok(f1 && f1.decks.length === 21 && f1.players === 43 && f1.gap === 0 && f1.decks.reduce((n, x) => n + x.count, 0) === 43, "FULLPOWER CS：21種類・使用人数の合計43人がそろう");
const f2 = parseDist("```json\n" + fp.replace('"count":9', '"count":"9名"').replace('"date":"2026-12-22"', '"date":"2026.12.22"') + "\n```");
ok(f2 && f2.decks[0].count === 9 && f2.date === "2026-12-22", "コードブロック・「9名」・2026.12.22 でも読める");
const f3 = parseDist(fp.slice(0, fp.indexOf("ボルシャック") - 10));
ok(f3 && f3.decks.length === 11 && f3.players === 43 && f3.gap === 43 - f3.decks.reduce((n, x) => n + x.count, 0) && f3.decks[0].count === 9, `途中で切れた答えも読めたぶんだけ拾い、足りない人数を出す（${f3 && f3.decks.length}種類・不足${f3 && f3.gap}人）`);
const over = parseDist(fp.replace('"count":7', '"count":10'));
ok(over && over.gap === -3, "合計が見出しの参加人数より多い時も、差がわかる");
const t = parseDistText("火ゼロジョーカーズ 9\n火水闇アビス：7\n");
ok(t && t.players === 16 && t.decks[1].count === 7, "手で入れた文（デッキ名 人数）を読む");
const old = parseDistText("参加 43名\n火ゼロジョーカーズ 9 3\n火水闇アビス 7名 決勝3名\n光水自然創世竜ループ　使用 5名 / 決勝 2名\n4c生徒会組 決勝1 1名");
ok(old && old.decks.map((x) => x.name + x.count).join() === "火ゼロジョーカーズ9,火水闇アビス7,光水自然創世竜ループ5,4c生徒会組1", "前の形（3つ目に決勝の人数）でも使用人数だけ使う");
const pasted = parseDistText(f1.decks.map((x) => `${x.name} ${x.count}`).join("\n"));
ok(pasted.decks.length === 21 && pasted.players === 43, "FULLPOWER CS を文字で貼っても 21種類・43人");
ok(swissRounds(43) === 6 && defaultCut(43) === 16 && defaultCut(8) === 1, "回戦数・決勝の人数");
// 強いデッキ（どれにも 80%）が人数あたりでいちばん優勝する
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const types = [{ name: "強い", count: 5 }, { name: "ふつうA", count: 20 }, { name: "ふつうB", count: 18 }];
const res = simulate(types, (a, b) => (a === 0 ? 0.8 : b === 0 ? 0.2 : 0.5), { runs: 400, cut: 14, rnd });
const by = Object.fromEntries(res.map((r) => [r.name, r]));
ok(res.reduce((n, r) => n + r.champ, 0) === 400, "優勝は毎回1人");
ok(by["強い"].rate > by["ふつうA"].rate * 2, `強いデッキほど1人あたりの優勝率が高い（${by["強い"].rate}% と ${by["ふつうA"].rate}%）`);
ok(res.reduce((n, r) => n + r.top, 0) === 400 * 14, "決勝進出は毎回14人（2の累乗でなくても）");
const one = runCs([0, 1, 2, 0, 1], () => 0.5, { rnd, cut: 4 });
ok(one.top.length === 4 && one.champ >= 0 && one.wins.reduce((a, b) => a + b, 0) === 3 * 3, "5人（不戦勝あり）でも回る");
let b = { pairs: {} };
b = addCsGame(b, "zz", "aa", "a");
b = addCsGame(b, "aa", "zz", "a");
ok(recOf(b, "zz", "aa").w === 1 && recOf(b, "zz", "aa").l === 1, "相性の記録（向きをそろえる）");
const ts = [{ h: "a", count: 9, cards: [1] }, { h: "b", count: 7, cards: [1] }, { h: "c", count: 1, cards: [1] }];
const j = nextCsJob(ts, { pairs: {} }, 2);
ok(j && [j.a.h, j.b.h].sort().join() === "a,b", "人数の多い組から測る");
ok(coverage(ts, b, 2).left === 6, "残りの試合数");
const p = csDecksProposal([{ name: "A", list: L("A", [["x", 4]]) }, { name: "B", list: L("B", [["y", 4]]) }]);
ok(p && p.kind === "csdecks" && p.data.decks.length === 2, "CPUへの提案（相手のデッキを読む）");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
