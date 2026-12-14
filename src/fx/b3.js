// 追加の読み取り（担当 b・2回目）：誘発のきっかけの書き方をそろえる・他のクリーチャーが破壊された時などの watcher
// effects.js の cleanText の最後に normB3 を通す。watcher は SoloPlay.jsx から使う
import { parseBody, cleanText, parseFilter } from "../effects.js";

const linesOf = (card) =>
  card && card.e
    ? cleanText(card.e)
        .split("\n")
        .map((l) => l.replace(/^\s*[■●]\s*/, "").trim())
        .filter(Boolean)
    : [];
const okSteps = (st) => st && st.length && !st.some((y) => y.k === "manual");

// ---------- 言い回しの違いをそろえる（cleanText の最後） ----------
export function normB3(t) {
  return (
    String(t || "")
      // 「各ターン、このクリーチャーがはじめてバトルに勝った時、」→ そのターンに1度だけ（c の【ONCE】の印）
      .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|初めて|最初に)バトルに勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、【ONCE:bwin】")
      // 行頭の「バトルに勝った時、」（このクリーチャーが、の省略）
      .replace(/(^|\n)(\s*)バトルに勝った時、/g, "$1$2このクリーチャーがバトルに勝った時、")
      // 「このクリーチャーがバトルに勝った時、アンタップする」（目的語の省略）
      .replace(/(このクリーチャーがバトルに勝った時、(?:【ONCE:bwin】)?)アンタップする。/g, "$1このクリーチャーをアンタップする。")
      // 「〜パワーは+N000される」→「パワーを+N000する」の形（パワーの数を読めるように）は parseGrant 側で読む
      .replace(/(^|\n)(\s*)各ターン、このクリーチャーが(?:はじめて|初めて|最初に)攻撃する時、/g, "$1$2各ターン、このクリーチャーがはじめて攻撃する時、")
  );
}

// ---------- 他のクリーチャーが破壊された時 ----------
// 「（他の）クリーチャーが破壊された時、〜」「各ターン、はじめてクリーチャーが破壊された時、〜」「各ターン、はじめて相手のクリーチャーが破壊された時、〜」
// どちらのプレイヤーのクリーチャーでも誘発する（相手の、は相手のものだけ）
// → [{ once（そのターンはじめての1回だけ）, other（このクリーチャー以外）, opp（相手のクリーチャーだけ）, text, steps }]
export function destroyWatchersB3(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^(?:レインボーナス\s*[:：]\s*)?(各ターン、?(?:はじめて|初めて))?(相手の)?(他の)?クリーチャーが破壊された時、(.+)$/);
    if (!m) continue;
    const [, once, opp, other, body] = m;
    // 「相手のクリーチャーが破壊された時」（各ターン、のないもの）は fx/e.js の oppLossWatchers が読む
    if (opp && !once) continue;
    if (/それ|同じ|他に|リンク/.test(body) || (/その(?:クリーチャー|カード)/.test(body) && !/選ぶ。そのターン、そのクリーチャー/.test(body))) continue;
    const steps = parseBody(body.replace(/^自分は/, ""));
    if (!okSteps(steps)) continue;
    out.push({ once: !!once, other: !!other, opp: !!opp, text: l, steps });
  }
  return out;
}

// ---------- 各ターン、自分のN体目のクリーチャーが出た時 ----------
// 「各ターン、自分の2体目のクリーチャーが出た時、〜」（ヨビニオン・マルルなど）
// → [{ nth（このターンに出た自分のクリーチャーの何体目か）, text, steps }]。「それより（そのクリーチャーより）コストが小さい〜」は出たクリーチャーと比べる（ltThat）
export function enterNthB3(card) {
  const out = [];
  for (const l of linesOf(card)) {
    const m = l.match(/^各ターン、自分の(\d+)体目のクリーチャーが(?:バトルゾーンに)?出た時、(.+)$/);
    if (!m) continue;
    const steps = parseBody(m[2]);
    if (!okSteps(steps)) continue;
    steps.forEach((y) => {
      const lm = y.k === "pick" && typeof y.cond === "string" && y.cond.match(/^(?:それ|そのクリーチャー)よりコストが小さい(.+)$/);
      if (lm) y.f = { ...parseFilter(lm[1]), ltThat: true };
    });
    if (steps.some((y) => y.k === "pick" && y.f && y.f.loose)) continue;
    out.push({ nth: +m[1], text: l, steps });
  }
  return out;
}

// ---------- 各ターン、はじめてカードが自分の墓地から離れた時 ----------
// → [{ text, steps }]（続く「▶」の行は「次のうちいずれか1つを選ぶ」の選択肢）。SoloPlay はそのターンはじめて自分の墓地からカードが離れた時だけ使う
export function graveLeaveB3(card) {
  const out = [];
  const ls = linesOf(card);
  for (let i = 0; i < ls.length; i++) {
    const m = ls[i].match(/^各ターン、?(?:はじめて|初めて)カードが自分の墓地から離れた時、(.+)$/);
    if (!m || /そうしなければ|それ|そのカード/.test(m[1])) continue;
    const opts = [];
    for (let j = i + 1; j < ls.length && /^[▶►]/.test(ls[j]); j++) opts.push(ls[j].replace(/^[▶►]\s*/, ""));
    let steps;
    const mm = m[1].match(/^次のうちいずれか(\d+)つを選ぶ。?$/);
    if (mm && opts.length) {
      const options = opts.map((o) => ({ text: o, steps: parseBody(o) }));
      if (options.some((o) => !okSteps(o.steps))) continue;
      steps = [{ k: "modes", n: +mm[1], text: m[1], options }];
    } else steps = parseBody(m[1]);
    if (!okSteps(steps)) continue;
    out.push({ text: ls[i], steps });
  }
  return out;
}
