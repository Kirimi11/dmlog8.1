// 追加の読み取り（担当 a14）：書き方のゆれ（ダッシュ・コロン）・進化の種類・ゾーンから使う許可・見出しの行
// normA14      ：cleanText の最後のほうで、読める書き方にそろえる／効果のない行（リンク・合体の見出し、デッキの枚数のルールなど）を消す
// evoA14       ：effects.js の evoInfo の最初に呼ぶ。進化の種類を正しく読む（墓地呪文進化・超無限〜進化・シールド進化・「いずれか」など）。読めないときは null（evoInfo の本体へ）
// deckEvoA14   ：デッキ進化・Mデッキ進化・OMGデッキ進化（SoloPlay.jsx の doUse の進化のところで使う）
// evoCostA14   ：進化して出すときだけ軽くなるコスト（NEO進化として召喚する場合・このクリーチャーから進化するクリーチャー）
// altA14       ：トリプル・シンパシー／天才シンパシー／ゴージャス・シンパシー（effects.js の altAbilities の最後に足す）
// zoneUseA14   ：「このクリーチャーは、自分のマナゾーンから召喚してもよい」「このオーラを墓地から使ってもよい」など（effects.js の selfZoneUse の最後に足す）
// startHandA14 ：「このカードは、ゲーム開始時の5枚の手札に含める」（SoloPlay.jsx の setup）
// saverA14     ：「ウルトラ・セイバー-X」「ウルトラ・セイバーP'S:X」「セイバーP'S:X」を読む（SoloPlay.jsx の離れる時の置換）

import { cleanText, parseFilter } from "../effects.js";

const KWW = /ブレイカー|ブロッカー|アタッカー|スレイヤー|トリガー|チャージャー|ガードマン|ファイター|ダイバー|セイバー|サバイバー|ジェネレート/;

