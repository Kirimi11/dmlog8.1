// 担当 loop：手順の長いループの見つけ方（src/loopFind.js）のテスト（node tools/loop-test.mjs）
// マークロとバウMのループ：1周で手札・墓地の並びや同じ名前のカードの id が入れかわっても、同じ盤面として見つける
import { boardSigN, boardZones, stockMap, stockKeyN, findCycle, manualCycle, loopMore, zoneDiffText, LOOP_MAX, stockN, waitCount, takeW, cycleText, loopName, savedMatch, sameResult, toSaved, addSaved, mergeLoops } from "../src/loopFind.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };

// 盤面を作る：zones は { zone: [[id, 名前, 追加]] }
const mk = (turn, zones) => {
  const s = { turn, z: { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [], use: [] }, cards: {}, opp: 5 };
  for (const [zn, list] of Object.entries(zones)) for (const [id, n, extra] of list) { s.z[zn].push(id); s.cards[id] = { n, ...(extra || {}) }; }
  return s;
};
const eff = (name, kind, k = "pick") => ({ name, kind, src: "x", steps: [{ k }] });
const MAKURO = eff("マークロ", "creature", "all"), BAUM_X = eff("真邪連結 バウ・M・ロマイオン", "exlleave"), BAUM_C = eff("真邪連結 バウ・M・ロマイオン", "creature"), STRIG = eff("死神ゼノミックナウ", "strig", "strig");

// 1. 盤面の見分け：id・並びは見ない。タップ・枚数は見る
const A = mk(3, { battle: [["c1", "マークロ"], ["c2", "シーザー"], ["c3", "バウM"]], hand: [["h1", "ペテンシー"], ["h2", "ブレスラ"], ["h3", "ゲート"], ["h4", "ゼノミック"]], deck: [["d1", "ブレスラ"]], grave: [["g1", "ブレスラ"]] });
const B = mk(3, { battle: [["c3", "バウM"], ["c1", "マークロ"], ["c2", "シーザー"]], hand: [["h4", "ゼノミック"], ["g1", "ブレスラ"], ["h1", "ペテンシー"], ["h3", "ゲート"]], deck: [["h2", "ブレスラ"]], grave: [["d1", "ブレスラ"]] });
eq("id と並びがちがっても同じ盤面", boardSigN(A) === boardSigN(B), true);
const C = mk(3, { battle: [["c1", "マークロ", { tap: true }], ["c2", "シーザー"], ["c3", "バウM"]], hand: [["h1", "ペテンシー"], ["h2", "ブレスラ"], ["h3", "ゲート"], ["h4", "ゼノミック"]], deck: [["d1", "ブレスラ"]], grave: [["g1", "ブレスラ"]] });
eq("タップしていたら別の盤面", boardSigN(A) === boardSigN(C), false);
const D = mk(4, { battle: [["c1", "マークロ"], ["c2", "シーザー"], ["c3", "バウM"]], hand: [["h1", "ペテンシー"], ["h2", "ブレスラ"], ["h3", "ゲート"], ["h4", "ゼノミック"]], deck: [["d1", "ブレスラ"]], grave: [["g1", "ブレスラ"]] });
eq("ターンがちがえば別の盤面", boardSigN(A) === boardSigN(D), false);
eq("見ているカード・使用中は数えない", Object.keys(boardZones(A)).includes("look") || Object.keys(boardZones(A)).includes("use"), false);

// 2. ストック：同じ名前の同じ能力は同じもの。S・トリガー（その場で使うもの）は数えない
eq("ストックの数え方", Object.values(stockMap([MAKURO, { ...MAKURO, src: "y" }, BAUM_X, STRIG])), [2, 1]);
eq("能力がちがえば別", stockKeyN(BAUM_X) === stockKeyN(BAUM_C), false);

