# 53 豆知識60本の再確認

**直す豆知識は0件。** 60本とも、今の版でもそのまま正しい。`tips-fixes.json` は空の配列 `[]`。

- 確かめた版: 公開リポジトリ `kid1412525/greyzone` の main `c0edadd039fac7d597f3bad88caa2d80737676e6`（依頼の 17a3a1f6 より後の変更も入っている）
- 前に確かめた版: `57dbd262`。2つの版の間の差分を見た
- `docs/duet/tips.json` は納品した物と同じ。`src/tips.js` の60本の文とも一致
- 根拠にした場所は143か所（30ファイル）。中身が変わった場所は0、同じ行のまま122、行番号だけ動いた物21（豆知識12本ぶん）
- 確かめ方: ソースを読んだだけで、ゲームは動かしていない

## 引用した行の外で変わった規則

出撃から10秒は、撃つか大きな音を立てるまで、敵はこちらを見つけない（`src/bots.js:251`、`src/bots.js:822-823`、`src/main.js:672`）。関係しそうな豆知識を見直したが、どれも正しいまま。

- `all-34`（外れた弾でも気づかれる）: 撃った時点でこの10秒は終わり、弾の近くの敵は今までどおり気づく。消音器付きでも同じ
- `all-06`（左Altで足音が届きにくい）: 10秒の間も足音は聞かれる
- `all-39`、`all-40`、`all-29`（見つかる距離、窓ガラス、ボスと護衛）: 判定の式は変わっていない

この新しい規則は、60本のどれにも書いていない。

## 行番号だけ動いた根拠

文は直さなくてよい。`docs/duet/tips.json` の `source` を新しくしたいときだけ使う。

| id | 前 | 今 |
|---|---|---|
| all-01 | `src/player.js:828-836` | `src/player.js:831-839` |
| all-01 | `src/player.js:838-846` | `src/player.js:841-849` |
| all-04 | `src/player.js:790-793` | `src/player.js:793-796` |
| all-12 | `src/main.js:964-967` | `src/main.js:965-968` |
| all-12 | `src/main.js:825` | `src/main.js:826` |
| all-12 | `src/main.js:888` | `src/main.js:889` |
| all-18 | `src/main.js:491-497` | `src/main.js:492-498` |
| all-26 | `src/main.js:514` | `src/main.js:515` |
| all-34 | `src/main.js:771-777` | `src/main.js:772-778` |
| all-34 | `src/bots.js:291-306` | `src/bots.js:292-307` |
| all-35 | `src/main.js:97` | `src/main.js:98` |
| all-35 | `src/main.js:873-881` | `src/main.js:874-882` |
| all-39 | `src/bots.js:254-259` | `src/bots.js:255-260` |
| all-40 | `src/bots.js:276-281` | `src/bots.js:277-282` |
| facility-01 | `src/maps/facility.js:1741-1744` | `src/maps/facility.js:1765-1768` |
| facility-01 | `src/maps/facility.js:1757-1801` | `src/maps/facility.js:1781-1825` |
| facility-01 | `src/maps/facility.js:1886` | `src/maps/facility.js:1910` |
| facility-02 | `src/maps/facility.js:37` | `src/maps/facility.js:39` |
| facility-02 | `src/maps/facility.js:1769-1782` | `src/maps/facility.js:1793-1806` |
| facility-02 | `src/maps/facility.js:1808-1828` | `src/maps/facility.js:1832-1852` |
| harbor-03 | `src/bots.js:458` | `src/bots.js:459` |
