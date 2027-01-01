# FPS・フレーム時間・読み込み・メモリの測定（変更前後で同じ手順）。使い方は plan.md。
import json, subprocess, sys, os
out = os.path.join('/private/tmp/claude-501/s/760798487519/scratchpad/fxt', sys.argv[1]); os.makedirs(out, exist_ok=True)
H = "const g=window.game,sl=t=>new Promise(r=>setTimeout(r,t));"
def js(name, body): return {'eval': "(async()=>{%stry{return '%s '+JSON.stringify(await(async()=>{%s})())}catch(e){return 'EXC '+e.message}})()" % (H, name, body)}
frames = "const d=[];let l=performance.now();await new Promise(res=>{const f=t=>{d.push(t-l);l=t;d.length<420?requestAnimationFrame(f):res()};requestAnimationFrame(f)});d.splice(0,60);d.sort((a,b)=>a-b);const m=d.reduce((a,b)=>a+b,0)/d.length;return {fps:+(1000/m).toFixed(1),p50:+d[d.length>>1].toFixed(1),p95:+d[Math.floor(d.length*.95)].toFixed(1),heapMB:Math.round((performance.memory?.usedJSHeapSize||0)/1048576)}"
A = [js('load', "const n=performance.getEntriesByType('navigation')[0];const r=performance.getEntriesByType('resource');return {domMs:Math.round(n.domContentLoadedEventEnd),loadMs:Math.round(n.loadEventEnd),requests:r.length}"),
     js('raidStart', "g.raidOpts={time:'day',weather:'clear'};g.raidPlan=null;const t=performance.now();await g.prepareRaid('outskirts');g.startRaid('outskirts');await g.uncover();const ms=Math.round(performance.now()-t);g.bots.clear();return {ms}"),
     {'wait': 4000}, js('frames', frames),
     js('inv', "g.inv.open?.();await sl(500);const t=performance.now();for(let i=0;i<30;i++)g.inv.render();return {renderMs:+((performance.now()-t)/30).toFixed(2)}")]
p = subprocess.run(['node', 'tools/shot.mjs', '--url', os.environ['URL'], '--start', '--out', out, '--actions', json.dumps(A)], capture_output=True, text=True, timeout=400)
for l in p.stdout.split('\n'):
    if '=> ' in l: print(l.split('=> ')[-1][:300])
    elif 'ERRORS' in l: print(l)
