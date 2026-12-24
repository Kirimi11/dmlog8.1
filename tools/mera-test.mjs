// 担当 mera：「このターンの終わりに、それらを山札の下に置き、こうして下に置いたクリーチャー1体につき引く」（メラベンチャー・ザ・ジョニー）のテスト：node tools/mera-test.mjs
// 先に《Dr.富士山ッピング》などで手札に戻した（離れた）カードは新しいカードなので、山札の下に置かず・引かない
import fs from "node:fs";
const E = await import(new URL("../src/effects.js", import.meta.url).href);
const A = await import(new URL("../src/fx/a_run.js", import.meta.url).href);
const texts = JSON.parse(fs.readFileSync(new URL("../public/cards-text.json", import.meta.url), "utf8"));
const cards = JSON.parse(fs.readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const arr = Array.isArray(cards) ? cards : Object.values(cards);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const card = (n) => { const x = arr.find((y) => y.n === n) || {}; return { ...x, n, e: (texts[n] || [""])[0] }; };

// ① 読み取り：出した2体に印（eot）を付け、1体につき1枚引く
const st = ((E.effectsOf(card("メラベンチャー・ザ・ジョニー"), "creature") || {}).steps || []);
const eot = st.find((x) => x.k === "eot");
ok(eot && eot.to === "deck" && eot.bottom && eot.draw === 1, "メラベンチャー：ターンの終わりに山札の下へ・1体につき1枚引く（予約 eot）");

// ② SoloPlay.jsx：離れたら予約を消す・ターンの終わりにバトルゾーンにない（予約が消えた）カードは置かず、続く「引く」も飛ばす
const src = fs.readFileSync(new URL("../src/SoloPlay.jsx", import.meta.url), "utf8");
ok(/from === "battle" && to !== "battle" && c\.eot\) delete c\.eot/.test(src), "バトルゾーンを離れたら「このターンの終わりに〜」の予約を消す（戻ってきても新しいカード）");
ok(/eotChk: true \}, \.\.\.\(s0\.cards\[id\]\.eot\.draw \? \[\{ k: "draw", n: s0\.cards\[id\]\.eot\.draw, ifPrev: true \}\]/.test(src), "ターンの終わりの効果は1体ごと：置けた時だけ引く（ifPrev）");
ok(/x\.k === "self" && x\.eotChk\)[\s\S]{0,700}while \(i < steps\.length && steps\[i\]\.ifPrev\)/.test(src), "置けなかった（もうバトルゾーンにない）時は、続く「引く」も飛ばす");
ok(/\(x\.onlyCre \|\| x\.eotChk\) && sc && zoneOf\(s0, x\.src\) !== "battle"\) return \[\]/.test(src), "手札に戻ったカードを手札から山札の下へ動かさない（アビスラッシュも）");

// ③ fxaLater：予約した「それら」から、いったん離れて出直したカード（出た番号 ent が違う）を除く
const s0 = { turn: 3, cards: { a: { n: "A", entK: 5 }, b: { n: "B", entK: 9 }, c: { n: "C", entK: 7 } }, later: [{ t: 3, src: "x", name: "X", steps: [{ k: "fxa", op: "moved", to: "deck", bottom: true }], moved: ["a", "b", "c"], ment: [5, 6, 7] }] };
const L = A.fxaLater(s0);
ok(L.length === 1 && L[0].moved.join() === "a,c" && L[0].steps[0].ids.join() === "a,c", "出直した《B》（出た番号 entK 6→9）は予約の対象から外す");
const L2 = A.fxaLater({ ...s0, later: [{ ...s0.later[0], ment: undefined }] });
ok(L2[0].moved.length === 3, "前の保存データ（ent なし）はこれまでどおり");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
