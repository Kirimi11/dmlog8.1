// カードデータ（public/cards.json）を使う機能：カード検索・デッキリスト・キーカード記録
// cards.json はデュエル・マスターズ Wiki の各カードページから、名前・文明・コストなどの基本情報を集めたもの（効果文は cards-text.json に分けてある）。
// 1枚分の形：{ n:名前, y:よみ, x:レアリティ, c:[文明], k:コスト, t:種類, r:[種族], p:パワー, b:[ツインパクトなどの下側] }
import { otherFaceFC, faceCardFC } from "./fx/face.js";
import KwText from "./KwText.jsx";
import { EDIT_LAND_CSS } from "./ideas/editLand.js"; // 案35
import { vw as rvw, vh as rvh, at as ptAt, rectIn } from "./rotate.js"; // 12-25：対戦中の画面の向き
import React, { useDeferredValue, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { dayFix, nightOf, nightText, soulSplit } from "./fx/daytext.js";
import { typoFix } from "./fx/idx1.js"; // 12-27：書き方のゆれ
import { simIndex, similarTo } from "./similar.js";
import { PREMIUM, HALL, COMBOS, REGULATION_DATE } from "./regulation.js";
import { deckRecord } from "./ideas/deckRecord.js"; // 案21
import { DeckVers } from "./ideas/DeckVers.jsx"; // 案41
import { ZONES, FORMATS, DECK_SORTS, formatOf, autoFormat, autoFormatReason, deckZone, isMerged, civsOf, canBePartner, sortDeckRows, newRank, cleanOrder, moveInOrder, moveToInOrder, searchMode } from "./deckrules.js";
import { deckDiff, QUICK_COSTS, quickCostOn, toggleQuickCost, withPrev, deckCount } from "./deckTools.js";
import { orderLists, OrderPick, readOrder } from "./ideas/DeckOrder.jsx"; // 案22
import { KEEP_EV, isPinned, setPinned, pinSort, trashList, revive, purgeDeck, TRASH_DAYS } from "./deckKeep.js"; // デッキの固定・最近消したデッキ
import { labOn, deckOn } from "./cpuLock.js";
import { isFrPass, frRoomName } from "./friend/client.js"; // 12-27：フレンドとの部屋
import { FoldSection } from "./Fold.jsx";
import { nickNames, nickBook, NICK_EV } from "./cardNick.js"; // 12-27：覚えた呼び名で探す
import { loadTier, importTier, sampleToDeck, TIER_EVENT } from "./tierSamples.js";
import { markTwinVersions, placeTwinsAfter, twinHints, swapToTwin } from "./fx/kernel.js"; // 担当 kernel
// アプリが更新された後、開いたままの画面では古い分割ファイルが読めないことがある：そのときは1回だけページを読み直す
export function importRetry(load) {
  return load().catch((e) => {
    try {
      if (!sessionStorage.getItem("dmlog_chunk_reload")) {
        sessionStorage.setItem("dmlog_chunk_reload", "1");
        window.location.reload();
        return new Promise(() => {});
      }
    } catch (x) {}
    throw e;
  });
}
const DeckAnalysis = React.lazy(() => importRetry(() => import("./DeckAnalysis.jsx")));
// スクショ・写真からデッキを作る画面は、開いたときに読み込む（起動を軽くするため）
const CpuDeckTeach = React.lazy(() => importRetry(() => import("./CpuDeckTeach.jsx"))); // CPUへの動き方（このデッキを使う時）
const CardScanScreen = React.lazy(() => importRetry(() => import("./scan.jsx")).then((m) => ({ default: m.CardScanScreen })));
// 分けて読み込む画面を待つあいだの小さな「読み込み中」（画面の操作はふさがない）
export function LazyFallback() {
  return (
    <div role="status" style={{ position: "fixed", left: "50%", top: "45%", transform: "translateX(-50%)", zIndex: 4000, background: "rgba(43,36,24,.86)", color: "#fff", fontSize: 12, fontWeight: 700, padding: "8px 16px", borderRadius: 999, display: "flex", alignItems: "center", gap: 8, pointerEvents: "none", boxShadow: "0 4px 14px rgba(0,0,0,.25)" }}>
      <span style={{ width: 12, height: 12, border: "2px solid rgba(255,255,255,.35)", borderTopColor: "#fff", borderRadius: "50%", display: "inline-block", animation: "dmlogLazySpin .8s linear infinite" }} />
      読み込み中…
      <style>{"@keyframes dmlogLazySpin{to{transform:rotate(360deg)}}"}</style>
    </div>
  );
}
import { Search, X, Plus, Minus, ChevronDown, ChevronUp, Loader2, Copy, ClipboardPaste, Pencil, Trash2, ImageDown, ImagePlus, Share2, BookOpen, SlidersHorizontal, MoreHorizontal, Pin, PinOff, RotateCcw, ArrowUpDown, ArrowUp, ArrowDown, BarChart3, Crown, Swords, NotebookPen, GitCompareArrows, Trophy, RefreshCw } from "lucide-react";

// 配色テーマに合わせて色を差し替える関数（BattleRecord 側から渡す）
let T = (hex) => hex;
// デッキ一覧の「編集・コピー・削除」：指で押しやすい大きさ（約36px）と、見やすい色にする
const listIconBtn = (base) => ({ ...base, padding: 9, minWidth: 36, minHeight: 36, display: "inline-flex", alignItems: "center", justifyContent: "center", color: T("#a3967a") });
export function setCardTheme(fn) {
  T = fn;
}
// 2026-12-20：「デュエル」配色（形も変える）を使っているか
let GAME_ON = false;
export function setGameTheme(on) {
  GAME_ON = !!on;
}
export function isGameTheme() {
  return GAME_ON;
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
        // 文明の表記ゆれ（「火[ジョーカーズ]」「VR  水」「闇？」など120枚）を、文明の言葉だけに直す。
        // 前は《ボルシャック・モモキングNEX》などが「火のクリーチャー」「火の侵略」などの条件に合わなかった（Q&A 40241）
        list.forEach((c) => [c, ...(c.b || [])].forEach((f) => { if (f.c && f.c.some((v) => !/^(?:光|水|闇|火|自然|無色)$/.test(v))) f.c = [...new Set(f.c.map((v) => (String(v).match(/光|水|闇|火|自然|無色/) || [v])[0]))]; }));
        list.forEach((c) => {
          c._n = normCard(c.n);
          c._y = c.y ? normCard(c.y) : "";
          // 名前とよみの間に区切りを入れて、名前の終わりとよみの始まりがつながって当たらないようにする
          c._s = c._y ? `${c._n}\u0001${c._y}` : c._n;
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
        markTwinVersions(list, byName, normCard); // 担当 kernel：ツインパクトの片面と同じ名前のふつうのカードに、ツインパクト版の名前（_tw）
        // 両面カード（サイキックの覚醒・ドラグハートの龍解など）：裏の面には表の面の名前（fr）がある
        list.forEach((c) => {
          const front = c.fr && byName.get(normCard(c.fr));
          if (front && front !== c) (front._bk = front._bk || []).push(c.n);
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
          keywords: (() => {
            const m = {};
            list.forEach((c) => cardKeywords(c).forEach((k) => (m[k] = (m[k] || 0) + 1)));
            return Object.keys(m).sort((a, b) => m[b] - m[a]).map((k) => ({ k, n: m[k] }));
          })(),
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
        const faces = [];
        db.list.forEach((c) => {
          const t = map[c.n];
          if (!t) return;
          [c, ...(c.b || [])].forEach((f, i) => {
            if (t[i]) {
              const t1 = typoFix(t[i]); f.e = dayFix(c.n, t1); // 続き5：曜日で能力が変わるカード
              if (f.e !== t1) f._day = "日月火水木金土"[new Date().getDay()]; // 盤面の「○曜の能力」の印
              { const nw = nightOf(f.e); if (nw) (f._night = nw), (f.e = nightText(f.e)); } // 12-24：時刻で決まる能力（ミッチー）
              { const sp = soulSplit(f.e); if (sp) (f.e = sp.e), (f.sx = sp.sx); } // 12-24：超魂X（下の能力は自分にも・下にある時は上のクリーチャーにも）
              faces.push(f);
            }
          });
        });
        // 注釈文（かっこ書き）が省略されたキーワード能力は、他のカードに書かれている注釈文を補って全文があるものとして扱う
        textFaces = faces;
        // 「このカードは、4枚より多くデッキに入れることができる」などのカード
        manyOk = new Set();
        manyGr = new Set();
        onlyOne = new Set();
        db.list.forEach((c) =>
          [c, ...(c.b || [])].forEach((f) => {
            if (!f.e) return;
            // 中途半端の点検 25：文の1行目に紛れこんだ種族（「ハンター ビーストフォーク」など）は種族に足して文から外す
            const rl = f.e.split("\n")[0];
            if (/^ハンター(?: [ァ-ヶー・]+)+$/.test(rl)) { f.r = [...new Set([...(f.r || []), ...rl.split(" ")])]; f.e = f.e.split("\n").slice(1).join("\n"); }
            for (const m of f.e.matchAll(/(このカード|《([^》]+)》)は、?4枚(?:より多く|以上)デッキに入れ/g)) manyOk.add(m[2] ? m[2] : c.n);
            // 担当 s4：「このカードをデッキに何枚入れてもよい」「2枚より多く超GRに入れることができる」「デッキに1枚だけ入れることができる」
            if (/このカードを(?:デッキに)?何枚(?:でも)?入れてもよい|このカードはデッキに何枚でも入れ/.test(f.e)) manyOk.add(c.n);
            for (const m of f.e.matchAll(/(このカード|《([^》]+)》)は、?2枚(?:より多く|以上)超GRに入れ/g)) manyGr.add(m[2] ? m[2] : c.n);
            if (/このカードは、?デッキに1枚(?:だけ|まで)(?:しか)?入れ/.test(f.e)) onlyOne.add(c.n);
          })
        );
        learnedRem = learnReminders(faces);
        reexpandText();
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

// 公式の「よくある質問」（public/qa.json）。カードの詳細を開いたときだけ読み込む
let qaData = null;
let qaPromise = null;
export function loadQA() {
  if (qaData) return Promise.resolve(qaData);
  if (!qaPromise)
    qaPromise = fetch(`${import.meta.env.BASE_URL || "/"}qa.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((d) => (qaData = d))
      .catch((e) => {
        qaPromise = null;
        throw e;
      });
  return qaPromise;
}
// カード名（ツインパクトは「表／裏」の名前）に結びついた質問：[{ id, date, q, a, old }]
export function qaFor(name) {
  if (!qaData || !name) return [];
  return (qaData.by[name] || []).map((k) => {
    const [id, date, q, a, old] = qaData.q[k];
    return { id, date, q, a, old: !!old };
  });
}
export function useQA(enabled) {
  const [ready, setReady] = useState(!!qaData);
  useEffect(() => {
    if (!enabled || qaData) return;
    let alive = true;
    loadQA()
      .then(() => alive && setReady(true))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [enabled]);
  return ready;
}
// カードの公式Q&A（たたんでおき、開くと一覧）
export function QAList({ name, dark = true, max = 30 }) {
  const ready = useQA(!!name);
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  if (!ready) return null;
  const list = qaFor(name);
  if (!list.length) return null;
  const fg = dark ? "#fff" : T("#2b2620");
  const bg = dark ? "rgba(46,42,38,.96)" : T("#f3ecdd");
  const hit = q.trim() ? list.filter((x) => (x.q + x.a).includes(q.trim())) : list;
  return (
    <div onClick={(e) => e.stopPropagation()} style={{ alignSelf: "stretch", marginTop: 10, color: fg, fontSize: 12, lineHeight: 1.6 }}>
      <button
        onClick={() => setOpen(!open)}
        style={{ width: "100%", textAlign: "left", padding: "6px 10px", borderRadius: 6, border: "none", background: bg, color: fg, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}
      >
        {open ? "▼" : "▶"} 公式Q&A（{list.length}件）
      </button>
      {open && (
        <div style={{ marginTop: 6 }}>
          {list.length > 5 && (
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Q&Aの中を検索"
              style={{ width: "100%", boxSizing: "border-box", padding: "5px 8px", borderRadius: 6, border: "none", marginBottom: 6, fontSize: 12, fontFamily: "inherit" }}
            />
          )}
          {(all ? hit : hit.slice(0, max)).map((x) => (
            <div key={(x.old ? "o" : "") + x.id} style={{ background: bg, borderRadius: 6, padding: "6px 10px", marginBottom: 6, whiteSpace: "pre-wrap" }}>
              <div>
                <b>Q.</b> {x.q}
              </div>
              <div style={{ marginTop: 4 }}>
                <b>A.</b> {x.a}
              </div>
              <div style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>
                {x.date || ""}
                {x.old ? "（過去の質問）" : ""}
              </div>
            </div>
          ))}
          {!all && hit.length > max && (
            <button onClick={() => setAll(true)} style={{ width: "100%", padding: 6, borderRadius: 6, border: "none", background: bg, color: fg, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
              残り{hit.length - max}件を表示
            </button>
          )}
          <div style={{ fontSize: 10, opacity: 0.6 }}>出典：デュエル・マスターズ公式サイト「よくある質問」</div>
        </div>
      )}
    </div>
  );
}

// 表記ゆれをそろえる：全角半角・カタカナ/ひらがな・空白や記号の違いを無視
const NC = new Map(); // 同じ名前は1回だけ直す（対戦AIの試し打ちで何万回も呼ばれるので）
export function normCard(s) {
  const k = s || "";
  let v = NC.get(k);
  if (v === undefined) {
    if (NC.size > 40000) NC.clear();
    NC.set(k, (v = normCard0(k)));
  }
  return v;
}
function normCard0(s) {
  return (s || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s《》「」『』〈〉＜＞<>・･·•∙=＝\-‐－ー―〜~、。,.!！?？'‘’"“”〝〟´`()（）\[\]【】{}/／\\:：;；#＃&＆★☆♪…‥*＊+＋_|｜]/g, "");
}

// 検索語：空白で区切った言葉はすべて含むもの（順番は問わない）
function queryTokens(query) {
  return String(query || "")
    .split(/[\s　]+/)
    .map(normCard)
    .filter(Boolean);
}
// 文字が飛び飛びでも順番どおりに含まれているか（略称・うろ覚えの名前向け）
function subseq(hay, q) {
  let i = 0;
  for (const ch of hay) if (ch === q[i] && ++i === q.length) return true;
  return q.length === 0;
}

// 読み込み済みのカードのデータ（まだなら null）
export const cardsNow = () => cardsCache;

// 記号をのぞくと同じ名前になる別のカード（《帝王坂∞》と《帝王坂∞＜…………！＞》、《雪精 サエポヨ》と《雪精 サエポヨ。》など4組）は、記号まで見て分ける。前は片方しか引けなかった
const liteName = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/\s+/g, "");
function twinsOf(db, k) {
  if (!db.twinBy) {
    const m = (db.twinBy = new Map());
    (db.list || []).forEach((c) => { const n = c._n || normCard(c.n), o = db.byName.get(n); if (o && o !== c && o.n !== c.n && o._n === n) m.has(n) ? m.get(n).push(c) : m.set(n, [o, c]); });
  }
  return db.twinBy.get(k);
}
export function findCard(db, name) {
  if (!db || !name) return null;
  const k = normCard(name);
  const tw = twinsOf(db, k);
  if (tw) { const e = liteName(name), x = tw.find((y) => liteName(y.n) === e); if (x) return x; }
  const c = db.byName.get(k);
  return c && !(c.b && /WDフィールド/.test(c.t || "") && k !== c._n) ? c : faceOfFC(db, k) || c || cellNameOf(db, name);
}
// 「境界主クゥオーン・ゲルド／久遠の本質の光芒」のように、合体後のカードとセルを並べた書き方 → デッキに入るセルのほう
function cellNameOf(db, name) {
  const p = String(name).split(/[/／]/).map((x) => db.byName.get(normCard(x))).filter(Boolean);
  if (p.length < 2) return null;
  const cell = p.filter((c) => !isMerged(c));
  return p.some(isMerged) && cell.length === 1 ? cell[0] : p.every((c) => c === p[0]) ? p[0] : null;
}
// 全カード点検 fc：両方の面がクリーチャー（フィールド）のカードの、もう1つの面の名前（《龍波弩級戦艦 エビデックス》など）→ その面を表にしたカード
function faceOfFC(db, k) {
  if (!db.faceBy) {
    db.faceBy = new Map();
    (db.list || []).forEach((c) => { const f = c.b && otherFaceFC(c); if (f && (!db.byName.has(normCard(f.n)) || /WDフィールド/.test(c.t || ""))) db.faceBy.set(normCard(f.n), c); });
  }
  const c = db.faceBy.get(k);
  return c ? faceCardFC(c) : null;
}

// 両面カードの裏の面の名前なら、表の面の名前にする（デッキには1枚のカードとして表の名前で入れる）
export function physicalName(db, name) {
  const c = findCard(db, name);
  const front = c && ((c.fr && findCard(db, c.fr)) || (c._fc2 && c._sw));
  return front ? front.n : c ? c.n : name;
}

// 呼び名（略称）で探す：入れた言葉がまるごと、覚えた呼び名か呼び名の表にある時だけ、そのカード（cardNick.js の nickNames）
export function nickCards(db, raw) {
  if (!db) return [];
  return [...new Set(nickNames(raw).map((n) => { const c = findCard(db, n); return c && c._fc2 ? findCard(db, physicalName(db, n)) : c; }).filter(Boolean))];
}
// 書いた名前 → カードにない名前で、呼び名として1枚に決まれば正式名。ほかはそのまま
export function nickOne(db, raw) {
  if (!db || findCard(db, raw)) return raw;
  const l = nickCards(db, raw);
  return l.length === 1 ? l[0].n : raw;
}
// 覚えた呼び名が変わったら描き直す（返り値を useMemo の条件に入れる）
const onNick = (f) => {
  [NICK_EV, "storage"].forEach((e) => window.addEventListener(e, f));
  return () => [NICK_EV, "storage"].forEach((e) => window.removeEventListener(e, f));
};
export const useNickBook = () => useSyncExternalStore(onNick, nickBook, () => "");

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

// キーワード能力の「種類」：数字やコストの指定を外す（例：マナ武装4 → マナ武装、＜バズレンダ＞[無色(2)] → ＜バズレンダ＞）
export function keywordBase(a) {
  return (a || "")
    .replace(/\[.*?\]|（.*?）|\(.*?\)/g, "")
    .replace(/[+＋]?[0-9０-９]+$/, "")
    .replace(/[:：]$/, "")
    .trim();
}

function cardKeywords(c) {
  if (!c._kw) c._kw = new Set(cardFaces(c).flatMap((f) => (f.a || []).map(keywordBase)).filter(Boolean));
  return c._kw;
}

// ---------- 用語（効果文の書き方から判定） ----------
// ハンデス：相手の手札をバトルゾーン以外のゾーンへ／ランデス：相手のマナゾーンのカードを手札・墓地・山札へ／
// バウンス：相手のバトルゾーンのカードを手札へ戻す／除去：相手のバトルゾーンのカードを、行き先を問わず別のゾーンへ動かす
const T_OBJ = "(?:クリーチャー|エレメント|カード|タマシード|フィールド|オーラ|クロスギア|ブロッカー|城|ウエポン|フォートレス)";
const T_NOT = "(?!手札|マナ|シールド|墓地|山札|超次元|深淵)";
const T_TGT =
  "(?:(?:バトルゾーンにある)?相手の、?" + T_NOT + "[^。]{0,30}?" + T_OBJ +
  "|相手クリーチャー" +
  "|相手(?:プレイヤー)?は、?[^。]{0,30}?(?:自身|自分自身)の" + T_NOT + "[^。]{0,30}?" + T_OBJ +
  "|バトルゾーンにある(?!自分)[^。]{0,20}?" + T_OBJ +
  "|(?:その|それ)" + T_OBJ + "?を相手の" +
  "|相手が[^。]{0,40}?時、(?:その|それ)[^。]{0,15}?)";
const T_MOVE =
  "(?:破壊す|破壊し|手札に戻[すし]|手札に加え[させる]|マナゾーンに置[くきい]|シールド化[すし]|シールドゾーンに(?:裏向きで)?置[くきい]|山札の(?:一番)?(?:上|下)に置[くきい]|山札に(?:戻|加え)[すし]|墓地に置[くきい]|超次元ゾーンに(?:戻|置)[すしくきい]|深淵送りに[すし]|深淵ゾーンに置[くきい]|位置に横向きに刺す)";
// ハンデス：相手の手札のカードを、バトルゾーン以外のゾーン（墓地・マナ・山札・シールドなど）に置かせる
const T_HAND_MOVE =
  "(?:捨て(?:させ|る)|墓地に置[くきい]|マナゾーンに置[くきい]|山札の(?:一番)?(?:上|下)に置[くきい]|山札に(?:戻|加え)[すし]|シャッフルして山札|シールド化[すし]|シールドゾーンに(?:裏向きで)?置[くきい]|超次元ゾーンに(?:戻|置)[すしくきい]|深淵送りに[すし]|深淵ゾーンに置[くきい]|位置に横向きに刺す)";
const T_HANDES =
  "相手(?:プレイヤー)?(?:の|は、?)(?:[^。、]{0,20}?、)?(?:自身の|自分自身の)?手札(?:を|から|の中から|にある)[^。]*?(?:。(?:相手は)?(?:その中から|それを|そのカードを)[^。]*?)?" + T_HAND_MOVE;
const T_LANDES =
  "相手(?:プレイヤー)?(?:の|は、?)(?:[^。]{0,15}?)?(?:自身の|自分自身の)?マナゾーン(?:から|の|にある)[^。]*?(?:。(?:相手は)?それを[^。]*?)?(?:手札に戻[すし]|墓地に置[くきい]|山札の(?:一番)?(?:上|下)に置[くきい]|山札に(?:戻|加え)[すし]|深淵送りに[すし])";
// 山札削り：相手の山札のカードを、墓地・マナ・シールド・深淵などに置かせる、または相手にカードを引かせる（山札に戻すだけのものは除く）
const T_MILL =
  "(?:相手(?:プレイヤー)?(?:の|は、?)|(?:各|すべての|全)プレイヤーは、?|お互いに、?)(?:[^。、]{0,20}?、)?(?:自身の|自分自身の)?山札(?:の(?:一番)?上から|から|の(?:一番)?(?:上|下)の|の上の)[^。]*?(?:。(?:相手は)?(?:その中から|それを|それらを|そのカードを|残りを)[^。]*?)?(?:墓地に置[くきい]|マナゾーンに(?:タップして)?置[くきい]|シールド化[すし]|シールドゾーンに(?:裏向きで)?置[くきい]|シールド(?:ゾーン)?に加え|深淵送りに[すし]|深淵ゾーンに置[くきい]|捨て)";
const T_MILL_DRAW =
  "(?:相手(?:プレイヤー)?は、?|(?:各|すべての|全)プレイヤーは、?|お互いに、?)(?:(?!自分は)[^。]){0,30}?(?:カード|山札)?を?[0-9０-９一二三四五]?枚?(?:まで)?引(?:く|き|かせ)|相手に[^。]{0,20}?引かせ";
// サーチ：自分の山札（上から何枚か見るものも含む）からカードを手札に加える（相手の山札・引くものは除く）
const T_NOFROM = "(?:(?!墓地から|マナゾーンから|シールドを|シールドゾーンから|(?:墓地|マナゾーン|シールドゾーン)にある[^、。の]{0,12}?を)[^。])*?";
const T_SEARCH =
  "(?<!相手の|相手は自身の|相手は、自身の|相手は自分自身の)山札(?:を見|から|の上から|の中から)" + T_NOFROM + "(?:。(?:その中から|それを|それらを|そのカードを|そうしたら、?)" + T_NOFROM + "){0,2}?手札に加え";
// cip / pig：このカード自身がバトルゾーンに出た時・離れた時の能力（「他の〜が出た時」などは除く）
const T_SELF = "(?:この(?:クリーチャー|カード|タマシード|D2フィールド|DGフィールド|フィールド|クロスギア|ウエポン|フォートレス|鼓動|城|オーラ|エレメント|ドラグハート|サイキック・クリーチャー)(?:または[^。、]{0,25}?)?(?:が|を))";
const T_HEAD = "(?:^|\\n)(?:[^、。\\n：]{0,16}[：−-])?"; // 行の始め（「マナドライブ3：」などの見出しは許す）
const T_CIP_WHEN = "(?:[^。、]{0,20}?によって)?(?:バトルゾーンに)?出(?:た|した)(?:時|とき)";
const T_PIG_WHEN =
  "(?:[^。、]{0,20}?によって)?(?:破壊された|バトルゾーンを離れた|離れた|手札に戻された|マナゾーンに置かれた|墓地に置かれた|シールド化された|山札(?:の(?:一番)?(?:上|下))?に(?:戻|置か)れた)(?:時|とき)";
export const CARD_TERMS = {
  ハンデス: { desc: "相手の手札のカードをバトルゾーン以外のゾーンに置かせる", res: [T_HANDES] },
  サーチ: { desc: "自分の山札（上から見るものも含む）からカードを手札に加える", res: [T_SEARCH], noSkip: true },
  ランデス: { desc: "相手のマナゾーンのカードを手札・墓地・山札に送る", res: [T_LANDES] },
  山札削り: { desc: "相手の山札のカードを墓地・マナ・シールドなどに置かせる、または相手にカードを引かせる", res: [T_MILL, T_MILL_DRAW] },
  バウンス: { desc: "相手のバトルゾーンのカードを手札に戻す", res: [T_TGT + "[^。]{0,40}?手札に戻[すし]"] },
  除去: { desc: "相手のバトルゾーンのカードを、ゾーンを問わず別のゾーンに動かす", res: [T_TGT + "[^。]{0,40}?" + T_MOVE] },
  cip: { desc: "バトルゾーンに出た時（召喚・革命チェンジなどで出た時を含む）の能力", res: [T_SELF + "[^。]{0,25}?" + T_CIP_WHEN, T_HEAD + "(?:召喚によって|[^、。]{0,12}によって)?(?:バトルゾーンに)?出(?:た|した)(?:時|とき)"], self: true },
  pig: { desc: "破壊・バウンス・マナ送りなどでバトルゾーンを離れた時の能力", res: [T_SELF + "[^。]{0,25}?" + T_PIG_WHEN, T_HEAD + "(?:破壊された|バトルゾーンを離れた|手札に戻された|マナゾーンに置かれた)(?:時|とき)"], self: true },
};
Object.values(CARD_TERMS).forEach((t) => (t.re = t.res.map((r) => new RegExp(r, "g"))));
// 自分のカードを動かす文や「〜される時」（守りの能力）は数えない
const T_SKIP = /捨てられ|られる時|自分の|墓地から|の枚数より|バトルゾーンに(?:出|置)/;

// キーワード能力の注釈文：「ラスト・バースト（このクリーチャーが破壊された時、…）」のように書かれた行から覚える
const REMIND_LINE = /^([^（(\n、。：:]{2,30}?)\s*[（(](.+)[）)]$/;
const REMIND_FALLBACK = {
  "ラスト・バースト": "このクリーチャーが破壊された時、このカードの呪文側をコストを支払わずに唱えてもよい",
  "メガ・ラスト・バースト": "このクリーチャーが離れて、手札、マナゾーン、または墓地に置かれた時、このカードの呪文側をコストを支払わずに唱えてもよい",
};
function learnReminders(faces) {
  const count = new Map();
  for (const f of faces) {
    for (const line of f.e.split("\n")) {
      const m = REMIND_LINE.exec(line.trim());
      if (!m) continue;
      const k = keywordBase(m[1]);
      if (!k) continue;
      let c = count.get(k);
      if (!c) count.set(k, (c = new Map()));
      c.set(m[2], (c.get(m[2]) || 0) + 1);
    }
  }
  const rem = { ...REMIND_FALLBACK };
  for (const [k, c] of count) rem[k] = [...c].sort((a, b) => b[1] - a[1])[0][0];
  return rem;
}
let textFaces = [];
let manyOk = new Set();
let manyGr = new Set(); // 担当 s4：2枚より多く超GRに入れられる
let onlyOne = new Set(); // 担当 s4：デッキに1枚だけ
// 殿堂レギュレーション。アプリに入れてある一覧を使い、公式サイトから新しい一覧が取れたらそれに切り替える
const REG_CACHE = "dmlog_regulation";
let reg = { date: REGULATION_DATE, premium: PREMIUM, hall: HALL, combos: COMBOS };
try {
  const c = JSON.parse(localStorage.getItem(REG_CACHE) || "null");
  if (c && Array.isArray(c.premium) && Array.isArray(c.hall)) reg = c;
} catch {
  // ignore
}
let regMap = null;
let regPromise = null;
const regListeners = new Set();
// 公式の一覧を取りに行く（半日に1回まで）
export function refreshRegulation() {
  if (regPromise) return regPromise;
  if (reg.fetchedAt && Date.now() - reg.fetchedAt < 12 * 3600 * 1000) return Promise.resolve(reg);
  regPromise = fetch(`${import.meta.env.BASE_URL || "/"}api/regulation`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((d) => {
      if (!d || !Array.isArray(d.premium) || !Array.isArray(d.hall) || d.premium.length < 10) throw new Error("bad");
      reg = { date: d.date || "", premium: d.premium, hall: d.hall, combos: d.combos || [], fetchedAt: Date.now() };
      regMap = null;
      try {
        localStorage.setItem(REG_CACHE, JSON.stringify(reg));
      } catch {
        // ignore
      }
      regListeners.forEach((fn) => fn(reg));
      return reg;
    })
    .catch(() => reg)
    .finally(() => {
      regPromise = null;
    });
  return regPromise;
}
export function useRegulation() {
  const [v, setV] = useState(reg);
  useEffect(() => {
    regListeners.add(setV);
    refreshRegulation();
    return () => regListeners.delete(setV);
  }, []);
  return v;
}
export function regulationOf(name) {
  if (!regMap) {
    regMap = new Map();
    reg.premium.forEach((n) => regMap.set(normCard(n), "premium"));
    reg.hall.forEach((n) => regMap.set(normCard(n), "hall"));
  }
  return regMap.get(normCard(name || "")) || null;
}
// 組み合わせて入れられない相手（プレミアム殿堂コンビ）
export function comboPartners(name) {
  const k = normCard(name || "");
  return (reg.combos || []).filter((p) => p.some((x) => normCard(x) === k)).flatMap((p) => p.filter((x) => normCard(x) !== k));
}
// デッキの中身から決めたフォーマット（deckrules.js の autoFormat）。db はカードの一覧（ゾーンを見るため）
function autoOpt(db) {
  return { zoneOf: (n) => { const z = deckZone(findCard(db, n)); return z === "merged" ? "main" : z; } /* 合体後のカードは、フォーマットに関係ない */, regOf: regulationOf, combos: reg.combos || [], norm: normCard };
}
export function autoFormatOf(cards, db) {
  return autoFormat(cards, autoOpt(db));
}
export function autoFormatWhy(cards, db) {
  return autoFormatReason(cards, autoOpt(db));
}
// 既存のデッキを新しい決まりで分類し直した一覧と、変わる数（デュエパーティーはそのまま）
export function reclassDeckLists(lists, db) {
  let changed = 0;
  const next = (lists || []).map((l) => {
    if (!l || l.format === "duepa" || !Array.isArray(l.cards) || !l.cards.length) return l;
    const f = autoFormatOf(l.cards, db);
    const cur = formatOf(l.format).id;
    if (f === cur && !l.fmtManual) return l;
    if (f !== cur) changed++;
    const { fmtManual, ...rest } = l;
    void fmtManual;
    return { ...rest, format: f };
  });
  return { next, changed };
}
// デッキに入れられる上限：プレミアム殿堂は0枚、殿堂入りは1枚、ふつうは4枚。能力で4枚より多く入れられるカードは上限なし
// opt.reg === false なら殿堂の制限をかけない（殿堂ゼロ・デュエパーティー）。opt.highlander なら同名1枚まで
export function maxCopies(name, opt = {}) {
  if (opt.reg !== false) {
    const r = regulationOf(name);
    if (r === "premium") return 0;
    if (r === "hall") return 1;
  }
  if (onlyOne.has(name)) return 1; // 担当 s4
  if (manyOk.has(name)) return Infinity;
  return opt.highlander ? 1 : 4;
}
let learnedRem = { ...REMIND_FALLBACK };
// 自動で覚えた注釈文（自分で書き直したものがあればそちら）
export function keywordReminder(k) {
  const d = kwDefs && kwDefs[k];
  return (d && d.remind) || learnedRem[keywordBase(k)] || "";
}
function learnedReminderOf(k) {
  return learnedRem[keywordBase(k)] || "";
}
function reexpandText() {
  const rem = { ...learnedRem };
  if (kwDefs) for (const [k, d] of Object.entries(kwDefs)) if (d && d.remind) rem[keywordBase(k)] = d.remind;
  textFaces.forEach((f) => {
    // x はレアリティ（cards.json の値）なので上書きしない。注釈を補った効果文は xe に置く
    f.xe = expandReminders(f.e, rem);
    f._e = normCard(f.xe);
  });
}
function expandReminders(text, rem) {
  return text
    .split("\n")
    .map((line) => {
      const l = line.trim();
      if (!l || l.length > 30 || /[（(、。：:]/.test(l)) return line;
      const r = rem[keywordBase(l)];
      return r ? `${line}（${r}）` : line;
    })
    .join("\n");
}

export function termMatchesFace(f, term) {
  const t = CARD_TERMS[term];
  const text = f.xe || f.e;
  if (!t || !text) return false;
  if (t.self) {
    // 自分自身の能力：行の始めか「このクリーチャーが」で始まるものだけ（「他の〜」「相手の〜」は除く）
    return t.re.some((re) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(text))) {
        // 「このクリーチャーまたは自分の他の〜」は自分自身も含むので数える
        if (!/他の|相手の/.test(m[0]) || /^\n?この[^、。]{0,20}?または/.test(m[0])) return true;
        re.lastIndex = m.index + 1;
      }
      return false;
    });
  }
  for (const line of text.split("\n")) {
    for (const re of t.re) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(line))) {
        if (t.noSkip || !T_SKIP.test(m[0])) return true;
        re.lastIndex = m.index + 1;
      }
    }
  }
  return false;
}

// 自分で決めたキーワード：キーワード能力として持っているか、なければ能力名・効果文に含まれるか
export function kwMatches(c, k, depth = 0) {
  const race = /^種族[:：](.+)$/.exec(k);
  if (race) {
    const nr = normCard(race[1]);
    return cardFaces(c).some((f) => (f.r || []).some((r) => normCard(r).includes(nr)));
  }
  if (CARD_TERMS[k]) return cardFaces(c).some((f) => termMatchesFace(f, k));
  const words = (effectiveDefs()[k] || {}).words || [];
  if (words.length) {
    // 自分で決めた「探すことば」：どれかを含めば当てはまる（用語やキーワード能力の名前も使える）
    return (depth < 3 && words.some((w) => w !== k && kwMatches(c, w, depth + 1))) || (keywordBase(k) === k && cardKeywords(c).has(k));
  }
  if (keywordBase(k) === k && cardKeywords(c).has(k)) return true;
  const nk = normCard(k);
  if (!nk) return false;
  return cardFaces(c).some((f) => normCard((f.a || []).join(" ")).includes(nk) || (f._e || "").includes(nk));
}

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
    const raw = ability.split(/[\s　]+/).filter(Boolean);
    if (!raw.every((w) => (CARD_TERMS[w] ? termMatchesFace(f, w) : hay.includes(normCard(w))))) return false;
  }
  if (!inRange(parseInt(f.k, 10), costMin, costMax)) return false;
  if (!inRange(powerNum(f.p), powMin, powMax)) return false;
  return true;
}

export function searchCards(db, query, opts = {}) {
  if (!db) return [];
  const { civs = [], civMode = "all", type = "", race = "", ability = "", costMin = "", costMax = "", powMin = "", powMax = "", kws = [], kwMode = "and", sort = "", limit = 60, fronts = false } = opts;
  const q = normCard(query);
  const toks = queryTokens(query);
  const faceCond = { type, race, ability, costMin, costMax, powMin, powMax };
  const needFace = type || race || ability || costMin !== "" || costMax !== "" || powMin !== "" || powMax !== "";
  let out = []; // 担当 kernel：並べ替えで入れ直すので let
  const fuzzy = [];
  // 呼び名（略称）のカードは一番上に全部。ほかの条件（文明・コストなど）には合う物だけ。今までの一致はそのまま後ろに続ける
  const nick = q ? nickCards(db, query) : [];
  const nk = nick.length ? new Set(nick) : null;
  const top = new Set();
  for (const c of db.list) {
    if (fronts && c.fr) continue; // すべてのカードを並べるときは、両面カードの裏の面を出さない（表の面で1枚）
    // 名前・よみに含まれる → 区切った言葉がすべて含まれる → 文字が飛び飛びに順番どおり含まれる（略称など）
    let loose = false;
    let only = false; // 呼び名でだけ見つかった
    if (q && !c._s.includes(q) && !(toks.length > 1 && toks.every((t) => c._s.includes(t)))) {
      if (q.length >= 2 && (subseq(c._n, q) || (c._y && subseq(c._y, q)))) loose = true;
      else if (nk && nk.has(c)) only = true;
      else continue;
    }
    if (civs.length || civMode !== "all") {
      // データに混じる「自然[ジョーカーズ]」「VR  水」などの表記ゆれは、含まれる文明に直す。「ゼロ」は無色のこと
      const all = cardFaces(c).flatMap((f) => (f.c || []).flatMap((v) => (/無色|ゼロ/.test(v) ? ["無色"] : ["光", "水", "闇", "火", "自然"].filter((z) => v.includes(z)))));
      if (civs.length && !civs.every((v) => all.includes(v === "ゼロ" ? "無色" : v))) continue;
      const n = new Set(all.filter((v) => v !== "無色")).size;
      if (civMode === "multi" && n < 2) continue;
      if (civMode === "mono" && n !== 1) continue;
    }
    if (kws.length) {
      const hit = (k) => kwMatches(c, k);
      if (kwMode === "or" ? !kws.some(hit) : !kws.every(hit)) continue;
    }
    if (needFace && !cardFaces(c).some((f) => faceMatches(f, faceCond))) continue;
    if (nk && nk.has(c)) top.add(c);
    if (!only) (loose ? fuzzy : out).push(c);
  }
  // ふつうに一致するものが少ないときだけ、飛び飛びの一致を後ろに足す
  const fuzzyAdd = out.length < 20 ? fuzzy.sort((a, b) => a.n.length - b.n.length).slice(0, 40) : [];
  const costOf = (c) => {
    const k = parseInt(c.k, 10);
    return isNaN(k) ? 99 : k;
  };
  // 一致度順：名前で探しているときは近い名前から。名前を入れていないときはコスト順
  if (sort === "match" && q) {
    const sides = (c) => c.n.split("／").map(normCard).filter(Boolean);
    const rank = (c) => {
      if (c._n === q || c._y === q) return 0;
      if (sides(c).includes(q)) return 1;
      if (c._n.startsWith(q) || c._y.startsWith(q)) return 2;
      if (sides(c).some((x) => x.startsWith(q))) return 3;
      if (c._s.includes(q)) return 4;
      return 5;
    };
    out.sort((a, b) => rank(a) - rank(b) || a.n.length - b.n.length || costOf(a) - costOf(b));
  } else if (sort === "match" || sort === "cost") out.sort((a, b) => costOf(a) - costOf(b) || a.n.localeCompare(b.n, "ja"));
  else if (sort === "costDesc") out.sort((a, b) => costOf(b) - costOf(a) || a.n.localeCompare(b.n, "ja"));
  else if (sort === "power") out.sort((a, b) => (powerNum(b.p) || 0) - (powerNum(a.p) || 0) || costOf(a) - costOf(b));
  else if (sort === "name") out.sort((a, b) => (a.y || a.n).localeCompare(b.y || b.n, "ja"));
  else if (sort === "new") out.sort((a, b) => newRank(a) - newRank(b) || costOf(a) - costOf(b) || a.n.localeCompare(b.n, "ja"));
  else if (sort === "usage") {
    const u = readUsage();
    out.sort((a, b) => (u[b.n] || 0) - (u[a.n] || 0) || costOf(a) - costOf(b));
  }
  else if (q) {
    const rank = (c) => (c._n === q ? 0 : c._n.startsWith(q) || c._s.startsWith(q) ? 1 : 2);
    out.sort((a, b) => rank(a) - rank(b) || a.n.length - b.n.length);
  } else if (needFace || kws.length || civs.length || civMode !== "all") {
    out.sort((a, b) => (parseInt(a.k, 10) || 0) - (parseInt(b.k, 10) || 0));
  }
  if (fuzzyAdd.length) out.push(...fuzzyAdd);
  if (q) out = placeTwinsAfter(out); // 担当 kernel：同じ名前のツインパクト版を、ふつうのカードのすぐ後ろに並べる
  if (top.size) out = [...nick.filter((c) => top.has(c)), ...out.filter((c) => !top.has(c))];
  return limit ? out.slice(0, limit) : out;
}

// カードタイプとして選べるもの：データに混じる注釈文・カード名・パワー表記などを除く
const TYPE_WORD = /(?:クリーチャー|呪文|タマシード|クロスギア|オーラ|フィールド|城|ウエポン|フォートレス|ゴッド|キング・セル|デュエリスト|零龍星雲|零龍の儀|禁断の鼓動|デンジャラス・カード|ルール・プラス)$/;
export const isCardType = (t) => !!t && TYPE_WORD.test(t) && !/[（）()。：、\s　+]|S・トリガー/.test(t);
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

// 絵柄の選択：再録・別イラストなどの別バージョン（c.v）があるカードは、表示する絵柄を選べる。選んだ絵柄はアプリ全体で使う
const ART_KEY = "dmlog_card_art";
let artMap = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(ART_KEY) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
})();
const artSubs = new Set();
export function cardVersions(card) {
  return card && card.i ? [card.i, ...(card.v || [])] : [];
}
// そのカードで今表示する画像ID
export function artOf(card) {
  if (!card || !card.i) return null;
  const a = artMap[card.n];
  return a && card.v && card.v.includes(a) ? a : card.i;
}
// デッキの中の1枚ずつの絵柄：デッキの行 {n, q, a} の a[i] が i 枚目の画像ID（なければアプリ全体で選んだ絵柄）
export function copyArt(card, entry, i) {
  const a = entry && Array.isArray(entry.a) ? entry.a[i] : null;
  return a && cardVersions(card).includes(a) ? a : artOf(card);
}
// 保存の前に：枚数より多い分と、全部ふつうの絵柄のときの a を消す
export function cleanArts(cards) {
  return (cards || []).map((x) => {
    if (!Array.isArray(x.a)) return x;
    const a = x.a.slice(0, x.q).map((v) => v || null);
    if (a.some(Boolean)) return { ...x, a };
    const { a: _, ...rest } = x;
    return rest;
  });
}
export function setCardArt(name, img) {
  artMap = { ...artMap };
  if (img) artMap[name] = img;
  else delete artMap[name];
  try {
    localStorage.setItem(ART_KEY, JSON.stringify(artMap));
  } catch {
    // ignore
  }
  artSubs.forEach((f) => f());
}
function useCardArt() {
  return useSyncExternalStore(
    (f) => {
      artSubs.add(f);
      return () => artSubs.delete(f);
    },
    () => artMap
  );
}

