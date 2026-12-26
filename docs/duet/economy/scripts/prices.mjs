// 支出の全部の表（画面で払う額）。実行: node prices.mjs <greyzone> <出力先>
import {log,ITEMS,TYPE_LABEL,T,Rar,Inv,Ins,Base,Sq,Skins,Decor,SB,Maps,IU,KP,BR,XR,Forge,Goals,Scav,newItem,prof,sell,setDay,R} from './lib.mjs';
import fs from 'node:fs';
const out=process.argv[3];setDay(0);const RN=['一般','良品','希少','極希少','伝説','至宝'];
const P=[1,2,3,4].map(l=>prof(l,60));
// 相場は日で変わる。既定の額は「相場1.00」の額で出す
const Mk=(await import(R+'market.js'));
const rows=[];const add=(cat,id,name,o)=>rows.push({cat,id,name,...o});
for(const [id,d] of Object.entries(ITEMS)){const ts=T.tradersFor(id);if(!ts.length)continue;
 const off=(ll)=>{const c=ts.map(t=>({t,u:T.buyUnit(t,id,P[ll-1]),n:T.itemLL(t,id)}));return c};
 const mk=d.type==='loot'?Mk.marketBuyMult(d):1;
 const o1=off(1),best=o1.reduce((a,b)=>b.u<a.u||(b.u===a.u&&b.n<a.n)?b:a);const u1=Math.round(best.u/mk),u4=Math.round(off(4).find(x=>x.t===best.t).u/mk);
 const n=d.type==='ammo'?1:1;const it=newItem(id,{count:1});if(d.type==='weapon')it.loaded=0;
 let s=null;if(d.type!=='melee'&&d.type!=='box'){const sm=d.type==='loot'?Mk.marketMult(id):1;s=Math.round(T.sellOffers(it,P[0])[0].price/sm)}
 add(TYPE_LABEL[d.type]||d.type,id,d.name,{rarity:RN[Rar.rarityOf(id)],trader:T.TRADER[best.t].short,needLL:best.n,needLv:d.minLv||1,priceLL1:u1,priceLL4:u4,sell:s,back:s!=null?+(s/u1).toFixed(3):null,unit:d.type==='ammo'?'1発':d.uses>1?`${d.uses}回分`:'1個'})}
const misc=(cat,id,name,price,note='')=>add(cat,id,name,{priceLL1:price,priceLL4:price,note});
for(const f of Base.FACILITIES)f.levels.forEach((L,i)=>{const p=P[1];const m=L.items.reduce((s,[iid,n])=>{const u=T.bestUnit(iid,p)/(ITEMS[iid].type==='loot'?Mk.marketBuyMult(ITEMS[iid]):1);return s+(isFinite(u)?u*n:0)},0);misc('拠点の設備',`${f.id}${i+1}`,`${f.name} Lv${i+1}`,L.money,`素材を全部買うと ＋₵${Math.round(m).toLocaleString()} · ${L.eff}`);rows.at(-1).withMats=Math.round(L.money+m)});
for(const [id,r] of Object.entries(Sq.ROSTER))misc('護衛（1出撃）',id,`${r.callsign}（${r.role}）`,r.price,`Lv${r.lv} · 生きて一緒に脱出すると現金 ₵${Math.round((r.cut||r.price)*0.1).toLocaleString()} ほどと品 ${r.tier>=3?2:1} 点が戻る`);
for(const [id,s] of Object.entries(Skins.SKINS))if(s.price>0)misc(s.melee?'近接の塗装':'銃の塗装',id,s.name,s.price);
for(const [id,s] of Object.entries(Skins.MELEE_SKINS))if(s.price>0)misc('近接の塗装',id,s.name,s.price);
for(const d of Decor.DECOR)if(d.price>0)misc('模様替え',d.id,d.name,d.price,d.lv?`Lv${d.lv}`:'');
for(const s of KP.KEY_SIZES)if(s.cost)misc('鍵ポーチの拡張',`key${s.w}x${s.h}`,`${s.w}×${s.h}（区分ごと）`,s.cost);
for(const s of IU.SECURE_UP)misc('金庫（セキュアポーチ）の拡張',`sec${s.w}x${s.h}`,`${s.w}×${s.h}`,s.cost);
for(const m of Maps.MAP_ORDER)for(const t of ['normal','kimitsu','gokuhi'])misc('討伐戦の参加費',`${m}/${t}`,`${Maps.MAPS[m].name} ${({normal:'ノーマル',kimitsu:'機密',gokuhi:'極秘'})[t]}`,BR.brFee(m,t));
for(const r of Forge.FORGE)add('討伐工房',r.id,Forge.nameOf(r),{priceLL1:0,priceLL4:0,note:r.need.map(([i,n])=>`${Forge.needName(i)}×${n}`).join('、')});
misc('日替わり依頼の交換','reroll','1回目',5000,'1回ごとに ＋₵5,000');misc('略奪者の待機時間の短縮','scavskip','満額（15分）',37500,'残り1分につき ₵2,500');
misc('有料の脱出地点','paid','所持現金から',15000,'マップにより ₵15,000〜20,000');
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/expenses.json',JSON.stringify(rows,null,1));
const c={};for(const r of rows){(c[r.cat]||=[]).push(r)}
for(const [k,l] of Object.entries(c))log(k,l.length,Math.min(...l.map(r=>r.priceLL1)),Math.max(...l.map(r=>r.priceLL1)));
for(const k of ['武器','ボディアーマー','ヘルメット','リグ','バックパック','弾薬','医薬品','鍵','修理キット','工具','ツール','投擲物'])for(const r of (c[k]||[]).sort((a,b)=>a.priceLL1-b.priceLL1))log([k,r.id,r.name.slice(0,18),r.rarity,`${r.trader}LL${r.needLL}/Lv${r.needLv}`,r.priceLL1,r.priceLL4,r.sell,r.back].join('\t'));
process.exit(0)
