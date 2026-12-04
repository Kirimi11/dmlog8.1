// 一人回し：デッキリストのカードを、自分の手で動かして試す（効果は自動では処理しない）
// ゾーン：山札・手札・マナ・バトルゾーン・シールド・墓地・超次元・超GR、それと山札の上から見ているカード（look）
// 操作はすべて履歴に残り、戻す・進む・「ここまで戻す」ができる。
import React, { useMemo, useState } from "react";
import { Shuffle, Undo2, Redo2, RotateCcw, Play, History, Settings2, ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { CardImage, CivDots, palette } from "./cards.jsx";
import { cardZone, civsOf, shuffle, firstMoveOdds } from "./deckrules.js";

const ZN = {
  deck: "山札",
  hand: "手札",
  battle: "バトルゾーン",
  mana: "マナゾーン",
  shield: "シールド",
  grave: "墓地",
  hyper: "超次元",
  gr: "超GR",
  look: "見ているカード",
};
const SHORT = { deck: "山札", hand: "手札", battle: "バトル", mana: "マナ", shield: "シールド", grave: "墓地", hyper: "超次元", gr: "超GR", look: "見ている" };

function setup(rows, first) {
  const cards = {};
  const z = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [], look: [] };
  let k = 0;
  rows.forEach((x) => {
    const zone = cardZone(x.c);
    for (let i = 0; i < x.q; i++) {
      const id = `c${k++}`;
      cards[id] = { id, n: x.n, c: x.c, tap: false, up: zone !== "main", under: [] };
      if (zone === "hyper") z.hyper.push(id);
      else if (zone === "gr") z.gr.push(id);
      else if (zone === "special") z.battle.push(id); // 禁断などはゲーム開始時にバトルゾーンへ
      else z.deck.push(id);
    }
  });
  z.deck = shuffle(z.deck);
  z.gr = shuffle(z.gr);
  z.shield = z.deck.splice(0, 5);
  z.hand = z.deck.splice(0, 5);
  z.hand.forEach((id) => (cards[id].up = true));
  return { cards, z, turn: 0, first, lookFrom: null, lookUp: true };
}

const clone = (s) => ({ ...s, cards: { ...s.cards }, z: Object.fromEntries(Object.entries(s.z).map(([k, v]) => [k, v.slice()])) });
const costOf = (c) => {
  const k = parseInt(c && c.k, 10);
  return isNaN(k) ? null : k;
};
const isSpell = (c) => /呪文/.test((c && c.t) || "") && !/クリーチャー/.test((c && c.t) || "");

function CardBack({ w, label, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{ width: w, height: Math.round(w * 1.4), borderRadius: Math.max(3, w / 16), background: "linear-gradient(135deg,#2a3f7a,#14204a)", border: "2px solid #c9a64a", boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center", color: "#c9a64a", fontWeight: 700, fontSize: Math.max(10, w / 5), cursor: onClick ? "pointer" : "default", flexShrink: 0 }}
    >
      {label}
    </div>
  );
}

// タップ（横向き）・重なり（進化元など）を表せるカード
function PlayCard({ card, w, onPointerDown, back, dragging, style }) {
  const h = Math.round(w * 1.4);
  const inner = back || !card.up ? <CardBack w={w} /> : <CardImage card={card.c} name={card.n} width={w} />;
  const n = (card.under || []).length;
  return (
    <div
      onPointerDown={onPointerDown}
      onDragStart={(e) => e.preventDefault()}
      style={{ width: card.tap ? h : w, height: card.tap ? w : h, position: "relative", flexShrink: 0, cursor: "grab", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", opacity: dragging ? 0.35 : 1, ...style }}
    >
      <div style={{ position: "absolute", left: "50%", top: "50%", width: w, height: h, transform: `translate(-50%,-50%) rotate(${card.tap ? 90 : 0}deg)` }}>{inner}</div>
      {n > 0 && (
        <span style={{ position: "absolute", left: 1, top: 1, zIndex: 1, display: "flex", alignItems: "center", gap: 1, padding: "0 4px", borderRadius: 8, background: "rgba(0,0,0,.75)", color: "#fff", fontSize: 10, fontWeight: 700, pointerEvents: "none" }}>
          <Layers size={9} />
          {n}
        </span>
      )}
    </div>
  );
}

function Sheet({ onClose, children, P, z = 30, max = "80vh" }) {
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: z, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: max, overflowY: "auto", background: P.bg, borderRadius: "14px 14px 0 0", padding: "12px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)", boxSizing: "border-box" }}>
        {children}
      </div>
    </div>
  );
}

