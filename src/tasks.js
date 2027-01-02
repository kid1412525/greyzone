// ============================================================
// GREYZONE — 依頼 (tasks): quest-giver contacts, task chains,
// objective tracking in raid and the accept / hand-over / report flow.
// State: profile.progress.tasks = { active: { id: { p:[counts] } }, done:[ids], seen:[ids] }
// ============================================================
import { earn } from './econ-funds.js';
import { ITEMS } from './items.js';
import { newItem, addAllOrNone } from './inventory.js';
import { stashGrids } from './stash-box.js';
import { hasLock } from './keycase.js';
import { goalsRaidStart, goalsKill, goalsRaidEnd } from './goals.js';   // daily / weekly objectives
import { checkAchievements, currentTitle } from './achievements.js';   // achievements / titles
import {
  ensureProgress, addXP, levelInfo, playerLevel, notify, on, emit,
  skillUse, raidXP, resetRaidXP, raidAddXP,
} from './progress.js';

// ------------------------------------------------------------ contacts
export const GIVERS = {
  haisagi: { name: '補給屋「灰鷺」', en: 'QUARTERMASTER', mark: '灰', blurb: '拠点の補給担当。物資と弾が回れば何でもいい、が口癖。' },
  shirakaba: { name: '衛生兵「白樺」', en: 'FIELD MEDIC', mark: '白', blurb: '元野戦病院の衛生兵。生きて帰る者にだけ仕事を回す。' },
  yotaka: { name: '情報屋「夜鷹」', en: 'INFORMANT', mark: '鷹', blurb: '区画の噂と秘密を売り買いする。顔を見た者はいない。' },
};

// world areas (match the tactical map labels)
const AREA = {
  warehouse: { name: '中央倉庫', x: -2, z: 6, r: 22 },
  office: { name: '事務所棟', x: 92, z: -88, r: 16 },
  yard: { name: 'コンテナヤード', x: -104, z: 22, r: 26 },
  camp: { name: '軍駐屯地', x: -112, z: -112, r: 24 },
  gas: { name: '給油所', x: 104, z: 104, r: 14 },
  fuel: { name: '燃料タンク群', x: 22, z: 118, r: 16 },
  tower: { name: '無線塔', x: 128, z: 142, r: 18 },
  towerZone: { name: '無線塔周辺', x: 128, z: 142, r: 45 },
  rail: { name: '貨物駅', x: -96, z: 120, r: 22 },
  // 灰浦港 (maps/harbor.js) — `map` limits an area to one map (areas without it keep the old behaviour)
  hbShip: { name: '灰浦港の貨物船', map: 'harbor', x: 31, z: 17, r: 13 },
  hbShipZone: { name: '灰浦港の貨物船周辺', map: 'harbor', x: 31, z: 17, r: 42 },
  hbLight: { name: '灰浦港の灯台', map: 'harbor', x: 66, z: 90, r: 7 },
  hbMarket: { name: '灰浦港の魚市場', map: 'harbor', x: -49, z: -13, r: 16 },
  hbCrane: { name: '灰浦港のガントリークレーン', map: 'harbor', x: 27, z: 1.5, r: 9 },
  // 灰沢ダム (maps/dam.js) — y0/y1 pick one level of the dam
  dmCrest: { name: '灰沢ダムの天端', map: 'dam', x: 0, z: 40, r: 16, y0: 34, y1: 40 },
  dmDeck: { name: '灰沢ダムの巻上機デッキ', map: 'dam', x: 0, z: 40, r: 16, y0: 42, y1: 50 },
  dmControl: { name: '灰沢発電所の中央制御室', map: 'dam', x: 52, z: -74, r: 5, y0: 4, y1: 8 },
  dmGallery: { name: '灰沢ダムの下段監査廊', map: 'dam', x: 0, z: 33, r: 30, y0: 3, y1: 7.5 },
  dmShrine: { name: '灰沢神社', map: 'dam', x: -92.5, z: -118, r: 8 },
  dmDamZone: { name: '灰沢ダムの堤体と天端', map: 'dam', x: 0, z: 34, r: 78 },
  dmPowerZone: { name: '灰沢発電所の周辺', map: 'dam', x: 40, z: -80, r: 48 },
  // 天ノ岬射場 (maps/launch.js)
  lnPad: { name: '天ノ岬射場の発射台', map: 'launch', x: 54, z: -22, r: 17, y0: 10, y1: 14 },
  lnTrench: { name: '天ノ岬射場の火炎溝', map: 'launch', x: 54, z: -46, r: 34, y0: -4, y1: 2 },
  lnVab: { name: '天ノ岬射場の組立棟', map: 'launch', x: -82, z: -22, r: 24 },
  lnFiring: { name: '天ノ岬射場の発射管制室', map: 'launch', x: -74, z: 70, r: 22, y0: 4, y1: 8 },
  lnPadZone: { name: '天ノ岬射場の射点周辺', map: 'launch', x: 54, z: -22, r: 48 },
  // 宇宙基地「灰ノ海」 (maps/space.js)
  spDome: { name: '宇宙基地の中央ドーム', map: 'space', x: 0, z: 0, r: 16 },
  spCtrl: { name: '宇宙基地の管制棟', map: 'space', x: 0, z: -46, r: 16 },
  spHab: { name: '宇宙基地の居住棟', map: 'space', x: -40, z: 0, r: 24 },
  spMine: { name: '宇宙基地の採掘クレーター', map: 'space', x: 92, z: 56, r: 18 },
  spHangar: { name: '宇宙基地の格納庫と着陸場', map: 'space', x: 36, z: -64, r: 34 },
  spReactor: { name: '宇宙基地の原子炉ホール', map: 'space', x: 0, z: 52, r: 16 },
};
const inArea = (game, a, pos) => (!a.map || (game.world?.mapId || 'outskirts') === a.map) && Math.hypot(pos.x - a.x, pos.z - a.z) <= a.r && (a.y0 == null || (pos.y >= a.y0 && pos.y <= a.y1));   // y0/y1: optional height band (multi-level maps)

