// 届いた報告の一覧（持ち主だけ）。中身は知らない人が書いた文なので、文字としてだけ出す（リンクにも HTML にもしない）。
import React, { useEffect, useState } from "react";
import { palette } from "../cards.jsx";
import { STATES, kindName, sceneText, unpack } from "./reportCore.js";
import { ownerKey, unlockOf } from "../unlockList.js";
import { listReports, getReport, setReport } from "./api.js";

const MODE = { solo: "一人回し", vs: "対戦", cpu: "CPU対戦", app: "対戦のほか" };
const when = (t) => {
  const d = new Date(t);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

export default function ReportInbox({ onClose }) {
  const P = palette();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState("new");
  const [open, setOpen] = useState(null); // { id, k, lines }
  const load = async () => {
    const r = await listReports();
    if (r.items) return setItems(r.items), setErr("");
    setErr(r.error === "owner" ? `この端末では見られません。「${unlockOf(ownerKey()).name}」を開いた端末で見てください。` : r.error === "off" ? "報告の置き場の準備がまだです。" : "読み込めませんでした。");
  };
  useEffect(() => void load(), []);
  const show = async (it, k = 0) => {
    if (open && open.id === it.id && open.k === k) return setOpen(null);
    setOpen({ id: it.id, k, lines: null });
    const r = await getReport(it.id, k);
    let lines = [["読み込めませんでした", []]];
    if (r.d) {
      lines = [];
      try {
        if (r.d.board) {
          const b = unpack(JSON.parse(r.d.board));
          lines.push(...sceneText(b.me));
          if (b.cpu) lines.push(...sceneText(b.cpu).map(([h, l]) => [`CPU側：${h}`, l]));
        }
      } catch {
        lines.push(["盤面を読めませんでした", []]);
      }
      if ((r.d.errors || []).length) lines.push(["エラーの記録", r.d.errors.flatMap((e) => [e.m, ...String(e.s || "").split("\n").slice(0, 3)])]);
      if (!lines.length) lines.push(["盤面はついていません", []]);
    }
    setOpen((o) => (o && o.id === it.id && o.k === k ? { ...o, lines } : o));
  };
  const mark = async (it, st) => {
    const r = await setReport(it.id, st);
    if (r.ok) setItems((a) => a.map((x) => (x.id === it.id ? { ...x, st } : x)));
    else setErr("変えられませんでした。もう一度押してください。");
  };
  const btn = (on) => ({ padding: "6px 12px", minHeight: 36, borderRadius: 18, border: `1px solid ${on ? P.accent : P.line}`, background: on ? P.accent : "transparent", color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap" });
  const list = (items || []).filter((x) => x.st === tab);
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.45)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div role="dialog" aria-label="届いた報告" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, height: "88dvh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", padding: "12px 14px 8px" }}>
          <b style={{ flex: 1, fontSize: 17 }}>届いた報告</b>
          <button onClick={onClose} style={btn(false)}>閉じる</button>
        </div>
        <div style={{ display: "flex", gap: 6, padding: "0 14px 10px", overflowX: "auto", borderBottom: `1px solid ${P.line}` }}>
          {STATES.map(([k, l]) => (
            <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} style={btn(tab === k)}>{l} {(items || []).filter((x) => x.st === k).length}</button>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 12 }}>
          {err && <div style={{ fontSize: 13, color: P.accent, marginBottom: 8 }}>{err}</div>}
          {!items && !err && <div style={{ fontSize: 13, color: P.sub }}>読み込んでいます…</div>}
          {items && !list.length && <div style={{ fontSize: 13, color: P.sub, textAlign: "center", padding: "30px 0" }}>この欄の報告はありません</div>}
          {list.map((it) => (
            <div key={it.id} style={{ padding: 12, marginBottom: 10, borderRadius: 12, border: `1px solid ${P.line}`, background: P.card }}>
              <div style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                <b style={{ flex: 1, fontSize: 14.5, wordBreak: "break-word" }}>{kindName(it.kind)}{it.card ? `：${it.card}` : ""}</b>
                {it.n > 1 && <b style={{ fontSize: 12.5, color: P.accent, whiteSpace: "nowrap" }}>同じ報告 {it.n}件</b>}
              </div>
              {(it.texts || []).slice(-3).map((t, i) => <div key={i} style={{ fontSize: 13.5, lineHeight: 1.6, marginTop: 4, wordBreak: "break-word", whiteSpace: "pre-wrap" }}>{t.t}</div>)}
              {it.err && <div style={{ fontSize: 12, color: P.sub, marginTop: 4, wordBreak: "break-word" }}>エラー：{it.err}</div>}
              {(it.last || []).length > 0 && <div style={{ fontSize: 12, color: P.sub, marginTop: 4, lineHeight: 1.5 }}>直前：{it.last[it.last.length - 1]}</div>}
              {it.note && <div style={{ fontSize: 12.5, marginTop: 6, padding: "6px 9px", borderRadius: 8, border: `1px solid ${P.line}`, lineHeight: 1.6 }}>Claude：{it.note}</div>}
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>{when(it.upd || it.at)}・{MODE[it.mode] || ""}・{it.dev}・版 {it.ver}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {Array.from({ length: it.boards || 0 }, (_, k) => (
                  <button key={k} onClick={() => show(it, k)} style={btn(!!open && open.id === it.id && open.k === k)}>場面を見る{it.boards > 1 ? ` ${k + 1}` : ""}</button>
                ))}
                {it.st === "skip" ? <button onClick={() => mark(it, "new")} style={btn(false)}>未対応に戻す</button> : it.st === "new" ? <button onClick={() => mark(it, "skip")} style={btn(false)}>対応しない</button> : null}
              </div>
              {open && open.id === it.id && (
                <div style={{ marginTop: 8, fontSize: 12, lineHeight: 1.65, wordBreak: "break-word" }}>
                  {!open.lines ? "読み込んでいます…" : open.lines.map(([h, l], i) => (
                    <div key={i} style={{ marginTop: 6 }}>
                      <b>{h}</b>
                      {l.map((x, j) => <div key={j} style={{ color: P.sub }}>{x}</div>)}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
