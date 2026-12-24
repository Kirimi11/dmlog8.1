// 持ち主に知らせる共通の部品：解放の6けたのコード（unlock.js）と、不具合の報告（report.js）が使う。
// 報告の知らせ：DISCORD_WEBHOOK_URL → なければ・送れなければ LINE（コード用の所へは送らない）。
// 解放のコード：DISCORD_CODE_WEBHOOK_URL → なければ DISCORD_WEBHOOK_URL → 送れなければ LINE（持ち主が入れなくなるのを防ぐ）。
// コード用の URL があるのに送れない時は、報告の所へは出さずに LINE へ（報告の所をほかの人にも見せている時に、コードが見えないように）。
// ウェブフックの URL は鍵と同じ扱い：環境変数だけに置き、返事・記録・エラーの文・コードに出さない。送る中身も記録しない。
// LINE への送り方：DayLog の送信口（LINE_NOTIFY_URL と LINE_NOTIFY_SECRET。鍵は DayLog だけが持つ）、なければ直接（LINE_CHANNEL_ACCESS_TOKEN と LINE_USER_ID）
const relayOk = () => !!(process.env.LINE_NOTIFY_URL && process.env.LINE_NOTIFY_SECRET);
const lineOk = () => relayOk() || !!(process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.LINE_USER_ID);
const discordUrl = (code) => (code && hookUrl(process.env.DISCORD_CODE_WEBHOOK_URL)) || hookUrl(process.env.DISCORD_WEBHOOK_URL);
export const codeOk = () => !!discordUrl(true) || lineOk();
export function hookUrl(x) {
  let u;
  try {
    u = new URL(String(x || "").trim().slice(0, 400));
  } catch {
    return null;
  }
  const m = u.pathname.match(/^\/api\/webhooks\/(\d{5,25})\/([\w-]{20,200})\/?$/);
  if (u.protocol !== "https:" || !["discord.com", "discordapp.com"].includes(u.hostname) || u.port || u.username || u.password || !m) return null;
  return `https://${u.hostname}/api/webhooks/${m[1]}/${m[2]}`; // 読み取った部分だけで組み直す
}
async function discord(url, content) {
  const r = await fetch(url, { method: "POST", redirect: "error", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, allowed_mentions: { parse: [] } }) });
  if (!r.ok) throw new Error("discord");
}
async function linePush(text) {
  if (relayOk()) {
    const q = await fetch(process.env.LINE_NOTIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-notify-secret": process.env.LINE_NOTIFY_SECRET },
      body: JSON.stringify({ text }),
    });
    if (!q.ok) throw new Error(`LINE relay ${q.status}`);
    return;
  }
  const r = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.LINE_CHANNEL_ACCESS_TOKEN}` },
    body: JSON.stringify({ to: process.env.LINE_USER_ID, messages: [{ type: "text", text }] }),
  });
  if (!r.ok) throw new Error(`LINE ${r.status}`);
}
// 送った先（"discord" か "line"）を返す。kind："code"＝解放のコード・"report"＝報告・"line"＝Discord があっても LINE
export async function notifyOwner(text, kind) {
  const url = kind === "line" ? null : discordUrl(kind === "code");
  if (url) {
    try {
      await discord(url, text);
      return "discord";
    } catch {
      /* ウェブフックを消した・Discord が止まっている → LINE へ */
    }
  }
  if (!lineOk()) throw new Error("notify");
  await linePush(text);
  return "line";
}