const KIND_LABEL = { drifter: '流民', mercenary: '傭兵', boss: '隊長「鉄壁」', guard: '護衛', b_kuroshio: '密輸船長「黒潮」', b_yamanari: '発破師「山鳴」', b_gesshoku: '船外重装兵「月蝕」', b_hakuen: '推進薬技師「白炎」', b_suzuran: '調合師「鈴蘭」', b_mogura: '保線班長「土竜」', b_fuka: '潜水夫「鱶」', b_sekimori: '水門番「堰守」', b_orihime: '整備主任「織女」', b_tobi: '回収班長「鳶」', b_nowaki: '気象班長「野分」', b_reiji: '発射管制長「零時」', b_kumabachi: '蜂飼い「熊蜂」', b_kodama: '漏水監視員「木霊」', b_shiranui: '火消し頭「不知火」', b_gento: '映写技師「幻灯」', b_ikari: '荷役頭「大錨」', b_nadare: '除雪隊長「雪崩」', b_tenbin: '重力技師「天秤」', b_rashin: '磁場技師「羅針」', b_yako: '灯台守「夜光」', b_raicho: '送電技師「雷鳥」' };
const FACTION_LABEL = { scav: '流民勢力', pmc: '傭兵' };
const CLS_LABEL = { pistol: '拳銃', smg: '短機関銃', rifle: 'ライフル', shotgun: '散弾銃', dmr: '狙撃銃', melee: '近接武器' };

