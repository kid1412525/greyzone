// 鍵を全部持っている時（終盤）の1回の純益。鍵の部屋を全部開ける。実行: node late.mjs <出力先>
import {run,MAPS,TIERS} from './sim.mjs';import fs from 'node:fs';
const fix={keySell:2,pocketRate:.2,redMod:.2,loseFoundKeys:1},M=(x)=>Math.round(x/1e4),rooms=JSON.parse(fs.readFileSync(process.argv[2]+'/rooms.json')),cost={normal:1,kimitsu:2,gokuhi:4},res=[];
for(const m of MAPS)for(const t of TIERS){const wear=rooms.filter(r=>r.map===m).reduce((s,r)=>s+r.buy/r.uses*cost[t],0),a=run(m,t,{rooms:true},900),b=run(m,t,{rooms:true,...fix},900),c=run(m,t,{rooms:true,vaultRed:.6,...fix},900);res.push({map:m,tier:t,now:a.net,after:b.net,afterVault:c.net,keyWear:Math.round(wear)});console.log(m,t,'今',M(a.net),'案',M(b.net),'案＋最高機密金庫の赤を6割に',M(c.net),'鍵の減り',M(wear))}
fs.writeFileSync(process.argv[2]+'/late.json',JSON.stringify(res,null,1));
