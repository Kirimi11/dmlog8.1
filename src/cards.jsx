// カードデータ（public/cards.json）を使う機能：カード検索・デッキリスト・キーカード記録
// cards.json はデュエル・マスターズ Wiki の各カードページから、名前・文明・コストなどの基本情報を集めたもの（効果文は cards-text.json に分けてある）。
// 1枚分の形：{ n:名前, y:よみ, x:レアリティ, c:[文明], k:コスト, t:種類, r:[種族], p:パワー, b:[ツインパクトなどの下側] }
import React, { useEffect, useMemo, useState } from "react";
import { Search, X, Plus, Minus, ChevronDown, ChevronUp, Loader2, Copy, ClipboardPaste, Pencil, Trash2, BookOpen, SlidersHorizontal, ArrowUpDown } from "lucide-react";

// 配色テーマに合わせて色を差し替える関数（BattleRecord 側から渡す）
let T = (hex) => hex;
export function setCardTheme(fn) {
  T = fn;
}

let cardsPromise = null;
let cardsCache = null;

export function loadCards() {
  if (cardsCache) return Promise.resolve(cardsCache);
  if (!cardsPromise) {
    cardsPromise = fetch(`${import.meta.env.BASE_URL || "/"}cards.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((list) => {
        list.forEach((c) => {
          c._s = normCard(`${c.n} ${c.y || ""}`);
          c._n = normCard(c.n);
        });
        const byName = new Map(list.map((c) => [c._n, c]));
        // ツインパクトなどは片側の名前だけでも引けるようにする
        list.forEach((c) => {
          if (!c.n.includes("／")) return;
          c.n.split("／").forEach((part) => {
            const k = normCard(part);
            if (k && !byName.has(k)) byName.set(k, c);
          });
        });
        const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b) => a.localeCompare(b, "ja"));
        const faces = list.flatMap((c) => [c, ...(c.b || [])]);
        const countBy = (vals) => {
          const m = {};
          vals.forEach((v) => v && (m[v] = (m[v] || 0) + 1));
          return Object.keys(m).sort((a, b) => m[b] - m[a]);
        };
        cardsCache = {
          list,
          byName,
          types: countBy(faces.map((f) => f.t)),
          races: uniq(faces.flatMap((f) => f.r || [])),
          abilities: countBy(faces.flatMap((f) => f.a || [])),
        };
        return cardsCache;
      })
      .catch((e) => {
        cardsPromise = null;
        throw e;
      });
  }
  return cardsPromise;
}

export function useCards(enabled = true) {
  const [state, setState] = useState(() => ({ db: cardsCache, loading: !cardsCache && enabled, error: null }));
  useEffect(() => {
    if (!enabled || cardsCache) {
      if (cardsCache && !state.db) setState({ db: cardsCache, loading: false, error: null });
      return;
    }
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    loadCards()
      .then((db) => alive && setState({ db, loading: false, error: null }))
      .catch((e) => alive && setState({ db: null, loading: false, error: e.message || "読み込みに失敗しました" }));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return state;
}

// 効果文（cards-text.json）は、能力・テキストで検索するときやカードの詳細を開いたときだけ読み込む
let textPromise = null;
let textReady = false;
export function loadCardText() {
  if (textReady) return Promise.resolve(true);
  if (!textPromise) {
    textPromise = Promise.all([loadCards(), fetch(`${import.meta.env.BASE_URL || "/"}cards-text.json`).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })])
      .then(([db, map]) => {
        db.list.forEach((c) => {
          const t = map[c.n];
          if (!t) return;
          [c, ...(c.b || [])].forEach((f, i) => {
            if (t[i]) {
              f.e = t[i];
              f._e = normCard(t[i]);
            }
          });
        });
        textReady = true;
        return true;
      })
      .catch((e) => {
        textPromise = null;
        throw e;
      });
  }
  return textPromise;
}

export function useCardText(enabled) {
  const [ready, setReady] = useState(textReady);
  const [error, setError] = useState(null);
  useEffect(() => {
    if (!enabled || textReady) {
      if (textReady && !ready) setReady(true);
      return;
    }
    let alive = true;
    loadCardText()
      .then(() => alive && setReady(true))
      .catch((e) => alive && setError(e.message || "読み込みに失敗しました"));
    return () => {
      alive = false;
    };
  }, [enabled]);
  return { ready, loading: enabled && !ready && !error, error };
}

// 表記ゆれをそろえる：全角半角・カタカナ/ひらがな・空白や記号の違いを無視
export function normCard(s) {
  return (s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s《》「」『』・･=＝\-‐－ー〜~、。,.!！?？'’"”()（）\[\]【】/／:：]/g, "");
}

export function findCard(db, name) {
  if (!db || !name) return null;
  return db.byName.get(normCard(name)) || null;
}

// パワーの数値化："3000+" → 3000、"+2000"（オーラの加算）→ 2000、"∞" → Infinity
export function powerNum(p) {
  if (p == null || p === "") return NaN;
  if (/∞/.test(p)) return Infinity;
  const m = String(p).match(/\d+/);
  return m ? Number(m[0]) : NaN;
}

const inRange = (v, lo, hi) => {
  if (lo === "" && hi === "") return true;
  if (isNaN(v)) return false;
  if (lo !== "" && v < Number(lo)) return false;
  if (hi !== "" && v > Number(hi)) return false;
  return true;
};

// カード1枚の「面」：通常は1つ、ツインパクトなどは上と下の2つ。種類・種族・能力・コスト・パワーの条件は同じ面でそろっているかを見る
function cardFaces(c) {
  return [c, ...(c.b || [])];
}

function faceMatches(f, { type, race, ability, costMin, costMax, powMin, powMax }) {
  if (type) {
    const t = f.t || "";
    if (type === "クリーチャー" ? !t.includes("クリーチャー") : type === "その他" ? /クリーチャー|呪文/.test(t) : !normCard(t).includes(normCard(type))) return false;
  }
  if (race && !(f.r || []).some((r) => normCard(r).includes(normCard(race)))) return false;
  if (ability) {
    // 空白で区切った言葉はすべて含むもの（AND）。キーワード能力と効果文の両方から探す
    const hay = normCard((f.a || []).join(" ")) + " " + (f._e || "");
    const words = ability.split(/[\s　]+/).map(normCard).filter(Boolean);
    if (!words.every((w) => hay.includes(w))) return false;
  }
  if (!inRange(parseInt(f.k, 10), costMin, costMax)) return false;
  if (!inRange(powerNum(f.p), powMin, powMax)) return false;
  return true;
}

export function searchCards(db, query, opts = {}) {
  if (!db) return [];
  const { civs = [], civMode = "all", type = "", race = "", ability = "", costMin = "", costMax = "", powMin = "", powMax = "", sort = "", limit = 60 } = opts;
  const q = normCard(query);
  const faceCond = { type, race, ability, costMin, costMax, powMin, powMax };
  const needFace = type || race || ability || costMin !== "" || costMax !== "" || powMin !== "" || powMax !== "";
  const out = [];
  for (const c of db.list) {
    if (q && !c._s.includes(q)) continue;
    if (civs.length || civMode !== "all") {
      const all = cardFaces(c).flatMap((f) => f.c || []);
      if (civs.length && !civs.every((v) => all.includes(v))) continue;
      const n = new Set(all.filter((v) => v !== "無色")).size;
      if (civMode === "multi" && n < 2) continue;
      if (civMode === "mono" && n !== 1) continue;
    }
    if (needFace && !cardFaces(c).some((f) => faceMatches(f, faceCond))) continue;
    out.push(c);
  }
  const costOf = (c) => {
    const k = parseInt(c.k, 10);
    return isNaN(k) ? 99 : k;
  };
  if (sort === "cost") out.sort((a, b) => costOf(a) - costOf(b) || a.n.localeCompare(b.n, "ja"));
  else if (sort === "costDesc") out.sort((a, b) => costOf(b) - costOf(a) || a.n.localeCompare(b.n, "ja"));
  else if (sort === "power") out.sort((a, b) => (powerNum(b.p) || 0) - (powerNum(a.p) || 0) || costOf(a) - costOf(b));
  else if (sort === "name") out.sort((a, b) => (a.y || a.n).localeCompare(b.y || b.n, "ja"));
  else if (q) {
    const rank = (c) => (c._n === q ? 0 : c._n.startsWith(q) || c._s.startsWith(q) ? 1 : 2);
    out.sort((a, b) => rank(a) - rank(b) || a.n.length - b.n.length);
  } else if (needFace || civs.length || civMode !== "all") {
    out.sort((a, b) => (parseInt(a.k, 10) || 0) - (parseInt(b.k, 10) || 0));
  }
  return limit ? out.slice(0, limit) : out;
}

export const CIV_LIST = ["光", "水", "闇", "火", "自然", "ゼロ"];
export const CIV_COLOR = { 光: "#d9b300", 水: "#2f7fd8", 闇: "#4a4458", 火: "#d8432e", 自然: "#3a9a4a", ゼロ: "#9a9a9a", 無色: "#9a9a9a" };

export function CivDots({ civs, size = 9 }) {
  return (
    <span style={{ display: "inline-flex", gap: 2, alignItems: "center", flexShrink: 0 }}>
      {(civs && civs.length ? civs : ["無色"]).map((c, i) => (
        <span
          key={i}
          title={c}
          style={{ width: size, height: size, borderRadius: "50%", background: CIV_COLOR[c] || "#9a9a9a", display: "inline-block" }}
        />
      ))}
    </span>
  );
}

// カード画像：アプリには保存せず、公式サイトの画像をその場で読み込んで表示する（c.i が公式の画像ID）
export function cardImageUrl(card) {
  return card && card.i ? `https://dm.takaratomy.co.jp/wp-content/card/cardimage/${card.i}.jpg` : null;
}

export function CardImage({ card, name, width = 60, onClick, style }) {
  const [broken, setBroken] = useState(false);
  const url = cardImageUrl(card);
  const h = Math.round(width * 1.4);
  const civs = card && card.c && card.c.length ? card.c : ["無色"];
  if (!url || broken) {
    const bg =
      civs.length > 1
        ? `linear-gradient(135deg, ${civs.map((c) => CIV_COLOR[c] || "#9a9a9a").join(", ")})`
        : CIV_COLOR[civs[0]] || "#9a9a9a";
    return (
      <div
        onClick={onClick}
        style={{ width, height: h, borderRadius: Math.max(3, width / 16), background: bg, color: "#fff", fontSize: Math.max(8, Math.round(width / 7)), lineHeight: 1.25, padding: 4, boxSizing: "border-box", overflow: "hidden", display: "flex", alignItems: "flex-end", textShadow: "0 1px 2px rgba(0,0,0,.6)", cursor: onClick ? "pointer" : "default", flexShrink: 0, ...style }}
      >
        {(card && card.n) || name}
      </div>
    );
  }
  return (
    <img
      src={url}
      alt={card.n}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      onClick={onClick}
      style={{ width, height: h, objectFit: "cover", borderRadius: Math.max(3, width / 16), background: T("#ece3cf"), cursor: onClick ? "pointer" : "default", flexShrink: 0, display: "block", ...style }}
    />
  );
}

// 画像を大きく表示
export function CardZoom({ card, name, onClose }) {
  if (!card && !name) return null;
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.75)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 16 }}
    >
      <CardImage card={card} name={name} width={Math.min(320, (typeof window !== "undefined" ? window.innerWidth : 360) - 40)} />
      <div style={{ color: "#fff", fontSize: 13, marginTop: 10, textAlign: "center" }}>
        {(card && card.n) || name}
        {card && <div style={{ fontSize: 11.5, opacity: 0.85, marginTop: 4 }}>{partLine(card)}</div>}
      </div>
      <div style={{ color: "#fff", fontSize: 10, opacity: 0.6, marginTop: 8 }}>画像：デュエル・マスターズ公式サイト　タップで閉じる</div>
    </div>
  );
}

