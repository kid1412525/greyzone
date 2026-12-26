import {run,MAPS,TIERS} from './sim.mjs';import fs from 'node:fs';
const M=(x)=>(x/1e4).toFixed(0).padStart(6),avg=(a)=>a.reduce((x,y)=>x+y,0)/a.length;
const O={'今':{},'鍵の売値5→1倍':{keySell:1},'上着の鍵50→10%':{pocketRate:.2},'上着50→5%':{pocketRate:.1},'売値5→2＋上着50→10%':{keySell:2,pocketRate:.2},'売値5→2＋上着10%＋赤部品1/5':{keySell:2,pocketRate:.2,redMod:.2},'売値1＋赤部品1/5':{keySell:1,redMod:.2},'今＋拾った鍵は死ぬと失う':{loseFoundKeys:1},'案（売値2・上着10%・赤部品1/5・拾った鍵は死ぬと失う）':{keySell:2,pocketRate:.2,redMod:.2,loseFoundKeys:1},'売値1＋赤部品1/5＋死ぬと失う':{keySell:1,redMod:.2,loseFoundKeys:1},'鍵なし':{keySell:0},'鍵なし・ダイヤなし':{keySell:0,noDia:1}};
const res={};for(const [k,o] of Object.entries(O)){const r={};for(const t of TIERS){const a=MAPS.map(m=>run(m,t,o,1200));r[t]={net:Math.round(avg(a.map(x=>x.net))),win:Math.round(avg(a.map(x=>x.win))),med:Math.round(avg(a.map(x=>x.winMed))),dead:Math.round(avg(a.map(x=>x.dead))),deadNet:Math.round(avg(a.map(x=>x.dead-x.cost.lose-x.cost.ins)))}}res[k]=r;
 console.log(k.padEnd(26),TIERS.map(t=>`${t} 純益${M(r[t].net)} 脱出${M(r[t].win)} 中央${M(r[t].med)} 死亡時の純益${M(r[t].deadNet)}`).join(' | '))}
fs.writeFileSync(process.argv[2]+'/options.json',JSON.stringify(res,null,1));
