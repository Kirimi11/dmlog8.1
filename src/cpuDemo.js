// CPU対戦（実験）：お手本モード。人がCPUのかわりに操作した判断（マナに置いた・使った順番・攻撃・攻撃しない・ブロック）を、
// 場面（sit）とカードの特徴（cardAttrs）つきで覚え（プロフィールの notes.demo）、覚えた例（notes.ex と同じ形。cpuAnswer.js の exFx）にして効かせる。
// ふつうのプレーの記録より強く効く（w が大きい）。理由（ボタン・文）があれば、似たカード・似た場面にも広げる（gen）。
// ここは localStorage を使わない（記録への出し入れは cpu.js の recordDemo・answerDemo）

const short = (n) => `《${String(n || "").split("／")[0]}》`;
export const DEMO_FLAG = "dmlog_cpu_demo";
export const DEMO_W = 2; // お手本の強さ（教えた例は 1）

// ログの1行から、お手本の判断の種類を読む（cpu.js の countLog と同じ書き方）
export function classifyDemo(label) {
  const l = String(label || "");
  let m;
  if ((m = l.match(/^《([^》]+)》を手札からマナゾーンへ/))) return { act: "charge", n: m[1] };
  if ((m = l.match(/^(アタック・チャンス：|S・トリガー：|ニンジャ・ストライク：)?《([^》]+)》を(?:(?:[^《》]|《[^》]*》)*?で)?(?:使う|唱える|コストを支払わずに召喚)/))) return m[1] === "S・トリガー：" ? null : { act: "use", n: m[2] };
  if ((m = l.match(/^《([^》]+)》で相手プレイヤー(?:を攻撃|にとどめ)/))) return { act: "atk", n: m[1], tgt: "pl" };
  if ((m = l.match(/^《([^》]+)》で相手のクリーチャー(?:《([^》]+)》)?を攻撃/))) return { act: "atk", n: m[1], tgt: "cr", tn: m[2] || "" };
  if ((m = l.match(/^《([^》]+)》でブロック/))) return { act: "blk", n: m[1] };
  if ((m = l.match(/^(\d+)ターン目を終了/))) return { act: "end", t: +m[1] };
  return null;
}

// お手本1つ（d）から覚えた例を作る（id は d.id から決める。理由から作った例 d.rex も足す）
// d：{ id, at, t, act, n, card, others: [カードの特徴], seq（このターンにその前に使ったカード。はじめなら ""）, tgt, sit, any（どれでもいい）, rex: [] }
export function demoExOf(d) {
  if (!d || !d.act) return [];
  const sit = d.sit || null;
  const w = DEMO_W * (d.any ? 0.3 : 1);
  const E = (k, e) => ({ id: d.id + ":" + k, at: d.at || 0, demo: d.id, text: "お手本", why: ["demo"], ...(sit ? { sit } : {}), ...e });
  const out = [];
  if (d.act === "charge") {
    out.push(E("c", { act: "charge", v: 1, w, card: d.card || { n: d.n } }));
    // 置かなかったカード：同じカードだけ少し置きにくく（似たカードには広げない）
    [...new Set((d.others || []).map((x) => x && x.n).filter((n) => n && n !== d.n))].slice(0, 6).forEach((n, i) => out.push(E("o" + i, { act: "charge", v: -0.4, w: d.any ? 0.2 : 1, card: { n } })));
  } else if (d.act === "use") out.push(E("u", { act: "use", v: 1, w, card: d.card || { n: d.n }, seq: d.seq == null ? null : d.seq }));
  else if (d.act === "hold") out.push(E("h", { act: "use", v: -1, w: w * 0.4, card: { n: d.n } }));
  else if (d.act === "atk") {
    out.push(E("a", { act: "atk", v: 1, w: w * 0.75 }));
    if (d.tgt === "cr") out.push(E("t", { act: "aim", v: 1, w }));
    else if (sit && sit.oboard) out.push(E("t", { act: "aim", v: -1, w: w * 0.5 }));
  } else if (d.act === "noatk") out.push(E("a", { act: "atk", v: -1, w }));
  else if (d.act === "blk") out.push(E("b", { act: "blk", v: 1, w }));
  else if (d.act === "noblk") out.push(E("b", { act: "blk", v: -1, w }));
  return [...out, ...(d.rex || [])];
}

// 一覧・質問に出す説明
export function demoLabel(d) {
  const t = d.t ? `${d.t}ターン目：` : "";
  const nm = short(d.n);
  const s = d.sit || {};
  const body = {
    charge: `${nm}をマナに置いた${(d.others || []).length ? `（手札：${[...new Set(d.others.map((x) => x.n))].slice(0, 3).map(short).join("")}${d.others.length > 3 ? "…" : ""}）` : ""}`,
    use: `${d.seq ? `${short(d.seq)}のあとに` : "はじめに"}${nm}を使った${s.free != null ? `（${s.free}マナ）` : ""}`,
    hold: `${nm}を使わずに残した`,
    atk: d.tgt === "cr" ? `${nm}で相手のクリーチャー${d.tn ? short(d.tn) : ""}を攻撃した` : `${nm}で相手のシールドを攻撃した${s.oshield != null ? `（相手のシールド${s.oshield}枚）` : ""}`,
    noatk: `攻撃しなかった${s.ready ? `（攻撃できるクリーチャー${s.ready}体）` : ""}`,
    blk: `${nm}でブロックした`,
    noblk: "ブロックせずに受けた",
  }[d.act];
  return t + (body || "");
}

