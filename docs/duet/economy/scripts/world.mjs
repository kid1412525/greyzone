// マップごとの漁れる入れ物の一覧（鍵の部屋の中かどうかも）。実行: node world.mjs <greyzone> <マップ> <出力先>
import './hooks.mjs';
import fs from 'node:fs';
const R=process.argv[2]+'/src/', map=process.argv[3], out=process.argv[4];
const log=console.log; console.log=()=>{};console.info=()=>{};console.warn=()=>{};console.error=()=>{};
await import(R+'main.js').catch(()=>{});
const {World}=await import(R+'world.js'),{Physics}=await import(R+'physics.js');
const scene={children:[],add(){},remove(){},traverse(){},fog:null,background:null};
const w=new World(scene,new Physics(),{pbr:false,shadows:false},1,map);
const rooms=w.lockedRooms||[],inR=(l)=>rooms.find(r=>l.x>r.rect.x0-0.1&&l.x<r.rect.x1+0.1&&l.z>r.rect.z0-0.1&&l.z<r.rect.z1+0.1&&(l.y||0)>r.y0-0.5&&(l.y||0)<r.y0+2.6);
const list=w.loot.map(l=>({type:l.type,table:l.table||l.type,room:inR(l)?.id||null}));
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(`${out}/containers-${map}.json`,JSON.stringify({map,list,rooms:rooms.map(r=>({id:r.id,name:r.name,key:r.key})),hung:w.hung.length,notHung:w.hungNot.length,camp:w.botSpawns.map(b=>b.kind),pois:w.pois.length}));
const c={};for(const l of list){const k=(l.room?'[鍵]':'')+l.table;c[k]=(c[k]||0)+1}log(map,list.length,JSON.stringify(c));process.exit(0)
