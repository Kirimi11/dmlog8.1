# 公式サイトの商品情報（https://dm.takaratomy.co.jp/product/ の 拡張パック・デッキ・神アート・その他）から
# 各商品の発売日を取り、product_dates.json の "official" に足す（新カード順 o を発売日で付けるため。release_order.py）
# 使い方: python3 product_dates.py [product_dates.json]
#   "official" … 公式の一覧から取った発売日（毎回取り直して上書き。取れなかった商品は前の値を残す）
#   "manual"   … 公式の一覧に載っていない商品の発売日（手で書いたもの。年だけ "2008" は「その年のどこか」）
#   "note"     … manual の出どころ・推定の理由
import json, os, re, sys, time, urllib.error, urllib.request

UA = "Mozilla/5.0 (compatible; personal-card-list/1.0)"
BASE = "https://dm.takaratomy.co.jp/product/"
CATS = ["", "deck/", "kamiart/", "others/"]  # "" は拡張パック
HERE = os.path.dirname(os.path.abspath(__file__))
path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "product_dates.json")


def get(url):
    for a in range(3):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60)
            t = r.read().decode("utf-8", "replace")
            time.sleep(1.0)
            return t
        except urllib.error.HTTPError as e:
            if e.code == 404:  # ページの終わり
                return ""
            print("  再試行", url, e, flush=True)
            time.sleep(5 * (a + 1))
        except Exception as e:
            print("  再試行", url, e, flush=True)
            time.sleep(5 * (a + 1))
    return ""


def key_of(title):
    # 「DM26-BD1 …」「DMRP-04 裁 …」「DMR-16真 …」「DM-34+1S …」「DMART極-02 …」 -> products.jsonl の商品の名前（26bd1・rp04s・r16s・34+1s・art極02）
    m = re.match(r"(DM[A-Z]*極?\d*)-([0-9A-Za-z+]+) ?([魔真極裁S]?)", title)
    if not m:
        return None
    c = (m.group(1)[2:] + m.group(2)).lower()
    c += {"魔": "m", "真": "s", "極": "g", "裁": "s", "S": "s", "": ""}[m.group(3)]
    m2 = re.fullmatch(r"(\d+)(.*)", c)  # DM-03 -> 3
    if m2:
        c = str(int(m2.group(1))) + m2.group(2)
    return c


def date_of(s):
    # 「2026年10月17日（土）」-> 2026-10-17、「2002年5月」-> 2002-05、「2026年7月中旬」-> 2026-07-15
    m = re.match(r"(\d{4})年(\d{1,2})月(?:(\d{1,2})日|(上旬|中旬|下旬))?", s or "")
    if not m:
        return None
    y, mo = int(m.group(1)), int(m.group(2))
    d = int(m.group(3)) if m.group(3) else {"上旬": 5, "中旬": 15, "下旬": 25, None: 0}[m.group(4)]
    return "%04d-%02d-%02d" % (y, mo, d) if d else "%04d-%02d" % (y, mo)


def fetch():
    out = {}
    for cat in CATS:
        for page in range(1, 100):
            t = get(BASE + cat + ("page/%d/" % page if page > 1 else ""))
            items = re.split(r'<div class="itemList01_item ', t)[1:]
            if not items:
                break
            for blk in items:
                h = re.search(r'class="title">([^<]*)', blk)
                d = re.search(r"発売日</dt><dd>([^<]*)", blk)
                k = key_of(h.group(1).strip()) if h else None
                dt = date_of(d.group(1)) if d else None
                if k and dt:
                    out.setdefault(k, dt)  # 一覧は新しい順。同じ番号（+1 版など）は先に出たものを使う
    return out


data = {"official": {}, "manual": {}, "note": {}}
if os.path.exists(path):
    data.update(json.load(open(path, encoding="utf-8")))
got = fetch()
print("公式の一覧から発売日", len(got), "件", flush=True)
if len(got) > 100:  # 取れなかったとき（サイトの作りが変わったなど）は前のまま
    data["official"].update(got)
    data["official"] = dict(sorted(data["official"].items()))
    json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
