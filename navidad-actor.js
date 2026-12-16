/* El personaje se compone en el dispositivo. Este módulo sólo recibe las cuatro
   poses de uniforme y el grado, nunca datos de identidad ni una lista escolar. */
(function(root,make){
  if(typeof module==='object'&&module.exports)module.exports=make();
  else root.EstrellaActor=make();
})(globalThis,function(){
 'use strict';
 const tau=Math.PI*2, {sin,cos,abs,floor,round,max,min}=Math;
 const sat=x=>max(0,min(1,x)), ease=x=>sat(x)**2*(3-2*sat(x));
 const between=(x,a,b)=>ease((x-a)/(b-a));
 const blend=(x,y,t)=>x+(y-x)*t;
 const face=['down','left','right','up'];
 const create=(w,h)=>{const el=document.createElement('canvas');el.width=w;el.height=h;return el;};
 function fromGame(game,actors,images,actor,day){
  const poses=face.map(dir=>{
   const spec=actors.frame(game,actor,day,dir),[,,w,h,ax,ay]=spec.rect;
   const fig=create(w,h),ctx=fig.getContext('2d');ctx.imageSmoothingEnabled=false;
   actors.draw(ctx,game,images,actor,day,ax,ay,spec.baseHeight,dir);
   return {fig,w,h,ax,ay,column:spec.column};
  });
  return rig(poses,actor.style==='girl',create);
 }
 function path(ctx,points){
  ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
 }
 function disk(c,x,y,a,b,color){
  if(a<=0||b<=0)return;c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fill();
 }
 function light(c,x,y,size,col,alpha=1){
  if(size<=0||alpha<=0)return;
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha*=sat(alpha);
  const grad=c.createRadialGradient(x,y,0,x,y,size);
  grad.addColorStop(0,col);grad.addColorStop(.4,col+'6a');grad.addColorStop(1,col+'00');
  c.fillStyle=grad;c.fillRect(x-size,y-size,2*size,2*size);c.restore();
 }
 function spark(c,x,y,s,color='#fff4b9'){
  if(s<.5)return;c.fillStyle=color;
  const u=max(1,round(s/4));x=round(x);y=round(y);s=round(s);
  c.fillRect(x-u,y-s,2*u,s*2);c.fillRect(x-s,y-u,s*2,2*u);
  c.fillRect(x-2*u,y-2*u,4*u,4*u);c.fillStyle='#fff';c.fillRect(x-u,y-u,u*2,u*2);
 }
 function star(c,x,y,size,theta=0,blue=false){
  if(size<1)return;
  light(c,x,y,size*2.55,blue?'#168ae9':'#ff9226',.7);c.save();c.translate(round(x),round(y));c.rotate(theta);
  const pts=[[0,-16],[3,-10],[5,-5],[16,-4],[16,-2],[8,5],[10,15],[8,15],[0,10],[-8,15],[-10,15],[-8,5],[-16,-2],[-16,-4],[-5,-5],[-3,-10]];
  const g=size/16;
  for(const [sc,dy,col] of [[1.11,1,blue?'#1352ac':'#b95920'],[1,0,blue?'#34c6ff':'#ffb91b'],[.83,-1,blue?'#83f8ff':'#ffe453'],[.57,-1.4,blue?'#e4ffff':'#fff5a6']]){
   c.fillStyle=col;path(c,pts.map(([px,py])=>[px*g*sc,(py*sc+dy)*g]));c.fill();
  }
  spark(c,-g*2,-g*2,g*4,'#fffbe0');c.restore();
 }
 function book(c,x,y,r,p){
  c.save();c.translate(x,y);c.scale(r/24,r/24);
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   for(const [dy,color,k] of [[4,'#8d263d',1],[1,'#f48940',1],[0,'#ffe7ab',.92],[-2,'#fff6ce',.88]]){
    c.fillStyle=color;path(c,[[0,15+dy],[8,11+dy],[23*k,11+dy],[23*k,-13+dy],[10,-13+dy],[0,-9+dy]]);c.fill();
   }
   c.fillStyle='#ca844f';for(let i=0;i<3;i++)c.fillRect(5,-7+5*i,12-i*2,1.7);
   c.restore();
  }
  const q=sin(p*5)*19;
  c.fillStyle='#fffef1';path(c,[[0,13],[q,6],[q,-18],[0,-10]]);c.fill();c.restore();
 }
 // Un apoyo de la banda sonora por marca, en fracciones del plano de la fuente.
 const beats=[-.026,.026,.08,.132,.183,.235,.292,.349];
 function approach(u){
  let i=0;
  while(i<beats.length-2&&u>=beats[i+1])i++;
  const p=sat((u-beats[i])/(beats[i+1]-beats[i])),n=i-1;
  // El último paso frena sin deslizar los pies ya apoyados.
  const x=n===5?325.5+50.5*p*(1.45+p*(.1-.55*p)):-76+73*(n+.5+p);
  const step=1-between(u,.292,.349);
  return {x,n,p,step,phase:Math.PI*(n+p-.5)};
 }
 // En el atlas de perfil el zapato cercano tapa el talón del otro.
 // Inicio de pierna, tobillo, centros de apoyo cercano y lejano, y puntos
 // (fila, columna) de la costura. Todas las medidas son píxeles del atlas.
 const rightKeys=[
  [163,193,45,74, [[163,69],[177,62],[185,61],[193,61],[197,64],[202,69],[210,69],[214,65]]],
  [181,196,73,94, [[181,86],[195,86],[199,87],[203,91],[210,94],[218,94]]],
  [163,193,45,73, [[163,68],[177,62],[188,60],[193,61],[197,64],[202,69],[210,68],[214,65]]],
  [169,185,73,94, [[169,86],[184,85],[187,86],[191,89],[195,92],[201,93],[207,92]]],
  [162,191,45,74, [[162,69],[178,62],[184,61],[192,61],[197,64],[201,70],[208,69],[213,66]]],
  [159,184,64,94, [[159,89],[171,85],[181,82],[189,82],[194,85],[198,86],[206,84]]],
  [162,191,43,72, [[162,63],[174,60],[183,57],[192,57],[196,62],[201,66],[208,65],[213,62]]],
  [157,185,74,96, [[157,92],[168,89],[182,85],[187,86],[192,92],[197,95],[203,94],[207,93]]]
 ];
 const leftKeys=[
  [163,193,65,35, [[163,44],[179,50],[193,51],[197,48],[203,43],[214,43]]],
  [181,196,64,43, [[181,51],[196,51],[201,46],[207,42],[218,42]]],
  [163,193,65,35, [[163,44],[179,50],[193,51],[197,48],[203,43],[214,43]]],
  [171,188,65,42, [[171,51],[186,54],[191,50],[196,46],[209,44]]],
  [164,193,66,34, [[164,45],[180,51],[194,54],[199,50],[204,45],[215,43]]],
  [161,190,65,37, [[161,43],[174,49],[193,53],[198,50],[203,47],[210,47]]],
  [162,191,67,38, [[162,46],[174,51],[189,54],[194,50],[201,45],[214,44]]],
  [159,188,68,42, [[159,48],[174,53],[186,55],[191,52],[197,47],[209,46]]]
 ];
 function seamAt(points,y){
  for(let i=1;i<points.length;i++){
   const [a,x]=points[i-1],[b,z]=points[i];
   if(y<=b)return round(blend(x,z,sat((y-a)/(b-a))));
  }
  return points[points.length-1][1];
 }
 // Solo se construyen las dos capas de una pose al caminar por primera vez.
 // Al abrir el paso se descubre la parte oculta de un talón. Para completarla
 // usamos el borde exterior del mismo uniforme, nunca el par de zapatos.
 function cutLegs(z,canvas){
  const {w,h,ax,body,side,dir,skirt,column,back}=z;
  const plan=side?(dir===1?rightKeys:leftKeys)[column]:null;
  const cut=plan?plan[0]:h-(skirt?(back?29:31):back?40:44);
  const ankle=plan?plan[1]:h-(column<4?17:19);
  const top=skirt?cut:cut-3,split=round(ax);
  const parts=[canvas(w,h),canvas(w,h)];
  const [far,near]=parts.map(p=>p.getContext('2d'));
  for(const g of [far,near]){
   g.imageSmoothingEnabled=false;
   g.drawImage(body,0,top,w,h-top,0,top,w,h-top);
  }
  if(plan){
   const travel=plan[3]-plan[2];
   for(let y=top;y<h;y++){
    const seam=seamAt(plan[4],y);
    const x=dir>0?0:seam,ww=dir>0?seam:w-seam;
    near.clearRect(dir>0?seam:0,y,w-ww,1);
    far.clearRect(x,y,ww,1);
    if(y<ankle-1||y>=h-2)continue;
    const heel=plan[3]-dir*(skirt?13:17);
    const l=dir>0?heel:seam,r=dir>0?seam:heel;
    if(r>l)far.drawImage(body,l-travel,y+2,r-l,1,l,y,r-l,1);
   }
   far.globalCompositeOperation='source-atop';
   far.fillStyle='#0e0c2938';far.fillRect(0,top,w,h-top);
  }else{
   far.clearRect(split,0,w-split,h);
   near.clearRect(0,0,split,h);
  }
  // En la falda a cuadros hay tres filas de piel bajo el dobladillo
  // que también deben moverse, sin repetir el borde de la tela.
  const hem=side&&dir===1&&column===3?cut-3:cut;
  return {cut:hem,ankle,top,parts,plan};
 }
 // El pie permanece fijo en coordenadas del patio durante todo su apoyo.
 // Solo el pie libre avanza, flexiona la rodilla y vuelve a bajar.
 function contact(m,index,anchor,ax,scale){
  const {n,p,x}=m;
  const plant=j=>j<5?-76+73*(j+1):376+(anchor-ax)*scale;
  const support=(n&1)===index;
  const sole=support?plant(n):blend(plant(n-1),plant(n+1),ease(p));
  const swing=support?0:sin(Math.PI*p);
  return {dx:(sole-x)/scale-(anchor-ax),rise:swing,bend:swing,roll:swing*cos(Math.PI*p)*.32};
 }
 function strideBack(u,index){
  const center=between(u,.24,.66),p=index?between(u,.25,.4)*.5+between(u,.55,.655)*.5:between(u,.4,.55);
  const swing=abs(sin(p*Math.PI*(index?2:1)));
  return {dx:(center-p)*16,dy:(center-p)*49,rise:swing};
 }
 function drawLegs(k,z,m,scale,cycle,step,bob,canvas){
  const {w,h,ax,side,dir,body,skirt}=z;
  const {cut,ankle,top,parts,plan}=z.legs??=cutLegs(z,canvas);
  for(let i=0;i<2;i++){
   const img=parts[i],sign=i?1:-1;
   let dx=0,dy=0,bend=0,angle=0;
   const anchor=plan?plan[i?2:3]:ax+sign*15;
   if(m.approach&&plan){
    const motion=contact(m.approach,i,anchor,ax,scale);
    dx=motion.dx;dy=(i===0?2:0)*step-motion.rise*(skirt?7:10);
    bend=motion.bend*(skirt?3:7);angle=motion.roll;
   }else if(m.retreat!=null){
    const back=strideBack(m.retreat,i);
    // La profundidad se acorta con la perspectiva. Deja espacio para
    // la pantorrilla aun cuando el zapato sube detrás de la falda.
    const depth=skirt?6:9;
    dx=.75*back.dx/scale;
    dy=depth*Math.tanh(back.dy/(12.5*scale))-back.rise*2;
   }else{
    dx=dir*sign*cycle*step*(side?21:2);
    dy=-max(0,-sign*cos(m.phase||0))*step*(side?10:7);
   }
   dx=round(dx);dy=round(dy);
   // La cadera queda bajo la ropa. Dos segmentos se unen en la rodilla.
   // El zapato se traslada entero con el tobillo para no estirar la suela.
   const inward=dx*(ax-anchor)>0;
   const hipX=side?round(dx*(skirt?(inward?.43:.55):inward?.35:.1)):0;
   const knee=round((top+ankle)*.5),kneeX=round(.5*(hipX+dx)+bend);
   const kneeY=round((bob+dy)*.5-abs(bend)*.18);
   function segment(a,b,x0,y0,x1,y1){
    const len=b-a;
    k.save();k.translate(x0,a+y0);
    k.transform(1,0,(x1-x0)/len,max(.12,1+(y1-y0)/len),0,0);
    k.drawImage(img,0,a,w,len+1,0,0,w,len+1);k.restore();
   }
   segment(top,knee,hipX,bob+min(0,cut-top),kneeX,kneeY);
   segment(knee,ankle,kneeX,kneeY,dx,dy);
   k.save();k.translate(anchor+dx,ankle+dy);k.rotate(angle);
   k.drawImage(img,0,ankle-1,w,h-ankle+1,-anchor,-1,w,h-ankle+1);k.restore();
  }
  // Debajo de la costura no queda ningún píxel de los pies en reposo.
  k.drawImage(body,0,0,w,cut,0,bob,w,cut);
 }
 function rig(poses,girl,canvas=create){
  const buffer=canvas(280,300),k=buffer.getContext('2d',{willReadFrequently:true}),outline=canvas(280,300),o=outline.getContext('2d');
  const layers=poses.map(({fig,w,h,ax,ay,column},idx)=>{
   const f=canvas(w,h),g=f.getContext('2d');g.drawImage(fig,0,0);
   const side=idx===1||idx===2,back=idx===3,dir=idx===1?-1:1;
   const skirt=girl&&(column===1||column===3);
   const armCut=round(h*.475);
   const arm=canvas(w,h),ac=arm.getContext('2d');
   const offset=idx===2?(girl?20:22):idx===1?(girl?19:21):0;
   const shoulder=round(ax-offset*dir),armpit=round(h*.574);
   if(side){
    const cuff=skirt&&dir===1?(column===3?154:166)-armpit:40;
    const line=[[-9,armCut+3],[11,armCut+4],[16,armpit-1],[12,armpit+18],[10,armpit+cuff-1],[-14,armpit+cuff],[-15,armpit+15],[-13,armpit-1]].map(([x,y])=>[shoulder+x*dir,y]);
    ac.save();path(ac,line);ac.clip();ac.drawImage(fig,0,0);ac.restore();
    // Stitch a short section of the shirt and waistband behind the sleeve.
    g.save();g.globalCompositeOperation='destination-out';g.drawImage(arm,0,0);g.restore();
    const top=round(h*.518),btm=round(h*(skirt?.754:.776)),sx=round(ax),backEdge=skirt?32:28;
    g.save();g.imageSmoothingEnabled=false;
    if(dir<0){g.translate(2*sx,0);g.scale(-1,1);}
    g.clearRect(sx-(girl?40:52),top,(girl?40:52)-4,btm-top);
    g.fillStyle='#141327';path(g,[[sx-23,top],[sx-6,top],[sx-5,btm],[sx-backEdge-3,btm],[sx-29,top+21]]);g.fill();
    g.drawImage(fig,dir>0?sx-4:sx-1,top,7,btm-top,sx-25,top,23,btm-top);
    g.drawImage(fig,dir>0?sx-4:sx-1,top+24,7,btm-top-24,sx-backEdge,top+24,backEdge-2,btm-top-24);
    if(skirt&&dir===1){
     // Al separar la mano, reconstruir la tela que tapa hasta el borde
     // original de la falda. Así no se arrastra el dobladillo con el brazo.
     const lo=armpit+cuff,hi=lo-32;
     g.fillStyle='#141327';
     path(g,[[sx-28,hi],[sx-5,hi],[sx-5,lo+1],[sx-43,lo+1]]);g.fill();
     g.save();
     path(g,[[sx-25,hi],[sx-5,hi],[sx-5,lo],[sx-40,lo]]);g.clip();
     g.drawImage(fig,sx-6,hi,34,32,sx-40,hi,35,32);
     g.restore();
     g.drawImage(fig,0,lo,w,h-lo,0,lo,w,h-lo);
    }
    g.restore();
   }
   return {w,h,ax,ay,column,side,dir,armCut,shoulder,armpit,arm,body:f,back,skirt};
  });
  function pose(c,t,x,y,height,idx,m={}){
   const z=layers[idx],{w,h,ax,ay,side,dir,shoulder,armpit,arm,body}=z;
   const phase=m.phase||0,step=m.step||0,cycle=sin(phase),reach=m.reach||0;
   const bob=round((m.approach?cos(m.approach.p*tau)*2.4:abs(cycle)*3.2)*step+1.15*sin(t*3.9)*(1-step)+(m.nod||0)*4);
   const foot=round(y),s=height/h,hop=m.jump||0;
   const sx=round(140-ax),sy=round(258-ay);
   k.setTransform(1,0,0,1,0,0);k.clearRect(0,0,280,300);k.imageSmoothingEnabled=false;
   k.save();k.translate(sx,sy);
   if(step>.001||m.approach?.p<1)drawLegs(k,z,m,s,cycle,step,bob,canvas);
   else k.drawImage(body,0,bob);
   if(side){
    k.save();k.translate(shoulder+reach*dir*14,armpit+bob);k.rotate(dir*(.32*cycle*step-1.67*reach));
    k.drawImage(arm,-shoulder,-armpit);k.restore();
   }
   if(idx===0){
    const smile=m.smile||0;
    if(smile>.3){
     const yy=round(h*(girl?.436:.444))+bob;
     k.fillStyle='#923b30';k.fillRect(ax-6,yy,12,5);k.fillRect(ax-4,yy+4,8,3);
     k.fillStyle='#fff5e1';k.fillRect(ax-5,yy+1,10,2);
    }
    if(m.blink||sin(t*2.6-.42)>.9978){
     const ey=round(h*(girl?.365:.371))+bob;
     for(const off of [-20,20]){
      const a=round(ax+off);
      k.fillStyle='#ffc597';k.fillRect(a-10,ey-6,20,19);
      k.fillStyle='#422222';k.fillRect(a-9,ey+3,18,4);k.fillRect(a-6,ey,12,3);
     }
    }
   }
   k.restore();
   const gold=m.gold,glow=m.glow||0;
   if(gold&&m.prize){
    const pixels=k.getImageData(0,0,280,300),a=pixels.data;
    for(let j=0;j<a.length;j+=4){
     if(!a[j+3])continue;
     const lum=(a[j]*3+a[j+1]*6+a[j+2])/10;
     a[j]=lum*1.46+13;a[j+1]=max(8,lum*1.16-11);a[j+2]=max(7,(lum-123)*1.24);
    }
    k.putImageData(pixels,0,0);
    k.save();k.globalCompositeOperation='source-atop';k.fillStyle='#fff3a252';
    k.translate(86,96);k.rotate(.37);k.fillRect((t*.58%1)*410-138,-178,10,460);k.restore();
   }else if(gold){
    k.save();k.globalCompositeOperation='source-in';
    const grad=k.createLinearGradient(50,65,204,262);
    for(const [d,col] of [[0,'#fff49a'],[.19,'#ce6715'],[.38,'#8a430f'],[.54,'#ffbb33'],[.64,'#fff9b3'],[.7,'#fda116'],[1,'#623416']])grad.addColorStop(d,col);
    k.fillStyle=grad;k.fillRect(0,0,280,300);
    k.globalCompositeOperation='source-atop';k.fillStyle='#ffffcdac';k.translate(93,12);k.rotate(.41);
    k.fillRect(((t*.84)%1)*395-105,-90,12,380);k.restore();
   }else{
    k.save();k.globalCompositeOperation='source-atop';
    k.fillStyle=m.day?'#ffa7470a':'#392c812c';k.fillRect(0,0,280,300);
    const grad=k.createLinearGradient(128,120,194,128);
    grad.addColorStop(0,'#ffce6c00');grad.addColorStop(1,glow>.45?'#ffb44155':'#4de8ff36');k.fillStyle=grad;k.fillRect(0,0,280,300);
    k.restore();
   }
   o.clearRect(0,0,280,300);o.drawImage(buffer,0,0);o.save();o.globalCompositeOperation='source-in';
   o.fillStyle=gold?'#ffe583':glow>.45?'#ffd273':'#8ce8ff';o.fillRect(0,0,280,300);o.restore();
   c.save();c.imageSmoothingEnabled=false;
   if(!gold){
    const sh=max(.25,1-hop/90);
    disk(c,x,foot+1,height*.219*sh,height*.042*sh,'#0d0a3370');
    disk(c,x,foot+1,height*.149*sh,height*.021*sh,'#15082088');
   }
   c.translate(round(x),round(foot-hop));c.scale(s,s);
   c.rotate((m.tilt||0)+step*.012*cycle);
   const dd=gold?2.3:1.3;
   c.save();c.globalAlpha*=gold?.96:.74;
   c.drawImage(outline,-140+dd,-258-dd);if(gold)c.drawImage(outline,-140-dd,-258-dd);
   c.restore();
   c.drawImage(buffer,-140,-258);c.restore();
  }
  return pose;
 }

 function icon(c,x,y,r,text,accent='#67edff',gold=false){
  c.save();c.translate(round(x),round(y));c.scale(r/30,r/30);
  c.fillStyle='#19123d';c.strokeStyle=accent;c.lineWidth=3;
  const pts=[[-30,-20],[-20,-30],[20,-30],[30,-20],[30,20],[20,30],[-20,30],[-30,20]];
  path(c,pts);c.fill();c.stroke();
  if(text==='book')book(c,0,0,21,x*.06);
  else if(text==='tri'){
   c.fillStyle='#65f6c6';path(c,[[0,-20],[20,16],[-20,16]]);c.fill();
   c.fillStyle='#108597';path(c,[[0,-7],[8,9],[-8,9]]);c.fill();
  }else if(text==='memo'){
   c.rotate(-.17);c.fillStyle='#ff8e9c';c.fillRect(-19,-18,24,34);c.fillStyle='#fff1a5';c.fillRect(-17,-16,20,30);
   c.rotate(.39);c.fillStyle='#4268be';c.fillRect(-3,-17,24,34);c.fillStyle='#70dbff';c.fillRect(-1,-15,20,30);spark(c,9,0,7);
  }else{
   c.textAlign='center';c.textBaseline='middle';c.font='900 41px Arial, sans-serif';c.fillStyle=gold?'#ffe667':'#f8fbff';c.fillText(text,0,3);
  }
  c.restore();
 }
 function formula(c,x,y,msg,size=34){
  c.save();c.font='900 '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=7;c.lineJoin='round';c.strokeStyle='#180e40';c.strokeText(msg,x,y);
  c.fillStyle='#fff7c7';c.fillText(msg,x,y);c.restore();
 }
 function burst(c,x,y,t,amount=28,r=128){
  if(t<0||t>1)return;
  c.save();c.globalAlpha*=sat((1-t)*1.8);
  for(let i=0;i<amount;i++){
   const a=i*2.39996,l=r*(.39+.61*abs(sin(i*42.1)))*(1-(1-t)**3);
   const X=x+l*cos(a),Y=y+l*sin(a)+t*t*63;
   if(i%5===0)spark(c,X,Y,6*(1-t));
   else {c.fillStyle=i%2?'#ffe463':'#fff6c6';const d=round(4-3*t);c.fillRect(round(X),round(Y),d,d);}
  }
  c.restore();
 }
 const timing={fuente:[38.5,45.125],aprender:[49.25,62.875],oro:[73.5,78.625],ayuda:[82.875,86.875]};
 function draw(c,pose,t,grade=3){
  const key=Object.keys(timing).find(k=>timing[k][0]<=t&&timing[k][1]>t);
  if(!key)return false;
  const [start,end]=timing[key],s=t-start,u=s/(end-start),six=Number(grade)===6;
  c.save();c.imageSmoothingEnabled=false;
  if(key==='fuente'){
   const gait=approach(u),{x,step,phase}=gait;
   const reach=between(u,.655,.745)*(1-between(u,.79,.86));
   const turn=u>.884,success=between(u,.747,.797);
   const pop=sin(Math.PI*sat((u-.784)/.136));
   const pos=between(u,.19,.425),sx=blend(617,511,pos)+11*sin(3.4*s),sy=blend(247,194,pos)+10*cos(4.2*s)-30*success;
   const a=between(u,.05,.26),r=13+20*pos;
   light(c,sx,sy,160+25*sin(t*4),success>.3?'#ffb01c':'#1479e1',.45*a);
   for(let j=0;j<12;j++){
    const z=j*2.399+t*1.76,rad=(32+j*6)*a;
    spark(c,sx+rad*cos(z),sy+rad*.59*sin(z),(2.6+sin(j+t*5)*2)*a,success?'#fff08a':'#a3edff');
   }
   star(c,sx,sy,r*a*(1+.12*sin(t*5.1)+.36*sin(success*Math.PI)),.13*sin(3*t),success<.4);
   pose(c,t,x,434,238,turn?0:2,{step,phase,approach:u<.349?gait:null,glow:success,reach,jump:24*pop,smile:turn?1:0,tilt:step*.024-reach*.033});
   const gone=1-between(u,.763,.861);
   for(const [i,[ox,oy,label]] of [[633,150,'book'],[705,224,'tri'],[646,304,'A'],[548,334,'memo'],[457-24*reach,332,'6']].entries()){
    const show=between(u,.342+.042*i,.446+.042*i)*gone;
    if(show<.02)continue;
    const z=blend(sx,ox,show),zy=blend(sy,oy,show)+(i===4?0:sin(t*3.2+i*1.41)*6);
    if(i===4)light(c,z,zy,58,'#ffbb2a',.49);
    icon(c,z,zy,(i===4?32:24)*show,label,i===4?'#ffde73':'#81e6ff',i===4);
   }
   c.save();c.globalAlpha*=between(u,.396,.48)*(1-between(u,.91,1));
   formula(c,506,115,(six?'18 ÷ 3':'3 + 3')+' = '+(success>.48?'6':'?'),38);c.restore();
   light(c,414,331,220,'#ffb21c',sin(Math.PI*between(u,.739,.923))*.86);
   burst(c,414,331,(u-.75)*4.35,55,169);
  }else if(key==='aprender'){
   const part=t<51.75?1:t<59.625?2:3;
   if(part===2){c.restore();return false;}
   if(part===1){
    const u=s/2.5;
    const x=480+8*sin(u*Math.PI);
    const idx=u<.21?3:u<.5?1:2;
    pose(c,t,x,492,304,idx,{tilt:sin(3*t)*.017,glow:.52});
    c.save();c.globalAlpha=between(u,.2,.41);
    formula(c,481,93,six?'0.5 + 0.5 = ?':'8 + 4 = ?',32);
    c.restore();
   }else{
    const v=(t-59.625)/3.25;
    const nod=sin(Math.PI*sat((v-.224)/.242))**2,hop=sin(Math.PI*sat((v-.578)/.28));
    const x=480+5*sin(Math.PI*v);
    const idx=v<.17?1:0;
    pose(c,t,x,492,303+18*ease(v),idx,{tilt:sin(3*t)*.015,glow:.57,smile:1,nod:nod*1.85,jump:34*hop,blink:nod>.92});
    c.save();c.globalAlpha=1-between(v,.58,.84);
    formula(c,480,105,six?'0.5 + 0.5 = 1':'8 + 4 = 12',35);c.restore();
    const chars=['L','U','Z'];
    for(let j=0;j<3;j++){
     const p=between(v,.13*j,.27+.13*j);
     if(p<.02)continue;
     c.save();c.globalAlpha=p;
     formula(c,430+50*j,49+sin(t*4.37+j)*5-47*(1-p)+between(v,.54,.8)*30,chars[j],43+8*hop);c.restore();
    }
    burst(c,482,303,(v-.59)*2.59,56,197);
   }
  }else if(key==='oro'){
   const vis=between(u,.035,.183)*(1-between(u,.823,.993));
   const z=456-37*vis+6*sin(s*4),h=255+23*vis;
   const turn=u<.315?3:u<.51?2:u<.772?0:1;
   c.save();c.globalAlpha*=vis;
   light(c,480,280,206,'#ffac1e',.48);
   pose(c,t,480,z,h,turn,{gold:true,tilt:.048*sin(u*6.28)});
   for(let i=-2;i<=2;i++){
    const a=i*.56;
    star(c,480+89*sin(a),z-h-31+36*(1-cos(a))+4*sin(t*4+i),i===0?22:14,.28*i);
   }
   for(let j=0;j<39;j++){
    const a=s*3.8+j*7.4,v=((j*.137+s*.43)%1),r=96+v*22;
    if(sin(a)<-.35)continue;
    spark(c,480+r*cos(a),z-290*v+23*sin(a),2+sin(v*Math.PI)*6,'#fffab7');
   }
   c.restore();
  }else if(key==='ayuda'){
   const walk=between(u,.24,.66),step=sin(walk*Math.PI);
   const x=549-16*walk,y=468-49*walk;
   pose(c,t,x,y,179-13*walk,3,{phase:walk*10.83,retreat:u,step,glow:.32});
   for(let j=0;j<8;j++){
    const v=(t*1.41+.137*j)%1;spark(c,x+47*cos(j*4.2),y-117*v,3.2*sin(v*Math.PI)*walk);
   }
   light(c,470,255,585,'#ffbb55',between(u,.916,1)*.69);
  }
  c.restore();return true;
 }
 return {fromGame,rig,draw,approach,contact,strideBack,star,light,spark,book,burst,icon,formula,disk,between,sat,ease,blend,timing};
});
