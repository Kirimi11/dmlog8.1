// 置換効果（「〜かわりに」）の読み取り（担当 s4）
// 実行は SoloPlay.jsx：place()（置き場所の置換・出る時の能力の無効）・leaveCheck（コストを払って残る置換）・vsAttack（ブレイクの置換）
// ・s4Repl(card)      … 「このクリーチャー／自分の X／相手の X が破壊される（離れる・どこからでも墓地に置かれる）時、（墓地に置く）かわりに〜」
//                        dest：置き場所を変える（手札・マナ・シールド化・山札の下・山札に加えてシャッフル）。cost：〜して残る（してもよい）
// ・s4BreakTo(card)   … 「このクリーチャーがシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに墓地（マナ・山札の下）に置く」
// ・s4CipLock(card)   … 「相手のクリーチャーが出て、その能力がトリガーする時、かわりにその能力はトリガーしない」
// ・s4LoseOnLeave(card)… 「このカードがバトルゾーン以外のゾーンにあれば、自分はゲームに負ける」（ドキンダムX・零龍）
// ・normS4(t)         … cleanText の言いかえ：「手札から捨てられる時、墓地に置くかわりに出す」→「捨てられた時、墓地から出す」（selfdisc/selfdisco で処理）
import { selfPayGB, costTextGB, s4SkipGB, s4DestGB } from "./gb.js"; // 全カード点検 gb
import { fcText } from "./fc.js"; // 全カード点検
import { s4CostFB } from "./fb.js"; // 全カード点検 fb
import { parseFilter, matchFilter, soulTok } from "../effects.js";

const nk = (s) => String(s || "").normalize("NFKC");
// 注釈（かっこ書き）と「」の中（与える能力）を除いた行
const linesOf = (card) =>
  [card, ...((card && card.b) || [])]
    .map((f) => soulTok(fcText(nk(f && f.e))))
    .join("\n")
    .split("\n")
    .map((l) => {
      let t = l;
      for (let k = 0; k < 3; k++) t = t.replace(/[(（][^()（）]*[)）]/g, "");
      // 担当 tail1：「破壊される時、〜してもよい。そうした場合、このクリーチャーは墓地に置かれるかわりにバトルゾーンにとどまる」（黒神龍バズラデューダなど3枚）→「破壊される時、かわりに〜してもよい」
      t = t.replace(/^マナ武装(\d+)[―−-]/, "マナ武装$1:").replace(/かわりにこのクリーチャーを裏向きにし、新しいシールドとして自分のシールドゾーンに加えてもよい。/, "かわりにこのクリーチャーを裏向きにして新しいシールドとして自分のシールドゾーンに置いてもよい。"); // 331：不死の翼 フェニクル
      t = t.replace(/^(マナ武装\d+[:：]このクリーチャーがバトルゾーンを離れる時、[^、。]{2,40}?あれば、)離れるかわりに/, "$1かわりに"); // 502：罪英雄 クロノパギャラ
      t = t.replace(/^自分の、名前に「([^」]{1,12})」とある(クリーチャー)が/, "自分の名前に《$1》とある$2が").replace(/^これを装備したクリーチャーが破壊される時、かわりに/, "これをクロスしたクリーチャーが破壊される時、かわりに"); // 502：黒神龍スカル・グラヴィッツ・百獣槍 ジャベレオン（ウエポンも cross）
      t = t.replace(/^相手のターン中に、このクリーチャーが破壊される時、/, "相手のターン中、このクリーチャーが破壊される時、").replace(/かわりに相手はカードを(\d+)枚引き、そのターン、/, "かわりに相手はカードを$1枚引き、このターン、"); // 330：宇宙 タコンチュ
      t = t.replace(/このクリーチャーが破壊される時、自分の他の([^、。「」]{1,20}?)1体をかわりに破壊してもよい。/g, "このクリーチャーが破壊される時、かわりに自分の他の$1を1体破壊してもよい。"); // 329：封魔の戦慄ジュマゾール
      t = t.replace(/このクリーチャーまたは自分の進化クリーチャーが破壊される時、(かわりに[^。]{2,40}?てもよい。)/g, "このクリーチャーが破壊される時、$1自分の進化クリーチャーが破壊される時、$1"); // 329：マキャベリ・シュバルツ
      t = t.replace(/(このクリーチャーが破壊される時、)([^。「」]{2,60}?)てもよい。そうした場合、このクリーチャーは(?:墓地に置かれる|バトルゾーンを離れる)かわりに(?:バトルゾーンに)?とどまる。?/g, "$1かわりに$2てもよい。");
      // 続き5：オーラ（これを付けた）・AC―・ラ・フランシス・火之鳥カイザー・アイニー
      t = t.replace(/^これを付けたクリーチャーが(破壊される|バトルゾーンを離れる)時、かわりに/, "これをクロスしたクリーチャーが$1時、かわりに");
      t = t.replace(/^(バトルゾーンにある自分の[^、。]{1,12}が山札の一番下に置かれる時、)自分のマナゾーンのカードを(\d+)枚、かわりに墓地に置いてもよい/, "$1かわりに、自分のマナゾーンにあるカードを$2枚、墓地に置いてもよい"); // 不死火フウタ・ドラグーン
      // 続き8：龍解の置換（悪夢卍 ミガワリ・無敵剣 プロト・ギガハート）。相手の効果で離れる時だけのものは見出しを「龍解O」にする
      t = t.replace(/^龍解[:：]相手の、クリーチャーの能力または呪文によって、これを装備したクリーチャーが/, "龍解O:これをクロスしたクリーチャーが").replace(/^龍解[:：]これを装備したクリーチャーが/, "龍解:これをクロスしたクリーチャーが");
      t = t.replace(/^AC[―−\-]\s*(?=このクリーチャーが)/, "AC:");
      t = t.replace(/^自分のマナゾーンにある文明の数以下のコストを持つ自分のクリーチャーが破壊される時、このクリーチャーをかわりに破壊してもよい/, "【文明数以下】自分の他のクリーチャーが破壊される時、かわりにこのクリーチャーを破壊してもよい");
      t = t.replace(/^メテオバーン[―−\-]このクリーチャーまたは自分のドラゴンが破壊される時、(かわりにこのクリーチャーの下にあるカードを\d+枚選び、墓地に置いてもよい)。?$/, "このクリーチャーが破壊される時、$1。自分の他のドラゴンが破壊される時、$1。");
      t = t.replace(/^このクリーチャーがリンクしていて、自分の「ブロッカー」を持つクリーチャーが破壊される時、そのクリーチャーを墓地に置くかわりに手札に戻してもよい/, "自分の【ブロッカー持ち】が破壊される時、このクリーチャーがリンクしていれば、かわりに手札に戻してもよい"); // 続き7：極上神プロディジー
      return t.trim();
    })
    .filter(Boolean);
