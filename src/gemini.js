// Gemini（Google のAI）を呼ぶ共通の部品。キーはユーザーが端末に保存したもの（gemini_api_key）を使う。
// 使用率の画像読み取り・デッキタイプ判定・チャット相談（BattleRecord.jsx）と、スクショからのデッキ読み取り（scan.jsx）で使う。

const store = () =>
  (typeof window !== "undefined" && window.storage) || {
    async get(key) {
      const v = localStorage.getItem(key);
      return v === null ? null : { key, value: v };
    },
    async set(key, value) {
      localStorage.setItem(key, value);
    },
  };

export const GEMINI_KEY_STORAGE = "gemini_api_key";

export async function readGeminiKey() {
  try {
    const res = await store().get(GEMINI_KEY_STORAGE, false);
    return (res && res.value ? String(res.value) : "").trim();
  } catch {
    return "";
  }
}

// Gemini無料枠の1日あたり回数の目安（Googleの1日はアメリカ太平洋時間で区切られる＝日本時間の夕方に切り替わる）
export const GEMINI_USAGE_KEY = "dmlog_gemini_usage";
export const GEMINI_DAILY_LIMIT = 20;
export function geminiDayKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());
}
export async function readGeminiUsage() {
  try {
    const res = await store().get(GEMINI_USAGE_KEY, false);
    const v = res && res.value ? JSON.parse(res.value) : null;
    if (v && v.day === geminiDayKey()) return v;
  } catch {
    // 読めなければ0回として扱う
  }
  return { day: geminiDayKey(), count: 0, exhausted: false };
}
export async function bumpGeminiUsage(exhausted) {
  try {
    const cur = await readGeminiUsage();
    const next = {
      day: cur.day,
      count: exhausted ? Math.max(cur.count, GEMINI_DAILY_LIMIT) : cur.count + 1,
      exhausted: exhausted || cur.exhausted,
    };
    await store().set(GEMINI_USAGE_KEY, JSON.stringify(next), false);
    window.dispatchEvent(new Event("dmlog-gemini-usage"));
  } catch {
    // 回数の記録に失敗しても、AI機能そのものには影響しない
  }
}
// 今日の無料枠を使い切ったか（Googleに断られた・目安の回数に達した）
export async function geminiUsedUp() {
  const u = await readGeminiUsage();
  return !!u.exhausted || u.count >= GEMINI_DAILY_LIMIT;
}

// ---- 呼び方（2026-12-24 作り直し。混雑の 503 を1回で諦めて画像が読めなかった）----
// ・混雑（503 など）・短い時間の使いすぎ・時間切れは、少しずつ間をあけてやり直し、だめなら次のモデルへ自動で切り替える
// ・モデルは上から順。どれも画像を読めて、無料の枠がある（公式の一覧で 2026-12 に確かめた）。回数の上限はモデルごとに別
// ・「考える」分も出力の枠（maxOutputTokens）に数えられるので、考えるのは少なめにし、枠にゆとりを足す
//   （3.8 は考えるのを切れない。thinkingBudget: 0 を送ると 400 になるモデルがあるので、呼ぶ側の thinkingConfig は使わずここで決める）
export const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];
// Google 検索つきは、無料では 2.5-flash-lite だけが使える
export const GEMINI_SEARCH_MODELS = ["gemini-3.8-flash", "gemini-2.5-flash-lite"];
// CPUに教える会話・振り返り・作戦（cpuTalk.js）だけで使う、よく考えるモデル。どれも無料の枠がある（公式の料金表で 2026-12-24 に確かめた）。
// 上から順に試し、混雑・回数の上限なら次へ。画像の読み取りなど、ほかの所は GEMINI_MODELS のまま
export const GEMINI_THINK_MODELS = ["gemini-helium", "gemini-4-hydrogen", "gemini-3.8-flash"];
const THINK_ROOM = 4000;
// level：考える深さ（呼ぶ側が opts.think で "medium" などを選べる。なければ少なめ）
const thinkingFor = (model, level) =>
  /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: level || (/flash-lite/.test(model) ? "minimal" : "low") };

const WAITS_FIRST = [1500, 4000]; // 1つ目のモデル：3回まで
const WAITS_NEXT = [2500]; // 次のモデル：2回まで
const KEEP_MS = 10 * 60 * 1000; // うまくいったモデルを先に使い続ける時間（過ぎたらいちばん良いモデルに戻す）
let working = null; // { model, at }
const dead = new Set(); // もう使えないモデル（この画面を開いている間）
const spent = new Map(); // 今日の無料の回数を使い切ったモデル → 日
export function resetGeminiState() {
  working = null;
  dead.clear();
  spent.clear();
}

