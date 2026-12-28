// カードの呼び名（略称）→ 正式名（src/cardNick.js）と、チャットでの聞き返し（cpuTalk.js の nickGate）：node tools/card-nick-test.mjs
// ①通じる呼び名 ②デッキ・場面を優先 ③迷う時は聞き返す ④カードの話ではない言葉 ⑤聞き返しの答えを覚える・直す ⑥Gemini に正式名で渡り、正式名で覚える
import { readFileSync } from "node:fs";
const { lookup } = await import("./cpu-rl/common.mjs");
const N = await import("../src/cardNick.js");
const T = await import("../src/cpuTalk.js");
const C = await import("../src/cpu.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const json = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const list = json("../public/cards.json");
const db = { list, races: [...new Set(list.flatMap((c) => [c, ...(c.b || [])]).flatMap((f) => f.r || []))], types: [...new Set(list.map((c) => c.t))], abilities: [] };
// 環境デッキは毎週変わるので、テストでは決まった並びを使う
const env = ["ジョギラゴン＆ジョニー 〜Jの旅路〜", "ジョギメラゴン＆メラビート 〜Jの焔舞〜", "メラベンチャー・ザ・ジョニー", "ジョリー・ザ・ジョニー Final", "Dr.富士山ッピング", "PP-「P」", "単騎連射 マグナム", "キャディ・ビートル", "ハンプティ・ルピア", "キユリのASMラジオ", "烈しき切札 ドギラゴン逆", "轟く邪道 レッドゾーン", "CRY-S-MAX ジャオウガ", "終来王鬼 ジャオウガ", "鬼黒皇グレイテスト・ジャオウガ", "武将利と威嚇命の決断", "楯教の求道者 ザゼ・ゼーン", "創世竜 Drache der'Zen", "グレートブルーの海幻", "禁断英雄 モモキングダムX", "カレイコの黒像"];
N.setNickEnv(env);
const go = (t, deck = [], recent = []) => N.resolveNick(t, { db, deck, recent, nick: {} });
const names = (r) => r.hits.map((h) => h.n).join("＋");

ok(N.NICKS.every(([, n]) => list.some((c) => c.n === n)), "呼び名の表の正式名は、全部カードデータにある");

// ---- ① 通じる ----
[
  ["pppで止めて", "PP-「P」"],
  ["ＰＰ－「Ｐ」を出す", "PP-「P」"],
  ["旅路を出したい", "ジョギラゴン＆ジョニー 〜Jの旅路〜"],
  ["手札の旅路は残して", "ジョギラゴン＆ジョニー 〜Jの旅路〜"],
  ["jの旅路からリソースを稼ぐ", "ジョギラゴン＆ジョニー 〜Jの旅路〜"],
  ["メラベンチャーから旅路に革命チェンジ", "メラベンチャー・ザ・ジョニー＋ジョギラゴン＆ジョニー 〜Jの旅路〜"],
  ["焔舞で殴って", "ジョギメラゴン＆メラビート 〜Jの焔舞〜"],
  ["ザゼゼーンはマナに置かないで", "楯教の求道者 ザゼ・ゼーン"],
  ["ざぜぜーんを出す", "楯教の求道者 ザゼ・ゼーン"],
  ["キャディを2ターン目に出して", "キャディ・ビートル"],
  ["キャディビートルは早めに使って", "キャディ・ビートル"],
  ["フジアマッピングが来たら除去して", "Dr.富士山ッピング"],
  ["富士山ッピングでブースト", "Dr.富士山ッピング"],
  ["デドダムでマナを伸ばす", "天災 デドダム"],
  ["ﾃﾞﾄﾞﾀﾞﾑを使う", "天災 デドダム"],
  ["カリスマックスで殴る", "CRY-S-MAX ジャオウガ"],
  ["グレートブルーのビジョンを下に入れて", "グレートブルーの海幻"],
  ["創世竜を先に出して", "創世竜 Drache der'Zen"],
  ["ドラサイを撃つ", "ドラゴンズ・サイン"],
  ["アルスパでドロー", "アルカディア・スパーク"],
  ["インコピは残して", "アシステスト・インコッピ"],
  ["7777777を唱えて", "7777777"],
].forEach(([t, n]) => ok(names(go(t)) === n, `「${t}」→《${n}》`));
let r = go("旅路を出して、マグナムはマナに");
ok(r.text === "《ジョギラゴン＆ジョニー 〜Jの旅路〜》を出して、《単騎連射 マグナム》はマナに", "文の中の呼び名だけが正式名になる");

// ---- ② デッキ・場面を優先 ----
const D = ["龍后凰翔クイーン・ルピア", "ハンプティ・ルピア", "マジシャン・ルピア", "真気楼と誠偽感の決断", "天地命動 バラギアラ／輪廻暴冥", "幽傀 マグナム", "キユリのASMラジオ", "アシステスト・インコッピ"];
ok(names(go("バラギアラを残す", D)) === "天地命動 バラギアラ" && go("バラギアラを残す", D).hits[0].c === "天地命動 バラギアラ／輪廻暴冥", "何枚もある名前は、いまのデッキのカード");
ok(names(go("マグナムを出す", D)) === "幽傀 マグナム" && names(go("マグナムを出す")) === "単騎連射 マグナム", "デッキにあればそのカード、なければ環境デッキのカード");
ok(names(go("決断を撃つ", D)) === "真気楼と誠偽感の決断", "「決断を撃つ」はデッキの《〜の決断》");
ok(names(go("クイーンを出す", D)) === "龍后凰翔クイーン・ルピア", "名前の途中の言葉でも、デッキのカードならわかる");
ok(names(go("ラジオから出したら強い", D)) === "キユリのASMラジオ", "「ラジオから出す」はデッキの《〜ラジオ》");
ok(names(go("輪廻暴冥を唱えて", D)) === "輪廻暴冥", "ツインパクトの呪文の面だけでもわかる");
ok(names(go("バラギアラを残す", [], ["天地命動 バラギアラ／輪廻暴冥"])) === "天地命動 バラギアラ", "さっき話したカードも優先する");
ok(!go("ルピアは早めに", D).ask && !go("ルピアは早めに", D).hits.length, "3枚以上の仲間の呼び方は、そのデッキのその仲間ぜんぶの話のまま");

// ---- ③ 迷う ----
r = go("ジャオウガを出す");
ok(r.ask && r.ask.src === "ジャオウガ" && r.ask.opts.length === 3 && !r.hits.length, "環境デッキに何枚もある「ジャオウガ」は、3枚まで見せて聞く");
r = go("ジャオウガで殴る", ["CRY-S-MAX ジャオウガ", "CRYMAX ジャオウガ"]);
ok(r.ask && r.ask.opts.map((x) => x.n).join() === "CRY-S-MAX ジャオウガ,CRYMAX ジャオウガ", "デッキに2枚あれば、その2枚から聞く");
ok(!!go("ジョニーは残して").ask, "「ジョニー」は聞く");
ok(!go("ボルシャックを出す").ask && !go("ボルシャックを出す").hits.length, "何十枚もある仲間の名前は、聞かずにそのまま");

// ---- ④ カードの話ではない ----
[
  "勝利への長い旅路だった", "旅路に出る", "人生の旅路を楽しむ", "その決断は正しい", "大きな決断をした", "もっと攻めて", "序盤はマナを伸ばす", "相手のシールドが2枚以下なら全員で攻撃", "手札が少ない時はドローを優先",
  "ブロッカーを残して守って", "タイミングを見て攻撃して", "メモリーが足りない", "そのプランのほうが強い", "逆転を狙って", "リソースを稼いでから殴る", "質問は1回の対戦で3つまで", "革命チェンジを使って", "ジョーカーズ相手は早めに除去",
  "希望を捨てないで攻撃", "データを見て決めて", "マックスまで展開して", "次のターンにとどめを刺せるなら攻撃", "カイザーみたいに強い", "カットインする",
].forEach((t) => {
  const x = go(t);
  ok(!x.hits.length && !x.ask && x.text === t, `「${t}」はカードにしない`);
});
ok(!go("勝利への長い旅路だった", env).hits.length && !go("その決断は正しい", D).hits.length, "デッキにそのカードがあっても、カードを扱う言い方でなければカードにしない");

// ---- ⑤ 聞き返しを覚える ----
const KEYS = ["dmlog_cpu_prof", "dmlog_cpu_chat", "dmlog_cpu_lessons", "dmlog_cpu_deckinfo", "dmlog_cpu_nick", "dmlog_cpu_nick_pend"];
const reset = () => KEYS.forEach((k) => localStorage.removeItem(k));
reset();
const log = [];
const ans = { reply: "いいね、早めに動けるのは大きい。", lessons: [{ say: "序盤に使う", cond: [], lean: [{ a: "use", v: 2, f: { names: ["終来王鬼 ジャオウガ"] } }] }] };
const ai = { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, parts) => (log.push(parts[0].text), JSON.stringify(ans)) };
const o = { keys: [], cards: [], card: lookup, db, scene: null, ai };
let m = await T.talkCpu("ジャオウガは早めに出して", o);
ok(/「ジャオウガ」はどのカードのこと/.test(m) && /1\. 《/.test(m) && !log.length, "迷ったら、Gemini に聞く前に聞き返す（回数は増えない）");
const i = N.nickPend().opts.findIndex((x) => x.n === "終来王鬼 ジャオウガ") + 1;
m = await T.talkCpu(String(i), o);
ok(log.length === 1 && log[0].includes("プレイヤーの言葉：「《終来王鬼 ジャオウガ》は早めに出して」") && /《終来王鬼 ジャオウガ》コスト/.test(log[0]), "番号で答えると、さっきの文の続きを正式名とカードの文つきで考える");
ok(/ジャオウガ＝《終来王鬼 ジャオウガ》と受け取ったよ/.test(m), "どのカードと受け取ったかを、返事に正式名で1回出す");
let L = C.loadLes(C.ALL_ME, null, true);
ok(L.length === 1 && L[0].lean[0].f.names[0] === "終来王鬼 ジャオウガ" && L[0].src === "《終来王鬼 ジャオウガ》は早めに出して", "覚えたことは正式名で残る");
ok(C.loadChat().slice(-1)[0].user === String(i), "チャットの自分の言葉は、書いたまま");
m = await T.talkCpu("ジャオウガは残して", o);
ok(log.length === 2 && !/どのカード/.test(m) && log[1].includes("《終来王鬼 ジャオウガ》は残して"), "次からは聞かない");
m = await T.talkCpu("ジャオウガは《CRY-S-MAX ジャオウガ》のこと", o);
ok(log.length === 2 && /呼び名を直して覚えたよ/.test(m) && N.loadNick()[N.fold("ジャオウガ")].n[0] === "CRY-S-MAX ジャオウガ", "「〜は《…》のこと」で呼び名を直せる（Gemini は使わない）");
ok(C.loadLes(C.ALL_ME, null, true)[0].lean[0].f.names[0] === "終来王鬼 ジャオウガ", "呼び名を直しても、前に覚えたことは変えない");
N.dropNick("ジャオウガ");
await T.talkCpu("ジャオウガは残して", o);
m = await T.talkCpu(N.NOT_CARD, o);
ok(log.length === 3 && log[2].includes("プレイヤーの言葉：「ジャオウガは残して」") && !N.loadNick()[N.fold("ジャオウガ")].n.length, "「カードの話じゃない」も覚える");
reset();
await T.talkCpu("ジャオウガは残して", o);
await T.talkCpu("デドダム", o);
ok(N.loadNick()[N.fold("ジャオウガ")].n[0] === "天災 デドダム", "候補にないカードの名前を書いて答えてもよい");
reset();
await T.talkCpu("ジャオウガは残して", o);
const n0 = log.length;
await T.talkCpu("もっと攻めて", o);
ok(log.length === n0 + 1 && log[n0].includes("「もっと攻めて」") && !!N.nickPend(), "答えずに別のことを言ったら、そちらを読む（聞き返しは残る）");

