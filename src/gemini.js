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

// 新しいモデルを優先し、使えない場合は次の候補に自動で切り替える
export const GEMINI_MODELS = ["gemini-3.8-flash", "gemini-2.5-flash"];
let geminiWorkingModel = null;

// parts: Gemini の parts の配列（画像は { inline_data: { mime_type, data } }、文は { text }）。
// 失敗したときの Error には status（HTTPの番号）が付く。
export async function callGemini(apiKey, parts, maxTokens = 800, extraConfig = {}) {
  const models = geminiWorkingModel
    ? [geminiWorkingModel, ...GEMINI_MODELS.filter((m) => m !== geminiWorkingModel)]
    : GEMINI_MODELS;
  let lastError = null;
  for (const model of models) {
    // thinkingConfig が新モデルで受け付けられない場合に備え、外した設定でも一度試す
    const configs = [{ maxOutputTokens: maxTokens, ...extraConfig }];
    if (extraConfig && extraConfig.thinkingConfig) {
      const { thinkingConfig, ...rest } = extraConfig;
      configs.push({ maxOutputTokens: maxTokens, ...rest });
    }
    for (const generationConfig of configs) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts }], generationConfig }),
        }
      );
      let data = null;
      try {
        data = await res.json();
      } catch {
        // 本文が JSON でないときは、下でエラーにする
      }
      if (res.status === 429) {
        await bumpGeminiUsage(true);
      } else if (res.status !== 404) {
        await bumpGeminiUsage(false);
      }
      if (res.ok) {
        geminiWorkingModel = model;
        return (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
      }
      lastError = new Error(data?.error?.message || "Gemini API error");
      lastError.status = res.status;
      const msg = String(data?.error?.message || "");
      const modelUnavailable = res.status === 404 || /no longer available|not found|not supported/i.test(msg);
      if (modelUnavailable) break; // 次のモデルへ
      if (res.status !== 400 || /api key/i.test(msg)) throw lastError; // 認証・制限エラーなどは切り替えても直らない
    }
  }
  throw lastError || new Error("Gemini API error");
}

export function callGeminiVision(apiKey, base64Image, mimeType, promptText, maxTokens = 800, extraConfig = {}) {
  return callGemini(
    apiKey,
    [{ inline_data: { mime_type: mimeType, data: base64Image } }, { text: promptText }],
    maxTokens,
    extraConfig
  );
}