const sentCache = new Map();
const sentences = (card) => {
  const k = card ? [card.e, ...((card.b || []).map((f) => f && f.e))].join("\u0001") : "";
  let v = sentCache.get(k);
  if (!v) sentCache.set(k, (v = sentences0(card)));
  return v;
};
const sentences0 = (card) => linesOf(card).flatMap((l) => {
  const out = [];
  let d = 0, cur = "";
  for (const ch of l) {
    cur += ch;
    if (ch === "「") d++;
    else if (ch === "」") d = Math.max(0, d - 1);
    else if (ch === "。" && !d) (out.push(cur), (cur = ""));
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
});

// ---------- 置き場所の置換・残る置換 ----------
const DEST = [
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?(?:自分の|持ち主の)?手札に戻(?:す|る)$/, { to: "hand" }],
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?タップして(?:自分の|持ち主の)?マナゾーンに置く$/, { to: "mana", tap: true }],
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?(?:自分の|持ち主の)?マナゾーン(?:に|へ)置く$/, { to: "mana" }],
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?(?:裏向きにして、?)?(?:新しいシールドとして)?(?:自分の|持ち主の)?シールド(?:ゾーン)?に(?:裏向きにして)?(?:置く|加える)$|^(?:(?:このクリーチャー|それ)を)?シールド化する$/, { to: "shield" }],
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?(?:自分の|持ち主の)?山札の(?:一番)?下に置く$/, { to: "deck", bottom: true }],
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?(?:自分の|持ち主の)?山札の(?:一番)?上に置く$/, { to: "deck" }],
  [/^(?:(?:このクリーチャー|それ|そのクリーチャー)を)?(?:自分の|持ち主の)?山札に(?:加えて|戻して)シャッフルする$|^(?:自分の)?山札に戻す$/, { to: "deck", shuffle: true }],
];
const SUBJ = /^(?:([^:：、「」]{1,16})[:：]\s*)?(?:(各ターンに[1一]度)、)?(?:(相手|自分)のターン中、)?(この(?:クリーチャー|エレメント)|これをクロスしたクリーチャー|自分の(?:他の、?)?[^、。「」]{0,24}?|相手の(?:他の、?)?[^、。「」]{0,24}?)が、?(?:バトルゾーンを)?(破壊される|離れる|どこからでも(?:自分の)?墓地に置かれる|山札の一番下に置かれる)時、(?:([^、。「」]{2,40}?(?:あれば|なければ|なら|いれば|れば))、)?(?:(?:このクリーチャーを)?(?:自分の|持ち主の)?(?:墓地に置く|墓地の)かわりに|かわりに)、?(.+?)(てもよい|てよい)?。?$/;
const cache = new Map();
export function s4Repl(card) {
  if (!card || !card.e) return [];
  const key = (card.n || "") + "\u0000" + card.e;
  if (cache.has(key)) return cache.get(key);
  const out = [];
  for (const [i0, s0] of sentences(card).entries()) {
    const once1 = /^この能力は、?各ターン1度しか使えない/.test(sentences(card)[i0 + 1] || ""); // 全カード点検 fb：真実の精霊ヴァルペキュラ・霊魂と怨念のドライバー（前は何度でも使えた）
    const civCost = s0.startsWith("【文明数以下】"); // 続き5：ラ・フランシス（倒れるクリーチャーのコストがマナの文明の数以下）
    const s = s0.replace(/^【文明数以下】/, "").replace(/^バトルゾーンにある(?=(?:相手|自分)の)/, "") // 担当 常在2：ストラトバッグ
      .replace(/^(このクリーチャーが破壊される時、)(裏向きにして、?新しいシールドとして自分のシールドゾーンに置く。?)$/, "$1かわりに$2") // 中途半端の点検 29：鈍足の使徒アルナーシ（「かわりに」がない書き方）
      .replace(/^このクリーチャーがバトルゾーンにある間に、(自分の他の[^、。]{1,12}?のクリーチャー)がバトルゾーンから墓地に置かれる(?:とき|時)、その[^、。]{1,12}?のクリーチャーを自分のマナゾーンに置く。?$/, "$1が破壊される時、かわりにマナゾーンに置く"); // 中途半端の点検 29：大昆虫ギガマンティス
    const m = s.match(SUBJ);
    if (!m) continue;
    const [, label, once, turn, subj0, ev0, cond, body0, may] = m;
    // キーワード（エスケープ・解除・エターナル・ウルトラ・セイバーなど）は別の処理
    if (label && /エスケープ|解除|エターナル|セイバー|S-MAX|龍回避|メテオバーン/.test(label)) continue;
    const ev = /破壊/.test(ev0) ? "destroy" : /墓地/.test(ev0) ? "grave" : /山札/.test(ev0) ? "deck" : "leave"; // 続き5：山札の一番下に置かれる（不死火フウタ・ドラグーン）
    let who = "self", f = null, other = false, tapped = false;
    if (subj0 === "これをクロスしたクリーチャー") who = "cross";
    else if (/^自分の|^相手の/.test(subj0)) {
      who = /^自分の/.test(subj0) ? "ally" : "opp";
      let w = subj0.replace(/^(?:自分|相手)の/, "");
      if (/^他の/.test(w)) (other = true), (w = w.replace(/^他の、?/, ""));
      if (/^タップしている/.test(w)) (tapped = true), (w = w.replace(/^タップしている/, ""));
      w = w.replace(/^、/, "");
      f = w === "クリーチャー" || !w ? { type: "クリーチャー" } : w === "【ブロッカー持ち】" ? { kw: "ブロッカー", type: "クリーチャー" } : parseFilter(w); // 続き7：「ブロッカー」を持つ
      if (!f || f.loose) continue;
    }
    let body = body0.replace(/(?:し|置い|戻し|破壊し|加え|捨て|にし)$/, (x) => ({ し: "する", 置い: "置く", 戻し: "戻す", 破壊し: "破壊する", 加え: "加える", 捨て: "捨てる", にし: "にする" })[x]);
    if (may) body = body.replace(/て$/, "");
    const dh = selfPayGB(who, body) ? null : DEST.find(([r]) => r.test(body)); // 全カード点検 gb
    const e = { who, f, other, tapped, ev, civCost, byOpp: label === "龍解O", once: !!once || once1, turn: turn ? (turn === "自分" ? "me" : "opp") : null, cond: cond || null, may: !!may, text: s };
    if (dh) e.dest = { ...dh[1] };
    else {
      // 「このクリーチャーは」などで終わる文・ほかの効果の言い回しは読まない
      if (/とどまる|トリガーしない|かわりに/.test(body)) continue;
      if (s4SkipGB(body)) continue; // 全カード点検 gb
      const dg = s4DestGB(body);
      if (dg) { e.dest = dg; out.push(e); continue; }
      const fx = s4CostFB(body); // 全カード点検 fb：裏返す・外す・タップするなど「手で処理」だった払い方
      if (fx && fx.dest) e.dest = fx.dest;
      else (e.cost = (fx && fx.cost) || body), fx && fx.after && (e.after = fx.after);
    }
    out.push(e);
  }
  cache.set(key, out);
  return out;
}
// 置き場所の置換が当てはまるか（watcher：書いてあるカードを持つプレイヤーから見て、victim が自分のものか）
// o：{ self（書いてあるカード自身が動く）, mine（victim は watcher の持ち主のもの）, to（本来の行き先）, from, tap（victim がタップしているか）, cond(text)→true/false/null, turn("me"|"opp"：watcher の持ち主から見たいまのターン) }
export function s4Hit(e, victim, o) {
  if (!e) return false;
  if (e.ev === "destroy" && !(o.from === "battle" && o.to === "grave")) return false;
  if (e.ev === "leave" && o.from !== "battle") return false;
  if (e.ev === "grave" && o.to !== "grave") return false;
  if (e.ev === "deck" && !(o.from === "battle" && o.to === "deck")) return false; // 続き5
  if (e.who === "self" && !o.self) return false;
  if (e.who === "ally" && (!o.mine || (e.other && o.self))) return false;
  if (e.who === "opp" && o.mine) return false;
  if ((e.who === "ally" || e.who === "opp") && victim && e.f && !matchFilter(e.f, victim, o.from === "battle" ? "battle" : o.from) /* 担当 twin */) return false;
  if (e.who === "cross" && !o.cross) return false;
  if (e.tapped && !o.tap) return false;
  if (e.byOpp && !o.byOpp) return false; // 続き8：相手のクリーチャーの能力または呪文で離れる時だけ
  if (e.turn && o.turn && e.turn !== o.turn) return false;
  if (e.dest && e.dest.to === o.to) return false;
  if (e.cond) {
    const r = o.cond ? o.cond(e.cond) : null;
    if (r !== true) return false;
  }
  return true;
}
// コストの文を、読める書き方に言いかえる
export function s4CostText(t) {
  return costTextGB(String(t || "")) // 全カード点検 gb
    .replace(/^自分のマナゾーンにあるカードを(\d+)枚、?(?:自分の)?墓地に置く$/, "カードを$1枚、自分のマナゾーンから墓地に置く")
    .replace(/^相手はカードを(\d+)枚引き、このターン、このクリーチャーのパワーを\+(\d+)する$/, "相手はカードを$1枚引く。このターン、このクリーチャーのパワーを+$2する") // 330：宇宙 タコンチュ
    .replace(/^自分の墓地にあるカードを(\d+)枚(?:シャッフルし|好きな順序で)、?(?:自分の)?山札の(?:一番)?下に置く$/, "カードを$1枚、自分の墓地から山札の下に置く")
    .replace(/^カードを(\d+)枚、自分の墓地から好きな順序で山札の下に置く$/, "カードを$1枚、自分の墓地から山札の下に置く")
    // 担当 tail1：黒神龍バズラデューダ・緑神龍ソウルガルダス
    .replace(/^種族に([^、。]{1,12})とあるカードを(\d+)枚、自分の手札から捨てる$/, "$1を$2枚、自分の手札から捨てる")
    .replace(/^([^、。]{1,12})(\d+)体と([^、。]{1,12})(\d+)体を自分のマナゾーンから(?:自分の)?墓地に置く$/, "$1を$2体、自分のマナゾーンから墓地に置く。$3を$4体、自分のマナゾーンから墓地に置く")
    .replace(/$/, "。");
}

