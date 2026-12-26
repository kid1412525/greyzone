// 装備一式の値段・装備価値・保険・修理。実行: node loadouts.mjs <greyzone> <出力先>
import * as L from './lib.mjs';import fs from 'node:fs';
const {ITEMS,T,Ins,Rep,Base,newItem,itemValue,prof,log}=L;const out=process.argv[3];
const LO={
 early:{name:'序盤（Lv5・信頼度1）',ll:1,lv:5,base:{intel:0,repair:1},w:'w_vk5',mods:{sight:'md_reddot'},w2:'w_px9',armor:'ar_police',helmet:'hm_ball',rig:'rig_chest',bag:'bp_tac',ammo:['a_9ap',120],meds:[['m_kit',1],['m_band',2],['m_pain',1]]},
 mid:{name:'中盤（Lv18・信頼度3）',ll:3,lv:18,base:{intel:2,repair:3},w:'w_vector',mods:{sight:'md_holo',muzzle:'md_supp9',mag:'md_mag9p'},armor:'ar_samurai',helmet:'hm_fast',rig:'rig_spider',bag:'bp_carbon',ammo:['a_9ss',150],meds:[['m_kit',1],['m_surg',1],['m_band',2],['m_pain',1]]},
 late:{name:'終盤・金装備（Lv35・信頼度4）',ll:4,lv:35,base:{intel:5,repair:5},w:'w_hk416',mods:{sight:'md_lpvo6',muzzle:'md_supp556',mag:'md_mag556_40'},armor:'ar_asura',helmet:'hm_maska',rig:'rig_spider',bag:'bp_frame',ammo:['a_556m',180],meds:[['m_kit3',1],['m_surg2',1],['m_band3',1],['m_pain3',1]]},
 lateRed:{name:'終盤・赤い銃（Lv35・信頼度4）',ll:4,lv:35,base:{intel:5,repair:5},w:'w_m7',mods:{sight:'md_lpvo6',muzzle:'md_supp68'},armor:'ar_asura',helmet:'hm_maska',rig:'rig_spider',bag:'bp_frame',ammo:['a_68hyb',150],meds:[['m_kit3',1],['m_surg2',1],['m_band3',1],['m_pain3',1]]},
};
const res={};
for(const [k,o] of Object.entries(LO)){const p=prof(o.ll,o.lv);Base.ensureBase(p);Object.assign(p.base.lv,o.base);
 const parts=[];const buy=(id,n=1)=>{const of=T.bestOffer(id,p);if(!of||of.locked)log('LOCKED',k,id,of?.label);parts.push([ITEMS[id].name,n,of.unit*n]);return of.unit*n};
 let gear=0,use=0;
 const w=newItem(o.w,{loaded:0});w.mods={};for(const [s,m] of Object.entries(o.mods)){w.mods[s]=newItem(m);gear+=buy(m)}gear+=buy(o.w);p.equip.primary=w;
 if(o.w2){p.equip.secondary=newItem(o.w2,{loaded:0});gear+=buy(o.w2)}
 for(const [s,id] of [['armor',o.armor],['helmet',o.helmet],['rig',o.rig],['backpack',o.bag]]){p.equip[s]=newItem(id);gear+=buy(id)}
 use+=buy(o.ammo[0],o.ammo[1]);for(const it of L.Inv.newStacks(o.ammo[0],o.ammo[1]))if(!p.equip.rig.grid.autoAdd(it)&&!p.equip.backpack.grid.autoAdd(it)&&!p.pockets.autoAdd(it))log('no room');
 for(const [id,n] of o.meds){use+=buy(id,n);for(let i=0;i<n;i++){const it=newItem(id);p.equip.rig.grid.autoAdd(it)||p.pockets.autoAdd(it)||p.equip.backpack.grid.autoAdd(it)}}
 const ins=Ins.insurableSlots(p),fee=ins.reduce((a,r)=>a+r.fee,0),t=Ins.insTerms(p);
 const rep=[p.equip.armor,p.equip.helmet].reduce((a,it)=>{const c={...it,dur:Math.round(ITEMS[it.id].maxDur*0.5)};return a+(Rep.repairQuote(c,Rep.benchLv(p))?.cost||0)},0);
 const bg=ITEMS[o.bag];
 res[k]={name:o.name,ll:o.ll,gear,consumables:use,total:gear+use,gearValue:Math.round(p.gearValue()),insFee:fee,insChance:t.chance,insFeePct:t.fee,repairHalf:rep,bagCells:bg.gw*bg.gh,parts};}
fs.writeFileSync(out+'/loadouts.json',JSON.stringify(res,null,1));for(const [k,r] of Object.entries(res))log(k,JSON.stringify({...r,parts:undefined}));process.exit(0)
