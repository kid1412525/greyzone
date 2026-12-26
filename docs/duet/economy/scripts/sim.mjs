// 1回の出撃の収支。実行: node sim.mjs <出力先>（先に world.mjs, pools.mjs, loadouts.mjs を動かす）
import fs from 'node:fs';
const D=process.argv[2],J=(f)=>JSON.parse(fs.readFileSync(D+'/'+f));
export const MAPS=['outskirts','facility','metro','harbor','dam','space'],TIERS=['normal','kimitsu','gokuhi'];
const C=Object.fromEntries(MAPS.map(m=>[m,J(`raw/containers-${m}.json`)])),P=Object.fromEntries(TIERS.map(t=>[t,J(`raw/pools-${t}.json`)])),LO=J('loadouts.json');
let s=12345;const rnd=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const pick=(a)=>a[Math.floor(rnd()*a.length)],pois=(x)=>{const f=Math.floor(x);return f+(rnd()<x-f?1:0)},mean=(a)=>a.reduce((x,y)=>x+y,0)/a.length,q=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.floor(p*(b.length-1))]};
// ボス: 抽選（bosses.js の chance と上限）
const BOSS={outskirts:[['cmd',.5],['snp',.4],['brt',.45],['kng',.35],2],facility:[['hsm',.32],['szr',.32],1],metro:[['obr',.3],['mgr',.3],1],harbor:[['kur',.3],['fka',.3],1],dam:[['ymn',.3],['skm',.3],1],space:[['gsk',.32],['ori',.32],1]};
const EXTRA={normal:0,kimitsu:.35,gokuhi:.7},BOUNTY={normal:.25,kimitsu:.4,gokuhi:.55};
// ↓ ここから仮定（コードにない数）
export const ASSUME={
 normal:{lo:'early',boxes:14,kills:{drifter:2,mercenary:.5,guard:.5},boss:.1,drop:.3,bounty:.1,convoy:0,survive:.55,secure:4},
 kimitsu:{lo:'mid',boxes:18,kills:{drifter:3,mercenary:1,guard:1},boss:.3,drop:.8,bounty:.4,convoy:0,survive:.6,secure:6},
 gokuhi:{lo:'late',boxes:22,kills:{drifter:3,mercenary:2,guard:1.5},boss:.5,drop:1.2,bounty:.5,convoy:0,survive:.65,secure:9}};
