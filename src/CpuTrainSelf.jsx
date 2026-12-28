// 自己対戦と改善の提案の画面（持ち主だけ。2026-12-22〜。12-24 から本物のカード処理：cpuSelfReal.js）
// 今のCPUに勝ち越した時だけ、この端末のCPUの先読みで使う（cpuSelfBg.js）。
import React, { useEffect, useState } from "react";
import PageBox from "./PageBox.jsx";
import { palette } from "./cards.jsx";
import { startSelf, autoSelf, stopSelf, selfState, savedValue, setValueOn, adoptValue, SELF_EV, onPhone } from "./cpuSelfBg.js";
import { loadMark, selfPace, setSelfPace, selfWant } from "./cpuSelfMark.js"; // 続きから・休み方
import { listProposals, decide, propose, PROP_EV } from "./cpuPropose.js";
import { OFFLINE_PROPS } from "./cpuOfflineProps.js";
import { loadSelf, selfLine } from "./cpuSelfReal.js";
import { loadRev, revProposal } from "./cpuSelfReview.js"; // 1戦ごとの振り返り
import { adoptFixes } from "./cpuFix.js";
import { envDecks } from "./cpuSelfDecks.js";
import { adoptJoseki, joText } from "./cpuJoseki.js";
import { loadJol, joView, cloudJo } from "./cpuJosekiLearn.js"; // 定石
import { loadBook } from "./cpuBook.js";
import { loadBkl, bookLine, cloudBook, asLoops } from "./cpuBookLearn.js"; // ループの盤面を作る練習
import { loadCloud, cloudLine, knobProp } from "./cpuSelfCloud.js";
import { addKnob } from "./cpuTune.js";
import { setCpuFlag, cpuFlags } from "./cpuFlags.js";
import { addLesson } from "./cpuLesson.js";
import { teachCpu, addLes, addWords, forgetTaught } from "./cpu.js";
import { SelfNowCard } from "./SelfNow.jsx";

