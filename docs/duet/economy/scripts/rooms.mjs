// 鍵の部屋の中身の見込み（今／案のあと）。実行: node rooms.mjs <出力先>
import fs from 'node:fs';const D=process.argv[2],J=(f)=>JSON.parse(fs.readFileSync(D+'/'+f));
const T=['normal','kimitsu','gokuhi'],P=Object.fromEntries(T.map(t=>[t,J(`raw/pools-${t}.json`)])),K=J('checks.json').keys,RN=['一般','良品','希少','極希少','伝説','至宝'];
const ev=(t,k,f)=>P[t][k].reduce((s,x)=>s+x.reduce((u,i)=>u+f(i),0),0)/P[t][k].length;
const now=(i)=>i[0],fix=(i)=>i[2]===1?i[0]*.4:i[2]===5?i[0]*.4*.2:i[2]===4&&i[0]>7e6?i[0]*.2:i[0];
const out=[];for(const k of K){const C=J(`raw/containers-${k.map}.json`).list.filter(l=>l.room&&J(`raw/containers-${k.map}.json`).rooms.find(r=>r.id===l.room).key===k.key);const r={map:k.map,key:k.key,name:k.name,rar:k.rarity,rarity:RN[k.rarity],buy:k.buy,sell:k.sell,uses:k.uses};
 for(const t of T){r[t]={now:0,after:0};for(const l of C){const n=l.type==='jacket'?l.table+'+':l.table;r[t].now+=ev(t,n,now);r[t].after+=ev(t,n,fix)}r[t].now=Math.round(r[t].now);r[t].after=Math.round(r[t].after)}out.push(r)}
out.sort((a,b)=>a.rar-b.rar||a.buy-b.buy);fs.writeFileSync(D+'/rooms.json',JSON.stringify(out,null,1));
for(const r of out)console.log(r.rarity,r.map,r.name,'買',r.buy/1e4,'売',Math.round(r.sell/1e4),'中身 今/案',T.map(t=>`${Math.round(r[t].now/1e4)}/${Math.round(r[t].after/1e4)}`).join('  '),'案での元(ノーマル)',(r.buy/r.normal.after).toFixed(1));
