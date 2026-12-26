// 12-26：対戦中の数字・種族の宣言を、端末のキーボードなしで入れる部品
// 横にした画面は CSS で回しているので、端末のキーボードは縦の向きで出てしまう。入力の欄は読み取り専用にして、画面の中のボタンで入れる
// PC では、欄を選んだままキーボードの数字でも入れられる
import React, { useEffect, useState } from "react";
import { useCards } from "./cards.jsx";

const digits = (v) => String(v).replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[^0-9]/g, "");
export const typeNum = (v, k, max) => { // いまの文字に、押したキーを足す
  const s = v == null ? "" : String(v);
  if (k === "del") return s === "∞" ? "" : s.slice(0, -1);
  if (k === "clr") return "";
  if (k === "∞") return "∞";
  const n = (s === "∞" ? "" : digits(s)) + k;
  return n.length > max ? s : String(+n);
};
const keyOf = (e) => (/^[0-9]$/.test(e.key) ? e.key : e.key === "Backspace" || e.key === "Delete" ? "del" : "");

// 数字のボタン。2段（1〜5・消す／6〜0・決める）なので、横画面でも高さを取らない
export function NumKeys({ v, onKey, max = 3, inf, P, onOk, okLabel = "OK", okOff }) {
  const b = (k, label, main) => (
    <button key={k} type="button" data-npk={k} aria-label={k === "del" ? "1文字消す" : undefined} disabled={k === "ok" && okOff} onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (k === "ok") onOk(); else onKey(typeNum(v, k, max)); }}
      style={{ minWidth: 0, height: 44, padding: 0, borderRadius: 9, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: k === "ok" ? 14 : 20, fontWeight: 700, fontFamily: "inherit", fontVariantNumeric: "tabular-nums", cursor: "pointer", opacity: k === "ok" && okOff ? 0.4 : 1, touchAction: "manipulation", whiteSpace: "nowrap", display: "flex", alignItems: "center", justifyContent: "center" }}>{label}</button>
  );
  const row = (l) => l.map((k) => b(k, k));
  return (
    <div data-numpad="1" style={{ display: "grid", gridTemplateColumns: `repeat(${inf ? 7 : 6}, minmax(0, 1fr))`, gap: 5 }}>
      {row(["1", "2", "3", "4", "5"])}{inf && b("∞", "∞")}{b("del", "⌫")}
      {row(["6", "7", "8", "9", "0"])}{inf && b("clr", <span style={{ fontSize: 13 }}>消去</span>)}{b("ok", okLabel, true)}
    </div>
  );
}

let shut = null; // 開いている数字ボタン（いつも1つだけ）
// 数字の欄。押すと、同じ箱の下に数字のボタンが出る（まわりの箱は flex-wrap: wrap にしておく）
export function NumIn({ value, onChange, P, max = 5, style, ...rest }) {
  const [open, setOpen] = useState(false), put = (v) => onChange({ target: { value: v } });
  const close = () => { setOpen(false); shut = null; };
  const show = () => { if (open) return; if (shut) shut(); shut = close; setOpen(true); };
  useEffect(() => () => { shut = null; }, []);
  return (
    <>
      <input {...rest} value={value} readOnly inputMode="none" data-num="1" onChange={onChange} onClick={show} onFocus={show}
        onKeyDown={(e) => { const k = keyOf(e); if (k) { e.preventDefault(); put(typeNum(value, k, max)); } else if (e.key === "Enter") close(); }}
        style={{ ...style, cursor: "pointer", caretColor: "transparent", ...(open ? { outline: `2px solid ${P.accent}` } : null) }} />
      {open && <div style={{ order: 99, flexBasis: "100%", minWidth: 0, maxWidth: 420 }}><NumKeys v={value} onKey={put} max={max} P={P} onOk={close} /></div>}
    </>
  );
}

