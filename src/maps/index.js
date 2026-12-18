// ============================================================
// GREYZONE — map registry (metadata only, no geometry).
// Used by the deploy dialog (src/ui/map-select.js), Game.startRaid / loadMap (raid time)
// and the tactical map. Geometry lives in src/maps/<id>.js (outskirts: outskirts.js + outskirts-b.js + outskirts-kit.js).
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
    desc: '廃駅「霧ヶ崎」の上に密集する旧市街。地上は路地と多層ビル（ホテル屋上・立体駐車場）、地下は改札・ホーム・放置列車・トンネル。階段と崩落孔で地上と地下がつながる。地下は暗く、照明は一部しか生きていない。施錠された質屋の金庫室と信号制御室がある。',
    level: 12,
    time: 22 * 60,
    size: '180m 四方（地上＋地下1層）',
    style: '市街地・地下 近〜中距離',
    threat: 4,
    exfil: '6か所＋条件付き（地下2か所を含む・3か所が開放）',
    features: ['地下鉄駅（改札・ホーム）', '放置列車', '崩落孔スロープ', 'ホテル屋上', '立体駐車場'],
    preview: `<svg viewBox="0 0 120 120" class="gz-ms-svg">
    <rect x="4" y="4" width="112" height="112" fill="#2e2f2c"/>
    <rect x="4" y="56" width="112" height="9" fill="#4a4a46"/><rect x="28" y="4" width="4" height="112" fill="#4a4a46"/><rect x="87" y="4" width="4" height="112" fill="#4a4a46"/>
    <rect x="4" y="18" width="112" height="3" fill="#4a4a46"/><rect x="4" y="88" width="112" height="3" fill="#4a4a46"/>
    <rect x="38" y="57" width="44" height="11" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/><rect x="5" y="58" width="33" height="5" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/><rect x="82" y="58" width="33" height="5" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/>
    <rect x="47" y="46" width="26" height="9" fill="none" stroke="#78aac8" stroke-dasharray="3 2"/>
    <rect x="23" y="47" width="6" height="15" fill="rgba(200,160,32,.45)"/>
    <rect x="33" y="27" width="9" height="9" fill="#5b5e55" stroke="#16171a"/><rect x="47" y="27" width="26" height="8" fill="#6c5040" opacity=".85"/><rect x="77" y="34" width="9" height="13" fill="#5b5e55" stroke="#16171a" stroke-width="1.5"/>
    <rect x="93" y="25" width="16" height="13" fill="none" stroke="#9aa0a0"/><rect x="93" y="41" width="14" height="11" fill="#5b5e55"/>
    <rect x="35" y="71" width="17" height="13" fill="#5b5e55"/><rect x="63" y="73" width="13" height="11" fill="#5b5e55" stroke="#16171a" stroke-width="1.5"/><rect x="93" y="70" width="14" height="14" fill="#5b5e55"/><rect x="7" y="71" width="13" height="12" fill="#5b5e55"/>
    <circle cx="49" cy="9" r="3" fill="#8fbf5f"/><circle cx="116" cy="60" r="3" fill="#8fbf5f"/><circle cx="36" cy="116" r="3" fill="#8fbf5f"/><circle cx="4" cy="40" r="3" fill="#8fbf5f"/>
    <circle cx="107" cy="60" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/><circle cx="13" cy="61" r="2.5" fill="none" stroke="#8fbf5f" stroke-width="1.5"/>
  </svg>`,
  },
};

export const MAP_ORDER = ['outskirts', 'facility', 'metro'];
export const DEFAULT_MAP = 'outskirts';
export const mapMeta = (id) => MAPS[id] || MAPS[DEFAULT_MAP];
