import { teaching } from './copa-mates.mjs';

import { CATALOG } from './copa-partida.mjs';
const prices=new Map(CATALOG.map(([id,,cost])=>[id,cost]));
const saving=a=>a.role!=='guest';
// Los regalos del evento se equipan directamente. La lista de compras
// sigue representando solo los artículos adquiridos con puntos.
const wearable=(items,id)=>prices.get(id)===0||items.includes(id);

export function wardrobe(db,a){
  const canGold=a.earned();
  if(!saving(a))return {earned:0,school:0,awards:0,spent:0,balance:0,items:[],gear:'',pet:'',rev:0,gold:false,canGold:false,saving:false};
  const member=a.key;
  const school=db.prepare('SELECT points FROM sala_game_scores WHERE member_hash=?').bind(member).first()?.points||0;
  const awards=db.prepare('SELECT COALESCE(SUM(points),0) AS total FROM copa_premios_v1 WHERE member_hash=?').bind(member).first().total;
  const paid=db.prepare('SELECT item,cost FROM copa_compras_v1 WHERE member_hash=?').bind(member).all().results;
  const items=paid.map(r=>r.item).filter(id=>prices.has(id));
  const spent=paid.reduce((n,r)=>n+r.cost,0),earned=school+awards;
  const w=db.prepare('SELECT gear,pet,gold,rev FROM copa_ropa_v1 WHERE member_hash=?').bind(member).first();
  return {school,awards,earned,spent,balance:Math.max(0,earned-spent),items,
    gear:wearable(items,w?.gear)?w.gear:'',pet:items.includes(w?.pet)?w.pet:'',
    gold:canGold&&(!w||!!w.gold),canGold,rev:w?.rev||0,saving:true};
}

export function dress(db,a,cmd,now){
  return db.transaction(()=>{
    const w=wardrobe(db,a);
    if(!w.saving)return {issue:'guest',wallet:w};
    if(cmd.op==='buy'){
      const item=cmd.item,cost=prices.get(item);
      if(!cost)return {issue:'invalid',wallet:w};
      if(w.items.includes(item))return {wallet:w,owned:true};
      if(cost>w.balance)return {issue:'balance',wallet:w};
      db.prepare('INSERT INTO copa_compras_v1(member_hash,item,cost,bought_at) VALUES(?,?,?,?)')
        .bind(a.key,item,cost,now).run();
    }else{
      const {gear,pet,gold}=cmd;
      if(typeof gold!=='boolean'||(gold&&!w.canGold)||
        (gear!==''&&!wearable(w.items,gear))||
        (pet!==''&&(!['owl','penguin'].includes(pet)||!w.items.includes(pet))))return {issue:'locked',wallet:w};
      if(cmd.rev!==w.rev)return {issue:'changed',wallet:w};
      db.prepare(`INSERT INTO copa_ropa_v1(member_hash,gear,pet,gold,rev) VALUES (?,?,?,?,1)
        ON CONFLICT(member_hash) DO UPDATE SET gear=excluded.gear,pet=excluded.pet,gold=excluded.gold,rev=rev+1`)
        .bind(a.key,gear,pet,gold?1:0).run();
    }
    return {wallet:wardrobe(db,a)};
  });
}

export function issueAwards(db,room,now){
  if(room.paid||room.match?.phase!=='done')return;
  db.transaction(()=>{
    for(const row of room.match.rows){
      if(row.cpu||row.left||!row.connected||!row.points||row.role==='guest')continue;
      db.prepare(`INSERT INTO copa_premios_v1(member_hash,match_id,points,paid_at) VALUES(?,?,?,?)
        ON CONFLICT(member_hash,match_id) DO NOTHING`).bind(row.key,room.id,row.points,now).run();
    }
  });
  room.paid=true;
}
export function levels(db){
  const result={};
  for(const group of ['3A','6B']){
    const row=db.prepare('SELECT settings FROM copa_nivel_v1 WHERE group_id=?').bind(group).first();
    result[group]=teaching(group,row?JSON.parse(row.settings):{});
  }
  return result;
}
export function setLevel(db,a,cmd){
  if(a.role!=='teacher'||!['3A','6B'].includes(a.group))return {issue:'teacher'};
  db.prepare('INSERT INTO copa_nivel_v1(group_id,settings) VALUES (?,?) ON CONFLICT(group_id) DO UPDATE SET settings=excluded.settings')
    .bind(a.group,JSON.stringify(teaching(a.group,cmd.settings))).run();
  return {settings:levels(db)};
}
