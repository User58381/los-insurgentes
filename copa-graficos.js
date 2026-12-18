// Atlas de 16 px dibujado en la máquina. Cada material tiene tapa, lado y base.
export const tiles=[
 ['Aire','ffffff'],['Pasto','8acb58'],['Tierra','b07550'],['Roca','8995a5'],['Tronco','ad683b'],
 ['Tablón','e6a460'],['Hojas','58b956'],['Ladrillo','d66146'],['Arena','f5cd85'],['Cal','fff1ca'],
 ['Teja azul','129eac'],['Pizarra','38496a'],['Farol','ffc344'],['Teja roja','d34435'],['Rojo','e63248'],
 ['Mandarina','ff8a30'],['Oro','f9b823'],['Limón','ffdf47'],['Verde','7ad446'],['Jade','14c5a8'],
 ['Celeste','36acf0'],['Añil','4857c8'],['Violeta','aa65d7'],['Rosa','ff82ae'],['Cacao','67424c'],
 ['Hielo','94e5ff'],['Mármol','e5e6f4'],['Ajedrez','fbebc4'],['Flor de cerezo','ffaabe'],['Ladrillo azul','557bb1'],
 ['Talavera','157fad'],['Cobre','e38150'],['Estrella','403a89'],['Sendero','e8bd7a'],['Agua','27c4cc'],
 ['Pino','237b5a'],['Cedro','308e64'],['Almendro','fd88a0'],['Pétalo','ffb9c7']
];
const cache=new Map();
export function rgb(s){
  if(!cache.has(s)){
    const n=parseInt(s,16);
    cache.set(s,[(n>>16)/255,((n>>8)&255)/255,(n&255)/255]);
  }
  return cache.get(s);
}
export const uv=(kind,face)=>{const t=kind*3+face;return [(t%16*32+8)/512,((t>>4)*32+8)/256];};
export function createAtlas(){
  const atlas=document.createElement('canvas');atlas.width=512;atlas.height=256;
  const ctx=atlas.getContext('2d');
  for(let m=0;m<tiles.length;m++)for(let f=0;f<3;f++){
    const n=m===1&&f===2?2:m,base=tiles[n][1];
    const [u,v]=uv(m,f);
    ctx.save();ctx.translate(u*512,v*256);
    ctx.beginPath();ctx.rect(0,0,16,16);ctx.clip();
    function rect(x,y,w,h,c=base,d=1){
      ctx.fillStyle='rgb('+rgb(c).map(t=>Math.round(t*d*255)).join(',')+')';
      ctx.fillRect(x,y,w,h);
    }
    let seed=(n*97531+f*27521+59)>>>0;
    const r=i=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return (seed>>>12)%i;};
    function spots(k,w=2,h=2,lo=80,range=40,c=base){
      for(let j=0;j<k;j++)rect(r(16),r(16),1+r(w),1+r(h),c,(lo+r(range))/100);
    }
    function rim(d=.83,b=1.12){
      rect(0,0,16,1,base,b);rect(0,1,1,15,base,b);
      rect(0,15,16,1,base,d);rect(15,0,1,16,base,d);
    }
    rect(0,0,16,16);
    if(n===1&&f===1){
      rect(0,0,16,16,'ac7350');spots(60,3,2,75,52,'ab734e');
      for(let x=0;x<16;x+=2){
        const y=r(3)+3;rect(x,y,2,1,'80553a');rect(x,0,2,y,base,.79+r(15)/100);
      }
      rect(0,0,16,2,base);rect(4,2,2,1,base,1.14);
    }else if(n===1||n===2||n===8||n===33){
      spots(n===1?36:58,n===8?2:3,2,n===2?79:89,n===2?43:23);
      if(n===33){rect(3,7,3,2,'fadaa1');rect(10,2,2,1,'c29463');rect(13,11,3,2,'d3a063');}
      if(n===1){rect(2,12,1,2,base,1.17);rect(3,11,1,2,base,1.17);}
    }else if(n===4){
      if(f===1){
        for(let j=0;j<8;j++){
          rect(j*2,-2,2,20,base,.75+r(41)/100);rect(j*2,r(14),1,r(9)+2,base,.63);
        }
      }else{
        for(let j=1;j<8;j++)rect(j,j,16-j*2,16-j*2,'efb978',j%2?1:.86);
        rect(0,0,1,3,'865637');rect(11,15,3,1,'865637');
      }
    }else if([3,5,7,29].includes(n)){
      const plank=n===5;
      rect(0,0,16,16,plank?'925437':n===3?'617180':n===7?'f8bf98':'b3c4d0');
      for(let j=0;j<4;j++)for(let x=j%2?-4:0;x<16;x+=plank?16:8){
        const v=1-r(18)/100;
        rect(x,j*4,plank?16:7,3,base,v);
        rect(x,j*4,plank?11:6,1,base,v+.14);
        rect(x+r(4),j*4+2,2,1,base,v-.08);
        if(plank)rect(x+1,4*j+1,1,1,base,.66);
      }
    }else if([6,28,35,36,37,38].includes(n)){
      spots(72,4,3,71,48);
      for(let j=0;j<19;j++){
        const x=r(16),y=r(16);
        rect(x,y,2,1,base,1.16);rect(x+1,y-1,1,1,base,1.12);
        if([28,37,38].includes(n)&&j%5===0)rect(x+1,y-1,2,2,'ffedce');
      }
    }else if(n===10||n===13){
      for(let y=0;y<16;y+=4)for(let x=0;x<16;x+=4){
        rect(x,y,1,4,base,.68);rect(x+1,y,1,4,base,1.18);rect(x,y+3,4,1,base,.68);
      }
    }else if(n===12){
      rect(0,0,16,16,'713d34');rect(2,2,12,12,'ff9f22');rect(3,3,10,10,'ffe761');
      rect(5,5,6,6,'fffac1');rect(7,2,2,12,'ffd940');rect(2,7,12,2,'ffd940');
      for(const x of [1,13])for(const y of [1,13])rect(x,y,2,2,'f8b444');
    }else if(n===16||n===31){
      rim(.7,1.25);rect(2,2,12,12,base,.88);rect(3,3,10,10);
      rect(3,3,9,2,base,1.26);rect(3,5,2,3,base,1.12);rect(11,10,2,3,base,.87);
    }else if(n===25||n===26){
      rim();for(let i=0;i<13;i++){
        rect(1+i,10-i,2,2,base,1.26);rect(3+i,16-i,1,1,base,1.19);rect(4+i,16-i,1,2,base,.93);
      }
      rim();
    }else if(n===27){
      rect(0,0,8,8,'303954');rect(8,8,8,8,'303954');
    }else if(n===30||n===32){
      rim();
      const motif=n===32?['......11......','......11......','.....1111.....','.....1111.....','11111111111111','.111111111111.','..1111111111..','...11111111...','...11111111...','...11111111...','..1111..1111..','..111....111..','..1........1..']:
        ['11....11....11','111..1111..111','.11..1..1..11.','...11.11.11...','...1.1111.1...','.11.11..11.11.','11.11.11.11.11','11.11.11.11.11','.11.11..11.11.','...1.1111.1...','...11.11.11...','.11..1..1..11.','111..1111..111','11....11....11'];
      motif.forEach((row,y)=>[...row].forEach((b,x)=>{if(b==='1')rect(x+1,y+1,1,1,n===32?y>8?'ffa124':'ffdf4a':'fff4d3');}));
      if(n===30)rect(6,6,4,4,'f7ba3a');
    }else if(n===34){
      spots(38,6,1,91,19);rect(1,5,5,1,'79e4e9');rect(5,4,3,1,'b5f6ed');rect(10,11,4,1,'57dae0');
    }else if(n){
      spots(36,2,2,96,9);rim(.89,1.09);
    }
    ctx.restore();
    // Prolonga los bordes hasta llenar cada mosaico de 32×32. Así no aparecen
    // líneas oscuras en las gradas al reducir los niveles de la textura.
    ctx.imageSmoothingEnabled=false;
    const x=u*512,y=v*256;
    ctx.drawImage(atlas,x,y,1,16,x-8,y,8,16);ctx.drawImage(atlas,x+15,y,1,16,x+16,y,8,16);
    ctx.drawImage(atlas,x-8,y,32,1,x-8,y-8,32,8);ctx.drawImage(atlas,x-8,y+15,32,1,x-8,y+16,32,8);
  }
  return atlas;
}
// Renderizador de la Copa. WebGL 1, una sola textura y mallas locales por sector.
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
 'float dist=length(a);float start=mix(22.,47.,smoothstep(.37,.69,-front.y));'+
 'uv=tex;color=c;fog=fx==2.?.08:fx==4.?.025:smoothstep(start,start+78.,dist)*.73;}';