// カード画像：アプリには保存せず、公式サイトの画像をその場で読み込んで表示する（c.i が公式の画像ID）
// 「p/」で始まる画像IDは、公式サイトのカードリストにまだ載っていないカードの、商品ページの先行公開画像
// （例 p/dm26rp4/precedence/01 → /wp-content/themes/dm2019/img/product/dm26rp4/precedence/01.jpg）
const DM_HOST = "https://dm.takaratomy.co.jp";
function imgPath(i) {
  return i.startsWith("p/") ? `/wp-content/themes/dm2019/img/product/${i.slice(2)}.jpg` : `/wp-content/card/cardimage/${i}.jpg`;
}
// 表示する画像ID：渡された絵柄（デッキの行の a・絵柄を選ぶ画面の候補）は、そのカードの画像（c.i と別バージョン c.v）のときだけ使う。
// 別のカードの画像ID（効果で別のカードになった・行の名前が変わった・古い a など）が来ても、別のカードの絵は出さずにそのカードのふつうの絵柄にする（2026-12-23）
export function pickArt(card, img) {
  return img && cardVersions(card).includes(img) ? img : artOf(card);
}
const artOrImg = (card, img) => pickArt(card, img); // 担当 imgretry
// 担当 imgfast：ふだんはアプリのサーバー経由（/cardimg/）で読む。サーバー（Vercel の CDN）が30日ためておき、
// 端末では public/sw.js が一度読んだ画像を保存するので、2回目からは通信しない（vercel.json の headers と対応）
export function cardImageUrl(card, img) {
  const i = pickArt(card, img);
  return i ? sameOriginImageUrl(i) : null;
}
// 公式サイトの画像URL（サーバー経由で読めなかったときの読み直し用）
function officialImageUrl(i) {
  return DM_HOST + imgPath(i);
}
// 同じオリジン経由の画像URL（キャンバスに描くデッキ画像の書き出しにも使う。vite.config.js・vercel.json の rewrites と対応）
function sameOriginImageUrl(i) {
  return i.startsWith("p/") ? `/prodimg/${i.slice(2)}.jpg` : `/cardimg/${i}.jpg`;
}
// 担当 imgfast：これから出そうなカード（デッキの中身）の画像を、手が空いたときに少しずつ先に読んでおく（同時に3枚まで）
const warmed = new Set();
export function warmCardImages(cards) {
  if (typeof window === "undefined") return;
  const urls = [];
  (cards || []).forEach((c) => {
    const u = c && c.i ? cardImageUrl(c) : null;
    if (u && !warmed.has(u)) warmed.add(u), urls.push(u);
  });
  if (!urls.length) return;
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const one = () =>
    new Promise((res) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = im.onerror = () => res();
      im.src = urls.shift();
    });
  const lane = async () => {
    while (urls.length) await one();
  };
  idle(() => [lane(), lane(), lane()], { timeout: 1500 });
}

// 横向きのカード：画像がもともと横長（D2フィールド・禁断フィールドなど）か、
// 縦長の画像に横向きで描かれている（ドラグハート・フォートレス・零龍星雲）カード
const LAND = new Map(); // 画像URL → 横長か
const landSubs = new Set();
const landSub = (f) => (landSubs.add(f), () => landSubs.delete(f));
function landCheck(url) {
  if (!url || LAND.has(url) || typeof Image === "undefined") return;
  LAND.set(url, null);
  const im = new Image();
  im.referrerPolicy = "no-referrer";
  im.onload = () => {
    LAND.set(url, im.naturalWidth > im.naturalHeight);
    landSubs.forEach((f) => f());
  };
  im.src = url;
}
export const sidewaysArt = (card) => !!card && /ドラグハート・フォートレス|零龍星雲/.test(card.t || "");
// このカードを横向きで置くか（画像を読み込んで縦横を確かめる）
export function useLandscape(card, img) {
  useCardArt();
  const url = card ? cardImageUrl(card, img) : null;
  useSyncExternalStore(landSub, () => (url ? LAND.get(url) : null));
  useEffect(() => landCheck(url), [url]);
  return !!card && (sidewaysArt(card) || (!!url && LAND.get(url) === true));
}

