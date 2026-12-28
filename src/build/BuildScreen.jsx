// CPUと構築する（試作。2026-12-20〜）：チャットで聞き取り → 型のちがう案を5〜10個 → 選んだ案をCPUの試合で確かめる → 直して試し直す。
// 実験機能（CPU対戦）を開いた端末だけが、LINE のコードで開ける（cpuLock.js の startBuildUnlock）。
// 組み方の教え（2026-12-26〜）：同じチャットで教わり（buildTalk・buildTeach）、案に使い（buildTeachUse）、「覚えたこと」で見る・直す・消す（TeachList）
// しくみ：buildCards（カードの理解）・buildEnv（環境の重み）・buildGen（案）・buildSolo（一人回し）・buildTest（CPUの試合）・buildLearn（直しの記録）・buildHear（聞き取り）
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useCards, useCardText, useRegulation, findCard, maxCopies, palette, parseDeckText, DeckListView, CardImage } from "../cards.jsx";
import { labOn } from "../cpuLock.js";
import { buildOn, startBuildUnlock, finishBuildUnlock } from "../cpuLock.js";
import { cleanModel } from "../cpuRL.js";
import { envDecks, lowWeight } from "./buildEnv.js";
import { makeCtx, nameCands, buildPool, resolveName } from "./buildGen.js";
import { forge, preCheck, withTeach } from "./buildBase.js";
import { realGame, loadBench, saveBench, addRec, benchOpps, realVerdict, nextJob } from "./buildReal.js";
import { testCandidate } from "./buildTest.js";
import { cardInfo, short } from "./buildCards.js";
import { emptyPrefs, question, nextSlot, parseLocal, parseGemini, prefsSummary, regLabel } from "./buildHear.js";
import { loadLearn, saveLearn, startSession, recordEdit, accuracy, loadOwned, saveOwned } from "./buildLearn.js";
import { unautoOf } from "./buildAuto.js";
import { intentOfCand, intentSig } from "./buildIntent.js";
import { loadTeach, looksTeach, looksUndo, looksAsk, readTeach, teachLabel, effsLabel } from "./buildTeach.js";
import { talkBuild, rememberIdea, pumpBuild, loadWait, dropWait } from "./buildTalk.js";
import { watchHold, holdWhy } from "../cpuTalk.js";
import { HoldNote } from "../TalkHold.jsx"; // Gemini が答えられない時の返事待ち
import { nickPend, loadNickEnv, warmNick, NOT_CARD } from "../cardNick.js";
import { ChatSheet, Bubble, Chips, InputNote, ChatInput, reply } from "../ChatKit.jsx";
import { DeckRow, DeckDetail, EditPanel, strength, pct, btn, card } from "./DeckCard.jsx";
import TeachList, { useTeach } from "./TeachList.jsx";


