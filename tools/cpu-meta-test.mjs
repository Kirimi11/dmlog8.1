// メタカードの読み取り・相手の使用度・刺さり度と、CPUの判断（pickUse・pickCharge）への効き（src/cpuMeta.js）
// node tools/cpu-meta-test.mjs
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const { rowsOf, findCard } = await import(new URL("./cpu-cards.mjs", import.meta.url).href);
const M = await import(new URL("../src/cpuMeta.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
Math.random = () => 0.5;
const ks = (n) => M.classifyMeta(findCard(n)).map((m) => m.k);
// ①メタの読み取り（主なカード）
const WANT = [
  ["光神龍スペル・デル・フィン", ["spell"]],
  ["封魔ゴーゴンシャック", ["spell"]],
  ["音精 ラフルル", ["spell"]],
  ["異端流し オニカマス", ["free", "nonhand"]],
  ["制御の翼 オリオティス", ["free"]],
  ["デスマッチ・ビートル", ["free"]],
  ["ベイB セガーレ", ["free"]],
  ["ポクチンちん", ["free", "grave"]],
  ["とこしえの超人", ["nonhand"]],
  ["洗脳センノー", ["nonhand"]],
  ["若き大長老 アプル", ["grave", "mana"]],
  ["地封龍 ギャイア", ["cip"]],
  ["サイコメトラー ヤミカバチ", ["draw"]],
  ["呪紋の化身", ["shield"]],
  ["時の法皇 ミラダンテXII", ["summon"]],
  ["アルカディアス・モモキング", ["spell", "sa"]],
  ["聖魔連結王 ドルファディロム", ["mono"]],
  ["閃光龍覇 デコローズ", ["psy"]],
];
WANT.forEach(([n, w]) => {
  const k = ks(n);
  ok(findCard(n) && w.every((x) => k.includes(x)), `${n}：${w.join("・")}（読み取り：${k.join("・") || "なし"}）`);
});
ok(M.classifyMeta(findCard("アルカディアス・モモキング")).find((m) => m.k === "spell").f.civNot === "光", "モモキング：光ではない呪文だけ止める");
// メタではないカード（除去・ドロー・自分の制限）はメタにしない
["ゼンメツー・スクラッパー", "天災 デドダム", "ガイアール・カイザー", "Dの牢閣 メメント守神宮", "ボルシャック・ドギラゴン", "光波の守護者テルス・ルース", "龍V王 Q.E.D."].forEach((n) => ok(findCard(n) && !ks(n).length, `${n}：メタではない（${ks(n).join("・") || "なし"}）`));
// 2026-12-23：《キャディ・ビートル》は踏み倒しメタ（相手のターン中、マナより重いクリーチャーをマナへ。dmwiki でも踏み倒しメタとして採用）。tools/cpu-lesson-test.mjs で確かめる
ok(M.classifyMeta(findCard("音精 ラフルル"))[0].w < 1, "ラフルル（そのターンだけ）は、ずっと止めるメタより弱い");
// ②相手の使用度：呪文の多いデッキ・クリーチャーの多いデッキ
const QED = [["我竜塔第七層 ハッスル・キャッスル", 4], ["天災 デドダム", 4], ["龍V王 Q.E.D.", 4], ["真気楼と誠偽感の決断", 4], ["怪盗妖精カサブランカ／「信じていたのに裏切られるなんて！」", 3], ["鎧亜目邪王類 デス＝ヴェルムート", 3], ["ブレイン・スラッシュ", 2], ["五郎丸コミュニケーション", 1], ["ディメンジョン・ゲート", 1], ["深淵の逆転撃", 2], ["完璧団長 オーパーツ銃", 2], ["鬼ヶ覇覇覇 ジャオウガ", 2], ["邪爪の魔法陣", 1], ["ポジトロン・サイン", 1], ["魔天降臨", 1], ["Disアイ・チョイス", 1], ["目的不明の作戦", 1], ["天命龍装 ホーリーエンド／ナウ・オア・ネバー", 1], ["時の法皇 ミラダンテXII", 1], ["ペテンズ・ゲート", 1]];
const JAI = [["水上第九院 シャコガイル", 1], ["完璧団長 オーパーツ銃", 1], ["終の怒流牙 ドルゲユキムラ", 1], ["銀河竜 ゴルファンタジスタ", 2], ["超重竜 ゴルファンタジスタ", 4], ["爆翠月 アカネ", 1], ["チアスペース アカネ", 4], ["五番龍 レイクポーチャー ParZero", 3], ["チアスカーレット アカネ", 2], ["我竜塔第七層 ハッスル・キャッスル", 4], ["アシステスト・シネラリア", 4], ["同期の妖精／ド浮きの動悸", 4], ["キャディ・ビートル", 4], ["洗打の妖精", 2], ["とこしえの超人", 3]];
const RED = [["轟く侵略 レッドゾーン", 4], ["熱湯グレンニャー", 4], ["凶戦士ブレイズ・クロー", 4], ["一撃奪取 トップギア", 4], ["蒼き団長 ドギラゴン剣", 4], ["禁断の轟速 レッドゾーンX", 4], ["音速 ガトリング", 4], ["轟速 ザ・レッド", 4], ["ボルシャック・ドギラゴン", 4], ["百万超邪 クロスファイア", 4]];
const opp = (list) => rowsOf(list).filter((x) => x.c);
const uQ = M.oppUsage(opp(QED));
const uJ = M.oppUsage(opp(JAI));
const uR = M.oppUsage(opp(RED));
console.log("   使用度 qed:", JSON.stringify(uQ));
console.log("   使用度 赤:", JSON.stringify(uR));
ok(uQ.spell > 0.7 && uQ.spell > uJ.spell && uQ.spell > uR.spell, `呪文：qed ${uQ.spell} > ジャイ ${uJ.spell}・赤 ${uR.spell}`);
ok(uR.free > uQ.free && uR.free >= 0.5, `踏み倒し（侵略・革命チェンジ）：赤 ${uR.free} > qed ${uQ.free}`);
ok(uR.sa > 0.5 && uR.sa > uQ.sa, `速攻：赤 ${uR.sa} > qed ${uQ.sa}`);
ok(uJ.cip > 0.3, `出た時：ジャイ ${uJ.cip}`);
// ③刺さり度
const MYD = rowsOf([["光神龍スペル・デル・フィン", 2], ["異端流し オニカマス", 4], ["封魔ゴーゴンシャック", 2], ["ボルシャック・ドギラゴン", 4], ["天災 デドダム", 4]]);
const hQ = M.metaHits(MYD, opp(QED));
const hR = M.metaHits(MYD, opp(RED));
ok(hQ.cards["光神龍スペル・デル・フィン"].hit >= M.HIT_ON && hR.cards["光神龍スペル・デル・フィン"].hit < hQ.cards["光神龍スペル・デル・フィン"].hit, `スペル・デル・フィン：呪文の多い相手 ${hQ.cards["光神龍スペル・デル・フィン"].hit} ＞ 赤 ${hR.cards["光神龍スペル・デル・フィン"].hit}`);
ok(hR.cards["異端流し オニカマス"].hit >= M.HIT_ON && hR.cards["異端流し オニカマス"].hit > hQ.cards["異端流し オニカマス"].hit, `オニカマス：踏み倒しの多い相手（赤）${hR.cards["異端流し オニカマス"].hit} ＞ qed ${hQ.cards["異端流し オニカマス"].hit}`);
ok(!hQ.cards["ボルシャック・ドギラゴン"], "メタでないカードは刺さり度なし");
ok(/呪文/.test(hQ.cards["光神龍スペル・デル・フィン"].why), `理由：${hQ.cards["光神龍スペル・デル・フィン"].why}`);
// 見えたカードだけ・デッキの読み（確からしさ）で合わせる
const lookup = (n) => findCard(n);
const ctxSeen = M.metaCtx(MYD, ["ブレイン・スラッシュ", "真気楼と誠偽感の決断", "深淵の逆転撃", "天災 デドダム"], [], 0, lookup, "見えたカード4枚");
ok(ctxSeen && ctxSeen.cards["封魔ゴーゴンシャック"].hit >= M.HIT_ON, `見えたカード（呪文3枚）だけでも、呪文メタが刺さる（${ctxSeen && ctxSeen.cards["封魔ゴーゴンシャック"].hit}）`);
const ctxPred = M.metaCtx(MYD, ["轟く侵略 レッドゾーン"], QED.map(([n, q]) => ({ n, q })), 0.9, lookup);
ok(ctxPred.cards["光神龍スペル・デル・フィン"].hit >= M.HIT_ON, "デッキの読み（呪文の多いデッキ、確からしさ90%）で呪文メタが刺さる");
ok(M.metaCtx(MYD, [], [], 0, lookup) === null, "相手のことが何もわからなければ判断しない");
// predDeckOf：記録のデッキリスト（[名前, 枚数, メインか]）・見えたカード
const prof = { a: { dl: [["龍V王 Q.E.D.", 4, 1], ["超次元ガード・ホール", 1, 0]], seenCards: {} }, b: { seenCards: { "ブレイン・スラッシュ": 1 }, use: { "ブレイン・スラッシュ": { c: 3, t: 6 } } } };
ok(M.predDeckOf({ prof: "a", type: "x", conf: 1 }, prof).length === 1, "記録のデッキリストから（超次元は入れない）");
ok(M.predDeckOf({ prof: "b", type: "x", conf: 1 }, prof)[0].q === 4, "デッキリストがなければ見えたカードと使った数");
// ④CPUの判断：pickUse・pickCharge
const card = (id, n, cost, tags = { creature: 1 }) => ({ id, n, cost, tags, civ: [], playable: true });
const hand = [card(1, "光神龍スペル・デル・フィン", 7), card(2, "ボルシャック・ドギラゴン", 7)];
const base = { turn: 7, mana: 7, free: 7, hand: 4 };
let cntMeta = 0, cntNo = 0;
let seed = 7;
Math.random = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
for (let i = 0; i < 20; i++) {
  if (C.pickUse(hand, null, 7, [], { ...base, meta: hQ }).n === "光神龍スペル・デル・フィン") cntMeta++;
  if (C.pickUse(hand, null, 7, [], { ...base, meta: hR }).n === "光神龍スペル・デル・フィン") cntNo++;
}
Math.random = () => 0.5;
ok(cntMeta === 20, `呪文の多い相手には、同じコストならメタカードを先に出す（${cntMeta}/20）`);
ok(cntNo < 20, `刺さらない相手には、メタカードを特に先にしない（${cntNo}/20）`);
const ch = [card(1, "封魔ゴーゴンシャック", 4), card(2, "天災 デドダム", 3), card(3, "ボルシャック・ドギラゴン", 7)];
const cx = { turn: 2, mana: 1, free: 1, hand: 5 };
ok(C.pickCharge(ch, null, 2, { ...cx, meta: hR }) && C.rankCharge(ch, null, 2, { ...cx, meta: hQ }).find((x) => x.c.n === "封魔ゴーゴンシャック").s < C.rankCharge(ch, null, 2, { ...cx, meta: hR }).find((x) => x.c.n === "封魔ゴーゴンシャック").s, "刺さる相手には、メタカードをマナに置きにくく");
ok(C.pickCharge(ch, null, 2, { ...cx, meta: hQ }).n !== "封魔ゴーゴンシャック", "呪文の多い相手：《ゴーゴンシャック》はマナに置かない");
const ch2 = [card(1, "封魔ゴーゴンシャック", 4), card(2, "天災 デドダム", 3)];
const noHit = M.metaHits(MYD, opp(RED));
ok(noHit.cards["封魔ゴーゴンシャック"].hit < M.HIT_LOW, `赤には《ゴーゴンシャック》は刺さらない（${noHit.cards["封魔ゴーゴンシャック"].hit}）`);
ok(C.pickCharge(ch2, null, 2, { ...cx, meta: noHit }).n === "封魔ゴーゴンシャック", "刺さらない相手：メタカードはふつうのカードとしてマナに置いてよい");
// 教えた内容が先：「《ゴーゴンシャック》はマナに置いて」と教えたら、刺さる相手でもマナに置く
const pfCtx = { ...cx, meta: hQ, pol: [{ id: "t", act: { card: { "封魔ゴーゴンシャック": "mana" } }, conds: [] }] };
const pf = C.policyNow(null, pfCtx);
if (pf.card && pf.card["封魔ゴーゴンシャック"] === "mana") ok(C.pickCharge(ch2, null, 2, pfCtx).n === "封魔ゴーゴンシャック", "教えた方針（マナに置く）がメタの判断より先");
else ok(M.metaTaught({ card: { "封魔ゴーゴンシャック": "mana" } }, [], "封魔ゴーゴンシャック") && M.metaChargeFx(hQ, { n: "封魔ゴーゴンシャック" }, "", true) === 0, "教えた方針があるカードにはメタの判断を効かせない");
ok(M.metaTaught(null, [{ card: { n: "封魔ゴーゴンシャック" } }], "封魔ゴーゴンシャック"), "覚えた例があるカードも、教えた内容が先");
// 2枚以上の刺さるメタカード：効果が重なる（コスト増）なら2枚とも残す。重ならないなら1枚はマナでよい。マナが少なくほかに置けるカードがなければマナ優先
ok(hQ.cards["封魔ゴーゴンシャック"].stack && !hQ.cards["光神龍スペル・デル・フィン"].stack, "ゴーゴンシャック（コスト増）は重なる・スペル・デル・フィン（唱えられない）は重ならない");
{
  const dupOf = (h) => h.map((x) => ({ ...x, dup: h.filter((y) => y.n === x.n).length - 1 }));
  const g2 = dupOf([card(1, "封魔ゴーゴンシャック", 3), card(2, "封魔ゴーゴンシャック", 3), card(3, "天災 デドダム", 3), card(4, "ボルシャック・ドラゴン", 7)]);
  let n = 0;
  for (let i = 0; i < 20; i++) if (C.pickCharge(g2, null, 3, { turn: 3, mana: 3, free: 3, hand: 4, meta: hQ }).n === "封魔ゴーゴンシャック") n++;
  ok(n === 0, `重なるメタ2枚：2枚とも残して、ほかのカードをマナに（ゴーゴンを置いた回数 ${n}/20）`);
  const s2 = dupOf([card(1, "光神龍スペル・デル・フィン", 9), card(2, "光神龍スペル・デル・フィン", 9), card(3, "天災 デドダム", 3)]);
  const rs = C.rankCharge(s2, null, 3, { turn: 3, mana: 3, free: 3, hand: 3, meta: hQ });
  const rs1 = C.rankCharge(s2.slice(0, 1).map((x) => ({ ...x, dup: 0 })).concat(s2[2]), null, 3, { turn: 3, mana: 3, free: 3, hand: 2, meta: hQ });
  ok(rs.find((x) => x.c.n === "光神龍スペル・デル・フィン").s > rs1.find((x) => x.c.n === "光神龍スペル・デル・フィン").s, "重ならないメタ2枚：1枚だけのときより置きやすい（今までどおり重なった分）");
  const g3 = dupOf([card(1, "封魔ゴーゴンシャック", 3), card(2, "封魔ゴーゴンシャック", 3)]);
  ok(C.pickCharge(g3, null, 2, { turn: 2, mana: 1, free: 1, hand: 2, meta: hQ }).n === "封魔ゴーゴンシャック", "マナが少なくほかに置けるカードがない：マナを優先（1枚置く）");
  const g4 = dupOf([card(1, "封魔ゴーゴンシャック", 3), card(2, "封魔ゴーゴンシャック", 3), card(3, "光神龍スペル・デル・フィン", 9)]);
  const f4 = M.metaChargeFx(hQ, g4[0], "", false, g4, { mana: 2 });
  ok(f4 === -6 * hQ.cards["封魔ゴーゴンシャック"].hit, "マナ2枚以下でほかも刺さるメタだけ：重なる分の上乗せはしない");
  ok(M.metaRole(hQ, "封魔ゴーゴンシャック") === "fin" && M.metaRole(hQ, "光神龍スペル・デル・フィン") === "key", "計画：重なるメタは全部残す（切り札と同じ）・重ならないメタは大事なカード");
}
// 計画：刺さるメタカードは使う予定・マナに置かない役わり
ok(M.metaRole(hQ, "封魔ゴーゴンシャック") && M.metaRole(hR, "封魔ゴーゴンシャック") === "", "計画：刺さるときだけ大事なカード");
ok(M.metaWant(hQ, { x: 3 }, 4)["封魔ゴーゴンシャック"] === 4 && M.metaWant(hQ, { x: 3 }, 4).x === 3, "計画：刺さるメタカードは今のターンの予定に（前の予定はそのまま）");
// ⑤説明：ログ・チャット
ok(/相手は呪文.*《光神龍スペル・デル・フィン》を先に出す/.test(M.metaLogText(hQ, "光神龍スペル・デル・フィン")), "ログ：" + M.metaLogText(hQ, "光神龍スペル・デル・フィン"));
ok(M.metaLogText(hR, "封魔ゴーゴンシャック") === "", "刺さらないときはログを出さない");
ok(/まだ相手のカードを見ていない/.test(M.metaAnswer("このメタは刺さる？")), "チャット：まだ相手を見ていない");
M.saveMeta(hQ, 4, { game: "1" });
M.saveMeta(hQ, 5, { game: "1", used: { n: "光神龍スペル・デル・フィン", turn: 5, why: hQ.cards["光神龍スペル・デル・フィン"].why } });
const a1 = M.metaAnswer("なぜ《スペル・デル・フィン》を出した？");
ok(/5ターン目.*呪文/.test(a1), "チャット：なぜ出した？→ " + a1.split("\n")[0]);
const a2 = M.metaAnswer("このメタは刺さる？");
ok(/相手の動き：.*呪文/.test(a2) && /スペル・デル・フィン/.test(a2), "チャット：このメタは刺さる？→ " + a2.split("\n").slice(0, 2).join(" / "));
ok(M.metaAnswer("なぜ《ボルシャック・ドギラゴン》を出した？") === "", "メタでないカードの「なぜ出した？」は、ほかの答えに任せる");
ok(/メタカード.*見ていない/.test(M.metaAnswer("《ボルシャック・ドギラゴン》は刺さる？", ["ボルシャック・ドギラゴン"])), "メタでないカードの「刺さる？」");
ok(/スペル・デル・フィン/.test(C.askAboutCpu("このメタは刺さる？", { keys: [] })), "askAboutCpu からも答える");
ok(M.metaAnswer("なぜなら《スペル・デル・フィン》を早く出したいから") === "", "「なぜなら〜」（答えの文）は質問にしない");
ok(M.metaAnswer("次はどう動く予定？") === "", "ほかの質問には答えない（計画の答えに任せる）");
M.saveMeta(hQ, 6, { game: "2" });
ok(!(M.loadMeta().used || []).length, "次の対戦では、出したカードの記録をリセット");
// デッキの画面
const dl = M.deckMetaList(MYD);
ok(dl.list.length === 3 && dl.list[0].hit >= M.HIT_ON && dl.usage, `デッキの画面：メタカード${dl.list.length}枚・相手の動き「${dl.usage}」`);
// 全カード：分類が多すぎない（効果文のあるカードのうち）
const { readFileSync } = await import("node:fs");
const all = JSON.parse(readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const n = all.filter((c) => findCard(c.n) && M.classifyMeta(findCard(c.n)).length).length;
ok(n > 200 && n < 600, `全カード：メタカード ${n}枚`);
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