// 3. マークロとバウMのループ（ユーザーの例）：
//  はじめ：マークロの出た時が待機。途中で盤面が同じになる所（手札をシールドにしてブレイク）があるが、ストックは空なので数えない。
//  おわり：同じ盤面に戻り、待機はマークロ×1・バウMの踏み倒し×1 → 1周で踏み倒し×1が増える
const snap = (s, stk, q, opp = 5) => ({ sig: boardSigN(s), z: boardZones(s), turn: s.turn, stk: stockMap(stk), opp, q });
const MID = mk(3, { battle: [["c2", "シーザー"]], grave: [["c1", "マークロ"], ["c3", "バウM"]], hand: [["h1", "ペテンシー"]] });
const labs = [
  "効果：手札の4枚をシールドへ", "効果：シールドの4枚を手札（ブレイク）へ", "宣言：S・トリガー《ゼノミック》ほか", "S・トリガー：《死神ゼノミックナウ》を唱える", "効果：《マークロ》をバトルゾーンから墓地へ",
  "S・トリガー：《ブレイン・スラッシュ》を唱える", "効果：《マークロ》を墓地からバトルゾーンへ", "S・トリガー：《ペテンシー》を唱える", "効果：《死神ゼノミックナウ》を唱える", "効果：《バウM》をバトルゾーンから墓地へ",
  "効果：《ブレイン・スラッシュ》を唱える", "効果：《バウM》を墓地からバトルゾーンへ", "S・トリガー：《ペテンズ・ゲート》を唱える", "効果：カードを1枚引く", "効果：シールドの1枚を手札（ブレイク）へ", "効果：2枚を墓地から手札へ",
].map((label, i) => ({ q: i + 2, label }));
const snaps = [snap(A, [MAKURO], 1), snap(A, [], 3), snap(MID, [BAUM_C], 10), snap(B, [MAKURO, BAUM_X], 17)];
const r = findCycle(snaps, labs, []);
eq("1周で見つける（はじめの区切りと比べる）", r && r.i, 0);
eq("1周で増えるのはバウMの踏み倒し×1だけ", r && r.gain.map((g) => [g.key.split("|")[0], g.key.split("|")[1], g.n]), [["真邪連結 バウ・M・ロマイオン", "exlleave", 1]]);
eq("1周の手の数", r && r.labels.length, 16);

// 4. 知らせないとき
eq("ブレイクして同じ盤面に戻っただけ（S・トリガーが待っている）", findCycle([snap(A, [], 1), snap(A, [STRIG, STRIG], 3)], labs, []), null);
eq("始めにストックがなく、増えたのが効果だけ", findCycle([snap(A, [], 1), snap(B, [BAUM_X], 17)], labs, []), null);
eq("カードを使っていない（同じ区切りが続いただけ）", findCycle([snap(A, [MAKURO], 1), snap(B, [MAKURO, BAUM_X], 2)], [{ q: 2, label: "全アンタップ" }], []), null);
eq("待機中の効果が減った（処理の途中）", findCycle([snap(A, [MAKURO, BAUM_C], 1), snap(B, [MAKURO, BAUM_X], 17)], labs, []), null);
eq("何も増えない", findCycle([snap(A, [MAKURO], 1), snap(B, [MAKURO], 17)], labs, []), null);
eq("ターンをまたぐ", findCycle([snap(A, [MAKURO], 1), snap(B, [MAKURO, BAUM_X], 17)], [{ q: 2, label: "4ターン目へ（…）" }, ...labs], []), null);
eq("「ループにしない」と言った盤面", findCycle(snaps, labs, [], { skip: new Set([snaps[3].sig]) }), null);
eq("盤面がちがう", findCycle([snap(C, [MAKURO], 1), snap(B, [MAKURO, BAUM_X], 17)], labs, []), null);

