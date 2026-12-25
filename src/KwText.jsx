// 12-25：能力の文を、カードに書いてあるまま見せる。「ラスト・バースト」などの言葉は点線の下線にして、押すと、その行のすぐ下に説明を出す
// 説明は、そのカードに書いてある注釈 → ほかのカードの注釈（cards.jsx の keywordReminder。本人が書き直したものがあればそれ） → 下の EXTRA の順
import React, { useState } from "react";
import { keywordReminder, keywordBase } from "./cards.jsx";

export const EXTRA = {
  侵略: "書かれている自分のクリーチャーが攻撃する時、手札にあるこのクリーチャーを、その上に重ねてもよい",
  S級侵略: "書かれている自分のクリーチャーが攻撃する時、手札のほか、書かれている場所からも、このクリーチャーをその上に重ねてもよい",
  革命チェンジ: "書かれている自分のクリーチャーが攻撃する時、そのクリーチャーと、手札にあるこのクリーチャーを入れ替えてもよい",
  シンパシー: "書かれている自分のカード1つにつき、このカードを使うコストが1少なくなる。コストは0以下にはならない",
  セイバー: "書かれている自分のクリーチャーが破壊される時、かわりにこのクリーチャーを破壊してもよい",
  ハイパーモード: "ハイパーモードを解放している間だけ、パワーがこの数になり、この下に書かれている能力を持つ",
  ハイパー化: "自分のメインステップ中に、コストのとおり自分のほかのクリーチャーをタップすると、ハイパーモードを解放できる。次の自分のターンのはじめまで続く",
  "アタック・チャンス": "書かれている自分のクリーチャーが攻撃する時、このカードをコストを支払わずに使ってもよい",
  メクレイド: "自分の山札の上から3枚を見る。その中から、書かれているコスト以下の、書かれている種類のカードを1枚、コストを支払わずに使ってもよい。残りを山札の下に置く",
  S革命チェンジ: "書かれている自分のクリーチャーが攻撃する時、そのクリーチャーと、手札かシールドゾーン（表向き）にあるこのクリーチャーを入れ替えてもよい",
  "G・ゼロ": "書かれている条件を満たしていれば、コストを支払わずに使ってもよい",
  進化: "書かれている自分のクリーチャーの上に重ねて出す。出たターンから攻撃できる",
  NEO進化: "書かれている自分のクリーチャーの上に重ねて出してもよい。重ねていなければ、ふつうのクリーチャーとして出る",
};
const explain = (word) => {
  const b = keywordBase(String(word).split(/[：:−]/)[0].replace(/^[＜►]+|[＞]+$/g, "").replace(/＞.*$/, "").trim());
  return b ? EXTRA[b] || (/メクレイド$/.test(b) ? EXTRA.メクレイド : "") || keywordReminder(b) || keywordReminder(`＜${b}＞`) || "" : "";
};
// 1行を [{ t 文, k 説明 }] に分ける
export function splitLine(line) {
  const m = line.match(/^(\s*[■●]?\s*)(.*)$/), pre = m[1], s = m[2], i = s.indexOf("（");
  if (i > 1 && /）$/.test(s) && !/[。、「」]/.test(s.slice(0, i)) && i <= 40 && s.length - i > 9 && !/^（[^（）]{1,8}）/.test(s.slice(i))) return [{ t: pre }, { t: s.slice(0, i).trim(), k: s.slice(i + 1, -1) }];
  if (s && !/[。、「」]/.test(s) && s.length <= 40) { const k = explain(s); return k ? [{ t: pre }, { t: s, k }] : [{ t: line }]; }
  const out = [{ t: pre }]; let p = 0;
  for (const q of s.matchAll(/「([^「」。、]{2,20})」/g)) { const k = explain(q[1]); if (!k) continue; out.push({ t: s.slice(p, q.index + 1) }, { t: q[1], k }); p = q.index + 1 + q[1].length; }
  out.push({ t: s.slice(p) });
  return out.filter((x) => x.t);
}
export default function KwText({ text, style }) {
  const [on, setOn] = useState("");
  const L = String(text || "").split("\n");
  return (
    <span data-kwtext="1" style={{ display: "block", whiteSpace: "pre-wrap", ...style }}>
      {L.map((line, i) => {
        const P = splitLine(line), hit = P[+on.split(":")[1]] && on.startsWith(`${i}:`) ? P[+on.split(":")[1]] : null;
        return (
          <span key={i} style={{ display: "block", minHeight: "1em" }}>
            {P.map((x, j) => x.k ? (
              <span key={j} data-kw={x.t} role="button" tabIndex={0} aria-expanded={on === `${i}:${j}`} onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOn(on === `${i}:${j}` ? "" : `${i}:${j}`); }} style={{ cursor: "pointer", fontWeight: 700, color: on === `${i}:${j}` ? "#ffd34d" : "#9fd0ff", textDecoration: "underline dotted", textUnderlineOffset: 3, padding: "3px 0" }}>{x.t}</span>
            ) : <React.Fragment key={j}>{x.t}</React.Fragment>)}
            {hit && <span data-kwhelp={hit.t} onClick={(e) => { e.stopPropagation(); setOn(""); }} style={{ display: "block", margin: "3px 0 5px", padding: "6px 10px", borderRadius: 8, borderLeft: "4px solid #ffd34d", background: "#22305c", color: "#fff", fontSize: "0.96em", lineHeight: 1.5, animation: "dmRevealK .15s ease-out" }}><b style={{ color: "#ffd34d" }}>{hit.t}</b>：{hit.k}</span>}
          </span>
        );
      })}
    </span>
  );
}
