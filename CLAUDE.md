# DmLog メモ

- デュエマのルールや用語（ハンデス・cip・pig など）は docs/rules-notes.md を参照。用語判定は src/cards.jsx の CARD_TERMS。
- DECK MAKER（deck-maker.com のデュエマ部分）の機能のまとめは docs/deckmaker-notes.md。
- DUEL HUB（www.duel-hub.com）の一人回しのまとめは docs/duelhub-notes.md。一人回しは src/SoloPlay.jsx、効果自動処理（効果文を手順にする）は src/effects.js。
- CPU対戦（実験・自分だけ用）：一人回しの設定で実験機能のコード（DMLOG-CPU。cpu.js には SHA-256 だけ置く）を入れた端末だけ、対戦の画面に「CPUと対戦」が出る。デッキは名前ではなく採用カードで見分け（resolveMeKey・resolveOppKey。似ているデッキは同じ記録）、自分のプレー（一人回し・対戦）は「自分：《多く入っているカード》型」に覚え、レベル・成長度で表示。CPUは似ているデッキの記録も重み付きで足し（buildCpuProfile）、カードの組み合わせ（combo）・相手のデッキタイプ予測（predictType：マナ・墓地・バトルゾーンから）と相手タイプ別の動き（vs）で手を変える。相手のプレーの記録と手の選び方は src/cpu.js、CPUの画面は src/CpuHost.jsx（?cpu=1 の見えない iframe）、CPUの操作は SoloPlay.jsx の cpuTick、端末内の部屋は src/versus.js（合言葉 cpu:〜）。