// wide：横向きのカードを横長の枠（幅 width・高さ width/1.4）で表示する（盤面用）。
// wide でないときは縦長の枠に、横長の画像を90度回して収める
export function CardImage({ card, name, width = 60, onClick, style, img, wide, bare /* 12-24：絵が読めない時に色の板を出さない（下に敷いた名前を見せる） */ }) {
  useCardArt();
  const [broken, setBroken] = useState(false);
  const [tries, setTries] = useState(0); // 担当 imgretry：読み込みに失敗した回数
  const url = cardImageUrl(card, img);
  useEffect(() => (setBroken(false), setTries(0)), [url]);
  // 担当 imgretry：公式サイトは一度にたくさん読むと一時的に断る（503）ので、1回の失敗で色の板にせず、
  // 読み直す（2回目はすぐ公式から直接、3回目以降は少し待って交互に印を付けて）。4回失敗したら色の板
  const src = !url || !tries ? url : tries % 2 ? officialImageUrl(artOrImg(card, img)) + (tries > 1 ? `?r=${tries}` : "") : `${url}?r=${tries}`;
  const onErr = () => {
    if (tries >= 4) return setBroken(true);
    const n = tries + 1;
    if (n === 1) return setTries((t) => (t === 0 ? 1 : t));
    setTimeout(() => setTries((t) => (t === n - 1 ? n : t)), 800 * n + Math.random() * 1200);
  };
  useSyncExternalStore(landSub, () => (url ? LAND.get(url) : null));
  const natLand = !!url && LAND.get(url) === true;
  const side = sidewaysArt(card);
  const isWide = !!wide && (natLand || side);
  const h = isWide ? Math.round(width / 1.4) : Math.round(width * 1.4);
  const civs = card && card.c && card.c.length ? card.c : ["無色"];
  if (bare && (!url || broken)) return null;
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
  // 画像を90度回して枠に収める：横長の枠に縦長の画像（フォートレス）・縦長の枠に横長の画像（フィールド）
  const turn = isWide ? (side && !natLand ? -90 : 0) : natLand ? 90 : 0;
  if (turn)
    return (
      <div onClick={onClick} style={{ width, height: h, position: "relative", overflow: "hidden", borderRadius: Math.max(3, Math.min(width, h) / 16), background: T("#ece3cf"), cursor: onClick ? "pointer" : "default", flexShrink: 0, ...style }}>
        <img
          src={src}
          alt={card.n}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={onErr}
          onLoad={(e) => { if (!LAND.has(url) || LAND.get(url) == null) { LAND.set(url, e.currentTarget.naturalWidth > e.currentTarget.naturalHeight); landSubs.forEach((f) => f()); } }}
          style={{ position: "absolute", left: "50%", top: "50%", width: h, height: width, objectFit: "cover", transform: `translate(-50%,-50%) rotate(${turn}deg)`, display: "block" }}
        />
      </div>
    );
  return (
    <img
      src={src}
      alt={card.n}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={onErr}
      onLoad={(e) => { if (!LAND.has(url) || LAND.get(url) == null) { LAND.set(url, e.currentTarget.naturalWidth > e.currentTarget.naturalHeight); landSubs.forEach((f) => f()); } }}
      onClick={onClick}
      style={{ width, height: h, objectFit: "cover", borderRadius: Math.max(3, width / 16), background: T("#ece3cf"), cursor: onClick ? "pointer" : "default", flexShrink: 0, display: "block", ...style }}
    />
  );
}

// 画像を大きく表示
// 効果文のうち日本語の部分だけ（Wiki の文には英語版の文が後ろに付いていることがある）
export function jaText(e) {
  const ls = String(e || "").split("\n");
  const i = ls.findIndex((l) => l.trim() && !/[\u3040-\u30ff\u4e00-\u9fff]/.test(l));
  return (i < 0 ? ls : ls.slice(0, i)).join("\n").trim();
}

export function CardZoom({ card, name, onClose, footer, img, note }) {
  useCardText(!!card);
  if (!card && !name) return null;
  const faces = card ? [card, ...(card.b || [])] : [];
  const hasText = faces.some((f) => f.e);
  const vw = rvw();
  return (
    <div
      onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.9)", overflowY: "auto", padding: 16, boxSizing: "border-box" }}
    >
      <div style={{ minHeight: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", maxWidth: 420, margin: "0 auto" }}>
        <CardImage card={card} name={name} img={img} width={Math.min(hasText || footer ? 260 : 320, vw - 40)} />
        <div style={{ color: "#fff", fontSize: 13, marginTop: 10, textAlign: "center" }}>
          {(card && card.n) || name}
          {card && <div style={{ fontSize: 11.5, opacity: 0.85, marginTop: 4 }}>{partLine(card)}</div>}
        </div>
        {note && <div data-zoomnote="1" style={{ alignSelf: "stretch", marginTop: 10, padding: "7px 10px", borderRadius: 8, border: "1.5px solid #ffd34d", color: "#fff", fontSize: 13, fontWeight: 700, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{note}</div>}
        {footer && (
          <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 10 }}>
            {footer}
          </div>
        )}
        {hasText && (
          <div style={{ alignSelf: "stretch", marginTop: 10, color: "#fff", fontSize: 12, lineHeight: 1.6 }}>
            {faces.map((f, i) =>
              f.e ? (
                <div key={i} style={{ background: "rgba(255,255,255,.1)", borderRadius: 6, padding: "6px 10px", marginTop: i ? 6 : 0, whiteSpace: "pre-wrap" }}>
                  {faces.length > 1 && <div style={{ fontWeight: 700, marginBottom: 2 }}>{f.n}</div>}
                  <KwText text={jaText(f.e)} />
                </div>
              ) : null
            )}
          </div>
        )}
        <QAList name={(card && card.n) || name} />
        {card && card.fr && <div style={{ color: "#fff", fontSize: 11.5, opacity: 0.85, marginTop: 6 }}>両面カード：《{card.fr}》の裏の面です</div>}
        {card && card._bk && <div style={{ color: "#fff", fontSize: 11.5, opacity: 0.85, marginTop: 6 }}>両面カード：裏の面は《{card._bk.join("》《")}》</div>}
        {card && card.v && card.v.length > 0 && <ArtPicker card={card} />}
        <div style={{ color: "#fff", fontSize: 10, opacity: 0.6, marginTop: 8 }}>画像：デュエル・マスターズ公式サイト　タップで閉じる</div>
      </div>
    </div>
  );
}

// 別バージョンの絵柄を選ぶ
function ArtPicker({ card }) {
  useCardArt();
  const cur = artOf(card);
  const vs = cardVersions(card);
  return (
    <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 10, maxWidth: "100%", textAlign: "center" }}>
      <div style={{ color: "#fff", fontSize: 11.5, marginBottom: 5 }}>絵柄を選ぶ（{vs.length}種類・アプリ全体で使われます）</div>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "2px 2px 4px", justifyContent: vs.length <= 5 ? "center" : "flex-start" }}>
        {vs.map((v) => (
          <div
            key={v}
            onClick={() => setCardArt(card.n, v === card.i ? null : v)}
            style={{ flexShrink: 0, borderRadius: 5, padding: 2, background: v === cur ? "#f0c040" : "transparent", cursor: "pointer" }}
          >
            <CardImage card={card} img={v} width={52} />
          </div>
        ))}
      </div>
    </div>
  );
}

