'use strict';
// Store a two-way graph of walkable steps. Never place game objects or change
// collision rules. A path cannot cross a wall between two walkable cell centers.
const fs=require('node:fs'),path=require('node:path'),G=require('../engine'),D=require('../direccion');
const cols=129,rows=131,step=10,matrix={};
for(const scene of ['outside','classroom','classroom6b','juntas','direccion']){
  const valid=(x,y)=>D.has(scene)?D.canStand(scene,x,y,9):G.canStand(scene,x,y,9);
  const edges=new Uint8Array(cols*rows);
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    if(!valid(x*step,y*step))continue;
    const i=y*cols+x;
    for(let d=0;d<2;d++){
      let ok=true;
      for(let t=2;t<=step;t+=2)if(!valid(x*step+(d?0:t),y*step+(d?t:0))){ok=false;break;}
      if(ok){edges[i]|=1<<d;edges[i+(d?cols:1)]|=4<<d;}
    }
  }
  const runs=matrix[scene]=[];
  for(let j=0;j<edges.length;){let end=j+1;while(edges[end]===edges[j])end++;runs.push(end-j,edges[j]);j=end;}
}
const file=path.join(__dirname,'..','navidad-ruta.js'),before=fs.readFileSync(file,'utf8');
const after=before.replace(/  const matrix=.*?;\r?\n/,'  const matrix='+JSON.stringify(matrix)+';\n');
if(process.argv.includes('--check')){
  if(before!==after)throw Error('Vuelve a trazar el mapa después de cambiar las colisiones.');
}else fs.writeFileSync(file,after);
console.log('Caminos de las 12 estrellas ·',Object.keys(matrix).length,'zonas');
