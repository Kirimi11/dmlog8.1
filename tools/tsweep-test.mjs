// 担当 tsweep（2026-12-24）：全カードの誘発の点検で見つけて直したもののテスト：node tools/tsweep-test.mjs
// 実際のエンジン（SoloPlay.jsx を jsdom で動かす）に通す。jsdom・esbuild がない時は飛ばす（render-test と同じ）
// ① 効果の中の手順を待機に入れて止まっていた（runStep が手順を返す13か所・ドギラゴン・ガチャ）
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const R = new URL("..", import.meta.url).pathname;
let ng = 0;
const ok = (c, m) => { if (!c) ng++; console.log(`${c ? "OK" : "NG"} ${m}`); };
const eb = path.join(R, "node_modules/.bin/esbuild");
let jsd = process.env.JSDOM || "";
if (!jsd) try { await import("jsdom"); jsd = "jsdom"; } catch { /* なし */ }
if (!fs.existsSync(eb) || !jsd) { console.log("（esbuild か jsdom がないので飛ばす）"); process.exit(0); }
const out = path.join(os.tmpdir(), `tsweep-${process.pid}.mjs`);
const b = spawnSync(eb, ["tools/ui/harness.jsx", "--bundle", "--format=esm", "--platform=node", `--outfile=${out}`, "--jsx=automatic", "--loader:.png=dataurl", "--loader:.svg=dataurl", "--loader:.jpg=dataurl", "--loader:.webp=dataurl", '--define:import.meta.env={"BASE_URL":"/","PROD":false,"DEV":true,"MODE":"test"}', "--log-level=error"], { cwd: R, encoding: "utf8" });
ok(b.status === 0, "SoloPlay.jsx をまとめられる");
const res = path.join(os.tmpdir(), `tsweep-${process.pid}.jsonl`);
const NAMES = ["ドギラゴン・チャンス", "ゴゴゴ“Z-滅”ドライブ", "パペット・ナイト", "流星アーシュ", "レオ", "悪魔龍 ダークマスターズ", "凶鬼33号 ブスート", "No Data", "星龍パーフェクト・アース", "禁断V キザム", "難攻の超人"];
const r = spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: NAMES.join(","), OUT: res, GRANTALL: "1" }, timeout: 120000 });
ok(r.status === 0, `点検の道具が最後まで動く${r.status ? "：" + (r.stderr || "").slice(-300) : ""}`);
const rows = fs.existsSync(res) ? fs.readFileSync(res, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const get = (n) => rows.find((x) => x.n === n) || { t: {} };
const noErr = (n) => !Object.values(get(n).t).some((v) => typeof v === "string" && /^err/.test(v));
ok(noErr("ドギラゴン・チャンス") && get("ドギラゴン・チャンス").t.spell === 1, "ドギラゴン・チャンス：ガチャの結果をその場の手順にする（前は待機に入って例外）");
ok(noErr("ゴゴゴ“Z-滅”ドライブ") && get("ゴゴゴ“Z-滅”ドライブ").t.spell === 1, "ゴゴゴ“Z-滅”ドライブ：G・G・G の手順をこの効果の次に入れる（前は待機に入って例外）");
ok(noErr("パペット・ナイト"), "パペット・ナイト：1体ずつバトルの手順で止まらない");
ok(get("流星アーシュ").t.strig === 1 && get("流星アーシュ").t.mek === 1, "流星アーシュ：S・トリガー・効果で出した時も出た時が1回");
ok(get("星龍パーフェクト・アース").t.grant === 1, "星龍パーフェクト・アース：シールドのカードに与えた「S・トリガー」で宣言できる");
ok(get("レオ").t.grant === 0, "レオ：革命2（シールドが2つ以下）を満たさない時は「S・トリガー」を与えない（前はシールド5つでも与えていた）");
{
  const r2 = spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "レオ", OUT: res + "2", GRANTALL: "1", SHIELDS: "1" }, timeout: 60000 });
  const row = r2.status === 0 && fs.existsSync(res + "2") ? JSON.parse(fs.readFileSync(res + "2", "utf8").split("\n")[0]) : { t: {} };
  ok(row.t.grant === 1, "レオ：シールドが2つ以下なら与える");
  try { fs.unlinkSync(res + "2"); } catch { /* なし */ }
}
ok(get("凶鬼33号 ブスート").t.put === 1, "凶鬼33号 ブスート：効果で手札から出しても「手札から出た時」が誘発する（前は出た番号で「どこから出たか」を消していた）");
ok(get("禁断V キザム").t.strig === 2 && get("難攻の超人").t.strig === 2, "S・トリガーで出したクリーチャーの「出た時」2つは別々の効果（順番を選べる。前は1つにまとまっていた）");
ok(get("No Data").t.tstart === 1 && noErr("No Data"), "No Data：ターンのはじめにもう引いていても、ターンのはじめのドローで止まらない");
ok(get("悪魔龍 ダークマスターズ").t.summon === 1 && get("悪魔龍 ダークマスターズ").t.put === 1, "ダークマスターズ：出た時が1回");
{
  // 足した型（12-24）：S・トリガーで出した時の出た時2つ、主語つきのほかのクリーチャー、召喚によって出た時
  const r3 = spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "次元の嵐 スコーラー,凶鬼37号 グルル,ボルシャック・ドギラゴン", OUT: res + "3", ONLY: "summon" }, timeout: 600000 });
  const rw = fs.existsSync(res + "3") ? fs.readFileSync(res + "3", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const g3 = (n) => rw.find((x) => x.n === n) || { t: {} };
  ok(r3.status === 0 && g3("次元の嵐 スコーラー").t.summonS === 1, "次元の嵐 スコーラー：召喚して出た時が1回（前は「このターン出た時に得る」の記録と名前がぶつかって例外）");
  try { fs.unlinkSync(res + "3"); } catch { /* なし */ }
}
{
  // 12-24 午後：「それと同じ名前」で固まらない（ONLY=more）・2つの画面の対戦で「ブロックされなかった時」が働く（攻撃の返事を待つ表示を閉じても）
  const r4 = spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "サイバー・GG・ハルク", OUT: res + "4", ONLY: "more" }, timeout: 120000 });
  const g4 = fs.existsSync(res + "4") ? JSON.parse(fs.readFileSync(res + "4", "utf8").split("\n")[0] || "{}") : {};
  ok(r4.status === 0 && g4.t && g4.t.oDestroy === 1, "サイバー・GG・ハルク：ほかの水のクリーチャーが破壊された時、同じ名前のクリーチャーを選ぶところで固まらない");
  const r5 = spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "爆竜ハリケーントプス XX,D2G ゴッドファーザー", OUT: res + "5", LOGF: res + "5.log" }, timeout: 300000 });
  const rw5 = fs.existsSync(res + "5") ? fs.readFileSync(res + "5", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const g5 = (n) => rw5.find((x) => x.n === n) || { t: {} };
  ok(r5.status === 0 && g5("爆竜ハリケーントプス XX").t.unblk === 1, "対戦：攻撃してブロックされなかった時が働く（返事を待つ表示を閉じても攻撃は消えない）");
  ok(g5("D2G ゴッドファーザー").t.batkW === 1, "対戦：バトルに勝った時が働く");
  const r6 = spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "セラフ・テンペストℵ,パロッタ・剣・ルピア", OUT: res + "6", ONLY: "once" }, timeout: 120000 });
  const rw6 = fs.existsSync(res + "6") ? fs.readFileSync(res + "6", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const g6 = (n) => rw6.find((x) => x.n === n) || { t: {} };
  ok(r6.status === 0 && g6("セラフ・テンペストℵ").t["once:leave"] === 1, "各ターンに一度、自分のクリーチャーが離れた時：2体離れても1度だけ");
  ok(g6("パロッタ・剣・ルピア").t["once:attack:twin"] === 2 && g6("パロッタ・剣・ルピア").t["once:attack"] === 1, "各ターンに一度、自分のドラゴンが攻撃する時：1体ごとに1度（同じカードが2体ならそれぞれ）");
  try { fs.unlinkSync(res + "6"); } catch { /* なし */ }
  { // 12-24 夜：《Dの牢閣 メメント守神宮》相手のターンの最初のドロー（2画面）
    spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "Dの牢閣 メメント守神宮", OUT: res + "8", SLOW: "1" }, timeout: 300000 });
    const m8 = fs.existsSync(res + "8") ? JSON.parse(fs.readFileSync(res + "8", "utf8").split("\n")[0] || "{}") : {};
    ok(m8.t && m8.t.oTurnDraw === 1, "Dの牢閣 メメント守神宮：相手のターンの最初のドローでも Dスイッチを使える");
    try { fs.unlinkSync(res + "8"); } catch { /* なし */ }
    spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: "獣軍隊 シュパック", OUT: res + "9", SLOW: "1" }, timeout: 300000 });
    const m9 = fs.existsSync(res + "9") ? JSON.parse(fs.readFileSync(res + "9", "utf8").split("\n")[0] || "{}") : {};
    ok(m9.t && m9.t.oTapped === 1 && m9.z && m9.z.oTapped === "battle", "獣軍隊 シュパック：相手の効果でタップされたら、自分のクリーチャーをすべてアンタップ（前は働かなかった）");
    try { fs.unlinkSync(res + "9"); } catch { /* なし */ }
    // 12-24 夜：「出る時、かわりに〜に置く」（ユーザー：「出る代わりなのでバトルゾーンには出ず、出た時のような効果は使用できない」）
    const er = (name, env) => { spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: name, OUT: res + "10", SLOW: "1", ONLYK: "oEnterRepl", ...env }, timeout: 300000 }); const m = fs.existsSync(res + "10") ? JSON.parse(fs.readFileSync(res + "10", "utf8").split("\n")[0] || "{}") : {}; try { fs.unlinkSync(res + "10"); } catch { /* なし */ } return m; };
    const c1 = er("キャディ・ビートル", { ERGO: "use" });
    ok(c1.t && c1.t.oEnterRepl === 1 && c1.er && c1.er.zone === "mana" && c1.er.sumd == null, "キャディ・ビートル：召喚したクリーチャーはマナへ。出た時・相手の「召喚した時」・自分の「出た時」の見はりは働かず、召喚の印もつけない");
    const c2 = er("ベイB セガーレ", { ERGO: "use" });
    ok(c2.er && c2.er.zone === "mana" && !(c2.er.effs || []).some((x) => /creature|oppuse|entero|oppenter/.test(x)), "ベイB セガーレ：マナへ置いたクリーチャーの出た時・相手の「召喚した時」が働かない（前は出た時が残っていた）");
    const c3 = er("キャディ・ビートル", { ERGO: "evo", ERC: "獣軍隊 パインJr.", ERBASE: "ハッチッチ" });
    ok(c3.er && c3.er.zone === "mana" && c3.er.base && c3.er.base[0] === "battle" && !(c3.er.effs || []).length, "進化クリーチャーが出なかったら、進化元はバトルゾーンに残り、シンカパワーも働かない");
    const vk = (name, k) => { spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: name, OUT: res + "11", SLOW: "1", ONLYK: k }, timeout: 300000 }); const m = fs.existsSync(res + "11") ? JSON.parse(fs.readFileSync(res + "11", "utf8").split("\n")[0] || "{}") : {}; try { fs.unlinkSync(res + "11"); } catch { /* なし */ } return m; };
    const s7 = vk("キング・ザ・スロットン7／7777777", "oS7");
    ok(s7.t && s7.t.oS7 === 1 && s7.s7 && s7.s7.look2 && s7.s7.look2.length === 4, "7777777：山札の下に置かれる側が、除去されるクリーチャーと表向きの3枚の4枚の順番を選べる（ユーザー：「戻されるのも含めて4枚の順番を好きに選んで戻せる」。前は混ぜて置いていた）");
    const od2 = vk("キング・ザ・ポップコーン7", "oOrd2");
    ok(od2.t && od2.t.oOrd2 === 1, "ひとつの効果から2回に分けて山札の下へ送られても、置かれる側がまとめて順番を選べる（ポップコーン7・ジョリー Final など）");
    process.env.ORDH3 = "1"; const od3 = vk("キング・ザ・ポップコーン7", "oOrd2"); delete process.env.ORDH3;
    ok(od3.t && od3.t.oOrd2 === 1, "置かれる側が自分で山札の下へ置く形（黙示録の水晶・マーダン＝ダイロウなど）も、置いたあとで順番を選べる");
    process.env.ORDC7 = "1"; const od4 = vk("キング・ザ・ポップコーン7", "oOrd2"); delete process.env.ORDC7;
    ok(od4.t && od4.t.oOrd2 === 1, "相手の画面で自分が選んで山札の下へ置く形（完璧問題 オーパーツ）も、置いたあとで順番を選べる");
    { // 12-24 夜：データだけで確かめていたカードを盤面で動かす（tools/sweep/scen-1224.json）
      const SCN = JSON.parse(fs.readFileSync(path.join(R, "tools/sweep/scen-1224.json"), "utf8")).cards;
      const nm = Object.keys(SCN), rs = res + "sc";
      spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, ONLY: "scen", SCEN: path.join(R, "tools/sweep/scen-1224.json"), NAMES: nm.join(","), OUT: rs }, timeout: 1500000 });
      const sr = fs.existsSync(rs) ? fs.readFileSync(rs, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
      const inl = ["クイック・アボガド", "友情の誓い", "白騎士の聖霊王コバルト・ウルフェリオン"]; // 待機に入れずにその場で処理する（数えない）
      const bad = sr.filter((x) => !inl.includes(x.n) && x.n !== "大獄の封殺ディアス Z" && x.t.scen !== 1).map((x) => `${x.n}:${x.t.scen}`);
      ok(sr.length === nm.length && !bad.length, `データだけだった${nm.length}枚を盤面で動かして、それぞれ1回働く（ヤッタレ総長は前は2回）${bad.length ? "：" + bad.join("・") : ""}`); }
    { // 12-24 夜：データだけだったカード（相手の動き）を2画面で（tools/sweep/vsc-1224.json）
      const VS = JSON.parse(fs.readFileSync(path.join(R, "tools/sweep/vsc-1224.json"), "utf8")).cards, vr = res + "vsc";
      spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, VSC: path.join(R, "tools/sweep/vsc-1224.json"), NAMES: Object.keys(VS).join(","), OUT: vr }, timeout: 1500000 });
      const vl = fs.existsSync(vr) ? fs.readFileSync(vr, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
      const vb = vl.filter((x) => x.t !== x.e).map((x) => `${x.n}:${x.t}`);
      ok(vl.length === Object.keys(VS).length && !vb.length, `相手の動きで働くカード${Object.keys(VS).length}枚を2画面で動かして、決まった回数働く${vb.length ? "：" + vb.join("・") : ""}`); }
    { const et = (opp) => { const x = spawnSync(process.execPath, ["tools/sweep/vs-sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, ETAMA: opp }, timeout: 200000 }); const m = /ETAMA (.*)/.exec(x.stdout || ""); return m ? JSON.parse(m[1]) : {}; };
      const e1 = et("禁断英雄 モモキングダムX"), e2 = et("禁断英雄 モモキングダムX,ヘルコプ太の心絵");
      ok(e1.end === true && e2.end === true && (e2.oppMana || []).includes("ヘルコプ太の心絵") && (e2.oppBattle || []).includes("禁断英雄 モモキングダムX"), "トラップの地版：相手のタマシードも選べる。選べるものが相手の《モモキングダムX》（選ばれない）だけなら終われる（前は回り続けて対戦が止まった）"); }
    { const pp = (atap) => { process.env.ATAP = atap ? "1" : ""; const m = vk("PP-「P」", "oTurnEndTap"); delete process.env.ATAP; return m; };
      const p0 = pp(false), p1 = pp(true);
      ok(p0.pp && p0.pp.step === "top" && p1.pp && !p1.pp.step, "PP-「P」：相手のターンの終わりに、相手のタップしているクリーチャーがなければ使える（自分のクリーチャーがタップしていても関係ない）。相手のタップしているクリーチャーがあれば使えない（前は相手にクリーチャーがいるだけで使えなかった）"); }
    const od = vk("ジョット・ガン・ジョラゴン Joe", "oOrd");
    ok(od.t && od.t.oOrd === 1, "相手の効果で「好きな順序で山札の下に置く」カードも、置かれる側が順番を選べる");
    const c4 = er("キャディ・ビートル", { ERGO: "inv", ERC: "獣軍隊 パインJr.", ERBASE: "ハッチッチ" });
    ok(c4.er && c4.er.zone === "mana" && c4.er.base && c4.er.base[0] === "battle", "侵略で重ねるクリーチャーも置き換えを受け、重ねない（前は置き換えを見ずに重ねていた）");
  }
  for (const f of ["4", "5", "5.log"]) try { fs.unlinkSync(res + f); } catch { /* なし */ }
}
// 12-24 夜：ドローに合わせて働くカード・城・ムゲンクライム（ONLY=misc）
{
  const NM = ["Dの牢閣 メメント守神宮", "愛恋妖精ミルメル", "T2・オガプー", "霊神ゴウ", "銀河剣 プロトハート", "邪帝遺跡 ボアロパゴス", "ρρ ブロロッコ"];
  spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: NM.join(","), OUT: res + "6", ONLY: "misc", LOGS: "1" }, timeout: 200000 });
  const rows = fs.existsSync(res + "6") ? fs.readFileSync(res + "6", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  const g = (n) => rows.find((x) => x.n === n) || { t: {}, log: {} };
  ok(g("愛恋妖精ミルメル").t.mStartDraw === 1, "愛恋妖精ミルメル：ターンのはじめのドローで働く（前はターンのはじめの効果がない時、直に引いて働かなかった）");
  ok(g("Dの牢閣 メメント守神宮").t.mStartDraw === 1, "Dの牢閣 メメント守神宮：自分のターンの最初のドローで Dスイッチを使える");
  ok(g("T2・オガプー").t.mCastle === 1, "T2・オガプー：城で要塞化した時（城をシールドゾーンに置いた時）が働く");
  ok(g("霊神ゴウ").t.mGyHand === 1 && g("銀河剣 プロトハート").t.mXTap === 1 && g("邪帝遺跡 ボアロパゴス").t.mSumHand === 1, "霊神ゴウ・銀河剣 プロトハート・邪帝遺跡 ボアロパゴス");
  ok(/\/mana$/.test(g("ρρ ブロロッコ").log.mAuraOff_z || ""), "ρρ ブロロッコ：付けたクリーチャーが破壊されたら、マナゾーンへ");
  try { fs.unlinkSync(res + "6"); } catch { /* なし */ }
}
// 12-24 夜：能力を使う流れ（D・D・D・キリフダッシュ・ビビッドロー・無月の門・BR）・EXライフ・禁断解放・破壊の儀（ONLY=misc）
{
  const NM = ["楯教の求道者 ザゼ・ゼーン", "親愛なる友 アリス", "仙界の闘神将 ムロク", "勝熱百覇 モモキングReVo", "回転者 シャッセロアー", "ストロング・ゲドー 卍", "テン★カッツ", "つぶやきブルーバード", "勝次逆夢 スコラッシュ“覇嵐”", "伝説の禁断 ドキンダムX", "破壊の儀"];
  const run = (neg) => { spawnSync(process.execPath, ["tools/sweep/sweep.mjs"], { cwd: R, encoding: "utf8", env: { ...process.env, BUNDLE: out, JSDOM: jsd, NAMES: NM.join(","), OUT: res + "7", ONLY: "misc", ...(neg ? { NEGVIA: "1" } : {}) }, timeout: 200000 }); const rows = fs.existsSync(res + "7") ? fs.readFileSync(res + "7", "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []; try { fs.unlinkSync(res + "7"); } catch { /* なし */ } return (n) => (rows.find((x) => x.n === n) || { t: {} }).t; };
  const g = run(false);
  ok(g("仙界の闘神将 ムロク").mViaDDD === 1 && g("勝熱百覇 モモキングReVo").mViaKiri === 1 && g("回転者 シャッセロアー").mViaVivid === 1, "D・D・D・キリフダッシュ・ビビッドローで出した時");
  ok(g("ストロング・ゲドー 卍").mMugetsu === 1 && g("テン★カッツ").mMugetsu === 1, "無月の門：魔導具を出した時・無月の門を使った時");
  ok(g("つぶやきブルーバード").mBR === 1, "つぶやきブルーバード：BR能力をもう一度");
  ok(g("楯教の求道者 ザゼ・ゼーン").mManaUntap === 1, "楯教の求道者 ザゼ・ゼーン：マナゾーンにある時はターンのはじめにアンタップする（バトルゾーンではアンタップしない。前はマナでもアンタップしなかった）");
  ok(g("親愛なる友 アリス").mEnterReplSelf === 1, "親愛なる友 アリス：自分の場のカードの「出る時、かわりに手札へ」も、出た時が働かない");
  ok(g("勝次逆夢 スコラッシュ“覇嵐”").mExl === 1 && g("伝説の禁断 ドキンダムX").mKaihou === 1 && g("破壊の儀").mRitDes === 1, "EXライフ・禁断解放・破壊の儀");
  const n = run(true);
  ok(n("仙界の闘神将 ムロク").mViaDDD === 0 && n("勝熱百覇 モモキングReVo").mViaKiri === 0 && n("回転者 シャッセロアー").mViaVivid === 0, "ふつうに出した時は「〜によって出た時」は働かない");
}
for (const f of [out, res]) try { fs.unlinkSync(f); } catch { /* なし */ }
console.log(ng ? `${ng} NG` : "ALL OK");
process.exit(ng ? 1 : 0);
