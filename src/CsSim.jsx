// CSシミュレーター（持ち主だけ。自己対戦で鍛えるCPU と同じコードで開く場所に置く。2026-12-23〜）の画面。
// 使用デッキ分布の画像 → デッキ名と人数 → リストを当てる（なければ DUEL HUB を探す・AI の仮のリスト）→ 本物の CPU 対戦で相性を測る
// → 人数どおりの CS を何回も回して優勝回数の多い順に出す → 集めたリストを CPU の「相手のデッキを読む」に入れる提案（改善の提案）。
// 自分のデッキを持った1人を混ぜられる（cs.me。12-27。画面は CsMe.jsx）。
// 計算は src/csSim.js。相性は画面を開いている間だけ1試合ずつ測る（端末を重くしない。閉じれば止まる）。
import React, { useEffect, useMemo, useRef, useState } from "react";
import { palette, useCards, findCard, normCard } from "./cards.jsx";
import { readGeminiKey, callGeminiVision, callGemini, geminiErrText } from "./gemini.js";
import { shrinkImage } from "./shrinkImage.js";
import { loadTier } from "./tierSamples.js";
import { loadLeague } from "./envLeague.js";
import { realGame, deckSig } from "./build/buildReal.js";
import { propose } from "./cpuPropose.js";
import {
  READ_PROMPT, READ_SCHEMA, parseDist, parseDistText, hashSig, loadCsBench, saveCsBench, addCsGame, recOf, winProb, nextCsJob, coverage,
  simulate, defaultCut, loadCs, saveCs, csDecksProposal, distFromShares,
  withMe, pickList, pickOwn, meCoverage, meSummary,
} from "./csSim.js";
import CsRules from "./CsRules.jsx";
import { cleanRule, ruleOf, ruleErr } from "./csRules.js";
import CsPlay from "./CsPlay.jsx";
import { loadPlay, savePlay, newPlay, probOf, record } from "./csPlay.js";
import { askBox } from "./askBox.jsx";
import { MePick, MeRow, MeResult, meLists } from "./CsMe.jsx";

const SRC = { tier: "今週のサンプル", mine: "自分のデッキ", dhub: "DUEL HUB", ai: "AIの仮のリスト" };

// カード名をアプリのカード名にそろえる（ツインパクトの片面だけでも、1つに決まれば）。→ { cards, un }
function resolveCards(db, list) {
  const agg = new Map();
  const un = [];
  (list || []).forEach((x) => {
    const raw = x.n || x.name;
    const q = +x.q || 0;
    if (!raw || q <= 0) return;
    let c = findCard(db, raw);
    if (!c && db && db.list) {
      const k = normCard(String(raw).split(/[/／]/)[0]);
      const hits = k.length >= 3 ? db.list.filter((d) => d._n && d._n.startsWith(k)) : [];
      if (hits.length === 1) c = hits[0];
    }
    if (!c) return un.push(raw);
    agg.set(c.n, Math.min(4, (agg.get(c.n) || 0) + q));
  });
  return { cards: [...agg].map(([n, q]) => ({ n, q })), un };
}
const hOf = (cards) => hashSig(deckSig(cards));
const total = (cards) => (cards || []).reduce((n, x) => n + (+x.q || 0), 0);
// 40枚にそろえる（足りなければ多く入れているカードから4枚まで増やす）。そろわなければ null
function fill40(cards) {
  const cs = cards.map((x) => ({ ...x }));
  let t = total(cs);
  if (t > 40) return null;
  const order = [...cs].sort((a, b) => b.q - a.q);
  for (const x of order) {
    while (t < 40 && x.q < 4) x.q++, t++;
  }
  return t === 40 ? cs : null;
}
const BY_HAND = "下の欄に「デッキ名 人数」を1行ずつ貼っても始められます。";
// やり直している間に出す理由
const WHY = { busy: "混み合っているので", minute: "混み合っているので", quota: "今日の回数を使い切ったので", timeout: "返事が遅いので", net: "通信が切れたので" };

