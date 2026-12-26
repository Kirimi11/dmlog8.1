// 対戦の画面の見た目（12-26）：相手の手札を裏向きのカードの並びで出す OppHand、お互いにかかっている効果の札 EffTags、札を押した時の中身 EffDetail
// 効果の中身を作るのは src/plEff.js。ここは見た目だけで、盤面の広さは変えない（札は場の枠のふちに重ねて置く）
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CardImage } from "./cards.jsx";

export const EFF_CSS =
  "@keyframes dmOhInK{0%{opacity:0;translate:0 -14px;scale:1.25}60%{opacity:1;translate:0 0;scale:1}}.dmOhIn{animation:dmOhInK .45s ease-out both}" +
  "@keyframes dmOhOutK{0%{opacity:1}100%{opacity:0;translate:0 12px}}.dmOhOut{animation:dmOhOutK 1.1s ease-in .15s both}" +
  "@keyframes dmOhGK{0%,70%{opacity:1}100%{opacity:0}}.dmOhG{animation:dmOhGK 2s linear both}" +
  "@keyframes dmTagNewK{0%{opacity:0;scale:1.35}14%{opacity:1;scale:1}14%,80%{box-shadow:0 0 0 2px #ffd34d,0 0 12px 3px rgba(255,211,77,.8)}100%{box-shadow:none}}.dmTagNew{animation:dmTagNewK 2.4s ease-out}" +
  "@keyframes dmTagHitK{0%,100%{box-shadow:none;translate:0 0}10%,50%{translate:-3px 0}30%,70%{translate:3px 0}10%,85%{box-shadow:0 0 0 2.5px #ff7a5c,0 0 14px 4px rgba(255,110,80,.85)}}.dmTagHit{animation:dmTagHitK 1.3s ease-out}" +
  "@keyframes dmTagEndK{0%,75%{opacity:.85}100%{opacity:0}}.dmTagEnd{animation:dmTagEndK 2.2s ease-in both}" +
  "@media (prefers-reduced-motion:reduce){.dmOhIn,.dmOhOut,.dmTagNew,.dmTagHit{animation-duration:.01s}}";

// 増えた・減った数。続けて変わった時は足し合わせ、2秒で消す
function useDelta(n) {
  const was = useRef(n), [d, setD] = useState({ n: 0, k: 0 });
  useLayoutEffect(() => {
    const x = n - was.current;
    was.current = n;
    if (x) setD((p) => ({ n: p.n && Math.sign(p.n) === Math.sign(x) ? p.n + x : x, k: p.k + 1 }));
  }, [n]);
  useEffect(() => {
    if (!d.n) return;
    const t = setTimeout(() => setD((p) => ({ ...p, n: 0 })), 2000);
    return () => clearTimeout(t);
  }, [d.k]);
  return d;
}

