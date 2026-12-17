// Renderizador de la isla. WebGL 1, una sola textura y mallas locales por sector.
// La geometría fija no se vuelve a crear al caminar o cuando llega otro alumno.
const vert='precision highp float;'+
 'attribute vec3 pt;attribute vec2 tex;attribute vec3 tint;attribute float fx;'+
 'uniform vec3 eye,front,right,up;uniform float tm;'+
 'varying vec2 uv; varying vec3 color;varying float fog;'+
 'void main(){vec3 p=pt;vec3 c=tint;'+
 'if(fx==1.){float wave=sin(2.8*p.x+tm*1.65+p.z)*.44+sin(1.6*p.z+tm*1.25)*.56;'+
 'p.y+=wave*.047-.04;c+=vec3(.16,.09,.035)*wave;}'+
 'if(fx==2.)p.x+=mod(tm*.62,180.)-90.;'+
 'if(fx==3.)c*=1.06+.06*sin(tm*4.+p.x);'+
 'vec3 a=p-eye;float w=dot(a,front);gl_Position=vec4(dot(a,right),dot(a,up),w*1.00065-.121,w);'+
 'uv=tex;color=c;fog=fx==2.?.08:smoothstep(21.,85.,length(a))*.93;}';
const frag='precision mediump float; varying vec2 uv;varying vec3 color;varying float fog;uniform sampler2D art;'+
 'void main(){vec3 c=texture2D(art,uv).rgb*color;'+
 'gl_FragColor=vec4(mix(c,vec3(.74,.916,.985),fog),1.);}';
const vsSky='attribute vec2 pos;varying vec2 v;void main(){v=pos;gl_Position=vec4(pos,1.,1.);}';
const fsSky='precision mediump float;varying vec2 v;uniform vec3 front,right,up;'+
 'void main(){vec3 d=normalize(front+v.x*right+v.y*up);'+
 'vec3 sky=mix(vec3(.80,.951,1.),vec3(.08,.539,.93),min(1.,sqrt(max(0.,d.y*1.55))));'+
 'vec3 delta=d-normalize(vec3(-.55,.349,-1.));float s=max(abs(delta.x),abs(delta.y));'+
 'float sun=step(length(delta),.36);sky+=vec3(.42,.29,.09)*exp(-length(delta)*6.);'+
 'sky=mix(sky,vec3(1.,1.,.808),sun*(1.-smoothstep(.067,.07,s)));gl_FragColor=vec4(sky,1.);}';
