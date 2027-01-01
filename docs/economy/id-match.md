# 価格表と今のゲームの突き合わせ

`node tools/economy/id-match.mjs` が書いたもの。手で直さない。
今の値は、信頼度1・2026-12-27 の相場で、ゲームの `bestOffer` / `sellOffers`（買値は `bestOffer`：その客が一番早く買えるようになる店の値段。売値は一番高い買い手）を呼んだ答え。

## 結果

| 項目 | 件数 |
|---|---|
| 価格表の行 | 479 |
| 今のゲームの ITEMS | 482 |
| 両方にある | 479 |
| 価格表の中での ID の重複 | 0 |
| 価格表にあってゲームにない | 0 |
| ゲームにあって価格表にない | 3（a_knife：斬撃、a_knife_h：刺突、cash：現金 ₵） |
| 名称の違い | 0 |
| 色の違い | 0 |
| 現買値の違い（±1を超える） | 0 |
| 現売値の違い（±1を超える） | 0 |
| 鍵の今の回数の違い | 0 |

価格表にない品は値段を付ける物ではない（`cash` は現金そのもの、`meleehit` 型は近接の当たり判定用の内部の品）。足す必要はない。
新規の赤戦利品10種は、まだゲームにも価格表にもない。実装時に両方へ足す。

## 現買値の食い違い

食い違いなし。

## 現売値の食い違い

食い違いなし。

## 同じ品が店によって違う値段の所

夜鷹（闇市）は多くの品に 1.3 倍の上乗せがある。上の「現買値」が夜鷹の値段で、灰鷺・岩燕で信頼度を上げると 1.3 分の 1 で買える品が 71 件ある。案買値は1つしかないので、**新しい値段では店ごとの上乗せ（`markup`）をやめ、どの店でも同じ店頭価格にする**（plan.md の単位2）。

## 空欄の意味（0円販売にしない）

案買値が空欄の 68 件は、どれも「店に並べない」で扱う。

| 今のゲームでの扱い | 件数 | ID |
|---|---|---|
| 廃止品（所持分のみ） | 12 | w_g17 w_mini14 w_dbl w_r700 w_bhawk w_sav110 rig_light rig_armored rig_bulwark kcase_holder kcase_ring kcase_secure |
| ボス限定 | 27 | w_kongo w_hisame w_oboro w_rasetsu w_hakko w_yoiyami ar_bastion hm_kongo bp_goutetsu bp_misago bp_onikuma bp_kongo bp_hisame bp_oboro bp_kuroshio bp_yamanari bp_gesshoku l_kongo l_kuroshio l_yamanari l_suzuran l_orihime l_sekimori l_fuka l_mogura l_bossmedal l_gesshoku |
| 解放品（ボス報酬） | 4 | w_knife w_onikudaki w_tsurara w_oborozuki |
| 市場に出ない品 | 6 | br_m7_x br_mrad_x br_mk20_x ar_crimson hm_crimson rig_crimson |
| 入手停止の薬（所持分のみ） | 7 | m_stim m_kit2 m_band2 m_surg3 m_pain2 m_stim3 m_clear3 |
| ダイヤ | 1 | l_diamond |
| 賞金首の札 | 3 | bt_tag1 bt_tag2 bt_tag3 |
| コレクション品 | 8 | col_crow col_mask col_globe col_katana col_crown col_medal col_vase col_musicbox |

案売値が空欄の 16 件は「換金できない」で扱う。

| 種類 | 件数 | ID |
|---|---|---|
| 近接武器（解放品） | 11 | w_knife w_balisong w_karambit w_bowie w_tanto w_machete w_tomahawk w_hotblade w_onikudaki w_tsurara w_oborozuki |
| 倉庫拡張ボックス | 5 | sbox_throw sbox_ammo sbox_med sbox_parts sbox_bulk |

今は近接武器も 10 本に売値が計算で出るが、持ち物にならない解放品なので、実際に売る画面はない。

## 廃止・入手停止の品

所持している人のために値段だけ残す。買えないままにする。

- 廃止（`retired`）: w_g17、w_mini14、w_dbl、w_r700、w_bhawk、w_sav110、rig_light、rig_armored、rig_bulwark、kcase_holder、kcase_ring、kcase_secure
- 入手停止（`dropped`）: m_stim、m_kit2、m_band2、m_surg3、m_pain2、m_stim3、m_clear3

## 価格表と決定事項がぶつかる所

- **赤い戦利品に案買値がある:** 宝飾の卵「灰燼」（1,760,000）、古い掛け軸（2,980,000）、油彩画「灰の聖母」（4,500,000）、黄金の仏像（7,300,000）。決定事項3「全赤戦利品は購入不可」が優先。案買値は「評価額」としてだけ使い、店には並べない。
- **今は店で買える赤い戦利品:** l_egg、l_scroll、l_paint、l_statue、l_diamond、bt_tag1、bt_tag2、bt_tag3、col_crow、col_mask、col_globe、col_katana、col_crown、col_medal、col_vase、col_musicbox（16件）。全部を非売にする。
- **SSD の色:** 今は青。価格表は「紫へ変更案」。案売値 74,800 は紫のほかの品より高いので、変えないと青の中で飛び抜ける。
- **色と案売値が逆の組**（下の色の最高値が、上の色の最安値を超える）:

| 種類 | 逆の色 | 下の色で一番高い | 上の色で一番安い |
|---|---|---|---|
| backpack | 金＞赤 | 背負子式フレームパック「大鷲」（56,000） | 処刑人の背負子「鬼熊」（42,000） |
| mod | 青＞紫 | PRS GEN3 精密ストック（6,800） | BGV-MK46 フォアグリップ「垂直」（4,600） |
| loot | 青＞紫 | ソリッドステートドライブ（74,800） | 暗号化ドライブ（29,100） |
| key | 緑＞青 | 研究棟 資料室の鍵（19,200） | 給油所 裏倉庫の鍵（13,800） |
| key | 青＞紫 | 研究棟サーバー室カード〈青〉（34,800） | 倉庫管理室の鍵（22,800） |

色は値段から切り離すので、逆転しても表示の色は変わらない。値段を直すかは持ち主の判断。
