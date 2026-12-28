// 担当 常在2：「相手の呪文の効果またはクリーチャーの能力によって、自分の手札は捨てられない」（相手の効果で手札を捨てさせられない）
const nk = (s) => String(s || "").normalize("NFKC").replace(/\([^()]*\)|（[^（）]*）/g, "");
const RX = [
  /^相手の、?(?:呪文の効果|呪文|クリーチャーの能力|カードの効果)(?:(?:または|や)、?(?:相手の)?(?:呪文の効果|呪文|クリーチャーの能力))?(?:によって|で)、?自分の手札は捨てられない$/,
  /^自分の手札は、?相手の(?:呪文の効果|呪文|クリーチャーの能力|カードの効果)(?:(?:または|や)(?:相手の)?(?:呪文の効果|呪文|クリーチャーの能力))?(?:によって|で)捨てられない$/,
];
export function handNoDiscard(card) {
  if (!card || !card.e) return false;
  return nk(card.e).split("\n").some((l) => l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。").some((s) => RX.some((r) => r.test(s))));
}
// 担当 常在2：「自分は「S・トリガー」能力を使えない」（me）・「相手は「S・トリガー」能力を使えない」（opp）・「相手はS能力を使えない」（opp・S能力すべて）
//   → [{ who: "me"|"opp"|"both", all（S能力すべて） }]
export function strigBans(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const m = s.match(/^(自分|相手|誰も|各プレイヤー)は?、?(「S・トリガー」(?:能力)?|S能力)を使(?:え|うことはでき|うことができ)ない$/);
      if (m) out.push({ who: m[1] === "自分" ? "me" : m[1] === "相手" ? "opp" : "both", all: m[2] === "S能力" });
      // 常在2：「このクリーチャーがタップされている時、相手は呪文の「S・トリガー」能力を使えない」（瞬封の使徒サグラダ・ファミリア）
      // 431：「このクリーチャーがバトルゾーンにある間、」「このクリーチャーがタップしていれば、」「相手のシールドがN枚以上の時、」・文明・クリーチャーだけ（呪紋の化身・バイラス・カースド・式神シシマイ・ギガボルバ・ヤミノリミット）
      const x = s.match(/^(?:このクリーチャーがバトルゾーンにある間、)?(このクリーチャーがタップしていれば、)?(?:相手のシールドが(\d+)(?:枚|つ)以上の時、)?(自分|相手|誰も)は?、?(?:自分自身の|自身の)?(?:(光|水|闇|火|自然)のカードの|(クリーチャー)の)?「S・トリガー」(?:能力)?を使(?:え|うことはでき|うことができ)ない$/);
      if (x && !m && (x[1] || x[2] || x[4] || x[5] || /^このクリーチャーがバトルゾーンにある間、/.test(s))) out.push({ who: x[3] === "自分" ? "me" : x[3] === "相手" ? "opp" : "both", all: false, ...(x[1] ? { tapped: true } : {}), ...(x[2] ? { shMin: +x[2] } : {}), ...(x[4] ? { civ: x[4] } : {}), ...(x[5] ? { cre: true } : {}) });
      const t = s.match(/^このクリーチャーがタップされている時、(自分|相手)は呪文の「S・トリガー」(?:能力)?を使えない$/);
      if (t) out.push({ who: t[1] === "自分" ? "me" : "opp", all: false, tapped: true, spell: true });
      // 中途半端の点検 28：「自分の光ではないカードの「S・トリガー」は使えない」（赤攻銀 アサラーム）
      // 並列 G：「相手は、自身のシールドゾーンにある表向きのカードを手札に加える時、その「S・トリガー」を使えない」（聖板龍 ジークシュトルツ）
      if (/^相手は、?自身のシールドゾーンにある表向きのカードを手札に加える時、その「S・トリガー」(?:能力)?を使えない$/.test(s)) out.push({ who: "opp", all: false, faceUp: true });
      const nc = s.match(/^自分の(光|水|闇|火|自然)ではないカードの「S・トリガー」は使えない$/);
      if (nc) out.push({ who: "me", all: false, notCiv: nc[1] });
    }
  return out;
}
// 担当 常在2：「カードは墓地を離れない」「相手の墓地にあるカードは、墓地を離れない」「カードは相手の墓地またはマナゾーンを離れない」など
//   → [{ who: "all"|"opp"|"me"（書いた人から見て、だれのゾーンか）, zones: ["grave"|"mana"] }]
const ZN = { 墓地: "grave", マナゾーン: "mana" };
export function zoneLocks(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l of nk(card.e).split("\n"))
    for (const s0 of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const s = s0.replace(/、呪文は.*$/, "").replace(/離れず$/, "離れない");
      let m = s.match(/^(?:(相手|自分)の(?:墓地にある)?)?カードは、?(?:(相手|自分)の)?((?:墓地|マナゾーン)(?:または(?:墓地|マナゾーン))?)を離れない$/);
      if (!m) continue;
      const who = m[1] || m[2] ? ((m[1] || m[2]) === "相手" ? "opp" : "me") : "all";
      out.push({ who, zones: m[3].split("または").map((z) => ZN[z]) });
    }
  return out;
}
// 担当 常在2：攻撃先の決まり（「このクリーチャーは光以外のクリーチャーを攻撃できない」→ only「光のクリーチャー」・「このクリーチャーが攻撃する時、可能なら相手プレイヤーを攻撃する」→ mustPlayer）
export function atkTgtRule(card) {
  if (!card || !card.e) return null;
  let out = null;
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      let m;
      if ((m = s.match(/^このクリーチャーは、?((?:光|水|闇|火|自然))以外のクリーチャーを攻撃(?:でき|することはでき|することができ)ない$/))) out = { ...out, only: m[1] + "のクリーチャー" };
      else if (/^このクリーチャーが攻撃する時、可能(?:なら|であれば)相手プレイヤーを攻撃する$/.test(s)) out = { ...out, mustPlayer: true };
      else if ((m = s.match(/^このクリーチャーが攻撃する時、可能(?:なら|であれば)パワー(\d+)以下のクリーチャーを攻撃する$/))) out = { ...out, mustCrPmax: +m[1] }; // 担当 常在2：ホンヤクツーヤク
    }
  return out;
}
// 担当 常在2：「このクリーチャーはシールドをブレイクできない」「シールドを1つもブレイクしない」→ true（ブレイクの数を0に）
export function noBreak(card) {
  if (!card || !card.e) return false;
  if (/その後、このクリーチャーは(?:そのシールド|それ)をブレイクする|それ以外のカードを、?持ち主の手札に加える/.test(nk(card.e)) || brkStrigOnly(card)) return false; // 12-28：神青輝 P・サファイア（S・トリガーを持つカードは手札へ、残りは墓地へ。前はシールドに何も起きなかった）
  // // 全カード点検 fb：ガイアール・ベイビー・ガイアール・ゼロ・ハカイ・デストロイヤー（見せたあとでブレイクする。前は1枚もブレイクしなかった）
  return nk(card.e).split("\n").some((l) => l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。").some((s) => /^このクリーチャーが相手のシールドをブレイクする時、相手は(?:かわりにそのシールドをすべてのプレイヤーに|そのシールドを手札に加えるかわりに)見せる$/.test(s) /* 289・327：陽炎の守護者ブルー・メルキス：ガイアール・ゼロ（見せるだけでブレイクしない） */ || /^このクリーチャーは、?シールドを(?:ブレイクできない|ブレイクすることができない|(?:1|ひと)つもブレイクしない)$/.test(s)));
}

// 担当 常在2：「相手のターン中、相手が自身の手札以外から自身のマナゾーンにカードを置く時、かわりに墓地に置く」（星空に浮かぶニンギョ）
//   manaRedirect(card) → [{ who: "opp" | "me", turn: "owner" | null, notHand, to }]（who＝影響を受けるプレイヤー：カードの持ち主から見て）
export function manaRedirect(card) {
  if (!card || !card.e) return [];
  const out = [];
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const m = s.match(/^(?:(相手|自分)のターン中、)?(相手|自分)が(?:自身の)?(手札以外から)?(?:自身の)?マナゾーンにカードを置く時、かわりに(?:持ち主の)?(墓地|山札の下|手札)に置く$/);
      if (!m) continue;
      out.push({ who: m[2] === "相手" ? "opp" : "me", turn: m[1] ? (m[1] === m[2] ? "owner" : "other") : null, notHand: !!m[3], to: { 墓地: "grave", 山札の下: "deckbottom", 手札: "hand" }[m[4]] });
    }
  return out;
}

