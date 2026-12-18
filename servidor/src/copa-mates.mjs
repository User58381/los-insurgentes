// Solo se usan cantidades enteras. En una suma decimal la unidad es un
// centésimo hasta después de generar y comparar todos los distractores.
export const TEACHING=Object.freeze({
  '3A':{range:99,carry:true,subtract:true,product:true,divide:false,decimal:false},
  '6B':{range:999,carry:true,subtract:true,product:true,divide:true,decimal:true}
});
export function teaching(group,patch={}){
  const base=TEACHING[group]||TEACHING['3A'],out={...base};
  const allowed=group==='6B'?[99,199,499,999]:[20,50,99];
  if(allowed.includes(patch?.range))out.range=patch.range;
  for(const k of ['carry','subtract','product','divide','decimal']){
    if(base[k]&&typeof patch?.[k]==='boolean')out[k]=patch[k];
  }
  return out;
}
export function hash(...values){
  let h=0x811c9dc5;
  for(const n of values){
    h=Math.imul(h^(n|0),16777619);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
  }
  return (h^(h>>>16))>>>0;
}
export function random(seed){
  let n=seed>>>0;
  return (lo,hi)=>{
    n=(n+0x6d2b79f5)>>>0;
    let k=Math.imul(n^(n>>>15),n|1);
    k^=k+Math.imul(k^(k>>>7),k|61);
    return lo+Math.floor((((k^(k>>>14))>>>0)/4294967296)*(hi-lo+1));
  };
}
function shuffle(items,r){
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){const j=r(0,i);[a[j],a[i]]=[a[i],a[j]];}
  return a;
}
function print(n,unit){
  if(unit===1||n%unit===0)return String(n/unit);
  return Math.floor(n/unit)+'.'+String(n%100).padStart(2,'0').replace(/0$/,'');
}
function choices(answer,unit,count,r,top){
  const d=unit===1?[1,-1,10,-10,2,-2,5,-5]:[25,-25,100,-100,10,-10];
  const pool=shuffle(d.filter(n=>n+answer>=0&&n+answer<=top*unit),r);
  const nums=[answer];
  // No basta ver dónde está la opción más grande, o el último dígito.
  if(answer>10*unit&&r(1,4)===1)nums.push(answer-10*unit);
  for(const n of pool)if(nums.length<count&&!nums.includes(answer+n))nums.push(answer+n);
  return shuffle(nums,r);
}
function noCarry(target,r){
  let a=0;
  for(let place=1;place<=target;place*=10){
    a+=r(0,Math.floor(target/place)%10)*place;
  }
  if(a>0&&a<target)return a;
  for(let i=1;i<target;i*=10)if(Math.floor(target/i)%10)return i;
  return 0;
}
function summands(target,r,carry){
  if(carry===false)return noCarry(target,r);
  const min=target>=30?10:2,cap=Math.max(min,target-min);
  let a=r(min,cap);
  if(carry===true)for(let i=0;i<16&&a%10<=target%10;i++)a=r(min,cap);
  return a;
}
const easyTables=[2,3,4,5,10];
function exercise(group,index,mixed,r,plan,common,repeat){
  const junior=group==='3A',bound=plan.range,first=junior&&index===0;
  let goal=common??(junior?r(first||bound===20?6:22,first?20:bound):r(Math.min(56,bound-10),index<1?Math.min(199,bound):bound));
  if(common==null&&(!plan.carry||junior&&index===1)&&[10,20,100].includes(goal))goal--;
  const types=['sum'];
  if(!junior&&plan.carry)types.push('missing');
  if(mixed&&!first){
    if(plan.subtract&&goal<bound-2)types.push('minus');
    if(plan.product&&(common==null||easyTables.some(n=>goal%n===0&&goal/n<=12)))types.push('times');
    if(plan.divide)types.push('divide');
    if(plan.decimal&&plan.carry)types.push('decimal');
  }
  let kind=types.includes(repeat)?repeat:types[r(0,types.length-1)];
  let a,b,value=goal,unit=1,op='+';
  if(kind==='minus'){
    b=r(2,Math.min(bound-goal,junior?32:135));a=goal+b;op='−';
  }else if(kind==='times'){
    const can=easyTables.filter(n=>goal%n===0&&goal/n<=12);
    if(common==null){
      b=junior?easyTables[r(0,4)]:r(3,12);a=r(2,Math.min(junior?10:15,Math.floor(bound/b)));
    }else{b=can[r(0,can.length-1)];a=goal/b;}
    value=a*b;op='×';
  }else if(kind==='divide'){
    if(common==null)goal=r(4,Math.min(85,Math.floor(bound/2)));
    b=r(2,Math.min(10,Math.floor(999/goal)));a=b*goal;value=goal;op='÷';
  }else if(kind==='decimal'){
    unit=100;
    value=goal*unit-(common==null?r(1,3)*25:0);
    a=r(2,goal-2)*100+[25,50,75][r(0,2)];b=value-a;
  }else if(kind==='missing'){
    a=r(5,Math.min(75,Math.max(6,Math.floor(goal/2))));b=goal;
    if(common==null&&a+b>bound)b=bound-a;
    value=b;
  }else{
    a=summands(goal,r,plan.carry?(junior&&index===1?false:index>1?true:undefined):false);
    b=goal-a;
  }
  const left=print(a,unit),right=print(b,unit),target=print(value,unit);
  const text=kind==='missing'?left+' + ? = '+print(a+b,unit):left+' '+op+' '+right;
  const solution=kind==='missing'?left+' + '+right+' = '+print(a+b,unit):text+' = '+target;
  let hint='';
  if(kind==='sum'&&a%10+b%10>=10){
    const cut=10-a%10;
    hint=left+' + '+cut+' + '+(b-cut);
  }else if(kind==='sum'&&b>=11&&b%10)hint=left+' + '+(b-b%10)+' + '+b%10;
  if(kind==='divide')hint=target+' × '+right+' = '+left;
  if(kind==='missing')hint=print(a+b,unit)+' − '+left;
  return {kind,text,solution,hint,value,unit,a,b};
}
export function floorBoard(seed,index,plans=TEACHING){
  const r=random(hash(seed,index,417)),limit=Math.min(index?99:20,plans['3A'].range,plans['6B'].range);
  let value=r(limit<=20?6:22,limit);
  if(value===10)value=9;
  const opts=choices(value,1,4,r,limit);
  // En cada cuadrante de 2 × 2 hay una copia de cada respuesta. El orden
  // cambia con la semilla. La posición máxima a pie es la diagonal de 1.5 celdas.
  const cells=[];
  for(let k=0;k<4;k++){
    const subset=shuffle(opts,r);
    for(let j=0;j<4;j++)cells[(k>>1)*8+(k%2)*2+(j>>1)*4+j%2]=subset[j];
  }
  return {cells,value};
}
export function question({seed,slot,stage,index,group='3A',mixed=false,plans=TEACHING,board=null,repeat=''}){
  const r=random(hash(seed,slot,stage,index,971));
  const e=exercise(group,index,mixed,r,plans[group],board?.value,repeat);
  const opts=board?board.cells:choices(e.value,e.unit,3,r,plans[group].range);
  return {...e,options:opts.map(n=>print(n,board?1:e.unit)),answer:opts.indexOf(e.value/(board?e.unit:1))};
}