// 提案を入れた時の中身（kind ごと）
const applyProp = (x) => {
  if (x.kind === "value") adoptValue(x.data);
  else if (x.kind === "policy" && x.data && x.data.text) teachCpu(x.data.text, { noChat: true, noAi: true });
  else if (x.kind === "flag" && x.data) [x.data.flag, ...(x.data.flags || [])].filter(Boolean).forEach((f) => setCpuFlag(f, true));
  else if (x.kind === "knob" && x.data) addKnob(x.data.knob), setCpuFlag("tune", true); // 自己対戦で見つけた調整
  else if (x.kind === "fix" && x.data) adoptFixes(x.data.fixes), setCpuFlag("fix", true); // 自己対戦の振り返りの直し（cpuFix.js）
  else if (x.kind === "joseki" && x.data) adoptJoseki(x.data), setCpuFlag("joseki", true); // 自己対戦で見つけた定石（cpuJoseki.js）
  else if (x.kind === "book" && x.data) setCpuFlag("bookin", { ids: { ...((cpuFlags().bookin || {}).ids || {}), ...Object.fromEntries((x.data.ids || []).map((i) => [i, x.data.k])) } }); // ループの盤面を作る集め方（cpuBookPlan.js）
  else if (x.kind === "lesson" && x.data) addLesson(x.data);
  else if (x.kind === "think" && x.data) {
    // 話し合い・作戦・見直しで考えた教え（cpuTalk.js・cpuRecheck.js）。入れた時に、読み直しで置きかわる前の決まりをやめる
    if ((x.data.lessons || []).length) addLes(x.data.keys, x.data.lessons);
    addWords(x.data.words);
    (x.data.drop || []).forEach((id) => forgetTaught(id));
  }
};
// 改善の提案（入れる・入れない）。あなたが決めるまでCPUには入らない
export function Proposals({ P }) {
  const [, setN] = useState(0);
  const [cloud, setCloud] = useState(null);
  useEffect(() => {
    // 開発のときに測った強化（入れない・入れたものは二度と出ない）
    OFFLINE_PROPS.forEach((p) => propose(p));
    // アプリを閉じている間の自己対戦の結果（この画面を開いた時だけ読む。読めなければ何も出さない）
    let on = true;
    loadCloud().then((d) => {
      if (!on || !d) return;
      Object.entries(d.rec).forEach(([k, r]) => { const p = knobProp(k, r); if (p) propose(p); });
      if (d.rev) propose(revProposal(d.rev, "。アプリを閉じている間の自己対戦（環境デッキどうし）"));
      cloudJo(d.jo || [], envDecks()).forEach((p) => propose(p));
      setCloud(d);
      if ((d.book || []).length) fetch(`${import.meta.env.BASE_URL || "/"}cpu-loop-decks.json`).then((r) => r.json()).then(async (l) => { const b = await loadBook(); if (on) cloudBook(d.book, [...l, ...asLoops(envDecks(), b, "env")], b).forEach((p) => propose(p)); }).catch(() => {});
    }).catch(() => {});
    const up = () => setN((n) => n + 1);
    window.addEventListener(PROP_EV, up);
    up(); // はじめて開いた時も、上で足した提案をすぐ出す
    return () => ((on = false), window.removeEventListener(PROP_EV, up));
  }, []);
  const all = listProposals();
  const rec = loadSelf().rec;
  const open = all.filter((x) => x.st === "new").sort((a, b) => b.at - a.at);
  const past = all.filter((x) => x.st !== "new").sort((a, b) => (b.done || 0) - (a.done || 0)).slice(0, 5);
  const btn = (main) => ({ padding: "6px 14px", borderRadius: 16, border: main ? "none" : `1px solid ${P.line}`, background: main ? P.accent : "transparent", color: main ? "#fff" : P.text, fontSize: 13, fontFamily: "inherit" });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <b style={{ fontSize: 14 }}>改善の提案{open.length ? `（${open.length}件）` : ""}</b>
      {!open.length && <div style={{ fontSize: 12, color: P.sub }}>いまは提案はありません。自己対戦で勝ち越した時や、対戦の記録に負け方のくせが出た時に、ここに出します。</div>}
      {open.filter((x) => String(x.key).startsWith("recheck:")).length > 2 && (
        <button onClick={() => open.filter((x) => String(x.key).startsWith("recheck:")).forEach((x) => decide(x.id, true, applyProp))} style={btn(true)}>
          前に教わったことの見直し（{open.filter((x) => String(x.key).startsWith("recheck:")).length}件）をまとめて入れる
        </button>
      )}
      {open.map((x) => (
        <div key={x.id} style={{ padding: "10px 12px", borderRadius: 10, background: P.card, border: `1.5px solid ${P.accent}`, fontSize: 13, lineHeight: 1.6 }}>
          <div style={{ fontWeight: 700 }}>{x.title}</div>
          <div><span style={{ color: P.sub }}>なぜ：</span>{x.why}</div>
          <div><span style={{ color: P.sub }}>証拠：</span>{x.ev}</div>
          {x.kind !== "knob" && cloud && cloudLine(cloud.rec[x.key]) && <div><span style={{ color: P.sub }}>アプリを閉じている間の自己対戦（環境デッキ）：</span>{cloudLine(cloud.rec[x.key])}</div>}
          {selfLine(rec[x.key]) && <div><span style={{ color: P.sub }}>この端末の自己対戦（あなたのデッキ）：</span>{selfLine(rec[x.key]).replace(/^[^：]*：/, "")}</div>}
          <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
            <button onClick={() => (decide(x.id, true, applyProp), setN((n) => n + 1))} style={btn(true)}>入れる</button>
            <button onClick={() => (decide(x.id, false), setN((n) => n + 1))} style={btn(false)}>入れない</button>
          </div>
        </div>
      ))}
      {past.length > 0 && (
        <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.6 }}>
          これまで：{past.map((x) => `${x.st === "adopted" ? "入れた" : "入れない"}「${x.title}」`).join("、")}
        </div>
      )}
    </div>
  );
}

