import React from "react";
// 案38：CPUと対戦の設定の画面を飛ばして、すぐ対戦ルームへ。飛ばしている間はデッキの画面に「設定の画面を出す」が出るので、そこでいつでも切れる
const KEY = "dmlog_cpu_skip";
const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } };
export function CpuSkip({ go, busy, token, P }) {
  const [on, setOn] = React.useState(read);
  React.useEffect(() => {
    if (!on || busy || token.fired) return;
    token.fired = true;
    go();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 40, fontSize: 13, color: P.sub, cursor: "pointer" }}>
      <input
        type="checkbox"
        checked={on}
        style={{ width: 20, height: 20 }}
        onChange={(e) => {
          token.fired = true;
          setOn(e.target.checked);
          try { e.target.checked ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch (x) {}
        }}
      />
      次から、この画面を飛ばす
    </label>
  );
}
// デッキの画面：飛ばしている時だけ出る1行
export function CpuSkipOff({ styles }) {
  const [on, setOn] = React.useState(read);
  if (!on) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 12, fontSize: 13 }}>
      <span style={{ ...styles.settingsItemDesc, flex: "1 1 0", minWidth: 0, fontSize: 13 }}>CPUと対戦は、設定の画面を飛ばして始めます</span>
      <button onClick={() => { try { localStorage.removeItem(KEY); } catch (x) {} setOn(false); }} style={{ ...styles.chip, minHeight: 44, whiteSpace: "nowrap" }}>設定の画面を出す</button>
    </div>
  );
}
