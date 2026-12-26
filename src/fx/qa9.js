// 公式Q&Aとの照合（9回目）で足したしくみ（担当 qa9）
import { parseFilter } from "../effects.js";

const N9 = (s0) => String(s0 || "").normalize("NFKC").replace(/\s+/g, "");
// 相手の〜（クリーチャー・エレメント）の条件
const oF9 = (w, kind) => (kind === "クリーチャー" ? { ...parseFilter(`${w}クリーチャー`), type: "クリーチャー" } : w ? parseFilter(`${w}カード`) : {});
// タップの条件（「タップされていない」など）は tapf に分ける（oFilter と同じ）。読めない条件（loose）は null
const oT9 = (w0, kind) => {
  let w = w0 || "";
  const tapf = /アンタップしている|タップしていない|タップされていない/.test(w) ? "untapped" : /タップしている|タップされている/.test(w) ? "tapped" : null;
  w = w.replace(/(?:アンタップしている|タップしていない|タップされていない|タップしている|タップされている)/, "");
  const f = oF9(w, kind);
  return f.loose ? null : { f, tapf };
};
const DEST9 = (v) => (/墓地|破壊/.test(v) ? { to: "grave" } : /手札/.test(v) ? { to: "hand" } : /マナ/.test(v) ? { to: "mana" } : /山札の(?:一番)?下/.test(v) ? { to: "deck", bottom: true } : null);
const IFP9 = (p) => (/^(?:そうしたら|そうした場合)、$/.test(p || "") ? { ifPrev: true } : {});

