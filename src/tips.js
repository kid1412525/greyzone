// ============================================================
// GREYZONE: one thing worth knowing while the map is being built (ready.js cover). 60 lines, each read off the
// source it speaks of (docs/duet/tips.json keeps file and line). 「PC：」/「スマホ：」 lines show on that device only.
// ============================================================
import { touchMode } from './touch-mode.js';

const TIPS = {
  all: [
    'PC：立つかしゃがんで狙うとき、Shiftを押し続けると照準が安定する。',
    'PC：5キーは今の状態に合う薬を自動で使う。長押しで選べる。',
    'PC：リグとポケットに同じ口径の弾が2種類あれば、R長押しで選べる。',
    'PC：治療は右クリックで中止できる。薬は減らない。',
    'PC：Gで構え、右クリックを押したままGを離すと、近くへ下手投げ。',
    'PC：左Altを押しながら歩くと、足音が敵に届きにくくなる。',
    'PC：地図（M）をクリックすると、目印を3つまで置ける。',
    'スマホ：スティックを前へいっぱいに倒すと走る。',
    'スマホ：「射撃」を押したまま指を動かすと、狙いも動かせる。',
    'スマホ：「回復」はタップで自動、長押しで薬を選べる。',
    'スマホ：「メニュー」から、ボタンの配置を変えられる。',
    'メニューを開いていても、作戦の時間は止まらない。',
    '出血は放っておいても止まらない。包帯か応急キットで止めよう。',
    '薬はリグかポケットへ。自動回復はバックパックの薬を使わない。',
    '体力が0になった部位は、応急キットでは戻らない。外科キットを使おう。',
    '片脚の体力が0になると走れない。鎮痛剤が効いている間は走れる。',
    '治療中は歩く速さが半分になる。物陰に入ってから始めよう。',
    '鍵ポーチに入れた鍵は、倒れても失わない。',
    '鍵は扉を開けるたびに残り回数が減り、0になると消える。',
    '鍵のかかった部屋の中からは、鍵がなくても扉を開けられる。',
    'カード式の扉はピッキングできない。合うカードが必要だ。',
    'ピッキングは失敗しても、道具の残り回数が1つ減る。',
    '金庫の場所は、最初から地図に印が付いている。',
    'セキュアポーチに武器や防具は入らない。小さな貴重品を入れよう。',
    '倒れた味方は、60秒以内に近くで蘇生すれば助けられる。',
    '脱出のとき味方が近くにいると、見つけた品を分けてくれる。',
    '衛生兵を雇うと、戦いが静まったときに手当てしてくれる。',
    '倒れた味方に自分の弾が当たると、助けられる時間が縮む。',
    'ボスと護衛はこちらの位置を伝え合う。1人に見つかれば全員が構える。',
    '弾Lvが防具Lvより低いと、防具が壊れるまで守られた部位に効かない。',
    'どのアーマーも脚は守らない。硬い敵には脚を狙うのも手だ。',
    '弾倉に別の弾を足すと、後から足した弾が先に出る。',
    '弾はリグかポケットへ。普通のリロードはバックパックの弾を使わない。',
    '外れた弾でも、敵のすぐ近くを通ると気づかれる。',
    '開いている脱出地点に7秒いれば脱出できる。途中で出ると数え直しになる。',
    '「背負い物不可」の脱出口は、バックパックを外せば通れる。',
    '有料の脱出口に払うのは、持ち歩いている現金だけだ。',
    '「終盤開放」の脱出口は、残り時間が6分になると開く。',
    'しゃがむと敵に見つかる距離が縮む。伏せるともっと縮む。',
    '敵は、割れていない窓ガラスの向こうの相手を見つけられない。',
    '近接武器を手に持つと、歩くのも走るのも速くなる。',
    '破片手榴弾は、構えてから約3.5秒で爆発する。持ちすぎに注意。',
  ],
  outskirts: [
    '駐屯地の発電機を動かすと、電動搬入ゲートから脱出できる。',
    '涸れ沢の水に入ると足が遅くなり、伏せることもできない。',
    '管理棟屋上の「鶚」は、1、2発撃つと場所を変える。',
  ],
  facility: [
    '地下1階の非常電源を入れると、地下搬出トンネルから脱出できる。',
    '回収ヘリは現金₵20,000で呼ぶ。40秒で着き、90秒だけ待つ。',
    '研究棟屋上の「氷雨」は、赤い光を当ててから撃つ。すぐ隠れよう。',
  ],
  metro: [
    '裏通りの闇タクシーは、現金₵15,000を払うと脱出に使える。',
    '「土竜」は音と湯気の出る点検口から現れる。上に立てば塞げる。',
    '鈴つきの針金は、しゃがんでゆっくり歩けば鳴らずに越えられる。',
  ],
  harbor: [
    'クレーン電源の発電機を動かすと、東埠頭の電動通用門が開く。',
    '灯台下の密航船は、現金₵18,000を払うと脱出に使える。',
    '干潟の「鱶」は、水のない所に上がると狙いが甘くなる。',
  ],
  space: [
    '外では酸素が減る。与圧区画に入るか、酸素ステーションで補給しよう。',
    '太陽フレアの警報から45秒で放射線が届く。空気のある与圧区画へ入ろう。',
    '冷却ポンプ2台、原子炉の順に起動すると、射出カプセルで脱出できる。',
  ],
  dam: [
    '発電所の中央制御室で電源を入れると、ダムの昇降機が動く。',
    '巻上機室で放流操作をすると、警報の40秒後に作業艇で脱出できる。',
    '「山鳴」の仕掛け爆薬は、離れた所から撃てば片付けられる。',
  ],
};
const DEV = touchMode ? 'スマホ：' : 'PC：', OTHER = touchMode ? 'PC：' : 'スマホ：', EVERY = 6500;
const seen = new Set();      // not the same line twice before all have been shown
let timer = 0;
function next(map) {
  const fit = (l) => (l || []).filter((t) => !t.startsWith(OTHER)), own = fit(TIPS[map]), all = fit(TIPS.all);
  let pool = (own.length && Math.random() < 0.35 ? own : all).filter((t) => !seen.has(t));
  if (!pool.length) { pool = [...own, ...all].filter((t) => !seen.has(t)); if (!pool.length) { seen.clear(); pool = all; } }
  const t = pool[Math.floor(Math.random() * pool.length)]; seen.add(t); return t.startsWith(DEV) ? t.slice(DEV.length) : t;
}
/** Lines under the loading bar for this map, a new one every 6.5 s. */
export function showTips(map) {
  hideTips(); const l = document.getElementById('loading'); if (!l) return;
  let e = l.querySelector('.l-tip'); if (!e) { e = document.createElement('div'); e.className = 'l-tip'; e.innerHTML = '<b>豆知識</b><span></span>'; l.appendChild(e); }
  const s = e.lastChild, put = () => { s.textContent = next(map); s.style.animation = 'none'; void s.offsetWidth; s.style.animation = ''; };
  put(); e.hidden = false; timer = setInterval(put, EVERY);
}
export function hideTips() { clearInterval(timer); timer = 0; }
