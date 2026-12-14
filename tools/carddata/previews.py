# 公式サイトのカードリストにまだ載っていない新商品の「先行公開カード」の画像を集める
# （発売前の弾は、商品ページ https://dm.takaratomy.co.jp/product/dmXXyyy/ に先行公開の画像だけがある）
# 使い方: python3 previews.py previews.json [秒数]
#   previews.json … {"商品": ["p/dm26rp4/all-precedence/001", ...]}（precedence と all-precedence の両方）（data/raw/previews.json。カードリストに載った商品は消える）
# 画像には名前が付いていないので、カード名と画像の対応は tools/carddata/preview_names.json に手で書く（{"カード名": [画像, ...]}）。
# 対応が書かれていない画像は「名前が未設定」として表示する（preview_names.json に足すと次回から使われる）。
# カードリストに載ると、products.py・allversions.py が正式な画像に置き換える（build_cards.py は公式の画像を優先する）
import json, os, re, sys, time, urllib.request

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
HOST = "https://dm.takaratomy.co.jp"
DELAY = 1.0
out = sys.argv[1]
budget = float(sys.argv[2]) if len(sys.argv) > 2 else 600
t0 = time.time()


def req(url, data=None):
    err = None
    for a in range(3):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, data=data, headers={"User-Agent": UA}), timeout=60)
            t = r.read().decode("utf-8", "replace")
            time.sleep(DELAY)
            return t
        except Exception as e:
            err = e
            time.sleep(5 * (a + 1))
    raise err


# カードリストに載っている商品（検索画面の商品の選択肢。値は "26rp3" のように dm を除いたもの）
t = req(HOST + "/card/", b"keyword=")
i = t.find('<select name="products"')
listed = {"dm" + v for v in re.findall(r'<option[^>]*value="([^"]+)"', t[i : t.find("</select>", i)])}
if len(listed) < 100:
    sys.exit(f"カードリストの商品が少なすぎます（{len(listed)}）。中止します")
codes = sorted(set(re.findall(r'href="/product/([a-z0-9]+)/"', req(HOST + "/product/"))))
todo = [c for c in codes if c not in listed]
print("カードリストにない商品", todo, flush=True)
old = json.load(open(out, encoding="utf-8")) if os.path.exists(out) else {}
# 取れなかった商品は前回の結果を残す（カードリストに載った商品は消す）
res = {c: v for c, v in old.items() if c in todo}
for c in todo:
    if time.time() - t0 > budget:
        break
    try:
        p = req(f"{HOST}/product/{c}/")
    except Exception as e:
        print("失敗", c, e, flush=True)
        continue
    imgs = list(dict.fromkeys(re.findall(r'src="/wp-content/themes/dm2019/img/product/(' + c + r'/(?:all-)?precedence/[A-Za-z0-9_\-]+)\.jpg"', p)))
    if imgs:
        res[c] = ["p/" + x for x in sorted(imgs)]
    else:
        res.pop(c, None)
with open(out + ".tmp", "w", encoding="utf-8") as f:
    json.dump(res, f, ensure_ascii=False, indent=1)
os.replace(out + ".tmp", out)
# preview_names.json は {"カード名": [画像, ...]}（最初の画像を通常の絵柄にする）
named = {x for v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "preview_names.json"), encoding="utf-8")).values() for x in v}
for c, imgs in res.items():
    left = [x for x in imgs if x not in named]
    print(c, "先行公開", len(imgs), "名前が未設定", len(left), *left[:50], flush=True)