// ------------------------------------------------------------ task definitions
// objective types: kill{n,kind?,faction?,cls?[],melee?,head?,area?} extract{n,via?} visit{area} hand{item,n} level{n} search{n} heal{n}
export const TASKS = [
  // ---- 灰鷺 (supply)
  { id: 'qm1', giver: 'haisagi', title: '初仕事', en: 'FIRST JOB',
    desc: '区画をうろつく流民どもが補給路を荒らしている。数を減らしてこい。腕を見せてもらおう。',
    obj: [{ type: 'kill', n: 3, kind: 'drifter' }],
    reward: { money: 30000, xp: 600, items: [['a_9fmj', 60], ['m_band', 2]] } },
  { id: 'qm2', giver: 'haisagi', title: '部品集め', en: 'SPARE PARTS', req: { tasks: ['qm1'] },
    desc: '工房の修理部品が尽きた。木箱や工具箱を漁って、使えそうな部品を持ってきてくれ。足りない分は買ってきても構わない。',
    obj: [{ type: 'search', n: 15 }, { type: 'hand', item: 'l_bolts', n: 2 }, { type: 'hand', item: 'l_wire', n: 1 }],
    reward: { money: 35000, xp: 800, items: [['md_vgrip', 1]] } },
  { id: 'qm3', giver: 'haisagi', title: '散弾の洗礼', en: 'BUCKSHOT BAPTISM', req: { tasks: ['qm2'], level: 3 },
    desc: '新しく仕入れた散弾銃の具合を確かめたい。近距離で使ってみて、感想を聞かせろ。',
    obj: [{ type: 'kill', n: 5, cls: ['shotgun'] }],
    reward: { money: 40000, xp: 1200, items: [['a_12slug', 20], ['a_12buck', 20]] } },
  { id: 'qm4', giver: 'haisagi', title: '燃料の確保', en: 'FUEL RUN', req: { tasks: ['qm3'], level: 5 },
    desc: '発電機の燃料が足りない。燃料タンク群の様子を見てきて、ついでに燃料缶をひとつ頼む。',
    obj: [{ type: 'visit', area: 'fuel' }, { type: 'hand', item: 'l_fuel', n: 1 }],
    reward: { money: 45000, xp: 2000, items: [['bp_large', 1]] } },
  { id: 'qm5', giver: 'haisagi', title: '鉄壁を崩せ', en: 'BREAK THE WALL', req: { tasks: ['qm4'], level: 8 },
    desc: '流民を束ねる隊長「鉄壁」が補給路を封鎖した。奴を排除しろ。護衛にも気をつけろ。',
    obj: [{ type: 'kill', n: 1, kind: 'boss' }, { type: 'kill', n: 2, kind: 'guard' }],
    reward: { money: 70000, xp: 4000, items: [['ar_heavy', 1]] } },
  { id: 'qm6', giver: 'haisagi', title: '古参兵', en: 'OLD HAND', req: { tasks: ['qm2'] },
    desc: '長く生き残る奴にはそれなりの品を回す。経験を積んだらまた来い。',
    obj: [{ type: 'level', n: 10 }],
    reward: { money: 55000, xp: 1500, items: [['hm_ball', 1]] } },

  // ---- 白樺 (medic)
  { id: 'md1', giver: 'shirakaba', title: '衛生兵の頼み', en: "MEDIC'S REQUEST",
    desc: '野戦病院の包帯が足りない。現地で見つけたものでも、買ったものでもいいから、分けてほしい。',
    obj: [{ type: 'hand', item: 'm_band', n: 2 }],
    reward: { money: 30000, xp: 500, items: [['m_kit', 1]] } },
  { id: 'md2', giver: 'shirakaba', title: '生きて帰れ', en: 'COME BACK ALIVE', req: { tasks: ['md1'] },
    desc: '死人に治療はできない。まずは生きて戻ってきなさい。二回、続けてでなくてもいい。',
    obj: [{ type: 'extract', n: 2 }],
    reward: { money: 30000, xp: 800, items: [['m_surg', 1]] } },
  { id: 'md3', giver: 'shirakaba', title: '処置の手順', en: 'FIELD TREATMENT', req: { tasks: ['md2'], level: 4 },
    desc: '傷は現場で塞ぐもの。作戦中に治療を重ねて、応急キットと鎮痛剤も届けてちょうだい。',
    obj: [{ type: 'heal', n: 4 }, { type: 'hand', item: 'm_kit', n: 1 }, { type: 'hand', item: 'm_pain', n: 1 }],
    reward: { money: 40000, xp: 1500, items: [['m_kit', 2]] } },
  { id: 'md4', giver: 'shirakaba', title: '静かなる刃', en: 'SILENT BLADE', req: { tasks: ['md3'] },
    desc: '銃声は人を呼ぶ。刃物で静かに片付ける術を覚えなさい。報酬に、私の古い相棒を譲るわ。',
    obj: [{ type: 'kill', n: 3, melee: true }],
    reward: { money: 35000, xp: 1800, melee: 'w_karambit' } },
  { id: 'md5', giver: 'shirakaba', title: '裏口の確保', en: 'BACK DOOR', req: { tasks: ['md4'], level: 7 },
    desc: '負傷者を逃がすための抜け道が要る。コンテナヤードの様子を見てから、西フェンスの破れ目から無事に脱出できるか確かめて。',
    obj: [{ type: 'extract', n: 1, via: '西フェンスの破れ目' }, { type: 'visit', area: 'yard' }],
    reward: { money: 50000, xp: 3000, items: [['m_surg', 2]] } },

  // ---- 夜鷹 (informant)
  { id: 'br1', giver: 'yotaka', title: '現地確認', en: 'SITE SURVEY',
    desc: '事務所棟と給油所に最近人の出入りがあるらしい。自分の目で確かめてこい。',
    obj: [{ type: 'visit', area: 'office' }, { type: 'visit', area: 'gas' }],
    reward: { money: 30000, xp: 700, items: [['md_reddot', 1]] } },
  { id: 'br2', giver: 'yotaka', title: '傭兵狩り', en: 'MERC HUNT', req: { tasks: ['br1'], level: 3 },
    desc: '区画に雇われの傭兵が入り込んでいる。雇い主を割り出す前に、まず数を減らしてくれ。',
    obj: [{ type: 'kill', n: 3, kind: 'mercenary' }],
    reward: { money: 40000, xp: 1500, items: [['a_556ap', 60]] } },
  { id: 'br3', giver: 'yotaka', title: '機密の回収', en: 'CLASSIFIED', req: { tasks: ['br2'] },
    desc: '金庫か書類棚に眠っている機密文書と暗号化ドライブが要る。現地で探しても、よそから買っても構わない。中身が本物ならそれでいい。',
    obj: [{ type: 'hand', item: 'l_docs', n: 1 }, { type: 'hand', item: 'l_hdd', n: 1 }],
    reward: { money: 50000, xp: 2000, items: [['md_4x', 1]] } },
  { id: 'br4', giver: 'yotaka', title: '狙撃手の目', en: "MARKSMAN'S EYE", req: { tasks: ['br3'], level: 6 },
    desc: '遠くから一発で黙らせる腕が欲しい。狙撃銃で頭を撃ち抜け。',
    obj: [{ type: 'kill', n: 4, cls: ['dmr'], head: true }],
    reward: { money: 45000, xp: 2500, items: [['md_8x', 1], ['a_762ap', 40]] } },
  { id: 'br5', giver: 'yotaka', title: '無線塔の掃討', en: 'TOWER SWEEP', req: { tasks: ['br4'], level: 10 },
    desc: '無線塔の周辺を掃除して、塔の下の抜け道から出ろ。そこが使えるかどうかで次の商売が決まる。',
    obj: [{ type: 'kill', n: 5, area: 'towerZone' }, { type: 'extract', n: 1, via: '無線塔下の抜け道' }],
    reward: { money: 80000, xp: 5000, items: [['w_lr84', 1]] } },
  // ---- 灰沢ダム (maps/dam.js)
  { id: 'dm1', giver: 'yotaka', title: '水の引いた谷', en: 'DRAWDOWN', req: { level: 18 },
    desc: '灰沢ダムの水位が下がって、沈んでいた旧道まで顔を出したらしい。天端道路、谷底の発電所の制御室、北西の山の神社——誰がどこに陣取っているか、三か所とも自分の目で見てこい。',
    obj: [{ type: 'visit', area: 'dmCrest' }, { type: 'visit', area: 'dmControl' }, { type: 'visit', area: 'dmShrine' }],
    reward: { money: 55000, xp: 4000, items: [['kc_dm_relay', 1]] } },
  { id: 'dm2', giver: 'haisagi', title: '堤体の底', en: 'THE DEEP GALLERY', req: { tasks: ['dm1'] },
    desc: 'ダムの腹の中に監査廊という点検通路がある。いちばん下の段まで下りて、中の様子を見てきてくれ。西の塔の昇降機は、発電所で所内電源を入れないと動かない。東の塔なら階段で下りられるが、長いぞ。堤体と天端にいる連中も、三人ほど片付けておいてくれ。',
    obj: [{ type: 'visit', area: 'dmGallery' }, { type: 'kill', n: 3, area: 'dmDamZone' }],
    reward: { money: 65000, xp: 4500, items: [['key_dm_tool', 1], ['m_kit', 2]] } },
  { id: 'dm3', giver: 'shirakaba', title: '発電所の灯', en: 'KEEP THE LIGHTS', req: { tasks: ['dm1'], level: 19 },
    desc: '発電所に居座った連中が、下流の集落へ送る電気を止めている。発電所と開閉所のまわりから追い出してほしい。',
    obj: [{ type: 'kill', n: 7, area: 'dmPowerZone' }],
    reward: { money: 70000, xp: 5000, items: [['m_surg2', 1], ['a_762ap', 60]] } },
  { id: 'dm4', giver: 'yotaka', title: '放流', en: 'OPEN THE GATES', req: { tasks: ['dm2'], level: 21 },
    desc: '洪水吐きの上、巻上機デッキの操作盤でゲートを開けろ。サイレンが鳴れば谷じゅうの敵が気付く。それでも放流が始まれば、発電所の放水口に乗り上げた作業艇が浮く——そいつで下れ。',
    obj: [{ type: 'visit', area: 'dmDeck' }, { type: 'extract', n: 1, via: '放流に乗る作業艇' }],
    reward: { money: 115000, xp: 7000, items: [['kc_dm_ops', 1]] } },
  { id: 'dm5', giver: 'yotaka', title: '不発処理', en: 'MISFIRE', req: { tasks: ['dm3'], level: 22 },
    desc: 'このダムの岩盤を割った発破師「山鳴」が、谷底の資材置き場を火薬庫にして居座っている。隠れた相手には発破を投げ込んでくる。同じ物陰に長居するな。奴を仕留めて、腰の発破器を持ち帰れ。',
    obj: [{ type: 'kill', n: 1, kind: 'b_yamanari' }, { type: 'hand', item: 'l_yamanari', n: 1 }],
    reward: { money: 130000, xp: 8500, items: [['kc_dm_ops', 1], ['a_12sabot', 40]] } },
  // ---- 灰浦港 (maps/harbor.js)
  { id: 'hb1', giver: 'yotaka', title: '引き潮の港', en: 'LOW TIDE', req: { level: 15 },
    desc: '灰浦港の潮が引いて、座礁した貨物船まで歩いて行けるようになった。貨物船、防波堤の灯台、魚市場——誰が居座っているのか見てこい。',
    obj: [{ type: 'visit', area: 'hbShip' }, { type: 'visit', area: 'hbLight' }, { type: 'visit', area: 'hbMarket' }],
    reward: { money: 45000, xp: 2500, items: [['a_762ap', 40]] } },
  { id: 'hb2', giver: 'haisagi', title: '密航ルート', en: 'BACK CHANNELS', req: { tasks: ['hb1'] },
    desc: '港の表門は見張られている。干潟の排水トンネルと、線路下の冠水アンダーパス——裏の出口が二つとも使えるか確かめてくれ。アンダーパスはバックパックを背負ったままでは潜れないぞ。',
    obj: [{ type: 'extract', n: 1, via: '干潟の排水トンネル' }, { type: 'extract', n: 1, via: '冠水アンダーパス' }],
    reward: { money: 50000, xp: 3000, items: [['kc_hb_cold', 1]] } },
  { id: 'hb3', giver: 'shirakaba', title: '甲板掃除', en: 'CLEAR THE DECK', req: { tasks: ['hb1'], level: 17 },
    desc: '貨物船の連中が、港に流れ着いた負傷者まで撃っている。船とその周りにいる奴らを減らしてくれ。クレーンの上からなら甲板がよく見える。',
    obj: [{ type: 'visit', area: 'hbCrane' }, { type: 'kill', n: 6, area: 'hbShipZone' }],
    reward: { money: 60000, xp: 4000, items: [['m_surg2', 1], ['m_kit', 2]] } },
  { id: 'hb4', giver: 'yotaka', title: '黒潮を沈めろ', en: 'SINK THE CAPTAIN', req: { tasks: ['hb3'], level: 20 },
    desc: '第八灰浦丸の船長「黒潮」は、沖の取引地点を六分儀の裏に刻んでいる。奴を仕留めて、その六分儀を持ち帰れ。汽笛が鳴ったら港じゅうが敵になると思え。',
    obj: [{ type: 'kill', n: 1, kind: 'b_kuroshio' }, { type: 'hand', item: 'l_kuroshio', n: 1 }],
    reward: { money: 125000, xp: 8000, items: [['kc_hb_bond', 1], ['a_762m', 40]] } },
  // ---- 天ノ岬射場 (maps/launch.js)
  { id: 'ln1', giver: 'yotaka', title: '残り九秒', en: 'T MINUS NINE', req: { level: 21 },
    desc: '岬の射場で、秒読みが残り九秒のまま止まっている。ロケットは立ったまま、誰も近寄らない。組立棟、管制室、発射台——止めたのが機械か人間か、見て回ってこい。',
    obj: [{ type: 'visit', area: 'lnVab' }, { type: 'visit', area: 'lnFiring' }, { type: 'visit', area: 'lnPad' }],
    reward: { money: 30000, xp: 3300, items: [['a_556ap', 60]] } },
  { id: 'ln2', giver: 'haisagi', title: '抜け道の下見', en: 'WAYS OFF THE CAPE', req: { tasks: ['ln1'] },
    desc: '射場の正門は目立ちすぎる。柵の破れ目と、火炎溝の底。人目につかない通り道が生きているか確かめてくれ。柵のほうは、背負い物があると引っかかるぞ。',
    obj: [{ type: 'visit', area: 'lnTrench' }, { type: 'extract', n: 1, via: '西柵の破れ目' }],
    reward: { money: 45000, xp: 3800, items: [['kc_ln_clean', 1]] } },
  { id: 'ln3', giver: 'shirakaba', title: '射点の掃除', en: 'CLEAR THE PAD', req: { tasks: ['ln1'], level: 23 },
    desc: '推進薬の残ったロケットの足元で、毎晩のように撃ち合いがあるの。一発それたら岬ごと消えるわ。射点のまわりから武装した連中を追い払って。',
    obj: [{ type: 'kill', n: 7, area: 'lnPadZone' }],
    reward: { money: 65000, xp: 5000, items: [['m_surg2', 1], ['kc_ln_dir', 1]] } },
  { id: 'ln4', giver: 'yotaka', title: '白い炎を消せ', en: 'PUT OUT THE WHITE FLAME', req: { tasks: ['ln3'], level: 26 },
    desc: '秒読みを止めたのは推進薬の技師だった男、「白炎」だ。銀の耐熱服で、煙と火を撒きながら近づいてくる。奴を仕留めて、首から下げた発射鍵を持ち帰れ。',
    obj: [{ type: 'kill', n: 1, kind: 'b_hakuen' }, { type: 'hand', item: 'l_hakuen', n: 1 }],
    reward: { money: 150000, xp: 9500, items: [['kc_ln_bunker', 1], ['a_762m', 40]] } },
  // ---- 宇宙基地「灰ノ海」 (maps/space.js)
  { id: 'sp1', giver: 'yotaka', title: '応答のない基地', en: 'NO ANSWER', req: { level: 22 },
    desc: '月の「灰ノ海」に建つ基地が、ひと月前から黙ったままだ。中央ドーム、管制棟、採掘クレーター——何が残っていて、誰が居座っているのか見てこい。外に出るときは酸素の残りから目を離すな。',
    obj: [{ type: 'visit', area: 'spDome' }, { type: 'visit', area: 'spCtrl' }, { type: 'visit', area: 'spMine' }],
    reward: { money: 50000, xp: 3500, items: [['a_556ap', 60]] } },
  { id: 'sp2', giver: 'shirakaba', title: '月からの試料', en: 'LUNAR SAMPLES', req: { tasks: ['sp1'] },
    desc: '月の氷には、地球では育たない薬の材料が閉じ込められているらしいの。氷の試料筒をひとつ、それと月の石をふたつ。溶かさずに持ち帰って。',
    obj: [{ type: 'hand', item: 'l_moonice', n: 1 }, { type: 'hand', item: 'l_moonrock', n: 2 }],
    reward: { money: 65000, xp: 4000, items: [['kc_sp_med', 1], ['m_surg2', 1]] } },
  { id: 'sp3', giver: 'haisagi', title: '軌道への近道', en: 'SHORTCUT TO ORBIT', req: { tasks: ['sp1'], level: 25 },
    desc: '基地の東に、荷物を軌道へ撃ち上げる磁気の大砲がある。止まった原子炉を起こせば、まだ動くはずだ。人間が乗っても平気かどうか——試してきてくれ。',
    obj: [{ type: 'visit', area: 'spReactor' }, { type: 'extract', n: 1, via: 'マスドライバー射出カプセル' }],
    reward: { money: 80000, xp: 5500, items: [['kc_sp_vault', 1]] } },
  { id: 'sp4', giver: 'yotaka', title: '蝕を終わらせろ', en: 'END THE ECLIPSE', req: { tasks: ['sp3'], level: 28 },
    desc: '基地を乗っ取ったのは、船外班を率いる重装兵「月蝕」だ。低い重力を使って、頭の上から降ってくる。奴の黒いバイザーを持ち帰れ。中に、通信が途絶えた日の記録が残っている。',
    obj: [{ type: 'kill', n: 1, kind: 'b_gesshoku' }, { type: 'hand', item: 'l_gesshoku', n: 1 }],
    reward: { money: 150000, xp: 10000, items: [['kc_sp_cmd', 1], ['l_he3', 1]] } },
];
export const TASK = Object.fromEntries(TASKS.map((t) => [t.id, t]));

