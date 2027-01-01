# 実画面の確認その5（展示室の内装、酒蔵と美術館の3D、略奪者モード、対戦）。テスト用セーブ。対戦は1つのブラウザの2タブだけ（BroadcastChannel、外へ送らない）。
import json, subprocess, sys, os, re
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'smoke4.py')).read()
ns = {}
exec(src.split("p = subprocess.run(")[0], ns)
js, H = ns['js'], ns['H']
out = ns['out']
A = [js('setup', "P().money=5e9;P().save();return 1")]
A += [js('hall0', "PR.useLook(P(),'hall',null);P().save();g.hideout.show?.();await sl(500);const ok=H3.roomCollection(true);await sl(5000);return {ok}"), {'shot': '30_hall_default'}]
for i, h in enumerate(['hl_navy', 'hl_gold']):
    A += [js('buyhall%d' % i, "P().money=5e9;if(!PR.ownedPrestige(P()).includes('%s'))PR.buyPrestige(P(),'%s');PR.useLook(P(),'hall','%s');P().save();return {hall:P().econ.hall}" % (h, h, h)), {'eval': "location.reload(),'reload'"}, {'wait': 9000},
          js('hall%d' % (i + 1), "g.titleMenu?.dismiss?.();g.forceControls=true;document.querySelectorAll('.gz-modal-wrap').forEach(e=>e.remove());g.hideout.show();await sl(1500);const ok=H3.roomCollection(true);await sl(5000);return {ok,hall:P().econ.hall}"), {'shot': '3%d_hall_%s' % (i + 1, h)}]
A += [js('tab', "H3.roomCollection(false);await sl(2000);g.hideout.setTab('base',true);await sl(900);document.querySelector('[data-bz-sub=prestige]')?.click();await sl(900);return 1")]
for x in ['pr_cellar', 'pr_gallery']:
    A += [js(x, "document.querySelector('[data-view3d=%s]').click();await sl(1600);return 1" % x), {'shot': '4_%s' % x}, js(x + 'c', "window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));await sl(300);return 1")]
snap = "const snap=()=>JSON.stringify([M.SLOTS.map(s=>P().equip[s]?.id||null),P().pockets.items.map(i=>[i.id,i.count]),P().secure.items.map(i=>i.id)]);"
for i, status in enumerate(['survived', 'killed']):
    A += [js('scav_%s' % status, snap + "if(P().scav)P().scav.readyAt=0;g.hideout.show();g.hideout.setTab('loadout',true);await sl(600);g.hideout.deploy();await sl(1800);const a=snap(),m0=P().money,c0=P().stash.items.filter(i=>i.id==='l_chain').length;const b=document.querySelector('[data-a=scav]');if(!b)return 'no scav button';b.click();const seen=[];for(let i=0;i<12&&g.state!=='raid';i++){await sl(900);const k=btn(/支払って出撃/)||btn(/出撃 \\/ DEPLOY|保険なし|かけずに|このまま|出撃する/);if(k){seen.push(k.textContent.trim().slice(0,20));k.click()}}await sl(5000);g.bots.clear();const r={state:g.state,scav:!!g.scavRun,weapon:g.player.item?.id||null,changed:snap()!==a,seen};const it=M.newItem('l_chain');(P().equip.backpack?.grid?.autoAdd(it))||P().pockets.autoAdd(it);window.__a=a;window.__m=m0;window.__c=c0;return r"), {'shot': '5%d_scav_%s' % (i, status)},
          js('scavend_%s' % status, snap + "await end('%s');await sl(1500);const r={restored:snap()===window.__a,scav:!!g.scavRun,money:P().money-window.__m,chainGained:P().stash.items.filter(i=>i.id==='l_chain').length-window.__c,state:g.state,rec:P().econ.ledger[0]?.mode};btn(/RETURN TO HIDEOUT/)?.click();await sl(900);return r" % status), {'shot': '6%d_scav_%s_result' % (i, status)}]
p = subprocess.run(['node', 'tools/shot.mjs', '--url', os.environ['URL'] + '&testsave', '--start', '--out', out, '--actions', json.dumps(A)], capture_output=True, text=True, timeout=600)
bad = 0
for l in p.stdout.split('\n'):
    if '=> ' in l:
        r = l.split('=> ')[-1]
        bad += r.startswith('EXC')
        print(r[:400])
    elif 'ERRORS' in l: print(l)
print(p.stderr[:600]); print('NG' if bad else 'OK', '例外', bad)
# 対戦: tools/duel2.mjs の、撃つ回数の上限だけを増やした写し（自動の照準は外すことがある）
d = open('tools/duel2.mjs').read().replace('r < 14 && ', 'r < 45 && ')
open('tools/_duel_tmp.mjs', 'w').write(d)
try:
    t = subprocess.run(['node', 'tools/_duel_tmp.mjs', os.environ['URL'] + '&testsave', out + '/duel'], capture_output=True, text=True, timeout=500)
    lines = [l for l in t.stdout.split('\n') if not l.startswith(' back') and not l.startswith('kill')]
    print('== duel'); print('\n'.join(lines)[-2500:]); print([l for l in t.stdout.split('\n') if l.startswith('kill')][-1:]); print(t.stderr[:800])
finally:
    os.remove('tools/_duel_tmp.mjs')
