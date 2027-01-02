#!/usr/bin/env python3
"""Icons and check pictures of the finished gear (art/gear/<id>.glb) in the light of the game.
  python3 tools/gear/sheets.py jobs JOBS.json TMP [id…]      what tools/gear/shot.mjs pics has to draw
  python3 tools/gear/sheets.py make TMP OUTDIR REFDIR [id…]  the sheets: 4 views beside the drawing, turning picture, icons, with the guns"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..'))
#      id            name       drawing    0° of the file  icon (az, el, w, h)     cells
SET = [('bp_onikuma', '鬼熊', '鬼熊', 180, (28, 10, 512, 512)), ('bp_assault', '猟犬', '猟犬', 180, (28, 10, 512, 512)), ('ar_crimson', '紅蓮鎧', '紅蓮鎧', 0, (24, 9, 512, 512)), ('hm_crimson', '紅蓮兜', '紅蓮兜', 0, (30, 9, 512, 512)), ('rig_crimson', '紅蓮帯', '紅蓮帯', 0, (24, 9, 512, 512)),
       *[(i, n, None, 0, (a, 9, 512, 512)) for i, n, a in (('hm_kongo', '金剛面', 32), ('hm_maska', '鉄面', 32), ('hm_fast', '隼ヘルメット', 34), ('hm_heavy', '重装帽', 34), ('hm_nv2', 'NV-2', 38), ('ar_bastion', '鉄城', 24), ('ar_elite', '隼アーマー', 24), ('ar_samurai', '鎧武者', 24), ('ar_assault', '鋼鬣', 24), ('ar_plate', 'プレートキャリア', 24), ('ar_asura', '阿修羅', 24), ('ar_fortress', '不動', 24), ('ar_heavy', '重装甲', 24), ('ar_scout', '疾風', 24), ('ar_police', '盾', 24), ('ar_patrol', '番犬', 24), ('ar_soft', 'ソフトアーマー', 24), ('ar_inner', '薄衣', 24), ('hm_ball', '防弾ヘルメット', 34), ('hm_bump', '軽量防護ヘルメット', 34), ('hm_cap', '防弾キャップ', 34), ('rig_spider', '女郎蜘蛛', 24), ('rig_assault', '百足', 24), ('rig_raider', '蜂巣', 24), ('rig_tac', '戦術リグ', 24), ('rig_chest', 'チェストリグ', 24), ('rig_panel', '升', 24), ('rig_harness', '燕巣', 24), ('rig_belt', 'ベルトポーチ', 24))],
       *[(i, n, None, 180, (28, 10, 512, 512)) for i, n in (('bp_goutetsu', '轟鉄'), ('bp_kongo', '金剛'), ('bp_hisame', '氷雨'), ('bp_kuroshio', '黒潮'), ('bp_frame', '大鷲'), ('bp_carbon', '鴉'), ('bp_raid', '山猫'), ('bp_large', '大型遠征リュック'), ('bp_misago', '鶚'), ('bp_oboro', '朧'), ('bp_yamanari', '山鳴'), ('bp_raicho', '雷鳥'), ('bp_yako', '夜光'), ('bp_rashin', '羅針'), ('bp_tenbin', '天秤'), ('bp_shiranui', '不知火'), ('bp_kumabachi', '熊蜂'), ('bp_nowaki', '野分'), ('bp_tobi', '鳶'), ('bp_reiji', '零時'), ('bp_kodama', '木霊'), ('bp_gento', '幻灯'), ('bp_ikari', '大錨'), ('bp_nadare', '雪崩'), ('bp_tac', 'タクティカルパック'), ('bp_roll', '蓑虫'), ('bp_sling', 'スリングバッグ'), ('bp_waist', '雀'))]]      # no drawing: own designs
GUNS = ['rifle_hk416', 'battle_m7', 'pdw']; N = 24
V = (('正面', 0, 2), ('側面', 90, 2), ('背面', 180, 2), ('斜め前', 35, 9))
BG = (27, 30, 31)
F = lambda s: ImageFont.truetype('/System/Library/Fonts/ヒラギノ角ゴシック W6.ttc', s)


def jobs(out, tmp, ids):
    J = []
    for i, name, ref, z, (a, e, w, h) in SET:
        if ids and i not in ids: continue
        u = f'/art/gear/{i}.glb'; J.append(dict(out=f'{ROOT}/art/gear/icons/{i}.png', url=u, az=z + a, el=e, w=w, h=h, pad=1.05, log=1))
        for k, (_, az, el) in enumerate(V): J.append(dict(out=f'{tmp}/{i}_v{k}.png', url=u, az=z + az, el=el, w=900, h=900, pad=1.06))
        for k in range(N): J.append(dict(out=f'{tmp}/{i}_r{k:02d}.png', url=u, az=z + 360 * k / N, el=8, w=480, h=480, pad=1.3, fixed=0))
        for k in (0, 1, 2): J.append(dict(out=f'{tmp}/{i}_l{k}.png', url=u if k == 0 else f'/art/gear/{i}_lo.glb', az=z + 35, el=9, w=480, h=480, lod=max(0, k - 1), pad=1.1, log=1))
    for g in GUNS if not ids else []: J.append(dict(out=f'{tmp}/gun_{g}.png', url=f'/public/models/weapons/{g}.glb', az=0, el=4, w=1100, h=420, pad=1.04, front=0, log=1))
    json.dump(J, open(out, 'w'))


def put(W, f, x, y, s, h=None):
    m = Image.open(f).convert('RGBA') if isinstance(f, str) else f; m.thumbnail((s, h or s), Image.LANCZOS); W.paste(m, (x + (s - m.width) // 2, y + ((h or s) - m.height) // 2), m)


def make(tmp, out, refs, ids):
    L = [q for q in SET if not ids or q[0] in ids]; os.makedirs(out, exist_ok=True)
    for i, name, ref, *_ in L:
        if ref:
            R = Image.open(f'{refs}/{ref}_4方向.png').convert('RGB'); c = 620; W = Image.new('RGB', (4 * c, 2 * c + 80), 'white'); d = ImageDraw.Draw(W); h = R.width // 2
            for k, (t, _, _) in enumerate(V): W.paste(R.crop((k % 2 * h, k // 2 * h, k % 2 * h + h, k // 2 * h + h)).resize((c, c), Image.LANCZOS), (k * c, 40)); put(W, f'{tmp}/{i}_v{k}.png', k * c, c + 80, c)
            d.text((12, 8), f'{name}　上＝設定画', font=F(22), fill=(30, 30, 30)); d.text((12, c + 48), '下＝制作したモデル（ゲームと同じ照明）　正面・側面・背面・斜め前', font=F(22), fill=(30, 30, 30)); W.save(f'{out}/{name}_設定画との比較.jpg', quality=93)
        W = Image.new('RGB', (4 * 700, 740), BG); d = ImageDraw.Draw(W)
        for k, (t, _, _) in enumerate(V): put(W, f'{tmp}/{i}_v{k}.png', k * 700 + 10, 50, 680); d.text((k * 700 + 20, 12), f'{name}　{t}', font=F(24), fill=(210, 205, 190))
        W.save(f'{out}/{name}_4方向.jpg', quality=93); G = []
        for k in range(N): q = Image.new('RGB', (480, 480), BG); m = Image.open(f'{tmp}/{i}_r{k:02d}.png').convert('RGBA'); q.paste(m, (0, 0), m); G.append(q)
        G[0].save(f'{out}/{name}_回転.gif', save_all=True, append_images=G[1:], duration=110, loop=0); W = Image.new('RGB', (4 * 480, 2 * 480), BG); [W.paste(G[k * 3], (k % 4 * 480, k // 4 * 480)) for k in range(8)]; W.save(f'{out}/{name}_回転8コマ.jpg', quality=92)
        im = Image.open(f'{ROOT}/art/gear/icons/{i}.png'); im.save(f'{out}/{name}_アイコン512.png')
    if ids: return
    W = Image.new('RGB', (1100 + 5 * 420, 1260), BG)
    for k, g in enumerate(GUNS): put(W, f'{tmp}/gun_{g}.png', 0, k * 420 + 10, 1100, 400)
    for k, (i, *_) in enumerate(L): put(W, f'{tmp}/{i}_v3.png', 1100 + k % 5 * 420 + 10, k // 5 * 420 + 10, 400, 400)
    W.save(f'{out}/01_武器と並べた比較.jpg', quality=93)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'jobs': jobs(a[1], a[2], a[3:])
    else: make(a[1], a[2], a[3], a[4:])
