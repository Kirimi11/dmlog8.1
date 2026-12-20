// カード名のない教え方・抽象的な言い方（担当 cpurl）のテスト：node tools/cpu-teach2-test.mjs
// 文明・種族・コスト・効果の種類の教え（方針 attr）・効果で選ぶ相手（tgt）・抽象的な言い方・判断に効く・AIより先・Gemini の答えの読み方
import "./cpu-rl/common.mjs";
const P = await import(new URL("../src/cpuPolicy.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const AI = await import(new URL("../src/cpuTeachAi.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
Math.random = () => 0.5;
const lab = (t) => P.parsePolicy(t).items.map(P.policyLabel).join(" / ");
// 1. 読み方
ok(lab("火文明のカードはマナに置かない") === "いつも：火文明のカードはマナに置かない", "文明＋マナに置かない（前は「マナを置かない」と読みちがえていた）");
ok(lab("4コスト以下のクリーチャーを先に出す") === "いつも：4コスト以下のクリーチャーを優先して使う", "コスト＋種類");
ok(lab("ジョーカーズのクリーチャーを優先して出す") === "いつも：ジョーカーズのクリーチャーを優先して使う", "種族");
ok(lab("ドローの呪文は手札が少ない時に使う") === "自分の手札が2枚以下なら、ドローの呪文を優先して使う", "効果の種類＋場面の条件");
ok(lab("6コスト以上のカードは序盤は使わない") === "序盤（3ターン目まで）なら、6コスト以上のカードは使わない", "使わない＋序盤");
ok(lab("光のブロッカーは相手がビートダウンなら優先して出す") === "相手が「ビートダウン」なら、光文明のブロッカーのカードを優先して使う", "相手のデッキのタイプの条件");
ok(lab("相手のブロッカーを先に除去") === "いつも：効果で選ぶ相手はブロッカーを先に", "効果で選ぶ相手（前は「ブロッカーを優先して使う」と読みちがえていた）");
ok(lab("呪文は使わない") === "いつも：呪文は使わない" && lab("ドローを優先") === "いつも：ドロー（手札を増やすカード）を優先して使う", "前からの読み方は変わらない");
ok(/除去を優先/.test(lab("相手の嫌がることをして")) && /小さいカード/.test(lab("テンポを大事に")) && /手札を2枚は残す/.test(lab("リソースを残して")) && /慎重/.test(lab("相手の動きを見てから動いて")), "抽象的な言い方（嫌がること・テンポ・リソース・相手の動きを見る）");
// 2. 判断に効く
const card = (n, cost, civ, tags, o = {}) => ({ id: n, n, cost, civ, tags: { creature: 1, ...tags }, races: o.races || [], playable: true, dup: 0, power: 3000, brk: 1, ...o });
const ctx = { turn: 4, mana: 4, hand: 5, shield: 5, oshield: 5, board: 1, oboard: 1, free: 4 };
const pol = (t) => P.parsePolicy(t).items.map((x) => ({ ...x, w: 1 }));
const cands = [card("F", 5, ["火"]), card("W", 5, ["水"])];
const plain = C.rankCharge(cands, null, 4, { ...ctx })[0].c.n;
const top = C.rankCharge(cands, null, 4, { ...ctx, pol: pol("火文明のカードはマナに置かない") })[0].c.n;
ok(top === "W", `「火文明のカードはマナに置かない」で水をマナに（ふつうは${plain}）`);
const u = C.pickUse([card("X", 4, ["火"]), card("J", 4, ["火"], {}, { races: ["ジョーカーズ"] })], null, 4, [], { ...ctx, free: 6, pol: pol("ジョーカーズのクリーチャーを優先して出す") });
ok(u && u.n === "J", "種族の教えで使うカードが変わる");
const u2 = C.pickUse([card("Big", 7, ["火"])], null, 2, [], { ...ctx, turn: 2, free: 7, pol: pol("6コスト以上のカードは序盤は使わない") });
ok(u2 === null, "「序盤は使わない」で使わない");
ok(C.rlGate("charge", cands, null, { ...ctx, pol: pol("火文明のカードはマナに置かない") }) === true, "教えに合うカードがあれば AI・先読みより教えが先（rlGate）");
ok(C.rlGate("charge", [card("W", 5, ["水"]), card("W2", 3, ["水"])], null, { ...ctx, pol: pol("火文明のカードはマナに置かない") }) === false, "教えに合うカードがなければ AI・先読みを使う");
// 3. Gemini の答え（決まりの中だけ）
const r = AI.parseAi('説明 {"items":[{"cond":[{"k":"turn","op":"<=","v":3}],"act":{"k":"atk","v":"more"}},{"cond":[],"act":{"k":"use","v":"pre","tag":"draw"}},{"cond":[],"act":{"k":"hack","v":"x"}},{"cond":[{"k":"foo","op":"<=","v":1}],"act":{"k":"atk","v":"less"}},{"cond":[],"act":{"k":"attr","v":"pre","f":{"civ":"火","cmax":3}}}],"note":"序盤は攻める"}');
ok(r.items.length === 3 && r.items[0].cond[0].k === "turn" && r.items[2].act.f.civ === "火", "知らない行動・条件は捨てる");
ok(r.note === "序盤は攻める", "どう読んだかの一言");
ok(AI.parseAi("ことば").items.length === 0, "JSON でなければ何もしない");
const got = await AI.aiTeach("テンポよく", { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async () => '{"items":[{"cond":[],"act":{"k":"atk","v":"more"}}],"note":"強気"}' });
ok(got && got.items[0].act.v === "more", "Gemini に聞いて方針にする");
ok((await AI.aiTeach("x", { readKey: async () => "", call: async () => "" })) === null, "キーがなければ聞かない");
ok((await AI.aiTeach("x", { readKey: async () => "k", readUsage: async () => ({ count: 18 }), call: async () => "" })) === null, "無料枠が少なければ聞かない");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
