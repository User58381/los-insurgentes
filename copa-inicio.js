// La maquinita carga el motor únicamente al elegir la tarjeta.
let promise;
export function load(){
  if(promise)return promise;
  const url=name=>new URL(window.SchoolAssets.url(name),document.baseURI).href;
  const files={M:'servidor/src/copa-motor.mjs',Q:'servidor/src/copa-partida.mjs',
    A:'servidor/src/copa-mates.mjs',G:'copa-graficos.js',P:'copa-personas.js',S:'copa-escena.js',
    Sound:'copa-audio.js',Net:'copa-red.js',Input:'copa-controles.js',UI:'copa-ui.js'};
  const modules=Object.entries(files).map(async ([key,path])=>[key,await import(url(path))]);
  const css=new Promise((resolve,reject)=>{
    const sheet=document.createElement('link');sheet.rel='stylesheet';sheet.href=url('copa.css');
    sheet.onload=()=>resolve();sheet.onerror=()=>{sheet.remove();reject(Error('Sin estilo'));};
    document.head.append(sheet);
  });
  const audio=window.SaltosAudio?Promise.resolve():window.SchoolAssets.load('saltos-audio.js').catch(()=>{});
  promise=Promise.all([Promise.all(modules),css,audio]).then(([rows])=>Object.fromEntries(rows))
    .catch(error=>{promise=null;throw error;});
  return promise;
}
export const open=(all,options)=>all.UI.createCup(all,options);
