// 12-30 見回り：「〜してもよい。そうしたら、…」を断った時に、「そうしたら」の後ろが動かないこと（全カードは tools/qa/decline.mjs）
const V = ["アクア・ハルカス", "解体人形ジェニー", "予言者テロン"], K = "破線の悪魔龍 キルビリー", Z = "勇者ベッカムZ";
const f = (q, t, n, a, end, own = V) => ({ q, t, A: { battle: [n, ...own], hand: V, grave: [...V, ...V, ...V], mana: V }, B: { battle: V, grave: V }, a, go: ["atk " + n, "wait 1"], end });
const tapN = (l) => l.filter((x) => x.includes("↷")).length;
export default [
  f(1, "キルビリー：墓地を山札に加えない → シャッフルも -8000 もしない", K, ["/^しない/"], (a, b, x) => a.g.length === 9 && b.b.length === 3 && !/シャッフル/.test(x.all)),
  f(2, "キルビリー：加えたら、シャッフルして -8000", K, ["/^する/"], (a, b, x) => !a.g.length && !b.b.length && /シャッフル/.test(x.all)),
  f(3, "ベッカムZ：「すベッカム」と言わない → タップしない", Z, ["/^しない/"], (a, b) => tapN(a.b) === 1 && !tapN(b.b)),
  f(4, "ベッカムZ：言ったら、クリーチャーをすべてタップする", Z, ["/^する/"], (a, b) => tapN(a.b) === 4 && tapN(b.b) === 3),
  f(5, "ベッカムZ：自分のほかのクリーチャーがいなくても、相手のクリーチャーはタップする", Z, ["/^する/"], (a, b) => tapN(b.b) === 3, []),
];
