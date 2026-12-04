// AIでカードを読み取る（Vercel のサーバー関数）。
// 必要な環境変数: ANTHROPIC_API_KEY。任意: SCAN_PASSCODE（設定すると合言葉が一致したときだけ使える）
import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-opus-5-5";

const WHOLE_SCHEMA = {
  type: "object",
  properties: {
    cards: {
      type: "array",
      items: {
        type: "object",
        properties: { name: { type: "string" }, count: { type: "integer" } },
        required: ["name", "count"],
        additionalProperties: false,
      },
    },
  },
  required: ["cards"],
  additionalProperties: false,
};

const CELLS_SCHEMA = {
  type: "object",
  properties: {
    cells: {
      type: "array",
      items: {
        type: "object",
        properties: { index: { type: "integer" }, name: { type: "string" } },
        required: ["index", "name"],
        additionalProperties: false,
      },
    },
  },
  required: ["cells"],
  additionalProperties: false,
};

const RULES = `カード名のルール:
- カードに印刷されている正式なカード名を書く。ふりがな（ルビ）は含めない。
- ツインパクト（上下2つの名前があるカード）は「上の名前／下の名前」と全角スラッシュでつなぐ。
- 文字が読めないカードは推測で作らず、name を空文字にする。`;

function dataUrlToImage(url) {
  const m = /^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/.exec(url || "");
  if (!m) return null;
  return { type: "image", source: { type: "base64", media_type: m[1], data: m[2] } };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "method" });
    return;
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(503).json({ error: "no_key" });
    return;
  }
  const pass = process.env.SCAN_PASSCODE;
  if (pass && req.headers["x-scan-passcode"] !== pass) {
    res.status(401).json({ error: "passcode" });
    return;
  }
  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};

  let content;
  let schema;
  if (body.mode === "cells") {
    const cells = Array.isArray(body.cells) ? body.cells.slice(0, 60) : [];
    if (!cells.length) {
      res.status(400).json({ error: "no_cells" });
      return;
    }
    content = [];
    cells.forEach((c, i) => {
      const im = dataUrlToImage(c.image);
      if (!im) return;
      const hint = Array.isArray(c.hints) && c.hints.length ? `（絵柄が近い候補: ${c.hints.slice(0, 4).join(" / ")}）` : "";
      content.push({ type: "text", text: `画像 ${i}${hint}` }, im);
    });
    content.push({
      type: "text",
      text: `上の各画像はデュエル・マスターズのカード1枚を切り出したものです。画像ごとにカード名を読み取り、index（画像の番号）と name を返してください。候補は絵柄が近いだけの参考で、正しいとは限りません。印刷された名前を優先してください。\n${RULES}`,
    });
    schema = CELLS_SCHEMA;
  } else {
    const im = dataUrlToImage(body.image);
    if (!im) {
      res.status(400).json({ error: "no_image" });
      return;
    }
    content = [
      im,
      {
        type: "text",
        text: `この画像はデュエル・マスターズのデッキ（デッキ作成サイトのスクリーンショット、または机に並べたカードの写真など）です。写っているカードをすべて読み取り、カード名と枚数を返してください。
- 同じカードが複数枚写っていれば、その枚数を数える。「×4」「4枚」などの表記があればその数を使う。
- 重なって一部しか見えないカードも、名前が読めれば数に入れる。
- 同じカード名は1行にまとめる。
${RULES}`,
      },
    ];
    schema = WHOLE_SCHEMA;
  }

  const client = new Anthropic();
  try {
    const msg = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema } },
      messages: [{ role: "user", content }],
    });
    if (msg.stop_reason === "refusal") {
      res.status(422).json({ error: "refusal" });
      return;
    }
    const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    res.status(200).json(JSON.parse(text));
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) res.status(503).json({ error: "bad_key" });
    else if (e instanceof Anthropic.RateLimitError) res.status(429).json({ error: "rate_limit" });
    else if (e instanceof Anthropic.APIError) res.status(502).json({ error: "api", status: e.status });
    else res.status(500).json({ error: "server" });
  }
}
