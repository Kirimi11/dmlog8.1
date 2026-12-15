# 新カード順（cards.json の o）：そのカードが「はじめて発売された日」の新しい順の順位（小さいほど新しい）
#  - カードの全部の版（i と v の画像番号。再録・プロモを含む）について、入っている商品の発売日を調べ、いちばん古い日を使う
#  - 商品の発売日は product_dates.json（product_dates.py が公式の商品一覧から取る。載っていない商品は手で書いた manual）
#  - 年だけわかる商品（プロモ限定カードの各期など）は、ほかの版より前の年のときだけ使う（同じ年なら日付のわかる商品のほう）
#  - 同じ日に出た商品どうしは、公式の商品一覧（products.jsonl）で前にあるほうを新しいとする（同じ商品のカードはまとまる）
#  - 先行公開画像だけのもの（p/〜）は -1。どの商品にも入っていないものは o を付けない
# build_cards.py から使う。単独でも使える：
#   python3 release_order.py cards.json products.jsonl.gz  … cards.json の o だけを付け直す
import gzip, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))


def load_products(path):
    op = gzip.open if path.endswith(".gz") else open
    with op(path, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


def _norm(d):
    # "2002-05" -> "2002-05-00"（月だけわかる日は、その月のはじめ扱い）
    return d if len(d) == 10 else d + "-00"


def product_dates(prods, dates_path=None):
    """商品の名前 -> (日付 "YYYY-MM-DD" , 年だけかどうか)"""
    t = json.load(open(dates_path or os.path.join(HERE, "product_dates.json"), encoding="utf-8"))
    raw = dict(t.get("official", {}))
    raw.update(t.get("manual", {}))
    out = {}
    for k, v in raw.items():
        out[k] = (v + "-07-01", True) if re.fullmatch(r"\d{4}", v) else (_norm(v), False)
    # 表にない商品（新しく増えた商品など）を推定する
    for p in prods:
        k = p["product"]
        if k in out or k == "_all":
            continue
        m = re.fullmatch(r"promoy(\d+)", k)
        ys = [int(y) for ids in p["cards"] for x in ids for y in re.findall(r"^promoy(\d+)-", x)]
        if m:  # プロモ限定カード N 期 = 2001+N 年（1期 = 2002年）
            out[k] = ("%04d-07-01" % (2001 + int(m.group(1))), True)
        elif ys:  # 中のカードがプロモの番号（コロコロの付録デッキなど）
            out[k] = ("%04d-07-01" % (2001 + max(ys)), True)
        else:
            m = re.match(r"(\d\d)[a-z]", k)  # 26rp4 など：その年の、わかっている商品のいちばん新しい日（なければ年のはじめ）
            if m:
                y = "20" + m.group(1)
                same = [d for kk, (d, c) in out.items() if not c and re.match(m.group(1) + r"[a-z]", kk)]
                out[k] = (max(same + [y + "-01-01"]), False)
    return out


def _prod_of_id(x):
    # 商品一覧のどこにもない番号の商品の候補を番号から推定する：dmrp07-072 -> rp07、dmx12a-011 -> x12a, x12、dm01-008 -> 1、
    # dm26rp3-SP004 -> 26rp3、promoy24-032 -> promoy24、sp-001 -> si（特別商品限定カード）
    if x.startswith("sp-"):
        return ["si"]
    m = re.match(r"(promoy\d+)-", x)
    if m:
        return [m.group(1)]
    m = re.match(r"dm(\d\d[a-z]+\d*[a-z+\d]*)-", x)  # dm26rp3 など（年つきの番号）
    if m:
        return [m.group(1)]
    m = re.match(r"dm([a-z極]*)(\d+)([a-z+\d]*)-", x)
    if not m:
        return []
    pre, num, suf = m.groups()
    base = pre + (num if pre else str(int(num)))
    return [base + suf, base] if suf else [base]


def set_release_order(cards, prods, dates_path=None, debug=None):
    # debug に辞書を渡すと、カード名 -> (はじめて発売された日, 商品) を入れて返す（確かめる用）
    D = product_dates(prods, dates_path)
    pos = {p["product"]: i for i, p in enumerate(prods)}
    pof = {}
    for p in prods:
        if p["product"] == "_all":
            continue
        for ids in p["cards"]:
            for x in ids:
                pof.setdefault(x, set()).add(p["product"])
    keys = {}
    for c in cards:
        c.pop("o", None)
        ids = [x for x in [c.get("i")] + list(c.get("v") or []) if x]
        if not ids:
            continue
        if any(x.startswith("p/") for x in ids):
            c["o"] = -1
            continue
        exact, coarse = [], []
        for x in ids:
            ps = pof.get(x)
            if not ps:
                ps = [q for q in _prod_of_id(x) if q in D][:1]
            for q in ps:
                if q in D:
                    d, rough = D[q]
                    (coarse if rough else exact).append((d, pos.get(q, 1e9)))
        if not exact and not coarse:
            continue
        first = min(exact, key=lambda t: (t[0], -t[1])) if exact else None
        if coarse:
            cf = min(coarse, key=lambda t: (t[0], -t[1]))
            if first is None or cf[0][:4] < first[0][:4]:
                first = cf
        keys[c["n"]] = first
    # 新しい順の順位（日付が新しいほど小さい。同じ日は商品一覧で前にある商品が先）
    order = sorted(set(keys.values()), key=lambda t: (t[0], -t[1]), reverse=True)
    rank = {k: i for i, k in enumerate(order)}
    names = {i: k for k, i in pos.items()}
    for c in cards:
        if c["n"] in keys:
            c["o"] = rank[keys[c["n"]]]
            if debug is not None:
                debug[c["n"]] = (keys[c["n"]][0], names.get(keys[c["n"]][1]))
    return cards


if __name__ == "__main__":
    cp = sys.argv[1]
    pp = sys.argv[2] if len(sys.argv) > 2 else os.path.join(HERE, "..", "..", "data", "raw", "products.jsonl.gz")
    cards = json.load(open(cp, encoding="utf-8"))
    set_release_order(cards, load_products(pp))
    json.dump(cards, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("新カード順を付け直しました", sum(1 for c in cards if "o" in c), "枚", file=sys.stderr)
