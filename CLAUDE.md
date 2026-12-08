# DmLog メモ

- デュエマのルールや用語（ハンデス・cip・pig など）は docs/rules-notes.md を参照。用語判定は src/cards.jsx の CARD_TERMS。
- DECK MAKER（deck-maker.com のデュエマ部分）の機能のまとめは docs/deckmaker-notes.md。
- DUEL HUB（www.duel-hub.com）の一人回しのまとめは docs/duelhub-notes.md。一人回しは src/SoloPlay.jsx、効果自動処理（効果文を手順にする）は src/effects.js。
- CPU対戦（実験・自分だけ用）：URL に #lab-on を付けて開いた端末だけ、対戦の画面に「CPUと対戦」が出る（#lab-off で消える）。相手のプレーの記録と手の選び方は src/cpu.js、CPUの画面は src/CpuHost.jsx（?cpu=1 の見えない iframe）、CPUの操作は SoloPlay.jsx の cpuTick、端末内の部屋は src/versus.js（合言葉 cpu:〜）。