// 失敗の種類 → 画面に出す日本語（理由と次にすること）。Error の message はこの文、kind は種類、raw は Gemini の元の文
export const GEMINI_ERR = {
  key: "Gemini の API キーが正しくないか、使えなくなっています。設定の「AI」でキーを確かめてください。",
  location: "いまいる国や地域では Gemini を使えないようです。",
  busy: "Gemini が混み合っています。数分おいてから、もう一度試してください。",
  quota: "Gemini の今日の無料の回数を使い切りました。日本時間の夕方（17時ごろ、夏は16時ごろ）に戻ります。",
  minute: "短い時間に Gemini を使いすぎました。1〜2分おいてから、もう一度試してください。",
  timeout: "Gemini の返事に時間がかかりすぎました。電波の良い所で、もう一度試してください。",
  net: "Gemini と通信できませんでした。電波を確かめて、もう一度試してください。",
  truncated: "Gemini の答えが途中で切れました。もう一度試すか、画像を分けてください。",
  blocked: "Gemini がこの内容には答えられないと返しました。別の画像で試してください。",
  empty: "Gemini の答えが空でした。もう一度試してください。",
  big: "画像が大きすぎて Gemini に送れませんでした。小さい画像（スクリーンショットなど）で試してください。",
  image: "この画像の形式は開けませんでした。スクリーンショットを撮って、それを選んでください。",
  shape: "Gemini の答えの形がくずれていて読めませんでした。もう一度試してください。",
  model: "Gemini の使えるモデルが見つかりませんでした。アプリの直しが要るので、不具合の報告から知らせてください。",
  bad: "Gemini に送った内容が受け付けられませんでした。別の画像で試してください。",
};
const RANK = ["key", "location", "big", "busy", "quota", "minute", "timeout", "net", "truncated", "blocked", "empty", "bad", "model"];
export function geminiError(kind, raw = "", status) {
  const e = new Error(GEMINI_ERR[kind] || GEMINI_ERR.bad);
  e.kind = kind;
  e.raw = String(raw || "").slice(0, 300);
  if (status) e.status = status;
  return e;
}
// どんな失敗でも日本語の文にする（英語のエラー文をそのまま画面に出さない）
export function geminiErrText(e) {
  if (e && e.kind && GEMINI_ERR[e.kind]) return GEMINI_ERR[e.kind];
  if (e instanceof SyntaxError) return GEMINI_ERR.shape;
  const m = String((e && e.message) || "");
  return /[ぁ-んァ-ヶ一-龠]/.test(m) ? m : "読み取りに失敗しました。もう一度試してください。";
}

// 断られた返事 → 種類（wait は「何ミリ秒待って」と言われた時）
function kindOf(status, data) {
  const err = (data && data.error) || {};
  const msg = String(err.message || "");
  const more = JSON.stringify(err.details || []);
  if (status === 429) {
    const w = more.match(/"retryDelay":"([\d.]+)s"/);
    const minute = /PerMinute/i.test(more) && !/PerDay/i.test(more) && !/limit: 0\b/.test(msg);
    return { kind: minute ? "minute" : "quota", wait: w ? +w[1] * 1000 : 0 };
  }
  if (/location is not supported/i.test(msg)) return { kind: "location" };
  if (status === 401 || /api[ _]key/i.test(msg + more)) return { kind: "key" };
  if (status === 404 || /no longer available|is not found|not supported for generateContent/i.test(msg)) return { kind: "model" };
  if (status === 413 || /payload size|too large/i.test(msg)) return { kind: "big" };
  if (status === 403) return { kind: "key" };
  if (status === 408 || status === 504) return { kind: "timeout" };
  if (status >= 500) return { kind: "busy" };
  return { kind: "bad" };
}

