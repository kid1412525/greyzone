// 入れ物・死体・投下の中身を、ゲームの抽選関数そのもので何千回も作り、売値を付けて保存する。
// 実行: node pools.mjs <greyzone> <normal|kimitsu|gokuhi> <出力先>
import * as L from './lib.mjs';import fs from 'node:fs';
const {ITEMS,LOOT_TABLES,HR,Rar,Bots,Bosses,Bounty,generateLoot,pocketKey,prof,sell,setDay,newItem,log,R}=L;
const tier=process.argv[3],out=process.argv[4];
const CL=await import(R+'corpse-loot.js'),AD=await import(R+'airdrop.js');
const LL={normal:2,kimitsu:3,gokuhi:4}[tier],p=prof(LL);
HR.setRaidTier(tier);HR.setRaidMap('outskirts');
const GEAR=new Set(['weapon','armor','helmet','rig','backpack','mod']);
const val=(it)=>ITEMS[it.id].type==='cash'?it.count:sell(it.grid?{...it,grid:null}:it,p);
// [売値, マス, 種類]  種類: 0 ふつう 1 鍵(抽選表) 2 現金 3 赤 4 装備 5 鍵(上着のポケット)
const rec=(it,pk)=>{const d=ITEMS[it.id];return [val(it),d.w*d.h,d.type==='key'?(pk?5:1):d.type==='cash'?2:Rar.rarityOf(it.id)===5&&!GEAR.has(d.type)?3:GEAR.has(d.type)?4:0]};
const pools={};let seed=0;const day=()=>{setDay(seed++%60);HR.setHighRate(Math.random()<HR.HIGH_RATE_CHANCE)};
const box=(k,n,f)=>{const a=[];for(let i=0;i<n;i++){day();a.push(f())}pools[k]=a};
for(const t of Object.keys(LOOT_TABLES))if(!/airdrop|convoy/.test(t))box(t,1500,()=>generateLoot(t).items.map(i=>rec(i)));
for(const t of ['jacket','sp_jacket'])box(t+'+',2500,()=>{const g=generateLoot(t),b=new Set(g.items);pocketKey(g);return g.items.map(i=>rec(i,!b.has(i)))});
const pick=(a)=>a[Math.floor(Math.random()*a.length)];
box('airdrop',2000,()=>generateLoot('airdrop').items.map(i=>rec(i)));
const bp=AD.bonusPool(tier);if(bp.length)box('airdrop*',2000,()=>AD.withGuaranteed(generateLoot('airdrop'),pick(bp)).items.map(i=>rec(i)));
const g={time:0,settings:{},audio:{sfx(){}},scene:{add(){}},profile:{melee:{owned:Object.keys(ITEMS).filter(i=>ITEMS[i].type==='melee')}}};
const mgr={game:g,group:{add(){}},nav:null};
const corpse=(b)=>CL.lootGrids(b.loot).flatMap(G=>G.grid.items.map(i=>rec(i)));
const bot=(k,then)=>()=>{const b=new Bots.Bot(mgr,k,0,0);b.buildLoot();then?.(b);return corpse(b)};
for(const k of ['drifter','mercenary','guard','boss'])box('c:'+k,900,bot(k));
for(const [id,d] of Object.entries(Bosses.BOSSES)){box('b:'+id,500,bot(d.kind,(b)=>Bosses.BossCtl.prototype.dropLoot.call({squad:{def:d,tier,dir:{}}},b)));box('e:'+id,250,bot(d.escortKind))}
box('tag',60,()=>[[val(newItem(Bounty.BOUNTY_TAGS[tier].id)),1,3]]);
const ev={};for(const [k,a] of Object.entries(pools)){const s=(f)=>Math.round(a.reduce((t,x)=>t+x.filter(f).reduce((u,y)=>u+y[0],0),0)/a.length);ev[k]={total:s(()=>1),keys:s(y=>y[2]===1||y[2]===5),red:s(y=>y[2]===3),gear:s(y=>y[2]===4)}}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(`${out}/pools-${tier}.json`,JSON.stringify(pools));fs.writeFileSync(`${out}/ev-${tier}.json`,JSON.stringify(ev,null,1));
log(tier,JSON.stringify(Object.fromEntries(Object.entries(ev).filter(([k])=>/:|air|jacket|tag/.test(k)).map(([k,v])=>[k,[v.total,v.keys]]))));process.exit(0)