// ---------- 言いかえ ----------
export function normA14(t) {
  let s = String(t || "");
  // 進化の行のダッシュのゆれ：「進化―自分の光のクリーチャー1体の上に置く」「進化ードラゴンまたはファイアー・バード」→「進化:〜」
  s = s.replace(/(^|\n)(\s*[^\n:−\-―ー、。]{0,14}?進化(?:GV|V)?)\s*[―ー]\s*/g, "$1$2:");
  // 「革命チェンジ―光または水のドラゴン」→「革命チェンジ:〜」
  s = s.replace(/(^|\n)(\s*[SP]?革命チェンジ)\s*―\s*/g, "$1$2:");
  // 「キズナプラスP'S」は「キズナプラス」と同じ（P'S はサイキック版の印）
  s = s.replace(/(^|\n)(\s*)キズナプラスP'S\s*(?=\n|$)/g, "$1$2キズナプラス");
  // ナイト流ジェネレート：出た時、手札の「ナイト・マジック」を持つ呪文を1枚コストを支払わずに唱えてもよい（注釈文は cleanText で消えるので、ここで中身にする）
  s = s.replace(/(^|\n)\s*ナイト流ジェネレート\s*(?=\n|$)/g, "$1このクリーチャーが出た時、「ナイト・マジック」を持つ呪文を1枚、自分の手札からコストを支払わずに唱えてもよい。");
  // ほかのカードをマナ・墓地から召喚する許可（src/fx/s1.js の zoneUseS1 が読める形に）
  //  「自分のターンにクリーチャーを1体、自分の墓地から召喚してもよい」（死皇帝ハデス）→ 自分のターンに1度
  s = s.replace(/(^|\n)\s*自分のターンに、?クリーチャーを1体、?(?:自分の)?(マナゾーン|墓地)から召喚してもよい。/g, "$1自分のターンに1度、クリーチャーを自分の$2から召喚してもよい。");
  //  「進化ではないデスパペットと進化ではないアウトレイジを、自分の墓地から召喚してもよい」（不死帝 ブルース）
  s = s.replace(/(^|\n)\s*進化ではない([^、。と]+)と進化ではない([^、。を]+)を、自分の墓地から召喚してもよい。/g, "$1進化ではない$2または$3を自分の墓地から召喚してもよい。");
  // 効果のない行を消す（リンク・合体・龍解の見出し、種族だけの行、カードの種類と種族とパワーの行）
  s = s
    .split("\n")
    .filter((l0) => {
      const l = l0.trim();
      if (!l) return true;
      if (!/。/.test(l) && /⇒/.test(l)) return false; // 「〜がリンク中⇒《〜》」「合体前⇒《〜》、《〜》」
      if (!/。/.test(l) && /^[^\s:。]{0,12}?(?:クリーチャー|エレメント|呪文|タマシード)\s*:\s*[^。]*\d+$/.test(l)) return false; // 「クリーチャー:種族/種族 13000」
      if (/^[ァ-ヶー・]+(?:\s+[ァ-ヶー・]+)+$/.test(l) && !l.split(/\s+/).some((w) => KWW.test(w))) return false; // 「ハンター ガーディアン」（種族だけ）
      if (/^ゴッド\s*:\s*次のいずれかのゴッド・クリーチャーとして召喚する。?$/.test(l)) return false; // リンクしたゴッドの見出し
      // デッキの枚数のルール（デッキ作成の画面の maxCopies で使う：src/cards.jsx）・ゲーム開始時のルール（SoloPlay.jsx の setup）
      if (/^(?:このカード|《[^》]+》)は、?\d+枚(?:より多く|以上)デッキに入れることができる。?$/.test(l)) return false;
      if (/^このカード(?:を|は)デッキに(?:何枚入れてもよい|1枚だけ入れることができる)。?$/.test(l)) return false;
      if (/^「ゲーム開始時にバトルゾーンに存在出来るカード」のルールが適用される。?$/.test(l)) return false;
      if (/^このカードは、?ゲーム開始時の5枚の手札に含める。?$/.test(l)) return false;
      if (/^ゲーム開始時、相手はもう1枚カードを引く。?$/.test(l)) return false; // 《滅亡の起源 零無》（SoloPlay.jsx が名前で処理する）
      return true;
    })
    .join("\n");
  return s;
}

// ---------- 進化 ----------
const ZONE_OF = (name) => (/マナ/.test(name) ? "mana" : /墓地/.test(name) ? "grave" : /手札/.test(name) ? "hand" : /シールド/.test(name) ? "shield" : "battle");
// 進化元の条件の文から「〜をN体自分の墓地から選び、…」などを取り除く
function condOf(body, from) {
  let c = String(body || "");
  if (from === "battle") c = c.replace(/^自分の/, "").replace(/(?:のいずれか)?\s*\d+(?:体|枚).*$|を重ねた上.*$|の上に置.*$/, "");
  else c = c.replace(/^(?:自分の)?/, "").replace(/を\d+(?:体|枚).*$/, "").replace(/\d+(?:体|枚).*$/, "");
  c = c
    .replace(/^コストの合計が\d+以上になるように、/, "")
    .replace(/^(?:自分の)?(?:手札|墓地|マナゾーン|シールドゾーン)(?:にある、?|の)/, "")
    .replace(/、?自分の$/, "")
    .replace(/(?:の)?いずれか$/, "")
    .trim();
  return c;
}
function altsOf(cond) {
  if (!cond || /^(?:自分の)?(?:クリーチャー|カード|シールド)$/.test(cond)) return [];
  const parts = cond.split(/、または|または|、|もしくは/).map((x) => x.trim()).filter(Boolean);
  const last = parts[parts.length - 1] || "";
  const lm = last.match(/^(光|水|闇|火|自然)(の.*)$/);
  return parts.map((p) => parseFilter((lm && /^(光|水|闇|火|自然)$/.test(p) ? p + lm[2] : p).replace(/^自分の/, "")));
}
// evoInfo の前に読む。読めたら { name, from, opt, n, many, cond, alts }、本体に任せるときは null
export function evoA14(card) {
  if (!card || !card.e) return null;
  for (const l of cleanText(card.e).split("\n").map((x) => x.trim())) {
    const m = l.match(/^((?:G-)?[^:−\-()、。]{0,14}?進化[^:−\-()、。]{0,6}?)\s*[:−\-]\s*(.*)$/);
    if (!m) continue;
    const name = m[1];
    const body = m[2];
    if (/S-MAX|オレ|っぽい|デッキ|GR/.test(name)) return null;
    const spell = /呪文進化/.test(name);
    const fixFrom = /^超無限./.test(name) && /マナ|墓地|手札|シールド/.test(name);
    const shield = /^シールド進化/.test(name);
    const dirty = /(?:いずれか|にある、)/.test(body) || (shield && /^自分のシールドを/.test(body));
    if (!spell && !fixFrom && !dirty) return null; // ふつうの書き方は evoInfo の本体で読む
    const from = ZONE_OF(name.replace(/^超無限/, ""));
    const nm = body.match(/(\d+)(?:体|枚|つ)/);
    const many = /超無限/.test(name) || /以上/.test(body);
    const n = nm ? +nm[1] : /GV/.test(name) ? 3 : /V/.test(name) ? 2 : 1;
    if (spell) return { name, from: "grave", opt: false, n, many, cond: "呪文", alts: [parseFilter("呪文")] };
    if (shield) return { name, from: "shield", opt: false, n, many, cond: "シールド", alts: [] };
    const cond = condOf(body, from);
    return { name, from, opt: /NEO/.test(name), n, many, cond, alts: altsOf(cond) };
  }
  return null;
}
// デッキ進化：{ kind: "top"（山札の上からN枚目を表向き。クリーチャーなら重ねる・ちがえば手札に戻す）|"pick"（上からN枚を表向き、その中のクリーチャー1体に重ねる。残りは墓地）|"omg"（シャッフルして1枚目を裏向きのまま重ねる）, n, text }
export function deckEvoA14(card) {
  if (!card || !card.e) return null;
  for (const l of String(card.e).normalize("NFKC").split("\n").map((x) => x.trim())) {
    let m;
    if (/^超無限GR進化\s*[:：−\-―]\s*カード1枚以上を超GRの上から選び/.test(l)) return { kind: "gr", n: 1, text: "超GRの上から1枚以上を裏向きのまま（見ないで）下に重ねる" }; // ガチャレンジ ガチャロボ
    if (/^OMGデッキ進化\s*[:：−\-―]\s*自分の山札をシャッフルし、その1枚目を裏向きのまま/.test(l)) return { kind: "omg", n: 1, text: "山札をシャッフルし、1枚目を裏向きのまま下に重ねる" };
    if ((m = l.match(/^Mデッキ進化\s*[:：−\-―]\s*自分の山札の上から(\d+)枚を表向きにする。その中からクリーチャーを(\d+)体選び/))) return { kind: "pick", n: +m[1], pick: +m[2], text: `山札の上から${m[1]}枚を表向きにし、その中のクリーチャー${m[2]}体に重ねる（残りは墓地）` };
    if ((m = l.match(/^デッキ進化\s*[:：−\-―]\s*自分の山札の上から(\d+)枚目を(?:表向きにする|すべてのプレイヤーに見せる)。そのカードがクリーチャー(?:であれば|なら)、このクリーチャーをその上に重ねつつ/))) // 担当 evozone：自由の目紙は「なら」
      return { kind: "top", n: +m[1], text: "山札の上の1枚を表向きにし、クリーチャーなら重ねて出す（ちがえば手札に戻す）" };
  }
  return null;
}
// 進化して出すときに軽くなるコスト：hostCards（進化元にしたカード）を見て、少なくする数
// 「NEO進化クリーチャーとして召喚する場合、コストを2少なくする」（自分）／「このクリーチャー（タマシード）から進化する〔水の〕クリーチャーのコストを2少なくする」（進化元）
export function evoCostA14(card, hostCards) {
  if (!card || !hostCards || !hostCards.length) return 0;
  let red = 0;
  const t = String(card.e || "").normalize("NFKC");
  const nm = t.match(/(?:^|\n)\s*(?:NEO進化クリーチャーとして召喚する場合|これをNEO進化クリーチャーとして召喚することを選んだなら)、(?:このクリーチャーの召喚)?コストを(\d+)少なくする/);
  if (nm && /NEO/.test(card.t || "")) red += +nm[1];
  for (const h of hostCards) {
    if (!h) continue;
    const he = [h, ...(h.b || [])].map((f) => String((f && f.e) || "").normalize("NFKC")).join("\n");
    for (const m of he.matchAll(/この(?:クリーチャー|タマシード)から進化する(?:([^、。]{1,20}?)の)?(?:進化)?クリーチャーの(?:召喚)?コストを(\d+)少なくする/g)) {
      if (m[1]) {
        const f = parseFilter(m[1] + "のクリーチャー");
        const civ = (f.civ || []).every((v) => String(card.c || "").includes(v) || (card.civ || []).includes(v) || (card.cv || []).includes(v));
        if (!f.loose && f.civ && !civ) continue;
      }
      red += +m[2];
    }
  }
  return red;
}
// 進化して出すときに軽くなるか（進化元を先に選んでもらうか）
export function hasEvoCostA14(card) {
  const t = String((card && card.e) || "").normalize("NFKC");
  return /NEO/.test((card && card.t) || "") && /(?:^|\n)\s*(?:NEO進化クリーチャーとして召喚する場合|これをNEO進化クリーチャーとして召喚することを選んだなら)、(?:このクリーチャーの召喚)?コストを\d+少なくする/.test(t);
}
export function hostEvoCostA14(card) {
  const t = [card, ...((card && card.b) || [])].map((f) => String((f && f.e) || "").normalize("NFKC")).join("\n");
  return /この(?:クリーチャー|タマシード)から進化する[^。]*?コストを\d+少なくする/.test(t);
}

// ---------- 手札から別の方法で使う（シンパシーのなかま） ----------
// 「トリプル・シンパシー：火のドラゴン（〜1体につき3少なくなる。ただし、コストは1より少なくならない）」など
export function altA14(card, lines) {
  const out = [];
  for (const l of lines || []) {
    const m = l.match(/^(トリプル・|ゴージャス・|天才)シンパシー\s*[:：−]\s*([^(（]*)(?:[(（](.*)[)）])?/);
    if (!m) continue;
    const d = m[3] || "";
    const pm = d.match(/(\d+)(?:体|枚)につき(\d+)少なく/);
    const mm = d.match(/コストは(\d+)(以下に|より少なく)/);
    const red = pm ? +pm[2] : m[1] === "トリプル・" ? 3 : 1;
    out.push({ k: "sympathy", name: m[1] + "シンパシー", cond: m[2].trim(), per: pm ? +pm[1] : 1, red, min: mm ? +mm[1] + (mm[2] === "以下に" ? 1 : 0) : 1 });
  }
  return out;
}

// ---------- ゾーンから使う許可 ----------
// selfZoneUse と同じ形 { zones, spell, cost, free, cond, after, text }
export function zoneUseA14(card) {
  if (!card) return [];
  const ZJ = { マナゾーン: "mana", 墓地: "grave" };
  const out = [];
  for (const f of [card, ...(card.b || [])]) {
    if (!f || !f.e) continue;
    for (const l0 of String(f.e).normalize("NFKC").split("\n")) {
      const l = l0.replace(/[（(][^（()）]*[）)]/g, "").trim(); // 「（コストは支払う）」などの注釈は見ない
      let m;
      // 「このクリーチャーは、自分のマナゾーンから召喚してもよい」（無双海王ソウル・ドルフィン）
      if ((m = l.match(/^このクリーチャーは、?自分の(マナゾーン|墓地)から召喚してもよい。?$/))) out.push({ zones: [ZJ[m[1]]], spell: false, cost: null, free: false, cond: "", after: null, text: l });
      // 「このオーラを自分のマナゾーン（墓地）から使ってもよい」
      else if ((m = l.match(/^このオーラを、?自分の(マナゾーン|墓地)から使ってもよい。?$/))) out.push({ zones: [ZJ[m[1]]], spell: false, cost: null, free: false, cond: "", after: null, aura: true, text: l });
      // 「自分の闇のクリーチャーが2体以上あれば、自分の墓地からこのクリーチャーを召喚してもよい」（フェリックス・ミザリィ）
      else if ((m = l.match(/^(?:([^（(:。]+?(?:あれば|なら))、)?自分の(マナゾーン|墓地)からこのクリーチャーを召喚してもよい。?$/))) out.push({ zones: [ZJ[m[2]]], spell: false, cost: null, free: false, cond: m[1] || "", after: null, text: l });
      // 「水晶武装2:自分のマナゾーンに裏向きのカードが2枚以上あれば、このクリーチャーを自分の墓地から召喚してもよい」
      else if ((m = l.match(/^[^:：。]{1,10}[:：]\s*([^（(:。]+?(?:あれば|なら))、このクリーチャーを自分の(マナゾーン|墓地)から召喚してもよい。?$/))) out.push({ zones: [ZJ[m[2]]], spell: false, cost: null, free: false, cond: m[1], after: null, text: l });
      // 「〜あれば、このクリーチャーの召喚コストを7少なくする。さらに、自分の墓地から召喚してもよい」（七王を統べる者 魔王ザダン）
      else if ((m = l.match(/^([^。]+?あれば)、このクリーチャーの召喚コストを\d+少なくする。さらに、自分の(マナゾーン|墓地)から召喚してもよい。?$/))) out.push({ zones: [ZJ[m[2]]], spell: false, cost: null, free: false, cond: m[1], after: null, text: l });
    }
  }
  return out;
}

// ---------- ゲーム開始時 ----------
// 「このカードは、ゲーム開始時の5枚の手札に含める」：はじめの手札に入れる（かわりに引いたカード1枚を山札に戻してシャッフル）（仮）
export function startHandA14(cards, z, shuffle) {
  const want = Object.keys(cards).filter((id) => /このカードは、?ゲーム開始時の5枚の手札に含める/.test(String((cards[id].c && cards[id].c.e) || "").normalize("NFKC")));
  let moved = false;
  for (const id of want) {
    if (z.hand.includes(id)) continue;
    const zk = z.deck.includes(id) ? "deck" : z.shield.includes(id) ? "shield" : null;
    if (!zk) continue;
    const back = z.hand.find((h) => !want.includes(h));
    if (!back) break;
    z[zk] = z[zk].filter((x) => x !== id);
    z.hand = z.hand.map((h) => (h === back ? id : h));
    if (zk === "shield") {
      // シールドから抜いた分は、山札の上から補う
      const top = z.deck.shift();
      if (top) z.shield.push(top);
    }
    z.deck.push(back);
    moved = true;
  }
  if (moved && shuffle) z.deck = shuffle(z.deck);
  return moved;
}

// ---------- セイバー ----------
// 「ウルトラ・セイバー:X」「ウルトラ・セイバー-X」「ウルトラ・セイバーP'S:X」→ { f, leave: true }／「セイバー:X」「セイバーP'S:X」→ { f, leave: false }（破壊される時だけ）
export function saverA14(line) {
  const m = String(line || "").normalize("NFKC").replace(/^\s*SV\s*[−\-―ー]\s*(?=(?:ウルトラ・)?セイバー)/, "").match(/^\s*(ウルトラ・)?セイバー\s*(?:P'S)?\s*[:：\-−―]\s*([^（(」]+)/); // 担当 idle-B：「SV−ウルトラ・セイバー：サバイバー」（宣凶師ラッセルズβ）も
  if (!m) return null;
  const w = m[2].trim().replace(/^(《[^》]+》)と名前にある/, "名前に$1とある"); // 「《ドキンダム》と名前にあるクリーチャー」→「名前に《ドキンダム》とあるクリーチャー」
  const f = /^VIC$/.test(w) ? { type: "クリーチャー", vicOr: Infinity } : parseFilter(w); // 37290：VIC(ビクトリー) は「ビクトリーマークのあるクリーチャー」
  // 読めない条件は、何でも守ってしまわないように使わない（P'S だけのものも）
  if (f.loose && !/^\s*ウルトラ・セイバー\s*[:：]/.test(String(line).normalize("NFKC"))) return null; // もとの「ウルトラ・セイバー:」は今までどおり（任意で選ぶ）
  return { f, leave: !!m[1] };
}

// 進化の仕方を書いた行（進化元を選ぶ画面に、カードの書き方として出す）：「マナ進化:自然のクリーチャーを1体自分のマナゾーンから選び、このクリーチャーをその上に重ねつつ出す」など
export function evoLineA14(card) {
  if (!card || !card.e) return "";
  for (const l of cleanText(card.e).split("\n").map((x) => x.trim())) {
    const m = l.match(/^((?:G-|S-)?[^:−\-―ー()、。]{0,14}?進化(?:GV|V)?)\s*[:−\-―ー]\s*((?:[^。]*?(?:選び、このクリーチャーをその(?:\d+体の)?上に(?:重ね|置き)つつ(?:バトルゾーンに)?出す|の上に(?:重ねつつ(?:バトルゾーンに)?出す|置く)(?:ことができる|てもよい)?)|[^。]{1,40}))。?$/);
    if (m && !/S-MAX|禁断/.test(m[1])) return `${m[1]}：${m[2]}`;
  }
  return "";
}
