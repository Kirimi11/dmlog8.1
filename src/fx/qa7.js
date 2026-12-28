// 公式Q&Aとの照合（7回目）で足したしくみ（担当 qa7）
// - 読んだ手順の後直し（postQa7）：
//   ・「これがタップされていれば」（勝利龍装 クラッシュ“覇道”）・「これがタップされていて、追加ターン中でなければ」（勝次逆夢 スコラッシュ“覇嵐”）を盤面で確かめる条件に
//   ・「攻撃しているクリーチャーよりコストが小さいクリーチャー」（爆龍羅王 ゴリナボルト）：攻撃しているクリーチャーのコスト-1以下
//   ・「コストの合計がN以下になるように、〜を好きな数出す」で読めていなかったもの（ディスタス・ゲート・ノヴァルチャ・ハレイズ・冥王の顎など）：合計の上限と種類
//   ・「相手の〜を1体選ぶ。」だけの相手への効果を、続く相手への効果とまとめる（Σ龍・覇王になる男 ググッピー・闇鎧亜グランド・アルカディアス）
//   ・「カードを1枚引き、相手の〜」（歓扉逆夢 バイギャラドスツ）：引く手順を分ける
// - 「1対選び」（闘帝合体 サンダイテイオーの誤植）は「1体選び」として読む（preQa7）
// - 自然の四君子 ガイアハザード：「相手のクリーチャーが出る時、自分のマナゾーンのカードが相手のより多ければ、相手はかわりにそのクリーチャーをマナゾーンに置く」
// - 効果の終わりに、見ている山札のカードが残っていたら山札の上に戻す（総合ルール401.5。キング・マニフェストの公式Q&A 2020.6.26）
import { parseFilter } from "../effects.js";
import { pre_zeron } from "./zeron.js"; // 担当 leftover-b

export function preQa7(text) {
  const t = String(text || "");
  return /1対選/.test(t) ? t.replace(/1対選/g, "1体選") : t;
}

const BARE_PICK = /^(?:相手|自分)?の?[^。]*?を(?:\d+)(?:体|つ|枚)(?:まで)?選(?:ぶ|んでもよい)。?$/;
const SUM_RE = /^(.*?)コストの合計が(\d+)以下になるよう(?:に)?、?(.*)$/;

