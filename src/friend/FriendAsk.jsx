// 対戦している相手へのフレンド申請（12-27）：対戦のメニュー・終わった画面・待合画面に置くボタンと、相手から届いた申請への返事
import React, { useEffect, useState } from "react";
import { UserPlus, UserCheck } from "lucide-react";
import { playerId } from "../versus.js";
import { useFriend, frOpen, frName, frRoomAsk, frRoomCheck, frRoomDone, frAns, errText } from "./client.js";
import { btn, input, wrap } from "./ui.jsx";

// この部屋での様子：{ k: "none"|"sent"|"got"|"friend", req }
export function useRoomFriend(room, seat) {
  const s = useFriend(), v = (room && s.ask[room]) || "", req = v.startsWith("got:") ? s.req.find((x) => x.id === v.slice(4)) : null;
  useEffect(() => { if (v === "sent" && s.ok.length) frRoomCheck(room, seat, playerId()); }, [v, s.ok.length, room, seat]); // 申請が承認されたか
  return { k: v === "friend" ? "friend" : req ? "got" : v === "sent" ? "sent" : "none", req, me: s.me };
}
export const frLabel = (r) => (r.k === "friend" ? "フレンドです" : r.k === "got" ? "申請が来ています" : r.k === "sent" ? "申請しました" : "フレンド申請");
export function FriendBtn({ r, onClick, style }) {
  const on = r.k === "none" || r.k === "got", I = r.k === "friend" ? UserCheck : UserPlus;
  return <button data-friendask={r.k} disabled={!on} onClick={onClick} style={{ ...style, opacity: on ? 1 : 0.75, cursor: on ? "pointer" : "default" }}><I size={15} style={{ marginRight: 5, flexShrink: 0 }} />{r.k === "none" ? "相手にフレンド申請" : r.k === "got" ? "相手から申請が来ています" : frLabel(r)}</button>;
}
// 申請する・返事をする窓（Sheet の中身）
export default function FriendAskBox({ P, room, seat, r, onClose, flash }) {
  const s = useFriend(), [name, setName] = useState(null), [busy, setBusy] = useState(true), [err, setErr] = useState("");
  const load = async () => { setBusy(true); setErr(""); try { await frOpen(); } catch (e) { setErr(errText(e)); } setBusy(false); };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const nm = name ?? ((s.me && s.me.n) || ""), need = !(s.me && s.me.n), ready = s.me && nm.trim() && !busy;
  const go = async (f, t) => { setBusy(true); setErr(""); try { const x = await f(); flash(typeof t === "function" ? t(x) : t, 3500); onClose(); } catch (e) { setErr(errText(e)); setBusy(false); } };
  const send = () => go(async () => { if (need) await frName(nm); return frRoomAsk(room, seat, playerId()); }, (x) => (x.friend ? "フレンドになりました" : "フレンド申請を送りました"));
  const ans = (ok) => go(async () => { await frAns(r.req.id, ok, nm); frRoomDone(room, ok ? "friend" : "none"); }, ok ? `「${r.req.n}」さんとフレンドになりました` : "申請を断りました");
  return (
    <div data-friend="ask">
      <b style={{ fontSize: 16, ...wrap }}>{r.k === "got" ? `「${r.req.n}」さんからフレンド申請が来ています` : "対戦している相手にフレンド申請を送りますか？"}</b>
      <div style={{ fontSize: 12.5, color: P.sub, lineHeight: 1.7, margin: "6px 0 10px" }}>{r.k === "got" ? "承認すると、合言葉なしで対戦に誘い合えます。" : "相手が承認するとフレンドになり、合言葉なしで対戦に誘い合えます。相手には、下の名前が見えます。"}</div>
      {(need || r.k !== "got") && <input value={nm} disabled={!need} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="相手に見せる名前（12字まで）" aria-label="相手に見せる名前" style={input(P, { width: "100%", opacity: need ? 1 : 0.7 })} />}
      {err && <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: P.accent, marginTop: 8, lineHeight: 1.6 }}>{err}</div>}
      {!s.me && !busy && !err && <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: P.accent, marginTop: 8, lineHeight: 1.6 }}>{s.choose ? "引き継ぎで、フレンドコードが2つになっています。対戦の後に、どちらを使うか選んでください" : "設定の「フレンド」を開いて確かめてください"}</div>}
      {!s.me && !busy && <button onClick={load} style={btn(P, false, { width: "100%", marginTop: 8 })}>もう一度読み込む</button>}
      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        {r.k === "got" ? <><button disabled={busy} onClick={() => ans(false)} style={btn(P, false, { flex: 1 })}>断る</button><button disabled={!ready} onClick={() => ans(true)} style={btn(P, true, { flex: 1, opacity: ready ? 1 : 0.5 })}>承認する</button></>
          : <><button onClick={onClose} style={btn(P, false, { flex: 1 })}>やめる</button><button data-friend="send" disabled={!ready} onClick={send} style={btn(P, true, { flex: 1, opacity: ready ? 1 : 0.5 })}>申請する</button></>}
      </div>
    </div>
  );
}
