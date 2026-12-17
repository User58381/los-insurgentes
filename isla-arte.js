// Atlas de 16 px dibujado en la máquina. Cada material tiene tapa, lado y base.
export const tiles=[
 ['Aire','ffffff'],['Pasto','8acb58'],['Tierra','b07550'],['Roca','8995a5'],['Tronco','ad683b'],
 ['Tablón','e6a460'],['Hojas','58b956'],['Ladrillo','d66146'],['Arena','f5cd85'],['Cal','fff1ca'],
 ['Teja azul','129eac'],['Pizarra','38496a'],['Farol','ffc344'],['Teja roja','d34435'],['Rojo','e63248'],
 ['Mandarina','ff8a30'],['Oro','f9b823'],['Limón','ffdf47'],['Verde','7ad446'],['Jade','14c5a8'],
 ['Celeste','36acf0'],['Añil','4857c8'],['Violeta','aa65d7'],['Rosa','ff82ae'],['Cacao','67424c'],
 ['Hielo','94e5ff'],['Mármol','e5e6f4'],['Ajedrez','fbebc4'],['Flor de cerezo','ffaabe'],['Ladrillo azul','557bb1'],
 ['Talavera','157fad'],['Cobre','e38150'],['Estrella','403a89'],['Sendero','e8bd7a'],['Agua','27c4cc'],
 ['Pino','237b5a'],['Cedro','308e64'],['Almendro','fd88a0'],['Pétalo','ffb9c7']
];
const cache=new Map();
export function rgb(s){
  if(!cache.has(s)){
    const n=parseInt(s,16);
    cache.set(s,[(n>>16)/255,((n>>8)&255)/255,(n&255)/255]);
  }
  return cache.get(s);
}
export const uv=(kind,face)=>{const t=kind*3+face;return [(t%16*32+8)/512,((t>>4)*32+8)/256];};
export function createAtlas(B){
  const atlas=document.createElement('canvas');atlas.width=512;atlas.height=256;
  const ctx=atlas.getContext('2d');
  for(let m=0;m<tiles.length;m++)for(let f=0;f<3;f++){
    const n=m===1&&f===2?2:m,base=tiles[n][1];
    const [u,v]=uv(m,f);
    ctx.save();ctx.translate(u*512,v*256);
    ctx.beginPath();ctx.rect(0,0,16,16);ctx.clip();
    function rect(x,y,w,h,c=base,d=1){
      ctx.fillStyle='rgb('+rgb(c).map(t=>Math.round(t*d*255)).join(',')+')';
      ctx.fillRect(x,y,w,h);
    }
    let seed=B.hash(n,f,59);
    const r=i=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed>>>12)%i;};
    function spots(k,w=2,h=2,lo=80,range=40,c=base){
      for(let j=0;j<k;j++)rect(r(16),r(16),1+r(w),1+r(h),c,(lo+r(range))/100);
    }
    function rim(d=.83,b=1.12){
      rect(0,0,16,1,base,b);rect(0,1,1,15,base,b);
      rect(0,15,16,1,base,d);rect(15,0,1,16,base,d);
    }
    rect(0,0,16,16);
    if(n===1&&f===1){
      rect(0,0,16,16,'ac7350');spots(60,3,2,75,52,'ab734e');
      for(let x=0;x<16;x+=2){
        const y=r(3)+3;rect(x,y,2,1,'80553a');rect(x,0,2,y,base,.79+r(15)/100);
      }
      rect(0,0,16,2,base);rect(4,2,2,1,base,1.14);
    }else if(n===1||n===2||n===8||n===33){
      spots(n===1?36:58,n===8?2:3,2,n===2?79:89,n===2?43:23);
      if(n===33){rect(3,7,3,2,'fadaa1');rect(10,2,2,1,'c29463');rect(13,11,3,2,'d3a063');}
      if(n===1){rect(2,12,1,2,base,1.17);rect(3,11,1,2,base,1.17);}
    }else if(n===4){
      if(f===1){
        for(let j=0;j<8;j++){
          rect(j*2,-2,2,20,base,.75+r(41)/100);rect(j*2,r(14),1,r(9)+2,base,.63);
        }
      }else{
        for(let j=1;j<8;j++)rect(j,j,16-j*2,16-j*2,'efb978',j%2?1:.86);
        rect(0,0,1,3,'865637');rect(11,15,3,1,'865637');
      }
    }else if([3,5,7,29].includes(n)){
      const plank=n===5;
      rect(0,0,16,16,plank?'925437':n===3?'617180':n===7?'f8bf98':'b3c4d0');
      for(let j=0;j<4;j++)for(let x=j%2?-4:0;x<16;x+=plank?16:8){
        const v=1-r(18)/100;
        rect(x,j*4,plank?16:7,3,base,v);
        rect(x,j*4,plank?11:6,1,base,v+.14);
        rect(x+r(4),j*4+2,2,1,base,v-.08);
        if(plank)rect(x+1,4*j+1,1,1,base,.66);
      }
    }else if([6,28,35,36,37,38].includes(n)){
      spots(72,4,3,71,48);
      for(let j=0;j<19;j++){
        const x=r(16),y=r(16);
        rect(x,y,2,1,base,1.16);rect(x+1,y-1,1,1,base,1.12);
        if([28,37,38].includes(n)&&j%5===0)rect(x+1,y-1,2,2,'ffedce');
      }
    }else if(n===10||n===13){
      for(let y=0;y<16;y+=4)for(let x=0;x<16;x+=4){
        rect(x,y,1,4,base,.68);rect(x+1,y,1,4,base,1.18);rect(x,y+3,4,1,base,.68);
      }
    }else if(n===12){
      rect(0,0,16,16,'713d34');rect(2,2,12,12,'ff9f22');rect(3,3,10,10,'ffe761');
      rect(5,5,6,6,'fffac1');rect(7,2,2,12,'ffd940');rect(2,7,12,2,'ffd940');
      for(const x of [1,13])for(const y of [1,13])rect(x,y,2,2,'f8b444');
    }else if(n===16||n===31){
      rim(.7,1.25);rect(2,2,12,12,base,.88);rect(3,3,10,10);
      rect(3,3,9,2,base,1.26);rect(3,5,2,3,base,1.12);rect(11,10,2,3,base,.87);
    }else if(n===25||n===26){
      rim();for(let i=0;i<13;i++){
        rect(1+i,10-i,2,2,base,1.26);rect(3+i,16-i,1,1,base,1.19);rect(4+i,16-i,1,2,base,.93);
      }
      rim();
    }else if(n===27){
      rect(0,0,8,8,'303954');rect(8,8,8,8,'303954');
    }else if(n===30||n===32){
      rim();
      const motif=n===32?['......11......','......11......','.....1111.....','.....1111.....','11111111111111','.111111111111.','..1111111111..','...11111111...','...11111111...','...11111111...','..1111..1111..','..111....111..','..1........1..']:
        ['11....11....11','111..1111..111','.11..1..1..11.','...11.11.11...','...1.1111.1...','.11.11..11.11.','11.11.11.11.11','11.11.11.11.11','.11.11..11.11.','...1.1111.1...','...11.11.11...','.11..1..1..11.','111..1111..111','11....11....11'];
      motif.forEach((row,y)=>[...row].forEach((b,x)=>{if(b==='1')rect(x+1,y+1,1,1,n===32?y>8?'ffa124':'ffdf4a':'fff4d3');}));
      if(n===30)rect(6,6,4,4,'f7ba3a');
    }else if(n===34){
      spots(38,6,1,91,19);rect(1,5,5,1,'79e4e9');rect(5,4,3,1,'b5f6ed');rect(10,11,4,1,'57dae0');
    }else if(n){
      spots(36,2,2,96,9);rim(.89,1.09);
    }
    ctx.restore();
    // Prolonga los bordes hasta llenar cada mosaico de 32×32. Así no aparecen
    // líneas oscuras en el pasto lejano al reducir los niveles de la textura.
    ctx.imageSmoothingEnabled=false;
    const x=u*512,y=v*256;
    ctx.drawImage(atlas,x,y,1,16,x-8,y,8,16);ctx.drawImage(atlas,x+15,y,1,16,x+16,y,8,16);
    ctx.drawImage(atlas,x-8,y,32,1,x-8,y-8,32,8);ctx.drawImage(atlas,x-8,y+15,32,1,x-8,y+16,32,8);
  }
  return atlas;
}
// La mochila y el mundo usan las mismas tres caras de cada cubo.
export function icon(atlas,kind,canvas=document.createElement('canvas')){
  canvas.width=canvas.height=72;const c=canvas.getContext('2d');
  c.imageSmoothingEnabled=false;
  function face(f,a,b,d,e,x,y,shade){
    c.setTransform(a,b,d,e,x,y);
    const [u,v]=uv(kind,f);c.drawImage(atlas,u*512,v*256,16,16,0,0,16,16);
    if(shade){c.fillStyle='rgba(22,18,45,'+shade+')';c.fillRect(0,0,16,16);}
  }
  face(1,2,1,0,2,4,19,.09);face(1,2,-1,0,2,36,35,.28);face(0,2,1,-2,1,36,3,0);
  return canvas;
}