// 相手の手札。w：並べられる幅、cw：カードの幅。多い時は重ねて幅に収める。col：横の画面（字が上、カードが下）
export function OppHand({ n, w, cw, col, onClick, line, bg, text, sub }) {
  const d = useDelta(n), out = d.n < 0 ? Math.min(-d.n, 6) : 0, all = n + out, ch = Math.round(cw * 1.4);
  const step = all > 1 ? Math.min(cw + 2, (w - cw) / (all - 1)) : 0;
  const count = (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "baseline", gap: 3, whiteSpace: "nowrap", flexShrink: 0 }}>
      <span style={{ color: sub, fontSize: 10.5 }}>手札</span>
      <b style={{ fontSize: 16, lineHeight: 1, color: n ? text : "#ff9d8a", fontVariantNumeric: "tabular-nums" }}>{n}</b>
      {d.n !== 0 && <b key={d.k} data-ohd={d.n} className="dmOhG" style={{ position: "absolute", zIndex: 2, right: -4, top: col ? -3 : -13, transform: col ? "translateX(100%)" : "none", padding: "0 5px", borderRadius: 8, background: d.n > 0 ? "#1f8a4c" : "#c23b2c", color: "#fff", fontSize: 11, lineHeight: "15px", pointerEvents: "none" }}>{d.n > 0 ? `＋${d.n}` : `−${-d.n}`}</b>}
    </span>
  );
  const backs = (
    <span aria-hidden="true" style={{ position: "relative", display: "block", width: w, height: ch, flexShrink: 0 }}>
      {all === 0 && <span style={{ position: "absolute", left: 0, top: 0, height: ch, boxSizing: "border-box", padding: "0 8px", display: "flex", alignItems: "center", borderRadius: 4, border: `1.5px dashed ${sub}`, color: sub, fontSize: 10.5, whiteSpace: "nowrap" }}>なし</span>}
      {Array.from({ length: all }, (_, i) => {
        const gone = i >= n, fresh = d.n > 0 && !gone && i >= n - d.n;
        return <span key={`${i}${fresh ? `n${d.k}` : gone ? `o${d.k}` : ""}`} className={fresh ? "dmOhIn" : gone ? "dmOhOut" : undefined} style={{ position: "absolute", left: Math.round(i * step), top: 0, width: cw, height: ch, boxSizing: "border-box", borderRadius: Math.max(2, Math.round(cw / 9)), background: gone ? "#7a2230" : "linear-gradient(135deg,#2a3f7a,#14204a)", border: `1px solid ${gone ? "#ff9d8a" : "#c9a64a"}`, boxShadow: fresh ? "0 0 0 1.5px #57d98c, 0 0 8px rgba(87,217,140,.8)" : "-1px 0 2px rgba(0,0,0,.35)", transition: "left .2s, box-shadow .3s" }} />;
      })}
    </span>
  );
  return (
    <button data-opphand={n} onClick={onClick || undefined} disabled={!onClick} aria-label={`相手の手札 ${n}枚`} style={{ position: "relative", display: "flex", ...(col ? { flexDirection: "column", justifyContent: "center", gap: 4, width: "100%", height: ch + 28 } : { alignItems: "center", gap: 6 }), alignItems: "center", boxSizing: "border-box", padding: col ? "2px 3px" : "2px 6px", margin: 0, borderRadius: 9, border: `1px solid ${line}`, background: bg, color: text, fontFamily: "inherit", cursor: onClick ? "pointer" : "default", flexShrink: 0 }}>
      {count}
      {backs}
    </button>
  );
}

const SIDE = { me: { bg: "#10284f", line: "#5ec8ff", head: "#1d5fae", name: "あなたに" }, opp: { bg: "#43160f", line: "#e0614b", head: "#a53a28", name: "相手に" } };
const ICON = { ban: ["#ff6b57", <><circle cx="6" cy="6" r="4.6" /><path d="M2.8 2.8l6.4 6.4" /></>], plus: ["#57d98c", <path d="M6 1.6v8.8M1.6 6h8.8" />], cond: ["#d5c46a", <><circle cx="6" cy="6" r="4.6" strokeDasharray="2 2" /><path d="M6 3.4v3M6 8.3v.3" /></>], note: ["#b9c6ea", <path d="M2 10l1-3L8.5 1.5l2 2L5 9z" />] };
export const EffIcon = ({ kind, size = 11 }) => <svg width={size} height={size} viewBox="0 0 12 12" fill="none" stroke={ICON[kind][0]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }} aria-hidden="true">{ICON[kind][1]}</svg>;
const cut = (u) => u.replace(/^次の/, "").replace(/まで$/, "");
const wOf = (t, fs) => [...String(t)].reduce((a, c) => a + (c.charCodeAt(0) < 0x2000 ? 0.62 : 1), 0) * fs;

