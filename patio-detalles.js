// Artes de la escuela en unidades del mapa. Solo se construye cada lámina al
// entrar en la zona visible. Las luces y los asientos usan fases compartidas.
(function (root) {
  'use strict';
  const navy = '#203148', paper = '#fff9e8';
  const ruby = ['#64233b','#b9243a','#ee4040','#ff9768'];
  const azure = ['#16325a','#175f9f','#218fd3','#75ddff'];
  const gold = ['#803e28','#df811d','#ffbf2c','#fff399'];
  const teal = ['#0e3749','#146573','#17a5a2','#65e3cb'];
  const metal = ['#293149','#798695','#b3c3cd','#edf9fb'];
  function sheet(w,h,paint) {
    const image=document.createElement('canvas');
    image.width=w; image.height=h;
    const c=image.getContext('2d');
    function box(x,y,w,h,color) {c.fillStyle=color;c.fillRect(x,y,w,h);}
    function line(x,y,u,v,color,size=1){
      const n=Math.max(1,Math.abs(u-x),Math.abs(v-y)),a=size>>1;
      for(let i=0;i<=n;i++)
        box(Math.round(x+(u-x)*i/n)-a,Math.round(y+(v-y)*i/n)-a,size,size,color);
    }
    function slab(x,y,w,h,color) {
      box(x+1,y,w-2,h,color);
      box(x,y+1,w,h-2,color);
    }
    function panel(x,y,w,h,colors) {
      slab(x,y,w,h,colors[0]);
      box(x+1,y+1,w-2,h-2,colors[1]);
      box(x+1,y+1,w-3,h-3,colors[2]);
      box(x+2,y+1,w-4,1,colors[3]);
    }
    function spot(x,y,rx,ry,color){
      for(let i=-ry;i<=ry;i++){
        const r=Math.round(rx*Math.sqrt(1-(i/(ry+.25))**2));
        box(x-r,y+i,r*2+1,1,color);
      }
    }
    function bar(x,y,u,v,colors,width=5) {
      line(x,y,u,v,colors[0],width);
      line(x,y,u,v,colors[1],width-2);
      const horizontal=Math.abs(x-u)>Math.abs(y-v);
      const dx=horizontal?0:-1,dy=horizontal?-1:0;
      line(x+dx,y+dy,u+dx,v+dy,colors[2],Math.max(1,width-3));
      line(x+dx,y+dy,u+dx,v+dy,colors[3]);
    }
    function stamp(x,y,rows,colors) {
      rows.forEach((row,j)=>{
        for(let i=0;i<row.length;i++)if(colors[row[i]])box(x+i,y+j,1,1,colors[row[i]]);
      });
    }
    paint({box,line,slab,panel,spot,bar,stamp});
    return image;
  }

  // Unidades locales del costado. El primer eje avanza desde 3.º A hasta el
  // portón, el segundo baja de la cornisa a la banqueta. El frente de los
  // muebles se desplaza hacia la explanada con independencia de su altura.
  const wall=Object.freeze({
    x:978,y:707,dx:.5,dy:.82,vx:0,vy:.8,length:140,base:76,
    point(u,v){return {x:this.x+u*this.dx+v*this.vx,y:this.y+u*this.dy+v*this.vy};}
  });
  const frontage=Object.freeze({x:960,y:705,w:118,h:194});
  let hall;
  function makeFacade(){
    const bmp=document.createElement('canvas');
    bmp.width=132*3;bmp.height=238*3;
    const c=bmp.getContext('2d');
    c.scale(3,3);c.translate(-952,-686);
    const {length:L,base:B,dx,dy,vx,vy}=wall;
    const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    function polygon(color,...path){
      c.fillStyle=color;c.beginPath();c.moveTo(path[0],path[1]);
      for(let i=2;i<path.length;i+=2)c.lineTo(path[i],path[i+1]);
      c.closePath();c.fill();
    }
    function label(str,x,y,size,color,max){
      c.fillStyle=color;c.font='900 '+size+'px Arial,sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,max);
    }
    // La cubierta conserva el borde derecho y el remate del ventanal circular.
    const eave=wall.point(L,0),foot=wall.point(L,B),north=wall.point(0,B);
    polygon('#493f4960',wall.x-2,wall.y,north.x-4,north.y+8,foot.x,foot.y+15,1066,870,wall.x+30,706);
    polygon('#988577',wall.x-1,wall.y,991,689,1078,689,1078,916,1035,893,991,916,991,828);
    polygon('#fff8ec',wall.x,wall.y,992,690,1077,690,1077,914,1035,891,992,914,992,827);
    polygon('#f9e8d8',wall.x+4,wall.y,995,694,1073,694,1073,912,1035,891,995,912,995,827);
    rect(994,691,80,1,'#fff');
    for(const [x,y] of [[1060,774],[1036,789],[1026,770],[1053,798],[1067,760],[1006,702]]){
      rect(x,y,2,1,'#eddcc6');rect(x+1,y+1,1,1,'#fff4de');
    }
    // Techo visto de lado. La arista principal baja por el pasillo.
    polygon('#d7bfa9',wall.x,wall.y,wall.x+3,wall.y-3,eave.x+4,eave.y-3,eave.x,eave.y);
    polygon('#fffcf3',wall.x,wall.y,wall.x+2,wall.y-2,eave.x+3,eave.y-2,eave.x,eave.y);
    for(const y of [762,806]){
      const x=wall.x+(y-wall.y)*dx/dy+3;
      rect(x,y,1073-x,1,'#e6cfbb');rect(x,y+1,1073-x,1,'#fff4e3');
    }
    // La sombra del edificio cae sobre las losas de la explanada.
    c.save();
    c.beginPath();c.moveTo(964,774);c.lineTo(1059,849);c.lineTo(1059,899);
    c.lineTo(1034,887);c.lineTo(991,910);c.lineTo(991,878);c.lineTo(964,878);c.closePath();c.clip();
    rect(964,773,96,140,'#887f84');
    for(let x=964;x<1059;x+=22)for(let y=775;y<910;y+=23){
      rect(x,y,21.5,22.4,(x+y)%2?'#ae9f99':'#a49998');
      rect(x+1,y,20,1,'#ffffff15');
    }
    const shade=c.createLinearGradient(964,0,1005,0);
    shade.addColorStop(0,'#51485ab0');shade.addColorStop(.6,'#493f5170');shade.addColorStop(1,'#473f4d00');
    rect(964,774,64,140,shade);
    const fade=c.createLinearGradient(0,835,0,878);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
    c.globalCompositeOperation='destination-out';rect(964,828,27,86,fade);
    c.restore();
    // Paño de retorno junto al portón.
    polygon('#948075',eave.x,eave.y-2,1078,eave.y-7,1078,914,1035,892,foot.x,foot.y);
    polygon('#e7d4bd',eave.x,eave.y,1077,eave.y-6,1077,914,1035,891,foot.x,foot.y);
    polygon('#fff5df',eave.x,eave.y,1077,eave.y-6,1077,eave.y-3,eave.x,eave.y+3);
    const band=wall.point(L,50);
    polygon('#758597',band.x,band.y,1077,band.y-5,1077,914,1035,891,foot.x,foot.y);
    polygon('#646f81',band.x,band.y,1077,band.y-5,1077,band.y-3,band.x,band.y+2);
    polygon('#c5b7ac',eave.x,eave.y+3,1077,eave.y-3,1077,eave.y+1,eave.x,eave.y+7);
    polygon('#51576a',eave.x,eave.y-4,1078,eave.y-10,1078,eave.y-7,eave.x,eave.y-1);
    for(const [x,y] of [[1055,868],[1067,861],[1070,886]]){
      rect(x,y,2,1,'#8996a8');rect(x+1,y+1,1,1,'#657687');
    }
    // Banqueta y borde amarillo. La rampa ocupa exactamente la salida de la puerta.
    c.save();c.transform(dx,dy,-1,.26,north.x,north.y);
    rect(0,0,L,23,'#352d414d');
    rect(0,0,L,19,'#946335');rect(0,17,L,2,'#f4ae44');
    rect(0,16,L,1,'#ffda76');rect(0,0,L,16,'#928c92');
    for(let x=0;x<L;x+=10){
      rect(x,0,9.4,16,'#b8b1aa');rect(x,15,9.4,1,'#dad3c9');
    }
    rect(0,0,L,3,'#302a4648');
    polygon('#58455366',117,12,138,12,140,31,115,31);
    polygon('#96602c',117,12,137,12,139,29,115,29);
    polygon('#ffbd58',117,12,137,12,139,28,115,28);
    polygon('#bdb9b5',118,12,136,12,138,28,116,28);
    rect(118,12,18,1,'#e7ddd2');
    for(const d of [16,20,24])rect(119,d,16,.65,'#91898a66');
    c.restore();
    c.save();c.transform(dx,dy,vx,vy,wall.x,wall.y);
    // Zócalo gris azulado, malla metálica, puerta y cerrojo.
    rect(0,0,L,B,'#574e55');rect(1,0,L-2,B-1,'#eee8db');
    rect(1,50,L-2,25,'#576982');rect(1,51,L-2,21,'#697d92');
    rect(1,73,L-2,2,'#46536e');rect(1,1,3,72,'#776c7d4a');
    for(const x of [12,61,87,112]){
      rect(x,61,2,1,'#8e9bab');rect(x+3,62,1,1,'#536683');
    }
    function grille(x,w,h,door=false){
      rect(x,12,w,h+1,'#a59a95');rect(x,12,w-1,h,'#fff8e6');
      rect(x+1,13,w-3,h-2,door?'#a59f96':'#475367');
      for(let j=0;j<h-3;j+=2)rect(x+1,14+j,w-3,.6,door?'#dedbcf':'#98a4b1');
      for(let u=2;u<w-2;u+=2)rect(x+u,13,.6,h-2,door?'#dddacf':'#a4abae');
      if(!door)for(let u=2;u<w-2;u+=6)rect(x+u,13,1.2,h-2,'#ebe5d8');
      rect(x+1,14,w-3,2,'#2c263c52');
    }
    grille(5,40,39);grille(61,57,39);grille(118,19,64,true);
    for(const y of [17,21,25])rect(119,y,16,1,'#f2ede3');
    rect(119,74,17,1,'#827b72');
    rect(133,46,5,2,'#493f44');rect(133,46,4,1,'#ffe9bf');
    rect(134,48,2,3,'#544954');
    // El pizarrón y el mural navideño quedan en medio de los dos ventanales.
    rect(22,23,20,28,'#857980');rect(22,22,19,27,'#fffdf5');
    rect(24,23,16,25,'#eceaea');rect(29,44,8,.8,'#b6ada6');
    c.save();c.translate(1,0);c.scale(.9,1);
    rect(45,21,22,30,'#872332');rect(45,20,22,29,'#c82c3b');rect(46,21,20,27,'#212138');
    for(const [x,y] of [[48,24],[62,24],[48,33],[62,33]]){
      rect(x,y,3,4,'#26b497');rect(x+1,y-1,1,5,'#ffc65d');rect(x,y+1,3,1,'#fff1b5');
    }
    rect(53,29,6,10,'#be2636');rect(54,32,4,3,'#f4ae7a');
    rect(53,31,6,1,'#fff6dd');rect(54,34,4,2,'#fff6dd');rect(55,35,2,2,'#fff6dd');
    for(let x=47;x<65;x+=4){rect(x,43,3,4,'#afcab4');rect(x,44,3,1,'#ffd36c');}
    for(const x of [52,57,60])rect(x,25,1,2,'#ffdc72');
    c.restore();
    // Alero y luminarias.
    rect(0,1,L,12,'#4b364327');rect(0,1,L,7,'#44334340');
    rect(-1,-4,L+2,9,'#7a7073');rect(-1,-3,L+2,7,'#cebbac');
    rect(-1,-3,L+2,4,'#fff4df');rect(-1,-4,L+2,2,'#626977');
    rect(-1,-1,L+2,1,'#fffeef');
    for(const x of [10,54,107]){
      rect(x,6,9,3,'#8b8080');rect(x,6,8,2,'#fff6d5');rect(x,6,8,1,'#fff');
    }
    c.restore();
    function cabinet(x,w,d,h,side,front,top){
      // El frente se orienta levemente hacia quien camina por la explanada.
      const back=wall.point(x,B-h),bottom=wall.point(x,B);
      const fx=dx+.14,fy=dy-.09,depth=d+.14*w;
      c.save();c.transform(dx,dy,-1,.26,bottom.x,bottom.y);
      rect(-1,0,w+3,depth+1,'#35263b73');c.restore();
      const tilt=(.26*depth-.09*w)/d;
      c.save();c.transform(1,-tilt,vx,vy,back.x+dx*w-d,back.y+dy*w+tilt*d);
      side(d,h);c.restore();
      c.save();c.transform(fx,fy,vx,vy,back.x-depth,back.y+.26*depth);
      front(w,h);c.restore();
      c.save();c.transform(dx,dy,-1,.26,back.x,back.y);
      top(w,d);c.restore();
      polygon('#fffcf3',back.x-d,back.y+.26*d,back.x-depth,back.y+.26*depth,
        back.x+dx*w-d,back.y+dy*w+tilt*d,back.x+dx*w-d,back.y+dy*w+.26*d);
    }
    cabinet(9,22,13,55,(d,h)=>{
      rect(0,0,d,h,'#54536b');rect(0,0,d-1,h-2,'#c4c9cf');
      rect(1,2,d-3,h-6,'#e3e2db');rect(2,4,8,32,'#fbf8eb');
      [...'AGUA'].forEach((a,i)=>label(a,6,8+7.7*i,8.5,'#10519b',7));
    },(w,h)=>{
      rect(0,0,w,h,'#343b54');rect(1,0,w-2,h-2,'#fffcf3');
      rect(2,2,w-4,27,'#065ba3');rect(2,2,w-4,9,'#0398da');rect(2,11,w-4,5,'#087ac6');
      label('Liv',11,11,11,'#fff',16);
      polygon('#fff',10,3,13,4,14,6,11,5);
      for(const [x,y,a] of [[3,20,6],[10,24,2],[13,23,2],[16,22,3]]){
        rect(x,y,a,29-y,'#e5f8ff');rect(x+a/2-.7,y-2,1.4,3,'#f4faff');
        rect(x+a/2-.9,y-2,1.8,.6,'#8ed9ff');
      }
      rect(3,23,6,3,'#0993d5');rect(14,30,5,2,'#ee5054');
      rect(0,34,3,3,'#48536b');rect(0,34,2,1,'#dcb257');
      rect(2,39,18,1,'#dddfe1');rect(2,50,18,2,'#ebebdf');
      for(const y of [45,47,49])rect(10,y,8,.7,'#a0acb9');
    },(w,d)=>{
      rect(0,0,w,d,'#727587');rect(1,1,w-2,d-1,'#fffcf3');
      rect(2,2,w-4,d-4,'#ede9df');rect(0,d-1,w,1,'#fff');
    });
    cabinet(34,24,12,22,(d,h)=>{
      rect(0,0,d,h,'#33334b');rect(0,1,d-1,h-4,'#e6c598');
      rect(1,3,d-2,h-7,'#247a9d');rect(2,4,d-4,3,'#7dd1e3');
      rect(1,13,7,3,'#b1dfe3');
    },(w,h)=>{
      rect(0,0,w,h,'#343147');rect(1,1,w-2,h-4,'#ede3c3');
      rect(2,3,w-4,h-7,'#16a0cf');rect(2,4,w-4,2,'#4ecceb');
      polygon('#a0e9f4',2,13,8,12,12,14,17,11,22,12,22,17,2,17);
      for(const [x,y] of [[6,8],[13,11],[18,7]]){
        rect(x-2,y,5,1,'#fff');rect(x,y-2,1,5,'#fff');
      }
      rect(0,0,w,2,'#ffe4ac');rect(1,20,w-2,2,'#423946');
    },(w,d)=>{
      rect(-1,0,w+2,d,'#7d5641');rect(0,0,w,d,'#ffdb9b');
      for(const x of [1,12]){
        rect(x,1,11,d-2,'#6b2335');rect(x,2,10,d-4,'#bd2b3e');
        rect(x,2,10,2,'#f45751');rect(x+3,d-5,4,1,'#6c1d32');
      }
    });
    // Unión con el frontón de la entrada.
    polygon('#947e7a',990,913,990,904,1035,884,1078,904,1078,913,1035,893);
    polygon('#e9d4c1',991,912,991,904,1035,885,1077,904,1077,912,1035,892);
    polygon('#fff0d5',991,906,1035,886,1077,906,1077,908,1035,888,991,908);
    return bmp;
  }
  function facade(ctx,view){
    if(view.right<952||view.left>1084||view.bottom<686||view.viewportTop>924)return;
    if(!hall)hall=makeFacade();
    ctx.drawImage(hall,952,686,132,238);
  }

  // El garrafón azul translúcido sobre un despachador con charola.
  function jug({box,line,slab,spot,panel}){
    spot(25,82,23,5,'#1026434a'); panel(6,35,38,48,['#162949','#738c9e','#dce9ec','#fff']);
    box(8,39,30,39,'#f7fcfb');box(40,39,2,38,'#9eb4bf');
    panel(4,34,42,6,azure);slab(11,46,24,17,'#abc1cf');
    box(12,47,22,14,'#39526b');box(13,50,20,11,'#597896');box(14,52,18,8,'#82a2b4');
    for(const [x,color] of [[14,ruby],[25,azure]]){
      panel(x,43,7,8,color);box(x+2,51,3,3,navy);box(x+2,51,2,2,'#bdccd5');
    }
    panel(9,61,28,5,metal);line(12,69,34,69,'#bacad2');box(21,71,6,1,'#bacad2');
    box(10,81,6,2,navy);box(33,81,6,2,navy);
    slab(18,28,14,7,'#184968');
    spot(25,25,15,8,'#144b77');spot(25,24,14,7,'#16a2e7');
    slab(10,4,30,22,'#144b77');box(11,5,28,21,'#0d7dcf');
    spot(25,5,14,4,'#165578');spot(25,5,13,3,'#61d2f0');
    spot(25,5,10,2,'#a3f2fa');
    box(13,7,23,19,'#47c7f5');box(14,11,21,15,'#0096de');
    box(16,12,6,14,'#13b1e7');box(14,12,2,13,'#a5f1ff');
    box(11,19,27,3,'#085498');box(12,17,26,4,'#eefbfc');box(23,17,6,4,'#0b77bb');
    for(const y of [8,23]){
      slab(9,y,32,4,'#206393');box(10,y+1,29,2,'#52cefa');box(13,y+1,11,1,'#c6faff');box(32,y+1,6,1,'#80dcff');
    }
    box(15,5,4,2,'#fff');box(14,12,2,3,'#fff');box(29,14,2,2,'#8defff');
  }

  function sand({spot,box},x,y,rx,ry){
    spot(x,y,rx,ry,'#bd53222a');spot(x,y-2,rx-2,ry-2,'#ffdf792e');
    for(let i=0;i<45;i++){
      const u=Math.round(Math.cos(i*4.07)*(rx-3-i%11)),v=Math.round(Math.sin(i*4.07)*(ry-2-i%6));
      box(x+u,y+v,1+i%3,1,i%2?'#ffd584':'#bc673c70');
    }
  }
  function swings(p){
    const {bar,box,slab,panel,spot}=p;
    sand(p,48,84,47,24);
    for(const x of [13,82]){
      spot(x,98,8,2,'#88492599');
      bar(x,17,x+9,63,azure);
      panel(x+5,61,9,5,metal);
      bar(x,17,x-7,96,teal);
      bar(x-7,96,x+9,63,azure,3);
      panel(x-12,94,11,5,metal);
      panel(x-10,88,7,7,ruby);
    }
    bar(9,16,87,16,ruby,7);
    for(const x of [13,82]){panel(x-4,11,9,10,gold);slab(x-1,14,4,4,navy);box(x,15,2,1,paper);}
    for(const x of [27,44,53,70])panel(x-2,14,5,8,metal);
    for(const x of [36,62])spot(x-2,86,12,5,'#75352455');
  }
  function swingSeat(p,x,offset,paint){
    const {line,box,panel}=p;
    const y=68-Math.round(offset*offset*.04);
    for(let dx of [-9,8]){
      line(x+dx,21,x+dx+offset,y+3,navy,2);
      for(let n=0;n<50;n+=4){
        const u=x+dx+Math.round(offset*n/50);
        box(u-1,21+n,1,3,'#ffc34a');box(u,21+n,1,1,'#fff5b1');
      }
    }
    panel(x-10+offset,y,20,8,paint);
    line(x-7+offset,y+3,x+6+offset,y+3,paint[3]);
    box(x-8+offset,y+7,16,1,paint[0]);
  }
  function slide(p){
    const {box,line,spot,panel,bar}=p;
    sand(p,52,96,51,22);
    spot(58,93,49,14,'#81392c58');
    bar(47,56,47,83,azure,7);bar(79,53,79,87,teal,7);
    for(let i=0;i<7;i++){
      const x=22-i*2,y=48+i*8;
      panel(x,y,18,5,gold);
    }
    for(const x of [22,39]){
      bar(x,44,x-15,100,teal,5);bar(x,43,x+9,36,teal,5);
      panel(x-19,99,9,5,metal);
    }
    panel(29,44,64,10,azure);
    for(const x of [36,84]){
      bar(x,28,x,47,gold,7);
      panel(x-2,43,6,4,teal);
    }
    for(const x of [45,52,59,66,73])bar(x,31,x,44,teal,3);
    panel(41,28,39,5,teal);
    // Cono de la torre y banderín de recreo.
    line(59,1,59,16,navy,2);line(59,1,59,15,'#fff');
    for(let i=0;i<13;i++)box(60+i,2+(i>>2),1,8-(i>>1),ruby[i<7?2:1]);
    for(let y=0;y<19;y++){
      const r=1+Math.floor(y*1.73);
      box(59-r,10+y,2*r+1,1,ruby[0]);
      if(r>1){
        box(61-r,10+y,2*r-3,1,ruby[1]);
        box(61-r,10+y,r,1,ruby[2]);
        box(61-r,10+y,Math.max(1,r>>2),1,ruby[3]);
        box(59-(r>>2),10+y,1+(r>>1),1,'#ff5d35');
      }
    }
    panel(25,27,70,6,ruby);
    for(let x=27;x<92;x+=11)panel(x,30,10,6,x%2?gold:ruby);
    // Dos rampas curvas. Cada carril tiene su propio borde, reflejo y sombra.
    for(const [start,end,rail,surface] of [[63,72,ruby,gold],[37,28,azure,teal]]){
      for(let i=0;i<=61;i++){
        const t=i/61,w=22+Math.floor(5*t);
        const x=start+Math.round((end-start)*(1-Math.cos(Math.PI*t))/2);
        const y=44+i;
        box(x+4,y+4,w,1,'#56284465');
        box(x+1,y,w-1,1,navy);
        box(x+3,y,w-5,1,surface[i<10||i>55?1:2]);
        box(x+4,y,3,1,surface[1]);box(x+8,y,2,1,surface[3]);
        box(x+w-7,y,2,1,surface[3]);
        for(const u of [x,x+w-4]){
          box(u,y,5,1,rail[0]);box(u+1,y,3,1,rail[2]);box(u+1,y,1,1,rail[3]);
        }
        if(i===61)panel(x,y,w+1,6,rail);
      }
    }
  }

  const lights=[[22,60],[29,68],[17,79],[31,87],[13,94],[40,97],[13,111],[24,115],[39,121],[8,130],[34,133],[46,128]];
  function pine(p) {
    const {box,line,slab,spot,stamp,panel}=p;
    spot(28,143,27,7,'#2422416c');panel(17,130,18,15,ruby);
    // Sombras escalonadas entre ramas, luz turquesa en la parte superior.
    for(let t=4;t>=0;t--){
      const cy=79+t*14,r=12+t*3,h=28+t*2;
      for(let i=-r;i<=r;i++){
        const k=Math.abs(i)/r,x=25+i;
        const y=cy-h+Math.floor(h*k*.91);
        const f=cy+Math.floor(5*(1-k))-(Math.abs(i+2*t)%6>>1);
        box(x,y,1,f-y+1,'#0a3c3b');
        box(x,y+1,1,f-y-3,'#086046');
        box(x,y+1,1,Math.max(0,f-y-8),i>4?'#138348':'#149456');
        if(k>.95)continue;
        const s=Math.abs((i*13+31*t)%11);
        box(x,f-4-s%3,1,3,'#159758');
        if(s%3===1)line(x-1,f-s-7,x+1,f-s-5,'#51b94d');
        if(s%2===0)box(x,y+3,1,4,'#3aba61');
      }
      const span=r-3;
      for(let i=-span;i<=span;i++){
        const y=cy-6-Math.round(5*(i/span)**2)+Math.round((t%2?1:-1)*i*.23);
        box(25+i,y,1,2,'#a86626');box(25+i,y,1,1,'#ffda5b');
      }
    }
    const baubles=[ruby,azure,gold,[navy,'#821b62','#ff419b','#ffb5dc']];
    [[25,64],[18,74],[32,77],[25,84],[14,88],[37,91],[29,95],[10,102],[22,105],[42,107],[32,110],[16,119],[27,124],[7,126],[45,126],[36,129],[19,133]].forEach(([x,y],i)=>{
      const a=baubles[(i*7)%4];box(x,y-3,1,2,'#ffd648');spot(x,y,3,3,a[0]);spot(x,y,2,2,a[2]);box(x-1,y-1,2,1,a[3]);
    });
    for(const [x,y] of lights)slab(x-1,y-1,3,3,'#fff5ad');
    stamp(18,43,['.......y.......','......yyy......','......ywy......','.....yywyy.....','.....ywwyy.....','oyyyyywwwyyyyyo','.oyywwwwwwyyyo.','..oyywwwwyyyo..','...oyywwyyyo...','....oyyyyyo....','...oyyyyyyyo...','...oyyyoyyyo...','...oyoo.ooyo...','..ooo.....ooo..'],{o:'#cc711f',y:'#ffd440',w:'#fffda7'});
    for(const [x,y,size,wrap] of [[6,135,14,azure],[32,131,17,ruby],[21,142,10,teal]]){
      panel(x,y,size,size-3,wrap);panel(x-1,y,size+2,5,wrap);box(x+(size>>1)-1,y,3,size-3,'#ffcf3a');
      box(x+(size>>1)-3,y-3,3,3,'#f9a621');box(x+(size>>1)+1,y-3,3,3,'#ffe665');
    }
  }
  // Luces de 3.º A y del pino de la explanada: cuatro grupos alternos.
  const lightPhase=time=>Math.floor(time*3)%4;
  const bulbs=['#ff3954','#ffd340','#20e392','#4ebdff','#ff54b8','#ff9024'];
  function garland(p,add,x,y,w,h,red){
    const {box,line}=p;
    const colors=red?['#571234','#911631','#cf1634','#f1393d','#ff8665']:['#663d31','#ac6a32','#df982d','#ffc758','#fff6bf'];
    const edges=[[x,y,w,1,0],[x+w,y,h,0,1],[x+w,y+h,w,-1,0],[x,y+h,h,0,-1]];
    let n=0;
    for(const [u,v,len,dx,dy] of edges){
      const end=u+dx*len,bottom=v+dy*len;
      line(u+1,v+2,end+1,bottom+2,'#3f173a66',red?8:6);
      line(u,v,end,bottom,colors[0],red?7:5);
      line(u,v,end,bottom,colors[2],red?5:3);
      // Fibras metálicas irregulares, siempre iguales al volver al aula.
      for(let i=0;i<len;i++,n++){
        const px=u+i*dx,py=v+i*dy;
        const t=((n*277+59)*(n*31+7))%4093;
        const r=(red?3:2)+(t%3),s=(t&4)?1:-1;
        line(px-dx,py-dy,px+s*r*dy+dx,py+s*r*dx+dy,colors[(t>>3)%4]);
        if(t%3)box(px-dy,py-dx,1+Math.abs(dx),1+Math.abs(dy),colors[t%3+2]);
        if(n%13===2)box(px-2*dy,py-2*dx,1,1,paper);
      }
      if(!red)continue;
      const count=Math.round(len/19);
      for(let i=0;i<count;i++){
        const pos=Math.round((i+.5)*len/count);
        add(u+dx*pos+dy*2,v+dy*pos+dx*2+(i%3===1?2:0));
      }
    }
  }
  // Letras de bastón de caramelo en la cartulina, doradas en la puerta.
  function greeting({box},x,y,title,candy){
    const letters={F:[31,16,16,30,16,16,16],E:[31,16,16,30,16,16,31],L:[16,16,16,16,16,16,31],
      I:[7,2,2,2,2,2,7],Z:[31,1,2,4,8,16,31],N:[17,25,25,21,19,19,17],
      A:[14,17,17,31,17,17,17],V:[17,17,17,17,17,10,4],D:[30,17,17,17,17,17,30]};
    const unit=candy?2:1;
    for(const pass of [0,1]){
      let left=x;
      for(const ch of title){
        if(ch===' '){left+=7;continue;}
        const width=ch==='I'?3:5;
        for(let row=0;row<7;row++)for(let col=0;col<width;col++){
          if(!(letters[ch][row]&(1<<(width-1-col))))continue;
          const a=left+unit*col,b=y+unit*row;
          if(!pass){
            if(candy)box(a,b,unit+1,unit+1,'#9b1c38');
            else box(a-1,b-1,unit+2,unit+3,'#2a2235');
          }
          else if(candy){
            for(let i=0;i<2;i++)for(let j=0;j<2;j++)
              box(a+i,b+j,1,1,(a+b+i+j)%6<3?'#ef2844':'#fff9e9');
          }else box(a,b,1,1,row<3?'#fff9ba':'#ffda61');
        }
        left+=unit*(width+1);
      }
    }
  }
  function santa({box,spot,line,slab},x,y){
    const rim='#502038',red='#dc2237',lit='#ff4746',shade='#99223d',snow='#fff9ed',ice='#c9d8eb';
    const oval=(u,v,w,h,color,border=rim)=>{
      spot(x+u,y+v,w,h,border);spot(x+u,y+v-1,w-1,h-1,color);
    };
    // Botas, abrigo, cinturón y una mano que saluda.
    for(const s of [-1,1]){
      slab(x+s*7-5,y+47,10,14,rim);box(x+s*7-4,y+49,8,10,red);
      oval(s*8,60,7,4,'#2e2c47');box(x+s*8-3,y+58,4,1,'#79718a');
      slab(x+s*7-5,y+54,10,3,snow);
    }
    oval(14,39,7,9,shade);oval(15,45,5,5,ice);spot(x+14,y+44,3,3,snow);
    line(x-12,y+38,x-21,y+26,rim,10);line(x-12,y+38,x-21,y+26,red,8);
    oval(-21,25,5,7,snow);oval(-18,30,5,3,ice);
    oval(0,42,16,13,snow);spot(x,y+40,15,11,shade);spot(x-2,y+40,12,11,red);
    box(x-2,y+38,4,13,snow);box(x-15,y+43,31,5,'#302544');
    slab(x-5,y+42,11,7,'#ffcc42');box(x-3,y+44,7,3,rim);box(x-3,y+42,6,1,paper);
    // Gorro plegado, barba, mejillas, bigote y nariz.
    oval(0,25,17,15,ice);spot(x-1,y+26,15,12,snow);
    for(const s of [-1,1])spot(x+s*11,y+31,5,4,snow);
    oval(0,20,14,11,'#ffca92','#ce8063');
    for(const s of [-1,1]){
      spot(x+s*10,y+24,3,2,'#ff796b');
      slab(x+s*6-2,y+18,4,6,'#371f35');box(x+s*6-2,y+19,2,2,'#ffffff');
      line(x+s*4,y+17,x+s*8,y+16,snow,2);
    }
    spot(x,y+30,5,4,rim);spot(x,y+32,3,1,'#ff7163');
    for(const s of [-1,1]){
      spot(x+s*5,y+28,6,3,ice);spot(x+s*5,y+27,6,3,snow);
    }
    spot(x,y+25,4,3,'#e05749');spot(x,y+24,3,2,'#ff8c6b');box(x-2,y+23,2,1,paper);
    oval(4,7,14,7,red);
    line(x+11,y+6,x+18,y+15,rim,7);line(x+11,y+6,x+18,y+15,shade,5);
    line(x-6,y+7,x+2,y+3,lit,3);oval(18,17,5,5,snow);
    oval(0,11,16,4,ice);slab(x-14,y+8,28,5,snow);
    spot(x-9,y+11,3,2,'#177b4f');spot(x-11,y+9,2,2,'#38ae5c');spot(x-8,y+10,2,2,red);
  }
  function wallTree(p,add){
    const {box,line,spot,stamp}=p;
    spot(89,117,34,3,'#7b554677');
    for(let j=5;j>=0;j--){
      const r=9+j*5,base=48+j*13;
      for(let i=-r;i<=r;i++){
        const fringe=(i*i+j*7+i*57+3249)%5;
        const x=89+i,y=base-Math.round((1-Math.abs(i/r))*23)-fringe;
        const edge=base+Math.round(Math.sqrt(r*r-i*i)*.11)+fringe;
        box(x,y,1,edge-y,'#092f35');box(x,y,1,edge-y-3,i>2?'#0e4b42':'#16634c');
        box(x,y+2,1,4,'#267655');
        if(fringe<2)line(x,edge-4,x-2,edge-6,'#3d9572');
        const cord=base-5-Math.round(7*(i/r)**2);
        box(x,cord,1,2,'#90bbac');if(i%3)box(x,cord,1,1,paper);
      }
    }
    stamp(82,24,['.......d.......','......drd......','......drd......','.....dhrdd.....','.....dhrrd.....',
      'dddddhrrrrddddd','.drhhrrrrrrrrd.','..drrrrrrrrdd..','...drrrrrrdd...','....drrrrrd....',
      '...drrrrrrrd...','...drrrdrrrd...','...drdd.ddrd...','..ddd.....ddd..'],{d:'#8d193c',r:'#fb2846',h:'#ffbeb1'});
    for(const [dx,y,k] of [[0,42,0],[-5,54,2],[7,57,0],[1,64,3],[-11,70,0],[11,74,1],[-4,80,1],
      [-16,86,3],[16,90,0],[2,94,0],[-8,100,2],[22,106,1],[-23,106,0],[8,110,3],[-4,112,0]])add(89+dx,y,k);
  }
  function mural(p,add){
    const {box,line,slab,spot,stamp}=p;
    slab(4,5,169,124,'#29234455');box(2,2,168,122,'#713b35');
    box(4,4,164,117,'#d0b79e');box(6,6,160,114,'#efdcc0');
    for(let i=1;i<190;i++)box(7+(i*73)%157,8+(i*i*71)%109,1+i%2,1,'#b38a6733');
    garland(p,add,4,4,163,116,false);
    for(const x of [7,164])for(const y of [6,117])stamp(x-5,y-3,
      ['dr.......rd','drrd...drrd','drhrdddhrhd','drrodddoord','dddrrrrrddd','..drr.rrd..','..dr...rd..','.dr.....rd.'],
      {d:'#871d38',r:'#fc3137',o:'#ffc036',h:paper});
    greeting(p,12,11,'FELIZ NAVIDAD',true);
    for(const [x,y] of [[29,39],[61,45],[44,68],[25,96],[132,38]]){
      for(let i=0;i<8;i++){
        const ang=Math.PI*i/4;
        const u=x+Math.round(5*Math.cos(ang)),v=y+Math.round(5*Math.sin(ang));
        spot(u,v+1,1,1,'#bd895f');line(x,y-1,u,v-1,paper,2);
      }
      spot(x,y,3,3,'#bf6434');spot(x,y-1,2,2,'#ffc337');box(x-1,y-2,2,1,paper);
    }
    wallTree(p,add);
    spot(137,114,17,3,'#73504955');santa(p,137,50);
  }
  function doorway(p,add){
    const {box,panel,slab,spot,line}=p;
    // La hoja abierta sobre la pared interior deja el umbral libre.
    slab(9,10,72,126,'#20193877');panel(4,4,73,126,metal);box(8,8,65,118,'#5d203b');
    box(10,10,61,114,'#104642');box(57,10,14,114,'#aa1936');box(66,10,5,114,'#d62737');
    for(const y of [18,104])panel(0,y,7,11,metal);
    for(const y of [15,39,75,99]){box(14,y,5,1,gold[3]);box(16,y-2,1,5,gold[3]);}
    greeting(p,26,13,'FELIZ',false);greeting(p,21,24,'NAVIDAD',false);
    for(let j=0;j<4;j++){
      for(let k=0;k<23;k++){
        const w=3+Math.floor(k*.45)+j*2;
        const left=Math.max(10,22-w),right=22+w,y=44+j*14+k;
        box(left,y,right-left,1,k>19?'#094941':'#219250');
        box(left,y,Math.floor((right-left)/2),1,k>19?'#137045':'#47b548');
      }
    }
    for(let j=0;j<4;j++){
      line(12,55+j*14,29,60+j*14,gold[2]);add(15+(j%2)*3,56+j*14,j);
    }
    spot(54,36,2,2,gold[1]);spot(54,39,4,3,gold[2]);slab(49,40,11,2,gold[3]);
    box(53,42,3,1,gold[1]);box(52,37,1,2,paper);
    spot(22,43,5,5,'#ffb426');line(22,35,22,51,'#ffdf55',3);line(15,43,29,43,'#ffdf55',3);
    spot(22,43,2,2,paper);
    santa(p,47,45);
    for(const [x,y,w,c] of [[12,105,16,azure],[47,111,17,ruby],[28,111,13,teal]]){
      panel(x,y,w,123-y,c);panel(x-1,y,w+2,5,c);box(x+6,y,3,123-y,'#ffc23f');
      slab(x+3,y-3,5,4,gold[2]);slab(x+7,y-4,5,4,gold[3]);
    }
    spot(71,77,4,4,navy);spot(71,76,3,3,gold[2]);box(69,74,2,2,paper);
  }
  function miniTree({box,spot,panel},add){
    spot(22,60,20,4,'#12183377');panel(14,50,16,11,ruby);
    for(let j=3;j>=0;j--)for(let i=0;i<16;i++){
      const r=2+j*2+(i>>1);
      box(21-r,8+j*10+i,r*2+1,1,i>13?'#103536':'#145043');
      box(21-r,8+j*10+i,r,1,i>13?'#12453a':'#20735a');
      if(i%3===2)box(20-r,8+j*10+i,2,1,'#8bd6be');
    }
    for(const [x,y] of [[21,21],[16,30],[25,34],[12,44],[22,46],[30,47]])add(x,y);
    spot(21,9,4,4,gold[2]);box(20,3,3,12,gold[3]);box(15,8,12,3,gold[3]);
  }
  const classroomArt=[
    {x:429,y:26,w:372,h:155,paint:(p,add)=>garland(p,add,15,15,341,123,true)},
    {x:848,y:41,w:175,h:130,paint:mural},
    {x:723,y:643,w:83,h:137,paint:doorway},
    {x:233,y:155,w:44,h:66,paint:miniTree}
  ];
  function aula(ctx,view,time,reduced){
    const phase=lightPhase(time);
    for(const item of classroomArt){
      const {x,y,w,h}=item;
      if(x>view.right||x+w<view.left||y>view.bottom||y+h<view.viewportTop)continue;
      if(!item.image){
        item.points=[];item.phases=[];
        item.image=sheet(w,h,p=>item.paint(p,(a,b,k=item.points.length+Math.floor(item.points.length/5))=>{
          const color=bulbs[k%bulbs.length];
          item.points.push([a,b,color]);
          p.spot(a,b,3,3,'#31233d');p.spot(a,b,2,2,color);p.box(a-1,b-1,2,1,paper);
        }));
      }
      ctx.drawImage(item.image,x,y);
      if(reduced)continue;
      if(!item.phases[phase])item.phases[phase]=sheet(w,h,({spot,box})=>{
        for(let i=phase;i<item.points.length;i+=4){
          const [a,b,color]=item.points[i];
          for(let r=11;r>2;r--)spot(a,b,r,r,color+(r>7?'19':'45'));
          spot(a,b,3,3,color);spot(a,b,2,2,paper);
          box(a-4,b,9,1,paper);box(a,b-4,1,9,paper);
        }
      });
      ctx.drawImage(item.phases[phase],x,y);
    }
  }

  const outdoors=[
    {detalle:'pino',x:163,top:725,y:875,w:56,h:151,paint:pine},
    {detalle:'columpios',x:101,top:93,y:191,w:96,h:111,paint:swings},
    {detalle:'toboganes',x:1007,top:79,y:190,w:109,h:122,paint:slide}
  ];
  const classroom=[{detalle:'garrafon',x:380,top:148,y:230,w:51,h:89,paint:jug}];
  function collect(actors,scene,view){
    const items=scene==='outside'?outdoors:scene==='classroom'?classroom:null;
    if(!items)return;
    for(const a of items){
      if(a.x>view.right||a.x+a.w<view.left||a.top>view.bottom||a.top+a.h<view.viewportTop)continue;
      actors.push(a);
    }
  }
  function draw(ctx,a,time,reduced){
    if(!a.image)a.image=sheet(a.w,a.h,a.paint);
    ctx.drawImage(a.image,a.x,a.top);
    if(a.detalle==='columpios'){
      const phase=reduced?0:Math.round(time*1.85*16/(Math.PI*2))%16;
      if(!a.phases)a.phases=[];
      if(!a.phases[phase])a.phases[phase]=sheet(a.w,78,p=>{
        const angle=phase*Math.PI/8;
        swingSeat(p,36,Math.round(Math.sin(angle)*4),gold);
        swingSeat(p,62,Math.round(Math.sin(angle+1.15)*2),ruby);
      });
      ctx.drawImage(a.phases[phase],a.x,a.top);
    }else if(a.detalle==='pino'&&!reduced){
      const phase=lightPhase(time);
      if(!a.phases)a.phases=[];
      if(!a.phases[phase])a.phases[phase]=sheet(55,a.h,({box,spot})=>{
        for(let i=phase;i<lights.length;i+=4){
          const [x,y]=lights[i];
          spot(x,y,5,5,'#fff46136');spot(x,y,3,3,'#ffd35968');
          box(x-2,y,5,1,paper);box(x,y-2,1,5,paper);
        }
        if(phase<2)spot(25,50,10,10,'#ffe46924');
      });
      ctx.drawImage(a.phases[phase],a.x,a.top);
    }
  }
  root.PatioDetalles={collect,draw,wall,frontage,facade,aula};
})(globalThis);