// 見つけた定石：デッキごとに、ベースと、その下に相手ごとの対処
function JosekiList({ P, box }) {
  const jol = loadJol(), l = joView(jol), sub = { color: P.sub, fontSize: 12 };
  const one = (t, x, k) => (
    <div key={k} style={{ marginLeft: k === "base" ? 0 : 12, padding: "4px 0" }}>
      <div><b>{t}</b><span style={sub}>　{x.st}（{x.n}戦）</span></div>
      {x.ph !== "try" && x.c.length > 0 && <div style={{ fontSize: 12.5 }}>{joText(x.c)}</div>}
      {x.wl && <div style={sub}>{x.wl}</div>}
    </div>
  );
  return (
    <div style={box} data-joseki="1">
      <div style={{ fontWeight: 700 }}>デッキごとの定石</div>
      <div style={sub}>勝った試合に多い動きから候補を作り、入れた時と入れない時をくらべます。勝ち越した物だけ「改善の提案」に出します。ベースの答えが出たデッキは、続けて、よく当たる相手への対処も探します。</div>
      {l.map((x) => <div key={x.name} style={{ borderTop: `1px solid ${P.line}` }}>{one(`${x.name}のベース`, x, "base")}{x.vs.map((v) => one(`${v.foe}への対処`, v, v.foe))}</div>)}
      {jol.log.length > 0 && <div style={{ borderTop: `1px solid ${P.line}`, paddingTop: 4, ...sub }}>{[...jol.log].reverse().slice(0, 8).map((x) => <div key={x.at + x.t}>{x.t}</div>)}</div>}
    </div>
  );
}

// ループの盤面を作る練習（cpuBookLearn.js）。まだ1戦もなければ出さない
function BookList({ P, box }) {
  const st = loadBkl(), l = Object.entries(st.d).filter(([, T]) => Object.keys(T.a || {}).length), sub = { color: P.sub, fontSize: 12 };
  const [nm, setNm] = useState({});
  useEffect(() => {
    let on = true;
    if (l.length) loadBook().then((b) => on && setNm(Object.fromEntries(b.map((x) => [x.id, x.t])))).catch(() => {});
    return () => (on = false);
  }, [l.length]);
  if (!l.length) return null;
  return (
    <div style={box} data-bookl="1">
      <div style={{ fontWeight: 700 }}>ループの盤面を作る練習</div>
      <div style={sub}>自己対戦の1割までで、部品を集めて盤面を作る所を練習します。勝ちが増えた物だけ「改善の提案」に出します。</div>
      {l.slice(0, 30).map(([id, T]) => <div key={id} style={{ borderTop: `1px solid ${P.line}`, padding: "4px 0", fontSize: 12.5 }}><b>{/^my-/.test(id) ? "あなたのデッキ：" : /^env-/.test(id) ? "環境デッキ：" : ""}{nm[id.replace(/^(my|env)-/, "")] || "ループ"}</b><div style={sub}>{bookLine(T)}</div></div>)}
    </div>
  );
}

