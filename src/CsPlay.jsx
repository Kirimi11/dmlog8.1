// 自分でプレイして参加するCSの画面（12-27）：試合の間のページ・結果のページと、対戦の画面を開く所。進み方は csPlay.js、対戦はいつものCPU対戦（DeckAnalysis → SoloPlay の scene.cs）
import React, { useEffect, useMemo, useState } from "react";
import { OnBack, BackBtn } from "./PageBox.jsx";
import { useCards, useCardText, findCard, LazyFallback, importRetry } from "./cards.jsx";
import { deckRows } from "./startScene.js";
import { loadKeep } from "./cpuKeep.js";
import { askStart } from "./sceneGo.js";
import { askBox } from "./askBox.jsx";
import { putGame, quitPlay, again, savePlay, gameId, sceneOf, record, placeText, newsText } from "./csPlay.js";
import { csResult, csTake } from "./csMatch.jsx";
import { ruleLine } from "./csRules.js";
const DeckAnalysis = React.lazy(() => importRetry(() => import("./DeckAnalysis.jsx")));
const RES = { win: "勝ち", lose: "負け", draw: "両者負け", bye: "不戦勝" };

export default function CsPlay({ P, btn, ev, onEv, onClose }) {
  const { db } = useCards(true);
  const text = useCardText(true); // 効果文がそろってから対戦を始める
  const [run, setRun] = useState(null); // 対戦中：sceneOf の答え
  const [kept, setKept] = useState(false); // この試合の途中が残っている
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const gid = gameId(ev);
  const put = (e) => { if (!savePlay(e)) setMsg("端末に保存できませんでした。閉じると、ここまでの結果が消えるかもしれません。"); onEv(e); };
  // 終わった対戦の結果を受け取る（対戦の画面を閉じた時・開き直した時）
  const take = () => {
    const r = csResult(gid);
    if (!r || !ev.cur) return;
    put(putGame(ev, ev.cur.games.length, r));
    csTake();
  };
  useEffect(() => {
    if (run) return undefined;
    take();
    let on = true;
    loadKeep().then((k) => { const c = k && k.info && k.info.scene && k.info.scene.cs; if (on) setKept(!!gid && !!c && c.id === gid); }).catch(() => {});
    return () => { on = false; };
  }, [run, gid]); // eslint-disable-line react-hooks/exhaustive-deps
  // 対戦している間は、裏の試合（自己対戦・環境デッキどうし）を休ませる
  useEffect(() => {
    if (!run) return undefined;
    window.__dmlogCsBusy = true;
    return () => { window.__dmlogCsBusy = false; };
  }, [run]);
  const my = ev.types[ev.pl[ev.me]];
  const rows = useMemo(() => (db ? deckRows({ cards: my.cards.map((x) => [x.n, x.q, x.a]) }, (n) => findCard(db, n)) : null), [db, ev.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    setBusy(true);
    if (kept || (await askStart())) setRun(sceneOf(ev));
    setBusy(false);
  };
  if (run && rows)
    return (
      <React.Suspense fallback={<LazyFallback />}>
        <DeckAnalysis rows={rows} initialTab="solo" cpuStart scene={run} title={my.name} deckId="" onClose={() => setRun(null)} />
      </React.Suspense>
    );

  const c = ev.cur;
  const done = ev.phase === "done";
  const rec = record(ev);
  const ready = !!db && text.ready;
  const gw = c ? c.games.filter((g) => g.win).length : 0;
  const gl = c ? c.games.filter((g) => !g.win && !g.draw).length : 0;
  const news = newsText(ev);
  const box = { padding: "10px 12px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.7 };
  const cell = (label, v) => <div style={{ flex: 1, minWidth: 90 }}><div style={{ fontSize: 11.5, color: P.sub }}>{label}</div><b style={{ fontSize: 20, lineHeight: 1.3 }}>{v}</b></div>;
  const quit = async () => { if (await askBox("この大会を途中でやめますか？\nいまの試合は負けになり、このあとの試合には出られません。", { ok: "やめる", danger: true })) put(quitPlay(ev)); };
  return (
    <div data-csplay={done ? "done" : "wait"} style={{ position: "fixed", inset: 0, zIndex: 120, background: P.bg, color: P.text, overflowY: "auto", padding: "calc(env(safe-area-inset-top, 0px) + 12px) max(12px, env(safe-area-inset-right, 0px)) calc(env(safe-area-inset-bottom, 0px) + 20px) max(12px, env(safe-area-inset-left, 0px))", boxSizing: "border-box" }}>
      <div style={{ maxWidth: 560, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <OnBack f={onClose} />
          <BackBtn P={P} onClick={onClose} />
          <b style={{ flex: 1, minWidth: 0, fontSize: 15, overflowWrap: "anywhere" }}>{ev.name}</b>
        </div>
        {msg && <div role="alert" style={{ fontSize: 12.5, color: "#b5432e" }}>{msg}</div>}
        <div style={{ ...box, border: `2px solid ${P.accent}` }}>
          <b data-csnow="1" style={{ fontSize: done ? 28 : 20, lineHeight: 1.4 }}>{done ? placeText(ev) : c.label}</b>
          <div style={{ fontSize: 12, color: P.sub, overflowWrap: "anywhere" }}>自分のデッキ：{my.name}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "6px 0" }}>
            {cell("成績", `${rec.w}勝${rec.l}敗`)}
            {ev.now > 0 && cell(ev.phase === "swiss" ? "いまの順位" : "予選の順位", `${ev.now}位`)}
            {cell("参加", `${ev.pl.length}人`)}
          </div>
          {!done && c.bo === 3 && <div style={{ fontWeight: 700 }}>2本先取：{gw}勝{gl}敗（次は{c.games.length + 1}本目）</div>}
          {!done && (
            <>
              <button data-csgo="1" onClick={start} disabled={!ready || busy} style={{ ...btn(true), width: "100%", minHeight: 50, fontSize: 16, marginTop: 4, opacity: ready ? 1 : 0.5 }}>
                {!ready ? (text.error ? "カードを読み込めませんでした" : "カードを読み込んでいます…") : kept ? "対戦の続きへ" : c.games.length ? `${c.games.length + 1}本目へ` : ev.log.length ? "次の試合へ" : "最初の試合へ"}
              </button>
              <div style={{ fontSize: 11.5, color: P.sub, marginTop: 4 }}>相手のデッキは、対戦が終わるまで出しません。{ev.R.limit ? `制限時間は${ev.R.limit}分です。` : ""}</div>
            </>
          )}
          {done && ev.champ !== ev.me && <div>優勝したデッキ：<b>{ev.types[ev.pl[ev.champ]].name}</b></div>}
          {done && (
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button onClick={() => put(again(ev))} style={{ ...btn(true), flex: 1, minHeight: 46 }}>もう一度参加</button>
              <button onClick={onClose} style={{ ...btn(false), flex: 1, minHeight: 46 }}>閉じる</button>
            </div>
          )}
        </div>
        {ev.log.length > 0 && (
          <div style={box}>
            <b>自分の試合</b>
            {ev.log.map((x, i) => (
              <div key={i} data-cslog="1" style={{ display: "flex", gap: 8, borderTop: i ? `1px solid ${P.line}` : "none", padding: "3px 0" }}>
                <span style={{ width: 84, color: P.sub, fontSize: 12 }}>{x.label}</span>
                <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{x.opp == null ? "" : ev.types[x.opp].name}</span>
                <b style={{ color: x.res === "win" || x.res === "bye" ? P.accent : P.sub }}>{RES[x.res]}{x.sc ? ` ${x.sc}` : ""}</b>
              </div>
            ))}
          </div>
        )}
        {news.length > 0 && (
          <div style={box}>
            <b>ほかの卓</b>
            {news.map((t, i) => <div key={i} style={{ fontSize: 12.5 }}>{t}</div>)}
          </div>
        )}
        <div style={{ fontSize: 11.5, color: P.sub, lineHeight: 1.7 }}>
          {ruleLine(ev.R)}<br />
          {ev.swap > 0 ? `リストのないデッキの${ev.swap}人は、リストのあるデッキに入れ替えています。` : ""}この大会の対戦は、大会の記録・ポイント・測った相性には入りません。
        </div>
        {!done && <button onClick={quit} style={{ ...btn(false), alignSelf: "flex-start", fontSize: 12.5 }}>途中でやめる</button>}
      </div>
    </div>
  );
}
