// ============================================================
// GREYZONE — ストーリーモード: キャンペーンのデータ (登場人物・章・ミッション・資料).
// データ駆動: CHAPTERS に章を足すだけで章選択・進行・セーブ・記録画面に自動で現れる。
// 新マップ（5番目）の章の書き方は末尾のコメントを参照。
// ============================================================

/** 表示名は 1 か所に集約（正式名は統合担当が差し替える）。 */
export const STORY_MODE_NAME = 'ストーリーモード';
export const STORY_MODE_EN = 'STORY MODE';
export const STORY_SAVE_KEY = 'greyzone_story_v1';   // 通常のプロフィール (greyzone_profile_v1) とは別のセーブ

/** 登場人物。speaker 名はブリーフィング / 無線の話者表示に使う。 */
export const CHARACTERS = {
  yotaka: { name: '夜鷹', en: 'YOTAKA', role: '情報屋・オペレーター', color: '#8fbf5f', desc: '灰域の外の暗い部屋から、無線越しに指示を出す情報屋。皮肉屋で、嘘はつかないが全部は話さない。' },
  watari: { name: '渡り鳥', en: 'WATARI', role: 'あなた（運び屋）', color: '#f0bf5c', desc: '灰域を渡り歩く運び屋。コールサインだけが名前。' },
  shino: { name: '篠原 澄', en: 'SHINOHARA SUMI', role: '北方研究施設 主任研究員', color: '#8fb8d9', desc: '触媒「澄」の開発者。事故の夜に姿を消した。残したのは、四つに分けた停止コードだけ。' },
  oni: { name: '轟鉄', en: 'GOUTETSU', role: '封鎖部隊の指揮官', color: '#c9483b', desc: '灰の夜、第七区画の封鎖を指揮した男。命令を疑わなかった。' },
  kuro: { name: '黒潮', en: 'KUROSHIO', role: '密輸船長', color: '#78aac8', desc: '第八灰浦丸の船長。金で動くが、積荷の中身は知っていた。' },
  sys: { name: '', en: '', role: '', color: '#b4b2a8', desc: '' },
};

/**
 * 支給装備 (章ごと / ミッションごと)。通常の倉庫は使わない。
 * primary/secondary: 武器 id。mods: 主武器の付け替え部品 { 枠: id }。armor/helmet/rig/backpack: 防具 id。bag: [[id, count], ...] リグ・バッグへ入れる物。
 */
const KIT = {
  scout: { primary: 'w_vk5', secondary: 'w_px9', armor: 'ar_soft', helmet: 'hm_bump', rig: 'rig_chest', backpack: 'bp_sling',
    bag: [['m_band', 3], ['m_pain', 1], ['m_kit', 1]], mags: 4 },
  rifle: { primary: 'w_kr556', mods: { sight: 'md_reddot' }, secondary: 'w_px9', armor: 'ar_plate', helmet: 'hm_ball', rig: 'rig_chest', backpack: 'bp_tac',
    bag: [['m_band', 3], ['m_pain', 1], ['m_kit', 1], ['t_smoke', 1], ['t_frag', 2]], mags: 5 },
  heavy: { primary: 'w_mr762', mods: { sight: 'md_4x' }, secondary: 'w_px9', armor: 'ar_plate', helmet: 'hm_ball', rig: 'rig_chest', backpack: 'bp_tac',
    bag: [['m_band', 4], ['m_pain', 2], ['m_kit', 2], ['t_smoke', 2], ['t_frag', 3]], mags: 9 },
};

const D = (id, kind, title, text, extra = {}) => ({ id, kind, title, text, ...extra });

