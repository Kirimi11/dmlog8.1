// 人どうしの対戦を、画面2つ（縦と横）で始めから決着まで通す（12-25・公開の前に毎回）
//   npx vite build のあと：node tools/pvp/run.mjs [--a レッドゾーン] [--b ジョーカーズ] [--seed 1] [--sec 240] [--shot フォルダ] [--dir 1：2人とも、端末の向きと違う配置に回して遊ぶ]
//   ブラウザ：playwright と @sparticuz/chromium（入れた場所を PW=/tmp/pw のように渡す。リポジトリには入れない）
//   --old /tmp/old/dist：B だけ前の版の画面にする（部屋のサーバーは今の版）
//   --watch 1：3つ目の画面で観戦する（途中から入る・2人が許可・読み直して戻る・決着・もう一戦・止める）
// 見る所：①合言葉で2人がつながる ②番が片方だけに回る ③お互いの盤面の枚数が、本人の画面・送った内容・相手の画面で同じ ④電波が3秒切れても続く ⑤勝ちと負けが1人ずつ ⑥エラー・止まりなし
// 部屋はこの機械のメモリの中だけ（lib.mjs）。本番の部屋・サーバーには触らない
import fs from "node:fs"; import path from "node:path";
import { serve, browser, person, ROOT } from "./lib.mjs";
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const seed = +arg("seed", 1), LIM = +arg("sec", 240) * 1000, SHOT = arg("shot", "");
const decks = JSON.parse(fs.readFileSync(path.join(ROOT, "tools/headless/bench-decks.json"), "utf8")).decks, deck = (n) => decks.find((d) => d.name.includes(n)) || (() => { throw new Error("デッキがない：" + n); })();
if (!fs.existsSync(path.join(ROOT, "dist/index.html"))) { console.log("先に npx vite build"); process.exit(2); }
let ng = 0; const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const OLD = arg("old", ""), S = await serve(), S2 = OLD ? await serve({ dist: OLD }) : S, br = await browser(), t0 = Date.now(), sec = () => ((Date.now() - t0) / 1000).toFixed(0);
const [A, B] = await Promise.all([person(br, S.url, { name: "A", deck: deck(arg("a", "レッドゾーン")), w: 440, h: 956, seed, dir: arg("dir", "") && "yoko" }), person(br, S2.url, { name: "B", deck: deck(arg("b", "ジョーカーズ")), w: 956, h: 440, seed: seed + 1000, dir: arg("dir", "") && "tate" })]);
// 押せるボタンの一覧（番号と名前）
const btns = (p) => p.g.evaluate(() => [...document.querySelectorAll("button")].map((b, i) => [i, (b.getAttribute("aria-label") || b.innerText).replace(/\s+/g, " ").trim().slice(0, 60), b]).filter(([, , b]) => b.offsetWidth && !b.disabled).map(([i, n]) => [i, n]));
const press = (p, i) => p.g.evaluate((i) => { const b = document.querySelectorAll("button")[i]; if (b) b.click(); }, i);
const enter = async (p) => {
  const g = p.g;
  await g.locator("button", { hasText: /^デッキ$/ }).last().click(); await g.waitForTimeout(500);
  await g.locator("text=人と対戦").first().click(); await g.waitForTimeout(800);
  await g.locator('input[placeholder^="合言葉"]').first().fill("jidou-test-" + seed); await g.locator("button", { hasText: /^デッキを選ぶ/ }).click(); await g.waitForTimeout(800);
  await g.locator("button", { hasText: /このデッキで対戦する/ }).first().click(); await g.waitForTimeout(1500);
};
await enter(A); await enter(B);
// 本人の画面の枚数と、相手側に見えている枚数
const see = (p) => p.g.evaluate(() => {
  const q = (s) => document.querySelector(s), n = (z) => document.querySelectorAll(`[data-zone="${z}"] [data-cid]`).length, num = (e, re) => { const m = e && e.innerText.replace(/\s+/g, " ").match(re); return m ? +m[1] : null; };
  const bd = !!q('[data-zone="battle"]'); // 待合画面には盤面がない（12-28）ので、その間は比べない
  const me = { hand: bd ? n("hand") : null, battle: bd ? n("battle") : null, deck: num(q('[data-zone="deck"]'), /山札 ?(\d+)/), grave: num(q('[data-zone="grave"]'), /墓地 ?(\d+)/), mana: num(q('[data-zone="mana"]'), /\d+ ?\/ ?(\d+)/), shield: num(q('[data-zone="shield"]'), /シールド ?(\d+)|(\d+)/) };
  const all = [...document.querySelectorAll("div,button,span")].filter((e) => e.offsetWidth && !e.closest('[data-zone]:not([data-zone="opp"])')).map((e) => ({ y: ((r, k) => (k === "1" ? -r.right : k === "-1" ? r.left : r.top))(e.getBoundingClientRect(), document.getElementById("root").dataset.rot), t: e.innerText ? e.innerText.replace(/\s+/g, " ").trim() : "" })).filter((x) => x.t.length < 40).sort((a, b) => a.y - b.y);
  const top = (re) => { for (const x of all) { const m = x.t.match(re); if (m) return +m[1]; } return null; };
  const opp = { hand: top(/^手札 ?(\d+)$/), battle: document.querySelectorAll('[data-zone="opp"] .dmCard[data-oppc], [data-zone="opp"] [data-oppc]').length, deck: top(/^山札 ?(\d+)$/), grave: top(/^墓地 ?(\d+)$/), mana: top(/^マナ ?\d+ ?\/ ?(\d+)/), shield: top(/^シールド ?(\d+)( \d+)?$/) };
  const T = document.body.innerText;
  return { me, opp, turn: (T.match(/(\d+)ターン目/) || [])[1] || "", mine: [...document.querySelectorAll("button")].some((b) => b.innerText.trim() === "ターン終了" && !b.disabled), end: ((r) => (!r ? "" : +r[1] ? "勝ち" : +r[2] ? "負け" : ""))(T.match(/この部屋の戦績\s*(\d+)勝(\d+)敗/)) };
});
const snaps = (seat) => [...globalThis.__dmlogRooms].flatMap(([k, v]) => (k.endsWith(":seats") ? Object.keys(v).filter((f) => f.startsWith("s:" + seat)).map((f) => JSON.parse(v[f])) : k.includes(":snap:" + seat) ? [JSON.parse(v)] : []));
const snapOf = (seat) => { for (const s of snaps(seat)) { const L = (x) => (Array.isArray(x) ? x.length : x); return { hand: L(s.hand), battle: L(s.battle), deck: L(s.deck), grave: L(s.grave), mana: L(s.mana), shield: L(s.shield) }; } return null; };
// 12-25：相手に知らせる「今していること」の印（zoneView.js の DOING の物だけか）と、相手の画面に出た字
const doing = new Set(), doSaid = new Set();
const seeDoing = async (ps) => { for (const s of snaps("")) if (s.ds) doing.add(s.ds); for (const p of ps) (await p.g.evaluate(() => (document.body.innerText.match(/考え中|シールドを選んでいます|ブレイクされたシールドを見ています|攻撃のしかたを選んでいます|攻撃を受けるか選んでいます|効果を処理しています/g) || []))).forEach((t) => doSaid.add(t)); };
const drag = async (p, i, z) => {
  const e = p.g.locator('[data-zone="hand"] [data-cid]'), n = await e.count(); if (!n) return;
  const a = await e.nth(i % n).boundingBox(), b = await p.g.locator(`[data-zone="${z}"]`).last().boundingBox(); if (!a || !b) return;
  await p.g.mouse.move(a.x + 12, a.y + 26); await p.g.mouse.down(); await p.g.mouse.move(a.x + 12, a.y + 4, { steps: 2 }); await p.g.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }); await p.g.mouse.up(); await p.g.waitForTimeout(150);
};
// 自動の打ち手：マナを置く → 1枚使ってみる → 攻撃できるものは攻撃 → 番を終える。選ぶ画面は、選べる物があれば先に進む答え、なければ使わない
const ANS = [/^対戦開始$/, /^選ぶ画面へ/, /^確認した/, /^決定(?!（0)/, /^(使う|宣言する)（[1-9]/, /^この効果を処理する/, /^これで使う$/, /^このカード（コスト\d+）を選ぶ$/, /^この並びで下に戻す$/, /^相手の山札の上から\d+枚を表向きにしてもらう$/, /^重ねずに出す/, /^召喚する/, /^攻撃を受ける/, /^とどめを受ける/, /^受ける/, /^攻撃を通す/, /^おまかせで通す/, /^(?:残りは)?おまかせでブレイク/, /^ブレイクせずに進む/, /^ブレイクする$/, /^捨てる$/, /^(コストを支払わずに使う|手札に(戻す|加える)|(墓地|マナゾーン|シールドゾーン|このカードの下|山札の[上下])に置く|バトルゾーンに出す)$/, /^(残り)?\d+枚まとめて引く/, /^1枚引く/, /^ダイレクトアタック/, /^攻撃を終える/, /^ブロックしない/, /^選ばない/, /^使わない/, /^何も使わない/, /^今の並びで/, /^やめる（使わない）/, /^この効果を使わない/, /^OK/i, /^しない$/, /^もう一度押す/, /^わかった/, /^キャンセル/, /^自動の処理を中止/, /^次へ$/];
const bot = async (p) => {
  const L = await btns(p), has = (re) => L.find((x) => re.test(x[1]));
  const seen = L.map((x) => x[1]).join("|"); p.same = seen === p.key ? p.same + 1 : 0; p.key = seen;
  // 12-25：まちがって開いた「カードを大きく見る」「シールドの状態」は、先に閉じる（開いたままだと、ずっと選べない）
  if (await p.g.evaluate(() => { const z = [...document.querySelectorAll("div")].filter((e) => /タップで閉じる$/.test(e.textContent) && getComputedStyle(e).position === "fixed").pop(), b = document.querySelector("[data-shieldview]") && [...document.querySelectorAll("[data-shieldview] button")].find((x) => x.innerText.trim() === "閉じる"); const t = z || b; if (t) t.click(); return !!t; })) { p.last = "見る画面を閉じる"; return; }
  { const x = p.same > 3 && has(/^次へ$/); if (x) { await press(p, x[0]); p.last = x[1]; return; } } // 12-25：自分の効果が残っていると「攻撃を受ける」は進まない。先に効果を進める
  for (const r of ANS) { const x = has(r); if (x) { await press(p, x[0]); p.last = x[1]; return; } }
  if (p.same > 1 && (await p.g.evaluate(() => { const e = document.querySelector("[data-opttray] [data-opt]"); if (e) e.click(); return !!e; }))) { p.last = "効果を選ぶ"; return; } // 12-25：効果を選ぶ画面
  if (p.same > 1 && (await p.g.evaluate((n) => { const e = document.querySelector(n ? "[data-quickask] [data-quickno]" : "[data-quickask] [data-opt]"); if (e) e.click(); return !!e; }, p.same > 5))) { p.last = "1回で決まる窓"; return; } // 12-27：「使わない」以外の字（そのまま離れる・唱えない など）の窓
  // 必ず選ぶ効果：処理の箱に並んだカードを左から1枚押す（決定は次の回）
  if (await p.g.evaluate(() => { const e = document.querySelector("[data-zvclose]"); if (e) e.click(); return !!e; })) { p.last = "ゾーンの窓を閉じる"; return; }
  if (await p.g.evaluate(() => { const e = document.querySelector("[data-shview]"), b = e && [...e.querySelectorAll("button")].find((y) => y.innerText.trim() === "閉じる"); if (b) b.click(); return !!b; })) { p.last = "シールドの窓を閉じる"; p.sk = (p.sk || 0) + 2; return; } // sk：次は別のカードを押す（候補でないシールドを押し続けない）
  if (p.same > 1) { // 光っている自分のシールド・選べるカードを、本物の押し方で1枚押す（強制の効果には「選ばない」がない）
    const c = await p.g.evaluate((k) => {
      const glow = (e) => [e, ...e.querySelectorAll("*")].some((y) => /255, 211, 77/.test(getComputedStyle(y).boxShadow)), mid = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
      const dim = [...document.querySelectorAll("button")].some((b) => b.offsetWidth && b.innerText.trim() === "盤面を見る");
      const l = [...(dim ? [...document.querySelectorAll('[data-zone="shield"] [data-cid], [data-zone="battle"] [data-cid], [data-zone="opp"] [data-oppc], [data-zone="hand"] [data-cid]')].filter(glow) : []), ...[...document.querySelectorAll('[data-tcard="1"], [data-pcand], [data-opick], [data-shpick]')].filter((e) => getComputedStyle(e).cursor === "pointer" && getComputedStyle(e).visibility !== "hidden" /* 隠れている処理パネルの一覧は押さない */)].filter((e) => e.offsetWidth && e.getAttribute("aria-pressed") !== "true").filter((e) => { const h = document.elementFromPoint(...mid(e)); return h && (e.contains(h) || h.contains(e)); } /* 上に別の物が重なっているカードは押さない（奥の手札を押して「盤面を見る」に当たっていた） */).map(mid);
      return l.length ? l[(k >> 1) % l.length] : null;
    }, p.same + (p.sk || 0));
    if (c) { await p.g.mouse.click(...c); p.last = "選べるカードを選ぶ"; return; }
  }
  if (p.same > 2 && (await p.g.evaluate((k) => { const V = [...document.querySelectorAll(".dmCard")].filter((e) => e.offsetWidth), on = [...document.querySelectorAll("button")].some((b) => b.offsetWidth && b.innerText.trim() === "盤面を見る"), o = V.filter((e) => !e.closest("[data-zone]")), l = o.length || !on ? o : V.filter((e) => e.closest('[data-zone="battle"],[data-zone="opp"]')) /* 12-25：縦も暗い画面になり、盤面のカードを押して選ぶ */; const e = l[k % Math.max(1, l.length)]; if (e) e.click(); return !!e; }, p.same))) { p.last = "カードを選ぶ"; return; }
  if (!has(/^ターン終了$/)) return;
  const v = await see(p);
  if (p.t !== v.turn) { p.t = v.turn; p.step = 0; }
  if (p.step === 0) { p.step = 1; await drag(p, +v.turn, "mana"); return; }
  if (p.step === 1 || p.step === 2) { p.step++; await drag(p, +v.turn + p.step, "battle"); return; }
  const atk = has(/で攻撃$/);
  if (atk && (p.atks = p.at0 === v.turn ? p.atks + 1 : 1) <= 6) { p.at0 = v.turn; await press(p, atk[0]); p.last = atk[1]; return; }
  await press(p, has(/^ターン終了$/)[0]); p.last = "ターン終了";
};
// 12-27：--think 6：人が考える時間のまね。押すたびに、平均6秒（1〜20秒くらい）待つ。1戦の通信の回数を測る時に使う
const THINK = +arg("think", 0), rnd = ((x) => () => (x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff) / 0x80000000)(seed * 7919 + 1);
const paced = async (p) => { if (!THINK) return bot(p); if (Date.now() < (p.next || 0)) return; const was = p.last; p.last = null; await bot(p); if (p.last || p.step !== p.st0) p.next = Date.now() + Math.min(THINK * 4000, 800 - Math.log(1 - rnd() * 0.98) * THINK * 1000); p.st0 = p.step; if (!p.last) p.last = was; };
const read = new Map(); // 画面から読めた回数（結果や選ぶ画面に隠れて読めない時は比べない。一度も読めないのは NG）
const same = (a, b, who, scr) => a && b && Object.keys(a).filter((k) => { if (scr[k] == null) return false; read.set(who + k, (read.get(who + k) || 0) + 1); return a[k] !== b[k]; });
// ---- 観戦する人（C） ----
const WT = !!arg("watch", ""), C = WT ? await person(br, S.url, { name: "C", deck: deck("バード"), w: 440, h: 956, seed: seed + 9 }) : null;
const toRoom = async () => { const g = C.g; await g.locator("button", { hasText: /^デッキ$/ }).last().click(); await g.waitForTimeout(400); await g.locator("text=人と対戦").first().click(); await g.waitForTimeout(500); await g.locator('input[placeholder^="合言葉"]').first().fill("jidou-test-" + seed); await g.locator('[data-watch="open"]').click(); await g.waitForTimeout(1200); };
const press1 = (p, t) => p.g.evaluate((t) => { const b = [...document.querySelectorAll("button")].find((x) => x.offsetWidth && x.innerText.trim() === t); if (b) b.click(); return !!b; }, t);
const onW = () => C.g.evaluate(() => !!document.querySelector('[data-watch="now"]'));
// look：効果で見ているカード。本人の画面は山札に数え、観戦の画面は山札の横に分けて出す
const seeW = () => C.g.evaluate(() => { const o = {}; for (const k of ["a", "b"]) { const t = (z) => { const e = document.querySelector(`[data-rz="${k}${z}"]`); return e ? +(e.innerText.match(/(\d+)\s*$/) || [])[1] : null; }, bz = document.querySelector(`[data-rz="${k}battle"]`); if (!bz) return null; const half = bz.parentElement; o[k] = { battle: bz.querySelectorAll('[data-rc]').length - bz.querySelectorAll('span > [data-rc]').length, mana: t("mana"), shield: t("shield"), grave: t("grave"), hand: +(half.innerText.match(/手札\s*(\d+)/) || [])[1], deck: +(half.innerText.match(/山札\s*(\d+)/) || [])[1], look: [...half.querySelectorAll("span")].filter((e) => e.innerText === "見ている").reduce((x, e) => x + e.parentElement.querySelectorAll("[data-rc]").length, 0) }; } return o; });
const W = { step: 0, chk: 0, bad: [] };
const watchTick = async (T) => { // T：いまのターン。quiet な時だけ数を比べる
  if (!WT) return;
  if (W.step === 0 && T >= 2) {
    W.step = 1; await toRoom(); await C.g.locator('input[aria-label="あなたの名前"]').fill("みるひと"); await C.g.locator('[data-watch="go"]').click(); await C.g.waitForTimeout(2500);
    ok(/2人の許可を待っています/.test(await C.g.innerText("body")) && !(await onW()), "観戦：許可の前は、盤面が見えない");
    ok([A, B].every(Boolean) && (await A.g.innerText('[data-watch="ask"]')).includes("みるひと") && (await B.g.innerText('[data-watch="ask"]')).includes("みるひと"), "観戦：2人の画面に名前つきで出る");
    if (SHOT) await A.g.screenshot({ path: path.join(SHOT, "w-ask.png") });
    await press1(A, "許可する"); await C.g.waitForTimeout(4000); ok(!(await onW()), "観戦：1人だけの許可では見えない"); if (SHOT) await C.g.screenshot({ path: path.join(SHOT, "w-wait.png") });
    await press1(B, "許可する"); await C.g.waitForTimeout(5000); ok(await onW(), "観戦：2人とも許可すると見える");
    ok((await A.g.innerText("body")).includes("観戦 1人") && (await B.g.innerText("body")).includes("観戦 1人"), "観戦：対戦している2人に「観戦 1人」が出る");
    W.step = 2;
  } else if (W.step === 2 && T >= 3) {
    W.step = 3; await C.g.goto(S.url); await C.g.waitForTimeout(1200); await toRoom(); await C.g.waitForTimeout(3500); ok(await onW(), "観戦：読み直しても、許可しなおさずに戻れる");
    if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); await C.g.screenshot({ path: path.join(SHOT, "w-tate.png") }); await C.g.setViewportSize({ width: 956, height: 440 }); await C.g.waitForTimeout(500); await C.g.screenshot({ path: path.join(SHOT, "w-yoko.png") }); await C.g.setViewportSize({ width: 440, height: 956 }); await A.g.screenshot({ path: path.join(SHOT, "w-a.png") }); await B.g.screenshot({ path: path.join(SHOT, "w-b.png") }); }
  }
};
if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
let quiet = 0, sig = "", moved = Date.now(), checks = 0, turns = new Set(), both = 0, cut = 0, va, vb, why = "時間切れ"; const diff = new Map();
while (Date.now() - t0 < LIM) {
  [va, vb] = await Promise.all([see(A), see(B)]);
  const s = JSON.stringify([va, vb, snapOf("p1"), snapOf("p2")]);
  if (s !== sig) { sig = s; moved = Date.now(); quiet = 0; } else quiet++;
  if (va.turn) turns.add("A" + va.turn); if (vb.turn) turns.add("B" + vb.turn);
  if (va.mine && vb.mine) both++;
  if (va.end && vb.end) { why = "決着"; break; }
  if (Date.now() - moved > 45000 + THINK * 5000) { why = "止まり（45秒なにも変わらない）"; break; }
  if (va.end || vb.end) { await A.g.waitForTimeout(500); continue; } // 片方が先に終わったら、もう片方を待つだけ
  // 枚数の照らし合わせ：3秒以上なにも動いていない時だけ（12-27：相手の画面に出るまで、長くて2秒ほど）（電波を切った直後は、送り直しが届くまで見ない）
  if (Date.now() - moved > 3000 && sig !== A.chk && Date.now() > S.net.down + 9000) {
    A.chk = sig; checks++;
    for (const [n, me, seat, op] of [["A", va.me, "p1", vb.opp], ["B", vb.me, "p2", va.opp]]) {
      const x = same(me, snapOf(seat), n + "本人", me), y = same(snapOf(seat), op, n + "相手から", op);
      (x || []).forEach((k) => diff.set(`${n}の${k}：本人の画面と送った内容（${me[k]} と ${snapOf(seat)[k]}・${va.turn}ターン目）`, 1)); (y || []).forEach((k) => diff.set(`${n}の${k}：送った内容と相手の画面（${snapOf(seat)[k]} と ${op[k]}・${va.turn}ターン目）`, 1));
    }
  }
  if (WT && W.step >= 2 && Date.now() - moved > 4200 && sig !== W.sig && Date.now() > S.net.down + 12000) { // 観戦の画面の枚数が、本人の画面と同じか
    W.sig = sig; const w = await seeW(); if (w) { W.chk++; for (const [k, me] of [["a", va.me], ["b", vb.me]]) for (const z of Object.keys(w[k])) if (me[z] != null && !Number.isNaN(w[k][z]) && me[z] !== w[k][z] && !(z === "deck" && me[z] === w[k][z] + w[k].look)) W.bad.push(`${k} ${z} ${me[z]}と${w[k][z]}（${va.turn}ターン目）`); }
  }
  await watchTick(Math.max(+va.turn, +vb.turn));
  if ((!WT || W.step >= 2) && !cut && Math.max(+va.turn, +vb.turn) >= 2) { cut = 1; S.net.down = Date.now() + 3000; }
  const tk = `${va.turn}/${vb.turn}/${va.mine}/${vb.mine}`; // 番が替わったら、打つ前に1回、枚数を照らし合わせる
  if (tk !== A.tk) { if (WT && W.step >= 2 && W.chk < 6 ? W.sig === sig || Date.now() - moved > 7000 : sig === A.chk || Date.now() - moved > 6000) A.tk = tk; } else await Promise.all([A, B].map(paced));
  await seeDoing([A, B]);
  await A.g.waitForTimeout(300);
}
ok([...doing].every((d) => ["shield", "brk", "atk", "def", "fx"].includes(d)) && doSaid.has("考え中"), `相手がしていることの字が出る（送った印：${[...doing].join("・") || "なし"}／出た字：${[...doSaid].join("・")}）`);
if (SHOT) { fs.mkdirSync(SHOT, { recursive: true }); await A.g.screenshot({ path: path.join(SHOT, "a.png") }); await B.g.screenshot({ path: path.join(SHOT, "b.png") }); }
if (WT && why === "決着") {
  await C.g.waitForTimeout(6000); const t = await C.g.innerText('[data-watch="now"]').catch(() => "");
  ok(/(先攻|後攻)の勝ち/.test(t), "観戦：決着が出る：" + t.replace(/\s+/g, " ").slice(0, 40)); if (SHOT) await C.g.screenshot({ path: path.join(SHOT, "w-end.png") });
  ok(W.chk >= 3 && !W.bad.length, `観戦：どちらの枚数も本人の画面と同じ（${W.chk}回見た）${W.bad.slice(0, 6).join("／")}`);
  await press1(A, "もう一戦"); await A.g.waitForTimeout(1500); await press1(B, "もう一戦"); await C.g.waitForTimeout(9000);
  const t2 = await C.g.innerText('[data-watch="now"]').catch(() => ""), w2 = await seeW(); ok(/ターン目/.test(t2) && !/勝ち/.test(t2) && w2.a.shield + w2.b.shield === 10, "観戦：「もう一戦」でもそのまま見られる：" + t2.replace(/\s+/g, " ").slice(0, 40));
  await A.g.locator('[data-watch="chip"]').first().click(); await A.g.waitForTimeout(400); if (SHOT) await A.g.screenshot({ path: path.join(SHOT, "w-list.png") }); await press1(A, "止める"); await C.g.waitForTimeout(7000);
  ok(!(await onW()) && /断られたか、止められました/.test(await C.g.innerText("body")) && !/"wv:/.test(JSON.stringify([...globalThis.__dmlogRooms])), "観戦：片方が止めると、すぐ見えなくなり、置いた手札も消える");
  ok(!/観戦 \d人/.test((await A.g.innerText("body")) + (await B.g.innerText("body"))), "観戦：止めたら「観戦 N人」も消える"); ok(!C.errs.length, "観戦：エラーなし " + C.errs.slice(0, 2).join(" | "));
}
// 終わった対戦のリプレイ：対戦ルームから開き、最後の手まで進む
const replay = async (p) => {
  let x; for (let i = 0; i < 13 && !(x = (await btns(p)).find((b) => /^リプレイを見る/.test(b[1]))); i++) await p.g.waitForTimeout(500); /* 書き終わりを待って出る（1.5秒・5秒後に読み直す） */ if (!x) return "ボタンがない";
  await press(p, x[0]); await p.g.waitForTimeout(1200);
  if (SHOT) await p.g.screenshot({ path: path.join(SHOT, p.name + "-replay-list.png") });
  const row = p.g.locator('[data-replay="row"]').first(); if (!(await row.count())) return "一覧が空";
  await row.click(); await p.g.waitForTimeout(900);
  const t = () => p.g.evaluate(() => ((document.querySelector('[data-replay="text"]') || {}).innerText || "").replace(/\s+/g, " "));
  const n = +((await t()).match(/1／(\d+)/) || [])[1] || 0; if (n < 5) return `手が少ない（${n}）`;
  for (let i = 0; i < Math.floor(n * 0.6); i++) await p.g.keyboard.press("ArrowRight");
  await p.g.waitForTimeout(400); if (SHOT) await p.g.screenshot({ path: path.join(SHOT, p.name + "-replay.png") });
  for (let i = 0; i < n; i++) await p.g.keyboard.press("ArrowRight");
  await p.g.waitForTimeout(400); return /勝ち/.test(await t()) ? "" : "最後に勝ち負けが出ない：" + (await t()).slice(-80);
};
const rep = why === "決着" && !WT ? await Promise.all([replay(A), replay(B)]) : [];
console.log(`${A.name}（縦）${arg("a", "レッドゾーン")} 対 ${B.name}（横）${arg("b", "ジョーカーズ")}・種${seed}・${sec()}秒・部屋の通信 ${S.net.calls}回`);
{ const m = (Date.now() - t0) / 60000, n = S.net; console.log(`COUNT 分 ${m.toFixed(1)}・部屋の命令 ${n.cmds}（1時間 ${Math.round((n.cmds / m) * 60)}）・フレンドの命令 ${n.fr || 0}・返事 ${(n.out / 1024).toFixed(0)}KB・${JSON.stringify(n.by)}`); }
ok(turns.has("A1") || turns.has("B1"), "合言葉で2人がつながって始まる");
ok(why === "決着", `最後まで進む：${why}（A ${va.turn}ターン目・B ${vb.turn}ターン目）${why === "決着" ? "" : `\n   A：${A.last} ${A.key}\n   B：${B.last} ${B.key}`.slice(0, 1500)}`);
ok(why !== "決着" || (va.end !== vb.end), `勝ちと負けが1人ずつ：A ${va.end}・B ${vb.end}`);
ok(!both, `2人とも自分の番になっていない（${both}回）`);
const few = ["A本人", "A相手から", "B本人", "B相手から"].flatMap((w) => ["hand", "battle", "deck", "grave", "mana", "shield"].map((k) => w + k)).filter((k) => (read.get(k) || 0) < 3);
ok(!few.length, `どの枚数も3回以上読めた ${few.join("・")}`);
ok(checks >= 5 && !diff.size, `お互いの盤面の枚数が合う（${checks}回見た）${diff.size ? "：" + [...diff.keys()].slice(0, 8).join("／") : ""}`);
if (rep.length) ok(!rep[0] && !rep[1], `2人とも、終わった対戦のリプレイを最後まで見られる ${rep.filter(Boolean).join("・")}`);
ok(cut, "電波が3秒切れても続く");
ok(!A.errs.length && !B.errs.length, `エラーなし ${[...A.errs, ...B.errs].slice(0, 3).join(" | ")}`);
if (process.env.SELF) for (const p of [A, B]) { const r = await p.g.evaluate(() => [(JSON.parse(localStorage.getItem("dmlog_cpu_selfrev") || "{}").n || 0), !!localStorage.getItem("dmlog_cpu_selfwant"), localStorage.getItem("dmlog_cpu_selfheavy")]); ok(r[1], `${p.name}：裏の自己対戦も続いた（${r[0]}戦・${r[2] ? "重いので休む印あり" : "重い印なし"}）`); }
await br.close(); S.srv.close(); globalThis.__dmlogRooms.clear();
console.log(ng ? `${ng} NG` : "pvp ALL OK"); process.exit(ng ? 1 : 0);