// デッキに入れたカードの絵柄を1枚ずつ選ぶ：上で何枚目かを選び、下で絵柄を選ぶ。「残りも同じ絵柄にする」で全部そろえる
function DeckArtSheet({ card, entry, start, onSet, onClose }) {
  useCardArt();
  const [i, setI] = useState(start || 0);
  const vs = cardVersions(card);
  const cur = copyArt(card, entry, i);
  const same = Array.from({ length: entry.q }, (_, k) => copyArt(card, entry, k)).every((a) => a === cur);
  const pill = { padding: "8px 14px", borderRadius: 18, border: "none", fontSize: 13, fontFamily: "inherit", cursor: "pointer" };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 310, background: "rgba(0,0,0,.88)", overflowY: "auto", padding: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 16px) 14px 24px", boxSizing: "border-box" }}>
      <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440, margin: "0 auto", color: "#fff", textAlign: "center" }}>
        <div style={{ fontSize: 14, fontWeight: 700 }}>《{card.n}》の絵柄</div>
        <div style={{ fontSize: 11.5, opacity: 0.8, margin: "4px 0 10px" }}>変える1枚を選んでから、下の絵柄をタップ</div>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
          {Array.from({ length: entry.q }, (_, k) => (
            <div key={k} onClick={() => setI(k)} style={{ cursor: "pointer", borderRadius: 6, padding: 2, background: k === i ? "#f0c040" : "transparent" }}>
              <CardImage card={card} img={copyArt(card, entry, k)} width={66} />
              <div style={{ fontSize: 11, marginTop: 2 }}>{k + 1}枚目</div>
            </div>
          ))}
        </div>
        <div style={{ fontSize: 12, margin: "14px 0 6px" }}>{i + 1}枚目の絵柄（{vs.length}種類）</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
          {vs.map((v) => (
            <div key={v} onClick={() => onSet(i, v === artOf(card) ? null : v, false)} style={{ cursor: "pointer", borderRadius: 5, padding: 2, background: v === cur ? "#f0c040" : "transparent" }}>
              <CardImage card={card} img={v} width={58} />
            </div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 16 }}>
          {entry.q > 1 && (
            <button onClick={() => onSet(i, cur === artOf(card) ? null : cur, true)} disabled={same} style={{ ...pill, background: same ? "rgba(255,255,255,.25)" : "#f0c040", color: same ? "#ddd" : "#222", fontWeight: 700 }}>
              {same ? "全部この絵柄です" : `残りも${i + 1}枚目と同じ絵柄にする`}
            </button>
          )}
          <button onClick={onClose} style={{ ...pill, background: "rgba(255,255,255,.18)", color: "#fff" }}>
            完了
          </button>
        </div>
        <div style={{ fontSize: 10.5, opacity: 0.6, marginTop: 10 }}>ここで選んだ絵柄はこのデッキだけで使われ、保存すると残ります</div>
      </div>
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

// 似た働きのカード。押した時だけ探す。
let simMem = null;
function SimilarCards({ card, cards, styles, onPick }) {
  const { ready } = useCardText(!!card);
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const top = useRef(null), nameWas = useRef(card && card.n);
  useEffect(() => { // 似たカードを選んだら、窓のいちばん上（そのカードの説明）へ戻す
    if (nameWas.current !== (card && card.n) && top.current && top.current.parentElement) top.current.parentElement.scrollTop = 0;
    nameWas.current = card && card.n;
  }, [card && card.n]);
  useEffect(() => {
    if (!open || !ready || !card) return;
    setList(null);
    const t = setTimeout(() => {
      if (!simMem || simMem.cards !== cards) simMem = simIndex(cards);
      const by = new Map(cards.map((c) => [c.n, c]));
      setList(similarTo(simMem, card.n, 12).map((x) => by.get(x.n)).filter(Boolean));
    }, 30); // 「探しています」を先に出す
    return () => clearTimeout(t);
  }, [open, ready, card && card.n, cards]);
  if (!card || !cards || !cards.length) return null;
  return (
    <div ref={top} style={{ marginTop: 10 }}>
      <button data-similar onClick={() => setOpen((v) => !v)} aria-expanded={open} style={{ ...styles.chip, minHeight: 40, padding: "8px 14px" }}>
        {open ? "似た働きのカードを閉じる" : "似た働きのカードを見る"}
      </button>
      {open && (
        <div style={{ marginTop: 8, fontSize: 12 }}>
          {!list ? (
            "探しています…"
          ) : !list.length ? (
            "似た効果のカードは見つかりませんでした"
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
              {list.map((c) => (
                <div key={c.n} style={{ minWidth: 0 }}>
                  <CardImage card={c} width={80} onClick={() => onPick(c)} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} />
                  <div style={{ fontSize: 10, lineHeight: 1.3, marginTop: 2, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{c.n}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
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
      {card.fr && <div style={{ marginTop: 3 }}>両面カード：《{card.fr}》の裏の面です（デッキには表の面の名前で入ります）</div>}
      {card._bk && <div style={{ marginTop: 3 }}>両面カード：裏の面は《{card._bk.join("》《")}》</div>}
    </div>
  );
}

// 名前を打つと候補が出る入力欄。カードDBに無い名前（新弾など）もそのまま追加できる
// カードを入力した回数（デッキ作成やキーカードで選んだ回数）。何も入力していないとき、よく使うカードを上に出すのに使う
const USAGE_KEY = "dmlog_card_usage";
function readUsage() {
  try {
    const v = JSON.parse(localStorage.getItem(USAGE_KEY) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}
export function bumpCardUsage(names) {
  const u = readUsage();
  (Array.isArray(names) ? names : [names]).forEach((n) => n && (u[n] = (u[n] || 0) + 1));
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(u));
  } catch {
    // ignore
  }
}
// よく入力するカード（回数の多い順）。カードデータにあるものだけ
function frequentCards(db, limit) {
  if (!db) return [];
  const u = readUsage();
  return Object.keys(u)
    .sort((a, b) => u[b] - u[a])
    .map((n) => findCard(db, n))
    .filter(Boolean)
    .slice(0, limit);
}

// 新しく出たカード（カード番号の年と弾の数字が大きい順）。両面カードの裏の面は除く
function newestCards(db, limit) {
  if (!db) return [];
  if (!db._newest) {
    const key = (c) => {
      const m = /^(?:p\/)?dm(\d\d)([a-z]+)(\d+)(?:-|\/precedence\/)(\d+)/.exec(c.i || "");
      return m ? [+m[1], m[2] === "sp" || m[2] === "bd" || m[2] === "sd" ? 0 : 1, +m[3], -+m[4]] : null;
    };
    db._newest = db.list
      .filter((c) => !c.fr && key(c))
      .map((c) => [key(c), c])
      .sort((a, b) => {
        for (let i = 0; i < 4; i++) if (a[0][i] !== b[0][i]) return b[0][i] - a[0][i];
        return 0;
      })
      .map((x) => x[1]);
  }
  return db._newest.slice(0, limit);
}
// 何も入力していないときの候補：よく入力するカード → 新しいカード
function suggestCards(db, limit) {
  const freq = frequentCards(db, limit);
  const seen = new Set(freq.map((c) => c.n));
  return [...freq, ...newestCards(db, limit * 2).filter((c) => !seen.has(c.n))].slice(0, limit);
}

export function CardPicker({ styles, onPick, placeholder = "カード名・よみで検索", buttonLabel = "追加" }) {
  const { db, loading, error } = useCards(true);
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const book = useNickBook();
  const hits = useMemo(() => (q.trim() ? searchCards(db, q, { limit: 0 }) : focus ? suggestCards(db, 8) : []), [db, q, focus, book]); // eslint-disable-line react-hooks/exhaustive-deps
  const [shown, setShown] = useState(40);
  useEffect(() => setShown(40), [q]);
  const pick = (name) => {
    const n = (name || "").trim().replace(/^《|》$/g, "");
    if (!n) return;
    bumpCardUsage(n);
    onPick(n);
    setQ("");
  };
  return (
    <div>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onFocus={(e) => {
            setFocus(true);
            // 下に出る候補の一覧が画面の外に隠れないように、入力欄を上のほうへ動かす（スマホのキーボードが出たあと）
            const el = e.currentTarget;
            setTimeout(() => {
              try {
                if (document.activeElement === el) el.scrollIntoView({ block: "start", behavior: "smooth" });
              } catch {
                /* 動かせなくてもそのまま */
              }
            }, 300);
          }}
          onBlur={() => setTimeout(() => setFocus(false), 200)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!q.trim()) return;
              pick(hits[0] ? hits[0].n : q);
            }
          }}
          placeholder={loading ? "カードデータを読み込み中…" : placeholder}
          style={{ ...styles.input, flex: 1 }}
        />
        <button
          onClick={() => pick((hits.find((c) => c._n === normCard(q)) || { n: nickOne(db, q) }).n)}
          disabled={!q.trim()}
          style={{ ...styles.chip, padding: "0 12px", flexShrink: 0 }}
        >
          {buttonLabel}
        </button>
      </div>
      {error && <div style={styles.hintText}>カードデータを読み込めませんでした（{error}）。名前を直接入力して追加できます。</div>}
      {hits.length > 0 && (
        <div
          onScroll={(e) => {
            const el = e.currentTarget;
            if (hits.length > shown && el.scrollTop + el.clientHeight > el.scrollHeight - 300) setShown((v) => v + 40);
          }}
          style={{ border: `1px solid ${T("#d9cfb8")}`, borderRadius: 6, marginTop: 4, maxHeight: 320, overflowY: "auto" }}
        >
          {!q.trim() && <div style={{ fontSize: 11, color: T("#8a7a5c"), padding: "3px 10px", background: T("#ece3cf") }}>{Object.keys(readUsage()).length ? "よく入力するカード・新しいカード" : "新しいカード"}</div>}
          {q.trim() && <div style={{ fontSize: 11, color: T("#8a7a5c"), padding: "3px 10px", background: T("#ece3cf") }}>{hits.length.toLocaleString()}件</div>}
          {hits.slice(0, shown).map((c) => (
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
              onChange(parseDeckText(pasteText).map((x) => ({ ...x, n: (findCard(db, nickOne(db, x.n)) || x).n })));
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
// ---------- デッキ画像の書き出し ----------
function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapLines(ctx, text, maxW) {
  const out = [];
  let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) {
      out.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

const FONT = '"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",Meiryo,sans-serif';

// list: [{n,q}]、db: カードデータ。PNG の Blob を返す
export async function renderDeckImage(list, db, { title = "", sub = "", stack = false } = {}) {
  const rows = list
    .map((x) => ({ ...x, c: findCard(db, x.n) }))
    .sort((a, b) => (parseInt(a.c?.k, 10) || 99) - (parseInt(b.c?.k, 10) || 99) || a.n.localeCompare(b.n, "ja"));
  const civs = CIV_LIST.filter((cv) => rows.some((x) => x.c && [x.c, ...(x.c.b || [])].some((f) => (f.c || []).includes(cv))));
  const imgs = {};
  // 1枚ずつ選んだ絵柄（デッキの行の a）も使う。画像IDごとに1回だけ読む
  const artIds = [...new Set(rows.flatMap((x) => (x.c && x.c.i ? Array.from({ length: stack ? 1 : x.q }, (_, k) => copyArt(x.c, x, k)) : [])))];
  await Promise.all(artIds.map(async (id) => (imgs[id] = await loadImg(sameOriginImageUrl(id)))));

  const W = 1080, PAD = 24, COLS = 8, GAP = 6;
  const cw = Math.floor((W - PAD * 2 - GAP * (COLS - 1)) / COLS);
  const ch = Math.round((cw * 88) / 63);
  // stack：同じカードは1枚にまとめて「×4」と書く。そうでなければ1枚ずつ並べる
  // メイン・超次元・超GR・特殊のゾーンごとに分けて並べる
  const sections = ZONES.map((z) => {
    const zr = rows.filter((x) => deckZone(x.c) === z.id);
    const cards = stack ? zr.map((x) => ({ ...x, _art: x.c && x.c.i ? copyArt(x.c, x, 0) : null })) : zr.flatMap((x) => Array.from({ length: x.q }, (_, k) => ({ ...x, _art: x.c && x.c.i ? copyArt(x.c, x, k) : null })));
    const gridRows = Math.ceil(cards.length / COLS);
    return { label: `${z.label}（${zr.reduce((s, x) => s + x.q, 0)}枚）`, cards, gridH: gridRows * ch + Math.max(0, gridRows - 1) * GAP };
  }).filter((sec, i) => i === 0 || sec.cards.length);

  const cv = document.createElement("canvas");
  const ctx = cv.getContext("2d");
  ctx.font = `bold 40px ${FONT}`;
  const titleLines = wrapLines(ctx, title || "デッキリスト", W - PAD * 2 - 40);
  const headH = 40 + titleLines.length * 52 + 20 + 52 + (sub ? 40 : 0);
  const H = headH + sections.reduce((s, sec) => s + 20 + 40 + sec.gridH + 30, 0) + 60;
  cv.width = W;
  cv.height = H;

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  let y = 40;
  ctx.fillStyle = "#222";
  ctx.font = `bold 40px ${FONT}`;
  for (const ln of titleLines) {
    y += 46;
    ctx.fillText(ln, PAD + 20, y);
    y += 6;
  }
  y += 20;
  // 文明タグ（右寄せ）
  ctx.font = `bold 28px ${FONT}`;
  let x = W - PAD - 20;
  for (const c of [...civs].reverse()) {
    const tw = ctx.measureText(c).width + 36;
    x -= tw;
    ctx.fillStyle = CIV_COLOR[c] || "#999";
    roundRect(ctx, x, y, tw, 46, 8);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(c, x + 18, y + 33);
    x -= 10;
  }
  y += 52;
  if (sub) {
    ctx.font = `26px ${FONT}`;
    ctx.fillStyle = "#333";
    ctx.textAlign = "right";
    ctx.fillText(sub, W - PAD - 20, y + 30);
    ctx.textAlign = "left";
    y += 40;
  }
  for (const sec of sections) {
  y += 20;
  // 区切り線と「メインデッキ」
  ctx.font = `26px ${FONT}`;
  const label = sec.label;
  const lw = ctx.measureText(label).width;
  ctx.strokeStyle = "#ccc";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD, y);
  ctx.lineTo(W / 2 - lw / 2 - 20, y);
  ctx.moveTo(W / 2 + lw / 2 + 20, y);
  ctx.lineTo(W - PAD, y);
  ctx.stroke();
  ctx.fillStyle = "#444";
  ctx.textAlign = "center";
  ctx.fillText(label, W / 2, y + 9);
  ctx.textAlign = "left";
  y += 40;

  sec.cards.forEach((card, i) => {
    const cx = PAD + (i % COLS) * (cw + GAP);
    const cy = y + Math.floor(i / COLS) * (ch + GAP);
    const im = card._art ? imgs[card._art] : null;
    ctx.save();
    roundRect(ctx, cx, cy, cw, ch, 5);
    ctx.clip();
    if (im) {
      ctx.drawImage(im, cx, cy, cw, ch);
    } else {
      const col = card.c && card.c.c && card.c.c[0] ? CIV_COLOR[card.c.c[0]] : "#888";
      ctx.fillStyle = col || "#888";
      ctx.fillRect(cx, cy, cw, ch);
      ctx.fillStyle = "#fff";
      ctx.font = `bold 15px ${FONT}`;
      wrapLines(ctx, card.n, cw - 10).slice(0, 6).forEach((ln, j) => ctx.fillText(ln, cx + 5, cy + 22 + j * 19));
      if (card.c && card.c.k != null) {
        ctx.font = `bold 20px ${FONT}`;
        ctx.fillText(String(card.c.k), cx + 5, cy + ch - 10);
      }
    }
    ctx.restore();
    if (stack) {
      const t = `×${card.q}`;
      ctx.font = `bold 24px ${FONT}`;
      const tw = ctx.measureText(t).width + 18;
      ctx.fillStyle = "rgba(0,0,0,.78)";
      roundRect(ctx, cx + cw - tw - 4, cy + ch - 38, tw, 34, 17);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(t, cx + cw - tw + 5, cy + ch - 12);
    }
  });
  y += sec.gridH + 30;
  }
  y += 20;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillStyle = "#555";
  ctx.textAlign = "center";
  ctx.fillText("DmLog", W / 2, y);
  ctx.textAlign = "left";

  return await new Promise((res) => cv.toBlob(res, "image/png"));
}

// デッキの並べ方：「spread」＝保存画像と同じく1枚ずつ並べる、「stack」＝同じカードをまとめて×4のように書く
function readPref(key, def, ok) {
  try {
    const v = localStorage.getItem(key);
    return ok.includes(v) ? v : def;
  } catch {
    return def;
  }
}
function writePref(key, v) {
  try {
    localStorage.setItem(key, v);
  } catch {
    // ignore
  }
}
function LayoutToggle({ value, onChange, P }) {
  return (
    <div style={{ display: "flex", padding: 2, borderRadius: 14, background: P.tray }}>
      {[["stack", "×枚数でまとめる"], ["spread", "1枚ずつ並べる"]].map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} style={{ padding: "4px 10px", border: "none", borderRadius: 12, background: value === v ? P.card : "transparent", color: value === v ? P.text : P.sub, fontSize: 12, fontWeight: value === v ? 700 : 400, fontFamily: "inherit", cursor: "pointer", boxShadow: value === v ? "0 1px 2px rgba(0,0,0,.15)" : "none" }}>
          {l}
        </button>
      ))}
    </div>
  );
}

export function DeckImageButton({ list, title, style }) {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null); // {url, file}
  const [layout, setLayout] = useState(() => readPref("dmlog_deck_image_layout", "spread", ["spread", "stack"]));
  const make = async (lay = layout) => {
    setBusy(true);
    try {
      const db = await loadCards();
      const blob = await renderDeckImage(list, db, { title, stack: lay === "stack" });
      if (out) URL.revokeObjectURL(out.url);
      if (!blob) throw new Error("no blob");
      const fname = `${(title || "deck").replace(/[\\/:*?"<>|]/g, "_")}.png`;
      setOut({ url: URL.createObjectURL(blob), file: new File([blob], fname, { type: "image/png" }), fname });
    } catch (e) {
      window.alert("画像を作れませんでした。通信状態を確かめてもう一度お試しください。");
    }
    setBusy(false);
  };
  const close = () => {
    if (out) URL.revokeObjectURL(out.url);
    setOut(null);
  };
  const canShare = out && navigator.canShare && navigator.canShare({ files: [out.file] });
  const btn = { flex: 1, padding: "11px 0", borderRadius: 8, border: "none", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 };
  return (
    <>
      <button onClick={() => make()} disabled={busy || !list || list.length === 0} style={style}>
        {busy ? <Loader2 size={12} className="spin" /> : <ImageDown size={12} />}
        {busy ? "画像を作成中…" : "画像で保存"}
      </button>
      {out && (
        <div onClick={close} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.85)", display: "flex", flexDirection: "column", padding: 12, gap: 10 }}>
          <div style={{ flex: 1, overflow: "auto", display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
            <img src={out.url} alt={title} onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 540, height: "auto", borderRadius: 4 }} />
          </div>
          <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", justifyContent: "center" }}>
            <LayoutToggle
              P={{ tray: "rgba(255,255,255,.2)", card: "#fff", text: "#222", sub: "#ddd" }}
              value={layout}
              onChange={(v) => {
                if (v === layout || busy) return;
                setLayout(v);
                writePref("dmlog_deck_image_layout", v);
                make(v);
              }}
            />
          </div>
          <div style={{ color: "#ddd", fontSize: 11.5, textAlign: "center" }}>{busy ? "画像を作り直しています…" : "画像を長押しでも保存できます"}</div>
          <div onClick={(e) => e.stopPropagation()} style={{ display: "flex", gap: 8, maxWidth: 540, width: "100%", margin: "0 auto" }}>
            {canShare ? (
              <button onClick={() => navigator.share({ files: [out.file] }).catch(() => {})} style={{ ...btn, background: T("#b5402e"), color: "#fff" }}>
                <Share2 size={15} />
                保存・共有
              </button>
            ) : (
              <a href={out.url} download={out.fname} style={{ ...btn, background: T("#b5402e"), color: "#fff", textDecoration: "none" }}>
                <ImageDown size={15} />
                ダウンロード
              </a>
            )}
            <button onClick={close} style={{ ...btn, background: "#fff", color: "#333" }}>
              閉じる
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function DeckListView({ list, label, title, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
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
      <button onClick={() => setOpen((v) => !v)} style={{ ...linkBtn, fontSize: 12, textAlign: "left" }}>
        {open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
        {label || "デッキリスト"}（{total}枚）
      </button>
      {open && (
        <div>
          <DeckSummary list={list} db={db} />
          {mode === "grid" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(62px, 1fr))", gap: 6 }}>
              {rows.map((x) => (
                <div key={x.n} style={{ position: "relative" }}>
                  <CardImage card={x.c} name={x.n} img={x.c ? copyArt(x.c, x, 0) : undefined} width={62} onClick={() => setZoom(x)} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} />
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
            <DeckImageButton list={list} title={title} style={linkBtn} />
          </div>
          {zoom && <CardZoom card={zoom.c} name={zoom.n} img={zoom.c ? copyArt(zoom.c, zoom, 0) : undefined} onClose={() => setZoom(null)} />}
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

// デッキの一覧の「…」を開いた時の1行
const deckMenuBtn = () => ({ display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 10, width: "100%", minHeight: 42, padding: "8px 4px", borderRadius: 0, border: "none", borderBottom: `1px solid ${T("#ece3cf")}`, background: "transparent", color: T("#2b2620"), fontSize: 13.5, fontWeight: 600, fontFamily: "inherit", textAlign: "left", cursor: "pointer" });
function KeyCardBox({ styles, title, note, children }) {
  return (
    <section style={styles.chartCard}>
      <div style={styles.chartHeader}>
        <span style={styles.chartTitle}>{title}（{note}）</span>
      </div>
      {children}
    </section>
  );
}
export function KeyCardStatsSection({ styles, matches, fold = null }) {
  const [all, setAll] = useState(false);
  const stats = useMemo(() => keyCardStats(matches), [matches]);
  if (stats.length === 0) return null;
  const shown = all ? stats : stats.slice(0, 15);
  const Box = fold ? FoldSection : KeyCardBox;
  return (
    <Box styles={styles} title="キーカード別の成績" note="相手が使ったカード" hint={`いちばん多い：《${stats[0].name}》${stats[0].n}戦`} {...(fold || {})}>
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
    </Box>
  );
}

// デッキリスト作成：相手デッキ図鑑とは別に、デッキリストを作って保存する。できたリストは図鑑のデッキに追加できる
// mode："build"＝作成・編集（ふつう）／"solo"＝一人回しするデッキを選ぶ／"vs"＝対戦に使うデッキを選ぶ（vsPass の部屋に入る）
// 2つのデッキを比べる（コピーして直したデッキと元のデッキなど）。差のあるカードだけ並べる
function DeckCompareSheet({ base, lists, db, onClose }) {
  const P = palette();
  // 「前の保存」（このデッキを最後に保存する前の中身）も比べる相手に入れる
  const prevSave = base.prev && Array.isArray(base.prev.cards) ? { id: "__prev", name: "前の保存", cards: base.prev.cards, savedAt: base.prev.savedAt } : null;
  const others = [...(prevSave ? [prevSave] : []), ...lists.filter((l) => l.id !== base.id)];
  const [otherId, setOtherId] = useState(others.length === 1 ? others[0].id : "");
  const other = others.find((l) => l.id === otherId);
  const d = other ? deckDiff(base.cards, other.cards) : null;
  const cut = (t) => (t.length > 7 ? `${t.slice(0, 6)}…` : t);
  const col = { width: 54, flexShrink: 0, textAlign: "center", fontSize: 12.5 };
  const rowsOf = (list, side) =>
    list.map((x) => (
      <div key={x.n} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0", borderTop: `1px solid ${P.line}` }}>
        <CardImage card={findCard(db, x.n)} name={x.n} width={30} />
        <span style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.n}</span>
        <span style={{ ...col, fontWeight: side === "a" ? 700 : 400, color: side === "a" ? P.accent : P.sub }}>{x.a}枚</span>
        <span style={{ ...col, fontWeight: side === "b" ? 700 : 400, color: side === "b" ? P.accent : P.sub }}>{x.b}枚</span>
      </div>
    ));
  const head = (t, list) => {
    const n = list.reduce((s, x) => s + Math.abs(x.a - x.b), 0);
    return (
      <div style={{ fontSize: 12.5, fontWeight: 700, margin: "12px 0 4px" }}>
        {t}
        <span style={{ fontWeight: 400, color: P.sub }}>　{list.length}種類・{n}枚分</span>
      </div>
    );
  };
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,.45)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-label="デッキを比べる" style={{ width: "100%", maxWidth: 560, maxHeight: "calc(var(--vh, 1vh) * 86)", display: "flex", flexDirection: "column", background: P.bg, color: P.text, borderRadius: "14px 14px 0 0", paddingBottom: "var(--sa-bottom, env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 12px 8px", borderBottom: `1px solid ${P.line}` }}>
          <GitCompareArrows size={18} color={P.accent} />
          <b style={{ flex: 1, fontSize: 14.5 }}>デッキを比べる</b>
          <button onClick={onClose} aria-label="閉じる" style={{ border: "none", background: "none", color: P.sub, cursor: "pointer", display: "flex", padding: 6 }}>
            <X size={20} />
          </button>
        </div>
        <div style={{ overflowY: "auto", padding: "8px 14px 16px" }}>
          {!other ? (
            <>
              <div style={{ fontSize: 13, marginBottom: 8 }}>「{base.name}」と、どのデッキを比べますか？</div>
              {others.map((l) => (
                <button key={l.id} onClick={() => setOtherId(l.id)} style={{ display: "flex", width: "100%", alignItems: "center", gap: 6, padding: "11px 12px", marginBottom: 6, borderRadius: 8, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 14, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 700 }}>
                    {l.name}
                    {l.id === "__prev" && <span style={{ fontWeight: 400, fontSize: 11.5, color: P.sub }}>（直す前{l.savedAt ? `・${new Date(l.savedAt).getMonth() + 1}/${new Date(l.savedAt).getDate()}` : ""}）</span>}
                  </span>
                  <span style={{ fontSize: 11.5, color: P.sub, flexShrink: 0 }}>{(l.cards || []).reduce((s, x) => s + x.q, 0)}枚</span>
                </button>
              ))}
            </>
          ) : (
            <>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 8, fontSize: 11.5, color: P.sub }}>
                <span style={{ flex: 1 }}>
                  {others.length > 1 && (
                    <button onClick={() => setOtherId("")} style={{ padding: "5px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
                      ほかのデッキと比べる
                    </button>
                  )}
                </span>
                <span style={{ ...col, fontSize: 11, lineHeight: 1.3, wordBreak: "break-all" }}>{cut(base.name)}<br />{d.totalA}枚</span>
                <span style={{ ...col, fontSize: 11, lineHeight: 1.3, wordBreak: "break-all" }}>{cut(other.name)}<br />{d.totalB}枚</span>
              </div>
              {!d.moreA.length && !d.moreB.length ? (
                <div style={{ fontSize: 13, margin: "16px 0" }}>2つのデッキの中身は同じです。</div>
              ) : (
                <>
                  {d.moreA.length > 0 && head(`「${base.name}」のほうが多い`, d.moreA)}
                  {rowsOf(d.moreA, "a")}
                  {d.moreB.length > 0 && head(`「${other.name}」のほうが多い`, d.moreB)}
                  {rowsOf(d.moreB, "b")}
                </>
              )}
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 12 }}>同じ枚数のカード：{d.same}種類（ここには出していません）</div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function DeckBuilder({ styles, lists, onSave, deckProfiles, onAttach, matches, mode = "build", vsPass = "", onVsRecord = null, onExit = null }) {
  const pickMode = mode === "solo" || mode === "vs" || mode === "cpu";
  // 効果文（大きい）は、デッキの画面を開いたら手が空いたときに先読みする（一人回し・対戦・カードの詳細がすぐ開くように）
  useEffect(() => {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1200));
    const id = idle(() => loadCardText().catch(() => {}), { timeout: 5000 });
    return () => (window.cancelIdleCallback && window.requestIdleCallback ? window.cancelIdleCallback(id) : clearTimeout(id));
  }, []);
  // 一人回し・対戦・CPUと対戦を開いたら、デッキを選んでいる間に対戦の画面を読み始める（選んだらすぐ開くように）
  useEffect(() => {
    if (!pickMode) return;
    import("./DeckAnalysis.jsx").catch(() => {});
    import("./SoloPlay.jsx").catch(() => {});
  }, [pickMode]);
  const [editing, setEditing] = useState(null); // { id, name, cards }
  const [scanning, setScanning] = useState(false);
  const [attachFor, setAttachFor] = useState(null); // list id
  const [compareFor, setCompareFor] = useState(null); // 比べるシートを開いているデッキ
  const [attachTarget, setAttachTarget] = useState("");
  const [attachName, setAttachName] = useState("");
  const [msg, setMsg] = useState("");
  const [findQ, setFindQ] = useState("");
  const [findFmt, setFindFmt] = useState("");
  const [moreFor, setMoreFor] = useState(null); // 「…」を開いているデッキの id
  const [soloFor, setSoloFor] = useState(null); // 一人回しを開いているデッキの id
  const [teachFor, setTeachFor] = useState(null); // 「CPUへの動き方」を開いているデッキの id（実験機能を開いた端末だけ）
  const [roomEdit, setRoomEdit] = useState(null); // 対戦の待合画面から開いたデッキの編集（一人回し・対戦を閉じずに上に重ねる）
  // 今週の Tier1〜2 のサンプル（デッキ機能を開いた端末ぜんぶ。src/tierSamples.js）。自分のデッキ（lists）とは別に置き、デッキ選びでは後ろに足す
  const [tier, setTier] = useState(() => (deckOn() ? loadTier() : { week: "", decks: [] }));
  const [tierBusy, setTierBusy] = useState(false);
  const [tierOpen, setTierOpen] = useState(true);
  useEffect(() => {
    const on = () => setTier(deckOn() ? loadTier() : { week: "", decks: [] });
    window.addEventListener(TIER_EVENT, on);
    return () => window.removeEventListener(TIER_EVENT, on);
  }, []);
  const samples = tier.decks;
  // 外部（DUEL HUB の CS 結果）のサンプルは、自分のデッキの下ではなく「サンプルリスト」のタブで見る
  const sampleTabOn = deckOn() && (samples.length > 0 || !pickMode);
  const [listTab, setListTab] = useState("mine");
  // 固定したデッキは、固定した順に先頭へ（見せる順だけ。保存している順は変えない）。デッキ選び（一人回し・対戦・CPU対戦）も同じ順
  const [keepV, setKeepV] = useState(0);
  useEffect(() => {
    const on = () => setKeepV((v) => v + 1);
    window.addEventListener(KEEP_EV, on);
    return () => window.removeEventListener(KEEP_EV, on);
  }, []);
  const [listOrder, setListOrder] = useState(readOrder); // 案22
  const pinned = useMemo(() => pinSort(lists), [lists, keepV]); // eslint-disable-line react-hooks/exhaustive-deps
  const allLists = useMemo(() => (samples.length ? [...pinned, ...samples] : pinned), [pinned, samples]);
  const isSample = (id) => samples.some((x) => x.id === id);
  // CPUと対戦：先にデッキを選ばず、すぐCPUを選ぶ画面へ（自分のデッキは対戦の待合画面で選ぶ）。前にCPU対戦で使ったデッキ、なければ一覧の最初
  const cpuAuto = useRef(false);
  useEffect(() => {
    if (mode !== "cpu" || cpuAuto.current || soloFor || !allLists.length) return;
    cpuAuto.current = true;
    let last = "";
    try {
      last = localStorage.getItem("dmlog_cpu_mydeck") || "";
    } catch {
      last = "";
    }
    setSoloFor((allLists.find((l) => l.id === last) || allLists[0]).id);
  }, [mode, allLists, soloFor]);
  const pickSolo = (id) => {
    setSoloFor(id);
    if (mode === "cpu")
      try {
        localStorage.setItem("dmlog_cpu_mydeck", id);
      } catch {
        /* 覚えられなくてもよい */
      }
  };
  const { db } = useCards(true);
  const flash = (t) => {
    setMsg(t);
    setTimeout(() => setMsg(""), 2200);
  };
  const smallBtn = { ...styles.addMatchToTournamentBtn, marginTop: 0 };

  // 保存したデッキの絞り込み：デッキ名・カード名（よみも）・フォーマット
  const book = useNickBook();
  const shown = useMemo(() => {
    const q = normCard(findQ.trim());
    const nick = q ? nickCards(db, findQ) : []; // 呼び名（略称）のカード
    return orderLists(pinned, listOrder, isPinned, matches)
      .filter((l) => !findFmt || formatOf(l.format).id === findFmt)
      .map((l) => {
        if (!q) return { l, hitCards: [] };
        const hitCards = (l.cards || []).filter((x) => {
          if (normCard(x.n).includes(q)) return true;
          const c = findCard(db, x.n);
          return !!(c && ((c._s && c._s.includes(q)) || nick.includes(c)));
        });
        if (!normCard(l.name || "").includes(q) && !normCard(l.memo || "").includes(q) && hitCards.length === 0) return null;
        return { l, hitCards };
      })
      .filter(Boolean);
  }, [pinned, findQ, findFmt, db, listOrder, matches, book]); // eslint-disable-line react-hooks/exhaustive-deps

  const newId = () => `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  if (scanning) {
    return (
      <React.Suspense fallback={<LazyFallback />}>
      <CardScanScreen
        styles={styles}
        onClose={() => setScanning(false)}
        onDone={(cards) => {
          setScanning(false);
          setEditing({ id: newId(), name: "", cards });
        }}
      />
      </React.Suspense>
    );
  }
  if (editing) {
    return (
      <DeckEditorScreen
        styles={styles}
        initial={editing}
        isNew={!lists.some((l) => l.id === editing.id)}
        onClose={() => setEditing(null)}
        onSave={({ name, cards, format, fmtManual, starters, partner, memo, order }) => {
          const entry = withPrev(lists.find((l) => l.id === editing.id), { id: editing.id, name: (name || "").trim() || "名前のないデッキ", cards, format, ...(fmtManual ? { fmtManual: true } : {}), starters, partner, ...(memo ? { memo } : {}), ...(order && order.length ? { order } : {}), updatedAt: new Date().toISOString() });
          const exists = lists.some((l) => l.id === editing.id);
          if (!exists && !deckCount(entry)) {
            // カードが1枚もない新しいデッキは残さない（前からあるデッキは、空にしても残す）
            setEditing(null);
            flash("カードが入っていないので、保存しませんでした");
            return;
          }
          onSave(exists ? lists.map((l) => (l.id === editing.id ? entry : l)) : [entry, ...lists]);
          setEditing(null);
          flash(`「${entry.name}」を保存しました`);
        }}
      />
    );
  }

  const soloList = soloFor && allLists.find((l) => l.id === soloFor);
  // CPUと対戦：デッキの一覧は出さない（CPUの画面が出るまで「読み込み中」だけ。カードや画面の読み込み待ちの間に一覧が一瞬見えないように）
  const cpuWait = mode === "cpu" && allLists.length > 0;
  return (
    <section style={{ ...styles.calendarCard, borderTop: `1px solid ${T("#d9cfb8")}`, borderRadius: 4 }}>
      {soloList && db && (
        <React.Suspense fallback={<LazyFallback />}>
          <DeckAnalysis
            rows={(soloList.cards || []).map((x) => ({ ...x, c: findCard(db, x.n) }))}
            starters={soloList.starters || []}
            setStarters={(fn) => {
              const cur = soloList.starters || [];
              const next = typeof fn === "function" ? fn(cur) : fn;
              onSave(lists.map((l) => (l.id === soloList.id ? { ...l, starters: next } : l)));
            }}
            initialTab="solo"
            vsPass={mode === "vs" ? vsPass : ""}
            cpuStart={mode === "cpu"}
            styles={styles}
            onRecord={onVsRecord ? (r) => onVsRecord({ ...r, list: allLists.find((l) => l.id === r.deckId) || soloList }) : null}
            deckId={soloList.id}
            deckChoices={
              mode === "vs" || mode === "cpu"
                ? allLists.map((l) => ({
                    id: l.id,
                    name: l.name || "名前のないデッキ",
                    total: (l.cards || []).reduce((n, x) => n + x.q, 0),
                    main: (l.cards || []).filter((x) => deckZone(findCard(db, x.n)) === "main").reduce((n, x) => n + x.q, 0),
                    preview: [...(l.cards || [])].sort((a, b) => b.q - a.q).slice(0, 3),
                  }))
                : null
            }
            onPickDeck={mode === "vs" || mode === "cpu" ? pickSolo : null}
            deckVer={soloList.updatedAt || ""}
            onEditDeck={
              mode === "vs" || mode === "cpu"
                ? (id) => {
                    const l = allLists.find((x) => x.id === id);
                    // サンプルを直すときは、自分のデッキとしてコピーを作る（サンプル自体は毎週更新される）
                    if (l && l.sample) setRoomEdit({ ...sampleToDeck(l, {}, newId), fromSample: true });
                    else if (l) setRoomEdit({ id: l.id, name: l.name, cards: l.cards || [], format: l.format, fmtManual: !!l.fmtManual, starters: l.starters, partner: l.partner, memo: l.memo || "", order: l.order || [] });
                  }
                : null
            }
            title={soloList.name || "デッキ"}
            onClose={() => {
              setSoloFor(null);
              // CPUと対戦はデッキの一覧を出さないので、閉じたらデッキの画面（はじめ）にもどる
              if (mode === "cpu" && onExit) onExit();
            }}
          />
        </React.Suspense>
      )}
      {compareFor && <DeckCompareSheet base={compareFor} lists={lists} db={db} onClose={() => setCompareFor(null)} />}
      {roomEdit && (
        <DeckEditorScreen
          styles={styles}
          z={400}
          initial={roomEdit}
          isNew={!!roomEdit.fromSample}
          onClose={() => setRoomEdit(null)}
          onSave={({ name, cards, format, fmtManual, starters, partner, memo, order }) => {
            const entry = withPrev(lists.find((l) => l.id === roomEdit.id), { id: roomEdit.id, name: (name || "").trim() || "名前のないデッキ", cards, format, ...(fmtManual ? { fmtManual: true } : {}), starters, partner, ...(memo ? { memo } : {}), ...(order && order.length ? { order } : {}), updatedAt: new Date().toISOString() });
            if (roomEdit.fromSample && !deckCount(entry)) {
              setRoomEdit(null);
              flash("カードが入っていないので、保存しませんでした");
              return;
            }
            if (roomEdit.fromSample) {
              onSave([entry, ...lists]);
              pickSolo(entry.id);
            } else onSave(lists.map((l) => (l.id === roomEdit.id ? entry : l)));
            setRoomEdit(null);
          }}
        />
      )}
      {cpuWait ? (
        <div role="status" style={{ padding: "40px 0", textAlign: "center", fontSize: 13, color: T("#8a7a5c") }}>
          CPUと対戦の画面を開いています…
        </div>
      ) : (<>
      {pickMode && (
        <div style={{ ...styles.deckDbHeader, display: "block" }}>
          <span style={styles.deckDbTitle}>{mode === "vs" ? "対戦に使うデッキを選ぶ" : mode === "cpu" ? "CPUと対戦する自分のデッキを選ぶ" : "一人回しするデッキを選ぶ"}</span>
          {mode === "cpu" && <div style={{ fontSize: 11.5, color: T("#8a7a5c"), marginTop: 4 }}>{allLists.length ? "次の画面から対戦の待合画面に進み、使うデッキを変えられます" : "まずデッキを作ってください（「デッキ作成」から）"}</div>}
          {mode === "vs" && <div style={{ fontSize: 11.5, color: T("#8a7a5c"), marginTop: 4 }}>{isFrPass(vsPass) ? `「${frRoomName(vsPass) || "フレンド"}」さんとの部屋に入ります` : `合言葉「${vsPass}」の部屋に入ります`}</div>}
        </div>
      )}
      {!pickMode && (<>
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
      <button
        onClick={() => setScanning(true)}
        style={{ width: "100%", padding: "10px 0", marginBottom: 10, borderRadius: 8, border: `1.5px dashed ${T("#d8cfb8")}`, background: "transparent", color: T("#5a4e38"), fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
      >
        <ImagePlus size={15} />
        スクショ・写真から作る
      </button>
      </>)}
      {msg && <div style={{ fontSize: 12, color: T("#3a7a3a"), marginBottom: 6 }}>{msg}</div>}
      {sampleTabOn && (
        <div role="tablist" style={{ display: "flex", gap: 0, marginBottom: 10, borderRadius: 8, overflow: "hidden", border: `1px solid ${T("#d8cfb8")}` }}>
          {[["mine", `自分のデッキ（${lists.length}）`], ["sample", `サンプルリスト（${samples.length}）`]].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={listTab === id} onClick={() => setListTab(id)} style={{ flex: 1, padding: "9px 0", border: "none", background: listTab === id ? T("#b5432e") : "transparent", color: listTab === id ? "#fff" : T("#5a4e38"), fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
              {label}
            </button>
          ))}
        </div>
      )}
      {listTab !== "sample" && (<>
      {lists.length > 0 && (
        <div style={{ marginBottom: 10 }}>
          <div style={{ position: "relative" }}>
            <Search size={14} color={T("#a89c80")} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
            <input
              value={findQ}
              onChange={(e) => setFindQ(e.target.value)}
              placeholder="デッキ名・カード名・メモで探す"
              style={{ ...styles.input, width: "100%", boxSizing: "border-box", paddingLeft: 30 }}
            />
          </div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 6 }}>
            {[["", "すべて"], ...FORMATS.map((x) => [x.id, x.label])].map(([id, label]) => (
              <button key={id || "all"} onClick={() => setFindFmt(id)} style={{ ...styles.chip, ...(findFmt === id ? { background: T("#b5432e"), color: "#fff", border: `1px solid ${T("#b5432e")}` /* 担当 ui6：borderColor だと選び直した時に枠の色が消える */ } : {}) }}>
                {label}
              </button>
            ))}
            {lists.length > 3 && <OrderPick value={listOrder} onChange={setListOrder} style={{ ...styles.chip, marginLeft: "auto", height: 32, color: T("#2b2620") }} />}
          </div>
          {(findQ.trim() || findFmt) && <div style={{ fontSize: 11.5, color: T("#8a7a5c"), marginTop: 6 }}>{shown.length}件／{lists.length}件</div>}
        </div>
      )}
      {lists.length > 0 && shown.length === 0 && <div style={styles.empty}>条件に合うデッキがありません</div>}
      {lists.length === 0 ? (
        <div style={styles.empty}>
          {pickMode ? (samples.length ? "自分のデッキはまだありません。上の「サンプルリスト」のタブからも選べます。" : "まだデッキリストがありません。「デッキ作成」から作ってください。") : <>まだデッキリストがありません。「新しく作る」からカードを選んでリストを作り、できたリストは相手デッキ図鑑のデッキに追加できます。</>}
        </div>
      ) : (
        shown.map(({ l, hitCards }) => {
          const total = (l.cards || []).reduce((s, x) => s + x.q, 0);
          const attached = (deckProfiles || []).filter((p) => p.deckListId === l.id).map((p) => p.deckType);
          const used = (matches || []).filter((m) => m.myDeckList && m.myDeckList.id === l.id);
          const uw = used.filter((m) => m.result === "win").length;
          const ul = used.filter((m) => m.result === "lose").length;
          const preview = [...(l.cards || [])]
            .map((x) => ({ ...x, c: findCard(db, x.n) }))
            .sort((a, b) => b.q - a.q)
            .slice(0, 6);
          return (
            <div key={l.id} style={{ ...styles.profileCard, marginBottom: 8 }}>
              <div style={{ ...styles.profileCardTop, flexWrap: "wrap" }}>{/* 狭い画面ではボタンを次の行へ（カードの外にはみ出さない） */}
                <span style={{ ...styles.profileDeckName, flex: "1 1 0" }}>
                  {isPinned(l.id) && <Pin size={13} role="img" aria-label="固定中" color={T("#b5432e")} fill={T("#b5432e")} style={{ marginRight: 5, verticalAlign: "-1px" }} />}
                  {l.name}
                  <span style={{ fontSize: 11, color: T("#a89c80"), fontWeight: 400 }}>　{total}枚</span>
                  <span style={{ marginLeft: 6, padding: "1px 6px", borderRadius: 8, background: T("#ece3cf"), color: T("#7a6f5d"), fontSize: 10.5, fontWeight: 700, verticalAlign: "middle", display: "inline-block", whiteSpace: "nowrap" }}>{formatOf(l.format).label}</span>
                  {(() => {
                    const r = deckRecord(l, matches);
                    return r.n ? <span style={{ display: "block", fontSize: 12, color: T("#7a6f5d"), fontWeight: 400, marginTop: 2 }}>記録 {r.n}戦 {r.w}勝{r.l}敗{r.r != null && <b style={{ color: T("#2b2620") }}>　勝率{r.r}%</b>}</span> : null;
                  })()}
                  {hitCards.length > 0 && (
                    <span style={{ display: "block", fontSize: 11, color: T("#b5432e"), fontWeight: 400 }}>
                      {hitCards.slice(0, 3).map((x) => `《${x.n}》${x.q}枚`).join("・")}
                      {hitCards.length > 3 ? ` ほか${hitCards.length - 3}種` : ""}
                    </span>
                  )}
                </span>
                {!pickMode && (
                  <button onClick={() => setMoreFor(moreFor === l.id ? null : l.id)} aria-expanded={moreFor === l.id} aria-label={`「${l.name}」のほかの操作`} style={{ ...listIconBtn(styles.editBtn), margin: "-6px -6px 0 auto" }}>
                    <MoreHorizontal size={20} strokeWidth={2} />
                  </button>
                )}
              </div>
              {l.memo && (
                <div style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", fontSize: 12, color: T("#7a6f5d"), marginTop: 2, whiteSpace: "pre-wrap", lineHeight: 1.45 }}>
                  メモ：{l.memo}
                </div>
              )}
              {preview.length > 0 && (
                <div style={{ display: "flex", gap: 4, margin: "6px 0", overflow: "hidden" }}>
                  {preview.map((x) => (
                    <CardImage key={x.n} card={x.c} name={x.n} width={40} />
                  ))}
                </div>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 2 }}>
                {pickMode ? (
                <button
                  onClick={() => setSoloFor(l.id)}
                  style={{ flex: 1, padding: "11px 0", borderRadius: 8, border: "none", background: T("#b5432e"), color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
                >
                  {mode === "vs" || mode === "cpu" ? <Swords size={15} /> : <BarChart3 size={15} />}
                  {mode === "vs" ? "このデッキで対戦する" : mode === "cpu" ? "このデッキでCPUと対戦" : "このデッキで一人回し"}
                </button>
                ) : (<>
                <button
                  onClick={() => setSoloFor(l.id)}
                  style={{ flex: "1 1 110px", padding: "8px 0", borderRadius: 6, border: "none", background: T("#b5432e"), color: "#fff", fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, whiteSpace: "nowrap" }}
                >
                  <BarChart3 size={14} />
                  一人回し・分析
                </button>
                <button
                  onClick={() => setEditing({ id: l.id, name: l.name, cards: l.cards || [], format: l.format, fmtManual: !!l.fmtManual, starters: l.starters, partner: l.partner, memo: l.memo || "", order: l.order || [] })}
                  style={{ flex: "1 1 80px", padding: "8px 0", borderRadius: 6, border: `1px solid ${T("#d8cfb8")}`, background: "transparent", color: T("#5a4e38"), fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, whiteSpace: "nowrap" }}
                >
                  <Pencil size={14} />
                  直す
                </button>
                </>)}
              </div>
              {!pickMode && <DeckVers list={l} matches={matches} T={T} style={{ marginTop: 4 }} />}
              {!pickMode && moreFor === l.id && (
              <div style={{ marginTop: 6, borderTop: `1px solid ${T("#ece3cf")}` }}>
                <button onClick={() => (setPinned(l.id, !isPinned(l.id)), setMoreFor(null), flash(isPinned(l.id) ? `「${l.name}」を上に固定しました` : `「${l.name}」の固定を外しました`))} style={deckMenuBtn()}>
                  {isPinned(l.id) ? <><PinOff size={16} />固定を外す</> : <><Pin size={16} />上に固定</>}
                </button>
                {/* このデッキをコピーして新しいデッキを作る（元のデッキは変えない。保存するまで一覧には入らない） */}
                <button onClick={() => setEditing({ id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name: `${l.name}のコピー`, cards: (l.cards || []).map((x) => ({ ...x })), format: l.format, fmtManual: !!l.fmtManual, starters: l.starters, partner: l.partner, memo: l.memo || "", order: [...(l.order || [])] })} style={deckMenuBtn()}>
                  <Copy size={16} />コピーを作る
                </button>
                {(lists.length > 1 || l.prev) && (
                  <button onClick={() => setCompareFor(l)} style={deckMenuBtn()}>
                    <GitCompareArrows size={16} />ほかのデッキと比べる
                  </button>
                )}
                <DeckImageButton list={l.cards} title={l.name} style={deckMenuBtn()} />
              {!pickMode && labOn() && (l.cards || []).length > 0 && (
                <div style={{ marginTop: 4 }}>
                  <button
                    onClick={() => setTeachFor(teachFor === l.id ? null : l.id)}
                    aria-expanded={teachFor === l.id}
                    style={deckMenuBtn()}
                  >
                    <NotebookPen size={14} />
                    CPUへの動き方（このデッキ用）
                    {teachFor === l.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {teachFor === l.id && (
                    <React.Suspense fallback={<div style={{ fontSize: 12, color: T("#8a7a5c"), padding: 6 }}>読み込み中…</div>}>
                      <CpuDeckTeach P={palette()} names={(l.cards || []).map((x) => x.n)} findC={(n) => findCard(db, n)} db={db} deck={{ name: l.name, archetype: l.archetype }} />
                    </React.Suspense>
                  )}
                </div>
              )}
              <DeckListView list={l.cards} title={l.name} />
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
                  style={deckMenuBtn()}
                >
                  <BookOpen size={16} />
                  相手デッキ図鑑に追加
                </button>
              )}
                <button
                  onClick={() => {
                    if (window.confirm(`「${l.name}」を削除しますか？（${TRASH_DAYS}日間は、一覧の一番下の「最近消したデッキ」から戻せます）`)) onSave(lists.filter((x) => x.id !== l.id));
                  }}
                  style={{ ...deckMenuBtn(), color: "#e2603f" }}
                >
                  <Trash2 size={16} />このデッキを削除
                </button>
              </div>
              )}
              {!pickMode && <>
              {attached.length > 0 && <div style={styles.profileFinish}>図鑑に追加済み：{attached.join("、")}</div>}
              {used.length > 0 && (
                <div style={styles.profileFinish}>
                  このリストでの対戦：{used.length}戦 {uw}勝{ul}敗{uw + ul ? `（勝率${Math.round((uw / (uw + ul)) * 100)}%）` : ""}
                </div>
              )}
              </>}
            </div>
          );
        })
      )}
      {!pickMode && (
        <TrashSection
          ver={keepV}
          styles={styles}
          lists={lists}
          onBack={(x) => {
            onSave([...revive([x.d]), ...lists]);
            flash(`「${x.d.name || "デッキ"}」を一覧に戻しました`);
          }}
        />
      )}
      </>)}
      {sampleTabOn && listTab === "sample" && (
        <TierSampleSection
          styles={styles}
          tier={tier}
          db={db}
          pickMode={pickMode}
          mode={mode}
          open={tierOpen}
          setOpen={setTierOpen}
          busy={tierBusy}
          onPick={(id) => (pickMode ? pickSolo(id) : setSoloFor(id))}
          onCopy={(s) => setEditing(sampleToDeck(s, {}, newId))}
          onReload={async () => {
            setTierBusy(true);
            const r = await importTier({ force: true });
            setTierBusy(false);
            flash(r.ok ? `Tier1〜2のサンプルを${r.count}件取り込みました` : `取り込めませんでした：${r.reason}`);
          }}
        />
      )}
      </>)}
    </section>
  );
}

// 最近消したデッキ（2026-12-26 ユーザー指示）：一覧の一番下に小さく。30日は「元に戻す」で戻せる。なければ何も出さない
function TrashSection({ styles, lists, onBack }) {
  const [open, setOpen] = useState(false);
  const items = trashList(lists);
  if (!items.length) return null;
  const b = { ...styles.chip, padding: "8px 12px", fontSize: 12.5, flexShrink: 0 };
  return (
    <div style={{ marginTop: 14 }}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ display: "flex", alignItems: "center", gap: 5, minHeight: 40, background: "transparent", border: "none", padding: "6px 2px", color: T("#8a7a5c"), fontSize: 12.5, fontFamily: "inherit", cursor: "pointer" }}>
        <Trash2 size={14} />最近消したデッキ（{items.length}）{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {open && (
        <div>
          <div style={{ fontSize: 11.5, color: T("#8a7a5c"), margin: "0 2px 4px" }}>消してから{TRASH_DAYS}日たつと、ここからも消えます。</div>
          {items.map((x) => (
            <div key={x.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, padding: "8px 2px", borderTop: `1px solid ${T("#ece3cf")}` }}>
              <span style={{ flex: "1 1 120px", minWidth: 0, fontSize: 13, fontWeight: 700, overflowWrap: "anywhere" }}>
                {x.d.name || "名前のないデッキ"}
                <span style={{ display: "block", fontSize: 11, fontWeight: 400, color: T("#8a7a5c") }}>{deckCount(x.d)}枚・あと{x.left}日</span>
              </span>
              <button onClick={() => onBack(x)} style={{ ...b, ...styles.chipActive, display: "inline-flex", alignItems: "center", gap: 4 }}>
                <RotateCcw size={13} />元に戻す
              </button>
              <button onClick={() => window.confirm(`「${x.d.name || "デッキ"}」を完全に消しますか？もう戻せません。`) && purgeDeck(x.id)} style={b}>完全に消す</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// 今週の Tier1〜2 のサンプル（デッキ機能を開いた端末ぜんぶ）：自分のデッキの下に別のまとまりで出す。
// 直したいときは「自分のデッキとして保存」でコピーを作る（サンプル自体は毎週新しいリストに置きかわる）
function TierSampleSection({ styles, tier, db, pickMode, mode, open, setOpen, busy, onPick, onCopy, onReload }) {
  const samples = tier.decks || [];
  const src = tier.source || {};
  const btn = { flex: "1 1 110px", padding: "8px 0", borderRadius: 6, fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, whiteSpace: "nowrap" };
  return (
    <div data-testid="tier-samples">
      <button onClick={() => setOpen(!open)} aria-expanded={open} style={{ width: "100%", display: "flex", alignItems: "center", gap: 6, background: "transparent", border: "none", padding: "2px 0", fontFamily: "inherit", cursor: "pointer", color: T("#5a4e38") }}>
        <Trophy size={15} color={T("#b5432e")} />
        <span style={{ fontSize: 14, fontWeight: 800, flex: 1, textAlign: "left" }}>サンプル（今週のTier1〜2・オリジナル）</span>
        <span style={{ fontSize: 11.5, color: T("#8a7a5c") }}>{samples.length}件</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>
      {open && (
        <>
          <div style={{ fontSize: 11.5, color: T("#8a7a5c"), margin: "4px 0 8px", lineHeight: 1.5 }}>
            {samples.length > 0 && tier.statsPeriod && <div data-testid="tier-week" style={{ fontSize: 13, fontWeight: 700, color: T("#5a4e38") }}>{tier.statsPeriod} の週のリスト</div>}
            {samples.length ? `${tier.week} 取り込み・${src.name || "DUEL HUB"}のCS入賞から${src.period ? `（入賞率は${src.period}）` : ""}。毎週、使用率のグラフと同じ週のリストに置きかわります。` : "まだ取り込んでいません。"}
            {!pickMode && samples.length > 0 && "直して使うときは「自分のデッキとして保存」。"}
          </div>
          {!pickMode && (
            <button onClick={onReload} disabled={busy} style={{ width: "100%", padding: "8px 0", marginBottom: 8, borderRadius: 6, border: `1px solid ${T("#d8cfb8")}`, background: "transparent", color: T("#5a4e38"), fontSize: 12.5, fontWeight: 700, fontFamily: "inherit", cursor: busy ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }}>
              <RefreshCw size={14} />
              {busy ? "取り込み中…" : "今すぐ取り込み直す"}
            </button>
          )}
          {samples.map((l) => {
            const total = (l.cards || []).reduce((n, x) => n + x.q, 0);
            const preview = [...(l.cards || [])].map((x) => ({ ...x, c: findCard(db, x.n) })).sort((a, b) => b.q - a.q).slice(0, 6);
            return (
              <div key={l.id} style={{ ...styles.profileCard, marginBottom: 8 }}>
                <div style={{ ...styles.profileDeckName }}>
                  <span style={{ marginRight: 6, padding: "1px 7px", borderRadius: 8, background: l.tier === 1 ? T("#b5432e") : T("#c98a2e"), color: "#fff", fontSize: 11, fontWeight: 800, verticalAlign: "middle", display: "inline-block" }}>Tier{l.tier}</span>
                  {l.archetype}
                  <span style={{ fontSize: 11, color: T("#a89c80"), fontWeight: 400 }}>　{total}枚・入賞率{l.rate}%</span>
                </div>
                {l.memo && <div style={{ fontSize: 11.5, color: T("#7a6f5d"), marginTop: 2, lineHeight: 1.45 }}>{l.memo.replace(/^.*?。/, "")}</div>}
                {Array.isArray(l.loop) && l.loop.length >= 2 && (
                  <div style={{ fontSize: 11.5, color: T("#5a4e38"), marginTop: 2, lineHeight: 1.45 }}>
                    <b>{l.loopKind === "bigturn" ? "大きいターン（無限ではない）：" : l.loopKind === "parts" ? "ループの部品：" : "ループ："}</b>
                    {l.loop.map((n) => n.split("／")[0]).join(" → ")}
                    {l.loopSrc ? `（${l.loopSrc}）` : ""}
                    {/* 担当 looprec：手順のわかったループは1周の手順と勝ち方も見せる（押すと開く） */}
                    {Array.isArray(l.loopSteps) && l.loopSteps.length > 0 && (
                      <details style={{ marginTop: 2 }}>
                        <summary style={{ cursor: "pointer", color: T("#7a6f5d") }}>手順を見る</summary>
                        <ol style={{ margin: "2px 0 0", paddingLeft: 18 }}>
                          {l.loopSteps.map((x, i) => (
                            <li key={i}>{x}</li>
                          ))}
                        </ol>
                        {l.loopFin && <div>勝ち方：{l.loopFin}</div>}
                      </details>
                    )}
                  </div>
                )}
                {preview.length > 0 && (
                  <div style={{ display: "flex", gap: 4, margin: "6px 0", overflow: "hidden" }}>
                    {preview.map((x) => (
                      <CardImage key={x.n} card={x.c} name={x.n} width={40} />
                    ))}
                  </div>
                )}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 2 }}>
                  {pickMode ? (
                    <button onClick={() => onPick(l.id)} style={{ ...btn, flex: 1, padding: "11px 0", border: "none", background: T("#b5432e"), color: "#fff", fontSize: 14 }}>
                      {mode === "vs" || mode === "cpu" ? <Swords size={15} /> : <BarChart3 size={15} />}
                      {mode === "vs" ? "このデッキで対戦する" : mode === "cpu" ? "このデッキでCPUと対戦" : "このデッキで一人回し"}
                    </button>
                  ) : (
                    <>
                      <button onClick={() => onPick(l.id)} style={{ ...btn, border: "none", background: T("#b5432e"), color: "#fff" }}>
                        <BarChart3 size={14} />
                        一人回し・分析
                      </button>
                      <button onClick={() => onCopy(l)} style={{ ...btn, border: `1px solid ${T("#d8cfb8")}`, background: "transparent", color: T("#5a4e38") }}>
                        <Copy size={14} />
                        自分のデッキとして保存
                      </button>
                    </>
                  )}
                </div>
                {!pickMode && <DeckListView list={l.cards} title={l.name} />}
              </div>
            );
          })}
        </>
      )}
    </div>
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
        <div style={styles.hintText}>下の「デッキ」タブで作ったリストをここに追加できます</div>
      )}
    </div>
  );
}

const SORTS = [
  ["match", "一致度順"],
  ["cost", "コスト順"],
  ["costDesc", "コスト高い順"],
  ["power", "パワー順"],
  ["name", "名前順"],
  ["new", "新カード順"],
  ["usage", "よく入れる順"],
];
const COST_OPTIONS = Array.from({ length: 16 }, (_, i) => String(i));
const POWER_OPTIONS = [...Array.from({ length: 16 }, (_, i) => String(i * 1000)), "20000", "25000", "30000", "50000", "100000"];

// 検索条件のまとまり（カード図鑑とデッキ作成で共通）
function useCardSearch() {
  const { db, loading } = useCards(true);
  const [q, setQ] = useState("");
  const [civs, setCivs] = useState([]);
  const [civMode, setCivMode] = useState("all");
  const [type, setType] = useState("");
  const [race, setRace] = useState("");
  const [ability, setAbility] = useState("");
  const [costMin, setCostMin] = useState("");
  const [costMax, setCostMax] = useState("");
  const [powMin, setPowMin] = useState("");
  const [powMax, setPowMax] = useState("");
  const [kws, setKws] = useState([]);
  const [kwMode, setKwMode] = useState("and");
  const [sort, setSort] = useState("match");
  const [limit, setLimit] = useState(60);
  const textData = useCardText(!!ability.trim() || kws.length > 0);
  const defs = useKeywordDefs();
  const condCount = [civs.length > 0, civMode !== "all", type, race.trim(), ability.trim(), kws.length > 0, costMin !== "" || costMax !== "", powMin !== "" || powMax !== ""].filter(Boolean).length;
  // カード名の入力は先に画面へ出し、重い検索はそのあとで（スマホで1文字ごとに入力が引っかからないように）
  const dq = useDeferredValue(q);
  const book = useNickBook();
  // 何も入れていなくても「一致度順」以外の並べ替えを選んだら、すべてのカードをその順に出す
  // （前は何も入れていないとき、よく入力するカード・新しいカードの候補のままで、並べ替えが効かなかった）
  const { browse, active } = searchMode(dq, condCount, sort);
  const hits = useMemo(
    () => (active ? searchCards(db, dq, { civs, civMode, type, race: race.trim(), ability: ability.trim(), costMin, costMax, powMin, powMax, kws, kwMode, sort, limit: 0, fronts: browse }) : []),
    [db, dq, active, civs, civMode, type, race, ability, costMin, costMax, powMin, powMax, kws, kwMode, sort, textData.ready, defs, book]
  );
  useEffect(() => setLimit(60), [q, civs, civMode, type, race, ability, costMin, costMax, powMin, powMax, kws, kwMode, sort]);
  const clearConds = () => {
    setCivs([]);
    setCivMode("all");
    setType("");
    setRace("");
    setAbility("");
    setCostMin("");
    setCostMax("");
    setPowMin("");
    setPowMax("");
    setKws([]);
    setKwMode("and");
  };
  return {
    db, loading, q, setQ, civs, setCivs, civMode, setCivMode, type, setType, race, setRace, ability, setAbility,
    costMin, setCostMin, costMax, setCostMax, powMin, setPowMin, powMax, setPowMax, kws, setKws, kwMode, setKwMode, sort, setSort, limit, setLimit,
    textData, condCount, active, hits, clearConds,
  };
}

export function palette() {
  return {
    bg: T("#f4efe4"),
    card: T("#fdfaf4"),
    line: T("#d9cfb8"),
    text: T("#2b2620"),
    sub: T("#8a7a5c"),
    accent: T("#b5432e"),
    tray: T("#ece3cf"),
  };
}

// 条件パネル
// ---------- キーワードの一覧（自分で決める） ----------
const KW_KEY = "card_keywords";
let kwList = null; // null = まだ決めていない（よく使われるものを表示）
let kwLoaded = false;
const kwListeners = new Set();

async function loadKeywordList() {
  if (kwLoaded) return;
  kwLoaded = true;
  try {
    const res = window.storage ? await window.storage.get(KW_KEY, false) : null;
    if (res && res.value) {
      const v = JSON.parse(res.value);
      if (Array.isArray(v)) kwList = v.filter((x) => typeof x === "string");
    }
  } catch {
    // ignore
  }
  kwListeners.forEach((fn) => fn(kwList));
}

export function getKeywordList() {
  return kwList;
}

export async function setKeywordList(list) {
  kwList = Array.isArray(list) ? list : null;
  kwListeners.forEach((fn) => fn(kwList));
  try {
    if (!window.storage) return;
    if (kwList) await window.storage.set(KW_KEY, JSON.stringify(kwList), false);
    else if (window.storage.delete) await window.storage.delete(KW_KEY, false);
  } catch {
    // ignore
  }
}

// キーワード（タグ）ごとの中身（探すことば・注釈文）
const KW_DEF_KEY = "card_keyword_defs";
// 最初から入っているタグ。「種族:〇〇」は種族に〇〇を含むカード
const DEFAULT_KW_DEFS = {
  "ドラゴンを含む種族": { words: ["種族:ドラゴン"] },
  "コマンドを含む種族": { words: ["種族:コマンド"] },
  "ドロー": { words: ["枚引く", "カードを引く", "枚まで引く"] },
};
function effectiveDefs() {
  return { ...DEFAULT_KW_DEFS, ...(kwDefs || {}) };
}
let kwDefs = null;
let kwDefsLoaded = false;
const kwDefListeners = new Set();
async function loadKeywordDefs() {
  if (kwDefsLoaded) return;
  kwDefsLoaded = true;
  try {
    const res = window.storage ? await window.storage.get(KW_DEF_KEY, false) : null;
    if (res && res.value) {
      const v = JSON.parse(res.value);
      if (v && typeof v === "object" && !Array.isArray(v)) kwDefs = v;
    }
  } catch {
    // ignore
  }
  if (kwDefs) reexpandText();
  kwDefListeners.forEach((fn) => fn(kwDefs));
}
export function getKeywordDefs() {
  return kwDefs;
}
export async function setKeywordDefs(defs) {
  kwDefs = defs && typeof defs === "object" && Object.keys(defs).length ? defs : null;
  reexpandText();
  kwDefListeners.forEach((fn) => fn(kwDefs));
  try {
    if (!window.storage) return;
    if (kwDefs) await window.storage.set(KW_DEF_KEY, JSON.stringify(kwDefs), false);
    else if (window.storage.delete) await window.storage.delete(KW_DEF_KEY, false);
  } catch {
    // ignore
  }
}
function setKeywordDef(k, patch) {
  const next = { ...(kwDefs || {}) };
  const d = { ...(next[k] || {}), ...patch };
  Object.keys(d).forEach((x) => (d[x] == null || d[x] === "" || (Array.isArray(d[x]) && !d[x].length)) && delete d[x]);
  if (Object.keys(d).length) next[k] = d;
  else delete next[k];
  return setKeywordDefs(next);
}
function useKeywordDefs() {
  const [v, setV] = useState(kwDefs);
  useEffect(() => {
    kwDefListeners.add(setV);
    loadKeywordDefs();
    setV(kwDefs);
    return () => kwDefListeners.delete(setV);
  }, []);
  return v;
}

function useKeywordList() {
  const [v, setV] = useState(kwList);
  useEffect(() => {
    kwListeners.add(setV);
    loadKeywordList();
    setV(kwList);
    return () => kwListeners.delete(setV);
  }, []);
  return v;
}

// 最初に表示するタグ（ユーザーが選んだもの）
const DEFAULT_TAGS = ["ハンデス", "ランデス", "バウンス", "除去", "山札削り", "cip", "pig", "ドロー", "サーチ", "ドラゴンを含む種族", "コマンドを含む種族", "S・トリガー", "ブロッカー", "スピードアタッカー", "G・ストライク"];
function defaultKeywordList() {
  return [...DEFAULT_TAGS];
}

function KeywordChecks({ f, rowLabel, onEdit }) {
  const P = palette();
  const [open, setOpen] = useState(false);
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 12 }}>
      <span style={{ ...rowLabel, paddingTop: 8 }}>タグ</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <button onClick={() => setOpen(true)} style={{ width: "100%", minHeight: 36, textAlign: "left", padding: "6px 8px", border: `1px solid ${P.line}`, borderRadius: 6, background: P.bg, color: f.kws.length ? P.text : P.sub, fontSize: 13.5, fontFamily: "inherit", cursor: "pointer", display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
          {f.kws.length === 0
            ? "選択"
            : f.kws.map((k) => (
                <span key={k} style={{ fontSize: 12, padding: "2px 7px", borderRadius: 10, background: P.accent, color: "#fff" }}>
                  {k}
                </span>
              ))}
          {f.kws.length > 1 && <span style={{ fontSize: 11, color: P.sub, marginLeft: 2 }}>{f.kwMode === "and" ? "すべて" : "どれか"}</span>}
        </button>
      </div>
      {open && <TagPicker f={f} onClose={() => setOpen(false)} onEdit={() => { setOpen(false); onEdit(); }} />}
    </div>
  );
}

// タグを選ぶ画面：or / and、テキストで絞り込み、チェックして「決定」
function TagPicker({ f, onClose, onEdit }) {
  const P = palette();
  const custom = useKeywordList();
  const list = custom || defaultKeywordList(f.db);
  const [sel, setSel] = useState(f.kws);
  const [mode, setMode] = useState(f.kwMode);
  const [q, setQ] = useState("");
  const nq = normCard(q);
  const shown = list.filter((k) => !nq || normCard(k).includes(nq));
  const toggle = (k) => setSel((v) => (v.includes(k) ? v.filter((x) => x !== k) : [...v, k]));
  const decide = () => {
    f.setKws(sel);
    f.setKwMode(mode);
    onClose();
  };
  const seg = (on) => ({ flex: 1, padding: "6px 0", border: "none", borderRadius: 16, background: on ? P.card : "transparent", color: on ? P.text : P.sub, fontSize: 14, fontFamily: "inherit", cursor: "pointer", boxShadow: on ? "0 1px 3px rgba(0,0,0,.15)" : "none" });
  return (
    <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.45)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 440, maxHeight: "calc(var(--vh, 1vh) * 86)", display: "flex", flexDirection: "column", background: P.card, borderRadius: 10, boxShadow: "0 10px 40px rgba(0,0,0,.3)", overflow: "hidden" }}>
        <div style={{ padding: "16px 16px 10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 16, fontWeight: 700, color: P.text }}>タグ</span>
            <button onClick={onEdit} style={{ border: "none", background: "none", color: P.accent, fontSize: 12, fontFamily: "inherit", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 3, padding: 0 }}>
              <Pencil size={12} />編集
            </button>
            <span style={{ flex: 1 }} />
            <div style={{ display: "flex", width: 140, padding: 3, borderRadius: 19, background: P.tray }}>
              <button onClick={() => setMode("or")} style={seg(mode === "or")}>or</button>
              <button onClick={() => setMode("and")} style={seg(mode === "and")}>and</button>
            </div>
          </div>
          <div style={{ position: "relative", marginTop: 12 }}>
            <Search size={16} color={P.accent} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="テキストを入力" style={{ width: "100%", boxSizing: "border-box", padding: "9px 10px 9px 34px", fontSize: 14, border: `1px solid ${P.line}`, borderRadius: 6, background: P.bg, color: P.text, fontFamily: "inherit" }} />
          </div>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "0 16px", borderBottom: `1px solid ${P.line}` }}>
          {shown.length === 0 && <div style={{ fontSize: 13, color: P.sub, padding: "16px 0" }}>{list.length ? "当てはまるタグがありません" : "「編集」からタグを追加してください"}</div>}
          {shown.map((k) => (
            <label key={k} style={{ display: "flex", alignItems: "center", gap: 8, padding: "13px 0", borderTop: `1px solid ${P.line}`, cursor: "pointer" }}>
              <span style={{ flex: 1, minWidth: 0, fontSize: 14.5, color: P.text }}>{k}</span>
              {CARD_TERMS[k] && <span title={CARD_TERMS[k].desc} style={{ fontSize: 10, color: P.accent, border: `1px solid ${P.accent}`, borderRadius: 3, padding: "0 4px", flexShrink: 0 }}>用語</span>}
              <input type="checkbox" checked={sel.includes(k)} onChange={() => toggle(k)} style={{ width: 22, height: 22, flexShrink: 0, accentColor: P.accent }} />
            </label>
          ))}
        </div>
        <div style={{ display: "flex", gap: 12, padding: 14 }}>
          <button onClick={onClose} style={{ flex: 1, padding: "12px 0", borderRadius: 6, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 15, fontFamily: "inherit", cursor: "pointer" }}>
            キャンセル
          </button>
          <button onClick={decide} style={{ flex: 1, padding: "12px 0", borderRadius: 6, border: "none", background: P.accent, color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
            決定{sel.length > 0 && `（${sel.length}）`}
          </button>
        </div>
      </div>
    </div>
  );
}

// キーワード編集タブ：並び・追加・削除と、キーワードごとの中身（探すことば・注釈文）を決める
function KeywordEditor({ f }) {
  const P = palette();
  const custom = useKeywordList();
  const userDefs = useKeywordDefs() || {};
  const defs = { ...DEFAULT_KW_DEFS, ...userDefs };
  const text = useCardText(true);
  const all = f.db?.keywords || [];
  const isAbility = new Set(all.map((x) => x.k));
  const list = custom || defaultKeywordList(f.db);
  const [add, setAdd] = useState("");
  const [open, setOpen] = useState(null);
  const save = (next) => setKeywordList(next);
  const addOne = () => {
    const k = add.trim();
    if (!k) return;
    if (!list.includes(k)) save([...list, k]);
    setAdd("");
    setOpen(k);
  };
  const move = (i, d) => {
    const next = [...list];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    save(next);
  };
  const kindOf = (k) => (CARD_TERMS[k] ? "用語" : isAbility.has(k) || keywordReminder(k) ? "キーワード能力" : "ことば");
  const summary = (k) => {
    const d = defs[k] || {};
    if (d.words && d.words.length) return `探すことば：${d.words.join("、")}`;
    if (CARD_TERMS[k]) return CARD_TERMS[k].desc;
    const r = keywordReminder(k);
    if (r) return r;
    return `効果文に「${k}」を含むカード`;
  };
  const iconBtn = { width: 26, height: 26, border: `1px solid ${P.line}`, borderRadius: 13, background: P.card, color: P.text, display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, flexShrink: 0 };
  const linkBtn = { border: "none", background: "none", fontSize: 12, fontFamily: "inherit", cursor: "pointer", padding: 0 };
  const field = { width: "100%", boxSizing: "border-box", padding: "7px 8px", fontSize: 13, border: `1px solid ${P.line}`, borderRadius: 6, background: P.bg, color: P.text, fontFamily: "inherit" };
  return (
    <div>
      <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.6, marginBottom: 8 }}>
        条件の「タグ」に並べるものと、それぞれで何を探すかを決めます。名前を押すと中身を編集できます。
        {text.loading && "　効果文のデータを読み込み中…"}
      </div>
      {list.length === 0 && <div style={{ fontSize: 12, color: P.sub, padding: "4px 0" }}>キーワードがありません。下から追加してください。</div>}
      {list.map((k, i) => {
        const kind = kindOf(k);
        const d = defs[k] || {};
        const isOpen = open === k;
        return (
          <div key={k} style={{ borderBottom: `1px solid ${P.line}`, padding: "5px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button onClick={() => setOpen(isOpen ? null : k)} style={{ flex: 1, minWidth: 0, textAlign: "left", border: "none", background: "none", padding: 0, fontFamily: "inherit", color: P.text, cursor: "pointer" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  {isOpen ? <ChevronUp size={13} color={P.sub} /> : <ChevronDown size={13} color={P.sub} />}
                  <span style={{ fontSize: 13.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k}</span>
                  <span style={{ fontSize: 9.5, color: kind === "用語" ? P.accent : P.sub, border: `1px solid ${kind === "用語" ? P.accent : P.line}`, borderRadius: 3, padding: "0 3px", flexShrink: 0 }}>{kind}</span>
                  {userDefs[k] && <span style={{ fontSize: 9.5, color: "#fff", background: P.accent, borderRadius: 3, padding: "0 3px", flexShrink: 0 }}>編集済み</span>}
                </div>
                {!isOpen && <div style={{ fontSize: 11, color: P.sub, marginTop: 2, marginLeft: 18, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{summary(k)}</div>}
              </button>
              <button onClick={() => move(i, -1)} disabled={i === 0} style={{ ...iconBtn, opacity: i === 0 ? 0.35 : 1 }} aria-label="上へ">
                <ChevronUp size={14} />
              </button>
              <button onClick={() => move(i, 1)} disabled={i === list.length - 1} style={{ ...iconBtn, opacity: i === list.length - 1 ? 0.35 : 1 }} aria-label="下へ">
                <ChevronDown size={14} />
              </button>
              <button onClick={() => { save(list.filter((x) => x !== k)); f.setKws((v) => v.filter((x) => x !== k)); }} style={{ ...iconBtn, color: P.accent }} aria-label="削除">
                <X size={14} />
              </button>
            </div>
            {isOpen && <KeywordDefForm k={k} kind={kind} d={d} edited={!!userDefs[k]} field={field} linkBtn={linkBtn} />}
          </div>
        );
      })}
      <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
        <input value={add} onChange={(e) => setAdd(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addOne()} list="dmlog-kw-all" placeholder="追加するタグ（例：革命チェンジ、除去）" style={{ ...field, flex: 1, minWidth: 0, width: "auto" }} />
        <datalist id="dmlog-kw-all">
          {Object.entries(CARD_TERMS).map(([k, t]) => (
            <option key={k} value={k}>{`用語：${t.desc}`}</option>
          ))}
          {all.map((x) => (
            <option key={x.k} value={x.k} />
          ))}
        </datalist>
        <button onClick={addOne} style={{ padding: "0 12px", borderRadius: 6, border: "none", background: P.accent, color: "#fff", fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}>
          追加
        </button>
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 8 }}>
        {custom && (
          <button onClick={() => window.confirm("タグの並びを最初の状態に戻しますか？") && save(null)} style={{ ...linkBtn, color: P.sub }}>
            並びを最初に戻す
          </button>
        )}
        {Object.keys(userDefs).length > 0 && (
          <button onClick={() => window.confirm("編集したキーワードの中身（探すことば・注釈文）をすべて元に戻しますか？") && setKeywordDefs(null)} style={{ ...linkBtn, color: P.sub }}>
            中身をすべて元に戻す
          </button>
        )}
      </div>
    </div>
  );
}

function KeywordDefForm({ k, kind, d, edited, field, linkBtn }) {
  const P = palette();
  const learned = d.remind ? "" : keywordReminder(k);
  const [words, setWords] = useState((d.words || []).join("\n"));
  const [remind, setRemind] = useState(d.remind || keywordReminder(k));
  const dirty = words !== (d.words || []).join("\n") || (kind === "キーワード能力" && remind !== (d.remind || keywordReminder(k)));
  const apply = () => {
    const w = words.split(/[\n、,]+/).map((x) => x.trim()).filter(Boolean);
    const patch = { words: w };
    if (kind === "キーワード能力") patch.remind = remind.trim() && remind.trim() !== learnedReminderOf(k) ? remind.trim() : null;
    setKeywordDef(k, patch);
  };
  const label = { fontSize: 12, fontWeight: 700, color: P.text, marginTop: 8, marginBottom: 3 };
  const note = { fontSize: 11, color: P.sub, lineHeight: 1.5, marginTop: 3 };
  return (
    <div style={{ marginLeft: 18, marginTop: 4, paddingBottom: 6 }}>
      {kind === "用語" && <div style={{ ...note, color: P.text, fontSize: 12 }}>{CARD_TERMS[k].desc}（効果文の書き方から判定します）</div>}
      {kind === "キーワード能力" && (
        <>
          <div style={label}>注釈文（能力の説明）</div>
          <textarea value={remind} onChange={(e) => setRemind(e.target.value)} rows={3} placeholder="例：このクリーチャーが出た時、…" style={{ ...field, resize: "vertical" }} />
          <div style={note}>
            説明が省略されているカードは、この文が書かれているものとして検索します（cip・pig などの用語の判定にも使います）。
            {learned ? "" : d.remind ? "　自分で書き直した文です。" : ""}
          </div>
        </>
      )}
      <div style={label}>探すことば（1行に1つ・どれかに当てはまればヒット）</div>
      <textarea value={words} onChange={(e) => setWords(e.target.value)} rows={2} placeholder={kind === "用語" ? "空なら上の判定のまま" : `空なら「${k}」で探す`} style={{ ...field, resize: "vertical" }} />
      <div style={note}>効果文に含まれることばのほか、用語（cip など）やキーワード能力の名前、「種族:ドラゴン」（種族に含むもの）も書けます。</div>
      <div style={{ display: "flex", gap: 14, marginTop: 8, alignItems: "center" }}>
        <button onClick={apply} disabled={!dirty} style={{ padding: "6px 14px", borderRadius: 6, border: "none", background: dirty ? P.accent : P.line, color: "#fff", fontSize: 13, fontFamily: "inherit", cursor: dirty ? "pointer" : "default" }}>
          保存
        </button>
        {edited && (
          <button onClick={() => { setKeywordDef(k, { words: null, remind: null }); setWords(((DEFAULT_KW_DEFS[k] || {}).words || []).join("\n")); setRemind(learnedReminderOf(k)); }} style={{ ...linkBtn, color: P.sub }}>
            元に戻す
          </button>
        )}
      </div>
    </div>
  );
}

function FilterPanel({ f, styles, onClose }) {
  const P = palette();
  const [tab, setTab] = useState("cond");
  const toggle = (on) => ({
    padding: "8px 0",
    minWidth: 48,
    borderRadius: 6,
    border: `1px solid ${on ? P.accent : P.line}`,
    background: on ? P.accent : "transparent",
    color: on ? "#fff" : P.sub,
    fontSize: 14,
    fontFamily: "inherit",
    cursor: "pointer",
  });
  const sel = { ...styles.input, padding: "8px 8px", fontSize: 13.5, minWidth: 0 };
  const rowLabel = { width: 82, flexShrink: 0, fontSize: 12.5, color: P.text, fontWeight: 700, whiteSpace: "nowrap" };
  const db = f.db;
  return (
    <div
      // 狭い画面（iPhone SE など）では上が画面の外に切れないよう、置き場所の上までの高さに収める
      ref={(el) => {
        const a = el && el.offsetParent;
        if (a) el.style.maxHeight = `${Math.round(Math.max(160, Math.min(rvh() * 0.62, rectIn(a.getBoundingClientRect()).top - 12)))}px`;
      }}
      data-fp35="1"
      style={{ position: "absolute", left: 8, right: 8, bottom: "calc(100% + 6px)", maxHeight: "calc(var(--vh, 1vh) * 62)", overflowY: "auto", background: P.card, border: `1px solid ${P.line}`, borderRadius: 10, boxShadow: "0 6px 24px rgba(0,0,0,.18)", padding: "0 14px 10px", zIndex: 2 }}>
      <div style={{ position: "sticky", top: 0, zIndex: 1, background: P.card, display: "flex", borderBottom: `1px solid ${P.line}`, margin: "0 -14px 12px" }}>
        {[["cond", "条件"], ["kw", "タグ編集"]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} style={{ flex: 1, padding: "10px 0 8px", border: "none", borderBottom: `2px solid ${tab === v ? P.accent : "transparent"}`, background: "none", color: tab === v ? P.accent : P.sub, fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
            {l}
          </button>
        ))}
      </div>
      {tab === "kw" ? (
        <>
          <KeywordEditor f={f} />
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, marginTop: 10 }}>
            <button onClick={() => setTab("cond")} style={{ border: "none", background: "none", color: P.accent, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
              条件に戻る
            </button>
          </div>
        </>
      ) : (
      <>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <span style={{ ...rowLabel, paddingTop: 8 }}>文明</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {["火", "水", "光", "闇", "自然", "無色"].map((c) => (
              <button key={c} onClick={() => f.setCivs((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]))} style={toggle(f.civs.includes(c))}>
                {c}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", columnGap: 14, rowGap: 4, marginTop: 8, fontSize: 13 }}>
            {[["all", "全て"], ["multi", "多色のみ"], ["mono", "単色のみ"]].map(([v, l]) => (
              <label key={v} style={{ display: "inline-flex", alignItems: "center", gap: 4, cursor: "pointer", whiteSpace: "nowrap" }}>
                <input type="radio" checked={f.civMode === v} onChange={() => f.setCivMode(v)} />
                {l}
              </label>
            ))}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 12 }}>
        <span style={rowLabel}>カードタイプ</span>
        <select value={f.type} onChange={(e) => f.setType(e.target.value)} style={{ ...sel, flex: 1 }}>
          <option value="">選択</option>
          <option value="クリーチャー">クリーチャー（すべて）</option>
          {(db?.types || []).filter(isCardType).map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <span style={rowLabel}>種族</span>
        <input value={f.race} onChange={(e) => f.setRace(e.target.value)} list="dmlog-races" placeholder="選択・入力（一部でも可）" style={{ ...sel, flex: 1 }} />
        <datalist id="dmlog-races">
          {(db?.races || []).map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </div>
      {[["コスト", COST_OPTIONS, f.costMin, f.setCostMin, f.costMax, f.setCostMax], ["パワー", POWER_OPTIONS, f.powMin, f.setPowMin, f.powMax, f.setPowMax]].map(([label, opts, lo, setLo, hi, setHi]) => (
        <div key={label} style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
          <span style={rowLabel}>{label}</span>
          <select value={lo} onChange={(e) => setLo(e.target.value)} style={{ ...sel, flex: 1 }}>
            <option value="" />
            {opts.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
          <span style={{ color: P.sub }}>〜</span>
          <select value={hi} onChange={(e) => setHi(e.target.value)} style={{ ...sel, flex: 1 }}>
            <option value="" />
            {opts.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      ))}
      <KeywordChecks f={f} rowLabel={rowLabel} onEdit={() => setTab("kw")} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
        <span style={rowLabel}>能力・テキスト</span>
        <input value={f.ability} onChange={(e) => f.setAbility(e.target.value)} list="dmlog-abilities" placeholder="例：S・トリガー、出た時 1枚引く" style={{ ...sel, flex: 1 }} />
        <datalist id="dmlog-abilities">
          {(db?.abilities || []).map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </div>
      <div style={{ fontSize: 11, color: P.sub, marginTop: 10, lineHeight: 1.5 }}>
        タグはカード全体（ツインパクトは上下どちらか）で判定、それ以外の条件は上下それぞれで判定します。能力・テキストは、キーワード能力と効果文の両方から探します（空白で区切ると、全部の言葉を含むカード）。
        {f.textData.loading && "　効果文のデータを読み込み中…"}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 16, marginTop: 8 }}>
        <button onClick={f.clearConds} style={{ border: "none", background: "none", color: P.accent, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
          全条件クリア
        </button>
        <button onClick={onClose} style={{ border: "none", background: "none", color: P.sub, fontSize: 14, fontFamily: "inherit", cursor: "pointer" }}>
          閉じる
        </button>
      </div>
      </>
      )}
    </div>
  );
}

// 下の検索バー：カード名・条件・並べ替え・閉じる
// 検索のかんたん条件：文明・S・トリガー・コスト・種類（クリーチャー／呪文）を1タップで絞る（「条件」の中と同じ条件を切りかえる）
function QuickFilters({ f }) {
  const P = palette();
  const chip = (on, color) => ({
    flexShrink: 0,
    height: 30,
    minWidth: 30,
    padding: "0 7px",
    borderRadius: 15,
    border: `1px solid ${on ? color || P.accent : P.line}`,
    background: on ? color || P.accent : P.card,
    color: on ? "#fff" : P.text,
    fontSize: 12.5,
    fontWeight: on ? 700 : 400,
    fontFamily: "inherit",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
  });
  const trig = f.kws.includes("S・トリガー");
  const qType = f.type === "クリーチャー" || f.type === "呪文";
  const any = f.civs.length > 0 || trig || f.costMin !== "" || f.costMax !== "" || qType;
  return (
    <div style={{ display: "flex", gap: 4, alignItems: "center", overflowX: "auto", padding: "6px 8px 0", scrollbarWidth: "none" }}>
      {["火", "水", "光", "闇", "自然"].map((c) => {
        const on = f.civs.includes(c);
        return (
          <button key={c} aria-pressed={on} onClick={() => f.setCivs((v) => (v.includes(c) ? v.filter((x) => x !== c) : [...v, c]))} style={chip(on, CIV_COLOR[c])}>
            {!on && <span style={{ width: 8, height: 8, borderRadius: 4, background: CIV_COLOR[c] }} />}
            {c}
          </button>
        );
      })}
      <button aria-pressed={trig} onClick={() => f.setKws((v) => (v.includes("S・トリガー") ? v.filter((x) => x !== "S・トリガー") : [...v, "S・トリガー"]))} style={chip(trig)}>
        S・トリガー
      </button>
      <span style={{ flexShrink: 0, fontSize: 11, color: P.sub, marginLeft: 2 }}>コスト</span>
      {QUICK_COSTS.map((v) => {
        const on = quickCostOn(f.costMin, f.costMax, v);
        return (
          <button
            key={v}
            aria-pressed={on}
            aria-label={v === "7+" ? "コスト7以上" : `コスト${v}`}
            onClick={() => {
              const [lo, hi] = toggleQuickCost(f.costMin, f.costMax, v);
              f.setCostMin(lo);
              f.setCostMax(hi);
            }}
            style={chip(on)}
          >
            {v}
          </button>
        );
      })}
      {/* カードの種類（「条件」のカードタイプと同じ。押し直すと外す） */}
      {["クリーチャー", "呪文"].map((t) => (
        <button key={t} aria-pressed={f.type === t} onClick={() => f.setType(f.type === t ? "" : t)} style={{ ...chip(f.type === t), marginLeft: t === "クリーチャー" ? 6 : 0 }}>
          {t}
        </button>
      ))}
      {any && (
        <button
          onClick={() => {
            f.setCivs([]);
            f.setKws((v) => v.filter((x) => x !== "S・トリガー"));
            f.setCostMin("");
            f.setCostMax("");
            if (qType) f.setType("");
          }}
          style={{ ...chip(false), color: P.sub }}
        >
          <X size={13} />
          外す
        </button>
      )}
    </div>
  );
}

function SearchBar({ f, styles, panel, setPanel, closeLabel, closeIcon, onCloseBtn }) {
  const [sortOpen, setSortOpen] = useState(false);
  const P = palette();
  const barBtn = (on) => ({
    flexShrink: 0,
    width: 58,
    height: 46,
    borderRadius: 8,
    border: `1px solid ${on ? P.accent : P.line}`,
    background: on ? P.accent : P.card,
    color: on ? "#fff" : P.sub,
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
  const sortLabel = (SORTS.find((s) => s[0] === f.sort) || SORTS[0])[1];
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", padding: "6px 8px calc(var(--sa-bottom, env(safe-area-inset-bottom, 0px)) + 8px)" }}>
      <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
        <Search size={16} color={P.sub} style={{ position: "absolute", left: 10, top: 15 }} />
        <input value={f.q} onChange={(e) => f.setQ(e.target.value)} placeholder="カード名" style={{ ...styles.input, paddingLeft: 32, height: 46 }} />
      </div>
      <button onClick={() => setPanel((v) => !v)} style={barBtn(panel || f.condCount > 0)}>
        <SlidersHorizontal size={18} />
        条件
        {f.condCount > 0 && !panel && (
          <span style={{ position: "absolute", top: -6, right: -4, minWidth: 16, height: 16, borderRadius: 8, background: "#fff", color: P.accent, border: `1px solid ${P.accent}`, fontSize: 10, fontWeight: 700, lineHeight: "15px" }}>{f.condCount}</span>
        )}
      </button>
      <div style={{ position: "relative" }}>
        <button onClick={() => setSortOpen((v) => !v)} aria-label="並べ替えを選ぶ" aria-expanded={sortOpen} style={barBtn(sortOpen)}>
          <ArrowUpDown size={18} />
          {sortLabel}
        </button>
        {sortOpen && (
          <>
            <div onClick={() => setSortOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 40 }} />
            <div role="menu" style={{ position: "absolute", bottom: "calc(100% + 6px)", right: 0, zIndex: 41, background: P.card || "#fff", border: `1px solid ${P.line || "#ddd"}`, borderRadius: 10, boxShadow: "0 4px 16px rgba(0,0,0,0.18)", padding: 4, minWidth: 140 }}>
              {SORTS.map(([k, l]) => (
                <button
                  key={k}
                  role="menuitemradio"
                  aria-checked={f.sort === k}
                  onClick={() => {
                    f.setSort(k);
                    setSortOpen(false);
                  }}
                  style={{ display: "block", width: "100%", textAlign: "left", padding: "10px 12px", border: "none", borderRadius: 8, background: f.sort === k ? P.accent : "transparent", color: f.sort === k ? "#fff" : P.text || "inherit", fontSize: 14, fontWeight: f.sort === k ? 700 : 400, fontFamily: "inherit", cursor: "pointer" }}
                >
                  {l}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
      <button onClick={onCloseBtn} style={barBtn(false)}>
        {closeIcon}
        {closeLabel}
      </button>
    </div>
  );
}

// デッキリストの編集（全画面）：上にデッキ、下に検索結果の帯と検索バー。条件はパネルで指定する
export function DeckEditorScreen({ styles, initial, isNew, onSave, onClose, title, z = 250 }) {
  const f = useCardSearch();
  const { db, loading, hits, active } = f;
  const P = palette();
  const [name, setName] = useState(initial.name || "");
  const [cards, setCards] = useState(initial.cards || []);
  // フォーマット：「自動」（保存の時に中身から決める）か、自分で選んだもの。デュエパーティーと、前に自分で選んだデッキはそのまま
  const [fmtMode, setFmtMode] = useState(() => (initial.format === "duepa" || initial.fmtManual ? initial.format || "advance" : "auto"));
  const [starters, setStarters] = useState(initial.starters || []);
  const [partner, setPartner] = useState(initial.partner || "");
  // デッキのメモ（回し方・入れ替えの理由など。デッキと一緒に保存）
  const [memo, setMemo] = useState(initial.memo || "");
  const [memoOpen, setMemoOpen] = useState(false);
  const [analysis, setAnalysis] = useState(false);
  // 自分で並べた順（カード名の並び。デッキと一緒に保存）と、↑↓で動かしている最中か
  const [order, setOrder] = useState(() => (Array.isArray(initial.order) ? initial.order : []));
  const [reorder, setReorder] = useState(false);
  const [pick, setPick] = useState(null); // 並べ替え：動かすカード（タップで選び、置きたい場所のカードをタップ）
  const [artFor, setArtFor] = useState(null); // 1枚ずつの絵柄を選ぶカード {n, i}
  // 開いたときの中身。何も変えていなければ「×」で確認なしに閉じる
  const snap = (v) => JSON.stringify([v.name || "", v.cards || [], v.fmtMode || "auto", v.starters || [], v.partner || "", (v.memo || "").trim(), cleanOrder(v.order, v.cards)]);
  const [initialSnap] = useState(() => snap({ ...initial, fmtMode: initial.format === "duepa" || initial.fmtManual ? initial.format || "advance" : "auto" }));
  // 読み込んだデッキに両面カードの裏の名前があれば、表の名前にまとめる（画像読み取りの結果など）
  useEffect(() => {
    if (!db) return;
    setCards((cs) => {
      if (!cs.some((x) => physicalName(db, x.n) !== x.n)) return cs;
      const out = [];
      cs.forEach((x) => {
        const n = physicalName(db, x.n);
        const hit = out.find((y) => y.n === n);
        if (hit) hit.q += x.q;
        else out.push({ ...x, n });
      });
      return out;
    });
    setOrder((o) => (o.some((n) => physicalName(db, n) !== n) ? o.map((n) => physicalName(db, n)) : o));
  }, [db]);
  // 自動のあいだは殿堂の制限で止めない（違反していれば保存の時に殿堂ゼロになる）
  const autoFmt = db ? autoFormatOf(cards, db) : formatOf(initial.format).id;
  const format = fmtMode === "auto" ? autoFmt : fmtMode;
  const fmt = fmtMode === "auto" ? { ...formatOf("zero"), id: "auto", label: "自動", extra: true, reg: false } : formatOf(fmtMode);
  const [sortMode, setSortModeState] = useState(() => readPref("dmlog_deck_sort", "cost", DECK_SORTS.map((x) => x[0])));
  const setSortMode = (v) => {
    setSortModeState(v);
    writePref("dmlog_deck_sort", v);
  };
  const [panel, setPanel] = useState(false);
  const [selected, setSelected] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [resultsOpen, setResultsOpen] = useState(true);
  // デッキの並べ方：×枚数でまとめるか、保存画像と同じく1枚ずつ並べるか
  const [view, setViewState] = useState(() => readPref("dmlog_deck_layout", "stack", ["stack", "spread"]));
  const setView = (v) => {
    setViewState(v);
    writePref("dmlog_deck_layout", v);
  };
  useEffect(() => {
    if (active) setResultsOpen(true);
  }, [active]);

  const zoneOfName = (n) => deckZone(findCard(db, n));
  const zoneTotal = (z) => cards.filter((x) => zoneOfName(x.n) === z).reduce((s, x) => s + x.q, 0);
  const total = zoneTotal("main");
  // フォーマットとゾーンを考えた、同名カードの上限
  const capOf = (n) => {
    let m = maxCopies(n, fmt);
    const z = zoneOfName(n);
    if (z === "gr" && !manyGr.has(n)) m = Math.min(m, 2); // 担当 s4：2枚より多く超GRに入れられるカード
    if (z === "special") m = Math.min(m, 1);
    if (z !== "main" && z !== "merged" && !fmt.extra) m = 0;
    return m;
  };
  // デュエパーティー：パートナーの文明に入らないカード
  const partnerCivs = partner ? civsOf(findCard(db, partner)) : null;
  const offColor = (n) => fmt.id === "duepa" && partnerCivs && n !== partner && civsOf(findCard(db, n)).some((v) => !partnerCivs.includes(v));
  const qtyOf = (n) => (cards.find((x) => x.n === n) || {}).q || 0;
  const swipe = React.useRef(null);
  const traySwipe = React.useRef(null);
  const [flash, setFlash] = useState(null);
  const [toast, setToast] = useState(null);
  const showToast = (msg) => {
    const t = Date.now();
    setToast({ msg, t });
    setTimeout(() => setToast((x) => (x && x.t === t ? null : x)), 2200);
  };
  const bumpFlash = (n, d) => {
    const t = Date.now();
    setFlash({ n, d, t });
    setTimeout(() => setFlash((f) => (f && f.t === t ? null : f)), 700);
  };
  const freq = useMemo(() => (db && !active ? suggestCards(db, 60) : []), [db, active, cards.length]);
  useCardText(true);
  const regNow = useRegulation();
  const add = (raw) => {
    const n = physicalName(db, raw);
    if (n !== raw) showToast(`《${raw}》は《${n}》の裏の面なので、表の面の名前で入れます`);
    const z = zoneOfName(n);
    if (z === "merged") {
      const f = findCard(db, n), cells = [...(/合体前⇒((?:《[^》]+》、?)+)/.exec(String((f && f.e) || "")) || ["", ""])[1].matchAll(/《[^》]+》/g)].join("");
      return void showToast(`《${n}》は、${cells || "合体前のセル"}をデッキに入れれば出せます。このカードを入れる必要はありません`);
    }
    const zdef = ZONES.find((x) => x.id === z);
    if (z !== "main" && !fmt.extra) {
      bumpFlash(n, "使えません");
      showToast(`${fmt.label}では${zdef.label.replace(/（.*/, "")}のカードは使えません`);
      return;
    }
    const cap = capOf(n);
    if (qtyOf(n) >= cap) {
      bumpFlash(n, cap === 0 ? "プレミアム殿堂" : `${cap}枚まで`);
      showToast(cap === 0 ? `《${n}》はプレミアム殿堂なので入れられません` : `《${n}》は${cap}枚までです`);
      return;
    }
    if (z === "main" ? total >= fmt.main : zdef.max && zoneTotal(z) >= zdef.max) {
      bumpFlash(n, "いっぱい");
      showToast(z === "main" ? `メインデッキがいっぱいです（${fmt.main}枚）` : `${zdef.label}がいっぱいです（${zdef.max}枚まで）`);
      return;
    }
    if (offColor(n)) {
      bumpFlash(n, "文明が合いません");
      showToast(`パートナー《${partner}》の文明に入らないカードです`);
      return;
    }
    const clash = fmt.reg && comboPartners(n).find((m) => cards.some((x) => normCard(x.n) === normCard(m)));
    if (clash) {
      bumpFlash(n, "コンビ不可");
      window.alert(`《${n}》と《${clash}》はプレミアム殿堂コンビなので、同じデッキに入れられません。`);
      return;
    }
    // 1枚ずつ絵柄を選んでいるカードは、増やした1枚も最後の1枚と同じ絵柄にする
    setCards((cs) => (cs.some((x) => x.n === n) ? cs.map((x) => (x.n === n ? { ...x, q: x.q + 1, ...(Array.isArray(x.a) ? { a: [...x.a.slice(0, x.q), x.a[x.q - 1] || null] } : {}) } : x)) : [...cs, { n, q: 1 }]));
  };
  const sub = (n) => setCards((cs) => cs.flatMap((x) => (x.n !== n ? [x] : x.q > 1 ? [{ ...x, q: x.q - 1, ...(Array.isArray(x.a) ? { a: x.a.slice(0, x.q - 1) } : {}) }] : [])));
  // i 枚目（all なら全部）の絵柄を img にする。img が null ならアプリ全体で選んだ絵柄に戻す
  const setCopyArt = (n, i, img, all) =>
    setCards((cs) => cs.map((x) => (x.n !== n ? x : { ...x, a: Array.from({ length: x.q }, (_, k) => (all || k === i ? img : (x.a && x.a[k]) || null)) })));
  const rows = sortDeckRows(cards.map((x) => ({ ...x, c: findCard(db, x.n) })), sortMode, order);
  // 並べ替え：いまの見た目の順から、同じゾーンのとなりのカードと入れかえて「自分で並べた順」にする
  const moveCard = (n, dir) => {
    const r = moveInOrder(rows.map((x) => x.n), n, dir, (a, b) => zoneOfName(a) === zoneOfName(b));
    if (!r) return;
    setOrder(r);
    if (sortMode !== "mine") setSortMode("mine");
  };
  // 並べ替え：選んだカード（pick）を、タップしたカードの場所へ動かす
  const moveTo = (n, to) => {
    const r = moveToInOrder(rows.map((x) => x.n), n, to, (a, b) => zoneOfName(a) === zoneOfName(b));
    if (!r) {
      if (to !== n) showToast("同じゾーンの中でだけ動かせます");
      return;
    }
    setOrder(r);
    if (sortMode !== "mine") setSortMode("mine");
  };
  const lay = reorder ? "stack" : view;
  const groups = ZONES.map((z) => ({ ...z, rows: rows.filter((x) => deckZone(x.c) === z.id) })).filter((g) => g.rows.length);
  // 今のデッキで気になる点（フォーマットを変えたときなど）
  const problems = [];
  if (db) {
    cards.forEach((x) => {
      const cap = capOf(x.n);
      if (x.q > cap) problems.push(cap > 0 ? `《${x.n}》は${cap}枚までです` : zoneOfName(x.n) !== "main" && !fmt.extra ? `《${x.n}》は${fmt.label}では使えません` : `《${x.n}》はプレミアム殿堂なので入れられません`);
      else if (offColor(x.n)) problems.push(`《${x.n}》はパートナーの文明に入りません`);
    });
    ZONES.forEach((z) => z.max && zoneTotal(z.id) > z.max && problems.push(`${z.label}は${z.max}枚までです`));
    if (fmt.id === "duepa" && !partner && cards.length) problems.push("パートナー（コスト5以上のクリーチャー）を選んでください：カードをタップ →「パートナー」");
    if (fmt.reg) (reg.combos || []).forEach((p) => p.every((m) => cards.some((x) => normCard(x.n) === normCard(m))) && problems.push(`${p.join(" ＋ ")} はプレミアム殿堂コンビです`));
  }
  const roundBtn = (color) => ({ width: 30, height: 30, borderRadius: 15, border: "none", background: "#fff", color, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 });

  return (
    <div className="dmEd35" style={{ position: "fixed", inset: 0, zIndex: z, background: P.bg, display: "flex", flexDirection: "column", color: P.text }}>
      <style>{EDIT_LAND_CSS + "@keyframes dmlogFlash{0%{opacity:1;margin-top:0}100%{opacity:0;margin-top:-18px}}"}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 10px) 12px 8px", borderBottom: `1px solid ${P.line}`, background: P.card }}>
        <button
          onClick={() => {
            // カードが1枚もない新しいデッキは残さないので、確かめずに閉じる
            if ((isNew && !cards.length) || snap({ name, cards, fmtMode, starters, partner, memo, order }) === initialSnap || window.confirm("保存せずに閉じますか？")) onClose();
          }}
          style={{ border: "none", background: "none", color: P.sub, cursor: "pointer", display: "flex", padding: 4 }}
          aria-label="保存せずに閉じる"
        >
          <X size={20} />
        </button>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={isNew ? "デッキ名（例：5cコントロール）" : "デッキ名"} style={{ ...styles.input, flex: 1, minWidth: 0, padding: "8px 10px", fontSize: 14 }} />
        <b style={{ fontSize: 13, color: total === fmt.main ? "#3a7a3a" : total > fmt.main ? P.accent : P.text, flexShrink: 0 }}>
          {total}/{fmt.main}
        </b>
        <button onClick={() => onSave({ name, cards: cleanArts(cards), format, fmtManual: fmtMode !== "auto", starters: starters.filter((n) => cards.some((x) => x.n === n)), partner: fmt.id === "duepa" && cards.some((x) => x.n === partner) ? partner : "", memo: memo.trim(), order: cleanOrder(order, cards) })} style={{ flexShrink: 0, padding: "8px 14px", borderRadius: 18, border: "none", background: P.accent, color: "#fff", fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}>
          保存
        </button>
      </div>
      {title && <div style={{ padding: "6px 12px", fontSize: 12, color: "#fff", background: P.accent }}>{title}</div>}

      <div className="dmEd35b" style={{ flex: 1, overflowY: "auto", padding: "8px 10px" }} onClick={() => setSelected(null)}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, margin: "0 0 4px" }} onClick={(e) => e.stopPropagation()}>
          <select value={fmtMode} onChange={(e) => setFmtMode(e.target.value)} aria-label="フォーマット" style={{ ...styles.input, width: "auto", padding: "5px 8px", fontSize: 12.5 }}>
            <option value="auto">自動（{formatOf(autoFmt).label}）</option>
            {FORMATS.map((x) => (
              <option key={x.id} value={x.id}>
                {x.label}
              </option>
            ))}
          </select>
          <span style={{ fontSize: 11, color: P.sub, flex: 1, minWidth: 120 }}>{fmtMode === "auto" ? (cards.length ? `保存すると「${formatOf(autoFmt).label}」になります（${db ? autoFormatWhy(cards, db) : "カードを読み込み中"}）` : "保存の時に中身からアドバンス・オリジナル・殿堂ゼロを自動で決めます") : fmt.note}</span>
        </div>
        {cards.length > 0 && <DeckSummary list={cards.filter((x) => zoneOfName(x.n) === "main")} db={db} />}
        {problems.length > 0 && (
          <div style={{ fontSize: 11.5, color: P.accent, background: P.card, border: `1px solid ${P.accent}`, borderRadius: 6, padding: "6px 8px", margin: "4px 0" }}>
            {problems.slice(0, 6).map((t) => (
              <div key={t}>・{t}</div>
            ))}
            {problems.length > 6 && <div>ほか{problems.length - 6}件</div>}
          </div>
        )}
        {/* 担当 kernel：ツインパクト版があるふつうのカード（絵柄が同じで見分けにくい）。入れ替えボタン */}
        {db &&
          twinHints(cards, (n) => findCard(db, n)).slice(0, 4).map((h) => (
            <div key={h.n} onClick={(e) => e.stopPropagation()} style={{ fontSize: 11.5, color: P.text, background: P.card, border: `1px solid ${P.line}`, borderRadius: 6, padding: "6px 8px", margin: "4px 0", lineHeight: 1.5 }}>
              《{h.n}》はツインパクトではないカードです。同じ名前のツインパクト版もあります。
              {h.tw.map((t) => (
                <button key={t} onClick={() => { setCards((cs) => swapToTwin(cs, h.n, t)); setOrder((o) => o.map((x) => (x === h.n ? t : x))); setStarters((ss) => [...new Set(ss.map((x) => (x === h.n ? t : x)))]); if (partner === h.n) setPartner(t); }} style={{ display: "block", marginTop: 4, padding: "4px 10px", borderRadius: 14, border: `1px solid ${P.accent}`, background: P.card, color: P.accent, fontSize: 12, fontFamily: "inherit", cursor: "pointer", textAlign: "left" }}>
                  《{t}》に入れ替える
                </button>
              ))}
            </div>
          ))}
        {cards.length > 0 && (
          <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap", gap: 6, margin: "2px 0 6px" }} onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setAnalysis(true)} style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "4px 10px", borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, color: P.text, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
              <BarChart3 size={13} />
              分析
            </button>
            <button onClick={() => setMemoOpen((v) => !v)} aria-expanded={memoOpen} style={{ display: "inline-flex", alignItems: "center", gap: 3, marginLeft: -2, marginRight: "auto", padding: "4px 10px", borderRadius: 14, border: `1px solid ${memoOpen || memo.trim() ? P.accent : P.line}`, background: memoOpen ? P.accent : P.card, color: memoOpen ? "#fff" : P.text, fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
              <NotebookPen size={13} />
              メモ{memo.trim() && !memoOpen ? "あり" : ""}
            </button>
            <select value={sortMode} onChange={(e) => setSortMode(e.target.value)} aria-label="並べる順" style={{ ...styles.input, width: "auto", padding: "4px 6px", fontSize: 12 }}>
              {DECK_SORTS.map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
            <button onClick={() => { setReorder((v) => !v); setSelected(null); setPick(null); }} aria-pressed={reorder} style={{ display: "inline-flex", alignItems: "center", gap: 3, padding: "4px 10px", borderRadius: 14, border: `1px solid ${reorder ? P.accent : P.line}`, background: reorder ? P.accent : P.card, color: reorder ? "#fff" : P.text, fontSize: 12, fontWeight: reorder ? 700 : 400, fontFamily: "inherit", cursor: "pointer" }}>
              <ArrowUpDown size={13} />
              {reorder ? "完了" : "並べ替え"}
            </button>
            {!reorder && <span style={{ fontSize: 11.5, color: P.sub }}>並べ方</span>}
            {!reorder && <LayoutToggle P={P} value={view} onChange={setView} />}
          </div>
        )}
        {cards.length > 0 && reorder && (
          <div onClick={(e) => e.stopPropagation()} style={{ fontSize: 11.5, color: P.text, background: P.card, border: `1px solid ${P.accent}`, borderRadius: 6, padding: "6px 8px", margin: "0 0 6px", lineHeight: 1.5 }}>
            {pick ? `《${pick}》を置きたい場所のカードをタップしてください（もう一度《${pick}》をタップでやめる）。↑↓ で1つずつも動かせます。` : "動かしたいカードをタップ → 置きたい場所のカードをタップで、その場所へ動きます（同じゾーンの中で）。動かすと「自分で並べた順」になり、デッキと一緒に保存されます。終わったら「完了」。"}
          </div>
        )}
        {cards.length > 0 && memoOpen && (
          <div onClick={(e) => e.stopPropagation()} style={{ margin: "0 0 8px" }}>
            <textarea value={memo} onChange={(e) => setMemo(e.target.value.slice(0, 1000))} rows={4} placeholder="回し方・入れ替えの理由など（デッキと一緒に保存されます）" style={{ ...styles.input, width: "100%", boxSizing: "border-box", padding: "8px 10px", fontSize: 13.5, lineHeight: 1.5, resize: "vertical" }} />
          </div>
        )}
        {cards.length === 0 ? (
          <div style={{ ...styles.empty, marginTop: 20 }}>
            下に並んでいるカード（よく入力するカード・新しいカード）を上にフリックするとデッキに1枚追加、タップで詳細が出ます。カード名を入れるか「条件」で絞り込んで探すこともできます。デッキに入ったカードは、右にフリックで1枚増やす・左にフリックで1枚減らせます。
          </div>
        ) : (
          groups.map((g) => (
          <div key={g.id} style={{ marginBottom: 8 }}>
          {(groups.length > 1 || g.id !== "main") && (
            <div style={{ fontSize: 12, fontWeight: 700, color: P.sub, margin: "6px 0 4px" }}>
              {g.label}　{g.rows.reduce((s, x) => s + x.q, 0)}{g.id === "main" ? `/${fmt.main}` : g.max ? `/${g.max}` : ""}枚
            </div>
          )}
          <div style={{ display: "grid", gridTemplateColumns: lay === "spread" ? "repeat(8, 1fr)" : `repeat(auto-fill, minmax(${reorder ? 84 : 70}px, 1fr))`, gap: lay === "spread" ? 3 : 6 }}>
            {(lay === "spread" ? g.rows.flatMap((x) => Array.from({ length: x.q }, (_, i) => ({ ...x, i }))) : g.rows).map((x) => (
              <div
                key={`${x.n}#${x.i || 0}`}
                style={{ position: "relative", touchAction: reorder ? "manipulation" : "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  // −・＋などのボタンを押したときは指を追わない（追うとクリックがボタンに届かず減らせない）
                  if (e.target.closest && e.target.closest("button")) {
                    swipe.current = null;
                    return;
                  }
                  if (reorder) {
                    swipe.current = null;
                    return;
                  }
                  swipe.current = { ...ptAt(e), t: Date.now(), used: false };
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                onPointerUp={(e) => {
                  const st = swipe.current;
                  if (!st) return;
                  const dx = ptAt(e).x - st.x;
                  const dy = ptAt(e).y - st.y;
                  // 上・右にフリックで1枚追加、下・左にフリックで1枚減らす
                  // 横は、はっきり横に（縦の1.5倍より大きく）速く（0.6秒以内に40px以上）動かしたときだけ
                  const vert = Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx);
                  const horiz = !vert && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - (st.t || 0) < 600;
                  if (vert || horiz) {
                    st.used = true;
                    if (vert ? dy < 0 : dx > 0) {
                      if (qtyOf(x.n) < capOf(x.n)) bumpFlash(x.n, "+1");
                      add(x.n);
                    } else {
                      sub(x.n);
                      bumpFlash(x.n, "−1");
                    }
                  }
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (reorder) {
                    if (!pick) setPick(x.n);
                    else {
                      if (pick !== x.n) moveTo(pick, x.n);
                      setPick(null);
                    }
                    return;
                  }
                  if (swipe.current && swipe.current.used) return;
                  setSelected(selected === `${x.n}#${x.i || 0}` ? null : `${x.n}#${x.i || 0}`);
                }}
              >
                {flash && flash.n === x.n && (lay !== "spread" || (x.i || 0) === 0) && (
                  <span key={flash.t} style={{ position: "absolute", left: "50%", top: "40%", transform: "translate(-50%,-50%)", zIndex: 2, padding: "2px 8px", borderRadius: 10, background: flash.d === "+1" ? "#3a7a3a" : flash.d === "−1" ? P.accent : "rgba(0,0,0,.8)", whiteSpace: "nowrap", color: "#fff", fontSize: 13, fontWeight: 700, pointerEvents: "none", animation: "dmlogFlash .7s ease-out forwards" }}>
                    {flash.d}
                  </span>
                )}
                <CardImage card={x.c} name={x.n} img={x.c ? copyArt(x.c, x, x.i || 0) : undefined} width={70} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7", outline: selected === `${x.n}#${x.i || 0}` || (reorder && pick === x.n) ? `3px solid ${P.accent}` : "none", opacity: reorder && pick && pick !== x.n && zoneOfName(pick) !== zoneOfName(x.n) ? 0.4 : 1 }} />
                {fmt.id === "duepa" && partner === x.n && (x.i || 0) === 0 && (
                  <span style={{ position: "absolute", left: 2, top: 2, display: "flex", alignItems: "center", gap: 2, padding: "1px 5px", borderRadius: 8, background: "#c9a64a", color: "#fff", fontSize: 10, fontWeight: 700 }}>
                    <Crown size={10} />
                    パートナー
                  </span>
                )}
                {lay !== "spread" && <span style={{ position: "absolute", right: 2, ...(reorder ? { top: 2 } : { bottom: 2 }), padding: "1px 6px", borderRadius: 9, background: "rgba(0,0,0,.75)", color: "#fff", fontSize: 11.5, fontWeight: 700 }}>×{x.q}</span>}
                {reorder && pick === x.n && (
                  <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, display: "flex", justifyContent: "space-between", gap: 4, padding: 3, background: "linear-gradient(transparent, rgba(0,0,0,.55))", borderRadius: "0 0 4px 4px" }}>
                    <button onClick={(e) => { e.stopPropagation(); moveCard(x.n, -1); }} aria-label={`《${x.n}》を前へ`} style={{ ...roundBtn(P.text), width: 36, height: 36, borderRadius: 18, flexShrink: 0 }}>
                      <ArrowUp size={19} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); moveCard(x.n, 1); }} aria-label={`《${x.n}》を後ろへ`} style={{ ...roundBtn(P.text), width: 36, height: 36, borderRadius: 18, flexShrink: 0 }}>
                      <ArrowDown size={19} />
                    </button>
                  </div>
                )}
                {selected === `${x.n}#${x.i || 0}` && (
                  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, background: "rgba(0,0,0,.45)", borderRadius: 4 }}>
                    <div style={{ display: "flex", gap: lay === "spread" ? 2 : 6 }}>
                      <button onClick={(e) => { e.stopPropagation(); sub(x.n); }} aria-label="1枚減らす" style={lay === "spread" ? { ...roundBtn(P.accent), width: 20, height: 20 } : roundBtn(P.accent)}>
                        <Minus size={16} />
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); add(x.n); }} aria-label="1枚増やす" style={lay === "spread" ? { ...roundBtn("#3a7a3a"), width: 20, height: 20 } : roundBtn("#3a7a3a")}>
                        <Plus size={16} />
                      </button>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); setZoom(x); }} style={{ border: "none", background: "rgba(255,255,255,.9)", borderRadius: 10, fontSize: 10.5, padding: lay === "spread" ? "2px 4px" : "2px 8px", whiteSpace: "nowrap", fontFamily: "inherit", cursor: "pointer" }}>
                      拡大
                    </button>
                    {x.c && x.c.v && x.c.v.length > 0 && (
                      <button onClick={(e) => { e.stopPropagation(); setArtFor({ n: x.n, i: x.i || 0 }); setSelected(null); }} style={{ border: "none", background: "rgba(255,255,255,.9)", borderRadius: 10, fontSize: 10.5, padding: lay === "spread" ? "2px 4px" : "2px 8px", whiteSpace: "nowrap", fontFamily: "inherit", cursor: "pointer" }}>
                        絵柄
                      </button>
                    )}
                    {fmt.id === "duepa" && partner !== x.n && canBePartner(x.c) && (
                      <button onClick={(e) => { e.stopPropagation(); setPartner(x.n); setSelected(null); }} style={{ border: "none", background: "#c9a64a", color: "#fff", borderRadius: 10, fontSize: 10.5, padding: lay === "spread" ? "2px 4px" : "2px 8px", whiteSpace: "nowrap", fontFamily: "inherit", cursor: "pointer" }}>
                        パートナー
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          </div>
          ))
        )}
        {cards.length > 0 && !reorder && <div style={{ fontSize: 10.5, color: P.sub, marginTop: 2 }}>デッキのカード：右フリックで1枚増やす・左フリックで1枚減らす（上・下フリックも同じ）、タップで拡大など</div>}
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
        <div style={{ fontSize: 10.5, color: P.sub, marginTop: 6 }}>
          殿堂レギュレーション：{regNow.date ? `${regNow.date.replace(/-0?/g, "/").replace(/^(\d+)\//, "$1年").replace(/\/(\d+)$/, "月$1日")}適用分` : "公式の最新"}（公式サイトから自動で更新）
        </div>
        {pasteOpen && (
          <div style={{ marginTop: 6 }} onClick={(e) => e.stopPropagation()}>
            <textarea value={pasteText} onChange={(e) => setPasteText(e.target.value)} rows={8} placeholder={"1行に1種類\n4 終末の時計 ザ・クロック\n天災 デドダム ×4"} style={{ ...styles.input, fontSize: 12.5, resize: "vertical" }} />
            <button
              onClick={() => {
                const parsed = [];
                parseDeckText(pasteText).forEach((x) => {
                  const n = physicalName(db, nickOne(db, x.n));
                  const hit = parsed.find((y) => y.n === n);
                  if (hit) hit.q += x.q;
                  else parsed.push({ ...x, n });
                });
                const over = parsed.filter((x) => x.q > capOf(x.n));
                const next = parsed.map((x) => ({ ...x, q: Math.min(x.q, capOf(x.n)) }));
                if (over.length) window.alert(`入れられる枚数を超えたカードを減らしました（${fmt.label}のルール・ゾーンの上限による）：\n${over.map((x) => `${x.n} → ${Math.min(x.q, capOf(x.n))}枚`).join("\n")}`);
                bumpCardUsage(next.filter((x) => !cards.some((y) => y.n === x.n)).map((x) => x.n));
                const pairs = (fmt.reg ? reg.combos || [] : []).filter((p) => p.every((m) => next.some((x) => x.q > 0 && normCard(x.n) === normCard(m))));
                if (pairs.length) window.alert(`次のカードはプレミアム殿堂コンビなので、組み合わせて入れられません：\n${pairs.map((p) => p.join(" ＋ ")).join("\n")}`);
                setCards(next.filter((x) => x.q > 0));
                setPasteOpen(false);
              }}
              style={styles.addMatchToTournamentBtn}
            >
              この内容にする
            </button>
          </div>
        )}
      </div>

      <div className="dmEd35t" style={{ position: "relative", borderTop: `1px solid ${P.line}`, background: P.tray }}>
        {panel && <FilterPanel f={f} styles={styles} onClose={() => setPanel(false)} />}
        {toast && (
          <div style={{ position: "absolute", left: 12, right: 12, bottom: "calc(100% + 8px)", padding: "8px 12px", borderRadius: 8, background: "rgba(0,0,0,.82)", color: "#fff", fontSize: 13, textAlign: "center", zIndex: 3, pointerEvents: "none" }}>
            {toast.msg}
          </div>
        )}
        {resultsOpen && (
          <div
            onScroll={(e) => {
              // 候補は全部出す（重くならないよう、右端に近づいたら続きを描く）
              const el = e.currentTarget;
              if (active && hits.length > f.limit && el.scrollLeft + el.clientWidth > el.scrollWidth - 600) f.setLimit((v) => v + 60);
            }}
            style={{ display: "flex", gap: 6, overflowX: "auto", padding: "8px 8px 4px", minHeight: 40 }}
          >
            {loading && <div style={{ fontSize: 12, color: P.sub, padding: 8 }}>カードデータを読み込み中…</div>}
            {db && !active && freq.length === 0 && <div style={{ fontSize: 12, color: P.sub, padding: "6px 4px" }}>カード名を入れるか「条件」で絞り込むと、ここにカードが並びます</div>}
            {db && active && hits.length === 0 && <div style={{ fontSize: 12, color: P.sub, padding: "6px 4px" }}>該当するカードがありません</div>}
            {(active ? hits.slice(0, f.limit) : freq).map((c) => {
              const n = qtyOf(c.n);
              return (
                <div
                  key={c.n}
                  style={{ position: "relative", flexShrink: 0, touchAction: "pan-x", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" }}
                  onDragStart={(e) => e.preventDefault()}
                  onPointerDown={(e) => {
                    // 指を離した場所がカードの外でも分かるように、画面全体で離したことを受け取る
                    const st = { ...ptAt(e), used: false };
                    traySwipe.current = st;
                    const up = (ev) => {
                      window.removeEventListener("pointerup", up);
                      window.removeEventListener("pointercancel", up);
                      if (ev.type !== "pointerup") return;
                      const dx = ptAt(ev).x - st.x;
                      const dy = ptAt(ev).y - st.y;
                      // 上にフリックで1枚追加、下にフリックで1枚減らす（タップでも1枚追加）
                      if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) {
                        st.used = true;
                        const pn = physicalName(db, c.n);
                        if (dy < 0) {
                          if (qtyOf(pn) < capOf(pn)) bumpFlash(c.n, "+1");
                          bumpCardUsage(c.n);
                          add(c.n);
                        } else if (qtyOf(pn) > 0) {
                          sub(pn);
                          bumpFlash(c.n, "−1");
                        }
                      }
                    };
                    window.addEventListener("pointerup", up);
                    window.addEventListener("pointercancel", up);
                  }}
                  onClickCapture={(e) => {
                    if (traySwipe.current && traySwipe.current.used) {
                      e.stopPropagation();
                      traySwipe.current = null;
                    }
                  }}
                >
                  {flash && flash.n === c.n && (
                    <span key={flash.t} style={{ position: "absolute", left: "50%", top: "40%", transform: "translate(-50%,-50%)", zIndex: 2, padding: "2px 8px", borderRadius: 10, background: flash.d === "+1" ? "#3a7a3a" : flash.d === "−1" ? P.accent : "rgba(0,0,0,.8)", whiteSpace: "nowrap", color: "#fff", fontSize: 13, fontWeight: 700, pointerEvents: "none", animation: "dmlogFlash .7s ease-out forwards" }}>
                      {flash.d}
                    </span>
                  )}
                  <CardImage card={c} width={84} onClick={() => setZoom({ c, n: c.n, tray: true })} />
                  {n > 0 && <span style={{ position: "absolute", left: 3, top: 3, padding: "1px 6px", borderRadius: 9, background: P.accent, color: "#fff", fontSize: 11, fontWeight: 700 }}>{n}</span>}
                  {regulationOf(c.n) && <span style={{ position: "absolute", left: 3, bottom: 3, padding: "1px 5px", borderRadius: 4, background: regulationOf(c.n) === "premium" ? "#222" : "#b5402e", color: "#fff", fontSize: 10, fontWeight: 700 }}>{regulationOf(c.n) === "premium" ? "プレ殿" : "殿堂"}</span>}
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
            {active && hits.length > f.limit && <div style={{ flexShrink: 0, width: 40, alignSelf: "center", fontSize: 11, color: P.sub }}>…</div>}
          </div>
        )}
        {resultsOpen && !panel && <QuickFilters f={f} />}
        {active && resultsOpen && <div style={{ fontSize: 10.5, color: P.sub, padding: "0 10px" }}>{hits.length.toLocaleString()}件・タップで詳細、上フリックで1枚追加、下フリックで1枚減らす</div>}
        {!active && resultsOpen && freq.length > 0 && <div style={{ fontSize: 10.5, color: P.sub, padding: "0 10px" }}>{Object.keys(readUsage()).length ? "よく入力するカード・新しいカード" : "新しいカード"}・タップで詳細、上フリックで1枚追加、下フリックで1枚減らす</div>}
        <SearchBar
          f={f}
          styles={styles}
          panel={panel}
          setPanel={setPanel}
          closeLabel={resultsOpen ? "閉じる" : "一覧"}
          closeIcon={resultsOpen ? <X size={18} /> : <ChevronUp size={18} />}
          onCloseBtn={() => {
            setPanel(false);
            setResultsOpen((v) => !v);
          }}
        />
      </div>
      {zoom && (() => {
        const pn = physicalName(db, zoom.n);
        const q = qtyOf(pn);
        const btn = { width: 44, height: 36, borderRadius: 8, border: "none", background: "rgba(255,255,255,.18)", color: "#fff", fontSize: 18, fontWeight: 700, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" };
        return (
          <CardZoom
            card={zoom.c}
            name={zoom.n}
            img={zoom.c ? copyArt(zoom.c, cards.find((x) => x.n === zoom.n), zoom.i || 0) : undefined}
            onClose={() => setZoom(null)}
            footer={
              <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#fff" }}>
                <button onClick={() => q > 0 && sub(pn)} disabled={q <= 0} style={{ ...btn, opacity: q > 0 ? 1 : 0.4 }} aria-label="1枚減らす">
                  <Minus size={18} />
                </button>
                <span style={{ fontSize: 14, minWidth: 74, textAlign: "center" }}>デッキに{q}枚</span>
                <button onClick={() => { bumpCardUsage(zoom.n); add(zoom.n); }} style={btn} aria-label="1枚増やす">
                  <Plus size={18} />
                </button>
              </div>
            }
          />
        );
      })()}
      {artFor && (() => {
        const e = cards.find((x) => x.n === artFor.n);
        const c = e && findCard(db, e.n);
        if (!e || !c) return null;
        return <DeckArtSheet card={c} entry={e} start={Math.min(artFor.i, e.q - 1)} onSet={(i, img, all) => setCopyArt(e.n, i, img, all)} onClose={() => setArtFor(null)} />;
      })()}
      {analysis && (
        <React.Suspense fallback={<LazyFallback />}>
          <DeckAnalysis rows={rows} starters={starters} setStarters={setStarters} onClose={() => setAnalysis(false)} />
        </React.Suspense>
      )}
    </div>
  );
}

// カード図鑑（全画面）：検索結果をカード画像で並べ、タップで詳細。下の検索バーと条件パネルはデッキ作成と同じ
export function CardBrowserScreen({ styles, deckProfiles, deckLists, matches, onAddToDeck, onClose, embedded, headerSlot }) {
  const f = useCardSearch();
  // 下のタブの中に置くときは、タブバーの高さだけ下を空ける
  const [navH, setNavH] = useState(0);
  useEffect(() => {
    if (!embedded) return;
    const m = () => {
      const nav = document.querySelector('nav[aria-label="画面の切り替え"]');
      setNavH(nav ? nav.offsetHeight : 0);
    };
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, [embedded]);
  const { db, loading, hits, active } = f;
  const P = palette();
  const [panel, setPanel] = useState(false);
  const [detail, setDetail] = useState(null);
  const [zoom, setZoom] = useState(null);
  const [targetDeck, setTargetDeck] = useState("");
  const [addedMsg, setAddedMsg] = useState("");
  const usage = useMemo(() => {
    const decks = {};
    const push = (k, v) => (decks[k] = decks[k] || []).push(v);
    (deckLists || []).forEach((l) => (l.cards || []).forEach((x) => push(normCard(x.n), `${l.name}（${x.q}枚）`)));
    (deckProfiles || []).forEach((p) => (p.cards || []).forEach((x) => push(normCard(x.n), `図鑑：${p.deckType}（${x.q}枚）`)));
    const seen = {};
    keyCardStats(matches).forEach((s) => (seen[normCard(s.name)] = s));
    return { decks, seen };
  }, [deckProfiles, deckLists, matches]);
  const inDecks = detail ? usage.decks[detail._n] || [] : [];
  const seen = detail ? usage.seen[detail._n] : null;

  return (
    <div style={{ position: "fixed", left: 0, right: 0, top: 0, bottom: embedded ? navH : 0, zIndex: embedded ? 30 : 250, background: P.bg, display: "flex", flexDirection: "column", color: P.text }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(var(--sa-top, env(safe-area-inset-top, 0px)) + 10px) 12px 10px", borderBottom: `1px solid ${P.line}`, background: P.card }}>
        {embedded ? (
          <div style={{ flex: 1, minWidth: 0 }}>{headerSlot}</div>
        ) : (
          <>
            <button onClick={onClose} style={{ border: "none", background: "none", color: P.sub, cursor: "pointer", display: "flex", padding: 4 }} aria-label="閉じる">
              <X size={20} />
            </button>
            <span style={{ ...styles.deckDbTitle, flex: 1 }}>カード図鑑</span>
          </>
        )}
        {/* デッキタブに埋め込むときは見出しに切りかえボタンが入るので、種類の数は下の説明の行に出す（ボタンが押しつぶされないように） */}
        {!embedded && <span style={{ fontSize: 11.5, color: P.sub, whiteSpace: "nowrap", flexShrink: 0 }}>{db ? `${db.list.length.toLocaleString()}種類` : ""}</span>}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "8px 10px" }}>
        {loading && <div style={styles.empty}>カードデータを読み込み中…</div>}
        {db && !active && (
          <div style={{ fontSize: 11, color: P.sub, marginBottom: 6 }}>
            {embedded && `全${db.list.length.toLocaleString()}種類。`}{Object.keys(readUsage()).length ? "よく入力するカード・新しいカード" : "新しいカード"}（下の検索欄にカード名を入れるか「条件」で絞り込めます。タップで詳しい情報）
          </div>
        )}
        {db && active && hits.length === 0 && <div style={styles.empty}>該当するカードがありません</div>}
        {active && hits.length > 0 && <div style={{ fontSize: 11, color: P.sub, marginBottom: 6 }}>{hits.length.toLocaleString()}件</div>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(80px, 1fr))", gap: 6 }}>
          {(active ? hits.slice(0, f.limit) : db ? suggestCards(db, 60) : []).map((c) => (
            <div key={c.n} style={{ minWidth: 0 }}>
              <CardImage card={c} width={80} onClick={() => setDetail(c)} style={{ width: "100%", height: "auto", aspectRatio: "5 / 7" }} />
            </div>
          ))}
        </div>
        {hits.length > f.limit && (
          <button onClick={() => f.setLimit((v) => v + 60)} style={{ ...styles.addMatchToTournamentBtn, width: "100%", justifyContent: "center", marginTop: 8 }}>
            さらに表示（残り{(hits.length - f.limit).toLocaleString()}件）
          </button>
        )}
        <div style={{ fontSize: 10.5, color: P.sub, marginTop: 12, lineHeight: 1.5 }}>
          カード画像は公式サイトのものをその場で表示しています（アプリには保存していません）。カード情報・効果文：デュエル・マスターズ Wiki（非公式）の各カードページから収集
        </div>
      </div>

      <div style={{ position: "relative", borderTop: `1px solid ${P.line}`, background: P.tray }}>
        {panel && <FilterPanel f={f} styles={styles} onClose={() => setPanel(false)} />}
        {!panel && <QuickFilters f={f} />}
        <SearchBar
          f={f}
          styles={styles}
          panel={panel}
          setPanel={setPanel}
          closeLabel={embedded ? "クリア" : "閉じる"}
          closeIcon={<X size={18} />}
          onCloseBtn={
            embedded
              ? () => {
                  f.setQ("");
                  f.clearConds();
                  setPanel(false);
                }
              : onClose
          }
        />
      </div>

      {detail && (
        <div onClick={() => setDetail(null)} style={{ position: "fixed", left: 0, right: 0, top: 0, bottom: embedded ? navH : 0, zIndex: 260, background: "rgba(0,0,0,.45)", display: "flex", alignItems: "flex-end" }}>
          {/* 下のタブの上で止める（タブの裏に「＋1枚」「Wikiで詳しく見る」が隠れていた） */}
          <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxHeight: "85%", overflowY: "auto", background: P.card, borderRadius: "14px 14px 0 0", padding: "14px 14px calc(var(--sa-bottom, env(safe-area-inset-bottom, 0px)) + 14px)", boxSizing: "border-box" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
              <CivDots civs={cardFaces(detail).flatMap((x) => x.c || []).filter((v, i, a) => a.indexOf(v) === i)} />
              <b style={{ flex: 1, fontSize: 15 }}>{detail.n}</b>
              <button onClick={() => setDetail(null)} style={{ border: "none", background: "none", color: P.sub, cursor: "pointer", display: "flex" }} aria-label="閉じる">
                <X size={20} />
              </button>
            </div>
            <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
              <CardImage card={detail} width={120} onClick={() => setZoom(detail)} />
              <div style={{ flex: 1, minWidth: 0 }}>
                {detail.y && <div style={{ fontSize: 10.5, color: P.sub }}>{detail.y}</div>}
                <CardInfo card={detail} styles={styles} />
              </div>
            </div>
            <SimilarCards card={detail} cards={db && db.list} styles={styles} onPick={setDetail} />
            {onAddToDeck && (
              <div style={{ display: "flex", gap: 6, marginTop: 10, alignItems: "center" }}>
                <select value={targetDeck} onChange={(e) => setTargetDeck(e.target.value)} style={{ ...styles.input, padding: "8px 8px", fontSize: 13, flex: 1, minWidth: 0 }}>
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
                    const r = onAddToDeck(targetDeck, detail.n);
                    if (r && r.id) setTargetDeck(r.id);
                    setAddedMsg(`「${r ? r.name : ""}」に1枚追加しました`);
                    setTimeout(() => setAddedMsg(""), 1800);
                  }}
                  style={{ ...styles.chip, ...styles.chipActive, flexShrink: 0, padding: "8px 14px", opacity: targetDeck ? 1 : 0.5 }}
                >
                  ＋1枚
                </button>
              </div>
            )}
            {addedMsg && <div style={{ fontSize: 11.5, color: "#3a7a3a", marginTop: 4 }}>{addedMsg}</div>}
            {inDecks.length > 0 && <div style={{ fontSize: 12, color: P.text, marginTop: 8 }}>入っているデッキ：{inDecks.join("、")}</div>}
            {seen && (
              <div style={{ fontSize: 12, color: P.text, marginTop: 4 }}>
                対戦で見た回数：{seen.n}回（{seen.win}勝{seen.lose}敗）
              </div>
            )}
            <a
              href={`https://dmwiki.net/${encodeURIComponent(`《${detail.n}》`).replace(/%20/g, "+")}`}
              target="_blank"
              rel="noopener noreferrer"
              style={{ fontSize: 12, color: P.sub, display: "inline-block", marginTop: 8 }}
            >
              Wikiで詳しく見る
            </a>
          </div>
        </div>
      )}
      {zoom && <CardZoom card={zoom} onClose={() => setZoom(null)} />}
    </div>
  );
}

// 対戦記録に「使ったデッキリスト」を付ける。記録にはその時点の中身を写して保存する（あとでリストを直しても過去の記録は変わらない）
export function MatchDeckListPicker({ styles, lists, value, onChange }) {
  const P = palette();
  const [editing, setEditing] = useState(false);
  const sorted = [...(lists || [])].sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
  const linkBtn = { border: "none", background: "none", fontSize: 12, fontFamily: "inherit", cursor: "pointer", padding: 0 };
  return (
    <div>
      {value ? (
        <div style={{ border: `1px solid ${P.line}`, borderRadius: 6, padding: "4px 8px 8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 2 }}>
            <b style={{ flex: 1, fontSize: 13, minWidth: 0 }}>
              {value.name}
              {value.edited && <span style={{ fontSize: 10.5, fontWeight: 400, color: P.accent }}>（この対戦用に修正）</span>}
            </b>
            <button onClick={() => onChange(null)} style={{ ...linkBtn, color: P.accent }}>
              外す
            </button>
          </div>
          <DeckListView list={value.cards} title={value.name} />
          <button
            onClick={() => setEditing(true)}
            style={{ width: "100%", marginTop: 8, padding: "9px 0", borderRadius: 6, border: `1.5px solid ${P.accent}`, background: "transparent", color: P.accent, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}
          >
            <Pencil size={14} />
            この対戦に保存するリストだけ修正する
          </button>
        </div>
      ) : null}
      {sorted.length > 0 ? (
        <select
          value=""
          onChange={(e) => {
            const l = sorted.find((x) => x.id === e.target.value);
            if (l) onChange({ id: l.id, name: l.name, cards: l.cards || [], format: l.format, fmtManual: !!l.fmtManual, starters: l.starters, partner: l.partner });
          }}
          style={{ ...styles.input, padding: "8px 8px", fontSize: 13.5, marginTop: value ? 6 : 0 }}
        >
          <option value="">{value ? "別のデッキリストに変える" : "作成したデッキリストから選ぶ"}</option>
          {sorted.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}（{(l.cards || []).reduce((s, x) => s + x.q, 0)}枚）
            </option>
          ))}
        </select>
      ) : (
        !value && <div style={styles.hintText}>下の「デッキ」タブで作ったリストを、この対戦の記録に付けられます</div>
      )}
      {value && <div style={{ ...styles.hintText, marginTop: 4 }}>修正しても元のデッキリストは変わりません。</div>}
      {editing && value && (
        <DeckEditorScreen
          styles={styles}
          initial={{ name: value.name, cards: value.cards || [], format: value.format, fmtManual: !!value.fmtManual, starters: value.starters, partner: value.partner, order: value.order || [] }}
          isNew={false}
          title="この対戦用に修正中（元のリストは変わりません）"
          onClose={() => setEditing(false)}
          onSave={({ name, cards, format, fmtManual, starters, partner, order }) => {
            onChange({ ...value, name: (name || "").trim() || value.name, cards, format, fmtManual: !!fmtManual, starters, partner, ...(order && order.length ? { order } : {}), edited: true });
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}