await T.talkCpu("2", o);
ok(!N.loadNick()[N.fold("ジャオウガ")], "別の話のあとの数字だけの文は、聞き返しの答えと読まない");

// ---- ⑥ 全体 ----
reset();
m = await T.talkCpu("pppは早めに", o);
ok(/ppp＝《PP-「P」》と受け取ったよ/.test(m) && /のこと」と送ってね/.test(m), "略称で話すと、正式名と直し方を返す");
m = await T.talkCpu("旅路は残して", o);
ok(/旅路＝《ジョギラゴン＆ジョニー 〜Jの旅路〜》/.test(m) && !/のこと」と送ってね/.test(m), "直し方の案内は1回だけ");
m = await T.talkCpu("《PP-「P」》は早めに", o);
ok(!/受け取ったよ/.test(m), "正式名で書いた時は、何も足さない");
const none = { ...o, ai: { readKey: async () => "" } };
reset();
m = await T.talkCpu("キャディは早めに使って", { ...none, cards: ["キャディ・ビートル"] });
ok(m === "" && C.loadChat()[0].hold && C.loadChat()[0].ft === "《キャディ・ビートル》は早めに使って", "Gemini が使えない時も、正式名に直した文で返事待ちに残る");
const g = T.nickGate("旅路はどう使う？", o);
ok(C.askAboutCpu(g.text, { keys: [], cards: g.cards, nick: g, noAi: true }) && C.loadChat().slice(-1)[0].user === "旅路はどう使う？", "覚えていることを聞く時も通じる（自分の言葉は書いたまま）");
const dk = await T.talkDeck(["キャディ・ビートル", "単騎連射 マグナム"], "2ターン目にキャディを出す", none);
ok(dk.hold && !dk.reply && C.loadChat().slice(-1)[0].ft === "2ターン目に《キャディ・ビートル》を出す" && C.loadChat().slice(-1)[0].deck.length === 2, "デッキの動き方の欄でも、正式名の文で返事待ちに残る");
reset();
ok((await T.talkCpu("もっと攻めて", { ...o, db: null })) && T.nickGate("キャディを出す", { cards: ["キャディ・ビートル"], db: null }).text === "《キャディ・ビートル》を出す", "カードデータを読む前でも、デッキのカードの呼び名はわかる");
const t0 = performance.now();
for (let k = 0; k < 50; k++) go("旅路とキャディを出して、相手のシールドが2枚以下なら全員で攻撃", D);
ok((performance.now() - t0) / 50 < 60, "1つの文を読むのは一瞬");

console.log(ng ? `NG ${ng}件` : "全部 OK");
process.exit(ng ? 1 : 0);
