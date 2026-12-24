export default async({app,T,btn,click,ok,tab,text,all,role,conf})=>{
 ok(/記録42件/.test(T()),'ホーム：記録42件');ok(!/当たりそうな相手の割合/.test(T()),'使用候補のくわしい中身は閉じている');
 ok(/さらに表示（残り12件）/.test(T()),'30件＋残り12件');
 const before=T().length;
 if(btn('くわしく・相性の提案を見る').length){await click('くわしく・相性の提案を見る');ok(/当たりそうな相手の割合/.test(T())&&/組み合わせ提案|有利/.test(T()),'開くと全部出る');await click('たたむ',true)}else ok(false,'使用候補なし');
 const row=all(app.tree,n=>n.tag==='button'&&n.p['aria-expanded']===false&&/^[○●△]/.test(text(n)))[0];row.p.onClick();await app.go();
 ok(/対戦相手：プレイヤー/.test(T())&&btn('編集',true).length===1&&btn('削除',true).length===1,'行を押すと中身と編集・削除');ok(/相手が使ったカード：見本カード/.test(T())&&/メモ：見本のメモ/.test(T()),'カードとメモ');
 await click('編集',true);ok(/対戦を編集/.test(T()),'編集が開く');await click('閉じる',true);
 await click('さらに表示');ok(!/残り12件/.test(T()),'残りも出る');
 await tab('カレンダー');ok(/勝率50%以上/.test(T())&&!/赤＝/.test(T()),'カレンダーの色の説明');
 await tab('分析');const t=T();ok(t.indexOf('まとめ')<t.indexOf('大会別 勝率の推移'),'小さなタブが上');
 for(const [h,x] of [['デッキ別 勝率','勝率順'],['週間 対戦相手デッキ内訳','表として保存'],['相手デッキ使用率の予想','来週'],['期間獲得ポイント','週別の内訳を見る'],['キーカード別の成績','見本カード1戦']]){ok(!btn(x).length||h.startsWith('キー'),h+'：閉じている');await click(h);ok(T().includes(x),h+'：開くと出る（'+x+'）')}
 await click('来週',true);await click('今週',true);for(let i=0;i<9;i++)await click('前の週',true,1);ok(T().includes('この週の記録はありません')&&btn('次の週',true).length===2,'記録のない週でも箱が残る');for(let i=0;i<9;i++)await click('次の週',true,1);await click('週別の内訳を見る');const cl=btn('閉じる',true);if(cl.length)await click('閉じる',true);
 for(const c of ['相手別','相手デッキ別','自分デッキ別','大会別','写真','先手/後手別','デッキ相性','対策デッキ']){await click(c,true);ok(!T().includes('大会別 勝率の推移'),c+'：表とグラフは隠れて、すぐ中身')}
 await click('まとめ',true);ok(T().includes('大会別 勝率の推移'),'まとめに戻る');
 if(role!=='all'){
  await tab('デッキ');const u=T();ok(/対戦する/.test(u)&&/人と対戦/.test(u)&&/一人回し/.test(u)&&/デッキ作成/.test(u),'デッキの入口');ok(role==='owner'?u.indexOf('CPUに教える')<u.indexOf('CPUの自己対戦')&&/CSシミュレーター/.test(u):!/CSシミュレーター|自己対戦|CPUに教える/.test(u),'自己対戦とCSシミュレーターはCPUに教えるの中（持ち主だけ）');
  if(role==='owner'){const bg=()=>globalThis.window.__dmlogScreen;ok(bg()==='deck','デッキの画面では裏の対戦は休む');for(const [x,re] of [['CSシミュレーター',/1\. 使用デッキ分布/],['CPUの自己対戦',/自己対戦で鍛える/]]){await click(x);await app.go();ok(re.test(T()),x+'が開く');ok(bg()==='decktool',x+'を開いている間は休まない');await click('閉じる',true);ok(bg()==='deck'&&/人と対戦/.test(T()),x+'を閉じるとデッキの最初の画面')}}
  ok(role==='owner'?/CPUと対戦/.test(u)&&/振り返り/.test(u):!/CPU/.test(u.replace(/CPU対戦中/,'')),'見える人の分けかた');
  await click('デッキ作成');ok(/見本デッキ/.test(T()),'デッキの一覧');ok(btn('直す').length===2&&!/ほかのデッキと比べる/.test(T()),'いつもは2つのボタン');
  await click('「見本デッキ」のほかの操作',true);const v=T();for(const x of ['コピーを作る','ほかのデッキと比べる','画像で保存','相手デッキ図鑑に追加','このデッキを削除',...(role==='owner'?['CPUへの動き方']:[])])ok(v.includes(x),'…の中：'+x);
  await click('相手デッキ図鑑に追加');ok(/どの相手デッキに追加しますか/.test(T()),'図鑑に追加が開く');await click('やめる');
  if(role==='owner'){await click('CPUへの動き方');}
  await click('もどる');
  if(role==='owner'){await click('CPUとチャット');await app.go();ok(btn('考え方',true).length===0,'チャットの上は3つ');await click('覚えたこと',true);ok(btn('デッキの理解',true).length===1,'覚えたことの中の3つ');await click('デッキの理解',true);ok(btn('考え方',true).length===1,'切りかえても残る');await click('考え方',true);await click('あとで答える',false);await click('閉じる',true);await click('振り返り');await click('閉じる',true)}
 }
 await tab('ポイント');ok(/ポイント計算/.test(T()),'ポイント');
 await tab('設定');const w=T();ok(/便利・見た目/.test(w)&&!/データの引き継ぎ/.test(w),'設定：保存の説明は閉じている');
 ok(role==='owner'?/持ち主だけ/.test(w)&&/届いた報告/.test(w)&&!/CSシミュレーター|自己対戦/.test(w)&&!/機能を開く/.test(w):!/持ち主だけ|届いた報告|CSシミュレーター/.test(w)&&/機能を開く/.test(w),'持ち主だけの物の見え方');
 await click('リンク集');ok(/大会日程（dmp-ranking/.test(T())&&/デッキメーカー（/.test(T())&&/見本サイト/.test(T()),'リンク集に3つ');
 await click('引き継ぎ・書き出し・容量');ok(/自動の控え：/.test(T())&&/データを書き出す/.test(T())&&/ファイルから読み込む/.test(T())&&!/見本サイト/.test(T()),'データの項目（ほかは閉じる）');
 await click('AIのキー');ok(/Gemini APIキー/.test(T()),'AIのキー');for(const x of ['相手デッキ図鑑','外部の使用率データ','近くのご飯屋さん'])await click(x);
 ok(/現在地から探す/.test(T()),'ご飯屋さん');await click('配色を変える');await click('閉じる',true);
 if(role==='owner'){await click('届いた報告')}
 const c0=conf();await click('集計画面を追加',true);await click('集計画面を管理',true);await click('削除',true);ok(conf()===c0+1,'集計画面の削除は確認が出る');
};