/**
 * 章 (CHAPTERS 配列の順 = 解放順)。
 * chapter: { id, no, title, en, map, area, intro, wip?, missions: [mission] }
 * mission: { id, title, sub, time(秒), start:{x,z,yaw,name}, weather:{time,weather}, loadout, briefing:[[話者, 台詞]], objectives:[…], epilogue:[行…] }
 * objective: { id, type, text, … } type = goto / read / kill / hold / extract （詳細は story-mode.js）
 *   共通: spawn:[{kind,x,z,n,tag}]  活性化時に敵を配置 / boss:'cmd'  ボス分隊を配置 / radio:[[話者,台詞]] 開始時の無線 /
 *         done:[[話者,台詞]] 完了時の無線 / cp:true  チェックポイント（死亡後ここから再開） / area  地図に出す場所名
 *   read: docs:[{id,kind,title,text, x,y,z} | {…, atKill:true} (直前に倒したボスの遺体のそば)]
 */
export const CHAPTERS = [
  // ====================================================== 第1章 旧第七物流区画
  {
    id: 'ch1', no: 1, title: '封鎖線', en: 'THE BLOCKADE', map: 'outskirts', area: '旧第七物流区画',
    intro: '灰が降った夜、第七区画は封鎖された。誰が、何のために、荷も人も止めたのか。',
    missions: [
      {
        id: 'm1_1', title: '搬出禁止', sub: '管理棟に残る命令書を探せ',
        time: 18 * 60, start: { x: 115, z: -158, yaw: Math.PI, name: '北東の砂利道' }, weather: { time: 'dusk', weather: 'overcast' }, loadout: KIT.scout,
        briefing: [
          ['yotaka', 'ちゃんと聞こえているか、渡り鳥。……上出来だ。初仕事にしては静かな声をしている。'],
          ['yotaka', '十一年前、灰が降った夜のことを知りたい。公式には「北方施設の事故」。だが、その夜に第七区画が封鎖された理由は、どこにも書かれていない。'],
          ['yotaka', '管理棟の机に、封鎖命令の写しが残っているはずだ。守衛が居座っている。撃たれる前に撃て。'],
          ['yotaka', '支給品は一式そろえた。倉庫の中身は使えないが、そのぶん失うものもない。……行け。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '管理棟へ向かえ', area: '管理棟', x: 92, z: -80, r: 10, spawn: [{ kind: 'guard', x: 88, z: -86, tag: 'g1' }, { kind: 'drifter', x: 98, z: -84, tag: 'g1' }, { kind: 'drifter', x: 80, z: -92, tag: 'g1' }, { kind: 'drifter', x: 100, z: -76, tag: 'g1' }],
            radio: [['yotaka', '管理棟だ。屋根の影に人影が見える。慎重にな。']] },
          { id: 'o2', type: 'kill', text: '管理棟周辺の守衛を排除せよ', tag: 'g1', cp: true, done: [['yotaka', '静かになったな。机を探せ。']] },
          { id: 'o3', type: 'read', text: '机の上の資料を調べろ', area: '管理棟 1階事務室', docs: [
            D('d1_1', 'memo', '封鎖命令（写し）', '第七区画 各員へ。北方施設からの搬出物は、人・荷を問わず全て停止せよ。抵抗する者には発砲を許可する。理由の照会は認めない。——命令は命令だ。', { x: 83.35, y: 0.75, z: -92.0, area: '旧第七物流区画 管理棟' }),
            D('d1_2', 'diary', '守衛の日誌', '二日目。トラックが来た。荷台から白衣の女が降りて、「止めて」と言った。何を、とは言わなかった。隊長は彼女を倉庫へ連れていった。灰はまだ降り続けている。', { x: 99.8, y: 0.75, z: -92.0, area: '旧第七物流区画 管理棟' }),
          ] },
          { id: 'o4', type: 'extract', text: '北検問所から脱出せよ', area: '北検問所', name: '北検問所', x: 0, z: -162, r: 4.5,
            radio: [['yotaka', '白衣の女……か。続きは戻ってから話そう。北検問所へ。']] },
        ],
        epilogue: ['命令書は短かった。理由は一行も書かれていなかった。', '荷台から降りた白衣の女。彼女は何を止めようとしたのか。', '次は、第七区画を仕切っていた男に会う。'],
      },
      {
        id: 'm1_2', title: '最後の送信', sub: '轟鉄を討ち、無線塔の記録を回収せよ',
        time: 20 * 60, start: { x: 158, z: -85, yaw: Math.PI / 2, name: '東フェンス沿い' }, weather: { time: 'day', weather: 'overcast' }, loadout: KIT.rifle,
        briefing: [
          ['yotaka', '封鎖を仕切っていたのは、中央倉庫の指揮官「轟鉄」。あの夜から、ずっとあそこに居座っている。'],
          ['yotaka', '奴の手帳に、白衣の女の行き先が書かれているはずだ。それから無線塔。あの夜、最後の送信がそこから出た記録が残っている。'],
          ['yotaka', '轟鉄は部下を連れている。正面から行くな。……と言っても、行くんだろうが。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '中央倉庫へ向かえ', area: '中央物流倉庫', x: 6, z: 2, r: 20, boss: 'cmd', cp: true },
          { id: 'o2', type: 'kill', text: '指揮官「轟鉄」を倒せ', boss: 'cmd', cp: true, done: [['yotaka', '倒したか。遺体のそばを調べろ。手帳があるはずだ。']] },
          { id: 'o3', type: 'read', text: '轟鉄の遺体を調べろ', area: '中央物流倉庫', docs: [
            D('d1_3', 'memo', '轟鉄の手帳', '荷台の女が言った。「灰は止められる。ただし停止コードが四つ要る」と。四つ？ 俺には何のことか分からん。上は彼女を「回収」しろと言う。回収。人間に使う言葉か。', { atKill: true, area: '旧第七物流区画 中央物流倉庫' }),
          ] },
          { id: 'o4', type: 'goto', text: '無線塔へ向かえ', area: '無線塔', x: 126, z: 138, r: 14, spawn: [{ kind: 'drifter', x: 118, z: 132, tag: 'rt' }, { kind: 'drifter', x: 132, z: 144, tag: 'rt' }, { kind: 'guard', x: 112, z: 146, tag: 'rt' }],
            radio: [['yotaka', '無線塔の小屋に記録機が残っているはずだ。']] },
          { id: 'o5', type: 'kill', text: '無線塔周辺の敵を排除せよ', tag: 'rt', cp: true },
          { id: 'o6', type: 'read', text: '無線機の記録を再生せよ', area: '無線塔の小屋', docs: [
            D('d1_4', 'radio', '最後の送信（録音）', '（雑音）……こちら北方施設、篠原。誰か、聞こえますか。「澄」は止められます。停止コードを四つに分けました。物流、研究棟、街の駅、港。……届けてください。止められるのは、あなたたちだけです。（雑音）', { x: 117.8, y: 0.75, z: 144.3, area: '旧第七物流区画 無線塔の小屋' }),
          ] },
          { id: 'o7', type: 'hold', text: '暗号を解析中 — 記録機のそばで耐えろ', area: '無線塔の小屋', x: 117, z: 142, r: 14, time: 45,
            radio: [['yotaka', '解析に四十五秒かかる。その間、持ちこたえてくれ。音を聞きつけて来るぞ。']],
            waves: [{ at: 8, spawn: [{ kind: 'drifter', x: 100, z: 140, n: 2 }] }, { at: 24, spawn: [{ kind: 'mercenary', x: 136, z: 128, n: 2 }] }],
            done: [['yotaka', '……取れた。第一の断片だ。「物流」の鍵、確かに受け取った。']] },
          { id: 'o8', type: 'extract', text: '無線塔下の抜け道から脱出せよ', area: '無線塔下の抜け道', name: '無線塔下の抜け道', x: 162, z: 160, r: 3.5 },
        ],
        epilogue: ['篠原澄は、灰を止める方法を知っていた。', '停止コードは四つ。物流、研究棟、街の駅、港。', '第一の断片は手に入れた。次は、雪に埋もれた研究施設へ。'],
      },
    ],
  },
  // ====================================================== 第2章 北方研究施設
  {
    id: 'ch2', no: 2, title: '止まらない雨', en: 'THE UNSTOPPABLE RAIN', map: 'facility', area: '北方研究施設',
    intro: '灰の始まりは、雪の下の研究棟にあった。そこで何が行われ、誰が止めなかったのか。',
    missions: [
      {
        id: 'm2_1', title: '隔離された夜', sub: '検疫区画と研究棟の記録を集めろ',
        time: 22 * 60, start: { x: -58, z: 104, yaw: Math.PI, name: '南西の検疫区画裏' }, weather: { time: 'day', weather: 'snow' }, loadout: KIT.rifle,
        briefing: [
          ['yotaka', '北方研究施設。雪に埋もれた、灰の発生源だ。公式発表では、ここで「事故」があったことになっている。'],
          ['yotaka', 'だが、事故なら収容されるのは怪我人のはずだ。検疫区画にいたのは別の誰かだった。まずそこの記録を探れ。'],
          ['yotaka', '研究棟の一階にも実験ログが残っているはずだ。……寒いぞ。手袋は支給品に入っていない。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '検疫区画へ向かえ', area: '検疫区画', x: -83, z: 66, r: 9, spawn: [{ kind: 'guard', x: -76, z: 70, tag: 'q1' }, { kind: 'drifter', x: -90, z: 72, tag: 'q1' }, { kind: 'drifter', x: -68, z: 76, tag: 'q1' }] },
          { id: 'o2', type: 'kill', text: '検疫区画の敵を排除せよ', tag: 'q1', cp: true },
          { id: 'o3', type: 'read', text: '隔離室の記録を調べろ', area: '検疫区画', docs: [
            D('d2_1', 'diary', '看護師の日誌', '隔離室のドアは外から施錠されている。理由は「感染対策」。けれど誰も熱を出していない。咳ひとつしない。閉じ込められているのは病人ではなく、知ってしまった人間だ。', { x: -85.5, y: 0.5, z: 66.0, area: '北方研究施設 検疫区画' }),
          ] },
          { id: 'o4', type: 'goto', text: '研究棟 1階へ向かえ', area: '研究棟 1階', x: -16, z: -22, r: 12, spawn: [{ kind: 'guard', x: -20, z: -28, tag: 'lab' }, { kind: 'drifter', x: -8, z: -24, tag: 'lab' }, { kind: 'mercenary', x: -28, z: -22, tag: 'lab' }],
            radio: [['yotaka', '研究棟は広い。机のある部屋を一つずつ当たれ。']] },
          { id: 'o5', type: 'kill', text: '研究棟の敵を排除せよ', tag: 'lab', cp: true },
          { id: 'o6', type: 'read', text: '実験ログと写真を調べろ', area: '研究棟 1階', docs: [
            D('d2_2', 'memo', '触媒「澄」暴走記録', '0時12分、触媒層が予定値の八倍に拡大。停止剤は規定どおり備蓄してある。だが所長は命じた。「使うな。事故の形で終わらせる」。——篠原', { x: -15.65, y: 0.75, z: -28.0, area: '北方研究施設 研究棟1階' }),
            D('d2_3', 'photo', '集合写真', '研究員たちの集合写真。後列の端で、白衣の女だけがカメラを見ていない。裏に走り書き。「夜鷹、あとは頼む」。', { x: -9.7, y: 0.75, z: -21.0, area: '北方研究施設 研究棟1階' }),
          ], done: [['yotaka', '……その写真。どこで見つけた。'], ['yotaka', '……いや、いい。戻ってきたら話す。西の排水路へ抜けろ。']] },
          { id: 'o7', type: 'extract', text: '西の排水路から脱出せよ', area: '西の排水路', name: '西の排水路', x: -110.6, z: 60, r: 2.8 },
        ],
        epilogue: ['事故ではなかった。止める手段はあったのに、使わせなかった者がいる。', '写真の裏の走り書き。篠原澄が「あとは頼む」と託した相手は、夜鷹だった。'],
      },
      {
        id: 'm2_2', title: '屋上の氷雨', sub: '屋上の狙撃手を倒し、第二の断片を回収せよ',
        time: 22 * 60, start: { x: 104, z: -24, yaw: -Math.PI / 2, name: '変電所の東' }, weather: { time: 'dusk', weather: 'snow' }, loadout: KIT.heavy,
        briefing: [
          ['yotaka', '……写真のことを話す。篠原澄は、俺の元同僚だった。あの夜、通信室で彼女の最後の送信を受けたのは、俺だ。'],
          ['yotaka', '上は「聞かなかったことにしろ」と言った。俺はそれに従った。十一年、ずっとだ。だからこの仕事を、お前に頼んでいる。'],
          ['yotaka', '第二の断片は研究棟の屋上にある。そこに狙撃手が陣取っている。「氷雨」。赤い点が見えたら、動け。止まるな。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '東壁の非常階段へ向かえ', area: '研究棟 東壁', x: 38, z: -44, r: 6, radio: [['yotaka', '東の外壁に非常階段がある。屋上まで続いているはずだ。']] },
          { id: 'o2', type: 'goto', text: '屋上へ上がれ', area: '研究棟 屋上', x: 30, z: -26, y: 8.4, r: 8, boss: 'hsm', cp: true, radio: [['yotaka', '屋上だ。赤い点が見えたら、遮蔽物の陰へ。']] },
          { id: 'o3', type: 'kill', text: '狙撃手「氷雨」を倒せ', boss: 'hsm', cp: true, done: [['yotaka', '氷雨は倒れた。荷物を探れ。']] },
          { id: 'o4', type: 'read', text: '氷雨の遺体を調べろ', area: '研究棟 屋上', docs: [
            D('d2_4', 'memo', '氷雨の指令書', '標的は篠原澄の協力者。停止コードの断片を持つ者を見つけ次第、排除せよ。断片は回収し、焼却すること。——回収班への追加指示', { atKill: true, area: '北方研究施設 研究棟屋上' }),
          ], done: [['yotaka', '断片を回収した。研究棟の分、確かに受け取った。ヘリポートで拾う。そこへ向かえ。']] },
          { id: 'o5', type: 'extract', text: '屋上ヘリポートから脱出せよ', area: '屋上ヘリポート', name: '屋上ヘリポート', x: 0, z: -34, y: 8.4, r: 4.5 },
        ],
        epilogue: ['断片は二つ。氷雨は「回収班」の指示で動いていた。', '灰を止められる者を、組織的に消している連中がいる。', '次は、霧に沈んだ旧市街。'],
      },
    ],
  },
  // ====================================================== 第3章 霧ヶ崎旧市街
  {
    id: 'ch3', no: 3, title: '霧の下', en: 'UNDER THE FOG', map: 'metro', area: '霧ヶ崎旧市街',
    intro: '街は霧に沈み、駅の地下にだけ、人の暮らしの跡が残っている。',
    missions: [
      {
        id: 'm3_1', title: '改札の向こう', sub: '駅の地下に残る避難所の記録を探せ',
        time: 20 * 60, start: { x: -62, z: -30, yaw: Math.PI / 2, name: '崩落孔の北' }, weather: { time: 'dusk', weather: 'fog' }, loadout: KIT.rifle,
        briefing: [
          ['yotaka', '三つ目の断片は霧ヶ崎の駅。篠原澄は逃げる途中、ここに立ち寄った。地下に避難所を作った駅員がいたらしい。'],
          ['yotaka', '崩落孔から地下へ降りられる。暗い。懐中電灯を使え。……地下は音が響く。足音に気をつけろ。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '地下の駅事務室へ向かえ', area: '駅 地下事務室', x: -37, z: -22, y: -4.25, r: 7, spawn: [{ kind: 'drifter', x: -30, z: -20, ug: true, tag: 's1' }, { kind: 'drifter', x: -42, z: -14, ug: true, tag: 's1' }, { kind: 'guard', x: -26, z: -12, ug: true, tag: 's1' }],
            radio: [['yotaka', '崩落孔から地下へ。事務室は改札の西側だ。']] },
          { id: 'o2', type: 'kill', text: '地下の敵を排除せよ', tag: 's1', cp: true },
          { id: 'o3', type: 'read', text: '駅員の記録を調べろ', area: '駅 地下事務室', docs: [
            D('d3_1', 'diary', '駅員の日誌', '灰の夜から、改札の向こうに十七人。誰も帰る場所がない。白衣の女が一晩だけ泊まった。「ここには長くいられない」と言って、翌朝、港の方へ歩いていった。', { x: -34.5, y: -4.25, z: -23.3, area: '霧ヶ崎旧市街 駅の地下事務室' }),
            D('d3_2', 'memo', '避難所の張り紙', '合言葉は「澄んだ水」。持ち物は全員で分けること。外の者を信じるな。——ただし、灯りを持ってきた者だけは、通してよい。', { x: 15.5, y: -4.0, z: -25.2, area: '霧ヶ崎旧市街 駅の地下通路' }),
          ] },
          { id: 'o4', type: 'extract', text: '西トンネルの隙間から脱出せよ', area: '西トンネル崩落部', name: '西トンネル崩落部の隙間', x: -85, z: 1.5, r: 2.4 },
        ],
        epilogue: ['十七人の避難所は、いまは空だ。', '篠原澄は港へ向かった。第三の断片は、彼女を追っていた男が持っている。'],
      },
      {
        id: 'm3_2', title: '寺の狩人', sub: '朧を討ち、第三の断片を取り戻せ',
        time: 20 * 60, start: { x: -84, z: 10, yaw: 0, name: '西の大通り' }, weather: { time: 'dusk', weather: 'fog' }, loadout: KIT.heavy,
        briefing: [
          ['yotaka', '回収班の一人、「朧」が寺と墓地に潜んでいる。篠原の足取りを追って、ここまで来た男だ。'],
          ['yotaka', '奴は音を聞く。派手に走るな。霧の中で背後を取られる。……こちらの息遣いまで聞こえているつもりで動け。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '寺・墓地へ向かえ', area: '寺・墓地', x: -72, z: -38, r: 16, boss: 'obr', cp: true, radio: [['yotaka', '墓地は広い。気配を殺せ。']] },
          { id: 'o2', type: 'kill', text: '狩人「朧」を倒せ', boss: 'obr', cp: true, done: [['yotaka', '……仕留めたか。何を持っている。']] },
          { id: 'o3', type: 'read', text: '朧の遺体を調べろ', area: '寺・墓地', docs: [
            D('d3_3', 'radio', '朧の携帯無線機', '（雑音）こちら朧。標的、駅を発った。行き先は港。船は第八灰浦丸、船長は黒潮。……こちらで押さえる。篠原は殺すな、まだ使い道がある。（雑音）', { atKill: true, area: '霧ヶ崎旧市街 寺・墓地' }),
          ], done: [['yotaka', '第三の断片、受け取った。黒潮……あの船長か。港で待つ。']] },
          { id: 'o4', type: 'extract', text: '西の墓地裏から脱出せよ', area: '西の墓地裏', name: '西の墓地裏', x: -88.5, z: -36, r: 3 },
        ],
        epilogue: ['朧は篠原を「殺すな」と言っていた。使い道がある、と。', '断片は三つ。最後の一つは、海の上にある。'],
      },
    ],
  },
  // ====================================================== 第4章 灰浦港
  {
    id: 'ch4', no: 4, title: '第八灰浦丸', en: 'THE EIGHTH VESSEL', map: 'harbor', area: '灰浦港',
    intro: '座礁した貨物船に、最後の断片と、一人の船長がいる。',
    missions: [
      {
        id: 'm4_1', title: '黒潮', sub: '密輸船長を討ち、航海日誌を奪え',
        time: 25 * 60, start: { x: -62, z: -32, yaw: Math.PI / 2, name: '魚市場の裏' }, weather: { time: 'dusk', weather: 'fog' }, loadout: KIT.heavy,
        briefing: [
          ['yotaka', '灰浦港。座礁した第八灰浦丸に、篠原は乗った。船長は黒潮。金で動く男だが、積荷が何かは知っていた。'],
          ['yotaka', '汽笛が鳴ったら港じゅうが敵になる。船に近づく前に、魚市場で足取りを確かめろ。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '魚市場へ向かえ', area: '魚市場', x: -49, z: -14, r: 9, spawn: [{ kind: 'drifter', x: -44, z: -18, tag: 'h1' }, { kind: 'drifter', x: -56, z: -8, tag: 'h1' }, { kind: 'guard', x: -40, z: -8, tag: 'h1' }] },
          { id: 'o2', type: 'kill', text: '魚市場の敵を排除せよ', tag: 'h1', cp: true },
          { id: 'o3', type: 'read', text: '魚市場の記録を調べろ', area: '魚市場', docs: [
            D('d4_1', 'memo', '荷揚げ帳', '九日目。夜明け前、黒潮船長の使いが氷を買い占めた。「寝かせておく荷がある」と言う。氷は冷凍庫ではなく、船の機関室へ運ばれた。誰も何も訊かなかった。', { x: -47.2, y: 0.79, z: -13.0, area: '灰浦港 魚市場' }),
          ] },
          { id: 'o4', type: 'goto', text: '座礁した貨物船へ向かえ', area: '貨物船「第八灰浦丸」', x: 31, z: 17, r: 14, boss: 'kur', cp: true, radio: [['yotaka', '船の甲板だ。汽笛を鳴らされる前に、船長を黙らせろ。']] },
          { id: 'o5', type: 'kill', text: '密輸船長「黒潮」を倒せ', boss: 'kur', cp: true, done: [['yotaka', '黒潮が沈んだ。航海日誌を探せ。']] },
          { id: 'o6', type: 'read', text: '黒潮の航海日誌を調べろ', area: '貨物船「第八灰浦丸」', docs: [
            D('d4_2', 'diary', '黒潮の航海日誌', '女は船倉で眠らず、紙に何かを書き続けていた。出港の朝、俺に六分儀を預けて言った。「これを、灯台の下に」。金はもう払い終わっている。それでも俺は、その約束だけは守る気になっていた。', { atKill: true, area: '灰浦港 貨物船「第八灰浦丸」' }),
          ], done: [['yotaka', '灯台の下……。そこが最後の場所か。東突堤へ抜けろ。']] },
          { id: 'o7', type: 'extract', text: '東突堤の作業艇から脱出せよ', area: '東突堤の作業艇', name: '東突堤の作業艇', x: 106, z: 97.5, r: 3 },
        ],
        epilogue: ['黒潮は金で動く男だった。だが、約束だけは捨てなかった。', '第四の断片は、灯台の下にある。'],
      },
      {
        id: 'm4_2', title: '灯台の火', sub: '灯台で四つの断片を束ね、停止コードを送信せよ',
        time: 25 * 60, start: { x: 108, z: 78, yaw: Math.PI, name: '東突堤' }, weather: { time: 'dusk', weather: 'clear' }, loadout: KIT.heavy,
        briefing: [
          ['yotaka', '四つ目は灯台の下だ。物流、研究棟、駅、港。四つが揃えば、停止コードは完成する。'],
          ['yotaka', 'ただし送信には時間がかかる。灯台の機材を使う。その間、回収班の残りが来る。……最後だ。生きて戻れ、渡り鳥。'],
        ],
        objectives: [
          { id: 'o1', type: 'goto', text: '灯台へ向かえ', area: '防波堤の灯台', x: 66, z: 88, r: 8, spawn: [{ kind: 'mercenary', x: 60, z: 84, tag: 'lt' }, { kind: 'mercenary', x: 72, z: 94, tag: 'lt' }, { kind: 'guard', x: 62, z: 94, tag: 'lt' }] },
          { id: 'o2', type: 'kill', text: '灯台周辺の回収班を排除せよ', tag: 'lt', cp: true },
          { id: 'o3', type: 'read', text: '灯台の送信機と断片を調べろ', area: '防波堤の灯台', docs: [
            D('d4_3', 'radio', '篠原澄の遺言（録音）', '（雑音）これを聞いている人へ。停止コードは四つに分けました。揃えれば、灰は止まります。ただし発動には、山あいのダムの発電所が要る。止める装置は、そこの非常電源でしか動かない。……私はそこで待っています。（雑音）', { x: 67.8, y: 0.62, z: 87.9, area: '灰浦港 防波堤の灯台' }),
          ] },
          { id: 'o4', type: 'hold', text: '停止コードを送信中 — 灯台で耐えろ', area: '防波堤の灯台', x: 66, z: 90, r: 14, time: 60,
            radio: [['yotaka', '送信開始。六十秒だ。来るぞ。']],
            waves: [{ at: 10, spawn: [{ kind: 'mercenary', x: 50, z: 96, n: 2 }] }, { at: 30, spawn: [{ kind: 'mercenary', x: 46, z: 94, n: 2 }] }, { at: 46, spawn: [{ kind: 'guard', x: 70, z: 96, n: 2 }] }],
            done: [['yotaka', '送信完了。……夜明けみたいだ。灰の向こうに、日が差している。']] },
          { id: 'o5', type: 'extract', text: '東突堤の作業艇から脱出せよ', area: '東突堤の作業艇', name: '東突堤の作業艇', x: 106, z: 97.5, r: 3 },
        ],
        epilogue: ['四つの断片は束ねられ、停止コードは完成した。', '最後の装置は、山あいのダムの発電所にある。篠原澄は、そこで待っている。', '——灰域の旅は、まだ終わらない。'],
      },
    ],
  },
  // ====================================================== 第5章 準備中 (山あいのダムと水力発電所)
  {
    id: 'ch5', no: 5, title: '山あいのダム', en: 'THE DAM', map: 'dam', area: '山あいのダムと水力発電所', wip: true,
    intro: '停止装置は、山あいのダムの非常電源でしか動かない。',
    missions: [],
  },
];

/*
 * 新マップ（5番目）の章を足すには:
 *  1. CHAPTERS の ch5 の wip を外し（wip: true を削除）、map を MAPS のキーに合わせる。
 *  2. missions に mission オブジェクトを書く（上のミッションをコピーして座標・敵・資料を差し替える）。
 *     - start:{x,z,yaw,name} 出撃地点 / objectives の x,z（y は上下階のとき）はそのマップの座標。
 *     - 敵は spawn:[{kind:'drifter'|'guard'|'mercenary', x,z, n?, tag}]、ボスは boss:'<BOSSES のキー>'（そのマップの分隊）。
 *     - 資料は read の docs（机の上は y=天板の高さ。実行時に床・天板へ自動で吸着する）。
 *  3. 解放・クリア記録・セーブ・図鑑（灰域の記録）・章選択はデータから自動生成される。コード変更は不要。
 */

export const MISSIONS = CHAPTERS.flatMap((c) => c.missions.map((m) => ({ ...m, chapter: c.id, map: c.map })));
export const MISSION_BY_ID = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
export const CHAPTER_BY_ID = Object.fromEntries(CHAPTERS.map((c) => [c.id, c]));
/** 全資料: [{ ...doc, mission, chapter }] */
export const ALL_DOCS = MISSIONS.flatMap((m) => m.objectives.filter((o) => o.type === 'read').flatMap((o) => o.docs.map((d) => ({ ...d, mission: m.id, chapter: m.chapter, map: m.map }))));
export const DOC_BY_ID = Object.fromEntries(ALL_DOCS.map((d) => [d.id, d]));
export const DOC_KIND = { memo: ['メモ', 'MEMO'], diary: ['日誌', 'DIARY'], radio: ['無線記録', 'RADIO LOG'], photo: ['写真', 'PHOTO'] };

/** 前置きと結末（章選択画面 / 全章クリア時）。 */
export const PROLOGUE = ['十一年前の冬、空から灰が降った。', '公式発表は「北方研究施設の事故」。', 'けれど灰は、いまも降り続けている。'];
export const FINALE = ['停止コードは揃った。灰を止める装置は、山あいのダムの発電所で待っている。', '——To be continued.'];
export { KIT };