// 理由のボタン（判断の種類ごと）
export const REASON_OPTS = {
  charge: [["civ", "色が必要"], ["nouse", "使わないカード"], ["dup", "同じカードが多い"], ["keep", "ほかは後で使うから残す"], ["any", "どれでもいい"]],
  use: [["early", "早めに出したい"], ["combo", "組み合わせ"], ["counter", "相手への対策"], ["manaAll", "マナを使い切る"]],
  atk: [["lethal", "打点が足りる"], ["noblk", "相手のブロッカーがいない"], ["push", "攻めて押し切る"], ["aimcr", "クリーチャーを倒したい"]],
  noatk: [["def", "守りのため残す"], ["fear", "返り討ちが怖い"], ["wait", "打点がそろうまで待つ"]],
  blk: [["stop", "とどめを防ぐ"], ["survive", "ブロッカーが生き残る"], ["trade", "相打ちでいい"]],
  noblk: [["take", "シールドで受けていい"], ["keepblk", "ブロッカーを残したい"]],
  hold: [["later", "あとで使う"], ["early", "やっぱり早めでいい"]],
};
export const reasonOpts = (act) => (REASON_OPTS[act] || []).map(([k, label]) => ({ k, label }));
export const QUESTION = {
  charge: "どうしてこのカードをマナに置いたの？",
  use: "どうしてこのカードを使ったの？",
  atk: "どうして攻撃したの？",
  noatk: "どうして攻撃しなかったの？",
  blk: "どうしてブロックしたの？",
  noblk: "どうしてブロックしなかったの？",
  hold: "どうしてこのカードを使わなかったの？",
};
// 大事な判断（すぐ聞く）：マナ・はじめに使ったカード・攻撃した/しなかった・ブロック
export const isKeyDecision = (d) => d && (d.act === "charge" || (d.act === "use" && !d.seq) || d.act === "noatk" || d.act === "blk" || d.act === "noblk" || (d.act === "atk" && d.first));