// 担当 常在2：「相手のクリーチャーがこのクリーチャーとのバトルによって破壊される時、墓地に置くかわりに持ち主のマナゾーンに置く」（はさ目姉）など
//   battleLoseTo(card) → "mana" | "deckbottom" | "tap" | null（相手のクリーチャーがこのクリーチャーとのバトルに負けた時の行き先）
export function battleLoseTo(card) {
  if (!card || !card.e) return null;
  { const am = nk(card.e).replace(/\s+/g, "").match(/このクリーチャーがシールドをブレイクする時またはバトルに勝つ時、かわりに相手の山札の上から(\d+)枚を、?(?:持ち主の)?墓地に置く/); if (am) return `mill:${am[1]}`; } // 529：先導のクリス アジャリ（負けたクリーチャーは破壊されず、かわりに山札を削る）
  if (/このクリーチャーとのバトルによって相手クリーチャーが破壊される時、かわりに自分はジャイアント・メクレイド8してもよい/.test(nk(card.e).replace(/\s+/g, ""))) return "mek8"; // 続き17：振舞の超人（いつも使う（仮））
  if (/クリーチャーが、?このクリーチャーとのバトルに負けて破壊される時、そのクリーチャーを墓地に置くかわりに持ち主の手札に戻してもよい/.test(nk(card.e).replace(/\s+/g, ""))) return "mek8h"; // 続き6：無敵巨兵パラディーンS（負けたクリーチャーに破壊された時の能力があれば手札へ：SoloPlay の handMayGo）
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const m = s.match(/^相手のクリーチャーがこのクリーチャーと(?:の)?バトル(?:によって|で|して)破壊される時、(?:相手は)?(?:そのクリーチャーを(?:自身の|持ち主の)?墓地に置くかわりに(?:持ち主の)?(マナゾーン|山札の一番下)に置く|破壊するかわりにタップする)$/);
      if (m) return m[1] === "マナゾーン" ? "mana" : m[1] ? "deckbottom" : "tap";
    }
  return null;
}

