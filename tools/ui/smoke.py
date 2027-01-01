# 通し確認を新しい画面で行う: tools/economy/smoke.py の出撃画面の操作だけを新しい画面の手順に置き換える。使い方は同じ(URL と出力名)
import os
s = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../economy/smoke.py'), encoding='utf-8').read()
def r(a, b):
    global s
    assert a in s, a
    s = s.replace(a, b, 1)
r("g.hideout.deploy();await sl(1500);return {box:", "g.hideout.deploy();await sl(1500);document.querySelector('.so [data-mode=ticket]').click();await sl(300);return {sortie:!!document.querySelector('.so'),box:")
r("document.querySelector('[data-ticket=low]').click();await sl(900);", "document.querySelector('[data-ticket=low]').click();await sl(300);document.querySelector('.so [data-a=ok]').click();await sl(900);")
exec(compile(s, 'smoke', 'exec'))