// ------------------------------------------------------------ labels
export function objLabel(o) {
  switch (o.type) {
    case 'kill': {
      const who = o.kind ? KIND_LABEL[o.kind] : o.faction ? FACTION_LABEL[o.faction] : '敵';
      const how = [o.melee ? '近接武器で' : '', o.cls ? `${o.cls.map((c) => CLS_LABEL[c] || c).join('・')}で` : '', o.head ? 'ヘッドショットで' : ''].join('');
      const where = o.area ? `${AREA[o.area].name}で` : '';
      return `${where}${how}${who}を倒す`;
    }
    case 'extract': return o.via ? `「${o.via}」から脱出する` : '作戦から生還（脱出）する';
    case 'visit': return `${AREA[o.area].name}を偵察する`;
    case 'hand': return `${ITEMS[o.item]?.name || o.item}を納品する`;
    case 'level': return `レベル ${o.n} に到達する`;
    case 'search': return 'コンテナ・死体を捜索して物資を発見する';
    case 'heal': return '作戦中に医薬品を使用する';
    default: return '目標';
  }
}
export const objTag = (o) => ({ kill: '撃破', extract: '脱出', visit: '偵察', hand: '納品', level: '経験', search: '捜索', heal: '治療' }[o.type] || '目標');
export const objN = (o) => (o.type === 'visit' ? 1 : o.n || 1);

