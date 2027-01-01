# 実画面の通し確認その3（右クリック売却・main の固有ボス8体・射場のボスレイド）。その2は smoke2.py（チケット欄 1280×720・特別作戦・名品・保険の戻り・商人の売買・鍵の部屋・ボスレイド・ストーリー・射撃場・2つのタブ）。
import json, subprocess, sys, os
out = os.environ.get('SHOTS') or os.path.join('/private/tmp/claude-501/s/760798487519/scratchpad/fxt', sys.argv[1])
os.makedirs(out, exist_ok=True)
H = ("const g=window.game,sl=t=>new Promise(r=>setTimeout(r,t)),P=()=>g.profile,M=await import('/src/inventory.js'),vis=x=>x.getClientRects().length,btn=re=>[...document.querySelectorAll('button')].find(x=>re.test(x.textContent)&&vis(x)),"
     "back=async()=>{btn(/RETURN TO HIDEOUT/)?.click();await sl(900)},raid=async m=>{g.raidOpts={time:'day',weather:'clear'};g.raidPlan=null;g.startRaid(m||'outskirts');await sl(3000);g.bots.clear()},end=async s=>{g.endRaid(s,{extractName:'テスト'});await sl(2500)};")
def js(name, body): return {'eval': "(async()=>{%stry{return '%s '+JSON.stringify(await(async()=>{%s})())}catch(e){return 'EXC %s '+e.message+' '+(e.stack||'').slice(0,300)}})()" % (H, name, body, name)}
A = [
 js('sell', "const it=M.newItem('l_chain');P().stash.autoAdd(it);g.hideout.setTab('trader',true);await sl(900);const el=document.querySelector('[data-uid=\"'+it.uid+'\"]');if(!el)return 'no element';const m0=P().money;el.scrollIntoView();await sl(200);const r=el.getBoundingClientRect();el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:r.left+5,clientY:r.top+5,button:2}));await sl(500);const mi=[...document.querySelectorAll('button,[role=menuitem],.gz-ctx *')].find(x=>/売却 →/.test(x.textContent)&&vis(x));mi?.click();await sl(700);const c=btn(/売却 \\+|売却する/);if(c&&P().money===m0){c.click();await sl(600)}return {menu:!!mi,got:P().money-m0,left:P().stash.items.some(x=>x.uid===it.uid)}"), {'shot': '01_sell'},
]
for bid, mp, key in [('tob', 'launch', 'tobi'), ('nwk', 'launch', 'nowaki'), ('kmb', 'dam', 'kumabachi'), ('srn', 'metro', 'shiranui'), ('tnb', 'space', 'tenbin'), ('rsn', 'space', 'rashin'), ('yak', 'harbor', 'yako'), ('rai', 'facility', 'raicho')]:
    A += [js(bid, "await back();const E=await import('/src/economy.js'),C=await import('/src/corpse-loot.js');await raid('%s');g.bosses.spawnSquad('%s',g.spawnPoint);await sl(2500);const S=g.bosses.squads.find(s=>s.def.id==='%s');if(!S?.boss)return 'no squad';const b=S.boss;b.die(g.player,'head');await sl(1500);const its=C.lootGrids(b.loot).flatMap(x=>x.grid.items);const out=its.filter(x=>/_%s$/.test(x.id)).map(x=>[x.id,E.sellBase(x.id),E.refPrice(x.id)]);await end('survived');return {alive:b.alive,loot:out}" % (mp, bid, bid, key)), {'shot': bid}]
A += [js('br_launch', "await back();const B=await import('/src/boss-raid.js');P().money=50000000;const m0=P().money;g.bossRaidPending='launch';g.bossRaidTier='normal';await raid('launch');const paid=m0-P().money,st=B.bossRaidState();await sl(8000);const q=st&&JSON.stringify(st.queue||st.order||st.list||null);await end('killed');return {paid,active:!!st,order:q}"), {'shot': 'br_launch'}]
p = subprocess.run(['node', 'tools/shot.mjs', '--url', os.environ['URL'], '--start', '--out', out, '--actions', json.dumps(A)], capture_output=True, text=True, timeout=500)
bad = 0
for l in p.stdout.split('\n'):
    if '=> ' in l:
        r = l.split('=> ')[-1]
        bad += r.startswith('EXC')
        print(r[:600])
    elif 'ERRORS' in l: print(l)
i = p.stdout.find('===== ERRORS')
if 'ERRORS: 0' not in p.stdout: print(p.stdout[i:i + 2500])
print(p.stderr[:600]); print('NG' if bad else 'OK', '例外', bad)
