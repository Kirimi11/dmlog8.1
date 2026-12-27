// CSシミュレーターの「大会のルール」の欄（12-27）。ふだんはたたんで、いまのルールを1行で出す。決まりと保存は csRules.js
import React, { useState } from "react";
import { PRESETS, RULE0, cleanRule, ruleErr, ruleLine, loadRules, saveRules, putRule } from "./csRules.js";

// ほかの数を入れる欄（ボタンにない数）。打っている間は打ったままを見せる（「160」の途中の「16」でボタンに切りかわって消えないように）
function Num({ P, inp, label, v, on, max, unit }) {
  const [t, setT] = useState(null);
  return (
    <label style={{ fontSize: 12, color: P.sub }}>
      {label}
      <input type="number" inputMode="numeric" min={0} max={max} value={t != null ? t : v || ""} onFocus={() => setT(v ? String(v) : "")} onBlur={() => setT(null)} onChange={(e) => (setT(e.target.value), on(Math.min(max, +e.target.value || 0)))} style={{ ...inp, width: 52, margin: "0 4px", fontSize: 16 }} />
      {unit}
    </label>
  );
}
const eq = (a, b) => JSON.stringify(cleanRule(a)) === JSON.stringify(cleanRule(b));
// rule：cs.rule、R：ruleOf の答え（実際の数）、onChange(rule)
export default function CsRules({ P, btn, inp, rule, R, onChange }) {
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [mine, setMine] = useState(() => loadRules());
  const [name, setName] = useState("");
  const r = { ...RULE0, ...cleanRule(rule) };
  const set = (patch) => onChange(cleanRule({ ...r, ...patch }));
  const err = ruleErr(R);
  const chip = (on, extra) => ({ ...btn(on), padding: "6px 11px", fontSize: 12.5, border: `1px solid ${on ? P.accent : P.line}`, ...extra });
  const Row = ({ label, items, cur, onPick, note, children }) => (
    <div style={{ marginTop: 10 }}>
      <div style={{ fontSize: 12, fontWeight: 700 }}>{label}</div>
      <div role="group" aria-label={label} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginTop: 4 }}>
        {items.map(([v, t]) => <button key={String(v)} aria-pressed={cur === v} onClick={() => onPick(v)} style={chip(cur === v)}>{t}</button>)}
        {children}
      </div>
      {note && <div style={{ fontSize: 11.5, color: P.sub, marginTop: 3 }}>{note}</div>}
    </div>
  );
  const num = (label, v, on, max, unit) => <Num P={P} inp={inp} label={label} v={v} on={on} max={max} unit={unit} />;
  const finals = r.maxLoss != null || R.cut > 1;
  const cur = r.maxLoss != null ? `l${r.maxLoss}` : r.cut == null ? "auto" : r.cut;
  const bo = [[1, "1本勝負"], [3, "2本先取"]];
  return (
    <div data-csrules="1">
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b style={{ flex: 1 }}>大会のルール</b>
        <button aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...btn(false), padding: "5px 12px", fontSize: 12 }}>{open ? "たたむ" : "変える"}</button>
      </div>
      <div data-csruleline="1" style={{ fontSize: 12.5 }}>{ruleLine(R)}</div>
      {err.map((t) => <div key={t} role="alert" style={{ fontSize: 12, color: "#b5432e", fontWeight: 700 }}>{t}</div>)}
      {open && (
        <>
          {Row({ label: "よく使う形", items: PRESETS.map((x, i) => [i, x.name]), cur: PRESETS.findIndex((x) => eq(x.rule, rule)), onPick: (i) => onChange(cleanRule(PRESETS[i].rule)) })}
          {mine.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 12, fontWeight: 700 }}>残した設定</div>
              {mine.map((x) => (
                <div key={x.name} style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  <button aria-pressed={eq(x.rule, rule)} onClick={() => onChange(x.rule)} style={chip(eq(x.rule, rule), { flex: 1, minWidth: 0, textAlign: "left", overflowWrap: "anywhere" })}>{x.name}</button>
                  <button aria-label={`「${x.name}」を消す`} onClick={() => setMine(saveRules(mine.filter((y) => y !== x)))} style={chip(false)}>消す</button>
                </div>
              ))}
            </div>
          )}
          {Row({ label: "参加人数", items: [[0, "分布のまま"], [16, "16人"], [32, "32人"], [64, "64人"], [128, "128人"]], cur: r.people, onPick: (v) => set({ people: v }), note: r.people ? "デッキの割合はそのままで人数を変えます。自分は1人のままです。" : "", children: num("ほか", [0, 16, 32, 64, 128].includes(r.people) ? "" : r.people, (v) => set({ people: v }), 512, "人") })}
          {Row({ label: "予選の回戦数", items: [[0, "人数に合わせる"], ...[4, 5, 6, 7, 8].map((n) => [n, `${n}回戦`])], cur: r.rounds, onPick: (v) => set({ rounds: v }), children: num("ほか", [0, 4, 5, 6, 7, 8].includes(r.rounds) ? "" : r.rounds, (v) => set({ rounds: v }), 15, "回戦") })}
          {Row({ label: "決勝に進む人", items: [["auto", "人数に合わせる"], [1, "決勝なし"], ...[2, 4, 8, 16, 32].map((n) => [n, `上位${n}人`]), ["l0", "全勝だけ"], ["l1", "1敗以下の全員"], ["l2", "2敗以下の全員"]], cur, onPick: (v) => set(v === "auto" ? { cut: null, maxLoss: null } : typeof v === "string" ? { cut: null, maxLoss: +v.slice(1) } : { cut: v, maxLoss: null }), children: num("上位", r.maxLoss == null && r.cut != null && ![1, 2, 4, 8, 16, 32].includes(r.cut) ? r.cut : "", (v) => set({ cut: v || null, maxLoss: null }), 512, "人") })}
          <button aria-expanded={more} onClick={() => setMore(!more)} style={{ ...btn(false), marginTop: 12, padding: "6px 12px", fontSize: 12.5 }}>{more ? "くわしくをたたむ" : "くわしく"}</button>
          {more && (
            <>
              {Row({ label: "負けた時", items: [[0, "予選は全部やる"], [1, "1敗でやめる"], [2, "2敗でやめる"], [3, "3敗でやめる"]], cur: r.drop, onPick: (v) => set({ drop: v }) })}
              {Row({ label: "予選の1試合", items: bo, cur: r.boQ, onPick: (v) => set({ boQ: v }) })}
              {finals && Row({ label: "決勝トーナメントの1試合", items: bo, cur: r.boF, onPick: (v) => set({ boF: v }) })}
              {finals && Row({ label: "最後の決勝戦", items: bo, cur: r.boL, onPick: (v) => set({ boL: v }), note: "2本先取は、測った1試合ごとの勝率から計算します。" })}
              {[r.boQ, r.boF, r.boL].includes(3) && Row({ label: "2本目からの先攻", items: [["loser", "前の対戦で負けた方"], ["random", "ランダム"]], cur: r.next, onPick: (v) => set({ next: v }), note: "自分で参加する時に使います。" })}
              {finals && Row({ label: "決勝の組み合わせ", items: [["rank", "予選の順位（1位と最下位）"], ["random", "くじ引き"]], cur: r.pair, onPick: (v) => set({ pair: v }) })}
              {finals && Row({ label: "決勝の先攻", items: [["random", "ランダム"], ["rank", "予選の上位"]], cur: r.firstF, onPick: (v) => set({ firstF: v }), note: "自分で参加する時に使います。先攻の有利は測っていないので、何回も回す計算には入りません。" })}
              {Row({ label: "勝ち数が同じ時の順位", items: [["opp", "当たった相手の勝ち数"], ["random", "ランダム"]], cur: r.tie, onPick: (v) => set({ tie: v }) })}
              {finals && Row({ label: "3位決定戦", items: [[false, "なし"], [true, "あり"]], cur: r.third, onPick: (v) => set({ third: v }), note: "自分で参加する時だけ行います。" })}
              {Row({ label: "1試合の制限時間", items: [[0, "なし"], [15, "15分"], [25, "25分"], [30, "30分"], [50, "50分"]], cur: r.limit, onPick: (v) => set({ limit: v }), children: num("ほか", [0, 15, 25, 30, 50].includes(r.limit) ? "" : r.limit, (v) => set({ limit: v }), 180, "分"), note: r.limit ? "予選は両者負け、決勝はシールドの多い方（同じなら予選の上位）の勝ちです。追加のターンはありません。" : "" })}
              {r.limit > 0 && (
                <div style={{ marginTop: 8 }}>
                  {num("予選の試合が時間切れになる見込み", r.dl, (v) => set({ dl: v }), 50, "%")}
                  <div style={{ fontSize: 11.5, color: P.sub }}>測った数字ではなく仮の数です。何回も回す計算だけに使います。</div>
                </div>
              )}
            </>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12, borderTop: `1px solid ${P.line}`, paddingTop: 10 }}>
            <input aria-label="設定の名前" value={name} onChange={(e) => setName(e.target.value)} placeholder="設定の名前" maxLength={30} style={{ ...inp, flex: 1, minWidth: 120, fontSize: 16 }} />
            <button disabled={!name.trim()} onClick={() => (setMine(saveRules(putRule(mine, name, r))), setName(""))} style={{ ...btn(false), opacity: name.trim() ? 1 : 0.45 }}>この設定を残す</button>
            <button onClick={() => onChange({})} style={btn(false)}>初めの設定に戻す</button>
          </div>
        </>
      )}
    </div>
  );
}
