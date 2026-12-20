// El escenario cambia de profundidad al girar el teléfono. El suelo se
// proyecta con más altura en vertical, sin estirar los sprites ni alterar
// las distancias que usa la sala.
const colors=['#fff065','#fd4e76','#31f5f7','#63fa71','#ff8f13','#fb67e4','#ffefc9'];
const pieces=[[26,12,89,108],[144,12,95,109],[258,37,116,58],[12,147,106,90],[151,135,83,112],[257,159,117,64]];
const TAU=Math.PI*2;
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const ease=n=>1-(1-clamp(n))**3;
const mix=(x,y,u)=>x+(y-x)*u;
function oval(c,x,y,w,h,color){
  c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=color;c.fill();
}
function line(c,x,y,ex,ey,width,color){
  c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function thread(c,x,y,ex,ey){
  line(c,x,y,ex,ey,5,'#421e35');
  line(c,x,y,ex,ey,2.4,'#ffe692');
}
function glint(c,x,y,size,color='#fff6af'){
  const r=Math.round(size);
  if(r<1)return;
  c.fillStyle=color;c.fillRect(x-1,y-r,3,2*r+1);c.fillRect(x-r,y-1,2*r+1,3);
  c.fillStyle='#fff';c.fillRect(x-2,y-2,5,5);
}
function halo(c,x,y,r,fill){
  const grad=c.createRadialGradient(x,y,2,x,y,r);
  grad.addColorStop(0,fill);grad.addColorStop(1,'#ffbf3100');
  c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
}
function text(c,label,x,y,size,color='#fff4c1',border='#32172f',limit=195){
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.font=size+'px NvPixel, Trebuchet MS, sans-serif';c.lineWidth=Math.max(4,size*.17);
  c.strokeStyle=border;c.strokeText(label,x,y,limit);
  c.fillStyle=color;c.fillText(label,x,y,limit);
}
function post(c,x,y){
  c.fillStyle='#40253d';c.fillRect(x-9,44,18,y-44);c.fillRect(x-20,y-12,40,17);
  c.fillStyle='#a4452f';c.fillRect(x-6,48,12,y-50);
  c.fillStyle='#ffb94e';c.fillRect(x-5,49,4,y-57);
  for(let i=62;i<y-10;i+=27){
    line(c,x-7,i+6,x+7,i,7,'#cd2650');line(c,x-7,i+3,x+7,i-3,3,'#fff2bd');
  }
  c.fillStyle='#fbd479';c.fillRect(x-16,y-9,32,5);
  oval(c,x,43,13,13,'#53203e');oval(c,x,42,9,9,'#ffad32');glint(c,x-1,40,6);
}
function circle(c,x,y,r,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
}

export function create({hooks,pinata,rules:M,backdrop,candySheet,sound}){
  const fx=[],kids=[],scraps=[],trails=[],crops=[];
  let candies=[],scaleY=1,scale=1,lastTime=0,previousTurn=0,previousHit=-1;
  let broken=false,landed=false,lastClock=-1,lastBag='',counter=[],rushStarted=0,shoutAt=-1;
  let background,extra=0,audience=[];
  const teachers=[hooks.character('angel'),hooks.character('emilio')];
  const reduced=hooks.reduced;
  const sprite=(c,a,x,y,h,f='down',walking=false,t=0)=>{
    hooks.sprite(c,a,Math.round(x),Math.round(y),h,f,walking,t);
  };

  // Los caramelos voladores usan seis recortes chicos ya decodificados.
  function candy(c,type,x,y,width,rotation=0){
    const [sx,sy,w,h]=pieces[type];
    if(!candySheet.naturalWidth)return;
    if(!crops[type]){
      const crop=document.createElement('canvas');
      crop.width=w;crop.height=h;
      crop.getContext('2d').drawImage(candySheet,sx,sy,w,h,0,0,w,h);
      crops[type]=crop;
    }
    const k=width/Math.max(w,h);
    if(rotation){c.save();c.translate(x,y);c.rotate(rotation);x=y=0;}
    c.drawImage(crops[type],Math.round(x-w*k/2),Math.round(y-h*k/2),Math.ceil(w*k),Math.ceil(h*k));
    if(rotation)c.restore();
  }
  function portrait(canvas,actor){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;
    oval(c,w/2,h-6,w*.3,6,'#30172f59');
    sprite(c,actor,w/2,h-4,h*.93);
  }
  function card(canvas,index,t){
    const c=canvas.getContext('2d'),teacher=teachers[index];
    c.imageSmoothingEnabled=false;
    c.clearRect(0,0,380,252);
    const a=reduced()?0:Math.sin(t*.0027+index*2.7);
    const x=232+a*14,y=121+a*6,m=index?1:0;
    oval(c,x,231,82,11,'#39153952');oval(c,85,232,50,10,'#3915395c');
    halo(c,x,121,145,'#ffe972aa');
    thread(c,99,163,128,-4);thread(c,232,-4,x,y-64);
    sprite(c,teacher,83,231,173);
    pinata(c,m,x,y,201,a*-.09);
    for(let i=0;i<5;i++){
      const alpha=t*.003+i*2.85;
      glint(c,Math.round(x+104*Math.sin(i*1.1+.1)),Math.round(y+93*Math.cos(i*1.1+.1)),6+5*Math.cos(alpha));
    }
  }

  function reset(s){
    fx.length=kids.length=scraps.length=trails.length=0;
    previousTurn=0;previousHit=-1;broken=landed=false;lastTime=0;lastClock=-1;
    lastBag='';counter=s.moves.map(()=>0);rushStarted=0;shoutAt=-1;audience=[];
    candies=M.scatter(s.seed,s.group);
  }

  function papers(x,y,count,power,burst=false){
    if(reduced())count=Math.min(6,count);
    const capacity=scaleY>1.3?120:176;
    for(let i=0;i<count&&fx.length<capacity;i++){
      const a=Math.random()*TAU,v=(.22+Math.random()*.78)*power;
      fx.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v*.64-power*.47,
        w:4+Math.random()*9,phase:Math.random()*TAU,
        color:colors[i%colors.length],life:burst?1.5+Math.random()*1.8:.38+Math.random()*.42,
        g:burst?400:580});
    }
  }
  function updateFX(c,dt,t){
    for(let i=fx.length-1;i>=0;i--){
      const p=fx[i];p.life-=dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*p.g;
      p.vx*=1-.85*dt;
      if(p.life<=0||p.y>c.canvas.height+15){fx[i]=fx[fx.length-1];fx.pop();continue;}
      c.globalAlpha=clamp(p.life*4);
      const r=Math.sin(t*.011+p.phase);
      c.fillStyle=p.color;c.fillRect(Math.round(p.x),Math.round(p.y),Math.round(p.w*r),Math.round(p.w*.64));
      if(i%3===0){c.fillStyle='#fff5bd';c.fillRect(p.x,p.y,2,3);}
    }
    for(let i=scraps.length-1;i>=0;i--){
      const p=scraps[i];p.y+=p.vy*dt;p.x+=p.vx*dt;p.vy+=770*dt;p.life-=dt;
      if(p.life<=0){scraps.splice(i,1);continue;}
      c.save();c.translate(p.x,p.y);c.rotate(p.vx*p.life*.024);
      c.globalAlpha=clamp(p.life*2);
      c.beginPath();c.rect(p.u,p.v,50,50);c.clip();
      pinata(c,p.index,0,0,144);
      c.restore();
    }
    c.globalAlpha=1;
    for(let i=trails.length-1;i>=0;i--){
      const p=trails[i],u=(t-p.start)/480;
      if(u>1){trails.splice(i,1);continue;}
      c.globalAlpha=clamp((1-u)*2.6);
      text(c,'+1',p.x,p.y-50*u*scale,37*scale,'#ffef62');
      glint(c,p.x+18,p.y-50*u*scale-8,5);
    }
    c.globalAlpha=1;
  }

  function events(s,now){
    const {t,slot,last,phase}=s;
    if(phase==='hit'&&s.turn!==previousTurn){
      if(!previousTurn&&t<1800)sound.chant();
      else sound.rope();
      previousTurn=s.turn;
    }
    if(s.cheer&&s.cheer.at!==shoutAt&&phase==='hit'){
      shoutAt=s.cheer.at;
      if(s.cheer.slot===slot)sound.cheer();
    }
    if(last&&last.at!==previousHit){
      previousHit=last.at;
      if(t-last.at<520){
        papers(last.x,last.y*scaleY,18,225);
        sound.hit(last.damage===2);
      }
    }
    if(s.brokenAt&&!broken){
      broken=true;rushStarted=now;
      if(t-s.brokenAt<1400){
        sound.burst();papers(last.x,last.y*scaleY,162,600,true);
        if(!reduced())for(let i=0;i<9;i++){
          const u=(i%3-1.5)*50,v=(Math.floor(i/3)-1.5)*50;
          scraps.push({x:last.x,y:last.y*scaleY,u,v,index:Number(s.group==='6B'),
            vx:(u+22)*5+(Math.random()-.5)*180,vy:-230+v*3,life:.95+Math.random()*.55});
        }
      }
    }
    if(broken&&!landed&&now-rushStarted>=730){landed=true;sound.fall();}
    if(phase==='collect'){
      const clock=Math.ceil((s.until-t)/(s.until-t<3800?500:1000));
      if(clock!==lastClock&&clock>0){lastClock=clock;sound.tick(s.until-t<3800);}
    }
    if(!s.owners||lastBag===s.owners)return;
    for(let i=0;i<s.owners.length;i++){
      if(s.owners[i]==='.'||s.owners[i]===lastBag[i])continue;
      const k=Number(s.owners[i]),drop=candies[i];
      counter[k]=now;
      if(slot===k){
        sound.pickup(s.moves[k][2]);
        if(trails.length<6)trails.push({x:drop.x,y:drop.y*scaleY-27,start:now});
        papers(drop.x,drop.y*scaleY-12,6,132);
      }
    }
    lastBag=s.owners;
  }

  function ropes(c,s,pos,teacher,manual){
    const hit=s.phase==='hit',u=hit?0:ease((s.t-s.brokenAt)/840);
    const y=(229-u*52)*scaleY,h=(104-14*u)*scale;
    const hand=111+scale*9,hy=y-h*.43+(pos.y-190)*.23;
    const finishing=s.last?.slot===s.teacher&&s.t-s.last.at<315;
    const onDuty=s.teacher<0||hit&&s.current!==s.teacher&&!finishing;
    post(c,159,190*scaleY);post(c,812,190*scaleY);
    thread(c,159,44,812,44);thread(c,159,43,onDuty?hand:159,onDuty?hy:184*scaleY);
    if(onDuty){
      oval(c,97,y,32*scale,8*scale,'#32133366');
      c.save();c.translate(98,y);c.rotate((pos.y-190)*.0012);
      sprite(c,teacher,0,0,h,'right');
      c.restore();
      line(c,96,y-h*.39,hand,hy,11*scale,'#46273c');
      line(c,96,y-h*.39,hand,hy,7*scale,'#ffe3a7');
      oval(c,hand,hy,6*scale,6*scale,'#f4b87e');
      text(c,manual?'Tú':s.group==='3A'?'Ángel':'Emilio',99,y-h-17*scale,27*scale,'#ffe579','#31142f',134);
    }
    const grip=hit?pos.pivot:480;
    oval(c,grip,44,13,13,'#43253b');oval(c,grip,44,8,8,'#ffcc69');
    if(hit)thread(c,grip,48,pos.x,pos.y*scaleY);
    else{
      const elapsed=s.t-s.brokenAt;
      const r=ease(elapsed/580);
      const tail=480+Math.sin(elapsed*.014)*58*Math.exp(-elapsed*.0013);
      thread(c,grip,48,mix(s.last.x,tail,r),mix(s.last.y,69,r)*scaleY);
    }
  }

  function target(c,s,pos){
    const {t,last}=s;
    const age=last?t-last.at:9999;
    const shake=age<330&&!reduced()?Math.sin(age*.068)*6*(1-age/330):0;
    const x=pos.x+shake,y=pos.y*scaleY;
    const size=151*scale;
    const h=1-s.hp/s.strength;
    c.save();c.translate(x,y);
    c.rotate(pos.angle*-.36);
    if(pos.low)halo(c,0,0,size*.81,'#fff894a1');
    pinata(c,Number(s.group==='6B'),0,0,size);
    // Pestañas de papel levantadas con el cartón visible en cada rasgadura.
    c.scale(size/147,size/147);
    const dents=s.group==='6B'?[[18,23],[-25,38],[-21,-6],[10,54],[-7,26]]:
      [[-24,17],[21,-18],[3,25],[-10,-23],[6,0]];
    for(let i=0;i<Math.floor(h*6);i++){
      const [a,b]=dents[i];
      c.save();c.translate(a,b);c.rotate((i%2?1:-1)*.48);
      c.fillStyle='#562742';c.fillRect(-5,-5,11,12);c.fillRect(0,-9,4,19);
      c.fillStyle='#9c5130';c.fillRect(-3,-4,7,8);c.fillRect(-7,1,4,4);
      c.fillStyle='#f7b064';c.fillRect(-5,5,7,4);
      c.fillStyle=s.group==='6B'?'#f0f7ff':colors[i];c.fillRect(1,6,6,7+Math.round(Math.sin(t*.009+i)*2));
      c.restore();
    }
    for(let i=0;i<4;i++){
      const r=reduced()?2:2+Math.sin(t*.005+i*1.8)*5;
      glint(c,[-39,25,-24,47][i],[-25,26,23,-30][i],r);
    }
    c.restore();
    if(age>=0&&age<360){
      c.globalAlpha=1-age/360;circle(c,x,y,size*(.38+age*.00135),'#fffbcf',6);
      c.globalAlpha=1;
    }
  }

  function bat(c,k,s,pos){
    const age=s.last?.slot===k.i?s.t-s.last.at:9999;
    const wind=age<410?Math.sin(Math.min(1,age/410)*Math.PI):0;
    const x=k.x+15*scale,y=k.y-k.h*.43;
    const targetX=age<410?s.last.x:pos.x,targetY=(age<410?s.last.y:pos.y)*scaleY;
    const contact=Math.atan2(targetY-y,targetX-x);
    const u=age<=70?ease(age/70):age<410?1-ease((age-70)/340):0;
    const angle=mix(-1.94+.08*Math.sin(s.t*.006),contact+.24,u);
    const len=clamp(Math.hypot(targetX-x,targetY-y)-15,96*scale,143*scale);
    c.save();c.translate(x,y);
    if(wind>.12){
      c.strokeStyle='#ffe68dd9';c.lineWidth=9*wind;c.beginPath();
      c.arc(0,0,len,-2.02,Math.max(-1.86,angle+.32));c.stroke();
    }
    c.rotate(angle);
    c.fillStyle='#402038';c.fillRect(-16,-6,len+20,12);
    c.fillStyle='#fac453';c.fillRect(-13,-4,len+13,8);
    c.fillStyle='#fff7ab';c.fillRect(5,-4,len-6,3);
    for(let i=0;i<5;i++){c.fillStyle=colors[i];c.fillRect(20+i*10,-4,6,8);}
    c.fillStyle='#f45e55';c.fillRect(len-12,-5,13,10);c.restore();
    oval(c,x,y,6*scale,6*scale,'#ffcd91');
  }

  function actors(c,s,pos,people,now){
    const hit=s.phase==='hit',dt=s.t-s.turnAt;
    const age=s.last?s.t-s.last.at:Infinity;
    const puller=s.teacher;
    kids.length=0;
    for(let i=0;i<s.moves.length;i++){
      let [x,y,n,dx,dy]=s.moves[i];
      const finishing=age<315&&s.last.slot===i;
      const active=hit&&i===s.current;
      if(hit&&i===puller&&!active&&!finishing)continue;
      const actor=people[i],mine=i===s.slot;
      let facing=dx||dy?(Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy<0?'up':'down'):'down';
      let walk=!!(dx||dy),jump=0,progress=0;
      const chanting=s.cheer?.slot===i&&s.t-s.cheer.at<830;
      if(hit){
        const isPrevious=s.turn>1&&i===(s.current+s.moves.length-1)%s.moves.length;
        progress=active?ease((dt+160)/390):isPrevious?1-ease((dt+160)/360):0;
        if(!s.last&&active)progress=ease(s.t/650);
        const aim=finishing?s.last:pos;
        x=mix(x,aim.x-103*scale,progress);
        y=mix(y,Math.max(198+84*scale/scaleY,aim.y+107*scale/scaleY),progress);
        walk=progress>.01&&progress<.98;
        facing=progress>.5?'right':i<s.moves.length/2?'right':'left';
        const pulse=Math.sin(s.t*(.0067+.0004*(i%3))+i*2.2);
        if(!reduced())jump=finishing?Math.max(0,1-age/270)*16:chanting?
          41*Math.abs(Math.sin((s.t-s.cheer.at)*Math.PI/415)):
          (1-progress)*Math.max(0,pulse)*(.75+Math.sin(i)*.23)*22;
      }else if(s.phase==='burst'&&i===s.last.slot){
        const u=ease((s.t-s.brokenAt-200)/740);
        x=mix(s.last.x-103*scale,x,u);
        y=mix(Math.max(198+84*scale/scaleY,s.last.y+107*scale/scaleY),y,u);
        progress=1-u;walk=true;facing=u<.55?'right':'down';
      }
      const h=scale*(hit?80+progress*20:72+28*progress)*(actor.kind==='staff'?1.12:1);
      const base=y*scaleY;
      oval(c,x,base,(hit?24:20)*scale,7*scale,'#330e355e');
      if(mine){
        const ring=(hit?30:24)*scale;
        c.strokeStyle='#422039';c.lineWidth=9;c.beginPath();c.ellipse(x,base,ring,ring*.32,0,0,TAU);c.stroke();
        c.strokeStyle='#ffdf22';c.lineWidth=5;c.stroke();
      }
      kids.push({actor,x,y:base-jump*scale,h,i,mine,active,bat:finishing||active&&dt>=-55,chanting,facing,walk,n});
    }
    kids.sort((a,b)=>(!hit&&Number(a.mine)-Number(b.mine))||a.y-b.y||a.i-b.i);
    for(const k of kids){
      const {x,y,h,i,actor,walk,mine,active}=k;
      sprite(c,actor,x,y,h,k.facing,walk,s.t*.0015+i);
      if(k.bat)bat(c,k,s,pos);
      if(!hit&&walk&&!reduced()){
        for(let j=0;j<2;j++){
          const u=(s.t*.003+i+j*.5)%1;
          c.globalAlpha=(1-u)*.65;
          oval(c,x-s.moves[i][3]*u*.23,y-s.moves[i][4]*u*.18,5*u+1,3*u+1,'#ffdeb0');
        }
        c.globalAlpha=1;
      }
      if(!hit){
        const pop=reduced()?0:clamp(1-(now-counter[i])/250);
        const label=(mine?'Tú · ':'')+k.n;
        const cx=clamp(x,58,902),cy=y-h-15*scale;
        text(c,label,cx,cy,(mine?34:30)*scale*(1+pop*.27),mine?'#fff58b':'#fff8fa',mine?'#70274b':'#38233d',115);
      }else if(!active){
        const shout=Math.floor(s.t/1050)%s.moves.length===i&&(s.t%1050)<770;
        if(mine||shout||k.chanting){
          const words=['¡Dale!','¡Eso!','¡Arriba!','¡Otra!'];
          const label=k.chanting?words[(s.turn+i)%4]:mine?'Tú':words[Math.floor(s.t/1050)%4];
          text(c,label,x,y-h-16*scale,31*scale,mine?'#ffef61':'#ffffff','#4e1838',136);
          if(k.chanting){
            glint(c,x-51*scale,y-h*.8,9,'#fff055');glint(c,x+44*scale,y-h*.96,10,'#ff84b2');
          }
        }
      }
    }
    if(hit){
      target(c,s,pos);
      if(age>=0&&age<660){
        text(c,s.last.damage===2?'¡DOBLE!':'¡PAM!',s.last.x+81,s.last.y*scaleY-42-age*.065,
          (48-age*.027)*scale,'#fff147','#872342',180);
      }
    }
  }

  function drawCandies(c,s){
    const elapsed=s.t-s.brokenAt;
    for(const item of candies){
      if(s.owners[item.i]!=='.')continue;
      const p=elapsed>=2100?item:M.candyPose(item,s.last,elapsed);
      if(!p)continue;
      const x=p.x,y=p.y*scaleY;
      const up=(p.h||0)*scale+(315-s.last.y)*(scaleY-scale)*clamp(1-(elapsed-item.launch)/item.flight);
      const radius=14*scale*clamp(1-up/500,.4,1);
      oval(c,x,y,radius,radius*.36,up>60?'#4a18383d':'#4a18387a');
      candy(c,item.type,x,Math.max(20*scale,y-up-12*scale),34*scale,p.rotation);
      if(!reduced()&&elapsed>1600&&(Math.floor(elapsed/350)+item.i)%13===0)
        glint(c,Math.round(x+10),Math.round(y-22*scale),5);
    }
  }

  // Recortar el horizonte en móvil conserva la proporción de las puertas.
  // Redimensionamos el fondo una vez por orientación, nunca por fotograma.
  function plaza(c,w,h){
    if(!backdrop.naturalWidth){c.fillStyle='#864969';c.fillRect(-14,-14,w+28,h+28);return;}
    if(!background||background.width!==w+28||background.height!==h+28){
      background=document.createElement('canvas');
      background.width=w+28;background.height=h+28;
      const g=background.getContext('2d');
      g.imageSmoothingEnabled=false;
      const horizon=Math.round(164*scaleY);
      const crop=Math.round(clamp((w+28)*224/(horizon+14),480,1280));
      g.drawImage(backdrop,0,0,crop,224,0,0,w+28,horizon+14);
      g.drawImage(backdrop,0,224,crop,496,0,horizon+14,w+28,h-horizon+14);
    }
    c.drawImage(background,-14,-14);
  }

  function sidelines(c,s,people){
    if(extra<76)return;
    if(!audience.length){
      const pool=window.SchoolGame.STUDENTS.filter(p=>!people.some(a=>a.id===p.id));
      for(let i=0;i<6;i++)audience.push(pool[(s.seed+i)%pool.length]);
    }
    for(let side=0;side<2;side++){
      const x=side?960:0,sign=side?1:-1;
      // Guirnaldas al fondo para que no tapen las caras al saltar.
      for(let j=0;j<3;j++){
        const y=300+j*93,w=extra/7;
        for(let q=0;q<7;q++){
          const a=x+sign*(q*w+4),b=y+Math.sin(Math.PI*q/7)*8;
          line(c,a,b,a+sign*w,y+Math.sin(Math.PI*(q+1)/7)*8,2,'#4a2139');
          c.fillStyle=colors[(j*3+q)%colors.length];c.fillRect(a,b,w*sign*.78,10);
          c.fillStyle='#fff6ba';c.fillRect(a+sign*w*.35,b+3,3,3);
        }
      }
      for(let j=0;j<3;j++){
        const k=side*3+j,floor=292+j*93;
        const jump=reduced()?0:Math.max(0,Math.sin(s.t*.008+k*1.8))*18;
        const left=x+sign*extra*(j%2?.61:.45);
        oval(c,left,floor,19,6,'#35133766');
        sprite(c,audience[k],left,floor-jump,69,side?'left':'right');
        if(s.phase==='hit'&&(Math.floor(s.t/1170)+2)%6===k)
          text(c,side?'¡Eso!':'¡Dale!',left,floor-jump-84,26,'#fff572','#551645',extra-9);
      }
    }
  }

  function flash(c,s){
    const u=(s.t-s.brokenAt)/590;
    if(reduced()||u<0||u>1)return;
    c.save();c.translate(s.last.x,s.last.y*scaleY);
    const r=scale*(95+295*ease(u));
    c.globalAlpha=(1-u)*.91;
    halo(c,0,0,r,'#fffbc2');
    for(let j=0;j<19;j++){
      c.rotate(TAU/19);c.fillStyle=j%2?'#fffcc9c2':'#ffc355c7';
      c.beginPath();c.moveTo(28,1);c.lineTo(r*(j%3?.87:1.22),-11);
      c.lineTo(r*.78,14);c.fill();
    }
    c.restore();
  }

  function render(canvas,s,people,now){
    const c=canvas.getContext('2d');
    const dt=Math.min(.05,(now-lastTime)*.001||0);lastTime=now;
    const w=canvas.width,h=canvas.height;
    scaleY=h/M.HEIGHT;scale=clamp(Math.sqrt(scaleY),1,1.67);
    extra=(w-M.WIDTH)*.5;
    c.imageSmoothingEnabled=false;
    events(s,now);
    c.save();
    const age=s.last?s.t-s.last.at:1000;
    if(!reduced()&&age>=0&&age<215){
      const d=(1-age/215)*(s.hp?4:11);
      c.translate(Math.round(Math.cos(age*.1)*d),Math.round(Math.sin(age*.06)*d));
    }
    plaza(c,w,h);
    c.translate(extra,0);
    sidelines(c,s,people);
    if(!reduced())for(let i=0;i<17;i++){
      glint(c,Math.round(56+i*53),Math.round((10+Math.sin(i*1.15)*5)*scaleY),2+Math.cos(now*.003+i*1.6)*3);
    }
    const pos=M.pendulum(s,s.t);
    const teacher=s.teacher<0?teachers[Number(s.group==='6B')]:people[s.teacher];
    ropes(c,s,pos,teacher,s.teacher===s.slot);
    if(s.phase==='burst')flash(c,s);
    if(s.owners)drawCandies(c,s);
    actors(c,s,pos,people,now);
    updateFX(c,dt,now);
    if(s.phase==='burst'&&s.t-s.brokenAt<880)
      text(c,'¡A juntar dulces!',480,72*scaleY,72*scale,'#fff075','#702143',786);
    c.restore();
    return pos;
  }
  return {render,card,portrait,candy,reset};
}