// 担当 常在2：「このクリーチャーがシールドをブレイクする時、かわりに相手の山札の上からN枚を墓地に置く」（S級宇宙 アダムスキー）→ N（なければ 0）
export function brkMill(card) {
  if (!card || !card.e) return 0;
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const m = s.match(/^このクリーチャーがシールドをブレイクする時(?:またはバトルに勝つ時)?、かわりに相手の山札の上から(\d+)枚を、?(?:持ち主の)?墓地に置く$/);
      if (m) return +m[1];
    }
  return 0;
}

// 担当 常在2：「このクリーチャーが相手のシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに見せる。相手はその中から、「S・トリガー」を持つカードをすべて自身の手札に加え、その後、残りを墓地に置く」（神青輝 P・サファイア）
export function brkStrigOnly(card) {
  if (!card || !card.e) return false;
  return /このクリーチャーが相手のシールドをブレイクする時、相手はそのシールドを手札に加えるかわりに見せる。相手はその中から、「S・トリガー」を持つカードをすべて自身の手札に加え、その後、残りを墓地に置く/.test(nk(card.e).replace(/\s+/g, ""));
}

// 担当 常在2：「いずれかのプレイヤーの山札から、手札以外のゾーンにカードが置かれる時、かわりに〜」（カレイコの黒像・キクチ師範代・DG 〜裁キノ刻〜）
//   deckRedirect(card) → { zones: null（手札以外すべて）| ["battle","mana"], to: "grave" | "shuffle" | "deckbottom" } | null
export function deckRedirect(card) {
  if (!card || !card.e) return null;
  for (const l of nk(card.e).split("\n"))
    for (const s of l.replace(/^\s*[■●]\s*/, "").replace(/\s+/g, "").split("。")) {
      const m = s.match(/^(いずれかのプレイヤー|相手)の山札から、?(手札以外のゾーン|バトルゾーンまたはマナゾーン)にカードが置かれる時、かわりに(?:そのプレイヤーは)?そのカードを(墓地に置く|山札に加えてシャッフルする|(?:自身|持ち主)の山札の(?:一番)?下に置く)$/);
      if (m) return { who: m[1] === "相手" ? "opp" : "all", zones: /手札以外/.test(m[2]) ? null : ["battle", "mana"], to: /墓地/.test(m[3]) ? "grave" : /シャッフル/.test(m[3]) ? "shuffle" : "deckbottom" };
    }
  return null;
}
