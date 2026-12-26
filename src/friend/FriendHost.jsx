// フレンドの知らせ（12-27）：届いた招待・招待の返事待ち・届いた申請・フレンドになった知らせ・引き継ぎでコードが2つになった時の選び。どの画面を見ていても出す。
// 人と対戦している間は、盤面のじゃまになるので何も出さない（申請は対戦の画面のボタンで分かる。招待はサーバーが「対戦中」と返す）
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { palette } from "../cards.jsx";
import { measureIn } from "../rotate.js";
import { useFriend, frStart, frInvAns, frInviteStop, frOkSeen, frChoose, showFr, errText } from "./client.js";
import { FONT, btn, wrap } from "./ui.jsx";

const END = { no: "は、いまは対戦できないそうです", busy: "は、いま対戦中です", stop: "への招待は終わりました", end: "からの返事がありませんでした。アプリを開いていないのかもしれません" };
export default function FriendHost({ onGo, onOpen, open }) {
  const P = palette(), s = useFriend();
  const [, beat] = useState(0), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [saw, setSaw] = useState(() => new Set());
  useEffect(() => { frStart(); }, []);
  useEffect(() => { const f = (e) => onGo(e.detail); window.addEventListener("dmlog-friend-go", f); return () => window.removeEventListener("dmlog-friend-go", f); }, [onGo]);
  const now = Date.now(), quiet = s.play === 2;
  const inv = !quiet && s.inv.find((x) => x.until > now), ok = !quiet && s.ok[0], req = !quiet && !open && s.req.find((x) => !saw.has(x.id));
  const live = !!(s.wait || s.inv.length);
  useEffect(() => { if (!live) return; const t = setInterval(() => beat((n) => n + 1), 1000); return () => clearInterval(t); }, [live]); // 残りの秒
  useEffect(() => { if (!ok) return; const t = setTimeout(() => frOkSeen(ok.id), 6000); return () => clearTimeout(t); }, [ok && ok.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = async (f) => { if (busy) return; setBusy(true); setErr(""); try { await f(); } catch (e) { setErr(errText(e)); setTimeout(() => setErr(""), 5000); } setBusy(false); };
  const sec = (t) => Math.max(0, Math.ceil((t - now) / 1000));
  const box = (kind, title, body, buttons) => (
    <div data-friend={kind} role="alertdialog" aria-label={title} style={{ position: "fixed", zIndex: 800, left: "50%", transform: "translateX(-50%)", top: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 8px)", width: "min(420px, calc(var(--vw, 1vw) * 100 - 20px))", boxSizing: "border-box", padding: "13px 14px", borderRadius: 14, background: P.bg, color: P.text, border: `2px solid ${P.accent}`, boxShadow: "0 8px 26px rgba(0,0,0,.35)", fontFamily: FONT }}>
      <div style={{ fontSize: 15.5, fontWeight: 800, lineHeight: 1.5, ...wrap }}>{title}</div>
      {body && <div style={{ fontSize: 12.5, lineHeight: 1.65, marginTop: 4, color: P.sub }}>{body}</div>}
      <div style={{ display: "flex", gap: 8, marginTop: 11 }}>{buttons}</div>
    </div>
  );
  const B = (t, f, main) => <button key={t} disabled={busy} onClick={f} style={btn(P, main, { flex: 1, fontSize: 14, whiteSpace: "normal" })}>{t}</button>;
  let el = null;
  if (s.choose && !quiet) {
    const c = (k, t) => { const x = s.choose[k]; return <button key={k} data-friend={"use-" + k} disabled={busy} onClick={() => go(() => frChoose(k))} style={btn(P, false, { flex: 1, flexDirection: "column", alignItems: "flex-start", gap: 2, padding: 10, whiteSpace: "normal", textAlign: "left" })}><span style={{ fontSize: 11.5, color: P.sub }}>{t}</span><b style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 14 }}>{showFr(x.code)}</b><span style={{ fontSize: 12, fontWeight: 400, ...wrap }}>{x.n || "名前なし"}・フレンド{x.friends}人</span></button>; };
    el = box("choose", "どちらのフレンドコードを使いますか？", "引き継ぎで、フレンドコードが2つになりました。選ばなかったコードは使えなくなりますが、フレンドは両方とも残ります。", [c("key", "引き継いだコード"), c("from", "この端末のコード")]);
  } else if (inv) el = box("inv", `「${inv.n}」さんから対戦の招待です`, `受けると、デッキを選んで同じ部屋に入ります。${s.play === 1 ? "いまの盤面は閉じます。" : ""}あと${sec(inv.until)}秒`, [B("断る", () => go(() => frInvAns(inv, "no"))), B("受ける", () => go(() => frInvAns(inv, "ok")), true)]);
  else if (s.wait) el = s.wait.end ? box("waitend", `「${s.wait.n}」さん${END[s.wait.end] || END.end}`, "", [B("閉じる", frInviteStop)]) : box("wait", `「${s.wait.n}」さんの返事を待っています`, `あと${sec(s.wait.until)}秒。受けてもらえたら、デッキを選んで部屋に入ります。`, [B("招待をやめる", frInviteStop)]);
  else if (req) el = box("newreq", `「${req.n}」さんからフレンド申請が届きました`, "", [B("あとで", () => setSaw(new Set([...saw, req.id]))), B("見る", () => (setSaw(new Set([...saw, ...s.req.map((x) => x.id)])), onOpen()), true)]);
  const line = err || (ok ? `「${ok.n || "相手"}」さんとフレンドになりました` : "");
  if (!el && !line) return null;
  return createPortal(<>{el}{line && <div role="status" data-friend="toast" style={{ position: "fixed", zIndex: 801, left: "50%", transform: "translateX(-50%)", bottom: "calc(var(--sa-bottom, env(safe-area-inset-bottom, 0px)) + 84px)", maxWidth: "calc(var(--vw, 1vw) * 100 - 28px)", boxSizing: "border-box", padding: "11px 16px", borderRadius: 12, background: "#2b2620", color: "#fff", fontSize: 13.5, fontWeight: 700, fontFamily: FONT, boxShadow: "0 4px 16px rgba(0,0,0,.35)", ...wrap }}>{line}</div>}</>, measureIn());
}
