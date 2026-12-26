// 12-26：自分で読み込んだプレイマットの画像の、位置と大きさを決める画面（プレイマットの設定から開く）
// 1本指で動かす・2本指で広げる／縮める。つまみでも同じことができる。縦の画面と横の画面は、範囲の形が違うので別々に決める
// 絵は対戦の画面と同じ matDraw で描く（薄さとカードの仮の並びも重ねる）。保存は playmat.js の matAdjSave（画像の割合で残す）
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { palette } from "./cards.jsx";
import { matAdj, matAdjSave, matZone, matFit, matPos, matPrep, matBlur, matDraw } from "./playmat.js";

const SA = (k, n) => `max(${n}px, var(--sa-${k}, env(safe-area-inset-${k}, 0px)))`;
// 仮の並び（範囲を100とした [左, 上, 幅, 高さ]）。zone：うすい枠、box：中の見えない枠、b：操作ボタン
const LAY = {
  t: { zone: [[2.7, 2.2, 94.6, 41], [2.7, 44.4, 94.6, 12.3], [2.7, 71, 94.6, 27.4]], box: [[2.7, 57.8, 27.8, 12.2], [31.8, 57.8, 32, 12.2], [65.2, 57.8, 32, 12.2]], face: [[13, 9.5, 23.5, 26.5], [38, 9.5, 23.5, 26.5], [63, 9.5, 23.5, 26.5], ...[7, 24, 41, 58, 75].map((x) => [x, 76.5, 17, 20.5])], back: [0, 1, 2, 3, 4].map((i) => [33.5 + i * 9.6, 45.6, 8.8, 10]) },
  y: { zone: [[10.2, 4, 78.2, 56.6], [10.2, 62.3, 24.5, 36], [35.4, 62.3, 53, 36]], box: [[0.8, 47.8, 8.8, 20.2], [0.8, 69.7, 8.8, 28.5], [89.1, 78, 10, 20.2], [89.1, -8, 10, 22.4], [89.1, 36.8, 4.8, 19.3]], face: [[35.6, 7, 8.6, 50.5], [45.1, 7, 8.6, 50.5], [54.6, 7, 8.6, 50.5], ...[49, 55, 61, 67, 73].map((x) => [x, 65.2, 5.4, 31.5])], back: [0, 1, 2, 3, 4].map((i) => [14.4 + i * 3.9, 70, 3.5, 20.5]) },
};
const box = ([x, y, w, h], st) => ({ position: "absolute", left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%`, boxSizing: "border-box", ...st });

export default function MatAdjust({ pic, veil = 45, onClose }) {
  const P = palette();
  const big = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(big), wide = vp.w > vp.h && vp.w >= 560;
  const [d, setD] = useState(() => (wide ? "y" : "t")); // どちらの画面を決めているか
  const [adj, setAdj] = useState(() => matAdj(pic.key)); // { t, y }。null＝自動
  const [im, setIm] = useState(null), [err, setErr] = useState(""), [cards, setCards] = useState(true), [touch, setTouch] = useState(false), [room, setRoom] = useState(null);
  const top = useRef(null), area = useRef(null), cv = useRef(null), ges = useRef({ p: new Map() });
  useEffect(() => { const f = () => setVp(big()); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  useEffect(() => { let on = true; matPrep(pic.src, "auto").then((x) => on && setIm(x), () => on && setErr("画像を読めませんでした")); return () => { on = false; }; }, [pic.src]);

  // ---- 枠の大きさ：実物の範囲 W×H を、空いている所に入るだけ大きく ----
  const [W, H] = useMemo(() => matZone(d), [d, vp]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => { const e = area.current; if (e && (!room || room.w !== e.clientWidth || room.h !== e.clientHeight)) setRoom({ w: e.clientWidth, h: e.clientHeight }); });
  const k = room ? Math.max(0.1, Math.min(1.6, (room.w - 4) / W, (room.h - 4) / H)) : 0, fw = Math.round(W * k), fh = Math.round(H * k);

  // ---- 絵：対戦の画面と同じ描き方 ----
  const a = adj[d], f = im ? matFit(im.width, im.height, W, H, a) : null;
  const blur = useMemo(() => (im ? matBlur(im, W, H) : null), [im, W, H]);
  useLayoutEffect(() => {
    const c = cv.current;
    if (!c || !im || !fw) return;
    const q = Math.min(2, window.devicePixelRatio || 1), w = Math.round(fw * q), h = Math.round(fh * q);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    matDraw(c.getContext("2d"), im, blur, w, h, a);
  }, [im, blur, fw, fh, a, wide]);

  // ---- 動かす ----
  // n：新しい大きさと場所（範囲 W×H の中の px）。はみ出しすぎ・空きすぎは matFit が直すので、直した後の物を残す
  const put = (n) => setAdj((o) => { const g = matFit(im.width, im.height, W, H, matPos(im.width, im.height, W, H, n)); return { ...o, [d]: matPos(im.width, im.height, W, H, g) }; });
  const lo = im ? Math.min(W / im.width, H / im.height) : 1, hi = im ? Math.max(W / im.width, H / im.height) * 4 : 2; // 大きさの下と上（全体が見える〜埋まる大きさの4倍）
  // f0 の (cx, cy) にある所を (px, py) へ持って行き、m 倍にする
  const move = (f0, cx, cy, px, py, m) => { const w = Math.max(lo * im.width, Math.min(hi * im.width, f0.w * m)), r = w / f0.w; put({ w, x: px - (cx - f0.x) * r, y: py - (cy - f0.y) * r }); };
  const mid = (l) => ({ x: l.reduce((s, p) => s + p.x, 0) / l.length, y: l.reduce((s, p) => s + p.y, 0) / l.length, r: l.length > 1 ? Math.max(20, Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y)) : 0 });
  const at = (e) => { const r = cv.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k }; };
  const start = () => { const g = ges.current, l = [...g.p.values()]; g.s = l.length ? { ...mid(l), f } : null; setTouch(l.length > 0); }; // 指の数が変わるたびに、そこから数え直す
  const down = (e) => { const g = ges.current; if (!im || g.p.size >= 2 || (e.pointerType === "mouse" && e.button)) return; try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* 古い端末 */ } g.p.set(e.pointerId, at(e)); start(); };
  const drag = (e) => { const g = ges.current; if (!g.p.has(e.pointerId) || !g.s) return; g.p.set(e.pointerId, at(e)); const m = mid([...g.p.values()]); move(g.s.f, g.s.x, g.s.y, m.x, m.y, g.s.r ? m.r / g.s.r : 1); };
  const up = (e) => { if (ges.current.p.delete(e.pointerId)) start(); };
  // ページの方の拡大・スクロールを止める（この画面が開いている間だけ）。マウスのホイールは大きさ
  const wheel = useRef(null); wheel.current = (e) => { if (!im) return; const p = at(e); move(f, p.x, p.y, p.x, p.y, Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.004)); };
  useEffect(() => {
    ges.current.p.clear(); setTouch(false);
    const el = top.current, ar = area.current, no = (e) => e.cancelable && e.preventDefault(), two = (e) => e.touches.length > 1 && no(e), wh = (e) => { no(e); wheel.current(e); }, o = { passive: false };
    el.addEventListener("gesturestart", no, o); el.addEventListener("gesturechange", no, o); el.addEventListener("touchmove", two, o); ar.addEventListener("touchmove", no, o); ar.addEventListener("wheel", wh, o);
    return () => { el.removeEventListener("gesturestart", no, o); el.removeEventListener("gesturechange", no, o); el.removeEventListener("touchmove", two, o); ar.removeEventListener("touchmove", no, o); ar.removeEventListener("wheel", wh, o); };
  }, [wide]); // 端末を回すと並べ方が変わり、枠が作り直される

  // ---- つまみ（0〜100）。左右・上下は、動かせる幅の中のどこか。右・下へ動かすと絵も右・下へ ----
  const sx = f ? W - f.w : 0, sy = f ? H - f.h : 0, canX = Math.abs(sx) > 1, canY = Math.abs(sy) > 1;
  const pc = (v, s) => Math.round((s < 0 ? 1 - v / s : v / s) * 100), un = (p, s) => (s < 0 ? (1 - p / 100) * s : (p / 100) * s);
  const SL = f ? [
    ["size", "大きさ", Math.round((Math.log(f.w / im.width / lo) / Math.log(hi / lo)) * 100), true, (v) => move(f, W / 2, H / 2, W / 2, H / 2, (im.width * lo * (hi / lo) ** (v / 100)) / f.w)],
    ["x", "左右", canX ? pc(f.x, sx) : 50, canX, (v) => put({ ...f, x: un(v, sx) })],
    ["y", "上下", canY ? pc(f.y, sy) : 50, canY, (v) => put({ ...f, y: un(v, sy) })],
  ] : [];
  const done = () => (matAdjSave(pic.key, adj) ? onClose() : setErr("保存できませんでした。もう一度押してください"));

  const dark = P.bg && /^#[0-3]/.test(P.bg), v = Math.max(0, Math.min(90, veil)) / 100, L = LAY[d];
  const bt = (main, off) => ({ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 44, padding: "6px 14px", boxSizing: "border-box", borderRadius: 10, border: `1px solid ${main ? P.accent : P.line}`, background: main ? P.accent : P.card, color: main ? "#fff" : P.text, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", whiteSpace: "nowrap", cursor: "pointer", opacity: off ? 0.45 : 1 });
  const tabs = (
    <div role="tablist" style={{ display: "flex", borderRadius: 10, overflow: "hidden", border: `1px solid ${P.line}`, flexShrink: 0 }}>
      {[["t", "縦の画面"], ["y", "横の画面"]].map(([id, l]) => <button key={id} role="tab" aria-selected={d === id} data-matdir={id} onClick={() => { ges.current.p.clear(); setTouch(false); setD(id); }} style={{ flex: 1, minHeight: 44, border: 0, padding: "2px 8px", background: d === id ? P.accent : P.card, color: d === id ? "#fff" : P.text, fontFamily: "inherit", fontSize: 13.5, fontWeight: 700, cursor: "pointer" }}>{l}<span style={{ display: "block", fontSize: 10.5, fontWeight: 400, opacity: 0.85 }}>{adj[id] ? "自分で決めた位置" : "自動"}</span></button>)}
    </div>
  );
  const ctl = (
    <>
      <div style={{ flexShrink: 0 }}>
        {SL.map(([id, l, val, on, go]) => (
          <label key={id} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 42, fontSize: 13.5, opacity: on ? 1 : 0.4 }}>
            <span style={{ width: 44 }}>{l}</span>
            <input data-matsl={id} type="range" min={0} max={100} step={1} value={val} disabled={!on} onChange={(e) => go(+e.target.value)} style={{ flex: 1, minWidth: 0, height: 32, accentColor: P.accent }} />
          </label>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
        <button data-matcards="1" aria-pressed={cards} onClick={() => setCards(!cards)} style={{ ...bt(false), flex: 1 }}>{cards ? "カードを隠す" : "カードを重ねる"}</button>
        <button data-matreset="1" disabled={!a} onClick={() => setAdj((o) => ({ ...o, [d]: null }))} style={{ ...bt(false, !a), flex: 1 }}>元に戻す</button>
      </div>
    </>
  );
  const head = (
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
      <b style={{ flex: 1, minWidth: 0, fontSize: 16 }}>位置と大きさ</b>
      <button data-matcancel="1" onClick={onClose} style={bt(false)}>やめる</button>
      <button data-matok="1" onClick={done} style={bt(true)}>決定</button>
    </div>
  );
  const note = <div style={{ flexShrink: 0, fontSize: 12, lineHeight: 1.45, textAlign: "center", color: err ? P.accent : P.sub }}>{err || "1本指で動かす・2本指で大きさを変える"}{!err && d === "y" && !wide && <span style={{ display: "block" }}>スマホを横にすると、大きく見ながら決められます</span>}</div>;
  const stage = (
    <div ref={area} data-matstage="1" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} style={{ flex: 1, minWidth: 0, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none", cursor: "grab", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}>
      <div data-matframe={d} style={{ position: "relative", flexShrink: 0, width: fw, height: fh, overflow: "hidden", borderRadius: 8, outline: `2px solid ${P.line}`, background: P.card, pointerEvents: "none" }}>
        <canvas ref={cv} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
        <div style={{ position: "absolute", inset: 0, background: `rgba(${dark ? "0,0,0" : "255,255,255"},${v})` }} />
        {cards && (
          <div data-matmock="1" aria-hidden="true" style={{ position: "absolute", inset: 0, opacity: touch ? 0.3 : 1, transition: "opacity .15s" }}>
            {L.zone.map((r, i) => <div key={"z" + i} style={box(r, { borderRadius: 10 * k, background: dark ? "rgba(140,155,210,.1)" : "rgba(255,255,255,.3)", border: `1px solid ${dark ? "rgba(140,155,210,.25)" : "rgba(120,100,60,.25)"}` })} />)}
            {L.box.map((r, i) => <div key={"b" + i} style={box(r, { borderRadius: 8 * k, background: P.card, border: `1px solid ${P.line}` })} />)}
            {L.back.map((r, i) => <div key={"s" + i} style={box(r, { borderRadius: 3 * k, background: "linear-gradient(135deg, #2a3f7a, #16224a)", border: `${Math.max(1, 1.5 * k)}px solid #c8a24a` })} />)}
            {L.face.map((r, i) => <div key={"f" + i} style={box(r, { borderRadius: 5 * k, background: `linear-gradient(${["#5b7fb8", "#b8804f", "#6a9a5e", "#8a6aa8", "#b85f5f"][i % 5]} 0 52%, #efe9da 52%)`, border: `${Math.max(1, 2.5 * k)}px solid #1d1d22` })} />)}
          </div>
        )}
      </div>
    </div>
  );
  return (
    <div ref={top} data-matadjust="1" role="dialog" aria-label="位置と大きさ" style={{ position: "fixed", inset: 0, zIndex: 61, display: "flex", flexDirection: wide ? "row" : "column", gap: wide ? 14 : 8, touchAction: "none", overscrollBehavior: "none", background: P.bg, color: P.text, boxSizing: "border-box", padding: `${SA("top", 10)} ${SA("right", 14)} ${SA("bottom", 12)} ${SA("left", 14)}` }}>
      {wide ? <>{stage}<div style={{ width: 268, flexShrink: 0, display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", touchAction: "pan-y" }}>{head}{tabs}{ctl}{note}</div></> : <>{head}{tabs}{stage}{note}{ctl}</>}
    </div>
  );
}
