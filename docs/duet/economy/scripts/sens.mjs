// 仮定を動かした時の1回の純益（6マップの平均）と、上着だけの出撃。実行: node sens.mjs <出力先>
import {run,MAPS,TIERS,ASSUME} from './sim.mjs';import fs from 'node:fs';
const avg=(a)=>a.reduce((x,y)=>x+y,0)/a.length,A=(t,o)=>{const a=MAPS.map(m=>run(m,t,o,900));return Math.round(avg(a.map(x=>x.net)))};
const fix={keySell:2,pocketRate:.2,redMod:.2,loseFoundKeys:1};const res={now:{},after:{}};
for(const [n,f] of [['now',{}],['after',fix]])for(const t of TIERS){const S=ASSUME[t],r=res[n][t]={};
 r['基準']=A(t,f);for(const [k,o] of Object.entries({'生還率 −20ポイント':{survive:S.survive-.2},'生還率 ＋20ポイント':{survive:S.survive+.2},'開ける箱 半分':{boxes:Math.round(S.boxes/2)},'開ける箱 1.5倍':{boxes:Math.round(S.boxes*1.5)},'倒す敵 なし':{kills:{},boss:0,bounty:0},'倒す敵 2倍':{kills:Object.fromEntries(Object.entries(S.kills).map(([a,b])=>[a,b*2]))},'空中補給を開けない':{drop:0},'ボスと賞金首を狙わない':{boss:0,bounty:0}}))r[k]=A(t,{...f,...o});
 console.log(n,t,Object.entries(r).map(([k,v])=>k+' '+Math.round(v/1e4)).join(' / '))}
// 上着だけ: 装備なし・敵も倒さない。生還しなくても鍵ポーチの中身は残る
res.jacketRun=[];for(const m of MAPS)for(const [n,f] of [['now',{}],['after',fix]])for(const b of [3,6]){const a=run(m,'normal',{...f,jacketsFirst:true,boxes:b,kills:{},boss:0,bounty:0,drop:0,survive:0},1500);res.jacketRun.push({map:m,ver:n,jackets:b,keys:a.keys})}
for(const n of ['now','after'])for(const b of [3,6])console.log('上着だけ',n,b,'着',MAPS.map(m=>m+' '+Math.round(res.jacketRun.find(x=>x.map===m&&x.ver===n&&x.jackets===b).keys/1e4)).join(' '));
fs.writeFileSync(process.argv[2]+'/sensitivity.json',JSON.stringify(res,null,1));
