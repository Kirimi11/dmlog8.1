// 12-24：対戦画面を jsdom で実際に描画して「手札のカードを選ぶ→使う」を試す（node tools/render-test.mjs から）
process.env.KEEP = "1";
const m = await import("./run.mjs");
const { el, act, errs, btns } = m;
const log = (...a) => process.stderr.write(a.join(" ") + "\n");
const click = async (node) => { await act(async () => { node.dispatchEvent(new window.MouseEvent("pointerdown", { bubbles: true })); node.dispatchEvent(new window.MouseEvent("pointerup", { bubbles: true })); node.dispatchEvent(new window.MouseEvent("click", { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); }); };
// 12-25：小さい手札は、1回目に押すと手札が大きくなるだけ。もう一度押して選ぶ
const tapHand = async (node) => { const id = node.getAttribute("data-cid"); await click(node); if (![...el.querySelectorAll("button")].some((b) => b.textContent.trim() === "詳細")) { const n = el.querySelector(`[data-zone="hand"] [data-cid="${id}"]`); if (n) await click(n); } };
const hz = el.querySelector('[data-zone="hand"]');
const hand = [...(hz || el).querySelectorAll("[data-cid]")];
log("hand zone?", !!hz);
log("cids:", hand.map((h) => h.getAttribute("data-cid") + ":" + (h.getAttribute("title") || h.textContent.slice(0, 12))).join(" | "));
// 手札のカードを押す
const want = process.env.PICK || "";
let target = hand.find((h) => (h.outerHTML || "").includes(want)) || hand[hand.length - 1];
await tapHand(target);
log("after select buttons:", btns().join(" | "));
let use = [...el.querySelectorAll("button")].find((b) => /召喚|唱える|使う/.test(b.textContent));
if (!use) { const bz = [...el.querySelectorAll("button")].find((b) => b.textContent.trim() === "バトルゾーン"); if (bz) { log("click バトルゾーン"); await click(bz); log("buttons now:", btns().join(" | ")); use = [...el.querySelectorAll("button")].find((b) => /召喚|唱える|使う/.test(b.textContent)); } }
if (!use) { log("no use button"); process.exit(3); }
log("click:", use.textContent.trim());
const t0 = Date.now();
await click(use);
await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
log("after use ms", Date.now() - t0, "html len", el.innerHTML.length, "buttons:", btns().slice(0, 30).join(" | "));
log("errs:", errs.slice(0, 6).join("\n---\n"));
const cntOf = (z) => el.querySelectorAll(`[data-zone="${z}"] [data-cid]`).length; // 12-25：ログのボタンはメニューの中に移ったので、枚数で見る
log("hand", hand.length, "→", cntOf("hand"), "battle", cntOf("battle"));
if (errs.length || cntOf("hand") !== hand.length - 1 || cntOf("battle") !== 1) { log("NG 手札のカードを使った後の画面"); process.exit(1); }
log("OK 手札のカードを使った後も画面が出る");
// 詳細を開く（別の手札のカードで）
const h2 = [...(el.querySelector('[data-zone="hand"]') || el).querySelectorAll("[data-cid]")][0];
if (h2) await tapHand(h2);
const det = [...el.querySelectorAll("button")].find((b) => b.textContent.trim() === "詳細");
if (!det) { log("NG 詳細のボタンがない"); process.exit(1); }
await click(det);
log("after 詳細 html len", el.innerHTML.length, "errs", errs.length);
if (errs.length || el.innerHTML.length < 2000) { log("NG 詳細を開くと画面が消える", errs.slice(0, 3).join(" ")); process.exit(1); }
log("OK 詳細を開いても画面が出る");
// 場・マナ・墓地のカードの詳細も開く（使ったあとの形）
const closeAll = async () => { for (let i = 0; i < 3; i++) { const c = [...el.querySelectorAll("button")].find((b) => /閉じる/.test(b.textContent)) || el.querySelector("[data-zvclose]"); if (!c) break; await click(c); } };
const btn = (re) => [...el.querySelectorAll("button")].find((b) => re.test(b.textContent.trim()));
await closeAll();
const handNow = () => [...(el.querySelector('[data-zone="hand"]') || el).querySelectorAll("[data-cid]")];
// マナに置く・墓地に置く
if (handNow()[0]) { await tapHand(handNow()[0]); const mc = btn(/^マナチャージ$/) || btn(/^マナゾーン$/); if (mc) await click(mc); await closeAll(); }
if (handNow()[0]) { await tapHand(handNow()[0]); const g = btn(/^墓地$/); if (g) await click(g); await closeAll(); }
const zoneDetail = async (z) => {
  let c = el.querySelector(`[data-zone="${z}"] [data-cid]`);
  if (!c) {
    const before = new Set([...el.querySelectorAll("[data-cid]")]);
    const pile = el.querySelector(`[data-zone="${z}"]`);
    if (pile) await click(pile);
    c = [...el.querySelectorAll("[data-cid]")].find((x) => !before.has(x)) || null;
    if (!c) { const img = [...el.querySelectorAll("img, [role=button]")].find((x) => !x.closest("[data-zone]") && x.closest("[style*='grid']")); if (img) c = img; }
    log(`（${z}：一覧を開いて選ぶ ${c ? "あり" : "なし"}）`, "zone html", (pile && pile.innerHTML.length) || 0);
  }
  if (!c) c = el.querySelector("[data-zoneview] [data-zvcard]"); // 12-25：墓地・マナは、大きい窓（ZoneView.jsx）に並ぶ
  if (!c) { log(`NG ${z}のカードが見つからない`); return false; } // 見つからない時も通っていたのを、落ちるようにした
  await click(c);
  const d = btn(/^詳細$/);
  if (d) await click(d);
  const okz = !errs.length && el.innerHTML.length > 2000;
  log(`${okz ? "OK" : "NG"} ${z}のカードの詳細${el.querySelector("[data-zvinfo]") ? "（窓）" : ""}`, errs.slice(0, 2).join(" "));
  await closeAll();
  return okz;
};
for (const z of ["battle", "mana", "grave"]) if (!(await zoneDetail(z))) process.exit(1);
process.exit(0);