// 理由のボタン k から、覚えた例（rex）・方針（pol）・役わり（roles）と返事の1行（label）を作る。
// sit の盤面（ターン・シールドなど）を条件に使い、「色が必要」などは似たカードに広げる（gen）
export function reasonEffects(d, k) {
  const sit = d.sit || {};
  const card = d.card || { n: d.n };
  const id = d.id + ":r" + k;
  const at = Date.now();
  const rex = [];
  const pol = [];
  const roles = {};
  const R = (sfx, e) => rex.push({ id: id + sfx, at, demo: d.id, text: "お手本の理由", why: [k], w: 1.5, ...e });
  const P = (cond, act) => pol.push({ id: id + ":p" + pol.length, cond, act, text: `お手本の理由：${(REASON_OPTS[d.act] || []).find((x) => x[0] === k)?.[1] || k}`, w: 1, at, demo: d.id });
  const nm = short(d.n);
  const tags = card.tags || [];
  const tagK = ["removal", "draw", "boost", "handes", "blocker", "trigger"].find((t) => tags.includes(t));
  const KN = { removal: "除去カード", draw: "ドローカード", boost: "マナを増やすカード", handes: "ハンデスのカード", blocker: "ブロッカー", trigger: "S・トリガーのカード" };
  let label = "";
  let any = false;
  switch (d.act + ":" + k) {
    case "charge:civ":
      R("", { act: "charge", v: 1, gen: "civNeed", card, sit: { turn: sit.turn } });
      label = `マナにない文明のカードは、早めにマナに置く（${nm}に限らず）`;
      break;
    case "charge:nouse":
      roles[d.n] = "mana";
      R("", { act: "charge", v: 1, card: { ...card, role: "mana" } });
      label = `${nm}はこの対戦では使わないから、マナに置いてよい`;
      break;
    case "charge:dup":
      R("", { act: "charge", v: 1, gen: "dup", card });
      label = `手札で重なっているカードは、マナに置く（${nm}に限らず）`;
      break;
    case "charge:keep": {
      const ks = [...new Set((d.others || []).map((x) => x.n).filter((n) => n && n !== d.n))].slice(0, 4);
      ks.forEach((n, i) => R("k" + i, { act: "charge", v: -1, card: (d.others || []).find((x) => x.n === n) || { n } }));
      label = ks.length ? `${ks.map(short).join("")}は後で使うから、マナに置かずに残す` : `ほかのカードは後で使うから残す`;
      break;
    }
    case "charge:any":
      any = true;
      label = `${d.t || ""}ターン目のマナは、どれを置いてもよかった（今の判断は弱めに覚える）`;
      break;
    case "use:early":
      roles[d.n] = "early";
      R("", { act: "use", v: 1, card: { ...card, role: "early" }, sit: { turn: Math.min(3, sit.turn || 2) } });
      label = `${nm}は早めに出す`;
      break;
    case "use:combo":
      if (d.seq) {
        R("", { act: "use", v: 1, card, seq: d.seq, w: 2 });
        label = `${short(d.seq)}のあとに${nm}を使う（組み合わせ）`;
      } else {
        roles[d.n] = "combo";
        R("", { act: "charge", v: -1, card });
        label = `${nm}は組み合わせのパーツだから、マナに置かずに使う`;
      }
      break;
    case "use:counter":
      if (tagK === "removal") {
        R("", { act: "use", v: 1, gen: "tag:removal", card, cond: [{ k: "oboard", op: ">=", v: 1 }] });
        label = `相手にクリーチャーがいるときは、${nm}などの除去カードを使う`;
      } else if (sit.otype) {
        R("", { act: "use", v: 1, card, cond: [{ k: "otype", op: "has", v: String(sit.otype).split(" ")[0] }] });
        label = `相手が「${String(sit.otype).split(" ")[0]}」なら${nm}を使う`;
      } else {
        R("", { act: "use", v: 1, card, ...(tagK ? { gen: "tag:" + tagK } : {}) });
        label = `${nm}${tagK ? `（${KN[tagK]}）` : ""}は相手への対策に使う`;
      }
      break;
    case "use:manaAll":
      P([], { k: "plan", v: "more" });
      label = "マナはなるべく使い切る（先を考えて使う順番を決める）";
      break;
    case "atk:lethal":
      P([{ k: "lethal", op: "==", v: 1 }], { k: "lethal" });
      label = "打点が足りるときは、とどめを優先して攻撃する";
      break;
    case "atk:noblk":
      P([{ k: "oblk", op: "<=", v: 0 }], { k: "atk", v: "more" });
      label = "相手にブロッカーがいないときは、強気に攻める";
      break;
    case "atk:push":
      P(sit.oshield != null ? [{ k: "oshield", op: "<=", v: Math.max(1, sit.oshield) }] : [], { k: "atk", v: "more" });
      R("", { act: "atk", v: 1, w: 2 });
      label = sit.oshield != null ? `相手のシールドが${Math.max(1, sit.oshield)}枚以下なら、攻めて押し切る` : "攻めて押し切る";
      break;
    case "atk:aimcr":
      R("", { act: "aim", v: 1, w: 2 });
      label = "似た場面では、相手のクリーチャーを倒しにいく";
      break;
    case "noatk:def":
      R("", { act: "atk", v: -1, w: 2 });
      if (sit.shield != null) P([{ k: "shield", op: "<=", v: Math.max(1, sit.shield) }], { k: "keepBlk" });
      label = sit.shield != null ? `自分のシールドが${Math.max(1, sit.shield)}枚以下なら、ブロッカーは攻撃に使わず残す` : "守りのために残す";
      break;
    case "noatk:fear":
      R("", { act: "atk", v: -1, w: 2 });
      P([{ k: "oboard", op: ">=", v: Math.max(1, sit.oboard || 1) }], { k: "atk", v: "less" });
      label = `相手のクリーチャーが${Math.max(1, sit.oboard || 1)}体以上いるときは、攻撃を慎重にする（返り討ちに注意）`;
      break;
    case "noatk:wait":
      P([{ k: "lethal", op: "==", v: 0 }], { k: "extra", n: 1 });
      R("", { act: "atk", v: -1, w: 1.5 });
      label = "打点がそろうまで待ってから、まとめて攻める";
      break;
    case "blk:stop":
      P([{ k: "shield", op: "<=", v: 1 }], { k: "blk", v: "more" });
      label = "シールドが1枚以下なら、ブロックしてとどめを防ぐ";
      break;
    case "blk:survive":
    case "blk:trade":
      R("", { act: "blk", v: 1, w: 2 });
      label = k === "survive" ? "ブロッカーが生き残るなら、ブロックする" : "相打ちでもいいから、ブロックする";
      break;
    case "noblk:take":
      R("", { act: "blk", v: -1, w: 2 });
      label = sit.shield != null ? `シールドが${sit.shield}枚くらいあるなら、ブロックせずに受ける` : "シールドで受ける";
      break;
    case "noblk:keepblk":
      R("", { act: "blk", v: -1, w: 2 });
      label = "ブロッカーは残しておきたいから、ブロックしない";
      break;
    case "hold:later":
      roles[d.n] = roles[d.n] || "fin";
      R("", { act: "use", v: -1, card, sit: { turn: sit.turn || 3 } });
      label = `${nm}はあとで使う`;
      break;
    case "hold:early":
      R("", { act: "use", v: 1, card });
      label = `${nm}は早めに使ってよい`;
      break;
    default:
      break;
  }
  return { rex, pol, roles, label, any };
}
