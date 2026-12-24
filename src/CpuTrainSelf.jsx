// 自己対戦と改善の提案の画面（持ち主だけ。2026-12-22〜。12-24 から本物のカード処理：cpuSelfReal.js）
// 今のCPUに勝ち越した時だけ、この端末のCPUの先読みで使う（cpuSelfBg.js）。
import React, { useEffect, useState } from "react";
import { palette } from "./cards.jsx";
import { startSelf, stopSelf, selfState, savedValue, setValueOn, adoptValue, SELF_EV } from "./cpuSelfBg.js";
import { listProposals, decide, propose, PROP_EV } from "./cpuPropose.js";
import { OFFLINE_PROPS } from "./cpuOfflineProps.js";
import { loadSelf, candidates, selfLine } from "./cpuSelfReal.js";
import { loadCloud, cloudLine, knobProp } from "./cpuSelfCloud.js";
import { addKnob } from "./cpuTune.js";
import { cpuFlags, setCpuFlag } from "./cpuFlags.js";
import { addLesson } from "./cpuLesson.js";
import { teachCpu, addLes, forgetTaught } from "./cpu.js";
import { SelfNowCard } from "./SelfNow.jsx";

// 提案を入れた時の中身（kind ごと）
const applyProp = (x) => {
  if (x.kind === "value") adoptValue(x.data);
  else if (x.kind === "policy" && x.data && x.data.text) teachCpu(x.data.text, { noChat: true, noAi: true });
  else if (x.kind === "flag" && x.data) [x.data.flag, ...(x.data.flags || [])].filter(Boolean).forEach((f) => setCpuFlag(f, true));
  else if (x.kind === "knob" && x.data) addKnob(x.data.knob), setCpuFlag("tune", true); // 自己対戦で見つけた調整
  else if (x.kind === "lesson" && x.data) addLesson(x.data);
  else if (x.kind === "think" && x.data) {
    // 話し合い・作戦・見直しで考えた教え（cpuTalk.js・cpuRecheck.js）。入れた時に、読み直しで置きかわる前の決まりをやめる
    addLes(x.data.keys, x.data.lessons || []);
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
      setCloud(d);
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

export default function CpuTrainSelf({ onClose }) {
  const P = palette();
  const [s, setS] = useState(() => selfState());
  const [sv, setSv] = useState(() => savedValue());
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const up = () => (setS(selfState()), setSv(savedValue()));
    window.addEventListener(SELF_EV, up);
    return () => window.removeEventListener(SELF_EV, up);
  }, []);
  const self = loadSelf();
  const tries = candidates(cpuFlags());
  const pct = (x) => `${Math.round((x || 0) * 1000) / 10}%`;
  const start = async () => {
    const r = await startSelf();
    if (r === "nodeck") setMsg("40枚のデッキがありません。デッキを作るか、CPUと対戦してから始めてください。");
  };
  const box = { padding: "10px 12px", borderRadius: 10, background: P.card, border: `1px solid ${P.line}`, fontSize: 13, lineHeight: 1.7 };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 120, background: "rgba(0,0,0,.35)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 520, height: "80vh", background: P.bg, color: P.text, borderRadius: "16px 16px 0 0", display: "flex", flexDirection: "column", paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "12px 14px", borderBottom: `1px solid ${P.line}` }}>
          <b style={{ flex: 1, fontSize: 15 }}>自己対戦と改善の提案</b>
          <button onClick={onClose} style={{ padding: "5px 12px", borderRadius: 14, border: `1px solid ${P.line}`, background: "transparent", color: P.text, fontSize: 12, fontFamily: "inherit" }}>閉じる</button>
        </div>
        <div style={{ padding: "10px 12px 8px" }}>
          <SelfNowCard P={P} />
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: "12px", display: "flex", flexDirection: "column", gap: 10 }}>
          <Proposals P={P} />
          <b style={{ fontSize: 14, marginTop: 6 }}>自己対戦で鍛える</b>
          <div style={{ fontSize: 12, color: P.sub, lineHeight: 1.6 }}>
            改善の提案のうち、まだ入れていない考え方を1つずつ足したCPUと、今のCPUを、あなたのデッキで戦わせます。カードの処理は対戦の画面と同じです。結果は上の提案に出ます。CPUに自動では入れません。デッキや対戦の画面を開いている間と、別のアプリにしている間は休みます。アプリを閉じている間は、GitHub の無料の機械が環境デッキどうしで1日に4回、同じ勝負を続けます（あなたのデッキや記録は送りません）。
          </div>
          <div style={box}>
            {tries.length ? tries.map((x) => <div key={x.key}>{x.title.slice(0, 28)}…：<b>{selfLine(self.rec[x.key]).replace(/^[^：]*：/, "") || "まだ試していません"}</b></div>) : <div>試す考え方は、いまはありません。</div>}
            {self.odd.length > 0 && <div style={{ color: P.sub }}>決着しなかった試合：{self.odd.length}（最後：{self.odd[self.odd.length - 1].a} 対 {self.odd[self.odd.length - 1].b}）</div>}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            {!s.run ? (
              <button onClick={start} style={{ flex: 1, padding: "10px", borderRadius: 20, border: "none", background: P.accent, color: "#fff", fontSize: 14, fontWeight: 700, fontFamily: "inherit" }}>自己対戦を始める</button>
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
        </div>
      </div>
    </div>
  );
}
