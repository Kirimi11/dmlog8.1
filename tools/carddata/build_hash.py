import sys, json
src, cards_json, out = sys.argv[1:4]
imgs = {c['i'] for c in json.load(open(cards_json)) if c.get('i')}
items = {}
for l in open(src):
    try: d = json.loads(l)
    except Exception: continue
    if d['img'] not in imgs: continue
    it = [d['img'], d['h'], d['c']]
    if d.get('h2'): it += [d['h2'], d['c2']]
    items[d['img']] = it
json.dump({'v': 1, 'items': list(items.values())}, open(out, 'w'), separators=(',', ':'))
print(len(items), 'of', len(imgs))
