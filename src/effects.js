import { extra_a, prejoin_a } from "./fx/a.js";
import { sNeoEvo, evoFix } from "./fx/evozone.js";
import { civsForFilter, battleFace, faceCosts } from "./fx/twin.js"; // 担当 twin
import { extra_b, extra_b2 } from "./fx/b.js";
import { extra_c, normC, C_TRIG, cWrap } from "./fx/c.js";
import { extra_d, pre_d } from "./fx/d.js";
import { extra_e, pre_e, prejoin_e } from "./fx/e.js";
import { pre_murdan } from "./fx/murdan.js"; // 担当 murdan
import { pre_handes2, normH2Mad } from "./fx/handes2.js"; // 担当 handes2
import { jagaistBody, jagaistWhat, jagaistExact, jagaistMekRest, jagaistBoja } from "./fx/jagaist.js"; // 担当 jagaist
import { abyssRushMark } from "./fx/bswap.js"; // 担当 abyssbattle
import { fixAM } from "./fx/askmemo.js"; // 担当 askmemo：条件を聞く・覚えておくだけの置きかえ
import { pre_viva } from "./fx/viva.js";
import { pre_zeron } from "./fx/zeron.js"; // 担当 leftover-b
import { normOni, pre_onikiri } from "./fx/onikiri.js"; // 担当 onikiri：勝利宣言 鬼丸「V」・「必勝」の頂 カイザー「刃鬼」 // 担当 viva：ガチンコ・ジャッジで勝った数だけ相手を選ぶ
import { normB3, extra_b3 } from "./fx/b3.js";
import { normB4, extra_b4 } from "./fx/b4.js";
import { normB5, extra_b5 } from "./fx/b5.js";
import { normB6, extra_b6 } from "./fx/b6.js";
import { joinA2, preA2, atkLineA2, normA2, condA2 } from "./fx/a2.js";
import { normA4, condA4, preA4, trigA4 } from "./fx/a4.js";
import { normA5, preA5 } from "./fx/a5.js";
import { normD6, extra_d6 } from "./fx/d6.js";
import { normD7, extra_d7 } from "./fx/d7.js";
import { normD8, extra_d8 } from "./fx/d8.js";
import { oppActH3 } from "./fx/h3.js"; // 担当 hunt3
import { normA9, extra_a9 } from "./fx/a9.js"; // 担当 a（9回目）
import { normA10, extra_a10 } from "./fx/a10.js"; // 担当 a（10回目）
import { normA11, extra_a11 } from "./fx/a11.js"; // 担当 a（11回目）
import { normA12, extra_a12 } from "./fx/a12.js"; // 担当 a（12回目）
import { normA13, extra_a13, trigA13 } from "./fx/a13.js"; // 担当 a（13回目）
import { normA14, evoA14, altA14, zoneUseA14 } from "./fx/a14.js"; // 担当 a14
import { normS4 } from "./fx/s4.js"; // 担当 s4：置換効果
import { normS1, evoAnyS1, evoRelaxS1 } from "./fx/s1.js"; // 担当 s1：書き方をそろえる
import { normS5 } from "./fx/s5.js"; // 担当 s5：きっかけの書き方をそろえる
import { modesA15 } from "./fx/a15.js"; // 担当 a15：見張りの「次のうちいずれか」に ▶ の選択肢をつなぐ
import { normOppAll1, normSelAll1, joinAll1, sumPowAll1 } from "./fx/oall1.js"; // 担当 全カード自動化1
import { joinAll2, oppCont2, oppAll2 } from "./fx/oall2.js"; // 担当 相手に頼む2（2026-12-21）
import { normA16, perModesA16 } from "./fx/a16.js"; // 担当 a16：返霊・タップして出してもよい・「〜1体につき、次のうち〜」
import { normA18 } from "./fx/a18.js"; // 担当 a18：読める書き方にそろえる（邪心臓・ソール・デナン・ボントボ・マネーキング・邪爪の魔法陣）

import { normB7, preB7, extra_b7 } from "./fx/b7.js";
import { s3Buffs, selfCostS3, s3KwLine, S3_KW, s3BreakOpts } from "./fx/s3.js"; // 担当 s3：常在のコスト・パワー・ブレイク数（src/fx/s3.js）
import { oppTapInS2, restrictionS2 } from "./fx/s2.js"; // 担当 s2
import { s6Buffs, s6Per } from "./fx/s6.js";
import { extra_qa5 } from "./fx/qa5.js"; // 担当 qa5
import { extra_qa6 } from "./fx/qa6.js"; // 担当 qa6
import { preQa7, postQa7, qa7EntryMeta, extra_qa7 } from "./fx/qa7.js"; // 担当 qa7
import { postQa8, extra_qa8 } from "./fx/qa8.js"; // 担当 qa8
import { postQa9, extra_qa9 } from "./fx/qa9.js"; // 担当 qa9
import { condOppH0 } from "./fx/opphand0.js"; // 担当 opphand0
import { extra_qa4, normQa4, condQa4 } from "./fx/qa4.js"; // 担当 qa4（公式Q&Aとの照合4） // 担当 s6：常在のパワー・能力・種族（src/fx/s6.js）
// 一人回しの効果自動処理：カードの効果文（cards-text.json）から、よくある書き方の効果だけを手順にする
// 対応：カードを引く・山札の上からマナ/墓地/シールド/手札へ・山札の上から見て振り分け・山札から探す・
//       墓地/マナ/手札から手札/バトル/マナ/墓地へ・手札を捨てる・自分のクリーチャーを破壊/手札に戻す・GR召喚・シャッフル
// 相手を対象にする文は省略、読み取れない文は「手動で処理」として文をそのまま出す。
//
// 手順（step）の形
//   { k: "draw", n, may }                         カードを n 枚引く
//   { k: "top", n, to, tap, may }                 山札の上から n 枚を to へ
//   { k: "look", n }                              山札の上から n 枚を見る（見ているカードへ）
//   { k: "pick", from, n, upTo, to, tap, may, f, cond }  from から条件 f に合うカードを n 枚選んで to へ
//   { k: "rest", to, bottom, shuffle }           見ているカードの残りを to へ
//   { k: "shuffle" }                              山札をシャッフル
//   { k: "gr", n }                                GR召喚を n 回
//   { k: "opp", text }                            相手への効果（一人回しでは省略）
//   { k: "modes", n, options:[{text,steps}] }     「次のうちいずれか1つを選ぶ」
//   { k: "self", to, bottom, may }               このクリーチャー自身を to へ
//   { k: "note", text }                           補足（処理なし）
//   { k: "manual", text }                         読み取れない文（手で処理する）

const CIVS = ["光", "水", "闇", "火", "自然"];
const ZONE = { 墓地: "grave", マナゾーン: "mana", 手札: "hand", 山札: "deck", バトルゾーン: "battle", シールドゾーン: "shield" };

// 日本語の部分だけ、全角を半角に、注釈（かっこ書き）を消す
// キーワード能力の（　）の中の説明文を、効果の文に直す（スマッシュ・バースト／ラスト・バースト／マジボンバーなど）
const KW_EXPAND = [
  [/(?:^|\n)\s*(?:スマッシュ・バースト)\s*[（(]([^()（）]*)[）)]/g, (m, r) => "\n" + r.replace(/このカードの呪文側を、?バトルゾーンに置いたまま/, "このカードの呪文側を、バトルゾーンに置いたまま") + "。"],
  [/(?:^|\n)\s*(?:メガ・)?ラスト・バースト\s*[（(]([^()（）]*)[）)]/g, (m, r) => "\n" + r.replace(/このクリーチャーが離れて、手札、マナゾーン、または墓地に置かれた時/, "このクリーチャーがバトルゾーンを離れた時") + "。"],
  [/(?:^|\n)\s*[＜<]マジボンバー[＞>]\s*\d+\s*[（(]([^()（）]*)[）)]/g, (m, r) => "\n" + r + "。"],
];
// 新しい書き方の O・ドライブ（吹貴ゼツ「OD [光(1)]〜」）を前の書き方（「O・ドライブ 光×1」「OD光−〜」）にそろえる。OD 能力は追加で払ったときだけ（公式Q&A 2026.9.18 吹貴ゼツ）
function odNew(t) {
  if (!/(^|\n)\s*OD\s*\[/.test(t)) return t;
  const parts = [];
  t = t.replace(/(^|\n)\s*OD\s*\[(光|水|闇|火|自然)\((\d+)\)\]\s*/g, (m0, a, c, n) => (parts.push(`${c}×${n}`), `${a}OD${c}−`));
  return t.replace(/(^|\n)(\s*)O・ドライブ\s*(?=[（(])/, `$1$2O・ドライブ ${parts.join("・")}`);
}
export function expandKw(e, kind) {
  let t = odNew(String(e || "").normalize("NFKC"));
  // 「<鬼エンド>このクリーチャーの攻撃の終わりに、〜」（クリーチャーの能力）→ 攻撃の終わりに
  t = t.replace(/(^|\n)\s*<鬼エンド>\s*(?=このクリーチャーの攻撃の終わりに)/g, "$1");
  t = t.replace(/シールドが1つもないプレイヤーがいれば、/g, "シールドが1つもないプレイヤーがいるなら、");
  // 特殊勝利の書き方をそろえる：ジャンケン（デシブコ・グーチーパ）・ジョニー（攻撃の後、相手のシールドもクリーチャーもなければ勝つ）
  t = t
    .replace(/相手と(\d+)回ジャンケンする。そのすべてに勝てば、/g, "相手と$1回ジャンケンしてすべてに勝ったなら、")
    .replace(/(^|\n)(\s*)((?:バトルゾーンまたはマナゾーンに)?自分のジョーカーズが(?:合計)?\d+枚以上)あれば、このクリーチャーはブロックされず、(?:この(?:クリーチャーの)?)?攻撃の後、相手のシールド(?:も|と)クリーチャー(?:も|が)?なければ、自分はゲームに勝つ。/g, "$1$2$3あれば、このクリーチャーはブロックされない。\n$2このクリーチャーの攻撃の終わりに、$3あり、相手のシールドもクリーチャーもないなら、自分はゲームに勝つ。");
  // 「出た時」の書き方のゆれをそろえる（直接「このクリーチャーが出た時、」と書いていなくても、出た時に誘発する）
  if (kind !== "spell" && /出た時/.test(t))
    t = t
      // 「このクリーチャーが召喚されてバトルゾーンに出た時」「（行頭）召喚によってバトルゾーンに出た時」→ 召喚によって出た時
      .replace(/このクリーチャーが召喚されて(?:バトルゾーンに)?出た時/g, "このクリーチャーが召喚によって出た時")
      .replace(/(^|\n)(\s*(?:[^:：、。\n]{1,14}[:：]\s*)?)召喚によって(?:バトルゾーンに)?出た時、/g, "$1$2このクリーチャーが召喚によって出た時、")
      // 「このクリーチャーが自分の手札からバトルゾーンに出た時」→ 出た時（【手札から】：手札から出た時だけ使う。担当 d（6回目））
      .replace(/このクリーチャーが自分の手札から(?:バトルゾーンに)?出た時、/g, "このクリーチャーが出た時、【手札から】")
      // 「（行頭）相手のターン中にバトルゾーンに出た時」→ 相手のターンにこのクリーチャーが出た時
      .replace(/(^|\n)(\s*)相手のターン中に(?:バトルゾーンに)?出た時、/g, "$1$2相手のターンにこのクリーチャーが出た時、")
      // 「表向きでシールドゾーンに置かれた時、またはバトルゾーンに出た時」→ 出た時（シールドに置かれた時は手で）
      // 「このクリーチャーが攻撃する時またはこのクリーチャーの「EXライフ」シールドが離れた時、X」→ 2行に分ける（バウ・M・ロマイオン）
      .replace(/(^|\n)(\s*)このクリーチャーが攻撃する時、?または、?このクリーチャーの「EXライフ」シールドが離れた時、([^\n]+)/g, "$1$2このクリーチャーが攻撃する時、$3\n$2このクリーチャーの「EXライフ」シールドが離れた時、$3")
      .replace(/この(クリーチャー|タマシード)が表向きで(?:自分の)?シールドゾーンに置かれた時、?(?:あるいは|または)、?(?:バトルゾーンに)?出た時/g, "この$1が出た時、または表向きでシールドゾーンに置かれた時")
      // ドラグハート・Artifact などの「このXが出た時」
      .replace(/この(?:ドラグハート|ドラグハート・ウエポン|ドラグハート・フォートレス|Artifact|鼓動)が(?:バトルゾーンに)?出た時/g, "このカードが出た時")
      // 「バトルゾーン出た時」（「に」が抜けている）・「このクリーチャーが、自分の手札以外のどこからでも出た時」（暫定：どこから出ても誘発）
      .replace(/このクリーチャーがバトルゾーン出た時/g, "このクリーチャーが出た時")
      .replace(/このクリーチャーが、?自分の手札以外のどこからでも(?:バトルゾーンに)?出た時/g, "このクリーチャーが出た時")
      // 「「D・D・D」によって出た時」「「キリフダッシュ」能力によって出た時」「召喚されずに／召喚以外の方法で出た時」→ 出た時（【経由:〜】【召喚以外】の印をつけて、その出かたのときだけ使う）
      .replace(/この(クリーチャー|カード)が「(D・D・D|キリフダッシュ)」(?:能力)?によって(?:バトルゾーンに)?出た時、/g, "この$1が出た時、【経由:$2】")
      .replace(/この(クリーチャー|カード)が(?:召喚されずに|召喚以外の方法で)(?:バトルゾーンに)?出た時、/g, "この$1が出た時、【召喚以外】")
      // 「出た時」のあとの「、」が抜けている書き方
      .replace(/(この(?:クリーチャー|タマシード|カード)が(?:バトルゾーンに)?出た時)(?=[^、。またはにのでとか」』])/g, "$1、");
  // 呪文：O・ドライブ／サイレントスキル／バラバラエティなどの、条件つきの能力は「〜していれば」に直す（条件は盤面から確かめられないので「はい／いいえ」で答える）
  if (kind === "spell" && /OD[^\n−\-]*[−\-]|SS[−\-]|バラバラエティ\d|BR\s*[−\-]|AC[−\-]|TR[−\-]/.test(t)) {
    t = t
      .split("\n")
      .map((l) => {
        const ln = l.trim();
        let m;
        if (/^(?:O・ドライブ|サイレントスキル$|ターボラッシュ$|アクセル$|ウェーブストライカー$)/.test(ln)) return "";
        if ((m = ln.match(/^SS\s*[−\-]\s*(.*)$/))) return "サイレントスキルを使ったなら、" + m[1];
        if ((m = ln.match(/^バラバラエティ(\d+)\s*[:：]\s*(.*)$/))) return `コストが異なる自分のエレメントが${m[1]}体以上あれば、` + m[2];
        return l;
      })
      .join("\n");
  }
  // O・ドライブ：OD能力は、O・ドライブで追加のマナを払ったときだけ（【OD:文明】の印をつけて、使うときに選ぶ）
  if (/(?:^|\n)\s*OD[^\n−\-]{0,3}[−\-]/.test(t))
    t = t.replace(/(^|\n)\s*OD([^\n−\-\s]{0,3})\s*[−\-]\s*([^\n]*)/g, (m0, a, civ, b) => {
      const mk = `【OD:${civ}】`;
      const tm = b.match(/^(.{0,40}?時、)/);
      return a + (tm ? tm[1] + mk + b.slice(tm[1].length) : mk + b);
    });
  // シールド・フォース：SF能力は、出す時に選んだシールドがシールドゾーンにある間だけ
  if (/シールド・フォース/.test(t)) t = t.replace(/(^|\n)\s*SF\s*[−\-]\s*(.{0,40}?時、)([^\n]*)/g, (m0, a, tr, b) => a + tr + "シールド・フォースで選んだシールドがあるなら、" + b);
  // 常に働く SF・AC・TR 能力と、G・リンクの「リンクしている時」：条件つきの文に直す（staticBuffs で読む）
  t = t.replace(/(^|\n)\s*SF\s*[−\-]\s*(?!.{0,40}?時、)([^\n]*)/g, (m0, a, b) => a + "シールド・フォースで選んだシールドがあれば、" + b);
  if (/アクセル/.test(t)) t = t.replace(/(^|\n)\s*AC\s*[−\-]\s*(?!.{0,40}?時、)([^\n]*)/g, (m0, a, b) => a + "クロスギアがクロスされているなら、" + b);
  if (/ターボラッシュ/.test(t)) t = t.replace(/(^|\n)\s*TR\s*[−\-]\s*(?!.{0,40}?時、)([^\n]*)/g, (m0, a, b) => a + "このターン中に自分の他のクリーチャーがシールドをブレイクしているなら、" + b);
  t = t.replace(/(^|\n)\s*このクリーチャーは、?リンクしている時/g, (m0, a) => a + "このクリーチャーがリンクしているなら、このクリーチャーは");
  // 侍流ジェネレート：出た時、手札のクロスギアを1枚、コストを支払わずにジェネレートしてもよい
  if (/侍流ジェネレート/.test(t)) t = t.replace(/(^|\n)\s*侍流ジェネレート[^\n]*/, (m0, a) => a + "このクリーチャーが出た時、クロスギアを1枚、自分の手札からコストを支払わずにジェネレートしてもよい。");
  // アクセル：クロスギアがクロスされているときだけ（盤面から確かめられないので答えてもらう）
  if (/アクセル/.test(t)) {
    t = t.replace(/(^|\n)\s*アクセル\s*[:：]\s*攻撃する時、([^\n]*)/, (m0, a, b) => a + "このクリーチャーが攻撃する時、クロスギアがクロスされているなら、" + b);
    t = t.replace(/(^|\n)\s*AC\s*[−\-]\s*このクリーチャーが攻撃する時、([^\n]*)/, (m0, a, b) => a + "このクリーチャーが攻撃する時、クロスギアがクロスされているなら、" + b);
  }
  // ターボラッシュ：このターン中に自分の他のクリーチャーがシールドをブレイクしていれば、TR能力が使える（攻撃する時の TR 能力）
  if (/ターボラッシュ/.test(t)) t = t.replace(/(^|\n)\s*TR\s*[−\-]\s*このクリーチャーが攻撃する時、([^\n]*)/g, (m0, a, b) => a + "このクリーチャーが攻撃する時、このターン中に自分の他のクリーチャーがシールドをブレイクしているなら、" + b);
  // バズレンダ：BR能力は、出た時（呪文は唱えた時）に使う
  if (/バズレンダ/.test(t) && /(?:^|\n)\s*BR\s*[−\-]/.test(t))
    t = t.replace(/(^|\n)\s*BR\s*[−\-]\s*([^\n]*)/g, (m0, a, b) => a + (kind === "spell" ? b : "このクリーチャーが出た時、【BR】" + b));
  t = expandRare(t, kind);
  if (!/スマッシュ・バースト|ラスト・バースト|マジボンバー|マーシャル・タッチ/.test(t)) return t;
  KW_EXPAND.forEach(([re, f]) => (t = t.replace(re, f)));
  // マーシャル・タッチ：出た時、自分の他のクリーチャーを1体手札に戻してもよい。そうしたら MT 能力を使う
  if (/マーシャル・タッチ/.test(t)) {
    const body = (t.match(/(?:^|\n)\s*MT\s*[−\-―]\s*([^\n]*)/) || [])[1];
    if (body) {
      const b = body.replace(/（[^（）]*）|\([^()]*\)/g, "").trim();
      t = t
        .replace(/(?:^|\n)\s*マーシャル・タッチ[^\n]*/, "\nこのクリーチャーが出た時、自分の他のクリーチャーを1体、バトルゾーンから手札に戻してもよい。そうしたら、" + b)
        .replace(/(?:^|\n)\s*MT\s*[−\-―][^\n]*/, "");
    }
  }
  return t;
}
// 数の少ないキーワード能力（dmwiki・公式の説明文どおり）を、効果の文に直す
// 【REP:種類:値】は「〜1つ（1枚）につき、次の能力を1回使う」の印（parseFace で rep の手順にする）
const LBL = "\\s*[:：—―−\\-]\\s*";
function expandRare(t, kind) {
  let m;
  // ロスト・プリズム：出た時、山札の上から1枚目を表向きにしてもよい。それが多色カードなら手札に加える
  if (/ロスト・プリズム/.test(t)) t = t.replace(/(^|\n)\s*ロスト・プリズム[^\n]*/, (m0, a) => a + "このクリーチャーが出た時、【LP】");
  // ヨビニオン：召喚によって出た時、山札の上から、これよりコストが小さいクリーチャーが出るまで表向きにしてもよい。そのクリーチャーを出す。残りはシャッフルして山札の下へ
  if (/(?:^|\n)\s*ヨビニオン/.test(t)) t = t.replace(/(^|\n)\s*ヨビニオン(?=\s*(?:[（(]|\n|$))[^\n]*/, (m0, a) => a + (kind === "spell" ? "【ヨビニオン】" : "このクリーチャーが召喚によって出た時、【ヨビニオン】"));
  // 連鎖・転生連鎖：山札の上から1枚目を見て、これよりコストが小さいクリーチャーなら出してもよい
  if (/(?:^|\n)\s*(?:転生)?連鎖/.test(t))
    t = t.replace(/(^|\n)\s*(転生)?連鎖(?=\s*(?:[（(]|\n|$))[^\n]*/, (m0, a, re) => a + `このクリーチャーが出た時${re ? "、またはこのクリーチャーが破壊された時" : ""}、【CHAIN】`);
  // 光臨（墓地光臨・マナ光臨）：ラベルを外して「自分のターンの終わりに、このクリーチャーがタップしていれば、〜」
  t = t.replace(new RegExp(`(^|\\n)\\s*(?:墓地|マナ)?光臨${LBL}`, "g"), "$1").replace(/(ターンの終わりに、)このクリーチャーがタップ(?:し|され)ていれば、(自分の山札を見る。)?/g, (m0, a, b) => a + (b || "") + "このクリーチャーがタップしているなら、");
  // 龍マナ武装・水晶武装・超天フィーバー：ラベルを外す（条件は parseIf で盤面から確かめる）
  t = t.replace(new RegExp(`(^|\\n)\\s*(?:龍マナ武装\\d+|水晶武装\\d+|(?:超)+天フィーバー)${LBL}(?=.{0,40}?時、|自分の|各ターン|バトルゾーン)`, "g"), "$1");
  // ホーリー・フィールド：自分のシールドの数が相手以上なら、HF能力を持つ
  if (/(?:^|\n)\s*ホーリー・フィールド\s*(?:\n|$)/.test(t)) {
    const HF = "自分のシールドの数が相手のシールドの数以上なら、";
    t = t.replace(/(^|\n)\s*HF\s*[−\-―]\s*覚醒\s*[−\-―]\s*/g, "$1HF−");
    t = t.replace(/(^|\n)\s*HF\s*[−\-―]\s*(.{0,40}?(?:時|に)、)([^\n]*)/g, (m0, a, tr, b) => a + tr + HF + b);
    t = t.replace(/(^|\n)\s*HF\s*[−\-―]\s*([^\n]*)/g, (m0, a, b) => a + HF + b);
  }
  // ブレイク・ボーナス：攻撃の終わりに、その攻撃中にブレイクしたシールド1つにつき BB 能力を1回
  if (/ブレイク・ボーナス/.test(t) && (m = t.match(/(?:^|\n)\s*BB\s*[−\-―]\s*([^\n]*)/))) {
    t = t.replace(/(^|\n)\s*BB\s*[−\-―][^\n]*/, "").replace(/(^|\n)\s*ブレイク・ボーナス[^\n]*/, (m0, a) => a + "このクリーチャーの攻撃の終わりに、【REP:atkbrk:1】" + m[1]);
  }
  // スリリング・スリー：出た時、山札の上から3枚を表向きにし、指定のカード1枚につき T3 能力を1回。その後、3枚を山札の下へ
  if ((m = t.match(/(?:^|\n)\s*スリリング・スリー\s*[:：]\s*([^\n（(]*)/)) && /(?:^|\n)\s*T3\s*[−\-―]/.test(t)) {
    const what = m[1].trim().replace(/と/g, "または");
    const body = t.match(/(?:^|\n)\s*T3\s*[−\-―]\s*([^\n]*)/)[1];
    t = t.replace(/(^|\n)\s*T3\s*[−\-―][^\n]*/, "").replace(/(^|\n)\s*スリリング・スリー[^\n]*/, (m0, a) => a + `このクリーチャーが出た時、【REP:thrill:${what}】` + body);
  }
  // 殲滅返霊N：攻撃する時、墓地のカードを山札の下へ。N枚につき HR 能力を1回
  if ((m = t.match(/(?:^|\n)\s*殲滅返霊\s*(\d+)/)) && /(?:^|\n)\s*HR\s*[−\-―]/.test(t)) {
    const body = t.match(/(?:^|\n)\s*HR\s*[−\-―]\s*([^\n]*)/)[1];
    t = t.replace(/(^|\n)\s*HR\s*[−\-―][^\n]*/, "").replace(/(^|\n)\s*殲滅返霊[^\n]*/, (m0, a) => a + `このクリーチャーが攻撃する時、【HENREI:${m[1]}】` + body);
  }
  // フォートE：指定のカードをマナでタップして召喚していたら、出た時に FE 能力（強制）
  if ((m = t.match(/(?:^|\n)\s*フォートE\s*[:：]\s*([^\n（(]*)/)) && /(?:^|\n)\s*FE\s*[−\-―]/.test(t)) {
    const what = m[1].trim();
    t = t.replace(/(^|\n)\s*FE\s*[−\-―]\s*(?:このクリーチャーが(?:バトルゾーンに)?出た時、)?([^\n]*)/g, (m0, a, b) => a + `このクリーチャーが出た時、${what}を自分のマナゾーンでタップしてこのクリーチャーを召喚していたなら、` + b);
    t = t.replace(/(^|\n)\s*フォートE[^\n]*/, "");
  }
  // 終極宣言：ラベルを外す（ターンのはじめの能力。ゲーム中に一度だけ：手で確認）。アビス・クリーチャーを墓地・マナから出す文は手順にする
  if (/(?:^|\n)\s*終極宣言/.test(t)) {
    t = t.replace(new RegExp(`(^|\\n)\\s*終極宣言${LBL}`, "g"), "$1");
    t = t.replace(/アビス・クリーチャーを好きな数、自分の墓地またはマナゾーンからコストを支払わずに召喚してもよい。ただし、それらが出た時にトリガーする能力は、トリガーしない。(?:このターン、それらのクリーチャーは相手プレイヤーを攻撃できる。)?/, "【SHUU:99:1】");
    t = t.replace(/アビス・クリーチャーを(\d+)体まで、自分のマナゾーンまたは墓地から出してもよい。/, "【SHUU:$1:0】");
  }
  // 覚醒・龍解：きっかけの前のラベルを外す（「〜ていたら」「場合」は「なら」に直す）
  t = t.replace(/(^|\n)\s*(?:HF\s*[−\-―]\s*)?(?:3D)?(?:龍解|覚醒)\s*[:：—―−\-]\s*([^\n]*)/g, (m0, a, b) => a + b.replace(/^((?:自分の|各)ターンの(?:終わり|はじめ)に)(?!、)/, "$1、").replace(/(ていたら|ていた場合|ていれば|た場合|る場合)、(この(?:クリーチャー|ドラグハート)を)/, (x, w, y) => ({ ていたら: "ていたなら、", ていた場合: "ていたなら、", ていれば: "ているなら、", た場合: "たなら、", る場合: "るなら、" })[w] + y));
  // 覚醒リンク：ターンのはじめに、指定のクリーチャーがそろっていれば、裏返してリンクする
  t = t.replace(/(^|\n)\s*V?覚醒リンク\s*[:：]\s*(自分のターンのはじめに、)[^\n]*?((?:《[^》]+》(?:と|、)?)+)があれば、[^\n]*?裏返しリンクさせる。?/g, (m0, a, tr, ns) => a + tr + `【AWLINK:${[...ns.matchAll(/《([^》]+)》/g)].map((x) => x[1]).join("|")}】`);
  // Dスイッチ：ゲーム中で一度、このD2フィールドを上下逆さまにしてもよい。そうしたら〜
  t = t.replace(/(^|\n)\s*Dスイッチ\s*[:：]\s*([^\n]*?)このD2フィールドを(?:ゲーム中で一度|ゲーム中に一度)?、?上下逆さまにしてもよい。(?:そうしたら|そうした場合)、/g, (m0, a, tr) => a + tr.replace(/ゲーム中に一度、$/, "") + "【DSW】");
  // ランチャーE:X：唱える時、自分のアンタップしている X を好きな数タップする（あとの文は、タップした数を使う）
  if (/(?:^|\n)\s*ランチャーE/.test(t)) {
    t = t.replace(/(^|\n)\s*ランチャーE\s*[:：]\s*([^\n（(]+)[^\n]*/, (m0, a, w) => a + `【LAUNCH:${w.trim()}】`);
    t = t.replace(/(^|\n)\s*この呪文を唱えた時、?タップした[^\n、]*?1体につき1枚、([^\n]*)/, (m0, a, b) => a + "【REP:moved:1】" + b.replace(/マナゾーンに加える/, "マナゾーンに置く"));
  }
  // ウルトラ・ドロン・ゴー：ラベルを外す（「このクリーチャーが離れた時、」で始まる）
  t = t.replace(new RegExp(`(^|\\n)\\s*ウルトラ・ドロン・ゴー${LBL}`, "g"), "$1");
  // S・トリガー・プラス／スーパー・S・トリガー：P／S 能力は、シールドから使ったときの条件つきの「出た時（唱えた時）」
  if (/(?:^|\n)\s*S・トリガー・プラス/.test(t))
    t = t.replace(/(^|\n)\s*P\s*[−\-―]\s*([^\n]*)/g, (m0, a, b) => a + (kind === "spell" ? "" : "このクリーチャーが出た時、") + "【STP】" + b.replace(/^このクリーチャーが(?:バトルゾーンに)?出た時、/, ""));
  if (/(?:^|\n)\s*スーパー・S・トリガー/.test(t))
    t = t.replace(/(^|\n)\s*S\s*[−\-―]\s*([^\n]*)/g, (m0, a, b) => a + (kind === "spell" ? "" : "このクリーチャーが出た時、") + "【SST】" + b.replace(/^このクリーチャーが(?:バトルゾーンに)?出た時、/, ""));
  // 激流連鎖：出た時、山札の上から2枚を見て、これよりコストが小さいクリーチャーを好きな数出す
  t = t.replace(/(^|\n)\s*激流連鎖[^\n]*/, (m0, a) => a + "このクリーチャーが出た時、【CHAIN:2】");
  // 地獄返霊N：攻撃する時、墓地のカードをN枚山札の下へ置いてもよい。そうしたら HR 能力を使う
  if ((m = t.match(/(?:^|\n)\s*地獄返霊\s*(\d+)/)) && /(?:^|\n)\s*HR\s*[−\-―]/.test(t)) {
    const body = t.match(/(?:^|\n)\s*HR\s*[−\-―]\s*([^\n]*)/)[1];
    t = t.replace(/(^|\n)\s*HR\s*[−\-―][^\n]*/, "").replace(/(^|\n)\s*地獄返霊[^\n]*/, (m0, a) => a + `このクリーチャーが攻撃する時、自分の墓地からカードを${m[1]}枚、好きな順序で山札の一番下に置いてもよい。そうした場合、${body}`);
  }
  // フリーズ／ダブル・フリーズ：攻撃してブロックされなかった時、相手のクリーチャーを1体（2体まで）タップ。次の相手のターンのはじめにアンタップされない
  t = t.replace(/(^|\n)\s*(ダブル・)?フリーズ(?=\s*(?:[（(]|\n|$))[^\n]*/g, (m0, a, d) => a + `このクリーチャーが攻撃してブロックされなかった時、【FRZ:${d ? 2 : 1}】`);
  // ○○・フレンド・バースト：出た時、自分の他の○○を1体タップしてもよい。そうしたら呪文側をバトルゾーンに置いたまま唱える
  t = t.replace(/(^|\n)\s*([^\s（(、。]+?)・フレンド・バースト[^\n]*/g, (m0, a, w) => a + `このクリーチャーが出た時、自分の他の${w}・クリーチャーを1体タップしてもよい。そうしたら、このカードの呪文側を、バトルゾーンに置いたままコストを支払わずに唱える。`);
  // マスター・ブラスター：攻撃する時、ジョーカーズが（バトルゾーンとマナゾーンに）合計4枚以上あれば、相手のバトルゾーンのカードを1枚山札の下へ
  t = t.replace(/(^|\n)\s*マスター・ブラスター[^\n]*/, (m0, a) => a + "このクリーチャーが攻撃する時、バトルゾーンまたはマナゾーンに自分のジョーカーズが合計4枚以上あれば、相手のクリーチャーを1体選び、持ち主の山札の一番下に置く。");
  // 三人組ドロン・ゴー：ラベルを外す
  t = t.replace(/(^|\n)\s*三人組(?:（トリオ）|\(トリオ\))?ドロン・ゴー\s*[:：]\s*/g, "$1");
  // 侍マジック：ジェネレートした時（出た時）、サムライ・クリーチャーがあれば山札から同じ名前のカードを出してもよい
  t = t.replace(/(^|\n)\s*侍マジック\s*[（(]このカードをジェネレートした時、([^\n]*)[）)]/, (m0, a, b) => a + "このクロスギアが出た時、" + b + "。");
  // 跳次元召喚N：コストN以下で、文明がすべて自分のマナゾーンにあるクリーチャーを超次元ゾーンから召喚してもよい
  t = t.replace(/(^|\n)\s*([▶►]\s*)?跳次元召喚\s*(\d+)[^\n]*/g, (m0, a, opt, n) => a + (opt ? "▶" : kind === "spell" ? "" : "このクリーチャーが出た時、") + `【JUMP:${n}】跳次元召喚する。`);
  t = t.replace(/跳次元召喚(\d+)する。?(?:[（(][^（）()]*[）)])?/g, "【JUMP:$1】跳次元召喚する。");
  // スーパー・アクセル：自分のクリーチャーにクロスギアがクロスされているなら AC 能力（アクセルと同じ扱い）
  t = t.replace(/(^|\n)\s*スーパー・アクセル[^\n]*/, "$1アクセル");
  // キング・ナイト・マジック：KM 能力を、自分のナイト1つにつき追加で1回
  if (/(?:^|\n)\s*キング・ナイト・マジック/.test(t) && (m = t.match(/(?:^|\n)\s*KM\s*[−\-―]\s*([^\n]*)/))) {
    t = t.replace(/(^|\n)\s*KM\s*[−\-―][^\n]*/, (m0, a) => a + m[1] + "\n【REP:knight:1】" + m[1]).replace(/(^|\n)\s*キング・ナイト・マジック[^\n]*/, "");
  }
  // 飛行・ワルイコト・シテヤッタ：デュエマのルールでは何もしない（コラボ・ジョークの能力）
  t = t.replace(/(^|\n)\s*(?:飛行|ワルイコト・シテヤッタ)(?=\s*(?:[（(]|\n|$))[^\n]*/g, "$1");
  return t;
}
// 担当 a21：cleanText は盤面を描くたびに同じ文で何十回も呼ばれ、長い試合では重さのいちばんの原因だった。
// 結果は文だけで決まるので、覚えて使い回す（多くなりすぎたら捨てて覚え直す）
const CLEAN_CACHE = new Map();
export function cleanText(e) {
  const k = String(e || "");
  let v = CLEAN_CACHE.get(k);
  if (v === undefined) {
    v = cleanText0(k);
    if (CLEAN_CACHE.size >= 5000) CLEAN_CACHE.clear();
    CLEAN_CACHE.set(k, v);
  }
  return v;
}
// 覚えずに読む（確かめる用：tools/a21-long-test.mjs）
export const cleanTextRaw = (e) => cleanText0(String(e || ""));
function cleanText0(e) {
  const ls = String(e || "").split("\n");
  const i = ls.findIndex((l) => l.trim() && !/[぀-ヿ一-鿿]/.test(l));
  let t = (i < 0 ? ls : ls.slice(0, i)).join("\n").normalize("NFKC");
  for (let k = 0; k < 4; k++) t = t.replace(/\([^()]*\)/g, "");
  // 「ゲームに勝利する」→「ゲームに勝つ」（書き方をそろえる）
  t = t.replace(/ゲームに勝利する/g, "ゲームに勝つ");
  t = t.replace(/クリーチャ[―—]/g, "クリーチャー");
  // 担当 常在2：魂縛・鍛剣勇邪 ハリケーン・遊撃鉄人アザース・驚愕の化身の言い回しをそろえる
  t = t.replace(/そのクリーチャーは、?(自分の次のターンのはじめまで|次の自分のターンのはじめまで|次の相手のターン)、?「このクリーチャーは可能であれば攻撃する」を得る。/g, "そのクリーチャーは、$1、可能であれば攻撃する。");
  t = t.replace(/。それら(?:のクリーチャー)?は、?(次の自分のターン(?:のはじめ|開始時)まで|このターン)、(攻撃もブロックもできない|攻撃できない|ブロックできない)。/g, (a, u, v) => `。${/^次/.test(u) ? "次の自分のターンのはじめまで" : u}、それらは${v}。`);
  t = t.replace(/(?:バトルゾーンにある)?相手のタップされているクリーチャーを(\d+)体選ぶ。(?:次の相手のターンのはじめに、そのクリーチャーはアンタップされない|相手は次の自分自身のターンのはじめに、そのクリーチャーをアンタップできない)。/g, "相手のタップされているクリーチャーを$1体選び、次の相手のターンのはじめにアンタップさせない。");
  t = t.replace(/相手のクリーチャーを(\d+)体選ぶ、そのクリーチャー/g, "相手のクリーチャーを$1体選び、そのクリーチャー"); // 担当 常在2：罪無 ソフビ垓（読点の誤り）
  t = t.replace(/。そのクリーチャーはこのターン、(ブロックできない|攻撃できない|攻撃もブロックもできない)。/g, "。このターン、そのクリーチャーは$1。"); // 担当 常在2：爆獣パプラ・プーラプラ
  // 担当 常在2：相手のカードを動かす言い回しをそろえる
  t = t.replace(/バトルゾーンにある相手のクリーチャーの数と同じ枚数のカードを引(く|いてもよい)。/g, "バトルゾーンにある相手のクリーチャー1体につき、カードを1枚引$1。"); // ディープ・オペレーション・プラズマ・チェイサー
  t = t.replace(/相手の墓地にあるカードを(\d+)枚選び、好きな順序で持ち主の山札の(?:一番)?下に置く/g, "相手の墓地にあるカードを$1枚選び、持ち主の山札の下に置く"); // タイフン＝フインタ
  t = t.replace(/バトルゾーンにある相手のクリーチャーはすべて、次の相手のターンのはじめにアンタップされない。/g, "相手のクリーチャーはすべて、次の相手のターンのはじめにアンタップしない。"); // プリズン・スパーク
  t = t.replace(/(このターン|そのターン)、自分のクリーチャー1体のパワーを(\d+)倍に(?:する)?。/g, "自分のクリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを$2倍にする。"); // 担当 常在2：ジョラゴン・ビッグ100 など
  // 担当 常在2：「クリーチャーを1体選ぶ。このターン、そのクリーチャーのパワーを+N（「X」を与える）」は自分のクリーチャーを強くする効果として読む（NEXの手甲・冥土の絆など）
  t = t.replace(/(^|[。\n]|時、|に、|▶)(?:バトルゾーンにある)?(他の)?クリーチャーを1体選(ぶ|んでもよい)。(?=\s*(?:このターン|そのターン|次の自分のターンのはじめまで)、そのクリーチャー(?:のパワー(?:を\+|は\+)|に「|は(?:離れない|破壊されない|パワーを\+|「(?:ブロッカー|スピードアタッカー|スレイヤー)」を得る。)))/gm, (a, p, o, e) => `${p}自分の${o || ""}クリーチャーを1体選${e}。`);
  t = t.replace(/そのクリーチャーは自分の他のシールドを(\d+)つブレイクしてもよい。/g, "自分のシールドを$1つブレイクしてもよい。"); // 担当 常在2：覇王の前線基地 ブラック・エクスプロード（他の＝このG城以外）
  t = t.replace(/^(相手のターンの終わりに|自分のターンの終わりに)、そのターン、クリーチャーが(\d+)体以上出ていれば、/gm, "$1、クリーチャーがそのターン$2体以上出ていれば、"); // 担当 常在2：真気楼と誠偽感の決断
  t = t.replace(/その後、相手もカードを(\d+)枚、自分自身のマナゾーンから手札に戻す。/g, "その後、相手は自身のマナゾーンからカードを$1枚選び、手札に戻す。"); // 担当 常在2：フォール・クロウラー
  // 担当 常在2：言い回しをそろえる（ヴァイオレット・ドラグーン／万年の甲 ガメッシュ／暴龍事変 ガイグレン）
  t = t.replace(/(そのターン|このターン)、バトルゾーンにある他のクリーチャーすべてのパワーは-(\d+)される。/g, "$1、他のクリーチャーすべてのパワーを-$2する。");
  t = t.replace(/(そのターン|このターン)、これのパワーを\+(\d+)する。/g, "このターン、このクリーチャーのパワーを+$2する。");
  t = t.replace(/(そのターン|このターン)、このクリーチャーをアンタップしてパワー\+(\d+)する。/g, "このクリーチャーをアンタップする。このターン、このクリーチャーのパワーを+$2する。");
  t = t.replace(/相手の、クリーチャーとマナゾーンにあるカードをすべてタップする。次の相手のターンのはじめに、それらはアンタップしない。/g, "相手のクリーチャーをすべてタップする。それらは次の相手のターンのはじめにアンタップしない。相手のマナゾーンにあるカードをすべてタップし、次の相手のターンのはじめにアンタップしない。"); // 担当 常在2：エンドレス・フローズン・カーニバル
  t = t.replace(/^相手のクリーチャーが(?:バトルゾーンに)?出た時、それが相手のマナゾーン(にある|の)カードの枚数よりコストが大きいクリーチャーなら、(?:それを|そのクリーチャーを)?/gm, "相手のマナゾーン$1カードの枚数よりコストが大きい相手のクリーチャーが出た時、そのクリーチャーを"); // 担当 常在2：洗打の妖精（fx/c4.js が読む）
  t = t.replace(/^これを装備したクリーチャーに「([^」]+)」を与え、攻撃中、そのクリーチャーは破壊されない。/gm, "これを装備したクリーチャーに「$1」を与える。\nこれを装備したクリーチャーは攻撃中、破壊されない。"); // 担当 常在2：無敵王剣 ギガハート
  // 担当 常在2：両方のクリーチャーに効く「このターン、他のクリーチャーすべてのパワーを-N」「このターン、クリーチャーはプレイヤーを攻撃できない」は自分の分と相手の分に分ける
  t = t.replace(/([、。]|^)(このターン|そのターン)、他のクリーチャーすべてのパワーを-(\d+)する。/gm, "$1このターン、自分の他のクリーチャーすべてのパワーを-$3する。このターン、相手のクリーチャーすべてのパワーを-$3する。");
  t = t.replace(/^(バトルゾーンに出た時|このクリーチャーが(?:バトルゾーンに)?出た時)、(?:この|その)ターン、アンタップしているクリーチャーを攻撃できる。/gm, "$1、このターン、このクリーチャーはアンタップしているクリーチャーを攻撃できる。"); // 担当 常在2：主語のない文（“頼舞”スピリット）
  t = t.replace(/([、。]|^)(このターン|そのターン)、クリーチャーはプレイヤーを攻撃できない。/gm, "$1このターン、自分のクリーチャーはプレイヤーを攻撃できない。このターン、相手のクリーチャーはプレイヤーを攻撃できない。"); // 担当 常在2：長音が線になっている誤字（Dの頂点 ニルヴァーナ・ゼニシア）
  t = t.replace(/(^|\n|。)相手も、?(?=カードを\d+枚引く(?:。|\n|$))/g, "$1相手は");
  t = t.replace(/(このクリーチャーを(?:バトルゾーンに)?出した時、|このクリーチャーが(?:バトルゾーンに)?出た時、)(?:バトルゾーンにある)?相手の([^、。]{0,20}?)クリーチャーを1体選び、その2体をバトルさせる/g, "$1相手の$2クリーチャーを1体選び、そのクリーチャーとこのクリーチャーをバトルさせる"); // 担当 常在2：出た時の「その2体」はこのクリーチャーと // 担当 常在2：「相手もカードを5枚引く」
  // 担当 常在2：「〜とのバトルに負けた時、相手（の）クリーチャーを持ち主の〜に置く」の「相手のクリーチャー」はバトルした相手
  t = t.replace(/(バトルに負けた時、)(?:バトル)?相手(?:の)?クリーチャーを(持ち主の)/g, "$1バトルした相手のクリーチャーを$2");
  t = t.replace(/次の、(相手|自分)のターン/g, "次の$1のターン"); // 担当 frev：「次の、相手のターンの終わりまで」（時の法皇 ミラダンテXII）
  // 「そのクリーチャーのパワーを-∞する」（深淵の逆転撃・帝王坂∞・邪闘 シス）：パワーは必ず0以下になるので -99999 として読む（公式Q&A 2026.7.9：パワー0以下は状況起因処理で破壊）
  t = t.replace(/(そのクリーチャーのパワーを)[\-−]∞する/g, "$1-99999する");
  // 真・天命王 ネバーエンド：「自分のドラゴンが攻撃する時、相手のクリーチャーを1体選びタップしてもよい。そのクリーチャーは次の相手のターンのはじめにアンタップされない」→ フリーズと同じ手順（そのクリーチャー＝選んだクリーチャー。攻撃しているクリーチャーではない）
  t = t.replace(/(が攻撃する時、)相手のクリーチャーを1体選び、?タップしてもよい。そのクリーチャーは、?次の相手のターンのはじめにアンタップされない。/g, "$1【FRZ:1】");
  // 「自分のシールドゾーンにあるカードを1枚マナゾーンに置く」（バクロ法師の封など）→「自分のシールドを1つ…」
  t = t.replace(/自分のシールドゾーンにあるカードを(\d+)枚(マナゾーンに置|山札の下に置)/g, "自分のシールドを$1つ$2");
  // 「自分のクリーチャーを1体選び、このターン、そのクリーチャーに「〜」を与える」（ロウの深像など）→「〜を1体選ぶ。このターン、そのクリーチャーは「〜」を得る」
  t = t.replace(/自分の([^、。]{0,20}?)クリーチャーを(\d+)体選び、このターン、そのクリーチャーに(「[^」]+」)を与える。?/g, "自分の$1クリーチャーを$2体選ぶ。このターン、そのクリーチャーは$3を得る。");
  t = normB3(t);
  t = normB4(t); // 担当 b（3回目）の言い回しのそろえ（src/fx/b4.js）
  t = normOni(t); // 担当 onikiri（src/fx/onikiri.js）
  t = normB5(t); // 担当 b（4回目）の言い回しのそろえ（src/fx/b5.js）
  t = normB6(t); // 担当 b（5回目）の言い回しのそろえ（src/fx/b6.js）
  t = normA4(t); // 担当 a（3回目）（src/fx/a4.js）
  t = normA5(t); // 担当 a（4回目）（src/fx/a5.js）
  t = normD6(t); // 担当 d（5回目）（src/fx/d6.js）
  t = normD7(t); // 担当 d（6回目）（src/fx/d7.js）
  t = normD8(t); // 担当 d（7回目）（src/fx/d8.js）
  t = normA9(t); // 担当 a（9回目）（src/fx/a9.js）
  t = normA10(t); // 担当 a（10回目）（src/fx/a10.js）
  t = normA11(t); // 担当 a（11回目）（src/fx/a11.js）
  t = normA12(t); // 担当 a（12回目）（src/fx/a12.js）
  t = normA13(t); // 担当 a（13回目）（src/fx/a13.js）
  t = normA14(t); // 担当 a14（src/fx/a14.js）：ダッシュのゆれ・効果のない見出しの行
  t = normH2Mad(t); // 担当 handes2：マッドネスの書き方のゆれ（src/fx/handes2.js）
  t = normS4(t); // 担当 s4（src/fx/s4.js）：手札から捨てられる時の置換
  t = normS1(t); // 担当 s1（src/fx/s1.js）
  t = normS5(t); // 担当 s5（src/fx/s5.js）

  t = normB7(t); // 担当 b（6回目）（src/fx/b7.js）
  t = normA18(t); // 担当 a18（src/fx/a18.js）
  t = normA16(t); // 担当 a16（src/fx/a16.js）
  t = normQa4(t); // 担当 qa4（src/fx/qa4.js）：軽減したときだけ使う「出た時」
  return normA2(normC(t));
}

const num = (s) => {
  if (s == null) return 1;
  const m = { 一: 1, 二: 2, 三: 3, ひと: 1, ふた: 2 };
  return m[s] || parseInt(s, 10) || 1;
};

// 「コスト5以下の呪文」「光のクリーチャー」「《ボルシャック・ドラゴン》」「ドラゴン」などの条件
export function parseFilter(phrase) {
  let p = String(phrase || "")
    .replace(/^(?:自分の|好きな|その|残りの|このクリーチャーより)/, "")
    .replace(/(?:を|、)$/, "")
    .trim();
  // 「光のカードと水のカード」：どちらかの文明を持つカード（理想と平和の決断）
  {
    const cm = p.match(/^((?:(?:光|水|闇|火|自然)の(?:カード|クリーチャー|呪文)と)+(?:光|水|闇|火|自然)の(?:カード|クリーチャー|呪文))$/);
    if (cm) {
      const civ = [...cm[1].matchAll(/(光|水|闇|火|自然)の/g)].map((x) => x[1]);
      const ty = cm[1].match(/の(クリーチャー|呪文)/);
      return { civ, ...(ty ? { type: ty[1] } : {}) };
    }
  }
  // 「コスト2以下のドラグハート1枚、または、コスト4以下の火のドラグハート」：それぞれの条件のどちらかに合えばよい（anyF）
  {
    const om = p.match(/^(.+?(?:クリーチャー|カード|呪文|ドラグハート|オーラ|タマシード|ウエポン|フォートレス))を?(?:\d+(?:枚|体|つ))?、?または、?(.+)$/);
    // 後ろ側にも自分の条件（コスト・パワー・文明・能力）があるときだけ。「コスト5以下の、タマシードまたは呪文」のように前の条件が両方にかかるものは今までどおり
    if (om && !/または/.test(om[1]) && /コスト\d|パワー|(?:光|水|闇|火|自然)の|「/.test(om[2]) && !/^[^、]*の、/.test(om[1])) {
      const fa = parseFilter(om[1]);
      const fb = parseFilter(om[2]);
      if (!fa.loose && !fb.loose && Object.keys(fa).length && Object.keys(fb).length) return { anyF: [fa, fb] };
    }
  }
  const f = {};
  const take = (re, fn) => {
    const m = p.match(re);
    if (m) {
      fn(m);
      p = p.replace(re, "");
    }
  };
  take(/^他の/, () => (f.other = true));
  // 「自分の手札の枚数以下のコストを持つ」「選ばれたカードの枚数以下のコストを持つ」：コストの上限は盤面で決まる（dynMax。SoloPlay で数える）
  if (!/相手/.test(p)) take(/(?:自分の)?(墓地にあるカード|墓地のカード)の(?:枚)?数以下のコスト(?:を持つ|の)、?/, () => (f.dynMax = "grave")); // 担当 qa2：魔王ザダン（「相手の墓地」かもしれない文は読まない）
  take(/(?:自分の)?(手札|マナゾーンにあるカード|マナゾーンのカード|選ばれたカード|(?:こうして|その)(?:選んだ|捨てた|置いた)カード)の(?:枚)?数以下のコスト(?:を持つ|の)、?/, (m) => (f.dynMax = m[1] === "手札" ? "hand" : /マナ/.test(m[1]) ? "mana" : "moved"));
  take(/名前が《([^》]+)》(?:で)?(?:は)?ない、?/, (m) => (f.notName = m[1]));
  take(/(?:^|、)(クリーチャー|呪文)では(?:ない|なく)、?/, (m) => (f.notType = m[1]));
  // 「パワーが一番小さい」：その中で一番小さい（大きい）もの（盤面全体で比べる：SoloPlay の pext）
  p = p.replace(/^(?:マナゾーン|バトルゾーン|墓地)にある/, "");
  take(/、?(?:パワーが一番|一番パワーが)(小さい|大きい)、?/, (m) => (f.pext = m[1] === "小さい" ? "min" : "max"));
  take(/、?(?:コストが一番|一番コストが)(小さい|大きい)、?/, (m) => (f.cext = m[1] === "小さい" ? "min" : "max"));
  take(/パワー(\d+)以下の?/, (m) => (f.pmax = +m[1]));
  take(/パワー(\d+)以上の?/, (m) => (f.pmin = +m[1]));
  take(/^(光|水|闇|火|自然)(?:文明)?ではない/, (m) => (f.notCiv = m[1]));
  take(/コスト(\d+)以下の?/, (m) => (f.max = +m[1]));
  take(/コスト(\d+)以上の?/, (m) => (f.min = +m[1]));
  take(/コスト(\d+)の/, (m) => (f.min = f.max = +m[1]));
  // 「S・トリガー」を持つ／「ブロッカー」付きの：カードの文（能力）にその言葉があるか
  take(/「([^」]+)」(?:能力)?(?:を持つ|付きの|付き)、?/, (m) => (f.kw = m[1]));
  take(/、?名前に《([^》]+)》とある/, (m) => (f.name = m[1]));
  take(/《([^》]+)》/, (m) => (f.name = m[1]));
  take(/進化(?:クリーチャー)?で(?:は)?ない、?/, () => (f.noEvo = true));
  take(/^((?:(?:光|水|闇|火|自然)と)+(?:光|水|闇|火|自然))を(?:両方|すべて)?持つ/, (m) => (f.civAll = m[1].split("と")));
  // 「ドラゴンではないクリーチャー」：その言葉（種族など）を持たない
  take(/^、?無色(?:では|で)ない、?/, () => (f.notColorless = true));
  take(/^、?(?!多色)([゠-ヿー・一-鿿A-Za-z0-9]{2,16}?)では(?:ない|なく)、?/, (m) => (f.notWord = m[1]));
  take(/^、?多色(?:では|で)ない、?/, () => (f.mono = true));
  take(/^(?:多色|多色の)/, () => (f.multi = true));
  p = p.replace(/^、+/, "");
  const civs = [];
  for (;;) {
    const m = p.match(/^(光|水|闇|火|自然)(?:または|か|・|、|と)?/);
    if (!m) break;
    civs.push(m[1]);
    p = p.slice(m[0].length);
  }
  if (civs.length) {
    f.civ = civs;
    p = p.replace(/^(?:文明)?の/, "");
  }
  // 「ジョーカーズ・カード」「進化ジョーカーズ・クリーチャー」「メタリカ・カードとドラゴン・カードと呪文」など。
  // と／または／、で分けたそれぞれを { type, word } にして、どれかに合えばよい
  const parts = p
    .replace(/の$/, "")
    .split(/と|または|、/)
    .map((x) => x.trim())
    .filter(Boolean);
  const any = [];
  for (let w of parts) {
    const one = {};
    // 「〜またはコスト3以上のマジック」：分けた後ろ側のコスト条件
    const mc = w.match(/^コスト(\d+)(以上|以下)?の/);
    if (mc) {
      if (mc[2] !== "以下") one.min = +mc[1];
      if (mc[2] !== "以上") one.max = +mc[1];
      w = w.slice(mc[0].length);
    }
    if (/^(?:カード|枚|エレメント)$/.test(w)) {
      any.push(one);
      continue;
    }
    if (/^進化/.test(w) && w !== "進化") {
      one.evo = true;
      w = w.replace(/^進化/, "");
    }
    if (/クリーチャー$/.test(w)) {
      one.type = one.evo || /^進化クリーチャー$/.test(w) ? "進化" : "クリーチャー";
      w = w.replace(/クリーチャー$/, "");
    } else if (/呪文$/.test(w)) {
      one.type = "呪文";
      w = w.replace(/呪文$/, "");
    } else if (/カード$/.test(w)) w = w.replace(/カード$/, "");
    if (/^進化$/.test(w)) {
      one.type = "進化";
      w = "";
    }
    w = w.replace(/[・の]$/, "").trim();
    if (w) {
      if (/^[\u30a0-\u30ffー・\u4e00-\u9fffA-Za-z0-9]+$/.test(w) && w.length <= 16) one.word = w;
      else one.bad = true;
    }
    if (one.evo && !one.type) one.type = "進化";
    any.push(one);
  }
  if (any.some((x) => x.bad)) f.loose = true; // 読み取れない条件が残った：絞り込まない
  else if (any.length === 1) Object.assign(f, any[0]);
  else if (any.length > 1) f.any = any;
  return f;
}

// ツインパクトの面ごとに、条件に合う面の番号（0＝上の面、1＝下の面）を返す（メクレイドなど「その面を使う」とき）
export function faceHits(f, c) {
  if (!c) return [];
  const base = c._sw || c;
  // 担当 twin：メクレイドの「指定の種族」は種族で見る（カード名に種族の言葉が入っているだけのカード〔封魔アビス・ムグムールなど〕は合わない）
  const nn = (x) => (f.word || f.any ? { ...x, n: "" } : x);
  if (!(base.b || []).length) return matchFilter({ ...f, face: false }, nn(base)) ? [0] : [];
  const g = { ...f, face: false };
  const { b, _sw, ...top0 } = base;
  const top = nn(top0);
  // 担当 twin：下の面に種族（r）が書かれていなければ、その面は種族を持たない（上の面の種族を引き継がない。種族のない呪文の面がメクレイドに合ってしまうのを防ぐ）
  return [top, ...b.map((x) => nn({ ...top, a: undefined, p: undefined, r: undefined, ...x }))].map((x, i) => (matchFilter(g, x) ? i : -1)).filter((i) => i >= 0);
}
// zone：カードのあるゾーン（分かるとき。"battle" ならツインパクトはクリーチャーの面だけで見る。ほかのゾーンなら両方の面）担当 twin
export function matchFilter(f, c, zone) {
  if (!f || !c) return true;
  if (zone === "battle") c = battleFace(c); // 担当 twin
  if (f.zCre && zone === "battle" && !String(c.t || "").includes("クリーチャー")) return false; // 担当 onikiri：「クリーチャーまたはシールド」のバトルゾーン側はクリーチャーだけ
  if (f.face && ((c._sw || c).b || []).length) return faceHits(f, c).length > 0;
  if (f.loose) return true;
  if (f.anyF) return f.anyF.some((g) => matchFilter(g, c)); // 「A、またはB」
  const t = c.t || "";
  const faces = [c, ...(c.b || [])];
  const k = parseInt(c.k, 10);
  const twK = !!zone && (c.b || []).length > 0; // 担当 twin：バトルゾーン以外のツインパクトは両方の面のコスト
  const kIn = (g, lo, hi) => (twK ? faceCosts(c, g.type, g.word) : [k]).some((v) => (lo == null || v >= lo) && (hi == null || v <= hi));
  if ((f.max != null || f.min != null) && !kIn(f, f.min, f.max)) return false;
  if (f.vicOr != null && !(c.x === "VIC" || k >= f.vicOr)) return false; // 担当 a（13回目）：「VICを持つ、またはコストN以上」（VIC はレアリティ。cards.json の x）
  if (f.name && !faces.some((x) => (x.n || "").includes(f.name))) return false;
  if (f.nameEq && !faces.some((x) => (x.n || "") === f.nameEq) && c._full !== f.nameEq) return false; // 同じ名前（担当 b 5回目）。_full：バトルゾーンのツインパクトのもとの名前（担当 twin）
  if (f.notName && (faces.some((x) => (x.n || "") === f.notName) || c._full === f.notName)) return false;
  if (f.notType && faces.some((x) => (x.t || "").includes(f.notType))) return false;
  if (f.kw && !(c.a || []).some((a) => a.includes(f.kw)) && !faces.some((x) => String(x.e || "").normalize("NFKC").replace(/「[^」]+」(?:能力)?を与え/g, "").includes(f.kw))) return false; // 担当 qa3：条件で「S・トリガー」を与えるだけのカードは持っていない（公式Q&A 2026.4.10 ベンゾルス）
  // orWord：文明が合わなくても、この言葉（種族など）を持てば合う（「闇、火、またはナイト呪文」担当 a 10回目）
  const cv = civsForFilter(f, c, zone); // 担当 twin：ツインパクトは両方の面の文明
  if (f.civ && !cv.some((v) => f.civ.includes(v)) && !(f.orWord && faces.some((x) => (x.r || c.r || []).some((r) => r.includes(f.orWord)) || (x.t || "").includes(f.orWord)))) return false;
  if (f.hyperMode && !c._hy) return false;
  if (f.civAll && !f.civAll.every((v) => cv.includes(v))) return false;
  if (f.multi && !(cv.length > 1)) return false;
  if (f.mono && cv.length > 1) return false;
  if (f.notColorless && !cv.filter((v) => v !== "無色").length) return false;
  if (f.notWord && faces.some((x) => (x.r || c.r || []).some((r) => r.includes(f.notWord)) || (x.n || "").includes(f.notWord) || (x.t || "").includes(f.notWord))) return false;
  if (f.notCiv && cv.includes(f.notCiv)) return false;
  if (f.notWords && f.notWords.some((w) => faces.some((x) => (x.r || c.r || []).some((r) => r.includes(w)) || (x.n || "").includes(w) || (x.t || "").includes(w)))) return false;
  if (f.notKw && ((c.a || []).some((a) => a.includes(f.notKw)) || faces.some((x) => String(x.e || "").normalize("NFKC").includes(f.notKw)))) return false;
  if (f.pmin != null || f.pmax != null) {
    const pw = parseInt(String(c.p || "").replace(/[^\d]/g, ""), 10);
    if (isNaN(pw) || (f.pmin != null && pw < f.pmin) || (f.pmax != null && pw > f.pmax)) return false;
  }
  if (f.type === "クリーチャー" && !faces.some((x) => /クリーチャー/.test(x.t || ""))) return false;
  if (f.type === "進化" && !/進化/.test(t)) return false;
  if (f.noEvo && /進化/.test(t)) return false;
  if (f.type === "呪文" && !faces.some((x) => /呪文/.test(x.t || ""))) return false;
  const one = (g) => {
    if (g !== f && (g.min != null || g.max != null) && !kIn(g, g.min, g.max)) return false;
    if (g.type === "クリーチャー" && !faces.some((x) => /クリーチャー/.test(x.t || ""))) return false;
    if (g.type === "進化" && !/進化/.test(t)) return false;
    if (g.type === "呪文" && !faces.some((x) => /呪文/.test(x.t || ""))) return false;
    if (g.word === "ツインパクト") { if (!(c.b || []).length) return false; }
    else if (g.word && !faces.some((x) => (x.r || c.r || []).some((r) => r.includes(g.word)) || (x.n || "").includes(g.word) || (x.t || "").includes(g.word))) return false;
    return true;
  };
  if (!one(f)) return false;
  if (f.any && !f.any.some(one)) return false;
  return true;
}

const DEST = [
  // 「このクリーチャーの下に置く」「自分のNEOクリーチャー1体の下に置く」（山札・マナ・シールドの「下」は別）
  [/(?:このクリーチャー|このタマシード|このカード|この)の下に置|クリーチャー(?:1体)?の下に置/, "under"],
  [/手札に(?:戻|加え)/, "hand"],
  [/(?:バトルゾーンに)?(?:タップして)?(?:出|召喚)/, "battle"],
  [/マナゾーンに(?:タップして)?置/, "mana"],
  [/墓地に置|捨て|破壊/, "grave"],
  [/シールド(?:ゾーンに|化)/, "shield"],
  [/山札の(?:一番)?下に置/, "deckBottom"],
  [/山札の(?:一番)?上に置/, "deck"],
];
const destOf = (s) => {
  for (const [re, to] of DEST) if (re.test(s)) return to;
  return null;
};
const mayOf = (s) => /てもよい|でもよい|まで/.test(s);

// 「そのうちの1枚を手札に加え、1枚をマナゾーンに置き、残りを墓地に置く」などの振り分け
function parseDistribute(s, from) {
  const out = [];
  const body = s.replace(/^(?:そのうちの|その中から、?|そのうち、?)/, "");
  const parts = body.split(/、(?=[^、]*?(?:\d+|好きな数|すべて|残り))/);
  for (const part of parts) {
    if (/^残りの/.test(part)) {
      const to = destOf(part);
      if (!to) return null;
      out.push({ k: "rest", to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", shuffle: false });
      continue;
    }
    let m = part.match(/^残り(?:を|は)(?:すべて)?(好きな順序で)?(?:シャッフルし(?:てから|、)?)?(.*)/);
    if (m) {
      const shuffle = /シャッフル/.test(part);
      const to = destOf(m[2]) || (/山札の下/.test(m[2]) ? "deckBottom" : null);
      if (!to) return null;
      out.push({ k: "rest", to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", shuffle, ordered: !!m[1] });
      continue;
    }
    m = part.match(/^(.*?)(?:を)?(\d+(?=枚|体|つ)|好きな数|すべて)(?:枚|体|つ)?(まで)?(?:を|、)?(.*)$/);
    if (!m) return null;
    const to = destOf(m[4]);
    if (!to) return null;
    const n = m[2] === "好きな数" || m[2] === "すべて" ? 99 : +m[2];
    // 「手札に加えるかマナゾーンに置き」：どちらかを選ぶ
    const orM = m[4].match(/^(.*?)か(?:、)?(.*)$/);
    const alt = orM && destOf(orM[1]) && destOf(orM[2]) && destOf(orM[1]) !== destOf(orM[2]) ? destOf(orM[2]) : null;
    out.push({ k: "pick", from, n, ...(alt ? { alt } : {}), upTo: !!m[3] || m[2] === "好きな数", may: mayOf(part), to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", tap: /タップして/.test(part), f: parseFilter(m[1]), cond: m[1] || "" });
  }
  return out.length ? out : null;
}

// 自分の盤面で確かめられる条件（「自分のシールドが1つも」「バトルゾーンに自分のジョーカーズが5体以上」など）。
// 読めなければ null。{ zone, w（数えるカードの条件）, n, op（"以上"|"以下"） }
export function parseIf(c0) {
  let c1 = String(c0 || "").normalize("NFKC").replace(/^(?:もし)?/, "").replace(/^<[^>]+>\s*/, "");
  for (let k = 0; k < 2; k++) c1 = c1.replace(/^(?:革命\d+(?:トリガー)?[―−\-]|クリーチャーが自分を攻撃する時、)/, "");
  c1 = c1.replace(/(?<!で)ある$/, "");
  const c = c1.replace(/^(?:このクリーチャーが|自分のクリーチャーが)(?:バトルゾーンに)?(?:出た|出した|攻撃する|攻撃した)時、/, "").replace(/(\d+)(体|枚|つ)も$/, "$1$2以上").replace(/ひとつ/g, "1つ").replace(/ふたつ/g, "2つ").replace(/みっつ/g, "3つ").replace(/(\d+)(体|枚|つ)でも$/, "$1$2以上").replace(/^(?=(?:マナゾーン|墓地|手札|シールド)(?:に|が|の))/, "自分の");
  let x;
  if ((x = c.match(/^(?:(?:その|この)ターン、?)?クリーチャーが(?:(?:その|この)ターン)?(\d+)体以上(?:バトルゾーンに)?出てい(?:れば)?$/))) return { entN: +x[1] }; // 担当 常在2：真気楼と誠偽感の決断
  if ((x = condQa4(c))) return x; // 担当 qa4：コストを少なくして召喚していれば
  if ((x = condA2(c))) return x; // 担当 a（2回目）：攻撃している相手・出たターン（src/fx/a2.js）
  if ((x = condA4(c))) return x; // 担当 a（3回目）：攻撃中・このターン1つ目の呪文（src/fx/a4.js）
  if (/^自分のシールドが1つも$/.test(c)) return { zone: "shield", n: 1, op: "以上" };
  // 「シールドが1つもないプレイヤーがいれば」（CRY-S-MAX ジャオウガの鬼エンド）
  if (/^(?:自分の)?シールドが1つもないプレイヤーがい(?:る)?$/.test(c)) return { noShAny: true };
  // 水晶武装：マナゾーンの裏向きのカードの数
  if ((x = c.match(/^自分のマナゾーンに裏向きのカードが(\d+)枚(以上|以下)$/))) return { zone: "mana", down: true, n: +x[1], op: x[2] };
  // 龍解の条件（ドラグハート）
  // 「このクリーチャーにウエポンが1枚も装備されてい（ない）」（次元龍覇 グレンモルト「覇」）
  if (/^このクリーチャーに(?:ドラグハート・)?ウエポンが1枚も装備されてい(?:る|ない)?$/.test(c1)) return { selfEq: true };
  // 「これを装備したクリーチャーがタップしている（タップされている）」
  if (/^これを装備したクリーチャーがタップ(?:し|され)てい(?:る)?$/.test(c)) return { eqTap: true };
  // 「このターン、これを装備したクリーチャーが2度攻撃していた」
  if ((x = c.match(/^(?:この|その)ターン、?これを装備したクリーチャーが(\d+)度(?:以上)?攻撃してい(?:た|る)$/))) return { eqAtk: +x[1] };
  // 「バトルゾーンにある自分のクリーチャーのコストの合計がN以上」
  if ((x = c.match(/^バトルゾーンにある自分のクリーチャーのコストの合計が(\d+)以上$/))) return { costSum: +x[1] };
  // 「このターン、（自分の他の）〜が出ている」：このターンに出たカード（SoloPlay が数える）
  if ((x = c.match(/^(?:この|その)ターン(?:中に)?、?(自分の)?(他の)?([^、。]+?)が(?:バトルゾーンに)?出てい(?:る|た)$/)) && !/相手/.test(x[3])) return { entT: x[3], min: 1, other: !!x[2] };
  // 「そのターン中に呪文をN枚以上唱えている」
  if ((x = c.match(/^(?:この|その)ターン(?:中に)?、?(?:自分が)?呪文を(\d+)(?:枚|回)以上唱えてい(?:る|た)$/))) return { castTurn: +x[1] };
  // 「バトルゾーンに火のクリーチャーが2体以上」（どちらのプレイヤーのものも数える）
  if ((x = c.match(/^バトルゾーンに([^、。]*?クリーチャー)が(\d+)体以上$/)) && !/自分|相手|同じ名前/.test(x[1]) && x[1] !== "クリーチャー") return { bzAll: x[1], n: +x[2] };
  // 「バトルゾーンと自分の墓地に自分の火のドラゴンが合計6体以上」
  if ((x = c.match(/^バトルゾーンと自分の墓地に自分の([^、。]+?)が合計(\d+)体以上$/))) return { bgSum: x[1], n: +x[2] };
  // 光臨：このクリーチャーがタップしている
  if (/^このクリーチャーがタップ(?:し|され)て(?:い(?:る)?)?$/.test(c)) return { selfTap: true };
  // ホーリー・フィールド：自分のシールドの数が相手以上
  if (/^自分のシールドの数が相手(?:のシールドの数)?以上$/.test(c)) return { shGe: true };
  // 自分のシールドの数が相手より多い（真聖教会 エンドレス・ヘブンの龍解）
  if (/^自分のシールドの数が相手(?:のシールドの数|の)?より多(?:い)?$/.test(c)) return { shGe: true, gt: true };
  // フォートE：指定のカードをマナゾーンでタップして召喚した
  if ((x = c.match(/^(.+?)を自分のマナゾーンでタップしてこのクリーチャーを召喚して(?:い(?:た)?)?$/))) return { fe: x[1] };
  if ((x = c.match(/^自分のマナゾーンに(.+?)・?クリーチャーが(\d+)体(以上|以下)$/))) return { zone: "mana", w: x[1] + "・クリーチャー", n: +x[2], op: x[3] };
  if ((x = c.match(/^自分のシールドが(\d+)(?:つ|枚)(以上|以下)$/))) return { zone: "shield", n: +x[1], op: x[2] };
  // 「(すべての|自分の)シールドゾーンにある表向きのカード(の合計)が3枚以上」「自分のシールドゾーンに表向きのカードがあれば」（束の中の表向きも数える）
  if ((x = c.match(/^(?:すべての|自分の)シールドゾーンに(?:ある)?表向きのカード(?:の合計)?が(\d+)枚(以上|以下)$/))) return { zone: "shield", up: true, n: +x[1], op: x[2] };
  if (/^自分のシールドゾーンに(?:ある)?表向きのカードが?(?:ある)?$/.test(c)) return { zone: "shield", up: true, n: 1, op: "以上" };
  if ((x = c.match(/^相手のシールドが(\d+)(?:つ|枚)(以上|以下)$/))) return { zone: "shield", who: "opp", n: +x[1], op: x[2] };
  if ((x = c.match(/^自分と相手のシールドの数が合計(\d+)つ(以上|以下)$/))) return { zone: "shield", who: "both", n: +x[1], op: x[2] };
  if ((x = c.match(/^自分の手札が(\d+)枚(以上|以下)$/))) return { zone: "hand", n: +x[1], op: x[2] };
  if ((x = c.match(/^自分の山札が(\d+)枚(以上|以下)$/))) return { zone: "deck", n: +x[1], op: x[2] };
  if ((x = c.match(/^自分の(マナゾーン|墓地)(?:のカードが|にカードが)(\d+)枚(以上|以下)$/))) return { zone: ZONE[x[1]], n: +x[2], op: x[3] };
  if ((x = c.match(/^自分の(マナゾーン|墓地)に(.+?)が(?:合計)?(\d+)(?:枚|つ|体)(以上|以下)$/))) return { zone: ZONE[x[1]], w: x[2], n: +x[3], op: x[4] };
  if ((x = c.match(/^自分の(マナゾーン|墓地)に(.+?)が$/))) return { zone: ZONE[x[1]], w: x[2], n: 1, op: "以上" };
  if ((x = c.match(/^(?:バトルゾーンに)?自分の(.+?)が(?:合計)?(\d+)(?:体|つ|枚)(以上|以下)$/)) && !/シールド|手札|山札|マナ|墓地|相手/.test(x[1])) return { zone: "battle", w: x[1], n: +x[2], op: x[3] };
  if ((x = c.match(/^(?:バトルゾーンに)?自分の(.+?)が$/)) && !/シールド|手札|山札|マナ|墓地|相手|カードが/.test(x[1])) return { zone: "battle", w: x[1], n: 1, op: "以上" };
  if (/^自分の手札がこのカードだけ$/.test(c)) return { zone: "hand", n: 1, op: "以下" };
  if ((x = c.match(/^バトルゾーンまたはマナゾーンに、?自分の(.+?)が合計(\d+)(?:枚|つ|体)(以上|以下)$/))) return { zone: "bm", w: x[1].replace(/^、/, ""), n: +x[2], op: x[3] };
  if (/^自分のクリーチャーの数が自分のシールドの数以上$/.test(c)) return { cmpSh: true };
  if ((x = c.match(/^この(?:クリーチャー|呪文)が自分の(墓地|手札|マナゾーン)に$/))) return { selfZone: ZONE[x[1]] }; // 「この呪文が」も（担当 a 12回目）
  if ((x = c.match(/^このクリーチャーの下にカードが(\d+)枚以上重ねて$/))) return { under: +x[1] };
  if ((x = c.match(/^自分のマナゾーンのカードが(\d+)枚以上で(.+?)(?:文明)?が?$/))) return { zone: "mana", n: +x[1], op: "以上", w2: x[2] };
  if (/^(?:それ|これ)が(?:この|その)ターン(?:最初|はじめて)の攻撃$/.test(c) || /^それが(?:この|その)ターン(?:最初|はじめて)の攻撃$/.test(c)) return { atkNth: 1, ge: false };
  if ((x = c.match(/^これが、?このターン(\d+)度目以降の攻撃$/))) return { atkNth: +x[1], ge: true };
  if (/^クロスギアがクロスされている$/.test(c) || /^クロスギアがクロスされて$/.test(c)) return { crossed: true };
  if (/^このクリーチャーがリンクして(?:い(?:る)?)?$/.test(c)) return { linked: true };
  if (/^シールド・フォースで選んだシールドが(?:ある)?$/.test(c)) return { sf: true };
  if ((x = c.match(/^この(?:呪文|クリーチャー)を「([^」]+)」で(?:唱えた|召喚した|出した|使った)$/))) return { via: x[1] };
  if ((x = c.match(/^相手の手札が(\d+)枚(以上|以下)$/))) return { who: "opp", zone: "hand", n: +x[1], op: x[2] };
  if (/^このターン中に自分の他のクリーチャーがシールドをブレイクして(?:い(?:る|た))?$/.test(c)) return { brkOther: true };
  if ((x = c.match(/^コストが異なる自分のエレメントが(\d+)体以上$/))) return { zone: "battle", distinct: true, n: +x[1], op: "以上" };
  if ((x = c.match(/^(それ|そのカード|そのクリーチャー|これ|こうして[^が]*カード|(?:見せた|表向きにした|公開した|見た)カード)が、?(.+?)$/)) && !/シールド|手札|山札|マナ|墓地|相手|すべて/.test(x[2])) return { ref: x[1] === "これ" ? "self" : "it", w: x[2].replace(/で$/, "") };
  return parseIf2(c);
}
// parseIf の続き（ふつうの文でよく使う条件）
const CMPZ = { シールド: "shield", マナゾーン: "mana", 手札: "hand", 墓地: "grave", クリーチャー: "battle", 山札: "deck", 最大マナ: "mana" };
function parseIf2(c) {
  let x;
  // 自分と相手の数をくらべる：「相手のマナゾーンのカードが自分のより多い」「自分の手札が相手より少ない」「バトルゾーンにある自分のクリーチャーの数が相手より多い」
  if ((x = c.match(/^(?:その)?(?:バトルゾーンにある)?(自分|相手)の(シールド|マナゾーン|手札|墓地|クリーチャー|山札|最大マナ)(?:ゾーン)?(?:のカード|にあるカード)?(?:の(?:数|枚数))?が、?(自分|相手)(?:の(?:もの|シールド|カード|数|手札)?)?(?:よりも|より)(多|少な)い$/)) && x[1] !== x[3])
    return { cmpZ: CMPZ[x[2]], mine: x[1] === "自分", op: x[4] === "多" ? "more" : "less" };
  if (/^このクリーチャーがアンタップして(?:い(?:る)?)?$/.test(c)) return { selfTap: true, inv: true };
  if (/^自分のマナゾーンにすべての文明が揃って(?:い(?:る)?)?$/.test(c)) return { allCivs: true };
  if ((x = c.match(/^このクリーチャーに(?:カードが)?(\d+)枚以上(?:のカードが)?含まれて(?:い(?:る)?)?$/))) return { cardsIn: +x[1] };
  if ((x = c.match(/^(?:このクリーチャーが)?(.{1,20}?)から進化して(?:い(?:る)?)?$/))) return { evoFrom: x[1] };
  // movedZ：置いた先のゾーン。「その中から1枚をマナゾーンに置き、もう1枚を山札の下に置く。こうして火のカードをマナゾーンに置いたら」（フェアリーの火の子祭）は、最後に動かした（山札の下の）カードではなく、マナゾーンに置いたカードで調べる
  // 担当 silent：「このようにして〜をバトルゾーンに出した場合」「こうしてパワー6000以上のクリーチャーを捨てたら」も（パワーの数字だけは許す）
  const cMv = c.replace(/^このようにして/, "こうして").replace(/をバトルゾーンに出し(た(?:場合)?)$/, "を出し$1").replace(/た場合$/, "た");
  if ((x = cMv.match(/^こうして(?!.*\d(?!\d*(?:以上|以下)の))(.{1,30}?)を(捨て|手札に戻し|手札に加え|表向きにし|シールド化し|墓地に置い|マナゾーンに置い|出し|破壊し|唱え|見せ)た$/))) {
    const z = { 捨て: "grave", 墓地に置い: "grave", 手札に戻し: "hand", 手札に加え: "hand", シールド化し: "shield", マナゾーンに置い: "mana" }[x[2]];
    return { movedW: x[1], ...(z ? { movedZ: z } : {}) };
  }
  if ((x = c.match(/^(?:その中|見ているカードの中|表向きにしたカードの中)に(.+?)が$/))) return { lookHas: x[1] };
  // 「こうして捨てたカードがファイアー・バード・カード」「捨てた手札がファイアー・バード」：直前に動かしたカード
  if ((x = c.match(/^(?:こうして)?(?:捨てた|墓地に置いた|手札に戻した|破壊した|出した)(?:カード|手札|クリーチャー)が(.+?)(?:・カード)?$/)) && !/\d|以上|以下/.test(x[1])) return { movedW: x[1] };
  if ((x = c.match(/^(?:それ|それら|その\d+枚)が(?:すべて|\d+枚とも)(.+?)$/))) return { lookAll: x[1].replace(/で$/, ""), mv: true }; // mv：見ているカードがなければ、いま動かしたカード（担当 qa3）
  // 「このターンに2つ以上自分のシールドがブレイクされてい（なければ）」
  if ((x = c.match(/^このターン(?:に|中に)?(\d+)つ以上自分のシールドがブレイクされてい(?:る)?$/))) return { brokenMe: +x[1] };
  // 「そのターン自分が呪文を唱えてい（れば）」
  if (/^(?:その|この)ターン(?:に|中に)?、?自分が呪文を唱えてい(?:る|れ)?$/.test(c)) return { castTurn: 1 };
  if ((x = c.match(/^表向きにしたカードが(?:すべて|\d+枚とも)(.+?)$/))) return { lookAll: x[1].replace(/で$/, "") };
  if ((x = c.match(/^自分のマナゾーン(?:にある|の)カードが(?:すべて)(光|水|闇|火|自然)のカード(?:で)?$/))) return { manaAll: x[1] };
  if ((x = c.match(/^自分の(.+?)がバトルゾーンに$/)) && !/相手|手札|墓地|マナ/.test(x[1])) return { zone: "battle", w: x[1], n: 1, op: "以上" };
  if ((x = c.match(/^自分のシールドが(\d+)(以上|以下)$/))) return { zone: "shield", n: +x[1], op: x[2] };
  if (/^自分のターン中にこの(?:呪文|カード)を(?:唱え|使っ)た$/.test(c)) return { myTurn: true };
  if ((x = c.match(/^自分の(.*?)のコストの合計が(\d+)(以上|以下)$/)) && !/相手|手札|墓地|マナ/.test(x[1])) return { zone: "battle", w: x[1], sumCost: true, n: +x[2], op: x[3] };
  if ((x = c.match(/^自分のカードがバトルゾーンとマナゾーンに合計(\d+)枚(以上|以下)$/))) return { zone: "bm", n: +x[1], op: x[2] };
  if ((x = c.match(/^自分の、?(.+?)とマナゾーンにある(.+?)が合計(\d+)(?:枚|つ|体)(以上|以下)$/))) return { zone: "bm", w: x[2].replace(/・カード$/, ""), n: +x[3], op: x[4] };
  if ((x = c.match(/^自分の(タップしている|アンタップしている)(.*?)が(\d+)(?:体|つ)(以上|以下)$/))) return { zone: "battle", w: x[2] || "クリーチャー", tapf: /^アンタップ/.test(x[1]) ? "untapped" : "tapped", n: +x[3], op: x[4] };
  // 相手の盤面（対戦では相手の盤面で確かめる。一人回しでは満たすものとして扱う）
  if ((x = c.match(/^相手の(墓地|マナゾーン)に(?:カードが)?(\d+)枚(以上|以下)$/))) return { oppZ: ZONE[x[1]], n: +x[2], op: x[3] };
  if ((x = c.match(/^相手の(墓地|マナゾーン)に(.+?)が$/))) return { oppZ: ZONE[x[1]], w: x[2], n: 1, op: "以上" };
  if ((x = c.match(/^相手の(アンタップしている|タップしている)?クリーチャーが(\d+)体(以上|以下)$/))) return { oppZ: "battle", tapf: x[1] ? (/^アンタップ/.test(x[1]) ? "untapped" : "tapped") : null, n: +x[2], op: x[3] };
  if ((x = c.match(/^相手の(アンタップしている|タップしている)?クリーチャーが$/))) return { oppZ: "battle", tapf: x[1] ? (/^アンタップ/.test(x[1]) ? "untapped" : "tapped") : null, n: 1, op: "以上" };
  if ((x = condOppH0(c))) return x; // 担当 opphand0：相手の墓地のクリーチャーの数・山札・手札がなければ など（src/fx/opphand0.js）
  return null;
}
let gid = 0;
// 「マナ武装2:」「革命2−」「<鬼タイム>」など、条件の前に付く能力名
const COND_PREFIX = /^(?:<[^>]+>\s*)?[^:：−、。]{1,14}?\s*[:：−]\s*/;

// 相手のカードを動かす効果：{ k: "oact", who: "me"（自分が選ぶ）|"opp"（相手が選ぶ）|"all"|"rand", zone, n, upTo, may, to, bottom, brk, f, tapf, cond }
const OV = "(破壊|超次元ゾーンに置|手札に戻|手札に加え|マナゾーンに(?:タップして)?置|墓地に置|捨て|山札の(?:一番)?下に置|山札の(?:一番)?上に置|シールド化|シールドゾーンに置|タップ|アンタップ|ブレイク)(?:する|す|く|える|る|させる|してもよい|てもよい|いてもよい|えてもよい)?";
const oDest = (v) => {
  if (/^超次元ゾーン/.test(v)) return { to: "hyper" }; // 「持ち主の超次元ゾーンに置く」（怒流牙忍法 次元隠しの術など。照合4）
  if (/破壊|墓地|捨て/.test(v)) return { to: "grave" };
  if (/手札/.test(v)) return { to: "hand" };
  if (/マナ/.test(v)) return { to: "mana" };
  if (/山札の(?:一番)?下/.test(v)) return { to: "deck", bottom: true };
  if (/山札の(?:一番)?上/.test(v)) return { to: "deck" }; // 担当 常在2：「一番上」も
  if (/シールド/.test(v)) return { to: "shield" };
  if (/^アンタップ/.test(v)) return { to: "untap" };
  if (/^タップ/.test(v)) return { to: "tap" };
  if (/ブレイク/.test(v)) return { to: "hand", brk: true };
  return null;
};
const oFilter = (w0, kind) => {
  let w = w0 || "";
  let tapf = null;
  if (/アンタップしている|タップしていない|タップされていない/.test(w)) tapf = "untapped";
  else if (/タップしている|タップされている/.test(w)) tapf = "tapped";
  w = w.replace(/(?:アンタップしている|タップしていない|タップされていない|タップしている|タップされている)/, "").replace(/^、/, "");
  const f = kind === "クリーチャー" ? parseFilter(w + "クリーチャー") : kind === "エレメント" ? (w ? parseFilter(w + "カード") : {}) : w ? parseFilter(w) : {}; // 担当 qa3：エレメントはクリーチャー以外（タマシードなど）も（公式Q&A 2023.7.21 悪魔右機 フリル）
  return { f, tapf, cond: (w0 || "") + (kind === "シールド" ? "" : kind) };
};
const OZ = { クリーチャー: "battle", エレメント: "battle", シールド: "shield", 手札: "hand", マナゾーンのカード: "mana" };
// 担当 全カード自動化1：「各プレイヤーは〜」の相手のぶん。「相手は自身の〜」に読みかえて、相手の画面で自動で処理できる形にする（読めなければこれまでどおり相手に頼む）
// 担当 常在2：「各プレイヤーは〜」の相手のぶんを自動の手順にできれば返す（できなければ null）。src/fx/c.js から使う
export function eachOppSteps(s) {
  try {
    const x = eachOppAll1(String(s).replace(/^(?:その後、|そうした場合、|そうしたら、)/, ""), s, {});
    return x && x.length && x.every((y) => y.k !== "opp" && y.k !== "manual" && !(y.k === "note" && y.memo) && !y.may && !y.h3may) ? x : null; // 「〜してもよい」は相手が決めるので頼むまま
  } catch {
    return null;
  }
}
function eachOppAll1(s, s0, ctx) {
  const t = s.replace(/^各プレイヤーは、?(?:それぞれ)?/, "相手は").replace(/(自分自身|自分|自身)の/g, "自身の").replace(/それぞれの/g, "持ち主の");
  const oa = parseOppAct(t);
  if (oa && oa.who !== "me") return [{ ...oa, text: `相手も同じく：${s0}` }];
  const h = oppActH3(t, t, ctx, parseSentence);
  if (h && h.length && h.every((x) => x.k !== "manual" && x.k !== "opp" && !(x.k === "note" && x.memo))) return h.map((x) => (x.k === "oact" ? { ...x, text: `相手も同じく：${s0}` } : x));
  return [{ k: "opp", text: `相手も同じく：${s0}` }];
}
function parseOppAct(s) {
  let m;
  // 「〜を1体破壊し、その後、〜1枚につき、〜」のように2つの文がまざったものは読まない（文を分けて読む）
  if (/その後、|につき、/.test(s)) return null;
  s = normOppAll1(s); // 担当 全カード自動化1：言い回しのゆれをそろえる（src/fx/oall1.js）
  // 担当 murdan：「相手の手札を見てクリーチャーを1体選び、捨てさせる」（マーダン＝ロウ）は手札から選ぶ（「体」でもバトルゾーンではない）
  if ((m = s.match(/^相手の手札を見て、?(?:その中から、?)?(.*?)を?(\d+)(?:枚|体)(まで)?選び、捨てさせる。?$/))) return { k: "oact", who: "me", zone: "hand", look: true, n: +m[2], upTo: !!m[3], to: "grave", f: parseFilter(m[1]), cond: m[1] || "", text: s.replace(/。$/, "") };
  // 「自分の手札の枚数以下のコストを持つ相手のクリーチャー」：コストの条件を「相手の」のあとへ。「すべて、持ち主の」の読点は取る
  s = s.replace(/^((?:自分の)?(?:手札|選ばれたカード)の(?:枚)?数以下のコストを持つ)相手の/, "相手の$1").replace(/をすべて、(?=持ち主の|破壊|手札|マナ|墓地|山札)/, "をすべて");
  // 「相手のタップしているクリーチャーを好きな数選び、〜してもよい」
  s = s.replace(/を好きな数(選び、|選んで|、)/, "を99体まで$1");
  const may = mayOf(s);
  // 自分が選ぶ：「相手のコスト5以下のクリーチャーを1体選び、破壊する」「相手のシールドを1つ選び、墓地に置く」
  if ((m = s.match(new RegExp(`^(?:バトルゾーンにある)?相手の(.*?)(クリーチャー|エレメント|シールド)を(\\d+)(?:体|つ|枚)(まで)?(?:選び、|、|選んで)?(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[5]);
    if (d) return { k: "oact", who: "me", zone: OZ[m[2]], n: +m[3], upTo: !!m[4], may, ...d, ...oFilter(m[1], m[2]) };
  }
  if ((m = s.match(new RegExp(`^相手は、?自身の(手札|シールド|クリーチャー)をすべて(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[2]);
    if (d) return { k: "oact", who: "all", zone: OZ[m[1]], n: 99, may, ...d, f: {}, tapf: null, cond: "" };
  }
  if ((m = s.match(new RegExp(`^(?:バトルゾーンにある)?相手の(.*?)(クリーチャー|エレメント|シールド)をすべて(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[3]);
    if (d) return { k: "oact", who: "all", zone: OZ[m[2]], n: 99, may, ...d, ...oFilter(m[1], m[2]) };
  }
  // 「バトルゾーンにある相手のコスト3以下のカードを1枚選び、破壊する」（ボルシャック・スーパーヒーロー／超英雄タイム）：クリーチャー以外のカードも選べる 担当 qa3
  if ((m = s.match(new RegExp(`^バトルゾーンにある相手の(.*?)カードを(\\d+)枚(まで)?選び、(?:持ち主の)?${OV}。?$`))) && !/自分/.test(m[1]) && !/クリーチャー(?!では)/.test(m[1])) {
    const d = oDest(m[4]);
    const f1 = m[1] ? parseFilter(m[1].replace(/^、/, "") + "カード") : {};
    if (d && !d.brk && !f1.loose && !/か、|マナゾーン|手札|墓地/.test(m[1])) return { k: "oact", who: "me", zone: "battle", n: +m[2], upTo: !!m[3], may, ...d, f: m[1] ? parseFilter(m[1].replace(/^、/, "") + "カード") : {}, tapf: null, cond: m[1].replace(/^、/, "") + "カード" };
  }
  // 「バトルゾーンにある相手のコスト5以下のカードをすべて、持ち主の手札に戻す」（テック団の波壊Go!）：クリーチャー以外（タマシード・フィールドなど）も含めて動かす（公式Q&A 2026.12 照合3）
  if ((m = s.match(new RegExp(`^バトルゾーンにある相手の(.*?)カードをすべて(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[2]);
    if (d && !d.brk && !/クリーチャー|自分/.test(m[1])) return { k: "oact", who: "all", zone: "battle", n: 99, may, ...d, f: m[1] ? parseFilter(m[1].replace(/^、/, "") + "カード") : {}, tapf: null, cond: m[1].replace(/^、/, "") + "カード" };
  }
  // 担当 frev：「このクリーチャーよりパワーが小さい相手のクリーチャーをすべて持ち主のマナゾーンに置く」（百族の団長 プチョヘンザ斧のファイナル革命）
  if ((m = s.match(new RegExp(`^このクリーチャーよりパワーが小さい相手のクリーチャーをすべて(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[1]);
    if (d && !d.brk) return { k: "oact", who: "all", zone: "battle", n: 99, may: false, ...d, f: { type: "クリーチャー", dyn: { key: "pmax", srcPower: true, add: -1 } }, tapf: null, cond: "このクリーチャーよりパワーが小さいクリーチャー", text: s.replace(/。$/, "") };
  }
  // 「相手はこのクリーチャーよりパワーが小さい自身のクリーチャーをすべて、シャッフルして山札の下に置く」（SSS級侵略 カリスマゾーン）担当 qa3
  if (/^相手は、?このクリーチャーよりパワーが小さい自身のクリーチャーをすべて、?シャッフルして(?:持ち主の)?山札の(?:一番)?下に置く。?$/.test(s))
    return { k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "deck", bottom: true, f: { type: "クリーチャー", dyn: { key: "pmax", srcPower: true, add: -1 } }, tapf: null, cond: "このクリーチャーよりパワーが小さいクリーチャー" };
  // 「その捨てたカードよりコストが小さい相手のエレメントを1つ選び、破壊する」（メタルカオスクラッパー・ドラゴン・オンセン・ガロウズ）：捨てたカードのコスト-1以下 担当 qa3
  {
    const mq = s.match(/^(そうしたら、|その後、)?(?:その|こうして)(?:捨てた)?カードよりコストが小さい相手の(クリーチャー|エレメント)を(?:1体|1つ)選び、破壊(する|してもよい)。?$/);
    if (mq) return { k: "oact", who: "me", zone: "battle", n: 1, upTo: mq[3] !== "する", may: mq[3] !== "する", to: "grave", f: { ...(mq[2] === "クリーチャー" ? { type: "クリーチャー" } : {}), dyn: { key: "max", cnt: ["movedCost"], add: -1 } }, tapf: null, cond: `${/捨てた/.test(s) ? "捨てたカード" : "そのカード"}よりコストが小さい${mq[2]}`, ...(mq[1] === "そうしたら、" ? { ifPrev: true } : {}) };
  }
  // 担当 常在2：「バトルした相手のクリーチャーを持ち主の〜に置く」→ 選べるのはバトルした相手（攻撃してきたクリーチャー・攻撃したクリーチャー）だけ
  if ((m = s.match(new RegExp(`^バトルした相手のクリーチャーを(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[1]);
    if (d && !d.brk) return { k: "oact", who: "me", zone: "battle", n: 1, upTo: true, may: false, ...d, f: { type: "クリーチャー" }, tapf: null, foe: true, cond: "バトルした相手のクリーチャー", text: s.replace(/。$/, "") };
  }
  // 「相手は自身の山札の上から1枚を墓地に置く」：相手の山札の上から（相手の画面で動く）
  // 担当 常在2：「1枚目を」「裏向きのまま、新しいシールドとして（それぞれの）シールドゾーンに置く」「それぞれのマナゾーンに」もそろえる
  s = s.replace(/^(相手は、?自身の山札の上から\d+枚)目を、?/, "$1を").replace(/を裏向きのまま、?新しいシールドとして(?:それぞれの|自身の|持ち主の)?シールドゾーンに置/, "をシールドゾーンに置").replace(/を、?(?:それぞれの|自身の|持ち主の)(マナゾーン|墓地)/, "を$1");
  if ((m = s.match(new RegExp(`^相手は、?自身の山札の上から(\\d+)枚を${OV}。?$`)))) {
    const d = oDest(m[2]);
    if (d && !d.brk && d.to !== "tap" && d.to !== "untap") return { k: "oact", who: "top", zone: "deck", n: +m[1], may, ...d, f: {}, tapf: null, cond: "山札の上のカード", text: s.replace(/。$/, "") };
  }
  // 担当 常在2：「（そうしたら、）その表向きにしたカードと同じコストの相手のクリーチャーを1体選び、持ち主の手札に戻す」（五番龍 レイクポーチャー ParZero）
  if ((m = s.match(/^(そうしたら、|そうした場合、)?その(?:表向きにした|見せた)カードと同じコストの相手のクリーチャーを(\d+)体選び、持ち主の(手札に戻す|墓地に置く|マナゾーンに置く)。?$/))) return { k: "oact", who: "me", zone: "battle", n: +m[2], upTo: false, may: false, ...oDest(m[3]), f: { type: "クリーチャー", dyn: { key: "eq", cnt: ["movedCost"] } }, tapf: null, cond: "そのカードと同じコストのクリーチャー", text: s.replace(/。$/, ""), ...(m[1] ? { ifPrev: true } : {}) };
  // 担当 常在2：「相手のクリーチャーは、次の相手のターンのはじめにアンタップしない」（すべて：to frz）・「相手のマナゾーンにあるカードをすべてタップする」
  if ((m = s.match(/^相手のタップされているクリーチャーを(\d+)体選び、次の相手のターンのはじめにアンタップさせない。?$/))) return { k: "oact", who: "me", zone: "battle", n: +m[1], upTo: false, may: false, to: "frz", f: { type: "クリーチャー" }, tapf: "tapped", cond: "タップされているクリーチャー", text: s.replace(/。$/, "") };
  if ((m = s.match(/^相手の(?:パワー(\d+)以下の)?クリーチャーは(?:すべて)?、?次の相手のターンのはじめにアンタップしない。?$/))) return { k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: "frz", f: { type: "クリーチャー", ...(m[1] ? { pmax: +m[1] } : {}) }, tapf: null, cond: m[1] ? `パワー${m[1]}以下のクリーチャー` : "クリーチャー", text: s.replace(/。$/, "") };
  if ((m = s.match(/^相手のマナゾーン(?:にある|の)カードをすべてタップ(する|し、次の相手のターンのはじめにアンタップしない)。?$/))) return { k: "oact", who: "all", zone: "mana", n: 99, upTo: false, may: false, to: "tap", f: {}, tapf: null, cond: "マナゾーンのカード", text: s.replace(/。$/, ""), ...(m[1] !== "する" ? { frz: true } : {}) };
  // 担当 常在2：「相手は（相手も）カードをN枚引く」→ 相手の山札の上からN枚を手札へ（相手の画面で動く）
  if ((m = s.match(/^相手[はも]、?カードを(\d+)枚引く。?$/))) return { k: "oact", who: "opp", special: "h3", zone: "battle", n: 0, to: "h3", may: false, steps: [{ k: "draw", n: +m[1], may: false, upTo: false }], f: {}, tapf: null, cond: "", text: s.replace(/。$/, ""), h3may: false };
  // 相手が選ぶ：「相手は自身のクリーチャーを1体選び、破壊する」「相手は自身の手札を1枚選び、捨てる」
  // 「相手は自分自身の〜」「相手はバトルゾーンにある自身の〜」も同じ（担当 不具合さがし2）
  if ((m = s.match(new RegExp(`^相手は、?(?:バトルゾーンにある)?(?:自分)?自身の(.*?)(クリーチャー|エレメント|シールド|手札|マナゾーンのカード)(?:を|から)(\\d+)(?:体|つ|枚)(まで)?(?:選び、|、|選んで)?(?:持ち主の)?${OV}。?$`)))) { // 「自身の手札から7枚選び、捨てる」も（ニコル・ボーラス。照合4）
    const d = oDest(m[5]);
    if (d) return { k: "oact", who: "opp", zone: OZ[m[2]], n: +m[3], upTo: !!m[4], may, ...d, ...oFilter(m[1], m[2]) };
  }
  // 「相手は自分自身のマナゾーンからカードを1枚選び、墓地に置く」（担当 不具合さがし2）
  if ((m = s.match(new RegExp(`^相手は、?(?:自分)?自身のマナゾーンからカードを(\\d+)枚(まで)?選(?:び、|んで)(?:持ち主の)?${OV}。?$`)))) {
    const d = oDest(m[3]);
    if (d && d.to !== "tap" && d.to !== "untap") return { k: "oact", who: "opp", zone: "mana", n: +m[1], upTo: !!m[2], may, ...d, f: {}, tapf: null, cond: "カード" };
  }
  // 「その捨てたカードと同じコストの相手のクリーチャーを1体選び、破壊する」（ハンプティ・ルピア）：直前に相手の手札から捨てさせたカードのコスト
  if ((m = s.match(/^(?:その後、)?その捨てたカードと同じコストの相手のクリーチャーを(\d+)体選び、(?:持ち主の)?(破壊|手札に戻)(?:する|す)。?$/))) return { k: "oact", who: "me", zone: "battle", n: +m[1], upTo: false, may: false, to: m[2] === "破壊" ? "grave" : "hand", f: { type: "クリーチャー" }, sameCost: true, tapf: null, cond: "同じコストのクリーチャー", text: s.replace(/。$/, "") };
  // 「相手の手札を見て、その中から呪文を1枚選び、捨てさせる」：対戦では相手の手札を見て自分で選ぶ
  if ((m = s.match(/^相手の手札を見て、?(?:その中から、?)?(.*?)を?(\d+)(?:枚|体)(まで)?選び、捨てさせる。?$/))) return { k: "oact", who: "me", zone: "hand", look: true, n: +m[2], upTo: !!m[3], to: "grave", f: parseFilter(m[1]), cond: m[1] || "", text: s.replace(/。$/, "") };
  // 「相手の手札を見る」
  if (/^相手の手札を見る。?$/.test(s)) return { k: "oact", who: "me", zone: "hand", look: true, view: true, n: 0, to: "grave", f: {}, cond: "", text: "相手の手札を見る" };
  // 「相手の手札を見ないで1枚選び、捨てさせる」
  if ((m = s.match(/^相手の手札を(?:見ないで)?(\d+)枚(?:見ないで)?選び、捨てさせる。?$/))) return { k: "oact", who: "rand", zone: "hand", n: +m[1], to: "grave", f: {}, cond: "" };
  return null;
}

// 1文を手順にする。ctx.src は直前の「見る」の対象（look / deck）
const BORROW = /(?:「このクリーチャーが(?:バトルゾーンに)?出た時」で始まる|出た時にトリガーする|出ることによってトリガーする)能力を(?:1つ)?使(?:う|ってもよい)/;
// 「このターン、〜」「次の自分のターンのはじめまで、〜」のように、いつまで続くかが書いてある効果をカードに付ける
// until: turn＝このターン / oppstart＝次の相手のターンのはじめまで / mystart＝次の自分のターンのはじめまで / oppend・myend＝次の相手／自分のターンの終わりまで
const UNTIL = [
  [/^(?:このターン|そのターン)、/, "turn"],
  [/^次の相手のターンのはじめまで、/, "oppstart"],
  [/^次の自分のターンのはじめまで、/, "mystart"],
  [/^次の相手のターンの終わりまで、/, "oppend"],
  [/^次の自分のターンの終わりまで、/, "myend"],
  [/^次の相手のターン中、|^次のターン、/, "oppend"],
];
// プレイヤーの行動の制限（「相手は呪文を唱えられない」「相手は各ターン、クリーチャーを2体までしか出せない」など）
// → { who: "opp"|"me"|"both", text } か null。コストの軽減・特定のクリーチャーが対象の効果・クリーチャーが得る強み（ブロックされない）は含めない
const RX_ACT = /(?:墓地に置くことはできない|カードを置けない|出せない|出すことはできない|出すことができない|召喚することができない|召喚できない|召喚することはできない|唱えられない|唱えることはできない|使えない|使うことはできない|引けない|置けない|加えられない|攻撃できない|ブロックできない|攻撃もブロックもできない|アンタップしない|(?:しか|以外は)[^、。]*(?:出せない|唱えられない|召喚できない|使えない|できない)|までしか[^、。]*(?:出せない|唱えられない|召喚できない))/;
const ZN_RX = "(?:墓地|マナゾーン|シールドゾーン|山札|超次元ゾーン)";
function zoneBanNorm(l) {
  return l
    .replace(/^相手の(?:クリーチャー|エレメント)は、?相手の手札以外から出ない$/, "相手は手札以外からクリーチャーを出せない")
    .replace(/^相手は、?呪文またはフィールドを実行できない$/, "相手は呪文を唱えられない") // 担当 常在2：古代楽園モアイランド（フィールドは見ていない）
    .replace(/^相手の(?:クリーチャー|エレメント)は、?実行以外の方法で出ない$/, "相手は召喚以外の方法でクリーチャーを出せない") // 担当 常在2：暴龍のT ミリオンベジータ
    .replace(/^相手の(?:クリーチャー|エレメント)は、?相手の手札または山札以外から出ない$/, "相手は手札と山札以外からクリーチャーを出せない")
    .replace(/^(?:すべてのプレイヤー|各プレイヤー|プレイヤー)は、?手札からしかクリーチャーを出せない$/, "各プレイヤーは手札以外からクリーチャーを出せない")
    .replace(new RegExp(`^クリーチャーを、?(${ZN_RX}(?:と${ZN_RX})*)からバトルゾーンに出せない$`), "各プレイヤーは$1からクリーチャーを出せない");
}
export function restrictionOf(line) {
  const l = String(line || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "").replace(/する事/g, "すること").replace(/(攻撃|ブロック)することが?できない$/, "$1できない").replace(/^(パワー\d+(?:以上|以下)の)相手の(クリーチャー)/, "相手の$1$2").replace(/^すべてのプレイヤーは、?/, "各プレイヤーは").replace(/召喚したり、/, "召喚できず、").replace(/^(相手|自分)は、?GR召喚(?:できない|することはできない)$/, "$1は超GRからクリーチャーを出せない").replace(/^(相手|自分)は、?自身の手札または山札以外からカードを実行できない$/, "$1は手札と山札以外からクリーチャーを出せず、手札と山札以外から呪文を唱えられない").replace(/^誰も、?(?=.*(?:召喚|唱え|出せ|出す))/, "各プレイヤーは").replace(/^各プレイヤーは自身のターン中、/, "各プレイヤーは、自身のターン中、").replace(/^(相手|自分)は、?自身のターンに(?=\d+体しか)/, "$1は").replace(/^(墓地から呪文を|呪文を墓地から)唱え(られない|ることはできない|ることができない)$/, "各プレイヤーは$1唱え$2").replace(/^相手の呪文を唱えるコストは、?無限のマナを必要とする$/, "相手はコストを支払って呪文を唱えられない"); // 担当 常在2：言い回しをそろえる（無限のマナ＝コストを支払っては唱えられない。S・トリガーなどコストを支払わないものは唱えられる）
  // 担当 常在2：出すゾーンの制限（「相手のクリーチャーは、相手の手札以外から出ない」「クリーチャーを、墓地からバトルゾーンに出せない」）
  {
    const zl = zoneBanNorm(l);
    if (zl !== l) return restrictionOf(zl);
  }
  // 担当 常在2：「このクリーチャーがタップしていれば、〜」（条件はカードのタップ。SoloPlay の restrictionsOf が決める）
  {
    const tm = l.match(/^(このクリーチャーが(?:タップ(?:し|され)てい(?:れば|なければ)|アンタップしていれば))、(.+)$/);
    if (tm && !/このクリーチャー|このカード/.test(tm[2])) {
      const r = restrictionOf(tm[2]);
      if (r) return { ...r, text: l, cond: tm[1] };
    }
  }
  if (!l || /少なく|軽減|ただし|S・トリガー」は使えない|^そのクリーチャー|^それ|[^、]+を\d+体(?:まで)?選|無効|このクリーチャー|このカード/.test(l)) return null;
  if (/時、|たび、/.test(l)) return null;
  // 「〜なら、相手は〜できない」：条件つき（条件は読めないので、確かめて使う印を付ける）
  const cm = l.match(/^(.{2,60}?)(?:であれば|あれば|なければ|ならば|なら|場合)、(.*)$/);
  if (cm) {
    const r = restrictionOf(cm[2]);
    return r && /^(?:相手|各プレイヤー|プレイヤー|すべてのプレイヤー|誰も)/.test(cm[2]) ? { ...r, text: l, cond: cm[1] } : null;
  }
  let m = l.match(/^(相手|自分|各プレイヤー|プレイヤー)は、?(.*)$/);
  if (m && RX_ACT.test(m[2])) return { who: m[1] === "相手" ? "opp" : m[1] === "自分" ? "me" : "both", text: l };
  m = l.match(/^(相手|自分)の(?!他の)([^、]{0,30}?)(?:は|が)、?(.*)$/);
  if (m && /クリーチャー|呪文|カード|ジョーカーズ|エグザイル/.test(m[2]) && !(m[1] === "自分" && /相手の/.test(m[2])) && RX_ACT.test(m[3]) && !/ブロックされない|攻撃されない|選ばれない/.test(m[3])) return { who: m[1] === "相手" ? "opp" : "me", text: l };
  m = l.match(/^自分の他の(.*?)(?:は|が)、?(.*)$/);
  if (m && /出せない|出すことはできない|召喚できない/.test(m[2])) return { who: "me", text: l };
  // 担当 silent：「相手のドラゴンは攻撃できない」（種族だけ）・「パワー3000以上のクリーチャーは攻撃できない」（どちらのプレイヤーのも）
  m = l.match(/^(相手の)?((?:パワー\d+(?:以上|以下)の)?[ァ-ヶー・]{2,16}|パワー\d+(?:以上|以下)のクリーチャー)は、?(攻撃できない|ブロックできない|攻撃もブロックもできない)$/);
  if (m && !/^(?:クリーチャー|カード|エレメント)$/.test(m[2])) return { who: m[1] ? "opp" : "both", text: l };
  return null;
}
// カードの常在効果としてのプレイヤーの制限（誘発型・起動型でないもの）
const rsCache = new Map();
export function playerRestrictions(card) {
  if (!card || !card.e) return [];
  if (rsCache.has(card.e)) return rsCache.get(card.e);
  const out = [];
  cleanText(card.e)
    .split("\n")
    .forEach((l) =>
      l
        .replace(/^\s*[■●]\s*/, "")
        .replace(/^[^:：、。]{1,16}[:：]\s*/, "")
        .split("。")
        .forEach((x) => {
          const r = restrictionOf(x) || restrictionS2(x); // 担当 s2：「各ターン、相手は〜」「誰も〜」など
          if (r) out.push(r);
        })
    );
  rsCache.set(card.e, out);
  return out;
}

function parseGrant(s) {
  for (const [re, until] of UNTIL) {
    const m = s.match(re);
    if (!m) continue;
    const body = s.slice(m[0].length);
    const rr = restrictionOf(body);
    if (rr) return { k: "restrict", who: rr.who, until, text: s.replace(/。$/, "") };
    let target = null;
    let f = null;
    let mm;
    if (/^このクリーチャー(?:は|の|に)/.test(body)) target = "self";
    else if (/^(?:そのクリーチャー|それ)(?:は|の|に)/.test(body)) target = "last";
    else if ((mm = body.match(/^(?:バトルゾーンにある)?自分の(他の)?(.*?)クリーチャー(?:すべて)?(?:は|に|のパワー)/))) {
      if (/墓地|マナ|手札|シールド|山札|にある|につき|相手/.test(mm[2])) return null;
      target = mm[1] ? "others" : "all";
      f = mm[2] ? parseFilter(mm[2] + "クリーチャー") : {};
    }
    if (!target || /につき/.test(body) || /相手のクリーチャー(?:すべて)?の/.test(body)) return null;
    const pm = body.match(/パワー(?:を|は)([+\-−]\d+)/);
    const power = pm ? +pm[1].replace("−", "-") : 0;
    const kws = [];
    if (/与え(?:る|、|て)|得(?:る|、|て)/.test(body)) {
      for (const q of body.matchAll(/「([^」]+)」/g)) kws.push(q[1].replace(/\s+/g, ""));
      if (!kws.length) GRANT_KW.forEach((k) => body.includes(k) && kws.push(k));
    }
    const bm = body.match(/シールドをさらに(\d+)つブレイクする/);
    return { k: "grant", target, f, until, text: s.replace(/。$/, ""), power, kws, bplus: bm ? +bm[1] : 0 };
  }
  return null;
}

// ---------- ふつうの文（キーワード能力ではないもの）の追加の読み方 ----------
// 「〜ければ／〜たら／〜場合／〜ていれば、〜」の条件と、ガチンコ・ジャッジの「自分が勝ったら／負けたら」
const COND_END = /^(.{2,80}?)(ければ|ていたら|ていた場合|ている場合|ていれば|なかったら|なかった場合|ない場合|たら|た場合|る場合|い場合|場合)、(.+)$/;
function parseCondX(s, ctx) {
  let m;
  // ガチンコ・ジャッジ：お互いに山札の上から1枚目を見せ、自分のコストが相手以上なら勝ち（見せたカードは山札の一番下へ）
  if ((m = s.match(/^(?:相手と)?(パワー・)?ガチンコ・ジャッジ(?:を)?(する|してもよい)。?$/))) {
    const g = ++gid;
    const gl = ++gid;
    ctx.gachi = { g, gl };
    return [{ k: "gachi", g, gl, power: !!m[1], may: m[2] === "してもよい", text: `相手と${m[1] ? "パワー・" : ""}ガチンコ・ジャッジする` }];
  }
  if ((m = s.match(/^(?:自分が)?(?:ガチンコ・ジャッジに)?(勝|負け)(?:ったら|った場合|てば|たら|た場合)、(.+)$/))) {
    const rest = parseSentence2(m[2], ctx);
    if (!rest.length || rest.some((x) => x.k === "manual")) return null;
    if (ctx.gachi) return rest.map((x) => ({ ...x, gg: m[1] === "勝" ? ctx.gachi.g : ctx.gachi.gl }));
    const g = ++gid;
    return [{ k: "ask", text: `自分が${m[1] === "勝" ? "勝った" : "負けた"}`, g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
  }
  if (BORROW.test(s)) return null;
  m = s.match(COND_END);
  if (!m || /、/.test(m[1]) || /^(?:次の|この(?:ターン|攻撃)の終わりに|そのターンの終わりに|このターン、|そのターン、)/.test(s) || /(?:なら|ば|たら|場合)、/.test(m[1])) return null;
  let cnd = m[1].replace(COND_PREFIX, "");
  const end = m[2];
  let neg = false;
  if (end === "ければ") {
    if (!/(?:少な|多|大き|小さ)$/.test(cnd)) return null;
    cnd += "い";
  } else if (/^てい/.test(end)) cnd += "てい";
  else if (/^な(?:かった|い)/.test(end)) neg = true;
  else if (/^た/.test(end)) cnd += "た";
  else if (end === "る場合") cnd += "る";
  else if (end === "い場合") cnd += "い";
  else cnd = cnd.replace(/の$/, "");
  const rest = parseSentence2(m[3], ctx);
  if (!rest.length || rest.some((x) => x.k === "manual")) return null;
  const c = parseIf(cnd);
  const g = ++gid;
  const text = m[1].replace(COND_PREFIX, "") + end;
  return [c ? { k: "if", c: { ...c, neg: !!c.neg !== neg }, text, g } : { k: "ask", neg, text, g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
}
// 「〈数えるもの〉1体につき」の数え方 → per（runStep で数える）。読めなければ null
function perOf(w0) {
  let w = String(w0 || "").replace(/^その後、/, "");
  let m;
  if (/^このクリーチャーに含まれるカード$/.test(w)) return "cards";
  if (/^(?:このクリーチャー|この(?:カード|クリーチャー))の下に(?:ある|重ねた)カード$/.test(w)) return "under";
  if (/^(?:自分の)?マナゾーンにある文明$/.test(w)) return "civ";
  if ((m = w.match(/^こうして(?:自分が)?(?:破壊した|捨てた|タップした|アンタップした|マナゾーンに置いた|墓地に置いた|戻した|手札に戻した|シールド化した|表向きにした|見せた|置いた)(.*)$/))) return { moved: true, w: m[1] };
  m = w.match(/^(?:バトルゾーンにある)?自分の、?(?:(マナゾーン|墓地|シールドゾーン)にある)?(他の)?(タップ(?:し|され)ている|アンタップしている)?(.*)$/);
  if (!m) return null;
  let x = m[4].replace(/^、/, "");
  if (/相手|手札|山札|にある|文明/.test(x)) return null;
  const zone = m[1] ? ZONE[m[1]] : "battle";
  const tapf = m[3] ? (/^アンタップ/.test(m[3]) ? "untapped" : "tapped") : null;
  if (zone === "battle" && !/(?:クリーチャー|エレメント|カード|タマシード|クロスギア|フィールド)$/.test(x)) x += "クリーチャー";
  const f = parseFilter(x);
  if (f.loose) return null;
  return { zone, f, w: x, tapf, other: !!m[2] };
}
// 唱えた後の置き場所（墓地のかわりに）：{ to, bottom, shuffle, up } か null
function spellDest(r) {
  if (/山札に加えてシャッフル/.test(r)) return { to: "deck", shuffle: true };
  if (/超次元ゾーンに置/.test(r)) return { to: "hyper" };
  if (/シールド化|シールドゾーンに置/.test(r)) return { to: "shield", up: /表向き/.test(r) };
  if (/手札に(?:戻|加え)/.test(r)) return { to: "hand" };
  if (/山札の(?:一番)?下に置/.test(r)) return { to: "deck", bottom: true };
  if (/山札の(?:一番)?上に置/.test(r)) return { to: "deck" };
  if (/マナゾーンに置/.test(r)) return { to: "mana", tap: /タップして/.test(r) };
  if (/^(?:バトルゾーンに)?出す/.test(r)) return { to: "battle" };
  return null;
}
// 動かす先（選ぶ手順の to）
function destX(r) {
  r = String(r || "").replace(/^、/, "");
  if (/、/.test(r) || !/(?:する|す|く|る|える|てもよい|いてもよい|してもよい|えてもよい)。?$/.test(r)) return null;
  if (/コストを支払わずに(?:唱え|召喚|使|実行)|^(?:唱え|召喚|使|実行)/.test(r)) return { to: "cast" };
  if (/山札に加えてシャッフル/.test(r)) return { to: "deck", shuffle: true };
  if (/超次元ゾーンに置/.test(r)) return { to: "hyper" };
  if (/(?:このクリーチャー|このカード)の下に(?:置|重ね)/.test(r)) return { to: "under" };
  if (/^(アンタップ|タップ)(?:する|してもよい)。?$/.test(r)) return { to: /^アンタップ/.test(r) ? "untap" : "tap" };
  const to = destOf(r) || (/墓地へ置/.test(r) ? "grave" : null);
  if (!to) return null;
  return { to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", tap: /タップして/.test(r), up: to === "shield" && /表向き/.test(r) };
}
const ZONES_RE = "(?:手札|墓地|マナゾーン|山札|シールドゾーン)(?:(?:、|または|か|、または)(?:自分の)?(?:手札|墓地|マナゾーン|シールドゾーン))*";
const zonesOf = (t) => [...String(t).matchAll(/手札|墓地|マナゾーン|山札|シールドゾーン/g)].map((x) => ZONE[x[0]]);
const NUMOF = (w) => (/^(?:好きな数|好きな枚数|すべて)$/.test(w) ? 99 : +w);
// pick の手順を作る（from は1〜3ゾーン）
function mkPick(zs, n, upTo, may, d, cond, extra = {}) {
  const f = parseFilter(cond);
  const st = { k: "pick", from: zs[0], ...(zs[1] ? { from2: zs[1] } : {}), ...(zs[2] ? { from3: zs[2] } : {}), n, upTo: !!upTo || n >= 99, may: !!may, to: d.to, bottom: !!d.bottom, tap: !!d.tap, ...(d.up ? { up: true } : {}), f, cond: cond || "", ...extra };
  return d.shuffle ? [st, { k: "shuffle" }] : [st];
}
function parseExtra(s, s0, ctx) {
  let m;
  const may = /てもよい|でもよい/.test(s);
  // 唱えた後、墓地に置くかわりに〜（この呪文／その呪文・それ＝こうして唱えた呪文）
  if ((m = s.match(/^(?:(この呪文|その呪文|それ|こうして唱えた呪文)(?:は|を)?、?)?(?:自分の手札から)?唱えた後(?:で)?、?(その呪文を)?(?:自分の)?墓地(?:に置く|の)かわりに、?(?:自分の)?(.+?)(てもよい)?。?$/))) {
    const d = spellDest(m[3]);
    // 主語のない「唱えた後、墓地に置くかわりに〜」が、墓地などから呪文を唱える手順のすぐ後なら、その唱えた呪文のこと（目的不明の作戦。公式Q&A：唱えた呪文が山札の下へ）
    const prevCast = !m[1] && !m[2] && ctx && Array.isArray(ctx.steps) && ctx.steps.length > 0 && (ctx.steps[ctx.steps.length - 1].k === "pick" && ctx.steps[ctx.steps.length - 1].to === "cast");
    if (d) return [{ k: "spellto", ...d, target: (m[1] && m[1] !== "この呪文") || m[2] || prevCast ? "it" : "self", may: !!m[4], text: s.replace(/。$/, "") }];
  }
  if ((m = s.match(/^(?:その後、)?(?:その呪文|それ)を(?:好きな順序で)?(?:自分の)?(山札の(?:一番)?下に置|持ち主の墓地に置|手札に戻|山札の(?:一番)?上に置)(?:く|す)。?$/))) {
    const d = spellDest(m[1]) || { to: "grave" };
    return [{ k: "spellto", ...d, target: "it", now: true, text: s.replace(/。$/, "") }];
  }
  // 「このクリーチャーが出た時、自分のマナゾーンに置いてもよい」（無双竜鬼ミツルギブースト）：何を置くか書いていなければ、このクリーチャー自身
  if (!(ctx && ctx.src === "look") && (m = s.match(/^(?:自分の)?マナゾーンに(タップして)?置(?:く|いてもよい)。?$/))) return [{ k: "self", to: "mana", bottom: false, tap: !!m[1], may }];
  // このクリーチャー自身を動かす
  if ((m = s.match(/^このクリーチャーを(?:自分の)?(?:(墓地|マナゾーン|手札|シールドゾーン)から)?、?(?:自分の)?(タップして)?(マナゾーンに(?:タップして)?置|手札に(?:戻|加え)|超次元ゾーンに置|墓地に置|山札の(?:一番)?(?:上|下)に置|(?:バトルゾーンに)?出|破壊)(?:く|す|る|いてもよい|してもよい|えてもよい|てもよい)。?$/))) {
    const d = destX(m[3]);
    if (d) return [{ k: "self", to: d.to === "under" ? "battle" : d.to, bottom: !!d.bottom, tap: !!(m[2] || d.tap), may }];
  }
  // このクリーチャーは自分のシールドをNつ（すべて）ブレイクする
  if ((m = s.match(/^(?:自分は、?)?(?:このクリーチャーは、?)?自分のシールドを(\d+|すべて)(?:つ|枚)?ブレイク(?:する|してもよい)。?$/))) {
    if (m[1] === "すべて") return [{ k: "all", from: "shield", to: "hand", brk: true, may, f: {} }];
    return [{ k: "pick", from: "shield", n: +m[1], may, to: "hand", brk: true, f: {}, cond: "" }];
  }
  // 「このクリーチャーの下にあるカード1枚につき、〜を1体選び、〜する」：下のカードの枚数だけ選ぶ（《無限龍ファタル・スパイラル》など）
  if ((m = s.match(/^この(?:クリーチャー|カード)の下に(?:ある|重ねた|重ねてある)カード1枚につき、(.+)$/))) {
    const r = parseSentence2(m[1], ctx);
    if (Array.isArray(r) && r.length === 1 && r[0].k === "pick" && r[0].n === 1 && !r[0].dynN) return [{ ...r[0], dynN: "under", upTo: !!(r[0].upTo || r[0].may), cond: `${r[0].cond || ""}（下のカード1枚につき1つ）` }];
    return [{ k: "manual", text: s }];
  }
  // このクリーチャーの下にあるカードを動かす
  if ((m = s.match(/^この(?:クリーチャー|カード)の下に(?:ある|重ねた|重ねてある|の?ある)、?(.*?)を、?(\d+|好きな数|好きな枚数|すべて)(?:枚|体|つ)?(まで)?、?(?:見ないで)?(?:選び|選んで)?、?(?:自分の)?(.+)$/))) {
    const d = /につき|その後|[しきえり]、/.test(m[1]) ? null : destX(m[4]); // 「下にあるカード1枚につき、〜を選ぶ」は下のカードを動かす文ではない
    const w = m[1].replace(/^カード$/, "");
    if (d && d.to !== "under" && d.to !== "cast") return mkPick(["under"], NUMOF(m[2]), m[3], may || !!m[3], d, w, { host: "self" });
  }
  // 自分の手札：表向き／裏向きでシールド化、好きな数捨てる・マナに置くなど
  if ((m = s.match(/^自分の手札(?:から)?(.*?)を、?(\d+|好きな数|好きな枚数)(?:枚)?(まで)?、?(表向き(?:で|にして|のまま)|裏向き(?:で|のまま|にして))、?(?:新しいシールドとして)?(?:シールド化|(?:自分の)?シールドゾーンに(?:置|加え))(?:する|く|る|してもよい|いてもよい|えてもよい)。?$/)))
    return mkPick(["hand"], NUMOF(m[2]), m[3], may || !!m[3], { to: "shield", up: /^表向き/.test(m[4]) }, m[1]);
  if ((m = s.match(/^(?:自分の)?手札(?:から)?(.*?)を、?(\d+|好きな数|好きな枚数)(?:枚|体)?(まで)?、?(?:選び、|選んで)?(?:自分の)?(.+)$/)) && !/相手/.test(s)) {
    const d = /^捨て(?:る|てもよい)。?$/.test(m[4]) ? { to: "grave" } : destX(m[4]);
    if (d && d.to !== "battle" && d.to !== "cast" && d.to !== "under") return mkPick(["hand"], NUMOF(m[2]), m[3], may || !!m[3], d, m[1]);
  }
  // 「〈条件〉をN枚、自分の手札またはマナゾーンから〜」「自分の墓地から呪文1枚を手札に戻す」など（ゾーンを2〜3つ書いたものも）
  {
    let a = s.match(new RegExp(`^(.*?)を、?(\\d+|好きな数|好きな枚数|すべて)(?:枚|体|つ)?(まで)?、?(?:コストを支払わずに)?(?:自分の、?)?(${ZONES_RE})から、?(?:選び、)?(?:自分の)?(.+)$`));
    if (a && /その後|につき|。|[しきえり]、/.test(a[1])) a = null; // 前の文・数え方がまざった〈条件〉は読まない（文を分けて読む）
    const b = !a && s.match(new RegExp(`^自分の、?(${ZONES_RE})から、?(.*?)(?:を、?)?(\\d+|好きな数|好きな枚数|すべて)(?:枚|体|つ)?(?:を)?(まで)?、?(?:選び、|選んで)?(?:自分の)?(.+)$`));
    if (a || b) {
      const [cond0, n, upTo, zt, rest] = a ? [a[1], a[2], a[3], a[4], a[5]] : [b[2], b[3], b[4], b[1], b[5]];
      const cond = cond0.replace(/^自分の/, "").replace(/^、/, "").replace(/を探索し、?$/, ""); // 「〜から呪文を探索し、1枚を手札に加える」
      const d = destX(rest) || (/^(?:選ぶ|選んでもよい)。?$/.test(rest) ? null : null);
      if (d && !/相手|プレイヤー/.test(cond)) {
        const zs = zonesOf(zt);
        if (zs.includes("deck")) ctx.needShuffle = true;
        if (n === "すべて" && d.to !== "cast" && d.to !== "under") return [...zs.map((z) => ({ k: "all", from: z, to: d.to, bottom: !!d.bottom, tap: !!d.tap, may, f: parseFilter(cond), cond })), ...(d.shuffle ? [{ k: "shuffle" }] : [])]; // 担当 qa8：「山札に加えてシャッフルする」のシャッフル
        return mkPick(zs, NUMOF(n), upTo, may || !!upTo || d.to === "cast", d, cond, d.to === "under" ? { host: "self" } : {});
      }
    }
  }
  // 自分のバトルゾーンのカードを動かす：「自分のクリーチャー1体を破壊する」「自分の他のクリーチャーを好きな数破壊してもよい」「自分のエレメントを1つ破壊する」
  {
    const A = s.match(/^(?:バトルゾーンにある)?自分の、?(他の)?(.+?)を、?(\d+|好きな数)(?:体|枚|つ)(まで)?、?(?:選び、|選んで)?(?:バトルゾーンから)?、?(?:自分の|持ち主の)?(.+)$/);
    const B = !A && s.match(/^(?:バトルゾーンにある)?自分の、?(他の)?(.+?)(\d+)(?:体|枚|つ)を、?(?:選び、)?(?:バトルゾーンから)?(?:自分の|持ち主の)?(.+)$/);
    const C = !A && !B && s.match(/^(?:バトルゾーンにある)?自分の、?(他の)?(.+?)を、?すべて、?(?:バトルゾーンから)?(?:自分の|持ち主の)?(.+)$/);
    const X = A ? { other: A[1], w: A[2], n: NUMOF(A[3]), upTo: !!A[4], rest: A[5] } : B ? { other: B[1], w: B[2], n: +B[3], upTo: false, rest: B[4] } : C ? { other: C[1], w: C[2], n: 99, all: true, rest: C[3] } : null;
    if (X && !/手札|墓地|マナ|シールド|山札|超次元|相手|につき/.test(X.w) && !/から/.test(X.rest)) {
      const d = destX(X.rest);
      const w = X.w.replace(/^(?:アンタップしている|タップしている)/, "");
      const tapf = /^アンタップしている/.test(X.w) ? "untapped" : /^タップしている/.test(X.w) ? "tapped" : null;
      if (d && d.to !== "cast" && d.to !== "battle") {
        const f = parseFilter(w);
        if (X.all && d.to !== "under" && d.to !== "tap" && d.to !== "untap") return [{ k: "all", from: "battle", to: d.to, bottom: !!d.bottom, tap: !!d.tap, may, f: { ...f, ...(X.other ? { other: true } : {}) }, cond: w }, ...(d.shuffle ? [{ k: "shuffle" }] : [])]; // 担当 qa8：「山札に加えてシャッフルする」のシャッフル
        if (X.all && (d.to === "tap" || d.to === "untap")) return [{ k: "tapall", zone: "battle", f, cond: w, tap: d.to === "tap", may }];
        if (d.to !== "under") return [{ k: "pick", from: "battle", n: X.n, upTo: X.upTo || X.n >= 99, may: may || X.upTo, to: d.to, bottom: !!d.bottom, tap: !!d.tap, ...(d.up ? { up: true } : {}), ...(X.other ? { other: true } : {}), ...(tapf ? { tapf } : {}), f, cond: X.w }];
      }
    }
  }
  // どちらのクリーチャーでもよい：「クリーチャーを1体選び、タップする」「クロスギアを1枚選び、持ち主の手札に戻す」
  if ((m = s.match(/^(?:バトルゾーンにある)?([^、。]*?)(クリーチャー|クロスギア|エレメント)を(\d+)(?:体|枚|つ)(まで)?(?:選び、|、)?(?:持ち主の)?(タップする|アンタップする|タップしてもよい|アンタップしてもよい|破壊する|破壊してもよい|手札に戻す|手札に戻してもよい|墓地に置く|墓地に置いてもよい|マナゾーンに置く|マナゾーンに置いてもよい|山札の(?:一番)?(?:上|下)に置く|山札の(?:一番)?(?:上|下)に置いてもよい)。?$/)) && !/相手|自分|プレイヤー|そ(?:の|れ)|この|他の/.test(m[1])) {
    const d = destX(m[5]);
    const f = parseFilter(m[1] + m[2]);
    if (d && !f.loose) return [{ k: "pick", from: "battle", n: +m[3], upTo: !!m[4], may: /てもよい/.test(m[5]) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: d.to, bottom: !!d.bottom, f, cond: m[1] + m[2] }];
  }
  // 「〈数えるもの〉1体につき（N枚）、カードをN枚引く／山札の上から1枚をマナゾーンに置く／GR召喚する」
  if ((m = s.match(/^(.+?)(?:1体|1枚|1つ|ひとつ|1種類)(?:または[^、]*?(?:1体|1枚|1つ))?につき(?:(\d+)(?:枚|回))?、?(.+)$/))) {
    const per = perOf(m[1]);
    const body = m[3].replace(/^自分は/, "");
    let q;
    if (per) {
      if ((q = body.match(/^カードを(\d+)?枚?引(?:く|いてもよい)。?$/))) return [{ k: "draw", n: +(m[2] || q[1] || 1), per, may: /てもよい/.test(body) }];
      if ((q = body.match(/^(?:カードを(\d+)枚引(?:く|いてもよい))。?$/))) return [{ k: "draw", n: +q[1], per, may: /てもよい/.test(body) }];
      if ((q = body.match(/^GR召喚(?:を1回)?(?:する|してもよい)。?$/))) return [{ k: "gr", n: +(m[2] || 1), per, may: /てもよい/.test(body) }];
      if ((q = body.match(/^自分の山札の上から(?:(\d+)枚(?:目)?を?)?、?(裏向きのまま|裏向きにして)?(タップして)?(?:自分の)?(マナゾーン|墓地|シールドゾーン)に(タップして)?置(?:く|いてもよい)。?$/)))
        return [{ k: "top", n: +(q[1] || m[2] || 1), per, up: false, tap: !!(q[3] || q[5]), to: ZONE[q[4]], may: /てもよい/.test(body), ...(q[2] && q[4] === "マナゾーン" ? { down: true } : {}) }];
    }
  }
  // 山札の上：裏向きのままマナへ／超次元ゾーンへ
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を、?(裏向きのまま|裏向きにして)、?(タップして)?(?:自分の)?マナゾーンに(タップして)?置(?:く|いてもよい)。?$/))) return [{ k: "top", n: +m[1], up: false, down: true, tap: !!(m[3] || m[4]), to: "mana", may }];
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を、?(?:自分の)?超次元ゾーンに置(?:く|いてもよい)。?$/))) return [{ k: "top", n: +m[1], up: false, tap: false, to: "hyper", may }];
  // 山札の上から見て、好きな順序で戻す
  if ((m = s.match(/^自分の山札の上から(\d+)枚(まで)?(?:を)?見て、?(?:好きな順序で)?(?:元に|山札の上に|山札に)?戻す。?$/))) {
    ctx.src = "look";
    return [{ k: "look", n: +m[1] }, { k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true }];
  }
  if (ctx.src && /^(?:それら?を|その\d+枚を|残りを|残りのカードを)?、?(?:好きな順序で)?(?:元に戻す|山札の(?:一番)?上に置く)。?$/.test(s)) return [{ k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true }];
  if (ctx.src && /^(?:それら?を|その\d+枚を|残りを|残りのカードを)?、?山札の(?:一番)?下に置く。?$/.test(s)) return [{ k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true }];
  if ((m = s.match(/^(?:表向きにした|公開した|見せた)カード(?:を|は)、?すべて(?:自分の)?(手札に加える|墓地に置く|マナゾーンに置く|山札の(?:一番)?下に置く)。?$/))) {
    const d = destX(m[1]);
    if (d) return [{ k: "rest", to: d.to, bottom: !!d.bottom, shuffle: false }];
  }
  return null;
}

// 呪文のカードにあるが、唱えた時の効果ではない行（マナゾーンに置いた時の誘発・墓地から唱えられる能力）
const SPELL_SIDE_LINE = /^このカードを(?:自分の)?(?:手札から)?マナゾーンに置いた時、|^この呪文を(?:自分の)?墓地から唱えてもよい。/;
// ---------- 実際のデッキで手動になっていた文（複数の文にまたがる選択・遅れて効く効果・どちらのプレイヤーのカードでも選べる効果など） ----------
// 「相手のクリーチャーを1体選ぶ。このターン、そのクリーチャーの〜」のように、選ぶ文と選んだものへの効果を1文にまとめる（parseBody0 で使う）
export function joinFix(text) {
  return prejoin_e(prejoin_a(joinA2(joinAll1(joinAll2(String(text || "")))))) // 担当 相手に頼む2：joinAll2 // 担当 全カード自動化3：joinAll1
    .replace(/相手の、シールド(\d+)つとクリーチャー(\d+)体を選ぶ。(?:その後、)?相手の手札を(\d+)枚見ないで選ぶ。相手はそれらをすべて墓地に置く。/g, "相手のシールドを$1つ選び、墓地に置く。相手のクリーチャーを$2体選び、墓地に置く。相手の手札を$3枚見ないで選び、捨てさせる。")
    .replace(/相手のシールドを(\d+)つ選ぶ。このクリーチャーは、相手のそれ以外のシールドをすべてブレイクする。/g, "相手のシールドを$1つ選び、それ以外のシールドをすべてブレイクする。")
    // 「その中からクリーチャーとクリーチャーではないカードを最大1枚ずつ手札に加えてもよい」→ 2回に分けて選ぶ
    .replace(/その中から([^。、]{1,30}?)と([^。、]{1,30}?)を最大(\d+)枚ずつ(手札に加え|墓地に置|マナゾーンに置)(てもよい|る|く)。/g, (m0, a, b, n, v) => `その中から${a}を${n}枚まで${v}てもよい。その中から${b}を${n}枚まで${v}てもよい。`)
    .replace(/自分と相手のクリーチャーを1体ずつ選ぶ。各プレイヤーは、残りの自身のクリーチャーをすべてマナゾーンに置く。/g, "【KEEPMANA】。")
    // 7777777（キング・ザ・スロットン7・セプトン7の呪文側）
    .replace(/相手は自身の山札の上から3枚を表向きにし、自分は[^。]*?選ぶ。[^。]*?表向きにした3枚を、[^。]*?山札の(?:一番)?下に置く。/g, "【S7】。")
    .replace(/(こうして捨てたカード1枚につき、相手のクリーチャーを1体選ぶ。)そのクリーチャーは、((?:このターン|次の[^、。]{1,14}まで))、(攻撃もブロックもできない。)/g, "$1$2、そのクリーチャーは$3") // 担当 handes2：拘束の毒 ジェリフィ（期間を前に出して、次の行で1文にする）
    .replace(/(相手の[^。]{0,40}?(?:クリーチャー|エレメント)を\d+体)(?:選ぶ|(まで)選ぶ|選んでもよい)。(?:そうしたら、)?((?:このターン|次の[^、。]{1,14}まで)、)?((?:その(?:選んだ)?クリーチャー|それ|相手は、?それ)[^。]*。)/g, (m0, a, b, c, d) => (JOIN_NEXT.test(d) ? `${a}${b || /もよい/.test(m0) ? "まで" : ""}選び、${c || ""}${d}` : m0));
}
// 選んだ相手のクリーチャーへの効果として読めるもの（parseDeck の最後のまとまりと合わせる）
const JOIN_NEXT = /^(?:その(?:選んだ)?クリーチャー|それら?)(?:のパワーを[+\-−]\d+する|のパワーを\d+にする|の能力をすべて無視する|は(?:攻撃もブロックもできない|攻撃できない|ブロックできない))。$|^(?:その(?:選んだ)?クリーチャーとこのクリーチャー|このクリーチャーとその(?:選んだ)?クリーチャー|その(?:選んだ)?クリーチャーとこれを装備したクリーチャー)をバトルさせる。$|^相手は、?それを山札に加えてシャッフルし、(?:相手は)?カードを\d+枚引く。$|^(?:その(?:選んだ)?クリーチャー|それ)を(?:持ち主の)?(?:破壊|手札に戻|マナゾーンに置|墓地に置|山札の(?:一番)?下に置)/;
const PWHO = { 手札: "hand", マナゾーン: "mana", 墓地: "grave", 山札の下: "deckBottom", 山札の上: "deck", 山札の一番下: "deckBottom", シールドゾーン: "shield" };
function parseDeck(s, ctx) {
  let m;
  const text = normSelAll1(s.replace(/。$/, "")); // 担当 全カード自動化3：選んだ相手のクリーチャーへの効果の言い回しをそろえる
  const grantLast = (kw) => ({ k: "grant", target: "last", f: null, until: "turn", text: `このターン、それらに「${kw}」を与える`, power: 0, kws: [kw], bplus: 0 });
  const eot = (v, draw) => ({ k: "eot", target: "last", to: /破壊/.test(v) ? "grave" : /手札/.test(v) ? "hand" : "deck", bottom: /山札/.test(v), draw: draw ? +draw : 0, text: `このターンの終わりに、それらを${/破壊/.test(v) ? "破壊する" : /手札/.test(v) ? "手札に戻す" : "山札の下に置く"}${draw ? `（1体につき${draw}枚引く）` : ""}` });
  // プレイヤー1人の墓地のカードを好きな数選び、持ち主の山札の下へ（コッコ・武・ルピア）
  if (/^プレイヤー1人の墓地にあるカードを好きな数選ぶ$/.test(text)) return [{ k: "plsel" }];
  if (/^その持ち主は選ばれたカードを(?:好きな順序で)?山札の(?:一番)?下に置く$/.test(text)) return [{ k: "plpick", from: "grave", n: 99, upTo: true, to: "deck", bottom: true, text: "選んだプレイヤーの墓地のカードを好きな数選び、山札の下に置く" }];
  if (/^プレイヤーを1人選んでもよい$/.test(text)) {
    ctx.plMay = true;
    return [{ k: "plsel", may: true }];
  }
  if (ctx.plMay && (m = text.match(/^そのプレイヤーは自身の(墓地|手札|マナゾーン)(?:のカード)?(?:をすべて)?(?:を)?(シャッフルし、)?山札の(?:一番)?下に置く$/))) return [{ k: "plall", from: ZONE[m[1]], to: "deck", bottom: true, shuf: !!m[2], text, ifPrev: true }];
  // 「自分の墓地からコスト6以下の、進化でない闇のクリーチャー1枚をバトルゾーンに出してもよい」（ゾーンが先、枚数がうしろ）
  if ((m = text.match(/^自分の(墓地|手札|マナゾーン)から(.+?)(\d+)(?:枚|体)(まで)?を(?:バトルゾーンに)?出(す|してもよい)$/))) {
    const f = parseFilter(m[2]);
    if (!f.loose) return [{ k: "pick", from: ZONE[m[1]], n: +m[3], upTo: !!m[4], may: m[5] !== "す", to: "battle", bottom: false, tap: false, f, cond: m[2] }];
  }
  // 「自分のマナゾーンにあるカードの枚数以下のコストのクリーチャーを1体、自分のマナゾーンから出してもよい」（コストの上限が盤面で決まるもの）
  if ((m = text.match(/^(.+?の(?:枚)?数以下のコスト(?:を持つ|の)、?.+?)を(\d+)(?:枚|体)(まで)?、?自分の(墓地|手札|マナゾーン)から(?:バトルゾーンに)?出(す|してもよい)$/))) {
    const f = parseFilter(m[1]);
    if (f.dynMax && !f.loose) return [{ k: "pick", from: ZONE[m[4]], n: +m[2], upTo: !!m[3], may: m[5] !== "す", to: "battle", bottom: false, tap: false, f, cond: m[1] }];
  }
  // 「表向きにしたカードを自分のマナゾーンに置く」：見ているカード（1枚）を動かす
  if ((m = text.match(/^(?:表向きにした|見た)カードを(?:自分の)?(マナゾーンに置く|手札に加える|墓地に置く|山札の(?:一番)?下に置く)$/))) {
    const to = destOf(m[1]);
    return [{ k: "rest", to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", shuffle: false, ordered: false }];
  }
  // 追加ターン
  if (/^このターンの後に自分のターンを追加する$/.test(text)) return [{ k: "xturn", text }];
  // 「それらのクリーチャーに「スピードアタッカー」を与え、このターンの終わりに破壊する」
  if ((m = text.match(/^(?:それら|そのクリーチャー|それ)(?:のクリーチャー)?に「([^」]+)」を与え、このターンの終わりに(破壊する|山札の(?:一番)?下に置く|手札に戻す)$/))) return [grantLast(m[1]), eot(m[2])];
  // 「〜を2体まで自分の手札から出し、それらに「スピードアタッカー」を与える」
  if ((m = text.match(/^(.+?出)し、(?:それら|そのクリーチャー|それ)(?:のクリーチャー)?に「([^」]+)」を与える$/))) {
    const a = parseSentence(m[1] + "す。", ctx);
    if (a.length && a.every((x) => x.k !== "manual" && x.k !== "opp")) return [...a, grantLast(m[2])];
  }
  // 「このターンの終わりに、それらを好きな順序で山札の下に置き、こうして下に置いたクリーチャー1体につき、カードを1枚引く」
  if ((m = text.match(/^このターンの終わりに、(?:それら|そのクリーチャー|それ)を(?:好きな順序で)?(破壊する|山札の(?:一番)?下に置(?:く|き)|手札に戻(?:す|し))(?:、こうして[^、]*?1(?:体|枚)につき、カードを(\d+)枚引く)?$/))) return [eot(m[1], m[2])];
  // 「それらを1枚ずつ、手札、マナゾーン、墓地、山札の下に置く」（ディザスター・チューン）
  if ((m = text.match(/^(?:それら|見たカード)を1枚ずつ、(.+?)に置く$/))) {
    const ds = m[1].split(/、|と/).map((w) => PWHO[w.replace(/^自分の/, "")]);
    if (ds.length > 1 && ds.every(Boolean)) {
      const d = (x) => ({ to: x === "deckBottom" ? "deck" : x, bottom: x === "deckBottom" });
      return [...ds.slice(0, -1).map((x) => ({ k: "pick", from: "look", n: 1, upTo: false, may: false, ...d(x), tap: false, f: {}, cond: `${{ hand: "手札", mana: "マナゾーン", grave: "墓地", deck: "山札の上", deckBottom: "山札の下", shield: "シールドゾーン" }[x]}に置くカード` })), { k: "rest", ...d(ds[ds.length - 1]), shuffle: false, ordered: false }];
    }
  }
  // 「コストの合計がその捨てた手札のコスト以下になるように相手のクリーチャーを2体まで選び、破壊する」（アリスの突撃インタビュー）
  if ((m = text.match(/^コストの合計が(?:その)?(?:捨てた手札|こうして捨てたカード|捨てたカード)のコスト以下になるように相手の(.*?)クリーチャーを(\d+)体(まで)?選び、(破壊する|持ち主の手札に戻す)$/))) return [{ k: "oact", who: "me", zone: "battle", n: +m[2], upTo: !!m[3], may: false, ...oDest(m[4]), ...oFilter(m[1], "クリーチャー"), dynSum: "movedCost", text }];
  // 「〜1枚につき、相手の〜を1体選び、破壊する」「このクリーチャーに含まれるカード1枚につき、自分のマナゾーンにあるカードを1枚アンタップする」
  if ((m = text.match(/^(.+?)1(?:枚|体|つ)につき、(.+)$/))) {
    const per = perOf(m[1]);
    if (per) {
      const o = /^相手の/.test(m[2]) && parseOppAct(m[2] + "。");
      if (o && o.who === "me") return [{ ...o, dynN: per, text }];
      // 担当 seikimatsu：「こうして捨てたカード1枚につき、相手の手札を1枚見ないで選び、捨てさせる」（～世紀末の善悪～・絶望の悪魔龍 フューチャレス・マガン金剛 ＜Nワル.鬼＞）：数えた数だけ相手の手札をランダムに捨てさせる
      if (o && o.who === "rand" && o.zone === "hand" && per.moved) return [{ ...o, dynN: per, text }];
      const mm = m[2].match(/^自分のマナゾーンにある(?:カード)?を?(?:カードを)?(\d+)枚(アンタップ|タップ)する$/);
      if (mm) return [{ k: "pick", from: "mana", n: +mm[1], upTo: false, may: false, to: mm[2] === "アンタップ" ? "untap" : "tap", tapf: mm[2] === "アンタップ" ? "tapped" : "untapped", f: {}, cond: `${mm[2]}するマナ`, dynN: per }];
    }
  }
  // 「自分のジョーカーズ・クリーチャーをコストの合計が7以上になるように好きな数手札に戻してもよい」
  if ((m = text.match(/^自分の(.+?)をコストの合計が(\d+)以上になるように好きな数(手札に戻|破壊|墓地に置|マナゾーンに置)(?:す|く|し|い)?(てもよい)?$/))) {
    const to = destOf(m[3]) || "grave";
    return [{ k: "pick", from: "battle", n: 99, upTo: true, may: !!m[4], to, bottom: false, tap: false, f: parseFilter(m[1]), cond: `${m[1]}（コストの合計${m[2]}以上）`, sumMin: +m[2] }];
  }
  // Jビッグ1：自分の他のジョーカーズの「出た時」の能力を1つ使う
  if (/^Jビッグ(\d+)する$/.test(text)) return [{ k: "borrow", ref: "battle", may: false, f: { word: "ジョーカーズ" }, cond: "ジョーカーズ（Jビッグ以外）" }];
  // どちらのプレイヤーのカードでも選べる：「バトルゾーンにある、コスト3以下のカードを1枚選び、持ち主の山札の下に置く」「コスト4以下のクリーチャー1体またはコスト4以下のタマシードを1枚選び、持ち主のマナゾーンに置く」
  if ((m = text.match(/^(?:バトルゾーンにある、?)?((?:コスト\d+以下の)?[^、。相自]*?(?:クリーチャー|カード|タマシード|エレメント)(?:\d+(?:体|枚|つ))?(?:または(?:コスト\d+以下の)?[^、。]*?(?:クリーチャー|カード|タマシード|エレメント))?)を(\d+)?(?:体|枚|つ)?選び、持ち主の(.+)$/))) {
    const d = destX(m[3]);
    const n = +(m[2] || (m[1].match(/(\d+)(?:体|枚|つ)/) || [])[1] || 1);
    let w = m[1].replace(/\d+(?:体|枚|つ)/g, "");
    const cs = [...w.matchAll(/コスト(\d+)以下の/g)].map((x) => x[1]);
    if (cs.length > 1 && cs.every((x) => x === cs[0])) w = w.replace(/(または)コスト\d+以下の/, "$1");
    const f = parseFilter(w);
    if (d && !f.loose && /または|カード|タマシード/.test(m[1]) && ["grave", "hand", "mana", "deck", "shield"].includes(d.to)) return [{ k: "pick", from: "battle", n, upTo: false, may: /てもよい/.test(m[3]) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: d.to, bottom: !!d.bottom, f, cond: w }];
    if (false) {
      const lbl = `${w}を${n}つ選び、持ち主の${m[3]}`;
      return [
        {
          k: "modes",
          n: 1,
          rep: false,
          text: `どちらのプレイヤーの${w}を選ぶか`,
          options: [
            { text: `自分の${w}を選ぶ`, steps: [{ k: "pick", from: "battle", n, upTo: false, may: false, to: d.to, bottom: !!d.bottom, tap: false, f, cond: w }] },
            { text: `相手の${w}を選ぶ`, steps: [{ k: "oact", who: "me", zone: "battle", n, upTo: false, may: false, to: d.to, bottom: !!d.bottom, f, tapf: null, cond: w, text: `相手の${lbl}` }] },
          ],
        },
      ];
    }
  }
  // 「このターン、自分のクリーチャー1体は相手プレイヤーを攻撃できる」
  if ((m = text.match(/^このターン、自分の(.*?)クリーチャー(\d+)体は、?相手プレイヤーを攻撃できる$/))) return [{ k: "pick", from: "battle", n: +m[2], upTo: false, may: false, to: "mark", mark: "shuu", f: parseFilter(m[1] + "クリーチャー"), cond: `このターン相手プレイヤーを攻撃できる${m[1]}クリーチャー` }];
  // 「そのカードがクリーチャーなら、自分の墓地から出す」：直前に墓地に置いたカード
  if ((m = text.match(/^(?:その|そうした)カードが(.+?)なら、(?:自分の墓地から)?(?:バトルゾーンに)?出す$/))) {
    const g = ++gid;
    return [{ k: "if", c: { movedW: m[1], neg: false }, text: `そのカードが${m[1]}なら`, g }, { k: "pick", from: "grave", n: 1, upTo: false, may: false, to: "battle", bottom: false, tap: false, f: parseFilter(m[1]), cond: "そのカード", onlyMoved: true, ig: g }];
  }
  // 「相手のパワー5500以下のクリーチャーを1体選んで破壊し、カードを1枚引いてもよい」
  if ((m = text.match(/^(相手の.+?を\d+体(?:まで)?選(?:んで|び、))(破壊|手札に戻)し、カードを(\d+)枚引(く|いてもよい)$/))) {
    const o = parseOppAct(`${m[1]}${m[2]}${m[2] === "破壊" ? "する" : "す"}。`);
    const may = /よい/.test(m[4]);
    if (o) return [{ ...o, may: may || o.may, upTo: may || o.upTo, text }, { k: "draw", n: +m[3], may: false, upTo: false, ...(may ? { ifPrev: true } : {}) }];
  }
  // 「各プレイヤーは、自身のマナゾーンのカードと手札をまるごと入れ替え、その後、マナゾーンのカードをすべてタップする」（魔天降臨）
  if ((m = text.match(/^各プレイヤーは、?自身のマナゾーンのカードと手札をまるごと入れ替え(る|、その後、マナゾーンのカードをすべてタップする)$/))) {
    const tap = m[1] !== "る";
    return [{ k: "swapmh", tap, text: `自分のマナゾーンのカードと手札を入れ替える${tap ? "（その後、マナをすべてタップ）" : ""}` }, { k: "oact", who: "all", zone: "mana", n: 99, special: "swapmh", tap, to: "hand", f: {}, tapf: null, cond: "", text: `相手のマナゾーンのカードと手札を入れ替える${tap ? "（その後、マナをすべてタップ）" : ""}` }];
  }
  // 「自分の墓地を山札に加えてシャッフルする」
  if ((m = text.match(/^自分の(墓地|マナゾーン|手札)(?:のカード)?(?:をすべて)?を山札に加えてシャッフルする$/))) return [{ k: "all", from: ZONE[m[1]], to: "deck", may: false, f: {} }, { k: "shuffle" }];
  // 「各プレイヤーは自身のシールドゾーンにあるカードを3枚ずつ選び、残りを墓地に置く」（CRYMAX ジャオウガ）
  if ((m = text.match(/^各プレイヤーは自身のシールド(?:ゾーンにあるカード)?を(\d+)(?:枚|つ)ずつ選び、残りを墓地に置く$/))) return [{ k: "shkeep", n: +m[1], text: `お互いにシールドを${m[1]}つずつ残し、残りを墓地に置く` }];
  // 「次の自分のターンのはじめまで（このターン）、自分はゲームに負けない（負けず、相手は勝たない）」→ 覚えておいて、負ける時に使う
  // 担当 frev：「次の自分のターンのはじめまで、自分はゲームに負けず、相手のカードの効果によって、自分のクリーチャーは離れない」（烈しき切札 ドギラゴン逆の極限ファイナル革命）
  // 離れないのは、解決した時にバトルゾーンにいる自分のクリーチャーだけ（公式Q&A 49027）。バトルに負けた・パワー0の破壊（状況起因処理）は防げない（49029・49028）
  if ((m = text.match(/^(次の自分のターンのはじめまで|(?:この|その)ターン(?:中)?)、(?:(?:自分は|誰も)ゲームに負けず、)?相手のカードの効果によって、自分のクリーチャーは(?:バトルゾーンを)?離れない$/))) {
    const nl = /ゲームに負けず/.test(text);
    const until = /^次/.test(m[1]) ? "next" : "turn";
    return [...(nl ? [{ k: "nolose", until, deck: false, opp: false, text: `${m[1]}、自分はゲームに負けない` }] : []), { k: "oppstay", until: until === "next" ? "mystart" : "turn", text: `${m[1]}、相手のカードの効果によって、自分のクリーチャーは離れない` }];
  }
  if (/^このターン中に一度、自分がゲームに負ける時、かわりに負けない$/.test(text)) return [{ k: "nolose", until: "turn", once: true, text: "このターン中に一度、自分がゲームに負ける時、かわりに負けない" }];
  if ((m = text.match(/^(次の自分のターンのはじめまで|(?:この|その)ターン(?:中)?|残りのゲーム中)、?(自分の山札(?:に|の)カードが(?:なくなって|なくて|1枚もなくて)も、)?(?:自分は|誰も)ゲームに負け(?:ない|ず)(、相手は(?:ゲームに)?勝(?:たない|てない))?$/))) {
    const until = /^次/.test(m[1]) ? "next" : /^残り/.test(m[1]) ? "game" : "turn";
    return [{ k: "nolose", until, deck: !!m[2], opp: !!m[3], text: `${m[1]}、${m[2] || ""}自分はゲームに負けない${m[3] || ""}` }];
  }
  // 「その中から1枚を表向きでシールド化し、残りを1枚ずつ、手札と墓地に置く」（覚悟の決闘）
  if ((m = text.match(/^その中から1枚を(表向きで)?シールド化し、残りを1枚ずつ、手札と墓地に置く$/)))
    return [
      { k: "pick", from: "look", n: 1, may: false, to: "shield", up: !!m[1], f: {}, cond: `${m[1] ? "表向きで" : ""}シールド化するカード` },
      { k: "pick", from: "look", n: 1, may: false, to: "hand", f: {}, cond: "手札に加えるカード（残りは墓地へ）" },
      { k: "rest", to: "grave", markCost: true },
    ];
  // 「その中から1枚を表向きでシールド化し、もう1枚を手札に加える」（ボルシャック・ヒカリスマ）
  if ((m = text.match(/^その中から1枚を(表向きで)?シールド化し、もう1枚を手札に加える$/)))
    return [
      { k: "pick", from: "look", n: 1, may: false, to: "shield", up: !!m[1], f: {}, cond: `${m[1] ? "表向きで" : ""}シールド化するカード` },
      { k: "rest", to: "hand" },
    ];
  // 「こうして墓地に置いたカード以下のコストの相手のクリーチャーを1体選び、破壊する」
  if ((m = text.match(/^こうして墓地に置いたカード以下のコストの相手のクリーチャーを(\d+)体選び、(破壊|手札に戻)(?:する|す)$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: +m[1], upTo: false, may: false, to: m[2] === "破壊" ? "grave" : "hand", maxLast: true, f: {}, tapf: null, cond: "墓地に置いたカード以下のコストのクリーチャー", text: text }];
  // 「（その後、クリーチャーを1体、自分の墓地から手札に戻す。）そのクリーチャー以下のコストの相手のクリーチャーを1体選び、破壊する」（邪龍 ジャジーブラッド）
  //  直前に選んだカード（maxPick：fxDo で lastCost を覚える）のコスト。手札に戻らなかったときも、選んだカードのコストで破壊する（公式Q&A 46508）
  if ((m = text.match(/^そのクリーチャー以下のコストの相手のクリーチャーを(\d+)体選び、(破壊|手札に戻)(?:する|す)$/)))
    return [{ k: "oact", who: "me", zone: "battle", n: +m[1], upTo: false, may: false, to: m[2] === "破壊" ? "grave" : "hand", maxLast: true, maxPick: true, lastWhat: "選んだクリーチャー", f: { type: "クリーチャー" }, tapf: null, cond: "選んだクリーチャー以下のコストのクリーチャー", text: text }];
  // 7777777：相手は山札の上から3枚を表向きにし、自分が1枚（コスト）を選ぶ。そのコストの相手のクリーチャーすべてと3枚を、相手の山札の下へ
  if (/^【S7】$/.test(text)) return [{ k: "s7", n: 3, text: "相手は山札の上から3枚を表向きにし、自分はその中から1枚（コスト）を選ぶ。そのコストの相手のクリーチャーすべてと、表向きにした3枚を相手の山札の下へ" }];
  // 【KEEPMANA】自分と相手のクリーチャーを1体ずつ選び、残りをマナゾーンへ（マンハッタンの心絵）
  if (/^【KEEPMANA】$/.test(text))
    return [
      { k: "pick", from: "battle", n: 1, upTo: false, may: false, to: "keep", rest: "mana", f: { type: "クリーチャー" }, cond: "残す自分のクリーチャー（残りはマナゾーンへ）" },
      { k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, keep: true, to: "mana", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: "相手のクリーチャーを1体選ぶ（相手の残りのクリーチャーはマナゾーンへ）" },
    ];
  // 「相手のシールドを2つ選び、それ以外のシールドをすべてブレイクする」（アイアン・マンハッタン）
  if ((m = text.match(/^相手のシールドを(\d+)つ選び、それ以外のシールドをすべてブレイクする$/))) return [{ k: "oact", who: "me", zone: "shield", n: +m[1], upTo: false, may: false, keep: true, to: "hand", brk: true, f: {}, tapf: null, cond: "シールド", text: `相手のシールドを${m[1]}つ選ぶ（それ以外のシールドをすべてブレイク）` }];
  // 「このターン、相手のクリーチャーすべてのパワーを-N する」：相手のクリーチャーすべて（相手の画面で、ターンの終わりまで）
  if ((m = text.match(/^(このターン|次の[^、。]{1,14}まで)、相手の(.*?)クリーチャーすべてのパワーを([+\-−]\d+)する。?$/))) {
    const until = (UNTIL.find(([re]) => re.test(m[1] + "、")) || [null, "turn"])[1];
    return [{ k: "oact", who: "all", zone: "battle", n: 99, may: false, to: "tmp", power: +m[3].replace("−", "-"), until, ...oFilter(m[2], "クリーチャー"), text }];
  }
  // 選んだ相手のクリーチャーへの効果（joinFix で1文にしたもの）
  if ((m = text.match(/^相手の(.*?)(クリーチャー|エレメント)を(\d+)体(まで)?選び、(.+)$/))) {
    const base = { k: "oact", who: "me", zone: "battle", n: +m[3], upTo: !!m[4], may: !!m[4], ...oFilter(m[1], m[2]), text };
    const r = m[5];
    let x;
    const um = r.match(/^(このターン|次の[^、。]{1,14}まで)、/);
    const until = um ? (UNTIL.find(([re]) => re.test(um[0])) || [null, "turn"])[1] : "turn";
    const r2 = r.replace(/^(?:このターン|次の[^、。]{1,14}まで)、/, "");
    if ((x = r2.match(/^(?:その(?:選んだ)?クリーチャー|それ)のパワーを([+\-−]\d+)する$/))) return [{ ...base, to: "tmp", power: +x[1].replace("−", "-"), until }];
    if ((x = r2.match(/^(?:その(?:選んだ)?クリーチャー|それ)のパワーを(\d+)にする$/))) return [{ ...base, to: "tmp", power: 0, powerSet: +x[1], until, note: `パワーを${x[1]}にする` }]; // 担当 常在2
    if (/^(?:その(?:選んだ)?クリーチャー|それ)の能力をすべて無視する$/.test(r2)) return [{ ...base, to: "tmp", power: 0, until, note: "能力をすべて無視する" }];
    if (/^(?:その(?:選んだ)?クリーチャー|それら?)は(?:攻撃もブロックもできない|攻撃できない|ブロックできない)$/.test(r2)) return [{ ...base, to: "tmp", power: 0, until, note: r2.replace(/^[^は]*は/, "") }];
    if (/^その(?:選んだ)?クリーチャーとこのクリーチャーをバトルさせる$|^このクリーチャーとその(?:選んだ)?クリーチャーをバトルさせる$/.test(r)) return [{ ...base, to: "battle" }];
    if (/^その(?:選んだ)?クリーチャーとこれを装備したクリーチャーをバトルさせる$/.test(r)) return [{ ...base, to: "battle", host: true }]; // 担当 常在2：ドラグハート・ウエポンの装備先とバトル
    if ((x = r.match(/^相手は、?それを山札に加えてシャッフルし、(?:相手は)?カードを(\d+)枚引く$/))) return [{ ...base, to: "deck", shuf: true, draw: +x[1] }];
    if ((x = r.match(/^(?:その(?:選んだ)?クリーチャー|それ)を(?:持ち主の)?(.+)$/))) {
      const d = oDest(x[1]);
      if (d) return [{ ...base, ...d, may: base.may || /てもよい/.test(x[1]) }];
    }
  }
  return null;
}

// 担当ごとに分けた追加ルール（src/fx/）：本体で「手で処理」になった文だけを見る
// 封印：相手のクリーチャーすべて（oseal）・相手のクリーチャー1体（oact の to:"seal"）
function sealSentence(t) {
  const num = (x) => (/^\d+$/.test(x) ? parseInt(x, 10) : 1);
  let m = t.match(/^(?:その後、)?相手は自身のクリーチャーすべてに封印を(\d+|ひとつ|一つ)つ?付ける。?$/);
  if (m) return [{ k: "oseal", n: num(m[1]), text: t }];
  { const sp = sumPowAll1(t); if (sp) { const { w, ...o } = sp; return [{ ...o, f: { ...parseFilter(w + "クリーチャー"), type: "クリーチャー" }, text: t }]; } } // 担当 全カード自動化5：パワーの合計
  // 「相手のクリーチャーを、コストの合計が8以下になるよう好きな数選び、破壊する」（爆殺!! 覇悪怒楽苦）
  m = t.match(/^相手の([^、。]*?)クリーチャーを、?コストの合計が(\d+)以下になるよう(?:に)?、?好きな数選び、(破壊する|持ち主の手札に戻す|手札に戻す)。?$/);
  if (m) return [{ k: "oact", who: "me", zone: "battle", n: 99, upTo: true, may: false, to: /破壊/.test(m[3]) ? "grave" : "hand", sumMax: +m[2], f: { ...parseFilter((m[1] || "") + "クリーチャー"), type: "クリーチャー" }, tapf: null, cond: `${m[1] || ""}クリーチャー（コストの合計${m[2]}以下）`, text: t }];
  // 「コストの合計が6以下になるように相手のエレメントを好きな数選び、破壊する」（ボルメテウス・スクラッパー）：語順ちがい。エレメントはクリーチャー以外も選べる（担当 qa3）
  m = t.match(/^コストの合計が(\d+)以下になるよう(?:に)?、?相手の([^、。]*?)(クリーチャー|エレメント)を好きな数選び、(破壊する|持ち主の手札に戻す|手札に戻す)。?$/);
  if (m) return [{ k: "oact", who: "me", zone: "battle", n: 99, upTo: true, may: false, to: /破壊/.test(m[4]) ? "grave" : "hand", sumMax: +m[1], f: m[3] === "クリーチャー" ? { ...parseFilter((m[2] || "") + "クリーチャー"), type: "クリーチャー" } : m[2] ? parseFilter(m[2] + "カード") : {}, tapf: null, cond: `${m[2] || ""}${m[3]}（コストの合計${m[1]}以下）`, text: t }];
  // 「そうしたら、相手のクリーチャーを1体選び、その2体をバトルさせる」：出した自分のクリーチャーと（爆殺!! 覇悪怒楽苦）
  m = t.match(/^そうしたら、相手の([^、。]*?)クリーチャーを1体選び、その2体をバトルさせる。?$/);
  if (m) return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "battle", fighter: "moved", ifPrev: true, f: { type: "クリーチャー" }, tapf: null, cond: `${m[1] || ""}クリーチャー`, text: "相手のクリーチャーを1体選び、出した自分のクリーチャーとバトルさせる" }];
  m = t.match(/^(?:その後、)?相手のクリーチャーを1体選び、相手はそれに封印を(\d+|ひとつ|一つ)つ?付ける。?$/);
  if (m) return [{ k: "oact", who: "me", zone: "battle", n: 1, upTo: false, may: false, to: "seal", sl: num(m[1]), f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: t }];
  // 「このターン、次に召喚する自分の（闇または火の）クリーチャー1体のコストをN少なくする」（フェアリー・ギフト・鬼寄せの術）
  m = t.match(/^(?:このターン、)?次に召喚する自分の(.*?)クリーチャー(?:1体)?のコストを(\d+)少なくする。?$/);
  if (m) return [{ k: "nextred", n: +m[2], f: m[1] ? parseFilter(m[1] + "クリーチャー") : {}, text: t }];
  if (/^ただし、?コストは0以下にはならない。?$/.test(t)) return [];
  // 「相手のマナゾーンからカードを各文明1枚ずつ選び、タップする」（メガ・マナロック・ドラゴン）。次の相手のターンのはじめにアンタップしない
  if (/^相手のマナゾーンからカードを各文明1枚ずつ選び、タップする。?$/.test(t)) return [{ k: "oact", who: "me", zone: "mana", n: 5, upTo: true, may: false, to: "tap", frz: true, perCiv: true, f: {}, tapf: null, cond: "各文明1枚ずつ", text: t }];
  if (/^次の相手のターンのはじめに、それらのカードはアンタップしない。?$/.test(t)) return [];
  // 深淵送り：深淵ゾーンに置く（妨げられない）
  m = t.match(/^(?:その後、)?相手のクリーチャーを(\d+)体(まで)?選び、深淵送りにする。?$/);
  if (m) return [{ k: "oact", who: "me", zone: "battle", n: +m[1], upTo: !!m[2], may: false, to: "abyss", f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: t }];
  if (/^相手のエレメントと手札をすべて深淵送りにする。?$/.test(t))
    return [
      { k: "oact", who: "all", zone: "battle", n: 99, to: "abyss", f: {}, text: "相手のエレメントをすべて深淵送りにする" },
      { k: "oact", who: "all", zone: "hand", n: 99, to: "abyss", f: {}, text: "相手の手札をすべて深淵送りにする" },
    ];
  return null;
}
function parseSentence(s0, ctx) {
  // 担当 d（6回目）の読み取り（src/fx/d7.js）：決まった文だけなので先に見る（本体が「相手に頼む」にしないように）
  {
    const y = extra_d7(String(s0 || "").trim(), ctx || {});
    if (y) return y;
  }
  // 担当 d（7回目）の読み取り（src/fx/d8.js）：決まった文だけ
  {
    const y = extra_d8(String(s0 || "").trim(), ctx || {});
    if (y) return y;
  }
  // 担当 qa4（公式Q&Aとの照合4。src/fx/qa4.js）：決まった文だけ
  {
    const y = extra_qa4(String(s0 || "").trim(), { parseFilter, steps: ctx && ctx.steps });
    if (y) return y;
  }
  // 担当 qa5（公式Q&Aとの照合5。src/fx/qa5.js）：決まった文だけ
  {
    const y = extra_qa5(String(s0 || "").trim());
    if (y) return y;
  }
  { const y = extra_qa6(String(s0 || "").trim()); if (y) return y; } // 担当 qa6（照合6。src/fx/qa6.js）
  { const y = extra_qa7(String(s0 || "").trim()); if (y) return y; } // 担当 qa7（照合7。src/fx/qa7.js）
  { const y = extra_qa8(String(s0 || "").trim()); if (y) return y; } // 担当 qa8（照合8。src/fx/qa8.js）
  { const y = extra_qa9(String(s0 || "").trim()); if (y) return y; } // 担当 qa9（照合9。src/fx/qa9.js）
  const a2 = preA2(s0, ctx); // 担当 a（2回目）の印の文（src/fx/a2.js）
  if (a2) return a2;
  const a4 = preA4(s0, ctx); // 担当 a（3回目）：数字を選ぶ・このターン〜する時（src/fx/a4.js）
  if (a4) return a4;
  const b7 = preB7(s0); // 担当 b（6回目）：「このターン、〜していれば」（シールドが離れた・召喚した など。src/fx/b7.js）
  if (b7) return b7;
  const a5 = preA5(s0, ctx); // 担当 a（4回目）：こうして破壊した〜1体につき・このターン〜していたら（src/fx/a5.js）
  if (a5) return a5;
  const seal = sealSentence(String(s0 || "").trim().replace(/^[▶■]/, ""));
  if (seal) return seal;
  const pre = pre_d(String(s0 || "").trim(), ctx || {});
  if (pre && pre.length) return pre;
  const preE = pre_e(String(s0 || "").trim(), ctx || {});
  if (preE && preE.length) return preE;
  const preM = pre_murdan(s0); // 担当 murdan：相手のカードの「出た時」の能力を自分が使う
  if (preM) return preM;
  const preH2 = pre_handes2(s0); // 担当 handes2：相手の手札から捨てさせたカードを使う続きの手順（src/fx/handes2.js）
  if (preH2) return preH2;
  const preO = pre_onikiri(s0, ctx); // 担当 onikiri
  if (preO) return preO;
  const preZ = pre_zeron(s0); // 担当 leftover-b：相手のクリーチャーの能力を無視する（零龍の公式Q&A 41143）
  if (preZ) return preZ;
  const preV = pre_viva(s0, ctx); // 担当 viva：「ガチンコ・ジャッジに勝った数だけ、相手の〜を1体選ぶ／シールドを1つブレイク」（src/fx/viva.js）
  if (preV) return preV;
  // 担当 leftover-b：「ガチンコ・ジャッジに勝った数だけ、〜を1体、自分の手札から出してもよい」（真実の名 タイガー・レジェンド）は、
  // 前はふつうの読み方が文全体を条件として読んで（「光の」などが読めず）1体しか出せなかった。くり返すガチンコ・ジャッジのあとなら、先に b5 の読み方で勝った数にする
  if (/^ガチンコ・ジャッジに勝った数だけ、/.test(String(s0 || "").trim()) && ctx && Array.isArray(ctx.steps) && ctx.steps.some((y) => y && y.k === "gachi" && y.b5loop)) {
    const y = extra_b5(String(s0 || "").trim(), ctx);
    if (y && y.length) return y;
  }
  const r = parseSentenceCore(s0, ctx);
  // 読めない条件の「すべて」（あとで手で処理になる）も、追加ルールで読めればそちらを使う
  const loose = (x) => (x.k === "all" || x.k === "tapall" || (x.k === "oact" && x.who === "all")) && x.f && x.f.loose;
  if (Array.isArray(r) && r.length && r.every((x) => x.k === "manual" || loose(x))) {
    for (const f of [extra_a, extra_b, extra_c, extra_d, extra_e, extra_b2]) {
      const y = f(String(s0 || "").trim(), ctx || {});
      if (y && y.length) return y;
    }
    // 担当 b（2回目）の読み取り
    {
      const y = extra_b3(String(s0 || "").trim(), ctx || {});
      if (y && y.length) return y;
    }
    // 担当 b（3回目）の読み取り（src/fx/b4.js）
    {
      const y = extra_b4(String(s0 || "").trim(), ctx || {});
      if (y && y.length) return y;
    }
    // 担当 b（4回目）の読み取り（src/fx/b5.js）
    {
      const y = extra_b5(String(s0 || "").trim(), ctx || {});
      if (y && y.length) return y;
    }
    // 担当 b（5回目）の読み取り（src/fx/b6.js）
    {
      const y = extra_b6(String(s0 || "").trim(), ctx || {});
      if (y && y.length) return y;
    }
    // 担当 b（6回目）の読み取り（src/fx/b7.js）：このターンの間の置換効果など
    {
      const y = extra_b7(String(s0 || "").trim());
      if (y && y.length) return y;
    }
    // 担当 d（5回目）の読み取り（src/fx/d6.js）。[] は「何もしない文」
    {
      const y = extra_d6(String(s0 || "").trim(), ctx || {});
      if (y) return y;
    }
    // 担当 a（9回目）の読み取り（src/fx/a9.js）。[] は「何もしない文」（直前の手順に印をつけた・前の手順にまとめた）
    {
      const y = extra_a9(String(s0 || "").trim(), ctx || {});
      if (y) return y;
    }
    // 担当 a（10回目）の読み取り（src/fx/a10.js）
    {
      const y = extra_a10(String(s0 || "").trim());
      if (y) return y;
    }
    // 担当 a（11回目）の読み取り（src/fx/a11.js）
    {
      const y = extra_a11(String(s0 || "").trim());
      if (y) return y;
    }
    // 担当 a（12回目）の読み取り（src/fx/a12.js）
    {
      const y = extra_a12(String(s0 || "").trim());
      if (y) return y;
    }
    // 担当 a（13回目）の読み取り（src/fx/a13.js）
    {
      const y = extra_a13(String(s0 || "").trim());
      if (y) return y;
    }
  }
  // 相手に頼む（手で処理）になった文も、担当 a で自動の手順（相手のクリーチャーを選んで破壊など）にできればそちらを使う
  if (Array.isArray(r) && r.length === 1 && r[0].k === "opp" && /破壊/.test(r[0].text || "")) {
    const y = extra_a(String(s0 || "").trim(), ctx || {});
    if (y && y.length && y.every((x) => x.k !== "opp" && x.k !== "manual" && !x.memo)) return y;
  }
  // 「覚えておく効果」になった文も、担当 a（パワー・能力を与える効果など）で手順にできれば手順にする
  if (Array.isArray(r) && r.length === 1 && r[0].k === "note" && r[0].memo) {
    const y = extra_a(String(s0 || "").trim(), ctx || {});
    if (y && y.length && !(y.length === 1 && y[0].memo)) return y;
  }
  // 文の一部だけ「手で処理」になったもの（「見て、好きな順序で元に戻す」など）も、担当 c の読み取りを試す
  if (Array.isArray(r) && r.some((x) => x.k === "manual") && r.some((x) => x.k !== "manual"))
    return r.flatMap((x) => {
      if (x.k !== "manual" || !x.text) return [x];
      const y = extra_c(String(x.text).trim(), ctx || {}) || extra_e(String(x.text).trim(), ctx || {});
      return y && y.length ? y.map((z) => ({ ...z, ...(x.ifPrev ? { ifPrev: true } : {}), ...(x.elsePrev ? { elsePrev: true } : {}), ...(x.ig ? { ig: x.ig } : {}) })) : [x];
    });
  return r;
}
function parseSentenceCore(s0, ctx) {
  let s = s0
    .replace(/[\uFE0E\uFE0F]/g, "")
    .replace(/(カードを|を)もう(\d+)枚/, "$1$2枚")
    .replace(/ひとつ/g, "1つ")
    .replace(/ひとり|一人/g, "1人")
    .replace(/^(?:■\s*)?(?:その後、|そうしたら、|そうした場合、|そうしたなら、|そしたら、|次に、|さらに、|それ以外なら、?|そうしなければ、|そうでなければ、|そうしない場合、|そうしないなら、|そうしなかったら、|そうしなかった場合、|こうして[^、。]{1,12}なければ、|それができなければ、|相手がそうしなければ、)/, "")
    .replace(/、?相手に見せ(?:てから|、)/g, "、")
    .replace(/、、/g, "、")
    .replace(/^(?:その後、)?自分は/, "")
    .replace(/を裏向きのまま、?新しいシールドとして(?:自分の)?シールドゾーンに置/, "をシールドゾーンに置")
    .replace(/を、(タップして)/, "を$1")
    .replace(/^山札の上から/, "自分の山札の上から")
    .replace(/(\d+(?:枚|体|つ)(?:まで)?)、(?=(?:自分の)?(?:破壊|墓地|手札|マナ|山札|シールド|バトル|タップ|アンタップ))/, "$1")
    // 「山札の一番下に戻す」は「置く」と同じ。「好きな順序で」は山札に戻すときの並べ方（並べる画面で選ぶ）
    .replace(/山札の(一番)?(上|下)に(?:好きな順序で)?戻(す|し|して)/g, (m0, a, b, c) => `山札の${a || ""}${b}に${{ す: "置く", し: "置き", して: "置いて" }[c]}`)
    .replace(/山札の(一番)?(上|下)に好きな順序で置/g, "山札の$1$2に置")
    .replace(/(\d+枚(?:まで)?)、?好きな順序で、?(?=(?:自分の)?山札の)/g, "$1、")
    .replace(/^(自分の山札の上から\d+枚(?:目)?)を、/, "$1を")
    .replace(/を(?:裏向きにし(?:て)?|裏向きのまま)、?新しいシールドとして(?:自分の)?シールド(?:ゾーン)?に(?:置|加え)/, "をシールドゾーンに置")
    .replace(/を、?表向きにし(?:て)?、?新しいシールドとして(?:自分の)?シールド(?:ゾーン)?に(?:置|加え)(く|る|いてもよい|てもよい)/, (m0, e) => "を表向きでシールド化" + (/よい/.test(e) ? "してもよい" : "する"))
    .trim();
  s = s.replace(/^(?:メテオバーン\s*)?(?:KM[−―-])?(?:スーパー・|W・|ウルトラ)?シールド・プラス\s*[−―:：-]\s*/, "");
  if (/^このようにして山札を見ていた場合、(?:その後)?、?(?:山札を)?シャッフルする。?$/.test(s)) return [{ k: "shuffle" }]; // 担当 常在2：山札を見た後のシャッフル（見ていなくても順は変わらない扱いで、混ぜても困らない）
  // 跳次元召喚N（文の中に出てくるもの）
  {
    const jm = s.match(/^【JUMP:(\d+)】/);
    if (jm) return [{ k: "pick", from: "hyper", n: 1, may: true, to: "battle", f: { type: "クリーチャー", max: +jm[1], civMana: true }, cond: `コスト${jm[1]}以下で、文明がすべて自分のマナゾーンにあるクリーチャー（跳次元召喚）` }];
  }
  // 覚醒・龍解：「〈条件〉なら、このクリーチャーを裏返す」。読める条件は盤面で、読めない条件は答えてもらう
  {
    const fm = s.match(/^(.{2,80}?)(であれば|あれば|なければ|なら)、(この(?:クリーチャー|ドラグハート)を[^。]*?裏返[^。]*。?)$/);
    const fl = fm && parseSentence(fm[3], ctx);
    if (fl && fl.length === 1 && fl[0].k === "flipself") {
      const g = ++gid;
      const cnd = fm[1].replace(COND_PREFIX, "");
      const c = parseIf(cnd);
      return [c ? { k: "if", c: { ...c, neg: fm[2] === "なければ" }, text: cnd + fm[2], g } : { k: "ask", neg: fm[2] === "なければ", text: cnd + fm[2], g }, { ...fl[0], ig: g }];
    }
  }
  if (!s) return [];
  // カードの効果でゲームに勝つ・負ける
  {
    const wm = s.match(/^(?:このクリーチャーに含まれるカードが(\d+)枚以上あれば、)?(?:(自分|相手)は)?(ゲームに勝つ|ゲームに負ける)/);
    if (wm) return [{ k: "win", min: wm[1] ? +wm[1] : 0, win: (wm[2] !== "相手") === (wm[3] === "ゲームに勝つ") }];
  }
  {
    const dk = parseDeck(s, ctx);
    if (dk) return dk;
  }
  // 「コスト5以下の呪文を1枚、自分の手札または墓地からコストを支払わずに唱えてもよい」：候補を出して、選んだカードをコストなしで使う
  {
    const mc = s.match(/^([^。]*?)を(\d+)(?:枚|体|つ)(まで)?、?(?:自分の)?(手札|墓地)(?:または(?:自分の)?(手札|墓地)|か(?:自分の)?(手札|墓地))?から、?(?:コストを支払わずに)?(唱|実行|召喚|使|ジェネレート)(?:え|い|し)?(?:て)?もよい。?$/);
    if (mc && /^(?:コスト\d+以下の|クリーチャーではない|呪文|カード|クリーチャー|クロスギア)/.test(mc[1].replace(/^自分の/, "")) && /コストを支払わずに/.test(s)) {
      const w = mc[1].replace(/^自分の/, "");
      return [{ k: "pick", from: ZONE[mc[4]], ...(mc[5] || mc[6] ? { from2: ZONE[mc[5] || mc[6]] } : {}), n: +mc[2], upTo: !!mc[3], may: true, to: "cast", f: parseFilter(w), cond: w }];
    }
  }
  // 「コスト4以下のドラグハートを1枚、自分の超次元ゾーンからバトルゾーンに出す」（超次元ゾーンから出す）
  {
    const mh = s.match(/^(コスト\d+以下の[^。]*?)を(\d+)(?:枚|体|つ)(まで)?、?自分の超次元ゾーンから(?:バトルゾーンに)?出(?:す|してもよい)。?$/);
    if (mh) return [{ k: "pick", from: "hyper", n: +mh[2], upTo: !!mh[3], may: /してもよい|まで/.test(s), to: "battle", f: parseFilter(mh[1]), cond: mh[1] }];
  }
  // 「プレイヤーを1人選ぶ。そのプレイヤーは自身の墓地をシャッフルし、山札の下に置く。」（パーリ騎士の心絵）
  {
    if (/^プレイヤーを1人選ぶ。?$/.test(s)) return [{ k: "plsel" }];
    const mp = s.match(/^そのプレイヤーは自身の(墓地|手札|マナゾーン)(?:のカード)?(?:をすべて)?(?:を)?(シャッフルし、)?山札の(?:一番)?下に置く。?$/);
    if (mp) return [{ k: "plall", from: ZONE[mp[1]], to: "deck", bottom: true, shuf: !!mp[2], text: s.replace(/。$/, "") }];
  }
  // 「コストの合計が7以下になるように、クリーチャーを2体まで自分の手札またはマナゾーンから出す」（ドギラゴン逆）
  {
  const mq = s.match(/^コストの合計が(\d+)以下になるように、(.*?)(?:を|の)(\d+)(?:体|枚)(まで)?(?:自分の)?(手札|マナゾーン|墓地)(?:または(?:自分の)?(手札|マナゾーン|墓地))?から(?:コストを支払わずに)?(?:バトルゾーンに)?出(?:す|してもよい)。?$/); if (mq) {
    const f = parseFilter(mq[2].replace(/^自分の/, "") + (/クリーチャー/.test(mq[2]) ? "" : "クリーチャー"));
    return [{ k: "pick", from: ZONE[mq[5]], ...(mq[6] ? { from2: ZONE[mq[6]] } : {}), n: +mq[3], upTo: !!mq[4], may: true, to: "battle", sumMax: +mq[1], f, cond: `${mq[2]}（コストの合計${mq[1]}以下）` }];
  }
  }
  // 「自分の他のクリーチャーを1体、バトルゾーンから手札に戻してもよい」（マーシャル・タッチ）
  {
    const mt = s.match(/^自分の(他の)?([^。]*?)を(\d+)(?:体|枚)(まで)?、?バトルゾーンから(?:自分の)?手札に戻(?:す|してもよい)。?$/);
    if (mt) return [{ k: "pick", from: "battle", n: +mt[3], upTo: !!mt[4], may: /もよい/.test(s), to: "hand", ...(mt[1] ? { other: true } : {}), f: parseFilter(mt[2]), cond: mt[2] }];
  }
  // 「それが「ビビッドロー」を持つカードなら、コストを支払わずに使ってもよい」（見たカードが条件に合えば使う）
  {
    const mv = s.match(/^それが「([^」]+)」を持つカードなら、コストを支払わずに(?:使っ|唱え|召喚し)てもよい。?$/);
    if (mv) return [{ k: "pick", from: "look", n: 1, may: true, to: "cast", f: { loose: true }, cond: `「${mv[1]}」を持つカード` }];
  }
  // 探索：「自分の山札から進化クリーチャーを探索し、1枚を公開してから手札に加える」「自分の墓地から〜を探索し、1枚をバトルゾーンに出す」
  {
    const mx = s.match(/^自分の(山札|墓地)から(.+?)を探索し、(\d+)(?:枚|体)を(?:公開して(?:から)?)?(手札に加え|バトルゾーンに出|マナゾーンに置|墓地に置)(?:る|す|く|してもよい|いてもよい|てもよい)。?$/);
    if (mx) {
      const f = parseFilter(mx[2].replace(/^自分の/, ""));
      return [{ k: "pick", from: ZONE[mx[1]], n: +mx[3], upTo: false, may: true, to: { 手札に加え: "hand", バトルゾーンに出: "battle", マナゾーンに置: "mana", 墓地に置: "grave" }[mx[4]], bottom: false, tap: false, f, cond: mx[2] }];
    }
  }
  // マジボンバー：「コスト5以下のクリーチャーを1体、自分の手札または山札の上から、バトルゾーンに出してもよい」
  {
    const mb = s.match(/^(コスト\d+以下の[^。]*?)を1(?:体|枚)、?自分の手札または山札の上から、?(?:バトルゾーンに)?出(?:す|してもよい)。?$/);
    if (mb) return [{ k: "pick", from: "look", from2: "hand", n: 1, may: true, to: "battle", f: parseFilter(mb[1]), cond: mb[1] }, { k: "rest", to: "deck", bottom: false, shuffle: false }];
  }
  // 「このクリーチャーに含まれるカードの枚数まで、山札の上からマナゾーンに置く」（ゴルギーオージャー）
  if (/^このクリーチャーに含まれるカードの枚数まで、自分の山札の上からマナゾーンに置く/.test(s)) return [{ k: "top", n: 1, per: "cards", upTo: true, may: true, tap: false, to: "mana" }];
  // 邪眼左神エンドレス：各プレイヤーが自分のクリーチャー2体を選び、1体をもう1体の下に置く
  if (/^各プレイヤー1人につき、そのプレイヤーのクリーチャーを2体選び、そのうち1体をもう1体の下に置いてもよい/.test(s))
    return [{ k: "stack2", may: true }, { k: "opp", text: "相手も、自身のクリーチャーを2体選び、そのうち1体をもう1体の下に置いてもよい（相手が自分で処理）" }];
  // ダークマテリアルコンプレックス：山札の上から1枚を表向きにして、このクリーチャーの下に置く
  {
    const dm = s.match(/^自分の山札の上から(\d+)枚を表向きにして、このクリーチャーの下に置いてもよい/);
    if (dm) return [{ k: "deckunder", n: +dm[1], may: true }];
  }
  // サバキZ（手札から使う別の方法：altAbilities で処理）と、裁きの紋章呪文を唱えた後にシールドの上へ置く処理（使う手順で処理）は、効果の手順に入れない
  let m;
  // ハイパーモードを解放する（次の自分のターンのはじめまで）：このクリーチャー／そのクリーチャー／自分の超化獣1体を選ぶ／すべて
  if ((m = s.match(/^(?:次の自分のターンのはじめまで、|自分のターンのはじめまで、)?(このクリーチャー|そのクリーチャー|その(?:1体|クリーチャー)|自分の(超化獣)?クリーチャー(?:(\d+)体|すべて))の?ハイパーモードを解放する(し、「ブロッカー」を与える)?。?$/))) {
    const w = m[1];
    const blocker = !!m[4];
    if (w === "このクリーチャー") return [{ k: "hyperon", target: "self", blocker }];
    if (/^その/.test(w)) return [{ k: "hyperon", target: "last", blocker }];
    if (/すべて$/.test(w)) return [{ k: "hyperon", target: "all", hp: !!m[2], blocker }];
    return [{ k: "pick", from: "battle", n: +m[3], upTo: false, may: false, to: "hyperon", f: {}, needHp: true, cond: m[2] ? "超化獣" : "ハイパーモードを持つクリーチャー" }];
  }
  // 表向きでシールドゾーンにある間の常在能力（裁きの紋章の「唱えられなくする効果を無視する」など）は、唱えた時の手順に入れない
  if (/^このカードがシールドゾーンに表向きであれば、/.test(s)) return [];
  if (/^サバキZ$/.test(s) || /^この呪文を自分の手札から唱えた後、.*シールド(?:いずれか)?1つの上に/.test(s)) return [];
  if ((m = s.match(/^カードを(\d+)枚(まで)?引(?:く|いてもよい)。?$/))) return [{ k: "draw", n: +m[1], may: !!m[2] || /てもよい/.test(s), upTo: !!m[2] }];
  // シールドゾーンの表向きのカードを墓地に置く／裏向きにする（堕天ノ黒帝・ギラメシアなど。束の下は数えず、一番上のカードだけ）
  if ((m = s.match(/^(?:すべての|自分の)?シールドゾーンにある表向きのカードを(?:合計)?(\d+)枚(まで)?選び、(?:持ち主の)?墓地に置く。?$/)))
    return [{ k: "pick", from: "shield", n: +m[1], upTo: !!m[2], may: false, to: "grave", f: {}, upOnly: true, cond: "表向きのシールド" }];
  if (/^この呪文をコストを支払わずに唱える。?$/.test(s)) return [{ k: "self", to: "cast" }];
  // ギャラクシールド：表向きのシールドにあれば、コストを支払ったものとして召喚する
  if (/^このクリーチャーが表向きで自分のシールドゾーンにあれば、コストを支払ったものとして召喚する。?$/.test(s)) return [{ k: "self", to: "battle" }];
  // 「自分のシールドゾーンにあるカードを1枚表向きにしてもよい」（カイザー・ルピア）：裏向きのシールドを選んで表向きにする
  if ((m = s.match(/^自分のシールド(?:ゾーンにある(?:裏向きの)?カード)?を(\d+)(?:枚|つ)(まで)?(?:選び、)?表向きに(する|してもよい)。?$/)))
    return [{ k: "pick", from: "shield", n: +m[1], upTo: !!m[2], may: m[3] === "してもよい", to: "flipup", downOnly: true, f: {}, cond: "裏向きのシールド" }];
  if ((m = s.match(/^自分のシールドゾーンにある表向きのカードを(\d+)枚(?:、)?裏向きにしてもよい。?$/)))
    return [{ k: "pick", from: "shield", n: +m[1], upTo: false, may: true, to: "flip", f: {}, upOnly: true, cond: "表向きのシールド" }];
  // 「自分のシールドゾーンにある表向きのカード1枚につき」「自分の表向きのシールド1つにつき」カードを引く
  if ((m = s.match(/^自分の(マナゾーン|バトルゾーン|墓地)にある(.*?)(?:カード|クリーチャー)?(?:1枚|1体)につき、カードを(\d+)枚引(?:く|いてもよい)。?$/))) {
    const zone = ZONE[m[1]];
    const w = m[2] + (zone === "battle" || /クリーチャー/.test(s.slice(0, s.indexOf("につき"))) && !/カード$/.test(s.slice(0, s.indexOf("につき"))) ? "クリーチャー" : "");
    return [{ k: "draw", n: +m[3], per: { zone, f: m[2] ? parseFilter(w) : {} , w: m[2] }, may: /てもよい/.test(s) }];
  }
  if ((m = s.match(/^自分の(?:シールドゾーンにある表向きのカード|表向きのシールド)(?:1枚|1つ)につき、カードを(\d+)枚引(?:く|いてもよい)。?$/))) return [{ k: "draw", n: +m[1], per: "shieldup", may: /てもよい/.test(s) }];
  // 「（その後、）相手のタップしているクリーチャー1体につき、カードを1枚引く」（フラッシュ・スパーク・ボルシャック・マントラなど。照合4）：相手の盤面で数える
  if ((m = s.match(/^(?:その後、)?(?:バトルゾーンにある)?(相手のタップしているクリーチャー1体)につき(?:、カードを(\d+)枚|(\d+)枚、カードを)引(く|いてもよい)。?$/))) {
    const p6 = s6Per(m[1]);
    if (p6) return [{ k: "draw", n: +(m[2] || m[3]), per: { s6: p6 }, may: m[4] !== "く" }];
  }
  // 「山札の上から1枚目を〜そのシールドの上に裏向きで置く」（シールド化したカードの上に重ねる）
  if ((m = s.match(/^自分の山札の上から1枚目を(裏向きで|裏向きのまま|表向きで|表向きのまま)、?そのシールドの(上|下)に置く。?$/)))
    return [{ k: "shieldstack", what: "deck", n: 1, up: !/^裏向き/.test(m[1]), pos: m[2] === "上" ? "top" : "under", target: "moved", must: true }];
  if ((m = s.match(/^カードを(\d+)枚引き、自分の手札を(\d+)枚捨てる。?$/))) return [{ k: "draw", n: +m[1] }, { k: "pick", from: "hand", n: +m[2], to: "grave", f: {}, cond: "" }];
  // マナドライブ：「自分のマナゾーンのカードが5枚以上で火文明があれば、〜」（満たさなければ、この能力の残りは飛ばす）
  if ((m = s.match(/^自分のマナゾーンのカードが(\d+)枚以上で(.+?)があれば、(.*)$/))) {
    ctx.md = true;
    return [{ k: "md", n: +m[1], what: m[2] }, ...parseSentence2(m[3], ctx)];
  }
  // 「各プレイヤーは自身の〜」：自分のぶんを処理し、相手のぶんは省略
  if ((m = s.match(/^各プレイヤーは、?(?:自身の|自分の)(.+)$/))) {
    const r = parseSentence2("自分の" + m[1].replace(/自身の/g, "自分の"), { ...ctx });
    if (r.length && r.every((x) => x.k !== "manual" && x.k !== "opp")) return [...r, ...eachOppAll1(s, s0, ctx)];
  }
  if ((m = s.match(/^各プレイヤーは、?(?:それぞれ)?(.+)$/))) {
    const r = parseSentence2(m[1].replace(/自身の/g, "自分の"), { ...ctx });
    if (r.length && r.every((x) => x.k !== "manual" && x.k !== "opp")) return [...r, ...eachOppAll1(s, s0, ctx)];
  }
  // 「自分のクリーチャーの数が相手より多ければ、〜」（G城など）：対戦では相手の盤面と比べる。一人回しでは相手の盤面がないので満たすものとして扱う
  if ((m = s.match(/^自分のクリーチャーの数が相手より(多|少な)ければ、(.+)$/))) {
    const g = ++gid;
    const rest = parseSentence2(m[2], ctx);
    return [{ k: "if", c: { cmp: m[1] === "多" ? "more" : "less" }, text: `自分のクリーチャーの数が相手より${m[1]}ければ`, g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
  }
  // 「〜ければ／〜たら／〜場合／〜ていれば、〜」（ガチンコ・ジャッジの「自分が勝ったら」も）：盤面で確かめられる条件は自動、だめなら答えてもらう
  {
    const r = parseCondX(s, ctx);
    if (r) return r;
  }
  // 「〈自分の盤面の条件〉があれば、〜」：処理するときに盤面で確かめ、満たさなければこの文の残りを飛ばす
  if ((m = s.match(/^(.{2,40}?)(であれば|あれば|なければ|なら)、(.+)$/))) {
    const cnd = m[1].replace(COND_PREFIX, "");
    const c = parseIf(cnd);
    const rest0 = c ? parseSentence2(m[3], ctx) : null;
    // 「それが〜なら、手札に加える」など、見たカードの続きの文は、あとの専用の読み方にまかせる
    if (c && !(c.ref && rest0.some((x) => x.k === "manual"))) {
      const g = ++gid;
      const rest = rest0;
      return [{ k: "if", c: { ...c, neg: m[2] === "なければ" }, text: cnd + m[2], g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
    }
  }
  // 盤面の条件が読み取れないときは、「条件を満たしているか」をこちらで答えてもらい、満たしていれば続きを自動で処理する
  if ((m = s.match(/^(.{4,80}?)(であれば|あれば|なければ|なら)、(.+)$/)) && !/^(?:次の|このターン|そのターン|それ以外)/.test(m[1]) && !/(?:の中から|から選|選んで|してもよい|てもよい)/.test(m[1])) {
    const g = ++gid;
    const rest = parseSentence2(m[3], ctx);
    const c2 = parseIf(m[1].replace(COND_PREFIX, ""));
    if (c2 && rest.length && rest.every((x) => x.k !== "manual")) return [{ k: "if", c: { ...c2, neg: m[2] === "なければ" }, text: m[1].replace(COND_PREFIX, "") + m[2], g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
    if (rest.length && rest.every((x) => x.k !== "manual")) return [{ k: "ask", neg: m[2] === "なければ", text: m[1].replace(COND_PREFIX, "") + m[2], g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
  }
  if (/^このクリーチャーの◆能力を使う。?$/.test(s)) return [{ k: "diamond" }];
  // タップ・アンタップ
  if ((m = s.match(/^(?:この(?:クリーチャー|カード)を)?(アンタップ|タップ)(?:する|してもよい)。?$/))) return [{ k: "tapself", tap: m[1] === "タップ", may: mayOf(s) }];
  if ((m = s.match(/^(?:バトルゾーンにある)?自分の(.*?)(?:カード)?をすべて(アンタップ|タップ)(?:する|してもよい)。?$/)) && !/相手/.test(m[1])) {
    const zone = /^マナゾーン/.test(m[1]) ? "mana" : "battle";
    const w = m[1].replace(/^マナゾーンの/, "");
    return [{ k: "tapall", zone, f: parseFilter(w), cond: w, tap: m[2] === "タップ", may: mayOf(s) }];
  }
  if ((m = s.match(/^(?:バトルゾーンにある)?自分の(.*?)を(\d+)(?:体|枚|つ)(まで)?(アンタップ|タップ)(?:する|してもよい)。?$/)) && !/相手/.test(m[1])) {
    const from = /^マナゾーンの/.test(m[1]) ? "mana" : "battle";
    const w = m[1].replace(/^マナゾーンの/, "");
    return [{ k: "pick", from, n: +m[2], upTo: !!m[3], may: mayOf(s), to: m[4] === "タップ" ? "tap" : "untap", f: parseFilter(w), cond: w }];
  }
  // 自分の手札・墓地・マナなどのカードをすべて動かす
  if ((m = s.match(/^自分の手札をすべて捨て(?:る|てもよい)。?$/))) return [{ k: "all", from: "hand", to: "grave", may: mayOf(s), f: {} }];
  if ((m = s.match(/^自分の(手札|墓地|マナゾーン|シールド)(?:の|にある)?(?:カード)?をすべて(.*)$/))) {
    const to = destOf(m[2]);
    if (to) return [{ k: "all", from: ZONE[m[1]] || "shield", to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", tap: /タップして/.test(m[2]), may: mayOf(m[2]), f: {} }];
  }
  // 手早く読める短い文（マナを裏向きにする・山札の上を墓地へ・自分のシールドをブレイクするなど）
  {
    let q;
    if ((q = s.match(/^自分のマナゾーン(?:にある|の)カードを(\d+)枚、?(まで)?裏向きにして(?:もよい)。?$/))) return [{ k: "pick", from: "mana", n: +q[1], upTo: !!q[2], may: true, to: "flip", f: {}, cond: "" }];
    if ((q = s.match(/^自分の山札の上から(\d+)枚(まで)?(?:を)?(裏向きのまま)?(?:自分の)?(墓地|マナゾーン)に置(?:く|いてもよい)。?$/))) return [{ k: "top", n: +q[1], up: q[4] === "墓地", tap: false, to: ZONE[q[4]], may: !!q[2] || /てもよい/.test(s), ...(q[2] ? { upTo: true } : {}) }];
    if ((q = s.match(/^自分の山札の上から1枚目を(?:自分の)?マナゾーンに置(?:く|いてもよい)。?$/))) return [{ k: "top", n: 1, up: false, tap: false, to: "mana", may: /てもよい/.test(s) }];
    // 覚醒・龍解：このクリーチャー（ドラグハート）を裏返す
    if ((q = s.match(/^この(?:クリーチャー|ドラグハート|カード)を(?:コストが?の?大きい(?:ほう|方)|クリーチャー側|フォートレス側|ウエポン側)(?:に|へ)裏返(?:す|し、アンタップする|してもよい|し、アンタップしてもよい)。?$/))) return [{ k: "flipself", may: /てもよい/.test(s), untap: /アンタップ/.test(s), text: s.replace(/。$/, "") }];
    if ((q = s.match(/^このクリーチャーを(?:持ち主の|自分の)?手札に戻(?:す|してもよい)。?$/))) return [{ k: "self", to: "hand", bottom: false, may: /てもよい/.test(s) }];
    if ((q = s.match(/^自分の山札の上から(\d+)枚(?:目)?を(?:すべてのプレイヤーに|相手に)見せる。?$/))) {
      ctx.src = "look";
      return [{ k: "look", n: +q[1], open: true }];
    }
    if ((q = s.match(/^自分の手札を(\d+)枚(まで)?超次元ゾーンに置(?:く|いてもよい)。?$/))) return [{ k: "pick", from: "hand", n: +q[1], upTo: !!q[2], may: !!q[2] || /てもよい/.test(s), to: "hyper", f: {}, cond: "" }];
    if ((q = s.match(/^自分の山札をシャッフルし、(?:その後、)?(?:自分の)?上から(\d+)枚(?:目)?を表向きにする。?$/))) {
      ctx.src = "look";
      return [{ k: "shuffle" }, { k: "look", n: +q[1], open: true }];
    }
    // 「それをコストを支払わずに実行してもよい。そうしなければ、手札に加えるかマナゾーンに置く」（創世竜 ゴルギーネクスト）
    if (ctx.src === "look" && /^それを、?コストを支払わずに(?:実行|使用|使)(?:し)?てもよい。?$/.test(s)) return [{ k: "pick", from: "look", n: 1, upTo: true, may: true, to: "cast", f: {}, cond: "コストを支払わずに実行するカード" }];
    if (/^(?:そうしなければ、?)?(?:それを)?手札に加えるか(?:自分の)?マナゾーンに置く。?$/.test(s))
      return [{ k: "modes", n: 1, elsePrev: true, text: "表向きにしたカードを手札に加えるか、マナゾーンに置く", options: [{ text: "手札に加える", steps: [{ k: "rest", to: "hand", bottom: false, shuffle: false }] }, { text: "マナゾーンに置く", steps: [{ k: "rest", to: "mana", bottom: false, shuffle: false }] }] }];
    if (ctx.src && /^(?:その後、)?(?:それら?を)?好きな順序で(?:元に|山札の上に)戻す。?$/.test(s)) return [{ k: "rest", to: "deck", bottom: false, shuffle: false, ordered: true }];
    if (/^このクリーチャーが表向きで(?:自分の)?シールドゾーンにあれば、コストを支払ったものとして召喚する。?$/.test(s) || /^この(?:呪文|カード)を唱えるコストを\d+少なくする。?$/.test(s) || /^ただし、?コストは\d+以下にはならない。?$/.test(s)) return [{ k: "note", text: s.replace(/。$/, "") }];
    if ((q = s.match(/^自分の手札を(\d+)枚(まで)?選(?:び、|んで)捨てる。?$/))) return [{ k: "pick", from: "hand", n: +q[1], upTo: !!q[2], may: !!q[2], to: "grave", f: {}, cond: "" }];
    if ((q = s.match(/^自分のシールドを(\d+)つ(?:見る|見てもよい)。?$/))) return [{ k: "pick", from: "shield", n: +q[1], may: /てもよい/.test(s), to: "view", f: {}, cond: "シールド" }];
    if ((q = s.match(/^自分の山札の上から1枚目を裏向きのまま、?(?:新しい)?シールド(?:として)?(?:自分の)?シールドゾーンに(?:加え|置)(?:る|く|てもよい|いてもよい)。?$/))) return [{ k: "top", n: 1, up: false, tap: false, to: "shield", may: /てもよい/.test(s) }];
    if ((q = s.match(/^自分の山札の上から(\d+)枚(?:目)?を(?:すべてのプレイヤーに|相手に)見せてもよい。?$/))) {
      ctx.src = "look";
      return [{ k: "look", n: +q[1], may: true, open: true }];
    }
    if (/^この呪文をコストを支払わずに唱えてもよい。?$/.test(s)) return [{ k: "self", to: "cast", may: true }];
    // スマッシュ・バースト／ラスト・バースト：このカードの呪文側を唱える
    if ((q = s.match(/^このカードの呪文側を(、?バトルゾーンに置いたまま)?、?コストを支払わずに唱え(てもよい|る)。?$/))) return [{ k: "self", to: "cast", may: q[2] === "てもよい", spellSide: true, stay: !!q[1] }];
    if ((q = s.match(/^自分のマナゾーンにあるカードと同じ文明を持つ、?(コスト\d+以下の[^、。]*?)を(\d+)(?:枚|つ|体)、自分の超次元ゾーンから出(?:し、このクリーチャーに装備する|す)。?$/))) return [{ k: "pick", from: "hyper", n: +q[2], may: false, to: "battle", f: parseFilter(q[1]), cond: `${q[1]}（マナと同じ文明）` }];
    if ((q = s.match(/^(?:その)?攻撃の後、このクリーチャーを(破壊する|手札に戻す)。?$/))) return [{ k: "afteratk", to: q[1] === "破壊する" ? "grave" : "hand", text: s.replace(/。$/, "") }];
    if ((q = s.match(/^(種族|文明)を1つ選ぶ。?$/))) {
      ctx.chooseW = q[1];
      return [{ k: "choosew", what: q[1] }];
    }
    if (ctx.chooseW && /(?:選んだ|その)(?:種族|文明)/.test(s)) return [{ k: "cdefer", text: s }];
    if ((q = s.match(/^(?:そうしたら、)?([^、。]+?)(・W)?・メクレイド(\d+|∞)(?:する|してもよい)。?$/))) {
      const may = /してもよい/.test(s);
      const dbl = !!q[2];
      if (q[3] === "∞") q[3] = "9999"; // 担当 twin：メクレイド∞（コストの上限なし：無弦皇 ジャッキー）
      return [
        { k: "look", n: dbl ? 6 : 3, ...(may ? { may: true } : {}) },
        // 「マジック+アビス・メクレイド」：どちらかの種族を持てばよい。face：ツインパクトは面ごとに（コスト・種族を）調べる（その面だけ使える）
        { k: "pick", from: "look", n: dbl ? 2 : 1, upTo: true, may: true, to: "cast", f: { ...(/\+/.test(q[1]) ? { max: +q[3], any: q[1].split("+").map((w) => ({ word: w.trim() })) } : parseFilter(`コスト${q[3]}以下の${q[1]}`)), face: true }, cond: q[3] === "9999" ? `${q[1]}（コストの上限なし）` : `コスト${q[3]}以下の${q[1].replace(/\+/g, "か")}` },
        { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
      ];
    }
    if (ctx.src && (q = s.match(/^(?:それを|それ|残りを)?(墓地に置く|山札の(?:一番)?下に置く|手札に加える)。?$/))) return [{ k: "rest", to: q[1] === "墓地に置く" ? "grave" : q[1] === "手札に加える" ? "hand" : "deck", bottom: /山札/.test(q[1]), shuffle: false }];
    if (/^その「S・トリガー」は使えない。?$/.test(s)) return [{ k: "note", text: "（S・トリガーは使えない）" }];
    if ((q = s.match(/^自分のシールドを(\d+)つブレイク(?:する|してもよい)。?$/))) return [{ k: "pick", from: "shield", n: +q[1], may: /してもよい/.test(s), to: "hand", f: {}, cond: "" }];
  }
  // このクリーチャーが自分のシールドをブレイクする（自分のシールドを手札に加える）
  if ((m = s.match(/^このクリーチャーは自分のシールドを(\d+)つブレイクする。?$/))) return [{ k: "pick", from: "shield", n: +m[1], to: "hand", f: {}, cond: "" }];
  // 「パワー4000以下のクリーチャーをすべて破壊する」など、両方のプレイヤーのクリーチャーが対象：自分の分を処理し、相手の分は省略
  if ((m = s.match(/^(.*?)クリーチャーをすべて(破壊する|持ち主の手札に戻す|持ち主のマナゾーンに置く|持ち主の墓地に置く|持ち主の山札の(?:一番)?下に置く)。?$/)) && !/相手|自分|プレイヤー|そ(?:の|れ)/.test(m[1])) {
    const to = destOf(m[2]);
    const f = parseFilter(m[1] + "クリーチャー");
    if (to && !f.loose) return [{ k: "all", from: "battle", to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", f, cond: m[1] + "クリーチャー", both: true }, { k: "oact", who: "all", zone: "battle", n: 99, ...oDest(m[2]), f, tapf: null, cond: m[1] + "クリーチャー", text: `相手の${m[1]}クリーチャーをすべて${m[2].replace(/持ち主の/, "")}` }];
  }
  // 「そのカードの『このクリーチャーが出た時』で始まる能力を1つ使ってもよい」など、他のカードの「出た時」の能力を使う
  if (BORROW.test(s)) {
    const cm = s.match(/^こうして(.*?)を(?:捨て|手札に戻し|墓地に置い|出し|マナゾーンに置い)たら、/) || s.match(/^その(?:カード|クリーチャー)が(.*?)なら、/);
    const om = s.match(/^自分の他の(.*?)(?:1体)?の、/);
    if (cm || om || /^(?:その|それ)/.test(s)) {
      const cond = cm ? cm[1] : om ? om[1] : "";
      return [{ k: "borrow", ref: om ? "battle" : "prev", may: /てもよい/.test(s), f: cond ? parseFilter(cond) : {}, cond }];
    }
  }
  if (/^Jトルネード(?:して|する)(?:もよい)?。?$/.test(s)) return [{ k: "pick", from: "battle", n: 1, may: /てもよい/.test(s), to: "hand", f: parseFilter("ジョーカーズ"), cond: "自分の他のジョーカーズ（Jトルネード）", other: true }];
  if ((m = s.match(/^自分の手札を(\d+)枚(まで)?捨て(?:る|てもよい)。?$/))) return [{ k: "pick", from: "hand", n: +m[1], upTo: !!m[2], may: mayOf(s), to: "grave", f: {}, cond: "" }];
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を(?:表向きにし(?:て|、))?(タップして)?(マナゾーン|墓地|シールドゾーン|手札)に(?:(タップして))?(?:置|加え)(?:く|る|いてもよい|てもよい)。?$/)) || (m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を(表向きで|表向きにして)?(シールド)化(?:する|してもよい)。?$/)))
    return [{ k: "top", n: +m[1], up: m[3] === "シールド" && !!m[2], tap: m[3] !== "シールド" && !!(m[2] || (m[4] && m[3] === "マナゾーン")), to: ZONE[m[3]] || (m[3] === "シールド" ? "shield" : "hand"), may: mayOf(s) }];
  if ((m = s.match(/^自分の山札の上から(\d+)枚を(?:見る|表向きにする|見てもよい|表向きにしてもよい)。?$/))) {
    ctx.src = "look";
    return [{ k: "look", n: +m[1], may: mayOf(s), ...(/表向き/.test(s) ? { open: true } : {}) }];
  }
  if ((m = s.match(/^自分の山札の上から(\d+)枚を見て、(.*)$/))) {
    ctx.src = "look";
    const d = parseDistribute(m[2], "look");
    return d ? [{ k: "look", n: +m[1] }, ...d] : [{ k: "look", n: +m[1] }, { k: "manual", text: m[2] }];
  }
  if (/^自分の山札を見る。?$/.test(s)) {
    ctx.src = "deck";
    return [];
  }
  if ((m = s.match(/^自分の山札を見て、(.*)$/))) {
    ctx.src = "deck";
    s = m[1];
  }
  if (/^(?:その後、)?(?:自分の)?山札をシャッフルする。?$/.test(s)) return [{ k: "shuffle" }];
  if ((m = s.match(/^(?:(\d+)回)?GR召喚(?:を(\d+)回)?(?:する|してもよい)。?$/))) return [{ k: "gr", n: num(m[1] || m[2]), may: mayOf(s) }];
  if ((m = s.match(/^自分の山札の上から(\d+)枚目を(?:見る|表向きにする)。?$/))) {
    ctx.src = "look";
    return [{ k: "look", n: 1 }];
  }
  // 「それを、山札の一番下に置いてもよい」「それがドラゴンなら出す」：直前に見たカードについて
  if (ctx.src && (m = s.match(/^それを、?(.+)$/))) {
    const d = parseDistribute("1枚を" + m[1].replace(/。$/, ""), ctx.src);
    if (d) return d;
  }
  if (ctx.src && (m = s.match(/^それが(.+?)(?:なら|であれば)、?(.+)$/)) && !/^(?:すべて|全て)/.test(m[1])) {
    const d = parseDistribute(m[1].replace(/の?(?:クリーチャー|カード)?$/, (x) => x) + "を1枚" + m[2].replace(/。$/, ""), ctx.src);
    if (d && d.every((x) => x.k === "pick")) return d.map((x) => ({ ...x, may: true }));
  }
  if (/^残り/.test(s) && ctx.src) {
    const d = parseDistribute(s.replace(/。$/, ""), ctx.src);
    if (d) return d;
  }
  if ((m = s.match(/^自分のシールドを(\d+)(?:つ|枚)(まで)?(?:選び、|、)?(手札に加え|手札に戻|墓地に置|マナゾーンに置)(?:る|す|く|てもよい|いてもよい|してもよい)。?$/))) return [{ k: "pick", from: "shield", n: +m[1], upTo: !!m[2], may: mayOf(s), to: destOf(m[3]), f: {}, cond: "" }];
  if ((m = s.match(/^自分の手札(?:から)?(.*?)を(\d+)枚(まで)?、?(マナゾーンに(?:タップして)?置|墓地に置|山札の(?:一番)?下に置|山札の上に置|シールド(?:ゾーンに|化)|(?:バトルゾーンに)?出)(.*)。?$/))) {
    const to = destOf(m[4]);
    return [{ k: "pick", from: "hand", n: +m[2], upTo: !!m[3], may: mayOf(m[5]) || !!m[3], to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", tap: /タップして/.test(m[4]), f: parseFilter(m[1]), cond: m[1] || "" }];
  }
  { const c2 = oppCont2(s, ctx); if (c2) return c2; } // 担当 相手に頼む2：直前の手順の続き（フリーズ・見たシールドの続き。src/fx/oall2.js）
  // 直前に相手のクリーチャーを選んだ続き（バトルさせる・パワーを下げるなど）
  if (ctx.lastOpp && !/その捨てたカードと同じコスト/.test(s) && /^(?:それ|その|そのクリーチャー|このターン、そのクリーチャー|そのターン、そのクリーチャー|次の(?:自分|相手)の[^、]*、そのクリーチャー|ただし|その選んだ)/.test(s)) return [{ k: "opp", text: s0 }];
  {
    const g = parseGrant(s);
    if (g) return [g];
  }
  if (/^ただし、その「S・トリガー」は使えない/.test(s)) return [{ k: "note", text: "（S・トリガーは使えない）" }];
  // 「それがすべてジョーカーズなら、その中からクリーチャーを1体出す」（キング・ザ・スロットンなど）：見ているカードがすべて条件に合うときだけ選べる
  if ((m = s.match(/^(?:それ|それら)が(?:すべて|全て|\d+枚とも)(.+?)(?:なら|であれば)、(その中から.*)$/)) && ctx.src) {
    const d = parseDistribute(m[2].replace(/。$/, ""), ctx.src);
    if (d) return d.map((x) => (x.k === "pick" ? { ...x, allOf: parseFilter(m[1]), allCond: m[1] } : x));
  }
  if (/^(?:そのうち|その中から)/.test(s) && ctx.src) {
    const d = parseDistribute(s.replace(/。$/, ""), ctx.src);
    if (d) {
      if (ctx.src === "deck" && !d.some((x) => x.k === "rest")) ctx.needShuffle = true;
      return d;
    }
  }
  // 「自分のマナゾーンにあるカードの枚数よりコストが小さい、進化ではないクリーチャーを1体、自分のマナゾーンから出してもよい」（轟腕のR ダグラジャパニカン）
  if ((m = s.match(/^自分のマナゾーンにあるカードの枚数よりコストが小さい、?(.*?)を(\d+)(?:体|枚)、?自分の(マナゾーン|墓地|手札)から(タップして)?(?:出|召喚)(?:す|して)(?:も|)(?:よい)?。?$/))) {
    const f = parseFilter(m[1]);
    return [{ k: "pick", from: ZONE[m[3]], n: +m[2], upTo: false, may: mayOf(s), to: "battle", bottom: false, tap: !!m[4], f: { ...f, manaLt: true }, cond: `マナの枚数よりコストが小さい${m[1]}` }];
  }
  // 「〈条件〉をN枚、自分の墓地から手札に戻す」など
  // 1つ目の書き方は「〈条件〉を」に「その後」「につき」（前の文・数え方）がまざっていない時だけ（まざっていると文を分けて読む）
  let m1 = null;
  if (((m = m1 = s.match(/^(.*?)(?:を)?(\d+|好きな数)(?:枚|体|つ)?(まで)?、?自分の(墓地|マナゾーン|手札|山札|シールドゾーン)から(?:自分の)?(.*)$/)) && !/その後|につき|。|[しきえり]、/.test(m1[1])) || ((m1 = null), (m = s.match(/^自分の(墓地|マナゾーン|手札|山札|シールドゾーン)から、?(.*?)を(\d+)(?:枚|体)?(まで)?(?:選び、)?(?:自分の)?(.*)$/)))) {
    let cond, n, upTo, zone, rest;
    if (!m1) [, zone, cond, n, upTo, rest] = m;
    else [, cond, n, upTo, zone, rest] = m;
    const to = destOf(rest);
    if (to && !/相手/.test(cond)) {
      const from = ZONE[zone];
      const st = [{ k: "pick", from, n: n === "好きな数" ? 99 : +n, upTo: !!upTo || n === "好きな数", may: mayOf(rest) || !!upTo, to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", tap: /タップして/.test(rest), f: parseFilter(cond), cond: cond || "" }];
      if (from === "deck") ctx.needShuffle = true;
      return st;
    }
  }
  // ---- シールドの束：「山札の上から1枚目を表向きにして、自分のシールド1つの上に置く」「裏向きのまま、自分のシールドいずれかの下に置いてもよい」（シールド・プラスなど） ----
  // 「自分の山札の上から2枚を裏向きでこのシールドの下に置く」（G城 ザ・ラムーン）：このカード（シールド）の束へ
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を、?(裏向きのまま|裏向きで|表向きで|表向きにして|表向きのまま)、?この(?:シールド|G城|カード)の(上|下)に置(?:く|いてもよい)。?$/)))
    return [{ k: "shieldstack", what: "deck", n: +m[1], up: !/^裏向き/.test(m[2]), pos: m[3] === "上" ? "top" : "under", target: "self", may: mayOf(s) }];
  if ((m = s.match(/^自分の山札の上から1枚目を(裏向きのまま|表向きにして|表向きのまま)、?自分のシールド(?:の?いずれか)?(?:1つ)?の(上|下)に(?:、)?置(?:く|いてもよい)。?$/)))
    return [{ k: "shieldstack", what: "deck", up: m[1] !== "裏向きのまま", pos: m[2] === "上" ? "top" : "under", may: mayOf(s) }];
  // シールド・プラスの変形：「1枚を裏向きで…シールド1つの下に」「上から5枚まで…シールドいずれかひとつの下に」「各シールドの下に」「シールド1つにつき…そのシールドの上に」
  {
    const FU = "(裏向きのまま|裏向きで|表向きで|表向きにして|表向きのまま)";
    const upOf = (w) => !/^裏向き/.test(w);
    let q;
    if ((q = s.match(new RegExp(`^自分の山札の上から(\\d+)枚(まで)?(?:を)?、?${FU}、?自分のシールド(?:の?いずれか(?:ひとつ|1つ|1枚)?|1つ|1枚)の(上|下)に(?:、)?(?:加え|置)(?:く|いてもよい|てもよい)。?$`))))
      return [{ k: "shieldstack", what: "deck", n: +q[1], upTo: !!q[2], up: upOf(q[3]), pos: q[4] === "上" ? "top" : "under", may: mayOf(s) }];
    if ((q = s.match(new RegExp(`^自分の山札(?:を|の)上から(\\d+)枚(まで)?、?${FU}、?自分のシールド(?:の?いずれか(?:ひとつ|1つ|1枚)?|1つ|1枚)の(上|下)に(?:、)?(?:加え|置)(?:く|いてもよい|てもよい)。?$`))))
      return [{ k: "shieldstack", what: "deck", n: +q[1], upTo: !!q[2], up: upOf(q[3]), pos: q[4] === "上" ? "top" : "under", may: mayOf(s) }];
    if ((q = s.match(new RegExp(`^自分の山札(?:の上から1枚目を|を上から1枚ずつ)${FU}、?自分の(?:各|すべての)シールドの(上|下)に(?:、)?置(?:く|いてもよい|てもよい)。?$`))))
      return [{ k: "shieldstack", what: "deck", n: 1, each: true, up: upOf(q[1]), pos: q[2] === "上" ? "top" : "under", may: mayOf(s) }];
    if ((q = s.match(new RegExp(`^自分のシールド1つにつき、自分の山札の上から1枚を(?:そのシールドの(上|下)に)?${FU}?(?:で)?(?:そのシールドの(上|下)に)?置(?:く|いてもよい|てもよい)。?$`))))
      return [{ k: "shieldstack", what: "deck", n: 1, each: true, up: !q[3] || upOf(q[3]), pos: (q[1] || q[2]) === "下" ? "under" : "top", may: mayOf(s) }];
  }
  // 「そのうちの1枚を裏向きのまま、新しいシールドとして自分のシールドゾーンに置き、もう1枚を表向きにしてその上に置く」（サッヴァーク 〜正義ノ裁キ〜）
  if (ctx.src === "look" && /^そのうちの1枚を(?:裏向きのまま、?)?(?:新しいシールドとして)?(?:自分の)?シールドゾーンに置き、もう1枚を表向きにしてその上に置く。?$/.test(s))
    return [{ k: "pick", from: "look", n: 1, to: "shield", f: {}, cond: "" }, { k: "shieldstack", what: "look", up: true, pos: "top", target: "moved" }];
  // ---- カードの下に置く／下のカードを動かす ----
  // 「このクリーチャーの下にあるカードを1枚墓地に置いてもよい」（メテオバーン・キズナプラスなど）
  if ((m = s.match(/^このクリーチャーの下にあるカード(?:を(\d+)枚|(\d+)枚を)(?:選び、?|、)?(墓地に置|手札に加|マナゾーンに置)(?:く|いてもよい|てもよい|える|えてもよい)。?$/)))
    return [{ k: "pick", from: "under", n: +(m[1] || m[2]), may: mayOf(s), to: destOf(m[3]), f: {}, cond: "", host: "self" }];
  // 「自分の山札の上から1枚を表向きにし、このクリーチャーの下に置く」
  if ((m = s.match(/^自分の山札の上から(\d+)枚(?:目)?を(?:表向きにして?、?)(?:このクリーチャー|この)の下に置(?:く|いてもよい)。?$/))) {
    ctx.src = "look";
    // するかを先に決めてから表向きにする（モモキングダムXなど）
    return [{ k: "topunder", n: +m[1], may: mayOf(s), host: "self" }];
  }
  // 「このタマシードを自分のNEOクリーチャーまたは進化クリーチャー1体の下に置いてもよい」「それを自分の〜1体の下に置いてもよい」「それをこのクリーチャーの下に置いてもよい」
  if ((m = s.match(/^(このタマシード|このクリーチャー|それ|そのカード)を(?:自分の(.*?)クリーチャー(?:または(.*?)クリーチャー)?(?:1体)?の|このクリーチャーの)下に置(?:く|いてもよい)。?$/))) {
    const hostSelf = /^(?:それ|そのカード)を(?:このクリーチャーの)/.test(s);
    return [{ k: "tuck", what: /^この/.test(m[1]) ? "self" : "that", hostSelf, hostF: /進化|NEO/.test(`${m[2] || ""}${m[3] || ""}`) ? "evo" : "any", may: mayOf(s), cond: s0 }];
  }
  // このクリーチャー自身を動かす
  // 墓地などで誘発する能力の「このクリーチャーが自分の墓地にあれば、」は、置き場所の条件なので読み飛ばす（誘発は置き場所で決める）
  if ((m = s.match(/^この(?:クリーチャー|カード|呪文)が自分の(?:墓地|マナゾーン|超次元ゾーン|手札)にあ(?:れば|り[^、。]*?ば)、(.+)$/))) return parseSentence2(m[1], ctx);
  if ((m = s.match(/^この(?:クリーチャー|フィールド|タマシード)を(?:自分の(?:墓地|マナゾーン|手札)から)?(?:バトルゾーンに)?出(?:す|してもよい)。?$/))) return [{ k: "self", to: "battle", may: mayOf(s) }];
  if ((m = s.match(/^このクリーチャーを(破壊|持ち主の手札に戻|手札に戻|マナゾーンに置|山札の(?:一番)?下に置)(?:する|す|く|してもよい|いてもよい)。?$/))) {
    const to = destOf(m[1]);
    return [{ k: "self", to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", may: mayOf(s) }];
  }
  // 自分のクリーチャーを破壊／手札に戻す／マナに置く
  if ((m = s.match(/^(?:バトルゾーンにある)?自分の(.*?)を(\d+)(?:体|枚)(まで)?(?:選び、)?(破壊する|破壊してもよい|持ち主の手札に戻す|手札に戻す|手札に戻してもよい|マナゾーンに置く|墓地に置く)。?$/)) && !/相手/.test(m[1]))
    return [{ k: "pick", from: "battle", n: +m[2], upTo: !!m[3], may: mayOf(s), to: destOf(m[4]), f: parseFilter(m[1]), cond: m[1] }];
  // 「クリーチャーを1体選び、持ち主の手札に戻す」など、どちらのクリーチャーでもよいもの：自分のクリーチャーなら選ぶ（相手のなら「選ばない」）
  if ((m = s.match(/^(?:バトルゾーンにある)?(.*?)(クリーチャー|エレメント)を(\d+)(?:体|つ)(まで)?(?:選び、|、)?(?:持ち主の)?(破壊する|破壊してもよい|手札に戻す|手札に戻してもよい|マナゾーンに置く|マナゾーンに置いてもよい|墓地に置く|墓地に置いてもよい|山札の(?:一番)?下に置く|山札の(?:一番)?下に置いてもよい)。?$/)) && !/相手|自分|プレイヤー|そ(?:の|れ)|この/.test(m[1])) {
    const to = destOf(m[5]);
    const f = parseFilter(m[1] + "クリーチャー");
    if (to && !f.loose) return [{ k: "pick", from: "battle", n: +m[3], upTo: !!m[4], may: /てもよい/.test(m[5]) /* 担当 leftover-c：「〜してもよい」でなければ必ず選ぶ */, either: true, to: to === "deckBottom" ? "deck" : to, bottom: to === "deckBottom", f, cond: m[1] + m[2] }];
  }
  if (/^(?:バトルゾーンにある)?(?:自分の)?(?:他の)?クリーチャーを(\d+)体選ぶ。?$/.test(s)) return [{ k: "note", text: `対象を選ぶ（覚えておく）：${s0}`, memo: true }];
  if (/^次の(?:自分|相手)のターンの(?:はじめ|終わり)に、/.test(s)) return [{ k: "note", text: `覚えておく効果：${s0}`, memo: true }];
  {
    const ex = parseExtra(s, s0, ctx);
    if (ex) return ex;
  }
  // 相手のカードに干渉する効果（対戦では相手の画面で動かす。一人回しでは省略）
  const oa = parseOppAct(s);
  if (oa) return [{ ...oa, text: s0 }];
  // 担当 hunt3：「相手は自身の〜」「相手に〜させる」は、相手の画面で相手が処理する（src/fx/h3.js）
  { const h3 = oppActH3(s, s0, ctx, parseSentence); if (h3) return h3; }
  { const o2 = oppAll2(s, s0, ctx, parseSentence); if (o2) return o2; } // 担当 相手に頼む2：相手のカードを選んで動かす文の型（src/fx/oall2.js）
  // 相手だけが対象の文
  if (/相手/.test(s) && !/自分の(?:山札|手札|墓地|マナ|シールド)/.test(s)) return [{ k: "opp", text: s0 }];
  // カードを動かさない、しばらく続く効果（パワー・攻撃できない・離れないなど）は、覚えておくメモにする
  if (/^(?:このターン|そのターン|次の(?:自分|相手)のターンの(?:はじめ|終わり)まで)、/.test(s) && !/(?:手札|墓地|マナゾーン|山札|シールド)に|出す|出して|引く|捨て|破壊する。?$/.test(s)) return [{ k: "note", text: `覚えておく効果：${s0}`, memo: true }];
  if (/^ただし、/.test(s)) return [{ k: "note", text: s0, memo: true }];
  return [{ k: "manual", text: s0 }];
}

// 「自分の手札を1枚捨て、カードを2枚引く」のように、1文に動作が2つあるときは分けて読む
const STEM = [["引き", "引く"], ["捨て", "捨てる"], ["置き", "置く"], ["加え", "加える"], ["戻し", "戻す"], ["出し", "出す"], ["見て", "見る"], ["破壊し", "破壊する"], ["破壊して", "破壊する"], ["タップして", "タップする"], ["シャッフルして", "シャッフルする"]]; // 担当 常在2：「〜して、」も
export function parseSentence2(s, ctx) {
  // 担当 常在2：「このターン、自分のクリーチャーすべて（このクリーチャー）のパワーをバトル中+N」：バトルで読む文の形（battleMods）にする
  {
    const bm2 = String(s).match(/^(?:このターン|そのターン)、(自分のクリーチャーすべて|このクリーチャー|その(?:選んだ)?クリーチャー)のパワーをバトル中\+(\d+)する。?$/);
    if (bm2) return [{ k: "grant", target: /すべて/.test(bm2[1]) ? "all" : /^この/.test(bm2[1]) ? "self" : "last", f: /すべて/.test(bm2[1]) ? {} : null, until: "turn", text: `バトル中、このクリーチャーのパワーを+${bm2[2]}する（このターン）`, power: 0, kws: [], bplus: 0 }];
  }
  // 担当 常在2：「このターン、そのクリーチャーのパワーを2倍にする」（選んだクリーチャー）：いまのパワーをもう一度足す
  {
    const dm = String(s).match(/^(?:このターン|そのターン)、(?:その(?:選んだ)?クリーチャー|それ)のパワーを(\d+)倍に(?:する)?。?$/);
    if (dm && +dm[1] >= 2 && +dm[1] <= 10) return [{ k: "grant", target: "last", f: null, until: "turn", text: String(s).replace(/。$/, ""), power: 0, kws: [], bplus: 0, dynPow: { selfPow: true, n: +dm[1] - 1, tgt: "last" } }];
  }
  // 担当 常在2：「次の自分のターンのはじめまで、相手のクリーチャーが攻撃する時、可能ならクリーチャーを攻撃する」（デクロイド・デクノ）・相手のターンのはじめの「このターン、〜」（Dの森域 フィオナ・ザ・ハート）
  if (/^(?:次の自分のターンのはじめまで|このターン)、相手のクリーチャー(?:が攻撃する時、(?:そのクリーチャーは)?|は、?)可能(?:なら|であれば)、?(?:自分の)?クリーチャーを攻撃する。?$/.test(String(s))) return [{ k: "fxa", op: "mcT", text: String(s).replace(/。$/, "") }];
  // 担当 常在2：両方のクリーチャーに効く文は自分の分と相手の分に分ける（S能力の行など cleanText を通らない文も）
  {
    const bm = String(s).match(/^(このターン|そのターン|次の自分のターンのはじめまで)、(?:他のクリーチャーすべてのパワーを-(\d+)する|(パワー\d+(?:以下|以上)の)?クリーチャーはプレイヤーを攻撃できない)。?$/);
    if (bm) {
      const per = bm[1] === "そのターン" ? "このターン" : bm[1], pw = bm[3] || "";
      const a = bm[2] ? `${per}、自分の他のクリーチャーすべてのパワーを-${bm[2]}する。` : `${per}、自分の${pw}クリーチャーはプレイヤーを攻撃できない。`;
      const b = bm[2] ? `${per}、相手のクリーチャーすべてのパワーを-${bm[2]}する。` : `${per}、相手の${pw}クリーチャーはプレイヤーを攻撃できない。`;
      const l = parseSentence(a, ctx), rr = parseSentence(b, ctx);
      if ([...l, ...rr].every((x) => x.k !== "manual" && x.k !== "note")) return [...l, ...rr];
    }
  }
  const r = parseSentence(s, ctx);
  // 読めない文（manual）か、「相手に頼む」（opp）になった「〜し、その後、〜」の文は、分けて読んでみる
  const oppJoin = r.length === 1 && r[0].k === "opp" && /し、(?:その後、)?/.test(s);
  // 「自分の手札をすべて捨て、カードを3枚引いてもよい」：前半だけ読めて引く手順が抜けたときも分けて読む
  const lostDraw = r.length >= 1 && r.every((x) => x.k !== "manual" && x.k !== "draw" && x.k !== "opp") && /(?:捨て|置き|加え|戻し)、(?:その後、)?カードを\d+枚引(?:く|いてもよい)。?$/.test(s);
  if (lostDraw) {
    const m = s.match(/^(.*?)(捨て|置き|加え|戻し)、(?:その後、)?(カードを\d+枚引(?:く|いてもよい)。?)$/);
    const b = { 捨て: "捨てる", 置き: "置く", 加え: "加える", 戻し: "戻す" }[m[2]];
    const may = /いてもよい。?$/.test(s);
    const c2 = { ...ctx };
    const mv = { 捨て: "捨ててもよい", 置き: "置いてもよい", 加え: "加えてもよい", 戻し: "戻してもよい" }[m[2]];
    const l = parseSentence(m[1] + (may ? mv : b) + "。", c2);
    const rr = parseSentence(m[3].replace(/いてもよい/, "く"), c2);
    if (l.length && l.every((x) => x.k !== "manual") && rr.length && rr.every((x) => x.k !== "manual")) {
      Object.assign(ctx, c2);
      return [...l, ...rr.map((x) => (may ? { ...x, ifPrev: true } : x))];
    }
  }
  if (r.length !== 1 || (r[0].k !== "manual" && !oppJoin)) return r;
  for (const [a, b] of STEM) {
    const i = s.indexOf(a + "、");
    if (i < 0) continue;
    const left = s.slice(0, i) + b + "。";
    const right = s.slice(i + a.length + 1);
    const c2 = { ...ctx };
    const l = parseSentence(left, c2);
    const rr = parseSentence2(right, c2);
    if (l.every((x) => x.k !== "manual") && rr.every((x) => x.k !== "manual") && (!oppJoin || ![...l, ...rr].every((x) => x.k === "opp"))) {
      Object.assign(ctx, c2);
      return [...l, ...rr];
    }
  }
  return r;
}

// 仁義：自分の他のクリーチャーがバトルゾーンかマナゾーンを離れた時に使う JG 能力の手順（なければ null）
export function jingiSteps(card) {
  const t = card && card.e ? cleanText(card.e) : "";
  if (!/(?:^|\n)\s*仁義/.test(t)) return null;
  const m = t.match(/(?:^|\n)\s*JG\s*[−\-―]\s*([^\n]*)/);
  if (!m) return null;
  const st = parseBody(m[1]);
  return { text: m[1], steps: st.length ? st : [{ k: "manual", text: m[1] }] };
}
// パラレル解除：裏返して選べる面の名前（「覚醒前⇒《A》/《B》/《C》」）
export function parallelNames(card) {
  const t = String((card && card.e) || "").normalize("NFKC");
  if (!/(?:^|\n)\s*パラレル解除/.test(t)) return [];
  const m = t.match(/(?:覚醒前|裏面|龍解前)\s*⇒\s*([^\n]*)/);
  return m ? [...m[1].matchAll(/《([^》]+)》/g)].map((x) => x[1]) : [];
}
// 全体に効く効果（すべて〜する）で条件が読み取れないものは、全部を巻き込まないよう手で処理にする
export function parseBody(text) {
  if (/^相手のクリーチャーを1体選んでもよい。そうしたら、/.test(String(text || "").trim())) { const z = pre_zeron(text); if (z) return z; } // 担当 leftover-b：闇鎧亜グランド・アルカディアス（1体の能力を無視する）
  const jg = jagaistBody(text); // 担当 jagaist：ジャガイストの「山札から出た時」の本文
  if (jg) return jg;
  const bj = jagaistBoja(text); // 担当 jagaist：ボジャガイストの「その後、相手の手札が1枚もなければ」
  if (bj) return bj;
  return fixAM(abyssRushMark(jagaistMekRest(jagaistExact(postQa8(postQa9(postQa7(parseBodyQ7(preQa7(text)), parseBodyQ7))))))); // 担当 askmemo：fixAM（src/fx/askmemo.js） // 担当 abyssbattle：abyssRushMark（src/fx/bswap.js） // 担当 qa9：postQa9（src/fx/qa9.js） // 担当 qa7：読んだ手順の後直し（src/fx/qa7.js）／担当 qa8：依頼のあとに続く相手の自動の手順を依頼にまとめる（src/fx/qa8.js）
}
function parseBodyQ7(text) {
  return anyShield(parseBodyRaw(text)).map((x) => (x && (x.k === "all" || x.k === "tapall" || (x.k === "oact" && x.who === "all")) && x.f && x.f.loose ? { k: "manual", text: x.text || `${x.cond || ""}をすべて${x.to ? "動かす" : "処理する"}（条件は手で確認）` } : x));
}
// 「シールドを1つ見る。それを持ち主の墓地に置いてもよい。そうしたら、そのプレイヤーは自身の山札の上から1枚目をシールド化する」（堕呪 ウキドゥ）
// 自分のと相手のどちらのシールドを見るか選ぶ。相手のなら oshv（対戦で相手に見せてもらう）に、続くシールドの手順をまとめる
function anyShield(steps) {
  const i = steps.findIndex((x) => x && x.k === "pick" && x.to === "view" && x.any);
  if (i < 0) return steps;
  let j = i + 1;
  while (j < steps.length && steps[j] && ((steps[j].k === "pick" && steps[j].from === "shield") || (steps[j].k === "top" && steps[j].to === "shield" && steps[j].ifPrev))) j++;
  const rest = steps.slice(i + 1, j);
  const grave = rest.some((x) => x.k === "pick" && x.to === "grave");
  const refill = rest.some((x) => x.k === "top" && x.to === "shield");
  const mine = [{ ...steps[i], any: undefined }, ...rest.map((x) => (x.k === "pick" ? { ...x, onlyMoved: true } : x))];
  return [
    ...steps.slice(0, i),
    { k: "modes", n: 1, text: "どちらのプレイヤーのシールドを見るか選んでください", options: [
      { text: "自分のシールドを見る", steps: mine },
      { text: "相手のシールドを見る", steps: [{ k: "oshv", n: steps[i].n || 1, grave, refill }] },
    ] },
    ...steps.slice(j),
  ];
}
function parseBodyRaw(text) {
  let m;
  const t = String(text || "");
  // ロスト・プリズム：山札の上から1枚目を表向きにしてもよい。多色カードなら手札に加える
  if (/^【LP】/.test(t))
    return [
      { k: "look", n: 1, may: true },
      { k: "pick", from: "look", n: 1, may: false, ifPrev: true, to: "hand", f: { multi: true }, cond: "多色カード（ロスト・プリズム）" },
      { k: "rest", to: "deck", bottom: false, shuffle: false },
    ];
  // ヨビニオン：これよりコストが小さいクリーチャーが出るまで表向きにする（してもよい）
  if (/^【ヨビニオン】/.test(t)) return [{ k: "until", may: true, f: { type: "クリーチャー", ltSrc: true }, to: "battle", cond: "このクリーチャーよりコストが小さいクリーチャー（ヨビニオン）" }, { k: "rest", to: "deck", bottom: true, shuffle: true, ifPrev: true }];
  // 連鎖：山札の上から1枚目を見て、これよりコストが小さいクリーチャーなら出してもよい
  if ((m = t.match(/^【CHAIN(?::(\d+))?】/))) {
    const n = +(m[1] || 1);
    return [
      { k: "look", n },
      { k: "pick", from: "look", n, upTo: n > 1, may: true, to: "battle", f: { type: "クリーチャー", ltSrc: true }, cond: `このクリーチャーよりコストが小さいクリーチャー（${n > 1 ? "激流連鎖" : "連鎖"}）` },
      { k: "rest", to: "deck", bottom: false, shuffle: false },
    ];
  }
  // フリーズ：相手のクリーチャーをタップ（次の相手のターンのはじめにアンタップされない）
  if ((m = t.match(/^【FRZ:(\d)】/))) {
    const n = +m[1];
    return [{ k: "oact", who: "me", zone: "battle", n, upTo: n > 1, may: true, to: "tap", frz: true, f: { type: "クリーチャー" }, tapf: null, cond: "クリーチャー", text: `相手のクリーチャーを${n > 1 ? `${n}体まで` : "1体"}選び、タップする（${n > 1 ? "ダブル・" : ""}フリーズ：次の相手のターンのはじめにアンタップされない）` }];
  }
  // 跳次元召喚N：超次元ゾーンから、コストN以下で文明がすべてマナゾーンにあるクリーチャーを召喚してもよい
  if ((m = t.match(/^(?:(?:こうして出さなければ|そうしたら|そうした場合|その後)、)?【JUMP:(\d+)】/))) return [{ k: "pick", from: "hyper", n: 1, may: true, to: "battle", f: { type: "クリーチャー", max: +m[1], civMana: true }, cond: `コスト${m[1]}以下で、文明がすべて自分のマナゾーンにあるクリーチャー（跳次元召喚）` }];

  // 「〜1つにつき、次の能力を1回」：rep の手順（数えてから、続く手順をその回数くり返す）
  if ((m = t.match(/^【REP:([a-z]+):([^】]*)】/))) {
    const g = ++gid;
    const rest = parseBody(t.slice(m[0].length)).map((x) => ({ ...x, rg: g }));
    const head = { k: "rep", by: m[1], g, arg: m[2] };
    if (m[1] === "thrill") Object.assign(head, { f: parseFilter(m[2]), text: `山札の上から3枚を表向きにして、${m[2]}1枚につき T3 能力を1回` });
    if (m[1] === "atkbrk") head.text = "この攻撃中にブレイクしたシールド1つにつき BB 能力を1回";
    if (m[1] === "knightone") head.text = "ナイト・マジック：バトルゾーンに自分のナイトがあれば、KM能力をもう一度"; // 担当 b（6回目）（src/fx/b7.js）
    if (m[1] === "moved") head.text = m[2] === "1" ? "選んだカード1枚（1体）につき1回" : `山札の下に置いたカード${m[2]}枚につき HR 能力を1回`;
    return [head, ...rest, ...(m[1] === "thrill" ? [{ k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true }] : [])];
  }
  if ((m = t.match(/^【HENREI:(\d+)】/)))
    return [{ k: "pick", from: "grave", n: 99, upTo: true, may: true, to: "deck", bottom: true, f: {}, cond: `山札の下に置く墓地のカード（${m[1]}枚につき HR 能力を1回）` }, ...parseBody(`【REP:moved:${m[1]}】` + t.slice(m[0].length))];
  if ((m = t.match(/^【AWLINK:([^】]*)】/))) return [{ k: "awlink", names: m[1].split("|"), text: `覚醒リンク：${m[1].split("|").map((x) => `《${x}》`).join("")}とそろっていれば、裏返してリンク` }];
  if ((m = t.match(/^【LAUNCH:([^】]*)】/))) {
    const w = m[1].replace(/^ドラゴン$/, "進化ではないドラゴン・クリーチャー");
    return [{ k: "pick", from: "battle", n: 99, upTo: true, may: true, to: "tap", tapf: "untapped", f: parseFilter(w), cond: `ランチャーE：タップする${m[1]}（アンタップしているもの）` }];
  }
  if (/^【DSW】/.test(t)) return [{ k: "dsw", may: true, text: "Dスイッチ：このD2フィールドを上下逆さまにする（ゲーム中で一度）" }, ...parseBody(t.slice(5)).map((x) => ({ ...x, ifPrev: true }))];
  // 終極宣言：アビス・クリーチャーを墓地・マナゾーンから出す（出た時の能力は使わず、このターン相手プレイヤーを攻撃できる）
  if ((m = t.match(/^【SHUU:(\d+):(\d)】/))) {
    const noEtb = m[2] === "1";
    const p = (from) => ({ k: "pick", from, n: +m[1], upTo: true, may: true, to: "battle", f: { type: "クリーチャー", word: "アビス" }, cond: `アビス・クリーチャー（${from === "grave" ? "墓地" : "マナゾーン"}から）`, noEtb, mark: noEtb ? "shuu" : undefined });
    return [p("grave"), p("mana"), ...parseBody(t.slice(m[0].length))];
  }
  // S・トリガー・プラス／スーパー・S・トリガー：条件を満たすときだけ
  if ((m = t.match(/^【(STP|SST)】/))) {
    const g = ++gid;
    const rest = parseBody(t.slice(m[0].length));
    const text = m[1] === "STP" ? "相手のターンに、このターン自分のシールドが2つ以上ブレイクされていて、S・トリガーで使った" : "S・トリガーで使った時、自分のシールドが1つもない";
    return [{ k: "if", c: { [m[1].toLowerCase()]: true }, text, g }, ...rest.map((x) => ({ ...x, ig: x.ig || g }))];
  }
  return fixDeclare(parseBody0(text));
}
// 「数字を1つ選ぶ。…その数字と同じコストの〜」：数字を宣言する手順にして、そのあとの制限は宣言した数字で記録する（奇天烈シャッフ・オーパーツ銃など）
function fixDeclare(steps) {
  const i = steps.findIndex((x) => x.k === "manual" && /^数字を1つ選ぶ/.test(x.text || ""));
  if (i < 0) return steps;
  const out = steps.slice();
  out[i] = { k: "declare", text: "数字を1つ選ぶ" };
  for (let j = i + 1; j < out.length; j++) {
    const x = out[j];
    if (!x.text || !/(?:その|選んだ)数字/.test(x.text) || (x.k !== "opp" && x.k !== "manual")) continue;
    // 担当 常在2：「その数字と同じコストの相手のクリーチャー（エレメント）をすべて、持ち主の手札に戻す（破壊する）」→ 宣言した数字のコストで自動（SoloPlay の declare が f.min/max を決める）
    const dm = x.text.match(/^(?:その|選んだ)数字と同じコスト(?:を持つ)?の?相手の(エレメント|クリーチャー)をすべて、?(破壊する|持ち主の手札に戻す|持ち主のマナゾーンに置く)。?$/);
    if (dm) {
      out[j] = { k: "oact", who: "all", zone: "battle", n: 99, upTo: false, may: false, to: /破壊/.test(dm[2]) ? "grave" : /手札/.test(dm[2]) ? "hand" : "mana", f: { declK: 1 }, tapf: null, cond: `宣言した数字と同じコストの${dm[1]}`, text: x.text };
      continue;
    }
    const hit = UNTIL.find(([re]) => re.test(x.text));
    if (hit && /できない|唱えられず|実行できない/.test(x.text) && /^(?:[^、]*、)?相手(?:は|のクリーチャーは)|相手のクリーチャーは/.test(x.text)) out[j] = { k: "restrict", who: "opp", until: hit[1], text: x.text.replace(/。$/, "") };
  }
  return out;
}
function parseBody0(text) {
  const ctx = {};
  const steps = [];
  ctx.steps = steps; // 追加ルール（src/fx/）が直前の手順を見られるように
  const sents = joinFix(text).split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
  for (const s of sents) {
    const r = parseSentence2(s, ctx);
    // 「そうしたら、」の文は、直前の「〜してもよい」をしたときだけ
    if (/^(?:そうした(?:ら|場合|なら)|そしたら)、/.test(s)) r.forEach((x) => (x.ifPrev = true));
    // 「それ以外なら」「そうしなければ」：直前の「してもよい」をしなかったときだけ
    if (/^(?:それ以外なら|そうしなければ|そうでなければ|そうしない場合|そうしないなら|そうしなかったら|そうしなかった場合|こうして[^、。]{1,12}なければ|それができなければ)、?/.test(s)) r.forEach((x) => (x.elsePrev = true));
    if (ctx.md) r.forEach((x) => x.k !== "md" && (x.mdg = true));
    ctx.lastOpp = r.length > 0 && r.every((x) => x.k === "opp" || x.k === "oact") ? true : r.length ? false : ctx.lastOpp;
    steps.push(...r);
  }
  if (ctx.needShuffle && !steps.some((x) => x.k === "shuffle")) steps.push({ k: "shuffle" });
  // 下に置く手順：置く先はこのクリーチャー。「進化元になれるカード」は進化元の条件で選ぶ
  steps.forEach((x) => {
    if (x.k === "pick" && x.to === "under") {
      x.host = "self";
      if (/進化元/.test(x.cond || "")) x.f = { evoSrc: true };
    }
  });
  // 「見る」のあと残りの扱いが書かれていないときは、見ているカードの欄で手で戻す
  return steps;
}

const KEYWORD_LINE = /^(?:スーパー・)?S・トリガー(?:・プラス|・ラッシュ)?$|^(?:水晶)?チャージャー$|^※|^S・バック|^G・ストライク$|^ブロッカー$|^スピードアタッカー$|^ジャストダイバー$|^マッハファイター$|^W・ブレイカー$|^T・ブレイカー$|^Q・ブレイカー$|^ワールド・ブレイカー$|^シールド・ゴー$|^ガードマン$|^スレイヤー$|^ナイト・マジック$|^サイクロン$|^ヨビニオン$|^メタモーフ$|^爆進ダブル$|^Evoチャージャー$|^ハイパーエナジー$|^跳次元召喚\d*$|^ビクトリーアイコン$|^[^\s・:：]{1,3}・ソウル(?:\s*[A-Z])?$|^パワーアタッカー|^<[^>]+>\[[^\]]*\]|^《[^》]+》、《[^》]+》とデュエリスト・リンク後/;
const CIP = /この(?:クリーチャー|タマシード|カード|オーラ|クロスギア|フィールド|D2フィールド|DGフィールド|城)(?:が(?:召喚によって)?(?:バトルゾーンに)?出た|を召喚した|をバトルゾーンに出した)時(?:、?または[^、。]*?(?:時|に))?、|このクリーチャーが、進化して出た時(?:、または進化元になる時)?、|^(?:[^:：、。]{1,14}[:：]\s*)?バトルゾーンに出た時(?:、?または[^、。]*?(?:時|に))?、/;
// ターンのはじめ・終わりに誘発する能力（バトルゾーンにあるカードのもの）
const TRIG = {
  creature: CIP,
  // 「革命チェンジ」によって出た時（アオフェシーなど）
  rev: /^このクリーチャーが「革命チェンジ」によって出た時(?:、?または攻撃する時)?、/,
  // ファイナル革命：「革命チェンジ」によって出た時（極限は出た時）、他のファイナル革命を使っていなければ
  frev: /ファイナル革命[：:]このクリーチャーが(?:「革命チェンジ」によって)?出た時、(?:(?:そのターン(?:中)?に|このゲーム中に自分(?:が|の))他の「ファイナル革命」を(?:まだ)?使っていなければ、)?/,
  start: /(?:^|、または|時または)自分のターンのはじめに、/,
  // G城：表向きでシールドゾーンに置かれた時
  gplace: /^このG城が表向きで、?自分のシールドゾーンに置かれた時(?:、?または離れた時|、または自分のターンのはじめに)?、/,
  // G城：表向きでシールドゾーンを離れた時（神帝の黒月 ジ・オリジナル）
  gleave: /^このG城が表向きで、?自分のシールドゾーン(?:に置かれた時、?または|を)離れた時、/,
  end: /^(?:自分の|各)ターンの終わりに、|(?:時|に)、または自分のターンの終わりに、/,
  oppend: /^(?:[^:、。]{1,16}:\s*)?(?:相手の|各)ターンの終わりに、/,
  // 相手のクリーチャーが攻撃する時（手札の呪文・クリーチャーが使う「龍断ノ裁キ」「煌世主 サッヴァーク」など）
  oppatk: /^相手のクリーチャーが攻撃する時、/,
  attack: /このクリーチャーが(?:(?:召喚によって|「革命チェンジ」によって)?出た時、?または)?攻撃する時(?:、?または[^、。]*?時)?、|、または(?:このクリーチャーが)?攻撃する時、|^(?:[^:：、。]{1,14}[:：]\s*)?攻撃する時、/,
  // このクリーチャーの攻撃の終わりに（轟腕のR ダグラジャパニカンなど）
  atkend: /^このクリーチャーの攻撃の終わりに、/,
  // 攻撃してブロックされなかった時（フリーズなど）
  unblk: /このクリーチャーが(?:相手プレイヤーを)?攻撃して(?:、)?ブロックされなかった時、/,
  block: /このクリーチャーが(?:攻撃または)?ブロックした時、/,
  // このクリーチャーがバトルゾーンを離れた時／破壊された時（自分自身）
  leave: /この(?:クリーチャー|カード)が(?:出た時または)?(?:バトルゾーンを)?離れた時、|(?:、|時)または(?:このクリーチャーが)?(?:バトルゾーンを)?離れた時、/,
  destroy: /このクリーチャーが破壊された時、|^破壊された時、|このクリーチャーが攻撃する時、?または破壊された時、/,
  // 相手のクリーチャーが出た時（バラギアラ ＜ヴェロキボアロ.Star＞ など。対戦で相手の盤面から見つける）
  oppenter: /^(?:[^:：、。]{1,14}[:：−\-]\s*)?相手のクリーチャーが(?:バトルゾーンに)?出た時(?:、または[^、。]*?時)?、/,
  // このクリーチャーがバトルに勝った時（バラギアラ-MAX など）
  bwin: /^(?:[^:：、。]{1,14}[:：]\s*)?(?:自分のターン中に、)?このクリーチャーが(?:攻撃中に)?バトルに勝った時(?:、または[^、。]*?時)?、/,
  // 禁断解放・禁断爆発・零龍卍誕した時（ドキンダムX・ドルマゲドンX・零龍）
  kaihou: /^このクリーチャーが(?:禁断解放|禁断爆発|零龍卍誕)した時、/,
  // 墓地に置かれた時（イワシンなど）：どこからでも（tograve）・バトルゾーンから（tograveb）・山札から（tograved）。進化の下にあった場合などは対象外
  tograve: /^(?:バトルゾーンに出た時、または)?この(?:クリーチャー|カード)が(?:どこからでも)?(?:自分の)?墓地に置かれた時、(?!それが|その直前)/,
  tograveb: /^この(?:クリーチャー|カード)が(?:バトルゾーンから(?:自分の)?墓地に置かれた時、|墓地に置かれた時、その直前にバトルゾーンにあれば、)/,
  // 「このクリーチャーが自分の墓地から出た時、〜」（邪柔 ゴクソツ＝トモエ）
  fromgrave: /^このクリーチャーが(?:自分の)?墓地から(?:バトルゾーンに)?出た時、/,
  tograved: /^(?:シビルカウント\d+[:：])?この(?:クリーチャー|カード)が(?:自分の)?山札から(?:自分の)?墓地に置かれた時、/,
};
// 担当 c が足したきっかけ（バトルに勝った時・タップした時・呪文を唱えた時など）。fx/c.js との循環 import のため、使う時に足す
// 担当 c の誘発（タップした時など）を一度だけ足す。担当 d がすでに持っているもの（bwin）は上書きしない
let trigCDone = false;
const trigC = () => {
  if (trigCDone) return;
  trigCDone = true;
  for (const [k, v] of Object.entries(C_TRIG)) if (!TRIG[k]) TRIG[k] = v;
};
// 担当 s1：きっかけの種類の一覧（src/fx/s1.js が、ほかで読んでいる文を除くのに使う）
export const trigKindsS1 = () => (trigC(), trigA4(TRIG), trigA13(TRIG), Object.keys(TRIG));

// キーワード能力（cards.json の a と、効果文の行頭）
// 攻撃誘導（ドンジャングルS7・デスロードなど）：「相手のクリーチャー（が攻撃する時）は、可能ならこのクリーチャーを攻撃する」
// → { tap（タップしている時だけ）, pmin（攻撃するクリーチャーのパワーN以上だけ）, cr（クリーチャーへの攻撃だけ） }。条件を読み取れないもの（シンカパワー・革命・リンクなど）は null
export function lureOf(c) {
  for (const f of [c, ...((c && c.b) || [])]) {
    if (!f || !f.e || !/クリーチャー/.test(f.t || "クリーチャー")) continue;
    for (const l0 of String(f.e).replace(/\([^()]*\)|（[^（）]*）/g, "").split("\n")) {
      const l = l0.trim();
      if (!/相手の[^、。]*?クリーチャー/.test(l) || !/可能(?:なら|であれば)、?このクリーチャーを攻撃する。?$/.test(l)) continue;
      if (/^(?:シンカパワー|革命\d|マナドライブ)|リンクしていれば|出(?:した|た)時|次の自分のターン/.test(l)) continue;
      const pm = l.match(/パワー(\d+)以上/);
      return { tap: /タップ(?:されて|して)い(?:て|れば|る)/.test(l), pmin: pm ? +pm[1] : null, cr: /自分のクリーチャーを攻撃する時/.test(l), first: /はじめて攻撃/.test(l) };
    }
  }
  return null;
}
// 「そのターン、このクリーチャーは相手プレイヤーを攻撃できる」（超特Q ダンガンオーなど）：出たターンでもプレイヤーだけ攻撃できる（クリーチャーは攻撃できない）
export function plHasteOf(c) {
  // （ ）の中の説明（アビスラッシュ・ナイトラッシュの「このターン、このクリーチャーはプレイヤーを攻撃でき」）は除く：墓地から出したときだけ
  return [c, ...((c && c.b) || [])].some((f) => f && f.e && /(?:その|この)ターン、このクリーチャーは(?:相手)?プレイヤーを攻撃でき/.test(String(f.e).replace(/（[^（）]*）/g, "")));
}

export function keywordsOf(card) {
  const out = new Set((card && card.a) || []);
  if (card && card.e)
    cleanText(card.e)
      .split("\n")
      .forEach((l0) => {
        const l = s3KwLine(l0.trim()); // 「∞ ブレイカー」「T ・ブレイカー」（空白入り）をそろえる（担当 s3）
        const m3 = l.match(S3_KW);
        if (m3) out.add(m3[1]);
        const m = l.trim().match(/^(ブロッカー|スピードアタッカー|マッハファイター|ワールド・ブレイカー|[WTQ]・ブレイカー|パワード・ブレイカー)/);
        if (m) out.add(m[1]);
        if (/^スレイヤー(?:$|[（(\s])/.test(l.trim())) out.add("スレイヤー"); // 担当 frev：ただの「スレイヤー」も読む（前は文明つきだけで、ギガジールなどのスレイヤーがバトルで働かなかった）
        // 数の少ないブレイカー・ブロッカー・スレイヤーなど（breakOpts・バトルの処理で使う）
        const m2 = l.trim().match(/^(ヌル・ブレイカー|タブー・ブレイカー|文明ブレイカー|∞ブレイカー|エイジ・ブレイカー|G・ブレイカー|ドラゴン・[WT]・ブレイカー|マスター・(?:[WTG]・)?ブレイカー|ネクスト・ブレイカー|パワード・ブロッカー\s*\+\s*\d+|∞パワーアタッカー|ドラゴン・ブロッカー|(?:[光水闇火]|自然)(?:・(?:[光水闇火]|自然))*(?:ブロッカー|スレイヤー|ステルス)|ゴッドスレイヤー|マスター・マッハファイター)/);
        if (m2) out.add(m2[1].replace(/\s+/g, ""));
      });
  return out;
}
// 相手プレイヤーを攻撃したときにブレイクするシールドの数（ワールド・ブレイカーは 99）
export function breakCount(card) {
  return breakOpts(keywordsOf(card), 0)[0].n;
}

// 無月の門：「無月の門・絶：各ターンの終わりに、自分の、魔導具と墓地にある魔導具カードを合計6つ選び、その上にこのクリーチャーを、自分の手札または墓地からコストを支払わずに召喚してもよい」
// （・終 や 99 のついた呪文・フィールドのものは別の能力なので含めない）
const MUGETSU_LINE = /^[^:：、。]{0,4}無月の門(?:・絶)?[:：]/;
const MUGETSU_FOLLOW = /^自分の「無月の門」(?:能力)?を?使った時、/;
const mgCache = new Map();
// → { name, when: ["each"|"mine"|"enter"|"spell"], enterF, f（選ぶカードの条件）, n（合計）, per（バトルゾーンと墓地から何枚ずつか。なければ0）, text } か null
export function mugetsuInfo(card) {
  if (!card || !card.e) return null;
  if (mgCache.has(card.e)) return mgCache.get(card.e);
  let out = null;
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    const m = l.match(/^([^:：、。]{0,4}無月の門(?:・絶)?)[:：]\s*(.*)$/);
    if (!m) continue;
    const hm = m[2].match(/^(.*?(?:時|終わりに))、(.*)$/);
    if (!hm) continue;
    const head = hm[1];
    const body = hm[2];
    const when = [];
    if (/^(?:各|自分の)ターンの終わりに/.test(head)) when.push(/^各/.test(head) ? "each" : "mine");
    if (/(?:が|を(?:バトルゾーンに)?)出(?:た|した)時/.test(head)) when.push("enter");
    if (/呪文を唱えた時/.test(head)) when.push("spell");
    if (!when.length) continue;
    const em = head.match(/^自分の(.+?)(?:が|を(?:バトルゾーンに)?)出(?:た|した)時/);
    const sm = head.match(/(?:^|または)自分の([^、]*?)呪文を唱えた時/);
    const per = (body.match(/(\d+)[つ体枚]ずつ/) || [])[1];
    const tot = (body.match(/合計(\d+)[つ枚]/) || [])[1];
    const n = per ? +per * 2 : tot ? +tot : 0;
    const fm = body.match(/自分の、?(.+?)(?:と、?墓地にある|を(?:バトルゾーン))/);
    if (!n || !fm) continue;
    out = { name: m[1], when, enterF: em ? parseFilter(em[1]) : null, spellF: sm ? parseFilter(sm[1]) : null, f: parseFilter(fm[1]), fCond: fm[1], n, per: per ? +per : 0, text: l };
    break;
  }
  mgCache.set(card.e, out);
  return out;
}
// 「自分の「無月の門」能力を使った時、このクリーチャーを自分の（手札または）墓地からバトルゾーンにタップして出してもよい」→ 出せる元のゾーン（なければ null）
export function mugetsuFollow(card) {
  if (!card || !card.e) return null;
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.trim();
    if (!MUGETSU_FOLLOW.test(l)) continue;
    const m = l.match(/このクリーチャーを自分の(手札または墓地|墓地)から(?:バトルゾーンに)?(タップして)?出してもよい/);
    if (m) return { from: m[1] === "墓地" ? ["grave"] : ["hand", "grave"], tap: !!m[2] };
  }
  return null;
}

const cache = new Map();
// 面（face）の効果文を読む。kind: "creature" | "spell"
export function parseFace(e, kind) {
  trigC();
  trigA4(TRIG); // 担当 a（3回目）のきっかけ（src/fx/a4.js）
  trigA13(TRIG); // 担当 a（13回目）：手札から捨てられた時（src/fx/a13.js）
  const key = kind + "\u0001" + (e || "");
  if (cache.has(key)) return cache.get(key);
  const t = cleanText(expandKw(e, kind));
  // ▶ で始まる行は、直前の「次のうちいずれか…選ぶ」の選択肢
  const lines = [];
  t.split("\n").forEach((l0) => {
    const opt = /^[▶►]/.test(l0.trim());
    const l = l0.replace(/^\s*[■▶►●]\s*/, "").trim();
    if (!l) return;
    // 無月の門（手札・墓地で働く能力）は mugetsuInfo / mugetsuFollow で別に処理する
    if (MUGETSU_LINE.test(l) || MUGETSU_FOLLOW.test(l)) return;
    if (opt && lines.length) lines[lines.length - 1].opts.push(l);
    else lines.push({ l, opts: [] });
  });
  const withModes = (body, opts) => {
    { const pa = perModesA16(body, opts); if (pa) return pa; } // 担当 a16：「〜1体につき、次のうちいずれか1つを選ぶ」
    const steps = [];
    const sents = body.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean).flatMap((x) => {
      // 「このクリーチャーをアンタップし、その後、次の中から1回選ぶ」：前の部分は別の文に
      const mx = opts.length && x.match(/^((?:この|自分)[^、。]+?)し、(?:その後、)?(次の(?:うち|中から)[^。]*?選.*)$/);
      return mx ? [mx[1] + "する。", mx[2]] : [x];
    });
    // 「次のいずれか1つを選ぶ」「次の能力をN回行う」「そしたら、次のうち〜」も選択肢として読む（担当 c）
    // 「（条件）あれば、次のうちいずれかひとつを選ぶ」（マナ武装 7 など）：条件を満たした時だけ選ぶ
    let modeIf = null;
    if (opts.length) {
      const ci = sents.findIndex((x) => /^.{2,60}?(?:であれば|あれば|いれば|なら)、次の(?:うち|中から|いずれか)[^。]*?選/.test(x));
      const cm = ci >= 0 && sents[ci].match(/^(.{2,60}?)(であれば|あれば|いれば|なら)、(次の.*)$/);
      const cnd = cm && cm[1].replace(COND_PREFIX, "");
      const cc = cm && parseIf(cnd);
      if (cc) {
        modeIf = { c: cc, text: cnd + cm[2] };
        sents[ci] = cm[3];
      }
    }
    const mi = sents.findIndex((x) => /^(?:そうしたら、|そしたら、|そうした場合、|その後、|自分が勝ったら、)?次の(?:うち|中から|いずれか|能力|効果)[^。]*?(?:選|行|使)/.test(x));
    if (opts.length && mi >= 0) {
      steps.push(...parseBody(sents.slice(0, mi).join("")));
      const mm = sents[mi].match(/(\d+|ひと|ふた)(?:つ|回)/);
      const ifP = /^(?:そうしたら|そしたら|そうした場合)、/.test(sents[mi]);
      // 担当 d（7回目）：「ガチンコ・ジャッジする。自分が勝ったら、次のうちいずれか1つを選ぶ」（希望の絆 鬼修羅）：勝った時だけ選ぶ
      const gWin = /^自分が勝ったら、/.test(sents[mi]) ? steps.filter((x) => x.k === "gachi").pop() : null;
      // 選択肢が1つで「次の能力をN回行う」：その能力をN回続けて使う
      const nx = opts.length === 1 && sents[mi].match(/^次の(?:能力|効果)を(\d+)回(?:行う|使う)。$/);
      if (nx) {
        const one = parseBody(opts[0]);
        for (let r = 0; r < +nx[1]; r++) steps.push(...one.map((x) => ({ ...x })));
        return steps;
      }
      // 「（条件）があれば、両方選んでもよい」「〜なら、かわりに2回選んでもよい」：条件を満たせば選べる数が増える（alt）
      let alt = null;
      for (const x of sents.slice(mi + 1)) {
        const am = x.replace(/^[^（(]*[（(]/, "").match(/^(.+?)(があれば|あれば|なら|いれば)、(?:かわりに|\d+つのかわりに)?(両方|すべて|(\d+)回)選んでもよい/);
        if (am) alt = { cond: am[1] + am[2], n: am[4] ? +am[4] : opts.length, rep: !!am[4] };
      }
      if (modeIf) {
        const g = ++gid;
        steps.push({ k: "if", c: { ...modeIf.c, neg: false }, text: modeIf.text, g });
        steps.push({ ig: g, k: "modes", ifPrev: ifP, n: mm ? num(mm[1]) : 1, rep: /回/.test(sents[mi]) && !(alt && !alt.rep && /^次の中から1回選ぶ/.test(sents[mi])) && /回/.test(sents[mi]), text: sents.slice(mi).join(""), options: opts.map((o) => ({ text: o, steps: parseBody(o) })), ...(alt ? { alt } : {}) });
      } else steps.push({ ...(gWin ? { gg: gWin.g } : {}), k: "modes", ifPrev: ifP, n: mm ? num(mm[1]) : 1, rep: /回/.test(sents[mi]) && !(alt && !alt.rep && /^次の中から1回選ぶ/.test(sents[mi])) && /回/.test(sents[mi]), text: sents.slice(mi).join(""), options: opts.map((o) => ({ text: o, steps: parseBody(o) })), ...(alt ? { alt } : {}) });
      return steps;
    }
    return parseBody(body);
  };
  const res = { strig: lines.some((x) => /^(?:スーパー・)?S・トリガー/.test(x.l)), charger: lines.some((x) => /^(?:水晶)?チャージャー/.test(x.l)), ccharger: lines.some((x) => /^水晶チャージャー/.test(x.l)), steps: [], text: "", abil: [] };
  if (kind === "spell") {
    const body = lines.filter(({ l }) => !KEYWORD_LINE.test(l) && !/^(?:スーパー・)?S・トリガー/.test(l) && !/^革命0トリガー|^ドロン・ゴー|^ニンジャ・K|^ワンダブル|^マスターG・O・D・S|^超サバイバー|^D・D・D|^G・ゼロ|^逆転撃|^Zラッシュ|^(?:W・)?シンパシー|^キリフダッシュ|^ガチャンコ|^ミラクル|^リサイクル|^アタック・チャンス|^(?:罪・)?無月の大罪|^ホーリー・フィールド$|^S・トリガー/.test(l) && !SPELL_SIDE_LINE.test(l) && !/^自分のターンのはじめに、この(?:呪文|カード)が自分のマナゾーンにあれば/.test(l) && !/^(?:相手の|自分の|各)ターンの(?:はじめ|終わり)に、.*この呪文を(?:コストを支払わずに)?唱えてもよい。?$/.test(l)); // 担当 a（12回目）／担当 常在2：手札から唱える「ターンの終わりに」（真気楼と誠偽感の決断）も入れない：マナゾーンで働く「ターンのはじめ」は唱えた時の効果に入れない
    for (let i = body.length - 1; i >= 0; i--) if (/^マスター必殺トルネード[:：]/.test(body[i].l)) body.splice(i, 1); // 担当 hunt4：「マスター必殺トルネード：相手のターンの終わりに…この呪文を唱える」は唱えた時の効果ではない（入れると唱えるたびに自分をもう一度唱え続ける）
    res.text = body.map((x) => [x.l.replace(/^【OD:[^】]*】/, "OD："), ...x.opts.map((o) => "▶" + o)].join("\n")).join("\n");
    body.forEach(({ l, opts }) => {
      const odm = l.match(/^【OD:([^】]*)】/);
      let st = withModes(l.replace(/^【OD:[^】]*】/, ""), opts);
      // 担当 matakanarazu：呪文の「このカードを出す」（必ず行う）は聞かずに自動で出す（出た時の能力は使う：SoloPlay.jsx の selfPutOut）
      if (/^このカードを出す。?$/.test(l)) st = st.map((x) => (x.k === "self" && x.to === "battle" && !x.may ? { ...x, auto: true, text: "このカードを出す" } : x));
      res.steps.push(...(odm ? st.map((x) => ({ ...x, od: odm[1] })) : st));
    });
  } else {
    // ◆能力（マナドライブで使う）
    const dia = lines.filter(({ l }) => /^◆/.test(l)).map(({ l }) => l.replace(/^◆\s*/, "")).join("");
    const withDia = (steps) =>
      steps.flatMap((x) => (x.k === "diamond" ? (dia ? parseBody(dia).map((y) => ({ ...y, ifPrev: y.ifPrev || x.ifPrev, mdg: x.mdg })) : [{ k: "manual", text: "このクリーチャーの◆能力を使う", ifPrev: x.ifPrev, mdg: x.mdg }]) : [x]));
    // キズナ（出た時に自分のクリーチャー1体のKZ能力）・キズナプラス・キズナコンプ（攻撃する時）
    const kw = (w) => lines.some(({ l }) => l === w);
    const kzAdd = (text, steps) => {
      res.text += (res.text ? "\n" : "") + text;
      res.steps.push(...steps);
      res.abil.push({ text, steps });
    };
    if (kind === "creature" && kw("キズナ")) kzAdd("キズナ：自分のクリーチャー1体のKZ能力を使う", [{ k: "kz", pick: 1 }]);
    if (kind === "attack" && kw("キズナプラス")) kzAdd("キズナプラス：下のカードを1枚墓地に置いてもよい。そうしたら、このクリーチャーと他のクリーチャー1体のKZ能力を使う", [{ k: "kzplus", may: true }]);
    if (kind === "creature" && kw("超魂レイド"))
      kzAdd("超魂レイド：山札の上から3枚を表向きにし、このクリーチャーの進化元になれるカードを1枚、この下に置いてもよい。残りは好きな順序で山札の下へ", [
        { k: "look", n: 3 },
        { k: "pick", from: "look", n: 1, may: true, to: "under", host: "self", f: { evoSrc: true }, cond: "進化元になれるカード" },
        { k: "rest", to: "deck", bottom: true, shuffle: false, ordered: true },
      ]);
    if (kind === "attack" && kw("キズナコンプ")) kzAdd("キズナコンプ：好きな数の自分のクリーチャーのKZ能力を使う", [{ k: "kz", pick: 99 }]);
    if (kind === "frev") res.ext = lines.some(({ l }) => /^極限ファイナル革命/.test(l));
    lines.forEach(({ l, opts }) => {
      if (kind !== "frev" && /ファイナル革命[：:]/.test(l)) return;
      if (kind === "rev" && /ファイナル革命/.test(l)) return;
      const m = l.match(TRIG[kind] || CIP);
      if (!m) return;
      let body = l.slice(m.index + m[0].length);
      const isBR = /^【BR】/.test(body);
      body = body.replace(/^【BR】/, "");
      const vim = body.match(/^【経由:([^】]*)】/);
      body = body.replace(/^【経由:[^】]*】/, "");
      const fhm = /^【手札から】/.test(body); // 担当 d（6回目）：手札から出た時だけ
      body = body.replace(/^【手札から】/, "");
      const nsm = /^【召喚以外】/.test(body);
      body = body.replace(/^【召喚以外】/, "");
      const odm = body.match(/^【OD:([^】]*)】/);
      body = body.replace(/^【OD:[^】]*】/, "");
      const cw = cWrap(body, () => ++gid);
      body = cw.body;
      const text = [body, ...opts.map((o) => "▶" + o)].join("\n");
      let steps = withDia(withModes(body, opts));
      if (isBR) steps = steps.map((x) => ({ ...x, br: true }));
      if (odm) steps = steps.map((x) => ({ ...x, od: odm[1] }));
      if (vim) steps = steps.map((x) => ({ ...x, viaOnly: vim[1] }));
      if (nsm) steps = steps.map((x) => ({ ...x, noSum: true }));
      if (fhm) steps = steps.map((x) => ({ ...x, handOnly: true }));
      steps = cw.wrap(steps);
      if (kind === "frev" && !steps.length) steps = [{ k: "manual", text: body }];
      if (/進化して出た時/.test(l)) steps = steps.map((x) => ({ ...x, evoOnly: true }));
      // 「召喚によって出た時」：召喚して出たときだけ（効果で出したときは使わない）
      if ((kind === "creature" || !TRIG[kind]) && /召喚によって(?:バトルゾーンに)?出た時/.test(m[0])) steps = steps.map((x) => ({ ...x, sumOnly: true }));
      // 「自分のターン中に、このクリーチャーがバトルに勝った時」
      if (steps.length && /自分のターン中に、/.test(m[0])) {
        const og = ++gid;
        steps = [{ k: "if", c: { myTurn: true, neg: false }, text: "自分のターン中", g: og }, ...steps.map((x) => ({ ...x, og }))];
      }
      // 「相手のターンにこのクリーチャーが出た時」：相手のターンでなければ何もしない（rest：あとの手順をすべて飛ばす）
      if (steps.length && /^相手のターン(?:中)?に、?$/.test(l.slice(0, m.index))) {
        const og = ++gid;
        steps = [{ k: "if", c: { oppTurn: true, neg: false }, text: "相手のターン中", g: og }, ...steps.map((x) => ({ ...x, og }))];
      }
      res.text += (res.text ? "\n" : "") + text;
      res.steps.push(...steps);
      res.abil.push({ text, steps });
    });
  }
  cache.set(key, res);
  return res;
}

// カードを出した・唱えたときの効果。spellFace はツインパクトの呪文側を唱えるときの面
export function effectsOf(card, mode) {
  if (!card) return null;
  trigC();
  trigA4(TRIG); // 担当 a（3回目）のきっかけ（src/fx/a4.js）
  trigA13(TRIG); // 担当 a（13回目）：手札から捨てられた時（src/fx/a13.js）
  if (mode === "spell") {
    const face = /呪文/.test(card.t || "") ? card : (card.b || []).find((f) => /呪文/.test(f.t || ""));
    return face && face.e ? parseFace(face.e, "spell") : null;
  }
  return card.e ? parseFace(card.e, TRIG[mode] ? mode : "creature") : null;
}

// G・ストライク：シールドから手札に加わる時、表向きにして、相手のクリーチャー1体を選んでもよい（そのターン、攻撃できない）
export function hasGStrike(card) {
  return [card, ...((card && card.b) || [])].some((f) => f && f.e && /(?:^|\n)\s*G・ストライク/.test(f.e));
}
export function hasStrig(card) {
  return [card, ...((card && card.b) || [])].some((f) => f && f.e && parseFace(f.e, "spell").strig);
}

const ZJ = {
  under: "下のカード", hyper: "超次元ゾーン", tap: "タップ", untap: "アンタップ", hand: "手札", battle: "バトルゾーン", mana: "マナゾーン", grave: "墓地", shield: "シールド", deck: "山札", look: "見ているカード" };
export function stepLabel(x) {
  const opt = x.may ? "（任意）" : "";
  if (x.b5label) return x.b5label + opt; // 担当 b（4回目）：数を数える手順の見出し（src/fx/b5.js）
  if (x.k === "fxb5") return x.text || "効果"; // 担当 b（4回目）
  if (x.k === "pick" && x.brk && x.dynN && x.from === "shield" && x.text) return x.text + opt; // 担当 marshal：「同じ数の自分のシールドをブレイクする」（マーシャル・クロウラー。前は「シールドから1枚手札へ」と出ていた）
  if (x.k === "fxb6") return x.text || "効果"; // 担当 b（5回目）
  if (x.k === "fxb7") return x.text || "効果"; // 担当 b（6回目）
  if (x.k === "ocast") return x.text || "相手が捨てた呪文を唱える（任意）"; // 担当 seikimatsu
  switch (x.k) {
    case "if":
      return `条件：${x.text}`;
    case "fxa":
    case "fxb4":
    case "fxc5": // 担当 c（4回目）
    case "fxd6": // 担当 d（5回目）
    case "fxd7": // 担当 d（6回目）
    case "fxd8": // 担当 d（7回目）
    case "fxd8m":

    case "fxc6": // 担当 c（5回目）
    case "fxc7": // 担当 c（6回目）
    case "fxc8": // 担当 c（7回目）
      return x.text || "効果";
    case "usecard":
      return `${x.label ? x.label + "で" : ""}${x.mode === "spell" ? "唱える" : "召喚する"}`;
    case "xturn":
      return "このターンの後に自分のターンを追加する";
    case "eot":
    case "swapmh":
    case "plpick":
      return x.text;
    case "gachi":
      return `${x.power ? "パワー・" : ""}ガチンコ・ジャッジ（自分の山札の上のカードの${x.power ? "パワー" : "コスト"}が相手以上なら勝ち）${opt}`;
    case "spellto":
      if (x.to === "under" && x.host) return `唱えた後、墓地のかわりに《${x.host}》の下に置く（いなければ墓地）`;
      return `唱えた後、墓地のかわりに${x.to === "deck" ? (x.bottom ? "山札の下" : "山札の上") : ZJ[x.to] || x.to}へ置く${opt}`;
    case "glink":
      return "G・リンク：リンクするゴッドを選ぶ（任意）";
    case "sfpick":
      return "シールド・フォース：シールドを1つ選ぶ（任意）";
    case "flipself":
      return x.text || "このクリーチャーを裏返す";
    case "awlink":
    case "dsw":
      return x.text;
    case "rep":
      return x.text || "くり返す能力";
    case "crossto":
      return "クロスするクリーチャーを選ぶ";
    case "dynamo":
      return "ダイナモ：タップして、パワーと能力を他のダイナモ1体に加える";
    case "jokyo":
      return "解除：離れるかわりに、コストの小さいほうに裏返す";
    case "oshv":
      return `相手のシールドを${x.n || 1}つ見る${x.grave ? "（墓地に置いてもよい。そうしたら相手は山札の上から1枚をシールド化）" : ""}`;
    case "tapself":
      return `${x.card ? "このカード" : "このクリーチャー"}を${x.tap ? "タップ" : "アンタップ"}する${opt}`;
    case "tapall":
      return `自分の${x.zone === "mana" ? "マナゾーンの" : ""}${x.cond || "カード"}をすべて${x.tap ? "タップ" : "アンタップ"}${opt}`;
    case "all":
      return `${x.both ? "" : "自分の"}${ZJ[x.from]}${x.cond ? `の「${x.cond}」` : "のカード"}をすべて${x.to === "deck" ? (x.bottom ? "山札の下" : "山札の上") : ZJ[x.to]}へ${x.both ? "（自分のぶん）" : ""}${opt}`;
    case "draw":
      if (x.per && typeof x.per === "object" && x.per.moved) return `${x.per.w || "そのカード"}1枚につき、カードを${x.n}枚引く${opt}`;
      if (x.per === "cards" || x.per === "under" || x.per === "civ") return `${{ cards: "選んだカード", under: "下のカード", civ: "文明" }[x.per]}1${x.per === "civ" ? "つ" : "枚"}につき、カードを${x.n}枚${x.upTo ? "まで" : ""}引く${opt}`;
      if (x.per && x.per.s6) return `${x.per.s6.text}につき、カードを${x.n}枚引く${opt}`; // 照合4
      return x.per && x.per.zone ? `自分の${ZJ[x.per.zone]}の${x.per.w || "カード"}1枚につき、カードを${x.n}枚引く${opt}` : x.per === "shieldup" ? `自分の表向きのシールド1つにつき、カードを${x.n}枚引く${opt}` : `カードを${x.n}枚${x.upTo ? "まで" : ""}引く${opt}`;
    case "top":
      return `山札の上から${x.per ? "数えた数" : `${x.n}枚`}を${x.down ? "裏向きで" : ""}${x.tap ? "タップして" : ""}${ZJ[x.to] || x.to}へ${opt}`;
    case "look":
      return `山札の上から${x.n}枚を見る`;
    case "s7":
      return x.text;
    case "nolose":
    case "oppstay":
      return x.text;
    case "topunder":
      return `山札の上から${x.n}枚を表向きにして、このクリーチャーの下に置く`;
    case "gstrike":
      return "G・ストライク：相手のクリーチャーを1体選ぶ（このターン攻撃できない・任意）";
    case "win":
      return `${x.min ? `含まれるカードが${x.min}枚以上なら、` : ""}${x.win ? "このゲームに勝つ" : "このゲームに負ける"}`;
    case "afteratk":
      return `攻撃の後、このクリーチャーを${x.to === "grave" ? "破壊" : "手札に戻す"}（攻撃の終わりに処理）`;
    case "choosew":
      return `${x.what}を1つ選ぶ`;
    case "cdefer":
      return `選んだ${"種族文明"}で処理：${x.text}`;
    case "plsel":
      return `プレイヤーを1人選ぶ${opt}`;
    case "plall":
      return `選んだプレイヤーの${ZJ[x.from]}を${x.shuf ? "シャッフルして" : ""}山札の下へ`;
    case "ask":
      return `条件を確かめる：${x.text}`;
    case "declare":
      return "数字を1つ選んで宣言する";
    case "stack2":
      return "自分のクリーチャーを2体選び、1体をもう1体の下に置く（任意）";
    case "deckunder":
      return `山札の上から${x.n}枚を表向きにして、このクリーチャーの下に置く（任意）`;
    // 担当 b（src/fx/b.js）で増やした手順
    case "until":
      return `山札の上から「${x.cond || "カード"}」が${x.n > 1 ? `${x.n}枚` : ""}出るまで表向きにする`;
    case "drawto":
      return `手札が${x.n}枚になるまでカードを引く${opt}`;
    case "deckbot":
      return `山札の一番下から${x.n}枚を${ZJ[x.to] || x.to}へ${opt}`;
    case "dly": // 担当 askmemo
      return `次の自分のターンの${x.when === "mystart" ? "はじめ" : "終わり"}に「${x.body || ""}」（覚えておいて、そのときに処理）`;
    case "restrict":
      return `行動の制限を記録：${x.text.replace(/^[^、]*、/, "")}`;
    case "grant":
      return `${{ turn: "このターン", oppstart: "次の相手のターンのはじめまで", mystart: "次の自分のターンのはじめまで", oppend: "次の相手のターンの終わりまで", myend: "次の自分のターンの終わりまで" }[x.until]}、${x.target === "self" ? "このクリーチャー" : x.target === "last" ? "選んだクリーチャー" : "自分のクリーチャー"}に効果を付ける：${x.text.replace(/^[^、]*、/, "")}`;
    case "mugetsu":
      return `無月の門：${x.info ? x.info.fCond : "魔導具"}を${x.info ? x.info.n : ""}つ選び、その上に《${x.name || "このクリーチャー"}》を召喚する（任意）`;
    case "shieldstack":
      return `${x.what === "deck" ? (x.each ? "山札の上から各シールドに1枚ずつ" : x.n > 1 ? `山札の上から${x.n}枚${x.upTo ? "まで" : ""}` : "山札の上から1枚目") : x.what === "look" ? "見ているカード" : "この呪文"}を${x.up ? "表向き" : "裏向き"}のまま、自分のシールド1つの${x.pos === "top" ? "上" : "下"}に置く（束は1つと数える）${x.may ? "（任意）" : ""}`;
    case "tuck":
      return `${x.what === "self" ? "このカード" : "出たカード"}を${x.hostSelf ? "このクリーチャー" : x.hostF === "evo" ? "NEO・進化クリーチャー1体" : "クリーチャー1体"}の下に置く${opt}`;
    case "aura":
      return x.kind === "giga" ? "オーラ（ギガ・オレガ・オーラ）を自分のGRクリーチャーに付けてからGR召喚するか、GR召喚を2回してそのうちの1体に付ける" : "オーラを自分のGRクリーチャーに付けるか、GR召喚してそれに付ける";
    case "auramove":
      return `付いていたオーラをすべて${ZJ[x.to]}へ`;
    case "pick":
      if (x.keep) return `${ZJ[x.from]}から残す${String(x.cond || "カード").replace(/^残す|（ほかは[^）]*）$/g, "")}を${x.n}枚選ぶ（残りは${ZJ[x.to] || "墓地"}へ）${opt}`; // 担当 hunt3：選んだものを残す
      if (x.to === "auraon") return `${ZJ[x.from]}から${x.cond ? `「${x.cond}」を` : ""}${x.n}枚${x.upTo ? "まで" : ""}選んで、このクリーチャーに付ける${opt}`; // オーラ（src/fx/aura.js）
      if (x.to === "hyperon") return `バトルゾーンから${x.cond ? `「${x.cond}」を` : ""}${x.n}枚選んで、ハイパーモードを解放する${opt}`;
      if (x.to === "cast") return `${ZJ[x.from]}${x.from2 ? `または${ZJ[x.from2]}` : ""}から${x.cond ? `「${x.cond}」を` : ""}${x.n}枚${x.upTo ? "まで" : ""}選んで、コストを支払わずに使う${opt}`;
      if (x.from2) return `${ZJ[x.from]}${x.from3 ? `、${ZJ[x.from3]}` : ""}または${ZJ[x.from2]}から${x.cond ? `「${x.cond}」を` : ""}${x.n}枚${x.upTo ? "まで" : ""}選んで${ZJ[x.to]}へ${opt}`;
      if (x.to === "view") return `シールドを${x.n}つ選んで見る${opt}`;
      if (x.to === "reveal") return `手札から${x.cond ? `「${x.cond}」を` : ""}${x.n >= 99 ? "好きな数" : `${x.n}枚`}${x.upTo ? "まで" : ""}選んで相手に見せる${opt}`;
      if (x.to === "keep") return `残す${x.cond || "カード"}を${x.n}枚選ぶ（残りは${ZJ[x.rest || "mana"]}へ）`;
      if (x.to === "mark") return `${x.cond || "クリーチャー"}を${x.n}体選ぶ`;
      if (x.to === "sel" || x.to === "fight") return `${x.cond || "クリーチャー"}を${x.n >= 99 ? "好きな数" : `${x.n}体`}${x.upTo ? "まで" : ""}選ぶ${x.to === "fight" ? "（その2体をバトルさせる）" : ""}${opt}`;
      if (x.to === "fliptoggle") return `見たシールドを${x.n}つ${x.upTo ? "まで" : ""}選んで、表向き／裏向きを入れかえる${opt}`;
      if (x.to === "flip") return `${ZJ[x.from]}から${x.cond ? `「${x.cond}」を` : ""}${x.n}枚選んで、裏向きにする${opt}`;
      if (x.to === "under") return `${ZJ[x.from]}から${x.cond ? `「${x.cond}」を` : ""}${x.n}枚${x.upTo ? "まで" : ""}選んで、このクリーチャーの下に置く${opt}`;
      return `${ZJ[x.from]}から${x.cond ? `「${x.cond}」を` : ""}${x.n >= 99 ? "好きな数" : `${x.n}枚`}${x.upTo ? "まで" : ""}${x.to === "deck" ? (x.bottom ? "山札の下" : "山札の上") : ZJ[x.to]}へ${opt}`;
    case "unhold":
      return "（使ったカードの処理が終わったら）置いておいた見ているカードの残りを戻す";
    case "rest":
      return `残りを${x.shuffle ? "シャッフルして" : ""}${x.to === "deck" ? (x.bottom ? "山札の下" : "山札の上") : ZJ[x.to]}へ`;
    case "shuffle":
      return x.keepTop ? "山札をシャッフルし、選んだカードを一番上に置く" : "山札をシャッフル";
    case "gr":
      return `GR召喚${x.n > 1 ? `を${x.n}回` : ""}${opt}`;
    case "opp":
      return `相手への効果（省略）：${x.text}`;
    case "oact":
      return `相手への効果：${x.text}`;
    case "note":
      return x.text;
    case "sback":
      return "S・バックを使うか選ぶ";
    case "finish":
      return "唱えた呪文を墓地へ";
    case "self":
      return x.to === "cast" ? `この呪文をコストを支払わずに唱える${opt}` : `このクリーチャーを${x.to === "deck" ? "山札の下" : ZJ[x.to]}へ${opt}`;
    case "hyperon":
      return `${{ self: "このクリーチャー", last: "そのクリーチャー", all: x.hp ? "自分の超化獣クリーチャーすべて" : "自分のクリーチャーすべて" }[x.target]}のハイパーモードを解放する（次の自分のターンのはじめまで）${x.blocker ? "。「ブロッカー」を与える" : ""}`;
    case "modes":
      return `選ぶ：${x.text}`;
    case "altuse":
      return "カードを選んで、このクリーチャーを出す（任意）";
    case "joe":
      return "このクリーチャーを山札の下に置いて、カードを1枚引く";
    case "bad":
      return "このクリーチャーを破壊する";
    case "md":
      return `マナドライブ：マナが${x.n}枚以上で${x.what}があるか確かめる`;
    case "kz":
      return x.pick >= 99 ? "好きな数のクリーチャーのKZ能力を使う" : "クリーチャー1体のKZ能力を使う";
    case "kzplus":
      return "キズナプラス：下のカードを1枚墓地に置いて、KZ能力を使う（任意）";
    case "useetb": // 担当 murdan
    case "movedto":
      if (x.opp) return x.text;
      return `手動で処理：${x.text}`;
    case "borrow":
      return `${x.cond ? `「${x.cond}」の` : ""}「出た時」の能力を1つ使う${opt}`;
    case "until":
      return `山札の上から、${x.cond || "クリーチャー"}が出るまで表向きにし、それを出す。残りはシャッフルして山札の下へ${opt}`;
    case "rev0":
      if (x.spell) return `革命0トリガー：《${x.name || "この呪文"}》をコストを支払わずに唱える${opt}`;
      return `革命0トリガー：山札の上から1枚目を表向きにし、それが${(x.civs || []).join("または")}の進化ではないクリーチャーなら出して、この上に《${x.name || "このクリーチャー"}》を重ねる${opt}`;
    case "oseal":
      return `相手は自身のクリーチャーすべてに封印を${x.n || 1}つ付ける`;
    case "zlink":
      return "この零龍星雲を《滅亡の起源 零無》にリンクする（任意）";
    case "unseal":
      return `封印を1つ外す${x.cor ? `（${x.cor}）` : ""}`;
    // 担当 c が足した手順
    case "strigall":
      return x.text;
    case "noatk":
      return "このターン、自分の他のクリーチャーは攻撃できない";
    case "shfill":
      return `シールドが合計${x.total || 5}つになるよう、山札の上からシールド化する`;
    default:
      return `手動で処理：${x.text}`;
  }
}

// ---------- 攻撃の時に手札から使う能力（侵略・革命チェンジ・アタック・チャンス）とニンジャ・ストライク ----------
const ATK_KW = [
  [/^(?:S{1,3}級)?侵略(?:\[[^\]]*\])?\s*[:−\-ー]\s*(.*)$/, "invade"],
  [/^[SP]?革命チェンジ\s*[:−\-ー]\s*(.*)$/, "change"],
  [/^アタック・チャンス\s*[:−\-ー]\s*(.*)$/, "chance"],
];
const KW_NAME = { invade: "侵略", change: "革命チェンジ", chance: "アタック・チャンス", ninja: "ニンジャ・ストライク" };
export const kwName = (k) => KW_NAME[k];

// 「火または自然の、パワー4000以上のクリーチャー」「名前に《ボルシャック》とあるクリーチャー」「ゼニス、アンノウンまたはオラクル」など
export function parseCond(text) {
  let p = String(text || "").normalize("NFKC").trim();
  const f = { text: p };
  const take = (re, fn) => {
    const m = p.match(re);
    if (m) {
      fn(m);
      p = p.replace(re, "");
    }
  };
  p = p.replace(/[(（].*$/, "").trim(); // 後ろの注釈（自分の〜が攻撃する時…）
  take(/名前に《([^》]+)》(?:とある|を持つ)/, (m) => (f.name = m[1]));
  take(/^《([^》]+)》$/, (m) => (f.name = m[1]));
  // 「光と水と火を持つディスペクター」：その文明をすべて持つ
  take(/^((?:(?:光|水|闇|火|自然)と)+(?:光|水|闇|火|自然))を持つ/, (m) => (f.civAll = m[1].split("と")));
  const civRun = () => {
    const civs = [];
    for (;;) {
      const m = p.match(/^(?:または)?(光|水|闇|火|自然)(?:、?または|、|・)?/);
      if (!m) break;
      civs.push(m[1]);
      p = p.slice(m[0].length);
    }
    if (civs.length) {
      f.civ = civs;
      p = p.replace(/^(?:文明)?の、?/, "");
    }
  };
  civRun();
  take(/コスト(\d+)以上の?、?/, (m) => (f.cmin = +m[1]));
  take(/コスト(\d+)以下の?、?/, (m) => (f.cmax = +m[1]));
  take(/コスト(\d+)の、?/, (m) => (f.cmin = f.cmax = +m[1]));
  take(/パワー(\d+)以上の?、?/, (m) => (f.pmin = +m[1]));
  take(/^多色の?/, () => (f.multi = true));
  take(/^ハイパーモード状態の/, () => (f.hyperMode = true)); // SoloPlay が _hy をつけて渡す
  if (!f.civ) civRun(); // 「コスト3以上の火のクリーチャー」
  p = p.replace(/^の/, "").trim();
  // 「水の侵略者または水のリキッド・ピープル」：どれにも同じ文明がつく
  {
    const ws = p.split(/または|、/);
    const c0 = ws[0].match(/^(光|水|闇|火|自然)の/);
    if (!f.civ && ws.length > 1 && c0 && ws.every((w) => w.startsWith(c0[0]))) {
      f.civ = [c0[1]];
      p = ws.map((w) => w.slice(c0[0].length)).join("または");
    } else if (f.civ && f.civ.length === 1 && ws.length > 1 && ws.slice(1).every((w) => w.startsWith(f.civ[0] + "の"))) {
      p = ws.map((w, i) => (i ? w.slice(f.civ[0].length + 1) : w)).join("または");
    }
  }
  // 残りは「AまたはB」「A、B」の種族・種類のどれか
  const words = p
    .split(/、|または|か、/)
    .map((w) => w.replace(/^の/, "").trim())
    .filter(Boolean);
  // 「コスト3以上のジャイアントまたはコスト3以上のマジック」：それぞれの言葉にコスト条件がつく
  if (words.slice(1).some((w) => /^コスト\d+/.test(w))) {
    const wc = {};
    words.forEach((w, i) => {
      const m = w.match(/^コスト(\d+)(以上|以下)?の?/);
      const g = {};
      if (m) {
        if (m[2] !== "以下") g.min = +m[1];
        if (m[2] !== "以上") g.max = +m[1];
        words[i] = w.slice(m[0].length);
      } else if (i === 0) {
        if (f.cmin != null) g.min = f.cmin;
        if (f.cmax != null) g.max = f.cmax;
      }
      wc[words[i]] = g;
    });
    delete f.cmin;
    delete f.cmax;
    f.wc = wc;
  }
  f.words = words;
  if (words.some((w) => !/^[゠-ヿー・一-鿿A-Za-z0-9]+$/.test(w) || w.length > 20)) f.loose = true;
  return f;
}
// 数える対象（「自分の墓地にあるクリーチャー」「相手のマナゾーンにあるカード」「バトルゾーンにあるクリーチャー」など）を読む
// → { zones: [{ side: "me"|"opp", zone: "battle"|"mana"|"grave"|"shield"|"shieldUp" }], f（parseCond）, tap（タップしているものだけ） }。読めないものは null
// defSide：持ち主が書かれていないとき（シンパシーは自分、「クリーチャー1体につき」は両方）
export function countSpec(phrase, defSide = "me") {
  let p = String(phrase || "").normalize("NFKC").trim().replace(/^、/, "");
  if (/このターン|こうして|このようにして|持つ|カードタイプ|リンク|進化元|同じ種族|下に重ね|封印|選んだ|見せた|捨てた|アンタップした/.test(p)) return null;
  let side = null;
  let zone = null;
  let tap = false;
  const take = (re, fn) => {
    const m = p.match(re);
    if (m) {
      fn(m);
      p = p.replace(re, "").trim();
      return true;
    }
    return false;
  };
  take(/^すべての墓地(?:にある|の)、?/, () => ((side = "both"), (zone = ["grave"])));
  take(/^(?:バトルゾーンと墓地|墓地とバトルゾーン)にある、?(自分|相手)の/, (m) => ((side = m[1] === "自分" ? "me" : "opp"), (zone = ["battle", "grave"])));
  take(/^(バトルゾーン|マナゾーン|墓地|シールドゾーン)にある、?(自分|相手)の/, (m) => ((side = m[2] === "自分" ? "me" : "opp"), (zone = [{ バトルゾーン: "battle", マナゾーン: "mana", 墓地: "grave", シールドゾーン: "shield" }[m[1]]])));
  take(/^バトルゾーンにある、?/, () => ((side = side || "both"), (zone = zone || ["battle"])));
  take(/^(自分|相手)の、?/, (m) => (side = m[1] === "自分" ? "me" : "opp"));
  take(/^(墓地またはマナゾーン|マナゾーンまたは墓地)(?:にある|の)、?/, () => (zone = ["grave", "mana"]));
  take(/^(マナゾーン|墓地|シールドゾーン|バトルゾーン)(?:にある|の)、?/, (m) => (zone = [{ バトルゾーン: "battle", マナゾーン: "mana", 墓地: "grave", シールドゾーン: "shield" }[m[1]]]));
  take(/^タップしている/, () => (tap = true));
  if (/^シールド(?:ゾーンにあるカード)?$/.test(p) && !zone) {
    zone = ["shield"];
    p = "カード";
  }
  if (zone && zone[0] === "shield" && /^表向きのカード$/.test(p)) {
    zone = ["shieldUp"];
    p = "カード";
  }
  let distinct = false;
  let civs = false;
  take(/^コストが異なる/, () => (distinct = true));
  if (/^文明$/.test(p)) (civs = true), (p = "カード"); // 「相手のマナゾーンにある文明1つにつき」：文明の種類を数える
  p = p.replace(/《([^》]+)》と名前にある/, "名前に《$1》とある");
  if (!p) return null;
  side = side || defSide;
  zone = zone || ["battle"];
  // 「AとB」「A、BおよびC」（シンパシー）：どれかを持つもの
  if (!/《/.test(p)) p = p.replace(/および|と(?=[゠-ヿ])/g, "または");
  p = p.replace(/エレメント/g, "カード");
  const f = parseCond(p);
  if (f.loose) return null;
  // 「ハンター・クリーチャー」「無色クリーチャー」：種族（文明）とクリーチャーに分けて見る（cre：クリーチャーだけ、colorless：無色だけ）
  f.words = (f.words || []).map((w) => {
    const m = w.match(/^(.+?)・?クリーチャー$/);
    if (!m) return w;
    f.cre = true;
    if (m[1] === "無色") return (f.colorless = true), "クリーチャー";
    return m[1];
  });
  const sides = side === "both" ? ["me", "opp"] : [side];
  return { zones: sides.flatMap((sd) => zone.map((z) => ({ side: sd, zone: z }))), f, tap, ...(distinct ? { distinct: true } : {}), ...(civs ? { civs: true } : {}) };
}
export function matchCond(f, c, zone) {
  if (!f || !c) return true;
  if (zone === "battle") c = battleFace(c); // 担当 twin
  const faces = [c, ...(c.b || [])];
  const k = parseInt(c.k, 10);
  const pw = parseInt(String(c.p || "").replace(/[^\d]/g, ""), 10);
  if (f.name && !faces.some((x) => (x.n || "").includes(f.name))) return false;
  const cv = civsForFilter(f, c, zone); // 担当 twin：ツインパクトは両方の面の文明
  if (f.civ && !cv.some((v) => f.civ.includes(v))) return false;
  if (f.hyperMode && !c._hy) return false;
  if (f.civAll && !f.civAll.every((v) => cv.includes(v))) return false;
  if (f.multi && !(cv.length > 1)) return false;
  const kIn = (lo, hi) => (zone && (c.b || []).length ? faceCosts(c) : [k]).some((v) => (lo == null || v >= lo) && (hi == null || v <= hi)); // 担当 twin
  if ((f.cmin != null || f.cmax != null) && !kIn(f.cmin, f.cmax)) return false;
  if (f.pmin != null && !(pw >= f.pmin)) return false;
  if (f.words && f.words.length) {
    const ok = f.words.some((w) => {
      const g = f.wc && f.wc[w];
      if (g && ((g.min != null && !(k >= g.min)) || (g.max != null && !(k <= g.max)))) return false;
      if (w === "クリーチャー") return faces.some((x) => /クリーチャー/.test(x.t || ""));
      if (w === "進化クリーチャー") return /進化/.test(c.t || "");
      if (w === "カード") return true;
      // 「ナイト・カード」「アーマード・ドラゴン・カード」は種族などの言葉だけで見る
      const w2 = w.replace(/・カード$/, "") || w;
      return faces.some((x) => (x.r || c.r || []).some((r) => r.includes(w2)) || (x.n || "").includes(w2) || (x.t || "").includes(w2));
    });
    if (!ok) return false;
  }
  return true;
}
// カードが持つ攻撃時の能力：[{ k: "invade"|"change"|"chance"|"ninja", cond, f, n }]
export function attackAbilities(card) {
  if (!card) return [];
  const out = [];
  const lines = card.e ? cleanText(card.e).split("\n").map((l) => l.trim()) : [];
  for (const l of lines) {
    for (const [re, k] of ATK_KW) {
      const m = l.match(re);
      if (m && !out.some((x) => x.k === k)) out.push({ k, cond: m[1], f: parseCond(m[1]) });
    }
    const nm = l.match(/^(?:ウラ・)?ニンジャ・ストライク\s*(\d+)/);
    if (nm && !out.some((x) => x.k === "ninja")) out.push({ k: "ninja", n: +nm[1] });
    // ニンジャ・チェンジN：手札のこのクリーチャーと、自分のコストN以上のメカかシノビを入れ替える／ニンジャ・K N：そのクリーチャーを手札に戻して、この呪文を唱える
    const nc = l.match(/^ニンジャ・(チェンジ|K)\s*(\d+)/);
    if (nc && !out.some((x) => x.k === (nc[1] === "K" ? "ninjaK" : "nchange"))) out.push({ k: nc[1] === "K" ? "ninjaK" : "nchange", n: +nc[2] });
  }
  // S級侵略・SSS級侵略：手札のほか、説明文に書かれたゾーン（バトルゾーン・墓地・マナゾーン・超次元ゾーン）からも重ねられる
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const sm = l.trim().match(/^S{1,3}級侵略[^\n]*?[(（]([^)）]*)/);
    const inv = out.find((x) => x.k === "invade");
    if (inv) {
      const r = sm ? sm[1] : /^S{1,3}級侵略\[轟速\]/.test(l.trim()) ? "手札か墓地、またはバトルゾーン" : "";
      if (/^S{1,3}級侵略/.test(l.trim())) inv.zones = ["hand", ...[["バトルゾーン", "battle"], ["墓地", "grave"], ["マナゾーン", "mana"], ["超次元ゾーン", "hyper"]].filter(([w]) => r.includes(w)).map(([, z]) => z)];
    }
  }
  // S革命チェンジ：手札または表向きでシールドゾーンにあるこのクリーチャーと入れ替える／P革命チェンジ：超次元ゾーンにあるこのクリーチャーと入れ替える
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const pm = l.trim().match(/^([SP])革命チェンジ\s*[:−\-ー]\s*(.*)$/);
    const ch = pm && out.find((x) => x.k === "change");
    if (!ch) continue;
    if (pm[1] === "S") ch.zones = ["hand", "shield"];
    else {
      ch.zones = ["hyper"];
      ch.cond = pm[2].replace(/^自分の/, "").replace(/が攻撃する時.*$/, "");
      ch.f = parseCond(ch.cond);
    }
  }
  // ニンジャ・ストライク／ウラ・ニンジャ・ストライク：「マナゾーンのカードがN枚以上で水文明があり」の文明を、元の文から読む
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const nm2 = l.trim().match(/^(ウラ・)?ニンジャ・ストライク\s*(\d+)[^\n]*?で([^、。（）]*?)文明があり/);
    const nj = nm2 && out.find((x) => x.k === "ninja" && x.n === +nm2[2]);
    if (nj && !nj.civs) {
      const cv = nm2[3].split(/と|または|、|\//).map((x) => x.trim()).filter((x) => ["光", "水", "闇", "火", "自然"].includes(x));
      if (cv.length) Object.assign(nj, { civs: cv, anyCiv: /または/.test(nm2[3]), ura: !!nm2[1] });
    }
  }
  // 逆転撃[自然(4)]：「(4)」は cleanText で消えるので、元の文から読む
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const gm = l.trim().match(/^逆転撃\s*\[([^\]]*?)\((\d+)\)\]/);
    if (gm && !out.some((x) => x.k === "gyaku")) out.push({ k: "gyaku", n: +gm[2], civs: gm[1].split("/").map((x) => x.trim()).filter(Boolean) });
  }
  // D・D・D[水(1)]：自分のクリーチャーが攻撃する時、コストを払って手札から実行できる
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const dm = l.trim().match(/^D・D・D\s*\[([^\]]*?)\((\d+)\)\]/);
    if (dm && !out.some((x) => x.k === "ddd")) out.push({ k: "ddd", n: +dm[2], civs: dm[1].split("/").map((x) => x.trim()).filter(Boolean) });
  }
  // ドギラゴン王道：マナゾーンに各文明があれば、「D・D・D[無色(8)]」を与え、そのコストを攻撃中のクリーチャーのコストの数少なくする
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const dm = l.trim().match(/^自分のマナゾーンに([^。]+?)の各文明があれば、このカードに「D・D・D\[([^\]]*?)\((\d+)\)\]」を与え、そのコストを攻撃中のクリーチャーのコストの数少なくする/);
    if (dm && !out.some((x) => x.k === "ddd")) out.push({ k: "ddd", n: +dm[3], civs: dm[2].split("/").map((x) => x.trim()).filter(Boolean), manaCivs: dm[1].split(/、|または|・/).map((x) => x.trim()).filter(Boolean), redAtk: true });
  }
  // 効果文がないときは、能力の名前（cards.json の a）だけで、条件なしとして扱う
  for (const a of card.a || []) {
    const k = /侵略/.test(a) && !/侵略ZERO/.test(a) ? "invade" : a === "革命チェンジ" ? "change" : a === "アタック・チャンス" ? "chance" : /^(?:ウラ・)?ニンジャ・ストライク/.test(a) ? "ninja" : null;
    if (k && !out.some((x) => x.k === k)) out.push(k === "ninja" ? { k, n: parseInt(a.replace(/\D/g, ""), 10) || 0 } : { k, cond: "", f: { loose: true } });
  }
  return out;
}

// ---------- 手札から使うときの別の方法（J・O・E・B・A・D・G・ゼロ・シンパシー）と、攻撃時・ブレイク時の能力 ----------
// [{ k: "joe"|"bad", n }, { k: "gzero", cond }, { k: "sympathy", f, per, red, min }, { k: "jchange"|"jclimb", n, word },
//  { k: "kirifuda", n, civs }, { k: "sback", f, cond }]
export function altAbilities(card) {
  if (!card || !card.e) return [];
  const raw = odNew(String(card.e).normalize("NFKC")).split("\n");
  const ja = raw.slice(0, Math.max(0, raw.findIndex((l) => l.trim() && !/[぀-ヿ一-鿿]/.test(l))) || raw.length);
  const lines = (ja.length ? ja : raw).map((l) => l.trim());
  const out = [];
  const add = (x) => !out.some((y) => y.k === x.k) && out.push(x);
  for (const l of lines) {
    let m;
    if ((m = l.match(/^自分のマナゾーンに([^。]+?)の各文明があれば、このクリーチャーを\[([^\]]*?)\((\d+)\)\]支払って(召喚|唱え)/))) add({ k: "condcost", civs: m[1].split(/、|または|・/).map((x) => x.trim()).filter(Boolean), n: +m[3], spell: m[4] === "唱え" });
    else if ((m = l.match(/^[＜<]?ムゲンクライム[＞>]?\s*(\d+)[^\[]*\[([^\]]*?)\((\d+)\)\]/))) add({ k: "mugen", n: +m[1], civs: m[2].split("/").map((x) => x.trim()), cost: +m[3] });
    else if ((m = l.match(/^[＜<]?フシギバース[＞>]?\s*\[([^\]]*?)\((\d+)\)\](?:.*?コストは\[[^\]]*?\((\d+)\)\]より(?:小さ|少な)くならない)?/))) add({ k: "fushigi", civs: m[1].split("/").map((x) => x.trim()), cost: +m[2], min: m[3] ? +m[3] : 1 });
    else if ((m = l.match(/^O・ドライブ[\s　\-−]*([^（(]+)/))) {
      const parts = m[1].split(/・|と/).map((x) => x.trim().match(/^(光|水|闇|火|自然)\s*[×x]\s*(\d+)/)).filter(Boolean).map((x) => ({ civ: x[1], n: +x[2] }));
      if (parts.length) add({ k: "od", parts });
    } else if ((m = l.match(/^マナ爆誕\s*(?:\[[^(\]]*\()?(\d+)/))) add({ k: "bakutan", cost: +m[1] });
    else if ((m = l.match(/^[＜<]?ギャラクシールド[＞>]?\s*\[([^\]]*?)\((\d+)\)\]/))) add({ k: "galaxy", civs: m[1].split("/").map((x) => x.trim()), cost: +m[2] });
    else if ((m = l.match(/^[＜<]?バズレンダ[＞>]?\s*\[([^\]]*?)\((\d+)\)\]/))) add({ k: "buzz", n: +m[2] });
    else if ((m = l.match(/^J・O・E\s*(\d+)/))) add({ k: "joe", n: +m[1] });
    else if ((m = l.match(/^B・A・D\s*(\d+)/))) add({ k: "bad", n: +m[1] });
    else if ((m = l.match(/^G・ゼロ\s*[:−―-]\s*(.*?)(?:、この(?:クリーチャー|呪文|カード)を.*)?$/))) add({ k: "gzero", cond: m[1] });
    else if ((m = l.match(/^(?:W・)?シンパシー\s*[:−：]\s*([^(（]*)(?:[(（](.*)[)）])?/))) {
      const d = m[2] || "";
      const pm = d.match(/(\d+)(?:体|枚)につき(\d+)少なく/);
      const mm = d.match(/コストは(\d+)(以下に|より少なく)/);
      add({ k: "sympathy", cond: m[1].trim(), f: parseCond(m[1].trim()), per: pm ? +pm[1] : 1, red: pm ? +pm[2] : 1, spec: countSpec(m[1].trim(), "me"), min: mm ? +mm[1] + (mm[2] === "以下に" ? 1 : 0) : 1 });
    } else if ((m = l.match(/^J(チェンジ|クライム)\s*(\d+)/))) {
      const w = (l.match(/コスト\d+以下の([^\d体]+?)\s*\d*体/) || [])[1] || "ジョーカーズ";
      add({ k: m[1] === "チェンジ" ? "jchange" : "jclimb", n: +m[2], word: w.replace(/・クリーチャー$/, "") });
    } else if ((m = l.match(/^<?キリフダッシュ>?\s*\[([^\]]*?)\((\d+)\)\]/))) add({ k: "kirifuda", n: +m[2], civs: m[1].split("/") });
    else if ((m = l.match(/^S・バック\s*[:−]\s*([^(]*)/))) add({ k: "sback", cond: m[1].trim(), f: parseCond(m[1].trim()) });
    // サバキZ：裁きの紋章が自分のシールドゾーンから手札に加えられた時、それを捨ててこのカードをコストを支払わずに使う（S・バックと同じ形）
    else if (/^サバキZ/.test(l) && !out.some((y) => y.k === "sback")) out.push({ k: "sback", sabaki: true, cond: "裁きの紋章", f: { ...parseCond("裁きの紋章"), loose: false } });
    // G・G・G・シビルカウントなど「〜なら、このクリーチャーをコストを支払わずに召喚してもよい」（攻撃時・ターンのはじめ/終わりなどの誘発は除く）
    else if (!/時、|ターンのはじめ|ターンの終わり|サバキ|チャンス/.test(l) && (m = l.match(/^(?:([^:−―、。]{1,16}?)\s*[:−―]\s*)?([^。]*?(?:なら|あれば|なければ))、この(クリーチャー|呪文|カード)をコストを支払わずに(?:召喚し|唱え|出し)てもよい/)))
      add({ k: "free", name: (m[1] || "").trim(), cond: m[2], spell: m[3] === "呪文", text: l });
  }
  for (const x of altA14(card, lines)) add(x); // 担当 a14：トリプル・天才・ゴージャス・シンパシー（src/fx/a14.js）
  return out;
}

// ---------- 代わりのコストで出す・唱える ----------
// 「自分のジョーカーズ・クリーチャーをコストの合計が7以上になるように好きな数手札に戻してもよい。そうしたら、このクリーチャーを出す」
// 「コストを支払うかわりに、自分の光のクリーチャーを4体タップして、この呪文を唱えてもよい」など
// [{ text, act: "hand"|"grave"|"tap"|"bottom"|"hyper", from: "battle"|"hand"|"grave"|"shield"|"mana", f, n, sum, any, tapped, untapped, other, when, zone, spell }]
const ALT_VERB = [
  [/^手札に戻/, "hand"],
  [/^破壊/, "grave"],
  [/^タップ/, "tap"],
  [/^捨て/, "grave", "hand"],
  [/^墓地に置/, "grave"],
  [/^山札の一番下に/, "bottom"],
  [/^(?:好きな順序で)?山札の下に/, "bottom"],
  [/^超次元ゾーンに置/, "hyper"],
];
function altCost(obj, mid, verb) {
  let o = obj.replace(/^、/, "").trim();
  const x = {};
  if (/^(?:その|そ)/.test(o) || !o) return null;
  o = o.replace(/^自分の、?/, "");
  if (/^他の/.test(o)) (x.other = true), (o = o.replace(/^他の/, ""));
  if (/^タップしている/.test(o)) (x.tapped = true), (o = o.replace(/^タップしている/, ""));
  if (/^アンタップしている/.test(o)) (x.untapped = true), (o = o.replace(/^アンタップしている/, ""));
  o = o.replace(/^自分の/, "");
  const v = ALT_VERB.find(([re]) => re.test(verb));
  if (!v) return null;
  x.act = v[1];
  x.from = v[2] || "battle";
  const all = o + mid;
  if (/手札から/.test(all)) x.from = "hand";
  else if (/墓地から/.test(all)) x.from = "grave";
  else if (/マナゾーンから|マナゾーンの/.test(all)) x.from = "mana";
  if (/^シールド/.test(o)) (x.from = "shield"), (o = "");
  if (/^手札$/.test(o)) (x.from = "hand"), (o = "カード");
  if (/ゾーンの/.test(o)) return null;
  if (x.act === "tap") x.untapped = true;
  const s = mid.match(/コストの合計が(\d+)以上/);
  if (s) x.sum = +s[1];
  const n = mid.match(/(\d+)(?:体|枚|つ)/);
  if (n) x.n = +n[1];
  // 「バトルゾーンと墓地から2つずつ」（卍夜の降凰祭。担当 a 12回目）：from2・n2 にもう1つのゾーン
  const two = mid.match(/バトルゾーンと墓地から(\d+)つずつ/);
  if (two) Object.assign(x, { from: "battle", n: +two[1], from2: "grave", n2: +two[1] });
  if (!x.sum && !x.n) x.n = 1;
  x.f = o && o !== "カード" ? parseFilter(o) : {};
  x.what = o || "シールド";
  return x;
}
export function altCosts(card) {
  if (!card) return [];
  const out = [];
  const faces = [card, ...(card.b || [])];
  faces.forEach((face, fi) => {
    if (!face.e) return;
    const spell = /呪文/.test(face.t || "");
    for (const l0 of cleanText(face.e).split("\n")) {
      const l = l0.trim();
      let m = l.match(/(?:^|、)([^、]*?)を([^。を]*?)(手札に戻して|破壊して|タップして|捨てて|墓地に置いて|山札の一番下に(?:好きな順序で)?置いて)もよい。そうしたら、この(?:クリーチャー|カード)を([^。]*?)(?:出す|召喚する)/);
      if (m && !/アンタップする/.test(l)) {
        const x = altCost(m[1], m[2], m[3]);
        if (x) {
          const pre = l.slice(0, l.indexOf(m[0]));
          const zm = l.match(/この(?:クリーチャー|カード)が自分の(手札|墓地)にあ/);
          x.zone = zm ? (zm[1] === "墓地" ? "grave" : "hand") : /墓地から/.test(m[4]) ? "grave" : "hand";
          x.when = (pre.match(/^([^、]*?(?:に|時|とき))、/) || [])[1] || "";
          x.spell = false;
          x.text = l;
          x.face = fi;
          out.push(x);
        }
        continue;
      }
      // 「コストを支払う代わりに、呪文を6枚、自分の墓地から好きな順序で山札の下に置いて、このクリーチャーを召喚してもよい」（邪楽 センリツ＝チューネ）
      m = l.replace(/^コストを支払う代わりに/, "コストを支払うかわりに").match(/コストを支払うかわりに、([^。]*?)を([^。]*?)(タップして|捨て|破壊して|手札に戻して|墓地に置いて|超次元ゾーンに置いて|好きな順序で山札の下に置いて)、?この(呪文|クリーチャー|カード)を(?:唱え|召喚し|出し)てもよい/);
      if (m) {
        const x = altCost(m[1].replace(/^自分の手札から/, ""), (/手札から/.test(m[1]) ? "手札から" : "") + m[2], m[3]);
        if (x) {
          x.zone = "hand";
          x.when = l.slice(0, Math.max(0, l.search(/コストを支払う(?:かわり|代わり)に/))).replace(/、$/, "");
          x.spell = m[4] === "呪文" || spell;
          x.text = l;
          x.face = fi;
          out.push(x);
        }
      }
    }
  });
  return out;
}

// ---------- コストの軽減 ----------
// 盤面のカードが与える軽減：[{ n, upTo, opt, f, kind: "creature"|"spell"|"any", once, cond, sasage, text }]
// 「各ターン、自分の光のクリーチャー1体目の召喚コストを1少なくしてもよい」「自分のドラゴンを召喚するコストを1少なくする」
// 「ササゲール2（ディスペクターを召喚する時、コストを2少なくしてもよい。そうしたら、このクリーチャーを破壊する）」
export function reducersOf(card) {
  if (!card || !card.e) return [];
  const out = [];
  const raw = String(card.e).normalize("NFKC");
  const sm = raw.match(/ササゲール\s*(\d+)/);
  if (sm) out.push({ n: +sm[1], opt: true, f: parseFilter("ディスペクター"), kind: "creature", sasage: true, text: `ササゲール${sm[1]}` });
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.trim();
    if (/^ササゲール/.test(l)) continue;
    // 「自分のアビス・クリーチャーを召喚する時、コストを2少なくしてもよい。そうしたら、このクリーチャーを破壊する」（インロー＝ゼッテルロー）
    // 「各ターンに1度、自分のクリーチャーを召喚する時、自分のシールドを1つ墓地に置いてもよい。そうしたら、そのクリーチャーの召喚コストを2少なくする」（邪具 ガンマ＝ガンマ）
    let q = l.match(/^(各ターンに1度、)?自分の(.+?)を召喚する時、コストを(\d+)少なくしてもよい。そうしたら、このクリーチャーを破壊する/);
    if (q) {
      out.push({ n: +q[3], opt: true, f: parseFilter(q[2]), what: q[2], kind: "creature", once: !!q[1], sasage: true, lbl: "（使うとこのクリーチャーを破壊）", text: l });
      continue;
    }
    q = l.match(/^(各ターンに1度、)?自分の(.+?)を召喚する時、自分のシールドを(\d+)つ墓地に置いてもよい。そうしたら、そのクリーチャーの召喚コストを(\d+)少なくする/);
    if (q) {
      out.push({ n: +q[4], opt: true, f: parseFilter(q[2]), what: q[2], kind: "creature", once: !!q[1], shCost: +q[3], text: l });
      continue;
    }
    // 「自分は呪文をコストを支払わずに唱えてもよい」（完全水中要塞 アカシック3）：コストを0にできる
    q = l.match(/^自分は、?(?:自分の)?([^。、]*?呪文)をコストを支払わずに唱えてもよい。?$/);
    if (q) {
      const w = q[1].replace(/^自分の/, "");
      out.push({ n: 999, free: true, floor: 0, opt: true, f: parseFilter(w === "呪文" ? "呪文" : w), what: w, kind: "spell", text: l });
      continue;
    }
    const m = l.match(/(?:^|、)(?:自分の)?([^。、]*?)(?:1体目|1枚目)?(?:を召喚する|の召喚|を唱える|を実行する|を使う)コストを(最大)?(\d+)少なく(してもよい|する)/);
    if (!m) continue;
    const pre = l.slice(0, l.indexOf(m[0]) + (m[0].startsWith("、") ? 1 : 0)).replace(/、$/, "");
    let t = m[1].replace(/^自分の/, "").trim();
    // 担当 jsabyss：「自分の墓地にあるクリーチャーの召喚コストを2少なくする」：墓地から使うカードだけ（zone: "grave"）
    const zm = t.match(/^(墓地|マナゾーン|シールドゾーン|手札)(?:にある|の|から)、?/); // 担当 zonepay：「手札から召喚する〜」も手札だけ
    const zone = zm ? { 墓地: "grave", マナゾーン: "mana", シールドゾーン: "shield", 手札: "hand" }[zm[1]] : "";
    if (zm) t = t.slice(zm[0].length).trim() || "カード";
    if (!t || /^(?:この|その|相手|次)/.test(t) || /相手/.test(t)) continue;
    if (pre && !/^(?:各ターン(?:に1度)?|.*(?:あれば|なら))$/.test(pre)) continue;
    const verb = (l.slice(l.indexOf(m[0])).match(/を召喚する|の召喚|を唱える|を実行する|を使う/) || [""])[0];
    out.push({
      n: +m[3],
      upTo: !!m[2],
      opt: m[4] === "してもよい",
      f: parseFilter(t),
      what: t,
      kind: /召喚/.test(verb) ? "creature" : /唱える/.test(verb) ? "spell" : "any",
      once: /各ターンに1度|1体目|1枚目/.test(l),
      cond: /あれば|なら$/.test(pre) ? pre : "",
      ...(zone ? { zone } : {}), // 担当 jsabyss
      text: l,
    });
  }
  return out;
}
// カード自身の軽減：[{ k: "act", act, from, f, n, per, red, any, untapped, text } | { k: "cond", red, opt, cond, text }]
export function selfReductions(card) {
  if (!card || !card.e) return [];
  const out = [];
  const raw = String(card.e).normalize("NFKC");
  if (/ハイパーエナジー/.test(raw)) out.push({ k: "act", act: "tap", from: "battle", f: { type: "クリーチャー" }, per: 1, red: 2, any: true, untapped: true, what: "コストが異なるクリーチャー", text: "ハイパーエナジー" });
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.trim();
    let m = l.match(/この(?:クリーチャー|呪文|D2フィールド|DNフィールド|カード)を(?:召喚|唱え|展開)する時、([^。]*?)を([^。を]*?)(手札に戻して|破壊して|タップして|捨てて|墓地に置いて|山札の一番下に(?:好きな順序で)?置いて)もよい。(?:そうしたら|こうして[^。]*?(?:(\d+)(?:体|枚|つ))?につき)、[^。]*?コストを(\d+)少なくする/);
    if (m) {
      const x = altCost(m[1].replace(/^自分の手札から/, ""), (/手札から/.test(m[1]) ? "手札から" : "") + m[2], m[3]);
      if (x) {
        const per = /につき/.test(m[0]);
        out.push({ k: "act", ...x, any: per, per: per ? +(m[4] || 1) : 0, red: +m[5], text: l });
      }
      continue;
    }
    // 「このクリーチャーの召喚コストを、このターン自分が引いたカード1枚につき1少なくする」（ティガウォック）
    m = l.match(/^この(?:クリーチャー|呪文)の(?:召喚)?コストを、?このターン(?:に)?自分が引いたカード1枚につき(\d+)少なくする/);
    if (m) {
      const mn = l.match(/コストは(\d+)以下にはならない/);
      out.push({ k: "drawT", red: +m[1], min: mn ? +mn[1] + 1 : 1, text: l });
      continue;
    }
    // 「自分の墓地にあるクリーチャー1体につき、このクリーチャーの召喚コストを1少なくする。ただし、コストは2以下にはならない」など：数を数えて下げる（count）
    m = l.match(/^(.+?)(\d+)(体|枚|つ)につき、?この(?:クリーチャー|呪文)(?:の召喚|を召喚する|を唱える|の)?コスト(?:を|は)、?(?:最大)?(\d+)少なく(する|なる|してもよい)/) || l.match(/^この(?:クリーチャー|呪文)(?:の召喚|を召喚する|を唱える|の)?コスト(?:を|は)、?(.+?)(\d+)(体|枚|つ)につき、?(?:最大)?(\d+)少なく(する|なる|してもよい)/);
    if (m && !/^この(?:クリーチャー|呪文)を(?:召喚|唱え)る時/.test(l)) {
      // 持ち主が書かれていない「クリーチャー1体につき」は、両方のバトルゾーンを数える
      const sp = countSpec(m[1].replace(/、$/, ""), "both");
      const mn = l.match(/コスト(?:は)?(\d+)(以下に(?:は)?ならない|より少なくならない)/);
      if (sp) out.push({ k: "count", spec: sp, what: m[1].replace(/、$/, ""), per: +m[2], unit: m[3], red: +m[4], opt: m[5] === "してもよい", min: mn ? +mn[1] + (/以下/.test(mn[2]) ? 1 : 0) : 1, text: l });
      continue;
    }
    if (/につき/.test(l)) continue;
    m = l.match(/^([^。]*?(?:あれば|なら|するなら))、この(?:クリーチャー|呪文|カード)(?:の召喚|を召喚する|を唱える|の)?コストを(\d+)少なく(してもよい|する)/);
    if (m) out.push({ k: "cond", red: +m[2], opt: m[3] === "してもよい", cond: m[1], text: l });
  }
  out.push(...selfCostS3(card).filter((r) => r.k === "cond")); // 担当 s3：「〜なければ、召喚コストをN少なくする」「〜あれば、召喚コストはN少なくなる」
  return out;
}

// クリーチャーの「出た時」の能力（1つずつ）：[{ text, steps }]
export function cipAbilities(card) {
  if (!card) return [];
  const face = [card, ...(card.b || [])].find((f) => f.e && !/呪文/.test(f.t || "")) || card;
  return face.e ? parseFace(face.e, "creature").abil : [];
}
// 「ジョーカーズを自分の手札から捨てた時、その『このクリーチャーが出た時』で始まる能力を1つ使ってもよい」（ジョット・ガン・ジョラゴン）
export function discardBorrow(card) {
  if (!card || !card.e) return null;
  for (const l of cleanText(card.e).split("\n")) {
    const m = l.trim().match(/(?:^|:)\s*([^:、。]*?)を自分の手札から捨てた時、[^。]*?出た時」で始まる能力を1つ使/);
    if (m) return { f: parseFilter(m[1]), cond: m[1] };
  }
  return null;
}

// 「自分のターン中、タマシードを1つ、自分のマナゾーンから実行してもよい。そうしたら、自分の山札の上から1枚をタップしてマナゾーンに置いてもよい」（創世竜 Drache der'Zen）
// → [{ f, what, text, steps }]
export function manaUseBonus(card) {
  if (!card) return [];
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f.e) continue;
    for (const l of cleanText(f.e).split("\n")) {
      const m = l.trim().match(/^(?:自分のターン中、)?(.*?)を(?:1つ|1枚|1体)、自分のマナゾーンから(?:実行|使|唱|召喚)(?:して|する)(?:も)?よい。そうしたら、(.*)$/);
      if (!m) continue;
      const steps = parseBody(m[2]);
      if (steps.length) out.push({ f: parseFilter(m[1]), what: m[1], text: m[2], steps });
    }
  }
  return out;
}

// 「このクリーチャーはタップして出る」「…タップして出て、自分のターンのはじめにアンタップしない」
export function entersTapped(card) {
  if (!card) return false;
  return [card, ...(card.b || [])].some((f) => cleanText(f.e || "").split("\n").some((l) => /^(?:■|●)?\s*このクリーチャーは、?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?(?:出(?:る|て)|置かれ)/.test(l.trim())));
}
// 「相手のクリーチャーはタップして出る」（永遠のリュウセイ・カイザーなど）→ [{ k: 条件の種類, n }]（自分の場のこのカードが、相手の出すクリーチャーに効く）
// k: "" いつも / "manacost" 自分のマナの枚数よりコストが小さい / "civil" 自分の cv 文明のクリーチャー・タマシードが n 以上 / "untap" このクリーチャーがアンタップなら / "tap" タップなら / "under" 下にn枚以上 / "lowp" このクリーチャーよりパワーが小さい / "evosa" 進化かSA・マッハファイター / "first" 各ターンはじめて / "oni" シールド合計n以下
export function oppTapIn(card) {
  if (!card) return [];
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    for (const l0 of cleanText(f.e || "").split("\n")) {
      const l = l0.replace(/\s+/g, "");
      // 担当 s2：「相手のカードはマナゾーンとバトルゾーンにタップして置かれる」「相手のクリーチャーは、タップしてバトルゾーンに置かれる」・水晶武装（自分のマナの裏向きのカードの数）
      const s2t = oppTapInS2(l);
      if (s2t) {
        out.push(s2t);
        continue;
      }
      if (!/相手の[^。]*クリーチャーは、?(?:すべて)?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?出る/.test(l) && !/相手のクリーチャーが出る時、そのクリーチャーはタップして出る/.test(l)) continue;
      let m;
      if (/^(?:■|●)?相手のクリーチャーは、?タップして(?:バトルゾーンに)?出る。?$/.test(l)) out.push({ k: "" });
      else if (/^(?:■|●)?このクリーチャーがアンタップしていれば、相手のクリーチャーはタップして/.test(l)) out.push({ k: "untap" });
      else if (/^(?:■|●)?このクリーチャーがタップしていれば、相手のクリーチャーはタップして/.test(l)) out.push({ k: "tap" });
      else if ((m = l.match(/^(?:■|●)?このクリーチャーの下に(\d+)枚以上カードがあれば、相手のクリーチャーはタップして/))) out.push({ k: "under", n: +m[1] });
      else if (/^(?:■|●)?このクリーチャーよりパワーが小さい相手のクリーチャーはタップして出る/.test(l)) out.push({ k: "lowp" });
      else if (/^(?:■|●)?相手の進化クリーチャーと、「スピードアタッカー」または「マッハファイター」を持つ相手のクリーチャーは、タップして出る/.test(l)) out.push({ k: "evosa" });
      else if (/各ターン、はじめて(?:出る相手のクリーチャーは|相手のクリーチャーが出る時、そのクリーチャーは)、?タップして出る/.test(l)) out.push({ k: "first" });
      else if (/^(?:■|●)?自分のマナゾーンにあるカードの枚数よりコストが小さい相手のクリーチャーは、?タップして出る/.test(l)) out.push({ k: "manacost" });
      else if (/これがNEO進化クリーチャーなら、[^。]*相手のクリーチャーはタップして/.test(l)) out.push({ k: "under", n: 1 });
      else if ((m = l.match(/シビルカウント(\d+)[：:]自分の闇の、クリーチャーまたはタマシードが合計\d+つ以上あれば、相手のクリーチャーはタップして/))) out.push({ k: "civil", n: +m[1], cv: "闇" });
      else if ((m = l.match(/[＜<]鬼タイム[＞>]自分と相手のシールドの数が合計(\d+)つ以下なら、相手のクリーチャーはタップして/))) out.push({ k: "oni", n: +m[1] });
    }
  }
  return out;
}
// 担当 常在2：条件つきの「（条件）、（自分のターンのはじめに）このクリーチャーはアンタップしない」→ 条件の文（なければ null）。条件は SoloPlay で s7CondAll を使って見る
export function noStartUntapCond(card) {
  if (!card) return null;
  for (const f of [card, ...(card.b || [])])
    for (const l of cleanText(f.e || "").split("\n")) {
      const m = l.replace(/\s+/g, "").replace(/^(?:■|●)/, "").match(/^([^、。「」]{2,40}?(?:なら|なければ|あれば|れば))、(?:自分のターンのはじめに、?)?このクリーチャーは、?(?:自分のターンのはじめに)?アンタップ(?:しない|されない)。?$/); // 担当 常在2：「アンタップされない」（ジュランデス：ターンのはじめのアンタップで見る）
      if (m) return m[1];
    }
  return null;
}
export function noStartUntap(card) {
  if (!card) return false;
  // 担当 s2：「このクリーチャーは、自分のターンのはじめにアンタップしない」「自分のターン開始時に、このクリーチャーはアンタップしない」「このクリーチャーはアンタップしない」（行の頭から。条件つきは除く）
  if ([card, ...(card.b || [])].some((f) => cleanText(f.e || "").split("\n").some((l) => /^(?:■|●)?(?:このクリーチャーは、?(?:バトルゾーンに)?タップして(?:バトルゾーンに)?置かれ、自分のターンのはじめにアンタップしない|このクリーチャーは、?(?:自分のターンのはじめに)?アンタップ(?:しない|されない)|自分のターン(?:開始時|のはじめ)に、?このクリーチャーはアンタップしない)。?$/.test(l.replace(/\s+/g, ""))))) return true;
  return [card, ...(card.b || [])].some((f) => /このクリーチャーは、?(?:バトルゾーンに)?タップして出て、自分のターンのはじめにアンタップしない/.test(cleanText(f.e || "").replace(/\s+/g, "")));
}

// シンカパワー：「このクリーチャー（タマシード）が進化する時、〜」→ [{ text, steps }]（進化したクリーチャーを src にして処理する）
export function evoPowers(card) {
  if (!card) return [];
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f.e) continue;
    for (const l of cleanText(f.e).split("\n")) {
      const m = l.trim().match(/^シンカパワー\s*[:：]\s*この(?:クリーチャー|タマシード)が進化(?:元になる)?する時、(.*)$/) || l.trim().match(/^このクリーチャーが、(?:進化して出た時、または)?進化元になる時、(.*)$/);
      if (!m) continue;
      const text = m[1].replace(/この進化したクリーチャー/g, "このクリーチャー").replace(/進化した後、/g, "").replace(/進化の後、/g, "");
      out.push({ text, steps: parseBody(text) });
    }
  }
  return modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
}

// KZ能力：「KZ−相手のクリーチャーを1体破壊する」→ { text, steps }
export function kzOf(card) {
  if (!card || !card.e) return null;
  for (const l of cleanText(card.e).split("\n")) {
    const m = l.trim().match(/^KZ\s*[−\-ー:―]\s*(.*)$/);
    if (m) return { text: m[1], steps: parseBody(m[1]) };
  }
  return null;
}

// 「自分のターンのはじめに、このクリーチャーが自分の墓地にあれば」など、誘発する置き場所（なければバトルゾーン）
export function trigZone(card, kind) {
  const r = card && card.e ? parseFace(card.e, kind) : null;
  if (!r || !r.steps.length) return null;
  if (card && /G城/.test(card.t || "")) return "shield"; // G城は表向きのシールドで「ターンのはじめ」「ターンの終わり」などに働く
  if (kind === "oppatk" && (/呪文/.test((card && card.t) || "") || /自分の手札から出す/.test(card.e || ""))) return "hand"; // 手札から使うもの
  const m = r.text.match(/^この(?:クリーチャー|カード|呪文)が(?:表向きで)?自分の(墓地|マナゾーン|超次元ゾーン|手札|シールドゾーン)にあ/);
  return m ? { 墓地: "grave", マナゾーン: "mana", 超次元ゾーン: "hyper", 手札: "hand", シールドゾーン: "shield" }[m[1]] : "battle";
}

// 進化の仕方：{ name, from: "battle"|"mana"|"grave"|"hand"|"shield", opt（NEO：重ねなくてもよい）, n（重ねる数）, many（1体以上いくつでも）, cond, alts:[フィルタ] }
// S-MAX進化など進化元がいらないもの、山札・超GRから重ねるものは null（手で処理）
export function evoInfo(card) {
  return evoFix(evoInfo0(card), card, evoAlts); // 担当 evozone：条件の頭の「墓地にある」を外す・「3体まで」（src/fx/evozone.js）
}
function evoInfo0(card) {
  if (!card) return null;
  { const y = sNeoEvo(card, evoAlts); if (y) return y; } // 担当 evozone：S-NEO進化（墓地）＝バトルゾーンまたは墓地から（公式Q&A 47944）
  const t = card.t || "";
  const lines = card.e ? cleanText(card.e).split("\n").map((l) => l.trim()) : [];
  // 禁断スター進化：進化元なしで出し、出た時に山札から下に置く（進化元を選ばない。離れる時はスター進化と同じ）
  if (lines.some((l) => /^禁断スター進化\s*[:：]/.test(l))) return null;
  { const y = evoA14(card); if (y) return y; } // 担当 a14：墓地呪文進化・超無限〜進化・シールド進化など（src/fx/a14.js）
  for (const l of lines) {
    const m = l.match(/^((?:G-)?[^:−\-()、。]{0,14}?進化[^:−\-()、。]{0,6}?)\s*[:−\-]\s*(.*)$/);
    if (!m) continue;
    const name = m[1];
    if (/S-MAX|オレ|っぽい|デッキ|GR|呪文/.test(name)) return null;
    const body = m[2];
    const from = /^マナ/.test(name) ? "mana" : /^墓地/.test(name) ? "grave" : /^手札/.test(name) ? "hand" : /^シールド/.test(name) ? "shield" : "battle";
    const nm = body.match(/(\d+)(?:体|枚)/);
    const many = /超無限/.test(name) || /以上/.test(body);
    const n = nm ? +nm[1] : /GV/.test(name) ? 3 : /V/.test(name) ? 2 : 1;
    let cond = from === "battle" ? body.replace(/^自分の/, "").replace(/(?:のいずれか)?\s*(?:\d+)(?:体|枚).*$|を重ねた上.*$|の上に置.*$/, "") : body.replace(/^(?:自分の)?/, "").replace(/を\d+(?:体|枚).*$/, "").replace(/\d+(?:体|枚).*$/, "");
    cond = cond.replace(/^コストの合計が\d+以上になるように、/, "").replace(/^(?:自分の)?(?:手札|墓地|マナゾーン|シールドゾーン)の/, "").replace(/、?自分の$/, "").trim();
    return { name, from, opt: /NEO/.test(name), n, many, cond, alts: evoAlts(cond) };
  }
  if (/進化/.test(t) && !/S-MAX/.test(t)) return { name: "進化", from: "battle", opt: false, n: 1, many: false, cond: "", alts: [] };
  if (/NEO/.test(t)) return { name: "NEO進化", from: "battle", opt: true, n: 1, many: false, cond: "", alts: [] };
  return null;
}
// 「光、火、または自然のクリーチャー」→ 光のクリーチャー／火のクリーチャー／自然のクリーチャー
function evoAlts(cond) {
  if (!cond || /^(?:自分の)?クリーチャー$/.test(cond)) return [];
  const parts = cond.split(/、または|または|、|もしくは/).map((x) => x.trim()).filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const lm = last.match(/^(光|水|闇|火|自然)(の.*)$/);
  return parts.map((p) => {
    const q = lm && /^(光|水|闇|火|自然)$/.test(p) ? p + lm[2] : p;
    return parseFilter(q.replace(/^自分の/, ""));
  });
}
export function evoMatch(info, c) {
  if (!info || !info.alts.length) return true;
  // シンカライズのタマシードは、クリーチャーとして扱う
  const cc = c && !/クリーチャー/.test(c.t || "") && [c, ...(c.b || [])].some((f) => (f.a || []).includes("シンカライズ") || /シンカライズ/.test(f.e || "")) ? { ...c, t: "クリーチャー" } : c;
  const anyS1 = evoAnyS1(cc); // 担当 s1：「このクリーチャーの上に、どの種族の進化クリーチャーを置いてもよい」（src/fx/s1.js）
  return info.alts.some((f) => f.loose || matchFilter(f, cc) || (!!anyS1 && matchFilter(evoRelaxS1(f, anyS1), cc)));
}

// 「自分の他のジョーカーズが離れた時、それの出た時にトリガーする能力を1つ使ってもよい」（富士山ッピング）
// 裁きの紋章など：「この呪文を自分の手札から唱えた後、墓地に置くかわりに自分のシールド1つの上に表向きにして置く」
export function shieldTopSpell(card) {
  if (!card) return false;
  const t = [card, ...(card.b || [])].map((f) => cleanText(f.e || "")).join("\n").replace(/\s+/g, "");
  return /この呪文を自分の手札から唱えた後、(?:墓地に置くかわりに、?|墓地のかわりに、?)?(?:表向きのまま、?)?(?:自分の)?シールド(?:いずれか)?1つの上に、?(?:表向きにして|表向きのまま)?置/.test(t);
}

// 「自分の他のクリーチャーが破壊された時、カードを1枚引く」など、他のクリーチャー（や自身）がバトルゾーンを離れた時に誘発する能力
// → [{ once（各ターンに1度）, self（このクリーチャーも含む）, other（他のだけ）, f, what, destroy（破壊された時だけ）, borrow（出た時の能力を使う）, text, steps }]
export function leaveWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    const dm = l.match(/^(?:他のクリーチャーが)離れた時(?:または自分のターンのはじめに)?、(.*)$/);
    if (dm) {
      const steps = parseBody(dm[1]);
      if (steps.length) out.push({ once: false, self: false, other: true, any: true, f: {}, what: "クリーチャー", destroy: false, borrow: false, text: dm[1], steps });
      continue;
    }
    const m = l.match(/^(?:[^:：、。（]{1,16}[:：]\s*)?(各ターンに1度、)?(このクリーチャーまたは)?自分の(他の)?([^、。]*?)が(?:バトルゾーンを)?(離れた|破壊された)時、(.*)$/);
    if (!m) continue;
    const [, once, self, other, what, ev, body] = m;
    if (/相手|シールド|墓地|マナ|エレメント|カード$/.test(what)) continue;
    const borrow = BORROW.test(body);
    const steps = borrow ? [] : parseBody(body);
    if (!borrow && !steps.length) continue;
    // 「それより（そのクリーチャーより）コストが小さい〜」：離れた（破壊された）そのカードのコストと比べる（ltThat：実行時に that と比べる）
    steps.forEach((y) => {
      const lm = y.k === "pick" && typeof y.cond === "string" && y.cond.match(/^(?:それ|そのクリーチャー|そのカード)よりコストが小さい(.+)$/);
      if (lm) y.f = { ...parseFilter(lm[1]), ltThat: true };
    });
    out.push({ once: !!once, self: !!self, other: !!(other || self), f: parseFilter(what), what, destroy: ev === "破壊された", borrow, text: body, steps });
  }
  return modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
}

// 「自分のタマシードが出た時、それを自分のNEOクリーチャーまたは進化クリーチャー1体の下に置いてもよい」など、
// 他のカードがバトルゾーンに出た時に、下に置く能力（創世竜 Drache der'Zen など）
// → [{ f, what, other, text, steps }]
// 「このカードを自分の手札からマナゾーンに置いた時、（手札の〜を見せてもよい。そうしたら、）このカードをアンタップする」
// → { hand: 手札から置いた時だけか, text, steps } または null
export function selfManaTrig(card) {
  if (!card) return null;
  for (const f of [card, ...(card.b || [])]) {
    if (!f || !f.e) continue;
    for (const l0 of cleanText(f.e).split("\n")) {
      const m = l0.trim().match(/^このカードを(?:自分の)?(手札から)?マナゾーンに置いた時、(.+)$/);
      if (!m) continue;
      const steps = parseBody(m[2]).map((y) => (y.k === "tapself" ? { ...y, card: true } : y));
      if (steps.length) return { hand: !!m[1], text: m[2], untap: /アンタップする。?$/.test(m[2]), steps };
    }
  }
  return null;
}

// 「（ツインパクトカードなど）を自分のマナゾーンに置いた時、〜」（コンダマ、大地 コンダマ-2）→ [{ f, what, text, steps, that }]
// that: 「そのカードをアンタップする」＝置いたカードをアンタップ
export function manaWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    const m = l.match(/^(?!この)([^、。]{1,40}?)を(?:自分の)?マナゾーンに置いた時、(.+)$/);
    if (!m) continue;
    // コンダマ（ツインパクト→マナを1枚アンタップ）・「手札から置いた時、そのカードをアンタップ」は SoloPlay の eCheck が自動で処理する
    if (/^ツインパクトカード$/.test(m[1]) && /アンタップする。?$/.test(m[2])) continue;
    if (/^カード$/.test(m[1]) || /相手|枚目|ターン|[:：]/.test(m[1])) continue;
    const what = m[1].replace(/^自分の/, "");
    const words = what.split(/または/).map((w) => w.replace(/・?カード$/, "").trim()).filter(Boolean);
    const fs = words.map((w) => (w === "多色" ? { multi: true } : w === "ツインパクト" ? { word: w } : parseFilter(w)));
    if (/^そのカードをアンタップする。?$/.test(m[2])) {
      out.push({ what, fs, text: m[2], that: "untap", steps: [] });
      continue;
    }
    const steps = parseBody(m[2]);
    if (steps.length) out.push({ what, fs, text: m[2], steps });
  }
  return out;
}

export function enterWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    // 「自分の（他の）〜が出た時」のほか、「このクリーチャーまたは自分の〜が出た時」「各ターン、はじめて自分の〜が出た時」
    // 「他のクリーチャーが出た時」（自分の、と書いていない）、「自分の〜が召喚によって出た時」も
    const m = l.match(/^(?:[^:：、。（]{1,16}[:：]\s*)?(自分のターン中(?:、|に、?))?(各ターンに[1一]度、|各ターン、?(?:はじめて|初めて)|各ターンはじめて|(?:はじめて|初めて))?(この(?:クリーチャー|タマシード)、?(?:または|か)、?)?(?:バトルゾーンに)?(名前に《[^》]+》とある)?(自分の、?)?(他の、?)?([^、。]*?)が(?:バトルゾーンに)?(召喚によって)?(?:バトルゾーンに)?出た時(?:または(?:[^、。]*?)時)?、(.*)$/);
    if (!m) continue;
    const [, myTurn, once, self, nameC, mine, other, what0, sum, body] = m;
    const jw = jagaistWhat((nameC || "") + what0); // 担当 jagaist：「自分の山札からクリーチャーが出た時」
    const what = jw.what;
    // 「自分の」「他の」「このクリーチャーまたは」がなくても、「クリーチャーが出た時」「進化クリーチャーが出た時」などは誘発する（相手のものは見えないので自分のものだけ）
    // 「自分のターン中にドラゴンが出た時」（爆熱天守 バトライ閣の龍解）も、自分のものとして読む
    if (!self && !mine && !other && !myTurn && !/クリーチャー$|タマシード$/.test(what)) continue;
    if (/相手|シールド|墓地|マナ|エレメント|カード$|この|その|それ|体目|「[^」]*」によって|以外/.test(what)) continue;
    // 「それがそのターンに出た最初の〜でなければ、」：このターンに出た〜が2体以上か（SoloPlay がこのターンに出たカードを数える）
    const fm = body.match(/^それがそのターンに出た最初の([^、。]+?)でなければ、(.+)$/);
    if (fm) {
      const g = ++gid;
      const rest = parseBody(fm[2]);
      if (rest.length) out.push({ once: !!once, other: !!other && !self, self: !!self, sum: !!sum, myTurn: !!myTurn, f: parseFilter(what.replace(/^、/, "")), what, text: body, steps: [{ k: "if", c: { entT: fm[1], min: 2 }, text: `このターンに出た${fm[1]}が2体目以降なら`, g }, ...rest.map((x) => ({ ...x, ig: g }))] });
      continue;
    }
    const steps = parseBody(body);
    if (!steps.length) continue;
    out.push({ once: !!once, other: !!other && !self, self: !!self, sum: !!sum, myTurn: !!myTurn, f: parseFilter(what.replace(/^、/, "")), what, text: body, steps, ...(jw.fromDeck ? { fromDeck: true } : {}) });
  }
  return modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
}

// 「自分の（〜）がアンタップした時、〜」（闘将銀河城 ハートバーンの龍解など）→ [{ f, what, text, steps }]
export function untapWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim().replace(/^(?:龍解|覚醒)\s*[:：—―−\-]\s*/, "");
    const m = l.match(/^自分の、?([^、。]{1,30}?)がアンタップした時、(.+)$/);
    if (!m || /相手|この|その|それ|マナ|カード/.test(m[1])) continue;
    const steps = parseBody(m[2]);
    if (steps.length) out.push({ f: parseFilter(m[1]), what: m[1], text: m[2], steps });
  }
  return out;
}

// 「各ターン、はじめて自分の、〜をタップした時、それをアンタップする」（至高の魂 アビスベル＝ジャシン帝・龍王武陣）→ [{ f, what, per: "src" }]
// 「バトルゾーンにある自分の〜が、各ターンはじめてタップした時、アンタップする」（コバルト・ウルフェリオン）→ [{ f, what, per: "each" }]
// per "src"：この能力ごとに各ターン1回。"each"：タップしたクリーチャーごとに各ターン1回（SoloPlay の tapUntapCheck が状態の変化から見る）
export function tapUntapWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    let m = l.match(/^各ターン、(?:はじめて|初めて|最初に)自分の、?([^、。]{1,40}?)(?:を|が)タップ(?:し|され)た時、(?:それを|そのクリーチャーを)?アンタップする。?$/);
    if (m && !/相手|この|その|それ|マナ/.test(m[1])) {
      out.push({ f: parseFilter(m[1]), what: m[1], per: "src" });
      continue;
    }
    m = l.match(/^(?:バトルゾーンにある)?自分の、?([^。]{1,40}?)が、?各ターン、?(?:はじめて|初めて|最初に)タップ(?:し|され)た時、(?:それを|そのクリーチャーを)?アンタップする。?$/);
    if (m && !/相手|この|その|それ|マナ/.test(m[1])) out.push({ f: parseFilter(m[1]), what: m[1], per: "each" });
  }
  return out;
}

// 「カードが自分のシールドゾーンに置かれた時、〜」（世界のY チャクラ・デル・フィン）→ [{ text, steps }]
// 「自分の（〜）クリーチャーが攻撃する時、」（バトルゾーンのカードや表向きのG城が持つ）：[{ text, once, first, other, f, steps }]
// steps の atk: true は「そのクリーチャー」＝攻撃しているクリーチャーへの効果（SoloPlay が src を攻撃クリーチャーにする）
export function allyAtkWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    // 龍解：ラベルを外す（「龍解：自分のクリーチャーが攻撃する時、それがそのターン2度目の〜による攻撃なら、〜裏返す」）
    const l = atkLineA2(l0.replace(/^\s*[■●]\s*/, "").trim().replace(/^龍解\s*[:：—―−\-]\s*/, ""));
    // 「自分の火の、ドラゴンまたはヒューマノイドが攻撃する時」（爆熱天守 バトライ閣）のように「クリーチャー」と書いていないものも（種族で読む）
    let m = l.match(/^(各ターン、)?(はじめて)?自分の、?(他の)?([^、。]{0,40}?)クリーチャーが攻撃する時、(.*)$/);
    let noCr = false;
    if (!m) {
      m = l.match(/^(各ターン、)?(はじめて)?自分の(他の)?([^。]{0,30}?(?:ドラゴン|ヒューマノイド|ビースト|ナイト|サムライ|ハンター|エイリアン|アビス|ジョーカーズ|[ァ-ヴー]{3,}))が攻撃する時、(.*)$/);
      if (!m || /相手|シールド|墓地|マナ|エレメント|カード|この|その|それ|クリーチャー/.test(m[4])) continue;
      noCr = true;
    }
    let body = m[5];
    let first = false;
    body = body.replace(/^それがそのターンはじめての攻撃であれば、/, () => ((first = true), ""));
    // 「それがそのターンN度目の〜による攻撃なら、」「それがそのターン最初の〜による攻撃でなければ、」（その攻撃の後、は攻撃する時に処理する：仮）
    let nth = null;
    body = body.replace(/^それがそのターン(?:(\d+)度目|(最初))の([^、。]*?)による攻撃(なら|でなければ)、(?:その攻撃の後、)?/, (m0, n, first1, w2, how) => ((nth = { w: w2.replace(/^自分の/, ""), n: first1 ? 2 : +n, ge: !!first1 }), ""));
    const w = m[4].replace(/の$/, "");
    let f = w ? parseFilter(noCr ? w : w + "クリーチャー") : {};
    const cond = w ? (noCr ? w : w + "クリーチャー") : "";
    const steps = [];
    // 攻撃しているクリーチャーへの文（そのクリーチャー・それは・それを）以外は、続けて読む（「それが〜なら出す。それ以外なら〜」がつながるように）
    let buf = "";
    const flush = () => {
      if (buf) {
        const all = parseBody(buf);
        // まとめて読むと内部の印（【…】）が残るものは、前のように1文ずつ読む
        steps.push(...(/【/.test(JSON.stringify(all)) ? buf.split(/(?<=。)/).filter(Boolean).flatMap((x) => parseBody(x)) : all));
      }
      buf = "";
    };
    for (const sen of body.split(/(?<=。)/).map((x) => x.trim()).filter(Boolean)) {
      if (/そのクリーチャー|^それ(?:は|を)/.test(sen) && !/このクリーチャー/.test(sen)) {
        flush();
        const st = parseBody(sen.replace(/そのクリーチャー/g, "このクリーチャー").replace(/^それ(は|を)/, "このクリーチャー$1"));
        steps.push(...st.map((x) => ({ ...x, atk: true })));
      } else buf += sen;
    }
    flush();
    if (nth && steps.length) {
      const g = ++gid;
      steps.splice(0, steps.length, { k: "if", c: { atkNth: nth.w, n: nth.n, ge: nth.ge }, text: `このターン${nth.n}度目${nth.ge ? "以降" : ""}の${nth.w}による攻撃なら`, g }, ...steps.map((x) => ({ ...x, ig: g })));
    }
    if (steps.length) out.push({ text: l, once: !!(m[1] || m[2]), first, other: !!m[3], f, cond, steps });
  }
  return modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
}
export function shieldWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  const ls = cleanText(card.e).split("\n");
  for (let li = 0; li < ls.length; li++) {
    const l = ls[li].replace(/^\s*[■●]\s*/, "").trim();
    // 「表向きで置かれた時」（パルフェ・ルピア・邪眼鎧悪ロマノフⅣ世）は up。手札から出すもの（パルフェ・ルピア）は hand
    const m0 = l.match(/^(?:カードが自分のシールドゾーンに|自分のシールドゾーンにカードが)(表向きで)?置かれた時、(.*)$/);
    if (!m0) continue;
    const m = [m0[0], m0[2]];
    const up = !!m0[1];
    const hand = /このクリーチャーを自分の手札から(?:バトルゾーンに)?出/.test(m0[2]);
    // 続く「▶」の行は「次の中から選ぶ」の選択肢
    const opts = [];
    for (let j = li + 1; j < ls.length && /^\s*[▶►]/.test(ls[j]); j++) opts.push(ls[j].replace(/^\s*[▶►]\s*/, "").trim());
    const sents = m[1].split(/(?<=。)/).map((x) => x.trim()).filter(Boolean);
    let steps;
    const mi = sents.findIndex((x) => /次の(?:うち|中から)[^。]*?選/.test(x));
    if (opts.length && mi >= 0) {
      const head = sents[mi].replace(/、?(?:その後、)?(?:そうしたら、)?次の(?:うち|中から)[^。]*?選[^。]*。?$/, "");
      const mm = sents[mi].match(/(\d+|ひと|ふた)(?:つ|回)/);
      steps = [...parseBody([...sents.slice(0, mi), head ? head.replace(/し$/, "する") + "。" : ""].join("")), { k: "modes", n: mm ? (/^\d+$/.test(mm[1]) ? +mm[1] : mm[1] === "ふた" ? 2 : 1) : 1, rep: /回/.test(sents[mi]), text: sents.slice(mi).join(""), options: opts.map((o) => ({ text: o, steps: parseBody(o) })) }];
    } else steps = parseBody(m[1]);
    if (steps.length) out.push({ text: m[1], steps, up, hand });
  }
  return modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
}

// スペース・チャージ：自分のマナゾーンにカードが置かれた時、その文明に合うSC能力を使ってもよい
// [{ civ: "光"|…|"多色"|"", text, steps }]（civ が空なら、どの文明のカードでも使える）
export function scAbilities(card) {
  if (!card || !card.e) return [];
  const lines = cleanText(card.e).split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim()).filter(Boolean);
  const hi = lines.findIndex((l) => /^スペース・チャージ/.test(l));
  if (hi < 0) return [];
  const head = lines[hi].match(/^スペース・チャージ\s*[：:]\s*([^（(]*)/);
  const hcivs = head ? head[1].split("/").map((x) => x.trim()).filter(Boolean) : [];
  const out = [];
  for (const l of lines) {
    const m = l.match(/^SC\s*[-−―ーｰ]\s*(?:(光|水|闇|火|自然|多色)\s*[：:])?\s*(.*)$/);
    if (!m) continue;
    const steps = parseBody(m[2]);
    const civs = m[1] ? [m[1]] : hcivs.length ? hcivs : [""];
    civs.forEach((civ) => out.push({ civ, text: m[2], steps: steps.length ? steps : [{ k: "manual", text: m[2] }] }));
  }
  return out;
}

// EXライフ：出す時に山札の上から1枚（エクストラEXライフは2枚）をシールド化し、離れる時はかわりにそのシールドを墓地に置く。持っていなければ 0
export function exLife(card) {
  if (!card) return 0;
  const t = [card, ...(card.b || [])].map((f) => cleanText(f.e || "")).join("\n");
  if (/(?:^|\n)\s*エクストラEXライフ/.test(t)) return 2;
  if (/(?:^|\n)\s*EXライフ/.test(t)) return 1;
  return 0;
}

// 「このクリーチャーが破壊される時、墓地に置くかわりに手札に戻す」「エターナル・Ω（離れる時、かわりに手札に戻す）」などの置き場所の置換。
// to は本来の行き先。置き換えるなら { to, may, text }、なければ null。置換されたので「破壊された時」などは誘発しない
const REDIR = [
  [/手札に戻(?:す|し)/, "hand"],
  [/マナゾーンに置/, "mana"],
  [/山札の上に置/, "deck"],
  [/シールドゾーンに(?:新しいシールドとして)?置|シールド化/, "shield"],
];
export function leaveRedirect(card, to) {
  if (!card) return null;
  const raw = [card, ...(card.b || [])].map((f) => cleanText(f.e || "")).join("\n");
  const t = raw.replace(/\s+/g, "");
  const rx = [];
  if (to !== "hand" && to !== "battle" && /(?:^|\n)\s*エターナル・Ω/.test(raw)) return { to: "hand", may: false, text: "エターナル・Ω" };
  if (to !== "hand" && to !== "battle") rx.push(/このクリーチャーがバトルゾーンを離れる時、かわりに(手札に戻す)(てもよい)?/);
  if (to === "grave") rx.push(/このクリーチャーが破壊される時、(?:墓地に置く|墓地の)?かわりに(?:、)?((?:自分の|裏向きにして)*(?:手札に戻|マナゾーンに置|山札の上に置|シールドゾーンに(?:新しいシールドとして)?置)[^。]*?)(てもよい|てよい)?(?:。|$)/);
  for (const r of rx) {
    const m = t.match(r);
    if (!m) continue;
    const hit = REDIR.find(([x]) => x.test(m[1]));
    if (hit && hit[1] !== to) return { to: hit[1], may: !!m[2], text: m[0] };
  }
  return null;
}

// 常在の強化：「G・G・G：自分の手札が1枚以下なら、自分の他のクリーチャーすべてのパワーを+4000し、「パワード・ブレイカー」を与える」など
// [{ label, cond: parseIf の結果 | null, condText, neg, unknown（読めない条件）, target: "self"|"others"|"all", f, power, kws: [], text }]
const GRANT_KW = ["スピードアタッカー", "ブロッカー", "マッハファイター", "ワールド・ブレイカー", "Q・ブレイカー", "T・ブレイカー", "W・ブレイカー", "パワード・ブレイカー", "スレイヤー", "ジャストダイバー", "シールド・ゴー", "アンタップキラー"];
const sbCache = new Map();
export function staticBuffs(card) {
  if (!card || !card.e) return [];
  if (sbCache.has(card.e)) return sbCache.get(card.e);
  const out = [];
  let stopSx = false;
  cleanText(expandKw(card.e))
    .split("\n")
    .forEach((l0) => {
      let l = l0.trim().normalize("NFKC");
      if (stopSx) return;
      // 超魂X以降は、下に置かれたときに持ち主へ与える能力（soulX で読む）
      if (/^超魂X/.test(l)) return void (stopSx = true);
      if (!l || /時、|たび、|ターンの(?:はじめ|終わり)/.test(l)) return;
      // 「このクリーチャーの下にあるカード1枚につき、パワーを+8000する」
      let per = null;
      const um = l.match(/^このクリーチャーの下にあるカード(?:1枚|\d+枚)につき、/);
      if (um) {
        per = "under";
        l = l.slice(um[0].length);
      }
      // 「手札がないプレイヤー1人につき、このクリーチャーのパワーを+5000する」（ジャデンカ）
      const hm = l.match(/^手札がないプレイヤー1人につき、/);
      if (hm) {
        per = "nohand";
        l = l.slice(hm[0].length);
      }
      // 「このクリーチャーのパワーを、自分の墓地にあるクリーチャー1体につき+1000する」（ボルカ）
      const zm = l.match(/^(このクリーチャーのパワーを)、?自分の(墓地|マナゾーン|バトルゾーン)にある([^、。]{1,20}?)(?:1体|1枚|1つ)につき(\+\d+する。?)$/);
      if (zm) {
        per = { zone: { 墓地: "grave", マナゾーン: "mana", バトルゾーン: "battle" }[zm[2]], f: parseFilter(zm[3]), w: zm[3] };
        l = zm[1] + zm[4];
      }
      let label = "";
      const lm = l.match(/^((?:マスター)?[^:：、。「」]{1,16})[:：]\s*/);
      if (lm) {
        label = lm[1];
        l = l.slice(lm[0].length);
      }
      let cond = null;
      let condText = "";
      let neg = false;
      let unknown = false;
      const cm = l.match(/^(.{2,60}?)(であれば|あれば|なければ|なら|場合)、(.*)$/);
      // 「自分のターン中、このクリーチャーのパワーを+5000する」：ターンの条件（「自分の」を対象と読まない）
      const tm0 = !cm && l.match(/^(自分|相手)のターン中(?:、|に、?)(.*)$/);
      if (tm0) {
        condText = `${tm0[1]}のターン中`;
        cond = tm0[1] === "相手" ? { oppTurn: true, turnOnly: true } : { myTurn: true };
        l = tm0[2];
        // 「相手のターン中、自分のシールドの数が相手より多ければ、〜」：もう1つの条件は読めないものとして扱う
        const cm2 = l.match(/^(.{2,60}?)(であれば|あれば|なければ|なら|場合)、(.*)$/);
        if (cm2) {
          condText += `、${cm2[1]}`;
          unknown = true;
          l = cm2[3];
        }
      } else if (cm) {
        condText = cm[1];
        neg = cm[2] === "なければ";
        cond = parseIf(cm[1]);
        unknown = !cond;
        l = cm[3];
      } else if (/^(.{2,40}?ターン)、(.*)$/.test(l)) {
        const tm = l.match(/^(.{2,40}?ターン)、(.*)$/);
        condText = tm[1];
        unknown = true;
        l = tm[2];
      }
      let target = null;
      let f = {};
      let m;
      if ((m = l.match(/^このクリーチャー(?:のパワー|に|は)/))) target = "self";
      else if ((m = l.match(/^(?:これ|このドラグハート|このクロスギア|この(?:ドラグハート・)?ウエポン)(?:を(?:装備|クロス)した|が(?:装備|クロス)されている)クリーチャー(?:のパワー|に|は)/))) target = "equip";
      else if ((m = l.match(/^(?:バトルゾーンにある)?自分の他の((?:(?!につき|、この).)*?)クリーチャー(?:すべて)?(?:のパワー|に)/))) {
        target = "others";
        f = m[1] ? parseFilter(m[1] + "クリーチャー") : {};
      } else if ((m = l.match(/^(?:バトルゾーンにある)?自分の((?:(?!につき|、この).)*?)クリーチャー(?:すべて)?(?:のパワー|に)/))) {
        target = "all";
        f = m[1] ? parseFilter(m[1] + "クリーチャー") : {};
      } else if ((m = l.match(/^(?:バトルゾーンにある)?自分の([^、「」]{1,20}?)すべて(?:のパワー|に)/))) {
        // 「自分のジョーカーズすべてのパワーを+10000し」
        target = "all";
        f = parseFilter(m[1]);
      }
      if (!target) return;
      const pm = l.match(/パワー(?:を|は)\+(\d+)/);
      const power = pm ? +pm[1] : 0;
      const kws = [];
      if (/与える|得る/.test(l)) {
        for (const q of l.matchAll(/「([^」]+)」/g)) kws.push(q[1].replace(/\s+/g, ""));
        if (!kws.length) GRANT_KW.forEach((k) => l.includes(k) && kws.push(k));
      }
      if (!power && !kws.length) return;
      out.push({ label, cond, condText, neg, unknown, target, f, power, kws, per, text: l0.trim() });
    });
  out.push(...s3Buffs(card, out)); // 担当 s3：staticBuffs が読めない常在の強化（src/fx/s3.js）
  out.push(...s6Buffs(card, out)); // 担当 s6：「〜1体につき+N」・パワーN以上のブレイカー・条件つきの能力（src/fx/s6.js）
  sbCache.set(card.e, out);
  return out;
}
// 超魂X（これがクリーチャーの下にあれば、そのクリーチャーにも以下の能力を与える）：「以下の能力」を、持ち主への常在効果として返す
const soulCache = new Map();
// 超魂Xの下にある能力のうち、きっかけのある（攻撃する時・ターンの終わりなど）ものの手順。下にあるときだけ、上のクリーチャーが持つ
export function soulSteps(card, kind) {
  if (!card || !card.e || !/超魂X/.test(card.e)) return [];
  const lines = String(card.e).split("\n");
  const i = lines.findIndex((l) => /^\s*超魂X/.test(l));
  if (i < 0) return [];
  const r = parseFace(lines.slice(i + 1).join("\n"), kind);
  return r && r.steps ? r.steps : [];
}
export function soulX(card) {
  if (!card || !card.e || !/超魂X/.test(card.e)) return [];
  if (soulCache.has(card.e)) return soulCache.get(card.e);
  const lines = cleanText(card.e).split("\n").map((l) => l.trim()).filter(Boolean);
  const i = lines.findIndex((l) => /^超魂X/.test(l));
  const rest = i < 0 ? [] : lines.slice(i + 1);
  const out = [];
  rest.forEach((l) => {
    const k = GRANT_KW.find((w) => l === w || l.startsWith(w));
    if (k && !/時、/.test(l)) out.push({ label: "超魂X", cond: null, condText: "", neg: false, unknown: false, target: "self", f: {}, power: 0, kws: [k], per: null, text: l });
  });
  staticBuffs({ e: rest.join("\n") }).forEach((b) => b.target === "self" && out.push({ ...b, label: "超魂X" }));
  soulCache.set(card.e, out);
  return out;
}
// キーワードの集まりから、ブレイクするシールドの数
// パワード・ブレイカーはパワー6000ごとにさらに1つ。ブレイカー能力をいくつ持っていても使えるのは1つだけなので、いちばん多いものを使う（公式Q&A）
export function breaksFrom(kws, power, ctx = {}) {
  return breakOpts(kws, power, ctx)[0].n;
}

// 選べるブレイカー能力（ブレイク数が違うものだけ。多い順）：[{ k: 能力の名前, n: ブレイク数 }]
// ctx.civs：自分のマナゾーンの文明の数（文明ブレイカー）
export function breakOpts(kws, power, ctx = {}) {
  const o = [];
  ["ワールド・ブレイカー", "G・ブレイカー", "マスター・G・ブレイカー"].forEach((k) => kws.has(k) && o.push({ k, n: 99 }));
  if (kws.has("タブー・ブレイカー")) o.push({ k: "タブー・ブレイカー", n: 13 });
  [["Q・ブレイカー", 4], ["T・ブレイカー", 3], ["ドラゴン・T・ブレイカー", 3], ["マスター・T・ブレイカー", 3], ["W・ブレイカー", 2], ["ドラゴン・W・ブレイカー", 2], ["マスター・W・ブレイカー", 2], ["マスター・ブレイカー", 1], ["ネクスト・ブレイカー", 1]].forEach(([k, n]) => kws.has(k) && o.push({ k, n }));
  if (kws.has("パワード・ブレイカー")) o.push({ k: "パワード・ブレイカー", n: 1 + Math.floor((power || 0) / 6000) });
  if (kws.has("文明ブレイカー")) o.push({ k: "文明ブレイカー", n: Math.max(0, ctx.civs || 0) });
  // ∞ブレイカー：好きな数。エイジ・ブレイカー：自分の年齢の10の位（暫定：数を選ぶ）
  if (kws.has("∞ブレイカー")) [99, 5, 4, 3, 2, 1].forEach((n) => o.push({ k: "∞ブレイカー", n }));
  if (kws.has("エイジ・ブレイカー")) [9, 8, 7, 6, 5, 4, 3, 2, 1].forEach((n) => o.push({ k: "エイジ・ブレイカー", n }));
  if (kws.has("ヌル・ブレイカー")) o.push({ k: "ヌル・ブレイカー", n: 0 });
  o.push(...s3BreakOpts(kws, ctx)); // 担当 s3：H・バラエティ・ドラゴン・ワールド・ブレイカー
  if (!o.length) o.push({ k: "", n: 1 });
  const seen = new Set();
  return o.sort((a, b) => b.n - a.n).filter((x) => !seen.has(x.n) && seen.add(x.n));
}

// ---- ハイパー化／ハイパーモード ----
// 「ハイパーモード　5500」の行より下が、ハイパーモード中だけ効く能力。解放していないとき用（off）と解放中用（on）のカードを作る。
// off：ハイパーモードの能力（行より下）を取り除き、パワーはそのまま。on：パワーをハイパーモードのパワーにし、全文を効かせる。
// 返り値 { off, on, power, tap（ハイパー化のコスト：他のクリーチャーをタップする数。なければ 0）, manual（コストを読めなかった文）, zrush, hasCost }
const hyCache = new WeakMap();
export function hyperPair(card) {
  if (!card || !card.e || !/ハイパーモード/.test(card.e)) return null;
  if (hyCache.has(card)) return hyCache.get(card);
  const lines = String(card.e).split("\n");
  const at = lines.findIndex((l) => /^ハイパーモード[\s　]*[0-9０-９]/.test(l.normalize("NFKC").trim()));
  let res = null;
  if (at >= 0) {
    const pm = lines[at].normalize("NFKC").match(/ハイパーモード\s*(\d+)(\+?)/);
    const baseText = lines.slice(0, at).join("\n");
    const hyperText = lines.slice(at + 1).join("\n");
    const norm = String(card.e).normalize("NFKC");
    const cm = norm.match(/(?:^|\n)ハイパー化[:：]([^\n]*)/);
    let tap = 0;
    let manual = "";
    if (cm) {
      const t = cm[1].replace(/[（(][^）)]*[）)]/g, "");
      const tm = t.match(/自分の他のクリーチャーを(\d+)体タップする/);
      if (tm) tap = +tm[1];
      else manual = t.trim();
    }
    const a = (card.a || []).filter((k) => !hyperText.includes(k) || baseText.includes(k));
    res = {
      off: { ...card, e: baseText, a, _orig: card },
      on: { ...card, p: pm[1] + pm[2], _orig: card },
      power: +pm[1],
      tap,
      manual,
      hasCost: !!cm,
      zrush: /(?:^|\n)Zラッシュ/.test(norm),
    };
  }
  hyCache.set(card, res);
  return res;
}

// 自分のバトルゾーンのカードが与える「D・D・D」コストの軽減
export function dddReduce(card) {
  let n = 0;
  for (const l of String((card && card.e) || "").normalize("NFKC").split("\n")) {
    const m = l.match(/自分の「D・D・D」コストを(\d+)少なくする/);
    if (m) n += +m[1];
  }
  return n;
}

// 「このクリーチャーの下のカードがN枚以下なら、このクリーチャーは離れず、アンタップしない」「下にM枚目のカードが置かれた時、このクリーチャーをアンタップする」
export function underLock(card) {
  if (!card || !card.e) return null;
  const t = cleanText(card.e).replace(/\s+/g, "");
  const m = t.match(/このクリーチャーの下のカードが(\d+)枚以下なら、このクリーチャーは離れず、アンタップしない/);
  if (!m) return null;
  const u = t.match(/このクリーチャーの下に(\d+)枚目のカードが置かれた時、このクリーチャーをアンタップする/);
  return { max: +m[1], untapAt: u ? +u[1] : +m[1] + 1 };
}

// 行動の制限の文を、いま何ができないかの規則にする：[{ act: "spell"|"creature"|"any"|"attack"|"block", eq, max, min, civ }]
// 読めない条件（種族など）がついているものは含めない（手で確かめる）
export function restrictRules(text) {
  const t = String(text || "").normalize("NFKC").replace(/\s+/g, "").replace(/。$/, "")
    // 担当 常在2：「相手は2体以上クリーチャーを出せない」→ 1体までしか出せない・「相手は1度しかクリーチャーで攻撃できない」→ 相手のクリーチャーは1体しか攻撃できない
    .replace(/^(相手|自分)は、?(\d+)体以上(?:の)?クリーチャーを(?:バトルゾーンに)?出せない$/, (a, w, n) => `${w}はクリーチャーを${Math.max(0, +n - 1)}体までしか出せない`)
    .replace(/^(相手|自分)は、?(?:各ターン、?)?(\d+)(?:度|回|体)しかクリーチャーで攻撃できない$/, (a, w, n) => `${w}のクリーチャーは各ターン${n}体しか攻撃できない`).replace(/^(?:次の(?:自分|相手)のターンの(?:はじめ|終わり)まで|次の(?:自分|相手)のターン中|このターン|そのターン)、/, "");
  const out = [];
  let lastEq = null;
  t.split(/(?<=ず|ない)、/).forEach((c0) => {
    const c = c0.replace(/^(?:相手|自分|各プレイヤー|すべてのプレイヤー|プレイヤー)は、?|^誰も、?/, ""); // 担当 silent：「誰も〜」も（担当 常在2：すべてのプレイヤーも）
    let act = null;
    // 担当 常在2：出すゾーンの制限 → act "put"・zone { not: [...] } か { only: [...] }（restrictHits の 4つ目に、出す前のゾーン）
    const ZK = { 手札: "hand", 山札: "deck", 墓地: "grave", マナゾーン: "mana", シールドゾーン: "shield", 超次元ゾーン: "hyper" };
    let zone = null;
    {
      const cz = c
        .replace(/^、/, "")
        .replace(/出せず$/, "出せない")
        .replace(/(カード|エレメント)を(?:バトルゾーンに)?出せない$/, "クリーチャーを出せない")
        .replace(/^手札からしか(クリーチャー|カード|エレメント)を(?:バトルゾーンに)?出せない$/, "手札以外からクリーチャーを出せない")
        .replace(/超GR(?:ゾーン)?/g, "超GR")
        .replace(/または/g, "と")
        .replace(/から、(?=クリーチャー)/, "から")
        .replace(/からクリーチャーをバトルゾーンに出せない$/, "からクリーチャーを出せない");
      const zm = cz.match(/^((?:手札|山札|墓地|マナゾーン|シールドゾーン|超次元ゾーン|超GR)(?:と(?:手札|山札|墓地|マナゾーン|シールドゾーン|超次元ゾーン|超GR))*)(以外)?から(?=クリーチャーを出せない$)/);
      if (zm) zone = { [zm[2] ? "not" : "only"]: zm[1].split("と").map((x) => (x === "超GR" ? "gr" : ZK[x])) };
    }
    if (!zone && /^召喚以外の方法でクリーチャーを(?:バトルゾーンに)?出せない$/.test(c.replace(/^、/, ""))) zone = { exec: true }; // 担当 常在2：召喚（実行）でなく効果で出す時だけ止める
    if (zone) {
      out.push({ act: "put", zone });
      return;
    }
    // 担当 常在2：「相手は自身の山札からカードを墓地に置くことはできない」→ act "mill"（SoloPlay の place で止める）
    if (/^(?:自身の|自分の)?山札からカードを墓地に置(?:けない|くことはできない|くことができない)$/.test(c.replace(/^、/, ""))) {
      out.push({ act: "mill" });
      return;
    }
    if (/^(?:自身の|自分の)?山札から手札以外のゾーンにカードを置(?:けない|くことはできない|くことができない)$/.test(c.replace(/^、/, ""))) {
      out.push({ act: "mill", all: true });
      return;
    }
    {
      const sm = c.replace(/^、/, "").match(/^((?:手札|山札|墓地|マナゾーン|シールドゾーン|超次元ゾーン)(?:と(?:手札|山札|墓地|マナゾーン|シールドゾーン|超次元ゾーン))*)(以外)?から呪文を唱え(?:られない|ることはできない|ることができない)$/);
      if (sm) {
        const ALLZ = ["hand", "deck", "grave", "mana", "shield", "hyper", "gr", "battle", "look"];
        const zs = sm[1].split("と").map((x) => ZK[x]);
        if (zs.includes("deck")) zs.push("look");
        out.push({ act: "spell", from: sm[2] ? ALLZ.filter((z) => !zs.includes(z)) : zs });
        return;
      }
    }
    // 担当 常在2：「墓地から呪文を唱えられない」「呪文を墓地から唱えることはできない」→ act "spell"・from ["grave"]（SoloPlay の doUse・place で見る）
    if (/^(?:墓地から呪文を|呪文を墓地から)唱え(?:られない|ることはできない|ることができない)$/.test(c.replace(/^、/, ""))) {
      out.push({ act: "spell", from: ["grave"] });
      return;
    }
    if (/攻撃もブロックもできない/.test(c)) act = ["attack", "block"];
    else if (/攻撃できない/.test(c)) act = ["attack"];
    else if (/ブロックできない/.test(c)) act = ["block"];
    else if (/唱えられ|唱えることはでき|唱えることができ/.test(c)) act = ["spell"]; // 担当 silent：「唱えることができない」も
    else if (/召喚でき|召喚すること(?:は|が)でき|出せ|出すこと(?:は|が)でき/.test(c)) act = ["creature"];
    else if (/使え|使うことはでき|実行でき/.test(c)) act = /呪文/.test(c) ? ["spell"] : /クリーチャー/.test(c) ? ["creature"] : ["any"];
    if (!act) return;
    const r = {};
    if (/^コストを支払って/.test(c)) r.paid = true; // 担当 常在2
    { const nm = c.match(/名前に《([^》]+)》とある/); if (nm) r.name = nm[1]; } // 担当 常在2：「名前に《X》とある呪文を唱えられない」
    if (/^、?自身のターン中、?/.test(c)) r.ownTurn = true; // 担当 常在2：「誰も、自身のターン中、〜」（相手のターンのS・トリガーなどは止めない）
    if (act.includes("creature") && /出せ|出すこと/.test(c)) r.put = true; // 担当 常在2：「出せない」は効果で出す時も（「召喚できない」は召喚だけ）
    let m;
    if ((m = c.match(/(?:宣言した数字|選んだ数字)[（(](\d+)[）)]と同じコスト/))) (r.eq = +m[1]), (lastEq = r.eq);
    else if (/同じコスト/.test(c) && lastEq != null) r.eq = lastEq;
    else if ((m = c.match(/コスト(\d+)以下/))) r.max = +m[1];
    else if ((m = c.match(/コスト(\d+)以上/))) r.min = +m[1];
    else if ((m = c.match(/コスト(\d+)の/))) r.eq = +m[1];
    // 担当 silent：「光ではない呪文」「光以外の呪文」（その文明を持たないもの）・「多色ではない呪文」（単色・無色）
    if ((m = c.match(/(光|水|闇|火|自然)(?:文明)?(?:ではない|以外の)/))) r.notCiv = m[1];
    else if (/多色ではない|多色以外の/.test(c)) r.mono = true;
    // 担当 silent：「サイキック・クリーチャー」（カードの種類）・「ゼニス」（種族）
    if (/サイキック・クリーチャー/.test(c)) r.type = "サイキック";
    if (/ゼニス/.test(c)) r.race = "ゼニス";
    // 担当 silent：攻撃・ブロックの制限の種族（「相手のドラゴンは攻撃できない」）とパワー（「パワー3000以上の」「パワー4000以下の」）
    if (act.includes("attack") || act.includes("block")) {
      const rm = c.match(/^(?:相手の|自分の)?(?:パワー\d+(?:以上|以下)の)?([ァ-ヶー・]{2,16})は/);
      if (rm && !/^(?:クリーチャー|カード|エレメント)$/.test(rm[1])) r.race = rm[1];
      const pm = c.match(/パワー(\d+)(以上|以下)の/);
      if (pm) r[pm[2] === "以上" ? "pmin" : "pmax"] = +pm[1];
    } else if (act.includes("creature") && /パワー\d+(?:以上|以下)のクリーチャー/.test(c)) {
      const pm = c.match(/パワー(\d+)(以上|以下)の/); // 担当 常在2：「パワー5000以下のクリーチャーを召喚できない」
      r[pm[2] === "以上" ? "pmin" : "pmax"] = +pm[1];
    }
    else if ((m = c.match(/(光|水|闇|火|自然)(?:文明)?(?:を持つ)?(?:の)?(?:カード|呪文|クリーチャー)/))) r.civ = m[1];
    // 「各ターン1回しか呪文を唱えられない」「クリーチャーを1体までしか出せない」：そのターンにN回（体）使ったら、それ以上はできない
    if ((m = c.match(/(\d+)(?:回|体|枚)(?:まで)?しか/))) r.limit = +m[1];
    else if (/(?:一|1)度しか/.test(c)) r.limit = 1; // 担当 silent：「各ターンに一度しか呪文を唱えられない」
    // 読めない条件（種族・パワー・各ターンなど）があるものは自動で止めない
    const rest = (r.race ? c.replace(r.race, "") : c).replace(/パワー\d+(?:以上|以下)の|サイキック・クリーチャー|ゼニス|バトルゾーンに|(?:光|水|闇|火|自然)(?:文明)?(?:ではない|以外の)|多色ではない|多色以外の|各ターンに?|(?:一|1)度しか|唱えることができない|すべて|各ターン|\d+(?:回|体|枚)(?:まで)?しか|(?:宣言した数字|選んだ数字)[（(]\d+[）)]と同じコスト(?:の)?|コスト\d+(?:以下|以上)?の?|(?:光|水|闇|火|自然)(?:文明)?(?:を持つ)?の?|相手の|自分の|カード|呪文|クリーチャー|エレメント|を|は|が|も|唱えられず|唱えられない|唱えることはできない|自身のターン中|コストを支払って|名前に《[^》]+》とある|召喚できない|召喚できず|召喚することはできない|召喚することができない|出せない|出すことはできない|出すことができない|使えない|使うことはできない|実行できない|攻撃もブロックもできない|攻撃できない|ブロックできない|、|ず|ない|同じコスト|持つ|の/g, "");
    if (rest) return;
    act.forEach((a) => out.push({ act: a, ...r }));
  });
  return out;
}
export function restrictHits(rule, card, kind, from, used) {
  // kind: "spell" | "creature"（呪文を唱える／クリーチャーを出す）| "attack" | "block" | "put"（担当 常在2：ゾーン from からバトルゾーンに出す）
  if (!rule || !card) return false;
  if (rule.act === "put" || kind === "put") {
    if (rule.act !== "put" || kind !== "put" || !rule.zone || !/クリーチャー/.test(String(card.t || ""))) return false;
    if (rule.zone.exec) return !used;
    return rule.zone.not ? !rule.zone.not.includes(from) : (rule.zone.only || []).includes(from);
  }
  if (rule.act === "mill" || kind === "mill") return rule.act === kind;
  if (rule.from && !(rule.from || []).includes(from)) return false; // 担当 常在2：ゾーンを決めた制限（墓地から唱えられない）は、そのゾーンからの時だけ
  if (rule.act === "any") {
    if (kind !== "spell" && kind !== "creature") return false;
  } else if (rule.act !== kind) return false;
  const k = parseInt(card.k, 10) || 0;
  if (rule.eq != null && k !== rule.eq) return false;
  if (rule.max != null && k > rule.max) return false;
  if (rule.min != null && k < rule.min) return false;
  if (rule.civ && !(card.c || []).includes(rule.civ)) return false;
  if (rule.notCiv && (card.c || []).includes(rule.notCiv)) return false; // 担当 silent
  if (rule.type && !String(card.t || "").includes(rule.type)) return false;
  if (rule.name && !String(card.n || "").includes(rule.name)) return false; // 担当 常在2
  if (rule.race && !(card.r || []).some((x) => String(x).includes(rule.race))) return false;
  if (rule.pmin != null && !((parseInt(card.p, 10) || 0) >= rule.pmin)) return false; // 担当 silent：パワー（カードのもとのパワーで見る）
  if (rule.pmax != null && !((parseInt(card.p, 10) || 0) <= rule.pmax)) return false;
  if (rule.mono && (card.c || []).filter((x) => x !== "無色" && x !== "ゼロ").length > 1) return false;
  return true;
}

// 「このクリーチャーが自分の手札以外のどこからでもマナゾーンに置かれる時、かわりにバトルゾーンに出す」（2番ウッドのタイガーくん）
export function manaToBattle(card) {
  return !!card && [card, ...(card.b || [])].some((f) => /このクリーチャーが自分の手札以外のどこからでもマナゾーンに置かれる時、かわりにバトルゾーンに出す/.test(cleanText(f.e || "").replace(/\s+/g, "")));
}
// クリーチャーが出る時、かわりに別のゾーンに置くメタ能力（PP-「P」・キャディ・ビートル・VAN・ベートーベン・ドラゴ大王など）
// → [{ owner: "opp"|"me"|"all"（出るクリーチャーの持ち主：書いた人から見て）, turn: "opp"|"me"|null（書いた人から見て誰のターン中か）, costGtMana, hasCip, f, neg, to: "mana"|"grave", may, text }]
export function entryMetas(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    let l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
    // 言い回しをそろえる：「バトルゾーンに出る時」「相手のターン中、」「相手は、自身の〜クリーチャーを出す時」（ツネキン☆ゲームス）「かわりに墓地に置かれる」（聖鎧亜キング・アルカディアス）
    l = l
      .replace(/クリーチャーがバトルゾーンに出る時/g, "クリーチャーが出る時")
      .replace(/^(相手のターン中)、/, "$1に、")
      .replace(/^相手は、自身のマナゾーンにあるカードの枚数よりコストが大きいクリーチャーを出す時、/, "相手のマナゾーンにあるカードの枚数よりコストが大きいクリーチャーが出る時、")
      .replace(/^相手の、多色以外のクリーチャーが出る時、かわりに墓地に置かれる。?$/, "相手の多色ではないクリーチャーが出る時、かわりに墓地に置く。")
      // とこしえの超人「相手が自身の手札以外からカードを出す時、かわりにマナゾーンに置く」（クリーチャーとして読む。公式Q&A 2025.8.8・2026.6.12）
      .replace(/^相手が、?自身の手札以外からカードを(?:バトルゾーンに)?出す時、/, "相手のクリーチャーが手札以外から出る時、")
      // 担当 常在2：「相手がドラゴンを出す時、相手はかわりにそれを墓地に置く」「相手がクリーチャーを出す時、〜」「プレイヤーが召喚以外の方法でクリーチャーを出す時、その持ち主は〜」
      .replace(/^相手が、?(?:バトルゾーンに)?クリーチャーを(?:バトルゾーンに)?出す時、/, "相手のクリーチャーが出る時、")
      .replace(/^相手が、?(?:バトルゾーンに)?([ァ-ヶー・]{2,16})を(?:バトルゾーンに)?出す時、/, "相手の$1のクリーチャーが出る時、")
      .replace(/^(?:プレイヤー|いずれかのプレイヤー)が召喚以外の方法でクリーチャーを(?:バトルゾーンに)?出す時、/, "クリーチャーが召喚以外の方法で出る時、")
      // 担当 常在2：「相手がマナゾーンのカードをタップせずにクリーチャーを出す時」（モモキング -旅丸-）→ 召喚以外の方法で出る時（コスト0の召喚は見ていない）
      .replace(/^(相手のターン中に、)?相手が、?マナゾーンのカードをタップせずに(?:バトルゾーンに)?クリーチャーを(?:バトルゾーンに)?出す時、相手はかわりにそのクリーチャーを(墓地|マナゾーン)に置く。?$/, (a, t, z) => `${t || ""}相手のクリーチャーが召喚以外の方法で出る時、かわりに${z}に置く。`)
      // 担当 常在2：このターン3体目以降（ベイビー「刃鬼」・マンハッタンの心絵・リツイーギョ）→【3体目】
      .replace(/^相手の、?このターン(\d+)体目以降のクリーチャーが出る時、そのクリーチャーはかわりに持ち主の(墓地|マナゾーン)に置かれる。?$/, (a, n, z) => `【${n}体目】相手のクリーチャーが出る時、かわりに${z}に置く。`)
      .replace(/^(相手のターン中に、)?相手のクリーチャーが出る時、そのターン、相手の他のクリーチャーが(\d+)体以上出ていれば、相手はかわりにそのクリーチャーを(墓地|マナゾーン)に置く。?$/, (a, t, n, z) => `【${+n + 1}体目】${t || ""}相手のクリーチャーが出る時、かわりに${z}に置く。`)
      .replace(/^(相手のターン中に、)?相手が、?(?:バトルゾーンに)?クリーチャーを(?:バトルゾーンに)?出す時、そのターン、相手の他のクリーチャーが(\d+)体以上出ていれば、相手はかわりにそのクリーチャーを(墓地|マナゾーン)に置く。?$/, (a, t, n, z) => `【${+n + 1}体目】${t || ""}相手のクリーチャーが出る時、かわりに${z}に置く。`)
      .replace(/^相手のクリーチャーが出る時、そのターン、相手が自身の他のクリーチャーを(\d+)体以上出していれば、相手はかわりにそれを(墓地|マナゾーン)に置く。?$/, (a, n, z) => `【${+n + 1}体目】相手のクリーチャーが出る時、かわりに${z}に置く。`);
    let nth = 0;
    { const nm = l.match(/^【(\d+)体目】/); if (nm) (nth = +nm[1]), (l = l.slice(nm[0].length)); }
    // 「手札以外から出る時」「手札以外のどこからでも出る時」（U・S・A・BRELLA・ワナビーワラビー・ベルフォール・カシス・グレープ）：手札から出るときは働かない
    const NH = /クリーチャーが、?(?:相手の|自身の)?手札以外(?:から|のどこからでも)(?:バトルゾーンに)?出る時/;
    const notHand = NH.test(l);
    if (notHand) l = l.replace(NH, "クリーチャーが出る時");
    // 「召喚以外の方法で出る時」（我竜塔第七層 ハッスル・キャッスル）：召喚で出るときは働かない
    const notSum = /クリーチャーが召喚以外の方法で(?:バトルゾーンに)?出る時/.test(l);
    if (notSum) l = l.replace(/クリーチャーが召喚以外の方法で(?:バトルゾーンに)?出る時/, "クリーチャーが出る時");
    // 「業流」の頂 ゾロ・ア・スタート：相手のターンに相手のクリーチャーが超次元ゾーン以外から出る時、かわりに相手の超次元ゾーンへ。次の相手のターンのはじめに出す（公式Q&A 2026.6.12）
    if (/^相手のターン(?:中)?に、?相手のクリーチャーが超次元ゾーン以外から(?:バトルゾーンに)?出る時、かわりにそれを相手の超次元ゾーンに置く。次の相手のターンのはじめに、相手はそのクリーチャーを超次元ゾーンから出す。?$/.test(l)) {
      out.push({ owner: "opp", turn: "opp", to: "hyper", notHyper: true, back: true, may: false, once: false, text: l });
      continue;
    }
    { const q7 = qa7EntryMeta(l); if (q7) { out.push(q7); continue; } } // 担当 qa7：ガイアハザード
    const m = l.match(/^(各ターンに一度、)?(?:(相手のターン中に|自分のターンに)、?)?(.*?)クリーチャーが出る時、(?:相手は|その持ち主は)?、?かわりに、?(?:それ|そのクリーチャー)?を?(?:持ち主の)?(?:(マナゾーン|墓地)に置(?:く|かせてもよい)|(手札)に(?:加える|戻す))。?$/);
    // 「〜クリーチャーが出た時、相手はそれを山札の下に置く」（奇石 ミクセル）：出たあとで山札の下へ（出た時の能力は使える）
    const m2 = !m && l.match(/^()()(.*?)クリーチャーが出た時、(?:相手は)?(?:それ|そのクリーチャー)を(?:持ち主の)?山札の(?:一番)?下に置く。?$/);
    if (!m && !m2) continue;
    const [, once, turn, cond0, dest0, destH] = m || [...m2, "山札の下"];
    const dest = destH || dest0;
    let cond = cond0;
    const r = { owner: "all", turn: turn ? (turn.startsWith("相手") ? "opp" : "me") : null, to: dest === "墓地" ? "grave" : dest === "山札の下" ? "deck" : dest === "手札" ? "hand" : "mana", ...(m2 ? { after: true, bottom: true } : {}), ...(notSum ? { notSum: true } : {}), ...(notHand ? { notHand: true } : {}), may: /かせてもよい/.test(l), once: !!once, text: l };
    if (/マナゾーン(?:にある|の)?カードの枚数よりコストが大きい/.test(cond)) {
      r.costGtMana = true;
      if (/相手のマナゾーン/.test(cond)) r.owner = "opp";
      cond = cond.replace(/(?:相手の)?マナゾーン(?:にある|の)?カードの枚数よりコストが大きい/, "");
    }
    if (/「このクリーチャーが出た時」で始まる能力を持つ/.test(cond)) {
      r.hasCip = true;
      cond = cond.replace(/「このクリーチャーが出た時」で始まる能力を持つ/, "");
    }
    if (/^相手の/.test(cond)) (r.owner = "opp"), (cond = cond.replace(/^相手の、?/, ""));
    else if (/^自分の/.test(cond)) (r.owner = "me"), (cond = cond.replace(/^自分の、?/, ""));
    if (/ではない$/.test(cond)) (r.neg = true), (cond = cond.replace(/ではない$/, ""));
    cond = cond.replace(/の$/, "").replace(/、$/, "");
    if (cond) {
      const f = parseCond(cond);
      // 種族などの言葉か、コスト・多色などの条件（U・S・A・BRELLA のコスト4以下、キング・アルカディアスの多色）があるものだけ
      if (f.loose || (!(f.words || []).length && !Object.keys(f).some((k) => k !== "text" && k !== "words"))) continue;
      r.f = f;
    }
    out.push(nth ? { ...r, nth } : r);
  }
  return out;
}
// 出るクリーチャー c に、メタ能力 m が当てはまるか（manaN：出る側のマナの枚数、hasCip：「出た時」の能力を持つか）
export function entryMetaHit(m, c, manaN, hasCip) {
  if (!c) return false;
  if (m.costGtMana && !((parseInt(c.k, 10) || 0) > manaN)) return false;
  if (m.hasCip && !hasCip) return false;
  if (m.f) {
    const hit = matchCond(m.f, c, "battle"); // 担当 twin：出るクリーチャーはクリーチャーの面
    if (m.neg ? hit : !hit) return false;
  } else if (m.neg) return false;
  return true;
}

// 「このクリーチャーの召喚コストを、進化元に含まれるカード1枚につき2少なくする。ただし、そのコストは2以下にはならない」（ゴルギーオージャー）
export function evoCountReduce(card) {
  if (!card || !card.e) return null;
  const m = cleanText(card.e).replace(/\s+/g, "").match(/召喚コストを、?進化元に含まれるカード1枚につき(\d+)少なくする。?ただし、?そのコストは(\d+)以下にはならない/);
  return m ? { per: +m[1], min: +m[2] } : null;
}

// 手で処理する文から、カードを動かす操作を推測する（候補を出すため）：{ from, to, n, upTo } か null
export function manualGuess(text) {
  const t = cleanText(String(text || "")).normalize("NFKC");
  const Z = [["手札", "hand"], ["マナゾーン", "mana"], ["墓地", "grave"], ["バトルゾーン", "battle"], ["シールドゾーン", "shield"], ["シールド", "shield"], ["山札", "deck"], ["超次元ゾーン", "hyper"]];
  let from = null;
  let best = 1e9;
  for (const [w, z] of Z) {
    const i = t.search(new RegExp(`(?:自分の|相手の|持ち主の)?${w}(?:にある|から|の)`));
    if (i >= 0 && i < best) (best = i), (from = z);
  }
  if (!from) {
    if (/クリーチャー|エレメント/.test(t)) from = "battle";
    else if (/シールド/.test(t)) from = "shield";
    else return null;
  }
  const D = [[/破壊/, "grave"], [/墓地に置/, "grave"], [/捨て/, "grave"], [/手札に(?:戻|加え)/, "hand"], [/マナゾーンに置/, "mana"], [/(?:バトルゾーンに)?出/, "battle"], [/山札の(?:一番)?下に置/, "deckBottom"], [/山札の上に置/, "deckTop"], [/シールド化|シールドゾーンに置/, "shield"], [/アンタップ/, "untap"], [/タップ/, "tap"]];
  const d = D.find(([re]) => re.test(t));
  const nm = t.match(/(\d+)(?:枚|体|つ)(まで)?/);
  return { from, to: d ? d[1] : null, n: nm ? +nm[1] : 1, upTo: !!(nm && nm[2]) || /好きな数/.test(t) };
}

// 「種族(文明)を1つ選ぶ」のあとの文を、選んだ言葉に置き換えて手順にする
export function parseDeferred(text, word) {
  const t = String(text || "").replace(/(?:選んだ|その)(?:種族|文明)(?:と同じ文明)?(?:を持つ)?の?/g, `${word}の`);
  const r = parseFace("このクリーチャーが出た時、" + t, "creature");
  // 「その中から〜」（見ているカードから選ぶ）：見る文を前に置いて読み、その「見る」手順は除く（担当 d・5回目）
  if (/^その中から/.test(t) && (!r.steps.length || r.steps.some((x) => x.k === "manual"))) {
    const r2 = parseFace("このクリーチャーが出た時、自分の山札の上から1枚を見る。" + t, "creature").steps;
    if (r2.length > 1 && r2[0].k === "look" && !r2.some((x) => x.k === "manual")) return r2.slice(1);
  }
  return r.steps.length ? r.steps : [{ k: "manual", text: t }];
}

// サイレントスキル：自分のターンのはじめに、タップしていたら、アンタップするかわりに SS 能力を使ってもよい
export function ssAbility(card) {
  if (!card || !card.e) return [];
  const t = cleanText(card.e);
  const l = t.split("\n").map((x) => x.trim()).find((x) => /^SS\s*[−\-―]/.test(x));
  if (!l || !/(?:^|\n)\s*サイレントスキル/.test(t)) return [];
  return parseBody(l.replace(/^SS\s*[−\-―]\s*/, ""));
}

// サバイバー：自分の他のサバイバーの SV 能力（きっかけのあるもの）
export function svSteps(card, kind) {
  if (!card || !card.e) return [];
  const t = cleanText(card.e);
  if (!/(?:^|\n)\s*サバイバー/.test(t)) return [];
  const sv = t.split("\n").map((x) => x.trim()).filter((x) => /^SV\s*[−\-]/.test(x)).map((x) => x.replace(/^SV\s*[−\-]\s*/, ""));
  if (!sv.length) return [];
  return parseFace(sv.join("\n"), kind).steps;
}

// G・リンク：リンクできるゴッドの名前
export function glinkOf(card) {
  if (!card || !card.e) return null;
  // 「左G・リンクOMG:《邪神R・ロマノフ》、「中央G・リンク」または「右G・リンク」を持つゴッドの左横」のように、能力で指定するものも
  const l = cleanText(card.e).split("\n").map((x) => x.trim()).find((x) => /^(?:左|右|中央)?G・リンク/.test(x));
  if (!l) return null;
  const names = [...l.matchAll(/《([^》]+)》/g)].map((m) => m[1]);
  const kws = [...l.matchAll(/「((?:左|右|中央)G・リンク)」/g)].map((m) => m[1]);
  return names.length || kws.length ? { names, kws, side: /左横|^左/.test(l) ? "left" : "right" } : null;
}

// 裏返した先の面の名前：「覚醒後⇒《…》」「龍解後⇒《…》」「《…》と覚醒リンク後⇒《…》」（up）、「覚醒前⇒《…》」「龍解前⇒《…》」（down）。なければ cards.json の fr
export function flipName(card, dir = "up") {
  if (!card) return null;
  const re = dir === "up" ? /^(?:[^⇒\n]*?)(?:覚醒|龍解|覚醒リンク|合体龍解|合体|禁断解放|禁断爆発|零龍卍誕)後⇒《([^》]+)》/ : /^(?:覚醒|龍解|覚醒リンク|GP覚醒リンク|V覚醒リンク)前⇒《([^》]+)》/;
  for (const l of String(card.e || "").normalize("NFKC").split("\n")) {
    const m = l.trim().match(re);
    if (m) return m[1];
  }
  return card.fr || null;
}

// ---- 特殊な仕組み（担当 d）：輪廻∞・S-MAX進化・革命0トリガー・プレイヤーを守る常在効果・全体のブレイク数・バトルに勝った時 ----
const faceLines = (card) => [card, ...((card && card.b) || [])].flatMap((f) => (f && f.e ? cleanText(f.e).split("\n").map((l) => l.replace(/^\s*[■●]\s*/, "").trim()) : []));
// 輪廻∞：「このカードの呪文側を、バトルゾーンに置いたまま唱えてもよい（コストは支払う）。そうした時、自分の《X》1体につき、自分の山札の上から1枚をマナゾーンに置く」
// → { cost（呪文側のコスト）, after（唱えた時の追加の手順）, text } か null
export function rinneOf(card) {
  if (!card || !card.e) return null;
  const sp = (card.b || []).find((f) => /呪文/.test(f.t || ""));
  if (!sp) return null;
  const raw = String(card.e).normalize("NFKC");
  const l = raw.split("\n").find((x) => /^\s*(?:ゼロ)?輪廻∞\s*[:：]/.test(x));
  if (!l || /ゼロ輪廻/.test(l)) return null;
  const body = l.replace(/^\s*輪廻∞\s*[:：]\s*/, "").replace(/[（(][^（）()]*[）)]/g, "");
  const am = body.match(/そうした時、(.*)$/);
  const after = am ? parseBody(am[1]) : [];
  return { cost: parseInt(sp.k, 10) || 0, after, text: body };
}
// S-MAX進化：「自分がゲームに負ける時、かわりにこのクリーチャーを破壊するか、自分の手札から《X》を1枚捨てる」→ { discard（捨てられるカードの名前） } か null
export function smaxOf(card) {
  if (!card || !card.e) return null;
  const l = String(card.e).normalize("NFKC").split("\n").find((x) => /^\s*(?:鬼|CRY-)?S-MAX進化\s*[:：]/.test(x));
  if (!l) return null;
  // 鬼S-MAX進化・CRY-S-MAX進化：「負ける時または離れる時、かわりに自分の表向きのカードを3枚破壊する（か、自分のシールドを1つ墓地に置く）」
  const u = l.match(/かわりに自分の表向きのカードを(\d+)枚破壊(?:するか、自分のシールドを(\d+)つ墓地に置)?/);
  if (u) return { discard: null, up: +u[1], shield: u[2] ? +u[2] : 0, leave: /離れる時/.test(l) };
  const m = l.match(/手札から《([^》]+)》を1枚捨てる/);
  return { discard: m ? m[1] : null };
}
// 革命0トリガー：「クリーチャーが自分を攻撃する時、自分のシールドが1つもなければ、〜」
// → { spell: true }（この呪文をコストを支払わずに唱える）か { civs: [文明] }（山札の上を表向きにし、その文明の進化ではないクリーチャーなら出して、この上に置く）か null
export function rev0Of(card) {
  for (const l of faceLines(card)) {
    const m = l.match(/^革命0トリガー\s*[:：―\-−]\s*クリーチャーが自分を攻撃する時、自分のシールドが(?:1|ひと)[つ枚]もなければ、(.*)$/);
    if (!m) continue;
    if (/この呪文をコストを支払わずに唱えてもよい/.test(m[1])) return { spell: true, text: m[1] };
    const cm = m[1].match(/(?:それ|そのカード)が(.+?)の?、?進化ではないクリーチャーなら/);
    if (cm) return { civs: ["光", "水", "闇", "火", "自然"].filter((v) => cm[1].includes(v)), text: m[1] };
    return { manual: true, text: m[1] };
  }
  return null;
}
// プレイヤーを守る常在効果（「このクリーチャーがタップしていれば、自分は攻撃されない」「相手のパワー5000以下のクリーチャーは、自分を攻撃できない」など）
// → [{ cond: null|"selfTap"|"noShield"|{ tapN }, maxPow?, newOnly?, text }]
export function playerGuards(card) {
  const out = [];
  for (const l0 of faceLines(card).slice(0, card && card.e ? cleanText(card.e).split("\n").length : 0)) {
    const l = l0.replace(/。$/, "");
    let m;
    let cond = null;
    let r = l;
    if ((m = l.match(/^このクリーチャーがタップ(?:し|され)ていれば、(.*)$/))) (cond = "selfTap"), (r = m[1]);
    else if ((m = l.match(/^自分のシールドが(?:1|ひと)つもなければ、(.*)$/))) (cond = "noShield"), (r = m[1]);
    else if ((m = l.match(/^自分のタップしているクリーチャーが(\d+)体以上あれば、(.*)$/))) (cond = { tapN: +m[1] }), (r = m[2]);
    // 担当 常在2：「プレイヤーを」「自分や自分のクリーチャーを」（プレイヤーへの攻撃だけ止める）・「すべて、」・「サイキック・クリーチャー」
    r = r.replace(/は(?:すべて)?、?/, "は、").replace(/(?:プレイヤー|自分や自分のクリーチャー|自分または自分のクリーチャー)を攻撃できない$/, "自分を攻撃できない").replace(/^相手のサイキック・クリーチャーは、/, "相手のクリーチャーは、【サ】");
    const psy = /【サ】/.test(r);
    r = r.replace("【サ】", "");
    if (psy && /^相手のクリーチャーは、自分を攻撃できない$/.test(r)) out.push({ cond, type: "サイキック", text: l });
    else if (/^相手のクリーチャーは、?(?:バトルゾーンに)?出たターン(?:に)?、?自分を攻撃できない$/.test(r)) out.push({ cond, newOnly: true, text: l });

    else if (/^(?:自分は攻撃されない|相手のクリーチャーは、?自分を攻撃できない)$/.test(r)) out.push({ cond, text: l });
    else if ((m = r.match(/^相手のパワー(\d+)以下のクリーチャーは、?自分を攻撃できない$/))) out.push({ cond, maxPow: +m[1], text: l });
  }
  return out;
}
// 「すべてのクリーチャーは、シールドをさらに1つブレイクする」（暴命天 バラギアラ）→ 足す数（0 ならなし）
export function globalBreakPlus(card) {
  if (!card || !card.e) return 0;
  const m = cleanText(card.e).match(/(?:^|\n)\s*すべてのクリーチャーは、シールドをさらに(\d+)つブレイクする/);
  return m ? +m[1] : 0;
}
// 「自分の（〜）クリーチャーがバトルに勝った時、〜」：バトルゾーンのカードが持つ、他のクリーチャーのバトルで誘発する能力
// → [{ other, f, what, text, steps }]
export function bwinWatchers(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l0 of cleanText(card.e).split("\n")) {
    const l = l0.replace(/^\s*[■●]\s*/, "").trim();
    const m = l.match(/^(?:[^:：、。（]{1,16}[:：]\s*)?自分の(他の)?([^、。]*?)が(?:このターンはじめて)?バトルに勝った時、(.*)$/);
    if (!m) continue;
    const [, other, what, body] = m;
    if (/相手|このクリーチャー/.test(what)) continue;
    const steps = parseBody(body);
    if (!steps.length) continue;
    out.push({ other: !!other, f: parseFilter(what), what, text: body, steps });
  }
  return modesA15(card, out); // 担当 a15：▶ の選択肢をつなぐ
}
// 担当 a（2回目）：クロスギア・ウエポンの「これをクロスした（装備した）クリーチャーが攻撃する時」
export { eqAtkWatchers, eqDestroyWatchers, eqBwinWatchers, shAtkWatchers, selfShieldWatchers } from "./fx/a2.js";
// 担当 c（3回目）：相手のクリーチャーが出方の条件つきで出た時・自分のクリーチャーが相手プレイヤーを攻撃する時・相手のクリーチャーが（自分を）攻撃する時
export { oppEnterC4, allyAtkC4, oppAtkC4, allyEnterOppC4 } from "./fx/c4.js";
// 追加ルール（src/fx/）から使う本体の読み取り
export { parseSentence2 as fxParse, parseGrant as fxGrant, parseOppAct as fxOppAct, perOf as fxPerOf, oFilter as fxOFilter, oDest as fxODest, destX as fxDestX };

// 自分の効果で、マナゾーン・墓地・シールドゾーンから使える（「このクリーチャーを自分のマナゾーンから召喚してもよい」
// 「この呪文を、自分のマナゾーンから唱えてもよい」など）→ [{ zones, spell, cost, free, cond, after }]
// cost：「コストNを支払って」のときの N（なければカードのコスト）。after：唱えた後の置き場所（"deckbottom" など）
// アビスラッシュ・リサイクル・ムゲンクライム・フシギバース・マナ爆誕などのキーワードは別に扱う
export function selfZoneUse(card) {
  if (!card) return [];
  const ZJ = { マナゾーン: "mana", 墓地: "grave", シールドゾーン: "shield", 超次元ゾーン: "hyper" };
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f || !f.e) continue;
    const isSp = /呪文/.test(f.t || card.t || "");
    for (const l0 of String(f.e).normalize("NFKC").split("\n")) {
      const l = l0.trim();
      // 「〜あれば、このクリーチャーを[自然(6)]支払って自分のマナゾーンから召喚してもよい」（深淵首領 ゴルフ＝ゴルファンタジスタ）
      const q = l.match(/^(?:([^（(：:。]+?(?:あれば|なら|場合))、)?このクリーチャーを\[[^\]]*?\((\d+)\)\]支払って、?(?:自分の)?(マナゾーン|墓地)から召喚してもよい/);
      if (q) {
        out.push({ zones: [ZJ[q[3]]], spell: false, cost: +q[2], free: false, cond: q[1] || "", after: null, text: l });
        continue;
      }
      const m = l.match(/^(?:([^（(：:。]+?(?:あれば|なら|場合))、)?この(呪文|クリーチャー|カード)を、?(?:自分の)?(マナゾーン|墓地|シールドゾーン|超次元ゾーン)(?:(?:または|か)(?:自分の)?(マナゾーン|墓地|シールドゾーン|超次元ゾーン))?から、?(?:コスト(\d+)を支払って、?)?(コストを支払わずに)?(召喚し|唱え|使っ)てもよい。?(.*)$/);
      if (!m) continue;
      const zones = [m[3], m[4]].filter(Boolean).map((z) => ZJ[z]);
      const spell = m[7] === "唱え" || (m[7] === "使っ" && isSp) || (m[2] === "呪文");
      const after = /山札の(?:一番)?下に置/.test(m[8] || "") ? "deckbottom" : null;
      out.push({ zones, spell, cost: m[5] != null ? +m[5] : null, free: !!m[6], cond: m[1] || "", after, text: l });
    }
  }
  out.push(...zoneUseA14(card)); // 担当 a14：「このクリーチャーは、マナゾーンから召喚してもよい」など（src/fx/a14.js）
  return out;
}

// 「このクリーチャーの「EXライフ」シールドが離れた時、〜」（「攻撃する時または」と一緒に書いてあるものも）→ steps か null
export function exlLeaveSteps(card) {
  if (!card || !card.e) return null;
  for (const l0 of cleanText(card.e).split("\n")) {
    const m = l0.trim().match(/^(?:.*?または)?このクリーチャーの「EXライフ」シールドが離れた時、(.+)$/);
    if (m) {
      const st = modesA15(card, [{ text: m[1], steps: parseBody(m[1]) }])[0].steps; // 担当 a15：▶ の選択肢をつなぐ
      if (st.length) return st;
    }
  }
  return null;
}

// 相手がカードを使った時の能力（禁時混成王 ドキンダンテXXII・「相手が呪文を唱えた時」など）
// → [{ spell, creature（どちらを使った時か）, max（コストN以下）, civs（文明）, oppTurn（相手のターン中だけ）, once（1度）, steps, text }]
export function oppUseWatchers(card) {
  if (!card) return [];
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f.e) continue;
    for (const l0 of cleanText(f.e).split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      const m = l.match(/^(相手のターン(?:中)?(?:に1度)?(?:に)?、?)?相手が(?:自身のターン中に)?(?:コスト(\d+)以下の、?)?((?:(?:光|水|闇|火|自然)(?:または)?)+の)?(クリーチャーまたは呪文|カード|呪文|クリーチャー)を(唱えた|実行した|召喚した)時(または呪文を唱えた時)?、(.+)$/);
      if (!m) continue;
      const [, turnPre, max, civW, what, verb, orSpell, rest] = m;
      const steps = (parseFace(rest, "spell").steps || []).filter((x) => x.k !== "finish");
      if (!steps.length || steps.every((x) => x.k === "manual")) continue;
      const spell = what !== "クリーチャー" || !!orSpell;
      const creature = what === "クリーチャー" || what === "カード" || what === "クリーチャーまたは呪文";
      out.push({ spell, creature, max: max ? +max : null, civs: civW ? civW.match(/光|水|闇|火|自然/g) : null, oppTurn: !!turnPre || /自身のターン中に/.test(l), once: /に1度/.test(turnPre || ""), steps, text: l });
    }
  }
  return out;
}

// 「相手が自身の手札を(1枚)捨てた時、〜」（謀遠 テレスコ＝テレス）→ [{ oppTurn（相手のターン中だけ）, once（1度）, steps, text }]
// 捨てた枚数ぶん、1枚ずつ誘発する
export function oppDiscardWatchers(card) {
  if (!card) return [];
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f.e) continue;
    for (const l0 of cleanText(f.e).split("\n")) {
      const l = l0.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").trim();
      const m = l.match(/^(相手のターン(?:中)?(?:に1度)?(?:に)?、?|各ターン(?:に(?:1度|一度))?、?(?:はじめて)?|自分のターン中、?(?:はじめて)?)?(?:相手の(?:エレメント|クリーチャー)が破壊された時または)?相手が(?:自身の)?手札を(?:1枚)?捨てた時、(.+)$/); // 「相手のエレメントが破壊された時または相手が自身の手札を1枚捨てた時」（邪龍 ジャデンカ）の捨てた時もここ
      if (!m) continue;
      const steps = (parseFace(m[2], "spell").steps || []).filter((x) => x.k !== "finish");
      if (!steps.length || steps.every((x) => x.k === "manual")) continue;
      const pre = m[1] || "";
      out.push({ oppTurn: /^相手のターン/.test(pre), myTurn: /^自分のターン/.test(pre), once: /1度|一度|はじめて/.test(pre), steps, text: l });
    }
  }
  return out;
}
