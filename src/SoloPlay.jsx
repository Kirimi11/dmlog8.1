// 一人回し：デッキリストのカードを、自分の手で動かして試す（効果は自動では処理しない）
// ゾーン：山札・手札・マナ・バトルゾーン・シールド・墓地・超次元・超GR
import React, { useMemo, useState } from "react";
import { Shuffle, Undo2, RotateCcw, Play } from "lucide-react";
import { CardImage, CivDots, palette } from "./cards.jsx";
import { cardZone, civsOf, shuffle } from "./deckrules.js";

const ZN = {
  deck: "山札",
  hand: "手札",
  battle: "バトルゾーン",
  mana: "マナゾーン",
  shield: "シールド",
  grave: "墓地",
  hyper: "超次元ゾーン",
  gr: "超GRゾーン",
};

function setup(rows, first) {
  const cards = {};
  const z = { deck: [], hand: [], battle: [], mana: [], shield: [], grave: [], hyper: [], gr: [] };
  let k = 0;
  rows.forEach((x) => {
    const zone = cardZone(x.c);
    for (let i = 0; i < x.q; i++) {
      const id = `c${k++}`;
      cards[id] = { id, n: x.n, c: x.c, tap: false, up: zone !== "main" };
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
  return { cards, z, turn: 0, first };
}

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

// タップ（横向き）を表せるカード
function PlayCard({ card, w, onPointerDown, back, dragging }) {
  const h = Math.round(w * 1.4);
  const inner = back || !card.up ? <CardBack w={w} /> : <CardImage card={card.c} name={card.n} width={w} />;
  return (
    <div
      onPointerDown={onPointerDown}
      onDragStart={(e) => e.preventDefault()}
      style={{ width: card.tap ? h : w, height: card.tap ? w : h, position: "relative", flexShrink: 0, cursor: "grab", touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", opacity: dragging ? 0.35 : 1 }}
    >
      <div style={{ position: "absolute", left: "50%", top: "50%", width: w, height: h, transform: `translate(-50%,-50%) rotate(${card.tap ? 90 : 0}deg)` }}>{inner}</div>
    </div>
  );
}

export default function SoloPlay({ rows, onZoom }) {
  const P = palette();
  const main = useMemo(() => rows.filter((x) => cardZone(x.c) === "main").reduce((s, x) => s + x.q, 0), [rows]);
  const [st, setSt] = useState(() => setup(rows, true));
  const [hist, setHist] = useState([]);
  const [sel, setSel] = useState(null); // { id, from }
  const [pile, setPile] = useState(null); // 中身を見るゾーン
  const [msg, setMsg] = useState("");
  const [drag, setDrag] = useState(null); // { id, x, y, over } 指で動かしている途中のカード

  if (main < 10) return <div style={{ padding: 16, fontSize: 13, color: P.sub }}>メインデッキに10枚以上入れると一人回しができます。</div>;

  const flash = (m) => {
    setMsg(m);
    setTimeout(() => setMsg((x) => (x === m ? "" : x)), 1800);
  };
  // 変更のたびに前の状態を残して「1手戻す」に使う
  const change = (fn) => {
    setHist((h) => [...h.slice(-60), st]);
    setSt((s) => {
      const n = { ...s, cards: { ...s.cards }, z: Object.fromEntries(Object.entries(s.z).map(([k, v]) => [k, v.slice()])) };
      fn(n);
      return n;
    });
  };
  const undo = () => {
    if (!hist.length) return;
    setSt(hist[hist.length - 1]);
    setHist((h) => h.slice(0, -1));
    setSel(null);
  };
  const zoneOf = (s, id) => Object.keys(s.z).find((k) => s.z[k].includes(id));
  const move = (id, to, opt = {}) =>
    change((s) => {
      const from = zoneOf(s, id);
      s.z[from] = s.z[from].filter((x) => x !== id);
      if (opt.bottom) s.z[to].push(id);
      else if (to === "deck") s.z[to].unshift(id);
      else s.z[to].push(id);
      const c = { ...s.cards[id], tap: opt.tap || false };
      // 山札・シールドに置いたら裏向き、それ以外は表向き
      c.up = to === "deck" || to === "shield" ? false : true;
      s.cards[id] = c;
    });
  const draw = (n = 1) => {
    if (!st.z.deck.length) return flash("山札がありません");
    change((s) => {
      for (let i = 0; i < n && s.z.deck.length; i++) {
        const id = s.z.deck.shift();
        s.z.hand.push(id);
        s.cards[id] = { ...s.cards[id], up: true, tap: false };
      }
    });
  };
  const startTurn = () =>
    change((s) => {
      s.turn += 1;
      [...s.z.mana, ...s.z.battle].forEach((id) => (s.cards[id] = { ...s.cards[id], tap: false }));
      // 先攻の1ターン目は引かない
      if (!(s.turn === 1 && s.first) && s.z.deck.length) {
        const id = s.z.deck.shift();
        s.z.hand.push(id);
        s.cards[id] = { ...s.cards[id], up: true };
      }
    });
  const reset = (first = st.first) => {
    setHist([]);
    setSel(null);
    setPile(null);
    setSt(setup(rows, first));
  };
  const grSummon = () => {
    if (!st.z.gr.length) return flash("超GRゾーンにカードがありません");
    move(st.z.gr[0], "battle");
  };
  const shuffleDeck = () => {
    change((s) => (s.z.deck = shuffle(s.z.deck)));
    flash("山札をシャッフルしました");
  };

  const manaCivs = {};
  st.z.mana.forEach((id) => civsOf(st.cards[id].c).forEach((v) => (manaCivs[v] = (manaCivs[v] || 0) + 1)));
  const untappedMana = st.z.mana.filter((id) => !st.cards[id].tap).length;

  const open = (id) => setSel({ id, from: zoneOf(st, id) });
  // カードを指で動かして、離したゾーンに移す。ほとんど動かさずに離したらタップ（操作メニュー）
  const zoneAt = (x, y) => {
    const el = document.elementFromPoint(x, y);
    const z = el && el.closest("[data-zone]");
    return z ? z.getAttribute("data-zone") : null;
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
      if (!moved) return open(id);
      const to = zoneAt(ev.clientX, ev.clientY);
      const from = zoneOf(st, id);
      if (!to || to === from) return;
      const c = st.cards[id];
      if (to === "hyper" && cardZone(c.c) !== "hyper") return flash("超次元ゾーンには超次元のカードだけ置けます");
      if (to === "gr" && cardZone(c.c) !== "gr") return flash("超GRゾーンにはGRのカードだけ置けます");
      // 手札から多色カードをマナに置くときはタップして置く
      move(id, to, { tap: to === "mana" && from === "hand" && civsOf(c.c).length > 1 });
      flash(`${ZN[to]}${to === "deck" ? "の上" : ""}に移しました`);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };
  const zoneBox = (k) => (drag && drag.over === k ? { outline: `3px solid ${P.accent}`, outlineOffset: 1 } : {});
  const label = { fontSize: 11.5, color: P.sub, margin: "10px 0 4px", display: "flex", alignItems: "center", gap: 6 };
  const row = { display: "flex", gap: 5, flexWrap: "wrap", padding: "2px 0 4px", minHeight: 40, alignItems: "flex-end" };
  // ゾーンのまとまり（カードを離す先）
  const zoneWrap = (k, children) => (
    <div data-zone={k} style={{ borderRadius: 8, padding: "0 4px", margin: "0 -4px", ...zoneBox(k) }}>
      {children}
    </div>
  );
  const pileBtn = (k, extra) => (
    <button
      key={k}
      data-zone={k}
      onClick={() => setPile(k)}
      style={{ flex: 1, minWidth: 0, padding: "6px 4px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 11.5, fontFamily: "inherit", cursor: "pointer", ...zoneBox(k) }}
    >
      {ZN[k]}
      <br />
      <b style={{ fontSize: 14 }}>{st.z[k].length}</b>
      {extra}
    </button>
  );
  const sbtn = (on) => ({ padding: "7px 10px", borderRadius: 16, border: on ? "none" : `1px solid ${P.line}`, background: on ? P.accent : P.card, color: on ? "#fff" : P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 4 });

  const selCard = sel && st.cards[sel.id];
  const selFrom = sel && zoneOf(st, sel.id);
  const dests = selCard
    ? ["hand", "battle", "mana", "shield", "grave", "deck"].concat(cardZone(selCard.c) === "hyper" ? ["hyper"] : []).concat(cardZone(selCard.c) === "gr" ? ["gr"] : []).filter((k) => k !== selFrom)
    : [];

  return (
    <div style={{ padding: "8px 12px 90px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15 }}>{st.turn ? `${st.turn}ターン目` : "ゲーム開始前"}</b>
        <span style={{ fontSize: 11.5, color: P.sub }}>{st.first ? "先攻" : "後攻"}</span>
        <span style={{ flex: 1 }} />
        <button onClick={() => reset(!st.first)} style={sbtn(false)}>
          {st.first ? "後攻にする" : "先攻にする"}
        </button>
        <button onClick={() => window.confirm("最初からやり直しますか？") && reset()} style={sbtn(false)} aria-label="最初から">
          <RotateCcw size={14} />
        </button>
      </div>
      {msg && <div style={{ fontSize: 12, color: P.accent, marginTop: 4 }}>{msg}</div>}

      {zoneWrap("battle", (
        <>
      <div style={label}>バトルゾーン {st.z.battle.length}体</div>
      <div style={{ ...row, flexWrap: "wrap", overflowX: "visible", minHeight: 60, padding: 6, borderRadius: 8, background: P.card }}>
        {st.z.battle.map((id) => (
          <PlayCard key={id} card={st.cards[id]} w={56} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
        ))}
        {!st.z.battle.length && <span style={{ fontSize: 11.5, color: P.sub }}>手札のカードをここへ動かすと出せます（タップで移動先を選ぶこともできます）</span>}
      </div>
        </>
      ))}

      {zoneWrap("shield", (
        <>
      <div style={label}>シールド {st.z.shield.length}枚</div>
      <div style={row}>
        {st.z.shield.map((id, i) => (
          <PlayCard key={id} card={st.cards[id]} w={44} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
        ))}
      </div>
        </>
      ))}

      {zoneWrap("mana", (
        <>
      <div style={label}>
        マナ {st.z.mana.length}枚（使える {untappedMana}）
        {Object.entries(manaCivs).map(([v, n]) => (
          <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
            <CivDots civs={[v]} size={8} />
            {n}
          </span>
        ))}
      </div>
      <div style={row}>
        {st.z.mana.map((id) => (
          <PlayCard key={id} card={st.cards[id]} w={40} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
        ))}
      </div>
        </>
      ))}

      {zoneWrap("hand", (
        <>
      <div style={label}>手札 {st.z.hand.length}枚</div>
      <div style={row}>
        {st.z.hand.map((id) => (
          <PlayCard key={id} card={st.cards[id]} w={60} onPointerDown={startDrag(id)} dragging={drag && drag.id === id} />
        ))}
      </div>
        </>
      ))}



      <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
        {pileBtn("deck")}
        {pileBtn("grave")}
        {st.z.hyper.length > 0 || rows.some((x) => cardZone(x.c) === "hyper") ? pileBtn("hyper") : null}
        {st.z.gr.length > 0 || rows.some((x) => cardZone(x.c) === "gr") ? pileBtn("gr") : null}
      </div>

      <div style={{ fontSize: 11, color: P.sub, marginTop: 8 }}>カードを指で動かして、置きたいゾーン（山札・墓地のボタンにも）で離すと移ります。タップすると移動先や詳細を選べます。</div>

      {/* 指で動かしているカード */}
      {drag && (
        <div style={{ position: "fixed", left: drag.x - 30, top: drag.y - 42, zIndex: 50, pointerEvents: "none", opacity: 0.9, filter: "drop-shadow(0 4px 8px rgba(0,0,0,.4))" }}>
          {st.cards[drag.id].up ? <CardImage card={st.cards[drag.id].c} name={st.cards[drag.id].n} width={60} /> : <CardBack w={60} />}
          {drag.over && (
            <div style={{ marginTop: 4, padding: "2px 6px", borderRadius: 8, background: P.accent, color: "#fff", fontSize: 11, fontWeight: 700, whiteSpace: "nowrap", textAlign: "center" }}>{ZN[drag.over]}</div>
          )}
        </div>
      )}

      {/* 下に固定の操作ボタン */}
      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 5, display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap", padding: "8px 8px calc(env(safe-area-inset-bottom, 0px) + 8px)", background: P.card, borderTop: `1px solid ${P.line}` }}>
        <button onClick={startTurn} style={sbtn(true)}>
          <Play size={14} />
          {st.turn ? "次のターン" : "1ターン目へ"}
        </button>
        <button onClick={() => draw(1)} style={sbtn(false)}>
          1枚引く
        </button>
        {st.z.gr.length > 0 && (
          <button onClick={grSummon} style={sbtn(false)}>
            GR召喚
          </button>
        )}
        <button onClick={shuffleDeck} style={sbtn(false)} aria-label="山札をシャッフル">
          <Shuffle size={14} />
        </button>
        <button onClick={undo} disabled={!hist.length} style={{ ...sbtn(false), opacity: hist.length ? 1 : 0.4 }}>
          <Undo2 size={14} />
          戻す
        </button>
      </div>

      {/* ゾーンの中身 */}
      {pile && (
        <div onClick={() => setPile(null)} style={{ position: "fixed", inset: 0, zIndex: 20, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "75vh", overflowY: "auto", background: P.bg, borderRadius: "14px 14px 0 0", padding: "12px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <b style={{ flex: 1 }}>
                {ZN[pile]} {st.z[pile].length}枚{pile === "deck" ? "（左上が山札の上）" : ""}
              </b>
              {pile === "deck" && (
                <button onClick={shuffleDeck} style={sbtn(false)}>
                  <Shuffle size={14} />
                  シャッフル
                </button>
              )}
              <button onClick={() => setPile(null)} style={sbtn(false)}>
                閉じる
              </button>
            </div>
            {pile === "deck" && <div style={{ fontSize: 11.5, color: P.sub, marginBottom: 6 }}>山札の中身を見ています（サーチ用）。カードをタップすると移動できます。</div>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(62px, 1fr))", gap: 6 }}>
              {st.z[pile].map((id) => (
                <div key={id} onClick={() => setSel({ id, from: pile })} style={{ cursor: "pointer" }}>
                  <CardImage card={st.cards[id].c} name={st.cards[id].n} width={62} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} />
                </div>
              ))}
            </div>
            {!st.z[pile].length && <div style={{ fontSize: 12.5, color: P.sub }}>カードがありません</div>}
          </div>
        </div>
      )}

      {/* カードの操作 */}
      {selCard && (
        <div onClick={() => setSel(null)} style={{ position: "fixed", inset: 0, zIndex: 30, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end" }}>
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", background: P.bg, borderRadius: "14px 14px 0 0", padding: "12px 12px calc(env(safe-area-inset-bottom, 0px) + 12px)" }}>
            <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              {selFrom === "shield" && !selCard.up ? (
                <CardBack w={70} label="?" />
              ) : (
                <CardImage card={selCard.c} name={selCard.n} width={70} onClick={() => onZoom({ c: selCard.c, n: selCard.n })} />
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{selFrom === "shield" && !selCard.up ? "シールド（裏向き）" : selCard.n}</div>
                <div style={{ fontSize: 11.5, color: P.sub, marginTop: 2 }}>
                  いまの場所：{ZN[selFrom]}
                  {selCard.tap ? "（タップ中）" : ""}
                </div>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                  {(selFrom === "battle" || selFrom === "mana") && (
                    <button
                      onClick={() => {
                        change((s) => (s.cards[sel.id] = { ...s.cards[sel.id], tap: !s.cards[sel.id].tap }));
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
                        change((s) => (s.cards[sel.id] = { ...s.cards[sel.id], up: !s.cards[sel.id].up }));
                      }}
                      style={sbtn(false)}
                    >
                      {selCard.up ? "裏向きにする" : "表を見る"}
                    </button>
                  )}
                  {!(selFrom === "shield" && !selCard.up) && (
                    <button onClick={() => onZoom({ c: selCard.c, n: selCard.n })} style={sbtn(false)}>
                      詳細
                    </button>
                  )}
                </div>
              </div>
            </div>
            <div style={{ fontSize: 11.5, color: P.sub, margin: "12px 0 6px" }}>移動する</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
              {dests.map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    move(sel.id, k);
                    setSel(null);
                  }}
                  style={{ padding: "10px 4px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
                >
                  {k === "deck" ? "山札の上" : ZN[k]}
                </button>
              ))}
              {selFrom !== "deck" && (
                <button
                  onClick={() => {
                    move(sel.id, "deck", { bottom: true });
                    setSel(null);
                  }}
                  style={{ padding: "10px 4px", borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
                >
                  山札の下
                </button>
              )}
              {selFrom === "hand" && (
                <button
                  onClick={() => {
                    move(sel.id, "mana", { tap: civsOf(selCard.c).length > 1 });
                    setSel(null);
                  }}
                  style={{ padding: "10px 4px", borderRadius: 8, border: "none", background: P.accent, color: "#fff", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", gridColumn: "1 / -1" }}
                >
                  マナチャージ{civsOf(selCard.c).length > 1 ? "（多色なのでタップして置く）" : ""}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
