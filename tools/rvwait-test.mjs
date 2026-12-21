// 担当 rvwait：対戦で見せたカードの確認が終わるまで処理を止める（node tools/rvwait-test.mjs）
import { rvHoldOf, rvUnseen, rvNames, isRvKey } from "../src/fx/rvwait.js";
let ng = 0;
const eq = (name, got, want) => { const g = JSON.stringify(got), w = JSON.stringify(want); const ok = g === w; if (!ok) ng++; console.log(`${ok ? "OK" : "NG"} ${name}: ${g}${ok ? "" : ` （ほしいのは ${w}）`}`); };
const now = 1_800_000_000_000;
const hand = { k: now - 1000, names: ["ボルシャック・ドラゴン"], by: "ドンドン吸い込むナウ", hand: 1 };
const deck = { k: now - 2000, names: ["A", "B", "C"], by: "アリス・ルピア" };

eq("名前：手札に加えるカードは names", rvNames(hand, ["X"]), ["ボルシャック・ドラゴン"]);
eq("名前：山札の公開は見ているカードが先", rvNames(deck, ["A", "B"]), ["A", "B"]);
eq("名前：なし", rvNames(null), []);

// 見せられた側
eq("相手が見せたカードを確認していない", rvHoldOf({ opp: { rv: hand }, seen: 0, now }), `rvo:${hand.k}`);
eq("確認したら待たない", rvHoldOf({ opp: { rv: hand }, seen: hand.k, now }), "");
eq("名前のない公開は待たない", rvUnseen({ rv: { k: 5, names: [] } }, 0), false);
eq("山札の公開も確認するまで待つ", rvHoldOf({ opp: { rv: deck, lk: ["A"] }, seen: 0, now }), `rvo:${deck.k}`);

// 見せた側
eq("相手がまだ確認していない（rvs が古い）", rvHoldOf({ mine: hand, opp: { rvs: 0 }, seen: 0, now }), `rvm:${hand.k}`);
eq("相手が確認した", rvHoldOf({ mine: hand, opp: { rvs: hand.k }, seen: 0, now }), "");
eq("新しい公開：前の確認では足りない", rvHoldOf({ mine: { ...hand, k: hand.k + 10 }, opp: { rvs: hand.k }, seen: 0, now }), `rvm:${hand.k + 10}`);
eq("相手が古い画面（rvs なし）なら待たない", rvHoldOf({ mine: hand, opp: {}, seen: 0, now }), "");
eq("相手の盤面がまだ届いていない", rvHoldOf({ mine: hand, opp: null, seen: 0, now }), "");
eq("5分たったら待たない", rvHoldOf({ mine: hand, opp: { rvs: 0 }, seen: 0, now: hand.k + 5 * 60 * 1000 }), "");
eq("見せた名前がなければ待たない", rvHoldOf({ mine: { k: now, names: [] }, opp: { rvs: 0 }, seen: 0, now }), "");

// 両方あるときは、まず自分が確認する
eq("両方：自分の確認が先", rvHoldOf({ mine: hand, opp: { rv: deck, rvs: 0 }, seen: 0, now }), `rvo:${deck.k}`);

eq("印：rvo", isRvKey("rvo:12"), true);
eq("印：rvm", isRvKey("rvm:12"), true);
eq("印：ほかの返事待ち", isRvKey("As1k2"), false);

console.log(ng ? `NG ${ng}` : "すべて OK");
process.exit(ng ? 1 : 0);