export default function SoloPlay({ rows, onZoom }) {
  const P = palette();
  const main = useMemo(() => rows.filter((x) => cardZone(x.c) === "main").reduce((s, x) => s + x.q, 0), [rows]);
  // 履歴：entries[i] = { label, turn, st }。いまの盤面は entries[idx].st
  const [hist, setHist] = useState(() => ({ entries: [{ label: "ゲーム開始（シャッフル・シールド5枚・手札5枚）", turn: 0, st: setup(rows, true) }], idx: 0 }));
  const st = hist.entries[hist.idx].st;
  const [sel, setSel] = useState(null); // 操作メニューを開いているカード id
  const [pile, setPile] = useState(null); // 一覧を開いているゾーン
  const [picked, setPicked] = useState([]); // 一覧で選んだカード
  const [deckOp, setDeckOp] = useState({ dir: "top", n: 3, up: true });
  const [stackFor, setStackFor] = useState(null); // 重ねる先を選んでいるカード id
  const [pay, setPay] = useState(null); // { id, to, chosen: [] } マナを選んで使う
  const [showHist, setShowHist] = useState(false);
  const [showSet, setShowSet] = useState(false);
  const [opt, setOpt] = useState(() => {
    try {
      return { payMana: false, overlap: false, ...JSON.parse(localStorage.getItem("dmlog_solo_opt") || "{}") };
    } catch {
      return { payMana: false, overlap: false };
    }
  });
  const [msg, setMsg] = useState("");
  const [drag, setDrag] = useState(null); // { id, x, y, over }

  if (main < 10) return <div style={{ padding: 16, fontSize: 13, color: P.sub }}>メインデッキに10枚以上入れると一人回しができます。</div>;

  const saveOpt = (o) => {
    setOpt(o);
    try {
      localStorage.setItem("dmlog_solo_opt", JSON.stringify(o));
    } catch {
      // ignore
    }
  };
  const flash = (m) => {
    setMsg(m);
    setTimeout(() => setMsg((x) => (x === m ? "" : x)), 2000);
  };
  // 盤面を変える操作。label は履歴に出す説明
  const change = (label, fn) => {
    const n = clone(st);
    if (fn(n) === false) return;
    setHist((h) => {
      const entries = h.entries.slice(0, h.idx + 1);
      entries.push({ label, turn: n.turn, st: n });
      const cut = entries.length > 300 ? entries.length - 300 : 0;
      return { entries: entries.slice(cut), idx: entries.length - 1 - cut };
    });
  };
  const undo = () => hist.idx > 0 && setHist((h) => ({ ...h, idx: h.idx - 1 }));
  const redo = () => hist.idx < hist.entries.length - 1 && setHist((h) => ({ ...h, idx: h.idx + 1 }));

  const zoneOf = (s, id) => Object.keys(s.z).find((k) => s.z[k].includes(id));
  const parentOf = (s, id) => s.z.battle.find((p) => (s.cards[p].under || []).includes(id));
  const nameFor = (s, id) => (s.cards[id].up ? `《${s.cards[id].n}》` : "裏向きのカード");
  // カードを動かす（盤面 s を直接書き換える）
  const place = (s, id, to, o = {}) => {
    const from = zoneOf(s, id);
    const par = from ? null : parentOf(s, id);
    if (from) s.z[from] = s.z[from].filter((x) => x !== id);
    else if (par) s.cards[par] = { ...s.cards[par], under: s.cards[par].under.filter((x) => x !== id) };
    const c = { ...s.cards[id], tap: !!o.tap };
    const under = c.under || [];
    c.under = [];
    if (o.bottom) s.z[to].push(id);
    else if (to === "deck" || to === "gr") s.z[to].unshift(id);
    else s.z[to].push(id);
    // 山札・超GRは裏向き。シールドは指定がなければ裏向き。見ているカードはめくり方しだい。それ以外は表向き
    c.up = to === "deck" || to === "gr" ? false : to === "shield" ? !!o.faceUp : to === "look" ? s.lookUp : true;
    s.cards[id] = c;
    // 重なっていたカード（進化元など）も一緒に動く（バトルゾーン内ならそのまま重ねておく）
    if (under.length) {
      if (to === "battle") c.under = under;
      else under.forEach((u) => place(s, u, to === "look" ? "grave" : to, { bottom: o.bottom }));
    }
  };
  const destName = (to, o = {}) => (to === "deck" ? (o.bottom ? "山札の下" : "山札の上") : to === "shield" ? `シールド（${o.faceUp ? "表" : "裏"}）` : ZN[to]);
  const move = (id, to, o = {}) => {
    const from = zoneOf(st, id);
    change(`${nameFor(st, id)}を${from ? ZN[from] : "重なりの下"}から${destName(to, o)}へ`, (s) => place(s, id, to, o));
  };
  const moveMany = (ids, to, o = {}) => {
    if (!ids.length) return;
    const from = zoneOf(st, ids[0]);
    const what = ids.length === 1 ? nameFor(st, ids[0]) : `${ids.length}枚`;
    change(`${what}を${from ? `${ZN[from]}から` : ""}${destName(to, o)}へ`, (s) => {
      // 山札の上に置くときは、選んだ順の1枚目がいちばん上になるように逆から置く
      (to === "deck" && !o.bottom ? [...ids].reverse() : ids).forEach((id) => place(s, id, to, o));
    });
  };
  const draw = (n = 1) => {
    if (!st.z.deck.length) return flash("山札がありません");
    change(`${n}枚ドロー`, (s) => {
      for (let i = 0; i < n && s.z.deck.length; i++) place(s, s.z.deck[0], "hand");
    });
  };
  const untapAll = () =>
    change("全アンタップ", (s) => {
      [...s.z.mana, ...s.z.battle].forEach((id) => (s.cards[id] = { ...s.cards[id], tap: false }));
    });
  const nextTurn = () =>
    change(`${st.turn + 1}ターン目へ（マナとバトルを全アンタップ${st.turn === 0 && st.first ? "・先攻なのでドローなし" : "・1枚ドロー"}）`, (s) => {
      s.turn += 1;
      [...s.z.mana, ...s.z.battle].forEach((id) => (s.cards[id] = { ...s.cards[id], tap: false }));
      if (!(s.turn === 1 && s.first) && s.z.deck.length) place(s, s.z.deck[0], "hand");
    });
  const reset = (first = st.first) => {
    setSel(null);
    setPile(null);
    setHist({ entries: [{ label: `ゲーム開始（${first ? "先攻" : "後攻"}）`, turn: 0, st: setup(rows, first) }], idx: 0 });
  };
  const shuffleZone = (k) => change(`${ZN[k]}をシャッフル`, (s) => (s.z[k] = shuffle(s.z[k])));
  // 山札・超GRの上（下）からN枚を見る
  const look = (src, dir, n, up) => {
    if (!st.z[src].length) return flash(`${ZN[src]}にカードがありません`);
    change(`${ZN[src]}の${dir === "top" ? "上" : "下"}から${n}枚を${up ? "表向きで" : "裏向きのまま"}見る`, (s) => {
      s.lookFrom = src;
      s.lookUp = up;
      const ids = dir === "top" ? s.z[src].slice(0, n) : s.z[src].slice(-n).reverse();
      ids.forEach((id) => place(s, id, "look"));
    });
    setPile(null);
  };
  // 見ているカードの残りを戻す
  const lookReturn = (where) => {
    const src = st.lookFrom || "deck";
    change(where === "top" ? `見ているカード${st.z.look.length}枚を${ZN[src]}の上へ（この順）` : where === "bottom" ? `見ているカード${st.z.look.length}枚を${ZN[src]}の下へ（この順）` : `見ているカード${st.z.look.length}枚をシャッフルして山札の下へ`, (s) => {
      const ids = s.z.look.slice();
      s.z.look = [];
      const back = where === "shuffle" ? shuffle(ids) : ids;
      back.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
      s.z[src] = where === "top" ? [...back, ...s.z[src]] : [...s.z[src], ...back];
      s.lookFrom = null;
    });
  };
  const lookOrder = (i, d) =>
    change("見ているカードを並べ替え", (s) => {
      const a = s.z.look;
      const j = i + d;
      if (j < 0 || j >= a.length) return false;
      [a[i], a[j]] = [a[j], a[i]];
    });
  const grSummon = () => {
    if (!st.z.gr.length) return flash("超GRにカードがありません");
    change(`GR召喚：《${st.cards[st.z.gr[0]].n}》`, (s) => place(s, s.z.gr[0], "battle"));
  };
  const stackOnto = (id, target) =>
    change(`《${st.cards[id].n}》を《${st.cards[target].n}》の上に重ねる`, (s) => {
      const from = zoneOf(s, id);
      if (from) s.z[from] = s.z[from].filter((x) => x !== id);
      const t = s.cards[target];
      const i = s.z.battle.indexOf(target);
      s.z.battle[i] = id;
      s.cards[target] = { ...t, under: [] };
      s.cards[id] = { ...s.cards[id], up: true, tap: t.tap, under: [target, ...(t.under || [])] };
    });
  const toggleTap = (id) => change(`《${st.cards[id].n}》を${st.cards[id].tap ? "アンタップ" : "タップ"}`, (s) => (s.cards[id] = { ...s.cards[id], tap: !s.cards[id].tap }));
  const flip = (id) => change(st.cards[id].up ? "カードを裏向きにする" : `《${st.cards[id].n}》を表向きにする`, (s) => (s.cards[id] = { ...s.cards[id], up: !s.cards[id].up }));

  // 使う（マナを選んで払う）
  const useCard = (id, to) => {
    if (opt.payMana && costOf(st.cards[id].c) != null && zoneOf(st, id) === "hand") return setPay({ id, to, chosen: [] });
    move(id, to);
  };
  const payExec = (withMana) => {
    const { id, to, chosen } = pay;
    change(`《${st.cards[id].n}》を使う${withMana && chosen.length ? `（マナ${chosen.length}枚をタップ）` : ""}`, (s) => {
      if (withMana) chosen.forEach((m) => (s.cards[m] = { ...s.cards[m], tap: true }));
      place(s, id, to);
    });
    setPay(null);
  };

  // ---------- 指で動かす ----------
  const zoneAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const zz = el && el.closest("[data-zone]");
    return zz ? zz.getAttribute("data-zone") : null;
  };
  const startDrag = (id) => (e) => {
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    const onMove = (ev) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8) return;
      moved = true;
      setDrag({ id, x: ev.clientX, y: ev.clientY, over: zoneAt(ev.clientX, ev.clientY) });
    };
    const onUp = (ev) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      setDrag(null);
      if (ev.type === "pointercancel") return;
      if (!moved) return setSel(id);
      const to = zoneAt(ev.clientX, ev.clientY);
      const from = zoneOf(st, id);
      if (!to || to === from || to === "look") return;
      const c = st.cards[id];
      if (to === "hyper" && cardZone(c.c) !== "hyper") return flash("超次元には超次元のカードだけ置けます");
      if (to === "gr" && cardZone(c.c) !== "gr") return flash("超GRにはGRのカードだけ置けます");
      if (from === "hand" && to === "battle") return useCard(id, "battle");
      // 手札から多色カードをマナに置くときはタップして置く
      move(id, to, { tap: to === "mana" && from === "hand" && civsOf(c.c).length > 1 });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };
  const zoneBox = (k) => (drag && drag.over === k ? { outline: `3px solid ${P.accent}`, outlineOffset: 1 } : {});

  // ---------- 表示 ----------
  const manaCivs = {};
  st.z.mana.forEach((id) => civsOf(st.cards[id].c).forEach((v) => (manaCivs[v] = (manaCivs[v] || 0) + 1)));
  const untappedMana = st.z.mana.filter((id) => !st.cards[id].tap).length;
  const label = { fontSize: 11.5, color: P.sub, display: "flex", alignItems: "center", gap: 6, margin: "8px 0 3px" };
  const row = { display: "flex", gap: 5, flexWrap: "wrap", padding: "2px 0 4px", minHeight: 44, alignItems: "flex-end" };
  const sbtn = (on, extra) => ({ padding: "7px 10px", borderRadius: 16, border: on ? "none" : `1px solid ${P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4, ...extra });
  const mini = { padding: "1px 8px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card, color: P.sub, fontSize: 11, fontFamily: "inherit", cursor: "pointer" };
  const gridBtn = (on) => ({ padding: "10px 4px", borderRadius: 8, border: on ? "none" : `1px solid ${P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  const openList = (k) => {
    setPicked([]);
    setPile(k);
  };
  const zoneWrap = (k, title, children) => (
    <div data-zone={k} style={{ borderRadius: 8, padding: "0 4px", margin: "0 -4px", ...zoneBox(k) }}>
      <div style={label}>
        {title}
        <span style={{ flex: 1 }} />
        {st.z[k].length > 0 && (
          <button onClick={() => openList(k)} style={mini}>
            一覧
          </button>
        )}
      </div>
      {children}
    </div>
  );
  const pileBox = (k) => {
    const n = st.z[k].length;
    const face = k === "grave" ? st.z[k][n - 1] : k === "hyper" ? st.z[k][0] : null;
    return (
      <div key={k} data-zone={k} onClick={() => openList(k)} style={{ textAlign: "center", cursor: "pointer", borderRadius: 6, padding: 2, ...zoneBox(k) }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          {n === 0 ? <div style={{ width: 40, height: 56, borderRadius: 4, border: `1.5px dashed ${P.line}` }} /> : face ? <CardImage card={st.cards[face].c} name={st.cards[face].n} width={40} /> : <CardBack w={40} />}
        </div>
        <div style={{ fontSize: 10.5, color: P.sub, lineHeight: 1.3, marginTop: 1 }}>
          {SHORT[k]} <b style={{ color: P.text }}>{n}</b>
        </div>
      </div>
    );
  };
  const hasHyper = rows.some((x) => cardZone(x.c) === "hyper");
  const hasGr = rows.some((x) => cardZone(x.c) === "gr");

  const selCard = sel && st.cards[sel];
  const selFrom = sel && (zoneOf(st, sel) || (parentOf(st, sel) ? "under" : null));
  const selHidden = selCard && !selCard.up && (selFrom === "shield" || selFrom === "deck" || selFrom === "gr" || selFrom === "look");
  const dests = selCard
    ? ["hand", "battle", "mana", "grave"]
        .concat(cardZone(selCard.c) === "hyper" ? ["hyper"] : [])
        .concat(cardZone(selCard.c) === "gr" ? ["gr"] : [])
        .filter((k) => k !== selFrom)
    : [];

  // 非公開のカード（山札と裏向きのシールド）と、引く確率
  const hidden = (() => {
    const by = {};
    const add = (id, k) => {
      const c = st.cards[id];
      (by[c.n] = by[c.n] || { n: c.n, deck: 0, shield: 0 })[k]++;
    };
    st.z.deck.forEach((id) => add(id, "deck"));
    st.z.shield.filter((id) => !st.cards[id].up).forEach((id) => add(id, "shield"));
    const list = Object.values(by).sort((a, b) => b.deck - a.deck || a.n.localeCompare(b.n, "ja"));
    return { total: list.reduce((s, x) => s + x.deck + x.shield, 0), list };
  })();

  const pileIds = pile === "under" ? (selCard ? selCard.under : []) : pile ? st.z[pile] : [];
  const pileTitle = pile && (pile === "under" ? `重なっているカード（${pileIds.length}枚）` : `${ZN[pile]}（${pileIds.length}枚）`);

  return (
    <div style={{ padding: "6px 12px 96px" }}>
      {/* 上：ターンと履歴・設定 */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <b style={{ fontSize: 15 }}>{st.turn ? `${st.turn}ターン目` : "ゲーム開始"}</b>
        <span style={{ fontSize: 11.5, color: P.sub }}>{st.first ? "先攻" : "後攻"}</span>
        <span style={{ flex: 1 }} />
        <button onClick={() => setShowHist(true)} style={sbtn(false)}>
          <History size={14} />
          履歴 {hist.idx}
        </button>
        <button onClick={() => setShowSet(true)} style={sbtn(false)} aria-label="設定">
          <Settings2 size={14} />
        </button>
      </div>
      {msg && <div style={{ fontSize: 12, color: P.accent, marginTop: 4 }}>{msg}</div>}

      {/* 山札などから見ているカード */}
      {st.z.look.length > 0 && (
        <div data-zone="look" style={{ marginTop: 8, padding: 8, borderRadius: 10, background: P.tray, border: `1.5px solid ${P.accent}` }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 4 }}>
            {ZN[st.lookFrom || "deck"]}から見ているカード {st.z.look.length}枚（左が上）
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {st.z.look.map((id, i) => (
              <div key={id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
                <PlayCard card={st.cards[id]} w={52} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
                <div style={{ display: "flex", gap: 2 }}>
                  <button onClick={() => lookOrder(i, -1)} disabled={i === 0} style={{ ...mini, padding: "0 4px", opacity: i === 0 ? 0.3 : 1 }} aria-label="前へ">
                    <ChevronLeft size={12} />
                  </button>
                  <button onClick={() => lookOrder(i, 1)} disabled={i === st.z.look.length - 1} style={{ ...mini, padding: "0 4px", opacity: i === st.z.look.length - 1 ? 0.3 : 1 }} aria-label="後ろへ">
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 11, color: P.sub, margin: "6px 0" }}>カードを置きたいゾーンへ動かすか、タップして移動先を選びます。残りはまとめて戻せます。</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {(st.lookFrom || "deck") === "deck" && st.z.deck.length > 0 && (
              <button onClick={() => change("もう1枚めくる", (s) => place(s, s.z.deck[0], "look"))} style={sbtn(false)}>
                もう1枚めくる
              </button>
            )}
            <button onClick={() => lookReturn("top")} style={sbtn(true)}>
              この順で上に戻す
            </button>
            <button onClick={() => lookReturn("bottom")} style={sbtn(false)}>
              この順で下に戻す
            </button>
            {(st.lookFrom || "deck") === "deck" && (
              <button onClick={() => lookReturn("shuffle")} style={sbtn(false)}>
                シャッフルして下へ
              </button>
            )}
          </div>
        </div>
      )}

      {zoneWrap(
        "battle",
        <>バトルゾーン {st.z.battle.length}</>,
        <div style={{ ...row, minHeight: 70, padding: 6, borderRadius: 8, background: P.card }}>
          {st.z.battle.map((id) => (
            <PlayCard key={id} card={st.cards[id]} w={56} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
          ))}
          {!st.z.battle.length && <span style={{ fontSize: 11.5, color: P.sub }}>手札のカードをここへ動かすと出せます</span>}
        </div>
      )}

      {/* シールドと、山札・墓地などの束 */}
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {zoneWrap(
            "shield",
            <>シールド {st.z.shield.length}</>,
            <div style={row}>
              {st.z.shield.map((id) => (
                <PlayCard key={id} card={st.cards[id]} w={42} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
              ))}
            </div>
          )}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 46px)", gap: 4, marginTop: 8 }}>
          {pileBox("deck")}
          {pileBox("grave")}
          {hasHyper && pileBox("hyper")}
          {hasGr && pileBox("gr")}
        </div>
      </div>

      {zoneWrap(
        "mana",
        <>
          マナ {st.z.mana.length}（使える {untappedMana}）
          {Object.entries(manaCivs).map(([v, n]) => (
            <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
              <CivDots civs={[v]} size={8} />
              {n}
            </span>
          ))}
        </>,
        <div style={row}>
          {st.z.mana.map((id) => (
            <PlayCard key={id} card={st.cards[id]} w={40} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
          ))}
        </div>
      )}

      {zoneWrap(
        "hand",
        <>手札 {st.z.hand.length}</>,
        <div style={opt.overlap ? { ...row, flexWrap: "nowrap", overflow: "hidden" } : row}>
          {st.z.hand.map((id, i) => {
            // 重ねて表示：画面の幅に収まるように左のカードの上に重ねる
            const avail = (typeof window !== "undefined" ? Math.min(window.innerWidth, 560) : 360) - 40;
            const n = st.z.hand.length;
            const ov = opt.overlap && i > 0 && n * 65 > avail ? -Math.min(44, 65 - (avail - 60) / Math.max(1, n - 1)) : 0;
            return <PlayCard key={id} card={st.cards[id]} w={60} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} style={ov ? { marginLeft: ov } : undefined} />;
          })}
        </div>
      )}
      <div style={{ fontSize: 11, color: P.sub, marginTop: 8 }}>カードを指で動かして、置きたいゾーン（山札・墓地の束にも）で離すと移ります。タップすると移動先や詳細を選べます。山札・墓地の束をタップすると、中身の一覧と山札の操作が出ます。</div>

      {/* 指で動かしているカード */}
      {drag && (
        <div style={{ position: "fixed", left: drag.x - 30, top: drag.y - 42, zIndex: 50, pointerEvents: "none", opacity: 0.9, filter: "drop-shadow(0 4px 8px rgba(0,0,0,.4))" }}>
          {st.cards[drag.id].up ? <CardImage card={st.cards[drag.id].c} name={st.cards[drag.id].n} width={60} /> : <CardBack w={60} />}
          {drag.over && <div style={{ marginTop: 4, padding: "2px 6px", borderRadius: 8, background: P.accent, color: "#fff", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", textAlign: "center" }}>{ZN[drag.over]}</div>}
        </div>
      )}

      {/* 下の操作ボタン */}
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 5, display: "flex", gap: 5, justifyContent: "center", flexWrap: "wrap", padding: "8px 6px calc(env(safe-area-inset-bottom, 0px) + 8px)", background: P.card, borderTop: `1px solid ${P.line}` }}>
        <button onClick={nextTurn} style={sbtn(true)}>
          <Play size={14} />
          {st.turn ? "次のターン" : "1ターン目へ"}
        </button>
        <button onClick={() => draw(1)} style={sbtn(false)}>
          ドロー
        </button>
        <button onClick={untapAll} style={sbtn(false)}>
          全アンタップ
        </button>
        {st.z.gr.length > 0 && (
          <button onClick={grSummon} style={sbtn(false)}>
            GR召喚
          </button>
        )}
        <button onClick={undo} disabled={hist.idx === 0} style={sbtn(false, { opacity: hist.idx === 0 ? 0.4 : 1 })} aria-label="戻す">
          <Undo2 size={14} />
        </button>
        <button onClick={redo} disabled={hist.idx >= hist.entries.length - 1} style={sbtn(false, { opacity: hist.idx >= hist.entries.length - 1 ? 0.4 : 1 })} aria-label="進む">
          <Redo2 size={14} />
        </button>
      </div>

      {/* ゾーンの一覧（複数選択・まとめて移動・山札の操作・確率） */}
      {pile && (
        <Sheet P={P} onClose={() => setPile(null)} z={20}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
            <b style={{ flex: 1 }}>{pileTitle}</b>
            <button onClick={() => setPile(null)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          {(pile === "deck" || pile === "gr") && (
            <div style={{ padding: 8, borderRadius: 8, background: P.card, marginBottom: 8 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 12.5 }}>
                {[
                  ["dir", [["top", "上から"], ["bottom", "下から"]]],
                  ["n", [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => [n, `${n}枚`])],
                  ["up", [[true, "表向きで見る"], [false, "裏向きのまま"]]],
                ].map(([k, opts]) => (
                  <select
                    key={k}
                    value={String(deckOp[k])}
                    onChange={(e) => setDeckOp({ ...deckOp, [k]: k === "n" ? +e.target.value : k === "up" ? e.target.value === "true" : e.target.value })}
                    style={{ padding: "5px 6px", borderRadius: 6, border: `1px solid ${P.line}`, background: P.bg, color: P.text, fontFamily: "inherit" }}
                  >
                    {opts.map(([v, l]) => (
                      <option key={String(v)} value={String(v)}>
                        {l}
                      </option>
                    ))}
                  </select>
                ))}
                <button onClick={() => look(pile, deckOp.dir, deckOp.n, deckOp.up)} style={sbtn(true)}>
                  めくる
                </button>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                <button onClick={() => shuffleZone(pile)} style={sbtn(false)}>
                  <Shuffle size={14} />
                  シャッフル
                </button>
                {pile === "gr" && (
                  <button
                    onClick={() => {
                      grSummon();
                      setPile(null);
                    }}
                    style={sbtn(false)}
                  >
                    GR召喚（上から1枚）
                  </button>
                )}
                {pile === "deck" &&
                  [
                    ["hand", "1枚ドロー"],
                    ["shield", "上から1枚をシールドへ"],
                    ["mana", "上から1枚をマナへ"],
                    ["grave", "上から1枚を墓地へ"],
                  ].map(([to, l]) => (
                    <button
                      key={to}
                      onClick={() => {
                        if (!st.z.deck.length) return flash("山札がありません");
                        change(to === "hand" ? "1枚ドロー" : `山札の上から1枚を${destName(to)}へ`, (s) => place(s, s.z.deck[0], to));
                      }}
                      style={sbtn(false)}
                    >
                      {l}
                    </button>
                  ))}
              </div>
            </div>
          )}
          {pile === "deck" && (
            <details style={{ marginBottom: 8 }}>
              <summary style={{ fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}>確率計算（見えていないカード {hidden.total}枚）</summary>
              <div style={{ fontSize: 11, color: P.sub, margin: "4px 0" }}>山札{st.z.deck.length}枚から引くとき、そのカードを1枚以上引く確率。「盾」は裏向きのシールドに入っている枚数です。</div>
              <table style={{ width: "100%", fontSize: 11.5, borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ color: P.sub }}>
                    <th style={{ textAlign: "left", fontWeight: 400 }}>カード</th>
                    <th style={{ fontWeight: 400 }}>山札</th>
                    <th style={{ fontWeight: 400 }}>盾</th>
                    <th style={{ fontWeight: 400 }}>次の1枚</th>
                    <th style={{ fontWeight: 400 }}>2枚</th>
                    <th style={{ fontWeight: 400 }}>3枚</th>
                  </tr>
                </thead>
                <tbody>
                  {hidden.list.map((x) => (
                    <tr key={x.n} style={{ borderTop: `1px solid ${P.line}` }}>
                      <td style={{ padding: "3px 0", maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.n}</td>
                      <td style={{ textAlign: "center" }}>{x.deck}</td>
                      <td style={{ textAlign: "center" }}>{x.shield || ""}</td>
                      {[1, 2, 3].map((k) => (
                        <td key={k} style={{ textAlign: "center" }}>
                          {x.deck ? `${firstMoveOdds(st.z.deck.length, x.deck, k).p.toFixed(0)}%` : "-"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          )}
          {/* 複数選択 */}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 6 }}>
            <span style={{ fontSize: 11.5, color: P.sub, flex: 1 }}>{pile === "deck" ? "左上が山札の上。" : ""}カードをタップして選び、まとめて移動できます</span>
            <button onClick={() => setPicked(picked.length === pileIds.length ? [] : pileIds.slice())} style={mini}>
              {picked.length === pileIds.length && pileIds.length ? "全選択解除" : "全て選択"}
            </button>
            <button
              onClick={() => {
                const left = pileIds.filter((x) => !picked.includes(x));
                if (left.length) setPicked([...picked, left[Math.floor(Math.random() * left.length)]]);
              }}
              style={mini}
            >
              ランダムに1枚
            </button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(58px, 1fr))", gap: 6 }}>
            {pileIds.map((id, i) => {
              const on = picked.includes(id);
              const c = st.cards[id];
              // 山札・超GRの一覧はサーチ用に表を見せる。裏向きのシールドは裏のまま
              const showFace = pile === "deck" || pile === "gr" || c.up;
              return (
                <div key={id} onClick={() => setPicked(on ? picked.filter((x) => x !== id) : [...picked, id])} style={{ position: "relative", cursor: "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 5 }}>
                  {showFace ? <CardImage card={c.c} name={c.n} width={58} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} /> : <CardBack w={58} label={i + 1} />}
                  {on && (
                    <span style={{ position: "absolute", right: 2, top: 2, width: 18, height: 18, borderRadius: 9, background: P.accent, color: "#fff", fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {picked.indexOf(id) + 1}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {!pileIds.length && <div style={{ fontSize: 12.5, color: P.sub }}>カードがありません</div>}
          {picked.length > 0 && (
            <div style={{ position: "sticky", bottom: -12, background: P.bg, padding: "8px 0", marginTop: 8, borderTop: `1px solid ${P.line}` }}>
              <div style={{ fontSize: 12, marginBottom: 6 }}>選んだ{picked.length}枚を移動（選んだ順）</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 5 }}>
                {[
                  ["hand", {}, "手札"],
                  ["battle", {}, "バトル"],
                  ["mana", {}, "マナ"],
                  ["grave", {}, "墓地"],
                  ["shield", {}, "シールド"],
                  ["deck", {}, "山札の上"],
                  ["deck", { bottom: true }, "山札の下"],
                ]
                  .filter(([k]) => k !== pile)
                  .map(([k, o, l]) => (
                    <button
                      key={l}
                      onClick={() => {
                        moveMany(picked, k, o);
                        setPicked([]);
                      }}
                      style={gridBtn(false)}
                    >
                      {l}
                    </button>
                  ))}
                {picked.length === 1 && (
                  <button
                    onClick={() => {
                      setPile(null);
                      setSel(picked[0]);
                      setPicked([]);
                    }}
                    style={gridBtn(false)}
                  >
                    ほかの操作
                  </button>
                )}
              </div>
            </div>
          )}
        </Sheet>
      )}

      {/* カードの操作 */}
      {selCard && !pay && !stackFor && pile !== "under" && (
        <Sheet P={P} onClose={() => setSel(null)}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            {selHidden ? <CardBack w={70} label="?" /> : <CardImage card={selCard.c} name={selCard.n} width={70} onClick={() => onZoom({ c: selCard.c, n: selCard.n })} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{selHidden ? "裏向きのカード" : selCard.n}</div>
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 2 }}>
                いまの場所：{selFrom === "under" ? "ほかのカードの下" : ZN[selFrom]}
                {selCard.tap ? "（タップ中）" : ""}
                {!selHidden && costOf(selCard.c) != null ? `　コスト${costOf(selCard.c)}` : ""}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {(selFrom === "battle" || selFrom === "mana") && (
                  <button
                    onClick={() => {
                      toggleTap(sel);
                      setSel(null);
                    }}
                    style={sbtn(true)}
                  >
                    {selCard.tap ? "アンタップ" : "タップ"}
                  </button>
                )}
                {selFrom === "shield" && (
                  <button
                    onClick={() => {
                      change(`シールドをブレイク${selCard.up ? `：《${selCard.n}》` : ""}`, (s) => place(s, sel, "hand"));
                      setSel(null);
                    }}
                    style={sbtn(true)}
                  >
                    ブレイク（手札へ）
                  </button>
                )}
                {(selFrom === "shield" || selFrom === "mana" || selFrom === "look") && (
                  <button onClick={() => flip(sel)} style={sbtn(false)}>
                    {selCard.up ? "裏向きにする" : "表向きにする"}
                  </button>
                )}
                {(selCard.under || []).length > 0 && (
                  <button onClick={() => openList("under")} style={sbtn(false)}>
                    <Layers size={13} />
                    下のカード{selCard.under.length}枚
                  </button>
                )}
                {!selHidden && (
                  <button onClick={() => onZoom({ c: selCard.c, n: selCard.n })} style={sbtn(false)}>
                    詳細
                  </button>
                )}
              </div>
            </div>
          </div>
          {selFrom === "hand" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 12 }}>
              <button
                onClick={() => {
                  move(sel, "mana", { tap: civsOf(selCard.c).length > 1 });
                  setSel(null);
                }}
                style={gridBtn(true)}
              >
                マナチャージ{civsOf(selCard.c).length > 1 ? "（タップ）" : ""}
              </button>
              <button
                onClick={() => {
                  useCard(sel, isSpell(selCard.c) ? "grave" : "battle");
                  setSel(null);
                }}
                style={gridBtn(true)}
              >
                {isSpell(selCard.c) ? "唱える（墓地へ）" : "使う（バトルへ）"}
              </button>
            </div>
          )}
          <div style={{ fontSize: 11.5, color: P.sub, margin: "12px 0 6px" }}>移動する</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
            {dests.map((k) => (
              <button
                key={k}
                onClick={() => {
                  move(sel, k);
                  setSel(null);
                }}
                style={gridBtn(false)}
              >
                {ZN[k]}
              </button>
            ))}
            {selFrom !== "shield" &&
              [false, true].map((up) => (
                <button
                  key={String(up)}
                  onClick={() => {
                    move(sel, "shield", { faceUp: up });
                    setSel(null);
                  }}
                  style={gridBtn(false)}
                >
                  シールド（{up ? "表" : "裏"}）
                </button>
              ))}
            {selFrom !== "deck" &&
              [false, true].map((bottom) => (
                <button
                  key={String(bottom)}
                  onClick={() => {
                    move(sel, "deck", { bottom });
                    setSel(null);
                  }}
                  style={gridBtn(false)}
                >
                  {bottom ? "山札の下" : "山札の上"}
                </button>
              ))}
            <button
              onClick={() => {
                change(`${nameFor(st, sel)}を山札に入れてシャッフル`, (s) => {
                  place(s, sel, "deck");
                  s.z.deck = shuffle(s.z.deck);
                });
                setSel(null);
              }}
              style={gridBtn(false)}
            >
              山札に入れてシャッフル
            </button>
            {st.z.battle.some((x) => x !== sel) && !selHidden && (
              <button onClick={() => setStackFor(sel)} style={gridBtn(false)}>
                バトル（重ねる）
              </button>
            )}
          </div>
        </Sheet>
      )}

      {/* 重ねる先のカードを選ぶ */}
      {stackFor && (
        <Sheet P={P} onClose={() => setStackFor(null)} z={40}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>《{st.cards[stackFor].n}》を重ねるカードを選ぶ</div>
          <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 8 }}>進化・侵略など。選んだカードの上に重ね、下のカードは一緒に動きます（重なりは左上の数字）。</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {st.z.battle
              .filter((x) => x !== stackFor)
              .map((id) => (
                <div
                  key={id}
                  onClick={() => {
                    stackOnto(stackFor, id);
                    setStackFor(null);
                    setSel(null);
                  }}
                  style={{ cursor: "pointer" }}
                >
                  <CardImage card={st.cards[id].c} name={st.cards[id].n} width={64} />
                </div>
              ))}
          </div>
        </Sheet>
      )}

      {/* マナを選んで使う */}
      {pay &&
        (() => {
          const c = st.cards[pay.id];
          const cost = costOf(c.c) || 0;
          const usable = st.z.mana.filter((m) => !st.cards[m].tap);
          const chosenCivs = new Set(pay.chosen.flatMap((m) => civsOf(st.cards[m].c)));
          const need = civsOf(c.c).filter((v) => !chosenCivs.has(v));
          const short = cost - pay.chosen.length;
          return (
            <Sheet P={P} onClose={() => setPay(null)} z={40}>
              <div style={{ fontWeight: 700 }}>《{c.n}》を使う：タップするマナを選ぶ</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>
                コスト {cost}　選んだマナ {pay.chosen.length}/{cost}
              </div>
              {short > 0 && <div style={{ fontSize: 11.5, color: P.accent }}>マナがあと{short}枚足りません</div>}
              {need.length > 0 && <div style={{ fontSize: 11.5, color: P.accent }}>{need.join("・")}のカードが入っていません</div>}
              <div style={{ fontSize: 11, color: P.sub, margin: "4px 0 8px" }}>軽減などでコストが変わっているときも、そのまま実行できます。</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {usable.map((m) => {
                  const on = pay.chosen.includes(m);
                  return (
                    <div key={m} onClick={() => setPay({ ...pay, chosen: on ? pay.chosen.filter((x) => x !== m) : [...pay.chosen, m] })} style={{ cursor: "pointer", outline: on ? `3px solid ${P.accent}` : "none", borderRadius: 4, opacity: on ? 1 : 0.75 }}>
                      <CardImage card={st.cards[m].c} name={st.cards[m].n} width={50} />
                    </div>
                  );
                })}
                {!usable.length && <div style={{ fontSize: 12, color: P.sub }}>使えるマナがありません</div>}
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                <button onClick={() => payExec(true)} style={sbtn(true)}>
                  実行
                </button>
                <button onClick={() => payExec(false)} style={sbtn(false)}>
                  マナを使わずに出す
                </button>
                <button onClick={() => setPay(null)} style={sbtn(false)}>
                  キャンセル
                </button>
              </div>
            </Sheet>
          );
        })()}

      {/* 操作履歴 */}
      {showHist && (
        <Sheet P={P} onClose={() => setShowHist(false)} z={40}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}>
            <b style={{ flex: 1 }}>操作履歴 {hist.entries.length - 1}件</b>
            <button onClick={() => setShowHist(false)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          <div style={{ fontSize: 11, color: P.sub, marginBottom: 6 }}>「ここまで戻す」で、その操作をした直後の盤面に戻ります。戻したあとの操作は「進む」でやり直せます（新しく操作すると消えます）。</div>
          {hist.entries.map((e, i) => {
            const head = i === 0 || hist.entries[i - 1].turn !== e.turn;
            return (
              <React.Fragment key={i}>
                {head && <div style={{ fontSize: 11.5, fontWeight: 700, color: P.sub, margin: "8px 0 2px" }}>{e.turn ? `${e.turn}ターン目` : "ゲーム開始"}</div>}
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 6px", borderRadius: 6, background: i === hist.idx ? P.tray : "transparent", opacity: i > hist.idx ? 0.45 : 1, fontSize: 12.5 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>{e.label}</span>
                  {i !== hist.idx && (
                    <button onClick={() => setHist((h) => ({ ...h, idx: i }))} style={mini}>
                      ここまで戻す
                    </button>
                  )}
                </div>
              </React.Fragment>
            );
          })}
        </Sheet>
      )}

      {/* 設定 */}
      {showSet && (
        <Sheet P={P} onClose={() => setShowSet(false)} z={40}>
          <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
            <b style={{ flex: 1 }}>一人回しの設定</b>
            <button onClick={() => setShowSet(false)} style={sbtn(false)}>
              閉じる
            </button>
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.payMana} onChange={(e) => saveOpt({ ...opt, payMana: e.target.checked })} />
            手札のカードを使うときに、タップするマナを選ぶ（足りないマナ・文明を知らせる）
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, padding: "8px 0" }}>
            <input type="checkbox" checked={opt.overlap} onChange={(e) => saveOpt({ ...opt, overlap: e.target.checked })} />
            手札を重ねて1列で表示する
          </label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            <button
              onClick={() => {
                reset(!st.first);
                setShowSet(false);
              }}
              style={sbtn(false)}
            >
              {st.first ? "後攻で始め直す" : "先攻で始め直す"}
            </button>
            <button
              onClick={() => {
                if (window.confirm("最初からやり直しますか？")) {
                  reset();
                  setShowSet(false);
                }
              }}
              style={sbtn(false)}
            >
              <RotateCcw size={14} />
              最初から
            </button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
