---
paths:
  - "src/effects.js"
  - "src/fx/**/*.js"
---
# 効果の読み取り（effects.js・src/fx/）を触るとき
- まず `node tools/card.mjs <カード名> --fx --qa 5` で、効果文・いまの読み取り（steps）・公式Q&A を確かめる。
- ルールの根拠は docs/rules-notes.md の該当の節（`grep -n "^## " docs/rules-notes.md`）。順番に関わるときは特に：S・トリガー等が先・ターン・プレイヤーが先・「かわりに」は元のイベントが起きない（それで誘発する能力も誘発しない）・別ゾーンへ移ったカードは新しいカード。
- 直す前に、その不具合が NG になるテストを tools/<名前>-test.mjs に書く。直したら `node tools/test-all.mjs`。
- 1つの言い回しの直しが、同じ言い回しのほかのカードにも効く。`--find` やテストで、近いカードが壊れていないか確かめる。
