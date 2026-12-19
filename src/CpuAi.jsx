// CPUのAI（強化学習・実験）の画面：CPUと対戦の準備画面の①に出す（担当 cpurl）。
// モデルの版・学習した対戦の数・最近の勝率、「学習する」（この画面を開いているあいだ、端末で練習の対戦を少しずつ）、
// 「学習をリセット」、「AIを使う」「迷ったときは Gemini に聞く」（無料枠の残り）のスイッチ。
import React, { useEffect, useRef, useState } from "react";
import { palette, loadCards, loadCardText, findCard } from "./cards.jsx";
import { loadRL, saveRL, ensureRL, resetRL, loadShipped, rlOpt, setRlOpt, recentWin, RL_EV } from "./cpuRL.js";
import { gemLeft, GEM_PER_GAME } from "./cpuGemini.js";

// 端末で練習に使うデッキ：デッキの一覧と、CPU用に直したデッキ
function deviceDecks() {
  const out = [];
  try {
    (JSON.parse(localStorage.getItem("deck_lists") || "[]") || []).forEach((d) => d && Array.isArray(d.cards) && d.cards.length && out.push({ name: d.name, cards: d.cards.map((x) => [x.n, x.q]) }));
  } catch {
    // ignore
  }
  try {
    const c = JSON.parse(localStorage.getItem("dmlog_cpu_deck") || "null");
    if (c && Array.isArray(c.cards) && c.cards.length) out.push({ name: c.name || "CPU", cards: c.cards.map((x) => [x.n, x.q]) });
  } catch {
    // ignore
  }
  return out;
}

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
  const [run, setRun] = useState(false);
  const [prog, setProg] = useState({ n: 0, w: 0 });
  const [sure, setSure] = useState(false);
  const stopRef = useRef(true);
  useEffect(() => {
    ensureRL().then((x) => x && setM(x)).catch(() => {});
    const up = () => (setM(loadRL()), setOpt(rlOpt()));
    window.addEventListener(RL_EV, up);
    return () => {
      window.removeEventListener(RL_EV, up);
      stopRef.current = true; // 画面を閉じたら学習も止める
    };
  }, []);
  useEffect(() => {
    if (opt.gem) gemLeft().then(setGem).catch(() => setGem(null));
  }, [opt.gem]);
  // 学習：1回の対戦ごとに少し休む（画面が固まらない・電池を使いすぎない）。画面が見えていないあいだは休む。20回ごとに保存
  const start = async () => {
    if (run) {
      stopRef.current = true;
      return;
    }
    const decks0 = deviceDecks();
    if (!decks0.length) return flash("練習に使うデッキがありません（デッキを1つ作ってください）", 3500);
    stopRef.current = false;
    setRun(true);
    try {
      const [{ makeLearner, prepDecks }, db] = await Promise.all([import("./cpuTrain.js"), loadCards().then(() => loadCardText()).then(() => loadCards())]);
      const lookup = (n) => findCard(db, n);
      const decks = prepDecks(decks0, lookup);
      if (!decks.length) throw new Error("no deck");
      const base = (await ensureRL()) || loadRL();
      const L = makeLearner(base, decks, { lookup, cardCache: new Map() });
      let n = 0;
      let w = 0;
      while (!stopRef.current) {
        if (document.hidden) {
          await new Promise((r) => setTimeout(r, 1000));
          continue;
        }
        const r = L.step();
        n++;
        w += r.R;
        if (n % 5 === 0) setProg({ n, w: Math.round((w / n) * 100) });
        if (n % 20 === 0) setM(saveRL(L.model));
        await new Promise((res) => setTimeout(res, 120));
      }
      setM(saveRL(L.model));
      flash(`学習をやめました（練習の対戦 ${n}回）`, 3000);
    } catch (e) {
      console.error("cpu rl learn", e);
      flash("学習を始められませんでした", 3000);
    }
    stopRef.current = true;
    setRun(false);
  };
  const reset = async () => {
    if (!sure) return setSure(true);
    setSure(false);
    stopRef.current = true;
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
      <div style={{ fontSize: 11, color: P.sub, lineHeight: 1.4, marginTop: 2 }}>対戦を重ねて、マナ・使う順・攻撃・ブロックの迷う所を学びます。教えたこと（チャット・お手本・デッキごとの動き方・計画）がいつも先です。</div>
      <div style={row}>
        <div style={{ flex: 1, fontSize: 13 }}>AIを使う：{opt.on ? "オン" : "オフ"}</div>
        <Switch on={opt.on} label="CPUのAIを使う" onChange={(v) => setOpt(setRlOpt({ on: v }))} />
      </div>
      <div style={{ fontSize: 12, marginTop: 8, lineHeight: 1.6 }}>
        {m ? (
          <>
            <div>モデル：{m.base || m.ver}{m.real || m.sim ? "（この端末で学習ずみ）" : ""}</div>
            <div>学習した対戦：{(m.games || 0).toLocaleString()}回（あなたとの対戦 {m.real || 0}回・端末での練習 {m.sim || 0}回）</div>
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
      {run ? <div style={{ fontSize: 11.5, color: P.sub, marginTop: 6 }}>学習中：練習の対戦 {prog.n}回・ふつうのCPUに {prog.w}% 勝ち（この画面を開いているあいだだけ動きます）</div> : null}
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
              : "AIの自信が低いときだけ、マナ・使うカードを Gemini に聞きます"}
          </div>
        </div>
        <Switch on={opt.gem} label="迷ったときは Gemini に聞く" onChange={(v) => setOpt(setRlOpt({ gem: v }))} />
      </div>
    </div>
  );
}
