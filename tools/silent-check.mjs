// 「自動で処理していると思われているのに、実は何もしていない」効果の文をさがす（担当 silent・2026-12-20）
// 使い方：node tools/silent-check.mjs [--deck <DmLog書き出しJSON>] [--cpu <CPU書き出しJSON>] [--all] [--json 出力先] [--list] [--show＝制限の一覧だけ調べる（速い）]
//   しくみ：カードの効果文から1行ずつ消して、読み取りの関数（effects.js と src/fx の (card) を受け取る関数）の結果が
//   変わるかを見る。どれも変わらない行は、どの読み取りも使っていない行。
//   そのうち「手で処理」と知らせる仕組み（a15list・s2/s7/a15 の常在の知らせ）にも入っていないものが「だまって無視」の候補。
//   SoloPlay.jsx がカードの文を直接見て処理しているものもあるので、文の頭（〜時）がソースに書いてあるものは「要確認」に分ける。
//   キーワード（card.a にあるもの）・※殿堂入り・（ ）だけの行は数えない。
import fs from "node:fs";
const R = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const texts = JSON.parse(fs.readFileSync(R + "public/cards-text.json", "utf8"));
const cards = JSON.parse(fs.readFileSync(R + "public/cards.json", "utf8"));
const byName = new Map((Array.isArray(cards) ? cards : Object.values(cards)).map((x) => [x.n, x]));
const { A15_LIST } = await import(R + "src/fx/a15list.js");
const { s7Notes } = await import(R + "src/fx/s7.js");
const { restrictNotesS2 } = await import(R + "src/fx/s2.js");
const { boardNotesA15 } = await import(R + "src/fx/a15.js");
const EF = await import(R + "src/effects.js");
const { shieldBans } = await import(R + "src/fx/statban.js");
const { newBanS2 } = await import(R + "src/fx/s2.js");
const { s7CondAll } = await import(R + "src/fx/s7.js");
// SoloPlay の condRules と同じ：条件を盤面から調べられるか（見本の盤面で true/false が出るか）
const DUMMY_V = { battle: [], mana: [], grave: [], shieldN: 0, oppShieldN: 0, hand: 0, oppBattle: [], self: null };
const condReadable = (t, cond) => {
  if (!t.startsWith(cond)) return null;
  const k = t.indexOf("、", cond.length);
  if (k < 0) return null;
  const full = t.slice(0, k).replace(/^革命\d+[−\-―]/, "");
  if (/^(自分|相手)のターン中$|^自分のシールドが0(?:枚|つ)なら$/.test(full)) return t.slice(k + 1);
  try { return s7CondAll(full, DUMMY_V) != null ? t.slice(k + 1) : null; } catch { return null; }
};
// 文をそのまま返すだけの関数（どの行を消しても結果が変わる）・解析用の関数は除く
const ECHO = /^(?:fxaDyn|brkSolo|abyssRushMark|markNoAtk|powerTextH5|powerAfterNegInfH6|jagaistExact|jagaistMekRest|jagaistWhat|qa4TapView|postQa\d|cardTextOf|evoRelaxS1|ocastStep|battleFace|sents\w*|ownInfoC|trigZone|cleanText\w*|norm\w*)$/;
const mods = [R + "src/effects.js", ...fs.readdirSync(R + "src/fx").filter((f) => f.endsWith(".js")).map((f) => R + "src/fx/" + f)];
const fns = [];
for (const m of mods) {
  const M = await import(m);
  for (const [k, v] of Object.entries(M)) if (typeof v === "function" && v.length >= 1 && v.length <= 2 && !ECHO.test(k)) fns.push([k, v]);
}
// 受け取ったカードをそのまま返す関数（どの行を消しても変わる）も除く：見本のカードで、結果に効果文がまるごと入るもの
{
  const probe = { n: "見本", t: "クリーチャー", k: "3", c: ["火"], e: "このクリーチャーが出た時、カードを1枚引く。\nスピードアタッカー\n相手のターン中、相手は呪文を唱えられない。" };
  for (let i = fns.length - 1; i >= 0; i--) {
    let r;
    try { r = JSON.stringify(fns[i][1](probe)); } catch { r = ""; }
    if (r && r.includes("カードを1枚引く。\\nスピードアタッカー")) fns.splice(i, 1);
  }
}
const MODES = [...new Set([...(typeof EF.trigKindsS1 === "function" ? EF.trigKindsS1() : []), "creature", "attack", "leave", "destroy", "start", "end", "spell", "strig", "tapped", "oppenter"])];
const ser = (r) => { try { return JSON.stringify(r, (k, v) => (typeof v === "function" ? 0 : v instanceof Set ? [...v] : v)); } catch { return "X"; } };
const sig = (card) => fns.map(([k, f]) => { let r; try { r = k === "effectsOf" ? MODES.map((m) => f(card, m)) : f(card); } catch { r = "ERR"; } return String(ser(r)).replace(/"(?:g|gl|gid|uid)":\d+/g, ""); });
const SRC = [R + "src/SoloPlay.jsx", ...mods].map((f) => fs.readFileSync(f, "utf8").normalize("NFKC")).join("\n");
const nk = (s) => String(s || "").normalize("NFKC").replace(/\s+/g, "");
const noteOf = (card) => new Set([...(A15_LIST[card.n] || []), ...(() => { try { return [...s7Notes(card), ...restrictNotesS2(card), ...boardNotesA15(card)]; } catch { return []; } })()].map(nk));
// 文の頭：「〜時、」「〜たび、」「〜はじめに、」「〜終わりに、」まで。主語の「このクリーチャーが」などは除く
const headOf = (l) => {
  const t = nk(l).replace(/[（(][^（）()]*[）)]/g, "");
  const lb = t.match(/^[<＜]?([^：:<>＜＞、。\[]{2,12})[>＞]?(?:[：:]|\[)/) || t.match(/^(?:[（(][^）)]*[）)])?[^：:、。]{0,6}[：:]([^：:、。]{2,12})[：:]/);
  if (lb) return lb[1];
  const kw = t.match(/(?:かわりに[^、。]{2,8}|可能なら[^、。]{2,12}|含まれるカードが|シールドゾーン(?:を離れた|に置かれた)時)/);
  if (kw) return kw[0];
  const m = t.match(/^(.*?(?:時|たび|はじめに|終わりに|開始時)、)/);
  const h = (m ? m[1] : t.slice(-14)).replace(/^(?:この(?:クリーチャー|G城|タマシード|カード|呪文|オーラ|クロスギア)(?:が|は))/, "").replace(/、$/, "");
  return h;
};
const pick = [];
const D = opt("--deck");
const C = opt("--cpu");
if (D) JSON.parse(fs.readFileSync(D, "utf8")).deckLists?.forEach((dl) => (dl.cards || []).forEach((c) => texts[c.n] && pick.push(c.n)));
if (C) for (const m of fs.readFileSync(C, "utf8").matchAll(/《([^》]+)》/g)) texts[m[1]] && pick.push(m[1]);
const names = args.includes("--all") || !pick.length ? Object.keys(texts) : [...new Set(pick)];
const silent = [];
const maybe = [];
const showOnly = []; // 制限として読めて一覧に出るが、実際の行動では止めていない（restrictRules が読めない・条件つき）
const t0 = Date.now();
for (const n of names) {
  const base = byName.get(n) || {};
  const e = (texts[n] || [""])[0];
  const card = { ...base, n, t: base.t || "クリーチャー", e };
  const lines = e.split("\n");
  const kws = new Set((base.a || []).map(nk));
  let b0 = null, notes = null;
  try {
    for (const r0 of EF.playerRestrictions(card)) {
      if (/無視して|エグザイル/.test(r0.text)) continue; // 制限ではなく「無視する」効果・エグザイルの名前の制限（a20 の exileBlocked が止める）
      const r = /^これが進化クリーチャー$/.test(r0.cond || "") ? { ...r0, text: r0.text.replace(/^これが進化クリーチャーなら、/, "") } : r0;
      const sb = shieldBans(card).some((x) => r.text.includes(x.text) || x.text.includes(r.text));
      const nb = /出たターン/.test(r.text) && newBanS2({ n: "x", e: r.text + "。" }, { t: "進化クリーチャー", r: [], c: [] }, null, "opp");
      // 中途半端の点検：SoloPlay の restrictionsOf と同じく、「このクリーチャーがタップしていれば」はカードのタップで決める・playerGuards で守るもの（攻撃されない）は止めている
      const tapC = /^このクリーチャーが(?:タップ(?:し|され)てい(?:れば|なければ)|アンタップしていれば)$/.test(r.cond || "");
      const body = tapC ? r.text.replace(/^[^、]*、/, "") : r.cond && !/^これが進化クリーチャー$/.test(r.cond) ? condReadable(r.text, r.cond) : r.text;
      const gd = (() => { try { return EF.playerGuards(card).some((g) => g.text.replace(/\s+/g, "").replace(/。$/, "") === r.text.replace(/\s+/g, "")); } catch { return false; } })();
      const enforced = sb || nb || gd || (body != null && EF.restrictRules(body).length > 0);
      if (!enforced) showOnly.push([n, r.text + (r.cond ? `（条件：${r.cond}）` : "")]);
    }
  } catch {}
  for (let i = 0; i < (args.includes("--show") ? 0 : lines.length); i++) {
    const l = lines[i].trim();
    const k = nk(l).replace(/[（(].*$/, "");
    if (!l || l.length < 4 || /⇒《|^バトル中、このクリーチャーのパワーを\+\d+する。?$|^[A-Z]・ソウル$|^パワーアタッカー|^無月の大罪|^解除$|^ノー・チョイス$/.test(l) || /^[（(].*[)）]$/.test(l) || (l.match(/[A-Za-z]/g) || []).length > l.length / 3 || /^※/.test(l) || kws.has(k) || [...kws].some((w) => k.startsWith(w) && k.length <= w.length + 8)) continue;
    b0 = b0 || sig(card);
    const s2 = sig({ ...card, e: lines.filter((_, j) => j !== i).join("\n") });
    if (s2.some((x, j) => x !== b0[j])) continue;
    notes = notes || noteOf(card);
    const kk = nk(l);
    if ([...notes].some((x) => x && (kk.includes(x) || x.includes(kk.slice(0, 20))))) continue; // 「手で処理」と知らせている
    const h = headOf(l);
    (h.length >= 3 && SRC.includes(h) ? maybe : silent).push([n, l]);
  }
}
const cnt = (a) => new Set(a.map((x) => x[0])).size;
console.log(`見たカード ${names.length}枚（${Math.round((Date.now() - t0) / 1000)}秒）`);
console.log(`制限の一覧に出るが止めていない：${showOnly.length}行（${cnt(showOnly)}枚）`);
console.log(`だまって無視の候補：${silent.length}行（${cnt(silent)}枚）／ソースに頭がある要確認：${maybe.length}行（${cnt(maybe)}枚）`);
if (args.includes("--list")) {
  console.log("── 制限の一覧に出るが止めていない");
  showOnly.forEach(([n, l]) => console.log(`${n}｜${l.slice(0, 120)}`));
  console.log("── だまって無視の候補");
  silent.forEach(([n, l]) => console.log(`${n}｜${l.slice(0, 120)}`));
  console.log("── 要確認");
  maybe.forEach(([n, l]) => console.log(`${n}｜${l.slice(0, 120)}`));
}
const J = opt("--json");
if (J) fs.writeFileSync(J, JSON.stringify({ silent, maybe, showOnly }));
