// 離れるかわりに自分のシールドを払う置き換え：払いきれない払い方は出さない（src/fx/qa8.js の qa8Payable。場面は tools/qa/s-staypay.mjs）
import { qa8Payable } from "../src/fx/qa8.js";
let ng = 0;
const ok = (c, t) => { console.log(`${c ? "OK" : "NG"} ${t}`); if (!c) ng++; };
const S = (n) => ({ z: { shield: Array.from({ length: n }, (_, i) => `s${i}`), mana: [], hand: [], grave: [] }, cards: {} }), P = [{ k: "losefx" }, { k: "pick", from: "shield", n: 2, to: "hand", only: ["s0", "s1", "s2"] }];
ok(qa8Payable(S(3), P) && qa8Payable(S(2), P) && !qa8Payable(S(1), P), "2枚払う置き換えは、残り1枚では出さない");
ok(qa8Payable(S(0), []) && qa8Payable(S(0), [{ k: "pick", from: "shield", n: 2, upTo: true }]) && qa8Payable(S(0), [{ k: "pick", from: "battle", n: 1 }]), "使わない・N枚まで・場の物はそのまま");
console.log(ng ? `${ng}件 NG` : "ALL OK");
process.exit(ng ? 1 : 0);