const normals=[[0,1,0],[0,0,1],[-1,0,0],[1,0,0],[0,0,-1],[0,-1,0]];
const corners=[
 [[0,1,0],[1,1,0],[1,1,1],[0,1,1]],
 [[0,1,1],[1,1,1],[1,0,1],[0,0,1]],
 [[0,1,0],[0,1,1],[0,0,1],[0,0,0]],
 [[1,1,1],[1,1,0],[1,0,0],[1,0,1]],
 [[1,1,0],[0,1,0],[0,0,0],[1,0,0]],
 [[0,0,1],[1,0,1],[1,0,0],[0,0,0]]
];
const seq=[0,1,2,0,2,3],light=[1.033,.845,.939,.70,.76,.606],white=[1,1,1];
const cornerSteps=corners.map((face,i)=>face.map(c=>{
  const sides=[0,1,2].filter(j=>!normals[i][j]);
  const delta=sides.map(j=>c.map((v,l)=>l===j?(v?1:-1):0));
  return [...delta,delta[0].map((v,i)=>v+delta[1][i])];
}));
function compile(gl,v,f){
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc={};
  for(const k of ['front','right','up','eye','tm'])loc[k]=gl.getUniformLocation(program,k);
  for(const k of ['pos','pt','tex','tint','fx'])loc[k]=gl.getAttribLocation(program,k);
  return {program,...loc};
}
export function createRenderer(canvas,B,E,A,atlas,drawActor){
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  const soft=!gl&&softwareRenderer(canvas,atlas);
  let sky,main,art,skyBuf;
  const {cell,N,H,hash,xyz}=B,{rgb,uv}=A,{read}=E;
  if(gl){
    sky=compile(gl,vsSky,fsSky);main=compile(gl,vert,frag);
    art=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,art);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_LINEAR);
    skyBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  }
  const uvs=A.tiles.map((_,m)=>normals.map((v,i)=>{
    const [a,b]=uv(m,i===0?0:i===5?2:1);
    return [[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>m?[a+(.32+15.36*x)/512,b+(.32+15.36*y)/256]:[a+8/512,b+8/256]);
  }));
  // Distintos tamaños de sector encarecen poco el dibujo y aíslan cada edición.
  const size=12,count=N/size,dirty=new Set(),meshes=[],skyMesh={},actors={};
  let out=new Float32Array(65536),qty=0;
  function face(x,y,z,w,h,d,i,m,col,l,ao,fx,rot){
    if(qty+54>out.length){const tmp=new Float32Array(out.length*2);tmp.set(out);out=tmp;}
    const tex=uvs[m][i];
    for(let j=0;j<6;j++){
      const t=seq[j],q=corners[i][t],b=l*(ao?ao[t]:1);
      const X=x+q[0]*w,Y=y+q[1]*h,Z=z+q[2]*d;
      if(rot){
        const ry=rot.a+(Y-rot.a)*rot.cp-(Z-rot.b)*rot.sp;
        const rz=rot.b+(Z-rot.b)*rot.cp+(Y-rot.a)*rot.sp;
        out[qty++]=rot.x+X*rot.c-rz*rot.s;out[qty++]=rot.y+ry;out[qty++]=rot.z+X*rot.s+rz*rot.c;
      }else{out[qty++]=X;out[qty++]=Y;out[qty++]=Z;}
      out[qty++]=tex[t][0];out[qty++]=tex[t][1];
      out[qty++]=col[0]*b;out[qty++]=col[1]*b+(1-l)*.032;out[qty++]=col[2]*b+(1-l)*.114;
      out[qty++]=fx;
    }
  }
  function box(x,y,z,w,h,d,c,l=1,fx=0,rot=null){
    const m=typeof c==='number'?c:0,col=m?white:rgb(c);
    for(let i=0;i<6;i++)face(x,y,z,w,h,d,i,m,col,l*(rot?.lit===false?1:light[i]),null,fx,rot);
  }
  function pack(obj,dynamic=false){
    if(soft){obj.data=out.slice(0,qty);qty=0;return;}
    if(!obj.buf)obj.buf=gl.createBuffer();
    obj.n=qty/9;gl.bindBuffer(gl.ARRAY_BUFFER,obj.buf);
    gl.bufferData(gl.ARRAY_BUFFER,out.subarray(0,qty),dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
    qty=0;
  }
  function draw(obj){
    if(soft)return soft.draw(obj);
    if(!obj.n)return;
    gl.bindBuffer(gl.ARRAY_BUFFER,obj.buf);
    gl.vertexAttribPointer(main.pt,3,gl.FLOAT,false,36,0);
    gl.vertexAttribPointer(main.tex,2,gl.FLOAT,false,36,12);
    gl.vertexAttribPointer(main.tint,3,gl.FLOAT,false,36,20);
    gl.vertexAttribPointer(main.fx,1,gl.FLOAT,false,36,32);
    gl.drawArrays(gl.TRIANGLES,0,obj.n);
  }
  function distanceScene(){
    // Mar abierto y nubes en estratos. Son decoración fuera de la zona jugable.
    for(let x=-64;x<160;x+=8)for(let z=-64;z<160;z+=8){
      if(x<0||z<0||x>=N||z>=N)face(x,1.96,z,8,1,8,0,34,white,.94,null,1);
    }
    for(let j=0;j<30;j++){
      const a=j*6.283/30,k=hash(j,92),r=64+k%17,x=Math.cos(a)*r+48,z=Math.sin(a)*r+48;
      const h=5+k%18;
      for(let i=0;i<4;i++)box(x-10+i*2,2+i*h*.25,z-8+i*2,20-4*i,h*.26,17-i*4,i===3&&h>16?'ddfbff':'7395ba');
    }
    for(let z=-107;z<210;z+=23)for(let x=-195;x<260;x+=34){
      const n=hash(x,z,417);
      if(n%4===0)continue;
      const a=x+n%19,b=z+(n>>12)%11,y=24+n%18;
      box(a,y,b,12+n%13,1.5,6,'fffef5',1.14,2);
      box(a+4,y+1.3,b+1,7+n%6,2+n%4,5,'ffffff',1.18,2);
      box(a+10,y+1,b+2,8,2,5,'f1f8ff',1.14,2);
    }
    pack(skyMesh);
  }
  const brightness=[1,1,1,1];
  function sector(index){
    const obj=meshes[index],x0=obj.x,z0=obj.z;
    // Una lámpara arroja luz cálida en las caras próximas, incluso en interiores.
    const lamps=[];
    for(let x=x0-3;x<x0+size+3;x++)for(let z=z0-3;z<z0+size+3;z++){
      if(x<0||z<0||x>=N||z>=N)continue;
      for(let y=3;y<H;y++)if(read(x,y,z)===12)lamps.push([x,y,z]);
    }
    const warm=new Map();
    for(const [x,y,z] of lamps)for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)for(let c=-2;c<=2;c++){
      const distance=a*a+b*b+c*c;if(distance>6)continue;
      const key=cell(x+a,y+b,z+c);
      warm.set(key,Math.max(warm.get(key)||0,.36-distance*.052));
    }
    for(let x=x0;x<x0+size;x++)for(let z=z0;z<z0+size;z++){
      const noise=hash(x,z,18),peak=E.high(x,z),shade=1-(noise%7)*.009;
      for(let y=1;y<peak;y++){
        const m=read(x,y,z);if(!m)continue;
        let sun=0;
        for(let i=0;i<6;i++){
          const normal=normals[i],a=x+normal[0],b=y+normal[1],c=z+normal[2];
          if(read(a,b,c)||b<1)continue;
          if(!sun){
            sun=shade;
            for(let t=1;t<=10;t++)if(read(x-(t>>1),y+t,z-(t>>2))){sun*=.773;break;}
          }
          const lit=m===12?1.04:light[i]*sun;
          if(m!==34)for(let j=0;j<4;j++){
            const sides=cornerSteps[i][j];let n=0;
            for(const [u,v,w] of sides)if(read(a+u,b+v,c+w))n++;
            brightness[j]=1-n*.083;
          }
          const glow=m!==12&&warm.get(cell(a,b,c));
          const tint=glow?[1+glow,1+glow*.51,1-glow*.13]:white;
          face(x,y,z,1,1,1,i,m,tint,lit,m===34?null:brightness,m===34?1:m===12?3:0);
        }
      }
      // Las flores pequeñas se apartan al construir y vuelven sin dañar la parcela.
      if(read(x,peak-1,z)===1&&peak===B.height(x,z)&&!B.landing(x,z)&&noise%10===0){
        const a=x+.2+(noise>>3&3)*.15,c=z+.26+(noise>>6&3)*.12;
        if(noise%30===0){
          box(a,peak,c,.055,.26,.055,'468530');box(a-.08,peak+.22,c-.074,.22,.13,.21,['ff6c54','fff9db','ffd326','ff87b7'][(noise>>8)&3]);
          box(a-.02,peak+.34,c-.03,.1,.035,.11,'ffcc41');
        }else{
          box(a,peak,c,.075,.13,.06,'74b63e');box(a+.1,peak,c-.05,.06,.21,.065,'96d542');
        }
      }
    }
    pack(obj);
  }
  for(let j=0;j<count*count;j++){
    meshes.push({x:j%count*size,z:Math.floor(j/count)*size});dirty.add(j);
  }
  distanceScene();
  function remake(){
    for(const key of E.changes){
      const [x,,z]=xyz(key);
      // Incluye vecinos que reciben o pierden la sombra y la oclusión de las esquinas.
      for(let a=Math.max(0,Math.floor((x-3)/size));a<=Math.min(count-1,Math.floor((x+6)/size));a++)
        for(let c=Math.max(0,Math.floor((z-3)/size));c<=Math.min(count-1,Math.floor((z+3)/size));c++)dirty.add(a+count*c);
    }
    E.changes.clear();
    for(const j of dirty)sector(j);
    dirty.clear();
  }
  function highlight(hit,blocked){
    if(!hit)return;
    const origin=xyz(hit.key),n=hit.normal;
    const edge=blocked?'ffb6a1':'fff791';
    const axis=n.findIndex(Boolean);if(axis<0)return;
    const dims=[0,1,2].filter(j=>j!==axis);
    const line=(offset,size,color,l)=>box(...offset,...size,color,l);
    for(const pass of [0,1]){
      const t=pass?.035:.063;
      for(const i of dims)for(const side of [0,1]){
        const j=dims[0]===i?dims[1]:dims[0],size=[t,t,t],off=origin.slice();
        off[axis]+=(n[axis]>0?1:0)-t/2+n[axis]*(pass?.045:.008);
        off[i]+=side-t/2;off[j]-=t/2;size[j]=1+t;
        line(off,size,pass?edge:'31465a',pass?1.36:.98);
      }
    }
  }
  function drawScene(cam,who,others,hit,blocked,now,flashes){
    remake();
    const {f,r,u,h,v,eye}=cam,tm=(now/1000)%3600;
    if(soft)soft.begin(cam,tm);
    else{
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);gl.useProgram(sky.program);
      gl.uniform3fv(sky.front,f);gl.uniform3fv(sky.right,r.map(a=>a*h));gl.uniform3fv(sky.up,u.map(a=>a*v));
      gl.bindBuffer(gl.ARRAY_BUFFER,skyBuf);gl.enableVertexAttribArray(sky.pos);
      gl.vertexAttribPointer(sky.pos,2,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(sky.pos);
      gl.enable(gl.DEPTH_TEST);gl.useProgram(main.program);
      gl.uniform1f(main.tm,tm);gl.uniform3fv(main.eye,eye);gl.uniform3fv(main.front,f);
      gl.uniform3fv(main.right,r.map(a=>a/h));gl.uniform3fv(main.up,u.map(a=>a/v));
      for(const a of [main.pt,main.tex,main.tint,main.fx])gl.enableVertexAttribArray(a);
    }
    draw(skyMesh);
    for(const m of meshes){
      const dx=m.x+size/2-eye[0],dz=m.z+size/2-eye[2],depth=dx*f[0]+dz*f[2];
      const far=depth+(f[1]>0?H-eye[1]:2-eye[1])*f[1]+9;
      if(far>0&&Math.abs(dx*r[0]+dz*r[2])<far*h+9)draw(m);
    }
    const group=[...others];
    if(cam.bodyVisible)group.push(who);
    for(const a of group){
      const d=Math.hypot(a.x-eye[0],a.y-eye[1],a.z-eye[2]);
      if(d>66||d<.49)continue;
      if(a!==who){
        const screen=E.project(cam,a.x,a.y+.9,a.z);
        const pad=1.3/Math.max(.01,screen?.[2]||0);
        if(!screen||screen[0]<-pad/h||screen[0]>1+pad/h||screen[1]<-pad/v||screen[1]>1+pad/v)continue;
      }
      const x=Math.floor(a.x),z=Math.floor(a.z);
      let y=Math.floor(a.y+.04);while(y>0&&!read(x,y-1,z))y--;
      const grass=read(x,y-1,z);
      if(grass&&grass!==34&&a.y-y<10){
        const col=rgb(A.tiles[grass][1]),t=.35-Math.min((a.y-y)*.014,.11);
        face(a.x-t,y+.018,a.z-t,t*2,0,t*2,0,0,col,.64,null,0);
      }
      drawActor(box,a,tm,d);
    }
    highlight(hit,blocked);
    for(const flash of flashes){
      const t=(now-flash.time)/420;
      if(t>=1||t<0)continue;
      for(let j=0;j<9;j++){
        const k=.096*(1-t),q=.26+t*.67,r=j*6.283/9;
        box(flash.x+.48+Math.sin(r)*q,flash.y+.8+(1.95+j%3*.3)*t-2*t*t,flash.z+.48+Math.cos(r)*q,k,k,k,j%3?flash.mat:'fffadc',1.14);
      }
    }
    pack(actors,true);draw(actors);
    if(soft)return soft.finish();
    for(const a of [main.pt,main.tex,main.tint,main.fx])gl.disableVertexAttribArray(a);
  }
  function dispose(){
    if(soft)return;
    for(const m of [...meshes,skyMesh,actors])if(m.buf)gl.deleteBuffer(m.buf);
    gl.deleteBuffer(skyBuf);gl.deleteTexture(art);gl.deleteProgram(sky.program);gl.deleteProgram(main.program);
  }
  return {drawScene,dispose,software:!!soft};
}

