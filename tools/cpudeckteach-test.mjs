// デッキごとにCPUへ動き方を文で教える（cpuDeckTeach.js）：デッキの teach に入り、そのデッキ（似たデッキ・CPU用に直したデッキ）を使う時だけ効く
// node tools/cpudeckteach-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const { rowsOf } = await import(new URL("./cpu-cards.mjs", import.meta.url).href);
const D = await import(new URL("../src/cpuDeck.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
const T = await import(new URL("../src/cpuDeckTeach.js", import.meta.url).href);
const { cardAttrs } = await import(new URL("../src/cpuAnswer.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
const JAI = [["水上第九院 シャコガイル", 1], ["完璧団長 オーパーツ銃", 1], ["終の怒流牙 ドルゲユキムラ", 1], ["銀河竜 ゴルファンタジスタ", 2], ["超重竜 ゴルファンタジスタ", 4], ["爆翠月 アカネ", 1], ["チアスペース アカネ", 4], ["五番龍 レイクポーチャー ParZero", 3], ["チアスカーレット アカネ", 2], ["我竜塔第七層 ハッスル・キャッスル", 4], ["アシステスト・シネラリア", 4], ["同期の妖精／ド浮きの動悸", 4], ["キャディ・ビートル", 4], ["洗打の妖精", 2], ["とこしえの超人", 3]];
const HIB = [["逆転の影ガレック", 1], ["守護すぎる守護 鋼鉄", 1], ["孤高の決闘", 2], ["百鬼の邪王門", 4], ["暗黒鎧 ダースシスK", 4], ["覇王の前線基地 ブラック・エクスプロード", 4], ["邪爪の魔法陣", 2], ["宝魂剣と獄門盾の決断", 4], ["鬼ヶ伝双 VSジャオウガ", 2], ["魔獣星樹ギガゲドー", 4], ["緊急再誕", 1], ["月を閉じ込めたヒバナ", 3], ["オア：ナテハ", 2], ["ルピア＆ガ：ナテハ", 2], ["冥土人形アカイブ・ヤップップ", 2], ["ナゾの光・リリアング", 2]];
const rows = rowsOf(JAI);
const names = rows.map((r) => r.n);
const attr = (n) => cardAttrs((rows.find((r) => r.n === n) || {}).c, n);
const profBefore = JSON.stringify(Object.keys(C.loadProfiles()));

// 1) 予定のターン（こみいった文）
const r1 = T.teachDeck(names, "3ターン目にキャディ・ビートルを出す", { attr });
console.log("   返事：" + r1.reply.replace(/\n/g, " / "));
ok(/わかった/.test(r1.reply) && /3ターン目/.test(r1.reply), "「わかった：〜3ターン目〜」と返す");
let du = D.understandDeck(rows);
ok(du.want["キャディ・ビートル"] === 3, "デッキの理解に、3ターン目にキャディ・ビートル");
ok(!du.safe.includes("キャディ・ビートル"), "予定のカードは「マナに置いてもよいカード」に入れない");
ok(!(D.loadDeckInfo()[du.key].want || {})["キャディ・ビートル"], "チャットで直した所（want）ではなく、教えた文（teach）に入る");
ok(JSON.stringify(Object.keys(C.loadProfiles())) === profBefore && !C.loadProfiles()[T.TMP_KEY], "記録（プロフィール）は増えない（一時の記録は消す）");
// CPUがこのデッキの時：3ターン目はキャディ・ビートルを使う
const cands = [{ id: 1, n: "キャディ・ビートル", cost: 3, tags: { creature: 1 } }, { id: 2, n: "チアスペース アカネ", cost: 3, tags: { creature: 1 } }, { id: 3, n: "アシステスト・シネラリア", cost: 3, tags: { creature: 1 } }];
const pick = (dctx) => C.pickUse(cands, null, 3, [], { turn: 3, mana: 3, hand: 5, shield: 5, oshield: 5, deck: dctx });
ok(pick(D.deckCtx(du)).n === "キャディ・ビートル", "このデッキのCPUは3ターン目に《キャディ・ビートル》を使う");
// 予定のカード（1枚）は、そのターンより前にマナに置かない
{
  const hand = [{ id: 1, n: "キャディ・ビートル", cost: 3, tags: { creature: 1 } }, { id: 2, n: "チアスペース アカネ", cost: 3, tags: { creature: 1 } }];
  ok(C.pickCharge(hand, null, 2, { turn: 2, mana: 1, deck: D.deckCtx(du) }).n === "チアスペース アカネ", "2ターン目：予定の《キャディ・ビートル》はマナに置かない");
}
// 別のデッキ（ヒバナ）には効かない
const hdu = D.understandDeck(rowsOf(HIB));
ok(!hdu.want["キャディ・ビートル"] && !(hdu.teach || []).length, "ほかのデッキには効かない");

// 2) 方針（カード名なし）
const r2 = T.teachDeck(names, "相手のシールドが2枚以下なら全員で攻撃", { attr });
console.log("   返事：" + r2.reply.replace(/\n/g, " / "));
ok(/わかった/.test(r2.reply), "方針も「わかった」");
du = D.understandDeck(rows);
const dc = D.deckCtx(du);
ok(dc.pol.length >= 1, "deckCtx に方針（pol）が入る");
ok(C.policyNow(null, { pol: [], deck: dc, turn: 5, oshield: 2 }).all === true, "シールド2枚の時は全員で攻撃（このデッキだけ）");
ok(C.policyNow(null, { pol: [], deck: dc, turn: 5, oshield: 5 }).all === false, "シールド5枚の時は条件に合わない");
ok(C.policyNow(null, { pol: [], deck: D.deckCtx(hdu), turn: 5, oshield: 2 }).all === false, "ほかのデッキでは効かない");
ok(C.aggression(null, { pol: [], deck: dc, turn: 5, oshield: 2 }) === 1, "攻撃する気の強さにも効く");

// 3) カードの役わり（ふつうの文）→ 例と役わり
const r3 = T.teachDeck(names, "超重竜 ゴルファンタジスタは切り札", { attr });
console.log("   返事：" + r3.reply.replace(/\n/g, " / "));
du = D.understandDeck(rows);
ok(du.roles["超重竜 ゴルファンタジスタ"] === "fin", "切り札の役わり");
ok(D.deckCtx(du).ex.length >= 1, "覚えた例（ex）も deckCtx に入る");

// 4) 読めない文は正直に
const r4 = T.teachDeck(names, "ふにゃふにゃもごもご", { attr });
console.log("   返事：" + (r4.reply || "").replace(/\n/g, " / "));
ok(!/^わかった/.test(r4.reply || "") && /よくわからなかった/.test(r4.reply || ""), "読めない文は「よくわからなかった」と正直に言う");

// 5) あいまいな文 → こういう意味かな？
const r5 = T.teachDeck(names, "もっと賢く戦って", { attr });
console.log("   返事：" + (r5.reply || "").replace(/\n/g, " / ") + " guess=" + r5.guess.length);
if (r5.guess.length) {
  const g = r5.guess[0];
  const msg = T.answerDeckGuess(names, r5.id, g.id, 0);
  ok(/わかった/.test(msg), "こういう意味かな？に答えると方針になる");
  const it = T.listDeckTeach(names).find((x) => x.id === r5.id);
  ok(it && !(it.guess || []).length && (it.pol || []).length >= 1, "答えた読み方がこのデッキの方針に入る");
  ok(!JSON.parse(localStorage.getItem("dmlog_cpu_chat") || "[]").some((x) => x.kind === "guess"), "デッキ欄の質問はチャットに出さない");
  const r6 = T.teachDeck(names, "もっと賢く戦って", { attr });
  ok(!r6.guess.length && /わかった/.test(r6.reply), "同じ言い方は次から聞かずにその意味で読む");
} else ok(false, "こういう意味かな？が出る");

// 6) CPU用に直したデッキ（1枚だけ入れかえ）でも効く
const edited = rowsOf([...JAI.slice(0, -1), ["逆転の影ガレック", 3]]);
const edu = D.understandDeck(edited);
ok(edu.want["キャディ・ビートル"] === 3 && (edu.pol || []).length >= 1, "CPU用に直したデッキでも元のデッキの文が効く");
// 直したデッキにチャットで直した所があっても、元のデッキの文は効く
D.editDeckInfo(edited.map((r) => r.n), { type: "速攻" });
const edu2 = D.understandDeck(edited);
ok(edu2.want["キャディ・ビートル"] === 3 && edu2.type === "速攻", "直したデッキの記録が別にあっても効く");

// 6b) 考え方の文は、全体の考え方を変えず、このデッキだけ
{
  const Pr = await import(new URL("../src/cpuPrinciples.js", import.meta.url).href);
  const before = localStorage.getItem(Pr.PRINC_KEY);
  const r7 = T.teachDeck(names, "序盤はマナを伸ばすのが大事", { attr });
  console.log("   返事：" + r7.reply.replace(/\n/g, " / "));
  ok(localStorage.getItem(Pr.PRINC_KEY) === before, "全体の考え方（dmlog_cpu_princ）は変わらない");
  ok(/このデッキだけ/.test(r7.reply), "返事に「このデッキだけ」");
  const du7 = D.understandDeck(rows);
  ok(((du7.princ || {}).earlyMana || {}).d > 0, "デッキの理解に考え方の強め（earlyMana）");
  const pr = Pr.princCtx("");
  const boost = { n: "x", cost: 2, tags: { boost: 1 } };
  const withDeck = Pr.princFx(pr, "use", boost, { turn: 2, deck: D.deckCtx(du7) });
  const noDeck = Pr.princFx(pr, "use", boost, { turn: 2, deck: D.deckCtx(hdu) });
  ok(withDeck > noDeck, `このデッキの時だけ序盤のマナ加速を強く（${withDeck.toFixed(2)} > ${noDeck.toFixed(2)}）`);
  const r8 = T.teachDeck(names, "3ターン目にキャディ・ビートルを出してから攻めるのが大事", { attr });
  ok(localStorage.getItem(Pr.PRINC_KEY) === before, "こみいった文（learnReason）でも全体の考え方は変わらない");
  T.dropDeckTeach(names, r7.id);
  T.dropDeckTeach(names, r8.id);
  ok(!((D.understandDeck(rows).princ || {}).earlyMana), "消すと考え方の強めも消える");
}
// 7) 一覧・消す
const L = T.listDeckTeach(names);
ok(L.length === 6, `一覧に6つ（${L.length}）`);
T.dropDeckTeach(names, r1.id, L[0].dk);
du = D.understandDeck(rows);
ok(!du.want["キャディ・ビートル"] && T.listDeckTeach(names).length === 5, "消すと効かなくなる");

// 8) 書き出し・読み込み（mergeDeckInfo）：消した分はもどらない・両方の文が残る
const cur = D.loadDeckInfo();
const old = JSON.parse(JSON.stringify(cur));
const k = D.findDeckKey(names, cur);
old[k].teach = [...old[k].teach, { id: "x1", text: "古い端末の文", reply: "", at: 1, pol: [], ex: [] }, { id: r1.id, text: "3ターン目にキャディ・ビートルを出す", at: 1 }];
const m = D.mergeDeckInfo(cur, old);
ok(m[k].teach.some((x) => x.id === "x1"), "ほかの端末の文も残る");
ok(!m[k].teach.some((x) => x.id === r1.id), "消した文は読み込みでもどらない");
const resetK = D.findDeckKey(names);
D.resetDeckInfo(names);
ok((D.loadDeckInfo()[resetK] || {}).teach && D.loadDeckInfo()[resetK].teach.length === 5, "「直した所を元にもどす」でも教えた文は残る");

console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
