// Paisajes originales de la maquinita. Los planos de cada mundo se pintan
// una vez a la resolución del juego, independientemente del DPR del teléfono.
(function () {
  'use strict';
  const W = 768, H = 270, round = Math.round;
  let g, cache;
  function bake(w,h,draw) {
    const old = g, tile = document.createElement('canvas');
    tile.width=w; tile.height=h;
    g=tile.getContext('2d');
    draw();
    g=old;
    return tile;
  }
  function box(x,y,w,h,color) {
    g.fillStyle=color;
    g.fillRect(round(x),round(y),round(w),round(h));
  }
  function oval(x,y,w,h,color) {
    for(let i=-h;i<=h;i+=2){
      const a=round(w*Math.sqrt(1-(i*i)/((h+1)*(h+1))));
      box(x-a,y+i,2*a,2,color);
    }
  }
  function wedge(x,y,w,h,color) {
    for(let i=0;i<Math.abs(h);i+=2){
      const d=round(w*i/h);
      box(x-Math.abs(d),y+Math.sign(h)*i,2*Math.abs(d)+2,2,color);
    }
  }
  function glow(x,y,r,color) {
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');
    box(x-r,y-r,r*2,r*2,grad);
  }
  // Al repetir una silueta se dibujan también sus dos extremos.
  function wrap(x,r,fn) {
    fn(x);
    if(x<r)fn(x+W);
    if(x>W-r)fn(x-W);
  }
  function sequence(seed) {
    let i=seed;
    return n=>{ i=(Math.imul(i,1664525)+1013904223)>>>0; return Math.floor(n*i/4294967296); };
  }

  const skyColors=[
    null, ['#3696ef','#7be5ff','#fff8cc'],
    ['#120f36','#312e75','#34acc5'],
    ['#15a9c8','#94f2d4','#fffbd0'],
    ['#391e4b','#cb4748','#ffc055'],
  ];
  function sky(level) {
    const colors=skyColors[level], fill=g.createLinearGradient(0,0,0,211);
    fill.addColorStop(0,colors[0]);fill.addColorStop(.58,colors[1]);fill.addColorStop(1,colors[2]);
    box(0,0,W,H,fill);
    if(level===2)return;
    const sunset=level>=4;
    const x=241,y=sunset?96:55,r=sunset?35:20;
    glow(x,y,94,sunset?'#ffdf6aaa':'#fffabbb0');
    oval(x,y,r+3,r+3,'#ffffbc55');oval(x,y,r,r,sunset?'#ffec97':'#fffde4');
    if(sunset)for(let i=0;i<4;i++)box(x-40,y+i*8,80,i+1,'#ff9576a8');
  }

  function clouds(rand) {
    for(let i=0;i<11;i++){
      const y=18+rand(33)+i%4*21,k=i%4?1:2;
      wrap(i*70+rand(20),90,x=>{
        const base='#fffdf4ba';
        box(x-37*k,y,70*k,2*k,base);
        oval(x-13*k,y-4*k,15*k,6*k,base);
        oval(x+10*k,y-6*k,13*k,10*k,base);
        oval(x+7*k,y-8*k,11*k,7*k,'#ffffffb0');
        box(x-29*k,y+k*2,45*k,2*k,'#c8faffb3');
        box(x+36*k,y-2*k,8*k,2,base);
      });
    }
  }
  function mountains() {
    const bases=[109,83,146,114,86,126,104,147];
    bases.forEach((top,i)=>wrap(i*96+32,120,x=>{
      for(let dy=0;dy<140;dy+=2) {
        const span=round(dy*.85)+2, ridge=round(dy*.29+Math.sin(dy*.2)*dy*.05);
        const snow=dy<20+Math.sin(dy*.42)*5;
        box(x-span,top+dy,span*2,2,snow?'#c9f2ff':'#77b5e7');
        box(x-span,top+dy,span+ridge,2,snow?'#fcfcf7':'#91d9ee');
        if(dy>12&&dy<58)box(x-span+4,top+dy,5,2,'#dbf7ff99');
      }
    }));
    for(let i=0;i<12;i++)wrap(64*i,72,x=>oval(x,221,70,55+i%3*11,'#64b6d6'));
    box(0,205,W,65,'#64b6d6');
  }
  function pine(x,y,h,light,dark) {
    const w=round(h*.32);
    box(x-2,y-h,4,h,dark);
    for(let i=0;i<3;i++){
      const top=y-h+round(i*h*.21),b=round(w*(.6+.2*i)),size=round(.46*h);
      wedge(x,top,b,size,dark);
      for(let j=2;j<size-3;j+=2)box(x-j*b/size,top+j,round(j*b/size)+1,2,light);
    }
  }
  function hillside(rand) {
    for(let i=0;i<32;i++){
      const y=184+round(11*Math.sin(i*Math.PI/8));
      wrap(i*24,48,x=>oval(x,y+27,47,38,'#46b3aa'));
      pine(i*24,203,rand(25)+34,'#4abead','#49b5ab');
    }
    for(let i=0;i<16;i++){
      const x=i*48+24,h=rand(55)+17;
      pine(x,218,h,'#249a91','#329d98');
    }
    for(let i=0;i<24;i++){
      const h=rand(22)+28;
      wrap(i*32,43,x=>{
        oval(x,236,40,h,'#21958a');
        oval(x-3,226,35,h-11,'#46bc78');
        oval(x-10,225-h+16,9,3,'#8adb74');
      });
    }
    for(let i=0;i<48;i++){
      const x=i*16+4,y=208+rand(14);
      box(x,y,2,13,'#159164'); box(x-3,y+5,4,2,'#8bcc48');
      if(i%5<2){
        const petal=i%2?'#fffdd1':'#ff9267';
        box(x-2,y,6,2,petal);box(x,y-2,2,6,petal);box(x,y,2,2,'#ffe057');
      }
    }
    box(0,244,W,26,'#248985');
  }
  function leaves(x,y,w,h,base,lit) {
    oval(x,y,w,h,base);
    for(let j=-2;j<=2;j++){
      const a=x+j*w*.36,b=y+Math.abs(j)*h*.22;
      oval(a,b,w*.36,round(.67*h),base);
      oval(a,b-h*.4,w*.32,round(.52*h),lit);
      box(a-4,b-h*.89,6,2,'#fff39042');
    }
  }
  function canopy(rand,near) {
    const width=near?192:96;
    for(let x0=0;x0<W;x0+=width) {
      const h=64+rand(76),w=near?18:10;
      const shade=near?'#237c80':'#65c6b1',bark=near?'#369c8b':'#75d3b0';
      const dark=near?'#17867c':'#4cc5a0',light=near?'#6ac849':'#91dd75';
      wrap(x0+width*.28,94,x=>{
        box(x-w,h,w*2,H-h,shade);box(x-w+2,h,w*.86,H-h,bark);
        for(let j=0;j<38;j+=2){
          box(x+j,h+36-j,12,8,shade);box(x-j-10,h+26-j,12,8,bark);
        }
        leaves(x-38,h-8,31,18,dark,light);leaves(x+38,h+1,40,17,dark,light);
        leaves(x,h-20,40,24,dark,light);
        if(near)for(let side=-1;side<=1;side+=2){
          box(x+side*44,h+10,2,41,shade);
          for(let i=1;i<4;i++)oval(x+side*44+(i%2?3:-3),h+10+i*10,4,2,light);
        }
      });
    }
    for(let j=0;j<16;j++)wrap(j*48,54,x=>leaves(x,224+(j%3)*13,48,39,near?'#126871':'#4bb689',near?'#209578':'#66c991'));
  }
  function gem(x,y,h,w,a,b,c) {
    const tip=round(h*.32);
    box(x-w,y-h+tip,w*2,h-tip,a);
    box(x-w,y-h+tip,w,h-tip,b);
    box(x-w+1,y-h+tip,2,h-tip,c);
    for(let j=0;j<tip;j+=2){
      const d=round((j+1)*w/tip);
      box(x-d,y-h+j,d+1,2,c);box(x,y-h+j,d,2,b);
    }
    box(x-1,y-h,2,2,c);
  }
  function grotto(rand,near) {
    const dark=near?'#17133e':'#292364',light=near?'#312663':'#433d91';
    box(0,0,W,near?8:23,dark);
    for(let i=0;i<W;i+=32) {
      const h=rand(48)+10;
      wrap(i,29,x=>{
        wedge(x,h,25,-h,near?dark:light);
        wedge(x,270-(near?h:h*2),32,h*2,dark);
      });
    }
    for(let j=0;j<6;j++) {
      const x=j*128+(near?32:75),h=rand(59)+42;
      if(!near){
        glow(x,162,98,'#57ffff9c');
        gem(x,212,h+26,19,'#44509b','#427fb2','#4ebac4');
        gem(x-28,212,h,13,'#334392','#4476ae','#63cfdf');
      } else {
        glow(x,194,56,'#aa62ff96');
        gem(x,222,h,14,'#3d2572','#7041a9','#b491f8');
        gem(x+19,222,h*.56,10,'#153772','#1970a1','#36d7f5');
        gem(x-15,222,h*.42,8,'#492484','#9c4fba','#da81f4');
      }
    }
    box(0,218,W,52,dark);
    if(near)for(let i=0;i<32;i++){
      const h=rand(15)+7;
      gem(i*24+11,221,h,round(h/3),'#412874','#573990','#704bb2');
    }
  }
  function fortress(rand) {
    const dark='#542548',light='#7a3050';
    for(let i=0;i<12;i++){
      const x=i*64+6,y=80+rand(69);
      box(x,y,40,194,light);box(x+23,y,17,196,dark);
      for(let j=0;j<4;j++)box(x+j*11,y-7,7,8,dark);
      box(x-2,y+6,44,5,dark);
      if(i%3===0){
        wedge(x+20,y-47,22,47,dark);
        box(x+20,y-55,1,10,dark);box(x+6,y-55,14,5,'#fc975e');
      }
      for(let j=0;j<3;j++)box(x+7+j*10,y+17,3,11,'#ff965b');
      box(x+40,y+61,24,117,dark);
    }
    box(0,191,W,79,'#522143');
    box(0,219,W,51,'#9f3051');
  }
  function cathedral() {
    for(let x=0;x<W;x+=192){
      box(x,0,34,H,'#321f40');box(x+6,0,7,H,'#492347');
      for(let y=14;y<220;y+=47)box(x-1,y,36,6,'#211a35');
      for(let j=0;j<80;j+=2){
        const h=round(95-68*Math.sqrt(1-Math.pow(1-j/80,2)));
        box(x+34+j,0,2,h,'#2b1d3c');box(x+190-j,0,2,h,'#2b1d3c');
      }
      box(x+16,0,2,79,'#1d1b31');box(x+8,79,18,5,'#ce6850');
      box(x+11,84,12,14,'#ff893f');box(x+15,86,4,10,'#ffeb74');box(x+8,98,18,4,'#6e334b');
      glow(x+17,93,41,'#ff7c2688');
    }
  }
  // Paletas y dibujos a media resolución de los GIF de bloques aportados
  // con el episodio de SMBX. El resto completa los elementos del motor nativo.
  const soil=[
    '1100111100111111','1111112211122211','1111112211122211','0221111111122210',
    '0221111111111110','1221100111100111','1111100122100111','1100111122111111',
    '1100111100111111','1111112211122211','1111112211122211','0221111111122210',
    '0221111111111110','1221100111122111','1111100122122111','1100111122111111'
  ];
  const stone=[
    '0111111111111110','1154422222222111','1543333333332211','1533333333333211',
    '1433333333333211','1433333333333211','1233333333333211','1233333333333211',
    '1233333333333211','1233333333333211','1233333333333211','1233333333333211',
    '1223333333333211','1122222222222111','1111111111111111','0111111111111110'
  ];
  const masonry=[
    '0433222204332222','0311111103111111','0211111102111111','0000000000000000',
    '2222043322220433','1111031111110311','1111021111110211','0000000000000000'
  ];
  const wood=[
    '4444444444444444','2222222222222222','1100001111000011','1200002112000021',
    '1200002112000021','1122221111222211','1111111111111111','3333333333333333'
  ];
  const flag=[
    '5400000000000000000000000','5330000000000000000000000','5223300000000000000000000',
    '5222233000000000000000000','5222222330000000000000000','5222222223300000000000000',
    '5222555552233000000000000','5225515154223330000000000','5225115114222223300000000',
    '5225155514222221100000000','5225551554222110000000000','5222255522211000000000000',
    '5222255521100000000000000','5222222110000000000000000','5222211000000000000000000',
    '5221100000000000000000000'
  ];
  function pixels(rows,colors,n=16) {
    return bake(24,n*1.5,()=>{
      for(let i=0;i<n;i++){
        const row=rows[i%rows.length];
        for(let j=0;j<16;j++) {
          const color=colors[row[j]];
          if(color)box(j*1.5,i*1.5,2-j%2,2-i%2,color);
        }
      }
    });
  }
  function stamp(art,x=0,y=0){ g.drawImage(art,x,y); }
  function grass(base,light,edge) {
    box(0,0,24,9,edge);box(0,1,24,6,base);
    for(let x=0;x<24;x+=6){
      const h=7+((x/6+2)%3)*2;
      box(x,4,5,h,edge);box(x+1,3,3,h-2,base);
      box(x,0,4,2,light);box(x+2,2,4,2,light);
    }
  }
  function cube(shade,face,light) {
    box(0,0,24,24,'#2e2234');box(1,1,22,22,shade);
    box(1,1,21,21,light);box(3,3,18,18,face);
    for(let j=0;j<8;j++){
      box(4+j,4+j,15-j*2,1,light);
      box(19-j,4+j,1,16-j*2,shade);
    }
    box(7,7,10,10,shade);box(8,8,8,8,face);
  }
  function mystery(light,face,edge) {
    box(1,0,22,24,'#542012');box(0,1,24,22,'#542012');
    box(1,1,22,22,edge);box(1,1,21,20,light);box(2,3,19,17,face);
    for(const x of [3,19])for(const y of [4,18])box(x,y,2,2,'#a34216');
    for(const d of [2,0]){
      const c=d?'#8c2b0d':'#fffce2';
      box(8,4+d,8,3,c);box(6,6+d,4,4,c);box(14,6+d,4,5,c);
      box(10,10+d,6,3,c);box(10,13+d,4,2,c);box(10,16+d,4,3,c);
    }
  }
  function pipe(cap) {
    const k=cap?0:3;
    box(k,0,48-2*k,24,'#062d2c');
    box(k+2,0,44-2*k,24,'#007b41');box(k+4,0,35-2*k,24,'#21ba39');
    box(k+6,0,26-2*k,24,'#72e523');box(k+10,0,6,24,'#dcff86');
    box(k+7,0,1,24,'#edfba4');box(40-k,0,2,24,'#80ec1e');
    box(34-k,0,1,24,'#0ba037');
    if(cap){
      box(0,0,48,2,'#062d2c');box(2,2,44,2,'#ddff86');
      box(2,18,44,4,'#014f4388');box(0,22,48,2,'#062d2c');
      box(4,4,8,2,'#fffbdc');
    }
  }
  function rampart(c) {
    box(0,0,24,24,'#241a2e');
    for(let i=0;i<2;i++){
      box(0,i*12,23,11,'#473445');box(1,i*12,21,9,'#745464');
      box(2,i*12+1,19,2,'#aa7f79');box(1,i*12+6,18,3,'#67495b');
      box(1,i*12+1,2,4,'#cb977d');
    }
    if(c) {
      box(0,0,24,9,'#3e2335');box(0,1,24,6,'#b4908c');
      box(2,1,18,2,'#ffe4b9');box(2,5,20,2,'#916776');
    }
  }
  function molten(frame) {
    box(0,6,24,18,'#ee3812');
    for(let x=0;x<24;x+=3){
      const h=round(2+Math.sin(x*Math.PI/12+frame*Math.PI/2)*2);
      box(x,h,3,9,'#ff7610');box(x,h,3,3,'#ffff96');
      box(x,3+h,3,2,'#ffdb27');box(x,8+h,3,2,'#ffb312');
    }
    box(5+frame*2,15,3,2,'#ff8f21');
  }
  function tiles(level) {
    const cave=level===2,castle=level===4,result={};
    const dark=cave?'#12315c':'#663120',lt=cave?'#7cfaff':'#ffe187';
    const earth=pixels(soil,cave?['#153976','#205493','#2966b8']:['#a05008','#c07020','#e09020']);
    const palette=cave?['#071836','#085870','#308098','#58a8c0','#80d0e8','#f8f8f8']:
      castle?['#202020','#685848','#908070','#b0a090','#d0c0b0','#f8f8f8']:
      ['#37192b','#813d1f','#a85c2e','#c37b43','#edaf70','#ffe0ae'];
    for(let i=-1;i<=1;i++){
      const base=bake(24,24,()=>{
        stamp(earth);
        if(i<0){box(0,0,3,24,'#302335');box(3,0,3,24,cave?'#306599':'#e09020');}
        if(i>0){box(18,0,3,24,dark);box(21,0,3,24,'#302335');}
      });
      result[13+i]=result[323+(i<0?8:i>0?7:0)]=base;
      result[63+i]=result[57+i]=bake(24,24,()=>{
        stamp(base);grass(cave?'#2d97ae':'#51ba1d',cave?'#8cf4f5':'#c2f94e',cave?'#102854':'#205129');
      });
    }
    result[192]=pixels(stone,palette);
    result[188]=result[60]=pixels(masonry,cave||castle?palette:['#321526','#bb4420','#e87732','#ff9f46','#ffdb88']);
    result[289]=pixels(wood,[null,'#ad1000','#bd5129','#ef824a','#f7924a'],8);
    result[65]=result[59]=bake(24,24,()=>cube(dark,cave?'#20839d':'#d07634',lt));
    result[196]=bake(48,24,()=>pipe(true));
    result[197]=bake(48,24,()=>pipe(false));
    result[376]=bake(24,48,()=>{g.translate(0,48);g.rotate(-Math.PI/2);pipe(true);});
    result[377]=bake(24,48,()=>{g.translate(0,48);g.rotate(-Math.PI/2);pipe(false);});
    result[378]=bake(48,48,()=>{pipe(false);stamp(result[197],0,24);stamp(result[377]);});
    result[287]=bake(24,24,()=>{
      box(0,0,24,18,'#113d39');box(0,0,24,15,'#188544');
      grass('#66cc2e','#e3ff7a','#248c26');
      box(3,12,3,4,'#63bf2f');box(13,14,7,2,'#91dc34');
    });
    result.questions=[['#fff679','#ffb715','#bf5503'],['#ffe96a','#ff9918','#b43d0e'],['#fffba0','#ffc933','#de5d0b']]
      .map(colors=>bake(24,24,()=>mystery(...colors)));
    if(castle) {
      result.wall=bake(24,24,()=>rampart(false));
      result.floor=bake(24,24,()=>rampart(true));
      result[401]=bake(24,24,()=>{
        box(0,0,24,14,'#220e21');box(1,1,22,10,'#98402b');box(1,1,22,2,'#ffc056');
        box(2,7,20,2,'#62232b');box(4,4,3,3,'#ffe1a2');box(17,4,3,3,'#ffe1a2');
      });
      result.lava=[0,1,2,3].map(i=>bake(24,24,()=>molten(i)));
      result[405]=bake(24,24,()=>{box(0,0,24,24,'#ee3812');box(2,6,6,2,'#fc6e04');box(11,18,9,2,'#d7210a');});
    }
    return result;
  }
  function tower(x,w,h) {
    const y=116-h;
    box(x,y,w,h,'#532139');
    for(let j=0;j<h;j+=7)for(let i=(j%2)*-7;i<w;i+=14) {
      const start=Math.max(0,i),len=Math.min(w,i+14)-start;
      box(x+start,y+j,len-1,6,'#bf4b28');box(x+start,y+j,len-1,2,'#ffad62');
    }
    box(x,y-3,w,6,'#572436');box(x,y-2,w,3,'#ffa75f');
    for(let i=0;i<w;i+=12){
      box(x+i,y-10,8,9,'#572436');box(x+i+1,y-9,6,7,'#d56433');
      box(x+i+1,y-9,6,2,'#ffcc70');
    }
  }
  function castle() {
    tower(31,48,88);tower(0,36,59);tower(74,36,59);
    for(const x of [13,41,61,87]) {
      const y=x===13||x===87?65:37;
      box(x,y,8,18,'#512143');box(x+1,y+2,4,10,'#ffc94c');
    }
    oval(55,90,14,14,'#431938');box(41,90,28,27,'#431938');
    box(55,0,2,18,'#512143');box(57,1,18,10,'#ec344c');box(57,2,11,2,'#ffbaa1');
  }
  function build(level) {
    const rand=sequence(level*95),skyLayer=bake(W,H,()=>sky(level));
    const mist=level===1||level===3 ? bake(W,155,()=>clouds(rand)) : null;
    const far=bake(W,H,()=>{
      if(level===1)mountains();
      else if(level===2)grotto(rand,false);
      else if(level===3)canopy(rand,false);
      else fortress(rand);
    });
    const near=bake(W,H,()=>{
      if(level===1)hillside(rand);
      else if(level===2)grotto(rand,true);
      else if(level===3){canopy(rand,true);box(0,0,W,H,'#d7fbef26');}
      else cathedral();
    });
    return {level,skyLayer,mist,far,near,tiles:tiles(level),
      flag:pixels(flag,[null,'#188000','#50c018','#88f850','#f8e8a0','#f8f8f8']),
      castle:bake(110,116,castle)};
  }
  function repeat(layer,offset,width) {
    const x=round(offset)%W;
    stamp(layer,-x);if(x+width>W)stamp(layer,W-x);
  }
  function backdrop(s,camera,time) {
    const w=s.viewWidth;
    stamp(cache.skyLayer);
    if(cache.mist)repeat(cache.mist,camera*.08+time*3,w);
    repeat(cache.far,camera*.18,w);
    repeat(cache.near,camera*.43,w);
    if(cache.level===1)return;
    // Motas, luciérnagas y chispas. Su posición solo depende del reloj de juego.
    for(let i=0;i<18;i++){
      const x=((i*143-camera*.29+Math.sin(time+i)*8)%641+641)%641;
      const y=((i*57-time*(4+i%7))%H+H)%H;
      if(x<w)box(x,y,2,2,cache.level===4?'#ffb834':'#ffffb8c0');
    }
  }
  function directionSign(x,y) {
    box(x-4,y-25,8,25,'#74321c');box(x-2,y-24,4,23,'#bf6632');
    box(x-19,y-40,38,23,'#542135');box(x-17,y-38,34,19,'#ffbf68');
    box(x-16,y-35,32,14,'#e78742');box(x-16,y-29,32,2,'#c26836');
    box(x-10,y-31,19,6,'#9c2630');box(x-10,y-31,19,3,'#fa4042');
    for(let i=0;i<8;i++){
      box(x+i,y-36+i,2,16-2*i,'#9c2630');box(x+i,y-36+i,2,8-i,'#fa4042');
    }
  }
  function pipeArrow(warp,cam,top,time){
    const down=warp.dir==='down';
    const offset=round(Math.sin(time*5));
    const x=warp.x-cam+(down?12:36+offset), y=warp.y-top+(down?36+offset:0);
    for(let k=0;k<2;k++){
      const color=k?'#fff9aa':'#095235';
      for(let i=0;i<5-k;i++){
        const pos=2*i-5+k,span=9-i*2-2*k;
        if(down)box(x-span,y+pos,span*2,3,color);
        else box(x+pos,y-span,3,span*2,color);
      }
    }
  }
  function checkpoint(x,y,active) {
    box(x-2,y-51,5,51,'#4d2541');box(x,y-51,2,51,'#ffe8a3');
    box(x-4,y-53,9,6,'#ffc627');
    box(x+2,y-46,23,18,'#413157');box(x+3,y-45,21,16,active?'#13be71':'#386ce1');
    if(active){
      box(x+7,y-38,4,4,'white');box(x+10,y-35,4,3,'white');
      for(let i=0;i<4;i++)box(x+12+i*2,y-36-i*2,4,3,'white');
    } else {
      box(x+12,y-43,4,12,'white');box(x+8,y-39,12,4,'white');
    }
  }
  function finish(s,x,y,time) {
    if(s.level===4){
      // El punto del episodio indica el pie del escalón, el botón se apoya arriba.
      y-=24;
      box(x-13,y-11,26,11,'#311936');box(x-11,y-9,22,6,'#fac435');
      box(x-8,y-18,16,8,s.bridgeDown?'#74ff46':'#fb2c53');
      box(x-6,y-18,10,2,'#fff6a7');
      if(!s.bridgeDown){
        const h=y-31+round(2*Math.sin(time*7));
        for(let j=0;j<5;j++)box(x-9+j*2,h-7+j*2,18-4*j,3,'#fff16a');
      }
    }else{
      stamp(cache.castle,x+84,y-92);
      const top=y-177;
      box(x-2,top,5,177,'#154f37');box(x,top,2,177,'#c2fa94');
      oval(x,top,7,7,'#106331');oval(x,top,5,5,'#42e725');box(x-3,top-4,3,4,'white');
      stamp(cache.flag,x+1,s.phase==='clear'?y-24:top+9);
    }
  }
  function tree(x,y,w,h) {
    const a=x+round(w/2)-15;
    box(a,y+9,30,h-9,'#612f35');box(a+3,y+10,21,h-10,'#a65833');
    box(a+7,y+13,6,h-13,'#c87e42');box(a+21,y+13,2,h-13,'#df9041');
    box(a+4,y+18,21,6,'#80352d');
    for(let i=0;i<18;i+=2) {
      box(a+i-16,y+i+11,7,8,'#813832');box(a+39-i,y+i+11,7,8,'#813832');
    }
  }
  function platform(p,x,y,time,width) {
    const tiles=cache.tiles,id=p.tile;
    let tile=tiles[id];
    if(id===193)tile=tiles.questions[Math.floor(time*6)%3];
    if(id===371)tile=tiles.lava[Math.floor(time*7)%4];
    if(id===106)tile=tiles[289];
    if(id===287){
      tree(x,y,p.w,p.h);
      box(x-1,y-2,p.w+2,5,'#175328');
    }
    if(!tile)tile=(id===385||id===403||id===396||id===387||id===402||id===390||id===386)?tiles.floor:tiles.wall;
    if(!tile)return;
    const start=Math.max(0,Math.floor(-x/tile.width))*tile.width,end=Math.min(width-x,p.w);
    for(let i=start;i<end;i+=tile.width)stamp(tile,x+i,y);
  }
  function paint(ctx,s,cameraX,time){
    const cam=round(cameraX), top=round(s.camY||0), w=s.viewWidth;
    const theme=s.segment?.theme||s.segments?.find(z=>cameraX>=z.left&&cameraX<z.right)?.theme||s.level;
    if(!cache||cache.level!==theme)cache=build(theme);
    g=ctx;g.save();g.imageSmoothingEnabled=false;
    backdrop(s,cam,time);
    if(cam<224&&s.level===1)directionSign(198-cam,222-top);
    if(cam<160&&(s.level===2||s.level===3))stamp(cache.castle,12-cam,106-top);
    for(const c of s.checkpoints)if(c.x>=cam-30&&c.x<=cam+w+8)checkpoint(c.x-cam,c.y-top,c.active);
    if(s.goal.x>=cam-198&&s.goal.x<=cam+w+16)finish(s,s.goal.x-cam,s.goal.y-top,time);
    for(const p of s.platforms){
      if(p.x+p.w<=cam||p.x>=cam+w||p.dead||p.hidden||p.tile===458)continue;
      const y=round(p.y)-top;
      if(y>=H+5||y+p.h<0)continue;
      const raise=p.bump>0?round(5*Math.sin(Math.PI*p.bump/.15)):0;
      platform(p,round(p.x)-cam,y-raise,time,w);
    }
    if(s.warps)for(const warp of s.warps)if(warp.x+48>=cam&&warp.x<=cam+w)pipeArrow(warp,cam,top,time);
    g.restore();g=null;
  }
  window.SaltosArt={paint,clear(){cache=null;}};
})();