// 数字の宣言（効果の画面）。near：[{ label, list: [[数, 枚数]…] }]＝選びそうな数
export function NumDeclare({ v, onV, onGo, near, P, sbtn, children }) {
  const val = v == null ? "" : String(v);
  return (
    <div data-numdeclare="1" style={{ maxWidth: 460 }}>
      <div style={{ fontSize: 13 }}>数字を1つ選んで宣言してください（コストの数字）</div>
      {near.filter((g) => g.list.length).map((g) => (
        <div key={g.label} style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", marginTop: 6 }}>
          <span style={{ fontSize: 11.5, color: P.sub, minWidth: 96 }}>{g.label}</span>
          {g.list.map(([n, c]) => (
            <button key={n} data-numnear={n} aria-pressed={val === String(n)} onClick={() => onV(String(n))} style={sbtn(val === String(n), { minWidth: 44, minHeight: 38, padding: "3px 9px", fontSize: 17, display: "inline-flex", justifyContent: "center", alignItems: "center" })}>{n}{c > 1 && <span style={{ fontSize: 10.5, marginLeft: 3, fontWeight: 500 }}>{c}枚</span>}</button>
          ))}
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, alignItems: "stretch", margin: "7px 0 6px" }}>
        <input data-num="declare" value={val} readOnly inputMode="none" aria-label="宣言する数字" placeholder="数字" onChange={(e) => onV(e.target.value)}
          onKeyDown={(e) => { const k = keyOf(e); if (k) { e.preventDefault(); onV(typeNum(val, k, 3)); } else if (e.key === "Enter" && val !== "") onGo(); }}
          style={{ width: 92, boxSizing: "border-box", minHeight: 44, textAlign: "center", fontSize: 24, fontWeight: 700, borderRadius: 9, border: `1.5px solid ${P.accent}`, background: P.bg, color: P.text, fontFamily: "inherit", caretColor: "transparent", fontVariantNumeric: "tabular-nums" }} />
        <span style={{ alignSelf: "center", fontSize: 11, lineHeight: 1.4, color: P.sub }}>{val === "∞" ? "コスト∞のカードにだけ効きます" : "0〜999 と ∞"}</span>
      </div>
      <NumKeys v={val} onKey={onV} max={3} inf P={P} onOk={onGo} okLabel="宣言" okOff={val === ""} />
      {children}
    </div>
  );
}

// ---- 種族を選ぶ ----
const ROWS = { あ: "アイウエオヴ", か: "カキクケコ", さ: "サシスセソ", た: "タチツテト", な: "ナニヌネノ", は: "ハヒフヘホ", ま: "マミムメモ", や: "ヤユヨ", ら: "ラリルレロ", わ: "ワヲン" };
const plain = (c) => { const x = c.normalize("NFD")[0]; const i = "ァィゥェォッャュョヮ".indexOf(x); return i < 0 ? x : "アイウエオツヤユヨワ"[i]; }; // 濁点・小さい字を外す
export const kanaHead = (s) => { const c = plain(String(s || "")[0] || ""), u = c >= "ぁ" && c <= "ゖ" ? plain(String.fromCharCode(c.charCodeAt(0) + 0x60)) : c; return Object.values(ROWS).some((r) => r.includes(u)) ? u : "他"; };
export const kanaRow = (h) => Object.keys(ROWS).find((k) => ROWS[k].includes(h)) || "他";
export const raceList = (db) => { const m = new Map(), l = !db ? [] : Array.isArray(db) ? db : typeof db.values === "function" ? [...db.values()] : Array.isArray(db.list) ? db.list : Object.values(db); l.forEach((c) => ((c && Array.isArray(c.r) && c.r) || []).forEach((r) => r && !/[[［]/.test(r) && m.set(r, (m.get(r) || 0) + 1))); return [...m.keys()].sort((a, b) => a.localeCompare(b, "ja")); };

// near：場・手札・墓地などにある種族（多い順）。足りない分は、五十音のボタンでしぼり込む
export function RacePick({ near, onPick, P, sbtn }) {
  const { db } = useCards(true), [all, setAll] = useState(null), [row, setRow] = useState(null), [head, setHead] = useState(null);
  useEffect(() => { if (db && row && !all) setAll(raceList(db)); }, [db, row, all]);
  const inRow = (all || []).filter((r) => kanaRow(kanaHead(r)) === row), heads = [...new Set(inRow.map(kanaHead))].sort(), list = head && head !== "全" ? inRow.filter((r) => kanaHead(r) === head) : inRow;
  const chip = (r) => <button key={r} data-race={r} onClick={() => onPick(r)} style={sbtn(false, { minHeight: 38, padding: "4px 11px" })}>{r}</button>;
  const small = (on, w = 0) => sbtn(on, { minHeight: 40, minWidth: w, padding: "4px 0", justifyContent: "center", textAlign: "center", whiteSpace: "nowrap", fontSize: 15 });
  return (
    <div data-racepick="1">
      {near.length > 0 && !row && <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap" }}>{near.map(chip)}</div>}
      <div style={{ margin: "8px 0 4px", fontSize: 11, color: P.sub }}>ほかの種族は、最初の文字から探せます</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(42px, 1fr))", gap: 4, maxWidth: 620 }}>
        {[...Object.keys(ROWS), "他"].map((k) => <button key={k} data-kana={k} aria-pressed={row === k} onClick={() => (setRow(row === k ? null : k), setHead(null))} style={small(row === k)}>{k === "他" ? <span style={{ fontSize: 13 }}>漢字</span> : k}</button>)}
      </div>
      {row && !all && <div style={{ marginTop: 6, fontSize: 12, color: P.sub }}>読み込み中…</div>}
      {row && all && heads.length > 1 && <div style={{ display: "flex", gap: 5, marginTop: 6 }}>{["全", ...heads].map((h) => <button key={h} data-kana2={h} aria-pressed={(head || "全") === h} onClick={() => setHead(h)} style={small((head || "全") === h, 42)}>{h}</button>)}</div>}
      {row && all && <div style={{ display: "flex", gap: 5, marginTop: 6, flexWrap: "wrap", maxHeight: 170, overflowY: "auto" }}>{list.map(chip)}{!list.length && <span style={{ fontSize: 12, color: P.sub }}>この文字から始まる種族はありません</span>}</div>}
    </div>
  );
}
