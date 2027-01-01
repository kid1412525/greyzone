# 実画面の確認その6（偵察情報・脱出演出・刻印・鍵の部屋の中身）。テスト用セーブ。
import json, subprocess, os
here = os.path.dirname(os.path.abspath(__file__))
ns = {}
exec(open(os.path.join(here, 'smoke4.py')).read().split("p = subprocess.run(")[0], ns)
js, out = ns['js'], ns['out']
A = [js('setup', "P().money=5e7;P().equip.primary=M.newItem('w_vk5',{loaded:30});P().save();return 1")]
A += [js('engrave', "g.hideout.show();g.hideout.setTab('loadout',true);await sl(900);const inv=g.hideout.invLoadout,w=P().equip.primary,m0=P().money;inv.showMenu(w,200,200);await sl(300);const b=[...document.querySelectorAll('button,li,div')].filter(x=>vis(x)&&/^刻印する/.test(x.textContent.trim())).pop();if(!b)return 'no menu';b.click();await sl(400);const i=document.querySelector('[data-i]');if(!i)return 'no input';i.value='灰狼<b>';btn(/刻印する/).click();await sl(500);return {engrave:w.engrave,paid:m0-P().money}"), {'shot': '70_engraved'}]
A += [js('dialog', "g.hideout.show();g.hideout.setTab('loadout',true);g.hideout.deploy();await sl(2500);const box=document.querySelector('[data-sink-box]');if(!box)return 'no box';box.scrollIntoView();box.querySelector('[data-sink=intel]').click();box.querySelector('[data-sink=flare]').click();await sl(400);return {pressed:[...box.querySelectorAll('[aria-pressed=true]')].map(x=>x.dataset.sink)}"), {'shot': '71_dialog'}]
A += [js('deploy', "const m0=P().money;document.querySelector('[data-a=ok]').click();for(let i=0;i<14&&g.state!=='raid';i++){await sl(900);const k=btn(/出撃 \\/ DEPLOY|保険なし|かけずに|このまま|出撃する|支払って/);if(k)k.click()}await sl(6000);g.bots.clear();const S=await import('/src/sinks.js');return {state:g.state,paid:m0-P().money,marks:(g.intelMarks||[]).map(c=>[c.type,c.grid.items.map(x=>x.id).join('+')]),show:g.exitShow,hud:document.body.innerText.includes('「灰狼b」')}"), {'shot': '72_raid_minimap'},
      js('bigmap', "g.map.toggle(true);await sl(1200);return 1"), {'shot': '73_bigmap'}]
A += [js('survive', "g.map.toggle(false);const m0=P().money;g.endRaid('survived',{extractName:'テスト'});await sl(1400);return {paid:m0-P().money,canvas:!!document.querySelector('.gz-exit-show'),stats:P().econ.sink,cost:P().econ.ledger[0]?.costs||P().econ.ledger[0]?.fee}"), {'shot': '74_show'}, js('after', "await sl(7000);return {canvas:!!document.querySelector('.gz-exit-show')}"), js('b', "await back();return 1")]
A += [js('rooms', "const H=await import('/src/high-rate.js'),S=await import('/src/supply.js');const res={};for(const map of ['outskirts','dam','harbor']){for(const tier of ['normal','zetsumitsu']){g.raidOpts={time:'day',weather:'clear'};g.raidPlan=null;g.startRaid(map);await sl(3500);g.bots.clear();H.setRaidTier(tier);for(const c of g.containers.list){if(c.kind!=='container')continue;const k=S.roomKeyOf(g.world.lockedRooms,c.pos);if(!k)continue;c.grid=null;g.containers.roll(c);const r=(res[map+'/'+tier+'/'+k]||={n:0,items:0,rows:0,sample:[]});r.n++;r.items+=c.grid.items.length;r.rows=Math.max(r.rows,c.grid.h);if(r.sample.length<4)r.sample.push(...c.grid.items.slice(0,2).map(x=>x.id))}g.endRaid('survived',{extractName:'テスト'});await sl(1500);await back()}}return res")]
p = subprocess.run(['node', 'tools/shot.mjs', '--url', os.environ['URL'] + '&testsave', '--start', '--out', out, '--actions', json.dumps(A)], capture_output=True, text=True, timeout=700)
bad = 0
for l in p.stdout.split('\n'):
    if '=> ' in l:
        r = l.split('=> ')[-1]
        bad += r.startswith('EXC')
        print(r if r.startswith('rooms') else r[:400])
    elif 'ERRORS' in l: print(l)
print(p.stderr[:600]); print('NG' if bad else 'OK', '例外', bad, out)
