// Piezas de dibujo del recreo. Todas las coordenadas del patio están en unidades del mapa.
(()=>{
  'use strict';
  const spots={
    outside:{id:'basket',x:312,y:169,label:'Tirar a la canasta'},
    pine:{id:'court',x:588,y:210,label:'Decorar el pino de todos'},
    classroom6b:{id:'diez',x:937,y:581,label:'¡Me queda una! · Cartas'},
    classroom:{id:'scoreboard',x:938,y:581,label:'Ver puntajes'},
    pizarron:{id:'scoreboard',x:516,y:210,label:'Ver puntajes'}
  };
  const palette=['#fff6ce','#ff5264','#39d4ff','#ffc633','#dc89ff','#66efab'];
  const ink='#133d40',paper='#fff6d1',gold='#ffc441';
  const rect=(c,x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(x,y,w,h);};
  function dot(c,x,y,r,f,ry=r){
    c.fillStyle=f;c.beginPath();c.ellipse(x,y,r,ry,0,0,Math.PI*2);c.fill();
  }
  function line(c,points,f,w=1,fill=false){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(fill){c.fillStyle=f;c.fill();return;}
    c.strokeStyle=f;c.lineWidth=w;c.stroke();
  }
  function ball(c,x,y,r,spin=0){
    c.save();c.translate(x,y);c.scale(r/10,r/10);c.rotate(spin);
    dot(c,0,0,10.6,'#422a26');dot(c,0,0,9.2,'#cb4926');dot(c,-1,-1.3,8,'#fc862c');
    line(c,[-9,0,9,0],'#723324',1.4);line(c,[0,-9,0,9],'#723324',1.4);
    for(const s of [1,-1]){
      c.beginPath();c.moveTo(s*6.4,-7);c.quadraticCurveTo(s*1.5,0,s*6.4,7);c.stroke();
    }
    dot(c,-3,-5.8,1.5,'#ffe392');c.restore();
  }
  function star(c,x,y,r,f){
    const points=[];
    for(let i=0;i<10;i++){
      const a=(i-2.5)*Math.PI/5,d=i%2?r*.49:r;
      points.push(Math.round(x+Math.cos(a)*d),Math.round(y+Math.sin(a)*d));
    }
    line(c,points,f,1,true);
  }
  function nearby(state){
    const s=spots[state.scene];
    if(!s||state.phase!=='play'||state.quiz)return null;
    if(state.scene==='classroom'&&Math.hypot(spots.pizarron.x-state.player.x,spots.pizarron.y-state.player.y)<82)return spots.pizarron;
    if(state.scene==='outside'&&Math.hypot(spots.pine.x-state.player.x,spots.pine.y-state.player.y)<76)return spots.pine;
    return Math.hypot(s.x-state.player.x,s.y-state.player.y)<(s.id==='basket'?80:88)?s:null;
  }
  function collect(list,scene,view){
    if(scene==='outside'){
      const p=spots.pine;
      if(p.x+98>=view.left&&p.x-98<=view.right&&p.y+26>=view.viewportTop&&p.y-206<=view.bottom)
        list.push({rec:'court',x:p.x,y:p.y});
    }
    const s=spots[scene];
    if(!s||s.x+81<view.left||s.x-81>view.right||s.y+86<view.viewportTop||s.y-90>view.bottom)return;
    list.push({rec:s.id,x:s.x,y:s.y});
  }
  function floor(c,view){
    const {x,y}=spots.outside;
    if(x+98<view.left||x-98>view.right||y+82<view.viewportTop||y-12>view.bottom)return;
    c.save();c.translate(x,y);
    rect(c,-93,-8,186,85,'#268d87c9');rect(c,-39,-6,78,49,'#e67440ee');
    c.lineWidth=2;c.strokeStyle=paper;c.strokeRect(-90,-5,180,79);c.strokeRect(-39,-5,78,48);
    c.beginPath();c.ellipse(0,43,39,18,0,0,Math.PI*2);c.stroke();
    c.beginPath();c.ellipse(0,-5,75,73,0,0,Math.PI);c.stroke();
    for(let i=-1;i<=1;i++)star(c,60*i,52-Math.abs(i)*25,5,gold);
    c.restore();
  }
  function draw(c,a,t,reduced){
    c.save();c.translate(a.x,a.y);
    if(a.rec==='basket'){
      dot(c,1,2,25,'#26314062',5);
      rect(c,-6,-43,12,46,ink);rect(c,-4,-42,8,42,'#2f8486');rect(c,-4,-42,3,41,'#9ce8da');
      rect(c,-29,-58,58,34,ink);rect(c,-27,-56,54,29,paper);rect(c,-24,-53,48,23,'#cbf2e4');
      rect(c,-13,-47,26,18,'#e9572d');rect(c,-11,-45,22,14,paper);
      for(let j=-10;j<=10;j+=4){
        line(c,[j,-28,j*.7+2,-16],paper,1.6);
        line(c,[j,-28,j*.7-2,-16],'#b3dfde',1);
      }
      rect(c,-14,-31,28,5,'#932e19');rect(c,-14,-31,28,3,'#ff7639');
      dot(c,23,8,10,'#30303455',3);ball(c,23,reduced?0:-Math.abs(Math.sin(t*2.2))*6,8,.3);
    }else if(a.rec==='diez'){
      dot(c,0,-5,32,'#1f233859',7);
      for(let i=-1;i<=1;i++){
        c.save();c.translate(i*14,-14);c.rotate(i*.25);rect(c,-11,-14,22,30,ink);
        rect(c,-10,-13,20,27,paper);rect(c,-8,-11,16,23,['#ac455d','#2779aa','#278e68'][i+1]);
        c.font='bold 15px Trebuchet MS';c.textAlign='center';c.fillStyle=paper;c.fillText([3,7,8][i+1],0,6);c.restore();
      }
    }else{
      rect(c,-28,-31,56,28,ink);rect(c,-26,-29,52,24,'#126353');
      [8,16,11].forEach((h,i)=>rect(c,-17+i*13,-8-h,8,h,[paper,gold,'#ff9b68'][i]));
      star(c,0,-28,5,gold);
    }
    const offset=a.rec==='basket'?-72:-47;
    c.font='bold 12px Trebuchet MS, sans-serif';c.textAlign='center';c.textBaseline='middle';
    const half=a.rec==='diez'?53:42;
    rect(c,-half,offset-10,2*half,20,ink);rect(c,1-half,offset-9,2*half-2,1,gold);
    c.fillStyle=paper;c.fillText({basket:'Básquet',diez:'¡Me queda una!',scoreboard:'Puntajes'}[a.rec],0,offset+1);
    c.restore();
  }
  const ornaments=[[25,64],[18,74],[32,77],[14,88],[37,91],[22,105],[32,110],[16,119]];
  function pine(c,a,design){
    if(!design)return;
    c.save();c.translate(a.x,a.top);
    ornaments.forEach(([x,y],i)=>{
      dot(c,x,y,4,ink);dot(c,x,y,3,palette[design[i]]);rect(c,x-2,y-2,2,2,paper);
    });
    star(c,25,50,10,'#86501c');star(c,25,50,9,[null,gold,'#a8efff','#ffa6cc'][design[8]]);
    star(c,25,50,5,paper);c.restore();
  }
  // El fondo de la cancha se dibuja una sola vez por partida.
  function court(){
    const surface=document.createElement('canvas');surface.width=392;surface.height=200;
    const c=surface.getContext('2d'),sky=c.createLinearGradient(0,0,0,142);
    sky.addColorStop(0,'#59b8d6');sky.addColorStop(.71,'#ffdfa1');sky.addColorStop(1,'#ffba5e');
    rect(c,0,0,392,200,sky);dot(c,261,58,30,'#fff5b251');dot(c,261,58,22,'#fff6b9');
    for(const [x,y,w] of [[5,52,79],[104,22,86],[207,62,58],[304,27,82]]){
      for(let i=0;i<4;i++)rect(c,x+i*w/9,y-i*3,w*(1-i*.21),4,'#ffffe3bc');
    }
    line(c,[0,79,68,50,109,75,159,61,235,89,323,60,392,84,392,130,0,130],'#82a99f',0,true);
    for(let i=0;i<22;i++){
      const x=i*19,y=88+Math.sin(i*7)*8;
      dot(c,x,y,21,'#267167');dot(c,x-4,y-7,15,'#358c67');dot(c,x-7,y-12,10,'#71ab59');
    }
    rect(c,46,90,228,42,'#edbe7a');rect(c,42,87,236,6,'#fff2ba');rect(c,42,93,236,3,'#996447');
    for(let i=0;i<8;i++){
      const x=52+i*28;rect(c,x,98,22,28,ink);rect(c,x+2,99,18,26,'#35869a');
      rect(c,x+9,98,2,28,ink);rect(c,x,110,22,2,ink);rect(c,x+2,99,7,3,'#9ddfde');
    }
    for(let x=0;x<392;x+=12)line(c,[x,112,x+14,135],'#25575499',1.5);
    rect(c,0,110,392,3,ink);rect(c,0,128,392,6,'#b97645');rect(c,0,134,392,66,'#23877a');
    line(c,[24,137,362,137,392,199,0,199],'#54af89',0,true);
    line(c,[237,148,369,148,382,181,235,181],'#df7845',0,true);
    c.strokeStyle=paper;c.lineWidth=2;c.beginPath();c.ellipse(235,164,35,17,0,0,Math.PI*2);c.stroke();
    line(c,[373,148,236,148,236,181,386,181],paper,2);
    line(c,[0,197,391,197,362,137,24,137,0,194],paper,2);
    for(let i=0;i<4;i++)star(c,151+i*16,189,4,'#fce39a');
    dot(c,355,163,24,'#13394044',5);rect(c,349,44,12,120,ink);rect(c,352,45,5,116,'#51869a');
    rect(c,341,35,15,55,ink);rect(c,344,38,9,48,paper);rect(c,344,53,4,23,'#eb653b');
    return surface;
  }
  function hoop(c,flex,front){
    if(!front){
      for(let x=-15;x<=15;x+=5){
        const b=100+flex;
        line(c,[322+x,77,322+x*.57+4,b],'#275e62',2);
        line(c,[322+x,77,322+x*.57+4,b],paper);
        line(c,[322+x,77,322+x*.57-4,b],paper,1.5);
      }
      rect(c,309,99+flex,26,2,paper);
    }
    rect(c,304,74,39,5,'#852d1b');rect(c,304,74,39,3,'#ff7044');
  }
  window.RecreoArte={spots,nearby,collect,draw,floor,pine,court,hoop,star,ball,dot,palette};
})();
