// プレイの用語集（src/termBook.js）とネットの俗称（src/nickWeb.js）：node tools/term-book-test.mjs
// ①データの形 ②用語が活用していても見つかる・ふつうの言葉から読まない ③本人の言葉が先 ④俗称→正式名 ⑤取りちがえない ⑥Gemini に意味が渡る・回数は増えない
import { readFileSync } from "node:fs";
const { lookup } = await import("./cpu-rl/common.mjs");
const B = await import("../src/termBook.js");
const N = await import("../src/cardNick.js");
const { WEB_NICKS } = await import("../src/nickWeb.js");
const T = await import("../src/cpuTalk.js");
const { teachPrompt } = await import("../src/build/buildTeach.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK  " : "NG  ") + m), c || ng++);
const list = JSON.parse(readFileSync(new URL("../public/cards.json", import.meta.url), "utf8"));
const db = { list, races: [...new Set(list.flatMap((c) => [c, ...(c.b || [])]).flatMap((f) => f.r || []))], types: [...new Set(list.map((c) => c.t))], abilities: [] };
const env = ["ジョギラゴン＆ジョニー 〜Jの旅路〜", "ジョギメラゴン＆メラビート 〜Jの焔舞〜", "PP-「P」", "単騎連射 マグナム", "キャディ・ビートル", "ハンプティ・ルピア", "烈しき切札 ドギラゴン逆", "CRY-S-MAX ジャオウガ", "鬼核アトム・ジャオウガ"];
N.setNickEnv(env);
const go = (t, deck = [], nick = {}) => N.resolveNick(t, { db, deck, recent: [], nick });
const names = (r) => r.hits.map((h) => h.n).join("＋");
const ts = (t, own) => B.termsIn(t, own).map((x) => x.t).join();
const words = (t) => [t[0], ...t[1].split(" ")].filter(Boolean);

// ---- ① データ ----
ok(B.TERMS.every((t) => t.length === 6 && t[0] && t[2] && t[3] && t[4] && t[5]), `用語${B.TERMS.length}語は、意味・例・分類・出どころが全部ある`);
const all = B.TERMS.flatMap(words).map((w) => w.normalize("NFKC").toLowerCase());
ok(new Set(all).size === all.length, "同じ書き方が2つの用語にない");
const miss = B.TERMS.flatMap((t) => [...words(t), t[3]].filter((w) => !(w === "点" ? B.termsIn("2点") : B.termsIn(w)).some((x) => x.t === t[0])));
ok(!miss.length, "どの用語も、ほかの書き方と例の文から見つかる" + (miss.length ? "：" + miss.join("、") : ""));
const cards = new Set(list.map((c) => c.n));
const full = new Set(list.flatMap((c) => [c.n, ...c.n.split("／")]).map(N.fold));
ok(WEB_NICKS.every(([, n]) => cards.has(n)), `俗称${new Set(WEB_NICKS.map((x) => x[0])).size}個の正式名は、全部カードデータにある`);
ok(WEB_NICKS.every(([a]) => a.length >= 2 && !full.has(N.fold(a))), "本物のカード名と同じ俗称・1文字の俗称はない");
const tw = new Set(all.map(N.fold));
ok(WEB_NICKS.every(([a]) => !tw.has(N.fold(a))), "用語と俗称がぶつからない");

