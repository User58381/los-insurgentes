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
    function words(text,x,y,color,shadow){
      const font={A:[14,17,17,31,17,17,17],D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],
        F:[31,16,16,30,16,16,16],I:[14,4,4,4,4,4,14],L:[16,16,16,16,16,16,31],
        N:[17,25,25,21,19,19,17],R:[30,17,17,30,20,18,17],O:[14,17,17,17,17,17,14],
        T:[31,4,4,4,4,4,4],V:[17,17,17,17,17,10,4],Z:[31,1,2,4,8,16,31]};
      for(const phase of [1,0]){
        let left=x;
        for(const letter of text){
          if(letter===' '){left+=3;continue;}
          font[letter].forEach((row,j)=>{
            for(let i=0;i<5;i++)if(row&(16>>i))
              box(left+i,y+j+phase,1,1,phase?shadow:color);
          });
          left+=6;
        }
      }
    }
    paint({box,line,slab,panel,spot,bar,stamp,words});
    return image;
  }

  // Frente de la cooperativa. Nevera horizontal con dos tapas correderas.
  function waterStand({box,line,slab,panel,stamp}){
    slab(2,63,86,12,'#261a3066');
    for(const x of [8,40,50,82])box(x,67,4,7,'#2b2530');
    slab(6,2,40,70,navy);
    box(7,4,38,66,'#8a9bad'); box(7,4,35,66,'#dfe5e1');
    box(8,4,33,63,paper); box(8,3,35,2,'#fff');
    line(41,6,41,68,'#b1b5b7');
    box(9,7,31,40,'#144c98');
    for(const [y,h,color] of [[7,5,'#14b6ec'],[12,6,'#0da7e4'],[18,6,'#078fd6'],[24,6,'#157cc8']])box(9,y,31,h,color);
    stamp(13,9,['..........#.....','..........###...','..........#..##.','..........#...#.','...........##.#.','.............#..',
      '##..............','##......##......','##..............','##......##....##.....##','##......##....##.....##','##......##.....##...##.','##......##.....##...##.','######..##......##.##..','######..##.......###...'],{'#':'#ffffff'});
    line(11,27,37,27,'#81d9fb');
    for(const [x,y,w] of [[11,33,10],[23,39,4],[29,36,4],[35,34,4]]){
      const mid=x+(w>>1);
      box(mid-1,y-4,2,4,'#e4fcff');box(mid-2,y-4,4,1,'#91d7f6');
      slab(x,y,w,46-y,'#dcf7ff');box(x+1,y+1,1,44-y,'#fff');
    }
    box(11,38,10,5,'#078fd6');line(13,39,18,39,paper);
    box(31,48,8,3,'#ed4340');box(34,51,2,1,'#be3145');
    box(5,42,4,4,'#495566');box(6,42,2,2,'#a1adab');
    for(const y of [10,45,61])box(41,y,3,4,'#96a3af');
    line(9,54,40,54,'#dce1de');
    for(const y of [61,63,65])box(25,y,12,1,'#b1c3cf');
    slab(45,43,42,28,navy);box(46,47,40,22,'#3476a0');box(48,47,35,21,'#56c0df');
    for(let x=49;x<83;x++){
      const y=62+Math.round(2*Math.sin((x-43)*.22));
      box(x,y,1,68-y,'#b3eeff');
    }
    for(const [x,y] of [[55,55],[68,60],[78,54]]){
      line(x-3,y,x+3,y,paper);line(x,y-3,x,y+3,paper);
      line(x-2,y-2,x+2,y+2,paper);line(x+2,y-2,x-2,y+2,paper);
    }
    line(47,68,85,68,'#225981');
    panel(43,37,46,12,['#433141','#a87646','#f1ce94','#fff7cc']);
    for(const x of [46,66]){
      panel(x,38,20,8,ruby);box(x+3,40,13,2,'#b01b30');box(x+8,43,5,1,'#61233b');
    }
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

  function crystal({line,box},x,y) {
    for(const [u,v] of [[0,4],[4,0],[3,3],[-3,3]])
      line(x-u,y-v,x+u,y+v,'#b6e7ff');
    box(x-1,y-1,3,3,'#fff');
  }
  function house({box,line,slab,panel},x,y,w,color,trim) {
    const h=(w>>1)+2;
    box(x+1,y,w-2,h,color);box(x+w-5,y,4,h,trim);
    for(let i=0;i<=w;i+=3)box(x+i,y,2,2,'#bed3de');
    panel(x+(w>>1)-3,y+h-9,7,10,ruby);
    box(x+(w>>1)+1,y+h-4,1,1,gold[3]);
    for(const u of [x+2,x+w-8]) {
      panel(u,y+3,6,7,gold);box(u+3,y+3,1,7,'#bc532f');box(u,y+6,6,1,'#bc532f');
    }
    box(x+3,y-h+3,4,9,trim);box(x+2,y-h+3,6,2,paper);
    for(let i=0;i<h;i++){
      const u=x+(w>>1)-i,v=y-h+i;
      box(u,v,i*2+1,1,color);box(u,v,2,1,'#87d3fc');box(u+2*i-1,v,2,1,'#87d3fc');
    }
    line(x-1,y,x+(w>>1),y-h,paper,3);
    line(x+(w>>1),y-h,x+w+1,y,paper,3);
    for(let i=0;i<h-1;i+=4)for(let side of [-1,1])
      box(x+(w>>1)+i*side-1,y-h+i,2,2,i%8?ruby[2]:teal[2]);
    slab(x+(w>>1)-2,y-6,5,5,trim);
    box(x+(w>>1)-1,y-5,3,3,gold[3]);
  }
  function bow({stamp},x,y){
    stamp(x-6,y-5,['.RR.......RR.','RrrRR...RRrrR','RrryrRrRryrrR','RrRRryyrRRRrR','RrrrrRRrrrrrR','.RRRr..rRRRR.','...Rr..rR....','..Rr....rR...','..Rr....rR...','.Rr......rR..'],{R:'#b61533',r:'#fd4240',y:'#ffb152'});
  }
  function candy({stamp},x,y,red) {
    stamp(x-5,y-5,['...wwrr...','.rrwwrrrw.','.rrrwwrww.','wwrrrwrwww','wwwrrrwwww','wwwwrrrwww','wwwrwrrrww','.wwrwwrrr.','.wrrrwwrr.','...rrww...'],{w:'#fffcd9',r:red?'#ff6243':'#4bc2ea'});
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
  function stage(p) {
    const {box,panel,slab,line,words,spot}=p;
    // Las escaleras originales de la derecha quedan libres.
    slab(19,22,97,68,'#171830a0');
    panel(16,16,98,69,['#422337','#72203e','#171d39','#fcba61']);
    for(const [y,h,c] of [[33,9,'#1c2444'],[42,11,'#223054'],[53,15,'#28416d']])box(19,y,92,h,c);
    for(let i=0;i<49;i++)box(20+(i*29)%90,31+(i*13)%32,1,1,i%3?'#68acd1':paper);
    for(let x of [18,106])panel(x,17,6,66,ruby);
    for(let x=21;x<=108;x+=6)slab(x,16,3,3,x%4===1?'#f9fda1':'#ff9073');
    words('FELIZ NAVIDAD',28,23,'#ff9169','#8b122e');
    crystal(p,31,38);crystal(p,61,36);crystal(p,95,39);
    // Nieve, sombras y casitas de jengibre.
    box(23,68,83,14,'#78c7ec');
    for(let x=27;x<=103;x+=8)spot(x,68,6,2,'#c4ecff');
    house(p,41,57,20,'#be5a41','#7b3442');
    house(p,80,57,21,'#1d9f91','#184361');
    house(p,58,53,24,'#c85038','#672d45');
    for(let x=36;x<=102;x+=6)spot(x,69+Math.round(Math.sin(x*.2)),4,2,paper);
    // Sendero nevado con bastones de caramelo.
    for(let i=0;i<12;i++)box(66+Math.round(3*Math.sin(i/3))-(i>>1),70+i,6+i,1,'#dffaff');
    for(const x of [52,91]){
      line(x,64,x,76,paper,3);line(x-1,64,x-4,64,paper,3);
      for(let y=65;y<=75;y+=4)box(x-1,y,3,2,ruby[2]);
    }
    panel(18,82,94,8,['#66273a','#a02839','#c0403b','#ffc976']);
    // Tarima de madera.
    for(let i=0;i<7;i++){
      const y=90+6*i;
      box(25,y,85,6,'#864333');box(25,y,84,5,i%2?'#e3a456':'#f0b169');
      line(26,y,108,y,'#ffd896');
      for(let x=32+11*(i%3);x<107;x+=37)box(x,y,1,6,'#b17041');
      for(let j=0;j<3;j++)box(29+(17*i+27*j)%71,y+2,5,1,'#db9259');
    }
    panel(21,131,91,17,['#25162a','#5b1c33','#342239','#f8b657']);
    for(let i=0;i<7;i++)if(i%2)candy(p,33+i*12,139,i===3);else bow(p,33+i*12,139);
    panel(51,104,50,17,['#774329','#df985c','#ffefd1','#fffce3']);
    words('TEATRO',58,109,'#5e2d29','#ffc476');
    pine(p);
  }

  const outdoors=[
    {detalle:'teatro',x:176,top:725,y:875,w:117,h:151,paint:stage},
    {detalle:'agua',x:234,top:954,y:1029,w:90,h:76,paint:waterStand},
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
    }else if(a.detalle==='teatro'&&!reduced){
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
  root.PatioDetalles={collect,draw};
})(globalThis);
