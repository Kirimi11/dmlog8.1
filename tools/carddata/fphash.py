# カード画像の特徴量（dHash 256bit + 4x4色平均）を計算する。ブラウザ側 (src/cardscan.js) と同じ計算。
import numpy as np

INSET = 0.04

def box_grid(a, gh, gw):
    H, W = a.shape[:2]
    out = np.zeros((gh, gw) + a.shape[2:], np.float64)
    for r in range(gh):
        y0, y1 = (r * H) // gh, max((r * H) // gh + 1, ((r + 1) * H) // gh)
        for c in range(gw):
            x0, x1 = (c * W) // gw, max((c * W) // gw + 1, ((c + 1) * W) // gw)
            out[r, c] = a[y0:y1, x0:x1].reshape(-1, *a.shape[2:]).mean(axis=0)
    return out

def features(rgb):
    a = np.asarray(rgb, np.float64)[:, :, :3]
    H, W = a.shape[:2]
    dy, dx = int(H * INSET), int(W * INSET)
    a = a[dy:H - dy, dx:W - dx]
    g = a[:, :, 0] * 0.299 + a[:, :, 1] * 0.587 + a[:, :, 2] * 0.114
    gg = box_grid(g, 16, 17)
    bits = (gg[:, :-1] > gg[:, 1:]).flatten()
    h = ''.join('%x' % int(''.join('1' if b else '0' for b in bits[i:i + 4]), 2) for i in range(0, 256, 4))
    col = box_grid(a, 4, 4).reshape(-1)
    c = ''.join('%02x' % min(255, max(0, int(round(v)))) for v in col)
    return h, c
