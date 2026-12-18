// Escenografía de la Copa. Las coordenadas se comparten con el motor.
// Los letreros se proyectan después de dibujar para mantener su nitidez.
const ink='202e58',navy='334c8c',foam='fff6dd',coral='ff586c',lemon='ffcd36',mint='45deb4',pool='11c6d7';
const plum='956cea',violet='673999',ice='e8fcff',orange='ef8126',gum='f680b4';
const laneColors=[coral,lemon,'47ceb6'];
const confetti=[coral,lemon,mint,plum,gum,'f6ffdb','56cfff'];
const TAU=Math.PI*2;
const clamp=(n,min,max)=>Math.max(min,Math.min(n,max));
const nowSec=t=>t*.001;
const upright=(x,y,z,yaw=0,pitch=0,roll=0)=>({x,y,z,c:Math.cos(yaw),s:Math.sin(yaw),a:0,b:0,
  cp:Math.cos(pitch),sp:Math.sin(pitch),roll,cr:Math.cos(roll),sr:Math.sin(roll),pivot:0});
function at(box,X=0,Y=0,Z=0,yaw=0,pitch=0,roll=0){
  const rot=upright(X,Y,Z,yaw,pitch,roll);
  return (x,y,z,w,h,d,c,light=1,fx=0)=>box(x-w/2,y,z-d/2,w,h,d,c,light,fx,rot);
}
function star(b,x,y,z,k=.25,hue=lemon){
  for(const [dx,dy,w,h] of [[0,2,1,2],[0,.9,3,1.3],[0,0,5,1],[-1,-1.66,1.2,1.7],[1,-1.66,1.2,1.7]])
    b(x+dx*k,y+dy*k,z,w*k,h*k,k,hue,1.17);
}
function cloud(b,x,y,z,k=1,cheeks=0){
  b(x,y,z,3.15*k,.67*k,1.6*k,'c6ebfa',1.02);
  b(x,y+.25*k,z,3.69*k,.461*k,1.32*k,'dbf2ff',1.05);
  b(x-.25*k,y+.59*k,z,2.09*k,.586*k,1.33*k,'fffefe',1.11);
  b(x+.166*k,y+.812*k,z,1.132*k,.681*k,1.24*k,'fffefe',1.1);
  if(!cheeks)return;
  for(const s of [-1,1]){
    b(x+s*.414*k,y+.54*k,z+.829*k,.112*k,.166*k,.11*k,ink);
    b(x+s*.766*k,y+.31*k,z+.87*k,(.255+cheeks*.21)*k,(.146+cheeks*.137)*k,.16*k,'ff93a2');
  }
  b(x,y+.373*k,z+.863*k,.169*k,.177*k,.083*k,ink);
}
function pencil(b,x,y,z,k,body=lemon){
  b(x,y,z,.72*k,.65*k,.72*k,coral);
  b(x,y+.609*k,z,.779*k,.331*k,.779*k,'95b8cf');
  b(x,y+.712*k,z,.795*k,.104*k,.795*k,ice);
  b(x,y+.94*k,z,.69*k,3.7*k,.69*k,body);
  b(x-.182*k,y+1.02*k,z+.345*k,.092*k,3.52*k,.028*k,'fff5a6',1.11);
  b(x,y+4.608*k,z,.55*k,.27*k,.55*k,'ffd28e');
  b(x,y+4.875*k,z,.323*k,.274*k,.323*k,foam);
  b(x,y+5.124*k,z,.167*k,.196*k,.167*k,ink);
}
function arch(b,x,z,h,w,c){
  for(const s of [-1,1]){
    b(x+s*w/2,0,z,.4,h,.63,c);
    b(x+s*w/2,.134,z,.575,.46,.727,foam);
    b(x+s*w/2,h-.29,z,.672,.373,.742,foam);
    b(x+s*w/2,h+.21,z,.323,.53,.353,c);
    b(x+s*w/2,h+.72,z,.46,.23,.46,lemon);
  }
  b(x,h-.17,z,w+.44,.614,.675,c);
  b(x,h-.117,z+.331,w+.32,.11,.101,foam);
  b(x,h+.398,z,w-.483,.245,.641,c);
}
function flags(b,x,y,z,wind=1,k=.58){
  b(x,y,z,.085,3,.085,navy);
  b(x,y+2.94,z,.207,.214,.209,lemon);
  for(let j=0;j<3;j++)b(x+wind*(j+.65)*k,y+2.77-k*(1.5-.366*j),z,k, k*(1.55-.366*j),.095,j===1?foam:coral);
}
function crown(b,x,y,z,k){
  b(x,y,z,2.88*k,.518*k,1.15*k,orange,1.18,3);
  b(x,y+.17*k,z,3.024*k,.205*k,1.209*k,lemon,1.16,3);
  for(const s of [-1,0,1]){
    b(x+s*1.196*k,y+.407*k,z,.31*k,(s?.55:.72)*k,.77*k,'ffbf21');
    star(b,x+1.189*s*k,y+1.36*k,z,k*.204,'ffdc46');
    b(x+s*.815*k,y+.208*k,z+.623*k,.18*k,.149*k,.137*k,s?coral:'61eeee');
  }
  pencil(b,x,y+.808*k,z-.213*k,k*.338);
}
function tree(b,x,y,z,k,variant){
  b(x,y,z,.39*k,2.43*k,.393*k,'835143');
  b(x,y+1.75*k,z,2.454*k,1.51*k,2.28*k,variant?6:'33b591');
  b(x+.13*k,y+2.86*k,z,1.88*k,1.04*k,1.85*k,variant?'98d751':'74d27e');
  b(x-.215*k,y+3.752*k,z,1.017*k,.457*k,1.041*k,'b9e363');
}
function school(draw,x,y,z,k=1){
  const b=(a,u,c,w,h,d,t,...fx)=>draw(x+(a-x)*k,y+(u-y)*k,z+(c-z)*k,w*k,h*k,d*k,t,...fx);
  b(x,y-1,z,26,1,16,'67c3a0');
  b(x,y,z+2.3,19,.095,7,5);
  b(x,y,z,14,4.3,3,'fff3db');
  b(x,y,z+1.494,14,1.234,.114,'5676a5');
  for(let j=0;j<6;j++){
    b(x,y+4.289+j*.287,z,14-2.22*j,.292,3,foam);
    for(const s of [-1,1])b(x+s*(6.81-j*1.109),y+4.31+j*.29,z,1.355,.312,3.79,'5b7999');
  }
  for(let j=-2;j<=2;j++){
    if(!j){b(x,y+.102,z+1.52,1.41,2.663,.113,navy);continue;}
    b(x+j*2.5,y+1.508,z+1.516,1.86,1.34,.126,'407fa3');
    b(x+j*2.5,y+2.145,z+1.587,1.83,.049,.046,'b1e6ed');
    b(x+j*2.5,y+1.498,z+1.588,.068,1.336,.051,foam);
  }
  for(let j=-1;j<=1;j++){
    b(x+j*4.5,y+.422,z+3,2.686,.16,.706,ice);
    b(x+j*4.5,y+.646,z+2.705,2.686,.343,.124,ice);
    for(const s of [-1,1])b(x+j*4.5+s*1.1,y,z+3,.127,.472,.332,navy);
  }
  for(const s of [-1,1]){
    tree(b,x+s*9,y,z,1.44,true);tree(b,x+s*11,y,z+2,.89,false);
    b(x+s*8,y,z+5,.105,4.69,.105,navy);
    b(x+s*8+.96,y+3.72,z+5,1.92,.888,.091,coral);
  }
}
function bell(b,x,z){
  for(const s of [-1,1]){
    b(x+s*2,-9,z,.8,17,.91,'ffcf96');
    b(x+s*2,2.5,z,.83,.73,.981,foam);
  }
  b(x,7.928,z,5.67,.676,3.33,navy);
  for(let i=0;i<5;i++)b(x,8.54+i*.46,z,5.1-i*.907,.489,3.26-i*.49,i%2?coral:'e34757');
  b(x,5.244,z,2.103,1.954,1.964,'ffb320',1.14);
  b(x,5.165,z,2.665,.429,2.653,lemon);
  b(x,6.863,z,1.308,.87,1.295,lemon);
  b(x,4.735,z,.71,.633,.709,orange);
  star(b,x,9.27,z+1.53,.241);
  flags(b,x,10.633,z);
}
function balloon(b,x,y,z,c){
  b(x,y,z,2.635,3.776,2.733,c);
  b(x,y+.586,z,3.695,2.546,3.413,c);
  b(x,y+1.03,z,3.721,.684,3.496,foam);
  b(x-.881,y+2.208,z+1.7,.619,.623,.12,'ffe7db');
  for(const s of [-1,1])b(x+s*.48,y-1.291,z,.077,1.613,.076,navy);
  b(x,y-1.968,z,1.285,.82,1.39,5);
}
function islands(R,stage,light){
  const racing=stage===0;
  R.sector(0,0,racing?-66:0,racing?230:125,box=>{
    const b=at(box);
    if(stage>0){
      // Nubes más profundas y patios en miniatura vistos desde las alturas.
      const far=stage===1?-13.65:-19;
      const campus=(x,z,k)=>{
        cloud(b,x,-8.94,z,4.39*k);
        cloud(b,x+1.83*k,-9.9,z+1.88*k,3.22*k);
        school(b,x,-8.04+4.16*k,z,.51*k);
      };
      campus(0,far,.82);
      for(const s of [-1,1]){
        campus(s*16.1,s*1.53,.69);
        balloon(b,s*10,-3.41,far*.57,s<0?coral:plum);
        balloon(b,s*8.53,-5.12,10.31,s>0?gum:mint);
      }
      for(let i=0;i<(light?14:31);i++){
        const u=i*2.41,r=10.79+(i%11)*1.14;
        cloud(b,Math.sin(u)*r,-10-i%9,Math.cos(u)*r,1.12+i%6*.392);
      }
      if(!light)for(let j=0;j<46;j++){
        const a=2.39*j,r=9.85+j%9;
        const x=Math.cos(a)*r,z=Math.sin(a)*r;
        const t=at(box,x,-2.73-j%4,z,a,.97,a*.6);
        t(0,0,0,.164,.299,.091,confetti[j%7],1.09);
      }
      return;
    }
    for(let j=0;j<(racing?64:36);j++){
      const k=(j*311+91)%113;
      const z=racing?25-j*3.56:Math.cos(j*1.271)*((k%38)+22);
      const x=racing?(j%2?1:-1)*(15+k%35):Math.sin(j*1.271)*((k%38)+22);
      cloud(b,x,-10+k%21,z,1.31+(k%13)*.328);
      if(j%7===1&&!light)balloon(b,x,-2+k%14,z-3,confetti[j%6]);
    }
    for(let j=0;j<12;j++){
      const s=j%2?1:-1;
      const z=racing?12-j*17:-24+6*j;
      cloud(b,s*(12+(j*7)%19),-8-j%2,z,2+j%3);
    }
    if(!racing){
      school(b,-10,-11,-8);cloud(b,-10,-12.94,-6,4.93);
      school(b,14,-14,11);cloud(b,13,-15.73,9,5.24);
      balloon(b,7,2,-21,coral);
      cloud(b,0,-6,-20,4.26);cloud(b,4,-8,19,5.3);
      for(const s of [-1,1])for(let j=0;j<4;j++)cloud(b,s*(9+j*4),-7-j*1.4,j*7-11,1.43+j*.9);
    }else{
      for(const [side,s] of [[-1,20],[1,66],[-1,107],[1,158]]){
        school(b,side*22,-10,-s);cloud(b,side*22,-11.92,-s+1,5.29);
      }
      for(const s of [-1,1])bell(b,s*9.59,-132);
      bell(b,0,-164);cloud(b,0,-8,-165,6.11);
    }
  });
}
function launchMarks(b,M,s,kind){
  const edge=kind==='bridge',center=s-(edge?1.28:2.31);
  for(let i=0;i<3;i++){
    const x=M.center(i);
    b(x,.019,-center,3.96,.025,edge?1.87:1.72,ink);
    b(x,.044,-center,3.793,.016,edge?1.705:1.556,kind==='mill'?plum:'008c9b');
    for(let n=0;n<2;n++)for(let j=0;j<3;j++)for(const u of [-1,1]){
      b(x+u*(.158+.32*j),.061,-center-.554+.176*j+.663*n,.343,.022,.345,n?foam:lemon);
    }
  }
}
function gaps(R,M,light){
  const [start,edge,end,exit]=M.BRIDGE,[pad,lift,land]=M.PADS;
  R.sector(0,0,-edge,11,box=>{
    const b=at(box);
    for(let n=start;n<exit;n++){
      if(n>=edge&&n<end)continue;
      const cap=n===edge-1||n===end;
      b(0,-.578,-n-.5,13.61,.386,.92,'933e4c');
      b(0,-.205,-n-.5,13.6,.212,.92,n%2?'faae58':'ffd68d');
      for(const u of [-1,1]){
        b(u*6.135,-.572,-n-.5,.418,.286,1.013,ink);
        b(u*6.129,.01,-n-.5,.219,.045,.249,navy);
        if(!light)b(u*3.98,.01,-n-.66,1.211,.014,.084,'ee9257');
      }
      if(cap)for(let k=0;k<18;k++)b((k-8.5)*.75,.044,-n-(n===end?.152:.848),.749,.031,.252,k%2?coral:foam);
    }
    for(const u of [-1,1]){
      for(const [from,to] of [[start,edge],[end,exit]]){
        for(const z of [from+.19,to-.19]){
          b(u*6.61,-.92,-z,.423,2.112,.431,navy);
          b(u*6.61,1,-z,.483,.253,.501,lemon);
          b(u*6.61,.655,-z,.493,.198,.499,foam);
        }
        for(const y of [.405,.828])b(u*6.617,y,-(from+to)/2,.121,.127,to-from-.294,'ffe4a5');
      }
      cloud(b,u*5.637,-3.51,-edge-.91,1.31);
    }
    launchMarks(b,M,edge,'bridge');
  });
  R.sector(0,0,-lift,10,box=>{
    const b=at(box);
    b(0,-1.049,-pad-1,13.53,.311,2,navy);
    for(let i=0;i<3;i++){
      const x=M.center(i);
      for(let n=0;n<3;n++)b(x,-.782+n*.215,-pad-1,2.387+n%2*.314,.091,1.428,n%2?plum:foam);
      b(x,-.754,-land-.15,4.26,.71,.314,laneColors[i]);
      for(let j=0;j<3;j++)b(x,.02,-land-.4-j*.411,2.664-j*.8,.024,.233,foam);
    }
    for(const u of [-1,1]){
      cloud(b,u*6.142,-2.74,-lift-1.92,1.644);
      flags(b,u*6.687,-.352,-pad+.52,u,.526);
    }
  });
  for(const h of M.challenges){
    if(!h||h.kind==='bridge'||h.kind==='pad')continue;
    R.sector(0,0,-h.s,9,box=>{
      const b=at(box);
      launchMarks(b,M,h.s,h.kind);
      if(h.kind==='mill'){
        for(let i=0;i<3;i++)for(let j=0;j<16;j++){
          const a=j*TAU/16;
          b(M.center(i)+1.58*Math.cos(a),.024,-h.s+1.58*Math.sin(a),.263,.019,.258,j%2?foam:lemon);
        }
      }else{
        for(let j=0;j<22;j++)b((j-10.5)*.61,.024,-h.s,.61,.013,1.04,j%2?navy:lemon);
      }
      for(const u of [-1,1]){
        if(h.kind==='gear'){
          b(u*7.62,-1.753,-h.s,.832,2.791,.831,plum);
          b(u*7.62,-.58,-h.s,2.231,.573,.816,navy);
        }else if(h.kind==='fence'){
          b(u*6.788,-.68,-h.s,.495,2.002,.531,navy);
          b(u*6.788,1.164,-h.s,.62,.236,.621,foam);
          star(b,u*6.788,1.911,-h.s,.256);
        }else flags(b,u*6.881,.076,-h.s,u,.49);
      }
    });
  }
}
function course(R,M,light){
  gaps(R,M,light);
  for(let i=0;i<12;i++){
    const start=i*14-6;
    R.sector(0,0,-start-7,14,box=>{
      const b=at(box);
      const palettes=[['43cad8','53d2dc'],['a491e5','b29fec'],['51cfa9','70dbbb'],['f98a90','fb9b91'],['6893df','80a0ef']];
      for(let j=start;j<start+14&&j<160;j++){
        if((j>=57&&j<64)||(j>=86&&j<94)||(j>=115&&j<120))continue;
        if(j>=M.BRIDGE[0]&&j<M.BRIDGE[3]||j>=M.PADS[0]&&j<M.PADS[2])continue;
        const [a,c]=palettes[Math.min(4,Math.max(0,Math.floor((j-7)/29)))];
        const y=M.ramp(j+.5),ramp=M.ramp(j+1)-M.ramp(j);
        const pl=at(box,0,y,-j-.5,0,Math.atan(ramp));
        const finish=j>=146;
        if(finish||j===0||j===1){
          for(let k=0;k<12;k++)pl((k-5.5)*1.133,-.76,0,1.137,.76,1.004,(k+j)%2?foam:navy);
        }else{
          pl(0,-.81,0,13.57,.81,1.018+Math.abs(ramp)*.114,j%4<2?c:a);
          if(j%3!==1)for(const s of [-1,1])pl(s*2.2,.011,0,.113,.018,.795,'f6f5dd');
        }
        const accent=finish?lemon:Math.floor(j/2)%2?coral:foam;
        for(const s of [-1,1]){
          pl(s*6.583,-.25,0,.427,.29,1.029+Math.abs(ramp)*.133,accent);
          if(!light)pl(s*6.657,-1.16,0,.27,.916,1.029+Math.abs(ramp)*.13,navy);
        }
      }
      for(const s of [-1,1]){
        if(i===1||i===8||i===10){
          const h=at(box,s*8,-3,-start-2,0,0,-s*.21);
          pencil(h,0,0,0,1.96,i===1?lemon:i===8?coral:mint);
        }else flags(b,s*6.88,M.ramp(start+4)-.36,-(start+4),s,.49);
        if(!light){
          cloud(b,s*8.977,-2.469,-start-6,1.543);
          b(s*7.33,-1.01,-start-4,.495,1.27,.495,plum);
        }
      }
    });
  }
  for(const [j,s] of M.pencils.entries()){
    R.sector(0,M.ramp(s),-s,12,box=>{
      const b=at(box),y=M.ramp(s);
      const mark=j%2?1:-1;
      for(let i=0;i<10;i++){
        b(-mark*(j<2?.68+i*.622:1.589+i*.51),y+.016,-s,.34,.047,.47,i%2?lemon:'f7fcff');
      }
      if(j<2){
        b(-mark*4.248,y+5.571,-s,4.949,.279,.391,plum);
        b(-mark*6.633,y,-s,.276,5.788,.401,plum);
      }
    });
  }
  for(const [g,line] of M.GATES.entries()){
    R.sector(0,0,-line+3,10,box=>{
      const b=at(box);
      for(const side of [-1,1]){
        b(side*6.096,.034,-line+6,1.087,.052,.52,foam);
        flags(b,side*6.591,.047,-line+6,side,.41);
      }
      for(let j=0;j<3;j++){
        const x=M.center(j),c=laneColors[j];
        b(x,.031,-line+1.353,3.785,.034,1.553,c);
        for(const s of [-1,1])for(let k=0;k<3;k++)
          b(x+s*(.128+.261*k),.073,-line+1.075+.255*k,.321,.025,.287,foam);
        if(g===3){
          b(x,.081,-line+.72,3.756,.15,2.272,c);
          b(x,.184,-line+.72,3.155,.141,1.89,foam);
          b(x,.312,-line+.72,2.288,.038,1.566,c);
        }
      }
    });
  }
}
function ringBase(R,stage){
  R.sector(0,0,0,15,box=>{
    const b=at(box);
    if(stage===1){
      for(let j=0;j<4;j++)for(const s of [-1,1]){
        b((j-1.5)*3,-.69,s*6.124,2.99,.622,.291,j%2?foam:lemon);
        b(s*6.124,-.69,(j-1.5)*3,.291,.623,2.99,j%2?lemon:foam);
      }
      for(const x of [-1,1])for(const z of [-1,1]){
        b(x*6.295,-1.25,z*6.295,.979,1.097,.98,'e9964e');
        flags(b,x*6.3,-.263,z*6.3,x);
      }
    }else{
      for(let i=0;i<56;i++){
        const pl=at(box,0,(i%4<2?.004:0),0,i*TAU/56);
        pl(0,-.742,5.32,.824,.733,3.49,i%4<2?'51ddd0':'3acbbd');
        pl(0,-1.137,5.386,.849,.47,3.556,i%4<2?plum:violet);
        pl(0,-.385,7.035,.844,.436,.295,i%4<2?coral:foam);
        pl(0,-.51,3.634,.447,.535,.22,i%4<2?lemon:foam);
        if(i%2===0)pl(0,.012,5.351,.062,.025,2.787,'98f7dd');
      }
      for(let i=0;i<8;i++){
        const h=at(box,0,0,0,i*TAU/8);
        h(0,-.934,2.063,.342,.555,3.127,navy);
        h(0,-.491,2.093,.32,.136,3.265,plum);
      }
      b(0,-1.09,0,2.112,2.49,2.111,coral);
      b(0,.941,0,2.206,.613,2.205,lemon);
      b(0,1.541,0,1.806,.118,1.806,ink);
      b(0,1.63,0,1.213,.051,1.215,'ffbd62');
      for(const s of [-1,1]){
        b(s*1.057,.392,0,.061,.273,1.332,foam);
        b(0,.392,s*1.057,1.331,.273,.061,foam);
      }
      star(b,0,.624,1.071,.15);
    }
  });
}
// Toda puerta arranca cerrada. El servidor comunica el momento en que
// acepta un cruce. La posición interpolada cubre un paquete que se perdió.
export function doorOpening(M,v,g,lane){
  let amount=0;
  for(const a of v.actors){
    // Una nube puede describir un arco sobre el borde de salida. Ya se
    // validó ese paso. Los compañeros remotos también transmiten el giro.
    if(a.left||a.online===false||a.gate>g||a.fx||Math.abs(a.spin||0)>.08)continue;
    const gap=M.GATES[g]+a.z;
    if(gap>M.DOOR_FACE+.03||gap<=-M.DOOR_EXIT+.015)continue;
    const at=a.door?.at??a.doorAt;
    const pick=a.door?.pick??M.doorway(a.x);
    if(pick!==lane)continue;
    if(gap<M.DOOR_FACE-.025)amount=1;
    else if(at)amount=Math.max(amount,M.smooth(clamp(((a.doorClock??v.t)-at)/M.OPEN_MS,0,1)));
  }
  return amount;
}
// El engrane lateral tiene un núcleo fijo. Los dientes de las tres ruedas
// de la pista y las palas giran con el reloj físico, incluso en modo ligero.
function sprocket(box,b,x,z,angle,c,light){
  const y=1.229;
  const wheel=at(box,x,y,z,0,0,angle);
  for(let j=0;j<4;j++){
    const arm=at(box,x,y,z,0,0,angle+j*TAU/8);
    arm(0,-.988,0,1.039,1.976,.658,c);
    for(const u of [-1,1])arm(0,u*1.147-.212,0,.478,.424,.644,c);
  }
  wheel(0,-.685,.37,1.363,1.37,.184,foam);
  b(x,y-.51,z+.517,1.028,1.03,.185,navy);
  if(!light){
    for(const u of [-1,1])b(x+u*.207,y+.053,z+.623,.122,.222,.075,ice);
    b(x,y-.228,z+.631,.29,.118,.072,lemon);
  }
}
function agilityProps(box,b,M,v,s,light){
  const t=v.t,p=v.p;
  if(s<M.GEAR+1&&s>M.GEAR-40){
    const z=-M.GEAR,a=M.gearAngle(t),rod=at(box,0,.334,z,0,a);
    rod(0,-.29,0,14.468,.58,.58,coral);
    for(let j=0;j<15;j++)rod((j-7)*.92,-.303,0,.409,.606,.614,foam);
    for(let i=0;i<3;i++){
      const x=M.center(i);
      rod(x,-.366,0,1.135,.732,.73,navy);
      for(let j=0;j<6;j++){
        const tooth=at(box,x,.334,z,0,a+j*TAU/6);
        tooth(0,.291,0,1.167,.323,.3,j%2?lemon:orange);
        if(!light)tooth(0,.555,0,.58,.077,.312,foam);
      }
    }
    for(const u of [-1,1])sprocket(box,b,u*7.586,z,u*a,u<0?lemon:mint,light);
  }
  if(s>M.PADS[0]-39&&s<M.PADS[1]+1){
    for(let i=0;i<3;i++){
      const x=M.center(i),z=-M.PADS[0]-1;
      const press=p.fx?.mode==='pad'&&M.lane(p.fx.ox)===i?.19*Math.sin(Math.PI*clamp((t-p.fx.t)/342,0,1)):0;
      const y=.014-press;
      b(x,y-.389,z,4.141,.322,1.992,navy);
      b(x,y-.146,z,4.004,.165,1.96,laneColors[i]);
      b(x,y+.02,z,3.375,.035,1.71,foam);
      b(x,y+.059,z,3.104,.015,1.543,'6547b5');
      const tile=at(box,x,y+.094,z,0,-Math.PI*.5);
      star(tile,0,-.171,0,.227,lemon);
      for(const u of [-1,1]){
        b(x+u*1.147,y+.084,z,.161,.022,.76,foam);
        b(x+u*1.147,y+.084,z-.23,.412,.023,.223,foam);
      }
    }
  }
  if(s>M.MILLS-41&&s<M.MILLS+2.052){
    for(let i=0;i<3;i++){
      const x=M.center(i),z=-M.MILLS,m=at(box,x,0,z,M.millAngle(i,t));
      const color=i===1?'e7519c':'eb5666';
      m(0,.188,0,2.681,.287,.328,color);
      for(const u of [-1,1]){
        m(u*1.206,.087,0,.462,.508,.481,color);
        m(u*1.182,.201,0,.485,.162,.492,foam);
        m(u*.783,.159,0,.219,.342,.364,lemon);
      }
      m(0,.017,0,.837,.689,.826,navy);
      m(0,.521,0,.874,.151,.873,lemon);
      m(0,.672,0,.449,.075,.441,foam);
    }
  }
  if(s>M.FENCE-33&&s<M.FENCE+.64){
    const z=-M.FENCE;
    b(0,.298,z,13.236,.28,.307,navy);
    for(let j=0;j<20;j++)b((j-9.5)*.657,.227,z,.651,.445,.369,j%2?coral:foam);
  }
}
function obstacles(box,M,v,t,light,leaves){
  const b=at(box),p=v.p,s=-p.z;
  agilityProps(box,b,M,v,s,light);
  for(let i=0;i<M.pencils.length;i++){
    const h=M.hazard(i,v.t);
    if(h.s<s-1||h.s>s+37)continue;
    if(i<2){
      const pen=at(box,h.x,h.y+.036,-h.s,0,0,h.tilt);
      pencil(pen,0,0,0,1.08,i===0?lemon:mint);
      b(h.x,h.y+.157,-h.s,1.993,.705,.955,coral);
      b(h.x,h.y+.76,-h.s,2.02,.089,1.061,foam);
    }else{
      b(h.x,.009,-h.s,5.289,.906,1.06,gum);
      b(h.x,.009,-h.s,2.89,.958,1.168,foam);
      b(h.x,.088,-h.s,2.446,.73,1.209,navy);
    }
  }
  for(const [g,line] of M.GATES.entries()){
    const ahead=line-s;
    if(ahead>65||ahead< -15)continue;
    for(let j=0;j<3;j++){
      const x=M.center(j),color=laneColors[j],side=j%2?1:-1;
      const selected=p.gate===g+1&&p.route===j;
      const hit=p.fx?.mode==='wrong'&&p.gate===g&&M.lane(p.fx.ox)===j;
      const impact=hit?clamp((v.t-p.fx.t)/640,0,1):0;
      const open=selected?clamp((v.t-p.passed+60)/310,0,1):0;
      if(M.isDoor(g)){
        if(p.gate<=g&&ahead>=-M.DOOR_EXIT+.01){
          arch(b,x,-line,3.242,3.925,color);
          const key=g*3+j;
          let swing=doorOpening(M,v,g,j);
          if(swing)leaves.set(key,{t:v.t,swing});
          else if(leaves.has(key)){
            const prev=leaves.get(key),dt=v.t-prev.t;
            if(dt<0||dt>260)leaves.delete(key);
            else swing=prev.swing*(1-M.smooth(dt/260));
          }
          for(const u of [-1,1]){
            const leaf=at(box,x+u*1.83,.029,-line,u*swing*Math.PI*.5);
            leaf(-u*.868,0,0,1.748,1.926,.26,color);
            leaf(-u*.871,1.572,0,1.651,.151,.279,foam);
            leaf(-u*.86,.138,0,1.659,.151,.279,foam);
            leaf(-u*1.437,.805,0,.289,.281,.431,'fff4b9');
          }
        }
        if(hit&&impact<1){
          const d=Math.sin(Math.PI*impact);
          b(x,1,-line+.97*d,1.133,.655,2.3*d,ink);
          b(x,.54,-line+2.211*d,2.101,1.546,1.092,coral);
          b(x,.638,-line+1.927*d,2.452,.817,.928,coral);
          b(x-.465,1.769,-line+2.754*d,.831,.151,.093,foam);
        }
      }else if(g===1){
        const bend=hit?Math.sin(impact*Math.PI)*1.14:0;
        const bridge=at(box,x,-.075,-line,0,bend,selected?0:Math.sin(t*2+j*2.05)*.115);
        bridge(0,-.453,-3.5,3.756,.504,7.112,j===1?'ffcf57':'ffd68a');
        bridge(0,-.523,-3.5,3.779,.219,7.078,color);
        for(let n=0;n<14;n++){
          const w=n%2?.456:.831;
          bridge(-1.818+w*.5,.051,-.26-n*.5,w,.02,.105,ink);
        }
        bridge(1.533,.051,-3.5,.151,.022,6.649,'f39736');
      }else if(g===2){
        for(let k=0;k<2;k++){
          const di=at(box,x,0,-line-(k?5.94:1.99),side*t*(k?1:-1)+j);
          for(let i=0;i<5;i++){
            const w=[2.32,3.788,4.112,3.788,2.32][i];
            di(0,-.51,.778*(i-2),w,.514,.782,color);
            di(0,-.693,.778*(i-2),w,.204,.782,navy);
          }
          di(0,.005,0,.65,.038,3.337,foam);di(0,.005,0,3.336,.038,.693,foam);
          di(0,.041,0,1.336,.028,1.318,color);
        }
        if(!light&&j!==1)for(let k=0;k<7;k++){
          const dx=(Math.sin(k*.98)+1.1)*1.26+.1;
          b(x+(j-1)*(3.3+Math.sin(k*.49)),.16+Math.sin(k*1.14+t)*.46,-line-1.211*k,dx*.32,dx*.32,dx*.32,k%2?'8cdaff':'8f76ee',1.12);
        }
      }else if(g===3){
        const shrink=selected?Math.max(0,.55-Math.abs(open-.31))*.5:0;
        for(let k=0;k<4;k++)b(x,-.198+k*.251-shrink,-line,2.827,.119,.521,k%2?navy:foam);
      }
    }
  }
  if(s<M.FINISH-62){
    const k=(M.FINISH-s-62)/94;
    const beacon=(x,y,z,w,h,d,c,l=1)=>b(x,y,z,w,h,d,c,l,4);
    crown(beacon,0,9.72+10.6*k,-M.FINISH,3.19+2.28*k);
  }
  if(s>=M.FINISH-69)crown(b,0,2.498+Math.sin(t*2.94)*.102,-M.FINISH,1.151);
  if(p.fx&&['wrong','void'].includes(p.fx.mode)){
    const k=(v.t-p.fx.t)/p.fx.duration;
    if(k>.21){
      const y=M.mix(p.fx.mode==='void'?-2.9:.287,-.267,clamp((k-.65)*3.2,0,1));
      cloud(b,p.fx.x,y,-p.fx.s+.26,.846,Math.max(.06,Math.sin(k*3.9-.89)));
    }
  }
}
function arena(box,M,v,t){
  const b=at(box);
  if(v.stage===1){
    const drop=v.locked?clamp((v.t-(v.end-1500))/1500,0,1):0;
    const colors=['fd8f88','77e0b8','bb9cfb','ffda63'];
    for(let i=0;i<16;i++){
      const [x,z]=M.site(i),fall=drop&&Number(v.q.options[i])!==v.safe;
      const tremble=fall&&drop<.19?.073*Math.sin(t*74):0;
      const h=fall?-Math.pow(Math.max(0,drop-.16),2)*53:0;
      if(h< -8)continue;
      const tone=colors[(i%4+(i>>2)*3+1)%4];
      const tile=at(box,x+tremble,h,z);
      tile(0,-.86,0,2.954,.767,2.954,fall?gum:drop?mint:tone);
      tile(0,-.19,0,2.833,.194,2.833,drop&&!fall?'7bffc3':tone,1.14);
      tile(-.73,.012,-1.26,1.01,.027,.118,foam);
      tile(-1.264,.012,-.969,.13,.031,.614,foam);
      tile(0,-1.091,0,2.801,.278,2.807,'cb8652');
    }
  }else{
    const angle=M.angleAt(v.ring,v.t),h=.059+Math.max(0,1-v.t/1150)*2.711;
    const pen=at(box,0,h,0,-angle);
    pen(0,.025,4.129,.861,.67,5.423,lemon);
    pen(0,.058,4.096,.795,.682,5.319,'ffc529');
    pen(.167,.732,4.183,.179,.032,5.036,foam);
    pen(0,-.015,6.66,.963,.743,.492,'a0c2e7');
    pen(0,.024,6.899,.967,.755,.095,foam);
    pen(0,.013,7.344,.926,.718,.864,coral);
    pen(0,.039,1.311,.701,.621,.667,'f9c186');
    pen(0,.108,.795,.471,.45,.403,ink);
    pen(0,.122,.549,.217,.285,.221,navy);
    const warning=v.end-v.t;
    for(let i=0;i<12;i++){
      const l=at(box,0,0,0,i*TAU/12);
      l(0,.058,7.032,.378,.128,.301,warning<950&&Math.sin(warning*.019)>0?coral:foam,1.17);
    }
    for(let i=1;i<=3;i++){
      const mark=at(box,0,0,0,-angle-i*.156);
      mark(0,.051,5.361,.115,.04,2.576,i===1?'ec7841':'ffe5a7');
    }
  }
}
function plinth(R){
  R.sector(0,0,0,16,box=>{
    const b=at(box);
    for(let i=0;i<28;i++){
      const piece=at(box,0,(i%2)*.002,0,TAU*i/28);
      piece(0,-.343,.886,.42,.346,1.824,i%2?'ffe8ac':'ffefc9');
      piece(0,-.589,1.74,.416,.514,.195,coral);
      piece(0,-.557,1.749,.416,.185,.224,i%2?lemon:foam);
      piece(0,-.831,1.654,.401,.279,.212,navy);
    }
    b(0,-.98,0,2.247,.684,2.221,plum);
    for(const s of [-1,1]){
      const h=at(box,s*2.73,-2.3,-2.1,0,0,-s*.228);
      pencil(h,0,0,0,1.114,s>0?lemon:mint);
      cloud(b,s*2.25,-1.63,-2.58,1.01);
      cloud(b,s*5.17,-.745,-5,1.43);
      flags(b,s*4.77,-.23,-6.84,s,.46);
    }
    cloud(b,0,-1.94,0,.91);
    school(b,4,-7.99,-14);
    for(let j=0;j<12;j++){
      const x=j-5.5,y=3.873+.047*x*x;
      b(x,y,-6,.998,.07,.13,navy);
      const c=confetti[j%6];
      for(let k=0;k<3;k++)b(x,y-.259-k*.192,-6,.719-.19*k,.23,.127,c);
    }
  });
}
function dress(box,P,v,t,reduce){
  const b=at(box),a=v.actors[v.slot],slide=reduce?0:Math.sin(t*.792)*.129;
  const spin=v.rotation??Math.PI;
  const y=v.jumpHeight||0;
  b(0,.012,0,.899,.022,.64,'c29573');
  for(const s of [-1,1]){
    star(b,s*1.382,1.76+Math.sin(t*1.52+s)*.123,-.603,.103,s>0?lemon:gum);
    star(b,s*1.646,.759+Math.cos(t*2.125+s)*.11,-.42,.068,'fffaa7');
  }
  P.drawActor(box,{...a,portrait:true,x:0,y,z:0,dir:spin+slide,walk:0,pace:0,land:v.squash||0,
    on:!y,vy:y?Math.sign(Math.cos(t)):0,air:y?.31:0,spin:0},t,6);
  if(a.pet||v.home)P.companion(box,.984,.831+Math.sin(t*2.11)*.091,-.092,a.pet||'owl',t,.667,Math.PI-.274);
  if(v.home)crown(b,-1.17,1.064+slide,-.17,.221);
}
function photo(box,P,v,t){
  const b=at(box);
  b(0,-.925,0,8.8,.924,3.555,navy);b(0,-.269,0,8.97,.241,3.654,lemon);
  for(const [i,slot] of v.podium.slice(0,3).entries()){
    const champion=v.victors?.includes(slot);
    const x=[0,-1.94,1.94][i],y=champion?.88:[.88,.36,.16][i],actor=v.actors[slot];
    if(!actor)continue;
    b(x,0,0,1.77,y+.193,1.926,[coral,plum,pool][i]);
    b(x,y+.114,0,1.801,.112,1.977,foam);
    star(b,x,y*.52,.99,.064,lemon);
    const jump=champion&&!v.reduce?Math.max(0,Math.sin(t*4))*.322:0;
    P.drawActor(box,{...actor,portrait:true,celebrate:champion,x,y:y+.23+jump,z:0,dir:Math.PI-x*.167,walk:0,pace:0,
      on:!jump,air:jump?.28:0,spin:0,vy:0},t,6);
    if(champion)crown(b,x,y+2.839+jump,0,.388);
  }
}
function confabs(box,p,t,n){
  const b=at(box);
  for(let j=0;j<n;j++){
    const q=j*2.414,r=1.3+j%5*.46;
    const y=5-((t*2.408+j*3.59)%5);
    b(p.x+Math.cos(q)*r+Math.sin(t*5+j)*.247,y,p.z+Math.sin(q)*r,.074,.121,.097,confetti[j%7],1.15);
  }
}
function smooth01(n){n=clamp(n,0,1);return n*n*(3-2*n);}
export function lens(G,M,v,w,h){
  const aspect=w/h,portrait=aspect<.99;
  if(v.type==='dress')return G.camera([0,1.742,5.7],0,.116,Math.max(.312,.33/aspect),aspect);
  if(v.type==='photo')return G.camera([0,2.895,8.68],0,.132,Math.max(.35,.415/aspect),aspect);
  if(!v.stage){
    const p=v.p,up=Math.max(0,Math.min(1.15,v.ground||0));
    const lift=p.fx&&!v.reduce?Math.sin(Math.PI*clamp((v.t-p.fx.t)/p.fx.duration,0,1)):0;
    const compact=h<=660;
    // En pantallas angostas la vista de persecución recortaba las puertas
    // laterales. Abre el plano antes de decidir y vuelve a seguir al salir.
    const x=p.x,z=p.z;
    let spread=0;
    for(const line of M.GATES){
      const gap=line+z;
      spread=Math.max(spread,1-smooth01((Math.abs(gap)-2)/(gap<0?9:13)));
    }
    const follow=portrait?.72:.84;
    const normal=Math.max(.538,.474/aspect);
    const wide=Math.max(normal,.718/aspect);
    const d=Math.max(6.68,7.17/(wide*aspect))+lift*.68;
    const fov=normal+(wide-normal)*spread;
    // Mira un poco hacia abajo al entrar en un tramo de salto para que
    // se distingan ambas orillas. La vista no depende del carril elegido.
    let liftView=0;
    if(!v.reduce)for(const [i,h] of M.challenges.entries()){
      if(!h)continue;
      const start=Math.max(M.GATES[i-1]+M.DOOR_EXIT,h.s-12);
      liftView=Math.max(liftView,smooth01((-z-start)/5)*(1-smooth01((-z-h.s-1)/5)));
    }
    const y=up+d*((portrait?.51:.556)+liftView*.321)+Math.max(0,p.y-up-1.2)*.628;
    const pitch=(portrait?compact?.122:.148:compact?.173:.207)+liftView*.189;
    return G.camera([x*follow*(1-spread),y,z+d],0,pitch,fov,aspect);
  }
  const floor=v.stage===1,yaw=floor?0:-(v.p.theta||0),pitch=floor?1.126:.817;
  const fv=floor?.345:.434;
  // Reserva el espacio que realmente usan el marcador y los pulgares.
  // Proyección inversa de ambos bordes del plano, con un mínimo horizontal.
  if(v.playArea){
    const {top,bottom}=v.playArea,radius=floor?6.08:6.4;
    const side=y=>(2*y-1)*fv;
    const along=y=>side(y)/(Math.sin(pitch)+side(y)*Math.cos(pitch));
    const near=along(bottom),far=along(top);
    const depth=Math.max(2*radius/(near-far),radius*(1+side(bottom)/Math.tan(pitch))/(aspect*fv*.947));
    const offset=-depth*(near+far)/2;
    const r=depth*Math.cos(pitch)+offset;
    return G.camera([-Math.sin(yaw)*r,depth*Math.sin(pitch),Math.cos(yaw)*r],yaw,pitch,fv,aspect);
  }
  const dist=floor?Math.max(7.53/(aspect*fv),8.24/fv):Math.max(8.48/(aspect*fv),9.456/fv);
  const plus=(portrait?-.031:floor?-.017:-.008)*dist;
  const r=dist*Math.cos(pitch)+plus;
  return G.camera([-Math.sin(yaw)*r,dist*Math.sin(pitch),Math.cos(yaw)*r],yaw,pitch,fv,aspect);
}
function sticker(ctx,x,y,w,h,paper,line=ink,r=10){
  ctx.beginPath();ctx.roundRect(x-w/2,y-h/2,w,h,Math.min(r,h*.48,w*.48));
  ctx.fillStyle=paper;ctx.fill();
  if(line){ctx.lineWidth=Math.max(1.4,h*.061);ctx.strokeStyle=line;ctx.stroke();}
}
function write(ctx,word,x,y,size,color='#142449'){
  ctx.fillStyle=color;ctx.font='1000 '+size+'px "Arial Black",system-ui,sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(word,Math.round(x),Math.round(y));
}
function labels(ctx,G,M,v,cam,w,h){
  const project=(x,y,z)=>{
    const p=G.project(cam,x,y,z);
    if(!p)return null;return [p[0]*w,p[1]*h,p[2]];
  };
  const p=v.p,stage=v.stage;
  const scale=Math.max(.79,Math.min(1.36,Math.sqrt(w*h/650000)));
  const slots=[],tiles=[];
  const reserve=(x,y,width,height)=>slots.push({x,y,w:width,h:height});
  const free=(x,y,width,height)=>x-width/2>1&&x+width/2<w-1&&y-height/2>1&&y+height/2<h-1&&
    !slots.some(s=>Math.abs(s.x-x)<(s.w+width)/2+2&&Math.abs(s.y-y)<(s.h+height)/2+2);
  // Fijamos los resultados en el mismo lugar del mosaico. Los nombres y
  // las insignias ceden espacio a la aritmética, incluso con 12 personas.
  if(stage===1){
    for(let i=0;i<16;i++){
      const val=v.q.options[i],safe=Number(val)===v.safe;
      if(v.locked&&!safe&&v.t>v.end-1190)continue;
      const [x,z]=M.site(i);
      if(v.onTile){
        const d=M.TILE*.499;
        v.onTile(i,val,[project(x-d,.112,z-d),project(x+d,.112,z-d),project(x+d,.112,z+d),project(x-d,.112,z+d)]);
      }
      const [px,py]=project(x-.701,.112,z-.947);
      const delta=project(x+M.TILE,.15,z)[0]-project(x,.15,z)[0];
      const size=clamp(Math.round(delta*.247),14,36);
      const bw=Math.min(delta*.56,Math.max(size*1.79,val.length*size*.77)),bh=size*1.21;
      tiles.push({px,py,bw,bh,size,val,safe});
      reserve(px,py,bw,bh);
    }
  }
  const foot=stage===1&&project(p.x,0,p.z);
  const radius=foot?Math.abs(project(p.x+.74,0,p.z)[0]-foot[0]):0;
  let you=null;
  if(foot&&!p.out){
    const [gx,gy]=foot,dy=clamp(radius+8*scale,16,44),bw=35*scale,bh=18*scale;
    for(const [ax,ay] of [[0,1],[1,0],[-1,0],[0,-1],[.86,.71],[-.86,.71],[.86,-.71],[-.86,-.71]]){
      const x=gx+(dy+9*scale)*ax,y=gy+(dy+5*scale)*ay;
      if(!free(x,y,bw,bh))continue;
      you={x,y,bw,bh,ax,ay};reserve(x,y,bw,bh);break;
    }
    reserve(gx,gy,radius*1.57,radius*1.41);
  }
  if(v.type==='photo'||v.type==='dress')return;
  if(stage===0){
    const high=project(p.x,p.y+2.89,p.z),low=project(p.x,p.y,p.z);
    if(high&&low)reserve(high[0],(high[1]+low[1])/2,Math.max(30*scale,(low[1]-high[1])*.51),low[1]-high[1]);
  }
  for(let i=0;i<v.actors.length;i++){
    const a=v.actors[i];
    if(i===v.slot||a.hidden||!a.cpu&&a.left||a.out)continue;
    const mark=stage===1?project(a.x,.125,a.z+.743):project(a.x,a.y+2.29,a.z);
    if(!mark)continue;
    const [x,y,d]=mark;
    if(x<0||x>w||y<=0||y>h||stage===0&&d>46)continue;
    const txt=a.cpu?'CPU':(a.alias||'Compa').split(' ')[0];
    const sz=clamp(Math.round(scale*(stage===0&&d<15?12:10)),9,14);
    const wide=sz*(a.cpu?2.97:txt.length*.68+1.29),high=sz+5;
    let top=y+(stage===1?3:-7),left=x;
    if(!free(left,top,wide,high)){
      let found=false;
      for(let row=0;row<4&&!found;row++){
        for(const step of [0,1,-1,2,-2]){
          const xx=clamp(x+step*(wide*.67+2),wide/2+3,w-wide/2-3);
          for(const dir of (stage===1?[1,-1]:[-1,1])){
            const yy=top+(high+3)*row*dir;
            if(free(xx,yy,wide,high)){left=xx;top=yy;found=true;break;}
          }
          if(found)break;
        }
      }
      if(!found&&stage===0)continue;
    }
    reserve(left,top,wide,high);
    if(Math.abs(left-x)>12||Math.abs(top-y)>13){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(left,top);
      ctx.strokeStyle='#1f2c56aa';ctx.lineWidth=1.33;ctx.stroke();
    }
    sticker(ctx,left,top,wide,high,a.cpu?'#354075':'#fffbea',a.cpu?'#f7f7ff':'#34385e',6);
    write(ctx,txt,left,top,sz,a.cpu?'#ffffff':'#2c3268');
  }
  if(v.actors[v.slot]&&!p.out){
    if(stage===1&&foot){
      const [gx,gy]=foot;
      ctx.beginPath();ctx.ellipse(gx,gy,radius,radius*.884,0,0,TAU);
      ctx.strokeStyle='#222954';ctx.lineWidth=6;ctx.stroke();ctx.strokeStyle='#ffec68';ctx.lineWidth=3;ctx.stroke();
      if(you){
        const {x,y,bw,bh}=you;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(gy-y,gx-x)-Math.PI*.5);
        const dz=Math.abs(you.ay)>.5?bh/2:bw/2;
        ctx.beginPath();ctx.moveTo(-7*scale,dz*.64);ctx.lineTo(7*scale,dz*.64);
        ctx.lineTo(0,dz+9*scale);ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle='#18284e';
        ctx.fillStyle='#ffeb64';ctx.stroke();ctx.fill();ctx.restore();
        sticker(ctx,x,y,bw,bh,'#ffeb64','#272553',6);
        write(ctx,'TÚ',x,y,12*scale);
      }
    }else{
      const pt=project(p.x,p.y+2.598,p.z);
      if(pt&&!p.fx){
        const [x,y]=pt,sz=12*scale;
        ctx.beginPath();ctx.moveTo(x-sz,y-sz);ctx.lineTo(x+sz,y-sz);ctx.lineTo(x,y+.44*sz);
        ctx.closePath();ctx.lineWidth=3;ctx.strokeStyle='#132749';ctx.fillStyle='#ffe428';ctx.stroke();ctx.fill();
      }
    }
  }
  if(stage===0){
    if(p.gate>=5){
      const s=M.FINISH+p.z,txt=p.finish?'¡Meta!':Math.abs(p.x)>1.9&&s<5?'¡Al centro!':s<3?'¡SALTA!':s>5?'¡Salta la valla!':'Último salto';
      const mark=project(0,5.046,-M.FINISH);
      if(mark){
        const x=clamp(mark[0],83,w-83),y=clamp(mark[1]-12,h*.265,h*.41);
        v.onLane?.(1,x,y,153*scale,34*scale,'la corona');
        sticker(ctx,x,y,153*scale,34*scale,'#ffe150','#202c56');
        write(ctx,txt,x,y,17*scale);
      }
      return;
    }
    const line=M.GATES[p.gate],far=line+p.z;
    const door=M.isDoor(p.gate);
    const markers=[0,1,2].map(i=>project(M.center(i),door?3.698:1.28,-line));
    const bw=clamp(Math.min(w*.231,Math.max(104*scale,w*.18),h*.205),52,188),bh=bw*.554;
    const minSep=bw*1.127;
    const mid=clamp(markers[1]?.[0]||w*.5,bw*1.741,w-bw*1.741);
    const tall=h>w,short=h<525;
    const minY=(short?78:tall?Math.min(160,h*.225):108)+bh*.64;
    const fly=Math.max(0,Math.min(1,(p.y-.52)*.6));
    const y=clamp((markers[1]?.[1]||h*.36)+bh*.27,
      Math.min(h*.407,Math.max(h*(tall?.368:short?.356:.336),minY)),h*(p.fx?.mode==='wrong'?.304:.461-.09*fly));
    if(far>=4.2&&!p.fx){
      // La pizarra viaja en el pórtico, el HUD sigue visible al pasar.
      const size=clamp(Math.round(bh*.381),14,28),lh=size*1.51;
      const left=clamp(mid,w*.24,w*.76),top=y-bh*.56-lh*.60;
      const wide=Math.min(w*.49,Math.max(size*5.173,(v.q.text.length*.637+1.39)*size));
      sticker(ctx,left,top,wide,lh,'#143953','#ffcc59',5);
      write(ctx,v.q.text,left,top,size,'#fff9e2');
      ctx.fillStyle='#fff9df';ctx.fillRect(left+wide*.28,top+lh*.394,wide*.139,2);
    }
    const numbers=v.q.options;
    const aiming=far<11&&!p.fx?(door?M.doorway(p.x):M.lane(p.x)):-1;
    for(let i=0;i<3;i++){
      const m=markers[i],target=project(M.center(i),door?3.37:.121,-line+(door?.11:.78));
      const side=i-1,hint=v.help===i;
      const x=side===0?mid:clamp(mid+side*Math.max(minSep,Math.abs((m?.[0]||mid)-mid)),bw*.61,w-bw*.61);
      if(target&&target[1]>y+bh*.5&&far<21){
        ctx.beginPath();ctx.moveTo(x,y+bh*.32);
        ctx.lineTo(clamp(target[0],-2,w+2),Math.min(h*.716,target[1]));
        ctx.strokeStyle=hint?'#0b704e':'#23376995';ctx.lineWidth=2.55;ctx.stroke();
      }
      v.onLane?.(i,x,y,bw,bh,numbers[i]);
      const c=hint?'#65feb0':'#'+laneColors[i];
      sticker(ctx,x,y+bh*.08,bw,bh,c,'#20305d',bh*.233);
      sticker(ctx,x,y,bw*.892,bh*.81,hint?'#ceffde':'#fffae9',null,9);
      const size=Math.floor(Math.min(bh*.687,bw*1.219/Math.max(1,numbers[i]?.length||1)));
      write(ctx,numbers[i],x,y,size);
      if(hint)write(ctx,'★',x,y-bh*.591,bh*.465,'#11594e');
      if(aiming===i){
        const ty=y+bh*.53,r=clamp(bh*.224,6,14);
        ctx.beginPath();ctx.moveTo(x-r,ty);ctx.lineTo(x+r,ty);ctx.lineTo(x,ty+r);ctx.closePath();
        ctx.lineWidth=2.25;ctx.strokeStyle='#132749';ctx.stroke();ctx.fillStyle='#fff8cf';ctx.fill();
      }
    }
  }
  for(const {px,py,bw,bh,size,val,safe} of tiles){
    sticker(ctx,px,py,bw,bh,safe?'#ccffd9':'#fffcf0','#25385a',size*.26);
    write(ctx,val,px,py,size);
  }
}
export function createScene(canvas,overlay,{G,M,P},source,software=false){
  const R=G.createRenderer(canvas,software),ctx=overlay.getContext('2d'),cache=new Map(),leaves=new Map();
  let last='',busy=false,width=0,height=0;
  const render=(v,now)=>{
    const w=v.postcard?1080:canvas.clientWidth,h=v.postcard?648:canvas.clientHeight;
    if(!w||!h||busy)return;
    busy=true;
    try{
      const light=R.software||!!v.light;
      const ratio=v.postcard&&!R.software?1:Math.min(R.software?.76:light?1:1.65,window.devicePixelRatio||1,Math.sqrt((R.software?93000:light?445000:1770000)/(w*h)));
      const cw=Math.round(w*ratio),ch=Math.round(h*ratio);
      if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
      if(width!==w||height!==h){
        const pr=Math.min(2,window.devicePixelRatio||1);
        overlay.width=Math.ceil(w*pr);overlay.height=Math.ceil(h*pr);
        ctx.setTransform(pr,0,0,pr,0,0);width=w;height=h;
      }
      const kind=v.type,stage=kind==='dress'||kind==='photo'?-1:v.stage;
      const key=stage+'_'+light;
      if(last!==key){
        last=key;leaves.clear();R.clear();islands(R,stage,light);
        if(stage===0)course(R,M,light);
        else if(stage>0)ringBase(R,stage);
        else plinth(R);
      }
      const t=v.reduce?0:nowSec(now);
      const p=v.p=v.actors[v.slot];
      v.ground=stage===0?M.ramp(-p.z):0;
      for(const [i,a] of v.actors.entries()){
        if(a.look)continue;
        const self=i===v.slot,girl=!!a.girl;
        const sourceKey=[self,girl,!!a.gold,a.group,a.role,a.characterId,a.uniform,source.day].join('.');
        if(!cache.has(sourceKey)){
          const profile={group:a.group||'3A',role:a.role,characterId:a.characterId,uniform:a.uniform};
          cache.set(sourceKey,P.costume({...source,gold:a.gold},self&&source.actor&&source.actor.style===(girl?'girl':'boy')?null:profile,girl,a.gold));
        }
        a.look=cache.get(sourceKey);
      }
      const cam=lens(G,M,v,w,h);
      R.drawScene(cam,v.reduce?0:now,box=>{
        if(kind==='dress'){dress(box,P,v,t,v.reduce);return;}
        if(kind==='photo'){
          photo(box,P,v,t);
          if(!v.reduce)confabs(box,{x:0,z:0},t,light?20:52);
          return;
        }
        if(stage===0)obstacles(box,M,v,t,light,leaves);
        else arena(box,M,v,t);
        for(const [i,a] of v.actors.entries()){
          const self=i===v.slot;
          a.hidden=!!a.left||a.online===false;
          if(a.hidden)continue;
          const elapsed=(v.t-a.out)/1000;
          let {x,y,z}=a,spin=a.spin||0;
          if(a.out){
            if(elapsed>1.33||a.out>v.t){a.hidden=true;continue;}
            const k=Math.max(0,elapsed);
            y=(stage===2?6.13:1.013)*k-7.09*k*k;spin=k*7.8;
            if(stage===2){x+=k*3.5*Math.sin(a.theta);z+=k*3.5*Math.cos(a.theta);}
          }
          if(stage===0&&a.fx?.mode==='void'&&a.gate>0){
            z=Math.min(z,-a.cp);
          }
          const dx=x-cam.eye[0],dy=y-cam.eye[1],dz=z-cam.eye[2];
          const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
          if(!self&&stage===0){
            const pt=G.project(cam,x,y+.93,z);
            if(!pt||pt[0]<-.12||pt[0]>1.12||d>49||z-p.z>3.16||
              z>=p.z-.28&&Math.abs(x-p.x)<.781){a.hidden=true;continue;}
          }
          const height=stage!==0?0:M.raceFloor(x,z);
          // Una nube recoge al corredor sobre la pista. En el hueco sí se
          // ve la caída, pero el regreso por una tabla nunca la atraviesa.
          if(stage===0&&a.fx?.mode==='void'&&a.fx.oy>=0){
            const k=clamp((v.t-a.fx.t)/a.fx.duration,0,1);
            y=Math.max(y,Math.sin(k*Math.PI)*1.51);
            if(!light&&k>.08&&k<.81)cloud(at(box),x,y-.61,z,.494,.53);
          }else if(stage===0&&height>=0&&!a.on&&y<height)y=height+(height-y)*.78;
          if(!a.out&&height>-2&&(!v.locked||!a.fall)&&(!light||self||stage!==0||d<18)){
            const radius=clamp(.418-(y-height)*.041,.228,.465);
            const under=stage===0&&(-z>85&&-z<94)?.105:stage===2?.109:.066;
            box(x-radius,height+under,z-radius*.76,radius*2,.016,radius*1.52,self?'254884':'4a819c');
            if(self)for(const side of [-1,1])box(x+side*(radius+.088)-.044,height+under,z-.316,.094,.019,.632,'fff18b');
          }
          const actor={...a,x,y,z,spin:v.reduce?0:spin,on:!a.out&&a.on};
          if(!actor.on&&!actor.air)actor.air=.17;
          const lod=self?7:!stage?light&&d>12?29:d:light?32:18;
          P.drawActor(box,actor,t,lod);
          if(a.pet&&(!light||self)&&d<40&&!a.out)P.companion(box,x+.765,y+.923+Math.sin(t*2.625+i)*.086,z+.318,a.pet,t,.454,a.dir);
        }
        if(stage===1&&p.fall&&v.locked&&!p.out){
          const b=at(box);
          cloud(b,p.x,p.y-.817,p.z,.541,.44);
          P.companion(box,p.x+.947,.581,p.z,'owl',t,.773);
        }
        if(stage===2&&p.out&&v.t-p.out<1740){
          cloud(at(box),p.x*1.39,-1.89,p.z*1.39,1.11,.94);
        }
        if(stage===0&&p.finish&&!v.reduce)confabs(box,p,t,light?15:48);
      });
      ctx.clearRect(0,0,w,h);
      if(kind==='photo'){
        for(const [i,id] of v.podium.entries()){
          const actor=v.actors[id];
          const txt=id===v.slot?'TÚ':actor.cpu?'CPU':'EN LÍNEA';
          const [x,y]=G.project(cam,[0,-1.94,1.94][i],-.229,1.078),sz=clamp(w*.029,10,20);
          sticker(ctx,x*w,y*h,sz*(txt.length*.69+1.16),sz*1.65,id===v.slot?'#ffda44':'#273861','#fff8df');
          write(ctx,txt,x*w,y*h,sz,id===v.slot?'#142449':'#ffffff');
        }
      }else if(kind!=='dress')labels(ctx,G,M,v,cam,w,h);
    }finally{busy=false;}
  };
  return {render,software:R.software,dispose(){R.dispose();cache.clear();}};
}
