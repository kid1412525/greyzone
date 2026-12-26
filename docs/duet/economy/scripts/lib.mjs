// 共通: ゲームのモジュールを画面なしで読み込む。argv[2] = greyzone の場所
import './hooks.mjs';
export const R=process.argv[2]+'/src/';
export const log=console.log;console.log=()=>{};console.info=()=>{};console.warn=()=>{};console.error=()=>{};
const im=(f)=>import(R+f);
await im('main.js').catch(()=>{});
export const {ITEMS,LOOT_TABLES,TYPE_LABEL}=await im('items.js');
export const T=await im('traders.js'),Inv=await im('inventory.js'),Rar=await im('rarity.js'),HR=await im('high-rate.js'),Mk=await im('market.js');
export const Bots=await im('bots.js'),Bosses=await im('bosses.js'),Bounty=await im('bounty.js'),BR=await im('boss-raid.js'),KP=await im('key-pouch.js');
export const Ins=await im('insurance.js'),Rep=await im('repair.js'),Base=await im('base.js'),Sq=await im('squad.js'),Prog=await im('progress.js'),Tasks=await im('tasks.js'),Goals=await im('goals.js'),Ach=await im('achievements.js'),Skins=await im('skins.js'),Decor=await im('hideout-decor.js'),WO=await im('weekly-ops.js'),Seas=await im('seasons.js'),SB=await im('stash-box.js'),Maps=await im('maps/index.js'),IU=await im('ui/inventory-ui.js'),XR=await im('extract-rules.js'),Forge=await im('boss-forge.js'),Mods=await im('mods.js'),Scav=await im('scav.js');
(await im('maps/space-game.js')).lunarTables();
export const {newItem,itemValue,generateLoot,pocketKey,Profile,Grid}=Inv;
/** 信頼度 ll・レベル lv の客 */
export function prof(ll=1,lv=50){const p=new Profile();T.ensureTraders(p);for(const t of T.TRADERS)p.traders.floor[t.id]=ll;Prog.ensureProgress(p);let xp=0;for(let L=1;L<lv;L++)xp+=Prog.xpStep(L);p.progress.xp=xp;return p}
export const sell=(it,p)=>T.sellOffers(it,p)[0].price;
export const setDay=(k)=>Mk.setMarketDate(new Date(2026,11,27+k));
export const mean=(a)=>a.reduce((s,x)=>s+x,0)/a.length;
export const q=(a,p)=>{const b=[...a].sort((x,y)=>x-y);return b[Math.min(b.length-1,Math.floor(p*b.length))]};