function partLine(p) {
  return [
    `コスト${p.k ?? "?"}`,
    (p.c || []).join("/") || "無色",
    p.t,
    (p.r || []).join("/"),
    p.p,
    (p.a || []).length ? `［${p.a.join("・")}］` : "",
  ]
    .filter(Boolean)
    .join("　");
}

export function CardInfo({ card, styles }) {
  useCardText(!!card);
  if (!card) return null;
  const textBox = (e) =>
    e ? (
      <div style={{ whiteSpace: "pre-wrap", fontSize: 11.5, color: T("#5c5240"), background: T("#f4efe4"), borderRadius: 4, padding: "4px 6px", margin: "3px 0" }}>{e}</div>
    ) : null;
  return (
    <div style={{ fontSize: 11.5, color: T("#7a6f5d"), lineHeight: 1.6 }}>
      <div>
        {partLine(card)}
        {card.x ? `　${card.x}` : ""}
      </div>
      {textBox(card.e)}
      {(card.b || []).map((b, i) => (
        <div key={i}>
          <div>
            ／{b.n}：{partLine(b)}
          </div>
          {textBox(b.e)}
        </div>
      ))}
    </div>
  );
}

// 名前を打つと候補が出る入力欄。カードDBに無い名前（新弾など）もそのまま追加できる
export function CardPicker({ styles, onPick, placeholder = "カード名・よみで検索", buttonLabel = "追加" }) {
  const { db, loading, error } = useCards(true);
  const [q, setQ] = useState("");
  const hits = useMemo(() => (q.trim() ? searchCards(db, q, { limit: 8 }) : []), [db, q]);
  const pick = (name) => {
    const n = (name || "").trim().replace(/^《|》$/g, "");
    if (!n) return;
    onPick(n);
    setQ("");
  };
  return (
    <div>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              pick(hits[0] ? hits[0].n : q);
            }
          }}
          placeholder={loading ? "カードデータを読み込み中…" : placeholder}
          style={{ ...styles.input, flex: 1 }}
        />
        <button
          onClick={() => pick(hits[0] && normCard(hits[0].n) === normCard(q) ? hits[0].n : q)}
          disabled={!q.trim()}
          style={{ ...styles.chip, padding: "0 12px", flexShrink: 0 }}
        >
          {buttonLabel}
        </button>
      </div>
      {error && <div style={styles.hintText}>カードデータを読み込めませんでした（{error}）。名前を直接入力して追加できます。</div>}
      {hits.length > 0 && (
        <div style={{ border: `1px solid ${T("#d9cfb8")}`, borderRadius: 6, marginTop: 4, overflow: "hidden" }}>
          {hits.map((c) => (
            <button
              key={c.n}
              onClick={() => pick(c.n)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                width: "100%",
                padding: "4px 10px",
                border: "none",
                borderBottom: `1px solid ${T("#ece3cf")}`,
                background: T("#fdfaf4"),
                color: T("#2b2620"),
                textAlign: "left",
                fontSize: 13,
                fontFamily: "inherit",
                cursor: "pointer",
              }}
            >
              <CardImage card={c} width={30} />
              <CivDots civs={c.c} />
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.n}</span>
              <span style={{ fontSize: 11, color: T("#8a7a5c"), flexShrink: 0 }}>({c.k})</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// キーカード：対戦で相手が使ったカードなど
export function KeyCardInput({ styles, value, onChange }) {
  const list = value || [];
  return (
    <div>
      {list.length > 0 && (
        <div style={{ ...styles.chipRow, marginTop: 0, marginBottom: 6 }}>
          {list.map((n) => (
            <span key={n} style={{ ...styles.chip, ...styles.chipActive, display: "inline-flex", alignItems: "center", gap: 4, cursor: "default" }}>
              {n}
              <button
                onClick={() => onChange(list.filter((x) => x !== n))}
                aria-label={`${n}を外す`}
                style={{ border: "none", background: "none", color: "inherit", padding: 0, cursor: "pointer", display: "flex" }}
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <CardPicker styles={styles} onPick={(n) => !list.includes(n) && onChange([...list, n])} />
    </div>
  );
}

// 「4 カード名」「カード名 ×4」「《カード名》x4」などの行を読み取る
export function parseDeckText(text) {
  const out = [];
  (text || "").split(/\r?\n/).forEach((raw) => {
    const line = raw.normalize("NFKC").trim();
    if (!line) return;
    let m = line.match(/^(\d+)\s*(?:枚|x|×|\*)?\s*(.+)$/i);
    let name, q;
    if (m) {
      q = +m[1];
      name = m[2];
    } else if ((m = line.match(/^(.+?)\s*(?:x|×|\*)\s*(\d+)\s*(?:枚)?$/i)) || (m = line.match(/^(.+?)\s+(\d+)\s*枚?$/))) {
      name = m[1];
      q = +m[2];
    } else {
      name = line;
      q = 1;
    }
    name = name.replace(/^[《「]|[》」]$/g, "").trim();
    if (!name || !(q > 0)) return;
    const hit = out.find((x) => x.n === name);
    if (hit) hit.q += q;
    else out.push({ n: name, q: Math.min(q, 99) });
  });
  return out;
}

export function deckToText(list) {
  return (list || []).map((x) => `${x.q} ${x.n}`).join("\n");
}

function DeckSummary({ list, db }) {
  const total = list.reduce((s, x) => s + x.q, 0);
  const civ = {};
  const curve = {};
  list.forEach((x) => {
    const c = findCard(db, x.n);
    if (!c) return;
    (c.c || []).forEach((v) => (civ[v] = (civ[v] || 0) + x.q));
    const k = parseInt(c.k, 10);
    if (!isNaN(k)) {
      const key = k >= 8 ? "8+" : String(k);
      curve[key] = (curve[key] || 0) + x.q;
    }
  });
  const keys = ["0", "1", "2", "3", "4", "5", "6", "7", "8+"];
  const max = Math.max(1, ...keys.map((k) => curve[k] || 0));
  return (
    <div style={{ fontSize: 11.5, color: T("#7a6f5d"), margin: "6px 0" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <b style={{ color: total === 40 ? T("#3a7a3a") : T("#2b2620") }}>{total}枚</b>
        {Object.keys(civ).map((v) => (
          <span key={v} style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
            <CivDots civs={[v]} />
            {v} {civ[v]}
          </span>
        ))}
      </div>
      {Object.keys(curve).length > 0 && (
        <div style={{ display: "flex", gap: 3, alignItems: "flex-end", height: 44, marginTop: 6 }}>
          {keys.map((k) => (
            <div key={k} style={{ flex: 1, textAlign: "center" }}>
              <div style={{ height: Math.round(((curve[k] || 0) / max) * 28), background: T("#c9a27a"), borderRadius: 2 }} />
              <div style={{ fontSize: 9.5 }}>{k}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// デッキリストの編集（図鑑のデッキに保存）
export function DeckListEditor({ styles, value, onChange }) {
  const list = value || [];
  const { db } = useCards(true);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [zoom, setZoom] = useState(null);
  const setQ = (n, q) => onChange(q <= 0 ? list.filter((x) => x.n !== n) : list.map((x) => (x.n === n ? { ...x, q } : x)));
  const add = (n) => {
    const hit = list.find((x) => x.n === n);
    onChange(hit ? list.map((x) => (x.n === n ? { ...x, q: x.q + 1 } : x)) : [...list, { n, q: 1 }]);
  };
  const miniBtn = { width: 26, height: 26, border: `1px solid ${T("#d9cfb8")}`, borderRadius: 13, background: "transparent", color: T("#7a6f5d"), display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 };
  return (
    <div>
      {list.length > 0 && (
        <>
          <DeckSummary list={list} db={db} />
          <div style={{ border: `1px solid ${T("#e6dcc6")}`, borderRadius: 6, marginBottom: 6 }}>
            {list.map((x) => {
              const c = findCard(db, x.n);
              return (
                <div key={x.n} style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 8px", borderBottom: `1px solid ${T("#f0e8d6")}`, fontSize: 12.5 }}>
                  <CardImage card={c} name={x.n} width={32} onClick={() => setZoom({ card: c, name: x.n })} />
                  <CivDots civs={c ? c.c : null} />
                  <span style={{ flex: 1, minWidth: 0, color: c ? T("#2b2620") : T("#a0522d") }} title={c ? "" : "カードデータに見つからない名前です"}>
                    {x.n}
                    {c ? <span style={{ color: T("#a89c80"), fontSize: 10.5 }}> ({c.k})</span> : " ?"}
                  </span>
                  <button onClick={() => setQ(x.n, x.q - 1)} style={miniBtn} aria-label="1枚減らす">
                    <Minus size={12} />
                  </button>
                  <b style={{ width: 18, textAlign: "center" }}>{x.q}</b>
                  <button onClick={() => setQ(x.n, x.q + 1)} style={miniBtn} aria-label="1枚増やす">
                    <Plus size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
      {zoom && <CardZoom card={zoom.card} name={zoom.name} onClose={() => setZoom(null)} />}
      <CardPicker styles={styles} onPick={add} />
      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
        <button
          onClick={() => {
            setPasteText(deckToText(list));
            setPasteOpen((v) => !v);
          }}
          style={styles.addMatchToTournamentBtn}
        >
          <ClipboardPaste size={13} />
          テキストでまとめて入力
        </button>
        {list.length > 0 && (
          <button onClick={() => onChange([])} style={styles.addMatchToTournamentBtn}>
            <X size={13} />
            空にする
          </button>
        )}
      </div>
      {pasteOpen && (
        <div style={{ marginTop: 6 }}>
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            rows={8}
            placeholder={"1行に1種類\n4 終末の時計 ザ・クロック\n天災 デドダム ×4"}
            style={{ ...styles.input, fontSize: 12.5, resize: "vertical" }}
          />
          <button
            onClick={() => {
              onChange(parseDeckText(pasteText).map((x) => ({ ...x, n: (findCard(db, x.n) || x).n })));
              setPasteOpen(false);
            }}
            style={styles.addMatchToTournamentBtn}
          >
            この内容にする
          </button>
        </div>
      )}
    </div>
  );
}

// 図鑑のカード内での表示（折りたたみ）
export function DeckListView({ list }) {
  const [open, setOpen] = useState(false);
  const { db } = useCards(open);
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState("grid");
  const [zoom, setZoom] = useState(null);
  if (!list || list.length === 0) return null;
  const total = list.reduce((s, x) => s + x.q, 0);
  const rows = list
    .map((x) => ({ ...x, c: findCard(db, x.n) }))
    .sort((a, b) => (parseInt(a.c?.k, 10) || 99) - (parseInt(b.c?.k, 10) || 99));
  const linkBtn = { border: "none", background: "none", padding: 0, color: T("#8a7a5c"), fontSize: 11.5, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 3 };
  return (
    <div style={{ marginTop: 6 }}>
      <button onClick={() => setOpen((v) => !v)} style={{ ...linkBtn, fontSize: 12 }}>
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        デッキリスト（{total}枚）
      </button>
      {open && (
        <div>
          <DeckSummary list={list} db={db} />
          {mode === "grid" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(62px, 1fr))", gap: 6 }}>
              {rows.map((x) => (
                <div key={x.n} style={{ position: "relative" }}>
                  <CardImage card={x.c} name={x.n} width={62} onClick={() => setZoom(x)} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} />
                  <span style={{ position: "absolute", right: 2, bottom: 2, minWidth: 18, padding: "1px 5px", borderRadius: 9, background: "rgba(0,0,0,.72)", color: "#fff", fontSize: 11, fontWeight: 700, textAlign: "center" }}>
                    ×{x.q}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            rows.map((x) => (
              <div key={x.n} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, padding: "2px 0" }}>
                <b style={{ width: 16, textAlign: "right" }}>{x.q}</b>
                <CivDots civs={x.c ? x.c.c : null} />
                <span>{x.n}</span>
              </div>
            ))
          )}
          <div style={{ display: "flex", gap: 14, marginTop: 6 }}>
            <button onClick={() => setMode(mode === "grid" ? "list" : "grid")} style={linkBtn}>
              {mode === "grid" ? "文字で表示" : "画像で表示"}
            </button>
            <button
              onClick={() => {
                try {
                  navigator.clipboard.writeText(deckToText(list));
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  // ignore
                }
              }}
              style={linkBtn}
            >
              <Copy size={12} />
              {copied ? "コピーしました" : "テキストでコピー"}
            </button>
          </div>
          {zoom && <CardZoom card={zoom.c} name={zoom.n} onClose={() => setZoom(null)} />}
        </div>
      )}
    </div>
  );
}

// キーカードの集計：そのカードを見た対戦の数と勝敗
export function keyCardStats(matches) {
  const map = {};
  (matches || []).forEach((m) => {
    (m.keyCards || []).forEach((n) => {
      const s = (map[n] = map[n] || { name: n, n: 0, win: 0, lose: 0, draw: 0, decks: {} });
      s.n += 1;
      if (m.result === "win") s.win += 1;
      else if (m.result === "lose") s.lose += 1;
      else s.draw += 1;
      if (m.opponentDeck) s.decks[m.opponentDeck] = (s.decks[m.opponentDeck] || 0) + 1;
    });
  });
  return Object.values(map).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

export function KeyCardStatsSection({ styles, matches }) {
  const [all, setAll] = useState(false);
  const stats = useMemo(() => keyCardStats(matches), [matches]);
  if (stats.length === 0) return null;
  const shown = all ? stats : stats.slice(0, 15);
  return (
    <section style={styles.chartCard}>
      <div style={styles.chartHeader}>
        <span style={styles.chartTitle}>キーカード別の成績（相手が使ったカード）</span>
      </div>
      <div style={{ fontSize: 12 }}>
        {shown.map((s) => {
          const decided = s.win + s.lose;
          const rate = decided ? Math.round((s.win / decided) * 100) : null;
          const topDecks = Object.entries(s.decks)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 2)
            .map(([d]) => d);
          return (
            <div key={s.name} style={{ padding: "6px 0", borderBottom: `1px solid ${T("#ece3cf")}` }}>
              <div style={{ display: "flex", gap: 6, alignItems: "baseline" }}>
                <span style={{ flex: 1, minWidth: 0, color: T("#2b2620") }}>{s.name}</span>
                <span style={{ color: T("#8a7a5c"), flexShrink: 0 }}>
                  {s.n}戦 {s.win}勝{s.lose}敗{s.draw ? `${s.draw}分` : ""}
                </span>
                <b style={{ width: 40, textAlign: "right", flexShrink: 0, color: rate == null ? T("#a89c80") : rate >= 50 ? T("#3a7a3a") : T("#b5432e") }}>
                  {rate == null ? "-" : `${rate}%`}
                </b>
              </div>
              {topDecks.length > 0 && <div style={{ fontSize: 10.5, color: T("#a89c80") }}>主な相手：{topDecks.join("、")}</div>}
            </div>
          );
        })}
      </div>
      {stats.length > shown.length && (
        <button onClick={() => setAll(true)} style={styles.addMatchToTournamentBtn}>
          すべて表示（{stats.length}枚）
        </button>
      )}
      <div style={{ height: 8 }} />
    </section>
  );
}

const TYPE_FILTERS = ["クリーチャー", "進化クリーチャー", "呪文", "クロスギア", "城", "D2フィールド", "タマシード", "GRクリーチャー", "サイキック・クリーチャー", "ドラグハート"];
const ABILITY_FILTERS = ["S・トリガー", "ブロッカー", "スピードアタッカー", "W・ブレイカー", "T・ブレイカー", "G・ストライク", "マッハファイター", "ジャストダイバー", "スレイヤー", "革命チェンジ", "侵略", "G・ゼロ"];

// カード図鑑：全カードの検索
export function CardBrowser({ styles, deckProfiles, deckLists, matches, onAddToDeck }) {
  const { db, loading, error } = useCards(true);
  const [q, setQ] = useState("");
  const [civs, setCivs] = useState([]);
  const [type, setType] = useState("");
  const [race, setRace] = useState("");
  const [ability, setAbility] = useState("");
  const [costMin, setCostMin] = useState("");
  const [costMax, setCostMax] = useState("");
  const [powMin, setPowMin] = useState("");
  const [powMax, setPowMax] = useState("");
  const [moreOpen, setMoreOpen] = useState(true);
  const [limit, setLimit] = useState(40);
  const [openName, setOpenName] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [targetDeck, setTargetDeck] = useState("");
  const [addedMsg, setAddedMsg] = useState("");
  const cond = { civs, type: type.trim(), race: race.trim(), ability: ability.trim(), costMin, costMax, powMin, powMax };
  const text = useCardText(!!ability.trim());
  const active = !!(q.trim() || civs.length || cond.type || cond.race || cond.ability || costMin !== "" || costMax !== "" || powMin !== "" || powMax !== "");
  const hits = useMemo(
    () => (active ? searchCards(db, q, { ...cond, limit: 0 }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db, q, active, civs, cond.type, cond.race, cond.ability, costMin, costMax, powMin, powMax, text.ready]
  );
  useEffect(() => setLimit(40), [q, civs, type, race, ability, costMin, costMax, powMin, powMax]);
  const clearAll = () => {
    setQ("");
    setCivs([]);
    setType("");
    setRace("");
    setAbility("");
    setCostMin("");
    setCostMax("");
    setPowMin("");
    setPowMax("");
  };
  const usage = useMemo(() => {
    const decks = {};
    (deckProfiles || []).forEach((p) =>
      (p.cards || []).forEach((x) => {
        const k = normCard(x.n);
        (decks[k] = decks[k] || []).push(`${p.deckType}（${x.q}枚）`);
      })
    );
    (deckLists || []).forEach((l) =>
      (l.cards || []).forEach((x) => {
        const k = normCard(x.n);
        (decks[k] = decks[k] || []).push(`${l.name}（${x.q}枚）`);
      })
    );
    const seen = {};
    keyCardStats(matches).forEach((s) => (seen[normCard(s.name)] = s));
    return { decks, seen };
  }, [deckProfiles, deckLists, matches]);
  const chip = (on) => ({ ...styles.chip, ...(on ? styles.chipActive : {}) });
  return (
    <section style={styles.calendarCard}>
      <div style={styles.deckDbHeader}>
        <span style={styles.deckDbTitle}>カード図鑑</span>
        <span style={{ fontSize: 11, color: T("#a89c80") }}>{db ? `${db.list.length.toLocaleString()}種類` : ""}</span>
      </div>
      <div style={{ position: "relative" }}>
        <Search size={15} color={T("#a89c80")} style={{ position: "absolute", left: 10, top: 12 }} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="カード名・よみ" style={{ ...styles.input, paddingLeft: 32 }} />
      </div>
      <div style={styles.chipRow}>
        {CIV_LIST.map((c) => (
          <button key={c} onClick={() => setCivs((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]))} style={{ ...chip(civs.includes(c)), display: "inline-flex", alignItems: "center", gap: 4 }}>
            <CivDots civs={[c]} />
            {c}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
        <button onClick={() => setMoreOpen((v) => !v)} style={{ border: "none", background: "none", padding: 0, color: T("#8a7a5c"), fontSize: 12, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 3 }}>
          {moreOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          詳しい条件（カードタイプ・種族・能力・コスト・パワー）
        </button>
        {active && (
          <button onClick={clearAll} style={{ border: "none", background: "none", padding: 0, color: T("#b5432e"), fontSize: 12, fontFamily: "inherit", cursor: "pointer", marginLeft: "auto" }}>
            条件をクリア
          </button>
        )}
      </div>
      {moreOpen && (
        <div style={{ marginTop: 4 }}>
          <label style={styles.fieldLabel}>カードタイプ</label>
          <input value={type} onChange={(e) => setType(e.target.value)} placeholder="例：クリーチャー、呪文、進化" style={styles.input} />
          <div style={styles.chipRow}>
            {TYPE_FILTERS.map((t) => (
              <button key={t} onClick={() => setType(type === t ? "" : t)} style={chip(type === t)}>
                {t}
              </button>
            ))}
          </div>
          <label style={styles.fieldLabel}>種族</label>
          <input value={race} onChange={(e) => setRace(e.target.value)} placeholder="例：ドラゴン、アビス、ジョーカーズ" style={styles.input} />
          <label style={styles.fieldLabel}>能力・テキスト（効果文の言葉でも探せます。空白で区切ると全部を含むもの）</label>
          <input value={ability} onChange={(e) => setAbility(e.target.value)} placeholder="例：S・トリガー、出た時 カードを1枚引く" style={styles.input} />
          {text.loading && <div style={styles.hintText}>効果文のデータを読み込み中…</div>}
          <div style={styles.chipRow}>
            {ABILITY_FILTERS.map((a) => (
              <button key={a} onClick={() => setAbility(ability === a ? "" : a)} style={chip(ability === a)}>
                {a}
              </button>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <label style={styles.fieldLabel}>コスト</label>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input type="number" inputMode="numeric" value={costMin} onChange={(e) => setCostMin(e.target.value)} placeholder="下限" style={{ ...styles.input, padding: "8px 6px" }} />
                <span style={{ color: T("#a89c80") }}>〜</span>
                <input type="number" inputMode="numeric" value={costMax} onChange={(e) => setCostMax(e.target.value)} placeholder="上限" style={{ ...styles.input, padding: "8px 6px" }} />
              </div>
            </div>
            <div>
              <label style={styles.fieldLabel}>パワー</label>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <input type="number" inputMode="numeric" step={1000} value={powMin} onChange={(e) => setPowMin(e.target.value)} placeholder="下限" style={{ ...styles.input, padding: "8px 6px" }} />
                <span style={{ color: T("#a89c80") }}>〜</span>
                <input type="number" inputMode="numeric" step={1000} value={powMax} onChange={(e) => setPowMax(e.target.value)} placeholder="上限" style={{ ...styles.input, padding: "8px 6px" }} />
              </div>
            </div>
          </div>
          <div style={{ ...styles.hintText, marginTop: 6 }}>
            ツインパクトなどは上下それぞれで判定します（例：コスト2〜3の呪文 → 下側が条件に合えばヒット）。コストをちょうどで探すときは下限と上限に同じ数を入れてください。能力・テキストも上下それぞれの効果文で判定します。
          </div>
        </div>
      )}
      {loading && (
        <div style={{ ...styles.empty, display: "flex", alignItems: "center", gap: 6, justifyContent: "center" }}>
          <Loader2 size={14} className="spin" />
          カードデータを読み込み中…
        </div>
      )}
      {error && <div style={styles.empty}>カードデータを読み込めませんでした（{error}）</div>}
      {db && !active && <div style={styles.empty}>カード名や条件を入れると一覧が出ます。</div>}
      {db && active && hits.length === 0 && <div style={styles.empty}>該当するカードがありません</div>}
      {db && hits.length > 0 && (
        <>
          <div style={{ fontSize: 11, color: T("#a89c80"), margin: "8px 0 4px" }}>{hits.length.toLocaleString()}件</div>
          {hits.slice(0, limit).map((c) => {
            const open = openName === c.n;
            const k = c._n;
            const inDecks = usage.decks[k] || [];
            const seen = usage.seen[k];
            return (
              <div key={c.n} style={{ borderBottom: `1px solid ${T("#ece3cf")}` }}>
                <button
                  onClick={() => setOpenName(open ? null : c.n)}
                  style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", padding: "8px 2px", border: "none", background: "none", textAlign: "left", fontFamily: "inherit", fontSize: 13, color: T("#2b2620"), cursor: "pointer" }}
                >
                  <CivDots civs={[...(c.c || []), ...(c.b || []).flatMap((b) => b.c || [])].filter((v, i, a) => a.indexOf(v) === i)} />
                  <span style={{ flex: 1, minWidth: 0 }}>{c.n}</span>
                  <span style={{ fontSize: 11, color: T("#8a7a5c"), flexShrink: 0 }}>({c.k})</span>
                </button>
                {open && (
                  <div style={{ padding: "0 4px 8px 20px", display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <CardImage card={c} width={92} onClick={() => setZoom(c)} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                    {c.y && <div style={{ fontSize: 10.5, color: T("#a89c80") }}>{c.y}</div>}
                    <CardInfo card={c} styles={styles} />
                    {onAddToDeck && (
                      <div style={{ display: "flex", gap: 4, marginTop: 6, alignItems: "center" }}>
                        <select
                          value={targetDeck}
                          onChange={(e) => setTargetDeck(e.target.value)}
                          style={{ ...styles.input, padding: "5px 6px", fontSize: 12, flex: 1, minWidth: 0 }}
                        >
                          <option value="">追加先のデッキリスト</option>
                          {(deckLists || []).map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                          <option value="__new">＋新しいデッキリスト</option>
                        </select>
                        <button
                          disabled={!targetDeck}
                          onClick={() => {
                            const r = onAddToDeck(targetDeck, c.n);
                            if (r && r.id) setTargetDeck(r.id);
                            setAddedMsg(`「${r ? r.name : ""}」に1枚追加しました`);
                            setTimeout(() => setAddedMsg(""), 1800);
                          }}
                          style={{ ...styles.chip, ...styles.chipActive, flexShrink: 0, opacity: targetDeck ? 1 : 0.5 }}
                        >
                          ＋1枚
                        </button>
                      </div>
                    )}
                    {addedMsg && <div style={{ fontSize: 11, color: T("#3a7a3a"), marginTop: 3 }}>{addedMsg}</div>}
                    {inDecks.length > 0 && <div style={{ fontSize: 11.5, color: T("#5c5240"), marginTop: 4 }}>入っているデッキ：{inDecks.join("、")}</div>}
                    {seen && (
                      <div style={{ fontSize: 11.5, color: T("#5c5240"), marginTop: 2 }}>
                        対戦で見た回数：{seen.n}回（{seen.win}勝{seen.lose}敗）
                      </div>
                    )}
                    <a
                      href={`https://dmwiki.net/${encodeURIComponent(`《${c.n}》`).replace(/%20/g, "+")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 11.5, color: T("#8a7a5c"), display: "inline-block", marginTop: 4 }}
                    >
                      Wikiで詳しく見る
                    </a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          {hits.length > limit && (
            <button onClick={() => setLimit((v) => v + 60)} style={styles.addMatchToTournamentBtn}>
              さらに表示（残り{(hits.length - limit).toLocaleString()}件）
            </button>
          )}
        </>
      )}
      {zoom && <CardZoom card={zoom} onClose={() => setZoom(null)} />}
      <div style={{ fontSize: 10.5, color: T("#a89c80"), marginTop: 10 }}>
        カード画像は公式サイトのものをその場で表示しています（アプリには保存していません）。カード情報・効果文：デュエル・マスターズ Wiki（非公式）の各カードページから収集
      </div>
    </section>
  );
}

// デッキリスト作成：相手デッキ図鑑とは別に、デッキリストを作って保存する。できたリストは図鑑のデッキに追加できる
export function DeckBuilder({ styles, lists, onSave, deckProfiles, onAttach }) {
  const [editing, setEditing] = useState(null); // { id, name, cards }
  const [attachFor, setAttachFor] = useState(null); // list id
  const [attachTarget, setAttachTarget] = useState("");
  const [attachName, setAttachName] = useState("");
  const [msg, setMsg] = useState("");
  const { db } = useCards(true);
  const flash = (t) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 2200);
  };
  const smallBtn = { ...styles.addMatchToTournamentBtn, marginTop: 0 };

  if (editing) {
    return (
      <DeckEditorScreen
        styles={styles}
        initial={editing}
        isNew={!lists.some((l) => l.id === editing.id)}
        onClose={() => setEditing(null)}
        onSave={({ name, cards }) => {
          const entry = { id: editing.id, name: (name || "").trim() || "名前のないデッキ", cards, updatedAt: new Date().toISOString() };
          const exists = lists.some((l) => l.id === editing.id);
          onSave(exists ? lists.map((l) => (l.id === editing.id ? entry : l)) : [entry, ...lists]);
          setEditing(null);
          flash(`「${entry.name}」を保存しました`);
        }}
      />
    );
  }

  return (
    <section style={styles.calendarCard}>
      <div style={styles.deckDbHeader}>
        <span style={styles.deckDbTitle}>デッキリスト作成</span>
        <button
          onClick={() => setEditing({ id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name: "", cards: [] })}
          style={styles.deckDbAddBtn}
        >
          <Plus size={13} />
          新しく作る
        </button>
      </div>
      {msg && <div style={{ fontSize: 12, color: T("#3a7a3a"), marginBottom: 6 }}>{msg}</div>}
      {lists.length === 0 ? (
        <div style={styles.empty}>
          まだデッキリストがありません。「新しく作る」からカードを選んでリストを作り、できたリストは相手デッキ図鑑のデッキに追加できます。
        </div>
      ) : (
        lists.map((l) => {
          const total = (l.cards || []).reduce((s, x) => s + x.q, 0);
          const attached = (deckProfiles || []).filter((p) => p.deckListId === l.id).map((p) => p.deckType);
          const preview = [...(l.cards || [])]
            .map((x) => ({ ...x, c: findCard(db, x.n) }))
            .sort((a, b) => b.q - a.q)
            .slice(0, 6);
          return (
            <div key={l.id} style={{ ...styles.profileCard, marginBottom: 8 }}>
              <div style={styles.profileCardTop}>
                <span style={styles.profileDeckName}>
                  {l.name}
                  <span style={{ fontSize: 11, color: T("#a89c80"), fontWeight: 400 }}>　{total}枚</span>
                </span>
                <div style={styles.profileCardActions}>
                  <button onClick={() => setEditing({ id: l.id, name: l.name, cards: l.cards || [] })} style={styles.editBtn} aria-label="編集">
                    <Pencil size={13} strokeWidth={2} />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`「${l.name}」を削除しますか？（図鑑に追加済みのリストは残ります）`)) onSave(lists.filter((x) => x.id !== l.id));
                    }}
                    style={styles.deleteBtn}
                    aria-label="削除"
                  >
                    <Trash2 size={14} strokeWidth={2} />
                  </button>
                </div>
              </div>
              {preview.length > 0 && (
                <div style={{ display: "flex", gap: 4, margin: "6px 0", overflow: "hidden" }}>
                  {preview.map((x) => (
                    <CardImage key={x.n} card={x.c} name={x.n} width={40} />
                  ))}
                </div>
              )}
              <DeckListView list={l.cards} />
              {attached.length > 0 && <div style={styles.profileFinish}>図鑑に追加済み：{attached.join("、")}</div>}
              {attachFor === l.id ? (
                <div style={{ marginTop: 6, padding: 8, border: `1px dashed ${T("#d9cfb8")}`, borderRadius: 6 }}>
                  <div style={{ fontSize: 11.5, color: T("#8a7a5c"), marginBottom: 4 }}>どの相手デッキに追加しますか？（そのデッキのリストを置き換えます。あとでこのリストを直すと、図鑑の方も同じ内容に変わります）</div>
                  <select value={attachTarget} onChange={(e) => setAttachTarget(e.target.value)} style={{ ...styles.input, padding: "7px 8px", fontSize: 13 }}>
                    <option value="__new">新しく図鑑に登録する</option>
                    {(deckProfiles || []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.deckType}
                        {(p.cards || []).length ? "（リストあり）" : ""}
                      </option>
                    ))}
                  </select>
                  {attachTarget === "__new" && (
                    <input value={attachName} onChange={(e) => setAttachName(e.target.value)} placeholder="図鑑に登録するデッキタイプ名" style={{ ...styles.input, marginTop: 6 }} />
                  )}
                  <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                    <button
                      disabled={attachTarget === "__new" && !attachName.trim()}
                      onClick={() => {
                        const name = onAttach(l, attachTarget === "__new" ? null : attachTarget, attachName.trim());
                        setAttachFor(null);
                        flash(`相手デッキ図鑑の「${name}」に追加しました`);
                      }}
                      style={{ ...styles.chip, ...styles.chipActive }}
                    >
                      追加する
                    </button>
                    <button onClick={() => setAttachFor(null)} style={styles.chip}>
                      やめる
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setAttachFor(l.id);
                    setAttachTarget("__new");
                    setAttachName(l.name);
                  }}
                  style={{ ...smallBtn, marginTop: 6 }}
                >
                  <BookOpen size={13} />
                  相手デッキ図鑑に追加
                </button>
              )}
            </div>
          );
        })
      )}
    </section>
  );
}

// 図鑑のデッキ編集画面：作成済みのデッキリストを選んで付ける
export function DeckListAttach({ styles, lists, value, onChange }) {
  const [sel, setSel] = useState("");
  return (
    <div>
      {value && value.length > 0 ? (
        <div style={{ border: `1px solid ${T("#e6dcc6")}`, borderRadius: 6, padding: "2px 8px 8px" }}>
          <DeckListView list={value} />
          <button onClick={() => onChange([], null)} style={{ ...styles.addMatchToTournamentBtn }}>
            <X size={13} />
            リストを外す
          </button>
        </div>
      ) : (
        <div style={styles.hintText}>まだリストはありません</div>
      )}
      {(lists || []).length > 0 ? (
        <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
          <select value={sel} onChange={(e) => setSel(e.target.value)} style={{ ...styles.input, padding: "7px 8px", fontSize: 13, flex: 1, minWidth: 0 }}>
            <option value="">作成したデッキリストから選ぶ</option>
            {lists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}（{(l.cards || []).reduce((s, x) => s + x.q, 0)}枚）
              </option>
            ))}
          </select>
          <button
            disabled={!sel}
            onClick={() => {
              const l = lists.find((x) => x.id === sel);
              if (l) onChange(l.cards || [], l.id);
              setSel("");
            }}
            style={{ ...styles.chip, ...styles.chipActive, flexShrink: 0, opacity: sel ? 1 : 0.5 }}
          >
            {value && value.length ? "置き換える" : "追加"}
          </button>
        </div>
      ) : (
        <div style={styles.hintText}>設定の「デッキリスト作成」で作ったリストをここに追加できます</div>
      )}
    </div>
  );
}

const SORTS = [
  ["cost", "コスト順"],
  ["costDesc", "コスト高い順"],
  ["power", "パワー順"],
  ["name", "名前順"],
];
const COST_OPTIONS = Array.from({ length: 16 }, (_, i) => String(i));
const POWER_OPTIONS = [...Array.from({ length: 16 }, (_, i) => String(i * 1000)), "20000", "25000", "30000", "50000", "100000"];

// デッキリストの編集（全画面）：上にデッキ、下に検索結果の帯と検索バー。条件はパネルで指定する
export function DeckEditorScreen({ styles, initial, isNew, onSave, onClose }) {
  const { db, loading } = useCards(true);
  const [name, setName] = useState(initial.name || "");
  const [cards, setCards] = useState(initial.cards || []);
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState(false);
  const [civs, setCivs] = useState([]);
  const [civMode, setCivMode] = useState("all");
  const [type, setType] = useState("");
  const [race, setRace] = useState("");
  const [ability, setAbility] = useState("");
  const [costMin, setCostMin] = useState("");
  const [costMax, setCostMax] = useState("");
  const [powMin, setPowMin] = useState("");
  const [powMax, setPowMax] = useState("");
  const [sort, setSort] = useState("cost");
  const [limit, setLimit] = useState(40);
  const [selected, setSelected] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [resultsOpen, setResultsOpen] = useState(true);

  const textData = useCardText(!!ability.trim());
  const condCount = [civs.length > 0, civMode !== "all", type, race.trim(), ability.trim(), costMin !== "" || costMax !== "", powMin !== "" || powMax !== ""].filter(Boolean).length;
  const active = !!q.trim() || condCount > 0;
  const hits = useMemo(
    () => (active ? searchCards(db, q, { civs, civMode, type, race: race.trim(), ability: ability.trim(), costMin, costMax, powMin, powMax, sort, limit: 0 }) : []),
    [db, q, active, civs, civMode, type, race, ability, costMin, costMax, powMin, powMax, sort, textData.ready]
  );
  useEffect(() => setLimit(40), [q, civs, civMode, type, race, ability, costMin, costMax, powMin, powMax, sort]);
  useEffect(() => {
    if (active) setResultsOpen(true);
  }, [active]);

  const total = cards.reduce((s, x) => s + x.q, 0);
  const qtyOf = (n) => (cards.find((x) => x.n === n) || {}).q || 0;
  const add = (n) => setCards((cs) => (cs.some((x) => x.n === n) ? cs.map((x) => (x.n === n ? { ...x, q: x.q + 1 } : x)) : [...cs, { n, q: 1 }]));
  const sub = (n) => setCards((cs) => cs.flatMap((x) => (x.n !== n ? [x] : x.q > 1 ? [{ ...x, q: x.q - 1 }] : [])));
  const rows = cards
    .map((x) => ({ ...x, c: findCard(db, x.n) }))
    .sort((a, b) => (parseInt(a.c?.k, 10) || 99) - (parseInt(b.c?.k, 10) || 99) || a.n.localeCompare(b.n, "ja"));
  const clearAll = () => {
    setCivs([]);
    setCivMode("all");
    setType("");
    setRace("");
    setAbility("");
    setCostMin("");
    setCostMax("");
    setPowMin("");
    setPowMax("");
  };
  const sortLabel = (SORTS.find((s) => s[0] === sort) || SORTS[0])[1];

  const bg = T("#f4efe4");
  const card = T("#fdfaf4");
  const line = T("#d9cfb8");
  const text = T("#2b2620");
  const sub2 = T("#8a7a5c");
  const accent = T("#b5432e");
  const toggle = (on) => ({
    padding: "8px 0",
    minWidth: 52,
    borderRadius: 6,
    border: `1px solid ${on ? accent : line}`,
    background: on ? accent : "transparent",
    color: on ? "#fff" : sub2,
    fontSize: 14,
    fontFamily: "inherit",
    cursor: "pointer",
  });
  const sel = { ...styles.input, padding: "8px 8px", fontSize: 13.5, minWidth: 0 };
  const rowLabel = { width: 82, flexShrink: 0, fontSize: 12.5, color: text, fontWeight: 700, whiteSpace: "nowrap" };
  const barBtn = (on) => ({
    flexShrink: 0,
    width: 58,
    height: 46,
    borderRadius: 8,
    border: `1px solid ${on ? accent : line}`,
    background: on ? accent : card,
    color: on ? "#fff" : sub2,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 1,
    fontSize: 10.5,
    fontFamily: "inherit",
    cursor: "pointer",
    position: "relative",
    padding: 0,
  });

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 250, background: bg, display: "flex", flexDirection: "column", color: text }}>
      {/* 上：デッキ名と枚数 */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(env(safe-area-inset-top, 0px) + 10px) 12px 8px", borderBottom: `1px solid ${line}`, background: card }}>
        <button
          onClick={() => {
            if (window.confirm("保存せずに閉じますか？")) onClose();
          }}
          style={{ border: "none", background: "none", color: sub2, cursor: "pointer", display: "flex", padding: 4 }}
          aria-label="保存せずに閉じる"
        >
          <X size={20} />
        </button>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={isNew ? "デッキ名（例：5cコントロール）" : "デッキ名"}
          style={{ ...styles.input, flex: 1, minWidth: 0, padding: "8px 10px", fontSize: 14 }}
        />
        <b style={{ fontSize: 13, color: total === 40 ? "#3a7a3a" : total > 40 ? accent : text, flexShrink: 0 }}>{total}/40</b>
        <button
          onClick={() => onSave({ name, cards })}
          style={{ flexShrink: 0, padding: "8px 14px", borderRadius: 18, border: "none", background: accent, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
        >
          保存
        </button>
      </div>

      {/* 中：デッキ */}
      <div style={{ flex: 1, overflowY: "auto", padding: "8px 10px" }} onClick={() => setSelected(null)}>
        {cards.length > 0 && <DeckSummary list={cards} db={db} />}
        {cards.length === 0 ? (
          <div style={{ ...styles.empty, marginTop: 20 }}>
            下の検索欄にカード名を入れるか「条件」で絞り込むと、カードの一覧が下に出ます。タップするとデッキに1枚追加されます。
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(70px, 1fr))", gap: 6 }}>
            {rows.map((x) => (
              <div key={x.n} style={{ position: "relative" }} onClick={(e) => {
                e.stopPropagation();
                setSelected(selected === x.n ? null : x.n);
              }}>
                <CardImage card={x.c} name={x.n} width={70} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7", outline: selected === x.n ? `3px solid ${accent}` : "none" }} />
                <span style={{ position: "absolute", right: 2, bottom: 2, padding: "1px 6px", borderRadius: 9, background: "rgba(0,0,0,.75)", color: "#fff", fontSize: 11.5, fontWeight: 700 }}>×{x.q}</span>
                {selected === x.n && (
                  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, background: "rgba(0,0,0,.45)", borderRadius: 4 }}>
                    <div style={{ display: "flex", gap: 6 }}>
                      <button onClick={(e) => { e.stopPropagation(); sub(x.n); }} aria-label="1枚減らす" style={{ width: 30, height: 30, borderRadius: 15, border: "none", background: "#fff", color: accent, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
                        <Minus size={16} />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); add(x.n); }} aria-label="1枚増やす" style={{ width: 30, height: 30, borderRadius: 15, border: "none", background: "#fff", color: "#3a7a3a", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}>
                        <Plus size={16} />
                      </button>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); setZoom(x); }} style={{ border: "none", background: "rgba(255,255,255,.9)", borderRadius: 10, fontSize: 10.5, padding: "2px 8px", fontFamily: "inherit", cursor: "pointer" }}>
                      拡大
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          <button onClick={(e) => { e.stopPropagation(); setPasteText(deckToText(cards)); setPasteOpen((v) => !v); }} style={styles.addMatchToTournamentBtn}>
            <ClipboardPaste size={13} />
            テキストでまとめて入力
          </button>
          {cards.length > 0 && (
            <button onClick={(e) => { e.stopPropagation(); if (window.confirm("デッキを空にしますか？")) setCards([]); }} style={styles.addMatchToTournamentBtn}>
              <X size={13} />
              空にする
            </button>
          )}
        </div>
        {pasteOpen && (
          <div style={{ marginTop: 6 }} onClick={(e) => e.stopPropagation()}>
            <textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={8} placeholder={"1行に1種類\n4 終末の時計 ザ・クロック\n天災 デドダム ×4"} style={{ ...styles.input, fontSize: 12.5, resize: "vertical" }} />
            <button
              onClick={() => {
                setCards(parseDeckText(pasteText).map((x) => ({ ...x, n: (findCard(db, x.n) || x).n })));
                setPasteOpen(false);
              }}
              style={styles.addMatchToTournamentBtn}
            >
              この内容にする
            </button>
          </div>
        )}
      </div>

      {/* 下：検索結果の帯・検索バー・条件パネル */}
      <div style={{ position: "relative", borderTop: `1px solid ${line}`, background: T("#ece3cf") }}>
        {panel && (
          <div style={{ position: "absolute", left: 8, right: 8, bottom: "calc(100% + 6px)", maxHeight: "62vh", overflowY: "auto", background: card, border: `1px solid ${line}`, borderRadius: 10, boxShadow: "0 6px 24px rgba(0,0,0,.18)", padding: "14px 14px 10px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
              <span style={{ ...rowLabel, paddingTop: 8 }}>文明</span>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {["火", "水", "光", "闇", "自然", "ゼロ"].map((c) => (
                    <button key={c} onClick={() => setCivs((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]))} style={toggle(civs.includes(c))}>
                      {c}
                    </button>
                  ))}
                </div>
                <div style={{ display: "flex", gap: 14, marginTop: 8, fontSize: 13 }}>
                  {[["all", "全て"], ["multi", "多色のみ"], ["mono", "単色のみ"]].map(([v, l]) => (
                    <label key={v} style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
                      <input type="radio" name="civMode" checked={civMode === v} onChange={() => setCivMode(v)} />
                      {l}
                    </label>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }}>
              <span style={rowLabel}>カードタイプ</span>
              <select value={type} onChange={(e) => setType(e.target.value)} style={{ ...sel, flex: 1 }}>
                <option value="">選択</option>
                <option value="クリーチャー">クリーチャー（すべて）</option>
                {(db?.types || []).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <span style={rowLabel}>種族</span>
              <input value={race} onChange={(e) => setRace(e.target.value)} list="dmlog-races" placeholder="選択・入力（一部でも可）" style={{ ...sel, flex: 1 }} />
              <datalist id="dmlog-races">
                {(db?.races || []).map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <span style={rowLabel}>コスト</span>
              <select value={costMin} onChange={(e) => setCostMin(e.target.value)} style={{ ...sel, flex: 1 }}>
                <option value="" />
                {COST_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <span style={{ color: sub2 }}>〜</span>
              <select value={costMax} onChange={(e) => setCostMax(e.target.value)} style={{ ...sel, flex: 1 }}>
                <option value="" />
                {COST_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <span style={rowLabel}>パワー</span>
              <select value={powMin} onChange={(e) => setPowMin(e.target.value)} style={{ ...sel, flex: 1 }}>
                <option value="" />
                {POWER_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <span style={{ color: sub2 }}>〜</span>
              <select value={powMax} onChange={(e) => setPowMax(e.target.value)} style={{ ...sel, flex: 1 }}>
                <option value="" />
                {POWER_OPTIONS.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <span style={rowLabel}>能力・テキスト</span>
              <input value={ability} onChange={(e) => setAbility(e.target.value)} list="dmlog-abilities" placeholder="例：S・トリガー、出た時 1枚引く" style={{ ...sel, flex: 1 }} />
              <datalist id="dmlog-abilities">
                {(db?.abilities || []).map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>
            <div style={{ fontSize: 11, color: sub2, marginTop: 10, lineHeight: 1.5 }}>
              ツインパクトなどは上下それぞれで判定します。能力・テキストは、キーワード能力と効果文の両方から探します（空白で区切ると、全部の言葉を含むカード）。
              {textData.loading && "　効果文のデータを読み込み中…"}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, marginTop: 8 }}>
              <button onClick={clearAll} style={{ border: "none", background: "none", color: accent, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
                全条件クリア
              </button>
              <button onClick={() => setPanel(false)} style={{ border: "none", background: "none", color: sub2, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
                閉じる
              </button>
            </div>
          </div>
        )}

        {resultsOpen && (
          <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "8px 8px 4px", minHeight: 40 }}>
            {loading && <div style={{ fontSize: 12, color: sub2, padding: 8 }}>カードデータを読み込み中…</div>}
            {db && !active && <div style={{ fontSize: 12, color: sub2, padding: "6px 4px" }}>カード名を入れるか「条件」で絞り込むと、ここにカードが並びます</div>}
            {db && active && hits.length === 0 && <div style={{ fontSize: 12, color: sub2, padding: "6px 4px" }}>該当するカードがありません</div>}
            {hits.slice(0, limit).map((c) => {
              const n = qtyOf(c.n);
              return (
                <div key={c.n} style={{ position: "relative", flexShrink: 0 }}>
                  <CardImage card={c} width={84} onClick={() => add(c.n)} />
                  {n > 0 && (
                    <span style={{ position: "absolute", left: 3, top: 3, padding: "1px 6px", borderRadius: 9, background: accent, color: "#fff", fontSize: 11, fontWeight: 700 }}>{n}</span>
                  )}
                  <button
                    onClick={() => setZoom({ c, n: c.n })}
                    aria-label="拡大"
                    style={{ position: "absolute", right: 3, top: 3, width: 22, height: 22, borderRadius: 11, border: "none", background: "rgba(0,0,0,.6)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}
                  >
                    <Search size={12} />
                  </button>
                </div>
              );
            })}
            {hits.length > limit && (
              <button onClick={() => setLimit((v) => v + 60)} style={{ flexShrink: 0, width: 84, height: 118, borderRadius: 6, border: `1px dashed ${line}`, background: "transparent", color: sub2, fontSize: 11.5, fontFamily: "inherit", cursor: "pointer" }}>
                さらに表示
                <br />
                （残り{hits.length - limit}）
              </button>
            )}
          </div>
        )}
        {active && resultsOpen && <div style={{ fontSize: 10.5, color: sub2, padding: "0 10px" }}>{hits.length.toLocaleString()}件・タップで1枚追加</div>}

        <div style={{ display: "flex", gap: 6, alignItems: "center", padding: "6px 8px calc(env(safe-area-inset-bottom, 0px) + 8px)" }}>
          <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
            <Search size={16} color={sub2} style={{ position: "absolute", left: 10, top: 15 }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="カード名" style={{ ...styles.input, paddingLeft: 32, height: 46 }} />
          </div>
          <button onClick={() => setPanel((v) => !v)} style={barBtn(panel || condCount > 0)}>
            <SlidersHorizontal size={18} />
            条件
            {condCount > 0 && !panel && (
              <span style={{ position: "absolute", top: -6, right: -4, minWidth: 16, height: 16, borderRadius: 8, background: "#fff", color: accent, border: `1px solid ${accent}`, fontSize: 10, fontWeight: 700, lineHeight: "15px" }}>{condCount}</span>
            )}
          </button>
          <button onClick={() => setSort((SORTS[(SORTS.findIndex((s) => s[0] === sort) + 1) % SORTS.length] || SORTS[0])[0])} style={barBtn(false)}>
            <ArrowUpDown size={18} />
            {sortLabel}
          </button>
          <button
            onClick={() => {
              setPanel(false);
              setResultsOpen((v) => !v);
            }}
            style={barBtn(false)}
          >
            {resultsOpen ? <X size={18} /> : <ChevronUp size={18} />}
            {resultsOpen ? "閉じる" : "一覧"}
          </button>
        </div>
      </div>
      {zoom && <CardZoom card={zoom.c} name={zoom.n} onClose={() => setZoom(null)} />}
    </div>
  );
}