export default function CpuTrainSelf({ onClose }) {
  const P = palette();
  const [s, setS] = useState(() => selfState());
  const [sv, setSv] = useState(() => savedValue());
  const [msg, setMsg] = useState("");
  const [pace, setPace] = useState(() => selfPace());
  useEffect(() => {
    const up = () => (setS(selfState()), setSv(savedValue()));
    window.addEventListener(SELF_EV, up);
    window.__dmlogSelfOpen = 1; // この画面を開いている間は、画面を点けたままにし、触っていても休まない（cpuSelfBg.js・cpuSelfGentle.js）
    const m = loadMark();
    if (!selfState().run) selfWant() ? autoSelf() : m && m.run && !(m.tries >= 2) && startSelf(); // 始めたまま・動いている途中でアプリを閉じた：続きから始める
    return () => { window.__dmlogSelfOpen = 0; window.removeEventListener(SELF_EV, up); };
  }, []);
  const rev = loadRev(), log = [...rev.log].reverse().slice(0, 30);
  const pct = (x) => `${Math.round((x || 0) * 1000) / 10}%`;
  const start = async () => {
    const r = await startSelf();
    if (r === "nodeck") setMsg("環境デッキの一覧も、40枚のデッキもまだありません。デッキの画面を一度開いてから始めてください。");
  };
  const phone = onPhone(), more = !s.run && !!loadMark();
  const paceBtn = (v, t) => (
    <button key={v} aria-pressed={pace === v} onClick={() => (setSelfPace(v), setPace(v))} style={{ flex: 1, minHeight: 36, borderRadius: 18, border: `1.5px solid ${pace === v ? P.accent : P.line}`, background: pace === v ? P.accent : "transparent", color: pace === v ? "#fff" : P.text, fontSize: 13, fontWeight: pace === v ? 700 : 400, fontFamily: "inherit" }}>{t}</button>
  );
  const box = { padding: "10px 12px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.7 };
  return (
    <PageBox P={P} title="自己対戦と改善の提案" onBack={onClose} bodyStyle={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <SelfNowCard P={P} />
          {phone && (
            <div>
              <div style={{ display: "flex", gap: 8 }}>{paceBtn("full", "休まず続ける")}{paceBtn("calm", "休みながら（電池）")}</div>
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4, lineHeight: 1.5 }}>{pace === "full" ? "DmLogを開いている間は、ほかの画面でも進みます。対戦中と操作中は控えめにします。画面を点けたままにするのは、この画面だけです。" : "ほかの画面でも進みます。1試合ごとに同じくらい休み、30分で自動で止まります。"}</div>
            </div>
          )}
          <Proposals P={P} />
          <b style={{ fontSize: 14, marginTop: 6 }}>自己対戦で鍛える</b>
          <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6 }}>
            1戦ごとに、マナ・使うカード・攻撃の場面を5つ選び、別の手ならどうなるかを同じ配りで打ち直します。結果は何試合分もためて、良くなる手が見つかったら次の試合から使います。直したCPUが直す前のCPUに勝ち越したら、上の「改善の提案」に出します。CPUに自動では入れません。デッキは8割ほどが今週の環境デッキどうし（使用率の高いデッキほど多め）、残りはあなたのデッキ 対 環境デッキです。始めると、止めるまで、DmLogを開いている間はどの画面でも進みます（別のアプリにしている間は休みます）。閉じても、次にDmLogを開くと続きから始まります。アプリを閉じている間も、環境デッキどうしで1日4回、同じように進みます。
          </div>
          <div style={box}>
            <div>これまで<b>{rev.n}戦</b>・使っている直し<b>{rev.fixes.length}件</b>{rev.out ? `（役に立たず外した ${rev.out}件）` : ""}</div>
            <div style={{ fontWeight: 700, marginTop: 4 }}>見つけた事・直した事</div>
            {log.length ? log.map((x) => <div key={x.at + x.t} style={{ borderTop: `1px solid ${P.line}`, padding: "4px 0", fontSize: 12.5 }}><span style={{ color: P.sub }}>{new Date(x.at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}　</span>{x.t}</div>) : <div style={{ color: P.sub }}>まだありません。1戦終わるごとに、ここに1〜2行で残します。</div>}
          </div>
          <JosekiList P={P} box={box} />
          <BookList P={P} box={box} />
          <div style={{ display: "flex", gap: 8 }}>
            {!s.run ? (
              <button onClick={start} style={{ flex: 1, padding: "10px", borderRadius: 20, border: "none", background: P.accent, color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>{more ? "自己対戦を続きから始める" : "自己対戦を始める"}</button>
            ) : (
              <button onClick={() => stopSelf()} style={{ flex: 1, padding: "10px", borderRadius: 20, border: `1.5px solid ${P.accent}`, background: "transparent", color: P.accent, fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>自己対戦を止める</button>
            )}
          </div>
          {msg && <div style={{ fontSize: 12.5, color: P.accent }}>{msg}</div>}
          {sv && (
            <div style={box}>
              <div>保存した形勢の判断：{sv.n ? `今のCPUに${pct(sv.win)}（${sv.n}局）` : "まだ測っていません"}</div>
              <div>この端末のCPUで：<b>{sv.on ? "使っている" : "使っていない"}</b></div>
              {sv.on && (
                <button onClick={() => (setValueOn(false), setSv(savedValue()))} style={{ marginTop: 4, padding: "5px 12px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12, fontFamily: "inherit" }}>
                  使うのをやめる（今のCPUに戻す）
                </button>
              )}
            </div>
          )}
    </PageBox>
  );
}