// ---- ② 用語 ----
[
  ["ハイパー化させて歩かなかったの？", "歩く"], ["ここで歩いて", "歩く"], ["中途半端にはシールド刻まない方がいいよ", "刻む"], ["1点だけ刻んでも薄い", "打点,刻む"], ["次のターンに走れるなら手札をガメて", "走る,溜める"],
  ["トリガーを踏んでも逆リーサルにならない", "踏む,逆リーサル"], ["面を取ってから顔を殴る", "面処理,顔,殴る"], ["盾を詰めて受からない盤面にする", "盾,詰める,受かる,面"], ["ジャスキルだからケアして", "ジャスキル,ケア"], ["ピピハンで抜いてから捲った", "ピーピングハンデス,捲る"],
  ["アナカラー相手はハンデスをケア", "アナカラー,ハンデス,ケア"], ["5cはビマナ", "5C,ビマナ"], ["受けが薄いのに2点通す", "受け,打点"], ["面が弱い", "面"], ["盾落ちしてるかも", "盾落ち"],
].forEach(([t, w]) => ok(ts(t) === w, `「${t}」→ ${w}${ts(t) === w ? "" : "（いまは " + ts(t) + "）"}`));
["アドバンスのデッキ", "メタルのカード", "画面が止まる", "対面を見る", "板前さん", "ロックマン", "この時点で勝ち", "笑顔で", "場面を見て決める", "《ケア・レス》を出す", "ありがとう、またね", "受け取り方がちがう", "攻撃を受けた", "良い点は多い", "マグニーの下の面を使う", "読み込みが遅い", "面倒だね"].forEach((t) => ok(ts(t) === "", `「${t}」からは用語を読まない${ts(t) ? "（いまは " + ts(t) + "）" : ""}`));
ok(B.termOf("歩く").m === "攻撃する" && B.termOf("刻んで").t === "刻む" && B.termOf("ガメる").t === "溜める" && !B.termOf("ありがとう"), "1つの言葉を引ける（活用・別の書き方でも）");

// ---- ③ 本人が教えた言葉 ----
ok(ts("歩いてから刻む", [{ w: "歩く", to: "マナに置く" }]) === "刻む" && ts("ガメて", [{ w: "溜める", to: "x" }]) === "", "本人が教えた言葉の意味は、用語集から出さない（本人が先）");
ok(B.termText("ありがとう") === "" && B.termText(B.TERMS.map((t) => t[3]).join("。")).split("／").length === 8, "用語がなければ何も渡さない。多くても8つまで");

// ---- ④ 俗称 ----
[
  ["ドギバスを出す", "蒼き団長 ドギラゴン剣"], ["生姜で殴る", "勝利のガイアール・カイザー"], ["クラジャを出す", "CRYMAX ジャオウガ"], ["モルネクが強い", "超戦龍覇 モルト NEXT"], ["ピラフを撃つ", "ピクシー・ライフ"], ["天門を唱える", "ヘブンズ・ゲート"], ["墳墓を撃つ", "天使と悪魔の墳墓"],
  ["赤いデドダムを出す", "Disノメノン"], ["デドダムを出す", "天災 デドダム"], ["黒いベガスを残して", "ルピア＆ガ：ナテハ"], ["白ギアラを使う", "天地命動 バラギアラ／輪廻暴聖"], ["手札の醤油は残す", "勝利のリュウセイ・カイザー"], ["《ととと》を撃つ", "月と破壊と魔王と天使"], ["とこしえを置く", "とこしえの超人"],
].forEach(([t, n]) => ok(names(go(t)) === n, `「${t}」→《${n}》${names(go(t)) === n ? "" : "（いまは " + names(go(t)) + "）"}`));
let r = go("赤ジョリーを出す");
ok(r.ask && r.ask.opts.map((x) => x.n).join() === "ジョリー・ザ・ジョニー Joe,メラビート・ザ・ジョニー", "2枚を指す俗称は、どちらかを聞く");
ok(names(go("赤ジョリーを出す", ["メラビート・ザ・ジョニー"])) === "メラビート・ザ・ジョニー", "片方だけがデッキにあれば、そのカード");
ok(names(go("団長を出す", ["完璧団長 オーパーツ銃"])) === "完璧団長 オーパーツ銃", "いまのデッキのカードの名前に入っている言葉は、デッキのカードが先");
ok(names(go("生姜を出す", [], { [N.fold("生姜")]: { s: "生姜", n: ["天災 デドダム"] } })) === "天災 デドダム" && !go("生姜を出す", [], { [N.fold("生姜")]: { s: "生姜", n: [] } }).hits.length, "本人が覚えさせた呼び名・「カードの話じゃない」が先");
localStorage.removeItem(N.NICK_KEY);
ok(N.nickNames("ドギバス")[0] === "蒼き団長 ドギラゴン剣" && N.nickNames("赤ジョリー").length === 2 && N.nickNames("ppp")[0] === "PP-「P」", "カード検索でも、俗称で正式名が引ける");
N.learnNick("ドギバス", ["天災 デドダム"]);
ok(N.nickNames("ドギバス").join() === "天災 デドダム", "検索でも、本人が覚えさせた物だけになる");
localStorage.removeItem(N.NICK_KEY);

