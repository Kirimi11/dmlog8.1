// 対戦後の振り返り（担当 cpurl。2026-12-22）：node tools/cpu-review-test.mjs
// ターンごとの盤面と考えを残す・対戦の区切り・話し合い（なぜ？は考えを答え、アドバイスは教える）・あとで答えるにためる・まとめて答える／消す
import "./cpu-rl/common.mjs";
const R = await import(new URL("../src/cpuReview.js", import.meta.url).href);
const A = await import(new URL("../src/cpuAim.js", import.meta.url).href);
const C = await import(new URL("../src/cpu.js", import.meta.url).href);
let fail = 0;
const ok = (c, m) => {
  console.log((c ? "OK  " : "NG  ") + m);
  if (!c) fail++;
};
["dmlog_cpu_prof", "dmlog_cpu_chat", R.REVIEW_KEY, A.THINK_KEY, R.REVIEW_ON].forEach((k) => localStorage.removeItem(k));
const snap = (t) => ({ t, hand: [{ n: "A", k: 2 }, { n: "B", k: 5 }], mana: t, free: t, bz: t > 1 ? [{ n: "X", p: 3000, tap: false }] : [], ob: [], sh: 5, osh: 5 });
R.reviewNote(1, "charge", "B", {}, snap(1));
R.reviewNote(1, "use", "X", {}, snap(2));
R.reviewNote(1, "atk", "X", {}, snap(2));
A.recordThink({ g: "1", t: 2, kind: "aim", aim: { k: "build", text: "準備する", why: "序盤", plan: ["マナを伸ばす"] } });
A.recordThink({ g: "1", t: 2, kind: "atk", cands: [{ label: "攻撃", rate: 48 }, { label: "攻撃しない", rate: 55 }], pick: "攻撃しない" });
let G = R.latestReview();
ok(G && G.turns.length === 2 && G.turns[1].snap.hand.length === 2 && G.turns[1].acts.length === 2, "ターンごとに、その時の盤面（手札など）とした事を残す");
const fin = R.reviewFinish(false);
ok(fin.end && fin.cpuWin === true, "対戦の終わりに勝ち負けをつける");
R.reviewNote(1, "end", "", {}, snap(2));
ok(R.loadReviews().length === 1, "終わったすぐあとの CPU の記録は同じ対戦に入る");
R.reviewNote(2, "charge", "A", {}, snap(1));
ok(R.loadReviews().length === 2, "次の対戦は別の振り返り");
const th = R.thinkOf(fin);
ok((th[2] || []).length === 2, "その対戦のターンごとの考え（狙い・候補と勝率）を読む");
const T = fin.turns[1];
ok(/2ターン目/.test(R.turnText(fin, T, th[2])) && /手札《A》《B》/.test(R.turnText(fin, T, th[2])) && /狙い：準備する/.test(R.turnText(fin, T, th[2])), "話し合い用の短いまとめ：" + R.turnText(fin, T, th[2]));
const why = C.discussTurn(fin, T, th[2], "なんで攻撃したの？", { noAi: true });
ok(/準備する/.test(why) && /攻撃しない 55%/.test(why), "「なぜ？」はそのターンの考えを答える");
const adv = C.discussTurn(fin, T, th[2], "ここは状況見て殴るリスクとメリットを比べて", { noAi: true });
ok(/リスクとメリット/.test(adv), "アドバイスは教える（チャットと同じ読み方）");
ok(C.loadChat().some((x) => x.kind === "info" && /（振り返り）2ターン目/.test(x.q)), "どのターンの話かをチャットの流れに残す（Gemini の読み直しにも渡る）");
// 振り返りの画面（チャットとは別）：あとで振り返る・まとめて答える・選んで消す・全部消す
ok(C.stockReview(fin) && R.reviewOf(fin.id).stock, "振り返りを「あとで」にためる（チャットのあとで答えるとは別）");
ok(!C.listLater().some((x) => x.q && x.q.kind === "review"), "チャットの「あとで答える」には入らない");
const rep2 = C.answerReviews([fin.id], "序盤は状況見て殴るか決めて", { noAi: true });
ok(/リスクとメリット/.test(rep2) && R.reviewOf(fin.id).done && !R.reviewOf(fin.id).stock, "選んだ振り返りにまとめて答える：教えとして覚え、話したにする");
const ids2 = R.loadReviews().map((g) => g.id);
ok(R.dropReviews([ids2[0]]) === 1 && R.loadReviews().length === ids2.length - 1, "選んで消す");
ok(R.dropAllReviews() >= 1 && R.loadReviews().length === 0, "全部消す");
// チャットの「あとで答える」：まとめて答える・全部消す
C.askCpu({ kind: "cpufb", qk: "x1", keys: [C.ALL_ME], q: "CPUの動きはどうだった？" });
C.stockOpenChat();
ok(C.answerManyLater(C.listLater().map((x) => x.id), "よかった") >= 1, "あとで答える：選んだものにまとめて答える");
C.askCpu({ kind: "cpufb", qk: "x2", keys: [C.ALL_ME], q: "CPUの攻撃はどうだった？" });
C.stockOpenChat();
ok(C.dropAllLater() >= 1 && C.listLater().length === 0, "あとで答える：全部消す");
ok(R.reviewOn() && !R.setReviewOn(false) && !R.reviewOn(), "振り返りのオンオフ");
console.log(fail ? `NG ${fail}` : "ALL OK");
process.exit(fail ? 1 : 0);
