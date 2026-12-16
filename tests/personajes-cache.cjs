'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),G=require('../engine.js');
const source=fs.readFileSync(require.resolve('../characters.js'),'utf8');
function scene(options={}){
  const jobs=[],crops=[],draws=[];
  const env={
    requestIdleCallback:job=>jobs.push(job),
    async createImageBitmap(image,...area){
      const crop={image,area};crops.push(crop);return crop;
    },...options
  };
  vm.runInNewContext(source,env);
  const C=env.SchoolCharacters;
  const ctx=new Proxy({drawImage:(...args)=>draws.push(args)},{get:(o,k)=>o[k]||(()=>{})});
  const sheet=()=>({naturalWidth:1800,complete:true});
  const images={students:sheet()};
  for(const {assetKey} of G.TEACHERS)if(assetKey)images[assetKey]=sheet();
  function draw(actor,facing='down',motion=null){
    draws.length=0;
    C.draw(ctx,G,images,actor,1,123,456,53,facing,motion);
    return draws.slice();
  }
  return {C,images,draw,crops,jobs,sheet};
}
test('la preparación es gradual y reutiliza cada pose sin cambiar sus anclajes',async()=>{
  const {C,images,draw,crops,jobs}=scene(),director=C.find(G,'guadalupe');
  C.prepare(G,images);C.prepare(G,images);
  const original=draw(director)[0];
  assert.equal(original[0],images.directorGuadalupe);
  assert.equal(crops.length,0);
  while(jobs.length){assert.equal(jobs.length,1);await jobs.shift()();}
  assert.equal(crops.length,G.TEACHERS.filter(t=>t.frames&&t.positions.outside).length);
  const cached=draw(director)[0];
  assert.deepEqual(cached[0].area,original.slice(1,5));
  assert.deepEqual(cached.slice(1),[0,0,...original.slice(3)]);
  assert.equal(jobs.length,0);
});
test('caminar reutiliza el mismo recorte para cuerpo y pies incluso con otros tiempos',async()=>{
  const {C,images,draw,crops,jobs,sheet}=scene(),actor=C.find(G,'raul');
  const motion={walking:true,time:1.7};
  const original=draw(actor,'right',motion);
  draw(actor,'right',motion);assert.equal(jobs.length,1);
  await jobs.shift()();
  const cached=draw(actor,'right',motion);
  assert.equal(cached.length,3);
  const [sx,sy]=actor.frames[2];
  for(let i=0;i<3;i++){
    const [,x,y,...rest]=original[i];
    assert.deepEqual(cached[i],[crops[0],x-sx,y-sy,...rest]);
  }
  draw(actor,'right',{...motion,time:2.1});
  assert.equal(draw(actor,'right',{...motion,reducedMotion:true}).length,1);
  assert.equal(jobs.length,0);
  images[actor.assetKey]=sheet();
  assert.equal(draw(actor,'right')[0][0],images[actor.assetKey]);
  assert.equal(jobs.length,1);
});
test('Emilio conserva la altura y el apoyo de los pies en las cuatro vistas con ropa normal y oro',()=>{
  const {C,draw}=scene(),actor=C.find(G,'emilio');
  for(const [row,dir] of ['down','left','right','up'].entries()){
    const [,,w,h,ax,ay]=actor.frames[row];
    const hair=[9,3,2,4][row];
    for(const gold of [false,true])for(const walking of [false,true]){
      const parts=draw(actor,dir,{gold,walking,time:.11});
      assert.equal(parts.length,walking?3:1);
      const [,,,,,x,y,dw,dh]=parts.at(-1);
      assert.ok(Math.abs(dw/w-dh/h)<1e-6);
      assert.ok(Math.abs(x+ax*dw/w-123)<1e-6);
      assert.ok(Math.abs(y+ay*dh/h-456)<1e-6);
      assert.ok(Math.abs((ay-hair)*dh/h-51)<.05);
    }
  }
});
test('el atlas sigue funcionando si no se puede crear el recorte',async()=>{
  const {C,images,draw,jobs}=scene({async createImageBitmap(){throw new Error('fallo');}});
  const actor=C.find(G,'angel');
  const before=draw(actor);
  await jobs.shift()();
  assert.equal(before[0][0],images.teacherAngel);assert.deepEqual(draw(actor),before);
  assert.equal(jobs.length,0);
});
test('los uniformes de invierno conservan su propia caché y el modo normal usa canvas sin ImageBitmap',async()=>{
  let winter=true,reads=0;
  const context=new Proxy({getImageData:(_x,_y,w,h)=>{reads++;return {data:new Uint8ClampedArray(w*h*4)};}},{get:(o,k)=>o[k]||(()=>{})});
  const {draw,jobs,images}=scene({createImageBitmap:undefined,SchoolWeather:{isWinter:()=>winter},
    document:{createElement:()=>({getContext:()=>context})}});
  const actor={kind:'student',style:'girl'};
  const jacket=draw(actor)[0][0];
  assert.equal(draw({...actor})[0][0],jacket);
  assert.equal(reads,1);assert.equal(jobs.length,0);
  winter=false;
  assert.equal(draw(actor)[0][0],images.students);
  await jobs.shift()();
  const regular=draw(actor)[0][0];
  assert.notEqual(regular,jacket);assert.notEqual(regular,images.students);
  winter=true;assert.equal(draw(actor)[0][0],jacket);
  assert.equal(reads,1);
});