// Miniatura pixelada propia del selector de juegos. Axonometría en píxeles enteros.
export function cover(canvas){
  const c=canvas.getContext('2d'),r=(x,y,w,h,k)=>{c.fillStyle='#'+k;c.fillRect(x,y,w,h);};
  c.imageSmoothingEnabled=false;
  for(let j=0;j<17;j++){
    c.fillStyle='hsl('+(202-j)+',88%,'+(57+j*1.86)+'%)';c.fillRect(0,j*8,256,8);
  }
  r(198,14,27,27,'f9f3c9');r(200,16,23,23,'ffdc67');
  for(const [x,y] of [[-7,22],[153,44],[48,13],[210,59],[10,75],[69,37]]){
    r(x,y,53,7,'b5e4fa');r(x+14,y-9,25,9,'fffbea');r(x+2,y-3,50,6,'fffbea');
  }
  r(0,94,256,38,'2fb4ce');
  for(let i=0;i<64;i++)r((i*73)%255,96+(i*31)%36,4+((i*5)%18),2,i%3?'57dbe2':'b0fff0');
  const colors=[
    ['90db4f','568a46','79ad39'],['ae7051','76403b','965542'],['905333','522f30','633d2e'],
    ['ffb7cb','cf5181','f7839e'],['fffad5','b38765','e7c194'],['ff7152','952e3d','d64c3b'],
    ['55d1c2','125f80','238ba3'],['ffda4d','d87531','f7ab35'],['a19573','68595b','91796b']
  ];
  const cubes=new Map();
  function put(x,z,y,k){cubes.set([x,z,y].join(','),[x,z,y,k]);}
  for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++){
    const d=x*x+z*z;if(d>39)continue;
    for(let y=-1-Math.floor((39-d)/17);y<0;y++)put(x,z,y,y===-1?1:8);
    put(x,z,0,z===2||x===1&&z<2?4:0);
  }
  for(const [x,z] of [[-4,0],[4,1],[-2,4]]){
    const s=z===4?2:4;
    for(let i=1;i<=s;i++)put(x,z,i,2);
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      put(x+u,z+v,s+1,z===4?6:3);if(!u||!v)put(x+u,z+v,s+2,z===4?6:3);
    }
    put(x,z,s+3,z===4?6:3);
  }
  for(let x=-1;x<=2;x++)for(let z=-4;z<=-1;z++){
    for(let y=1;y<=4;y++)if(x!==0||y>2||z!==-1)put(x,z,y,y===1?8:4);
    if(x===1&&z===-1)put(x,z,3,6);
  }
  for(let y=0;y<3;y++)for(let x=-2+y;x<4-y;x++)for(let z=-5+y;z<=0-y;z++)put(x,z,5+y,y===2?6:5);
  for(let y=8;y<11;y++)put(1,-2,y,7);
  put(2,-2,10,5);put(3,-2,10,5);
  for(const [x,z,y,k] of [...cubes.values()].sort((a,b)=>a[2]-b[2]||a[0]+a[1]-b[0]-b[1])){
    const [top,left,right]=colors[k],a=126+9*(x-z),b=77+4*(x+z)-7*y;
    for(let j=0;j<9;j++){
      const v=Math.floor(j/2);
      r(a-j-1,b+4-v,1,8,left);r(a+j,b+4-v,1,8,right);r(a-j-1,b-4+v,2,8-v*2,top);r(a+j,b-4+v,1,8-v*2,top);
    }
  }
  for(const [x,y] of [[33,52],[184,18],[210,85],[72,32],[232,43]]){
    r(x-1,y-5,2,12,'fffde3');r(x-5,y,10,2,'fffde3');r(x-2,y-1,4,4,'fffde3');
  }
}
