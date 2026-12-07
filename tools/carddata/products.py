# 公式サイトの全商品（プロモ限定カードの各期を含む）のカード一覧を取り、全カードの番号（全バージョン）を集める
# 使い方: python3 products.py products.jsonl  （商品ごとに1行 {"product", "cards": [[番号, 画像], ...]}。取得済みの商品は取り直さない）
# 環境変数 REFRESH=商品数 … 新しい順にこの数の商品は取得済みでも取り直す（発売直後で追加中の商品のため。既定 6）
import json, os, re, sys, time, urllib.parse, urllib.request

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
URL = "https://dm.takaratomy.co.jp/card/"
DELAY = 1.0
path = sys.argv[1]
budget = float(sys.argv[2]) if len(sys.argv) > 2 else 1e9
t0 = time.time()


def req(data):
    err = None
    for a in range(4):
        try:
            body = urllib.parse.urlencode(data, doseq=True).encode()
            r = urllib.request.urlopen(urllib.request.Request(URL, data=body, headers={"User-Agent": UA}), timeout=60)
            t = r.read().decode("utf-8", "replace")
            time.sleep(DELAY)
            return t
        except Exception as e:
            err = e
            print("  再試行", data.get("products"), data.get("pagenum"), e, flush=True)
            time.sleep(5 * (a + 1))
    raise err


def product_list():
    t = req({"keyword": ""})
    i = t.find('<select name="products"')
    s = t[i : t.find("</select>", i)]
    return [(v, n.strip()) for v, n in re.findall(r'<option[^>]*value="([^"]+)"[^>]*>([^<]*)', s)]


def cards_of(p):
    out = {}
    for page in range(1, 200):
        t = req({"products": p, "samename": "show", "pagenum": str(page)})
        lst = t[t.find('id="cardlist"') :]
        got = re.findall(r"data-href='/card/detail/\?id=([A-Za-z0-9_+\-$]+)' src='/wp-content/card/cardthumb/([^']+)\.jpg'", lst)
        new = [i for i, _ in got if i not in out]
        for i, fn in got:
            out.setdefault(i, fn)
        if len(got) < 50 or not new:
            break
    return [[i, fn] for i, fn in out.items()]


rows = {}
if os.path.exists(path):
    for l in open(path, encoding="utf-8"):
        try:
            d = json.loads(l)
            rows[d["product"]] = d
        except Exception:
            pass
prods = product_list()
refresh = {v for v, _ in prods[: int(os.environ.get("REFRESH", "6"))]}
todo = [(v, n) for v, n in prods if v not in rows or v in refresh or not rows[v].get("cards")]
print("商品", len(prods), "取る", len(todo), flush=True)


def save():
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        for v, _ in prods:
            if v in rows:
                f.write(json.dumps(rows[v], ensure_ascii=False) + "\n")
        for v, d in rows.items():
            if v not in dict(prods):
                f.write(json.dumps(d, ensure_ascii=False) + "\n")
    os.replace(path + ".tmp", path)


for k, (v, n) in enumerate(todo):
    if time.time() - t0 > budget:
        print("  (時間切れ。続きは次回)", flush=True)
        break
    try:
        rows[v] = {"product": v, "title": n, "cards": cards_of(v)}
        if os.environ.get("VERBOSE"):
            print(" ", v, len(rows[v]["cards"]), flush=True)
    except Exception as e:
        print("失敗", v, e, flush=True)
        continue
    if k % 20 == 19:
        print(time.strftime("%X"), k + 1, flush=True)
        save()
save()


# どの商品にも入っていないカード（商品の選択肢にない古いプロモなど）もあるので、全カードの件数が商品ごとの合計より多いときは、
# 絞り込みなしの一覧を全ページ見て、残りの番号を「_all」の行に入れる（件数が前回と同じなら取り直さない）
def page_ids(page):
    t = req({"keyword": "", "samename": "show", "pagenum": str(page)})
    lst = t[t.find('id="cardlist"') :]
    last = re.findall(r'data-page="(\d+)">最後のページ', lst)
    return re.findall(r"data-href='/card/detail/\?id=([A-Za-z0-9_+\-$]+)' src='/wp-content/card/cardthumb/([^']+)\.jpg'", lst), int(last[0]) if last else page


try:
    _, pages = page_ids(1)
    got, _ = page_ids(pages)
    total = (pages - 1) * 50 + len(got)
    inprod = {i for v, d in rows.items() if v != "_all" for i, _ in d["cards"]}
    prev = rows.get("_all", {})
    print("全カード", total, "商品の一覧にある番号", len(inprod), flush=True)
    if total > len(inprod) and prev.get("total") != total and time.time() - t0 < budget:
        rest = {}
        for page in range(1, pages + 1):
            if time.time() - t0 > budget:
                print("  (時間切れ。続きは次回)", flush=True)
                break
            ids, _ = page_ids(page)
            for i, fn in ids:
                if i not in inprod:
                    rest.setdefault(i, fn)
        else:
            rows["_all"] = {"product": "_all", "title": "どの商品にもない番号", "total": total, "cards": [[i, fn] for i, fn in rest.items()]}
            save()
except Exception as e:
    print("全カードの一覧は失敗", e, flush=True)
print("カード番号", sum(len(d["cards"]) for d in rows.values()), flush=True)
