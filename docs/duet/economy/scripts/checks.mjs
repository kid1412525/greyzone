// 抜け道と個別の収支の確認。実行: node checks.mjs <greyzone> <出力先>
import * as L from './lib.mjs';import fs from 'node:fs';
const {ITEMS,LOOT_TABLES,T,HR,Rar,Inv,Base,Mk,BR,Bosses,Bots,Sq,Ins,Rep,Goals,Tasks,Ach,WO,Forge,newItem,itemValue,generateLoot,pocketKey,prof,sell,setDay,log,R,Profile,mean,q}=L;
const out=process.argv[3],res={};const pick=(a)=>a[Math.floor(Math.random()*a.length)],rand=(a,b)=>a+Math.random()*(b-a);
const CL=await import(R+'corpse-loot.js'),AD=await import(R+'airdrop.js'),COL=await import(R+'collectibles.js'),BS=await import(R+'boss-stage.js');
const val=(it,p)=>ITEMS[it.id].type==='cash'?it.count:sell(it.grid?{...it,grid:null}:it,p);
// 1) 買い取りしないはずのカード
setDay(0);res.noTradeCards=Object.entries(ITEMS).filter(([,d])=>d.type==='key'&&d.noTrade).map(([id,d])=>({id,name:d.name,sellLL1:sell(newItem(id),prof(1)),sellLL4:sell(newItem(id),prof(4))}));
// 1b) 上着の鍵のうち、買い取りしないはずのカードが占める割合
{res.noTradeShare={};const p=prof(2);for(const t of ['normal','kimitsu','gokuhi']){HR.setRaidTier(t);HR.setRaidMap('outskirts');let n=0,v=0,nv=0,c=0;for(let i=0;i<4000;i++){setDay(0);const g=generateLoot('jacket');pocketKey(g);for(const x of g.items)if(ITEMS[x.id].type==='key'){const s=sell(x,p);v+=s;c++;if(ITEMS[x.id].noTrade){nv+=s;n++}}}res.noTradeShare[t]={count:+(n/c).toFixed(3),value:+(nv/v).toFixed(3)}}HR.setRaidTier('normal');log(JSON.stringify(res.noTradeShare),JSON.stringify(res.noTradeCards))}
// 2) 相場の日をまたぐ転売
{const p4=prof(4),ids=Object.keys(ITEMS).filter(i=>ITEMS[i].type==='loot'&&T.tradersFor(i).length&&!ITEMS[i].retired);const r=[];
 for(const id of ids){const b=[],s=[];for(let d=0;d<30;d++){setDay(d);const o=T.bestOffer(id,p4);b.push(o.unit);s.push(sell(newItem(id),p4))}
  let best={g:0};for(let i=0;i<30;i++)for(let j=i;j<30;j++){const g=s[j]/b[i]-1;if(g>best.g)best={g,i,j,buy:b[i],sell:s[j]}}
  let same=Math.max(...s.map((x,i)=>x/b[i]-1));const d=ITEMS[id];r.push({id,name:d.name,cells:d.w*d.h,stack:d.stack||1,same:+same.toFixed(3),gain:+best.g.toFixed(3),buyDay:best.i,sellDay:best.j,buy:best.buy,sell:best.sell,perCell:Math.round((best.sell-best.buy)/(d.w*d.h))})}
 r.sort((a,b)=>b.gain-a.gain);res.marketFlip=r;log('転売 同日で得',r.filter(x=>x.same>0).length,'日をまたぐ',r.filter(x=>x.gain>0).length,'/',r.length);r.slice(0,6).forEach(x=>log(JSON.stringify(x)));r.filter(x=>x.buy>3e6).forEach(x=>log(JSON.stringify(x)))}
// 3) 作業台
{const p=prof(4);setDay(0);const mk=(id)=>ITEMS[id].type==='loot'?Mk.marketBuyMult(ITEMS[id]):1;const sm=(id)=>ITEMS[id].type==='loot'?Mk.marketMult(id):1;
 res.craft=Base.RECIPES.map(r=>{const buy=r.items.reduce((s,[i,n])=>s+T.bestUnit(i,p)/mk(i)*n,0),raw=r.items.reduce((s,[i,n])=>s+sell(newItem(i),p)/sm(i)*n,0),o=Inv.newStacks(r.out[0],r.out[1]).reduce((s,i)=>s+sell(i,p),0);return{id:r.id,out:`${ITEMS[r.out[0]].name}×${r.out[1]}`,lv:r.lv,min:r.time*0.55,buyMats:Math.round(buy),sellMats:Math.round(raw),sellOut:o,profit:Math.round(o-buy),perHour:Math.round((o-buy)/(r.time*.55/60))}});
 res.craft.forEach(c=>log(JSON.stringify(c)))}
