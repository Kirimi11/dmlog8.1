// 案33：横に払った時だけ動く（縦のスクロールやタップはじゃましない）
export function swipeX(onMove) {
  let s = null;
  return {
    onTouchStart: (e) => { const t = e.touches[0]; s = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: Date.now() } : null; },
    onTouchEnd: (e) => {
      if (!s) return;
      const t = e.changedTouches[0], dx = t.clientX - s.x, dy = t.clientY - s.y, quick = Date.now() - s.at < 700;
      s = null;
      if (quick && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.8) onMove(dx < 0 ? 1 : -1);
    },
  };
}