// ------------------------------------------------------------ state queries
const P = (profile) => ensureProgress(profile).tasks;

export function objProgress(profile, task, i) {
  const o = task.obj[i];
  if (o.type === 'level') return Math.min(o.n, playerLevel(profile));
  const st = P(profile).active[task.id];
  if (P(profile).done.includes(task.id)) return objN(o);
  return Math.min(objN(o), st?.p?.[i] || 0);
}
export const objDone = (profile, task, i) => objProgress(profile, task, i) >= objN(task.obj[i]);
export const allDone = (profile, task) => task.obj.every((_, i) => objDone(profile, task, i));

/** 'locked' | 'available' | 'active' | 'ready' | 'done' */
export function taskStatus(profile, task) {
  const t = P(profile);
  if (t.done.includes(task.id)) return 'done';
  if (t.active[task.id]) return allDone(profile, task) ? 'ready' : 'active';
  return unmetReq(profile, task).length ? 'locked' : 'available';
}

/** Human readable list of unmet requirements. */
export function unmetReq(profile, task) {
  const out = [];
  const r = task.req || {};
  for (const id of r.tasks || []) if (!P(profile).done.includes(id)) out.push(`依頼「${TASK[id]?.title || id}」の完了`);
  if (r.level && playerLevel(profile) < r.level) out.push(`レベル ${r.level}`);
  return out;
}