// ---------- シールドのブレイクの置換（攻撃する側で調べて、相手に送る） ----------
const BRK = /^(?:([^:：、「」]{1,16})[:：]\s*)?このクリーチャーが(?:相手の)?シールドをブレイクする時、(?:([^、。「」]{2,60}?(?:あれば|なければ|なら|いれば|れば))、)?相手は(?:かわりに)?(?:そのシールド(?:のカード)?|それ)を(?:自身の)?(?:手札に加えるかわりに)?、?(?:持ち主の|自身の)?(墓地|マナゾーン|山札の(?:一番)?下)に置く。?$/;
export function s4BreakTo(card) {
  for (const s0 of sentences(card)) {
    // 担当 idle-B：「AC−このクリーチャーがシールドをブレイクする時、相手はそのシールドを手札ではなく持ち主のマナゾーンに置く」（緑神龍ダグラドルグラン）
    //   linesOf で「AC:」になる。アクセルの AC 能力は、クロスギアがクロスされている時だけ（cond。SoloPlay の condEval で確かめる）
    const s = s0.replace(/^((?:AC[:：]\s*)?このクリーチャーが(?:相手の)?シールドをブレイクする時、相手はそのシールドを)手札ではなく(持ち主の(?:墓地|マナゾーン)に置く)/, "$1手札に加えるかわりに$2");
    const q = s.match(/^(?:5\.S\.D\.[:：]\s*)?このクリーチャーがシールドをブレイクする時、相手はそのシールドのカードを手札に加えるかわりに、自身の山札の上から(\d+)枚目の位置に横向きに刺す。?$/); // 続き14：Q.Q.QX.（5.S.D.）
    if (q) return { to: "deck", bottom: false, pos: +q[1] - 1, sw: true, cond: null, text: s };
    // 担当 idle-B：「自分のマナゾーンに水または火のカードが合計7枚以上あれば、このクリーチャーは「このクリーチャーがシールドをブレイクする時、そのシールドをかわりに持ち主の山札の一番上に置く」を得る」（極楽！オンセン・ガロウズ）
    const og = s.match(/^(自分のマナゾーンに[^、。「」]{1,20}?が(?:合計)?\d+枚以上あれば)、このクリーチャーは「このクリーチャーがシールドをブレイクする時、そのシールドをかわりに持ち主の山札の一番上に置く。?」を得る/);
    if (og) return { to: "deck", bottom: false, pos: 0, sw: false, cond: og[1], text: s };
    const m = s.match(BRK);
    if (m) return { to: m[3] === "墓地" ? "grave" : m[3] === "マナゾーン" ? "mana" : "deck", bottom: /山札/.test(m[3]), cond: m[2] || (m[1] === "AC" ? "クロスギアがクロスされているなら" : null), text: s };
    const m2 = s.match(/^このクリーチャーが相手のシールドをブレイクする時、そのシールドを手札に加えるかわりに(?:持ち主の)?(墓地|マナゾーン|山札の(?:一番)?下)に置く。?$/);
    if (m2) return { to: m2[1] === "墓地" ? "grave" : m2[1] === "マナゾーン" ? "mana" : "deck", bottom: /山札/.test(m2[1]), cond: null, text: s };
  }
  return null;
}

