// ============================================================
// GREYZONE — map registry (metadata only, no geometry).
// Used by the deploy dialog (src/ui/map-select.js), Game.startRaid / loadMap (raid time)
// and the tactical map. Geometry lives in src/maps/<id>.js (outskirts: outskirts.js + outskirts-b.js + outskirts-kit.js; harbor: harbor.js + harbor-port.js + harbor-ship.js + harbor-kit.js).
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
};

export const MAP_ORDER = ['outskirts', 'facility', 'metro', 'harbor'];
export const DEFAULT_MAP = 'outskirts';
export const mapMeta = (id) => MAPS[id] || MAPS[DEFAULT_MAP];