export const activeTasks = (profile) => TASKS.filter((t) => P(profile).active[t.id]);

// ------------------------------------------------------------ FIR items in stash
function walkStash(profile, fn) {
  const walk = (grid) => { for (const it of [...grid.items]) { fn(it, grid); if (it.grid) walk(it.grid); } };
  for (const g of stashGrids(profile)) walk(g);   // stash + installed storage boxes (整理 puts loot into them by itself)
  for (const g of profile.carryGrids?.() || []) walk(g);   // gear still on the operator after a raid
}
/** Found-in-raid items of an id available in the stash / carried gear (count). */
export function firCount(profile, id) {
  let n = 0;
  walkStash(profile, (it) => { if (it.id === id && !hasLock(it) && !it.grid?.items.length) n++; });   // bought items count too (no found-in-raid rule)
  return n;
}

// ------------------------------------------------------------ actions
export function accept(profile, id) {
  const task = TASK[id];
  if (!task || taskStatus(profile, task) !== 'available') return false;
  P(profile).active[id] = { p: task.obj.map(() => 0), at: Date.now() };
  return true;
}

export function abandon(profile, id) {
  const t = P(profile);
  if (!t.active[id]) return false;
  delete t.active[id];
  return true;
}

/** Hand over FIR items from the stash for objective i. Returns number delivered. */
export function handOver(profile, id, i) {
  const task = TASK[id], st = P(profile).active[id];
  const o = task?.obj[i];
  if (!st || !o || o.type !== 'hand') return 0;
  let need = o.n - (st.p[i] || 0), given = 0;
  if (need <= 0) return 0;
  walkStash(profile, (it, grid) => {
    if (need <= 0 || it.id !== o.item || hasLock(it) || it.grid?.items.length) return;
    grid.remove(it);
    need--; given++;
  });
  st.p[i] = (st.p[i] || 0) + given;
  return given;
}

