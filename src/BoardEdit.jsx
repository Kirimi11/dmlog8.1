// 好きな盤面で練習：お互いの盤面を並べる画面（2026-12-26 ユーザーの依頼）。指で押すだけで、置く・動かす・重ねる・封印する
// 盤面（board）の形は src/startScene.js（側・カード）。始めるのは SceneHost.jsx
import React, { useEffect, useMemo, useState } from "react";
import { OnBack } from "./PageBox.jsx";
import { vw, vh } from "./rotate.js";
import { CardImage, CardZoom, findCard, normCard, nickCards } from "./cards.jsx";
import { cardZone } from "./deckrules.js";
import { flipName, hyperPair } from "./effects.js";
import { turnsOf, boardStop } from "./startScene.js";
import DeckPick, { Bottom, PickPage, btn } from "./DeckPick.jsx";

const ZL = [["battle", "バトルゾーン"], ["hand", "手札"], ["mana", "マナ"], ["shield", "シールド"], ["grave", "墓地"], ["top", "山札の上"], ["abyss", "深淵"]];
const ZT = Object.fromEntries(ZL);
const FILL = { hand: 1, mana: 1, shield: 1, grave: 1 };
let seq = 0;
const uid = () => `b${Date.now().toString(36)}${seq++}`;
const isSeed = (c) => /禁断の鼓動|最終禁断フィールド/.test((c && c.t) || "");
const noField = (c) => /呪文/.test((c && c.t) || "") && !(c.b || []).some((f) => /クリーチャー|タマシード/.test((f && f.t) || "")); // 呪文だけのカードは場に置けない
const isGear = (c) => /クロスギア|ウエポン|オーラ/.test((c && c.t) || "");