export function run(map,tier,o={},n=2500){
 const A={...ASSUME[tier],...o},pool=P[tier],lo=LO[A.lo],kv=(o.keySell??5)/5,pk=o.pocketRate??1,nk=o.naturalKey??1; // pocketRate: 上着の鍵の出る割合（今=1）
 const open=C[map].list.filter(l=>!l.room),sp=map==='space'?'sp_':'';
 const cap=(lo.bagCells+5+6)*.9,H=[],K=[],DE=[],HK=[];
 for(let i=0;i<n;i++){
  const L=open.slice(),ex=Math.round(C[map].list.length*EXTRA[tier]);for(let k=0;k<ex;k++){let r=rnd()*7.5;L.push(r<3?{type:'jacket',table:'jacket'}:r<5?{type:'toolbox',table:'toolbox'}:r<6.5?{type:'medcase',table:'medcase'}:{type:'weaponbox',table:'weaponbox'})}
  for(let k=L.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[L[k],L[j]]=[L[j],L[k]]}
  if(o.jacketsFirst)L.sort((a,b)=>(b.type==='jacket')-(a.type==='jacket'));
  const vr=o.vaultRed??1;const S=L.slice(0,A.boxes).map(l=>pick(pool[l.type==='jacket'?l.table+'+':l.table]));
  if(o.rooms)for(const l of C[map].list)if(l.room&&(o.rooms===true||o.rooms.includes(l.room))){const g=pick(pool[l.type==='jacket'?l.table+'+':l.table]);S.push(l.table==='lk_vault'&&vr<1?g.filter(i=>i[2]!==3||rnd()<vr):g)}
  for(const [k,x] of Object.entries(A.kills))for(let c=pois(x);c>0;c--)S.push(pick(pool['c:'+k]));
  const B=BOSS[map],mx=B.at(-1),up=B.slice(0,-1).filter(b=>rnd()<b[1]).slice(0,mx);for(const b of up)if(rnd()<A.boss){S.push(pick(pool['b:'+b[0]]));for(let c=0;c<2;c++)S.push(pick(pool['e:'+b[0]]))}
  if(rnd()<BOUNTY[tier]&&rnd()<A.bounty){S.push(pick(pool.tag));S.push(pick(pool['c:mercenary']))}
  {const c=Math.min(2.45,A.drop)/2.45;for(const [w,b] of [[1,1],[1,0],[.45,0]])if(rnd()<w&&rnd()<c)S.push(pick(b&&pool['airdrop*']?pool['airdrop*']:pool.airdrop))}
  const rm=o.redMod??1,dm=o.noDia?0:1;const take=(X)=>{let keys=0,cash=0,used=0,v=0;const I=[];for(const g of X)for(const it of g){if(it[2]===1||it[2]===5){if(it[2]===5&&rnd()>pk)continue;if(rnd()<nk)keys+=it[0]*kv}else if(it[2]===2)cash+=it[0];else I.push(it[2]===4&&it[0]>7e6?[it[0]*rm,it[1],4]:it[2]===3&&it[0]>6e7?[it[0]*dm,it[1],3]:it)}
   I.sort((a,b)=>b[0]/b[1]-a[0]/a[1]);for(const it of I)if(used+it[1]<=cap){used+=it[1];v+=it[0]}
   let sc=0,su=0;for(const it of I.filter(x=>x[2]!==4).sort((a,b)=>b[0]-a[0]))if(su+it[1]<=A.secure){su+=it[1];sc+=it[0]}return{keys,all:keys+cash+v,safe:(o.loseFoundKeys?0:keys)+sc}};
  const a=take(S);H.push(a.all);HK.push(a.keys);for(let k=S.length-1;k>0;k--){const j=Math.floor(rnd()*(k+1));[S[k],S[j]]=[S[j],S[k]]}DE.push(take(S.slice(0,Math.floor(rnd()*S.length))).safe)}
 const use=lo.consumables*.6+lo.repairHalf,insBack=lo.insChance*lo.gear*.97,lose=lo.total-insBack,win=mean(H),dead=mean(DE);
 const net=A.survive*(win-use)+(1-A.survive)*(dead-lose)-lo.insFee;
 return{map,tier,win:Math.round(win),winMed:q(H,.5),win10:q(H,.1),win90:q(H,.9),keys:Math.round(mean(HK)),dead:Math.round(dead),deadMed:q(DE,.5),cost:{ins:lo.insFee,use:Math.round(use),lose:Math.round(lose),total:lo.total},net:Math.round(net),survive:A.survive}}
if(process.argv[1].endsWith('sim.mjs')){const M=(x)=>(x/1e4).toFixed(0).padStart(6);const res=[];
 for(const t of TIERS){for(const m of MAPS){const a=run(m,t),b=run(m,t,{keySell:1}),c=run(m,t,{keySell:0});res.push({...a,netKey1:b.net,netKey0:c.net,winKey1:b.win,winKey0:c.win});
  console.log(t.padEnd(8),m.padEnd(10),'脱出 平均',M(a.win),'中央',M(a.winMed),'10%',M(a.win10),'90%',M(a.win90),'| 鍵',M(a.keys),'| 死亡時に残る',M(a.dead),'| 1回の純益',M(a.net),'| 鍵1倍なら',M(b.net),'鍵なし',M(c.net))}}
 fs.writeFileSync(D+'/raid.json',JSON.stringify({assume:ASSUME,rows:res},null,1))}