export function postQa7(steps, reparse) {
  if (!Array.isArray(steps) || !steps.length) return steps;
  let out = [];
  for (let i = 0; i < steps.length; i++) {
    let x = steps[i];
    if (!x) {
      out.push(x);
      continue;
    }
    // 「これがタップされていれば」「これがタップされていて、追加ターン中でなければ」
    if (x.k === "if" && x.c && x.c.ref === "self" && typeof x.c.w === "string") {
      if (/^タップされてい$/.test(x.c.w) && !x.c.neg) x = { ...x, c: { qa7: "selfTap" } };
      else if (/^タップされていて、追加ターン中$/.test(x.c.w) && x.c.neg) x = { ...x, c: { qa7: "selfTap", noX: true } };
    }
    if (x.k === "pick" && typeof x.cond === "string") {
      // 「攻撃しているクリーチャーよりコストが小さいクリーチャー」
      if (/^攻撃しているクリーチャーよりコストが小さいクリーチャー$/.test(x.cond) && (!x.f || x.f.loose)) x = { ...x, f: { type: "クリーチャー", qa7Atk: true } };
      // 「コストの合計がN以下になるように、〜」
      const m = x.f && x.f.loose && !x.sumMax ? x.cond.match(SUM_RE) : null;
      if (m) {
        const what = (m[3] || m[1]).replace(/^(?:好きな数の|好きな枚数の)/, "").replace(/[をの、]$/, "").trim();
        const f = what ? parseFilter(what) : {};
        x = { ...x, sumMax: +m[2], f: f && !f.loose ? f : x.f, cond: `${what || "カード"}（コストの合計${m[2]}以下）` };
      }
    }
    // 「カードを1枚引き、相手の〜」：引く手順と相手への効果に分ける
    if (x.k === "opp" && typeof reparse === "function") {
      const md = String(x.text || "").match(/^カードを(\d+)枚引き、(相手の.+)$/);
      if (md) {
        const rest = reparse(md[2]);
        if (Array.isArray(rest) && rest.length) {
          out.push({ k: "draw", n: +md[1], may: false, upTo: false }, ...rest);
          continue;
        }
      }
    }
    // 「相手のクリーチャーを1体選ぶ。」だけの相手への効果は、続く相手への効果とまとめる
    const nx = steps[i + 1];
    if (x.k === "opp" && nx && nx.k === "opp" && typeof x.text === "string" && typeof nx.text === "string") {
      const t0 = x.text.replace(/^または、相手のターンのはじめに、/, "");
      if (BARE_PICK.test(t0) && /^(?:そうしたら、|その後、)?(?:この|その)ターン、|^次の(?:相手の|自分の)?ターン(?:のはじめまで)?、(?:その|選んだ)|^相手は(?:それ|そのクリーチャー|そのシールド|そのカード|そのエレメント)|^そうしたら、/.test(nx.text)) {
        // 担当 qa8：「相手の〜を1つ選ぶ。相手はそれを（自身の）〜に置く。」は、選んだ側が動かすのと同じなので、「〜を1つ選び、持ち主の〜に置く」として読めれば自動にする（TOYザマス・雪精 バケラッタ）
        const mv = typeof reparse === "function" && /^相手は(?:それら?|そのクリーチャー|そのシールド|そのカード|そのエレメント)を、?(?:自身の|自分の)?(?!.*(?:か、|か下|か上|かわりに|好きな|てもよい|ても良い))(.+)$/.exec(nx.text);
        const rp = mv ? (() => { try { return reparse(`${t0.replace(/選ぶ。?$/, "選び、")}持ち主の${mv[1]}`); } catch { return null; } })() : null;
        if (Array.isArray(rp) && rp.length && rp.every((y) => y && y.k === "oact" && y.who === "me")) {
          out.push(...rp);
          i++;
          continue;
        }
        const zr = pre_zeron(`${t0.replace(/。?$/, "。")}${nx.text}`); // 担当 leftover-b：「〜1体選んでもよい。そうしたら、そのクリーチャーの能力を無視する」（闇鎧亜グランド・アルカディアス）
        if (zr) {
          out.push(...zr);
          i++;
          continue;
        }
        out.push({ ...x, text: `${t0.replace(/。?$/, "。")}${nx.text}` });
        i++;
        continue;
      }
    }
    out.push(x);
  }
  return out;
}

// 条件の判定（SoloPlay.jsx の ifOk から）
// selfTap：このカードがタップしているか（バトルゾーンを離れていれば、離れる直前の状態：lkTap）。noX：追加ターン中でない
export function ifQa7(c, s0, src, myTurn) {
  if (!c || !s0) return false;
  if (c.qa7 === "selfTap") {
    if (src == null || !s0.cards[src]) return false;
    const tap = s0.z.battle.includes(src) ? !!s0.cards[src].tap : !!(s0.lkTap || {})[src];
    if (!tap) return false;
    if (c.noX && myTurn && s0.inXT != null && s0.inXT === s0.turn) return false;
    return true;
  }
  return false;
}

// 「攻撃しているクリーチャーよりコストが小さい」：攻撃しているクリーチャー（効果の by.id）のコスト-1 を上限にする
export function qa7AtkDyn(y, s0, fx, costOf) {
  const aid = fx && fx.by && fx.by.id;
  const ac = aid != null && s0.cards[aid];
  if (!ac || !ac.c) return null;
  const mx = (costOf(ac.c) || 0) - 1;
  const { qa7Atk, ...rest } = y.f || {};
  return { ...y, f: { ...rest, max: rest.max != null ? Math.min(rest.max, mx) : mx }, cond: `${y.cond || ""}（《${ac.n}》より小さい：コスト${mx}以下）` };
}

