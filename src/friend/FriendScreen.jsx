// フレンドの画面（12-27。設定の「フレンド」）：自分のフレンドコード・申請・一覧・対戦への招待
import React, { useEffect, useRef, useState } from "react";
import { OnBack, BackBtn } from "../PageBox.jsx";
import { palette } from "../cards.jsx";
import { askBox } from "../askBox.jsx";
import { SetRow } from "../SoloMenu.jsx";
import { useFriend, frOpen, frList, frAdd, frUndo, frAns, frDel, frName, frHide, frCode, frInvite, frBack, frRoom, showFr, errText } from "./client.js";
import { FONT, HOW, btn, input, wrap } from "./ui.jsx";

const SA = (k, n) => `max(${n}px, var(--sa-${k}, env(safe-area-inset-${k}, 0px)))`;
const DOT = [["オフライン", "#a9a39a"], ["オンライン", "#3f8f55"], ["対戦中", "#c9821f"]];

export default function FriendScreen({ onClose }) {
  const P = palette(), s = useFriend(), me = s.me;
  const [name, setName] = useState(null), [code, setCode] = useState(""), [msg, setMsg] = useState(null), [busy, setBusy] = useState(""), [copied, setCopied] = useState(false), [open, setOpen] = useState(""), [help, setHelp] = useState(false);
  const nameEl = useRef(null), room = frRoom(), good = /^#[0-3]/.test(P.bg) ? "#6cc28a" : "#2f7a45";
  const run = async (k, f, ok) => {
    if (busy) return;
    setBusy(k); setMsg(null);
    try { const r = await f(); const t = typeof ok === "function" ? ok(r) : ok; if (t) setMsg({ k: k.split(":")[0], t }); return true; } catch (e) {
      setMsg({ k: k.split(":")[0], t: errText(e), bad: true });
      if (e.code === "name" && nameEl.current) nameEl.current.focus();
      return false;
    } finally { setBusy(""); }
  };
  useEffect(() => { run("open", () => frOpen()); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setMsg((m) => (m && m.k === "add" && !m.bad ? null : m)), [s.friends.length]); // 「申請を送りました」は、フレンドになったら消す
  useEffect(() => { // 開いて見ている間だけ、20秒ごとに一覧を新しくする
    const t = setInterval(() => document.visibilityState !== "hidden" && !!me && frList().catch(() => {}), 20000);
    return () => clearInterval(t);
  }, [!!me]); // eslint-disable-line react-hooks/exhaustive-deps
  const copy = async () => {
    try { await navigator.clipboard.writeText(showFr(me.code)); } catch { const a = document.createElement("textarea"); a.value = showFr(me.code); document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };
  const note = (k) => msg && msg.k === k && <div role={msg.bad ? "alert" : "status"} style={{ marginTop: 8, fontSize: 13, lineHeight: 1.6, color: msg.bad ? P.accent : good, fontWeight: 700 }}>{msg.t}</div>;
  const box = { padding: 14, borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, breakInside: "avoid", marginBottom: 12 };
  const head = (t, sub) => <div style={{ marginBottom: 8 }}><b style={{ fontSize: 15 }}>{t}</b>{sub && <span style={{ marginLeft: 8, fontSize: 12, color: P.sub }}>{sub}</span>}</div>;
  const row = { display: "flex", alignItems: "center", gap: 8, minHeight: 52, borderTop: `1px solid ${P.line}` };
  const nm = name ?? (me ? me.n : "");
  const saveName = () => run("name", () => frName(nm), "名前を決めました").then((ok) => ok && setName(null));
  const friends = [...s.friends].sort((a, b) => (b.s === 1) - (a.s === 1) || b.s - a.s || a.n.localeCompare(b.n, "ja"));
  const list = me && ( // フレンドがいる時は、いちばん上に出す
    <section data-friend="list" style={box}>
      {head("フレンド一覧", friends.length ? `${friends.length}人` : "")}
      {room && <div style={{ ...row, borderTop: "none" }}><span style={{ flex: 1, fontSize: 13, ...wrap }}>「{room.n}」さんとの部屋に入っていました</span><button onClick={frBack} style={btn(P)}>部屋に戻る</button></div>}
      {!friends.length && <div style={{ fontSize: 13, color: P.sub, lineHeight: 1.7 }}>まだフレンドがいません。あなたのコードを相手に教えるか、相手のコードを入れて申請してください。</div>}
      {friends.map((x) => (
        <div key={x.id} data-friend-row={x.n} style={{ borderTop: `1px solid ${P.line}` }}>
          <div style={{ ...row, borderTop: "none", minHeight: 60 }}>
            <button aria-label={`${x.n}さんのメニュー`} aria-expanded={open === x.id} onClick={() => setOpen(open === x.id ? "" : x.id)} style={{ flex: 1, minHeight: 52, textAlign: "left", border: "none", background: "none", padding: 0, color: "inherit", fontFamily: "inherit", cursor: "pointer", ...wrap }}>
              <b style={{ fontSize: 15.5 }}>{x.n}</b>
              <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, color: P.sub, marginTop: 2 }}><span style={{ width: 9, height: 9, borderRadius: 5, background: DOT[x.s][1] }} />{DOT[x.s][0]}</span>
            </button>
            <button data-friend="invite" disabled={!!busy || x.s === 2 || !!s.wait} onClick={() => run("inv:" + x.id, () => frInvite(x))} style={btn(P, x.s === 1, { opacity: x.s === 2 || s.wait ? 0.45 : 1 })}>対戦に招待</button>
          </div>
          {open === x.id && <div style={{ display: "flex", alignItems: "center", gap: 8, paddingBottom: 10 }}>
            <span style={{ flex: 1, fontSize: 12, color: P.sub, lineHeight: 1.6 }}>{x.s ? "" : "招待は、相手がアプリを開いている時だけ届きます。"}</span>
            <button disabled={!!busy} onClick={async () => { if (await askBox(`「${x.n}」さんをフレンドから外しますか？\nお互いの一覧から消えます。`, { ok: "外す", danger: true })) run("inv:" + x.id, () => frDel(x.id), `「${x.n}」さんを外しました`); }} style={btn(P, false, { minHeight: 40, color: P.accent })}>フレンドから外す</button>
          </div>}
        </div>
      ))}
      {note("inv")}
    </section>
  );
  return (
    <div data-friend="screen" role="dialog" aria-label="フレンド" style={{ position: "fixed", inset: 0, zIndex: 60, overflowY: "auto", overscrollBehavior: "contain", background: P.bg, color: P.text, boxSizing: "border-box", fontFamily: FONT, padding: `${SA("top", 12)} ${SA("right", 14)} ${SA("bottom", 24)} ${SA("left", 14)}` }}>
      <div style={{ maxWidth: 860, margin: "0 auto" }}>
        <OnBack f={onClose} />
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 12 }}>
          <BackBtn P={P} onClick={onClose} />
          <b style={{ flex: 1, fontSize: 18 }}>フレンド</b>
        </div>
        {s.lost ? (
          <div data-friend="lost" style={{ ...box, fontSize: 14, lineHeight: 1.8 }}>
            別の端末で引き継ぎコードが作り直されたため、この端末では前のフレンドを使えなくなっています。続けて使うには、設定の「引き継ぎ・書き出し・容量」で、いまの引き継ぎコードを入れてください。
            <button disabled={!!busy} onClick={() => run("open", () => frOpen(true))} style={btn(P, false, { marginTop: 10, width: "100%" })}>この端末で、新しいフレンドコードを出す</button>
          </div>
        ) : !me ? (
          <div style={{ padding: "50px 0", textAlign: "center", color: P.sub, fontSize: 14 }}>
            {msg && msg.bad ? <><div role="alert" style={{ color: P.accent, fontWeight: 700, marginBottom: 12, lineHeight: 1.7 }}>{msg.t}</div><button onClick={() => run("open", () => frOpen())} style={btn(P)}>もう一度読み込む</button></> : s.choose ? "どちらのフレンドコードを使うか選んでください" : "読み込み中…"}
          </div>
        ) : (
          <div data-friend="body" style={{ columnWidth: 360, columnGap: 14 }}>
            {s.req.length > 0 && (
              <section data-friend="req" style={{ ...box, border: `2px solid ${P.accent}` }}>
                {head("届いた申請", `${s.req.length}件`)}
                {s.req.map((x) => (
                  <div key={x.id} style={row}>
                    <span style={{ flex: 1, ...wrap }}><b style={{ fontSize: 15 }}>{x.n}</b><span style={{ display: "block", fontSize: 11.5, color: P.sub }}>{HOW[x.how] || ""}</span></span>
                    <button disabled={!!busy} onClick={() => run("req:" + x.id, () => frAns(x.id, false), `「${x.n}」さんの申請を断りました。30日の間は、この人からの申請は届きません`)} style={btn(P)}>断る</button>
                    <button disabled={!!busy} onClick={() => run("req:" + x.id, () => frAns(x.id, true, nm), `「${x.n}」さんとフレンドになりました`)} style={btn(P, true)}>承認する</button>
                  </div>
                ))}
                {note("req")}
              </section>
            )}
            {!s.req.length && msg && msg.k === "req" && <div style={{ ...box, padding: "4px 14px 12px" }}>{note("req")}</div>}
            {(friends.length > 0 || room) && list}
            <section style={box}>
              {head("あなた")}
              <div style={{ display: "flex", gap: 8 }}>
                <input ref={nameEl} value={nm} maxLength={24} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && nm.trim() && saveName()} placeholder="フレンドに見せる名前（12字まで）" aria-label="フレンドに見せる名前" style={input(P)} />
                <button data-friend="savename" disabled={!!busy || !nm.trim() || nm === me.n} onClick={saveName} style={btn(P, !!nm.trim() && nm !== me.n, { opacity: nm.trim() && nm !== me.n ? 1 : 0.5 })}>{me.n ? "変える" : "決める"}</button>
              </div>
              {note("name")}
              <div style={{ fontSize: 12.5, color: P.sub, margin: "14px 0 4px" }}>あなたのフレンドコード</div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <b data-friend="mycode" style={{ flex: 1, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 21, letterSpacing: ".06em" }}>{showFr(me.code)}</b>
                <button onClick={copy} style={btn(P)}>{copied ? "コピーした" : "コピー"}</button>
              </div>
              <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6, marginTop: 4 }}>このコードを教えると、相手があなたに申請を送れます。コードだけでは、あなたの情報は見えません。</div>
              <button disabled={!!busy} onClick={async () => { if (await askBox("フレンドコードを作り直しますか？\n前のコードでは申請を送れなくなります。いまのフレンドはそのままです。", { ok: "作り直す" })) run("name", frCode, "新しいフレンドコードにしました"); }} style={{ background: "none", border: "none", padding: "10px 0 2px", color: P.sub, fontSize: 12.5, textDecoration: "underline", fontFamily: "inherit", cursor: "pointer" }}>コードを作り直す</button>
              <div style={{ margin: "8px -14px -14px" }}>
                <SetRow P={P} id="frshow" label="オンラインをフレンドに見せる" help="消すと、フレンドの一覧ではいつも「オフライン」に見えます。招待は、アプリを開いていれば届きます。" open={help} onHelp={() => setHelp(!help)} on={!me.hide} onToggle={() => run("name", () => frHide(!me.hide))} />
              </div>
            </section>
            <section style={box}>
              {head("フレンドを増やす")}
              <div style={{ display: "flex", gap: 8 }}>
                <input data-friend="code" value={code} onChange={(e) => (setCode(e.target.value), setMsg(null))} onKeyDown={(e) => e.key === "Enter" && code.trim() && run("add", () => frAdd(code), "申請を送りました").then((ok) => ok && setCode(""))} placeholder="相手のコード" aria-label="相手のフレンドコード" autoCapitalize="characters" autoCorrect="off" spellCheck={false} style={input(P, { fontFamily: "ui-monospace, Menlo, monospace" })} />
                <button data-friend="add" disabled={!!busy || !code.trim()} onClick={() => run("add", () => frAdd(code), (r) => (r.friend ? "フレンドになりました" : "申請を送りました。相手が承認するとフレンドになります")).then((ok) => ok && setCode(""))} style={btn(P, true, { opacity: code.trim() ? 1 : 0.5 })}>申請する</button>
              </div>
              {note("add")}
              <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6, marginTop: 6 }}>合言葉で対戦している相手には、対戦中のメニューや、終わった後の画面からも申請できます。</div>
              {s.out.length > 0 && <div data-friend="out" style={{ marginTop: 10 }}>
                <div style={{ fontSize: 12.5, color: P.sub, marginBottom: 4 }}>返事を待っている申請</div>
                {s.out.map((x) => <div key={x.k} style={{ ...row, minHeight: 46 }}><span style={{ flex: 1, fontSize: 13.5, ...wrap }}>{x.t}</span><button disabled={!!busy} onClick={() => run("add:" + x.k, () => frUndo(x.k), "申請を取り消しました")} style={btn(P, false, { minHeight: 38, fontSize: 12.5 })}>取り消す</button></div>)}
              </div>}
            </section>
            {!friends.length && !room && list}
            {s.net && <div role="alert" style={{ fontSize: 12.5, color: P.accent }}>つながりにくくなっています（再接続中）</div>}
          </div>
        )}
      </div>
    </div>
  );
}