// Gemini を呼ぶ（共通）。→ { text, cand, model }。だめなら geminiError を投げる。
// opts：models・tools・fetch・sleep（テスト用）・timeout（1回の長さ）・budgetMs（やり直しも入れた全体の長さ）・
//       onRetry({ kind, n, model, next })：やり直す直前に呼ぶ（n＝何回目か、next＝別のモデルに切り替えた）
export async function geminiRequest(apiKey, parts, maxTokens = 800, extraConfig = {}, opts = {}) {
  const doFetch = opts.fetch || fetch;
  const sleep = opts.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const limit = opts.timeout || 60000;
  const end = Date.now() + (opts.budgetMs || 150000);
  const list = opts.models || GEMINI_MODELS;
  const own = !opts.models && !opts.tools; // 今日の回数の記録は、ふつうの呼び方だけ
  const track = !opts.tools; // 回数を使い切ったモデルを覚えて飛ばす（上限はモデルごとに別）。検索つきは別の枠なので覚えない
  const day = geminiDayKey();
  let models = list.filter((m) => !dead.has(m) && !(track && spent.get(m) === day));
  if (own && working && Date.now() - working.at < KEEP_MS && models.includes(working.model)) models = [working.model, ...models.filter((m) => m !== working.model)];
  const errs = list.filter((m) => track && spent.get(m) === day).map(() => geminiError("quota", "", 429));
  const { thinkingConfig: _ignored, ...extra } = extraConfig || {};
  let partial = null; // 途中で切れた答え（どのモデルでもだめなら、これを返して読めたぶんだけ使ってもらう）
  let n = 1;

  for (let mi = 0; mi < models.length; mi++) {
    const model = models[mi];
    const waits = mi === 0 ? WAITS_FIRST : WAITS_NEXT;
    // 受け付けられない設定（400）があれば、外して試す
    const { responseSchema, ...noSchema } = extra;
    const configs = [{ ...extra, thinkingConfig: thinkingFor(model, opts.think) }, extra, ...(responseSchema ? [noSchema] : [])];
    let ci = 0;
    let wi = 0;
    for (;;) {
      const left = end - Date.now();
      if (left <= 0) break;
      const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
      let timer = null;
      let res = null;
      let data = null;
      let fail = null;
      try {
        const cut = new Promise((_, rej) => {
          timer = setTimeout(() => (rej(geminiError("timeout")), ac && ac.abort()), Math.min(limit, left));
        });
        const go = (async () => {
          const r = await doFetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts }],
              ...(opts.tools ? { tools: opts.tools } : {}),
              generationConfig: { ...configs[ci], maxOutputTokens: maxTokens + THINK_ROOM },
            }),
            ...(ac ? { signal: ac.signal } : {}),
          });
          let j = null;
          try {
            j = await r.json();
          } catch {
            // 本文が JSON でないときは、下でエラーにする
          }
          return [r, j];
        })();
        [res, data] = await Promise.race([go, cut]);
      } catch (e) {
        fail = { kind: e && e.kind === "timeout" ? "timeout" : "net" };
      }
      clearTimeout(timer);

      if (res && res.ok) {
        // よく考えるモデルは、画像の読み取りの回数の目安（GEMINI_DAILY_LIMIT）に数えない（別のモデルの枠なので）
        if (opts.tools || GEMINI_MODELS.includes(model)) await bumpGeminiUsage(false);
        const cand = (data && data.candidates && data.candidates[0]) || {};
        const text = ((cand.content && cand.content.parts) || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
        const why = String(cand.finishReason || "");
        if (text && why !== "MAX_TOKENS") {
          if (own) working = { model, at: working && working.model === model ? working.at : Date.now() };
          return { text, cand, model };
        }
        if (text && (!partial || text.length > partial.text.length)) partial = { text, cand, model };
        if (why === "MAX_TOKENS") fail = { kind: "truncated" };
        else if ((data && data.promptFeedback && data.promptFeedback.blockReason) || /SAFETY|RECITATION|BLOCK|PROHIBITED/.test(why)) fail = { kind: "blocked" };
        else fail = { kind: "empty" };
      } else if (res) {
        fail = kindOf(res.status, data);
      }

      if (res && res.status === 403 && mi > 0) fail.kind = "model"; // このモデルだけ使えない
      const err = geminiError(fail.kind, data && data.error && data.error.message, res && !res.ok ? res.status : undefined);
      errs.push(err);
      if (fail.kind === "key" || fail.kind === "location" || fail.kind === "big") throw err; // モデルを替えても直らない
      if (fail.kind === "model") {
        if (res.status !== 403) dead.add(model);
        break;
      }
      if (fail.kind === "bad") {
        if (++ci < configs.length) continue;
        break;
      }
      if (fail.kind === "quota") {
        if (track) spent.set(model, day);
        break;
      }
      // 混雑・通信・短い時間の使いすぎ：間をあけて同じモデルでもう一度。それ以外（時間切れ・切れた・空）はすぐ次のモデル
      const again = fail.kind === "busy" || fail.kind === "net" || fail.kind === "minute";
      if (!again || wi >= waits.length || (fail.kind === "net" && typeof navigator !== "undefined" && navigator.onLine === false)) break;
      const ms = Math.max(waits[wi++] + Math.random() * 500, fail.wait || 0);
      if (ms > 9000 || Date.now() + ms >= end) break; // 長く待つよう言われたら、待たずに次のモデルへ
      n++;
      if (opts.onRetry) opts.onRetry({ kind: fail.kind, n, model, next: false });
      await sleep(ms);
    }
    const lastKind = errs.length ? errs[errs.length - 1].kind : "";
    if (lastKind === "net" || Date.now() >= end) break; // 通信できない時は、モデルを替えても同じ
    if (mi + 1 < models.length) {
      n++;
      if (opts.onRetry) opts.onRetry({ kind: lastKind, n, model: models[mi + 1], next: true });
    }
  }
  if (own && list.every((m) => dead.has(m) || spent.get(m) === day) && list.some((m) => spent.get(m) === day)) await bumpGeminiUsage(true);
  if (partial) return partial;
  errs.sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind));
  throw errs[0] || geminiError(models.length ? "timeout" : "model");
}

// parts: Gemini の parts の配列（画像は { inline_data: { mime_type, data } }、文は { text }）。→ 答えの文
export async function callGemini(apiKey, parts, maxTokens = 800, extraConfig = {}, opts = {}) {
  return (await geminiRequest(apiKey, parts, maxTokens, extraConfig, opts)).text;
}

export function callGeminiVision(apiKey, base64Image, mimeType, promptText, maxTokens = 800, extraConfig = {}, opts = {}) {
  return callGemini(apiKey, [{ inline_data: { mime_type: mimeType, data: base64Image } }, { text: promptText }], maxTokens, extraConfig, opts);
}
