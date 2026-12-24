// Gemini の共通の呼び方（src/gemini.js）：混雑・回数の上限・時間切れ・受け付けない設定・切れた答えの時のやり直しと切り替え（Gemini はにせもの）
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => (mem[k] = String(v)) };
const G = await import("../src/gemini.js");
let ng = 0;
const ok = (c, m) => (console.log((c ? "OK " : "NG ") + m), c || ng++);
const R = (status, body) => ({ ok: status === 200, status, json: async () => body });
const good = (text = "はい", finishReason = "STOP") => R(200, { candidates: [{ content: { parts: [{ text: "考え中", thought: true }, { text }] }, finishReason }] });
const bad = (status, message, details) => R(status, { error: { code: status, message, details } });
const BUSY = () => bad(503, "This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.");
const DAY = () => bad(429, "You exceeded your current quota", [{ violations: [{ quotaId: "GenerateRequestsPerDayPerProjectPerModel-FreeTier" }] }, { retryDelay: "33s" }]);
const MIN = (s) => bad(429, "You exceeded your current quota", [{ violations: [{ quotaId: "GenerateRequestsPerMinutePerProjectPerModel-FreeTier" }] }, { retryDelay: s }]);
const [A, B, C] = G.GEMINI_MODELS;
// plan(model, 何回目, 送った中身) → 返事。→ { out か err, log, waits, notes }
async function run(plan, opts = {}, extra = {}, keep = false) {
  if (!keep) {
    G.resetGeminiState();
    Object.keys(mem).forEach((k) => delete mem[k]);
  }
  const log = [];
  const waits = [];
  const notes = [];
  const r = { log, waits, notes };
  try {
    r.out = await G.callGemini("k", [{ text: "x" }], 100, extra, {
      fetch: async (url, o) => {
        const m = url.match(/models\/([^:]+):/)[1];
        const body = JSON.parse(o.body);
        log.push(m);
        return plan(m, log.filter((x) => x === m).length, body, log.length);
      },
      sleep: async (ms) => waits.push(ms),
      onRetry: (x) => notes.push(x),
      ...opts,
    });
  } catch (e) {
    r.err = e;
  }
  return r;
}
let r = await run((m, n) => (n < 3 ? BUSY() : good()));
ok(r.out === "はい" && r.log.join() === [A, A, A].join() && r.waits[0] >= 1500 && r.waits[1] >= 4000, "混雑（503）は間をあけて3回まで同じモデルで試す");
ok(r.notes.map((x) => x.n + x.kind).join() === "2busy,3busy" && (await G.readGeminiUsage()).count === 1, "やり直しを画面に知らせる・断られた分は回数に数えない");
r = await run((m) => (m === A ? BUSY() : good("別")));
ok(r.out === "別" && r.log.join() === [A, A, A, B].join() && r.notes[2].next, "3回だめなら次のモデルに切り替える");
r = await run(() => good(), {}, {}, true);
ok(r.log.join() === B, "少しの間は、うまくいったモデルから試す");
r = await run(BUSY);
ok(r.err && r.err.kind === "busy" && r.log.length === 7 && !/[a-z]{5}/.test(r.err.message.replace("Gemini", "")) && /high demand/.test(r.err.raw), `どれも混雑：日本語の理由だけ出す（${r.err && r.err.message}）`);
r = await run((m) => (m === A ? DAY() : good()));
ok(r.out === "はい" && r.log.join() === [A, B].join() && !(await G.readGeminiUsage()).exhausted, "今日の回数を使い切ったモデルは待たずに次へ（使い切りの印はまだ付けない）");
r = await run(() => good(), {}, {}, true);
ok(!r.log.includes(A), "使い切ったモデルは、その日はもう試さない");
r = await run(DAY);
ok(r.err.kind === "quota" && r.log.length === 3 && (await G.readGeminiUsage()).exhausted, "全部のモデルで使い切ったら、今日の上限として記録する");
r = await run((m, n) => (n === 1 ? MIN("3s") : good()));
ok(r.out && r.log.join() === [A, A].join() && r.waits[0] >= 3000, "短い時間の使いすぎは、言われた秒数だけ待つ");
r = await run((m) => (m === A ? MIN("40s") : good()));
ok(r.out && r.log.join() === [A, B].join() && !r.waits.length, "長く待つよう言われたら、待たずに次のモデル");
r = await run((m, n, b) => (b.generationConfig.thinkingConfig ? bad(400, "Thinking level is not supported for this model.") : good()));
ok(r.out && r.log.join() === [A, A].join(), "考える設定が通らない（400）時は、外して同じモデルで試す");
const seen = {};
r = await run((m, n, b) => ((seen[m] = b.generationConfig), m === C ? good() : bad(404, "not found")), {}, { thinkingConfig: { thinkingBudget: 0 } });
ok(seen[A].thinkingConfig.thinkingLevel === "low" && seen[C].thinkingConfig.thinkingLevel === "minimal" && !JSON.stringify(seen).includes("thinkingBudget") && seen[A].maxOutputTokens === 4100, "3系には thinkingBudget を送らず、出力の枠にゆとりを足す");
r = await run((m) => (m === A ? good('{"decks":[', "MAX_TOKENS") : good("全部")));
ok(r.out === "全部" && r.log.join() === [A, B].join(), "途中で切れた答えは、次のモデルで読み直す");
r = await run(() => good("ここまで", "MAX_TOKENS"));
ok(r.out === "ここまで", "全部切れたら、読めたぶんを返す");
r = await run((m) => (m === A ? new Promise(() => {}) : good()), { timeout: 30 });
ok(r.out && r.log.join() === [A, B].join() && r.notes[0].kind === "timeout", "返事がない時は時間で切って次のモデル");
r = await run(() => new Promise(() => {}), { budgetMs: 40 });
ok(r.err.kind === "timeout" && r.log.length === 1, "全体の時間を決めたら、それを越えてやり直さない");
r = await run(() => bad(400, "API key not valid. Please pass a valid API key."));
ok(r.err.kind === "key" && r.log.length === 1, "キーがちがう時はすぐ知らせる");
r = await run(() => bad(400, "User location is not supported for the API use."));
ok(r.err.kind === "location" && r.log.length === 1, "使えない地域の時はすぐ知らせる");
r = await run(() => { throw new TypeError("Failed to fetch"); });
ok(r.err.kind === "net" && r.log.join() === [A, A, A].join(), "通信できない時は3回まで");
r = await run(() => R(200, { promptFeedback: { blockReason: "OTHER" } }));
ok(r.err.kind === "blocked", "答えを断られた時の理由");
ok(G.geminiErrText(new SyntaxError("Unexpected token")) === G.GEMINI_ERR.shape && !/token/.test(G.geminiErrText(new Error("Bad token"))), "英語のエラー文は画面に出さない");
console.log(ng ? `NG ${ng}` : "すべてOK");
process.exit(ng ? 1 : 0);
