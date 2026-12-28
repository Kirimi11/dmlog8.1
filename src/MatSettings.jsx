// 12-25：プレイマットの設定（「デッキ」のタブの中）。選んだ1つを、対戦・CPU対戦・一人回しの全部で使う
// 保存先は前と同じ：端末の dmlog_solo_opt（mat・matPic・matVeil・matOpp）と、自分の画像（playmat.js の IndexedDB）と、その位置と大きさ（dmlog_mat_adj。src/MatAdjust.jsx）
import React, { useEffect, useState } from "react";
import { OnBack, BackBtn } from "./PageBox.jsx";
import { palette } from "./cards.jsx";
import { SetRow } from "./SoloMenu.jsx";
import { MATS, matList, matSave, matShrink, matErr } from "./playmat.js";
import MatAdjust from "./MatAdjust.jsx";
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
  const [pics, setPics] = useState([]), [err, setErr] = useState(""), [help, setHelp] = useState(false), [del, setDel] = useState(null), [adj, setAdj] = useState(null); // pics：自分の画像（新しい順）、del：消すか聞いている画像、adj：位置と大きさを決めている画像
  useEffect(() => { let on = true; matList().then((d) => on && setPics(d), () => {}); return () => { on = false; }; }, []);
  const save = (x) => { setO((v) => ({ ...v, ...x })); try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...x })); } catch { setErr("保存できませんでした"); } };
  const pickImg = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    setErr("");
    try {
      const src = await matShrink(f), key = "m" + String(Date.now()).padStart(14, "0");
      await matSave(src, key); setPics((l) => [{ key, src }, ...l]); save({ mat: "img", matPic: key }); setAdj({ key, src }); // 足した直後に、位置と大きさを決める画面を開く（「やめる」なら自動の置き方）
    } catch (x) { setErr(matErr(x)); }
  };
  const delPic = async (key) => {
    setDel(null); setErr("");
    try { await matSave(null, key); } catch { return setErr("消せませんでした。もう一度押してください"); }
    setPics((l) => l.filter((p) => p.key !== key));
    if (o.mat === "img" && picKey === key) save({ mat: "none", matPic: "" }); // 使っていた画像を消したら、普段の背景に戻す
  };
  const picKey = o.matPic || "mat", now = MATS.find((m) => m.id === o.mat) || offMat(o.mat) || MATS[0];
  const bgOf = (m) => m.bg || P.card;
  const cell = (m, h) => (
    <button key={m.id} data-mat={m.id} aria-pressed={o.mat === m.id} aria-label={`プレイマット：${m.label}`} onClick={() => save({ mat: m.id })} style={{ padding: 3, border: `2.5px solid ${o.mat === m.id ? P.accent : "transparent"}`, borderRadius: 11, background: "none", color: P.text, fontFamily: "inherit", cursor: "pointer" }}>
      <span style={{ position: "relative", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", height: h, borderRadius: 7, border: `1px solid ${P.line}`, boxSizing: "border-box", background: bgOf(m), color: P.sub, fontSize: 15 }}>{m.id === "none" ? "－" : ""}{m.thumb && <MatPic m={m} />}</span>
      <span style={{ display: "block", marginTop: 3, fontSize: 11, lineHeight: 1.35, minHeight: 15 }}>{m.label}</span>
    </button>
  );
  const grid = (min, list, h) => <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${min}px, 1fr))`, gap: 6, alignItems: "start" }}>{list.map((m) => cell(m, h))}</div>;
  const head = (t, sub) => <div style={{ margin: "18px 2px 7px" }}><b style={{ fontSize: 13.5 }}>{t}</b>{sub && <span style={{ marginLeft: 8, fontSize: 11.5, color: P.sub }}>{sub}</span>}</div>;
  const bt = (main) => ({ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "6px 16px", boxSizing: "border-box", borderRadius: 10, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  return (
    <div data-matsettings="1" role="dialog" aria-label="プレイマット" style={{ position: "fixed", inset: 0, zIndex: 60, overflowY: "auto", overscrollBehavior: "contain", background: P.bg, color: P.text, boxSizing: "border-box", padding: `${SA("top", 12)} ${SA("right", 14)} ${SA("bottom", 24)} ${SA("left", 14)}` }}>
      <div style={{ maxWidth: 720, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <OnBack f={onClose} />
          <BackBtn P={P} onClick={onClose} />
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 17 }}>プレイマット</b><span style={{ display: "block", fontSize: 12, color: P.sub }}>いま：{now.label}</span></span>
        </div>
        {head("自分の画像", "この端末だけに保存。相手には見えません")}
        <div data-mypics="1" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 6, alignItems: "start" }}>
          <label style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, height: 78, margin: 5.5, boxSizing: "border-box", borderRadius: 7, border: `1.5px dashed ${P.line}`, background: P.card, color: P.accent, fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            <span aria-hidden="true" style={{ fontSize: 22, lineHeight: 1, fontWeight: 400 }}>＋</span>画像を足す<input type="file" accept="image/*" style={{ display: "none" }} onChange={pickImg} />
          </label>
          {pics.map((p, i) => { const on = o.mat === "img" && picKey === p.key, nm = `画像 ${pics.length - i}`; return (
            <div key={p.key} style={{ position: "relative" }}>
              <button data-mypic={p.key} aria-pressed={on} aria-label={`自分の画像：${nm}`} onClick={() => save({ mat: "img", matPic: p.key })} style={{ display: "block", width: "100%", padding: 3, border: `2.5px solid ${on ? P.accent : "transparent"}`, borderRadius: 11, background: "transparent", color: P.text, cursor: "pointer", fontFamily: "inherit" }}>
                <span style={{ display: "block", height: 76, borderRadius: 7, border: `1px solid ${P.line}`, boxSizing: "border-box", background: `url("${p.src}") center / cover` }} />
                <span style={{ display: "block", marginTop: 3, fontSize: 11, lineHeight: 1.35, minHeight: 15 }}>{nm}{on ? "（使用中）" : ""}</span>
              </button>
              <button data-delpic={p.key} aria-label={`${nm}を消す`} onClick={() => setDel(p)} style={{ position: "absolute", top: 0, right: 0, width: 44, height: 44, padding: 0, border: 0, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ width: 26, height: 26, borderRadius: 13, background: "rgba(0,0,0,.72)", color: "#fff", fontSize: 16, lineHeight: "26px", textAlign: "center" }}>×</span>
              </button>
              <button data-adjpic={p.key} aria-label={`${nm}の位置と大きさ`} onClick={() => setAdj(p)} style={{ display: "block", width: "calc(100% - 11px)", minHeight: 40, margin: "2px 5.5px 8px", padding: "4px 2px", boxSizing: "border-box", borderRadius: 9, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontFamily: "inherit", fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>位置と大きさ</button>
            </div>
          ); })}
        </div>
        {err && <div style={{ marginTop: 6, fontSize: 12, color: P.accent }}>{err}</div>}
        {offMatList.length > 0 && head(`公式のマット（${offMatList.length}枚）`, "人との対戦では相手にも見えます")}
        <div data-offmats="1">{grid(130, offMatList, 76)}</div>
        {head("なし・色と柄", "人との対戦では相手にも見えます")}
        {grid(84, MATS.filter((m) => m.id !== "img"), 44)}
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
      {adj && <MatAdjust key={adj.key} pic={adj} veil={o.matVeil ?? 45} onClose={() => setAdj(null)} />}
      {del && (
        <div onClick={() => setDel(null)} style={{ position: "fixed", inset: 0, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, background: "rgba(0,0,0,.6)" }}>
          <div role="alertdialog" aria-label="画像を消す" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 320, boxSizing: "border-box", padding: 16, borderRadius: 14, background: P.card, border: `1px solid ${P.line}` }}>
            <div style={{ height: 130, borderRadius: 8, background: `url("${del.src}") center / contain no-repeat` }} />
            <div style={{ margin: "12px 2px 14px", fontSize: 14.5, lineHeight: 1.5 }}><b>この画像を消しますか？</b>{o.mat === "img" && picKey === del.key && <span style={{ display: "block", fontSize: 12.5, color: P.sub }}>使用中なので、消すと普段の背景に戻ります。</span>}</div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}><button onClick={() => setDel(null)} style={bt(false)}>やめる</button><button data-delok="1" onClick={() => delPic(del.key)} style={bt(true)}>消す</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
