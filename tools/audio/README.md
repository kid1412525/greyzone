# GREYZONE の音の作り方

`public/audio/*.ogg, *.m4a` と `src/audio-manifest.js` は、ここのスクリプトが録音素材（CC0 / CC BY）と合成の層を重ねて作ったものです。手で編集しません。

| ファイル | 中身 |
|---|---|
| `dsp.py` | フィルター、圧縮、頭の整形、帯域バランス合わせ、ノイズ除去、継ぎ目のない繰り返し |
| `spaces.py` / `irs.py` | 小部屋・廊下・倉庫・坑道・地下の大空間・監査廊・金属の船室・路地・野外・雪原の響き |
| `guns.py` | 銃声（近距離・中距離・遠距離・サプレッサー・衝撃波・場所ごとの残響） |
| `hands.py` `steps.py` `hits.py` `foley.py` `voice.py` `boom.py` | 手元、足音、着弾、扉と箱と治療、声、爆発と雷 |
| `ambient.py` `space.py` | 環境音の繰り返しと単発、宇宙基地 |
| `music.py` | 曲（VSCO 2 CE の楽器で演奏したオリジナル） |
| `pack.py` | 1本ずつの音をまとめて Opus / AAC にし、位置の表（マニフェスト）を書く |
| `real.py` | 合成音しか無かった音と、電子音を重ねていた UI 音を録音だけで作り直したもの（`x_ui` `x_world`、セット名 `r_*`）。素材の取得も行う。`pack.py` / `credits.py` を回した後はもう一度実行する |
| `credits.py` | `public/audio/CREDITS.txt` と、ゲーム内に出す CC BY の一覧 `src/audio-credits.js` |

```
GZ_SRC=素材フォルダ GZ_OUT=作業フォルダ python tools/audio/all.py guns hands steps hits irs foley voice boom ambient space music pack credits
python tools/audio/all.py steps:snow pack:steps      # 一部だけ作り直す
```

必要な物: Python 3 と numpy / scipy / soundfile / pyloudnorm、ffmpeg（libopus と aac_at）。素材の入手先は CREDITS.txt に1件ずつ書いてあります。

## 再生側
- `src/audio.js` … 音の入口と合成音（録音の読み込み前・失敗時の予備）
- `src/audio-real.js` … 録音の再生（距離・遮蔽・響き・環境音・曲・音量の譲り合い）
- `src/audio-defs.js` … どの音をどの大きさで鳴らすか。**音量の調整はここだけ**
- `src/audio-scene.js` … 屋内外、部屋の大きさ、床の材質、壁の有無
- 新しいマップは何も書かなくても動きます。床や屋外の種類を指定したいときは `world.surfaceKind = (x, y, z) => 'snow'`（濡れたコンクリートは `'wet'`）と `world.soundEnv = { out: 'field', amb: 'outskirts' }`
- 地下の響きは、天井のある低い場所の広さから自動で選びます（大空間・細長い廊下・坑道）。場所を決めて指定したいときは `world.soundPlaces = [[x0, z0, x1, z1, y0, y1, 'vault']]`（`'gallery'`・`'tunnel'`・`'hall'`・`'room'` も可。高さは頭の位置）
- 出撃中に展開しておくのは、そのマップで要るファイルと、いま鳴っている曲だけです（PC で最大約 150 MB、スマホで最大約 116 MB）。探索と戦闘の曲・節目の曲（`audio-bank.js` の `NAPS`）は圧縮したまま手元に残し、鳴らす時に展開します（0.1〜0.4 秒）。**曲を増やす時は `NAPS` に足す**と、この量は増えません
- 絵の動きに合わせて呼ぶ短い音（バタフライナイフ `balisong_open / flip / close` など）は、**呼ばれた瞬間に当たる**ように録音の頭を切ってあります。前ぶれや一連の動作を 1 つの録音に入れると、その分だけ音が遅れます。連なりは、動きの側が 1 回ずつ呼んで作ります
- 同じ床を歩く人の足音は、水平から 20 度より下へは下げません（`_feet`）。真下に近いほど、頭の形の処理が高い音を削って左右の差を縮めるためです。明るさの付け方は `SCRAPE`
