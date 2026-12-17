// Física en unidades de bloque. Y apunta al cielo y el norte a -Z.
export const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const floor=Math.floor,eps=.0001,rad=.305,body=1.82,step=.124;
export function createEngine(B){
  const {N,H,PLANE,cell,inside,xyz,height,top,scenery,SPAWN}=B;
  const voxels=new Uint8Array(PLANE*H);
  const changes=new Set();
  const p={x:SPAWN[0],y:SPAWN[1],z:SPAWN[2],vy:0,dir:0,fly:false,on:true,walk:0,pace:0,use:0};
  const view={yaw:0,tilt:.203,zoom:5.7,dist:5.7,first:false};
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
    const h=height(x,z);
    for(let y=0;y<h;y++)voxels[cell(x,y,z)]=y===h-1?top(x,z):y<h-3?3:2;
    if(h===2)voxels[cell(x,h,z)]=34;
  }
  for(const [k,b] of scenery())voxels[k]=b;
  const read=(x,y,z)=>inside(x,y,z)?voxels[cell(x,y,z)]:0;
  const high=(x,z)=>{for(let y=H-1;y>=0;y--)if(read(x,y,z))return y+1;return 0;};
  function set(k,kind){
    if(voxels[k]===kind||!B.buildable(k))return;
    voxels[k]=kind;changes.add(k);
  }
  function solid(x,y,z){
    if(x<rad||z<rad||x>=N-rad||z>=N-rad||y<0)return true;
    for(let k=floor(z-rad);k<=floor(z+rad-eps);k++)
      for(let i=floor(x-rad);i<=floor(x+rad-eps);i++)
        for(let j=floor(y+eps);j<=floor(y+body-eps);j++)if(read(i,j,k))return true;
    return false;
  }
  function intersects(k,a=p){
    const [x,y,z]=xyz(k);
    return a.x+rad>x+eps&&a.x-rad<x+1-eps&&a.z+rad>z+eps&&a.z-rad<z+1-eps&&a.y+body>y+eps&&a.y<y+1-eps;
  }
  function resolve(){
    if(solid(p.x,p.y,p.z)){
      p.x=clamp(p.x,rad,N-rad-eps);p.z=clamp(p.z,rad,N-rad-eps);
      while(solid(p.x,p.y,p.z)&&p.y<H)p.y=floor(p.y)+1;
      p.vy=0;
    }
  }
  function warp(x,z,y,angle=0,flight=false){
    x=clamp(x,.5,N-.5);z=clamp(z,.5,N-.5);
    Object.assign(p,{x,y:Number.isFinite(y)?clamp(y,2,H+3):high(floor(x),floor(z)),z,dir:angle,fly:flight,walk:0,vy:0});
    Object.assign(view,{yaw:angle,dist:view.zoom});
    resolve();p.on=solid(p.x,p.y-.015,p.z);
  }
  function home(){view.tilt=.203;view.zoom=5.7;warp(SPAWN[0],SPAWN[2],SPAWN[1]);}
  function flight(on=!p.fly){
    p.fly=on;p.vy=0;
    if(on&&!solid(p.x,p.y+.5,p.z))p.y+=.5;
  }
  // Las colisiones se comprueban por eje y en subpasos, incluso a pocos fps.
  function move(dt,side,front,jump,down){
    resolve();
    const len=Math.hypot(side,front),walk=Math.min(1,len),s=Math.sin(view.yaw),c=Math.cos(view.yaw);
    p.use=Math.max(0,p.use-dt);
    p.walk+=(walk-p.walk)*Math.min(1,dt*13);
    const speed=(p.fly?8.6:5.15)*walk;
    const dx=len?(s*front+c*side)/len*speed*dt:0,dz=len?(-c*front+s*side)/len*speed*dt:0;
    if(len>.04){
      const diff=Math.atan2(dx,-dz)-p.dir;
      p.dir+=Math.atan2(Math.sin(diff),Math.cos(diff))*Math.min(1,dt*16);
      p.pace+=dt*speed*2.32;
    }
    if(p.fly)p.vy=(Number(!!jump)-Number(!!down))*6.5;
    else{
      if(jump&&p.on)p.vy=8.7;
      p.vy=Math.max(-19,p.vy-24*dt);
    }
    const dy=p.vy*dt;
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz),Math.abs(dy))/step));
    for(let i=0;i<n;i++){
      for(const a of ['x','z']){
        const d=(a==='x'?dx:dz)/n;
        if(!d)continue;
        const x=p.x+(a==='x'?d:0),z=p.z+(a==='z'?d:0);
        if(!solid(x,p.y,z))p[a]+=d;
        else if(!p.fly&&p.on&&p.vy<=0&&!solid(p.x,floor(p.y+eps)+1,p.z)&&!solid(x,floor(p.y+eps)+1,z)){
          p.y=floor(p.y+eps)+1;p[a]+=d;
        }
      }
      if(p.vy){
        if(solid(p.x,p.y+dy/n,p.z)){
          if(dy<0)p.y=Math.round(p.y);
          else p.y=Math.round(p.y+body)-body;
          p.vy=0;
        }else p.y=Math.min(H+3,p.y+dy/n);
      }
    }
    p.on=solid(p.x,p.y-.015,p.z);
  }
  // Recorrido de la cuadrícula en orden exacto de profundidad, también en caras oblicuas.
  function cast(o,d,limit,margin=0){
    const a=o.map(floor),sign=d.map(Math.sign);
    const delta=d.map(v=>v?1/Math.abs(v):Infinity);
    const next=d.map((v,j)=>v?(a[j]+(v>0?1:0)-o[j])/v:Infinity);
    let t=0,axis=-1;
    while(t<=limit){
      if(read(...a)){
        const normal=[0,0,0];
        if(axis>=0)normal[axis]=-sign[axis];
        const b=a.map((v,j)=>v+normal[j]);
        return {key:cell(...a),normal,adj:inside(...b)?cell(...b):-1,t:Math.max(0,t-margin)};
      }
      axis=next[0]<next[1]?(next[0]<next[2]?0:2):(next[1]<next[2]?1:2);
      a[axis]+=sign[axis];t=next[axis];next[axis]+=delta[axis];
    }
    return null;
  }
  function camera(aspect,dt){
    const s=Math.sin(view.yaw),c=Math.cos(view.yaw),phi=clamp(view.tilt,-.78,1.36);
    const v=Math.tan((aspect<1?1.345:1.256)/2),h=v*aspect;
    const aim=[p.x,p.y+1.54,p.z],r=[c,0,s];
    // Cámara sobre el hombro. El alumno no tapa la cara central que está colocando.
    const shift=Math.min(.212,h*.376)*Math.min(1,view.zoom/4);
    const dir=[-s*Math.cos(phi+.048)+shift*c,Math.sin(phi+.048),c*Math.cos(phi+.048)+shift*s];
    const stop=cast(aim,dir,view.zoom+.26,.27)?.t??view.zoom;
    view.dist=view.first?0:Math.max(0,Math.min(stop,view.dist+(view.zoom-view.dist)*Math.min(1,dt*9)));
    const f=[s*Math.cos(phi),-Math.sin(phi),-c*Math.cos(phi)];
    const u=[s*Math.sin(phi),Math.cos(phi),-c*Math.sin(phi)];
    return {eye:aim.map((a,j)=>a+dir[j]*view.dist),f,r,u,h,v,bodyVisible:view.dist>1.25};
  }
  function distance(k){
    const [x,y,z]=xyz(k);return Math.hypot(x+.5-p.x,y+.5-p.y-.95,z+.5-p.z);
  }
  function pick(cam,x,y){
    const d=cam.f.map((a,j)=>a+(x*2-1)*cam.h*cam.r[j]+(1-y*2)*cam.v*cam.u[j]);
    const n=Math.hypot(...d);
    const result=cast(cam.eye,d.map(v=>v/n),view.dist+10);
    if(!result||distance(result.key)>9.6)return null;
    return result;
  }
  function project(cam,x,y,z){
    const d=[x-cam.eye[0],y-cam.eye[1],z-cam.eye[2]];
    const dot=a=>a[0]*d[0]+a[1]*d[1]+a[2]*d[2],w=dot(cam.f);
    return w<=.12?null:[.5+.5*dot(cam.r)/(w*cam.h),.5-.5*dot(cam.u)/(w*cam.v),w];
  }
  return {p,view,voxels,changes,read,set,high,solid,resolve,intersects,warp,home,flight,move,cast,camera,pick,project,distance};
}