// ---------- 出る時の能力の無効（相手のクリーチャーが出て、その能力がトリガーする時、かわりにトリガーしない） ----------
const CIPL = /^(?:([^:：「」]{1,16})[:：]\s*)?(?:([^、。「」]{2,60}?(?:あれば|なければ|なら|いれば|れば))、)?(?:(相手|自分)のターン中、)?相手の、?([^、。「」]{0,30}?)(?:クリーチャー|クリーチャーまたはタマシード)が(?:バトルゾーンに)?出て、?(?:相手のクリーチャーの|その)能力がトリガーする時、(?:([^、。「」]{2,40}?(?:あれば|なければ|なら|いれば|れば))、)?かわりにその能力はトリガーしない。?$/;
export function s4CipLock(card) {
  for (const s of sentences(card)) {
    const m = s.match(CIPL);
    if (!m) continue;
    const pre = (m[4] || "").replace(/、$/, "");
    const pm = pre.match(/^パワーが(\d+)より小さい$/);
    return { f: pm ? { pmax: +pm[1] - 1 } : pre ? parseFilter(pre) : null, cond: m[2] || m[5] || null, turn: m[3] ? (m[3] === "自分" ? "me" : "opp") : null, text: s };
  }
  return null;
}

// ---------- 負け（バトルゾーン以外にあれば負ける） ----------
export function s4LoseOnLeave(card) {
  return sentences(card).some((s) => /^このカードがバトルゾーン以外のゾーンにあれば、(?:クリーチャーをすべて破壊し、)?自分はゲームに負ける。?$/ /* 続き5：終焉の禁断 ドルマゲドンX（負けるので破壊は省く） */.test(s));
}

