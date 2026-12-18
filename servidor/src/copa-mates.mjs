// Solo se usan cantidades enteras. En una suma decimal la unidad es un
// centésimo hasta después de generar y comparar todos los distractores.
export const TEACHING=Object.freeze({
  '3A':{range:20,carry:true,subtract:true,product:true,divide:false,decimal:false},
  '6B':{range:99,carry:true,subtract:true,product:true,divide:true,decimal:true}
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
// Las partidas normales usan cálculo mental breve. El maestro puede
// ampliar el rango en mixto sin endurecer la carrera de todos los días.
export const basicLimit=(group,plan)=>Math.min(plan.range,group==='6B'?99:20);
function simple(group,index,r,plan,common,repeat){
  const third=group==='3A',limit=basicLimit(group,plan);
  const shared=common!=null,first=index===0;
  const same=shared&&!third&&common<=20;
  let minus=plan.subtract&&(!first||same)&&(
    first||index===1||repeat==='minus'||repeat!=='sum'&&index%2===1);
  const high=third?(first?10:limit):(first?50:limit);
  let goal=common??r(third?first?4:6:18,high-(minus?2:0));
  if(goal>=limit)minus=false;
  if(!plan.carry&&!shared&&!minus&&goal===10)goal=9;
  // Un sumando o sustraendo pequeño. En sexto también se usan decenas
  // y pares de dos cifras que se resuelven sin encadenar llevadas.
  function eligible(subtract){
    const top=Math.min(subtract?limit-goal:goal-1,third?10:30);
    const possible=[];
    for(let b=1;b<=top;b++){
      const a=subtract?goal+b:goal-b;
      const change=subtract?a%10<b%10:a%10+b%10>=10;
      if(change&&(!plan.carry||b>=10))continue;
      if(third){
        if(b===10&&plan.carry)continue;
        if(first&&a>9)continue;
      }else{
        if(a<5&&goal>8)continue;
        if(b>=10&&b%10!==0&&(index<2||b>24))continue;
        if(same&&subtract&&b<10)continue;
      }
      possible.push(b);
    }
    return possible;
  }
  let list=eligible(minus);
  if(!list.length&&minus){minus=false;list=eligible(false);}
  const b=list.length?list[r(0,list.length-1)]:1;
  const a=minus?goal+b:goal-b;
  return {kind:minus?'minus':'sum',a,b,value:goal,unit:1,op:minus?'−':'+'};
}
function challenge(group,index,r,plan,common,repeat){
  const junior=group==='3A',bound=plan.range,first=junior&&index===0;
  let goal=common??(junior?r(first||bound===20?6:22,first?20:bound):r(Math.min(56,bound-10),index<1?Math.min(199,bound):bound));
  if(common==null&&(!plan.carry||junior&&index===1)&&[10,20,100].includes(goal))goal--;
  const types=['sum'];
  if(!junior&&plan.carry&&(common==null||goal+6<=bound))types.push('missing');
  if(!first){
    if(plan.subtract&&goal<bound-2)types.push('minus');
    if(plan.product&&(common==null||easyTables.some(n=>goal%n===0&&goal/n<=12)))types.push('times');
    if(plan.divide&&(common==null||goal*2<=bound))types.push('divide');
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
    b=r(2,Math.min(10,Math.floor(bound/goal)));a=b*goal;value=goal;op='÷';
  }else if(kind==='decimal'){
    unit=100;
    value=goal*unit-(common==null?r(1,3)*25:0);
    a=r(2,goal-2)*100+[25,50,75][r(0,2)];b=value-a;
  }else if(kind==='missing'){
    a=r(5,Math.min(75,common==null?75:bound-goal,Math.max(6,Math.floor(goal/2))));b=goal;
    if(common==null&&a+b>bound)b=bound-a;
    value=b;
  }else{
    a=summands(goal,r,plan.carry?(junior&&index===1?false:index>1?true:undefined):false);
    b=goal-a;
  }
  return {kind,a,b,value,unit,op};
}
function exercise(group,index,mixed,r,plan,common,repeat){
  const {kind,a,b,value,unit,op}=(mixed?challenge:simple)(group,index,r,plan,common,repeat);
  const left=print(a,unit),right=print(b,unit),target=print(value,unit);
  const text=kind==='missing'?left+' + ? = '+print(a+b,unit):left+' '+op+' '+right;
  const solution=kind==='missing'?left+' + '+right+' = '+print(a+b,unit):text+' = '+target;
  let hint='';
  if(kind==='sum'&&a%10+b%10>=10){
    const cut=10-a%10;
    if(b>cut)hint=left+' + '+cut+' + '+(b-cut);
    else hint='Completa una decena';
  }else if(kind==='sum'&&b>=11&&b%10)hint=left+' + '+(b-b%10)+' + '+b%10;
  if(kind==='minus'&&a%10&&a%10<b&&b<10)hint=left+' − '+a%10+' − '+(b-a%10);
  else if(kind==='minus'&&b>=11&&b%10)hint=left+' − '+(b-b%10)+' − '+b%10;
  if(kind==='divide')hint=target+' × '+right+' = '+left;
  if(kind==='missing')hint=print(a+b,unit)+' − '+left;
  return {kind,text,solution,hint,value,unit,a,b};
}
export function floorBoard(seed,index,plans=TEACHING,group='3A',mixed=false){
  const r=random(hash(seed,index,417)),third=group==='3A',plan=plans[group];
  const bound=mixed?Math.min(plan.range,99):basicLimit(group,plan);
  const limit=Math.min(index?bound:third?10:50,bound);
  let value=r(third?6:18,limit-(index&&plan.subtract?2:0));
  if(value===10&&(!plan.carry||!plans['6B'].carry||mixed&&index===1))value=9;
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
// Cada paso tiene un carril seguro común y números propios por corredor.
// Así, a quien pasa al lado tampoco se le ve abrir una puerta incorrecta.
// El orden no depende del nivel ni de quién llegó primero.
export function raceLane(seed,index){
  let prev=-1,last=-1;
  for(let i=0;i<=index;i++){
    const r=random(hash(seed,i,679));
    const pick=prev===last&&last>=0?(last+r(1,2))%3:r(0,2);
    prev=last;last=pick;
  }
  return last;
}
export function question({seed,slot,stage,index,group='3A',mixed=false,plans=TEACHING,board=null,repeat=''}){
  const r=random(hash(seed,slot,stage,index,971));
  const e=exercise(group,index,mixed,r,plans[group],board?.value,repeat);
  const top=mixed?plans[group].range:basicLimit(group,plans[group]);
  const opts=board?board.cells:choices(e.value,e.unit,3,r,top);
  if(stage===0&&!board){
    const pos=opts.indexOf(e.value),safe=raceLane(seed,index);
    [opts[pos],opts[safe]]=[opts[safe],opts[pos]];
  }
  return {...e,options:opts.map(n=>print(n,board?1:e.unit)),answer:opts.indexOf(e.value/(board?e.unit:1))};
}
