// El estado duradero es la última versión de cada celda, incluidas las retiradas.
// Las posiciones y el límite de ráfaga se conservan sólo durante la sesión del proceso.
import {N,H,MAX_KIND,buildable} from './isla-base.mjs';

const latest=db=>db.prepare('SELECT COALESCE(MAX(rev),0) AS rev FROM sala_isla').first().rev;
const validRev=n=>Number.isSafeInteger(n)&&n>=0;
function packed(row,member){
  return [row.cell,row.kind,row.owner===member?1:0,row.rev];
}
const pageSize=512;
export function islandView(db,local,active,teacher,request,peers,now){
  const me=active.player_id;
  if(!request||request.v!==1){
    local.builders?.delete(me);
    return {};
  }
  const {pos,rev}=request;
  if(!validRev(rev)||!Array.isArray(pos)||pos.length!==6||!pos.every(Number.isSafeInteger))return {};
  const [x,y,z,dir,action,block]=pos;
  if(x<0||x>=N*100||z<0||z>=N*100||y<0||y>(H+5)*100||dir<0||dir>359||
    action<0||action>7||block<1||block>MAX_KIND)return {};
  const all=local.builders??=new Map();
  const live=new Map(peers.map(p=>[p.playerId,p])),people=[];
  for(const [id,other] of all){
    const peer=live.get(id);
    if(!peer||other.until<now){all.delete(id);continue;}
    if(id!==me)people.push([id,...other.pos,peer.avatar==='girl'?1:0,peer.gold?1:0]);
  }
  if(live.has(me))all.set(me,{pos,until:now+18000});
  const current=local.islandRev??=latest(db);
  const reset=rev>current;
  const after=reset?0:rev;
  let rows=[];
  if(after<current){
    // Un cliente nuevo recibe sólo construcciones presentes. Las siguientes páginas
    // incluyen también retiradas para que los cambios durante la carga no se pierdan.
    rows=db.prepare(after===0
      ? 'SELECT cell,kind,owner,rev FROM sala_isla WHERE kind>0 ORDER BY rev LIMIT 513'
      : 'SELECT cell,kind,owner,rev FROM sala_isla WHERE rev>? ORDER BY rev LIMIT 513');
    rows=(after===0?rows:rows.bind(after)).all().results;
  }
  const more=rows.length>pageSize;
  if(more)rows.length=pageSize;
  return {island:{rev:more?rows.at(-1).rev:current,more,reset,
    changes:rows.map(row=>packed(row,active.member_hash)),people,
    edit:active.group_id!=='G',moderate:!!teacher}};
}

function budget(local,member,n,now,fail){
  const buckets=local.islandBuckets??=new Map();
  for(const [key,b] of buckets)if(now-b.at>60000)buckets.delete(key);
  const b=buckets.get(member);
  const credit=b?Math.min(32,b.credit+Math.max(0,now-b.at)*.008):32;
  if(credit<n)fail('rate_limited');
  buckets.set(member,{at:now,credit:credit-n});
}
export function editIsland(db,local,active,teacher,edits,now,fail){
  if(!['3A','6B','P'].includes(active.group_id))fail('forbidden');
  if(!Array.isArray(edits)||!edits.length||edits.length>16)fail('invalid_request');
  const keys=new Set();
  for(const e of edits){
    if(!Array.isArray(e)||e.length!==3||!e.every(Number.isSafeInteger))fail('invalid_request');
    const [cell,kind,base]=e;
    if(!buildable(cell)||keys.has(cell)||kind<0||kind>MAX_KIND||base<0)fail('invalid_request');
    keys.add(cell);
  }
  const member=active.member_hash;
  budget(local,member,edits.length,now,fail);
  const result=db.transaction(()=>{
    let rev=latest(db);
    const start=rev,receipts=[];
    const read=db.prepare('SELECT cell,kind,owner,rev FROM sala_isla WHERE cell=?');
    const save=db.prepare(`INSERT INTO sala_isla(cell,kind,owner,rev) VALUES(?,?,?,?)
      ON CONFLICT(cell) DO UPDATE SET kind=excluded.kind,owner=excluded.owner,rev=excluded.rev`);
    for(const [cell,kind,base] of edits){
      const old=read.bind(cell).first()||{cell,kind:0,owner:null,rev:0};
      // Recibo 0 = aplicado o repetido, 1 = conflicto, 2 = obra de un compañero.
      if(old.kind&&old.owner!==member&&!(teacher&&kind===0)){
        receipts.push([...packed(old,member),2]);
      }else if(old.kind===kind){
        receipts.push([...packed(old,member),0]);
      }else if(old.rev>base||base>start){
        receipts.push([...packed(old,member),1]);
      }else{
        save.bind(cell,kind,kind?member:null,++rev).run();
        receipts.push([cell,kind,kind?1:0,rev,0]);
      }
    }
    return {rev,receipts};
  });
  local.islandRev=result.rev;
  return result;
}
