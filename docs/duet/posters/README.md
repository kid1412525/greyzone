# 47 掲示物 24枚

置き場所: docs/duet/posters/（SVG 24枚と posters.json）。overview.jpg は確認用の一覧で、リポジトリに入れなくてよい。
土台にした版: main 57dbd262（読んだだけで、ゲームは動かしていない）。

## 一覧
room は、下のファイルと行にある名前と同じ書き方。
| ファイル | 題 | room | 名前のある所 | 向き |
|---|---|---|---|---|
| outskirts_loading_steps.svg | 荷役の手順 | 中央倉庫 | src/maps/outskirts.js:326 | 縦 |
| outskirts_forklift_check.svg | フォークリフト始業点検表 | B棟 仮置場 | src/maps/outskirts.js:607 | 横 |
| outskirts_duty_table.svg | 当番表 | 休憩室 | src/maps/outskirts.js:466 | 横 |
| outskirts_freight_counter.svg | 貨物の受付 | 貨物取扱所 | src/maps/outskirts-b.js:357 | 縦 |
| outskirts_jack_work.svg | ジャッキ作業 | 整備工場 | src/maps/outskirts.js:760 | 縦 |
| outskirts_hand_flags.svg | 手旗の合図 | 信号所 | src/maps/outskirts-b.js:374 | 縦 |
| facility_decon_steps.svg | 除染の手順 | 除染室 | src/maps/facility.js:753 | 縦 |
| facility_chemical_storage.svg | 薬品の保管 | 薬品庫 | src/maps/facility.js:834 | 横 |
| facility_escape_map.svg | 避難経路図 1階 | 受付 | src/maps/facility.js:755 | 横 |
| facility_entry_pass.svg | 入構証 | 警備室 | src/maps/facility.js:752 | 縦 |
| facility_menu.svg | 今週の献立 | 食堂 | src/maps/facility.js:752 | 縦 |
| facility_frostbite.svg | 凍傷に注意 | 医務室 | src/maps/facility.js:910 | 縦 |
| metro_yearend_sale.svg | 歳末大売出し | 市場 | src/maps/metro.js:892 | 縦 |
| metro_station_map.svg | 構内のご案内 | 改札口 | src/maps/metro-kit.js:247 | 横 |
| metro_bath_prices.svg | 入浴料金 | 銭湯 | src/maps/metro.js:893 | 縦 |
| metro_izakaya_menu.svg | お品書き | 飲み屋横丁 | src/maps/metro.js:893 | 縦 |
| metro_hotel_floors.svg | 館内のご案内 | ホテル | src/maps/metro.js:891 | 横 |
| metro_garbage_days.svg | ごみの出し方 | 集合住宅 | src/maps/metro.js:892 | 縦 |
| harbor_tide_table.svg | 潮位表 | 漁協 | src/maps/harbor.js:478 | 横 |
| harbor_crane_signals.svg | クレーンの合図 | コンテナターミナル | src/maps/harbor.js:478 | 縦 |
| harbor_entry_notice.svg | 入港の届け出 | 港湾事務所 | src/maps/harbor.js:479 | 縦 |
| harbor_freezer_rules.svg | 閉じ込め防止 | 冷凍倉庫 | src/maps/harbor.js:478 | 縦 |
| harbor_auction_times.svg | せり時間表 | 魚市場 | src/maps/harbor.js:479 | 横 |
| harbor_life_jacket.svg | 救命胴衣の着け方 | 貨物船 第八灰浦丸 | src/maps/harbor.js:479 | 縦 |

## 作り
- 保存した時に、出どころの情報（C2PA の `<metadata>`、1枚あたり約8KB）が SVG と overview.jpg に自動で付いた。見た目には影響せず、外部の読み込みもしない。SHA256SUMS.txt は、これが付いた後の値。
- 外部の画像、書体、リンクは使っていない。絵もすべて図形で描いたので、出典の表記は要らない。
- 書体は sans-serif と serif だけ。serif は、貨物の受付、歳末大売出し、入浴料金、お品書き、館内のご案内。
- 汚れと破れは描いていない。
- 貼る大きさは、今のポスターと同じ 0.50×0.71m（横長は 0.71×0.50m）を想定した。
- 縦書きの品書きは、1文字ずつ位置を決めて置いた（writing-mode は使っていない）。

## 時期と場所の合わせ方
- 旧第七のカレンダー（tools/blender/decals.py の dr_cal）は11月16日まで消してあり、16日は水曜。旧第七の当番表と点検表は16日で止まり、研究施設の献立と港の潮位表もその前後にした。年は書いていない。
- 避難経路図は facility.js の1階の壁と扉、構内のご案内は metro.js の UGR と出口の番号、入構証のカードの色は facility.js の鍵の説明に合わせた。
- 潮位表の数字は、潮の満ち引きの式で計算した架空の値。

## 貼る時の注意
- 避難経路図は北が上。向きを合わせるなら、受付の南を向いて見る壁は避ける。
- コンテナターミナルのクレーンの合図は、門の建物（harbor-port.js の gate house、x 108〜114、z −52〜−46）の中を想定した。
- 除染の手順は除染室、つまり除染シャワーの前（facility.js の S('除染シャワー') のあたり）を想定した。

## 確かめたこと
- 24枚とも XML として開け、viewBox は 512×724 が16枚、724×512 が8枚。一番重い物で約20KB（出どころの情報を含む）。
- 2種類の描画ソフトと複数の日本語書体で画像にして、はみ出しと重なりがないことを見た。英数字の幅が1割広い書体でも、紙からはみ出さない計算。
- 縦の視野72度、画面の高さ1080で、3m離れた時の大きさ（縦長で高さ約180画素）に縮めても、24枚とも見出しが読めた。

## 確かめていないこと
- ブラウザとゲームの中での見え方。暗い部屋や、汚れを重ねた後の読みやすさも見ていない。
- iPhone と Windows の標準の書体での見え方。
