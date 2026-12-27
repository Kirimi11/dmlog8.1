import React from "react";
// 案25：答えずに飛ばした質問が続いた所を、1行にたたむ
export function foldSkips(list, opened) {
  const out = [];
  let run = [];
  const flush = () => {
    if (run.length >= 2 && !opened[run[0].id]) out.push({ id: "fold_" + run[0].id, fold: run });
    else out.push(...run);
    run = [];
  };
  for (const q of list) {
    if (q.skip && !q.a) run.push(q);
    else (flush(), out.push(q));
  }
  flush();
  return out;
}
export function SkipFold({ run, onOpen, P }) {
  return (
    <button onClick={() => onOpen(run[0].id)} style={{ alignSelf: "center", margin: "2px auto", minHeight: 36, padding: "6px 16px", borderRadius: 18, border: `1px solid ${P.line}`, background: "transparent", color: P.sub, fontSize: 12.5, fontFamily: "inherit", cursor: "pointer" }}>
      答えずに飛ばした質問 {run.length}件を見る
    </button>
  );
}
