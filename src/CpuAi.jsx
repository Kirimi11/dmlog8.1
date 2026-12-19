// CPUのAI（強化学習・実験）の画面：CPUと対戦の準備画面の①に出す（担当 cpurl）。
// モデルの版・学習した対戦の数・最近の勝率、「学習する」（この画面を開いているあいだ、端末で練習の対戦を少しずつ）、
// 「学習をリセット」、「AIを使う」「迷ったときは Gemini に聞く」（無料枠の残り）のスイッチ。
import React, { useEffect, useState } from "react";
import { palette } from "./cards.jsx";
import { startBg, stopBg, bgState, BG_EV, SESSION_CAP } from "./cpuLearnBg.js";
import { loadRL, saveRL, ensureRL, resetRL, loadShipped, rlOpt, setRlOpt, recentWin, RL_EV } from "./cpuRL.js";
import { gemLeft, GEM_PER_GAME } from "./cpuGemini.js";

function Switch({ on, onChange, label }) {
  const P = palette();
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} style={{ flexShrink: 0, position: "relative", width: 52, height: 30, borderRadius: 15, border: "none", padding: 0, background: on ? P.accent : P.line, cursor: "pointer" }}>
      <span style={{ position: "absolute", top: 3, left: on ? 25 : 3, width: 24, height: 24, borderRadius: 12, background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.3)", transition: "left .15s" }} />
    </button>
  );
}

