# 実画面の通し確認（出撃・箱・死亡・脱出・記録・商人・チケット・読み込み直し・移行）。
# tools/shot.mjs を使う。URL=開いているサーバー、SHOTS=画像の出力先。失敗があれば最後に NG を出す。
import json, subprocess, sys, os
out = os.environ.get('SHOTS') or os.path.join('/private/tmp/claude-501/s/760798487519/scratchpad/fxt', sys.argv[1])
os.makedirs(out, exist_ok=True)
H = "const g=window.game,sl=t=>new Promise(r=>setTimeout(r,t)),P=()=>g.profile,M=await import('/src/inventory.js'),btn=re=>[...document.querySelectorAll('button')].find(x=>re.test(x.textContent)&&x.getClientRects().length),back=async()=>{btn(/RETURN TO HIDEOUT/)?.click();await sl(900)};"
def js(name, body): return {'eval': "(async()=>{%stry{return '%s '+JSON.stringify(await(async()=>{%s})())}catch(e){return 'EXC %s '+e.message+' '+(e.stack||'').slice(0,300)}})()" % (H, name, body, name)}
def raid(): return "g.raidOpts={time:'day',weather:'clear'};g.raidPlan=null;g.startRaid('outskirts');await sl(2500);g.bots.clear();"
A = [
 js('boot', "return {state:g.state,money:P().money,econ:!!P().econ,ticket:P().econ?.ticket}"), {'shot': '01_menu'},
 js('tabs', "const r=[];for(const t of ['loadout','trader','tasks','base','record','settings']){g.hideout.show?.();g.hideout.setTab(t,true);await sl(500);r.push(t+':'+g.hideout.root.textContent.length)}g.hideout.setTab('trader',true);return r"), {'wait': 600}, {'shot': '02_trader'},
 js('raid', raid() + "return {state:g.state,open:P().econ.open,carried:g.startUids.size}"),
 js('box', "const c=g.containers.list.find(c=>c.type==='safe'&&!c.grid)||g.containers.list.find(c=>!c.grid&&c.type!=='jacket');P().econ.open.diamond=true;P().econ.open.jackpot='l_bluesap';g.openLoot(c);await sl(9000);return {type:c.type,items:c.grid.items.map(i=>i.id),found:P().econ.dia.found,placed:P().econ.open.placed,jp:P().econ.open.jackpotPlaced}"), {'shot': '03_loot'},
 js('take', "const c=g.inv.loot;let n=0;for(const it of [...c.grid.items]){c.grid.remove(it);if(P().secure.autoAdd(it)||P().equip.backpack?.grid.autoAdd(it)||P().pockets.autoAdd(it))n++;else c.grid.autoAdd(it)}g.inv.close();return n"),
 js('extract', "const m0=P().money;g.endRaid('survived',{extractName:'テスト'});await sl(2500);return {state:g.state,money:P().money-m0,rec:P().econ.ledger[0],open:P().econ.open||null,dia:P().econ.dia}"), {'shot': '04_result'},
 js('record', "await back();g.hideout.setTab('record',true);await sl(600);document.querySelector('[data-rec-sub=log]')?.click();await sl(600);return g.hideout.root.textContent.includes('LEDGER')"), {'shot': '05_record'},
 js('death', raid() + "const m0=P().money;g.endRaid('killed',{});await sl(2500);return {state:g.state,money:P().money-m0,rec:P().econ.ledger[0],weapon:P().equip.primary?.id||null}"), {'shot': '06_death'},
 js('prestige', "await back();g.hideout.setTab('base',true);await sl(400);document.querySelector('[data-bz-sub=prestige]')?.click();await sl(500);const m0=P().money=600000;document.querySelector('[data-buy=pr_plate]')?.closest('article');g.hideout.setTab('base',true);await sl(400);document.querySelector('[data-buy=pr_plate]').click();await sl(500);btn(/購入 \\/ BUY/)?.click();await sl(600);return {paid:m0-P().money,owned:P().econ.prestige}"), {'shot': '06b_prestige'},
 js('mapselect', "await back();g.hideout.setTab('loadout',true);g.hideout.deploy();await sl(1500);return {box:!!document.querySelector('[data-ticket-box]'),txt:document.querySelector('[data-ticket-box]')?.textContent.replace(/\\s+/g,' ')}"), {'shot': '07_mapselect'},
 js('ticket', "document.querySelector('[data-ticket=low]').scrollIntoView();document.querySelector('[data-ticket=low]').click();await sl(900);const b=btn(/出撃 \\/ DEPLOY/);const own=JSON.stringify(M.SLOTS.map(s=>P().equip[s]?.id));window.__own=own;b?.click();await sl(9000);return {confirm:!!b,state:g.state,run:g.ticketRun?.kind,left:P().econ.ticket.low,gun:P().equip.primary?.id,loan:!!P().equip.primary?.loan}"), {'shot': '08_ticket_raid'},
 js('ticketend', "g.endRaid('survived',{});await sl(2500);return {own:JSON.stringify(M.SLOTS.map(s=>P().equip[s]?.id))===window.__own,loan:P().stash.items.filter(i=>i.loan).length,run:g.ticketRun||null}"),
 js('saved', "P().save();return {money:P().money,n:P().stash.items.length,dia:P().econ.dia?.out,ledger:P().econ.ledger.length}"),
 {'eval': "location.reload(),'reload'"}, {'wait': 9000},
 js('reload', "return {money:P().money,n:P().stash.items.length,dia:P().econ.dia?.out,ledger:P().econ.ledger.length,econ:!!P().econ}"),
 js('legacy', "const raw=P().toJSON();delete raw.econ;raw.money=1234567;const s=JSON.stringify(raw);window.addEventListener('pagehide',()=>localStorage.setItem('greyzone_profile_v1',s));localStorage.setItem('greyzone_profile_v1',s);return {n:raw.stash.items.length}"),
 {'eval': "location.reload(),'reload'"}, {'wait': 9000},
 js('migrated', "return {money:P().money,n:P().stash.items.length,econ:!!P().econ,move:P().econ?.move,backup:!!localStorage.getItem('greyzone_backup_econ1')}"), {'shot': '09_migrated'},
 {'eval': "location.reload(),'reload'"}, {'wait': 9000},
 js('migrated_twice', "return {money:P().money,n:P().stash.items.length,move:P().econ?.move}"),
]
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
