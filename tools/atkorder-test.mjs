// 担当 atkorder：「攻撃する時」の効果（相手の画面で処理するものも）が終わるまで、攻撃を通さない判断のテスト
import { oppAckBusy, atkGate, ATK_ACK_MAX, ATK_FORCE_MS } from "../src/fx/atkorder.js";
let ng = 0;
const ok = (c, m) => { if (!c) { ng++; console.log("NG", m); } };
const now = 1_000_000;
ok(!oppAckBusy({}, now), "返事待ちなし");
ok(oppAckBusy({ a: now - 1000 }, now), "返事待ちあり");
ok(!oppAckBusy({ a: now - ATK_ACK_MAX - 1 }, now), "5分たった返事待ちは数えない");
ok(oppAckBusy({ a: now - ATK_ACK_MAX - 1, b: now }, now), "1つでも新しい返事待ちがあれば待つ");
ok(atkGate({ local: false, opp: false }).go, "何も処理していなければ進む");
ok(atkGate({ local: true, opp: false, manual: true, waited: 99999 }).hold, "自分の効果が処理中なら押しても待つ");
ok(atkGate({ local: false, opp: true, manual: false, waited: 99999 }).hold, "自動では相手の返事を待つ");
ok(atkGate({ local: false, opp: true, manual: true, waited: 1000 }).hold, "押しても相手の処理中は待つ");
ok(!atkGate({ local: false, opp: true, waited: 1000 }).canSkip, "すぐには「待たずに進める」を出さない");
{ const g = atkGate({ local: false, opp: true, manual: true, waited: ATK_FORCE_MS + 1 }); ok(g.hold && !g.go, "人が押しても、相手が長く処理していても自動では進めない"); ok(g.canSkip, "15秒たったら「待たずに進める」を出す"); }
ok(!atkGate({ local: true, opp: true, waited: ATK_FORCE_MS + 1 }).canSkip, "自分の効果が処理中なら「待たずに進める」を出さない");
ok(!atkGate({ local: false, opp: true, cpu: true, waited: ATK_FORCE_MS + 1 }).canSkip, "CPUは待たずに進めない（人が考えているのを待つ）");
ok(/相手/.test(atkGate({ local: false, opp: true }).msg), "相手待ちの知らせ");
console.log(ng ? `NG ${ng}` : "ALL OK");
process.exit(ng ? 1 : 0);
