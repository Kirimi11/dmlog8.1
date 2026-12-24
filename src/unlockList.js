// パスワードで開く機能の一覧（画面とサーバーの両方が使う。鍵は書かない）。古い順。
// 【決まり】持ち主だけの画面（届いた報告・パスワードを変える）は、いつもこの一覧の「最後の機能」を開いた端末だけに出す（2026-12-24 のユーザー指示）。
// 新しい機能は、いちばん下に1行足す（derived: true）。それだけで、持ち主の条件が移り、パスワードが持ち主に1回届き、設定に開く欄が出て、「パスワードを変える」にも入る。
//   needs：先に開いておく機能／derived：サーバーが作るパスワード（自分で決め直せる）／salt・env：前からのパスワードの確かめ方（デッキ・実験だけ）
export const UNLOCKS = [
  { key: "deck", name: "デッキ機能", salt: "dmlog-deck:", env: "UNLOCK_DECK_HASH" },
  { key: "lab", name: "実験機能（CPU対戦）", needs: "deck", salt: "dmlog-lab:", env: "UNLOCK_LAB_HASH" },
  { key: "build", name: "CPUと構築する", needs: "lab", derived: true },
  { key: "train", name: "自己対戦で鍛えるCPU", needs: "lab", derived: true },
];
export const unlockOf = (k) => UNLOCKS.find((x) => x.key === k) || null;
export const unlockKeys = () => UNLOCKS.map((x) => x.key);
export const derivedKeys = () => UNLOCKS.filter((x) => x.derived).map((x) => x.key);
export const ownerKey = () => UNLOCKS[UNLOCKS.length - 1].key; // 持ち主の条件：いちばん新しい機能
