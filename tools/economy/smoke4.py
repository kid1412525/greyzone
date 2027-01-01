# 実画面の確認その4（衣装の色・限定塗装・展示室の内装・名品の3D表示）。テスト用セーブ。略奪者モードと対戦は smoke5.py。
import json, subprocess, sys, os
out = os.environ.get('SHOTS') or os.path.join('/private/tmp/claude-501/s/760798487519/scratchpad/fxt', sys.argv[1])
os.makedirs(out, exist_ok=True)
H = ("const g=window.game,sl=t=>new Promise(r=>setTimeout(r,t)),P=()=>g.profile,M=await import('/src/inventory.js'),vis=x=>x.getClientRects().length,btn=re=>[...document.querySelectorAll('button')].find(x=>re.test(x.textContent)&&vis(x)),"
     "back=async()=>{btn(/RETURN TO HIDEOUT/)?.click();await sl(900)},raid=async m=>{g.raidOpts={time:'day',weather:'clear'};g.raidPlan=null;g.startRaid(m||'outskirts');await sl(4000);g.bots.clear()},end=async s=>{g.endRaid(s,{extractName:'テスト'});await sl(2500)},"
     "PR=await import('/src/prestige.js'),A=await import('/src/arm-rig.js'),H3=await import('/src/hideout3d.js');")
def js(name, body): return {'eval': "(async()=>{%stry{return '%s '+JSON.stringify(await(async()=>{%s})())}catch(e){return 'EXC %s '+e.message+' '+(e.stack||'').slice(0,300)}})()" % (H, name, body, name)}
def outfit(i, ident): return [js('outfit%d' % i, "P().money=5e9;const id=%s;if(id){if(!PR.ownedPrestige(P()).includes(id))PR.buyPrestige(P(),id);PR.useLook(P(),'outfit',id)}else PR.useLook(P(),'outfit',null);A.tintArms(PR.outfitColor(P()));P().equip.primary=M.newItem('w_px9',{loaded:15});await raid();return {outfit:P().econ.outfit,color:'#'+A.armMaterials().glove.color.getHexString()}" % (json.dumps(ident))), {'shot': '1%d_outfit_%s' % (i, ident or 'default')}, js('back%d' % i, "await end('survived');await back();return 1")]
def skin(i, ident): return [js('skin%d' % i, "P().money=5e9;const id='%s';if(!PR.ownedPrestige(P()).includes(id))PR.buyPrestige(P(),id);const w=M.newItem('w_kr556',{loaded:30});w.skin=id;P().equip.primary=w;await raid();return {skins:P().skins,skin:g.player.item?.skin,weapon:g.player.item?.id}" % ident), {'shot': '2%d_skin_%s' % (i, ident)}, js('sback%d' % i, "await end('survived');await back();return 1")]
PRIDS = ['pr_plate', 'pr_map', 'pr_cellar', 'pr_fountain', 'pr_gallery', 'pr_tower', 'pr_city']
A = [js('setup', "P().money=5e9;P().save();return {test:location.search}")]
for i, x in enumerate([None, 'of_sand', 'of_navy', 'of_crimson', 'of_black']): A += outfit(i, x)
for i, x in enumerate(['lim_obsidian', 'lim_platinum', 'lim_dawn']): A += skin(i, x)
A += [js('hall0', "PR.useLook(P(),'hall',null);P().save();g.hideout.show?.();await sl(500);const ok=H3.roomCollection(true);await sl(5000);return {ok,on:H3.roomCollectionOn()}"), {'shot': '30_hall_default'}]
for i, h in enumerate(['hl_navy', 'hl_gold']):
    A += [js('buyhall%d' % i, "P().money=5e9;if(!PR.ownedPrestige(P()).includes('%s'))PR.buyPrestige(P(),'%s');PR.useLook(P(),'hall','%s');P().save();return {hall:P().econ.hall}" % (h, h, h)), {'eval': "location.reload(),'reload'"}, {'wait': 9000},
          js('hall%d' % (i + 1), "g.titleMenu?.dismiss?.();g.forceControls=true;document.querySelectorAll('.gz-modal-wrap').forEach(e=>e.remove());g.hideout.show();await sl(1500);const ok=H3.roomCollection(true);await sl(5000);return {ok,hall:P().econ.hall}"), {'shot': '3%d_hall_%s' % (i + 1, h)}]
A += [js('tab', "H3.roomCollection(false);await sl(2000);g.hideout.setTab('base',true);await sl(900);document.querySelector('[data-bz-sub=prestige]')?.click();await sl(900);return {buttons:document.querySelectorAll('[data-view3d]').length}"), {'shot': '40_prestige_tab'}]
for i, x in enumerate(PRIDS):
    A += [js('view%d' % i, "document.querySelector('[data-view3d=%s]').click();await sl(1600);return {open:!!document.querySelector('[data-prestige3d=%s]')}" % (x, x)), {'shot': '4%d_%s' % (i + 1, x)}, js('close%d' % i, "window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape',bubbles:true}));await sl(300);return {open:!!document.querySelector('[data-prestige3d]'),tab:!!document.querySelector('[data-view3d]')}")]
p = subprocess.run(['node', 'tools/shot.mjs', '--url', os.environ['URL'] + '&testsave', '--start', '--out', out, '--actions', json.dumps(A)], capture_output=True, text=True, timeout=900)
bad = 0
for l in p.stdout.split('\n'):
    if '=> ' in l:
        r = l.split('=> ')[-1]
        bad += r.startswith('EXC')
        print(r[:400])
    elif 'ERRORS' in l: print(l)
i = p.stdout.find('===== ERRORS')
if 'ERRORS: 0' not in p.stdout: print(p.stdout[i:i + 2500])
print(p.stderr[:600]); print('NG' if bad else 'OK', '例外', bad)
