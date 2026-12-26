// 12-26：選んだモード・宣言した数字や種族などを、相手にも見せる
// 選んだ人の記録（ログ）に「選択：《カード》【種類】文×2 ／ 文」を1行足し、相手の画面はその行を見つけて大きく出す。
// 記録に残るので、ログ・リプレイ・CPUとの対戦も同じ形で見られる。公開されていないカードの名前は入れない
const KIND = "効果|数字|種族|文明|カード名|プレイヤー";
const HEAD = new RegExp(`^選択：《(.+?)》【(${KIND})】([\\s\\S]+)$`);
export const pickLabel = (name, kind, items) => `選択：《${name || "効果"}》【${kind}】${items.map((x) => `${String(x.t).replace(/\s*\n\s*/g, " ").replace(/ ／ /g, "／")}${x.c > 1 ? `×${x.c}` : ""}`).join(" ／ ")}`;
export const pickOf = (l) => { const m = String(l || "").match(HEAD); return m ? { n: m[1], kind: m[2], items: m[3].split(" ／ ").map((t) => { const q = t.match(/^([\s\S]*?)×(\d+)$/); return q ? { t: q[1], c: +q[2] } : { t, c: 1 }; }) } : null; };
export const PICK_TITLE = { 効果: "選んだ効果", 数字: "宣言した数字", 種族: "選んだ種族", 文明: "選んだ文明", カード名: "選んだカード名", プレイヤー: "選んだプレイヤー" };
// 見せる側（相手）から見た言い方。効果の文はカードに書いてあるまま
export const pickSay = (p, x) => (p.kind === "プレイヤー" ? (/^自分/.test(x.t) ? "相手自身" : "あなた") : x.t);

// 出すかどうか：カードに書いてある選択だけ。置き換えをするか・どちらの面で使うかなど、別の知らせがある物や処理の確認は出さない
const QUIET = /かわりに|かわりにする|ガチャの結果|使い方を選ぶ|どちら側を|どちらの面|どこへ置くか|封印|出し直すか|クロスするか|もう1度使うか|コストを支払わずに使うか|裏返しますか|答えを選ぶ|選んだのはどちら|破壊せずに見逃す/;
const CARD = /(?:次の(?:うち|中|能力|いずれか)|いずれか(?:1つ|ひとつ))[^。]*(?:選|使)/; // カードに書いてある「次の中から〜」
const NOPE = /^(?:使わない|しない|選ばない|いいえ|そのまま|出さない|唱えない|置かない|入れ替えない|戻さない|いまは使わない)/;
const kindOf = (x) => { const s = `${x.text || ""}`; return (x.options || []).some((o) => o.steps && o.steps[0] && o.steps[0].op === "declName") ? "カード名" : /種族を(?:1つ|ひとつ)?選/.test(s) ? "種族" : /文明を(?:1つ|ひとつ)?選/.test(s) ? "文明" : /数字を|奇数か偶数/.test(s) ? "数字" : /^プレイヤーを/.test(s) ? "プレイヤー" : "効果"; };
// x：選択の手順、sel：選んだ番号（同じ番号が2つ＝2回）、pub：名前が公開されているカードか
export function pickTell(name, x, sel, pub) {
  if (!x || x.k !== "modes" || x.face || x.ynq || x.dokkoi != null || !(x.options || []).length || !(sel || []).length || (QUIET.test(x.text || "") && !CARD.test(x.text || ""))) return "";
  const kind = kindOf(x), m = new Map();
  sel.forEach((i) => x.options[i] && m.set(i, (m.get(i) || 0) + 1));
  if (x.options.length < 2 && kind === "効果" && !x.rep) return "";
  const items = [...m].sort((a, b) => a[0] - b[0]).map(([i, c]) => ({ t: String(x.options[i].text || `効果${i + 1}`).replace(/【[A-Z0-9:]+】/g, "").trim(), c })).filter((y) => y.t && !NOPE.test(y.t));
  if (kind !== "カード名") items.forEach((y) => (y.t = y.t.replace(/《([^》]+)》/g, (a, n) => (pub(n) ? a : "カード"))));
  return items.length ? pickLabel(name, kind, items) : "";
}
// 進めた手順（ins）から、選んだ番号を読む（まとめて・自動で進めた時は、選んだ印が残っていない）
export function pickSel(x, sel, ins) {
  const op = x.options || [], len = (l) => l.reduce((a, i) => a + ((op[i] && op[i].steps) || []).length, 0);
  if (sel && sel.length && sel.every((i) => op[i]) && len(sel) === ins.length) return sel;
  const key = (y) => JSON.stringify({ ...y, src: null }), out = []; let p = 0;
  for (let i = 0; i < op.length && p < ins.length; i++) { const s = (op[i].steps || []).map(key); while (s.length && s.every((k, j) => ins[p + j] && key(ins[p + j]) === k)) (out.push(i), (p += s.length)); }
  return p === ins.length ? out : [];
}