/** Build reward items (ammo split into stacks). */
function rewardItems(task) {
  const out = [];
  for (const [id, n] of task.reward.items || []) {
    const d = ITEMS[id];
    if (!d) continue;
    if (d.stack) { let left = n; while (left > 0) { const c = Math.min(d.stack, left); out.push(newItem(id, { count: c })); left -= c; } }
    else for (let k = 0; k < n; k++) { const it = newItem(id); if (d.type === 'weapon') it.loaded = 0; out.push(it); }
  }
  return out;
}

/** Report a completed task: grants rewards. Returns { ok, reason?, unlocked[] }. */
export function turnIn(profile, id) {
  const task = TASK[id];
  if (!task || taskStatus(profile, task) !== 'ready') return { ok: false, reason: '目標が未達成' };
  if (!addAllOrNone(profile.stash, rewardItems(task))) return { ok: false, reason: '倉庫に空きがない' };
  const before = new Set(TASKS.filter((t) => taskStatus(profile, t) === 'available').map((t) => t.id));
  const t = P(profile);
  delete t.active[id];
  t.done.push(id);
  earn(profile, task.reward.money || 0, 'reward');
  if (task.reward.melee && profile.melee && !profile.melee.owned.includes(task.reward.melee)) profile.melee.owned.push(task.reward.melee);
  addXP(profile, task.reward.xp || 0, 'task');
  const unlocked = TASKS.filter((x) => taskStatus(profile, x) === 'available' && !before.has(x.id));
  emit('taskdone', task);
  return { ok: true, unlocked };
}

/** クーポン KANSUI: every unfinished task is marked done and its rewards are granted at once (money, xp, items, melee).
 *  Items that don't fit in the stash go to overflow(it) (the hideout mailbox). Returns { n, money, xp }. */
export function completeAllTasks(profile, overflow) {
  const t = P(profile);
  let n = 0, money = 0, xp = 0;
  for (const task of TASKS) {
    if (t.done.includes(task.id)) continue;
    delete t.active[task.id];
    t.done.push(task.id); n++;
    for (const it of rewardItems(task)) if (!profile.stash.autoAdd(it)) overflow?.(it);
    money += task.reward.money || 0; xp += task.reward.xp || 0;
    if (task.reward.melee && profile.melee && !profile.melee.owned.includes(task.reward.melee)) profile.melee.owned.push(task.reward.melee);
  }
  earn(profile, money, 'reward');
  if (xp) addXP(profile, xp, 'task');
  if (n) checkAchievements(profile);
  return { n, money, xp };
}

/** Tasks that became available and the player hasn't looked at yet. */
export function newCount(profile) {
  const t = P(profile);
  return TASKS.filter((x) => { const s = taskStatus(profile, x); return (s === 'available' && !t.seen.includes(x.id)) || s === 'ready'; }).length;
}
export function markSeen(profile) {
  const t = P(profile);
  for (const x of TASKS) if (taskStatus(profile, x) === 'available' && !t.seen.includes(x.id)) t.seen.push(x.id);
}

// ------------------------------------------------------------ objective progress (raid)
let R = null;   // per-raid state

function bump(profile, test, amt = 1, quietEvery = 0) {
  for (const task of activeTasks(profile)) {
    const st = P(profile).active[task.id];
    task.obj.forEach((o, i) => {
      if (!test(o)) return;
      const n = objN(o), c0 = st.p[i] || 0;
      if (c0 >= n) return;
      const c = st.p[i] = Math.min(n, c0 + amt);
      if (c >= n) {
        notify(`依頼「${task.title}」 目標達成：${objLabel(o)}`, 'task');
        if (allDone(profile, task)) setTimeout(() => notify(`依頼「${task.title}」 全目標達成 — 拠点で報告せよ`, 'task'), 900);
      } else if (!quietEvery || c % quietEvery === 0) notify(`依頼「${task.title}」 ${objTag(o)} ${c}/${n}`, 'task');
      if (R) R.changed = true;
    });
  }
}