// 4) 護衛が持ち帰る物
{setDay(0);const p=prof(2);HR.setRaidTier('normal');HR.setRaidMap(null);res.guards=Object.entries(Sq.ROSTER).map(([id,r])=>{const n=r.tier>=3?2:1,a=[];for(let i=0;i<6000;i++){setDay(i%60);let k=generateLoot('jacket',Math.random,n).items.filter(x=>x.id!=='cash').slice(0,n);a.push(k.reduce((s,x)=>s+sell(x,p),0))}const cash=Math.round((r.cut||r.price)*.1);return{id,name:r.callsign,price:r.price,items:n,itemAvg:Math.round(mean(a)),itemMed:q(a,.5),cash,back:Math.round(mean(a)+cash)}});res.guards.forEach(c=>log(JSON.stringify(c)))}
// 5) 保険: 掛けた時の損得（装備価値1に対して）
res.insurance=[0,1,2,3,4,5].map(lv=>{const p=prof(1);Base.ensureBase(p);p.base.lv.intel=lv;const t=Ins.insTerms(p);return{lv,fee:t.fee,chance:t.chance,breakEvenDeath:+(t.fee/t.chance).toFixed(3)}});log(JSON.stringify(res.insurance));
// 6) 鍵: 部屋の中身の見込みと、元が取れる回数
{const P=Object.fromEntries(['normal','kimitsu','gokuhi'].map(t=>[t,JSON.parse(fs.readFileSync(`${out}/raw/ev-${t}.json`))])),cost={normal:1,kimitsu:2,gokuhi:4},p1=prof(1);setDay(0);res.keys=[];
 for(const m of ['outskirts','facility','metro','harbor','dam','space']){const C=JSON.parse(fs.readFileSync(`${out}/raw/containers-${m}.json`));for(const r of C.rooms){const d=ITEMS[r.key],l=C.list.filter(x=>x.room===r.id),o=T.bestOffer(r.key,p1),row={map:m,room:r.name,key:r.key,name:d.name,rarity:Rar.rarityOf(r.key),uses:d.uses,buy:o.unit,sell:sell(newItem(r.key),p1),boxes:l.length};
  for(const t of Object.keys(P)){const ev=l.reduce((s,x)=>s+P[t][x.type==='jacket'?x.table+'+':x.table].total,0);row[t]={ev:Math.round(ev),opens:Math.floor(d.uses/cost[t]),pay:+(o.unit/ev).toFixed(1),perOpen:Math.round(o.unit/d.uses*cost[t])}}res.keys.push(row)}}
 res.keys.forEach(k=>log(k.map,k.name,'紫金'[0]&&k.rarity,k.buy/1e4,k.sell/1e4,'EV',['normal','kimitsu','gokuhi'].map(t=>`${Math.round(k[t].ev/1e4)}/${k[t].pay}回`).join(' ')))}
