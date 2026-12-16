// Pino de la cancha. Sprites y follaje dibujados sobre una cuadrícula de píxeles enteros.
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ArtePino=api;
})(globalThis,function(){
  'use strict';
  const W=160,H=178;
  const positions=[];
  for(let row=0;row<5;row++)for(let j=0;j<=row;j++)positions.push([80+(j-row/2)*30,40+row*23]);
  positions.push([80,14]);
  const names=['Quitar adorno',
    'Rubí','Dorada','Hielo','Amatista','Esmeralda','Rosa','Perla','Arcoíris',
    'Santa','Nevadito','Reno','Galletita','Pingüino','Bota','Cascabel','Bastón',
    'Minina fresa','Zorrito rayo','Capibara','Ajolote','Aguacatito','Pollito','Dino menta','Abejita',
    'Six Seven · 67','Mario','Platillo volador','Robot','Astronauta','Fantasmita','Control','Básquet',
    'Regalo','Corazón','Balón','Paleta','Dona','Taquito','Campanilla','Osito'];
  const sections=['Esferas','Navidad','Amigos','Juegos','Sorpresas','Estrella','Listón','Luces'];
  const tops=['Estrella de oro','Estrella polar','Estrella rosa','Copo de nieve','Corona','Lucero violeta'];
  const ribbons=['Oro','Rojo cereza','Turquesa','Violeta','Rosa','Blanco nieve'];
  const strings=['Fiesta','Cálidas','Aurora','Caramelo','Neón','Nieve'];
  const gems=[
    ['#9b163e','#e72c4e','#ff6871','#ffba9c'],['#b46015','#ed9720','#ffce36','#ffef91'],
    ['#1548aa','#117ada','#56d8fb','#b1f9ff'],['#531f98','#893ece','#bc7eff','#f5b1ff'],
    ['#07655e','#0abb78','#4fee96','#afffa4'],['#a32178','#f74a9e','#ff8aca','#ffe3e5'],
    ['#6a6994','#aab7de','#e2f3ff','#ffffff'],['#cf364d','#ff9f17','#fede57','#74fde2']
  ];
  const wireColors=[['#ffda55','#ffa226'],['#fa4f69','#ad1938'],['#62f5d6','#1997ac'],
    ['#c092ff','#7844c1'],['#fb90c5','#e34380'],['#f9ffff','#9bc7f1']];
  const bulbs=[
    ['#ff5154','#ffd72d','#65f4ff','#ff7fc7','#87ff8c'],['#fff9c4','#ffac24','#ffe65d'],
    ['#12ffd2','#9bf7ff','#60afff'],['#ff536b','#ffeca8','#ff98a3'],
    ['#9d78ff','#ff69ef','#77e9ff'],['#e6ffff','#a5d2ff','#fffef4']
  ];
  const shade='#12273e',snow='#fffbe8',gold='#ffc137',ruby='#e7374b',plum='#902346',
    rose='#ff8396',ocean='#1884d9',ice='#70e6ff',green='#1cbe82',lime='#87ef86',cocoa='#7e3728',toast='#d8873a',sugar='#ffcd78';
  function surface(w,h=w){const el=document.createElement('canvas');el.width=w;el.height=h;return el;}
  function grid(c){
    function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
    const p=(x,y,color)=>box(x,y,1,1,color);
    function disk(x,y,rx,color,ry=rx){
      for(let j=-ry;j<=ry;j++){
        const d=Math.floor(rx*Math.sqrt(1-(j/(ry+.25))**2)+.23);
        box(x-d,y+j,2*d+1,1,color);
      }
    }
    function line(x,y,u,v,color,r=1){
      const n=Math.max(1,Math.abs(u-x),Math.abs(v-y));
      for(let i=0;i<=n;i++)box(x+(u-x)*i/n,y+(v-y)*i/n,r,r,color);
    }
    function poly(list,color){
      const ys=list.map(a=>a[1]);
      for(let y=Math.min(...ys);y<=Math.max(...ys);y++){
        const cuts=[];
        for(let i=0,j=list.length-1;i<list.length;j=i++){
          const [x0,y0]=list[j],[x1,y1]=list[i];
          if((y0<=y&&y1>y)||(y1<=y&&y0>y))cuts.push(Math.round(x0+(x1-x0)*(y-y0)/(y1-y0)));
        }
        cuts.sort((a,b)=>a-b);
        for(let i=0;i<cuts.length;i+=2)box(cuts[i],y,cuts[i+1]-cuts[i]+1,1,color);
      }
    }
    function shine(x,y,r,color=snow){box(x-r,y,2*r+1,1,color);box(x,y-r,1,2*r+1,color);p(x,y,'#fff');}
    return {box,p,disk,line,poly,shine};
  }
  function edged(source,ink=shade){
    const res=surface(source.width,source.height),c=res.getContext('2d');
    for(const [x,y] of [[0,1],[1,0],[-1,0],[0,-1]])c.drawImage(source,x,y);
    c.globalCompositeOperation='source-in';c.fillStyle=ink;c.fillRect(0,0,res.width,res.height);
    c.globalCompositeOperation='source-over';c.drawImage(source,0,0);return res;
  }
  const cache=new Map();
  function piece(id){
    if(cache.has(id))return cache.get(id);
    const tile=surface(20),c=tile.getContext('2d'),{box:b,p,disk:d,line:l,poly:f,shine}=grid(c);
    const eyes=(x=6,y=9,k=7)=>{
      for(const i of [x,x+k]){b(i,y,2,3,shade);p(i,y,snow);}
      b(x-2,y+3,2,1,rose);b(x+k+2,y+3,2,1,rose);
    };
    const smile=(x=9,y=12)=>{b(x,y+1,2,1,shade);p(x-1,y,shade);p(x+2,y,shade);};
    const scarf=(color=ruby)=>{b(5,14,10,2,color);b(6,14,3,4,color);b(6,16,3,1,snow);b(11,14,1,2,gold);};
    function hat(){
      b(5,5,10,3,ruby);b(7,3,8,3,ruby);b(12,2,4,2,ruby);b(14,3,3,3,ruby);
      b(7,4,3,1,rose);b(4,7,12,2,snow);b(4,8,12,1,'#b8ddef');d(17,6,1,snow);
    }
    function flake(x,y,r,color){
      for(const [a,z] of [[0,1],[1,0],[1,1],[1,-1]]){
        const m=a&&z?r-2:r;
        l(x-m*a,y-m*z,x+m*a,y+m*z,color);
      }
      for(const k of [-1,1]){
        b(x-1,y+k*(r-2),3,1,color);b(x+k*(r-2),y-1,1,3,color);
      }
    }
    if(id>=1&&id<=8){
      const [deep,base,light,high]=gems[id-1];
      b(8,1,4,3,'#bd7318');b(9,1,2,2,'#ffe9a2');b(7,3,6,2,gold);
      d(10,11,7,deep);d(9,10,6,base);d(8,9,5,light);d(7,8,3,high);
      if(id===8){
        const palette=[ruby,'#ff753e',gold,lime,'#21dce9',ocean,'#aa6aea'];
        for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++)if(x*x+y*y<=43)p(x+10,y+11,palette[Math.floor((x+y+20)/3)%7]);
      }
      if(id===2||id===6){b(4,10,13,3,deep);for(let j=4;j<=16;j++)b(j,10+(j%4<2?0:1),1,2,high);}
      if(id===3||id===7)flake(11,11,4,id===7?'#598dd6':snow);
      if(id===4||id===5){d(11,12,2,base);shine(11,11,3,snow);}
      b(6,6,3,2,snow);b(5,8,2,2,snow);p(8,5,snow);b(12,15,2,1,light);
    }else switch(id){
    case 0:
      l(4,4,14,14,ruby,2);l(4,14,14,4,ruby,2);break;
    case 9:
      d(10,11,7,snow);b(4,8,12,5,'#ffbd85');b(5,8,10,1,'#db8355');
      eyes(6,9);b(8,11,4,2,'#ff8469');b(9,14,2,1,cocoa);b(6,16,5,1,'#cfdfed');hat();break;
    case 10:
      d(10,14,6,'#acd9ef',4);d(9,13,5,snow,4);d(10,8,6,'#aad6f5',5);d(9,7,5,snow,5);
      b(5,2,8,3,ocean);b(3,4,13,2,ice);b(11,1,3,2,snow);
      eyes(6,7,6);b(9,9,4,1,'#ed7215');b(9,10,2,1,toast);scarf();p(11,17,shade);break;
    case 11:
      for(const x of [4,14]){b(x,2,2,6,cocoa);b(x-2,4,6,2,toast);b(x-2,3,1,1,toast);b(x+3,3,1,1,toast);d(x,8,3,toast,2);}
      d(10,11,6,cocoa);d(9,10,6,'#da8947');d(10,14,4,sugar,3);eyes(6,9);b(8,12,4,3,ruby);b(9,12,2,1,snow);break;
    case 12:
      d(10,6,5,toast);d(9,6,4,sugar);b(6,9,8,5,toast);
      l(3,9,5,12,toast,3);l(14,11,16,8,toast,3);b(5,13,4,5,toast);b(11,13,4,5,toast);
      b(5,16,4,1,snow);b(11,16,4,1,snow);p(7,5,shade);p(12,5,shade);smile(9,7);
      b(7,10,6,1,snow);p(10,12,ruby);p(10,14,green);b(3,9,1,3,snow);b(17,9,1,3,snow);break;
    case 13:
      d(10,10,7,shade,8);d(10,13,5,snow);d(7,9,3,snow);d(12,9,3,snow);eyes(6,7,6);
      b(8,10,4,2,gold);b(5,16,4,2,gold);b(11,16,4,2,gold);b(5,2,9,3,ruby);b(4,4,12,2,'#ff707f');b(11,1,3,2,snow);break;
    case 14:
      b(4,4,9,11,plum);b(4,6,7,9,ruby);b(5,12,12,5,plum);b(6,11,10,5,ruby);
      b(14,11,3,5,snow);b(4,13,3,3,snow);b(3,3,11,4,snow);b(3,6,11,1,'#aacbdd');shine(8,9,2,gold);break;
    case 15:
      d(10,10,7,'#b66722');d(9,9,6,gold);d(7,7,3,'#ffec7e');b(7,2,6,2,'#ca6629');b(9,2,2,1,snow);
      b(3,10,14,1,shade);b(9,11,2,6,shade);d(6,12,1,shade);d(14,12,1,shade);b(5,6,3,2,snow);break;
    case 16:
      l(6,15,11,4,snow,3);b(11,2,5,3,snow);b(15,3,3,5,snow);b(13,6,3,2,snow);
      for(const [x,y] of [[6,15],[8,11],[10,7],[12,3],[15,4]])b(x,y,3,2,ruby);
      b(5,10,4,3,green);b(11,10,4,3,green);b(9,11,2,2,ruby);break;
    case 17: // Minina naranja con capucha de fresa.
      f([[3,8],[3,3],[8,6],[12,6],[16,3],[16,10]],'#eb7434');
      d(10,10,7,plum);d(9,9,7,ruby);d(10,11,5,'#ffb964',4);b(6,10,3,1,toast);
      eyes(6,9,6);smile(9,12);b(9,11,2,1,plum);b(8,3,4,2,lime);
      l(5,2,8,4,green,2);l(10,4,13,2,green,2);b(9,1,2,3,green);
      for(const [x,y] of [[4,7],[7,5],[12,6],[15,8],[3,10],[13,15],[7,15]])p(x,y,'#fff593');
      break;
    case 18: // Zorro azul de orejas enormes, bufanda y rayo.
      f([[2,2],[9,6],[11,6],[17,2],[16,13],[10,17],[3,13]],'#19498b');
      f([[3,3],[8,7],[11,7],[16,3],[15,14],[10,16],[4,13]],ocean);
      b(4,5,2,3,ice);b(14,5,2,3,ice);d(10,10,6,ocean,5);
      f([[2,10],[7,11],[10,13],[13,10],[18,10],[15,14],[10,16],[5,14]],snow);
      eyes(6,9,6);b(9,12,2,2,shade);scarf('#ef7d24');
      l(11,4,8,7,gold);b(8,7,4,1,gold);l(11,7,9,9,gold);break;
    case 19:
      d(8,12,6,'#9a4d29',5);b(4,7,10,10,'#c58348');b(5,7,8,8,'#d89b59');
      d(5,7,2,cocoa);d(12,7,2,cocoa);d(13,12,4,'#8f5037',3);
      b(14,10,3,2,shade);b(7,10,3,1,shade);b(6,12,2,1,rose);p(14,13,shade);
      d(8,4,2,'#ff9323');b(9,1,3,2,green);b(4,16,3,2,cocoa);b(11,16,3,2,cocoa);break;
    case 20:
      for(const y of [5,9,13]){
        l(2,y,5,10+(y-9)*.6,'#dc3377',2);l(16,y,13,10+(y-9)*.6,'#dc3377',2);
        b(1,y,2,2,rose);b(17,y,2,2,rose);
      }
      d(10,10,6,'#e75d91',5);d(9,9,6,'#ffbad5',5);b(5,8,9,5,'#ffcee0');
      b(6,5,3,1,snow);eyes(6,8,6);smile();b(7,15,2,2,rose);b(11,15,2,2,rose);break;
    case 21:
      d(10,6,4,'#187d48');d(10,11,6,'#116b49',7);d(9,6,3,lime);
      d(9,11,5,'#bbef6e',6);d(10,13,3,'#934934');d(9,12,2,'#d98240');p(8,11,sugar);
      eyes(6,6,6);smile(9,8);break;
    case 22:
      d(10,11,7,'#ed951b',6);d(9,10,7,'#ffda35',6);b(9,2,2,4,gold);b(11,3,2,2,gold);
      d(10,13,4,'#fff099',3);eyes(6,8,6);b(8,11,4,2,'#f46a23');b(6,16,2,2,toast);b(12,16,2,2,toast);break;
    case 23:
      for(let a=0;a<3;a++)b(3+a*2,10-a*3,3,3,'#ee7529');
      l(2,12,8,15,green,2);d(10,12,4,'#149984',5);b(7,4,9,8,green);b(9,3,6,2,lime);
      d(14,8,3,lime,2);b(9,5,2,3,shade);p(9,5,snow);b(11,10,5,1,shade);p(14,7,shade);
      b(6,15,3,3,green);b(11,15,3,3,lime);b(10,12,3,3,snow);break;
    case 24:
      d(7,5,3,ice);d(12,5,3,snow);d(9,11,7,shade,5);b(1,10,2,2,shade);
      for(const x of [5,10])b(x,7,2,9,gold);
      d(14,11,4,gold);b(13,9,2,2,shade);p(13,9,snow);b(15,12,2,1,rose);
      l(12,7,15,4,shade);p(16,4,shade);break;
    case 25:{
      // La pareja de números 6 y 7 hace el gesto de las dos manos.
      const digits=[['011110','111111','110000','110000','111110','111111','110011','110011','111111','011110'],
        ['1111111','1111111','0000011','0000110','0000110','0001100','0001100','0011000','0011000','0011000']];
      for(let k=0;k<2;k++){
        const x0=3+7*k,y0=5-k;
        digits[k].forEach((row,y)=>[...row].forEach((cell,x)=>{
          if(cell==='1')p(x0+x,y0+y,y===0?snow:k?gold:ice);
        }));
        for(const x of [x0+1,x0+4]){b(x,y0-2,2,2,snow);p(x+1,y0-1,shade);}
        b(x0+2,y0+10,1,2,shade);b(x0+2,y0+12,3,1,k?gold:ice);
      }
      b(1,11,1,3,snow);b(16,9,3,2,snow);b(16,8,1,1,snow);break;
    }
    case 26:{
      // Celda 105 del episodio entregado, ya empleada por la maquinita en saltos-escena.js.
      const colors=["#181818","#a50000","#ce0018","#ff2039","#e7615a","#ffaa73","#4259bd","#31388c","#738aef","#fffbff","#ad5100","#e78231","#f7cb31"];
      const rows=["...AAAAAA","..ABBCCDDAA",".ABBCCCCCCCA",".AAAEEAEAAA","AFFAAEAFFFFA","AEEAAFFAEEEA",".AAEEFAAAAA","..AAEEEEEA",".AGGACHGA","AHGIGACHGA","AHHHGACCCA",".AJJJABJDA",".AJJKLLABA","..AKKKLMA","..AAAAAAA"];
      rows.forEach((row,j)=>[...row].forEach((v,i)=>{if(v!=='.')p(i+4,j+3,colors[v.charCodeAt(0)-65]);}));
      break;
    }
    case 27:
      d(10,8,5,'#2774ac');d(9,7,4,'#8ef8ff');d(10,8,3,green);b(8,7,1,2,shade);b(11,7,1,2,shade);
      d(10,11,8,'#7270ac',3);d(10,10,8,'#bccafd',2);b(3,10,14,1,snow);
      for(let j=4;j<17;j+=5)b(j,11,2,2,gold);
      b(6,15,2,2,ice);b(12,15,2,2,ice);p(10,17,ice);break;
    case 28:
      b(9,2,2,4,shade);b(8,1,4,2,ruby);b(2,7,16,6,ocean);b(4,5,12,11,'#5b95be');b(4,4,12,10,'#b1f2fa');
      b(5,6,10,6,shade);b(6,7,2,3,ice);b(12,7,2,3,ice);b(9,10,2,1,snow);
      b(6,14,8,3,ocean);b(7,14,2,2,gold);b(11,14,2,2,rose);break;
    case 29:
      d(9,8,7,'#98bfde');d(9,7,6,snow);d(9,7,5,'#283762',4);d(9,6,4,'#24559b',3);
      l(5,7,8,4,ice);b(8,4,3,1,snow);b(14,7,2,3,ruby);b(4,13,11,3,snow);b(5,16,3,2,'#6c9dd2');b(11,16,3,2,'#6c9dd2');
      b(8,13,4,3,ocean);p(10,14,ruby);l(14,14,17,11,snow,2);break;
    case 30:
      d(10,9,6,'#caabff');b(4,8,13,8,'#dbd1ff');b(4,12,3,6,'#9b85db');b(9,13,3,5,'#dbd1ff');b(14,13,3,4,'#bb9ff7');
      b(5,7,10,7,'#f5f0ff');eyes(6,8,6);smile();b(8,3,5,1,snow);break;
    case 31:
      d(5,11,4,'#46477d',5);d(14,11,4,'#46477d',5);b(3,7,14,6,'#8c9cd4');b(3,5,14,7,'#dedaff');
      b(3,8,5,2,shade);b(5,7,1,5,shade);b(12,9,2,2,ocean);b(15,7,2,2,ruby);b(9,6,2,1,snow);break;
    case 32:
      d(10,10,8,'#cc4926');d(9,9,7,'#ff8627');d(7,7,3,'#ffa03f');
      l(6,3,13,17,cocoa);l(2,12,17,7,cocoa);l(4,5,8,6,cocoa);l(8,6,11,5,cocoa);l(11,5,13,3,cocoa);
      l(7,16,10,13,cocoa);l(10,13,13,12,cocoa);l(13,12,17,13,cocoa);b(5,7,2,1,sugar);break;
    case 33:
      b(4,7,12,10,plum);b(4,9,12,7,ruby);b(6,11,9,1,rose);b(9,7,2,10,gold);b(3,6,14,3,rose);b(8,6,4,3,'#ffed7a');
      for(const x of [5,11]){b(x,2,4,4,gold);b(x+1,3,2,2,cocoa);}b(9,4,2,2,sugar);break;
    case 34:
      f([[2,5],[6,3],[10,6],[13,3],[17,5],[17,10],[10,18],[2,10]],plum);
      d(6,8,4,ruby);d(13,8,4,ruby);f([[4,8],[16,8],[10,16]],ruby);
      b(4,6,3,2,rose);p(5,6,snow);shine(13,10,2,'#ffcedc');break;
    case 35:
      d(10,10,8,'#a5bfd0');d(9,9,7,snow);
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5-.25,x=Math.round(10+7*Math.cos(a)),y=Math.round(10+7*Math.sin(a));l(10,10,x,y,shade);d(x,y,1,shade);}
      d(10,10,2,shade);break;
    case 36:
      b(9,12,2,6,sugar);d(10,7,5,plum);b(5,6,11,8,ruby);b(6,5,8,7,'#ff6995');b(7,4,2,6,'#ffdee9');b(12,6,1,6,ruby);
      b(5,11,11,2,'#ffdc77');break;
    case 37:
      d(10,11,7,'#aa542d');d(10,10,7,'#ffb84a');d(10,9,6,'#ff7eb6');d(10,9,2,cocoa);d(10,10,1,shade);
      for(const [x,y,color] of [[6,6,snow],[11,5,gold],[13,10,ice],[9,13,snow],[5,10,green],[13,7,ruby]])b(x,y,2,1,color);
      break;
    case 38:
      d(10,10,7,toast,5);b(3,8,14,4,green);for(let x=4;x<=16;x+=5)d(x,9,2,ruby);
      d(10,12,8,gold,4);b(2,12,16,4,'#ffca49');b(3,15,14,1,'#e2861a');
      eyes(6,10,6);smile();p(9,8,sugar);break;
    case 39:
      d(10,15,2,gold);b(8,2,4,3,'#ef9733');d(10,9,5,toast);d(9,8,4,gold);
      b(5,8,9,5,'#ffcd34');b(6,7,2,5,'#ffef9f');b(3,12,14,3,toast);b(3,12,14,2,'#ffe85d');
      b(6,4,8,2,green);b(9,3,3,3,ruby);break;
    case 40:
      for(const x of [4,15]){d(x,5,3,cocoa);d(x,5,2,sugar);}
      d(10,10,7,cocoa);d(9,9,6,'#c27c4b');d(10,12,4,sugar,3);
      eyes(6,8,6);b(8,10,4,2,shade);smile(9,12);scarf('#2574cd');break;
    }
    const result=edged(tile,id===26?'#fff1ae':shade);cache.set(id,result);return result;
  }
  function topper(id){
    const key='star'+id;if(cache.has(key))return cache.get(key);
    const tile=surface(26),{box:b,p,line:l,poly:f,disk:d,shine}=grid(tile.getContext('2d'));
    if(id===4){
      for(const [x,y] of [[0,1],[1,0],[1,1],[1,-1]]){
        const n=x&&y?7:10;l(12-n*x,12-n*y,12+n*x,12+n*y,'#66cef5',2);
        l(12-n*x,12-n*y,12+n*x,12+n*y,snow);
      }
      for(const k of [-1,1]){
        b(9,12+7*k,8,2,'#9af4ff');b(12+7*k,9,2,8,'#9af4ff');
      }
      d(12,12,4,ocean);shine(12,12,3,snow);
    }else if(id===5){
      f([[3,6],[9,12],[13,3],[17,12],[23,6],[20,20],[6,20]],'#ef941a');
      f([[3,6],[9,12],[13,3],[17,12],[23,6],[19,16],[6,16]],gold);
      b(6,17,15,2,'#fff27d');for(const [x,y] of [[3,6],[13,3],[22,6]])d(x,y,1,'#fff6a6');
      d(13,13,2,plum);p(13,12,snow);b(7,13,2,2,ocean);b(17,13,2,2,ocean);
    }else{
      const [dark,base,light,high]=gems[[0,1,2,5,0,0,3][id]];
      const nodes=[[13,1],[16,9],[24,10],[18,15],[20,23],[13,19],[6,23],[8,15],[2,10],[10,9]];
      f(nodes,dark);f(nodes.map(([x,y])=>[x,y-(y>11?2:0)]),light);
      for(let k=0;k<10;k+=2)f([[13,13],nodes[k],nodes[k+1]],base);
      f([[13,2],[13,13],[10,9]],high);f([[3,10],[13,13],[9,10]],snow);shine(13,12,3,snow);
    }
    const res=edged(tile,'#58324a');cache.set(key,res);return res;
  }
  let baseTree,sky;
  function pine(){
    if(baseTree)return baseTree;
    const canvas=surface(W,H),g=canvas.getContext('2d'),{box:b,p,disk:d,line:l,poly:f}=grid(g);
    const leaf=['#09293b','#064445','#086457','#14845d','#2caa68','#69cc75','#b8e77e'];
    const bark=['#482940','#703b35','#9c573a','#df8c49','#ffbb6a'];
    const hash=(x,y)=>(Math.imul(x+37,1391)^Math.imul(y+991,37579))>>>0;
    // Tronco tallado, peana, nieve y cajas envueltas.
    b(72,125,17,39,bark[0]);b(74,133,13,31,bark[2]);b(75,145,3,17,bark[3]);
    b(78,149,1,10,bark[4]);b(83,150,2,14,bark[1]);b(70,161,21,4,bark[1]);
    b(66,163,29,6,bark[0]);b(67,162,27,5,bark[2]);b(68,161,24,2,bark[4]);
    const gifts=[[23,165,15,10,0],[35,168,18,15,2],[52,171,16,11,5],[105,168,15,14,3],[119,164,21,11,4],[95,171,13,8,0]];
    for(const [x,y,w,h,id] of gifts){
      const [dark,base,light,high]=gems[id],a=x+Math.floor(w/2)-1;
      b(x-1,y-h,w+2,h+1,shade);b(x,y-h+2,w,h-2,dark);b(x,y-h+2,w-4,h-3,base);
      b(x-1,y-h,w+2,3,light);b(x,y-h,w-1,1,high);b(a,y-h,3,h,gold);b(a,y-h,1,h,'#fffbac');
      l(a,y-h-1,a-3,y-h-4,gold,2);l(a+1,y-h-1,a+5,y-h-4,gold,2);p(a-3,y-h-3,snow);
    }
    // Ramas escalonadas y grupos de agujas talladas en tres tonos por rama.
    for(let row=4;row>=0;row--){
      const cy=40+row*23,r=19+row*14,top=cy-27-row*3,bottom=cy+16;
      const edge=x=>{
        const a=Math.abs(x-80),fold=(a+6*row)%13;
        return bottom-Math.round(7*(a/r)**2)+Math.min(fold,12-fold)-3;
      };
      for(let x=80-r;x<=80+r;x++){
        const u=Math.abs(x-80)/r,jitter=(hash(x>>1,row)%3)-1;
        const high=top+Math.round((bottom-top-9)*Math.pow(u,.83))+jitter,low=edge(x);
        const size=low-high;
        if(size<0)continue;
        b(x,high,1,size+1,leaf[1]);b(x,high,1,Math.round(.9*size),leaf[2]);
        b(x,high,1,Math.round(.73*size),leaf[3]);b(x,high,1,Math.round(.6*size),leaf[4]);
        if(x<80)b(x,high,1,Math.round(.37*size),leaf[5]);
      }
      for(const dir of [-1,1]){
        for(let a=r-5;a>=2;a-=9){
          const x=80+dir*a,y=edge(x)-3,i=hash(a,row);
          const thick=4+i%3;
          f([[x,y-15],[x-dir*8,y-9],[x-dir*4,y-4],[x+dir*thick,y+2],[x+dir*(thick-1),y-1],[x+dir*7,y]],leaf[1]);
          f([[x-dir*5,y-14],[x-dir*7,y-7],[x+dir*6,y],[x+dir*3,y-5],[x+dir*5,y-4]],leaf[2]);
          l(x-dir*6,y-10,x+dir*2,y-4,leaf[3],2);l(x-dir*5,y-10,x,y-8,leaf[4]);
          if(i%3===0)l(x-dir*3,y-6,x+dir*1,y-2,leaf[4]);
        }
        // Reflejos de nieve sobre los hombros del árbol.
        for(let a=r-2;a>r*.36;a-=4){
          const x=80+dir*a,y=top+Math.round((bottom-top-9)*Math.pow(a/r,.83));
          b(x-3,y+1,7,3,'#59b9b0');b(x-3,y-1,7,3,'#c3f5dc');b(x-1,y-2,4,2,snow);
          if(a%3===0)b(x-2,y+1,2,5,'#97e4d2');
        }
      }
      for(let n=0;n<r;n++){
        const x=80-r+(hash(n+2,row+2)%(2*r)),y=cy-13+(hash(row,n)%24);
        if(y<edge(x)-3&&Math.abs(x-80)/r<.55+(y-cy)/48){
          const color=leaf[2+hash(n,3)%4];l(x,y,x+Math.sign(x-80)*2,y+2,color);
        }
      }
    }
    baseTree=edged(canvas,'#08293b');
    return baseTree;
  }
  // Las curvas de listón, los focos y los colgantes comparten los mismos anclajes en la cancha y en el editor.
  function dress(c,pieces){
    const {p,box:b}=grid(c),[golden,shadow]=wireColors[pieces[16]-1],led=[];
    for(let row=0;row<5;row++){
      const r=16+row*14,cy=40+row*23;
      for(let dx=-r;dx<=r;dx++){
        const u=dx/r,x=80+dx,y=cy+9-Math.round((row<2?8:13)*u*u)+Math.round(2*Math.sin(u*6+row));
        b(x,y,1,4,'#063e42');b(x,y,1,3,shadow);b(x,y,1,2,golden);
        if((dx+r)%5===0)p(x,y,snow);
        if((dx+r)%9===2&&Math.abs(dx)<r-1)led.push([x,y+4]);
      }
    }
    return led;
  }
  let ready,bulbPoints,signature='';
  function paint(c,pieces,t=0,reduced=false){
    const sig=pieces.join('.');
    if(!ready||sig!==signature){
      signature=sig;ready=surface(W,H);
      const g=ready.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(pine(),0,0);
      bulbPoints=dress(g,pieces);
    }
    c.save();c.imageSmoothingEnabled=false;c.drawImage(ready,0,0);
    const {box:b,p,shine,disk:d}=grid(c),colors=bulbs[pieces[17]-1];
    const interval=reduced?0:Math.floor(t*2.3);
    bulbPoints.forEach(([x,y],i)=>{
      const color=colors[i%colors.length],lit=(i+interval)%4;
      if(lit===0){c.globalAlpha=.28;d(x,y,4,color);c.globalAlpha=1;}
      b(x-1,y-1,3,4,shade);b(x-1,y,3,2,color);p(x,y-1,color);p(x,y+2,color);p(x,y,lit===2?color:snow);
      if(lit===0)shine(x,y,2,snow);
    });
    positions.forEach(([x,y],i)=>{
      const id=pieces[i];
      if(i===15){
        c.globalAlpha=.19;d(80,14,14,'#fff69b');c.globalAlpha=1;
        c.drawImage(topper(id),x-13,y-13);
        if(!reduced){shine(67,15,interval%3===0?2:1,snow);shine(93,8,interval%3===1?2:1,snow);}
      }else if(id){
        b(x,y-11,1,4,'#ffde76');b(x-1,y-10,3,1,snow);
        c.drawImage(piece(id),x-10,y-10);
      }else{
        d(x,y,6,'#074f46');shine(x,y,3,'#b8edd1');
      }
    });
    c.restore();
  }
  function night(c){
    if(!sky){
      sky=surface(W,H);const g=sky.getContext('2d'),{box:b,disk:d,shine,p,poly:f}=grid(g);
      const grad=g.createLinearGradient(0,0,0,H);
      grad.addColorStop(0,'#15214a');grad.addColorStop(.65,'#206475');grad.addColorStop(1,'#42a18b');
      g.fillStyle=grad;g.fillRect(0,0,W,H);
      for(let i=0;i<86;i++){
        const x=(i*137+13)%160,y=(i*i*7+i*33+19)%137;
        if(!(i%8))shine(x,y,1,'#ffe9a6');else p(x,y,i%3?'#96ccdc':'#dbeafd');
      }
      d(127,26,12,'#334f72');d(127,26,9,'#ffedb5');d(131,22,8,'#223858');shine(114,22,2,'#fff4bf');
      for(let i=0;i<12;i++){
        const x=i*14,y=113+((i*17)%31);
        f([[x-17,153],[x,y-20],[x+16,153]],'#15505a');f([[x-16,155],[x+4,y-11],[x+19,155]],'#114753');
      }
      for(let x=0;x<W;x++){
        const y=Math.round(153+Math.sin(x/23)*3);
        b(x,y,1,H-y,'#85bed0');b(x,y,1,10,'#b1edf0');b(x,y,1,3,'#e4fbf6');
      }
      d(80,165,65,'#508ca8',8);d(80,164,53,'#366f8c',5);
      for(let i=0;i<13;i++)b((i*57)%160,157+(i*49)%20,2+i%3,1,'#d1eff5');
    }
    c.drawImage(sky,0,0);
  }
  function preview(canvas,slot,id){
    const g=canvas.getContext('2d'),{box:b,disk:d,p}=grid(g);g.imageSmoothingEnabled=false;
    g.clearRect(0,0,canvas.width,canvas.height);
    if(slot===15)g.drawImage(topper(id),0,0);
    else if(slot===16){
      const [bright,dark]=wireColors[id-1];
      for(let x=2;x<=23;x++){
        const y=10+Math.round(3*Math.sin(x*.43));b(x,y-1,1,8,shade);b(x,y,1,6,dark);b(x,y,1,4,bright);
        if(x%4===0)p(x,y+1,snow);
      }
    }else if(slot===17){
      const colors=bulbs[id-1];
      for(let x=1;x<25;x++)b(x,6+Math.round(3*Math.sin(x*.15)),1,2,shade);
      for(let i=0;i<3;i++){const x=5+i*8,y=i===1?16:13;b(x-1,y-6,3,5,shade);d(x,y,4,shade);d(x,y,3,colors[i]);p(x-1,y-1,snow);}
    }else g.drawImage(piece(id),3,3);
  }
  return {W,H,positions,names,sections,tops,ribbons,strings,piece,topper,paint,night,preview};
});