const frag='precision mediump float; varying vec2 uv;varying vec3 color;varying float fog;uniform sampler2D art;'+
 'void main(){vec3 c=texture2D(art,uv).rgb*color;'+
 'gl_FragColor=vec4(mix(c,vec3(.75,.957,1.),fog),1.);}';
const vsSky='attribute vec2 pos;varying vec2 v;void main(){v=pos;gl_Position=vec4(pos,1.,1.);}';
const fsSky='precision mediump float;varying vec2 v;uniform vec3 front,right,up;'+
 'void main(){vec3 d=normalize(front+v.x*right+v.y*up);'+
 'vec3 sky=mix(vec3(.84,.985,1.),vec3(.05,.694,.911),min(1.,sqrt(max(0.,d.y*1.55))));'+
 'float depth=smoothstep(.16,.98,-d.y);vec3 pool=mix(vec3(.43,.857,.984),vec3(.24,.698,.944),depth);'+
 'sky=mix(sky,pool,smoothstep(.01,.71,-d.y));'+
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
const seq=[0,1,2,0,2,3],light=[1.012,.91,.993,.783,.89,.656],white=[1,1,1];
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
export function createRenderer(canvas,software=false){
  const atlas=createAtlas();
  const gl=!software&&canvas.getContext('webgl',{alpha:false,antialias:false,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});
  const soft=!gl&&softwareRenderer(canvas,atlas);
  let sky,main,art,skyBuf;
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
  const uvs=tiles.map((_,m)=>normals.map((v,i)=>{
    const [a,b]=uv(m,i===0?0:i===5?2:1);
    return [[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>m?[a+(.32+15.36*x)/512,b+(.32+15.36*y)/256]:[a+8/512,b+8/256]);
  }));
  const meshes=[],actors={};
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
        let xx=X,yy=ry,zz=rz;
        if(rot.roll){
          xx=rot.pivot+(X-rot.pivot)*rot.cr-(ry-rot.a)*rot.sr;
          yy=rot.a+(ry-rot.a)*rot.cr+(X-rot.pivot)*rot.sr;
        }
        if(rot.spin){
          zz=rz*rot.cf+(yy-.9)*rot.sf;
          yy=.9+(yy-.9)*rot.cf-rz*rot.sf;
        }
        out[qty++]=rot.x+xx*rot.c-zz*rot.s;
        out[qty++]=rot.y+yy*(rot.height||1);
        out[qty++]=rot.z+xx*rot.s+zz*rot.c;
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
    if(soft){obj.data=dynamic?out.subarray(0,qty):out.slice(0,qty);qty=0;return;}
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
  function clear(){
    for(const m of meshes)if(m.buf)gl.deleteBuffer(m.buf);
    meshes.length=0;
  }
  // Cada sector inmóvil se sube una sola vez. Se descartan los que quedan
  // detrás de la cámara o a un lado del campo de visión.
  function sector(x,y,z,radius,paint){
    const m={x,y,z,radius};
    paint(box);pack(m);meshes.push(m);
  }
  function drawScene(cam,now,paint){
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
    for(const m of meshes){
      const dx=m.x-eye[0],dy=m.y-eye[1],dz=m.z-eye[2],q=m.radius;
      const depth=dx*f[0]+dy*f[1]+dz*f[2];
      if(depth+q<0||depth-q>164)continue;
      if(Math.abs(dx*r[0]+dz*r[2])>(depth+q)*h+q)continue;
      if(Math.abs(dx*u[0]+dy*u[1]+dz*u[2])>(depth+q)*v+q)continue;
      draw(m);
    }
    paint(box);
    pack(actors,true);draw(actors);
    if(soft)return soft.finish();
    for(const a of [main.pt,main.tex,main.tint,main.fx])gl.disableVertexAttribArray(a);
  }
  function dispose(){
    clear();if(soft)return;
    if(actors.buf)gl.deleteBuffer(actors.buf);
    gl.deleteBuffer(skyBuf);gl.deleteTexture(art);gl.deleteProgram(sky.program);gl.deleteProgram(main.program);
    // En móviles se limita el número de contextos entre aperturas del selector.
    if(!gl.isContextLost?.())gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return {drawScene,dispose,sector,clear,software:!!soft};
}

// Para las cabinas sin WebGL. Proyecta las mismas mallas sobre un búfer pequeño.
// Comparte geometría, sombras, pruebas de profundidad y cámara.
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
      const v=cam.f[1]+(1-2*y/h)*cam.u[1]*cam.v;
      const t=Math.min(1,Math.sqrt(Math.max(0,v))),pool=Math.max(0,Math.min(1,-v*1.3));
      const r=205-t*169-pool*133,g=249-t*68-pool*64,b=252-t*8-pool*9;
      for(let j=y*w*4;j<(y+1)*w*4;j+=4){pixels[j]=r;pixels[j+1]=g;pixels[j+2]=b;pixels[j+3]=255;}
    }
  }
  function triangle(a,b,c,fx){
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
    const start=cam.f[1]<-.6?45:21;
    const fog=fx===4?.025:fx===2?.09:Math.max(0,Math.min(.85,(3/(a[2]+b[2]+c[2])-start)/86)),light=1-fog;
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
      if(fx!==2&&fx!==4&&(Math.abs(dx)>88||Math.abs(dz)>88))continue;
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
      for(let j=2;j<poly.length;j++)triangle(poly[0],poly[j-1],poly[j],fx);
    }
  }
  return {begin,draw,finish:()=>ctx.putImageData(frame,0,0)};
}

export function camera(eye,yaw,tilt,v,aspect){
  const s=Math.sin(yaw),c=Math.cos(yaw),sn=Math.sin(tilt),cs=Math.cos(tilt);
  return {eye,f:[s*cs,-sn,-c*cs],r:[c,0,s],u:[s*sn,cs,-c*sn],h:v*aspect,v};
}
export function project(cam,x,y,z){
  const d=[x-cam.eye[0],y-cam.eye[1],z-cam.eye[2]];
  const dot=a=>a[0]*d[0]+a[1]*d[1]+a[2]*d[2],w=dot(cam.f);
  return w<=.12?null:[.5+.5*dot(cam.r)/(w*cam.h),.5-.5*dot(cam.u)/(w*cam.v),w];
}