// ---------- 言いかえ（手札から捨てられる時の置換 → 捨てられた時の能力） ----------
export function normS4(t) {
  return String(t || "").replace(
    /(?<=^|\n|。)((?:相手のターン(?:中)?に、?)|(?:相手の、?[^。\n]{0,30}?によって、?))?(?:自分の手札にある)?(?:このクリーチャーが|このカードが)?(?:自分の)?(?:手札から)?(?:捨てられる|捨てる)時、(?:(?:墓地に置く|墓地の)かわりに|かわりに)、?(?:自分の)?(バトルゾーンに|マナゾーンに)?(?:出す|置く|出して|置いて|出し)(もよい|てもよい)?。/g,
    (all, pre, zone, may) => {
      const p = !pre ? "" : /ターン/.test(pre) ? "相手のターン中に、" : pre.replace(/、?$/, "、");
      // 担当 常在2：「墓地に置くかわりに自分のマナゾーンに置いてもよい」も（捨てられた時に墓地からマナゾーンへ）
      if (zone === "マナゾーンに") return `${p}このクリーチャーが自分の手札から捨てられた時、このクリーチャーを自分の墓地からマナゾーンに置${may ? "いてもよい" : "く"}。`;
      return `${p}このクリーチャーが自分の手札から捨てられた時、このクリーチャーを自分の墓地から出す${may ? "てもよい" : ""}。`.replace(/出すてもよい/, "出してもよい");
    },
  );
}