eq("宣言しなかっただけ（1手）", findCycle([snap(A, [MAKURO], 1), snap(B, [MAKURO, BAUM_X], 2)], [{ q: 2, label: "S・トリガーなどを使わない" }], []), null);
eq("使ったのが1手だけ", findCycle([snap(A, [MAKURO], 1), snap(B, [MAKURO, BAUM_X], 3)], [{ q: 2, label: "S・トリガーなどを使わない" }, { q: 3, label: "効果：カードを1枚引く" }], []), null);

// 5. 相手のシールド・相手に送った効果も「増えたもの」
const r2 = findCycle([snap(A, [], 1, 5), snap(B, [], 17, 4)], labs, []);
eq("相手のシールドが1周で1枚へる", r2 && r2.oppD, -1);
const r3 = findCycle([snap(A, [], 1), snap(B, [], 17)], labs, [{ q: 5 }, { q: 30 }]);
eq("対戦：1周の間に相手へ送った効果", r3 && r3.nActs, 1);

// 6. 手で区切る（山札の並び・中身がちがっても宣言できる。ちがいを知らせる）
const E = mk(3, { battle: [["c1", "マークロ"], ["c2", "シーザー"], ["c3", "バウM"]], hand: [["h1", "ペテンシー"], ["h2", "ブレスラ"], ["h3", "ゲート"], ["h4", "ゼノミック"]], deck: [["d1", "ゼノミック"]], grave: [["g1", "ブレスラ"]] });
const m = manualCycle(snap(A, [MAKURO], 1), snap(E, [MAKURO, BAUM_X], 17), labs, []);
eq("手で区切る：同じ盤面ではない", m.same, false);
eq("手で区切る：ちがい", m.diff, "山札：+《ゼノミック》 −《ブレスラ》");
eq("手で区切る：増えたストック", m.gain.map((g) => g.n), [1]);
eq("手で区切る：同じ盤面", manualCycle(snap(A, [MAKURO], 1), snap(B, [MAKURO, BAUM_X], 17), labs, []).same, true);
eq("ちがいの文：ゾーンが同じなら空", zoneDiffText(boardZones(A), boardZones(B)), "");

// 7. 残りの回数：合計の回数から、もうくり返した周を引く
eq("1周で見つけて合計10回 → 残り9回", loopMore(10, 1), 9);
eq("2周で見つけて合計10回 → 残り8回", loopMore(10, 2), 8);
eq("二けたより多く（500回）", loopMore(500, 1), 499);
eq(`${LOOP_MAX}回まで`, loopMore(10 ** 9, 1), LOOP_MAX - 1);
eq("合計1回なら残りなし", loopMore(1, 1), 0);

// 8. 担当 loop2：ストックを「×n」の1つの効果で持つ（何万回でも効果の数は増えない）
const BIG = { ...MAKURO, key: 7, cnt: 99998 };
eq("まとめた効果は n 個と数える", stockMap([BIG, BAUM_X]), { [stockKeyN(MAKURO)]: 99998, [stockKeyN(BAUM_X)]: 1 });
eq("待機の合計", waitCount([BIG, BAUM_X, MAKURO]), 100000);
const [one, rest] = takeW([BAUM_X, BIG], BIG, 8);
eq("1つ取り出す：取り出したものは×なし・新しい key", [one.cnt, one.key, one.name], [undefined, 8, "マークロ"]);
eq("1つ取り出す：残りは×n−1で同じ場所", rest.map((e) => [e.name, stockN(e), e.key]), [["真邪連結 バウ・M・ロマイオン", 1, undefined], ["マークロ", 99997, 7]]);
eq("×2から取り出すと、残りはふつうの1つ（×なし）", takeW([BIG], BIG)[1].length, 1);
const two = { ...MAKURO, cnt: 2 }; const [, r2b] = takeW([two], two);
eq("×2 → 残り1つは cnt なし", r2b.map((e) => e.cnt), [undefined]);
const [o1, r1b] = takeW([BAUM_X, MAKURO], MAKURO);
eq("ふつうの効果は取り除く", [o1 === MAKURO, r1b.length], [true, 1]);
// 宣言のあとの1周：まとめたストックを1つ使って、また1つ増える → 1周で増えたのは本当の1周分（宣言で足した分は入らない）
const after = [{ ...BAUM_X, cnt: 5000 }, { ...MAKURO, cnt: 5000 }];
const after2 = [{ ...BAUM_X, cnt: 5000 }, { ...MAKURO, cnt: 5000 }, BAUM_X];
const rr = findCycle([snap(A, after, 1), snap(B, after2, 17)], labs, []);
eq("宣言のあとの1周：増えたのは1つだけ", rr && rr.gain.map((g) => g.n), [1]);
eq("1周の結果の文", cycleText({ gain: [{ key: stockKeyN(BAUM_X), n: 1 }, { key: stockKeyN(MAKURO), n: 1 }], oppD: -1, acts: [{}, {}] }), "ストック＋《真邪連結 バウ・M・ロマイオン》×1・《マークロ》×1、相手のシールド−1、相手への効果2つ");
eq("ループの名前", loopName(["効果：《マークロ》を出す", "効果：《マークロ》を墓地へ", "効果：《バウM》を出す"]), "《マークロ》・《バウM》のループ");

