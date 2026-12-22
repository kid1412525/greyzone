// ============================================================
// GREYZONE — map registry (metadata only, no geometry).
// Used by the deploy dialog (src/ui/map-select.js), Game.startRaid / loadMap (raid time)
// and the tactical map. Geometry lives in src/maps/<id>.js (outskirts: outskirts.js + outskirts-b.js + outskirts-kit.js; harbor: harbor.js + harbor-port.js + harbor-ship.js + harbor-kit.js; dam: dam.js + dam-terrain.js + dam-kit.js + dam-body.js + dam-power.js + dam-village.js).
// ============================================================

export const MAPS = {
  outskirts: {
    id: 'outskirts',
    name: '旧第七物流区画',
    en: 'LOGISTICS ZONE 7',
    desc: '丘陵と涸れ沢に倉庫群・コンテナヤード・軍駐屯地・貨物駅が点在する旧物流拠点。屋上やクレーン、無線塔など高所も多く、中〜遠距離の撃ち合いが中心。',
    level: 1,
    time: 20 * 60,
    size: '330m 四方',
    style: '屋外中心・中〜遠距離',
    threat: 2,
    exfil: '4か所（うち3か所が開放）',
    features: ['中央倉庫', 'コンテナヤード', '軍駐屯地', '無線塔', '貨物駅'],
  },
  facility: {
    id: 'facility',
    name: '北方研究施設',
    en: 'NORTHERN RESEARCH SITE',
    desc: '雪に埋もれた放棄研究所。地下1階〜屋上の三層構造の研究棟と地下駐車場、フェンスと監視塔に囲まれた構内。屋内の近接戦が多い。東壁の非常階段・北壁の破孔・崩落した床が正面玄関以外の侵入路になる。非常電源を復旧すれば地下搬出トンネルが開き、所持現金で屋上へ回収ヘリを呼ぶこともできる。',
    level: 8,
    time: 25 * 60,
    size: '220m 四方',
    style: '屋内中心・近〜中距離',
    threat: 3,
    exfil: '5か所（条件付き2か所を含む）',
    features: ['研究棟（B1〜屋上）', '地下駐車場', '非常階段・壁の破孔', '要電源 搬出トンネル', '有料 回収ヘリ'],
  },
  metro: {
    id: 'metro',
    name: '霧ヶ崎旧市街',
    en: 'KIRIGASAKI OLD TOWN',
    desc: '廃駅「霧ヶ崎」の上に密集する旧市街。地上は電線の垂れる路地と商店街・飲み屋横丁、稲荷の祠、多層ビル（ホテル屋上・立体駐車場）、大通りをまたぐ歩道橋。地下は改札・ホーム・放置列車・トンネル。駅出口の階段3か所・ホテル地下連絡口・保守階段・崩落孔で地上と地下がつながる。地下は暗く、照明は一部しか生きていない。施錠された質屋の金庫室と信号制御室がある。',
    level: 12,
    time: 22 * 60,
    size: '180m 四方（地上＋地下1層）',
    style: '市街地・地下 近〜中距離',
    threat: 4,
    exfil: '6か所＋条件付き（地下2か所を含む・3か所が開放）',
    features: ['地下鉄駅（改札・ホーム）', '放置列車', '崩落孔スロープ', '商店街・飲み屋横丁', 'ホテル屋上', '立体駐車場', '歩道橋'],
    preview: `<svg viewBox="0 0 120 120" class="gz-ms-svg">
    <rect x="4" y="4" width="112" height="112" fill="#2e2f2c"/>
    <rect x="4.0" y="55.0" width="112.0" height="10.0" fill="#4a4a46"/><rect x="26.4" y="12.7" width="3.7" height="84.6" fill="#4a4a46"/><rect x="91.1" y="4.0" width="3.7" height="93.3" fill="#4a4a46"/>
    <rect x="4.0" y="15.2" width="112.0" height="3.7" fill="#4a4a46"/><rect x="4.0" y="91.1" width="112.0" height="3.7" fill="#4a4a46"/>
    <rect x="43.8" y="32.6" width="32.4" height="21.2" fill="#6b6658" opacity=".55"/>
    <rect x="35.1" y="53.8" width="49.8" height="12.4" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/><rect x="5.2" y="57.5" width="29.9" height="5.0" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/><rect x="84.9" y="57.5" width="29.9" height="5.0" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/>
    <rect x="45.1" y="43.8" width="29.9" height="10.0" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/><rect x="74.9" y="43.8" width="7.5" height="2.5" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/>
    <rect x="18.9" y="45.1" width="6.2" height="17.4" fill="rgba(200,160,32,.45)"/><rect x="77.4" y="55.0" width="5.0" height="3.7" fill="rgba(200,160,32,.45)"/>
    <rect x="31.4" y="21.4" width="10.0" height="10.0" fill="#5b5e55" stroke="#16171a" stroke-width="1.5"/><rect x="45.1" y="21.4" width="14.9" height="8.7" fill="#6c5040" opacity=".85"/><rect x="60.2" y="21.4" width="14.7" height="8.7" fill="#6c5040" opacity=".85"/><rect x="78.7" y="30.1" width="10.0" height="14.9" fill="#5b5e55" stroke="#16171a" stroke-width="1.5"/><rect x="77.4" y="20.2" width="11.2" height="7.5" fill="#55574f" opacity=".8"/>
    <rect x="97.3" y="20.2" width="17.4" height="14.9" fill="none" stroke="#9aa0a0"/><rect x="98.6" y="38.8" width="14.9" height="12.4" fill="#5b5e55"/><rect x="7.7" y="21.4" width="8.7" height="7.5" fill="#6c5040" opacity=".85"/><rect x="6.5" y="43.8" width="8.7" height="8.7" fill="#6c5040" opacity=".85"/><rect x="31.4" y="33.9" width="10.0" height="7.5" fill="#55574f" opacity=".8"/><rect x="34.5" y="44.4" width="6.2" height="5.6" fill="#55574f" opacity=".8"/><rect x="78.7" y="47.6" width="10.0" height="4.4" fill="#55574f" opacity=".8"/>
    <rect x="32.6" y="72.4" width="18.7" height="14.9" fill="#5b5e55"/><rect x="63.7" y="74.9" width="14.9" height="12.4" fill="#5b5e55" stroke="#16171a" stroke-width="1.5"/><rect x="81.2" y="71.2" width="8.7" height="13.7" fill="#5b5e55"/><rect x="97.3" y="71.2" width="16.2" height="16.2" fill="#5b5e55"/><rect x="6.5" y="72.4" width="14.9" height="13.7" fill="#6c5040" opacity=".85"/><rect x="53.2" y="73.7" width="8.7" height="13.7" fill="#55574f" opacity=".8"/><rect x="31.4" y="66.8" width="19.9" height="2.8" fill="#55574f" opacity=".8"/><rect x="73.7" y="66.8" width="5.0" height="5.6" fill="#55574f" opacity=".8"/>
    <rect x="88.0" y="53.2" width="1.5" height="13.7" fill="#8aa69a"/><rect x="62.5" y="66.8" width="4.4" height="6.8" fill="#a8402e" opacity=".7"/><rect x="6.5" y="97.3" width="10.0" height="8.1" fill="#55574f" opacity=".8"/><rect x="21.4" y="97.3" width="8.7" height="8.1" fill="#55574f" opacity=".8"/><rect x="35.1" y="97.3" width="8.7" height="8.1" fill="#55574f" opacity=".8"/><rect x="48.8" y="97.3" width="10.0" height="8.1" fill="#55574f" opacity=".8"/><rect x="63.7" y="97.3" width="8.7" height="8.1" fill="#55574f" opacity=".8"/><rect x="77.4" y="97.3" width="10.0" height="8.1" fill="#55574f" opacity=".8"/><rect x="92.4" y="97.3" width="8.7" height="8.1" fill="#55574f" opacity=".8"/><rect x="104.8" y="97.3" width="10.0" height="8.1" fill="#55574f" opacity=".8"/><rect x="6.5" y="5.2" width="12.4" height="7.5" fill="#55574f" opacity=".8"/><rect x="23.9" y="5.2" width="8.7" height="7.5" fill="#55574f" opacity=".8"/><rect x="36.4" y="5.2" width="7.5" height="7.5" fill="#55574f" opacity=".8"/><rect x="51.3" y="5.2" width="8.7" height="7.5" fill="#55574f" opacity=".8"/><rect x="65.0" y="5.2" width="11.2" height="7.5" fill="#55574f" opacity=".8"/><rect x="79.9" y="5.2" width="8.7" height="7.5" fill="#55574f" opacity=".8"/><rect x="98.6" y="5.2" width="16.2" height="7.5" fill="#55574f" opacity=".8"/>
    <rect x="58.8" y="40.099999999999994" width="2.4" height="2.4" fill="#78aac8"/>
    <rect x="70.0" y="67.5" width="2.4" height="2.4" fill="#78aac8"/>
    <rect x="40.099999999999994" y="67.5" width="2.4" height="2.4" fill="#78aac8"/>
    <rect x="80.0" y="40.099999999999994" width="2.4" height="2.4" fill="#78aac8"/>
    <rect x="108.6" y="43.9" width="2.4" height="2.4" fill="#78aac8"/>
    <circle cx="47.6" cy="4.9" r="3" fill="#8fbf5f"/><circle cx="115.1" cy="60.0" r="3" fill="#8fbf5f"/><circle cx="32.6" cy="115.1" r="3" fill="#8fbf5f"/><circle cx="4.9" cy="37.6" r="3" fill="#8fbf5f"/>
    <circle cx="112.9" cy="60.0" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/><circle cx="7.1" cy="60.9" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
  </svg>`,
  },
  harbor: {
    id: 'harbor',
    name: '灰浦港',
    en: 'HAIURA HARBOR',
    desc: '引き潮の漁港とコンテナ埠頭。岸壁の上は魚市場・冷凍倉庫・コンテナターミナル・漁村の路地、岸壁の下は水の引いた干潟で、スロープや石段、低い岸壁のよじ登りで行き来できる。岸壁に座礁した貨物船「第八灰浦丸」は甲板・船橋・船倉・機関室まで入れる近接戦の巣で、密輸船長「黒潮」が根城にしている。ガントリークレーンと防波堤の灯台からは港内を一望でき、遠距離の撃ち合いになる。カード室は青（冷凍室）・黄（保税庫）・赤（船長室）の三段階。',
    level: 18,
    time: 25 * 60,
    size: '240m 四方（岸壁＋干潟＋船内3層）',
    style: '港湾・船内 近〜遠距離',
    threat: 5,
    exfil: '8か所（通常4・うち3か所開放／条件付き4）',
    features: ['座礁した貨物船', '干潟（引き潮）', 'ガントリークレーン', '灯台と防波堤', '魚市場', '冷凍倉庫', 'コンテナターミナル', '冠水アンダーパス'],
    preview: `<svg viewBox="0 0 120 120" class="gz-ms-svg">
    <rect x="4.0" y="4.0" width="112.0" height="112.0" fill="#2e2f2c"/>
    <rect x="15.2" y="64.7" width="87.7" height="37.3" fill="#3a4a50"/>
    <rect x="94.5" y="102.0" width="8.4" height="4.7" fill="#3a4a50"/>
    <rect x="4.0" y="106.7" width="112.0" height="9.3" fill="#31434a"/>
    <rect x="15.2" y="102.0" width="79.3" height="4.7" fill="#55574f"/>
    <rect x="87.1" y="99.2" width="7.5" height="7.5" fill="#55574f"/>
    <rect x="4.0" y="39.5" width="112.0" height="3.7" fill="#4a4a46"/>
    <rect x="48.8" y="6.8" width="3.7" height="32.7" fill="#4a4a46"/>
    <rect x="4.0" y="4.0" width="112.0" height="2.8" fill="#55574f"/>
    <rect x="57.2" y="64.7" width="31.7" height="6.5" fill="#6b6658" stroke="#16171a" stroke-width="1"/>
    <rect x="59.5" y="65.1" width="7.5" height="5.6" fill="#8a8676"/>
    <rect x="69.8" y="66.5" width="5.6" height="2.8" fill="#16171a"/>
    <rect x="79.1" y="66.5" width="5.6" height="2.8" fill="#16171a"/>
    <rect x="27.3" y="46.9" width="19.6" height="14.0" fill="#5b5e55" stroke="#16171a" stroke-width="1"/>
    <rect x="55.3" y="13.3" width="10.3" height="16.8" fill="#5b5e55"/>
    <rect x="68.4" y="13.3" width="10.3" height="14.9" fill="#5b5e55" stroke="#78aac8" stroke-width="1"/>
    <rect x="38.5" y="22.7" width="7.5" height="8.4" fill="#6c5040"/>
    <rect x="94.5" y="46.0" width="7.5" height="7.5" fill="#5b5e55"/>
    <rect x="90.8" y="46.0" width="3.7" height="3.7" fill="#6c5040"/>
    <rect x="82.4" y="10.1" width="11.7" height="2.3" fill="#7a5a3a" opacity=".85"/>
    <rect x="97.3" y="10.1" width="11.7" height="2.3" fill="#4a6a7a" opacity=".85"/>
    <rect x="82.4" y="14.7" width="11.7" height="2.3" fill="#7a5a3a" opacity=".85"/>
    <rect x="97.3" y="14.7" width="11.7" height="2.3" fill="#4a6a7a" opacity=".85"/>
    <rect x="82.4" y="19.4" width="11.7" height="2.3" fill="#7a5a3a" opacity=".85"/>
    <rect x="97.3" y="19.4" width="11.7" height="2.3" fill="#4a6a7a" opacity=".85"/>
    <rect x="82.4" y="24.1" width="11.7" height="2.3" fill="#7a5a3a" opacity=".85"/>
    <rect x="97.3" y="24.1" width="11.7" height="2.3" fill="#4a6a7a" opacity=".85"/>
    <rect x="6.3" y="8.7" width="4.7" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="12.9" y="8.7" width="4.7" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="19.4" y="8.7" width="4.7" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="25.9" y="8.7" width="4.7" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="6.3" y="16.1" width="5.6" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="13.8" y="16.1" width="4.7" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="20.3" y="16.1" width="5.1" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="27.3" y="16.1" width="4.7" height="4.2" fill="#6c5040" opacity=".85"/>
    <rect x="6.3" y="23.6" width="6.5" height="4.7" fill="#6c5040" opacity=".85"/>
    <rect x="14.7" y="23.6" width="5.1" height="4.7" fill="#6c5040" opacity=".85"/>
    <rect x="21.7" y="23.6" width="5.6" height="4.7" fill="#6c5040" opacity=".85"/>
    <rect x="29.2" y="23.6" width="4.7" height="4.7" fill="#6c5040" opacity=".85"/>
    <rect x="69.3" y="57.7" width="6.5" height="6.1" fill="none" stroke="#b0562a" stroke-width="1.2"/>
    <rect x="78.7" y="57.7" width="6.5" height="6.1" fill="none" stroke="#b0562a" stroke-width="1.2"/>
    <rect x="107.6" y="69.3" width="5.6" height="5.6" fill="#9aa0a0"/>
    <rect x="107.6" y="77.7" width="5.6" height="5.6" fill="#9aa0a0"/>
    <rect x="89.4" y="100.6" width="2.8" height="2.8" fill="#e4e2da"/>
    <rect x="17.1" y="64.7" width="3.7" height="7.5" fill="rgba(200,160,32,.5)"/>
    <rect x="50.7" y="64.7" width="1.9" height="1.9" fill="rgba(200,160,32,.5)"/>
    <rect x="94.5" y="64.7" width="2.8" height="3.3" fill="rgba(200,160,32,.5)"/>
    <rect x="41.3" y="98.7" width="2.8" height="3.3" fill="rgba(200,160,32,.5)"/>
    <circle cx="4.7" cy="41.3" r="3" fill="#8fbf5f"/>
    <circle cx="115.3" cy="41.3" r="3" fill="#8fbf5f"/>
    <circle cx="109.5" cy="105.5" r="3" fill="#8fbf5f"/>
    <circle cx="25.5" cy="65.7" r="3" fill="#8fbf5f"/>
    <circle cx="93.1" cy="104.8" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
    <circle cx="50.7" cy="5.6" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
    <circle cx="115.1" cy="78.7" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
  </svg>`,
  },
  dam: {
    id: 'dam',
    name: '灰沢ダム',
    en: 'HAISAWA DAM',
    desc: '山あいの重力式コンクリートダムと水力発電所。堤高36mの天端道路は端から端まで見通せる狙撃の回廊で、洪水吐きの上の巻上機デッキと両岸の袖部がにらみ合う。堤体の中には暗く湿った監査廊が上下2段に走り、東の階段塔と西の昇降機（発電所で所内電源を入れると動く）が天端と谷底をつなぐ。谷底には発電機2台の発電所と開閉所、川と橋、西岸の段丘には職員宿舎と旧小学校、北西の小山に神社。巻上機室で放流操作をするとサイレンが全域に鳴り響き、放流に乗って作業艇で下れる。カード室は青（継電器室）・黄（操作室）・赤（計測室）の三段階。',
    level: 22,
    time: 25 * 60,
    size: '260m 四方（高低差36m＋堤体内2層）',
    style: '山岳・巨大構造物 近〜超遠距離',
    threat: 5,
    exfil: '8か所（通常4・うち3か所開放／条件付き4）',
    features: ['堤高36mのダム', '天端道路と巻上機デッキ', '監査廊（堤体内）', '昇降機（要電源）', '発電所と開閉所', '鉄管路の大階段', '貯水池と取水塔', '職員宿舎・神社'],
    preview: `<svg viewBox="0 0 120 120" class="gz-ms-svg">
    <rect x="4.0" y="4.0" width="112.0" height="112.0" fill="#2c3327"/>
    <polygon points="4.0,4.0 34.2,4.0 35.9,34.2 42.8,60.0 29.8,79.0 29.0,116.0 4.0,116.0" fill="#232a20"/>
    <polygon points="116.0,4.0 93.6,4.0 90.2,34.2 77.2,60.0 90.2,79.0 91.0,116.0 116.0,116.0" fill="#232a20"/>
    <polygon points="29.8,79.0 90.2,79.0 91.9,94.5 91.0,116.0 29.0,116.0 28.1,94.5" fill="#2f4a56"/>
    <polyline points="60.0,53.1 57.4,44.5 55.3,38.5 54.4,29.8 55.7,16.9 57.4,4.0" fill="none" stroke="#3a5a66" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="54.0" y="53.1" width="12.0" height="11.2" fill="#3a5a66"/>
    <polygon points="29.8,75.5 90.2,75.5 74.6,64.3 45.4,64.3" fill="#8f8f86"/>
    <rect x="54.0" y="64.3" width="12.0" height="11.2" fill="#6a7e86"/>
    <rect x="29.8" y="75.5" width="60.4" height="3.5" fill="#d2cfc2"/>
    <rect x="44.1" y="72.9" width="3.4" height="2.6" fill="#b9b6aa"/>
    <rect x="72.5" y="72.9" width="3.4" height="2.6" fill="#b9b6aa"/>
    <rect x="53.5" y="75.1" width="13.0" height="4.3" fill="none" stroke="#e8e4d6" stroke-width="0.8"/>
    <polyline points="4.0,77.2 29.8,77.2" fill="none" stroke="#5a5a54" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="90.2,77.2 96.2,77.2 102.2,72.9 105.7,64.3 107.0,51.4 106.5,32.4 107.4,23.8 110.8,16.1 116.0,13.5" fill="none" stroke="#5a5a54" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="12.6,75.5 9.6,69.5 8.3,60.9 8.3,48.8 9.2,36.7 10.5,26.4 12.6,20.4 17.8,17.4 25.5,16.1 33.3,14.8 40.2,15.2 43.6,17.8 45.4,29.8 46.6,40.2 48.4,60.0" fill="none" stroke="#5a5a54" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="40.2,15.2 41.9,9.2 42.8,4.0" fill="none" stroke="#5a5a54" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="46.6,41.0 66.9,40.2 69.5,56.6" fill="none" stroke="#5a5a54" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="66.9,40.2 66.0,32.4 68.2,16.9" fill="none" stroke="#5a5a54" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="97.0,79.8 95.3,85.0 94.0,104.8 94.5,116.0" fill="none" stroke="#6a6458" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="20.4,85.8 24.7,96.2 25.5,104.8" fill="none" stroke="#6a6458" stroke-width="1.2" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="85.0,32.9 102.2,32.9" fill="none" stroke="#7d8f86" stroke-width="1.0" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="85.0,31.1 102.2,31.1" fill="none" stroke="#7d8f86" stroke-width="1.0" stroke-linejoin="round" stroke-linecap="round"/>
    <polyline points="85.0,35.0 102.2,35.0" fill="none" stroke="#c8a020" stroke-width="0.6" stroke-linejoin="round" stroke-linecap="round"/>
    <rect x="70.3" y="26.4" width="13.8" height="11.2" fill="#a8a498"/>
    <rect x="84.6" y="16.5" width="3.4" height="2.8" fill="#a8a498"/>
    <rect x="102.5" y="29.8" width="2.3" height="4.4" fill="#a8a498"/>
    <rect x="15.2" y="67.8" width="8.6" height="5.1" fill="#b8b4a6"/>
    <rect x="9.2" y="80.2" width="5.1" height="3.5" fill="#8a887c"/>
    <rect x="15.2" y="26.4" width="10.3" height="3.4" fill="#b0a890"/>
    <rect x="15.2" y="33.3" width="10.3" height="3.4" fill="#b0a890"/>
    <rect x="16.9" y="40.2" width="10.4" height="4.0" fill="#8a5a4a"/>
    <rect x="19.1" y="6.4" width="2.1" height="1.9" fill="#4f6a5c"/>
    <rect x="22.1" y="93.6" width="3.4" height="3.4" fill="#5c7a8a"/>
    <rect x="96.2" y="72.9" width="2.6" height="1.7" fill="#a8a498"/>
    <rect x="38.5" y="34.2" width="3.0" height="1.5" fill="#c9cdc6"/>
    <rect x="38.0" y="37.6" width="2.6" height="2.2" fill="#7a4a3a"/>
    <rect x="71.2" y="9.2" width="19.0" height="11.2" fill="none" stroke="#8a8f8c" stroke-width="0.6" stroke-dasharray="1.5 1"/>
    <rect x="27.0" y="97.7" width="9.0" height="0.9" fill="#8a6a4a"/>
    <circle cx="80.7" cy="83.0" r="2" fill="#a9a79b"/>
    <rect x="84.7" y="16.3" width="3.2" height="3.2" fill="none" stroke="#3a78c0" stroke-width="1.2"/>
    <rect x="16.2" y="69.2" width="3.2" height="3.2" fill="none" stroke="#d8b830" stroke-width="1.2"/>
    <rect x="57.5" y="70.9" width="3.2" height="3.2" fill="none" stroke="#c03030" stroke-width="1.2"/>
    <circle cx="5.5" cy="77.2" r="3" fill="#8fbf5f"/>
    <circle cx="42.6" cy="5.5" r="3" fill="#8fbf5f"/>
    <circle cx="114.7" cy="13.5" r="3" fill="#8fbf5f"/>
    <circle cx="94.7" cy="114.5" r="3" fill="#8fbf5f"/>
    <circle cx="58.7" cy="30.3" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
    <circle cx="27.7" cy="97.2" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
    <circle cx="52.4" cy="61.7" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
    <circle cx="21.2" cy="74.4" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
  </svg>`,
  },
};

export const MAP_ORDER = ['outskirts', 'facility', 'metro', 'harbor', 'dam'];
export const DEFAULT_MAP = 'outskirts';
export const mapMeta = (id) => MAPS[id] || MAPS[DEFAULT_MAP];