// ---------- 文の読み取り（effects.js の parseSentence から） ----------
export function extra_qa9(s0) {
  const s = N9(s0).replace(/。$/, "");
  let m;
  // 「相手のマナゾーンからカードを2枚まで選び、持ち主の墓地に置く」（シェル・フォートレス・緑神龍ザールベルグ・魔導竜バジュラ・ボルザード・ドラゴンなど）・
  // 「その後、相手のマナゾーンにあるカードを2枚選び、持ち主の墓地に置く」（超神羅ロマノフカイザー・NEX）：選んだ側が相手のマナゾーンから選んで動かす（前は相手への依頼）
  if ((m = s.match(/^(その後、|そうしたら、|そうした場合、)?(?:自分は)?相手のマナゾーン(?:から|にある|の)カードを(\d+)枚(まで)?選(?:び、|んで)(?:持ち主の)?(墓地に置|手札に戻|山札の(?:一番)?下に置|タップ|アンタップ)(く|す|する|いてもよい|してもよい)$/))) { // 担当 常在2：山札の下・タップも
    const may = /もよい$/.test(m[5]);
    return [{ k: "oact", who: "me", zone: "mana", n: +m[2], upTo: !!m[3] || may, may, ...(/^アンタップ/.test(m[4]) ? { to: "untap" } : /^タップ/.test(m[4]) ? { to: "tap" } : DEST9(m[4])), f: {}, tapf: null, cond: "マナゾーンのカード", text: s, ...IFP9(m[1]) }];
  }
  // 「（そうしたら、）このクリーチャーは（、）相手のシールドを1枚ブレイクする」（テキサス・ストーム・黒神龍ギザバッカル・覇竜凰ドルザバード・界神オットーなど）：
  // 「相手のシールドを1つブレイクする」と同じ（前は相手への依頼）
  if ((m = s.match(/^(そうしたら、|そうした場合、)?(この|その)クリーチャーは、?相手のシールドを(\d+)(?:つ|枚)ブレイクする$/)))
    return [{ k: "oact", who: "me", zone: "shield", n: +m[3], upTo: false, may: false, to: "hand", brk: true, f: {}, tapf: null, cond: "", text: s, ...(m[2] === "この" ? { selfIn: true } : {}), ...IFP9(m[1]) }];
  // 「相手のクリーチャーを1体選び、表向きにシールド化する」（天聖王儀 アルカディア・グローリー）
  if ((m = s.match(/^(そうしたら、|その後、)?相手の(.*?)(クリーチャー|エレメント)を(\d+)(?:体|つ)(まで)?選び、表向きにシールド化(する|してもよい)$/)) && !/、|自分/.test(m[2]) && oT9(m[2], m[3])) {
    const may = m[6] !== "する";
    return [{ k: "oact", who: "me", zone: "battle", n: +m[4], upTo: !!m[5] || may, may, to: "shield", faceUp: true, ...oT9(m[2], m[3]), cond: `${m[2]}${m[3]}`, text: s, ...IFP9(m[1]) }];
  }
  // 「相手のクリーチャーを1体選び、持ち主の山札に加えてシャッフルする」（「無情」の極 シャングリラの「相手はそのクリーチャーを山札に加えてシャッフルする」を照合7で言いかえたもの）
  if ((m = s.match(/^(そうしたら、|その後、)?相手の(.*?)(クリーチャー|エレメント)を(\d+)(?:体|つ)選び、(?:持ち主の)?山札に加えてシャッフルする$/)) && !/、|自分/.test(m[2]) && oT9(m[2], m[3]))
    return [{ k: "oact", who: "me", zone: "battle", n: +m[4], upTo: false, may: false, to: "deck", shuf: true, ...oT9(m[2], m[3]), cond: `${m[2]}${m[3]}`, text: s, ...IFP9(m[1]) }];
  // 卍堕呪 ゾグジグス：「その後、そのクリーチャーに含まれるカード1枚につき、相手のクリーチャーを1体選び、持ち主の手札に戻す」（選んだ自分のクリーチャーに含まれるカードの数。公式Q&A 2019.7.2）
  if ((m = s.match(/^(?:その後、)?そのクリーチャーに含まれるカード1枚につき、相手の(.*?)クリーチャーを1体選び、(?:持ち主の)?(手札に戻す|破壊する|墓地に置く|マナゾーンに置く)$/)) && !/、|自分/.test(m[1]) && oT9(m[1], "クリーチャー"))
    return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, ...DEST9(m[2]), ...oT9(m[1], "クリーチャー"), cond: `${m[1]}クリーチャー`, dynN: "movedCards", text: s }];
  // 279：「こうして加えたカード1枚につき、相手は自身のクリーチャーを1体選んで破壊する」（真実の名 ゼッキョウ・サイキョウ・ギガジャドウ・復讐 チェーンソー）
  if ((m = s.match(/^(?:その後、)?(?:こうして|このようにして)(?:墓地に置いた|手札に加えた|加えた|捨てた)(カード|シールド|手札)(?:1枚|1つ|ひとつ)につき、相手は(?:自身|自分自身)の(クリーチャー|シールド)を1(?:体|つ)選(?:び|んで)、?(破壊する|墓地に置く)$/)))
    return [{ k: "oact", who: "opp", zone: m[2] === "シールド" ? "shield" : "battle", n: 1, upTo: false, may: false, to: "grave", f: m[2] === "シールド" ? {} : { type: "クリーチャー" }, tapf: null, cond: m[2], dynN: "movedN", text: s }];
  // 死神アトミック・デストロイヤー：「そのクリーチャーに含まれるカード1枚につき、相手は自身のクリーチャーを1体選んで破壊する」
  if (/^(?:その後、)?そのクリーチャーに含まれるカード1枚につき、相手は自身のクリーチャーを1体選んで破壊する$/.test(s))
    return [{ k: "oact", who: "opp", zone: "battle", n: 1, upTo: false, may: false, to: "grave", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", dynN: "movedCards", text: s }];
  // 邪眼破壊神R・R・R：「このクリーチャーに含まれるカード1枚につき、相手の手札を1枚見ないで選び、捨てさせる」
  if (/^このクリーチャーに含まれるカード1枚につき、相手の手札を1枚見ないで選び、捨てさせる$/.test(s)) return [{ k: "oact", who: "rand", zone: "hand", n: 1, to: "grave", f: {}, cond: "", dynN: "cards", text: s }];
  return null;
}


// 父なるタッチダウン・戯具 ヴォエテ：「その後、そのクリーチャーよりコストが小さいクリーチャーを1体、自分のマナゾーン（墓地）から出してもよい」・
// バロメアレディの黒像・キーナリー装備：「その選んだクリーチャー以下のコストを持つクリーチャーを1体、自分の墓地から出す」：
// 直前に選んだ相手のクリーチャーのコスト（照合4 の oCost と同じしくみ）。直前が相手のクリーチャーを選ぶ手順の時だけ（postQa9 から。母なる聖地のような自分のクリーチャーは別のしくみ）
const OCOST9 = /^(?:その後、)?(?:そのクリーチャーよりコストが小さい|その選んだクリーチャー以下のコストを持つ)クリーチャーを1体、自分の(マナゾーン|墓地)から(?:バトルゾーンに)?出(す|してもよい)。?$/;
const oCostPick9 = (t) => {
  const m = N9(t).match(OCOST9);
  if (!m) return null;
  const less = /小さい/.test(t);
  return { k: "pick", from: m[1] === "墓地" ? "grave" : "mana", n: 1, upTo: m[2] !== "す", may: m[2] !== "す", to: "battle", bottom: false, tap: false, f: { type: "クリーチャー", dyn: { key: "max", cnt: { qa4: "oCost" }, add: less ? -1 : 0 } }, cond: `選んだクリーチャー${less ? "よりコストが小さい" : "以下のコストの"}クリーチャー` };
};

// ---------- 読んだ手順の後直し（effects.js の parseBody。postQa7 のあと） ----------
// ・「相手の〜を1つ選ぶ。相手はそれを山札の上か下に置く」（覇王になる男 ググッピー・アクア・ツヴァイソードなど10枚）：
//   上か下かは持ち主が選ぶので、選んだ側は対象だけ選び、選ばれた側の画面で「上／下」を選ぶ（担当 c の topbot と同じしくみ。前は手で処理する依頼）
// ・「相手のマナゾーンからカードを1枚選んでもよい。相手はそのカードを自身の墓地に置く」（バジュラ・ザ・スター・暗黒凰ゼロ・フェニックス）：選んだ側が動かす
// ・「相手の〜を1体選ぶ。」だけの依頼のすぐ後に続く依頼（「そのクリーチャーは、次の相手のターン、可能であれば攻撃する」など）は1つの依頼にまとめる（照合7の続き）
const TOPBOT9 = /^(そうしたら、|その後、)?相手の(.*?)(クリーチャー|エレメント)を1(?:体|つ)選ぶ。相手はそれを山札の上か下に置く。?$/;
const MANA9 = /^(その後、|そうしたら、)?(?:自分は)?相手のマナゾーンからカードを(\d+)枚(まで)?選(ぶ|んでもよい)。相手は(?:それら?|そのカード)を(?:自身の|持ち主の)?(墓地に置|手札に戻)(く|す)。?$/;
export function postQa9(steps) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  const out = [];
  for (let i = 0; i < steps.length; i++) {
    const x = steps[i];
    if (x && x.k === "opp" && typeof x.text === "string") {
      let t = x.text;
      // 「相手のクリーチャーを1体選ぶ。」のすぐ後が「その選んだクリーチャー以下のコスト〜を出す」（バロメアレディの黒像）：選ぶだけ（相手には送らない。選んだ名前でコストを数える）
      const nx = steps[i + 1];
      const nxp = nx && nx.k === "opp" && typeof nx.text === "string" ? oCostPick9(nx.text) : null;
      if (/^相手のクリーチャーを1体選ぶ。?$/.test(N9(t)) && nxp) {
        out.push({ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "none", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体選ぶ" }, nxp);
        i++;
        continue;
      }
      const lp = out[out.length - 1];
      const op = lp && lp.k === "oact" && lp.who === "me" && lp.zone === "battle" ? oCostPick9(t) : null;
      if (op) {
        out.push(op);
        continue;
      }
      // 「〜を選ぶ。」だけの依頼に続く依頼をまとめる
      while (/選ぶ。?$/.test(t) && steps[i + 1] && steps[i + 1].k === "opp" && typeof steps[i + 1].text === "string" && !steps[i + 1].ifPrev) {
        t = `${t.replace(/。?$/, "。")}${steps[i + 1].text}`;
        i++;
      }
      const tt = N9(t);
      let m;
      if ((m = tt.match(TOPBOT9)) && !/、|自分/.test(m[2]) && oT9(m[2], m[3])) {
        out.push({ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "none", special: "c7", rop: "topbot", ...oT9(m[2], m[3]), cond: `${m[2]}${m[3]}`, text: tt.replace(/。$/, ""), ...IFP9(m[1]) });
        continue;
      }
      if ((m = tt.match(MANA9))) {
        const may = m[4] !== "ぶ";
        out.push({ k: "oact", who: "me", zone: "mana", n: +m[2], upTo: !!m[3] || may, may, ...DEST9(m[5]), f: {}, tapf: null, cond: "マナゾーンのカード", text: tt.replace(/。$/, ""), ...IFP9(m[1]) });
        continue;
      }
      out.push(t === x.text ? x : { ...x, text: t });
      continue;
    }
    out.push(x);
  }
  // 「そうしたら（そうした場合）、〜」で自動にした手順の直前が、手で処理する依頼（ギガンデュラ：相手の手札から選んでマナへ）なら、したかどうかわからないので依頼のままにする
  return out.map((x, j) => (x && x.k === "oact" && x.brk && out[j - 1] && out[j - 1].mvTo ? { ...x, ifPrev: true } /* Q&A 31568：戻ってきたクリーチャーがブレイクする */ : x && x.k === "oact" && x.ifPrev && out[j - 1] && out[j - 1].k === "opp" ? { k: "opp", text: `${x.text}。`, ifPrev: true } : x));
}