export default function CsSim({ onClose, myLists = [], profiles = [], metaShares = [] }) {
  const P = palette();
  const { db } = useCards();
  const [cs, setCs] = useState(() => loadCs());
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [text, setText] = useState("");
  const [per, setPer] = useState(() => (cs && cs.per) || 2);
  const [runs, setRuns] = useState(1000);
  const [people, setPeople] = useState(64); // 週間使用率で回す時の参加人数
  const shareWeek = metaShares.reduce((a, e) => (e && e.weekKey > a ? e.weekKey : a), "");
  const [measuring, setMeasuring] = useState(false);
  const [now, setNow] = useState("");
  const [benchVer, setBenchVer] = useState(0);
  const abortRef = useRef(null);
  const shotRef = useRef(""); // 読んだ画像（縮めた JPEG の base64）
  const [again, setAgain] = useState(false); // 「もう一度読む」を出す
  const put = (v) => setCs(saveCs({ ...v }));
  const [mePer, setMePer] = useState(() => (cs && cs.mePer) || 6); // 自分の1人が入る組の試合数
  const [picking, setPicking] = useState(false);
  const [play, setPlay] = useState(() => loadPlay()); // 自分でプレイして参加している大会（csPlay.js）
  const [playOpen, setPlayOpen] = useState(false);
  // 自分の1人：保存したデッキを直したら、直した後のリストを使う（40枚でなくなった・消えた時は、選んだ時のまま）
  const mine = useMemo(() => meLists(db, myLists), [db, myLists]);
  const live = cs && cs.me ? mine.find((l) => l.id === cs.me.id) : null;
  const me = useMemo(() => (cs && cs.me ? (live ? { id: live.id, name: live.name, cards: live.cards } : cs.me) : null), [cs, live]);
  const meH = me ? hOf(me.cards) : "";
  const mix = useMemo(() => withMe(cs, me, cleanRule(cs && cs.rule).people), [cs, me]);
  const R = useMemo(() => ruleOf(cs, mix.players), [cs, mix]); // 大会のルール（csRules.js）

  // 今週のサンプルどうしの組は、環境デッキどうしのCPU対戦の結果も使う
  const extra = useMemo(() => {
    const lg = loadLeague();
    const byH = {};
    Object.entries(lg.sigs || {}).forEach(([k, sig]) => (byH[hashSig(sig)] = k));
    return (ha, hb) => {
      const ka = byH[ha];
      const kb = byH[hb];
      if (!ka || !kb) return null;
      const r = (lg.pairs || {})[ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`];
      if (!r) return null;
      return ka < kb ? { w: r.w || 0, l: r.l || 0 } : { w: r.l || 0, l: r.w || 0 };
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [benchVer]);
  const types = useMemo(
    () => mix.rows.map((d) => ({ name: d.name, count: d.count, cards: d.list ? d.list.cards : null, h: d.list ? hOf(d.list.cards) : "", ...(d.me ? { me: true } : {}) })),
    [mix]
  );
  const bench = useMemo(() => loadCsBench(), [benchVer]); // eslint-disable-line react-hooks/exhaustive-deps
  const cov = useMemo(() => coverage(types, bench, per, extra), [types, bench, per, extra]);
  const meCov = useMemo(() => meCoverage(types, bench, mePer, extra), [types, bench, mePer, extra]);
  const want = useRef(null); // 測っている間に人数やリストを変えたら、次の試合から新しいほうで
  want.current = { types, per, mePer, extra };

  // ---- 1. 分布を読む ----
  // 選んだ画像は縮めた形で残し、だめだった時に選び直さず「もう一度読む」を押せるようにする
  const readImage = async (file) => {
    if (!file) return;
    setMsg("");
    setBusy("画像を読んでいます…");
    try {
      shotRef.current = await shrinkImage(file);
    } catch (e) {
      shotRef.current = "";
      setAgain(false);
      setBusy("");
      return setMsg(`画像を読めませんでした。${geminiErrText(e)}${BY_HAND}`);
    }
    return readShot();
  };
  const readShot = async () => {
    const shot = shotRef.current;
    if (!shot) return;
    setAgain(false);
    setMsg("");
    const key = await readGeminiKey();
    if (!key) {
      setBusy("");
      setAgain(true);
      return setMsg(`画像を読むには Gemini の API キーが要ります。設定の「AI」で入れてから「もう一度読む」を押してください。${BY_HAND}`);
    }
    setBusy("画像を読んでいます…");
    try {
      const t = await callGeminiVision(key, shot, "image/jpeg", READ_PROMPT, 8000, { responseMimeType: "application/json", responseSchema: READ_SCHEMA }, {
        onRetry: ({ kind, n, next }) => setBusy(`${WHY[kind] || "うまく読めなかったので"}、${next ? "別のAIで" : ""}もう一度試しています…（${n}回目）`),
      });
      const d = parseDist(t);
      if (d) {
        start(d);
        if (d.gap) setAgain(true);
      } else {
        setAgain(true);
        setMsg(`画像からデッキの一覧を見つけられませんでした。デッキ名と人数が写っている画像か確かめてください。${BY_HAND}`);
      }
    } catch (e) {
      setAgain(true);
      setMsg(`画像を読めませんでした。${geminiErrText(e)}${BY_HAND}`);
    }
    setBusy("");
  };
  const start = (d) => {
    put({ ...d, finalists: defaultCut(d.players), decks: d.decks.map((x) => ({ ...x, list: null })), results: null, per, mePer, me: (cs && cs.me) || null, rule: (cs && cs.rule) || {} });
    const gap = d.gap > 0 ? `画像の参加人数より${d.gap}人少なく読めています（読み落としがあれば足してください）。` : d.gap < 0 ? `画像の参加人数より${-d.gap}人多く読めています（人数の読みちがいがないか見てください）。` : "";
    setMsg(`${d.decks.length}種類・${d.players}人を読みました。${gap}人数や名前がちがっていたら直してから「リストを集める」を押してください。`);
  };
  const editDeck = (i, patch) => {
    const decks = cs.decks.map((d, k) => (k === i ? { ...d, ...patch } : d));
    put({ ...cs, decks, players: Math.max(cs.players, decks.reduce((n, d) => n + (+d.count || 0), 0)), results: null });
  };

  // ---- 自分の1人 ----
  // 自分と同じリストを使っていた行（同じ種類の行は、自分のデッキならどれでも）は、公開リストを探し直す。前のリストは was に残し、外したら戻す
  const setMe = (l) => {
    setPicking(false);
    const nm = l ? { id: l.id, name: l.name, cards: l.cards } : null;
    const decks = cs.decks.map(({ was, ...d }) => (was ? { ...d, list: was } : d));
    const base = { ...cs, decks, me: nm, results: null };
    put(base);
    if (!nm) return;
    const at = withMe(base, nm).at;
    const h = hOf(nm.cards);
    const re = decks.map((d, i) => !!d.list && d.list.src === "mine" && (i === at || hOf(d.list.cards) === h));
    if (re.some(Boolean)) gather(base, re);
  };

  // ---- 2. リストを集める ----
  // only：探し直す行だけ true（なければ全部）
  const gather = async (base = cs, only = null) => {
    if (!db) return setMsg("カードの情報を読み込んでいます。少し待ってからもう一度押してください。");
    setBusy("リストを集めています…");
    setMsg("");
    const cands = [
      ...((loadTier().decks || []).map((s) => ({ name: s.archetype, cards: s.cards || [], pri: 2, src: "tier", url: s.src || "" }))),
      ...(myLists || []).filter((l) => total(l.cards) === 40).map((l) => ({ name: l.name, cards: l.cards, pri: 1, src: "mine" })),
      ...(profiles || []).filter((p) => total(p.cards) === 40).map((p) => ({ name: p.deckType, cards: p.cards, pri: 1, src: "mine" })),
    ].map((c) => ({ ...c, h: hOf(c.cards) }));
    const who = base === cs ? me : base.me;
    const wh = who ? hOf(who.cards) : "";
    const at = withMe(base, who).at;
    const from = (c) => ({ name: c.name, cards: c.cards, src: c.src, url: c.url || "", ...(c.h === wh ? { same: true } : {}) });
    let decks = base.decks.map((d, i) => {
      if ((only && !only[i]) || (d.list && d.list.fixed)) return d;
      const { was, ...x } = d;
      const m = pickList(d.name, cands, wh, i === at);
      return { ...x, list: m ? from(m.cand) : null, ...(only ? { was: d.list } : {}) };
    });
    // DUEL HUB を探す（8件ずつ）
    const miss = decks.filter((d) => !d.list).map((d) => d.name);
    for (let i = 0; i < miss.length; i += 8) {
      setBusy(`DUEL HUB を探しています…（${Math.min(miss.length, i + 8)}/${miss.length}）`);
      try {
        const r = await fetch(`/api/dhub?names=${encodeURIComponent(miss.slice(i, i + 8).join(","))}`);
        const j = r.ok ? await r.json() : null;
        Object.entries((j && j.found) || {}).forEach(([n, f]) => {
          const { cards } = resolveCards(db, f.cards.filter((c) => c.zone === "main").map((c) => ({ n: c.name, q: c.q })));
          const full = total(cards) === 40 ? cards : fill40(cards);
          if (full) decks = decks.map((d) => (d.name === n && !d.list ? { ...d, list: { name: f.arch, cards: full, src: "dhub", url: f.url, from: f.from, prov: total(cards) !== 40 } } : d));
        });
      } catch {
        /* 探せなければ次へ */
      }
    }
    // 自分の1人を混ぜた時：公開リストがなかったら、自分のデッキから
    if (who) decks = decks.map((d) => { const m = d.list ? null : pickOwn(d.name, cands, wh); return m ? { ...d, list: from(m.cand) } : d; });
    // AI の仮のリスト
    const left = decks.filter((d) => !d.list);
    const key = left.length ? await readGeminiKey() : "";
    for (const d of key ? left : []) {
      setBusy(`見つからないデッキの仮のリストを作っています…（${d.name}）`);
      try {
        const t = await callGemini(
          key,
          [{ text: `デュエル・マスターズ（紙のカード・オリジナルフォーマット）の「${d.name}」というデッキの、最近の大会で使われている典型的な40枚のデッキリストを、次のJSONだけで返してください（説明は不要）。\n{"cards":[{"n":"カードの正式名称","q":枚数}]}\n- 合計40枚、同じカードは4枚まで。超次元・GRなどメイン以外は入れない。` }],
          2500
        );
        const s = String(t || "");
        const j = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
        const { cards } = resolveCards(db, j.cards || []);
        const full = total(cards) >= 30 ? fill40(cards) : null;
        if (full) decks = decks.map((x) => (x === d ? { ...x, list: { name: d.name, cards: full, src: "ai", prov: true } } : x));
      } catch {
        /* 作れなければリストなし（五分で計算） */
      }
    }
    put({ ...base, decks, results: null });
    if (only) {
      setMsg("自分と同じデッキの人には、なるべく公開されているリストを当て直しました。");
      return setBusy("");
    }
    const n = decks.filter((d) => d.list).length;
    let m = `${decks.length}種類のうち ${n}種類のリストがそろいました。`;
    if (n < decks.length) m += `リストのない${decks.length - n}種類は、どの相手にも五分として計算します。`;
    // CPU の強化：集めたリストを「相手のデッキを読む」に入れる提案（入れるかは改善の提案で決める）
    const pr = csDecksProposal(decks);
    if (pr && propose(pr)) m += "集めたリストをCPUの「相手のデッキを読む」に入れる案を、改善の提案に出しました。";
    setMsg(m);
    setBusy("");
  };

  // ---- 3. 相性を測る（本物の CPU 対戦）----
  useEffect(() => {
    if (!measuring) return undefined;
    let alive = true;
    window.__dmlogCsBusy = true;
    (async () => {
      while (alive) {
        if (document.visibilityState !== "visible") {
          await new Promise((r) => setTimeout(r, 3000));
          continue;
        }
        const w = want.current;
        const job = nextCsJob(w.types, loadCsBench(), w.per, w.extra, w.mePer);
        if (!job) {
          setMsg("決めた試合数をすべて測りました。");
          break;
        }
        setNow(`${job.a.name} 対 ${job.b.name}`);
        const ac = new AbortController();
        abortRef.current = ac;
        let r = null;
        try {
          r = await realGame({ name: job.a.name, cards: job.a.cards }, { name: job.b.name, cards: job.b.cards }, { signal: ac.signal });
        } catch {
          r = null;
        }
        abortRef.current = null;
        if (!alive || ac.signal.aborted) break;
        saveCsBench(addCsGame(loadCsBench(), job.a.h, job.b.h, r ? r.win : null));
        setBenchVer((v) => v + 1);
        await new Promise((res) => setTimeout(res, 3000));
      }
      if (alive) setMeasuring(false);
    })();
    return () => {
      alive = false;
      window.__dmlogCsBusy = false;
      if (abortRef.current) abortRef.current.abort();
      setNow("");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measuring]);

  // ---- 4. CS を回す ----
  const run = () => {
    const b = loadCsBench();
    const pm = (a, c) => {
      const A = types[a];
      const B = types[c];
      if (!A.h || !B.h || A.h === B.h) return 0.5;
      return winProb(recOf(b, A.h, B.h, extra));
    };
    const opt = { ...R, runs };
    const rows = simulate(types, pm, opt).filter((x) => x.count > 0);
    const m = me && meSummary(rows, meCoverage(types, b, mePer, extra), { ...opt, players: types.reduce((n, t) => n + t.count, 0) });
    put({ ...cs, results: { at: Date.now(), runs, rows, cov: coverage(types, b, per, extra), ...(m ? { me: { ...m, name: `自分：${me.name}`, h: meH } } : {}) } });
  };

  // ---- 自分でプレイして参加 ----
  const enter = async () => {
    if (play && play.phase !== "done" && !(await askBox("参加中の大会があります。やめて、新しい大会に参加しますか？", { ok: "新しく参加" }))) return;
    const e = newPlay({ name: cs.event || "CS", types, prob: probOf(types, loadCsBench(), extra), R });
    if (!e) return setMsg("対戦できる相手のリストがありません。先に「リストを集める」を押してください。");
    if (!savePlay(e)) return setMsg("大会を始められませんでした。端末の保存容量がいっぱいかもしれません。");
    setMeasuring(false);
    setPlay(e);
    setPlayOpen(true);
  };
  const noPlay = ruleErr(R).length ? "大会のルールに直す所があります。" : !types.some((t) => !t.me && t.cards && t.count > 0) ? "先に「リストを集める」を押すと、参加できます。" : "";
  const go = play && record(play);

  const P2 = { box: { padding: "10px 12px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.7 } };
  const btn = (main) => ({ padding: "7px 14px", borderRadius: 16, border: main ? "none" : `1px solid ${P.line}`, background: main ? P.accent : "transparent", color: main ? "#fff" : P.text, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" });
  const inp = { padding: "4px 6px", borderRadius: 6, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontFamily: "inherit", fontSize: 13 };
  const res = cs && cs.results;
  if (playOpen && play) return <CsPlay P={P} btn={btn} ev={play} onEv={setPlay} onClose={() => setPlayOpen(false)} />;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 560, height: "88vh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>CSシミュレーター</b>
          <button onClick={onClose} style={btn(false)}>閉じる</button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          {play && (
            <div data-csplaynow="1" style={{ ...P2.box, border: `2px solid ${P.accent}`, display: "flex", alignItems: "center", gap: 8 }}>
              <div style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                <b>{play.phase === "done" ? "参加した大会" : "参加中の大会"}</b>
                <div style={{ fontSize: 12, color: P.sub }}>{play.name}・{play.types[play.pl[play.me]].name}・{go.w}勝{go.l}敗</div>
              </div>
              <button onClick={() => (setMeasuring(false), setPlayOpen(true))} style={btn(play.phase !== "done")}>{play.phase === "done" ? "結果を見る" : "続ける"}</button>
            </div>
          )}
          <div style={P2.box}>
            <b>1. 使用デッキ分布を読む</b>
            <div style={{ fontSize: 12, color: P.sub }}>大会の「使用デッキ分布」の画像を選ぶと、デッキ名と使用した人数を読み取ります。手で入れるときは1行に「デッキ名 人数」。</div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
              <label style={btn(true)}>
                画像を選ぶ
                <input type="file" accept="image/*" style={{ display: "none" }} disabled={!!busy} onChange={(e) => {
                  const f = e.target.files && e.target.files[0];
                  e.target.value = ""; // 同じ画像をもう一度選べるように
                  readImage(f);
                }} />
              </label>
              {again && !busy && <button onClick={readShot} style={btn(false)}>もう一度読む</button>}
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={"火ゼロジョーカーズ 9\n火水闇アビス 7"} rows={3} style={{ ...inp, width: "100%", marginTop: 6, boxSizing: "border-box" }} />
            <button onClick={() => { const d = parseDistText(text); d ? start(d) : setMsg("読めませんでした。1行に「デッキ名 人数」で入れてください。"); }} style={{ ...btn(false), marginTop: 4 }}>
              この内容で始める
            </button>
            {shareWeek && (
              <div style={{ marginTop: 8, fontSize: 12, color: P.sub }}>
                画像がない時は、取りこんだ週間使用率（{shareWeek.slice(5).replace("-", "/")}からの週）で回せます。
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4 }}>
                  <select value={people} onChange={(e) => setPeople(+e.target.value)} style={inp}>
                    {[16, 32, 48, 64, 96, 128].map((n) => <option key={n} value={n}>{n}人</option>)}
                  </select>
                  <button onClick={() => { const d = distFromShares(metaShares, people); if (d) start(d); }} disabled={!!busy} style={btn(false)}>この使用率で始める</button>
                </div>
              </div>
            )}
          </div>
          {busy && <div style={{ fontSize: 13, color: P.accent }}>{busy}</div>}
          {msg && <div style={{ fontSize: 12.5, lineHeight: 1.6 }}>{msg}</div>}
          {cs && (
            <div style={P2.box}>
              <b>2. デッキとリスト</b>
              <div style={{ fontSize: 12, color: P.sub }}>
                {cs.event ? `${cs.event} ${cs.date}・` : ""}{cs.players}人の分布
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 6 }}>
                {cs.decks.map((d, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, borderTop: i ? `1px solid ${P.line}` : "none", paddingTop: i ? 4 : 0 }}>
                    <input value={d.name} onChange={(e) => editDeck(i, { name: e.target.value, list: null, was: undefined })} style={{ ...inp, flex: 1, minWidth: 0 }} />
                    <input type="number" min={0} value={d.count} onChange={(e) => editDeck(i, { count: Math.max(0, +e.target.value || 0) })} style={{ ...inp, width: 44 }} />
                    <span style={{ width: 92, fontSize: 11, color: d.list ? (d.list.prov ? "#c98a2e" : P.sub) : "#b5432e" }}>
                      {d.list ? (me && d.list.src === "mine" && hOf(d.list.cards) === meH ? "自分と同じリスト" : `${SRC[d.list.src] || ""}${d.list.prov ? "（仮）" : ""}`) : "リストなし"}
                    </span>
                  </div>
                ))}
              </div>
              <MeRow P={P} btn={btn} me={me} mix={mix} decks={cs.decks} stale={!!me && !!db && !live} busy={!!busy} onPlay={enter} noPlay={noPlay} onOpen={() => setPicking(true)} onRemove={() => setMe(null)} />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button onClick={() => gather()} disabled={!!busy} style={btn(true)}>リストを集める</button>
              </div>
            </div>
          )}
          {cs && (
            <div style={P2.box}>
              <CsRules P={P} btn={btn} inp={inp} rule={cs.rule} R={R} onChange={(rule) => put({ ...cs, rule, results: null })} />
            </div>
          )}
          {cs && cs.decks.some((d) => d.list) && (
            <div style={P2.box}>
              <b>3. 相性を測る（本物のCPU対戦）</b>
              <div style={{ fontSize: 12, color: P.sub }}>
                デッキの組ごとに、CPUどうしで本当に対戦させます。{me ? "自分の組を先に、" : ""}人数の多い組から測り、この画面を開いている間だけ1試合ずつ進みます（閉じれば止まり、次に開いた時に続きから）。測っていない組は五分で計算します。
              </div>
              {me && meCov && (
                <div data-csmeprog="1" style={{ marginTop: 6, color: P.accent }}>
                  <b>自分の組</b>：1組
                  <select value={mePer} onChange={(e) => (setMePer(+e.target.value), put({ ...cs, mePer: +e.target.value }))} style={{ ...inp, margin: "0 4px" }}>
                    {[2, 4, 6, 10, 20].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                  試合まで・測った相手 {meCov.done}/{meCov.people}人分・{meCov.games}試合・残り{meCov.left}試合
                </div>
              )}
              <div style={{ marginTop: 6 }}>
                {me ? "ほかの組：" : ""}1組
                <select value={per} onChange={(e) => (setPer(+e.target.value), put({ ...cs, per: +e.target.value }))} style={{ ...inp, margin: "0 4px" }}>
                  {[1, 2, 4, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                試合まで・測った組 {cov.pct}%（人数の重みつき）・{cov.games}試合・残り{cov.left}試合
              </div>
              {now && <div style={{ fontSize: 12, color: P.accent }}>いま：{now}</div>}
              <button onClick={() => setMeasuring((v) => !v)} style={{ ...btn(!measuring), marginTop: 6 }}>{measuring ? "止める" : "相性を測る"}</button>
            </div>
          )}
          {cs && (
            <div style={P2.box}>
              <b>4. CSを何回も開く</b>
              <div style={{ marginTop: 4 }}>
                <select value={runs} onChange={(e) => setRuns(+e.target.value)} style={inp}>
                  {[200, 1000, 3000, 10000].map((n) => <option key={n} value={n}>{n}回</option>)}
                </select>
                <button onClick={run} disabled={ruleErr(R).length > 0} style={{ ...btn(true), marginLeft: 8, opacity: ruleErr(R).length ? 0.45 : 1 }}>回す</button>
              </div>
              {res && (
                <>
                  {res.me && <MeResult P={P} m={res.me} name={res.me.name} old={res.me.h !== meH} />}
                  <div style={{ fontSize: 11.5, color: P.sub, margin: "6px 0" }}>
                    {res.runs}回・相性を測った組 {res.cov ? res.cov.pct : 0}%（{res.cov ? res.cov.games : 0}試合）。測った試合が少ないうちは五分に近い結果になります。
                  </div>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ color: P.sub, fontSize: 11 }}>
                        <th style={{ textAlign: "left" }}>デッキ</th>
                        <th>人数</th>
                        <th>優勝</th>
                        <th>1人あたり</th>
                        <th>決勝進出</th>
                      </tr>
                    </thead>
                    <tbody>
                      {res.rows.map((r, k) => (
                        <tr key={r.i} style={{ borderTop: `1px solid ${P.line}`, fontWeight: k < 3 || r.me ? 700 : 400, color: r.me ? P.accent : undefined }}>
                          <td>{k + 1}. {r.name}</td>
                          <td style={{ textAlign: "center" }}>{r.count}</td>
                          <td style={{ textAlign: "center" }}>{r.champ}回</td>
                          <td style={{ textAlign: "center" }}>{r.rate}%</td>
                          <td style={{ textAlign: "center" }}>{Math.round((r.top / res.runs) * 10) / 10}人</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      {picking && <MePick P={P} btn={btn} db={db} lists={mine} all={(myLists || []).length} cur={me ? me.id : ""} onPick={(id) => setMe(mine.find((l) => l.id === id))} onClose={() => setPicking(false)} />}
    </div>
  );
}