// 札の列。mode "row"：w の幅に1行で。"col"：横の画面の左の列に縦に積む（入る数は高さを測って決める）
// hit：いま操作を止めた効果 { key, k }。消えた札は、しばらく「終了」と出してから消す
export function EffTags({ rows, side, mode, w, hit, dim, still /* リプレイ：動きなし */, onOpen, end, style, who = null /* 観戦：{ me:"先攻に", opp:"後攻に" } */ }) {
  const list = rows.filter((r) => r.side === side), K = list.map((r) => r.key).join("\n");
  const was = useRef(null), [ex, setEx] = useState({ add: {}, gone: [] }), el = useRef(null), [room, setRoom] = useState(0);
  useEffect(() => {
    const p = was.current;
    was.current = list;
    if (!p || still) return;
    const now = Date.now(), add = list.filter((r) => !p.some((q) => q.key === r.key)), src = (r) => r.items.flatMap((i) => i.srcs.map((q) => q[0])).join();
    const gone = p.filter((q) => !list.some((r) => r.key === q.key || (r.kind === q.kind && src(r) === src(q)))); // 数だけ変わった（「コスト3以下」→「コスト4以下」）は、終わったとは言わない
    if (!add.length && !gone.length) return;
    setEx((x) => ({ add: { ...Object.fromEntries(Object.entries(x.add).filter(([, t]) => now - t < 2400)), ...Object.fromEntries(add.map((r) => [r.key, now])) }, gone: [...x.gone.filter((g) => now - g.at < 2200 && !list.some((r) => r.key === g.r.key)), ...gone.map((r) => ({ r, at: now }))] }));
  }, [K]);
  useEffect(() => {
    if (!ex.gone.length && !Object.keys(ex.add).length) return;
    const t = setTimeout(() => setEx({ add: {}, gone: [] }), 2500);
    return () => clearTimeout(t);
  }, [ex]);
  useLayoutEffect(() => { if (mode === "col" && el.current && Math.abs(el.current.offsetHeight - (end ? 7 : 0) - room) > 1) setRoom(el.current.offsetHeight - (end ? 7 : 0)); });
  const S = who ? { ...SIDE[side], name: who[side] } : SIDE[side], all = [...ex.gone.map((g) => ({ ...g.r, end: true })), ...(hit && list.some((r) => r.key === hit.key) ? [list.find((r) => r.key === hit.key), ...list.filter((r) => r.key !== hit.key)] : list)];
  const cls = (r) => (r.end ? "dmTagEnd" : hit && hit.key === r.key ? "dmTagHit" : ex.add[r.key] ? "dmTagNew" : undefined);
  const base = { pointerEvents: "auto", boxSizing: "border-box", border: `1px solid ${S.line}`, background: S.bg, color: "#fff", fontFamily: "inherit", fontWeight: 700, cursor: "pointer", touchAction: "manipulation" };
  const open = (r) => (e) => { e.stopPropagation(); onOpen(r ? r.key : true); };
  const tagA = (r) => `${S.name}${r.end ? "かかっていた" : "かかっている"}効果：${r.short}${r.until ? `（${r.until}）` : ""}`;
  if (mode === "col") {
    const head = 16, fs = (r) => (wOf(r.short, 1) > 14 ? 9 : 10), ln = (r) => Math.max(1, Math.min(3, Math.ceil((wOf(r.short, fs(r)) + 12) / 74))), H = (r) => 4 + 12 * ln(r) + (r.until || r.end ? 10 : 0), sum = (l) => l.reduce((a, r) => a + H(r) + 3, head);
    const show = sum(all) - 3 <= room ? all : all.reduce((l, r) => (!l.length || sum([...l, r]) - 3 <= room ? [...l, r] : l), []), rest = list.filter((r) => !show.some((q) => !q.end && q.key === r.key)).length;
    return (
      <div ref={el} data-efftags={side} data-n={list.length} style={{ position: "relative", flex: `${Math.min(3, all.length)} 1 0`, minHeight: 0, ...style }}>
        {room > 24 && all.length > 0 && (
          <div style={{ position: "absolute", left: 0, right: 0, [end ? "bottom" : "top"]: end ? 7 : 0, display: "flex", flexDirection: "column", gap: 3, opacity: dim ? 0.28 : 1 }}>
            <span style={{ height: head - 3, display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 9.5, lineHeight: "10px", fontWeight: 800, color: S.line, whiteSpace: "nowrap" }}>{S.name}{rest > 0 && <button className="dmTagT" data-effmore={rest} onClick={open(null)} style={{ ...base, position: "relative", height: 13, padding: "0 6px", borderRadius: 7, fontSize: 9.5, lineHeight: "11px" }}>ほか{rest}</button>}</span>
            {show.map((r) => (
              <button key={`${r.key}${hit && hit.key === r.key ? hit.k : ""}`} data-efftag={r.key} className={cls(r)} onClick={open(r)} aria-label={tagA(r)} style={{ ...base, height: H(r), flexShrink: 0, borderRadius: 7, padding: "1px 3px", display: "flex", flexDirection: "column", justifyContent: "center", opacity: r.kind === "cond" || r.kind === "note" ? 0.75 : 1 }}>
                <span style={{ display: "-webkit-box", WebkitLineClamp: ln(r), WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: fs(r), lineHeight: "12px", textAlign: "center", textDecoration: r.end ? "line-through" : "none" }}><span style={{ display: "inline-block", verticalAlign: "-1px", marginRight: 2 }}><EffIcon kind={r.kind} size={9} /></span>{r.short}</span>
                {(r.until || r.end) && <span style={{ fontSize: 8.5, lineHeight: "10px", fontWeight: 600, color: "#ffe08a", textAlign: "center", whiteSpace: "nowrap", overflow: "hidden" }}>{r.end ? "終わりました" : r.until.length > 9 ? cut(r.until) : r.until}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }
  if (!all.length) return null;
  const FS = 11, U = 9.5, lead = Math.ceil(wOf(S.name, 9.5)) + 10, more = 48;
  const wd = (r, u) => 28 + wOf(r.short, FS) + (u ? wOf(u, U) + 7 : 0), un = (r) => (r.end ? "終了" : r.until);
  // 1つ目は必ず出す（入らない時は、いつまでかを短くし、それでも入らなければ字の方を「…」に）。2つ目からは、入る物だけを足す
  let left = w - lead, show = [], skip = false;
  all.forEach((r, i) => {
    const room = left - (skip || i < all.length - 1 ? more : 0), u = [un(r), cut(un(r) || "")].find((x) => wd(r, x) <= room);
    if (u != null || !i) show.push({ r, u: u != null ? u : room < 170 ? "" : cut(un(r) || "") }), (left -= Math.min(wd(r, u), room) + 4);
    else skip = true;
  });
  const rest = list.filter((r) => !show.some((q) => !q.r.end && q.r.key === r.key)).length;
  return (
    <div data-efftags={side} data-n={list.length} style={{ position: "absolute", zIndex: 6, height: 18, display: "flex", gap: 4, alignItems: "stretch", maxWidth: w, pointerEvents: "none", opacity: dim ? 0.28 : 1, ...style }}>
      {show.map(({ r, u }, i) => (
        <button key={`${r.key}${hit && hit.key === r.key ? hit.k : ""}`} data-efftag={r.key} className={`dmTagT ${cls(r) || ""}`} onClick={open(r)} aria-label={tagA(r)} style={{ ...base, position: "relative", flex: i ? "none" : "0 1 auto", minWidth: 0, borderRadius: 9, padding: 0, display: "flex", alignItems: "center", whiteSpace: "nowrap", opacity: r.kind === "cond" || r.kind === "note" ? 0.8 : 1 }}>
          {!i && <span style={{ flexShrink: 0, alignSelf: "stretch", display: "flex", alignItems: "center", padding: "0 4px 0 6px", borderRadius: "8px 0 0 8px", background: S.head, fontSize: 9.5 }}>{S.name}</span>}
          <span style={{ display: "flex", alignItems: "center", gap: 3, minWidth: 0, padding: "0 5px", fontSize: FS }}>
            <EffIcon kind={r.kind} />
            <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", textDecoration: r.end ? "line-through" : "none" }}>{r.short}</span>
          </span>
          {u && <span style={{ flexShrink: 0, paddingRight: 7, fontSize: U, fontWeight: 600, color: "#ffe08a" }}>{u}</span>}
        </button>
      ))}
      {rest > 0 && <button className="dmTagT" data-effmore={rest} onClick={open(null)} style={{ ...base, position: "relative", flexShrink: 0, borderRadius: 9, padding: "0 7px", fontSize: 10.5, whiteSpace: "nowrap" }}>ほか{rest}</button>}
    </div>
  );
}

// 札を押した時の中身。at：押した札の key（true なら全部）。cardOf：名前 → カード
export function EffDetail({ rows, at, cardOf, onZoom, onAll, P, sbtn, who = null }) {
  const nm = (s) => (who ? who[s] : SIDE[s].name);
  const one = at !== true && rows.find((r) => r.key === at), L = one ? [one] : rows;
  const row = (r) => (
    <div key={r.key} data-effrow={r.key} style={{ display: "flex", gap: 10, padding: "9px 0", borderTop: `1px solid ${P.line}` }}>
      <div style={{ display: "flex", gap: 4, flexShrink: 0, width: one ? 92 : 46 }}>
        {r.items.flatMap((i) => i.srcs).slice(0, 1).map(([n]) => { const c = cardOf(n); return c ? <CardImage key={n} card={c} name={n} width={one ? 92 : 46} onClick={() => onZoom({ c, n })} /> : null; })}
      </div>
      <div style={{ flex: 1, minWidth: 0, lineHeight: 1.5 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: one ? 15 : 13.5, fontWeight: 700 }}><EffIcon kind={r.kind} size={13} /><span>{r.short}</span></div>
        {r.items.map((i, k) => (
          <div key={k} style={{ marginTop: 4, fontSize: 12 }}>
            <div>{i.text}{i.n > 1 && <b style={{ marginLeft: 5, color: P.accent }}>×{i.n}</b>}</div>
            <div style={{ color: P.sub, fontSize: 11.5 }}>
              いつまで：{i.until}
              {i.srcs.length > 0 && <><br />{i.srcs.map(([n, m]) => <button key={n} onClick={() => { const c = cardOf(n); if (c) onZoom({ c, n }); }} style={{ margin: "3px 6px 0 0", padding: "2px 8px", borderRadius: 8, border: `1px solid ${m ? SIDE.me.line : SIDE.opp.line}`, background: m ? SIDE.me.bg : SIDE.opp.bg, color: "#fff", fontSize: 11.5, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>{m ? "あなたの" : "相手の"}《{n}》</button>)}</>}
              {(who || !i.mine) && /自分|相手/.test(i.text) && <><br />{who ? `文の「自分」は${nm(i.mine ? "me" : "opp").replace(/に$/, "")}のことです` : "文の「自分」は相手、「相手」はあなたのことです"}</>}
              {r.kind === "note" ? <><br />自動では処理しません。手で確かめてください</> : i.cond ? <><br />条件つき（{i.cond}）。条件を確かめてください</> : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div data-effdetail={one ? "one" : "all"}>
      <b style={{ fontSize: 15 }}>{one ? `${nm(one.side)}かかっている効果` : "かかっている効果"}</b>
      {one ? row(one) : ["me", "opp"].map((s) => { const l = L.filter((r) => r.side === s); return l.length ? <div key={s} style={{ marginTop: 10 }}><div style={{ display: "inline-block", padding: "1px 9px", marginBottom: 5, borderRadius: 8, background: SIDE[s].head, color: "#fff", fontWeight: 700, fontSize: 12.5 }}>{nm(s)}　{l.length}</div>{l.map(row)}</div> : null; })}
      {at !== true && !one && <div style={{ marginTop: 8, fontSize: 12.5, color: P.sub }}>この効果は終わりました</div>}
      {at !== true && rows.length > (one ? 1 : 0) && <button onClick={onAll} style={{ ...sbtn(false), marginTop: 8 }}>全部の一覧（{rows.length}）</button>}
    </div>
  );
}
