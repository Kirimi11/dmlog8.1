// 12-25：プレイマットの設定（「デッキ」のタブの中）。選んだ1つを、対戦・CPU対戦・一人回しの全部で使う
// 保存先は前と同じ：端末の dmlog_solo_opt（mat・matVeil・matOpp）と、自分の画像（playmat.js の IndexedDB）
import React, { useEffect, useState } from "react";
import { palette } from "./cards.jsx";
import { SetRow } from "./SoloMenu.jsx";
import { MATS, matLoad, matSave, matShrink } from "./playmat.js";
import { offMat, offMatList } from "./officialMats.js";

const KEY = "dmlog_solo_opt";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; } };
const SA = (k, n) => `max(${n}px, var(--sa-${k}, env(safe-area-inset-${k}, 0px)))`;

// マットの小さい絵：絵の所（crop）だけを、ゆがめずに枠いっぱいに出す。画面に入るまで読まない
function MatPic({ m }) {
  const [st, setSt] = useState({ opacity: 0 });
  const fit = (e) => { const i = e.currentTarget, W = i.parentElement.clientWidth, H = i.parentElement.clientHeight, [x, y, w, h] = m.crop || [0, 0, 1, 1], iw = i.naturalWidth, ih = i.naturalHeight, k = Math.max(W / (iw * w), H / (ih * h)); setSt({ width: iw * k, height: ih * k, left: W / 2 - (x + w / 2) * iw * k, top: H / 2 - (y + h / 2) * ih * k }); };
  return <img src={m.thumb} alt="" loading="lazy" decoding="async" onLoad={fit} style={{ position: "absolute", maxWidth: "none", width: "100%", height: "100%", left: 0, top: 0, ...st }} />;
}

export default function MatSettings({ onClose }) {
  const P = palette();
  const [o, setO] = useState(() => ({ mat: "none", matVeil: 45, matOpp: true, ...read() }));
  const [img, setImg] = useState(null), [err, setErr] = useState(""), [help, setHelp] = useState(false);
  const groups = [...new Set(offMatList.map((m) => m.group))], big = offMatList.length > 24, [grp, setGrp] = useState(() => (offMat(o.mat) || offMatList[0] || {}).group); // 多い時は、組を選んで1つずつ出す
  useEffect(() => { let on = true; matLoad().then((d) => on && setImg(d), () => {}); return () => { on = false; }; }, []);
  const save = (x) => { setO((v) => ({ ...v, ...x })); try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...x })); } catch { setErr("保存できませんでした"); } };
  const pickImg = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    setErr("");
    try { const d = await matShrink(f); await matSave(d); setImg(d); save({ mat: "img" }); } catch (x) { setErr(x.message || "保存できませんでした"); }
  };
  const now = MATS.find((m) => m.id === o.mat) || offMat(o.mat) || MATS[0];
  const bgOf = (m) => (m.id === "img" ? (img ? `url("${img}") center / cover` : P.card) : m.bg || P.card);
  const cell = (m, h) => (
    <button key={m.id} data-mat={m.id} aria-pressed={o.mat === m.id} aria-label={`プレイマット：${m.label}`} onClick={() => save({ mat: m.id })} style={{ padding: 3, border: `2.5px solid ${o.mat === m.id ? P.accent : "transparent"}`, borderRadius: 11, background: "none", color: P.text, fontFamily: "inherit", cursor: "pointer" }}>
      <span style={{ position: "relative", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", height: h, borderRadius: 7, border: `1px solid ${P.line}`, boxSizing: "border-box", background: bgOf(m), color: P.sub, fontSize: 15 }}>{m.id === "none" ? "－" : ""}{m.thumb && <MatPic m={m} />}</span>
      <span style={{ display: "block", marginTop: 3, fontSize: 11, lineHeight: 1.35, minHeight: 15 }}>{m.label}</span>
    </button>
  );
  const grid = (min, list, h) => <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 6 }}>{list.map((m) => cell(m, h))}</div>;
  const head = (t, sub) => <div style={{ margin: "18px 2px 7px" }}><b style={{ fontSize: 13.5 }}>{t}</b>{sub && <span style={{ marginLeft: 8, fontSize: 11.5, color: P.sub }}>{sub}</span>}</div>;
  const bt = (main) => ({ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "6px 16px", boxSizing: "border-box", borderRadius: 10, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  return (
    <div data-matsettings="1" role="dialog" aria-label="プレイマット" style={{ position: "fixed", inset: 0, zIndex: 60, overflowY: "auto", overscrollBehavior: "contain", background: P.bg, color: P.text, boxSizing: "border-box", padding: `${SA("top", 12)} ${SA("right", 14)} ${SA("bottom", 24)} ${SA("left", 14)}` }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 17 }}>プレイマット</b><span style={{ display: "block", fontSize: 12, color: P.sub }}>いま：{now.label}</span></span>
          <button onClick={onClose} style={bt(false)}>閉じる</button>
        </div>
        {offMatList.length > 0 && head("本物のマット", "人との対戦では相手にも見えます")}
        {big && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>{groups.map((g) => <button key={g} aria-pressed={g === grp} onClick={() => setGrp(g)} style={{ ...bt(g === grp), padding: "6px 12px" }}>{g}（{offMatList.filter((m) => m.group === g).length}）</button>)}</div>}
        {groups.filter((g) => !big || g === grp).map((g) => <div key={g} data-matgroup={g} style={{ marginBottom: 8 }}>{!big && <div style={{ margin: "2px 2px 4px", fontSize: 12, color: P.sub }}>{g}</div>}{grid(130, offMatList.filter((m) => m.group === g), 76)}</div>)}
        {head("色と柄", "人との対戦では相手にも見えます")}
        {grid(84, MATS.filter((m) => m.id !== "img"), 44)}
        {head("自分の画像", "自分の画面にだけ出ます")}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          {img && <div style={{ width: 136 }}>{cell({ ...MATS.find((m) => m.id === "img"), label: "この画像を使う" }, 76)}</div>}
          <label style={bt(!img)}>{img ? "画像を変える" : "画像を選ぶ"}<input type="file" accept="image/*" style={{ display: "none" }} onChange={pickImg} /></label>
          {img && <button style={bt(false)} onClick={() => { matSave(null).catch(() => {}); setImg(null); if (o.mat === "img") save({ mat: "none" }); }}>画像を消す</button>}
        </div>
        {err && <div style={{ marginTop: 6, fontSize: 12, color: P.accent }}>{err}</div>}
        {head("見え方")}
        <div style={{ border: `1px solid ${P.line}`, borderRadius: 10, overflow: "hidden", background: P.card }}>
          <SetRow P={P} id="matOpp" label="相手のマットを表示" help="人との対戦で、相手が選んだマットを相手の側に出します。" first open={help} onHelp={() => setHelp(!help)} on={o.matOpp !== false} onToggle={() => save({ matOpp: o.matOpp === false })} />
          <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 46, padding: "0 12px", borderTop: `1px solid ${P.line}`, fontSize: 13.5 }}>
            <span style={{ whiteSpace: "nowrap" }}>マットを薄く</span>
            <input type="range" min={0} max={90} step={5} value={o.matVeil ?? 45} onChange={(e) => save({ matVeil: +e.target.value })} style={{ flex: 1, minWidth: 0 }} />
            <span style={{ width: 38, textAlign: "right", color: P.sub, fontSize: 12.5 }}>{o.matVeil ?? 45}%</span>
          </label>
        </div>
      </div>
    </div>
  );
}