// 効果の終わりに、見ている山札のカードを山札の上に戻す（この順）
export function qa7LookBack(s) {
  const ids = s.z.look.slice();
  s.z.look = [];
  ids.forEach((id) => (s.cards[id] = { ...s.cards[id], up: false, tap: false }));
  const z = s.lookFrom || "deck"; // 12-28：超GRから見た残りは、超GRの上へ
  s.z[z] = [...ids, ...s.z[z]];
  s.lookFrom = null;
}
export function qa7LookLeft(steps, s0) {
  const has = (f) => Array.isArray(steps) && steps.some((y) => y && f(y));
  if (!has((y) => y.k === "look") && has((y) => y.k === "pick" && y.from === "deck" && y.to === "look")) return false; // 山札から選んで使う物は、シャッフルして戻す（Q&A 35964。呼ぶ側）
  return !!s0 && has((y) => y.k === "look" || y.k === "until" || y.k === "rest" || y.from === "look") && s0.z.look.length > 0 && !s0.s7Ids && !(s0.lookHold || []).length; // 12-28：残りを戻す手順がない読み取りでも、必ず戻す（前は、見て分ける窓に落ちることがあった）
}

// 自然の四君子 ガイアハザード（entryMetas から）
export function qa7EntryMeta(l) {
  if (/^相手のクリーチャーが出る時、自分のマナゾーンのカードが相手のより多ければ、相手はかわりにそのクリーチャーをマナゾーンに置く。?$/.test(l))
    return { owner: "opp", turn: null, to: "mana", may: false, once: false, manaMore: true, text: l };
  return null;
}
// 出る時の判定：書いた人のマナの枚数が、出るクリーチャーの持ち主より多いか
export function qa7ManaMore(m, casterMana, ownerMana) {
  return !m || !m.manaMore || casterMana > ownerMana;
}

// ---------- 文の読み取り（担当 qa7） ----------
// 煌龍 サッヴァーク・「新時代の福音」：「自分のクリーチャーが離れる時、かわりにいずれかのシールドゾーンにある表向きのカードを1枚選び、持ち主の墓地に置いてもよい」の支払い
//   （s4 の「離れるかわりに〜して残る」で使う。選べるのは自分のシールドゾーンの表向きのカードだけ：相手の表向きのシールドはまだ選べない（仮））
// ボルシャック・カクメイジン：「自分のシールドゾーンにある表向きのカードを1枚、裏向きにする」
export function extra_qa7(s0) {
  const s = String(s0 || "").normalize("NFKC").replace(/\s+/g, "");
  let m;
  if ((m = s.match(/^いずれかのシールドゾーンにある表向きのカードを(\d+)枚選び、持ち主の墓地に置く。?$/)))
    return [{ k: "pick", from: "shield", n: +m[1], upTo: false, may: false, to: "grave", f: {}, upOnly: true, cond: "表向きのシールド（自分のシールドゾーン）" }];
  if ((m = s.match(/^自分のシールドゾーンにある表向きのカードを(\d+)枚(?:、)?裏向きにする。?$/)))
    return [{ k: "pick", from: "shield", n: +m[1], upTo: false, may: false, to: "flip", f: {}, upOnly: true, cond: "表向きのシールド" }];
  return null;
}

// 束になったシールドの一番上の表向きのカードだけを動かす：下にあった一番上のカードを、同じ場所のシールドにする（place の前に呼ぶ。id はシールドゾーンに残す）
export function qa7UpTop(s, id) {
  const c = s.cards[id];
  if (!c || !c.up || !(c.under || []).length) return;
  const at = s.z.shield.indexOf(id);
  if (at < 0) return;
  const [nx, ...rest] = c.under;
  s.cards[nx] = { ...s.cards[nx], under: rest, ...(c.sh0 != null ? { sh0: c.sh0 } : {}) };
  s.cards[id] = { ...c, under: [] };
  s.z.shield.splice(at, 0, nx);
}