export default function CpuAiPanel({ style = {}, flash = () => {} }) {
  const P = palette();
  const [m, setM] = useState(() => loadRL());
  const [opt, setOpt] = useState(() => rlOpt());
  const [gem, setGem] = useState(null);
  const [bg, setBg] = useState(() => bgState());
  const [sure, setSure] = useState(false);
  useEffect(() => {
    ensureRL().then((x) => x && setM(x)).catch(() => {});
    const up = () => (setM(loadRL()), setOpt(rlOpt()));
    const upBg = () => (setBg(bgState()), setM(loadRL()));
    window.addEventListener(RL_EV, up);
    window.addEventListener(BG_EV, upBg);
    return () => {
      window.removeEventListener(RL_EV, up);
      window.removeEventListener(BG_EV, upBg);
    };
  }, []);
  useEffect(() => {
    if (opt.gem) gemLeft().then(setGem).catch(() => setGem(null));
  }, [opt.gem]);
  // 学習：Web Worker で練習の対戦（ほかの画面に移っても続く。画面が見えないあいだは休む。1回で SESSION_CAP 戦まで）
  const start = async () => {
    if (bg.run) return stopBg();
    const why = await startBg();
    if (why === "nodeck") flash("練習に使うデッキがありません（デッキを1つ作ってください）", 3500);
    else if (why) flash("学習を始められませんでした", 3000);
  };
  const run = bg.run;
  const prog = { n: bg.n, w: bg.w };
  const reset = async () => {
    if (!sure) return setSure(true);
    setSure(false);
    stopBg();
    const s = await loadShipped();
    setM(resetRL(s));
    flash("CPUのAIを、アプリに入っている最初の状態にもどしました", 3000);
  };
  const real = recentWin(m, true);
  const sim = recentWin(m, false);
  const row = { display: "flex", alignItems: "center", gap: 8, marginTop: 8 };
  const btn = { padding: "7px 12px", borderRadius: 10, border: `1px solid ${P.line}`, background: P.card || "transparent", color: P.text, fontSize: 13, fontWeight: 700, cursor: "pointer" };
  return (
    <div data-cpuai="1" style={{ padding: "10px 10px", borderRadius: 10, border: `1px solid ${P.line}`, ...style }}>
      <div style={{ fontSize: 13, fontWeight: 700 }}>CPUのAI（強化学習・実験）</div>
      <div style={{ fontSize: 11, color: P.sub, lineHeight: 1.4, marginTop: 2 }}>対戦を重ねて、マナ・使う順・攻撃・ブロック・狙う相手の迷う所を学びます。あなたのプレーもまねします。教えたこと（チャット・お手本・デッキごとの動き方・計画）がいつも先です。</div>
      <div style={row}>
        <div style={{ flex: 1, fontSize: 13 }}>AIを使う：{opt.on ? "オン" : "オフ"}</div>
        <Switch on={opt.on} label="CPUのAIを使う" onChange={(v) => setOpt(setRlOpt({ on: v }))} />
      </div>
      <div style={row}>
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
          <div style={{ fontSize: 13 }}>先を読む：{opt.look ? "オン" : "オフ"}</div>
          <div style={{ fontSize: 11, color: P.sub }}>マナ・使うカード・攻撃で迷ったら、候補ごとに最後まで何回か試しに打ってみて、いちばん勝てた手を選びます（1回の判断に0.5秒ほど。端末の中だけで動きます）</div>
        </div>
        <Switch on={opt.look} label="先を読む" onChange={(v) => setOpt(setRlOpt({ look: v }))} />
      </div>
      <div style={{ fontSize: 12, marginTop: 8, lineHeight: 1.6 }}>
        {m ? (
          <>
            <div>モデル：{m.base || m.ver}{m.real || m.sim ? "（この端末で学習ずみ）" : ""}</div>
            <div>学習した対戦：{(m.games || 0).toLocaleString()}回（あなたとの対戦 {m.real || 0}回・端末での練習 {m.sim || 0}回）</div>
            <div>あなたのプレーから学んだ判断：{(m.bc || 0).toLocaleString()}回</div>
            <div>最近の勝率：あなたとの対戦 {real == null ? "まだなし" : `${real}%`}・練習 {sim == null ? "まだなし" : `${sim}%`}</div>
            {m.ev ? <div style={{ color: P.sub, fontSize: 11 }}>最初の学習：ふつうのCPUとの勝率 {m.ev.before}% → {m.ev.after}%（{m.ev.n}戦で計測）</div> : null}
          </>
        ) : (
          <div style={{ color: P.sub }}>モデルを読み込み中…</div>
        )}
      </div>
      <div style={{ ...row, flexWrap: "wrap" }}>
        <button onClick={start} style={{ ...btn, ...(run ? { background: P.accent, color: "#fff", border: "none" } : {}) }} aria-label={run ? "学習をやめる" : "学習する"}>
          {run ? "学習をやめる" : "学習する"}
        </button>
        <button onClick={reset} style={{ ...btn, ...(sure ? { color: "#c0392b", borderColor: "#c0392b" } : {}) }}>
          {sure ? "もう一度押すとリセット" : "学習をリセット"}
        </button>
      </div>
      {!run && bg.why && bg.n ? <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>前回の学習：練習の対戦 {bg.n}回{bg.why === "cap" ? "（上限まで学習しました）" : ""}</div> : null}
      {run ? <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>学習中：練習の対戦 {prog.n}回／{SESSION_CAP}回・ふつうのCPUに {prog.w}% 勝ち（ほかの画面でも続きます。アプリが見えないあいだは休みます）</div> : null}
      <div style={row}>
        <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
          <div style={{ fontSize: 13 }}>迷ったときは Gemini に聞く：{opt.gem ? "オン" : "オフ"}</div>
          <div style={{ fontSize: 11, color: P.sub }}>
            {opt.gem
              ? gem
                ? gem.key
                  ? `今日の無料枠の残り ${gem.free}回（CPUが使えるのは ${gem.left}回・1回の対戦で${GEM_PER_GAME}回まで）`
                  : "Gemini のキーが登録されていないので聞きません（設定で登録できます）"
                : "無料枠を確かめています…"
              : `AIが迷ったときだけ、マナ・使うカード・とどめを狙うか・自動で処理できない効果を Gemini に聞きます（1回の対戦で${GEM_PER_GAME}回まで）`}
          </div>
        </div>
        <Switch on={opt.gem} label="迷ったときは Gemini に聞く" onChange={(v) => setOpt(setRlOpt({ gem: v }))} />
      </div>
    </div>
  );
}
