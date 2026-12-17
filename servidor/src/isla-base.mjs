// Isla Insurgente. Esta semilla y las claves de las celdas son parte del guardado.
// Ambos lados comparten el terreno. La base es inmutable y sólo se guardan las obras.
export const N=96,H=36,PLANE=N*N,SPAWN=[48.5,4,57.5],MAX_KIND=32;
export const cell=(x,y,z)=>x+N*z+PLANE*y;
export const xyz=k=>[k%N,Math.floor(k/PLANE),Math.floor(k/N)%N];
export const inside=(x,y,z)=>x>=0&&x<N&&z>=0&&z<N&&y>=0&&y<H;
export function hash(x,z,seed=0){
  let a=Math.imul(x+seed*17,374761393)+Math.imul(z+23,668265263);
  a=Math.imul(a^(a>>>13),1274126177);
  return (a^(a>>>16))>>>0;
}
// Altura de los pies en cada columna. El centro y las terrazas dejan amplias parcelas planas.
export function height(x,z){
  const dx=x-48,dz=z-48;
  const shore=Math.max(Math.abs(dx),Math.abs(dz),Math.floor((Math.abs(dx)+Math.abs(dz))*.62));
  const edge=shore+((hash(x>>2,z>>2)%3)-1);
  const lake=(x-27)**2*2+(z-42)**2;
  if(edge>44||lake<120)return 2;
  if(edge>=42||lake<155)return 3;
  const hill=Math.max(0,108-(x-18)**2-(z-19)**2,168-(x-77)**2-(z-16)**2,152-(x-74)**2-(z-78)**2,106-(x-19)**2-(z-75)**2);
  return 4+Math.floor(hill/28);
}
export function top(x,z){
  const h=height(x,z);
  if(h<=3)return 8;
  if(h>7)return 3;
  // Caminos de grava del muelle, la plaza de la campana y la entrada.
  if((x>=52&&x<=54&&z>=31&&z<=61)||(z>=52&&z<=53&&x>=28&&x<=54)||
     (z>=34&&z<=35&&x>=45&&x<=63)||(x>=48&&x<=76&&z>=60&&z<=61))return 33;
  return 1;
}
export function landing(x,z){return Math.abs(x-48)<=2&&Math.abs(z-57)<=1;}
let fixed;
export function scenery(){
  if(fixed)return fixed;
  const map=new Map();
  const put=(x,y,z,c)=>{if(inside(x,y,z))map.set(cell(x,y,z),c);};
  function box(x1,y1,z1,x2,y2,z2,c){
    for(let y=y1;y<=y2;y++)for(let z=z1;z<=z2;z++)for(let x=x1;x<=x2;x++)put(x,y,z,c);
  }
  function tree(x,z,style){
    const y=height(x,z),pink=style===2,pine=style===1,n=hash(x,z)%2;
    box(x,y,z,x,y+3+n,z,4);
    if(pine){
      for(let j=0;j<6;j++){
        const r=[2,1,2,1,1,0][j];
        for(let i=-r;i<=r;i++)for(let k=-r;k<=r;k++)
          if(Math.abs(i)+Math.abs(k)<=r+1)put(x+i,y+2+n+j,z+k,j%2?35:36);
      }
    }else{
      for(let j=0;j<4;j++)for(let i=-2;i<=2;i++)for(let k=-2;k<=2;k++){
        const d=i*i+k*k+(j===0?3:j===3?4:0),a=hash(x+i,z+k,j);
        if(d<=6+(a%4===0?1:0))put(x+i,y+2+n+j,z+k,pink?(a%4?37:38):(a%4?6:35));
      }
    }
  }
  // Bosquecillos, almendros en flor y lomas. No invaden la zona inicial.
  for(const p of [[42,42,2],[59,44,0],[64,40,1],[40,37,1],[38,33,1],[62,31,2],[46,28,1],
    [40,57,0],[34,62,2],[57,63,2],[65,60,1],[71,58,1],[77,55,2],[75,34,1],[70,29,0],
    [63,20,2],[28,61,1],[21,51,0],[17,46,2],[23,30,1],[30,23,2],[40,21,0],[46,70,0],[36,74,1]])tree(...p);
  for(let x=7;x<90;x+=5)for(let z=7;z<90;z+=5){
    const a=hash(x,z,71);
    if((x<16||x>81||z<16||z>81)&&a%4!==0&&height(x,z)>=4)tree(x,z,a%12===1?2:a%2);
  }
  // El campanario del colegio. Arco transitable, alero de azulejo y bandera.
  for(const x of [50,56])for(const z of [28,31]){
    box(x,4,z,x,8,z,9);put(x,4,z,11);put(x,8,z,5);
  }
  box(50,9,28,56,9,31,5);
  for(const x of [50,51,55,56])box(x,8,28,x,8,31,5);
  box(49,10,27,57,10,32,13);box(50,11,28,56,11,31,13);
  box(52,12,29,54,14,31,9);
  for(const z of [28,32]){put(53,13,z,11);put(53,14,z,16);}
  box(51,15,28,55,15,32,10);box(52,16,29,54,16,31,10);
  box(53,17,30,53,20,30,5);box(54,19,30,56,20,30,14);put(57,19,30,14);
  put(53,8,30,16);put(53,7,30,16);
  // Muelle sobre la laguna y faro de rayas.
  box(26,3,47,29,3,53,5);box(25,3,45,30,3,47,5);
  for(const x of [25,30]){box(x,2,45,x,4,45,4);put(x,5,45,12);}
  for(let y=4;y<=13;y++)box(31,y,33,33,y,35,y%5<2?14:9);
  box(30,14,32,34,14,36,11);box(31,15,33,33,16,35,12);
  box(30,17,32,34,17,36,14);box(31,18,33,33,18,35,14);put(32,19,34,16);
  for(const [x,z] of [[51,49],[55,41],[51,36],[37,51],[66,59],[55,60]]){
    box(x,4,z,x,6,z,4);put(x,7,z,12);put(x,8,z,10);
  }
  fixed=map;
  return fixed;
}
export function buildable(k){
  if(!Number.isSafeInteger(k)||k<PLANE*3||k>=H*PLANE)return false;
  const [x,y,z]=xyz(k);
  return x>=2&&x<N-2&&z>=2&&z<N-2&&!landing(x,z)&&y>=height(x,z)&&!scenery().has(k);
}
