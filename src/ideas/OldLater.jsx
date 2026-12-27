import React from "react";
import { askBox } from "../askBox.jsx";
// 案29：「あとで答える」の、1週間より前の質問をまとめて消す
export function OldLater({ list, onDrop, style }) {
  const old = list.filter((x) => { const at = x.at || (x.q && x.q.at); return at && Date.now() - at > 7 * 86400000; });
  if (old.length < 5) return null;
  return (
    <button
      onClick={async () => {
        if (await askBox(`1週間より前の質問${old.length}件を消しますか？\n覚えたことは消えません。消した質問は戻せません。`, { ok: "消す", danger: true })) onDrop(old.map((x) => x.id));
      }}
      style={{ ...style, minHeight: 40 }}
    >
      1週間より前の質問 {old.length}件を消す
    </button>
  );
}
