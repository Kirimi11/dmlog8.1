// CSシミュレーター（src/csSim.js）：名前そろえ・分布の読み取り・スイス式と決勝トーナメント・相性の記録
import fs from "node:fs";
import { ruleOf, ruleErr, ruleLine, cleanRule, putRule, PRESETS } from "../src/csRules.js";
import { normArch, matchArch, parseDist, parseDistText, runCs, simulate, addCsGame, recOf, nextCsJob, coverage, defaultCut, swissRounds, csDecksProposal, meRow, withMe, pickList, pickOwn, meCoverage, meSummary, matchP, scaleTo, swissPairs, seedBracket } from "../src/csSim.js";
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
// 自分のリストを持った1人（12-27）
{
  const C = (...ns) => ns.map((n) => ({ n, q: 4 }));
  const base = ["あ1", "あ2", "あ3", "あ4", "あ5", "あ6", "あ7", "あ8", "あ9"];
  const my = { id: "m", name: "テスト改", cards: C(...base, "自1") };
  const D = (n, count, cards) => ({ name: n, count, list: cards ? { cards } : null });
  const c1 = { players: 43, decks: [D("火水テスト改", 9), D("別の型", 34, C("い1"))] };
  const a = withMe(c1, my);
  ok(a.at === 0 && a.rows[0].count === 8 && a.players === 43 && a.rows[2].me && a.rows[2].count === 1 && c1.decks[0].count === 9, "同じ種類のデッキがあれば1人と入れ替え（参加人数はそのまま・元の分布は変えない）");
  ok(withMe({ players: 34, decks: [c1.decks[1]] }, my).players === 35 && withMe({ players: 43, decks: [c1.decks[1]] }, my).players === 43, "同じ種類がなければ1人足す（読み落としがある時は参加人数のまま）");
  ok(meRow([D("ちがう名前", 5, C(...base, "他1")), D("別の型", 9, C("い1"))], my) === 0, "名前がちがっても、リストが6割以上重なれば同じ種類");
  ok(meRow([D("火水テスト改", 0)], my) === -1, "0人の行とは入れ替えない");
  ok(withMe(c1, null).rows === c1.decks && withMe(c1, undefined).players === 43 && withMe(null, null).rows.length === 0, "外すと元のまま・自分の行がない前の保存でも動く");
  const cd = [{ name: "テスト改", cards: my.cards, src: "mine", h: "me", pri: 1 }, { name: "テスト改", cards: C("あ1"), src: "tier", h: "t", pri: 0 }, { name: "テスト改", cards: C("あ2"), src: "mine", h: "m2", pri: 3 }];
  ok(pickList("テスト改", cd, "me", true).cand.h === "t" && pickList("テスト改", cd, "me", false).cand.h === "m2", "自分と同じ種類の人には公開リストを先に当てる");
  ok(pickList("テスト改", [cd[0]], "me", true) === null && pickList("テスト改", [cd[0]], "", false).cand.h === "me", "自分と同じリストはほかの人に当てない（自分の行がない時は今までどおり）");
  ok(pickOwn("テスト改", cd, "me").cand.h === "m2" && pickOwn("テスト改", [cd[0]], "me").cand.h === "me" && pickOwn("テスト改", [], "me") === null, "公開リストがなければ自分のデッキから（同じリストは最後）");
  const ty = [{ name: "A", h: "a", count: 20, cards: [1] }, { name: "B", h: "b", count: 9, cards: [1] }, { name: "C", h: "c", count: 0, cards: [1] }, { name: "N", h: "", count: 3 }, { name: "自分：x", h: "z", count: 1, cards: [1], me: true }];
  let bn = { pairs: {} };
  const seen = [];
  for (let k = 0; k < 30; k++) { const w = nextCsJob(ty, bn, 1, null, 3); if (!w) break; seen.push([w.a.h, w.b.h].sort().join("")); bn = addCsGame(bn, w.a.h, w.b.h, w.a.h === "z" ? "a" : "b"); }
  ok(seen.join() === "az,az,bz,az,bz,bz,ab", `自分の組を先に、人数の多い相手から（${seen.join()}）。0人の行は測らない`);
  const mc = meCoverage(ty, bn, 3);
  ok(mc.people === 32 && mc.done === 29 && mc.none === 3 && mc.games === 6 && mc.left === 0 && coverage(ty, bn, 1).games === 1, "自分の組の進み具合を、ほかと分けて数える");
  ok(meCoverage(ty.map((x) => (x.me ? { ...x, h: "z2" } : x)), bn, 3).games === 0 && recOf(bn, "a", "b").w + recOf(bn, "a", "b").l === 1, "リストを変えたら自分の組だけ数え直し、ほかの組は残る");
  const rw = simulate(ty, (x, y) => (x === 4 ? 0.9 : y === 4 ? 0.1 : 0.5), { runs: 300, cut: 8, rounds: 5, rnd });
  const sm = meSummary(rw, mc, { runs: 300, players: 33, rounds: 5, cut: 8 });
  ok(sm.champ > 20 && sm.top > 80 && sm.wins > 3.5 && sm.wins <= 5 && sm.good.length === 2 && sm.bad.length === 0 && sm.rest === 3 && sm.few, `自分の結果（優勝${sm.champ}%・決勝${sm.top}%・${sm.wins}勝）`);
  ok(meSummary(simulate(types, () => 0.5, { runs: 5, rnd }), null, { runs: 5 }) === null && meCoverage(types, b) === null, "自分の行がなければ自分の欄も出さない");
}
// 大会のルール（12-27）
{
  const mk = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pl = (n) => Array.from({ length: n }, (_, i) => i);
  const go = (n, opt, p = (a, b) => (a < b ? 0.7 : 0.3), s = 11) => runCs(pl(n), p, { rnd: mk(s), ...opt });
  const many = (n, opt, f) => { const g = mk(5); return Array.from({ length: 200 }, () => f(runCs(pl(n), (a, b) => (a < b ? 0.7 : 0.3), { rnd: g, ...opt }))); };
  const old = { players: 43, finalists: 14, decks: [{ name: "A", count: 43 }] };
  const R0 = ruleOf(old, 43);
  ok(R0.rounds === 6 && R0.cut === 14 && !R0.drop && R0.maxLoss === null && R0.boQ === 1 && R0.dl === 0 && !ruleErr(R0).length, "前の保存（ルールなし）は、今までと同じ回戦数・決勝の人数");
  ok(JSON.stringify(go(43, R0)) === JSON.stringify(go(43, { rounds: 6, cut: 14 })), "初めの設定は、ルールを渡さない時とまったく同じ結果");
  const dr = many(16, { rounds: 4, cut: 4, drop: 2 }, (o) => o.losses.every((l) => l <= 2) && o.wins.some((w, i) => w + o.losses[i] < 4));
  ok(dr.every(Boolean), "2敗でやめる：2敗した人はその後の回戦に出ない");
  ok(many(16, { rounds: 9, cut: 1, drop: 1 }, (o) => o.losses.filter((l) => !l).length === 1 && o.losses[o.champ] === 0).every(Boolean), "1敗でやめる：全勝が1人になったら終わり");
  ok(many(16, { rounds: 4, maxLoss: 1 }, (o) => o.top.every((i) => o.losses[i] <= 1) && o.top.length === o.losses.filter((l) => l <= 1).length && o.top.includes(o.champ)).every(Boolean), "1敗以下の全員が決勝へ（人数は毎回変わる）");
  ok(many(16, { rounds: 4, cut: 1 }, (o) => o.top.length === 1 && o.champ === o.rank[0]).every(Boolean), "決勝なし：予選1位が優勝");
  ok(many(16, { rounds: 4, cut: 5 }, (o) => o.top.length === 5 && o.top.includes(o.champ)).every(Boolean), "決勝の人数は好きな数でもよい（5人）");
  ok(Math.abs(matchP(0.6, 3) - 0.648) < 1e-9 && matchP(0.6, 1) === 0.6 && matchP(0.5, 3) === 0.5, "2本先取の見込み（60% → 64.8%）");
  const two = [{ name: "強", count: 1 }, { name: "弱", count: 7 }];
  const pm = (a) => (a === 0 ? 0.7 : 0.3);
  const rate = (opt) => simulate(two, pm, { runs: 4000, rounds: 3, cut: 4, rnd: mk(3), ...opt }).find((x) => x.name === "強");
  const a1 = rate({}), q3 = rate({ boQ: 3 }), f3 = rate({ boF: 3 }), l3 = rate({ boL: 3 });
  ok(q3.wins > a1.wins + 0.1 && Math.abs(f3.wins - a1.wins) < 0.06 && f3.rate > a1.rate && l3.rate > a1.rate && Math.abs(l3.top - a1.top) < 80, `2本先取は、予選・決勝・最後の決勝戦の別々に効く（優勝 ${a1.rate} → 決勝${f3.rate}・決勝戦だけ${l3.rate}）`);
  ok(seedBracket([10, 11, 12, 13], null, "rank").join() === "10,13,11,12" && seedBracket([10, 11, 12], null).join() === "10,-1,11,12", "決勝の組み合わせ：1位と最下位、足りない席は上位が不戦勝");
  const sb = new Set(Array.from({ length: 50 }, ((g) => () => seedBracket([10, 11, 12, 13], g, "random").join())(mk(9))));
  ok(sb.size > 10, "決勝の組み合わせ：くじ引き");
  const tie = many(8, { rounds: 2, cut: 8 }, (o) => o.rank.join()), tie2 = many(8, { rounds: 2, cut: 8, tie: "random" }, (o) => o.rank.join());
  ok(tie.join() !== tie2.join() && many(8, { rounds: 3, tie: "random" }, (o) => o.rank.every((x, i) => !i || o.wins[o.rank[i - 1]] >= o.wins[x])).every(Boolean), "勝ち数が同じ時の順位：当たった相手の勝ち数かランダム（勝ち数の順はくずれない）");
  const dl = many(16, { rounds: 4, cut: 4, dl: 50 }, (o) => o.wins.reduce((x, y) => x + y, 0));
  const av = dl.reduce((x, y) => x + y, 0) / dl.length;
  ok(av > 14 && av < 18 && many(16, { rounds: 4, cut: 4 }, (o) => o.wins.reduce((x, y) => x + y, 0)).every((x) => x === 32), `時間切れの両者負け（50%なら勝ちの合計が半分：平均${av.toFixed(1)}／32）`);
  ok(go(8, { rounds: 3, dl: 100, maxLoss: 0 }).top.length === 1, "全員が負けても、決勝は1位だけで決まる");
  const odd = swissPairs({ wins: [1, 1, 0], losses: [0, 0, 1], opps: [[1], [0], []] }, () => 0.5);
  ok(odd.bye === 2 && odd.pairs.length === 1 && swissPairs({ wins: [1, 0], losses: [0, 1], opps: [[], []] }, () => 0.5, 1).pairs.length === 0, "不戦勝は勝ち数の少ない人・残り1人なら組まない");
  // 参加人数
  ok(scaleTo([{ count: 10 }, { count: 5 }, { count: 1 }], 32).map((x) => x.count).join() === "20,10,2" && scaleTo([{ count: 9 }, { count: 4 }], 7).reduce((n, x) => n + x.count, 0) === 7, "参加人数を変えても割合はそのまま");
  const wm = withMe({ players: 43, decks: [{ name: "テスト", count: 20 }, { name: "ほか", count: 23 }] }, { name: "テスト", cards: [{ n: "あ", q: 4 }] }, 64);
  ok(wm.players === 64 && wm.rows.reduce((n, x) => n + x.count, 0) === 64 && wm.rows[2].count === 1 && withMe(old, null, 16).rows[0].count === 16, "人数を増やしても自分は1人・合計は決めた人数");
  const R1 = ruleOf({ ...old, rule: { people: 128 } }, 128);
  ok(R1.rounds === 7 && R1.cut === 32, "人数を決めたら、回戦数と決勝の人数もそれに合わせる");
  // おかしい組み合わせ・こわれた値
  const E = (rule, n = 16) => ruleErr(ruleOf({ players: n, decks: [], rule }, n)).length;
  ok(E({ cut: 32 }) === 1 && E({ cut: 16 }) === 0 && E({ drop: 2, maxLoss: 2 }) === 1 && E({ drop: 2, maxLoss: 1 }) === 0 && E({ rounds: 2, maxLoss: 2 }) === 1 && E({ rounds: 8 }, 6) === 1 && E({}, 6) === 0, "おかしい組み合わせはすぐ分かる");
  ok(JSON.stringify(cleanRule({ rounds: "x", cut: "y", boQ: 2, pair: "z", foo: 1, people: 9999, dl: 5 })) === '{"people":512}' && PRESETS.every((x) => !E(x.rule, 43)), "こわれた値は初めの設定に・用意した形はどれも回せる");
  ok(ruleLine(ruleOf({ ...old, rule: { drop: 2, maxLoss: 1, boL: 3, limit: 25 } }, 43)) === "参加43人・予選6回戦（2敗でやめる）・1敗以下の全員が決勝へ・予選1本勝負・決勝1本勝負・決勝戦2本先取・1試合25分", "いまのルールを1行で");
  const pr = putRule(putRule([], " 店 ", { rounds: 5 }), "店", { rounds: 6 });
  ok(pr.length === 1 && pr[0].rule.rounds === 6 && putRule(pr, "  ", {}).length === 1, "名前をつけて残す（同じ名前は入れ替え）");
}
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