// Para las cabinas sin WebGL. Proyecta las mismas mallas sobre un búfer pequeño.
// El mapa, el apuntado y el guardado no cambian al usar la ruta de CPU.
function softwareRenderer(canvas,atlas){
  const ctx=canvas.getContext('2d',{alpha:false});
  const tex=atlas.getContext('2d').getImageData(0,0,512,256).data;
  canvas.style.imageRendering='pixelated';
  let frame,w=0,h=0,zbuf,pixels,cam,time;
  const verts=Array.from({length:8},()=>new Float64Array(8)),poly=[];
  function begin(camera,tm){
    cam=camera;time=tm;
    if(canvas.width!==w||canvas.height!==h){
      w=canvas.width;h=canvas.height;frame=ctx.createImageData(w,h);
      zbuf=new Float32Array(w*h);pixels=frame.data;
    }
    zbuf.fill(0);
    for(let y=0;y<h;y++){
      const t=Math.min(1,Math.sqrt(Math.max(0,cam.f[1]+(1-2*y/h)*cam.u[1]*cam.v)));
      const r=191-t*153,g=233-t*78,b=250-t*8;
      for(let j=y*w*4;j<(y+1)*w*4;j+=4){pixels[j]=r;pixels[j+1]=g;pixels[j+2]=b;pixels[j+3]=255;}
    }
  }
  function triangle(a,b,c){
    const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1];
    const area=dx*ey-dy*ex;
    if(area<.045)return;
    const x0=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5));
    const x1=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
    const y0=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5));
    const y1=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
    if(x1<x0||y1<y0)return;
    const d=1/area,sx=ey*d,sy=-ex*d,tx=-dy*d,ty=dx*d;
    const r=(a[5]+b[5]+c[5])/3,g=(a[6]+b[6]+c[6])/3,blue=(a[7]+b[7]+c[7])/3;
    const fog=a[2]===.001?.09:Math.max(0,Math.min(.97,(3/(a[2]+b[2]+c[2])-15)/26)),light=1-fog;
    for(let y=y0;y<=y1;y++){
      let s=(x0+.5-a[0])*sx+(y+.5-a[1])*sy,t=(x0+.5-a[0])*tx+(y+.5-a[1])*ty;
      for(let x=x0;x<=x1;x++,s+=sx,t+=tx){
        const u=1-s-t;
        if(s<-.00001||t<-.00001||u<-.00001)continue;
        const v=a[2]*u+b[2]*s+c[2]*t,i=y*w+x;
        if(v<=zbuf[i])continue;
        zbuf[i]=v;
        const ax=(a[3]*u+b[3]*s+c[3]*t)/v|0,ay=(a[4]*u+b[4]*s+c[4]*t)/v|0;
        const j=4*(ay*512+ax),k=i*4;
        pixels[k]=tex[j]*r*light+fog*191;pixels[k+1]=tex[j+1]*g*light+fog*233;
        pixels[k+2]=tex[j+2]*blue*light+fog*250;
      }
    }
  }
  function draw(mesh){
    const {r,u,f,h:hw,v:hv,eye}=cam,src=mesh.data;
    const xs=.5*w/hw,ys=-.5*h/hv,near=.066;
    for(let i=0;i<src.length;i+=54){
      const fx=src[i+8];
      const dx=src[i]-eye[0],dz=src[i+2]-eye[2];
      if(fx!==2&&(Math.abs(dx)>44||Math.abs(dz)>44))continue;
      let clipped=0,off=15;
      for(let j=0;j<4;j++){
        const k=i+(j===3?45:j*9),pt=verts[j];
        let x=src[k]-eye[0],y=src[k+1]-eye[1],z=src[k+2]-eye[2];
        if(fx===2)x+=(time*.62)%180-90;
        if(fx===1)y+=.046*Math.sin(2.8*x+time*1.65+z)-.04;
        const depth=x*f[0]+y*f[1]+z*f[2];
        pt[0]=(x*r[0]+z*r[2])*xs;pt[1]=(x*u[0]+y*u[1]+z*u[2])*ys;pt[2]=depth;
        if(depth<near)clipped++;
        const hx=.5*w*depth,hy=.5*h*depth;
        off&=(pt[0]<-hx?1:0)|(pt[0]>hx?2:0)|(pt[1]<-hy?4:0)|(pt[1]>hy?8:0);
        pt[3]=src[k+3]*512;pt[4]=src[k+4]*256;pt[5]=src[k+5];pt[6]=src[k+6];pt[7]=src[k+7];
      }
      if(off||clipped===4)continue;
      poly.length=0;let count=4;
      for(let j=0;j<4;j++){
        const a=verts[j],b=verts[(j+1)%4];if(a[2]>=near)poly.push(a);
        if(clipped&&(a[2]<near)!==(b[2]<near)){
          const t=(near-a[2])/(b[2]-a[2]),v=verts[count++];
          for(let q=0;q<8;q++)v[q]=a[q]+(b[q]-a[q])*t;
          poly.push(v);
        }
      }
      for(const pt of poly){
        const inv=1/pt[2];pt[0]=w*.5+pt[0]*inv;pt[1]=h*.5+pt[1]*inv;pt[2]=inv;pt[3]*=inv;pt[4]*=inv;
        if(fx===2)pt[2]=.001;
      }
      if(fx===2)for(const pt of poly){pt[3]=8*.001;pt[4]=8*.001;}
      for(let j=2;j<poly.length;j++)triangle(poly[0],poly[j-1],poly[j]);
    }
  }
  return {begin,draw,finish:()=>ctx.putImageData(frame,0,0)};
}