// ---------- 能力の無視（∞龍 ゲンムエンペラー・切札電融 モモムゲン） ----------
// 「コスト5以下の、クリーチャーの能力と呪文の効果を無視する」→ { kmax: 5 }、「多色ではない、〜を無視する」→ { mono: true }
export function s4Ignore(card) {
  for (const s of sentences(card)) {
    const m = s.match(/^(?:コスト(\d+)以下の|(多色ではない))、クリーチャーの能力と呪文の効果を無視する。?$/);
    if (m) return m[1] ? { kmax: +m[1], text: s } : { mono: true, text: s };
  }
  return null;
}
// 無視される側のカードか（ig：s4Ignore の結果、c：能力を使うカード、civN：文明の数）
export function s4Ignored(ig, c, civN) {
  if (!ig || !c) return false;
  if (ig.kmax != null) {
    const k = parseInt(c.k, 10);
    return Number.isFinite(k) && k <= ig.kmax;
  }
  if (ig.mono) return civN <= 1;
  return false;
}

// ---------- 「このクリーチャーの各ブレイクの前に、〜」（ブレイクする数だけ、攻撃を通す時にくり返す） ----------
// 担当 breakcast：続きの文（「それを唱えた後、墓地のかわりに山札の下に置く」：芸魔王将 カクメイジン）も入れる。
// 条件つき（「自分の、〜があれば、このクリーチャーの各ブレイクの前に、〜」：芸魔虎車 チャトランプ）は条件を前に付ける
export function s4PreBreak(card) {
  const ss = sentences(card);
  for (let i = 0; i < ss.length; i++) {
    const m = ss[i].match(/^(?:[^:：「」]{1,16}[:：]\s*)?(?:(自分の、?[^。]{1,40}?(?:があれば|がいれば))、)?このクリーチャーの各ブレイクの前に、(.+)$/);
    if (!m || /^相手のクリーチャーを1体破壊/.test(m[2])) continue;
    let out = (m[1] ? m[1].replace(/^自分の、/, "自分の") + "、" : "") + m[2];
    for (let j = i + 1; j < ss.length && /^(?:それを唱えた後|こうして唱えた|それをマナゾーンに置くか)/.test(ss[j]); j++) out += ss[j];
    return out;
  }
  return null;
}
