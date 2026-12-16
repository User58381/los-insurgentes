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
 // Same native atlas cuts as characters.js. Arms pivot at the sleeve. Feet
 // pass under the pelvis separately, the rear foot lifts on its return stroke.
 function rig(poses,girl,canvas=create){
  const buffer=canvas(280,300),k=buffer.getContext('2d',{willReadFrequently:true}),outline=canvas(280,300),o=outline.getContext('2d');
  const layers=poses.map(({fig,w,h,ax,ay,column},idx)=>{
   const f=canvas(w,h),g=f.getContext('2d');g.drawImage(fig,0,0);
   const side=idx===1||idx===2,back=idx===3,dir=idx===1?-1:1;
   const skirt=girl&&(column===1||column===3);
   const hip=round(h*(skirt?.837:.735)),armCut=round(h*.475);
   const arm=canvas(w,h),ac=arm.getContext('2d');
   const offset=idx===2?(girl?20:22):idx===1?(girl?19:21):0;
   const shoulder=round(ax-offset*dir),armpit=round(h*.574);
   if(side){
    const line=[[-9,armCut+3],[11,armCut+4],[16,armpit-1],[12,armpit+18],[10,armpit+39],[-14,armpit+40],[-15,armpit+15],[-13,armpit-1]].map(([x,y])=>[shoulder+x*dir,y]);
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
    g.restore();
   }
   return {w,h,ax,ay,column,side,dir,hip,armCut,shoulder,armpit,arm,body:f,back,skirt};
  });
  function pose(c,t,x,y,height,idx,m={}){
   const z=layers[idx],{w,h,ax,ay,side,dir,hip,shoulder,armpit,arm,body,skirt}=z;
   const phase=m.phase||0,step=m.step||0,cycle=sin(phase),reach=m.reach||0;
   const bob=round((1-abs(cos(phase)))*4.5*step+1.15*sin(t*3.9)+(m.nod||0)*4);
   const foot=round(y),s=height/h,hop=m.jump||0;
   const sx=round(140-ax),sy=round(258-ay);
   k.setTransform(1,0,0,1,0,0);k.clearRect(0,0,280,300);k.imageSmoothingEnabled=false;
   k.save();k.translate(sx,sy);
   if(step>.015){
    const split=round(ax),lo=round(ax-(skirt?23:37)),hi=round(ax+(skirt?23:37));
    for(const sign of [-1,1]){
     const bounds=dir===1?[[23,100],[54,112],[22,100],[53,114],[23,100],[42,121],[20,98],[54,119]]:[[14,87],[23,81],[14,87],[20,84],[11,88],[11,86],[14,90],[18,85]];
     const [lx,rx]=bounds[z.column]||[lo,hi];
     const start=side?lx:(sign===-1?lo:split),wide=side?rx-lx:(sign===-1?split-lo:hi-split);
     const len=h-hip+3,forward=sign*cycle*step,lift=max(0,-sign*cos(phase))*step*(side?10:8),stride=forward*(side?15:2.5)*dir;
     k.save();k.translate(start,hip-3+bob);
     k.transform(1,0,stride/len,1-(lift+bob)/len,0,0);
     if(side&&sign===-1)k.globalAlpha=.98;
     const narrow=side?.36*step:0;
     k.drawImage(body,start,hip-3,wide,len,wide*narrow*.5,0,wide*(1-narrow),len);k.restore();
    }
    k.save();k.beginPath();k.rect(0,bob,w,hip+1);if(!side){k.rect(0,hip+bob,lo,h-hip);k.rect(hi,hip+bob,w-hi,h-hip);}k.clip();
    k.drawImage(body,0,bob);k.restore();
   }else k.drawImage(body,0,bob);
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
   const arrive=1-(1-sat(u/.395))**1.67,x=blend(-76,376,arrive);
   const step=1-between(u,.293,.397),reach=between(u,.655,.745)*(1-between(u,.79,.86));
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
   pose(c,t,x,434,238,turn?0:2,{step,phase:arrive*32.3,glow:success,reach,jump:24*pop,smile:turn?1:0,tilt:step*.047-reach*.033});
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
   const walk=between(u,.25,.655),step=sin(walk*Math.PI);
   const x=549-16*walk,y=468-49*walk;
   pose(c,t,x,y,179-13*walk,3,{phase:walk*10.83,step,glow:.32});
   for(let j=0;j<8;j++){
    const v=(t*1.41+.137*j)%1;spark(c,x+47*cos(j*4.2),y-117*v,3.2*sin(v*Math.PI)*walk);
   }
   light(c,470,255,585,'#ffbb55',between(u,.916,1)*.69);
  }
  c.restore();return true;
 }
 return {fromGame,rig,draw,star,light,spark,book,burst,icon,formula,disk,between,sat,ease,blend,timing};
});