// 9. 担当 loop2：保存したループ（一人回しで宣言 → 対戦で同じ盤面になったら出す。1周見せて同じ結果なら省略できる）
const hit = { labels: labs.map((x) => x.label), k: 16, gain: [{ key: stockKeyN(BAUM_X), n: 1, e: BAUM_X }], oppD: 0, acts: [], oppE: 4 };
const sv = toSaved(hit, boardZones(A), 1000);
eq("保存：名前・手の数・ストック", [sv.name, sv.k, sv.gain.map((g) => g.n)], ["《死神ゼノミックナウ》・《マークロ》のループ", 16, [1]]);
eq("保存：同じものは同じ id", toSaved(hit, boardZones(B), 2000).id, sv.id);
const G = mk(5, { battle: [["c1", "マークロ"], ["c2", "シーザー"], ["c3", "バウM"], ["c9", "ボルシャック"]], hand: [["h1", "ペテンシー"], ["h2", "ブレスラ"], ["h3", "ゲート"], ["h4", "ゼノミック"], ["h5", "ボルシャック"]], deck: [["d1", "ボルシャック"]], grave: [["g1", "ブレスラ"]], mana: [["m1", "ボルシャック"]] });
eq("対戦：始めのカードがそろっていれば出す（ほかのカード・山札・マナ・ターンはちがってよい）", savedMatch(sv, boardZones(G)), true);
const H = mk(5, { battle: [["c1", "マークロ"], ["c2", "シーザー"]], hand: [["h1", "ペテンシー"], ["h2", "ブレスラ"], ["h3", "ゲート"], ["h4", "ゼノミック"]], grave: [["g1", "ブレスラ"]] });
eq("対戦：足りないカードがあれば出さない", savedMatch(sv, boardZones(H)), false);
eq("見せた1周が同じ結果", sameResult(sv, { gain: [{ key: stockKeyN(BAUM_X), n: 1 }], acts: [{}, {}, {}, {}] }), true);
eq("見せた1周の結果がちがう", sameResult(sv, { gain: [{ key: stockKeyN(BAUM_X), n: 2 }] }), false);
eq("ストックが増えないループは、相手への効果があれば同じ", sameResult(toSaved({ ...hit, gain: [] }, boardZones(A)), { gain: [], acts: [{}] }), true);
const l2 = addSaved(addSaved([], sv), { ...sv, at: 5 });
eq("保存：同じ id は1つ", l2.length, 1);
eq("読み込み：両方を残し、同じ id は新しいほう", mergeLoops([sv, { id: "x", at: 1 }], [{ ...sv, at: 9999 }]).map((x) => [x.id === sv.id ? "sv" : x.id, x.at]), [["sv", 9999], ["x", 1]]);

console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
