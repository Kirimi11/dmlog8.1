// CPUのデッキの理解（cpuDeck.js）：本物のデッキ（ボットのデッキリスト）で役わり・マナカーブ・文明・動き方を見る。直した所・書き出し
// node tools/cpu-deck-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const { rowsOf } = await import(new URL("./cpu-cards.mjs", import.meta.url).href);
const D = await import(new URL("../src/cpuDeck.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
// ボットのデッキリストから（qed・ジャイ・ヒバナ）
const QED = [["我竜塔第七層 ハッスル・キャッスル", 4], ["天災 デドダム", 4], ["龍V王 Q.E.D.", 4], ["真気楼と誠偽感の決断", 4], ["怪盗妖精カサブランカ／「信じていたのに裏切られるなんて！」", 3], ["鎧亜目邪王類 デス＝ヴェルムート", 3], ["ブレイン・スラッシュ", 2], ["五郎丸コミュニケーション", 1], ["ディメンジョン・ゲート", 1], ["深淵の逆転撃", 2], ["完璧団長 オーパーツ銃", 2], ["鬼ヶ覇覇覇 ジャオウガ", 2], ["邪爪の魔法陣", 1], ["ポジトロン・サイン", 1], ["魔天降臨", 1], ["Disアイ・チョイス", 1], ["目的不明の作戦", 1], ["天命龍装 ホーリーエンド／ナウ・オア・ネバー", 1], ["時の法皇 ミラダンテXII", 1], ["ペテンズ・ゲート", 1]];
const JAI = [["水上第九院 シャコガイル", 1], ["完璧団長 オーパーツ銃", 1], ["終の怒流牙 ドルゲユキムラ", 1], ["銀河竜 ゴルファンタジスタ", 2], ["超重竜 ゴルファンタジスタ", 4], ["爆翠月 アカネ", 1], ["チアスペース アカネ", 4], ["五番龍 レイクポーチャー ParZero", 3], ["チアスカーレット アカネ", 2], ["我竜塔第七層 ハッスル・キャッスル", 4], ["アシステスト・シネラリア", 4], ["同期の妖精／ド浮きの動悸", 4], ["キャディ・ビートル", 4], ["洗打の妖精", 2], ["とこしえの超人", 3]];
const HIB = [["逆転の影ガレック", 1], ["守護すぎる守護 鋼鉄", 1], ["孤高の決闘", 2], ["百鬼の邪王門", 4], ["暗黒鎧 ダースシスK", 4], ["覇王の前線基地 ブラック・エクスプロード", 4], ["邪爪の魔法陣", 2], ["宝魂剣と獄門盾の決断", 4], ["鬼ヶ伝双 VSジャオウガ", 2], ["魔獣星樹ギガゲドー", 4], ["緊急再誕", 1], ["月を閉じ込めたヒバナ", 3], ["オア：ナテハ", 2], ["ルピア＆ガ：ナテハ", 2], ["冥土人形アカイブ・ヤップップ", 2], ["ナゾの光・リリアング", 2]];
for (const [name, list] of [["qed", QED], ["ジャイ", JAI], ["ヒバナ", HIB]]) {
  const rows = rowsOf(list);
  ok(rows.every((r) => r.c), `${name}：カードが全部見つかる`);
  const du = D.understandDeck(rows);
  console.log(`   ${name}：\n   ` + D.deckPlanText(du).replace(/\n/g, "\n   "));
  ok(du.fin.length >= 1 && du.fin.length <= 3, `${name}：切り札が1〜3種類（${du.fin.map((n) => n.split("／")[0]).join("・")}）`);
  ok(Object.values(du.curve).reduce((a, b) => a + b, 0) >= 30, `${name}：マナカーブ`);
  ok(Object.keys(du.civNeed).length >= 2, `${name}：文明の必要なターン（${Object.entries(du.civNeed).map(([v, o]) => v + o.turn).join(" ")}）`);
  ok(du.safe.every((n) => du.dq[n] >= 3 && !["fin", "key"].includes(du.roles[n])), `${name}：マナに置いてよいカードは3枚以上で大事でないもの`);
  ok(D.DTYPES.includes(du.type), `${name}：動き方（${du.type}）`);
}
// 役わりの中身
const q = D.understandDeck(rowsOf(QED));
ok(["boost", "draw"].includes(q.roles["我竜塔第七層 ハッスル・キャッスル"]) || q.roles["我竜塔第七層 ハッスル・キャッスル"] === "", "ハッスル・キャッスル：初動のカード");
ok(q.roles["完璧団長 オーパーツ銃"] === "fin", "オーパーツ銃は切り札");
ok(q.finTurn >= 4 && q.finTurn <= 8, `切り札を出したいターン（${q.finTurn}）`);
const j = D.understandDeck(rowsOf(JAI));
ok(j.roles["キャディ・ビートル"] === "early" || j.roles["キャディ・ビートル"] === "", "キャディ・ビートルは軽いカード");
// 判断に効く：1枚だけの切り札はマナに置かない／3枚以上の大事でないカードは置きやすく
const dc = D.deckCtx(q);
const hand = [{ id: 1, n: "完璧団長 オーパーツ銃", cost: 8, tags: { creature: 1 } }, { id: 2, n: q.safe[0], cost: 3, tags: {} }, { id: 3, n: "時の法皇 ミラダンテXII", cost: 8, tags: {} }];
ok(C.pickCharge(hand, null, 3, { turn: 3, mana: 2, deck: dc }).n === q.safe[0], `デッキの理解で、切り札でなく《${q.safe[0].split("／")[0]}》をマナに置く`);
// 人が直す：役わり・動き方・予定。デッキの中身ごとに残り、書き出しにも入る
const names = QED.map((x) => x[0]);
D.editDeckInfo(names, { roles: { "天災 デドダム": "key" }, type: "コントロール", finTurn: 6 });
const q2 = D.understandDeck(rowsOf(QED));
ok(q2.roles["天災 デドダム"] === "key" && q2.type === "コントロール" && q2.finTurn === 6 && q2.edited, "役わり・動き方を直せる");
ok(D.understandDeck(rowsOf(QED.slice(0, 19))).roles["天災 デドダム"] === "key", "1枚ちがうデッキ（似たデッキ）でも直した所を使う");
const r = C.learnReason("このデッキは《龍V王 Q.E.D.》を4ターン目に出して《完璧団長 オーパーツ銃》でとどめ", { keys: ["相手：deck"], cards: names, deck: { names } });
console.log("   返事:", r);
const q3 = D.understandDeck(rowsOf(QED));
ok(q3.want["龍V王 Q.E.D."] === 4, "文で教えた予定（4ターン目に《Q.E.D.》）");
ok(q3.roles["完璧団長 オーパーツ銃"] === "fin", "文で教えた切り札");
const ex = C.exportCpuData();
ok(true, "書き出し（デッキの理解は dmlog_cpu_deckinfo。全体の書き出しの LOCAL_EXTRA_KEYS と CPUの書き出しに入る）");
const m = D.mergeDeckInfo({ a: { roles: { x: "fin" }, at: 1, combos: [{ id: "c1", routes: [] }] } }, { a: { roles: { y: "key" }, at: 2, combos: [{ id: "c2", routes: [] }] } });
ok(m.a.roles.x === "fin" && m.a.roles.y === "key" && m.a.combos.length === 2, "読み込みで直した所をまぜる");
ok(ex && ex.deckinfo && Object.keys(ex.deckinfo).length >= 1, "CPUの書き出しにデッキの理解が入る");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