// 7) 討伐戦（ボスレイド）: 報酬ケースは boss-raid.js の fillCache の本文をそのまま動かす
{const src=fs.readFileSync(R+'boss-raid.js','utf8');const cut=(n)=>{const i=src.indexOf(n);let k=src.indexOf('{',src.indexOf(')',i)),j=k,c=0;do{if(src[j]==='{')c++;if(src[j]==='}')c--;j++}while(c);return src.slice(i,j)};
 const con=(n)=>src.match(new RegExp(`const ${n} = (.*?);`,'s'))[1];const shuffle=(a)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const f=new Function('X',`const {ITEMS,Grid,newItem,newStacks,generateLoot,redRewards,RED_EXTRA_WEIGHTS,BR_CASH_MULT,BR_COLLECT_CHANCE,brFee,COLLECT_IDS,pick,rand,shuffle}=X;const RED_EXTRA=RED_EXTRA_WEIGHTS.map(e=>e[0]);const CASE_GUNS=${con('CASE_GUNS')};const SOUVENIR=${con('SOUVENIR')};${cut('function pickRedExtra')};${src.slice(src.indexOf('function fillCache'),src.indexOf('function placeCache'))};return fillCache`)({...L,...Inv,...BR,COLLECT_IDS:COL.COLLECT_IDS,pick,rand,shuffle});
 const g={time:0,settings:{},audio:{sfx(){}},scene:{add(){}},profile:{melee:{owned:Object.keys(ITEMS).filter(i=>ITEMS[i].type==='melee')}}},mgr={game:g,group:{add(){}},nav:null};
 const HOME={outskirts:['kng'],facility:['hsm'],metro:['obr'],harbor:['kur'],dam:['ymn'],space:['gsk']},EX={outskirts:['cmd','brt','snp'],facility:['szr','obr'],metro:['mgr','kur'],harbor:['fka','ymn'],dam:['skm','kur'],space:['ori','cmd']};
 res.bossRaid=[];for(const tier of ['normal','kimitsu','gokuhi']){HR.setRaidTier(tier);HR.setRaidMap('outskirts');const p=prof(4);const pool=AD.bonusPool(tier);
  for(const m of Object.keys(HOME)){const fee=BR.brFee(m,tier),cs=[],cc=[],bs=[],ca=[],ba=[];const fv=(x)=>{const v=val(x,p),d=ITEMS[x.id];return d.type==='key'?v*.4:d.type==='mod'&&v>7e6?v*.2:v};for(let i=0;i<350;i++){setDay(i%60);const hr=Math.random()<HR.HIGH_RATE_BOSS;HR.setHighRate(hr);const G=f(m,tier,hr,0);cc.push(G.items.filter(x=>x.id==='cash').reduce((s,x)=>s+x.count,0));cs.push(G.items.reduce((s,x)=>s+val(x,p),0));ca.push(G.items.reduce((s,x)=>s+fv(x),0));
   if(i<120){let s=0,u=0;for(const id of [...shuffle(EX[m].slice()).slice(0,2),...HOME[m]]){const d=Bosses.BOSSES[id],b=new Bots.Bot(mgr,d.kind,0,0);b.buildLoot();Bosses.BossCtl.prototype.dropLoot.call({squad:{def:d,tier,br:true,dir:{}}},b);s+=CL.lootGrids(b.loot).flatMap(x=>x.grid.items).reduce((a,x)=>{u+=fv(x);return a+val(x,p)},0)}bs.push(s);ba.push(u)}}
   HR.setHighRate(false);const r={map:m,tier,fee,cash:Math.round(mean(cc)),cache:Math.round(mean(cs)),cacheMed:Math.round(q(cs,.5)),bosses:Math.round(mean(bs)),cacheAfter:Math.round(mean(ca)),bossesAfter:Math.round(mean(ba))};res.bossRaid.push(r);log(tier,m,'参加費',fee/1e4,'現金',Math.round(r.cash/1e4),'ケース平均',Math.round(r.cache/1e4),'中央',Math.round(r.cacheMed/1e4),'ボス3体の持ち物',Math.round(r.bosses/1e4),'案',Math.round(r.cacheAfter/1e4),Math.round(r.bossesAfter/1e4))}}HR.setRaidTier('normal')}
// 8) 一度きり・定期の収入
{const sum=(a)=>a.reduce((s,x)=>s+x,0);res.fixed={tasks:{n:Tasks.TASKS.length,money:sum(Tasks.TASKS.map(t=>t.reward.money||0))},ach:{n:Ach.ACHIEVEMENTS?.length,money:sum((Ach.ACHIEVEMENTS||[]).map(a=>a.reward?.money||0))}};
 const dl=(kind,lv)=>{const a=[];for(let i=0;i<400;i++)a.push(sum(Goals.generate(kind,`x${i}`,lv).map(o=>o.rw.money)));return Math.round(mean(a))};res.fixed.daily={lv5:dl('daily',5),lv35:dl('daily',35)};res.fixed.weekly={lv5:dl('weekly',5),lv35:dl('weekly',35)};
 res.fixed.wops=WO.currentOps().map(o=>({mult:o.mult,first:o.reward.cash,box:o.reward.box}));
 const p=prof(1);Base.ensureBase(p);res.fixed.fund=[1,2,3,4,5].map(l=>{p.base.lv.gen=l;const f=Base.fundSpec(p,l);return{lv:l,perMin:f.rate,cap:f.cap,fillMin:Math.round(f.cap/f.rate)}});log(JSON.stringify(res.fixed))}
fs.writeFileSync(out+'/checks.json',JSON.stringify(res,null,1));process.exit(0)