export default function BoardEdit({ P, db, board, msg, onStart, onBack }) {
  const [b, setB] = useState(board);
  const [tab, setTab] = useState("me"); // me | cpu | how
  const [pick, setPick] = useState(null); // カードを足す画面 { z, under：下に入れる相手の id }
  const [sel, setSel] = useState(null); // 押したカード { z, id }
  const [deck, setDeck] = useState(false);
  const [zoom, setZoom] = useState(null);
  const [busy, setBusy] = useState(false);
  const [wide, setWide] = useState(() => vw() > vh() && vh() < 600); // 横向きのスマホ：上の1行にまとめて、並べる所を広くする
  useEffect(() => { const f = () => setWide(vw() > vh() && vh() < 600); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const side = tab === "how" ? null : b[tab], find = (n) => findCard(db, n);
  const up = (f, w = tab) => setB((x) => ({ ...x, [w]: f(x[w]) }));
  const stop = boardStop(b, find, cardZone);
  const add = (n) => {
    const c = find(n), x = { id: uid(), n: c ? c.n : n };
    if (pick.under) return up((s) => ({ ...s, battle: s.battle.map((y) => (y.id === pick.under ? { ...y, un: [...(y.un || []), x] } : y)) }));
    if (pick.z === "battle" && isSeed(c)) x.seal = /最終/.test(c.t) ? 4 : 6;
    up((s) => ({ ...s, [pick.z]: [...(s[pick.z] || []), x], ...(FILL[pick.z] && (s.fill[pick.z] || 0) > 0 && pick.z !== "grave" ? { fill: { ...s.fill, [pick.z]: s.fill[pick.z] - 1 } } : {}) })); // 決めた分だけ、おまかせの枚数を減らす（合計はそのまま）
  };
  const edit = (id, o) => up((s) => ({ ...s, [sel.z]: s[sel.z].map((y) => (y.id === id ? { ...y, ...o } : y)) }));
  const cur = sel && side && (side[sel.z] || []).find((x) => x.id === sel.id);
  const drop = (id) => (up((s) => ({ ...s, [sel.z]: s[sel.z].filter((y) => y.id !== id) })), setSel(null));
  const to = (z) => { const { id, n, un, seal, tap } = cur; up((s) => ({ ...s, [sel.z]: s[sel.z].filter((y) => y.id !== id), [z]: [...(s[z] || []), { id, n, ...(z === "battle" && un ? { un } : {}), ...(z === "battle" && seal ? { seal } : {}), ...((z === "battle" || z === "mana") && tap ? { tap } : {}) }] })); setSel({ z, id }); };
  const fill = (z, d) => up((s) => ({ ...s, fill: { ...s.fill, [z]: Math.max(0, Math.min(30, (s.fill[z] || 0) + d)) } }));
  const turn = (o) => setB((x) => { const y = { ...x, ...o }, n = Math.max(1, Math.min(30, o.n || x[x.who].turn)), t = turnsOf(y.who, y.first, n); delete y.n; return { ...y, me: { ...y.me, turn: t.me }, cpu: { ...y.cpu, turn: t.cpu } }; });
  const seg = (list, v, on, aria) => (
    <div role="radiogroup" aria-label={aria} style={{ display: "flex", gap: 6 }}>
      {list.map(([k, t]) => <button key={String(k)} role="radio" aria-checked={v === k} onClick={() => on(k)} style={btn(P, v === k, { flex: 1, minWidth: 0, padding: "4px 6px", lineHeight: 1.3 })}>{t}</button>)}
    </div>
  );
  const step = (label, v, f, min = 0) => (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <button aria-label={`${label}を減らす`} disabled={v <= min} onClick={() => f(-1)} style={btn(P, false, { width: 44, padding: 0, fontSize: 18, opacity: v <= min ? 0.4 : 1 })}>−</button>
      <b style={{ minWidth: 24, textAlign: "center", fontSize: 16 }}>{v}</b>
      <button aria-label={`${label}を増やす`} onClick={() => f(1)} style={btn(P, false, { width: 44, padding: 0, fontSize: 18 })}>＋</button>
    </span>
  );
  const hasAbyss = side && ((side.abyss || []).length > 0 || side.deck.cards.some(([n]) => /深淵/.test(((find(n) || {}).e) || "")));
  const zones = side && (
    <div style={{ padding: "4px 12px 16px" }}>
      <button data-be="deck" onClick={() => setDeck(true)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", minHeight: 48, padding: "6px 12px", margin: "4px 0 8px", borderRadius: 12, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
        <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}><span style={{ fontSize: 12, color: P.sub }}>デッキ </span><b>{side.deck.name}</b></span><span style={{ fontSize: 13, fontWeight: 800, color: P.accent }}>変える</span>
      </button>
      {ZL.filter(([z]) => z !== "abyss" || hasAbyss).map(([z, t]) => {
        const l = side[z] || [], n = l.length, fz = FILL[z] ? side.fill[z] || 0 : 0, w = z === "battle" ? 62 : 50;
        return (
          <div key={z} data-be={z} style={{ marginBottom: 8, padding: "8px 10px", borderRadius: 12, border: `1px solid ${P.line}`, background: P.card }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, minHeight: FILL[z] ? 44 : 24 }}>
              <b style={{ flex: 1, fontSize: 14 }}>{t} <span style={{ color: P.sub, fontWeight: 400, fontSize: 13 }}>{n + fz}枚</span></b>
              {FILL[z] && <><span style={{ fontSize: 12, color: P.sub }}>おまかせ</span>{step(`${t}のおまかせ`, fz, (d) => fill(z, d))}</>}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 6 }}>
              {l.map((x) => <Tile key={x.id} P={P} x={x} c={find(x.n)} w={w} onClick={() => setSel({ z, id: x.id })} />)}
              <button data-be="add" aria-label={`${t}にカードを置く`} onClick={() => setPick({ z })} style={{ width: w, height: Math.round(w * 1.4), borderRadius: 6, border: `2px dashed ${P.accent}`, background: "transparent", color: P.accent, fontSize: 24, fontWeight: 800, fontFamily: "inherit", cursor: "pointer" }}>＋</button>
            </div>
          </div>
        );
      })}
    </div>
  );
  const row = (t, el, note) => <div style={{ marginBottom: 14 }}><div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>{t}</div>{el}{note && <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6, marginTop: 4 }}>{note}</div>}</div>;
  const how = (
    <div style={{ padding: "8px 14px 16px" }}>
      {row("だれの番から", seg([["me", "あなた"], ["cpu", "相手"]], b.who, (v) => turn({ who: v, n: b[b.who].turn }), "だれの番から"))}
      {row("何ターン目", step("ターン", b[b.who].turn, (d) => turn({ n: b[b.who].turn + d }), 1))}
      {row("先攻", seg([["me", "あなた"], ["cpu", "相手"]], b.first, (v) => turn({ first: v }), "先攻"))}
      {row("始める所", seg([[0, "引いたあと"], [1, "番の始め"]], b.begin ? 1 : 0, (v) => setB((x) => ({ ...x, begin: v })), "始める所"), b.begin ? "マナと場をアンタップして、1枚引く所から始まります。" : "引き終わって、これからカードを使う所から始まります。")}
      {!b.begin && row("この番のマナチャージ", seg([[0, "まだ"], [1, "もうした"]], b[b.who].chg ? 1 : 0, (v) => up((s) => ({ ...s, chg: v }), b.who), "マナチャージ"))}
      {row("相手", seg([[0, "CPUが戦う"], [1, "何もしない"]], b.idle ? 1 : 0, (v) => setB((x) => ({ ...x, idle: v })), "相手"), b.idle ? "引いて番を終えるだけで、攻撃もブロックもしません。シールドのS・トリガーは使います。" : "")}
    </div>
  );
  const tabs = seg([["me", "あなた"], ["cpu", "相手"], ["how", "始め方"]], tab, (k) => { setTab(k); setSel(null); }, "並べる側");
  const warn = (stop || msg) && <div role="alert" style={{ fontSize: 12.5, color: P.accent, marginBottom: 6, textAlign: "center" }}>{stop || msg}</div>;
  const start = (o) => <button data-be="start" disabled={!!stop || busy} onClick={() => go(onStart)} style={btn(P, true, { flexShrink: 0, opacity: stop || busy ? 0.5 : 1, ...o })}>この盤面で始める</button>;
  const go = async (f) => { if (busy) return; setBusy(true); try { await f(b); } finally { setBusy(false); } };
  return (
    <div data-scene="edit" style={{ position: "fixed", inset: 0, zIndex: 310, background: P.bg, color: P.text, display: "flex", flexDirection: "column", boxSizing: "border-box", padding: "calc(var(--sa-top, env(safe-area-inset-top, 0px))) calc(var(--sa-right, env(safe-area-inset-right, 0px))) 0 calc(var(--sa-left, env(safe-area-inset-left, 0px)))" }}>
      <OnBack f={() => go(onBack)} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", flexShrink: 0 }}>
        <button onClick={() => go(onBack)} style={btn(P)}>もどる</button>
        <input value={b.name} onChange={(e) => setB((x) => ({ ...x, name: e.target.value.slice(0, 40) }))} placeholder="盤面の名前" aria-label="盤面の名前" style={{ flex: 1, minWidth: 0, minHeight: 44, boxSizing: "border-box", padding: "0 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontWeight: 700, fontFamily: "inherit" }} />
        {wide && <div style={{ width: 290, flexShrink: 0 }}>{tabs}</div>}
        {wide && start({ width: 170, minHeight: 44, fontSize: 14 })}
      </div>
      {!wide && <div style={{ padding: "0 10px 6px", flexShrink: 0 }}>{tabs}</div>}
      {wide && warn}
      <div key={tab} style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain" }}><div style={{ maxWidth: wide ? 900 : 720, margin: "0 auto" }}>{side ? zones : how}</div></div>
      {!wide && (
        <div style={{ flexShrink: 0, padding: "8px 12px calc(var(--sa-bottom, env(safe-area-inset-bottom, 0px)) + 8px)", borderTop: `1px solid ${P.line}`, background: P.card }}>
          {warn}
          {start({ display: "block", width: "100%", maxWidth: 560, margin: "0 auto", minHeight: 48, fontSize: 16 })}
        </div>
      )}
      {deck && <DeckPick P={P} db={db} title={`${tab === "me" ? "あなた" : "相手"}のデッキ`} onClose={() => setDeck(false)} onPick={(d) => { up((s) => ({ ...s, deck: { id: d.id, name: d.name, cards: d.cards } })); setDeck(false); }} />}
      {pick && side && <Adder P={P} db={db} side={side} z={pick.z} under={pick.under} onAdd={add} onClose={() => setPick(null)} />}
      {cur && !pick && (
        <Bottom P={P} title={`${ZT[sel.z]}のカード`} onClose={() => setSel(null)}>
          <CardMenu P={P} x={cur} c={find(cur.n)} z={sel.z} side={side} find={find} step={step} hasAbyss={hasAbyss} onSet={(o) => edit(cur.id, o)} onTo={to} onDrop={() => drop(cur.id)} onCopy={() => { const z = sel.z; up((s) => ({ ...s, [z]: [...s[z], { ...cur, id: uid(), un: undefined, on: undefined }] })); }} onUnder={() => setPick({ z: "battle", under: cur.id })} onZoom={() => setZoom(cur.n)} />
        </Bottom>
      )}
      {zoom && <CardZoom card={find(zoom)} name={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

function Tile({ P, x, c, w, onClick }) {
  const h = Math.round(w * 1.4), tag = [x.un && x.un.length ? `下${x.un.length}` : "", x.seal ? `封${x.seal}` : "", x.sick ? "出たて" : "", x.up ? "表" : ""].filter(Boolean).join(" ");
  return (
    <button data-be="card" aria-label={`${x.n}${x.tap ? "（タップ）" : ""}`} onClick={onClick} style={{ position: "relative", width: x.tap ? h : w, height: h, padding: 0, border: "none", background: "transparent", cursor: "pointer", flexShrink: 0, fontFamily: "inherit" }}>
      <span style={{ position: "absolute", left: x.tap ? (h - w) / 2 : 0, top: 0, width: w, height: h, transform: x.tap ? "rotate(90deg)" : "none" }}><CardImage card={c} name={x.n} width={w} /></span>
      {tag && <span style={{ position: "absolute", right: 0, top: 0, padding: "0 4px", borderRadius: 6, background: P.accent, color: "#fff", fontSize: 10.5, lineHeight: 1.5 }}>{tag}</span>}
    </button>
  );
}

// カードを足す：デッキのカードを押すたびに1枚ずつ。名前でさがすと、デッキにないカードも出る
function Adder({ P, db, side, z, under, onAdd, onClose }) {
  const [q, setQ] = useState("");
  const used = {};
  const count = (x) => { used[x.n] = (used[x.n] || 0) + 1; (x.un || []).forEach(count); };
  ZL.forEach(([k]) => (side[k] || []).forEach(count));
  const mine = useMemo(() => {
    const out = [];
    side.deck.cards.forEach(([n, qn]) => {
      const c = findCard(db, n), zn = c ? cardZone(c) : "";
      if (!c || ((zn !== "main") && z !== "battle" && z !== "grave") || (z === "battle" && !under && noField(c))) return; // 超次元・GRなどは、場に出すだけ
      out.push({ n: c.n, q: qn, c });
      if (z === "battle" && zn !== "main") { const f = findCard(db, flipName(c, "up") || ""); if (f && f.n !== c.n) out.push({ n: f.n, q: qn, c: f, of: c.n }); } // 覚醒・禁断解放したあとの面
    });
    return out;
  }, [side.deck, z, db, under]);
  const k = normCard(q.trim()), hit = (c) => !k || normCard(c.n).includes(k) || !!(c._s && c._s.includes(k));
  const nick = k ? nickCards(db, q) : [], isNick = (c) => nick.some((y) => y.n === c.n), okMore = (c) => !(z === "battle" && !under && noField(c)) && !mine.some((x) => x.n === c.n); // 呼び名（略称）のカードを先に
  const found = mine.filter((x) => hit(x.c) || isNick(x.c)), inDeck = nick.length ? [...found.filter((x) => isNick(x.c)), ...found.filter((x) => !isNick(x.c))] : found;
  const more = k.length >= 2 ? [...nick.filter(okMore), ...db.list.filter((c) => hit(c) && okMore(c)).slice(0, 24).filter((c) => !isNick(c))] : [];
  const cell = (c, left, key) => (
    <button key={key} data-be="pick" data-name={c.n} aria-label={`${c.n}を置く`} onClick={() => onAdd(c.n)} style={{ position: "relative", width: 72, padding: 0, border: "none", background: "transparent", cursor: "pointer", opacity: left != null && left <= 0 ? 0.45 : 1, fontFamily: "inherit", color: P.text }}>
      <CardImage card={c} name={c.n} width={72} />
      <span style={{ display: "block", fontSize: 10.5, lineHeight: 1.3, height: 27, overflow: "hidden", marginTop: 2 }}>{c.n.split("／")[0]}</span>
      {used[c.n] > 0 && <span style={{ position: "absolute", right: -2, top: -2, minWidth: 20, padding: "0 5px", borderRadius: 10, boxSizing: "border-box", background: P.accent, color: "#fff", fontSize: 12, fontWeight: 800, lineHeight: "20px" }}>{used[c.n]}</span>}
    </button>
  );
  return (
    <PickPage P={P} title={under ? "下に入れるカード" : `${ZT[z]}に置くカード`} onClose={onClose}>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="名前でさがす（デッキにないカードも）" aria-label="カードをさがす" style={{ width: "100%", boxSizing: "border-box", padding: "10px 12px", marginBottom: 6, borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 16, fontFamily: "inherit" }} />
      <div style={{ fontSize: 12, color: P.sub, marginBottom: 8 }}>押すたびに1枚ずつ置きます。右上の数字は、もう並べた枚数です。</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 10px" }}>{inDeck.map((x) => cell(x.c, x.q - (used[x.n] || 0) - (x.of ? used[x.of] || 0 : 0), x.n))}</div>
      {more.length > 0 && <><div style={{ fontSize: 12.5, fontWeight: 800, margin: "12px 0 6px" }}>デッキにないカード</div><div style={{ display: "flex", flexWrap: "wrap", gap: "8px 10px" }}>{more.map((c) => cell(c, null, c.n))}</div></>}
      {!inDeck.length && !more.length && <div style={{ fontSize: 13, color: P.sub }}>見つかりません</div>}
    </PickPage>
  );
}

function CardMenu({ P, x, c, z, side, find, step, hasAbyss, onSet, onTo, onDrop, onCopy, onUnder, onZoom }) {
  const flip = (t, on, o) => <button aria-pressed={!!on} onClick={() => onSet(o)} style={btn(P, on)}>{t}</button>;
  const hosts = z === "battle" && isGear(c) ? side.battle.filter((y) => y.id !== x.id && /クリーチャー/.test(((find(y.n) || {}).t) || "")) : [];
  const wrap = { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 };
  return (
    <div data-be="menu">
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <CardImage card={c} name={x.n} width={64} onClick={onZoom} />
        <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15, lineHeight: 1.5 }}>{x.n}</b><div style={{ display: "flex", gap: 8, marginTop: 6 }}><button onClick={onZoom} style={btn(P)}>効果を見る</button><button onClick={onDrop} style={btn(P, false, { color: P.accent })}>外す</button></div></div>
      </div>
      <div style={wrap}>
        {(z === "battle" || z === "mana") && flip("タップ", x.tap, { tap: !x.tap })}
        {z === "battle" && flip("出たばかり", x.sick, { sick: !x.sick })}
        {z === "battle" && flip("ターンに1回は使った", x.used, { used: !x.used })}
        {z === "battle" && c && hyperPair(c) && flip("ハイパーモード", x.hy, { hy: x.hy ? 0 : 1 })}
        {z === "shield" && flip("表向き", x.up, { up: !x.up })}
        <button onClick={onCopy} style={btn(P)}>もう1枚</button>
      </div>
      {z === "battle" && (
        <>
          <div style={{ ...wrap, alignItems: "center" }}><b style={{ fontSize: 13.5, width: 92 }}>封印</b>{step("封印", x.seal || 0, (d) => onSet({ seal: Math.max(0, Math.min(20, (x.seal || 0) + d)) }))}</div>
          <div style={{ ...wrap, alignItems: "center" }}>
            <b style={{ fontSize: 13.5, width: 92 }}>下のカード</b>
            {(x.un || []).map((u) => <button key={u.id} aria-label={`下の${u.n}を外す`} onClick={() => onSet({ un: x.un.filter((y) => y.id !== u.id) })} style={{ position: "relative", padding: 0, border: "none", background: "transparent", cursor: "pointer" }}><CardImage card={find(u.n)} name={u.n} width={40} /><span style={{ position: "absolute", right: -4, top: -4, width: 20, height: 20, borderRadius: 10, background: P.accent, color: "#fff", fontSize: 13, lineHeight: "20px" }}>×</span></button>)}
            <button data-be="under" onClick={onUnder} style={btn(P)}>入れる</button>
          </div>
        </>
      )}
      {hosts.length > 0 && <div style={{ ...wrap, alignItems: "center" }}><b style={{ fontSize: 13.5, width: 92 }}>付ける相手</b>{hosts.map((y) => <button key={y.id} aria-pressed={x.on === y.id} onClick={() => onSet({ on: x.on === y.id ? undefined : y.id })} style={btn(P, x.on === y.id)}>{y.n.split("／")[0]}</button>)}</div>}
      <div style={wrap}><b style={{ fontSize: 13.5, width: "100%" }}>動かす</b>{ZL.filter(([k]) => k !== z && !(k === "battle" && noField(c)) && (k !== "abyss" || hasAbyss)).map(([k, t]) => <button key={k} data-be={`to-${k}`} onClick={() => onTo(k)} style={btn(P)}>{t}</button>)}</div>
    </div>
  );
}
