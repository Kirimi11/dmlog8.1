// ふだんの言い方・あいまいな言い方を方針に読みかえるテスト：node tools/cpu-vague-test.mjs（cpu-policy-test.mjs からも動かす）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)), removeItem: (k) => delete mem[k] };
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.Event = class { constructor(t) { this.type = t; } };
const P = await import(new URL("../src/cpuPolicy.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => { console.log((c ? "OK  " : "NG  ") + m); if (!c) fail++; };
const has = (items, k, v, f) => items.some((x) => x.act.k === k && (v == null || x.act.v === v || x.act.tag === v) && (!f || f(x)));
const cnd = (x, k, op, v) => (x.cond || []).some((c) => c.k === k && c.op === op && c.v === v);
const noCond = (x) => !(x.cond || []).length;
// [文, 確かめ（items, r）, 説明]
const CASES = [
  ["もっとガンガン", (I) => has(I, "atk", "more"), "強気に攻める"],
  ["慎重に", (I) => has(I, "atk", "less"), "攻撃は慎重に"],
  ["様子見して", (I) => has(I, "atk", "less"), "様子見＝慎重"],
  ["早く殴って", (I) => has(I, "atk", "more"), "早く殴る＝強気"],
  ["ブロッカー残して", (I) => has(I, "keepBlk") && !has(I, "use", "blocker"), "ブロッカーは残す（使わない、ではない）"],
  ["トリガーを警戒して", (I) => has(I, "extra"), "トリガー警戒＝打点を多めに"],
  ["除去を優先", (I) => has(I, "use", "removal"), "除去を優先"],
  ["盤面をとって", (I) => has(I, "aim", "cr") && has(I, "use", "removal"), "盤面をとる＝クリーチャーを狙う・除去"],
  ["マナ伸ばして", (I) => has(I, "charge", "more", (x) => cnd(x, "turn", "<=", 3)), "マナを伸ばす＝序盤"],
  ["手札を大事に", (I) => has(I, "hand", "keep"), "手札を残す"],
  ["手札切らさないで", (I) => has(I, "hand", "keep") && has(I, "use", "draw", (x) => cnd(x, "hand", "<=", 2)), "手札を残す＋少ない時はドロー"],
  ["ドロー大事", (I) => has(I, "use", "draw"), "ドローを優先"],
  ["とどめは確実に", (I) => has(I, "extra") && has(I, "atk", "less", (x) => cnd(x, "lethal", "==", 0)), "打点を多めに＋足りない時は慎重"],
  ["打点そろえてから殴って", (I) => has(I, "atk", "less", (x) => cnd(x, "lethal", "==", 0)) && has(I, "atk", "all", (x) => cnd(x, "lethal", "==", 1)), "打点がそろうまで待って全員で"],
  ["リーサルを狙って", (I) => has(I, "lethal"), "とどめ優先"],
  ["ビートダウンだから", (I) => has(I, "atk", "more") && has(I, "use", "small", (x) => cnd(x, "turn", "<=", 3)), "自分がビートダウン＝攻める・序盤は軽いカード"],
  ["コントロールだから", (I) => has(I, "atk", "less") && has(I, "use", "removal"), "自分がコントロール＝慎重・除去"],
  ["全員で殴って", (I) => has(I, "atk", "all", (x) => cnd(x, "lethal", "==", 1)) && has(I, "atk", "all", (x) => cnd(x, "oshield", "<=", 2)), "全員で攻撃＝とどめをさせる時・シールドが少ない時"],
  ["まな伸ばしてがんがんなぐって", (I) => has(I, "charge", "more") && has(I, "atk", "more"), "ひらがな＋2つの教えが続けて"],
  ["相手のしーるどが2枚以下ならぜんいんで殴って", (I) => has(I, "atk", "all", (x) => cnd(x, "oshield", "<=", 2) && x.cond.length === 1), "ひらがなの条件＋全員"],
  ["マナを伸ばしつつ手札も大事にして、ブロッカーは残して", (I) => has(I, "charge", "more") && has(I, "hand", "keep") && has(I, "keepBlk"), "3つまぜた文"],
  ["相手がビートダウンだから守って", (I) => has(I, "atk", "def", (x) => x.cond.some((c) => c.k === "otype" && /ビート/.test(c.v))) && !has(I, "atk", "more"), "相手のタイプの条件（自分のタイプと見分ける）"],
  ["攻撃しすぎ", (I) => has(I, "atk", "less"), "攻撃しすぎ＝慎重に"],
  ["消極的すぎる", (I) => has(I, "atk", "more"), "消極的＝強気に"],
  ["プレイを考える時は先の方までどう言う進め方するかを手札を見ながら考えてその道筋に沿ってプレイして", (I, r) => has(I, "plan", "more", (x) => noCond(x) && !x.loose) && !has(I, "hand") && !r.unknown.length, "ユーザーの文：先読みして計画どおりに（いつも）"],
  ["先を考えて", (I) => has(I, "plan", "more"), "先を考える＝計画"],
  ["計画的に動いて", (I) => has(I, "plan", "more"), "計画的に"],
  ["道筋を立てて", (I) => has(I, "plan", "more"), "道筋を立てる"],
  ["ぶろっかーは残して", (I) => has(I, "keepBlk"), "ひらがなのブロッカー"],
  ["トリガ怖いから余裕もって", (I) => has(I, "extra"), "打ちまちがい（トリガ）"],
  ["いつもマナを伸ばして", (I) => has(I, "charge", "more", noCond), "「いつも」なら条件なし"],
  ["終盤はマナを置かないで", (I) => has(I, "charge", "stop", (x) => cnd(x, "turn", ">=", 7)), "文の条件を優先"],
  ["マナはもう置かないで", (I) => has(I, "charge", "stop", (x) => cnd(x, "mana", ">=", 6)), "マナを置かない＝マナが6枚以上"],
];
CASES.forEach(([t, f, m]) => {
  const r = P.parsePolicy(t);
  const g = f(r.items, r);
  ok(g, `「${t}」→ ${m}`);
  if (!g) console.log("     ", JSON.stringify(r.items.map(P.policyLabel)), r.unknown, r.guesses.length);
  else console.log("      " + r.items.map(P.policyLabel).join(" ／ "));
});
// あいまいな文は「こういう意味かな？」の候補（2〜3個）
const GU = ["焦らないで", "序盤が弱い", "マナのことちゃんとして", "もっと賢く戦って", "相手に合わせて"];
GU.forEach((t) => {
  const r = P.parsePolicy(t);
  const g = r.guesses[0];
  ok(!r.items.length && g && g.opts.length >= 2 && g.opts.length <= 3 && g.opts.every((o) => o.items.length), `「${t}」→ 候補を聞く（${g ? g.opts.map((o) => o.items.map(P.policyLabel).join("＋")).join(" ／ ") : "なし"}）`);
});
ok(!P.parsePolicy("今日はいい天気").guesses.length && P.parsePolicy("今日はいい天気").unknown.length === 1, "何もわからない文はメモだけ");
// 教える → 「こういう意味かな？」 → 選ぶ → 覚える → 次からは聞かない
const K = "相手：テスト";
let rep = C.teachCpu("焦らないで", { keys: [K] });
let chat = JSON.parse(localStorage.getItem("dmlog_cpu_chat") || "[]");
const gq = chat.find((x) => x.kind === "guess" && !x.a);
ok(gq && /こういう意味かな/.test(gq.q) && C.optsOf(gq).length >= 3 && C.optsOf(gq).some((o) => o[0] === "none"), "チャットに候補のボタン＋どれでもない");
const before = C.loadPolicies(K).length;
rep = C.answerCpu(gq.id, "g1");
console.log("   返事:", rep);
ok(/わかった/.test(rep) && C.loadPolicies(K).length > before, "選んだ読み方を方針に");
ok(C.listTaught([K]).policies.some((x) => /攻撃しない/.test(x.label)), "「覚えたこと」に出る（消せる）");
rep = C.teachCpu("焦らないで！", { keys: [K] });
chat = JSON.parse(localStorage.getItem("dmlog_cpu_chat") || "[]");
ok(!chat.some((x) => x.kind === "guess" && !x.a) && /わかった/.test(rep), "同じ言い方は、次から聞かずにその意味で読む");
C.teachCpu("序盤が弱い", { keys: [K] });
chat = JSON.parse(localStorage.getItem("dmlog_cpu_chat") || "[]");
const g2 = chat.find((x) => x.kind === "guess" && !x.a);
rep = C.answerCpu(g2.id, "none");
ok(/メモ/.test(rep) && C.listTaught([K]).memos.some((m) => m.text === "序盤が弱い"), "どれでもない → メモ");
rep = C.teachCpu("ふわっといい感じで", { keys: [K] });
ok(rep.length < 50 && /どう動いてほしい/.test(rep), "読めないときは決まりを推測で作らず、短く聞き返す（2026-12-22 ユーザー指示）：" + rep);
// 計画の質問
ok(/まだ計画/.test(C.planAnswer("どう動く予定？")), "計画がまだない");
localStorage.setItem("dmlog_cpu_plan", JSON.stringify({ turn: 3, text: "計画：3ターン目に《A》", steps: [{ turn: 3, cards: ["A"], mana: 3, charge: "B" }], w: 2 }));
ok(/3ターン目.*《A》/.test(C.planAnswer("どう動く予定？")) && /強め/.test(C.planAnswer("計画は？")), "計画を答える");
ok(C.recallButtons([K]).topics.includes("どう動く予定？"), "「覚えていることを聞く」に計画のボタン");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
