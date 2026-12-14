/* Dirección. Tile coordinates are the artist's 2x grid. The same grid defines
   the walkable floor and objects, so movement stays independent of zoom. */
(function(root,build) {
  const api=build();
  if(typeof module==='object' && module.exports)module.exports=api;
  else root.SchoolDireccion=api;
})(globalThis,function(){
  'use strict';
  const names={juntas:'Sala de juntas',direccion:'Oficina de dirección'};
  const has=room=>room==='juntas'||room==='direccion';
  const point=(x,y)=>({x:288+2*x,y:316+2*y});
  const staff={recepcion:{...point(308,57),facing:'down'},director:{...point(124,44),facing:'down'}};
  // Última posición transitable en el lado de la explanada, antes del muro.
  const door={id:'dir-entrada',x:811,y:886,label:'Entrar a dirección'};
  function byDoor(p,third,sixth){
    // La franja izquierda queda libre para hablar con el director.
    const dx=Math.abs(p.x-door.x),dy=door.y-p.y;
    if(dy < -7 || Math.hypot(dx/31,dy/46)>=1)return false;
    // The editor allows moving the classroom to the same building. Use
    // adjacent halves of the doorway if that happens.
    return ![third,sixth].some(c=>Math.hypot(c.x-door.x,c.y-door.y)<34&&p.x<door.x-8);
  }
  const furniture={
    juntas:[[2,0,47,38],[174,0,104,20],[222,0,27,29],[279,0,71,36],
      [65,56,165,80],[282,66,66,24],[301,52,14,18],[319,165,32,43],[0,179,28,28]],
    direccion:[[0,0,34,66],[47,0,37,17],[179,0,170,24],[232,0,49,34],
      [67,51,107,27],[117,39,14,15],[69,84,104,22],[200,115,74,39],[297,40,43,66],
      [5,167,31,41],[311,177,30,31]]
  };
  function canStand(room,wx,wy,radius=7){
    const x=(wx-288)/2,y=(wy-316)/2,r=radius/2;
    if(x<r||x>352-r||y<r||y>208-r)return false;
    return !furniture[room].some(([l,t,w,h])=>x>l-r&&x<l+w+r&&y>t-r&&y<t+h+r);
  }
  const at=(id,x,y,label,reach,tip)=>({id:'dir-'+id,...point(x,y),label,reach,tip});
  const targets={
    juntas:[
      at('patio',176,205,'Salir al patio',65),
      at('oficina',2,148,'Entrar a la oficina',78),
      at('arbol',235,17,'Ver el pinito',68,'¡Felices fiestas! En la explanada hay otro pino junto al escenario.'),
      at('recepcion',308,76,'Saludar en recepción',89,'¡Hola! La oficina del director queda a la izquierda de la sala.'),
      at('junta',147,96,'Ver la mesa de juntas',103,'Aquí se reúnen los maestros para planear las actividades de la escuela.')
    ],
    direccion:[
      at('volver',348,148,'Volver a la sala',78),
      at('trofeos',314,82,'Mirar los trofeos',84,'Cada trofeo cuenta una historia de esfuerzo en nuestra escuela. ¡Hasta hay uno de salto de cuerda!'),
      at('mapa',286,12,'Ver el mapa de México',72,'¿Puedes encontrar Tamaulipas en el mapa de México? Busca el golfo y sigue la costa hacia el norte.'),
      at('maqueta',250,25,'Ver la maqueta',64,'¡Una escuela en miniatura! ¿Puedes reconocer tu salón?'),
      at('director',124,60,'Saludar al director',115,'¡Bienvenido a dirección! Para volver al patio, sal por la puerta de vidrio y cruza la sala de juntas.')
    ]
  };
  const routes={
    'dir-entrada':['juntas',point(176,162),'up','La oficina está a la izquierda. Para salir, vuelve a la puerta de abajo.'],
    'dir-oficina':['direccion',point(298,148),'left'],
    'dir-volver':['juntas',point(49,148),'right'],
    'dir-patio':['outside',{x:door.x,y:door.y-22},'up']
  };
  function nearby(state){
    const p=state.player;
    return targets[state.scene].find(t=>Math.hypot(t.x-p.x,t.y-p.y)<t.reach)||null;
  }
  function interact(state,target){
    if(target.tip){state.events.push({type:'toast',text:target.tip});return;}
    const [scene,position,facing,hint]=routes[target.id];
    Object.assign(state.player,position,{facing,walking:false});
    state.scene=scene;state.events.push({type:'transition'});
    if(hint)state.events.push({type:'toast',text:hint});
  }
  function objective(state){
    return state.scene==='juntas'?'← Oficina del director    ·    Patio ↓':'Mira los trofeos o sal por la derecha';
  }
  function scale(w,h,head,normal){
    // Show the whole meeting table on medium screens. Track on phones.
    const available=Math.max(h-head,120);
    return Math.min(normal,Math.max(Math.min(w/760,available/630),
      Math.min(1.15,w/306,available/320),w/1280,available/800));
  }
  function camera(p,w,h,head,z){
    const clamp=(value,min,max)=>min>max?(min+max)/2:Math.max(min,Math.min(max,value));
    const dx=w/(2*z),dy=(h-head)/(2*z);
    return {x:clamp(p.x,254+dx,1026-dx),
      y:clamp(p.y-Math.min(54,dy*.25),140+dy,764-dy)-head/(2*z)};
  }

  // Scene backgrounds and furniture are compiled once, only on first visit.
  const cache=new Map(), ink='#242438',dark='#37354a',cream='#fff4ce',wood='#683e3d',gold='#e69841';
  let c;
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
  function line(x,y,u,v,color){
    const n=Math.max(Math.abs(u-x),Math.abs(v-y),1);
    for(let i=0;i<=n;i++)rect(x+(u-x)*i/n,y+(v-y)*i/n,1,1,color);
  }
  function soft(x,y,w,h,color){rect(x+1,y,w-2,h,color);rect(x,y+1,w,h-2,color);}
  function box(x,y,w,h,color,edge=ink){
    soft(x,y,w,h,edge);rect(x+1,y+1,w-2,h-2,color);
  }
  function disk(x,y,r,color,ry=r){
    for(let i=-ry;i<=ry;i++){const w=Math.round(r*Math.sqrt(1-i*i/(ry*ry)));rect(x-w,y+i,w*2+1,1,color);}
  }
  function label(g,t,x,y,w,co=cream,size=12){
    g.save();g.textAlign='center';g.textBaseline='middle';g.font='bold '+size+'px Trebuchet MS, sans-serif';
    g.fillStyle=ink;g.fillText(t,x+1,y+1,w);g.fillStyle=co;g.fillText(t,x,y,w);g.restore();
  }
  function shadow(x,y,w,h){
    soft(x+2,y+3,w,h,'#22213e3d');soft(x+1,y+2,w,h,'#24203942');
  }
  function highlight(x,y,w,color='#ffffff60'){rect(x,y,w,1,color);}
  function plank(x,y,w,h,co=wood,hi='#b0734c'){
    box(x,y,w,h,co);highlight(x+2,y+1,w-4,hi);rect(x+w-2,y+2,1,h-3,'#1a172a5c');
    for(let i=3;i<h-1;i+=4)rect(x+2,y+i,w-4,1,'#00000010');
  }
  function plant(x,y,large=false){
    disk(x+2,y,9,'#24213966',3);box(x-6,y-10,12,11,'#bf6343');
    rect(x-4,y-8,2,7,'#f49d56');box(x-8,y-12,16,5,'#e08a4b');highlight(x-6,y-11,9);
    for(const [dx,dy] of [[-5,-6],[5,-8],[-8,-3],[8,-3],[0,-10],[0,-4]]){
      const top=y-8+dy*(large?2:1);
      line(x,y-11,x+dx,top,'#164944');disk(x+dx,top,4,'#1b4d48',5);
      disk(x+dx,top-1,3,dx<0?'#66aa4a':'#42964a',4);
      rect(x+dx-1,top-4,2,4,'#abd75a');
    }
  }
  function shell(office){
    rect(-144,-158,640,400,'#152835');
    for(let i=-130;i<500;i+=16)for(let j=-148;j<246;j+=16)rect(i,j,1,1,'#233c4b');
    soft(-12,-78,376,307,'#0f1c2b');box(-10,-80,372,305,'#28364c');
    // Floor, baseboard and cutaway walls.
    rect(0,0,352,208,'#5d6a78');
    for(let y=0;y<13;y++)for(let x=0;x<22;x++){
      const X=x*16,Y=y*16,light=(x+y)%2,seed=(x*17+y*23+x*y)%5;
      const palette=office?['#72969e','#739aa1','#769ba3','#7398a0','#7499a2']:
        light?['#e8dec9','#e6dbc9','#e1dac9','#e7dcc6','#e5dccb']:['#7295a9','#6c8ea5','#7091ab','#7493a9','#7293ac'];
      rect(X,Y,16,16,palette[seed]);highlight(X+1,Y,15,'#ffffff30');rect(X,Y,1,16,'#ffffff1d');
      rect(X+15,Y,1,16,'#2129402f');highlight(X,Y+15,16,'#2129402c');
      if(office){line(X+2,Y+seed+6,X+8,Y+seed+2,'#dfede91d');line(X+6,Y+13,X+14,Y+9,'#273f4b13');}
    }
    for(let k=0;k<6;k++){
      rect(0,0,352,4+4*k,'#2421390e');rect(0,0,k*2,208,'#17283d10');rect(352-k*2,0,k*2,208,'#1023360b');
    }
    rect(0,-70,352,68,office?'#e5dfd9':'#fff1d2');
    rect(0,-25,352,24,office?'#c7bbb8':'#e4c9ab');
    for(let x=0;x<352;x+=16)rect(x,-24,1,21,'#57435322');
    rect(0,-25,352,1,'#ab8a72');rect(0,-24,352,1,'#fff3dd');rect(0,-4,352,4,'#414258');
    for(let i=0;i<5;i++)rect(0,-70,352,i*2+1,'#9c796810');
    for(const x of [-9,352]){
      rect(x,-74,9,286,'#c0a383');rect(x+3,-71,3,279,'#f6d5a9');
      rect(x===352?352:-1,-71,1,279,'#725957');
    }
    plank(-9,-79,370,9,'#b69776','#ffe3ad');
    for(const x of [-9,office?353:201]){
      const w=office?370:(x<0?160:160);
      if(office&&x>0)break;
      plank(x,208,w,13,'#675362','#957569');plank(x,206,w,6,'#ccab89','#ffdea7');
    }
    if(!office){
      plank(151,208,50,13,'#cd9150','#ffe4a3');
      for(const x of [151,196])plank(x,204,5,17,'#b48f72','#ffdba5');
      box(151,185,50,19,'#20515a','#164348');rect(154,187,44,1,'#e8b359');rect(154,201,44,1,'#e8b359');
    }
    // Warm light from the window. Repeat the frame shadows in the tiles.
    const beams=office?[[74,22],[100,6],[110,29],[144,21]]:[[167,14],[184,10],[200,17]];
    for(const [sx,w] of beams)for(let y=0;y<160;y++){
      rect(sx-y*.28,y,w,1,'rgba(255,239,176,'+(.23-y*.00143)+')');
    }
    // Narrow glass wall between the rooms.
    const x=office?340:-5;
    box(x,101,17,61,'#94a6b0');
    for(const dy of [103,131]){
      rect(x+2,dy,13,26,'#315470');rect(x+3,dy+1,11,24,'#6bb3c2');
      for(let i=0;i<4;i++)line(x+4,dy+10+i,x+13,dy+1+i,'#c5e7e5');
    }
    rect(x+1,130,15,1,'#f5e6c7');rect(x+(office?1:13),117,3,12,ink);
    rect(x-1,160,19,3,ink);rect(x-1,161,19,1,cream);
    const sx=office?289:14;box(sx,134,49,14,'#235660');highlight(sx+1,135,47,'#98b5a7');
  }
  function doorWC(x,sex){
    box(x,-51,28,52,'#a89c99','#695753');rect(x+2,-49,24,47,'#f6e9d1');
    for(let i=4;i<26;i+=4)rect(x+i,-48,1,46,'#e7d2b5');
    rect(x+3,-44,21,2,'#f8f1e3');rect(x+3,-8,21,2,'#f8f1e3');
    disk(x+22,-20,2,'#73513c');rect(x+21,-21,2,2,'#ffc570');
    rect(x+9,-37,10,12,'#334869');rect(x+13,-35,2,2,cream);rect(x+12,-32,4,4,cream);
    if(sex)rect(x+11,-29,6,2,cream);
    rect(x+12,-28,1,2,cream);rect(x+15,-28,1,2,cream);
  }
  function photo(x,y){
    box(x,y,28,19,wood);rect(x+2,y+2,24,15,'#f4e4bc');rect(x+3,y+3,22,12,'#3d6580');
    for(let i=5;i<=23;i+=4){rect(x+i,y+9,3,5,i===13?'#e76652':'#ebe0bc');disk(x+i+1,y+7,2,ink);rect(x+i,y+7,3,2,'#de9569');}
  }
  function ac(x){
    box(x,-67,57,13,'#f7f3e3','#8e8e96');rect(x+4,-59,49,4,'#787989');highlight(x+5,-57,46,'#4a566b');rect(x+50,-64,3,1,'#40bfa8');
  }
  function grayChair(x,y,red=false,back=false){
    const body=red?'#923552':'#686676',high=red?'#d76967':'#a6a099';
    shadow(x-8,y-7,17,8);
    for(const a of [x-8,x+6]){rect(a,y-12,2,12,ink);rect(a,y-3,2,1,'#706b71');}
    rect(x-7,y-1,14,2,ink);
    if(!back)plank(x-9,y-23,18,14,body,high);
    box(x-10,y-13,20,8,body);highlight(x-8,y-12,15,high);
    if(back){plank(x-9,y-18,18,14,body,high);highlight(x-6,y-15,11,'#ffffff20');}
  }
  function table(x,y,w,h,color='#353543',shine='#777480'){
    shadow(x,y,w,h);
    for(const dx of [2,w-6]){
      rect(x+dx,y,4,h,ink);rect(x+dx+1,y,1,h,'#4d4c5e');
      rect(x+dx,y+h-4,4,2,'#1e2030');
    }
    box(x-1,y-13,w+2,h+5,ink);box(x-1,y-13,w+2,h+2,color);
    highlight(x+1,y-12,w-2,shine);rect(x,y-11,1,h-2,shine);
    highlight(x+1,y+h-11,w-2,'#17122268');highlight(x+2,y+h-9,w-4,'#ffffff26');
    for(let i=0;i<6;i++)rect(x+2+i,y-11+i,w-5-i*2,1,'#ffffff06');
  }
  function papers(x,y){
    rect(x+1,y+2,15,10,'#1a1c2c60');rect(x+1,y+1,14,10,'#bb9471');rect(x,y,13,10,'#fff1cc');
    for(let j=2;j<=7;j+=2)rect(x+2,y+j,j===6?5:9,1,'#a69d86');
    rect(x+10,y,2,4,'#cd5342');
  }
  function computer(x,y){
    rect(x-7,y-3,14,3,'#515560');rect(x-3,y-7,6,6,ink);
    box(x-12,y-22,25,17,'#333443');rect(x-10,y-20,21,12,'#376a89');rect(x-9,y-19,15,8,'#9ed8df');
    rect(x-7,y-17,9,1,'#f4f2d7');rect(x-7,y-15,6,1,'#5b88a4');rect(x+8,y-7,1,1,'#66dd8d');
    box(x-12,y+1,23,6,'#727180');for(let j=1;j<22;j+=3)rect(x-12+j,y+3,2,2,'#38344a');
  }
  function tree(x,y){
    disk(x,y,20,'#24304550',5);box(x-7,y-9,14,9,'#9f5843');
    const colors=['#e04355','#f9be48','#fff1d2','#3c8fc5'];
    for(let k=0;k<4;k++){
      const r=20-3*k,b=y-7-k*12;
      for(let l=0;l<23;l++){
        const w=Math.round((23-l)*r/23);
        rect(x-w,b-l,w*2+1,1,l<4?'#13504c':l<10?'#147364':'#43a56a');
        if(l%3===0){rect(x-w,b-l,3,1,'#96c567');rect(x+w-1,b-l,2,1,'#216757');}
      }
      for(let i=-r+3;i<r-2;i++)rect(x+i,b-6+i*.2,1,1,'#ffe088');
      for(let j=0;j<4;j++){
        const u=x-r+5+Math.round(j*(2*r-10)/3),v=b-4-(j+k)%2*5;
        disk(u,v,2,colors[(j+k)%4]);rect(u-1,v-1,1,1,'#fff7de');
      }
    }
    star(x,y-66);
  }
  function star(x,y){
    for(const [j,a] of [0,0,1,2,5,4,2,3,3].entries())rect(x-a,y-5+j,a*2+1,1,j>5?'#e6a13e':'#ffdc62');
    rect(x-1,y-3,2,4,'#fff8c9');rect(x-3,y-1,6,1,'#fff8c9');
  }
  function hall(){
    shell(false);
    // Archives, lavatories, coffee counter, fridge, and lit tree.
    shadow(3,0,43,34);plank(3,-19,42,52,'#9e826c','#ede5bc');
    for(let j=0;j<3;j++)for(let i=0;i<2;i++){
      const x=4+i*20,y=-14+15*j;box(x,y,20,15,'#c1b498','#705e58');rect(x+6,y+4,8,3,'#f3eacb');rect(x+7,y+8,6,1,wood);
    }
    papers(7,-23);plant(35,-16);
    doorWC(64,false);doorWC(133,true);photo(20,-50);photo(98,-42);
    table(174,2,24,15,'#734539');box(173,-17,24,14,'#998e85');rect(175,-15,16,9,'#313346');rect(193,-14,2,6,'#ded7cd');
    ac(182);
    shadow(200,0,25,20);box(199,-37,25,56,'#777681');rect(200,-36,21,54,'#a9a1a0');
    highlight(201,-36,18,'#f7e9d4');rect(200,-20,22,2,dark);rect(202,-34,5,6,'#e8d157');rect(217,-16,2,13,dark);
    table(246,3,33,16,'#ccc3b7','#f7eccf');papers(253,-8);
    tree(237,22);
    plank(282,-42,25,68,'#472d36');box(285,-38,19,53,'#2c3844');rect(289,-35,2,44,gold);
    rect(298,-34,2,43,'#f0b563');plank(282,15,26,12);
    plank(309,-38,42,49);plank(311,-35,38,22,'#332836');
    for(let j=0;j<7;j++)rect(314+j*4,-27+j%3,3,11,['#559ba0','#e5ad57','#e2e2c5','#b3524e'][j%4]);
    plank(309,-15,42,5);
    // Chairs overlap the tabletop at the front and back to suggest depth.
    for(const x of [99,132,165,198])grayChair(x,72);
    grayChair(76,95);grayChair(218,95);
    table(86,69,122,54,'#363641','#726f76');
    papers(92,76);papers(160,89);papers(174,88);
    for(const x of [111,186]){disk(x,66,3,'#d5985d');disk(x,65,2,'#fff4c9');}
    // School notebook and a blue pencil on the meeting table.
    box(123,71,21,16,'#d7e7df','#304869');rect(125,72,8,13,'#fdf1c6');
    rect(134,72,9,13,'#ffecbf');for(let i=0;i<4;i++)rect(135,75+i*2,6,1,'#b9b6aa');
    line(119,79,121,70,'#4caeba');rect(121,69,1,1,cream);
    for(const x of [99,132,165,198])grayChair(x,133,false,true);
    plant(13,201,true);plant(335,200,true);
  }
  function blinds(x,w){
    box(x,-62,w,50,'#b5e8ea','#bcb3b5');rect(x+1,-61,w-2,47,'#fbf6d9');
    for(let i=3;i<w-6;i+=5){
      rect(x+i,-60,4,43,'#7398bd');rect(x+i+3,-60,2,43,'#557aa7');
      rect(x+i,-60,1,42,'#99bada');rect(x+i+1,-17,2,1,'#3d6792');
    }
    box(x-2,-64,w+4,5,'#426287','#355177');
  }
  function trophy(x,y,co,high){
    rect(x-5,y-3,11,4,ink);rect(x-4,y-2,9,2,'#b7874b');rect(x-2,y-1,5,1,cream);
    rect(x-2,y-11,5,8,ink);rect(x-1,y-11,3,8,co);rect(x-1,y-10,1,6,'#ffefba');
    const top=y-(high?19:16);
    box(x-7,top+1,15,5,co,'#ad713a');rect(x-6,top+2,13,3,wood);
    for(let k=0;k<7;k++){
      const w=4-Math.max(k-3,0);rect(x-w,top+k,2*w+1,1,'#aa642d');
      rect(x-w+1,top+k,2*w-1,1,'#fcb63d');
      if(k<5)rect(x-w+1,top+k,2,1,'#fff4b1');
    }
    rect(x-5,top,11,2,'#ffe876');
  }
  function shelf(x,y,w){
    shadow(x,y-9,w,10);plank(x,y-62,w,62);rect(x+3,y-59,w-6,56,'#3a2732');
    const L=['#cb514d','#ea9e45','#409d9b','#5685bf','#eee7c2'];
    for(let j=0;j<3;j++){
      const v=y-j*18-3;
      for(let k=0;k<w-12;k+=4){
        const h=10+Math.floor(k*3.5+j*1.8)%6;
        if(k>w*.55&&j!==1)continue;
        rect(x+5+k,v-h,3,h,L[(j+k)%5]);rect(x+5+k,v-h+1,2,1,'#f5dac0');
      }
      if(j===2)trophy(x+w-11,v-1,gold,false);
      if(!j)box(x+w-17,v-11,13,10,'#99684a');
      plank(x+1,v-1,w-2,4);
    }
  }
  function mapOfMexico(){
    box(234,-52,76,46,'#8ac9de','#99755b');rect(236,-50,72,42,'#5094c0');
    const rows=[
      [3,32],[4,33],[6,35],[8,36],[9,39],[13,40],[15,39],[16,41],
      [18,41],[19,42],[20,42],[22,41],[23,42],[25,42],[27,43],[25,44],
      [25,46],[27,47],[28,49],[31,51],[33,56],[35,59],[39,60],[44,59],[48,57],[53,57]
    ];
    rows.forEach(([a,b],i)=>{
      rect(239+a,i-45,b-a,1,i<9?'#e4ba7c':i<16?'#d59772':'#e4c98b');
      if(i<17)rect(239+Math.round(i*.64),i-45,i===10?1:3,1,'#e6c993');
      if(i>=14&&i<=22)rect(239+58-(i-14)*.7,i-45,8,1,'#e9c686');
    });
    disk(274,-40,2,'#ca4d46');rect(274,-40,1,1,cream);
    for(let i=0;i<3;i++)rect(287,-47+i*2,14-i,1,'#c9e5e5');
  }
  function office(){
    shell(true);blinds(66,107);blinds(182,45);mapOfMexico();
    // Office printer with open gray paper tray, small display and feed.
    shadow(1,38,33,23);plank(1,13,33,48,'#beb7a5','#f9ebcd');
    box(5,41,24,17,'#e1d7bf','#85766b');rect(12,44,10,2,'#67585b');
    rect(4,25,25,13,'#473d40');rect(5,35,19,3,'#fff1cd');
    box(0,11,35,15,'#d4ccb9');rect(3,14,27,5,'#454350');
    rect(4,21,8,2,'#3f9b9f');rect(23,21,3,2,'#68a450');rect(28,21,3,2,'#c35c39');
    photo(16,-41);ac(270);
    // A worn burgundy rug under the director's desk.
    for(let i=0;i<93;i+=5)rect(68,22+i,114,3,'#edca92');
    soft(70,19,110,96,'#783d4a');soft(72,21,106,92,'#da9e6b');
    soft(73,22,104,90,'#8f4250');soft(76,25,98,84,'#dba271');
    soft(77,26,96,82,'#974857');
    for(const x of [74,175])for(let i=0;i<85;i+=7)disk(x,24+i,1,'#ffc972');
    for(let x=83;x<176;x+=10)for(let y=31;y<107;y+=10){
      line(x-2,y,x,y-2,'#aa5860');line(x,y-2,x+2,y,'#aa5860');
      line(x-2,y,x,y+2,'#aa5860');line(x,y+2,x+2,y,'#aa5860');
    }
    shelf(177,17,52);shelf(307,14,43);plant(61,15,true);
    // Globe and tricolour flag.
    rect(199,-51,12,3,wood);rect(204,-60,2,9,gold);disk(205,-61,9,'#71503d');
    disk(205,-61,8,'#5da4c8');disk(203,-64,4,'#88bb66');disk(208,-59,3,'#b8c96e');
    rect(189,-67,1,19,cream);rect(181,-66,3,7,'#169d73');rect(184,-66,3,7,cream);rect(187,-66,3,7,'#d64e54');
    // School model with four bright buildings.
    table(232,9,49,22,'#b5aa90','#f5e9cd');
    for(const [x,y,w,col] of [[234,-6,23,'#e8bb37'],[259,-5,18,'#4e9b4f'],[248,3,11,'#3eabc3'],[264,4,12,'#ed7232']]){
      rect(x,y,w,9,col);rect(x+2,y+3,4,5,dark);rect(x-1,y-2,w+2,3,'#fff6dc');
    }
    for(let i=0;i<3;i++)grayChair(84+i*36,105,true,true);
    // Side table and its guests.
    grayChair(234,119,true);table(203,121,67,22,'#918779','#d3c4b0');papers(249,116);
    disk(218,115,6,'#46955a');disk(213,113,4,'#81bd5b');disk(221,111,5,'#9dcc5b');
    grayChair(234,153,true,true);
    // Trophies along the right wall and a green patinated sculpture.
    c.save();c.translate(-7,-4);table(302,44,46,64);
    for(let k=0;k<3;k++){
      trophy(310+14*k,49,k===1?'#bf3f4c':'#e5a940',true);
      trophy(338-k*12,90,k%2?'#5684c8':'#bd4034',false);
    }
    plank(307,63,18,7);disk(316,61,7,'#174647',4);rect(312,46,7,16,'#1a494b');
    disk(315,44,4,'#225f56');line(314,51,307,44,'#2e7565');line(318,51,324,42,'#2e7565');
    line(313,48,313,58,'#3f8872');rect(314,42,2,2,'#70ac82');
    trophy(337,68,gold,true);c.restore();plant(20,202,true);plant(327,200,true);
  }
  function furnitureFront(office){
    if(office){
      table(73,54,100,20,'#754239','#cb8452');papers(84,46);computer(151,47);
      box(108,45,8,10,'#c74445');rect(109,47,6,2,'#fec167');rect(112,42,1,6,cream);
    }else{
      table(283,67,63,21);computer(328,61);papers(288,63);
    }
  }
  function buildLayer(isOffice,front){
    const canvas=document.createElement('canvas');
    canvas.width=front?352:640;canvas.height=front?96:400;
    c=canvas.getContext('2d',{alpha:front});
    if(!front){c.translate(144,158);if(isOffice)office();else hall();}
    else furnitureFront(isOffice);
    c=null;return canvas;
  }
  function layers(scene){
    if(!cache.has(scene)){
      const b=scene==='direccion';
      cache.set(scene,{background:buildLayer(b,false),front:buildLayer(b,true)});
    }
    return cache.get(scene);
  }
  const bladeFrames=[];
  function fan(ctx,x,y,t){
    const index=Math.floor(t*8)%12;
    if(!bladeFrames[index]){
      const f=document.createElement('canvas');
      f.width=46;f.height=24;c=f.getContext('2d');
      blades(23,12,index*Math.PI/24);bladeFrames[index]=f;c=null;
    }
    ctx.drawImage(bladeFrames[index],x-23,y-12);
  }
  function blades(x,y,t){
    // Pixel-stepped blades. Table lights and fan motion stop in reduced motion mode.
    for(let k=0;k<4;k++){
      const dx=Math.cos(t+k*Math.PI/2),dy=Math.sin(t+k*Math.PI/2);
      for(let i=3;i<20;i++){
        const a=Math.round(x+dx*i),b=Math.round(y+dy*i*.45);
        rect(a-2,b-1,5,3,ink);rect(a-1,b-1,3,2,'#9d6242');
      }
    }
    disk(x,y,5,'#804b36',3);disk(x,y,4,'#f0bb67',2);disk(x,y+2,3,'#fff2b8',2);rect(x-2,y+2,4,1,'#fff');
  }
  function paint(ctx,state,time,reduced){
    const office=state.scene==='direccion';
    ctx.drawImage(layers(state.scene).background,0,0,1280,800);
    ctx.save();ctx.translate(288,316);ctx.scale(2,2);c=ctx;
    const t=reduced ? 0.3 : time*1.8;
    if(office)fan(ctx,126,-64,t);
    else{
      fan(ctx,87,-59,t);fan(ctx,269,-59,t+.35);c=ctx;
      for(let i=0;i<13;i++){
        const offset=i%2===0?-1:1;
        const x=237+offset*((i%5)*2+3)*Math.min(1,(i+3)/9),y=-26+3*i;
        const p=Math.sin(t*1.8+i*2.3)*.5+.5;
        ctx.globalAlpha=.2+p*.8;
        rect(x-1,y,3,1,cream);rect(x,y-1,1,3,'#ffeb69');
      }
      ctx.globalAlpha=1;
    }
    c=null;ctx.restore();
    if(!office)label(ctx,'PATIO ↓',640,706,76,'#fff4be',14);
    label(ctx,office?'SALA →':'← DIRECCIÓN',office?915:365,599,88,cream,12);
  }
  function foreground(ctx,state){
    // Staff stand behind a counter. The player can walk behind or in front.
    const p=state.player;
    const nearDesk=state.scene==='juntas'? p.x>842&&p.y>394&&p.y<448 :
      p.x>423&&p.x<643&&p.y>365&&p.y<418;
    if(nearDesk)ctx.globalAlpha=.65;
    ctx.drawImage(layers(state.scene).front,288,316,704,192);
    ctx.globalAlpha=1;
  }
  function entry(ctx,time,reduced){
    ctx.save();ctx.translate(door.x,door.y);ctx.scale(2,2);c=ctx;
    // Acceso retranqueado: desde la explanada se alcanza a ver el piso
    // a cuadros de la sala entre las dos hojas de vidrio.
    soft(-15,1,32,17,'#3a204842');
    box(-15,-2,30,19,'#ef984d','#683d36');
    rect(-13,-1,26,16,'#fff2cb');
    rect(-11,0,22,15,'#172837');
    for(let row=0;row<4;row++)for(let col=0;col<6;col++)
      rect(-6+2*col,6+row*2,2,2,(row+col)%2?'#55758c':'#d5e2df');
    for(const x of [-11,5]){
      box(x,0,6,15,'#2775a1','#162f4c');
      rect(x+1,1,4,8,'#65bddc');rect(x+1,1,4,1,'#bcebf5');
      line(x+1,6,x+4,3,'#98dceb');rect(x+1,9,4,1,'#18446b');
      rect(x<0?x+4:x+1,8,1,3,'#ffcb58');
    }
    rect(-12,-2,24,2,'#ffe8ba');rect(-12,15,24,1,'#b06838');
    box(-17,12,34,5,'#a19c94','#534959');rect(-16,13,32,2,'#ebdfca');
    rect(-6,12,12,4,'#a53433');rect(-5,12,10,3,'#e15437');
    const y=reduced?2:2+Math.round(Math.sin(time*3));
    for(let j=0;j<5;j++)rect(-5+j,y+j,10-2*j,2,'#ffdb4e');
    rect(-4,y,8,1,'#fff6a8');
    c=null;ctx.restore();
  }
  return {names,has,door,staff,byDoor,canStand,nearby,interact,objective,scale,camera,paint,entry,foreground};
});
