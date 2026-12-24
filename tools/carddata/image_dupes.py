# カード画像の取り違えの手元での点検（2026-12-23）：公式サイトにつながらなくても、今のデータだけで怪しい画像を探す
#  1. 同じ画像が、別のカード（同じカードの表と裏・ツインパクトの面・同じ詳細ページに載る組のカードは除く）に結びついている
#  2. 両面カードの表（裏の面から fr で指されるカード）が、裏の面の画像（…b・…c・…d）を使っている
#  3. 裏の面のカードの画像が、表のカードの画像と別の番号の裏（番号の違う …b）になっている（再録で表の番号が違うものは除く）
# 使い方: python3 image_dupes.py [cards.json] [details.jsonl.gz] [--strict]
#   --strict … 見つかったら終了コード 1（テスト・ワークフロー用）
import gzip, json, os, re, sys, unicodedata, collections

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
args = [a for a in sys.argv[1:] if not a.startswith("--")]
cards_path = args[0] if args else os.path.join(ROOT, "public", "cards.json")
det_path = args[1] if len(args) > 1 else os.path.join(ROOT, "data", "raw", "details.jsonl.gz")


def _samecard():
    import ast
    src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "build_cards.py"), encoding="utf-8").read()
    for node in ast.parse(src).body:
        if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "SAMECARD" for t in node.targets):
            return ast.literal_eval(node.value)
    return {}


SAMECARD = _samecard()


def nk(s):
    s = unicodedata.normalize("NFKC", s or "").lower()
    return re.sub(r"[\s'’‘\"“”・=＝~〜～\-ー‐－―!?！？《》「」]", "", s)


def check(cards, dets):
    by = {c["n"]: c for c in cards}
    # 同じ物理カード・同じ組の名前をまとめる（Union-Find）：ツインパクトの面・表と裏（fr）・同じ詳細ページに面として並ぶ名前
    par = {}

    def find(k):
        par.setdefault(k, k)
        while par[k] != k:
            par[k] = par[par[k]]
            k = par[k]
        return k

    def union(a, b):
        if a and b:
            par[find(a)] = find(b)

    for c in cards:
        n = nk(c["n"])
        for part in c["n"].split("／"):
            if part.strip() and part.strip() != "*":
                union(n, nk(part))
        union(n, nk(c.get("fr")))
    for a, b in SAMECARD.items():  # 字の違う同じカードのページ（build_cards.py の SAMECARD）
        union(nk(a), nk(b))
    for d in dets:
        names = [x for x, _ in d.get("faces") or []] + list(d.get("names") or [])
        ks = [nk(re.sub(r"\s*\([^()]*\)\s*$", "", y)) for x in names for y in [x, *x.split("\n")] if y.strip()]
        ks = [k for k in ks if k]
        for k in ks[1:]:
            union(ks[0], k)
    by_img = collections.defaultdict(list)
    for c in cards:
        for x in ([c["i"]] if c.get("i") else []) + list(c.get("v") or []):
            by_img[x].append(c["n"])
    shared = []
    for x, ns in by_img.items():
        ns = list(dict.fromkeys(ns))
        if len({find(nk(n)) for n in ns}) > 1:
            shared.append({"img": x, "names": ns})
    backs = collections.defaultdict(list)
    for c in cards:
        if c.get("fr"):
            backs[c["fr"]].append(c["n"])
    front_uses_back, back_mismatch = [], []
    for c in cards:
        if c["n"] in backs and not c.get("fr") and re.search(r"[bcd]$", c.get("i") or ""):
            # 3段階の龍解（表の裏がさらに別の面の表になる）は、表の番号が別の面の裏として載っているので除く
            f = c["i"][:-1] + "a"
            if not any(f in ([o.get("i")] + list(o.get("v") or [])) for o in cards if o.get("i") and o["n"] != c["n"]):
                front_uses_back.append({"name": c["n"], "img": c["i"]})
        if c.get("fr") and re.search(r"b$", c.get("i") or ""):
            f = by.get(c["fr"]) or {}
            fronts = [f.get("i") or ""] + list(f.get("v") or [])
            # 12-24：2枚の表の裏になる面（龍魂合体 オール・オーバー・ザ・ワールド＝静かなる龍跡 062a・荒ぶる龍跡 065a）は、裏の番号の表が別のカードにあれば正しい
            own = c["i"][:-1] + "a"
            if fronts[0] and not any(y[:-1] == c["i"][:-1] for y in fronts if y) and not any(own in ([o.get("i")] + list(o.get("v") or [])) for o in cards if o.get("i")):
                back_mismatch.append({"name": c["n"], "img": c["i"], "front": c["fr"], "front_img": fronts[0]})
    return {"shared": shared, "front_uses_back": front_uses_back, "back_mismatch": back_mismatch}


def load_dets(p):
    if not os.path.exists(p):
        return []
    op = gzip.open if p.endswith(".gz") else open
    out = []
    with op(p, "rt", encoding="utf-8") as f:
        for l in f:
            try:
                out.append(json.loads(l))
            except Exception:
                pass
    return out


if __name__ == "__main__":
    cards = json.load(open(cards_path, encoding="utf-8"))
    res = check(cards, load_dets(det_path))
    n = sum(len(v) for v in res.values())
    print("別のカードと同じ画像", len(res["shared"]), "表が裏の画像", len(res["front_uses_back"]), "裏の番号が表と違う", len(res["back_mismatch"]))
    for k, v in res.items():
        for x in v[:40]:
            print(" ", k, json.dumps(x, ensure_ascii=False))
    if "--strict" in sys.argv and n:
        sys.exit(1)
