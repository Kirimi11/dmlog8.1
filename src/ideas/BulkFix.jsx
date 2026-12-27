import React from "react";
import { createPortal } from "react-dom";
import { askBox } from "../askBox.jsx";
import { FIELDS, nameList, groupsOf, applyBulk, undoBulk, loadUndo, saveUndo } from "./bulk.js";
// 案44：「まとめて直す」。①どの欄か ②今の名前 ③直す記録と新しい名前
const MARK = { win: "○", lose: "●", draw: "△" };
const md = (d) => { const [y, m, x] = d.split("-").map(Number); return `${y === new Date().getFullYear() ? "" : y + "/"}${m}/${x}`; };
export function BulkFix({ data, board, names, canon, onSave, styles, colors }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} style={{ ...styles.chip, minHeight: 36, marginLeft: "auto" }}>まとめて直す</button>
      {open && <Sheet {...{ data, board, names, canon, onSave, styles, colors }} onClose={() => setOpen(false)} />}
    </>
  );
}
function Sheet({ data, board, names, canon, onSave, styles, colors, onClose }) {
  const [f, setF] = React.useState("myDeck");
  const [from, setFrom] = React.useState(null); // 今の名前（"" は未記入）
  const [off, setOff] = React.useState(() => new Set()); // 直さない記録
  const [on, setOn] = React.useState(() => new Set()); // 開いている日
  const [to, setTo] = React.useState("");
  const [q, setQ] = React.useState("");
  const [msg, setMsg] = React.useState("");
  const [undo, setUndo] = React.useState(() => { const u = loadUndo(); return u && u.board === board ? u : null; });
  const label = FIELDS.find((x) => x[0] === f)[1], list = React.useMemo(() => nameList(data.matches, f), [data.matches, f]);
  const groups = React.useMemo(() => (from == null ? [] : groupsOf(data.matches, f, from)), [data.matches, f, from]);
  const ids = groups.flatMap((g) => g.l.map((m) => m.id)).filter((id) => !off.has(id));
  const show = (n) => n || "未記入";
  const pick = (n) => {
    setFrom(n); setTo(n); setMsg(""); setOn(new Set());
    setOff(new Set(n ? [] : data.matches.filter((m) => !(m[f] || "").trim()).map((m) => m.id))); // 未記入は、選んだ物だけ直す
  };
  const flip = (l) => setOff((s) => { const r = new Set(s), all = l.every((m) => !r.has(m.id)); l.forEach((m) => (all ? r.add(m.id) : r.delete(m.id))); return r; });
  const name = f === "tournament" ? to.trim() : canon(to.trim());
  const ready = ids.length > 0 && !!name && name !== from;
  const save = async () => {
    if (!ready || !(await askBox(`${ids.length}件の${label}を「${show(from)}」から「${name}」に直しますか？`, { ok: "直す" }))) return;
    const r = applyBulk(data, { field: f, ids, to: name, board });
    if (!r) return;
    const kept = saveUndo(r.undo);
    onSave(r);
    setUndo(kept ? r.undo : null);
    setFrom(null);
    setMsg(`${r.undo.items.length}件を「${name}」に直しました`);
  };
  const back = () => {
    const r = undoBulk(data, undo);
    onSave(r);
    saveUndo(null);
    setUndo(null);
    setMsg(`${r.n}件を元に戻しました`);
  };
  const near = (names[f] || []).filter((n) => n !== from && (!to.trim() || to === from || n.includes(to.trim()))).slice(0, 8);
  const line = `1px solid ${colors.line}`, box = { width: 22, height: 22, flexShrink: 0 };
  return createPortal(
    <div style={styles.modalOverlay} onClick={onClose}>
      <div role="dialog" aria-label="記録をまとめて直す" style={{ ...styles.modal, color: colors.text }} onClick={(e) => e.stopPropagation()}>
        <div style={styles.modalHeader}>
          <span style={styles.modalTitle}>記録をまとめて直す</span>
          <button onClick={onClose} aria-label="閉じる" style={{ ...styles.closeBtn, fontSize: 18, minWidth: 40, minHeight: 40 }}>✕</button>
        </div>
        {(msg || (undo && from == null)) && (
          <div role="status" style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, marginBottom: 10 }}>
            <span style={{ flex: 1 }}>{msg || `前回は${undo.items.length}件を「${undo.to}」に直しました`}</span>
            {undo && <button onClick={back} style={{ ...styles.chip, minHeight: 40, whiteSpace: "nowrap" }}>元に戻す</button>}
          </div>
        )}
        {from == null ? (
          <>
            <div role="tablist" style={{ display: "flex", gap: 6, marginBottom: 10 }}>
              {FIELDS.map(([k, t]) => <button key={k} role="tab" aria-selected={f === k} onClick={() => (setF(k), setQ(""))} style={{ ...styles.chip, flex: 1, minHeight: 40, ...(f === k ? styles.chipActive : {}) }}>{t}</button>)}
            </div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="直す名前を探す" aria-label="直す名前を探す" style={{ ...styles.input, fontSize: 16, marginBottom: 6 }} />
            {list.filter((x) => show(x.name).includes(q.trim())).map((x) => (
              <button key={x.name} data-bulk="name" onClick={() => pick(x.name)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 46, padding: "0 4px", border: "none", borderTop: line, background: "transparent", color: x.name ? colors.text : colors.sub, fontSize: 14, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{show(x.name)}</span><span style={{ color: colors.sub, fontSize: 12.5 }}>{x.n}件 ›</span>
              </button>
            ))}
          </>
        ) : (
          <>
            <div style={{ fontSize: 13, color: colors.sub }}>{label}：<b style={{ color: colors.text }}>{show(from)}</b></div>
            <label style={styles.fieldLabel} htmlFor="bulk-to">新しい名前</label>
            <input id="bulk-to" value={to} onChange={(e) => setTo(e.target.value)} style={{ ...styles.input, fontSize: 16 }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "8px 0 2px" }}>{near.map((n) => <button key={n} onClick={() => setTo(n)} style={{ ...styles.chip, minHeight: 34 }}>{n}</button>)}</div>
            <div style={{ display: "flex", alignItems: "center", margin: "12px 0 2px", fontSize: 12.5, color: colors.sub }}>
              <span style={{ flex: 1 }}>直す記録 {ids.length}件</span>
              <button onClick={() => flip(groups.flatMap((g) => g.l))} style={{ ...styles.chip, minHeight: 34 }}>{ids.length && ids.length === groups.reduce((a, g) => a + g.l.length, 0) ? "全部外す" : "全部選ぶ"}</button>
            </div>
            <div style={{ maxHeight: "38vh", overflowY: "auto", overscrollBehavior: "contain", borderBottom: line }}>
              {groups.map((g) => {
                const n = g.l.filter((m) => !off.has(m.id)).length;
                return (
                  <div key={g.k} style={{ borderTop: line }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 46 }}>
                      <input type="checkbox" checked={n === g.l.length} ref={(e) => e && (e.indeterminate = n > 0 && n < g.l.length)} onChange={() => flip(g.l)} aria-label={`${md(g.d)} ${g.t || "大会外"}を選ぶ`} style={box} />
                      <button onClick={() => setOn((s) => { const r = new Set(s); r.has(g.k) ? r.delete(g.k) : r.add(g.k); return r; })} aria-expanded={on.has(g.k)} style={{ flex: 1, minWidth: 0, minHeight: 46, display: "flex", alignItems: "center", gap: 8, border: "none", background: "transparent", color: colors.text, fontSize: 13.5, fontFamily: "inherit", textAlign: "left", padding: 0, cursor: "pointer" }}>
                        <span style={{ flex: 1, minWidth: 0 }}>{md(g.d)}　{g.t || "大会外"}</span><span style={{ color: colors.sub, fontSize: 12 }}>{n}/{g.l.length}件 {on.has(g.k) ? "▴" : "▾"}</span>
                      </button>
                    </div>
                    {on.has(g.k) && g.l.map((m) => (
                      <label key={m.id} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, paddingLeft: 22, fontSize: 13, color: colors.text }}>
                        <input type="checkbox" checked={!off.has(m.id)} onChange={() => flip([m])} style={box} />
                        {MARK[m.result] || ""} {m.myDeck || "未記入"} 対 {m.opponentDeck || "未記入"}
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setFrom(null)} style={{ ...styles.chip, minHeight: 48, marginTop: 16, padding: "0 18px", fontSize: 14, whiteSpace: "nowrap", flexShrink: 0 }}>もどる</button>
              <button onClick={save} disabled={!ready} style={{ ...styles.submitBtn, marginTop: 16, minHeight: 48, opacity: ready ? 1 : 0.45 }}>{ids.length}件を直す</button>
            </div>
          </>
        )}
      </div>
    </div>, document.body);
}