// ---- 解放（LINE のコード） ----
// 案と編集履歴（版）を端末に残す。同期はしない。作成履歴として新しい順に最大 HIST_MAX 回ぶん
const HIST_KEY = "dmlog_build_hist";
const HIST_MAX = 10;
function loadHists() {
  try {
    const j = JSON.parse(localStorage.getItem(HIST_KEY) || "null");
    if (Array.isArray(j)) return j.filter((h) => h && Array.isArray(h.cands));
    return j && Array.isArray(j.cands) ? [j] : []; // 前の形（1回ぶんだけ）
  } catch {
    return [];
  }
}
function writeHists(list) {
  // 端末の容量がいっぱいのときは古いものから捨てて入れなおす
  for (let l = list.slice(0, HIST_MAX); l.length; l = l.slice(0, -1)) {
    try {
      localStorage.setItem(HIST_KEY, JSON.stringify(l));
      return l;
    } catch {
      /* 次は1つ少なくして試す */
    }
  }
  try {
    localStorage.removeItem(HIST_KEY);
  } catch {
    /* 何もしない */
  }
  return [];
}
const histId = (h) => String(h.sid || h.at);
function saveHist(g) {
  if (!g) return;
  const keep = (c) => ({ kind: c.kind, asked: c.asked, same: c.same, noTest: c.noTest, taught: c.taught, ref: c.ref, check: c.check, id: c.id, root: c.root, parent: c.parent, ver: c.ver || 0, edits: c.edits || [], label: c.label, cards: c.cards, why: c.why, aim: c.aim, civ: c.civ, solo: c.solo, swaps: c.swaps, judge: c.judge, refName: c.refName, axisName: c.axisName, axisWhy: c.axisWhy, novel: c.novel, wr: c.wr });
  const h = { at: Date.now(), sid: g.sid, ax: { names: g.ax.names || [], sample: null, races: g.ax.races || [] }, cands: g.cands.map(keep), pend: (g.pend || []).map((c) => ({ ...keep(c), ref: c.ref })), refs: (g.refs || []).map((r) => ({ key: r.key, name: r.name, cards: r.cards })), held: (g.held || []).slice(0, 20) };
  const old = loadHists();
  const prev = old.find((x) => histId(x) === histId(h));
  if (prev && prev.first) h.first = prev.first;
  else h.first = h.at;
  writeHists([h, ...old.filter((x) => histId(x) !== histId(h))]);
}
function delHist(id) {
  return writeHists(loadHists().filter((x) => histId(x) !== id));
}
const histTitle = (h) => {
  const ax = (h.ax && (h.ax.names || []).length ? h.ax.names.map(short).join("・") : "") || (h.cands[0] && (h.cands[0].axisName || h.cands[0].label)) || (h.held && h.held[0] && h.held[0].label) || "おまかせ";
  return ax;
};
const histWhen = (t) => {
  const d = new Date(t || 0);
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

function UnlockPanel({ P, onOpen }) {
  // デッキ機能・実験機能と同じ流れ：CPUと構築するのパスワード（実験機能とは別。CPU機能のパスワードが合うと持ち主の LINE に届く）→ LINE に届く6桁のコード
  const [rid, setRid] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const ERR = { off: "まだ準備中です。しばらくしてから試してください。", code: "パスワードが違います。", need: "先に実験機能（CPU対戦）を開いてください。", limit: "試す回数が多すぎます。しばらくしてからやり直してください。", line: "DiscordにもLINEにも送れませんでした。しばらくしてからやり直してください。", net: "つながりませんでした。電波のよい所でやり直してください。", otp: "コードが違います。", expired: "コードの期限が切れました。パスワードからやり直してください。" };
  const go = async () => {
    if (busy || !code.trim()) return;
    setBusy(true);
    try {
      if (!rid) {
        const r = await startBuildUnlock(code);
        if (r.ok) return onOpen();
        if (r.step === "otp") {
          setCode("");
          setRid(r.rid);
          setMsg(`${r.to}に6桁のコードを送りました。5分以内に入れてください。`);
        } else setMsg(ERR[r.error] || ERR.net);
      } else {
        const r = await finishBuildUnlock(rid, code);
        if (r.ok) return onOpen();
        if (r.error === "expired" || r.error === "limit") {
          setRid("");
          setCode("");
        }
        setMsg(ERR[r.error] || ERR.net);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={card(P)}>
      <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>CPUと構築する（試作）</div>
      <div style={{ fontSize: 13, color: P.sub }}>専用のパスワードを入れると、持ち主に届くコードで使えます。</div>
      <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
        <input
          value={code}
          onChange={(e) => setCode(rid ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder={rid ? "届いた6桁のコード" : "パスワード"}
          aria-label={rid ? "届いたコード" : "パスワード"}
          autoCapitalize={rid ? "off" : "characters"}
          inputMode={rid ? "numeric" : undefined}
          autoComplete={rid ? "one-time-code" : "off"}
          style={{ flex: 1, minWidth: 0, padding: "9px 10px", borderRadius: 10, border: `1px solid ${P.line}`, fontSize: 16, background: P.bg, color: P.text }}
        />
        <button disabled={busy || !code.trim()} onClick={go} style={btn(P, true)}>
          {rid ? "開く" : "入れる"}
        </button>
      </div>
      {msg && <div style={{ marginTop: 8, fontSize: 12.5, color: P.sub }}>{msg}</div>}
    </div>
  );
}

// ---- 画面 ----
// 閉じても、次に開くまで会話と案を残す（アプリを開いている間だけ）
let KEEP = null;
export default function BuildScreen({ lists = [], onSave, onClose, metaShares = [], deckProfiles = [] }) {
  const P = palette();
  const K = useRef(KEEP || {}).current;
  const [open, setOpen] = useState(() => buildOn());
  const { db } = useCards(open);
  const text = useCardText(open);
  const reg = useRegulation();
  const [tier, setTier] = useState(null);
  const [model, setModel] = useState(null);
  const [learn, setLearn] = useState(() => loadLearn());
  const [owned, setOwned] = useState(() => loadOwned());
  const [chat, setChat] = useState(K.chat || []);
  const [prefs, setPrefs] = useState(K.prefs || emptyPrefs());
  const [slot, setSlot] = useState(K.chat ? K.slot : "axis");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState("");
  const [gen, setGen] = useState(K.gen || null); // { cands, pool, ax, env, sid }
  const [unauto, setUnauto] = useState(K.unauto || {});
  const [ownedText, setOwnedText] = useState("");
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState(null); // お題のカード名の確認：{ prefs, items:[{ raw, n, cands }], i }
  const [shown, setShown] = useState(K.shown || {}); // 元の案の id → 表示している版の id
  const [hists, setHists] = useState(() => loadHists()); // 作成履歴
  const [bench, setBench] = useState(() => loadBench()); // 本物の対戦の成績（端末に残す）
  const [benchOn, setBenchOn] = useState(false);
  const [benchNow, setBenchNow] = useState("");
  const [tab, setTab] = useState("chat"); // chat・decks・learned
  const [sheet, setSheet] = useState(null); // 上に開く画面：{ k:"deck"|"edit"|"held"|"ref"|"owned"|"acc"|"how", id }
  const [teachMode, setTeachMode] = useState(false); // 聞かれている間でも、組み方を教える
  const [editT, setEditT] = useState(null); // 直している教え
  const [askT, setAskT] = useState(null); // 教えの聞き返しの続き { text, id }
  const teach = useTeach();
  const benchRef = useRef({ stop: false, running: false });
  const genRef = useRef(null);
  genRef.current = gen;
  const inRef = useRef(null);
  KEEP = { chat, prefs, slot, gen, unauto, shown };
  useEffect(
    () => () => {
      benchRef.current.stop = true;
      benchRef.current.aborted = true;
    },
    []
  );
  const learnRef = useRef(learn);
  // 学習はいくつもの処理が続けて書くので、いつも最新を ref から読む
  const commitLearn = (L) => {
    const v = saveLearn(L);
    learnRef.current = v;
    setLearn(v);
    return v;
  };

  useEffect(() => {
    if (!open) return;
    fetch(`${import.meta.env.BASE_URL || "/"}tier-lists.json`, { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setTier(j && Array.isArray(j.decks) ? j : { decks: [] }))
      .catch(() => setTier({ decks: [] }));
    fetch(`${import.meta.env.BASE_URL || "/"}cpu-model.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setModel(cleanModel(j)))
      .catch(() => {});
    loadNickEnv();
  }, [open]);
  useEffect(() => {
    if (!db) return;
    const t = setTimeout(() => warmNick(db), 500);
    return () => clearTimeout(t);
  }, [!!db]); // eslint-disable-line react-hooks/exhaustive-deps
  const ready = open && db && text.ready && tier;
  const discardList = (p, env0) => (p.discard === "auto" ? lowWeight(env0) : Array.isArray(p.discard) ? p.discard : []);
  const env = useMemo(() => (tier ? envDecks(tier, metaShares, discardList(prefs, envDecks(tier, metaShares, []))) : null), [tier, metaShares, prefs.discard]); // eslint-disable-line react-hooks/exhaustive-deps
  const regId = prefs.reg || "original";
  const ctx = useMemo(() => {
    if (!ready) return null;
    void reg;
    return makeCtx({
      list: db.list,
      find: (n) => findCard(db, n),
      races: db.races,
      tier,
      lists,
      learn,
      owned,
      maxCopies: (n, r) => maxCopies(n, { reg: r !== "zero" }),
      env,
    });
  }, [ready, db, tier, lists, learn, owned, env, reg]);
  // m：会話の1つ。chips：返事のボタン、decks：案を並べる（その時の sid）、learned：覚えた教えの id、ideas：CPUの思いつき
  const say = (from, t, chips = [], m = {}) => setChat((c) => [...c.slice(-80), { from, t, chips, at: Date.now() + Math.random(), ...m }]);
  useEffect(() => {
    if (ready && !chat.length) {
      const q = question("axis", env);
      say("cpu", `一緒にデッキを組みましょう。\n${q.text}`, q.chips);
    }
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // 作成履歴：案が変わるたび（端末に残したあと）読みなおす
  useEffect(() => setHists(loadHists()), [gen]);
  // 入力中のカード名の候補（最後の言葉が名前の一部なら、正式名称を出して選べるようにする）
  const sugg = useMemo(() => {
    if (!ctx || busy || confirm || slot === "reg" || slot === "discard") return null;
    const m = input.match(/《?([^、,，\s《》「」『』]+)$/);
    if (!m) return null;
    const tok = m[1].replace(/(?:を|が|は|で|に|と|も)$/, "");
    if (tok.length < 2 || tok.length > 24) return null;
    const r = nameCands(ctx, tok, 3);
    if (r.sure || !r.cands.length) return null;
    return { start: input.length - m[0].length, cands: r.cands };
  }, [ctx, input, busy, confirm, slot]);
  const pickSugg = (n) => setInput(input.slice(0, sugg.start) + `《${n}》`);

  // 返事待ち：前に答えられなかった言葉を出し、答えられる時に進める
  const waitRef = useRef(null); // 進め方（下で毎回入れ直す）
  useEffect(() => {
    if (!ready) return;
    setChat((c) => [...c, ...loadWait().filter((w) => !c.some((m) => m.wid === w.id)).flatMap((w) => [{ from: "me", t: w.said, chips: [], at: w.at }, { from: "cpu", t: "", chips: (c[c.length - 1] || {}).chips || [], at: w.at + 0.5, wid: w.id }])]);
    return watchHold(() => loadWait().length && waitRef.current && waitRef.current(false));
  }, [!!ready]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!labOn()) return <div style={card(P)}>CPUと構築するは、実験機能（CPU対戦）を開いた端末だけで使えます。</div>;
  if (!open) return <UnlockPanel P={P} onOpen={() => setOpen(true)} />;
  const close = () => onClose && onClose();
  if (!ready)
    return (
      <ChatSheet P={P} title="CPUと構築する" onClose={close}>
        <div style={{ margin: "auto", color: P.sub, fontSize: 13 }}>カードの情報と環境のデッキを読み込んでいます…</div>
      </ChatSheet>
    );

  const deckNames = [...new Set([...env.decks.map((d) => d.name), ...lists.map((l) => l.name), ...deckProfiles.map((d) => d.deckType)].filter(Boolean))];
  const hints = { decks: deckNames, races: db.races || [], name: (s) => resolveName(ctx, s) };
  const ask = (p) => {
    const s = nextSlot(p);
    setSlot(s);
    if (s) {
      const q = question(s, env);
      say("cpu", q.text, q.chips);
    } else say("cpu", `この内容で組みます。\n${prefsSummary(p, env)}`, ["この内容で案を出す", "最初からやり直す"]);
  };
  const restart = () => {
    const p = emptyPrefs();
    setPrefs(p);
    setGen(null);
    setTeachMode(false);
    setAskT(null);
    setEditT(null);
    setTab("chat");
    ask(p);
  };
  // 前の返事待ちに返事が来た：その場所に入れる
  const onDone = (j, r) => setChat((c) => c.map((m) => (m.wid === j.id ? { ...m, wid: "", t: r.reply, learned: r.lessons.filter((l) => l.eff.length).map((l) => l.id), ideas: r.ideas || [] } : m)));
  waitRef.current = (now) => pumpBuild({ ctx, env, db, reg: regId, deckNames, onDone }, now).then(() => setChat((c) => [...c]));
  // 組み方を教わる・相談する（buildTalk.js）。考えている間も、次の言葉を書いておける
  const talk = async (t) => {
    const ed = editT;
    setBusy("考えているよ…");
    const r0 = gen && roots.length ? cur(roots[0]) : null;
    const deck = sheet && sheet.k === "deck" ? gen.cands.find((c) => c.id === sheet.id) : r0;
    const before = JSON.stringify(loadTeach().items.map((x) => [x.id, x.off, x.eff]));
    let r;
    try {
      r = await talkBuild(t, { ctx, env, db, reg: regId, deckNames, deck, ask: askT, edit: ed ? ed.id : "", onDone, chat: chat.filter((m) => m.t).slice(-8).map((m) => ({ who: m.from === "me" ? "user" : "cpu", t: m.t })) });
    } catch {
      r = { reply: "ごめん、うまく考えられなかった。もう一度送ってみて。", lessons: [] };
    }
    setBusy("");
    setAskT(r.ask || null);
    if (r.nick) return say("cpu", r.reply);
    if (ed) setEditT(null);
    const changed = JSON.stringify(loadTeach().items.map((x) => [x.id, x.off, x.eff])) !== before;
    // 聞き取りの途中で教わった時：さっきの質問の返事のボタンを、もう一度出す（まだ答えを待っているため）
    const held = (slot || !gen) && !r.ask ? ([...chat].reverse().find((m) => m.from === "cpu" && m.chips && m.chips.length) || {}).chips || [] : [];
    if (r.hold) return say("cpu", "", held, { wid: r.id });
    say("cpu", r.reply, held.length ? held : changed && gen && !r.ask ? ["いまの教えで組み直す"] : [], { learned: r.lessons.filter((l) => l.eff.length).map((l) => l.id), ideas: r.ideas || [] });
  };
  const send = async (t0, chip = false) => {
    const t = String(t0 || "").trim();
    if (!t || busy) return;
    setInput("");
    setTab("chat");
    say("me", t);
    if (t === "最初からやり直す") return restart();
    if (chip === "keep") return talk(`いつも、${t.replace(/^これからもずっと：/, "")}`);
    if (t === "いまの教えで組み直す" || (gen && /^(?:もう一度|もう1回|それで)?(?:組み直して|組みなおして|組んで|組み直し)[。!！]?$/.test(t))) return runGen(prefs);
    if (t === "この内容で案を出す" || (!slot && !gen && /^(?:はい|ok|お願い|出して|うん)/i.test(t))) return runGen(prefs);
    if (!chip) {
      const pend = nickPend("build");
      if (pend || editT || askT || teachMode || !slot) return talk(t);
      // 聞いている間でも、組み方の話・質問・取り消しなら、そちらとして受け取る（聞いている事はそのまま残る）
      if (looksTeach(t, hints) || (looksUndo(t) && t.length <= 24) || looksAsk(t)) return talk(t);
    }
    const now = slot || "wants";
    const names = [...lists.map((l) => l.name), ...deckProfiles.map((d) => d.deckType)];
    const plain = now === "discard" && chip ? t.replace(/\s*\d+%$/, "") : t;
    let r = parseLocal(now === "discard" && /おまかせ/.test(t) ? "おまかせ" : now === "reg" && /^殿堂ゼロ$/.test(t) ? "殿堂ゼロ" : plain, now, prefs, ctx, env, names);
    if (!r.understood || (now === "wants" && /っぽ|感じ|みたいな|ような/.test(t))) {
      setBusy("読んでいます…");
      const out = {};
      const g = await parseGemini(t, now, prefs, env, ctx, out);
      setBusy("");
      // 読めなかったのに、読めたことにして進まない
      if (!g) return say("cpu", `いまは考えられないので、この言葉は読めませんでした（理由：${holdWhy(out.why)[0]}）。${now === "axis" ? "カード名かデッキタイプを書くか、" : ""}下のボタンから選ぶと進めます。`, question(now, env).chips);
      r = { prefs: g.prefs, understood: true, summary: g.summary, raw: g.raw };
    }
    if (!r.understood) {
      say("cpu", now === "axis" ? "カード名かデッキタイプが読めませんでした。《》でカード名をかこむか、デッキタイプ（例：レッドゾーン）を書いてください。" : "うまく読めませんでした。下のボタンからも選べます。", question(now, env).chips);
      return;
    }
    if (now === "axis" && !r.prefs.axis.auto) {
      // 正式名称でない入力は、候補（正式名称と画像）で確かめてから組む
      const raws = (r.found && r.found.raw) || r.raw || [];
      const items = raws
        .map((x) => {
          const nc = nameCands(ctx, x.raw);
          if (nc.sure && !x.ai) return null;
          return { raw: x.raw, n: x.n, cands: [x.n, ...nc.cands.filter((n) => n !== x.n)].slice(0, 4) };
        })
        .filter(Boolean);
      if (items.length) {
        setConfirm({ prefs: r.prefs, items, i: 0 });
        say("cpu", `「${items[0].raw}」は、どのカードですか？`);
        return;
      }
    }
    setPrefs(r.prefs);
    // この回だけの好み：いつもの組み方として覚えることもできる
    if (now === "wants" && !/^(?:特に)?なし/.test(t)) {
      const l = readTeach(t, hints)[0];
      const eff = l.eff.filter((e) => !(e.f && e.f.names));
      if (eff.length) say("cpu", `今回は「${effsLabel({ eff })}」で組みます。`, [], { keepAsk: t });
    }
    ask(r.prefs);
  };
  const pickName = (n) => {
    const cf = confirm;
    if (!cf) return;
    const it = cf.items[cf.i];
    let cards = cf.prefs.axis.cards.filter((x) => x !== it.n);
    if (n) cards = [...new Set([...cards, n])];
    const p = { ...cf.prefs, axis: { ...cf.prefs.axis, cards } };
    say("me", n ? n : "どれでもない");
    if (cf.i + 1 < cf.items.length) {
      setConfirm({ ...cf, prefs: p, i: cf.i + 1 });
      say("cpu", `「${cf.items[cf.i + 1].raw}」は、どのカードですか？`);
      return;
    }
    setConfirm(null);
    if (!cards.length && !p.axis.deck && !p.axis.races.length) {
      const q = question("axis", env);
      say("cpu", `わかりました。軸のカードを、正式名称か別の書き方でもう一度教えてください。\n${q.text}`, q.chips);
      return;
    }
    setPrefs(p);
    ask(p);
  };
  const runGen = async (p) => {
    setTab("chat");
    setSlot(null);
    setTeachMode(false);
    setBusy("案を組んでいます…");
    await new Promise((res) => setTimeout(res, 30));
    const env1 = envDecks(tier, metaShares, discardList(p, envDecks(tier, metaShares, [])));
    const ctx1 = makeCtx({ list: db.list, find: (n) => findCard(db, n), races: db.races, tier, lists, learn: learnRef.current, owned, maxCopies: (n, r) => maxCopies(n, { reg: r !== "zero" }), env: env1 });
    // おまかせ：環境のデッキどうしを少ない試合数で戦わせ、強そうな軸を選ぶ材料にする
    let simWr = null;
    if (p.axis && p.axis.auto) {
      simWr = {};
      const live = env1.decks.filter((d) => !d.dropped && d.weight > 0);
      for (let i = 0; i < live.length; i++) {
        setBusy(`環境に強そうな軸を探しています（${i + 1}/${live.length}）…`);
        const r = await testCandidate({ cards: live[i].cards }, env1, { lookup: (n) => findCard(db, n), model, games: 6 });
        if (!r.error) simWr[live[i].key] = r.wwr;
      }
      setBusy("案を組んでいます…");
      await new Promise((res) => setTimeout(res, 30));
    }
    const lessons = loadTeach().items.filter((x) => !x.off && (x.eff || []).length);
    const g = forge(p, ctx1, env1, { ...(simWr ? { simWr } : {}), teach: lessons });
    if (!g.cands.length) {
      setBusy("");
      say("cpu", g.error || "案を組めませんでした。軸を変えてもう一度どうぞ。", ["最初からやり直す"]);
      return;
    }
    const look = (n) => findCard(db, n);
    setBusy("自動で処理できるかを調べています…");
    const un = await unautoOf([...new Set([...g.cands, ...g.refs].flatMap((c) => c.cards.map((x) => x.n)))], look).catch(() => ({}));
    // 簡単な対戦では強さを測れないので、ここでは役わりの枚数と自動で処理できるかだけでふるい、
    // 残った案は本物の対戦（CPU本体）で、同じ型のCS入賞リストと同じ相手・同じ数だけ戦わせて比べる（下の runBench）
    const pend = [];
    const held = [];
    const told = []; // 教えどおりの案：ふるいにかけず、すぐ見せる。弱くなる時は差を見せる
    g.cands.forEach((c) => {
      const ref = g.refs.find((r) => r.key === c.ref) || { cards: [], name: "" };
      c.refName = ref.name;
      c.faces = (g.ax.names || []).filter((n) => c.cards.some((x) => x.n === n)).slice(0, 2);
      c.root = c.id;
      c.ver = 0;
      if (c.kind === "teach") {
        c.asked = true;
        const inRef = new Set(ref.cards.map((x) => x.n));
        const add = c.cards.filter((x) => un[x.n] && !inRef.has(x.n));
        if (add.length) c.noTest = `自動で処理できない${short(add[0].n)}が入るため`;
        told.push(c);
        return;
      }
      const pc = preCheck(c, ref.cards, un);
      if (pc.ok) pend.push(c);
      else held.push({ label: c.label, why: pc.why, cards: c.cards, refName: ref.name });
    });
    const st = startSession(learnRef.current, p, [...told, ...pend]);
    commitLearn(st.learn);
    setUnauto(un);
    const ng = { ...g, cands: told, pend, held, env: env1, sid: st.sid, ctx: ctx1, prefs: p };
    setGen(ng);
    saveHist(ng);
    setShown({});
    setBusy("");
    const idle = lessons.length && !told.length && !pend.some((c) => (c.taught || []).length);
    const head = told.length ? (told.every((c) => c.same) ? "教わった組み方で見てみたら、入賞リストがもう教えに合っていました。" : "教わった組み方で組みました。強さは、入賞リストと同じ相手に戦わせて確かめています。") : idle ? "今回のデッキに当てはまる教えはなかったので、いつもどおり組みました。" : "";
    const rest = pend.length ? `${told.length ? "ほかに" : ""}${pend.length}案を対戦で比べています。入賞リストをはっきり上回ったら、ここに出します。` : told.length ? "" : `組んだ${held.length}案は、役わりの枚数が崩れて弱くなるおそれがあったので出していません。`;
    say("cpu", [head, rest].filter(Boolean).join("\n"), [], { decks: st.sid });
    if (pend.length || told.some((c) => !c.same && !c.noTest)) runBench(ng);
  };
  const benchList = (g) => [...(g.pend || []), ...g.cands.filter((c) => (c.ver > 0 || c.asked) && !c.same && !c.noTest)];
  // 本物の対戦で少しずつ測る。案ごとに、比べる入賞リストと同じ相手（環境の重みの大きい3つ）・同じ試合数
  const runBench = async (g0) => {
    if (benchRef.current.running) return;
    benchRef.current = { stop: false, running: true };
    setBenchOn(true);
    let B = loadBench();
    try {
      for (let k = 0; k < 400; k++) {
        if (benchRef.current.stop) break;
        await new Promise((r) => setTimeout(r, 0));
        const g = genRef.current || g0;
        if (!g || !g.env) break;
        const opps = benchOpps(g.env, 3);
        const open1 = benchList(g).filter((c) => {
          const ref = (g.refs || []).find((r) => r.key === c.ref);
          return !ref || realVerdict(B, c.cards, ref.cards, opps).state === "measuring"; // 決まった案は回さない
        });
        const refs = (g.refs || []).filter((r) => open1.some((c) => c.ref === r.key));
        const list = [...refs.map((r) => ({ id: r.key, name: r.name, cards: r.cards })), ...open1.map((c) => ({ id: c.id, name: c.label, cards: c.cards }))];
        const job = open1.length ? nextJob(B, list, opps) : null;
        if (!job) break;
        setBenchNow(`${job.d.name} 対 ${job.o.name}`);
        const r = await realGame({ name: job.d.name, cards: job.d.cards }, { name: job.o.name, cards: job.o.cards }, { signal: benchRef.current });
        B = saveBench(addRec(loadBench(), job.d.cards, job.o.key, r));
        setBench({ ...B });
        // 決まった案を動かす：上回った→案として出す、上回らない→出さなかった案へ
        setGen((x) => {
          if (!x) return x;
          const pend = [];
          const cands = [...x.cands];
          const held = [...(x.held || [])];
          (x.pend || []).forEach((c) => {
            const ref = (x.refs || []).find((rf) => rf.key === c.ref);
            const v = ref ? realVerdict(B, c.cards, ref.cards, opps) : { state: "notStronger", a: { wr: null, games: 0 }, b: { wr: null, games: 0 } };
            if (v.state === "stronger") cands.push({ ...c, wr: v.a.wr, judge: { ok: true, why: `本物のCPU対戦で、入賞リスト${pct(v.b.wr)}に対して${pct(v.a.wr)}（${v.a.games}試合）` } });
            else if (v.state === "notStronger") held.push({ label: c.label, why: `本物のCPU対戦で、入賞リスト${pct(v.b.wr)}に対して${pct(v.a.wr)}（${v.a.games}試合）で、はっきり上回らない`, wr: v.a.wr, cards: c.cards, refName: c.refName, taught: c.taught });
            else pend.push(c);
          });
          const ng = { ...x, pend, cands, held };
          saveHist(ng);
          return ng;
        });
      }
    } catch (e) {
      if (!benchRef.current.stop) say("cpu", `対戦で測るのが止まりました（${String((e && e.message) || e).slice(0, 60)}）。「続きを測る」で再開できます。`);
    }
    benchRef.current.running = false;
    setBenchOn(false);
    setBenchNow("");
  };
  const stopBench = () => {
    benchRef.current.stop = true;
    benchRef.current.aborted = true;
  };
  const saveDeck = (c) => {
    const ax = c.axisName ? c.axisName.replace(/[《》]/g, "") : gen.ax.names[0] ? short(gen.ax.names[0]).replace(/[《》]/g, "") : gen.ax.sample ? gen.ax.sample.name : "";
    const name = `${ax} ${c.label}（CPUと構築）`.trim();
    // 構築意図（型・勝ち筋・切り札と出し方・温存するカード・受けの枚数）をデッキに残す。CPU のプレイが読む（buildIntent.js の intentOf）
    let intent = null;
    try {
      intent = { ...intentOfCand(c, (n) => findCard(db, n), gen.ax.names || []), sig: intentSig(c.cards) };
    } catch {
      intent = null;
    }
    const deck = { id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name, cards: c.cards, format: regId === "zero" ? "zero" : regId, fmtManual: true, starters: [], partner: "", updatedAt: new Date().toISOString(), ...(intent ? { intent } : {}) };
    if (onSave) onSave([...lists, deck]);
    setNote(`「${name}」をデッキ作成の一覧に保存しました。`);
  };
  const doneEdit = async (c, cards, edits) => {
    let L = learnRef.current;
    edits.forEach((e) => {
      const oi = e.out[0] && findCard(db, e.out[0]);
      const ii = e.in[0] && findCard(db, e.in[0]);
      L = recordEdit(L, { sid: gen.sid, cid: c.id, out: e.out, in: e.in, why: e.why, outInfo: oi && cardInfo(oi), inInfo: ii && cardInfo(ii) });
    });
    const id = `${c.id}e${Date.now().toString(36)}`;
    const root = c.root || c.id;
    const ver = Math.max(0, ...gen.cands.filter((x) => (x.root || x.id) === root).map((x) => x.ver || 0)) + 1;
    const baseLabel = (gen.cands.find((x) => x.id === root) || c).label;
    const fix = suggestFor(c)(cards);
    const nc = { ...c, axisWhy: c.axisWhy, id, root, parent: c.id, ver, edits, label: `${baseLabel}（版${ver}）`, cards, why: { ...c.why }, missing: [], judge: null, swaps: c.swaps, wr: null, same: false, noTest: "", taught: fix ? fix.now : null };
    edits.forEach((e) => e.in.forEach((n) => (nc.why[n] = [`直しで入れた${e.why ? "：" + e.why : ""}`])));
    commitLearn(L);
    setGen((g) => {
      const ng = { ...g, cands: [...g.cands, nc] };
      saveHist(ng);
      return ng;
    });
    setShown((s) => ({ ...s, [root]: id }));
    setSheet({ k: "deck", id });
    const un = await unautoOf(cards.map((x) => x.n), (n) => findCard(db, n)).catch(() => ({}));
    setUnauto((u) => ({ ...u, ...un }));
    // 直した版も、本物の対戦で入賞リストと比べる（決まるまでは「確かめ中」に出る）
    setTimeout(() => runBench(null), 0);
  };
  // 直す画面：教えに合わせるなら、どれを入れ替えるか
  const suggestFor = (c) => (cards) => {
    const ref = (gen.refs || []).find((r) => r.key === c.ref);
    if (!ref) return null;
    try {
      const pool = gen.pool && gen.pool.length ? gen.pool : buildPool(gen.ax, gen.ctx, gen.env);
      return withTeach(cards, ref, { lessons: teach.items, ax: gen.ax, ctx: gen.ctx, env: gen.env, reg: regId, pool, soft: 3, kind: c.kind === "teach" ? "" : c.kind, deckNames: [gen.prefs && gen.prefs.axis && gen.prefs.axis.deck] });
    } catch {
      return null;
    }
  };
  const delVer = (id) => {
    setGen((g) => {
      const v = g.cands.find((x) => x.id === id);
      if (!v || !v.ver) return g;
      const ng = { ...g, cands: g.cands.filter((x) => x.id !== id).map((x) => (x.parent === id ? { ...x, parent: v.parent } : x)) };
      saveHist(ng);
      return ng;
    });
    setShown((s) => {
      const out = { ...s };
      Object.keys(out).forEach((k) => out[k] === id && delete out[k]);
      return out;
    });
  };
  const openSaved = (saved) => {
    if (!saved) return;
    const env1 = envDecks(tier, metaShares, discardList(prefs, envDecks(tier, metaShares, [])));
    setGen({ ax: saved.ax, cands: saved.cands, pend: saved.pend || [], held: saved.held || [], refs: saved.refs || [], pool: [], env: env1, sid: saved.sid, ctx });
    setShown({});
    setSlot(null);
    say("cpu", `${histWhen(saved.first || saved.at)}に組んだ「${histTitle(saved)}」を開きました。`, [], { decks: saved.sid });
    setTab("decks");
  };
  const roots = gen ? gen.cands.filter((c) => !c.ver) : [];
  const versionsOf = (root) => gen.cands.filter((x) => (x.root || x.id) === root.id).sort((a, b) => (a.ver || 0) - (b.ver || 0));
  const cur = (r) => {
    const vs = versionsOf(r);
    return vs.find((x) => x.id === shown[r.id]) || vs[vs.length - 1];
  };
  const realOf = (c) => {
    const ref = gen && (gen.refs || []).find((r) => r.key === c.ref);
    return ref && !c.same && !c.noTest ? realVerdict(bench, c.cards, ref.cards, benchOpps(gen.env, 3)) : null;
  };
  const acc = accuracy(learn);
  const ownedN = Object.keys(owned).length;
  const pendN = gen ? benchList(gen).filter((c) => (realOf(c) || {}).state === "measuring").length : 0;

  // 案の並び（会話の中と「組んだデッキ」で同じ）
  const deckRows = () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%" }}>
      {roots.map((r) => {
        const c = cur(r);
        return <DeckRow key={r.id} P={P} c={c} db={db} real={realOf(c)} onOpen={() => setSheet({ k: "deck", id: c.id })} />;
      })}
      {pendN > 0 && (
        <div style={{ ...card(P), display: "flex", alignItems: "center", gap: 8 }}>
          <button onClick={() => setSheet({ k: "pend" })} style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", color: P.text, textAlign: "left", fontFamily: "inherit", padding: 0, cursor: "pointer" }}>
            <span style={{ display: "block", fontSize: 13, fontWeight: 700 }}>{benchOn ? "対戦で確かめ中" : "確かめの途中"}（{pendN}案）</span>
            <span style={{ display: "block", fontSize: 11.5, color: P.sub, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{benchOn ? benchNow || "準備しています" : "続きから測れます"}</span>
          </button>
          <button onClick={() => (benchOn ? stopBench() : runBench(gen))} style={btn(P, !benchOn)}>
            {benchOn ? "止める" : "続きを測る"}
          </button>
        </div>
      )}
      {gen.held && gen.held.length > 0 && (
        <button onClick={() => setSheet({ k: "held" })} style={{ ...btn(P), alignSelf: "flex-start", fontWeight: 500, color: P.sub }}>
          出さなかった案（{gen.held.length}）と理由
        </button>
      )}
    </div>
  );

  const pend = nickPend("build"); // どのカードか聞き返している
  const last = chat.length - 1;
  const fill = (t) => {
    setInput(t);
    setTimeout(() => inRef.current && inRef.current.focus(), 0);
  };
  const examples = [
    { title: "組み方を教える", items: ["S・トリガーは8枚以上入れるのが基本", "速攻は切り札を減らして、軽いカードを増やす", "各色12枚以上入れて、多色は少なめに", "なるべく4枚ずつ入れて、種類は絞る", "《カード名》を入れるなら《カード名》も入れる", "環境に速攻が多い時は受けを増やす"].map((t) => ({ t, on: () => (setTeachMode(true), fill(t)) })) },
    { title: "聞く", items: ["何を覚えてる？", "S・トリガーは何枚くらい？", "多色は何枚くらい？"].map((t) => ({ t, on: () => send(t) })) },
  ];
  const SLOT_NAME = { axis: "軸のカードかデッキ", reg: "レギュレーション", discard: "捨ててよい対面", wants: "入れたいカードや好み" };
  const foot = (
    <>
      {pend && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 700, margin: "0 4px 5px" }}>「{pend.src}」はどのカード？</div>
          <Chips style={{ marginTop: 0 }}>
            {[...pend.opts.map((x) => [x.n, `《${x.n}》`]), [NOT_CARD, NOT_CARD]].map(([v, l]) => (
              <button key={v} onClick={() => send(v)} style={reply(P)}>{l}</button>
            ))}
          </Chips>
        </div>
      )}
      {editT ? (
        <InputNote P={P} action="やめる" onAction={() => (setEditT(null), setInput(""))}>「{teachLabel(editT)}」を直しています</InputNote>
      ) : slot && teachMode ? (
        <InputNote P={P} action="質問にもどる" onAction={() => setTeachMode(false)}>組み方を教えています</InputNote>
      ) : slot && !busy && !confirm ? (
        <InputNote P={P} action="組み方を教える" onAction={() => (setTeachMode(true), inRef.current && inRef.current.focus())}>質問：{SLOT_NAME[slot]}</InputNote>
      ) : null}
      {sugg && (
        <Chips style={{ margin: "0 0 8px" }}>
          {sugg.cands.map((n) => (
            <button key={n} onClick={() => pickSugg(n)} aria-label={`《${n}》を入れる`} style={btn(P, false, { display: "flex", alignItems: "center", gap: 6, padding: "3px 10px 3px 4px", borderRadius: 10, maxWidth: "100%", textAlign: "left", fontWeight: 600, fontSize: 12 })}>
              <CardImage card={findCard(db, n)} name={n} width={24} />
              <span style={{ lineHeight: 1.3 }}>{n}</span>
            </button>
          ))}
        </Chips>
      )}
      <ChatInput P={P} inputRef={inRef} value={input} onChange={setInput} onSend={(t) => send(t)} disabled={!!busy} examples={examples} label={slot && !teachMode ? "答え" : "組み方を教える・聞く"} placeholder={editT ? "正しい組み方を書く" : pend ? "ほかのカードなら、名前を書く" : slot && !teachMode ? "答える・組み方を教える" : "組み方を教える・聞く"} />
    </>
  );
  const menu = [
    { label: "最初からやり直す", desc: "軸から聞き直します（覚えたことは消えません）", onClick: restart },
    gen && { label: "いまの教えで組み直す", desc: "同じ条件で、案だけ作り直します", onClick: () => runGen(gen.prefs || prefs), disabled: !!busy || !(gen.prefs || prefs.wantsDone) },
    { label: `持っているカード${ownedN ? `（${ownedN}種）` : ""}`, desc: "登録すると、足りないカードと代わりが出ます", onClick: () => setSheet({ k: "owned" }) },
    { label: "構築の精度", desc: "案の採用率と、直した枚数の移り変わり", onClick: () => setSheet({ k: "acc" }) },
    { label: "案の比べ方", desc: "どうやって強さを確かめているか", onClick: () => setSheet({ k: "how" }) },
  ].filter(Boolean);
  const usedIds = {};
  if (gen) roots.forEach((r) => (cur(r).taught || []).forEach((x) => (usedIds[x.id] = 1)));

  const sc = sheet && gen && gen.cands.find((c) => c.id === sheet.id);
  const sub = { zIndex: 130, height: 88, onClose: () => setSheet(null), P };
  return (
    <>
      <ChatSheet
        P={P}
        title="CPUと構築する"
        onClose={close}
        menu={menu}
        tabs={[["chat", "チャット"], ["decks", "組んだデッキ", roots.length], ["learned", "覚えたこと"]]}
        tab={tab}
        onTab={setTab}
        foot={tab === "chat" ? foot : null}
        scrollKey={tab === "chat" ? `${chat.length}:${!!busy}:${roots.length}:${confirm ? confirm.i : ""}` : null}
      >
        {tab === "chat" && (
          <>
            {chat.map((m, i) => {
              const wait = m.wid && loadWait();
              const w = wait && wait.find((x) => x.id === m.wid);
              if (m.wid && !w) return null;
              const learned = (m.learned || []).map((id) => teach.items.find((x) => x.id === id)).filter(Boolean);
              return (
                <Bubble
                  key={m.at}
                  bare={w ? <HoldNote P={P} q={w} last={wait[wait.length - 1].id === w.id} onTry={() => (setBusy("考えているよ…"), waitRef.current(true).finally(() => setBusy("")))} onDrop={() => (dropWait(w.id), setChat((c) => c.filter((x, k) => x.wid !== w.id && !(c[k + 1] && c[k + 1].wid === w.id && x.from === "me"))))} /> : null}
                  P={P}
                  me={m.from === "me"}
                  wide={!!m.decks}
                  below={
                    <>
                      {learned.length > 0 && (
                        <button onClick={() => setTab("learned")} style={{ marginTop: 5, border: "none", background: "transparent", color: P.sub, fontSize: 12, fontFamily: "inherit", padding: "4px 6px", textAlign: "left", cursor: "pointer" }}>
                          ✓ 覚えた：{learned.map((x) => teachLabel(x)).join("／")}　<span style={{ color: P.accent, fontWeight: 700, whiteSpace: "nowrap" }}>見る・直す</span>
                        </button>
                      )}
                      {(m.ideas || []).map((l, k) => (
                        <Chips key={k}>
                          <button onClick={() => (rememberIdea(l), setChat((c) => c.map((x) => (x.at === m.at ? { ...x, ideas: x.ideas.filter((y) => y !== l) } : x))))} style={reply(P)}>覚えておいて：{teachLabel(l)}</button>
                        </Chips>
                      ))}
                      {m.keepAsk && !busy && i >= last - 1 && (
                        <Chips>
                          <button onClick={() => (setChat((c) => c.map((x) => (x.at === m.at ? { ...x, keepAsk: "" } : x))), send(`これからもずっと：${m.keepAsk}`, "keep"))} style={reply(P)}>これからもずっとそうする</button>
                        </Chips>
                      )}
                      {m.chips && m.chips.length > 0 && i === last && !confirm && !busy && (
                        <Chips>
                          {m.chips.map((ch) => (
                            <button key={ch} onClick={() => send(ch, true)} style={reply(P)}>
                              {ch}
                            </button>
                          ))}
                        </Chips>
                      )}
                      {m.decks && gen && gen.sid === m.decks && i === chat.map((x) => x.decks).lastIndexOf(m.decks) && <div style={{ marginTop: 8 }}>{deckRows()}</div>}
                    </>
                  }
                >
                  {m.t}
                </Bubble>
              );
            })}
            {confirm && (
              <Chips style={{ marginTop: 0 }}>
                {confirm.items[confirm.i].cands.map((n) => (
                  <button key={n} onClick={() => pickName(n)} style={{ ...btn(P), display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 104, padding: 6, borderRadius: 10 }}>
                    <CardImage card={findCard(db, n)} name={n} width={72} />
                    <span style={{ fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}>{n}</span>
                  </button>
                ))}
                <button onClick={() => pickName(null)} style={reply(P, { alignSelf: "center" })}>
                  どれでもない
                </button>
              </Chips>
            )}
            {busy && <div role="status" style={{ fontSize: 13, color: P.sub, padding: "4px 6px" }}>{busy}</div>}
          </>
        )}
        {tab === "decks" && (
          <>
            {gen ? deckRows() : <div style={{ color: P.sub, fontSize: 13, textAlign: "center", padding: "24px 12px", lineHeight: 1.7 }}>まだ組んでいません。「チャット」で軸を決めると、ここに並びます。</div>}
            {hists.length > 0 && (
              <section style={{ marginTop: 14 }}>
                <b style={{ fontSize: 13.5, margin: "0 4px" }}>前に組んだデッキ（{hists.length}）</b>
                <div style={{ marginTop: 6, borderRadius: 14, border: `1px solid ${P.line}`, background: P.card, overflow: "hidden" }}>
                  {hists.map((h, k) => {
                    const id = histId(h);
                    const now = gen && String(gen.sid || "") === id;
                    return (
                      <div key={id} style={{ display: "flex", alignItems: "center", gap: 6, borderTop: k ? `1px solid ${P.line}` : "none", padding: "0 6px 0 12px" }}>
                        <button disabled={!!busy || now} onClick={() => openSaved(h)} style={{ flex: 1, minWidth: 0, minHeight: 50, border: "none", background: "transparent", color: P.text, textAlign: "left", fontFamily: "inherit", padding: "6px 0", cursor: "pointer" }}>
                          <span style={{ display: "block", fontSize: 13.5, fontWeight: 600, overflowWrap: "anywhere" }}>{histTitle(h)}</span>
                          <span style={{ display: "block", color: P.sub, fontSize: 11.5 }}>
                            {now ? "いま開いている・" : ""}{histWhen(h.first || h.at)}・案{h.cands.filter((c) => !c.ver).length}{(h.pend || []).length ? `・確かめの途中${h.pend.length}` : ""}・出さなかった案{(h.held || []).length}
                          </span>
                        </button>
                        <button
                          onClick={() => {
                            if (!window.confirm(`「${histTitle(h)}」の作成履歴を削除しますか？`)) return;
                            setHists(delHist(id));
                            if (now) setGen(null);
                          }}
                          aria-label={`「${histTitle(h)}」を削除`}
                          style={btn(P, false, { border: "none", color: P.sub, fontWeight: 500 })}
                        >
                          削除
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 11.5, color: P.sub, margin: "6px 4px" }}>この端末に、新しい順で{HIST_MAX}回ぶん残ります。</div>
              </section>
            )}
          </>
        )}
        {tab === "learned" && (
          <>
            <TeachList P={P} used={usedIds} onEdit={(x) => (setEditT(x), setTab("chat"), fill(x.src === "CPUの提案" ? teachLabel(x) : x.src))} />
            {acc.rules.length > 0 && (
              <section style={{ margin: "4px 4px 8px" }}>
                <b style={{ fontSize: 13.5 }}>デッキの直しから覚えたこと</b>
                <div style={{ fontSize: 12.5, color: P.sub, lineHeight: 1.6 }}>{[...new Set(acc.rules)].join("・")}</div>
              </section>
            )}
            {teach.items.length > 0 && <div style={{ fontSize: 11.5, color: P.sub, margin: "0 4px", lineHeight: 1.6 }}>スイッチを切ると、消さずに休ませられます。変えたあとは、右上のメニューの「いまの教えで組み直す」で案に入ります。</div>}
          </>
        )}
      </ChatSheet>

      {sheet && sheet.k === "deck" && sc && (
        <ChatSheet
          {...sub}
          title={sc.label}
          foot={
            <>
              {note && <div role="status" style={{ fontSize: 12.5, color: P.sub, margin: "0 4px 6px" }}>{note}</div>}
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => (setNote(""), setSheet({ k: "edit", id: sc.id }))} style={btn(P, false, { flex: 1, minHeight: 42 })}>直す</button>
                <button onClick={() => saveDeck(sc)} style={btn(P, true, { flex: 1.6, minHeight: 42 })}>デッキとして保存</button>
              </div>
            </>
          }
        >
          <DeckDetail
            P={P}
            c={sc}
            real={realOf(sc)}
            unauto={unauto}
            versions={versionsOf(gen.cands.find((x) => x.id === (sc.root || sc.id)) || sc)}
            onShowVer={(id) => (setShown((s) => ({ ...s, [sc.root || sc.id]: id })), setSheet({ k: "deck", id }))}
            onEditFrom={(id) => (setShown((s) => ({ ...s, [sc.root || sc.id]: id })), setSheet({ k: "edit", id }))}
            onDelVer={(id) => (delVer(id), id === sc.id && setSheet({ k: "deck", id: sc.parent || sc.root }))}
          />
        </ChatSheet>
      )}
      {sheet && sheet.k === "edit" && sc && (
        <ChatSheet {...sub} title={`「${sc.label}」を直す`} onClose={() => setSheet({ k: "deck", id: sc.id })}>
          <EditPanel P={P} c={sc} ctx={gen.ctx} pool={gen.pool} suggest={suggestFor(sc)} onDone={(cards, edits) => doneEdit(sc, cards, edits)} onCancel={() => setSheet({ k: "deck", id: sc.id })} />
        </ChatSheet>
      )}
      {sheet && sheet.k === "pend" && gen && (
        <ChatSheet {...sub} height={60} title="対戦で確かめ中の案">
          {benchNow && <div style={{ fontSize: 12.5, color: P.sub }}>いま：{benchNow}</div>}
          {benchList(gen).map((c) => (
            <div key={c.id} style={card(P)}>
              <b>{c.label}</b>
              <div style={{ fontSize: 12.5, color: P.sub }}>{strength(c, realOf(c), P).t}</div>
            </div>
          ))}
          <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6 }}>画面を開いている間に少しずつ進みます。閉じても、次に「続きを測る」で再開できます。</div>
        </ChatSheet>
      )}
      {sheet && sheet.k === "held" && gen && (
        <ChatSheet {...sub} title={`出さなかった案（${(gen.held || []).length}）`}>
          {(gen.held || []).map((h, i) => (
            <div key={i} style={card(P)}>
              <b>{h.label}</b>
              <div style={{ color: P.sub, fontSize: 12.5 }}>{h.why}</div>
              {h.cards && h.cards.length > 0 && <DeckListView list={h.cards} label="この案の構築を見る" title={`${h.label}（出さなかった案）`} />}
            </div>
          ))}
          {(gen.refs || []).map((r) => (
            <div key={r.key} style={card(P)}>
              <div style={{ fontSize: 12.5, color: P.sub }}>比べたCS入賞リスト：{r.name}</div>
              <DeckListView list={r.cards} label={`${r.name}の入賞リストを見る`} title={r.name} />
            </div>
          ))}
        </ChatSheet>
      )}
      {sheet && sheet.k === "acc" && (
        <ChatSheet {...sub} height={50} title="構築の精度">
          <div style={{ fontSize: 13.5, lineHeight: 1.7 }}>
            聞き取り{acc.sessions}回・出した案{acc.shown}個・選ばれた{acc.picked}個（採用率{pct(acc.pickRate)}）
            <br />
            試した案の平均勝率 {pct(acc.avgWr)}（最近5回 {pct(acc.recentWr)}）
            <br />
            選んだ案1つあたりの直した枚数 {acc.editPer ?? "—"}（最近5回 {acc.recentEditPer ?? "—"}。少ないほど最初から合っている）
          </div>
        </ChatSheet>
      )}
      {sheet && sheet.k === "how" && (
        <ChatSheet {...sub} height={60} title="案の比べ方">
          <div style={{ fontSize: 13.5, lineHeight: 1.75 }}>
            案は、同じ型のCS入賞リスト（今週のサンプル）と、環境で多い3つの相手に同じ数だけ本物のCPU対戦（CPU本体・見えない画面で速く回す）をさせて比べます（1案あたり12〜36試合）。役わりの枚数が崩れず、勝率がはっきり上回ったものだけ出します。
            <br />
            「教えどおりの型」だけは別で、入賞リストから教えに合わせた所だけを入れ替えた案です。弱くなる時も、差といっしょに見せます。
            <br />
            <span style={{ color: P.sub, fontSize: 12.5 }}>
              レギュレーション：{regLabel(regId)}
              {env.format === "original" && regId !== "original" ? "（環境のデッキはオリジナルのCS結果で見ています）" : ""}・環境：{env.period || env.week}（{env.decks.length}デッキ）。{env.note}。
            </span>
          </div>
        </ChatSheet>
      )}
      {sheet && sheet.k === "owned" && (
        <ChatSheet {...sub} height={70} title={`持っているカード${ownedN ? `（${ownedN}種）` : ""}`}>
          <div style={{ fontSize: 12.5, color: P.sub, lineHeight: 1.6 }}>「カード名 ×枚数」を1行ずつ貼り付け（デッキリストのコピーでも可）。少しずつ足せます。登録すると、案に「持っていない」印と代わりの候補が出ます。</div>
          <textarea value={ownedText} onChange={(e) => setOwnedText(e.target.value)} aria-label="持っているカードのリスト" rows={8} style={{ width: "100%", boxSizing: "border-box", padding: 10, borderRadius: 12, border: `1px solid ${P.line}`, fontSize: 16, background: P.card, color: P.text, fontFamily: "inherit" }} />
          {note && <div role="status" style={{ fontSize: 12.5 }}>{note}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              disabled={!ownedText.trim()}
              onClick={() => {
                const rows = parseDeckText(ownedText);
                const next = { ...owned };
                let n = 0;
                rows.forEach((r) => {
                  const c = findCard(db, r.n);
                  if (!c) return;
                  next[c.n] = Math.max(next[c.n] || 0, r.q);
                  n++;
                });
                setOwned(saveOwned(next));
                setOwnedText("");
                setNote(`${n}種を登録しました。`);
              }}
              style={btn(P, true, { flex: 1, minHeight: 42 })}
            >
              足す
            </button>
            {ownedN > 0 && (
              <button onClick={() => window.confirm("持っているカードの登録をすべて消しますか？") && setOwned(saveOwned({}))} style={btn(P, false, { minHeight: 42 })}>
                全部消す
              </button>
            )}
          </div>
        </ChatSheet>
      )}
    </>
  );
}