// ---- ⑤ 取りちがえない ----
[
  "王様みたいに強い", "実家に帰る", "紳士的に話す", "ピラフを食べたい", "団長さんと話した", "キャベツが好き", "爆破して除去する", "ドヤ顔で殴る", "姫路の大会", "怖い犬がいる公園", "天門橋を渡る", "墳墓ケアで置かない", "プリンで止める", "スーサイドで動く", "チェインがつながる", "ピーピングしてから攻める", "シータのデッキを使う", "アンタッチャブル持ちは選べない",
].forEach((t) => ok(!go(t).hits.length && !go(t).ask, `「${t}」はカードにしない${names(go(t)) ? "（いまは " + names(go(t)) + "）" : ""}`));
const bad = B.TERMS.flatMap((t) => [t[3], ...words(t).map((w) => w + "で勝つ")]).filter((t) => go(t).hits.length || go(t).ask);
ok(!bad.length, "用語の例の文を、カードの名前と読まない" + (bad.length ? "：" + bad.join("、") : ""));
ok(names(go("プリンを出す", ["勝利のプリンプリン"])) === "勝利のプリンプリン", "いまのデッキにそのカードがあれば、カードと読む");

// ---- ⑥ Gemini に渡る ----
["dmlog_cpu_prof", "dmlog_cpu_chat", "dmlog_cpu_lessons", "dmlog_cpu_nick", "dmlog_cpu_nick_pend"].forEach((k) => localStorage.removeItem(k));
const log = [];
const ai = { readKey: async () => "k", readUsage: async () => ({ count: 0 }), call: async (k, p) => (log.push(p[0].text), JSON.stringify({ reply: "そうだね。", lessons: [] })) };
const o = { keys: [], cards: [], card: lookup, db, scene: null, ai };
let m = await T.talkCpu("ドギバスで歩いてから盾を刻むのはどう？", o);
ok(log.length === 1 && log[0].includes("歩く＝攻撃する") && log[0].includes("刻む＝") && log[0].includes("《蒼き団長 ドギラゴン剣》で歩いて") && /どう動くかの決まりではない/.test(log[0]), "1回のお願いの中に、用語の意味と正式名が入る（回数は増えない）");
ok(/ドギバス＝《蒼き団長 ドギラゴン剣》と受け取ったよ/.test(m), "どのカードと受け取ったかを返事に書く");
await T.talkCpu("もっと早く動きたい", o);
ok(log.length === 2 && !log[1].includes("プレイの用語の意味"), "用語のない文には、何も足さない");
ok(teachPrompt("受けを増やしてウィニーをケアしたい", {}).includes("ウィニー＝") && !teachPrompt("4枚ずつ入れて", {}).includes("プレイの用語の意味"), "デッキを一緒に組むチャットにも、同じ用語が渡る");
const t0 = performance.now();
for (let i = 0; i < 50; i++) (B.termsIn("旅路を出して、相手のシールドが2枚以下なら全員で歩く"), go("旅路とキャディを出して、相手のシールドが2枚以下なら全員で攻撃"));
ok((performance.now() - t0) / 50 < 60, `1つの文を読むのは一瞬（${((performance.now() - t0) / 50).toFixed(1)}ミリ秒）`);

console.log(ng ? `NG ${ng}件` : "全部 OK");
process.exit(ng ? 1 : 0);