const KILL_XP = { drifter: 120, mercenary: 320, guard: 220, boss: 1200 };

export function raidStart(game) {
  const profile = game.profile;
  ensureProgress(profile);
  resetRaidXP();
  R = { t: 0, visitT: 0, packT: 0, heavy: false, levelBefore: playerLevel(profile), changed: true };
  goalsRaidStart(game);
}

export function raidKill(game, bot, part) {
  const profile = game.profile, pl = game.player;
  const held = game.shot || pl, d = held.item ? ITEMS[held.item.id] : null;
  const thrown = game.killSrc === 'throw';   // grenade / throwing knife (set by throwables.js)
  const cls = thrown ? 'throw' : d?.cls || (held.slot === 'melee' ? 'melee' : null);
  const melee = cls === 'melee';
  const head = part === 'head';
  let xp = KILL_XP[bot.kind] ?? 150;
  if (head) xp *= 1.25;
  if (melee) xp += 60;
  raidAddXP(profile, xp, 'kill');
  if (melee) skillUse(profile, 'strength', 3);
  bump(profile, (o) => {
    if (o.type !== 'kill') return false;
    if (o.kind && o.kind !== bot.kind) return false;
    if (o.faction && o.faction !== bot.faction) return false;
    if (o.melee && !melee) return false;
    if (o.cls && !o.cls.includes(cls)) return false;
    if (o.head && !head) return false;
    if (o.area && !inArea(game, AREA[o.area], bot.pos)) return false;
    return true;
  });
  goalsKill(game, bot, part, { cls, melee, throw: thrown });
}

on('search', (p) => { if (p && R) bump(p, (o) => o.type === 'search', 1, 5); });
on('med', (p) => { if (p && R) bump(p, (o) => o.type === 'heal'); });

/** Per-frame raid tracking: movement-based skills and area visits. */
export function raidTick(game, dt) {
  if (!R || game.state !== 'raid') return;
  const pl = game.player, profile = game.profile;
  if (!pl || pl.dead) return;
  R.t += dt;
  const hs = Math.hypot(pl.vel.x, pl.vel.z);
  // endurance: sprinting
  if (pl.sprintK > 0.5 && hs > 3) skillUse(profile, 'endurance', dt * 0.25);
  // strength: moving with a heavy (well filled) backpack
  R.packT -= dt;
  if (R.packT <= 0) {
    R.packT = 1;
    const bp = profile.equip.backpack?.grid;
    const used = bp ? bp.items.reduce((s, it) => { const d = ITEMS[it.id]; return s + (d ? d.w * d.h : 1); }, 0) : 0;
    R.heavy = !!bp && used >= bp.w * bp.h * 0.5;
  }
  if (R.heavy && hs > 1) skillUse(profile, 'strength', dt * (pl.sprintK > 0.5 ? 0.18 : 0.1));
  // stealth: crouch-walking
  if (pl.crouch && pl.grounded && hs > 0.6) skillUse(profile, 'stealth', dt * 0.2);
  // area visits
  R.visitT -= dt;
  if (R.visitT <= 0) {
    R.visitT = 0.5;
    bump(profile, (o) => o.type === 'visit' && inArea(game, AREA[o.area], pl.pos));
  }
}

/** Called from endRaid before saving. Returns a summary for the result screen. */
export function raidEnd(game, status, kept = [], extra = {}) {
  const profile = game.profile;
  ensureProgress(profile);
  if (!R) raidStart(game);
  const survived = status === 'survived';
  raidAddXP(profile, Math.round((game.raidT || 0) / 6), 'time');
  if (survived) {
    raidAddXP(profile, 500, 'survive');
    for (const it of kept) it.fir = true;   // found-in-raid status for hand-over objectives
    bump(profile, (o) => o.type === 'extract' && (!o.via || o.via === extra.extractName));
  }
  const goals = goalsRaidEnd(game, status, kept, extra);   // daily / weekly progress
  const ready = activeTasks(profile).filter((t) => allDone(profile, t)).map((t) => t.title);
  const out = {
    xp: raidXP.total, parts: { ...raidXP.parts },
    levelBefore: R.levelBefore, level: levelInfo(ensureProgress(profile).xp), ready,
  };
  out.goals = goals.goals;
  checkAchievements(profile);   // stats were updated by endRaid just before
  out.achs = Object.entries(profile.goals?.ach || {}).filter(([, t]) => t >= goals.since).map(([id]) => id);   // unlocked during this raid
  out.title = currentTitle(profile);
  R = null;
  return out;
}

export const inRaid = () => !!R;
export const raidChanged = () => { if (R?.changed) { R.changed = false; return true; } return false; };
export { AREA };
