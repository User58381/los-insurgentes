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

  // De 3.º A hacia la entrada, el lado de Usos múltiples mira a la explanada.
  // La cornisa, las rejas, el piso y las dos cajas usan la misma proyección.
  const wall=Object.freeze({x:963,y:731,slope:.75,length:114,base:76});
  const frontage=Object.freeze({x:960,y:708,w:118,h:176});
  let hall;
  function makeFacade(){
    const bmp=document.createElement('canvas');
    bmp.width=124*3;bmp.height=238*3;
    const c=bmp.getContext('2d');
    c.scale(3,3);c.translate(4,45);
    const {length:L,base:B,slope:k}=wall;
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
    // Cubierta y retranqueo de la fachada. Se conserva el frontón del extremo sur.
    polygon('#4d435142',-2,-4,28,-36,28,2,-2,18);
    polygon('#988577',-1,-6,27,-42,L+1,-42,L+1,L*k,-1,2);
    polygon('#fff7e9',0,-5,28,-41,L,-41,L,L*k,0,2);
    polygon('#f3dfcc',3,-4,30,-37,L-4,-37,L-4,L*k,3,2);
    polygon('#f9e8d8',4,-4,31,-36,L-5,-36,L-5,L*k,4,1);
    polygon('#e4c7b0',60,38,L-5,38,L-5,39,61,39);
    rect(61,39,L-66,1,'#fff6e5');
    rect(29,-40,L-31,1,'#fff');
    // Adoquines a la sombra. La banqueta sube hasta el zócalo y termina en rampa.
    c.save();
    c.beginPath(); c.moveTo(1,6);c.lineTo(L,6+L*k);
    c.lineTo(L,183);c.lineTo(72,161);c.lineTo(28,182);
    c.lineTo(28,153);c.lineTo(1,140);c.closePath();c.clip();
    rect(0,0,L,184,'#92868a');
    for(let y=75;y<183;y+=21)for(let x=2;x<111;x+=23){
      rect(x,y,22.5,20.5,(x+y)%3===0?'#ac9c97':'#a69796');
      rect(x+1,y,21,1,'#ffffff18');
    }
    // La sombra de la cubierta se funde con el pasillo que rodea el edificio.
    const shade=c.createLinearGradient(0,0,40,0);
    shade.addColorStop(0,'#544c57c9');shade.addColorStop(.7,'#423d4980');shade.addColorStop(1,'#423d4900');
    rect(0,0,40,184,shade);
    const fade=c.createLinearGradient(0,102,0,136);
    fade.addColorStop(0,'#0000');fade.addColorStop(1,'#000');
    c.globalCompositeOperation='destination-out';
    rect(0,102,28,53,fade);
    c.restore();
    c.save();c.transform(1,k,0,1,0,0);
    // Sombra y borde amarillo del andador.
    c.beginPath();c.moveTo(0,0);c.lineTo(L,0);
    c.lineTo(L,93);c.lineTo(70,105);c.lineTo(0,118);c.closePath();c.save();c.clip();
    rect(0,B,114,29,'#41374b55');
    rect(0,B,114,24,'#746575');rect(0,B+18,114,5,'#b97231');
    rect(0,B+18,114,3,'#ffc15b');rect(0,B+18,114,1,'#ffe096');
    for(let x=0;x<L;x+=14){
      rect(x,B,14,18,'#8d8993');rect(x,B,13,17,'#b9b2ae');
      rect(x,B+16,13,1,'#d1cac0');rect(x,B+2,2,12,'#ffffff13');
    }
    rect(0,B,114,4,'#302a4648');rect(0,B,114,1,'#41394b9a');
    // Rampa en el remate de la banqueta.
    polygon('#88634e',69,B+14,86,B+14,78,B+27,61,B+27);
    polygon('#ffbd58',69,B+14,86,B+14,78,B+26,61,B+26);
    polygon('#c1b6ad',70,B+14,85,B+14,77,B+26,62,B+26);
    c.restore();
    // Muro blanco, zócalo azul grisáceo y cancelería de malla metálica.
    rect(0,0,L,B,'#574e55');rect(1,0,L-2,B-1,'#ebe5d9');
    rect(1,50,L-2,25,'#576982');rect(1,51,L-2,21,'#697d92');
    rect(1,73,L-2,2,'#46536e');rect(1,1,3,72,'#776c7d4a');
    for(const x of [12,61,87]){
      rect(x,61,2,1,'#8e9bab');rect(x+3,62,1,1,'#536683');
    }
    function grille(x,w,h){
      rect(x,12,w,h+1,'#a59a95');rect(x,12,w-1,h,'#fff8e6');
      rect(x+1,13,w-3,h-2,'#475367');
      for(let j=0;j<h-3;j+=2)rect(x+1,14+j,w-3,.5,'#98a4b1');
      for(let u=2;u<w-2;u+=2)rect(x+u,13,.5,h-2,'#a4abae');
      for(let u=2;u<w-2;u+=6)rect(x+u,13,1,h-2,'#ebe5d8');
      rect(x+1,14,w-3,2,'#2c263c52');
    }
    grille(7,36,36);grille(44,54,36);grille(99,14,63);
    rect(100,36,11,1,'#ede3d0');rect(100,55,11,1,'#ede3d0');
    rect(99,46,4,2,'#493f44');rect(99,46,3,1,'#ffe9bf');
    // Pizarra y cartel navideño contiguos al cuadro.
    rect(22,22,16,25,'#9b969e');rect(22,21,15,24,'#faf8ef');
    rect(37,21,12,24,'#961839');rect(38,22,10,22,'#25283b');
    for(const [x,y] of [[40,25],[45,30],[40,35],[45,40]]){
      rect(x-1,y,3,3,'#26b497');rect(x,y-1,1,4,'#ffc65d');rect(x-1,y+1,3,1,'#fff1b5');
    }
    // Alero continuo y luminarias bajo el voladizo.
    rect(0,1,L,12,'#4b364327');rect(0,1,L,7,'#44334340');
    rect(-1,-5,L+2,9,'#7a7073');rect(-1,-4,L+2,7,'#cebbac');
    rect(-1,-4,L+2,4,'#fff4df');rect(-1,-4,L+2,1,'#fff');
    rect(-1,-1,L+2,1,'#f2dfcb');
    for(const x of [9,56,96]){
      rect(x,6,9,3,'#8b8080');rect(x,6,8,2,'#fff6d5');rect(x,6,8,1,'#fff');
    }
    // Cada mueble comparte la línea de tierra. La parte de atrás toca el muro.
    function cabinet(x,w,d,h,side,front,top){
      const y=B-h, depth=d*(k+.48),f=x-d;
      polygon('#322a445e',x,B,x+w,B,f+w,B+depth+3,f-2,B+depth+3);
      c.save();c.translate(f+w,y+depth);c.transform(1,-k-.48,0,1,0,0);
      side(d,h);c.restore();
      c.save();c.translate(f,y+depth);front(w,h);c.restore();
      c.save();c.translate(x,y);c.transform(1,0,-1,k+.48,0,0);top(w,d);c.restore();
    }
    cabinet(15,22,13,55,(d,h)=>{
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
    cabinet(39,24,12,22,(d,h)=>{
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
    c.restore();
    // Remate de la cubierta del vestíbulo, sobre el ventanal circular original.
    polygon('#947e7a',27,182,27,169,72,148,L+1,169,L+1,182,72,162);
    polygon('#e9d4c1',28,180,28,169,72,149,L,169,L,180,72,161);
    polygon('#fff0d5',28,171,72,150,L,171,L,173,72,152,28,173);
    polygon('#fff4dc',30,179,72,159,L-1,179,L-1,180,72,160,30,180);
    return bmp;
  }
  function facade(ctx,view){
    if(view.right<959||view.left>1083||view.bottom<686||view.viewportTop>924)return;
    if(!hall)hall=makeFacade();
    ctx.drawImage(hall,wall.x-4,wall.y-45,124,238);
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
      const phase=Math.floor(time*3)%4;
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
  root.PatioDetalles={collect,draw,wall,frontage,facade};
})(globalThis);
