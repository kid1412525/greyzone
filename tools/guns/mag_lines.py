"""mag_lines.py TREE — 箱形の拡張弾倉（mods/mag556_40, mag762, mag762_30）をゲームにつなぐ。real-attachments.js の 2 行と weapons.js の 4 か所。入っていれば何もしない
fit: 銃の弾倉口に合わせて置く（ドラムと同じ測り方）。meshFor: 銃ごとの別の形（30 発になる銃は長い方）。ファイルが届くまでは、これまでどおり標準の弾倉を伸ばして見せる"""
import os, sys
def ed(p, L):
    s = open(p, encoding='utf-8').read(); t = s
    for have, a, b in L:
        if have in t: continue
        assert t.count(a) == 1, (t.count(a), a[:110]); t = t.replace(a, b)
    if t != s: open(p + '.new', 'w', encoding='utf-8').write(t); os.replace(p + '.new', p); print('直した', p)
R = sys.argv[1] + '/src/'
ed(R + 'real-attachments.js', [
    ("mesh: 'mag556_40'", "  md_mag556_40: { name:", "  md_mag556_40: { mesh: 'mag556_40', fit: true, name:"),
    ("mesh: 'mag762'", "  md_mag762: { name:", "  md_mag762: { mesh: 'mag762', fit: true, meshFor: { w_br762: 'mag762_30', w_mk20: 'mag762_30', w_fal: 'mag762_30' }, name:")])
ed(R + 'weapons.js', [
    ('const magOf', "const modName = (it) => (ownFile(it)", "const magOf = (m, id) => (m?.meshFor?.[id] ? { ...m, mesh: m.meshFor[id] } : m);      // the same magazine in another length for some guns\nconst modName = (it) => (ownFile(it)"),
    ('modName(magOf(', "const n = m && modName(ITEMS[m.id]);", "const n = m && modName(magOf(ITEMS[m.id], item.id));"),
    ('const mag = magOf(', "  const mag = mods.mag && ITEMS[mods.mag.id];\n  const drum = mag?.model === 'drum', xmag = mag && !drum && own(mag);", "  const mag = magOf(mods.mag && ITEMS[mods.mag.id], item?.id);\n  const drum = mag?.model === 'drum', boxed = mag?.fit && ownFile(mag) ? modGLB(mag, M, item?.skin) : null, xmag = mag && !drum && !mag.fit && own(mag);"),
    ('if (drum || boxed)', "    if (drum) { const c = drumMag(G, modGLB(mag, M, item?.skin), ITEMS[item?.id]?.glb || k); if (c) anchors.mag", "    if (drum || boxed) { const c = drumMag(G, boxed || modGLB(mag, M, item?.skin), ITEMS[item?.id]?.glb || k); if (c) anchors.mag")])
